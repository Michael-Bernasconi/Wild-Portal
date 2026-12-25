import {Game, newGame, maxHP, day, timeString, quest, recipes, names, slots, defense, wandUnlocked} from './game.js'
import {worlds, realm} from './realms.js'
import {shrinesFor, clamp} from './world.js'
import {loadArt, paint, drawMap, icons} from './art.js'
import {Controller} from './gamepad.js'
import {GameAudio} from './audio.js'

// Look up the fixed interface elements defined in index.html.
const $ = id => document.getElementById(id)
const world = $('world'), g = world.getContext('2d', {alpha: false})
const key = 'wild-portal-v1'

// Reuse the loaded sprites when building inventory and hotbar markup.
const img = k => '<img alt="" src="' + icons[k] + '">'
const keys = new Set()
const controller = new Controller()
const audio = new GameAudio()
let pad = {x: 0, y: 0}
let usingPad = false

let game, dialog = '', camera, now = 0, last = 0, fx = [], saveAt = 0, nextMap = 0, toastTime = 0
let stickX = 0, stickY = 0
let atTitle = true
let storyFrame = 0

// Captions follow the four panels in reading order, starting at the top left.
const prologue = [
  ['The Last Morning', 'Every morning, I rang the bell by the lake. That day, a violet star answered.'],
  ['The Rift', 'The sky tore open above the village. I heard our bell ringing back from the other side.'],
  ['Eight Gates', 'Eight stone rings spun around me. A voice whispered, “Mend the gates and you can go home.”'],
  ['Echo Cave', 'Cold stone beneath my cheek. A torch at my side. Far above me, the faint sound of a bell.']
]

// Read the save without advancing the world or overwriting it on the title screen.
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    if (data?.state?.player && data.state.items && Array.isArray(data.state.objects)) {
      audio.restore(data.sound, data.levels)
      return data.state
    }
  } catch {
    // A missing or unreadable save should never prevent a new game.
  }
  return null
}

// Store the master switch and individual volume levels alongside the current adventure.
function save() {
  if (atTitle) return
  try {
    localStorage.setItem(key, JSON.stringify({
      state: game.s, sound: audio.enabled, levels: audio.levels
    }))
  } catch {
    toast('Storage unavailable • Progress is temporary')
  }
}

// Unlock audio from real input even when the player usually uses a controller.
for (const event of ['pointerdown', 'pointerup', 'keydown']) {
  addEventListener(event, () => audio.unlock(), true)
}

// Use game time so messages stay visible while a menu is open.
function toast(text) {
  $('message').textContent = text
  $('message').hidden = false
  toastTime = now + 2.25
}

// Turn game events into sounds, particles, messages and dialogs.
function emit(type, data, extra) {
  if (type === 'save') return save()
  if (type === 'sound') return audio.play(data)
  if (type === 'panel') return show(data, extra)

  // A world change clears local effects and saves the new location without replaying the story.
  if (type === 'travel') {
    enterWorld(false)
    const region = realm(game.s.world)
    toast(game.s.world === 2 && !game.s.items.wand ? region.name + ' • Magic wand available in Crafting' : region.name)
    return
  }

  if (type === 'win') {
    audio.play('win')
    show('complete')
    save()
    return
  }

  if (type === 'message') toast(data)

  if (type === 'level') {
    audio.play('level')
    toast(
      'Level ' + data +
      (data === 2 ? ' • Longer dodge protection' : ' • Health and damage increased'))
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
    fx.push({text: extra, x: data.x, y: data.y - 62, vy: -24, vx: 0, color: '#91ffff', life: 0.95})
  }

  if (['loot', 'hurt', 'damage'].includes(type)) {
    const good = type === 'loot'

    // Eating berries and collecting resources share the same floating text effect.
    if (good) audio.play(data === game.s.player ? 'eat' : 'pickup')
    else audio.play(type === 'hurt' ? 'hit' : 'damage')

    fx.push({
      text: extra,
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
  const zoom = portrait ? innerWidth / 370 : Math.min(innerWidth / 620, innerHeight / 348)
  world.width = Math.round(innerWidth / zoom)
  world.height = Math.round(innerHeight / zoom)
}

// Build the meters and quick slots once the sprite sheets are ready.
function setup() {
  document.querySelectorAll('[data-icon]').forEach(i => i.src = icons[i.dataset.icon])
  $('meters').innerHTML =
    ['heart', 'food', 'energy']
      .map(
        (k, i) => '<div class="meter" title="' + ['Health', 'Hunger', 'Stamina'][i] + '">' +
          img(k) + '<div class="bar" style="--color:' + ['#ed4552', '#ffa53a', '#3faff4'][i] +
          '"><div id="bar' + i + '"></div><span id="num' + i + '"></span></div></div>')
      .join('')

  $('hotbar').innerHTML =
    slots
      .map(
        (k, i) => '<button data-slot="' + i + '" class="slot" aria-label="' + names[k] + '">' +
          img(k) + '<span>' + (i + 1) + '</span><b></b><i class="lock"></i></button>')
      .join('')

  // Show item names and crafting hints only on devices with hover.
  $('hotbar').onpointerover = e => {
    const slot = e.target.closest('.slot')
    if (!slot || e.pointerType === 'touch') return
    const k = slots[slot.dataset.slot]
    $('tip').textContent = names[k] + (recipes[k] && !game.s.items[k] ? ' • Craft' : '')
    $('tip').hidden = false
  }
  $('hotbar').onpointerleave = () => $('tip').hidden = true
}

let previousQuest = ''

// Refresh player stats and prompts each frame, with less frequent map updates.
function hud() {
  const s = game.s, p = s.player
  // Avoid replacing unchanged text on every frame.
  const label = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value
  }

  label('region', realm(s.world).name)
  label('level', 'Lv. ' + p.level)
  label('time', timeString(s))
  label('day', 'Day ' + day(s))
  $('clock').firstChild.style.filter =
    s.world === 3 || s.time % 1440 > 1140 || s.time % 1440 < 360 ? 'hue-rotate(175deg)' : ''

  ;[p.hp, p.food, p.energy].forEach((value, i) => {
    const max = i === 0 ? maxHP(p) : 100
    label('num' + i, Math.ceil(value) + ' / ' + max)
    $('bar' + i).style.width = Math.round(value / max * 100) + '%'
  })

  // Rebuild the quest panel only when its objectives or counters change.
  const [title, ...rows] = quest(s, usingPad)
  const str = title + rows.join()
  if (str !== previousQuest) {
    previousQuest = str
    $('quest').innerHTML = '<h2>' + title + '</h2>' +
      rows
        .map(
          ([text, count, done]) => '<div class="task ' + (done ? 'done' : '') + '">' +
            (text.startsWith('Gather') ? img(text.split(' ')[1]) : '') + text + '<b>' +
            (count || '') + '</b></div>')
        .join('')
  }

  Array.from($('hotbar').children).forEach((el, i) => {
    const k = slots[i]
    if (k === 'wand') el.hidden = !wandUnlocked(s)
    el.classList.toggle('selected', s.slot === i)
    el.querySelector('i').hidden = !recipes[k] || !!s.items[k]
    const b = el.querySelector('b')
    if (i === 4 && b.textContent !== String(s.items.berry)) b.textContent = s.items.berry
  })

  const target = game.nearby()
  $('prompt').hidden = !target
  if (target) {
    // Keep the prompt near the traveler as the camera shifts in the cave or at the peak.
    const offset = (p.y - camera.y) / world.height
    const horizontal = s.world === -1 ? (p.x - camera.x) / world.width : 0.5
    $('prompt').style.left = clamp(horizontal * 100, 19, 81) + '%'
    $('prompt').style.top = 'calc(' + offset * 100 + '% + 28px)'
    const text = game.prompt(target)
    if ($('prompt').dataset.label !== text) {
      $('prompt').dataset.label = text
      const crafting = target.type === 'portal' && s.stage === 0
      const key = crafting ? (usingPad ? '↑' : 'C') : (usingPad ? 'A' : 'E')
      $('prompt').innerHTML = '<kbd>' + key + '</kbd> ' + text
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
  dialog = 'title'
  keys.clear()
  resetStick()
  $('hud').hidden = true
  $('overlay').hidden = true
  $('titleScreen').hidden = false
  $('titleMenu').inert = false
  $('continueGame').hidden = !game
  $('titleMenu').querySelector('button:not([hidden])').focus()
}

// Start or resume the adventure and restart its ambient sounds and music.
function enterWorld(fresh) {
  if (fresh) game = new Game(newGame(undefined, -1), emit)
  atTitle = false
  fx = []
  nextMap = now
  saveAt = now + 4
  $('message').hidden = true
  $('titleScreen').hidden = true
  $('hud').hidden = false
  close()
  audio.resetScene()
  audio.play('start')
  // Keep the game paused in the cave until the last frame or Skip intro.
  if (fresh) {
    storyFrame = 0
    show('story')
  }
  if (usingPad && audio.enabled && audio.context?.state !== 'running') {
    toast('Click or press a key to enable audio')
  }
}

// Clear held keys before returning control to the player.
function close() {
  if (atTitle) return showTitle()
  $('overlay').hidden = true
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
    '<span>Summon Boss<small>' + realm(world).guardian + '</small></span>' +
    '<b>' + img('crystal') + ' ' + items.crystal + '/3</b></button>' +
    (ready ? '' : btn('map', 'Find crystals on the map'))
}

// Pause play and build the requested panel, optionally highlighting a recipe.
function show(id, focus) {
  keys.clear()
  resetStick()
  dialog = id
  $('tip').hidden = true
  if (id === 'death') audio.play('death')
  else if (id === 'obelisk') audio.play('portal')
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
    case 'story': {
      const [chapter, line] = prologue[storyFrame]
      const lastFrame = storyFrame === prologue.length - 1
      title = chapter
      body = '<div class="story-image frame-' + storyFrame + '"></div>' +
        '<p>' + line + '</p><div class="story-controls">' +
        '<span>' + (storyFrame + 1) + ' / ' + prologue.length + '</span>' +
        (lastFrame ? '' : btn('resume', 'Skip intro')) +
        btn('advance', lastFrame ? 'Wake up' : 'Next', true) + '</div>'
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
        btn('audio', 'Audio settings') + btn('help', 'How to play') +
        btn('save', 'Save game') + btn('title', 'Save & return to title') + btn('confirm', 'New game')
      break

    case 'audio':
      title = 'Audio settings'
      body = btn('sound', 'Sound • ' + (audio.enabled ? 'On' : 'Off')) +
        Object.keys(audio.levels).map(channel => btn(channel, volumeLabel(channel))).join('') +
        '<p>Select a channel to cycle its volume in 25% steps.</p>' +
        btn('settings', 'Back to pause menu')
      break

    case 'confirm':
      title = 'Start over?'
      body = '<p>Your adventure and progress in all eight worlds will be replaced.</p>' +
        btn('reset', 'Start new game') + btn(atTitle ? 'resume' : 'settings', 'Cancel', true)
      break

    case 'help':
      title = 'How to play'
      body =
        '<p>Take the torch in Echo Cave and look for the chest before heading north. Mine copper and iron with a pickaxe. Change armor in the backpack.</p>' +
        '<p>Bring three crystals to a portal, open Crafting and choose Summon Boss. Break the blue shield and dodge the red attack zones. The shield returns once at half health. Defeat the guardian and stabilize the gate to unlock the next world.</p>' +
        [
          ['Move', 'WASD / Arrows'], ['Sprint', 'Shift'], ['Dodge', 'Q'],
          ['Interact / Gather', 'E / Click nearby'], ['Attack', 'Space / Click'],
          ['Quick slots', '1 – 9'], ['Backpack / Craft', 'B / C'], ['Map / Help', 'M / H'],
          ['Pause / Back', 'Esc']
        ].map(a => row(...a))
          .join('') +
        '<h3>Xbox controller</h3>' +
        [
          ['Move', 'Left stick'], ['Sprint', 'LT / Hold LS'], ['Dodge', 'B'],
          ['Interact / Gather', 'A'], ['Attack', 'X / RT'], ['Switch gear', 'LB / RB'],
          ['Backpack', 'Y'], ['Craft', 'D-pad ↑'], ['Eat berries', 'D-pad ↓'],
          ['Map / Pause', 'View / Menu'], ['Help', 'Press RS'], ['Navigate', 'D-pad / Left stick'],
          ['Select / Back', 'A / B'], ['Scroll', 'Right stick']
        ].map(a => row(...a)).join('') +
        '<p>Hold E or A to gather. Eat berries to restore hunger and health. In Frost Reach, craft the magic wand. Click or tap to aim, or hold Attack to target the nearest enemy. Sidestep red lines before guardians fire.</p>' +
        btn('resume', atTitle ? 'Back to title' : 'Back to the game', true)
      break

    case 'pack':
      title = img('pack') + 'Backpack'
      body = row('Level ' + p.level, p.xp + ' / ' + 45 * p.level + ' XP') +
        inventory.map(k => row(img(k) + names[k], bag[k])).join('') + '<p>Gear</p>' +
        ['axe', 'pick', 'sword', 'torch', 'wand']
          .filter(k => bag[k])
          .map(k => row(img(k) + names[k], slots[s.slot] === k ? 'Held' : 'Ready'))
          .join('') +
        Object.keys(defense).filter(k => bag[k])
          .map(k => btn('wear-' + k, img(k) + names[k] + ' • ' + defense[k] + '% • ' +
            (s.equipped === k ? 'Equipped' : 'Equip')))
          .join('') +
        (bag.berry ? btn('eat', 'Eat berries • +25 HP, +32 hunger') : '') +
        btn('craft', 'Crafting', true)
      break

    // Include ore in both the displayed cost and the affordability check.
    case 'craft':
      title = img('craft') + 'Crafting'
      body = summonOption() + '<div class="materials">' +
        inventory.slice(0, 4).map(k =>
          '<span>' + img(k) + ' ' + bag[k] + ' ' + names[k] + '</span>').join('') + '</div>' +
        Object.entries(recipes)
          .filter(([k]) => k !== 'wand' || wandUnlocked(s))
          .map(([k, [w, r, info, ore, cost]]) => {
            const ready = bag.wood >= w && bag.stone >= r && (!ore || bag[ore] >= cost)
            const price = w + img('wood') + ' ' + r + img('stone') + (ore ? ' ' + cost + img(ore) : '')
            return '<button class="recipe ' + (k === focus ? 'chosen' : '') + '" data-recipe="' +
              k + '">' + img(k) + '<div>' + names[k] + '<small>' + info +
              '</small></div><b class="' + (ready ? 'ok' : '') + '">' +
              (bag[k] ? 'Owned' : price) + '</b></button>'
          })
          .join('') +
        '<p id="feedback" role="status"></p>'
      break

    case 'map':
      title = img('map') + region.name
      body = '<canvas id="atlas" width="434" height="434"></canvas>' + places +
        '<p>' + region.guide + '</p>' +
        (s.world === -1 ? '' : '<p>You are the white arrow. Red dots mark hostile creatures.</p>' +
          btn('worlds', 'World travel'))
      break

    case 'sign':
      title = 'Trail marker'
      body =
        '<p>' + region.guide + '</p>' +
        places + btn('map', 'View map', true)
      break

    case 'obelisk':
      title = 'Ancient inscription'
      body =
        '<p>“We were the Keepers. When the seams between worlds began to tear, we bound this gate with three lights.”</p>' +
        '<p>' + region.guardian + ' guards this gate. Bring three crystals to the portal and choose Summon Boss in Crafting.</p>'
      break

    case 'death':
      title = 'You fell in battle'
      body = '<p>You wake at your checkpoint. Your supplies and crystals are safe.</p>' +
        btn('resume', 'Try again', true)
      break

    // The final guardian replaces the next destination with the story ending.
    case 'complete': {
      const next = worlds[s.world + 1]
      title = next ? region.name + ' restored' : 'The bell rings again'
      body = next
        ? '<p>The rift closes. Through the gate you see ' + next.name + '.</p><p>' + next.guide +
          '</p>' + btn('travel-' + (s.world + 1), 'Enter ' + next.name, true)
        : '<p>The last star falls into place. Across the lake, the village bell answers. The path home is open, and the eight worlds are safe.</p>' +
          row('Gates restored', '8 / 8') + row('Days traveled', day(s))
      body += btn('worlds', 'World travel') + btn('resume', 'Keep exploring')
      break
    }
  }

  $('panel').classList.toggle('story', id === 'story')
  $('panel').innerHTML =
    '<button data-action="resume" class="close" aria-label="Close">×</button><h2 id="heading">' +
    title + '</h2>' + body
  $('panel').scrollTop = 0
  $('titleMenu').inert = true
  $('overlay').hidden = false
  if (id === 'map') drawMap($('atlas'), s, true)
  if (usingPad) highlightChoice()
  // Enter activates the summon button when Crafting was opened at a ready gate.
  else if (id === 'craft' && !focus) $('panel').querySelector('.summon:enabled')?.focus()
  if (focus) $('panel').querySelector('.chosen')?.scrollIntoView({block: 'nearest'})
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
    button.textContent = 'Sound • ' + (audio.enabled ? 'On' : 'Off')
  } else {
    // Wrap from 100% to 0% so one button can cycle through all five levels.
    audio.levels[id] = (audio.levels[id] + 25) % 125
    button.textContent = volumeLabel(id)
  }
  audio.mix()
  audio.play('select')
  save()
}

// Route button presses and keyboard shortcuts through the same actions.
function action(id) {
  if (id.startsWith('travel-')) return game.travel(Number(id.slice(7)))
  if (id.startsWith('wear-')) {
    if (game.equipArmor(id.slice(5))) {
      close()
      toast(names[game.s.equipped] + ' equipped')
    }
    return
  }
  if (id === 'sound' || Object.hasOwn(audio.levels, id)) return adjustAudio(id)

  switch (id) {
    case 'advance':
      if (++storyFrame < prologue.length) show('story')
      else close()
      break

    case 'resume':
      audio.play('back')
      close()
      break

    case 'new':
      if (game) show('confirm')
      else enterWorld(true)
      break

    case 'continue':
    case 'reset':
      enterWorld(id === 'reset')
      break

    case 'title':
      save()
      audio.play('back')
      showTitle()
      break

    case 'save':
      close()
      audio.play('save')
      toast('Game saved')
      break

    case 'attack':
      game.attack()
      return

    case 'interact':
      game.interact()
      return

    case 'summon':
      if (dialog === 'craft' && game.awakenGuardian()) close()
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
    if (e.target === $('overlay')) close()
    return
  }
  const {slot, recipe, action: id} = b.dataset
  if (slot !== undefined) {
    game.select(+slot)
    return
  }

  if (recipe) {
    if (game.s.items[recipe]) {
      $('feedback').textContent = 'Already crafted.'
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
    x: e.clientX * world.width / innerWidth + camera.x,
    y: e.clientY * world.height / innerHeight + camera.y
  }
  const o = game.nearby()
  if (
    o && Math.abs(pos.x - o.x) < o.size * 0.55 + 6 && pos.y > o.y - o.size - 10 && pos.y < o.y + 9)
    game.interact(o)
  else
    game.attack(pos)
})

const shortcuts = {
  KeyC: 'craft',
  KeyB: 'pack',
  KeyM: 'map',
  KeyH: 'help',
  KeyQ: 'dash',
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
  if (dialog === 'story' && (c === 'Enter' || c === 'Space')) {
    e.preventDefault()
    return action('advance')
  }
  if (dialog === 'title') {
    if (c === 'ArrowUp' || c === 'KeyW') titleChoice(-1)
    if (c === 'ArrowDown' || c === 'KeyS') titleChoice(1)
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault()
      titleChoice().click()
    }
    if (c === 'KeyH') show('help')
    return
  }
  if (c === 'Escape' && dialog) return action('resume')
  if (atTitle && dialog === 'confirm') {
    if (c === 'ArrowUp' || c === 'ArrowDown') {
      highlightChoice(c === 'ArrowUp' ? -1 : 1)
      $('panel').querySelector('.pad-focus').focus()
    }
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault()
      const active = document.activeElement
      const choice = $('panel').contains(active) ? active : $('panel').querySelector('.primary')
      choice.click()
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
  if (document.hidden && !dialog) show('settings')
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
    hint.textContent = enabled ? hint.dataset.pad : hint.dataset.keyboard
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
  if (step) next.scrollIntoView({block: 'nearest'})
}

// Cycling gear must never consume food or place buildings.
function cycleGear(direction) {
  const gear = slots.filter(key => key !== 'berry' && game.s.items[key])
  const current = gear.indexOf(slots[game.s.slot])
  const next = gear[(current + direction + gear.length) % gear.length]
  game.select(slots.indexOf(next))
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
  else if (pad.command === 'berries') game.select(slots.indexOf('berry'))
  else if (pad.command) action(pad.command)
  else if (pad.interact) game.interact()
}

// Advance the simulation and render each frame unless a dialog is open.
function frame(timestamp) {
  // Cap long frames to prevent jumps when the tab regains focus.
  const dt = Math.min(0.04, (timestamp - last) / 1000)
  last = timestamp
  pollController(timestamp, dt)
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
      if (!a.text) a.vy += dt * 180
    }
    fx = fx.filter(a => a.life > 0)

    camera = paint(g, game, now, fx)
    hud()
  }

  audio.update(dialog ? null : game.s)
  requestAnimationFrame(frame)
}

// Wait for both sprites and text metrics before drawing the first frame.
await Promise.all([loadArt(), document.fonts.load('700 34px Pixel'), $('titleArt').decode()])
const saved = load()
if (saved) game = new Game(saved, emit)
setup()
resize()
$('loading').hidden = true
showTitle()

requestAnimationFrame(frame)
