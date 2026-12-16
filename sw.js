// Keeps a copy of the game on the phone so it opens with no internet.
// Install stages a complete release. Only activation switches the shell.
const CACHE = "drop-the-bean-v35";
// Music lives in its own store with a name that does not change, so a new version of the
// game never throws away tracks she has already downloaded.
const MUSIC_CACHE = "drop-the-bean-music";
const FILES = ["./", "index.html", "levels-data.js", "js/core.js", "js/art.js", "js/play.js", "js/screens.js", "js/room.js", "js/kitchen.js", "js/kitchen-things.js",
  "js/garden.js", "js/garden-things.js", "js/notes.js", "js/album.js", "js/main.js",
  "manifest.webmanifest", "icon-180.png", "icon-512.png", "images/real-bean.jpg", "sounds/meow-mrow.wav", "sounds/meow-soft.wav", "sounds/meow-kitten.wav",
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
const shell = url => /\/(?:index\.html|levels-data\.js|js\/[^/]+\.js)?$/.test(new URL(url).pathname);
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
  const req = event.request, fixed = shell(req.url);
  let cache;
  try { cache = await caches.open(CACHE); }
  catch (e) { return fetch(req); }
  async function saved() {
    try {
      const copy = await cache.match(req, { ignoreSearch: true });
      if (good(copy, req.url)) return copy;
      if (req.mode === "navigate") {
        const home = await cache.match("index.html");
        if (good(home, new URL("index.html", req.url))) return home;
      }
    } catch (e) { /* cache unavailable: try the network */ }
  }
  // Never refresh an individual script in the active release.
  if (fixed) {
    const copy = await saved();
    if (copy) return copy;
    return fetch(req);
  }

  // Assets still race the saved copy. A late, valid answer can refresh it.
  const net = fetch(req).then(res => {
    if (good(res, req.url)) {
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

// The release number changes at publish. Fetch past the HTTP cache and
// reject captive portals before putting any part of the new shell on disk.
// Let the browser wait for old clients to close before switching workers.
async function install() {
  const cache = await caches.open(CACHE);
  const assets = await Promise.all(FILES.map(async path => {
    try {
      const req = new Request(path, { cache: "reload" });
      const res = await fetch(req);
      if (!good(res, req.url)) throw new Error("Invalid download: " + path);
      return { req, res };
    } catch (e) {
      if (!path.startsWith("sounds/")) throw e;
    }
  }));
  await Promise.all(assets.filter(Boolean).map(async ({ req, res }) => {
    try { await cache.put(req, res); }
    catch (e) { if (!new URL(req.url).pathname.includes("/sounds/")) throw e; }
  }));
}
self.addEventListener("install", e => { e.waitUntil(install()); });
// A new version clears out the old game files. Music found in an old store is moved into
// the music store first, so nothing she already downloaded has to be fetched again.
async function tidy() {
  const music = await caches.open(MUSIC_CACHE);
  for (const key of await caches.keys()) {
    if (key === CACHE || key === MUSIC_CACHE || !key.startsWith("drop-the-bean-")) continue;   // never touch other apps on this site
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
self.addEventListener("activate", e => { e.waitUntil(tidy()); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (isMusic(e.request.url)) { e.respondWith(music(e.request)); return; }
  e.respondWith(fresh(e));
});
