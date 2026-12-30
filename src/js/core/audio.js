import {forecast} from '../world/weather.js'
import {bankDistance, clamp, distance, gateFor, onBridge, trail} from '../world/world.js'

// Convert MIDI notes to hertz, using A4 (note 69) as the reference.
const pitch = note => 440 * 2 ** ((note - 69) / 12)

// Vary repeated impacts and footsteps by up to 6% in either direction.
const vary = () => 0.94 + Math.random() * 0.12

// Short melodic cues share the same scale as the forest theme.
const cues = {
  navigate: [72],
  select: [67, 74],
  back: [69, 64],
  error: [49, 44],
  equip: [62, 69],
  pickup: [76, 81],
  start: [50, 57, 62, 65, 69, 76],
  save: [62, 69, 74],
  level: [62, 66, 69, 74, 81],
  rest: [57, 64, 69, 74],
  portal: [50, 62, 69, 76],
  death: [62, 57, 53, 50],
  win: [50, 57, 62, 66, 69, 74, 76, 81]
}

// Each phrase starts with a bass note followed by eight melody beats. Zero means a rest.
const phrases = [
  [38, 69, 0, 74, 76, 77, 0, 76, 0],
  [34, 74, 0, 69, 0, 65, 0, 0, 0],
  [41, 65, 69, 72, 0, 69, 0, 77, 0],
  [36, 76, 0, 72, 0, 67, 0, 0, 0],
  [38, 0, 62, 65, 69, 0, 72, 74, 0],
  [34, 77, 0, 81, 0, 77, 0, 74, 0],
  [36, 76, 0, 72, 67, 0, 64, 0, 0],
  [38, 65, 0, 64, 0, 62, 0, 0, 0]
]

export class GameAudio {
  // Keep preferences available before the browser allows audio playback.
  constructor() {
    this.enabled = true
    this.levels = {effects: 75, ambience: 75, music: 50}
    this.context = null
    this.playing = false
    this.hidden = false
    this.lastPlayed = new Map()
    this.resetScene()
  }

  // Keep the default channel levels when loading older saves with only a master switch.
  restore(enabled, levels) {
    this.enabled = enabled !== false
    for (const key of Object.keys(this.levels)) {
      if (Number.isFinite(levels?.[key])) this.levels[key] = clamp(levels[key], 0, 100)
    }
    this.mix()
  }

  // Browsers require a user gesture before audio playback can start.
  unlock() {
    if (!this.enabled || !globalThis.AudioContext || this.unavailable) return
    try {
      if (!this.context) this.connect(new AudioContext())
      if (this.context.state === 'suspended') this.context.resume().catch(() => {})
    } catch {
      // The game remains playable on devices without an audio output.
      this.unavailable = true
      this.context = null
    }
  }

  // Route all three channels through a master volume and a compressor to soften loud peaks.
  connect(context) {
    this.context = context
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 6
    limiter.connect(context.destination)
    this.master = this.gain(limiter, this.enabled ? 1 : 0)
    for (const key of Object.keys(this.levels)) this[key] = this.gain(this.master, 0)

    // Reuse a single noise buffer for impacts, footsteps and environmental sounds.
    this.noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

    this.wind = this.loop('noise', 430)
    this.stream = this.loop('noise', 1450)
    this.hum = this.loop('sine', 110)
    this.shimmer = this.loop('sine', 165.5)
    this.mix()
  }

  // Create a volume control and connect it to the next node in the audio chain.
  gain(output, value) {
    const node = this.context.createGain()
    node.gain.value = value
    node.connect(output)
    return node
  }

  // Fade the world out under menus while keeping interface feedback audible.
  mix() {
    if (!this.context) return
    const now = this.context.currentTime
    this.master.gain.setTargetAtTime(this.enabled && !this.hidden ? 1 : 0, now, 0.01)
    for (const [key, level] of Object.entries(this.levels)) {
      const audible = key === 'effects' || this.playing
      this[key].gain.setTargetAtTime(audible ? level / 100 : 0, now, 0.035)
    }
  }

  // Start a silent ambient loop and return its volume parameter for distance-based fades.
  loop(type, frequency) {
    const ctx = this.context
    const volume = this.gain(this.ambience, 0)
    if (type === 'noise') {
      const source = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = frequency
      source.buffer = this.noise
      source.loop = true
      source.connect(filter).connect(volume)
      source.start(0, Math.random() * 2)
    } else {
      const source = ctx.createOscillator()
      source.frequency.value = frequency
      source.connect(volume)
      source.start()
    }
    return volume.gain
  }

  // Give every transient a short attack and a smooth decay to avoid clicks.
  envelope(output, time, length, volume, attack) {
    const node = this.gain(output, 0)
    node.gain.setValueAtTime(0, time)
    node.gain.linearRampToValueAtTime(volume, time + attack)
    node.gain.exponentialRampToValueAtTime(0.00001, time + length)
    return node
  }

  // Schedule a note in seconds. Different start and end frequencies create a pitch slide.
  tone(hz, endHz, length, volume, delay = 0, type = 'sine', output = this.effects, attack = 0.006) {
    const ctx = this.context
    const time = ctx.currentTime + delay
    const source = ctx.createOscillator()
    source.type = type
    source.frequency.setValueAtTime(hz, time)
    source.frequency.exponentialRampToValueAtTime(endHz, time + length)
    source.connect(this.envelope(output, time, length, volume, attack))
    source.start(time)
    source.stop(time + length)
  }

  // Sweep a filter across a random slice of noise for rustles, impacts and whooshes.
  puff(hz, endHz, length, volume, delay = 0, output = this.effects) {
    const ctx = this.context
    const time = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    source.buffer = this.noise
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, time)
    filter.frequency.exponentialRampToValueAtTime(endHz, time + length)
    source.connect(filter).connect(this.envelope(output, time, length, volume, 0.008))
    source.start(time, Math.random() * 2)
    source.stop(time + length)
  }

  // Play a named effect, briefly suppressing repeats of the same sound.
  play(name) {
    if (!this.context || !this.enabled || this.hidden || !this.levels.effects) return

    // Avoid queuing effects while waiting for the first browser audio gesture.
    if (this.context.state === 'suspended' && !globalThis.navigator?.userActivation?.isActive) return

    const now = this.context.currentTime
    const gap = name === 'rest' ? 1.5 : 0.055
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < gap) return
    this.lastPlayed.set(name, now)

    // Longer cues echo each note one octave higher.
    if (cues[name]) {
      const long = cues[name].length > 2
      const speed = name === 'death' ? 0.21 : long ? 0.105 : 0.055
      cues[name].forEach((note, i) => {
        const hz = pitch(note)
        const delay = speed * i + (name === 'pickup' ? 0.09 : 0)
        this.tone(hz, hz, long ? 0.95 : 0.19, long ? 0.14 : 0.085, delay, 'triangle')
        if (long) this.tone(hz * 2, hz * 2, 0.52, 0.038, delay + 0.11)
      })
      return
    }

    const v = vary()
    switch (name) {
      // The tower calls twice. The smaller brass bell answers with a single, higher strike.
      case 'bellCall':
      case 'bellAnswer': {
        const tower = name === 'bellCall', hz = tower ? 326 : 816
        for (const delay of tower ? [0, 0.78] : [0]) {
          this.tone(hz, hz, 1.65, 0.13, delay)
          this.tone(hz * 2.03, hz * 2.03, 0.9, 0.055, delay)
          this.tone(hz * 3.74, hz * 3.74, 0.32, 0.026, delay)
        }
        break
      }

      // The latch clicks just before the lid swings open.
      case 'chest':
        this.puff(3700, 900, 0.09, 0.4)
        this.tone(170, 390, 0.26, 0.11, 0.06, 'triangle')
        this.puff(1200, 460, 0.19, 0.25, 0.21)
        break

      // A broken shield adds a cascade of short glassy impacts.
      case 'shield':
      case 'shatter':
        this.tone(920 * v, 580, 0.28, 0.16)
        this.puff(4100, 1550, 0.17, 0.34)
        if (name === 'shatter') {
          for (let i = 0; i < 6; i++)
            this.tone(2400 * vary(), 870 * vary(), 0.21, 0.07, i * 0.029)
        }
        break

      // The rising warning leaves time to sidestep before the volley fires.
      case 'charge':
        this.tone(140, 740, 0.8, 0.13, 0, 'triangle')
        this.puff(430, 2800, 0.83, 0.23)
        break

      case 'cast':
      case 'volley':
        this.tone(name === 'cast' ? 1260 : 510, 160, 0.26, 0.18, 0, 'triangle')
        this.puff(4300, 470, 0.3, 0.26)
        break

      case 'slam':
        this.puff(1100, 84, 0.44, 0.68)
        this.tone(132, 32, 0.44, 0.38, 0, 'triangle')
        break

      // Combine a sharp initial crack with the lower resonance of the material.
      case 'wood':
        this.puff(2200, 350, 0.17, 0.44)
        this.tone(236 * v, 110, 0.17, 0.3, 0, 'triangle')
        this.tone(385 * v, 240, 0.09, 0.1, 0.04)
        break

      case 'stone':
      case 'craft':
      case 'upgrade':
      case 'build':
        for (const delay of name === 'stone' ? [0] : [0, 0.13, 0.29]) {
          this.puff(4200, 780, 0.13, 0.34, delay)
          const hz = name === 'build' ? 214 : 984
          this.tone(hz * v, hz * 0.94, 0.24, 0.12, delay, 'triangle')
          this.tone(hz * 1.56, hz * 1.5, 0.18, 0.058, delay)
        }
        break

      case 'crystal':
        for (const [i, hz] of [587, 880, 1175, 1760, 2349].entries())
          this.tone(hz, hz, 1.15, 0.105, i * 0.055)
        break

      case 'cook':
        this.puff(1700, 4100, 0.48, 0.2)
        this.tone(195, 260, 0.12, 0.09)
        this.tone(260, 390, 0.12, 0.12, 0.18)
        break

      case 'berry':
      case 'eat':
        this.puff(3400, 980, 0.24, 0.27)
        this.puff(2000, 530, 0.18, 0.24, 0.08)
        if (name === 'eat') this.tone(240, 98, 0.13, 0.18, 0.07)
        break

      // Dodges and weapon swings share the same rush of air.
      case 'dash':
      case 'swing':
      case 'sword':
        this.puff(800 * v, 4600, 0.16, 0.34)
        this.puff(2900, 240, 0.26, 0.25, 0.055)
        if (name === 'dash') this.tone(310, 64, 0.25, 0.12)
        if (name === 'sword') this.tone(1260, 970, 0.26, 0.065, 0.025)
        break

      case 'hit':
      case 'damage':
        this.puff(1300, 200, 0.21, 0.55, 0.035)
        this.tone(176 * v, 44, 0.3, 0.38, 0.035, 'triangle')
        if (name === 'damage') this.tone(340, 75, 0.32, 0.085, 0.05, 'sawtooth')
        break

      // Each creature gives a distinct warning before its attack lands.
      case 'slime':
        this.tone(350 * v, 85, 0.2, 0.17)
        this.tone(220, 550, 0.14, 0.12, 0.085)
        break

      case 'wolf':
        this.puff(460, 180, 0.42, 0.47)
        this.tone(134 * v, 73, 0.34, 0.087, 0, 'sawtooth')
        break

      case 'boss':
      case 'awaken':
      case 'fallen':
        this.puff(580, 76, 0.9, 0.65)
        this.tone(114, 39, 0.93, 0.36, 0, 'triangle')
        this.tone(62, name === 'fallen' ? 28 : 124, 0.88, 0.085, 0.08, 'sawtooth')
        if (name !== 'boss') this.tone(147, 37, 1.7, 0.3, 0.45, 'triangle')
        break
    }
  }

  // Restart footsteps, wildlife calls and music when entering a new or saved world.
  resetScene() {
    this.lastPosition = null
    this.walked = 0
    this.nextAmbient = 0
    this.nextCall = 0
    this.nextBeat = 0
    this.beat = 0
  }

  // Count actual ground covered so walking into an obstacle stays silent.
  footsteps(player, index = 0, riding = false) {
    if (this.lastPosition) this.walked += distance(this.lastPosition, player)
    this.lastPosition = {x: player.x, y: player.y}
    if (this.walked < (riding ? 34 : 19)) return
    this.walked = 0
    if (!this.levels.effects) return

    const {x, y} = player
    // Use the walkable deck so steps change on both north-south and east-west crossings.
    const bridge = onBridge(x, y, index)
    // A close pair of hollow hoofbeats follows distance, so stopping is silent.
    if (riding) {
      this.tone((bridge ? 360 : 220) * vary(), 72, 0.09, 0.23, 0, 'triangle')
      this.tone(155 * vary(), 62, 0.085, 0.19, 0.075, 'triangle')
      this.puff(1200, 240, 0.085, 0.16)
      return
    }
    const grass = index >= 0 && index !== 6 && trail(x, y, index) > 13
    this.puff(bridge ? 800 : grass ? 3400 : 1750, 340, 0.14, 0.17)
    this.tone((bridge ? 230 : 128) * vary(), 70, 0.115, bridge ? 0.17 : 0.085, 0, 'triangle')
  }

  // Distance controls the river, portal and campfire. Wildlife changes at dusk.
  landscape(state, night, now) {
    const p = state.player
    const bank = bankDistance(p.x, p.y, state.world)
    // The cave, industrial conduit and floating islands have no flowing water.
    const water = [-1, 6, 7].includes(state.world) ? 0 : clamp(1 - bank / 105, 0, 1)
    const portal = state.world === -1 ? 0 : clamp(1 - distance(p, gateFor(state.world)) / 115, 0, 1)
    // Use the existing ambience channel so weather follows its volume and mute controls.
    const storm = forecast(state)?.strength || 0
    const rain = [0, 5, 6].includes(state.world) ? storm : 0
    this.wind.setTargetAtTime(0.062 + storm * 0.09 + Math.sin(now * 0.58) * 0.018, now, 0.35)
    this.stream.setTargetAtTime(water * 0.15 + rain * 0.08, now, 0.18)
    this.hum.setTargetAtTime(portal * 0.062, now, 0.16)
    this.shimmer.setTargetAtTime(portal * (0.03 + Math.sin(now * 3) * 0.012), now, 0.14)

    // Irregular bursts make nearby campfires crackle without a fixed rhythm.
    const fire = state.objects.find(o => o.type === 'fire' && distance(p, o) < 70)
    if (fire && Math.random() < 0.45) {
      const volume = 0.21 * (1 - distance(p, fire) / 70)
      this.puff(2700 * vary(), 420, 0.08, volume, 0, this.ambience)
      this.puff(530, 210, 0.35, volume, 0.04, this.ambience)
    }

    // Birds give way to crickets at night. Both fall silent during guardian fights.
    if (now < this.nextCall || state.stage === 1 || state.world === -1) return
    this.nextCall = now + 4 + Math.random() * 7
    const hz = (night ? 3660 : 1850) * vary()
    for (let i = 0; i < 3; i++) {
      const start = night ? hz : hz * [1, 1.3, 1.08][i]
      this.tone(start, start * (night ? 1.02 : 1.46), night ? 0.095 : 0.23,
        night ? 0.012 : 0.025, i * (night ? 0.135 : 0.24), 'sine', this.ambience, 0.024)
    }
  }

  // Alternate a soft plucked melody with a faster pulse during guardian fights.
  score(now, night, battle) {
    if (now < this.nextBeat) return
    const step = this.beat % 8
    const phrase = phrases[Math.floor(this.beat / 8)]
    const root = pitch(phrase[0])
    this.nextBeat = now + (battle ? 0.32 : night ? 0.88 : 0.68)
    this.beat = (this.beat + 1) % (phrases.length * 8)

    if (battle) {
      this.tone(step % 2 ? 110 : 73, 43, 0.31, 0.17, 0, 'triangle', this.music)
      if (step % 4 === 0) this.puff(460, 160, 0.35, 0.34, 0, this.music)
    } else if (step === 0) {
      for (const hz of [root, root * 1.5, root * 2]) {
        this.tone(hz, hz * 1.003, 5, 0.065, 0, 'sine', this.music, 0.43)
      }
    }

    // Drop the melody by one octave at night and during combat.
    if (!phrase[step + 1]) return
    const hz = pitch(phrase[step + 1] - (night || battle ? 12 : 0))
    this.tone(hz, hz, 1.8, 0.086, 0, 'triangle', this.music)
    this.tone(hz * 2, hz * 2, 0.72, 0.024, 0.01, 'sine', this.music)
    this.tone(hz, hz, 1.6, 0.025, 0.31, 'sine', this.music)
  }

  // Follow the audio clock each frame. A null state pauses the world mix in menus.
  update(state) {
    if (!this.context) return
    if (this.playing !== !!state) {
      this.playing = !!state
      this.lastPosition = null
      this.mix()
    }
    if (!state || !this.enabled || this.context.state !== 'running') return

    const now = this.context.currentTime
    // Echo Cave and Nightfall always use the nighttime mix.
    const night = state.world === -1 || state.world === 3 ||
      state.time % 1440 < 360 || state.time % 1440 >= 1140
    this.footsteps(state.player, state.world, state.riding)

    // Nearby sound sources change slowly enough to sample every 150 ms.
    if (this.levels.ambience && now >= this.nextAmbient) {
      this.landscape(state, night, now)
      this.nextAmbient = now + 0.15
    }
    if (this.levels.music) this.score(now, night, state.stage === 1)
  }
}
