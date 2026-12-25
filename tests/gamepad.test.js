import test from 'node:test'
import assert from 'node:assert/strict'
import {Controller} from '../src/js/gamepad.js'
import {Game, newGame} from '../src/js/game.js'

// Reuse one device object to model browsers that mutate button states in place.
function mockPad() {
  const controller = new Controller()
  const pad = {
    connected: true, mapping: 'standard', index: 1,
    axes: [0, 0, 0, 0],
    buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))
  }

  function read(indices = [], dialog = '', time = 0) {
    pad.buttons.forEach((button, i) => button.pressed = indices.includes(i))
    return controller.read([null, pad], dialog, time)
  }

  return {pad, read}
}

test('stick drift is ignored and partial travel controls walking speed', () => {
  const {pad, read} = mockPad()
  pad.axes = [0.1, -0.08]
  assert.equal(read().active, false)

  pad.axes = [0.6, 0]
  const {x, y} = read()
  const game = new Game(newGame(21))
  game.update(0.01, x, y, false)
  assert.ok(Math.abs(game.s.player.x - 0.34) < 0.001)

  pad.axes = [1, -1]
  const diagonal = read()
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 0.001)
})

test('Xbox shortcuts trigger once per press, while attacks and sprint can be held', () => {
  const {pad, read} = mockPad()
  for (const [index, command] of [
    [1, 'dash'], [3, 'pack'], [4, 'previous'], [5, 'next'], [8, 'map'], [9, 'settings'],
    [11, 'help'], [12, 'craft'], [13, 'berries'], [14, 'previous'], [15, 'next']
  ]) {
    assert.equal(read([index]).command, command)
    assert.equal(read([index]).command, undefined)
  }
  assert.equal(read([2]).attack, true)
  assert.equal(read([2]).attack, true)
  assert.equal(read([10]).run, true)
  pad.buttons[6].value = 0.8
  pad.buttons[7].value = 0.9
  assert.equal(read().run, true)
  assert.equal(read().attack, true)
})

test('holding A gathers but cannot confirm a dialog or interact again after closing it', () => {
  const {read} = mockPad()
  assert.equal(read([0]).interact, true)
  assert.equal(read([0]).gather, true)
  assert.equal(read([0], 'locked').command, undefined)
  read([], 'locked')
  assert.equal(read([0], 'locked').command, 'confirmChoice')
  assert.equal(read([0]).gather, false)
  assert.equal(read([1], 'locked').command, 'resume')
  assert.equal(read([1]).command, undefined)
})

test('opening crafting does not skip the first recipe and navigation repeats predictably', () => {
  const {pad, read} = mockPad()
  read([12])
  assert.equal(read([12], 'craft', 400).step, 0)
  read([], 'craft', 410)
  assert.equal(read([13], 'craft', 420).step, 1)
  assert.equal(read([13], 'craft', 500).step, 0)
  assert.equal(read([13], 'craft', 800).step, 1)
  pad.axes = [-1, 0, 0, 0.8]
  const input = read([], 'craft', 810)
  assert.equal(input.step, -1)
  assert.equal(input.scroll, 0.8)
  assert.equal(input.x, 0)
})

test('disconnect clears held buttons and unsupported layouts are ignored', () => {
  const {pad, read} = mockPad()
  read([1])
  pad.connected = false
  assert.equal(read().disconnected, true)
  assert.equal(read().disconnected, false)
  pad.connected = true
  assert.equal(read([1]).command, 'dash')
  pad.mapping = ''
  assert.equal(read([2]).attack, undefined)
})
