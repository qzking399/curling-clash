# Curling Clash 🥌

A tiny, complete curling match against an AI skip, built as plain static
files — no libraries, no network requests, no build step. Open
`game/index.html` in a browser, or serve it locally:

```sh
node serve.ts        # then open the local address it prints
```

## The match

- You are **red**, the AI is **blue**.
- **3 ends**, **4 stones per team per end**, thrown alternately.
- The **hammer** (last stone of the end) swaps every end; you hold it first.
- Only the team with the stone **closest to the button** scores — one point
  for each of its stones closer than the opponent's best. Stones must touch
  the house to count, a stone that stops short of the hog line is removed,
  and stones knocked off the sheet are out.

## Controls

| Input | Action |
| --- | --- |
| Drag on the ice, release | Aim and throw. Sideways drag is damped for fine aim; pulling down builds power on a long, forgiving curve. The dotted line previews the stone's path and where it would stop. |
| ← → / ↑ ↓ | Aim / power (hold Shift for fine adjustments) |
| Q / E or the CURL slider | Set the rotation that bends ("curls") the stone left or right |
| Space or THROW button | Throw with the current settings |
| Hold S, the SWEEP button, or the ice | Sweep in front of your sliding stone to carry it further |
| R | Restart the match |

## The AI

Blue reads the house like a skip: it takes out your shot stone when you are
counting, tucks another stone in when it is counting, guards the front door
with its last stone, and otherwise draws to the button — planning each shot
with the same trajectory preview you see, then adding a human-sized error.
Beat it by hiding stones behind guards and making its takeouts miss.

## How it is built

```
game/index.html      page shell (canvas + styles)
game/src/config.js   sheet geometry, stone physics constants, colours
game/src/physics.js  friction, curl, sweeping, collisions, scoring
game/src/ai.js       the blue skip's shot selection
game/src/render.js   all canvas drawing (ice, house, stones, HUD, panel)
game/src/main.js     match flow, input, screenshot presets (?shot=1..3)
screenshots/         three real gameplay screenshots
main.ts              delivery program: copies game/ + screenshots/ to the
                     output directory and writes dossier.json
vendor/              the make.fun dossier library, unmodified from the kit
serve.ts             tiny local static server for game/
```

The physics is a fixed-substep simulation: constant ice friction, curl that
bites harder as the stone slows, sweeping that slicks the ice in front of
the stone, and near-elastic stone-on-stone collisions, so takeouts, raises
and freezes all behave the way they should. The aiming preview runs the
same integrator, so what it shows is what the stone will do — until it hits
something.

## Delivery

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

MIT licensed — see `LICENSE`.

## make.fun

Entry in [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125) on make.fun.

![make.fun badge](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![live rank](https://make.fun/badge/best-curling-game-20261228-2125/qzking399/curling-clash/rank.svg)
![live reward](https://make.fun/badge/best-curling-game-20261228-2125/qzking399/curling-clash/reward.svg)
