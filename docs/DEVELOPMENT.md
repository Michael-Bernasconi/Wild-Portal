# Development

| Quick links | Description |
| --- | --- |
| [README](../README.md) | See screenshots and launch the game. |
| [Install Wild Portal](INSTALL_WILD_PORTAL.md) | Set up the game on Ubuntu. |
| [Game guide](GAME.md) | Get from Echo Cave to the first guardian. |
| [Art and credits](ART.md) | Explore the artwork and font credits. |
| [Playtest notes](FIRST_PLAYTEST.md) | Review the first adventure walkthrough. |

## Local workflow

Run these commands from the project root with Node.js 20+ and npm. No build or package installation is required.

| Command | Purpose |
| --- | --- |
| `npm start` | Serve the game at [localhost:5173](http://localhost:5173). Press **Ctrl+C** to stop. |
| `PORT=5174 npm start` | Use a different local port in Bash when 5173 is occupied. |
| `npm run check` | Check JavaScript syntax and local file references in source and documentation. |
| `npm test` | Run the maintainer's local Node test suite when the ignored `tests/` folder is present. |

On a fresh clone, use `npm run check` and the [playtest checklist](FIRST_PLAYTEST.md#first-time-player-observation). The local tests are excluded from Git.

## Repository layout

```text
Wild-Portal/
├── src/
│   ├── index.html          Page, controls and shared dialog container
│   ├── css/                Stylesheets loaded in page order
│   ├── js/                 Browser modules, starting at main.js
│   └── assets/             Sprite sheets, backgrounds, fonts and license
├── server/index.js         Local HTTP server
├── scripts/check.js        Syntax and file checks
├── docs/                   Setup, game guide, artwork and playtest notes
│   ├── guide/              Detailed gameplay reference
│   └── screenshots/        Images used in the documentation
├── package.json            Node version and npm commands
└── README.md               Start here
```

[The server](../server/index.js) maps the site root to [src/](../src/). All assets ship with the game. Web Audio generates music, ambience and sound effects in the browser.

## Where to make changes

[main.js](../src/js/main.js) connects the title screen, input, dialogs and animation loop. The [game simulation](../src/js/core/game.js) owns movement, combat and progression. It emits events for the interface to display or play.

| Module folder | Responsibilities |
| --- | --- |
| [core](../src/js/core/) | Game state, saves, audio, language selection and controller input |
| [world](../src/js/world/) | Maps, paths, settlements, treasure, weather and world definitions |
| [combat](../src/js/combat/) | Guardian behavior, attack zones and magic projectiles |
| [systems](../src/js/systems/) | Classes, training, rewards, crafting, equipment, farming, survival and housing |
| [story](../src/js/story/) | Campaign, companions, personal quests, local errands and player guidance |
| [render](../src/js/render/) | Character animation, gear textures, terrain, sprites and maps |
| [ui](../src/js/ui/) | Shared menu markup, inventory, workshops, companion conversations and interiors |
| [locales](../src/js/locales/) | English source messages and their four translations |

Keep the [stylesheet](../src/css/) order in [index.html](../src/index.html) when moving rules that depend on the cascade.

Indent with two spaces. Comment functions in English and explain decisions that affect other systems.

## Checking a change

1. Run `npm run check` for syntax and static file paths. Check dynamic assets in the browser.
2. Run `npm start` and open the address printed by the server. Use a separate browser profile or port when testing a new save.
3. Follow the [first steps](GAME.md#echo-cave) into the Wildlands. Open the map, backpack and crafting panel. Check the browser console for loading errors.
4. Reload the page and select **Continue**. Confirm that the same slot, language and equipment return.
5. For layout changes, check both desktop and narrow viewports. For controller changes, check selection, cancellation and held buttons.

## Languages and saves

Use English for the source text. Each row in `src/js/locales/` contains the English text followed by Italian, French, German and Spanish, separated by vertical bars. Use numbered placeholders for values that change during play. Pass dynamic feedback through `t()` and apply `localize()` to newly rendered menus.

Slot 1 uses the existing `wild-portal-v1` local storage key. Slots 2 and 3 append `-2` and `-3`. Language selection uses `wild-portal-language` and stays independent of campaign state.

The story journal stores conversation IDs in `state.tales`. It reads restored gates from the current world and archived regions, so earlier saves can show past chapters. The slot stores the current cinematic frame in `intro` or `ending`. Replaying the ending leaves the current world, inventory and rewards unchanged.
