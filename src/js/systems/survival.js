import {harvestDay, nextDawn, plants, picked} from './harvest.js'
import {forecastsActive} from '../world/weather.js'
import {atHome} from './cottage.js'
import {affordable} from './equipment.js'
import {bankDistance, skyGap, shrinesFor, distance} from '../world/world.js'
import {worlds} from '../world/realms.js'
import {materialNames, materialPrices} from './materials.js'

// Water, industrial channels and the edges of the floating islands all support fishing.
export const fish = ['Brook trout', 'Dune carp', 'Frost salmon', 'Moon eel', 'Ember koi', 'Glow pike', 'Chrome bass', 'Starfin']
export const catches = Object.fromEntries(fish.map((name, i) => ['fish' + i, name]))
export const supplies = {
  ...materialNames,
  ...catches, cap: 'Woodcap', toadstool: 'Poison cap', bloom: 'Storm bloom',
  moonstone: 'Moonstone', compost: 'Fertilizer', seeds: 'Seeds', rod: 'Fishing rod'
}
export const fishMeals = Object.fromEntries(fish.map((_, i) => ['fish'+i, {
  name: ['Trout pie', 'Carp skewers', 'Salmon soup', 'Eel stew', 'Grilled koi', 'Pike cakes', 'Bass rolls', 'Star platter'][i],
  effect: i % 2 ? '+6 attack' : '+15 max HP', ...(i % 2 ? {power: 6} : {health: 15})
}]))

// Check casting distance from a bank, beach or sky island edge.
export function nearWater(s) {
  const {x, y} = s.player
  return s.world === 7 ? skyGap(x, y, 28) : s.world >= 0 && bankDistance(x, y, s.world) <= 32
}

// Each catch costs stamina and one bait. A better rod brings in a larger catch.
export function catchFish(game) {
  const s = game.s, key = 'fish' + s.world
  if (!nearWater(s) || !s.items.rod || !s.items.berry || s.player.energy < 8) return false
  s.items.berry--
  s.player.energy -= 8
  const count = s.items.rod
  s.items[key] = (s.items[key] || 0) + count
  game.emit('loot', s.player, '+' + count + ' ' + catches[key])
  game.emit('save')
  return true
}

export const rods = [{wood:4, stone:1}, {copper:3, wood:5}, {iron:4, bloom:1}]
export const hiveCost = {wood:8, stone:3}
export const fertilizerCost = {berry:2, cap:1}

// Crafting in the field and building permanent garden improvements use the same price checks.
export function makeSupply(game, key) {
  const s = game.s
  const cost = key === 'rod' ? rods[s.items.rod || 0] : key === 'compost' ? fertilizerCost :
    key === 'hive' && !s.hive && atHome(game) ? hiveCost : null
  if (!affordable(s, cost)) return false
  for (const [k, n] of Object.entries(cost)) s.items[k] -= n
  if (key === 'hive') s.hive = nextDawn(s.time)
  else s.items[key] = (s.items[key] || 0) + 1
  game.emit('sound', 'build')
  game.emit('save')
  return true
}

// Feed and water once per growing cycle. Rain also waters the Wildlands garden.
export function tend(game, action) {
  const s = game.s, crop = s.garden
  if (!atHome(game)) return false
  if (action === 'honey') {
    if (!s.hive || s.time < s.hive) return false
    s.ingredients.honey = (s.ingredients.honey || 0) + 2
    s.hive = nextDawn(s.time)
  } else {
    if (!crop || s.time >= crop.ready) return false
    if (action === 'water' && !crop.watered) crop.watered = true
    else if (action === 'feed' && !crop.fed && s.items.compost) {
      s.items.compost--
      crop.fed = true
    } else return false
  }
  game.emit('sound', 'pickup')
  game.emit('save')
  return true
}

// Blooms appear only during local weather. All patches regrow at dawn.
export function visiblePatch(o, s) {
  return !picked(o, s.time) && (o.skin !== 'bloom' || forecastsActive(s))
}

// A single rare hunter visits one of the three ruins per night. Use the same
// date before and after midnight, and never respawn a defeated hunter on reload.
export function nightHunt(game) {
  const s = game.s
  if (s.world < 0) return
  const hour = s.time % 1440, night = Math.floor((s.time - 360) / 1440)
  const dark = hour >= 1200 || hour < 360
  const prior = s.enemies.find(e => e.hunter != null)
  if (prior) {
    if (dark && prior.hunter === night) return
    s.enemies.splice(s.enemies.indexOf(prior), 1)
  }
  if (!dark || s.hunts[s.world] === night) return
  const site = shrinesFor(s.world)[(s.world + night + 3) % 3]
  if (distance(site, s.player) > 185) return
  const home = {x:site.x+54, y:site.y+52}
  const hp = 90 + 28 * s.world
  s.enemies.push({type:'wolf', skin:worlds[s.world].fauna?.[1] || 'wolf', hunter:night,
    ...home, home, hp, max:hp, cool:1, wind:0, flash:0})
  s.hunts[s.world] = night
}

// Choose three offers per world and dawn. Reopening the shop cannot reroll the stock.
export const salePrices = {wood:1, stone:1, copper:3, iron:4, berry:1, cap:2, toadstool:3,
  ...materialPrices,
  ...Object.fromEntries(Object.keys(plants).map(k => [k, 2])),
  ...Object.fromEntries(Object.keys(catches).map(k => [k, 3])), bloom:7, moonstone:15, compost:3, seeds:1}
const market = {copper:9, iron:12, compost:8, berry:3, bloom:20, moonstone:45, seeds:5, cap:6}

// Sample three distinct goods from a seed shared by every visit that day.
export function offers(s) {
  const keys = Object.keys(market)
  let seed = s.seed ^ (s.world * 419) ^ (harvestDay(s.time) * 317)
  return Array.from({length:3}, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const [key] = keys.splice(Math.floor(seed / 4294967296 * keys.length), 1)
    return {key, price:market[key]}
  })
}

// Transfers only accept stackable materials. Gear, quest crystals and relics stay in the pack.
export function transfer(game, action, key) {
  const s = game.s
  if (!Object.hasOwn(salePrices, key)) return false
  if (action === 'store' || action === 'take') {
    if (!atHome(game)) return false
    const [src, dest] = action === 'store' ? [s.items, s.storage] : [s.storage, s.items]
    if (!src[key]) return false
    dest[key] = (dest[key] || 0) + src[key]
    src[key] = 0
  } else {
    if (game.nearby()?.type !== 'merchant') return false
    if (action === 'sell' && s.items[key]) {
      s.coins += salePrices[key]
      s.items[key]--
    } else if (action === 'buy') {
      const offer = offers(s).find(o => o.key===key)
      if (!offer || s.coins < offer.price) return false
      s.coins -= offer.price
      s.items[key] = (s.items[key] || 0) + 1
    } else return false
  }
  game.emit('sound', 'equip')
  game.emit('save')
  return true
}
