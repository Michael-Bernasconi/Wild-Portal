import {distance} from '../world/world.js'

// Bolts travel in a straight line. The extra range gives a guardian room to punish retreat.
export const wandRange = 225
export const volleyRange = 274
export const chargeTime = 0.85
const hitRadius = 12

// A click on a creature aims at its feet. Keyboard and controller target the closest enemy.
export function wandAim(player, enemies, point, range = wandRange) {
  let target = point, best = range
  for (const e of enemies) {
    const d = distance(player, e)
    if (d > best) continue
    if (point) {
      const size = e.type === 'boss' ? 36 : 20
      if (Math.abs(e.x - point.x) > size || point.y < e.y - size * 2 || point.y > e.y + 6) continue
    }
    best = d
    target = e
  }
  if (target) return Math.atan2(target.y - player.y, target.x - player.x)
  return {front: Math.PI / 2, back: -Math.PI / 2, left: Math.PI, right: 0}[player.face]
}

// Keep flight data separate from save files and from the cosmetic particle system.
export function bolt(origin, angle, damage, hostile = false) {
  return {
    x: origin.x, y: origin.y, dx: Math.cos(angle), dy: Math.sin(angle), damage, hostile,
    remaining: hostile ? volleyRange : wandRange
  }
}

// Test the whole traveled segment to catch the first hit even on a slow frame.
export function advanceBolt(shot, dt, targets) {
  const step = Math.min(shot.remaining, dt * (shot.hostile ? 155 : 315))
  let first = null, nearest = step
  for (const target of targets) {
    const x = target.x - shot.x, y = target.y - shot.y
    const radius = target.type === 'boss' ? 25 : hitRadius
    const along = x * shot.dx + y * shot.dy
    const across = x * shot.dy - y * shot.dx
    if (Math.abs(across) > radius) continue
    const half = Math.sqrt(radius * radius - across * across)
    if (along + half < 0 || along - half > nearest) continue
    first = target
    nearest = Math.max(0, along - half)
  }
  shot.x += shot.dx * nearest
  shot.y += shot.dy * nearest
  shot.remaining -= step
  return first
}

// Draw a crystal-tipped wand once for the traveler's hand, hotbar and recipe.
export function wandSprite() {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 32
  const g = canvas.getContext('2d')
  // Paint a rectangular detail on the wand icon in sprite pixels.
  const box = (x, y, w, h, color) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  box(5, 10, 6, 21, '#231838')
  box(6, 12, 4, 18, '#93503d')
  box(6, 13, 1, 16, '#ffb060')
  for (const y of [14, 17, 26, 29]) {
    box(5, y, 6, 2, '#c67625')
    box(5, y, 5, 1, '#fff781')
  }
  for (const side of [1, 12]) {
    box(side, 6, 3, 6, '#ffa62b')
    box(side + 1, 6, 1, 5, '#fffca3')
  }
  box(3, 11, 10, 3, '#ffb72b')
  box(4, 11, 8, 1, '#fff598')
  for (let y = 0; y < 12; y++) {
    const w = Math.min(y + 1, 12 - y, 5)
    box(8 - w, y, w * 2, 1, '#3a217f')
    if (w > 1) box(9 - w, y, w * 2 - 2, 1, y < 7 ? '#9d62ff' : '#6437da')
    if (w > 2) box(9 - w, y, 2, 1, y < 6 ? '#ffffff' : '#67ffff')
  }
  return canvas
}

// Aim lines use the same locked angles and range as the projectiles that follow.
export function drawVolley(g, e, region) {
  const charge = 1 - e.cast / chargeTime
  for (const offset of region.volley) {
    g.save()
    g.translate(e.x, e.y)
    g.rotate(e.aim + offset)
    g.fillStyle = '#ff293732'
    g.fillRect(0, -hitRadius, volleyRange, hitRadius * 2)
    g.fillStyle = '#ff5568'
    g.fillRect(0, -1, volleyRange, 2)
    g.fillStyle = '#fff4bd'
    for (let x = charge * 24; x < volleyRange; x += 24) g.fillRect(x, -1, 6, 2)
    g.restore()
  }
}

// Bright cores and fading tails separate player spells from incoming fire.
export function drawBolt(g, shot, color) {
  g.save()
  g.translate(shot.x, shot.y)
  g.fillStyle = '#18132966'
  g.fillRect(-5, -2, 10, 4)
  g.translate(0, -13)
  g.rotate(Math.atan2(shot.dy, shot.dx))
  g.fillStyle = color
  for (let i = 4; i > 0; i--) {
    g.globalAlpha = 1 - i * 0.2
    g.fillRect(-5 * i, i - 5, 7, 10 - 2 * i)
  }
  g.globalAlpha = 1
  g.fillStyle = shot.hostile ? '#f32742' : '#6e28cc'
  g.fillRect(-6, -6, 12, 12)
  g.fillStyle = color
  g.fillRect(-5, -5, 10, 10)
  g.fillStyle = '#fffde5'
  g.fillRect(-3, -2, 6, 4)
  g.fillRect(-1, -4, 2, 8)
  g.restore()
}
