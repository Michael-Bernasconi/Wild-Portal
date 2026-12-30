// Both travelers can use every class. Only the class ID belongs in the save.
export const classes = {
  warrior: {
    name: 'Warrior', weapon: 'sword', health: 100, stamina: 100, speed: 1, dodge: 20,
    style: 'Balanced melee attacks and standard movement.'
  },
  bruiser: {
    name: 'Bruiser', weapon: 'hammer', health: 125, stamina: 90, speed: 0.9, dodge: 20,
    style: 'Wide, heavy swings. Move 10% slower.'
  },
  mage: {
    name: 'Mage', weapon: 'staff', health: 80, stamina: 120, speed: 1, dodge: 20,
    style: 'Cast early spells. Wands fire faster and cost less stamina.'
  },
  rogue: {
    name: 'Rogue', weapon: 'dagger', health: 90, stamina: 110, speed: 1.12, dodge: 16,
    style: 'Move 12% faster and spend 20% less stamina dodging.'
  }
}

// Slot four always holds the class weapon. The wand remains a separate unlock.
for (const role of Object.values(classes)) {
  role.slots = ['fist', 'axe', 'pick', role.weapon, 'berry', 'fire', 'tent', 'torch', 'wand']
}

// Recover the original Warrior profile for saves created before classes.
export function profile(player) {
  return Object.hasOwn(classes, player.classId) ? classes[player.classId] : classes.warrior
}

// Balance faster and slower weapons against the sword's attack rate. Scaling
// bonuses as well as base damage keeps late-game gear from favoring fast hits.
export const signatures = {
  sword:  {damage: 34, cost: 6, delay: 0.32, reach: 39, scaling: 1},
  hammer: {damage: 52, cost: 10, delay: 0.5, reach: 46, scaling: 1.5},
  staff:  {damage: 31, cost: 6, delay: 0.42, reach: 160, scaling: 1},
  dagger: {damage: 24, cost: 4, delay: 0.23, reach: 32, scaling: 0.72}
}

// Class restrictions apply only to signature weapons.
export function canCraftWeapon(player, key) {
  return !Object.hasOwn(signatures, key) || profile(player).weapon === key
}
