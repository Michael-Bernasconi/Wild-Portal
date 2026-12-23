# Wild Portal

## Play Wildlands

This browser game covers the first world of Wild Portal. It includes a complete quest to restore the Wildlands gate. The sections below describe the larger multiverse concept.

Run `npm start` from this folder with Node.js 20 or newer. Open [localhost:5173](http://localhost:5173) in your browser. The game uses local assets and has no runtime dependencies to install. Stop the server with Ctrl+C.

Start by walking up to a tree and holding **E** to gather wood. Do the same at a rock. Press **C** to craft a pickaxe and **M** to locate the three crystal ruins. Read the inscriptions near the portal for a clue.

| Action | Controls |
| --- | --- |
| Move, sprint, dodge | WASD or arrow keys, Shift, Q |
| Gather and interact | E or click a nearby object |
| Attack | Space or click |
| Select gear, eat berries, build | 1–7 or the quick slots |
| Backpack, crafting, map | B, C, M |
| Help, pause | H, Esc |

On touchscreens use the joystick, action buttons and quick slots. Tap the minimap to open the full map.

### Xbox controller (USB)

Connect the controller, focus the game tab and press a button. The game switches its hints automatically when the browser reports a controller with the standard Gamepad API layout. Use the keyboard or mouse to switch back. Disconnecting the active controller pauses the game.

| Action | Xbox controls |
| --- | --- |
| Move, sprint | Left stick, hold LT or click and hold the left stick |
| Interact, gather | A, hold to gather |
| Attack, dodge | X or RT to attack, B to dodge |
| Cycle equipped tools and weapons | LB / RB or D-pad left / right |
| Backpack, craft, eat berries | Y, D-pad up, D-pad down |
| Map, pause, help | View, Menu, click the right stick |
| Navigate menus and rune choices | D-pad or left stick |
| Confirm, close, scroll | A, B, right stick |

Progress saves automatically in the current browser on this address. Use the gear menu to save manually or start a new world. A shelter changes your respawn point. A campfire restores health.

Run `npm test` to check the game logic. See [asset credits and prompts](docs/ART.md) for the artwork and font.

## Repository layout

The local server serves `src/` at the site root.

```text
Wild-Portal/
├── src/
│   ├── index.html          Game page
│   ├── css/
│   │   └── style.css       Interface and responsive layouts
│   ├── js/
│   │   ├── main.js         Game loop, controls, menus and saves
│   │   ├── gamepad.js      Controller input and menu navigation
│   │   ├── game.js         Player actions and progression
│   │   ├── world.js        World generation and landmarks
│   │   ├── terrain.js      Terrain rendering
│   │   └── art.js          Sprites, effects and maps
│   └── assets/
│       ├── fonts/          Local font and license
│       └── sprites/        Character, environment and item sheets
├── server/index.js         Local HTTP server
├── tests/                  Gameplay and controller tests
├── docs/ART.md             Artwork credits and prompts
├── package.json            Start and test commands
└── README.md
```

## General Description

Wild Portal is an adventure and survival video game in which the player explores a multiverse composed of mysterious, untamed worlds interconnected through ancient dimensional portals.

The player awakens in an unknown world, without equipment or any memory of how they arrived. They soon discover the existence of a forgotten technology capable of opening portals to other dimensions.

Each world features unique ecosystems, creatures, resources, dangers, and laws of physics. The objective is to survive, become progressively more powerful, and uncover the origin of the portals.

## Gameplay

The player will be able to:

- Explore procedurally generated worlds.
- Gather natural resources and rare materials.
- Craft weapons, tools, armor, and structures.
- Fight hostile creatures and dimensional bosses.
- Discover ancient ruins and forgotten civilizations.
- Solve puzzles to unlock new portals.
- Upgrade their character and acquire new abilities.
- Build a personal base across dimensions.

## The Worlds

Each portal leads to a different dimension:

- **Wildlands:** Dense forests, mountains, and untouched wilderness.
- **Frozen Abyss:** Frozen landscapes and never-ending snowstorms.
- **Crimson Desert:** Red deserts and ancient ruins.
- **Floating Isles:** Mysterious islands suspended in the sky.
- **Shadow Realm:** A dark dimension inhabited by mysterious creatures.
- **Cyber Ruins:** The remnants of a technologically advanced civilization.
- **The Void:** An unstable dimension hiding the ultimate secret of the multiverse.

## Portal Mechanics

Portals are the core mechanic of the game. Players can activate them using dimensional crystals and alter their destinations through different combinations of resources.

Some portals are permanent, while others are temporary. Some lead to resource-rich worlds, while others conceal extremely powerful enemies.

Every journey through a portal represents a choice between risk and reward.

## Progression

Progression is based on exploration, the discovery of new technologies, and equipment upgrades.

Resources obtained in one dimension can be used to overcome obstacles in others. No world is completely independent from the rest.

## Art Style

A stylized blend of fantasy and science fiction, featuring immersive environments, distinctive color palettes for each dimension, particle effects, and glowing dimensional portals.

## Final Objective

Discover who built the portals, uncover why the multiverse is becoming increasingly unstable, and ultimately decide whether to restore its balance or seize control of the dimensional network.
