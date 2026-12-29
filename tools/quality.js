// node tools/quality.js [--list]   Compare old and current boards in play order.
"use strict";
const { compile, plainPlayer, solveFast, extraTurns, prepare, startState, occupancy, slide,
  fillOcc, moveMask, ballsAfter, STUCK_CAP } = require("./levels");
const retired = require("./retired-levels.json");
const named = new Set([1249, 1278, 1350, 1351, 1375, 1397, 1439, 1442, 1445, 1456,
  1471, 1472, 1473, 1474, 1475, 1524, 1625, 1763, 1771, 1781]);

// Ignore colour, blanket and lock changes. Compare occupied cells by kind
// under all eight symmetries. A moved domino and cat change up to 6/48.
function layout(l) {
  let grid = l.map.map(row => [...row].map(c => "kgobwpm".includes(c) ? "C" : "."));
  for (const b of l.beds) for (const [r, c] of b.cells) grid[b.r + r][b.c + c] = "B";
  const views = [];
  for (let j = 0; j < 4; j++) {
    for (const rows of [grid, grid.slice().reverse()]) views.push(rows.map(r => r.join("")).join("/"));
    grid = grid[0].map((_, i) => grid.map(r => r[i]).reverse());
  }
  const m = l.map.join("");
  const mix = [l.rows, l.cols, l.beds.length, l.beds.filter(b => b.under).length,
    /[A-Z]/.test(m), /[<>v^]/.test(m), m.includes("y"), m.includes("c")].join();
  const beds = views.map(v => v.replaceAll("C", "."));
  return { views, mix, size: l.rows * l.cols, mirror: beds.slice(1).includes(beds[0]) };
}
function similar(a, b) {
  if (a.size !== b.size) return false;
  const v = a.views[0];
  return b.views.some(w => {
    if (w.length !== v.length) return false;
    let d = 0;
    for (let i = 0; i < v.length; i++) if (v[i] !== w[i] && ++d > a.size / 8) return false;
    return true;
  });
}

// Check every prefix of a straight opening drag, including after a tuck.
// With no irreversible tiles or bunks, a bed can always retrace its path.
function openings(C) {
  const occ = new Int8Array(C.N), ids = new Set();
  let moves = 0, unsafe = 0;
  for (let i = 0; i < C.nb; i++) if (C.lock[i] < 0) for (let d = 0; d < 4; d++) {
    const pos = C.start.slice();
    let mask = C.full, balls = C.ball0;
    for (let j = 0; ; j++) {
      const p = pos[i], np = C.next[i][4 * p + d];
      if (np < 0) break;
      fillOcc(C, occ, pos, 0, mask, balls);
      const nm = moveMask(C, occ, mask, i, p, np);
      if (nm < 0) break;
      if (!j) { moves++; ids.add(i); }
      if (!C.risky) break;
      const gone = !(C.own[i] & nm);
      pos[i] = gone ? -1 : np;
      if (gone && C.lower[i] !== undefined) pos[C.lower[i]] = np;
      balls = C.nBalls ? ballsAfter() : 0;
      mask = nm;
      if (solveFast(C, 250, STUCK_CAP, { pos, mask, balls }, 3).d < 0) { unsafe++; break; }
      if (gone) break;
    }
  }
  return { moves, choice: ids.size, unsafe };
}

// Turns remember the last direction of each bed even across handovers.
// Count consecutive tucks, including several cats under one leading edge.
// The actual combo also depends on how fast the player moves.
function route(l, path) {
  const P = prepare(l), occ = new Int8Array(P.N);
  let s = startState(l), last = -1, run = 0, longest = 0, first = 0, combo = 0, chain = 0;
  const prev = [], turns = s.pos.map(() => 0), returns = s.pos.map(() => 0);
  const seen = s.pos.map(p => new Set([p]));
  for (const [j, [b, r, c]] of path.entries()) {
    const dir = r * 2 + c, np = s.pos[b] + r * l.cols + c;
    if (prev[b] === -dir) turns[b]++;
    prev[b] = dir;
    if (seen[b].has(np)) returns[b]++;
    seen[b].add(np);
    run = b === last ? run + 1 : 1;
    longest = Math.max(longest, run);
    last = b;
    occupancy(P, s, occ);
    const next = slide(P, s, occ, b, r, c);
    if (!next) throw Error("Illegal slide " + (j + 1));
    const got = s.need[b] - next.need[b];
    if (got && !first) first = j + 1;
    chain = got ? chain + got : 0;
    combo = Math.max(combo, chain);
    s = next;
  }
  if (s.pos.some(p => p >= 0)) throw Error("Incomplete route");
  return { best: path.length, first, combo, longest, tail: run, reversals: Math.max(...turns), visits: Math.max(...returns) };
}

function measure(n, l, path) {
  if (l.best !== path.length) throw Error("Stale step count at level " + n);
  const C = compile(l), plain = plainPlayer(C);
  return { n, ...route(l, path), ...openings(C), dead: !plain || plain.dead, asides: plain?.asides, ...layout(l) };
}
function audit(levels, solutions, before) {
  const rows = [];
  // Compare uncoloured silhouettes against the whole book, including
  // earlier chapters. The pace boundary is the player's current board.
  const seen = levels.slice(0, 1225).map(layout);
  for (let n = 1226; n <= 1800; n++) {
    const [l, path] = before && retired[n] || [levels[n - 1], solutions[n - 1]];
    const q = measure(n, l, path);
    const flags = {
      rev: q.reversals >= 4, backtrack: q.visits >= 9, run: q.longest >= 12, end: q.tail >= 10,
      long: q.best > 65 && n % 25 !== 0, lose: q.dead, drag: q.unsafe > 0,
      // The first bunk demonstration has only one starting bed.
      forced: q.moves < 2 || (n !== 1501 && q.choice < 2), copy: seen.some(p => similar(q, p)),
    };
    seen.push(q);
    const last = rows.at(-1);
    const unlocked = l.beds.every(b => b.lock === undefined), single = !l.beds.some(b => b.under);
    // Count only real ordering puzzles. Even if you ignore distance, at
    // least two extra handovers must be inevitable. No hidden or gated cats.
    const spatial = unlocked && single && !l.gates && !l.blankets && !/[c^v<>y]/.test(l.map.join("")) &&
      q.asides >= 3 && extraTurns(compile(l), 300000, 2).extra >= 2;
    rows.push({ ...q, ...flags, weak: Object.values(flags).some(Boolean), unlocked, single, spatial,
      triple: q.mix === last?.mix && q.mix === rows.at(-2)?.mix,
      noRest: last?.best >= 56 && q.best > .8 * last.best, hardPair: last?.best > 50 && q.best > 50,
      middle: q.best >= 20 && q.best <= 45, peak: q.best > 50, short: q.best <= 30,
      early: q.first <= 8, pair: q.combo >= 2, picture: !!l.picture, refit: !!l.refit });
  }
  return rows;
}

function checkWaves(rows) {
  const count = (ls, key) => ls.filter(q => q[key]).length;
  const wave = rows.slice(0, 35);
  if (count(wave, "middle") <= wave.length / 2) throw Error("Too few 20–45 step levels in 1226–1260");
  for (const [i, q] of wave.entries()) {
    if (count(wave.slice(i, i + 5), "peak") > 1) throw Error("Two peaks within five levels at " + q.n);
    if (q.peak && !rows[i + 1].short) throw Error("Missing breather after " + q.n);
  }
  for (let ch = 50; ch <= 72; ch++) {
    const ls = rows.filter(q => Math.ceil(q.n / 25) === ch);
    const fail = why => { throw Error("Chapter " + ch + ": " + why); };
    if (ls.length !== 25 || count(ls, "middle") < 13 || count(ls, "short") < 4 ||
        count(ls, "peak") > 5 || ls.some(q => q.hardPair || q.noRest)) fail("length wave");
    const bad = ls.find(q => q.weak || q.triple);
    if (bad) fail("check level " + bad.n + " (see --list)");
    if (count(ls, "early") < .85 * ls.length) fail("too few early tucks");
    // Check the tail of chapter 51 on its own. Lesson boards cannot fill
    // a quota, nor can four copies of the same mechanical setup.
    const late = ls.filter(q => q.n >= 1261);
    if (!late.length) continue;
    if (count(late, "unlocked") < 4 || count(late, "single") < 3) fail("too many locks or bunks");
    const space = late.filter(q => q.spatial);
    if (space.length < 4 || new Set(space.map(q => q.mix)).size < 3) fail("vary the spatial puzzles");
  }
}

function report(rows) {
  const keys = ["refit", "weak", "rev", "backtrack", "run", "end", "long", "lose", "forced", "drag", "copy",
    "triple", "noRest", "hardPair", "short", "middle", "peak", "unlocked", "single", "spatial", "early", "pair", "picture", "mirror"];
  console.log(["ch", "count", "mean", "max", ...keys].join("\t"));
  function print(ch, ls) {
    console.log([ch, ls.length, (ls.reduce((a, b) => a + b.best, 0) / ls.length).toFixed(1), Math.max(...ls.map(q => q.best)),
      ...keys.map(k => ls.filter(q => q[k]).length)].join("\t"));
  }
  for (let ch = 50; ch <= 72; ch++) print(ch, rows.filter(q => Math.ceil(q.n / 25) === ch));
  print("All", rows);
  if (process.argv.includes("--list")) for (const q of rows) if (q.weak || q.triple || named.has(q.n))
    console.log(q.n, q.best, ...keys.filter(k => q[k]));
}

// Even a swap to break up a run must improve the individual puzzle.
function improved(a, b) {
  return (a.dead && !b.dead) || b.unsafe < a.unsafe || b.choice > a.choice || b.combo > a.combo ||
    b.best < a.best || b.first < a.first || b.longest < a.longest || b.tail < a.tail ||
    b.reversals < a.reversals || b.visits < a.visits;
}

function auditV48(levels, solutions, from = 73, to = 88) {
  const retiredPairs = Object.values(retired).map(([lv, path]) => [lv, path]);
  const seen = levels.slice(0, 1800).map(layout);
  for (const [lv] of retiredPairs) seen.push(layout(lv));
  const rows = [];
  for (let ch = from; ch <= to; ch++) for (let slot = 1; slot <= 25; slot++) {
    const n = (ch - 1) * 25 + slot, lv = levels[n - 1], path = solutions[n - 1];
    if (!lv || !path) throw Error(`missing level ${n}`);
    const q = measure(n, lv, path);
    q.chapter = ch; q.slot = slot; q.beds = lv.beds.length; q.best = path.length;
    q.copy = seen.some(p => similar(q, p));
    q.mirror = q.mirror;
    if (q.copy) throw Error(`level ${n} is a mirror, rotation, or near-copy of a published or retired board`);
    if (q.dead || q.unsafe || q.moves < 2 || q.choice < 2)
      throw Error(`level ${n} has a weak opening or route`);
    seen.push(q); rows.push(q);
  }
  let longestHard = 0;
  for (let ch = from; ch <= to; ch++) {
    const ls = rows.filter(q => q.chapter === ch), lengths = ls.map(q => q.best);
    const avg = lengths.reduce((a, b) => a + b, 0) / 25;
    const rests = ls.filter(q => q.slot % 4 === 0 && q.slot < 25 && q.best >= 14 && q.best <= 28);
    if (avg < 34 || avg > 42 || lengths[0] > 22 || Math.max(...lengths) > 62 || rests.length < 6)
      throw Error(`chapter ${ch} misses a V48 pacing target`);
    if (ls.filter(q => q.beds <= 5).length < 5) throw Error(`chapter ${ch} has fewer than five small bed mixes`);
    if (ls.filter(q => q.first <= 8).length < 22) throw Error(`chapter ${ch} has fewer than 22 early tucks`);
    let run = 0;
    for (let i = 0; i < ls.length; i++) {
      run = ls[i].best > 45 ? run + 1 : 0; longestHard = Math.max(longestHard, run);
      if (run > 3) throw Error(`chapter ${ch} has four levels above 45 in a row`);
      if (i && ls[i].best - ls[i - 1].best > 28 && !(i === 24 && (ch === 80 || ch === 88)))
        throw Error(`chapter ${ch} level ${i + 1} rises more than 28 slides`);
    }
    const breathers = ls.filter(q => [4, 8, 12, 16, 20, 24].includes(q.slot));
    if (breathers.length !== 6 || breathers.some(q => q.best < 14 || q.best > 28 || q.beds > 5))
      throw Error(`chapter ${ch} has an invalid breather slot`);
    for (const q of breathers) {
      const prev = ls[q.slot - 2]?.best, next = ls[q.slot]?.best;
      if (prev === undefined || next === undefined || q.best > .75 * Math.min(prev, next))
        throw Error(`chapter ${ch} breather at slot ${q.slot} is not 25% shorter than both neighbours`);
    }
    console.log(`V48 ch ${ch}: mean ${avg.toFixed(1)}, min–max ${Math.min(...lengths)}–${Math.max(...lengths)}, breathers ${breathers.length}, <=5 beds ${ls.filter(q => q.beds <= 5).length}`);
  }
  return { rows, longestHard };
}

module.exports = { measure, audit, auditV48, checkWaves };
if (require.main === module) {
  global.window = {};
  require("../levels-data");
  const levels = window.LEVELS, solutions = require("./solutions");
  const old = audit(levels, solutions, true), now = audit(levels, solutions, false);
  console.log("Before refits (same order)"); report(old);
  console.log("After"); report(now);
  checkWaves(now);
  for (const [i, q] of now.entries()) {
    if (((old[i].weak || named.has(q.n)) && !q.refit) ||
        (q.refit && (!improved(old[i], q) || !q.pair || !q.early || q.choice < 2)) ||
        ((q.n < 1501 || q.n > 1505) && !q.asides))
      throw Error("Check level " + q.n);
  }
  if (now.filter(q => q.early).length < .85 * now.length) throw Error("Too few early tucks");
  const rangeArg = process.argv.find(a => /^--chapters=\d+-\d+$/.test(a));
  if (levels.length >= 2200) {
    const [from, to] = rangeArg ? rangeArg.slice(11).split("-").map(Number) : [73, 88];
    const out = auditV48(levels, solutions, Math.max(73, from), Math.min(88, to));
    console.log(`V48 longest run above 45: ${out.longestHard}`);
  }
}
