import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, newGame, slots, quest} from '../src/js/game.js'
import {worlds} from '../src/js/realms.js'
import {gateFor, routesFor, distance, water, trail} from '../src/js/world.js'

// Let the shared gathering and attack cooldown run out.
function tick(game) {
  for (let i = 0; i < 21; i++) game.update(1 / 60, 0, 0, false)
}

test('the cave offers a torch and a pickaxe before the first gate', () => {
  const game = new Game(newGame(55, -1))
  const s = game.s
  assert.equal(quest(s)[0], 'Awakening')
  assert.equal(game.nearby().type, 'torch')
  game.interact()
  assert.equal(slots[s.slot], 'torch')
  assert.equal(game.travel(1), false)
  const find = type => s.objects.find(o => o.type === type)
  for (const type of ['iron', 'logs', 'rock', 'rock']) {
    game.interact(find(type))
    tick(game)
  }
  assert.equal(s.items.iron, 0)
  assert.ok(game.craft('pick'))
  for (const type of ['copper', 'iron']) {
    game.interact(find(type))
    tick(game)
    assert.equal(s.items[type], 2)
  }
  for (let i = 0; i < 100; i++) game.update(1 / 60, 0, -1, false)
  assert.equal(s.world, 0)
  assert.ok(find('cave'))
  assert.ok(game.canStand(s.player))
  game.interact(find('cave'))
  assert.equal(s.world, -1)
  assert.deepEqual(s.objects.map(o => o.type), ['exit'])
})

test('ore costs, armor swapping and attacking while carrying a torch', () => {
  const game = new Game(newGame(17))
  const s = game.s
  Object.assign(s.items, {wood: 40, stone: 40, copper: 4, iron: 5})
  assert.equal(game.craft('ironMail'), false)
  assert.equal(s.items.wood, 40)
  assert.equal(game.equipArmor('ironMail'), false)
  s.items.iron++
  for (const key of ['armor', 'copperMail', 'ironMail', 'torch']) assert.ok(game.craft(key))
  assert.equal(s.items.copper + s.items.iron, 0)
  assert.equal(s.equipped, 'ironMail')
  for (const [key, damage] of [['copperMail', 10], ['ironMail', 8], ['armor', 12]]) {
    assert.ok(game.equipArmor(key))
    game.invincible = 0
    const hp = s.player.hp
    game.damage(20)
    assert.equal(s.player.hp, hp - damage)
    assert.equal(slots[s.slot], 'torch')
  }
  const enemy = s.enemies[0]
  Object.assign(enemy, {x: 0, y: 8})
  game.attack()
  assert.ok(enemy.hp < enemy.max)
})

test('all eight local crystal sets, guardians, portals and camps survive travel', () => {
  let game = new Game(newGame(7))
  Object.assign(game.s.items, {wood: 40, stone: 40})
  for (const key of ['pick', 'sword', 'armor', 'tent']) assert.ok(game.craft(key))
  let previousHP = 0
  const animals = new Set()
  assert.equal(worlds.length, 8)
  for (const [i, region] of worlds.entries()) {
    if (i) assert.ok(game.travel(i))
    const s = game.s
    assert.equal(game.travel(i + 1), false)
    assert.equal(s.items.crystal, 0)
    // Recover stamina as on a walk to the first ruin.
    for (let j = 0; j < 18; j++) tick(game)
    assert.equal(s.stage, 0)
    assert.ok(game.canStand(s.player))
    for (const enemy of s.enemies) animals.add(enemy.skin)

    // Stock up before leaving the clearing for an isolated arena.
    for (const bush of s.objects.filter(o => o.type === 'bush').slice(0, 3)) {
      game.interact(bush)
      tick(game)
    }
    for (const crystal of s.objects.filter(o => o.type === 'crystal')) {
      game.interact(crystal)
      tick(game)
    }
    assert.equal(s.items.crystal, 3)
    const gate = gateFor(i)
    const portal = s.objects.find(o => o.type === 'portal')
    // Mining the third crystal leaves time to prepare. Insertion starts combat.
    assert.equal(s.stage, 0)
    assert.equal(quest(s)[0], 'Return to the gate')
    Object.assign(s.player, {x: gate.x, y: gate.y + 25})
    assert.equal(game.nearby(), portal)
    game.interact()
    assert.equal(s.stage, 1)
    assert.equal(s.items.crystal, 0)
    assert.equal(slots[s.slot], 'sword')
    const boss = s.enemies.find(e => e.type === 'boss')
    assert.equal(boss.skin, region.fauna?.[1] || 'boss')
    assert.ok(distance(boss.home, portal) < 80)
    assert.ok(game.canStand(boss.home))
    assert.ok(boss.max > previousHP)
    previousHP = boss.max
    for (let j = 0; j < 65 && s.stage === 1; j++) {
      if (s.player.hp < 60 && s.items.berry) game.select(4)
      game.attack()
      tick(game)
    }
    assert.equal(s.stage, 2, region.name)
    game.interact(portal)
    assert.equal(s.stage, 3)
    game = new Game(JSON.parse(JSON.stringify(s)))
  }
  assert.equal(animals.size, 16)
  assert.ok(JSON.stringify(game.s).length < 2400000)
  assert.ok(game.travel(0))
  assert.ok(game.s.objects.some(o => o.type === 'tent'))
  assert.equal(game.s.stage, 3)
  assert.equal(game.s.items.crystal, 0)
  assert.ok(game.travel(7))
  assert.equal(game.s.stage, 3)
})

test('old saves keep their gear and unlock the second world after a Wildlands win', () => {
  const s = newGame(71)
  s.objects = s.objects.filter(o => !['iron', 'copper', 'cave'].includes(o.type))
  for (const key of ['world', 'unlocked', 'visited', 'equipped']) delete s[key]
  delete s.items.copper
  delete s.items.iron
  s.stage = 3
  Object.assign(s.items, {armor: 1, pick: 1, crystal: 3})
  const game = new Game(s)
  assert.equal(s.equipped, 'armor')
  assert.equal(s.items.copper + s.items.iron, 0)
  for (const key of ['iron', 'copper', 'cave']) assert.ok(s.objects.some(o => o.type === key))
  assert.equal(game.travel(2), false)
  assert.ok(game.travel(1))
  game.interact(s.objects.find(o => o.type === 'crystal'))
  assert.ok(game.travel(0))
  assert.equal(s.items.crystal, 0)
  assert.ok(game.travel(1))
  assert.equal(s.items.crystal, 1)
})

test('discharges and meteors have safe intervals, acid also drains stamina', () => {
  for (const index of [4, 5, 6, 7]) {
    const game = new Game(newGame(92, index))
    const s = game.s
    const hazard = s.objects.find(o => o.type === worlds[index].hazard)
    Object.assign(s.player, {x: hazard.x, y: hazard.y - 15})
    if (index >= 6) {
      s.time = index === 6 ? 4 : 1
      game.update(0.01, 0, 0, false)
      assert.equal(s.player.hp, 100)
    }
    s.time = index === 7 ? 4 : 1
    game.update(0.01, 0, 0, false)
    assert.ok(s.player.hp < 100)
    if (index === 5) assert.ok(s.player.energy < 100)
  }
})

test('the last world blocks empty space and allows its causeways', () => {
  const game = new Game(newGame(55, 7))
  assert.equal(game.canStand({x: 340, y: 170}), false)
  assert.ok(game.canStand({x: 320, y: -27}))
})

test('each gate has a unique position, a clear arena and a continuous route', () => {
  const positions = new Set()
  for (const [index, region] of worlds.entries()) {
    const gate = gateFor(index)
    positions.add(gate.x + ',' + gate.y)
    const game = new Game(newGame(88, index))
    const portals = game.s.objects.filter(o => o.type === 'portal')
    assert.equal(portals.length, 1)
    assert.equal(distance(gate, portals[0]), 0)
    assert.ok(game.canStand({x: gate.x, y: gate.y + 25}))
    for (const dx of [-52, 52]) assert.ok(game.canStand({x: gate.x + dx, y: gate.y + 56}))

    // Sample every branch, including bridge decks and the last island's causeway.
    if (!index) continue
    const routes = routesFor(index)
    assert.equal(routes.length, 4)
    assert.equal(distance(routes[0].at(-1), gate), 0)
    for (const path of routes) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i]
        for (let step = 0; step <= 100; step++) {
          const x = a.x + (b.x - a.x) * step / 100
          const y = a.y + (b.y - a.y) * step / 100
          assert.equal(water(x, y, index), false, region.name)
          assert.ok(trail(x, y, index) < 0.001)
        }
      }
    }
  }
  assert.equal(positions.size, worlds.length)
})

test('old shared gate positions migrate once in active and archived worlds', () => {
  const s = newGame(81, 5)
  const old = gateFor(0)
  const target = gateFor(5)
  const portal = {type: 'portal', x: old.x, y: old.y, size: 110}
  const camp = {type: 'tent', x: target.x, y: target.y, size: 56}
  const pillar = {type: 'obelisk', x: old.x - 63, y: old.y - 10, size: 37}
  s.objects = [portal, pillar, camp, {type: 'rock', x: target.x, y: target.y + 25}]
  s.stage = 1
  s.enemies = [{type: 'boss', hp: 213, x: old.x, y: old.y + 56}]
  Object.assign(s.player, {x: old.x, y: old.y + 25})
  s.visited[1] = {
    stage: 3, checkpoint: {x: 0, y: 8}, crystals: 0, enemies: [],
    objects: [{...portal, restored: true}, {...pillar}]
  }
  const game = new Game(s)
  assert.equal(game.nearby(), null)
  assert.equal(distance(portal, target), 0)
  assert.ok(game.canStand(s.player))
  assert.ok(distance(s.player, target) < 40)
  assert.equal(s.enemies[0].hp, 213)
  assert.ok(distance(s.enemies[0], target) < 80)
  assert.ok(s.objects.includes(camp))
  assert.ok(distance(camp, target) >= 90)
  assert.ok(!s.objects.includes(pillar))
  const archived = s.visited[1].objects.find(o => o.type === 'portal')
  assert.equal(distance(archived, gateFor(1)), 0)
  assert.ok(archived.restored)
  assert.deepEqual(new Game(JSON.parse(JSON.stringify(s))).s, s)
})
