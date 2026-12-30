# Development

Run `npm start` from the repository root with Node.js 20 or newer. The game has no runtime dependencies to install. Stop the server with Ctrl+C. Run `npm test` to check gameplay, controller input and audio.

The Web Audio API synthesizes the music, ambience and sound effects locally. No audio files or external services are required.

## Repository layout

The local server serves `src/` at the site root.

```text
Wild-Portal/
├── src/
│   ├── index.html          Game page
│   ├── css/
│   │   └── style.css       Interface and responsive layouts
│   ├── js/
│   │   ├── main.js         Game loop, controls and menus
│   │   ├── story.js        Prologue, Keepers, companion memories and ending
│   │   ├── towns.js        Outpost residents, walking routes and horses
│   │   ├── errands.js      Regional deliveries before and after each guardian
│   │   ├── equipment.js    Difficulty settings, equipment bonuses and rank costs
│   │   ├── fieldMenus.js   Loadout, inventory, fishing and trade menus
│   │   ├── survival.js     Fishing, trading, storage, beekeeping and night hunts
│   │   ├── room.js         Walkable interiors, indoor residents and furniture
│   │   ├── cottage.js      Home ownership, construction stages, upgrades and garden
│   │   ├── weather.js      Weather schedule, regional effects and particles
│   │   ├── harvest.js      Regional crops, dawn regrowth, fruit dishes and potion recipes
│   │   ├── materials.js    Regional wood and stone, sale prices and reinforcement costs
│   │   ├── saves.js        Slot storage and story progress
│   │   ├── i18n.js         Language selection and text formatting
│   │   ├── locales/        Menu, story, equipment and companion translations
│   │   ├── audio.js        Sound effects, ambience and music
│   │   ├── gamepad.js      Controller input and menu navigation
│   │   ├── game.js         Player actions and progression
│   │   ├── guidance.js     First tips, pinned tasks and checkpoint hints
│   │   ├── classes.js      Class stats, weapon timing and quick slots
│   │   ├── training.js     Passive skills, rank costs and companion health
│   │   ├── companions.js   Dialogues, side quests, followers and companion attacks
│   │   ├── bonds.js        Personal quests, campfire replies and lodge conversations
│   │   ├── rewards.js      Relics, abilities, cooking bonuses and regional gear
│   │   ├── gear.js         Equipment finishes, gemstone sockets and the Astral Crown
│   │   ├── guardian.js     Boss attacks, guard formations and shield effects
│   │   ├── signatures.js   Regional attack timing, warnings and hit detection
│   │   ├── magic.js        Wand targeting, projectile collisions and volley warnings
│   │   ├── treasure.js     Chest sprites, secret trails and the summit ladder
│   │   ├── realms.js       Gates, river courses, trails, creatures and hazards
│   │   ├── world.js        World generation, villages and landmarks
│   │   ├── terrain.js      Terrain rendering
│   │   ├── wildlands.js    Mountain ranges, surf and coastal map markers
│   │   ├── animation.js    Strides, hops and flight for creatures and villagers
│   │   ├── traveler.js     Traveler poses and wearable equipment
│   │   └── art.js          Sprites, effects and maps
│   └── assets/
│       ├── backgrounds/    Title, prologue, cave and homecoming artwork
│       ├── fonts/          Local font and license
│       └── sprites/        Character, environment and item sheets
├── server/index.js         Local HTTP server
├── tests/                  Gameplay, geography, controller and audio tests
├── docs/                   Game guide, artwork notes and screenshots
├── package.json            Start and test commands
└── README.md
```

## Languages and saves

Use English for the source text. Each row in `src/js/locales/` contains the English text followed by Italian, French, German and Spanish, separated by vertical bars. Use numbered placeholders for values that change during play. Pass dynamic feedback through `t()` and apply `localize()` to newly rendered menus.

Slot 1 uses the existing `wild-portal-v1` local storage key. Slots 2 and 3 append `-2` and `-3`. Language selection uses `wild-portal-language` and stays independent of campaign state.

The story journal stores conversation IDs in `state.tales`. It reads restored gates from the current world and archived regions, so earlier saves can show past chapters. The slot stores the current cinematic frame in `intro` or `ending`. Replaying the ending leaves the current world, inventory and rewards unchanged.
