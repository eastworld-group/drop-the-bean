// node tools/new-levels.js 73 [100]. Rebuild optimal routes from authored chapter layouts.
// Choose the drawing, floor family, route length and rules before searching.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { candidate, setSeed, tidy, switchesOf, timeFor, LONG_BEDS, ZIGZAGS,
  compile, trapsOf, STUCK_CAP, DIRS, prepare, startState, occupancy, slide } = require("./levels");
const { measure, route, comfort } = require("./quality");
const { score, scores } = require("./rhythm");
const { portrait } = require("./spatial");

const { flow, starts, needsInsight, simulate, events } = require("./quality");
const { solve, solveFast, difficulty, bedLayers } = require("./levels");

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
  89:'fomj', 90:'qjga', 91:'hcnr', 92:'ibop', 93:'ljkd', 94:'qaio',
  95:'dfma', 96:'bpmj', 97:'amhk', 98:'cgbo', 99:'rkqm', 100:'ojdp',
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
  return q.first <= 7 && q.longest <= 11 && q.tail <= 9 && q.reversals <= 2 && q.visits <= 5 && q.wait<=10;
}
function tier(ch, slot, attempt) {
  const { aim, rules, seven, picture } = score(ch, slot);
  const short = aim <= 28, risky = /[BCAY]/.test(rules);
  const index = scores[ch].split(' ').slice(0, slot).filter(x => x.includes('*')).length - 1;
  const art = picture && portrait(ch, index);
  const v = (ch * 71 + slot * 53 + Math.floor(attempt / 6) * 17) % 1009;
  let rows = picture || seven ? 8 : rules.includes('F') ? 7 + v%2 :
    short ? 5 + v%2 : risky ? 6 + v%2 : 6 + v%3;
  let cols = short && rows === 5 ? 5 : !seven && !picture && !rules.includes('F') && rows > 6 && v%5===0 ? 5 : 6;
  // Separate seed ranges keep the wider search reproducible. The
  // compact pass concentrates risky floors on six rows. One pass
  // deliberately packs all seven colours into the picture slots.
  const compact=attempt>=1000000;
  if (compact && risky && !short && !seven && !rules.includes('F')) {
    rows=v%3 ? 6 : 7; cols=6;
  }
  const special = surprises[ch], surprise = slot===special[0];
  if (surprise) [rows,cols]=special.slice(1);
  if (slot===25) { rows=8; cols=6; }
  const grid = art ? art.grid : slot===25 ? frames[ch-73].split("/").map(x=>cuts[x]?.[0] || "......") :
    surprise ? special[3].split("/") : floor(ch, rows, cols, v);
  const area = grid.join('').replaceAll('#','').length;
  let beds = seven ? 7 : art ? (art.dots >= 15 ? 7 : 6) - v%2 :
    short ? (aim <= 18 ? 3 : 4 + v%2) : risky ? (4 + v%2) : 5 + v%2;
  if (rules.includes('T')) beds = short ? 4 : 6;
  if (rules.includes('F')) beds = short ? 3 : 5 + v%2;
  if (compact && risky && !short && !seven) beds=5;
  if (compact && art) beds=6;
  if (attempt>=1900000 && attempt<2200000 && art) beds=7;
  if (slot===1 && !rules.includes("T")) beds=3;
  if (surprise) beds=special[4];
  if (seven) beds=7;
  const count = Math.round(area / 3);
  const t = { rows, cols, layouts:[grid], beds, sizes:[1,1,2,2,3,3,4],
    cells: [Math.max(beds+1, count-2), count+1], signature:true, screen,
    dMin:short ? slot===1 || surprise ? 14 : Math.max(16,aim-3) : slot===25 ? 36 : 33,
    dMax:short ? slot===1 ? 22 : surprise ? 23 : Math.min(28,aim+4) : Math.min(58,aim+5),
    sMin:1, sMax:10, sAim:short ? 1 : 2, eMin:short && slot!==1 ? 0 : 1,
    eMax:99, grow:short ? 5 : art ? 12 : 9, minRounds:1, searchCap:16000 };
  if (art) Object.assign(t, { picture:[grid], reserve:art.reserve, print:art.print, cells:[art.dots,art.dots] });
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
  if (t.mirror && surprise) t.cells=[6,8];
  if (surprise && area<=22) t.cells=[5,7];
  if (slot===25 && [80,88,96,100].includes(ch)) t.cells=[12,15];
  if (compact && !short && risky && slot===25 && ch!==88) t.cells=[11,14];
  if (compact && art) t.sizes=[1,2,2,2,3,3,3,4];
  // The later pool needs beds that have to give each other space more
  // than once. Ask for extra turns independently of the slide count.
  if (!short && attempt>=4000000) {
    const depth = Math.floor((ch-73)/4);
    t.sMin = 2 + depth;
    t.sAim = 5 + depth;
    t.sMax = 18;
    t.eMin = 2 + depth;
    t.grow = 55 + 20*depth;
    t.searchCap = 30000;
  }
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
// A different border at each curtain call. Read each string top to bottom.
const frames = [
  'a/b/././././b/a','d/././a/a/././d','b/././././././b','b/a/././././a/b',
  'a/./a/././a/./a','c/././a/a/././c','a/./d/././d/./a','a/a/././././a/a',
  'e/././././././f','a/./c/././c/./a','a/././c/c/././a','a/././b/./././a',
  'c/./d/././d/./c','e/e/././././f/f','b/././a/a/././b','a/././a/a/././a',
  'e/./a/././a/./f','c/./a/././a/./c','a/././d/d/././a','d/./c/././c/./d',
  'b/./a/././a/./b','a/././././././f','a/c/././././c/a','e/././a/a/././f',
  'd/./a/././a/./d','c/a/././././a/c','a/././e/f/././a','a/a/./././././a',
];
const surprises = {
  73:[20,4,5,'...../...../...../.....',3],
  74:[15,5,5,'#...#/...../...../...../#...#',4],
  75:[17,7,4,'..../..../..../..../..../..../....',3],
  76:[10,5,5,'...../...../..#../...../.....',3],
  77:[5,4,5,'..#../...../...../..#..',3],
  78:[12,4,6,'....../....../....../......',3],
  79:[16,6,4,'#..#/..../..../..../..../#..#',3],
  80:[10,7,6,'##..##/#....#/....../....../....../#....#/##..##',3],
  81:[10,4,5,'#..../...../...../....#',3],
  82:[12,5,4,'..../..../..../..../....',3],
  83:[8,5,6,'#....#/....../..##../....../#....#',4],
  84:[7,7,4,'#..#/..../..../..../..../..../#..#',3],
  85:[22,4,5,'...../#..../....#/.....',3],
  86:[8,5,5,'..#../...../...../...../..#..',3],
  87:[19,5,4,'...#/..../..../..../#...',3],
  88:[18,4,6,'#....#/....../....../#....#',3],
  89:[11,5,5,'#..../...../...../...../....#',3],
  90:[14,4,6,'#....#/....../....../..##..',3],
  91:[9,6,4,'#.../..../..../..../..../...#',3],
  92:[16,4,5,'...../...../...../..#..',3],
  93:[12,5,5,'..#../...../...../...../#...#',3],
  94:[17,4,6,'....##/....../....../##....',3],
  95:[13,6,4,'..../#.../..../..../...#/....',3],
  96:[8,5,5,'#...#/...../...../...../..#..',3],
  97:[10,4,5,'....#/...../...../#....',3],
  98:[19,4,6,'..##../....../....../..##..',3],
  99:[11,6,4,'..../..../#.../...#/..../....',3],
  100:[15,5,5,'..#../...../...../...../..#..',3],
};
function trial(ch,slot,a) {
  const n=(ch-1)*25+slot, plan=score(ch,slot);
  const t=tier(ch,slot,a);
  if(!connected(t.layouts[0])) return;
  setSeed(n*1000003+a*7919);
  const c=candidate(t);
  if(!c || c.plain.dead || c.creaky?.plain.dead) return;
  const lv=c.lv, pathMoves=closePair(lv,tidy(lv,c.r.path)), best=pathMoves.length;
  if(plan.rules.includes('H') && !hide(lv,best<=22 ? 1 : 2+a%2)) return;
  const level={...lv,best,time:timeFor(best,switchesOf(pathMoves),ch,slot)};
  if(t.mirror && lv.beds.some(b=>b.need===3 && b.cells[2][0]===1)) return;
  if(emptyEdge(level) || !crossesTiles(level,pathMoves)) return;
  const play=comfort(n,level,pathMoves,c.creaky?.plain || c.plain);
  const q=play.stored;
  if(play.problems.length || !play.plain.asides || !play.three || q.wait>10 || q.reversals>2 || q.visits>5 || q.first>7 || q.tail>9 || q.longest>11) return;
  const C=compile(level), f=flow(C,pathMoves);
  if(f.progress<.70 || (!f.away && best>28) || q.combo<2) return;
  if(best>28 && !needsInsight(C,best,60000)) return;
  const options=starts(C,best,20000);
  if(options<1) return;
  const sim=simulate(n,level);
  if(!sim.pass || sim.turns.dead+sim.near.dead || Math.max(sim.near.reversals,sim.turns.reversals)>2) return;
  if(C.risky) {
    const graph=trapsOf(C,STUCK_CAP-1,true,true);
    if(!graph || graph.ruin || graph.earliest<=6 || graph.back<=6) return;
    if(measure(n,level,pathMoves).unsafe) return;
    if(C.nBalls && solve({...lv,map:lv.map.map(row=>row.replaceAll("y","#"))},STUCK_CAP).d!==-1) return;
  }
  return {level,pathMoves,pick:a,n,...q,...f,options,sim,key:mask(lv),difficulty:difficulty(level,ch)};
}
module.exports={trial,tier,mask,connected,crossesTiles,frames,surprises};

const { layout,profile,resemblance,echoes,openings,targetScore }=require("./quality");
// Keep several ways of reaching each slot. The best individual route
// can be a poor choice between two others that feel just like it.
function rank(row) {
  const {n,level,sim,closing,combo,wait,first,tail,visits,options,progress,best}=row;
  const ch=Math.ceil(n/25), slot=n%25||25, {aim}=score(ch,slot);
  const C=compile(level);
  const view=layout(level), style=profile(n,level,{first,choice:openings(C).choice});
  const log=events(C,row.pathMoves);
  const double=log.some(e=>e.got>=2), pivot=log.find(e=>e.delta>0);
  const screen=log.some((e,j)=>e.delta>0 && log[j+1] && log[j+1].i!==e.i &&
    C.cover[log[j+1].i][log[j+1].np].some(x=>C.cover[e.i][e.p].includes(x)));
  const colour=level.beds.filter(b=>"obpm".includes(b.color)).reduce((sum,b)=>sum+b.need,0);
  const crowd=level.blankets?.length===3 ? 6 : 0;
  const joy=(colour<2 ? -10 : 0)-crowd+(closing>=2 ? 23 : 0)+Math.min(4,closing)*4+Math.min(combo,4)*2+
    45*progress+Math.min(options,4)*2+Number(double)*4+Number(screen)*5+
    (pivot && pivot.step<=10 ? 3 : 0)-wait-first-0.65*tail-visits-
    (sim.turns.reversals+sim.near.reversals)*1.5+sim.turns.stars*.32-sim.turns.gap-
    Math.abs(best-aim)*.85;
  return {...row,view,style,joy};
}
function shortlist(pools,previous=[],width=240,pressure=1) {
  let beam=[{list:previous,value:0,sum:0,points:0,counts:0,rests:0,floors:{}}];
  for(const [j,pool] of pools.entries()) {
    const next=[];
    for(const state of beam) for(const r of pool) {
      const {list,sum,counts,rests,floors}=state, last=list.at(-1);
      const {best,key,view,style}=r;
      if((floors[key]||0)>=3 || last && (last.key===key || echoes(last.style,style) ||
         (r.n%200 && best-last.best>28) || (best>50 && last.best>50) || (best<=28 && j && best>last.best*.75) ||
         (last.best<=28 && j>1 && last.best>best*.75) ||
         (last.view.mix===view.mix && list.at(-2)?.view.mix===view.mix))) continue;
      if(best>45 && list.length>=3 && list.slice(-3).every(x=>x.best>45)) continue;
      let penalty=0;
      for(let t=1;t<=5 && t<=list.length;t++) {
        const s=resemblance(style,list.at(-t).style);
        if(s>74 || t===1 && s>64) { penalty=Infinity; break; }
        penalty+=Math.max(0,s-36)**2*(t===1 ? .013 : .005);
      }
      if(!Number.isFinite(penalty)) continue;
      const newCounts=counts | (1<<style.beds), newRests=rests | (j && best<=28 ? 1<<best : 0);
      const points=state.points+r.difficulty.score;
      if(j===24 && (Math.abs(points/25-targetScore(Math.ceil(r.n/25)))>6 || newCounts!==248 || newRests.toString(2).replaceAll('0','').length<4 ||
         sum+best<850 || sum+best>1100)) continue;
      const value=state.value+r.joy-penalty+pressure*r.difficulty.score+
        (counts!==newCounts ? 15 : 0)+(newRests!==rests ? 4 : 0)+(floors[key] ? -6 : 0);
      next.push({list:[...list,r],value,points,sum:sum+best,counts:newCounts,rests:newRests,
        floors:{...floors,[key]:(floors[key]||0)+1}});
    }
    if(!next.length) throw Error("No sequence at slot "+(j+1));
    beam=next.sort((a,b)=>b.value-a.value).slice(0,width);
  }
  return beam[0].list.slice(previous.length);
}
Object.assign(module.exports,{rank,shortlist});
// Find board-specific ideas before settling on the cast. A swap uses
// both home footprints. A parking move yields a cell to another bed
// before its owner leaves. A split puts another finish between two tucks.
function ideas(row) {
  const {level:l,pathMoves}=row, C=compile(l), log=events(C,pathMoves);
  const tests=new Map(), out=[], flat=l.map.join("");
  const home=C.start.map((p,i)=>p<0 ? [] : C.cover[i][p]);
  const name=i=>bedLayers(l)[i].color;
  const square=p=>String.fromCharCode(65+p%C.cols)+(1+Math.floor(p/C.cols));
  const direction=d=>d===1 ? "right" : d===-1 ? "left" : d>0 ? "down" : "up";
  const enter=(e,x)=>C.cover[e.i][e.np].includes(x) && !C.cover[e.i][e.p].includes(x);
  function add(kind,text,...tokens) {
    if(out.some(a=>a.kind===kind)) return;
    for(const t of tokens) {
      if(!tests.has(t)) tests.set(t,require("./quality").required(C,l.best,t));
      if(!tests.get(t)) return;
    }
    out.push({kind,text,tokens});
  }
  for(const [j,e] of log.entries()) {
    const {i,p,np,got,mask,nm,gone}=e, a=name(i), step='step.'+i+'.'+p+'.'+np;
    const way=direction(np-p);
    if(e.push) add("roll",a+" "+way+" "+square(np),'push.'+i+'.'+(np-p));
    if(gone && C.lower[i]!==undefined) {
      const b=C.lower[i], next=log.find(x=>x.i===b);
      if(next.got) add("wake",a+" "+square(np)+" "+name(b)+" "+direction(next.np-next.p),
        'wake.'+i+'.'+np,'step.'+b+'.'+next.p+'.'+next.np);
    }
    if(got>1) {
      const dots=C.cover[i][np].filter(x=>C.catAt[x]>=0 && (mask & (1<<C.catAt[x])));
      add("sweep",a+" "+dots.map(square).join("+"),"sweep."+i+"."+((nm^mask)&C.cats));
    }
    if(gone) {
      for(let b=0;b<C.nb;b++) if(b!==i && (mask&C.own[b]) && (mask&C.own[b])!==C.own[b])
        add("split",name(b)+" "+a,"split."+b+"."+i);
      const left=nm&C.cats, t=log.slice(j+1);
      if(t.length && t.length<=6 && row.closing>=3 && left.toString(2).replaceAll("0","").length>=3)
        add("dash",a+" "+t.filter(x=>x.got).map(x=>name(x.i).repeat(x.got)).join("")+" "+t.length,"last."+i+"."+(mask&C.cats));
    }
    if(e.delta>0) {
      const later=log.slice(j+1), next=later.find(x=>x.i!==i);
      if(next && later.indexOf(next)<3 && (next.mask&C.own[i])) {
        const x=home[i].find(x=>C.cover[i][p].includes(x)&&!C.cover[i][np].includes(x)&&enter(next,x));
        if(x!==undefined) add("park",a+" "+way+" "+name(next.i)+" "+square(x),step,"pass."+next.i+"."+i+"."+x);
      }
      if(got===0 && mask&C.own[i] && (mask&C.own[i])===C.own[i] && home[i].includes(p) && C.start[i]===p)
        add("away",a+" "+way+" "+square(p),step);
    }
    for(const x of C.cover[i][np]) if(enter(e,x)) {
      if(/[c<>^vA-Z]/.test(flat[x]) && (mask&C.own[i])===C.own[i])
        add("cross",a+" "+flat[x]+" "+square(x),"empty."+i+"."+x);
      if(C.gate[x]>=0 && gone && j===log.length-1) {
        const opener=log.find(o=>o.i===C.gate[x] && o.gone);
        const last="last."+i+"."+(mask&C.cats);
        add("gate",a+" "+square(x),last);
        if(opener) add("unlock",name(opener.i)+" "+a+" "+square(x),
          "last."+opener.i+"."+(opener.mask&C.cats),last);
      }
      const b=home.findIndex(h=>h.includes(x));
      if(b<0 || b===i) continue;
      const visit='visit.'+i+'.'+x;
      for(const y of home[i]) if(log.some(o=>o.i===b && enter(o,y)))
        add("swap",a+" "+square(x)+" "+name(b)+" "+square(y),visit,'visit.'+b+'.'+y);
      for(const o of log) if(o.i===i) for(const y of C.cover[i][o.np]) {
        const k=home.findIndex(h=>h.includes(y));
        if(k<0 || k===i || k===b || !enter(o,y)) continue;
        add("thread",a+" "+name(b)+square(x)+" "+name(k)+square(y),visit,'visit.'+i+'.'+y);
      }
    }
  }
  return out;
}
module.exports.ideas=ideas;


// Reorder whole slides without changing any individual bed's route.
// Move the end of an independent bed's run to just before the last tuck.
// Replaying the proposal catches dependencies on gates, keys and bunks.
function closePair(level, moves) {
  const C=compile(level);
  if(flow(C,moves).closing>=2) return moves;
  const log=events(C,moves), last=moves.at(-1)[0];
  for(let j=moves.length-3;j>=0;j--) {
    const {gone,i}=log[j];
    if(!gone || i===last) continue;
    for(const end of [moves.length-1,moves.length-2]) {
      for(let take=1;take<=3 && moves[j+1-take]?.[0]===i;take++) {
        const path=moves.slice(), run=path.splice(j+1-take,take);
        path.splice(end-take,0,...run);
        let q;
        try { q=route(level,path); }
        catch(error) {
          if(error.message.startsWith("Illegal slide")) continue;
          throw error;
        }
        if(q.first<=7 && q.wait<=10 && q.visits<=5 && q.longest<=11 &&
           q.tail<=9 && q.combo>=2 && flow(C,path).closing>=2) return path;
      }
    }
  }
  return moves;
}

// The final positions include hand edits and descendants of several
// searches. Keep the selected layouts once, in the chapter files. Never
// read the stored solutions, best counts or timers to solve a chapter.
function build(ch) {
  const file=path.join(__dirname,`chapter-${ch}.json`);
  const {levels}=JSON.parse(fs.readFileSync(file,"utf8"));
  if(levels.length!==25) throw Error("Incomplete chapter "+ch);
  const solutions=levels.map((level,i)=>{
    const slot=i+1, n=(ch-1)*25+slot;
    const result=solveFast(compile(level),58);
    if(result.d<0) throw Error("No verified route within 58 slides at "+n);
    const moves=closePair(level,tidy(level,result.path));
    route(level,moves);
    level.best=moves.length;
    level.time=timeFor(level.best,switchesOf(moves),ch,slot);
    return moves;
  });
  return {levels,solutions};
}
module.exports.build=build;
if(require.main===module) {
  const from=Number(process.argv[2]), to=Number(process.argv[3]||from);
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<73||to>100||from>to) throw Error("usage: node tools/new-levels.js 73 [100]");
  for(let ch=from;ch<=to;ch++) {
    const result=build(ch), file=path.join(__dirname,`chapter-${ch}.json`);
    fs.writeFileSync(file+'.tmp',JSON.stringify(result)); fs.renameSync(file+'.tmp',file);
  }
}
