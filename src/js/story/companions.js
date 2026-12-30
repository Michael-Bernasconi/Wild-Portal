import {advanceStride} from '../render/animation.js'
import {personalProgress} from './bonds.js'
import {restored} from './story.js'
import {atHome} from '../systems/cottage.js'
import {distance, shrinesFor, villageFor, water, solidRadius} from '../world/world.js'
import {bolt} from '../combat/magic.js'
import {friendBonus, friendMaxHP} from '../systems/training.js'

// Each traveler offers a choice between field work and a delivery. Field work
// stays possible even if a returning player has already mined every crystal.
export const companions = [
  {
    name: 'Fenrir', quest: 'The Lost Pack', perk: 'Bites enemies that get close to you.',
    greeting: 'The flood washed away our scent trail. My pack is still out there. Can you help me lead them home?',
    search: 'I’ll mark the trail back from the ruins.', task: 'Mark the trail', sites: [2], icon: 'logs',
    delivery: 'I’ll bring berries to lay a scent trail.', item: 'berry', cost: 3,
    thanks: 'Hear them howling? They found their way back! Now let me watch your back.'
  },
  {
    name: 'Sahara', quest: 'A Map of Sand', perk: 'Marks copper, iron and chests. Follow the golden trail in worlds 2–8.',
    greeting: 'A sandstorm stole my map. I can find treasure by scent, but try finding an oasis with a nose full of sand!',
    search: 'I’ll copy the old maps at the ruins.', task: 'Copy the map', sites: [0, 1], icon: 'map',
    delivery: 'I’ll bring wood for new trail signs.', item: 'wood', cost: 8,
    thanks: 'There’s the oasis! I owe you a treasure or two. Shall we go digging?'
  },
  {
    name: 'Bjorn', quest: 'A Winter Shelter', perk: 'Reduces damage from incoming hits by 20%.',
    greeting: 'Our den collapsed under the snow. The cubs need a roof before the wind picks up again.',
    search: 'I’ll recover the old shelter beams.', task: 'Recover a beam', sites: [1, 2], icon: 'wood',
    delivery: 'I’ll bring stone for a new den.', item: 'stone', cost: 9,
    thanks: 'The little ones are safe and warm. From now on, I’ll stand between you and danger.'
  },
  {
    name: 'Nyx', quest: 'Voices in the Dark', flying: true, perk: 'Lights your way and reveals nearby enemies in the dark.',
    greeting: 'My sisters follow the sound of the bells. Someone silenced them. How will we call the flock home?',
    search: 'I’ll wake the bells at the ruins.', task: 'Ring the bell', sites: [0, 2], icon: 'relic3',
    delivery: 'I’ll bring copper to cast a new bell.', item: 'copper', cost: 4,
    thanks: 'Listen to all those wings! I’ll light your way, even on the darkest nights.'
  },
  {
    name: 'Ignis', quest: 'The Last Ember', flying: true, perk: 'Launches fireballs at nearby enemies.',
    greeting: 'The fire in our hatchery is dying. The eggs won’t hatch if the ashes go cold. What can we do?',
    search: 'I’ll gather embers from the old braziers.', task: 'Gather an ember', sites: [1, 0], icon: 'fire',
    delivery: 'I’ll bring firewood for the hatchery.', item: 'wood', cost: 12,
    thanks: 'One of the eggs just cracked! My flame is yours whenever you need it.',
    shot: '#ff722e', damage: 24, interval: 2.4
  },
  {
    name: 'Toxic', quest: 'Clear Waters', perk: 'Poisons enemies nearby for three pulses of damage.',
    greeting: 'The marsh is turning sour. Even I wouldn’t swim in that stuff. Can we clean the nursery pond?',
    search: 'I’ll open the freshwater valves.', task: 'Open the valve', sites: [2, 0], icon: 'relic5',
    delivery: 'I’ll bring stone for a gravel filter.', item: 'stone', cost: 12,
    thanks: 'I can see the tadpoles again! How about I put my venom to good use?'
  },
  {
    name: 'AX-7', quest: 'Signal Lost', flying: true, perk: 'Fires plasma bolts and extracts one extra ore per deposit.',
    greeting: 'Navigation offline. Last known location… a fish pond? That cannot be right. How should we repair my receiver?',
    search: 'I’ll realign the three signal relays.', task: 'Align the relay', sites: [0, 1, 2], icon: 'relic6',
    delivery: 'I’ll bring iron for a new antenna.', item: 'iron', cost: 6,
    thanks: 'Position confirmed. New destination requested. May I suggest wherever you are going?',
    shot: '#5afaff', damage: 16, interval: 1.5
  },
  {
    name: 'Astra', quest: 'A Nest of Stars', flying: true, perk: 'Restores 2 HP per second and fires starlight bolts.',
    greeting: 'The falling stars shattered my nest. My hatchlings are safe, but they have nowhere to sleep.',
    search: 'I’ll collect starlight from all three ruins.', task: 'Catch starlight', sites: [2, 1, 0], icon: 'relic7',
    delivery: 'I’ll bring copper to weave a new nest.', item: 'copper', cost: 8,
    thanks: 'Look up. Three little stars are sleeping soundly. Let me fly beside you.',
    shot: '#ff98dc', damage: 18, interval: 2
  },
  // Append new friends so the eight original bond IDs keep their meaning.
  {
    name: 'Lyra', home: 1, quest: 'The Silent Star', perk: 'Casts only magic bolts. Damage grows with your level.',
    greeting: 'The sand buried my star rune. Can you help me cast again?',
    search: 'I’ll trace the rune at the ruins.', task: 'Trace the rune', sites: [2], icon: 'staff',
    delivery: 'I’ll bring copper for a new rune.', item: 'copper', cost: 3,
    thanks: 'The stars answer again! I can cover you with spells.',
    shot: '#d894ff', damage: 15, perLevel: 2, interval: 2.2
  },
  {
    name: 'Elio', home: 2, quest: 'A Cure for Frost', perk: 'Heals 10% of your maximum HP every 6 seconds. Never attacks.',
    greeting: 'The frost sealed our healing spring. Can you help me restore it?',
    search: 'I’ll unseal the spring at the ruins.', task: 'Unseal the spring', sites: [0], icon: 'heart',
    delivery: 'I’ll bring berries for a remedy.', item: 'berry', cost: 6,
    thanks: 'The water is warm again. I’ll keep you healthy on the road.',
    heal: 0.1, interval: 6
  }
]

// The journal, world map and actors share one list of residents per village.
export const homeWorld = i => companions[i].home ?? i
const residents = []
for (const i of companions.keys()) (residents[homeWorld(i)] ??= []).push(i)

// Return every recruit in the region, including guests who share a home world.
export const localFriends = world => residents[world] ?? []

// Share one progress calculation between conversations, the journal and the HUD.
export function progress(s, index) {
  const friend = companions[index], bond = s.bonds[index]
  if (!bond) return null
  if (bond.done) return personalProgress(bond, index)
  const search = bond.route === 'search'
  const count = search ? bond.found.length : s.items[friend.item]
  const goal = search ? friend.sites.length : friend.cost
  const remaining = search ? friend.sites.filter(i => !bond.found.includes(i)) : []
  return {search, count, goal, remaining, ready: count >= goal}
}

// A camp from a previous visit may occupy a marker before its quest starts.
// Move the marker locally, leaving buildings, checkpoints and shrine loot intact.
function clearSpot(s, point, actors) {
  // Leave room for the player to reach each actor or marker.
  const blocked = pos => water(pos.x, pos.y, s.world) ||
    actors.some(o => distance(pos, o) < 38) ||
    s.objects.some(o => solidRadius[o.type] && distance(o, pos) < solidRadius[o.type] + 8)
  if (!blocked(point)) return point
  for (const radius of [26, 42, 58]) {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      const x = point.x + Math.round(radius * Math.cos(angle))
      const y = point.y + Math.round(radius * Math.sin(angle))
      if (!blocked({x, y})) return {...point, x, y}
    }
  }
  return point
}

// The waiting companion and quest props are derived from the save. They are
// never stored among harvested resources or duplicated in archived worlds.
export function questActors(s) {
  if (s.world < 0) return []
  const [left] = villageFor(s.world).shops
  const actors = []
  for (const friendId of localFriends(s.world)) {
    const human = companions[friendId].home != null
    const x = left.x + 71 + (human ? 48 : 0)
    const y = left.y + (human ? 76 : 44)
    if (s.companion !== friendId)
      actors.push(clearSpot(s, {type: 'friend', friendId, x, y, size: human ? 29 : 37}, actors))
    // An active friend leaves the village but their personal markers remain.
    const status = progress(s, friendId)
    for (const site of status?.remaining ?? []) {
      const {x, y} = shrinesFor(s.world)[site]
      actors.push(clearSpot(s, {type: 'objective', friendId, x, y: y + 36, site, size: 22,
        personal: !!status.personal}, actors))
    }
  }
  // The local Keeper waits on the weaponsmith's side, away from quest markers.
  actors.push(clearSpot(s, {type: 'keeper', x: left.x + 23, y: left.y + 76, size: 30}, actors))
  return actors
}

// Only one friend travels with the player. The saved bond owns health, training
// and recovery. Walking paths and attack poses belong to the current scene.
export class Party {
  // Restore valid bonds before placing the party in the loaded world.
  constructor(game) {
    this.game = game
    game.s.bonds ??= {}
    game.s.companion ??= null
    if (!companions[game.s.companion] || !game.s.bonds[game.s.companion]?.done)
      game.s.companion = null
    this.reset(true)
  }

  // Rejoin the player on safe ground after a portal crossing or respawn.
  reset(loading = false) {
    const {s} = this.game
    if (!loading || s.companion == null || !s.stay || !this.game.canStand(s.stay)) delete s.stay
    this.actors = questActors(s)
    this.follower = null
    this.trail = []
    if (s.companion == null) return
    const bond = s.bonds[s.companion]
    bond.hp ??= friendMaxHP(s)
    this.follower = {type: 'follower', ...(s.stay || this.rallySpot()), size: 28, cool: 1, pose: 0, flash: 0}
    this.trail.push({x: s.player.x, y: s.player.y})
  }

  // Try the four sides of the player before falling back to their own tile.
  rallySpot() {
    const {x, y} = this.game.s.player
    return [[-26, 5], [26, 5], [0, 25], [0, -25]].map(([dx, dy]) =>
      ({x: x + dx, y: y + dy})).find(pos => this.game.canStand(pos)) || {x, y}
  }

  // Regroup moves the same actor so it cannot reset attack or recovery timers.
  command(order) {
    const {s} = this.game, f = this.follower
    if (!f || !['follow', 'stay', 'regroup'].includes(order)) return false
    if (order === 'stay') {
      s.stay = {x: f.x, y: f.y}
      f.moving = false
    } else {
      delete s.stay
      if (order === 'regroup') {
        Object.assign(f, this.rallySpot(), {moving: false})
        this.trail = [{x: s.player.x, y: s.player.y}]
      }
    }
    this.game.emit('sound', 'equip')
    this.game.emit('save')
    return true
  }

  // A short grace period keeps overlapping guards from knocking a friend out in one frame.
  damage(amount) {
    const {s} = this.game, f = this.follower
    if (!f || f.flash > 0) return
    const bond = s.bonds[s.companion]
    if (!bond.hp) return
    const lost = Math.min(bond.hp, Math.ceil(amount * 0.6))
    bond.hp -= lost
    f.flash = 0.85
    this.game.emit('damage', f, '−' + lost)
    if (!bond.hp) {
      bond.revive = 15
      this.game.message(companions[s.companion].name + ' is recovering')
    }
  }

  // Resting and returning to a checkpoint restore the current companion too.
  restore() {
    const {s} = this.game
    if (s.companion == null) return
    const bond = s.bonds[s.companion]
    bond.hp = friendMaxHP(s)
    delete bond.revive
  }

  // The lodge offers the same switch as visiting a recruited friend in person.
  join(i) {
    const {s} = this.game
    if (!companions[i] || !s.bonds[i]?.done || i === s.companion) return false
    const actor = this.game.nearby()
    if (!(actor?.type === 'friend' && actor.friendId === i) && !atHome(this.game, 3)) return false
    s.companion = i
    this.reset()
    this.game.emit('sound', 'equip')
    this.game.message(companions[i].name + ' joined you')
    this.game.emit('save')
    return true
  }

  // The pin follows the quest across worlds, including a change of route.
  togglePin(i) {
    const {s} = this.game
    if (!Number.isInteger(i) || !companions[i] || !progress(s, i)) return false
    s.pinned = s.pinned === i ? null : i
    this.game.emit('save')
    return true
  }

  // Talk to a waiting friend in person or use the journal for a traveling friend.
  // Keep the first route and paid training untouched when awarding the new perk.
  personal(i, finish) {
    const {s} = this.game, bond = s.bonds[i]
    if (!Number.isInteger(i) || !companions[i] || !bond?.done || bond.personal?.done ||
        s.world !== homeWorld(i) || !restored(s, s.world)) return false
    if (s.companion !== i) {
      const actor = this.game.nearby()
      if (actor?.type !== 'friend' || actor.friendId !== i) return false
    }
    if (finish) {
      if (!progress(s, i)?.ready) return false
      bond.personal.done = true
      if (s.pinned === i) s.pinned = null
      this.game.emit('sound', 'crystal')
    } else {
      if (bond.personal) return false
      bond.personal = {found: [], done: false}
      s.pinned ??= i
    }
    this.actors = questActors(s)
    this.game.emit('save')
    return true
  }

  // Check proximity again on every choice. Only a completed delivery consumes items.
  answer(choice) {
    const {s} = this.game, actor = this.game.nearby()
    if (actor?.type !== 'friend') return false
    const i = actor.friendId, friend = companions[i]
    const bond = s.bonds[i]
    if (choice === 'join') return this.join(i)
    if (bond?.done) return false
    else if (choice === 'finish') {
      if (!progress(s, i)?.ready) return false
      if (bond.route === 'delivery') s.items[friend.item] -= friend.cost
      bond.done = true
      if (s.pinned === i) s.pinned = null
      this.game.emit('sound', 'crystal')
    } else if (choice === 'search' || choice === 'delivery') {
      s.bonds[i] = {route: choice, found: bond?.found || [], done: false}
    } else return false
    this.actors = questActors(s)
    this.game.emit('save')
    return true
  }

  // One interaction per ruin, independent of mining or guardian progress.
  inspect(target) {
    const {s} = this.game
    if (target.type !== 'objective' || !this.actors.includes(target) || this.game.nearby() !== target) return
    const bond = s.bonds[target.friendId]
    const record = target.personal ? bond.personal : bond
    record.found.push(target.site)
    this.actors = questActors(s)
    const status = progress(s, target.friendId), friend = companions[target.friendId]
    this.game.emit('sound', 'pickup')
    const ready = target.personal && s.companion === target.friendId ? 'Open Companions' : 'Return to ' + friend.name
    this.game.message(status.ready ? ready :
      friend.name + ' • ' + status.count + ' / ' + status.goal)
    this.game.emit('save')
  }

  // Follow recent footsteps around corners and across narrow bridges. Clip the
  // queue by distance so sprinting or a dash never leaves the companion behind.
  follow(dt) {
    const f = this.follower, p = this.game.s.player, path = this.trail
    const last = path.at(-1), gap = distance(p, last)
    // Resample long frames so the distance to the traveler is independent of FPS.
    for (let i = 3; i <= gap; i += 3) {
      path.push({x: last.x + (p.x - last.x) * i / gap, y: last.y + (p.y - last.y) * i / gap})
    }
    while (path.length > 10) path.shift()
    f.moving = false
    if (path.length < 9 && distance(f, p) < 33) return
    const next = path[0], d = distance(next, f)
    if (d < 1) return
    const step = Math.min(1, dt * Math.max(100, distance(p, f) * 4) / d)
    if (Math.abs(next.x - f.x) > 0.5) f.flip = next.x > f.x
    f.x += (next.x - f.x) * step
    f.y += (next.y - f.y) * step
    f.stride = advanceStride(f.stride, step * d, 30)
    f.moving = true
  }

  // Attacks use the game's ordinary shield, XP and loot rules. Friendly shots
  // share collision detection with wand bolts and can be intercepted by guards.
  update(dt, maxHealth) {
    const f = this.follower
    if (!f) return
    if (!this.game.s.stay) this.follow(dt)
    f.flash = Math.max(0, f.flash - dt)
    f.pose = Math.max(0, f.pose - dt)
    f.cool = Math.max(0, f.cool - dt)
    const {s} = this.game, index = s.companion, friend = companions[index]
    const bond = s.bonds[index]
    if (!bond.hp) {
      bond.revive = Math.max(0, (bond.revive ?? 15) - dt)
      if (bond.revive > 0) return
      bond.hp = Math.ceil(friendMaxHP(s) / 2)
      delete bond.revive
      f.flash = 1
      this.game.emit('heal', f, '+' + bond.hp)
    }
    if (s.stay && distance(f, s.player) > 156) return
    const bonus = friendBonus(s, index)
    // Healing tracks the traveler's actual health cap, including meals and levels.
    // Store the timer with the bond so reloading or crossing a gate cannot reset it.
    if (friend.heal) {
      const p = s.player
      bond.cool = Math.max(0, (bond.cool ?? friend.interval) - dt)
      if (bond.cool || p.hp <= 0 || p.hp >= maxHealth) return
      const amount = Math.min(maxHealth - p.hp, Math.round(maxHealth * (friend.heal + bonus / 100)))
      p.hp += amount
      bond.cool = friend.interval
      f.pose = 0.35
      this.game.emit('heal', p, '+' + Math.ceil(amount))
      return
    }
    if (f.cool || (!friend.shot && index !== 0 && index !== 5)) return
    let target, range = friend.shot ? 156 : index === 5 ? 85 : 46
    for (const enemy of s.enemies) {
      const d = distance(s.stay || s.player, enemy)
      if (d < range) {
        target = enemy
        range = d
      }
    }
    if (!target) return
    f.flip = target.x > f.x
    f.pose = 0.35
    f.cool = friend.interval || (index === 5 ? 3.5 : 1.25)
    if (friend.shot) {
      const angle = Math.atan2(target.y - f.y, target.x - f.x)
      const power = friend.damage + (friend.perLevel || 0) * (s.player.level - 1)
      const shot = bolt(f, angle, power + (index === 7 ? 0 : bonus))
      shot.color = friend.shot
      this.game.bolts.push(shot)
    } else if (index === 5) {
      for (const e of s.enemies) {
        if (distance(s.stay || s.player, e) < 85) e.poison = {ticks: 3, delay: 0, damage: 8 + bonus}
      }
    } else {
      f.bite = {x: target.x, y: target.y}
      this.game.hitEnemy(target, 11 + s.player.level + bonus)
    }
  }
}
