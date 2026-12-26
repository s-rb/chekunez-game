# AGENTS.md

## Project

- Zero-build, offline browser runner ("Чекунец: Апокалипсис"). `index.html` is the entry point and is meant to be opened directly, including via `file://`.
- There is no package manager, build step, linter, or test suite. Do not invent npm scripts or add tooling just to run the game.
- Keep the runtime fully offline: no ES modules, `fetch`, CDNs, remote URLs, or server-dependent paths. Use local relative assets only.
- User-facing text, code comments, and docs are in Russian. `README.md` is the player-facing source for controls and rules; update it when behavior changes.

## Architecture

- Scripts are classic IIFEs loaded in a fixed order: `audio.js` -> `actors.js` -> `backdrop.js` -> `render.js` -> `game.js`. The first four expose `window.Sfx`, `window.Actors`, `window.Backdrop`, `window.Render`; `game.js` bootstraps everything and must stay last.
- `js/game.js` owns all mutable game state, `mode` (`menu` / `playing` / `paused` / `gameover`), the `C` tuning block, the main loop, spawning, collisions, input, DOM overlays, and `localStorage`.
- `js/render.js` only reads state and draws; it is wired through `Render.init(ctx, state, images, C, formatNum)`. `js/backdrop.js` and `js/actors.js` are stateless drawing helpers. Put simulation changes in `game.js`, not in render helpers.
- Logical world is fixed at 1280x720 with `GROUND_Y = 604`. `game.js`, `render.js`, and `backdrop.js` each declare these values locally, so change all three together. CSS keeps `.frame` at 16:9; the canvas backing store is DPR-scaled up to 2x.
- Canvas HUD buttons (mute/pause) are hit-tested manually in `game.js` using logical `C.HUD` coordinates and `canvasPos()`, which converts pointer coordinates from the CSS-scaled canvas. Keep drawing and hit areas in sync.
- Audio is synthesized with Web Audio; there are no audio files. It unlocks from a user gesture through `Sfx.unlock()` in the input/button handlers.

## Input and state gotchas

- Controls are hold-to-run: `W`, `ArrowRight`, or `D` set `held.run`; `Space`/`ArrowUp` jump; `ArrowDown`/`S` slide; `P`/`Escape` pause/resume; `M` toggles mute; `R` restarts; `Escape` on game over returns to menu. See `onKeyDown`/`onKeyUp` in `game.js`.
- When changing key handling, update all affected places: `onKeyDown` mode branches and `preventDefault` lists, `onKeyUp`, `releaseAll`, touch handlers, menu hints in `index.html`, in-game hints in `js/render.js`, game-over copy in `js/game.js`, and `README.md`.
- `held.run` is cleared on start, pause, resume, and game over. A player/test must press the run key again after resuming; `START_GRACE` / resume `grace` only provide a short automatic head start.
- Touch controls are shown only for coarse pointers and only while playing: CSS keys off `.frame.is-playing`, toggled by `syncTouch()` in `game.js`. Call it after any transition that changes `state.mode`.
- `state.lastTs = 0` is the loop reset sentinel used on transitions; the loop clamps `dt` to 0.034 s.
- Persistent keys are `chekunec_apocalypse_best_v1` (best score) and `chekunec_apocalypse_muted_v1` (mute flag). Keep existing keys stable unless a migration is intentional.
- `window.__chekunec = { state, C }` is a live debug/automation hook. `state` exposes flags such as `mode`, `gap`, `hearts`, `jumpY`, `sliding`, `overReason`, and `newRecord`.

## Assets and content

- Root `1.jpg`-`4.jpg` are raw source images only and are never loaded by the game. Runtime sprites are the pre-cut PNGs in `assets/sprites/` (`hero`, `chaser`, `tires`, `car`).
- There is no sprite-extraction script or image tooling in the repo. Do not assume sprites can be regenerated from the JPGs with local tooling.
- `assets/sprites/tires.png` has translucent stock watermarks from `3.jpg` baked into the tire area. This is a known, documented limitation; it cannot be fixed by CSS/canvas and needs a clean source image plus a new cutout.
- Fonts are four local WOFF2 subsets in `assets/fonts/`, wired through `@font-face` and `unicode-range` in `css/style.css`. Keep them local; the game must render offline.

## Verification

- No automated tests live in this repo. Smoke-test by opening `index.html` in a browser: start, hold run, jump, slide, pause/resume, get caught, restart, and confirm no console errors or non-local requests.
- For browser automation, load the `file://` URL of `index.html`. Drive keys with real key events and read `window.__chekunec.state` for assertions; remember to re-press run after pause and allow for the start-grace window.
