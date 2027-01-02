// node tools/quality.js [--list]   Compare old and current boards in play order.
"use strict";
const { compile, plainPlayer, solveFast, difficulty, extraTurns, prepare, startState, occupancy, slide,
  fillOcc, moveMask, ballsAfter, STUCK_CAP, trapsOf, bedLayers } = require("./levels");
const { score, breaksFor, chapterRange } = require("./rhythm");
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
  let prior = 0, wait = 0;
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
    if (got) { wait = Math.max(wait, j + 1 - prior); prior = j + 1; }
    if (got && !first) first = j + 1;
    chain = got ? chain + got : 0;
    combo = Math.max(combo, chain);
    s = next;
  }
  if (s.pos.some(p => p >= 0)) throw Error("Incomplete route");
  return { best: path.length, first, wait, combo, longest, tail: run, reversals: Math.max(...turns), visits: Math.max(...returns) };
}

// Same slide thresholds as starMarks in js/play.js. The real-rule replay
// checks both thresholds against the game. No extra time or powerups.
function limits(best) {
  return [best + Math.max(4, Math.ceil(best / 4)), best + Math.max(8, Math.ceil(3 * best / 4))];
}
// Play to the next cat, like plainPlayer, but keep all tied nearest
// outcomes. Cache decisions, never a trial's random choice or future wins.
function simulate(n, level) {
  const C = compile(level), occ = new Int8Array(C.N), cache = new Map();
  const start = { pos: C.start, mask: C.full, balls: C.ball0 };
  // Seven positions fit exactly in 42 bits. Keep the mask and yarn separate.
  function key(s) {
    let k = 0;
    for (const p of s.pos) k = k*64+p+1;
    return k + "/" + s.mask + "/" + s.balls;
  }
  function chooseFrom(root) {
    const id = key(root);
    if (cache.has(id)) return cache.get(id);
    const options = new Map(), steps = [];
    let optimal = 0, distance = 0;
    // First try keeping the other beds still. If that cannot tuck a cat,
    // search with handovers. Only visit states before the next tuck.
    for (const solo of [true, false]) {
      let layer = [root];
      const seen = new Map([[id,root]]);
      distance = 0;
      while (layer.length && !options.size) {
        const next = [];
        distance++;
        for (const s of layer) {
          fillOcc(C,occ,s.pos,0,s.mask,s.balls);
          for (let b=0; b<C.nb; b++) {
            const p = s.pos[b], lock = C.lock[b];
            if (p < 0 || (lock >= 0 && (C.own[lock] & s.mask))) continue;
            if (solo && distance > 1 && b !== s.bed) continue;
            for (let d=0; d<4; d++) {
              const np = C.next[b][4*p+d];
              if (np < 0) continue;
              const mask = moveMask(C,occ,s.mask,b,p,np);
              if (mask < 0) continue;
              const pos = s.pos.slice(), balls = C.nBalls ? ballsAfter() : 0;
              pos[b] = np;
              if (!(mask & C.own[b])) {
                pos[b] = -1;
                if (C.lower[b] !== undefined) pos[C.lower[b]] = np;
              }
              const first = distance === 1 ? 1 << (4*b+d) : s.first;
              const child = { pos, mask, balls, bed:b, first, depth:distance, dir:d, prev:distance===1 ? null : s };
              const k = key(child);
              if ((mask & C.cats) !== (s.mask & C.cats)) {
                options.set(k, child);
                optimal |= first;
                continue;
              }
              if (solo && distance === 1) steps.push(child);
              // For a solo walk the active bed matters even if it
              // pushed yarn and returned to its original square.
              const visit = solo ? b + ":" + k : k;
              const old = seen.get(visit);
              if (!old) { seen.set(visit,child); next.push(child); }
              else if (old.depth === distance) old.first |= first;
            }
          }
        }
        layer = next;
      }
      if (options.size) break;
    }
    const result = { distance, tucks:[...options.values()], turns:steps.filter(s => !(s.first & optimal)) };
    cache.set(id, result);
    return result;
  }
  const [limit] = limits(level.best);
  function batch(errors) {
    let gap = 0, dead = 0, stars = 0;
    const counts = [], reversals = [];
    // Only first-move sets are merged on ties. Follow the actual retained
    // path to each sampled endpoint, including every one-step wrong turn.
    function trace(s, last, rev) {
      if (s.prev) trace(s.prev, last, rev);
      if (last[s.bed] === (s.dir ^ 1)) rev[s.bed]++;
      last[s.bed] = s.dir;
    }
    for (let t=0; t<50; t++) {
      let seed = (Math.imul(n, 0x9e3779b1) ^ Math.imul(t+1, 0x85ebca6b)) >>> 0;
      function random() {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        return (seed >>> 0) / 4294967296;
      }
      const pick = a => a[Math.floor(random()*a.length)];
      const last = new Int8Array(C.nb).fill(-1), rev = new Uint16Array(C.nb);
      let s = start, slides = 0, since = 0;
      while (s.mask & C.cats) {
        const { distance, tucks, turns } = chooseFrom(s);
        if (!tucks.length) { dead++; slides = Infinity; break; }
        // At each decision, including a replan, a wrong turn is one
        // legal slide that starts none of the nearest routes.
        if (errors && random() < .15 && turns.length) {
          s = pick(turns); slides++; since++;
          gap = Math.max(gap,since);
        } else {
          s = pick(tucks); slides += distance;
          gap = Math.max(gap,since + distance);
          since = 0;
        }
        trace(s,last,rev);
      }
      reversals.push(Math.max(...rev));
      counts.push(slides);
      if (slides <= limit) stars++;
    }
    reversals.sort((a,b) => a-b);
    counts.sort((a,b) => a-b);
    // A loss sorts after every win, even for the median.
    return { reversals:(reversals[24]+reversals[25])/2, median:(counts[24]+counts[25])/2, stars, dead, gap };
  }
  const near = batch(false), turns = batch(true);
  const pass = near.median <= limit && turns.stars >= 25 &&
    near.dead+turns.dead <= 1 && Math.max(near.gap,turns.gap) <= 14 && level.best<=58 &&
    Math.max(near.reversals,turns.reversals)<=2;
  return { n, best:level.best, limit, near, turns, pass };
}

function comfort(n, l, path, plain = plainPlayer(compile(l))) {
  const layers = bedLayers(l);
  // Count each marked bed once, including the key end and lower rails.
  const badges = layers.filter((b,i) => b.axis || b.lock !== undefined ||
    layers.some(child => child.lock === i)).length;
  const bunks = l.beds.filter(b => b.under).length;
  const [three,two] = limits(l.best), stored = route(l,path);
  const max = n % 25 === 0 ? 14 : 12, problems = [];
  if (!plain || plain.dead || plain.slides > two) problems.push("nearest cat misses two stars");
  if (plain?.wait > max || stored.wait > max) problems.push("long wait between tucks");
  if ((n-1)%25 < 6 && badges + bunks > 3) problems.push("too many badges and bunks");
  return { badges, bunks, stored, plain, three: !!plain && !plain.dead && plain.slides <= three, problems };
}
function checkComfort(levels, solutions) {
  let three = 0, natural = 0, stored = 0;
  const total=levels.length-1800;
  for (let i = 1800; i < levels.length; i++) {
    const q = comfort(i+1,levels[i],solutions[i]);
    if (q.problems.length) throw Error("Level " + (i+1) + ": " + q.problems.join(", "));
    if (q.three) three++;
    natural = Math.max(natural,q.plain.wait);
    stored = Math.max(stored,q.stored.wait);
  }
  if (three < .9*total) throw Error("Only " + three + "/"+total+" nearest-cat routes earn three stars");
  console.log("Nearest cat:",three+"/"+total+" three stars, all at least two. Longest tuck intervals:",natural,"natural,",stored,"stored");
}
// With ordinary movement even a tuck only removes obstacles. A bed can
// retrace the slide or disappears altogether. Bunks and special tiles need
// a complete reachability proof, including moves that look reversible.
function checkLoss(n, graph) {
  if (!graph || !(graph.earliest > 6) || !(graph.back > 6))
    throw Error("Level " + n + ": unsafe or unverified opening " + JSON.stringify(graph));
  if (n < 1801) return graph.earliest;
  const chapter = Math.ceil(n/25), slot = n%25 || 25;
  const rest = slot === 1 || breaksFor(chapter).includes(slot);
  if (graph.late !== 0 || (rest && graph.earliest !== Infinity))
    throw Error("Level "+n+": reachable loss on a rest or after half the cats are tucked");
  return graph.earliest;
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

// Inspect the actual cells, not a tag on the level. The score is an
// independent prescription for which shape or rule each slot should use.
function variety(levels) {
  const { mask, connected } = require("./new-levels");
  const { portrait } = require("./spatial");
  const { LONG_BEDS, ZIGZAGS } = require("./levels");
  const sameShape = cells => cells.map(([r,c]) => r*6+c).sort((a,b)=>a-b).join();
  const seen = new Set(), leads = new Set(), stats = {};
  for (let ch=73; ch<=100; ch++) {
    const fail = why => { throw Error("Chapter " + ch + ": " + why); };
    const lead = score(ch,1).rules, breaks = breaksFor(ch);
    if (lead.length !== 1 || (ch>73 && lead===score(ch-1,1).rules)) fail("change the lead");
    leads.add(lead);
    if (seen.has(breaks.join()) || breaks.length<6 || breaks.length>8) fail("vary the breaks");
    seen.add(breaks.join());
    const markers = [1,...breaks,25];
    if (markers.some((x,i) => i && (x-markers[i-1]<2 || x-markers[i-1]>6))) fail("spread breaks");
    const floors = new Map(), mixes = new Set(), sizes = new Set(), counts = new Set(), lengths = new Set();
    let pictures = 0, featured = 0, reflected = 0;
    for (let slot=1; slot<=25; slot++) {
      const i = (ch-1)*25+slot-1, l = levels[i], {rules,picture,seven} = score(ch,slot);
      const key = mask(l), m = l.map.join(""), b = l.beds, shapes = b.map(x => sameShape(x.cells));
      const check = (ok,msg) => { if (!ok) fail("level " + (i+1) + " " + msg); };
      floors.set(key,(floors.get(key)||0)+1);
      check(connected(l.map), "disconnected floor");
      check(key!==mask(levels[i-1]) && floors.get(key)<=3, "repeated floor");
      sizes.add(l.rows+"x"+l.cols); counts.add(b.length);
      check(b.length>=3 && b.length<=7 && (!seven || b.length===7),"bed count");
      check(l.best>=14 && (l.best<=28)===(slot===1 || breaks.includes(slot)), "off beat");
      if (breaks.includes(slot)) lengths.add(l.best);
      const active = {
        B:b.some(x=>x.under), R:b.some(x=>x.axis||x.under?.axis), K:b.some(x=>x.lock!==undefined),
        H:!!l.blankets?.length, G:!!l.gates?.length, M:/[A-Z]/.test(m), A:/[<>^v]/.test(m),
        C:m.includes("c"), Y:m.includes("y"), F:b.some(x=>x.need===6),
        L:LONG_BEDS.some(x=>shapes.includes(sameShape(x))), Z:ZIGZAGS.some(x=>shapes.includes(sameShape(x))),
      };
      // Tiny beds and pairs are a theme when requested. Incidental pairs
      // of dots and dominoes do not introduce another movement rule.
      if (rules.includes("D")) check(b.filter(x=>x.need===1).length>=2,"missing tiny beds");
      if (rules.includes("T")) {
        check(b.length%2===0 && shapes.every((x,j)=>x===shapes[j^1]),"unpaired twins");
        const mirrorsTwin = (bed,j) => {
          const twin = b[j^1];
          return bed.cells.every(([r,c]) => twin.cells.some(([u,v]) =>
            bed.r+r === twin.r+u && bed.c+c + twin.c+v === l.cols-1));
        };
        if (b.every(mirrorsTwin)) reflected++;
      }
      for (const [name,on] of Object.entries(active)) check(on===rules.includes(name),"expected "+rules+" (check "+name+")");
      if (active.H) for (const [r,c] of l.blankets) {
        check("kgobwpm".includes(l.map[r][c]) &&
          !b.some(x=>x.cells.some(([u,v])=>Math.abs(r-x.r-u)+Math.abs(c-x.c-v)===1)), "blanket opens at start");
      }
      check(rules.length<=2,"too many rules");
      if (rules.includes(lead)) featured++;
      mixes.add([...rules].sort().join(""));
      check(!!l.picture===picture,"picture slot");
      if (picture) {
        const {grid,name,reserve,print} = portrait(ch,pictures++);
        check(reserve.every(([r,c]) => !b.some(x=>x.cells.some(([u,v])=>x.r+u===r && x.c+v===c))), "picture filled in");
        const drawing = l.map.map(row=>row.replace(/[kgobwpm]/g,"*").replace(/[^*#]/g,"."));
        check(l.picture===print && drawing.join()===grid.join(), "expected upright "+name);
      }
    }
    if (ch===83 && reflected<8) fail("keep eight pairs of wings");
    if (floors.size<8 || sizes.size<3 || counts.size<5 || lengths.size<4 ||
        pictures<4 || pictures>8 || featured<11 || mixes.size<6) fail("vary layouts, lengths, pictures or rules");
    stats[ch] = { lead, featured, pictures, floors:floors.size, beds:[...counts].sort().join(","), breaks };
  }
  if ([..."BTADRKGHFLZCYM"].some(rule=>!leads.has(rule))) throw Error("Missing V48 lead");
  return stats;
}

function auditV48(levels, solutions, from = 73, to = 100) {
  const stats = variety(levels);
  checkComfort(levels, solutions);
  checkFun(levels,solutions);
  let earliest = Infinity;
  const retiredPairs = Object.values(retired).map(([lv, path]) => [lv, path]);
  const seen = levels.slice(0, (from-1)*25).map(layout);
  for (const [lv] of retiredPairs) seen.push(layout(lv));
  const rows = [];
  for (let ch = from; ch <= to; ch++) for (let slot = 1; slot <= 25; slot++) {
    const n = (ch - 1) * 25 + slot, lv = levels[n - 1], path = solutions[n - 1];
    if (!lv || !path) throw Error(`missing level ${n}`);
    const q = measure(n, lv, path);
    const C = compile(lv);
    if (C.risky) earliest = Math.min(earliest, checkLoss(n,trapsOf(C,STUCK_CAP-1,true,true)));
    q.chapter = ch; q.slot = slot; q.beds = lv.beds.length; q.best = path.length;
    q.copy = seen.some(p => similar(q, p));
    if (q.moves < 3 || !q.asides || q.reversals >= 4 || q.visits >= 8 ||
        q.longest >= 12 || q.tail >= 10 || q.first > 7) throw Error("Check route at " + n);
    if (q.mix === layout(levels[n-2]).mix && q.mix === layout(levels[n-3]).mix)
      throw Error("Three matching mixes at " + n);
    if (q.best > 50 && levels[n-2].best > 50) throw Error("Two peaks at " + n);
    if (q.copy) throw Error(`level ${n} is a mirror, rotation, or near-copy of a published or retired board`);
    if (q.dead || q.unsafe || q.moves < 2 || q.choice < 2)
      throw Error(`level ${n} has a weak opening or route`);
    seen.push(q); rows.push(q);
  }
  let longestHard = 0;
  for (let ch = from; ch <= to; ch++) {
    const ls = rows.filter(q => q.chapter === ch), lengths = ls.map(q => q.best);
    const avg = lengths.reduce((a, b) => a + b, 0) / 25;
    const rests = ls.filter(q => breaksFor(ch).includes(q.slot) && q.best >= 14 && q.best <= 28);
    if (avg < 34 || avg > 42 || lengths[0] > 22 || Math.max(...lengths) > 58 || rests.length < 6)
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
    const breathers = ls.filter(q => breaksFor(ch).includes(q.slot));
    if (breathers.length < 6 || breathers.length > 8 || breathers.some(q => q.best < 14 || q.best > 28 || q.beds > 5))
      throw Error(`chapter ${ch} has an invalid breather slot`);
    for (const q of breathers) {
      const prev = ls[q.slot - 2]?.best, next = ls[q.slot]?.best;
      if (prev === undefined || next === undefined || q.best > .75 * Math.min(prev, next))
        throw Error(`chapter ${ch} breather at slot ${q.slot} is not 25% shorter than both neighbours`);
    }
    const {lead,featured,pictures,floors,beds,breaks} = stats[ch];
    console.log(`V48 ch ${ch}: ${lead} x${featured}, ${floors} layouts, ${pictures} pictures, beds ${beds}, rests ${breaks}, mean ${avg.toFixed(1)}, min–max ${Math.min(...lengths)}–${Math.max(...lengths)}, breathers ${breathers.length}, <=5 beds ${ls.filter(q => q.beds <= 5).length}`);
  }
  console.log("Earliest loss in range:", earliest, "No losing returns through slide six.");
  return { rows, longestHard };
}

module.exports = { simulate, limits, comfort, checkComfort, checkLoss, variety, layout, similar, route, measure, audit, auditV48, checkWaves };
// Geometric distance is measured from the closest cell of the bed to
// any remaining cat of its own colour. A tuck always counts, even when
// the next cat is farther away. Opening a lane alone gets no credit.
function distance(C, i, pos, mask) {
  let d = Infinity;
  for (const x of C.cover[i][pos]) for (let y=0; y<C.N; y++) {
    if (C.catAt[y]<0 || !(mask & C.own[i] & (1 << C.catAt[y]))) continue;
    d = Math.min(d, Math.abs(x%C.cols-y%C.cols) + Math.abs(Math.floor(x/C.cols)-Math.floor(y/C.cols)));
  }
  return d;
}
function events(C, path) {
  const occ = new Int8Array(C.N), pos = C.start.slice();
  let mask = C.full, balls = C.ball0;
  return path.map(([i,r,c], j) => {
    const p = pos[i], np = p+r*C.cols+c;
    fillOcc(C,occ,pos,0,mask,balls);
    const nm = moveMask(C,occ,mask,i,p,np);
    if (nm<0) throw Error("Illegal move at slide "+(j+1));
    const after = C.nBalls ? ballsAfter() : 0;
    const delta = distance(C,i,np,mask) - distance(C,i,p,mask);
    const got = ((nm^mask)&C.cats).toString(2).replaceAll("0","").length;
    const gone = !(nm & C.own[i]);
    const e = { i, p, np, mask, nm, delta, got, gone, step:j+1, push:after!==balls };
    pos[i] = gone ? -1 : np;
    if (gone && C.lower[i]!==undefined) pos[C.lower[i]]=np;
    mask=nm; balls=after;
    return e;
  });
}
function flow(C, path) {
  const log=events(C,path), tucks=log.filter(e=>e.got);
  let closing=0, end=path.length;
  for (let j=tucks.length-1;j>=0;j--) {
    if (end-tucks[j].step>2) break;
    closing+=tucks[j].got;
    end=tucks[j].step;
  }
  const progress=log.filter(e=>e.got || e.delta<0).length/path.length;
  return { progress, closing, away:log.filter(e=>e.delta>0).length };
}
// How many distinct starting beds can lead a shortest win?
function starts(C,best,cap=400000,verifyBudget=false) {
  const occ = new Int8Array(C.N), ids = new Set();
  for(let i=0;i<C.nb;i++) if(C.lock[i]<0) for(let d=0;d<4;d++) {
    const pos=C.start.slice(), p=pos[i], np=C.next[i][p*4+d];
    if(np<0) continue;
    fillOcc(C,occ,pos,0,C.full,C.ball0);
    const mask=moveMask(C,occ,C.full,i,p,np);
    if(mask<0) continue;
    const balls=C.nBalls ? ballsAfter() : 0;
    pos[i]=mask & C.own[i] ? np : -1;
    if (pos[i]<0 && C.lower[i]!==undefined) pos[C.lower[i]]=np;
    // The regular audit also checks the less promising directions.
    const depth = (verifyBudget ? limits(best)[0] : best) - 1;
    const {d:remaining} = solveFast(C,depth,cap,{pos,mask,balls});
    if (verifyBudget && remaining < 0) return -1;
    if (remaining === best-1) {
      ids.add(i);
      if (!verifyBudget) break;
    }
  }
  return ids.size;
}
// Rule out *all* equally short routes that never move away. A timeout
// proves nothing. Store the table lazily, indexed by the bed's cat bits.
function needsInsight(C,best,cap=400000) {
  const memo=C.count.map(k=>new Int8Array(C.N<<k));
  function dist(i,p,m) {
    const key=(p<<C.count[i]) | ((m&C.own[i])>>>C.shift[i]);
    return memo[i][key] ||= distance(C,i,p,m);
  }
  const d=solveFast(C,best,cap,null,1,(i,p,np,m)=>dist(i,np,m)>dist(i,p,m)).d;
  return d===-3;
}
Object.assign(module.exports,{events,flow,starts,needsInsight});

// A wall on the rim, a slot cut into it, an island and a corner stair
// ask for different approaches even when their total area is similar.
function profile(n,l,q) {
  const {rules,picture}=score(Math.ceil(n/25), n%25||25);
  const {rows,cols,beds,map,best}=l;
  const walls=map.flatMap((row,r)=>[...row].flatMap((ch,c)=>ch==="#"?[[r,c]]:[]));
  const inner=walls.some(([r,c])=>r && c && r<rows-1 && c<cols-1);
  const corner=walls.filter(([r,c])=>(!r || r===rows-1) && (!c || c===cols-1)).length;
  const family=!walls.length ? "open" : inner ? "island" : corner>=3 ? "frame" :
    !corner ? "notch" : walls.length>corner+1 ? "steps" : "corners";
  return { lead:picture ? "*" : rules[0], family, beds:beds.length, choice:q.choice,
    tempo:best<=20 ? 0 : best<=28 ? 1 : best<=37 ? 2 : best<=41 ? 3 : 4,
    size:rows+"x"+cols, shapes:beds.map(b=>b.need).sort().join(""),
    cats:bedLayers(l).reduce((sum,b)=>sum+b.need,0), first:q.first };
}
function resemblance(a,b) {
  return (a.lead===b.lead ? 24 : 0)+(a.family===b.family ? 18 : 0)+
    (a.beds===b.beds ? 12 : 0)+(a.choice===b.choice ? 8 : 0)+
    (a.tempo===b.tempo ? 14 : 0)+(a.size===b.size ? 8 : 0)+
    (a.shapes===b.shapes ? 8 : 0)+(a.cats===b.cats ? 4 : 0)+(a.first===b.first ? 4 : 0);
}
function echoes(a,b) {
  return a.lead===b.lead && a.family===b.family && a.beds===b.beds && a.tempo===b.tempo;
}

// Each key describes a condition on a transition in the real state graph.
// Remove that class of transitions and try to win in the same budget.
// A solution or an inconclusive search disqualifies the claim.
function required(C,best,token) {
  const [kind,...args]=token.split(".");
  const [a,b,k]=args.map(Number);
  const touch=(i,p,np,x)=>C.cover[i][np].includes(x) && !C.cover[i][p].includes(x);
  const tests={
    step:(i,p,np)=>i===a && p===b && np===k,
    // Enter a cell while the bed that started there is still in play.
    pass:(i,p,np,m)=>i===a && !!(C.own[b]&m) && touch(i,p,np,k),
    visit:(i,p,np)=>i===a && touch(i,p,np,b),
    wake:(i,p,np,m,nm)=>i===a && !(nm&C.own[i]) && np===b,
    sweep:(i,p,np,m,nm)=>i===a && ((m^nm)&C.cats)===b,
    push:(i,p,np,m,nm,balls,next)=>i===a && next!==balls && np-p===b,
    // B has to finish while A is only part full.
    split:(i,p,np,m,nm)=>i===b && !(nm&C.own[b]) && (m&C.own[a])!==0 && (m&C.own[a])!==C.own[a],
    last:(i,p,np,m,nm)=>i===a && !(nm&C.own[i]) && (m&C.cats)===b,
    // The bed has to cross this floor tile before taking any cat.
    empty:(i,p,np,m)=>i===a && (m&C.own[a])===C.own[a] && touch(i,p,np,b),
  };
  if(!tests[kind]) throw Error("Unknown condition "+token);
  return solveFast(C,best,400000,null,1,tests[kind]).d===-3;
}
Object.assign(module.exports,{profile,resemblance,echoes,required,openings});
// A separate, short-horizon player. The graph below is built lazily from
// legal moves only. No route, distance to a win or solvability information
// enters the policy. Best is used only to stop and grade a trial.
function playerGraph(C) {
  const occ = new Int8Array(C.N), cache = new Map();
  const distances = C.count.map(k => new Int8Array(C.N << k));
  function gap(i, p, m) {
    const key = (p << C.count[i]) | ((m & C.own[i]) >>> C.shift[i]);
    return distances[i][key] ||= distance(C, i, p, m);
  }
  function node(pos, mask, balls) {
    let key = 0;
    for (const p of pos) key = key * 64 + p + 1;
    const group = mask + balls * 2147483648;
    let table = cache.get(group);
    if (!table) cache.set(group, table = new Map());
    if (!table.has(key)) table.set(key, { pos, mask, balls, stamp: -Infinity });
    return table.get(key);
  }
  function moves(u) {
    if (u.next) return u.next;
    const {pos, mask, balls} = u, list = u.next = [];
    fillOcc(C, occ, pos, 0, mask, balls);
    for (let i = 0; i < C.nb; i++) {
      const p = pos[i];
      if (p < 0 || (C.lock[i] >= 0 && mask & C.own[C.lock[i]])) continue;
      for (let d = 0; d < 4; d++) {
        const np = C.next[i][p*4+d];
        if (np < 0) continue;
        const nm = moveMask(C, occ, mask, i, p, np);
        if (nm < 0) continue;
        const gone = !(nm & C.own[i]), q = pos.slice();
        q[i] = gone ? -1 : np;
        if (gone && C.lower[i] !== undefined) q[C.lower[i]] = np;
        let got = 0;
        for (let k = (nm ^ mask) & C.cats; k; k &= k-1) got++;
        const v = node(q, nm, C.nBalls ? ballsAfter() : 0);
        // Measure approach against the same cats on both sides of a tuck.
        const approach = gap(i,p,mask) - gap(i,np,mask);
        list.push({i, d, v, got, gone, approach});
      }
    }
    return list;
  }
  return {start:node(C.start,C.full,C.ball0), moves};
}

function criticPlayer(n, C, best) {
  const {start, moves} = playerGraph(C);
  const memory = 40;
  let stamp = 0, seed;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
  function choose(u, last, depth) {
    let high = -Infinity, chosen;
    const list = moves(u);
    if (depth === 3 && random() < .05) return list[Math.floor(random()*list.length)];
    for (const e of list) {
      const {i, v, got, gone, approach} = e;
      const value = 10*got + (gone ? 9 : 0) + approach;
      let score = value + (last === i ? .8 : 0) - (stamp-v.stamp <= memory ? 8 : 0);
      if (depth > 1 && v.mask & C.cats) score += .9 * choose(v, i, depth-1);
      if (depth === 3) score += random() * .6;
      if (score > high) { high = score; chosen = e; }
    }
    return depth === 3 ? chosen : chosen ? high : 0;
  }
  let timeout = 0, stars = 0;
  for (let trial = 0; trial < 12; trial++) {
    seed = Math.imul(n,2654435761) + Math.imul(trial+1,2246822519);
    stamp += memory+1; // Forget all visits from the previous game.
    let u = start, last = -1, steps = 0;
    while (u.mask & C.cats && steps < 3*best) {
      u.stamp = ++stamp;
      const e = choose(u, last, 3);
      if (!e) break;
      u = e.v; last = e.i; steps++;
    }
    if (u.mask & C.cats) timeout++;
    else if (steps <= limits(best)[0]) stars++;
  }
  return {timeout, stars};
}

// Consider two straight drags, including every possible stopping point.
// Favor room for the other beds and completing a large bed. Unlike the
// three-slide player this policy commits to a whole drag before replanning.
function dragPlayer(n, C, best) {
  const {start, moves} = playerGraph(C);
  function drags(u) {
    if (u.drags) return u.drags;
    const list = u.drags = [];
    for (const first of moves(u)) {
      const {i,d} = first;
      let step = first, score = 0, length = 0;
      while (step) {
        const {v, got, approach, gone} = step;
        length++;
        score += 8*got + approach - .7 + (length > 1 ? .5 : 0);
        if (gone) score += 4 + 3*C.count[i];
        const options = moves(v).filter(e => e.i !== i).length;
        list.push({i, d, v, length, value:score + .55*options});
        if (gone) break;
        step = moves(v).find(e => e.i === i && e.d === d);
      }
    }
    return list;
  }
  let timeout = 0, stars = 0;
  for (let trial = 1; trial <= 24; trial++) {
    let seed = Math.imul(374761393,n) ^ Math.imul(668265263,trial);
    const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
    const visits = new Map();
    let u = start, last, slides = 0;
    while (u.mask & C.cats && slides < 3*best) {
      visits.set(u, (visits.get(u) || 0)+1);
      const options = drags(u);
      if (!options.length) break;
      const value = (e,prev) => e.value - 9*(visits.get(e.v) || 0)
        + (prev && prev.i === e.i && prev.d === e.d ? 2 : 0);
      let high = -Infinity, chosen;
      if (random() < .04) chosen = options[Math.floor(random()*options.length)];
      else for (const e of options) {
        let next = 0;
        if (e.v.mask & C.cats) for (const f of drags(e.v))
          next = Math.max(next,value(f,e));
        const score = value(e,last) + .75*next + 1.8*random();
        if (score > high) { high = score; chosen = e; }
      }
      u = chosen.v; last = chosen; slides += chosen.length;
    }
    if ((u.mask & C.cats) || slides > 3*best) timeout++;
    else if (slides <= limits(best)[0]) stars++;
  }
  return {timeout, stars};
}
module.exports.dragPlayer = dragPlayer;

// Count individual legal slides, including every direction of each bed.
// A movement is a maximal uninterrupted run of slides by the same bed.
function clarity(C, path) {
  const occ = new Int8Array(C.N);
  fillOcc(C, occ, C.start, 0, C.full, C.ball0);
  let immediate = 0, open = 0, empty = 0, last = -1, got = false, finish = 0;
  for (let i = 0; i < C.nb; i++) {
    const p = C.start[i];
    if (p < 0 || C.lock[i] >= 0) continue;
    for (let d = 0; d < 4; d++) {
      const np = C.next[i][p*4+d];
      if (np < 0) continue;
      const nm = moveMask(C, occ, C.full, i, p, np);
      if (nm < 0) continue;
      open++;
      if ((nm ^ C.full) & C.cats) immediate++;
    }
  }
  for (const e of events(C,path)) {
    if (!finish && e.gone) finish = e.step;
    if (last !== e.i) {
      if (last >= 0 && !got) empty++;
      last = e.i; got = false;
    }
    if (e.got) got = true;
  }
  return {open, immediate, finish, empty};
}

// Forbid entry, retaining the original floor rules and all other tiles.
// A capped search proves nothing. The protected 2000 has three rugs,
// of which one must be used even with the full three-star allowance.
function checkTiles(n, l, C) {
  const floor = l.map.join("");
  for (let j = 0; j < floor.length; j++) if (/[c<>^vA-Z]/.test(floor[j])) {
    const avoid = (i,p,np) => C.cover[i][np].includes(j);
    const {d} = solveFast(C, limits(l.best)[0], 500000, null, 1, avoid);
    if (d === -3) continue;
    if (d < 0) throw Error("Unverified tile at "+n);
    if (n !== 2000 || floor[j] !== "W") throw Error("Optional signature floor at "+n+" cell "+j);
  }
}
Object.assign(module.exports, {criticPlayer, clarity, checkTiles});

// The checkpoints are four chapters apart. Compare unrounded scores, with
// the same difficulty function used for the earlier releases.
function targetScore(ch) {
  // After the 2,200 reunion the opening hundred eases back. The next
  // two hundreds build toward the challenge of the previous finale.
  if (ch>=89) return [129,131,133,135,134,136,138,140,139,143,146,148][ch-89];
  // The 42-slide ceiling leaves less room for sustained late peaks.
  return 120 + (ch - 73) * 50 / 15 - .7 * Math.max(0, ch - 76);
}
module.exports.targetScore = targetScore;

// Collection-wide even for a chapter shard, so joins and the loss quota
// are identical in both commands. --fun emits the individual measurements.
function checkFun(levels,solutions,detail=false) {
  const {subjects}=require("./spatial");
  const {ideas,surprises,mask,tier}=require("./new-levels");
  const {signatures}=require("./rhythm");
  const pictures=subjects(levels);
  // Keep safe examples of the less common rules in the new chapters.
  if (levels.length>=2500) {
    const late=levels.slice(2200,2500);
    const bunks=late.filter(l=>l.beds.some(b=>b.under)).length;
    const count=re=>late.filter(l=>re.test(l.map.join(""))).length;
    if (bunks<10 || count(/[<>^v]/)<6 || count(/c/)<6 || count(/y/)<6)
      throw Error("Keep bunks, arrows, creaky tiles and yarn in the final twelve chapters");
  }
  require("node:assert/strict").deepEqual(require("./picture-subjects.json"),pictures);
  // Includes 1859 with the E5 stop and its original 19-slide route.
  const protectedIds = [1801,1820,1859,1900,1937,1975,1985,1993,2000,2058,2080,2192,2199,2200];
  const kept = protectedIds.map(n=>[levels[n-1],solutions[n-1]]);
  if(require("node:crypto").createHash("sha256").update(JSON.stringify(kept)).digest("hex") !==
      "a53f05df0d5e17cc491492b1c70618b04baea6c3795c946985205be6b175cc61")
    throw Error("Protected puzzle or route changed");
  const finalists = new Set([1819,1852,1857,1859,1936,1942,1994,2017,2049,2084,2185]);
  const timeouts = [], startsWithoutCat = [];
  let previousEmpty = false, positioning = 0, ungrouped = 0, criticStars = 0;
  let runs=0, triples=0, nearest=0, detours=0, lost=0, affected=0, proofCount=0;
  let progress=0, maxGap=0, maxSimilar=0, maxAdjacent=0;
  const history=[], borders=new Set(), averages=[], turnsByBlock=[];
  const footprints=new Map();
  const total=levels.length-1800;
  let longGaps=0, single=0, high=0;
  const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length;
  for(let ch=73;ch<=100;ch++) {
    let signed=0, closing=0, missed=0, slow=0;
    const start=(ch-1)*25, chapter=levels.slice(start,start+25);
    const ratings=chapter.map(l=>difficulty(l,ch));
    const scores=ratings.map(r=>r.score);
    const hardest=scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]).slice(0,3);
    const average=mean(scores), target=targetScore(ch);
    const rests=breaksFor(ch).map(s=>scores[s-1]);
    const main=scores.filter((_,i)=>chapter[i].best>28);
    if(Math.abs(average-target)>(ch>=89 ? 3 : 6) || (averages.length && (ch-73)%4 && average<=averages.at(-1)))
      throw Error("Chapter "+ch+" scores "+average+" against target "+target);
    if(scores[0]>=average || mean(rests)>mean(main)-25 || Math.max(...rests)>=average)
      throw Error("Check hello and rests in chapter "+ch);
    averages.push(average);
    // Keep the climb dependent on giving up and reclaiming space.
    // Counting slides alone would reward long empty corridors.
    turnsByBlock.push(mean(ratings.map(r=>r.extra)));
    if(ch!==92 && averages.length>=8 && averages.length%4===0) {
      const increase=xs=>mean(xs.slice(-4))-mean(xs.slice(-8,-4));
      if(increase(averages)<(ch>=89 ? 4 : 8) || increase(turnsByBlock)<=(ch>=89 ? .1 : 0))
        throw Error("Too little growth in difficulty or extra turns through chapter "+ch);
    }
    for(let slot=1;slot<=25;slot++) {
      const n=(ch-1)*25+slot, l=levels[n-1], path=solutions[n-1];
      const C=compile(l), q=route(l,path), f=flow(C,path), options=starts(C,l.best,500000,true);
      const check=(ok,why)=>{if(!ok) throw Error("Level "+n+": "+why);};
      const sim=simulate(n,l), {near,turns}=sim;
      const critic = criticPlayer(n,C,l.best), startInfo = clarity(C,path);
      const {open,immediate,finish,empty} = startInfo;
      const drag = finalists.has(n) ? dragPlayer(n,C,l.best) : undefined;
      if (drag) {
        check(critic.timeout<=3 && critic.stars>0 && drag.timeout<=6 && drag.stars>0,
          "needs three-star wins and at least 75% completions under each policy");
        check(!l.gates?.length && !bedLayers(l).some(b=>b.lock!==undefined), "unnecessary gate or lock");
        check(n===1859 || immediate!==1, "single obvious opening");
        if (n===1994) check(immediate>=2 && l.best<=19 && !critic.timeout && !drag.timeout,
          "keep the rest after 1993 easy");
      }
      slow += critic.timeout;
      criticStars += critic.stars;
      check(n===1993 || critic.timeout <= (l.best<=28 ? 1 : 5), "three-slide timeouts");
      check(slot>4 || open<=7, "too many opening slides");
      check(finish>0 && finish<=16 && empty<=12, "too much positioning");
      // Also measure the first shortest route before tidy() groups slides.
      // A convenient choice among ties should not hide excessive shuffling.
      if (n>=2101) {
        positioning += empty;
        const sample = solveFast(C,58);
        check(sample.d===l.best,"could not reproduce best");
        ungrouped += clarity(C,sample.path).empty;
      }
      if(!immediate) {
        missed++;
        check(l.best>28 || n===1820, "rest without an immediate tuck");
        check(!previousEmpty || n===2200, "consecutive starts without a tuck");
      }
      previousEmpty = !immediate;
      const human=Math.max(near.reversals,turns.reversals);
      const points=scores[slot-1];
      if(n%200===0 || n===2500) {
        check(points>high,"finale must peak over the season");
        high=0;
      } else high=Math.max(high,points);
      check(sim.pass && l.best<=58,"simulated play");
      check(l.best===score(ch,slot).aim,"update the slide count in rhythm.js");
      if(Math.max(near.gap,turns.gap)>12) longGaps++;
      check(q.reversals<=2 && human<=2,"repeated reversals");
      check(options>=0,"opening misses the three-star budget or search limit");
      check(options>=2 || (options===1 && hardest.includes(slot-1)),"need two optimal opening beds");
      if(options===1) single++;
      check(f.progress>=.70 && q.combo>=2 && q.wait<=10,"slow tuck rhythm");
      const insight=f.away>0 && needsInsight(C,l.best);
      check(l.best<=28 || insight,"can finish optimally without moving away");
      const deaths=near.dead+turns.dead;
      check(deaths<=1,"multiple lost trials");
      affected+=Number(!!deaths); lost+=deaths;
      nearest+=near.stars; detours+=turns.stars;
      maxGap=Math.max(maxGap,near.gap,turns.gap);
      progress+=f.progress;
      if(f.closing>=2) { runs++; closing++; }
      if(f.closing>=3) triples++;
      const style=profile(n,l,{first:q.first,choice:openings(C).choice});
      const recent=history.slice(-5).map(a=>resemblance(a,style));
      const peak=Math.max(0,...recent), adjacent=recent.at(-1)||0;
      check(!history.length || !echoes(history.at(-1),style),"matching neighbours");
      check(peak<=74 && adjacent<=64,"too similar in six boards");
      maxSimilar=Math.max(maxSimilar,peak); maxAdjacent=Math.max(maxAdjacent,adjacent);
      history.push(style);
      // Changing cats can fool the full silhouette comparison when the
      // walls and almost all of the starting beds are still identical.
      if(l.best>28) {
        const walls=l.map.map(s=>s.replace(/[^#]/g,".")).join("/");
        const cells=new Set(l.beds.flatMap(b=>b.cells.map(([r,c])=>(b.r+r)*l.cols+b.c+c)));
        const prior=footprints.get(walls)||[];
        for(const other of prior) {
          let changes=cells.size+other.cells.size;
          for(const cell of cells) if(other.cells.has(cell)) changes-=2;
          check(changes>=4,"starting beds look like level "+other.n);
        }
        prior.push({n,cells});
        footprints.set(walls,prior);
      }
      if(slot===surprises[ch][0] || slot===25) {
        const plan=tier(ch,slot,0);
        check(l.map.map(s=>s.replace(/[^#]/g,'.')).join()===plan.layouts[0].join(),"changed special floor");
        if(slot===25) {
          check(!borders.has(mask(l)) && f.closing>=2,"repeat frame or slow finale");
          borders.add(mask(l));
          if(n===2000 || n===2200 || n===2400 || n===2500) check(C.nb===7,"missing a colour");
        }
      }
      if(signatures[n]) {
        signed++;
        checkTiles(n,l,C);
        const verified=ideas({level:l,pathMoves:path,closing:f.closing});
        for(const claim of signatures[n]) {
          check(verified.some(a=>a.tokens.join(" ")===claim),"unproved idea "+claim);
          proofCount+=claim.split(" ").length;
        }
      }
      if(detail) console.log(JSON.stringify({...sim,...q,...f,critic,drag,...startInfo,score:points,options,insight,human,peak,adjacent}));
    }
    if(missed>9 || slow>35 || (timeouts.length && Math.abs(slow-timeouts.at(-1))>10))
      throw Error("Chapter "+ch+" has "+missed+" starts without a tuck and "+slow+" timeouts");
    timeouts.push(slow);
    startsWithoutCat.push(missed);
    if(ch>=88 && ch%4===0) {
      if(Math.max(positioning,ungrouped)>800) throw Error("Too many empty runs through chapter "+ch);
      console.log("Empty runs per board through chapter",ch,positioning/100,"before grouping",ungrouped/100);
      positioning=ungrouped=0;
    }
    if(signed<6 || closing<18) throw Error("Chapter "+ch+" needs more signatures or closing runs");
  }
  console.log("Three-slide timeouts per 300:", timeouts.join(" "), "Three stars:", criticStars);
  console.log("Starts without a tuck:", startsWithoutCat.join(" "));
  console.log("Protected exceptions: 1820 opening, 1993 timeouts, 2000 side rugs, 2199 and 2200 openings.");
  if(longGaps>.05*total) throw Error("More than 5% of boards have a gap over 12");
  console.log("Chapter difficulty:",averages.map(x=>x.toFixed(2)).join(" "));
  console.log("Boards with a gap of 13 or 14:",longGaps);
  if(affected>.05*total) throw Error("Too many boards with a lost trial");
  console.log("V50:",Object.keys(pictures).length,"pictures,",proofCount,"signature conditions,",total-single,"boards with at least two optimal opening beds.");
  console.log("Closing runs:",runs,"including",triples,"of three or more. Mean progress:",(100*progress/total).toFixed(2)+"%. Similarity maxima:",maxAdjacent,"adjacent,",maxSimilar,"in six.");
  console.log("Three stars in",nearest,"nearest and",detours,"wrong-turn games. Losses:",lost,"on",affected,"boards. Maximum gap:",maxGap);
}
module.exports.checkFun=checkFun;

if (require.main === module) {
  global.window = {};
  require("../levels-data");
  const levels = window.LEVELS, solutions = require("./solutions");
  const [from,to] = chapterRange() || [1,100];
  if (process.argv.includes("--fun")) return checkFun(levels,solutions,true);
  if (process.argv.includes("--critic")) {
    for (let i=(Math.max(73,from)-1)*25; i<to*25; i++) {
      const C=compile(levels[i]);
      console.log(JSON.stringify({n:i+1, ...criticPlayer(i+1,C,levels[i].best), ...clarity(C,solutions[i])}));
    }
    return;
  }
  if (process.argv.includes("--simulate")) {
    for (let i=(Math.max(73,from)-1)*25; i<to*25; i++)
      console.log(JSON.stringify(simulate(i+1,levels[i]), (_,v) => v===Infinity ? "lost" : v));
    return;
  }
  if (from<=72) {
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
  }
  if (levels.length >= 2200 && to>=73) {
    const out = auditV48(levels, solutions, Math.max(73, from), Math.min(100, to));
    if (process.argv.includes("--list")) for (const q of out.rows)
      console.log(q.n, q.best, "slides", q.choice, "beds to start", q.first, "first tuck", q.combo, "in a row");
    console.log(`V48 longest run above 45: ${out.longestHard}`);
  }
}
