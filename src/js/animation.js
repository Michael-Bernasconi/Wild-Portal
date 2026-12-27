// Advance only by distance actually travelled. Running lengthens each step,
// and stopping returns the actor to its planted idle pose.
export function advanceStride(phase, distance, stride) {
  return distance > 0.001 ? ((phase || 0) + distance * Math.PI * 2 / stride) % (2 * Math.PI) : 0
}

const airborne = new Set(['shadowBat', 'starRay', 'caveBat', 'friend3', 'friend4', 'friend6', 'friend7'])
const hoppers = new Set(['mutantFrog', 'slime', 'friend5'])

// These figures have boots below the hem. Four-legged animals use a deeper
// cut so the front and hind legs can reach in opposite directions.
function legHeight(key) {
  if (/^(keeper|local|chemist|friend[89])/.test(key)) return 0.105
  if (key === 'boss' || key === 'scorpion' || key === 'mechSpider') return 0.13
  return 0.2
}

// Keep the top of each leg fixed at the hip and lift the foot on its return
// stroke. Overlap the body by one pixel to keep joints closed at full stride.
function steps(g, image, key, width, height, phase) {
  const sh = Math.round(image.height * legHeight(key))
  const joint = image.height - sh
  const length = height * sh / image.height
  const bob = Math.abs(Math.sin(phase))
  const rise = Math.round(bob * width * 0.043)
  for (const sign of [-1, 1]) {
    const lift = Math.max(0, Math.cos(phase) * sign)
    const start = sign < 0 ? 0 : Math.floor(image.width / 2)
    const end = sign < 0 ? Math.floor(image.width / 2) : image.width
    g.save()
    g.translate(sign * width * 0.22, -length - rise)
    g.transform(1, 0, Math.sin(phase) * sign * 0.55, 1, 0, 0)
    g.drawImage(image, start, joint - 2, end - start, sh + 2,
      sign < 0 ? -width * 0.28 : -width * 0.22, -1, width / 2, length + 1 + rise - lift * length * 0.48)
    g.restore()
  }
  // Shift weight over the planted foot. Keep the pivot at the hem so the
  // shoulders sway without opening a gap above the boots.
  g.translate(0, -length - rise)
  g.rotate(-Math.cos(phase) * (legHeight(key) < 0.12 ? 0.05 : 0.024))
  g.drawImage(image, 0, 0, image.width, joint,
    -width / 2, length - height, width, height - length + 0.5)
}

// Keep the original artwork for idle poses. Flying creatures bank into movement,
// while frogs and slimes crouch before leaving the ground.
export function drawActor(g, image, key, x, y, width, flip, phase, time, charge = false) {
  const height = Math.round(width * image.height / image.width)
  g.save()
  g.translate(Math.round(x), Math.round(y))
  if (flip) g.scale(-1, 1)
  if (airborne.has(key)) {
    const beat = time * 8 + (phase || 0)
    g.translate(0, Math.sin(beat) * 2)
    g.rotate(Math.sin(beat * 0.5) * 0.08 - (phase ? 0.12 : 0))
    g.drawImage(image, -width / 2, -height, width, height)
  } else if (phase && !charge && hoppers.has(key)) {
    const hop = Math.sin(phase)
    const lift = Math.max(0, hop) * width * 0.24
    const h = height + Math.min(0, hop) * height * 0.2
    g.drawImage(image, -width / 2, -h - lift, width, h)
  } else if (phase && !charge) {
    steps(g, image, key, width, height, phase)
  } else {
    const h = height - (charge ? 3 : Math.round(Math.sin(time * 3) * 0.7))
    g.drawImage(image, -width / 2, -h, width, h)
  }
  g.restore()
}
