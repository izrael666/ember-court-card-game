// main.ts — hand-in program for Ember Court (make.fun best-card-game-20261218-0000).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json
// with the vendored make.fun library, so the judge reads exactly what was built.
// Node standard library only; run with: node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const repoDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps: text_max_bytes shapes the dossier bytes; the rest refuse an
// entry the scorer would refuse (over 4 screenshots, one over 256 KiB, game/
// over 993 entries / 48 MiB, a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoDir, name);
  if (!existsSync(from)) throw new Error(`main.ts: ${name}/ is missing beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree("game");
mkdirSync(join(outputDir, "screenshots"), { recursive: true });
copyTree("screenshots");

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`main.ts: wrote ${join(outputDir, "dossier.json")} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(outputDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal report --------------------------------------------------------
// buildDossier stops at the first problem; this walks the copied output once
// and lists every cap the entry breaks, so a local run shows all fixes needed
// at once instead of one per attempt. Reads only directory listings and the
// first bytes of each screenshot.

import { closeSync, lstatSync, openSync, readdirSync, readSync } from "node:fs";

function refusalReport(dir: string, caps: DossierCaps, first: Error): string {
  const problems: string[] = [];
  const num = (v: number): string => v.toLocaleString("en-US");

  // game/: entry count, total bytes, over-long paths, symlinks, index.html.
  const gameDir = join(dir, "game");
  let entries = 0, gameBytes = 0, hasIndex = false;
  const stack = [""];
  while (stack.length) {
    const rel = stack.pop() as string;
    let listing;
    try { listing = readdirSync(join(gameDir, rel), { withFileTypes: true }); }
    catch { problems.push(`dossier: game/${rel} cannot be read`); continue; }
    for (const entry of listing) {
      const path = rel ? `${rel}/${entry.name}` : entry.name;
      entries++;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000))
        problems.push(`dossier cap: game/${path} path is ${num(Buffer.byteLength(path))} bytes (max ${num(caps.game_path_max_bytes ?? 1000)})`);
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) { gameBytes += st.size; if (path === "index.html") hasIndex = true; }
      else problems.push(`dossier: game/${path} is a link or special file (plain files only)`);
    }
  }
  if (entries > (caps.game_max_files ?? Infinity))
    problems.push(`dossier cap: game/ has ${num(entries)} entries (max ${num(caps.game_max_files ?? 0)})`);
  if (gameBytes > (caps.game_max_bytes ?? Infinity))
    problems.push(`dossier cap: game/ is ${num(gameBytes)} bytes (max ${num(caps.game_max_bytes ?? 0)})`);
  if (!hasIndex) problems.push("dossier: game/index.html is missing");

  // screenshots/: count, per-file size, PNG/JPEG magic bytes, sane names.
  const shotsDir = join(dir, "screenshots");
  let shots: string[] = [];
  try { shots = readdirSync(shotsDir).filter((n) => !n.startsWith(".")).sort(); }
  catch { problems.push("dossier: screenshots/ is missing"); }
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) problems.push("dossier: screenshots/ holds no image");
  if (shots.length > maxShots)
    problems.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(", ")}`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name))
      problems.push(`dossier: screenshots/${name} has an invalid name`);
    const size = lstatSync(path).size;
    if (size > maxShotBytes)
      problems.push(`dossier cap: screenshots/${name} is ${num(size)} bytes (max ${num(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, "r");
    try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
    const isPng = head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
  }

  if (!problems.length) return `main.ts: no dossier.json written: ${first.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} reason${problems.length === 1 ? "" : "s"}):`,
    ...problems.map((p) => `  ${p}`),
    `(buildDossier stopped at the first it met: ${first.message})`,
  ].join("\n");
}
