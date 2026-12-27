import {names, defense, maxHP} from './game.js'
import {icons, gearKey, drawPreview} from './art.js'
import {parts, ranks, setRank, forgeCosts, affordable, difficulty} from './equipment.js'
import {craftComparison, dishes, protection, weaponDamage} from './rewards.js'
import {profile} from './classes.js'
import {plants} from './harvest.js'
import {catches, offers, salePrices, nearWater, rods, hiveCost, fertilizerCost} from './survival.js'

// Keep the grid captions accessible on touchscreens as well as on hover.
const icon = k => '<img alt="" src="' + icons[k] + '">'
const title = k => plants[k] || names[k] || parts[k]?.[0]
const button = (action, text, enabled = true) => '<button class="action" data-action="' +
  action + '"' + (enabled ? '' : ' disabled') + '>' + text + '</button>'
export const prices = (s,cost) => '<div class="house-cost">' + Object.entries(cost).map(([k,n]) =>
  '<span class="' + (s.items[k] >= n ? 'ready' : '') + '">' + icon(k) + '<small>' + title(k) +
  '</small><b>' + (s.items[k] || 0) + '/' + n + '</b></span>').join('') + '</div>'

// Eight slots frame the avatar. The breastplate remains interchangeable with existing armor.
export function loadout(s) {
  const p = s.player, role = profile(p), held = role.slots[s.slot]
  const slot = k => {
    const chest = k === 'body', item = chest ? s.equipped || 'armor' : k
    const rank = chest ? Object.keys(defense).indexOf(s.equipped) + 1 : p.worn[k]
    const subtitle = chest ? names[s.equipped] : ranks[rank - 1]
    return '<button class="action gear-cell tier' + (rank || 0) + '" data-action="part-' + k + '">' +
      icon(gearKey(s,item)) + '<span>' + (chest ? 'Chest armor' : title(k)) +
      '<small>' + (subtitle || 'Empty') + '</small></span></button>'
  }
  const rank = setRank(s)
  return '<div class="outfit"><div>' + ['helm','body','gloves','boots'].map(slot).join('') +
    '</div><div class="doll"><strong>' + role.name + ' • ' + difficulty(s).name +
    '</strong><canvas id="doll" width="256" height="208"></canvas>' +
    '<div>' + icon('heart') + maxHP(p) + ' ' + icon(held) + weaponDamage(s,held) +
    ' ' + icon('shield') + protection(s,s.equipped) + '%</div></div><div>' +
    ['shield','cape','ring','amulet'].map(slot).join('') + '</div></div>' +
    '<div class="set-bonus">' + (rank ? ranks[rank-1] + ' • Attack • +' + rank * 2 :
      'Equip all eight pieces for a set bonus.') + '</div>'
}

// Resources never occupy gear slots. Hide uncollected entries to keep the grid compact.
export function materialGrid(s) {
  const stacks = [...Object.keys(salePrices), 'rod','crystal']
    .filter(k => s.items[k]).map(k => [k,title(k),s.items[k]])
  for (const [k,dish] of Object.entries(dishes)) {
    if (s.ingredients[k]) stacks.push([k === 'mushroom' ? 'mushroomDish' : k,dish.ingredient,s.ingredients[k]])
  }
  if (!stacks.length) return ''
  return '<h3>Materials</h3><div class="stock-grid">' + stacks.map(([key,name,n]) =>
    '<div>' + icon(key) + '<b>' + (key === 'rod' ? 'Lv. ' : '×') + n +
    '</b><small>' + name + '</small></div>').join('') + '</div>'
}

// A signed difference keeps weaker replacements visible before spending materials.
export function comparisonLabel(s, key) {
  return craftComparison(s, key).map(([label, before, after]) => {
    const unit = label === 'Protection' ? '%' : ''
    const delta = after - before
    const signed = (delta > 0 ? '+' : '') + delta
    const tone = delta > 0 ? 'gain' : delta < 0 ? 'loss' : ''
    return '<small class="comparison ' + tone + '"><span>' + label + '</span> ' +
      before + unit + ' → ' + after + unit + ' (' + signed + ')</small>'
  }).join('')
}

// Compare owned and next ranks without altering the equipped copy.
export function partPanel(s,k) {
  if (k === 'body') {
    return '<aside id="preview"><canvas width="192" height="156"></canvas><strong></strong><small></small>' +
      '<div class="finishes"></div></aside>' + Object.keys(defense).filter(key => s.items[key]).map(key =>
      button('wear-' + key, icon(gearKey(s,key)) + names[key] + ' • ' +
        protection(s,s.equipped) + '% → ' + protection(s,key) + '%', s.equipped !== key)
    ).join('') + (s.equipped ? button('remove-armor', 'Unequip') : '') +
      button('craft','Crafting') + button('pack','Backpack')
  }
  const [,stat,amount,unit = ''] = parts[k], rank = s.kit[k] || 0, worn = s.player.worn[k] || 0
  const cost = forgeCosts[rank]
  const value = n => '+' + amount * n + unit
  const sample = n => '<div class="tier' + n + '">' +
    icon(gearKey({player:{worn:{[k]:n}}},k)) + '<strong>' + (ranks[n-1] || 'Empty') +
    '</strong><small>' + stat + ' • ' + value(n) + '</small></div>'
  return '<div class="piece-compare">' + sample(worn) +
    '<canvas id="sample" width="192" height="156"></canvas>' + sample(Math.min(rank + 1,ranks.length)) +
    '</div>' + (rank ? button('toggle-' + k,(worn ? 'Unequip' : 'Equip') + ' • ' + ranks[rank-1] +
      ' • ' + value(rank)) : '') +
    (cost ? comparisonLabel(s,k) + prices(s,cost) + button('improve-' + k,(rank ? 'Upgrade' : 'Craft') +
      ' • ' + ranks[rank],affordable(s,cost)) : '') + button('pack','Backpack')
}

export function previewOutfit(s, key) {
  const canvas = document.getElementById('sample') || document.getElementById('doll')
  if (!canvas) return
  const worn = {...s.player.worn}
  if (parts[key]) worn[key] = Math.min((s.kit[key] || 0) + 1, ranks.length)
  drawPreview(canvas,{...s,player:{...s.player,worn}},s.equipped,s.slot)
}

// Allow only stackable goods in trading and storage lists.
export function goodsPanel(s, chest) {
  const list = (stock,action,label) => Object.keys(salePrices).filter(k => stock[k]).map(k =>
    button(action + '-' + k, icon(k) + title(k) + ' ×' + stock[k] +
      '<b>' + label + (chest ? '' : ' • +' + salePrices[k] + icon('gold')) + '</b>')).join('')
  if (chest) return '<div class="trade"><h3>Storage chest</h3>' +
    (list(s.storage,'take','Take all') || '<p>Empty</p>') + '<h3>Backpack</h3>' +
    list(s.items,'store','Store all') + button('room','Back') + '</div>'
  return '<div class="trade">' + icon('gold') + ' Gold • ' + s.coins +
    '<h3>Daily offers</h3>' + offers(s).map(({key,price}) =>
      button('buy-' + key,icon(key) + title(key) + '<b>Buy • ' + price + icon('gold') + '</b>',
        s.coins >= price)).join('') +
    '<h3>Sell</h3>' + list(s.items,'sell','Sell') + button('resume','Back') + '</div>'
}

export function hivePanel(s) {
  if (s.hive) return button('tend-honey', icon('comb') + 'Wild honey ×2 • ' +
    (s.time >= s.hive ? 'Harvest' : 'Growing until dawn'),s.time >= s.hive)
  return '<h3>Beehive</h3>' + prices(s,hiveCost) +
    button('make-hive',icon('hive') + 'Build a hive for two honey per dawn.',affordable(s,hiveCost))
}

// Rod levels increase yield, while bait and stamina limit repeated casts.
export function fishingPanel(s) {
  const level = s.items.rod || 0, rod = rods[level], k = 'fish' + s.world
  return '<div class="line"><span>' + icon('berry') + (s.items.berry || 0) + '</span><span>' +
    icon('energy') + Math.floor(s.player.energy) + '</span></div>' +
    '<p>Fish at a riverbank or a sky island edge. Each cast costs one berry and 8 stamina.</p>' +
    (catches[k] && level ? button('cast-line',icon(k) + catches[k] + ' ×' + level + ' • Cast',
      level && nearWater(s) && s.items.berry && s.player.energy >= 8) : '') +
    (rod ? prices(s,rod) + button('make-rod', icon('rod') + (level ? 'Upgrade' : 'Craft') +
      ' • Fishing rod • Level ' + (level+1),affordable(s,rod)) : '') + button('resume','Back')
}

export function survivalPanel(s) {
  return button('fishing',icon('rod') + 'Fishing') +
    '<p>The merchant buys surplus goods at the gold marker. Upgrade your axe and pickaxe at the weaponsmith for extra resources.</p>' +
    '<p>Storm blooms appear during weather events. Hunt a rare beast at a ruin after 20:00 for a moonstone.</p>' +
    ['cap','toadstool'].filter(k => s.items[k]).map(k => button('taste-' + k, icon(k) +
      title(k) + ' ×' + s.items[k] + ' • ' + (k === 'cap' ? 'Eat • +15 HP' : 'Eat • −15 HP'))).join('') +
    '<h3>Fertilizer</h3>' + prices(s,fertilizerCost) + button('make-compost',icon('compost') +
      'Craft',affordable(s,fertilizerCost)) + button('pack','Backpack')
}
