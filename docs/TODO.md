# Wild Portal · To-do list

[README](../README.md) · [Game guide](GAME.md) · [Development](DEVELOPMENT.md) · [Artwork and credits](ART.md)

Checked items are playable today. Unchecked items are proposed improvements, grouped in suggested order. Start with the [first adventure](#1-polish-the-first-adventure) and use feedback from playtesting to decide what to build next.

## Completed

### Starting and saving

- [x] Add a title screen with **New Game**, **Continue** and **How to Play**.
- [x] Support English, Italian, French, German and Spanish. Remember the language between sessions.
- [x] Let players choose **Boy** or **Girl** for each adventure. Match the prologue, portrait, sprites and equipment previews to their choice.
- [x] Choose Warrior, Bruiser, Mage or Rogue with distinct stats, class weapon recipes and equipment previews.
- [x] Save Easy, Normal or Hard difficulty per adventure.
- [x] Add three independent local save slots, autosave, manual saving and overwrite confirmation.
- [x] Show the save date, traveler, world, level, day, defeated guardians, recruited companions and story progress.
- [x] Keep older saves playable and let players resume partway through the illustrated prologue.

### Story and exploration

- [x] Open with four illustrated scenes and wake the traveler in Echo Cave.
- [x] Build eight worlds with distinct creatures, hazards, rivers, bridges, portal locations and portal colors.
- [x] Add a climbable mountain in the Wildlands and treasure chests in Echo Cave and on Highcrest Peak.
- [x] Enter a single-room home with a bed, storage chest and fireplace.
- [x] Spread workshops and alchemists across the eight worlds and connect them to the ruins.
- [x] Walk through six types of interiors and talk to residents using keyboard, touch or Xbox controls.
- [x] Add a closer 2.5D view with projected shadows and depth scaling.
- [x] Grow crops from seeds, water and fertilize them, and collect honey from a beehive.
- [x] Add eight regional fish, three rod levels, fish recipes and a traveling merchant.
- [x] Gather mushrooms and weather-dependent flowers and hunt rare nocturnal creatures.
- [x] Give each world its own weather cycle, forecast and gameplay effects.
- [x] Show the Wildlands cottage under construction and award the keys for defeating the Warden.
- [x] Add a bed, a trophy shelf, a garden and companion switching through home upgrades.
- [x] Add a day and night cycle, hunger, stamina, health, camps and checkpoints.
- [x] Light the area around the traveler while they carry a torch.
- [x] Add a minimap, regional maps and travel between unlocked worlds. Preserve each world's local progress.
- [x] Give the campaign an ending after the eighth gate and let players keep exploring.

### Crafting, combat and rewards

- [x] Gather wood and stone, mine copper and iron, and craft tools, weapons and armor.
- [x] Add a materials grid, eight equipment slots, rarity upgrades and a complete set bonus.
- [x] Increase resource yields with axe and pickaxe upgrades.
- [x] Add renewable wood and mineral deposits to all eight worlds and let both workshops reinforce gear with local materials.
- [x] Unlock the magic wand in Frost Reach and support aimed and automatic ranged attacks.
- [x] Collect three crystals per world and summon the guardian from **Crafting** near the portal.
- [x] Increase guardian difficulty across worlds. Add animated attacks, shields, attack warnings, ranged volleys and four or five guards per fight.
- [x] Award gold, a unique relic and a usable ability for each guardian defeated.
- [x] Forge Astral Mail from the first seven relics and upgrade it with the final guardian's crown.
- [x] Add a weaponsmith and an armorer to every world, with equipment upgrades and regional bonuses.
- [x] Expand all eight worlds with outposts, walking residents, alchemists, potions and inns.
- [x] Ride four regional horses, upgrade their saddles and gallop with the sprint controls.
- [x] Change equipment textures with each upgrade and show the next finish in both workshops.
- [x] Gather regional fruit and herbs, cook eight fruit dishes and sleep until dawn at a campfire.
- [x] Brew eight regional elixirs and track the 80 plants for Celeste’s Eightfold elixir.
- [x] Turn enemy drops into seven campfire meals with temporary bonuses.

### Companions and controls

- [x] Introduce one animal companion in each world, from Fenrir in the Wildlands to Astra in Starfall Isles.
- [x] Recruit Lyra the sorceress in Amber Dunes and Elio the healer in Frost Reach through independent side quests.
- [x] Give each companion dialogue, an optional quest and a choice between exploration and delivery.
- [x] Let one companion follow the traveler, use a unique ability and return with them at checkpoints.
- [x] Track friendships in the companion journal and let players switch companions by revisiting their home worlds.
- [x] Add three training ranks for each class and companion, with a price and bonus preview.
- [x] Show companion health below the player meters and support knockout, recovery and healing at camp.
- [x] Support keyboard, mouse, touch and Xbox controllers with matching control hints.
- [x] Add sound effects, ambience and music with separate volume controls.

## Proposed improvements

### 1. Polish the first adventure

- [ ] Watch a new player reach the first guardian without the guide. Record where they get stuck or miss a control in the [playtest notes](FIRST_PLAYTEST.md).
- [x] Add optional first-use prompts for taking the torch, crafting a pickaxe, finding ruins and summoning the guardian. Let experienced players dismiss them.
- [x] Let players pin a companion task beside the main objective. Show remaining supplies or unexplored markers and point back to the companion when ready.
- [x] Show the exact damage or protection change before crafting a replacement for equipped gear.
- [x] Add a checkpoint hint after defeat based on what caused it, such as a shielded slam, hunger or lava.

### 2. Give each world its own story

- [x] Reveal one clue about the Keepers and the village bell after each restored gate. Let players reread clues in a story journal.
- [x] Meet eight Keepers before and after restoring their gates and hear all ten companions describe the falling star.
- [x] Give each guardian a signature attack tied to its world. Start with moving sand traps for the Sand King and cracking ice for the Glacier Bear.
- [x] Add a hidden route and a one-time treasure chest to each of worlds 2–8. Give Sahara a chance to help players find them.
- [x] Add villagers with short, local quests that change after the guardian falls.
- [x] Illustrate the return to the lakeside village for both travelers. Include the companions the player recruited and offer **Keep exploring** after the scene.

### 3. Deepen companion relationships

- [ ] Give each friend a second quest that unlocks after restoring their home gate. Start with Fenrir finding the rest of his pack.
- [ ] Add campfire conversations that react to the current world, recent victories and the active companion.
- [ ] Give each companion a unique reward for finishing their second personal quest.
- [ ] Add **Follow**, **Stay** and **Regroup** commands for keyboard, touch and controller.
- [ ] Let recruited friends walk around the lodge and talk to each other between journeys.

### 4. Prepare for a public release

- [ ] Complete an eight-world playthrough without companions and another with them. Compare guardian attempts, gold earned and upgrades purchased.
- [ ] Check that players can recover from running out of food, crafting materials or gold without restarting an adventure.
- [ ] Add save export and import. Preview the destination slot, validate the file and confirm before replacing progress.
- [ ] Test all five languages on small screens. Check long quest text, shop prices, save cards and controller prompts.
- [ ] Add larger text, reduced flashes and attack warnings that remain clear without color or sound.
- [ ] Test keyboard, touchscreen and a physical Xbox controller in supported browsers, including disconnecting during combat.
- [ ] Document a repeatable manual playtest for contributors because the automated tests are kept local.
- [ ] Review asset credits and license notices, choose a license for the code and add in-game credits.
- [ ] HD graphs, maybe more 3D
### 5. Optional additions after the campaign

- [ ] Add a bestiary with discovered creatures, habitats, attack patterns and ingredient drops.
- [ ] Track optional achievements separately from story completion, including all ten friendships and every campfire recipe.
- [ ] Add a guardian rematch arena with practice fights that cannot duplicate campaign relics.
- [ ] Offer **New Game+** in a separate slot with tougher encounters and a clear list of what carries over.
