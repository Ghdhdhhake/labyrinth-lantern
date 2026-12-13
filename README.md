# labyrinth-lantern

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ghdhdhhake/labyrinth-lantern/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ghdhdhhake/labyrinth-lantern/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**🏮 Labyrinth Lantern** — five depths of procedurally-carved stone, one lantern, and a green gate somewhere in the dark.

Every run carves a fresh labyrinth (recursive-backtracker generation, braided with loops so routes are real choices). Your lantern burns a bright hole in the darkness and your **cartographer's map fills in as you walk** — explored corridors stay dimly remembered, the rest is silhouette. Each depth is **timed and counted**: clock, steps, ember shards, keys, score and map-explored percentage all run live in the panel, and the lantern's **oil is the real timer** — when it dies, so do you.

![Mid-run in the Brass Vaults: lantern light, explored map, locked-then-opened gate](screenshots/1-play.jpg)

## How to play

- **WASD / arrow keys** walk (smooth movement, wall-sliding); **Shift** dashes but burns oil twice as fast
- **Click any corridor** to path-walk there along the shortest route (breadcrumb dots show the way)
- **Space** drops a chalk mark, **P** pauses, **R** restarts the depth; touch D-pad on mobile
- **🔥 Ember shards** (+100) hide in dead ends — worth the detour, and collecting every one earns a star
- **🪔 Oil flasks** refill the lantern (+35s); **🗝 brass keys** (Depth II onward) unlock the gate
- **👻 Wraiths** hunt your light from Depth II: touch costs 12s of oil and 50 score. Outrun them or break line of sight
- Reach the **✦ GATE ✦** (its green glow always pierces the dark) for a scored result card: time vs par, steps, shards, exploration, speed/oil/exploration bonuses, and up to ★★★

Five depths, each bigger, darker and more haunted: the Mossy Threshold, the Brass Vaults, the Drowned Galleries, the Ember Warrens, and the Heart of the Labyrinth — 15×13 up to 31×21 cells, 0 to 4 wraiths, 0 to 2 locks, five palettes. Finish Depth V to reach daylight.

No build step, no network, no assets: canvas-drawn art and WebAudio-synthesized sound, all in `game/`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in (writes `game/`, `screenshots/` and `dossier.json` to the output dir):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/style.css` — page, HUD panel, overlay cards
- `game/src/maze.js` — seeded RNG, maze generation, BFS pathfinding
- `game/src/levels.js` — the five depths: size, hazards, loot, palettes
- `game/src/game.js` — the run: player, wraiths, oil, loot, scoring
- `game/src/render.js` — canvas art: stone walls, lantern darkness, minimap
- `game/src/audio.js` — synthesized sound effects
- `game/src/main.js` — input, HUD, overlays, frame loop
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier
- `screenshots/` — four real renders of the game (cover first)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
