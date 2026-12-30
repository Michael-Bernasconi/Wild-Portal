// The same forecast drives the HUD, map, ambience, gameplay and particle effects.
export const climates = [
  {name: 'Rain', effect: 'Hunger drains 25% slower.', tint: '#25487a', hunger: 0.75},
  {name: 'Sandstorm', effect: 'Movement slows by 12%.', tint: '#e5a545', speed: 0.88},
  {name: 'Blizzard', effect: 'Sprinting costs 25% more stamina.', tint: '#a4defb', sprint: 1.25},
  {name: 'Night fog', effect: 'Wild creatures notice you at shorter range.', tint: '#9384ba', sight: 0.6},
  {name: 'Ashfall', effect: 'Stamina recovers 20% slower.', tint: '#702d24', recovery: 0.8},
  {name: 'Acid rain', effect: 'Hunger drains 30% faster.', tint: '#80bd31', hunger: 1.3},
  {name: 'Ion storm', effect: 'Abilities recharge 50% faster.', tint: '#4748aa', recharge: 1.5},
  {name: 'Meteor shower', effect: 'Recover 2 HP per second.', tint: '#534194', heal: 2}
]

// Each three-hour window has one front. Deriving it from the adventure seed
// keeps the forecast stable through saves, fast travel and jumps to dawn.
function front(s, window) {
  const start = 450 + window * 180
  const hash = Math.imul(s.seed ^ Math.imul(window, 7919) ^ (s.world * 1103), 0x9e3779b1) >>> 0
  const from = start + 54 + hash % 36
  const to = from + 48 + (hash >>> 12) % 34
  return {from, to}
}

// Report the current conditions, the next change and the fade at either edge of a front.
export function forecast(s) {
  const climate = climates[s.world]
  if (!climate || !Number.isFinite(s.time)) return null
  const window = Math.floor((s.time - 450) / 180)
  const current = front(s, window)
  const {from, to} = s.time >= current.to ? front(s, window + 1) : current
  if (s.time < from) return {name: 'Clear skies', next: climate.name, until: from, strength: 0}
  const strength = Math.min(1, (s.time - from) / 6, (to - s.time) / 6)
  return {...climate, next: 'Clear skies', until: to, strength}
}

// Let the existing regional armor ward and Fen elixir block weather penalties.
export function weatherEffects(s, protectedFromHazards) {
  if (protectedFromHazards && [1, 2, 4, 5].includes(s.world)) return {}
  return forecast(s) || {}
}

// Draw weather in screen space. Only the mist and wind bands need gradients.
// Keep attack warnings legible by easing the overlay during guardian fights.
export function drawWeather(g, s, t, w, h) {
  const sky = forecast(s)
  if (!sky?.strength) return
  const i = s.world, strength = sky.strength * (s.stage === 1 ? 0.6 : 1)
  g.save()
  g.resetTransform()
  g.scale(g.canvas.width / w, g.canvas.height / h)
  g.fillStyle = sky.tint
  g.globalAlpha = strength * (i === 3 ? 0.09 : 0.16)
  g.fillRect(0, 0, w, h)
  if (i === 3 || i === 1) {
    for (let j = 0; j < 9; j++) {
      const x = (w * 1.7 * j + t * (i === 3 ? 12 : 55)) % (w + 340) - 170
      const y = h * ((j * 0.47) % 1) + 10 * Math.sin(t + j)
      const cloud = g.createRadialGradient(x, y, 0, x, y, 105)
      cloud.addColorStop(0, i === 3 ? '#cec1fa' : '#fcdc9e')
      cloud.addColorStop(1, 'transparent')
      g.globalAlpha = strength * 0.18
      g.fillStyle = cloud
      g.fillRect(x - 105, y - 105, 210, 210)
    }
  }

  // Localized sheet lightning gives the industrial storm a soft pulse.
  if (i === 6) {
    const strike = Math.floor(t / 3), pulse = (t % 3) / 0.65
    if (pulse < 1) {
      let x = w * (0.5 + 0.35 * Math.sin(strike * 37))
      g.globalAlpha = strength * Math.sin(pulse * Math.PI) * 0.65
      g.strokeStyle = '#b7fcff'
      g.shadowBlur = 7
      g.shadowColor = '#49bfff'
      g.beginPath()
      g.moveTo(x, 0)
      for (let j = 1; j <= 10; j++) {
        x += Math.sin(j * 23 + strike) * 19
        g.lineTo(x, h * j / 24)
      }
      g.stroke()
      g.shadowBlur = 0
    }
  }

  // Seed the streaks by particle number to keep their motion continuous.
  const count = Math.min(380, Math.ceil(w * h / 900))
  const rain = i === 0 || i === 5 || i === 6
  const color = ['#c4eaff', '#ffd690', '#fff', '#dacbff', '#d2baba', '#cdff68', '#a8ebff', '#ffedaf'][i]
  g.fillStyle = g.strokeStyle = color
  for (let k = 0; k < count; k++) {
    const phase = k * 0.71, depth = 0.55 + 0.45 * (k % 7) / 6
    const star = i === 7 && k % 16 === 0
    const dx = rain ? -52 : i === 1 ? 150 : i === 2 ? 66 : star ? -140 : 11
    const dy = rain ? 215 : star ? 108 : i === 2 ? 52 : i === 4 ? 25 : 4
    const x = ((k * 151.7 + t * dx * depth) % w + w) % w
    const y = (k * 239.2 + t * dy * depth + h + Math.sin(phase + t * 1.8) * (rain ? 1 : 7)) % h
    g.globalAlpha = strength * depth * (i === 3 ? 0.18 : 0.62)
    if (rain) {
      // Stepped streaks stay sharp when the low-resolution canvas is enlarged.
      const left = Math.round(x), top = Math.round(y)
      for (let j = 0; j < (depth > 0.8 ? 3 : 2); j++)
        g.fillRect(left + j, top - j * 4, 1, 4)
      if (k % 3 === 0) g.fillRect(left, top + 3, 1, 2)
    } else if (star || (i === 1 && k % 4 === 0)) {
      g.beginPath()
      g.moveTo(x, y)
      const length = (star ? 0.15 : 0.1) * depth
      g.lineTo(x - dx * length, y - dy * length)
      g.stroke()
    } else {
      const size = depth > 0.85 && (i === 2 || i === 4) ? 2 : 1
      g.fillRect(Math.round(x), Math.round(y), size, size)
    }
  }
  g.restore()
}

// Storm-only plants follow the same clock as the forecast, including the fade in.
export const forecastsActive = s => !!forecast(s)?.effect
