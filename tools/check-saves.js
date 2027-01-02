"use strict";
// NODE_PATH as in run-selftest.js. Optional first and last seed, inclusive.
// Real game scripts, separate page globals, no browser storage or network.
const { page, read } = require("./run-selftest");
const vm = require("node:vm"), assert = require("node:assert/strict");
const solutions = require("./solutions.json");
const files = new Map();
const load = path => {
  if (!files.has(path)) files.set(path, read(path));
  return files.get(path);
};
function tab(store, random = Math.random, indexedDB, source = load, hold = false, writer) {
  const w = page({ style: { width: 375, height: 812 } }, source);
  w.indexedDB = indexedDB;
  if (writer) w.crypto = { randomUUID: () => writer };
  let frames = 2;
  Object.assign(w, { localStorage: store, solutions, random, requestAnimationFrame(fn) { if (frames-- > 0) fn(0); }, setInterval() {}, setTimeout() {} });
  const run = code => vm.runInContext(code, w);
  run("Math.random = random");
  w.runTags(source("index.html"));
  if (!hold) indexedDB?.drain();
  run("opening = null; S.music = S.sound = false");
  return run;
}
function invariant(before, after, action) {
  assert.equal(after.generation, before.generation);
  for (const i in before.stars) assert(after.stars[i] >= before.stars[i], "lost level " + (+i + 1));
  for (const k of ["hats", "necks", "cats"]) for (const id of before[k]) assert(after[k].includes(id), "lost " + id);
  for (const id of before.room.own) assert(after.room.own.includes(id), "lost " + id);
  assert(after.spent >= before.spent, "spent coins rolled back");
  assert(after.coins + after.spent >= before.coins + before.spent, "earned coins rolled back");
  if (action !== "buy") assert(after.coins >= before.coins, "balance dropped");
}
function storage(data = new Map()) {
  return {
    get length() { return data.size; }, key: i => [...data.keys()][i], getItem: k => data.get(k) ?? null,
    setItem(k, v) { if (this.full) throw Error("full"); data.set(k, String(v)); }, removeItem: k => data.delete(k)
  };
}
async function simulate(seed) {
  let state = seed;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = n => Math.floor(random() * n);
  const data = new Map();
  const store = storage(data);
  const tabs = [tab(store, random)];
  tabs[0]('S.setup = S.peekGift = S.shapesSeen = S.keepsakesSeen = true; screen = "home"; S.coins = 5000; for (let i = 0; i < 1225; i++) S.stars[i] = 3; save()');
  const key = tabs[0]("SAVE_KEY"), backup = tabs[0]("makeCode()");
  tabs.push(tab(store, random));
  const disk = () => JSON.parse(store.getItem(key));
  const win = `startLevel(1225 + Math.floor(random() * 4)); overlay = null;
    for (const [id, r, c] of solutions[levelIndex]) doStep(beds.find(b => b.id === id), r, c);
    if (overlay?.kind !== "win") throw Error("bad solution");
    goHome();`;
  // Shuffle two decks so every seed exercises every interruption. Leave
  // the other tab stale, including across a win, purchase or restore.
  const deck = "win win settings buy buy kill hide full wipe update restore".split(" ");
  const actions = deck.concat(deck), trace = [];
  // Flip a byte in each real primary. Even parseable mutations to keys,
  // counts, settings and the mark itself must be rejected.
  const bytes = Buffer.from(store.getItem(key));
  bytes[(Math.imul(seed, 2654435761) >>> 0) % bytes.length] ^= 1 + seed % 255;
  const damaged = bytes.toString();
  assert.equal(tabs[0]("storedSave(" + JSON.stringify(damaged) + ")"), null);
  const original = store.getItem(key);
  store.setItem(key, damaged);
  assert.equal(tabs[0]("starSum(loadSave())"), 3675);
  store.setItem(key, original);
  tabs[0]('saveNotice = ""');
  let before = disk();
  while (actions.length) {
    const [action] = actions.splice(pick(actions.length), 1), i = pick(2);
    const a = tabs[i], b = tabs[1 - i];
    trace.push(i + action);
    try {
      if (action === "settings") a('S.calm = !S.calm; S.player += "a"; save()');
      else if (action === "kill") tabs[i] = tab(store, random);
      else if (action === "hide") {
        a('S.shapes = !S.shapes; saveOnHide()');
        b("adoptNewSave()");
      } else if (action === "wipe") {
        data.clear();
        for (const run of [a, b]) run('window.dispatchEvent(new StorageEvent("storage", { key: null }))');
      } else {
        a("adoptNewSave()");
        assert(!a("overlay?.choices"), "unexpected conflict");
        if (action === "restore") {
          await a("useSave(readCode(" + JSON.stringify(backup) + "))");
          assert.equal(disk().generation, before.generation + 1);
          assert(a("makeCode()") === backup, "backup differed after restore");
        } else if (action === "buy") {
          a(`screen = "shop"; shopFilter(random() < .5 ? "hat" : "bedroom");
            { const nextBuy = shopList(S.shop.filter).find(q => !shopOwned(q) && !shopLocked(q) && q.kind !== "style");
            shopAction(nextBuy.id); } buyYes(); purchase = null; goHome();`);
          assert(disk().spent > before.spent, "purchase not recorded");
        } else if (action === "update") {
          if (await a("savedForUpdate()")) tabs[i] = tab(store, random);
        } else {
          store.full = action === "full";
          a(win);
          if (store.full) {
            a("updateToast(0); dismissToast()");
            assert(!await a("savedForUpdate()"), "unsafe reload");
            store.full = false;
            a("save()");
          }
          assert(disk().coins > before.coins, "win not recorded");
        }
      }
      const after = disk();
      if (action !== "restore") invariant(before, after, action);
      before = after;
    } catch (e) { throw Error(trace.join(" ") + " / " + e.message); }
  }
}
// Simultaneous free cats, independent changes, delete against stale edits,
// pagehide journals, actual restore and the same text as a backup file.
async function ownCatChecks() {
  const data = new Map();
  const store = storage(data);
  const a = tab(store, Math.random);
  a('S.setup=true; S.stars[1225]=3; S.hats=["bow"]; save()');
  const b = tab(store, Math.random);
  const create = (run, name) => run(`openMaker(); changeMaker({...maker.q,name:"${name}"}); saveMaker(); S.hero`);
  const first = create(a, "Ivy"), second = create(b, "Kit");
  assert.notEqual(first, second);
  const disk = () => JSON.parse(data.get(a("SAVE_KEY")));
  assert.deepEqual(Object.keys(disk().ownCats), [first, second]);
  a('openMaker(S.hero); changeMaker({...maker.q,fur:"Black"}); saveMaker(); pickHat("bow")');
  b('openMaker(S.hero); changeMaker({...maker.q,eyes:"Blue"}); saveMaker()');
  assert.equal(disk().ownCats[first].fur, "Black");
  assert.equal(disk().ownCats[second].eyes, "Blue");
  assert.equal(disk().wear[first][0], "bow");
  const rename = tab(store, Math.random);
  rename('openMaker(S.hero); changeMaker({...maker.q,name:"Kiki"}); saveMaker()');
  b('openMaker(S.hero); changeMaker({...maker.q,nose:"Dark"}); saveMaker()');
  assert.equal(disk().ownCats[second].name, "Kiki");
  assert.equal(disk().ownCats[second].nose, "Dark");
  const code = b("makeCode()");
  // Check both exports locally. These stubs cannot open the actual share sheet.
  const p = page({style:{width:390,height:844}},load);
  let shared, downloaded;
  let frames = 2;
  Object.assign(p, {localStorage:store, File, requestAnimationFrame(fn){if(frames-- > 0) fn(0);}, setTimeout(){}, setInterval(){}});
  p.navigator.canShare = ({files}) => files.length === 1;
  p.navigator.share = async ({files}) => { shared = files[0]; };
  p.runTags(load("index.html"));
  const run = source => vm.runInContext(source,p);
  run("S.sound=S.music=false; opening=null; saveToFile()");
  assert.equal(shared.type,"text/plain");
  const fileText = await shared.text();
  assert(fileText.includes(code));
  const make = p.document.createElement;
  p.document.createElement = tag => {
    const el = make(tag);
    if (tag === "a") Object.assign(el,{download:"",click(){downloaded=el.href;}});
    return el;
  };
  run("openGoodnight(); sendPicture(true)");
  assert.equal(shared.type,"image/png");
  const png = Buffer.from(await shared.arrayBuffer());
  assert.equal(png.readUInt32BE(16),1080);
  assert.equal(png.readUInt32BE(20),1350);
  run("sendPicture(false)");
  assert.equal(downloaded,"data:image/png;base64,"+png.toString("base64"));
  Object.assign(p.navigator,{standalone:true,userAgent:"iPhone"});
  downloaded = null;
  assert(run('sendPicture(false); render(); night.hold && nightImage.src === night.picture.toDataURL("image/png")'));
  assert.equal(downloaded,null);
  p.dispose();
  const stale = tab(store, Math.random);
  a('adoptNewSave(); pickCat("' + first + '"); openMaker(S.hero); deleteMaker()');
  stale(`S.ownCats["${first}"].name="Old"; S.ownCats["${second}"].name="Pip"; saveOnHide()`);
  b("adoptNewSave()");
  assert.deepEqual(disk().catGone,[first]);
  assert(!disk().ownCats[first] && !disk().wear[first] && disk().hero !== first);
  assert.equal(disk().ownCats[second].name, "Pip");
  assert(b('readCode(makeCode()).catGone.includes("' + first + '")'));
  await b("useSave(readCode(" + JSON.stringify(fileText) + "))");
  assert.equal(disk().stars[1225],3);
  assert.equal(disk().ownCats[first].fur, "Black");
  assert.equal(disk().ownCats[second].name, "Kiki");
  assert.equal(b('makeCode()'),code);
  const damaged = disk();
  damaged.ownCats[first] = { fur:"White", name:["bad"], eyes:{}, paws:null, tip:9, extra:"x".repeat(10000) };
  damaged.ownCats[second] = null;
  damaged.catGone = Array.from({length:1000},(_,i) => "cat-oldcat" + i);
  for (let i=0;i<80;i++) damaged.ownCats["cat-added"+i] = {fur:"Grey"};
  data.set(a("SAVE_KEY"), JSON.stringify(damaged));
  assert.equal(tab(store)("makeCode()"), code, "a damaged mark must fall back to the intact game");
  // Exercise the pre-integrity cleaner separately, with no newer spare.
  delete damaged.checksum; delete damaged.counts;
  const c = tab(storage(new Map([[a("SAVE_KEY"), JSON.stringify(damaged)]])), Math.random);
  assert(c('render(); S.hero==="k" && S.catGone.length===96 && Object.keys(S.ownCats).length===6 && JSON.stringify(S.ownCats).length < 2000'));
  assert.equal(c('S.stars[1225]'),3);

  const db = database("slow"), local = storage(), left = tab(local, Math.random, db);
  left('S.setup=true; S.shop.goal="moonlight"; save()');
  const empty = local.getItem(a("SAVE_KEY"));
  const ivy = create(left, "Ivy"), kit = create(left, "Kit");
  db.drain();
  const rightStore = storage(new Map([[a("SAVE_KEY"), empty]]));
  const third = create(tab(rightStore), "Pip");
  const right = tab(rightStore, Math.random, db);
  db.drain();
  assert.deepEqual(Object.keys(JSON.parse(db.raw).ownCats).sort(), [ivy,kit,third].sort());
  assert.equal(right("Object.keys(S.ownCats).length"), 3);
  right('pickCat("' + ivy + '"); openMaker(S.hero); deleteMaker()');
  db.drain();
  assert(JSON.parse(db.raw).catGone.includes(ivy));
  const denied = storage();
  denied.getItem = () => { throw Error("denied"); };
  const fallback = tab(denied, Math.random, db);
  db.drain();
  fallback('S.shop.goal="wizard"; save()'); db.drain();
  const reopen = tab(denied, Math.random, db);
  db.drain();
  assert.equal(reopen("S.shop.goal"), "wizard");
  assert.equal(reopen("Object.keys(S.ownCats).length"), 2);
  db.raw = empty;
  const pinOnly = tab(denied, Math.random, db);
  db.drain();
  assert.equal(pinOnly("S.shop.goal"), "moonlight");
  pinOnly("delete S.shop.goal; save()"); db.drain();
  assert.equal(JSON.parse(db.raw).shop.goal, undefined);
}
// Exercise the release writer itself. No checkout or network access.
function release(ref) {
  const git = "/Library/Developer/CommandLineTools/usr/bin/git", cache = new Map();
  return path => {
    if (!cache.has(path)) cache.set(path, require("node:child_process").execFileSync(require("node:fs").existsSync(git) ? git : "git",
      ["show", ref + ":" + path], { encoding: "utf8", maxBuffer: 8e6 }));
    return cache.get(path);
  };
}
const legacy46 = release("d574fa4"), legacy47 = release("7d8a850"), legacy48 = release("2abf221"), legacy49 = release("e861a1f");
// --midpoints [first last]: write with the shipped game, independently
// map its level number, then finish the actual Continue board in v50.
function midpoints(first = 1, last = 1800) {
  const { originalSlots } = require("./rhythm");
  const before = new Map(), after = new Map();
  const old = tab(storage(before), Math.random, undefined, legacy46), run = tab(storage(after));
  const oldKey = old("SAVE_KEY");
  old("window.routes = " + legacy46("tools/solutions.json"));
  let moved = 0, replaced = 0, both = 0, swipes = 0, bells = 0;
  for (let i = first - 1; i < last; i++) {
    before.clear(); after.clear();
    const j = i - i % 25 + originalSlots(1 + Math.floor(i / 25), true)[i % 25] - 1;
    const fresh = run("!!LEVELS[" + j + "].refit");
    moved += +(i !== j); replaced += +fresh; both += +(fresh && i !== j);
    old(`S = loadSave(); S.setup = S.peekGift = true; S.coins = 417; S.stars[1225] = 3;
      S.sound = S.music = false; startLevel(${i}); overlay = null;
      for (const [id,r,c] of routes[levelIndex].slice(0, Math.floor(routes[levelIndex].length / 2))) {
        undoStack.push(snapshot());
        if (!doStep(beds.find(b => b.id === id),r,c)) throw Error("v46 step " + levelIndex);
      }
      saveProgress(); if (!JSON.parse(localStorage.getItem(SAVE_KEY)).spot) throw Error("v46 write " + levelIndex)`);
    const raw = before.get(oldKey), spot = JSON.parse(raw).spot;
    after.set(oldKey, raw);
    assert.equal(run("needsArchive(legacyTurn())"), fresh, "archive request for " + (i + 1));
    const loaded = run(`boardVersion = null; saveNotice = "";
      if (!window.BOARDS46 && needsArchive(legacyTurn())) loadBoards46(() => {});
      import46(); S = loadSave(); checkBootSpots(spotVersion);
      S.shapes = !S.shapes; save(); S = loadSave(); JSON.stringify(S)`);
    const g = JSON.parse(loaded), msg = (i + 1) + " -> " + (j + 1);
    assert.equal(g.spot?.level, j, msg);
    assert.equal(g.coins, 417, msg);
    assert.equal(g.stars[1225], 3, msg);
    if (fresh || i !== j) assert.deepEqual(g.preservedSpots, [spot], msg);
    assert.deepEqual(g.spot.board, spot.board, msg);
    assert.deepEqual(g.spot.undo, spot.undo, msg);
    for (const field of ["opened", "freed", "purrs", "timeLeft", "snoozed", "usedPowerup", "timer", "hint", "guideIdx"])
      assert.deepEqual(g.spot[field], spot[field], msg + " " + field);
    if (fresh) assert.deepEqual(g.spot.original, require("./retired-levels.json")[j+1][0], msg);
    assert(run(`!!readRecord(localStorage.getItem(SAVE_KEY)) && !!JSON.parse(localStorage.getItem(SAVE_KEY)).counts`), msg);
    assert(run(`resumeSpot(); overlay = null;
      if (undoStack.length) {
        const prior = undoStack.at(-1);
        undo();
        if (slides !== prior.slides || !sameValue(snapshot().beds, prior.beds)) throw Error("Undo " + levelIndex);
      }
      for (const [id,r,c] of ${JSON.stringify(old("routes["+i+"]"))}.slice(slides))
        if (!doStep(beds.find(b => b.id === id),r,c)) throw Error("v50 step " + levelIndex);
      overlay?.kind === "win" && !!loadSave().stars[levelIndex]`), msg);
    const reward = j === 1225 ? 1 : (25 + ((j + 1) % 25 ? 0 : 50)) * (run("isGolden(levelIndex)") ? 2 : 1);
    assert(run("overlay.stars === 3 && S.coins === 417 + " + reward + " && !loadSave().spot"), msg + " reward");

    // A second turn from the same midpoint, this time spending every
    // available wall/lock helper with the actual shipped writer.
    if (!old("hasWalls() || anythingShut()")) continue;
    const [swipe, bell] = old(`(() => {
      const swipe = hasWalls(), bell = anythingShut();
      S.pu.bell = S.pu.swipe = 1;
      if (bell) useBell();
      if (swipe) {
        const r = walls.findIndex(row => row.includes(true));
        useSwipe(); swipeWall(r, walls[r].indexOf(true));
      }
      return [swipe, bell];
    })()`);
    swipes += +swipe; bells += +bell;
    after.clear(); after.set(oldKey, before.get(oldKey));
    assert(run(`import46(); S = loadSave(); resumeSpot(); overlay = null; undo();
      usedPowerup && freed === ${bell} && openedWalls.length === ${+swipe} &&
      openedWalls.every(([r,c]) => !walls[r][c]) && (!freed || !floorCats.flat().some(c => c?.gate)) &&
      S.pu.bell === ${+!bell} && S.pu.swipe === ${+!swipe} && levelIndex === ${j} &&
      slides === ${spot.undo.at(-1)?.slides ?? spot.board.slides}`), msg + " helper Undo");
    assert(run(`for (const [id,r,c] of ${JSON.stringify(old("routes["+i+"]"))}.slice(slides))
        if (!doStep(beds.find(b => b.id === id),r,c)) throw Error("helper step " + levelIndex);
      overlay?.kind === "win" && !overlay.perfect && overlay.coins === ${reward}`), msg + " helper reward");
  }
  console.log({ first, last, moved, replaced, both, swipes, bells });
}
// Swap only the catalog and its boot checksum, in memory. Keep both
// writers and all storage formats real. Override the ref for later drafts.
function withCatalog(draft) {
  const data = draft("levels-data.js");
  const levels = vm.runInNewContext(data+";window.LEVELS",{window:{}});
  const hash = legacy48("js/core.js").match(/function layoutHash\(value\) \{[\s\S]*?\n}/)[0];
  const id = vm.runInNewContext(hash+";layoutHash(levels)>>>0",{levels});
  return source => path => path === "levels-data.js" ? data : path === "js/core.js" ?
    source(path).replace(/const MAX_CHAPTERS = \d+;/,"const MAX_CHAPTERS = "+levels.length/25+";").replace(/const CATALOG_ID = \d+;/,"const CATALOG_ID = "+id+";") : source(path);
}
function fresh48(first = 1801, last = 2200, ref = "7f061fd") {
  const draft = ref==="local" ? load : release(ref);
  const catalog = withCatalog(draft), before = new Map(), after = new Map();
  const old = tab(storage(before), Math.random, undefined, legacy48);
  const reference = tab(storage(after), Math.random, undefined, catalog(legacy48));
  const now = tab(storage(after), Math.random, undefined, catalog(load));
  const routes = JSON.parse(draft("tools/solutions.json"));
  const key = old("SAVE_KEY"), accepted = {spot:0,dailySpot:0,preservedSpots:0};
  old("window.routes = "+legacy48("tools/solutions.json"));
  const versions = "JSON.stringify(LEVELS.slice(0,1800).map((_,i)=>spotVersion(i)))";
  assert.equal(now(versions),old(versions));
  // A wall removed away from the cats is a different board that
  // still passes cleanSpot. Exercise the real fallback as well.
  const shipped = withCatalog(legacy48);
  const compatible = [legacy48,load].map(source => tab(storage(after), Math.random, undefined,shipped(source)));
  const removeWall = `const level49=LEVELS[1800], row49=level49.map.findIndex(r=>r.includes("#"));
    level49.map[row49]=level49.map[row49].replace("#",".");`;
  for(const open of compatible) open(removeWall);
  const reopen = 'boardVersion=null; S=loadSave(); checkBootSpots(spotVersion);';
  for (let n=first; n<=last; n++) {
    before.clear();
    old(`S=loadSave(); S.setup=S.peekGift=true; S.coins=777; S.stars[1225]=3; S.sound=S.music=false;
      S.notes=[87]; S.chests=[87]; S.pu.bell=5; S.daily.day=todayKey(); S.daily.pick=${n-1};
      startLevel(${n-1},false,false,true); overlay=null;
      for(const [id,r,c] of routes[levelIndex].slice(0,Math.floor(routes[levelIndex].length/2))) {
        pushUndo(snapshot());
        if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error("v48 move at " + (levelIndex+1));
      }
      saveProgress(); window.midpoint=S.spot;`);
    assert(old("midpoint.board.slides>0 && midpoint.level==="+(n-1)));
    for (const slot of Object.keys(accepted)) {
      if (slot==="dailySpot") old("delete S.spot; S.dailySpot={...midpoint,daily:true,day:todayKey()};save()");
      if (slot==="preservedSpots") old("delete S.dailySpot; S.preservedSpots=[midpoint];save()");
      const raw = before.get(key), written = JSON.parse(raw);
      assert(written[slot] && written.later[slot==="dailySpot"?"dailySpot":"spot"]);
      const check = 'JSON.stringify((({spot,dailySpot,preservedSpots,...rest})=>rest)(S))';
      const expected = old("S=loadSave();"+check);
      assert(old("!!(S.spot||S.dailySpot)"),slot+" invalid fixture "+n);
      if(n===1801) {
        after.clear(); after.set(key,raw);
        assert(compatible[0](reopen+"!!(S.spot||S.dailySpot)"),slot+" collision");
        assert(compatible[1](reopen+"!S.spot && !S.dailySpot"),slot+" wrong map");
      }
      after.clear(); after.set(key,raw);
      accepted[slot] += +reference(reopen+"!!(S.spot||S.dailySpot)");
      after.clear(); after.set(key,raw);
      assert.deepEqual(JSON.parse(now(reopen+check)), JSON.parse(expected), slot+" progress "+n);
      assert(now("!S.spot && !S.dailySpot && !saveBlocked"), slot+" stale "+n);
      assert(now(`screen="home"; startLevel(${n-1},${slot==="dailySpot"}); overlay=null;
        L===LEVELS[${n-1}] && slides===0 && !undoStack.length`), slot+" fresh "+n);
      if(slot==="spot") assert(now(`for(const [id,r,c] of ${JSON.stringify(routes[n-1])})
        if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error("new route "+(levelIndex+1));
        overlay?.kind==="win" && S.coins===777+overlay.coins && S.stars[levelIndex]===3`), "win "+n);
    }
  }
  console.log({ref,first,last,accepted});
}
// Exercise the shipped 49 or current writer and the current reader with real half-solved
// boards, including the Daily and a campaign attempt parked by another page.
function checkContinues(writer, first, last) {
  const before=new Map(), after=new Map();
  const old=tab(storage(before), Math.random, undefined, writer), now=tab(storage(after));
  const key=old("SAVE_KEY");
  assert.equal(key,"dropthebean.save.v3");
  old("window.routes="+writer("tools/solutions.json"));
  const changed=[];
  for (let n=first; n<=last; n++) {
    const i=n-1, board="JSON.stringify(LEVELS["+i+"])";
    const polished=old(board)!==now(board);
    if (polished) changed.push(n);
    before.clear();
    old(`S=loadSave(); S.setup=S.peekGift=true; S.coins=777; S.stars[1225]=3; S.sound=S.music=false;
      S.notes=[87]; S.chests=[87]; S.pu.bell=5; S.daily.day=todayKey(); S.daily.pick=${i};
      startLevel(${i},false,false,true); overlay=null;
      for(const [id,r,c] of routes[levelIndex].slice(0,Math.floor(routes[levelIndex].length/2))) {
        pushUndo(snapshot());
        if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error("move at " + (levelIndex+1));
      }
      saveProgress(); window.halfSpot=S.spot;`);
    const midway=old("halfSpot.board.slides");
    assert(midway>0);
    for (const slot of ["spot","dailySpot","preservedSpots"]) {
      if(slot==="dailySpot") old("delete S.spot; S.dailySpot={...halfSpot,daily:true,day:todayKey()};save()");
      if(slot==="preservedSpots") old("delete S.dailySpot; S.preservedSpots=[halfSpot];save()");
      const raw=before.get(key);
      assert(JSON.parse(raw)[slot]);
      after.clear(); after.set(key,raw);
      const view='JSON.stringify((({spot,dailySpot,preservedSpots,...rest})=>rest)(S))';
      const expected=old("S=loadSave();"+view);
      const active=slot==="dailySpot"?"S.dailySpot":"S.spot";
      const spot='JSON.stringify(['+active+'?.board,'+active+'?.undo])';
      assert.deepEqual(JSON.parse(now("boardVersion=null; S=loadSave(); checkBootSpots(spotVersion);"+view)),
        JSON.parse(expected),slot+" progress "+n);
      assert(!now("saveBlocked"));
      assert.equal(now(spot),old(spot),slot+" board and Undo "+n);
      now("screen='home';resumeBoard("+active+");overlay=null");
      assert.equal(now("JSON.stringify(L)"),old(board),slot+" layout "+n);
      assert.equal(now("slides"),midway);
      if(slot==="spot") {
        if (polished) {
          // Reopen after a new save, when the original map is coming from
          // stored data instead of being attached by the upgrade.
          assert(now("saveProgress();S=loadSave();resumeSpot();overlay=null;slides==="+midway));
          assert.equal(now("JSON.stringify(L)"),old(board),"second Continue "+n);
          assert.equal(now("undoStack.length"),midway);
        }
        const route=old("JSON.stringify(routes["+i+"].slice("+midway+"))");
        assert(now(`for(const [id,r,c] of ${route})
          if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error("resume "+(levelIndex+1));
          overlay?.kind==="win" && S.coins===777+overlay.coins && S.stars[levelIndex]===3`), "win "+n);
        assert(now(`startLevel(${i},false,false,true); L===LEVELS[${i}] && !slides && !undoStack.length`));
      }
    }
  }
  assert(changed.length<=(writer===legacy49 ? 50 : 0));
  console.log({first,last,changed});
}
const setup = `S.setup = S.peekGift = S.shapesSeen = S.keepsakesSeen = true; screen = "home";
  S.coins = 5000; for (let i = 0; i < 1225; i++) S.stars[i] = i < 75 ? 2 : 3; save()`;
const finish = `for (const [id, r, c] of solutions[levelIndex]) doStep(beds.find(b => b.id === id), r, c);
  if (overlay?.kind !== "win") throw Error("bad solution"); goHome()`;
// Carry one save across the old season ending and two new seasons. Unlike
// the isolated level replays, rewards and chapter portraits accumulate.
function campaign() {
  const store=storage(), old=tab(store, Math.random, undefined, legacy49);
  old(`S.setup=S.peekGift=S.keepsakesSeen=S.shapesSeen=true;
    S.timer=S.music=S.sound=false; S.coins=5736;
    for(let i=0;i<1999;i++) S.stars[i]=3;
    for(let c=0;c<79;c++) {
      S.chests.push(c); S.notes.push(c); S.mem[c]=[S.hero,catName(S.hero),S.hat,S.neck];
    }
    save()`);
  let run=tab(store), coins=5736;
  for(let i=1999;i<2500;i++) {
    assert.equal(run("nextUnsolved()"),i);
    assert.equal(run("S.coins"),coins);
    run("startLevel("+i+",false,false,true);overlay=null;"+finish);
    assert.equal(run("S.stars["+i+"]"),3);
    assert(run("S.coins")>coins);
    if((i+1)%25===0) {
      const chapter=(i+1)/25, c=chapter-1;
      assert(run("overlay?.kind==='note' && overlay.n==="+c+" && chestReady(overlay.n)"));
      run("closeNote()");
      assert.equal(run("overlay?.kind==='complete'"),i===2499);
      run("overlay=null;openChest("+c+");claimChest(overlay);overlay=null");
      coins=run("S.coins");
      run=tab(store);
      assert.equal(run("totalStars()"),3*(i+1));
      assert.equal(run("S.coins"),coins);
      assert(run(`[S,readCode(makeCode())].every(g=>g &&
        g.coins===${coins} && g.notes.length===${chapter} && g.chests.length===${chapter} &&
        Object.keys(g.mem).length===${chapter} && Object.keys(g.stars).length===${i+1} &&
        Object.values(g.stars).every(s=>s===3))`),"chapter "+chapter+" backup");
      console.log("Chapter",chapter,"reopened with",run("totalStars()"),"stars and",coins,"coins");
    } else coins=run("S.coins");
  }
}
function database(mode) {
  const jobs = [], db = {
    attempts: new Map(),
    drain() { while (jobs.length) jobs.shift()(); },
    open() {
      if (mode === "throws") throw Error("disabled");
      const open = {};
      jobs.push(() => {
        if (mode === "denied") return open.onerror();
        open.result = {
          close() {}, createObjectStore() { db.created = true; },
          transaction(name, access) {
            assert.equal(access, "readwrite");
            const tx = { objectStore: () => ({
              get() {
                const get = {};
                jobs.push(() => {
                  get.result = db.raw;
                  get.onsuccess();
                  if (mode === "quota") tx.onabort(); else tx.oncomplete();
                });
                return get;
              },
              openCursor() {
                const request = {}, entries = [...db.attempts];
                function next() {
                  if (!entries.length) return;
                  const [key,value] = entries.shift();
                  request.onsuccess({target:{result:{ key, value, continue: next, delete: () => db.attempts.delete(key) }}});
                }
                jobs.push(next);
                return request;
              },
              delete(key) { db.attempts.delete(key); },
              put(raw, key) {
                if (mode === "quota") throw Error("quota");
                if (key === 0) db.raw = raw; else db.attempts.set(key, raw);
              }
            }) };
            return tx;
          }
        };
        if (!db.created) open.onupgradeneeded();
        open.onsuccess();
      });
      return open;
    }
  };
  return db;
}
async function audit() {
  // 1. A v46 win cannot be acknowledged. Its hide journal can still
  // rescue the turn as soon as storage accepts writes again.
  const phone = storage(), old = tab(phone, Math.random, undefined, legacy46);
  old(setup);
  const key = tab(storage())("SAVE_KEY"), best = key + ".best", good = key + ".good";
  phone.full = true;
  old("startLevel(1225); overlay = null;" + finish);
  assert.equal(old("totalStars()"), 3603);
  old('document.hidden = true; document.dispatchEvent(new Event("visibilitychange"))');
  assert(!old("saveKeys(pendingPrefix).length"), "full v46 storage unexpectedly wrote a journal");
  phone.full = false;
  old('document.dispatchEvent(new Event("visibilitychange"))');
  assert.equal(old("saveKeys(pendingPrefix).length"), 1);
  old('window.dispatchEvent(new Event("pagehide"))');
  assert.equal(old("saveKeys(pendingPrefix).length"), 1);
  assert.equal(tab(phone)("totalStars()"), 3603);

  // 2. Regression even without a checksum. Neither a settings edit
  // nor a higher revision is evidence that the missing wins are stale.
  const game = storage(), a = tab(game);
  a(setup);
  const pristine = game.getItem(key), full = JSON.parse(pristine);
  assert.deepEqual(full.counts, [1225, 3600, 0]);
  for (const marked of [false, true]) for (const empty of [false, true]) {
    const copy = JSON.parse(pristine);
    if (empty) copy.stars = {}; else delete copy.stars[512];
    copy.revision += 5;
    if (!marked) { delete copy.counts; delete copy.checksum; }
    const broken = JSON.stringify(copy);
    game.setItem(key, broken); game.setItem(good, pristine); game.removeItem(best);
    const b = tab(game);
    assert.equal(b("totalStars()"), 3600);
    assert(!b("overlay?.choices"));
    assert(b("S.calm = !S.calm; save()"));
    assert.equal(game.getItem(key + ".broken"), broken);
    for (const slot of [key, good, best]) assert.equal(JSON.parse(game.getItem(slot)).counts[0], 1225);
  }
  const legacy = storage();
  const earlier = { revision: 1, coins: 100, stars: { 0: 3 } };
  legacy.setItem(good, JSON.stringify(earlier));
  legacy.setItem(key, JSON.stringify({ ...earlier, revision: 2, coins: 80, pu: { treat: 2 } }));
  assert(tab(legacy)("S.coins === 80 && S.pu.treat === 2 && !overlay"));
  const bestBefore = game.getItem(best);
  const live = tab(game);
  live("S.shapes = !S.shapes; save()");
  assert.equal(game.getItem(best), bestBefore);
  live("S.stars[1225] = 3; save()");
  assert.equal(JSON.parse(game.getItem(best)).counts[1], 3603);
  for (const slot of [key, good]) game.setItem(slot, "{");
  assert.equal(tab(game)("totalStars()"), 3603);

  // 3. Interrupt the lock, hide and damage all regular copies. An
  // older restore must see the pending win before it can replace it.
  const interrupted = storage(), writer = tab(interrupted);
  writer(setup);
  writer(`window.older = readCode(makeCode());
    for (let i = 1100; i < 1225; i++) delete older.stars[i];
    startLevel(1225); overlay = null;
    navigator.locks = { request: () => new Promise(() => {}) };` + finish + "; saveOnHide()");
  assert.equal(writer("saveKeys(pendingPrefix).length"), 1);
  for (const slot of [key, good, best]) interrupted.setItem(slot, "{bad");
  const older = writer("makeCode(older)");
  const recover = tab(interrupted);
  assert.equal(recover("totalStars()"), 3603);
  assert.equal(recover("starSum(loadSave())"), 3603);
  assert(!recover("saveBlocked"));
  // A pending write arriving after the card was drawn invalidates it.
  recover("window.older = readCode(" + JSON.stringify(older) + ")");
  recover(`screen = "backup"; overlay = { kind: "loadsave", t: 1, got: older };
    const base = saveBody(S), body = saveBody({ ...S, stars: { ...S.stars, 1226: 3 } });
    localStorage.setItem(pendingPrefix + "late", JSON.stringify({ base, body }))`);
  await recover("useSave(overlay.got)");
  assert.equal(recover("totalStars()"), 3606);
  assert(recover("overlay?.error || overlay?.choices"));

  // 4. Idle, focus, pageshow and hide retry the whole dirty game.
  for (const event of ["idle", "focus", "pageshow", "pagehide"]) {
    const store = storage(), run = tab(store);
    run(setup); store.full = true;
    for (let n = 1225; n <= 1227; n++) run("startLevel(" + n + "); overlay = null;" + finish + "; updateToast(0); dismissToast()");
    assert(run("saveWarned"));
    assert(!await run("savedForUpdate()"));
    store.full = false;
    if (event === "idle") run("checkStorage()");
    else run('window.dispatchEvent(new Event("' + event + '"))');
    if (event !== "pagehide") assert(!run("saveWarned"));
    assert.equal(tab(store)("totalStars()"), 3609);
  }
  // 5. Finish the last move after another tab restores. The rejected
  // generation must remain playable from the comparison, even on reboot.
  const shared = storage(), left = tab(shared);
  left(setup);
  const right = tab(shared);
  left(`startLevel(1225); overlay = null;
    const steps = solutions[levelIndex];
    for (const [id, r, c] of steps.slice(0, -1)) doStep(beds.find(b => b.id === id), r, c);
    press = { id: 1 }`);
  right("adoptNewSave()");
  await right("useSave(readCode(makeCode()))");
  left(`{ const [id,r,c] = steps.at(-1); doStep(beds.find(b => b.id === id), r, c); }
    press = null; goHome(); adoptNewSave()`);
  assert(left("overlay?.choices?.some(g => starSum(g) === 3603)"));
  const reopened = tab(shared);
  assert(reopened("overlay?.choices?.some(g => starSum(g) === 3603)"));
  await reopened("useSave(overlay.choices.find(g => starSum(g) === 3603))");
  assert.equal(tab(shared)("totalStars()"), 3603);

  // 6-8. Quarantine, bounded search through a misleading name, and
  // a corrected clock including a backup and a second jump forward.
  const test = tab(storage());
  test(setup);
  test(`localStorage.setItem(pendingPrefix + "bad", "{bad"); adoptNewSave(); updateToast(0); dismissToast()`);
  assert(test('saveKeys(SAVE_KEY + ".damaged.").some(k => localStorage.getItem(k) === "{bad")'));
  assert(await test("savedForUpdate()"));
  const start = performance.now();
  assert.equal(test('readCode("BEAN-0000-".repeat(800))'), null);
  assert(performance.now() - start < 250, "slow malformed input");
  assert.equal(test(`S.player = "BEAN-a-0061"; readCode(S.player + "\\n" + makeCode()).player`), "BEAN-a-0061");
  assert.equal(test(`{ const fake = b64(new TextEncoder().encode('{"v":2}'));
    readCode("BEAN-" + fake + "-" + codeSum(fake) + " " + makeCode()).player; }`), "BEAN-a-0061");
  test(`const Real = Date; window.day = "2026-12-27";
    window.Date = class extends Real { constructor(...args) { super(...(args.length ? args : [day + "T12:00:00"])); } }`);
  for (const [day, pay] of [["2026-12-27", true], ["2027-12-28", true], ["2026-12-27", false],
    ["2026-12-28", true], ["2027-12-28", false], ["2026-12-28", false], ["2026-12-29", true]]) {
    assert.equal(test('window.day = "' + day + '"; markDaily()'), pay);
    test("S = readCode(makeCode())");
  }
  assert.equal(test("S.gift.waiting"), 4);

  for (const mode of ["missing", "throws", "denied", "quota", "present", "slow"]) {
    const db = mode === "missing" ? undefined : database(mode);
    const store = storage(), run = tab(store, Math.random, db);
    run(setup);
    if (mode !== "slow") db?.drain();
    assert(run("S.stars[1225] = 3; save() && !saveWarned && !saveWriters"));
    db?.drain();
    assert(!run("saveWarned || saveNotice"));
    if (!["present", "slow"].includes(mode)) continue;
    assert.equal(db.raw, store.getItem(best));
    const saved = db.raw;
    const denied = storage();
    denied.getItem = () => { throw Error("denied"); };
    const offline = tab(denied, Math.random, db);
    db.drain();
    assert.equal(offline("totalStars()"), 3603);
    offline("S.stars[1226] = 3; save()");
    db.drain();
    assert.equal(JSON.parse(db.raw).counts[1], 3606);
    db.raw = saved;
    const full = storage();
    full.full = true;
    const noSpace = tab(full, Math.random, db);
    db.drain();
    assert.equal(noSpace("totalStars()"), 3603);
    full.full = false;
    noSpace("checkStorage()"); db.drain();
    assert.equal(tab(full)("totalStars()"), 3603);
    db.raw = "{";
    tab(store, Math.random, db); db.drain();
    assert.equal(db.raw, saved);
    const lost = storage(), rescue = tab(lost, Math.random, db, load, true);
    assert(rescue("!levelsReady && !save() && !makeCode()"));
    assert.equal(rescue("totalStars()"), 0);
    db.drain();
    assert.equal(rescue("totalStars()"), 3603);
    assert.equal(tab(lost)("totalStars()"), 3603);
    const slow = tab(lost, Math.random, db);
    await slow("useSave({ ...freshSave(), setup: true })");
    db.drain();
    assert.equal(slow("totalStars()"), 0);
    assert.equal(JSON.parse(db.raw).counts[1], 0);
    assert.equal(JSON.parse(db.raw).generation, 1);
  }
  console.log("Save audit reproductions passed");
}

// Hold the real startup callbacks, including the two bounded fallbacks.
function delayedPage(store, db, lateLock = false, random = Math.random, source = load) {
  const w = page({ style: { width: 375, height: 812 } }, source), timers = [], locks = [];
  let frames = 2;
  Object.assign(w, { localStorage: store, indexedDB: db, solutions, random,
    requestAnimationFrame(fn) { if (frames-- > 0) fn(0); }, setInterval() {},
    setTimeout(fn, ms) { timers.push({fn, ms}); } });
  if (lateLock) w.navigator.locks = { request: (name, work) => new Promise(resolve => locks.push(() => resolve(work()))) };
  const run = code => vm.runInContext(code, w);
  run("Math.random = random");
  w.runTags(source("index.html"));
  for (const ms of [1200, 2000]) timers.find(t => t.ms === ms)?.fn();
  run("opening = null; S.music = S.sound = false");
  return { run, grant() { while (locks.length) locks.shift()(); } };
}
const stepsTo = n => `for (const [id,r,c] of solutions[levelIndex].slice(slides,${n})) {
  pushUndo(snapshot());
  if (!doStep(beds.find(b=>b.id===id),r,c)) throw Error("invalid turn");
} saveProgress(true);`;
const startBoard = `S.setup=S.peekGift=S.shapesSeen=S.keepsakesSeen=true; S.coins=5736;
  S.twists=TWISTS.map((_,i)=>i); startLevel(1225); overlay=null;`;

// --mixed [first last]. Reopen a randomly selected crash image, never a
// graceful pagehide. The oracle is the game she played, not a save ranking.
async function mixed(first = 1, last = 1000) {
  const initial = new Map(), base = tab(storage(initial));
  base('S.stars[0]=3; S.stars[17]=2;'+startBoard+stepsTo(3));
  const key = base("SAVE_KEY");
  let normal = 0, forks = 0, cuts = 0;
  for (let seed = first; seed <= last; seed++) {
    let state = Math.imul(seed, 2654435761);
    const random = () => (state = (Math.imul(state,1664525)+1013904223)>>>0) / 4294967296;
    const pick = n => Math.floor(random()*n);
    const data = new Map(initial), store = storage(data), db = database();
    db.raw = data.get(key);
    const mode = ["late", "missing", "ready"][pick(3)], lock = !!pick(2), full = !!pick(2);
    const concurrent = !!pick(2), restore = !pick(5), trace = { seed, mode, lock, full, concurrent, restore };
    try {
      const a = tab(store, random, db), images = [];
      const stateOf = run => JSON.parse(run("JSON.stringify(S)"));
      const capture = games => images.push([new Map(data), db.raw, new Map(db.attempts), games]);
      const open = () => {
        const idb = mode === "missing" ? undefined : db;
        const p = delayedPage(store, idb, lock, random);
        if (mode === "ready") db.drain();
        return p;
      };
      let other = concurrent && open();
      // One writer can be stranded on the mirror. Its sibling may
      // have read the same parent before the purchase or restore.
      store.full = full && !restore;
      const play = (run, id, win, bell, n, others = []) => {
        // Before the first durable write the only copy can be in RAM.
        // Require a warning there, and sample again after the transaction.
        const checkpoint = () => {
          if (store.full) {
            assert(run("saveWarned"));
            if (run !== a) return; // its late read is still in the queue
            db.drain();
          }
          capture([...others, stateOf(run)]);
        };
        if (id) {
          run('screen="shop"; shopFilter("hat"); shopAction("'+id+'"); buyYes(); purchase=null;');
          assert(run('S.hats.includes("'+id+'")'));
          checkpoint();
        }
        run("resumeSpot(); overlay=null;");
        if (bell && !run("freed")) { run("useBell(); buyYes()"); checkpoint(); }
        const end = win ? solutions[1225].length : n, from = run("slides");
        if (end > from+1) {
          run(stepsTo(from + 1 + pick(end - from - 1)));
          checkpoint();
        }
        run(stepsTo(end));
        assert(run((win ? "S.stars[1225]>0" : "slides==="+n)+(!bell ? "" : " && freed")));
        return stateOf(run);
      };
      const earned = play(a, "bow", !pick(3), !!pick(2), 5+pick(5));
      db.drain();
      capture([earned]);
      if (restore) {
        await a("useSave(readCode(makeCode()))");
        assert.equal(a("S.generation"), 1);
        // Only the unfinished board is intentionally absent from the code.
        const restored = { ...earned, spot:null, dailySpot:null };
        capture([restored]);
        db.drain();
        capture([restored]);
      }
      store.full = false;
      other ||= open();
      const {run, grant} = other;
      const before = stateOf(run);
      const stale = !before.hats.includes("bow") || before.generation !== a("S.generation");
      const action = pick(6);
      trace.action = action;
      const latest = [stateOf(a)];
      if (action && before.spot) {
        if (!stale) latest.pop();
        store.full = trace.secondFull = mode !== "missing" && run("provisional") && !pick(3);
        const item = action <= 3 ? "cap" : "";
        latest.push(play(run, item, action === 1 || action === 4, action === 2 || action === 5, 10+pick(5), latest));
        if (store.full) {
          assert(run("saveWarned"));
          db.drain(); // wait for the independent IndexedDB journal to be durable
          store.full = false;
        }
      } else run("S.calm=!S.calm;save()");
      // Each write/removal is a possible hard stop, including between
      // protecting the two originals and replacing the primary.
      capture(latest);
      for (const op of ["setItem", "removeItem"]) {
        const write = store[op];
        store[op] = (...args) => { write.apply(store,args); capture(latest); };
      }
      if (pick(2)) { grant(); capture(latest); }
      db.drain(); capture(latest); grant(); await Promise.resolve(); db.drain();
      capture(latest);
      if (latest.length === 1) assert(!run("overlay?.choices"), "question in normal play");
      const cut = pick(images.length);
      trace.cut = [cut,images.length];
      if (cut < images.length-1) cuts++;
      const [disk, raw, attempts, expected] = images[cut], restoredDB = database();
      restoredDB.raw = raw; restoredDB.attempts = attempts;
      const boot = tab(storage(disk), random, restoredDB);
      const choices = JSON.parse(boot("JSON.stringify(overlay?.choices || [S])"));
      const board = p => p ? [p.level, p.board, p.freed, p.opened, p.usedPowerup] : null;
      for (const game of expected) {
        const found = choices.some(g => g.coins === game.coins && g.spent === game.spent &&
          Object.keys(game.stars).every(k => g.stars[k] >= game.stars[k]) &&
          game.hats.every(id => g.hats.includes(id)) && g.pu.bell === game.pu.bell &&
          ["spot","dailySpot"].every(k => JSON.stringify(board(g[k])) === JSON.stringify(board(game[k]))));
        assert(found, "lost turn " + JSON.stringify([game.coins,game.hats,game.spot?.board.slides,game.spot?.freed])+
          " in "+JSON.stringify(choices.map(g=>[g.coins,g.hats,g.spot?.board.slides,g.spot?.freed])));
      }
      if (expected.length === 1) {
        normal++;
        assert(!boot("overlay?.choices"), "question after normal play");
      } else forks++;
    } catch (e) { throw Error(JSON.stringify(trace)+" "+e.message); }
  }
  console.log("Mixed", first, last, {normal, forks, cuts});
}

// Compare the outcome of each cut with the shipped writer on the same
// puzzle. Charge two bytes per UTF-16 unit, including keys and spares.
function storage48() {
  const key="dropthebean.save.v3", bytes = data => {
    let count=0;
    for(const [k,v] of data) count+=2*(k.length+v.length);
    return count;
  };
  function win(source,i,route,free,kill) {
    const data=new Map(), s=storage(data), db=database(free?"denied":"present");
    const a=tab(s,()=>.42,db,source,false,"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    a(setup+`;S.twists=TWISTS.map((_,i)=>i); solutions={${i}:${JSON.stringify(route)}};
      startLevel(${i});overlay=null;`+stepsTo(route.length-1));
    db.drain();
    const limit=bytes(data)+1024*free;
    const set=s.setItem;
    s.setItem=function(k,v) {
      if(bytes(new Map(data).set(k,v))>limit) throw Error("quota");
      set.call(this,k,v);
    };
    if(!free) s.full=true;
    if(kill) a("navigator.locks={request:()=>new Promise(()=>{})}");
    assert(a(`doStep(beds.find(b=>b.id===${route.at(-1)[0]}),${route.at(-1).slice(1)});
      overlay?.kind==="win" && S.stars[levelIndex]===3 && !S.spot`));
    db.drain();
    if(kill) assert(a("saveWriters>0"));
    const cut={warn:a("saveWarned"),pending:a("saveKeys(pendingPrefix).length")};
    if(!free) {
      assert(!JSON.parse(data.get(key)).stars[i]);
      assert(JSON.parse(db.raw).stars[i] || db.attempts.size);
      s.full=false; s.setItem=set;
    }
    const b=tab(s,()=>.42,db,source);
    return {...cut, ...JSON.parse(b(`JSON.stringify({stars:S.stars[${i}],total:totalStars(),coins:S.coins,pu:S.pu,
      slides:S.spot?.board.slides,blocked:saveBlocked,warned:saveWarned,notice:saveNotice||toastMsg?.text||""})`))};
  }
  const pinned=release("7f061fd"), draft=JSON.parse(pinned("tools/solutions.json"));
  for(const [n,source,route] of [[1230,x=>x,solutions[1229]],
      [1803,withCatalog(load),solutions[1802]],[1803,withCatalog(pinned),draft[1802]]]) {
    for(const [free,kill] of [[128,false],[256,false],[128,true],[256,true],[0,false]]) {
      const expected=win(source(legacy48),n-1,route,free,kill);
      const actual=win(source(load),n-1,route,free,kill);
      console.log(n,route.length,"moves",free,kill?"kill":"settled",actual.stars||"last move",actual.notice);
      assert.deepEqual(actual,expected);
      if(kill && !actual.pending) {
        assert(actual.warn);
        assert.equal(actual.slides,route.length-1);
      } else assert.equal(actual.stars,3);
      if(!free) assert.equal(actual.notice,"Opened your last good save.");
    }
  }
}

// Reference timing, active buttons and earned rewards come from the
// shipped game, including the tap during the picture pause.
function brokenPictures() {
  function trace(source,fault) {
    const run=tab(storage(),()=>.42,undefined,source);
    const result=[];
    for(const calm of [false,true]) for(const tap of [false,true]) {
      run(`S.setup=S.peekGift=S.shapesSeen=true; S.calm=${calm};
        startLevel(1229,false,false,true); overlay=null; fade=0; introT=9; render();
        for(const [id,r,c] of solutions[levelIndex]) doStep(beds.find(b=>b.id===id),r,c);
        if(overlay?.kind!=="win") throw Error("win missing");`);
      if(fault) run(`{
        const fault="${fault}", entry=PICTURE_MAP[1230], create=document.createElement;
        const paint=paintPicture, draw=ctx.drawImage;
        let attempts=0, preparing=false;
        const prepare=winPicture;
        winPicture=(...args)=>{
          preparing=true;
          try { return prepare(...args); } finally { preparing=false; }
        };
        if(fault==="unknown") PICTURE_MAP[1230]=["missing",...entry.slice(1)];
        if(fault==="object") PICTURE_MAP[1230]={};
        if(fault==="rect") PICTURE_MAP[1230]=["heart",NaN,0,6,6];
        document.createElement=function(tag) {
          if(preparing && tag==="canvas") {
            attempts++;
            if(fault==="allocation") throw Error("canvas limit");
            if(fault==="context") return {getContext:()=>null};
          }
          return create.call(this,tag);
        };
        if(fault==="paint") paintPicture=()=>{throw Error("bad path")};
        if(fault==="blit") ctx.drawImage=function(sheet,...args) {
          if(sheet===overlay.pictureSheet) throw Error("lost bitmap");
          return draw.call(this,sheet,...args);
        };
        window.restore49=()=>{
          document.createElement=create; ctx.drawImage=draw; paintPicture=paint; winPicture=prepare;
          PICTURE_MAP[1230]=entry;
          if(overlay.pictureSheet!==null || attempts!==+(fault!=="object" && fault!=="rect"))
            throw Error(fault+" attempts "+attempts);
        };
      }`);
      result.push(run(`(()=>{
        const frames=[];
        for(let j=1;j<=50;j++) {
          time+=.05;update(.05);
          if(overlay.delay<=1 && (j%4===0 || j===50)) render();
          if(${tap} && overlay.delay>0 && overlay.delay<.65)
            for(const type of ["pointerdown","pointerup"])
              cv.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,clientX:W/2,clientY:H/2}));
          frames.push([overlay.delay,overlay.t,overlay.rang,overlay.skipped,buttons.map(b=>b.label)]);
        }
        if(!overlay.rang || !buttons.length || !!overlay.skipped!==${tap}) throw Error("card missing");
        return JSON.stringify([frames,S.coins,S.stars[1229]]);
      })()`));
      if(fault) run("restore49()");
    }
    return result;
  }
  const expected=trace(legacy48);
  for(const fault of ["unknown","object","rect","context","allocation","paint","blit"])
    assert.deepEqual(trace(load,fault),expected,fault);
}

async function upgradeChecks() {
  const failures = [];
  async function check(name, task) {
    try { await task(); console.log(name, "passed"); }
    catch (e) { failures.push(name); console.error(name, e.message.slice(0, 240), e.stack?.match(/check-saves.js:\d+/)?.[0]); }
  }
  const legacy = store => tab(store, Math.random, undefined, legacy46);
  const first = 'startLevel(1225); overlay=null;';
  const move = 'for (const [id,r,c] of solutions[levelIndex].slice(0, -1)) doStep(beds.find(b=>b.id===id),r,c); saveProgress();';
  const last = '{const [id,r,c]=solutions[levelIndex].at(-1); doStep(beds.find(b=>b.id===id),r,c)}';
  const played = (n, from = 0) => 'for (const [id,r,c] of solutions[levelIndex].slice('+from+','+n+')) { pushUndo(snapshot()); doStep(beds.find(b=>b.id===id),r,c); } saveProgress(true)';
  await check("1. silent worker and busy game", () => {
    const data = new Map(), s = storage(data), old = legacy(s);
    old(setup);
    const prior = [...data], frames = [], timers = [], requests = [];
    const w = page({ style: { width: 375, height: 812 } }, load);
    const controller = { postMessage: (message, [port]) => requests.push([message, port]) };
    const reg = { active: controller };
    w.navigator.serviceWorker = { controller, getRegistration: async () => reg,
      register: async () => reg, addEventListener() {} };
    Object.assign(w, { localStorage: s, requestAnimationFrame: fn => frames.push(fn),
      setTimeout(fn, ms) { timers.push([fn, ms]); }, setInterval() {},
      MessageChannel: class {
        constructor() {
          this.port1 = { close() {} };
          this.port2 = { postMessage: data => this.port1.onmessage({ data }) };
        }
      } });
    w.runTags(load("index.html"));
    const run = source => vm.runInContext(source, w);
    frames.shift()(0); frames.shift()(16);
    const expire = ms => timers.findLast(t => t[1] === ms)[0]();
    assert.equal(run("checkMessage"), "", "flashed a check on a normal launch");
    expire(450);
    assert.equal(run("checkMessage"), "Checking your save…");
    for (const reply of [null, "busy", "drop-the-bean-v47", "drop-the-bean-v48", "drop-the-bean-v49", "drop-the-bean-v50"]) {
      run('window.dispatchEvent(new Event("pageshow")); window.dispatchEvent(new Event("pagehide")); render()');
      assert(!run("save() || makeCode() || buttons.length || levelsReady"));
      assert.deepEqual([...data], prior);
      const [message, port] = requests.shift();
      assert.equal(message, "open-save");
      if (reply) port.postMessage(reply); else expire(3000);
      if (!run("levelsReady")) {
        assert.equal(run("resize(); checkMessage"), reply === "busy" ? "Please close the other game." : "Checking your save…");
        expire(2500);
      }
    }
    assert(run("levelsReady && totalStars()===3600 && localStorage.getItem(SAVE_KEY)"));
    w.dispose();
  });
  await check("bounded startup, verified export and stale replies", async () => {
    const original = storage(), base = tab(original);
    base(setup);
    const key = base("SAVE_KEY"), best = key + ".best", text = original.getItem(key);
    base("S.stars[1225]=3; S.coins+=25; save()");
    const newer = original.getItem(key);
    async function boot({db, lock, empty, single = true} = {}) {
      const data = new Map(empty ? [] : [[key, text], [best, newer]]);
      const w = page({style:{width:320,height:568}},load), timers = [], frames = [], queue = [];
      const run = code => vm.runInContext(code, w);
      Object.assign(w, {localStorage:storage(data), indexedDB:db, requestAnimationFrame:fn => frames.push(fn),
        setInterval(){}, setTimeout(fn,ms){timers.push({fn,ms});} });
      if (lock) w.navigator.locks = {
        request: (name,fn) => new Promise(resolve => queue.push(() => resolve(fn()))),
        query: async () => ({held:lock === "held" ? [{name:run("legacyKey")}] : [], pending:[]})
      };
      let reloads = 0;
      w.location.reload = () => reloads++;
      w.runTags(load("index.html"));
      run(`const parseOriginal = parseSave; let reads = 0; parseSave = text => { reads++; return parseOriginal(text); }`);
      frames.shift()(0); frames.shift()(16);
      if (!single) run("singleGame = false");
      for (const timer of timers.slice().sort((a,b) => a.ms-b.ms)) if (timer.ms <= 3000) {
        timer.fn(); await Promise.resolve();
      }
      return {run, data, queue, reloads:()=>reloads};
    }
    const normal = await boot();
    assert(normal.run("levelsReady && totalStars()===3603 && reads<=10"), "repeated startup parsing");
    for (const lock of ["free", null]) {
      const db = database(), {run, queue} = await boot({lock, db});
      assert(run("levelsReady && totalStars()===3603 && S.coins===5025"), "stuck on verified spare");
      run("opening=null; startLevel(1226); S.stars[1227]=2; saveProgress()");
      for (const grant of queue) grant();
      db.drain(); await Promise.resolve();
      assert(run("screen==='game' && levelIndex===1226 && S.stars[1227]===2"), "late startup replaced play");
    }
    for (const options of [{lock:"held"}, {lock:"free",single:false}, {db:database(),empty:true}]) {
      const {run, queue, data, reloads} = await boot(options);
      const before = options.empty ? [] : [[key,text],[best,newer]];
      assert(run('!levelsReady && !save() && buttons.map(b=>b.label).join()==="Try again,Copy backup code"'));
      await run("buttons[1].onTap()");
      if (!options.empty) assert.equal(base("starSum(readCode("+JSON.stringify(run("codeBox.value"))+"))"),3603);
      else assert.equal(run("codeBox.value"), "");
      for (const grant of queue) grant();
      options.db?.drain(); await Promise.resolve();
      run("saveOnHide(); resize(); buttons[0].onTap()");
      assert.equal(reloads(),1);
      assert.deepEqual([...data],before);
    }
  });
  await check("late mirror keeps different boards and joins a proven continuation", () => {
    for (const bell of [true,false]) for (const kill of [true,false]) {
      const data = new Map(), s = storage(data), db = database(), a = tab(s, Math.random, db);
      a(setup+";S.pu.bell=1;"+startBoard+stepsTo(29)); db.drain();
      s.full = true;
      a((bell ? "useBell();" : "") + stepsTo(34)); db.drain();
      assert.equal(JSON.parse(db.raw).spot.board.slides,34);
      s.full = false;
      const prior = [...data], raw = db.raw, {run} = delayedPage(s,db);
      run("resumeSpot();overlay=null;"+stepsTo(30));
      assert(run("provisional && saveKeys(pendingPrefix).length===1 && !updateCanOpen()"));
      for (const [key, text] of prior) assert.equal(s.getItem(key),text);
      assert.equal(db.raw,raw);
      if (!kill) db.drain();
      const fresh = database(); fresh.raw = db.raw;
      const b = tab(s,Math.random,fresh);
      assert.equal(b("S.spot.board.slides"),34);
      if (bell) assert(b("S.spot.freed && overlay.choices.some(g=>g.spot?.board.slides===30 && !g.spot.freed && g.pu.bell===1)"));
      else assert(!b("overlay?.choices"));
    }
  });
  await check("mirror returns after a session without IndexedDB", () => {
    for (const bell of [true,false]) {
      const s = storage(), db = database(), a = tab(s,Math.random,db);
      a("S.pu.bell=1;"+startBoard+stepsTo(29)); db.drain();
      s.full = true; a((bell ? "useBell();" : "")+stepsTo(34)); db.drain();
      s.full = false;
      const offline = tab(s);
      offline("resumeSpot();overlay=null;"+stepsTo(30)+stepsTo(31));
      const b = tab(s,Math.random,db);
      if (bell) {
        assert(b("overlay.choices.some(g=>g.spot?.board.slides===34 && g.spot.freed) && overlay.choices.some(g=>g.spot?.board.slides===31 && !g.spot.freed)"));
      } else assert(b("S.spot.board.slides===34 && !overlay?.choices"));
    }
  });
  await check("early clipboard and file, late win", async () => {
    const s = storage(), db = database(), a = tab(s,Math.random,db);
    a(setup+";"+startBoard+stepsTo(29)); db.drain();
    s.full = true; a(stepsTo(58)); db.drain(); s.full = false;
    const {run} = delayedPage(s,db);
    await run("navigator.clipboard={writeText:async c=>window.clip=c}; openBackup();copyCode()");
    assert(run("clip.includes(earlyBackup) && toastMsg.text===earlyBackup && !S.saved.at && readCode(clip).coins===5736"));
    assert(run("backupText(makeCode(),todayKey()).includes(earlyBackup)"));
    db.drain();
    assert(run("screen==='backup' && !provisional && !S.saved.at && codeBox.value===makeCode() && starSum(readCode(codeBox.value))===3603 && S.coins===5761"));
  });
  await check("restore from broken v46 and v47 copies", async () => {
    for (const kind of ["legacy", "all", "mirror", "empty", "journal"]) {
      const s = storage(), db = database(), a = tab(storage());
      const code = a(setup+";makeCode()"), file = kind === "all";
      if (kind === "mirror") db.raw = "{";
      else if (kind === "journal") s.setItem(a("pendingPrefix")+"1","{");
      else s.setItem(a("legacyKey"),kind === "empty" ? "" : "{");
      const legacy = s.getItem(a("legacyKey"));
      if (file) for (const slot of a("[SAVE_KEY,SAVE_KEY+'.good',bestKey]")) s.setItem(slot,"{");
      const run = tab(s,Math.random,db);
      run("render();restoreBox.value='bad';restoreFromCode()");
      assert(run("saveBlocked && !overlay && restoreBoxAt && buttons.some(b=>b.label===t('load_file'))"));
      if (file) run("window.FileReader=class{readAsText(f){this.result=f.text;this.onload()}}; gotFile({text:"+JSON.stringify(code)+"})");
      else run("restoreBox.value="+JSON.stringify(code)+";restoreFromCode()");
      await run("useSave(overlay.got)");
      db.drain();
      assert(run("!saveBlocked && totalStars()===3600"));
      assert.equal(s.getItem(a("legacyKey")),legacy);
      assert(tab(s,Math.random,db)("totalStars()===3600 && !overlay && !saveBlocked"));
    }
  });
  await check("late lock acknowledges the exact migration before the next move", () => {
    const s = storage(), old = legacy(s);
    old(setup+";"+startBoard+stepsTo(29).replace("pushUndo","undoStack.push"));
    const {run,grant} = delayedPage(s,undefined,true);
    assert(run("provisional && S.spot.board.slides===29 && !localStorage.getItem(SAVE_KEY)"));
    grant();
    assert(run("!provisional && legacyTurn().previous===legacyTurn().stamp"));
    run("resumeSpot();overlay=null;"+stepsTo(30)); grant();
    assert(tab(s)("S.spot.board.slides===30 && !overlay?.choices"));
  });
  await check("2. independent writers", () => {
    const s = storage(), old = legacy(s);
    old(setup);
    const key = old("SAVE_KEY"), before = s.getItem(key), good = s.getItem(key+".good");
    const a = tab(s);
    a("S.calm=!S.calm; save()");
    assert.equal(s.getItem(key), before);
    assert.equal(s.getItem(key+".good"), good);
    old(first + finish);
    const b = tab(s);
    assert(b("totalStars()===3603 || overlay?.choices?.some(g=>starSum(g)===3603)"), "lost the old win");
    assert.notEqual(a("SAVE_KEY"), key);
    assert(old("totalStars()===3603"));
  });
  await check("2. legacy conflict with inherited marks", () => {
    const data = new Map(), s = storage(data), old = legacy(s);
    old(setup);
    const other = JSON.parse(s.getItem(old("SAVE_KEY")));
    const winning = { ...other, stars: { ...other.stars, 1225: 3 }, coins: 5025, counts: [1225,3600,0], checksum: 91 };
    const key = old("conflictPrefix") + "other", pair = JSON.stringify({ local: winning, remote: other });
    s.setItem(key, pair);
    const a = tab(s);
    assert(a("overlay?.choices?.some(g=>starSum(g)===3603)"));
    assert.equal(s.getItem(key), pair);
    assert(!a("storedSave(" + JSON.stringify(JSON.stringify(winning)) + ")"));
  });
  await check("3. kill before lock", () => {
    const s = storage(), run = tab(s);
    run(setup+";"+first+move);
    assert.equal(run("slides"),57);
    run("navigator.locks={request:()=>new Promise(()=>{})};"+last);
    assert.equal(run("saveKeys(pendingPrefix).length"),1);
    assert.equal(tab(s)("totalStars()"),3603);
  });
  await check("3. interrupted legacy journal copy", () => {
    const s = storage(), old = legacy(s);
    old(setup + ";" + first + "navigator.locks={request:()=>new Promise(()=>{})};" + finish + ";saveOnHide()");
    const write = s.setItem;
    s.setItem = (k, v) => { if (k.includes(".pending.")) throw Error("full"); write.call(s, k, v); };
    const run = tab(s);
    assert.equal(run("starSum(readCode(makeCode()))"), 3603);
    s.setItem = write;
    assert.equal(tab(s)("totalStars()"), 3603);
  });
  await check("4. paid Bell", () => {
    const s = storage(), old = legacy(s);
    old(setup + ";window.route="+JSON.stringify(JSON.parse(legacy46("tools/solutions.json"))[1246])+
      ";startLevel(1246);overlay=null;for(const [id,r,c] of route.slice(0,35)){undoStack.push(snapshot());doStep(beds.find(b=>b.id===id),r,c)} useBell();buyYes();saveProgress()");
    assert(old("freed && S.coins===4985 && S.spot.undo.length===35"),"Bell setup");
    const run = tab(s);
    assert.equal(run("resumeSpot();slides"),35,run("JSON.stringify({spot:S.spot,notice:saveNotice,screen,ready:levelsReady})"));
    assert(run("freed && S.coins===4985 && undoStack.length===35 && usedPowerup"));
    run("restartLevel();goHome()");
    assert(tab(s)("resumeSpot();undo();freed && slides===35 && S.coins===4985"));
  });
  await check("5. full export", () => {
    const db = database("present"), s = storage(), a = tab(s, Math.random, db);
    db.drain(); a(setup); db.drain();
    s.full=true;
    a(first+finish); db.drain();
    assert.equal(JSON.parse(db.raw).counts[1],3603);
    const b=tab(s,Math.random,db); db.drain();
    assert.equal(b("starSum(readCode(makeCode()))"),3603);
  });
  await check("6. actual v46 restore", async () => {
    const s=storage(), old=legacy(s);
    old(setup+";window.earlier=makeCode();"+first+finish);
    await old("useSave(readCode(earlier))");
    assert.equal(old("totalStars()"),3600);
    const data = new Map();
    for (let i = 0; i < s.length; i++) data.set(s.key(i), s.getItem(s.key(i)));
    const limited = storage(data);
    limited.full = true;
    const blocked = tab(limited);
    assert.equal(blocked("overlay?.choices?.map(starSum).sort().join()"),"3600,3603");
    limited.full = false;
    await blocked("useSave(overlay.choices[0])");
    assert(!tab(limited)("overlay?.choices"));
    const a=tab(s);
    assert.equal(a("overlay?.choices?.map(starSum).sort().join()"),"3600,3603");
    await a("useSave(overlay.choices.find(g=>starSum(g)===3600))");
    const b=tab(s);
    assert.equal(b("totalStars()"),3600);
    assert(!b("overlay?.choices"));
    await b("useSave(readCode("+JSON.stringify(old("earlier"))+"))");
    assert.equal(b("totalStars()"),3600);
  });
  for (const daily of [false,true]) await check("7. restore during "+(daily?"Daily":"campaign"), async () => {
    const s=storage(), a=tab(s);
    a(setup+";startLevel(1225,"+daily+");overlay=null;"+played(1)+";press={id:1}");
    const b=tab(s);
    await b("useSave(readCode(makeCode()))");
    a(played(2,1)+";press=null;goHome();adoptNewSave()");
    assert(tab(s)("overlay?.choices?.some(g=>g."+ (daily?"dailySpot":"spot")+"?.board.slides===2)"),"lost step 2");
  });
  await check("7. archived drag stays decided", async () => {
    const s = storage(), a = tab(s);
    a(setup+";"+first+played(1)+";press={id:1}");
    const b = tab(s);
    await b("useSave(readCode(makeCode()))");
    await a("navigator.locks={request:(key,fn)=>Promise.resolve(fn())};"+played(2,1));
    await a("press=null;goHome();adoptNewSave()");
    assert(a("overlay?.choices?.length===2"));
    await a("useSave(overlay.choices[0])");
    assert(!a("saveKeys(pendingPrefix).length"));
    assert(!tab(s)("overlay?.choices"));
  });
  await check("8. spare after drags", () => {
    const s=storage(), a=tab(s);
    a(setup+";"+first+played(29));
    for(let i=30;i<=39;i++) a(played(i,i-1));
    for(const k of ["",".good"]) s.setItem(a("SAVE_KEY")+k,"{");
    assert.equal(tab(s)("S.spot?.board.slides"),39);
  });
  await check("9. paint before validation", () => {
    const s=storage(), frames=[], w=page({style:{width:375,height:812}},load);
    let reads=0;
    const get=s.getItem;
    s.getItem=k=>{if(k.includes(".save.")) reads++; return get(k);};
    Object.assign(w,{localStorage:s,requestAnimationFrame:fn=>frames.push(fn),setTimeout(){},setInterval(){}});
    w.runTags(load("index.html"));
    const run = source=>vm.runInContext(source,w);
    assert.equal(reads,0);
    assert(run("!levelsReady && !buttons.length && !save() && !makeCode()"));
    assert(run("ctx.getImageData(W/2,H/2,1,1).data[3]===255"));
    frames.shift()(0);
    assert.equal(reads,0);
    frames.shift()(16);
    assert(run("levelsReady"));
    assert(reads>0);
    w.dispose();
  });
  await check("UI 1. two black beds", () => {
    const a=tab(storage());
    a(setup+';window.games=[];for(const [r,c] of [[-1,0],[0,-1]]){startLevel(1225,false,false,true);overlay=null;doStep(beds[0],r,c);saveProgress();games.push(loadSave())}');
    assert.equal(a("games.map(g=>gameDetail(g,games)).join('|')"),"Black bed · row 4, column 3|Black bed · row 5, column 2");
  });
  await check("UI 7. style names", () => {
    const a=tab(storage());
    assert.equal(a('S.shop.goal="b_night";gameDetail(S,[S,freshSave()])'),"Goal · Starry night");
  });
  await check("Home Screen v46, publish, reopen, activate on last close", async () => {
    // Drive the shipped document, including its real registration and wake
    // hooks. The browser supplies lifecycle transitions, never a fabricated
    // version reply. tests/selftest.js exercises install and both caches.
    const phone = storage(), files = new Map();
    const shipped = path => {
      if (!files.has(path)) files.set(path, legacy46(path));
      return files.get(path);
    };
    assert.equal(JSON.parse(shipped("manifest.webmanifest")).start_url, "./");
    const clients = new Set();
    let active = shipped, waiting, published = false, updates = 0, reloads = 0;
    const update = async () => { updates++; if (published) waiting = load; };
    async function open() {
      // Fetch from the controlling worker's real pinned cache, even
      // after publication. A cache miss must not silently use new files.
      const source = active, events = {}, cached = new Map();
      const cache = { async match(path) {
        const file = path === "./" ? "index.html" : path;
        const res = new Response(source(file), { headers: { "Content-Type":
          file.endsWith(".js") ? "text/javascript" : file.endsWith(".html") ? "text/html" : "application/json" } });
        return Object.defineProperty(res, "type", { value: "basic" });
      } };
      class SiteRequest extends Request {
        constructor(path, init) { super(new URL(path, "https://local.test/"), init); }
      }
      Function("self", "Request", "caches", "fetch", source("sw.js"))({
        addEventListener(kind, fn) { events[kind] = fn; }, clients: { matchAll: async () => [] }
      }, SiteRequest, { open: async () => cache }, () => { throw Error("uncached navigation"); });
      async function get(path) {
        let work;
        events.fetch({ request: new SiteRequest(path), respondWith(result) { work = result; } });
        const response = await work;
        assert.equal(response.status, 200, path);
        return response.text();
      }
      const html = await get("./");
      cached.set("index.html", html);
      for (const [, file] of html.matchAll(/<script src="([^"]+)"/g)) cached.set(file, await get(file));
      const w = page({ style: { width: 375, height: 812 } }, file => cached.get(file));
      const handlers = {}, intervals = new Map();
      let frames = 2;
      Object.assign(w, { localStorage: phone, sessionStorage: storage(),
        setInterval(fn, ms) { intervals.set(ms, fn); return ms; }, clearInterval(ms) { intervals.delete(ms); },
        requestAnimationFrame(fn) { if (frames-- > 0) fn(0); }, setTimeout() {} });
      w.location.reload = () => reloads++;
      w.MessageChannel = class {
        constructor() {
          this.port1 = { close() {} };
          this.port2 = { postMessage: data => this.port1.onmessage({ data }) };
        }
      };
      const controller = { postMessage: (data, ports) => events.message({ data, ports, waitUntil() {} }) };
      w.navigator.serviceWorker = { controller, getRegistration: async () => ({ active: controller }),
        addEventListener(type, fn) { handlers[type] = fn; },
        async register(path, opts) {
          assert.equal(path, "sw.js"); assert.equal(opts.updateViaCache, "none");
          return { update };
        } };
      clients.add(w);
      w.runTags(html);
      await new Promise(resolve => setImmediate(resolve));
      const run = code => vm.runInContext(code, w);
      return { run, handlers, intervals, wake() {
        run('document.hidden = true; document.dispatchEvent(new Event("visibilitychange")); Date.now = () => 1e13; document.hidden = false; document.dispatchEvent(new Event("visibilitychange"))');
      }, close() {
        run('window.dispatchEvent(new Event("pagehide"))');
        clients.delete(w); w.dispose();
        // Model native activation of a fully installed waiting worker.
        if (!clients.size && waiting) { active = waiting; waiting = null; }
      } };
    }
    const old = await open();
    old.run(setup);
    published = true;
    old.wake();
    assert.equal(updates, 1);
    assert.equal(old.run("GAME_VERSION"), 46);
    const replies = [];
    for (const data of ["prepare-update", "bean-version"])
      old.handlers.message?.({ data, ports: [{ postMessage: reply => replies.push(reply) }] });
    assert.deepEqual(replies, []);
    for (let i = 0; i < 3; i++) old.intervals.get(300000)();
    assert.equal(active, shipped, "foregrounding is not a close");
    assert.equal(reloads, 0);
    old.close();
    const firstOpen = await open();
    assert.equal(firstOpen.run("GAME_VERSION"), 50);
    assert(firstOpen.run("levelsReady && !checkMessage && !window.BOARDS46"));
    assert.equal(firstOpen.run("totalStars()"), 3600);
    firstOpen.close();

    // No update before the first close. The first cold navigation is
    // still pinned to 46, which discovers 50 during that visit.
    active = shipped;
    const cold = await open();
    assert.equal(cold.run("GAME_VERSION"), 46);
    cold.run("Date.now = () => 1e13");
    cold.intervals.get(300000)();
    assert.equal(waiting, load);
    cold.close();
    const secondOpen = await open();
    assert.equal(secondOpen.run("GAME_VERSION"), 50);
    assert.equal(secondOpen.run("totalStars()"), 3600);
    secondOpen.close();

    active = shipped;
    const unsafe = await open();
    // A forced controller change would reload even a failed v46 save.
    unsafe.run("saveWarned = true; saveNotice = ''; screen = 'game'");
    unsafe.handlers.controllerchange(); unsafe.intervals.get(1000)();
    assert.equal(reloads, 0);
    unsafe.run("screen = 'home'"); unsafe.intervals.get(1000)();
    assert.equal(reloads, 1);
    unsafe.close();
  });
  await check("both moved and replaced, paid helpers, offline archive", () => {
    const data = new Map(), s = storage(data), old = legacy(s);
    const route = JSON.parse(legacy46("tools/solutions.json"))[1252];
    old(setup + ";S.pu.bell=S.pu.swipe=1;startLevel(1252);overlay=null;useBell();useSwipe();swipeWall(2,1);" +
      "for(const [id,r,c] of " + JSON.stringify(route.slice(0, 10)) + "){undoStack.push(snapshot());doStep(beds.find(b=>b.id===id),r,c)}saveProgress()");
    assert(old("freed && !walls[2][1] && slides===10 && !S.pu.bell && !S.pu.swipe"));
    const before = [...data];
    const bad = tab(s, Math.random, undefined, path => path === "js/boards-46.js" ? "window.BOARDS46 = {}" : load(path));
    assert(bad("screen==='loadError' && !levelsReady && !save()"));
    assert.deepEqual([...data], before);
    const previous = storage(new Map(before)), v47 = tab(previous, Math.random, undefined, legacy47);
    v47("S.stars[1300]=3; save()");
    const db = database(); db.created = true;
    db.raw = previous.getItem(v47("SAVE_KEY"));
    const phone = storage();
    tab(phone)(setup+"; S.stars[1301]=3; save()");
    const paused = delayedPage(phone, db);
    assert(paused.run("provisional && !window.BOARDS46"));
    db.drain();
    assert(paused.run("!provisional && usableBoards46() && overlay.choices.some(g=>g.spot?.level===1254 && g.spot.board.slides===10)"));
    const a = tab(s);
    assert(a("usableBoards46() && S.spot.level===1254 && saveNotice.includes('moved to level 1255')"),
      a("JSON.stringify({spot:S.spot?.level,notice:saveNotice,boards:usableBoards46(),screen,ready:levelsReady})"));
    a("resumeSpot(); restartLevel(); goHome()");
    const b = tab(s);
    assert(b("resumeSpot();undo();undo();freed && !walls[2][1] && slides===9 && usedPowerup && !S.pu.bell && !S.pu.swipe"));
    b("for(const [id,r,c] of " + JSON.stringify(route.slice(9)) + ") if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error('unfinished')");
    assert(b("overlay.kind==='win' && overlay.stars===3 && !overlay.perfect && overlay.coins===25 && overlay.next===1225"));
    assert(tab(storage())("!window.BOARDS46 && !checkMessage"));
  });
  await check("moved Daily pays once without clearing an unplayed campaign level", () => {
    const phone = storage(), old = legacy(phone);
    old(setup + ";S.stars[1252]=3;S.daily.day=todayKey();S.daily.pick=1252;startLevel(1252,true);saveProgress()");
    const run = tab(phone);
    assert(run("dailyIndex()===1254 && S.dailySpot.original && !S.spot && saveNotice.includes('Daily nap')"),
      run("JSON.stringify({daily:dailyIndex(),spot:S.spot?.level,original:S.dailySpot?.original,notice:saveNotice,screen})"));
    const route = JSON.parse(legacy46("tools/solutions.json"))[1252];
    run("startLevel(dailyIndex(),true);overlay=null;for (const [id,r,c] of " + JSON.stringify(route) +
      ") if (!doStep(beds.find(b=>b.id===id),r,c)) throw Error('Daily step')");
    assert(run("overlay.daily && overlay.coins===41 && overlay.next==null && !S.stars[1254] && S.stars[1252]===3"));
    assert(tab(phone)("dailyDone() && !S.dailySpot && !markDaily() && !S.stars[1254]"));
  });
  const quiet = "!saveBlocked && !saveWarned && !saveNotice && !overlay?.choices && !saveKeys(conflictPrefix).length";
  const won = "totalStars()===3603 && S.coins===5761 && S.stars[1225]===3";
  const half = "S.spot?.level===1225 && S.spot.board.slides===29 && S.spot.undo.length===29 && totalStars()===3600 && S.coins===5736";
  const resume = 'window.dispatchEvent(new Event("pageshow"));';
  const key = "dropthebean.save.v3", extra = "dropthebean.extra.v1";
  await check("shared 47/50 journals, both lock orders and every write through move 58", async () => {
    let cuts = 0, wins = 0, pairs = 0;
    for (const writer of [legacy47, load]) for (const reader of [legacy47, load]) for (const reverse of [false,true]) {
      const data = new Map(), s = storage(data), a = tab(s, Math.random, undefined, writer);
      a(setup + ";" + startBoard + stepsTo(29));
      const before = [...data], b = delayedPage(s, undefined, true, Math.random, reader);
      assert(b.run(half + " && provisional")); assert.equal(a("SAVE_KEY"), key);
      assert.deepEqual([...data], before);
      const images = [], set = s.setItem, remove = s.removeItem;
      s.setItem = function(k,v) { set.call(this,k,v); images.push(new Map(data)); };
      s.removeItem = k => { remove(k); images.push(new Map(data)); };
      a("window.queue=[];navigator.locks={request:(name,work)=>new Promise(ok=>queue.push(()=>ok(work())))};" + stepsTo(57) + stepsTo(58));
      assert(a(won));
      if (reverse) b.grant();
      a("while(queue.length)queue.shift()()");
      if (!reverse) b.grant();
      await Promise.resolve();
      s.setItem = set; s.removeItem = remove;
      assert(b.run(resume + won + " && " + quiet));
      let seen = false;
      for (const image of images) {
        const pending = [...image.keys()].filter(k=>k.startsWith(key+".pending."));
        if (pending.length===2) { pairs++; seen=true; }
        const old = tab(storage(new Map(image)), Math.random, undefined, legacy47), now = tab(storage(new Map(image)));
        assert(now("totalStars()") >= old("totalStars()") && now("S.coins") >= old("S.coins"));
        assert(now(quiet));
        if (seen || old(won)) { assert(now(won)); wins++; }
        else assert(now("S.spot.board.slides===57"));
        cuts++;
      }
      assert(seen && tab(s)(won + " && " + quiet));
    }
    console.log({ cuts, wins, pairs });
  });
  await check("same v3 bytes at 1226, suspended win, settings and full phone", () => {
    const data = new Map(), s = storage(data), db = database(), first = tab(s, Math.random, db, legacy47);
    first(setup + "; S.names.k='Mochi';S.meow=2;" + startBoard + stepsTo(29)); db.drain();
    const snapshot = [...data], mirror = db.raw, now = tab(s, Math.random, db);
    assert.deepEqual([...data],snapshot); assert.equal(db.raw,mirror); assert(!db.attempts.size);
    assert(now(half + " && " + quiet));
    const bytes = () => 2 * [...data].reduce((n,[k,v])=>n+k.length+v.length,0);
    const limited = storage(new Map(data)); limited.full = true;
    assert(tab(limited)(half));
    const damaged = new Map(data); damaged.set(key,"{");
    assert(tab(storage(damaged))(half));
    const set=s.setItem, padding=5*1024*1024-bytes()-256*1024;
    s.setItem = function(k,v) {
      if (padding+bytes()+2*(v.length-(data.get(k)?.length || 0))>5*1024*1024) throw Error("full");
      set.call(this,k,v);
    };
    first(stepsTo(58)); db.drain();
    assert(now(resume + won + " && " + quiet + " && S.names.k==='Mochi' && S.meow===2"));
    for(const version of [load,legacy47,load,legacy47,load]) {
      const run=tab(s,Math.random,db,version);
      assert(run(won + " && " + quiet));
      run("S.calm=!S.calm;save()");db.drain();
      assert(run(quiet));
    }
    assert(!db.attempts.size && [...data.keys()].every(k=>[key,key+".best",key+".good"].includes(k)));
  });
  await check("real 47 keeps late stars and opaque boards, 50 adds the missing fields", async () => {
    const data = new Map(), s = storage(data), db = database(), a = tab(s,Math.random,db);
    a(setup + ";S.coins=5736; S.names.k='Mochi';S.meow=2;" +
      `S.stars[1999]=S.stars[2199]=3;S.perfect[2199]=1; S.lastChapter=87; S.notes=Array.from({length:88},(_,i)=>i);
      S.chests=S.notes.slice(); S.mem[87]=["k","Mochi","",""]; S.room.put={shelf:"s_sunrise",pic:"p_morning"};
      S.pawHelp[2050]=3;startLevel(2001,false,false,true);overlay=null;` + stepsTo(3) +
      ";S.daily.pick=2199; S.daily.day=todayKey(); playDaily();overlay=null;" + stepsTo(4));
    db.drain();
    const full = a("makeCode()");
    const intact = "S.lastChapter===87 && S.notes.length===88 && S.chests.length===88 && S.mem[87][1]==='Mochi' && " +
      "S.names.k==='Mochi' && S.meow===2 && S.room.put.pic==='p_morning' && S.room.put.shelf==='s_sunrise' && " +
      "S.pawHelp[2050]===3 && S.spot.level===2001 && S.spot.undo.length===3 && S.daily.pick===2199 && S.dailySpot.board.slides===4";
    const later = JSON.parse(data.get(key)).later;
    assert(later && !later.stars && !later.coins && later.chests.includes(87));
    assert.deepEqual(JSON.parse(db.raw).later,later);
    assert(!data.has(extra) && !data.has(extra+".good") && !db.attempts.has(extra));
    const b=tab(s,Math.random,db,legacy47);
    assert(b(quiet+" && S.perfect[2199] && totalStars()===3606 && S.stars[1999]===3 && S.stars[2199]===3"));
    b("S.shapes=!S.shapes;save()");db.drain();
    const old=JSON.parse(data.get(key));
    assert(old.notes.length===80 && old.chests.length===80 && !old.mem[87] && !old.lastChapter && !old.pawHelp[2050] &&
      !old.room.put.pic && !old.room.put.shelf && old.spot.level===2001 && old.dailySpot.level===2199 && !old.daily.pick);
    assert(tab(s,Math.random,db)(quiet+" && "+intact));
    b("startLevel(1225,false,false,true);overlay=null;" + stepsTo(58)); db.drain();
    b("S.calm=!S.calm;save()"); db.drain();
    for(const raw of [data.get(key), data.get(key+".good"), data.get(key+".best"), db.raw])
      assert.deepEqual(JSON.parse(raw).later,later);
    const ok=quiet+" && totalStars()===3609 && S.coins===5761 && "+intact;
    assert(a('screen="home"; overlay=null;'+resume+ok));
    for(const spare of ["primary","spare","idb"]) {
      const copy=new Map(data);
      copy.delete(key+".best");
      if(spare!=="primary")copy.delete(key);
      if(spare!=="spare")copy.delete(key+".good");
      const recovered=tab(storage(copy),Math.random,spare==="idb"?db:undefined);
      assert(recovered("!saveWarned && !overlay?.choices && totalStars()===3609 && S.coins===5761 && "+intact));
    }
    const c=tab(s,Math.random,db);
    assert(c(ok));
    const early=tab(storage())(setup+";makeCode()");
    await c("useSave(readCode("+JSON.stringify(early)+"))");db.drain();
    assert(!data.has(extra) && !data.has(extra+".good") && !db.attempts.has(extra));
    assert(!JSON.parse(data.get(key)).later && !JSON.parse(db.raw).later);
    data.set(extra,JSON.stringify(later)); db.attempts.set(extra,JSON.stringify(later)); // obsolete keys are inert
    const d=tab(s,Math.random,db);
    assert(d(quiet+" && totalStars()===3600 && !S.notes.length && !S.spot && !S.dailySpot && !S.room.put.pic && !S.mem[87]"));
    await d("useSave(readCode("+JSON.stringify(full)+"))");db.drain();
    assert(tab(s,Math.random,db)(quiet+" && totalStars()===3606 && S.room.put.pic==='p_morning' && S.mem[87] && !S.spot"));
  });
  await check("identical 1226 bytes for 47, 48, 49 and 50 writers", () => {
    function write(source) {
      let seed = 1123;
      const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2**32;
      const data = new Map(), db = database(), writer = "00000000-0000-4000-8000-112233445566";
      const run = tab(storage(data), random, db, source, false, writer);
      const snapshot = (m,d) => ({local:[...m], mirror:d.raw, attempts:[...d.attempts]});
      run(setup+";"+startBoard+stepsTo(29)); db.drain();
      assert(run(half+" && "+quiet));
      assert(!db.attempts.size && data.size===3 && db.raw===data.get(key+".best"));
      const move29=snapshot(data,db), slides=Math.ceil(solutions[1199].length/2);
      run("useBell();buyYes();saveProgress();S.daily.day=todayKey();S.daily.pick=1199;playDaily();overlay=null;"+stepsTo(slides));
      db.drain();
      assert(run(quiet+" && S.coins===5721 && S.spot.freed && S.dailySpot.board.slides==="+slides));
      const bell=snapshot(data,db);
      run("S.calm=!S.calm;S.shapes=!S.shapes;save()"); db.drain();
      const settings=snapshot(data,db);
      const m=new Map(move29.local), d=database(); d.raw=move29.mirror;
      const phone=storage(m), win=tab(phone,random,d,source,false,writer), set=phone.setItem;
      let pair;
      phone.setItem=function(k,v){
        set.call(this,k,v);
        if([...m.keys()].filter(k=>k.startsWith(key+".pending.")).length===2) pair=snapshot(m,d);
      };
      win("resumeSpot();overlay=null;navigator.locks={request:()=>new Promise(()=>{})};"+stepsTo(57)+stepsTo(58));
      d.drain();
      assert(pair && win(won+" && saveKeys(pendingPrefix).length===1"));
      return {move29,bell,settings,pair,pending:snapshot(m,d)};
    }
    const before=write(legacy47), after=write(load);
    assert.deepEqual(after,write(legacy48));
    assert.deepEqual(after,write(legacy49));
    for(const [step,copy] of Object.entries(after)) {
      assert.deepEqual(copy,before[step],step);
      console.log("1226",step,"local bytes",2*copy.local.reduce((n,[k,v])=>n+k.length+v.length,0),"mirror characters",copy.mirror.length);
    }
  });
  await check("47 settled choice never returns after 50 settings, and the reverse", async () => {
    for (const [writer,reader] of [[legacy47,load],[load,legacy47]]) {
      const s=storage(), first=tab(s,Math.random,undefined,writer);
      first(setup);
      const other=tab(s,Math.random,undefined,writer);
      first("startLevel(1225);overlay=null;"+finish);
      other("startLevel(1226);overlay=null;"+finish);
      const choice=tab(s,Math.random,undefined,writer);
      assert(choice("overlay.choices.length===2"));
      await choice("useSave(overlay.choices.find(g=>g.stars[1225]))");
      const b=tab(s,Math.random,undefined,reader);
      assert(b(quiet+" && S.stars[1225]===3"));
      b("S.calm=!S.calm;save()");
      assert(tab(s,Math.random,undefined,writer)(quiet+" && S.stars[1225]===3 && !S.stars[1226]"));
    }
  });
  await check("optional fields never block a 47 journal, quota recovery or a deliberate restore", async () => {
    const seed = new Map(), a=tab(storage(seed));
    a(setup + ";" + startBoard + stepsTo(29) +
      `S.stars[1999]=S.stars[2199]=3; S.lastChapter=87; S.notes=[80,87]; S.chests=[87]; S.mem[87]=["k","Mochi","",""];
        S.room.put={shelf:"s_sunrise",pic:"p_morning"};S.pawHelp[2050]=3;
        startLevel(2001,false,false,true);overlay=null;` + stepsTo(8) +
      ";S.daily.pick=2199; S.daily.day=todayKey(); playDaily();overlay=null;" + stepsTo(4));
    const data=new Map(seed), s=storage(data), b=tab(s,Math.random,undefined,legacy47);
    b("startLevel(1225,false,false,true);overlay=null;"+stepsTo(29)+
      "navigator.locks={request:()=>new Promise(()=>{})};"+stepsTo(57)+stepsTo(58));
    for (const full of [false,true]) {
      const phone=storage(new Map(data)); phone.full=full;
      const c=tab(phone);
      assert(c("totalStars()===3609 && S.coins===5761 && S.spot?.undo.length===8 && S.dailySpot?.board.slides===4 && S.notes.includes(87) && !overlay?.choices"));
      assert.equal(c("saveWarned"),full);
    }
    const shared=storage(new Map(seed)), oldBoard=tab(shared,Math.random,undefined,legacy47);
    oldBoard("startLevel(1225);overlay=null;"+stepsTo(29));
    const playing=tab(shared);
    assert(playing("S.spot.level===1225 && S.spot.undo.length===29"));
    for (const writer of [oldBoard,playing]) {
      const copy=writer('boundedCopy(" ".repeat(bestLimit+1),S)');
      assert(JSON.parse(copy).later.spot.level===2001);
      const compact=storage(new Map([[key,copy]])), c=tab(compact);
      assert(c("S.spot.level===1225 && S.spot.board.slides===29"));
      c("resumeSpot();overlay=null;"+stepsTo(58));
      assert(tab(compact)(quiet+" && S.spot.level===2001 && S.spot.board.slides===8 && S.spot.undo.length===3 && S.stars[1225]===3"));
    }
    playing("resumeSpot();overlay=null;"+stepsTo(58));
    assert(tab(shared)(quiet+" && S.spot.level===2001 && S.spot.undo.length===8 && S.stars[1225]===3"));
    for (const mode of ["missing","damaged","unwritable"]) {
      const data=new Map(seed), phone=storage(data), set=phone.setItem;
      for (const k of [extra,extra+".good"]) mode==="damaged" ? data.set(k,"{") : data.delete(k);
      if (mode==="unwritable") phone.setItem=function(k,v){if(k.startsWith(extra))throw Error("full");set.call(this,k,v)};
      const c=tab(phone);
      assert(c(quiet+" && S.notes.includes(87) && S.spot.undo.length===8"));
      assert(c("S.calm=!S.calm;save()"));
      assert(tab(phone)(quiet+" && S.notes.includes(87)"));
      const old=tab(phone,Math.random,undefined,legacy47);
      old("S.shapes=!S.shapes;save()");
      assert(tab(phone)(quiet+" && S.notes.includes(87)"));
    }
    const backup=tab(storage())(setup+";makeCode()"), old=tab(storage(seed),Math.random,undefined,legacy47);
    await old("useSave(readCode("+JSON.stringify(backup)+"))");
    assert(tab(storage(seed))(quiet+" && totalStars()===3600 && !S.notes.length && !S.spot && !S.dailySpot"));
  });
  const chapter81 = setup + ';for(let i=2000;i<2025;i++) S.stars[i]=3; S.notes=[80]; S.mem[80]=["k","Mochi","",""]; S.pawHelp[2011]=3; save();overlay=null;';
  const claim = 'openChest(80);if(overlay?.kind==="treasure")claimChest(overlay);overlay=null;';
  const paid = 'S.notes.includes(80) && S.chests.includes(80) && !chestReady(80) && S.mem[80][1]==="Mochi" && S.pawHelp[2011]===3';
  await check("chapter 81 claim survives every cut, 47 journal replay and settings", () => {
    const data=new Map(), s=storage(data), a=tab(s), images=[];
    a(chapter81 + "window.queue=[];navigator.locks={request:(name,work)=>new Promise(ok=>queue.push(()=>ok(work())))};");
    const set=s.setItem, remove=s.removeItem;
    s.setItem=function(k,v){set.call(this,k,v);images.push(new Map(data))};
    s.removeItem=k=>{remove(k);images.push(new Map(data))};
    a(claim+"while(queue.length)queue.shift()()");
    assert(a(paid+" && S.coins===5300"));
    const journal=[...images[0]].find(([k])=>k.startsWith(key+".pending."));
    assert(journal && JSON.parse(JSON.parse(journal[1]).body).later.chests.includes(80));
    for(const image of images) {
      const phone=storage(image), b=tab(phone,Math.random,undefined,legacy47);
      assert(b(quiet+" && S.coins===5300 && !S.chests.includes(80) && S.later.chests.includes(80)"));
      b("S.calm=!S.calm;save()");
      const c=tab(phone);
      assert(c(quiet+" && "+paid+" && S.coins===5300"));
      assert(c(claim+"S.coins===5300"));
    }
    console.log("chapter 81 claim cuts",images.length);
  });
  for (const mirror of [false, true]) await check("separate chest payments after " +
    (mirror ? "a quota-only mirror claim and delayed reopen" : "two simultaneous windows"), async () => {
    for (const chosen of [80, 81]) {
      const s=storage(), db=mirror ? database() : undefined, a=tab(s,Math.random,db);
      a(setup+";S.coins=5736;for(let i=2000;i<2050;i++)S.stars[i]=3;save()");
      db?.drain();
      const other=mirror ? null : tab(s);
      s.full=mirror;
      a(claim);
      db?.drain();
      s.full=false;
      if (mirror) {
        assert.equal(JSON.parse(s.getItem(key)).coins,5736);
        assert.deepEqual(JSON.parse(db.raw).later.chests,[80]);
      }
      const b=other || delayedPage(s,db).run;
      assert(b("S.coins===5736 && chestReady(81)"));
      b("openChest(81);claimChest(overlay);overlay=null");
      db?.drain();
      const pick=tab(s,Math.random,db);
      assert(pick("overlay?.choices?.length===2 && [80,81].every(n=>overlay.choices.some(g=>"+
        "g.chests.length===1 && g.chests[0]===n && g.coins===6036 && g.hats.length===1))"));
      await pick("useSave(overlay.choices.find(g=>g.chests.includes("+chosen+")))");
      db?.drain();
      const c=tab(s,Math.random,db), remaining=161-chosen;
      assert(c(quiet+" && !chestReady("+chosen+") && chestReady("+remaining+")"));
      c("openChest("+remaining+");claimChest(overlay);overlay=null");
      db?.drain();
      assert.deepEqual(JSON.parse(s.getItem(key)).later.chests,[80,81]);
      assert(tab(s,Math.random,db)(quiet+" && !chestReady(80) && !chestReady(81) && S.coins===6336 && new Set(S.hats).size===2"));
    }
  });
  await check("47 preserves later through pending win, archive, either choice and mirror", async () => {
    const data=new Map(), s=storage(data), db=database(), a=tab(s,Math.random,db);
    a(chapter81+claim);db.drain();
    const later=JSON.parse(data.get(key)).later;
    const b=tab(s,Math.random,db,legacy47);
    assert(b("S.later.chests.includes(80) && !S.chests.includes(80)"));
    b("navigator.locks={request:()=>new Promise(()=>{})};startLevel(1225);overlay=null;"+stepsTo(58));
    const journal=JSON.parse(data.get(b("activeJournal")));
    for(const raw of [journal.base,journal.body]) assert.deepEqual(JSON.parse(raw).later,later);
    const replay=tab(s,Math.random,db,legacy47);
    assert(replay(quiet+" && S.later.chests.includes(80) && S.stars[1225]===3"));
    db.drain();
    assert.deepEqual(JSON.parse(db.raw).later,later);
    assert.deepEqual(JSON.parse(replay('boundedCopy(" ".repeat(bestLimit+1),S)')).later,later);
    const pending=tab(storage(new Map([[key,db.raw]])));
    assert(pending(paid+" && S.coins===5325"));
    const t=tab(s,Math.random,undefined,legacy47);
    replay("startLevel(1226);overlay=null;"+finish);
    t("startLevel(1227);overlay=null;"+finish);
    const pair=JSON.parse(data.get(t("saveKeys(conflictPrefix)[0]")));
    for(const g of [pair.local,pair.remote]) assert.deepEqual(g.later,later);
    for(const reader of [legacy47,load]) for(const i of [1226,1227]) {
      const phone=storage(new Map(data)), pick=tab(phone,Math.random,undefined,reader);
      assert(pick("overlay.choices.length===2"));
      await pick("useSave(overlay.choices.find(g=>g.stars["+i+"]))");
      assert.deepEqual(JSON.parse(phone.getItem(key)).later,later);
      const c=tab(phone);
      assert(c(quiet+" && "+paid+" && S.stars["+i+"]===3 && S.coins===5350"));
      assert(c(claim+"S.coins===5350"));
    }
    const code=t("makeCode()");
    assert(!t("readCode("+JSON.stringify(code)+").later"));
  });
  await check("late mirror updates live 50 rewards and same-generation earnings unite", () => {
    const data=new Map(), s=storage(data), db=database(), a=tab(s,Math.random,db);
    a(chapter81);db.drain();
    const before=new Map(data);
    a(claim);db.drain();
    const b=tab(s,Math.random,db,legacy47);
    b("S.shapes=!S.shapes;save()");db.drain();
    const phone=storage(before), c=delayedPage(phone,db);
    assert(c.run("provisional && S.coins===5000 && chestReady(80)"));
    db.drain();
    assert(c.run("!provisional && !overlay?.choices && !saveWarned && S.coins===5300 && "+paid));
    assert(c.run(claim+"S.coins===5300"));
    const first=tab(s), second=tab(s);
    first('S.notes.push(81);S.mem[81]=["k","Luna","",""];S.pawHelp[2012]=3;save()');
    second('S.notes.push(82);S.mem[82]=["k","Bean","",""];S.pawHelp[2012]=1;save()');
    const both=quiet+' && '+paid+' && S.notes.join()==="80,81,82" && S.mem[81][1]==="Luna" && S.mem[82][1]==="Bean" && S.pawHelp[2012]===3';
    assert(second(both) && tab(s)(both));
  });
  await check("metadata alone from a late mirror reaches the live Album", () => {
    const data=new Map(), db=database(), a=tab(storage(data),Math.random,db);
    a(setup+";for(let i=2000;i<2025;i++) S.stars[i]=3;S.coins=5300;save()");db.drain();
    const before=storage(new Map(data));
    a('S.notes=[80];S.chests=[80];S.mem[80]=["k","Mochi","",""];S.pawHelp[2011]=3;save()');db.drain();
    const c=delayedPage(before,db);
    assert(c.run("provisional && S.coins===5300 && !S.chests.length"));
    db.drain();
    assert(c.run(quiet+" && !provisional && S.coins===5300 && "+paid));
    assert(tab(before)(quiet+" && "+paid));
  });
  await check("47 picking, playing and finishing a different Daily supersedes the opaque board", () => {
    const data=new Map(), s=storage(data), a=tab(s);
    a(setup+";S.stars[2199]=3;S.daily.pick=2199;S.daily.day=todayKey();playDaily();overlay=null;"+stepsTo(4));
    const b=tab(s,Math.random,undefined,legacy47);
    b("S.daily.day=todayKey();S.daily.pick=1199;save()");
    const reopen=()=>tab(storage(new Map(data)));
    assert(reopen()(quiet+" && !S.dailySpot && dailyIndex()===1199"));
    b("playDaily();overlay=null;"+stepsTo(5));
    assert(reopen()(quiet+" && S.dailySpot.board.slides===5 && dailyIndex()===1199"));
    b(stepsTo(solutions[1199].length));
    assert(reopen()(quiet+" && dailyDone() && !S.dailySpot && dailyIndex()===1199 && !markDaily()"));
  });
  await check("removed clock, later board, stale spares and unrelated games stay separate", () => {
    const data=new Map(), s=storage(data), a=tab(s);
    a(chapter81+claim+"S.stars[1999]=3;S.lastChapter=85;S.room.put.shelf='s_sunrise';startLevel(2025);overlay=null;"+stepsTo(4));
    const fields=JSON.parse(data.get(key)).later;
    assert(fields.put.shelf==="s_sunrise" && fields.spot.level===2025);
    const stale=generation=>{
      const x={...fields,generation,revision:99};
      return JSON.stringify([a("layoutHash("+JSON.stringify(x)+")"),x]);
    };
    a("delete S.room.put.shelf;save()");
    const b=tab(s,Math.random,undefined,legacy47);
    b("S.shapes=!S.shapes;save()");
    data.set(extra,stale(0));data.set(extra+".good",stale(0));
    assert(tab(s)(quiet+" && "+paid+" && !S.room.put.shelf && S.spot.level===2025"));
    const fresh=new Map(), other=storage(fresh), db=database();
    tab(other)(setup);
    for(const k of [extra,extra+".good"])fresh.set(k,stale(0));
    db.attempts.set(extra,stale(0));
    assert(tab(other,Math.random,db)(quiet+" && !S.spot && !S.notes.length && !S.chests.length && !S.room.put.shelf"));
    data.set(extra,stale(2));
    b("S.lastChapter=2;S.room.put.shelf='s_music';S.daily.day=todayKey();S.daily.pick=1199;save()");
    assert(tab(s)(quiet+" && "+paid+" && S.room.put.shelf==='s_music' && S.lastChapter===2 && S.daily.pick===1199"));
    const done=tab(s);
    done("resumeSpot();overlay=null;"+stepsTo(solutions[2025].length));
    assert(tab(s)(quiet+" && S.stars[2025] && !S.spot && "+paid));
    const raw=JSON.parse(data.get(key));
    delete raw.checksum; delete raw.counts;
    raw.later={...fields,put:{shelf:"s_music"},lastChapter:{toString:1},notes:[-1,999],pick:{pick:{toString:1}}};
    assert(tab(storage(new Map([[key,JSON.stringify(raw)]])))(quiet+" && S.stars[2025] && !S.spot && "+paid));
  });
  await check("broken pictures keep the v48 card and skip",brokenPictures);
  await check("v48 quota, interrupted lock and mirror recovery",storage48);
  await check("unfinished 1230 through 49/50/49/50, 48/50/48/50 and 48/47/50", () => {
    for(const path of [[legacy49,load,legacy49,load],[legacy48,load,legacy48,load],[legacy48,legacy47,load]]) {
      const s=storage();
      let prior;
      for(const source of path) {
        const run=tab(s,Math.random,undefined,source);
        if(!prior) run(setup+";startLevel(1229);overlay=null;"+stepsTo(22));
        else {
          assert.equal(run("makeCode()"),prior.code);
          assert.equal(run("JSON.stringify(S.spot.board)"),prior.board);
          assert.equal(run("JSON.stringify(S.spot.undo)"),prior.undo);
          run("resumeSpot();overlay=null;"+stepsTo(prior.slides+1));
        }
        prior={code:run("makeCode()"),board:run("JSON.stringify(S.spot.board)"),
          undo:run("JSON.stringify(S.spot.undo)"),slides:run("slides")};
      }
      const finish=tab(s);
      assert(finish("resumeSpot();overlay=null;"+stepsTo(solutions[1229].length)+
        'overlay.kind==="win" && S.stars[1229]===3 && S.coins===5025 && !S.spot'));
    }
  });
  await check("48/47/50 keeps later rewards without resuming the old 1803", () => {
    const phone=storage(), old=tab(phone,Math.random,undefined,legacy48);
    const route=JSON.parse(legacy48("tools/solutions.json"))[1802];
    old(setup+`;S.stars[2199]=3;S.notes=[87];S.chests=[87];S.pu.bell=5;
      solutions={1802:${JSON.stringify(route)}};startLevel(1802);overlay=null;`+stepsTo(Math.floor(route.length/2)));
    const middle=tab(phone,Math.random,undefined,legacy47);
    assert(middle("S.later.spot.level===1802 && !S.spot"));
    middle("S.shapes=true;save()");
    const now=tab(phone,Math.random,undefined,withCatalog(release("7f061fd"))(load));
    assert(now(`!S.spot && S.shapes && totalStars()===3603 && S.coins===5000 && S.pu.bell===5 &&
      S.stars[2199]===3 && S.notes.includes(87) && S.chests.includes(87)`));
    assert(now("startLevel(1802);L===LEVELS[1802] && !slides && !undoStack.length"));
  });
  await check("v48 to v50 preserves move 29, later rewards and the backup code", () => {
    const s = storage(), old = tab(s, Math.random, undefined, legacy48);
    old(setup + ";S.notes=[87]; S.chests=[87]; S.stars[2199]=3;" + startBoard + stepsTo(29));
    const now = tab(s);
    assert(now("GAME_VERSION===50 && totalStars()===3603 && S.coins===5736 && S.spot.board.slides===29 && S.spot.undo.length===29"));
    assert.equal(now("makeCode()"), old("makeCode()"));
    assert(now("S.notes.includes(87) && S.chests.includes(87)"));
  });
  for (const [version, previous] of [[47,legacy47],[48,legacy48],[49,legacy49]]) await check("all mixed v"+version+"/v50 scripts stop before save access", () => {
    const scripts = ["levels-data.js", ...["core","access","screens","notes","room","board-art","play","main"].map(id=>"js/"+id+".js")]
      .filter(file => load(file) !== previous(file));
    for (let mask = 1; mask < (1 << scripts.length) - 1; mask++) {
      const swapped = scripts.filter((_, i) => mask & (1 << i)), file = swapped.join(",");
      const source = p => swapped.includes(p) ? previous(p) : load(p);
      const w = page({ style:{width:375,height:667} }, source);
      const reads = [], writes = [];
      let frames = 2;
      w.localStorage = {getItem(k){ reads.push(k); return null; }, setItem(k){ writes.push(k); }, removeItem(k){ writes.push(k); }};
      Object.assign(w, {requestAnimationFrame(fn){ if (frames-- > 0) fn(0); }, setTimeout(){}, setInterval(){}});
      w.location.replace = () => {};
      try { w.runTags(source("index.html")); }
      catch (e) { assert.match(e.message,/Incomplete game files/); }
      assert.equal(vm.runInContext("levelsReady",w),false,file);
      // The shipped room script reads the local JPEG at evaluation.
      assert.deepEqual(reads, source("js/room.js") === legacy47("js/room.js") ? ["dropthebean.photo"] : [], file);
      assert.deepEqual(writes, [], file); w.dispose();
    }
  });
  await check("v47 to v50 preserves the 1,226 save and both code directions", () => {
    const s = storage(), v47 = tab(s, Math.random, undefined, legacy47);
    v47('S.setup=true;S.coins=5736;for(let i=0;i<1200;i++)S.stars[i]=3;S.notes=[0,71,79];S.chests=[0,71,79];' +
      'startLevel(1225);overlay=null;for(const [id,r,c] of solutions[levelIndex].slice(0,Math.ceil(solutions[levelIndex].length/2)))' +
      'doStep(beds.find(b=>b.id===id),r,c);saveProgress()');
    const halfway = JSON.parse(s.getItem(v47("SAVE_KEY")));
    assert.equal(Object.values(halfway.stars).reduce((a,b)=>a+b,0), 3600);
    assert.equal(halfway.coins, 5736);
    assert.equal(halfway.spot.level, 1225);
    const v50 = tab(s);
    assert(v50("GAME_VERSION===50 && LEVELS.length===2500 && totalStars()===3600 && S.coins===5736"));
    assert(v50("S.spot.level===1225 && S.spot.board.slides>0 && S.notes.includes(79) && S.chests.includes(79)"));
    const oldCode = v47("makeCode()"), readOldCode = v50("readCode(" + JSON.stringify(oldCode) + ")");
    assert(readOldCode && readOldCode.stars[1199] === 3 && readOldCode.coins === 5736);
    const compatible = v50('S.stars[1999]=3;S.mem[79]=["k","Bean","",""];makeCode()');
    assert(v47("readCode("+JSON.stringify(compatible)+").mem[79][1]==='Bean'"));
    for (const edit of ['g.room.put.shelf="s_sunrise"', 'g.daily={day:todayKey(),pick:1999}', 'g.pawHelp[1999]=1']) {
      const special = v50('(()=>{const g=readCode(makeCode());'+edit+';return makeCode(g)})()');
      assert.equal(v47("readCode("+JSON.stringify(special)+")"), null, edit);
    }
    v50("S.stars[2199]=3;S.notes.push(87);S.chests.push(87);S.coins=6000");
    const newCode = v50("makeCode()"), v47Decoded = v47("readCode(" + JSON.stringify(newCode) + ")");
    const v50Decoded = v50("readCode(" + JSON.stringify(newCode) + ")");
    assert(v50Decoded?.stars[2199] === 3 && v50Decoded.notes.includes(87) && v50Decoded.chests.includes(87), "chapter 88 bitfields");
    assert.equal(v47Decoded, null, "v47 must refuse a v48 code instead of importing only part of its 88 chapters");
    const snapshot = () => Array.from({ length: s.length }, (_, i) => [s.key(i), s.getItem(s.key(i))]);
    const before = snapshot(), live = v47("saveBody(S)");
    v47('toastMsg=overlay=null;restoreBox.value='+JSON.stringify(newCode)+';restoreFromCode()');
    assert.equal(v47("toastMsg.text"),"That code doesn't look right");
    assert(v47("!overlay")); assert.equal(v47("saveBody(S)"),live);
    v47('dismissToast(); screen="backup"; window.FileReader=class{readAsText(f){this.result=f.text;this.onload()}}; gotFile({text:'+JSON.stringify(newCode)+'})');
    assert.equal(v47("toastMsg.text"),"No save found in that file.");
    assert(v47("!overlay")); assert.equal(v47("saveBody(S)"),live);
    for (const [run, version] of [[v47,50],[v50,47]]) {
      assert(run(`checkingSave=true; levelsReady=false; window.asked=false;
        window.MessageChannel=class{constructor(){this.port1={close(){}};this.port2={postMessage:data=>this.port1.onmessage({data})}}};
        navigator.serviceWorker={controller:{postMessage(m,p){asked=m;p[0].postMessage('drop-the-bean-v${version}')}},getRegistration:async()=>null};
        checkWindows(); asked==="open-save" && checkingSave && !levelsReady`));
    }
    assert.equal(v47("GAME_VERSION"), 47);
    assert.equal(v50("GAME_VERSION"), 50);
    assert.deepEqual(snapshot(), before, "a mismatched live window must not take the save lock or rewrite progress");
  });
  await check("v46 save upgrades directly to v50", () => {
    for (const n of [8,29]) {
      const s = storage(), v46 = tab(s, Math.random, undefined, legacy46);
      v46(setup + ";" + startBoard + stepsTo(n).replace("pushUndo","undoStack.push"));
      const v50 = tab(s);
      assert(v50('GAME_VERSION===50 && totalStars()===3600 && S.coins===5736 && S.spot.level===1225'));
      assert.equal(v50("S.spot.board.slides"),n);
      assert.equal(v50("S.spot.undo.length"),n);
    }
  });
  await check("v49 completion unlocks 2201, chapter 100 survives save and backup", () => {
    const phone = storage(), old = tab(phone, Math.random, undefined, legacy49);
    old('S.setup=true;for(let i=0;i<2200;i++)S.stars[i]=3;S.coins=9000;S.notes=[0,79,87];S.chests=[0,79,87];save()');
    const run = tab(phone);
    assert(run('nextUnsolved()===2200 && totalStars()===6600 && S.coins===9000 && S.chests.includes(87)'));
    assert.equal(run("makeCode()"), old("makeCode()"));
    run('S.notes.push(88,99); S.chests.push(88,99); S.lastChapter=99; S.stars[2499]=3; S.perfect[2499]=1; save()');
    const again = tab(phone);
    const text = JSON.stringify(again("makeCode()"));
    assert.equal(old("readCode("+text+")"), null, "v49 must reject a partial chapter 100 restore");
    assert.equal(tab(storage(), Math.random, undefined, legacy48)("readCode("+text+")"), null);
    assert(again('S.lastChapter===99 && [S,readCode(makeCode())].every(g=>g.notes.join()==="0,79,87,88,99" && g.chests.join()===g.notes.join() && g.stars[2499]===3 && g.perfect[2499] && g.coins===9000)'));
  });
  await check("finished 1,800 player gets level 1,801; mixed catalogs fail closed", () => {
    const source = load, levels = vm.runInNewContext(load("levels-data.js") + "\nwindow.LEVELS", {window:{}}), s = storage(), old = tab(s, Math.random, undefined, legacy47);
    old('S.setup=true;for(let i=0;i<1800;i++)S.stars[i]=3;S.coins=9000;S.notes=[0,79];S.chests=[0,79];save()');
    const run = tab(s);
    assert(run('nextUnsolved()===1800 && totalStars()===5400 && S.coins===9000 && S.notes.includes(79)'));
    run('go("home");drawHome()');
    assert(run('homeUI.next===1800 && buttons.some(b=>b.label==="Play level 1801" && b.onTap===homeUI.start) && homeUI.line.includes("Pajama Party")'),
      run('JSON.stringify({next:homeUI.next,line:homeUI.line,buttons:buttons.map(b=>b.label),count:LEVELS.length,done:Object.keys(S.stars).length})'));
    assert.equal(run('chapterCount()'), 100);
    assert.equal(run('chapterTitle(72)'), "Pajama Party");
    assert.equal(run('chapterTitle(79)'), "Two Thousand Dreams");
    assert.equal(run('chapterTitle(80)'), "Sunrise Stretch");
    assert.equal(run('chapterTitle(87)'), "Good Morning, Bean");
    assert(run('SEASON_ENDS.slice(-4).join()==="2000,2200,2400,2500" && isGolden(1999) && isGolden(2199) && KEEPSAKES.find(q=>q.level===2000)?.id==="s_sunrise" && KEEPSAKES.find(q=>q.level===2200)?.id==="p_morning"'));
    assert(run('unpackBits(packBits([99]),100).join()==="99" && !unpackBits("!!!",100).length && chapList([99,100,-1,99]).join()==="99"'), "damaged or out-of-range chapter bits");
    const damaged = run('parseSave(JSON.stringify({stars:{2499:3,bad:2},coins:5736,notes:[99,100,-1,99],chests:[99,100]}))');
    assert(damaged.stars[2499] === 3 && damaged.coins === 5736 && damaged.notes.join() === "99" && damaged.chests.join() === "99",
      "bad chapter data changed stars, coins, or the valid chapter 100 mark");
    run('screen="chapters";chapScroll=chapMax();drawChapters()');
    assert(run('buttons.some(b=>b.label.includes("Chapter 100") && b.label.includes("Always, Bean"))'), "last chapter row not reachable");
    run('buttons.find(b=>b.label.includes("Chapter 100") && b.label.includes("Always, Bean")).onTap()');
    assert(run('screen==="levels" && page===99'), "last chapter did not open");
    const v46 = tab(storage(), Math.random, undefined, legacy46);
    const older = v46('S.setup=true;S.coins=5736;S.stars[1225]=3;S.notes=[79];S.chests=[79];makeCode()');
    const imported = run('readCode(' + JSON.stringify(older) + ')');
    assert(imported && imported.stars[1225] === 3 && imported.coins === 5736 && imported.notes.includes(79), "v46 code upgrade");
    assert(run('!usableLevels(LEVELS.slice(0,1800))'));
    const mixed = levels.slice(); mixed[2199] = structuredClone(mixed[2199]); mixed[2199].map[0] = "x";
    const bad = path => path === "levels-data.js" ? source(path).replace(/window\.LEVELS = [\s\S]*$/, "window.LEVELS = " + JSON.stringify(mixed) + ";") : source(path);
    assert.equal(tab(storage(), Math.random, undefined, bad)("usableLevels(LEVELS)"), false);
  });
  await check("Home holes, last twenty Album notes, stickers, totals and Daily", () => {
    const run = tab(storage());
    run(`S.setup=true; screen="home"; overlay=null;S.stars[2499]=3;drawHome()`);
    assert(run('homeUI.next===0 && homeUI.play.box.onTap===homeUI.start && todayItems().some(q=>q.icon==="nap" && q.ready)'));
    assert.equal(run("dailyIndex()"),2499);
    run("playDaily();overlay=null;" + finish);
    assert(run("dailyDone() && !markDaily() && levelsDone()===1 && S.coins===101"));
    run(`for(let i=0;i<2500;i++)S.stars[i]=3;delete S.stars[1225];drawHome()`);
    assert(run('homeUI.next===1225 && homeUI.play.box.onTap===homeUI.start && chaptersDone()===99'));
    run('S.stars[1225]=3; S.lastChapter=99; page=-1;drawHome()');
    assert(run('homeUI.next===0 && homeUI.play.box.onTap===openComplete && chapterAnchor()===99'));
    assert(run('statsRows()[0][1]===2500 && statsRows()[1][1]===7500 && chaptersDone()===100 && STICKERS.find(s=>s.id==="ch10").got()'));
    for (let n=99; n>=80; n--) {
      run("openAlbum();overlay=null;albumTab='chapters';albumPage=-1;buttons=[];drawAlbum()");
      assert.equal(run('latestNote()'),n);
      assert(run('buttons.find(b=>b.label.startsWith("Chapter '+(n+1)+',")).onTap();overlay.n==='+n+' && noteText(overlay.n)===NOTES[overlay.n]'));
      run("closeNote()");
    }
    assert(run("loadSave().notes.join()==='80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99'"));
  });
  await check("four golden finales, notes, replay and last bed", () => {
    for (const n of [2000,2200,2400,2500]) {
      const run = tab(storage());
      run('S.setup=true; S.peekGift=true; for(let i=0;i<'+(n-1)+';i++) S.stars[i]=3;startLevel('+(n-1)+');overlay=null;'+finish);
      assert(run("overlay.kind==='note' && overlay.prev.golden && overlay.prev.coins===150 && S.coins===210 && chestReady(overlay.n) && S.mem[overlay.n]"));
      run("closeNote()");
      assert.equal(run("overlay?.kind==='complete'"),n===2500);
      run('overlay=null;startLevel('+(n-1)+');overlay=null;'+finish);
      assert(run("!overlay && S.coins===211 && loadSave().coins===211"));
    }
  });
  if(failures.length) throw Error("Failed: "+failures.join(", "));
}

// --damage [first last]. Unsealed device saves can have a sound wallet
// and campaign but corrupt preferences, purchases or board snapshots.
// Drive all eleven screens through the real loader and canvas renderer.
function damageChecks(first = 1, last = 2000) {
  const data = new Map(), run = tab(storage(data));
  const key = run("SAVE_KEY");
  const fixture = run(`S.setup = S.shapesSeen = S.keepsakesSeen = true;
    S.coins = 5736; S.stars = {0:3, 249:2, 699:3, 799:1, 1224:2}; S.perfect[0] = 1;
    S.names.k = "Bean"; S.hats = ["bow"]; S.necks = ["scarf"]; S.wear.g = ["bow","scarf"];
    S.ownCats["cat-custom"] = cleanCoat(makerStart); S.mem[0] = ["k","Bean","bow","scarf"];
    S.room = { own:["b_box"], put:{bed:"b_box"} }; S.shop.scroll.hat = 2;
    S.notes = [0]; S.chests = [0]; S.twists = [1]; S.favorites = ["bow"];
    S.daily = {day:todayKey(), pick:2, last:"", paid:[[19700,19701]], borrowed:true, zone:0, streak:2};
    startLevel(2,true); saveProgress(); startLevel(1225); saveProgress();
    JSON.stringify({...S, preservedSpots:[], lastChapter:49})`);
  const paths = [];
  function fields(value, path = []) {
    if (path.length) paths.push(path);
    if (!value || typeof value !== "object") return;
    for (const k of Object.keys(value)) if (!["coins","stars"].includes(k)) fields(value[k], [...path, k]);
  }
  fields(JSON.parse(fixture));
  const bad = [null, false, true, -1, .1, 0, 1e60, [], [null], {}, {toString:0}, "0", "constructor", "x".repeat(2048)];
  run(`window.tryScreens = () => {
    overlay = opening = toastMsg = null; screen = "home"; S = loadSave();
    const verify = game => {
      if (game.coins !== 5736 || game.stars[0] !== 3 || game.stars[249] !== 2 ||
          game.stars[699] !== 3 || game.stars[799] !== 1 || game.stars[1224] !== 2) throw Error("lost earnings");
    };
    const draw = () => { fade = 0; update(.02); render(); verify(S); };
    verify(S); showSavedGame(); go("home"); draw();
    homeUI.today.onTap(); draw(); overlay = null; playDaily(); draw();
    go("levels"); draw(); openChapters(); draw(); openShop(); draw();
    go("room"); draw(); go("mycat"); draw(); openMaker(); draw();
    openAlbum(); draw(); openGoodnight(); draw(); makerBack(); openBackup(); draw();
    verify(readCode(makeCode())); if (S.spot) { resumeSpot(); draw(); }
    if (!saveProgress()) throw Error("could not resave");
    verify(loadSave());
  }`);
  for (let seed = first; seed <= last; seed++) {
    let state = seed;
    const pick = n => Math.floor(((state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296) * n);
    const game = JSON.parse(fixture), changes = [];
    for (let i = 0; i < 6; i++) {
      const path = paths[i ? pick(paths.length) : (seed - 1) % paths.length];
      const obj = path.slice(0,-1).reduce((v,k) => v?.[k],game);
      if (!obj || typeof obj !== "object") continue;
      const j = pick(bad.length);
      obj[path.at(-1)] = structuredClone(bad[j]);
      changes.push(path.join(".") + "=" + j);
    }
    game.stars.bad = bad[pick(bad.length)];
    data.clear(); data.set(key, JSON.stringify(game));
    try { run("tryScreens()"); }
    catch (e) { console.error("Damage seed", seed, changes); throw e; }
  }
  console.log("Damaged saves", first, "through", last, "passed on all 11 screens");
}

(async () => {
  if (process.argv[2] === "--campaign") return campaign();
  if (process.argv[2] === "--mixed") return mixed(...process.argv.slice(3).map(Number));
  if (process.argv[2] === "--damage") return damageChecks(...process.argv.slice(3).map(Number));
  if (process.argv[2] === "--upgrade") return upgradeChecks();
  if (process.argv[2] === "--fresh49") return checkContinues(legacy49,+process.argv[3]||1801,+process.argv[4]||2200);
  if (process.argv[2] === "--fresh50") return checkContinues(load,+process.argv[3]||2201,+process.argv[4]||2500);
  if (process.argv[2] === "--fresh48") return fresh48(+process.argv[3]||1801,+process.argv[4]||2200,process.argv[5]);
  if (process.argv[2] === "--midpoints") return midpoints(...process.argv.slice(3).map(Number));
  const first = +(process.argv[2] || 1), last = +(process.argv[3] || 500), failures = [];
  if (first === 1) { await ownCatChecks(); await audit(); await upgradeChecks(); }
  for (let seed = first; seed <= last; seed++) {
    try { await simulate(seed); }
    catch (e) { failures.push(seed); if (failures.length <= 5) console.error(seed, e.message); }
  }
  console.log("Seeds", first, "through", last, "failed:", JSON.stringify(failures));
  if (failures.length) process.exitCode = 1;
})();
