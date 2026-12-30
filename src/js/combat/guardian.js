import {clamp, distance} from '../world/world.js'

// Both the warning on the ground and the damage check use the same attack geometry.
const slam = {radius: 54, halfAngle: Math.PI, duration: 0.76}
const sweep = {radius: 67, halfAngle: Math.PI * 0.34, duration: 0.64}

// Lock the direction at wind-up so stepping behind the guardian avoids the sweep.
export function insideStrike(e, player) {
  const attack = e.sweeping ? sweep : slam
  const d = distance(e, player)
  if (d >= attack.radius) return false
  const forward = (player.x - e.x) * Math.cos(e.aim) + (player.y - e.y) * Math.sin(e.aim)
  return !e.sweeping || forward >= d * Math.cos(attack.halfAngle)
}

// A loaded battle keeps its current shield, including an already broken one.
export function prepareGuardian(e, index) {
  e.shieldMax = 38 + index * 4
  e.shield ??= e.shieldMax
  e.recharged ??= e.hp <= e.max / 2
  e.aim ??= 0
  e.impact ??= 0
}

// Use one clock for the warning, hit and recovery animation.
export const impactDuration = 0.32

// Later worlds give the traveler a shorter window to dodge.
export function windDuration(e, index) {
  return (e.sweeping ? sweep : slam).duration - index * 0.015
}

// The eight guardians share attack shapes but release energy in their world's color.
const colors = ['#ffd773', '#ffa73b', '#92faff', '#df91ff', '#ff6935', '#b6ff49', '#44eaff', '#ff99d5']
const circle = Math.PI * 2

// Draw a bright edge or a trail along part of the strike.
function arc(g, radius, from, to, color, width) {
  g.beginPath()
  g.arc(0, 0, radius, from, to)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}

// Fill the danger zone from the center as the strike approaches its locked target.
export function warnGuardian(g, e, index) {
  const {radius, halfAngle} = e.sweeping ? sweep : slam
  const charge = clamp(1 - e.wind / windDuration(e, index), 0, 1)
  g.save()
  g.translate(e.x, e.y)
  g.rotate(e.aim)
  g.beginPath()
  if (e.sweeping) g.moveTo(0, 0)
  g.arc(0, 0, radius, -halfAngle, halfAngle)
  g.closePath()
  g.fillStyle = '#bd142e55'
  g.fill()
  g.strokeStyle = '#ff4845'
  g.lineWidth = 2
  g.stroke()
  g.clip()
  arc(g, radius * charge, -halfAngle, halfAngle, '#ffba69', 2)
  arc(g, radius * charge / 2, -halfAngle, halfAngle, '#ff3b2859', radius * charge)
  g.restore()
}

// A rising slam hangs briefly at its apex. The sweep pulls back before lunging.
export function guardianPose(e, index) {
  const charge = clamp(1 - e.wind / windDuration(e, index), 0, 1)
  const recoil = e.impact / impactDuration
  const offset = e.sweeping ? (e.wind > 0 ? -9 * charge : 14 * recoil) : 0
  const lift = !e.sweeping && e.wind > 0 ? 21 * Math.sin(Math.PI * charge ** 2) : 0
  return {x: offset * Math.cos(e.aim), y: offset * Math.sin(e.aim) - lift}
}

// Trace three claws through the sweep or send a ring of debris out from a slam.
export function strikeEffect(g, e, index) {
  const u = 1 - e.impact / impactDuration
  const color = colors[index]
  g.save()
  g.translate(e.x, e.y)
  g.rotate(e.aim)
  g.globalAlpha = 1 - u * u
  if (e.sweeping) {
    const end = sweep.halfAngle * (Math.min(1, u * 1.8 + 0.18) * 2 - 1)
    const start = Math.max(-sweep.halfAngle, end - 1.9 * (1 - u))
    for (const radius of [sweep.radius - 19, sweep.radius - 10, sweep.radius - 1]) {
      arc(g, radius, start, end, color, 5)
      arc(g, radius + 1, start, end, '#fff8db', 2)
    }
  } else {
    const radius = slam.radius * (1 - (1 - u) ** 4)
    arc(g, radius, 0, circle, color, 7 - u * 5)
    arc(g, radius + 2, 0, circle, '#fffcde', 2)
    for (let i = 0; i < 16; i++) {
      g.rotate(circle / 16)
      const r = radius * (i % 2 ? 0.86 : 1)
      g.fillStyle = color
      g.fillRect(r - 8, -2, 14, 4)
      g.fillStyle = '#fffce1'
      g.fillRect(r + 3, -1, 5, 2)
    }
  }
  g.restore()
}

// Segments orbit the shield and scatter outward as the last point breaks.
export function barrier(g, e, t) {
  const flash = (e.shieldFlash || 0) / 0.28
  if (!e.shield && !flash) return
  g.save()
  g.translate(0, -30)
  const radius = 41 + (e.shield ? flash * 3 : (1 - flash) * 19)
  if (e.shield) {
    g.beginPath()
    g.arc(0, 0, radius, 0, circle)
    g.fillStyle = flash > 0.6 ? '#b9ffff62' : '#32baff23'
    g.fill()
    arc(g, radius, 0, circle, '#167ac9', 3)
    arc(g, radius - 1, 0, circle, '#83f8ff', 1)
  } else g.globalAlpha = flash
  g.rotate(t * 0.75)
  for (let i = 0; i < 8; i++) {
    g.rotate(circle / 8)
    if (e.shield) arc(g, radius + 2, -0.22, 0.22, '#b9faff', 2)
    g.fillStyle = '#2c95ff'
    g.fillRect(radius - 3, -3, 6, 6)
    g.fillStyle = '#e0ffff'
    g.fillRect(radius - 2, -2, 4, 4)
  }
  g.restore()
}

// The second half of the campaign adds a fifth guard to each formation.
export const guardCount = index => index < 4 ? 4 : 5

// Spread the escort around the gate. Try nearby angles if water, a camp or the
// player blocks a spawn. Each guard keeps its own home, health and attack delay.
export function summonGuards(game, region) {
  const {world, player, enemies} = game.s
  const count = guardCount(world)
  for (let i = 0; i < count; i++) {
    for (let step = 0; step < 96; step++) {
      const angle = (i / count + 0.06 + step / 32) * Math.PI * 2
      const radius = [105, 85, 125][Math.floor(step / 32)]
      const home = {
        x: Math.round(region.gate.x + Math.cos(angle) * radius),
        y: Math.round(region.gate.y + Math.sin(angle) * radius)
      }
      if (!game.canStand(home, 9) || distance(player, home) < 60 ||
          enemies.some(e => (e.guard || e.type === 'boss') && distance(e, home) < 40)) continue
      const heavy = i % 2, type = heavy ? 'wolf' : 'slime'
      const hp = 21 + world * 12 + heavy * (16 + world * 4) + i * 3
      enemies.push({type, skin: region.fauna?.[heavy] || type, ...home, home,
        guard: true, hp, max: hp, cool: 2.2 + i * 0.3, wind: 0, flash: 0})
      break
    }
  }
}
