import {nextDawn, plants} from './harvest.js'

// The front step faces the road between the weaponsmith and the inn.
export const cottage = {type: 'cottage', x: 496, y: 310, size: 133}
export const doorstep = {x: cottage.x, y: cottage.y + 43}
export const houseNames = ['Construction site', 'Woodland cottage', 'Garden cottage', 'Travelers’ lodge']
export const extensions = {
  2: {wood: 12, stone: 8, coins: 25},
  3: {wood: 20, stone: 12, iron: 4, coins: 60}
}

// A victory awards the keys before the gate is stabilized, including in older saves.
export function houseLevel(s) {
  const wildlands = s.world === 0 ? s : s.visited[0]
  return s.relics.includes(0) || wildlands?.stage >= 2 ? 1 + (s.extensions || 0) : 0
}

// The last scaffolding stays up when the crystals are spent summoning the Warden.
export function houseArt(s) {
  const level = houseLevel(s)
  if (level) return 'cottage' + (level + 2)
  const progress = s.stage === 1 ? 3 : s.items.crystal
  return 'cottage' + Math.min(progress, 2)
}

// Gold lives on the save while building materials live in the backpack.
export const balance = (s, key) => key === 'coins' ? s.coins : s.items[key]

// Check every material before offering the next house extension.
export function canExpand(s) {
  const price = extensions[houseLevel(s) + 1]
  return !!price && Object.entries(price).every(([key, n]) => balance(s, key) >= n)
}

// Housing actions recheck the door so a stale panel cannot spend supplies remotely.
export function atHome(game, level = 1) {
  const s = game.s
  return s.world === 0 && houseLevel(s) >= level && game.nearby()?.type === 'cottage'
}

// Charge the full cost only when the player is still at the cottage.
export function expandHouse(game) {
  const s = game.s
  if (!atHome(game) || !canExpand(s)) return false
  for (const [key, count] of Object.entries(extensions[houseLevel(s) + 1])) {
    if (key === 'coins') s.coins -= count
    else s.items[key] -= count
  }
  s.extensions = (s.extensions || 0) + 1
  game.emit('sound', 'upgrade')
  game.emit('save')
  return true
}

// A planted cutting stays in the bed until collected, even while traveling.
export function plantCrop(game, key) {
  const s = game.s
  if (!atHome(game, 2) || s.garden || !Object.hasOwn(plants, key)) return false
  // Seeds can reproduce only plants the traveler has already discovered.
  const seed = s.items.seeds && s.discovered[key]
  if (!seed && !s.items[key]) return false
  s.items[seed ? 'seeds' : key]--
  s.garden = {key, ready: nextDawn(s.time)}
  game.emit('sound', 'build')
  game.emit('save')
  return true
}

// Combine the house yield with both optional garden treatments.
export const cropYield = s => (houseLevel(s) === 3 ? 5 : 3) + (s.garden?.watered ? 1 : 0) + (s.garden?.fed ? 2 : 0)

// Clear the bed after transferring a ripe crop to the backpack.
export function collectCrop(game) {
  const s = game.s
  if (!atHome(game, 2) || !s.garden || s.time < s.garden.ready) return false
  s.items[s.garden.key] = (s.items[s.garden.key] || 0) + cropYield(s)
  delete s.garden
  game.emit('sound', 'pickup')
  game.emit('save')
  return true
}
