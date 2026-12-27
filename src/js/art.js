import {errandMarker} from './errands.js'
import {drawSignature, warning} from './signatures.js'
import {houseArt, houseLevel} from './cottage.js'
import {drawWeather} from './weather.js'
import {realm, worlds, activeHazard} from './realms.js'
import {terrain, islandMask, traceRoutes} from './terrain.js'
import {river, width, gateFor, bridgesFor, eastWest, branchesFor, summit, peakTrail, secretPath, laneY, outpostFor, limit, clamp} from './world.js'
import {companions, progress, questActors} from './companions.js'
import {services} from './towns.js'
import {parts} from './equipment.js'
import {regional, reinforcement} from './materials.js'
import {visiblePatch, catches} from './survival.js'
import {activeTonic, flora, potions} from './harvest.js'
import {profile} from './classes.js'
import {activeFriend, friendBonus} from './training.js'
import {abilities, armor, fitted, weapons} from './rewards.js'
import {gearTexture, drawCrown, crystalGlow} from './gear.js'
import {drawAscent, drawChest, drawTrail, mapTrail} from './treasure.js'
import {warnGuardian, guardianPose, strikeEffect, barrier} from './guardian.js'
import {drawBolt, drawVolley, wandSprite, chargeTime} from './magic.js'

export const sprites = {}
export const icons = {}
const caveArt = new Image()
const shadow = document.createElement('canvas')

// Cut a sprite sheet into canvas images and matching icons for the interface.
async function load(file, defs) {
  const img = new Image()
  img.src = new URL('../assets/sprites/' + file + '.png', import.meta.url)
  await img.decode()
  for (const [key, [x, y, w, h]] of Object.entries(defs)) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', {willReadFrequently: true})
    g.drawImage(img, x, y, w, h, 0, 0, w, h)

    // Keep hard contours when scaling the individual sprites.
    const raw = g.getImageData(0, 0, w, h)
    for (let i = 3; i < raw.data.length; i += 4) raw.data[i] = raw.data[i] > 133 ? 255 : 0
    g.putImageData(raw, 0, 0)
    const result = document.createElement('canvas')
    // Keep fine roof tiles and window trim when the player approaches a house.
    const scale = ['villages', 'outposts', 'cottage'].includes(file) ? 0.84 : 0.4
    result.width = Math.round(w * scale)
    result.height = Math.round(h * scale)
    const ctx = result.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(c, 0, 0, result.width, result.height)
    sprites[key] = result
    icons[key] = result.toDataURL()
  }
}

// Tint the violet energy and rune highlights once, preserving the stone arch and vines.
function portalSprite(color) {
  const c = document.createElement('canvas')
  c.width = sprites.portal.width
  c.height = sprites.portal.height
  const g = c.getContext('2d')
  g.drawImage(sprites.portal, 0, 0)
  const pixels = g.getImageData(0, 0, c.width, c.height)
  const rgb = color.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const low = data[i + 1], high = data[i + 2]
    if (high <= low + 9 || data[i] <= low || data[i] > high) continue
    const mix = Math.min(1, (high - low - 9) / 32)
    for (let channel = 0; channel < 3; channel++) {
      const tint = low + (high - low) * rgb[channel]
      data[i + channel] += (tint - data[i + channel]) * mix
    }
  }
  g.putImageData(pixels, 0, 0)
  return c
}

// Convert a four-by-four sheet into source rectangles without rounding across cell boundaries.
function iconGrid(names) {
  const cells = {}
  names.forEach((name, i) => {
    cells[name] = [Math.floor(i % 4 * 313.5), Math.floor(Math.floor(i / 4) * 313.5), 313, 313]
  })
  return cells
}

// Small, high-contrast flasks stay legible in the backpack and on the HUD timer.
function tonicIcon(liquid, shade) {
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const g = c.getContext('2d')
  const colors = {k: '#161328', b: '#c27a44', y: '#ffe28f', w: '#fffaff', g: '#bbc6ec', l: liquid, s: shade}
  const rows = [
    '.....kkkkkk.....', '.....kybbbk.....', '....kwwggggk....', '.....kw..gk.....',
    '.....kw..gk.....', '....kwg..ggk....', '...kwg....ggk...', '..kwg......ggk..',
    '..kglwwwllllgk..', '..klwwllllllsk..', '..klwllllllssk..', '..kgllllllssgk..',
    '...kglllsssgk...', '....kggssggk....', '.....kkkkkk.....'
  ]
  rows.forEach((row, y) => [...row].forEach((value, x) => {
    if (value === '.') return
    g.fillStyle = colors[value]
    g.fillRect(x, y, 1, 1)
  }))
  return c
}

// Load all sheets in parallel using source rectangles in pixels.
export async function loadArt() {
  const itemDefs = iconGrid([
    'fist', 'axe', 'pick', 'sword', 'berry', 'wood', 'stone', 'armor',
    'pack', 'craft', 'map', 'settings', 'heart', 'energy', 'food', 'sun'
  ])
  // The atlas follows campaign order, then the seven recipes and the cooking pot.
  const rewardDefs = iconGrid([
    'relic0', 'relic1', 'relic2', 'relic3', 'relic4', 'relic5', 'relic6', 'relic7',
    'honey', 'meat', 'spice', 'herbs', 'mushroomDish', 'salt', 'fruit', 'pot'
  ])
  caveArt.src = new URL('../assets/backgrounds/cave.png', import.meta.url)
  await Promise.all([
    caveArt.decode(),
    // Keep every construction stage anchored at the front step.
    load('cottage', {
      cottage0: [38, 235, 440, 223], cottage1: [550, 32, 440, 426], cottage2: [1054, 32, 450, 426],
      cottage3: [32, 578, 443, 407], cottage4: [514, 578, 492, 407], cottage5: [1030, 516, 489, 475]
    }),
    load('summit', {summit: [0, 0, 1536, 1024]}),
    load('rewards', rewardDefs),
    load('classes', {
      friend8: [289, 16, 352, 494], friend9: [893, 46, 332, 464],
      hammer: [169, 600, 256, 383], staff: [675, 534, 186, 469], dagger: [1158, 591, 162, 387]
    }),
    load('keepers', {
      keeper0: [98, 25, 282, 416], keeper1: [497, 20, 302, 421],
      keeper2: [958, 20, 292, 421], keeper3: [1392, 17, 308, 424],
      keeper4: [71, 455, 330, 426], keeper5: [510, 452, 304, 429],
      keeper6: [959, 457, 285, 424], keeper7: [1387, 458, 304, 423]
    }),
    load('companions', {
      friend0: [27, 9, 410, 418], friend1: [476, 17, 369, 400],
      friend2: [896, 52, 402, 375], friend3: [1317, 45, 457, 308],
      friend4: [11, 460, 464, 401], friend5: [477, 522, 375, 337],
      friend6: [918, 473, 356, 361], friend7: [1340, 445, 433, 431]
    }),
    load('kit', iconGrid(['helm','gloves','boots','shield','cape','ring','amulet','rod',
      'trout','koi','toadstool','comb','hive','can','compost','bloom'])),
    load('harvest', iconGrid(flora.flatMap(f => [f.fruitKey, f.herbKey]))),
    load('materials', iconGrid(regional.flatMap(m => [m.wood, m.stone]))),
    load('outposts', iconGrid(worlds.flatMap((_, i) =>
      ['alchemist' + i, outpostFor(i).service + i]))),
    // Trim each character to its boots to keep the feet on the same lane.
    load('residents', {
      horse1: [12, 16, 292, 245], horse3: [322, 16, 296, 246],
      horse5: [640, 16, 294, 246], horse7: [944, 15, 299, 247],
      chemist0: [50, 315, 222, 299], chemist1: [370, 306, 198, 308],
      chemist2: [662, 306, 229, 308], chemist3: [960, 291, 260, 326],
      chemist4: [45, 621, 229, 308], chemist5: [370, 625, 196, 307],
      chemist6: [660, 625, 233, 304], chemist7: [960, 634, 230, 296],
      local0: [47, 945, 224, 298], local1: [368, 942, 202, 301],
      local2: [656, 942, 242, 301], local3: [987, 942, 222, 301]
    }),
    load('villages', iconGrid(worlds.flatMap((_, i) => ['weaponsmith' + i, 'armorer' + i]))),
    load('workshops', {
      astralMail: [8, 719, 370, 343], meal: [384, 702, 327, 360],
      gold: [722, 732, 351, 299], relic: [1083, 710, 365, 356]
    }),
    load('gear', {
      torch: [120, 17, 190, 389], copperMail: [450, 76, 354, 296],
      ironMail: [853, 77, 359, 304], copper: [37, 470, 348, 308],
      iron: [445, 466, 359, 311], logs: [846, 480, 378, 294],
      lava: [31, 882, 358, 312], acid: [431, 885, 375, 317], coil: [853, 832, 360, 344]
    }),
    load('fauna', {
      scorpion: [8, 17, 294, 279], jackal: [320, 34, 296, 256],
      snowFox: [640, 53, 291, 237], iceBear: [940, 22, 307, 264],
      shadowBat: [2, 332, 306, 260], panther: [316, 340, 306, 248],
      magmaLizard: [630, 380, 304, 202], lavaRhino: [938, 307, 314, 275],
      mutantFrog: [10, 665, 301, 228], toxicBoar: [315, 632, 308, 265],
      mechSpider: [632, 643, 302, 250], cyberWolf: [945, 634, 304, 259],
      starRay: [4, 957, 298, 275], wingedStag: [318, 933, 304, 310],
      caveBat: [635, 994, 298, 188]
    }),
    load('biomes', {
      cactus: [44, 9, 224, 301], palm: [330, 0, 283, 311],
      snowPine: [650, 0, 262, 303], ice: [942, 0, 312, 300],
      deadTree: [11, 317, 299, 298], fungus: [313, 315, 308, 300],
      emberTree: [624, 311, 314, 304], basalt: [949, 312, 294, 307],
      willow: [0, 620, 311, 312], barrels: [317, 631, 269, 301],
      factory: [640, 621, 280, 309], pylon: [958, 623, 255, 308],
      sakura: [0, 937, 312, 308], amethyst: [317, 939, 304, 292],
      cave: [623, 943, 315, 296]
    }),
    load('items', itemDefs), load('forest', {
      oak: [8, 5, 398, 381],
      pine: [480, 6, 290, 380],
      elm: [844, 6, 401, 380],
      rock: [9, 495, 377, 275],
      portal: [398, 395, 454, 422],
      obelisk: [908, 427, 278, 363],
      bush: [10, 887, 380, 313],
      crystal: [432, 852, 372, 355],
      sign: [912, 879, 298, 331]
    }),
    // Center both travelers on their boots to share equipment and movement anchors.
    load('traveler-girl', {
      'girl-front': [149, 32, 442, 609],
      'girl-right': [826, 32, 476, 609],
      'girl-back': [1585, 32, 428, 609],
      'girl-portrait': [197, 34, 366, 366]
    }),
    load('traveler', {
      'boy-front': [74, 22, 266, 367],
      'boy-right': [457, 27, 287, 362],
      'boy-back': [912, 28, 246, 361],
      slime: [90, 605, 230, 178],
      wolf: [400, 520, 396, 264],
      boss: [808, 420, 441, 383],
      tent: [19, 905, 385, 302],
      fire: [479, 896, 300, 324],
      mushroom: [898, 954, 265, 251],
      'boy-portrait': [96, 18, 225, 230]
    })
  ])
  // Local catches share two silhouettes, with distinct scales in every region.
  for (const [i,key] of Object.keys(catches).entries()) {
    const source = sprites[i % 2 ? 'koi' : 'trout']
    const fish = document.createElement('canvas')
    fish.width = source.width
    fish.height = source.height
    const ctx = fish.getContext('2d')
    ctx.filter = 'hue-rotate(' + Math.floor(i / 2) * 80 + 'deg)'
    ctx.drawImage(source,0,0)
    sprites[key] = fish
    icons[key] = fish.toDataURL()
  }
  for (const [key,base] of Object.entries({seeds: 'berry', moonstone: 'relic3'})) {
    sprites[key] = sprites[base]
    icons[key] = icons[base]
  }
  // A brown cap distinguishes the edible variety from the red poison cap.
  const cap = sprites.cap = document.createElement('canvas')
  cap.width = cap.height = 96
  const capArt = cap.getContext('2d')
  capArt.filter = 'sepia(1) saturate(1.7)'
  capArt.drawImage(sprites.mushroom, 0, 0, 96, 96)
  icons.cap = cap.toDataURL()
  sprites.wand = wandSprite()
  icons.wand = sprites.wand.toDataURL()
  for (const [key, recipe] of Object.entries(potions))
    icons['tonic-' + key] = tonicIcon(recipe.color, '#593273').toDataURL()
  for (const [index, region] of worlds.entries()) {
    const key = 'portal' + index
    sprites[key] = portalSprite(region.gate.color)
    icons[key] = sprites[key].toDataURL()
  }
}

const round = Math.round

// Build each finish only on first use. Saving, previewing and switching worlds
// all read the same rank, with the original sprite reserved for plain items.
export function gearKey(s, key, level = s?.upgrades?.[key] || 0, crowned = s?.crowned, rank) {
  // Color each accessory once per rarity, then share it between the doll and world.
  if (Object.hasOwn(parts,key)) {
    const rank = s?.player.worn?.[key]
    if (!rank || rank === 1) return key
    const id = key + '-' + rank
    if (!sprites[id]) {
      const c = document.createElement('canvas')
      c.width = c.height = 112
      const ctx = c.getContext('2d')
      ctx.drawImage(sprites[key],0,0,112,112)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = ['','','#44e08f55','#569aff66','#c253ff60','#ffa62572','#ff274467'][rank]
      ctx.fillRect(0,0,112,112)
      sprites[id] = c
      icons[id] = c.toDataURL()
    }
    return id
  }
  const suit = !!armor[key]
  if (!s || (!suit && !weapons[key])) return key
  const crown = key === 'astralMail' && crowned
  const accent = s.fittings && fitted(s, suit ? 'ward' : 'edge') ? worlds[s.world].gate.color : ''
  const inlay = worlds[(rank ?? reinforcement(s, key)) - 1]?.gate.color
  if (!level && !crown && !accent && !inlay) return key
  const variant = key + '+' + level + (crown ? '-crown' : '') + accent + (inlay ? '-rim' + inlay : '')
  if (!sprites[variant]) {
    sprites[variant] = gearTexture(sprites[key], key, level, suit, accent, crown, inlay)
    icons[variant] = sprites[variant].toDataURL()
  }
  return variant
}

// Ground shadows and attack warnings share the same filled shape.
function ellipse(g, x, y, w, h, color) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  g.fill()
}

// Anchor sprites at the bottom center so animation keeps their feet in place.
export function sprite(g, key, x, y, size, flip = false, squash = 0) {
  const img = sprites[key], w = round(size), h = round(w * img.height / img.width) - squash
  g.save()
  g.translate(round(x), round(y))
  if (flip) g.scale(-1, 1)
  g.drawImage(img, -round(w / 2), -h, w, h)
  g.restore()
}

// Fade a light source smoothly to transparent at the edge of its radius.
function glow(g, x, y, r, color) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'transparent')
  g.fillStyle = gradient
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

// Bright particles briefly expand into a cross-shaped glint.
function mote(g, x, y, c, a) {
  g.globalAlpha = a
  g.fillStyle = c
  g.fillRect(round(x), round(y), 1, 1)
  if (a > 0.8) {
    g.globalAlpha = a * 0.55
    g.fillRect(round(x) - 1, round(y), 3, 1)
    g.fillRect(round(x), round(y) - 1, 1, 3)
  }
  g.globalAlpha = 1
}

// Fade scenery that hides the player and add particles to glowing objects.
function drawObject(g, o, p, t, time, index) {
  const {type: k, size: w, x, y} = o
  if (k === 'exit') return
  if (k === 'forage') {
    sprite(g, o.skin, x, y, w)
    mote(g, x + 7, y - 22, '#fff3a2', 0.6 + Math.sin(t * 3 + x) * 0.39)
    return
  }
  if (k === 'chest') {
    if (!o.opened || o.flash > 0) glow(g, x, y - 15, 32, '#ffc53777')
    return drawChest(g, o, t)
  }
  // Use the simulation clock so the bright phase matches the damage window.
  if (k === 'meteor' || k === 'coil') {
    const active = activeHazard(k, time)
    const color = k === 'coil' ? '#45eaff' : '#ffe59e'
    if (k === 'coil') {
      g.globalAlpha = active ? 1 : 0.4
      sprite(g, k, x, y, w)
      g.globalAlpha = 1
    }
    ellipse(g, x, y - 15, 22, 22, color + (active ? '80' : '20'))
    g.strokeStyle = color
    if (active || k === 'meteor') g.stroke()
    if (k === 'meteor') {
      const drop = Math.max(0, 3.8 - time % 5)
      glow(g, x, y - 15 - drop * 34, active ? 43 : 14, color)
      mote(g, x, y - 15 - drop * 34, '#ffffff', 1)
    }
    return
  }
  if (k === 'mountain') {
    sprite(g, o.skin || 'rock', x, y, w, false, -24)
    return
  }
  if (o.depleted) {
    sprite(g, 'rock', x, y, 22)
    return
  }
  if (o.flash > 0) g.translate(Math.sin(t * 60) * 2, 0)
  if (p.y < y && p.y > y - w && Math.abs(p.x - x) < w * 0.45) g.globalAlpha = 0.48
  sprite(g, k === 'portal' ? 'portal' + index : o.skin || k, x, y, w)
  if (k === 'torch') glow(g, x, y - 21, 21, '#ffb338cc')
  g.globalAlpha = 1
  if (o.damaged) {
    g.fillStyle = '#18202a'
    g.fillRect(x - 9, y + 2, 18, 4)
    g.fillStyle = '#ffc554'
    g.fillRect(x - 8, y + 3, 8, 2)
  }
  const magic = k === 'portal' || k === 'crystal' || k === 'fire'
  if (magic) {
    const c = k === 'portal' ? gateFor(index).color : k === 'fire' ? '#ff8b21' : '#4aefff'
    g.globalCompositeOperation = 'lighter'
    glow(g, x, y - w * 0.5, w * 0.66, c + '36')
    for (let i = 0; i < 32; i++) {
      const u = (i * 0.137 + t * 0.24) % 1
      mote(
        g, x + Math.sin(i * 37) * w * 0.57 + 4 * Math.sin(i + u * 5), y - w * u * 1.14, c,
        Math.sin(u * Math.PI))
    }
    if (k === 'portal')
      for (let i = 0; i < 12; i++) {
        const u = t * 1.3 + i * 0.524
        mote(
          g, x + Math.cos(u) * (11 + i * 1.3), y - 54 + Math.sin(u) * (11 + i * 1.3), o.restored ? '#ffe082' : c,
          0.88)
      }
  }
}

// The rider follows the saddle while the forelegs and hind legs alternate.
function drawMount(g, game, stride) {
  const {world, player} = game.s
  const horse = sprites['horse' + world], w = horse.width, h = horse.height
  const joint = round(h * 0.75), lift = round(Math.abs(stride) * 2)
  g.save()
  g.translate(round(player.x), round(player.y))
  if (player.face === 'left') g.scale(-1, 1)
  g.drawImage(horse, 0, 0, w, joint, -26, -44 - lift, 52, 33)
  // The reinforced saddle has a gold-edged blanket under the rider's boots.
  if (game.s.saddles.includes(world)) {
    g.fillStyle = '#713333'
    g.fillRect(-10, -23 - lift, 16, 8)
    g.fillStyle = '#ffcb52'
    g.fillRect(-10, -17 - lift, 16, 2)
    g.fillRect(-10, -23 - lift, 2, 8)
    g.fillRect(4, -23 - lift, 2, 8)
  }
  for (const sign of [-1, 1]) {
    g.save()
    g.translate(sign * 13, -11 - lift)
    g.rotate(sign * stride * 0.27)
    g.drawImage(horse, sign < 0 ? 0 : w / 2, joint, w / 2, h - joint, -13, -1, 26, 12 + lift)
    g.restore()
  }
  g.restore()
  return lift
}

// Combine the facing direction, walking cycle and equipped item in one pose.
export function character(g, game) {
  const {player: p, slot} = game.s
  const walk = Math.sin(game.walk)
  const rise = game.s.riding ? 19 + drawMount(g, game, walk) : round(Math.abs(walk) * 3)
  const dx = round(p.x), dy = round(p.y) - rise
  if (game.invincible && game.invincible % 0.16 < 0.08) g.globalAlpha = 0.45
  const pose = p.avatar + '-' + (p.face === 'left' ? 'right' : p.face)
  // Blend equipment around the same pose used for the inventory and the room.
  const worn = p.worn || {}
  if (worn.cape) sprite(g, gearKey(game.s, 'cape'), dx - 4, dy, 22)
  sprite(g, pose, dx, dy, p.face === 'back' ? 23 : 25, p.face === 'left', round(walk))
  // Fit the chestplate to the front or side view before drawing the held tool.
  if (game.s.equipped) {
    const side = p.face === 'left' || p.face === 'right'
    sprite(g, gearKey(game.s, game.s.equipped), dx, dy - 4, side ? 12 : 15, p.face === 'left', 2)
    if (game.s.equipped === 'astralMail' && game.s.crowned)
      drawCrown(g, dx + (side ? (p.face === 'left' ? -3 : 3) : 0), dy - (side ? 34 : 37) + round(walk))
  }
  if (worn.boots) sprite(g, gearKey(game.s, 'boots'), dx, dy + 1, 10, false, 4)
  const dir = p.face === 'left' ? -1 : 1
  if (worn.gloves) sprite(g, gearKey(game.s, 'gloves'), dx + 8 * dir, dy - 7, 6)
  if (worn.shield) sprite(g, gearKey(game.s, 'shield'), dx - 9 * dir, dy - 4, 12, dir < 0)
  if (worn.amulet) sprite(g, gearKey(game.s, 'amulet'), dx, dy - 10, 6)
  if (worn.helm && !(game.s.equipped === 'astralMail' && game.s.crowned)) {
    // Crop the visor above the eyes to preserve each traveler's expression.
    const helmet = sprites[gearKey(game.s, 'helm')]
    g.drawImage(helmet, 0, 0, helmet.width, helmet.height * 0.53, dx - 12, dy - 37, 24, 13)
  }
  if (worn.ring) sprite(g, gearKey(game.s,'ring'), dx + 8 * dir, dy - 7, 4)
  if (game.hitTime || slot) {
    g.save()
    g.translate(dx + dir * 9, dy - 10)
    g.scale(dir, 1)
    // Point the crystal along the shot instead of drawing a melee swing.
    const key = profile(p).slots[slot]
    const texture = gearKey(game.s, key)
    if (key === 'wand' || key === 'staff') {
      const angle = game.castAngle ?? 0
      g.rotate(game.hitTime ? Math.atan2(Math.sin(angle), dir * Math.cos(angle)) + Math.PI / 2 : 0.42)
      sprite(g, texture, 0, 4, key === 'staff' ? 12 : 13)
      glow(g, 0, -17, game.hitTime ? 18 : 8, crystalGlow(key, game.s.upgrades?.[key]))
      g.restore()
      return
    }
    const torch = key === 'torch'
    // Keep the upright hammer and dagger clear of the traveler's face at rest.
    const restAngle = key === 'hammer' || key === 'dagger' ? 0.25 : torch ? 0.18 : -0.5
    g.rotate(game.hitTime ? 1.9 - game.hitTime * 14 : restAngle)
    sprite(g, texture, 5, 4, torch ? 10 : key === 'dagger' ? 9 : slot ? 18 : 11)
    if (torch) glow(g, 5, -12, 12, '#ffc45caa')
    g.restore()
    if (game.hitTime) {
      g.strokeStyle = '#fffdcdcc'
      g.lineWidth = 2
      g.beginPath()
      g.arc(dx, dy - 10, 23, dir > 0 ? -1 : 2, dir > 0 ? 1 : 4.2)
      g.stroke()
    }
  }
}

// Preview the same character layers used in play without equipping or spending anything.
export function drawPreview(canvas, s, equipped, slot) {
  const g = canvas.getContext('2d')
  // Keep the 64 by 52 pose coordinates while retaining the details in enlarged previews.
  g.setTransform(canvas.width / 64, 0, 0, canvas.height / 52, 0, 0)
  g.imageSmoothingEnabled = false
  g.clearRect(0, 0, 64, 52)
  glow(g, 29, 26, 29, '#ffdb8044')
  ellipse(g, 29, 44, 16, 3, '#101420')
  const player = {worn: s.player.worn, avatar: s.player.avatar, classId: s.player.classId, x: 29, y: 44, face: 'front'}
  character(g, {s: {...s, player, equipped, slot, riding: false}, walk: 0})
}

// A ring expands to the actual reach of the cast. Lasting powers orbit the traveler.
function drawAbility(g, game, t) {
  const {cast, player} = game.s
  const pulse = game.pulse
  g.save()
  if (pulse) {
    const color = gateFor(pulse.index).color
    const radius = (abilities[pulse.index].radius || 55) * (1 - pulse.left * 2)
    g.globalAlpha = pulse.left * 2
    ellipse(g, pulse.x, pulse.y, radius, radius, color + '34')
    g.strokeStyle = color
    g.lineWidth = 2
    g.stroke()
  }
  if (cast && abilities[cast.index].duration) {
    const color = gateFor(cast.index).color
    for (let i = 0; i < 6; i++) {
      const angle = t * 4 + i * Math.PI / 3
      mote(g, player.x + 19 * Math.cos(angle), player.y - 10 + 12 * Math.sin(angle), color, 1)
    }
  }
  g.restore()
}

// Show the attack radius during wind-up and the health bar after damage.
function creature(g, e, t, index) {
  const boss = e.type === 'boss', wolf = e.type === 'wolf'
  const w = boss ? 70 : wolf ? 42 : e.skin && e.skin !== 'slime' ? 31 : 22
  const jump = e.moving && !(e.frozen > 0) ? round(Math.abs(Math.sin(t * 10)) * 4) : 0
  if (e.wind > 0 && !boss) {
    ellipse(g, e.x, e.y, wolf ? 28 : 23, wolf ? 28 : 23, '#dd2a3666')
    mote(g, e.x, e.y - w, '#ffb595', 1)
  }
  // Keep the shadow on the ground while the guardian jumps or lunges.
  const pose = boss ? guardianPose(e, index) : {x: 0, y: 0}
  g.translate(round(e.x + pose.x), round(e.y + pose.y - jump))
  if (e.hunter != null) {
    glow(g, 0, -18, 38, '#b766ffbd')
    sprite(g,'moonstone',0,-44,12)
    g.filter = 'hue-rotate(95deg)'
  }
  if (boss) glow(g, 0, -28, 54, e.shield ? '#54dfff77' : '#fc65b688')
  if (e.flash > 0) g.globalAlpha = 0.5
  sprite(g, e.skin || e.type, 0, 0, w, e.flip, e.wind > 0 && !boss ? 3 : round(Math.sin(t * 4)))
  g.globalAlpha = 1
  if (boss) {
    barrier(g, e, t)
    if (e.cast > 0 || e.special?.time < warning) {
      const charge = e.special ? e.special.time / warning : 1 - e.cast / chargeTime
      const r = 4 + 8 * charge
      glow(g, 0, -32, 3 * r, gateFor(index).color)
      ellipse(g, 0, -32, r, r, '#fffada')
    }
  }
  if (e.poison) glow(g, 0, -w / 2, w, '#5ffe45bb')
  if (e.frozen > 0) {
    glow(g, 0, -w / 2, w, '#5bedffbb')
    sprite(g, 'ice', 0, 2, w * 0.6)
  }
  if (e.hp < e.max || boss || e.guard) {
    const top = boss ? -83 : round(-w * 0.92 - 6), x = round(-w * 0.5)
    g.fillStyle = '#261e2d'
    g.fillRect(x, top, w, e.shield ? 9 : 5)
    g.fillStyle = e.guard ? '#ffae42' : '#ff5054'
    g.fillRect(x + 1, top + 1, round((w - 2) * e.hp / e.max), 3)
    if (e.shield) {
      g.fillStyle = '#58eaff'
      g.fillRect(x + 1, top + 5, round((w - 2) * e.shield / e.shieldMax), 3)
    }
  }
}

// Cut soft, local pools of light out of a separate darkness layer.
function lighting(g, s, scene, x, y, w, h, t) {
  const night = clamp(Math.abs((s.time % 1440) / 60 - 12) - 5, 0, 2) * 0.39
  const shade = s.world === -1 ? 0.27 : s.world === 3 ? 0.79 : night
  if (!shade) return
  if (shadow.width !== w || shadow.height !== h) {
    shadow.width = w
    shadow.height = h
  }
  const mask = shadow.getContext('2d')
  mask.clearRect(0, 0, w, h)
  mask.save()
  mask.fillStyle = 'rgba(5, 8, 36, ' + shade + ')'
  mask.fillRect(0, 0, w, h)
  mask.translate(-x, -y)
  // Erase darkness only at light sources, leaving distant pixels untouched.
  mask.globalCompositeOperation = 'destination-out'
  for (const o of scene) {
    if (o.type === 'boss') {
      // The shield and attack glow reveal the danger zone even in Nightfall.
      glow(mask, o.x, o.y - 20, 112, '#fff')
      if (o.special) glow(mask, o.x, o.y, 310, '#fff')
      if (o.wind > 0 || o.impact > 0 || o.cast > 0) glow(mask, o.x, o.y, 105, '#fff')
    }
    if (o.type === 'chest' && !o.opened) glow(mask, o.x, o.y - 12, 45, '#fff')
    if (o.type === 'cottage') glow(mask, o.x, o.y - 36, 125, '#fff')
    if (o.type === 'fire') glow(mask, o.x, o.y - 10, 88, '#fff')
    if (o.type === 'weaponsmith' || o.type === 'armorer' || services[o.type]) glow(mask, o.x, o.y - 29, 98, '#fff')
    if (o.type === 'portal') glow(mask, o.x, o.y - 48, 100, '#fff')
    if (o.type === 'exit') glow(mask, o.x, o.y, 90, '#fff')
  }
  // A torch in the backpack stays dark until its quick slot is selected.
  const p = s.player, lit = s.items.torch && profile(p).slots[s.slot] === 'torch'
  const nightVision = activeFriend(s) === 3
  const lantern = nightVision || activeTonic(p)?.lantern || (s.world === 3 && fitted(s, 'ward'))
  const bonus = friendBonus(s, 3)
  if (nightVision) {
    for (const o of scene) if (o.max && Math.hypot(o.x - p.x, o.y - p.y) < 210 + bonus)
      glow(mask, o.x, o.y - 15, 50, '#fff')
  }
  for (const o of scene) if (o.type === 'friend' || o.type === 'objective' || o.type === 'keeper' || o.type === 'neighbor')
    glow(mask, o.x, o.y - 23, 72, '#fff')
  if (lit || lantern) {
    const radius = lantern ? 155 + bonus : 115 + Math.sin(t * 9) * 2 + Math.sin(t * 16)
    glow(mask, p.x, p.y - 12, radius, '#fff')
    glow(mask, p.x, p.y - 12, radius * 0.7, '#fff')
  }
  mask.restore()
  g.drawImage(shadow, x, y)
  if (lit) glow(g, p.x, p.y - 12, 88, '#ffae3936')
}

// Keep the building and its small animations on the same depth layer.
function drawCottage(g, s, o, t) {
  const skin = houseArt(s)
  drawObject(g, {...o, skin}, s.player, t, s.time, s.world)
  // A ripe plant bobs above the planter until the traveler collects it.
  if (s.garden && s.time >= s.garden.ready) {
    glow(g, o.x + 42, o.y - 39, 18, '#ffe88199')
    sprite(g, s.garden.key, o.x + 42, o.y - 29 + Math.sin(t * 3) * 2, 22)
  }
  if (s.hive) {
    sprite(g, 'hive', o.x - 56, o.y + 8, 24)
    if (s.time >= s.hive) sprite(g, 'comb', o.x - 56, o.y - 20, 15)
  }
  // The occupied house gives off a small plume of chimney smoke.
  if (houseLevel(s)) {
    for (let j = 0; j < 4; j++) {
      const u = (t * 0.36 + j / 4) % 1
      g.globalAlpha = (1 - u) * 0.45
      ellipse(g, o.x - 33 + 12 * u, o.y - 101 - u * 32, 3 + u * 5, 4 + u * 3, '#ece4db')
    }
  } else {
    // The carpenter works on the front beam while the Warden still lives.
    const swing = Math.max(0, Math.sin(t * 5))
    sprite(g, 'local3', o.x - 42, o.y + 5, 23, false, round(swing * 2))
    g.translate(o.x - 35, o.y - 7)
    g.rotate(0.35 + swing * 1.2)
    g.fillStyle = '#733d20'
    g.fillRect(-1, -14, 3, 17)
    g.fillStyle = '#20253c'
    g.fillRect(-6, -17, 12, 7)
    g.fillStyle = '#c4e1f3'
    g.fillRect(-5, -16, 10, 4)
  }
}

// Use the same symbol in the square and on both maps.
function drawErrand(g, x, y, marker) {
  ellipse(g, x, y, 8, 8, '#20192c')
  g.strokeStyle = '#ffdb70'
  g.stroke()
  g.fillStyle = '#ffdb70'
  g.font = 'bold 12px system-ui'
  g.textAlign = 'center'
  g.fillText(marker, x, y + 4)
}

// The blue speech bubble distinguishes story conversations from gold quest markers.
function drawResident(g, s, o, t) {
  const key = o.skin || 'keeper' + s.world
  sprite(g, key, o.x, o.y, o.size, o.flip, o.moving ? round(Math.sin(t * 11)) : 0)
  if (o.type === 'merchant') return sprite(g,'gold',o.x,o.y - 46 + Math.sin(t*3)*2,15)
  if (o.type === 'stable' && !o.name) return
  if (Math.abs(s.player.x - o.x) < 22 && o.y - s.player.y > 10 && o.y - s.player.y < 82) return
  const y = round(o.y - o.size * sprites[key].height / sprites[key].width - 11 + Math.sin(t * 3))
  if (o.type === 'villager') {
    const marker = errandMarker(s)
    if (marker) return drawErrand(g, o.x, y, marker)
  }
  g.fillStyle = '#14162b'
  g.fillRect(o.x - 11, y - 7, 22, 14)
  g.fillRect(o.x - 4, y + 6, 6, 4)
  g.fillStyle = '#8ff4ff'
  g.fillRect(o.x - 9, y - 5, 18, 10)
  g.fillRect(o.x - 2, y + 5, 3, 3)
  g.fillStyle = '#14162b'
  for (const dx of [-6, -1, 4]) g.fillRect(o.x + dx, y - 1, 3, 3)
}

// Floating gold markers distinguish a new request, a task and a waiting ally.
function drawFriend(g, s, o, t) {
  const following = o.type === 'follower', task = o.type === 'objective'
  const i = following ? s.companion : o.friendId
  const friend = companions[i], bob = Math.sin(t * 4 + i)
  // Recovering companions stay beside the traveler while their abilities are paused.
  if (following && activeFriend(s) == null) g.globalAlpha = 0.4
  else if (following && o.flash > 0 && o.flash % 0.2 < 0.1) g.globalAlpha = 0.6
  const hop = o.moving ? Math.abs(Math.sin(t * 12)) * 4 : 0
  let x = o.x, y = o.y - (friend.flying ? 10 + bob * 3 : hop)
  if (task) {
    glow(g, x, o.y - 8, 24, '#ffd357bb')
    sprite(g, friend.icon, x, o.y + bob * 2, o.size)
  } else {
    if (o.pose > 0) {
      const lunge = Math.sin(o.pose / 0.35 * Math.PI)
      if (o.bite) {
        x += (o.bite.x - x) * lunge
        y += (o.bite.y - y) * lunge - 6 * lunge
      }
      glow(g, x, y - 10, 22, friend.shot || (friend.heal ? '#65ffc4' : i === 5 ? '#91ff53' : '#ffde8a'))
    }
    sprite(g, 'friend' + i, x, y, o.size, following ? o.flip : s.player.x > x, round(bob))
  }
  if (following) return
  const bond = s.bonds[i]
  const symbol = task ? '◆' : bond?.done ? '♥' : !bond || progress(s, i).ready ? '!' : '?'
  const h = round(y - (friend.home != null && !task ? 42 : o.size) - 8 + bob * 2)
  ellipse(g, x, h, 8, 8, '#20192c')
  g.strokeStyle = '#ffdb70'
  g.stroke()
  g.fillStyle = bond?.done ? '#ff8b89' : '#ffdb70'
  g.font = 'bold 12px system-ui'
  g.textAlign = 'center'
  g.fillText(symbol, x, h + 4)
}

// Cache the cutout once. Shear it onto the ground as the sun moves across the sky.
const silhouettes = new Map()
function castShadow(g, o, s, sun) {
  const key = o.type === 'cottage' ? houseArt(s) : o.skin || o.type
  const source = sprites[key]
  if (!source || o.size < 36 || o.depleted || o.opened || o.max || o.type === 'mountain') return
  if (!silhouettes.has(key)) {
    const shape = document.createElement('canvas')
    shape.width = source.width
    shape.height = source.height
    const ctx = shape.getContext('2d')
    ctx.drawImage(source, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#100f30'
    ctx.fillRect(0, 0, shape.width, shape.height)
    silhouettes.set(key, shape)
  }
  const h = o.size * source.height / source.width
  g.save()
  g.translate(o.x, o.y - 2)
  g.transform(1, 0, sun * 0.44, -0.24, 0, 0)
  g.globalAlpha = 0.23
  g.drawImage(silhouettes.get(key), -o.size / 2, -h, o.size, h)
  g.restore()
}

// Paving and a lantern connect each front step to its road, even after dark.
function doorstep(g, o, t, index) {
  g.save()
  g.translate(o.x, o.y)
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? -13 : -15, y = 6 * i - 1
    g.fillStyle = '#30253d95'
    g.fillRect(x, y, 28, 6)
    g.fillStyle = i % 2 ? '#a49484' : '#908683'
    g.fillRect(x, y, 28, 4)
    g.fillStyle = '#efdcbe'
    g.fillRect(x, y, 28, 1)
    g.fillStyle = '#584960'
    g.fillRect(x + (i % 2 ? 11 : 17), y, 1, 4)
  }
  g.translate(-24, 23)
  ellipse(g, 1, 0, 7, 3, '#20163466')
  g.fillStyle = '#302237'
  g.fillRect(-2, -18, 5, 18)
  g.fillRect(-5, -24, 11, 11)
  g.fillRect(-3, -26, 7, 2)
  g.fillStyle = '#ba7d44'
  g.fillRect(-1, -13, 2, 12)
  g.fillStyle = '#ffdb83'
  g.fillRect(-3, -22, 7, 7)
  g.fillStyle = '#ffffcf'
  g.fillRect(-2, -20, 3, 5)
  glow(g, 0, -18, 19 + Math.sin(t * 4 + index), '#ffba4277')
  g.restore()
}

// Project the ground at a shallower angle than upright characters and buildings.
// The returned bounds also convert pointer and HUD coordinates back to world space.
export function paint(g, game, t, fx) {
  const {player: p, objects, enemies, time} = game.s
  const index = game.s.world, cave = index === -1, palette = realm(index).colors
  const w = g.canvas.width / 2, h = round(g.canvas.height / (cave ? 2 : 1.74))
  const tilt = g.canvas.height / (2 * h)
  // Follow the player horizontally only when the cave is wider than the screen.
  const x = round((cave ? clamp(p.x, Math.min(0, w / 2 - 310), Math.max(0, 310 - w / 2)) : p.x) - w / 2)
  // Ease the view upward near the foothills while keeping the traveler above the hotbar.
  const approach = index === 0 ?
    clamp(1 - Math.hypot((p.x - summit.x) * 0.5, p.y - summit.y) / 210, 0, 1) : 0
  const peakY = summit.y - summit.size * 2 / 3
  const lift = approach * clamp(p.y - peakY - h / 2 + 10, 0, h * 0.3)
  const y = round((cave ? clamp(p.y, Math.min(0, h / 2 - 174), Math.max(0, 174 - h / 2)) : p.y - 13 - lift) - h / 2)
  g.imageSmoothingEnabled = false
  g.save()
  g.scale(2, 2 * tilt)
  g.translate(-x, -y)
  if (cave) {
    g.fillStyle = '#070916'
    g.fillRect(x, y, w, h)
    g.drawImage(caveArt, -310, -174, 620, 349)
    sprite(g, 'caveBat', -119 + Math.sin(t) * 42, -81 + Math.cos(t * 2) * 9,
      23, Math.cos(t) > 0, round(Math.sin(t * 13) * 3))
  } else {
    terrain(g, x, y, w, h, t, index)
    if (index > 0) {
      const guided = activeFriend(game.s) === 1 && objects.some(o => o.secret && !o.opened)
      drawTrail(g, secretPath(index), t, guided)
    }
    // The peak can fill the view even when its base is outside the visible scene.
    if (index === 0 && x + w > summit.x - summit.size / 2 && y < summit.y + 10) {
      sprite(g, 'summit', summit.x, summit.y, summit.size)
      drawAscent(g)
    }
  }

  const visible = o => o.x > x - 70 && o.x < x + w + 70 && o.y > y - 10 && o.y < y + h + 160
  const scene = [...objects.filter(o => visible(o) && (o.type !== 'forage' || visiblePatch(o, game.s))),
    ...enemies.filter(visible), p]

  for (const o of game.party.actors) if (visible(o)) scene.push(o)
  for (const o of game.people) if (visible(o)) scene.push(o)
  if (game.party.follower) scene.push(game.party.follower)

  // Draw lower objects last so they overlap anything standing behind them.
  scene.sort((a, b) => a.y - b.y)

  // Draw attack warnings under the traveler and the impact above both fighters.
  // A distant guardian can aim into the viewport from just beyond its edge.
  const boss = game.s.stage === 1 ? enemies.find(o => o.type === 'boss') : null
  if (boss?.special) drawSignature(g, boss, index)
  if (boss?.wind > 0) warnGuardian(g, boss, index)
  if (boss?.cast > 0) drawVolley(g, boss, worlds[index])
  const sun = Math.sin((time % 1440 - 720) * Math.PI / 720)
  for (const o of scene) {
    if (o.type === 'exit' || o.type === 'meteor') continue
    if (!cave) castShadow(g, o, game.s, sun)
    const size = o === p && game.s.riding ? 47 : o.size || (o.type === 'boss' ? 50 : 23)
    ellipse(g, o.x + size * 0.06, o.y - 2, size * 0.47, size * 0.128, '#163d3080')
    ellipse(g, o.x, o.y - 2, size * 0.29, size * 0.09, '#10263277')
    if (!game.people.includes(o) && (o.type === 'weaponsmith' || o.type === 'armorer' ||
        services[o.type] || (o.type === 'cottage' && houseLevel(game.s)))) doorstep(g, o, t, index)
  }

  // Keep the traveler visible during lunges that overlap their position.
  if (boss && boss.y > p.y && Math.abs(boss.x - p.x) < 44 && boss.y - p.y < 70) {
    scene.splice(scene.indexOf(p), 1)
    scene.splice(scene.indexOf(boss) + 1, 0, p)
  }
  for (const o of scene) {
    g.save()
    // Scale around the feet, keeping collisions, shadows and the path in register.
    const depth = cave ? 1 : 1 + clamp((o.y - p.y) / h, -0.5, 0.5) * 0.18
    g.translate(o.x, o.y)
    g.scale(depth, depth / tilt)
    g.translate(-o.x, -o.y)
    if (o === p)
      character(g, game)
    else if (o.type === 'keeper' || game.people.includes(o))
      drawResident(g, game.s, o, t)
    else if (o.type === 'friend' || o.type === 'objective' || o.type === 'follower')
      drawFriend(g, game.s, o, t)
    else if (o.type === 'cottage') {
      drawCottage(g, game.s, o, t)
    } else if (o.max)
      creature(g, o, t, index)
    else
      drawObject(g, o, p, t, time, index)
    g.restore()
  }

  if (boss?.impact > 0) strikeEffect(g, boss, index)
  lighting(g, game.s, scene, x, y, w, h, t)
  if (p.tonic) {
    g.strokeStyle = activeTonic(p).color + 'bf'
    g.lineWidth = 1.5
    g.beginPath()
    g.arc(p.x, p.y - 16, 22 + Math.sin(t * 3), 0, Math.PI * 2)
    g.stroke()
  }
  if (game.pulse || game.s.cast) drawAbility(g, game, t)
  // Magic stays visible in the dark without lighting the entire surrounding area.
  for (const shot of game.bolts) {
    const color = shot.hostile ? gateFor(index).color : shot.color || '#c575ff'
    glow(g, shot.x, shot.y - 13, 19, color + 'b0')
    drawBolt(g, shot, color)
  }
  // Sand blows sideways, snow falls and embers rise.
  const drift = index === 1 ? 38 : 6
  const fall = index === 2 ? 26 : index === 4 ? -15 : index === 7 ? 12 : 0
  for (let i = 0; i < (cave ? 25 : 65); i++) {
    const u = i * 0.725 + t * 0.37
    const dy = (i * 387 + Math.sin(u) * 13 + t * fall) % h
    mote(g, x + (i * 157 + t * drift) % w, y + (dy + h) % h,
      palette?.[7] || (cave ? '#6feaff' : '#fff59c'), 0.48 + 0.47 * Math.sin(u * 2))
  }

  // Cool the edges of the frame and let morning light skim the treetops.
  const edge = g.createRadialGradient(p.x, p.y, h * 0.18, p.x, p.y, Math.hypot(w, h) * 0.54)
  edge.addColorStop(0, '#13102e00')
  edge.addColorStop(1, '#13102e50')
  g.fillStyle = edge
  g.fillRect(x, y, w, h)
  if (!cave && index !== 3 && time % 1440 > 360 && time % 1440 < 1080) {
    glow(g, x + w * (0.5 + sun * 0.48), y, h * 0.88, '#ffe4a62b')
  }
  drawWeather(g, game.s, t, w, h)
  for (const a of fx) {
    g.globalAlpha = clamp(a.life * 3, 0, 1)
    if (a.icon) {
      sprite(g, a.icon, a.x, a.y, 26)
    } else if (a.text) {
      g.font = '700 11px system-ui, sans-serif'
      g.textAlign = 'center'
      g.lineWidth = 2
      g.strokeStyle = '#15182d'
      g.strokeText(a.text, a.x, a.y)
      g.fillStyle = a.color
      g.fillText(a.text, a.x, a.y)
    } else {
      g.fillStyle = a.color
      g.fillRect(round(a.x), round(a.y), 2, 2)
    }
  }
  g.restore()
  return {x, y, w, h}
}

// Center the minimap on the player and the full map on the world origin.
export function drawMap(canvas, s, full = false) {
  const g = canvas.getContext('2d'), n = canvas.width, scale = n / (full ? limit * 2 + 80 : 620)
  const palette = realm(s.world).colors
  // The cave spans a single room, so its map can use the artwork directly.
  if (s.world === -1) {
    g.fillStyle = '#101629'
    g.fillRect(0, 0, n, n)
    g.drawImage(caveArt, 0, n * 0.22, n, n * 0.56)
    const chest = s.objects.find(o => o.type === 'chest' && !o.opened)
    if (chest) drawChest(g, {x: n / 2 + chest.x * n / 620, y: n / 2 + chest.y * n / 620}, 0, true)
    ellipse(g, n / 2 + s.player.x * n / 620, n / 2 + s.player.y * n / 620, 4, 4, '#fff')
    return
  }
  g.fillStyle = palette?.[2] || '#86b653'
  g.fillRect(0, 0, n, n)
  const center = full ? {x: 0, y: 0} : s.player
  const px = x => round((x - center.x) * scale + n / 2),
        py = y => round((y - center.y) * scale + n / 2)
  const horizontal = eastWest(s.world)
  // Use the same island outlines as the playable terrain.
  if (s.world === 7) {
    g.fillStyle = palette[6]
    g.fillRect(0, 0, n, n)
    g.save()
    islandMask(g, px, py, scale)
    g.fillStyle = palette[2]
    g.fillRect(0, 0, n, n)
    g.restore()
  } else {
    // Sample the channel relative to the map center, which follows the player on the minimap.
    const across = horizontal ? py : px
    g.save()
    if (horizontal) g.transform(0, 1, 1, 0, 0, 0)
    for (let j = 0; j < n; j++) {
      const t = (horizontal ? center.x : center.y) + (j - n / 2) / scale
      const r = river(t, s.world), w = width(t, s.world)
      g.fillStyle = '#286f70'
      g.fillRect(across(r - w) - 1, j, round(w * 2 * scale) + 2, 1)
      g.fillStyle = palette?.[6] || '#36c8d0'
      g.fillRect(across(r - w), j, round(w * 2 * scale), 1)
    }
    g.restore()
  }
  g.lineWidth = full ? 5 : 3
  g.strokeStyle = '#f7ce7d'
  const gate = gateFor(s.world)
  if (s.world) {
    traceRoutes(g, s.world, px, py)
  } else {
    g.beginPath()
    for (const [x, y] of [
           [-760, 39], [-120, 39], [0, 0], [gate.x, gate.y], [0, 0], [-60, 0], [-96, -130], [0, -315],
           [30, -504]])
      g.lineTo(px(x), py(y))
    g.moveTo(px(0), py(0))
    g.lineTo(px(5), py(130))
    g.lineTo(px(130), py(491))
    g.moveTo(px(80), py(laneY))
    g.lineTo(px(outpostFor(0).x + 112), py(laneY))
    for (const [start, ...path] of branchesFor(0)) {
      g.moveTo(px(start.x), py(start.y))
      for (const point of path) g.lineTo(px(point.x), py(point.y))
    }
    g.moveTo(px(0), py(peakTrail(0)))
    for (let x = 20; x <= summit.x; x += 20) g.lineTo(px(x), py(peakTrail(x)))
  }
  g.stroke()
  for (const t of bridgesFor(s.world)) {
    const bank = river(t, s.world) - 52
    g.fillStyle = '#a56336'
    if (horizontal) g.fillRect(px(t) - 2, py(bank), 4, round(104 * scale))
    else g.fillRect(px(bank), py(t) - 2, round(104 * scale), 4)
  }

  for (const o of s.objects) {
    const x = px(o.x), y = py(o.y)
    if (x < -10 || y < -10 || x > n + 10 || y > n + 10) continue
    if (['oak', 'pine', 'elm', 'mountain', 'rock'].includes(o.type)) {
      const rock = o.type === 'rock' || o.type === 'mountain', w = round(o.size * scale * 0.41)
      ellipse(g, x, y, w, w, rock ? '#59635f' : palette?.[0] || '#246337')
      ellipse(g, x - 1, y - 2, w * 0.78, w * 0.76, rock ? '#a1a696' : palette?.[1] || '#3e883e')
    }
    if (activeFriend(s) === 1 && (o.type === 'copper' || o.type === 'iron')) {
      ellipse(g, x, y, 4, 4, '#362540')
      ellipse(g, x, y, 3, 3, o.type === 'copper' ? '#ffa337' : '#e5faff')
    }
    if (['fire', 'tent', 'cave'].includes(o.type)) sprite(g, o.type, x, y, 13)
    if (o.type === 'forage' && visiblePatch(o, s)) sprite(g, o.skin, x, y + 7, full ? 13 : 16)
  }
  const guided = activeFriend(s) === 1
  if (guided && s.world > 0 && s.objects.some(o => o.secret && !o.opened))
    mapTrail(g, secretPath(s.world), px, py)
  if (s.world === 0) sprite(g, 'summit', px(summit.x), py(summit.y), summit.size * scale)
  for (const o of s.enemies) ellipse(g, px(o.x), py(o.y), 2, 2, '#d53138')

  for (const o of s.objects) {
    if (o.type === 'cottage') {
      ellipse(g, px(o.x), py(o.y) - 7, 15, 15, '#f4c664')
      ellipse(g, px(o.x), py(o.y) - 7, 13, 13, '#1b2939')
      sprite(g, houseArt(s), px(o.x), py(o.y) + 4, 24)
    }
    if (o.type === 'weaponsmith' || o.type === 'armorer' || services[o.type])
      sprite(g, o.skin, px(o.x), py(o.y) + 3, full ? 27 : 21)
    if (guided && o.type === 'chest' && !o.opened)
      ellipse(g, px(o.x), py(o.y) - 5, 11, 11, '#ffe26a')
    if (o.type === 'chest' && !o.opened && (!o.secret || guided)) drawChest(g, {x: px(o.x), y: py(o.y)}, 0, true)
    if (o.type === 'crystal' && !o.depleted) sprite(g, 'crystal', px(o.x), py(o.y) + 8, 17)
  }
  const town = outpostFor(s.world)
  sprite(g, 'gold', px(town.x - 65), py(town.y + 93) + 6, 14)
  const marker = errandMarker(s)
  if (marker) drawErrand(g, px(town.x - 84), py(town.y + 34), marker)
  // Keep the quest markers visible after the nearby crystals are mined.
  for (const o of questActors(s)) {
    const x = px(o.x), y = py(o.y)
    // Highlight the pinned markers, then the friend once the task is ready.
    if (s.pinned != null && o.friendId === s.pinned &&
        (o.type === 'objective' || progress(s, s.pinned)?.ready)) {
      ellipse(g, x, y, 14, 14, '#12233e')
      ellipse(g, x, y, 13, 13, '#59f2ed')
    }
    if (o.type === 'keeper') {
      ellipse(g, x, y, 11, 11, '#8ff4ff')
      sprite(g, 'keeper' + s.world, x, y + 9, 15)
    } else if (o.type === 'friend') {
      ellipse(g, x, y, 11, 11, '#ffe59a')
      sprite(g, 'friend' + o.friendId, x, y + 9, companions[o.friendId].home != null ? 15 : 21)
    } else {
      ellipse(g, x, y, 7, 7, '#221c35')
      g.fillStyle = '#ffda59'
      g.font = 'bold 12px system-ui'
      g.textAlign = 'center'
      g.fillText('◆', x, y + 4)
    }
  }
  sprite(g, 'portal' + s.world, px(gate.x), py(gate.y) + 7, 18)
  const a = px(s.player.x), b = py(s.player.y)
  g.beginPath()
  g.moveTo(a, b - 7)
  g.lineTo(a + 5, b + 5)
  g.lineTo(a, b + 3)
  g.lineTo(a - 5, b + 5)
  g.closePath()
  g.strokeStyle = '#182033'
  g.lineWidth = 3
  g.stroke()
  g.fillStyle = '#fff9de'
  g.fill()
}
