// Socket positions follow the original art. Coordinates are fractions of each sprite.
const sockets = {
  axe: [0.61, 0.39], pick: [0.66, 0.34], sword: [0.50, 0.64],
  hammer: [0.51, 0.24], dagger: [0.49, 0.6], staff: [0.49, 0.37], wand: [0.5, 0.42],
  armor: [0.51, 0.46], copperMail: [0.51, 0.43], ironMail: [0.49, 0.43], astralMail: [0.5, 0.42]
}

// Dark recesses, midtones and polished faces for each metal.
const finishes = [
  null,
  [[86, 35, 38], [219, 108, 48], [255, 232, 161]],
  [[23, 42, 105], [45, 154, 223], [196, 255, 255]],
  [[119, 53, 19], [255, 171, 27], [255, 255, 185]]
]
const gems = ['#ffffff', '#ff6935', '#55efff', '#c56aff']

// Match the casting glow to the crystal at the tip, even with a regional socket.
export function crystalGlow(key, level) {
  if (level) return gems[level] + 'cc'
  return key === 'staff' ? '#50daffcc' : '#b874ffcc'
}

const crystals = [
  null,
  [[106, 13, 61], [255, 74, 46], [255, 241, 161]],
  [[28, 38, 153], [20, 214, 249], [201, 255, 255]],
  [[69, 12, 144], [202, 66, 255], [255, 225, 255]]
]

// Shift the metal in bands while keeping the dark ink, leather and original highlights.
function temper(g, key, level, suit) {
  const {width, height} = g.canvas
  const pixels = g.getImageData(0, 0, width, height)
  const data = pixels.data
  const magic = key === 'wand' || key === 'staff'
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const light = (data[i] * 2 + data[i + 1] * 3 + data[i + 2]) / 6
    if (light < 35 || light > 245) continue
    const x = (i / 4 % width) / width, y = Math.floor(i / 4 / width) / height
    // Raised ridges across the pauldrons and finer diagonal folds along blades.
    const band = suit ? y + Math.abs(x - 0.5) * 0.61 : x - y * 0.74
    const ridge = Math.floor(band * 32) & 7
    // Keep the crystal facets separate from the etched bands on the shaft.
    const crystal = magic && y < 0.36 && data[i + 2] > data[i]
    const palette = crystal ? crystals[level] : finishes[level]
    const trim = !crystal && (ridge === 0 || (level >= 2 && ridge === 2))
    const value = Math.max(0, Math.min(2, (light - 35) / 105 + (crystal || trim ? 0.34 : 0)))
    const tone = value < 1 ? 0 : 1
    const amount = crystal || trim ? 0.96 : suit ? 0.29 : y < 0.62 ? 0.78 : 0.47
    for (let c = 0; c < 3; c++) {
      const color = palette[tone][c] + (palette[tone + 1][c] - palette[tone][c]) * (value - tone)
      data[i + c] += (color - data[i + c]) * amount
    }
  }
  g.putImageData(pixels, 0, 0)
}

// Draw blocky facets at the same relative size on the wand and the larger sheets.
function jewel(g, x, y, size, color) {
  g.save()
  g.translate(x, y)
  g.scale(size / 5, size / 5)
  for (let i = -4; i <= 4; i++) {
    const r = 4 - Math.abs(i)
    g.fillStyle = '#281933'
    g.fillRect(-r - 1, i, 2 * r + 2, 1)
    g.fillStyle = i < 1 ? '#fff3a1' : '#db7620'
    g.fillRect(-r, i, 2 * r, 1)
    if (r > 1) {
      g.fillStyle = color
      g.fillRect(1 - r, i, 2 * r - 2, 1)
    }
  }
  g.fillStyle = '#ffffff'
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}

// A stepped golden diadem sits on the traveler and on the crowned mail icon.
export function drawCrown(g, x, y, scale = 1) {
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  const rows = ['.....G.....', 'G...GYG...G', 'YG.GYWYG.GY', 'GYYYCYCYYYG', '.GCCCCCCCG.', '.YYYYYYYYY.', '.GGGGGGGGG.']
  const colors = {G: '#a54c19', Y: '#ffe56d', W: '#ffffff', C: '#47e9ff'}
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue
      g.fillStyle = colors[row[i]]
      g.fillRect(i - 5, j, 1, 1)
    }
  })
  g.restore()
}

// Work on a private canvas so a shop preview never changes a different save's gear.
export function gearTexture(source, key, level, suit, accent, crowned, inlay) {
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.max(64, source.width)
  const h = canvas.height = Math.round(w * source.height / source.width)
  const g = canvas.getContext('2d')
  g.imageSmoothingEnabled = false
  g.drawImage(source, 0, 0, w, h)
  if (level) temper(g, key, level, suit)
  const [u, v] = sockets[key], x = Math.round(u * w), y = Math.round(v * h)
  const unit = Math.min(w, h)
  const color = accent || gems[level]

  // Shoulder clasps and a gold chevron frame the breastplate at higher ranks.
  if (suit && level >= 2) {
    for (const sign of [-1, 1]) {
      const shoulder = x + sign * unit * 0.32
      if (level === 3) {
        for (let i = 0; i < 7; i++) {
          g.fillStyle = '#ffdb57'
          g.fillRect(x + sign * unit * 0.045 * i - unit * 0.035, y - i * unit * 0.022,
            unit * 0.07, unit * 0.055)
        }
      }
      jewel(g, shoulder, y - unit * 0.125, unit * 0.105, color)
    }
  }

  // The permanent inlay surrounds the gem so the current world's fitting stays visible.
  if (inlay) jewel(g, x, y, unit * (0.25 + level * 0.025), inlay)
  jewel(g, x, y, unit * (0.117 + level * 0.025), color)
  if (level === 3 && !suit) {
    const [a, b] = tips[key]
    jewel(g, w * a, h * b, unit * 0.106, color)
  }
  if (crowned) drawCrown(g, Math.round(w * 0.48), Math.round(h * 0.04), Math.round(unit / 22))
  return canvas
}

// A second stone marks the tip or pommel of a fully upgraded tool.
const tips = {
  axe: [0.19, 0.83], pick: [0.22, 0.85], sword: [0.31, 0.85],
  hammer: [0.51, 0.87], staff: [0.49, 0.88], dagger: [0.48, 0.88], wand: [0.5, 0.86]
}
