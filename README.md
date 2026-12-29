# 🥌 Curling Clash · 冰壶大作战

A web curling game vs AI, built for the make.fun bounty
"Make the best curling game". Pure HTML/CSS/JS + Canvas, zero dependencies,
no network requests — open `game/index.html` in a desktop browser and play.

**Live demo:** https://qzking399.github.io/curling-clash/

## How to play
- You (red) vs AI (blue), 4 stones each per end, 3 ends, hammer alternates.
- Closest stone to the button scores — one point per stone closer than the
  opponent's best.
- **Mouse/touch:** drag anywhere to aim (trajectory preview + power meter),
  release to deliver. Dragging is damped horizontally for fine control.
- **Keyboard:** ←→ aim, ↑↓ weight, Q/E spin, Space deliver, hold **S** to sweep.
- **Spin** curls the stone as it slows; **sweeping** (hold the button or S)
  reduces friction, carries the stone further and holds its line, leaving a
  brush trail. Stones collide — draws, guards and takeouts all work.
- The AI draws to the house and attempts takeouts when your stone sits shot.

## Layout (make.fun entry)
- `game/` — the static game: `index.html` + `src/` modules
  (`config.js` rink/physics constants, `physics.js` friction/curl/collisions,
  `ai.js` opponent, `render.js` ice/stones/trail, `main.js` state/input).
- `screenshots/` — 3 screenshots of the game (first is the cover).
- `main.ts` — Node 22 hand-in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.
- `serve.ts` — local static server (`node serve.ts`, http://localhost:8080).
- `SESSION.md` — agent session record of how the game was built.
- `LICENSE` — MIT.

Local check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
