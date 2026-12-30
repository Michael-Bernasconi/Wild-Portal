# Install Wild Portal

| Quick links | Description |
| --- | --- |
| [README](../README.md) | See screenshots and launch the game. |
| [Game guide](GAME.md) | Get from Echo Cave to the first guardian. |
| [Play again](#play-again) | Restart the server and resume a save. |
| [Troubleshooting](#troubleshooting) | Fix startup, sound or save issues. |

On **Ubuntu Desktop**, the first setup needs internet access and permission to install packages. After setup the game runs locally.

Open Terminal with **Ctrl+Alt+T**. Paste one block at a time with **Ctrl+Shift+V** and press **Enter**. If you have Git, Node.js 20+ and npm, [skip to step 3](#3-download-the-game).

## 1. Install the basic tools

Install Git and the tools needed to download Node.js. If Ubuntu asks for your password, type it and press **Enter**. The characters stay hidden.

```bash
sudo apt update
sudo apt install git curl ca-certificates xz-utils
```

If you already have Firefox or another modern browser, continue to step 2. Otherwise, install [Firefox from the Ubuntu Snap Store](https://snapcraft.io/install/firefox/ubuntu).

```bash
sudo snap install firefox
```

For help with package installation, see the [Ubuntu package management guide](https://ubuntu.com/server/docs/how-to/software/package-management/).

## 2. Install Node.js and npm for your user account

Follow these steps once. [Node Version Manager](https://github.com/nvm-sh/nvm#git-install) installs Node.js under your home folder. npm comes with Node.js. If you already use nvm, skip the clone command.

```bash
git clone --depth 1 --branch v0.42.0 https://github.com/nvm-sh/nvm.git "$HOME/.nvm"
```

Git may print a “detached HEAD” notice because you selected a specific nvm release. Continue in the same terminal.

```bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm install --lts
node --version
npm --version
```

Both version commands should print a number. The game expects Node.js **20 or newer**. To load nvm automatically in new Bash terminals, run the following block once. It adds two lines to your own Bash startup file if it does not already load nvm.

```bash
if ! grep -q 'nvm.sh' "$HOME/.bashrc"; then
  printf '\n%s\n%s\n' 'export NVM_DIR="$HOME/.nvm"' '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' >> "$HOME/.bashrc"
fi
```

## 3. Download the game

The commands below create a folder named `Wild-Portal` in your home directory. If you downloaded a ZIP instead, extract it and open a terminal in the folder containing `package.json`.

```bash
cd "$HOME"
git clone https://github.com/Michael-Bernasconi/Wild-Portal.git
cd Wild-Portal
```

Skip `npm install`. The game has no external npm packages.

## 4. Start playing

```bash
npm start
```

Leave the terminal open. Visit [localhost:5173](http://localhost:5173), choose your language and select **New Game**. See [first steps](GAME.md#echo-cave) and [controls](GAME.md#controls).

To stop playing, let the game save, close the game tab and press **Ctrl+C** in the terminal.

## Play again

For a Git installation, open Terminal and run the commands below. For a ZIP, open Terminal in the extracted folder and run only `npm start`.

```bash
cd "$HOME/Wild-Portal"
npm start
```

Return to [localhost:5173](http://localhost:5173) and select **Continue**. The browser stores your [three saves](GAME.md#starting-and-saving) for that address and profile. Clearing site data removes them. Private windows may discard them when closed.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| `npm` or `node` is missing | Run `. "$HOME/.nvm/nvm.sh"` in the terminal, then `nvm use --lts`. If nvm is missing, [repeat step 2](#2-install-nodejs-and-npm-for-your-user-account). |
| Git says the destination already exists | For an existing checkout, use the [play again](#play-again) commands. |
| npm cannot find `package.json` | Run `pwd` and `ls`. Open the folder containing `package.json`, `src` and `server`. |
| The browser cannot connect | Keep `npm start` running. Open the HTTP address printed in the terminal. Opening `src/index.html` directly bypasses the server. |
| `EADDRINUSE` or port 5173 is busy | Check whether the game is already running. Otherwise run `PORT=5174 npm start` and open [localhost:5174](http://localhost:5174). |
| The save list is empty | Return to your original browser profile, hostname and port. The browser keeps separate saves for `localhost`, `127.0.0.1` and different ports. |
| There is no sound | Click in the game or press a keyboard key, then check [audio settings](GAME.md#audio). |
