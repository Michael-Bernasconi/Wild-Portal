import {fruitMeals, activeTonic} from './harvest.js'
import {fishMeals} from './survival.js'
import {parts, setRank, difficulty} from './equipment.js'
import {profile, signatures} from './classes.js'
import {reinforcement} from './materials.js'

// The first seven relics forge the suit. The last one empowers it after the final battle.
export const relics = [
  'Verdant Heart', 'Sunstone', 'Glacier Fang', 'Shadow Pearl',
  'Magma Core', 'Rad Crystal', 'Flux Coil', 'Astral Crown'
]

export const forgeCount = relics.length - 1
export const upgradePrices = [40, 70, 100]
export const weapons = {axe: 19, pick: 15, wand: 26}
for (const [key, stats] of Object.entries(signatures)) weapons[key] = stats.damage
export const armor = {armor: 40, copperMail: 50, ironMail: 60, astralMail: 70}

// Creatures drop food ingredients even when their combat role is shared across worlds.
export const drops = {
  slime: 'honey', wolf: 'meat', scorpion: 'spice', jackal: 'meat',
  snowFox: 'herbs', iceBear: 'meat', shadowBat: 'mushroom', panther: 'herbs',
  magmaLizard: 'spice', lavaRhino: 'meat', mutantFrog: 'herbs', toxicBoar: 'mushroom',
  mechSpider: 'salt', cyberWolf: 'salt', starRay: 'fruit', wingedStag: 'fruit'
}

// Every dish takes one local ingredient and one berry. Bonuses last for three minutes of play.
export const mealDuration = 180
export const dishes = {
  honey: {ingredient: 'Wild honey', name: 'Honey cakes', effect: '+40 max HP', health: 40},
  meat: {ingredient: 'Game meat', name: "Hunter’s stew", effect: '+10 attack', power: 10},
  spice: {ingredient: 'Ember spice', name: 'Fireberry curry', effect: '+25% speed', speed: 1.25},
  herbs: {ingredient: 'Mint leaves', name: 'Mint broth', effect: 'Heal 2 HP per second', heal: 2},
  mushroom: {ingredient: 'Moon truffle', name: 'Truffle soup', effect: '+8% defense', guard: 8},
  salt: {ingredient: 'Spark salt', name: 'Spark preserves', effect: 'Double stamina recovery', recovery: 2},
  fruit: {ingredient: 'Starfruit', name: 'Astral tart', effect: '+60 max HP and +12 attack', health: 60, power: 12}
}

// Keep one set of benefits active even when the traveler changes worlds.
export const meals = {...dishes, ...fruitMeals, ...fishMeals}

// Look up the active meal by its saved key, including regional recipes.
export const mealBonus = p => meals[p.meal?.key]

// Relics are recorded once, then shown as spent when the corresponding armor is crafted.
export function grantReward(s, index) {
  if (!relics[index] || s.relics.includes(index)) return 0
  const coins = 60 + index * 20
  s.coins += coins
  s.relics.push(index)
  s.ability ??= index
  return coins
}

// Restore rewards from completed battles when loading a save from before the shops existed.
export function initRewards(s) {
  s.fittings ??= {ward: [], edge: []}
  s.ability ??= s.relics?.[0] ?? null
  s.recovery ??= 0
  s.coins ??= 0
  s.upgrades ??= {}
  s.reinforcements ??= {}
  s.ingredients ??= {}
  s.meals ??= {}
  if (!s.relics) {
    s.relics = []
    for (const [index, local] of [[s.world, s], ...Object.entries(s.visited)]) {
      if (local.stage >= 2) grantReward(s, Number(index))
    }
  }
}

// The crown cannot substitute for a missing piece of the original suit.
export const forgeProgress = s => relics.slice(0, forgeCount).filter((_, i) => s.relics.includes(i)).length

// Each purchased level belongs to the selected weapon, including the wand.
export function weaponDamage(s, key, level = s.upgrades[key] || 0, rank = reinforcement(s, key)) {
  const edge = weapons[key] && fitted(s, 'edge') ? fittings[s.world].power : 0
  const kit = (s.player.worn?.gloves || 0) * 2 + (s.player.worn?.ring || 0) + setRank(s) * 2
  const bonus = edge + kit + (activeTonic(s.player)?.power || 0) + (activeAbility(s)?.power || 0) + 5 * level +
    (s.player.level - 1) * 3 + (mealBonus(s.player)?.power || 0) + 2 * rank
  const damage = (weapons[key] ?? 10) + Math.round(bonus * (signatures[key]?.scaling || 1))
  return Math.round(damage * difficulty(s).attack)
}

// Keep the displayed protection and the actual damage calculation in sync.
export function protection(s, key, level = s.upgrades[key] || 0, rank = reinforcement(s, key)) {
  const crown = key === 'astralMail' && s.crowned ? 5 : 0
  return Math.min(88, (armor[key] || 0) + 3 * level + rank + crown + (s.player.worn?.shield || 0))
}

// A regular recipe grants XP after equipping the result. A level gained here
// affects the very first hit, while accessories and Astral Mail grant no XP.
export const craftXP = 12

// Share the next level threshold with crafting previews and XP awards.
export const levelCost = player => player.level * 45

// Project a single craft without changing the save. Include set bonuses, the
// current weapon, difficulty scaling, upgrades and any active combat buffs.
export function projectedGear(s, key) {
  const part = Object.hasOwn(parts, key)
  if (!part && ((!weapons[key] && !armor[key]) || s.items[key])) return s
  const player = {...s.player}
  const next = {...s, player}
  if (part) player.worn = {...player.worn, [key]: (s.kit[key] || 0) + 1}
  else if (key !== 'astralMail' && player.xp + craftXP >= levelCost(player)) player.level++
  if (armor[key]) next.equipped = key
  return next
}

// Only list affected stats. Even a zero difference matters when protection is capped.
export function craftComparison(s, key) {
  const next = projectedGear(s, key)
  if (next === s) return []
  const held = profile(s.player).slots[s.slot]
  const result = []
  const attack = weaponDamage(s, held), newAttack = weaponDamage(next, weapons[key] ? key : held)
  if (weapons[key] || newAttack !== attack) result.push(['Damage', attack, newAttack])
  if (armor[key] || key === 'shield')
    result.push(['Protection', protection(s, s.equipped), protection(next, next.equipped)])
  return result
}

// Regional fittings are permanent. Crossing a portal activates the matching pair.
export const fittings = [
  ['Briar lining', 'Halve damage from wolves and slimes', 'Thorn edge'],
  ['Oasis wrap', 'Prevent extra hunger from desert heat', 'Sunsteel edge'],
  ['Frost lining', 'Remove the cold sprint penalty', 'Glacier edge'],
  ['Moon lantern', 'Light the dark while holding any weapon', 'Eclipse edge'],
  ['Basalt soles', 'Block 75% of lava damage', 'Obsidian edge'],
  ['Rad filter', 'Block 75% of acid damage and all acid stamina loss', 'Venom edge'],
  ['Grounding mesh', 'Block 75% of coil damage', 'Plasma edge'],
  ['Star mantle', 'Block 75% of meteor damage', 'Comet edge']
].map(([ward, effect, edge], i) => ({ward, effect, edge, power: 6 + 2 * i, cost: 15 + i * 5}))

// The workshop and combat code share one ownership check.
export const fitted = (s, kind) => s.fittings[kind].includes(s.world)

// A guardian's relic doubles as the key to its ability, including on older saves.
// The shared cooldown prevents bypassing recovery by switching powers in the backpack.
export const abilityCooldown = 20
export const abilities = [
  {name: 'Verdant Bloom', effect: 'Recover 50 HP', heal: 50},
  {name: 'Sand Rush', effect: 'Refill stamina and run 60% faster for 6s', energy: true, speed: 1.6, duration: 6},
  {name: 'Glacial Lock', effect: 'Freeze nearby enemies for 4s', freeze: 4, radius: 155},
  {name: 'Shadow Veil', effect: 'Avoid all incoming hits for 4s', immune: true, duration: 4},
  {name: 'Caldera Blast', effect: 'Deal 120 damage around you', damage: 120, radius: 115},
  {name: 'Leech Pulse', effect: 'Deal 65 damage and heal 15 HP per target', damage: 65, drain: 15, radius: 135},
  {name: 'Overdrive', effect: 'Gain 40 attack for 8s', power: 40, duration: 8},
  {name: 'Supernova', effect: 'Deal 220 damage in a wide burst and restore full HP', damage: 220, radius: 210, heal: Infinity}
]

// The cast keeps its original effect if a different ability is equipped during recovery.
export const activeAbility = s => abilities[s.cast?.index]
