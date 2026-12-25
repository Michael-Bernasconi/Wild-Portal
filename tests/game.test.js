import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, newGame, quest, maxHP} from '../src/js/game.js'
import {gate, gateFor, shrinesFor, bridges, river, distance} from '../src/js/world.js'

// Advance time in fixed steps without waiting for real animation frames.
function tick(game, seconds) {
  for (let i = 0; i < seconds * 60; i++) game.update(1 / 60, 0, 0, false)
}

test('world generation is repeatable and bridges are passable', () => {
  const game = new Game(newGame(55))
  assert.deepEqual(game.s, newGame(55))
  assert.notDeepEqual(game.s.objects, newGame(77).objects)
  for (const y of bridges) {
    for (let i = -42; i < 42; i++) assert.ok(game.canStand({x: river(y) + i, y}))
  }
  assert.ok(!game.canStand({x: river(0), y: 0}))
})

test('gather, craft, mine all three crystals and defeat the portal guardian', () => {
  const s = newGame(129), p = s.player
  const events = []
  const game = new Game(s, (...args) => events.push(args))

  // Place the player in reach to test interactions independently of navigation.
  function approach(o) {
    p.x = o.x
    p.y = o.y + 21
    assert.equal(game.nearby(), o)
  }

  assert.equal(quest(s)[0], 'First Steps')
  assert.equal(game.craft('pick'), false)
  for (const type of ['oak', 'rock']) {
    const o = s.objects.find(a => a.type === type && (type === 'oak' || a.x === -79))
    approach(o)
    game.interact()
    tick(game, 0.4)
    game.interact()
    tick(game, 0.4)
    assert.ok(!s.objects.includes(o))
  }

  assert.equal(quest(s)[0], 'Tools of Survival')

  const crystals = s.objects.filter(o => o.type === 'crystal')
  approach(crystals[0])
  game.interact()
  assert.equal(s.items.crystal, 0)
  assert.ok(game.craft('pick'))
  assert.equal(s.items.wood + s.items.stone, 0)
  assert.equal(game.craft('pick'), false)
  const portal = s.objects.find(o => o.type === 'portal')
  game.interact(portal)
  assert.deepEqual(events.at(-1), ['panel', 'locked'])
  assert.equal(s.stage, 0)
  for (const o of crystals) {
    approach(o)
    game.interact()
    tick(game, 0.4)
    assert.ok(o.depleted)
    assert.notEqual(game.nearby(), o)
  }
  assert.equal(s.items.crystal, 3)
  for (const [x, y] of [[-52, -96], [234, 9], [118, 69], [14, -64]]) {
    const o = s.objects.find(a => a.x === x && a.y === y)
    approach(o)
    game.interact()
    tick(game, 0.4)
    if (o.damaged) {
      game.interact()
      tick(game, 0.4)
    }
  }
  assert.ok(game.craft('sword'))
  assert.ok(p.level > 1)
  Object.assign(p, {x: gate.x, y: gate.y + 25})
  // The gate should start combat on the first press without opening a dialog.
  assert.equal(game.prompt(game.nearby()), 'Insert 3 crystals')
  assert.equal(game.canGather(portal), false)
  events.length = 0
  game.interact()
  assert.equal(s.stage, 1)
  assert.equal(s.items.crystal, 0)
  assert.equal(quest(s)[0], 'The Guardian')
  assert.ok(events.some(([type, name]) => type === 'sound' && name === 'awaken'))
  assert.ok(!events.some(([type]) => type === 'panel'))
  assert.equal(events.at(-1)[0], 'save')
  game.interact(portal)
  assert.equal(s.enemies.filter(e => e.type === 'boss').length, 1)

  for (let i = 0; i < 30 && s.stage === 1; i++) {
    game.attack()
    tick(game, 0.34)
  }
  assert.equal(s.stage, 2)
  game.interact()
  assert.equal(s.stage, 3)
  assert.equal(events.at(-1)[0], 'win')
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
})

test('camp checkpoint, damage, hunger and healing survive a reload', () => {
  let game = new Game(newGame(90))
  const s = game.s, p = s.player
  Object.assign(s.items, {wood: 30, stone: 30, berry: 1})
  assert.ok(game.craft('tent'))
  assert.ok(game.craft('fire'))
  assert.ok(game.craft('armor'))
  p.food = 30
  p.hp = 42
  game.select(4)
  assert.equal(p.food, 62)
  assert.equal(p.hp, 67)
  game = new Game(JSON.parse(JSON.stringify(s)))
  tick(game, 1)
  assert.ok(game.s.player.hp > 67)
  Object.assign(game.s.player, {hp: 0, x: 500, y: 500})
  tick(game, 0.1)
  assert.equal(distance(game.s.player, s.checkpoint), 0)
  assert.equal(game.s.player.hp, maxHP(game.s.player))
})

test('all shrines and the portal can be reached from spawn on foot', () => {
  const routes = [0, 2, 63, 111, 312, 12431].map(seed => [seed, 0])
  for (let i = 1; i < 8; i++) routes.push([55, i], [1234, i])
  for (const [seed, index] of routes) {
    const game = new Game(newGame(seed, index))
    const goals = [...shrinesFor(index), gateFor(index)]

    const open = [{x: 0, y: 8}], visited = new Set()

    // Group obstacles by cell to limit collision checks during the path search.
    const nearby = new Map()
    for (const o of game.s.objects) {
      const cell = Math.floor(o.x / 60) + ',' + Math.floor(o.y / 60)
      if (!nearby.has(cell)) nearby.set(cell, [])
      nearby.get(cell).push(o)
    }

    const cells = new Map()
    for (const pos of open) {
      for (const goal of goals)
        if (distance(goal, pos) < 28) goals.splice(goals.indexOf(goal), 1)
      if (!goals.length) break
      for (const [x, y] of [[8, 0], [0, 8], [-8, 0], [0, -8]]) {
        const next = {x: pos.x + x, y: pos.y + y}
        const key = next.x + ',' + next.y
        if (visited.has(key)) continue
        visited.add(key)
        const i = Math.floor(next.x / 60), j = Math.floor(next.y / 60), cell = i + ',' + j
        if (!cells.has(cell)) {
          const objects = []
          for (let a = i - 1; a <= i + 1; a++)
            for (let b = j - 1; b <= j + 1; b++) objects.push(...(nearby.get(a + ',' + b) || []))
          cells.set(cell, objects)
        }
        game.s.objects = cells.get(cell)
        if (game.canStand(next)) open.push(next)
      }
    }
    assert.equal(goals.length, 0, `World ${index + 1} • seed ${seed}`)
  }
})

test('a partial set stays in the backpack and reloading combat preserves one boss', () => {
  const state = newGame(37)
  const game = new Game(state)
  Object.assign(state.items, {pick: 1, crystal: 2})
  const portal = state.objects.find(o => o.type === 'portal')
  game.interact(portal)
  assert.equal(state.items.crystal, 2)
  assert.equal(state.stage, 0)
  assert.ok(!state.enemies.some(e => e.type === 'boss'))

  state.items.crystal++
  game.interact(portal)
  const resumed = new Game(JSON.parse(JSON.stringify(state)))
  resumed.interact(resumed.s.objects.find(o => o.type === 'portal'))
  assert.equal(resumed.s.stage, 1)
  assert.equal(resumed.s.items.crystal, 0)
  assert.equal(resumed.s.enemies.filter(e => e.type === 'boss').length, 1)
})
