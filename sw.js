// Keeps a copy of the game on the phone so it opens with no internet.
// Online: fetch the newest files. Offline, or when the network is too slow: use the saved copy.
const CACHE = "drop-the-bean-v31";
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
const good = res => !!res && res.status === 200 && res.type === "basic" && !res.redirected;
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
    if (!good(full)) return full;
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

// Everything else: ask the network, and keep the answer if it is a good one. If the network
// fails, answers with an error, or says nothing for three seconds, hand back the saved copy.
async function fresh(event) {
  const req = event.request;
  const cache = await caches.open(CACHE);
  const saved = async () => (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? cache.match("index.html") : undefined);
  const hold = work => { try { event.waitUntil(work); } catch (e) { /* too late to ask for more time: the work still runs */ } };
  const net = fetch(req).then(res => {
    if (good(res)) hold(cache.put(req, res.clone()).catch(() => { /* storage full: still playable */ }));
    return res;
  });
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(resolve, WAIT, "slow"); });
  try {
    const first = await Promise.race([net, slow]);
    if (first !== "slow") {
      if (!first.ok) { const copy = await saved(); if (copy) return copy; }
      return first;
    }
    const copy = await saved();
    if (copy) { hold(net.catch(() => { /* a late answer still refreshes the saved copy */ })); return copy; }
    return await net;                                 // nothing saved yet: keep waiting for the network
  } catch (e) {
    return (await saved()) || Response.error();
  } finally { clearTimeout(timer); }
}

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async cache => {
    // Get the whole game fresh before switching over. A missing sound can wait.
    const core = FILES.filter(path => !path.startsWith("sounds/"));
    await cache.addAll(core.map(path => new Request(path, { cache: "reload" })));
    const sounds = FILES.filter(path => path.startsWith("sounds/"));
    await Promise.all(sounds.map(path => cache.add(path).catch(() => { /* try again when played */ })));
    return self.skipWaiting();
  }));
});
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
        if (good(res)) await music.put(req.url, res);
      }
    } catch (e) { /* could not move it: it will be fetched again when played */ }
    await caches.delete(key);
  }
  await self.clients.claim();
}
self.addEventListener("activate", e => { e.waitUntil(tidy()); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (isMusic(e.request.url)) { e.respondWith(music(e.request)); return; }
  e.respondWith(fresh(e));
});
