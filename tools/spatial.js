// Rebuild the spatial puzzles with the same generator as the rest of the book.
// Pair a hand-drawn floor with a particular piece or
// crossing. Entries give level, plan, seed offset and optional slide range.
// node tools/spatial.js checks the hand-picked seeds against the published pairs.
"use strict";
const { candidate, setSeed, tidy, switchesOf, timeFor, SHAPES, chapterFor } = require("./levels");
const { measure } = require("./quality");

const plans = {
  // Shorter hearts keep the reveal on every non-rest board in chapter 50.
  // A pointed tip on five columns, two full lobes, or a wider hollow heart.
  bud: "...../.*.*./*.*.*/*...*/.*.*./..*../.....",
  ribbon: "...../...../.*.*./*.*.*/*...*/.*.*./..*../.....",
  plush: "...../**.**/*****/.***./..*../...../...../.....",
  locket: "....../.*..*./*.**.*/*....*/.*..*./..**../......",
  pendant: "#....#/....../.*..*./*.**.*/*....*/.*..*./..**../#....#",
  frame: "#...#/.*.*./*.*.*/*...*/.*.*./..*../#...#",
  // A pair of bays, a single shared lane, and two offset passages.
  bays: "#....#/....../....../##..##/....../....../#....#",
  bridge: "....../....../....../###.##/....../....../......",
  bend: "....../....../###.../....../...###/....../......",
  stairs: "...###/....##/.....#/....../#...../##..../###...",
  // Steer a wide piece past a narrow obstruction.
  island: "....../....../..##../..##../....../....../......",
  fork: "...../..#../..#../...../...../.#.#./...../.....",
  teeth: "....../.#..#./....../....../..##../......",
  window: "#....#/....../....../.####./....../....../#....#",
  // Matched pairs, crossing rails, and the long way round.
  twins: "...../...../#...#/...../#...#/...../.....",
  rails: "....../....../.#..#./....../....../.#..#./......",
  loop: "...../...../..#../..#../..#../..#../...../.....",
  doors: "....../..##../....../#....#/....../..##../......",
  hook: "##..##/.....#/.....#/....../#...../#...../##..##",
  arch: "##..##/#....#/....../....../....../....../#....#",
  seats: "#....#/....../....../....../....../#....#",
  aisle: "...../...../#...#/...../...../#...#/...../.....",
};
const book = [
  // Chapter 50
  [1228, "locket", 0, 40, 42], [1229, "bud", 22, 31, 34], [1230, "heart", 21, 42, 45], [1232, "frame", 3, 25, 28],
  [1233, "ribbon", 29, 32, 35], [1234, "heart", 61, 36, 40], [1235, "plush", 57, 41, 44], [1238, "heart", 22, 42, 45],
  [1239, "bud", 5, 32, 36], [1240, "pendant", 7, 41, 44], [1243, "locket", 95, 39, 41], [1245, "heart", 444, 39, 42],
  [1249, "frame", 9, 32, 35],
  // Chapter 51
  [1256, "fork", 33, 28, 32], [1261, "doors", 217, 36, 45], [1264, "hook", 4], [1268, "bend", 85, 36, 45],
  [1273, "seats", 5],
  // Chapter 52
  [1278, "island", 9, 38, 45], [1285, "loop", 161], [1291, "rails", 8], [1297, "bays", 62],
  // Chapter 53
  [1302, "bridge", 1], [1308, "twins", 254], [1316, "stairs", 39], [1324, "arch", 1],
  // Chapter 54
  [1328, "doors", 63, 36, 45], [1333, "aisle", 191], [1339, "teeth", 214, 40, 45], [1344, "hook", 1],
  [1349, "rails", 43],
  // Chapter 55
  [1352, "arch", 3], [1359, "loop", 145, 38, 45], [1363, "bend", 0, 36, 45], [1367, "rails", 13],
  [1372, "island", 110],
  // Chapter 56
  [1378, "bays", 0, 34, 45], [1382, "seats", 9], [1387, "arch", 1], [1393, "twins", 31, 39, 45],
  [1397, "bridge", 65], [1398, "window", 201, 45, 49],
  // Chapter 57
  [1405, "stairs", 4], [1410, "twins", 335], [1417, "fork", 68], [1422, "doors", 407],
  // Chapter 58
  [1429, "moon", 22], [1432, "fork", 96, 39, 45], [1438, "moon", 533], [1443, "seats", 5],
  [1449, "aisle", 47],
  // Chapter 59
  [1452, "bend", 97], [1458, "bridge", 9, 36, 45], [1463, "aisle", 21], [1469, "hook", 6, 35, 45],
  [1474, "loop", 112],
  // Chapter 60
  [1478, "rails", 9], [1484, "bays", 5, 39, 45], [1487, "stairs", 19, 36, 45], [1493, "doors", 244, 36, 45],
  [1498, "arch", 6],
  // Chapter 61
  [1511, "teeth", 37, 40, 45], [1514, "island", 213, 40, 45], [1518, "twins", 67], [1524, "fork", 53, 33, 44],
  // Chapter 62
  [1527, "bays", 53], [1533, "stairs", 5, 36, 45], [1538, "seats", 5, 38, 45], [1542, "doors", 100],
  [1544, "arch", 2, 38, 45], [1549, "loop", 74],
  // Chapter 63
  [1554, "island", 457, 40, 45], [1559, "hook", 9, 35, 45], [1562, "rails", 43], [1567, "teeth", 49],
  [1572, "twins", 177], [1573, "bend", 96],
  // Chapter 64
  [1581, "aisle", 138, 38, 45], [1586, "seats", 8], [1591, "fork", 135], [1598, "twins", 225],
  // Chapter 65
  [1604, "stairs", 42, 39, 45], [1609, "bridge", 3], [1614, "doors", 248], [1618, "loop", 99],
  [1624, "arch", 1],
  // Chapter 66
  [1628, "hook", 27, 40, 45], [1635, "rails", 205, 39, 45], [1636, "bend", 163, 45, 49], [1638, "bays", 34],
  [1641, "twins", 235, 35, 45], [1646, "island", 136, 40, 45],
  // Chapter 67
  [1652, "teeth", 36], [1659, "bays", 0, 35, 45], [1664, "bridge", 165, 40, 45], [1668, "fork", 42],
  [1672, "doors", 35],
  // Chapter 68
  [1679, "seats", 10, 25, 28], [1683, "loop", 228, 36, 45], [1687, "aisle", 102], [1693, "bend", 189, 35, 45],
  [1697, "arch", 5],
  // Chapter 69
  [1703, "window", 33], [1707, "rails", 9], [1713, "stairs", 2], [1719, "island", 25, 39, 45],
  [1723, "twins", 392],
  // Chapter 70
  [1726, "arch", 0], [1733, "doors", 619, 39, 45], [1742, "hook", 23], [1749, "teeth", 31],
  // Chapter 71
  [1757, "bridge", 63], [1762, "bays", 34], [1767, "aisle", 47], [1773, "rails", 205],
  // Chapter 72
  [1777, "bend", 243], [1782, "fork", 173], [1789, "seats", 1], [1792, "window", 36],
  [1799, "stairs", 2],
];

function tier(plan, min, max, variant) {
  const picture = plan === "heart" || plan === "moon";
  const floor = picture ? Array(8).fill("......") : plans[plan].split("/");
  const rows = floor.length, cols = floor[0].length;
  const count = Math.floor((rows * cols - floor.join("").split("#").length + 1) / 3);
  const t = { rows, cols, layouts: [floor], beds: 5 + variant % 2, sizes: [1, 1, 2, 2, 3, 3, 4],
    cells: [count - 1, count + 1], dMin: min, dMax: max, sMin: min < 30 ? 2 : 3, sMax: 8,
    sAim: 5, grow: 55, eMin: min < 30 ? 1 : 2, eMax: 99 };
  if (picture) return { ...t, beds: 6, cells: [14, 14], print: plan,
    picture: chapterFor(plan === "heart" ? 50 : 58).tiers.find(t => t.picture).picture };
  const dots = floor.join("").split("*").length - 1;
  if (dots) {
    t.print = "heart"; t.picture = [floor]; t.cells = [dots, dots];
    if (plan === "ribbon" || plan === "pendant") t.rugs = 1;
    if (plan === "frame") t.rail = .25;
    return t;
  }
  if (plan === "twins") Object.assign(t, { beds: 6, twins: true, mirror: true, cells: [10, 12] });
  if (["rails", "loop", "aisle", "bridge"].includes(plan)) t.rail = .42;
  if (["teeth", "doors", "stairs"].includes(plan)) t.rugs = variant % 2 + 1;
  if (["island", "arch", "hook"].includes(plan)) t.feature = [["t4a","t4b","t4c","t4d"],
    ["l4a","l4b","l4c","l4d"], ["o4"]][variant % 3].map(k => SHAPES[k]);
  return t;
}

function make(n, plan, offset, min = 33, max = 45) {
  const ch = Math.ceil(n / 25);
  setSeed(n * 100000 + offset);
  const c = candidate(tier(plan, min, max, offset));
  if (!c) throw Error("Generator changed at " + n);
  const path = tidy(c.lv, c.r.path), best = path.length;
  const time = timeFor(best, switchesOf(path), ch, n % 25 || 25);
  const l = { ...c.lv, time, best, refit: true };
  const q = measure(n, l, path);
  if (q.first > 5 || q.combo < 2 || q.choice < 3 || q.reversals > 2 ||
      q.visits > 4 || q.longest > 9 || q.tail > 7) throw Error("Check route " + n);
  return [l, path];
}

if (require.main === module) {
  const assert = require("node:assert/strict");
  for (const entry of book) {
    const n = entry[0], i = (n - 1) % 25;
    const ch = require("./chapter-" + Math.ceil(n / 25) + ".json");
    assert.deepEqual(make(...entry), [ch.levels[i], ch.solutions[i]], "level " + n);
  }
  console.log(book.length + " spatial puzzles and routes reproduced");
}

//Read top down. A star places a cat. An exclamation point protects a
//hole in the drawing from the starting beds. The bed can move there.
const drawings = {
  heart: '.*..*./*.**.*/*.!!.*/.*!!*./..**..',
  moon: '..***./.**.../**..../**..../**..../.**.../..***.',
  boat: '..*.../..**../..***./..*.../*....*/.****.',
  house: '..**../.*..*./*....*/.*!!*./.*..*./.****.',
  cloud: '..**../.*..*./*....*/******/....../.*..*.',
  star: '..*.../..*.../*****./.***../.*.*../*...*.',
  sun: '*....*/..**../.****./.****./..**../*....*',
  cup: '.*.*../....../*****./*!!*.*/*!!**./.**...',
  kite: '..**../.*..*./*.!!.*/.*..*./..**../...*../..*...',
  fish: '...**./*.*..*/.*.!.*/*.*..*/...**.',
  cat: '*....*/**..**/*!..!*/.*..*./.****.',
  tree: '..*.../.***../..*.../.***../*****./..*...',
  key: '.***../.*!*../.***../..*.../..**../..*.../..**..',
  balloon: '..**../.****./.*!!*./.****./..**../...*../..*...',
  umbrella: '..**../.*..*./******/..*.../..*.../.**...',
  crown: '*....*/*.**.*/*....*/******',
  apple: '...*../..*.../.****./*....*/*....*/.*..*./..**..',
  flower: '..**../.*..*./*.**.*/.*..*./..*.../..**../..*...',
  paw: '.*..*./*....*/....../..**../.****./.****.',
  bow: '*....*/**..**/.****./**..**/*....*',
};
const albums = {
  73: ['moon','paw','heart','cat'], 74: ['tree','cup','umbrella','crown'],
  75: ['boat','fish','sun','kite'], 76: ['house','apple','tree','key'],
  77: ['cloud','balloon','umbrella','sun'], 78: ['star','house','key','crown'],
  79: ['flower','kite','apple','paw'], 80: ['cat','moon','star','heart'],
  81: ['sun','tree','kite','flower'], 82: ['cup','apple','house','sun'],
  83: ['bow','flower','balloon','paw'], 84: ['cloud','umbrella','bow','cat'],
  85: ['tree','kite','cup','apple'], 86: ['crown','star','key','heart'],
  87: ['fish','boat','umbrella','moon'], 88: ['paw','cat','star','heart'],
  89: ['boat', 'fish', 'moon', 'star'],
  90: ['tree', 'flower', 'sun', 'kite'],
  91: ['cloud', 'umbrella', 'house', 'cup'],
  92: ['crown', 'key', 'balloon', 'bow'],
  93: ['cat', 'paw', 'heart', 'moon'],
  94: ['tree', 'apple', 'flower', 'sun'],
  95: ['boat', 'cloud', 'fish', 'umbrella'],
  96: ['star', 'key', 'crown', 'heart'],
  97: ['cup', 'apple', 'house', 'tree'],
  98: ['kite', 'balloon', 'bow', 'cloud'],
  99: ['moon', 'paw', 'fish', 'star'],
  100: ['flower', 'cat', 'sun', 'heart'],
};
const compositions = {
  89: [[1,-1,""],[0,7,"#....#"],[1,0,"#....."],[1,0,"#....#"]],
  90: [[1,0,".....#"],[0,7,"#....#"],[0,7,"..##.."],[1,0,"#....#"]],
  91: [[1,-1,""],[0,7,"#....#"],[0,7,"..##.."],[1,0,"#....#"]],
  92: [[2,0,"..##.."],[0,7,"#....#"],[0,7,"#....#"],[2,-1,""]],
  93: [[1,-1,""],[0,7,".....#"],[0,7,"..##.."],[0,-1,""]],
  94: [[2,0,".....#"],[0,7,"#....#"],[0,7,"..##.."],[2,-1,""]],
  95: [[1,-1,""],[0,7,"#....#"],[0,7,"..##.."],[1,0,"#....#"]],
  96: [[0,7,"..##.."],[0,7,"#....#"],[3,0,"#....."],[1,0,"#....#"]],
  97: [[0,7,"..##.."],[0,7,"#....#"],[0,7,"..##.."],[2,0,"..##.."]],
  98: [[1,-1,""],[1,0,"..##.."],[0,7,"..##.."],[1,0,"#....#"]],
  99: [[1,0,"..##.."],[2,-1,""],[0,7,"..##.."],[1,0,"#....#"]],
  100: [[1,-1,""],[0,7,"#....#"],[2,0,"..##.."],[1,0,"#....#"]],
};
function portrait(ch,index) {
  const name=albums[ch][index];
  // More room around the cut-outs for neighbouring beds to pass.
  const cutouts = {
    moon: '..***./.**.../.*..../.*..../.**.../..***.',
    crown: '*....*/..**../*....*/******',
    bow: '*....*/**..**/..**../**..**/*....*',
    sun: '*....*/..**../.*..*./.*..*./..**../*....*',
    tree: '..*.../.***../..*.../.*.*../*****./..*...',
    cup: '.*.*../....../****../*!!**./*!!**./.**...',
  };
  const small = name==="moon" || name==="crown" || ch===92 && name==="bow" ||
    ch===94 && name==="sun" || ch===97 && (name==="tree" || name==="cup");
  const motif=(ch>=89 && small ? cutouts[name] : drawings[name]).split("/");
  const [top, wall, cut]=compositions[ch]?.[index] || [[1,0,0,1][index],index===3 ? 0 : 7,index===2 ? '..##..' : '#....#'];
  const grid=Array(8).fill('......');
  grid.splice(top,motif.length,...motif);
  if (compositions[ch] ? wall>=0 : index) grid[wall]=cut;
  if(grid.length!==8 || grid.some(row=>row.length!==6)) throw Error(name);
  const reserve=grid.flatMap((row,r)=>[...row].flatMap((s,c)=>s==='!' ? [[r,c]] : []));
  const print=['sun','star','key','crown','tree','kite','flower'].includes(name) ? 'star' :
    ['moon','boat','fish','cloud','umbrella','cup','balloon'].includes(name) ? 'moon' : 'heart';
  return { name, print, reserve, grid:grid.map(row=>row.replaceAll('!','.')), dots:grid.join('').split('*').length-1 };
}
module.exports={portrait};

// The old print stamp alone cannot identify a drawing. In chapter 53
// two steaming cups use the same heart stamp as the earlier valentines.
function subjects(levels) {
  const result={}, counts={};
  levels.forEach((l,i)=>{
    if(!l.picture) return;
    const n=i+1,ch=Math.ceil(n/25);
    const subject=n<=1800 ? ch===53 ? "cup" : l.picture :
      portrait(ch, levels.slice((ch-1)*25,i).filter(a=>a.picture).length).name;
    const cells=l.map.flatMap((row,r)=>[...row].flatMap((c,j)=>"kgobwpm".includes(c)?[[r,j]]:[]));
    const span=d=>{
      const v=cells.map(x=>x[d]), first=Math.min(...v);
      return [first,Math.max(...v)-first+1];
    };
    const [r,h]=span(0),[c,w]=span(1);
    // grid is row first. rect is the equivalent canvas rectangle in the
    // illustration worker's x,y,width,height order, also in grid cells.
    result[n]={subject,grid:[r,c,h,w],rect:[c,r,w,h]};
    const key=Math.floor((n-1801)/200)+"/"+subject;
    if(n>1800 && (counts[key]=(counts[key]||0)+1)>2) throw Error("Repeated picture "+key);
  });
  return result;
}
module.exports.subjects=subjects;
