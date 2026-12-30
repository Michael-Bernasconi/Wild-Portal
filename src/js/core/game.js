import {advanceStride} from '../render/animation.js'
import {defeatHints} from '../story/guidance.js'
import {errands} from '../story/errands.js'
import {updateSignature} from '../combat/signatures.js'
import {
  makeWorld, gateFor, guardianHome, updatePortal, updateGeography, updateWildlands, water, onMountain,
  clearGround, limit, distance, solidRadius, starterNodes, addChest, onAscent,
  addWorkshops, businessesFor, expandWorld, outpostFor, addSecretRoute, addHarvest
} from '../world/world.js'
import {modes, difficulty, changePart, affordable} from '../systems/equipment.js'
import {regional, materialTool, reinforcement, reinforcementCost, yieldBonus, sprintSavings} from '../systems/materials.js'
import {visiblePatch, supplies, nightHunt, nearWater, fishMeals} from '../systems/survival.js'
import {atHome, cottage, doorstep, houseNames, houseLevel} from '../systems/cottage.js'
import {weatherEffects} from '../world/weather.js'
import {plants, fruitMeals, activeTonic, canBrew, harvestDay, nextDawn} from '../systems/harvest.js'
import {mounts, services, potions, residents, stroll} from '../world/towns.js'
import {classes, profile, signatures, canCraftWeapon} from '../systems/classes.js'
import {Party, companions} from '../story/companions.js'
import {personalQuests} from '../story/bonds.js'
import {keepers} from '../story/story.js'
import {activeFriend, classBonus, friendBonus, friendMaxHP, rank, trainingPrices} from '../systems/training.js'
import {advanceBolt, bolt, chargeTime, volleyRange, wandAim, wandRange} from '../combat/magic.js'
import {insideStrike, prepareGuardian, impactDuration, windDuration, summonGuards} from '../combat/guardian.js'
import {worlds, realm, activeHazard} from '../world/realms.js'
import {
  armor as defense, weapons, relics, forgeCount, forgeProgress, upgradePrices, grantReward,
  abilities, activeAbility, abilityCooldown, fitted, fittings,
  craftXP, levelCost, initRewards, drops, dishes, meals, mealDuration, mealBonus, weaponDamage, protection
} from '../systems/rewards.js'

export {defense}

// Keyboard shortcuts and controller cycling follow this order.
export const slots = classes.warrior.slots

// Visiting Frost Reach unlocks the recipe permanently, including on earlier maps.
export function wandUnlocked(s) {
  return s.world >= 2 || s.unlocked > 2 || Object.hasOwn(s.visited, 2) || !!s.items.wand
}

export const names = {
  ...supplies,
  fist: 'Bare hands',
  axe: 'Stone axe',
  pick: 'Pickaxe',
  sword: 'Ironwood sword',
  hammer: 'War hammer',
  dagger: 'Wind dagger',
  staff: 'Crystal staff',
  wand: 'Magic wand',
  berry: 'Wild berries',
  fire: 'Campfire',
  tent: 'Shelter',
  armor: 'Ranger vest',
  copperMail: 'Copper mail',
  ironMail: 'Iron mail',
  astralMail: 'Astral Mail',
  copper: 'Copper',
  iron: 'Iron',
  torch: 'Torch',
  wood: 'Wood',
  stone: 'Stone',
  crystal: 'Dimensional crystal'
}

// Each recipe lists wood cost, stone cost, description and optional ore cost.
export const recipes = {
  pick: [4, 3, 'Mine crystals and gather stone faster.'],
  axe: [3, 2, 'Fell trees in a single strike.'],
  sword: [5, 5, 'Deal heavy damage in combat.'],
  hammer: [3, 7, 'Hit a wide area with a slow swing.'],
  staff: [7, 3, 'Cast a short-range magic bolt.'],
  dagger: [6, 4, 'Strike rapidly at close range.'],
  wand: [5, 2, 'Fire a magic bolt at a distant enemy.', 'copper', 3],
  armor: [6, 6, 'Wear it to reduce damage by 40%.'],
  copperMail: [3, 2, 'Reduce incoming damage by 50%.', 'copper', 4],
  ironMail: [4, 3, 'Reduce incoming damage by 60%.', 'iron', 6],
  torch: [2, 1, 'Hold to light your surroundings at night.'],
  fire: [3, 3, 'Cook meals, rest or sleep until dawn.'],
  tent: [8, 4, 'Build here. Set a checkpoint and sleep until dawn.']
}

const resources = {
  oak: 'wood', elm: 'wood', pine: 'wood', logs: 'wood', rock: 'stone',
  bush: 'berry', copper: 'copper', iron: 'iron', crystal: 'crystal'
}
const labels = {
  oak: 'Chop wood',
  elm: 'Chop wood',
  pine: 'Chop wood',
  rock: 'Mine stone',
  logs: 'Take firewood',
  iron: 'Mine iron',
  copper: 'Mine copper',
  cave: 'Enter Echo Cave',
  exit: 'Leave cave',
  torch: 'Take torch',
  chest: 'Open chest',
  bush: 'Pick berries',
  forage: 'Gather',
  sign: 'Read sign',
  obelisk: 'Read inscription',
  crystal: 'Mine crystal',
  portal: 'Crafting → Summon Boss',
  fire: 'Cook or rest',
  cottage: 'Construction site',
  weaponsmith: 'Visit weaponsmith',
  armorer: 'Visit armorer',
  tent: 'Sleep until dawn'
}

// New adventures and older slots start with the same travel inventory.
function initTravel(state) {
  // Normal preserves the original balance on saves from before difficulty selection.
  if (!Object.hasOwn(modes, state.difficulty)) state.difficulty = 'normal'
  state.kit ??= {}
  state.player.worn ??= {}
  state.storage ??= {}
  state.hunts ??= {}
  state.errands ??= {}
  state.hints ??= {}
  state.discovered ??= {}
  for (const k of Object.keys(plants)) if (state.items[k]) state.discovered[k] = true
  state.potions ??= {}
  state.horses ??= []
  state.saddles ??= []
  state.player.inns ??= []
  state.riding = !!(state.riding && mounts[state.world] && state.horses.includes(state.world))
}

// Create the world and player state stored in a save.
export function newGame(seed = Math.random() * 4294967296 >>> 0, world = 0, avatar = 'boy', classId = 'warrior', difficulty = 'normal') {
  const role = profile({classId})
  const state = {
    seed,
    world,
    terrainVersion: 2,
    difficulty,
    unlocked: Math.max(0, world),
    visited: {},
    equipped: null,
    bonds: {},
    companion: null,
    ...makeWorld(seed, world),
    player: {avatar, classId, x: 0, y: 8, face: 'front', hp: role.health, energy: role.stamina, food: 100, xp: 0, level: 1},
    items: {wood: 0, stone: 0, copper: 0, iron: 0, berry: 0, crystal: 0, fist: 1},
    gathered: {wood: 0, stone: 0},
    slot: 0,
    time: 480,
    // Portal stages progress from gathering to combat, stabilization and travel.
    stage: 0,
    checkpoint: {x: 0, y: 8}
  }
  initRewards(state)
  initTravel(state)
  return state
}

// Each level adds five points to the starting health bar.
export const maxHP = p => profile(p).health + (p.level - 1) * 5 + (mealBonus(p)?.health || 0) +
  (p.inns?.length || 0) * 5 + (p.worn?.helm || 0) * 4

// The campaign clock stores elapsed minutes starting on day one.
export const day = s => Math.floor(s.time / 1440) + 1

// Show the current time on a 24-hour clock.
export const timeString = s => [Math.floor(s.time / 60) % 24, Math.floor(s.time) % 60]
                                 .map(n => String(n).padStart(2, '0'))
                                 .join(':')

// Derive the current objective from gathered resources, gear and portal progress.
export function quest(s, usingPad = false) {
  if (s.world === -1) return ['Awakening',
    ['Take the torch', s.items.torch ? '✓' : usingPad ? 'A' : 'E', !!s.items.torch],
    ['Walk north to the light']]
  const region = realm(s.world)
  // Cap the displayed count at the goal even if the player collected extra supplies.
  const count = (label, n, m) => [label, Math.min(n, m) + '/' + m, n >= m]
  if (!s.items.pick) {
    if (s.items.wood < 4 || s.items.stone < 3)
      return [
        'First Steps', count('Gather wood', s.items.wood, 4),
        count('Gather stone', s.items.stone, 3)
      ]
    return ['Tools of Survival', ['Craft a pickaxe', usingPad ? '↑' : 'C']]
  }
  // Once the gate holds the crystals, its stage determines the next objective.
  if (s.stage === 0 && s.items.crystal < 3)
    return ['Lost Relics', count('Mine crystals', s.items.crystal, 3),
      ['Find ruins on map', usingPad ? 'View' : 'M']]
  return [
    ['Return to the gate', [region.gate.hint], ['Crafting → Summon Boss', usingPad ? '↑' : 'C']],
    ['The Guardian', [s.enemies.some(e => e.type === 'boss' && e.shield > 0) ?
      'Break the blue shield' : 'Defeat ' + region.guardian.replace(/^The /, 'the ')],
      ['Guards remaining', String(s.enemies.filter(e => e.guard).length)]],
    ['One Last Step', ['Stabilize the portal']],
    [region.name + ' Restored', ['Travel or explore freely']]
  ][s.stage]
}

export class Game {
  // Keep movement and combat timers separate from the saved state.
  constructor(state, emit = () => {}) {
    // Saves made before character selection used the original boy sprites.
    if (state.player.avatar !== 'girl') state.player.avatar = 'boy'

    if (!Object.hasOwn(classes, state.player.classId)) state.player.classId = 'warrior'
    this.slots = profile(state.player).slots

    // Upgrade original single-world saves in place, preserving camps and gear.
    if (state.world == null) {
      state.world = 0
      state.visited = {}
      state.unlocked = state.stage === 3 ? 1 : 0
      state.equipped = state.items.armor ? 'armor' : null
      state.items.copper ??= 0
      state.items.iron ??= 0
      for (const node of starterNodes()) {
        while ([state.player, state.checkpoint, ...state.objects].some(o => distance(node, o) < 24))
          node.y += 30
        state.objects.push(node)
      }
    }
    initRewards(state)
    initTravel(state)
    // Older saves still counted crystals in the backpack after opening a gate.
    if (state.stage > 0) state.items.crystal = 0
    // Migrate saved regions together, including camps left behind in earlier worlds.
    for (const [index, local] of [[state.world, state], ...Object.entries(state.visited)]) {
      if (local !== state && local.stage > 0) local.crystals = 0
      updatePortal(local, Number(index))
      if (!state.terrainVersion) updateGeography(local, Number(index))
      if (Number(index) === 0 && (state.terrainVersion || 0) < 2) updateWildlands(local)
      addChest(local.objects, Number(index))
      if (Number(index) >= 0) addWorkshops(local, Number(index))
      expandWorld(local, Number(index), state.seed)
      addSecretRoute(local, Number(index))
      addHarvest(local, Number(index), state.seed)
      for (const e of local.enemies) if (e.type === 'boss') prepareGuardian(e, Number(index))
    }
    state.terrainVersion = Math.max(2, state.terrainVersion || 0)

    this.s = state
    this.emit = emit
    this.hitTime = this.cool = this.invincible = this.dash = this.dashCool = 0
    this.walk = 0
    this.pulse = null
    this.bolts = []
    this.party = new Party(this)
    this.people = residents(state)
  }

  // Move only local progress into the archive. Gear and player stats travel together.
  travel(index) {
    const s = this.s
    if (!Number.isInteger(index) || index < -1 || index > s.unlocked ||
        index >= worlds.length || index === s.world) return false
    if ((s.world === -1 && index !== 0) || (index === -1 && s.world !== 0)) return false
    s.visited[s.world] = {
      objects: s.objects, enemies: s.enemies, stage: s.stage,
      checkpoint: s.checkpoint, crystals: s.items.crystal
    }
    // Generate a destination once, then resume its saved enemies and checkpoint.
    const local = s.visited[index] || {
      ...makeWorld(s.seed, index), stage: 0, checkpoint: {x: 0, y: 8}, crystals: 0
    }
    delete s.visited[index]
    s.world = index
    s.riding = false
    this.people = residents(s)
    s.objects = local.objects
    s.enemies = local.enemies
    s.checkpoint = local.checkpoint
    s.stage = local.stage
    s.items.crystal = local.crystals
    Object.assign(s.player, {x: 0, y: 8, face: 'front'})
    this.walk = this.cool = this.dash = this.hitTime = this.dashCool = 0
    this.invincible = 1
    this.bolts.length = 0
    this.pulse = null
    this.party.reset()
    this.emit('travel')
    return true
  }

  // Removing a helmet can lower the health cap, but re-equipping never heals.
  outfit(key, improve = false) {
    if (!changePart(this, key, improve)) return false
    this.s.player.hp = Math.min(this.s.player.hp, maxHP(this.s.player))
    this.emit('save')
    return true
  }

  // Owned armor can be swapped without consuming more materials.
  equipArmor(key) {
    if (key === null ? !this.s.equipped : !defense[key] || !this.s.items[key]) return false
    this.s.equipped = key
    this.emit('sound', 'equip')
    return true
  }

  // Send short feedback without pausing the simulation.
  message(text) {
    this.emit('message', text)
  }

  // Carry excess XP into the next level and restore health on level-up.
  gain(xp) {
    const p = this.s.player
    p.xp += xp
    if (p.xp >= levelCost(p)) {
      p.xp -= levelCost(p)
      p.level++
      p.hp = maxHP(p)
      this.emit('level', p.level)
    }
  }

  // Check the map bounds, water and solid objects for the requested clearance.
  canStand(pos, radius = 4) {
    // The cave floor is oval except for the narrow stairway at its north edge.
    if (this.s.world === -1 && Math.hypot(pos.x / 226, (pos.y - 17) / 106) > 1 &&
        !(Math.abs(pos.x) < 32 && pos.y >= -109 && pos.y <= -40)) return false
    return Math.max(Math.abs(pos.x), Math.abs(pos.y)) < limit &&
      (!onMountain(pos.x, pos.y, this.s.world, radius) || onAscent(pos.x, pos.y)) &&
      !water(pos.x, pos.y, this.s.world) &&
      !this.s.objects.some(
        o => solidRadius[o.type] && Math.abs(o.x - pos.x) < solidRadius[o.type] + radius &&
          Math.hypot(o.x - pos.x, (o.y - pos.y) * 1.45) < solidRadius[o.type] + radius)
  }

  // Resolve each axis separately so the player can slide along obstacles.
  move(p, x, y) {
    if (this.canStand({x: p.x + x, y: p.y})) p.x += x
    if (this.canStand({x: p.x, y: p.y + y})) p.y += y
  }

  // The summoning option is available only beside this world's unopened gate.
  atSummoningGate() {
    const {world, stage, player} = this.s
    return world >= 0 && stage === 0 && distance(player, gateFor(world)) < 60
  }

  // Find the closest usable target, allowing extra reach for larger objects.
  nearby() {
    const {objects, player: p} = this.s
    // Give the gate priority over the inscriptions on its surrounding pillars.
    if (this.atSummoningGate()) return objects.find(o => o.type === 'portal')
    let best = null, near = 32
    for (const actor of [...this.party.actors, ...this.people]) {
      const d = distance(actor, p) - 6
      if (d < near) {
        best = actor
        near = d
      }
    }
    for (const o of objects) {
      if ((!labels[o.type] && !services[o.type]) || o.depleted || o.opened) continue
      if (o.type === 'forage' && !visiblePatch(o, this.s)) continue
      if (o.type === 'portal' && this.s.stage === 1) continue
      const d = distance(o, p) - (solidRadius[o.type] || 3) * 0.65
      if (d < near) {
        best = o
        near = d
      }
    }
    if (!best && this.s.items.rod && nearWater(this.s)) return {type: 'fishing', x: p.x, y: p.y, size: 30}
    return best
  }

  // Limit held interactions to resource nodes, including multi-hit trees and rocks.
  canGather(target) {
    return target.type === 'forage' || Object.hasOwn(resources, target.type)
  }

  // Describe the action available at this stage or for this resource variant.
  prompt(o) {
    if (o.type === 'cottage') return houseNames[houseLevel(this.s)]
    if (o.type === 'merchant') return 'Traveling merchant'
    if (o.type === 'fishing') return 'Fishing'
    if (o.type === 'forage') {
      const tool = materialTool(this.s.world, o.skin)
      return (tool ? names[tool] : 'Gather') + ' • ' + (plants[o.skin] || supplies[o.skin])
    }
    if (o.name && (o.type === 'neighbor' || o.type === 'villager' || services[o.type])) return 'Talk to ' + o.name
    if (services[o.type]) return services[o.type]
    if (o.type === 'keeper') return 'Talk to ' + keepers[this.s.world].name
    if (o.type === 'friend') return 'Talk to ' + companions[o.friendId].name
    if (o.type === 'objective') return (o.personal ? personalQuests : companions)[o.friendId].task
    if (o.type === 'portal') {
      if (this.s.stage === 2) return 'Stabilize portal'
      if (this.s.stage === 3) return 'World travel'
      if (this.s.items.crystal < 3) return 'Crafting • ' + this.s.items.crystal + '/3 crystals'
    }
    if (o.skin === 'factory' && resources[o.type] === 'wood') return 'Salvage wood'
    if (o.skin === 'pylon' || o.skin === 'barrels') return 'Salvage stone'
    if (o.skin && resources[o.type] === 'wood') return 'Gather wood'
    return labels[o.type]
  }

  // Handle the selected landmark, campsite or resource according to its type.
  interact(target = this.nearby()) {
    if (!target) {
      this.message('Move closer to interact')
      return
    }
    const s = this.s, p = s.player, o = target, t = o.type

    if (t === 'fishing' && nearWater(s)) return this.emit('panel', 'fishing')
    if (t === 'merchant' || t === 'friend' || t === 'keeper' || t === 'neighbor' || t === 'villager' || services[t]) {
      if (this.nearby() === o) this.emit('panel', t)
      return
    }
    if (t === 'objective') return this.party.inspect(o)

    // Keep the patch in its home region. Its harvest day survives travel and reloads.
    if (t === 'forage') {
      if (this.nearby() !== o || !visiblePatch(o, s)) return
      const tool = materialTool(s.world, o.skin)
      if (tool && !s.items[tool])
        return this.message(tool === 'axe' ? 'Craft an axe first' : 'Craft a pickaxe first')
      if (tool) s.slot = this.slots.indexOf(tool)
      o.harvest = harvestDay(s.time)
      const qty = plants[o.skin] || tool ? 2 : 1
      s.items[o.skin] = (s.items[o.skin] || 0) + qty
      if (plants[o.skin]) {
        s.discovered[o.skin] = true
        s.items.seeds = (s.items.seeds || 0) + 1
      }
      this.emit('loot', o, '+' + qty + ' ' + (plants[o.skin] || supplies[o.skin]))
      this.emit('save')
      return
    }

    if (t === 'exit') return this.travel(0)
    if (t === 'cave') return this.travel(-1)

    // Grant each stash once and save the open lid along with the new inventory.
    if (t === 'chest') {
      if (o.opened || this.nearby() !== o) return
      const materials = regional[s.world]
      const loot = o.secret ? {[materials.wood]: 4, [materials.stone]: 4, moonstone: 1} :
        s.world === -1 ? {berry: 3, wood: 2} : {iron: 4, copper: 2, berry: 3}
      o.opened = true
      o.flash = 0.45
      for (const [key, count] of Object.entries(loot)) {
        s.items[key] = (s.items[key] || 0) + count
        if (key in s.gathered) s.gathered[key] += count
      }
      this.emit('burst', o, 'chest')
      this.message(Object.entries(loot).map(([key, count]) => '+' + count + ' ' + names[key]).join(' • '))
      this.emit('save')
      return
    }

    // Picking up the cave torch also puts it in the active hand.
    if (t === 'torch') {
      s.objects.splice(s.objects.indexOf(o), 1)
      s.items.torch = 1
      this.select(this.slots.indexOf('torch'))
      return this.message('Torch equipped')
    }

    if (t === 'sign' || t === 'obelisk') {
      this.emit('panel', t)
      return
    }

    if (t === 'portal') {
      if (s.stage === 1) return this.message('Defeat the guardian first')

      // Reusing an earlier gate must preserve every world already unlocked.
      if (s.stage === 2) {
        s.stage = 3
        o.restored = true
        s.unlocked = Math.max(s.unlocked, Math.min(worlds.length - 1, s.world + 1))
        this.emit('win')
        return
      }
      if (s.stage === 3) return this.emit('panel', 'complete')
      // Inspecting the gate opens Crafting without spending any crystals.
      if (this.atSummoningGate()) this.emit('panel', 'craft')
      return
    }

    if (t === 'tent') {
      s.time = nextDawn(s.time)
      p.hp = maxHP(p)
      this.party.restore()
      p.energy = profile(p).stamina
      s.checkpoint = {x: p.x, y: p.y}
      this.emit('sound', 'rest')
      return this.message('A new dawn • Checkpoint saved')
    }

    if (t === 'cottage' || t === 'fire' || t === 'weaponsmith' || t === 'armorer') {
      if (this.nearby() === o) this.emit('panel', t)
      return
    }

    if (this.cool > 0) return

    // Ore and crystals require a pickaxe even when the player is holding a torch.
    const ore = t === 'iron' || t === 'copper'
    if ((ore || t === 'crystal') && !s.items.pick) return this.message('Craft a pickaxe first')

    const kind = resources[t]
    const tool = ore ? 'pick' : {wood: 'axe', stone: 'pick', crystal: 'pick'}[kind]
    if (tool && s.items[tool]) s.slot = this.slots.indexOf(tool)
    if (p.energy < 5) return this.message('Catch your breath')
    this.strike(o, 5)
    o.flash = 0.15
    this.emit('burst', o, kind)

    // Without the matching tool, the first hit only weakens the tree or rock.
    if (t !== 'logs' && (kind === 'wood' || kind === 'stone') && !s.items[tool] && !o.damaged) {
      o.damaged = true
      return
    }

    // AX-7 extracts extra ore. Sahara's training improves berry harvests.
    let n = ore ? (activeFriend(s) === 6 ? 3 : 2) : kind === 'crystal' ? 1 : kind === 'wood' ? 4 : 3
    // Keep the basic drop for crafting and quests. Tools also recover a local material.
    let extra = ''
    if (tool && kind !== 'crystal' && s.items[tool]) {
      n += (s.upgrades[tool] || 0) + yieldBonus(reinforcement(s, tool))
      const key = regional[s.world]?.[tool === 'axe' ? 'wood' : 'stone']
      if (key) {
        s.items[key] = (s.items[key] || 0) + 1
        extra = ' • +1 ' + names[key]
      }
    }
    if (t === 'bush') n += friendBonus(s, 1)
    s.items[kind] += n
    if (kind in s.gathered) s.gathered[kind] += n

    // Keep depleted crystals in the world so the map can track collected relics.
    if (kind === 'crystal')
      o.depleted = true
    else
      s.objects.splice(s.objects.indexOf(o), 1)
    this.emit('loot', o, '+' + n + ' ' + names[kind] + extra)
    this.gain(kind === 'crystal' ? 30 : 8)
  }

  // Check every cost before taking anything, including all eight herbs at the final shop.
  brew(key) {
    const s = this.s, recipe = potions[key]
    if (!Object.hasOwn(potions, key) || this.nearby()?.type !== 'alchemist' || !canBrew(s, recipe))
      return false
    for (const [item, amount] of Object.entries(recipe.ingredients)) s.items[item] -= amount
    s.potions[key] = (s.potions[key] || 0) + 1
    this.emit('sound', 'craft')
    this.emit('save')
    return true
  }

  // Instant drinks work during a timed effect. Only the final elixir can override a weaker one.
  canDrink(key) {
    const p = this.s.player
    if (key === 'heart') return p.hp < maxHP(p)
    if (key === 'energy') return p.energy < profile(p).stamina
    return !!potions[key]?.duration && (!p.tonic || (key === 'eightfold' && p.elixir !== key))
  }

  // Consume one usable potion and apply its instant or timed effects.
  drink(key) {
    const {player: p, potions: bag} = this.s
    if (!bag[key] || !this.canDrink(key)) return false
    bag[key]--
    if (key === 'heart') p.hp = Math.min(maxHP(p), p.hp + 80)
    if (key === 'energy') p.energy = profile(p).stamina
    if (potions[key].duration) {
      p.elixir = key
      p.tonic = potions[key].duration
    }
    if (key === 'eightfold') {
      Object.assign(p, {hp: maxHP(p), energy: profile(p).stamina, food: 100})
      this.party.restore()
      this.s.recovery = 0
    }
    this.emit('sound', 'rest')
    this.emit('save')
    return true
  }

  // Poison caps cannot kill a traveler in a paused menu.
  taste(key) {
    const {items, player: p} = this.s
    if (!['cap', 'toadstool'].includes(key) || !items[key]) return false
    items[key]--
    if (key === 'cap') {
      p.hp = Math.min(maxHP(p), p.hp + 15)
      p.food = Math.min(100, p.food + 15)
    } else p.hp = Math.max(1, p.hp - 15)
    this.emit('sound', key === 'cap' ? 'eat' : 'damage')
    this.emit('save')
    return true
  }

  // Check proximity and inventory again before paying a one-time reward.
  handleErrand(id, deliver) {
    const s = this.s
    if (this.nearby()?.type !== 'villager') return false
    const job = errands(s).find(job => job.id === id)
    if (!job || job.accepted !== deliver) return false
    if (deliver) {
      if (!job.ready) return false
      s.items[job.key] -= job.count
      s.coins += job.gold
      s.errands[id] = 'done'
      this.emit('sound', 'pickup')
      this.message('+' + job.gold + ' gold')
    } else {
      s.errands[id] = 'active'
    }
    this.emit('save')
    return true
  }

  // Fruit is a light snack on the trail or a full serving after cooking.
  eatFruit(key) {
    const {player: p, items} = this.s
    if (!Object.hasOwn(fruitMeals, key) || !items[key] || (p.food >= 100 && p.hp >= maxHP(p))) return false
    items[key]--
    p.food = Math.min(100, p.food + 20)
    p.hp = Math.min(maxHP(p), p.hp + 10)
    this.emit('sound', 'eat')
    this.emit('save')
    return true
  }

  // The first ride starts at the stable. Later calls work anywhere in that same world.
  ride() {
    const s = this.s
    if (!mounts[s.world]) return false
    if (!s.horses.includes(s.world)) {
      if (this.nearby()?.type !== 'stable') return false
      s.horses.push(s.world)
    }
    s.riding = !s.riding
    this.people = residents(s)
    this.emit('sound', 'equip')
    this.emit('save')
    return true
  }

  // Each inn teaches one permanent health bonus. Saddles only affect the local horse.
  improveTravel() {
    const s = this.s, service = outpostFor(s.world)?.service
    const learned = service === 'inn' ? s.player.inns : s.saddles
    if (!service || this.nearby()?.type !== service || learned.includes(s.world) || s.coins < 25)
      return false
    learned.push(s.world)
    s.coins -= 25
    if (service === 'inn') s.player.hp += 5
    this.emit('sound', 'upgrade')
    this.emit('save')
    return true
  }

  // Sleeping at an inn sets a safe return point on the lane outside the door.
  stay() {
    if (this.nearby()?.type !== 'inn') return false
    const s = this.s, {x, y} = outpostFor(s.world)
    s.time = nextDawn(s.time)
    s.checkpoint = {x, y}
    Object.assign(s.player, {x, y, hp: maxHP(s.player), energy: profile(s.player).stamina})
    this.party.restore()
    this.emit('sound', 'rest')
    this.emit('save')
    this.message('A new dawn • Checkpoint saved')
    return true
  }

  // Sleeping at home adds breakfast and a safe respawn point on the front step.
  sleepAtHome() {
    if (!atHome(this)) return false
    const s = this.s
    s.time = nextDawn(s.time)
    s.checkpoint = {...doorstep}
    Object.assign(s.player, doorstep, {hp: maxHP(s.player), energy: profile(s.player).stamina, food: 100})
    this.party.restore()
    this.emit('sound', 'rest')
    this.emit('save')
    this.message('A new dawn • Checkpoint saved')
    return true
  }

  // A nap heals immediately. Sleeping also advances to 07:00 without moving the checkpoint.
  rest(sleep = false) {
    if (this.nearby()?.type !== 'fire') return false
    const s = this.s
    if (sleep) {
      s.time = nextDawn(s.time)
      s.player.energy = profile(s.player).stamina
    }
    s.player.hp = maxHP(s.player)
    this.party.restore()
    this.emit('sound', 'rest')
    this.message(sleep ? 'A new dawn' : 'Health restored')
    this.emit('save')
    return true
  }

  // Regional recipes use two fruits. The original meals still use a drop and one berry.
  cook(key) {
    const s = this.s
    if ((this.nearby()?.type !== 'fire' && !atHome(this)) || !Object.hasOwn(meals, key)) return false
    if (fishMeals[key]) {
      if (!s.items[key]) return false
      s.items[key]--
    } else if (fruitMeals[key]) {
      if (!(s.items[key] >= 2)) return false
      s.items[key] -= 2
    } else {
      if (!s.ingredients[key] || !s.items.berry) return false
      s.ingredients[key]--
      s.items.berry--
    }
    s.meals[key] = (s.meals[key] || 0) + 1
    this.emit('sound', 'cook')
    this.emit('save')
    return true
  }

  // A new dish replaces the previous bonus, including any temporary extra health.
  eatMeal(key) {
    const s = this.s, p = s.player
    if (!Object.hasOwn(meals, key) || !s.meals[key]) return false
    const previousMax = maxHP(p)
    s.meals[key]--
    p.meal = {key, left: mealDuration}
    const nextMax = maxHP(p)
    p.hp = Math.min(nextMax, p.hp + (fruitMeals[key] ? 25 : 40) + Math.max(0, nextMax - previousMax))
    p.food = Math.min(100, p.food + (fruitMeals[key] ? 60 : 50))
    this.emit('sound', 'eat')
    this.message(meals[key].name + ' • ' + meals[key].effect)
    this.emit('save')
    return true
  }

  // Check the door and price at purchase time, even if a stale menu sends the action.
  buyFitting(kind) {
    const s = this.s, offer = fittings[s.world]
    const shop = kind === 'ward' ? 'armorer' : kind === 'edge' ? 'weaponsmith' : null
    if (!offer || !shop || this.nearby()?.type !== shop || fitted(s, kind) || s.coins < offer.cost)
      return false
    s.coins -= offer.cost
    s.fittings[kind].push(s.world)
    this.emit('sound', 'upgrade')
    this.emit('save')
    return true
  }

  // Each smith can improve only owned equipment of the matching kind.
  upgrade(key) {
    const s = this.s, level = s.upgrades[key] || 0
    const shop = weapons[key] ? 'weaponsmith' : defense[key] ? 'armorer' : null
    const price = upgradePrices[level]
    if (!shop || this.nearby()?.type !== shop || !s.items[key] ||
        price == null || price > s.coins) return false
    s.coins -= price
    s.upgrades[key] = level + 1
    this.emit('sound', 'upgrade')
    this.emit('save')
    return true
  }

  // A better local pair can replace any earlier rank, but a return trip cannot downgrade gear.
  reinforce(key) {
    const s = this.s, suit = Object.hasOwn(defense, key)
    if (!regional[s.world] || (!suit && !Object.hasOwn(weapons, key)) || !s.items[key] ||
        reinforcement(s, key) >= s.world + 1 ||
        this.nearby()?.type !== (suit ? 'armorer' : 'weaponsmith')) return false
    const cost = reinforcementCost(s.world, suit)
    if (!affordable(s, cost)) return false
    for (const [k, amount] of Object.entries(cost)) s.items[k] -= amount
    s.reinforcements[key] = s.world + 1
    this.emit('sound', 'upgrade')
    this.emit('save')
    return true
  }

  // The final guardian's crown is a separate upgrade, independent of gold levels.
  crownArmor() {
    const s = this.s
    if (this.nearby()?.type !== 'armorer' || s.crowned ||
        !s.items.astralMail || !s.relics.includes(forgeCount)) return false
    s.crowned = true
    this.emit('sound', 'crystal')
    this.emit('save')
    return true
  }

  // Spend materials only after equipping gear or finding room to build.
  craft(key) {
    const s = this.s, p = s.player
    // Keep the relic record as a trophy list. The suit can be forged only once.
    if (key === 'astralMail') {
      if (s.items.astralMail || forgeProgress(s) !== forgeCount) return false
      s.items.astralMail = 1
      s.equipped = key
      this.emit('sound', 'crystal')
      this.message('Astral Mail equipped')
      this.emit('save')
      return true
    }
    if (!Object.hasOwn(recipes, key) || !canCraftWeapon(p, key)) return false
    const [wood, stone, , ore, cost] = recipes[key]
    if (key === 'wand' && !wandUnlocked(s)) {
      this.message('Unlock the wand in Frost Reach')
      return false
    }
    const building = key === 'fire' || key === 'tent'
    if (!building && s.items[key]) return false
    if (s.items.wood < wood || s.items.stone < stone) {
      this.message('Gather more wood and stone')
      return false
    }

    if (ore && s.items[ore] < cost) {
      this.message('Mine more ' + names[ore].toLowerCase())
      return false
    }

    if (building) {
      if (s.world === -1) {
        this.message('Build outdoors')
        return false
      }
      const size = key === 'fire' ? 28 : 56
      const pos =
        [[0, -31], [32, 0], [-32, 0], [0, 32]]
          .map(([x, y]) => ({x: x + p.x, y: y + p.y}))
          .find(
            a => distance(a, {x: 0, y: 8}) > size * 0.4 && this.canStand(a, size * 0.44) &&
              clearGround(a.x, a.y, s.world, size * 0.45) &&
              !this.party.actors.some(o => distance(o, a) < size / 2 + 20) &&
              (s.world !== 0 || distance(a, doorstep) > 35 + size / 2) &&
              distance(a, outpostFor(s.world)) > 156 + size / 2 &&
              !businessesFor(s.world).some(h => distance(a, {x: h.x, y: h.y + 39}) < 28 + size / 2) &&
              !s.objects.some(o => distance(o, a) < size * 0.5 + 14) && distance(gateFor(s.world), a) > 90)
      if (!pos) {
        this.message('Find open ground to build')
        return false
      }
      s.objects.push({...pos, type: key, size})
      if (key === 'tent') s.checkpoint = {x: p.x, y: p.y}
    } else {
      s.items[key] = 1
      // Armor occupies its own slot so crafting it leaves the held tool unchanged.
      if (defense[key]) s.equipped = key
      else s.slot = this.slots.indexOf(key)
    }

    if (ore) s.items[ore] -= cost
    s.items.wood -= wood
    s.items.stone -= stone
    this.emit('sound', building ? 'build' : 'craft')
    this.message(names[key] + (building ? ' built' : ' equipped'))
    this.gain(craftXP)
    return true
  }

  // A quick slot can equip gear, consume food or open a recipe.
  select(i) {
    const s = this.s, p = s.player, k = this.slots[i]
    if (k === 'wand' && !wandUnlocked(s)) return this.message('Unlock the wand in Frost Reach')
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

  // The staff and wand share aiming and collision rules. The staff has less reach.
  attack(point) {
    const {player: p, enemies, slot, items} = this.s
    const key = this.slots[slot], stats = signatures[key]
    const wand = key === 'wand', mage = p.classId === 'mage'
    const cost = wand ? (mage ? 6 : 7) : stats?.cost ?? 6
    if (this.cool > 0 || p.energy < cost || ((wand || stats) && !items[key])) return
    const damage = weaponDamage(this.s, key)

    if (wand || key === 'staff') {
      const range = (wand ? wandRange : stats.reach) + (mage ? classBonus(p) : 0)
      const angle = wandAim(p, enemies, point, range)
      this.strike(null, cost)
      this.cool = wand ? (mage ? 0.36 : 0.46) : stats.delay
      this.castAngle = angle
      p.face = Math.cos(angle) < 0 ? 'left' : 'right'
      const shot = bolt(p, angle, damage)
      shot.remaining = range
      if (!wand) shot.color = '#50daff'
      this.bolts.push(shot)
      this.emit('sound', 'cast')
      return
    }

    // Guardians have a wider hitbox than ordinary creatures.
    const reach = stats?.reach ?? 39
    const hits = enemies.filter(e => distance(e, p) < reach + (e.type === 'boss' ? 17 : 0))
    this.strike(hits[0], cost)
    if (stats) this.cool = stats.delay
    this.emit('sound', key === 'sword' || key === 'dagger' ? 'sword' : 'swing')
    // A sword restores health once per swing. Shielded targets take a heavier hammer hit.
    if (key === 'sword' && hits.length) p.hp = Math.min(maxHP(p), p.hp + classBonus(p))
    for (const e of hits) {
      const extra = key === 'hammer' && e.shield > 0 ? Math.round(damage * classBonus(p) / 100) : 0
      this.hitEnemy(e, damage + extra)
    }
  }

  // Resolve shields, loot and guardian progress identically for melee and magic.
  hitEnemy(e, dmg) {
    const {enemies} = this.s
    if (e.hp <= 0 || !enemies.includes(e)) return
    // Excess damage carries through the shield on the hit that breaks it.
    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, dmg)
      e.shield -= absorbed
      dmg -= absorbed
      e.shieldFlash = 0.28
      this.emit('block', e, e.shield ? '−' + absorbed : 'Shield broken')
      if (!dmg) return
    }
    e.hp -= dmg
    e.flash = 0.16
    this.emit('hurt', e, '−' + dmg)
    // Each guardian gets one more shield when first crossing half health.
    if (e.type === 'boss' && !e.recharged && e.hp > 0 && e.hp <= e.max / 2) {
      e.recharged = true
      e.shield = e.shieldMax
      this.emit('sound', 'shield')
    }
    if (e.hp <= 0) {
      enemies.splice(enemies.indexOf(e), 1)
      this.gain(e.type === 'boss' ? 100 : 20)
      if (e.type === 'boss') {
        this.s.stage = 2
        this.s.lastVictory = {world: this.s.world, time: this.s.time}
        // The surviving escort disperses. Only guards actually defeated drop ingredients.
        this.s.enemies = enemies.filter(enemy => !enemy.guard)
        this.emit('sound', 'fallen')
        const coins = grantReward(this.s, this.s.world)
        this.emit('reward', e, this.s.world)
        this.message(relics[this.s.world] + ' • +' + coins + ' gold • Unlocked ' + abilities[this.s.world].name +
          (this.s.world === 0 ? ' • Cottage keys received' : ''))
        this.emit('save')
      } else {
        if (e.hunter != null) {
          this.s.items.moonstone = (this.s.items.moonstone || 0) + 1
          this.message('+1 Moonstone')
        }
        // Both common and elite creatures yield everything needed for one serving.
        const key = drops[e.skin || e.type]
        this.s.ingredients[key] = (this.s.ingredients[key] || 0) + 1
        this.s.items.berry++
        this.emit('loot', e, '+1 ' + dishes[key].ingredient + ' • +1 berry')
      }
    }
  }

  // Consume each bolt on first contact. Dodging and armor also protect against spells.
  updateBolts(dt) {
    const {player, enemies} = this.s
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const shot = this.bolts[i]
      const ally = this.party.follower
      const targets = shot.hostile ? (activeFriend(this.s) == null ? [player] : [player, ally]) : enemies
      const target = advanceBolt(shot, dt, targets)
      if (target) {
        if (target === ally) this.party.damage(shot.damage)
        else if (shot.hostile) this.damage(shot.damage, 'volley')
        else this.hitEnemy(target, shot.damage)
      }
      if (target || shot.remaining <= 0) this.bolts.splice(i, 1)
    }
  }

  // Only the Summon Boss button spends the crystals. Recheck range before starting combat.
  awakenGuardian() {
    const s = this.s, region = realm(s.world)
    if (!this.atSummoningGate() || s.items.crystal < 3) return false

    // Advance the stage before notifying the UI so repeated input cannot spawn another boss.
    s.items.crystal -= 3
    s.stage = 1
    if (s.items[this.slots[3]] && this.slots[s.slot] !== 'wand') s.slot = 3

    // Keep the guardian beside the traveler so its health bar leaves the player visible.
    const home = guardianHome(s.world, s.player)
    const hp = 320 + s.world * 110 + 9 * s.world ** 2
    const guardian = {
      type: 'boss', skin: region.fauna?.[1] || 'boss', ...home, home, hp, max: hp,
      cool: 1, wind: 0, flash: 0
    }
    prepareGuardian(guardian, s.world)
    s.enemies.push(guardian)
    summonGuards(this, region)
    this.emit('sound', 'awaken')
    this.message(region.guardian + ' awakens!')
    this.emit('save')
    return true
  }

  // Training spends gold once per rank. An injured companion keeps the same missing HP.
  train(who) {
    const s = this.s, bond = s.bonds[s.companion]
    const owner = who === 'class' ? s.player : who === 'friend' && bond?.done ? bond : null
    if (!owner) return false
    const level = rank(owner), price = trainingPrices[level]
    if (!price || s.coins < price) return false
    const oldMax = owner === bond ? friendMaxHP(s) : 0
    s.coins -= price
    owner.skillRank = level + 1
    if (owner === bond && bond.hp > 0) bond.hp += friendMaxHP(s) - oldMax
    this.emit('sound', 'upgrade')
    this.emit('save')
    return true
  }

  // Changing the selected relic never resets an active effect or its cooldown.
  equipAbility(index) {
    if (!abilities[index] || !this.s.relics.includes(index)) return false
    this.s.ability = index
    this.emit('sound', 'equip')
    this.emit('save')
    return true
  }

  // Resolve a single pulse against a snapshot, since one hit can remove several enemies.
  useAbility() {
    const s = this.s, p = s.player, skill = abilities[s.ability]
    if (!skill || !s.relics.includes(s.ability) || s.recovery > 0) return false
    s.recovery = abilityCooldown
    s.cast = {index: s.ability, left: skill.duration || 0.6}
    this.pulse = {x: p.x, y: p.y, index: s.ability, left: 0.5}
    if (skill.energy) p.energy = profile(p).stamina
    let healing = skill.heal || 0
    if (skill.radius) {
      for (const e of [...s.enemies]) {
        if (distance(p, e) > skill.radius || !s.enemies.includes(e)) continue
        if (skill.freeze) e.frozen = skill.freeze
        if (skill.damage) this.hitEnemy(e, skill.damage)
        healing += skill.drain || 0
      }
    }
    p.hp = Math.min(maxHP(p), p.hp + healing)
    this.emit('sound', 'crystal')
    this.emit('save')
    return true
  }

  // Dash in the chosen direction with brief protection from damage.
  dodge(x, y) {
    const p = this.s.player
    const cost = profile(p).dodge
    if (this.dashCool > 0 || p.energy < cost) return
    const d = Math.hypot(x, y) || 1
    this.dx = x / d
    this.dy = y / d
    if (!x && !y) this.dy = 1
    this.dash = 0.14
    this.dashCool = (800 - (p.classId === 'rogue' ? classBonus(p) : 0)) / 1000
    this.invincible = p.level >= 2 ? 0.55 : 0.32
    p.energy -= cost
    this.emit('sound', 'dash')
  }

  // Armor and dodge protection apply to creatures and terrain hazards alike.
  damage(amount, cause = 'creature') {
    if (this.invincible || activeAbility(this.s)?.immune) return
    const p = this.s.player
    const reduction = Math.min(92, protection(this.s, this.s.equipped) + (mealBonus(p)?.guard || 0))
    const guard = activeFriend(this.s) === 2 ? (80 - friendBonus(this.s, 2)) / 100 : 1
    const dmg = Math.ceil(amount * difficulty(this.s).damage * guard * (100 - reduction) / 100 * (1 - (activeTonic(p)?.guard || 0)))
    if (p.hp > 0 && p.hp <= dmg) this.defeatHint = defeatHints[cause]
    p.hp -= dmg
    this.invincible = 0.6
    this.emit('damage', p, '−' + dmg)
  }

  // Advance survival, movement and enemy behavior by dt seconds.
  update(dt, x, y, run) {
    const s = this.s, p = s.player
    s.time += dt * 2
    stroll(s, this.people, dt)
    if (p.tonic) {
      p.tonic = Math.max(0, p.tonic - dt)
      if (!p.tonic) delete p.elixir
    }
    const tonic = activeTonic(p)
    const ward = fitted(s, 'ward')
    const weather = weatherEffects(s, ward || tonic?.hazards)
    if (s.world === 0 && weather.effect && s.garden && s.time < s.garden.ready) s.garden.watered = true
    nightHunt(this)
    for (const k of ['cool', 'hitTime', 'invincible', 'dash', 'dashCool'])
      this[k] = Math.max(0, this[k] - dt)

    // Pause effects with the game. A visual pulse is local to the current scene.
    s.recovery = Math.max(0, s.recovery - dt * (tonic?.recharge || 1) * (weather.recharge || 1))
    if (s.cast && (s.cast.left -= dt) <= 0) delete s.cast
    if (this.pulse && (this.pulse.left -= dt) <= 0) this.pulse = null

    // Meal timers advance only during play and survive saving and world travel.
    if (p.meal) {
      p.meal.left -= dt
      if (p.meal.left <= 0) {
        delete p.meal
        p.hp = Math.min(maxHP(p), p.hp)
      }
    }
    const meal = mealBonus(p)
    const healing = (weather.heal || 0) + (tonic?.heal || 0) + (meal?.heal || 0) + (activeFriend(s) === 7 ? 2 + friendBonus(s, 7) : 0)
    if (healing && p.hp > 0) p.hp = Math.min(maxHP(p), p.hp + healing * dt)
    const length = Math.hypot(x, y)
    // Let stamina recover before automatically restarting a held sprint.
    if (p.energy <= 1) this.exhausted = true
    if (!run || p.energy >= 15 || tonic?.endurance) this.exhausted = false
    const fast = run && !this.exhausted && length
    const region = realm(s.world)
    // The cave pauses hunger. Heat doubles it and frost increases the cost of sprinting.
    const hunger = s.world === -1 || tonic?.fed ? 0 : s.world === 1 && !ward ? 2 : 1
    p.food = Math.max(0, p.food - dt * hunger * difficulty(s).hunger * (weather.hunger || 1) * (fast ? 0.24 : 0.12))
    if (!p.food) {
      if (p.hp > 0 && p.hp <= dt * 1.6) this.defeatHint = defeatHints.hunger
      p.hp -= dt * 1.6
    }
    if (fast && !tonic?.endurance) {
      const savings = (p.worn.cape || 0) * 0.04 + sprintSavings(reinforcement(s, s.equipped)) / 100
      const drain = s.riding ? 8 : s.world === 2 && !ward ? 22 : 14
      p.energy = Math.max(0, p.energy - dt * (1 - savings) * (weather.sprint || 1) * drain)
    } else if (!this.cool && !this.dash)
      p.energy = Math.min(profile(p).stamina, p.energy + dt * 18 * (1 + (p.worn.amulet || 0) * 0.05) * (weather.recovery || 1) * (meal?.recovery || 1) * (tonic?.endurance ? 3 : 1))

    const startX = p.x, startY = p.y
    if (this.dash)
      this.move(p, this.dx * dt * 240, this.dy * dt * 240)
    else if (length) {
      // Preserve partial stick travel and cap diagonal movement at full speed.
      const boost = profile(p).speed * (1 + (p.worn.boots || 0) * 0.02) * (tonic?.speed || 1) * (meal?.speed || 1) * (activeAbility(s)?.speed || 1)
      const pace = s.riding ? (fast ? 176 : 120) * (s.saddles.includes(s.world) ? 1.15 : 1) :
        fast ? 110 : 68
      const speed = pace * boost * (weather.speed || 1) * dt / Math.max(1, length)
      this.move(p, x * speed, y * speed)
      p.face = x ? (x > 0 ? 'right' : 'left') : y > 0 ? 'front' : 'back'
    }
    const moved = Math.hypot(p.x - startX, p.y - startY)
    this.running = !!(fast || this.dash) && moved > 0.001
    this.walk = advanceStride(this.walk, moved, s.riding ? 51 : this.running ? 40 : 32)

    if (s.world === -1 && p.y < -94) return this.travel(0)

    for (const o of s.objects) {
      // Test the center of the warning ring above the sprite's bottom anchor.
      if (!tonic?.hazards && region.hazard && o.type === region.hazard && !this.invincible &&
          distance({x: o.x, y: o.y - 15}, p) < 22 && activeHazard(o.type, s.time)) {
        this.damage((12 + (s.world - 4) * 6) * (ward ? 0.25 : 1), o.type)
        if (!ward && o.type === 'acid') p.energy = Math.max(0, p.energy - 15)
      }
      if (o.flash > 0) o.flash -= dt
      if (o.type === 'fire' && distance(o, p) < 51) p.hp = Math.min(maxHP(p), p.hp + 10 * dt)
    }

    if (p.hp > 0) this.party.update(dt, maxHP(p))
    this.updateBolts(dt)
    // Resolve venom before enemy movement. A lethal pulse may remove the
    // guardian and its escort together, so iterate a snapshot of poisoned targets.
    for (const e of s.enemies.filter(enemy => enemy.poison)) {
      e.poison.delay -= dt
      if (e.poison.delay > 0) continue
      e.poison.delay += 1
      const damage = e.poison.damage ?? 8
      if (--e.poison.ticks === 0) delete e.poison
      this.hitEnemy(e, damage)
    }
    for (const e of s.enemies) {
      const d = distance(e, p), boss = e.type === 'boss', wolf = e.type === 'wolf'
      if (e.frozen > 0) {
        e.frozen -= dt
        continue
      }
      if (d > 350 && !e.cast && !e.special) continue
      e.cool = Math.max(0, e.cool - dt)
      e.flash = Math.max(0, e.flash - dt)
      if (boss) {
        e.shieldFlash = Math.max(0, (e.shieldFlash || 0) - dt)
        e.impact = Math.max(0, e.impact - dt)
      }
      const reach = boss ? 49 : wolf ? 23 : 18
      e.moving = false

      if (boss && updateSignature(this, e, dt, d)) continue

      // Freeze the firing angle while charging so a sidestep avoids the entire volley.
      if (boss && region.volley && e.cast > 0) {
        e.cast = Math.max(0, e.cast - dt)
        if (!e.cast) {
          for (const offset of region.volley)
            this.bolts.push(bolt(e, e.aim + offset, 16 + 3 * s.world, true))
          this.emit('sound', 'volley')
          e.cool = 1.65
        }
        continue
      }

      // Check range when the strike lands so the player has time to dodge.
      if (e.wind > 0) {
        e.wind -= dt
        if (e.wind <= 0) {
          if (boss) {
            e.impact = impactDuration
            this.emit('sound', e.sweeping ? 'sword' : 'slam')
          }
          const amount = (boss ? 28 : wolf ? 15 : 9) + s.world * (boss ? 5 : 3)
          if (boss ? insideStrike(e, p) : d < reach + 5) {
            const cause = !boss ? 'creature' : e.sweeping ? 'sweep' : e.shield > 0 ? 'shieldSlam' : 'slam'
            this.damage(ward && !boss && s.world === 0 ? amount / 2 : amount, cause)
          }
          const ally = this.party.follower
          if (ally && (boss ? insideStrike(e, ally) : distance(e, ally) < reach + 5))
            this.party.damage(amount)
          e.cool = (boss ? 0.85 : 1.1) - s.world * 0.035
        }
      } else if (boss && e.impact > 0) {
        // Keep the strike centered at the point where its warning appeared.
        continue
      } else if (boss && region.volley && !e.cool && d >= 80 && d < volleyRange) {
        e.cast = chargeTime
        e.aim = Math.atan2(p.y - e.y, p.x - e.x)
        e.flip = p.x > e.x
        this.emit('sound', 'charge')
      } else if (d < (boss || e.guard ? 260 : (wolf ? 124 : 91) * (weather.sight || 1))) {
        if (d > reach - 5) {
          const speed = (boss ? 34 : wolf ? 49 : 25) * (1 + s.world * 0.06) * dt / d
          const a = (p.x - e.x) * speed, b = (p.y - e.y) * speed
          e.flip = wolf || s.world > 0 ? a > 0 : a < 0
          // Flying creatures can pursue the player across water and open sky.
          const flies = e.skin === 'starRay' || e.skin === 'shadowBat'
          if (s.world === 0 && Math.hypot(e.x + a - cottage.x, (e.y + b - cottage.y) * 1.45) < 53)
            continue
          if (s.world >= 0 && businessesFor(s.world).some(h => Math.hypot(e.x + a - h.x, (e.y + b - h.y) * 1.45) < 49))
            continue
          if (!onMountain(e.x + a, e.y + b, s.world) && (flies || !water(e.x + a, e.y + b, s.world))) {
            e.x += a
            e.y += b
            e.moving = true
            e.stride = advanceStride(e.stride, Math.hypot(a, b), boss ? 46 : 26)
          }
        } else if (!e.cool) {
          // Start the warning sound and the visible attack radius together.
          if (boss) {
            e.sweeping = e.sweeping === false
            e.aim = Math.atan2(p.y - e.y, p.x - e.x)
            e.flip = s.world > 0 ? p.x > e.x : p.x < e.x
            e.wind = windDuration(e, s.world)
          } else e.wind = 0.4 - s.world * 0.015
          this.emit('sound', e.type)
        }
      }
    }

    // Respawn at the last checkpoint and reset enemy positions without losing gear.
    if (p.hp <= 0) {
      p.hp = maxHP(p)
      p.food = 80
      p.energy = profile(p).stamina
      Object.assign(p, s.checkpoint)
      s.riding = false
      this.people = residents(s)
      this.party.restore()
      this.party.reset()
      this.bolts.length = 0

      for (const e of s.enemies) {
        Object.assign(e, e.home)
        e.wind = 0
        if (e.type === 'boss') {
          e.impact = e.cast = 0
          delete e.special
          e.specialDelay = 4
        }
      }
      this.invincible = 3
      this.emit('panel', 'death', this.defeatHint || defeatHints.creature)
      this.defeatHint = null
    }
  }
}
