import {activeFriend} from '../systems/training.js'

// Coordinates follow the line from the guardian to the original target.
// Each shape carries its own clock so late impacts also get a full warning.
const colors = ['#bef36e', '#ffcc66', '#a8faff', '#df91ff', '#ff763d', '#b6ff49', '#44eaff', '#ff99d5']
const turn = Math.PI * 2
export const warning = 1

// Build the same timed shapes for the warning graphics and collision checks.
export function attackZones(index, cast) {
  const {range, time} = cast
  const age = time - warning
  const u = Math.max(0, age)
  const zones = []

  // Schedule a circle or a ring with a safe center.
  function pool(x, y, radius, duration, delay = 0, inner = 0) {
    zones.push({x, y, radius, inner, age: age - delay, duration})
  }

  // Schedule an oriented strip for a slash or a line of ice.
  function lane(x, y, angle, length, width, duration, delay = 0) {
    zones.push({x, y, angle, length, width, age: age - delay, duration})
  }

  switch (index) {
    case 0: // Roots burst through the ground in a row.
      for (let i = -1; i <= 1; i++) pool(range, i * 49, 26, 0.55)
      break
    case 1: // Three sand traps weave in opposite directions across the dunes.
      for (let i = -1; i <= 1; i++)
        pool(range + i * 52, (i ? -1 : 1) * 90 * Math.sin((u - 0.8) * 2), 21, 2.4)
      break
    case 2: // The Glacier Bear splits the ice in a fan.
      for (const angle of [-0.48, 0, 0.48])
        lane(130 * Math.cos(angle), 130 * Math.sin(angle), angle, 260, 26, 0.55)
      break
    case 3: // The panther cuts across the first slash after a short delay.
      lane(135, 0, 0, 270, 34, 0.26)
      lane(range, 0, Math.PI / 2, 220, 34, 0.26, 0.48)
      break
    case 4: // A wave of lava leaves safe ground behind its rim.
      pool(0, 0, 44 + 150 * u, 1.5, 0, 18 + 150 * u)
      break
    case 5: // Growing toxic pools close off the escape routes.
      for (let i = 0; i < 3; i++)
        pool(range + (i ? 50 : 0), [0, -55, 55][i], 24 + Math.min(u, 1) * 15, 2.1)
      break
    case 6: // The foundry's twin beams sweep a quarter turn.
      for (let i = 0; i < 2; i++) lane(0, 0, (i + u / 2) * Math.PI / 2, 490, 17, 2)
      break
    case 7: // A shower of stars lands in a staggered spiral.
      for (let i = 0; i < 6; i++)
        pool(range + Math.cos(i * 2.4) * i * 19, Math.sin(i * 2.4) * i * 19, 32, 0.4, i * 0.26)
      break
  }
  return zones.filter(z => z.age < z.duration)
}

// Invert the rotations used by the painter to test the traveler's feet.
function touches(zones, boss, target) {
  const dx = target.x - boss.x, dy = target.y - boss.y
  const c = Math.cos(boss.aim), s = Math.sin(boss.aim)
  return zones.some(z => {
    if (z.age < 0) return false
    const x = c * dx + s * dy - z.x, y = c * dy - s * dx - z.y
    if (z.radius) {
      const d = Math.hypot(x, y)
      return d >= z.inner && d <= z.radius
    }
    const a = Math.cos(z.angle), b = Math.sin(z.angle)
    return Math.abs(a * x + b * y) <= z.length / 2 && Math.abs(a * y - b * x) <= z.width / 2
  })
}

// Keep the cast on the saved guardian. Neither dodging nor reloading retargets it.
export function updateSignature(game, boss, dt, range) {
  const {player, world} = game.s
  if (!boss.special) {
    boss.specialDelay = Math.max(0, (boss.specialDelay ?? 4) - dt)
    if (boss.specialDelay || range > 220 || boss.cast > 0 || boss.wind > 0 || boss.cool || boss.impact) return false
    boss.aim = Math.atan2(player.y - boss.y, player.x - boss.x)
    boss.flip = world ? player.x > boss.x : player.x < boss.x
    boss.special = {range, time: 0}
    game.emit('sound', 'charge')
  }
  const cast = boss.special
  if (cast.time < warning && cast.time + dt >= warning) game.emit('sound', 'slam')
  cast.time += dt
  const zones = attackZones(world, cast)
  if (!zones.length) {
    delete boss.special
    boss.specialDelay = 7 - world * 0.25
    boss.cool = 0.65
    return true
  }

  // Overlapping hazards and lingering pools can hit each character only once.
  const damage = 26 + world * 4
  if (!cast.hit && touches(zones, boss, player)) {
    cast.hit = true
    game.damage(damage, 'special')
  }
  const ally = game.party.follower
  if (ally && !cast.hitAlly && activeFriend(game.s) != null && touches(zones, boss, ally)) {
    cast.hitAlly = true
    game.party.damage(damage)
  }
  return true
}

// Jagged seams grow along the warned strip before the ice breaks.
function cracks(g, z) {
  const progress = Math.min(1, z.age + warning)
  g.beginPath()
  g.moveTo(-z.length / 2, 0)
  for (let i = 1; i <= 20 * progress; i++) {
    const x = z.length * (i / 20 - 0.5), y = Math.sin(i * 4) * 7
    g.lineTo(x, y)
    if (i % 3 === 0) {
      g.lineTo(x + 9, Math.sign(y) * 13)
      g.moveTo(x, y)
    }
  }
  g.strokeStyle = z.age < 0 ? '#132d63' : '#ffffff'
  g.stroke()
}

// Dashed outlines are safe. Solid outlines mark the same areas used for damage.
export function drawSignature(g, boss, index) {
  const cast = boss.special
  g.save()
  g.translate(boss.x, boss.y)
  g.rotate(boss.aim)
  for (const z of attackZones(index, cast)) {
    if (z.age < -warning) continue
    const hot = z.age >= 0
    g.save()
    g.translate(z.x, z.y)
    // Show the tracks across the sand before the moving traps become dangerous.
    if (index === 1 && !hot) {
      g.setLineDash([3, 5])
      g.strokeStyle = '#693129bb'
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -2 * z.y)
      g.stroke()
    }
    g.lineWidth = 2
    g.strokeStyle = hot ? '#fffcec' : colors[index]
    g.fillStyle = hot ? colors[index] + 'b0' : '#58153088'
    if (!hot) g.setLineDash([6, 3])
    g.beginPath()
    if (z.radius) {
      g.arc(0, 0, z.radius, 0, turn)
      if (z.inner) {
        g.moveTo(z.inner, 0)
        g.arc(0, 0, z.inner, 0, turn, true)
      }
    } else {
      g.rotate(z.angle)
      g.rect(-z.length / 2, -z.width / 2, z.length, z.width)
    }
    g.fill()
    g.stroke()
    g.setLineDash([])
    if (index === 2) cracks(g, z)
    if (index === 0 && hot) {
      // Thorny shoots pop out of the three root beds.
      for (let i = 0; i < 9; i++) {
        g.rotate(turn / 9)
        g.beginPath()
        g.moveTo(9, -3)
        g.lineTo(20 + 4 * Math.sin(z.age * 6), 0)
        g.lineTo(9, 3)
        g.fillStyle = '#305831'
        g.fill()
      }
    }
    if (z.radius && !z.inner) {
      g.strokeStyle = hot ? '#642827' : colors[index]
      const r = z.radius * (hot ? 0.7 : 1 + z.age)
      g.beginPath()
      if (index === 1) {
        for (let i = 0; i < 36; i++) {
          const a = i * 0.35 + cast.time * 6
          g.lineTo(Math.cos(a) * i * r / 36, Math.sin(a) * i * r / 36)
        }
      } else g.arc(0, 0, r, 0, turn)
      g.stroke()
    }
    g.restore()
  }
  g.restore()
}
