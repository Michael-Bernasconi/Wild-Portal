import {makeWorld, gate, water, limit, distance, clamp, solidRadius, shrines} from './world.js'

export const slots = ['fist', 'axe', 'pick', 'sword', 'berry', 'fire', 'tent']

export const names = {
  fist: 'Bare hands',
  axe: 'Stone axe',
  pick: 'Pickaxe',
  sword: 'Ironwood sword',
  berry: 'Wild berries',
  fire: 'Campfire',
  tent: 'Shelter',
  armor: 'Ranger vest',
  wood: 'Wood',
  stone: 'Stone',
  crystal: 'Dimensional crystal'
}

// Each recipe lists wood cost, stone cost and the description shown in the menu.
export const recipes = {
  pick: [4, 3, 'Mine crystals and gather stone faster.'],
  axe: [3, 2, 'Fell trees in a single strike.'],
  sword: [5, 5, 'Deal heavy damage in combat.'],
  armor: [6, 6, 'Wear it to reduce damage by 40%.'],
  fire: [3, 3, 'Build here. Stay close to heal.'],
  tent: [8, 4, 'Build here. Set a checkpoint and sleep until dawn.']
}

const trees = ['oak', 'pine', 'elm']
const labels = {
  oak: 'Chop wood',
  elm: 'Chop wood',
  pine: 'Chop wood',
  rock: 'Mine stone',
  bush: 'Pick berries',
  sign: 'Read sign',
  obelisk: 'Read inscription',
  crystal: 'Mine crystal',
  portal: 'Inspect portal',
  fire: 'Rest by fire',
  tent: 'Sleep until dawn'
}

// Create the world and player state stored in a save.
export function newGame(seed = Math.random() * 4294967296 >>> 0) {
  return {
    seed,
    ...makeWorld(seed),
    player: {x: 0, y: 8, face: 'front', hp: 100, energy: 100, food: 100, xp: 0, level: 1},
    items: {wood: 0, stone: 0, berry: 0, crystal: 0, fist: 1},
    gathered: {wood: 0, stone: 0},
    slot: 0,
    time: 480,
    stage: 0,
    checkpoint: {x: 0, y: 8}
  }
}

export const maxHP = p => 95 + p.level * 5

export const day = s => Math.floor(s.time / 1440) + 1

export const timeString = s => [Math.floor(s.time / 60) % 24, Math.floor(s.time) % 60]
                                 .map(n => String(n).padStart(2, '0'))
                                 .join(':')

// Derive the current objective from gathered resources, gear and portal progress.
export function quest(s, usingPad = false) {
  const count = (label, n, m) => [label, Math.min(n, m) + '/' + m, n >= m]
  if (!s.items.pick) {
    if (s.gathered.wood < 4 || s.gathered.stone < 3)
      return [
        'First Steps', count('Gather wood', s.gathered.wood, 4),
        count('Gather stone', s.gathered.stone, 3)
      ]
    return ['Tools of Survival', ['Craft a pickaxe', usingPad ? '↑' : 'C']]
  }
  if (s.items.crystal < 3)
    return ['Lost Relics', count('Mine crystals', s.items.crystal, 3),
      ['Find ruins on map', usingPad ? 'View' : 'M']]
  return [
    ['Ancient Echoes', ['Solve the portal puzzle']], ['The Guardian', ['Defeat the Warden']],
    ['One Last Step', ['Stabilize the portal']], ['Wildlands Restored', ['Explore freely']]
  ][s.stage]
}

export class Game {
  // Keep movement and combat timers separate from the saved state.
  constructor(state, emit = () => {}) {
    this.s = state
    this.emit = emit
    this.hitTime = this.cool = this.invincible = this.dash = this.dashCool = 0
    this.walk = 0
    this.runes = []
  }

  message(text) {
    this.emit('message', text)
  }

  // Carry excess XP into the next level and restore health on level-up.
  gain(xp) {
    const p = this.s.player
    p.xp += xp
    if (p.xp >= p.level * 45) {
      p.xp -= p.level * 45
      p.level++
      p.hp = maxHP(p)
      this.emit('level', p.level)
    }
  }

  // Check the map bounds, water and solid objects for the requested clearance.
  canStand(pos, radius = 4) {
    return Math.max(Math.abs(pos.x), Math.abs(pos.y)) < limit && !water(pos.x, pos.y) &&
      !this.s.objects.some(
        o => solidRadius[o.type] && Math.abs(o.x - pos.x) < 48 &&
          Math.hypot(o.x - pos.x, (o.y - pos.y) * 1.45) < solidRadius[o.type] + radius)
  }

  // Resolve each axis separately so the player can slide along obstacles.
  move(p, x, y) {
    if (this.canStand({x: p.x + x, y: p.y})) p.x += x
    if (this.canStand({x: p.x, y: p.y + y})) p.y += y
  }

  // Find the closest usable target, allowing extra reach for larger objects.
  nearby() {
    const {objects, player: p} = this.s
    let best = null, near = 32
    for (const o of objects) {
      if (!labels[o.type] || o.depleted) continue
      const d = distance(o, p) - (solidRadius[o.type] || 3) * 0.65
      if (d < near) {
        best = o
        near = d
      }
    }
    return best
  }

  prompt(o) {
    if (o.type === 'portal' && this.s.stage === 2) return 'Stabilize portal'
    return labels[o.type]
  }

  // Handle the selected landmark, campsite or resource according to its type.
  interact(target = this.nearby()) {
    if (!target) {
      this.message('Move closer to interact')
      return
    }
    const s = this.s, p = s.player, o = target, t = o.type

    if (t === 'sign' || t === 'obelisk') {
      this.emit('panel', t)
      return
    }

    if (t === 'portal') {
      if (s.stage === 1) return this.message('Defeat the Warden first')
      if (s.stage === 2) {
        s.stage = 3
        o.restored = true
        this.emit('win')
        return
      }
      return this.emit(
        'panel',
        s.stage === 3           ? 'complete' :
          s.items.crystal === 3 ? 'puzzle' :
                                  'locked')
    }

    if (t === 'tent') {
      s.time = day(s) * 1440 + 420
      p.hp = maxHP(p)
      p.energy = 100
      s.checkpoint = {x: p.x, y: p.y}
      this.emit('sound', 'rest')
      return this.message('A new dawn • Checkpoint saved')
    }

    if (t === 'fire') {
      p.hp = maxHP(p)
      this.emit('sound', 'rest')
      return this.message('Warmed up • Health restored')
    }

    if (this.cool > 0) return

    if (t === 'crystal' && !s.items.pick) return this.message('Craft a pickaxe first')

    const kind = trees.includes(t) ? 'wood' :
      t === 'rock'                 ? 'stone' :
      t === 'bush'                 ? 'berry' :
                                     'crystal'
    const tool = {wood: 'axe', stone: 'pick', crystal: 'pick'}[kind]
    if (tool && s.items[tool]) s.slot = slots.indexOf(tool)
    if (p.energy < 5) return this.message('Catch your breath')
    this.strike(o, 5)
    o.flash = 0.15
    this.emit('burst', o, kind)

    // Without the matching tool, the first hit only weakens the tree or rock.
    if ((kind === 'wood' || kind === 'stone') && !s.items[tool] && !o.damaged) {
      o.damaged = true
      return
    }

    const n = kind === 'berry' ? 3 : kind === 'crystal' ? 1 : kind === 'wood' ? 4 : 3
    s.items[kind] += n
    if (kind in s.gathered) s.gathered[kind] += n

    // Keep depleted crystals in the world so the map can track collected relics.
    if (kind === 'crystal')
      o.depleted = true
    else
      s.objects.splice(s.objects.indexOf(o), 1)
    this.emit('loot', o, '+' + n + ' ' + names[kind])
    this.gain(kind === 'crystal' ? 30 : 8)
  }

  // Spend materials only after equipping gear or finding room to build.
  craft(key) {
    const s = this.s, p = s.player, [wood, stone] = recipes[key]
    const building = key === 'fire' || key === 'tent'
    if (!building && s.items[key]) return false
    if (s.items.wood < wood || s.items.stone < stone) {
      this.message('Gather more wood and stone')
      return false
    }

    if (building) {
      const size = key === 'fire' ? 28 : 56
      const pos =
        [[0, -31], [32, 0], [-32, 0], [0, 32]]
          .map(([x, y]) => ({x: x + p.x, y: y + p.y}))
          .find(
            a => this.canStand(a, size * 0.44) && !water(a.x - size * 0.45, a.y) &&
              !water(a.x + size * 0.45, a.y) &&
              !s.objects.some(o => distance(o, a) < size * 0.5 + 14) && distance(gate, a) > 70)
      if (!pos) {
        this.message('Find open ground to build')
        return false
      }
      s.objects.push({...pos, type: key, size})
      if (key === 'tent') s.checkpoint = {x: p.x, y: p.y}
    } else {
      s.items[key] = 1
      if (key !== 'armor') s.slot = slots.indexOf(key)
    }

    s.items.wood -= wood
    s.items.stone -= stone
    this.emit('sound', building ? 'build' : 'craft')
    this.message(names[key] + (building ? ' built' : ' equipped'))
    this.gain(12)
    return true
  }

  // A quick slot can equip gear, consume food or open a recipe.
  select(i) {
    const s = this.s, p = s.player, k = slots[i]
    if (k === 'berry') {
      if (!s.items.berry) return this.message('Gather berries from bushes')
      if (p.food >= 100 && p.hp >= maxHP(p)) return this.message('Already full')
      s.items.berry--
      p.food = Math.min(100, p.food + 32)
      p.hp = Math.min(maxHP(p), p.hp + 25)
      this.emit('loot', p, 'Ate berries')
    } else if (!s.items[k])
      this.emit('panel', 'craft', k)
    else {
      s.slot = i
      this.emit('sound', 'equip')
    }
  }

  // Gathering and combat share the same swing animation and cooldown.
  strike(o, cost) {
    const p = this.s.player
    this.cool = 0.32
    this.hitTime = 0.2
    p.energy -= cost
    if (o) p.face = o.x < p.x ? 'left' : 'right'
  }

  // Damage all enemies in reach and award loot or quest progress on defeat.
  attack() {
    const {player: p, enemies, slot} = this.s
    if (this.cool > 0 || p.energy < 6) return

    const hits = enemies.filter(e => distance(e, p) < (e.type === 'boss' ? 56 : 39))
    this.strike(hits[0], 6)

    // Play one swing per attack, even if it misses or hits several enemies.
    this.emit('sound', slots[slot] === 'sword' ? 'sword' : 'swing')

    for (const e of hits) {
      const dmg = [10, 19, 15, 34][slot] + (p.level - 1) * 3
      e.hp -= dmg
      e.flash = 0.16
      this.emit('hurt', e, '−' + dmg)
      if (e.hp <= 0) {
        enemies.splice(enemies.indexOf(e), 1)
        this.gain(e.type === 'boss' ? 100 : 20)
        if (e.type === 'boss') {
          this.s.stage = 2
          this.emit('sound', 'fallen')
          this.message('The Warden has fallen')
        } else {
          this.s.items.berry++
          this.message('+1 Wild berries')
        }
      }
    }
  }

  // Reset on a wrong rune and summon the Warden when the sequence is complete.
  activateRune(rune) {
    if (this.s.stage || this.s.items.crystal !== 3) return false
    const sequence = ['Sun', 'Moon', 'Star']
    if (rune !== sequence[this.runes.length]) {
      this.runes = []
      return false
    }
    this.runes.push(rune)
    if (this.runes.length < sequence.length) return true

    this.s.stage = 1
    if (this.s.items.sword) this.s.slot = slots.indexOf('sword')
    const home = {x: gate.x, y: gate.y + 69}
    this.s.enemies.push(
      {type: 'boss', ...home, home, hp: 320, max: 320, cool: 1, wind: 0, flash: 0})
    this.emit('sound', 'awaken')
    this.message('The Warden awakens!')
    return true
  }

  // Dash in the chosen direction with brief protection from damage.
  dodge(x, y) {
    const p = this.s.player
    if (this.dashCool > 0 || p.energy < 20) return
    const d = Math.hypot(x, y) || 1
    this.dx = x / d
    this.dy = y / d
    if (!x && !y) this.dy = 1
    this.dash = 0.14
    this.dashCool = 0.8
    this.invincible = p.level >= 2 ? 0.55 : 0.32
    p.energy -= 20
    this.emit('sound', 'dash')
  }

  // Advance survival, movement and enemy behavior by dt seconds.
  update(dt, x, y, run) {
    const s = this.s, p = s.player
    s.time += dt * 2
    for (const k of ['cool', 'hitTime', 'invincible', 'dash', 'dashCool'])
      this[k] = Math.max(0, this[k] - dt)

    const length = Math.hypot(x, y)
    const fast = run && p.energy > 1 && length
    p.food = Math.max(0, p.food - dt * (fast ? 0.24 : 0.12))
    if (!p.food) p.hp -= dt * 1.6
    if (fast)
      p.energy -= dt * 14
    else if (!this.cool && !this.dash)
      p.energy = Math.min(100, p.energy + dt * 18)

    if (this.dash)
      this.move(p, this.dx * dt * 240, this.dy * dt * 240)
    else if (length) {
      // Preserve partial stick travel and cap diagonal movement at full speed.
      const speed = (fast ? 110 : 68) * dt / Math.max(1, length)
      this.move(p, x * speed, y * speed)
      p.face = x ? (x > 0 ? 'right' : 'left') : y > 0 ? 'front' : 'back'
      this.walk += dt * (fast ? 17 : 12)
    } else
      this.walk = 0

    for (const o of s.objects) {
      if (o.flash > 0) o.flash -= dt
      if (o.type === 'fire' && distance(o, p) < 51) p.hp = Math.min(maxHP(p), p.hp + 10 * dt)
    }

    for (const e of s.enemies) {
      const d = distance(e, p), boss = e.type === 'boss', wolf = e.type === 'wolf'
      if (d > 350) continue
      e.cool = Math.max(0, e.cool - dt)
      e.flash = Math.max(0, e.flash - dt)
      const reach = boss ? 49 : wolf ? 23 : 18
      e.moving = false

      // Check range when the strike lands so the player has time to dodge.
      if (e.wind > 0) {
        e.wind -= dt
        if (e.wind <= 0) {
          if (d < reach + 5 && !this.invincible) {
            const dmg = Math.ceil((boss ? 28 : wolf ? 15 : 9) * (s.items.armor ? 0.6 : 1))
            p.hp -= dmg
            this.invincible = 0.6
            this.emit('damage', p, '−' + dmg)
          }
          e.cool = boss ? 0.85 : 1.1
        }
      } else if (d < (boss ? 235 : wolf ? 124 : 91)) {
        if (d > reach - 5) {
          const speed = (boss ? 34 : wolf ? 49 : 25) * dt / d
          const a = (p.x - e.x) * speed, b = (p.y - e.y) * speed
          e.flip = wolf ? a > 0 : a < 0
          e.moving = true
          if (!water(e.x + a, e.y + b)) {
            e.x += a
            e.y += b
          }
        } else if (!e.cool) {
          // Start the warning sound and the visible attack radius together.
          e.wind = boss ? 0.68 : 0.4
          this.emit('sound', e.type)
        }
      }
    }

    // Respawn at the last checkpoint and reset enemy positions without losing gear.
    if (p.hp <= 0) {
      p.hp = maxHP(p)
      p.food = 80
      p.energy = 100
      Object.assign(p, s.checkpoint)

      for (const e of s.enemies) {
        Object.assign(e, e.home)
        e.wind = 0
      }
      this.invincible = 3
      this.emit('panel', 'death')
    }
  }
}
