// Each portal unlocks the next entry. The cave is a separate room of the Wildlands.
export const cave = {
  name: 'Echo Cave',
  guide: 'Take the torch, then walk north to the daylight. You can return for the ore later.'
}

// Array order sets difficulty and unlocks. Fauna lists the smaller and larger enemy.
// Pillar offsets are relative to the portal. Each route lists intermediate stops
// from spawn to the gate, Sun, Star and Moon ruins, in that order.
// Gate colors also tint the atlas and summoning menu. Volleys list angles in radians.
// River centers are measured across the flow. Bridge positions run along it.
// The palette ends with the trail, water and highlight colors.
export const worlds = [
  {
    name: 'Wildlands', guardian: 'The Warden',
    gate: {x: 116, y: -26, color: '#22ef90', hint: 'East of the clearing'},
    river: {center: -194, bend: 22, period: 54, radius: 36, bridges: [39, -452, 503]},
    pillars: [[-63, -10], [60, 3]],
    guide: 'Cross the western bridge to reach the Sun Ruins. Follow the northeast trail and climb the ladder to find the chest on Highcrest Peak.'
  },
  {
    name: 'Amber Dunes', guardian: 'The Sand King',
    gate: {x: 300, y: -178, color: '#ffbd27', hint: 'Northeast, right fork'},
    river: {eastWest: true, center: 226, bend: 54, period: 154, radius: 28, bridges: [-463, 210]},
    pillars: [[-73, 4], [73, 4], [0, -89]],
    paths: [
      [[118, -24], [195, -138]],
      [[-110, 39], [-278, 39], [-395, -82]],
      [[118, -24], [195, -138], [220, -315]],
      [[118, -24], [210, 126], [210, 344]]
    ],
    guide: 'Heat drains hunger twice as fast. Stock up on berries at the oasis.',
    fauna: ['scorpion', 'jackal'], scenery: ['palm', 'cactus'],
    sites: [[-475, -280], [425, -360], [330, 420]],
    colors: ['#c97d44', '#e7a354', '#f7be69', '#ffda89', '#ffe4a0', '#af693d', '#168b96', '#fff1aa']
  },
  {
    name: 'Frost Reach', guardian: 'The Glacier Bear',
    gate: {x: -465, y: -452, color: '#41eaff', hint: 'Northwest, upper bridge'},
    volley: [0],
    river: {center: -273, bend: 60, period: 165, radius: 34, bridges: [-452, 145, 570]},
    pillars: [[-75, -28], [75, -28], [-94, 37], [94, 37]],
    paths: [
      [[-69, -145], [-82, -452], [-390, -452]],
      [[-112, 145], [-355, 145], [-434, 190]],
      [[-69, -145], [74, -310]],
      [[240, 16], [440, 184]]
    ],
    guide: 'Running in the cold costs extra stamina. Save enough for a dodge.',
    fauna: ['snowFox', 'iceBear'], scenery: ['snowPine', 'ice'],
    sites: [[-600, 230], [140, -585], [550, 170]],
    colors: ['#6896c6', '#96bce1', '#b9def3', '#dbf5ff', '#f7ffff', '#739eca', '#325c99', '#ceffff']
  },
  {
    name: 'Nightfall', guardian: 'The Hollow Panther',
    gate: {x: 405, y: 352, color: '#aa56ff', hint: 'Southeast, lower fork'},
    river: {eastWest: true, center: -309, bend: 43, period: 116, radius: 31, bridges: [-350, 73, 422]},
    pillars: [[-80, -35], [64, -8], [-15, -90]],
    paths: [
      [[128, 109], [285, 114], [320, 269]],
      [[-155, -64], [-350, -176], [-350, -398]],
      [[128, 109], [285, 114], [456, -45]],
      [[-40, 260], [93, 432]]
    ],
    guide: 'Dawn never comes here. Hold a torch to see the forest floor.',
    fauna: ['shadowBat', 'panther'], scenery: ['deadTree', 'fungus'],
    sites: [[-460, -480], [540, -180], [30, 600]],
    colors: ['#241f40', '#37305b', '#4b457a', '#635490', '#7977a9', '#9476ad', '#251348', '#d090ff']
  },
  {
    name: 'Ember Caldera', guardian: 'The Basalt Titan',
    gate: {x: 18, y: -612, color: '#ff4929', hint: 'North, at the crater rim'},
    volley: [-0.22, 0, 0.22],
    river: {center: 219, bend: 41, period: 120, radius: 29, bridges: [-254, 102, 564]},
    pillars: [[-80, 5], [80, 5], [-64, -70], [64, -70]],
    paths: [
      [[122, -142], [14, -274], [160, -410], [18, -521]],
      [[-110, 39], [-278, 39], [-485, 134]],
      [[122, -142], [117, -254], [313, -254]],
      [[123, 102], [358, 102], [382, 288]]
    ],
    guide: 'Keep clear of lava vents. Even a short step into one burns.',
    fauna: ['magmaLizard', 'lavaRhino'], scenery: ['emberTree', 'basalt'], hazard: 'lava',
    sites: [[-570, 360], [360, -500], [540, 330]],
    colors: ['#2b2232', '#45303d', '#614044', '#84463b', '#aa5034', '#d77d4e', '#e13d15', '#ffca50']
  },
  {
    name: 'Fallout Marsh', guardian: 'The Rad Tusk',
    gate: {x: -573, y: 503, color: '#baff22', hint: 'Southwest, central bridge'},
    river: {eastWest: true, center: 266, bend: 78, period: 212, radius: 37, bridges: [-510, -67, 471]},
    pillars: [[-83, -43], [70, -68], [101, -32]],
    paths: [
      [[-67, 136], [-67, 418], [-214, 503]],
      [[-110, 39], [-278, 39], [-520, -90]],
      [[163, -119], [324, 58], [482, -88]],
      [[-67, 136], [-67, 418], [263, 422]]
    ],
    guide: 'Radioactive pools drain both health and stamina. Dodge across narrow spills.',
    fauna: ['mutantFrog', 'toxicBoar'], scenery: ['willow', 'barrels'], hazard: 'acid',
    sites: [[-510, -390], [600, 40], [260, 570]],
    colors: ['#243834', '#374c38', '#536930', '#77962c', '#9cbd34', '#bfaf57', '#416417', '#ceff41']
  },
  {
    name: 'Neon Foundry', guardian: 'The Alpha Unit',
    gate: {x: 636, y: 0, color: '#3964ff', hint: 'East, beyond the junction'},
    volley: [-0.12, 0, 0.12],
    river: {center: 409, bend: 0, period: 1, radius: 30, bridges: [-480, 0, 480]},
    pillars: [[-94, 30], [94, 30], [-94, -77], [94, -77]],
    paths: [
      [[320, 0]],
      [[-96, 0], [-96, 39]],
      [[320, 0], [320, -480]],
      [[320, 0], [320, 480]]
    ],
    guide: 'Blue coils discharge in pulses. Cross when their warning rings go dark.',
    fauna: ['mechSpider', 'cyberWolf'], scenery: ['factory', 'pylon'], hazard: 'coil',
    sites: [[-640, 39], [520, -480], [520, 480]],
    colors: ['#202b43', '#30435a', '#435472', '#4f6581', '#63839b', '#697b94', '#10223a', '#4aeaff']
  },
  {
    name: 'Starfall Isles', guardian: 'The Last Astral Stag',
    gate: {x: 72, y: 590, color: '#ff4aae', hint: 'South, on the last island'},
    volley: [-0.44, -0.22, 0, 0.22, 0.44],
    pillars: [[-82, 0], [-58, -63], [0, 100], [58, -63], [82, 0]],
    paths: [[], [[-266, 39]], [[-266, 39]], []],
    guide: 'Watch the ground for falling stars. Leave the bright circles before impact.',
    fauna: ['starRay', 'wingedStag'], scenery: ['sakura', 'amethyst'], hazard: 'meteor',
    sites: [[-585, 430], [-480, -550], [640, -55]],
    colors: ['#453971', '#59508b', '#7863a5', '#957dc0', '#b7a3de', '#dbadbc', '#170f39', '#ffde91']
  }
]

// Resolve the cave separately so the Wildlands remain world zero in older saves.
export const realm = index => index === -1 ? cave : worlds[index]

// The warning rings and damage checks share the same world clock.
export function activeHazard(type, time) {
  return type === 'coil' ? time % 6 < 3 : type === 'meteor' ? time % 5 > 3.8 : true
}
