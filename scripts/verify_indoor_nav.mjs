import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = require(path.resolve("node_modules/esbuild"));

const entry = `
import fs from "node:fs";
import { findIndoorPath, registerIndoorBlocks } from "./src/lib/indoorNav.ts";
import { HALL_GATES } from "./src/data/map.ts";

const t0 = Date.now();
const blocksPack = JSON.parse(fs.readFileSync("./public/data/booth_blocks.json", "utf8"));
const blocks = blocksPack.blocks.map((b) => ({
  hall: b.hall,
  polygon: b.polygon.map(([x, y]) => ({ x, y }))
}));
registerIndoorBlocks(blocks);

const circles = JSON.parse(fs.readFileSync("./public/data/circles.json", "utf8")).items;
const ents = JSON.parse(fs.readFileSync("./public/data/enterprise.json", "utf8")).items;
const halls = ["1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "8.1H"];

let total = 0;
const byHall = {};
const bad = [];

for (const r of circles) {
  const [pos, , , hall, , , , , gx, gy] = r;
  if (!halls.includes(hall) || gx == null || gy == null) continue;
  total++;
  const g = HALL_GATES[hall][0];
  if (!findIndoorPath(hall, g.inside, { x: gx, y: gy })) {
    byHall[hall] = (byHall[hall] || 0) + 1;
    bad.push({ kind: "circle", hall, pos, gx, gy });
  }
}

for (const b of ents) {
  if (!halls.includes(b.hall) || b.gx == null || b.gy == null) continue;
  total++;
  const g = HALL_GATES[b.hall][0];
  if (!findIndoorPath(b.hall, g.inside, { x: b.gx, y: b.gy })) {
    byHall[b.hall] = (byHall[b.hall] || 0) + 1;
    bad.push({ kind: "enterprise", hall: b.hall, pos: b.code, gx: b.gx, gy: b.gy });
  }
}

const ms = Date.now() - t0;
console.log(\`Checked \${total} booths in \${ms}ms — unreachable: \${bad.length}\`, byHall);
if (bad.length > 0) {
  console.error("Samples:", bad.slice(0, 15));
  process.exit(1);
}
`;

const built = esbuild.buildSync({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: "ts" },
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false
});

const fn = new Function("require", built.outputFiles[0].text);
fn(require);
