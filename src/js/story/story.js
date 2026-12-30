// Panel indices match the original four scenes, including saved games mid-prologue.
export const prologue = [
  ['Two rings', 'Whenever fog hid the lake, Grandma rang the tower bell twice. “Where are you?” I’d ring the little bell on my belt once. “I’m here.”'],
  ['The Rift', 'That morning the sky was clear. A violet star fell behind the ridge. I heard two rings and reached for my bell. The sky split open.'],
  ['Eight Gates', 'I fell past eight stone rings. One by one their lights went out. I shook my bell as hard as I could. It made no sound.'],
  ['Echo Cave', 'I woke on damp moss. Someone had left a torch beside me. From the mouth of the cave came two faint rings. Grandma was still looking for me.']
]

// Each Keeper gives a local clue. Gate memories also tell the story for solo players.
export const keepers = [
  {
    name: 'Mira',
    question: 'Who left the torch in the cave?',
    answer: 'I did. Fenrir led me to you. I’m one of the Keepers. We light the road home for anyone who gets lost. Your bell bears our mark.',
    memory: 'A path lit up under the trees. The same eight circles were carved on the gate and on Grandma’s little bell.',
    after: 'Boots on the trail. I can finally take my lantern home tonight.'
  },
  {
    name: 'Idris',
    question: 'Does this road reach the lake?',
    answer: 'Look where Sahara put her paw. That blue spot is your lake. The Keepers marked eight crossings from here to the far shore. The first is behind you.',
    memory: 'Wind swept the sand off a stone map. Eight gates made a single road. At the far end stood a tiny bell tower.',
    after: 'The caravan bells. I’ve had their tea ready since sunrise.'
  },
  {
    name: 'Anja',
    question: 'What broke the road?',
    answer: 'The star struck the last arch. The shock ran through all eight, right down to Bjorn’s den. Elio found violet splinters frozen in the spring.',
    memory: 'The ice cleared like glass. I saw the violet star hit the last arch and a crack race back along the road, all the way to our sky.',
    after: 'Children racing their sleds again. I missed that racket.'
  },
  {
    name: 'Nilo',
    question: 'Why do the guardians fight me?',
    answer: 'They sealed the breaks with their shields. They can’t see who’s outside. Bring three crystals and break the shield so the stone can knit together.',
    memory: 'As the blue shield faded, the three crystals filled the crack. The guardians had been holding the broken road together.',
    after: 'A bell across the valley. Listen, I’ll answer it.'
  },
  {
    name: 'Bruna',
    question: 'Can you fix my bell?',
    answer: 'I know that little dent. Your grandmother made this bell at my forge. She was the Keeper at the lake. Hold it close to the warm stone.',
    memory: 'Five circles glowed on my bell. Under the soot I found Grandma’s initials beside the mark of the Keepers.',
    after: 'My hammer ringing clear again. Bring your grandmother by. She still owes me a rematch at cards.'
  },
  {
    name: 'Oren',
    question: 'Did Grandma ever come this far?',
    answer: 'She taught me to steer in fog. Two rings from the bank, one from the boat. Even now, when the water is quiet, I hear her calling.',
    memory: 'Two ripples crossed the marsh. A ferryman tapped his oar once against the boat. Other people knew our signal.',
    after: 'Someone calling for a ferry. First passenger in weeks!'
  },
  {
    name: 'Tess',
    question: 'Is that really her bell?',
    answer: 'AX-7 picked it up at dawn. The second ring is always a little late. Listen. Someone is pulling that rope by hand.',
    memory: 'The machines fell quiet. Two rings came through, the second a little late. Grandma always paused to change hands.',
    after: 'All eight receivers are humming. I left the one by the lake turned up.'
  },
  {
    name: 'Iona',
    question: 'Will the road stay open if I go home?',
    answer: 'Yes. The last stag is guarding the way back. When the eighth circle lights up, answer her. You can visit us whenever you like.',
    memory: 'The eighth circle filled with light. The crack in the sky closed, and through the arch I saw our pier.',
    after: 'The stag is asleep in the grass. He snores, you know.'
  }
]

// Keep the same IDs as the companion journal, including Lyra and Elio.
export const voices = [
  {
    heard: 'Two rings, then a fall. I followed your scent into the cave and fetched Mira.',
    visit: 'Fenrir brought his whole pack to the pier.'
  },
  {
    heard: 'Water lapping at a pier. In the middle of the desert! That’s how I knew the lake on Idris’s map was real.',
    visit: 'Sahara drew our house on her new map.'
  },
  {
    heard: 'A crack under the den. I covered the cubs with my paws. Then a bell rang and they crawled toward the sound.',
    visit: 'Bjorn and the cubs took up the whole kitchen.'
  },
  {
    heard: 'Every bell went quiet except one, far away. My sisters and I counted the seconds between its calls to stay together.',
    visit: 'Nyx and her sisters slept in the rafters of the tower.'
  },
  {
    heard: 'A tiny tap from inside an egg. Every time the tower rang twice, the little one tapped back once.',
    visit: 'Ignis warmed the kettle with one little sneeze.'
  },
  {
    heard: 'Oren knocking on his boat. The tadpoles followed that tapping all the way to clean water.',
    visit: 'Toxic counted tadpoles with Grandma until dark.'
  },
  {
    heard: 'Signal recovered. Two pulses, then a voice. “Take your time. I’ll be right here.” I saved that part.',
    visit: 'AX-7 finally found the right pond.'
  },
  {
    heard: 'The last stag cried out as he caught the falling arch on his antlers.',
    visit: 'Astra’s little ones saw their first sunrise over the lake.'
  },
  {
    heard: 'My rune chimed twice and went dark. See the eight circles on your bell? Each gate you mend gives it a little of its voice back.',
    visit: 'Lyra traced eight stars on the ceiling above my bed.'
  },
  {
    heard: 'The spring stopped singing. I put my ear to the ice and heard a bell beneath it. That’s how I knew the water was still running.',
    visit: 'Elio brought spring water for Grandma’s tea.'
  }
]

// The last illustration is different for each traveler.
export const homecoming = [
  ['The way home', keepers[7].memory],
  ['Across the lake', 'Grandma pulled the rope twice. Between the two rings, I saw her change hands. I took the little bell from my belt.'],
  ['I’m here', 'One clear note crossed the water. By the time I reached the pier, Grandma was already there. “I heard you,” she said, and held me a little longer.']
]

// The current world lives outside the archive. Earlier saves may only record unlocks.
export function restored(s, index) {
  const local = s.world === index ? s : s.visited?.[index]
  return local ? local.stage === 3 : index < s.unlocked
}
