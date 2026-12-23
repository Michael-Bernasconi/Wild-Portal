import test from 'node:test'
import assert from 'node:assert/strict'
import {GameAudio} from '../src/js/audio.js'
import {Game, newGame} from '../src/js/game.js'
import {gate, river} from '../src/js/world.js'

// Record scheduled notes and noise without requiring a browser or audio device.
function recorder() {
  const audio = new GameAudio()
  const sounds = []
  audio.context = {currentTime: 0, state: 'running'}
  audio.tone = (...values) => sounds.push(['note', ...values])
  audio.puff = (...values) => sounds.push(['noise', ...values])
  return {audio, sounds}
}

test('older saves keep their mute setting and invalid volume levels stay in range', () => {
  const audio = new GameAudio()
  audio.restore(false)
  assert.equal(audio.enabled, false)
  audio.restore(true, {music: -2, effects: 110, ambience: null})
  assert.deepEqual(audio.levels, {effects: 100, ambience: 75, music: 0})
  assert.doesNotThrow(() => audio.play('wood'))
})

test('repeated impacts are limited and muted or hidden effects are ignored', () => {
  const {audio, sounds} = recorder()
  audio.play('wood')
  const count = sounds.length
  assert.ok(count > 0)
  audio.play('wood')
  audio.enabled = false
  audio.play('dash')
  audio.enabled = true
  audio.hidden = true
  audio.play('level')
  audio.hidden = false
  audio.levels.effects = 0
  audio.play('win')
  assert.equal(sounds.length, count)

  // Advance the simulated audio clock beyond the repeat delay.
  audio.context.currentTime += 0.32
  audio.levels.effects = 75
  audio.play('wood')
  assert.equal(sounds.length, count * 2)
})

test('footsteps follow distance and change on wooden bridges', () => {
  const {audio, sounds} = recorder()
  audio.footsteps({x: 0, y: 0})
  audio.footsteps({x: 0, y: 0})
  audio.footsteps({x: 10, y: 0})
  assert.equal(sounds.length, 0)
  audio.footsteps({x: 20, y: 0})
  const path = sounds[0]
  assert.equal(path[0], 'noise')

  sounds.length = 0
  audio.resetScene()
  const x = river(39)
  audio.footsteps({x: x - 20, y: 39})
  audio.footsteps({x, y: 39})
  assert.notEqual(sounds[0][1], path[1])
})

test('river and portal ambience follow the player', () => {
  const {audio} = recorder()
  const levels = {}

  // Capture the target volumes without waiting for the fades to finish.
  for (const name of ['stream', 'wind', 'hum', 'shimmer']) {
    audio[name] = {setTargetAtTime: value => levels[name] = value}
  }
  audio.landscape({player: gate, objects: []}, false, 1)
  assert.ok(levels.hum > 0 && levels.stream === 0)
  audio.landscape({player: {x: river(39), y: 39}, objects: []}, true, 2)
  assert.ok(levels.stream > 0 && levels.hum === 0)
})

test('combat and crafting cues follow successful actions and cooldowns', () => {
  const state = newGame(42)
  const events = []
  const game = new Game(state, (type, name) => {
    if (type === 'sound') events.push(name)
  })
  game.craft('sword')
  assert.equal(events.length, 0)
  Object.assign(state.items, {wood: 12, stone: 12})
  game.craft('fire')
  game.craft('sword')
  game.attack()
  game.attack()
  game.dodge(1, 0)
  game.dodge(1, 0)
  assert.deepEqual(events, ['build', 'craft', 'sword', 'dash'])
})
