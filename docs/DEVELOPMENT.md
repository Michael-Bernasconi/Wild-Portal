# Development

Run `npm start` from the repository root with Node.js 20 or newer. The game has no runtime dependencies to install. Stop the server with Ctrl+C. Run `npm test` to check gameplay and controller input.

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
│       ├── backgrounds/    Title screen artwork
│       ├── fonts/          Local font and license
│       └── sprites/        Character, environment and item sheets
├── server/index.js         Local HTTP server
├── tests/                  Gameplay and controller tests
├── docs/                   Game guide, artwork notes and screenshots
├── package.json            Start and test commands
└── README.md
```
