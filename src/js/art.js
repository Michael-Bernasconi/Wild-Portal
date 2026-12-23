import {terrain} from './terrain.js'
import {river, width, gate, shrines, bridges, limit, clamp, distance} from './world.js'
import {slots} from './game.js'

export const sprites = {}
export const icons = {}

// Cut a sprite sheet into canvas images and matching icons for the interface.
async function load(file, defs) {
  const img = new Image()
  img.src = new URL('../assets/sprites/' + file + '.png', import.meta.url)
  await img.decode()
  for (const [key, [x, y, w, h]] of Object.entries(defs)) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', {willReadFrequently: true})
    g.drawImage(img, x, y, w, h, 0, 0, w, h)

    // Keep hard contours when scaling the individual sprites.
    const raw = g.getImageData(0, 0, w, h)
    for (let i = 3; i < raw.data.length; i += 4) raw.data[i] = raw.data[i] > 133 ? 255 : 0
    g.putImageData(raw, 0, 0)
    const result = document.createElement('canvas')
    result.width = Math.round(w * 0.4)
    result.height = Math.round(h * 0.4)
    const ctx = result.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(c, 0, 0, result.width, result.height)
    sprites[key] = result
    icons[key] = result.toDataURL()
  }
}

// Load all sheets in parallel using source rectangles in pixels.
export async function loadArt() {
  const itemDefs = {}
  const itemNames =
    'fist axe pick sword berry wood stone armor pack craft map settings heart energy food sun'
      .split(' ')
  itemNames.forEach(
    (name, i) => itemDefs[name] = [Math.floor(i % 4 * 313.5), Math.floor(i / 4) * 314, 313, 312])
  await Promise.all([
    load('items', itemDefs), load('forest', {
      oak: [8, 5, 398, 381],
      pine: [480, 6, 290, 380],
      elm: [844, 6, 401, 380],
      rock: [9, 495, 377, 275],
      portal: [398, 395, 454, 422],
      obelisk: [908, 427, 278, 363],
      bush: [10, 887, 380, 313],
      crystal: [432, 852, 372, 355],
      sign: [912, 879, 298, 331]
    }),
    load('traveler', {
      front: [74, 22, 266, 367],
      right: [457, 27, 287, 362],
      back: [912, 28, 246, 361],
      slime: [90, 605, 230, 178],
      wolf: [400, 520, 396, 264],
      boss: [808, 420, 441, 383],
      tent: [19, 905, 385, 302],
      fire: [479, 896, 300, 324],
      mushroom: [898, 954, 265, 251],
      portrait: [96, 18, 225, 230]
    })
  ])
}

const round = Math.round

function ellipse(g, x, y, w, h, color) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  g.fill()
}

// Anchor sprites at the bottom center so animation keeps their feet in place.
export function sprite(g, key, x, y, size, flip = false, squash = 0) {
  const img = sprites[key], w = round(size), h = round(w * img.height / img.width) - squash
  g.save()
  g.translate(round(x), round(y))
  if (flip) g.scale(-1, 1)
  g.drawImage(img, -round(w / 2), -h, w, h)
  g.restore()
}

function glow(g, x, y, r, color) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'transparent')
  g.fillStyle = gradient
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

// Bright particles briefly expand into a cross-shaped glint.
function mote(g, x, y, c, a) {
  g.globalAlpha = a
  g.fillStyle = c
  g.fillRect(round(x), round(y), 1, 1)
  if (a > 0.8) {
    g.globalAlpha = a * 0.55
    g.fillRect(round(x) - 1, round(y), 3, 1)
    g.fillRect(round(x), round(y) - 1, 1, 3)
  }
  g.globalAlpha = 1
}

// Fade scenery that hides the player and add particles to glowing objects.
function drawObject(g, o, p, t) {
  const {type: k, size: w, x, y} = o
  if (k === 'mountain') {
    sprite(g, 'rock', x, y, w, false, -24)
    return
  }
  if (o.depleted) {
    sprite(g, 'rock', x, y, 22)
    return
  }
  if (o.flash > 0) g.translate(Math.sin(t * 60) * 2, 0)
  if (p.y < y && p.y > y - w && Math.abs(p.x - x) < w * 0.45) g.globalAlpha = 0.48
  if (o.restored) g.filter = 'hue-rotate(-90deg)'
  sprite(g, k, x, y, w)
  if (o.restored) g.filter = 'none'
  g.globalAlpha = 1
  if (o.damaged) {
    g.fillStyle = '#18202a'
    g.fillRect(x - 9, y + 2, 18, 4)
    g.fillStyle = '#ffc554'
    g.fillRect(x - 8, y + 3, 8, 2)
  }
  const magic = k === 'portal' || k === 'crystal' || k === 'fire'
  if (magic) {
    const c = k === 'portal' && !o.restored ? '#ca7fff' : k === 'fire' ? '#ff8b21' : '#4aefff'
    g.globalCompositeOperation = 'lighter'
    glow(g, x, y - w * 0.5, w * 0.66, c + '36')
    for (let i = 0; i < 32; i++) {
      const u = (i * 0.137 + t * 0.24) % 1
      mote(
        g, x + Math.sin(i * 37) * w * 0.57 + 4 * Math.sin(i + u * 5), y - w * u * 1.14, c,
        Math.sin(u * Math.PI))
    }
    if (k === 'portal')
      for (let i = 0; i < 12; i++) {
        const u = t * 1.3 + i * 0.524
        mote(
          g, x + Math.cos(u) * (11 + i * 1.3), y - 54 + Math.sin(u) * (11 + i * 1.3), '#ffe8ff',
          0.88)
      }
  }
}

// Combine the facing direction, walking cycle and equipped item in one pose.
function character(g, game) {
  const {player: p, slot} = game.s
  const walk = Math.sin(game.walk)
  const dx = round(p.x), dy = round(p.y) - round(Math.abs(walk) * 3)
  if (game.invincible && game.invincible % 0.16 < 0.08) g.globalAlpha = 0.45
  sprite(
    g, p.face === 'left' ? 'right' : p.face, dx, dy, p.face === 'back' ? 23 : 25, p.face === 'left',
    round(walk))
  if (game.hitTime || slot) {
    const dir = p.face === 'left' ? -1 : 1
    g.save()
    g.translate(dx + dir * 9, dy - 10)
    g.scale(dir, 1)
    g.rotate(game.hitTime ? 1.9 - game.hitTime * 14 : -0.5)
    sprite(g, slots[slot], 5, 4, slot ? 18 : 11)
    g.restore()
    if (game.hitTime) {
      g.strokeStyle = '#fffdcdcc'
      g.lineWidth = 2
      g.beginPath()
      g.arc(dx, dy - 10, 23, dir > 0 ? -1 : 2, dir > 0 ? 1 : 4.2)
      g.stroke()
    }
  }
}

// Show the attack radius during wind-up and the health bar after damage.
function creature(g, e, t) {
  const boss = e.type === 'boss', wolf = e.type === 'wolf'
  const w = boss ? 67 : wolf ? 38 : 22
  const jump = e.moving ? round(Math.abs(Math.sin(t * 10)) * 4) : 0
  if (e.wind > 0) {
    ellipse(g, e.x, e.y, boss ? 54 : wolf ? 28 : 23, boss ? 54 : wolf ? 28 : 23, '#dd2a3666')
    mote(g, e.x, e.y - w, '#ffb595', 1)
  }
  if (e.flash > 0) g.globalAlpha = 0.5
  sprite(g, e.type, e.x, e.y - jump, w, e.flip, e.wind ? 3 : round(Math.sin(t * 4)))
  g.globalAlpha = 1
  if (e.hp < e.max || boss) {
    const top = round(e.y - w * 0.92 - 6), x = round(e.x - w * 0.5)
    g.fillStyle = '#261e2d'
    g.fillRect(x, top, w, 5)
    g.fillStyle = '#ff5054'
    g.fillRect(x + 1, top + 1, round((w - 2) * e.hp / e.max), 3)
  }
}

// Draw the visible scene in depth order and return the camera origin for pointer input.
export function paint(g, game, t, fx) {
  const {player: p, objects, enemies, time} = game.s
  const w = g.canvas.width, h = g.canvas.height
  const x = round(p.x - w / 2), y = round(p.y - h / 2 - 13)
  g.imageSmoothingEnabled = false
  g.save()
  g.translate(-x, -y)
  terrain(g, x, y, w, h, t)

  const visible = o => o.x > x - 70 && o.x < x + w + 70 && o.y > y - 10 && o.y < y + h + 160
  const scene = [...objects.filter(visible), ...enemies.filter(visible), p]

  // Draw lower objects last so they overlap anything standing behind them.
  scene.sort((a, b) => a.y - b.y)

  for (const o of scene) {
    const size = o.size || (o.type === 'boss' ? 50 : 23)
    ellipse(g, o.x + size * 0.06, o.y - 2, size * 0.47, size * 0.128, '#163d3080')
    ellipse(g, o.x, o.y - 2, size * 0.29, size * 0.09, '#10263277')
  }

  for (const o of scene) {
    g.save()
    if (o === p)
      character(g, game)
    else if (o.max)
      creature(g, o, t)
    else
      drawObject(g, o, p, t)
    g.restore()
  }

  const night = clamp(Math.abs((time % 1440) / 60 - 12) - 5, 0, 2) / 3
  if (night > 0) {
    g.fillStyle = 'rgba(12,21,76,' + night + ')'
    g.fillRect(x, y, w, h)
    g.globalCompositeOperation = 'lighter'

    for (const o of scene) {
      if (o.type === 'fire') glow(g, o.x, o.y - 10, 88, '#ff7b32ad')
      if (o.type === 'portal') glow(g, o.x, o.y - 48, 92, '#bf65ff99')
    }
    glow(g, p.x, p.y - 10, 58, '#ffe6934d')
    g.globalCompositeOperation = 'source-over'
  }
  for (let i = 0; i < 65; i++) {
    const u = i * 0.725 + t * 0.37
    mote(
      g, x + (i * 157 + t * 6) % w, y + (i * 387 + Math.sin(u) * 13 + h) % h, '#fff59c',
      0.48 + 0.47 * Math.sin(u * 2))
  }

  for (const a of fx) {
    g.globalAlpha = clamp(a.life * 3, 0, 1)
    if (a.text) {
      g.font = 'bold 10px Pixel, monospace'
      g.textAlign = 'center'
      g.lineWidth = 2
      g.strokeStyle = '#15182d'
      g.strokeText(a.text, a.x, a.y)
      g.fillStyle = a.color
      g.fillText(a.text, a.x, a.y)
    } else {
      g.fillStyle = a.color
      g.fillRect(round(a.x), round(a.y), 2, 2)
    }
  }
  g.restore()
  return {x, y}
}

// Center the minimap on the player and the full map on the world origin.
export function drawMap(canvas, s, full = false) {
  const g = canvas.getContext('2d'), n = canvas.width, scale = n / (full ? limit * 2 + 80 : 620)
  g.fillStyle = '#86b653'
  g.fillRect(0, 0, n, n)
  const center = full ? {x: 0, y: 0} : s.player
  const px = x => round((x - center.x) * scale + n / 2),
        py = y => round((y - center.y) * scale + n / 2)
  for (let j = 0; j < n; j++) {
    const y = center.y + (j - n / 2) / scale
    const r = river(y), w = width(y)
    g.fillStyle = '#286f70'
    g.fillRect(px(r - w) - 1, j, round(w * 2 * scale) + 2, 1)
    g.fillStyle = '#36c8d0'
    g.fillRect(px(r - w), j, round(w * 2 * scale), 1)
  }
  g.lineWidth = full ? 5 : 3
  g.strokeStyle = '#f7ce7d'
  g.beginPath()
  for (const [x, y] of [
         [-760, 39], [-120, 39], [0, 0], [gate.x, gate.y], [0, 0], [-60, 0], [-96, -130], [0, -315],
         [30, -504]])
    g.lineTo(px(x), py(y))
  g.moveTo(px(0), py(0))
  g.lineTo(px(5), py(130))
  g.lineTo(px(130), py(491))
  g.stroke()
  for (const y of bridges) {
    g.fillStyle = '#a56336'
    g.fillRect(px(river(y) - 52), py(y) - 2, round(104 * scale), 4)
  }

  for (const o of s.objects) {
    const x = px(o.x), y = py(o.y)
    if (x < -10 || y < -10 || x > n + 10 || y > n + 10) continue
    if (['oak', 'pine', 'elm', 'mountain', 'rock'].includes(o.type)) {
      const rock = o.type === 'rock' || o.type === 'mountain', w = round(o.size * scale * 0.41)
      ellipse(g, x, y, w, w, rock ? '#59635f' : '#246337')
      ellipse(g, x - 1, y - 2, w * 0.78, w * 0.76, rock ? '#a1a696' : '#3e883e')
    }
    if (o.type === 'fire' || o.type === 'tent') sprite(g, o.type, x, y, 13)
  }
  for (const o of s.enemies) ellipse(g, px(o.x), py(o.y), 2, 2, '#d53138')

  for (const o of shrines) {
    const x = px(o.x), y = py(o.y)
    if (!s.objects.some(a => a.type === 'crystal' && a.depleted && a.x === o.x))
      sprite(g, 'crystal', x, y + 8, 17)
  }
  sprite(g, 'portal', px(gate.x), py(gate.y) + 7, 18)
  const a = px(s.player.x), b = py(s.player.y)
  g.beginPath()
  g.moveTo(a, b - 7)
  g.lineTo(a + 5, b + 5)
  g.lineTo(a, b + 3)
  g.lineTo(a - 5, b + 5)
  g.closePath()
  g.strokeStyle = '#182033'
  g.lineWidth = 3
  g.stroke()
  g.fillStyle = '#fff9de'
  g.fill()
}
