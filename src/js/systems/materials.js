// The order follows the portals. Each workshop uses the pair found in its own world.
export const regional = [
  {wood: 'oakwood', stone: 'flint'},
  {wood: 'palmwood', stone: 'sandstone'},
  {wood: 'frostwood', stone: 'blueQuartz'},
  {wood: 'shadewood', stone: 'onyx'},
  {wood: 'emberwood', stone: 'obsidian'},
  {wood: 'bogwood', stone: 'glowstone'},
  {wood: 'synthwood', stone: 'titanium'},
  {wood: 'starwood', stone: 'astralite'}
]

export const materialNames = {
  oakwood: 'Oak heartwood', flint: 'Flint',
  palmwood: 'Palm wood', sandstone: 'Sandstone',
  frostwood: 'Frostwood', blueQuartz: 'Blue quartz',
  shadewood: 'Shadow wood', onyx: 'Onyx',
  emberwood: 'Emberwood', obsidian: 'Obsidian',
  bogwood: 'Bog wood', glowstone: 'Glowstone',
  synthwood: 'Synthetic wood', titanium: 'Titanium',
  starwood: 'Starwood', astralite: 'Astralite'
}

export const materialPrices = Object.fromEntries(regional.flatMap(({wood, stone}, i) =>
  [[wood, 2 + Math.floor(i / 2)], [stone, 3 + Math.floor(i / 2)]]))

// Renewable piles need the same tool as the corresponding tree or rock.
export function materialTool(world, skin) {
  const pair = regional[world]
  if (!pair) return
  if (skin === pair.wood) return 'axe'
  if (skin === pair.stone) return 'pick'
}

// Reinforcements replace weaker materials, independently of the three gold upgrades.
export function reinforcementCost(world, suit) {
  const {wood, stone} = regional[world]
  return {[wood]: suit ? 2 : 4, [stone]: suit ? 4 : 2}
}

// Treat items from older saves as unreinforced.
export const reinforcement = (s, key) => s.reinforcements?.[key] || 0

// Grant one extra resource for each pair of reinforcement ranks, starting at rank one.
export const yieldBonus = rank => Math.ceil(rank / 2)

// Convert armor reinforcement into a percentage of sprint stamina saved.
export const sprintSavings = rank => rank * 2
