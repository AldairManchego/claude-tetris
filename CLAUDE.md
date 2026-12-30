# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

Always respond to the user in Spanish.

## Project

Classic Tetris in vanilla JavaScript + Canvas 2D. No dependencies, `package.json`, build step, linter or tests. The README and the overlay/controls text are in Spanish; panel labels (SCORE, LINES…) and code identifiers are in English.

## Running

Open `index.html` directly (`start index.html` on Windows), or serve the folder statically:

```bash
npx serve .
# or
python -m http.server 8000
```

Changes are verified by playing in the browser.

## Architecture

All logic is in `game.js`, a classic script (not a module) that runs `showStart()` on load; its "Jugar" button calls `init()`. State lives in module-level `let` variables (`board`, `current`, `next`, `score`, `paused`…), all reset by `init()`, which is also the restart handler. New state must be reset there too. The exceptions are `startLevel` (chosen in the pause menu for the next game), `skin` (a saved preference) and `records`, which must survive `init()`.

- **Cell values are color indices.** `board` cells and piece matrices hold `0` or a piece type 1–7, which indexes both `PIECES` and the active skin's `colors` (index 0 is `null` in both; `COLORS` is the Retro palette). Adding a piece means extending `PIECES` and the palette of every skin, using its index as the matrix value, and updating the hardcoded `7` in `randomPiece()`.
- **Movement is guarded by the caller.** Every move, rotation, and the ghost projection tests the target position with `collide(shape, x, y)` before mutating `current`.
- **All locking goes through `lockPiece()`** (gravity, soft drop, hard drop): `merge` → `clearLines` → `spawn`. `spawn()` calls `endGame()` if the new piece already collides.
- **Rendering is split.** `loop()` redraws the whole board every frame through `draw()`. The next-piece preview is redrawn only on `spawn()`, and the DOM score panel only on `updateHUD()`, so score/lines/level changes need an `updateHUD()` call.
- **Skins have two halves with the same name:** an entry in `SKINS` (`game.js`: palette, grid color, ghost alpha, `drawBlock`) and a `[data-skin="…"]` block of CSS variables in `style.css` (Retro is `:root`), plus a button in `#skin-picker`. `applySkin()` switches both and redraws board and preview, because the loop may be stopped. `skin` is a preference saved in `localStorage`, so `init()` must not reset it. New UI colors should use the CSS variables.
- **The start screen, pause and game over share one `#overlay`** element, toggled with the `hidden` class. Pause and game over stop the game by cancelling `animId`. The start screen sets `gameOver = true` so controls and pause stay disabled until `init()`. Elements marked `pause-only` show only while the overlay has the `pause-menu` class; `#records` is hidden by `init()`.
- **Game keys are blocked while the overlay is open.** Focused menu controls handle Space/Enter/arrows natively, and `gameKeys` discards auto-repeat of keys not first pressed during play. The name field (`#record-name`) takes every key itself, so a game key that can end the game and types a character (`C`) must call `preventDefault()`.
- **Records** (`records`: top 5, best combo, max lines) are saved to `localStorage` under `tetris-records`. `endGame()` stores the entry at once under a default name and the form then renames it. `loadRecords()` sanitizes whatever it reads; player names must be rendered with `textContent`. The combo is a statistic only and does not affect the score.

## Coupled values

- `COLS`/`ROWS`/`BLOCK` must match the `width`/`height` of `<canvas id="board">` in `index.html`. The preview canvas (120×120) assumes a 4×4 grid of 30px cells (`NB` in `drawNext()`).
- `MAX_NAME_LENGTH` in `game.js` must match the `maxlength` of `#record-name` in `index.html`.
- Controls are documented in both the `index.html` panel and the README table. The pause menu list is cloned from the panel at load.

## Known bugs

Remove these entries once fixed.

