import {worlds} from './realms.js'
import {cottage, doorstep} from '../systems/cottage.js'
import {flora} from '../systems/harvest.js'
import {regional} from '../systems/materials.js'

const innerLimit = 760
export const limit = 1050

// The Wildlands end in three rocky ridges and a gently curving southern beach.
export const ridgeLimit = limit - 18

// Use the same shoreline for terrain, fishing and collisions.
export const coastY = x => Math.round(limit - 44 + 12 * Math.sin(x / 62) + 4 * Math.sin(x / 19))

// The original clearing keeps its winding paths and portal position.
export const gate = worlds[0].gate

// All portal interactions and map markers share these coordinates.
export const gateFor = (index = 0) => worlds[index]?.gate

export const shrines = [
  {x: -546, y: 39, name: 'Sun', hint: 'West, across the bridge'},
  {x: 30, y: -504, name: 'Star', hint: 'North, beyond the pines'},
  {x: 130, y: 491, name: 'Moon', hint: 'South, along the trail'}
]

// The cave and floating islands have no river crossings.
export const bridgesFor = (index = 0) => worlds[index]?.river?.bridges ?? []
export const bridges = bridgesFor()

// Horizontal channels use x as the distance along the river.
export const eastWest = index => !!worlds[index]?.river?.eastWest

// Keep movement, lighting and interface scaling within their limits.
export const clamp = (x, l, h) => Math.max(l, Math.min(h, x))

// Measure straight-line distance between two world positions.
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Keep landmarks, map markers and trail directions in sync.
export function shrinesFor(index) {
  if (index === -1) return []
  if (!index) return shrines
  return worlds[index].sites.map(([x, y], i) => {
    const vertical = y < -120 ? 'North' : y > 120 ? 'South' : ''
    const horizontal = x < -120 ? 'west' : x > 120 ? 'east' : ''
    const hint = vertical + horizontal
    return {x, y, name: shrines[i].name, hint: hint[0].toUpperCase() + hint.slice(1)}
  })
}

// Build each route once so placement, footsteps and both maps use the same path.
const origin = {x: 0, y: 0}
const routes = worlds.map((region, index) => {
  const destinations = [region.gate, ...shrinesFor(index)]
  return region.paths?.map((stops, i) => [
    origin, ...stops.map(([x, y]) => ({x, y})), destinations[i]
  ]) || []
})

// Return the paths in gate, Sun, Star and Moon order.
export const routesFor = index => routes[index]

// The two trails lead from ruins to the armorer and the alchemist respectively.
const branches = [
  [[[-546, 39], [-658, 163], [-693, 353], [-810, 353]], [[30, -504], [148, -632], [154, -844]]],
  [[[330, 420], [480, 580], [606, 690], [743, 690]], [[-475, -280], [-546, -226], [-674, -374], [-830, -530]]],
  [[[-600, 230], [-720, 388], [-707, 623], [-827, 623]], [[140, -585], [332, -713], [536, -816]]],
  [[[-460, -480], [-535, -668], [-700, -809]], [[30, 600], [310, 761], [554, 843]]],
  [[[-570, 360], [-700, 510], [-696, 680], [-812, 680]], [[360, -500], [559, -619], [769, -720]]],
  [[[260, 570], [517, 663], [734, 737]], [[-510, -390], [-667, -628], [-875, -713]]],
  [[[-640, 39], [-731, 181], [-750, 401], [-870, 401]], [[520, 480], [695, 480], [838, 480]]],
  [[[-585, 430], [-898, 508]], [[640, -55], [794, -492]]]
].map(paths => paths.map(path => path.map(([x, y]) => ({x, y}))))

// Return the side roads that connect remote shop entrances.
export const branchesFor = index => branches[index]

// Keep the meeting place for friends and the Keeper next to the weaponsmith.
const villages = [
  [184, 314, 'Southeast'], [-71, -157, 'North'], [148, -138, 'Northeast'],
  [-71, -134, 'North'], [-326, -154, 'Northwest'], [-267, -169, 'Northwest'],
  [91, -124, 'Northeast'], [-71, -109, 'North']
].map(([x, y, hint], index) => {
  const step = branches[index][0].at(-1)
  const shops = [
    {type: 'weaponsmith', skin: 'weaponsmith' + index, x, y, size: 126},
    {type: 'armorer', skin: 'armorer' + index, x: step.x, y: step.y - 39, size: 126}
  ]
  const lane = y + 39
  const path = [origin, {x: 0, y: lane}, {x, y: lane}, {x: x + 142, y: lane}]
  return {shops, path, hint}
})

// Terrain, map markers, interaction and migration use the same door coordinates.
export const villageFor = index => villages[index]
export const workshops = villages[0].shops
export const laneY = workshops[0].y + 39

// The inn or stable shares a square with the merchant.
const outposts = [
  ['Southeast', [326, laneY], [868, laneY]],
  ['North', [0, -118], [0, -865]],
  ['East', [290, -99], [866, -99]],
  ['West', [-71, -95], [-866, -95]],
  ['East', [358, 102], [866, 102]],
  ['Northwest', [-196, -130], [-196, -864]],
  ['North', [320, -480], [185, -858]],
  ['Southeast', [0, 0], [775, 745]]
].map(([hint, [a, b], [x, y]], index) => {
  const service = index % 2 ? 'stable' : 'inn'
  const step = branches[index][1].at(-1)
  const houses = [
    {type: 'alchemist', skin: 'alchemist' + index, x: step.x, y: step.y - 45, size: 133},
    {type: service, skin: service + index, x: x + 84, y: y - 45, size: 133}
  ]
  // The sky causeway turns south at the edge of the island.
  const path = [{x: a, y: b}, {x, y}]
  if (index === 7) path.splice(1, 0, {x, y: y - 150})
  const lane = [{x: x - 112, y}, {x: x + 112, y}]
  return {x, y, service, hint, houses, path, lane}
})

// Look up the settlement and its local services by world.
export const outpostFor = index => outposts[index]
// Camps and creatures must leave every entrance unobstructed, including remote doors.
const businesses = villages.map(({shops}, i) => [...shops, ...outposts[i].houses])

// Include village shops and remote businesses in doorway clearance checks.
export const businessesFor = index => businesses[index]
const allPaths = routes.map((paths, i) => [
  ...paths, ...(i ? [villages[i].path] : []), outposts[i].path, outposts[i].lane, ...branches[i]
])

// Share the complete path network between terrain generation and the map.
export const pathsFor = index => allPaths[index]

// Small cairns lead away from the outpost. These bends deliberately stay
// outside the public road network and the sky trail stays on the island.
const secretPaths = [
  [],
  [[-112, -865], [-193, -900], [-260, -829], [-368, -853], [-404, -940]],
  [[866, -99], [935, -12], [852, 85], [883, 169], [971, 244]],
  [[-866, -95], [-942, -30], [-900, 64], [-982, 132], [-910, 238]],
  [[866, 102], [799, 198], [918, 246], [945, 353], [835, 430]],
  [[-71, -864], [-2, -810], [42, -898], [166, -959], [241, -870]],
  [[73, -858], [-18, -944], [-87, -862], [-201, -885], [-267, -973]],
  [[663, 745], [600, 809], [659, 880], [755, 936], [860, 899]]
].map(path => path.map(([x, y]) => ({x, y})))

// Return the hidden route separately from the visible roads.
export const secretPath = index => secretPaths[index]

// Cache the segment vectors used during terrain generation.
function pathSegments(path) {
  return path.slice(1).map((end, i) => {
    const {x, y} = path[i], dx = end.x - x, dy = end.y - y
    return {x, y, dx, dy, lengthSquared: dx * dx + dy * dy}
  })
}
const segments = allPaths.map(paths => paths.flatMap(pathSegments))

// Project a point onto each straight stretch, including the ends of the road.
function roadDistance(x, y, parts) {
  let nearest = Infinity
  for (const part of parts) {
    const a = x - part.x, b = y - part.y
    const t = clamp((a * part.dx + b * part.dy) / part.lengthSquared, 0, 1)
    nearest = Math.min(nearest, (a - part.dx * t) ** 2 + (b - part.dy * t) ** 2)
  }
  return Math.sqrt(nearest)
}

// The southern island holds the last portal. The western island connects two ruins.
export const islands = [
  {...origin, radius: 218}, {...routesFor(7)[1][1], radius: 96},
  {...gateFor(7), radius: 154}, {x: 775, y: 745, radius: 236},
  {x: 390, y: 299, radius: 95},
  ...branches[7].map(path => ({...path.at(-1), radius: 148})),
  ...shrinesFor(7).map(site => ({...site, radius: 152}))
]

// A positive margin keeps scenery away from the edge of a floating island.
export function skyGap(x, y, margin = 0) {
  return !islands.some(i => Math.hypot(x - i.x, y - i.y) < i.radius - margin) &&
    trail(x, y, 7) > 26 - margin
}

// Return a repeatable stream of random values for a given seed.
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The river runs along t. Its cross-axis is x for vertical rivers and y for horizontal ones.
export function river(t, index = 0) {
  const profile = worlds[index].river
  if (!profile.bend) return profile.center
  return profile.center + Math.sin(t / profile.period) * profile.bend +
    Math.sin(t / 20) * 4 + Math.sin(t / 10) * 1.5
}

// The industrial conduit has straight walls. Natural banks widen and narrow.
export function width(t, index = 0) {
  const profile = worlds[index].river
  if (!profile.bend) return profile.radius
  return profile.radius + Math.sin(t / 43) * 4 + Math.cos(t / 16) * 2
}

// Negative values are inside the channel. The cave and sky islands have no river.
export function bankDistance(x, y, index = 0) {
  if (!worlds[index]?.river) return Infinity
  const horizontal = eastWest(index)
  const t = horizontal ? x : y
  const bank = Math.abs((horizontal ? y : x) - river(t, index)) - width(t, index)
  return index === 0 && y > 850 ? Math.min(bank, coastY(x) - y) : bank
}

// Match the walkable strip on each deck to the direction of the crossing.
export function onBridge(x, y, index = 0, margin = 0) {
  const horizontal = eastWest(index)
  const along = horizontal ? x : y, across = horizontal ? y : x
  return bridgesFor(index).some(t =>
    Math.abs(along - t) < 15 + margin && Math.abs(across - river(t, index)) <= 55 + margin)
}

// Bridges span the entire channel. The sky islands use their own causeways.
export function water(x, y, index = 0) {
  if (index === 7) return skyGap(x, y)
  return bankDistance(x, y, index) < 2 && !onBridge(x, y, index)
}

// The mountain is anchored at the foot of the south slope in the northeast corner.
export const summit = {x: 578, y: -466, size: 405}

// A rope ladder ends on a narrow snow shelf just below the point of the peak.
export const ladder = {x: summit.x + 42, bottom: summit.y + 6, top: summit.y - 198}

// Only the traveler can climb. Keep the rest of the cliffs solid for enemies and buildings.
export function onAscent(x, y) {
  const {x: rail, top, bottom} = ladder
  return (Math.abs(x - rail) <= 14 && y <= bottom && y >= top) ||
    Math.hypot((x - rail - 12) / 39, (y - top + 8) / 18) <= 1
}

// Keep opened chests in the local save so returning to either room never refills them.
export function addChest(objects, index) {
  if ((index !== -1 && index !== 0) || objects.some(o => o.type === 'chest')) return
  const spot = index === -1 ? {x: -82, y: -34} : {x: ladder.x + 22, y: ladder.top - 14}
  objects.push({type: 'chest', ...spot, size: 34, opened: false})
}

// A branch off the northern path winds east to a clearing below the summit.
export function peakTrail(x) {
  const t = x / summit.x
  return -390 + (summit.y + 16 + 390) * t + 26 * Math.sin(t * Math.PI * 3)
}

// Follow the rounded foothills and the diagonal western ridge up to the north edge.
export function onMountain(x, y, index = 0, margin = 0) {
  if (index !== 0) return false
  if (Math.max(Math.abs(x), -y) + margin >= ridgeLimit) return true
  const radius = summit.size * 0.49
  const dy = y - (summit.y - 80)
  if (dy < 0) {
    const slope = Math.min(-dy * 1.38, summit.size * 0.63)
    return x >= summit.x - radius + slope - margin * 1.7
  }
  return Math.hypot((x - summit.x) / (radius + margin), dy / (76 + margin)) <= 1
}

// Reserve the whole footprint for buildings, including both banks and bridge entrances.
export function clearGround(x, y, index, margin = 0) {
  if (index === 7) return !skyGap(x, y, margin)
  if (index === 0 && Math.hypot(x - ladder.x, y - ladder.bottom) < 28 + margin) return false
  return !onMountain(x, y, index, margin) && bankDistance(x, y, index) > margin &&
    !onBridge(x, y, index, margin)
}

// Estimate distance to the nearest path for terrain shading and object placement.
export function trail(x, y, index = 0) {
  if (index) return roadDistance(x, y, segments[index])
  const peak = x >= 0 && x <= summit.x ? Math.abs(y - peakTrail(x)) : Infinity
  const lane = x >= 60 && x <= outposts[0].x + 112 ? Math.abs(y - laneY) : Infinity
  const west = Math.abs(y - 39 + clamp((x + 120) / 125, 0, 1) * 37 + Math.sin((x + 180) / 45) * 5)
  const north = Math.abs(
    x - (-60 + Math.sin(y / 69) * 39 + Math.cos(y / 28) * 6 + clamp((-y - 320) / 170, 0, 1) * 119))
  const south = Math.abs(
    x - (Math.sin(y / 62) * 32 + Math.sin(y / 24) * 6 + clamp((y - 115) / 300, 0, 1) * 101))
  const portal = Math.abs(y + Math.sin(x / 70) * 21 + Math.cos(x / 30) * 4)
  return Math.min(
    roadDistance(x, y, segments[0]), lane, peak, x < 8 ? west : 999, y < -6 ? north : 999, y > 0 ? south : 999,
    x > -10 && x < 119 ? portal : 999, Math.hypot(x, y) * 0.62,
    Math.hypot(x - gate.x, (y - gate.y) * 1.45) * 0.38)
}

// Collision uses the footprint at the base of each sprite.
export const solidRadius = {
  oak: 11,
  pine: 10,
  elm: 12,
  rock: 11,
  copper: 10,
  iron: 10,
  cave: 20,
  portal: 24,
  obelisk: 9,
  crystal: 10,
  sign: 5,
  tent: 14,
  chest: 12,
  weaponsmith: 45,
  armorer: 45,
  cottage: 49,
  alchemist: 45,
  inn: 45,
  stable: 45,
  fire: 6,
  mountain: 21
}

// New and returning players can always find basic metals near the clearing.
export function starterNodes() {
  return [
    {type: 'cave', x: -55, y: 104, size: 65},
    {type: 'copper', x: 47, y: 56, size: 28},
    {type: 'iron', x: -118, y: 62, size: 30},
    {type: 'iron', x: 254, y: 68, size: 30}
  ]
}

// A quiet starting room contains the ingredients for a first pickaxe.
function makeCave() {
  const objects = [
    {type: 'exit', x: 0, y: -91, size: 46},
    {type: 'torch', x: 27, y: 20, size: 14},
    {type: 'logs', x: -73, y: 34, size: 33},
    {type: 'rock', x: 86, y: -14, size: 36},
    {type: 'copper', x: -132, y: -17, size: 34},
    {type: 'iron', x: 139, y: 54, size: 36}
  ]
  addChest(objects, -1)
  return {objects, enemies: []}
}

// Place each gate's obelisks relative to its center, leaving space for the guardian.
function portalPillars(index) {
  const {gate, pillars} = worlds[index]
  return pillars.map(([dx, dy], i) => ({
    type: 'obelisk', x: gate.x + dx, y: gate.y + dy, size: i % 2 ? 41 : 37
  }))
}

// Keep each guardian on the open side of its gate, clear of the traveler.
export function guardianHome(index, player) {
  const gate = gateFor(index)
  const side = !player || player.x <= gate.x ? 1 : -1
  return {x: gate.x + side * 52, y: gate.y + 56}
}

// Leave extra space in the foreground so tall scenery cannot hide a guardian.
function inArena(x, y, portal) {
  return Math.hypot(x - portal.x, y - portal.y) < 125 ||
    (Math.abs(x - portal.x) < 112 && y > portal.y && y < portal.y + 170)
}

// Search in widening rings so a saved camp or character stays near its original position.
function moveToLand(point, local, index, center = point, offRoad = false, reserved = []) {
  const building = point.type === 'tent' || point.type === 'fire'
  const angle = Math.atan2(point.y - center.y, point.x - center.x)
  for (let radius = center === point ? 16 : 111; radius < limit; radius += 16) {
    for (let step = 0; step < 32; step++) {
      const a = angle + step * Math.PI / 16
      const x = Math.round(center.x + radius * Math.cos(a))
      const y = Math.round(center.y + radius * Math.sin(a))
      if (Math.max(Math.abs(x), Math.abs(y)) > limit - 30) continue
      if (!clearGround(x, y, index, building ? 26 : solidRadius[point.type] || 6)) continue
      if (offRoad && trail(x, y, index) < 35) continue
      if (reserved.length && roadDistance(x, y, reserved) < 36) continue
      if (building && distance(gateFor(index), {x, y}) < 90) continue
      if (solidRadius[point.type] && ((local.checkpoint && distance(local.checkpoint, {x, y}) < 28) ||
          (local.player && distance(local.player, {x, y}) < 28))) continue
      if (local.objects.some(o => o !== point && distance(o, {x, y}) <
          (building ? Math.max(42, (solidRadius[o.type] || 0) + 27) : (solidRadius[o.type] || 12) + 6))) continue
      Object.assign(point, {x, y})
      return
    }
  }
}

// Clear only the narrow walking strip. Move ores and saved camps aside,
// preserving their state. The opened chest itself marks a migrated map.
export function addSecretRoute(local, index) {
  const path = secretPath(index)
  if (!path?.length || local.objects.some(o => o.type === 'chest')) return
  const route = pathSegments(path)
  const end = path.at(-1)
  const moved = []
  local.objects = local.objects.filter(o => {
    const nearChest = distance(o, end) < 46 || (o.y > end.y && o.y - end.y < o.size && Math.abs(o.x - end.x) < 40)
    if (!nearChest && roadDistance(o.x, o.y, route) > 26) return true
    if (['iron', 'copper', 'tent', 'fire', 'forage'].includes(o.type)) moved.push(o)
    return !['oak', 'elm', 'pine', 'rock', 'bush', 'mountain'].includes(o.type)
  })
  local.objects.push({type: 'chest', ...end, size: 34, secret: true, opened: false})
  for (const o of moved) moveToLand(o, local, index, o, true, route)
  for (const point of [local.player, local.checkpoint]) {
    if (point && distance(point, end) < 17) moveToLand(point, local, index)
  }
}

// Update old and new maps once. Preserve player property and resource state
// when a new road or a doorway conflicts with an existing object.
function placeHouses(local, index, houses, road) {
  const existing = local.objects.filter(o => houses.some(h => h.type === o.type))
  if (existing.length === houses.length && houses.every(h =>
    existing.some(o => o.type === h.type && o.x === h.x && o.y === h.y))) {
    for (const o of existing) o.skin = o.type + index
    return
  }
  const route = pathSegments(road)
  const moved = []
  local.objects = local.objects.filter(o => {
    if (existing.includes(o)) return false
    const front = houses.some(h => Math.abs(o.x - h.x) < 84 && o.y > h.y - 98 && o.y < h.y + 110)
    if (!front && roadDistance(o.x, o.y, route) > 30) return true
    if (['tent', 'fire', 'forage', 'iron', 'copper'].includes(o.type)) moved.push(o)
    return !['oak', 'elm', 'pine', 'rock', 'bush', 'mountain', 'mushroom'].includes(o.type)
  })
  local.objects.push(...houses.map(h => ({...h})))
  for (const o of moved) moveToLand(o, local, index, o, true)
  for (const point of [local.player, local.checkpoint, ...local.enemies.flatMap(e => [e, e.home])]) {
    if (point && houses.some(h => Math.hypot(point.x - h.x, (point.y - h.y) * 1.45) < 54)) moveToLand(point, local, index)
  }
}

// Place the local workshops and clear the footpath to their doors.
export function addWorkshops(local, index = 0) {
  placeHouses(local, index, villages[index].shops, branches[index][0])
}

// Clear newly occupied terrain once, keeping the player's buildings and shrine progress.
export function updateGeography(local, index) {
  if (!worlds[index]?.river) return
  const fixed = ['portal', 'crystal', 'obelisk', 'sign', 'tent', 'fire']
  local.objects = local.objects.filter(o => {
    if (fixed.includes(o.type)) return true
    if (index === 0) {
      return !onMountain(o.x, o.y, index, 19) && distance(o, summit) >= 82 &&
        !(o.x >= 0 && o.x <= summit.x && Math.abs(o.y - peakTrail(o.x)) < 24)
    }
    return clearGround(o.x, o.y, index, 19) && trail(o.x, o.y, index) >= 24
  })

  // Clear the old iron deposit from the bridge exit and relocate submerged camps.
  for (const o of local.objects) {
    const blockedOre = o.type === 'iron' && onBridge(o.x, o.y, index, solidRadius.iron)
    const camp = o.type === 'tent' || o.type === 'fire'
    if (blockedOre || (camp && !clearGround(o.x, o.y, index, o.size * 0.45)))
      moveToLand(o, local, index)
  }
  for (const point of [local.player, local.checkpoint, ...local.enemies.flatMap(e => [e, e.home])]) {
    if (point && (onMountain(point.x, point.y, index, 4) || water(point.x, point.y, index)))
      moveToLand(point, local, index)
  }
}

// Upgrade both active and archived worlds without resetting quests or respawning enemies.
export function updatePortal(local, index) {
  if (index <= 0) return
  const destination = gateFor(index)
  const portal = local.objects.find(o => o.type === 'portal')
  if (!portal || distance(portal, destination) === 0) return

  const pillars = portalPillars(index)
  const oldGate = {x: portal.x, y: portal.y}
  Object.assign(portal, {x: destination.x, y: destination.y})
  local.objects = local.objects.filter(o => {
    if (o.type === 'obelisk') return distance(o, oldGate) > 85
    if (['portal', 'crystal', 'sign', 'tent', 'fire'].includes(o.type)) return true
    return !inArena(o.x, o.y, portal) && trail(o.x, o.y, index) >= 24
  })
  local.objects.push(...pillars)
  for (const o of local.objects) {
    if ((o.type === 'tent' || o.type === 'fire') && distance(o, portal) < 90)
      moveToLand(o, local, index, portal)
  }

  // Restore safe footing if a relocated structure covers a player or a checkpoint.
  for (const point of [local.player, local.checkpoint]) {
    if (!point) continue
    const blocked = local.objects.some(o => solidRadius[o.type] &&
      distance(point, o) < solidRadius[o.type] + 4)
    const inBattle = point === local.player && local.stage === 1 && distance(point, oldGate) < 120
    if (blocked || inBattle)
      Object.assign(point, {x: portal.x, y: portal.y + 25})
  }
  const boss = local.enemies.find(e => e.type === 'boss')
  if (boss) {
    const home = guardianHome(index, local.player)
    Object.assign(boss, home, {home, wind: 0, cool: 1})
  }
}

// Retire the tree wall from older saves. Keep camps, ore and picked resources
// intact, relocating only the objects or spawn points now on rock or at sea.
export function updateWildlands(local) {
  // Measure the smaller clearance to the mountains or southern shore.
  const rim = o => Math.min(ridgeLimit - Math.max(Math.abs(o.x), -o.y), coastY(o.x) - o.y)
  const moved = []
  local.objects = local.objects.filter(o => {
    const gap = rim(o)
    if (gap > 48) return true
    if (['oak', 'elm', 'pine', 'rock', 'mountain', 'bush'].includes(o.type)) return false
    if (gap < Math.max(12, o.size / 2)) moved.push(o)
    return true
  })
  for (const o of moved) moveToLand(o, local, 0)
  for (const point of [local.player, local.checkpoint, ...local.enemies.flatMap(e => [e, e.home])]) {
    if (point && rim(point) < 6 && (water(point.x, point.y) || onMountain(point.x, point.y, 0, 4)))
      moveToLand(point, local, 0)
  }
}

// Extend a saved region once. Retire the old perimeter, but keep mined nodes,
// camps, shrine progress and anything the player left on the inner roads.
export function expandWorld(local, index, seed) {
  if (index === 0) addCottage(local)
  const town = outposts[index]
  if (!town) return
  if (local.objects.some(o => o.type === town.service)) {
    placeHouses(local, index, town.houses, branches[index][1])
    return
  }
  const rng = random(seed + 43571 * (index + 1))
  const region = worlds[index]
  const road = pathSegments(town.path)
  local.objects = local.objects.filter(o => {
    if (o.type === 'mountain' && Math.max(Math.abs(o.x), Math.abs(o.y)) > innerLimit) return false
    if (!['mountain', 'oak', 'elm', 'pine', 'rock'].includes(o.type) || o.depleted) return true
    return roadDistance(o.x, o.y, road) > 27
  })

  // Jitter a sparse grid in the new outer band. Reserve the square for residents.
  const trees = region.scenery || ['oak', 'pine']
  for (let x = -limit - 50; x <= limit + 50; x += 50) {
    for (let y = -limit - 50; y <= limit + 50; y += 50) {
      const u = x + Math.floor(rng() * 18), v = y + Math.floor(rng() * 18)
      const edge = Math.max(Math.abs(u), Math.abs(v))
      if (index === 0 && (Math.max(Math.abs(u), -v) >= ridgeLimit - 48 || v >= coastY(u) - 48)) continue
      if (villages[index].shops.some(h => Math.abs(u - h.x) < 85 && Math.abs(v - h.y) < 110)) continue
      if (edge < innerLimit + 25 || (Math.abs(u - town.x) < 190 && Math.abs(v - town.y) < 145) ||
          !clearGround(u, v, index, 22) || trail(u, v, index) < 28) continue
      const roll = rng()
      if (edge <= limit && roll < 0.39) continue
      const type = edge > limit ? 'mountain' : roll < 0.48 ? 'bush' : roll < 0.54 ? 'copper' :
        roll < 0.59 ? 'iron' : roll < 0.7 ? 'rock' : 'oak'
      const tree = type === 'oak' || type === 'mountain'
      const skin = tree ? trees[rng() < 0.35 ? 1 : 0] : type === 'bush' && index ? 'berry' : type
      local.objects.push({type, skin, x: u, y: v, size: tree ? 64 + Math.floor(25 * rng()) : 31})
    }
  }
  placeHouses(local, index, town.houses, branches[index][1])
}

// Reserve the whole building footprint from the first day. Move saved camps
// and occupants out of the worksite without deleting any player property.
function addCottage(local) {
  if (local.objects.some(o => o.type === 'cottage')) return
  // Identify objects inside the construction site and its entrance.
  const onLot = o => Math.abs(o.x - cottage.x) < 82 &&
    o.y > cottage.y - 130 && o.y < doorstep.y + 26
  const movable = ['tent', 'fire', 'forage', 'copper', 'iron']
  const displaced = local.objects.filter(o => onLot(o) && movable.includes(o.type))
  local.objects = local.objects.filter(o => !onLot(o) || movable.includes(o.type))
  local.objects.push({...cottage})
  for (const o of displaced) moveToLand(o, local, 0, cottage)
  for (const point of [local.player, local.checkpoint]) {
    if (point && onLot(point)) Object.assign(point, doorstep)
  }
  for (const e of local.enemies) {
    if (onLot(e)) moveToLand(e, local, 0, cottage)
    if (e.home && onLot(e.home)) Object.assign(e.home, {x: e.x, y: e.y})
  }
}

// Place reusable patches near the clearing, ruins and outpost. The same pass
// adds them to earlier saves without regenerating the surrounding world.
export function addHarvest(local, index, seed) {
  if (!flora[index]) return
  const {wood, stone} = regional[index]
  const present = new Set(local.objects.filter(o => o.type === 'forage').map(o => o.skin))
  const {fruitKey, herbKey} = flora[index], town = outpostFor(index)
  const rng = random(seed + 16417 * (index + 1))
  const sites = [origin, ...shrinesFor(index), town, town, town, town]
  // Keep the original fruit and flower placements when adding wild plants to an old save.
  const patches = []
  if (!present.has(herbKey))
    sites.forEach(center => patches.push([center, [herbKey, fruitKey]]))
  if (!present.has('bloom'))
    sites.forEach((center, i) => patches.push([center, ['bloom', i % 2 ? 'toadstool' : 'cap']]))
  // A harvested pile keeps its skin, so loading a save never refills it early.
  const missing = [wood, stone].filter(key => !present.has(key))
  if (missing.length) sites.slice(0, 5).forEach(center => patches.push([center, missing]))
  for (const [i, [center, skins]] of patches.entries()) {
    for (const skin of skins) {
      const start = center === town ? Math.PI * (i - 4) / 4 + 0.3 : rng() * Math.PI * 2
      // Crowded ruins may need a wider search after all the plants have been placed.
      const attempts = skin === wood || skin === stone ? 900 : 360
      for (let j = 0; j < attempts; j++) {
        const angle = start + j * 2.4
        const radius = (center === town ? 114 : 78) + Math.floor(j / 18) * 11
        const x = Math.round(center.x + radius * Math.cos(angle))
        const y = Math.round(center.y + radius * Math.sin(angle))
        if (Math.max(Math.abs(x), Math.abs(y)) > limit - 16 || !clearGround(x, y, index, 9) ||
            distance({x, y}, gateFor(index)) < 90 || trail(x, y, index) < 12) continue
        if (local.objects.some(o => {
          if (Math.abs(o.x - x) > 85) return false
          if (o.type === 'cottage' && distance(doorstep, {x, y}) < 50) return true
          const gap = Math.max(o.type === 'forage' ? 33 : 44, (solidRadius[o.type] || 0) + 22)
          return distance(o, {x, y}) < gap ||
            (o.size > 46 && Math.abs(o.x - x) < o.size / 2 && o.y > y && o.y - y < o.size)
        })) continue
        local.objects.push({type: 'forage', skin, x, y, size: 25})
        break
      }
    }
  }
}

// Keep the trees and resources near Echo Cave consistent across new adventures.
function placeClearing(add) {
  const scenery = {
    oak: [
      [-109, -25, 88], [-52, -96, 100], [234, 9, 101], [94, 152, 88], [-267, 7, 92],
      [-92, 163, 95]
    ],
    pine: [
      [-155, -90, 64], [0, -68, 60], [191, -91, 73], [284, 35, 68], [238, 120, 80],
      [-282, 134, 86], [-126, 114, 58], [-311, -34, 86]
    ],
    elm: [
      [-18, 215, 106], [-326, 112, 105], [305, 173, 110], [171, 188, 100], [276, -51, 103],
      [37, -117, 95]
    ],
    rock: [
      [-79, 69, 40], [118, 69, 34], [202, -12, 28], [-130, -34, 27], [14, -64, 21],
      [-266, 95, 31], [51, 128, 26]
    ],
    bush: [
      [-24, -41, 30], [154, 90, 35], [-104, 85, 27], [212, 34, 32], [-260, -18, 35],
      [35, 172, 26]
    ],
    mushroom: [
      [87, 90, 16], [-100, -10, 15], [-119, 127, 18], [236, 7, 18], [12, -42, 13],
      [-254, 121, 15]
    ]
  }
  for (const [type, spots] of Object.entries(scenery))
    for (const [x, y, size] of spots) add(type, x, y, size)
}

// Place fixed landmarks first, then use the seed to populate the surrounding wilderness.
export function makeWorld(seed, index = 0) {
  if (index === -1) return makeCave()
  const rng = random(seed + index * 37643)
  const region = worlds[index], sites = shrinesFor(index), portal = gateFor(index)
  const town = outposts[index]
  const objects = [], enemies = []

  // Map shared resources to local scenery and keep them on solid ground.
  function add(type, x, y, size, extra = {}) {
    if (index === 7 && skyGap(x, y, 10)) return
    if (index) {
      const [tree, feature] = region.scenery
      if (['oak', 'elm', 'pine'].includes(type)) {
        extra.skin = type === 'pine' ? feature : tree
        if (extra.skin === 'palm' || extra.skin === 'cactus') size *= 0.69
      }
      if (type === 'pine' && ['ice', 'basalt', 'amethyst', 'barrels', 'pylon'].includes(feature)) {
        type = 'rock'
        size *= 0.8
      }
      if (type === 'mountain') extra.skin = feature
      if (type === 'mushroom') extra.skin = feature
      if (type === 'bush' && index !== 1) extra.skin = 'berry'
    }
    objects.push({type, x, y, size, ...extra})
  }

  // Choose a regional appearance for each combat role and record its respawn point.
  function enemy(type, x, y) {
    const hp = type === 'slime' ? 30 + index * 11 : 58 + index * 17
    const skin = region.fauna?.[type === 'slime' ? 0 : 1] || type
    enemies.push({type, skin, x, y, home: {x, y}, hp, max: hp, cool: 0, wind: 0, flash: 0})
  }

  if (!index) objects.push(...starterNodes())
  add('portal', portal.x, portal.y, 110)
  objects.push(...portalPillars(index))
  add('sign', -54, 10, 26)

  if (!index) placeClearing(add)
  if (region.hazard) add(region.hazard, 86, 107, 46)

  // The shrine index connects the mineable crystal to its map entry.
  for (const [i, s] of sites.entries()) {
    add('crystal', s.x, s.y, 44, {shrine: i})
    for (const dir of [-1, 1]) add('obelisk', s.x + dir * 44, s.y - 12, 36)
    enemy(i === 0 ? 'slime' : 'wolf', s.x + 54, s.y + 52)
  }

  const trees = ['oak', 'pine', 'elm', 'pine']
  // Vary the species and size of each tree using the saved world seed.
  const tree = (x, y) => add(trees[Math.floor(rng() * 4)], x, y, 64 + Math.floor(rng() * 37))
  if (!index) for (let x = -355; x < 365; x += 41) {
    for (let y of [-182, -131, 235]) {
      const tx = x + Math.floor(rng() * 18), ty = y + Math.floor(rng() * 33)
      if (Math.abs(tx - river(ty)) > width(ty) + 16 && trail(tx, ty) > 26) tree(tx, ty)
    }
  }

  // Keep the starting clearing, paths and shrine entrances free of random obstacles.
  for (let i = 0; i < 2700; i++) {
    const x = Math.floor(rng() * 1740 - 870), y = Math.floor(rng() * 1740 - 870)
    const edge = Math.max(Math.abs(x), Math.abs(y)) > innerLimit
    if (Math.abs(x - town.x) < 190 && Math.abs(y - town.y) < 145) continue
    if (index && inArena(x, y, portal)) continue
    if (
      !edge &&
      ((!index && Math.abs(x) < 329 && y > -199 && y < 240) ||
       (index && Math.hypot(x, y) < 65) ||
       trail(x, y, index) < 24 ||
       sites.some(s => distance(s, {x, y}) < 76)))
      continue
    // Leave room to approach the mountain without a tree hiding the traveler.
    if (!index && distance({x, y}, summit) < 82) continue
    if (index !== 7 && !clearGround(x, y, index, 19)) continue
    if (objects.some(o => distance(o, {x, y}) < (edge ? 26 : 35))) continue
    if (index === 7 && skyGap(x, y, 10)) continue
    const roll = rng()
    if (edge || (y < -260 && Math.sin(x / 120) + Math.cos(y / 130) > 1.05))
      add('mountain', x, y, 75 + rng() * 42)
    else if (roll < 0.055)
      add(roll < 0.03 ? 'copper' : 'iron', x, y, 29)
    else if (roll < 0.15)
      add('rock', x, y, 22 + rng() * 23)
    else if (roll < 0.27)
      add('bush', x, y, 26 + rng() * 11)
    else if (roll < 0.31)
      add('mushroom', x, y, 16)
    else if (region.hazard && roll < 0.44)
      add(region.hazard, x, y, 46)
    else if (!index || roll > 0.54)
      tree(x, y)
  }

  // Mark each sky crossing with a timed star impact.
  if (index === 7) {
    for (const path of routesFor(index)) {
      const start = path.at(-2), site = path.at(-1)
      add('meteor', (start.x + site.x) / 2, (start.y + site.y) / 2 + 12, 46)
    }
  }
  if (!water(191, 64, index)) enemy('slime', 191, 64)
  if (index && !water(-127, -77, index)) enemy('wolf', -127, -77)
  for (let i = 0; i < 42 + 3 * index; i++) {
    const x = rng() * 1400 - 700, y = rng() * 1400 - 700
    if (distance(town, {x, y}) < 200) continue
    if (onMountain(x, y, index) || (index && distance(portal, {x, y}) < 180)) continue
    if (Math.hypot(x, y) > 310 && !water(x, y, index)) enemy(rng() < 0.45 ? 'wolf' : 'slime', x, y)
  }
  // Don't cover a hazard's warning area with a tall, opaque foreground prop.
  if (region.hazard) {
    const hazards = objects.filter(o => o.type === region.hazard)
    for (const o of objects) {
      if (!o.skin || o.size < 42) continue
      const covers = hazards.some(a => Math.abs(a.x - o.x) < o.size * 0.55 &&
        o.y > a.y && o.y - a.y < o.size)
      if (covers) o.size = 32
    }
  }
  addChest(objects, index)
  const local = {objects, enemies}
  addWorkshops(local, index)
  expandWorld(local, index, seed)
  addSecretRoute(local, index)
  addHarvest(local, index, seed)
  // Keep the new roads and the village safe while wildlife roams the outer woods.
  for (let i = 0; i < 36; i++) {
    const x = rng() * 2000 - 1000, y = rng() * 2000 - 1000
    if (Math.max(Math.abs(x), Math.abs(y)) < innerLimit || !clearGround(x, y, index, 10) ||
        distance(town, {x, y}) < 250 || trail(x, y, index) < 70 ||
        local.objects.some(o => solidRadius[o.type] && distance(o, {x, y}) < solidRadius[o.type] + 8)) continue
    enemy(rng() < 0.45 ? 'wolf' : 'slime', x, y)
  }
  return local
}
