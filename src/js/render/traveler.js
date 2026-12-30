import {profile} from '../systems/classes.js'
import {crystalGlow, drawCrown} from './gear.js'

const ink = '#190f25', brass = '#ffc755', cream = '#fff1aa'
const trim = [null, '#ffcb60', '#63ee9b', '#56cafa', '#de82ff', '#ffad31', '#ff5376']
const round = Math.round

// Draw individual pixels in local coordinates. The same pose scales up for the backpack.
function box(g, color, x, y, w, h) {
  g.fillStyle = color
  g.fillRect(x, y, w, h)
}

// Small wearable pieces use a finer pixel grid than the terrain. Cache the
// finished cells once per equipment rank, including their transparent edges.
const pieces = new Map()
const leather = {k: ink, d: '#522438', m: '#93442e', l: '#cc7137', h: '#ffac50', g: brass, w: cream}
const steel = {k: ink, d: '#313050', m: '#505884', l: '#8096bb', h: '#b8e3ff', g: brass, w: '#f3ffff'}
const boot = [
  '..kkkkkkkkkk..', '..khllllllmk..', '..kgggggggdk..', '..kmdmmddmdk..',
  '..klmdggwmdk..', '..kmmmgdgmdk..', '..klddgggddk..', '..kmmlllllmk..',
  '.kkdlhwwhlmk..', '.kmlhlllllmdk.', '.kdmmmmmmdmdk.', '.kddddddddddk.',
  '.kkkkkkkkkkkk.'
]
const gauntlet = [
  '.kkkkkkkkk..', '.klhhlllmk..', '.kgggggggk..', '.kmdmmmddk..',
  '.kkmmlllmk..', 'kmgklhhllmk.', 'klgkllmlmmk.', 'kmmdmmdmmdk.',
  '.kkddddddk..', '...kkkkkk...'
]
const tunic = [
  '...kkkkkkkkkkkkkkkkkkkkkkkk...',
  '..kbbhhbbbbbbbbbbbmmmmmdddk..',
  '..kbbblhhbbllllllbbbbmmdddk..',
  '..kmbblgglhhlllllgglbmmdddk..',
  '..kmbbbglggghhhhgglgbmmdddk..',
  '..kmbbbblggggggggglbbmmdddk..',
  '..kmbbbblblgggggglbblmmdddk..',
  '..kmmbbblbbllggllbbblmmdddk..',
  '..kmmbbbmbbbbllbbbbmmmdmddk..',
  '..kmmlbbbmmmbbbbbmmmmmddmdk..',
  '..kmmmmbbbmmmmmmmmmmmmmdddk..',
  '..kkkkkkkkkkggggggkkkkkkkkk..',
  '..kdhllllldkgwwwwgkdllllldk..',
  '..kdmmdmmdkgwkkkkwgkmmddmdk..',
  '..kdddddddkggkddkggkddddddk..',
  '..kkkkkkkkkggggggggkkkkkkkk..',
  '..kmbllbbbmkkkkkkkkmbbmmmddk.',
  '.kmblbbbmmmmdkkdmmmmmbmmmddk.',
  '.kmbbbbmmmdk...kdmmmmmmmdddk.',
  'kgggggggggk.....kggggggggggk.',
  'kkkkkkkkkk.......kkkkkkkkkkk.'
]
const pack = [
  '..kkkkkkkkkkkkkkkkkk..', '.kdhhhhhhhhhhhhlllddk.', 'kdhlllllllhlhllllmmdk.',
  'kllmmmlmmmmmlmmmmmmmk.', 'kldddddmmdmmmdmddddmk.', 'klmdmmmdmmmdmmmmdmmdk.',
  'kmmddmmddddddddmmmddk.', 'klddddddgggggdddddddk.', 'kmlmmmmkgwwwgkmmmmmmdk',
  'kmmdmmmkgkdkgkmmmmmdk.', 'kmmdddmkgggggkmddmmdk.', 'klmdddmmkkkkkmmdmmddk.',
  'kllmddddmmmmdmmddmmdk.', 'kmlmmdddmlllmmdmmmmdk.', 'kmmmddddmmmmmddddmmdk.',
  'kddmmmmmmmmmmmmmmdddk.', '.kdddddddddddddddddk..', '..kkkkkkkkkkkkkkkkk...'
]

// Color each pixel pattern once per rank and reuse the resulting canvas.
function piece(g, rows, rank, x, y, width, height) {
  if (!pieces.has(rows)) pieces.set(rows, [])
  const variants = pieces.get(rows)
  if (!variants[rank]) {
    const cell = document.createElement('canvas')
    cell.width = Math.max(...rows.map(row => row.length))
    cell.height = rows.length
    const ctx = cell.getContext('2d')
    const colors = rows === tunic ? {...leather, b: '#167077', m: '#13465a', h: '#58d9bb', l: '#269893'} :
      rank ? {...steel, g: trim[rank]} : leather
    rows.forEach((row, j) => [...row].forEach((pixel, i) => {
      if (colors[pixel]) box(ctx, colors[pixel], i, j, 1, 1)
    }))
    variants[rank] = cell
  }
  g.drawImage(variants[rank], x, y, width, height)
}

// A joint can move in both axes while the sleeve or trouser keeps its thickness.
function limb(g, x, y, a, b, width, color) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(a, b)
  g.lineCap = 'round'
  g.lineWidth = width + 1.5
  g.strokeStyle = ink
  g.stroke()
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke()
}

// Only the free foot rises. The planted foot stays on the ground through the passing pose.
export function footPose(side, sign, phase, running) {
  const reach = running ? 7 : 5
  const forward = Math.sin(phase) * sign
  const lift = phase ? Math.max(0, Math.cos(phase) * sign) : 0
  return {
    x: side ? (phase ? round(forward * reach) : sign * 2.5) : sign * 3.5,
    y: -round(lift * (running ? 5 : 3) + (!side ? Math.max(0, -forward * 2) : 0))
  }
}

// A single boot replaces the leather shoe on that leg, including its sole.
function leg(g, pose, sign, rank) {
  const {side, phase, running, riding, rise} = pose
  const foot = footPose(side, sign, phase, running)
  const x = riding ? sign * 6 : foot.x, y = riding ? -1 : foot.y
  const hip = sign * (side ? 1.5 : 3)
  const knee = (hip + x) / 2 + (side && phase ? (running ? 3 : 1) : 0)
  limb(g, hip, -10 - rise, knee, -6 + y / 2, 4, '#433047')
  limb(g, knee, -6 + y / 2, x, y - 3, 3.5, '#684046')
  g.save()
  g.translate(x, y)
  if (!side && sign < 0) g.scale(-1, 1)
  piece(g, boot, rank, -3.5, -6.5, side ? 8.5 : 7, 6.5)
  g.restore()
}

// The cloth is attached at the neck. Each lower row follows the stride a little later.
function cloak(g, pose, rank) {
  const {side, back, phase, running, clock} = pose
  const length = rank && !back ? 15 : 12
  for (let i = 0; i <= length; i++) {
    const u = i / length
    const drift = phase ? (running ? 12 : 7) : 2
    const sway = Math.sin((phase || clock * 2) - u * 3)
    const x = round((side ? -drift * u - 3 : 0) + sway * u * 2)
    const w = round((side ? 4 : 7) + u * (side ? 2 : back ? 3 : 5))
    const y = -20 + i - (side && running ? round(5 * u * u) : 0)
    box(g, ink, x - w, y, 2 * w, 2)
    box(g, rank ? '#422550' : '#881339', x - w + 1, y, 2 * w - 2, 1)
    box(g, rank ? '#88458e' : '#e82c3d', x - w + 2, y, w - 1, 1)
    box(g, rank ? '#653474' : '#bd1b36', x + 2, y, w - 3, 1)
    box(g, '#411639', x - round(w * 0.6), y, 1, 1)
    box(g, rank ? '#ba6aab' : '#ff5735', x - w + 1, y, 1, 1)
    if (rank && i === length - 1) box(g, trim[rank], x - w + 1, y, 2 * w - 2, 1)
  }
  if (back && rank) {
    for (let i = -3; i <= 3; i++) {
      const w = 3 - Math.abs(i)
      box(g, brass, -w, -14 + i, 2 * w + 1, 1)
    }
    box(g, trim[rank], -1, -15, 3, 3)
    box(g, cream, -1, -15, 1, 1)
  }
}

// Belt and tunic occupy a single slot. The front clasp never appears on the back.
function torso(g, pose, s, art) {
  const {side, back} = pose
  const w = side ? 5 : 7
  piece(g, tunic, 0, -w - 1, -20, 2 * w + 2, 13)
  if (s.equipped) {
    const plate = art.sprites[art.gearKey(s, s.equipped, undefined, false)]
    const width = side ? 13 : 18
    g.drawImage(plate, -width / 2, -21, width, 13)
  }
  if (back && !s.player.worn?.cape) piece(g, pack, 0, -6, -19, 12, 11)
}

// Only use the portrait portion of the atlas. The original, already dressed body
// must never show through the animated legs, sleeves or back of the outfit.
function head(g, pose, s, art) {
  const {side, back, lean, rise} = pose
  const {avatar, worn = {}} = s.player
  const girl = avatar === 'girl'
  const img = art.sprites[avatar + '-' + (side ? 'right' : back ? 'back' : 'front')]
  const w = side ? 29 : back ? 25 : 28
  const left = -w / 2 + (girl && !side && !back ? 1.5 : 0)
  const cut = back ? 0.465 : side ? 0.505 : 0.515
  const h = round(w * img.height / img.width * cut)
  const x = side ? 2 : 0
  g.save()
  g.translate(lean, -rise)
  // Scarf overlaps the collar, leaving the breastplate visible below it.
  box(g, ink, x - 7, -22, 14, 4)
  box(g, '#c51634', x - 6, -22, 12, 3)
  box(g, '#ff5643', x - 5, -21, 6, 1)
  box(g, '#94132a', x - 3, -19, 6, 1)
  g.drawImage(img, 0, 0, img.width, img.height * cut, left, -20 - h, w, h)
  const crowned = s.equipped === 'astralMail' && s.crowned
  if (crowned) drawCrown(g, x, -41, 1.25)
  else if (worn.helm) {
    const helm = art.sprites[art.gearKey(s, 'helm')]
    const width = side ? 21 : 25
    // A lower rear rim covers the hairline, while the visor clears both eyes.
    g.drawImage(helm, 0, 0, helm.width, helm.height * 0.53, x - width / 2, -41, width, 13)
    if (back) {
      box(g, '#212040', -8, -29, 16, 3)
      box(g, trim[worn.helm], -7, -28, 14, 1)
    }
  }
  if (worn.amulet && !back && !side) {
    for (let i = -2; i <= 2; i++) {
      const w = 2 - Math.abs(i)
      box(g, ink, -w - 0.5, -17 + i, 2 * w + 1, 1)
      box(g, brass, -w, -17 + i, 2 * w, 1)
    }
    box(g, trim[worn.amulet], -1, -17.5, 2, 2)
    box(g, cream, -0.5, -18, 1, 1)
  }
  g.restore()
}

// Each grip is a point on the handle, independent of the inventory icon's padding.
const grips = {
  sword: [21, 0.22, 0.78, -0.52], pick: [19, 0.19, 0.84, -0.08],
  axe: [19, 0.19, 0.82, -0.29], hammer: [15, 0.5, 0.82, 0.35],
  dagger: [8, 0.5, 0.81, 0.38], staff: [11, 0.5, 0.82, 0.32],
  wand: [12, 0.5, 0.84, 0.37], torch: [10, 0.5, 0.83, 0.36],
  berry: [9, 0.32, 0.84, 0.2], tent: [13, 0.24, 0.82, 0.05], fire: [11, 0.25, 0.85, 0.08]
}

// Rotate the held item around its grip and keep magical light on the tip.
function heldItem(g, game, key, art, pose) {
  if (!grips[key]) return
  const [width, u, v, angle] = grips[key]
  const image = art.sprites[art.gearKey(game.s, key)]
  const height = width * image.height / image.width
  const magic = key === 'staff' || key === 'wand'
  const aim = game.castAngle ?? 0
  const swing = game.hitTime ? 1.5 - game.hitTime * 8 : 0
  g.save()
  g.rotate(magic && game.hitTime ? Math.atan2(Math.sin(aim), pose.dir * Math.cos(aim)) + Math.PI / 2 :
    angle + swing + 0.08 * Math.sin(pose.phase))
  g.drawImage(image, -u * width, -v * height, width, height)
  if (magic || key === 'torch') {
    const color = magic ? crystalGlow(key, game.s.upgrades?.[key]) : '#ffb338dd'
    art.glow(g, 0, -v * height + 4, game.hitTime ? 15 : 8, color)
  }
  g.restore()
}

// Both hands follow their own shoulder. Shield and weapon move with the wrists.
function arm(g, sign, pose, game, art) {
  const {side, rise, lean, phase, running, key} = pose
  const worn = game.s.player.worn || {}
  const swing = Math.sin(phase) * (running ? 5 : 3)
  const armed = sign > 0 && grips[key]
  const reach = sign > 0 && game.hitTime ? 4 : 0
  const shield = sign < 0 && worn.shield
  const grip = armed ? (side ? 13 : 11) : shield && !side ? 11 : 9
  const hand = reach + (side && !armed && !shield ? lean + (phase ? -sign * swing : sign * 2) :
    sign * (grip - round(swing * 0.35)))
  const level = -11 - rise - (running ? 2 : 0) - round(sign * swing / 2) - reach / 2
  const shoulder = (side ? sign * 3 : sign * 7) + lean
  limb(g, shoulder, -17 - rise, hand, level, 3.5, '#8e4229')
  limb(g, shoulder, -17 - rise, (hand + shoulder) / 2, (level - 17 - rise) / 2, 3.5,
    game.s.equipped ? '#566381' : '#196777')
  // Rounded shoulder plates sit over the sleeve, below the scarf.
  const metal = game.s.equipped
  box(g, metal ? '#a5b8d7' : '#35b19d', shoulder - 1.5, -18 - rise, 3, 1)
  box(g, metal ? '#364061' : '#144955', shoulder - 2, -16 - rise, 4, 1)
  box(g, metal ? brass : '#61d8b8', shoulder - 1, -16 - rise, 1, 1)
  g.save()
  g.translate(hand, level)
  if (sign > 0) heldItem(g, game, key, art, pose)
  piece(g, gauntlet, worn.gloves || 0, -3, -2.5, 6, 5)
  if (worn.ring && sign > 0) {
    box(g, brass, 0, 0, 2, 1.5)
    box(g, trim[worn.ring], 0, 0, 1, 1)
  }
  if (shield) g.drawImage(art.sprites[art.gearKey(game.s, 'shield')], -6, -7, 12, 14)
  g.restore()
}

// Draw from the far side to the near side. Mirroring the whole pose keeps the
// dominant hand consistent when looking away or turning left.
export function drawTraveler(g, game, art, clock, lift) {
  const s = game.s, p = s.player, worn = p.worn || {}
  const side = p.face === 'left' || p.face === 'right', back = p.face === 'back'
  const phase = game.walk || 0, running = !!game.running && !!phase
  const rise = phase ? round(Math.abs(Math.sin(phase)) * (running ? 2.5 : 1.4)) : 0
  const lean = side && running ? 2 : 0
  const dir = p.face === 'left' || back ? -1 : 1
  const pose = {side, back, phase, running, riding: s.riding, rise, lean, dir, clock, key: profile(p).slots[s.slot]}
  g.save()
  g.translate(round(p.x), round(p.y) - lift)
  g.scale(dir, 1)
  if (game.invincible && game.invincible % 0.16 < 0.08) g.globalAlpha = 0.45
  if (!back || !worn.cape) cloak(g, pose, worn.cape)
  leg(g, pose, -1, worn.boots)
  leg(g, pose, 1, worn.boots)
  if (side) arm(g, -1, pose, game, art)
  g.save()
  g.translate(lean / 2, -rise)
  torso(g, pose, s, art)
  if (back && worn.cape) cloak(g, pose, worn.cape)
  g.restore()
  if (!side) arm(g, -1, pose, game, art)
  arm(g, 1, pose, game, art)
  head(g, pose, s, art)
  if (game.hitTime && !['wand', 'staff'].includes(pose.key)) {
    g.beginPath()
    g.arc(0, -10, 24, -1, 1)
    g.lineWidth = 2
    g.strokeStyle = '#fffdcdcc'
    g.stroke()
  }
  g.restore()
}
