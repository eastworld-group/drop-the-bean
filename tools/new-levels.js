// node tools/new-levels.js 73 [88]. Each slot has an independent seed.
// Choose the drawing, floor family, route length and rules before searching.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { candidate, setSeed, tidy, switchesOf, timeFor, LONG_BEDS, ZIGZAGS,
  compile, trapsOf, STUCK_CAP, DIRS, prepare, startState, occupancy, slide } = require("./levels");
const { measure, route, comfort } = require("./quality");
const { score, scores } = require("./rhythm");
const { portrait } = require("./spatial");

// Selected after reviewing the starts and the finished prints. Keep the
// seed slot with a puzzle if its place in the chapter changes.
const movedPictures = { 74:5, 75:4, 78:2, 79:4, 81:5, 82:2, 84:4, 85:5, 86:2, 87:5, 88:4 };
function seedSlot(ch, slot) {
  const other = movedPictures[ch];
  return other && slot===3 ? other : slot===other ? 3 : slot;
}
const picks = {
  73: [80093, 80751, 40015, 300509, 6, 25, 48, 36, 9, 300002, 56, 300214, 26, 15, 431, 8, 479, 40002, 703, 47, 29, 14, 156, 0, 300523],
  74: [18, 40011, 300005, 0, 15, 9, 2, 7, 300053, 18, 500043, 300043, 37, 59, 2, 501362, 300126, 0, 9, 1, 26, 300054, 12, 1, 16],
  75: [20, 49, 6, 6, 500151, 17, 3, 503429, 96, 18, 501101, 300001, 39, 5, 7, 301324, 77, 40087, 52, 20, 302580, 17, 502442, 9, 1364],
  76: [39, 300080, 93, 10, 1299, 64, 172, 77, 9, 0, 18, 80141, 200005, 80, 46, 300036, 22, 49, 6, 19, 0, 120461, 98520, 300013, 52],
  77: [6, 500006, 7, 500144, 12, 0, 11, 300047, 40005, 300023, 9, 45, 2, 300039, 5, 300146, 160005, 1, 1, 4, 300506, 40000, 36, 16, 14],
  78: [27, 7, 81229, 19, 3, 500242, 300003, 300242, 31, 300728, 501826, 29, 30, 17, 81053, 13, 2, 72, 24, 31, 301644, 300035, 14, 12, 301671],
  79: [43, 14, 80110, 15, 7, 0, 26, 37, 500010, 23, 7, 29, 5, 36, 82012, 32, 2, 302519, 7, 25, 7, 500010, 9, 300207, 136],
  80: [150, 40535, 201, 8, 300188, 7, 300067, 160121, 40082, 161122, 40098, 40013, 88, 48, 638, 300019, 300014, 172, 31, 301204, 26, 57, 80326, 161, 673],
  81: [39, 17, 541864, 500107, 500127, 500034, 500042, 8, 21, 6, 5, 300040, 10, 20, 38, 400288, 131, 62, 40000, 19, 16, 37, 54, 302389, 112],
  82: [13, 111, 500097, 0, 10, 90, 500090, 300001, 300067, 300019, 302593, 80000, 620490, 300188, 25, 1, 3, 40081, 18, 16, 9, 9, 570367, 5, 303104],
  83: [200020, 200121, 80008, 31, 8, 300010, 80087, 200169, 17, 40030, 20, 7, 80056, 300079, 5, 80097, 82760, 28, 160153, 80042, 21, 40016, 80021, 14, 160018],
  84: [68, 185, 300206, 27, 123071, 334, 7, 0, 300169, 300395, 31, 354, 318, 28, 300111, 300244, 309143, 8, 16, 300011, 32, 302124, 300857, 1396, 28],
  85: [1, 40003, 16, 500023, 18, 0, 24, 0, 0, 300071, 300006, 26, 300023, 3, 28, 312218, 0, 69, 500803, 300224, 1, 86, 5, 0, 11],
  86: [118, 12, 3, 30, 45, 7, 0, 26, 0, 2, 1, 3, 26, 6, 300019, 4, 80001, 12, 160111, 46, 300712, 200001, 61, 300145, 101],
  87: [25, 9, 200005, 300144, 7, 5, 29, 18, 10, 41407, 501978, 14, 2, 35, 8, 80006, 32, 11, 10, 36, 303312, 6, 54, 11, 86],
  88: [6, 87, 80008, 164, 66, 239, 68, 95, 329131, 303612, 9, 190, 17, 38, 1, 9, 17, 73, 28, 260, 301391, 40278, 80060, 2, 627],
};

// A row can be cut into the rim or placed across an open room. A blank
// between two cuts expands into the landing. Each chapter favours four cuts.
const cuts = {
  a: ['#....#'], b: ['##..##'], c: ['..##..'], d: ['.#..#.'],
  e: ['##....'], f: ['....##'], g: ['#.....','##....'], h: ['....##','.....#'],
  i: ['.#....','....#.'], j: ['##..##','#....#'], k: ['#....#','#....#'],
  l: ['...###','....##','.....#'], m: ['..#...','...#..'], n: ['..##..','..##..'],
  o: ['#..#..'], p: ['.#..#.','..##..'], q: ['...#..','...#..'], r: ['#....#','......','#....#'],
};
const palettes = {
  73:'akdr', 74:'gehi', 75:'efbh', 76:'jcab', 77:'kjap', 78:'cqnd', 79:'darj', 80:'lmpa',
  81:'lhef', 82:'dnar', 83:'abpd', 84:'jbkc', 85:'idro', 86:'mlpg', 87:'hefl', 88:'ajmr',
};
function floor(ch, rows, cols, variant) {
  const grid = Array(rows).fill('.'.repeat(cols));
  const stamp = (key, start) => {
    const stampRows = cuts[key];
    for (const [i, line] of stampRows.entries()) {
      const row = cols === 6 ? line : line.slice(0,2) + line.slice(3);
      grid[start+i] = row;
    }
  };
  const key = palettes[ch][variant % 4], height = cuts[key].length;
  const mode = Math.floor(variant / 4) % 6;
  stamp(key, [0, rows-height, 1, Math.floor((rows-height)/2), 0, rows-height][mode]);
  if (mode === 4) stamp('adcf'[variant%4], rows-1);
  if (mode === 5) stamp('ebao'[variant%4], 0);
  return grid;
}
function connected(grid) {
  const cells = new Set(), cols = grid[0].length;
  grid.forEach((row,r) => [...row].forEach((x,c) => { if (x!=="#") cells.add(r*cols+c); }));
  const todo = new Set([cells.values().next().value]);
  for (const k of todo) {
    cells.delete(k);
    for (const [dr,dc] of DIRS) {
      const next = k + dr*cols + dc;
      if (k%cols+dc>=0 && k%cols+dc<cols && cells.has(next)) todo.add(next);
    }
  }
  return cells.size===0;
}
function mask(lv) {
  let g = lv.map.map(s => [...s.replace(/[^#]/g, '.')]);
  const all = [];
  for (let turn = 0; turn < 4; turn++) {
    for (const view of [g, g.slice().reverse()]) all.push(view.map(row => row.join('')).join('/'));
    g = g[0].map((_, c) => g.map(row => row[c]).reverse());
  }
  return all.sort()[0];
}
// Check the finished floor, including creaky tiles and arrows added by candidate.
function emptyEdge(lv) {
  const P = prepare(lv), s = startState(lv), occ = new Int8Array(P.N);
  occupancy(P,s,occ);
  return [0,lv.rows-1].some(r =>
    [...lv.map[r]].every((ch,c) => ch==="." && occ[r*lv.cols+c]===-1));
}
function screen(lv, r) {
  const P = prepare(lv), s = startState(lv), occ = new Int8Array(P.N);
  occupancy(P,s,occ);
  let choice = 0, moves = 0;
  for (let i = 0; i < lv.beds.length; i++) {
    const before = moves;
    for (const [dr,dc] of DIRS) if (slide(P,s,occ,i,dr,dc)) moves++;
    if (moves > before) choice++;
  }
  if (choice < 2 || moves < 3) return false;
  const q = route(lv, tidy(lv, r.path));
  return q.first <= 7 && q.longest <= 11 && q.tail <= 9 && q.reversals < 4 && q.visits < 8;
}
function tier(ch, slot, attempt) {
  const { aim, rules, seven, picture } = score(ch, slot);
  const short = aim <= 28, risky = /[BCAY]/.test(rules);
  const index = scores[ch].split(' ').slice(0, slot).filter(x => x.includes('*')).length - 1;
  const art = picture && portrait(ch, index);
  const v = (ch * 71 + seedSlot(ch,slot) * 53 + Math.floor(attempt / 6) * 17) % 1009;
  let rows = picture || seven ? 8 : rules.includes('F') ? 7 + v%2 :
    short ? 5 + v%2 : risky ? 6 + v%2 : 6 + v%3;
  const cols = short && rows === 5 ? 5 : !seven && !picture && !rules.includes('F') && rows > 6 && v%5===0 ? 5 : 6;
  const grid = art ? art.grid : floor(ch, rows, cols, v);
  const area = grid.join('').replaceAll('#','').length;
  let beds = seven ? 7 : art ? (art.dots >= 15 ? 7 : 6) - v%2 :
    short ? (aim <= 18 ? 3 : 4 + v%2) : risky ? (4 + v%2) : 5 + v%2;
  if (rules.includes('T')) beds = short ? 4 : 6;
  if (rules.includes('F')) beds = short ? 3 : 5 + v%2;
  const count = Math.round(area / 3);
  const t = { rows, cols, layouts:[grid], beds, sizes:[1,1,2,2,3,3,4],
    cells: [Math.max(beds+1, count-2), count+1], signature:true, screen,
    dMin: Math.max(short ? 14 : 29, aim-(short ? 2 : 3)),
    dMax: Math.min(slot===1 ? 22 : short ? 28 : 55, aim+(short ? 2 : 3)),
    sMin: short ? 1 : 2, sMax: 10, sAim: short ? 1 : 3, eMin: short && slot!==1 ? 0 : 1,
    eMax:99, grow: short ? 6 : 16, minRounds:1 };
  if (art) Object.assign(t, { picture:[grid], reserve:art.reserve, print:art.print, cells:[art.dots,art.dots], grow: 26 });
  if (rules.includes('B')) t.bunks = aim >= 40 && beds <= 5 && v%3===0 ? 2 : 1;
  if (rules.includes('K')) t.locks = short ? 1 : [1,2];
  if (rules.includes('R')) t.rail = short ? .14 : .35;
  if (rules.includes('G')) t.gates = short ? 1 : [1,2];
  if (rules.includes('C')) t.creaky = short ? 1 : [1,2];
  if (rules.includes('A')) t.arrows = short ? 1 : [1,3];
  if (rules.includes('Y')) t.yarn = 1;
  if (rules.includes('F')) t.family = 1;
  if (rules.includes('L')) t.feature = LONG_BEDS;
  if (rules.includes('Z')) t.feature = ZIGZAGS;
  if (rules.includes('D')) t.guest = true;
  if (rules.includes('T')) t.twins = true;
  if (rules.includes('M')) t.rugs = short || picture ? 1 : v%4===0 ? "pair" : 2 + v%2;
  // The two wings in Butterfly Naps face each other. Use straight beds
  // to keep both members of every reflected pair in the same orientation.
  if (ch===83 && [1,2,7,8,13,16,20,23].includes(slot)) {
    Object.assign(t, { mirror:true, sizes:[1,2,2,3], cells: short ? [6,10] : [10,14] });
  }
  if (slot===25) t.finale = true;
  return t;
}
// peekAround removes a blanket next to any starting bed immediately.
function hide(lv, count) {
  const cells = lv.beds.flatMap(b => b.cells.map(([r,c]) => [b.r+r,b.c+c]));
  const cats = [];
  lv.map.forEach((row,r) => [...row].forEach((s,c) => {
    if ('kgobwpm'.includes(s) && !cells.some(([a,b]) => Math.abs(a-r)+Math.abs(b-c)===1)) cats.push([r,c]);
  }));
  lv.blankets = cats.slice(0,count);
  return cats.length > 0;
}
function crossesTiles(lv, moves) {
  const map = lv.map.join('');
  if (!/[c^v<>y]/.test(map)) return true;
  const P = prepare(lv), s = startState(lv), crossed = new Set();
  for (const [id, dr, dc] of moves) {
    s.pos[id] += dr*lv.cols+dc;
    for (const [r,c] of P.shapes[id]) crossed.add(s.pos[id]+r*lv.cols+c);
  }
  return [...map].every((ch, i) => !/[c^v<>y]/.test(ch) || crossed.has(i));
}
function find(ch, slot, previous, used, offset, accept) {
  const n = (ch-1)*25+slot, plan = score(ch,slot);
  const id = seedSlot(ch,slot), selected = offset === undefined;
  const first = selected ? picks[ch][id-1] : offset;
  for (let a = first; a < first + (selected ? 1 : 30000); a++) {
    const t = tier(ch,slot,a), key = mask({map:t.layouts[0]});
    if (!plan.picture && (!connected(t.layouts[0]) || used.has(key) || t.layouts[0].join('').split('#').length > 9)) continue;
    if (previous) {
      t.dMax = Math.min(t.dMax,previous.best+28);
      if (plan.aim <= 28) t.dMax = Math.min(t.dMax,Math.floor(previous.best*.75));
      if (previous.best <= 28) t.dMin = Math.max(t.dMin,Math.ceil(previous.best/.75));
    }
    if (slot<25 && score(ch,slot+1).aim<=28) t.dMin=Math.max(t.dMin,Math.ceil((score(ch,slot+1).aim-1)/.75));
    if (t.dMax < t.dMin) throw Error('impossible band '+n);
    setSeed(((ch-1)*25+id)*1000003+a*7919);
    const c = candidate(t);
    if (!c || c.plain.dead || c.creaky?.plain.dead) continue;
    const lv=c.lv, pathMoves=tidy(lv,c.r.path), best=pathMoves.length;
    if (plan.rules.includes('H') && !hide(lv,best<=22 ? 1 : 2+a%2)) continue;
    const level={...lv,best,time:timeFor(best,switchesOf(pathMoves),ch,slot)};
    if (t.mirror && lv.beds.some(b=>b.need===3 && b.cells[2][0]===1)) continue;
    if (emptyEdge(level) || !crossesTiles(level, pathMoves)) continue;
    const q=measure(n,level,pathMoves);
    if (q.dead || q.unsafe || !q.asides || q.moves<3 || q.choice<2 || q.longest>11 || q.tail>9 || q.first>7 || q.reversals>=4 || q.visits>=8) continue;
    const play = comfort(n,level,pathMoves,c.creaky?.plain || c.plain);
    if (play.problems.length || (accept && !accept(level,q,play))) continue;
    const C = compile(level);
    if (C.risky) {
      const graph = trapsOf(C,STUCK_CAP-1,true,true);
      if (!graph || graph.earliest <= 3 || graph.back <= 6 || (!selected && graph.earliest <= 6)) continue;
    }
    if (!selected) console.error("Level", n, "pick", a, best, "slides", q.choice, "opening beds");
    return {level,pathMoves,key,pick:a};
  }
  throw Error('no match for '+n);
}
function build(ch) {
  const levels=[], solutions=[], used=new Set();
  for(let i=0;i<4;i++) used.add(mask({map:portrait(ch,i).grid}));
  for(let slot=1;slot<=25;slot++) {
    const {level,pathMoves,key}=find(ch,slot,levels.at(-1),used);
    levels.push(level); solutions.push(pathMoves); used.add(key);
  }
  return {levels,solutions};
}
if(require.main===module) {
  const from=Number(process.argv[2]), to=Number(process.argv[3]||from);
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<73||to>88||from>to) throw Error("usage: node tools/new-levels.js 73 [88]");
  for(let ch=from;ch<=to;ch++) {
    const result=build(ch), file=path.join(__dirname,`chapter-${ch}.json`);
    fs.writeFileSync(file+'.tmp',JSON.stringify(result)); fs.renameSync(file+'.tmp',file);
  }
}
module.exports={build,find,tier,mask,connected,crossesTiles};
