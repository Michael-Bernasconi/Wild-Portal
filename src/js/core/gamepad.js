// The browser's standard gamepad layout uses Xbox button positions.
const buttons = [
  'a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs',
  'up', 'down', 'left', 'right'
]

// Map gameplay buttons to the same actions used by the keyboard and menus.
const shortcuts = {
  menu: 'settings',
  view: 'map',
  y: 'pack',
  up: 'craft',
  down: 'berries',
  lb: 'previous',
  rb: 'next',
  left: 'previous',
  right: 'next',
  b: 'dash',
  rs: 'help'
}
const shortcutButtons = Object.keys(shortcuts)

// Ignore drift near the center, then scale the remaining travel to full speed.
function movement([x = 0, y = 0]) {
  const length = Math.hypot(x, y)
  const deadZone = 0.2
  if (length <= deadZone) return [0, 0]

  const speed = (Math.min(length, 1) - deadZone) / (1 - deadZone)
  return [x * speed / length, y * speed / length]
}

export class Controller {
  // Track held buttons across frames so each press triggers a single action.
  constructor() {
    this.index = null
    this.held = new Set()
    this.direction = 0
    this.repeatAt = 0
    this.gathering = false
  }

  // Read a fresh snapshot each frame. Copy button states because browsers can reuse objects.
  read(pads, dialog, timestamp) {
    const available = Array.from(pads).filter(pad => pad?.connected && pad.mapping === 'standard')
    const pad = available.find(pad => pad.index === this.index) ?? available[0]
    const changed = this.index !== (pad?.index ?? null)
    if (changed) {
      this.index = pad?.index ?? null
      this.held.clear()
      this.direction = 0
      this.gathering = false
    }
    if (!pad) return {disconnected: changed, x: 0, y: 0}

    // Analog triggers report pressure, while most buttons report only a pressed state.
    const held = new Set(buttons.filter((name, i) => {
      const button = pad.buttons[i]
      return button?.pressed || button?.value > 0.5
    }))
    // Detect the first frame of a press so a held button cannot repeat actions.
    const pressed = name => held.has(name) && !this.held.has(name)
    const [x, y] = movement(pad.axes)
    const scroll = Math.abs(pad.axes[3]) > 0.25 ? pad.axes[3] : 0
    const input = {active: !!(x || y || held.size || (dialog && scroll)), x: 0, y: 0}

    if (dialog) {
      // A held while opening a panel must never confirm its first option.
      this.gathering = false
      if (pressed('b') || pressed('menu') || (pressed('view') && dialog === 'map') ||
          (pressed('y') && dialog === 'pack') || (pressed('rs') && dialog === 'help')) {
        input.command = 'resume'
      } else if (pressed('a')) {
        input.command = 'confirmChoice'
      }
      if (dialog === 'room') {
        input.x = x + Number(held.has('right')) - Number(held.has('left'))
        input.y = y + Number(held.has('down')) - Number(held.has('up'))
      } else input.step = this.menuStep(held, x, y, timestamp)
      input.scroll = scroll
    } else {
      // A direction used to open a menu must be released before it moves the selection.
      this.direction = this.menuDirection(held, x, y)
      this.repeatAt = Infinity
      input.x = x
      input.y = y
      input.run = held.has('lt') || held.has('ls')
      input.attack = held.has('x') || held.has('rt')
      input.interact = pressed('a')
      this.gathering = input.interact || (this.gathering && held.has('a'))
      input.gather = this.gathering
      // LT modifies the right stick click, leaving both shoulder buttons for gear.
      input.command = held.has('lt') && pressed('rs') ? 'ability' :
        held.has('lt') && pressed('y') ? 'companions' : shortcuts[shortcutButtons.find(pressed)]
    }

    this.held = held
    return input
  }

  // Combine the D-pad and the dominant stick axis into one navigation step.
  menuDirection(held, x, y) {
    const axis = Math.abs(x) > Math.abs(y) ? x : y
    if (held.has('up') || held.has('left')) return -1
    if (held.has('down') || held.has('right')) return 1
    return Math.abs(axis) > 0.5 ? Math.sign(axis) : 0
  }

  // Step once on press, then repeat at a steady rate while the direction is held.
  menuStep(held, x, y, timestamp) {
    const direction = this.menuDirection(held, x, y)
    const changed = direction !== this.direction
    this.direction = direction
    if (!direction || (!changed && timestamp < this.repeatAt)) return 0
    this.repeatAt = timestamp + (changed ? 360 : 145)
    return direction
  }
}
