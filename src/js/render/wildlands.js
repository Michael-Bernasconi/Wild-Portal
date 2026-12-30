import {coastY, ridgeLimit, river, width, summit, limit} from '../world/world.js'

// Use the same rock face as Highcrest. Vary scale, exposure and spacing along
// each ridge, drawing only the peaks that intersect the current camera.
const ridge = ridgeLimit

// Keep the shape of the range stable when the camera revisits it.
const variation = i => 0.5 + 0.5 * Math.sin(i * 36.617 + 1.32)
const round = Math.round

// Layer the mountain ranges behind the trails and mark the solid edges with rocks.
function peaks(g, images, x, y, w, h) {
  const last = x + w, bottom = y + h
  // Skip offscreen peaks and mirror alternate silhouettes to break repetition.
  function peak(a, b, size, seed) {
    if (a + size / 2 < x || a - size / 2 > last || b < y || b - size > bottom) return
    const height = round(size * (0.63 + variation(seed) * 0.2))
    g.save()
    g.translate(round(a), round(b))
    if (seed % 2) g.scale(-1, 1)
    g.drawImage(images.summit, -round(size / 2), -height, size, height)
    g.restore()
  }

  // The headwaters emerge below the north range. Smaller foothills join the
  // climbable peak to the northeast border, behind the ladder and its shelf.
  if (y < -ridge + 24) {
    g.fillStyle = '#37496a'
    g.fillRect(x, y, w, -ridge - y)
    for (let layer = 2; layer >= 0; layer--) {
      for (let i = Math.floor(x / 116) - 2; i < last / 116 + 2; i++) {
        const a = i * 116 + layer * 52
        peak(a, -ridge + 12 - layer * 88 - variation(i) * 12,
          round(190 + variation(i + layer * 17) * 145), i + layer)
      }
    }
  }
  if (last > summit.x && y < summit.y) {
    for (let i = -10; i <= -5; i++) {
      const row = i * 103
      for (let j = 0; j < 4; j++)
        peak(715 + j * 117 + 25 * variation(i + j), row - j * 15, round(246 + 60 * variation(i - j)), i + j)
    }
  }
  for (const side of [-1, 1]) {
    if ((side < 0 ? -x : last) < ridge - 30) continue
    for (let layer = 2; layer >= 0; layer--) {
      const offset = ridge + 95 + layer * 120
      for (let i = Math.floor(y / 84) - 1; i < bottom / 84 + 4; i++) {
        const base = i * 84 + layer * 33
        if (base > coastY(side * offset) + 16) continue
        peak(side * offset, base, round(235 + 42 * variation(i + layer)), i)
      }
    }
  }

  // Small stones mark the collision line below the irregular mountain silhouettes.
  function stone(a, b, i) {
    const size = round(21 + variation(i) * 19)
    g.drawImage(images.rock, round(a - size / 2), round(b - size * 0.65), size, round(size * 0.8))
  }
  for (let i = Math.floor(y / 18); i <= (bottom + 35) / 18; i++) {
    for (const sign of [-1, 1]) {
      const a = sign * (ridge + 7 + variation(i) * 7)
      const b = i * 18 + variation(i * sign) * 7
      if (a > x - 25 && a < last + 25 && b < coastY(a)) stone(a, b, i * sign)
    }
  }
  if (y < -ridge + 14) {
    for (let i = Math.floor(x / 21); i < last / 21 + 1; i++) {
      const a = i * 21
      if (Math.abs(a - river(-ridge)) > width(-ridge)) stone(a, -ridge + variation(i) * 6, i)
    }
  }
}

// Wave crests travel toward the sand. Leave a gap where the river meets the sea.
function surf(g, x, y, w, h, time) {
  for (let i = Math.floor(x / 3); i <= (x + w) / 3; i++) {
    const a = i * 3, shore = coastY(a)
    if (Math.abs(a - river(shore)) < width(shore) - 2) continue
    const wave = time * 1.8 + a / 32
    const b = shore + round(2 * Math.sin(wave) + variation(i) * 2)
    g.fillStyle = '#e5fff5'
    g.fillRect(a, b, 3, 2)
    if (Math.sin(wave + i * 0.09) > -0.3) {
      g.fillStyle = '#afffe5aa'
      g.fillRect(a, b + round(12 + Math.cos(wave) * 4), 3, 1)
    }
  }
  g.fillStyle = '#dcfffcbb'
  for (let i = Math.floor(x / 16); i < (x + w) / 16; i++) {
    const a = i * 16
    for (let j = 0; j < 5; j++) {
      const b = coastY(a) + 22 + variation(i + j * 71) * 205
      if (b > y + h || Math.sin(i * j + time * 2) < -0.15) continue
      g.fillRect(a + round(Math.sin(time + j) * 4), round(b), 5 + j, 1)
      g.fillRect(a - 4, round(b) + 2, 3, 1)
    }
  }
}

// Only paint the ridges and surf when a world edge enters view.
export function drawWildlands(g, images, x, y, w, h, t) {
  if (y < -ridge + 30 || x < -ridge + 30 || x + w > ridge - 30 || (x + w > summit.x && y < summit.y))
    peaks(g, images, x, y, w, h)
  if (y + h > limit - 70) surf(g, x, y, w, h, t)
}

// Paint both maps at their native scale so the coast tracks the player's position.
export function mapWildlands(g, px, py, scale) {
  const n = g.canvas.width
  const size = Math.max(7, round(scale * 42))
  // Paint a snow-capped marker at map scale.
  function marker(x, y) {
    if (x < -size || x > n + size || y < -size || y > n + size) return
    g.fillStyle = '#35405b'
    g.beginPath()
    g.moveTo(x, y - size)
    g.lineTo(x + size, y + size / 2)
    g.lineTo(x - size, y + size / 2)
    g.fill()
    g.fillStyle = '#f1faff'
    g.beginPath()
    g.moveTo(x, y - size + 1)
    g.lineTo(x + size * 0.43, y - size * 0.22)
    g.lineTo(x - size * 0.43, y - size * 0.22)
    g.fill()
  }
  g.fillStyle = '#50607b'
  g.fillRect(0, 0, n, Math.max(0, py(-ridge)))
  g.fillRect(0, 0, Math.max(0, px(-ridge)), n)
  g.fillRect(px(ridge), 0, Math.max(0, n - px(ridge)), n)
  for (let a = -ridge; a < ridge; a += 48) {
    marker(px(a), py(-ridge))
    if (a < coastY(-ridge)) marker(px(-ridge), py(a))
    if (a < coastY(ridge)) marker(px(ridge), py(a))
  }
  if (py(limit - 90) > n) return
  for (let j = 0; j < n; j++) {
    const a = (j - px(0)) / scale
    const b = py(coastY(a))
    if (Math.abs(a - river(coastY(a))) > width(coastY(a))) {
      g.fillStyle = '#ffdb91'
      g.fillRect(j, b - 4, 1, 4)
    }
    g.fillStyle = '#47dcd7'
    g.fillRect(j, b, 1, 3)
    g.fillStyle = '#197bad'
    g.fillRect(j, b + 3, 1, n)
  }
}
