import {advanceStride, drawActor} from '../render/animation.js'
import {character, sprite, sprites} from '../render/art.js'
import {towns, services} from '../world/towns.js'
import {houseLevel, houseNames} from '../systems/cottage.js'
import {companions} from '../story/companions.js'
import {lodgeTalk} from '../story/bonds.js'
import {clamp, distance} from '../world/world.js'
import {t} from '../core/i18n.js'

// Room coordinates are transient. Saving indoors keeps the actual world and doorway.
const rooms = ['weaponsmith', 'armorer', 'alchemist', 'inn', 'stable', 'cottage']
const sheet = new Image()
sheet.src = new URL('../../assets/backgrounds/interiors.png', import.meta.url)

// Decode the interior sheet before the first room can open.
export const loadRooms = () => sheet.decode()

// Route businesses through the indoor scene while the cottage keeps its home menu.
export const isShop = id => rooms.includes(id) && id !== 'cottage'
export let interior = null

// Drop the temporary room state when returning to the outdoor map.
export function leaveRoom() {
  interior = null
}

// The service ID still goes through the normal door, inventory and currency checks.
export function startRoom(s, type) {
  const town = towns[s.world], home = type === 'cottage'
  const title = home ? houseNames[houseLevel(s)] : services[type] ||
    (type === 'armorer' ? 'Armorer' : 'Weaponsmith')
  const host = {
    weaponsmith: ['local3', 'Weaponsmith'],
    armorer: ['local1', 'Armorer'],
    alchemist: ['chemist' + s.world, town.alchemist],
    stable: [town.hostSkin, town.host],
    inn: [town.hostSkin, town.host]
  }[type]
  const targets = home ? [
    {id: 'home-sleep', label: 'Bed', x: 132, y: 244},
    {id: 'storage', label: 'Storage chest', x: 313, y: 223},
    {id: 'hearth', label: 'Cook', x: 466, y: 224}
  ] : [
    {id: type, label: host[1], skin: host[0], x: 254, y: 258},
    {id: 'neighbor', label: town.neighbor, skin: town.neighborSkin === host[0] ? 'local2' : town.neighborSkin,
      x: 480, y: 309}
  ]
  // Two guests fit beside the hearth while leaving the center aisle open.
  const guests = []
  if (home && houseLevel(s) === 3) {
    for (const i of companions.keys()) if (s.bonds[i]?.done) guests.push(i)
    if (s.companion != null) guests.unshift(...guests.splice(guests.indexOf(s.companion), 1))
    for (const [j, i] of guests.slice(0, 2).entries()) {
      targets.push({id: 'guest-' + i, friendId: i, label: companions[i].name,
        skin: 'friend' + i, x: j ? 464 : 162, y: 352})
    }
  } else if (home && s.companion != null) {
    targets.push({id: 'listen', label: companions[s.companion].name,
      skin: 'friend' + s.companion, x: 174, y: 344})
  }
  for (const actor of targets) actor.base = actor.x
  targets.push({id: 'resume', label: 'Leave room', x: 313, y: 404})
  interior = {title, type, targets, guests, cell: rooms.indexOf(type), time: 0, walk: 0,
    player: {...s.player, x: 313, y: 336, face: 'back'}}
  if (guests.length > 1) interior.chat = lodgeTalk(guests[0], guests[1])
}

// Rotate one seat after each exchange, keeping the visitor already on screen.
export function nextGuests() {
  const room = interior
  if (!room || room.guests.length <= 2) return
  const seats = room.targets.filter(a => a.friendId != null)
  const outgoing = room.guests.shift()
  room.guests.push(outgoing)
  const seat = seats.find(a => a.friendId === outgoing)
  const i = room.guests[1]
  Object.assign(seat, {id: 'guest-' + i, friendId: i, label: companions[i].name, skin: 'friend' + i})
  room.chat = lodgeTalk(room.guests[0], i)
  room.time = 0
  room.line = null
  room.goal = null
}

// Labels are also touch targets. Tapping one walks to the person or furniture first.
export function roomPanel() {
  return '<div id="room"><canvas width="1254" height="836"></canvas>' +
    (interior.chat ? '<div class="lodge-chat" aria-live="polite"></div>' : '') +
    interior.targets.map((a, i) => '<button class="room-target" data-action="approach-' +
      i + '">' + a.label + '</button>').join('') +
    '</div><div class="room-controls"><span>Walk with WASD, the left stick or a tap.</span>' +
    '<button class="action" data-action="room-use"></button></div>'
}

// Turn a tapped label into a walking destination and a pending interaction.
export function approach(index) {
  const target = interior.targets[index]
  if (target) interior.goal = target
}

// Connect the current room to its canvas and convert taps to floor coordinates.
export function enterRoom(s) {
  const room = document.getElementById('room')
  const canvas = room.querySelector('canvas')
  interior.g = canvas.getContext('2d')
  interior.caption = room.querySelector('.lodge-chat')
  interior.line = null
  interior.buttons = room.querySelectorAll('button')
  interior.use = document.querySelector('[data-action="room-use"]')
  canvas.onpointerdown = e => {
    const box = canvas.getBoundingClientRect()
    const point = {x: (e.clientX - box.left) * 627 / box.width, y: (e.clientY - box.top) * 418 / box.height}
    interior.goal = interior.targets.find(a => Math.abs(a.x - point.x) < 46 &&
      point.y > a.y - 90 && point.y < a.y + 12) ||
      {x: clamp(point.x, 81, 546), y: clamp(point.y, 251, 370)}
  }
  walkRoom(s, 0, 0, 0)
}

// Draw occupants from back to front, scaling both feet and shadows with distance.
function drawRoom(s) {
  const {g, cell, player, targets, time, walk, type} = interior
  g.setTransform(2, 0, 0, 2, 0, 0)
  g.imageSmoothingEnabled = false
  g.drawImage(sheet, cell % 2 * 627, Math.floor(cell / 2) * 418, 627, 418, 0, 0, 627, 418)
  // Keep the speaker and subtitle together at every screen size.
  if (interior.chat) {
    const line = Math.floor(time / 5) % interior.chat.length
    if (interior.line !== line) {
      const [id, words] = interior.chat[line]
      interior.line = line
      interior.caption.textContent = companions[id].name + ' · ' + t(words)
    }
  }
  // Firelight or cauldron light falls on the floor beneath the back wall.
  const light = [[304, 174], [316, 100], [123, 186], [415, 180], [242, 113], [461, 165]][cell]
  const glow = g.createRadialGradient(...light, 0, ...light, 152 + 5 * Math.sin(time * 6))
  glow.addColorStop(0, cell === 2 ? '#40fff559' : cell === 1 ? '#75baff40' : '#ffae384a')
  glow.addColorStop(1, '#ffc36300')
  g.fillStyle = glow
  g.fillRect(0, 0, 627, 418)
  if (type === 'stable') sprite(g, 'horse' + s.world, 408, 221, 110, true)
  const actors = targets.filter(a => a.skin).concat(player).sort((a, b) => a.y - b.y)
  for (const actor of actors) {
    const scale = 2.15 + (actor.y - 240) / 320
    g.save()
    g.translate(actor.x, actor.y)
    g.scale(scale, scale)
    g.fillStyle = '#100a2099'
    g.beginPath()
    g.ellipse(0, -1, 15, 3.5, 0, 0, Math.PI * 2)
    g.fill()
    if (actor === player) {
      character(g, {s: {...s, player: {...player, x: 0, y: 0}, riding: false, slot: 0}, walk}, time)
    } else {
      drawActor(g, sprites[actor.skin], actor.skin, 0, 0, 29, actor.stride ? actor.flip : actor.x > player.x,
        actor.stride, time)
    }
    g.restore()
  }
  for (const [i, a] of targets.entries()) {
    const b = interior.buttons[i]
    const height = a.skin ? 29 * sprites[a.skin].height / sprites[a.skin].width *
      (2.15 + (a.y - 240) / 320) + 9 : a.id === 'resume' ? 0 : 35
    b.style.left = (a.friendId != null ? a.x : (a.base ?? a.x)) / 6.27 + '%'
    b.style.top = (a.y - height) / 4.18 + '%'
    b.classList.toggle('near', interior.near === a)
    if (a.friendId != null) {
      b.classList.toggle('speaking', interior.chat?.[interior.line]?.[0] === a.friendId)
      if (b.textContent !== a.label) b.textContent = a.label
    }
  }
}

// A short approach radius lets people pause for conversation. The bottom
// threshold remains open while the furniture and side walls block movement.
export function walkRoom(s, dt, dx, dy, pad = false) {
  const room = interior, p = room.player
  room.time += dt
  if (dx || dy) room.goal = null
  // Never replace a guest while the player is approaching or talking to them.
  if (room.time >= 20 && !room.goal && room.near?.friendId == null) nextGuests()
  for (const a of room.targets) {
    if (!a.skin) continue
    const guest = a.friendId != null
    const goal = guest ? a.base + (a.base < 313 ? 1 : -1) * (31 - 43 * Math.cos(room.time * 0.63)) :
      a.base + Math.sin(room.time * 0.8 + a.base) * 18
    const step = distance(a, p) < 105 ? 0 : clamp(goal - a.x, -22 * dt, 22 * dt)
    a.x += step
    a.flip = guest ? step > 0 : step < 0
    a.stride = advanceStride(a.stride, Math.abs(step), 31)
  }
  const goal = room.goal
  if (goal) {
    dx = goal.x - p.x
    dy = goal.y - p.y
    if (Math.hypot(dx, dy) < (goal.id ? 78 : 6)) {
      room.goal = null
      dx = dy = 0
      if (goal.id) return goal.id
    }
  }
  const startX = p.x, startY = p.y
  const speed = 191 * dt / Math.max(1, Math.hypot(dx, dy))
  const x = clamp(p.x + dx * speed, 81, 546)
  const y = clamp(p.y + dy * speed, 251, Math.abs(x - 313) < 32 ? 409 : 370)
  // Allow movement around furniture while keeping a gap between characters.
  const free = (x, y) => !room.targets.some(a => a.skin && Math.hypot(a.x - x, (a.y - y) * 1.6) < 44)
  if (free(x, p.y)) p.x = x
  if (free(p.x, y)) p.y = y
  if (p.y > 398) return 'resume'
  if (dx || dy) p.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'front' : 'back')
  room.walk = advanceStride(room.walk, Math.hypot(p.x - startX, p.y - startY), 86)
  room.near = room.targets.filter(a => distance(p, a) < (a.id === 'resume' ? 52 : 94))
    .sort((a, b) => distance(p, a) - distance(p, b))[0]
  const label = room.near && (room.near.skin ? 'Talk to ' : '') + room.near.label
  const prompt = label ? (pad ? 'A' : 'E') + ' · ' + t(label) : t('Move closer to interact')
  if (room.use.textContent !== prompt) {
    room.use.disabled = !label
    room.use.textContent = prompt
  }
  drawRoom(s)
}
