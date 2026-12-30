import {firstTip, tips, pinnedTask} from './guidance.js'
import {errands, villagers} from './errands.js'
import {Game, newGame, maxHP, day, timeString, quest, recipes, names, defense, wandUnlocked} from './game.js'
import {
  abilities, abilityCooldown, fitted, fittings, weapons, dishes, meals, mealBonus, relics, forgeCount, forgeProgress, upgradePrices, protection, weaponDamage, projectedGear
} from './rewards.js'
import {worlds, realm} from './realms.js'
import {classes, profile, canCraftWeapon} from './classes.js'
import {classSkills, friendSkills, friendMaxHP, specialty, rank, trainingPrices} from './training.js'
import {personalQuests, campTalk} from './bonds.js'
import {prologue, keepers, voices, homecoming, restored} from './story.js'
import {companions, progress, homeWorld, localFriends} from './companions.js'
import {guardCount} from './guardian.js'
import {forecast, weatherEffects} from './weather.js'
import {
  houseNames, houseArt, houseLevel, extensions, balance, canExpand, expandHouse, plantCrop, collectCrop, cropYield
} from './cottage.js'
import {activeTonic, canBrew, flora, finalCost, plants} from './harvest.js'
import {mounts, services, potions, towns} from './towns.js'
import {villageFor, businessesFor, outpostFor, shrinesFor, clamp} from './world.js'
import {loadArt, paint, drawMap, drawPreview, icons, gearKey} from './art.js'
import {Controller} from './gamepad.js'
import {SaveSlots, summary} from './saves.js'
import {t, localize, setLanguage, language} from './i18n.js'
import {modes, parts, difficulty, affordable} from './equipment.js'
import {reinforcement, reinforcementCost, yieldBonus, sprintSavings} from './materials.js'
import {fishMeals, catches, transfer, tend, makeSupply, catchFish} from './survival.js'
import {
  loadout, materialGrid, partPanel, comparisonLabel, previewOutfit, goodsPanel, fishingPanel, survivalPanel, hivePanel, prices
} from './fieldMenus.js'
import {roomPanel, enterRoom, walkRoom, interior, startRoom, leaveRoom, isShop, loadRooms, approach, nextGuests} from './room.js'
import {GameAudio} from './audio.js'

// Look up the fixed interface elements defined in index.html.
const $ = id => document.getElementById(id)
const world = $('world'), g = world.getContext('2d', {alpha: false})
const attackIcon = $('touch').querySelector('[data-action="attack"] img')
const saves = new SaveSlots()
const titleMenus = ['newSlots', 'loadSlots', 'hero', 'class', 'difficulty', 'confirm', 'invalid']
const selectionMenus = [...titleMenus, 'training', 'companions', 'friend', 'personal', 'fireside', 'guests',
  'keeper', 'journal', 'memory', 'voice', 'opening', 'alchemist', 'inn', 'stable', 'neighbor', 'villager', 'fire', 'harvest', 'cottage', 'garden',
  'line', 'part', 'survival', 'fishing', 'merchant', 'storage', 'hearth']
let pendingMode = 'normal'
let activeSlot = null, pendingSlot = null, pendingAvatar = null, pendingClass = null
let lastSaveOK = true

// Reuse the loaded sprites when building inventory and hotbar markup.
const img = k => '<img alt="" src="' + icons[gearKey(game?.s, k)] + '">'
const keys = new Set()
const controller = new Controller()
const audio = new GameAudio()
let pad = {x: 0, y: 0}
let usingPad = false

let game, dialog = '', camera, now = 0, last = 0, fx = [], saveAt = 0, nextMap = 0, toastTime = 0
let stickX = 0, stickY = 0
let atTitle = true
let storyFrame = 0

const returnQuestion = 'The road is open again. What do you hear now?'
const bellQuestion = 'What did you hear when the star fell?'
const lastGate = worlds.length - 1

// Previewing another adventure never redirects the current game's autosave.
function save() {
  if (atTitle || activeSlot == null) return false
  lastSaveOK = saves.write(activeSlot, {
    state: game.s, sound: audio.enabled, levels: audio.levels,
    intro: dialog === 'story' ? storyFrame : null,
    ending: dialog === 'ending' ? storyFrame : null
  })
  if (!lastSaveOK) toast('Storage unavailable • Progress is temporary')
  return lastSaveOK
}

// Show local dates for new saves. Older versions did not record timestamps.
function slotCard(record, i, fresh, preferred) {
  const disabled = !fresh && !record?.state
  const head = '<button class="action save-card' + (i === preferred ? ' primary' : '') +
    '" data-action="slot-' + i + '"' + (disabled ? ' disabled' : '') + '>' +
    '<span class="slot-number">0' + (i + 1) + '</span>'
  if (!record?.state) {
    return head + img(record ? 'settings' : 'tent') + '<span>' +
      (record ? 'Unreadable save' : 'Empty slot') + '</span></button>'
  }
  const s = record.state, world = s.world ?? 0
  const timestamp = new Date(record.savedAt)
  const date = Number.isFinite(record.savedAt) && Number.isFinite(timestamp.getTime()) ?
    new Intl.DateTimeFormat(language, {dateStyle: 'medium', timeStyle: 'short'}).format(timestamp) :
    'Date unknown'
  const {percent, bosses, friends} = summary(s)
  const avatar = s.player.avatar === 'girl' ? 'girl' : 'boy'
  const guardians = bosses.map(i => t(worlds[i].guardian)).join(', ')
  const allies = friends.map(i => companions[i].name).join(', ')
  return head + img(world === -1 ? 'cave' : 'portal' + world) +
    '<span class="save-details"><strong>' + realm(world).name + ' • ' + difficulty(s).name + '</strong>' +
    '<small>' + date + '</small><small>' + img(avatar + '-portrait') +
    (avatar === 'girl' ? 'Girl' : 'Boy') + ' • ' + profile(s.player).name + ' • Level ' + Number(s.player.level) + ' • Day ' + day(s) +
    '</small><span class="save-counts"><span title="' + guardians + '">' + img('boss') + 'Bosses defeated <b>' +
    bosses.length + '/8</b></span><span title="' + allies + '">' + img('friend0') +
    'Companions unlocked <b>' + friends.length +
    '/' + companions.length + '</b></span></span><span class="story-progress"><span>Story</span>' +
    '<progress max="100" value="' + percent + '"></progress>' + percent + '%</span>' +
    (saves.temporary.has(i) ? '<small>Temporary save</small>' : '') + '</span></button>'
}

// Continue suggests the latest playable save. New Game prefers an empty slot.
function slotMenu(fresh) {
  const records = saves.list()
  const latest = records.reduce((best, r, i) => r?.state &&
    (best < 0 || (r.savedAt || 0) > (records[best].savedAt || 0)) ? i : best, -1)
  const preferred = fresh ? records.findIndex(r => !r) : latest
  return records.map((r, i) => slotCard(r, i, fresh, preferred)).join('') +
    (!fresh && latest < 0 ? btn('new', 'New Game', true) : '') +
    btn('resume', 'Back', preferred < 0 && fresh)
}

// Continue loads the saved traveler. A new traveler needs confirmation before replacing a save.
function openSlot(index, classId = null) {
  if (!atTitle || !Number.isInteger(index) || index < 0 || index > 2) return
  const record = saves.read(index)
  const fresh = classId !== null
  if (fresh && record && dialog !== 'confirm') {
    pendingClass = classId
    return show('confirm')
  }
  if (!fresh && !record?.state) return
  try {
    game = new Game(fresh ? newGame(undefined, -1, pendingAvatar, classId, pendingMode) : record.state, emit)
  } catch {
    return show('invalid')
  }
  if (!fresh) audio.restore(record.sound, record.levels)
  activeSlot = index
  pendingSlot = null
  pendingAvatar = null
  pendingClass = null
  const intro = fresh ? 0 : record.intro
  const ending = fresh ? null : record.ending
  if (Number.isInteger(ending) && homecoming[ending] && restored(game.s, lastGate))
    enterWorld(ending, 'ending')
  else enterWorld(Number.isInteger(intro) && prologue[intro] ? intro : null)
}

// Relabel static controls from their English originals whenever the language changes.
function applyLanguage(code) {
  setLanguage(code)
  document.documentElement.lang = language
  for (const button of $('languages').children)
    button.setAttribute('aria-pressed', button.lang === language)
  localize($('titleMenu'), true)
  localize($('hud'), true)
  localize(world, true)
  previousQuest = ''
  $('prompt').dataset.label = ''
  $('ability').dataset.index = ''
  for (const hint of document.querySelectorAll('[data-pad]')) {
    hint.dataset.keyboard ??= hint.textContent
    hint.textContent = usingPad ? hint.dataset.pad : t(hint.dataset.keyboard)
  }
}

// Unlock audio from real input even when the player usually uses a controller.
for (const event of ['pointerdown', 'pointerup', 'keydown']) {
  addEventListener(event, () => audio.unlock(), true)
}

// Use game time so messages stay visible while a menu is open.
function toast(text) {
  $('message').textContent = t(text)
  $('message').hidden = false
  toastTime = now + 2.25
}

// Turn game events into sounds, particles, messages and dialogs.
function emit(type, data, extra) {
  if (type === 'save') return save()
  if (type === 'sound') return audio.play(data)
  if (type === 'panel' && isShop(data)) {
    startRoom(game.s, data)
    return show('room')
  }
  if (type === 'panel') return show(data, extra)

  // A world change clears local effects and saves the new location without replaying the story.
  if (type === 'travel') {
    enterWorld()
    const region = realm(game.s.world)
    // Give the first conversation a signpost without adding a required quest.
    if (game.s.world === 0 && !game.s.stage && !game.s.tales?.includes('keeper0'))
      return toast(region.name + ' • Talk to ' + keepers[0].name + ' near the weaponsmith')
    toast(game.s.world === 2 && !game.s.items.wand ? region.name + ' • Magic wand available in Crafting' : region.name)
    return
  }

  if (type === 'win') {
    if (game.s.world === lastGate) {
      storyFrame = 0
      show('ending')
    } else {
      audio.play('win')
      show('complete')
    }
    save()
    return
  }

  if (type === 'heal') {
    fx.push({text: extra, x: data.x, y: data.y - 36, vy: -22, vx: 0, color: '#78ffc8', life: 1})
    return
  }

  if (type === 'message') toast(data)

  if (type === 'level') {
    audio.play('level')
    toast(
      'Level ' + data +
      (data === 2 ? ' • Longer dodge protection' : ' • Health and damage increased'))
  }

  // Show rewards over the fallen guardian, including the first house.
  if (type === 'reward') {
    if (extra === 0) fx.push({icon: 'cottage3', x: data.x, y: data.y - 54, vx: 0, vy: -22, life: 2})
    for (const dir of [-1, 1]) {
      fx.push({icon: dir < 0 ? 'relic' + extra : 'gold', x: data.x + dir * 12,
        y: data.y - 22, vx: dir * 8, vy: -32, life: 1.6})
    }
  }

  if (type === 'burst') {
    audio.play(['copper', 'iron'].includes(extra) ? 'stone' : extra)
    for (let i = 0; i < 14; i++)
      fx.push({
        x: data.x,
        y: data.y - 8,
        vx: Math.random() * 65 - 32,
        vy: -Math.random() * 63,
        life: 0.32,
        color: ({wood: '#ffe58d', stone: '#dadbec', crystal: '#8effff', berry: '#ff3554',
          copper: '#ff9d59', iron: '#bcccee', chest: '#ffd453'})[extra]
      })
  }

  // Shield numbers rise above health damage when one strike hits both bars.
  if (type === 'block') {
    audio.play(data.shield ? 'shield' : 'shatter')
    fx.push({text: t(extra), x: data.x, y: data.y - 62, vy: -24, vx: 0, color: '#91ffff', life: 0.95})
  }

  if (['loot', 'hurt', 'damage'].includes(type)) {
    const good = type === 'loot'

    // Eating berries and collecting resources share the same floating text effect.
    if (good) audio.play(data === game.s.player ? 'eat' : 'pickup')
    else audio.play(type === 'hurt' ? 'hit' : 'damage')

    fx.push({
      text: t(extra),
      x: data.x,
      y: data.y - 40,
      vy: -21,
      vx: 0,
      color: good ? '#ffe786' : '#ff8686',
      life: 1.1
    })
  }
}

// Scale the canvas and interface independently to fit the viewport.
function resize() {
  const portrait = innerWidth < innerHeight
  const scale =
    clamp(Math.min(innerWidth / (portrait ? 610 : 1040), innerHeight / 620), 0.48, 1.15)
  document.documentElement.style.setProperty('--scale', Math.min(1, scale))
  // Keep the HUD independent of the closer camera and render two pixels per world unit.
  const zoom = portrait ? innerWidth / 330 : Math.min(innerWidth / 540, innerHeight / 304)
  world.width = 2 * Math.round(innerWidth / zoom)
  world.height = 2 * Math.round(innerHeight / zoom)
}

// Build the meters and attach quick slot hints once the sprite sheets are ready.
function setup() {
  document.querySelectorAll('[data-icon]').forEach(i => i.src = icons[i.dataset.icon])
  $('meters').innerHTML =
    ['heart', 'food', 'energy']
      .map(
        (k, i) => '<div class="meter" title="' + ['Health', 'Hunger', 'Stamina'][i] + '">' +
          img(k) + '<div class="bar" style="--color:' + ['#ed4552', '#ffa53a', '#3faff4'][i] +
          '"><div id="bar' + i + '"></div><span id="num' + i + '"></span></div></div>')
      .join('')

  // Show item names and crafting hints only on devices with hover.
  $('hotbar').onpointerover = e => {
    const slot = e.target.closest('.slot')
    if (!slot || e.pointerType === 'touch') return
    const k = game.slots[slot.dataset.slot]
    $('tip').textContent = t(names[k] + (recipes[k] && !game.s.items[k] ? ' • Craft' : ''))
    $('tip').hidden = false
  }
  $('hotbar').onpointerleave = () => $('tip').hidden = true
}

const touchInput = matchMedia('(pointer:coarse)')
let previousQuest = ''

// Tips never pause movement. The keyboard and Xbox shortcuts change with the input device.
function showFirstTip(s) {
  const panel = $('firstTip')
  const step = firstTip(s)
  if (panel.hidden !== !step) panel.hidden = !step
  if (!step) return
  const key = step === 'ruins' ? (usingPad ? 'View' : 'M') :
    step === 'pick' || step === 'summon' ? (usingPad ? '↑' : 'C') : (usingPad ? 'A' : 'E')
  const touch = !usingPad && touchInput.matches
  const stamp = step + language + key + touch
  if (panel.dataset.stamp === stamp) return
  panel.dataset.stamp = stamp
  panel.querySelector('kbd').textContent = key
  panel.querySelector('kbd').hidden = touch && !['torch', 'gather'].includes(step)
  panel.querySelector('span').textContent = t(touch && step === 'gather' ? tips.tap : tips[step])
}

// Keep one request visible across portals. Only point to targets in the current world.
function pinnedObjective(s, task) {
  if (!task) return ''
  const {id, friend, ready, search, remaining, direction} = task
  const title = ready ? (task.personal && s.companion === id ? 'Open Companions' : 'Return to ' + friend.name) : friend.name
  const destination = task.world !== s.world ? worlds[task.world].name : ''
  const detail = ready ? '' : search ? fieldTask(id, remaining) :
    names[friend.item] + ' • ' + (task.goal - task.count) + ' left'
  return '<button class="pinned" data-action="companions">' + img('friend' + id) +
    '<span><strong>' + title + '</strong><small>' + [detail, destination].filter(Boolean).join(' • ') +
    '</small></span><b>' + direction + '</b></button>'
}

// Refresh player stats and prompts each frame, with less frequent map updates.
function hud() {
  const s = game.s, p = s.player
  // Avoid replacing unchanged text on every frame.
  const label = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value
  }

  // An empty party leaves no gap in the HUD. A downed ally shows the return timer.
  const ally = $('ally')
  ally.hidden = s.companion == null
  if (!ally.hidden) {
    const id = s.companion, bond = s.bonds[id], max = friendMaxHP(s)
    ally.classList.toggle('waiting', !!s.stay)
    if (ally.dataset.id !== String(id)) {
      ally.dataset.id = id
      ally.querySelector('img').src = icons['friend' + id]
      label('allyName', companions[id].name)
    }
    ally.classList.toggle('low', bond.hp <= max / 4)
    $('allyFill').style.width = Math.round(bond.hp * 100 / max) + '%'
    label('allyHP', bond.hp ? bond.hp + ' / ' + max : '0 / ' + max + ' · ' + Math.ceil(bond.revive) + 's')
  }

  // Only game time counts toward meal and elixir durations.
  $('wallet').hidden = !s.relics.length
  $('buff').hidden = !p.meal
  $('tonic').hidden = !p.tonic
  if (p.tonic) {
    const bottle = $('tonic').querySelector('img')
    const icon = 'tonic-' + (p.elixir || 'shield')
    if (bottle.dataset.icon !== icon) {
      bottle.src = icons[icon]
      bottle.dataset.icon = icon
    }
    label('tonicTime', t(activeTonic(p).name) + ' ' + Math.ceil(p.tonic) + 's')
  }
  $('bonuses').hidden = !p.meal && !p.tonic && !s.relics.length
  label('coins', String(s.coins))
  if (p.meal) {
    const seconds = Math.ceil(p.meal.left)
    const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    label('mealTime', t(mealBonus(p).name) + ' ' + time)
  }

  // Keep the selected relic visible and count down only while the game runs.
  const power = $('ability')
  power.hidden = s.ability == null
  if (!power.hidden) {
    if (power.dataset.index !== String(s.ability)) {
      power.dataset.index = s.ability
      power.querySelector('img').src = icons['relic' + s.ability]
      power.title = t(abilities[s.ability].name + ' • ' + abilities[s.ability].effect)
      power.setAttribute('aria-label', power.title)
    }
    label('cooldown', s.recovery ? Math.ceil(s.recovery) + 's' : '')
  }

  label('region', t(realm(s.world).name))
  label('level', t('Lv.') + ' ' + p.level)
  label('time', timeString(s))
  const sky = forecast(s)
  $('weather').hidden = !sky
  if (sky) label('weather', t(sky.name))
  label('day', t('Day') + ' ' + day(s))
  $('clock').firstChild.style.filter =
    s.world === 3 || s.time % 1440 > 1140 || s.time % 1440 < 360 ? 'hue-rotate(175deg)' : ''

  ;[p.hp, p.food, p.energy].forEach((value, i) => {
    const max = i === 0 ? maxHP(p) : i === 2 ? profile(p).stamina : 100
    label('num' + i, Math.ceil(value) + ' / ' + max)
    $('bar' + i).style.width = Math.round(value / max * 100) + '%'
  })

  // Rebuild the quest panel only when its objectives or counters change.
  const [title, ...rows] = quest(s, usingPad)
  showFirstTip(s)
  const pin = pinnedTask(s, game.party.actors)
  // Compare small values only. Portrait data URLs are built into the panel on changes.
  const stamp = pin ? [pin.id, pin.world, s.world, pin.search, pin.count, pin.remaining, pin.direction].join() : ''
  const str = title + rows.join() + stamp
  if (str !== previousQuest) {
    previousQuest = str
    $('quest').innerHTML = '<h2>' + title + '</h2>' +
      rows
        .map(
          ([text, count, done]) => '<div class="task ' + (done ? 'done' : '') + '">' +
            (text.startsWith('Gather') ? img(text.split(' ')[1]) : '') + text + '<b>' +
            (count || '') + '</b></div>')
        .join('') + pinnedObjective(s, pin)
    localize($('quest'))
  }

  Array.from($('hotbar').children).forEach((el, i) => {
    const k = game.slots[i]
    if (k === 'wand') el.hidden = !wandUnlocked(s)
    el.classList.toggle('selected', s.slot === i)
    el.querySelector('i').hidden = !recipes[k] || !!s.items[k]
    const b = el.querySelector('b')
    if (i === 4 && b.textContent !== String(s.items.berry)) b.textContent = s.items.berry
  })

  // The touch attack button follows the active weapon, including automatic tool changes.
  const held = game.slots[s.slot]
  const attackKey = gearKey(s, weapons[held] ? held : 'fist')
  if (attackIcon.dataset.icon !== attackKey) {
    attackIcon.dataset.icon = attackKey
    attackIcon.src = icons[attackKey]
  }

  const target = game.nearby()
  $('prompt').hidden = !target
  if (target) {
    // Keep the prompt near the traveler as the camera shifts in the cave or at the peak.
    // Place the label below both speakers when a resident stands in the foreground.
    const feet = game.people.includes(target) ? Math.max(p.y, target.y) : p.y
    const offset = (feet - camera.y) / camera.h
    const horizontal = (p.x - camera.x) / camera.w
    $('prompt').style.left = clamp(horizontal * 100, 19, 81) + '%'
    $('prompt').style.top = 'calc(' + offset * 100 + '% + 28px)'
    // Sprinting to a ruin can leave too little energy for a single strike.
    const resting = target.type === 'crystal' && s.items.pick && p.energy < 5
    const text = resting ? 'Catch your breath' : game.prompt(target)
    if ($('prompt').dataset.label !== text) {
      $('prompt').dataset.label = text
      const crafting = target.type === 'portal' && s.stage === 0
      const key = crafting ? (usingPad ? '↑' : 'C') : (usingPad ? 'A' : 'E')
      $('prompt').innerHTML = resting ? t(text) : '<kbd>' + key + '</kbd> ' + t(text)
    }
  }

  if (now > toastTime) $('message').hidden = true
  if (now >= nextMap) {
    drawMap($('radar'), s)
    nextMap = now + 0.16
  }
}

// Menu buttons share the same action IDs across touch, keyboard and controller.
const btn = (id, label, primary = false) => '<button class="action ' + (primary ? 'primary' : '') +
  '" data-action="' + id + '">' + label + '</button>'

// Pair a menu label with its current value.
const row = (text, value) => '<div class="row">' + text + '<b>' + value + '</b></div>'

// Returning here keeps the current game in memory even if storage is unavailable.
function showTitle() {
  atTitle = true
  pendingSlot = pendingAvatar = pendingClass = null
  pendingMode = 'normal'
  dialog = 'title'
  keys.clear()
  resetStick()
  $('hud').hidden = true
  $('overlay').hidden = true
  $('titleScreen').hidden = false
  $('titleMenu').inert = false
  const first = saves.list().some(r => r?.state) ? 'continue' : 'new'
  $('titleMenu').querySelector('[data-action="' + first + '"]').focus()
}

// Start or resume the adventure and restart its ambient sounds and music.
function enterWorld(intro = null, scene = 'story') {
  atTitle = false
  fx = []
  nextMap = now
  saveAt = now + 4
  $('message').hidden = true
  $('titleScreen').hidden = true
  // Rebuild slot four with the correct icon and accessible name when switching saves.
  $('hotbar').innerHTML = game.slots.map((key, i) =>
    '<button data-slot="' + i + '" class="slot" aria-label="' + t(names[key]) + '">' +
    img(key) + '<span>' + (i + 1) + '</span><b></b><i class="lock"></i></button>').join('')
  $('portrait').querySelector('img').src = icons[game.s.player.avatar + '-portrait']
  $('hud').hidden = false
  if (intro == null) close()
  else {
    storyFrame = intro
    show(scene)
    save()
  }
  audio.resetScene()
  if (intro == null) audio.play('start')
  if (usingPad && audio.enabled && audio.context?.state !== 'running') {
    toast('Click or press a key to enable audio')
  }
}

// Clear held keys before returning control to the player.
function close() {
  if (atTitle) return showTitle()
  leaveRoom()
  $('overlay').hidden = true
  $('hud').inert = false
  dialog = ''
  keys.clear()
  save()
  world.focus()
}

// Show the local guardian above the recipes and keep the crystal cost visible.
function summonOption() {
  if (!game.atSummoningGate()) return ''
  const {world, items} = game.s
  const ready = items.crystal >= 3
  return '<button class="action summon' + (ready ? ' primary' : '') + '" data-action="summon"' +
    (ready ? '' : ' disabled') + '>' + img('portal' + world) +
    '<span>Summon Boss<small>' + realm(world).guardian + ' + ' + guardCount(world) + ' guards</small></span>' +
    '<b>' + img('crystal') + ' ' + items.crystal + '/3</b></button>' +
    (ready ? '' : btn('map', 'Find crystals on the map'))
}

// Keep resource requirements visible when an action is unavailable.
function offer(id, icon, name, detail, cost, available) {
  return '<button class="action offer" data-action="' + id + '"' + (available ? '' : ' disabled') +
    '>' + img(icon) + '<span>' + name + '<small>' + detail + '</small></span><b>' + cost + '</b></button>'
}

// The soup icon is separate from the mushrooms growing on the forest floor.
const mealIcon = key => key === 'mushroom' ? 'mushroomDish' : key

// Display stored meals at the fire and in the backpack, including earlier saves.
function mealList(s) {
  const keys = Object.keys(meals).filter(k => s.meals[k])
  if (!keys.length) return ''
  return '<h3>Prepared meals</h3>' + keys.map(k =>
    offer('eat-' + k, mealIcon(k), meals[k].name + ' ×' + s.meals[k], meals[k].effect, 'Eat', true)
  ).join('')
}

// Show the local fruit recipe and any fruit the traveler brought from another world.
function campMenu(s, indoors = false) {
  const fruit = flora.filter((f, i) => i === s.world || s.items[f.fruitKey])
  const fish = Object.keys(catches).filter(k => s.items[k])
  return (indoors ? btn('room','Back') : btn('sleep', img('sun') + 'Sleep until dawn • 07:00') +
    btn('rest', 'Rest by the fire • Restore HP') +
    (s.companion == null ? '' : btn('fireside', img('friend' + s.companion) + 'Talk by the fire') +
      btn('listen', bellQuestion))) + mealList(s) +
    (fish.length ? '<h3>Fish dishes</h3>' + fish.map(k =>
      offer('cook-' + k,k,fishMeals[k].name,fishMeals[k].effect + ' • ' + catches[k] + ' ×' + s.items[k],
        'Cook',true)).join('') : '') +
    '<h3>Fruit dishes</h3><p>Cook two fruits for 25 HP, 60 food and a three-minute bonus.</p>' +
    fruit.map(({fruitKey, fruit, meal}) => {
      const count = s.items[fruitKey] || 0
      return offer('cook-' + fruitKey, fruitKey, meal.name, meal.effect + ' • ' + fruit + ' ×' + count,
        'Cook', count >= 2)
    }).join('') +
    '<h3>Cook for the road</h3>' + row(img('berry') + names.berry, s.items.berry) +
    '<p>Each dish uses one ingredient and one berry. Eat a serving for 40 HP, 50 hunger and a three-minute bonus. ' +
    'A new meal replaces the active bonus.</p>' +
    Object.entries(dishes).map(([k, dish]) => {
      const count = s.ingredients[k] || 0
      return offer('cook-' + k, mealIcon(k), dish.name, dish.effect + ' • ' + dish.ingredient +
        ' ×' + count, 'Cook', count > 0 && s.items.berry > 0)
    }).join('')
}

// Count each world separately. Surplus flowers cannot fill another world's quota.
function herbTracker(s) {
  return '<div class="herbs">' + flora.map(({herb, herbKey}, i) => {
    const count = s.items[herbKey] || 0
    return '<div class="' + (count >= finalCost ? 'ready' : '') + '">' + img(herbKey) +
      '<div><strong>' + herb + '</strong><small>' + worlds[i].name + '</small></div>' +
      '<b>' + count + '/' + finalCost + '</b></div>'
  }).join('') + '</div>'
}

// The field guide is available before reaching Celeste, even outside a shop.
function harvestMenu(s) {
  const stocked = flora.filter(f => s.items[f.fruitKey])
  const p = s.player
  return '<p>Look for fruit and flowers on the map. Each patch gives two and grows back at dawn.</p>' +
    '<h3>Eightfold elixir</h3><p>Bring ten of each plant to Celeste in Starfall Isles.</p>' +
    herbTracker(s) + '<h3>Fresh fruit</h3>' + (stocked.length ? stocked.map(f =>
      offer('snack-' + f.fruitKey, f.fruitKey, f.fruit + ' ×' + s.items[f.fruitKey],
        '+10 HP and +20 food', 'Eat', p.hp < maxHP(p) || p.food < 100)).join('') :
      '<p>Pick fruit to eat or cook at a campfire.</p>') + btn('pack', 'Backpack')
}

// Recipe costs and availability come from the same table as the purchase check.
function tonicList(s, buying = false) {
  const list = buying ? ['local' + s.world, 'heart', 'energy', 'shield'] : Object.keys(potions)
  if (buying && s.world === lastGate) list.unshift('eightfold')
  return list.map(key => {
    const tonic = potions[key], count = s.potions[key] || 0
    if (!buying && !count) return ''
    const special = key === 'eightfold'
    const price = special ? 'Brew' : Object.entries(tonic.ingredients).map(([item, n]) =>
      '<span>' + n + ' × ' + img(item) + '</span>').join('')
    const duration = tonic.world != null ? ' • ' + tonic.duration + 's' : ''
    const button = offer((buying ? 'brew-' : 'drink-') + key, 'tonic-' + key, tonic.name + ' ×' + count,
      tonic.effect + duration, buying ? price : 'Drink', buying ? canBrew(s, tonic) : game.canDrink(key))
    return buying && special ? button + herbTracker(s) : button
  }).join('')
}

// Show each building separately. Compass bearings use the actual doorstep,
// so directions on the trail marker and the map agree in every region.
function townDirections(index) {
  const {service} = outpostFor(index)
  const directions = ['East','Southeast','South','Southwest','West','Northwest','North','Northeast']
  const names = {weaponsmith: 'Weaponsmith', armorer: 'Armorer', alchemist: 'Alchemist', [service]: services[service]}
  return businessesFor(index).map(o => {
    const bearing = Math.round(Math.atan2(o.y + 40, o.x) * 4 / Math.PI)
    return row(img(o.skin) + names[o.type], directions[(bearing + 8) % 8] + ' of spawn')
  }).join('')
}

// Display the next change on the map, including the protection actually in use.
function outlook(s) {
  const sky = forecast(s)
  if (!sky) return ''
  const protectedNow = fitted(s, 'ward') || activeTonic(s.player)?.hazards
  const effect = sky.effect && !weatherEffects(s, protectedNow).effect ? 'Weather protection active' : sky.effect
  return '<div class="forecast"><strong>' + sky.name + '</strong><span>' +
    timeString({time: sky.until}) + ' • ' + sky.next + '</span>' +
    (effect ? '<small>' + effect + '</small>' : '') + '</div>'
}

// Keep the directions available on the trail sign and after claiming the keys.
function houseDirections(s) {
  if (s.world !== 0) return ''
  return row(img(houseArt(s)) + houseNames[houseLevel(s)], 'East of the weaponsmith')
}

// Each cutting consumes one item now and returns a single harvest after dawn.
function gardenPanel(s) {
  if (!s.garden) {
    return row(img('seeds') + 'Seeds',s.items.seeds || 0) +
      '<p>Seeds are used first. Otherwise, plant one fruit or herb. Harvest at dawn.</p>' +
      (Object.entries(plants).filter(([key]) => s.items[key] || (s.items.seeds && s.discovered[key])).map(([key, name]) =>
        offer('plant-' + key, key, name + ' ×' + (s.items[key] || 0), (s.items.seeds && s.discovered[key] ? 'Seeds • ' : '') + '1 → ' + cropYield(s), 'Plant', true)
      ).join('') || '<p>Gather fruit or herbs first.</p>') + btn('cottage', 'Back')
  }
  const {key, ready} = s.garden
  return offer('pick-crop', key, plants[key] + ' ×' + cropYield(s),
    s.time >= ready ? 'Ready to pick' : 'Growing until dawn', 'Harvest', s.time >= ready) +
    (s.time >= ready ? '' :
      (!s.garden.watered ? btn('tend-water',img('can') + 'Water • +1') : '') +
      (!s.garden.fed ? offer('tend-feed','compost','Fertilizer • +2','Survival','×' + (s.items.compost || 0),!!s.items.compost) : ''))
}

// Show all costs before an upgrade and preview the next exterior.
function cottagePanel(s) {
  const level = houseLevel(s)
  const detail = [
    'Collect the three crystals to help us build. Defeat the Warden and the house is yours.',
    'Your bed restores health, stamina and food and sets your checkpoint here.',
    'The garden grows three fruits or herbs from one cutting.',
    'Grow five items per cutting and invite any recruited companion.'
  ]
  let body = '<div class="house-card">' + img(houseArt(s)) + '<div><strong>' +
    (level ? 'Level ' + level + ' / 3' : 'The Warden') + '</strong><p>' + detail[level] + '</p></div></div>'
  if (!level) {
    const crystals = s.stage === 1 ? 3 : s.items.crystal
    return body + row(img('crystal') + names.crystal, crystals + ' / 3') +
      btn('map', 'View map') + btn('resume', 'Back')
  }
  body += btn('room', img(houseArt(s)) + 'Enter home', true) + btn('home-sleep', img('sun') + 'Sleep until dawn • 07:00 • Checkpoint saved')
  if (level >= 2) {
    body += s.garden ? gardenPanel(s) : btn('garden', img('herb0') + 'Plant a cutting')
  }
  const price = extensions[level + 1]
  if (price) {
    body += '<h3>Expand your home</h3><div class="house-cost">' +
      Object.entries(price).map(([key, cost]) => {
        const have = balance(s, key)
        return '<span class="' + (have >= cost ? 'ready' : '') + '">' +
          img(key === 'coins' ? 'gold' : key) + '<small>' + (names[key] || 'Gold') +
          '</small><b>' + have + '/' + cost + '</b></span>'
      }).join('') + '</div>' +
      offer('expand-house', 'cottage' + (level + 3), houseNames[level + 1], detail[level + 1],
        'Upgrade', canExpand(s))
  }
  body += hivePanel(s)
  body += '<h3>Guardian trophies</h3><div class="trophies">' +
    relics.map((_, i) => s.relics.includes(i) ? img('relic' + i) : '<span>·</span>').join('') + '</div>'
  if (level === 3) {
    const friends = companions.map((friend, i) => !s.bonds[i]?.done ? '' :
      offer('invite-' + i, 'friend' + i, friend.name, worlds[homeWorld(i)].name,
        i === s.companion ? 'Active' : 'Invite', i !== s.companion)).join('')
    body += '<h3>Companions</h3>' + (friends || '<p>Recruit a companion to train together.</p>')
  }
  return body + btn('resume', 'Back')
}

// A horse stays in its own region. The backpack also works with touch and gamepad.
function mountButton(s) {
  return btn('ride', img('horse' + s.world) + mounts[s.world] + ' • ' +
    (s.riding ? 'Dismount' : 'Ride'), true)
}

// A door and its attendant open the same shop. Passersby only tell local stories.
function townPanel(s, id) {
  const i = s.world, town = towns[i]
  const speech = (icon, name, line) => '<div class="speaker">' + img(icon) +
    '<div><strong>' + name + '</strong><p>' + line + '</p></div></div>'
  if (id === 'villager') {
    const {name, skin} = villagers[i]
    const jobs = errands(s).reverse()
    let body = jobs.map(job => {
      const action = (job.accepted ? 'deliver-' : 'accept-') + job.id
      const item = (plants[job.key] || names[job.key]) + ' • ' + job.held + '/' + job.count
      const line = job.previous ? 'I can still use those supplies you promised.' : job.line
      return speech(skin, name, line) + offer(action, job.key, job.accepted ? 'Deliver' : 'Accept request',
        item, '+' + job.gold + ' gold', !job.accepted || job.ready)
    }).join('')
    if (!jobs.length) body = speech(skin, name, s.stage >= 2 ?
      'Thanks to you, the village feels like home again.' : 'Thank you! Come back when the guardian falls.')
    if (i > 0 && !jobs.length && s.objects.some(o => o.secret && !o.opened))
      body += '<p>See those little stacks of stones? Follow them. Sahara knows the way.</p>'
    return body + btn('resume', 'Back')
  }
  if (id === 'neighbor')
    return speech(town.neighborSkin, town.neighbor, s.stage >= 2 ? town.after : town.before) + btn('resume', 'Back')
  if (id === 'alchemist') {
    const {fruitKey, herbKey, fruit, herb} = flora[i]
    return speech('chemist' + i, town.alchemist, i === lastGate ?
      'Ten plants from each world will unlock my strongest elixir.' :
      'My specialty takes two local fruits and two flowers or herbs. Drink it from your backpack.') +
      '<div class="pantry">' + [[fruitKey, fruit], [herbKey, herb], ['berry', names.berry]].map(([k, name]) =>
        '<span>' + img(k) + '<span>' + name + '</span><b>' + (s.items[k] || 0) + '</b></span>').join('') +
      '</div>' + tonicList(s, true) + btn('resume', 'Leave shop')
  }
  const stable = id === 'stable'
  const owned = (stable ? s.saddles : s.player.inns).includes(i)
  return speech(town.hostSkin, town.host, stable ?
    'Your first ride is free. Call your horse here or from your backpack anywhere in this world.' :
    'Stay the night for free. I’ll keep a bed for you and your friend.') +
    (stable ? mountButton(s) + '<p>R to ride or dismount. Hold Shift to gallop.</p>' :
      btn('stay', 'Rest until dawn • Checkpoint saved', true)) +
    row(img('gold') + ' Gold', s.coins) +
    offer('improve-travel', stable ? 'horse' + i : 'heart', stable ? 'Trail saddle' : 'Hearty breakfast',
      stable ? 'Ride 15% faster in this world' : 'Permanently gain 5 max HP',
      owned ? 'Owned' : '25 gold', !owned && s.coins >= 25) + btn('resume', 'Back')
}

// Gold and material ranks stay separate when the player switches gear.
function gearLabel(s, k) {
  const rank = reinforcement(s, k)
  return img(k) + names[k] + (s.upgrades[k] ? ' +' + s.upgrades[k] : '') +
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
    const compare = fn => fn(current) + (target > current ? ' → ' + fn(target) : '')
    let detail = compare(n => stat(s, k, undefined, n)) + (arms ? ' damage' : '% protection')
    if (!arms) detail += '<br>Sprint savings • ' + compare(sprintSavings) + '%'
    if (k === 'axe' || k === 'pick') detail += '<br>Extra yield • ' + compare(n => '+' + yieldBonus(n))
    body += offer('reinforce-' + k, k, names[k] + ' • Level ' + current, detail,
      current >= rank ? 'Reinforced' : 'Reinforce', current < rank && affordable(s, cost))
  }
  return body
}

// Preview the real damage or protection change before spending gold.
function workshopMenu(s, id) {
  const arms = id === 'weaponsmith'
  const gear = Object.keys(arms ? weapons : defense).filter(k => s.items[k])
  const local = fittings[s.world], kind = arms ? 'edge' : 'ward'
  const owned = fitted(s, kind)
  const detail = arms ? '+' + local.power + ' damage with all weapons' : local.effect
  let body = row(img('gold') + ' Gold', s.coins) +
    '<h3>' + realm(s.world).name + ' exclusive</h3>' +
    offer('fit-' + kind, 'relic' + s.world, local[kind], detail + ' in this world.',
      owned ? 'Active' : local.cost + ' gold', !owned && s.coins >= local.cost) +
    '<h3>Gear upgrades</h3><p>Defeat guardians to earn gold. Gear upgrades work in every world.</p>'
  if (!gear.length) body += '<p>Craft ' + (arms ? 'a weapon' : 'armor') + ' to unlock upgrades here.</p>'
  for (const k of gear) {
    const level = s.upgrades[k] || 0, cost = upgradePrices[level]
    const value = arms ? weaponDamage(s, k) : protection(s, k)
    const unit = arms ? ' damage' : '% protection'
    const next = cost ? ' → ' + (arms ? weaponDamage(s, k, level + 1) : protection(s, k, level + 1)) : ''
    body += offer('upgrade-' + k, k, names[k] + ' +' + level, value + next + unit,
      cost ? cost + ' gold' : 'Max', cost != null && cost <= s.coins)
  }
  if (!arms && s.items.astralMail && !s.crowned) {
    body += offer('crown', 'relic7', 'Crown Astral Mail', 'Requires the Astral Crown from the last guardian',
      '+5% defense', s.relics.includes(forgeCount))
  }
  if (gear.length) body += reinforcementMenu(s, gear, arms)
  return body + btn('resume', 'Leave shop')
}

// Show the seven forging materials separately from the eighth guardian's crown.
function relicMenu(s) {
  return '<p>Forge Astral Mail in Crafting with the first seven relics. Bring the Astral Crown to any armorer to strengthen it.</p>' +
    relics.map((name, i) => row(img('relic' + i) + ' ' + name, s.relics.includes(i) ?
      ((i === forgeCount ? s.crowned : s.items.astralMail) ? 'Forged' : 'Collected') :
      worlds[i].name)).join('') + btn('craft', 'Crafting', true) + btn('pack', 'Backpack')
}

// List powers in campaign order and keep the unlock condition visible for each one.
function abilityMenu(s) {
  return '<p>Equip one ability. Press F, hold LT and click RS, or tap its icon to cast. All powers share a ' +
    abilityCooldown + '-second cooldown.</p>' + abilities.map((skill, i) => {
      const owned = s.relics.includes(i), selected = s.ability === i
      return offer('power-' + i, 'relic' + i, skill.name,
        skill.effect + (owned ? '' : ' • Defeat ' + worlds[i].guardian),
        selected ? 'Equipped' : owned ? 'Equip' : 'Locked', owned && !selected)
    }).join('') + btn('pack', 'Backpack')
}

// Show the remaining ruins by name, including those whose crystals have been mined.
function fieldTask(index, sites) {
  const ruins = shrinesFor(homeWorld(index))
  return sites.map(i => ruins[i].name).join(' + ') + ' Ruins'
}

// Share the same objective text between the local map and the companion journal.
function requestText(s, i) {
  const friend = companions[i], status = progress(s, i)
  if (status?.personal) {
    if (status.ready) return s.companion === i ? 'Open Companions' : 'Return to ' + friend.name + ' by the weaponsmith'
    return personalQuests[i].task + ' • ' + fieldTask(i, status.remaining)
  }
  if (s.companion === i && s.stay) return 'Holding position'
  if (s.companion === i) return 'Traveling with you'
  if (s.bonds[i]?.done) return 'Waiting by the weaponsmith'
  if (!status) return 'Meet ' + friend.name + ' by the weaponsmith'
  if (status.ready) return 'Return to ' + friend.name + ' by the weaponsmith'
  if (status.search) return friend.task + ' • ' + fieldTask(i, status.remaining)
  return 'Bring ' + names[friend.item].toLowerCase() + ' • ' + status.count + '/' + status.goal
}

// The conversation and companion journal use the same pin control.
function pinButton(s, i) {
  return btn('pin-' + i, s.pinned === i ? 'Unpin task' : 'Pin task')
}

// The journal shows trained values even when a friend is at home or recovering.
function perkText(s, i) {
  const perk = companions[i].perk, bonus = specialty(s, i)
  if (i === 2) return perk.replace('20%', (20 + bonus) + '%')
  if (i === 7) return perk.replace('2 HP', (2 + bonus) + ' HP')
  if (i === 9) return perk.replace('10%', (10 + bonus) + '%')
  return perk
}

// A conversation changes the quest only through explicit replies. A new
// friendship does not dismiss the current companion until the player agrees.
function conversation(s, i, finished) {
  const friend = companions[i], bond = s.bonds[i], status = progress(s, i)
  const active = companions[s.companion]
  const line = bond?.done ? (finished ? friend.thanks : 'Back again! Shall we travel together?') :
    !bond ? friend.greeting : status.ready ? 'You’re back! How did it go?' :
      'How is it going? We can try a different plan if you like.'
  let body = '<div class="speaker">' + img('friend' + i) + '<div><strong>' +
    friend.name + '</strong><p>“' + line + '”</p></div></div>' +
    '<p class="perk">' + perkText(s, i) + '</p>' + btn('listen', bellQuestion)
  if (bond?.done) {
    body += personalButton(s, i)
    if (active) body += '<p>' + active.name + ' will return to ' + worlds[homeWorld(s.companion)].name +
      '. You can always go back and ask them to join you again.</p>'
    return body + btn('reply-join', 'Travel with me, ' + friend.name, true) +
      btn('resume', 'Wait for me here')
  }

  const supplies = friend.cost + ' × ' + names[friend.item].toLowerCase()
  if (status) {
    body += row(status.search ? friend.task : 'Bring ' + supplies, status.count + ' / ' + status.goal)
    if (status.ready)
      body += btn('reply-finish', status.search ? 'I took care of it.' : 'Give ' + supplies, true)
    else if (status.search)
      body += '<p>Look for the gold diamonds at ' + fieldTask(i, status.remaining) +
        '. Interact with each marker, then come back.</p>'
  }
  if (status) body += pinButton(s, i)
  if (bond?.route !== 'search')
    body += offer('reply-search', friend.icon, friend.search, fieldTask(i, friend.sites), 'Explore', true)
  if (bond?.route !== 'delivery')
    body += offer('reply-delivery', friend.item, friend.delivery, supplies, 'Deliver', true)
  return body + btn('resume', bond ? 'I’ll be back' : 'Maybe later', !!status && !status.ready)
}

// Only IDs are saved. Switching languages also translates previously heard conversations.
function remember(key) {
  const s = game.s
  s.tales ??= []
  if (!s.tales.includes(key)) {
    s.tales.push(key)
    save()
  }
}

// Put the traveler's question and the speaker's answer in separate speech bubbles.
function exchange(s, question, icon, name, answer) {
  return '<div class="exchange"><div>' + img(s.player.avatar + '-portrait') +
    '<p>' + question + '</p></div><div>' + img(icon) + '<div><strong>' + name +
    '</strong><p>' + answer + '</p></div></div></div>'
}

// Restored gates unlock their entries even in saves from before the journal existed.
function storyJournal(s) {
  let body = '<p>Each restored gate adds a page. Look for the Keepers near the weaponsmith.</p>' +
    btn('opening', img(s.player.avatar + '-portrait') + 'Read the opening')
  if (restored(s, lastGate)) body += btn('replay', img('portal7') + 'Return to the lake')
  for (const [i, keeper] of keepers.entries()) {
    if (i > s.unlocked) break
    const name = worlds[i].name
    for (const job of errands(s, i).filter(job => job.accepted)) {
      body += '<div class="journal-entry">' + img(job.key) + '<div><strong>' +
        villagers[i].name + ' • ' + name + '</strong><small>' + (plants[job.key] || names[job.key]) +
        ' • ' + job.held + '/' + job.count + ' • +' + job.gold + ' gold</small></div></div>'
    }
    body += '<div class="journal-chapter">' + btn('memory-' + i, img('keeper' + i) +
      '<span>' + name + ' • ' + keeper.name + '</span>' + (restored(s, i) ? img('portal' + i) : '')) + '</div>'
  }
  return body + btn('pack', 'Backpack')
}

// Keep each region's witnesses together and avoid revealing a gate memory too early.
function memoryPage(s, i) {
  const keeper = keepers[i], open = restored(s, i)
  let body = open ? '<p class="gate-memory">' + keeper.memory + '</p>' : ''
  if (open || s.tales?.includes('keeper' + i))
    body += exchange(s, keeper.question, 'keeper' + i, keeper.name, keeper.answer)
  else body += '<p>Talk to ' + keeper.name + ' near the weaponsmith</p>'
  if (open && s.tales?.includes('return' + i))
    body += exchange(s, returnQuestion, 'keeper' + i, keeper.name, keeper.after)
  for (const id of localFriends(i)) {
    if (s.tales?.includes('friend' + id) || s.bonds[id]?.done)
      body += '<div class="journal-entry">' + img('friend' + id) + '<div><strong>' +
        companions[id].name + '</strong><small>' + voices[id].heard + '</small></div></div>'
  }
  return body + btn('journal', 'Story journal')
}

// Only friends helped in this adventure visit the lakeside village.
function homePage(s) {
  const visits = voices.map((voice, i) => s.bonds[i]?.done ?
    '<div class="journal-entry">' + img('friend' + i) + '<span>' + voice.visit + '</span></div>' : '').join('')
  return '<p>“Who showed you the way?” Grandma asked. I started with the torch in the cave.</p>' +
    visits + '<p class="gate-memory">The next morning, I hung a lantern by the pier. Someone else might need to find the way home.</p>' +
    row('Gates restored', '8 / 8') + row('Days traveled', day(s))
}

// Compare the current bonus and the next rank. At the cap only the current value remains.
function trainingCard(s, who, owner, name, icon, skill) {
  const level = rank(owner), cost = trainingPrices[level]
  const value = n => '+' + ((n + (owner.personal?.done ? 1 : 0)) * skill.step) + (skill.unit || '')
  const bonus = value(level) + (cost ? ' → ' + value(level + 1) : '')
  return '<h3><span>' + name + '</span><small>Rank ' + level + '/' + trainingPrices.length + '</small></h3>' +
    offer('train-' + who, icon, skill.name, skill.effect + '<em>' + bonus + '</em>',
      cost ? cost + ' gold' : 'Max', cost && s.coins >= cost)
}

// Training stays separate from the guardian ability slot and its shared cooldown.
function trainingMenu(s) {
  const role = profile(s.player), id = s.companion
  let body = '<div class="training">' + row(img('gold') + ' Gold', s.coins) +
    '<p>Spend gold from guardians to improve passive skills. Each purchase adds one rank.</p>' +
    trainingCard(s, 'class', s.player, role.name, role.weapon, classSkills[s.player.classId])
  if (id == null) body += '<p>Recruit a companion to train together.</p>'
  else {
    const bond = s.bonds[id]
    body += trainingCard(s, 'friend', bond, companions[id].name, 'friend' + id, friendSkills[id]) +
      '<p>Each companion rank also adds 8 max HP. Rest at a campfire or shelter to heal both travelers.</p>'
    if (!bond.hp) body += '<p>' + companions[id].name + ' is recovering • ' + Math.ceil(bond.revive) + 's</p>'
  }
  return body + '</div>' + btn('companions', 'Companions') + btn('pack', 'Backpack')
}

// The same quest page opens from the gate, journal, camp or village.
function personalButton(s, i) {
  const bond = s.bonds[i]
  if (!bond?.done || !restored(s, homeWorld(i))) return ''
  const label = bond.personal?.done ? 'Completed' : progress(s, i)?.ready ? 'Ready' :
    bond.personal ? 'In progress' : 'Personal quest'
  return btn('personal-' + i, personalQuests[i].title + ' • ' + label)
}

function personalPage(s, i) {
  const quest = personalQuests[i], friend = companions[i], skill = friendSkills[i]
  const status = progress(s, i), done = s.bonds[i].personal?.done
  const nearby = game.nearby()
  const present = s.companion === i || (nearby?.type === 'friend' && nearby.friendId === i)
  let body = '<div class="speaker">' + img('friend' + i) + '<div><strong>' + friend.name +
    '</strong><p>' + (done ? quest.thanks : quest.ask) + '</p></div></div>' +
    '<div class="bond-prize">' + img(quest.icon) + '<div><strong>' +
    (done ? 'Earned' : 'Reward') + ' • ' + skill.name + '</strong>' +
    row(skill.effect, '+' + skill.step + (skill.unit || '')) + '</div></div>'
  if (!done) {
    if (status) body += row(quest.task, status.count + ' / ' + status.goal)
    if (s.world !== homeWorld(i)) body += row('World', worlds[homeWorld(i)].name)
    else if (status && !status.ready)
      body += '<p>' + fieldTask(i, status.remaining) + '</p>' + btn('map', 'View map')
    else if (!present) body += '<p>Return to ' + friend.name + ' by the weaponsmith</p>'
    else body += btn((status ? 'claim-' : 'accept-bond-') + i, status ? 'Finish quest' : 'Count me in', true)
    if (status) body += pinButton(s, i)
  }
  return body + btn('companions', 'Companions') + btn('resume', 'Back to the game')
}

// Put orders above the scrollable list so a controller or a tap can reach them immediately.
function partyControls(s) {
  const i = s.companion
  if (i == null) return ''
  return '<div class="party-orders">' + row(img('friend' + i) + companions[i].name,
    s.stay ? 'Holding position' : 'Traveling with you') +
    '<div class="orders">' + btn('order-follow', 'Follow', !s.stay) +
    btn('order-stay', 'Stay', !!s.stay) + btn('order-regroup', 'Regroup') + '</div>' +
    (s.stay ? '<small>Regroup brings your friend back immediately.</small>' : '') +
    personalButton(s, i) + '</div>'
}

// Show saved ranks even when a friend is waiting in their home village.
function companionJournal(s) {
  return partyControls(s) + btn('training', 'Training') +
    '<p>Travel with one companion at a time. To switch, visit a friend in their home world and talk to them by the weaponsmith.</p>' +
    (houseLevel(s) === 3 ? '<p>You can also invite friends at your lodge in the Wildlands.</p>' : '') +
    companions.map((friend, i) => {
      const known = homeWorld(i) <= s.unlocked, active = i === s.companion
      return '<div class="journal-entry' + (active ? ' traveling' : '') + '">' +
        img('friend' + i) + '<div><strong>' + friend.name + ' • ' + worlds[homeWorld(i)].name + '</strong>' +
        '<small>' + (known ? requestText(s, i) : 'World locked') + '</small>' +
        (known ? '<small>' + perkText(s, i) + '</small>' : '') +
        (s.bonds[i]?.done ? '<small>' + friendSkills[i].name + ' • Rank ' + rank(s.bonds[i]) +
          '/' + trainingPrices.length + '</small>' : '') +
        (active ? '' : personalButton(s, i)) +
        (progress(s, i) ? pinButton(s, i) : '') + '</div></div>'
    }).join('') + btn('map', 'View map') + btn('pack', 'Backpack')
}

// Update the visible slots on purchase without replacing the controls under the pointer.
function refreshGear() {
  for (const [i, key] of game.slots.entries()) {
    if (weapons[key]) $('hotbar').children[i].querySelector('img').src = icons[gearKey(game.s, key)]
  }
}

// The preview stays beside the scrolling list so long inventories never hide the traveler.
function gearPanel(body) {
  return '<div class="equipment"><aside id="preview">' +
    '<canvas width="192" height="156" aria-label="Traveler preview"></canvas>' +
    '<strong></strong><small></small><div class="finishes"></div></aside><div class="gear-list">' + body + '</div></div>'
}

// Keep the equipped look on the traveler and show the next finish alongside the current one.
function compareFinishes(s, item, action) {
  if (!weapons[item] && !defense[item]) return ''
  const level = s.upgrades[item] || 0
  const sample = (key, label) => '<span><img alt="" src="' + icons[key] + '">' + label + '</span>'
  if (action.startsWith('reinforce-')) {
    const rank = reinforcement(s, item), next = s.world + 1
    const before = sample(gearKey(s, item), rank + '/' + worlds.length)
    return rank >= next ? before : before + ' → ' + sample(gearKey(s, item, level, s.crowned, next), next + '/' + worlds.length)
  }
  const current = sample(gearKey(s, item), '+' + level)
  if (action === 'crown')
    return current + ' → ' + sample(gearKey(s, item, level, true), '♛')
  if (action.startsWith('upgrade-') && upgradePrices[level])
    return current + ' → ' + sample(gearKey(s, item, level + 1), '+' + (level + 1))
  return current
}

// Use the same stats and sprite as the game, including local upgrades and the selected tool.
function previewGear(button) {
  const panel = $('preview')
  const action = button?.dataset.action || ''
  if (!panel) {
    // The pack shares its central character with weapon and armor previews.
    const doll = $('doll')
    if (!doll || dialog !== 'pack') return
    const key = action.replace(/^(hold|wear)-/, '')
    const slot = game.slots.indexOf(key)
    drawPreview(doll, game.s, defense[key] ? key : game.s.equipped, slot >= 0 ? slot : game.s.slot)
    return
  }
  const s = game.s
  const key = button?.dataset.recipe || (['crown', 'forge'].includes(action) ? 'astralMail' :
    action.replace(/^(wear|hold|upgrade|reinforce)-/, ''))
  const hand = weapons[key] || key === 'torch'
  const slots = game.slots
  const slot = hand ? slots.indexOf(key) : s.slot
  const suit = defense[key] ? key : s.equipped
  const item = hand || defense[key] ? key : null
  drawPreview(panel.querySelector('canvas'), s, suit, slot)
  panel.querySelector('strong').textContent = t(item ? names[item] : 'Equipped')
  panel.querySelector('.finishes').innerHTML = compareFinishes(s, item, action)
  const projected = dialog === 'craft' && item ? projectedGear(s, item) : s
  const stats = []
  if (suit) stats.push(protection(projected, suit) + '% protection')
  if (weapons[slots[slot]]) stats.push(weaponDamage(projected, slots[slot]) + ' damage')
  if (!item && !stats.length) stats.push(names[slots[slot]])
  panel.querySelector('small').textContent = stats.map(t).join('\n')
}

// Pointer, keyboard and touch previews only inspect the highlighted item.
for (const event of ['pointerover', 'pointerdown', 'focusin']) {
  $('panel').addEventListener(event, e => {
    const button = e.target.closest('button')
    if (button) previewGear(button)
  })
}

// Pause play and build the requested panel, optionally highlighting a recipe.
function show(id, focus) {
  // Only the title screen can start a character or open another save.
  if (!atTitle && titleMenus.includes(id)) return
  keys.clear()
  resetStick()
  dialog = id
  $('tip').hidden = true
  if (id === 'death') audio.play('death')
  else if (id === 'obelisk') audio.play('portal')
  else if (id === 'ending') audio.play(['portal', 'bellCall', 'bellAnswer'][storyFrame])
  else if (id === 'story' && (storyFrame === 0 || storyFrame === 3)) audio.play('bellCall')
  else if (id !== 'complete') audio.play('select')
  const s = game?.s, p = s?.player, bag = s?.items
  let title = '', body = ''
  const inventory = ['wood', 'stone', 'copper', 'iron', 'berry', 'crystal']
  const region = s && realm(s.world)
  // Replace each direction with a collection marker once its crystal is mined.
  const places = !region?.gate ? '' : row('Portal', region.gate.hint) + shrinesFor(s.world)
    .map(
      (sh, i) => row(
        sh.name + ' Ruins',
        s.objects.find(o => o.shrine === i)?.depleted ? 'Collected' : sh.hint))
    .join('')

  switch (id) {
    case 'room':
      if (!interior) startRoom(s, 'cottage')
      title = interior.title + ' • ' + region.name
      body = roomPanel()
      break

    case 'guests': {
      title = companions[focus].name
      // The room pauses here so readers can catch up with the whole exchange.
      const lines = interior.chat || [[focus, voices[focus].heard]]
      body = lines.map(([i, words]) => '<div class="journal-entry">' + img('friend' + i) +
        '<div><strong>' + companions[i].name + '</strong><p>' + words + '</p></div></div>').join('') +
        btn('guest-voice-' + focus, bellQuestion) +
        (s.companion !== focus ? btn('invite-' + focus, 'Travel with me, ' + companions[focus].name) : '') +
        (interior.guests.length > 2 ? btn('next-guests', 'Next guests') : '') + btn('resume', 'Back')
      break
    }

    case 'storage':
    case 'merchant':
      title = id === 'storage' ? 'Storage chest' : 'Traveling merchant'
      body = goodsPanel(s,id === 'storage')
      break

    case 'hearth':
      title = 'Cook'
      body = campMenu(s,true)
      break

    case 'part':
      title = parts[focus]?.[0] || 'Chest armor'
      body = partPanel(s,focus)
      break

    case 'line':
      title = 'Fishing'
      body = '<div id="float"><i></i></div>' + btn('reel','Watch the float') + btn('resume','Back')
      break

    case 'fishing':
      title = 'Fishing'
      body = fishingPanel(s)
      break

    case 'survival':
      title = 'Survival'
      body = survivalPanel(s)
      break

    case 'cottage':
      title = houseNames[houseLevel(s)]
      body = cottagePanel(s)
      break

    case 'garden':
      title = 'Plant a cutting'
      body = gardenPanel(s)
      break

    case 'villager':
    case 'neighbor':
    case 'alchemist':
    case 'stable':
    case 'inn':
      title = id === 'neighbor' || id === 'villager' ? region.name : img(id + s.world) + services[id]
      body = townPanel(s, id)
      break

    case 'keeper': {
      const keeper = keepers[s.world], key = 'keeper' + s.world
      const after = s.stage === 3
      title = keeper.name + ' • ' + region.name
      body = exchange(s, after ? returnQuestion : keeper.question,
        key, keeper.name, after ? keeper.after : keeper.answer) +
        btn('journal', 'Story journal') + btn('resume', 'Back', true)
      remember(after ? 'return' + s.world : key)
      break
    }

    case 'voice':
      title = companions[focus].name
      body = exchange(s, bellQuestion, 'friend' + focus, title, voices[focus].heard) +
        btn('resume', 'Back', true) + btn('journal', 'Story journal')
      remember('friend' + focus)
      break

    case 'journal':
      title = 'Story journal'
      body = storyJournal(s)
      break

    case 'memory':
      title = worlds[focus].name
      body = memoryPage(s, focus)
      break

    case 'opening':
      title = 'Two rings'
      body = prologue.map(([, line]) => '<p>' + line + '</p>').join('') + btn('journal', 'Story journal')
      break

    case 'friend': {
      const i = game.nearby().friendId
      title = companions[i].quest
      body = conversation(s, i, focus === 'finished')
      break
    }

    case 'training':
      title = 'Training'
      body = trainingMenu(s)
      break

    case 'companions':
      title = 'Companions'
      body = companionJournal(s)
      break

    case 'personal':
      title = personalQuests[focus].title
      body = personalPage(s, focus)
      break

    case 'fireside': {
      const i = s.companion, talk = campTalk(s)
      title = 'Talk by the fire'
      const answer = [talk.victory, talk.place, talk.reply].filter(Boolean).join('</p><p>')
      body = exchange(s, talk.question, 'friend' + i, companions[i].name, answer) +
        personalButton(s, i) + btn('resume', 'Back', true)
      break
    }

    case 'harvest':
      title = img('herb7') + 'Harvest'
      body = harvestMenu(s)
      break

    case 'fire':
      title = img('pot') + 'Campfire'
      body = campMenu(s)
      break

    case 'weaponsmith':
    case 'armorer':
      title = img(id + s.world) + (id === 'armorer' ? 'Armorer' : 'Weaponsmith')
      body = workshopMenu(s, id)
      break

    case 'abilities':
      title = img('relic') + 'Guardian abilities'
      body = abilityMenu(s)
      break

    case 'relics':
      title = img('relic') + 'Guardian relics'
      body = relicMenu(s)
      break

    case 'story': {
      const [chapter, line] = prologue[storyFrame]
      const lastFrame = storyFrame === prologue.length - 1
      title = chapter
      body = '<div class="story-image ' + p.avatar + ' frame-' + storyFrame + '"></div>' +
        '<p>' + line + '</p><div class="story-controls">' +
        '<span>' + (storyFrame + 1) + ' / ' + prologue.length + '</span>' +
        (lastFrame ? '' : btn('resume', 'Skip intro')) +
        btn('advance', lastFrame ? 'Wake up' : 'Next', true) + '</div>'
      break
    }

    // The player answers the tower personally. Both travelers share the first two views.
    case 'ending': {
      const [chapter, line] = homecoming[storyFrame]
      const picture = storyFrame === 2 && p.avatar === 'girl' ? 3 : storyFrame
      title = chapter
      body = '<div class="story-image homecoming frame-' + picture + '"></div>' +
        '<p>' + line + '</p><div class="story-controls"><span>' + (storyFrame + 1) + ' / ' +
        homecoming.length + '</span>' + btn('advance', ['Next', 'Ring once', 'Continue'][storyFrame], true) + '</div>'
      break
    }

    // Only unlocked destinations become selectable travel buttons.
    case 'worlds':
      title = 'The eight gates'
      body = worlds.map((entry, i) => {
        const name = (i + 1) + ' • ' + entry.name
        if (i === s.world) return row(name, 'Here')
        if (i > s.unlocked) return row(name, 'Locked')
        return btn('travel-' + i, name, i === s.unlocked)
      }).join('') + btn('resume', 'Resume')
      break

    case 'settings':
      title = 'Game paused'
      body = btn('resume', 'Resume', true) +
        (s.world >= 0 ? btn('worlds', 'World travel') : '') +
        btn('tip-toggle', 'First adventure tips • ' + (s.hints.off ? 'Off' : 'On')) +
        (firstTip(s) ? btn('dismiss-tip', 'Dismiss tip') : '') +
        btn('audio', 'Audio settings') + btn('help', 'How to play') +
        btn('save', 'Save game') + btn('title', 'Save & return to title')
      break

    case 'audio':
      title = 'Audio settings'
      body = btn('sound', 'Sound • ' + (audio.enabled ? 'On' : 'Off')) +
        Object.keys(audio.levels).map(channel => btn(channel, volumeLabel(channel))).join('') +
        '<p>Select a channel to cycle its volume in 25% steps.</p>' +
        btn('settings', 'Back to pause menu')
      break

    case 'newSlots':
    case 'loadSlots':
      title = id === 'newSlots' ? 'New Game' : 'Continue'
      body = slotMenu(id === 'newSlots')
      break

    case 'hero':
      title = 'Choose your traveler'
      body = '<div class="travelers">' +
        btn('boy', img('boy-front') + 'Boy') + btn('girl', img('girl-front') + 'Girl') +
        '</div><p class="traveler-note">Both travelers can choose any class.</p>' +
        btn('resume', 'Back')
      break

    case 'difficulty':
      title = 'Choose difficulty'
      body = Object.entries(modes).map(([key,mode]) =>
        btn('mode-' + key,'<span><strong>' + mode.name + '</strong><small>' +
          'Attack • ' + Math.round(mode.attack * 100) + '%</small><small>Damage taken and hunger • ' +
          Math.round(mode.damage * 100) + '%</small></span>',key === 'normal')).join('') + btn('resume','Back')
      break

    case 'class':
      title = 'Choose your class'
      body = '<div class="classes">' + Object.entries(classes).map(([id, role]) =>
        btn('class-' + id, '<canvas width="64" height="52"></canvas><span><strong>' +
          role.name + ' • ' + names[role.weapon] + '</strong><small><img alt="Health" src="' +
          icons.heart + '">' + role.health + ' <img alt="Stamina" src="' + icons.energy + '">' +
          role.stamina + '</small>' + role.style + '</span>'))
        .join('') + '</div>' + btn('resume', 'Back')
      break

    case 'invalid':
      title = 'Unreadable save'
      body = btn('loadSlots', 'Back', true)
      break

    case 'confirm':
      title = 'Replace slot ' + (pendingSlot + 1) + '?'
      body = '<p>All progress in this slot will be lost. The other slots will stay unchanged.</p>' +
        btn('reset', 'Overwrite and start') + btn('newSlots', 'Cancel', true)
      break

    case 'help':
      title = 'How to play'
      body =
        '<p>Take the torch in Echo Cave and look for the chest before heading north. Mine copper and iron with a pickaxe. Change armor in the backpack.</p>' +
        '<p>Bring three crystals to a portal, open Crafting and choose Summon Boss. Break the blue shield and dodge the red attack zones. The shield returns once at half health. Defeat the guardian and stabilize the gate to unlock the next world.</p>' +
        '<p>Follow the map to the alchemist. Worlds 2, 4, 6 and 8 have stables. The other worlds have inns.</p>' +
        '<p>Meet companions by the weaponsmith. Help them to recruit them. Look for Lyra in Amber Dunes and Elio in Frost Reach.</p>' +
        '<p>Cook creature drops at a campfire. Each guardian brings four or five guards and unlocks a power. Choose it under Backpack → Abilities. Find both shops on the map. Spend gold on local protection and weapon bonuses. Collect seven relics to forge Astral Mail for the final battle.</p>' +
        [
          ['Move', 'WASD / Arrows'], ['Sprint', 'Shift'], ['Ride / Dismount', 'R'], ['Dodge', 'Q'],
          ['Interact / Gather', 'E / Click nearby'], ['Attack', 'Space / Click'],
          ['Guardian ability', 'F'], ['Quick slots', '1 – 9'], ['Backpack / Craft', 'B / C'], ['Map / Help', 'M / H'],
          ['Companions', 'J'], ['Pause / Back', 'Esc']
        ].map(a => row(...a))
          .join('') +
        '<h3>Xbox controller</h3>' +
        [
          ['Move', 'Left stick'], ['Sprint', 'LT / Hold LS'], ['Dodge', 'B'],
          ['Interact / Gather', 'A'], ['Attack', 'X / RT'], ['Switch gear', 'LB / RB'],
          ['Guardian ability', 'LT + Press RS'], ['Backpack', 'Y'], ['Craft', 'D-pad ↑'], ['Eat berries', 'D-pad ↓'],
          ['Map / Pause', 'View / Menu'], ['Help', 'Press RS'], ['Navigate', 'D-pad / Left stick'],
          ['Companions', 'LT + Y'], ['Select / Back', 'A / B'], ['Scroll', 'Right stick']
        ].map(a => row(...a)).join('') +
        '<p>Hold E or A to gather. Eat berries to restore hunger and health. In Frost Reach, craft the magic wand. Click or tap to aim, or hold Attack to target the nearest enemy. Sidestep red lines before guardians fire.</p>' +
        btn('resume', atTitle ? 'Back to title' : 'Back to the game', true)
      break

    case 'pack':
      title = img('pack') + 'Backpack'
      body = loadout(s) + row('Level ' + p.level, p.xp + ' / ' + 45 * p.level + ' XP') +
        '<div class="pack-links">' + btn('survival',img('rod') + 'Survival') +
        btn('harvest', img('herb' + Math.max(s.world, 0)) + 'Harvest') + '</div>' + materialGrid(s) +
        (s.horses.includes(s.world) ? mountButton(s) : '') +
        (p.tonic ? row(activeTonic(p).name, Math.ceil(p.tonic) + 's') : '') + tonicList(s) +
        row(img('gold') + ' Gold', s.coins) + btn('relics', img('relic') + 'Guardian relics • ' +
          s.relics.length + ' / ' + relics.length) +
        btn('journal', img('map') + 'Story journal') +
        btn('training', img(profile(p).weapon) + 'Training • ' + classSkills[p.classId].name) +
        btn('abilities', img('relic' + (s.ability ?? 0)) + 'Abilities • ' +
          (abilities[s.ability]?.name || 'Locked')) +
        btn('companions', img('friend' + (s.companion ?? 0)) + 'Companions • ' +
          (companions[s.companion]?.name || 'Traveling solo')) +
        (p.meal ? row(mealBonus(p).name, mealBonus(p).effect) : '') + mealList(s) +
        '<h3>Gear</h3>' +
        ['axe', 'pick', profile(p).weapon, 'torch', 'wand']
          .filter(k => bag[k])
          .map(k => btn('hold-' + k, gearLabel(s, k) +
            (game.slots[s.slot] === k ? ' • Held' : ' • Equip')))
          .join('') +
        Object.keys(defense).filter(k => bag[k])
          .map(k => btn('wear-' + k, gearLabel(s, k) +
            ' • ' + protection(s, k) + '% • ' +
            (s.equipped === k ? 'Equipped' : 'Equip')))
          .join('') +
        (bag.berry ? btn('eat', 'Eat berries • +25 HP, +32 hunger') : '') +
        btn('craft', 'Crafting')
      break

    // Include ore in both the displayed cost and the affordability check.
    case 'craft':
      title = img('craft') + 'Crafting'
      body = summonOption() + btn('pack',img('helm') + 'Gear') + btn('survival',img('rod') + 'Survival') + '<div class="materials">' +
        inventory.slice(0, 4).map(k =>
          '<span>' + img(k) + ' ' + bag[k] + ' ' + names[k] + '</span>').join('') + '</div>' +
        (s.relics.length && !bag.astralMail ?
          offer('forge', 'astralMail', 'Astral Mail', 'Seven guardian relics' + comparisonLabel(s, 'astralMail'),
            forgeProgress(s) + ' / ' + forgeCount, forgeProgress(s) === forgeCount) : '') +
        Object.entries(recipes)
          .filter(([k]) => canCraftWeapon(p, k) && (k !== 'wand' || wandUnlocked(s)))
          .map(([k, [w, r, info, ore, cost]]) => {
            const ready = bag.wood >= w && bag.stone >= r && (!ore || bag[ore] >= cost)
            const price = w + img('wood') + ' ' + r + img('stone') + (ore ? ' ' + cost + img(ore) : '')
            return '<button class="recipe ' + (k === focus ? 'chosen' : '') + '" data-recipe="' +
              k + '">' + img(k) + '<div>' + names[k] + '<small>' + info +
              '</small>' + comparisonLabel(s, k) + '</div><b class="' + (ready ? 'ok' : '') + '">' +
              (bag[k] ? 'Owned' : price) + '</b></button>'
          })
          .join('') +
        '<p id="feedback" role="status"></p>'
      break

    case 'map':
      if (firstTip(s) === 'ruins') s.hints.ruins = true
      title = img('map') + region.name
      body = outlook(s) + '<canvas id="atlas" width="434" height="434"></canvas>' + houseDirections(s) +
        (s.world >= 0 ? townDirections(s.world) : '') + places +
        '<p>' + region.guide + '</p>' +
        (s.world >= 0 && errands(s).length ?
          '<p>Look for ' + villagers[s.world].name + ' near the merchant.</p>' : '') +
        (s.world >= 0 ? '<p>Talk to ' + keepers[s.world].name + ' near the weaponsmith</p>' +
          btn('journal', img('keeper' + s.world) + 'Story journal') +
          localFriends(s.world).map(i => btn('companions', img('friend' + i) + requestText(s, i))).join('') +
          '<p>Crossed swords mark the weaponsmith. Look for a shield above the armorer’s door.</p>' : '') +
        (s.world === -1 ? '' : '<p>You are the white arrow. Red dots mark hostile creatures.</p>' +
          btn('worlds', 'World travel'))
      break

    case 'sign':
      title = 'Trail marker'
      body =
        '<p>' + region.guide + '</p>' +
        '<p>Talk to ' + keepers[s.world].name + ' near the weaponsmith</p>' +
        localFriends(s.world).map(i => '<p>' + requestText(s, i) + ' • ' +
          villageFor(s.world).hint + ' of spawn.</p>').join('') +
        houseDirections(s) + townDirections(s.world) + places + btn('map', 'View map', true)
      break

    case 'obelisk':
      title = 'Ancient inscription'
      body =
        '<p>“We are the Keepers. Three lights mend a broken gate. Two rings call a traveler. One answers.”</p>' +
        '<p>' + region.guardian + ' guards this gate. Bring three crystals to the portal and choose Summon Boss in Crafting.</p>'
      break

    case 'death':
      title = 'You fell in battle'
      body = '<p>You wake at your checkpoint. Your supplies and crystals are safe.</p>' +
        (focus ? '<p class="defeat-hint">' + focus + '</p>' : '') + btn('resume', 'Try again', true)
      break

    // Replaying the homecoming from an earlier world never moves the player or grants loot.
    case 'home':
    case 'complete': {
      const index = id === 'home' ? lastGate : s.world
      const next = worlds[index + 1]
      title = next ? region.name + ' restored' : 'That evening at the lake'
      body = next
        ? '<p class="gate-memory">' + keepers[index].memory + '</p><p>The rift closes. Through the gate you see ' +
          next.name + '.</p><p>' + next.guide + '</p>' +
          (index === 0 ? '<p class="perk">The villagers gave you a home. Follow the road east from the weaponsmith.</p>' +
            houseDirections(s) : '') +
          btn('travel-' + (index + 1), 'Enter ' + next.name, true)
        : homePage(s)
      body += localFriends(index).map(i => personalButton(s, i)).join('') +
        row(img('relic' + index) + ' ' + relics[index], 'Collected') +
        btn('abilities', 'Ability • ' + abilities[index].name) +
        row(img('gold') + ' Gold balance', s.coins) +
        (index === 6 && !bag.astralMail ? btn('craft', 'Forge Astral Mail') : '') +
        (index === lastGate && !s.crowned ? '<p>Bring the Astral Crown to any armorer.</p>' : '') +
        (next ? '' : btn('replay', 'Return to the lake')) + btn('journal', 'Story journal') +
        btn('worlds', 'World travel') + btn('resume', 'Keep exploring')
      break
    }
  }

  const preview = ['craft', 'weaponsmith', 'armorer'].includes(id)
  if (preview) body = gearPanel(body)
  $('panel').classList.toggle('save-picker', id === 'newSlots' || id === 'loadSlots')
  $('panel').classList.toggle('story', id === 'story' || id === 'ending')
  $('panel').innerHTML =
    '<button data-action="resume" class="close" aria-label="Close">×</button><h2 id="heading">' +
    title + '</h2>' + body
  localize($('panel'))
  $('panel').dataset.padHints = t('A Select   •   B Back   •   RS Scroll')
  $('panel').scrollTop = 0
  $('titleMenu').inert = true
  $('hud').inert = true
  $('overlay').hidden = false
  // Equip each sample only on its own canvas, before creating the new save.
  if (id === 'class') {
    for (const classId of Object.keys(classes)) {
      const canvas = $('panel').querySelector('[data-action="class-' + classId + '"] canvas')
      drawPreview(canvas, {player: {avatar: pendingAvatar, classId}}, null, 3)
    }
  }
  if (id === 'pack' || id === 'part') previewOutfit(s,focus)
  if (id === 'room') enterRoom(s)
  if (id === 'line') {
    // Capture this cast only. Closing the menu cancels it without spending any bait.
    const bobber = $('float')
    setTimeout(() => {
      if (dialog !== 'line' || !bobber.isConnected) return
      bobber.classList.add('bite')
      $('panel').querySelector('[data-action="reel"]').textContent = t('Reel in')
      audio.play('pickup')
    }, 850 + Math.random() * 1000)
  }
  if (preview || (id === 'part' && focus === 'body')) previewGear($('panel').querySelector('.chosen'))
  if (id === 'map') drawMap($('atlas'), s, true)
  if (id !== 'room' && (usingPad || selectionMenus.includes(id))) {
    highlightChoice()
    if (!usingPad) $('panel').querySelector('.pad-focus')?.focus()
  }
  // Enter activates the summon button when Crafting was opened at a ready gate.
  else if (id === 'craft' && !focus) $('panel').querySelector('.summon:enabled')?.focus()
  if (focus) $('panel').querySelector('.chosen')?.scrollIntoView({block: 'nearest'})
  // A long list of friends can put the first gamepad button below the story.
  if (['memory', 'home', 'complete', 'harvest', 'alchemist'].includes(id)) $('panel').scrollTop = 0
}

// Combine keyboard, touch and controller input into a single movement vector.
function movement() {
  const down = (...codes) => Number(codes.some(c => keys.has(c)))
  return [
    pad.x + stickX + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    pad.y + stickY + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
  ]
}

// Format the channel name and its current percentage for the audio menu.
function volumeLabel(channel) {
  return channel[0].toUpperCase() + channel.slice(1) + ' • ' + audio.levels[channel] + '%'
}

// Keep focus on the same button when adjusting levels with a controller.
function adjustAudio(id) {
  const button = $('panel').querySelector('[data-action="' + id + '"]')
  if (id === 'sound') {
    audio.enabled = !audio.enabled
    if (audio.enabled) audio.unlock()
    button.textContent = t('Sound • ' + (audio.enabled ? 'On' : 'Off'))
  } else {
    // Wrap from 100% to 0% so one button can cycle through all five levels.
    audio.levels[id] = (audio.levels[id] + 25) % 125
    button.textContent = t(volumeLabel(id))
  }
  audio.mix()
  audio.play('select')
  save()
}

// Route button presses and keyboard shortcuts through the same actions.
function action(id) {
  if (id === 'dismiss-tip' || id === 'tip-toggle') {
    const s = game.s, step = firstTip(s)
    if (id === 'tip-toggle') s.hints = s.hints.off ? {} : {off: true}
    else if (step) s.hints[step] = true
    save()
    if (dialog === 'settings') show('settings')
    else showFirstTip(s)
    return
  }
  if (dialog === 'companions' && id.startsWith('order-')) {
    if (game.party.command(id.slice(6))) close()
    return
  }
  if (/^personal-\d+$/.test(id)) {
    const i = Number(id.slice(9))
    if (companions[i] && personalButton(game.s, i)) show('personal', i)
    return
  }
  if (dialog === 'personal' && /^(claim|accept-bond)-\d+$/.test(id)) {
    const i = Number(id.split('-').at(-1))
    if (game.party.personal(i, id.startsWith('claim-'))) show('personal', i)
    return
  }
  if (id.startsWith('pin-') && ['friend', 'companions', 'personal'].includes(dialog)) {
    if (game.party.togglePin(Number(id.slice(4)))) {
      show(dialog, dialog === 'personal' ? Number(id.slice(4)) : undefined)
      const control = $('panel').querySelector('[data-action="' + id + '"]')
      if (usingPad) {
        $('panel').querySelector('.pad-focus')?.classList.remove('pad-focus')
        control?.classList.add('pad-focus')
      }
      control?.focus({preventScroll: true})
      control?.scrollIntoView({block: 'nearest'})
    }
    return
  }
  if (dialog === 'villager' && /^(accept|deliver)-[0-9]+$/.test(id)) {
    const [verb, key] = id.split('-')
    game.handleErrand(Number(key), verb === 'deliver')
    return show('villager')
  }
  if (dialog === 'room') {
    if (id.startsWith('approach-')) return approach(Number(id.slice(9)))
    if (id === 'room-use') {
      if (!interior.near) return
      interior.goal = null
      id = interior.near.id
    }
    if (id.startsWith('guest-')) return show('guests', Number(id.slice(6)))
  }
  if (dialog === 'guests') {
    if (id.startsWith('guest-voice-')) return show('voice', Number(id.slice(12)))
    if (id === 'next-guests') {
      nextGuests()
      return show('room')
    }
  }
  if (id.startsWith('slot-')) {
    const index = Number(id.slice(5))
    if (dialog === 'loadSlots') return openSlot(index)
    if (dialog === 'newSlots') {
      pendingSlot = index
      show('hero')
    }
    return
  }
  if (id.startsWith('class-')) {
    const classId = id.slice(6)
    if (dialog === 'class' && Object.hasOwn(classes, classId)) {
      pendingClass = classId
      show('difficulty')
    }
    return
  }
  if (id.startsWith('mode-')) {
    if (dialog !== 'difficulty' || !Object.hasOwn(modes,id.slice(5))) return
    pendingMode = id.slice(5)
    return openSlot(pendingSlot,pendingClass)
  }

  // Rebuild only the active view and retain the scroll position for repeat trades.
  const [verb,key] = id.split('-')
  if (verb === 'part') return show('part',key)
  if (verb === 'toggle' || (verb === 'improve' && key !== 'travel')) {
    if (game.outfit(key,verb === 'improve')) show('part',key)
    return
  }
  if (['store','take','sell','buy','make','tend'].includes(verb)) {
    const top = $('panel').scrollTop
    const ok = verb === 'make' ? makeSupply(game,key) :
      verb === 'tend' ? tend(game,key) : transfer(game,verb,key)
    if (ok) {
      show(dialog)
      $('panel').scrollTop = top
      const next = $('panel').querySelector('[data-action="' + id + '"]:enabled')
      if (next) {
        $('panel').querySelector('.pad-focus')?.classList.remove('pad-focus')
        next.classList.add('pad-focus')
        next.focus({preventScroll:true})
      }
    }
    return
  }
  if (verb === 'taste') {
    if (game.taste(key)) close()
    return
  }
  if (id === 'cast-line') {
    show('line')
    return
  }
  if (id === 'reel' && dialog === 'line') {
    if ($('float').classList.contains('bite') && catchFish(game)) close()
    return
  }
  if (id.startsWith('memory-')) {
    const index = Number(id.slice(7))
    if (dialog === 'journal' && keepers[index] && index <= game.s.unlocked) show('memory', index)
    return
  }
  if (id.startsWith('reply-')) {
    if (dialog !== 'friend' || !game.party.answer(id.slice(6))) return
    if (id === 'reply-join') close()
    else show('friend', id === 'reply-finish' ? 'finished' : undefined)
    return
  }
  if (id.startsWith('travel-')) return game.travel(Number(id.slice(7)))
  // Keep the active menu open after buying an upgrade or packing a meal.
  if (id.startsWith('brew-') || id === 'improve-travel' || id.startsWith('train-') || id.startsWith('fit-') ||
      id.startsWith('upgrade-') || id.startsWith('reinforce-') || id.startsWith('cook-') || id === 'crown') {
    const done = id.startsWith('brew-') ? game.brew(id.slice(5)) :
      id === 'improve-travel' ? game.improveTravel() :
      id.startsWith('train-') ? game.train(id.slice(6)) :
      id.startsWith('reinforce-') ? game.reinforce(id.slice(10)) :
      id.startsWith('fit-') ? game.buyFitting(id.slice(4)) : id === 'crown' ? game.crownArmor() :
      id.startsWith('cook-') ? game.cook(id.slice(5)) : game.upgrade(id.slice(8))
    if (done) {
      const top = $('panel').scrollTop
      if (dialog === 'weaponsmith') refreshGear()
      show(dialog)
      const next = $('panel').querySelector('[data-action="' + id + '"]:enabled')
      if ((usingPad || selectionMenus.includes(dialog)) && next) {
        $('panel').querySelector('.pad-focus')?.classList.remove('pad-focus')
        next.classList.add('pad-focus')
        if (!usingPad) next.focus()
      }
      const selected = id === 'crown' ? 'upgrade-astralMail' : id
      previewGear(next || $('panel').querySelector('[data-action="' + selected + '"]'))
      $('panel').scrollTop = top
      if (usingPad) $('panel').querySelector('.pad-focus')?.scrollIntoView({block: 'nearest'})
    }
    return
  }
  if (id.startsWith('plant-')) {
    if (plantCrop(game, id.slice(6))) show('cottage')
    return
  }
  if (id.startsWith('invite-')) {
    if (game.party.join(Number(id.slice(7)))) close()
    return
  }
  if (id.startsWith('snack-')) {
    if (game.eatFruit(id.slice(6))) close()
    return
  }
  if (id.startsWith('drink-')) {
    if (game.drink(id.slice(6))) close()
    return
  }
  if (id.startsWith('eat-')) {
    if (game.eatMeal(id.slice(4))) close()
    return
  }
  if (id.startsWith('power-')) {
    if (game.equipAbility(Number(id.slice(6)))) {
      close()
      toast(abilities[game.s.ability].name + ' equipped')
    }
    return
  }
  if (id.startsWith('hold-')) {
    const item = id.slice(5)
    game.select(game.slots.indexOf(item))
    close()
    toast(names[item] + ' equipped')
    return
  }
  if (id === 'remove-armor') {
    if (game.equipArmor(null)) {
      save()
      show('pack')
    }
    return
  }
  if (id.startsWith('wear-')) {
    if (game.equipArmor(id.slice(5))) {
      close()
      toast(names[game.s.equipped] + ' equipped')
    }
    return
  }
  if (id === 'sound' || Object.hasOwn(audio.levels, id)) return adjustAudio(id)

  switch (id) {
    case 'home-sleep':
      if (game.sleepAtHome()) close()
      break

    case 'expand-house':
      if (expandHouse(game)) show('cottage')
      break

    case 'pick-crop':
      if (collectCrop(game)) show('cottage')
      break

    case 'forge':
      if (game.craft('astralMail')) close()
      break

    case 'sleep':
    case 'rest':
      if (game.rest(id === 'sleep')) close()
      break

    case 'listen': {
      const i = dialog === 'fire' || dialog === 'room' ? game.s.companion : game.nearby()?.friendId
      if (voices[i]) show('voice', i)
      break
    }

    case 'replay':
      if (!restored(game.s, lastGate)) return
      storyFrame = 0
      show('ending')
      save()
      break

    case 'advance': {
      const ending = dialog === 'ending'
      if (++storyFrame < (ending ? homecoming : prologue).length) {
        show(dialog)
        save()
      } else if (ending) {
        show('home')
        save()
      } else close()
      break
    }

    case 'boy':
    case 'girl':
      if (dialog === 'hero') {
        pendingAvatar = id
        show('class')
      }
      break

    case 'resume':
      if (dialog === 'fireside') return show('fire')
      if (dialog === 'line') return show('fishing')
      if (dialog === 'difficulty') return show('class')
      if (dialog === 'room') {
        const home = interior.type === 'cottage'
        leaveRoom()
        return home ? show('cottage') : close()
      }
      if (interior) return show('room')
      if (dialog === 'part' || dialog === 'survival') return show('pack')
      if (dialog === 'garden') return show('cottage')
      if (dialog === 'harvest') return show('pack')
      if (dialog === 'voice') return show(game.nearby()?.type === 'fire' ? 'fire' : 'friend')
      if (dialog === 'opening' || dialog === 'memory') return show('journal')
      if (dialog === 'ending') {
        show('home')
        save()
        return
      }
      if (dialog === 'class') return show('hero')
      if (dialog === 'confirm' || dialog === 'hero') return show('newSlots')
      audio.play('back')
      close()
      break

    case 'new':
      show('newSlots')
      break

    case 'continue':
      show('loadSlots')
      break

    case 'reset':
      if (dialog === 'confirm') openSlot(pendingSlot, pendingClass)
      break

    case 'title':
      save()
      audio.play('back')
      showTitle()
      break

    case 'save':
      close()
      if (!lastSaveOK) return
      audio.play('save')
      toast('Game saved')
      break

    case 'ability':
      if (!game.useAbility()) toast(game.s.ability == null ? 'Defeat a guardian to unlock an ability' :
        'Ready in ' + Math.ceil(game.s.recovery) + 's')
      return

    case 'attack':
      game.attack()
      return

    case 'interact':
      game.interact()
      return

    case 'summon':
      if (dialog === 'craft' && game.awakenGuardian()) close()
      return

    case 'stay':
      if (game.stay()) close()
      return

    case 'ride':
      if (game.ride()) {
        if (dialog) close()
        toast(mounts[game.s.world] + ' • ' + (game.s.riding ? 'Riding' : 'Dismounted'))
      } else toast(mounts[game.s.world] ? 'Visit the stable first' : 'No horses in this world')
      return

    case 'dash':
      game.dodge(...movement())
      return

    case 'eat':
      close()
      game.select(4)
      break

    default:
      if (dialog === id)
        close()
      else
        show(id)
  }
}

// One listener handles buttons even when a dialog replaces its contents.
document.addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b) {
    if (e.target === $('overlay')) action('resume')
    return
  }
  if (b.dataset.language) {
    applyLanguage(b.dataset.language)
    return
  }
  const {slot, recipe, action: id} = b.dataset
  if (slot !== undefined) {
    game.select(+slot)
    return
  }

  if (recipe) {
    if (game.s.items[recipe]) {
      $('feedback').textContent = t('Already crafted.')
      audio.play('error')
      return
    }
    if (game.craft(recipe)) {
      close()
    } else {
      $('feedback').textContent = $('message').textContent
      audio.play('error')
    }
    return
  }
  if (id) action(id)
})

// Convert a screen tap to world coordinates to distinguish interaction from attack.
world.addEventListener('pointerdown', e => {
  if (!camera || dialog) return
  const pos = {
    x: e.clientX * camera.w / innerWidth + camera.x,
    y: e.clientY * camera.h / innerHeight + camera.y
  }
  const o = game.nearby()
  // An attendant standing on the step shares the building's entire touch target.
  const door = o && game.people.includes(o) && isShop(o.type) && game.s.objects.find(a => a.type === o.type)
  if (door && Math.abs(pos.x - door.x) < door.size / 2 && pos.y > door.y - door.size && pos.y < door.y + 10)
    return game.interact(o)
  if (
    o && Math.abs(pos.x - o.x) < o.size * 0.55 + 6 && pos.y > o.y - o.size - 10 && pos.y < o.y + 9)
    game.interact(o)
  else
    game.attack(pos)
})

const shortcuts = {
  KeyJ: 'companions',
  KeyC: 'craft',
  KeyB: 'pack',
  KeyM: 'map',
  KeyH: 'help',
  KeyQ: 'dash',
  KeyR: 'ride',
  KeyF: 'ability',
  Escape: 'settings'
}

// Leave browser shortcuts alone and route game keys to the active screen.
addEventListener('keydown', e => {
  if (!$('loading').hidden || e.ctrlKey || e.altKey || e.metaKey) return
  setControllerHints(false)
  const c = e.code
  if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault()

  // The game loop handles held keys independently of keyboard repeat speed.
  if (e.repeat) return
  if ((dialog === 'story' || dialog === 'ending') && (c === 'Enter' || c === 'Space')) {
    e.preventDefault()
    return action('advance')
  }
  if (dialog === 'title') {
    if (c === 'ArrowUp' || c === 'ArrowLeft' || c === 'KeyW') titleChoice(-1)
    if (c === 'ArrowDown' || c === 'ArrowRight' || c === 'KeyS') titleChoice(1)
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault()
      titleChoice().click()
    }
    if (c === 'KeyH') show('help')
    return
  }
  if (c === 'Escape' && dialog) return action('resume')
  if (dialog === 'line' && c === 'KeyE') return action('reel')
  if (dialog === 'room') {
    if (['KeyE','Enter','Space'].includes(c)) {
      e.preventDefault()
      action('room-use')
    }
    else keys.add(c)
    return
  }
  if (selectionMenus.includes(dialog)) {
    if (c.startsWith('Arrow')) {
      highlightChoice(c === 'ArrowUp' || c === 'ArrowLeft' ? -1 : 1)
      $('panel').querySelector('.pad-focus').focus()
    }
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault()
      const active = document.activeElement
      const choice = $('panel').contains(active) ? active : $('panel').querySelector('.pad-focus')
      choice?.click()
    }
    return
  }
  if (shortcuts[c] && (!dialog || dialog === shortcuts[c])) return action(shortcuts[c])
  if (dialog) return
  keys.add(c)
  if (/^Digit[1-9]$/.test(c)) game.select(Number(c.slice(-1)) - 1)
  if (c === 'KeyE') game.interact()
  if (c === 'Space') game.attack()
})

addEventListener('keyup', e => keys.delete(e.code))

// Clear touch movement when a menu opens or the pointer leaves the virtual stick.
function resetStick() {
  stickX = stickY = 0
  $('stick').firstChild.style.transform = ''
}

// Limit joystick input to a unit circle even when the pointer leaves the pad.
function stick(e) {
  const r = $('stick').getBoundingClientRect()
  let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1
  const len = Math.max(1, Math.hypot(x, y))
  stickX = x / len
  stickY = y / len
  $('stick').firstChild.style.transform = 'translate(' + stickX * 38 + 'px,' + stickY * 38 + 'px)'
}

// Track the same finger until release, even if it leaves the on-screen joystick.
$('stick').onpointerdown = e => {
  e.target.setPointerCapture(e.pointerId)
  stick(e)
}

$('stick').onpointermove = e => {
  if (e.target.hasPointerCapture(e.pointerId)) stick(e)
}

$('stick').onlostpointercapture = resetStick

addEventListener('resize', resize)
addEventListener('pagehide', save)

// Release held movement when focus changes before a keyup event arrives.
addEventListener('blur', () => {
  keys.clear()
  resetStick()
  save()
})

document.addEventListener('visibilitychange', () => {
  // Animation frames can stop as soon as the tab is hidden.
  audio.hidden = document.hidden
  audio.mix()
  if (document.hidden && !atTitle && !dialog) show('settings')
})

// Show shortcuts for the most recently used device.
function setControllerHints(enabled) {
  if (enabled === usingPad) return
  usingPad = enabled
  document.body.classList.toggle('gamepad', enabled)
  $('prompt').dataset.label = ''
  $('tip').hidden = true
  for (const hint of document.querySelectorAll('[data-pad]')) {
    hint.dataset.keyboard ??= hint.textContent
    hint.textContent = enabled ? hint.dataset.pad : t(hint.dataset.keyboard)
  }
  if (enabled && dialog && dialog !== 'title') highlightChoice()
}

addEventListener('pointerdown', () => setControllerHints(false), true)

// Keyboard and controller share the same visible focus on the title screen.
function titleChoice(step = 0) {
  if (step) audio.play('navigate')
  const choices = Array.from($('titleMenu').querySelectorAll('button:not([hidden])'))
  const index = Math.max(0, choices.indexOf(document.activeElement))
  const selected = choices[(index + step + choices.length) % choices.length]
  selected.focus()
  return selected
}

// Keep the initial selection on the safe choice in the new-game confirmation.
function highlightChoice(step = 0) {
  if (step) audio.play('navigate')
  const panel = $('panel')
  const buttons = Array.from(panel.querySelectorAll('.action:enabled, .recipe'))
  if (!buttons.length) return

  const current = panel.querySelector('.pad-focus')
  const initial = panel.querySelector('.chosen') ?? panel.querySelector('.primary') ?? buttons[0]
  const index = buttons.indexOf(current ?? initial)
  const next = buttons[(index + step + buttons.length) % buttons.length]
  current?.classList.remove('pad-focus')
  next.classList.add('pad-focus')
  previewGear(next)
  next.scrollIntoView({block: 'nearest'})
}

// Cycling gear must never consume food or place buildings.
function cycleGear(direction) {
  const gear = game.slots.filter(key => key !== 'berry' && game.s.items[key])
  const current = gear.indexOf(game.slots[game.s.slot])
  const next = gear[(current + direction + gear.length) % gear.length]
  game.select(game.slots.indexOf(next))
  toast(names[next])
}

// Poll while paused as well, so every dialog works without a keyboard.
function pollController(timestamp, dt) {
  if (!document.hasFocus()) {
    pad = {x: 0, y: 0}
    return
  }

  let pads
  try {
    pads = navigator.getGamepads?.() ?? []
  } catch {
    // Some browser contexts restrict access to gamepads.
    pads = []
  }
  pad = controller.read(pads, dialog, timestamp)
  if (pad.disconnected && usingPad) {
    setControllerHints(false)
    if (!dialog) show('settings')
    return
  }
  if (!pad.active) return
  if (!usingPad) audio.unlock()
  setControllerHints(true)
  if (dialog === 'title') {
    if (pad.step) titleChoice(pad.step)
    if (pad.command === 'confirmChoice') titleChoice().click()
    return
  }

  if (dialog) {
    if (pad.command === 'resume') return action('resume')
    if (dialog === 'room') {
      if (pad.command === 'confirmChoice') action('room-use')
      return
    }
    if (pad.command === 'confirmChoice') {
      const selected = $('panel').querySelector('.pad-focus')
      if (selected) selected.click()
      else close()
      return
    }
    if (pad.step) highlightChoice(pad.step)
    if (pad.scroll) $('panel').scrollTop += pad.scroll * dt * 500
    return
  }

  if (pad.command === 'next') cycleGear(1)
  else if (pad.command === 'previous') cycleGear(-1)
  else if (pad.command === 'berries') game.select(game.slots.indexOf('berry'))
  else if (pad.command) action(pad.command)
  else if (pad.interact) game.interact()
}

// Advance the simulation and render each frame unless a dialog is open.
function frame(timestamp) {
  // Cap long frames to prevent jumps when the tab regains focus.
  const dt = Math.min(0.04, (timestamp - last) / 1000)
  last = timestamp
  pollController(timestamp, dt)
  if (dialog === 'room') {
    const target = walkRoom(game.s, dt, ...movement(), usingPad)
    if (target) action(target)
  }
  if (!dialog) {
    now += dt
    game.update(
      dt, ...movement(),
      pad.run || keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stickX, stickY) > 0.9)
    // Only gathering repeats while held. Gates and menus require a fresh press.
    if (!dialog && !game.cool && (keys.has('KeyE') || (pad.gather && !pad.interact))) {
      const target = game.nearby()
      if (target && game.canGather(target)) game.interact(target)
    }
    if (!dialog && (keys.has('Space') || pad.attack)) game.attack()

    if (now > saveAt) {
      saveAt = now + 4
      save()
    }

    for (const a of fx) {
      a.life -= dt
      a.x += dt * a.vx
      a.y += dt * a.vy
      if (!a.text && !a.icon) a.vy += dt * 180
    }
    fx = fx.filter(a => a.life > 0)

    camera = paint(g, game, now, fx)
    hud()
  }

  audio.update(dialog ? null : game.s)
  requestAnimationFrame(frame)
}

// Wait for both sprites and text metrics before drawing the first frame.
$('loading').textContent = t('Loading Wild Portal…')
await Promise.all([loadArt(), loadRooms(), document.fonts.load('700 34px Pixel'), $('titleArt').decode()])
setup()
applyLanguage(language)
resize()
$('loading').hidden = true
showTitle()

requestAnimationFrame(frame)
