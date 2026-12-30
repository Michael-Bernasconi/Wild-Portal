import {flora} from '../systems/harvest.js'
import {regional} from '../systems/materials.js'

// Each resident needs supplies during the siege and help rebuilding afterwards.
export const villagers = [
  ['Hazel', 'fruitKey', 'The Warden blocks the orchard. Can you bring apples for the children?',
    'wood', 'The orchard is open again! Help me mend the gate before the deer get in.'],
  ['Nuri', 'herbKey', 'The sand burns our feet. I need sun lilies for a cooling balm.',
    'stone', 'The caravan is back. Let’s mark the well with a sandstone arch.'],
  ['Kari', 'fruitKey', 'The bear broke our fishing nets. Can you bring pears for supper?',
    'wood', 'The ice is still at last. Help me build a new fishing pier.'],
  ['Luma', 'herbKey', 'Our lamps are fading. Moon orchids will keep the path lit tonight.',
    'stone', 'The shadows have lifted. I want to carve an onyx bell for the square.'],
  ['Ash', 'fruitKey', 'Ash covers the gardens. Can you find peaches for the kiln crew?',
    'stone', 'The lava has cooled. We need obsidian to line the new kiln.'],
  ['Bay', 'herbKey', 'Boats keep getting lost in the fog. I tie glow ferns to the moorings.',
    'wood', 'The channel is clear. Bring me bog wood to patch the ferry.'],
  ['Rivet', 'herbKey', 'The alarms never stop. Neon irises can power a quiet signal lamp.',
    'stone', 'The machines are ours again. Help me fit a titanium clapper to the bell.'],
  ['Nova', 'fruitKey', 'The star watchers are stranded. Can you spare some skyfruit?',
    'wood', 'Our islands are still again. Bring starwood for a bridge home.']
].map(([name, plant, before, material, after], i) => ({
  name, skin: 'local' + [3, 0, 2, 1, 3, 0, 2, 1][i],
  requests: [
    {key: flora[i][plant], line: before, count: 2, gold: 10 + i},
    {key: regional[i][material], line: after, count: 3, gold: 15 + i}
  ]
}))

// Keep an accepted first delivery available even after the second one unlocks.
// The journal can also query archived worlds without switching the active map.
export function errands(s, index = s.world) {
  const local = index === s.world ? s : s.visited[index]
  if (!local || !villagers[index]) return []
  const current = local.stage >= 2 ? 1 : 0
  return villagers[index].requests.flatMap((request, phase) => {
    const id = index * 2 + phase
    const status = s.errands[id]
    const previous = phase < current
    if (phase > current || status === 'done' || (previous && status !== 'active')) return []
    const held = s.items[request.key] || 0
    return [{...request, id, held, previous, accepted: status === 'active', ready: held >= request.count}]
  })
}

// Gold marks a fresh offer or a ready delivery. A question mark means supplies are missing.
export function errandMarker(s) {
  const jobs = errands(s)
  if (!jobs.length) return ''
  return jobs.some(job => !job.accepted || job.ready) ? '!' : '?'
}
