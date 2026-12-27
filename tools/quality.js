// node tools/quality.js [--list]   Compare old and current boards in play order.
"use strict";
const { compile, plainPlayer, solveFast, prepare, startState, occupancy, slide,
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
  const C = compile(l), plain = plainPlayer(C);
  return { n, ...route(l, path), ...openings(C), dead: !plain || plain.dead, asides: plain?.asides, ...layout(l) };
}
function audit(levels, solutions, before) {
  const rows = [];
  // The first comparison window reaches into the protected part of chapter 50.
  for (let n = 1238; n <= 1800; n++) {
    const [l, path] = before && retired[n] || [levels[n - 1], solutions[n - 1]];
    const q = measure(n, l, path);
    const flags = {
      rev: q.reversals >= 4, run: q.longest >= 12, end: q.tail >= 10, long: q.best > 65 && n % 25 !== 0,
      lose: q.dead, forced: q.moves < 2, drag: q.unsafe > 0, copy: rows.slice(-8).some(p => similar(q, p)),
    };
    const last = rows.at(-1);
    rows.push({ ...q, ...flags, weak: Object.values(flags).some(Boolean),
      triple: q.mix === last?.mix && q.mix === rows.at(-2)?.mix,
      noRest: last?.best >= 56 && q.best > .8 * last.best, hardPair: last?.best >= 56 && q.best >= 56,
      early: q.first <= 8, pair: q.combo >= 2, picture: !!l.picture, refit: !!l.refit });
  }
  return rows.slice(8);
}
function report(rows) {
  const keys = ["refit", "weak", "rev", "run", "end", "long", "lose", "forced", "drag", "copy",
    "triple", "noRest", "hardPair", "early", "pair", "picture", "mirror"];
  console.log(["ch", "count", "mean", "max", ...keys].join("\t"));
  function print(ch, ls) {
    console.log([ch, ls.length, (ls.reduce((a, b) => a + b.best, 0) / ls.length).toFixed(1), Math.max(...ls.map(q => q.best)),
      ...keys.map(k => ls.filter(q => q[k]).length)].join("\t"));
  }
  for (let ch = 50; ch <= 72; ch++) print(ch, rows.filter(q => Math.ceil(q.n / 25) === ch));
  print("All", rows);
  if (process.argv.includes("--list")) for (const q of rows) if (q.weak || named.has(q.n))
    console.log(q.n, q.best, ...keys.filter(k => q[k]));
}

// Even a swap to break up a run must improve the individual puzzle.
function improved(a, b) {
  return (a.dead && !b.dead) || b.unsafe < a.unsafe || b.choice > a.choice || b.combo > a.combo ||
    b.best < a.best || b.first < a.first || b.longest < a.longest || b.tail < a.tail ||
    b.reversals < a.reversals || b.visits < a.visits;
}

module.exports = { measure, audit };
if (require.main === module) {
  global.window = {};
  require("../levels-data");
  const levels = window.LEVELS, solutions = require("./solutions");
  const old = audit(levels, solutions, true), now = audit(levels, solutions, false);
  console.log("Before"); report(old);
  console.log("After"); report(now);
  for (const [i, q] of now.entries()) {
    if (q.weak || q.triple || q.noRest || ((old[i].weak || named.has(q.n)) && !q.refit) ||
        (q.refit && (!improved(old[i], q) || !q.pair || !q.early || q.choice < 2)) ||
        ((q.n < 1501 || q.n > 1505) && !q.asides))
      throw Error("Check level " + q.n);
  }
  if (now.filter(q => q.early).length < .85 * now.length) throw Error("Too few early tucks");
}
