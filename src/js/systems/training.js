// The same rank, effect values and prices drive the preview and the simulation.
export const trainingPrices = [10, 20, 30]

export const classSkills = {
  warrior: {name: 'Second Wind', effect: 'HP per sword swing that hits', step: 1},
  bruiser: {name: 'Shieldbreaker', effect: 'Hammer damage against shields', step: 15, unit: '%'},
  mage: {name: 'Arcane Reach', effect: 'Staff and wand range', step: 15},
  rogue: {name: 'Quickstep', effect: 'Dodge cooldown reduction', step: 60, unit: ' ms'}
}

// Companion IDs match the saved bonds, including Lyra and Elio at the end.
export const friendSkills = [
  {name: 'Fierce Bite', effect: 'Bite damage', step: 4},
  {name: 'Forager', effect: 'Extra berries per bush', step: 1},
  {name: 'Thick Hide', effect: 'Incoming damage reduction', step: 3, unit: '%'},
  {name: 'Moonlight', effect: 'Light and detection radius', step: 20},
  {name: 'Flame Burst', effect: 'Fireball damage', step: 5},
  {name: 'Venom', effect: 'Damage per poison pulse', step: 2},
  {name: 'Overcharge', effect: 'Plasma bolt damage', step: 3},
  {name: 'Starlight', effect: 'HP restored per second', step: 0.5},
  {name: 'Star Rune', effect: 'Magic bolt damage', step: 4},
  {name: 'Healing Spring', effect: 'Max HP healed per cast', step: 2, unit: '%'}
]

// Pre-training saves start at rank zero without changing their original abilities.
export function rank(owner) {
  const value = owner?.skillRank
  return Number.isInteger(value) && value >= 0 && value <= trainingPrices.length ? value : 0
}

// Scale the class specialty by the saved training rank.
export function classBonus(player) {
  return classSkills[player.classId].step * rank(player)
}

// A recovering friend still belongs to the party but cannot grant passive bonuses.
export function activeFriend(s) {
  if (s.stay && Math.hypot(s.stay.x - s.player.x, s.stay.y - s.player.y) > 156) return null
  return s.companion != null && s.bonds[s.companion]?.hp > 0 ? s.companion : null
}

// Personal rewards add one extra step of the friend's specialty even at max rank.
export function specialty(s, id) {
  const bond = s.bonds[id]
  return friendSkills[id].step * (rank(bond) + (bond?.personal?.done ? 1 : 0))
}

// Apply a specialty only while its owner is active and close enough to help.
export function friendBonus(s, id) {
  return activeFriend(s) === id ? specialty(s, id) : 0
}

// Health is stored on the bond, so switching friends cannot reset an injury.
export function friendMaxHP(s, id = s.companion) {
  return 60 + (s.player.level - 1) * 4 + rank(s.bonds[id]) * 8
}
