import {ladder} from './world.js'

// The lid and the case share one pixel palette so the open chest matches its map icon.
const colors = {
  k: '#1e142b', r: '#5e2430', b: '#9e4030', w: '#df7238', l: '#ffac50',
  d: '#975023', g: '#f5aa30', y: '#ffdf65', f: '#fff7b2', a: '#57efff'
}
const lid = [
  '   kkkkkkkkkkk   ',
  ' kkfyflllllfyfkk ',
  ' kygydwwwwwdygyk ',
  ' kgdgbbbbbbggdgk ',
  ' kgdgbrrrbrggdgk ',
  'kgggggggggggggggk'
]
const base = [
  'kfygyyyyyyyyygyfk',
  'kgdgbbrrrrrbbgdgk',
  'kgdgbwwwwwwwbgdgk',
  'kgdgbbbbbbbbbgdgk',
  'kgdgrrrrrrrrrgdgk',
  'kygggggggggggggyk',
  ' kkkkkkkkkkkkkkk '
]
const lock = [' kkkkk ', 'kyfffyk', 'kgyaygk', 'kdgkgdk', ' kdggk ', '  kkk  ']

// Draw at native pixel size on maps and twice that size in the world.
function pixels(g, rows, x, y) {
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === ' ') continue
      g.fillStyle = colors[row[i]]
      g.fillRect(x + i, y + j, 1, 1)
    }
  }
}

// Lift the lid once, then leave the empty interior visible after travel or reload.
export function drawChest(g, o, t, marker = false) {
  g.save()
  g.translate(Math.round(o.x), Math.round(o.y))
  if (!marker) g.scale(2, 2)
  g.translate(-8, -7)
  const progress = o.opened ? 1 - Math.max(0, o.flash || 0) / 0.45 : 0
  const lift = Math.round(5 * Math.sin(progress * Math.PI / 2))
  pixels(g, lid, 0, -6 - lift)
  if (lift) {
    g.fillStyle = colors.k
    g.fillRect(0, -lift, 17, lift)
    g.fillStyle = colors.r
    g.fillRect(2, -lift, 13, 1)
    g.fillStyle = colors.g
    for (const x of [0, 15]) g.fillRect(x, -lift, 2, lift)
    if (o.flash > 0) {
      g.fillStyle = colors.f
      g.fillRect(2, -lift + 1, 13, lift - 1)
    }
  }
  pixels(g, base, 0, 0)
  if (!o.opened) {
    pixels(g, lock, 5, -2)
    if (!marker) {
      g.fillStyle = colors.f
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.75 + i / 3) % 1
        const x = 2 + i * 6, y = -6 - Math.round(u * 7)
        g.globalAlpha = Math.sin(u * Math.PI)
        g.fillRect(x - 1, y, 3, 1)
        g.fillRect(x, y - 1, 1, 3)
      }
    }
  }
  g.restore()
}

// Anchor a rope ladder and a snow-covered ledge to the same bounds used for climbing.
export function drawAscent(g) {
  const {x, top, bottom} = ladder
  g.save()
  g.translate(x, top)
  // Draw each snow and rope detail relative to the ladder top.
  const box = (a, b, w, h, color) => {
    g.fillStyle = color
    g.fillRect(a, b, w, h)
  }

  // Layer fractured ice below a bright snow lip.
  for (let i = -29; i <= 53; i += 4) {
    const edge = Math.round(Math.sqrt(Math.max(0, 1 - ((i - 12) / 42) ** 2)) * 18)
    const length = Math.round(8 + 5 * Math.cos(i * 3))
    box(i, -9 - edge, 4, 2 * edge + length, '#273755')
    box(i, -8, 3, edge + length - 3, '#6889bc')
    box(i, -8 - edge, 4, 2 * edge, '#a4dafb')
    box(i, -8 - edge, 4, Math.max(0, 2 * edge - 5), '#f3fcff')
  }

  // Dark outlines keep the rungs visible on both granite and snow.
  for (const rail of [-13, 13]) {
    box(rail - 2, -4, 5, bottom - top + 5, '#251c30')
    box(rail - 1, -3, 3, bottom - top + 3, '#995632')
    box(rail - 1, -3, 1, bottom - top + 3, '#ffcb75')
  }
  for (let y = 5; y < bottom - top; y += 9) {
    box(-16, y, 33, 5, '#251c30')
    box(-15, y + 1, 31, 3, '#9d4c29')
    box(-15, y + 1, 31, 1, '#ffc377')
    for (const tie of [-13, 13]) box(tie - 1, y, 3, 4, '#e99a46')
  }
  g.restore()
}

// A pair of stones with a pale cap is visible to anyone on foot.
// Sahara lights the caps in order, leading toward the unopened chest.
export function drawTrail(g, path, time, guided) {
  if (guided) {
    g.save()
    g.beginPath()
    for (const point of path) g.lineTo(point.x, point.y)
    g.lineWidth = 3
    g.strokeStyle = '#7031137a'
    g.stroke()
    g.lineWidth = 2
    g.strokeStyle = '#ffe476'
    g.setLineDash([5, 6])
    g.lineDashOffset = -time * 22
    g.stroke()
    g.restore()
  }
  let count = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 35)
    for (let j = 0; j < steps; j++) {
      const x = Math.round(a.x + (b.x - a.x) * j / steps)
      const y = Math.round(a.y + (b.y - a.y) * j / steps)
      const bright = guided && (Math.floor(time * 6) - count++) % 5 === 0
      if (bright) {
        g.fillStyle = '#ffda5c66'
        g.beginPath()
        g.arc(x, y - 3, 10, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = '#352739'
      g.fillRect(x - 5, y - 2, 10, 4)
      g.fillRect(x - 4, y - 6, 8, 4)
      g.fillRect(x - 2, y - 9, 4, 3)
      g.fillStyle = guided ? '#ffb52e' : '#aa9681'
      g.fillRect(x - 4, y - 2, 7, 2)
      g.fillStyle = guided ? '#fff897' : '#f6e1bc'
      g.fillRect(x - 3, y - 5, 5, 2)
      g.fillRect(x - 1, y - (bright ? 10 : 8), 2, 2)
    }
  }
}

// Only Sahara adds the hidden turns to the regional map and minimap.
export function mapTrail(g, path, px, py) {
  g.save()
  g.beginPath()
  for (const {x, y} of path) g.lineTo(px(x), py(y))
  g.lineWidth = 3
  g.strokeStyle = '#422632'
  g.stroke()
  g.setLineDash([4, 3])
  g.strokeStyle = '#ffdc52'
  g.stroke()
  g.restore()
}
