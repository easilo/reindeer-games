# Changelog

All notable changes to Reindeer Games are documented in this file.

## [Unreleased]

## [1.3.3] - 2026-12-20

### Added

- Each Mystery Present now animates its effect on the board or scoreboard after confirmation. Reduced motion keeps the highlights and score changes without moving particles.
- Secret Santa has a new sleigh bell melody that lands with the gift.
- Solo results show pairs, attempts and match rate. Winners and podium places now appear in sequence.
- Active play pauses when you switch away from the game.

### Changed

- Enlarged the controller handoff, Mystery Presents, card reveals, alerts, menus and results for easier reading on handhelds and TVs.
- Photo reveals show the entire picture. A mint border marks your first pick, a ring tracks completed pairs, and the next flip clears lingering notices.
- Steadier stick navigation near diagonals and the dead zone. The D-pad now scrolls long instructions and results.

## [1.3.2] - 2026-12-20

### Added
- Choose up to five Mystery Present pairs in multiplayer Party Mode. The Rules panel shows the card count and keeps at least two photo pairs on the board.
- Match any two presents for a different effect each time. Effects reset every round. If no unused effect has a valid target, the game explains a scoring alternative before you activate it.

## [1.3.1] - 2026-12-20

### Changed
- Removed the controls strip to give the cards more room. The pause button now sits beside the timer, and Menu / Start and P still work.
- Boards with eight or more cards use at least three rows. Short final rows are centered and controller navigation skips empty spaces.

## [1.3.0] - 2026-12-20

### Renamed
- The game is now **Reindeer Games**. For the first upgrade from 1.2.0, download `ReindeerGames.exe` into your existing game folder and open it to keep your settings, photos, and music.

### Added
- The board shows pairs found, streak stars, and a gold pointer on the selected face-down card.
- **Music** now has a separate effects volume slider and **Test Sound** button. Existing setups keep their previous effects level.

### Changed
- The title and board use illustrated winter scenes. Menus, numbered card backs, sample portraits, reveals, and results have new artwork and styling.
- All three carols now have music-box melodies, bass, and chords. Music dips briefly for controller passes and victories.
- Card flips sound from their side of the board. Match and miss cues play when the two cards appear together, including after a pause.

## [1.2.0] - 2026-12-19

### Added
- In-app **Updates** panel on the title screen to check the latest GitHub release, download `ReindeerGames.exe`, swap the portable executable atomically, and restart automatically.
- GitHub Actions workflow (`.github/workflows/release.yml`) to run tests, build `ReindeerGames.exe`, and publish/update GitHub Releases on pushes to `main`.

## [1.1.0] - 2026-12-19

### Changed
- Deck Size now sets the total number of pairs on the grid—Santa, Grinch, and Mystery Present replace photo pairs—and the board layout always uses full rows with no trailing partial row.

### Added
- Multiplayer turns wait for the incoming player to press A, Enter, or Start Turn. A bell melody signals each controller pass, and louder sleigh bells mark the countdown.
- Randomize Order in Players previews the opening turn order for the next game. The scoreboard shows the opening order for each new match and tournament round.
- Party Mode with a Mystery Present pair and five effects: Double Trouble (next match scores x2), Naughty List (-1 point from an opponent with points), Christmas Miracle (3-second reveal of up to 4 unmatched cards), Secret Santa (+2 bonus points to another player), and Snowstorm (in-place shuffle of unmatched face-down cards).
- Tournament series (3 or 5 rounds) with locked roster, photos, and rules, between-round cumulative standings, final podium, tied-champion crowns, and side awards (Photographic Memory, The Grinch, Christmas Coma, Lucky Elf).
- Player portraits stored independently in `avatars/` with native file picker import, deck-photo copy, initials fallback, and stable player IDs in `config.json`.
- Title screen Christmas tree with twinkling lights, hanging ornaments, mode/series summary badge, and 600 ms wrapped Play transition.
- Pass-the-controller turn handoff banner showing the next player's portrait, color border, and turn-end reason in multiplayer.
- Bundled offline AI Santa narration (17 `.mp3` clips in `public/audio/santa/`) with per-line rule highlighting and automatic background music ducking.
- Procedural Web Audio cues for title unwrap, Mystery Present effects, tournament round completion, and trophy podium.
- Floating score badges show each match award, including the ×2 multiplier for Double Trouble. Steals and gift bonuses retain their own badges.
- Sneak peek ticks and highlights the last three seconds in gold. A crimson glow at the screen edges warns players when less than five seconds remain on a timed turn.
- RB and Next Song show the new track in a Now Playing notification.
- A “3 in a Row!” notice and glowing streak indicators celebrate the third match before the controller changes hands. Reduced motion keeps the visual cues static.

### Changed
- Smoothed card highlights, Santa and Grinch reveals, and the Snowstorm glow.
- The controller handoff names the next player and identifies a completed three-match streak.
- Redesigned Santa, Grinch, Mystery Present, ornament, and crown SVGs as 3:4 collectible cards without duplicate inline SVG IDs.
- Updated board HUD with portrait baubles, Double Trouble `x2` badges, round indicators, Polaroid matched owner frames, and dense-board owner tooltips on focus.
- Upgraded `config.json` loading in Rust with serde defaults so older roster/settings files migrate without data loss.
- Expanded automated test coverage to 80 Vitest tests and 5 Rust unit tests.

### Removed
- Removed the Skip Confetti button. Confetti still ends automatically and respects reduced motion.
- Removed completed planning and staffing docs (`PARTY-UPGRADE.md`, `TODO.md`, `AGENTS.md`).

## [1.0.0]

### Added
- Initial portable Tauri v2 + Vite + TypeScript Windows desktop build (`ReindeerGames.exe`) with Classic Mode parity, 1080p/4K borderless fullscreen layout, all-slot Xbox controller navigation, offline fonts, portable `photos/`, `music/`, and `audio/` folders, Web Audio carols, and Santa narration.
