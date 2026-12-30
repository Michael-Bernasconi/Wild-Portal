import {worlds} from '../world/realms.js'

// IDs match the original save order. A trail reveals its next stop only after
// the previous one, while a search can be completed in either direction.
export const personalQuests = [
  {
    title: 'Two Missing Howls', icon: 'friend0', sites: [0, 1], task: 'Call the pup',
    ask: 'Two pups missed the crossing. Will you howl at the ruins until they answer?',
    thanks: 'Count the voices. Even the littlest one is singing!'
  },
  {
    title: 'The Caravan Trail', icon: 'sign', sites: [2, 0, 1], trail: true, task: 'Plant a guidepost',
    ask: 'The caravan leaves at dawn. Can we mark the safe turns to the oasis?',
    thanks: 'The last wagon made it. They left us dates!'
  },
  {
    title: 'A Den for Spring', icon: 'logs', sites: [0, 2], task: 'Brace the den',
    ask: 'The thaw is coming. Help me shore up both entrances before the snow melts.',
    thanks: 'Dry paws all spring. The cubs saved you a spot.'
  },
  {
    title: 'A Bell for Each Sister', icon: 'relic3', sites: [1, 0, 2], trail: true, task: 'Tune the bell',
    ask: 'My sisters still lose their way in fog. Can you tune the bells in order?',
    thanks: 'Three notes. Now they can fly home with their eyes closed.'
  },
  {
    title: 'First Flight', icon: 'friend4', sites: [2, 1], task: 'Launch a hatchling',
    ask: 'The little ones fear the updraft. Will you give them a gentle push?',
    thanks: 'Did you see that loop? I never taught them that!'
  },
  {
    title: 'The Quiet Pond', icon: 'friend5', sites: [1, 2], task: 'Release the froglets',
    ask: 'The water is clear again. Help me settle the froglets in both pools.',
    thanks: 'So much for a quiet pond. Listen to that chorus!'
  },
  {
    title: 'The Lost Transmission', icon: 'relic6', sites: [2, 0, 1], trail: true, task: 'Decode the signal',
    ask: 'A message is bouncing between relays. Follow it before the batteries die.',
    thanks: 'Message decoded. Someone waited up for me.'
  },
  {
    title: 'A Sky of Their Own', icon: 'friend7', sites: [0, 1, 2], task: 'Guide a fledgling',
    ask: 'Each fledgling needs a star to steer by. Show them the lights above the ruins.',
    thanks: 'Three bright trails across the sky. I can finally rest.'
  },
  {
    title: 'The Second Verse', icon: 'staff', sites: [1, 2, 0], trail: true, task: 'Play a rune',
    ask: 'My rune hums your bell song. Will you play the next three notes?',
    thanks: 'The second verse is a duet. Shall we play it together?'
  },
  {
    title: 'Seeds Under Snow', icon: 'herb2', sites: [2, 1], task: 'Sow healing herbs',
    ask: 'The spring is warm enough for herbs. Help me plant two beds for the village.',
    thanks: 'The first leaves are out. Nobody will go without medicine.'
  }
]

// Share the exact next stop with the field markers, map and pinned task.
export function personalProgress(bond, id) {
  const personal = bond.personal
  if (!personal || personal.done) return null
  const {sites, trail} = personalQuests[id]
  const left = sites.filter(site => !personal.found.includes(site))
  return {personal: true, search: true, count: sites.length - left.length, goal: sites.length,
    remaining: trail ? left.slice(0, 1) : left, ready: !left.length}
}

const camps = [
  'Hear the river under the pines?', 'The dunes are still warm.',
  'The ice is singing tonight.', 'Even the shadows are asleep.',
  'The mountain has gone quiet.', 'Fireflies are back over the reeds.',
  'The furnaces sound like a heartbeat.', 'We can see our lake from here.'
]

const fireside = [
  'I’ll take first watch. You always snore before the fire goes out.',
  'I drew our route in the ashes. Try not to sneeze.',
  'Come closer. There’s room under my blanket.',
  'Close your eyes. I’ll tell you which stars are bats.',
  'I promised not to light the logs with a sneeze again.',
  'I caught dinner. How do you feel about flies?',
  'Camp secured. Toasting bread at optimum distance.',
  'Pick a star. I’ll keep it in sight while you sleep.',
  'I can make the sparks dance to your bell.',
  'Your hands are shaking. Let me warm some tea.'
]

// The last victory follows the party through gates for one in-game day.
export function campTalk(s) {
  if (s.companion == null || !camps[s.world]) return null
  const win = s.lastVictory
  const recent = win && s.time >= win.time && s.time - win.time < 1440 && worlds[win.world]
  return {
    question: recent ? 'Remember when we defeated ' + recent.guardian + '?' : 'What do you notice tonight?',
    victory: recent ? 'I do. It’s safe to stop and listen again.' : '',
    place: camps[s.world],
    reply: fireside[s.companion]
  }
}

// Guests trade memories of home. Every pairing works, including the two
// human companions who share a region with an animal friend.
const memories = [
  'I miss sleeping in a heap of warm paws.', 'I miss the smell of rain on sand.',
  'I miss the cubs sliding down the hill.', 'I miss the echoes in the bell tower.',
  'I miss the sound of eggs cracking.', 'I miss singing in the reeds.',
  'I miss the night shift at the foundry.', 'I miss teaching the little ones to fly.',
  'I miss the songs at the oasis.', 'I miss the steam from the spring.'
]

// Alternate speakers and let each guest recall their own home.
export function lodgeTalk(first, second) {
  return [
    [first, 'What do you miss about home?'], [second, memories[second]],
    [first, memories[first]], [second, 'Let’s take the long way home tomorrow.']
  ]
}
