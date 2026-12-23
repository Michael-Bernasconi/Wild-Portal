export const limit = 760
export const gate = {
  x: 116,
  y: -26
}
export const shrines = [
  {x: -546, y: 39, name: 'Sun', hint: 'West, across the bridge'},
  {x: 30, y: -504, name: 'Star', hint: 'North, beyond the pines'},
  {x: 130, y: 491, name: 'Moon', hint: 'South, along the trail'}
]
export const bridges = [39, -452, 503]

export const clamp = (x, l, h) => Math.max(l, Math.min(h, x))

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Return a repeatable stream of random values for a given seed.
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The river center and half-width drive both rendering and collision checks.
export function river(y) {
  return -194 + Math.sin(y / 54) * 22 + Math.sin(y / 20) * 4 + Math.sin(y / 10) * 1.5
}

export function width(y) {
  return 36 + Math.sin(y / 43) * 4 + Math.cos(y / 16) * 2
}

// Treat the river as impassable except at bridge crossings.
export function water(x, y) {
  return Math.abs(x - river(y)) < width(y) + 2 && !bridges.some(b => Math.abs(y - b) < 15)
}

// Estimate distance to the nearest path for terrain shading and object placement.
export function trail(x, y) {
  const west = Math.abs(y - 39 + clamp((x + 120) / 125, 0, 1) * 37 + Math.sin((x + 180) / 45) * 5)
  const north = Math.abs(
    x - (-60 + Math.sin(y / 69) * 39 + Math.cos(y / 28) * 6 + clamp((-y - 320) / 170, 0, 1) * 119))
  const south = Math.abs(
    x - (Math.sin(y / 62) * 32 + Math.sin(y / 24) * 6 + clamp((y - 115) / 300, 0, 1) * 101))
  const portal = Math.abs(y + Math.sin(x / 70) * 21 + Math.cos(x / 30) * 4)
  return Math.min(
    x < 8 ? west : 999, y < -6 ? north : 999, y > 0 ? south : 999,
    x > -10 && x < 119 ? portal : 999, Math.hypot(x, y) * 0.62,
    Math.hypot(x - gate.x, (y - gate.y) * 1.45) * 0.38)
}

// Collision uses the footprint at the base of each sprite.
export const solidRadius = {
  oak: 11,
  pine: 10,
  elm: 12,
  rock: 11,
  portal: 24,
  obelisk: 9,
  crystal: 10,
  sign: 5,
  tent: 14,
  fire: 6,
  mountain: 21
}

// Place fixed landmarks first, then use the seed to populate the surrounding wilderness.
export function makeWorld(seed) {
  const rng = random(seed)
  const objects = [], enemies = []

  function add(type, x, y, size, extra = {}) {
    objects.push({type, x, y, size, ...extra})
  }

  function enemy(type, x, y) {
    const hp = {slime: 30, wolf: 58, boss: 320}[type]
    enemies.push({type, x, y, home: {x, y}, hp, max: hp, cool: 0, wind: 0, flash: 0})
  }

  add('portal', gate.x, gate.y, 110)
  add('obelisk', 53, -36, 37)
  add('obelisk', 176, -23, 41)
  add('sign', -54, 10, 26)

  // The starting clearing stays recognizable for every world seed.
  for (const [type, spots] of Object.entries({
         oak: [
           [-109, -25, 88], [-52, -96, 100], [234, 9, 101], [94, 152, 88], [-267, 7, 92],
           [-92, 163, 95]
         ],
         pine: [
           [-155, -90, 64], [0, -68, 60], [191, -91, 73], [284, 35, 68], [238, 120, 80],
           [-282, 134, 86], [-126, 114, 58], [-311, -34, 86]
         ],
         elm: [
           [-18, 215, 106], [-326, 112, 105], [305, 173, 110], [171, 188, 100], [276, -51, 103],
           [37, -117, 95]
         ],
         rock: [
           [-79, 69, 40], [118, 69, 34], [202, -12, 28], [-130, -34, 27], [14, -64, 21],
           [-266, 95, 31], [51, 128, 26]
         ],
         bush: [
           [-24, -41, 30], [154, 90, 35], [-104, 85, 27], [212, 34, 32], [-260, -18, 35],
           [35, 172, 26]
         ],
         mushroom: [
           [87, 90, 16], [-100, -10, 15], [-119, 127, 18], [236, 7, 18], [12, -42, 13],
           [-254, 121, 15]
         ]
       }))
    for (const pos of spots) add(type, ...pos)

  for (const [i, s] of shrines.entries()) {
    add('crystal', s.x, s.y, 44, {shrine: i})
    for (const dir of [-1, 1]) add('obelisk', s.x + dir * 44, s.y - 12, 36)
    enemy(i === 0 ? 'slime' : 'wolf', s.x + 54, s.y + 52)
  }

  const trees = ['oak', 'pine', 'elm', 'pine']
  const tree = (x, y) => add(trees[Math.floor(rng() * 4)], x, y, 64 + Math.floor(rng() * 37))
  for (let x = -355; x < 365; x += 41) {
    for (let y of [-182, -131, 235]) {
      const tx = x + Math.floor(rng() * 18), ty = y + Math.floor(rng() * 33)
      if (Math.abs(tx - river(ty)) > width(ty) + 16 && trail(tx, ty) > 26) tree(tx, ty)
    }
  }

  // Keep the starting clearing, paths and shrine entrances free of random obstacles.
  for (let i = 0; i < 2700; i++) {
    const x = Math.floor(rng() * 1740 - 870), y = Math.floor(rng() * 1740 - 870)
    const edge = Math.max(Math.abs(x), Math.abs(y)) > limit
    if (
      !edge &&
      ((Math.abs(x) < 329 && y > -199 && y < 240) || trail(x, y) < 24 ||
       shrines.some(s => distance(s, {x, y}) < 76)))
      continue
    if (Math.abs(x - river(y)) < width(y) + 13) continue
    if (objects.some(o => distance(o, {x, y}) < (edge ? 26 : 35))) continue
    const roll = rng()
    if (edge || (y < -260 && Math.sin(x / 120) + Math.cos(y / 130) > 1.05))
      add('mountain', x, y, 75 + rng() * 42)
    else if (roll < 0.15)
      add('rock', x, y, 22 + rng() * 23)
    else if (roll < 0.27)
      add('bush', x, y, 26 + rng() * 11)
    else if (roll < 0.31)
      add('mushroom', x, y, 16)
    else
      tree(x, y)
  }

  enemy('slime', 191, 64)
  for (let i = 0; i < 42; i++) {
    const x = rng() * 1400 - 700, y = rng() * 1400 - 700
    if (Math.hypot(x, y) > 310 && !water(x, y)) enemy(rng() < 0.45 ? 'wolf' : 'slime', x, y)
  }
  return {objects, enemies}
}
