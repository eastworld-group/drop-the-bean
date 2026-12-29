// Deterministic V48 chapter generator. Each chapter is persisted atomically
// as soon as it is complete, so separate invocations can run independently.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { candidate, setSeed, tidy, switchesOf, timeFor, SHAPES } = require("./levels.js");
const { measure } = require("./quality.js");
const { originalSlots } = require("./rhythm.js");

const motifs = {
  73: { name: "Pajama Party", idea: "paired beds", mode: "twins", floors: ["......", "......", "......", "......", "......", "......"] },
  74: { name: "Mitten Weather", idea: "mitten floor silhouette", mode: "plain", floors: ["......", "...#..", "..###.", "..###.", "..###.", "..##..", "......", "......"] },
  75: { name: "Little Boats", idea: "long bed mix", mode: "long", floors: ["......", "......", "##..##", "......", "......", "##..##"] },
  76: { name: "Mushroom Cottage", idea: "cottage floor silhouette", mode: "plain", floors: ["......", "...#..", "..###.", "......", ".#..#.", "######", "......", "......"] },
  77: { name: "Cloud Pillows", idea: "cloud floor silhouette", mode: "plain", floors: ["......", ".####.", "######", "######", ".####.", "......", "......", "......"] },
  78: { name: "Lantern Lane", idea: "rail beds", mode: "rail", floors: ["......", "..##..", "......", "......", "..##..", "......"] },
  79: { name: "Garden Gate", idea: "matching gates", mode: "gate", floors: ["......", ".#..#.", "......", "......", ".#..#.", "......"] },
  80: { name: "Two Thousand Dreams", idea: "family bed and matching rugs", mode: "finale", floors: ["......", ".#..#.", "......", "......", ".#..#.", "......"] },
  81: { name: "Sunrise Stretch", idea: "long bed mix", mode: "long", floors: ["......", "......", "...##.", "......", ".##...", "......"] },
  82: { name: "Breakfast Table", idea: "matching rugs", mode: "rugs", floors: ["......", "..##..", "......", "......", "..##..", "......"] },
  83: { name: "Butterfly Naps", idea: "butterfly floor silhouette", mode: "plain", floors: ["......", "#....#", "##..##", ".####.", "..##..", ".####.", "......", "......"] },
  84: { name: "Laundry Basket", idea: "basket floor silhouette", mode: "plain", floors: ["......", ".#..#.", "#....#", "#....#", "######", ".####.", "......", "......"] },
  85: { name: "Picnic Blanket", idea: "matching rugs", mode: "rugs", floors: ["......", ".#..#.", "......", "......", ".#..#.", "......"] },
  86: { name: "Rainbow Quilt", idea: "matching rugs and paired beds", mode: "twins_rugs", floors: ["......", "......", "..##..", "..##..", "......", "......"] },
  87: { name: "Seaside Snooze", idea: "long bed mix", mode: "long", floors: ["......", "......", "......", "##..##", "......", "......"] },
  88: { name: "Good Morning, Bean", idea: "family bed and matching rugs", mode: "finale", floors: ["......", "..##..", "......", "......", "..##..", "......"] },
};
const patterns = xs => xs.map(s => s.split(""));
const longBeds = [SHAPES.i4h || [[0,0],[0,1],[0,2],[0,3]], [[0,0],[1,0],[2,0],[3,0]]];

function tier(ch, slot) {
  const motif = motifs[ch], rest = [4, 8, 12, 16, 20, 24].includes(slot), opener = slot === 1, finale = slot === 25;
  const rows = rest ? 5 : finale ? 7 : motif.mode === "plain" ? 8 : (slot % 3 === 0 ? 7 : 6), cols = 6;
  const padded = motif.floors.concat(Array.from({ length: Math.max(0, rows - motif.floors.length) }, () => "......"));
  const beds = rest ? (slot % 2 ? 4 : 5) : opener ? 4 : finale ? 6 : [5, 6, 6][slot % 3];
  let min, max;
  if (opener) [min, max] = [14, 22];
  else if (rest) [min, max] = [14, 25];
  else if (finale && (ch === 80 || ch === 88)) [min, max] = [48, 62];
  else if (finale) [min, max] = [43, ch === 73 ? 55 : 56];
  else [min, max] = [34 + (ch === 77 ? 2 : 0) + ((slot * 7 + ch) % 6), 44 + ((slot + ch) % 2)];

  const t = {
    rows, cols, layouts: opener || rest ? null : [patterns(padded), patterns(padded.slice().reverse())],
    beds, sizes: [1, 1, 2, 2, 3, 3, 4], cells: rest ? [beds + 1, beds + 5] : [beds + 3, beds + 8],
    walls: 0, dMin: min, dMax: max, sMin: rest || opener ? 1 : 2, sMax: 9,
    eMin: rest ? 0 : 1, eMax: 99, grow: 30, minRounds: 1,
  };
  if (rest) {
    t.rows = 5; t.cols = 5; t.beds = Math.min(5, t.beds); t.layouts = null; t.cells = [t.beds + 1, 10];
  }
  if (motif.mode === "twins" || motif.mode === "twins_rugs") t.twins = true;
  if (motif.mode === "long") t.feature = longBeds;
  if (motif.mode === "rail" && !rest) t.rail = .35;
  if (motif.mode === "gate" && !rest) t.gates = 1;
  if (motif.mode === "rugs" || motif.mode === "twins_rugs" || motif.mode === "finale") t.rugs = finale ? 2 : 1;
  if (motif.mode === "finale") {
    if (finale) {
      t.beds = 6; t.sizes = [1, 1, 2, 2, 3, 3, 4]; t.family = 1;
      t.cells = [10, 13]; t.finale = true;
    }
  }
  return t;
}

function acceptable(ch, slot, c) {
  if (!c) return false;
  const { lv, r, plain } = c;
  if (!r || !plain || plain.dead || !r.path?.length) return false;
  if (r.d !== r.path.length || r.d > 62 || (slot === 1 && r.d > 22)) return false;
  if ([4, 8, 12, 16, 20, 24].includes(slot) && (r.d < 14 || r.d > 25 || lv.beds.length > 5)) return false;
  if (lv.beds.length > 7 || (ch === 80 || ch === 88) && slot === 25 && !lv.beds.some(b => b.need === 6)) return false;
  const q = measure((ch - 1) * 25 + slot, { ...lv, best: r.d }, r.path);
  if (q.dead || q.unsafe || q.moves < 2 || q.choice < 2) return false;
  return true;
}

function build(ch) {
  if (!motifs[ch]) throw Error(`V48 chapter must be 73–88: ${ch}`);
  const levels = [], solutions = [];
  for (let slot = 1; slot <= 25; slot++) {
    if (process.argv.includes("--resume")) {
      const existingFile = path.join(__dirname, `chapter-${ch}.json`);
      if (fs.existsSync(existingFile)) {
        const existing = JSON.parse(fs.readFileSync(existingFile, "utf8"));
        if (existing.levels?.length === 25 && existing.solutions?.length === 25) return existing;
      }
    }
    const t = tier(ch, slot), target = (ch * 1000003 + slot * 7919) >>> 0;
    if (levels.length && !(slot === 25 && (ch === 80 || ch === 88)))
      t.dMax = Math.min(t.dMax, levels.at(-1).best + 28);
    let found;
    for (let attempt = 0; attempt < 20000 && !found; attempt++) {
      setSeed(target + attempt * 104729);
      const c = candidate(t);
      if (acceptable(ch, slot, c)) found = c;
    }
    if (!found) throw Error(`chapter ${ch} slot ${slot}: no candidate in 20,000 attempts`);
    const pathMoves = tidy(found.lv, found.r.path);
    const best = found.r.d, level = { ...found.lv, best, time: timeFor(best, switchesOf(pathMoves), ch, slot) };
    levels.push(level); solutions.push(pathMoves);
    process.stderr.write(`ch${ch} ${slot}/25 ${best} slides, ${level.beds.length} beds\n`);
  }
  return { levels, solutions };
}

if (require.main === module) {
  const from = Number(process.argv[2]), to = Number(process.argv[3] || from);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 73 || to > 88 || from > to) throw Error("usage: node tools/new-levels.js <73–88> [to]");
  for (let ch = from; ch <= to; ch++) {
    const result = build(ch), file = path.join(__dirname, `chapter-${ch}.json`), temp = `${file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(result)); fs.renameSync(temp, file);
    process.stderr.write(`saved tools/chapter-${ch}.json\n`);
  }
}
module.exports = { motifs, tier, build };
