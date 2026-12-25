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
│   │   ├── main.js         Game loop, controls, menus and saves
│   │   ├── audio.js        Sound effects, ambience and music
│   │   ├── gamepad.js      Controller input and menu navigation
│   │   ├── game.js         Player actions and progression
│   │   ├── companions.js   Dialogues, side quests, followers and companion attacks
│   │   ├── rewards.js      Relics, abilities, cooking bonuses and regional gear
│   │   ├── guardian.js     Boss attacks, guard formations and shield effects
│   │   ├── magic.js        Wand targeting, projectile collisions and volley warnings
│   │   ├── treasure.js     Chest sprites and the summit ladder
│   │   ├── realms.js       Gates, river courses, trails, creatures and hazards
│   │   ├── world.js        World generation, villages and landmarks
│   │   ├── terrain.js      Terrain rendering
│   │   └── art.js          Sprites, effects and maps
│   └── assets/
│       ├── backgrounds/    Title, prologue and cave artwork
│       ├── fonts/          Local font and license
│       └── sprites/        Character, environment and item sheets
├── server/index.js         Local HTTP server
├── tests/                  Gameplay, geography, controller and audio tests
├── docs/                   Game guide, artwork notes and screenshots
├── package.json            Start and test commands
└── README.md
```
