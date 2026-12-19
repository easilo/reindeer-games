# Friendsmas Game

This is an offline Windows memory game for a group sharing one Xbox controller on a TV. The [README](README.md) covers gameplay, screenshots, and first-time Windows setup.

## Start here

1. Run `git status -sb`. Preserve existing edits. For new work on `main`, create a descriptive feature branch.
2. Find the relevant code and nearby tests below. Keep changes scoped to the request.
3. For a first-time contributor, explain what each command does and give one actionable fix if setup fails. Ask before publishing changes, installing system tools, or deleting user data.

## Project map

| Area | Files |
| --- | --- |
| App flow, menus, timers, focus and handoff | `src/main.ts`, `src/core/controller.ts`, `src/ui/zoomOverlay.ts` |
| Rules, scoring, gifts and series | `src/core/gameState.ts`, `party.ts`, `tournament.ts`, `types.ts` in the same folder |
| Screens, artwork and styling | `src/ui/`, `src/core/art.ts`, `src/styles/`, `index.html` |
| Music, sound effects and Santa | `src/core/audio.ts`, `public/audio/santa/` |
| Local files, config and native dialogs | `src/core/bridge.ts`, `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json` |

## Build and test from the repository root

Use native Windows PowerShell. Run `npm.cmd ci` on a fresh clone or after dependency changes. Keep both lockfiles. Use the project-local Tauri CLI.

```powershell
# Run the desktop game with the native file and dialog bridge
npm.cmd run tauri dev

# Example focused test during development
npx.cmd vitest run src/core/gameState.test.ts

# Verify the frontend and Rust backend
npx.cmd tsc --noEmit
npm.cmd run build
npx.cmd vitest run
cargo test --manifest-path src-tauri/Cargo.toml --lib

# Build the portable Windows executable when needed
npm.cmd run tauri build
```

Close the running game before rebuilding its executable. Vite uses port 1420. Running Vite alone cannot exercise native Tauri commands. The release output is `src-tauri/target/release/FriendsmasGame.exe`.

## Guardrails

- Keep Tauri v2, Vite, strict TypeScript and vanilla CSS. Bundle fonts, sounds and gameplay assets locally. The game must work without a network connection.
- Keep the five-second peek, fair shuffle bag, +1/+2/+3 streak, Santa reset, Grinch steal, solo exceptions and tied winners. Pause multiplayer turns until the incoming player confirms. Keep tournament scores attached to stable player IDs.
- Preserve controller, mouse and keyboard access. Check focus after closing dialogs, 16:9 layouts at 1920×1080, and reduced motion. Keep controls visible without page scrolling.
- Debug data lives in `runtime_data/`. Release data sits beside the executable. Never commit personal photos, recordings, config, secrets or generated build folders. Use sample cards for screenshots.
- Add regression tests beside changed logic. Report changed files, commands and outcomes, and any untested hardware or visual behavior. Update the changelog for player-facing changes.
