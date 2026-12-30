// The sprite atlas and the backpack use one pair of plants per world, in gate order.
export const flora = [
  ['Orchard apple', 'Dawn daisy', 'Baked apples', '+15 max HP', {health: 15}],
  ['Prickly pear', 'Sun lily', 'Cactus jam', '+12% speed', {speed: 1.12}],
  ['Frost pear', 'Snowbell', 'Poached pears', '+50% stamina recovery', {recovery: 1.5}],
  ['Dusk plum', 'Moon orchid', 'Plum broth', 'Heal 1 HP per second', {heal: 1}],
  ['Ember peach', 'Fire lily', 'Grilled peaches', '+6 attack', {power: 6}],
  ['Marsh melon', 'Glow fern', 'Melon stew', '+5% defense', {guard: 5}],
  ['Circuit fruit', 'Neon iris', 'Spark jelly', '+50% stamina recovery', {recovery: 1.5}],
  ['Skyfruit', 'Star lotus', 'Skyfruit pie', '+20 max HP and +5 attack', {health: 20, power: 5}]
].map(([fruit, herb, name, effect, bonus], i) => ({
  fruit, herb, fruitKey: 'fruit' + i, herbKey: 'herb' + i, meal: {name, effect, ...bonus}
}))

export const plants = Object.fromEntries(flora.flatMap(f => [[f.fruitKey, f.fruit], [f.herbKey, f.herb]]))
export const fruitMeals = Object.fromEntries(flora.map(f => [f.fruitKey, f.meal]))

// A plant picked at night returns at the next dawn, even in an archived region.
const dawn = 7 * 60, dayLength = 24 * 60

// Count days from sunrise so midnight does not refresh the same crop twice.
export const harvestDay = time => Math.floor((time - dawn) / dayLength)

// Return the next sunrise in absolute game minutes.
export const nextDawn = time => (harvestDay(time) + 1) * dayLength + dawn

// Hide a harvested patch until the next dawn.
export const picked = (node, time) => node.harvest === harvestDay(time)

// Each alchemist has one specialty. The traveler's meal bonus is independent of the drink.
const specialties = [
  ['Briar elixir', 'Heal 4 HP per second', '#73e454', {heal: 4}],
  ['Oasis elixir', '+40% speed and no hunger loss', '#ffbc3d', {speed: 1.4, fed: true}],
  ['Glacier elixir', 'Free sprint and triple stamina recovery', '#a8f4ff', {endurance: true}],
  ['Moon elixir', 'Light the night and gain 25 attack', '#9676ff', {lantern: true, power: 25}],
  ['Cinder elixir', '+40 attack', '#ff783d', {power: 40}],
  ['Fen elixir', 'Ignore terrain hazards and heal 3 HP per second', '#b6ff37', {hazards: true, heal: 3}],
  ['Flux elixir', 'Triple ability recharge and gain 20 attack', '#538fff', {recharge: 3, power: 20}],
  ['Starlight elixir', '+25 attack and 35% less damage taken', '#ff9acf', {power: 25, guard: 0.35}]
]

export const potions = {
  heart: {name: 'Heart tonic', effect: 'Restore 80 HP', ingredients: {berry: 3}, color: '#ff353d'},
  energy: {name: 'Wind tonic', effect: 'Refill stamina', ingredients: {berry: 2}, color: '#2ddaff'},
  shield: {name: 'Stone tonic', effect: 'Take 30% less damage for 45 seconds', ingredients: {berry: 5},
    color: '#ca7bff', duration: 45, guard: 0.3}
}

specialties.forEach(([name, effect, color, bonus], i) => {
  const {fruitKey, herbKey} = flora[i]
  potions['local' + i] = {
    name, effect, color, world: i, duration: 90, ingredients: {[fruitKey]: 2, [herbKey]: 2}, ...bonus
  }
})

// All eight costs must be met at once. Extra flowers stay in the backpack.
export const finalCost = 10
potions.eightfold = {
  name: 'Eightfold elixir', color: '#ffdf49', world: 7, duration: 180,
  effect: 'Fully restore both travelers, gain 65 attack, halve damage and heal 6 HP per second',
  ingredients: Object.fromEntries(flora.map(f => [f.herbKey, finalCost])),
  power: 65, guard: 0.5, heal: 6
}

// Old saves only stored the remaining seconds of the original stone tonic.
export const activeTonic = p => p.tonic > 0 ? potions[p.elixir || 'shield'] : null

// Some recipes belong to one region while others work at every alchemist.
export const availableHere = (s, recipe) => recipe.world == null || recipe.world === s.world

// Validate the alchemist and the full recipe before allowing a purchase.
export const canBrew = (s, recipe) => availableHere(s, recipe) &&
  Object.entries(recipe.ingredients).every(([key, count]) => (s.items[key] || 0) >= count)
