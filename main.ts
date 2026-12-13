// Labyrinth Lantern — hand-in program (Node 22, standard library only).
// Copies the static game (game/) and its screenshots (screenshots/) from beside
// this file into /output, then writes /output/dossier.json with the kit's
// vendored buildDossier, exactly as the competition's gate will rebuild it.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps: dossier text, screenshot count/size, game tree size.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Pre-flight: fail loudly here, with the fix named, rather than in the gate —
// the game page must exist and screenshots/ must hold 3 or 4 images.
if (!existsSync(join(here, "game", "index.html"))) {
  console.error("main.ts: game/index.html is missing — the playable game lives under game/");
  process.exit(1);
}
const shotCount = existsSync(join(here, "screenshots"))
  ? readdirSync(join(here, "screenshots")).filter((n) => !n.startsWith(".")).length
  : 0;
if (shotCount < 3 || shotCount > 4) {
  console.error(`main.ts: screenshots/ holds ${shotCount} file(s); the gate wants 3 or 4 images`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log("Labyrinth Lantern: game/, screenshots/ and dossier.json written to", out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error("main.ts: no dossier.json written:", err.message);
  process.exitCode = 1;
}
