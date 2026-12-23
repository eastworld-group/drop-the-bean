"use strict";
/* ==================================================================
   DROP THE BEAN - self-test. One tap checks a whole update:
   - every level is replayed from its stored solution (tools/solutions.json)
   - the level data is checked for mistakes
   - every screen and pop-up card is drawn at seven screen sizes, with an
     empty save and a full save, with Calm motion off and on
   - backup codes are made, read back, damaged and restored
   - every sound file the game names is fetched
   The real game files run inside a hidden frame. Before any of them runs, the frame's
   saved data is swapped for an in-memory stand-in, sound is switched off, the service
   worker is not registered, and the game's own animation loop is never started: each
   frame is driven from here with the game's update(dt) and render().
=================================================================== */
(() => {
  // node tests/selftest.js runs the real worker in isolation, without
  // registering it or opening the phone's Cache Storage.
  if (typeof window === "undefined") {
    workerCheck().then(() => console.log("Service worker checks passed"));
    return;
  }
  async function workerCheck() {
    const assert = require("node:assert/strict");
    const source = require("node:fs").readFileSync(require.resolve("../sw.js"), "utf8");
    const root = "https://example.test/game/", events = {}, stores = new Map();
    class SiteRequest extends Request {
      constructor(path, init) { super(new URL(path, root), init); }
    }
    const url = key => new URL(key.url || key, root).href.split("?")[0];
    const caches = {
      async open(name) {
        if (!stores.has(name)) stores.set(name, new Map());
        const files = stores.get(name);
        return {
          match: async key => files.get(url(key))?.clone(),
          put: async (key, value) => files.set(url(key), value),
          keys: async () => [...files.keys()].map(key => new SiteRequest(key)),
        };
      },
      keys: async () => [...stores.keys()],
      delete: async name => stores.delete(name),
    };
    function answer(body, mime, redirected = false, type = "basic") {
      const res = new Response(body, { headers: { "Content-Type": mime } });
      // Node's synthetic responses are "default". Model a same-origin fetch
      // and preserve its response metadata when the cache returns a copy.
      Object.defineProperties(res, { type: { value: type }, redirected: { value: redirected },
        clone: { value: () => answer(body, mime, redirected, type) } });
      return res;
    }
    let network, calls = 0, expire;
    let tabs = [], tookOver = 0;
    const worker = { addEventListener: (kind, fn) => { events[kind] = fn; },
      clients: { matchAll: async () => tabs }, skipWaiting: async () => { tookOver++; } };
    const cacheName = Function("self", "caches", "fetch", "Request", "setTimeout", "clearTimeout", source + "\nreturn CACHE;")(
      worker, caches, async req => { calls++; return network(url(req)); }, SiteRequest,
      (fn, ms, result) => { assert.equal(ms, 3000); expire = () => fn(result); }, () => {});
    function run(kind) {
      let promise;
      events[kind]({ waitUntil: work => { promise = work; } });
      return promise;
    }
    function get(path, headers) {
      let response;
      events.fetch({ request: new SiteRequest(path, { headers }), respondWith: work => { response = work; }, waitUntil() {} });
      return response;
    }
    // SAVEFIX2 — exercise the actual pinned manifest and shipped bytes.
    const fs = require("node:fs"), join = require("node:path").join;
    const read = file => fs.readFileSync(join(__dirname, "..", file));
    const download = path => {
      const file = path.slice(root.length) || "index.html";
      return answer(read(file), file.endsWith(".js") ? "application/javascript; charset=UTF-8" :
        file === "index.html" ? "text/html" : "application/octet-stream");
    };
    const checkFile = async path => {
      const file = url(path).slice(root.length) || "index.html";
      assert.deepEqual(Buffer.from(await (await get(path)).arrayBuffer()), read(file), file);
    };
    const repair = async () => {
      let result, job;
      events.message({ data: "repair-shell", ports: [{ postMessage: ok => { result = ok; } }], waitUntil: p => { job = p; } });
      await job;
      return result;
    };
    const open = caches.open;
    caches.open = async () => { throw Error("cache unavailable"); };
    network = download;
    await checkFile("js/main.js");
    network = () => answer("wrong", "text/javascript");
    assert.equal((await get("js/main.js")).status, 503);
    caches.open = open;
    const old = await open("drop-the-bean-v1");
    await old.put("js/main.js", answer("old", "text/javascript"));
    await open("another-game");
    for (const bad of [answer("login", "text/html", true), answer("", "text/javascript"),
      answer(Buffer.alloc(read("levels-data.js").length), "text/javascript")]) {
      network = path => path.endsWith("levels-data.js") ? bad : download(path);
      await assert.rejects(run("install"));
      assert.equal(await (await old.match("js/main.js")).text(), "old");
    }
    network = path => { if (path.endsWith(".wav")) throw Error("optional"); return download(path); };
    assert.equal(tookOver, 0, "a broken download replaced the game");
    await run("install");
    assert.equal(tookOver, 1, "a finished download never took over");
    // An open page gets time to finish loading, then the release still steps in.
    tabs = [{}]; expire = null;
    const staged = run("install");
    while (!expire) await new Promise(resolve => setImmediate(resolve));
    assert.equal(tookOver, 1);
    expire(); await staged;
    assert.equal(tookOver, 2, "an open tab held back the update");
    assert(stores.has("drop-the-bean-v1"));
    await run("activate");
    assert(!stores.has("drop-the-bean-v1"));
    assert(stores.has("another-game") && stores.has("drop-the-bean-music") && stores.has(cacheName));
    calls = 0;
    network = () => answer("next", "text/javascript");
    for (const path of ["./", "index.html", "js/main.js?v=2", "levels-data.js"]) await checkFile(path);
    assert.equal(calls, 0, "mixed a network script into the cached release");
    const primary = stores.get(cacheName), spare = stores.get(cacheName + "-good");
    primary.delete(url("js/play.js"));
    await checkFile("js/play.js");
    assert(primary.has(url("js/play.js")));
    primary.set(url("levels-data.js"), answer("", "text/javascript"));
    network = () => { throw Error("offline"); };
    assert.equal(await repair(), true);
    await checkFile("levels-data.js");
    for (const files of [primary, spare]) files.delete(url("js/play.js"));
    network = () => answer("next", "text/javascript");
    assert.equal((await get("js/play.js")).status, 503);
    assert.equal(await repair(), false);
    network = download;
    assert.equal(await repair(), true);
    network = () => { throw Error("offline"); };
    await checkFile("js/play.js");
    const effect = "sounds/sfx-win.wav";
    primary.set(url(effect), answer("release", "audio/wav"));
    for (const bad of [answer("login", "text/html"), answer("login", "audio/wav", true), answer("opaque", "audio/wav", false, "opaque")]) {
      network = () => bad;
      assert.equal(await (await get(effect)).text(), "release");
    }
    network = () => new Promise(() => {});
    const slow = get(effect);
    await new Promise(resolve => setImmediate(resolve));
    expire();
    assert.equal(await (await slow).text(), "release");
    // end SAVEFIX2
    network = () => answer("abcd", "audio/mp4");
    const range = await get("sounds/track.m4a", { Range: "bytes=1-2" });
    assert.equal(range.status, 206);
    assert.equal(await range.text(), "bc");
    assert(stores.get("drop-the-bean-music").has(url("sounds/track.m4a")));
    assert(!stores.get(cacheName).has(url("sounds/track.m4a")));
  }
  const ROOT = new URL("../", location.href).href;        // the game's folder (works on GitHub Pages and locally)
  const RUN_ID = Date.now().toString(36);                  // makes the browser fetch fresh copies of the game files
  const $ = id => document.getElementById(id);

  // Sizes to draw at: [width, height, name, notch and home bar of that phone]
  const SIZES = [
    [375, 812, "iPhone 11 Pro size", { t: 47, b: 34 }],
    [390, 844, "iPhone 14 size", { t: 47, b: 34 }],
    [430, 932, "large iPhone", { t: 59, b: 34 }],
    [375, 667, "compact iPhone", { t: 0, b: 0 }],
    [320, 480, "small old phone", { t: 20, b: 0 }],
    [667, 375, "phone on its side", { t: 0, b: 0 }],
    [1280, 600, "computer window", { t: 0, b: 0 }],
  ];

  // Hooks for checking the checker (used only by hand, from the browser's console):
  // selfTest.hooks.solutions = sol => sol      changes the solutions before they are used
  // selfTest.hooks.gameLoaded = (win, phase) => {}   runs each time the game is loaded into the frame
  const selfTest = window.selfTest = { hooks: {} };

  /* ---------- small helpers ---------- */
  // Let the page breathe between chunks of work. A message is not slowed down in a background tab.
  const channel = new MessageChannel(), waiting = [];
  channel.port1.onmessage = () => { const fn = waiting.shift(); if (fn) fn(); };
  const breathe = () => new Promise(resolve => { waiting.push(resolve); channel.port2.postMessage(0); });
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const fresh = url => url + (url.includes("?") ? "&" : "?") + "selftest=" + RUN_ID;
  const plural = (n, one, many) => n.toLocaleString("en-US") + " " + (n === 1 ? one : many || one + "s");
  // A short, plain reason from an error: its message and where in the game it happened.
  function describe(e) {
    if (e === null || e === undefined) return "unknown error";
    if (typeof e !== "object") return String(e);
    let where = "";
    for (const m of String(e.stack || "").matchAll(/\/((?:js\/)?[\w.-]+\.js)(?:\?[^:)\s]*)?:(\d+):\d+/g)) {
      if (/selftest\.js/.test(m[1])) continue;                // the first place in the game itself, not in this test
      where = " (at " + m[1] + " line " + m[2] + ")"; break;
    }
    return (e.name && e.name !== "Error" ? e.name + ": " : "") + (e.message || String(e)) + where;
  }

  async function getText(path) {
    const res = await fetch(fresh(ROOT + path), { cache: "no-store" });
    if (!res.ok) throw new Error("could not fetch " + path + " (status " + res.status + ")");
    return res.text();
  }

  // An in-memory stand-in for localStorage. The game reads and writes this one instead.
  function memoryStorage() {
    const data = new Map();
    return {
      get length() { return data.size; },
      key: i => Array.from(data.keys())[i] ?? null,
      getItem: k => (data.has(String(k)) ? data.get(String(k)) : null),
      setItem: (k, v) => { data.set(String(k), String(v)); },
      removeItem: k => { data.delete(String(k)); },
      clear: () => data.clear(),
    };
  }

  /* ---------- the player's real save: kept safe ---------- */
  let saveKeyPrefix = "dropthebean";
  function realSaveSnapshot() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(saveKeyPrefix)) out[k] = localStorage.getItem(k);
      }
    } catch (e) { /* storage blocked: nothing to protect */ }
    return out;
  }
  // The game in the test frame only ever sees the stand-in. As a second lock, any write that still
  // reaches the real storage from inside the frame is refused and counted here.
  let realBefore = null, blockedWrites = [];
  function changedKeys() {
    if (!realBefore) return [];
    const now = realSaveSnapshot();
    return Array.from(new Set(Object.keys(realBefore).concat(Object.keys(now)))).filter(k => realBefore[k] !== now[k]);
  }

  /* ---------- results ---------- */
  const GROUPS = [
    ["levels", "Every level replayed"],
    ["guides", "Teaching levels"],
    ["data", "Level data"],
    ["screens", "Screens and cards drawn"],
    ["codes", "Backup codes"],
    ["sounds", "Sound files and playback"],
    ["safety", "Hidden and safe"],
  ];
  let results = [], planned = 0, done = 0, failed = 0, running = false, startedAt = 0, finishedIn = 0, foundNote = "";
  function record(group, name, reason) {
    results.push({ group, name, ok: !reason, reason: reason || "" });
    done++; if (reason) failed++;
    tickUI();
  }
  let lastUI = 0;
  function tickUI(force) {
    const now = performance.now();
    if (!force && now - lastUI < 120) return;
    lastUI = now;
    $("barFill").style.width = (planned ? Math.min(100, (done / planned) * 100) : 0).toFixed(1) + "%";
    $("count").textContent = plural(done, "check") + " done of about " + planned.toLocaleString("en-US") + (failed ? ", " + failed + " failed" : ", none failed");
  }
  const say = text => { $("now").textContent = text; };

  /* ---------- the game inside a hidden frame ---------- */
  let game = null, frameHTML = "", gameTags = "";
  function showStage(w, h, label) {
    const box = $("stageBox"), stage = $("stage");
    const k = Math.min(1, 300 / w, 220 / h);
    box.style.width = Math.round(w * k) + "px"; box.style.height = Math.round(h * k) + "px";
    stage.style.transform = `scale(${k})`;
    $("stageLabel").textContent = label || (w + " x " + h);
  }
  function closeGame() {
    if (game && game.fr) game.fr.remove();
    game = null;
  }
  // Load the real game into a fresh frame of this size. Resolves with helpers to drive it.
  async function openGame(w, h, phase, store = memoryStorage()) {
    closeGame();
    const fr = document.createElement("iframe");
    fr.title = "Game being tested"; fr.tabIndex = -1; fr.setAttribute("aria-hidden", "true");
    fr.style.width = w + "px"; fr.style.height = h + "px";
    $("stage").appendChild(fr);
    showStage(w, h);
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("the game did not finish loading in 30 seconds")), 30000);
      window.__selftestReady = win => { clearTimeout(timer); resolve(win); };
      window.__selftestFail = msg => { clearTimeout(timer); reject(new Error(msg)); };
    });
    // Runs inside the frame before any game file. Returns false (and nothing of the game loads) if
    // the stand-in save could not be put in place.
    window.__selftestPrepare = win => {
      try {
        Object.defineProperty(win, "localStorage", { configurable: true, get: () => store });
        Object.defineProperty(win, "sessionStorage", { configurable: true, get: () => store });
        if (win.localStorage !== store) return false;
        const proto = win.Storage && win.Storage.prototype;      // the real storage: writes are refused
        if (proto) for (const m of ["setItem", "removeItem", "clear"]) {
          const orig = proto[m];
          proto[m] = function (...args) {
            blockedWrites.push(m + "(" + String(args[0] || "") + ")");
            if (this === store) return orig.apply(this, args);
          };
        }
      } catch (e) { return false; }
      // The frame uses a synchronous memory store. There are no other
      // writers unless a test explicitly simulates one.
      Object.defineProperty(win.navigator, "locks", { configurable: true, value: undefined });
      win.__errors = [];
      win.addEventListener("error", e => { win.__errors.push(describe(e.error || e.message)); });
      win.addEventListener("unhandledrejection", e => { win.__errors.push("unhandled promise: " + describe(e.reason)); });
      win.requestAnimationFrame = () => 0;                     // the game's own loop never starts
      win.cancelAnimationFrame = () => {};
      win.AudioContext = undefined; win.webkitAudioContext = undefined;   // no sound at all
      try { win.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; } catch (e) { /* fine */ }
      const quiet = () => Promise.resolve(false);
      try { Object.defineProperty(win.navigator, "serviceWorker", { configurable: true, value: { register: quiet, getRegistrations: () => Promise.resolve([]), addEventListener() {} } }); } catch (e) { /* fine */ }
      try { Object.defineProperty(win.navigator, "storage", { configurable: true, value: { persist: quiet, persisted: quiet } }); } catch (e) { /* fine */ }
      try { Object.defineProperty(win.navigator, "share", { configurable: true, value: undefined }); } catch (e) { /* fine */ }
      return true;
    };
    window.__selftestTags = phase === "missing" ? gameTags.replace(/<script src="[^"]*levels-data\.js[^"]*"[^>]*><\/script>/, "") : gameTags;
    const doc = fr.contentDocument;
    doc.open(); doc.write(frameHTML); doc.close();
    const win = await ready;
    const g = { fr, win, store, w, h, bad: null };
    g.ev = code => win.eval(code);                             // runs code in the game's own global scope
    if (win.__errors.length) throw new Error("the game had an error while loading: " + win.__errors[0]);
    g.lib = g.ev("({" + Object.values(LIB).map(fn => fn.toString()).join(",\n") + "})");
    watchNumbers(g);
    game = g;
    if (selfTest.hooks.gameLoaded) selfTest.hooks.gameLoaded(win, phase);
    return g;
  }
  // Change the frame's size and tell the game, like turning or resizing a phone.
  function setSize(g, w, h, safe, label) {
    g.fr.style.width = w + "px"; g.fr.style.height = h + "px"; g.w = w; g.h = h;
    showStage(w, h, label);
    g.win.__safe = safe || { t: 0, b: 0 };
    g.ev("safeArea = function () { return window.__safe; }");  // pretend there is a notch and a home bar
    g.ev("resize()");
    if (g.ev("W") !== w || g.ev("H") !== h) {                   // the frame had not caught up yet: set it by hand
      g.ev(`W = ${w}; H = ${h}; cv.width = ${w}; cv.height = ${h}; ctx.setTransform(1, 0, 0, 1, 0, 0); layout();`);
    }
  }
  // Canvas drawing quietly ignores broken numbers (NaN), so a layout mistake would draw nothing
  // and nobody would notice. Note the first one, and where it came from.
  function watchNumbers(g) {
    const ctx = g.ev("ctx");
    for (const m of ["fillRect", "strokeRect", "clearRect", "rect", "roundRect", "moveTo", "lineTo", "arc", "arcTo", "ellipse",
      "quadraticCurveTo", "bezierCurveTo", "translate", "scale", "rotate", "fillText", "strokeText", "drawImage", "setTransform", "transform"]) {
      const orig = ctx[m];
      if (typeof orig !== "function") continue;
      ctx[m] = function (...args) {
        if (!g.bad) for (const v of args) {
          if (typeof v === "number" && !Number.isFinite(v)) {
            g.bad = m + "(" + args.map(a => (typeof a === "number" ? String(Math.round(a * 10) / 10) : typeof a)).join(", ") + ")" + (describe(new Error("")).replace(/^.*?(\(at|$)/, " $1"));
            break;
          }
        }
        return orig.apply(this, args);
      };
    }
  }
  // Run one drawing check. Returns null if all went well, or the reason it failed.
  function attempt(g, fn) {
    g.bad = null; g.win.__errors.length = 0;
    let reason = null;
    try { const r = fn(); if (typeof r === "string" && r) reason = r; } catch (e) { reason = describe(e); }
    if (!reason && g.win.__errors.length) reason = g.win.__errors[0];
    if (!reason && g.bad) reason = "drew with a broken number: " + g.bad;
    if (reason) { try { g.ev("resize()"); } catch (e) { /* the next check will say */ } }   // reset the drawing state, like the game does
    return reason;
  }

  /* ==================================================================
     LIB: little helpers that run INSIDE the game's frame. Each one is copied into
     the frame as text, so it can use the game's own names (S, screen, go, ...).
  =================================================================== */
  const LIB = {
    frames(n, dt) {
      dt = dt || 1 / 60;
      for (let i = 0; i < n; i++) {
        time += dt; if (typeof frameNo === "number") frameNo++; update(dt); render();
        if (particlesDrawn > 24 || S.calm && particlesDrawn) throw new Error("visible particle budget");
        if (overlay && !(overlay.delay > 0)) (window.__kindsDrawn = window.__kindsDrawn || new Set()).add(overlay.kind);   // which cards really got drawn
      }
    },
    tag(e, where) {
      if (!e || typeof e !== "object") e = new Error(String(e));
      try { e.message = where + ": " + e.message; } catch (x) { /* read-only: keep it as it is */ }
      return e;
    },
    step(where, fn) { try { fn(); } catch (e) { throw this.tag(e, where); } },
    // Start from this save, quiet, with nothing open. The save goes in through the game's own
    // loadSave(), the way a real (maybe older) save does, so new fields get filled in.
    reset(json, calm) {
      localStorage.setItem(SAVE_KEY, json); S = loadSave();
      S.sound = false; S.music = false; S.calm = !!calm;
      overlay = null; toastMsg = null; paused = false; aim = null; thinking = null; drag = null; press = null;
      stuck = false; stuckJob = null; hinting = false; chapDrag = null; chapVel = 0; page = -1; fade = 0;
      opening = discovery = purchase = exitFrame = tapPulse = null; uiUntil = stickerEnd = 0; stickerAt.clear(); indicators.clear(); screen = "home"; layout();
    },
    emptySave() { return JSON.stringify({ ...freshSave(), twists: FUN_CARDS.map(cardOf) }); },   // the helper cards have their own check
    friedaCheck() {
      this.reset(this.emptySave());
      if (CAST.includes("f") || CAT_STARS.f !== 0 || !catOpen("f") || nextCat() !== "o") return "unlock order";
      go("mycat"); myCatFresh = true; render();
      const row = myRows.cats;
      const tiles = buttons.filter(b => b.y === row.y && b.x >= row.x && b.x < row.x + row.w);
      tiles[2].onTap();
      if (S.hero !== "f" || catName("f") !== "Frieda" || skin("k") !== "f" || loadSave().hero !== "f") return "third picker tile";
      S.names.f = "Freckles";
      S.hats.push("bow"); pickHat("bow");
      S.mem[0] = ["f", catName("f"), S.hat, ""];
      const restored = readCode(makeCode()), base = freshSave();
      const merged = mergeGame(base, restored, { ...base, calm: true }).result;
      for (const s of [restored, merged, unpackSave(JSON.parse(JSON.stringify(merged)))]) {
        if (s.hero !== "f" || s.names.f !== "Freckles" || s.hat !== "bow" ||
            String(s.mem[0]) !== "f,Freckles,bow," || s.cats.includes("f")) return "name, outfit or picture";
      }
      pickCat("g");
      if (readCode(makeCode()).wear.f?.[0] !== "bow") return "stored outfit";
      S.cats = HEROES.filter(k => CAT_STARS[k] > 0);
      if (!STICKERS.find(st => st.id === "allcats").got() || nextCat()) return "Every cat";
    },
    // A save with everything: 3 stars and a paw stamp on every level, lots of coins, every cat,
    // hat, neck thing and room thing, and most notes and chests.
    fullSave() {
      const f = freshSave(), chapters = Math.ceil(LEVELS.length / CHAPTER_SIZE);
      f.twists = TWISTS.map((_, i) => i);
      f.setup = true; f.player = "Liza";
      for (let i = 0; i < LEVELS.length; i++) { f.stars[i] = 3; f.perfect[i] = 1; }
      f.coins = 54321;
      for (const p of POWERUPS) f.pu[p.id] = 12;
      f.hero = HEROES.includes("a") ? "a" : HEROES[HEROES.length - 1];
      f.cats = HEROES.filter(k => CAT_STARS[k] > 0);
      f.names = { k: "Bean Bean" }; f.names[f.hero] = "Mochi";
      f.mem = { 0: ["g", "Little Socks", "bow", "scarf"] };
      f.hats = HATS.map(h => h.id); f.hat = f.hats[f.hats.length - 1] || "";
      f.necks = NECKS.map(q => q.id); f.neck = f.necks[f.necks.length - 1] || "";
      f.room = { own: ROOM_ITEMS.filter(it => it.price > 0).map(it => it.id), put: {} };
      for (const spot of ALL_SPOTS) { const list = ROOM_ITEMS.filter(it => it.spot === spot); if (list.length) f.room.put[spot] = list[list.length - 1].id; }
      f.notes = []; f.chests = [];
      for (let n = 0; n < chapters; n++) { if (n < chapters - 1) f.notes.push(n); if (n % 2 === 0) f.chests.push(n); }
      f.daily = { last: todayKey(), streak: 12 };
      f.gift = { last: "", day: 6, weeks: 3 };
      f.stats = { cats: 98765, time: 200000, best: 40, gifts: 77 };
      f.saved = { at: Date.now() - 3 * 86400000, levels: LEVELS.length - 30, reminded: "" };
      f.track = Math.max(0, TRACK_FILES.length - 1); f.meow = MEOW_COUNT - 1; f.timer = true; f.shapes = true;
      return JSON.stringify(f);
    },

    /* ----- levels ----- */
    // A card that pops up as a level starts (like "A new twist!"): do what she does, and tap its
    // button once the short no-double-tap wait is over. A card with more choices is set aside.
    closeStartCard() {
      for (let tries = 0; tries < 3 && overlay && screen === "game" && catsLeft; tries++) {
        time += 1; this.frames(1);
        // Sideways, Home occupies the card's place. Dismiss the underlying
        // lesson directly so the rule replay stays on the same board.
        if (beforeTurn && overlay?.kind === "twist") closeTwist();
        else if (overlay && buttons.length === 1) buttons[0].onTap(); else overlay = null;
      }
      paused = !!beforeTurn;
    },
    // Replay one stored solution with the game's own rules. Returns null, or what went wrong.
    replay(i, steps, draw) {
      const way = (dr, dc) => (dr < 0 ? "up" : dr > 0 ? "down" : dc < 0 ? "left" : "right");
      startLevel(i);
      if (draw) render();
      this.closeStartCard();
      for (let k = 0; k < steps.length; k++) {
        const [id, dr, dc] = steps[k], bed = beds.find(b => b.id === id);
        if (!bed) return `step ${k + 1} of ${steps.length}: bed ${id} is not on the board any more`;
        if (!doStep(bed, dr, dc)) return `step ${k + 1} of ${steps.length}: bed ${id} can't slide ${way(dr, dc)}`;
      }
      if (beds.length) return `${beds.length} bed${beds.length > 1 ? "s" : ""} left after the last step`;
      if (catsLeft) return `${catsLeft} cat${catsLeft > 1 ? "s" : ""} still on the floor after the last step`;
      if (!overlay || overlay.kind !== "win") return "no win card after the last step";
      if (!S.stars[i]) return "the win did not give any stars";
      if (draw) { update(LEAVE + 0.2); this.frames(1); this.frames(1, 1); }
      return null;
    },
    // The finger demo on a teaching level must only show moves the game allows.
    guide(i) {
      startLevel(i); this.closeStartCard();
      if (!guideRuns.length) return "missing demo before the first slide";
      const runs = LEVELS[i].guide || [];
      let n = 0;
      for (const g of runs) for (const [dr, dc] of g.path) {
        n++;
        const bed = beds.find(b => b.id === g.bed);
        if (!bed) return `move ${n}: bed ${g.bed} is not on the board`;
        if (!doStep(bed, dr, dc)) return `move ${n}: bed ${g.bed} can't slide that way`;
        if (!finished && (guideIdx !== n || !guideRuns[n] || guideRuns[n].path.length !== 1)) return "finger did not advance one square";
      }
      startLevel(i);
      if (guideRuns.length) return "automatic guide returned on restart";
      showGuideAgain();
      if (!guideRuns.length || guideRuns[0].path.length !== 1) return "Show me again did not restore the guide";
      if (i === 1) {
        // PLAYFIX2: only the automatic lesson fades on quick independent moves.
        setGuide(L.guide);
        // END PLAYFIX2
        const b = beds[guideRuns[0].bed];
        drag = { bed: b, snap: snapshot(), saved: false };
        for (const g of guideRuns.slice(0, 4)) doStep(b, ...g.path[0]);
        drag = null;
        if (guideRuns.length) return "quick independent moves should fade the guide";
        showGuideAgain(); this.settleSearch();
        if (!guideRuns.length || usedPowerup) return "could not get free help partway through a lesson";
      }
      return null;
    },
    hintWords(key) { const v = t(key); return Array.isArray(v) ? v.length : typeof v === "string" && v !== key ? 1 : 0; },

    // Record the game's sound requests without playing anything on the phone.
    quietPlay() {
      this.reset(this.emptySave(), false);
      const original = { ...sfx }, calls = [], pill = coinPill;
      const expect = (action, expected) => {
        const got = calls.splice(0).join(" ");
        if (got !== expected) throw new Error(action + " played [" + got + "], expected [" + expected + "]");
      };
      const tap = onTap => {
        buttons = [{ x: 0, y: 0, w: 40, h: 40, onTap }];
        press = { x: 20, y: 20, overlay, moved: false }; release();
      };
      try {
        for (const name of Object.keys(sfx)) sfx[name] = () => calls.push(name);
        startLevel(0);
        coinPill = () => { throw new Error("coin pill on puzzle screen"); };
        render();
        coinPill = pill;
        undoStack.push(snapshot());
        doStep(beds[0], 1, 0); expect("slide", "");
        tap(undo); expect("undo", "undo");
        if (guideRuns.length) throw new Error("undo brought back the demo");
        hintBed(beds[0]);
        for (let i = 0; thinking && i < 20; i++) hintTick();
        expect("requested hint", "magic");
        if (!hinting || !guideRuns.length) throw new Error("missing requested hint");
        S.pu.treat = 2;
        const plan = this.chooseRoute("treat", beds[0]);
        tap(() => confirmRoute(plan)); while (assist) assistStep();
        expect("Helping Paw", "tuck tuck done tuckIn");
        for (const special of ["plain", "party", "golden"]) {
          overlay = { kind: "win", stars: 3, coins: 30, delay: 0, t: 0, [special]: true };
          update(2); update(1);
          expect(special, (special === "plain" ? "finish " : "win ") + "star star star");
        }
        for (const hz of [30, 60, 120]) {
          overlay = { kind: "win", stars: 3, delay: 0.15, t: 0, chain: 4 };
          for (let frame = 1; frame <= hz; frame++) {
            update(1 / hz);
            const elapsed = frame / hz - 0.15;
            const due = STAR_AT.filter(at => elapsed >= at + 0.18 + 1e-8).length;
            const possible = STAR_AT.filter(at => elapsed >= at + 0.18 - 1e-8).length;
            if (calls.length < due || calls.length > possible) throw new Error("chime timing at " + hz + " Hz");
          }
          expect("win at " + hz + " Hz", "star star star");
        }
        startLevel(0);
        const none = { run: () => ({ none: true }) };
        stuckJob = none;
        searchTick(); searchTick();
        if (!stuck || toastMsg || thinking) throw new Error("dead end needs just the stuck banner");
        expect("dead end", "no"); overlay = null; recovery = null; stuck = false;
        for (let i = 0; i < CHAPTER_SIZE; i++) S.stars[i] = 3;
        tap(() => openChest(0)); expect("chest", "magic");
        go("home"); S.gift.day = 7; S.gift.waiting = 1;
        tap(openGift); expect("gift", "magic");
        S.setup = true; maybeRemindSave();
        startLevel(0); maybeRemindSave();
        if (toastMsg || S.saved.reminded) throw new Error("backup reminder outside unobstructed Home");
        go("home"); maybeRemindSave();
        if (!toastMsg || toastMsg.text !== t("save_remind")) throw new Error("no reminder on Home");
        overlay = { kind: "settings" }; update(0);
        if (toastMsg) throw new Error("backup reminder lingered over settings");
      } finally { Object.assign(sfx, original); coinPill = pill; }
    },
    musicBalance() {
      const measured = [-22.8, -25.8, -22.7, -25.4, -19.2, -24.3];
      measured.forEach((lufs, i) => {
        const adjusted = lufs + 20 * Math.log10(trackVol(i + 5) / 0.67);
        if (!(Math.abs(adjusted + 25) < 0.05)) throw new Error(t("m_" + (i + 5)) + " is out of balance");
      });
    },

    /* ----- screens ----- */
    home() {
      const pages = Math.ceil(LEVELS.length / CHAPTER_SIZE);
      go("home"); this.frames(2);
      for (let p = 0; p < pages; p++) this.step("chapter page " + (p + 1), () => { page = p; this.frames(1); });
      page = -1; this.frames(1, 1);
    },
    mycat(tab) { catTab = tab; go("mycat"); this.frames(3); this.frames(1, 1); },
    backup(showIt) {
      openBackup(); this.frames(2);
      if (showIt) { showCode = true; codeBox.value = makeCode(); this.frames(2); }
    },
    room(view, giftReady) {
      S.roomView = view; S.gift.last = giftReady ? "" : todayKey();
      go("room"); this.frames(3); this.frames(6, 0.5);
    },
    chapters() {
      openChapters(); this.frames(2);
      chapScroll = 0; this.frames(1);
      chapScroll = 1e9; this.frames(1);
      chapVel = -4000; this.frames(4, 0.05);
    },
    album(tab) { openAlbum(); albumTab = tab; albumPage = 0; this.frames(2); albumPage = 99; this.frames(1); },
    shop() {
      openShop();
      for (const f of SHOP_FILTERS) this.step(f, () => {
        shopFilter(f);
        this.frames(1);
        if (buttons.some(b => b.w < 44 || b.h < 44)) throw new Error("small tap area");
        if (shopBox.max) { shopScroll(shopBox.max); this.frames(1); }
      });
      S.shop.affordable = true; shopFilter("hat"); this.frames(1);
      shopPowerIcon("unknown", 30, 30, 1);
      if (POWERUPS.some(p => p.id === "hammer") || puOpen("hammer")) throw new Error("the Shop or a gift can still offer a Hammer");
    },
    shopFlows() {
      this.reset(this.emptySave(), true);
      S.setup = true; S.coins = 6000; S.xmasGift = xmasYear;
      openShop();
      const check = (ok, why) => { if (!ok) throw new Error(why); };
      const pick = (f, id) => {
        shopFilter(f);
        const q = shopList(f).find(p => p.id === id);
        check(q, "missing " + id);
        shopSelect(q);
        return q;
      };
      const buy = (q, cost) => {
        const before = S.coins;
        shopAction(q.id);
        check(overlay?.kind === "buy" && overlay.item.price === cost && S.coins === before, "wrong offer for " + q.id);
        this.frames(1, 0.4);
        buyYes(); buyYes();
        check(S.coins === before - cost, "charged twice for " + q.id);
        if (q.kind !== "pu") {
          check(shopOwned(q), "missing purchase " + q.id);
          shopAction(q.id);
          check(!overlay && S.coins === before - cost, "duplicate offer for " + q.id);
        }
      };
      check(!shopList("kitchen").length && !shopList("garden").length, "locked rooms");
      check(!shopList("bedroom").some(q => q.item.secret), "secret for sale");
      check(!shopList("hat").some(q => q.item.season), "Christmas gift for sale");
      S.favorites = ["p_bean"];
      check(!shopList("favorites").length, "secret in favorites");
      S.favorites = [];
      // Leave just the hidden frame unowned and force both gift rolls to try furniture.
      const random = Math.random;
      try {
        S.room.own = ROOM_ITEMS.filter(it => it.price && !it.secret).map(it => it.id);
        Math.random = () => 0;
        for (const day of [1, 7]) check(!rollGift(day).item, "secret as a gift");
      } finally { Math.random = random; S.room.own = []; }
      for (const R of ROOMS) for (const style of R.styles) {
        const cost = styleCost(style);
        check(!cost || (cost >= 130 && cost <= 720), "style price " + style.id + " " + cost);
      }
      const sets = shopList("sets");
      check(sets.map(shopPrice).join() === "75,210,420", "collection prices");
      const bow = pick("hat", "bow"), collar = pick("neck", "collar");
      this.frames(1);
      check(!S.hat && !S.neck && shopTry.hat === bow.id && shopTry.neck === collar.id, "try-on changed her outfit");
      shopAction(collar.id); buyNo();
      check(!S.neck && !S.necks.length && S.coins === 6000, "cancel bought a collar");
      buy(collar, 30); buy(pick("hat", bow.id), 25);
      check(S.hat === bow.id && S.neck === collar.id, "did not wear purchase");
      check(shopPrice(sets[0]) === 50, "missing credit for bow");
      buy(pick("sets", sets[0].id), 50);
      check(S.hats.length === 1 && roomOwns("b_box") && roomOwns("y_yarn"), "collection duplicates");
      const bed = pick("bedroom", "b_basket");
      this.frames(1);
      check(!roomPut("bed"), "preview placed furniture");
      buy(bed, 120);
      check(roomPut("bed") === bed.id, "did not place purchase");
      shopAction("b_box");
      check(!overlay && roomPut("bed") === "b_box", "owned bed");
      S.room.own.push("w_stripe");
      check(shopPrice(sets[1]) === 150, "no credit for part of a style");
      buy(pick("bedroom", "b_rain"), 120);
      check(styleNow(ROOMS[0]).id === "b_rain" && shopPrice(sets[1]) === 30, "style credit");
      buy(pick("sets", sets[1].id), 30);
      check(new Set(S.room.own).size === S.room.own.length, "room duplicates");
      const pu = shopList("help")[0], count = S.pu[pu.id];
      buy(pick("help", pu.id), pu.item.price);
      check(S.pu[pu.id] === count + 1, "consumable count");
      S.timer = false;
      check(!shopList("help").some(q => q.id === "snooze"), "relaxed Snooze");
      S.coins = 35;
      const fave = pick("hat", "flower");
      shopFavorite(fave); shopAction(fave.id);
      check(!overlay && S.coins === 35 && !shopOwned(fave), "unaffordable purchase");
      toastMsg = null;
      S.coins = 120; noticeFavorite({});
      check(homeFavorite?.id === fave.id, "favorite after a win");
      S.room.own.push("p_bean");
      check(shopOwned(pick("bedroom", "p_bean")), "owned secret missing");
      this.frames(1); shopScroll(98); save();
      for (const sv of [readCode(makeCode()), loadSave()]) {
        check(sv.favorites.join() === "flower" && sv.shop.filter === "bedroom" && sv.shop.scroll.bedroom === 98, "lost Shop memory");
      }
    },
    shopNavigation() {
      this.reset(this.emptySave(), true);
      S.setup = true; S.xmasGift = xmasYear;
      goTab("levels"); page = 2;
      const back = () => { this.frames(1); buttons[0].onTap(); };
      openBackup(); back();
      if (screen !== "levels" || page !== 2) throw new Error("backup origin");
      openShop(); shopFilter("bedroom"); this.frames(1); shopScroll(125);
      shopFilter("neck"); visitMyCat(); back();
      if (screen !== "shop" || S.shop.filter !== "neck" || S.shop.scroll.bedroom !== 125) throw new Error("shop return");
      back();
      if (screen !== "levels" || page !== 2) throw new Error("lost Shop origin");
      goTab("room"); decorating = true; rowScroll.decor = 85;
      openShop(); back();
      if (screen !== "room" || !decorating || rowScroll.decor !== 85) throw new Error("lost Decorate");
      goTab("album"); albumTab = "stickers"; albumPage = 1;
      goTab("home"); goTab("album");
      if (albumTab !== "stickers" || albumPage !== 1) throw new Error("album reset");
      for (let i = 0; i < CHAPTER_SIZE; i++) S.stars[i] = 3;
      for (const tab of ["home", "levels"]) {
        goTab(tab); this.frames(1);
        const x = tab === "home" ? W - 58 : (W - 44) / 2;
        const y = topY + (tab === "home" ? (H < 600 ? 98 : 110) : 18);
        const chest = buttons.slice().reverse().find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
        if (!chest || chest.w < 44 || chest.h < 44) throw new Error("missing chest on " + tab);
        chest.onTap();
        if (chestReady(0) || overlay?.kind !== "chest" || overlay.item?.includes("p_bean")) throw new Error("chest on " + tab);
        if (tab === "home") { S.chests = []; overlay = null; }
      }
    },
    toastQueue() {
      this.reset(this.emptySave());
      toast("One"); toast("One"); toast("Two"); toast("Three");
      if (toastMsg.text !== "One" || toastMsg.next?.text !== "Two" || toastMsg.next.next) throw new Error("toast order or limit");
      updateToast(2.1);
      if (toastMsg.text !== "Two") throw new Error("queued message missing");
      saveNotice = "Could not save on this phone.";
      updateToast(5);
      if (!toastMsg.sticky) throw new Error("lost save error");
      startLevel(0); render();
      const tap = buttons[buttons.length - 1];
      if (tap.y + tap.h > gy - 12 || tap.h < 44) throw new Error("toast over board");
      tap.onTap(); updateToast(3);
      if (toastMsg) throw new Error("toast did not clear");
    },
    anyScreen(name) { go(name); this.frames(3); },

    /* ----- pop-up cards ----- */
    settings() { go("home"); overlay = { kind: "settings", t: 1, delay: 0 }; this.frames(2); },
    choose(what) {
      go("home");
      overlay = { kind: "choose", what, t: 1, delay: 0, at: time - 1, prev: { kind: "settings", t: 1, delay: 0 } };
      this.frames(2);
      /* ----- Music picker and saved IDs (within the existing card check) ----- */
      if (what === "music") {
        const labels = [], original = pillButton, store = save, player = recordedMusic;
        const track = S.track, music = S.music;
        try {
          save = recordedMusic = () => {}; // exercise the tap without writing or fetching audio
          pillButton = (...args) => { labels.push(args[4]); original(...args); };
          const list = () => {
            labels.length = 0; drawChoose();
            buttons.forEach((b, i) => {
              if (b.w < 44 || b.h < 44 || b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H ||
                buttons.slice(0, i).some(a => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))
                throw new Error("music target " + labels[i]);
            });
          };
          const tap = name => {
            const b = buttons[labels.indexOf(name)];
            if (!b) throw new Error("missing music button " + name);
            b.onTap(); list();
          };
          list();
          for (const [tab, first, last] of [["Retro", 0, 4], ["Recorded", 5, 10], ["Cozy", 11, 16]]) {
            tap(tab);
            for (let id = first; id <= last; id++) {
              const name = t("m_" + id), song = SONGS[id];
              if (name === "m_" + id || !!song === !!TRACK_FILES[id]) throw new Error("bad music ID " + id);
              if (id >= 11 && (!song.play || song.lead.length < 32 || song.lead.length > 64)) throw new Error("bad score " + id);
              tap(name);
              if (!S.music || S.track !== id || !musicLabel().includes(name) || readCode(makeCode())?.track !== id)
                throw new Error("music selection " + id);
              overlay.group = null; list();
              if (!labels.includes(name)) throw new Error("hidden selected track " + id);
            }
          }
          tap(t("off"));
          if (S.music || S.track !== 16) throw new Error("Off lost the last track");
        } finally {
          pillButton = original; save = store; recordedMusic = player; S.track = track; S.music = music;
        }
      }
      /* ----- End music picker ----- */
    },
    buy() {
      go("shop");
      const things = POWERUPS.map(p => ["pu", p.id, p.price, t("pu_" + p.id)])
        .concat(HATS.map(h => ["hat", h.id, h.price, t("hat_" + h.id)]), NECKS.map(q => ["neck", q.id, q.price, t("neck_" + q.id)]));
      ROOMS.forEach((R, i) => {
        const it = ROOM_ITEMS.filter(q => q.price > 0 && R.spots.includes(q.spot)).pop();
        if (it) things.push(["room", it.id, it.price, t("ri_" + it.id)]);
      });
      for (const [kind, id, price, name] of things) this.step("buying " + kind + " " + id, () => {
        overlay = { kind: "buy", t: 1, delay: 0, at: time - 1, item: { name, price, pic: [kind, id] }, onYes() {}, prev: null };
        this.frames(1);
      });
    },
    note() {
      openAlbum(); albumTab = "notes";
      const chapters = Math.ceil(LEVELS.length / CHAPTER_SIZE);
      for (const n of [0, 1, chapters - 1, MAX_CHAPTERS - 1]) this.step("note " + (n + 1), () => {
        openNote(n); this.frames(1); this.frames(1, 1);
      });
    },
    loadsave() {
      openBackup();
      const got = readCode(makeCode());
      if (!got) throw new Error("the game could not read its own backup code");
      overlay = { kind: "loadsave", t: 0, delay: 0, at: time - 1, got };
      this.frames(2);
    },
    motionChecks(steps, crowded) {
      const check = (ok, msg) => { if (!ok) throw new Error(msg); };
      S.setup = true; S.xmasGift = xmasYear;
      screen = "home"; opening = { t: 0 };
      this.frames(1, 0.16);
      check(opening && !buttons.length && !particlesDrawn, "opening controls or effects");
      if (typeof PointerEvent !== "undefined") {
        for (const type of ["pointerdown", "pointerup"])
          cv.dispatchEvent(new PointerEvent(type, { pointerId: 8, clientX: W / 2, clientY: H / 2 }));
      } else finishOpening();
      check(!opening && screen === "home" && !press, "intro skip");
      opening = { t: 0 };
      overlay = { kind: "calendar", t: 0, delay: 0, at: time };
      const original = drawCat;
      let cats = 0;
      try {
        drawCat = (...args) => { cats++; original(...args); };
        const end = S.calm ? 0.4 : 2.2;
        for (let i = 1; i < end * 30 - 0.01; i++) this.frames(1, 1 / 30);
        check(opening && !buttons.length && !overlay.t, "opening hid or advanced a pending card");
        check(S.calm ? !cats : cats > 0, "title-only Calm opening");
        this.frames(1, 1 / 30);
        check(!opening && !overlay.t, "opening duration");
      } finally { drawCat = original; }
      const tap = () => { press = { x: W / 2, y: H / 2, overlay, moved: false, at: time }; release(); };
      for (const age of [0.02, 0.50]) {
        overlay = null;
        const why = this.replay(0, steps, false);
        check(!why, why);
        this.frames(1, age);
        if (S.calm && age > CARD_IN) continue;
        const card = overlay, coins = S.coins;
        tap(); this.frames(2);
        // PLAYFIX2: a center tap on the rotation prompt belongs to the prompt.
        if (beforeTurn) {
          check(card === overlay && !card.skipped && S.coins === coins, "skipped a hidden reward");
          continue;
        }
        // END PLAYFIX2
        check(card === overlay && card.rang && !card.delay && card.starsRung === card.stars &&
          !feedbackBusy() && S.coins === coins, "partial win skip");
        check(!effects.length && !confetti.length && !popups.length && !flying.length &&
          !leaving.length && !particlesDrawn, "win effects after skip");
      }
      go("home");
      giveChristmasGift();
      this.frames(1, 0.02); tap(); this.frames(1);
      check(overlay?.skipped && cardWake(overlay) === 1 && buttons.length === 2 && !particlesDrawn, "early unwrap skip");
      startLevel(14); this.closeStartCard(); this.frames(1, 2);
      for (const [id, dr, dc] of crowded.slice(0, 6)) {
        doStep(beds.find(b => b.id === id), dr, dc);
        this.frames(1, 0.12);
      }
      check(popups.length === 1 && popups[0].life <= 0.9, "combo lifetime");
      const bubble = popups[0], lane = comboLane(bubble);
      const [cx, cy] = bedCenter(bubble.bed, gx + bubble.bed.c * cell, gy + bubble.bed.r * cell);
      // A sleeper occupies the square above this vertical bed on level 15.
      check(lane && lane.side !== "above" && lane.y >= gy && Math.abs(lane.x - cx) <= cell * 1.5 &&
        Math.abs(lane.y - cy) <= cell * 2 && lane.rise <= (S.calm ? 0 : cell * 0.4), "crowded combo lane");
      go("room"); S.roomView = 0; this.frames(1, 0.4);
      S.room.own = S.room.own.filter(id => id !== "p_bean");
      foundRealBean(); this.frames(1, 0.27);
      check(S.calm ? !discovery : !!discovery, "discovery timing");
      if (!S.calm) tap();
      check(!discovery && roomPut("pic") === "p_bean", "discovery skip");
      S.coins = 1000; S.hats = []; S.hat = "";
      openShop(); shopFilter("hat"); shopAction("bow"); buyYes();
      this.frames(1, 0.08);
      const paid = S.coins;
      let dispatched = false;
      buttons = [{ x: 0, y: 0, w: W, h: H, onTap: () => { dispatched = true; } }];
      tap();
      check(!dispatched && !purchase && S.hat === "bow" && S.coins === paid, "purchase skip fell through");
      openAlbum(); albumTab = "stickers"; this.frames(1, 0.04); tap(); this.frames(1);
      check(!stickerPlaying() && !particlesDrawn && !feedbackBusy(), "sticker skip");
      const distances = [30, 60, 120].map(hz => {
        let v = 800, x = 0;
        for (let i = 0; i < 2 * hz; i++) { x += coastDistance(v, 1 / hz); v *= Math.exp(-4 / hz); }
        return x;
      });
      check(distances.every(x => Math.abs(x - 198) < 1e-7), "refresh-dependent coast");
    },
    rewardFrames() {
      const check = (ok, msg) => { if (!ok) throw new Error(msg); };
      const tap = (x, y) => { press = { x, y, overlay, moved: false, at: time }; release(); };
      const sample = () => {
        for (const dt of [0.12, 0.13, 0.18, 0.17, 0.21, 0.23, 0.24]) this.frames(1, dt);
        check(buttons.length && buttons.every(b => b.w >= 44 && b.h >= 44 && b.y + b.h <= H), "small, clipped or missing target on " + overlay.kind);
      };
      S.setup = true; S.xmasGift = xmasYear;
      go("home");
      giveChristmasGift();
      check(overlay?.christmas, "missing seasonal gift");
      sample();
      check(buttons.length === 2, "seasonal choices");
      overlay = null;
      S.gift.day = 7; S.gift.waiting = 1;
      openGift();
      const balance = S.coins;
      this.frames(1, 0.22);
      tap(12, 12);
      this.frames(1);
      check(overlay?.kind === "gift" && buttons.length === 1 && !S.gift.waiting && S.coins === balance, "skip paid twice or closed gift");
      const done = buttons[0];
      tap(done.x + 25, done.y + 22);
      this.frames(1, 0.08);
      check(!overlay && exitFrame, "gift dismissal");
      this.frames(1, 0.22);
      check(!exitFrame, "dismissed pixels still live");
      openAlbum();
      S.chests = [];
      for (let i = 0; i < CHAPTER_SIZE; i++) S.stars[i] = 3;
      this.frames(1, 0.4);
      const claim = buttons.find(b => b.w === 44 && b.h === 44 && b.y > topY + 105);
      check(claim, "Album chest target");
      tap(claim.x + 22, claim.y + 22);
      check(overlay?.kind === "chest", "Album chest");
      sample();
      const paid = S.coins;
      overlay = null;
      openChest(0);
      check(!overlay && S.coins === paid, "repeat claim");
      overlay = { kind: "calendar", t: 0, at: time, delay: 0 };
      sample();
      openNote(0);
      sample();
      startLevel(0);
      burst(100, 100, "spark", "#FFFFFF", 100);
      throwConfetti();
      check(effects.length + confetti.length <= 24, "burst budget");
      check(!S.calm || (!effects.length && !confetti.length), "particles in calm mode");
      overlay = { kind: "win", t: 0, delay: 0, stars: 3, coins: 25, left: 20, room: 1, party: true, perfect: true };
      sample();
      check(!feedbackBusy() && !effects.length && !confetti.length && overlay.starsRung === 3, "win did not settle");
      overlay = { kind: "lose", t: 0, delay: 0, relax: true };
      sample();
      overlay = { kind: "stuck", t: 0, delay: 0 };
      sample();
    },
    purchaseFrames() {
      S.setup = true; S.coins = 6000; S.hat = S.neck = "";
      S.hats = []; S.necks = []; S.room.own = []; S.room.put = {};
      openShop();
      for (const [filter, id] of [["hat", "bow"], ["neck", "collar"], ["bedroom", "b_basket"], ["bedroom", "b_rain"], ["sets", "first_nap"], ["help", "hint"]]) {
        shopFilter(filter);
        shopSelect(shopList(filter).find(q => q.id === id));
        shopAction(id);
        this.frames(1, 0.36);
        if (overlay?.kind !== "buy") throw new Error("missing offer for " + id);
        const left = S.coins - overlay.item.price;
        buyYes();
        this.frames(1, 0.23);
        if (!purchase?.target || !purchase.bank || S.coins !== left) throw new Error("purchase flight " + id);
        this.frames(1, 0.31); this.frames(1, 0.13); this.frames(1, 0.34);
        if (purchase || S.coins !== left) throw new Error("purchase did not settle " + id);
      }
    },
    chest() {
      openChapters();
      for (const item of [["hat", HATS[0].id], ["neck", NECKS[0].id], null]) this.step("chest with " + (item ? item.join(" ") : "coins only"), () => {
        overlay = { kind: "chest", t: 0, delay: 0, at: time - 1, n: 0, coins: item ? CHEST_COINS : CHEST_COINS + CHEST_EXTRA, item };
        this.frames(1); this.frames(1, 0.57); this.frames(1, 0.5);
      });
    },
    gift() {
      go("room");
      const item = ROOM_ITEMS.find(it => it.price > 0).id;
      const gifts = [[1, { coins: 40, pu: "", item: "" }], [3, { coins: 0, pu: "hint", item: "" }], [5, { coins: 0, pu: "", item }], [7, { coins: 150, pu: "treat", item }]];
      for (const [day, got] of gifts) this.step("gift on day " + day, () => {
        overlay = { kind: "gift", t: 0, delay: 0, at: time - 1, day, key: S.hero, got };
        this.frames(1); this.frames(1, 0.57); this.frames(1, 0.5);
      });
    },
    calendar() {
      go("room");
      for (let d = 0; d <= 7; d++) for (const ready of [true, false]) this.step("gift week day " + d + (ready ? ", gift waiting" : ""), () => {
        S.gift.day = d; S.gift.last = ready ? "" : todayKey();
        overlay = { kind: "calendar", t: 1, delay: 0, at: time - 1 };
        this.frames(1);
      });
    },
    roompick() {
      // Scroll through the bottom selector without using any targets over the furniture.
      for (const R of ROOMS) {
        const reached = new Set();
        for (let offset = 0; ; offset += 60) {
          buttons = []; rowScroll.decor = offset; drawDecorChips(R, 0);
          const row = myRows.decor;
          for (let x = row.x + 6; x < row.x + row.w; x += 12) {
            const hit = buttons.slice().reverse().find(b => x >= b.x && x < b.x + b.w);
            if (!hit) continue;
            hit.onTap();
            if (overlay && overlay.kind === "roompick") {
              for (const sp of decorOf(overlay.spot).spots) reached.add(sp);
              closePicker();
            }
          }
          if (offset >= row.max) break;
        }
        for (const sp of R.spots) if (!reached.has(sp)) throw new Error("missing selector for " + sp);
      }
      for (const spot of ALL_SPOTS) this.step("picker for " + spot, () => {
        S.roomView = roomOfSpot(spot); go("room");
        openPicker(spot); this.frames(1);
      });
    },
    anyCard(kind) { go("home"); overlay = { kind, t: 1, delay: 0, at: time - 1 }; this.frames(2); },
    // The win card in every mood: first win, chapter end with confetti, golden, a note, a gift, a new cat, a new room, daily.
    winCards(i, steps) {
      const why = this.replay(i, steps, false);
      if (why) throw new Error("level " + (i + 1) + " did not win: " + why);
      update(LEAVE + 0.2); this.frames(2);
      const base = Object.assign({}, overlay);
      const moods = [["plain", {}], ["confetti", { party: true }], ["golden", { golden: true }], ["love note", { note: 0 }],
        ["gift", { gift: POWERUPS[0].id }], ["new cat", { unlocked: HEROES[2] }], ["new room", { room: 1 }], ["daily", { daily: true }],
        ["perfect", { perfect: true }], ["everything", { party: true, golden: true, note: 0, gift: POWERUPS[1].id, unlocked: HEROES[3], room: 2, daily: true, perfect: true }]];
      for (const [name, extra] of moods) this.step("win card, " + name, () => {
        if (extra.party && !S.calm) throwConfetti();
        overlay = Object.assign({}, base, extra, { delay: 0, t: 0, rang: true });
        this.frames(2); this.frames(1, 0.5); this.frames(1, 2);
      });
      this.step("win card, relaxed mode", () => { attemptTimer = false; overlay = Object.assign({}, base, { delay: 0, t: 0, rang: true }); this.frames(2); attemptTimer = S.timer; });
      this.step("win card, daily nap", () => { isDaily = true; overlay = Object.assign({}, base, { delay: 0, t: 0, rang: true, daily: true }); this.frames(2); isDaily = false; });
    },
    rugLesson() {
      S.twists = [];
      startLevel(1100);
      if (!overlay || overlay.kind !== "twist" || TWISTS[overlay.tw][1] !== "rug") throw new Error("missing rug card");
      this.frames(2);
      this.closeStartCard();
      const [run] = L.guide, b = beds[run.bed], [dr, dc] = run.path[0];
      const k = rugs.findIndex(Boolean), r = Math.floor(k / cols), c = k % cols;
      if (rugs[k] !== b.color || floorCats[r][c] || ballCanGo(r, c, b, dr, dc)) throw new Error("rug is not reserved");
      const color = b.color;
      b.color = beds.find(other => other !== b).color;
      const wrong = canStep(b, dr, dc);
      b.color = color;
      if (wrong) throw new Error("wrong bed can enter the rug");
      const search = boardForSearch(undefined, true, STUCK_CAP);
      if (!makeSearch(search).run(Infinity).path) throw new Error("hint cannot finish the lesson");
      // A corridor isolates the rule from beds, gates and alternative paths.
      const corridor = { rows: 1, cols: 4, colors: ["k"], shapes: [[[0, 0]]], axis: [""], lock: [-1],
        gate: [-1, -1, -1, -1], ow: [-1, -1, -1, -1], pos: [0], cats: "...k", cap: 100 };
      for (const whole of [false, true]) {
        const searchLane = color => makeSearch({ ...corridor, whole, rugs: [null, null, color, null] }).run(Infinity);
        // Push right, then tuck the cat below. A rug blocks the push.
        const push = rug => makeSearch({ ...corridor, rows: 2, cols: 3, whole, cats: ".y.#k#",
          gate: Array(6).fill(-1), ow: Array(6).fill(-1), rugs: [null, null, rug, null, null, null] }).run(Infinity);
        if (!searchLane("k").path || !searchLane("g").none || !push(null).path || !push("k").none)
          throw new Error("rug search allowed a wrong crossing");
      }
      undoStack.push(snapshot());
      if (!doStep(b, dr, dc) || !bedAtCell(r, c)) throw new Error("guide did not cross the rug");
      this.frames(2);
      undo();
      if (rugs[k] !== b.color || bedAtCell(r, c) || slides !== 0) throw new Error("undo lost the rug");
    },
    // A level in all its moments: starting, a toast, a bed held, half done, undo, the finger,
    // each powerup being aimed, a hint thinking, stuck, paused, time's up, and the win card.
    gameStates(i, steps) {
      this.step("start", () => { startLevel(i); this.frames(2); this.frames(1, 2); this.closeStartCard(); this.frames(1); });
      if (rugs.some(Boolean) || beds.some(b => b.under)) this.step("rugs or bunks with color shapes", () => {
        const before = S.shapes;
        S.shapes = true; this.frames(2); S.shapes = before;
      });
      this.step("a message showing", () => { toast(t("bed_wait")); this.frames(1); });
      this.step("holding a bed", () => {
        const b = beds[0];
        drag = { bed: b, offX: 0, offY: 0, snap: snapshot(), saved: false }; b.popT = time; this.frames(2); drag = null;
      });
      const half = Math.floor(steps.length / 2);
      this.step("half way through", () => {
        undoStack.push(snapshot());
        for (let k = 0; k < half; k++) {
          const [id, dr, dc] = steps[k], bed = beds.find(b => b.id === id);
          if (!bed || !doStep(bed, dr, dc)) throw new Error("the stored solution did not play (move " + (k + 1) + ")");
          if (k % 3 === 0) this.frames(1);
        }
        this.frames(2); this.frames(1, 0.3);
      });
      this.step("the finger showing the next moves", () => {
        setGuide(runsOf(steps.slice(half, half + 4))); hinting = true; this.frames(3); hinting = false; guideRuns = [];
      });
      this.step("aiming a Hint", () => { aim = "hint"; this.frames(2); aim = null; });
      this.step("aiming a Helping Paw", () => { aim = "treat"; this.frames(2); aim = null; });
      this.step("a broken board with no Hammer offered", () => {
        outer: for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (creaky[r][c] === 1 && breakUncovered([[r, c]])) break outer;
        this.frames(2);
        if (S.pu.hammer || PU_ICON.hammer) throw new Error("a Hammer came back in play");
      });
      this.step("a hint thinking", () => { if (beds.length) { startHint(beds[0]); this.frames(3); thinking = null; overlay = null; recovery = null; } });
      this.step("stuck", () => { stuck = true; this.frames(2); stuck = false; });
      this.step("undo", () => {
        undo(); this.frames(2);
        if (creaky.some(row => row.includes(2))) throw new Error("a broken board did not come back");
      });
      this.step("pause card", () => { paused = true; overlay = { kind: "pause", t: 0, delay: 0 }; this.frames(2); overlay = null; paused = false; });
      this.step("time's up card", () => { timerOn = true; timeLeft = 0.01; this.frames(1); if (!overlay) finish("lose", 0); this.frames(2); this.frames(1, 1); this.frames(1, 0.5); });
      this.step("win card", () => {
        const why = this.replay(i, steps, false);
        if (why) throw new Error(why);
        this.frames(3); update(LEAVE + 0.2); this.frames(2); this.frames(1, 1); this.frames(1, 2);
      });
    },
    daily(steps) {
      const i = dailyIndex();
      startLevel(i, true); this.frames(2); this.closeStartCard();
      if (steps) {
        for (const [id, dr, dc] of steps) { const bed = beds.find(b => b.id === id); if (bed) doStep(bed, dr, dc); }
        update(LEAVE + 0.2); this.frames(2); this.frames(1, 1);
      }
      return i;
    },

    /* ----- saved puzzles and chapter pictures ----- */
    spotCheck() {
      this.reset('{"setup":true,"coins":91,"stars":{"0":2}}');
      if (S.spot || Object.keys(S.mem).length || S.coins !== 91 || S.stars[0] !== 2) return "old save changed";
      if (!S.timer) return "older player lost the clock";
      startLevel(0); doStep(beds[0], 1, 0); goHome();
      const campaign = JSON.stringify(S.spot);
      startLevel(2, true);
      const before = JSON.stringify(snapshot()), bed = beds[1];
      drag = { bed, offX: 0, offY: 0, snap: snapshot(), saved: false };
      dragTo(gx + (bed.c + 1) * cell, gy + bed.r * cell);
      if (slides !== 1 || !timerOn) return "the drag did not start the clock";
      update(1.25);
      const left = timeLeft, after = JSON.stringify(snapshot());
      window.dispatchEvent(new Event("pagehide"));
      adoptNewSave(); // SAVEFIX2 — reconcile the dismissal before reading the primary
      update(2);
      if (timerOn || drag || timeLeft !== left || !loadSave().dailySpot) return "pagehide lost the spot or kept the clock running";
      this.reset(localStorage.getItem(SAVE_KEY));
      render();
      const play = buttons.find(b => b.onTap === resumeSpot);
      if (!play) return "no Continue button on Home";
      startLevel(2, true); update(2);
      if (levelIndex !== 2 || !isDaily || timeLeft !== left || timerOn || JSON.stringify(snapshot()) !== after) return "the resumed puzzle changed";
      undo();
      if (JSON.stringify(snapshot()) !== before || timeLeft !== left || timerOn) return "undo changed the clock or missed the starting board";
      doStep(beds[1], 0, 1);
      if (!timerOn) return "a slide did not restart the clock";
      doStep(beds[1], 1, 0);
      paused = true; overlay = { kind: "pause" }; goHome();
      this.reset(localStorage.getItem(SAVE_KEY));
      if (!S.dailySpot || readCode(makeCode()).dailySpot) return "Home lost the daily spot";
      startLevel(2, true);
      if (beds.length !== 1 || catsLeft !== 2 || slides !== 2) return "a full bed came back";
      doStep(beds[0], -1, 0); doStep(beds[0], 0, 1); doStep(beds[0], -1, 0);
      if (!overlay || overlay.kind !== "win" || !overlay.daily || S.coins !== 91 + 25 + 40 || S.gift.waiting !== 1) return "wrong reward";
      const earned = JSON.stringify(S);
      finish("win", 0); saveOnHide(); goHome();
      if (screen !== "home" || S.dailySpot || loadSave().dailySpot || JSON.stringify(S) !== earned) return "a win could be continued or rewarded twice";
      if (JSON.stringify(S.spot) !== campaign) return "Daily nap changed the campaign";
      play.onTap();
      if (isDaily || levelIndex !== 0 || slides !== 1) return "Continue did not restore the campaign";
    },
    gameChoices() {
      startLevel(2);
      if (W > H) {
        this.frames(1);
        if (!paused || buttons.length !== 1 || buttons[0].onTap !== goHome) throw new Error("board choices active while sideways");
        return;
      }
      this.chooseRoute("treat", beds[1]); this.frames(1, 0.4);
      if (buttons.length !== 2) throw new Error("route preview needs two choices");
      buttons[0].onTap();
      if (overlay || usedPowerup) throw new Error("cancel spent a Paw");
      slides = 5; requestRestart(); this.frames(1, 0.4);
      buttons[0].onTap(); goHome(); startLevel(0); this.frames(1, 0.4);
      if (!overlay || overlay.kind !== "replace") throw new Error("missing saved game warning");
      buttons[1].onTap();
      if (levelIndex !== 0 || S.spot) throw new Error("confirmed switch did not open level 1");
      foundStuck(); this.frames(2);
    },
    settleSearch() {
      for (let i = 0; (thinking || recovery || (stuckJob && !overlay)) && i < 5000; i++) searchTick();
      if (thinking || recovery || (stuckJob && !overlay)) throw new Error("search did not settle");
    },
    chooseRoute(id, bed) {
      aimRoute(id); hintBed(bed); this.settleSearch();
      if (!overlay || overlay.kind !== "route") throw new Error("missing route preview");
      return overlay;
    },
    spotPowerups() {
      this.reset(this.emptySave());
      if (S.timer) return "new games should start relaxed";
      S.timer = true;
      startLevel(2);
      timeLeft = 0; finish("lose", 0); useSnooze();
      confirmRoute(this.chooseRoute("treat", beds[1]));
      while (assist) assistStep();
      hintBed(beds[0]); this.settleSearch();
      goHome();
      S.timer = false; save();
      this.reset(localStorage.getItem(SAVE_KEY));
      resumeSpot();
      if (!hinting || !usedPowerup || !snoozed || timeLeft !== 30 || timerOn || slides !== 2 || beds.length !== 1) return "lost a powerup effect";
      if (!attemptTimer || S.timer) return "Continue changed the clock or her preference";
      timeLeft = L.time;
      if (starsNow() !== 2) return "Snooze cap bypassed";
      undo();
      if (S.pu.treat !== 0 || S.pu.snooze !== 1 || S.pu.hint !== 2 || !usedPowerup || !snoozed || slides || catsLeft !== 3) return "undo refunded a powerup or lost the attempt flags";
      this.reset(this.emptySave()); startLevel(0);
      for (let i = 0; i < 65; i++) { undoStack.push(snapshot()); doStep(beds[0], i % 2 ? -1 : 1, 0); }
      saveOnHide(); adoptNewSave(); // SAVEFIX2
      if (loadSave().spot.undo.length !== 60) return "undo history was not capped";
      requestRestart();
      if (!overlay || overlay.kind !== "restart" || slides !== 65) return "no restart confirmation";
      this.frames(1, 0.4); buttons[1].onTap();
      if (loadSave().spot || usedPowerup || snoozed || slides) return "restart kept an old attempt";
      doStep(beds[0], 1, 0); goHome(); startLevel(1);
      if (!overlay || overlay.kind !== "replace" || !loadSave().spot) return "silent loss of a saved level";
      this.frames(1, 0.4); buttons[0].onTap(); resumeSpot();
      if (levelIndex !== 0 || slides !== 1) return "cancel did not keep the saved level";
    },
    pawCheck(steps) {
      this.reset(this.emptySave());
      startLevel(1452); this.closeStartCard();
      for (const [id, dr, dc] of steps.slice(0, 16)) if (!doStep(beds.find(b => b.id === id), dr, dc)) return "setup failed";
      const blue = () => beds.find(b => b.color === "b");
      const before = boardStamp(), plan = this.chooseRoute("treat", blue());
      if (S.pu.treat !== 1 || !plan.wait || !plan.count || before !== boardStamp() || !floorCats[5][1]) return "bad blue preview";
      render(); confirmRoute(plan);
      if (!assist) return "expected several squares";
      saveOnHide(); adoptNewSave(); // SAVEFIX2
      if (assist || before !== boardStamp() || S.pu.treat !== 1 || usedPowerup) return "interrupted Paw was charged";
      this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot();
      if (boardStamp() !== before) return "Continue saved part of a gesture";
      const fresh = this.chooseRoute("treat", blue());
      confirmRoute(fresh);
      while (assist) update(0.2);
      if (slides !== 16 + fresh.count || !usedPowerup || S.pu.treat || !blue() || !makeSearch(boardForSearch(undefined, true, HINT_CAP)).run(Infinity).path) return "Paw stranded the yarn or miscounted";
      goHome(); this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot(); undo();
      if (boardStamp() !== before || !usedPowerup || S.pu.treat) return "Undo did not restore the entire assisted gesture";
    },
    hintSafety() {
      this.reset(this.emptySave());
      startLevel(68);
      hintBed(beds.find(b => b.color === "o")); this.settleSearch();
      if (!hinting || !memo || memo.path.length > starMarks(L.best)[0] || S.pu.hint !== 2) return "orange hint costs a star";
      for (const [id, dr, dc] of memo.path) if (!doStep(beds.find(b => b.id === id), dr, dc)) return "bad route";
      if (!finished || overlay.stars !== 3 || overlay.perfect) return "hint stamp or stars";
      render(); requestRestart();
      if (buttons.length || !finished) return "controls live under delayed win";
      startLevel(0);
      for (const dr of [1, -1, 1, -1, 1, -1]) doStep(beds[0], dr, 0);
      for (const id of ["hint", "treat"]) {
        const plan = this.chooseRoute(id, beds[0]);
        if (!plan.warn) return "no star warning for " + id;
        slides++; confirmRoute(plan); slides--;
        if (assist || usedPowerup || S.pu[id] !== (id === "hint" ? 2 : 1)) return "charged stale route";
        S.pu[id] = 0;
        const coins = S.coins;
        aimRoute(id); hintBed(beds[0]); thinking.spent = THINK_MAX + 1;
        this.settleSearch();
        if (S.coins !== coins || usedPowerup || overlay || !toastMsg) return "charged timeout";
      }
      S.pu.treat = 1;
      const bad = this.chooseRoute("treat", beds[0]);
      bad.path[1] = [0, 0, -1]; confirmRoute(bad);
      if (assist || usedPowerup || !S.pu.treat || slides !== 6) return "unverified Paw";
      S.timer = true; startLevel(0); timeLeft = L.time / 2 + 0.1;
      const timed = this.chooseRoute("treat", beds[0]);
      if (!timed.warn) return "no warning for a timed Paw";
      confirmRoute(timed); while (assist) update(0.2);
      if (!finished || overlay.perfect || overlay.stars !== 2 || slides !== 3) return "timed Paw changed clock rules";
    },
    blanketCheck() {
      this.reset(this.emptySave());
      startLevel(75); this.closeStartCard();
      if (!hasBlanket() || S.pu.peek !== 2 || !S.peekGift || !toastMsg) return "missing free Peeks";
      const stamp = boardStamp(), left = timeLeft;
      usePeek(); usePeek(); render();
      if (!peeking() || !usedPowerup || S.pu.peek !== 1 || boardStamp() !== stamp || timerOn || left !== timeLeft) return "Peek changed the game";
      peekUntil -= 5001; render();
      if (peeking() || !hasBlanket() || boardStamp() !== stamp) return "blanket not restored";
      const copy = readCode(makeCode());
      if (copy.pu.peek !== 1 || !copy.peekGift || copy.pu.treat !== 1) return "lost Peek in backup";
      this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot();
      if (!usedPowerup || S.pu.peek !== 1) return "Continue forgot Peek";
      startLevel(0); usePeek();
      if (S.pu.peek !== 1 || usedPowerup) return "Peek spent without blankets";
      startLevel(75);
      if (S.pu.peek !== 1) return "gift paid twice";
    },
    trapCheck() {
      this.reset(this.emptySave());
      S.timer = true; startLevel(500); this.closeStartCard();
      undoStack.push(snapshot());
      doStep(beds[2], -1, 0); doStep(beds[2], 0, 1);
      const safe = boardStamp();
      doStep(beds[2], 0, -1);
      aimRoute("treat"); hintBed(beds[2]); this.settleSearch();
      const left = timeLeft;
      this.frames(2, 1);
      if (!stuck || !overlay || overlay.kind !== "stuck" || timeLeft !== left || timerOn || S.pu.treat !== 1) return "dead end charged or clock ran";
      buttons[0].onTap();
      if (stuck || overlay || boardStamp() !== safe || S.coins !== 60) return "did not recover the last safe square";
    },
    legacyRevision() {
      this.reset('{"setup":true,"stars":{"7":2},"coins":91}');
      if (S.coins !== 91 || S.stars[7] !== 2 || !save()) return "could not upgrade a legacy save";
      const first = parseSave(localStorage.getItem(SAVE_KEY));
      if (!(first.revision > 0) || !first.writer) return "missing revision or writer";
      const backup = readCode(makeCode());
      S.coins += 10; save();
      const before = localStorage.getItem(SAVE_KEY);
      useSave(backup);
      if (S.coins !== 91 || S.revision <= parseSave(before).revision ||
          localStorage.getItem(SAVE_KEY + ".good") !== before) return "confirmed restore lost the previous game or rewound its revision";
    },
    staleSave(steps) {
      this.reset(this.emptySave());
      S.setup = true; S.xmasGift = xmasYear; save();
      const idle = loadSave();
      const why = this.replay(0, steps, false);
      if (why) return why;
      const win = localStorage.getItem(SAVE_KEY), good = localStorage.getItem(SAVE_KEY + ".good");
      if (S.coins !== 85 || S.stars[0] !== 3) return "missing first win";
      S = idle; screen = "home"; overlay = null;
      window.dispatchEvent(new Event("pagehide"));
      S.player = "Other tab";
      if (save() || localStorage.getItem(SAVE_KEY) !== win || localStorage.getItem(SAVE_KEY + ".good") !== good)
        return "idle tab rewound progress or rotated the recovery copy";
      // SAVEFIX2 — immutable versions stay available until an explicit decision.
      const key = saveKeys(conflictPrefix)[0];
      const { local, remote } = JSON.parse(localStorage.getItem(key));
      if (remote.coins !== 85) return "lost winning version";
      if (local.player !== "Other tab" || local.coins !== 60) return "lost local changes";
      window.dispatchEvent(new Event("pageshow"));
      if (S.coins !== 85 || S.stars[0] !== 3 || S.player || !save()) return "did not adopt the exact winning game";
      if (overlay?.choices?.[1].player !== "Other tab") return "did not offer recovery";
      useSave(overlay.choices[0]);
      if (localStorage.getItem(key)) return "did not resolve the conflict";
      // end SAVEFIX2
    },
    storageAdoption() {
      this.reset(this.emptySave());
      S.setup = true; S.xmasGift = xmasYear;
      startLevel(0); doStep(beds[0], 1, 0);
      const incoming = JSON.stringify({ ...S, coins: 85, stars: { 0: 3 }, revision: S.revision + 1, writer: "other" });
      localStorage.setItem(SAVE_KEY, incoming);
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY, newValue: incoming }));
      if (!savePending || S.coins !== 60 || screen !== "game") return "missed storage event or replaced a live board";
      goHome(); update(0.01);
      // SAVEFIX2
      const key = saveKeys(conflictPrefix)[0], original = localStorage.getItem(key);
      if (S.coins !== 85 || S.stars[0] !== 3 || S.spot || savePending ||
          JSON.parse(original).local.spot?.board.slides !== 1) return "lost the local board or merged the saves";
      const tied = JSON.stringify({ ...S, writer: "different", coins: 35 });
      localStorage.setItem(SAVE_KEY, tied);
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY, newValue: incoming }));
      if (S.coins !== 35 || S.writer !== "different") return "ignored a tied writer or trusted a delayed event";
      if (localStorage.getItem(key) !== original || overlay?.choices?.length !== 3) return "an idle update replaced a conflict copy";
      useSave(overlay.choices[0]);
      // The primary changes after the card was drawn but before the tap.
      this.loadsave();
      const latest = JSON.stringify({ ...S, stars: { 0: 3, 1: 2 }, writer: "other", revision: S.revision + 1 });
      localStorage.setItem(SAVE_KEY, latest);
      buttons[0].onTap();
      if (localStorage.getItem(SAVE_KEY) !== latest || !overlay?.got || starSum(S) !== 5 || starSum(overlay.got) !== 3)
        return "restore didn't ask again after the current game changed";
      if (!overlay.error?.includes("changed")) return "silent restore conflict";
      // end SAVEFIX2
    },
    missingLevels() {
      render();
      if (levelsReady || screen !== "loadError" || opening || buttons.length !== 1) return "missing Retry screen";
      window.dispatchEvent(new Event("pagehide"));
      if (save() || save(freshSave())) return "accepted a save without levels";
    },
    recoveryCheck() {
      this.reset(this.emptySave());
      S.coins = 88; save(); S.coins = 100; save();
      const raw = localStorage.getItem(SAVE_KEY);
      S.coins = NaN;
      if (save() || localStorage.getItem(SAVE_KEY) !== raw) return "invalid save replaced progress";
      localStorage.setItem(SAVE_KEY, "{bad");
      S = loadSave();
      if (S.coins !== 88 || localStorage.getItem(SAVE_KEY + ".broken") !== "{bad") return "missing last good save or raw text";
      if (!save() || parseSave(localStorage.getItem(SAVE_KEY)).coins !== 88 ||
          parseSave(localStorage.getItem(SAVE_KEY + ".good")).coins !== 88) return "recovery lost the working copy";
      localStorage.setItem(SAVE_KEY, "{bad");
      localStorage.removeItem(SAVE_KEY + ".good");
      S = loadSave();
      if (save() || localStorage.getItem(SAVE_KEY) !== "{bad") return "fresh save replaced unreadable progress";
      const write = localStorage.setItem;
      localStorage.removeItem(SAVE_KEY + ".broken");
      S.stars[0] = 1;
      try {
        localStorage.setItem = (k, v) => { if (k.endsWith(".broken")) throw new Error("full"); write(k, v); };
        if (save() || localStorage.getItem(SAVE_KEY) !== "{bad") return "overwrote a save when archiving failed";
      } finally { localStorage.setItem = write; }
      if (!save() || localStorage.getItem(SAVE_KEY + ".broken") !== "{bad") return "could not retry safely";
      saveNotice = ""; saveWarned = false;
      this.reset(this.emptySave());
    },
    replayCheck(steps) {
      this.reset(this.emptySave());
      S.stars[2] = 1;
      if (this.replay(2, steps, false) || overlay.coins !== 20) return "two new stars should pay 20";
      if (this.replay(2, steps, false) || overlay.coins !== 1) return "no repeat star bonuses";
      startLevel(2);
      const b = beds[1];
      drag = { bed: b, offX: 0, offY: 0, snap: snapshot(), saved: false };
      dragTo(gx + (b.c + 1) * cell, gy + (b.r + 0.65) * cell);
      if (slides !== 1 || !beds.includes(b)) return "diagonal slipped sideways";
      drag = null; requestRestart();
      if (slides || overlay) return "early restart should not ask";
      S.pu.treat = 0;
      const paid = this.chooseRoute("treat", beds[1]), balance = S.coins;
      this.frames(1, 0.4); buttons[0].onTap();
      confirmRoute(paid);
      if (assist || slides || S.coins !== balance || paid.cost !== 20) return "cancelled Paw charged coins";
      confirmRoute(this.chooseRoute("treat", beds[1])); while (assist) assistStep();
      if (S.coins !== balance - 20 || S.pu.treat || !usedPowerup) return "wrong coin price for Paw";
    },
    memoryCheck(steps) {
      this.reset(this.emptySave());
      S.hero = "g"; S.names.g = "Pip"; S.hats = ["bow"]; S.hat = "bow"; S.necks = ["scarf"]; S.neck = "scarf";
      const i = CHAPTER_SIZE - 1, first = this.replay(i, steps, false);
      if (first) return first;
      const expected = JSON.stringify(["g", "Pip", "bow", "scarf"]);
      if (JSON.stringify(loadSave().mem[0]) !== expected) return "first finish did not save the picture";
      S.names.g = "Nori"; S.hero = "k"; S.hat = ""; S.neck = "";
      const again = this.replay(i, steps, false);
      if (again || JSON.stringify(S.mem[0]) !== expected) return "a replay changed the picture";
      startLevel(0); doStep(beds[0], 1, 0); goHome();
      const code = makeCode();
      if (!S.spot || JSON.parse(new TextDecoder().decode(unb64(findCode(code)))).spot) return "the spot must stay on this phone";
      useSave(readCode(code));
      if (S.spot || loadSave().spot || JSON.stringify(S.mem[0]) !== expected) return "restoring kept a spot or lost a picture";
      this.album("chapters");
    },
    /* ----- backup codes ----- */
    roundTrip() {
      const code = makeCode(), got = readCode(code);
      if (!got) return { err: "a fresh code could not be read back" };
      const keep = S; S = got;
      const again = makeCode(); S = keep;
      return { code, again, stars: Object.keys(got.stars).length, want: Object.keys(S.stars).length, coins: got.coins, wantCoins: S.coins };
    },
    read(code) { const got = readCode(code); return got ? JSON.stringify(got) : null; },
    restore(code) {
      const got = readCode(code);
      if (!got) return null;
      useSave(got); S.sound = false; S.music = false;
      const message = toastMsg && toastMsg.text;
      this.frames(2); this.frames(1, 2.5);
      return JSON.stringify({ screen, S, message });
    },
  };

  /* ----- PLAYFIX regression checks (in the isolated game frame) ----- */
  const playChecks = {
    tuckChains(solutions) {
      const check = (ok, msg) => { if (!ok) throw Error(msg); };
      const original = { ...sfx }, runs = [], tucks = [];
      let voices = 0;
      try {
        sfx.cascade = n => runs.push(n);
        sfx.chorus = () => voices++;
        sfx.tuck = n => tucks.push(n);
        for (const hz of [30, 60, 120]) {
          const tick = seconds => {
            for (let i = 0; i < Math.round(seconds * hz); i++) { time += 1 / hz; update(1 / hz); }
          };
          this.reset(this.emptySave());
          startLevel(24);
          runs.length = voices = tucks.length = 0;
          const words = [];
          for (const [id, dr, dc] of solutions[24]) {
            check(doStep(beds.find(b => b.id === id), dr, dc), "illegal combo replay");
            const word = popups[0]?.word;
            if (word && !popups[0].nap && !words.includes(word)) words.push(word);
            tick(.2);
          }
          tick(2);
          check(tucks.join() === "0,1,2,3,4,5,6,7,8,9,10" && voices === 1 && runs.join() === "11", hz + " Hz win");
          check(words.join() === "Mew!,Purrfect!,Pawsome!,Meowvelous!", "combo tiers");
          check(winNews(overlay).includes("New best chain: x11!") && loadSave().stats.bestChain === 11, "record missing");
          check(readCode(makeCode()).stats.bestChain === 11, "record lost from backup");
          startLevel(24);
          runs.length = 0;
          comboStep(beds[0], 2); tick(COMBO_WINDOW);
          comboStep(beds[0], 2); tick(COMBO_WINDOW);
          check(combo === 4 && !runs.length, "multi-cat grace");
          tick(.1); check(!combo && popups[0]?.finale && runs.join() === "4", "gap finale");
          comboStep(beds[0], 3); tick(COMBO_WINDOW + .2);
          check(runs.length === 1, "short chain played a run");
          for (const stop of ["undo", "restart", "pause"]) {
            startLevel(24);
            undoStack.push(snapshot());
            comboStep(beds[0], 4);
            if (stop === "undo") undo();
            if (stop === "restart") requestRestart();
            if (stop === "pause") { paused = true; overlay = {kind: "pause", t: 0, delay: 0}; }
            tick(COMBO_WINDOW + .4);
            check(!combo && !popups.length && runs.length === 1, stop + " left a pending combo");
          }
        }
        const legacy = freshSave();
        delete legacy.stats.bestChain;
        check(unpackSave(legacy, null).stats.bestChain === 0, "legacy chain");
        const data = JSON.parse(new TextDecoder().decode(unb64(findCode(makeCode()))));
        data.st.pop();
        const body = b64(new TextEncoder().encode(JSON.stringify(data)));
        check(readCode("BEAN-" + body + "-" + codeSum(body)).stats.bestChain === 0, "old backup");
        const local = freshSave(), remote = freshSave();
        local.stats.bestChain = 13; remote.stats.bestChain = 6; remote.coins++;
        const { incoming, result } = mergeGame(freshSave(), local, remote);
        check(incoming && result.stats.bestChain === 13 && result.coins === remote.coins, "merged record");
      } finally { Object.assign(sfx, original); }
    },
    lessonDetour() {
      localStorage.setItem("dropthebean.guide.1", "1"); // old versions marked detours as learned
      startLevel(1);
      if (guideRuns.length !== 8) return "missing fresh lesson";
      undoStack.push(snapshot());
      if (!doStep(beds[0], 0, 1) || guideRuns.length || !learning()) return "stale demo after detour";
      undo();
      if (guideRuns.length || S.stars[1]) return "Undo counted as learning";
      requestRestart();
      if (guideRuns.length !== 8) return "restart lost the lesson";
      doStep(beds[0], 0, 1);
      goHome(); resumeSpot();
      if (guideRuns.length || !learning() || slides !== 1) return "Continue reset the detour";
      S.pu.hint = S.coins = 0;
      render();
      buttons.find(b => b.onTap === useHint).onTap(); this.settleSearch();
      const route = guideRuns.slice();
      if (!route.length) return "no free route";
      for (const g of route) {
        const bed = beds.find(b => b.id === g.bed);
        if (!bed || !doStep(bed, ...g.path[0])) return "illegal guide step";
      }
      if (learning() || !S.stars[1] || usedPowerup || S.pu.hint) return "free lesson charged or failed";
      S.pu.hint = 1; startLevel(1); useHint();
      if (aim !== "hint" || guideRuns.length) return "Hint did not return after the win";
    },
    stepTarget() {
      startLevel(0);
      if (stepCount() !== "0 steps · 7 for") return "wrong star target";
      const original = label, words = [];
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        render();
        if (!words.includes("Show me again") || words.includes("Hint") ||
          !words.includes("Each square is a step. Undo reverses the drag.")) return "missing first lesson";
      } finally { label = original; }
      const bed = beds[0];
      drag = { bed, offX: 0, offY: 0, snap: snapshot(), saved: false };
      dragTo(gx + bed.c * cell, gy + 2 * cell); drag = null;
      if (slides !== 2 || undoStack.length !== 1 || starsNow() !== 3) return "counted drags instead of squares";
      undo();
      if (slides) return "Undo missed part of a drag";
      slides = 123; render();
      if (stepCount() !== "123 steps" || starsNow() !== 1) return "goal still displayed";
      ctx.font = "800 16px " + FONT;
      if (ctx.measureText(stepCount()).width > W - 152) return "three digits clipped";
    },
    assistedReplay() {
      S.stars[0] = 3;
      startLevel(0); useHint(); hintBed(beds[0]); this.settleSearch();
      const balance = S.pu.hint, path = guideRuns;
      requestRestart();
      if (slides || overlay?.kind !== "restart" || !usedPowerup) return "no confirmation after a Hint";
      this.frames(1, .4); buttons[0].onTap();
      if (overlay || guideRuns !== path || S.pu.hint !== balance) return "cancel lost the route";
      for (const g of path) doStep(beds[0], ...g.path[0]);
      if (overlay?.stars !== 3 || overlay.perfect || overlay.coins !== 1) return "assisted scoring";
      const words = [], original = label;
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        this.frames(1, 2);
        if (!words.includes("+1 coin") || !words.includes("Play again") || words.includes("Try for 3 stars")) return "three-star retry or coins";
        words.length = 0; overlay.stars = 2; render();
        if (!words.includes("Try for 3 stars")) return "two-star retry missing";
      } finally { label = original; }
    },
    lockPairs() {
      startLevel(708);
      const locks = beds.filter(isLocked), patterns = new Set();
      for (const b of locks) {
        patterns.add(pairOf(b.id));
        const [r, c] = bedCells(b)[0];
        if (bedAtPoint(gx + (c + .5) * cell, gy + (r + .5) * cell)) return "picked up a lock";
        const keys = beds.filter(k => time < k.keyUntil);
        if (keys.length !== 1 || keys[0].id !== b.lock || slides) return "wrong key highlighted";
        render();
      }
      if (patterns.size !== 3 || PAIR.some(p => contrast(pairInk, p[0]) < 4.5)) return "indistinct lock badges";
    },
    rotatingBoard() {
      S.timer = true; startLevel(1);
      const bed = beds[0];
      drag = { bed, offX: 0, offY: 0, snap: snapshot(), saved: false };
      press = { id: 5, x: 30, y: 40, overlay };
      dragTo(gx + cell, gy + 3 * cell);
      const left = timeLeft, stamp = boardStamp(), upright = [W, H];
      const turn = (w, h) => { W = w; H = h; layout(); this.frames(1, .5); };
      const separate = () => buttons.every((b, i) => b.w >= 44 && b.h >= 44 && b.y >= 0 && b.y + b.h <= H &&
        buttons.slice(0, i).every(a => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y));
      try {
        turn(667, 375); turn(667, 375);
        if (press || drag || !paused || !timerOn || timeLeft !== left || stamp !== boardStamp() ||
          buttons.length !== 1 || buttons[0].onTap !== goHome || !separate()) return "rotation failed to protect the board";
        turn(...upright);
        if (paused || timeLeft >= left || stamp !== boardStamp() || undoStack.length !== 1) return "clock or attempt did not resume";
        paused = true; const pause = overlay = { kind: "pause", t: 1, delay: 0 };
        turn(667, 375);
        if (!separate() || !buttons.some(b => b.onTap === showGuideAgain)) return "unreachable Pause action";
        turn(...upright);
        if (!paused || overlay !== pause) return "lost manual pause";
        turn(667, 375); buttons.find(b => b.onTap === goHome).onTap();
        if (screen !== "home" || S.spot?.board.slides !== 1) return "sideways Home lost the attempt";
        homeUI.settings.onTap(); render();
        if (buttons.length !== 8 || !separate()) return "overlapping Settings";
        buttons[1].onTap(); time += 1; render();
        if (!separate()) return "overlapping music choices";
      } finally { [W, H] = upright; layout(); }
    },
    arrowApproach(solutions) {
      S.calm = true; startLevel(700);
      if (t(TWISTS[overlay.tw][0])[1] !== "Slide onto and off an arrow in the direction it points.") return "arrow rule";
      closeTwist(); setGuide([]);
      for (const [id, r, c] of solutions[700].slice(0, 19)) {
        if (!doStep(beds.find(b => b.id === id), r, c)) return "blocked approach";
        if (slides === 18 && arrowLesson !== 5 * cols + 1) return "no outline before entry";
        if (slides === 19 && arrowLesson >= 0) return "outline after crossing";
      }
    },
    dailyPillow() {
      S.gift.waiting = 2;
      homeUI.daily.onTap();
      if (screen !== "home" || toastMsg?.text !== "Play your first level to meet Daily nap." || S.daily.day) return "early Daily";
      S.stars[24] = 1;
      if (dailyIndex() !== 24) return "unplayed Daily";
      S.stars[2] = 1;
      if (dailyIndex() !== 24) return "today changed";
      delete S.stars[24]; delete S.stars[2];
      if (dailyIndex() !== 24) return "lost existing pick on an older profile";
      startLevel(24, true); goHome();
      delete S.daily.day;
      if (dailyIndex() !== 24 || S.gift.waiting !== 2) return "lost saved Daily or gifts";
    },
    chapterAndEnding(solutions) {
      const why = this.replay(24, solutions[24], true);
      if (why) return why;
      if (overlay.party || overlay.note !== 0 || !noteUnlocked(0) || !S.mem[0] || chaptersDone() || STICKERS.find(st => st.id === "ch1").got()) return "premature completion";
      for (let i = 1; i < 24; i++) S.stars[i] = 1;
      this.replay(0, solutions[0], true);
      if (!overlay.party || chaptersDone() !== 1 || chestReady(0)) return "missing last gap or early chest";
      this.reset(this.fullSave()); render();
      const album = buttons.find(b => b.onTap === openAlbum);
      homeUI.play.box.onTap();
      if (screen !== "levels" || !album) return "ending did not offer levels and Album";
      album.onTap();
      if (screen !== "album") return "Album link";
    },
    smallTargets() {
      const checkRow = key => {
        const row = myRows[key], targets = buttons.filter(b => b.y === row.y).sort((a, b) => a.x - b.x);
        if (targets.length < 2 || targets.some((b, i) => b.w < 44 || b.h < 44 || i && targets[i - 1].x + targets[i - 1].w > b.x + .01))
          throw new Error(key + " arrow overlap or small tile");
      };
      go("mycat"); myCatFresh = true; render(); checkRow("cats"); checkRow("outfits");
      rowScroll.cats = 136; render(); checkRow("cats");
      go("room"); openPicker("bed"); time += 1; render(); checkRow("pick");
      buttons.at(-1).onTap(); render(); checkRow("pick");
      for (let n = 0; n < chapterCount(); n++) {
        const text = albumPreview(noteText(n), 162);
        if (ctx.measureText(text).width > 162 || (text !== noteText(n) && !text.endsWith("…"))) return "Album preview " + n;
        if (lookFor(n).bg.some(bg => contrast(secondaryInk, bg) < 4.5)) return "faint text in chapter " + n;
      }
      if (contrast(mix(smallPrimary, "#FFFFFF", .07), "#FFFFFF") < 4.5) return "active chip contrast";
    },
  };
  /* ----- PLAYFIX2 regression checks. Included in the additive playChecks count. ----- */
  Object.assign(playChecks, {
    purchaseShield() {
      S.setup = true; go("mycat");
      pickCat("o"); pickHat("bow"); pickHat("bow");
      if (toastMsg || overlay?.kind !== "buy") return "locked cat notice followed Bow";
      saveNotice = "No room to save."; this.frames(1, .5);
      const size = [W, H];
      const point = type => cv.dispatchEvent(new PointerEvent(type, { pointerId: 3, isPrimary: true, clientX: 375, clientY: 274 }));
      try {
        W = 667; H = 375; layout(); this.frames(1, .15);
        if (buttons.length) return "Buy armed during rotation";
        point("pointerdown"); this.frames(1, .3); point("pointerup");
        if (S.coins !== 60 || buttons.length !== 2 || toastMsg.t || buttons.some(b => b.notice)) return "obscured or premature debit";
        point("pointerdown"); point("pointerup");
        if (S.coins !== 35 || S.hat !== "bow") return "visible Buy failed";
        this.frames(1, 2);
        if (!toastMsg?.sticky || !buttons.some(b => b.notice)) return "lost suspended warning";
        let hit = false;
        buttons = [{ x: 0, y: 0, w: W, h: H, onTap: () => { hit = true; } }];
        dismissToast(); toast("Wait"); updateToast(1.9); drawToast();
        const b = buttons.at(-1);
        const tap = type => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: b.x + b.w / 2, clientY: b.y + b.h / 2 }));
        tap("pointerdown"); updateToast(.2); buttons.pop(); tap("pointerup");
        if (hit) return "a fading notice passed the tap through";
      } finally { [W, H] = size; layout(); }
    },
    firstBowBalance() {
      go("mycat"); pickHat("bow");
      const words = [], original = label;
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        render();
        if (!words.includes("60 coins to start") || overlay) return "no balance during preview";
        pickHat("bow"); this.frames(1, .5);
        if (!words.includes(t("buy_left", 35)) || S.coins !== 60) return "remaining balance";
      } finally { label = original; }
    },
    legacyChapterStickers() {
      const got = id => STICKERS.find(st => st.id === id).got();
      for (const count of [0, 1, 9, 10]) {
        const old = freshSave();
        delete old.legacyChapterStickers;
        for (let i = 1; i <= count; i++) old.stars[25 * i - 1] = 1;
        this.reset(JSON.stringify(old));
        if (chaptersDone() || got("ch1") !== !!count || got("ch10") !== (count === 10)) return "lost old sticker or inflated stats";
        for (let i = 1; i <= 10; i++) S.stars[25 * i - 1] = 1;
        save(); this.reset(localStorage.getItem(SAVE_KEY));
        if (got("ch1") !== !!count || got("ch10") !== (count === 10)) return "repeated migration";
      }
    },
    bunkReplay(solutions) {
      const old = freshSave();
      for (let i = 0; i < 1500; i++) old.stars[i] = 3;
      this.reset(JSON.stringify(old));
      if (nextUnsolved() !== 1500 || chapterAnchor() !== 60 || totalStars() !== 4500) return "old ending";
      startLevel(nextUnsolved());
      if (TWISTS[overlay?.tw]?.[1] !== "bunk") return "missing bunk card";
      closeTwist();
      const top = beds[0], start = boardStamp();
      if (canStep(top, 1, 0)) return "top crossed lower cat";
      const path = makeSearch(boardForSearch(top.id, true, STUCK_CAP)).run(Infinity).path;
      if (!path?.some(m => m[0] === top.lower)) return "search stopped at reveal";
      undoStack.push(snapshot());
      doStep(top, ...solutions[levelIndex][0].slice(1));
      const lower = beds[0], shown = boardStamp();
      if (lower.id !== top.lower || lower.r !== top.r || lower.c !== top.c || lower.need !== top.total ||
          lower.under || lower.fills.length || guideRuns[guideIdx]?.bed !== lower.id) return "wrong reveal";
      saveProgress();
      this.reset(localStorage.getItem(SAVE_KEY));
      resumeSpot();
      if (boardStamp() !== shown || beds[0].color !== top.under.color) return "lost lower bed";
      undo();
      if (boardStamp() !== start || !beds[0].under) return "lost top on undo";
      for (const [id, dr, dc] of path) if (!doStep(beds.find(b => b.id === id), dr, dc)) return "bad bunk route";
      if (!finished || S.stats.cats !== 2 * top.total) return "wrong bunk reward";
    },
    bunkKeys(solutions) {
      for (const gate of [false, true]) {
        const i = LEVELS.findIndex(l => gate
          ? l.gates?.some(([, , key]) => l.beds.some(b => b.under?.color === key))
          : l.beds.some(b => b.lock >= l.beds.length));
        if (i < 0) return "missing lower key";
        startLevel(i, false, false, true);
        const child = beds.find(b => b.lock >= L.beds.length);
        const tile = L.gates?.find(([, , key]) => beds.some(b => b.under?.color === key));
        const cat = gate && floorCats[tile[0]][tile[1]];
        const lower = gate ? beds.find(b => b.under?.color === cat.gate).lower : child.lock;
        const shut = () => gate ? gateShut(cat) : isLocked(child);
        let revealed = false;
        for (const [id, dr, dc] of solutions[i]) {
          if (!shut()) return "lower key opened early";
          const bed = beds.find(b => b.id === id);
          if (!doStep(bed, dr, dc)) return "blocked lower key route";
          if (!bed.need && bed.lower === lower) revealed = true;
          if (!bed.need && id === lower) break;
        }
        if (!revealed || shut()) return "lower key never opened";
      }
    },
    completedReplay(solutions) {
      const last = LEVELS.length - 1;
      this.reset(this.fullSave()); startLevel(last);
      for (const [id, dr, dc] of solutions[last].slice(0, 2)) doStep(beds.find(b => b.id === id), dr, dc);
      goHome(); this.reset(localStorage.getItem(SAVE_KEY));
      const original = pillButton, actions = new Map();
      try {
        pillButton = (...args) => { actions.set(args[4], args[5]); original(...args); };
        render();
        if (homeUI.play.box.onTap !== resumeSpot || !actions.has("Choose a level")) return "lost replay choices";
        actions.get("Choose a level")();
        if (page !== pageOf(last)) return "lost chapter after reload";
        page = 2; openChapters(); render(); actions.get(t("where"))();
        if (page !== pageOf(last)) return "Where I am ignored spot";
        homeUI.play.box.onTap();
        if (slides !== 2 || levelIndex !== last) return "did not continue the replay";
        delete S.spot; go("levels"); page = 46; openChapters(); render(); actions.get(t("where"))();
        if (page !== 46) return "lost last chapter";
      } finally { pillButton = original; }
    },
    requestedLesson() {
      S.stars[0] = 3; startLevel(0); showGuideAgain(); render();
      const supply = S.pu.hint;
      if (buttons.some(b => b.onTap === useHint)) return "paid Hint active over free lesson";
      useHint(); hintBed(beds[0]); this.settleSearch();
      if (usedPowerup || S.pu.hint !== supply || !freeGuideActive()) return "duplicate Hint charged";
      startLevel(1, false, false, true); doStep(beds[0], 0, 1);
      showGuideAgain(); this.settleSearch();
      if (guideRuns.length !== 7) return "detour setup";
      for (const g of guideRuns.slice(0, 4)) {
        const bed = beds.find(b => b.id === g.bed);
        drag = { bed }; time += .15; doStep(bed, ...g.path[0]); drag = null;
      }
      goHome(); resumeSpot();
      if (!freeGuideActive() || guideRuns.length - guideIdx !== 3) return "requested lesson faded";
      paused = true; overlay = { kind: "pause", t: 1, delay: 0 }; render();
      buttons[5].onTap();
      if (guideRuns.length || paused || usedPowerup) return "guide dismissal";
    },
    stickerPager() {
      this.reset(this.fullSave(), true);
      const size = [W, H];
      try {
        W = 667; H = 375; openAlbum(); albumTab = "stickers";
        for (let i = 0; i < 5; i++) {
          albumPage = i; buttons = []; drawAlbumStickers(topY + 104, tabTop() - 8);
          if (buttons.some((a, j) => a.y + a.h > tabTop() || buttons.slice(0, j).some(b =>
            a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))) return "shared taps on page " + i;
          if (i === 0) {
            finishStickers();
            const ten = buttons[4];
            press = { x: ten.x + ten.w / 2, y: ten.y + ten.h - 12, overlay, at: time };
            release();
            if (albumPage || !toastMsg?.text.startsWith("10 chapters")) return "label advanced the pager";
          }
          if (i === 3 && buttons.length !== TWISTS.length + 2) return "missing twist page";
        }
      } finally { [W, H] = size; layout(); }
    },
    promptHome(solutions) {
      const size = [W, H];
      try {
        for (const i of [0, 24]) {
          [W, H] = size; layout();
          const why = this.replay(i, solutions[i], false);
          if (why) return why;
          W = 667; H = 375; layout(); this.frames(1, .1);
          for (const type of ["pointerdown", "pointerup"])
            cv.dispatchEvent(new PointerEvent(type, { pointerId: 6, isPrimary: true, clientX: 330, clientY: 250 }));
          if (i === 24) {
            if (overlay?.kind !== "note" || !S.notes.includes(0)) return "missed pending note";
            this.frames(1, 2); buttons[0].onTap();
          }
          if (screen !== "home" || beforeTurn || S.spot) return "Home took two taps";
        }
      } finally { [W, H] = size; layout(); }
    },
    timedContinue() {
      S.timer = true; startLevel(2); goHome(); homeUI.settings.onTap();
      const words = [], original = label;
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        render(); buttons[2].onTap(); overlay = null; render();
        if (!words.some(w => String(w).includes("Timer for new games")) || !words.includes("Continue level 3 · Timed")) return "timer labels";
        homeUI.play.box.onTap();
        if (S.timer || !attemptTimer) return "changed an existing clock";
      } finally { label = original; }
    },
    pauseAccess(solutions) {
      S.timer = true; startLevel(708); this.closeStartCard();
      const [id, dr, dc] = solutions[708][0];
      doStep(beds.find(b => b.id === id), dr, dc); this.frames(1, .5);
      const left = timeLeft, board = boardStamp();
      buttons[0].onTap(); this.frames(1, .5);
      buttons[5].onTap(); this.frames(1, 1); buttons[6].onTap(); this.frames(1, 1);
      if (!S.shapes || !S.calm || !paused || overlay.kind !== "pause" || left !== timeLeft || board !== boardStamp()) return "pause settings changed the attempt";
      buttons[0].onTap();
      if (paused || overlay || board !== boardStamp()) return "Resume lost board";
    },
    recordingFallback() {
      const Original = Audio, oldContext = actx;
      let reject, play, fail;
      try {
        Audio = class {
          constructor() { this.paused = true; }
          addEventListener(type, fn) { if (type === "playing") play = fn; else if (type === "error") fail = fn; }
          pause() { this.paused = true; }
          play() { return { catch(fn) { reject = fn; } }; }
        };
        actx = null;
        S.quietMusic = true;
        chooseTrack(5);
        if (players[5].volume !== trackVol(5) * .35) return "recording ignored Quiet";
        reject();
        if (synthTrack() !== 0 || !musicLabel().includes(t("m_0")) || trackBroken(5) || S.track !== 5) return "silent rejection";
        actx = { state: "running", currentTime: 0,
          createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } }),
          createOscillator: () => ({ frequency: {}, start() {}, stop() {}, connect() {} }) };
        musicTick();
        if (songId !== 0 || Math.abs(songBus.gain.value - songGain(0) * .35) > 1e-5 || loadSave().track !== 5) return "fallback lost Quiet or the selected track";
        recordedMusic(true); players[5].paused = false; play();
        if (songBus || synthTrack() !== -1 || !musicLabel().includes(t("m_5"))) return "no touch retry";
        fail();
        if (!trackBroken(5) || synthTrack() !== 0 || !musicLabel().includes(t("m_0"))) return "file error";
        chooseTrack(6); chooseTrack(11); reject();
        if (usingFallback(6) || synthTrack() !== 11) return "stale rejection";
      } finally {
        S.music = S.quietMusic = false; recordedMusic(false); actx = oldContext; Audio = Original;
        for (const id of [5, 6]) { delete players[id]; delete brokenAt[id]; retryOnTouch.delete(id); }
      }
    },
    quietMusicLevel() {
      const sound = S.sound, gain = { value: 1 };
      const original = pillButton, marked = [];
      try {
        players[5] = { volume: trackVol(5) };
        songBus = { gain }; songId = 11;
        pillButton = (...args) => { if (args[7]?.download) marked.push(args[4]); original(...args); };
        overlay = { kind: "choose", what: "music", group: MUSIC_GROUPS[2], at: time - 1, t: 1, delay: 0, checkedDownloads: true };
        downloadedMusic.add(6); render();
        if (!marked.includes(t("m_5")) || marked.includes(t("m_6"))) return "first download markers";
        buttons.find(b => b.onTap === toggleMusicLevel).onTap();
        if (gain.value >= songGain(11) || players[5].volume >= trackVol(5) || S.sound !== sound || !loadSave().quietMusic) return "music level";
      } finally {
        pillButton = original; songBus = null; songId = -1;
        delete players[5]; downloadedMusic.delete(6); S.quietMusic = false; applyMusicLevel();
      }
    },
  });
  /* ----- END PLAYFIX2 ----- */
  Object.assign(LIB, playChecks);

  /* ----- end PLAYFIX regression checks ----- */

  /* ----- SAVEFIX2: isolated memory storage, including queued Web Locks ----- */
  const saveFixChecks = {
    /* ----- Breathers: local board revisions ----- */
    breatherSpots() {
      S.setup = true; S.coins = 147; S.stars[934] = 3; S.notes = [7]; S.chests = [7];
      // 935 already had version 1. Even an old snapshot that happens to
      // fit the new geometry must be rejected before it reaches Continue.
      for (const daily of [false, true]) {
        startLevel(934, daily);
        undoStack.push(snapshot());
        if (!doStep(beds[3], 0, -1)) return "missing yarn opening";
        goHome();
      }
      const raw = localStorage.getItem(SAVE_KEY), old = JSON.parse(raw);
      this.reset(raw);
      resumeSpot();
      if (slides !== 1 || levelIndex !== 934 || undoStack.length !== 1) return "new Continue lost";
      startLevel(934, true);
      if (!isDaily || slides !== 1 || undoStack.length !== 1) return "new Daily lost";
      delete old.spot.layout; delete old.dailySpot.layout;
      old.preservedSpots = [old.spot];
      this.reset(JSON.stringify(old));
      if (S.spot || S.dailySpot || S.preservedSpots || S.coins !== 147 || S.stars[934] !== 3 ||
          S.notes[0] !== 7 || S.chests[0] !== 7) return "retired board or lost progress";
      const base = saveBody(S);
      localStorage.setItem(pendingPrefix + "old", JSON.stringify({ base, body: JSON.stringify({ ...old, coins: 148 }) }));
      adoptNewSave();
      if (S.coins !== 148 || S.spot || S.dailySpot || saveKeys(conflictPrefix).length) return "pending board returned";
      startLevel(504); // unchanged creaky introduction
      if (!doStep(beds[0], 0, -1)) return "missing creaky opening";
      goHome();
      this.reset(JSON.stringify({ ...S, dailySpot: old.dailySpot }));
      resumeSpot();
      if (S.dailySpot || levelIndex !== 504 || slides !== 1) return "mixed save lost Continue";
      startLevel(934, true);
      if (slides || undoStack.length || levelIndex !== 934) return "Daily did not start fresh";
    },
    /* ----- End breathers ----- */
    stickerBackup() {
      for (let i = 1; i <= 10; i++) S.stars[i * CHAPTER_SIZE - 1] = 1;
      for (const tier of [0, 1, 10]) {
        S.legacyChapterStickers = tier;
        S.quietMusic = tier !== 1;
        const copy = readCode(makeCode());
        if (copy.legacyChapterStickers !== tier || copy.quietMusic !== S.quietMusic) return "backup changed tier " + tier;
      }
      const old = JSON.parse(saveBody(S));
      delete old.legacyChapterStickers; delete old.quietMusic;
      const migrated = unpackSave(old, null);
      if (migrated.legacyChapterStickers !== 10 || migrated.quietMusic !== false) return "legacy defaults";
      const bad = unpackSave({ ...old, legacyChapterStickers: 99, quietMusic: "false" }, null);
      if (bad.legacyChapterStickers !== 0 || bad.quietMusic !== false) return "invalid fields";
    },
    stickerMerge() {
      S.setup = true; save();
      const idle = loadSave();
      S.legacyChapterStickers = 10; S.quietMusic = true; save();
      S = idle; S.coins = 85; S.legacyChapterStickers = 1;
      if (!save() || S.legacyChapterStickers !== 10 || !S.quietMusic) return "lost remote badges or volume";
      S.shapes = true; save();
      const game = loadSave();
      if (game.coins !== 85 || game.legacyChapterStickers !== 10 || !game.quietMusic ||
          saveKeys(conflictPrefix).length) return "lost merged game on next save";
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...game, coins: 95, legacyChapterStickers: 0, writer: "other" }));
      adoptNewSave();
      if (S.coins !== 95 || loadSave().legacyChapterStickers !== 10 || overlay) return "idle adoption dropped local badges";
    },
    conflictInput() {
      S.setup = true; save();
      const size = [W, H], key = conflictPrefix + "test";
      const point = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 8, isPrimary: true, clientX: x, clientY: y }));
      try {
        startLevel(0);
        askBuy({ name: "Hint", price: 30, pic: ["pu", "hint"] }, () => {});
        const buy = overlay;
        W = 667; H = 375; layout();
        localStorage.setItem(key, JSON.stringify({ ...S, coins: 50, legacyChapterStickers: 10 }));
        adoptNewSave(); this.frames(1, .5);
        if (overlay !== buy || buttons.length !== 1 || buttons[0].onTap !== goHome) return "conflict displaced rotation";
        point("pointerdown", 375, 274); [W, H] = size; layout(); this.frames(1, .5); point("pointerup", 375, 274);
        if (overlay !== buy || buttons.length !== 2 || S.coins !== 60) return "rotation confirmed purchase";
        buyNo(); goHome(); this.frames(1);
        if (overlay?.choices?.length !== 2 || buttons.length) return "missing or prematurely armed choice";
        this.frames(1, .5);
        if (buttons.length !== 2) return "missing deferred choice";
        const { x, y, w, h } = buttons[0];
        layout(); saveNotice = saveWarning; this.frames(1, .1);
        if (buttons.length) return "warning covered an unarmed choice";
        const tap = type => point(type, x + w / 2, y + h / 2);
        tap("pointerdown"); this.frames(1, .4); tap("pointerup");
        if (!localStorage.getItem(key) || buttons.length !== 2) return "early press chose a game";
        tap("pointerdown"); tap("pointerup");
        if (localStorage.getItem(key) || S.coins !== 60 || loadSave().legacyChapterStickers !== 10) return "lost choice or badge";
      } finally { [W, H] = size; layout(); }
    },
    preferenceWin(steps) {
      S.setup = true; S.xmasGift = xmasYear; S.hats = ["bow"]; save();
      const first = localStorage.getItem(SAVE_KEY);
      startLevel(0);
      if (localStorage.getItem(SAVE_KEY) !== first) return "empty spot claimed a revision";
      const other = { ...JSON.parse(first), track: 12, music: true, shapes: true, timer: true, calm: true,
        hat: "bow", meow: 2, sound: true, writer: "settings", revision: S.revision + 1 };
      localStorage.setItem(SAVE_KEY, JSON.stringify(other));
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY }));
      for (const [id, dr, dc] of steps) doStep(beds.find(b => b.id === id), dr, dc);
      goHome(); update(0.01);
      const game = loadSave();
      if (game.coins !== 85 || starSum(game) !== 3 || S.coins !== 85 || saveKeys(conflictPrefix).length ||
          ["track", "music", "shapes", "timer", "calm", "hat", "meow", "sound"].some(k => game[k] !== other[k]))
        return "a setting displaced the win or disappeared";
    },
    chooseBranch() {
      S.setup = true; save();
      const first = loadSave();
      S.stars[0] = 3; S.coins = 85; S.legacyChapterStickers = 10; save();
      S = first; S.stars[1] = 2; S.coins = 73; S.quietMusic = true; save();
      const key = saveKeys(conflictPrefix)[0], pair = localStorage.getItem(key);
      S.names.k = "Mochi"; save();
      if (!pair || localStorage.getItem(key) !== pair) return "later change overwrote a branch";
      S = loadSave(); adoptNewSave(); this.frames(1, 1);
      if (overlay?.choices?.length !== 2 || buttons.length !== 2) return "no choice on reopen";
      buttons[1].onTap();
      if (S.coins !== 73 || starSum(S) !== 2 || loadSave().coins !== 73 || localStorage.getItem(key)) return "lost or summed rewards";
      if (!S.quietMusic || loadSave().legacyChapterStickers !== 10) return "branch choice lost volume or badges";
    },
    async queuedSettings() {
      S.setup = true; save();
      const queue = [];
      Object.defineProperty(navigator, "locks", { configurable: true, value: {
        request: (key, run) => new Promise(resolve => queue.push(() => resolve(run())))
      } });
      const incoming = { ...loadSave(), track: 12, quietMusic: true, legacyChapterStickers: 10, revision: S.revision + 1, writer: "other" };
      S.coins = 85; S.stars[0] = 3;
      const win = save();
      S.shapes = true;
      const setting = save();
      localStorage.setItem(SAVE_KEY, JSON.stringify(incoming));
      queue.shift()(); await win;
      queue.shift()(); await setting;
      const game = loadSave();
      if (game.track !== 12 || !game.quietMusic || game.legacyChapterStickers !== 10 ||
          !game.shapes || game.coins !== 85 || starSum(game) !== 3) return "queued save undid a merge";
      const before = localStorage.getItem(SAVE_KEY);
      navigator.locks.request = () => Promise.reject(Error("denied"));
      S.coins = 55;
      if (await save() || localStorage.getItem(SAVE_KEY) !== before) return "lock rejection published without a lock";
    },
    async pendingWriter() {
      S.setup = true; save();
      const before = localStorage.getItem(SAVE_KEY), queue = [];
      const locks = { request: (key, run) => new Promise(resolve => queue.push(() => resolve(run()))) };
      Object.defineProperty(navigator, "locks", { configurable: true, value: locks });
      S.shapes = S.quietMusic = true;
      S.legacyChapterStickers = 1;
      const queued = save();
      saveOnHide(); saveOnHide();
      if (localStorage.getItem(SAVE_KEY) !== before || saveKeys(pendingPrefix).length !== 1) return "pagehide published or duplicated a save";
      const win = JSON.stringify({ ...JSON.parse(before), stars: { 0: 3 }, coins: 85, writer: "winner", revision: S.revision + 1 });
      localStorage.setItem(SAVE_KEY, win);
      queue.shift()(); await queued;
      if (localStorage.getItem(SAVE_KEY) !== win) return "cancelled callback displaced the win";
      S = loadSave();
      const reopen = adoptNewSave();
      queue.shift()(); await reopen;
      if (S.coins !== 85 || !S.shapes || !S.quietMusic || S.legacyChapterStickers !== 1 ||
          !S.stars[0] || localStorage.getItem(SAVE_KEY + ".good") !== win ||
          saveKeys(pendingPrefix).length) return "pending change was not reconciled against the win";
    },
    async restoreFailure() {
      S.setup = true; S.track = 13; save();
      this.loadsave();
      const card = overlay, write = localStorage.setItem, original = localStorage.getItem(SAVE_KEY);
      card.got.track = 12;
      let drain;
      Object.defineProperty(navigator, "locks", { configurable: true, value: {
        request: (key, run) => new Promise(resolve => { drain = () => resolve(run()); })
      } });
      const result = useSave(card.got);
      saveOnHide(); drain(); await result;
      if (card.saving || !card.error?.includes("cancelled") || S.track !== 13) return "silent cancellation";
      Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
      try {
        localStorage.setItem = (k, v) => { if (k === SAVE_KEY) throw Error("full"); write(k, v); };
        for (let n = 0; n < 2; n++) {
          card.error = ""; await useSave(card.got); updateToast(0);
          if (!card.error.includes("space") || localStorage.getItem(SAVE_KEY) !== original || S.track !== 13)
            return "silent failure or lost original";
          if (!n) dismissToast();
        }
      } finally { localStorage.setItem = write; }
      saveNotice = saveWarning; updateToast(0);
      await useSave(card.got);
      if (S.track !== 12 || loadSave().track !== 12 || saveNotice || saveWarned || toastMsg?.text !== t("restored"))
        return "verified retry retained a stale warning";
    },
    catalogIdentity() {
      const changed = LEVELS.slice();
      changed[0] = { ...changed[0], time: changed[0].time + 1 };
      if (usableLevels(LEVELS.slice(0, -CHAPTER_SIZE)) || usableLevels(changed)) return "accepted a different catalog";
      const spot = { level: LEVELS.length + 1, version: 8, board: { future: true } };
      this.reset(JSON.stringify({ ...S, spot }));
      S.track = 13; save(); S.track = 14; save();
      if (S.spot || !sameValue(JSON.parse(localStorage.getItem(SAVE_KEY)).spot, spot)) return "lost unknown spot";
      startLevel(0); doStep(beds[0], 1, 0); goHome();
      const game = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!sameValue(game.preservedSpots?.[0], spot)) return "replacement lost an incompatible spot";
      game.spot.version = 9;
      this.reset(JSON.stringify(game));
      S.track = 15; save();
      if (S.spot || !sameValue(JSON.parse(localStorage.getItem(SAVE_KEY)).spot, game.spot)) return "lost versioned board";
    },
    trackIds() {
      for (const id of [99, 2.5, "12", null, -5, ...Array.from({ length: 17 }, (_, i) => i)]) {
        const expected = Number.isInteger(id) && id >= 0 && id <= 16 ? id : 0;
        S.track = id;
        const backup = readCode(makeCode());
        this.reset(JSON.stringify(S));
        if (S.track !== expected || backup.track !== expected) return "load/import disagreed for " + id;
        chooseTrack(id);
        if (S.track !== expected) return "picker disagreed for " + id;
      }
      chooseTrack(-1);
      if (S.track !== 16 || S.music) return "Off forgot the selected song";
    },
  };
  Object.assign(LIB, saveFixChecks);
  /* ----- end SAVEFIX2 ----- */

  /* ----- SOFTBEDS: star room, plush beds and soft motion ----- */
  const softBedChecks = {
    starRoom() {
      for (const l of LEVELS) {
        const [three, two] = starMarks(l.best);
        if (three < l.best + 4 || two < three + 4) return "stars too close together at " + l.best;
        if (starsFor(l.best, l.best) !== 3 || starsFor(three + 1, l.best) !== 2 || starsFor(two + 1, l.best) !== 1) return "wrong stars at " + l.best;
      }
    },
    bedPictures() {
      const shapes = new Map();
      for (const l of LEVELS) for (const b of l.beds) shapes.set(b.cells.join("|"), b.cells);
      const wasCell = cell;
      try {
        cell = 60;
        for (const cells of shapes.values()) {
          const art = bedArt("b", cells), g = art.face.getContext("2d"), k = cv.width / W * 60;
          for (const [r, c] of cells) if (g.getImageData(Math.round((c + .5) * k), Math.round((r + .5) * k), 1, 1).data[3] !== 255) return "hole in bed " + cells.join("|");
          if (g.getImageData(Math.round(k * (cells[0][1] + .01)), Math.round(k * (cells[0][0] + .01)), 1, 1).data[3] > 8) return "square corner on " + cells.join("|");
          if (bedArt("b", cells) !== art) return "bed is painted more than once";
        }
        for (let n = 0; n < 200; n++) { cell = 30 + n / 10; bedArt("k", [[0, 0]]); }
        if (bedArtwork.size > 49) return "old bed pictures pile up";
      } finally { cell = wasCell; bedArtwork.clear(); }
    },
    softMotion() {
      const run = hz => {
        const b = { wx: 0, wy: 0, ux: 0, uy: 0, goX: 0, goY: 0 };
        let peak = 0, back = 0;
        for (let i = 0; i < hz * 1.5; i++) {
          wobble(b, i / hz < 0.1 ? 14 : 0, 0, 1 / hz);
          peak = Math.max(peak, b.wx); back = Math.min(back, b.wx);
        }
        return { peak, back, end: Math.abs(b.wx) };
      };
      const was = S.calm;
      try {
        S.calm = false;
        const all = [30, 60, 120].map(run);
        for (const q of all) if (q.end > 0.002 || q.peak > 0.2001 || q.peak < 0.1 || q.back > -0.03) return "bed does not lean, spring back and settle " + JSON.stringify(q);
        if (Math.abs(all[0].peak - all[2].peak) > 0.03) return "softness depends on frame rate";
        S.calm = true;
        if (run(60).peak) return "Calm bed wobbles";
      } finally { S.calm = was; }
    },
    fairPrices() {
      const all = ROOM_ITEMS.filter(it => !it.secret).concat(HATS, NECKS), sum = all.reduce((n, it) => n + it.price, 0);
      const wins = LEVELS.length * 25 + LEVELS.length / CHAPTER_SIZE * 50;
      if (sum > wins) return "everything costs " + sum + ", but the levels only pay " + wins;
      if (all.some(it => it.price < 0 || it.price % 5)) return "odd price";
      if (POWERUPS.some(p => p.price > 20)) return "help costs more than one good level";
      for (const q of shopList("sets")) if (q.item.price >= q.parts.reduce((n, p) => n + shopRetail(p), 0)) return q.id + " saves nothing";
    },
    helpersLast() {
      const want = (ok, msg) => { if (!ok) throw Error(msg); };
      const calm = S.calm;
      try {
        const i = LEVELS.findIndex((l, n) => n > 300 && l.beds.some(b => b.lock !== undefined) && l.gates?.length && l.map.join("").includes("#") && !l.hint);
        for (S.calm of [false, true]) {
          S.pu.swipe = S.pu.bell = 2; S.coins = 0;
          startLevel(i, false, false, true); overlay = null; this.frames(4);
          const [id, dr, dc] = hintPath()[0];
          undoStack.push(snapshot()); want(doStep(beds.find(b => b.id === id), dr, dc), "first slide");
          let r = 0, c = 0;
          for (let k = 0; k < rows * cols; k++) if (walls[k / cols | 0][k % cols]) { r = k / cols | 0; c = k % cols; }
          useSwipe(); this.frames(1);
          want(aim === "swipe" && buttons.some(b => b.x === gx + c * cell && b.y === gy + r * cell), "no target on the block");
          cancelAim(); want(S.pu.swipe === 2, "cancel spent a Swipe");
          useSwipe(); swipeWall(r, c); swipeWall(r, c);
          want(!walls[r][c] && S.pu.swipe === 1 && openedWalls.length === 1 && usedPowerup && !aim, "Swipe");
          this.frames(80); want(!swipeFx, "the paw never left");
          want(anythingShut(), "nothing to open"); useBell(); useBell();
          want(!anythingShut() && S.pu.bell === 1 && beds.every(b => !isLocked(b)), "Bell " + [i, S.calm, overlay?.kind, !!thinking, stuck, finished, !!assist, !!beforeTurn, S.pu.bell, freed]);
          want(boardForSearch().gate.every(g => g < 0) && boardForSearch().lock.every(k => k < 0), "Hint still sees locks");
          undo(); want(!walls[r][c] && !anythingShut(), "Undo took a helper back");
          want(hintPath(), "no way to finish");
          saveProgress();
          const loaded = loadSave().spot;
          want(loaded && loaded.opened.length === 1 && loaded.freed, "Continue lost a helper");
          for (const bad of [[[r, c + 99]], [["0", 0]], [[...LEVELS[i].map].map((row, y) => [y, row.indexOf(".")]).find(a => a[1] >= 0)]])
            want(cleanSpot({ ...JSON.parse(JSON.stringify(loaded)), opened: bad }) === null, "accepted a bad board");
          go("home"); resumeSpot(); overlay = null;
          want(!walls[r][c] && !anythingShut() && usedPowerup, "Continue brought a block back");
          for (const [bed, y, x] of (() => { const th = routeSearch(undefined, "hint"); let got; while (!got) got = hintStep(th, Infinity); return got.path; })())
            want(doStep(beds.find(b => b.id === bed), y, x), "route after Continue");
          want(overlay?.kind === "win" && !overlay.perfect && !S.spot, "win with helpers");
          startLevel(i, false, false, true); want(walls[r][c] && anythingShut(), "a new try starts fresh");
        }
      } finally { S.calm = calm; overlay = null; }
    },
    goalsAhead() {
      const at = (n, more) => { this.reset(this.emptySave()); for (let i = 0; i < n; i++) S.stars[i] = 3; S.purr = 0; Object.assign(S, more); isDaily = false; return nextGoal(); };
      if (at(19) !== "Next level brings a gift!") return "gift " + at(19);
      if (!at(74).includes("One more level finishes")) return "chapter " + at(74);
      if (at(3, { purr: 85 }) !== t("goal_jar")) return "jar " + at(3, { purr: 85 });
      if (!at(9).includes("3 more stars")) return "cat " + at(9);
      if (at(LEVELS.length)) return "goal after the last level";
      for (let n = 1; n < LEVELS.length; n += 7) { const words = at(n); if (/\{|undefined/.test(words)) return n + words; }
    },
    purrJar() {
      const want = (ok, msg) => { if (!ok) throw Error(msg); };
      S.twists = TWISTS.map((_, i) => i);
      startLevel(24, false, false, true); overlay = null;
      const cats = levelCats;
      want(attemptPurrs() === 0, "starts empty");
      for (let k = 0; k < 40; k++) comboStep(beds[0], 5);
      want(attemptPurrs() === 0, "combos without cats");
      catsLeft = 0; want(attemptPurrs() === 2 * cats, "a level pays at most double");
      for (let n = 0; n < 8; n++) {
        const before = { ...S.pu }; S.purr = n * JAR_SIZE + JAR_SIZE - 1;
        const got = collectPurrs();
        want(got.gifts.join() === JAR_GIFTS[n % 4] && S.pu[got.gifts[0]] === before[got.gifts[0]] + 1, "present " + n);
      }
      S.purr = 0; want(!collectPurrs().gifts.length || 2 * cats >= JAR_SIZE, "early present");
      S.purr = 1234; S.pu.swipe = 3; S.pu.bell = 4;
      const back = readCode(makeCode());
      want(back.purr === 1234 && back.pu.swipe === 3 && back.pu.bell === 4, "backup");
      const data = JSON.parse(new TextDecoder().decode(unb64(findCode(makeCode())))); delete data.pr; data.u.length = 5;
      const body = b64(new TextEncoder().encode(JSON.stringify(data))), old = readCode("BEAN-" + body + "-" + codeSum(body));
      want(old.purr === 0 && old.pu.swipe === 0 && old.pu.bell === 0, "older backup");
      const legacy = freshSave(); delete legacy.purr; delete legacy.pu.swipe; delete legacy.pu.bell;
      const up = unpackSave(legacy, null); want(up.purr === 0 && up.pu.swipe === 0 && up.pu.bell === 0, "older save");
      // A nap run needs beds close together, and Pause ends it.
      startLevel(24, false, false, true); overlay = null;
      napStep(beds[0]); time += 1; napStep(beds[0]); want(napRun === 2 && popups[0].word === "Double nap!", "double nap");
      cancelCombo(); napStep(beds[0]); want(napRun === 1, "pause kept a nap run");
      time += NAP_WINDOW + 1; napStep(beds[0]); want(napRun === 1, "slow naps");
    },
    helperCards() {
      const want = (ok, msg) => { if (!ok) throw Error(msg); };
      for (let i = 0; i < 1000; i++) S.stars[i] = 3;
      S.twists = [0, 1, 2, 3, 4, 5, 6, 7]; S.pu.swipe = S.pu.bell = 0;
      want(!puOpen("swipe") && !shopList("help").some(q => q.id === "bell"), "helpers too early");
      const seen = [];
      for (let i = 899; i < 960; i++) {
        startLevel(i, false, false, true);
        if (overlay?.kind === "twist" && FUN_CARDS.includes(TWISTS[overlay.tw][1])) { seen.push(TWISTS[overlay.tw][1]); this.frames(2); closeTwist(); }
        overlay = null;
      }
      want(seen.join() === "jar,swipe,bell", "cards " + seen);
      want(S.pu.swipe === 2 && S.pu.bell === 2 && shopList("help").some(q => q.id === "bell"), "presents");
    },
    matScratch() {
      const was = S.calm;
      try {
        S.calm = false; go("home"); this.frames(3);
        const b = homeCat.life; b.next = b.dwell = b.blinkAt = 1e9; b.action = b.reaction = null;
        const { cx, cushY, cs } = homeStage(), q = () => beanOffsets(b);
        b.reaction = null; beanReact(b, "mat", 1);
        let touched = 0, air = 0, last = { ...q() };
        for (let i = 0; i < 230; i++) {
          update(1 / 60); render();
          const now = { ...q() };
          if (b.reaction?.zone === "mat") {
            if (now.scratch > .95) { if (!now.liftL || !now.liftR) touched++; if (now.liftL || now.liftR) air++; if (now.liftL && now.liftR) return "both paws left the mat"; }
            if (Math.abs(now.shift - last.shift) > 2.4 || Math.abs(now.scratch - last.scratch) > .2) return "jerky at " + i;
          }
          last = now;
        }
        if (touched < 60 || air < 30) return "no alternating pulls " + touched + "," + air;
        if (q().scratch || b.reaction) return "never finished";
        // Interrupt every part of it. The next pose has to start where this one was.
        for (let k = 4; k < 210; k += 14) {
          b.reaction = null; b.startled = -9; beanReact(b, "mat", 1);
          for (let i = 0; i < k; i++) beanAdvance(b, 1 / 60);
          const before = { ...q() }; beanReact(b, "head", 1); const after = q();
          for (const key of ["shift", "lean", "nod", "scratch", "rakeL", "rakeR", "crouch"])
            if (Math.abs(before[key] - after[key]) > .01) return key + " jumps when interrupted";
          b.reaction = null;
        }
        for (const calm of [false, true]) {
          S.calm = calm; const life = beanLife("room", () => .3);
          for (let i = 0; i < 2400; i++) { beanAdvance(life, 1 / 30); if (life.action?.name === "scratch") return "scratches thin air in My room"; }
        }
      } finally { S.calm = was; homeCat.life = null; }
    },
    nudgesAreOnlyForShow() {
      startLevel(24, false, false, true); overlay = null;
      const before = JSON.stringify(snapshot());
      for (const b of beds) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { jostle(b, x, y, 1); this.frames(2); }
      this.frames(40);
      if (JSON.stringify(snapshot()) !== before) return "a nudge changed the puzzle";
    },
  };
  Object.assign(LIB, softBedChecks);

  /* ----- end SOFTBEDS ----- */

  /* ==================================================================
     THE RUN
  =================================================================== */
  async function runAll() {
    running = true; results = []; done = 0; failed = 0; planned = 0; startedAt = performance.now(); foundNote = "";
    $("run").disabled = true; $("run").textContent = "Testing...";
    say("Starting"); tickUI(true);
    $("summary").className = "card"; $("summary").innerHTML = "";
    $("progress").style.display = "block"; $("results").style.display = "none"; $("stageWrap").style.display = "block";
    realBefore = realSaveSnapshot(); blockedWrites = [];
    try {
      await everything();
    } catch (e) {
      record("safety", "The test itself ran to the end", "stopped early: " + describe(e));
    } finally {
      closeGame();
      record("safety", "The game in the test never wrote to the real save", blockedWrites.length ? "it tried " + plural(blockedWrites.length, "time") + " (each one refused): " + blockedWrites.slice(0, 3).join(", ") : null);
      const changed = changedKeys();
      if (!changed.length) record("safety", "Your real save on this phone is exactly as it was", null);
      else if (!blockedWrites.length) record("safety", "Your real save was not touched by the test (it was saved by another open copy of the game during the run, and left as that game saved it)", null);
      else record("safety", "Your real save on this phone is exactly as it was", "it changed during the run (" + changed.join(", ") + ")");
      await tidyOfflineCopy();
      if (planned && done !== planned) record("safety", "All planned checks ran", `planned ${planned}, ran ${done}`);
      finishedIn = (performance.now() - startedAt) / 1000;
      running = false;
      $("run").disabled = false; $("run").textContent = "Run all tests again";
      $("stageWrap").style.display = "none";
      tickUI(true);
      say("Finished in " + finishedIn.toFixed(1) + " seconds");
      showResults();
    }
  }

  const workerScopes = async () => {
    try { return "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistrations()).map(r => r.scope).sort().join(", ") : ""; } catch (e) { return ""; }
  };
  let scopesBefore = "";
  async function everything() {
    scopesBefore = await workerScopes();
    /* ----- read the game ----- */
    say("Reading the game files");
    const indexText = await getText("index.html");
    const page = new DOMParser().parseFromString(indexText, "text/html");
    const scripts = Array.from(page.querySelectorAll("script")).map(s => ({ src: s.getAttribute("src"), text: s.src ? "" : s.textContent }));
    const srcs = scripts.filter(s => s.src).map(s => s.src);
    if (!srcs.length) throw new Error("index.html has no game scripts");
    const styles = Array.from(page.querySelectorAll("style")).map(s => s.outerHTML).join("");
    const bodyHTML = Array.from(page.body.children).filter(el => el.tagName !== "SCRIPT").map(el => el.outerHTML).join("");
    gameTags = scripts.map(s => s.src
      ? `<script src="${esc(fresh(s.src))}" onerror="parent.__selftestFail('could not load ${esc(s.src)}')"><\/script>`
      : `<script>${s.text}<\/script>`).join("") + "<script>parent.__selftestReady(window)<\/script>";
    frameHTML = `<!doctype html><html><head><meta charset="utf-8"><base href="${esc(ROOT)}">${styles}</head><body>${bodyHTML}` +
      `<script>if (parent.__selftestPrepare(window)) document.write(parent.__selftestTags); else parent.__selftestFail("could not swap the save for a stand-in, so nothing was run");<\/script></body></html>`;
    const sources = {};
    for (const src of srcs) if (!/levels-data\.js$/.test(src)) sources[src] = await getText(src.replace(/^\.?\//, ""));
    const swText = await getText("sw.js").catch(() => "");
    const code = Object.values(sources).join("\n");
    const keyMatch = code.match(/SAVE_KEY\s*=\s*"([^".]+)/);
    if (keyMatch) saveKeyPrefix = keyMatch[1];
    let solutions = JSON.parse(await getText("tools/solutions.json"));
    if (selfTest.hooks.solutions) solutions = selfTest.hooks.solutions(solutions) || solutions;

    /* ----- what the code says exists ----- */
    const found = (re, text) => Array.from(new Set(Array.from((text || code).matchAll(re), m => m[1])));
    const screens = found(/\bscreen\s*===\s*"(\w+)"/g).concat(found(/\bgo\("(\w+)"\)/g)).filter((v, i, a) => a.indexOf(v) === i);
    const kinds = found(/\b(?:o|overlay)\.kind\s*===\s*"(\w+)"/g).concat(found(/\boverlay\s*=\s*\{\s*kind:\s*"(\w+)"/g)).filter((v, i, a) => a.indexOf(v) === i);
    const soundManifest = await getText("sounds/manifest.json");
    const soundFiles = found(/["'`]((?:\.\/)?sounds\/[^"'`\s]+\.(?:wav|m4a|mp3|ogg|aac|caf))["'`]/g, code + "\n" + swText + "\n" + soundManifest).map(f => f.replace(/^\.\//, ""));

    /* ----- load the game once for the levels ----- */
    say("Loading the game");
    let g = await openGame(375, 812, "levels");
    setSize(g, 375, 812, SIZES[0][3], "Replaying levels");
    const LEVELS = JSON.parse(JSON.stringify(g.win.LEVELS || []));
    const N = LEVELS.length, CH = g.ev("CHAPTER_SIZE") || 25;
    const CAST = g.ev("CAST.join('')");
    const floorTiles = g.ev('".#cy" + ARROWS + RUGS');

    /* ----- plan, so the progress bar knows how far it is ----- */
    const picks = pickLevels(LEVELS, CAST, g);
    const screenTests = planScreens(screens, kinds);
    const combos = SIZES.length * 2 * 2;
    const playNames = Object.keys(playChecks).concat(Object.keys(softBedChecks)), saveNames = Object.keys(saveFixChecks);
    const screenCount = combos * (screenTests.length + screenTests.newKinds.length + picks.length + 1)
      + 4 * SIZES.filter(([w]) => [320, 375, 430].includes(w)).length;
    planned = N + LEVELS.filter(l => l.hint).length + 13 /* data */ + 21 /* codes */ + saveNames.length
      + screenCount + 3 /* shop and notices */ + playNames.length + soundFiles.length + 2 /* playback */ + 6 /* safety */;
    foundNote = "Found in the code: screens " + screens.join(", ") + ". Cards " + kinds.join(", ") + ". " +
      "Levels drawn in every state: " + picks.map(p => (p.i + 1) + " (" + p.why + ")").join(", ") + ".";
    tickUI(true);

    /* ----- level data ----- */
    say("Checking the level data");
    dataChecks(LEVELS, solutions, CH, CAST, floorTiles, g);
    await breathe();

    /* ----- teaching levels ----- */
    for (let i = 0; i < N; i++) {
      const l = LEVELS[i];
      if (!l.hint) continue;
      const words = g.lib.hintWords(l.hint);
      let why = !words ? `its hint "${l.hint}" has no words in the game` : !(l.guide && l.guide.length) ? "it has a hint but no finger guide" : null;
      if (!why) why = attempt(g, () => g.lib.guide(i));
      record("guides", `Level ${i + 1}: hint "${l.hint}" with words and a finger guide that plays`, why);
    }

    /* ----- feedback during play ----- */
    record("sounds", "Puzzle, rewards, hints and Home reminder", attempt(g, () => g.lib.quietPlay()));
    record("sounds", "Recorded music gain for each track", attempt(g, () => g.lib.musicBalance()));

    /* ----- every level, replayed ----- */
    g.lib.reset(g.lib.emptySave(), false);
    for (let i = 0; i < N; i++) {
      if (i % 10 === 0) { say(`Replaying levels: ${i} of ${N}`); await breathe(); }
      const steps = solutions[i];
      let why;
      if (!Array.isArray(steps)) why = "no stored solution";
      else why = attempt(g, () => g.lib.replay(i, steps, true));
      record("levels", `Level ${i + 1}`, why);
    }
    say(`Replayed ${N} levels`);

    /* ----- backup codes ----- */
    say("Checking backup codes");
    g = await openGame(390, 844, "codes");
    setSize(g, 390, 844, SIZES[1][3], "Backup codes");
    record("codes", "Free Frieda, picker, backup, merge and Every cat", attempt(g, () => g.lib.friedaCheck()));
    record("codes", "An old save, Continue, undo, and one daily reward", attempt(g, () => g.lib.spotCheck()));
    record("codes", "A spot keeps spent powerups and 60 undos, and clears on a fresh start", attempt(g, () => g.lib.spotPowerups()));
    record("codes", "Level 1453, safe Paw, interruption, Continue and Undo", attempt(g, () => g.lib.pawCheck(solutions[1452])));
    record("codes", "Level 69, star budget, failed and stale routes", attempt(g, () => g.lib.hintSafety()));
    record("codes", "Peek gift, five seconds, backup and Continue", attempt(g, () => g.lib.blanketCheck()));
    record("codes", "Level 501, clock and last safe square", attempt(g, () => g.lib.trapCheck()));
    record("codes", "Legacy saves upgrade and explicit restore advances the revision", attempt(g, () => g.lib.legacyRevision()));
    record("codes", "An idle instance cannot undo a win", attempt(g, () => g.lib.staleSave(solutions[0])));
    record("codes", "Storage events defer adoption until Home and retain the local puzzle", attempt(g, () => g.lib.storageAdoption()));
    record("codes", "Recover a damaged save without losing the raw text", attempt(g, () => g.lib.recoveryCheck()));
    record("codes", "New replay stars and drag direction", attempt(g, () => g.lib.replayCheck(solutions[2])));
    record("codes", "The first chapter picture survives a replay and a backup, the spot stays local", attempt(g, () => g.lib.memoryCheck(solutions[CH - 1])));
    await codeChecks(g);
    // SAVEFIX2
    for (const name of saveNames) {
      let why;
      try {
        g.store.clear();
        g.lib.reset(g.lib.emptySave(), false);
        why = await g.lib[name](solutions[0]);
      } catch (e) { why = describe(e); }
      finally {
        Object.defineProperty(g.win.navigator, "locks", { configurable: true, value: undefined });
        g.store.clear();
        g.ev("savePending = false");
      }
      record("codes", name, why);
    }
    // end SAVEFIX2
    record("screens", "Shop previews, purchases, collections and backups", attempt(g, () => g.lib.shopFlows()));
    record("screens", "Navigation memory and ready chests", attempt(g, () => g.lib.shopNavigation()));
    record("screens", "Toast queue and persistent save errors", attempt(g, () => g.lib.toastQueue()));

    // Start PLAYFIX in a fresh frame. The track-ID checks cache Audio players
    // whose handlers would otherwise bypass the fallback test's mock player.
    g = await openGame(375, 667, "play");
    setSize(g, 375, 667, { t: 0, b: 0 }, "Play and UI");
    for (const name of playNames) {
      g.lib.reset(g.lib.emptySave(), false);
      record("screens", name, attempt(g, () => g.lib[name](solutions)));
    }
    // Boot a fresh copy with a real Continue board but no levels script.
    g.lib.reset(g.lib.emptySave());
    g.ev("startLevel(10); saveOnHide(); adoptNewSave()"); // SAVEFIX2
    const key = g.ev("SAVE_KEY"), raw = g.store.getItem(key), partial = memoryStorage();
    partial.setItem(key, raw);
    let writes = 0;
    partial.setItem = () => { writes++; };
    g = await openGame(375, 812, "missing", partial);
    record("safety", "Missing levels offer Retry without writing or dropping Continue", attempt(g, () =>
      g.lib.missingLevels() || (writes || !JSON.parse(raw).spot || partial.getItem(key) !== raw ? "changed the save" : null)));

    /* ----- every screen and card ----- */
    for (const saveName of ["empty save", "full save"]) {
      g = await openGame(SIZES[0][0], SIZES[0][1], "screens");
      const json = saveName === "empty save" ? g.lib.emptySave() : g.lib.fullSave();
      for (const [w, h, sizeName, safe] of SIZES) {
        for (const calm of [false, true]) {
          const where = `${w}x${h}, ${saveName}, Calm motion ${calm ? "on" : "off"}`;
          g.ev("window.__kindsDrawn = new Set()");
          setSize(g, w, h, safe, `${w} x ${h} (${sizeName}), ${saveName}, Calm ${calm ? "on" : "off"}`);
          say("Drawing screens and cards: " + where);
          for (const st of screenTests) {
            const why = attempt(g, () => { g.lib.reset(json, calm); return st.run(g); });
            record("screens", `${st.name} [${where}]`, why);
          }
          await breathe();
          for (const p of picks) {
            const why = attempt(g, () => { g.lib.reset(json, calm); g.lib.gameStates(p.i, solutions[p.i] || []); });
            record("screens", `Level ${p.i + 1} (${p.why}) in every state [${where}]`, why);
            if (p.i % 4 === 0) await breathe();
          }
          {
            const why = attempt(g, () => {
              g.lib.reset(json, calm);
              // Empty profiles meet Daily only after their first normal win.
              if (g.ev("dailyIndex()") < 0) {
                const why = g.lib.replay(0, solutions[0], false);
                if (why) return why;
              }
              const di = g.ev("dailyIndex()");
              g.lib.daily(solutions[di]);
            });
            record("screens", `Daily nap, played to the win card [${where}]`, why);
          }
          if ([320, 375, 430].includes(w)) {
            const missing = kinds.filter(k => !g.ev("window.__kindsDrawn").has(k));
            record("screens", "All card kinds rendered [" + where + "]", missing.length ? missing.join(", ") : null);
          }
          // Cards found in the code that this page has no setup for: fine if the game opened them
          // itself during the tests above; otherwise try a bare one.
          for (const k of screenTests.newKinds) {
            const drawn = g.ev(`window.__kindsDrawn.has(${JSON.stringify(k)})`);
            const why = drawn ? null : attempt(g, () => { g.lib.reset(json, calm); g.lib.anyCard(k); });
            record("screens", `Card "${k}" (new, ${drawn ? "drawn when the game opened it itself" : "basic check only"}) [${where}]`,
              why ? "this page has no setup for this new card yet, and the game did not open it during the tests: " + why : null);
          }
          await breathe();
        }
      }
    }

    /* ----- sounds ----- */
    say("Checking sound files");
    for (const f of soundFiles) {
      let why = null;
      try {
        let res = await fetch(fresh(ROOT + f), { method: "HEAD", cache: "no-store" });
        if (res.status === 405 || res.status === 501) res = await fetch(fresh(ROOT + f), { cache: "no-store" });
        if (res.status !== 200) why = "status " + res.status;
      } catch (e) { why = "could not be fetched: " + describe(e); }
      record("sounds", f, why);
    }

    /* ----- hidden and safe ----- */
    const linkRe = /["'(=]\s*(?:\.\/|\/)?tests(?:\/|["')]|\/index\.html)/;
    record("safety", "The game does not link to this page", linkRe.test(indexText + code) ? "a link to tests/ was found in index.html or js/" : null);
    const filesList = (swText.match(/FILES\s*=\s*\[([\s\S]*?)\]/) || [, ""])[1];
    record("safety", "This page is not in the offline list (sw.js)", !swText ? "could not read sw.js" : /tests\//.test(filesList) ? "sw.js lists a tests/ file" : null);
    const scopesNow = await workerScopes();
    record("safety", "The test did not register the game's service worker", scopesNow === scopesBefore ? null : "service workers before: [" + scopesBefore + "], after: [" + scopesNow + "]");
  }

  // The levels worth drawing in every state: plain, each new twist, each kind of tile, golden, the biggest boards.
  function pickLevels(LEVELS, CAST, g) {
    const picks = [], add = (i, why) => {
      if (!(i >= 0 && i < LEVELS.length)) return;
      const had = picks.find(p => p.i === i);
      if (!had) picks.push({ i, why }); else if (!had.why.split(", ").includes(why)) had.why += ", " + why;
    };
    const firstWhere = test => LEVELS.findIndex(test);
    add(firstWhere(l => !l.hint && !l.blankets && !l.gates && l.beds.every(b => !b.axis && b.lock === undefined) && /^[.#]*$/.test(l.map.join("").replace(new RegExp("[" + CAST + "]", "g"), ""))), "plain");
    for (const picture of ["heart", "moon"]) add(firstWhere(l => l.picture === picture), picture + " picture");
    add(firstWhere(l => /[A-Z]/.test(l.map.join("")) && l.map.join("").includes("y")), "rugs with yarn");
    const tiles = new Set(LEVELS.flatMap(l => l.map.join("").split("")));
    for (const ch of tiles) if (ch !== "." && ch !== "#" && !CAST.includes(ch)) add(firstWhere(l => l.map.join("").includes(ch)), `tile "${ch}"`);
    const axes = new Set(LEVELS.flatMap(l => l.beds.map(b => b.axis).filter(Boolean)));
    for (const ax of axes) add(firstWhere(l => l.beds.some(b => b.axis === ax)), `rails "${ax}"`);
    add(firstWhere(l => l.beds.some(b => b.under?.axis)), "lower rail");
    add(firstWhere(l => l.beds.some(b => b.lock >= l.beds.length)), "lower key");
    add(firstWhere(l => l.beds.some(b => b.lock !== undefined)), "lock and key");
    add(firstWhere(l => l.blankets && l.blankets.length), "blanket");
    add(firstWhere(l => l.gates && l.gates.length), "gate");
    const hints = new Set(LEVELS.map(l => l.hint).filter(Boolean));
    for (const h of hints) add(firstWhere(l => l.hint === h), `hint ${h}`);
    for (let i = 0; i < LEVELS.length; i++) if (g.ev(`isGolden(${i})`)) add(i, "golden finale");
    const most = key => LEVELS.reduce((best, l, i) => (key(l) > key(LEVELS[best]) ? i : best), 0);
    add(most(l => l.rows * l.cols), "biggest board");
    add(most(l => l.cols), "widest board");
    add(most(l => l.rows), "tallest board");
    add(most(l => l.beds.length), "most beds");
    add(LEVELS.length - 1, "last level");
    return picks;
  }

  // Every screen and card, each with its own way of being opened. A screen or card found in the
  // code that is not on this list still gets a basic check, and is marked "new".
  function planScreens(screens, kinds) {
    const list = [], has = new Set();
    const add = (key, name, run) => { has.add(key); list.push({ name, run }); };
    add("home", "Home, every chapter page", g => g.lib.home());
    for (const tab of ["cats", "hats", "neck"]) add("mycat", `My cat, ${tab} tab`, g => g.lib.mycat(tab));
    add("backup", "Name and saving", g => g.lib.backup(false));
    add("backup", "Name and saving, with the code boxes", g => g.lib.backup(true));
    for (const [v, name] of [[0, "Bedroom"], [1, "Kitchen"], [2, "Garden"]]) {
      add("room", `My room, ${name}, gift waiting`, g => g.lib.room(v, true));
      add("room", `My room, ${name}, gift opened`, g => g.lib.room(v, false));
    }
    add("chapters", "Chapters list, scrolled top to bottom", g => g.lib.chapters());
    for (const tab of ["pics", "notes", "stickers", "stats"]) add("album", `Album, ${tab} tab, first and last page`, g => g.lib.album(tab));
    add("shop", "Shop", g => g.lib.shop());
    has.add("game");                                            // the game screen has its own tests (levels in every state)
    for (const s of screens) if (!has.has(s)) add(s, `Screen "${s}" (new: basic check only)`, g => g.lib.anyScreen(s));

    const cards = new Set(["win", "lose", "pause", "restart", "replace", "stuck"]);          // drawn in the level tests
    const card = (key, name, run) => { cards.add(key); list.push({ name, run }); };
    card("route", "Paw preview, restart, saved game warning and Go back", g => g.lib.gameChoices());
    card("twist", "Matching rugs card, search and undo", g => g.lib.rugLesson());
    card("settings", "Settings card", g => g.lib.settings());
    card("choose", "Music list card", g => g.lib.choose("music"));
    card("choose", "Meow list card", g => g.lib.choose("meow"));
    card("buy", "Buy card for every powerup, hat, neck thing and a room thing", g => g.lib.buy());
    card("note", "Love note cards", g => g.lib.note());
    card("loadsave", "Load a save card", g => g.lib.loadsave());
    card("win", "Opening, Calm, skips and scroll timing", g => g.lib.motionChecks(LAST_LEVEL_GUESS.first, LAST_LEVEL_GUESS.crowded));
    card("gift", "Gift, chest, note, calendar and result transitions", g => g.lib.rewardFrames());
    card("buy", "Coin and item flights, wear and place", g => g.lib.purchaseFrames());
    card("chest", "Treasure chest cards", g => g.lib.chest());
    card("gift", "Daily gift cards", g => g.lib.gift());
    card("calendar", "Gift week card, every day", g => g.lib.calendar());
    card("roompick", "Room picker for every spot", g => g.lib.roompick());
    card("win", "Win card in every mood", g => g.lib.winCards(LAST_LEVEL_GUESS.i, LAST_LEVEL_GUESS.steps));
    list.newKinds = kinds.filter(k => !cards.has(k));          // checked after the level tests (see everything)
    return list;
  }
  // The win-card test plays level 25 (a chapter end), set before planning.
  const LAST_LEVEL_GUESS = { i: 24, steps: [] };

  function dataChecks(LEVELS, solutions, CH, CAST, floorTiles, g) {
    const N = LEVELS.length;
    LAST_LEVEL_GUESS.first = solutions[0];
    LAST_LEVEL_GUESS.crowded = solutions[14];
    LAST_LEVEL_GUESS.i = Math.min(N - 1, CH - 1); LAST_LEVEL_GUESS.steps = solutions[LAST_LEVEL_GUESS.i] || [];
    const list = (bad, what) => (bad.length ? plural(bad.length, what) + ": " + bad.slice(0, 5).join("; ") + (bad.length > 5 ? "; ..." : "") : null);
    record("data", `There are ${N} levels and ${solutions.length} stored solutions`, N === solutions.length ? null : "the counts are different");
    record("data", `The level count (${N}) is a whole number of chapters of ${CH}`, N > 0 && N % CH === 0 ? null : `${N % CH} levels left over`);

    const shape = [], need = [], counts = [], tiles = [], starts = [], links = [], timing = [], best = [];
    LEVELS.forEach((l, i) => {
      const n = i + 1;
      if (!Array.isArray(l.map) || l.map.length !== l.rows || l.map.some(row => row.length !== l.cols)) { shape.push(`level ${n}`); return; }
      const cells = l.map.join("");
      for (const ch of new Set(cells)) if (floorTiles && !floorTiles.includes(ch) && !CAST.includes(ch)) tiles.push(`level ${n} has "${ch}"`);
      const cats = {}, wants = {};
      for (const ch of cells) if (CAST.includes(ch)) cats[ch] = (cats[ch] || 0) + 1;
      const taken = new Set();
      const layers = l.beds.concat(l.beds.filter(b => b.under).map(b => ({ ...b.under, need: b.cells.length, cells: b.cells, top: b })));
      if (layers.length > 7 || layers.length !== new Set(layers.map(b => b.color)).size ||
          (layers.length > l.beds.length && /[c^v<>A-Z]/.test(cells))) links.push(`level ${n} invalid bunk or colors`);
      layers.forEach((b, bi) => {
        if (!Array.isArray(b.cells) || b.need !== b.cells.length) need.push(`level ${n} bed ${bi} needs ${b.need} with ${b.cells ? b.cells.length : 0} cells`);
        wants[b.color] = (wants[b.color] || 0) + b.need;
        if (b.under !== undefined && (!b.under || Object.keys(b.under).some(k => !["color", "axis"].includes(k))))
          links.push(`level ${n} invalid lower bed`);
        if (b.axis !== undefined && !["h", "v"].includes(b.axis)) links.push(`level ${n} invalid rail`);
        if (b.top) return;
        for (const [dr, dc] of b.cells || []) {
          const r = b.r + dr, c = b.c + dc, ch = l.map[r] && l.map[r][c];
          if (ch === undefined) starts.push(`level ${n} bed ${bi} starts off the board`);
          else if (ch === "#" || CAST.includes(ch) || /[A-Z]/.test(ch)) starts.push(`level ${n} bed ${bi} starts on "${ch}"`);
          else if (taken.has(r * 99 + c)) starts.push(`level ${n} bed ${bi} starts on top of another bed`);
          taken.add(r * 99 + c);
        }
        if (b.lock !== undefined && (!Number.isInteger(b.lock) || !layers[b.lock] || b.lock === bi || layers[b.lock].top === b)) links.push(`level ${n} bed ${bi} has an invalid key`);
      });
      for (const k of new Set(Object.keys(cats).concat(Object.keys(wants)))) if ((cats[k] || 0) !== (wants[k] || 0)) counts.push(`level ${n}: ${cats[k] || 0} "${k}" cats, beds for ${wants[k] || 0}`);
      for (const [r, c, color] of l.gates || []) {
        const owner = layers.find(b => b.color === l.map[r]?.[c]);
        if (!owner || owner.color === color || owner.under?.color === color || !layers.some(b => b.color === color))
          links.push(`level ${n} gate at ${r},${c}`);
      }
      for (const [r, c] of l.blankets || []) if (!CAST.includes((l.map[r] || "")[c])) links.push(`level ${n} blanket at ${r},${c} has no cat under it`);
      if (!(l.time > 0) || !(l.best > 0)) timing.push(`level ${n}`);
      if (Array.isArray(solutions[i]) && l.best > 0 && solutions[i].length < l.best) best.push(`level ${n}: solved in ${solutions[i].length}, best says ${l.best}`);
    });
    record("data", "Every board is the size it says", list(shape, "level"));
    record("data", "Every tile is one the game knows" + (floorTiles ? ` (floor "${floorTiles}", cats "${CAST}")` : ""), floorTiles ? list(tiles, "problem") : "could not find the floor tiles in js/play.js");
    record("data", "Every bed needs as many cats as it has cells", list(need, "bed"));
    record("data", "Every cat has a bed place of its color, no more and no fewer", list(counts, "problem"));
    record("data", "Beds start on open floor, inside the board, apart", list(starts, "problem"));
    record("data", "Locks, gates and blankets point at real beds and cats", list(links, "problem"));
    record("data", "Every level has a time and a best", list(timing, "level"));
    record("data", "No stored solution is shorter than the level's best", list(best, "level"));

    // Each twist is taught where it first appears: the first level of that chapter has a hint and a finger guide.
    const twists = [];
    const tileSet = new Set(LEVELS.flatMap(l => l.map.join("").split("")));
    for (const ch of tileSet) if (ch !== "." && ch !== "#" && !CAST.includes(ch)) twists.push([`tile "${ch}"`, l => l.map.join("").includes(ch)]);
    twists.push(["bunk beds", l => l.beds.some(b => b.under)], ["rails", l => l.beds.some(b => b.axis || b.under?.axis)], ["lock and key", l => l.beds.some(b => b.lock !== undefined)],
      ["blankets", l => !!(l.blankets && l.blankets.length)], ["gates", l => !!(l.gates && l.gates.length)]);
    const untaught = [], where = [];
    for (const [name, test] of twists) {
      const first = LEVELS.findIndex(test);
      if (first < 0) continue;
      const start = Math.floor(first / CH) * CH, l = LEVELS[start];
      where.push(`${name}: chapter ${start / CH + 1}`);
      if (!l.hint || !(l.guide && l.guide.length) || !g.lib.hintWords(l.hint)) untaught.push(`${name} first shows up in level ${first + 1}, but level ${start + 1} has no ${!l.hint ? "hint" : !g.lib.hintWords(l.hint) ? "hint words" : "finger guide"}`);
    }
    record("data", "Each new twist starts its chapter with a hint and a finger guide (" + where.join(", ") + ")", list(untaught, "problem"));
    const keys = Array.from(new Set(LEVELS.map(l => l.hint).filter(Boolean)));
    const noWords = keys.filter(k => !g.lib.hintWords(k));
    record("data", `Every hint in the data has words in the game (${keys.join(", ")})`, noWords.length ? "no words for " + noWords.join(", ") : null);
    const odd = solutions.map((s, i) => (Array.isArray(s) && s.every(m => Array.isArray(m) && m.length === 3 && Math.abs(m[1]) + Math.abs(m[2]) === 1) ? null : `solution ${i + 1}`)).filter(Boolean);
    record("data", "Every stored solution is a list of single slides [bed, row step, column step]", list(odd, "problem"));
  }

  async function codeChecks(g) {
    // A full save's code reads back and makes the same code again.
    g.lib.reset(g.lib.fullSave(), false);
    let why = null, rt = null;
    why = attempt(g, () => { rt = g.lib.roundTrip(); return rt.err; });
    if (!why && rt.code !== rt.again) why = "the code read back made a different code";
    if (!why && (rt.stars !== rt.want || rt.coins !== rt.wantCoins)) why = `read back ${rt.stars} levels and ${rt.coins} coins, expected ${rt.want} and ${rt.wantCoins}`;
    record("codes", "A new code from a full save reads back and makes the same code again", why);
    const code = rt && rt.code;

    // An empty save's code too.
    g.lib.reset(g.lib.emptySave(), false);
    let rt2 = null;
    why = attempt(g, () => { rt2 = g.lib.roundTrip(); return rt2.err; });
    if (!why && rt2.code !== rt2.again) why = "the code read back made a different code";
    record("codes", "A code from an empty save reads back the same", why);

    // A damaged code is turned away.
    if (code) {
      const at = Math.floor(code.length / 2), swap = code[at] === "A" ? "B" : "A";
      const damaged = [["one letter changed", code.slice(0, at) + swap + code.slice(at + 1)], ["cut short", code.slice(0, -7)], ["made up", "BEAN-SGVsbG8-1234"]];
      const wrong = damaged.filter(([, c]) => g.lib.read(c) !== null).map(([n]) => n);
      record("codes", "A damaged code is turned away (one letter changed, cut short, made up)", wrong.length ? "accepted a code that was " + wrong.join(", ") : null);
      const pasted = "my code:\n " + code.slice(0, 30) + "\n" + code.slice(30) + "  thanks!";
      record("codes", "A code pasted with line breaks and words around it still reads", g.lib.read(pasted) ? null : "it was turned away");
    } else {
      record("codes", "A damaged code is turned away", "no code to damage");
      record("codes", "A code pasted with line breaks and words around it still reads", "no code to paste");
    }

    // An old-format code (from before the room, chests and the rest) still restores. Built here
    // by hand, the way the first version of the game made them, so it does not lean on today's code.
    const b64 = bytes => btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const sum = body => { let s = 0; for (const ch of body) s = (s * 31 + ch.charCodeAt(0)) % 65536; return s.toString(16).padStart(4, "0"); };
    const stars = new Uint8Array(8);                           // levels 1 to 30: 3, 2, 1, 3, 2, 1 ...
    for (let i = 0; i < 30; i++) stars[i >> 2] |= (3 - (i % 3)) << ((i & 3) * 2);
    const old = { v: 1, p: "Liza", s: b64(stars), c: 777, u: [4, 3, 2], h: "o", n: { o: "Kahel" }, t: "bow", o: ["bow", "cap"], th: 2,
      d: ["2026-01-02", 5], x: [0, 0, 3, 1, 1, 0, 1] };
    const body = b64(new TextEncoder().encode(JSON.stringify(old)));
    const oldCode = "BEAN-" + body + "-" + sum(body);
    let after = null;
    why = attempt(g, () => { const r = g.lib.restore(oldCode); if (!r) return "the game turned the old code away"; after = JSON.parse(r); });
    if (!why) {
      const s = after.S, wrong = [];
      if (Object.keys(s.stars).length !== 30 || s.stars[0] !== 3 || s.stars[1] !== 2 || s.stars[2] !== 1) wrong.push("stars");
      if (s.coins !== 777) wrong.push("coins");
      if (s.pu.hint !== 4 || s.pu.snooze !== 3 || s.pu.treat !== 2 || s.pu.peek !== 0 || s.peekGift) wrong.push("powerups");
      if (s.hero !== "o" || (s.names || {}).o !== "Kahel") wrong.push("cat and name");
      // In the Christmas season the restored player may already have been given the Santa hat.
      if (s.hat !== "bow" || String(s.hats.filter(h => h !== "santa")) !== "bow,cap") wrong.push("hats");
      if (JSON.stringify(s.wear) !== "{}") wrong.push("other cats should wear nothing");
      if (s.favorites.length || s.shop.filter !== "hat") wrong.push("Shop defaults");
      if (s.spot || Object.keys(s.mem).length) wrong.push("unexpected spot or chapter memory");
      if (s.player !== "Liza") wrong.push("player name");
      if (s.daily.last !== "2026-01-02" || s.daily.streak !== 5) wrong.push("daily streak");
      if (s.track !== 3 || s.meow !== 1 || !s.timer || s.shapes || !s.calm || s.quietMusic !== false) wrong.push("settings");
      if (s.legacyChapterStickers !== 1) wrong.push("chapter sticker");
      if (after.screen !== "home") wrong.push("did not go back to the home screen");
      if (wrong.length) why = "restored, but these came back wrong: " + wrong.join(", ");
    }
    record("codes", "An old-format code (v, p, s, c, u, h, n, t, o, th, d, x only) restores", why);

    why = attempt(g, () => {
      const mixed = { 0: ["k", "abcdefghijklmnop", "unknown", "scarf"], 1: ["?", "Cat", "", ""],
        2: null, 3: ["g", {}, "", ""], 4: "bad", 999: ["k", "Bean", "", ""] };
      for (const mem of [null, 7, "bad", [], mixed]) {
        const bd = b64(new TextEncoder().encode(JSON.stringify({ ...old, mem })));
        const got = JSON.parse(g.lib.read("BEAN-" + bd + "-" + sum(bd)));
        const want = mem === mixed ? { 0: ["k", "abcdefghijkl", "", "scarf"] } : {};
        if (!got || got.coins !== old.c || JSON.stringify(got.mem) !== JSON.stringify(want)) return "bad picture data spoiled the backup";
      }
    });
    record("codes", "Junk chapter pictures are ignored and names are capped", why);

    // A later code kept Hammers in the fourth slot. Her other powerups stay as they were.
    why = attempt(g, () => {
      const c = Object.assign({}, old, { u: [4, 3, 2, 2], hg: 1 });
      const bd = b64(new TextEncoder().encode(JSON.stringify(c)));
      const restored = JSON.parse(g.lib.restore("BEAN-" + bd + "-" + sum(bd)));
      if (!restored) return "the game turned the code away";
      const s = restored.S;
      if (s.coins !== old.c + 80 || s.pu.hammer !== 0 || !s.hammerGot) return "two Hammers did not become 80 coins";
      if (s.pu.hint !== 4 || s.pu.snooze !== 3 || s.pu.treat !== 2) return "another powerup changed";
      if (!restored.message.includes("80 coins")) return "the refund message was missing";
      if (g.ev("puOpen('hammer')")) return "the old code brought back the Hammer";
      const again = g.ev("loadSave()");
      if (again.coins !== s.coins || again.pu.hammer !== 0) return "the refund did not stick";
    });
    record("codes", "Two Hammers in an old code become 80 coins just once", why);

    // Each cat keeps her own outfit: Bean in the beanie, Meowsy in a bow, through a backup code.
    let own = null;
    why = attempt(g, () => {
      const c = Object.assign({}, old, { h: "k", t: "bow", o: ["bow", "cap"], w: { g: ["cap", ""], zz: ["bow", ""], o: ["crown", ""] } });
      const bd = b64(new TextEncoder().encode(JSON.stringify(c)));
      const r = g.lib.restore("BEAN-" + bd + "-" + sum(bd));
      if (!r) return "the game turned the code away";
      own = JSON.parse(r).S;
    });
    if (!why) {
      if (own.hat !== "bow") why = "her own cat lost her outfit";
      else if (JSON.stringify(own.wear) !== JSON.stringify({ g: ["cap", ""] })) why = "the other cats' outfits came back as " + JSON.stringify(own.wear);
    }
    record("codes", "Each cat keeps her own outfit in a backup code", why);
  }

  // When this page is opened on the live site in a browser that has the game installed, the game's
  // service worker keeps a copy of every file it sees, this page's too. Take those out again.
  async function tidyOfflineCopy() {
    try {
      if (!("caches" in window)) return;
      for (const key of await caches.keys()) {
        if (!/^drop-the-bean/.test(key)) continue;
        const cache = await caches.open(key);
        for (const req of await cache.keys()) {
          const u = new URL(req.url);
          if (u.origin === location.origin && (/\/tests\//.test(u.pathname) || /\/tools\//.test(u.pathname) || u.searchParams.has("selftest"))) await cache.delete(req);
        }
      }
    } catch (e) { /* nothing kept, or no access: fine */ }
  }

  /* ---------- showing the results ---------- */
  function showResults() {
    const fails = results.filter(r => !r.ok), total = results.length;
    const sum = $("summary");
    if (!fails.length) {
      sum.className = "card pass";
      sum.innerHTML = `All ${total.toLocaleString("en-US")} checks passed <span style="font-weight:600;font-size:14px">(${finishedIn.toFixed(0)} seconds)</span>`;
    } else {
      sum.className = "card fail";
      sum.innerHTML = `${plural(fails.length, "check")} failed, ${(total - fails.length).toLocaleString("en-US")} passed` +
        "<ul>" + fails.slice(0, 6).map(f => `<li>${esc(f.name)}: ${esc(f.reason)}</li>`).join("") + (fails.length > 6 ? `<li>and ${fails.length - 6} more below</li>` : "") + "</ul>";
    }
    const box = $("groups");
    box.innerHTML = "";
    for (const [id, title] of GROUPS) {
      const rows = results.filter(r => r.group === id);
      if (!rows.length) continue;
      const bad = rows.filter(r => !r.ok);
      const d = document.createElement("details");
      if (bad.length) d.open = true;
      d.innerHTML = `<summary>${esc(title)}: <span class="${bad.length ? "bad" : "ok"}">${bad.length ? bad.length + " failed, " : ""}${(rows.length - bad.length).toLocaleString("en-US")} passed</span></summary>`;
      const ul = document.createElement("ul");
      ul.className = "list";
      ul.innerHTML = bad.map(r => `<li class="f">${esc(r.name)}: ${esc(r.reason)}</li>`).join("");
      d.appendChild(ul);
      // the passed ones are only listed when opened (there can be thousands)
      d.addEventListener("toggle", () => {
        if (!d.open || d.dataset.filled) return;
        d.dataset.filled = "1";
        ul.insertAdjacentHTML("beforeend", rows.filter(r => r.ok).map(r => `<li class="p">${esc(r.name)}</li>`).join(""));
      });
      box.appendChild(d);
    }
    $("found").textContent = foundNote;
    $("results").style.display = "block";
  }

  function reportText() {
    const fails = results.filter(r => !r.ok), lines = [];
    lines.push("Drop the Bean self-test", new Date().toString(), location.href, navigator.userAgent, "");
    lines.push(fails.length ? `${fails.length} of ${results.length} checks FAILED` : `All ${results.length} checks passed`);
    lines.push(`Took ${finishedIn.toFixed(1)} seconds`, "");
    for (const [id, title] of GROUPS) {
      const rows = results.filter(r => r.group === id);
      if (rows.length) lines.push(`${title}: ${rows.filter(r => r.ok).length} passed, ${rows.filter(r => !r.ok).length} failed`);
    }
    if (fails.length) {
      lines.push("", "Failures:");
      for (const f of fails) lines.push(`- ${f.name}: ${f.reason}`);
    }
    if (foundNote) lines.push("", foundNote);
    return lines.join("\n");
  }
  async function copyReport() {
    const text = reportText(), btn = $("copy");
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
      ta.remove();
    }
    btn.textContent = ok ? "Copied" : "Could not copy";
    setTimeout(() => { btn.textContent = "Copy report"; }, 2000);
  }

  $("run").addEventListener("click", () => { if (!running) runAll(); });
  $("copy").addEventListener("click", copyReport);
  // A wrong address like ".../tests" (no slash) would point "../" at the wrong folder.
  if (!/\/$|\.html$/.test(location.pathname)) location.replace(location.pathname + "/" + location.search);
  else {
    tidyOfflineCopy();
    if (/[?&]run\b/.test(location.search)) runAll();          // ".../tests/?run" starts at once
  }
  selfTest.run = () => (running ? null : runAll());
  selfTest.report = reportText;
  selfTest.results = () => results;
})();
