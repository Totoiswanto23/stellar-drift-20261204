// Stellar Drift — the entry program. It copies game/ and screenshots/ from
// this repository to the output directory and writes the dossier there,
// using buildDossier from the kit's vendored library. Node 22, standard
// library only. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Clear only the known outputs, never the output directory itself: in the
// grader /output is a mount point, and removing the directory itself fails
// (rmdir of a mount point is EBUSY), which used to exit the run with code 1.
mkdirSync(outputDir, { recursive: true });
rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
rmSync(join(outputDir, 'dossier.json'), { force: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Stellar Drift entry written to ${outputDir}`);
