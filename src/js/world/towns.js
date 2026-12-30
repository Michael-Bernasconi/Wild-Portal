import {advanceStride} from '../render/animation.js'
import {villagers} from '../story/errands.js'
import {outpostFor, distance, clamp} from './world.js'

// Each region has its own attendants and a neighbor with a story to tell.
export const towns = [
  ['Fern', 'Pip', 'Ada', 'I bake two loaves every morning. Fenrir has yet to explain where the second one goes.',
    'Your grandmother sent me her recipe. The secret is a spoonful of honey.'],
  ['Rafi', 'Amal', 'Teo', 'I drew a map in the sand. Sahara added a shortcut with her paw.',
    'The caravan came back today. I knew every camel by the sound of its bell.'],
  ['Siv', 'Otto', 'Linn', 'Elio taught me to listen for water under the ice. I mostly hear my own teeth.',
    'The spring is running again. Come back in summer and we’ll go fishing.'],
  ['Rune', 'Vela', 'Bram', 'Nyx keeps stealing the silver spoons. She likes the sound they make in the wind.',
    'Hear that? The valley is ringing again. I think I’ll let her keep them.'],
  ['Cora', 'Hugo', 'Nell', 'I used to bake bread on these stones. Then Ignis sneezed and invented toast.',
    'The little ones hatched. Now everyone wants their bread toasted.'],
  ['Moss', 'Reed', 'Ivy', 'I paint a green stripe on every boat I mend. Oren says it helps him find his way.',
    'We carried the first passengers home today. Nobody minded the frogs.'],
  ['Zia', 'Bolt', 'Dex', 'I asked AX-7 to count the stars. Three nights later it asked for a bigger notebook.',
    'We turned off the machines for a minute to hear the bell from the lake.'],
  ['Celeste', 'Faye', 'Sol', 'I catch fallen stars in my apron. Astra says the smallest ones make the best nightlights.',
    'I can see the lantern on your pier from here. It looks just like a star.']
].map(([alchemist, host, neighbor, before, after], i) => ({
  alchemist, host, neighbor, before, after,
  hostSkin: 'local' + [2, 1, 0, 3, 2, 1, 0, 3][i],
  neighborSkin: 'local' + [0, 3, 1, 2, 0, 3, 1, 2][i]
}))

// Use the saved world index for both the saddle and its stable.
export const mounts = {1: 'Saffron', 3: 'Midnight', 5: 'Clover', 7: 'Comet'}
export const services = {alchemist: 'Alchemist', stable: 'Stable', inn: 'Inn'}
export {potions} from '../systems/harvest.js'

// Positions are transient. Only the purchases and the current ride belong in a save.
export function residents(s) {
  const town = towns[s.world]
  if (!town) return []
  const {x, y, service, houses} = outpostFor(s.world)
  const people = [
    {type: 'alchemist', skin: 'chemist' + s.world, name: town.alchemist, offset: 0, size: 29},
    {type: service, skin: town.hostSkin, name: town.host, offset: 84, size: 29},
    {type: 'neighbor', skin: town.neighborSkin, name: town.neighbor, offset: 0, size: 30}
  ]
  if (mounts[s.world] && !s.riding)
    people.push({type: 'stable', skin: 'horse' + s.world, offset: 113, size: 49})
  const actors = people.map((o, i) => ({...o, x: x + o.offset, y: y + [0, 0, 52, 60][i]}))
  // The alchemist patrols the new doorstep instead of crossing the whole map.
  Object.assign(actors[0], {x: houses[0].x, y: houses[0].y + 45})
  actors.push({type: 'merchant', name: 'Milo', skin: 'local1', x: x - 65, y: y + 93, offset: -65, size: 31})
  const {name, skin} = villagers[s.world]
  actors.push({type: 'villager', name, skin, x: x - 84, y: y + 34, offset: -84, size: 31})
  return actors
}

// Walk short, separate routes. Pause near the player so prompts stay still.
export function stroll(s, people, dt) {
  const town = outpostFor(s.world)
  for (const [i, o] of people.entries()) {
    if (!o.name || distance(o, s.player) < 44) {
      o.moving = false
      continue
    }
    const phase = o.type === 'merchant' ? s.time * 0.095 : s.time * 0.48 + i * 2
    const base = o.type === 'alchemist' ? town.houses[0].x : town.x
    const next = base + o.offset + Math.sin(phase) * (o.type === 'merchant' ? 61 : i === 2 ? 40 : 18)
    const step = clamp(next - o.x, -32 * dt, 32 * dt)
    o.moving = Math.abs(next - o.x) > 0.1
    if (o.moving) o.flip = step < 0
    o.stride = advanceStride(o.stride, Math.abs(step), 22)
    o.x += step
  }
}
