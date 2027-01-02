// One-command test:  node tools/check.js [--v46 path/to/shipped/game]
// Replays every level's stored solution with the rule engine and checks the rules of the collection.
"use strict";
const fs = require("fs");
const path = require("path");
const { originalSlots, breaksFor, chapterRange } = require("./rhythm.js");
const { bedLayers, packBalls, prepare, startState, occupancy, slide, DIRS, chaptersOnDisk, RUGS, compile, trapsOf, STUCK_CAP, solve, solveFast,
  keptBreathers, safeEverywhere, plainPlayer, timeFor, switchesOf } = require("./levels.js");
global.window = {};
require(path.join(__dirname, "..", "levels-data.js"));
const levels = window.LEVELS, solutions = require("./solutions.json");
const requestedRange = chapterRange();
// However many chapter files there are (chapter-1.json, chapter-2.json, ... without a gap),
// the game must hold exactly 25 levels for each of them.
const CHAPTERS = chaptersOnDisk(), PER_CHAPTER = 25, TOTAL = CHAPTERS * PER_CHAPTER;
const FIRST_CREAKY = 21;                                                 // creaky boards ("c") start in this chapter
const FIRST_ONEWAY = 29;                                                 // one-way tiles ("^v<>") start in this chapter
const FIRST_YARN = 37;                                                   // yarn balls ("y") start in this chapter
const FIRST_FAMILY = 33;                                                 // family beds (6 cells) start in this chapter
const FIRST_RUG = 1101;
let maxStates = 0, requiredYarn = 0, rugBoards = 0, openings = 0, unverified = 0;
let checkedLevels = 0;
const ARROWS = "^v<>";
let bad = 0;
const fail = (i, why) => { bad++; console.log(`level ${i + 1}: ${why}`); };
const problem = why => { bad++; console.log(why); };

/* ---------- the collection as a whole ---------- */
if (!CHAPTERS) problem("there are no chapter files in tools/");
if (levels.length !== TOTAL) problem(`there are ${levels.length} levels, there should be ${TOTAL} (${CHAPTERS} chapters of ${PER_CHAPTER})`);
if (solutions.length !== levels.length) problem(`there are ${solutions.length} stored solutions for ${levels.length} levels`);
// Hard pin the pre-V48 prefix to the actual HEAD release bytes as well as its
// published digest. The direct Git comparison catches accidental serialization
// or ordering changes; the digest makes the expected release explicit.
if (levels.length >= 1800) {
  const cp = require("node:child_process"), vm = require("node:vm"), crypto = require("node:crypto");
  const readHead = name => cp.execFileSync("git", ["show", "HEAD:" + name], {encoding:"utf8", maxBuffer:8*1024*1024});
  const headSource = readHead("levels-data.js");
  const headWindow = {};
  const headLevels = vm.runInNewContext(headSource + "\nwindow.LEVELS", { window: headWindow });
  const headPaths = readHead("tools/solutions.json"), headSolutions = JSON.parse(headPaths);
  const currentPrefix = JSON.stringify([levels.slice(0, 1800), solutions.slice(0, 1800)]);
  const headPrefix = JSON.stringify([headLevels.slice(0,1800), headSolutions.slice(0,1800)]);
  if (headLevels.length < 1800 || headSolutions.length < 1800 || currentPrefix !== headPrefix)
    problem("levels 1–1800 differ from git show HEAD");
  // Compare literal serialized bytes too, even when HEAD already includes V48.
  const rawBoards = headSource.split("\n").slice(0, 4 + 1800).join("\n").replace(/,$/, "");
  const rawPaths = headPaths.slice(0, JSON.stringify(headSolutions.slice(0, 1800)).length - 1);
  if (!fs.readFileSync(path.resolve(__dirname, "../levels-data.js"), "utf8").startsWith(rawBoards) ||
      !fs.readFileSync(path.resolve(__dirname, "solutions.json"), "utf8").startsWith(rawPaths))
    problem("serialized prefix differs from HEAD");
  if (crypto.createHash("sha256").update(headPrefix).digest("hex") !== "57dd675ecd0ce5762ed869a89a0df6bd461cd136939696cc4fe75ebd453c2296")
    problem("the pinned HEAD prefix hash changed");
}
// every chapter file must hold exactly 25 levels, and the game file must be those chapters in order
let at = 0;
const originalLevels = [], originalSolutions = [], source = [];
for (let n = 1; n <= CHAPTERS; n++) {
  const file = path.join(__dirname, `chapter-${n}.json`);
  if (!fs.existsSync(file)) { problem(`chapter ${n}: the file tools/chapter-${n}.json is missing`); at += PER_CHAPTER; continue; }
  const ch = JSON.parse(fs.readFileSync(file, "utf8"));
  if (ch.levels.length !== PER_CHAPTER) problem(`chapter ${n} has ${ch.levels.length} levels, it should have ${PER_CHAPTER}`);
  // Undo only the published permutations for the existing release checks.
  source.push(...originalSlots(n).map(slot => at + slot - 1));
  ch.levels.forEach((lv, j) => {
    const original = source[at + j];
    originalLevels[original] = lv;
    originalSolutions[original] = ch.solutions[j];
    if (JSON.stringify(ch.solutions[j]) !== JSON.stringify(solutions[at + j])) problem(`chapter ${n}, level ${j + 1} has a stale merged solution`);
    if (JSON.stringify(lv) !== JSON.stringify(levels[at + j])) problem(`chapter ${n}, level ${j + 1} is not the same as level ${at + j + 1} in levels-data.js (run merge again)`);
  });
  at += ch.levels.length;
}
// a chapter file after a gap would be left out of the game without anyone noticing
for (const name of fs.readdirSync(__dirname)) {
  const m = /^chapter-(\d+)\.json$/.exec(name);
  if (m && Number(m[1]) > CHAPTERS) problem(`${name} is there, but chapter ${CHAPTERS + 1} is missing, so it is not in the game`);
}
if (CHAPTERS >= FIRST_CREAKY) {
  const intro = levels[(FIRST_CREAKY - 1) * PER_CHAPTER];
  if (intro && (intro.hint !== "h_creaky" || !intro.map.join("").includes("c"))) problem(`the first level of chapter ${FIRST_CREAKY} must teach creaky boards (hint "h_creaky" and a creaky board on the map)`);
}
if (CHAPTERS >= FIRST_ONEWAY) {
  const intro = levels[(FIRST_ONEWAY - 1) * PER_CHAPTER];
  if (intro && (intro.hint !== "h_oneway" || !/[\^v<>]/.test(intro.map.join("")))) problem(`the first level of chapter ${FIRST_ONEWAY} must teach one-way tiles (hint "h_oneway" and an arrow on the map)`);
}
if (CHAPTERS >= FIRST_YARN) {
  const intro = levels[(FIRST_YARN - 1) * PER_CHAPTER];
  if (intro && (intro.hint !== "h_yarn" || !intro.map.join("").includes("y"))) problem(`the first level of chapter ${FIRST_YARN} must teach yarn balls (hint "h_yarn" and a ball on the map)`);
}
// Exercise the game's actual version check against the original release.
const play = fs.readFileSync(path.join(__dirname, "..", "js/play.js"), "utf8");
const coreSource = fs.readFileSync(path.join(__dirname, "..", "js/core.js"), "utf8");
const BOARDS49 = require("node:vm").runInNewContext(coreSource.match(/const BOARDS49 = \{[\s\S]*?\n};/)[0] + "\nBOARDS49");
const shipped49 = require("node:child_process").execFileSync("git", ["show","e861a1f:levels-data.js"], {encoding:"utf8",maxBuffer:8e6});
const previous = require("node:vm").runInNewContext(shipped49 + "\nwindow.LEVELS", {window:{}});
const changed = previous.flatMap((l,i) => JSON.stringify(l) !== JSON.stringify(levels[i]) ? [i+1] : []);
if (changed.length > 50 || Object.keys(BOARDS49).join() !== changed.join() ||
    changed.some(n => n <= 1800 || JSON.stringify(BOARDS49[n]) !== JSON.stringify(previous[n-1])))
  problem("incorrect version 49 Continue archive or too many edited boards");
const spotVersion = require("node:vm").runInNewContext(play + "\nspotVersion", { window, BOARDS49, S: {}, document: { addEventListener() {} } });
const versionOne = [707, 742, 787, 799, 816, 866, 873, 896, 935, 949, 957, 968, 971, 975, 999];
// Keep both the lesson and its practice boards, including the trap bridges.
const lessons = [[501, 508], [701, 708], [901, 908], [1101, 1105], [1501, 1509]];
const introductions = [
  lv => lv.beds.some(b => b.axis), lv => lv.beds.some(b => b.lock !== undefined),
  lv => lv.blankets?.length, lv => lv.gates?.length, lv => lv.beds.some(b => b.need === 6),
  lv => lv.picture === "heart", lv => lv.picture === "moon", lv => lv.beds.some(b => b.under?.axis),
  lv => lv.beds.some(b => b.lock >= lv.beds.length), lv => lv.beds.filter(b => b.under).length > 1,
];
for (const uses of introductions) {
  const first = originalLevels.findIndex(uses);
  if (first >= 0 && (levels.findIndex(uses) !== first || source[first] !== first)) fail(first, "moved a first use");
}

// Check the whole run, including transitions across chapter boundaries.
const isRest = i => i >= 175 && (i >= 1800
  ? breaksFor(Math.floor(i / 25)+1).includes(i % 25 + 1)
  : [4, 9, 14, 19].includes(source[i] % PER_CHAPTER));
let jumps = 0, peak = 0, long = 0;
levels.forEach((lv, i) => {
  const chapter = Math.floor(i / PER_CHAPTER) + 1;
  if (!requestedRange || chapter >= requestedRange[0] && chapter <= requestedRange[1]) checkedLevels++;
  const delta = i ? lv.best - levels[i - 1].best : 0;
  peak = Math.max(peak, delta);
  if (delta >= 30) jumps++;
  if (delta > 40) fail(i, "jump over 40 steps");
  long = lv.best >= 65 ? long + 1 : 0;
  if (long >= 3) fail(i, "three long boards in a row");
  if (isRest(i - 1) && lv.best >= 65) fail(i, "long board after a breather");
  const moved = source[i] !== i, n = i + 1;
  if (moved && Math.floor(i / 25) * 25 + window.V46_SLOTS.charCodeAt([...window.REORDERED_LEVELS].indexOf(source[i] + 1)) - 97 !== i)
    fail(i, "incorrect v46 Continue destination");
  if (spotVersion(i) !== (changed.includes(n) ? 4 : n >= 1801 ? 3 : moved ? 2 : Number(versionOne.includes(n)))) fail(i, "wrong spot revision");
  if (moved && (n <= 100 || n % PER_CHAPTER === 0 || lv.hint || lv.guide ||
      lessons.some(([start, end]) => n >= start && n <= end))) fail(i, "moved a protected level");
  const clock = timeFor(lv.best, switchesOf(solutions[i]), Math.floor(i / 25) + 1, i % 25 + 1);
  if (lv.time !== Math.max(lv.hint ? 75 : 30, clock)) fail(i, "incorrect clock");
});
if (jumps >= 15) problem(`${jumps} jumps of 30+ steps (keep below 15)`);
console.log(`Rhythm: ${jumps} jumps of 30+ steps, largest increase ${peak}`);

// Creaky boards and one-way tiles are never in every level of a chapter.
let lastBreaks = "";
for (let n = 1; n <= CHAPTERS; n++) {
  // Include joins between ranges in every inexpensive collection check.
  const ls = levels.slice((n - 1) * PER_CHAPTER, n * PER_CHAPTER);
  if (n >= 8 && ls.length === PER_CHAPTER) {
    const breaks = [];
    for (let j = 0; j < ls.length; j++) {
      const i = (n - 1) * PER_CHAPTER + j;
      if (!isRest(i)) continue;
      breaks.push(j + 1);
      if (!keptBreathers.includes(i + 1) && (!j || j === 24 || ls[j].best > 0.75 * Math.min(ls[j - 1].best, ls[j + 1].best)))
        fail(i, "breather too close to a neighbour");
    }
    if (n >= 73) {
      if (breaks.length < 6 || breaks.length > 8 || breaks.join() === lastBreaks) problem(`chapter ${n}: vary six to eight breaks`);
    } else if (breaks.length !== 4 || breaks.join() === lastBreaks) problem(`chapter ${n}: vary the four breather slots`);
    lastBreaks = breaks.join();
  }
  if (n >= 73 && n <= 100 && ls.length === PER_CHAPTER) {
    const rests = breaksFor(n).map(slot => ls[slot - 1]);
    if (rests.length < 6 || rests.some(lv => lv.best < 14 || lv.best > 28 || lv.beds.length > 5))
      problem(`chapter ${n}: needs six 14–28 slide breathers with at most five beds`);
    const avg = ls.reduce((sum, lv) => sum + lv.best, 0) / ls.length;
    if (avg < 34 || avg > 42) problem(`chapter ${n}: average best ${avg.toFixed(1)} is outside 34–42`);
    if (ls[0].best > 22 || Math.max(...ls.map(lv => lv.best)) > 58)
      problem(`chapter ${n}: opening or maximum best count is out of range`);
    for (let j = 1; j < ls.length; j++) {
      const rise = ls[j].best - ls[j - 1].best;
      if (rise > 28 && !(j === 24 && [80, 88, 96, 100].includes(n)))
        problem(`chapter ${n} level ${j + 1}: rise of ${rise} slides exceeds 28`);
    }
    let hardRun = 0;
    for (const lv of ls) {
      hardRun = lv.best > 45 ? hardRun + 1 : 0;
      if (hardRun > 3) problem(`chapter ${n}: more than three levels above 45 in a row`);
    }
    if (ls.filter(lv => lv.beds.length <= 5).length < 5) problem(`chapter ${n}: fewer than five levels with at most five beds`);
    const mix = lv => [lv.rows, lv.cols, lv.beds.map(b => b.cells.length).sort().join(""),
      lv.beds.some(b => b.axis), !!lv.gates?.length, !!lv.blankets?.length, !!lv.beds.some(b => b.under), /[A-Z]/.test(lv.map.join(""))].join("/");
    for (let j = 2; j < ls.length; j++) if (mix(ls[j]) === mix(ls[j - 1]) && mix(ls[j]) === mix(ls[j - 2]))
      problem(`chapter ${n}: three neighbouring bed and rule mixes match at level ${j + 1}`);
  }
  if (ls.length && ls.every(lv => lv.map.join("").includes("c"))) problem(`chapter ${n}: every level has creaky boards`);
  if (ls.length && ls.every(lv => /[\^v<>]/.test(lv.map.join("")))) problem(`chapter ${n}: every level has one-way tiles`);
}
// A silhouette deliberately ignores colors, bed ids, walls and special floor.
// Moving one cat or dot changes just two cells. Compare all eight symmetries,
// including quarter turns of non-square boards, against the whole collection.
function silhouettes(lv) {
  let grid = lv.map.map(row => [...row].map(c => "kgobwpm".includes(c) ? "C" : "."));
  for (const b of lv.beds) for (const [r, c] of b.cells) grid[b.r + r][b.c + c] = "B";
  const views = [];
  for (let turn = 0; turn < 4; turn++) {
    for (const rows of [grid, grid.slice().reverse()]) views.push({ rows: rows.length, cells: rows.flat().join("") });
    grid = grid[0].map((_, c) => grid.map(row => row[c]).reverse());
  }
  return views;
}
function nearCopy(a, b) {
  if (a.rows !== b.rows || a.cells.length !== b.cells.length) return false;
  let changes = 0;
  for (let i = 0; i < a.cells.length; i++) if (a.cells[i] !== b.cells[i] && ++changes > 2) return false;
  return true;
}
const replacements = new Set();
function checkBreathers() {
  const views = levels.map(silhouettes), unchanged = [];
  let run = 0, longest = 0;
  for (let chapter = 8; chapter <= 40; chapter++) {
    const signature = chapter >= 37 ? "yarn" : chapter >= 29 ? "arrows" : chapter >= 21 ? "creaky" : "";
    const mixes = new Set(), lengths = new Set();
    let featured = 0;
    for (let slot = 1; slot <= 25; slot++) {
      const n = (chapter - 1) * 25 + slot, i = n - 1, lv = levels[i];
      run = lv.best > 35 ? run + 1 : 0;
      longest = Math.max(longest, run);
      const rest = isRest(i), kept = keptBreathers.includes(n);
      if (!rest || kept) unchanged.push([source[i] + 1, lv, solutions[i]]);
      if (!rest) continue;
      const flat = lv.map.join("");
      const kinds = [lv.beds.some(b => b.axis) && "rail", lv.beds.some(b => b.lock !== undefined) && "lock",
        lv.gates?.length && "gate", lv.blankets?.length && "blanket", flat.includes("c") && "creaky",
        /[<>v^]/.test(flat) && "arrows", flat.includes("y") && "yarn"].filter(Boolean);
      if (kinds.length > 2) fail(i, "more than two breather twists");
      if (kinds.includes(signature)) featured++;
      mixes.add(kinds.join("+")); lengths.add(lv.best);
      if (lv.rows > 6 || lv.cols > 6 || lv.beds.length < 3 || lv.beds.length > 5) fail(i, "breather size");
      if (lv.best < 18 || lv.best > 32) fail(i, "breather outside 18–32 slides");
      const C = compile(lv), plain = C && plainPlayer(C);
      if (!plain || plain.dead) fail(i, "plain player cannot finish breather");
      if (!C || solveFast(C, 32).d !== lv.best) fail(i, "incorrect breather best");
      if (kept) continue; // short season introductions predate the gap and safety rules
      replacements.add(i);
      if (lv.hint || lv.guide) fail(i, "breather replaced a lesson");
      if (/[c^v<>y]/.test(flat) && !safeEverywhere(lv)) fail(i, "breather has a dead end or exceeded the search budget");
      if (flat.includes("y") && solve({ ...lv, map: lv.map.map(row => row.replaceAll("y", "#")) }).d !== -1)
        fail(i, "breather needs a real yarn push");
      levels.forEach((other, k) => {
        if (k === i || other.rows * other.cols !== lv.rows * lv.cols) return;
        if (views[k].some(s => nearCopy(views[i][0], s)))
          fail(i, `breather too similar to level ${k + 1}`);
      });
    }
    if (signature && featured !== 2) problem(`chapter ${chapter}: expected two ${signature} breathers`);
    if (mixes.size !== 4 || lengths.size < 3) problem(`chapter ${chapter}: vary the breather twists and lengths`);
  }
  // Pin the other boards and their solutions to the pre-breather release.
  unchanged.sort((a, b) => a[0] - b[0]);
  const digest = require("node:crypto").createHash("sha256").update(JSON.stringify(unchanged)).digest("hex");
  if (digest !== "82bb0b83326c2ba98088109560a84d1d4ed82e3580b84b992c8c96d94717c7d1")
    problem("a protected board or solution in chapters 8–40 changed");
  if (longest > 9) problem("more than nine consecutive levels above 35 slides");
  console.log(`Levels 176–1000: ${replacements.size} replacements, longest run above 35 slides: ${longest}`);
}
if (levels.length >= 1000) checkBreathers();
// The archived pairs are in v47 play order. Restore only these slots before
// checking BOTH original release pins. Pin the replacement routes separately.
if (levels.length >= 1800) {
  const retired = require("./retired-levels.json");
  const current = [levels.slice(0, 1800), solutions.slice(0, 1800)];
  const digest = require("node:crypto").createHash("sha256").update(JSON.stringify(current)).digest("hex");
  if (digest !== "57dd675ecd0ce5762ed869a89a0df6bd461cd136939696cc4fe75ebd453c2296")
    problem("a board or solution in the reviewed 1800 changed");
  levels.forEach((lv, i) => {
    if (!!lv.refit !== !!retired[i + 1]) fail(i, "incorrect layout revision");
  });
  for (const [n, [lv, path]] of Object.entries(retired)) {
    if (+n < 1227 || +n > 1800 || !levels[n - 1]?.refit) throw Error("unexpected retired level " + n);
    const slot = source[n - 1];
    originalLevels[slot] = lv;
    originalSolutions[slot] = path;
  }
}
if (levels.length >= 1500) {
  const first = require("node:crypto").createHash("sha256").update(JSON.stringify(originalLevels.slice(0, 1500))).digest("hex");
  if (first !== "0bf834346895d2bd5a48199fc91bff59862d06881813fb21858fa127c1b5b3ee")
    problem("a level in chapters 1–60 changed");
}
if (levels.length >= 1800) {
  const v46 = [originalLevels.slice(0, 1800), originalSolutions.slice(0, 1800)];
  const digest = require("node:crypto").createHash("sha256").update(JSON.stringify(v46)).digest("hex");
  if (digest !== "3eb6be05f70b51560e4ced5a55cb781f491fa84659d5f2c6815b668c0ac89e5a")
    problem("chapter order does not restore the original 1800 boards and solutions");

  // Match by content independently of rhythm.js. Normally use the pinned
  // catalog above. A release checkout also lets us compare directly to disk.
  let [boards, paths] = v46;
  if (process.argv[2] === "--v46") {
    const read = file => fs.readFileSync(path.resolve(process.argv[3], file), "utf8");
    boards = require("node:vm").runInNewContext(read("levels-data.js") + "\nwindow.LEVELS", { window: {} });
    paths = JSON.parse(read("tools/solutions.json"));
  }
  const byBoard = new Map(boards.map((l, i) => [JSON.stringify(l), i]));
  const retired = require("./retired-levels.json"), origins = new Set();
  const moved = [...window.REORDERED_LEVELS], slots = window.V46_SLOTS;
  if (byBoard.size !== 1800 || paths.length !== 1800 || slots.length !== moved.length)
    problem("incomplete v46 catalog or Continue table");
  levels.slice(0, 1800).forEach((l, i) => {
    const [was, route] = retired[i + 1] || [l, solutions[i]];
    const from = byBoard.get(JSON.stringify(was)), j = moved.indexOf(from + 1);
    const to = j < 0 ? from : from - from % 25 + slots.charCodeAt(j) - 97;
    const { refit, ...board } = l;
    const replaced = !byBoard.has(JSON.stringify(board));
    if (from === undefined || origins.has(from) || to !== i || (j >= 0) !== (from !== i) ||
        !!refit !== replaced || JSON.stringify(route) !== JSON.stringify(paths[from]))
      fail(i, "incorrect v46 board, replacement or route");
    origins.add(from);
  });
  if (moved.some(n => !origins.has(n - 1))) problem("extra v46 destination");

  if (levels.length >= 2200) {
    const layouts = levels.slice(0, 1800).map(silhouettes);
    for (const [lv] of Object.values(retired)) layouts.push(silhouettes(lv));
    const key = q => q.rows + ":" + q.cells;
    const prior = new Map();
    for (const views of layouts) for (const view of views) prior.set(key(view), true);
    for (let i = 1800; i < levels.length; i++) {
      const allViews = silhouettes(levels[i]), seen = new Set(allViews.map(key));
      if ([...seen].some(k => prior.has(k))) fail(i, "new board matches a published or retired board under rotation or reflection");
      for (const k of seen) prior.set(k, true);
    }
  }
}

const { variety, checkComfort, checkLoss, checkFun } = require("./quality");
let earliest = Infinity;
if (levels.length >= 2200) {
  variety(levels);
  checkComfort(levels, solutions);
  checkFun(levels, solutions);
}
const seenBoards = new Map();

// Rebuild the remaining puzzle after one legal slide. A departing bed opens
// its gates (their key color is gone) and shifts the later bed ids in locks.
function checkOpening(lv, s, i, bed, dr, dc) {
  openings++;
  if (s.pos.every(p => p < 0)) return;
  // A reveal changes the active id. Keep all the original layer ids intact.
  if (s.pos.length > lv.beds.length) {
    const C = compile(lv), balls = [];
    let mask = C.full;
    for (let k = 0; k < C.N; k++) {
      if (s.cats[k] === "y") balls.push(k);
      if (C.catAt[k] >= 0 && s.cats[k] === ".") mask &= ~(1 << C.catAt[k]);
    }
    const from = { pos: s.pos, mask, balls: packBalls(balls) };
    if (solveFast(C, 250, STUCK_CAP, from, 3).d < 0 && solve(lv, STUCK_CAP, s).d < 0)
      fail(i, `unresolved or losing bunk opening ${bed} (${dr},${dc})`);
    return;
  }
  const gone = s.pos[bed] < 0;
  const beds = lv.beds.map((b, j) => {
    if (j === bed) return { ...b, r: b.r + dr, c: b.c + dc, need: s.need[j] };
    if (!gone || b.lock === undefined || b.lock < bed) return b;
    return { ...b, lock: b.lock === bed ? undefined : b.lock - 1 };
  });
  if (gone) beds.splice(bed, 1);
  const map = lv.map.map((_, r) => s.cats.slice(r * lv.cols, (r + 1) * lv.cols));
  const next = { ...lv, map, beds };
  const C = compile(next);
  // A depth cutoff (-3) isn't proof of a loss. Retry without a depth limit.
  let d = C ? solveFast(C, 250, STUCK_CAP, null, 3).d : -3;
  if (d === -3) d = solve(next, STUCK_CAP).d;
  const move = `opening bed ${bed} (${dr},${dc})`;
  if (d === -2) {
    if (i >= 1800) fail(i, "unverified opening");
    unverified++;
    console.warn(`level ${i + 1}: ${move} unverified at ${STUCK_CAP} states`);
  } else if (d < 0) fail(i, `${move} leaves no solution`);
}

/* ---------- every level on its own ---------- */
levels.forEach((lv, i) => {
  const chapter = Math.floor(i / PER_CHAPTER) + 1;
  if (requestedRange && (chapter < requestedRange[0] || chapter > requestedRange[1])) return;
  if (lv.rows > 8 || lv.cols > 6) fail(i, `the board is ${lv.rows}x${lv.cols}, bigger than 8x6`);
  if (lv.map.length !== lv.rows || lv.map.some(row => row.length !== lv.cols)) fail(i, "the map does not match rows and cols");
  const layers = bedLayers(lv), bunk = layers.length > lv.beds.length;
  if (layers.length > 7) fail(i, "more than 7 beds");
  if (new Set(layers.map(b => b.color)).size !== layers.length) fail(i, "two beds share a color");
  if (!layers.some(b => b.color === "k")) fail(i, "the player's cat is missing");
  const flat = lv.map.join(""), rugs = [...flat].filter(ch => RUGS.includes(ch));
  if (rugs.length) {
    rugBoards++;
    if (i + 1 < FIRST_RUG) fail(i, "a rug before the lesson");
    for (const rug of rugs) if (!lv.beds.some(b => b.color === rug.toLowerCase())) fail(i, "a rug with no matching bed");
    for (const b of lv.beds) for (const [dr, dc] of b.cells) if (RUGS.includes(lv.map[b.r + dr][b.c + dc])) fail(i, "bed starts on a rug");
  }
  if (i + 1 === FIRST_RUG && (lv.hint !== "h_rug" || !lv.guide?.length)) fail(i, "missing matching rug lesson");
  if (i + 1 >= FIRST_RUG && i + 1 < FIRST_RUG + 5 && (!rugs.length || lv.rows > 5 || lv.cols > 5 ||
      /[c^v<>y]/.test(flat) || lv.gates || lv.blankets || lv.beds.some(b => b.axis || b.lock !== undefined))) fail(i, "expected a small rug-only puzzle");
  if (bunk && (i < 1500 || /[c^v<>A-Z]/.test(flat))) return fail(i, "early bunk or incompatible floor");
  if (i === 1500 && (lv.hint !== "h_bunk" || !lv.guide?.length || !lv.beds[lv.guide[0].bed]?.under))
    fail(i, "missing bunk lesson");
  if (i >= 1500 && i < 1505 && (!bunk || lv.rows > 5 || lv.cols > 5 || flat.includes("y") ||
      lv.gates || lv.blankets || layers.some(b => b.axis || b.lock !== undefined))) fail(i, "expected a small bunk-only puzzle");
  for (const [j, b] of layers.entries()) {
    if (b.under !== undefined && (!b.under || Object.keys(b.under).some(k => k !== "color" && k !== "axis")))
      fail(i, "invalid lower bunk");
    if (b.axis !== undefined && !["h", "v"].includes(b.axis)) fail(i, "bad rail");
    if (b.lock !== undefined && (!Number.isInteger(b.lock) || !layers[b.lock] || b.lock === j || b.lock === b.lower))
      fail(i, "invalid key bed");
  }
  for (const [r, c, key] of lv.gates || []) {
    const owner = layers.find(b => b.color === lv.map[r][c]);
    if (!owner || !layers.some(b => b.color === key) || key === owner.color || key === owner.under?.color) fail(i, "invalid gate");
  }
  const compiled = i >= 1225 || (i >= 1000 && /[c^v<>y]/.test(flat)) ? compile(lv) : null;
  if (i >= 1225) {
    if (!compiled || lv.best > 75 || solveFast(compiled, lv.best).d !== lv.best) fail(i, "bad best or over 75 slides");
  }
  if (i >= 1000) {
    if (lv.time < 2.3 * lv.best) fail(i, "short clock");
    if (bunk || /[c^v<>y]/.test(flat)) {
      if (!compiled) return fail(i, "cannot compile level");
      const audit = trapsOf(compiled, STUCK_CAP - 1, true, i >= 1800);
      if (!audit) fail(i, "the reachable graph can hit the game's stuck cap");
      else {
        if (i >= 1800) earliest = Math.min(earliest, checkLoss(i+1,audit));
        maxStates = Math.max(maxStates, audit.states);
        if (i >= 1500 && audit.ruin) fail(i, "risky opening");
      }
    }
    if (flat.includes("y")) {
      const blocked = { ...lv, map: lv.map.map(row => row.replaceAll("y", "#")) };
      if (solve(blocked, STUCK_CAP).d !== -1) fail(i, "could not prove yarn is required");
      requiredYarn++;
    } else if (i < 1025 || i === 1099) fail(i, "missing yarn");
    if ([1099, 1499, 1649, 1799, 1999, 2199, 2399, 2499].includes(i) && !lv.beds.some(b => b.need === 6)) fail(i, "missing golden family bed");
    if (i === 1499 && (/[c^v<>y]/.test(flat) || lv.beds.length !== 7 || !rugs.length)) fail(i, "expected a safe reunion");
  }
  const cats = {};
  for (const ch of lv.map.join("")) {
    if (!(".#cy" + RUGS + ARROWS + "kgobwpm").includes(ch)) fail(i, `the map has a "${ch}" in it, which is nothing the game knows`);
    if (!(".#cy" + RUGS + ARROWS).includes(ch)) cats[ch] = (cats[ch] || 0) + 1;
  }
  // yarn balls ("y"): on plain floor, no bed starts on one, none before the chapter that teaches them
  if (lv.map.join("").includes("y")) {
    if (i < (FIRST_YARN - 1) * PER_CHAPTER) fail(i, `a yarn ball before chapter ${FIRST_YARN}`);
    for (const b of lv.beds) for (const [dr, dc] of b.cells) if (lv.map[b.r + dr][b.c + dc] === "y") fail(i, `bed ${b.color} starts on a yarn ball`);
  }
  // family beds (6 cells): from chapter 33, only on 7x6 or 8x6 boards, at most one per level
  const family = layers.filter(b => b.cells.length === 6).length;
  if (family && (i < (FIRST_FAMILY - 1) * PER_CHAPTER || lv.rows < 7 || family > 1)) fail(i, "a family bed where none may be (only from chapter 33, on 7x6 or 8x6, one per level)");
  if (lv.beds.some(b => b.cells.length === 5 || b.cells.length > 6)) fail(i, "a bed of a size the game does not have");
  // one-way tiles ("^v<>"): empty floor, no bed starts on one, and none before the chapter that teaches them
  if (/[\^v<>]/.test(lv.map.join(""))) {
    if (i < (FIRST_ONEWAY - 1) * PER_CHAPTER) fail(i, `a one-way tile before chapter ${FIRST_ONEWAY}`);
    for (const b of lv.beds) for (const [dr, dc] of b.cells) if (ARROWS.includes(lv.map[b.r + dr][b.c + dc])) fail(i, `bed ${b.color} starts on a one-way tile`);
  }
  // creaky boards ("c"): empty floor, no bed starts on one, and none before the chapter that teaches them
  if (lv.map.join("").includes("c")) {
    if (i < (FIRST_CREAKY - 1) * PER_CHAPTER) fail(i, `a creaky board before chapter ${FIRST_CREAKY}`);
    for (const b of lv.beds) for (const [dr, dc] of b.cells) if (lv.map[b.r + dr][b.c + dc] === "c") fail(i, `bed ${b.color} starts on a creaky board`);
  }
  for (const b of layers) {
    // a bed holds exactly one cat per cell: a 3-square bed takes 3 cats
    if (b.need !== b.cells.length) fail(i, `bed ${b.color} has ${b.cells.length} cells but needs ${b.need} cats`);
    if (cats[b.color] !== b.need) fail(i, `bed ${b.color} needs ${b.need} cats but the board has ${cats[b.color] || 0}`);
  }
  for (const color of Object.keys(cats)) if (!layers.some(b => b.color === color)) fail(i, `cat ${color} has no bed`);
  if (!(lv.time >= 30)) fail(i, `the timer is ${lv.time} seconds, under 30`);
  if (lv.hint && !(lv.time >= 75)) fail(i, `a level with a hint needs at least 75 seconds, this one has ${lv.time}`);
  if (lv.hint && !lv.guide) fail(i, "a level with a hint needs a guide");
  if (lv.best !== solutions[i].length) fail(i, `"best" is ${lv.best} but the stored solution has ${solutions[i].length} slides`);
  const id = JSON.stringify([lv.map, lv.beds]);
  if (seenBoards.has(id)) fail(i, `same board as level ${seenBoards.get(id) + 1}`);
  seenBoards.set(id, i);

  // Check every legal opening, including slides that tuck in a cat.
  const P = prepare(lv), occ = new Int8Array(P.N);
  let s = startState(lv);
  occupancy(P, s, occ);
  const openingBeds = new Set();
  for (let b = 0; b < lv.beds.length; b++) for (const [dr, dc] of DIRS) {
    const next = slide(P, s, occ, b, dr, dc);
    if (!next) continue;
    openingBeds.add(b);
    checkOpening(lv, next, i, b, dr, dc);
  }
  if ([1099, 1499, 1649, 1799, 1999, 2199, 2399, 2499].includes(i) && openingBeds.size < 2) fail(i, "golden finale needs a choice of opening beds");

  // Replay the stored solution, one slide at a time.
  const crossed = new Set(), special = new Set();
  for (const [step, [bed, dr, dc]] of solutions[i].entries()) {
    occupancy(P, s, occ);
    for (const [sr, sc] of P.shapes[bed]) {
      const k = s.pos[bed] + (sr + dr) * P.cols + sc + dc;
      if (P.rugs[k]) crossed.add(k);
      if (/[c^v<>y]/.test(flat[k])) special.add(k);
    }
    if (i + 1 === FIRST_RUG && step === 0 && !crossed.size) fail(i, "guide should start on the rug");
    s = slide(P, s, occ, bed, dr, dc);
    if (!s) return fail(i, "stored solution makes an illegal move");
  }
  if (crossed.size !== rugs.length) fail(i, "solution misses a rug");
  if ((replacements.has(i) || i >= 1800) && special.size !== (flat.match(/[c^v<>y]/g) || []).length) fail(i, "solution misses a floor rule");
  if (!s.pos.every(p => p < 0)) fail(i, "stored solution does not finish the level");
});
const has = re => levels.filter(lv => re.test(lv.map.join(""))).length;
const families = levels.filter(lv => lv.beds.some(b => b.cells.length === 6)).length;
if (levels.length >= 2200 && (!requestedRange || requestedRange[1]>=73))
  console.log("Earliest loss in range:", earliest, "No losing returns through slide six.");
console.log(`${openings} legal openings, ${unverified} unverified at the ${STUCK_CAP}-state cap`);
if (maxStates) console.log(`Checked range: ${requiredYarn} compulsory yarn levels, ${rugBoards} rug levels, largest risky board graph ${maxStates}/${STUCK_CAP} states`);
console.log(bad ? `${bad} problems` : requestedRange
  ? `all ${checkedLevels} levels in chapters ${requestedRange[0]}–${requestedRange[1]} pass (${levels.length} total levels, HEAD prefix pinned)`
  : `all ${levels.length} levels pass (${CHAPTERS} chapters of ${PER_CHAPTER}, every bed needs one cat per cell, ${has(/c/)} levels have creaky boards, ${has(/[\^v<>]/)} one-way tiles, ${has(/y/)} yarn balls, ${families} a family bed)`);
process.exit(bad ? 1 : 0);
