# Reindeer Games

Turn your friends’ photos into a Christmas memory game for the living room. Play on a Windows PC connected to a TV, pass one Xbox controller around the couch, and see who remembers where everyone was hiding.

The game runs offline. It includes an illustrated deck, Christmas carols, and Santa’s spoken instructions, so you can play before adding any photos.

![Reindeer Games menu beside a decorated tree in a snowy village](docs/screenshots/title.png)

**Upgrading from 1.2.0?** Close the game and [download ReindeerGames.exe](https://github.com/easilo/reindeer-games/releases/latest/download/ReindeerGames.exe) into your current game folder. Open the new executable to keep your settings, photos, and music. After this one-time download, use **Updates** on the title screen.

## Start a game

1. Open `ReindeerGames.exe` from a writable folder. If you have the source code, [build the Windows app](#build-the-windows-app) first.
2. Open **Players** to enter names, choose portraits, and select who’s playing. **Randomize Order** previews the opening turn order for the next game.
3. Open **Photos** to add at least two pictures, or leave it empty to use the illustrated cards.
4. Choose **Rules** to set the mode, board size, turn timer, reveal delay, and number of rounds.
5. Select **Play**. Everyone gets five seconds to study the board before the cards turn over.

![Riley has found one of 12 pairs. The gold pointer marks card 15 and one streak star is lit.](docs/screenshots/board.png)

## How to win

Flip two cards. A match earns **1 point** and another try. A second consecutive match earns **2 points**, and a third earns **3 points**. That’s six points in one turn before bonuses.

After a miss, a timeout, or three consecutive matches, pass the controller. The next player presses **A** to start their timer. Everyone gets a turn before the order shuffles again. When the last pair is found, the highest score wins. Tied players share the win.

| Pass the controller | Open a Mystery Present |
| --- | --- |
| ![Sam’s turn is waiting for A after a timeout](docs/screenshots/handoff.png) | ![Double Trouble awards twice the points on the next match](docs/screenshots/gift.png) |

### Ways to play

- **Classic** — Match pairs for points. With special cards enabled, Santa resets your streak and lets you keep playing. The Grinch steals up to two extra points from your highest-scoring opponent.
- **Party** — Choose **Rules → Mode → Party** with at least two active players. Use **Mystery Presents** to choose 2, 4, 6, 8 or 10 cards. Each pair replaces a photo pair. Smaller decks limit the choices to keep at least two photo pairs.
- **Tournament** — Play three or five rounds with the same players, photos, and rules. Scores carry over to a final podium with group awards.
- **Solo** — Select one player to practice on a Classic board without a timer or special cards. The final scorecard shows pairs, attempts and match rate. Each two-card guess counts as one attempt.

### Mystery Presents

Match any two presents to unwrap one surprise. Each effect appears at most once per round. Tournaments keep your card count and reset the effects each round. Existing saves start with two present cards.

The game picks an unused effect that can still work. If none can, the present shows a scoring alternative before you activate it.

| Effect | Usual result | When no unused effect can work normally |
| --- | --- | --- |
| Double Trouble | Double your next match, excluding presents and steals | Double this match instead |
| Naughty List | Take one point from an opponent who has points | Lose one point yourself if all opponents have zero |
| Christmas Miracle | Peek at up to four unmatched cards | Everyone tied for last gains two points |
| Secret Santa | Give another player two points | Always available until used |
| Snowstorm | Shuffle the face-down cards | All other players gain one point |

## Controls

Tap the pause icon at the top right of the board to open the menu. Switching away from active play pauses the game. Choose **Resume** when you return.

Use up and down to scroll long instructions or results. Left and right select the buttons below them.

| Action | Xbox controller | Keyboard |
| --- | --- | --- |
| Move | D-pad or left stick | Arrow keys or WASD |
| Select, flip, or start a turn | A | Enter or Space |
| Go back | B | Esc |
| Pause or resume | Menu / Start | P |
| How to Play | Y | Y |
| Toggle music or have Santa read How to Play | X | X |
| Next song | RB | R |

## Make it yours

Open **Music** to choose a playlist and adjust **Music volume** and **Effects volume** separately. Select **Test Sound** to hear the match chime at the current level. Switching off **Sound Effects** keeps your volume setting for next time.

Add photos and portraits from the menus. The release build stores `config.json` and the `photos/`, `avatars/`, `music/`, and `audio/` folders beside the executable. Copy the whole folder to take your setup to another PC.

The game accepts JPG, JPEG, PNG, WebP, and GIF images, plus MP3, M4A, WAV, and OGG audio. It respects the Windows reduced-motion setting.

## Build the Windows app

**First time contributing?** Start with [Windows setup for contributors](#windows-setup-for-contributors) below. If your tools are ready, run these commands in PowerShell from the folder containing `package.json`.

```powershell
npm ci
npm run tauri build
```

The portable executable is written to `src-tauri\target\release\ReindeerGames.exe`. Building requires the project dependencies. Playing works offline.

For development, run `npm run tauri dev`. Debug builds keep game data in `runtime_data/`.

### Run the checks

```powershell
npx tsc --noEmit
npm run build
npx vitest run
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

See the [changelog](CHANGELOG.md) for recent gameplay and controller updates.

## Windows setup for contributors

**Just playing?** [Download ReindeerGames.exe](https://github.com/easilo/reindeer-games/releases/latest/download/ReindeerGames.exe) and open it from a writable folder. You can update to newer releases anytime from **Updates** on the title screen, and skip the developer tools below.

### 1. Install these tools once

Open **Windows PowerShell** from the Start menu. Connect to the internet and run these commands **one line at a time**. Approve the Windows installer prompts and wait for each command to finish. The C++ download is the largest.

```powershell
winget install --id Git.Git -e --source winget
winget install --id OpenJS.NodeJS.LTS -e --source winget
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --source winget --override "--wait --passive --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install --id Rustlang.Rustup -e --source winget
winget install --id Microsoft.EdgeWebView2Runtime -e --source winget
```

Accept the default Rust installation if prompted. If WebView2 is already installed, continue to step 2. Restart Windows if an installer requests it.

**If PowerShell can’t find `winget`**, use the download links below instead. If Build Tools is already installed but the C++ tools are missing, open **Visual Studio Installer → Modify** and select the workload below. [Microsoft’s installer guide](https://learn.microsoft.com/en-us/visualstudio/install/use-command-line-parameters-to-install-visual-studio?view=visualstudio) explains the command options.

| Install in order | What to choose |
| --- | --- |
| [Git for Windows](https://git-scm.com/download/win) | Keep Git Bash included. Git downloads the project and tracks your changes. |
| [Node.js](https://nodejs.org/en/download) | Choose the **LTS** Windows installer, version 22.12 or newer. Keep npm enabled. |
| [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) | Select **Desktop development with C++**. Keep MSVC and the Windows SDK checked. |
| [Rust via rustup](https://rustup.rs/) | Run `rustup-init.exe` and accept the default stable MSVC toolchain. This installs Cargo too. |
| [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) | Usually included with Windows 10 and 11. If missing, install the **Evergreen Bootstrapper**. |

You don’t need a separate Tauri, TypeScript, or Vite installer. The project supplies them. See [Tauri’s Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows) for installer help.

### 2. Download the project

Close and reopen PowerShell so it can find the new tools. Run each line in order. If a version check fails, fix that installation before continuing.

```powershell
git --version
node --version
npm.cmd --version
rustc --version
cargo --version
cd $HOME
git clone https://github.com/easilo/reindeer-games.git
cd reindeer-games
git switch -c my-first-change
npm.cmd ci
```

If `git clone` fails, check your internet connection and verify Git is installed with `git --version`.

### 3. Run the game

```powershell
npm.cmd run tauri dev
```

The first launch downloads and compiles Rust dependencies. Wait for the game menu, try **Play**, then choose **Exit Game**. If PowerShell still shows the dev server, press **Ctrl+C**. The `.cmd` suffix also works when PowerShell blocks `npm.ps1`.

### 4. Work with Claude Code (optional)

Install [Claude Code for Windows](https://code.claude.com/docs/en/setup) with the command below. If `winget` is unavailable, use the Windows installer in the linked guide.

```powershell
winget install --id Anthropic.ClaudeCode -e
```

Open a fresh PowerShell window. Run these two lines each time you want to work on the game.

```powershell
cd "$HOME\reindeer-games"
claude
```

Sign in with your own account when prompted. Claude Code reads [CLAUDE.md](CLAUDE.md) for project instructions. Try this first prompt.

> Check that my Windows setup can build Reindeer Games. Run the tests and explain any problems in plain English. Don’t edit files yet.
