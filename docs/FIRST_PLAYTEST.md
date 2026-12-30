# First adventure playtest

| Quick links | Description |
| --- | --- |
| [README](../README.md) | See screenshots and launch the game. |
| [Install Wild Portal](INSTALL_WILD_PORTAL.md) | Set up the game on Ubuntu. |
| [First steps](GAME.md#echo-cave) | Follow the route to the Warden. |
| [Development](DEVELOPMENT.md) | Find the source files and test changes. |

## Automated walkthrough

Chromium completed the route from an empty slot to summoning the Warden using Italian, Warrior and Normal difficulty.

The test used keyboard input, menu clicks and a route finder with 40 ms steps. Collisions, stamina, hunger and enemies stayed active. The route finder knew the ruin locations, so discovery still needs a first-time player.

| What happened during testing | Change |
| --- | --- |
| The prompt still pointed to the pickaxe after spending its ingredients on another recipe. | The objective counts the wood and stone currently in the backpack. |
| Arriving at a crystal after sprinting could leave less than five stamina. Interacting immediately yielded nothing. | The prompt now says **Catch your breath** until the player has enough stamina. |
| Opening Crafting away from the gate showed no summoning button. | The final tip tells the player to stand at the green gate east of the clearing before opening Crafting. |

## First-time player observation

**Status** · Awaiting a first-time player.

Use an empty slot. Let the player choose an input device. Hide the guides, leave in-game hints on and give one goal.

> Start a new adventure and reach the first guardian.

Note the first action at each step, any repeated attempts, and what eventually helped. Record any help the observer gives. If the player stops, ask what they expected to happen before giving a hint.

| Milestone | Time | Missed control or obstacle | How the player continued |
| --- | --- | --- | --- |
| Take the torch and leave the cave | | | |
| Gather supplies and craft the pickaxe | | | |
| Find the map and mine the first crystal | | | |
| Reach the other two ruins | | | |
| Find the gate and summon the Warden | | | |

After the session, ask which prompt was confusing or unnecessary. Record the input device, interface language and whether the player reached the guardian without help.
