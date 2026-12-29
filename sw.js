// Publish: bump CACHE, finish all edits, then run node tools/make-manifest.js.
// Deploy release-manifest.json and the newly pinned sw.js with the game.
// Keeps a copy of the game on the phone so it opens with no internet.
// Stage the whole release. A silent legacy tab must close naturally.
const CACHE = "drop-the-bean-v49";
// Music lives in its own store with a name that does not change, so a new version of the
// game never throws away tracks she has already downloaded.
const MUSIC_CACHE = "drop-the-bean-music";
const FILES = ["release-manifest.json", "./", "index.html", "levels-data.js", "js/boards-46.js", "js/cat-maker.js", "js/core.js", "js/art.js", "js/board-art.js", "js/play.js", "js/screens.js", "js/fun.js", "js/room.js", "js/cat-rig.js", "js/kitchen.js", "js/kitchen-things.js",
  "js/garden.js", "js/garden-things.js", "js/notes.js", "js/album.js", "js/access.js", "js/main.js",
  "manifest.webmanifest", "icon-bean-180.png", "icon-bean-512.png", "images/real-bean.jpg", "sounds/meow-mrow.wav", "sounds/meow-soft.wav", "sounds/meow-kitten.wav",
  // recorded sound effects (first picks only; see sounds/manifest.json)
  "sounds/sfx-pickup.wav", "sounds/sfx-drop.wav", "sounds/sfx-bump.wav", "sounds/sfx-crack.wav", "sounds/sfx-tuck.wav", "sounds/sfx-tuck-2.wav", "sounds/sfx-star.wav",
  "sounds/sfx-win.wav", "sounds/sfx-coin.wav", "sounds/sfx-tap.wav", "sounds/sfx-purr.wav"];
// Music files are bigger. Each one is saved the first time it is played.
const isMusic = url => /\.(m4a|mp3)$/.test(new URL(url).pathname);
// Only a real, whole answer from this site is worth keeping: not an error page,
// not a piece of a file, not a page some Wi-Fi sign-in sent us to instead.
function good(res, url) {
  if (!res || res.status !== 200 || res.type !== "basic" || res.redirected) return false;
  const type = (res.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  const path = new URL(url).pathname;
  if (/\.js$/i.test(path)) return /^(?:text|application)\/(?:x-)?(?:java|ecma)script$/.test(type);
  const html = type === "text/html" || type === "application/xhtml+xml";
  return /\/(?:index\.html)?$/.test(path) ? html : !html;
}
// Pin the manifest itself in the worker. A server midway through deployment
// cannot substitute a different, internally consistent set of files.
const MANIFEST = "release-manifest.json";
const MANIFEST_HASH = "e493dd9c51d829e8934c58031c952d43ea8e3c228bc9dfda967397528dfc44e0";
const BACKUP = CACHE + "-good";
const required = FILES.filter(path => !path.startsWith("sounds/"));
const paths = new Map(required.map(path => [new Request(path).url, path]));
async function verified(path, response, entries) {
  if (!good(response, new Request(path).url)) return false;
  const bytes = await response.clone().arrayBuffer();
  const expected = path === MANIFEST ? { sha256: MANIFEST_HASH } : entries[path];
  if (!bytes.byteLength || (path !== MANIFEST && bytes.byteLength !== expected?.size)) return false;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("") === expected.sha256;
}
async function download(path, entries) {
  const response = await fetch(new Request(path, { cache: "reload" }));
  if (!await verified(path, response, entries)) throw Error("Invalid download: " + path);
  return response;
}
async function readManifest(response) {
  const { release, entries } = await response.clone().json();
  if (release !== CACHE || !required.every(path => path === MANIFEST || entries[path]?.size > 0))
    throw Error("Incomplete release manifest");
  return entries;
}
async function stored(cache, path, entries) {
  try {
    const response = await cache.match(path, { ignoreSearch: true });
    if (await verified(path, response, entries)) return response;
  } catch (e) { /* unavailable or damaged entry */ }
}
// Both names normally have identical pins. Even the alternate entry must
// pass verification for the requested file before it can stand in.
async function alternatePage(cache, spare, path, entries) {
  const other = path === "./" ? "index.html" : path === "index.html" ? "./" : null;
  if (!other || entries[path].sha256 !== entries[other].sha256 || entries[path].size !== entries[other].size) return;
  return await stored(cache, other, entries) || await stored(spare, other, entries);
}
function offlinePage() {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Drop the Bean</title>
    <style>body{margin:0;background:#BFE6FF;color:#252A5C;text-align:center;display:grid;min-height:100vh;
    place-items:center;font:600 16px ui-rounded,"SF Pro Rounded",system-ui,sans-serif}
    main{max-width:270px;background:white;border-radius:24px;padding:22px 12px}
    button{font:inherit;color:inherit;border:0;border-radius:28px;padding:14px 35px;background:#FFE35A}</style>
    <main><strong>We couldn't open the game.</strong><p>Connect to the internet and try again.</p>
    <button onclick="location.reload()">Try again</button></main></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
async function store(cache, path, response, entries) {
  await cache.put(path, response.clone());
  if (!await stored(cache, path, entries)) throw Error("Could not verify cached " + path);
}
// A miss may only be filled with these exact bytes, even when Cache
// Storage is unavailable. Never splice tomorrow's script into this page.
async function shellFile(path, entries) {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await stored(cache, path, entries);
  if (hit) return hit;
  const spare = await caches.open(BACKUP).catch(() => null);
  const response = await stored(spare, path, entries) || await alternatePage(cache, spare, path, entries) || await download(path, entries);
  if (cache) {
    try { await store(cache, path, response, entries); } catch (e) { /* still playable */ }
  }
  return response;
}
async function shellResponse(path) {
  try {
    const manifest = await shellFile(MANIFEST);
    if (path === MANIFEST) return manifest;
    return await shellFile(path, await readManifest(manifest));
  } catch (e) { return path === "./" || path === "index.html" ? offlinePage() : new Response("", { status: 503 }); }
}
const WAIT = 3000;                 // how long the network gets before the saved copy is used

// A phone asks for music in pieces ("ranges"). Keep the whole file and hand out the piece asked for.
async function music(req) {
  let cache, full;
  try {
    cache = await caches.open(MUSIC_CACHE);
    full = await cache.match(req.url);
  } catch (e) { /* the song can still play online */ }
  if (!full) {
    try { full = await fetch(req.url); } catch (e) { return new Response("", { status: 503 }); }
    if (!good(full, req.url)) return full;
    if (cache) {
      try { await cache.put(req.url, full.clone()); } catch (e) { /* no room to keep this song */ }
    }
  }
  const header = req.headers.get("range");
  if (header === null) return full;
  const buf = await full.arrayBuffer(), len = buf.byteLength;
  const range = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  const invalid = () => new Response(null, { status: 416, headers: { "Content-Range": `bytes */${len}` } });
  if (!range || (!range[1] && !range[2])) return invalid();
  // With no start, the phone wants the last few bytes of the song.
  const start = range[1] ? Number(range[1]) : Math.max(0, len - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), len - 1) : len - 1;
  if (start >= len || end < start) return invalid();
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    "Content-Type": full.headers.get("Content-Type") || "audio/mp4", "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${start}-${end}/${len}`, "Content-Length": String(end - start + 1) } });
}

async function fresh(event) {
  const req = event.request;
  const path = paths.get(req.url.split("?")[0]);
  if (path) return shellResponse(path);
  let cache;
  try { cache = await caches.open(CACHE); }
  catch (e) {
    if (req.mode !== "navigate") return fetch(req);
  }
  async function saved() {
    if (req.mode === "navigate") return shellResponse("index.html");
    try {
      const copy = await cache.match(req, { ignoreSearch: true });
      if (good(copy, req.url)) return copy;
    } catch (e) { /* cache unavailable: try the network */ }
  }
  // Assets still race the saved copy. A late, valid answer can refresh it.
  const net = fetch(req).then(res => {
    if (cache && good(res, req.url)) {
      const put = cache.put(req, res.clone()).catch(() => { /* no room */ });
      try { event.waitUntil(put); } catch (e) { /* response already sent */ }
    }
    return res;
  });
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(resolve, WAIT, null); });
  try {
    const first = await Promise.race([net, slow]);
    if (first && good(first, req.url)) return first;
    const copy = await saved();
    if (copy) {
      if (!first) event.waitUntil(net.catch(() => {}));
      return copy;
    }
    return first || await net;
  } catch (e) {
    return (await saved()) || Response.error();
  } finally { clearTimeout(timer); }
}

// Stage every required byte before touching either copy. The previous
// worker stays active until the new generation and its spare both verify.
async function install() {
  const manifest = await download(MANIFEST);
  const entries = await readManifest(manifest);
  const assets = await Promise.all(required.map(async path =>
    [path, path === MANIFEST ? manifest : await download(path, entries)]));
  for (const name of [CACHE, BACKUP]) {
    const cache = await caches.open(name);
    await Promise.all(assets.map(([path, response]) => store(cache, path, response, entries)));
  }
}
// Rebuild from a complete, verified set. Even offline, the spare can
// supply evicted entries. A failed repair never deletes a working copy.
async function repair() {
  const cache = await caches.open(CACHE), spare = await caches.open(BACKUP);
  async function recover(path, entries) {
    const a = await stored(cache, path, entries), b = await stored(spare, path, entries);
    return { path, a, b, response: a || b || await alternatePage(cache, spare, path, entries) || await download(path, entries) };
  }
  const manifest = await recover(MANIFEST);
  const entries = await readManifest(manifest.response);
  const assets = await Promise.all(required.map(path => path === MANIFEST ? manifest : recover(path, entries)));
  for (const { path, a, b, response } of assets) {
    if (!a) await store(cache, path, response, entries);
    if (!b) await store(spare, path, response, entries);
  }
}
self.addEventListener("message", e => {
  if (e.data === "open-save" && e.ports[0]) {
    // An uncontrolled first visit can outlive the installation. Check
    // the other game windows too, including hidden and frozen ones.
    e.waitUntil(gameWindows().then(open => {
      e.ports[1]?.postMessage(open.length === 1 && open[0].id === e.source?.id);
      return Promise.all(open.filter(c => c.id !== e.source?.id).map(identify));
    })
      .then(replies => e.ports[0].postMessage(replies.every(Boolean) ? CACHE : "busy")));
    return;
  }
  if (e.data === "check-pages") { e.waitUntil(takeOver()); return; }
  if (e.data !== "repair-shell" || !e.ports[0]) return;
  e.waitUntil(repair().then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)));
});
async function gameWindows() {
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return open.filter(c => !c.url || ["./", "index.html"].some(path =>
    new Request(path).url === c.url.split(/[?#]/)[0]));
}
function identify(client) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const done = ok => { clearTimeout(timer); channel.port1.close(); resolve(ok); };
    const timer = setTimeout(() => done(false), 2000);
    channel.port1.onmessage = e => done(e.data === CACHE);
    try { client.postMessage("bean-version", [channel.port2]); }
    catch (e) { done(false); }
  });
}
// Do not keep the install event alive for a stuck page. Finish installing
// and let the browser activate on the last close, even while offline.
async function takeOver() {
  const pages = new Map();
  try {
    for (;;) {
      const open = await gameWindows();
      let waiting = false;
      for (const client of open) {
        const now = performance.now();
        let page = pages.get(client.id);
        if (!page) {
          const channel = new MessageChannel();
          page = { since: now, port: channel.port1 };
          pages.set(client.id, page);
          page.port.onmessage = e => { page.reply = e.data; };
          try { client.postMessage("prepare-update", [channel.port2]); }
          catch (e) { /* check for closure on the next pass */ }
        }
        if (page.reply === "ready and saved") continue;
        const age = now - page.since;
        if (age >= (page.reply ? 10000 : 4000)) return; // silence is never consent
        waiting = true;
      }
      if (!waiting) {
        // No clients: prefer native activation (also covers a new v46
        // navigation racing this snapshot while the old worker is active).
        if (!open.length && self.registration?.active) return;
        return self.skipWaiting();
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  } finally {
    for (const page of pages.values()) page.port.close();
  }
}
// An active v46 page cannot answer prepare-update. Make the verified
// release eligible for native activation immediately on the last close,
// even if she reopens within the old four-second polling window.
// Newer clients can request the saved-page handshake once installed.
self.addEventListener("install", e => {
  e.waitUntil(install().then(() => {
    if (!self.registration?.active) return takeOver();
  }));
});
// A new version clears out the old game files. Music found in an old store is moved into
// the music store first, so nothing she already downloaded has to be fetched again.
async function tidy() {
  const music = await caches.open(MUSIC_CACHE);
  for (const key of await caches.keys()) {
    if (key === CACHE || key === BACKUP || key === MUSIC_CACHE || !key.startsWith("drop-the-bean-")) continue;   // never touch other apps on this site
    try {
      const old = await caches.open(key);
      for (const req of await old.keys()) {
        if (!isMusic(req.url) || await music.match(req.url)) continue;
        const res = await old.match(req);
        if (good(res, req.url)) await music.put(req.url, res);
      }
    } catch (e) { /* could not move it: it will be fetched again when played */ }
    await caches.delete(key);
  }
}
// Optional effects must never decide if a release can activate.
async function effects() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(FILES.filter(path => path.startsWith("sounds/")).map(async path => {
    const req = new Request(path, { cache: "reload" });
    const res = await fetch(req);
    if (good(res, req.url)) await cache.put(req, res);
  }));
}
self.addEventListener("activate", e => {
  const optional = Promise.allSettled([tidy(), effects()]);
  // A stalled audio host must not hold up the first launch.
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, WAIT); });
  e.waitUntil(Promise.race([optional, timeout]).finally(() => clearTimeout(timer)));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (isMusic(e.request.url)) { e.respondWith(music(e.request)); return; }
  e.respondWith(fresh(e));
});
