import {worlds} from '../world/realms.js'
import {
  shrinesFor, routesFor, pathsFor, branchesFor, islands, river, width, trail, bridgesFor, eastWest,
  coastY, limit, bankDistance, gateFor, random, clamp, outpostFor
} from '../world/world.js'

const tile = 224
// Only the southernmost tiles need a coastline sample for each column.
const beachStart = limit - 120
const grass =
  ['#287440', '#368643', '#479b44', '#5eaf47', '#74bc48', '#88c74d', '#9bd152', '#add95b']
const sand = ['#c28d50', '#d99f59', '#e6b365', '#efc075', '#f6cc82']
const cache = new Map()

// Give each grid point a stable value so neighboring tiles agree at their edges.
function hash(x, y) {
  let a = Math.imul(x, 3254677) ^ Math.imul(y, 578291)
  a = Math.imul(a ^ (a >>> 13), 174533)
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296
}

// Interpolate between two samples along one axis of the noise grid.
const lerp = (a, b, t) => a + (b - a) * t

// Blend neighboring grid samples to create smooth patches at scale s.
function noise(x, y, s) {
  x /= s
  y /= s
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

// Clip both the map and terrain to the same islands and connecting paths.
export function islandMask(g, px, py, scale) {
  g.beginPath()
  for (const i of islands) {
    const radius = i.radius * scale
    g.moveTo(px(i.x) + radius, py(i.y))
    g.arc(px(i.x), py(i.y), radius, 0, 2 * Math.PI)
  }
  // Offset each side perpendicular to the route to match the walkable causeway.
  for (const path of [...routesFor(7), ...branchesFor(7), outpostFor(7).path.slice(0, 2)]) {
    const start = path.at(-2), site = path.at(-1)
    const angle = Math.atan2(site.y - start.y, site.x - start.x)
    const dx = -26 * Math.sin(angle), dy = 26 * Math.cos(angle)
    g.moveTo(px(start.x + dx), py(start.y + dy))
    g.lineTo(px(start.x - dx), py(start.y - dy))
    g.lineTo(px(site.x - dx), py(site.y - dy))
    g.lineTo(px(site.x + dx), py(site.y + dy))
    g.closePath()
  }
  g.lineWidth = 6 * scale
  g.strokeStyle = '#d9acff'
  g.stroke()
  g.clip()
}

// Project the same trail network onto terrain tiles and both map scales.
export function traceRoutes(g, index, px, py) {
  g.beginPath()
  for (const [start, ...points] of pathsFor(index)) {
    g.moveTo(px(start.x), py(start.y))
    for (const point of points) g.lineTo(px(point.x), py(point.y))
  }
  g.lineJoin = 'round'
}

// Paint a region's terrain once per tile. The same routes are used on the map.
function paintRegion(g, index, ox, oy, rng) {
  const palette = worlds[index].colors
  // Fill a tile-local detail using the regional palette.
  const box = (x, y, w, h, color) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  if (index === 7) {
    box(0, 0, tile, tile, palette[6])
    for (let i = 0; i < 390; i++) {
      const x = rng() * tile | 0, y = rng() * tile | 0
      box(x, y, 1, 1, i % 4 ? '#7954a4' : '#f9dcff')
      if (i % 33 === 0) {
        box(x - 1, y, 3, 1, palette[7])
        box(x, y - 1, 1, 3, palette[7])
      }
    }
    // Paint the star field first, then restrict the ground to solid land.
    g.save()
    islandMask(g, x => x - ox, y => y - oy, 1)
  }
  for (let j = 0; j < tile; j += 2) {
    const y = j + oy
    for (let i = 0; i < tile; i += 2) {
      const x = i + ox
      let level = noise(x, y, 42) * 2.8 + noise(x, y, 9) * 1.6 + rng() * 0.6
      if (index === 1) level += Math.sin(y / 5 + Math.sin(x / 32) + x / 22) * 0.47
      if (index === 6) level = (i % 32 < 2 || j % 32 < 2) ? 0 : 1 + noise(x, y, 64) * 2
      box(i, j, 2, 2, palette[clamp(Math.floor(level), 0, 4)])
    }
  }

  traceRoutes(g, index, x => x - ox, y => y - oy)
  g.lineCap = 'round'
  for (const [width, color] of [[27, palette[0] + '66'], [22, palette[5]], [17, palette[4] + '44']]) {
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }

  // Swap the drawing axes to paint east-west channels one column at a time.
  if (index !== 7) {
    const horizontal = eastWest(index)
    g.save()
    if (horizontal) g.transform(0, 1, 1, 0, 0, 0)
    for (let j = 0; j < tile; j++) {
      const t = j + (horizontal ? ox : oy)
      const center = Math.round(river(t, index)) - (horizontal ? oy : ox)
      const radius = Math.round(width(t, index))
      box(center - radius - 4, j, radius * 2 + 8, 1, palette[0])
      box(center - radius, j, radius * 2, 1, palette[6])
      for (const side of [-1, 1]) {
        const edge = center + side * radius
        box(edge - 1, j, 2, 1, palette[7])
        box(edge - side * 4, j, 2, 1, palette[7] + '66')
      }
    }
    g.restore()
  }

  // Wind ridges, ice flecks, glowing embers and riveted steel flooring.
  for (let i = 0; i < 1450; i++) {
    const x = rng() * tile | 0, y = rng() * tile | 0
    const wet = bankDistance(x + ox, y + oy, index) < 0
    const bright = rng() < 0.47
    const color = bright ? palette[7] + '88' : palette[0] + '55'
    box(x, y, index === 1 ? 6 : wet ? 4 : 2, 1, color)
    if (i % 18 === 0 && bright) {
      box(x, y - 1, 1, 3, palette[7])
      box(x - 1, y, 3, 1, palette[7])
    }
  }
  if (index === 7) g.restore()
  if (index === 6) {
    for (let x = 4; x < tile; x += 32)
      for (let y = 4; y < tile; y += 32) {
        box(x, y, 2, 2, palette[4])
        if (rng() < 0.2) box(x + 5, y, 10, 1, palette[7])
      }
  }
}

// Cache each terrain tile so revisiting it preserves the same ground details.
function chunk(cx, cy, index) {
  const key = cx + ',' + cy
  if (cache.has(key)) return cache.get(key)
  const c = document.createElement('canvas')
  c.width = c.height = tile
  const g = c.getContext('2d')
  const rng = random(cx * 4789 + cy * 938259 + 77)
  // Snap small terrain marks to whole pixels before caching the tile.
  const rect = (color, x, y, w, h) => {
    g.fillStyle = color
    g.fillRect(x | 0, y | 0, w, h)
  }

  // Sample noise in world coordinates and draw pixels in local tile coordinates.
  const ox = cx * tile, oy = cy * tile
  if (index) {
    paintRegion(g, index, ox, oy, rng)
    cache.set(key, c)
    return c
  }
  const shore = oy + tile > beachStart ? Array.from({length: tile}, (_, i) => coastY(ox + i)) : null
  for (let j = 0; j < tile; j++) {
    const y = oy + j, bank = river(y), r = width(y)
    for (let i = 0; i < tile; i++) {
      const x = ox + i, small = noise(x, y, 4), fine = rng()
      const d = Math.abs(x - bank) - r + small * 2 + fine * 0.9
      let col
      // Merge the river mouth into shallow turquoise water, then deeper blue.
      const beach = shore ? y - shore[i] : -Infinity
      if (beach >= 0) {
        const depth = beach + noise(x / 2, y, 13) * 14 + fine * 2
        col = depth < 13 ? '#7ee7ce' : depth < 24 ? '#39d6c9' : depth < 40 ? '#19b6c4' :
          depth < 60 ? '#1098bc' : depth < 96 ? '#0e82b0' : '#12649b'
      } else if (beach > -43 - small * 9 && d > 1) {
        const shade = Math.min(4, Math.floor(fine * 1.4 + small * 2.2 + 1))
        col = beach > -7 ? '#d29856' : beach > -14 ? '#edb76b' : sand[shade]
      } else if (d < 3) {
        const depth = d + noise(x, y * 2, 8) * 4
        col = d > 1.5 ? '#75953b' :
          d > 0       ? '#976337' :
          d > -2      ? '#76472e' :
          d > -4      ? '#4e4041' :
          d > -5      ? '#94f4d0' :
          depth > -6  ? '#4bd9c3' :
          depth > -11 ? '#21bbb9' :
          depth > -19 ? '#16a6b9' :
          depth > -24 ? '#108fba' :
                        '#0e80af'
      } else {
        const field = noise(x, y, 36) * 0.48 + noise(x, y, 12) * 0.28 + small * 0.16 + fine * 0.08
        const p = trail(x, y) + (small - 0.5) * 5 + (fine - 0.5) * 3 + noise(x, y, 19) * 7 - 3
        if (p < 13) {
          const n = (noise(x, y, 7) * 0.4 + small * 0.34 + fine * 0.26)
          col = p > 11 ? '#b18d45' : p > 9 ? sand[n < 0.5 ? 0 : 1] : sand[Math.floor(1 + n * 4)]
        } else {
          const shade = field * 7.6 + Math.sin(y / 96) * 0.5 + Math.cos(x / 99) * 0.6
          col = grass[clamp(Math.floor(shade + (p < 16 || d < 5 ? 1 : 0)), 0, 7)]
        }
      }
      rect(col, i, j, 1, 1)
    }
  }

  for (let i = 0; i < 1480; i++) {
    const x = rng() * tile | 0, y = rng() * tile | 0, X = x + ox, Y = y + oy,
          d = Math.abs(X - river(Y)) - width(Y)
    if (shore && Y > shore[x] - 46) {
      if (Y >= shore[x]) rect('#9fffea55', x, y, 4, 1)
      else if (d > 1) rect(rng() < 0.5 ? '#be8247' : '#fff1aa', x, y, 2, 1)
      continue
    }
    const p = trail(X, Y)
    if (d < -7) {
      rect(rng() < 0.5 ? '#77f1df99' : '#006fa733', x, y, 1 + (rng() * 5 | 0), 1)
      if (rng() < 0.12) rect('#c4ffff', x + 2, y - 1, 2, 1)
    } else if (d >= 2 && p < 12) {
      const size = rng() < 0.1 ? 3 : 1
      rect(rng() < 0.5 ? '#bd804a99' : '#ffe19a99', x, y, size + 1, 1)
      if (size === 3) rect('#ffdb90', x + 1, y - 1, 2, 1)
    } else if (d >= 1) {
      const dark = rng() < 0.54
      const color = dark ? '#28783999' : '#d7ee6c99'
      if (rng() < 0.49)
        rect(color, x, y, 2, 1)
      else {
        rect('#387c3580', x - 1, y, 4, 1)
        rect(color, x - 1, y - 1, 1, 1)
        rect(color, x + 1, y - 2, 1, 2)
        rect(color, x + 3, y - 1, 1, 1)
      }
    }
  }

  // Flower colonies, ferns, reeds and scattered pebbles.
  for (let i = 0; i < 92; i++) {
    const x = rng() * tile | 0, y = rng() * tile | 0, X = x + ox, Y = y + oy
    const d = Math.abs(X - river(Y)) - width(Y)
    if ((shore && Y > shore[x] - 46) || d < 1 || trail(X, Y) < 17) continue
    if (d < 8) {
      for (let j = 0; j < 6; j++) {
        const h = 3 + Math.floor(rng() * 8)
        rect('#246736', x + j * 2, y - h, 1, h)
        rect('#cee757', x + j * 2 - 1, y - h, 1, h - 2)
        if (h > 8) rect('#9b462e', x + j * 2, y - h - 2, 2, 4)
      }
    } else if (rng() < 0.31) {
      const flower =
        ['#fffadc', '#ffcc2c', '#fffefd', '#ff8964', '#ffe334', '#ceb2ff'][rng() * 6 | 0]
      for (let j = 0; j < 2 + rng() * 6; j++) {
        const a = x + (rng() * 14 | 0), b = y + (rng() * 9 | 0)
        rect('#368239', a, b, 1, 3)
        rect('#2f8836', a - 1, b + 2, 3, 1)
        rect(flower, a - 1, b - 1, 3, 1)
        rect(flower, a, b - 2, 1, 3)
        rect('#ffac33', a, b - 1, 1, 1)
      }
    } else if (rng() < 0.17) {
      rect('#525947', x, y, 5, 2)
      rect('#9f9e84', x + 1, y - 1, 4, 2)
      rect('#d6d19f', x + 1, y - 1, 2, 1)
    } else {
      for (let j = -2; j <= 2; j++) {
        const h = 2 + Math.floor(rng() * 4)
        rect('#307c35', x + j, y - h + 1, 2, h)
        rect('#459831', x + j * 2, y - h, 2, h - 1)
        rect('#a5d944', x + j * 2, y - h, 1, 2)
      }
    }
  }

  cache.set(key, c)
  return c
}

// Align the deck and railings with the river at this crossing.
function bridge(g, y, index) {
  const x = Math.floor(river(y, index)) - 54
  // Place each plank and railing relative to the river crossing.
  const box = (c, a, b, w, h) => {
    g.fillStyle = c
    g.fillRect(x + a, y + b, w, h)
  }
  box('#083e4e88', 1, -13, 110, 39)
  const rng = random(33)
  for (const a of [-14, 13]) box('#502e23', -3, a, 114, 6)
  for (let i = 0; i < 12; i++) {
    const j = i * 9, k = (i * 17) % 3 - 1
    box('#43282a', j, -18 + k, 9, 38)
    box('#8e4930', j, -17 + k, 8, 35)
    box(i % 2 ? '#d18a49' : '#e19d56', j, -16 + k, 7, 31)
    box('#ffd488', j, -16 + k, 1, 31)
    box('#ac602c', j + 5, -13 + k, 1, 11 + i)
    for (let n = 0; n < 21; n++) {
      box(
        n % 2 ? '#8f42214b' : '#ffd06e91', j + 1 + (rng() * 6 | 0), -16 + (rng() * 28 | 0), 1,
        1 + (rng() * 4 | 0))
    }
    box('#41253a55', j, -7, 9, 3)
    for (const a of [-12, 11]) {
      box('#64352a', j + 3, a, 2, 2)
      box('#fee2ae', j + 3, a, 1, 1)
    }
  }
  for (const b of [-17, 17]) {
    box('#49282a', 0, b - 10, 108, 5)
    box('#ba6d36', 0, b - 10, 108, 3)
    box('#ffcd75', 0, b - 10, 108, 1)
    for (let i = 0; i < 30; i++) box('#8a4734', rng() * 104 | 0, b - 8, 3, 1)
    for (const a of [0, 35, 70, 105]) {
      box('#482832', a - 3, b - 15, 8, 19)
      box('#ae6033', a - 2, b - 14, 4, 17)
      box('#633229', a - 4, b - 16, 10, 7)
      box('#f8c575', a - 3, b - 15, 8, 4)
      box('#c48443', a - 1, b - 14, 4, 2)
      box('#41232c', a - 4, b - 9, 10, 6)
      for (const k of [-8, -6]) {
        box('#d49857', a - 3, b + k, 8, 1)
        box('#ffdc82', a - 2, b + k, 4, 1)
      }
      box('#ea9650', a - 2, b - 3, 1, 5)
    }
  }
}

// The high-risk regions use reinforced crossings with luminous edge strips.
function crosswalk(g, y, palette, index) {
  const x = Math.round(river(y, index)) - 55
  g.fillStyle = '#141428'
  g.fillRect(x, y - 17, 110, 36)
  for (let i = 0; i < 10; i++) {
    g.fillStyle = palette[2]
    g.fillRect(x + i * 11, y - 14, 10, 28)
    g.fillStyle = palette[4]
    g.fillRect(x + i * 11, y - 14, 2, 28)
    for (const dy of [-16, 15]) {
      g.fillStyle = palette[7]
      g.fillRect(x + i * 11, y + dy, 9, 2)
    }
  }
}

// Scatter worn paving stones around a shrine or the portal.
function ruins(g, s, w = 45) {
  const rng = random(9147)
  for (let j = -5; j <= 4; j++)
    for (let i = -6; i <= 6; i++) {
      const a = 12 * i + (j % 2) * 6, b = 7 * j
      const d = Math.hypot(a, b * 1.8) / w
      if (d > rng() * 0.52 + 0.63 || rng() < d * 0.28) continue
      const x = s.x + a - 6, y = s.y + b - 3
      // Shade a single paving stone relative to its upper corner.
      const block = (c, u, v, l, h) => {
        g.fillStyle = c
        g.fillRect(x + u, y + v, l, h)
      }
      block('#545239', 1, 1, 10, 7)
      block('#4d4946', 0, 2, 12, 5)
      block('#71666b', 0, 1, 11, 5)
      block('#d3c9ac', 1, 0, 9, 5)
      block(['#9b9090', '#968b87', '#878590', '#ada294'][rng() * 4 | 0], 1, 1, 10, 5)
      for (let k = 0; k < 8; k++)
        block(k % 2 ? '#6556674f' : '#e6d5aa66', 1 + (rng() * 9 | 0), 1 + (rng() * 5 | 0), 2, 1)
      if (rng() < 0.5) {
        for (let k = 0; k < 4; k++) block('#5c5760', 4 + Math.floor(k * 0.6) + k % 2, k, 1, 1)
      }
      if (rng() < d) {
        block('#345525', 7, 5, 6, 3)
        block('#5b912d', 8, 4, 4, 3)
        block('#a1bd37', 9, 4, 2, 1)
        block('#d2db51', 11, 3, 1, 2)
      }
    }
}

let lastRegion = 0

// Draw cached ground tiles, animated ripples and landmarks in world coordinates.
export function terrain(g, x, y, w, h, t, index = 0) {
  // Tile coordinates repeat in each world, but the cached artwork changes.
  if (lastRegion !== index) {
    cache.clear()
    lastRegion = index
  }
  for (let i = Math.floor(x / tile); i <= (x + w) / tile; i++)
    for (let j = Math.floor(y / tile); j <= (y + h) / tile; j++)
      g.drawImage(chunk(i, j, index), i * tile, j * tile)

  ruins(g, gateFor(index), 63)
  for (const s of shrinesFor(index)) ruins(g, s)
  if (index === 7) return

  // Ripples and decks follow the same axes as the cached banks.
  const horizontal = eastWest(index)
  const start = horizontal ? x : y, end = start + (horizontal ? w : h)
  g.save()
  if (horizontal) g.transform(0, 1, 1, 0, 0, 0)
  for (let i = Math.floor(start / 5); i < end / 5; i++) {
    const a = Math.floor(i * 5 + (t * 6 + i * 724) % 10)
    const b = Math.floor(river(a, index) + (hash(i, 8) - 0.5) * width(a, index) * 1.4 + Math.sin(t + i) * 4)
    g.fillStyle = 'rgba(200,255,255,' + (0.45 + 0.42 * Math.cos(t * 2 + i)) + ')'
    g.fillRect(b, a, 4, 1)
    g.fillRect(b + 5, a - 1, 2, 1)
  }
  for (const b of bridgesFor(index)) {
    if (index < 4) bridge(g, b, index)
    else crosswalk(g, b, worlds[index].colors, index)
  }
  g.restore()
}
