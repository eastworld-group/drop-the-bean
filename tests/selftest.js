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
    let tabs = [], tookOver = 0, grace = false, elapsed = 0;
    const worker = { addEventListener: (kind, fn) => { events[kind] = fn; },
      clients: { matchAll: async () => tabs }, skipWaiting: async () => { tookOver++; } };
    const cacheName = Function("self", "caches", "fetch", "Request", "setTimeout", "clearTimeout", "performance", source + "\nreturn CACHE;")(
      worker, caches, async req => { calls++; return network(url(req)); }, SiteRequest,
      (fn, ms, result) => { assert.equal(ms, grace ? 2000 : 3000); expire = () => { elapsed += ms; fn(result); }; }, () => {}, { now: () => elapsed });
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
    // A silent client can still own an unsaved win, even while frozen.
    // Finish installation promptly and let the browser wait for close.
    grace = true;
    const tick = async () => {
      while (!expire) await new Promise(resolve => setImmediate(resolve));
      const run = expire; expire = null; run();
      await new Promise(resolve => setImmediate(resolve));
    };
    tabs = [{ id: "legacy", visibilityState: "hidden" }]; expire = null;
    const staged = run("install");
    await tick();
    assert.equal(tookOver, 1, "hidden v46 lost its unsaved win");
    await tick(); await staged;
    tabs = [];
    await run("install");
    assert.equal(tookOver, 2, "closed game never updated");
    // A saving page can veto activation, then acknowledge without waiting.
    let signal;
    tabs = [{ id: "new", postMessage(message, [port]) {
      assert.equal(message, "prepare-update"); signal = port; port.postMessage("saving");
    } }];
    const busy = run("install");
    while (!signal) await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setTimeout(resolve, 10));
    for (let i = 0; i < 5; i++) await tick();
    await busy; assert.equal(tookOver, 2);
    signal = null;
    const ready = run("install");
    while (!signal) await new Promise(resolve => setImmediate(resolve));
    signal.postMessage("ready and saved");
    await new Promise(resolve => setTimeout(resolve, 10));
    await tick(); await ready; assert.equal(tookOver, 3);
    for (const state of ["hidden", "frozen", "closed"]) {
      tabs = [{ id: "a", visibilityState: "visible" }, { id: "b", visibilityState: "hidden" }];
      const before = tookOver, waiting = run("install");
      await tick(); assert.equal(tookOver, before);
      tabs = state === "closed" ? [] : [{ id: "a", visibilityState: state === "hidden" ? state : "visible", lifecycleState: state }];
      await tick(); await waiting; assert.equal(tookOver, before + (state === "closed" ? 1 : 0));
    }
    // A fresh network page must ask the active worker before opening
    // storage. A different app on the same origin isn't a Bean page.
    async function permission(other) {
      let reply, job, single;
      tabs = [{ id: "here", url: root }, { id: "news", url: root + "news/" }, ...other];
      events.message({ data: "open-save", source: tabs[0], ports: [{ postMessage: r => { reply = r; } },
        { postMessage: result => { single = result; } }],
        waitUntil: p => { job = p; } });
      await job;
      assert.equal(single, other.length === 0);
      return reply;
    }
    assert.equal(await permission([]), cacheName);
    assert.equal(await permission([{ id: "old", url: root + "index.html?xmas=1" }]), "busy");
    assert.equal(await permission([{ id: "other", url: root, postMessage(name, [port]) {
      assert.equal(name, "bean-version"); port.postMessage(cacheName);
    } }]), cacheName);
    // Real upgrade: activation belongs to the browser until the final
    // v46 client closes. Even a quick close after verification must count.
    const prior = tookOver;
    worker.registration = { active: { state: "activated" } };
    tabs = [{ id: "home", url: root, postMessage() {} }];
    expire = null;
    await run("install");
    assert(!expire, "installation held for a silent v46 page");
    assert.equal(tookOver, prior);
    assert(stores.has(cacheName + "-good"));
    // The same waiting worker also supports an explicit saved-page check.
    let checked;
    events.message({ data: "check-pages", waitUntil: job => { checked = job; } });
    await tick(); await tick(); await checked;
    assert.equal(tookOver, prior, "took over a silent legacy tab");
    tabs = [];
    grace = false;
    assert(stores.has("drop-the-bean-v1"));
    await run("activate");
    assert(!stores.has("drop-the-bean-v1"));
    assert(stores.has("another-game") && stores.has("drop-the-bean-music") && stores.has(cacheName));
    calls = 0;
    network = () => answer("next", "text/javascript");
    for (const path of ["./", "index.html", "js/main.js?v=2", "js/cat-maker.js", "js/cat-rig.js", "levels-data.js"]) await checkFile(path);
    assert.equal(calls, 0, "mixed a network script into the cached release");
    const primary = stores.get(cacheName), spare = stores.get(cacheName + "-good");
    assert(primary.has(url("js/boards-46.js")) && spare.has(url("js/boards-46.js")));
    primary.delete(url("js/boards-46.js"));
    await checkFile("js/boards-46.js");
    assert.equal(calls, 0, "needed a network connection for Continue");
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

    /* ----- Startup recovery: both caches, both page names and no scripts ----- */
    network = () => { throw Error("offline"); };
    for (const path of ["./", "index.html"]) {
      for (const files of [primary, spare]) files.delete(url(path));
      await checkFile(path);
      assert.equal(await repair(), true);
    }
    for (const files of [primary, spare]) {
      files.delete(url("./"));
      files.set(url("index.html"), answer("unverified", "text/html"));
      files.delete(url("js/main.js"));
    }
    const offline = async path => {
      const page = await get(path);
      assert.equal(page.status, 503);
      assert.match(page.headers.get("Content-Type"), /text\/html/);
      assert.match(await page.text(), /location\.reload\(\).*Try again/);
    };
    await offline("./");
    assert.equal((await get("js/main.js")).status, 503);
    for (const files of [primary, spare]) files.delete(url("release-manifest.json"));
    await offline("index.html");

    const html = read("index.html").toString();
    const watchdog = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    assert(watchdog && html.indexOf(watchdog) < html.indexOf("<script src="));
    for (const reason of ["timeout", "script", "working", "hidden"]) {
      let timer, error, visibility;
      const message = { hidden: true };
      const win = { addEventListener: (k, fn) => { error = fn; }, removeEventListener: () => { error = null; } };
      const doc = { getElementById: () => message, addEventListener: (k, fn) => { visibility = fn; } };
      Function("window", "document", "setTimeout", "clearTimeout", watchdog)(win, doc,
        (fn, ms) => { assert(ms >= 5000 && ms <= 20000); timer = fn; }, () => { timer = null; });
      if (reason === "hidden") {
        doc.hidden = true; visibility(); assert(!timer && message.hidden);
        doc.hidden = false; visibility(); assert(timer);
        win.beanDrawn(); assert(!timer && message.hidden); continue;
      }
      if (reason === "working") win.beanDrawn();
      if (reason === "timeout") timer(); else error?.({ target: { tagName: "SCRIPT" } });
      assert.equal(message.hidden, reason === "working");
      win.beanDrawn?.();
      if (reason === "script") assert(!message.hidden, "a paint hid a missing module");
      else assert(message.hidden && !timer && !error);
    }
    const check = read("js/main.js").toString().split("if (!checkRelease())")[0];
    const location = { href: root, replace(url) { this.href = url; this.calls++; }, calls: 0 };
    const start = Function("window", "location", "GAME_VERSION", "welcomePending", "ROOM_ITEMS", "isPiece", "THINGS",
      check + "\nreturn checkRelease()");
    assert(!start({}, location, 46)); assert.equal(location.calls, 1);
    assert(!start({}, location, 46)); assert.equal(location.calls, 1);
    const win = { beanStartup: { parts: new Set(["access", "screens50", "room", "notes50", "board50", "play50"]) } };
    assert(!start(win, location, 47, null, [{ id: "kb_twin" }], () => false, {}));
    assert(!start(win, location, 47, null, [], () => false, {}));
    assert(!start(win, location, 50, null, [{ id: "kb_twin" }], () => false, {}));
    assert(start(win, location, 50, null, [{ id: "kb_twin" }], () => false, { kb_twin() {} }));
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
        Object.defineProperty(win, "indexedDB", { configurable: true, value: undefined });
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
      let bootFrames = 2;
      win.requestAnimationFrame = fn => { if (bootFrames-- > 0) fn(0); };                     // the game's own loop never starts
      win.cancelAnimationFrame = () => {};
      win.AudioContext = undefined; win.webkitAudioContext = undefined;   // no sound at all
      try { win.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; } catch (e) { /* fine */ }
      const quiet = () => Promise.resolve(false);
      try { Object.defineProperty(win.navigator, "serviceWorker", { configurable: true, value: { register: () => Promise.resolve({ update: quiet }), getRegistrations: () => Promise.resolve([]), addEventListener() {} } }); } catch (e) { /* fine */ }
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
    g.ev("safeArea = function () { return { ...window.__safe, t: window.__safe.t + saveInset }; }");  // pretend there is a notch and a home bar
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
        this.checkAccessLabels();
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
      // A new fixture is a different phone. Reloads retain all its copies.
      if (json !== localStorage.getItem(SAVE_KEY)) localStorage.clear();
      saveNotice = ""; saveWarned = savePending = false;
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
      const tiles = buttons.filter(b => b.id === "make" || b.id?.startsWith("cat"));
      if (tiles[0]?.id !== "make" || tiles[3]?.id !== "catf") return "Make a cat, then the three free cats";
      tiles[3].onTap();
      if (S.hero !== "f" || catName("f") !== "Frieda" || skin("k") !== "f" || loadSave().hero !== "f") return "third free cat";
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
        aimRoute("hint"); hintBed(beds[0], "hint");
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
        openChest(0); tap(() => claimChest(overlay)); expect("chest", "magic");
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
      const measured = [-22.8, -26.5, -22.7, -25.4, -19.2, -24.3]; // Happy Adventure after its high-pass
      measured.forEach((lufs, i) => {
        const adjusted = lufs + 20 * Math.log10(trackVol(i + 5) / 0.475);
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
          const toggle = shopUsing(q) && (shopWear(q) || q.kind === "room");
          shopAction(q.id);
          if (toggle) {
            check(!shopUsing(q), "could not take off or remove " + q.id);
            shopAction(q.id);
            check(shopUsing(q), "could not wear or place " + q.id);
          }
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
      check(sets.map(shopPrice).join() === "75,210,420,1800,1800", "collection prices");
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
      S.spent += S.coins - 35; S.coins = 35;
      const fave = pick("hat", "flower");
      shopFavorite(fave); shopAction(fave.id);
      check(!overlay && S.coins === 35 && !shopOwned(fave), "unaffordable purchase");
      toastMsg = null;
      S.coins = 120;
      check(!pinnedItem() && S.favorites.includes(fave.id), "favorite pinned itself");
      S.room.own.push("p_bean");
      check(shopOwned(pick("bedroom", "p_bean")), "owned secret missing");
      this.frames(1); closePreview(); this.frames(1); shopScroll(98); save();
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
      this.frames(1);
      if (albumTab !== "chapters" || albumPage !== 0) throw new Error("Album should open on Notes");
      for (let i = 0; i < CHAPTER_SIZE; i++) S.stars[i] = 3;
      for (const tab of ["home", "levels"]) {
        goTab(tab); this.frames(1);
        if (tab === "home") { homeUI.today.onTap(); this.frames(1, .4); }
        else { showLevel(0); this.frames(1); }
        const chest = buttons.find(b => b.label === "Open chest for chapter 1");
        if (!chest || chest.w < 44 || chest.h < 44) throw new Error("missing chest on " + tab);
        const balance = S.coins;
        chest.onTap();
        if (overlay?.kind !== "treasure" || !chestReady(0) || balance !== S.coins) throw new Error("missing chest preview");
        claimChest(overlay);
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
      const original = catFace;
      let cats = 0;
      try {
        catFace = (...args) => { cats++; original(...args); };
        const end = S.calm ? 0.4 : 2.2;
        for (let i = 1; i < end * 30 - 0.01; i++) this.frames(1, 1 / 30);
        check(opening && !buttons.length && !overlay.t, "opening hid or advanced a pending card");
        check(S.calm ? !cats : cats >= 35, "title-only Calm opening");
        this.frames(1, 1 / 30);
        check(!opening && !overlay.t, "opening duration");
      } finally { catFace = original; }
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
      openAlbum(); albumPage = 0; // exercise the chapter-one chest even when the newest note is on a later page
      S.chests = [];
      for (let i = 0; i < CHAPTER_SIZE; i++) S.stars[i] = 3;
      this.frames(1, 0.4);
      const claim = buttons.find(b => b.w === 48 && b.h === 48 && b.y > topY + (shortWide() ? 54 : 105));
      check(claim, "Album chest target");
      tap(claim.x + 24, claim.y + 24);
      check(overlay?.kind === "treasure" && chestReady(0), "Album chest preview");
      this.frames(1, .4); buttons.at(-1).onTap();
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
      if (S.stars[1100]) {
        startLevel(1100);
        if (overlay || newRules.includes("rug")) throw new Error("repeated a solved rule");
        for (const [i, l] of LEVELS.entries()) if (BOARD_RULES.rug(l)) delete S.stars[i];
      }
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
      for (const kind of ["rules", "stars"]) this.step(kind, () => {
        overlay = { kind, t: 1, delay: 0 }; this.frames(1); overlay = null;
      });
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
      // All standard screen fixtures can now play this small board.
      if (beforeTurn) throw new Error("unexpected turn prompt on level 3");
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
      aimRoute(id); hintBed(bed, id); this.settleSearch();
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
      useHint(); hintBed(beds[0], "hint"); this.settleSearch();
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
      if (loadSave().spot?.restart?.board.slides !== 65 || usedPowerup || snoozed || slides) return "restart lost its undo or kept an old attempt";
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
      startLevel(68); this.closeStartCard();
      useHint(); hintBed(beds.find(b => b.color === "o"), "hint"); this.settleSearch();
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
        aimRoute(id); hintBed(beds[0], id); thinking.spent = THINK_MAX + 1;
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
      update(5.001); render();
      if (peeking() || !hasBlanket() || boardStamp() !== stamp) return "blanket not restored";
      const copy = readCode(makeCode());
      if (copy.pu.peek !== 1 || !copy.peekGift || copy.pu.treat !== 1) return "lost Peek in backup";
      this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot();
      if (!usedPowerup || S.pu.peek !== 1) return "Continue forgot Peek";
      startLevel(0);
      if (overlay?.kind !== "replace") return "no confirmation for retained Peek board";
      this.frames(1, .4); buttons[1].onTap(); usePeek();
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
      aimRoute("treat"); hintBed(beds[2], "treat"); this.settleSearch();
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
      // A name is a preference. Merge it without displacing the win.
      if (save() || loadSave().coins !== 85 || loadSave().stars[0] !== 3 ||
          localStorage.getItem(SAVE_KEY + ".good") !== win || !good || saveKeys(conflictPrefix).length)
        return "idle tab rewound progress or lost the winning copy";
      window.dispatchEvent(new Event("pageshow"));
      if (S.coins !== 85 || S.stars[0] !== 3 || S.player !== "Other tab" || !save() || overlay)
        return "name edit conflicted with the win";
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
      if (S.coins !== 85 || loadSave().coins !== 85 || !overlay?.choices?.some(g => g.coins === 35))
        return "a tied writer displaced progress or lost the competing version";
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
      this.checkAccessLabels();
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
      if (S.coins !== 100) return "lost the best copy";
      localStorage.removeItem(bestKey);
      S = loadSave();
      if (S.coins !== 88 || localStorage.getItem(SAVE_KEY + ".broken") !== "{bad") return "missing last good save or raw text";
      if (!save() || parseSave(localStorage.getItem(SAVE_KEY)).coins !== 88 ||
          parseSave(localStorage.getItem(SAVE_KEY + ".good")).coins !== 88) return "recovery lost the working copy";
      localStorage.setItem(SAVE_KEY, "{bad");
      localStorage.removeItem(SAVE_KEY + ".good");
      localStorage.removeItem(bestKey);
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
      if (assist || slides || S.coins !== balance || paid.cost !== 20) return "canceled Paw charged coins";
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
          check(!winNews(overlay).includes("Best chain x11") && statsRows().some(([k, v]) => k === "st_best" && v === 11) && loadSave().stats.bestChain === 11, "record belongs under Stats");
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
          !words.includes(lessonWords()[0]) || !lessonWords().at(-1).includes("Undo reverses the drag.")) return "missing first lesson";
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
      startLevel(0); useHint(); hintBed(beds[0], "hint"); this.settleSearch();
      const balance = S.pu.hint, path = guideRuns;
      requestRestart();
      if (slides || overlay || usedPowerup || !restartBefore) return "zero steps should restart without asking";
      undo();
      if (overlay || JSON.stringify(guideRuns) !== JSON.stringify(path) || S.pu.hint !== balance || !usedPowerup) return "undo restart lost the route";
      for (const g of path) doStep(beds[0], ...g.path[0]);
      if (overlay?.stars !== 3 || overlay.perfect || overlay.coins !== 1) return "assisted scoring";
      const words = [], original = label;
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        this.frames(1, 2);
        if (!words.includes("+1 coin") || !words.includes("Play level 2") || !words.includes("Home") ||
            buttons.length !== 2 || winSummary(overlay) || words.includes("Perfect!")) return "assisted win actions or coins";
        words.length = 0; overlay.stars = 2; slides = starMarks(L.best)[0] + 2; render();
        if (!words.includes("2 steps fewer for 3 stars") || buttons.length !== 2) return "two-star target";
        goHome(); render(); homeUI.chapter.onTap(); render();
        buttons.find(b => b.label.startsWith("Level 1,")).onTap();
        if (levelIndex || slides || screen !== "game") return "missing replay via Levels";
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
        turn(400, 300); turn(400, 300);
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
        if (buttons.length !== 5 || !separate()) return "overlapping Settings";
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
      homeUI.today.onTap(); render(); buttons.find(b => b.label === t("daily")).onTap();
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
      const album = buttons.find(b => b.id === "album");
      homeUI.play.box.onTap();
      if (overlay?.kind !== "complete" || !album) return "ending did not offer the finished page and Album";
      render(); buttons.find(b => b.label === "Choose a level").onTap();
      if (screen !== "levels") return "ending lost replays";
      album.onTap();
      if (screen !== "album") return "Album link";
    },
    smallTargets() {
      const checkRow = key => {
        const row = myRows[key], targets = buttons.filter(b => b.y === row.y).sort((a, b) => a.x - b.x);
        if (targets.length < 2 || targets.some((b, i) => b.w < 48 || b.h < 48 || i && targets[i - 1].x + targets[i - 1].w > b.x + .01))
          throw new Error(key + " arrow overlap or small tile");
      };
      go("mycat"); myCatFresh = true; render(); checkRow("cats");
      if (myRows.outfits) return "outfits during setup";
      S.setup = true; render(); checkRow("cats");
      buttons.find(b => b.label === t("outfits")).onTap(); render(); checkRow("outfits");
      if (myRows.cats) return "cats under outfits";
      buttons.find(b => b.label === t("tab_cats")).onTap(); render();
      rowScroll.cats = myRows.cats.w; render(); checkRow("cats");
      go("room"); openPicker("bed"); time += 1; render(); checkRow("pick");
      buttons.at(-1).onTap(); render(); checkRow("pick");
      for (let n = 0; n < chapterCount(); n++) {
        const text = albumPreview(noteText(n), 162);
        if (ctx.measureText(text).width > 162 || (text !== noteText(n) && !text.endsWith("…"))) return "Album preview " + n;
        if (lookFor(n).bg.some(bg => contrast(secondaryInk, bg) < 4.5)) return "faint text in chapter " + n;
      }
      if (contrast(mix(smallPrimary, "#FFFFFF", .07), "#FFFFFF") < 4.5) return "active chip contrast";
    },
    // CAT RIG | shared pose and ink contract.
    catRigCheck() {
      const save = JSON.stringify(S), old = ctx.getTransform();
      const board = document.createElement("canvas");
      board.width = 400; board.height = 360;
      const g = board.getContext("2d"), rig = CatRig, eq = (a,b) => JSON.stringify(a) === JSON.stringify(b);
      const v = { x:200, y:300, scale:1.8, flip:true, coat:"f", outfit:{hat:"santa", neck:"scarf"} };
      const q = rig.sample("sit", 0), before = JSON.stringify(q);
      const a = rig.draw(g, q, v);
      if (!eq(a, rig.anchors(q, v)) || !eq(q, rig.reset()) || JSON.stringify(q) !== before) return "pose mutation or layout";
      if (!g.getImageData(200, 208, 1, 1).data[3] || g.getTransform().a !== 1) return "secondary canvas";
      for (const [part, p] of Object.entries({nose:a.nose, head:a.hat, LF:a.paws.LF, RF:a.paws.RF})) {
        if (rig.hitTest(g, q, p.x, p.y, v) !== part) return "wrong hit " + part;
      }
      if (rig.hitTest(g, q, 0, 0, v) !== null) return "empty space";
      const pin = { x:a.paws.LF.x + 2, y:a.paws.LF.y };
      const locked = { ...v, targets:{LF:pin} };
      if (!eq(a,rig.anchors(q,{...v,coat:CATS.f}))) return "coat adapter";
      const rake = rig.anchors(rig.sample("reach",1),v).paws;
      if (!rake.LH.planted || !rake.RH.planted || rake.RF.planted) return "post contacts";
      const landing = rig.anchors(rig.sample("jump",.96),v).paws;
      if (!landing.LF.planted || landing.LH.planted) return "landing order";
      for (const clip of Object.keys(rig.clips)) {
        if (!eq(rig.sample(clip, 0, {calm:true}), rig.sample(clip, 1, {calm:true}))) return "Calm " + clip;
        const mid = rig.interrupt(q, clip, .09), next = rig.interrupt(mid, "loaf", 0);
        if (!eq(mid, next) || !eq(rig.interrupt(q,clip,.2),rig.sample(clip,.2))) return "interrupt " + clip;
        if (!eq(q,rig.blend(q,mid,0)) || !eq(mid,rig.blend(q,mid,1))) return "blend " + clip;
        const paw = rig.anchors(mid, locked).paws.LF;
        if (!paw.planted || Math.hypot(paw.x-pin.x,paw.y-pin.y) > 1e-6) return "contact " + clip;
        const from = rig.sample(clip,rig.clips[clip]*.4);
        for (const other of Object.keys(rig.clips)) {
          const mix = rig.blend(from,rig.sample(other,rig.clips[other]*.6),.5);
          const points = rig.anchors(mix,v);
          if (![points.hat,points.neck,points.nose,points.mouth,...Object.values(points.paws)]
            .every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))) return "blend geometry " + clip + "/" + other;
        }
      }
      for (const [clip,t] of [["sit",0],["walk",1.4],["reach",.76],["curl",2.5]]) {
        const pose = rig.sample(clip,t);
        for (const hat of HATS) rig.draw(g,pose,{...v,outfit:{hat:hat.id}});
        for (const neck of NECKS) rig.draw(g,pose,{...v,outfit:{neck:neck.id}});
      }
      if (save !== JSON.stringify(S) || !eq(old,ctx.getTransform())) return "changed game state";
    },
    homeRigLife() {
      const check = (ok,why) => { if (!ok) throw Error(why); };
      const stage = homeStage(), { cx, catY, cs, cushY } = stage;
      const sample = (b,t) => {
        b.now = t; homeCat.life = b;
        drawHomeCat(cx,catY,cs,t,cushY);
        return b.bounds;
      };
      const old = homeCat.life, was = S.calm;
      try {
        S.calm = false;
        for (const side of [-1,1]) {
          const yarn=homeLife(34);
          beanAction(yarn,"yarn",0); yarn.action.side=side;
          const reach=sample(yarn,1.66).pose, back=sample(yarn,2.65).pose;
          check(side*reach.look>.95 && side*back.look>0 && side*back.look<.65,"follow returning yarn");
          check(side*back.yaw>.34*side*back.ball/42,"head should trail eyes");
          const rest=sample(yarn,3.4).pose;
          check(!rest.ball && !rest.look && !rest.yaw,"yarn settle");
          const quiet=homeLife(34);
          quiet.lastSide=-side; quiet.listenAt=1;
          const glance=sample(quiet,1.2).pose;
          check(side*glance.look>.5 && side*glance.yaw<.01,"eyes lead a glance");
          const settle=sample(quiet,2.5).pose;
          check(!settle.look && !settle.yaw,"glance settle");
        }
        const walk = homeLife(34);
        beanAction(walk,"walk",0);
        let last, pins=0, left=false, right=false;
        for (let i=0; i<=384; i++) {
          const {pose:q,view:v} = sample(walk,i/60);
          const feet = CatRig.anchors(q,v).paws;
          if (i===87) {
            check(beanHit(walk,v.x+20*v.scale,v.y-46*v.scale)?.zone==="back","exposed back");
            check(Object.values(feet).filter(p=>p.planted).length>=2,"unsupported stance");
          }
          left ||= q.root < -17; right ||= q.root > 17;
          for (const [name,p] of Object.entries(feet)) {
            const a = last?.[name];
            if (a?.planted && p.planted) {
              pins++;
              check(Math.hypot(a.x-p.x,a.y-p.y)<.25,"sliding "+name+" "+i);
            }
            if (a) check(Math.hypot(a.x-p.x,a.y-p.y)<7*v.scale,"jumping "+name+" "+i);
          }
          last=feet;
        }
        check(pins>650 && left && right && !walk.bounds.pose.root && !walk.bounds.pose.gait,"walk, turn and sit");
        const moving = homeLife(34);
        beanAction(moving,"walk",0);
        beanAdvance(moving,1.45);
        beanReact(moving,"mat",1);
        check(moving.action.name==="walk" && !moving.reaction,"mat stole a planted foot");
        beanAdvance(moving,5.1);
        check(moving.action.name==="scratch","lost the mat cue");
        const b = homeLife(34), h = sample(b,0);
        for (const [x,y,z] of [[0,-64,"head"],[19,-42,"cheek"],[0,-31,"chin"],[0,-17,"belly"],[-10,-5,"paw"],[44,-46,"tail"]])
          check(beanHit(b,h.view.x+x*h.unit,h.view.y+y*h.unit)?.zone===z,z);
        check(beanHit(b,h.nx,h.ny)?.zone==="nose","nose");
        beanAdvance(b,90); check(portraitPose(b).curl===1,"no nap");
        const before = portraitPose(b);
        beanInput(b); beanReact(b,"head",1);
        check(portraitPose(b).curl===before.curl,"wake pop");
        beanAdvance(b,3.3); check(portraitPose(b).bow>.99,"wake stretch");
        beanAdvance(b,2); check(!portraitPose(b).bow && !b.waking,"wake settle");
        S.calm=true;
        const still=homeLife(34), fixed=JSON.stringify(portraitPose(still));
        beanAdvance(still,55);
        check(JSON.stringify(portraitPose(still))===fixed,"Calm moved");
      } finally { homeCat.life=old; S.calm=was; }
    },
    roomRigContacts() {
      S.setup = true; S.roomView = 0; S.calm = false;
      Object.assign(S.room.put, {post:"o_rope", bed:"b_box", bowl:"d_basic"});
      go("room");
      const visit = (spot, age) => {
        pet = newPet();
        petArrive(pet, petDestination(spot), age);
        petVisitClock(pet, 0);
        const m = petMotion(pet);
        drawPetBody(pet, m);
        return {m, ...pet.life.bounds};
      };
      for (const age of [.88, 1.2]) {
        const {m, points, view} = visit("post", age);
        for (const [key, side] of [["LF", 1], ["RF", -1]]) {
          const pt = petPostPoint("o_rope", side, m.rake, m.postAngle), paw = points.paws[key];
          if (!view.targets[key] || Math.hypot(pt.x-paw.x, pt.y-paw.y) > .01) return "rope " + key;
        }
      }
      const meal = visit("bowl", .7), dish = petMeal(pet.at);
      if (Math.hypot(meal.points.mouth.x-dish.x, meal.points.mouth.y-dish.y) > .1) return "dish";
      const bed = visit("bed", 3);
      if (!bed.rim || !bed.pose.curl || beanHit(pet.life, bed.hx, bed.oy + bed.k * bed.rim)) return "box front";
      S.calm = true;
      const still = visit("bed", 3);
      if (JSON.stringify(still.pose) !== JSON.stringify(visit("bed", 5).pose)) return "Calm nap";
    },
    homeDaylight() {
      const calm = S.calm;
      try {
        S.calm = false;
        const b = homeLife(34);
        b.next = b.attention = Infinity;
        b.hour = 12;
        let open = 0, closed = 0;
        for (let i=0; i<590; i++) {
          beanAdvance(b,.1);
          const lids = portraitPose(b).blink;
          if (lids < .4) open++;
          if (lids > .95) closed++;
        }
        if (open < 470 || !closed) return "daytime eyes or blink";
        beanAdvance(b,1);
        b.hour = 12;
        beanAdvance(b,b.nap+4-b.now);
        if (portraitPose(b).curl !== 1) return "daytime nap";
        beanAdvance(b,21);
        if (!b.waking) return "missed daytime wake";
        beanAdvance(b,6);
        if (b.waking || b.sleep || portraitPose(b).curl) return "wake did not settle";
      } finally { S.calm = calm; }
    },
    // Cat motion regressions. Use the same world anchors as the room.
    supportedPaws() {
      const old=[W,H,time,press,pet,roomAt,xmasYear];
      try {
        S.setup=S.feather=true; S.calm=false; S.sound=false;
        S.stars[249]=S.stars[699]=3;
        go("room"); xmasYear=0; roomPaused=overlay=press=null; decorating=false;
        for(const [view,put,sp] of [
          [0,{post:"o_rope",bowl:"d_basic"},""],
          [1,{ktable:"kt_round",kbowl:"kb_twin"},"kbowl"],
          [2,{gpond:"gp_lily",gtoy:"gy_ball",ghammock:"gm_stripe"},"ghammock"]]){
          S.roomView=view; S.room.put=put; time=0; pet=newPet(); pet.until=Infinity; roomAt=roomLayout();
          const drag=(x,y)=>dragFeather(pet,roomAt.ox+x*roomAt.k,roomAt.oy+y*roomAt.k);
          if(sp) petVisit(sp);
          else { press={}; drag(pet.x+60,350); }
          let last, flick=false;
          for(let i=1;i<=300;i++){
            if(!sp&&press&&pet.move?.pounce&&pet.move.t>.42){drag(185,55);press=null;flick=true;}
            if(!sp&&i===160)petGo(pet,petHome());
            time=i/60;roomUpdate(1/60);
            const m=petMotion(pet),q=petRig(pet,m),feet=CatRig.anchors(q,m.view).paws;
            if(!sp && (pet.fy<285 || pet.feather?.caught))return "caught a feather on the wall";
            for(const [name,b] of Object.entries(feet)){
              const a=last?.[name];
              if(a&&Math.hypot(a.x-b.x,a.y-b.y)>16)return "paw jump "+[view,i,name];
            }
            if(pet.move?.jump&&m.landAge>=0&&pet.move.t<pet.move.travel &&
                !(feet.LF.planted&&feet.RF.planted || feet.LH.planted&&feet.RH.planted))return "unsupported landing "+i;
            last=feet;
          }
          if(!sp&&!flick)return "missed feather crouch";
        }
        // White mittens on red wool. The far wrist is already behind
        // the chest when the near wrist starts to turn inward.
        const sheet=document.createElement("canvas");
        sheet.width=320;sheet.height=384;
        const c=sheet.getContext("2d");
        for(const clip of ["loaf","curl"]){
          const wrists=t=>{
            c.clearRect(0,0,sheet.width,sheet.height);
            return CatRig.draw(c,CatRig.sample(clip,t),{x:160,y:350,scale:4,coat:"k",outfit:{neck:"sweater"}}).paws;
          };
          const pale=(p,x=0,y=0)=>c.getImageData(Math.round(p.x+x),Math.round(p.y+y),1,1).data[1]>150;
          const a=wrists(.78);
          if(pale(a.LF)||!pale(a.RF))return "wrists folded together "+clip;
          // Follow the wool across the last mitten. The middle of
          // the chest should bow below the chord between the edges.
          const p=wrists(.83).RF;
          const edge=x=>{
            for(let y=-12;y<18;y++)if(pale(p,x,y))return y;
            return Infinity;
          };
          const left=edge(-15),middle=edge(0),right=edge(15);
          if(!Number.isFinite(middle)||middle<.5*(left+right)+1)return "straight cuff cut "+clip;
          const tucked=wrists(.95).RF;
          for(let x=-18;x<=18;x++)for(let y=0;y<18;y++)if(pale(tucked,x,y))return "white crescent "+clip;
        }
        for([W,H] of [[320,568],[390,844]])for(const room of ROOMS){
          rowScroll.decor=0;
          const names=new Set(decorList(room).map(chipName));
          for(let i=0;i<=room.spots.length;i++){
            buttons=[];drawDecorChips(room,0);
            const r=myRows.decor;
            for(const b of buttons)if(names.has(b.label)){
              ctx.font="800 "+readingSize(14)+"px "+FONT;
              if(b.w<ctx.measureText(b.label).width+8 || b.x<r.x || b.x+b.w>r.x+r.w)return "partial "+b.label;
              names.delete(b.label);
            }
            const more=buttons.find(b=>b.label==="More spots");
            if(!more)break;
            more.onTap();
          }
          if(names.size)return "missing spots "+[...names];
        }
      } finally { [W,H,time,press,pet,roomAt,xmasYear]=old; }
    },
    // Flat cat ink on both the game canvas and a fresh card surface.
    flatCatInk() {
      const sheet = document.createElement("canvas");
      sheet.width = sheet.height = 240;
      const g = sheet.getContext("2d"), pose = CatRig.reset(), colors = new Set();
      const noLight = () => { throw Error("Gradient in cat art"); };
      const linear = ctx.createLinearGradient, radial = ctx.createRadialGradient;
      try {
        g.createLinearGradient = g.createRadialGradient = noLight;
        ctx.createLinearGradient = ctx.createRadialGradient = noLight;
        for (const key of CAST) {
          for (const wake of [0, 1]) drawCat(60, 60, 52, key, { wake, still:true, noShadow:true });
          colors.add(catShape(key).paint.small);
        }
        if (colors.size !== CAST.length) return "duplicate board fur";
        for (const fur of makerOptions.fur) {
          const coat = cleanCoat({ ...makerStart, fur, pattern:"Plain", eyes:"One of each" });
          const { hat } = CatRig.draw(g, pose, { x:120, y:200, scale:2, coat });
          for (const side of [-1, 1]) {
            const x = Math.round(hat.x + side * 21), y = Math.round(hat.y - 26);
            const rgb = g.getImageData(x, y, 1, 1).data;
            if (rgb[3] !== 255 || hexRGB(makerFur[fur]).some((v,i) => v !== rgb[i])) return "uneven " + fur;
          }
        }
        for (const hat of HATS) CatRig.draw(g, pose, { x:120, y:200, scale:2, coat:"f", outfit:{hat:hat.id, neck:"sweater"} });
        for (const neck of NECKS) drawCat(100, 100, 170, "k", { wake:1, still:true, neck:neck.id });
        cushion(100, 180, 150, PINK_BED);
        for (const id of Object.keys(PET_BEDS)) THINGS[id](1);
      } finally { ctx.createLinearGradient = linear; ctx.createRadialGradient = radial; }
    },
    // A plain coat exposes any stray outline across the neck.
    softChin() {
      const coat = cleanCoat({fur:"Cream", pattern:"Plain"});
      for (const rig of [false, true]) {
        ctx.save();
        try {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, 320, 320);
          // In both painters the skull centre is (160,160) at 3 px per unit.
          if (rig) CatRig.draw(ctx, CatRig.reset(), {x:160, y:313, scale:3, coat});
          else drawCat(160, 190, 300, coat, {wake:1, still:true, noShadow:true});
        } finally { ctx.restore(); }
        const pixels = ctx.getImageData(106, 226, 108, 13).data;
        let width = 0;
        for (let x=0; x<108; x++) {
          let red = 255;
          for (let y=0; y<13; y++) red = Math.min(red, pixels[4*(108*y+x)]);
          if (red < 240) width++;
          if (red < 150 || (Math.abs(x-54)>37 && red < 240)) return "dark or full neck " + rig;
        }
        if (width < 54 || width > 72) return "chin width " + width;
      }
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
    firstBowBalance(solutions) {
      go("mycat"); render(); buttons.at(-1).onTap();
      if (screen !== "game" || levelIndex || !S.firstPlay) return "Start missed level 1";
      for (const [, dr, dc] of solutions[0]) doStep(beds[0], dr, dc);
      if (S.firstPlay || S.coins !== 85) return "first win";
      go("mycat"); pickHat("bow");
      const words = [], original = label;
      try {
        label = (text, ...args) => { words.push(text); original(text, ...args); };
        render();
        if (!words.includes("85") || !words.includes(t("outfits")) || overlay) return "no balance during preview";
        pickHat("bow"); this.frames(1, .5);
        if (!words.includes(t("buy_left", 60)) || S.coins !== 85) return "remaining balance";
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
        if (homeUI.play.box.onTap !== resumeSpot || !buttons.includes(homeUI.chapter) || !homeUI.chapter.label.includes("Levels")) return "lost replay choices";
        homeUI.chapter.onTap();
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
      useHint(); hintBed(beds[0], "hint"); this.settleSearch();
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
            if (albumPage || toastMsg?.text !== "Finish 10 chapters") return "label advanced the pager";
          }
          if (i === 3 && (albumPages !== 4 || buttons.length !== TWISTS.length + 1 || !buttons.some(b => b.label === "Previous page"))) return "missing twist page";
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
          W = 400; H = 300; layout(); this.frames(1, .1);
          for (const type of ["pointerdown", "pointerup"])
            cv.dispatchEvent(new PointerEvent(type, { pointerId: 6, isPrimary: true, clientX: 200, clientY: 206 }));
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
        render(); buttons.find(b => b.label === "More").onTap(); render();
        buttons.find(b => b.id === "setting2").onTap(); overlay = null; render();
        if (!words.includes("Timer for new games") || !words.includes("Continue") || !words.includes("Level 3 · Timed")) return "timer labels";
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
      buttons.find(b => b.label === "More").onTap(); this.frames(1, 1);
      for (const id of ["setting3", "setting4"]) { buttons.find(b => b.id === id).onTap(); this.frames(1, 1); }
      buttons.find(b => b.label === "Back").onTap(); this.frames(1, 1);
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
    /* ----- Sound audit: arrangements, calm mix and envelopes ----- */
    soundAudit() {
      const check = (ok, why) => { if (!ok) throw Error(why); };
      for (const [id, song] of SONGS.entries()) if (song) {
        const verses = [song.lead, ...song.variations];
        check(verses.length * song.beat * song.lead.length >= 50, "short score " + id);
        check(new Set(verses.map(v => v.join())).size === verses.length, "duplicate verse " + id);
        check(verses.every(v => v.length === song.lead.length && v.every(Number.isFinite)), "bad verse " + id);
      }
      const old = actx, bus = musicBus, calls = [], prefs = { track: S.track, music: S.music, sound: S.sound, calm: S.calm };
      try {
        Object.assign(S, { track: CALM_MIX, music: true, sound: true });
        check(readCode(makeCode()).track === CALM_MIX, "lost mix");
        actx = { state: "running", currentTime: 0 };
        for (let i = 0; i < 12; i++) {
          const last = mixSong;
          tickMix();
          check(mixSong !== last && calmSongs.includes(synthTrack()) && S.track === CALM_MIX, "mix sequence");
          check(mixLeft >= 180 && mixLeft <= 300, "mix duration");
          actx.currentTime += 301;
        }
        actx.currentTime = 0;
        musicBus = { gain: { cancelScheduledValues() { calls.length = 0; }, setTargetAtTime(v, t) { calls.push([v, t]); } } };
        duckMusic(.35, 1); duckMusic(.55, 2); duckMusic(.794, .35);
        check(calls.join() === "0.35,0,0.55,1,1,2", "overlapping ducks");
        S.sound = false; sfx.win(); sfx.lose();
        check(calls.length === 3 && ducks.length === 2, "muted duck");
        const oldTone = tone, last = roomSoundAt, contacts = [];
        try {
          tone = (f, dur, o) => contacts.push(o.vol);
          S.sound = true; S.calm = false; roomSoundAt = -10;
          roomSound("drink"); roomSound("toy");
          actx.currentTime = 4; S.calm = true; roomSound("pond");
          check(contacts.length === 1, "room cooldown or Calm");
          S.calm = false; roomSound("pond");
          check(contacts.length === 2 && contacts.every(v => v <= .025), "room level");
        } finally { tone = oldTone; roomSoundAt = last; }
        const data = [1, 1, 1, 1, 0, 0, 0, 0];
        check(blendSeam({ numberOfChannels: 1, sampleRate: 100, getChannelData: () => data }, .04) === .04 &&
          data.slice(4).join() === "0,0.25,0.5,0.75", "seam");
        check(["pickup", "drop", "bump", "star", "crack", "win"].map(k => SFX_FILES[k][1]).join() ===
          "0.16,0.16,0.18,0.16,0.32,0.36", "effect levels");
      } finally {
        actx = old; musicBus = bus; Object.assign(S, prefs); ducks.length = 0;
        mixClock = null; mixLeft = 0; mixBag = []; mixSong = 14;
      }
    },
  });
  /* ----- END PLAYFIX2 ----- */
  /* ----- FUN AND CLARITY: first play, board lessons and single-use targets ----- */
  Object.assign(playChecks, {
    singleUseTargets() {
      const tap = b => { press = { x: b.x + b.w / 2, y: b.y + b.h / 2, overlay, moved: false }; release(); };
      S.pu.bell = S.pu.swipe = 2;
      startLevel(150); this.closeStartCard();
      useTreat(); render();
      const oldBed = buttons.find(b => b.target === "treat");
      tap(buttons.find(b => b.onTap === useBell));
      if (aim || buttons.length || freed || usedPowerup || S.pu.bell !== 2) return "Bell acted during Paw";
      aimRoute("hint"); oldBed.onTap();
      if (aim !== "hint" || thinking) return "Paw target became a Hint";
      cancelAim();
      startLevel(27); this.closeStartCard(); useSwipe(); render();
      const [a, b] = buttons.filter(q => q.target === "swipe");
      tap(a); tap(b); b.onTap();
      if (aim || buttons.length || S.pu.swipe !== 1 || openedWalls.length !== 1) return "two Swipes in one frame";
      startLevel(0, false, false, true); useTreat(); render();
      const target = buttons.find(q => q.target === "treat"), stock = S.pu.hint;
      tap({ x: 0, y: 0, w: 1, h: 1 }); tap(target); target.onTap(); this.settleSearch();
      if (thinking || usedPowerup || S.pu.hint !== stock || aim) return "cancel spent a Hint";
    },
    gateFeedback() {
      startLevel(101); this.closeStartCard();
      const cat = floorCats[2][4], bed = beds[2], key = gateBedFor(cat);
      bedAtPoint(gx + 4.5 * cell, gy + 2.5 * cell);
      if (!key || key.id !== 0 || !(key.keyUntil > time) || toastMsg?.text !== t("open_gate")) return "gate tap";
      key.keyUntil = 0; toastMsg = null;
      drag = { bed, offX: 0, offY: 0, snap: snapshot() };
      dragTo(gx + bed.c * cell, gy + (bed.r + 1) * cell); render(); drag = null;
      if (slides || !(key.keyUntil > time) || obstruction?.r !== 2 || obstruction.c !== 4 || !toastMsg || cat.joltT !== undefined) return "gate bump";
    },
    boardLessons(solutions) {
      S.twists = []; startLevel(1225);
      if (slides || toastMsg?.text !== "Beds can cross pink hearts.") return "late heart explanation";
      if (TWISTS[overlay?.tw]?.[1] !== "lock") return "jar before lock";
      closeTwist();
      if (noticeLayout()?.lines.length !== 1) return "heart explanation must fit on one line";
      if (overlay || newRules.join() !== "gate" || boardRules.join() !== "lock,gate") return "skipped gate";
      render(); buttons[0].onTap(); render(); buttons.find(b => b.label === t("how_play")).onTap(); render();
      if (overlay?.kind !== "rules" || !paused) return "no help";
      const next = buttons.find(b => b.x > W / 2);
      if (next) { next.onTap(); render(); }
      buttons.at(-1).onTap();
      if (!seenCard("gate") || newRules.length || overlay?.kind !== "pause") return "unread rules";
      resumePlay();
      for (const [id, dr, dc] of solutions[1225]) {
        doStep(beds.find(b => b.id === id), dr, dc); update(.2);
        if (toastMsg) break;
      }
      if (toastMsg?.text !== t("picture_tip") || !readCode(makeCode()).twists.includes(cardOf("picture"))) return "picture notice";
      dismissToast(); update(.1);
      if (toastMsg) return "picture repeated";
      S.twists = FUN_CARDS.map(cardOf); S.stars[1225] = 1;
      startLevel(1225, false, false, true);
      if (overlay || newRules.length) return "taught a solved board again";
    },
    jarAndStarGoals(solutions) {
      S.purr = JAR_SIZE - 1; startLevel(2);
      const supply = S.pu.hint;
      for (const [id, dr, dc] of solutions[2]) {
        doStep(beds.find(b => b.id === id), dr, dc);
        if (!finished && catsLeft < levelCats) {
          jarTip(); render();
          if (jarLevel() !== JAR_SIZE || toastMsg?.text !== t("jar_wait", t("pu_hint")) || S.pu.hint !== supply) return "jar not waiting";
        }
      }
      if (S.purr !== JAR_SIZE - 1 + attemptPurrs() || S.pu.hint !== supply + 1) return "jar overflow";
      startLevel(0); slides = 8; render();
      if (stepCount() !== "8 steps · 11 for" || starsNow() !== 2) return "two-star goal";
      press = { x: W / 2, y: topY + 85, overlay }; release(); render();
      if (overlay?.kind !== "stars" || !paused) return "star meter";
      buttons[0].onTap();
      if (paused || overlay || slides !== 8 || usedPowerup) return "star card changed play";
    },
    repeatedRescue() {
      const fail = this.trapCheck();
      if (fail || avoid?.r !== 1 || avoid.c !== 2) return fail || "lost wrong square";
      const before = boardStamp(), stock = JSON.stringify(S.pu), stars = starsNow();
      doStep(beds[2], 0, -1); this.settleSearch(); render();
      if (!overlay?.suggestion || buttons.length !== 2) return "no free step";
      buttons[1].onTap();
      if (boardStamp() !== before || usedPowerup || starsNow() !== stars || JSON.stringify(S.pu) !== stock ||
          !freeGuideActive() || guideRuns.length !== 1) return "free step changed score or board";
      const g = guideRuns[0];
      if (!canStep(beds.find(b => b.id === g.bed), ...g.path[0])) return "illegal rescue step";
      startLevel(500);
      if (rescued.size || avoid) return "restart kept a mistake";
    },
  });

  /* ----- Layout, text and touch targets ----- */
  Object.assign(playChecks, {
    responsiveLayout() {
      const original = [W, H, safeArea, save], dims = [
        [320, 568], [360, 640], [320, 568, 24, 24], [360, 640, 24, 24],
        [390, 844, 47, 34], [820, 1180], [1180, 820], [844, 390], [640, 360], [568, 320], [320, 320],
      ];
      const size = (w, h, t = 0, b = 0) => {
        W = w; H = h; safeArea = () => ({ t, b }); layout();
      };
      const check = ok => { if (!ok) throw Error([W, H, screen, overlay?.kind, S.textSize, S.setup].join(" ")); };
      const draw = () => {
        render();
        const targets = buttons.slice();
        if (!overlay && screen === "mycat") targets.push(nameBox);
        if (!overlay && screen === "backup") targets.push(playerBox, codeBoxAt, restoreBoxAt);
        // Room objects occupy the same scene (e.g. the cat sitting in
        // the sun). Only those objects may overlap one another. Board
        // aim cells use the puzzle grid, never an expanded rectangle.
        const scene = b => screen === "room" && (b.visit || b.bean || b.spotTap);
        check(buttons.length);
        targets.filter(Boolean).forEach((b, i, all) => {
          const min = aim && b.w === cell && b.h === cell ? 40 : 48;
          check(b.x >= -.01 && b.y >= -.01 && b.x + b.w <= W + .01 && b.y + b.h <= H + .01 &&
            b.w >= min - .01 && b.h >= min - .01 && all.slice(0, i).every(a =>
              scene(a) && scene(b) || a.x + a.w <= b.x + .01 || b.x + b.w <= a.x + .01 ||
              a.y + a.h <= b.y + .01 || b.y + b.h <= a.y + .01));
        });
      };
      const card = (kind, data) => {
        overlay = { kind, t: 4, at: time - 4, delay: 0, ...data };
        draw();
        if (cardScroll?.owner === overlay) {
          const { top, end } = cardScroll;
          const point = (type, y) => cv.dispatchEvent(new PointerEvent(type, {
            pointerId: 1, isPrimary: true, clientX: W / 2, clientY: y,
          }));
          const exit = buttons.find(b => b.onTap === resumePlay || b.y >= end);
          check(exit);
          for (let i = 0; i < 8 && overlay.scroll < cardScroll.overflow; i++) {
            point("pointerdown", end - 5); point("pointermove", top + 5); point("pointerup", top + 5);
            draw();
            check(buttons.some(b => b.x === exit.x && b.y === exit.y));
          }
          check(overlay.scroll === cardScroll.overflow);
        }
      };
      try {
        size(390, 844, 47, 34);
        this.reset('{"setup":true,"stars":{"1225":2},"coins":60}', true);
        check(!S.shapes && S.textSize === 0);
        card("settings");
        for (const size of [1, 2, 0]) {
          buttons.find(b => b.id === "setting6").onTap(); draw();
          check(loadSave().textSize === size && readCode(makeCode()).textSize === size);
        }
        const words = [], originalLabel = label;
        try {
          label = (text, ...args) => { words.push(text); originalLabel(text, ...args); };
          card("loadsave", { choices: [S, { ...S, spot: { level: 2, board: { slides: 1 } } }] });
          check(words.includes("Level 3 · 1 step"));
        } finally { label = originalLabel; }
        save = () => {}; // draw without writing the fixture over another check
        for (const textSize of [0, 2]) for (const dim of dims) {
          this.reset(this.emptySave(), true); size(...dim);
          Object.assign(S, { textSize, setup: true, peekGift: true, coins: 0, track: 5, twists: TWISTS.map((_, i) => i) });
          for (let i = 0; i < 26; i++) S.stars[i] = 3;
          S.mem[0] = ["k", "Bean", "", ""];
          check(readCode(makeCode()).textSize === textSize);
          for (const tab of ["home", "levels", "mycat", "room", "album", "chapters", "shop", "backup"]) {
            go(tab); showCode = false; albumTab = "chapters"; albumPage = 0; draw();
            if (tab === "mycat") { S.setup = false; draw(); S.setup = true; }
            if (tab === "shop") check(shopBox.h >= 48);
            if (tab === "backup") { showCode = true; draw(); }
            if (tab === "album") { albumTab = "stickers"; draw(); }
            if (menuScroll) { menuScroll.offset = menuScroll.overflow; draw(); }
          }
          go("home"); card("settings");
          if (!cardScroll) check(buttons.length === 5);
          card("more"); if (cardScroll) { overlay.scroll = cardScroll.overflow; draw(); }
          check(buttons.some(b => b.onTap === openBackup));
          for (const what of ["music", "meow", "shapes"]) card("choose", { what, checkedDownloads: true });
          if (H === 320) {
            card("calendar"); card("note", { n: 0 }); card("twist", { tw: 1 });
            card("gift", { key: "k", got: { coins: 1 }, day: 1 }); card("chest", { n: 0, coins: 1 });
            card("loadsave", { got: S });
            const current = S;
            card("loadsave", { choices: [S, { ...S, coins: 1 }, { ...S, coins: 2 }] });
            buttons.find(b => b.y >= cardScroll.end).onTap();
            check(!overlay && S === current);
          }
          startLevel(135, false, false, true); introT = 9;
          for (S.shapes of [false, true]) draw();
          if (W === 568 || W === H) {
            check(beforeTurn && paused && buttons[0].onTap === goHome);
            startLevel(1, false, false, true);
          } else {
            check(!beforeTurn && cell >= (W > H ? 40 : 44));
            check(gy + rows * cell <= H - safeArea().b && gx + cols * cell <= W);
            aim = "hint"; draw(); aim = null;
          }
          paused = true; card("pause");
          if (cardScroll) { overlay.scroll = 0; draw(); check(buttons.some(b => b.onTap === requestRestart)); }
          card("win", { stars: 2, coins: 1, note: -1, gift: "hint", newChain: 4 });
          card("lose", { relax: true });
        }
        this.reset(this.emptySave(), true); size(320, 568);
        S.timer = true; startLevel(1);
        const at = (x, y) => bedAtPoint(gx + cell * x, gy + cell * y);
        check(at(1.12, 3.4) === beds[0] && !at(1.5, 0.5) && !at(.5, .5) && at(3.1, 3.5) === beds[1]);
        beds[1].c = 2;
        check(!at(1.5, 3.5)); // equidistant from different beds
        startLevel(135); overlay = null; toastMsg = null;
        const stamp = boardStamp(), left = timeLeft;
        timerOn = true; aim = "hint"; size(844, 390); this.frames(1, .5);
        check(aim === "hint" && !paused && timeLeft === left);
        size(568, 320); this.frames(1, .5);
        check(paused && aim === "hint" && timeLeft === left);
        size(1180, 820); this.frames(1, .5);
        check(!paused && aim === "hint" && timeLeft === left && boardStamp() === stamp);
        aim = null; this.frames(1, .5); check(timeLeft < left);
        check(t("goal_cat", 1, "Tigger") === "1 more star and Tigger joins you!" &&
          t("need_coins", 1) === "You need 1 more coin" && t("move_done", 1) === "1 step");
      } finally { [W, H, safeArea, save] = original; layout(); }
    },
  });
  /* ----- ACCESS: use the real controls and the same screen/card walk as the render checks ----- */
  Object.assign(playChecks, {
    checkAccessLabels() {
      const named = text => typeof text === "string" && text.trim() && !/undefined|\{\d\}|^(rs_|ri_|pu_|st_|hat_|neck_|gift_week$)/.test(text);
      for (const [i, b] of buttons.entries()) if (!named(b.label))
        throw new Error((overlay?.kind || screen) + " button " + i + " needs a name at " + b.x + ", " + b.y + ": " + b.label);
      const controls = document.querySelectorAll("#access button");
      for (const el of controls) if (!named(el.getAttribute("aria-label")))
        throw new Error("Unlabelled HTML button on " + (overlay?.kind || screen));
      for (const { control: b } of controls) if (![b.x, b.y, b.w, b.h].every(Number.isFinite) || b.w <= 0 || b.h <= 0)
        throw new Error("Bad control size for " + b.label);
      if (!opening && buttons.length && !press && !drag && !chapVel && !shopVel && !controls.length)
        throw new Error("No HTML controls on " + (overlay?.kind || screen));
    },
    accessPlay(solutions) {
      const all = () => [...document.querySelectorAll("#access button")];
      const find = name => all().find(el => el.getAttribute("aria-label") === name);
      const key = (el, key) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      const live = document.getElementById("spoken");
      const check = (ok, msg) => { if (!ok) throw new Error(msg); };
      const run = (i, input) => {
        this.reset(this.emptySave(), true);
        S.setup = true;
        startLevel(i); this.frames(1, .4);
        if (overlay) { find(t("ok")).click(); this.frames(1); }
        const path = [];
        for (const [id, dr, dc] of solutions[i]) {
          const b = beds.find(b => b.id === id);
          if (input === "drag") {
            const [r, c] = bedCells(b)[0], x = gx + (c + .5) * cell, y = gy + (r + .5) * cell;
            const send = (type, dx, dy) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 9, bubbles: true,
              isPrimary: true, clientX: x + dx * cell, clientY: y + dy * cell }));
            send("pointerdown", 0, 0); send("pointermove", dc, dr); send("pointerup", dc, dr);
          } else {
            const el = all().find(el => el.control.bed === b);
            check(el, "Missing bed " + id);
            el.click(); render();
            const d = ["Up", "Down", "Left", "Right"][wayOf(dr, dc)];
            if (input === "keys") key(el, "Arrow" + d);
            else find(d).click();
          }
          render(); this.checkAccessLabels();
          check(slides === path.length + 1, input + " level " + (i + 1) + " step " + (path.length + 1));
          path.push([snapshot(), guideIdx, guideRuns.length, undoStack.length]);
        }
        const saved = loadSave();
        check(overlay?.kind === "win" && !catsLeft && saved.stars[i] === overlay.stars, "Missing saved win");
        if (input !== "drag") check(live.textContent.includes("star"), "Silent win");
        return JSON.stringify([path, saved.stars, saved.perfect, saved.pu, saved.coins, saved.purr, saved.stats, saved.spot],
          (key, value) => key === "seed" ? undefined : value);
      };
      for (const i of [0, 1, 50, 100]) {
        const normal = run(i, "drag");
        for (const input of ["keys", "directions"]) check(normal === run(i, input), input + " differs on level " + (i + 1));
      }
      const dims = [W, H];
      try {
        W = 844; H = 390;
        check(run(1, "drag") === run(1, "keys"), "Different landscape win");
        startLevel(50); this.closeStartCard();
        aim = "treat"; render(); this.checkAccessLabels();
        const targets = new Set(buttons.filter(b => b.targetBed).map(b => b.targetBed));
        const choices = all().filter(el => el.control.bed);
        check(targets.size && targets.size === choices.length && choices.every(el => targets.has(el.control.bed)), "Different helper targets");
        key(choices[0], "Escape"); render();
        check(!aim && !usedPowerup && !overlay, "Escape spent a helper");
      } finally { [W, H] = dims; layout(); }
      this.reset(this.emptySave(), true);
      S.setup = true; S.xmasGift = xmasYear;
      startLevel(0); render();
      find("Describe board").click();
      check(live.textContent.includes("Row 1") && !live.textContent.includes("Row 2") && live.textContent.includes("cat"), "Board summary");
      for (let r = 2; r <= 4; r++) {
        render(); find("Next row").click();
        check(live.textContent.startsWith("Row " + r + "."), "Missing row " + r);
      }
      render(); find("Done reading").click(); render();
      const bed = all().find(el => el.control.bed);
      bed.click(); render(); key(bed, "ArrowUp"); render();
      check(!slides && !undoStack.length && live.textContent.includes("edge"), "Blocked move");
      key(bed, "ArrowDown"); render();
      check(slides === 1 && document.activeElement === bed, "Lost bed focus");
      find("Undo").click(); render();
      check(!slides && !undoStack.length, "Keyboard Undo");
      bed.focus(); key(bed, "ArrowDown"); render();
      key(bed, "Escape"); render();
      check(paused && document.querySelector('#access [role="dialog"]') && !all().some(e => e.control.bed), "Pause dialog");
      window.gameBack(); render();
      check(!paused && !overlay && slides === 1 && document.activeElement.control?.bed === beds[0], "Resume focus");
      aim = "treat"; render(); window.gameBack(); render();
      check(!aim && !overlay && !usedPowerup, "Back spent a helper");
      window.gameBack(); render(); find(t("home")).click(); render();
      check(S.spot.board.slides === 1 && !window.gameBack(), "Home or spot lost");
      const before = saveBody(S);
      askBuy({ price: 1, name: "Bow", pic: ["hat", "bow"] }, () => { throw new Error("Back accepted a purchase"); });
      render(); window.gameBack(); render();
      for (const card of [{ got: freshSave() }, { choices: [S, freshSave()] }]) {
        overlay = { kind: "loadsave", at: time - 1, t: 1, delay: 0, ...card };
        render(); this.checkAccessLabels(); window.gameBack(); render();
        check(!overlay && saveBody(S) === before, "Back changed a save");
      }
      const gear = find(t("settings"));
      const observer = typeof MutationObserver !== "undefined" && new MutationObserver(() => {});
      if (observer) {
        observer.observe(document.getElementById("access"), { subtree: true, childList: true, attributes: true, characterData: true });
        this.frames(3);
        check(!observer.takeRecords().length, "Unchanged screen updated its controls");
        observer.disconnect();
      }
      gear.click(); render(); all().find(el => el.getAttribute("aria-label").startsWith("Music")).click(); this.frames(1, .4);
      window.gameBack(); render();
      check(overlay?.kind === "settings", "Back skipped Settings");
      window.gameBack(); render();
      check(document.activeElement === gear || document.activeElement.getAttribute("aria-label") === t("settings"), "Lost Settings focus");
      goTab("mycat"); render(); nameInput.focus(); window.gameBack();
      check(screen === "mycat" && document.activeElement !== nameInput, "Back did not close the keyboard first");
      window.gameBack(); render();
      check(screen === "home", "Back from My cat");
      openShop(); render();
      if (shopBox.max) {
        find("More items").click(); render();
        check(S.shop.scroll[S.shop.filter] > 0 && find("Previous items"), "Shop paging");
      }
      window.gameBack(); render();
      openChapters(); render();
      find("More chapters").click(); render();
      check(chapScroll > 0 && find("Previous chapters"), "Chapter paging");
      window.gameBack(); render();
      check(screen === "levels", "Back skipped Levels");
    },
    accessMotion() {
      const media = window.matchMedia;
      try {
        for (const matches of [true, false]) {
          window.matchMedia = query => ({ matches: matches && query === "(prefers-reduced-motion: reduce)" });
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem(SAVE_KEY + ".good");
          localStorage.removeItem(bestKey);
          S = loadSave();
          if (S.calm !== matches || unpackSave({ setup: true, stars: {}, coins: 60 }).calm) return "Motion default changed an old save";
          flipSetting("calm")();
          if (loadSave().calm === matches || readCode(makeCode()).calm === matches) return "Settings lost to system motion";
        }
      } finally { window.matchMedia = media; }
      // Sample the felt away from the chevron. A warm tint has less blue
      // than the bare tile, so a second dip would be a second flash.
      this.reset(this.emptySave());
      startLevel(700);
      const r = oneway.findIndex(row => row.some(v => v >= 0)), c = oneway[r].findIndex(v => v >= 0);
      const sample = age => {
        arrowT[r * cols + c] = time - age;
        drawBoardSurface(look(), cols * cell, rows * cell);
        return ctx.getImageData(Math.floor((gx + (c + .25) * cell) * cv.width / W),
          Math.floor((gy + (r + .25) * cell) * cv.height / H), 1, 1).data[2];
      };
      const tint = Array.from({ length: 18 }, (_, i) => sample(i / 30));
      if (tint[0] >= tint[17] || tint.some((v, i) => i && v < tint[i - 1])) return "Arrow flickered";
      S.calm = true;
      if (sample(0) !== sample(.45)) return "Calm arrow changed";
    },
  });
  /* ----- UI rescore: live controls, reading order and compact layouts ----- */
  Object.assign(playChecks, {
    uiRescore() {
      const original = [W, H, safeArea, save];
      const check = (ok, why) => { if (!ok) throw Error(why); };
      const all = () => Array.from(document.querySelectorAll("#access button"));
      const find = name => all().find(el => el.control.label === name);
      const live = document.getElementById("spoken");
      const draw = () => { render(); render(); this.checkAccessLabels(); };
      const size = (w, h, t = 0, b = 0) => { W = w; H = h; safeArea = () => ({ t, b }); layout(); };
      const keys = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
      const touch = () => document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" }));
      const walk = () => {
        draw();
        for (const list of [buttons, all().map(el => el.control)]) list.forEach((b, i) => {
          const min = (b.bed || b.target) && rows === 8 ? 44 : 48;
          check(b.x >= -.01 && b.y >= -.01 && b.x + b.w <= W + .01 && b.y + b.h <= H + .01 &&
            b.w >= min - .01 && b.h >= min - .01, b.label + " out of bounds or too small");
          for (const a of list.slice(0, i)) check(a.x + a.w <= b.x + .01 || b.x + b.w <= a.x + .01 ||
            a.y + a.h <= b.y + .01 || b.y + b.h <= a.y + .01, a.label + " overlaps " + b.label);
        });
      };
      try {
        this.reset(this.emptySave(), true); save = () => {};
        Object.assign(S, { setup: true, firstPlay: false, peekGift: true, timer: true, twists: TWISTS.map((_, i) => i) });
        S.pu.peek = S.pu.bell = 2;
        touch(); size(390, 844, 47, 34); startLevel(717); walk();
        check(!all().some(e => e.control.tool), "Toolbar shown for touch");
        keys(); timeLeft = L.time * .5 + 1; draw();
        const meter = all().find(e => e.control.id === "meter");
        meter.focus(); timeLeft -= 4; draw();
        check(document.activeElement === meter && meter.control.label.includes(clock(timeLeft)) &&
          meter.control.label.includes("2 stars") && live.textContent.includes("2 stars"), "Stale timer");
        meter.click(); draw(); check(overlay?.kind === "stars", "Timer could not open stars");
        goBack(); draw();
        usePeek(); draw();
        check(peeking() && live.textContent.includes("Peek"), "Peek not announced");
        for (const [r, c] of L.blankets) if (floorCats[r][c]?.hidden)
          check(live.textContent.includes("row " + (r + 1) + " column " + (c + 1)), "Missing blanket position");
        useBell(); draw(); check(live.textContent.includes("opened"), "Silent Bell");
        aim = "hint"; walk();
        check(document.activeElement.control?.bed && all().every(e => e.control.target || e.control.tool) &&
          find("Describe board") && find("Cancel Hint"), "Wrong focus during Hint");
        find("Cancel Hint").click(); draw();
        all().find(e => e.control.bed).click(); walk();
        check(find("Up") && find("Right"), "Direction keys missing");
        overlay = { kind: "rules", delay: 0, t: 1 }; draw();
        find("Next page").click(); draw();
        check(live.textContent.includes("Page 2") && live.textContent.includes(overlay.detail), "How to play page");
        go("home"); draw(); find("Settings").click(); draw();
        all().find(e => e.control.id === "setting1").click(); S.music = true; S.track = 2; draw();
        goBack(); draw(); check(document.activeElement.control?.id === "setting1", "Lost music focus");
        S.music = false; S.setup = false; go("mycat"); draw();
        const order = () => Array.from(nameInput.parentNode.children);
        check(order().includes(find("Start playing")) && order().indexOf(nameInput) < order().indexOf(find("Start playing")), "Name after Start");
        S.setup = true; go("backup"); showCode = true; draw();
        check(codeBox.nextSibling === find("Copy backup code") && restoreBox.nextSibling === find("Restore"), "Code field order");
        touch(); size(320, 568); S.textSize = 2;
        go("levels"); page = 48; S.stars[1200] = 3; S.perfect[1200] = true; walk();
        check(find("Level 1201, 3 stars") && S.perfect[1200] === true, "Perfect should stay saved under Stats");
        check(chapterName(24) !== chapterName(53) && t("h_swipe")[1].includes("Tap Swipe"), "Ambiguous labels");
        S.stats.time = 1800600; check(statsLayout().cols === 1, "Crowded stats");
        for (const [w, h, t, b] of [[320, 568, 0, 0], [390, 844, 47, 34], [820, 1180, 24, 20], [750, 390, 0, 21]]) {
          size(w, h, t, b);
          LEVELS.forEach((level, i) => {
            const board = boardLayout(i, { t, b });
            check(!board.turn && board.size >= (level.rows === 8 ? 44 : 48), "Small board " + (i + 1));
          });
        }
        size(320, 320); delete S.spot; go("home"); walk();
        check(menuScroll && buttons.some(b => b.label.startsWith("Play level")), "Hidden Play");
        startLevel(135, false, false, true); overlay = null; walk();
        check(turnPrompt() && find("Home"), "Square prompt");
        go("shop"); shopFilter("hat"); S.shop.scroll.hat = 264; keys(); walk();
        find("More items").click(); walk();
        check(buttons.some(b => b.y >= shopBox.y - menuScroll.offset && b.h > 70), "No full Shop item");
        go("chapters"); chapScroll = 0; toast(t("save_remind")); walk();
        find("More chapters").click(); walk();
        check(find("Where I am") && chapScroll > 0, "Chapter paging under reminder");
        toastMsg = null;
        touch(); size(320, 568); go("room"); decorating = true; roomFit = 1; walk();
        check(find("Decorate Window view") && find("Decorate Window sill"), "Separate window spots");
        openPicker("bed"); overlay.at = time - 1; walk(); find("Preview").click(); walk();
        check(find("Back to items") && roomAt.oy + RH * roomAt.k < H - 60, "Bed preview hidden");
      } finally { touch(); [W, H, safeArea, save] = original; layout(); }
    },
  });
  /* ----- end ACCESS ----- */
  /* ----- Progress, introductions and controls together ----- */
  Object.assign(playChecks, {
    firstVisits(solutions) {
      const year = xmasYear;
      const expect = kind => {
        this.frames(2, .5);
        if (overlay?.kind !== kind) throw Error("Expected " + kind + ", saw " + overlay?.kind);
        window.gameBack(); this.frames(3, .5);
        if (overlay) throw Error("Unexpected second card " + overlay.kind);
      };
      try {
        showSavedGame(); this.frames(1);
        if (screen !== "mycat" || overlay) return "missing cat choice";
        xmasYear = 2026;
        buttons.find(b => b.label === t("start")).onTap();
        if (!S.firstPlay || levelIndex || overlay || screen !== "game") return "first board";
        const why = this.replay(0, solutions[0], false);
        if (why || S.firstPlay) return why || "outfits stayed hidden";
        goHome(); expect("gift");
        startLevel(25);
        if (overlay) return "rule after gift";
        const again = this.replay(1, solutions[1], false);
        if (again) return again;
        goHome(); expect("choose");
        if (!loadSave().shapesSeen) return "repeated shape offer";
        this.reset(this.fullSave());
        S.xmasGift = xmasYear; S.shapes = false;
        showSavedGame(); expect("keepsakes");
        if (!loadSave().keepsakesSeen || S.shapesSeen) return "skipped an introduction";
        this.reset(this.emptySave());
        startLevel(25); expect("twist");
        paused = true; overlay = { kind: "pause", delay: 0, t: 1 };
        overlay = { kind: "rules", prev: overlay, delay: 0, t: 1 };
        this.frames(1); window.gameBack();
        if (overlay?.kind !== "pause" || !paused) return "rules skipped Pause";
        window.gameBack();
        paused = true; overlay = { kind: "stars", delay: 0, t: 1 };
        expect("stars");
        if (paused) return "stars did not resume play";
      } finally { xmasYear = year; }
    },
    chapterHandoff(solutions) {
      const why = this.replay(24, solutions[24], false);
      if (why) return why;
      leaveResult(overlay, () => startLevel(25));
      if (overlay?.kind !== "note") return "missed chapter note";
      closeNote();
      if (overlay || levelIndex !== 25 || !newRules.includes("rail") || inlineRule !== "rail") return "stacked rule or missing Pause dot";
      const next = this.replay(25, solutions[25], false);
      if (next) return next;
      startLevel(26);
      if (overlay || !seenCard("rail")) return "inline rail lesson repeated or lost";
      startLevel(27);
      if (overlay || !seenCard("rail")) return "repeated lesson";
    },
    resumeRescue(solutions) {
      const fail = this.trapCheck();
      if (fail) return fail;
      const reload = () => { saveProgress(); S = loadSave(); resumeSpot(); };
      paused = true; this.frames(2, 2); paused = false;
      reload();
      if (avoid?.r !== 1 || avoid.c !== 2 || !rescued.size) return "missing rescue marker";
      doStep(beds[2], 0, -1); this.settleSearch(); render();
      if (!overlay?.suggestion) return "forgot a repeated mistake";
      buttons[1].onTap(); reload();
      if (!freeGuideActive() || usedPowerup || guideRuns.length !== 1) return "missing free move";
      const i = [...window.REORDERED_LEVELS][0] - 1;
      startLevel(i, false, false, true); this.closeStartCard();
      const [id, dr, dc] = solutions[i][0];
      doStep(beds.find(b => b.id === id), dr, dc);
      const board = boardStamp();
      reload();
      if (S.spot?.version !== 2 || boardStamp() !== board || slides !== 1) return "wrong board revision";
    },
    smallPhoneCombo(solutions) {
      const dims = [W, H];
      try {
        W = 320; H = 568;
        for (const calm of [false, true]) {
          this.reset(this.emptySave(), calm);
          startLevel(14); this.frames(1, 2);
          for (const [id, dr, dc] of solutions[14].slice(0, 6)) {
            doStep(beds.find(b => b.id === id), dr, dc); this.frames(1, .12);
          }
          const p = popups[0], lane = p && comboLane(p);
          if (!lane || lane.side === "above" || lane.y < gy) return "missing combo beside the bed";
          const [x, y] = bedCenter(p.bed, gx + p.bed.c * cell, gy + p.bed.r * cell);
          if (Math.abs(lane.x - x) > cell * 1.5 || Math.abs(lane.y - y) > cell * 2 ||
              lane.rise > (calm ? 0 : cell * .4)) return "distant combo";
        }
      } finally { [W, H] = dims; layout(); }
    },
  });
  /* ----- Rescore: play, guidance and rewards ----- */
  Object.assign(playChecks, {
    paidGuideReplay() {
      startLevel(3);
      useHint(); hintBed(beds[0], "hint"); this.settleSearch();
      if (!paidGuideActive() || S.pu.hint !== 2) return "missing paid Hint";
      goHome(); resumeSpot();
      const guide = guideRuns;
      useHint(); hintBed(beds[0], "hint"); this.settleSearch();
      if (guideRuns !== guide || aim || S.pu.hint !== 2) return "charged twice after Continue";
      startLevel(1225, false, false, true); this.closeStartCard();
      const plan = this.chooseRoute("hint", beds[2]);
      if (!plan.wait || plan.path[0][0] === 2 || S.pu.hint !== 2 || usedPowerup) return "substitute without consent";
      confirmRoute(plan);
      if (!paidGuideActive() || S.pu.hint !== 1 || guideRuns[0].bed !== plan.path[0][0]) return "wrong substitute";
      useHint(); hintBed(beds[2], "hint");
      if (aim || thinking || S.pu.hint !== 1) return "duplicate locked Hint";
    },
    reversiblePurrsAndRescue(solutions) {
      startLevel(3);
      const amounts = [];
      for (const [id, dr, dc] of solutions[3].slice(0, 4)) {
        amounts.push(bonusPurrs); pushUndo(snapshot()); doStep(beds.find(b => b.id === id), dr, dc);
      }
      if (!bonusPurrs) return "missing combo";
      saveProgress(); resumeBoard(loadSave().spot);
      while (amounts.length) { undo(); if (bonusPurrs !== amounts.pop()) return "extra combo credit"; }
      startLevel(500, false, false, true); this.closeStartCard();
      const b = beds[2];
      doStep(b, -1, 0); doStep(b, 0, 1); pushUndo(snapshot());
      doStep(b, 0, -1);
      for (let i = 0; i < 31; i++) { doStep(b, 1, 0); doStep(b, -1, 0); }
      this.settleSearch();
      if (!stuck || lastSafe?.slides !== 2) return "long drag lost last safe drag start";
      goBackSafe();
      if (slides !== 2) return "wrong rescue";
    },
    earlyAndLaterWins(solutions) {
      startLevel(0);
      if (bedAtPoint(gx + 1.5 * cell, gy + 1.5 * cell)) return "empty square grabbed a bed";
      S.stars[0] = 3; S.twists = [];
      const pick = dailyIndex();
      if (![2, 3].includes(pick) || dailyIndex() !== pick) return "tutorial repeated or Daily changed";
      startLevel(pick, true);
      for (const [id, dr, dc] of solutions[pick]) doStep(beds.find(b => b.id === id), dr, dc);
      if (!overlay.daily || !overlay.jarLesson || !seenCard("jar") || S.stars[pick] || S.perfect[pick] || overlay.coins !== 41) return "Daily advanced campaign or missed jar";
      const lines = winNews({ unlocked: "b", chest: true, purr: { gifts: ["hint"] }, newChain: 12, roll: true });
      if (!lines[0].includes("Navy") || !lines[1].includes("Chest") || !lines[1].includes("Hint")) return "hidden win news";
      introduced = S; startLevel(25);
      if (overlay || inlineRule !== "rail") return "late rail lesson";
      S.twists = TWISTS.map((_, i) => i);
      for (const calm of [false, true]) {
        S.calm = calm;
        const why = this.replay(1225, solutions[1225], false);
        if (why) return why;
        const coins = S.coins;
        update((calm ? 0 : LEAVE) + .05); render();
        if (leaving.length || overlay.delay < .94 || overlay.t || buttons.length) return "covered picture";
        skipReward(overlay); render();
        if (overlay.delay || S.coins !== coins || !buttons.length) return "picture skip";
      }
    },
    chapterPrints() {
      const prints = new Set();
      for (let i = 1225; i < 1250; i++) if (LEVELS[i].picture === "heart") {
        startLevel(i, false, false, true); this.closeStartCard(); render();
        const motif = boardArt.details.find(item => item.print === "heart");
        if (!motif?.dye) return "missing heart at " + (i + 1);
        prints.add(motif.dye.join() + motif.pattern);
      }
      if (prints.size !== 21) return "repeated chapter 50 print";
    },
    gateNoticeLane(solutions) {
      const dims = [W, H];
      try {
        W = 320; H = 568;
        startLevel(1225); this.closeStartCard();
        const [id, dr, dc] = solutions[1225][0];
        pushUndo(snapshot()); doStep(beds[id], dr, dc);
        pointToGate(floorCats[5][1]); this.frames(1, .3);
        const notice = buttons.find(b => b.notice);
        if (!notice || notice.y + notice.h > gy - 12 || !buttons.some(b => b.onTap === requestRestart) ||
            !buttons.some(b => b.label?.startsWith("Stars and treasure"))) return "notice blocked controls";
        press = { x: 73, y: 32, overlay }; release();
        if (slides) return "blocked Undo";
      } finally { [W, H] = dims; layout(); }
    },
  });
  /* ----- Joined game: checkpoints, reward timing and save-choice focus ----- */
  Object.assign(playChecks, {
    joinedCheckpoint() {
      const old = freshSave();
      delete old.daily.borrowed;
      if (unpackSave(old, null).daily.borrowed !== false || readCode(makeCode()).daily.borrowed !== false)
        return "missing Daily default";
      S.pu.hint = 0;
      startLevel(75); this.closeStartCard(); usePeek();
      const plan = this.chooseRoute("hint", beds[0]), coins = S.coins, spent = S.spent;
      confirmRoute(plan); update(1.25);
      S = loadSave(); resumeSpot();
      if (!paidGuideActive() || peekLeft !== 3.75 || S.pu.peek !== 1) return "lost helper checkpoint";
      aimRoute("hint"); update(4);
      const disk = loadSave();
      if (aim || !plan.cost || disk.spent !== spent + plan.cost || disk.coins !== coins - plan.cost ||
          disk.spot.peekLeft || !disk.spot.hint || disk.spot.teaching) return "incorrect charge or expired Peek";
    },
    joinedFinale(solutions) {
      const original = { ...sfx }, notes = [];
      try {
        for (const id of ["finish", "win", "cascade", "star"]) sfx[id] = n => notes.push([id, n]);
        S.twists = TWISTS.map((_, i) => i);
        for (const calm of [false, true]) {
          S.calm = calm;
          const why = this.replay(1225, solutions[1225], false);
          if (why) return why;
          overlay.party = true;
          update(overlay.delay - .01);
          if (notes.length !== 1 || notes[0][0] !== "cascade") return "picture covered by a second finale";
          update(1); update(1);
          if (notes.slice(1).map(([id, i]) => id + i).join() !== (calm ? "star2" : "star0,star1,star2"))
            return "incorrect picture chimes";
          notes.length = 0;
        }
        S.calm = false;
        const why = this.replay(0, solutions[0], false);
        if (why) return why;
        time += .31; update(.31);
        if (notes.length !== 1 || notes[0][0] !== "finish" || Math.abs(notes[0][1] - .65) > 1e-6)
          return "ordinary finish moved";
      } finally { Object.assign(sfx, original); }
    },
    joinedSaveFocus() {
      const all = () => [...document.querySelectorAll("#access button")];
      const find = name => all().find(el => el.control.label === name);
      const draw = () => { render(); render(); this.checkAccessLabels(); };
      try {
        S.setup = true;
        const before = saveBody(S);
        overlay = { kind: "loadsave", choices: [S, { ...S, coins: 1 }], delay: 0, t: 1, at: time - 1 };
        draw();
        if (all().filter(el => el.control.label === "Decide later").length !== 1) return "duplicate choice exit";
        find("Export").click(); draw();
        if (codeBox.nextSibling !== find("Back")) return "code outside dialog";
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", cancelable: true }));
        if (document.activeElement !== codeBox) return "Tab missed backup code";
        goBack(); goBack(); draw();
        if (document.activeElement !== find("Export")) return "lost Export focus";
        goBack(); draw();
        if (overlay || saveBody(S) !== before) return "Back chose a save";
        const choices = Array.from({ length: 6 }, (_, i) => ({ ...S, coins: i }));
        overlay = { kind: "loadsave", choices, delay: 0, t: 1, at: time - 1 };
        const reached = new Set();
        for (let i = 0; i < choices.length; i++) {
          draw();
          if (!cardScroll?.row || cardScroll.offset % cardScroll.row) return "partial recovery row";
          for (const b of buttons) if (/^(Keep current|Reopen game)/.test(b.label)) reached.add(b.label);
          if (!find("Scroll down")) break;
          find("Scroll down").click();
        }
        if (reached.size !== choices.length || !find("Scroll up")) return "unreachable recovery copy";
        goBack(); draw();
      } finally { document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" })); }
    },
  });
  /* ----- Make a cat and Goodnight card ----- */
  Object.assign(playChecks, {
    makerAndCard() {
      this.reset(this.emptySave(), true);
      S.setup = true; S.hats = ["bow"]; S.necks = ["scarf"];
      const check = (ok, msg) => { if (!ok) throw Error(msg); };
      const draw = () => { gameAccess.invalidate(); render(); this.checkAccessLabels(); };
      const tap = label => {
        draw();
        const b = buttons.find(b => b.label === label);
        check(b, screen + " missing " + label);
        b.onTap();
      };
      go("mycat"); tap("Make a cat"); tap("Black"); tap("Next choice"); tap("Siamese points");
      tap("Surprise me"); tap("Undo last change");
      check(maker.q.fur === "Black" && maker.q.pattern === "Siamese", "undo");
      tap("Start over"); check(sameValue(maker.q, maker.start), "reset");
      tap("Undo last change");
      makerInput.value = "abcdefghijkl".slice(0,11) + "🐾extra"; makerTyping(); tap("Save");
      const k = S.hero;
      check(catName(k) === "abcdefghijk🐾" && catOpen(k) && CAST.every(c => skin(c) === c), "name, hero or puzzle");
      pickHat("bow"); pickWear("neck","scarf");
      S.mem[0] = [madeCat(k),catName(k),S.hat,S.neck];
      pickCat("k"); pickCat(k);
      check(S.hat === "bow" && S.neck === "scarf", "outfit");
      for (const from of ["mycat","album"]) {
        go("home"); tap(from === "mycat" ? "Cats" : "Album"); tap("Goodnight card"); tap("Next line"); draw();
        check(night.picture.width === 1080 && night.picture.height === 1350 && night.words === nightLines[1], "card");
        makerInput.value = "Sleep well"; makerTyping(); draw();
        check(night.words === "Sleep well" && homeScreenPhone({standalone:true,userAgent:"iPhone"}), "message or fallback");
        makerBack(); check(screen === from,"return");
      }
      for (S.roomView of [0,1,2]) { go("room"); draw(); go("home"); draw(); }
      drawResultCat(90,90,k,1,true,.5,3);
      go("mycat"); tap("Edit cat"); tap("White"); tap("Save");
      check(madeCat(k).fur === "White" && S.mem[0][0].fur === "Black", "chapter coat changed");
      tap("Edit cat"); tap("Delete"); tap("Keep cat"); tap("Delete"); tap("Delete cat");
      const backup = readCode(makeCode());
      check(!madeCat(k) && backup.catGone.includes(k) && backup.mem[0][0].fur === "Black", "delete or backup");
      tap("Undo");
      check(S.hero !== k && madeCat(S.hero).fur === "White" && S.neck === "scarf", "undo deletion");
      for (let i=1;i<6;i++) { openMaker(); saveMaker(); }
      openMaker();
      check(screen === "mycat" && Object.keys(S.ownCats).length === 6 && S.coins === 60, "free limit");
    },
    coatContrast() {
      // Every distinct face palette. Paws, tail and chest never change face paint.
      for (const key of HEROES) {
        const C = coatSpec(key);
        if (coatRegion(C,"body").color !== CATS[key].fur || C.name !== CATS[key].name) return key;
      }
      for (const fur of makerOptions.fur) for (const pattern of makerOptions.pattern) {
        const colors = secondFurs({fur,pattern});
        for (const second of colors.length ? colors : [""]) for (const eyes of makerOptions.eyes)
          for (const nose of makerOptions.nose) for (let flags=0;flags<8;flags++) {
            const q = {fur,pattern,second,eyes,nose,cheeks:!!(flags&1),chin:!!(flags&2),freckle:!!(flags&4)};
            const C = coatSpec(q), rim = contrast(C.face,coatRim);
            const mask = C.mark === "points", tux = C.mark === "tux";
            const eyeGrounds = [C.base], mouthGrounds = [mask || tux ? C.light : C.base];
            if (mask || ["patches","tortie","cow"].includes(C.mark)) eyeGrounds.push(C.patchA);
            if (C.mark === "tortie") { eyeGrounds.push(C.patchB); mouthGrounds.push(C.patchA,C.patchB); }
            if (q.chin) mouthGrounds.push("#FFFFFF");
            const eye = C.eyes.every(iris => contrast(iris,C.face) >= 4.5) &&
              eyeGrounds.every(bg => (C.rim ? rim : contrast(bg,C.face)) >= 3);
            const mouth = mouthGrounds.every(bg => (C.mouthRim ? rim : contrast(bg,C.face)) >= 3);
            const snout = C.nose === C.face ? mouth : contrast(C.nose,C.face) >= 3;
            if (!eye || !mouth || !snout) return JSON.stringify(q);
          }
      }
    },
  });
  /* ----- Clarity for returning players ----- */
  Object.assign(playChecks, {
    steadyHelpersAndRestart(solutions) {
      S.twists = TWISTS.map((_, i) => i); S.peekGift = true; S.pu.peek = 0;
      startLevel(1464); render();
      const seats = () => buttons.filter(b => [useHint, useTreat, useSwipe, useBell].includes(b.onTap)).map(b => b.x + b.w / 2).join();
      const before = seats();
      if (!before || !buttons.some(b => b.label === "Peek, 5 coins")) return "missing helper price";
      for (const row of floorCats) for (const cat of row) if (cat) cat.hidden = false;
      setGuide(runsOf(solutions[1464].slice(0, 1)), true); render();
      if (buttons.some(b => b.onTap === usePeek)) return "exhausted Peek still live";
      setGuide([]); render();
      if (before !== seats()) return "helpers moved";
      startLevel(2, false, false, true);
      for (const [id, dr, dc] of solutions[2]) {
        doStep(beds.find(b => b.id === id), dr, dc);
        if (catsLeft < levelCats) break;
      }
      const stamp = boardStamp();
      requestRestart();
      if (overlay?.kind !== "restart" || slides >= 5) return "a tuck needs confirmation";
      restartLevel(); this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot(); undo();
      if (boardStamp() !== stamp) return "Continue lost restart undo";
      startLevel(101, false, false, true); this.closeStartCard();
      if (doStep(beds[2], 1, 0) || obstruction?.r !== 2 || obstruction.c !== 3) return "wrong blocking cat";
      const gate = hintTarget(beds[2]);
      if (gate?.r !== 2 || gate.c !== 4) return "Hint missed gate";
    },
    gentleRecovery() {
      S.timer = true; startLevel(2);
      for (let i = 0; i < 3; i++) {
        timeLeft = 0; finish("lose", 0); render();
        if (!buttons.some(b => b.label === "Go on without the timer") || freePawReady() !== (i === 2)) return "timer choices";
        if (i < 2) startLevel(2);
      }
      const bank = S.coins, stock = S.pu.treat;
      offerFreeTuck(); this.settleSearch();
      if (!overlay?.free || overlay.cost || !S.timer || attemptTimer) return "free preview or timer";
      confirmRoute(overlay); while (assist) assistStep();
      if (S.coins !== bank || S.pu.treat !== stock || !usedPowerup || catsLeft >= levelCats || freePawReady()) return "free tuck";
      undo(); requestRestart();
      if (readCode(makeCode()).pawHelp[2] !== 4 || freePawReady()) return "second free Paw";
    },
    roomGoalsAndRewards() {
      S.setup = true; openShop(); shopFilter("sets");
      const sets = shopList("sets").filter(bedroomSet);
      if (sets.length !== 2) return "missing bedroom sets";
      for (const q of sets) {
        if (q.parts.length !== 6 || new Set(q.parts.map(p => p.item.spot)).size !== 6) return "missing set pieces";
        pinGoal(q);
        if (readCode(makeCode()).shop.goal !== q.id || pinnedItem()?.id !== q.id) return "lost goal";
        const first = q.parts[0];
        S.room.own.push(first.id);
        if (shopPrice(q) !== 1800 - first.item.price) return "set credit";
        S.coins = 1800; shopAction(q.id); buyYes(); shopAction(q.id);
        const copy = readCode(makeCode());
        if (pinnedItem() || q.parts.some(p => !copy.room.own.includes(p.id) || copy.room.put[p.item.spot] !== p.id)) return "set backup";
        shopAction(q.id);
        if (q.parts.some(shopUsing)) return "remove set";
      }
      S.daily.last = "2020-01-01"; S.gift.day = 4;
      if (!markDaily() || S.gift.day !== 5 || markDaily()) return "missed gift day";
      const random = Math.random;
      try {
        Math.random = () => { throw new Error("random gift"); };
        for (let i = 1; i <= 7; i++) if (!Object.values(rollGift(i)).some(Boolean)) return "empty gift";
      } finally { Math.random = random; }
      for (let i = 0; i < 25; i++) S.stars[i] = 3;
      openChest(0); const preview = overlay, coins = S.coins;
      if (preview.kind !== "treasure" || !preview.item || preview.coins !== 300 || !chestReady(0)) return "unknown chest";
      claimChest(preview); claimChest(preview);
      if (S.coins !== coins + 300 || !S.hats.includes(preview.item[1])) return "wrong chest";
      S.stars[1199] = S.stars[1224] = S.stars[699] = 1; S.notes = [48];
      openAlbum(); render();
      if (latestNote() !== 47 || !buttons.some(b => b.label.includes("Chapter 48,") && b.label.includes("unread"))) return "unread note buried";
      S.notes.push(47, 27, 0);
      if (latestNote() !== 48) return "latest note";
      go("home"); openKeepsakes(); render();
      buttons.find(b => b.label === "Music box, visit Bedroom").onTap();
      if (screen !== "room" || S.roomView || overlay?.focus !== "s_music") return "keepsake destination";
    },
  });
  /* ----- Shared maker, wardrobe and chapter labels ----- */
  Object.assign(playChecks, {
    joinedCatAndGoal() {
      S.setup = true; S.firstPlay = false; S.shop.goal = "wizard";
      const id = "cat-abcdef0";
      S.hero = id; S.ownCats[id] = cleanCoat({ ...makerStart, fur: "Grey", pattern: "Cow spots" });
      S.hats = ["bow"]; S.hat = "bow";
      const copy = readCode(makeCode());
      if (copy.shop.goal !== "wizard" || copy.hero !== id || copy.ownCats[id].fur !== "Grey" ||
          coatName(id) !== "Gray" || coatSpec(id).mark !== "cow") return "coat or goal lost";
      if (chapterTitle(24) !== "Window Seat" || chapterTitle(53) !== "Window Seat") return "repeated chapter number";
      go("mycat"); render();
      buttons.find(b => b.label === "Outfits").onTap(); render();
      const action = word => buttons.find(b => b.label === word + " " + t("hat_bow"));
      if (!action("Take off")) return "missing outfit action";
      action("Take off").onTap(); render();
      if (S.hat || !action("Wear")) return "outfit toggle";
      go("home"); render();
      if (!buttons.includes(homeUI.today) || buttons.includes(homeUI.week)) return "Home actions";
      homeUI.today.onTap(); render();
      if (!buttons.some(b => b.label.includes("Wizard hat") && b.label.includes("more"))) return "pin missing from Today";
    },
  });
  /* ----- R2 PLAY: returning player, result controls and sound cues ----- */
  Object.assign(playChecks, {
    returnToChapter50(solutions) {
      const tap = b => {
        for (const type of ["pointerdown", "pointerup"]) cv.dispatchEvent(new PointerEvent(type,
          { pointerId: 35, isPrimary: true, clientX: b.x + b.w / 2, clientY: b.y + b.h / 2 }));
      };
      for (let i = 0; i < 1229; i++) S.stars[i] = 3;
      S.twists = TWISTS.map((_, i) => i);
      const why = this.replay(1225, solutions[1225], false);
      if (why || nextGoal() || winNews(overlay).includes(t("goal_gift1"))) return why || "replay promised a gift";
      this.frames(1, overlay.delay + .65);
      if (!rewardActive(overlay)) return "missed coin flight";
      if (!t("move_goal", 73).includes("or fewer") || !winNews({ gift: "peek" }).includes("+1 Peek")) return "ambiguous win text";
      tap(buttons.find(b => b.label === t("next")));
      if (overlay || levelIndex !== 1226) return "Next took two taps";
      // An already starred Continue board can be several places from her next gap.
      startLevel(1227);
      const step = ([id, dr, dc]) => doStep(beds.find(b => b.id === id), dr, dc);
      solutions[1227].slice(0, 4).forEach(step);
      goHome(); render();
      if (!homeUI.play.box.label.includes("replay 1228") || !homeUI.line.includes("1230")) return "unmarked Continue replay";
      tap(homeUI.play.box);
      if (slides !== 4 || !solutions[1227].slice(4).every(step) || overlay.coins !== 1) return "changed replay";
      this.frames(1, overlay.delay + .65);
      tap(buttons.find(b => b.label === "Play level 1230"));
      if (levelIndex !== 1229) return "missed first gap";
      startLevel(1225); restartLevel();
      if (!solutions[1225].every(step) || overlay.next != null || winNews(overlay).includes(t("goal_gift1"))) return "restart redirected an ordinary replay";
    },
    pawAndRules() {
      const words = [], original = label;
      try {
        S.twists = TWISTS.map((_, i) => i);
        S.hero = "cat-abcdef"; S.ownCats[S.hero] = cleanCoat(makerStart);
        startLevel(1225); this.closeStartCard();
        overlay = { kind: "rules", t: 1, delay: 0 }; render();
        if (!overlay.detail.includes("Home and in the rooms") || !layers.some(b => skin(b.color) === matchCat())) return "made cat on board";
        overlay = null;
        const left = S.pu.treat;
        this.chooseRoute("treat", beds[1]);
        label = (word, ...args) => { words.push(word); original(word, ...args); };
        this.frames(1, .4);
        if (!words.includes("Move this bed first. No cat yet.") || overlay.path[0][3] || overlay.count !== 1 ||
            S.pu.treat !== left || slides) return "no preview before spending Paw";
        if (t("st_perfect") !== "Perfect levels" || STICKERS.some(s => s.how.includes("powerup"))) return "album wording";
        overlay = null; doStep(beds[0], -1, 0); goHome(); startLevel(1226); render();
        if (!words.includes("Clear your steps in level 1226?")) return "replacement wording";
      } finally { label = original; }
    },
    returningHome() {
      const original = [W, H, safeArea, catCaption];
      try {
        const size = (w, h) => { W = w; H = h; safeArea = () => ({ t: 0, b: 0 }); layout(); render(); };
        for (let i = 0; i < 1225; i++) S.stars[i] = 3;
        S.coins = 3000; S.textSize = 2; S.names.k = "WWWWWWWWWWWW"; S.shop.goal = "bow";
        let space;
        catCaption = (name, w, weight) => { if (name === S.names.k) space = w; return original[3](name, w, weight); };
        size(390, 844);
        if (space !== W - 40 || homeUI.cat.label !== "Pet " + S.names.k) return "name over Daily or lost spoken name";
        for (const width of [667, 750]) {
          size(width, 375);
          homeUI.today.onTap(); render();
          const bow = buttons.find(b => b.label.includes("Bow")), chest = buttons.find(b => b.label.startsWith("Open chest"));
          if (chest.y + chest.h > bow.y || !buttons.some(b => b.label === t("daily"))) return "goal overlap";
          overlay = null;
        }
        S.textSize = 0; size(390, 844);
        openKeepsakes(); render();
        if (!overlay.detail.includes("earned these by playing") || !overlay.detail.includes("Tap one")) return "unexplained keepsakes";
        overlay = null; openShop(); shopFilter("bedroom"); shopSelect(shopList("bedroom").find(q => q.id === "moonlight")); render();
        buttons.find(b => b.label === "Pin to Home").onTap(); leaveShop(); render();
        homeUI.today.onTap(); render(); buttons.find(b => b.label.includes("Moonlight")).onTap(); render();
        if (S.shop.filter !== "bedroom" || shopSelection.id !== "moonlight") return "pin lost Bedroom";
        leaveShop(); size(844, 390); openComplete(); overlay.scroll = 999; this.frames(1, 1);
        const room = buttons.find(b => b.label === "Visit the room");
        if (!room || room.h < MIN_TAP || ![...document.querySelectorAll("#access button")].some(e => e.control === room)) return "unreachable room";
        room.onTap(); if (screen !== "room") return "wrong room link";
      } finally { [W, H, safeArea, catCaption] = original; layout(); }
    },
    promptAndTimer() {
      const panel = document.getElementById("spoken").parentNode;
      const info = () => Array.from(panel.children).find(el => el.id === "accessInfo").textContent;
      const find = name => Array.from(document.querySelectorAll("#access button")).find(el => el.control.label === name);
      try {
        openMaker(); changeMaker({ ...maker.q, fur: "Black" }); render();
        find("Back").click(); render();
        if (panel.getAttribute("aria-modal") !== "true") return "maker confirmation outside dialog";
        const keep = find("Keep editing");
        keep.focus(); keep.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        if (document.activeElement !== find("Leave")) return "Tab left confirmation";
        keep.click(); render();
        if (document.activeElement !== find("Back") || panel.hasAttribute("aria-modal")) return "lost Back";
        maker = null; S.timer = true; S.coins = S.pu.snooze = 0;
        startLevel(1225); this.closeStartCard(); finish("lose", 0); render();
        if (info().includes("Snooze") || !info().includes(t("need_bed", catsLeft)) ||
            !document.getElementById("spoken").textContent.includes(info())) return "false or missing loss announcement";
        S.coins = routePrice("snooze"); gameAccess.invalidate(); render();
        if (!info().includes("Snooze") || !info().includes(counted(S.coins, "coin"))) return "missing price";
      } finally { document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" })); }
    },
    busyArrival(solutions) {
      const old = { ...sfx };
      try {
        S.twists = TWISTS.map((_, i) => i);
        for (const dt of [.85, .2]) {
          const voices = [], calls = [];
          sfx.chorus = () => voices.push(slides);
          for (const key of ["tuck", "done", "tuckIn"]) sfx[key] = () => calls.push(key);
          startLevel(1264);
          for (const [id, dr, dc] of solutions[1264].slice(0, 14)) {
            calls.length = 0; time += dt;
            if (!doStep(beds.find(b => b.id === id), dr, dc)) return "level 1265";
            const f = leaving.at(-1)?.fills.at(-1);
            if (slides === 12 || slides === 14) {
              const solo = slides === 12;
              if (calls.join() !== (solo ? "" : "tuck,tuck,") + "tuck,done,tuckIn") return "missing protected cue";
              update(.15); if (f.t >= 1) return "early landing";
              update(.01); if (Math.abs(f.t - (solo ? 1 : .64)) > 1e-6) return "arrival timing";
            }
          }
          if (voices.join() !== (dt === .85 ? "" : "13")) return "chorus on wrong slide";
        }
      } finally { Object.assign(sfx, old); }
    },
    soundContacts() {
      const prev = [actx, sfxBuffers.purr, strokeVoice, strokeAtTime, roomSoundAt, wakeSound];
      const starts = [];
      try {
        let unlocked = 0;
        wakeSound = () => { if (!opening) unlocked++; };
        opening = { t: .1 };
        cv.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 2, isPrimary: true }));
        if (unlocked !== 1 || opening || press) return "opening swallowed audio gesture";
        S.music = true; S.track = CALM_MIX;
        overlay = { kind: "choose", what: "music", group: MUSIC_GROUPS[2], checkedDownloads: true, delay: 0, t: 1 };
        render();
        if (!overlay.detail.includes("Recorded. These recordings need downloading")) return "download warning on mix";
        const size = [W, H];
        try {
          W = 667; H = 375; layout(); render();
          if (cardScroll || buttons.filter(b => b.id?.startsWith("track")).length !== 6) return "clipped recordings";
        } finally { [W, H] = size; layout(); }
        overlay = null; S.music = false; S.sound = true;
        strokeVoice = null; strokeAtTime = roomSoundAt = -10; sfxBuffers.purr = {};
        actx = { state: "running", currentTime: 0, sampleRate: 44100,
          createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
          createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect() {} }),
          createBufferSource: () => ({ connect() {}, start() { starts.push(this.buffer); }, stop() {} }) };
        homeCat.enter = null; homeUpdate(.01); beanReact(homeCat.life, "mat", 1);
        for (let i = 0; i < 15; i++) homeUpdate(1 / 30);
        if (starts.length) return "scratch before pull";
        homeUpdate(1 / 30);
        if (starts.length !== 1) return "silent cushion";
        strokePurr(); strokePurr();
        if (starts.length !== 2 || starts[1] !== sfxBuffers.purr || strokeVoice.g.gain.value !== .045) return "buried stroke";
        actx.currentTime = 5; homeUpdate(.03);
        S.calm = true; roomSound("scratch"); strokePurr();
        S.calm = false; S.sound = false; roomSound("scratch"); strokePurr();
        if (starts.length !== 2) return "repeated, muted or Calm cue";
      } finally { [actx, sfxBuffers.purr, strokeVoice, strokeAtTime, roomSoundAt, wakeSound] = prev; }
    },
  });
  /* ----- SIMPLE navigation, layout and companion regressions ----- */
  Object.assign(playChecks, {
    simpleRoutes() {
      const prev = [W, H, safeArea, save];
      try {
        W = 390; H = 844; safeArea = () => ({ t: 47, b: 34 }); save = () => {};
        this.reset(this.emptySave(), true);
        S.setup = true; S.coins = 52000; S.shapesSeen = S.keepsakesSeen = true;
        for (let i = 0; i < 1225; i++) S.stars[i] = 3;
        rowScroll.decor = 0;
        S.gift.waiting = 1; S.shop.goal = "cap";
        const draw = () => {
          fade = 0; exitFrame = null;
          if (overlay) { overlay.t = 4; overlay.at = time - 4; }
          render();
        };
        // Walk real controls from Home. Count the feature button itself,
        // including filter choices, preview actions and the pause menu.
        function route(path, names) {
          goTab("home"); draw();
          const find = name => {
            const hit = buttons.find(b => b.label?.startsWith(name));
            if (!hit?.onTap) throw Error([...path, name].join(" > ") + " missing in " + buttons.map(b => b.label));
            return hit;
          };
          if (path.length + 1 > 3) throw Error("Too deep: " + path);
          for (const step of path) { activateButton(find(step)); draw(); }
          for (const name of names) find(name);
        }
        route([], ["Pet ", "Today · Open gift", "Play level 1226", "Levels · ", "Open shop", "Settings", "Cats", "Album", "Room"]);
        route(["Today"], ["Open gift", "Open chest", "Daily nap", "Nightcap", "Your keepsakes", "Level 1300", "Gift week"]);
        if (buttons.some(b => /Purr jar/.test(b.label))) return "empty jar in Today";
        S.keepsakesSeen = false; S.purr = 1;
        route(["Today"], ["Your keepsakes", "Purr jar · 1/100"]);
        S.keepsakesSeen = true; S.purr = 0;
        S.chests = Array.from({ length: 49 }, (_, n) => n);
        S.gift.waiting = 0; S.daily.last = todayKey(); S.shop.goal = "";
        route(["Today"], ["Level 1300"]);
        S.chests = []; S.shop.goal = "cap"; S.daily.last = "";
        route(["Cats"], ["Make a cat", "Bean", "More cats", "Goodnight card"]);
        route(["Cats", "Outfits"], ["Try ", "More outfits"]);
        route(["Room"], ["Bedroom", "Kitchen", "Garden", "Decorate", "Pet "]);
        route(["Room", "Decorate"], ["Style", "Decorate Cat bed", "Shop"]);
        route(["Album"], ["Notes", "Stickers", "Stats", "Goodnight card", "Your keepsakes", "Chapter ", "Open chest"]);
        route(["Open shop"], ["Outfits", "Room", "Helpers", "Filter"]);
        route(["Open shop", "Filter"], ["I can afford", "Favorites", "Hats", "Neckwear", "Collections", "Bedroom", "Kitchen", "Garden"]);
        route(["Open shop", "Nightcap"], ["Buy and wear", "Favorite", "Unpin"]);
        route(["Settings"], ["Sound", "Music", "Text size", "More", "Done"]);
        route(["Settings", "More"], ["Timer", "Shapes on cats", "Calm motion", "Meow", "Name and saving"]);
        saveWarned = true; route(["Settings"], ["Name and saving"]); saveWarned = false;
        route(["Levels"], ["Choose chapter", "Level 1226", "Previous chapter", "Next chapter"]);
        route(["Play"], ["Pause", "Restart", "Stars", "Hint", "Helping Paw", "Jingle Bell"]);
        route(["Continue level 1226", "Pause"], ["Continue", "Restart", "Levels", "Home", "How to play", "Sound", "Music", "More"]);
      } finally { [W, H, safeArea, save] = prev; saveWarned = false; layout(); }
    },
    simpleLayout() {
      const prev = [W, H, safeArea, save, ctx.fillText, drawCardContents], paint = ctx.fillText, card = drawCardContents;
      const copy = [];
      const fail = msg => { throw Error([W, H, S.textSize, screen, overlay?.kind, msg].join(" ")); };
      const scenery = b => screen === "room" && (b.visit || b.bean || b.spotTap);
      const intersects = (a,b) => a.x + a.w > b.x + .01 && b.x + b.w > a.x + .01 &&
        a.y + a.h > b.y + .01 && b.y + b.h > a.y + .01;
      function draw() {
        render();
        copy.length = 0;
        const all = buttons.slice();
        if (!overlay && screen === "mycat" && nameBox) all.push(nameBox);
        if (!overlay && screen === "home") {
          const tabs = all.filter(b => tabButtons.includes(b));
          if (tabs.map(b => b.label).join() !== "Home,Cats,Room,Album" || all.length - tabs.length > 7)
            fail("Home actions or tab order");
        }
        all.forEach((b,i) => {
          if (b.w < 47.99 || b.h < 47.99 || b.x < -.01 || b.y < -.01 || b.x+b.w > W+.01 || b.y+b.h > H+.01)
            fail("bounds of " + b.label);
          for (const a of all.slice(0,i)) if (!(scenery(a) && scenery(b)) && intersects(a,b))
            fail(a.label + " overlaps " + b.label);
        });
      }
      function sheet(kind) {
        overlay = { kind, t: 4, delay: 0, at: time - 4, stars: 3, perfect: true, coins: 25, note: -1 };
        draw();
        if (cardScroll) { overlay.scroll = cardScroll.overflow; draw(); }
        overlay = null;
      }
      try {
        save = () => {};
        drawCardContents = o => { copy.length = 0; return card(o); };
        ctx.fillText = function (str, ...args) {
          const size = Number(this.font.match(/([\d.]+)px/)?.[1]);
          if (!S.textSize && !(size >= 14)) fail(str + " in " + this.font);
          // Measure the ink on each layer. Exclude rotated decoration,
          // a faded HUD and offscreen art from this menu layout check.
          if (str && this.globalAlpha > .95 && this.textBaseline === "middle") {
            const [x,y] = args, m = this.getTransform(), metrics = this.measureText(str);
            const box = { x: (x - metrics.actualBoundingBoxLeft)*m.a + m.e,
              y: (y - metrics.actualBoundingBoxAscent)*m.d + m.f,
              w: (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight)*m.a,
              h: (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent)*m.d, str };
            if (!m.b && !m.c && m.a > 0 && m.d > 0 && box.w > 0 && box.h > 0) {
              for (const a of copy) if (intersects(a,box)) fail(a.str + " touches " + str);
              copy.push(box);
            }
          }
          return paint.call(this, str, ...args);
        };
        const sizes = [[320,568], [375,812,44,34], [390,844,47,34], [430,932,59,34], [820,1180,24,20], [844,390,0,21,47]];
        for (const [w,h,t=0,b=0,l=0] of sizes) for (const textSize of [0,2]) {
          W = w - l*2; H = h; safeArea = () => ({ t,b,l,r:l });
          this.reset(this.emptySave(), !!textSize); S.textSize = textSize; draw(); go("mycat"); draw();
          this.reset(this.fullSave(), !!textSize); S.textSize = textSize; S.coins = 52000;
          S.names[S.hero] = "WWWWWWWWWWWW"; S.gift.waiting = 1;
          if (totalStars() !== 7500) fail("finished fixture");
          draw(); sheet("today"); sheet("settings"); sheet("more");
          goTab("mycat"); draw(); catTab = "outfits"; draw();
          openShop(); draw(); sheet("filter"); shopSelect(shopList("hat")[0]); draw();
          openAlbum(); draw(); albumTab = "stickers"; draw(); albumTab = "stats"; draw();
          goTab("room"); roomUpdate(0); draw(); decorating = true; draw();
          goTab("levels"); draw();
          startLevel(1225); overlay = null; introT = 9; draw(); sheet("pause"); finished = true; sheet("win");
        }
      } finally { [W, H, safeArea, save, ctx.fillText, drawCardContents] = prev; layout(); }
    },
    readableSideRoll() {
      const before = time, p = newPet();
      try {
        petArrive(p, petSeat("sun")); p.rest = 0; p.life.next = Infinity;
        let peak = 0;
        for (let i = 0; i <= 300; i++) {
          time = before + i / 60; p.clock = i / 60;
          const m = petMotion(p), q = petRig(p,m);
          peak = Math.max(peak, Math.abs(CatRig.anchors(q,m.view).hat.angle) * 180 / Math.PI);
        }
        if (!(peak > 60 && peak <= 80)) return "Head roll " + peak;
      } finally { time = before; }
    },
  });
  /* ----- Joined menus: the resting tab, cat choice and save shortcuts ----- */
  Object.assign(playChecks, {
    joinedMenus() {
      const old = [W, H, safeArea, save, label, rr], words = [], markers = [];
      const check = (ok, why) => { if (!ok) throw Error(W + " " + screen + ": " + why); };
      try {
        save = () => {};
        label = (text, ...args) => { words.push(text); old[4](text, ...args); };
        rr = (x, y, w, h, r) => {
          if (y === tabTop() && w === 36 && h === 4) markers.push(x + w / 2);
          old[5](x, y, w, h, r);
        };
        for (const [w, h, inset, b] of [[320, 568, 0, 0], [390, 844, 47, 34]]) {
          W = w; H = h; safeArea = () => ({ t: inset + saveInset, b });
          this.reset(this.emptySave()); S.setup = true; S.stars[0] = 3;
          for (const calm of [false, true]) {
            S.calm = calm;
            for (const [id, index] of [["home", 0], ["mycat", 1], ["room", 2], ["album", 3], ["levels", 0]]) {
              goTab(id); render(); markers.length = 0; this.frames(1, .25);
              const selected = tabButtons.filter(button => button.state);
              check(selected.length === 1 && selected[0] === tabButtons[index], "selected tab");
              // Sample the actual draw position, including the end of the 200 ms slide.
              check(markers.length === 1 && markers[0] === W * (index + .5) / 4, "resting marker");
            }
          }
          goTab("mycat"); words.length = 0; render();
          check(!words.includes(catBio()), "bio before selection");
          buttons.find(b => b.id === "catg").onTap(); words.length = 0; render();
          check(words.includes(catBio()), "missing selected bio");
          buttons.find(b => b.label === t("outfits")).onTap(); words.length = 0; render();
          check(!words.includes(catBio()), "bio on Outfits");
          goTab("home"); S.purr = JAR_SIZE;
          check(!todayItems(true).some(it => it.icon === "jar"), "empty jar after payout");
          for (const msg of [openWarning, saveWarning]) {
            saveBlocked = msg === openWarning; saveWarned = !saveBlocked;
            saveNotice = msg; updateToast(.4); render();
            check(noticeLayout()?.lines.length === 1 && buttons.includes(homeUI.settings), "warning or gear");
            homeUI.settings.onTap(); render();
            check(buttons.some(b => b.onTap === openBackup), "missing save shortcut");
            overlay = null; dismissToast();
          }
          saveBlocked = saveWarned = false;
          homeUI.settings.onTap(); render(); buttons.find(b => b.onTap === openMore).onTap(); render();
          buttons.find(b => b.onTap === openBackup).onTap(); render();
          const file = backupText(makeCode(), todayKey());
          check(screen === "backup" && file.includes("Settings, More, Name and saving, then Load a saved file") &&
            readCode(file)?.stars[0] === 3, "file directions or import");
        }
      } finally {
        [W, H, safeArea, save, label, rr] = old;
        saveWarned = saveBlocked = false; saveInset = 0; layout();
      }
    },
  });
  /* ----- Release gate: a press, a draft and a selection stay put ----- */
  Object.assign(playChecks, {
    returnToOutfits() {
      S.setup = true;
      go("mycat"); catTab = "outfits"; render();
      const tap = label => { buttons.find(b => b.label === label).onTap(); render(); };
      tap("More outfits");
      const page = rowScroll.outfits;
      tap("Goodnight card");
      makerInput.value = "Sleep tight 🐈"; makerTyping();
      tap("Next line");
      makerInput.value = "Dream of fish"; makerTyping();
      tap("Previous line");
      if (makerInput.value !== "Sleep tight 🐈" || nightWords() !== makerInput.value) return "lost first draft";
      tap("Next line");
      if (nightWords() !== "Dream of fish") return "lost second draft";
      makerBack(); render();
      if (!page || rowScroll.outfits !== page || catTab !== "outfits") return "lost outfit page";
    },
    heldSticker() {
      const old = [W, H, safeArea];
      try {
        W = 390; H = 844; safeArea = () => ({ t:47, b:34 }); layout();
        S.setup = true; S.twists = TWISTS.map((_, i) => i);
        openAlbum(); albumTab = "stickers"; render();
        buttons.find(b => b.label.startsWith("100 levels")).onTap();
        updateToast(1.9); render();
        const touch = type => cv.dispatchEvent(new PointerEvent(type, { pointerId:1, isPrimary:true, clientX:241, clientY:412 }));
        touch("pointerdown"); updateToast(.15); render(); touch("pointerup");
        updateToast(.15); render();
        if (toastMsg?.text !== "Win 500 levels") return "wrong caption: " + toastMsg?.text;
      } finally { [W, H, safeArea] = old; press = null; layout(); }
    },
    roomAndSoundChoices() {
      S.setup = true; S.stars[249] = S.stars[699] = 3; S.roomView = 1;
      go("room"); decorating = true; render();
      for (let i=0; i<8; i++) { buttons.find(b => b.label === "More spots")?.onTap(); render(); }
      if (!rowScroll.decor) return "could not scroll Kitchen";
      buttons.find(b => b.label === "Garden").onTap(); render();
      if (rowScroll.decor || S.roomView !== 2) return "Garden started scrolled";
      const draw = pillButton;
      try {
        for (const mode of ["meow", "off", 0, CALM_MIX]) {
          const selected = [], primary = [];
          pillButton = (...args) => {
            if (args[6]) primary.push(args[4]);
            if (args[7]?.choice && args[7].state) selected.push(args[4]);
            draw(...args);
          };
          S.music = mode !== "off"; S.track = typeof mode === "number" ? mode : 0;
          overlay = { kind:"choose", what:mode === "meow" ? mode : "music", at:time-1, t:1, delay:0 };
          drawChoose();
          if (primary.join() !== t("done") || selected.length !== 1) return "missing selection or extra primary: " + mode;
        }
      } finally { pillButton = draw; S.music = false; }
    },
  });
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
      delete old.counts; delete old.checksum; // build an unmarked legacy fixture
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
        W = 400; H = 300; layout();
        localStorage.setItem(key, JSON.stringify({ ...S, coins: 50, legacyChapterStickers: 10 }));
        adoptNewSave(); this.frames(1, .5);
        if (overlay !== buy || buttons.length !== 1 || buttons[0].onTap !== goHome) return "conflict displaced rotation";
        point("pointerdown", 375, 274); [W, H] = size; layout(); this.frames(1, .5); point("pointerup", 375, 274);
        if (overlay !== buy || buttons.length !== 2 || S.coins !== 60) return "rotation confirmed purchase";
        buyNo(); goHome(); this.frames(1);
        if (overlay?.choices?.length !== 2 || buttons.length) return "missing or prematurely armed choice";
        this.frames(1, .5);
        if (buttons.length !== 4) return "missing deferred choice or exits";
        const { x, y, w, h } = buttons[0];
        layout(); saveNotice = saveWarning; this.frames(1, .1);
        if (buttons.length) return "warning covered an unarmed choice";
        const tap = type => point(type, x + w / 2, y + h / 2);
        tap("pointerdown"); this.frames(1, .4); tap("pointerup");
        if (!localStorage.getItem(key) || buttons.length !== 4) return "early press chose a game";
        tap("pointerdown"); tap("pointerup");
        if (localStorage.getItem(key) || S.coins !== 60 || loadSave().legacyChapterStickers !== 10) return "lost choice or badge";
      } finally { [W, H] = size; layout(); }
    },
    preferenceWin(steps) {
      S.setup = true; S.xmasGift = xmasYear; S.hats = ["bow"]; save();
      const first = localStorage.getItem(SAVE_KEY);
      startLevel(0);
      if (localStorage.getItem(SAVE_KEY) !== first) return "empty spot claimed a revision";
      const other = { ...parseSave(first), track: 12, music: true, shapes: true, timer: true, calm: true,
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
      if (overlay?.choices?.length !== 2 || buttons.length !== 4) return "no choice on reopen";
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
      const winner = { ...parseSave(before), stars: { 0: 3 }, coins: 85, writer: "winner", revision: S.revision + 1 };
      const win = seal(JSON.stringify(winner), winner);
      localStorage.setItem(SAVE_KEY, win);
      queue.shift()(); await queued;
      if (localStorage.getItem(SAVE_KEY) !== win) return "canceled callback displaced the win";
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
      if (card.saving || !card.error?.includes("canceled") || S.track !== 13) return "silent cancellation";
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
      delete game.counts; delete game.checksum;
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
    /* ----- Saving and reliability: v46 compatibility and interruptions ----- */
    async v46RoundTrip() {
      // Frozen output from the unmodified v46 writer and backup encoder.
      const raw = '{"stars":{"0":3,"1":2},"coins":105,"pu":{"hint":3,"snooze":2,"treat":1,"hammer":0,"peek":0,"swipe":0,"bell":0},"purr":0,"peekGift":false,"hammerGot":false,"perfect":{},"hero":"k","cats":[],"names":{},"hat":"","hats":[],"wear":{},"neck":"","necks":[],"sound":false,"music":false,"quietMusic":false,"track":0,"meow":0,"timer":false,"shapes":false,"calm":false,"daily":{"last":"2026-06-15","streak":3},"setup":true,"player":"Jo","room":{"own":["y_yarn","b_box"],"put":{"toy":"y_yarn","bed":"b_box"}},"roomView":0,"xmasGift":0,"favorites":[],"shop":{"filter":"hat","outfits":"hat","room":"bedroom","picks":{},"scroll":{},"affordable":false},"legacyChapterStickers":0,"notes":[],"chests":[],"mem":{},"gift":{"last":"","day":0,"weeks":0,"waiting":0},"stats":{"cats":0,"time":0,"best":3,"gifts":0,"bestChain":0},"saved":{"at":0,"levels":0,"reminded":""},"roll":0,"rollBest":0,"twists":[],"relaxSeen":false,"feather":false,"revision":1,"writer":"6dc81930-ea0e-44c0-996a-9980bd0c3883"}';
      const code = "BEAN-eyJ2IjoxLCJwIjoiSm8iLCJzIjoiQ3ciLCJwZiI6IiIsImMiOjEwNSwidSI6WzMsMiwxLDAsMCwwLDBdLCJwciI6MCwicGciOjAsImhnIjowLCJoIjoiayIsImNrIjpbXSwibiI6e30sInQiOiIiLCJvIjpbXSwibmsiOiIiLCJucyI6W10sInciOnt9LCJkIjpbIjIwMjYtMDYtMTUiLDNdLCJ4IjpbMCwwLDAsMCwwLDAsMCwwXSwicm0iOiJBQUFBQUFCQWdBQUFBQUFBQUFBQUFBQUFBQUEiLCJycCI6Wy0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLDQ2LC0xLDU1LC0xXSwicmsiOlstMSwtMSwtMSwtMSwtMSwtMSwtMSwtMSwtMSwtMSwtMSwtMV0sInJnIjpbLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTFdLCJuciI6IiIsImNzIjoiIiwibGMiOjAsImdmIjpbIiIsMCwwXSwic3QiOlswLDAsMywwLDBdLCJybyI6WzAsMF0sInR3IjoiIiwicngiOjAsInNob3AiOnsiZmlsdGVyIjoiaGF0Iiwib3V0Zml0cyI6ImhhdCIsInJvb20iOiJiZWRyb29tIiwicGlja3MiOnt9LCJzY3JvbGwiOnt9LCJhZmZvcmRhYmxlIjpmYWxzZX19-d343";
      this.reset(raw);
      S.shapes = true; save(); S.shapes = false; save();
      S = loadSave();
      if (makeCode() !== code || S.room.put.bed !== "b_box" || progressOf(parseSave(raw)) !== progressOf(S)) return "v46 save changed";
      S.coins++; save();
      await useSave(readCode(code));
      if (makeCode() !== code || loadSave().coins !== 105 || S.daily.streak !== 3) return "v46 backup changed";
      const blank = freshSave(); blank.setup = true;
      await useSave(blank);
      if (starSum(loadSave()) || parseSave(localStorage.getItem(SAVE_KEY + ".good")).coins !== 105) return "explicit restore refused";
    },
    async updateWrite() {
      S.setup = true; S.coins = 85; S.stars[0] = 3; save();
      const write = localStorage.setItem;
      try {
        localStorage.setItem = (k, v) => { if (k === SAVE_KEY) throw Error("full"); write(k, v); };
        S.coins = 110; S.stars[1] = 3; save(); updateToast(0); dismissToast();
        if (!saveWarned || updateCanOpen() || await savedForUpdate()) return "reload after failed win";
        localStorage.setItem = (k, v) => { if (k !== SAVE_KEY) write(k, v); };
        if (await savedForUpdate() || loadSave().coins !== 85) return "accepted silent write failure";
      } finally { localStorage.setItem = write; }
      if (!await savedForUpdate() || loadSave().coins !== 110 || saveWarned) return "retry did not persist win";
      let drain;
      Object.defineProperty(navigator, "locks", { configurable: true, value: {
        request: (key, fn) => new Promise(resolve => { drain = () => resolve(fn()); })
      } });
      S.shapes = true;
      const queued = save(), allowed = updateCanOpen();
      drain(); await queued;
      if (allowed) return "reload during outstanding lock";
      const checking = savedForUpdate();
      overlay = { kind: "settings" }; drain();
      if (await checking) return "reload after leaving quiet Home";
    },
    clearedStorage() {
      S.setup = true; S.xmasGift = xmasYear; S.coins = 85; S.stars[0] = 3; save();
      const lost = () => S.coins !== 85 || !S.setup || loadSave().stars[0] !== 3;
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
      if (lost()) return "clear event lost win";
      localStorage.clear(); go("shop"); goHome(); update(.01);
      if (lost()) return "Shop replaced cleared progress";
      for (const empty of [null, freshSave(), { ...freshSave(), setup: true, lastChapter: 1 }]) {
        localStorage.clear();
        if (empty) localStorage.setItem(SAVE_KEY, JSON.stringify(empty));
        window.dispatchEvent(new Event("pageshow"));
        if (lost() || overlay) return "adopted empty game";
      }
      localStorage.clear(); saveOnHide();
      S = loadSave(); adoptNewSave();
      if (lost()) return "no pending recovery after clear";
      const base = saveBody(S), body = saveBody(freshSave());
      localStorage.setItem(pendingPrefix + "empty", JSON.stringify({ base, body }));
      adoptNewSave();
      if (lost()) return "pending reset replaced win";
      localStorage.clear();
      localStorage.setItem(pendingPrefix + "win", JSON.stringify({ base, body: base }));
      S = loadSave(); adoptNewSave();
      if (lost()) return "missing head won over pending win";
      const remote = { ...freshSave(), setup: true };
      if (mergeGame(freshSave(), S, remote).incoming) return "new setup displaced first win";
    },
    pendingAfterClear() {
      S.setup = true; S.coins = 85; S.stars[0] = 3; save();
      const base = saveBody(S);
      S.coins = 110; S.stars[1] = 3; save();
      S.shapes = true; saveOnHide(); localStorage.removeItem(SAVE_KEY);
      S = loadSave(); adoptNewSave();
      if (S.coins !== 110 || !S.shapes) return "older recovery beat pending win";
      localStorage.clear();
      localStorage.setItem(pendingPrefix + "older", JSON.stringify({ base, body: base }));
      adoptNewSave();
      if (S.coins !== 110 || loadSave().coins !== 110) return "stale pending beat live game";
      localStorage.setItem(SAVE_KEY, saveBody(freshSave()));
      saveOnHide(); S = loadSave(); adoptNewSave();
      if (S.coins !== 110 || loadSave().coins !== 110) return "fresh primary survived pagehide";
    },
    delayedAdoption() {
      S.setup = true; save();
      startLevel(0); doStep(beds[0], 1, 0);
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...S, coins: 85, stars: { 0: 3 }, writer: "other" }));
      window.dispatchEvent(new Event("pageshow"));
      if (screen !== "game" || slides !== 1 || !savePending) return "pageshow discarded a live drag";
      goHome(); update(.01);
      if (!overlay?.choices?.some(g => g.spot?.board.slides === 1) || S.coins !== 85) return "lost a tab";
    },
    twoTabsAndRooms(steps) {
      S.setup = true; S.xmasGift = xmasYear; save();
      const tabA = S, tabB = loadSave();
      startLevel(0);
      S = tabB; S.lastChapter = 1; save();
      S = tabA;
      for (const [id, dr, dc] of steps) doStep(beds.find(b => b.id === id), dr, dc);
      if (S.lastChapter !== 1) return "lost the other tab's Levels preference";
      goHome(); update(.01);
      if (saveKeys(conflictPrefix).length || loadSave().coins !== 85) return "Levels conflicted with win";
      S.room = { own: ["y_yarn", "b_box"], put: { toy: "y_yarn", bed: "b_box" } }; save();
      startLevel(1); doStep(beds[1], -1, 0); saveOnHide(); adoptNewSave();
      if (saveKeys(conflictPrefix).length || loadSave().spot?.board.slides !== 1) return "placement order conflicted with Continue";
      goHome(); S = loadSave();
      const old = JSON.parse(saveBody(S)), key = conflictPrefix + "v46";
      old.lastChapter = 2; old.room.put = { toy: "y_yarn", bed: "b_box" };
      old.legacyChapterStickers = 10;
      localStorage.setItem(key, JSON.stringify({ local: old, remote: S }));
      adoptNewSave();
      if (overlay || localStorage.getItem(key) || loadSave().legacyChapterStickers !== 10) return "equal copies left a prompt or lost badges";
      old.coins++;
      localStorage.setItem(key, JSON.stringify({ local: old, remote: S }));
      adoptNewSave();
      if (overlay?.choices?.length !== 2 || !localStorage.getItem(key)) return "different game discarded";
    },
    resumedSettings() {
      S.setup = true;
      for (const daily of [false, true]) {
        startLevel(2, daily); doStep(beds[1], 0, 1); goHome();
        const key = spotKey(daily), board = JSON.stringify(S[key].board);
        startLevel(2, daily); doStep(beds[1], 1, 0);
        paused = true; overlay = { kind: "pause" };
        flipSetting("sound")(); flipSetting("shapes")();
        for (const slot of [SAVE_KEY, SAVE_KEY + ".good"]) {
          const spot = parseSave(localStorage.getItem(slot))[key];
          if (!spot || !cleanSpot(spot) || JSON.stringify(spot.board) !== board) return "setting lost or mutated " + key;
        }
        this.reset(localStorage.getItem(SAVE_KEY));
      }
    },
    async downloadReceipt() {
      S.setup = true; S.stars[0] = 3; save();
      const create = document.createElement, original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
      try {
        document.createElement = function (tag) {
          const el = create.call(document, tag);
          if (tag === "a") el.click = () => {};
          return el;
        };
        saveToFile();
        if (S.saved.at || loadSave().saved.at || !toastMsg?.text.includes("Download requested")) return "counted unconfirmed download";
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
        await copyCode();
        if (!loadSave().saved.at || S.saved.levels !== 1) return "copy unrecorded";
      } finally {
        document.createElement = create;
        if (original) Object.defineProperty(navigator, "clipboard", original); else delete navigator.clipboard;
      }
    },
    peekInterruptions() {
      startLevel(75); this.closeStartCard(); usePeek(); update(1.25);
      const size = [W, H];
      try {
        paused = true; update(7); paused = false;
        W = 400; H = 300; layout(); if (!beforeTurn) return "no turn prompt"; update(7);
        [W, H] = size; layout();
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        update(7); saveOnHide();
      } finally { delete document.hidden; [W, H] = size; layout(); }
      adoptNewSave(); this.reset(localStorage.getItem(SAVE_KEY)); resumeSpot();
      update(3.74);
      if (!peeking() || S.pu.peek !== 1) return "lost remaining Peek";
      update(.02);
      if (peeking()) return "Peek restarted";
      const old = parseSave(localStorage.getItem(SAVE_KEY));
      delete old.spot.peekLeft;
      this.reset(JSON.stringify(old)); resumeSpot();
      if (peeking() || S.pu.peek !== 1 || timeLeft !== old.spot.timeLeft) return "invented time in v46 board";
    },
    dailyClock() {
      const RealDate = Date;
      let day = 13;
      try {
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [2026, 5, day, 12])); }
          static now() { return +new Date(); }
        };
        S.stars[0] = 3;
        for (; day <= 15; day++) if (!markDaily()) return "missed Daily";
        for (day = 14; day <= 15; day++) {
          if (dailyIndex() !== 0 || dailyStreak() !== 3 || markDaily() || S.gift.waiting !== 3) return "repeated Daily";
        }
        if (!markDaily() || S.daily.streak !== 4 || S.gift.waiting !== 4) return "streak did not resume";
        // Fly from UTC-12 to UTC+12, skipping the 17th on the local calendar.
        S.daily.zone = 720;
        if (readCode(makeCode()).daily.zone !== 720) return "backup lost the last win's zone";
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [2026, 5, day, 1])); }
          static now() { return RealDate.UTC(2026, 5, day - 1, 13); }
          getTimezoneOffset() { return -720; }
        };
        day += 2;
        if (!markDaily() || S.daily.streak !== 5 || markDaily()) return "lost a day crossing time zones";
        day += 2;
        if (!markDaily() || S.daily.streak !== 1) return "missed day ignored";
      } finally { window.Date = RealDate; }
    },
    boundedUndo() {
      startLevel(0);
      for (let i = 0; i < 125; i++) {
        const bed = beds[0];
        drag = { bed, offX: 0, offY: 0, snap: snapshot(), saved: false };
        dragTo(gx + bed.c * cell, gy + (bed.r + (i % 2 ? -1 : 1)) * cell); drag = null;
      }
      if (slides !== 125 || undoStack.length !== 60 || undoStack[0].slides !== 65 || !lastSafe) return "unbounded or wrong end trimmed";
      undo();
      if (slides !== 124 || loadSave().spot.undo.length !== 59) return "trimmed Undo failed";
      return this.trapCheck();
    },
  };
  /* ----- v47 recovery: competing tabs, interrupted input and full storage ----- */
  Object.assign(saveFixChecks, {
    async recoveryOrder() {
      S.setup = true; S.stars[0] = 3; S.coins = 85; save();
      const stale = loadSave();
      S.stars[1] = 3; S.coins += 25; save();
      const winner = S, revision = S.revision;
      localStorage.clear();
      S = stale; S.shapes = true; save();
      S = winner; adoptNewSave();
      if (starSum(S) !== 6 || loadSave().coins !== 110 || S.revision < revision || !S.shapes) return "wipe lost win";
      if (overlay) await useSave(overlay.choices[0]);
      const other = loadSave(), before = saveBody(other);
      await useSave({ ...freshSave(), setup: true });
      const gen = S.generation;
      S = other;
      localStorage.setItem(pendingPrefix + "late", JSON.stringify({ base: before, body: before }));
      window.dispatchEvent(new StorageEvent("storage", { key: SAVE_KEY, newValue: localStorage.getItem(SAVE_KEY) }));
      if (!gen || S.generation !== gen || starSum(S) || starSum(loadSave()) || saveKeys(pendingPrefix).length)
        return "stale tab or pending snapshot undid a restore";
    },
    async compareGames() {
      S.setup = true; S.player = "Jo"; S.room.own = ["b_box"]; save();
      const key = conflictPrefix + "room";
      const copy = { ...S, player: "Alex", revision: 7, room: { own: ["b_box"], put: { bed: "b_box" } },
        stats: { ...S.stats, bestChain: 8, time: 999 } };
      localStorage.setItem(key, JSON.stringify(copy)); adoptNewSave(); this.frames(1, .5);
      if (!buttons[1]?.label.includes("Alex") || !buttons[1].label.includes("Save 7") ||
          !buttons[1].label.includes(t("ri_b_box"))) return "indistinguishable choices";
      const write = localStorage.setItem;
      try {
        localStorage.setItem = () => { throw Error("full"); };
        await useSave(overlay.choices[0]); render();
        if (!overlay.error || !localStorage.getItem(key)) return "lost recovery after quota error";
        buttons.find(b => b.label === "Export").onTap(); render();
        if (readCode(codeBox.value)?.player !== "Jo") return "no current code";
        buttons.find(b => b.label === "Next code").onTap(); render();
        if (readCode(codeBox.value)?.room.put.bed !== "b_box") return "lost other code";
        const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
        try {
          let copied;
          Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async v => { copied = v; } } });
          await buttons.find(b => b.label === "Copy").onTap();
          if (readCode(copied)?.player !== "Alex" || !localStorage.getItem(key)) return "copied wrong branch";
        } finally {
          if (original) Object.defineProperty(navigator, "clipboard", original); else delete navigator.clipboard;
        }
        buttons.find(b => b.label === "Back").onTap(); render();
        buttons.find(b => b.label === "Decide later").onTap(); adoptNewSave();
        if (overlay || !localStorage.getItem(key)) return "repeated or discarded decision";
      } finally { localStorage.setItem = write; }
      openBackup();
      if (!overlay?.choices) return "cannot return to comparison";
      await useSave(overlay.choices[0]);
      if (localStorage.getItem(key) || loadSave().stats.bestChain !== 8 || loadSave().stats.time !== 999)
        return "lost personal records";
    },
    async noArchiveSpace() {
      S.setup = true; save();
      const a = loadSave();
      S.stars[0] = 3; S.coins = 85; save();
      const head = localStorage.getItem(SAVE_KEY), write = localStorage.setItem;
      S = a; S.stars[1] = 2; S.coins = 80;
      try {
        localStorage.setItem = () => { throw Error("full"); };
        if (save() || localStorage.getItem(SAVE_KEY) !== head || overlay?.choices?.length !== 2 ||
            overlay.choices[1].coins !== 85 || S.coins !== 80) return "could not compare without disk space";
        decideLater(); offerConflict();
        if (overlay) return "repeated live comparison";
      } finally { localStorage.setItem = write; }
      openBackup(); await useSave(overlay.choices[0]);
      if (liveConflict || loadSave().coins !== 80) return "could not resolve after freeing storage";
      for (let i = 0; i < 12; i++) archive(conflictPrefix + i, head);
      let refused = false;
      try { archive(conflictPrefix + "overflow", head); } catch (e) { refused = true; }
      if (!refused || saveKeys(conflictPrefix).length !== 12 || localStorage.getItem(conflictPrefix + 0) !== head)
        return "archive grew or evicted a branch";
    },
    namesAndSeeds() {
      S.setup = true; save();
      const second = loadSave();
      S.coins += 25; S.stars[0] = 3; save();
      S = second;
      for (const c of "Alexandria") { playerInput.value = S.player + c; playerInput.dispatchEvent(new Event("input")); }
      adoptNewSave();
      if (S.player !== "Alexandria" || !S.stars[0] || saveKeys(conflictPrefix).length) return "name edits made branches";
      const sameMove = () => { startLevel(1225); this.closeStartCard(); doStep(beds[0], -1, 0); saveProgress(); };
      const idle = loadSave(); sameMove();
      const first = progressOf(S);
      S = idle; screen = "home"; sameMove();
      if (slides !== 1 || first !== progressOf(S) || saveKeys(conflictPrefix).length) return "cosmetic conflict";
      S.hats = ["bow", "crown"];
      if (progressOf(S) !== progressOf({ ...S, hats: S.hats.slice().reverse() })) return "ownership order mattered";
    },
    interruptedDrag() {
      S.setup = true; startLevel(1225); this.closeStartCard();
      for (const [dr, dc] of [[-1, 0], [0, 1]]) {
        const b = beds[0];
        beginDrag(b, gx + b.c * cell, gy + b.r * cell);
        dragTo(gx + (b.c + dc) * cell, gy + (b.r + dr) * cell);
        if (dr) release();
        else {
          press = { id: 8, moved: true };
          cv.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 8 }));
        }
        if (loadSave().spot?.board.slides !== (dr ? 1 : 2)) return "missed release or cancel";
      }
      localStorage.clear(); checkStorage();
      if (!localStorage.getItem(SAVE_KEY) || loadSave().spot.undo.length !== 2) return "silent wipe lost Undo";
      S = loadSave(); resumeSpot();
      if (slides !== 2 || undoStack.length !== 2) return "kill lost progress";
    },
    moveOldBoard() {
      for (const [from, to] of [[178, 179], [179, 178], [1254, 1252]]) {
        startLevel(to, false, false, true); this.closeStartCard(); saveProgress();
        const spot = { ...S.spot, level: from, version: 0, layout: refittedBoard(from) ? 1 : undefined };
        const old = JSON.stringify({ ...freshSave(), spot, dailySpot: { ...spot, daily: true, day: todayKey() } });
        this.reset(old);
        if (S.spot?.level !== to || S.spot.version !== 2 || dailyIndex() !== to ||
            !sameValue(S.preservedSpots?.[0], JSON.parse(old).spot)) return "wrong board or missing original";
        resumeSpot(); saveProgress();
        if (loadSave().spot?.level !== to) return "moved twice";
      }
    },
    async restoreBack() {
      S.setup = true; S.coins = 100; save(); this.loadsave();
      let drain;
      Object.defineProperty(navigator, "locks", { configurable: true, value: {
        request: (k, run) => new Promise(resolve => { drain = () => resolve(run()); })
      } });
      const card = overlay, result = useSave(card.got);
      goBack();
      if (overlay !== card || !card.saving || loadSave().coins !== 100) return "dismissed during commit";
      drain(); await result;
      if (S !== card.got || overlay) return "restore failed";
    },
    async damagedCopy() {
      S.setup = true; save();
      const key = conflictPrefix + "bad", raw = localStorage.getItem(SAVE_KEY);
      localStorage.setItem(key, "{bad"); adoptNewSave();
      if (!saveNotice || localStorage.getItem(key) || localStorage.getItem(saveKeys(SAVE_KEY + ".damaged.")[0]) !== "{bad")
        return "lost damaged original";
      updateToast(.1); dismissToast();
      if (!await savedForUpdate() || raw !== localStorage.getItem(SAVE_KEY)) return "damaged spare blocked update";
    },
    async localPhoto() {
      S.setup = true; S.room.put.pic = "p_photo"; save();
      const old = photoImage, thumb = "data:image/jpeg;base64,QQ==";
      try {
        photoImage = async () => ({});
        localStorage.setItem(PHOTO_KEY, thumb);
        await loadRoomPhoto(); localStorage.clear(); checkStorage();
        if (localStorage.getItem(PHOTO_KEY) !== thumb || JSON.stringify(S).includes(thumb)) return "local thumbnail lost or exported";
      } finally { photoImage = old; roomPhotoData = ""; roomPhoto = null; }
    },
    helpersAndResize() {
      S.coins = 100; S.pu.hint = 999;
      askBuy({ price: 30, name: "Hint", pic: ["pu", "hint"] }, () => S.pu.hint++); buyYes();
      if (S.spent !== 30 || readCode(makeCode()).pu.hint !== 1000) return "lost helper or spending";
      purchase = null;
      startLevel(75); this.closeStartCard(); usePeek(); update(6);
      S = loadSave(); resumeSpot();
      if (peeking() || S.pu.peek !== 1) return "Peek replayed after kill";
      goHome(); openBackup();
      const dims = [W, H];
      try {
        W = 375; H = 640; layout(); showCode = true; restoreBox.value = "BEAN-"; goBack();
        if (screen !== "backup" || showCode || restoreBox.value !== "BEAN-") return "Back lost paste";
        for (let i = 0; i < 100; i++) { resize(); roomShade(i, H, "#fff", "#000"); }
        if (roomPaint.size !== 1) return "unbounded gradient cache";
      } finally { [W, H] = dims; layout(); }
    },
  });
  /* ----- Late puzzles: v46 numbers, v47 numbers and current layouts ----- */
  Object.assign(saveFixChecks, {
    async lateBoardSpots() {
      // This test replaces storage after boot. Request the same maps
      // a cold launch would require before it examined these spots.
      await new Promise(loadBoards46);
      const savedVersion = boardVersion, notice = saveNotice;
      try {
        for (const [from, to, version, layout] of [[1253, 1255, 0], [1255, 1255, 2],
          [1255, 1255, 2, 1], [1473, 1473, 0]]) {
          // Even a spot that fits every cell must not cross a layout revision.
          this.reset(this.emptySave());
          startLevel(to - 1); this.closeStartCard();
          const before = snapshot();
          pushUndo(before);
          const b = beds.find(b => canStep(b, 0, 1) || canStep(b, 0, -1) || canStep(b, 1, 0) || canStep(b, -1, 0));
          if (!b || !(doStep(b, 0, 1) || doStep(b, 0, -1) || doStep(b, 1, 0) || doStep(b, -1, 0))) return "opening";
          saveProgress();
          const spot = { ...S.spot, level: from - 1, version, layout, usedPowerup: true, timeLeft: 3 };
          const raw = JSON.stringify({ ...freshSave(), setup: true, coins: 417, stars: { 1225: 3, 1254: 2 },
            notes: [50], spot, daily: { day: todayKey(), pick: from - 1 }, dailySpot: { ...spot, daily: true, day: todayKey() } });
          boardVersion = null; saveNotice = "";
          this.reset(raw); checkBootSpots(spotVersion);
          if (!saveNotice.includes("fresh board") || !saveNotice.includes(String(to))) return "missing fresh board message";
          S = loadSave();
          if (S.coins !== 417 || S.stars[1225] !== 3 || S.stars[1254] !== 2 || S.notes[0] !== 50 ||
              S.daily.pick !== to - 1 || !sameValue(S.preservedSpots?.[0], JSON.parse(raw).spot)) return "lost progress or original";
          for (const p of [S.spot, S.dailySpot]) {
            if (p?.level !== to - 1 || p.version !== spotVersion(to - 1) || p.layout !== (layoutHash(L) >>> 0) ||
                p.undo.length || p.usedPowerup || p.timeLeft !== L.time || p.board.slides) return "wrong fresh spot " + to;
            resumeBoard(p);
            const shape = s => JSON.stringify(s, (k, v) => k === "seed" ? undefined : v);
            if (shape(snapshot()) !== shape(before)) return "wrong initial board " + to;
          }
        }
        resumeSpot(); S.shapes = true;
        const butter = beds.find(b => b.color === "w");
        pushUndo(snapshot());
        if (!doStep(butter, 0, 1) || !doStep(butter, 0, 1) || butter.need !== 2 ||
            !makeSearch(boardForSearch(undefined, true, STUCK_CAP)).run(Infinity).path) return "Butter stranded on 1473";
        saveProgress(); S = loadSave(); resumeSpot();
        if (levelIndex !== 1472 || slides !== 2 || undoStack.length !== 1 || !S.shapes) return "new route reset twice";
      } finally { boardVersion = savedVersion; saveNotice = notice; }
    },
  });
  /* ----- Save integrity, interrupted restores and automatic retry ----- */
  Object.assign(saveFixChecks, {
    integrityAndRetry() {
      S.setup = true; S.stars[0] = 3; save();
      S.stars[1] = 3; save();
      const original = localStorage.getItem(SAVE_KEY), broken = JSON.parse(original);
      delete broken.stars[1];
      localStorage.setItem(SAVE_KEY, JSON.stringify(broken));
      S = loadSave(); adoptNewSave();
      if (totalStars() !== 6 || localStorage.getItem(SAVE_KEY + ".broken") !== JSON.stringify(broken))
        return "a valid-looking edit cost a win";
      const write = localStorage.setItem;
      try {
        localStorage.setItem = () => { throw Error("full"); };
        S.stars[2] = 3; save(); updateToast(0); dismissToast(); render();
        const info = Array.from(document.getElementById("spoken").parentNode.children).find(el => el.id === "accessInfo");
        if (!saveWarned || !saveInset || !info.textContent.includes(unsavedLabel)) return "no warning after dismissal";
        S.stars[3] = 3; save(); checkStorage();
      } finally { localStorage.setItem = write; }
      checkStorage(); render();
      if (saveWarned || saveInset || starSum(loadSave()) !== 12) return "idle retry missed progress";
    },
    async pendingRepair() {
      S.setup = true; S.stars[0] = 3; save();
      const code = makeCode();
      S.stars[1] = 3; saveOnHide();
      for (const key of [SAVE_KEY, SAVE_KEY + ".good", bestKey]) localStorage.setItem(key, "{");
      S = loadSave(); screen = "backup";
      overlay = { kind: "loadsave", got: readCode(code), t: 1, delay: 0 };
      await useSave(overlay.got);
      if (starSum(loadSave()) !== 6 || !overlay?.error || totalStars() !== 6) return "restore beat the pending win";
      overlay = null; screen = "home"; saveNotice = "";
      localStorage.setItem(pendingPrefix + "bad", "{bad");
      adoptNewSave(); updateToast(0); dismissToast();
      if (saveKeys(pendingPrefix).length || !await savedForUpdate()) return "broken snapshot blocked update";
    },
    correctedDaily() {
      const real = Date;
      try {
        for (const [day, reward] of [["2026-08-13", true], ["2027-08-14", true], ["2026-08-13", false],
          ["2026-08-14", true], ["2027-08-14", false], ["2026-08-14", false]]) {
          const date = new Date(day + "T12:00:00");
          window.Date = class extends real { constructor(...args) { super(...(args.length ? args : [+date])); } };
          if (markDaily() !== reward) return "wrong reward on " + day;
          S = readCode(makeCode());
        }
        if (S.gift.waiting !== 3) return "repeated a gift";
      } finally { window.Date = real; }
    },
  });
  /* ----- Joined save recovery: collections, goals and Continue ----- */
  Object.assign(saveFixChecks, {
    joinedCopies() {
      const id = "cat-picked", other = "cat-sleepy", gone = "cat-former";
      S.setup = true; S.stars[1225] = 3; S.hero = id;
      S.ownCats[id] = cleanCoat({ ...makerStart, name: "Ivy" });
      S.catGone = [gone]; S.room.own = ROOM_SETS[0].ids.slice(); S.room.put.pic = "p_lake";
      S.shop.goal = "strawberry"; S.pawHelp[1225] = 3;
      S.daily = { ...S.daily, day: todayKey(), pick: 2, borrowed: true, paid: [[20000, 20001]], zone: 480 };
      save();
      const first = localStorage.getItem(SAVE_KEY);
      S.ownCats[other] = cleanCoat({ ...makerStart, name: "Kit" }); save();
      const second = localStorage.getItem(SAVE_KEY), full = parseSave(second);
      if (progressOrder(full, parseSave(first)) !== 1 || localStorage.getItem(bestKey) !== second) return "missed new cat";
      for (const key of ["ownCats", "catGone", "room", "shop", "pawHelp", "daily"]) {
        const broken = JSON.parse(second); delete broken[key];
        if (storedSave(JSON.stringify(broken))) return "unsigned change to " + key;
        const decoded = readCode(makeCode())[key];
        if (Object.keys(S[key]).some(k => !sameValue(decoded[k], S[key][k]))) return "backup lost " + key;
      }
      const short = parseSave(first); short.revision += 10;
      localStorage.setItem(SAVE_KEY, seal(JSON.stringify(short), short));
      S = loadSave(); adoptNewSave();
      if (S.ownCats[other]?.name !== "Kit" || !loadSave().ownCats[id]) return "revision beat collection";
      delete S.ownCats[other]; S.catGone.push(other); save();
      S.shop.goal = "wizard"; save();
      const best = parseSave(localStorage.getItem(bestKey));
      if (best.ownCats[other] || !best.catGone.includes(other) || best.shop.goal !== "wizard") return "stale best";
      const copy = { ...full, generation: S.generation };
      keepConflict(copy, S); offerConflict();
      if (overlay?.choices?.length !== 2 || !overlay.choices[1].ownCats[other] ||
          overlay.choices[1].shop.goal !== "strawberry") return "comparison overwrote the archived game";
    },
    joinedRestart() {
      S.setup = true; startLevel(2); this.closeStartCard();
      if (!doStep(beds[1], 0, 1)) return "opening";
      restartLevel();
      const raw = localStorage.getItem(bestKey), damaged = JSON.parse(raw);
      if (damaged.spot?.restart?.board.slides !== 1) return "restart missing from best";
      damaged.spot.restart.board.slides++;
      if (storedSave(JSON.stringify(damaged))) return "restart outside mark";
      const heavy = parseSave(raw);
      heavy.spot.undo = Array(60).fill(heavy.spot.board);
      heavy.preservedSpots = [{ extra: "x".repeat(bestLimit) }];
      const compact = parseSave(boundedCopy(seal(JSON.stringify(heavy), heavy), heavy));
      if (compact.spot?.restart?.board.slides !== 1 || !compact.spot.undo.length ||
          !cleanSpot(compact.spot) || heavy.spot.undo.length !== 60) return "oversized spare lost restart or changed live history";
      for (const k of [SAVE_KEY, SAVE_KEY + ".good"]) localStorage.setItem(k, "{");
      S = loadSave(); resumeSpot(); undo();
      if (slides !== 1 || !loadSave().spot) return "restart undo lost after repair";
    },
    joinedQuarantine() {
      S.setup = true; S.stars[1225] = 3; S.shop.goal = "moonlight"; save();
      S.ownCats["cat-picked"] = cleanCoat({ ...makerStart, name: "Ivy" });
      saveOnHide(); keepConflict(S, loadSave());
      const damaged = [pendingPrefix, conflictPrefix].map(prefix => {
        const key = saveKeys(prefix)[0], raw = localStorage.getItem(key).replace("Ivy", "Kit");
        localStorage.setItem(key, raw);
        return raw;
      });
      adoptNewSave();
      const kept = saveKeys(SAVE_KEY + ".damaged.").map(key => localStorage.getItem(key));
      if (!damaged.every(raw => kept.includes(raw)) || saveKeys(pendingPrefix).length ||
          saveKeys(conflictPrefix).length || loadSave().shop.goal !== "moonlight") return "damaged cat entered recovery";
      const old = { ...freshSave(), stars: { 0: 2 }, pawHelp: ["bad"], mem: { 0: null }, room: { own: ["missing"] } };
      this.reset(JSON.stringify(old)); S.shop.goal = "strawberry"; save(); S.calm = true; save();
      if (loadSave().shop.goal !== "strawberry" || !loadSave().calm) return "legacy debris outranked a clean save";
    },
  });
  /* ----- Release 47: startup, interrupted turns and save comparisons ----- */
  Object.assign(saveFixChecks, {
    savedBedLabels() {
      const games = [];
      S.setup = true;
      for (const [dr, dc] of [[-1, 0], [0, -1]]) {
        startLevel(1225, false, false, true); this.closeStartCard();
        if (!doStep(beds[0], dr, dc)) return "black bed could not move";
        saveProgress(); games.push(loadSave());
      }
      goHome(); overlay = { kind: "loadsave", choices: games, t: 1, delay: 0, at: time - 1 };
      render();
      for (const [i, text] of ["Black bed · row 4, column 3", "Black bed · row 5, column 2"].entries())
        if (overlay.details[i] !== text || !buttons[i]?.label?.includes(text) || buttons[i].h < 48)
          return "the save button didn't describe " + text;
      games[0].shop.goal = "b_night"; games[1].shop.goal = "b_rain";
      if (gameDetail(games[0], games) !== "Goal · Starry night" || gameDetail(games[1], games) !== "Goal · Rainy day")
        return "room style id shown";
    },
    spareDrag() {
      S.setup = true;
      startLevel(1225); this.closeStartCard();
      for (let i = 0; i < 10; i++) {
        pushUndo(snapshot());
        if (!doStep(beds[0], i % 2 ? 1 : -1, 0)) return "step failed";
        saveProgress(true);
      }
      for (const key of [SAVE_KEY, SAVE_KEY + ".good"]) localStorage.setItem(key, "{");
      const p = loadSave().spot;
      if (p?.board.slides !== 10 || p.undo.length !== 10) return "spare missed completed drag";
    },
    stalledWin() {
      S.setup = true; save();
      const schedule = window.setTimeout;
      let warn;
      try {
        window.setTimeout = (fn, ms) => { if (ms === 4000) warn = fn; };
        Object.defineProperty(navigator, "locks", { configurable: true, value: {
          request: () => new Promise(() => {})
        } });
        S.stars[1225] = 3; S.coins += 25; save();
        warn?.();
        if (!saveWarned || saveKeys(pendingPrefix).length !== 1) return "no journal or warning";
        const snapshot = readRecord(localStorage.getItem(saveKeys(pendingPrefix)[0]));
        if (parseSave(snapshot.body).stars[1225] !== 3) return "missing pending reward";
      } finally {
        window.setTimeout = schedule;
        saveWriters = 0; activeJournal = "";
      }
    },
    readonly46() {
      localStorage.clear();
      const base = saveBody({ ...freshSave(), setup: true, coins: 5000 });
      const body = saveBody({ ...JSON.parse(base), coins: 5025, stars: { 1225: 3 } });
      localStorage.setItem(legacyKey, base);
      localStorage.setItem(legacyKey + ".pending.a", JSON.stringify({ base, body }));
      try {
        readOnlyTurn();
        if (loadSave().coins !== 5025 || localStorage.getItem(legacyKey) !== base ||
            localStorage.getItem(SAVE_KEY)) return "couldn't read a legacy win without writes";
      } finally { legacyFallback = null; }
    },
  });
  /* ----- Joined Continue: both a new slot and a different map ----- */
  Object.assign(saveFixChecks, {
    joinedContinue() {
      if (!usableBoards46() || Object.keys(window.BOARDS46).length !== 346) return "missing Continue maps";
      const from = 1252, to = 1254, map = window.BOARDS46[to + 1];
      if (movedSpots.get(from) !== to) return "wrong destination";
      const p = { ...freshSpot({ daily: false }, from, map), version: 0, layout: undefined };
      const old = { ...freshSave(), setup: true, spot: p };
      const raw = JSON.stringify(old);
      if (!needsBoards46(raw) || !needsBoards46(JSON.stringify({ base: "{}", body: raw })) ||
          !needsBoards46(JSON.stringify({ local: {}, remote: old })) ||
          needsBoards46(JSON.stringify({ preservedSpots: [p] }))) return "wrong archive request";
      for (const previous of [0, 2, 3]) {
        old.stars = previous ? { [to]: previous } : {};
        this.reset(JSON.stringify(old)); checkBootSpots(spotVersion);
        if (!saveNotice.includes("moved to level 1255") || !S.spot?.original) return "missing move notice";
        render();
        const caption = previous ? "Continue replay 1255" : "Continue level 1255";
        if (!homeUI.play.box.label.startsWith(caption) || !homeUI.line.includes("level: 1")) return "wrong Home target";
        resumeSpot(); overlay = null;
        if (L !== map || starsNow() !== 3) return "wrong map";
        const coins = S.coins;
        finish("win", 0);
        if (S.spot || S.stars[to] !== 3 || S.coins - coins !== [25, 0, 10, 1][previous] ||
            overlay.next !== 0 || winNews(overlay).join(" ").includes("Replay") !== !!previous) return "wrong credit or next level";
        startLevel(to);
        if (L !== LEVELS[to]) return "old map escaped Continue";
      }
      this.reset(JSON.stringify({ ...JSON.parse(this.fullSave()), spot: p }));
      resumeSpot(); finish("win", 0);
      if (!overlay.allDone || overlay.next != null || winNews(overlay).join(" ").includes("next"))
        return "offered a nonexistent gap";
    },
  });
  /* ----- Release gate: damaged optional fields must not cost a win ----- */
  Object.assign(saveFixChecks, {
    partialDaily() {
      for (const paid of [0, false, "", {}, [[1, 2, 3], null]]) {
        const game = { setup:true, stars:{0:3}, coins:60, daily:{paid, day:todayKey(), pick:null} };
        this.reset(JSON.stringify(game)); render();
        S = loadSave(); render();
        if (dailyDone() || existingDaily(todayKey()) !== -1) return "bad Daily accepted";
        playDaily(); render();
        if (!L || !isDaily || !Number.isInteger(levelIndex) || S.stars[0] !== 3 || S.coins !== 60) return "broken Daily";
      }
    },
    damagedFields() {
      const bad = {toString:0};
      this.reset(JSON.stringify({ setup:true, stars:{0:3, 1224:2, bad:0}, coins:5736, player:bad, names:{k:bad},
        spot:{level:bad}, saved:{at:1e50}, perfect:{"999999999":1}, stats:{cats:bad}, gift:{day:-1},
        pu:{hint:bad, bell:4}, timer:0, room:{own:bad}, hats:1, twists:[bad], shop:{scroll:{hat:bad}} }));
      render();
      if (S.spot || S.player || S.names.k || S.saved.at || S.gift.day || S.stats.cats || S.pu.bell !== 4 ||
          Object.keys(S.perfect).length || S.hats.length || S.twists.length || !save()) return "unsafe field";
      for (const game of [S, loadSave(), readCode(makeCode())])
        if (game.stars[0] !== 3 || game.stars[1224] !== 2 || game.coins !== 5736) return "lost earnings";
    },
  });
  /* ----- Release gate: provisional turns, safe restores and direct taps ----- */
  Object.assign(saveFixChecks, {
    provisionalAttempt() {
      S.setup = true; save();
      const original = localStorage.getItem(SAVE_KEY), copies = saveKeys(SAVE_KEY).map(k => [k, localStorage.getItem(k)]);
      const parent = loadSave();
      try {
        provisional = checkingMirror = true;
        S.stars[1] = 3; S.coins += 25; save(); saveOnHide(); adoptNewSave();
        const keys = saveKeys(pendingPrefix);
        if (keys.length !== 1 || copies.some(([k, raw]) => localStorage.getItem(k) !== raw) ||
            !parseSave(readRecord(localStorage.getItem(keys[0])).body).stars[1] || updateCanOpen()) return "published too soon";
        openBackup();
        if (!codeBox.value.includes(earlyBackup) || !readCode(codeBox.value).stars[1]) return "unmarked or unreadable early code";
        parent.stars[2] = 3; parent.coins += 25;
        mirrorRaw = seal(JSON.stringify({ ...parent, revision: parent.revision + 1 }), parent);
        checkingMirror = false; adoptNewSave();
        if (provisional || !overlay?.choices?.some(g => g.stars[2]) || !overlay.choices.some(g => g.stars[1]) ||
            codeBox.value.includes(earlyBackup) || original === localStorage.getItem(SAVE_KEY)) return "missing comparison";
      } finally { checkingMirror = provisional = false; mirrorRaw = null; activeJournal = ""; }
    },
    safeCatRestore() {
      S.setup = true; S.stars[0] = 3; S.names.g = "Mimi"; save();
      const code = makeCode();
      openMaker(); changeMaker({ ...maker.q, name: "Ivy" }); saveMaker(); pickCat("k");
      if (catName("g") !== "Mimi") return "lost chosen name";
      openBackup(); restoreBox.value = code; restoreFromCode(); time += 1;
      const draw = pillButton, primary = [];
      try {
        pillButton = (...args) => { if (args[6]) primary.push(args[4]); draw(...args); };
        render();
        if (starSum(overlay.got) !== totalStars() || missingCats(overlay.got).join() !== "Ivy" ||
            primary.at(-1) !== t("load_no")) return "unsafe replacement";
        buttons.find(b => b.label === t("load_no")).onTap();
        if (!Object.values(loadSave().ownCats).some(c => c.name === "Ivy")) return "cancel removed Ivy";
      } finally { pillButton = draw; }
    },
    stickerAndSunTaps() {
      const prior = [W,H,safeArea,pet,roomAt,decorating];
      try {
        W = 375; H = 812; safeArea = () => ({ t:0,b:0 }); S.setup = true;
        openAlbum(); albumTab = "stickers"; render();
        const tile = i => buttons.find(b => b.label.startsWith(STICKERS[i].name + ","));
        const positions = () => [1,2,6].map(i => [tile(i).x, tile(i).y]);
        const start = positions();
        for (const i of [1,2,6]) {
          tile(i).onTap(); updateToast(.8); render();
          if (toastMsg?.text !== STICKERS[i].how || !sameValue(start, positions())) return "missed or moved sticker " + i;
        }
        toastMsg = null; go("room"); decorating = false; roomFit = 0; pet = newPet(); render();
        for (const [x,y] of [[286,523],[260,535]]) {
          const hit = buttons.findLast(b => b.x <= x && x <= b.x+b.w && b.y <= y && y <= b.y+b.h);
          if (hit?.visit !== "sun") return "missed light " + x;
        }
      } finally { [W,H,safeArea,pet,roomAt,decorating] = prior; layout(); }
    },
    sweaterHem() {
      const sheet = document.createElement("canvas"); sheet.width = 320; sheet.height = 384;
      const c = sheet.getContext("2d");
      for (const clip of ["loaf","curl"]) for (let tick = 0; tick <= 10; tick++) {
        c.clearRect(0,0,320,384);
        const p = CatRig.draw(c, CatRig.sample(clip,.87+tick/120),
          {x:160,y:350,scale:4,coat:"k",outfit:{neck:"sweater"}}).paws.RF;
        const pixels = c.getImageData(Math.round(p.x)-26,Math.round(p.y),53,24).data;
        for (let i=1; i<pixels.length; i+=4) if (pixels[i]>150) return "exposed mitten " + clip + " " + tick;
      }
    },
  });
  /* ----- Version 47: delayed launches, Home and the last sweater tuck ----- */
  Object.assign(saveFixChecks, {
    delayedLegacyPrimary() {
      const before = [mirrorBest, window.setTimeout, window.setInterval, singleGame];
      try {
        let fallback, reply;
        mirrorBest = (_, boot) => { if (boot) reply = boot; };
        window.setTimeout = (fn, ms) => { if (ms === 1200) fallback = fn; };
        window.setInterval = () => {};
        S.setup = true; S.stars[0] = 3;
        const raw = seal(saveBody(S), S);
        for (const spare of [false, true]) {
          localStorage.clear(); saveNotice = ""; legacyFallback = null;
          localStorage.setItem(legacyKey, spare ? "{" : raw);
          if (spare) localStorage.setItem(legacyKey + ".good", raw);
          singleGame = checkingSave = true; levelsReady = false;
          openSavedGame(); fallback();
          if (!provisional || totalStars() !== 3 || !!saveNotice !== spare) return "incorrect recovery warning";
          reply();
          if (provisional || !!saveNotice !== spare) return "incorrect warning after mirror";
        }
      } finally {
        [mirrorBest, window.setTimeout, window.setInterval, singleGame] = before;
        legacyFallback = null; levelsReady = true; provisional = checkingMirror = checkingSave = false;
      }
    },
    delayedParentFirst() {
      S.setup = true; S.stars[0] = 3; save();
      const base = saveBody(S), revision = S.revision;
      S.stars[1] = 3;
      const parent = saveBody(S);
      S.stars[2] = 3;
      // The second launch checkpointed more often. Storage can list it first.
      for (const [writer, rev, from, body] of [["second.4",revision+1,parent,saveBody(S)],["first.1",revision,base,parent]])
        localStorage.setItem(pendingPrefix + writer, seal(JSON.stringify({writer, revision:rev, base:from, body}), parseSave(body)));
      S = loadSave(); reconcilePending();
      if (starSum(loadSave()) !== 9 || saveKeys(conflictPrefix).length || saveKeys(pendingPrefix).length) return "false save choice";
    },
    provisionalSound() {
      S.setup = S.sound = true; save();
      try {
        provisional = true; flipSetting("sound")();
        if (!activeJournal || parseSave(readRecord(localStorage.getItem(activeJournal)).body).sound) return "missing Sound change";
        flipSetting("sound")();
        if (activeJournal || saveKeys(pendingPrefix).length || !loadSave().sound) return "reverted Sound still pending";
      } finally { provisional = false; activeJournal = ""; }
    },
    shapesByLevels() {
      for (const n of [24,25,1225]) {
        this.reset(this.emptySave());
        S.setup = S.keepsakesSeen = true; S.xmasGift = xmasYear;
        for (let i=0; i<n; i++) S.stars[i] = n === 24 ? 3 : 1;
        welcomePending = S; welcomeHome();
        if ((overlay?.what === "shapes") !== (n < 25)) return "Shapes offer at " + n;
      }
    },
    leaveStickers() {
      S.setup = true;
      openAlbum(); albumTab = "stickers";
      toast(STICKERS[1].how, true); go("home");
      if (toastMsg || noticeLayout()) return "sticker shifted Home";
      openAlbum(); albumTab = "stickers";
      toast(t("photo_full")); toast(STICKERS[2].how, true); render();
      buttons.find(b => b.label === t("tab_stats")).onTap();
      if (toastMsg?.text !== t("photo_full") || toastMsg.next) return "lost warning or kept queued sticker";
    },
    sweaterTuckSpeed() {
      const cv = document.createElement("canvas"); cv.width = 320; cv.height = 384;
      const c = cv.getContext("2d");
      for (const clip of ["loaf","curl"]) {
        let last;
        for (let i=90; i<=105; i++) {
          c.clearRect(0,0,320,384);
          const p = CatRig.draw(c, CatRig.sample(clip,i/120),
            {x:160,y:350,scale:4,coat:"k",outfit:{neck:"sweater"}}).paws.RF;
          const pixels = c.getImageData(Math.round(p.x)-26,Math.round(p.y),53,24).data;
          let white = 0;
          for (let j=1; j<pixels.length; j+=4) if (pixels[j]>150) white++;
          if (i===90 && white<800 || i===105 && white || last-white>200) return clip + " abrupt tuck at " + i;
          last = white;
        }
      }
    },
  });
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
          S.pu.swipe = S.pu.bell = 2; S.spent += S.coins; S.coins = 0;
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
      const at = (n, more) => { this.reset(this.emptySave()); for (let i = 0; i < n; i++) S.stars[i] = 3; S.purr = 0; Object.assign(S, more); isDaily = false; levelIndex = n - 1; return nextGoal(); };
      if (at(19) !== "Next level brings a gift!") return "gift " + at(19);
      if (at(74) || at(3, { purr: 85 }) || at(8)) return "early news";
      if (at(9) !== t("goal_gift1")) return "cat forecast displaced next gift";
      S.stars[9] = 3;
      if (nextGoal()) return "already claimed gift";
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
    helperCards(solutions) {
      const want = (ok, msg) => { if (!ok) throw Error(msg); };
      for (let i = 0; i < 1000; i++) S.stars[i] = 3;
      S.twists = [0, 1, 2, 3, 4, 5, 6, 7]; S.pu.swipe = S.pu.bell = 0;
      want(!puOpen("swipe") && !shopList("help").some(q => q.id === "bell"), "helpers too early");
      const seen = [];
      for (let i = 899; i < 960; i++) {
        startLevel(i, false, false, true);
        if (overlay?.kind === "twist" && FUN_CARDS.includes(TWISTS[overlay.tw][1])) {
          seen.push(TWISTS[overlay.tw][1]); this.frames(2); closeTwist();
          // A second introduction waits for a win, even if she changes levels.
          startLevel(i + 1, false, false, true);
          want(!overlay, "two lessons in a row");
          const why = this.replay(i, solutions[i], false);
          want(!why, why);
        }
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
    // Long-road keepsakes and opening a level with cold bedding.
    longRoadKeepsakes() {
      const check = (ok, why) => { if (!ok) throw Error(why); };
      const old = readCode("BEAN-eyJ2IjoxLCJzIjoiQVEiLCJybSI6IkFBQUFBQUJBQUFBQUFBQUFBQUFBQUFBQUFBSSIsInJwIjpbLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsLTEsNDZdLCJyZyI6Wy0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLC0xLDE1M119-17e9");
      check(old?.stars[0] && old.room.put.bed === "b_box" && old.room.put.gpot === "gpt_berry", "old placements");
      check(KEEPSAKES.length === 13 && new Set(ROOM_ITEMS.map(it => it.n)).size === ROOM_ITEMS.length, "backup numbers");
      for (let i = 0; i < 1226; i++) S.stars[i] = 1;
      check(KEEPSAKES.filter(it => roomOwns(it.id)).length === 5, "returning player");
      this.frames(1);
      homeUI.today.onTap(); this.frames(1, .4); buttons.find(b => b.label === t("keepsakes")).onTap(); this.frames(1, .4); overlay = null;
      // A separate phone earns each reward in order. Removing earned stars
      // from the returning player correctly triggers best-save recovery.
      this.reset(this.emptySave());
      S.stars[249] = S.stars[699] = 1;
      const coins = S.coins;
      let visits = 0;
      for (const [i, it] of KEEPSAKES.entries()) {
        const { id, spot, level } = it;
        check(it.n === (i < 11 ? 154 + i : 177 + i - 11) && level === (i < 11 ? 800 + i * 100 : i === 11 ? 2000 : 2200), id + " number");
        delete S.stars[level - 1];
        openShop(); shopFilter(ROOMS[roomOfSpot(spot)].id);
        const q = shopList(S.shop.filter).find(q => q.id === id);
        check(q && shopPrice(q) > S.coins && shopStatus(q) === t("level", level), id + " in shop");
        shopAction(id);
        check(!overlay && !roomOwns(id), id + " for sale");
        S.roomView = roomOfSpot(spot); go("room"); openPicker(spot);
        const previous = roomPut(spot);
        pickThing(spot, id); pickThing(spot, id);
        check(overlay.kind === "roompick" && roomPut(spot) === previous && roomShow(spot) === id, id + " locked preview");
        S.stars[level - 1] = 1;
        pickThing(spot, id); closePicker(); decorating = false;
        check(shopOwned(q) && shopUsing(q) && roomPut(spot) === id, id + " placement");
        check(loadSave().room.put[spot] === id && readCode(makeCode()).room.put[spot] === id, id + " saved before replacement");
        this.frames(1);
        if (petSpots().includes(spot)) {
          const hit = buttons.find(b => b.visit === spot);
          check(hit && hit.w >= 44 && hit.h >= 44 && petDestination(spot).id === id, id + " visit");
          visits++;
        }
      }
      check(visits >= 3 && S.coins === coins && !S.room.own.length, "visits or cost");
      const code = makeCode(), raw = localStorage.getItem(SAVE_KEY);
      this.reset(raw);
      const placed = new Map(KEEPSAKES.map(it => [it.spot, it.id]));
      for (const [spot, id] of placed) check(roomPut(spot) === id, id + " reload");
      this.reset(this.emptySave());
      const copy = readCode(code);
      for (const [spot, id] of placed) check(copy.room.put[spot] === id, id + " backup");
      const data = JSON.parse(new TextDecoder().decode(unb64(findCode(code))));
      check(!unpackBits(data.rm, 179).length, "saved keepsake ownership");
      data.s = ""; data.rm = packBits(KEEPSAKES.map(it => it.n));
      const body = b64(new TextEncoder().encode(JSON.stringify(data)));
      const forged = readCode("BEAN-" + body + "-" + codeSum(body));
      check(forged && !forged.room.own.length && !Object.keys(forged.room.put).length, "unearned from code");
      startLevel(1299); finish("win", 0);
      check(winNews(overlay)[0].includes(t("ri_gl_comets")) && roomOwns("gl_comets"), "win line");
    },
    bedMaskReuse() {
      const clear = () => { bedArtwork.clear(); bedMasks.clear(); bedShadows.clear(); bedPrep = null; };
      clear();
      try {
        const cells = [[0, 0], [1, 0]];
        const a = bedArt("b", cells, 96), b = bedArt("o", cells.slice().reverse(), 98);
        if (a.face === b.face || a.shadow !== b.shadow || bedMasks.size !== 1) return "mask reuse";
        for (let i = 0; i < 60; i++) bedArt("g", cells, 30 + i / 2);
        if (bedMasks.size > 36 || bedShadows.size > 32 || bedArtwork.size > 32) return "cache limit";
        for (S.calm of [true, false]) {
          clear();
          prepareBed(274);
          if (bedArtwork.size || (!bedPrep.work && !bedMasks.size)) return "mask and face in one frame";
          for (let i = 0; i < LEVELS[274].beds.length; i++) {
            for (let slice = 0; slice < 512 && bedArtwork.size === i; slice++) prepareBed(274);
            if (bedArtwork.size !== i + 1) return "stalled or more than one bed per frame";
          }
          startLevel(274); overlay = null; introT = 2;
          this.frames(1);
          if (bedArtwork.size !== LEVELS[274].beds.length) return "prepared beds rebuilt";
        }
      } finally { clear(); }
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
    LAST_LEVEL_GUESS.first = solutions[0];
    LAST_LEVEL_GUESS.crowded = solutions[14];
    LAST_LEVEL_GUESS.i = Math.min(N - 1, CH - 1); LAST_LEVEL_GUESS.steps = solutions[LAST_LEVEL_GUESS.i] || [];
    const picks = pickLevels(LEVELS, CAST, g);
    const screenTests = planScreens(screens, kinds);
    const part = selfTest.hooks.part;
    const sizes = part ? SIZES.slice(part - 3, part - 2) : SIZES;
    const combos = sizes.length * 2 * 2;
    const playNames = Object.keys(playChecks).concat(Object.keys(softBedChecks)), saveNames = Object.keys(saveFixChecks);
    const screenCount = combos * (screenTests.length + screenTests.newKinds.length + picks.length + 1)
      + 4 * sizes.filter(([w]) => [320, 375, 430].includes(w)).length;
    const dataCount = 18;
    planned = N + LEVELS.filter(l => l.hint).length + dataCount + 21 /* codes */ + saveNames.length
      + screenCount + 3 /* shop and notices */ + playNames.length + soundFiles.length + 2 /* playback */ + 6 /* safety */;
    if (part) planned = 2 + (part === 1 ? N + LEVELS.filter(l => l.hint).length + dataCount + 2 :
      part === 2 ? 21 + saveNames.length + 3 + playNames.length + 1 : part === 10 ? soundFiles.length + 3 : screenCount);
    foundNote = "Found in the code: screens " + screens.join(", ") + ". Cards " + kinds.join(", ") + ". " +
      "Levels drawn in every state: " + picks.map(p => (p.i + 1) + " (" + p.why + ")").join(", ") + ".";
    tickUI(true);

    if (!part || part === 1) {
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
    }
    if (!part || part === 2) {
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
    }
    /* ----- every screen and card ----- */
    for (const saveName of ["empty save", "full save"]) {
      if (part && (part < 3 || part > 9)) break;
      g = await openGame(SIZES[0][0], SIZES[0][1], "screens");
      const json = saveName === "empty save" ? g.lib.emptySave() : g.lib.fullSave();
      for (const [w, h, sizeName, safe] of sizes) {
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

    if (part && part !== 10) return;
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
    for (const picture of ["heart", "moon", "star"]) add(firstWhere(l => l.picture === picture), picture + " picture");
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
    for (const tab of ["cats", "outfits"]) add("mycat", `My cat, ${tab} tab`, g => g.lib.mycat(tab));
    add("maker", "Make a cat, every choice", g => {
      g.ev("openMaker()");
      for (const key of g.ev("makerPages()")) { g.ev("maker.tab = " + JSON.stringify(key)); g.lib.frames(1); }
      g.ev("makerBack()");
    });
    add("goodnight", "Goodnight card", g => { g.ev("openGoodnight()"); g.lib.frames(2); g.ev("makerBack()"); });
    add("backup", "Name and saving", g => g.lib.backup(false));
    add("backup", "Name and saving, with the code boxes", g => g.lib.backup(true));
    for (const [v, name] of [[0, "Bedroom"], [1, "Kitchen"], [2, "Garden"]]) {
      add("room", `My room, ${name}, gift waiting`, g => g.lib.room(v, true));
      add("room", `My room, ${name}, gift opened`, g => g.lib.room(v, false));
    }
    add("chapters", "Chapters list, scrolled top to bottom", g => g.lib.chapters());
    for (const tab of ["chapters", "stickers", "stats"]) add("album", `Album, ${tab} tab, first and last page`, g => g.lib.album(tab));
    add("shop", "Shop", g => g.lib.shop());
    has.add("game");                                            // the game screen has its own tests (levels in every state)
    for (const s of screens) if (!has.has(s)) add(s, `Screen "${s}" (new: basic check only)`, g => g.lib.anyScreen(s));

    const cards = new Set(["win", "lose", "pause", "restart", "replace", "stuck"]);          // drawn in the level tests
    const card = (key, name, run) => { cards.add(key); list.push({ name, run }); };
    card("route", "Paw preview, restart, saved game warning and Go back", g => g.lib.gameChoices());
    card("twist", "Matching rugs card, search and undo", g => g.lib.rugLesson());
    card("today", "Today", g => { g.ev("go('home'); homeUI.today.onTap()"); g.lib.frames(1, .4); });
    card("filter", "Shop filters", g => { g.ev("openShop(); render(); buttons.find(b => b.label === 'Filter').onTap()"); g.lib.frames(1, .4); });
    card("more", "More settings", g => { g.ev("go('home'); homeUI.settings.onTap(); openMore()"); g.lib.frames(1, .4); });
    card("keepsakes", "Keepsakes", g => { g.ev("go('home'); openKeepsakes()"); g.lib.frames(1, .4); });
    card("choose", "Color shapes preview", g => g.lib.choose("shapes"));
    for (const kind of ["rules", "stars"]) card(kind, kind === "rules" ? "How to play" : "Star goals", g => {
      g.ev("startLevel(1225, false, false, true); paused = true; overlay = { kind: '" + kind + "', t: 1, delay: 0 }");
      g.lib.frames(1, .4);
    });
    card("settings", "Settings card", g => g.lib.settings());
    card("choose", "Music list card", g => g.lib.choose("music"));
    card("choose", "Meow list card", g => g.lib.choose("meow"));
    card("buy", "Buy card for every powerup, hat, neck thing and a room thing", g => g.lib.buy());
    card("note", "Love note cards", g => g.lib.note());
    card("loadsave", "Load a save card", g => g.lib.loadsave());
    card("win", "Opening, Calm, skips and scroll timing", g => g.lib.motionChecks(LAST_LEVEL_GUESS.first, LAST_LEVEL_GUESS.crowded));
    card("gift", "Gift, chest, note, calendar and result transitions", g => g.lib.rewardFrames());
    card("buy", "Coin and item flights, wear and place", g => g.lib.purchaseFrames());
    card("complete", "Finished page", g => { g.ev("go('home'); openComplete()"); g.lib.frames(1, .4); });
    card("treasure", "Preview chest contents", g => {
      g.ev("go('home'); overlay = { kind: 'treasure', n: 0, coins: 300, item: ['hat', 'bow'], t: 1, delay: 0 }");
      g.lib.frames(1, .4);
    });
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
    const list = (bad, what) => (bad.length ? plural(bad.length, what) + ": " + bad.slice(0, 5).join("; ") + (bad.length > 5 ? "; ..." : "") : null);
    record("data", `There are ${N} levels and ${solutions.length} stored solutions`, N === solutions.length ? null : "the counts are different");
    record("data", `The level count (${N}) is a whole number of chapters of ${CH}`, N > 0 && N % CH === 0 ? null : `${N % CH} levels left over`);
    record("data", "Version 50 has 2,500 levels and 100 chapters", N === 2500 && Math.ceil(N / CH) === 100 ? null : `found ${N} levels and ${Math.ceil(N / CH)} chapters`);
    const notes = g.ev("NOTES");
    const v48Notes = [
      "Good morning, my favorite person. Look how far you have come.",
      "Breakfast tastes better when you are at the table.",
      "Be gentle with yourself today. You are doing so well.",
      "Even folding laundry is nice when I am next to you.",
      "Let us have a picnic soon. You bring the smile, I bring the food.",
      "You add color to my plain days.",
      "One day we will nap by the sea. The cats can guard the snacks.",
      "Two thousand two hundred levels, and I am still your biggest fan. Good morning, love.",
    ];
    record("data", "Version 48 notes 78 and 81 to 88", notes?.length === 100 && notes.slice(88).every(note => note.trim() && note.length <= 140) && notes[77] === "Almost at two thousand. I hope every page made you smile." && v48Notes.every((v, i) => notes[i + 80] === v) ? null : "note count or requested wording changed");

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

    /* ----- Version 46 board destinations, chapter 50 and star allowances ----- */
    // Pin the result of matching each shipped board to its current or
    // archived layout. Each entry is [zero-based destination, fresh board].
    const catalog = g.ev(`(() => {
      const routes = LEVELS.slice(0, 1800).map((l, i) => {
        const j = movedSpots.get(i) ?? i;
        return [j, !!LEVELS[j]?.refit];
      });
      return [layoutHash(routes) >>> 0, layoutHash(LEVELS[1225]) >>> 0,
        LEVELS.every(({ best }) => {
          const [three, two] = starMarks(best);
          return three === best + Math.max(4, Math.ceil(best * .25)) &&
            two === best + Math.max(8, Math.ceil(best * .75));
        })];
    })()`);
    record("data", "All 1,800 v46 Continue destinations and replacements", N === 2500 && catalog[0] === 1349155639 ? null : "changed v46 table");
    record("data", "Level 1226 stays exactly where she left it", catalog[1] === 1137232049 ? null : "changed active board");
    record("data", "Every puzzle keeps its extra steps for three and two stars", catalog[2] ? null : "changed star marks");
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
