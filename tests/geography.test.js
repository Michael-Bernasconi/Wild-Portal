import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, newGame} from '../src/js/game.js'
import {worlds} from '../src/js/realms.js'
import {
  bankDistance, bridgesFor, clearGround, eastWest, onMountain, peakTrail, river, summit, water
} from '../src/js/world.js'

// Convert a position along a river and an offset across it to map coordinates.
function crossing(index, t, offset = 0) {
  const r = river(t, index) + offset
  return eastWest(index) ? {x: t, y: r} : {x: r, y: t}
}

test('each channel has a distinct course and every deck connects both banks', () => {
  const courses = new Set()
  for (const [index, region] of worlds.entries()) {
    if (!region.river) continue
    const game = new Game(newGame(88, index))
    courses.add(JSON.stringify([-500, 0, 500].map(t => crossing(index, t))))
    for (const t of bridgesFor(index)) {
      // Water blocks movement just upstream, and building on the deck is forbidden.
      assert.equal(game.canStand(crossing(index, t - 20)), false, region.name)
      const center = crossing(index, t)
      assert.equal(clearGround(center.x, center.y, index, 14), false)
      for (let d = -55; d <= 55; d++) {
        assert.ok(game.canStand(crossing(index, t, d)), region.name + ' at ' + t + ', ' + d)
      }
    }
    for (const o of [...game.s.objects, ...game.s.enemies]) {
      assert.equal(water(o.x, o.y, index), false, region.name + ' ' + o.type)
    }
  }
  assert.equal(courses.size, 7)
  for (const index of [-1, 7]) {
    assert.equal(bankDistance(0, 0, index), Infinity)
    assert.deepEqual(bridgesFor(index), [])
  }
})

test('the northeast peak is solid only in the Wildlands and its trail stays open', () => {
  const cliff = {x: summit.x, y: summit.y - 100}
  assert.ok(summit.x > 0 && summit.y < 0)
  assert.equal(onMountain(cliff.x, cliff.y, 1), false)
  for (const seed of [7, 42, 88]) {
    const game = new Game(newGame(seed))
    assert.equal(game.canStand(cliff), false)
    for (let x = 0; x <= summit.x; x++) assert.ok(game.canStand({x, y: peakTrail(x)}))
    for (const o of [...game.s.objects, ...game.s.enemies]) assert.equal(onMountain(o.x, o.y), false)
  }
})

test('old saves move camps, characters and checkpoints to land only once', () => {
  const s = newGame(42, 1)
  delete s.terrainVersion
  const channel = crossing(1, 0)
  const tent = {type: 'tent', size: 56, ...channel}
  s.objects.push(tent, {type: 'rock', ...channel})
  Object.assign(s.player, channel)
  Object.assign(s.enemies[0], channel, {home: {...channel}})
  s.checkpoint = {...channel}
  s.items.crystal = 2

  // Simulate leaving a camp where the mountain now stands in an archived region.
  const archived = newGame(33)
  const cliff = {x: summit.x, y: summit.y - 140}
  const fire = {type: 'fire', size: 28, ...cliff}
  archived.objects.push(fire)
  s.visited[0] = {
    objects: archived.objects, enemies: archived.enemies, checkpoint: cliff, stage: 0, crystals: 1
  }
  const game = new Game(s)
  assert.equal(s.items.crystal, 2)
  assert.ok(s.objects.includes(tent) && clearGround(tent.x, tent.y, 1, 26))
  for (const point of [s.player, s.checkpoint, s.enemies[0], s.enemies[0].home])
    assert.ok(game.canStand(point))
  assert.deepEqual(new Game(JSON.parse(JSON.stringify(s))).s, s)
  assert.ok(game.travel(0))
  assert.equal(s.items.crystal, 1)
  assert.ok(game.canStand(s.checkpoint))
  assert.ok(s.objects.includes(fire) && clearGround(fire.x, fire.y, 0, 14))
})
