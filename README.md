# Wild Portal

[![Install Wild Portal](https://img.shields.io/badge/Install-Wild_Portal-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)](docs/INSTALL_WILD_PORTAL.md)
[![Open the game guide](https://img.shields.io/badge/Game-Guide-22845C?style=for-the-badge)](docs/GAME.md)
[![See the controls](https://img.shields.io/badge/Controls-Keyboard_%26_Xbox-2865AD?style=for-the-badge)](docs/GAME.md#controls)
[![Manage local saves](https://img.shields.io/badge/Save-Slots-7B4B9D?style=for-the-badge)](docs/GAME.md#starting-and-saving)

[![Development guide](https://img.shields.io/badge/Development-Guide-2865AD?style=for-the-badge)](docs/DEVELOPMENT.md)
[![Art and credits](https://img.shields.io/badge/Art-Credits-7B4B9D?style=for-the-badge)](docs/ART.md)
[![First playtest](https://img.shields.io/badge/Playtest-Notes-9C5624?style=for-the-badge)](docs/FIRST_PLAYTEST.md)

**Wild Portal** is a pixel art survival adventure you can play in your browser. You wake in Echo Cave beside a burning torch. Outside, a bell rings twice. It’s the signal Grandma used to send across the lake, but the little bell on your belt has gone silent.

Choose a Warrior, Bruiser, Mage or Rogue and follow the trail through eight worlds, from the forests of the Wildlands to the floating islands of Starfall Isles. Help villagers, recruit companions and turn local materials into weapons and armor. Each world hides three crystals. Bring them to the gate, face its guardian and earn a new ability for the journey ahead.

<p>
  <a href="docs/screenshots/title.png"><img src="docs/screenshots/title.png" width="49%" alt="Wild Portal title screen and language selector"></a>
  <a href="docs/screenshots/ember-caldera.png"><img src="docs/screenshots/ember-caldera.png" width="49%" alt="Fighting the Basalt Titan alongside Nyx in Ember Caldera, world five of eight"></a>
</p>

## Play locally

Have Git, Node.js 20+ and npm? Run the commands below. For a fresh Ubuntu desktop, follow [Install Wild Portal](docs/INSTALL_WILD_PORTAL.md).

```bash
git clone https://github.com/Michael-Bernasconi/Wild-Portal.git
cd Wild-Portal
npm start
```

Open [localhost:5173](http://localhost:5173), select **New Game** and [leave Echo Cave](docs/GAME.md#echo-cave). Press **Ctrl+C** in the terminal to stop the server. [Play again](docs/INSTALL_WILD_PORTAL.md#play-again) in the same browser profile to keep your saves.

## AI statement

The project credits **GPT-6.3 Astra** for help with code, testing and documentation. See [Art and credits](docs/ART.md) for the ImageGen artwork and font license.
