# First adventure playtest

[To-do list](TODO.md#1-polish-the-first-adventure) · [Development](DEVELOPMENT.md)

## Automated walkthrough

A Chromium run started in an empty slot with the Italian interface, a Warrior and Normal difficulty. It went through the prologue, collected the cave torch, gathered logs and stone, crafted the pickaxe, opened the map, mined all three crystals and summoned the Warden from Crafting.

The test used keyboard events and menu clicks. Between landmarks it used a route finder and advanced the game in 40 ms steps. It kept collisions, stamina, hunger and enemies active. It used the positions of the ruins, so it cannot tell us whether a newcomer would find them unaided.

| What happened during testing | Change |
| --- | --- |
| The prompt still pointed to the pickaxe after spending its ingredients on another recipe. | The objective counts the wood and stone currently in the backpack. |
| Arriving at a crystal after sprinting could leave less than five stamina. Interacting immediately yielded nothing. | The prompt now says **Catch your breath** until the player has enough stamina. |
| Opening Crafting away from the gate showed no summoning button. | The final tip tells the player to stand at the green gate east of the clearing before opening Crafting. |

## First-time player observation

**Pending.** No first-time player has been observed for this pass.

Start in a fresh slot. Offer a choice of keyboard, controller or touchscreen. Keep this page and the game guide out of sight. Give the player one goal, “Start a new adventure and reach the first guardian.” Leave the in-game tips available and let the player decide whether to use them.

Note the first action at each step, any repeated attempts, and what eventually helped. Record any help the observer gives. If the player stops, ask what they expected to happen before giving a hint.

| Milestone | Time | Missed control or obstacle | How the player continued |
| --- | --- | --- | --- |
| Take the torch and leave the cave | | | |
| Gather supplies and craft the pickaxe | | | |
| Find the map and mine the first crystal | | | |
| Reach the other two ruins | | | |
| Find the gate and summon the Warden | | | |

After the session, ask which prompt was confusing or unnecessary. Record the input device, interface language and whether the player reached the guardian without help.
