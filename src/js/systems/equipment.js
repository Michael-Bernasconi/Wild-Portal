// The existing four breastplates share the loadout with seven individually crafted pieces.
export const ranks = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic']
export const parts = {
  helm: ['Helmet', 'Max HP', 4],
  gloves: ['Gloves', 'Attack', 2],
  boots: ['Boots', 'Speed', 2, '%'],
  shield: ['Shield', 'Protection', 1, '%'],
  cape: ['Cloak', 'Sprint savings', 4, '%'],
  ring: ['Ring', 'Attack', 1],
  amulet: ['Amulet', 'Stamina recovery', 5, '%']
}

export const modes = {
  easy: {name: 'Easy', damage: 0.7, hunger: 0.7, attack: 1.2},
  normal: {name: 'Normal', damage: 1, hunger: 1, attack: 1},
  hard: {name: 'Hard', damage: 1.3, hunger: 1.3, attack: 0.85}
}

// Older saves inherit the original Normal balance.
export const difficulty = s => modes[s.difficulty] || modes.normal

// A completed set uses its weakest piece. Mixed rarities keep the lower bonus.
export function setRank(s) {
  return s.equipped ? Math.min(...Object.keys(parts).map(k => s.player.worn?.[k] || 0)) : 0
}

export const forgeCosts = [
  {wood: 3, stone: 2}, {copper: 2, wood: 3}, {iron: 2, copper: 2},
  {iron: 3, bloom: 1}, {bloom: 2, moonstone: 1}, {bloom: 3, moonstone: 2, iron: 3}
]

// Require every ingredient and reject missing recipes at maximum rank.
export const affordable = (s, cost) => !!cost && Object.entries(cost).every(([k, n]) => s.items[k] >= n)

// Only the highest crafted rank is stored. Taking a piece off never destroys it.
export function changePart(game, key, improve) {
  const s = game.s, p = s.player
  if (!Object.hasOwn(parts, key)) return false
  const rank = s.kit[key] || 0
  if (improve) {
    const cost = forgeCosts[rank]
    if (!affordable(s, cost)) return false
    for (const [k, n] of Object.entries(cost)) s.items[k] -= n
    s.kit[key] = rank + 1
    p.worn[key] = rank + 1
  } else {
    if (!rank) return false
    p.worn[key] = p.worn[key] ? 0 : rank
  }
  game.emit('sound', improve ? 'craft' : 'equip')
  return true
}
