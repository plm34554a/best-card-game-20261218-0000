// Aetherbound — Duel of the Shattered Crown.
// Entry program for the make.fun "Make the best card game" bounty (Node 22+, stdlib only).
//
// The playable game lives in game/ as plain static files (index.html plus ES modules and a
// stylesheet, no libraries and no network requests), so it runs offline in a desktop browser.
// This program hands the entry in: it copies game/ and screenshots/ next to itself into the
// output directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there with the vendored make.fun game library, exactly as the scorer rebuilds it.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: dossier text budget, 3-4 screenshots of at most 256 KiB,
// and the game tree limits (993 entries beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = existsSync(join(here, 'screenshots'))
    ? 'title, battle, victory and defeat screenshots'
    : 'no screenshots';
  console.log(`Aetherbound: dossier.json written (${dossier.length} bytes, ${shots}) to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Aetherbound: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
