// main.ts — hands the game in: copies game/ and screenshots/ to /output and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only. Runs twice, same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const ROOT = new URL('.', import.meta.url).pathname;

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src).sort()) {
    const s = join(src, name);
    const d = join(dst, name);
    if (statSync(s).isDirectory()) copyTree(s, d);
    else cpSync(s, d);
  }
}

mkdirSync(OUTPUT, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  const src = join(ROOT, dir);
  const dst = join(OUTPUT, dir);
  if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
  copyTree(src, dst);
}

const dossier = buildDossier(OUTPUT, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
