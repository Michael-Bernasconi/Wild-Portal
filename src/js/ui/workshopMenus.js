import {btn, img, offer, row} from './markup.js'
import {prices} from './fieldMenus.js'
import {defense, names} from '../core/game.js'
import {worlds, realm} from '../world/realms.js'
import {affordable} from '../systems/equipment.js'
import {reinforcement, reinforcementCost, sprintSavings, yieldBonus} from '../systems/materials.js'
import {
  abilities, abilityCooldown, fitted, fittings, forgeCount, protection, relics, upgradePrices, weaponDamage, weapons
} from '../systems/rewards.js'

// Gold and material ranks stay separate when the player switches gear.
export function gearLabel(s, k) {
  const rank = reinforcement(s, k)
  return img(k, s) + names[k] + (s.upgrades[k] ? ' +' + s.upgrades[k] : '') +
    (rank ? ' • Reinforcement ' + rank + '/' + worlds.length : '')
}

// The same pair pays for one item. Preview the actual class and difficulty bonuses.
function reinforcementMenu(s, gear, arms) {
  const cost = reinforcementCost(s.world, !arms), rank = s.world + 1
  const stat = arms ? weaponDamage : protection
  let body = '<h3>Regional reinforcement • Level ' + rank + '</h3>' +
    '<p>Use local materials for one permanent upgrade. No gold required.</p>' +
    '<p>Wood piles and mineral deposits return at dawn. Bring an axe and a pickaxe.</p>' + prices(s, cost)
  for (const k of gear) {
    const current = reinforcement(s, k), target = Math.max(current, rank)
    // Only preview a change when the local material improves this item.
    const compare = fn => fn(current) + (target > current ? ' → ' + fn(target) : '')
    let detail = compare(n => stat(s, k, undefined, n)) + (arms ? ' damage' : '% protection')
    if (!arms) detail += '<br>Sprint savings • ' + compare(sprintSavings) + '%'
    if (k === 'axe' || k === 'pick') detail += '<br>Extra yield • ' + compare(n => '+' + yieldBonus(n))
    body += offer(s, 'reinforce-' + k, k, names[k] + ' • Level ' + current, detail,
      current >= rank ? 'Reinforced' : 'Reinforce', current < rank && affordable(s, cost))
  }
  return body
}

// Preview the real damage or protection change before spending gold.
export function workshopMenu(s, id) {
  const arms = id === 'weaponsmith'
  const gear = Object.keys(arms ? weapons : defense).filter(k => s.items[k])
  const local = fittings[s.world], kind = arms ? 'edge' : 'ward'
  const owned = fitted(s, kind)
  const detail = arms ? '+' + local.power + ' damage with all weapons' : local.effect
  let body = row(img('gold') + ' Gold', s.coins) +
    '<h3>' + realm(s.world).name + ' exclusive</h3>' +
    offer(s, 'fit-' + kind, 'relic' + s.world, local[kind], detail + ' in this world.',
      owned ? 'Active' : local.cost + ' gold', !owned && s.coins >= local.cost) +
    '<h3>Gear upgrades</h3><p>Defeat guardians to earn gold. Gear upgrades work in every world.</p>'
  if (!gear.length) body += '<p>Craft ' + (arms ? 'a weapon' : 'armor') + ' to unlock upgrades here.</p>'
  for (const k of gear) {
    const level = s.upgrades[k] || 0, cost = upgradePrices[level]
    const value = arms ? weaponDamage(s, k) : protection(s, k)
    const unit = arms ? ' damage' : '% protection'
    const next = cost ? ' → ' + (arms ? weaponDamage(s, k, level + 1) : protection(s, k, level + 1)) : ''
    body += offer(s, 'upgrade-' + k, k, names[k] + ' +' + level, value + next + unit,
      cost ? cost + ' gold' : 'Max', cost != null && cost <= s.coins)
  }
  if (!arms && s.items.astralMail && !s.crowned) {
    body += offer(s, 'crown', 'relic7', 'Crown Astral Mail', 'Requires the Astral Crown from the last guardian',
      '+5% defense', s.relics.includes(forgeCount))
  }
  if (gear.length) body += reinforcementMenu(s, gear, arms)
  return body + btn('resume', 'Leave shop')
}

// Show the seven forging materials separately from the eighth guardian's crown.
export function relicMenu(s) {
  return '<p>Forge Astral Mail in Crafting with the first seven relics. Bring the Astral Crown to any armorer to strengthen it.</p>' +
    relics.map((name, i) => row(img('relic' + i) + ' ' + name, s.relics.includes(i) ?
      ((i === forgeCount ? s.crowned : s.items.astralMail) ? 'Forged' : 'Collected') :
      worlds[i].name)).join('') + btn('craft', 'Crafting', true) + btn('pack', 'Backpack')
}

// List powers in campaign order and keep the unlock condition visible for each one.
export function abilityMenu(s) {
  return '<p>Equip one ability. Press F, hold LT and click RS, or tap its icon to cast. All powers share a ' +
    abilityCooldown + '-second cooldown.</p>' + abilities.map((skill, i) => {
      const owned = s.relics.includes(i), selected = s.ability === i
      return offer(s, 'power-' + i, 'relic' + i, skill.name,
        skill.effect + (owned ? '' : ' • Defeat ' + worlds[i].guardian),
        selected ? 'Equipped' : owned ? 'Equip' : 'Locked', owned && !selected)
    }).join('') + btn('pack', 'Backpack')
}
