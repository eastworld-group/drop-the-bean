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
function tab(store, random) {
  const w = page({ style: { width: 375, height: 812 } }, load);
  Object.assign(w, { localStorage: store, solutions, random, requestAnimationFrame() {}, setInterval() {}, setTimeout() {} });
  const run = code => vm.runInContext(code, w);
  run("Math.random = random");
  w.runTags(load("index.html"));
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
async function simulate(seed) {
  let state = seed;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = n => Math.floor(random() * n);
  const data = new Map();
  const store = {
    get length() { return data.size; }, key: i => [...data.keys()][i], getItem: k => data.get(k) ?? null,
    setItem(k, v) { if (this.full) throw Error("full"); data.set(k, String(v)); }, removeItem: k => data.delete(k)
  };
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
  const store = {
    get length() { return data.size; }, key: i => [...data.keys()][i], getItem: k => data.get(k) ?? null,
    setItem(k, v) { data.set(k, String(v)); }, removeItem(k) { data.delete(k); }
  };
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
  Object.assign(p, {localStorage:store, File, requestAnimationFrame(){}, setTimeout(){}, setInterval(){}});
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
  const c = tab(store, Math.random);
  assert(c('render(); S.hero==="k" && S.catGone.length===96 && Object.keys(S.ownCats).length===6 && JSON.stringify(S.ownCats).length < 2000'));
  assert.equal(c('S.stars[1225]'),3);
}
(async () => {
  await ownCatChecks();
  const first = +(process.argv[2] || 1), last = +(process.argv[3] || 300), failures = [];
  for (let seed = first; seed <= last; seed++) {
    try { await simulate(seed); }
    catch (e) { failures.push(seed); if (failures.length <= 5) console.error(seed, e.message); }
  }
  console.log("Seeds", first, "through", last, "failed:", JSON.stringify(failures));
  if (failures.length) process.exitCode = 1;
})();
