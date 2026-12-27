"use strict";
/* ==================================================================
   DROP THE BEAN - screens: home with the level pages, the game,
   My cat, Shop, and the pop-up cards.
=================================================================== */

let repairingShell = false, repairFailed = false;
function retryShell() {
  if (repairingShell) return;
  const worker = window.navigator?.serviceWorker?.controller;
  if (!worker) return window.location.reload();
  repairingShell = true;
  drawLoadError();
  const channel = new MessageChannel();
  const finish = ok => {
    clearTimeout(timeout);
    channel.port1.close();
    if (ok) return window.location.reload();
    repairingShell = false;
    repairFailed = true;
    drawLoadError();
  };
  const timeout = setTimeout(() => finish(false), 15000);
  channel.port1.onmessage = e => finish(e.data === true);
  try { worker.postMessage("repair-shell", [channel.port2]); }
  catch (e) { finish(false); }
}
// Only the Retry control is live until the level set is available.
function drawLoadError() {
  buttons = [];
  const w = Math.min(332, W - 32), x = (W - w) / 2, y = (H - 206) / 2;
  ctx.fillStyle = "#BFE6FF"; ctx.fillRect(0, 0, W, H);
  card(x, y, w, 206);
  fitLabel(repairFailed ? "Connect to the internet and retry." : "Couldn't load the levels.", W / 2, y + 48, 21, w - 28, INK, 900);
  fitLabel("Your progress hasn’t been changed.", W / 2, y + 84, 15, w - 24, SOFT, 700);
  pillButton(W / 2 - 90, y + 120, 180, 50, repairingShell ? "Checking…" : "Retry", retryShell, true);
  if (repairingShell) buttons = [];
  if (typeof gameAccess !== "undefined") gameAccess.sync();
}

/* ---------- shared pieces ---------- */
Object.assign(WORDS.en, {
  move_goal: "3 stars in {0} steps or fewer", move_done: "{0} steps",
  paw_moves: "{0} steps", paw_one: "1 step", replace_warn: "Your saved steps will be cleared.",
  h_oneway: ["New: arrow tiles go one way.", "Slide onto and off an arrow in the direction it points."],
  daily_intro: "Play your first level to meet Daily nap.",
  upright: "Make the window taller to play.",
});

function coinPill(x, y, value = S.coins, bump = 0) {
  if (purchase && screen !== "game") {
    const age = time - purchase.at;
    purchase.bank = [x + 19, y + 17];
    if (!S.calm) {
      value += Math.round(purchase.price * (1 - easeInOutSine(age / 0.75)));
      bump = catPulse(age, 0.20);
    }
  }
  ctx.save();
  if (!S.calm && bump) scaleAt(x + 43, y + 17, 1 + bump * 0.12);
  pill(x, y, 86, 34);
  drawCoin(x + 19, y + 17, 11);
  fitLabel(String(value), x + 55, y + 18, 16, 53, INK, 800);
  ctx.restore();
}
function starPill(x, y) {
  pill(x, y, 86, 34);
  drawStar(x + 19, y + 17, 10, true);
  label(String(totalStars()), x + 55, y + 18, 16);
}
function fitLabel(text, x, y, size, maxW, color, weight) {
  label(text, x, y, size, color, weight || 700, "center", maxW);
}
// A round cushion. "cols": its edge, top and middle colors (orange unless given).
// Lit from the upper left like the puzzle beds: a round roll, a stitched
// groove and a soft top. Painted once for each size and color.
const cushionArt = new Map();
function cushion(x, y, s, cols) {
  const [edge, top, mid] = cols || ["#B9590A", "#FF8A1F", "#FFE3B8"], dpr = cv.width / W || 1;
  const size = Math.ceil(s * dpr / 8) * 8, id = edge + top + mid + size;
  let art = cushionArt.get(id);
  if (!art) {
    if (cushionArt.size > 24) cushionArt.clear();
    art = document.createElement("canvas");
    art.width = Math.ceil(size * 1.32); art.height = Math.ceil(size * .76);
    const g = art.getContext("2d"), k = size;
    g.translate(art.width / 2, art.height / 2 - k * .03);
    const ring = (dy, rx, ry, fill) => { g.beginPath(); g.ellipse(0, k * dy, k * rx, k * ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    const light = (x0, y0, x1, y1, ...stops) => { const p = g.createLinearGradient(x0 * k, y0 * k, x1 * k, y1 * k); stops.forEach((c, i) => p.addColorStop(i / (stops.length - 1), c)); return p; };
    ring(.08, .63, .30, "rgba(20, 28, 90, 0.18)");
    ring(.035, .62, .30, light(-.5, 0, .5, .2, edge, mix(edge, INK, .22)));
    ring(0, .605, .275, light(-.4, -.25, .35, .28, mix(top, "#FFFFFF", .42), top, mix(top, edge, .55)));
    ring(-.004, .50, .212, mix(top, edge, .62));
    ring(.006, .487, .20, light(-.35, -.18, .3, .2, mix(mid, top, .30), mid, mix(mid, "#FFFFFF", .6)));
    g.beginPath(); g.ellipse(0, k * .004, k * .452, k * .175, 0, 0, Math.PI * 2);
    g.setLineDash([k * .022, k * .018]); g.lineCap = "round"; g.lineWidth = k * .007; g.strokeStyle = mix(top, edge, .35); g.stroke();
    g.setLineDash([]); g.beginPath(); g.ellipse(0, -k * .012, k * .555, k * .243, 0, Math.PI * 1.08, Math.PI * 1.52);
    g.lineWidth = k * .018; g.strokeStyle = "rgba(255,255,255,.55)"; g.stroke();
    cushionArt.set(id, art);
  }
  const w = art.width / size * s, h = art.height / size * s;
  ctx.drawImage(art, x - w / 2, y - h / 2 + s * .03, w, h);
}

/* ==================================================================
   HOME: a stage for her cat. A small logo, her cat big on a cushion in a
   soft corner of her room, the daily nap pillow, the chapter she is in,
   and one big Play button. The 25 level beds live in the Levels tab.
   A tab bar sits at the bottom of the five main screens.
=================================================================== */
let page = -1;                                   // which block of 25 levels is showing (Levels tab)
const pageOf = i => Math.floor(i / CHAPTER_SIZE);
function showLevel(i) { page = pageOf(Math.max(0, Math.min(LEVELS.length - 1, i))); }

/* ---------- the tab bar ---------- */
const TAB_H = 62;
const TABS = [["levels", "t_levels"], ["mycat", "mycat"], ["home", "t_home"], ["room", "t_room"], ["album", "album"]];
const tabTop = () => H - safeArea().b - TAB_H;          // where the tab bar starts: screens keep above it
// A narrow split window can lose most of a phone's height. Scroll its
// menu above the fixed tabs, including the native inputs and their hits.
let menuScroll = null;
function beginMenu(noticeHeight = 0) {
  const short = shortWide() || (screen === "mycat" && !S.setup);
  let min = short ? 320 : 450;
  if (screen === "shop") min = short ? 314 : 510;
  if (screen === "home") min = short ? 360 : 412;
  if (screen === "room") min = 320;
  if (screen === "maker" || screen === "goodnight") min = short ? 344 : 516;
  const minH = min + safeArea().b + topY - 8;
  if (H >= minH || screen === "game" || screen === "chapters") {
    menuScroll = null;
    return;
  }
  const end = hasTabs() ? tabTop() - (screen === "home" ? 70 : 0) : H - safeArea().b;
  const offset = Math.min(minH - H, menuScroll?.owner === screen ? menuScroll.offset : 0);
  const top = noticeHeight ? topY - 8 : 0;
  menuScroll = { owner: screen, height: H, top, end, overflow: minH - H, offset };
  H = minH;
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, end - top); ctx.clip(); ctx.translate(0, -offset);
}
function endMenu() {
  if (!menuScroll) return;
  const { height, top, end, offset } = menuScroll;
  ctx.restore();
  H = height;
  const input = b => b && b.y >= top + offset && b.y + b.h <= end + offset ? { ...b, y: b.y - offset } : null;
  if (screen === "mycat") nameBox = input(nameBox);
  if (screen === "maker" || screen === "goodnight") makerBox = input(makerBox);
  if (screen === "goodnight" && night.hold) night.box = input(night.box);
  if (screen === "backup") {
    playerBox = input(playerBox); codeBoxAt = input(codeBoxAt); restoreBoxAt = input(restoreBoxAt);
  }
  buttons = buttons.map(b => {
    const y = Math.max(top, b.y - offset);
    return { ...b, y, h: Math.min(b.y - offset + b.h, end) - y };
  }).filter(b => b.h >= MIN_TAP);
  const track = end - topY - 10, thumb = track * track / (track + menuScroll.overflow);
  rr(W - 8, topY + (track - thumb) * offset / menuScroll.overflow, 4, thumb, 2); fs(SOFT);
  if (menuScroll.play) menuScroll.play();
}
const TAB_SCREENS = ["home", "levels", "room", "album"];
const hasTabs = () => TAB_SCREENS.includes(screen) || (screen === "mycat" && S.setup);
// Keep the old indicator until the new selection has been drawn once.
const indicators = new Map();
function indicator(key, index, draw) {
  let m = indicators.get(key);
  if (!m || m.screen !== screenAt && key !== "main") m = { from: index, to: index, at: -9, screen: screenAt };
  if (m.to !== index) m = { from: m.to, to: index, at: time, screen: screenAt };
  indicators.set(key, m);
  const u = easeInOutSine((time - m.at) / 0.20);
  if (u < 1) animateUntil(m.at + 0.20);
  if (S.calm || m.from < 0 || m.to < 0) {
    ctx.save();
    if (m.from >= 0 && u < 1) { ctx.globalAlpha = 1 - u; draw(m.from); }
    if (m.to >= 0) { ctx.globalAlpha = u; draw(m.to); }
    ctx.restore();
  } else draw(lerp(m.from, m.to, u));
}
function chipIndicator(key, index, x, y, step) {
  indicator(key, index, i => {
    rr(x + i * step - 18, y, 36, 4, 2); fs("#CF5B16");
  });
}
function chapterAnchor(next = nextUnsolved()) {
  if (!S.stars[next]) return pageOf(next);
  if (S.spot) return pageOf(S.spot.level);
  if (page >= 0 && page < chapCount()) return page;
  return Number.isInteger(S.lastChapter) && S.lastChapter >= 0 && S.lastChapter < chapCount() ? S.lastChapter : 0;
}
function goTab(where) {
  if (where === "levels" && (page < 0 || (screen === "home" && S.spot && S.stars[nextUnsolved()]))) page = chapterAnchor();
  if (where !== "mycat") catFromShop = false;
  if (where === "album") openAlbum(); else go(where);
  fade = 0.8;
}
function tabIcon(id, cx, cy, k, col) {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (id === "levels") {                                   // a little bed
    rr(cx - 12 * k, cy - 2 * k, 24 * k, 11 * k, 4 * k); ctx.stroke();
    rr(cx - 9 * k, cy - 8 * k, 9 * k, 6 * k, 3 * k); ctx.fill();
  } else if (id === "mycat") {                             // a cat face
    ctx.beginPath(); ctx.moveTo(cx - 11 * k, cy + 2 * k); ctx.lineTo(cx - 10 * k, cy - 11 * k); ctx.lineTo(cx - 4 * k, cy - 6 * k);
    ctx.lineTo(cx + 4 * k, cy - 6 * k); ctx.lineTo(cx + 10 * k, cy - 11 * k); ctx.lineTo(cx + 11 * k, cy + 2 * k);
    ctx.quadraticCurveTo(cx, cy + 13 * k, cx - 11 * k, cy + 2 * k); ctx.stroke();
    oval(cx - 4 * k, cy, 1.6 * k, 1.6 * k); ctx.fill(); oval(cx + 4 * k, cy, 1.6 * k, 1.6 * k); ctx.fill();
  } else if (id === "home") {                              // a house
    ctx.beginPath(); ctx.moveTo(cx - 12 * k, cy - 1 * k); ctx.lineTo(cx, cy - 12 * k); ctx.lineTo(cx + 12 * k, cy - 1 * k); ctx.stroke();
    rr(cx - 8 * k, cy - 3 * k, 16 * k, 14 * k, 2 * k); ctx.stroke();
    rr(cx - 2.5 * k, cy + 3 * k, 5 * k, 8 * k, 1.5 * k); ctx.fill();
  } else if (id === "room") {                              // a sofa
    rr(cx - 12 * k, cy - 6 * k, 24 * k, 9 * k, 3 * k); ctx.stroke();
    rr(cx - 14 * k, cy - 1 * k, 28 * k, 9 * k, 3 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 10 * k, cy + 8 * k); ctx.lineTo(cx - 10 * k, cy + 11 * k); ctx.moveTo(cx + 10 * k, cy + 8 * k); ctx.lineTo(cx + 10 * k, cy + 11 * k); ctx.stroke();
  } else {                                                 // a photo
    rr(cx - 12 * k, cy - 9 * k, 24 * k, 19 * k, 3 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 9 * k, cy + 7 * k); ctx.lineTo(cx - 3 * k, cy); ctx.lineTo(cx + 1 * k, cy + 4 * k); ctx.lineTo(cx + 4 * k, cy + 1 * k); ctx.lineTo(cx + 9 * k, cy + 7 * k); ctx.stroke();
    oval(cx + 5 * k, cy - 4 * k, 2 * k, 2 * k); ctx.fill();
  }
}
const tabButtons = TABS.map(([id, key]) => ({ id, title: t(key), onTap: () => { if (screen !== id) goTab(id); } }));
function drawTabBar() {
  const bottom = safeArea().b, y = H - bottom - TAB_H, w = W / TABS.length;
  ctx.fillStyle = "rgba(20, 28, 90, 0.10)"; ctx.fillRect(0, y - 3, W, 3);
  ctx.fillStyle = "#FFFDF8"; ctx.fillRect(0, y, W, TAB_H + bottom);
  let active = -1;
  for (let i = 0; i < TABS.length; i++) if (TABS[i][0] === screen) active = i;
  chipIndicator("main", active, w / 2, y, w);
  for (let i = 0; i < TABS.length; i++) {
    const box = tabButtons[i], id = box.id;
    const cx = w * (i + 0.5), on = screen === id || (id === "levels" && screen === "chapters"), mid = id === "home";
    if (mid) { ctx.fillStyle = on ? "#FFE9C7" : "#F3EEE6"; oval(cx, y + 22, 24, 20); ctx.fill(); }
    tabIcon(id, cx, y + 21, mid ? 1.15 : 1, on ? INK : "#7C84B0");
    fitLabel(box.title, cx, y + 47, 13, w - 4, on ? INK : SOFT, on ? 900 : 700);
    box.label = box.title; box.state = on;
    placeButton(box, w * i, y, w, TAB_H);
  }
}

/* ---------- top bar: coins (opens the Shop), stars, and a quiet gear (Settings) ---------- */
let shopFrom = "home", catFromShop = false, shopDecorating = false, backupFrom = "home";
function openShop(from = screen) {
  if (S.firstPlay) shopFilter(S.shop.filter);
  if (!catFromShop) {
    shopFrom = from;
    shopDecorating = from === "room" && decorating;
    shopTry = {};
  }
  catFromShop = false;
  shopVel = 0; shopBox = null;
  go("shop");
}
function leaveShop() {
  go(shopFrom);
  if (screen === "mycat") myCatFresh = false;
  if (screen === "room") decorating = shopDecorating;
}
function visitMyCat() {
  catFromShop = true;
  go("mycat");
}
function readyChest(cx, y) {
  for (let n = 0; n < chapCount(); n++) if (chestReady(n)) {
    drawChest(cx, y + 26, 30, false);
    label(t("open_chest"), cx, y + 37, 14, "#602906", 800);
    buttons.push({ x: cx - 34, y, w: 68, h: 48, label: "Open chest for chapter " + (n + 1), onTap: () => openChest(n) });
    return true;
  }
}
// Resolve the pin once per visit, including after a restore or changing rooms.
let goalCache;
function pinnedItem() {
  const id = S.shop.goal;
  if (!id) return null;
  if (goalCache?.shop !== S.shop || goalCache.id !== id || goalCache.at !== screenAt) {
    let item;
    for (const filter of ["sets", "hat", "neck", "bedroom", "kitchen", "garden"]) {
      const q = shopList(filter).find(p => p.id === id);
      if (q) { item = { ...q, filter: bedroomSet(q) ? "bedroom" : filter }; break; }
    }
    goalCache = { shop: S.shop, id, at: screenAt, item };
  }
  const q = goalCache.item;
  return q && !shopOwned(q) && !shopLocked(q) ? q : null;
}
function pinGoal(q) {
  if (S.shop.goal === q.id) delete S.shop.goal;
  else S.shop.goal = q.id;
  save(); buttons = [];
}
// Home controls keep their slots. Re-evaluate eligibility every draw,
// including gift priority and the cat that currently owns the hit zone.
function playDaily() {
  const pick = dailyIndex();
  if (pick < 0) toast(t("daily_intro")); else startLevel(pick, true);
}
const homeUI = {
  bank: { label: "Open shop", onTap: () => openShop(screen) },
  shop: { text: .46, box: {} }, play: { text: .36, box: {} },
  settings: { label: t("settings"), onTap: () => { overlay = { kind: "settings", t: 0, delay: 0 }; } },
  cat: {}, daily: { onTap: () => dailyDone() ? homeUI.week.onTap() : playDaily() },
  week: { onTap: () => { overlay = { kind: "calendar", t: 0, delay: 0, at: time }; } },
  keepsakes: { label: "Keepsakes", onTap: openKeepsakes },
  chapter: { onTap: () => { showLevel(homeUI.next); goTab("levels"); } },
  start: () => startLevel(homeUI.next),
};
function topBar() {
  coinPill(16, topY + 2);
  placeButton(homeUI.bank, 16, topY - 3, 86, 48);
  const middle = (W - 44) / 2;
  if (screen === "home") {
    if (!menuScroll || shortWide() || !readyChest(middle, topY - 2))
      pillButton(middle - 32, topY + 2, 64, 34, WORDS.en.shop, openShop, false, homeUI.shop);
  } else readyChest(middle, topY - 2);
  starPill(W - 16 - 44 - 86, topY + 2);
  const gx = W - 16 - 22, gy = topY + 19;                     // the gear
  ctx.strokeStyle = secondaryInk; ctx.fillStyle = secondaryInk; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 8, gy + Math.sin(a) * 8); ctx.lineTo(gx + Math.cos(a) * 12, gy + Math.sin(a) * 12); ctx.stroke(); }
  ctx.lineWidth = 3; oval(gx, gy, 8, 8); ctx.stroke();
  placeButton(homeUI.settings, gx - 24, topY - 3, 48, 48);
}

/* ---------- the stage ---------- */
// All times are local to a visible companion. Only decisions consume random
// numbers. The painted pose and the delayed tail are functions of elapsed time.
function beanStyle(nod, lean, lids, pupil, ears, wrap, curl, content, tempo, favourites) {
  return { nod, lean, lids, pupil, ears, wrap, curl, content, tempo, favourites: favourites.split(" ") };
}
const BEAN_CHANNELS = ["nod", "lean", "lids", "pupil", "ears", "wrap", "curl", "content"];
const BEAN_MOODS = {
  //                  nod   lean   lids pupil  ears  wrap  curl mouth closed, tempo, favourite cues
  happy:        beanStyle(-1.2,  .018, .12, 1.05, -.2, .00, .94, .00, 1.05, "paw knead flick scratch"),
  curious:      beanStyle(-2.6, -.035, .00, 1.14, -.7, .08, .46, .65, 1.08, "look tilt curiosity"),
  sleepy:       beanStyle( 4.2, -.046, .92,  .90, 1.1, .48, .00, 1.0,  .82, "droop yawn stretch"),
  excited:      beanStyle(-3.4,  .045, .00, 1.21, -.6, .00, .24, .00, 1.18, "paw curiosity flick scratch"),
  relaxed:      beanStyle( 1.4, -.012, .23,  .96,  .5, .32, .08, .92,  .90, "wash shift stretch"),
  surprised:    beanStyle(-3.8,  .000, .00, 1.27,  -1, .00, .00, .78, 1.2, "look"),
  playful:      beanStyle(-.5,  -.065, .04, 1.17, -.4, .14, .65, .06, 1.14, "paw tilt flick scratch"),
  affectionate: beanStyle( 1.6,  .058, .32, 1.08,  .8, .17, .83, .40,  .92, "knead shift wash"),
};
const BEAN_ACTIONS = {
  // duration, cooldown after finishing, relative weight
  look: [2.3, 4, 4], tilt: [1.6, 6, 2], curiosity: [2, 7, 2],
  shift: [1.65, 6, 2], paw: [1, 7, 2], flick: [1.1, 4, 3],
  wash: [2.8, 18, 2], stretch: [1.7, 16, 1], knead: [2.5, 10, 2],
  droop: [2.5, 12, 1], yawn: [2.1, 16, 1], invite: [1.95, 5, 0],
  scratch: [3.6, 13, 4],                         // rakes her cushion. Home only: My room has rugs and posts
};
// Keep the room's repertoire and cadence independent of the Home stage.
const HOME_ACTIONS = { ...BEAN_ACTIONS, wash:[3.05,18,3], stretch:[2.9,16,3], knead:[2.95,10,3],
  scratch:[3.6,13,1], walk:[6.4,19,6], loaf:[8,15,3], yarn:[3.4,18,4] };
const HOME_KEYS = Object.keys(HOME_ACTIONS);
let beanSeed;
function homeLife(seed) {
  beanSeed ??= Math.random() * 4294967296 >>> 0;
  let n = seed ?? (beanSeed = (Math.imul(beanSeed,1664525) + 1013904223) >>> 0);
  for (const c of "home"+S.hero) n = Math.imul(n ^ c.charCodeAt(0),16777619);
  function stream(salt) {
    let i = n ^ salt;
    return () => ((i = (Math.imul(i,1664525)+1013904223) >>> 0) / 4294967296);
  }
  const b = beanLife("home",stream(1));
  b.eyes = stream(17); b.side = stream(39);
  b.hour = new Date().getHours();
  return b;
}
const BEAN_QUIET = ["look", "tilt", "invite"];
const BEAN_KEYS = Object.keys(BEAN_ACTIONS);
const BEAN_FEELINGS = ["happy", "curious", "sleepy", "excited", "relaxed", "playful", "affectionate"];
function beanLife(scene, random = Math.random) {
  return { scene, random, now: 0, tick: 0, mood: "happy", from: { ...BEAN_MOODS.happy },
    neck: {}, follow: catFollow(), mix: {}, changed: -1, blend: .6, dwell: 6, next: scene === "room" ? 1.8 : 1.2, cool: {}, action: null,
    blinkAt: 2, blinkEnd: -1, left: 3.3, right: 6.4, last: 0, touched: -99, affection: 0,
    requests: 0, attention: 22 + random() * 12, nap: 68 + random() * 16, sleep: 0,
    taps: 0, startled: -9, reaction: null, pose: {}, finger: { eyes: 0, head: 0, y: 0, tx: 0, ty: 0, at: 0 },
    bounds: { plume: new Float64Array(16) } };
}
function beanMoodMix(b, now) {
  const u = catEase(now - b.changed, b.blend), to = BEAN_MOODS[b.mood];
  for (const i of BEAN_CHANNELS) b.mix[i] = lerp(b.from[i], to[i], u);
  return b.mix;
}
function beanMood(b, mood, now, dwell) {
  beanMoodMix(b, now);
  for (const i of BEAN_CHANNELS) b.from[i] = b.mix[i];
  b.changed = now; b.mood = mood; b.dwell = now + dwell;
  b.blend = mood === "surprised" || b.from.pupil > 1.22 ? .3 : .58;
}
function beanAction(b, name, now) {
  const home = b.scene === "home";
  const [duration, rest] = (home ? HOME_ACTIONS : BEAN_ACTIONS)[name];
  const rate = home || name === "wash" || name === "knead" || name === "scratch" ? 1 : BEAN_MOODS[b.mood].tempo;
  const end = now + duration / rate;
  const side = (b.side || b.random)() < .5 - .15 * (b.lastSide || 0) ? -1 : 1;
  b.action = { name, at: now, end, rate, side };
  b.cool[name] = end + rest;
  b.next = end + (1.05 + b.random() * 2.1) * (S.calm ? 3 : 1);
  if (home) {
    b.lastSide = side;
    if (name !== "invite") { b.older = b.previous; b.previous = name; }
    if (b.random() < .16) b.next = end + 5 + b.random()*4;
    if (name === "look" || name === "curiosity" || name === "invite") {
      const gift = giftReady(), chest = homeCat.chest;
      if ((gift || chest) && (name === "invite" || b.random() < .62)) {
        b.action.side = 1; b.action.height = gift ? 2.4 : -2.4;
      } else b.action.height = b.random()*3 - 1.5;
    }
  }
  // Land a few units wider and keep that print through the quiet hold.
  b.print = name === "paw" ? { side, at: now, rate, until: b.next } : null;
}
function beanDecide(b, now, free) {
  const idle = now - b.last, recent = now - b.touched < 10, random = b.random;
  const home = b.scene === "home";
  if (home && b.tick % 1800 === 0) b.hour = new Date().getHours();
  const day = home && b.hour >= 6 && b.hour < 21;
  // A little daytime catnap, followed by the same uncoil as a gentle touch.
  if (day && !S.calm && idle >= b.nap + 24) {
    beanInput(b,now);
    beanMood(b,"curious",now,6);
    return;
  }
  const tired = home && idle >= b.nap - (day ? 4 : 14);
  if (home && S.calm) {
    b.action = b.waking = b.matPending = null;
    if (b.mood === "surprised" && now >= b.dwell) beanMood(b,"playful",now,5);
    if (now >= b.reaction?.end) b.reaction = null;
    return;
  }
  if (now + 1e-9 >= b.dwell || (tired && b.mood !== "sleepy")) {
    const mood = b.mood === "surprised" ? "playful" : tired ? "sleepy" :
      recent && b.affection > 1 ? "affectionate" : BEAN_FEELINGS[Math.floor(random() * BEAN_FEELINGS.length)];
    beanMood(b, day && !tired && mood === "sleepy" ? "relaxed" : mood, now, 5 + random() * 6);
  }
  if (b.action && (now >= b.action.end || (S.calm && !BEAN_QUIET.includes(b.action.name)))) b.action = null;
  if (b.reaction && now + 1e-9 >= b.reaction.end) b.reaction = null;
  if (b.waking && now >= b.waking.end) b.waking = null;
  if (b.waking || !free || b.held || b.reaction || (home && idle >= b.nap)) return;
  if (home && b.matPending && !b.action) {
    b.matPending = false;
    beanAction(b,"scratch",now);
    b.action.requested = true;
    return;
  }
  const slow = S.calm ? 1.9 : 1;
  const eyes = b.eyes || random;
  if (now >= b.blinkAt && b.action?.name !== "wash") {
    b.blink = b.mood === "affectionate" || tired || (home && eyes() < .27) ? "slow" : eyes() < .22 ? "double" : "single";
    b.closedAt = now;
    b.blinkEnd = now + (b.blink === "slow" ? (home ? 1.21 : 1.14) : b.blink === "double" ? .84 : .42);
    b.blinkAt = b.blinkEnd + slow * (2.6 + 3.6 * eyes());
  }
  if (!S.calm) {
    if (now >= b.left) { b.leftAt = now; b.left = now + 5 + eyes() * 8; }
    if (now >= b.right) { b.rightAt = now; b.right = now + 5 + eyes() * 9; }
  }
  if (b.action || now + 1e-9 < b.next || (home && idle > b.nap - 3.6)) return;
  if (b.requests < 2 && now >= b.attention && now >= (b.cool.invite || 0)) {
    beanAction(b, "invite", now); b.requests++; b.attention = now + 9 + random() * 4;
    return;
  }
  const lively = b.hour >= 6 && b.hour < 9 || b.hour >= 17 && b.hour < 21;
  const night = b.hour >= 21 || b.hour < 6;
  let total = 0, chosen;
  for (const name of home ? HOME_KEYS : BEAN_KEYS) {
    if (home && (name === b.previous || name === b.older || idle + HOME_ACTIONS[name][0] > b.nap - .6 ||
        (tired || giftReady()) && (name === "walk" || name === "yarn"))) continue;
    if (name === "scratch" && (!home || tired)) continue;
    if (now < b.cool[name] || (S.calm && !BEAN_QUIET.includes(name))) continue;
    let weight = (home ? HOME_ACTIONS : BEAN_ACTIONS)[name][2];
    if (home) {
      if (lively && ["look","curiosity","walk","yarn","paw"].includes(name)) weight *= 1.3;
      if (!night && !tired && ["droop","yawn"].includes(name)) weight *= .12;
      if (night && ["droop","loaf","yawn"].includes(name)) weight *= 1.5;
      if (!night && ["wash","shift","knead","stretch"].includes(name)) weight *= 1.2;
      if (recent && !["knead","shift","look","tilt"].includes(name)) weight *= .33;
    }
    if (BEAN_MOODS[b.mood].favourites.includes(name)) weight *= 3;
    if (recent && name === "knead") weight *= 3;
    if (tired && (name === "droop" || name === "yawn")) weight *= 4;
    total += weight;
    if (weight && random() * total < weight) chosen = name;
  }
  if (chosen) beanAction(b, chosen, now);
  else b.next = now + .6;
}
function beanAdvance(b, dt, free = true) {
  b.now += dt;
  // Quantize decisions only. Catch up in order even after a sparse redraw.
  while (b.tick + 1 <= b.now * 30 + 1e-7) beanDecide(b, ++b.tick / 30, free);
  if (b.held) { b.attention += dt; b.last = b.now; }
  const sleep = b.scene === "home" && b.now - b.last + 1e-9 >= b.nap;
  // Calm swaps the entire rig, including its hit map, in one paint.
  b.sleep = S.calm ? Number(sleep) : sleep ? catEase(b.now - b.last - b.nap, 1.65) :
    (b.asleep || 0) * (1 - catEase(b.now - (b.wakeAt || 0), .62));
}
function beanInput(b, now = b.now) {
  if (!S.calm && b.sleep && !b.waking) {
    const elapsed = now - b.last - b.nap, curl = Math.min(2.4,elapsed);
    b.waking = { at:now, curl, elapsed, end:now + .26 + curl * .74 + CatRig.clips.stretch };
    b.next = b.waking.end + 2;
  }
  b.asleep = S.calm ? 0 : b.sleep; b.wakeAt = now; b.last = now; b.requests = 0;
  b.attention = now + 22 + b.random() * 12;
}
function beanTrack(b, x, y) {
  const f = b.finger, dt = b.now - f.at;
  f.eyes = lerp(f.eyes, f.tx, 1 - Math.exp(-dt / .08));
  f.head = lerp(f.head, f.tx, 1 - Math.exp(-dt / .12));
  f.y = lerp(f.y, f.ty, 1 - Math.exp(-dt / .10));
  f.tx = x; f.ty = y; f.at = b.now;
}
function beanReact(b, zone, side, stroke = false) {
  const now = b.now, gap = now - b.touched;
  if (!stroke) {
    b.taps = now - b.tapAt < .29 ? b.taps + 1 : 1;
    b.tapAt = now;
    b.affection = Math.min(5, 1 + Math.max(0, b.affection - gap * .18));
  }
  b.touched = now;
  if (now - b.startled < .8 - 1e-9) return;
  if (!stroke && b.taps >= 3 && now - b.startled > 3) {
    b.startled = now; b.taps = 0; zone = "surprised";
  }
  // Freeze just the outgoing offsets. Repeated interrupts never build a
  // chain of animations or force a frame through the neutral pose.
  const from = { ...beanOffsets(b) };
  const plume = new Float64Array(16);
  for (let i = 0; i < 8; i++) {
    const lag = i / 7 * CAT_TAIL_LAG;
    plume[i] = beanTail(b, lag, false);
    plume[8 + i] = beanTail(b, lag, true);
  }
  const keep = b.scene === "home" && ["walk","loaf","yarn","stretch"].includes(b.action?.name);
  // Wait for the paws to come home before catching the cushion.
  if (zone==="mat" && (keep || b.waking)) { b.matPending = true; return; }
  b.matPending = false;
  const interrupted = b.scene !== "room" && !S.calm && !keep && !b.waking && (b.action || b.reaction) ? portraitPose(b) : null;
  if (!keep) b.action = null;
  b.print = null;
  const duration = S.calm ? .48 : zone === "head" || zone === "cheek" ? 1.85 : zone === "chin" ? 1.07 : zone === "nose" ? .62 :
    zone === "surprised" ? .72 : zone === "tail" ? 1.15 : zone === "mat" ? BEAN_ACTIONS.scratch[0] : 1.05;
  const shy = zone === "belly" && now - b.tummyAt < 2;
  if (zone === "belly") b.tummyAt = now;
  b.reaction = { zone, side, at: now, from, plume, interrupted, shy, end: now + duration };
  b.next = Math.max(b.waking?.end || 0, b.action?.end || 0, now + duration) + (shy ? 3 : 1.35);
  const mood = zone === "surprised" ? zone : zone === "belly" || zone === "mat" ? "playful" :
    zone === "paw" ? "excited" : zone === "nose" || zone === "tail" ? "curious" :
    b.affection > 1.35 ? "affectionate" : "happy";
  beanMood(b, mood, now, mood === "surprised" ? .42 : 5);
}
/* ---------- scratching the mat ----------
   A sniff and a crouch, seven pulls with alternating paws, then a happy shake.
   Each pull starts far out with the claws down, drags the cloth toward her, and
   comes back through the air. Everything is a function of its age in seconds. */
const MAT_START = .52, MAT_RATE = 1.55, MAT_PULL = .56, MAT_END = MAT_START + 3.5 / MAT_RATE;
const matTurn = (t, side) => (t - MAT_START) * MAT_RATE - (side > 0 ? .5 : 0);
// 0: paw far out. 1: pulled right in. Eased, so claws catch before the cloth moves.
function matPull(t, side) {
  const turn = matTurn(t, side), u = turn - Math.floor(turn);
  if (turn < 0) return 0;
  return u < MAT_PULL ? catSine(u / MAT_PULL) : 1 - catSine((u - MAT_PULL) / (1 - MAT_PULL));
}
function matLift(t, side) {
  const turn = matTurn(t, side), u = turn - Math.floor(turn);
  return turn < 0 || u < MAT_PULL ? 0 : catArc(u - MAT_PULL, 1 - MAT_PULL);
}
function matPose(q, t) {
  const amount = petBeat(t, .24, MAT_START, MAT_END - .04, MAT_END + .28), sniff = catPulse(t, .56);
  const left = matPull(t, -1), right = matPull(t, 1), rock = left - right, done = t - MAT_END - .16;
  q.scratch = amount; q.rakeL = left; q.rakeR = right;
  q.liftL = matLift(t, -1); q.liftR = matLift(t, 1);
  q.shift = -5 * rock * amount; q.lean = .085 * rock * amount;
  q.tilt = -.13 * rock * amount + .20 * Math.sin(done * 36) * catPulse(done, .58);
  q.nod = 7 * sniff + 8 * amount + 1.4 * Math.abs(rock) * amount;
  q.crouch = Math.max(.55 * sniff, amount);
  q.gaze = 4.2 * Math.max(sniff, amount);
  q.ear = -.62 * amount + .9 * Math.sin(done * 36 - .7) * catPulse(done, .58);
  q.blink = .34 * amount + .9 * catPulse(done, .58);
  q.smile = petBeat(t, MAT_END + .55, MAT_END + .72, 3.42, 3.6);
}
// Capture each joint's delayed value on interrupt, including the white tip.
function beanTail(b, lag, curl) {
  const r = b.reaction, a = b.action;
  if (r) {
    const t = b.now - r.at - lag;
    const target = r.zone === "mat" ? matTail(t, curl) : r.zone !== "tail" ? 0 : curl ? 1.45 * catPulse(t - .29, .72) :
      .13 * catPulse(t - .08, .42) - .04 * catPulse(t - .45, .44);
    const index = (curl ? 8 : 0) + Math.round(7 * lag / CAT_TAIL_LAG);
    return lerp(r.plume[index], target, catEase(b.now - r.at, .16));
  }
  if (a?.name === "scratch") return matTail(b.now - a.at - lag, curl);
  if (a?.name !== "flick") return 0;
  const t = (b.now - a.at - lag) * a.rate;
  return curl ? catPulse(t - .18, .84) : .09 * catPulse(t, .56);
}
const matTail = (t, curl) => petBeat(t, .2, .6, MAT_END, MAT_END + .4) * (curl ? .75 : .10 * Math.sin((t - MAT_START) * Math.PI * MAT_RATE));
function beanOffsets(b, now = b.now) {
  const q = b.pose, a = b.action, r = b.reaction;
  q.nod = q.lean = q.tilt = q.look = q.skull = q.gaze = q.blink = q.smile = q.nose = 0;
  q.left = q.right = q.ear = q.shift = q.hop = q.pawL = q.pawR = q.knead = 0;
  q.stretch = q.yawn = q.wash = q.wipe = q.lick = q.tuck = 0;
  q.scratch = q.rakeL = q.rakeR = q.liftL = q.liftR = q.crouch = 0;
  const print = b.print;
  q.place = print ? print.side * .23 * catEase((now - print.at) * print.rate - .36, .42) *
    catEase(print.until - now, .48) : 0;
  q.focus = 0;
  const side = r?.side || a?.side || 1;
  const paw = side < 0 ? "pawL" : "pawR";
  if (r) {
    const t = now - r.at, hold = petBeat(t, 0, .16, .31, .48);
    if (S.calm) {
      if (r.zone !== "surprised") q.smile = hold;
      q.tilt = side * .055 * hold;
    } else if (r.zone === "chin") {
      const lift = petBeat(t, 0, .20, .75, 1.07);
      q.skull = .48*side*catPulse(t,.92); q.tilt = side*.1*lift;
      q.nod = -4.1 * lift; q.blink = petBeat(t,.06,.31,.64,1.04); q.ear = .65*lift;
    } else if (r.zone === "back") {
      q.smile = petBeat(t, .06, .33, .58, 1.02);
      q.nod = 2.9*catPulse(t,.41)-4.3*catPulse(t-.19,.81);
      q.ear = .74*catPulse(t-.25,.64);
      q.tilt = side * .14 * catPulse(t, .95);
    } else if (r.zone === "head" || r.zone === "cheek") {
      const p = petBeat(t, 0, .18, 1.35, 1.85);
      q.look = side * petBeat(t,0,.1,.27,.6);
      q.smile = p; q.ear = 1.15 * p; q.tilt = side * .15 * p;
      const press = r.zone==="cheek" ? catPulse(t-.22,.81) : 0;
      q.lean = side * (.06*p + .046*press); q.nod = -2.2*p - 2.6*press;
      q.tilt += side*.08*press;
    } else if (r.zone === "nose") {
      q.blink = petBeat(t, 0, .14, .22, .46);
      q.nose = Math.sin((t - .09) * 32) * 1.6 * catPulse(t - .08, .5);
      q.nod = -4.6 * catPulse(t, .4) + 1.8*catPulse(t-.31,.28);
      q.look = -side*.58*catPulse(t-.19,.38);
      q.ear = .68 * catPulse(t - .06, .46);
    } else if (r.zone === "belly") {
      q.smile = petBeat(t, 0, .17, .56, .95);
      q.lean = side * (.105 * catPulse(t, .48) - .085 * catPulse(t - .38, .58));
      q.tilt = -q.lean * .8; q[paw] = 1.32 * catPulse(t - .12, .57);
      q.nod = 2.9*catPulse(t,.42)-2*catPulse(t-.33,.61);
      q.shift = -side * (r.shy ? 4 : 2) * petBeat(t,0,.30,.51,1.02);
      if (r.shy) { q[paw] *= .4; q.smile = 0; q.look = -side * catPulse(t,.95); }
    } else if (r.zone === "paw") {
      q.shift = -side * 2.4 * petBeat(t, 0, .18, .57, .96);
      q[paw] = 1.55 * petBeat(t, .08, .37, .58, .97);
      q.tilt = side * .14 * catPulse(t, .88);
    } else if (r.zone === "tail") {
      q[side < 0 ? "left" : "right"] = catPulse(t, .36);
      q.look = side * petBeat(t, 0, .17, .42, .92);
      q.skull = side * petBeat(t, .08, .27, .5, 1);
      q.tilt = side*.14*catPulse(t-.16,.84);
      q.nod = 3*catPulse(t-.14,.64);
    } else if (r.zone === "mat") matPose(q, t);
    else if (r.zone === "surprised") {
      q.hop = 4.2 * catArc(t - .11, .29);
      q.nod = 1.8 * catPulse(t, .11) + 1.3 * catPulse(t - .40, .18);
      q.ear = -1.05 * catPulse(t, .42); q.tuck = q.hop * .08;
    }
    // A paw at the brow has twice as far to travel as a resting mitten.
    // Fade its contact once, keeping the outgoing target fixed in rig space.
    const mix = catEase(t, r.from.wash || r.from.stretch || r.from.scratch ? .20 : .16);
    if (mix < 1) {
      for (const key in q) q[key] = lerp(r.from[key], q[key], mix);
      q.wipe = r.from.wipe;
      if (r.zone !== "mat") { q.rakeL = r.from.rakeL; q.rakeR = r.from.rakeR; }     // claws lift straight off the cloth
    }
  } else if (a) {
    const t = (now - a.at) * a.rate;
    switch (a.name) {
      case "curiosity": case "look": case "tilt": {
        const curious = a.name === "curiosity", end = BEAN_ACTIONS[a.name][0];
        q.look = side * petBeat(t, 0, .27, end - .74, end - .12);
        q.skull = side * petBeat(t, .08, .48, end - .62, end);
        q.gaze = (a.height || 0) * Math.abs(q.look);
        q.tilt = q.skull * (a.name === "look" ? .075 : .195);
        if (curious) { q.nod = -2.5 * catPulse(t, end); q.lean = side * .06 * catPulse(t - .15, 1.8); }
        break;
      }
      case "shift": q.shift = side * 3.6 * petBeat(t, 0, .55, 1, 1.65); q.tilt = -.025 * q.shift; break;
      case "paw": q.shift = -side * 1.6 * catPulse(t, .94); q[paw] = .87 * catPulse(t - .14, .68); break;
      case "flick": q.ear = .45 * catPulse(t, .42); break;
      case "knead":
        q.knead = petBeat(t, 0, .25, 2.04, 2.5) * Math.sin(t * Math.PI * 2.2);
        q.shift = 1.5 * q.knead; q.nod = 1.3 * q.knead ** 2;
        q.smile = .94 * catPulse(t, 2.5); break;
      case "scratch": matPose(q, t); break;
      case "stretch":
        q.stretch = petBeat(t, .14, .72, 1, 1.7); q.blink = q.stretch;
        q.nod = 2 * catPulse(t, .32) - 3 * q.stretch; break;
      case "yawn":
        q.yawn = petBeat(t, .1, .85, 1.18, 2.1); q.nod = 1.9*catPulse(t,.44) - 6*q.yawn + 2.3*catPulse(t-1.41,.6);
        q.ear = .83 * q.yawn; q.blink = q.yawn; break;
      case "droop":
        q.nod = 5 * petBeat(t, 0, .92, 1.62, 2.5); q.blink = q.nod / 5;
        q.tuck = .11 * q.nod; break;
      case "wash":
        q.wash = petBeat(t, 0, .44, 1.85, 2.18);
        q.lick = q.wash * (catPulse(t - .4, .34) + catPulse(t - .79, .34));
        q.wipe = petBeat(t, 1.13, 1.67, 1.74, 2.09);
        q.blink = Math.max(q.wash * q.wipe, petBeat(t, 2.37, 2.52, 2.59, 2.8));
        q.nod = 3 * q.wash + 1.6 * q.lick; q.tilt = .10 * q.wash; break;
      case "invite":
        q.focus = petBeat(t, 0, .24, 1.44, 1.95);
        q.gaze = (a.height ?? -1.8) * q.focus;
        if (a.height) { q.look = side*q.focus; q.skull = side*petBeat(t,.08,.46,1.37,1.93); }
        q.nod = -2.4 * petBeat(t, .09, .46, 1.27, 1.85);
        q[paw] = (b.requests === 2 ? 1.32 : .8) * petBeat(t, .48, .84, 1.15, 1.72);
        q.tilt = side * .11 * catPulse(t - .21, 1.64); break;
    }
  }
  return q;
}

function beanTwitch(t) {
  return catPulse(t, .24) - .32 * catPulse(t - .24, .29);
}
// Reuse the drawing options per companion. Clear every additive channel
// before layering the base pose, the scheduler and touch over each other.
function beanOptions(owner) {
  const o = owner.options || (owner.options = { still: true, noShadow: true });
  o.look = o.tilt = o.nod = o.lean = o.shift = o.hop = o.gazeY = 0;
  o.earL = o.earR = o.tuck = o.stretch = o.yawn = o.kneadL = o.kneadR = 0;
  o.blink = o.smile = o.content = o.wrap = o.groom = o.lick = o.nose = 0;
  o.contact = o.follow = o.neckJoint = o.headLook = o.tailCurl = o.tailWag = null;
  o.pupil = o.sway = o.swish = undefined;
  o.haunch = 0; o.sx = o.sy = 1;
  return o;
}
// Apply offsets in the same fitted, local coordinate system as drawCat.
// A travelling or occupied Room cat retains her authored contacts and gaze.
function beanPose(b, o, weight = 1) {
  // A sub-nanosecond residue at a cue boundary must not select a
  // different paw contour. Round the paint sample only.
  const now = Math.round(b.now * 1e9) / 1e9, q = beanOffsets(b, now), m = beanMoodMix(b, now);
  const k = weight * (1 - b.sleep), motion = S.calm ? 0 : k;
  const f = b.finger, age = now - f.at;
  const eyes = lerp(f.eyes, f.tx, 1 - Math.exp(-age / .08));
  const head = lerp(f.head, f.tx, 1 - Math.exp(-age / .12));
  const down = lerp(f.y, f.ty, 1 - Math.exp(-age / .10));
  // Once the finger leaves her fur, open her eyes to track it.
  const track = f.outside == null ? 0 : catEase(now - f.outside, .2) *
    (1 - catEase(now - (f.returned ?? Infinity), .2));
  const blinkAge = now - (b.closedAt ?? -9);
  const blink = b.blink === "slow" ? b.scene === "home" ? petBeat(blinkAge,0,.36,.69,1.21) : petBeat(blinkAge, 0, .39, .62, 1.14) :
    petBeat(blinkAge, 0, .14, .21, .42) + (b.blink === "double" ? petBeat(blinkAge, .46, .59, .65, .84) : 0);
  o.look = (o.look || 0) + k * lerp(q.look + eyes, eyes, track);
  o.headLook = (o.headLook || 0) + k * lerp(q.skull + head, head, track);
  o.gazeY = (o.gazeY || 0) + k * (q.gaze + 1.9 * down);
  o.tilt = (o.tilt || 0) + k * ((1 - track) * q.tilt + .12 * head);
  o.nod = (o.nod || 0) + k * (m.nod + q.nod + 3.2 * down + blink);
  o.lean = (o.lean || 0) + motion * (m.lean + q.lean);
  o.shift = (o.shift || 0) + motion * q.shift;
  o.hop = (o.hop || 0) + motion * q.hop;
  o.blink = Math.max(o.blink || 0, k * Math.max(blink, q.blink, (b.scene === "room" ? m.lids : .64*m.lids) * (1 - track) * (1 - q.focus)));
  o.smile = Math.max(o.smile || 0, k * (1 - track) * Math.max(q.smile, .36 * m.lids));
  o.pupil = 1 + k * (m.pupil - 1); o.nose = motion * q.nose;
  o.content = Math.max(o.content || 0, k * m.content * (1 - q.yawn));
  o.earL = (o.earL || 0) + motion * (m.ears + q.ear + q.left - .28 * q.look + beanTwitch(now - (b.leftAt ?? -9)));
  o.earR = (o.earR || 0) + motion * (m.ears + q.ear + q.right + .32 * q.look + beanTwitch(now - (b.rightAt ?? -9)));
  if (!motion || o.portrait) return;
  o.tuck = (o.tuck || 0) + motion * q.tuck;
  o.stretch = (o.stretch || 0) + motion * q.stretch;
  o.yawn = (o.yawn || 0) + motion * q.yawn;
  o.kneadL = (o.kneadL || 0) + motion * q.knead;
  o.kneadR = (o.kneadR || 0) - motion * q.knead;
  if (q.crouch) o.haunch = (o.haunch || 0) - 5.2 * motion * q.crouch;
  if (q.wash || q.pawL || q.pawR || q.place || q.scratch) {
    // Mix targets as well as weights, so a wiping paw can flow directly
    // into a high five on either side without dropping back to the floor.
    const l = Math.max(0, -q.place), r = Math.max(0, q.place);
    const left = q.pawL / 1.55 + q.wash + l, right = q.pawR / 1.55 + r;
    const wash = left ? q.wash / left : 0;
    o.groom = motion * q.wash; o.lick = motion * q.lick;
    const hands = b.hands || (b.hands = { "-1": { planted: true }, 1: { x: 25 } });
    hands[-1].amount = motion * left;
    hands[-1].x = lerp(-25, -9 - 10 * q.wipe, wash);
    hands[-1].y = lerp(16, 15 - 21 * q.wipe, wash) + (l ? 19 * l / left : 0);
    hands[1].amount = motion * right;
    hands[1].y = 16 + (r ? 19 * r / right : 0);
    for (let d = -1; d <= 1; d += 2) {
      const hand = hands[d], pull = d < 0 ? q.rakeL : q.rakeR, up = d < 0 ? q.liftL : q.liftR;
      const own = d < 0 ? left : right, sum = own + q.scratch, mat = sum ? q.scratch / sum : 0;
      hand.planted = d < 0 || mat > 0;
      if (d > 0) hand.x = 25;
      if (!mat) continue;
      hand.x = lerp(hand.x, d * lerp(20, 8, pull), mat);
      hand.y = lerp(hand.y, lerp(41, 32, pull) - 9 * up, mat);
      hand.amount = motion * Math.min(1, sum);
    }
    o.contact = hands;
  }
  o.wrap = Math.max(o.wrap || 0, motion * m.wrap);
  const tail = b.tail || (b.tail = {
    wag: lag => (tail.baseWag ? tail.baseWag(lag) : 0) + tail.weight * beanTail(b, lag, false),
    curl: lag => (tail.baseCurl ? tail.baseCurl(lag) : 0) + tail.weight * (b.mix.curl + beanTail(b, lag, true)),
  });
  tail.weight = motion; tail.baseWag = o.tailWag; tail.baseCurl = o.tailCurl;
  o.tailWag = tail.wag; o.tailCurl = tail.curl;
}

// Save the actual head transform and the eight plume joints before another
// portrait reuses the rig's scratch arrays. No canvas readback on pointermove.
function beanDraw(b, x, y, size, key, o) {
  const h = b.bounds, ratio = cv.width / W || 1, root = ctx.getTransform();
  if (S.calm) o.sway = 0; // sample the same plume joints, with no oscillation
  o.touchPaws = h.mittens || (h.mittens = { "-1": {}, 1: {} });
  h.mittens[-1].rx = h.mittens[1].rx = 0;
  h.ratio = ratio; h.nose = coatSpec(key).mark === "bean" ? 6 : 8.5;
  o.expression = h.expression || (h.expression = pose => {
    const face = ctx.getTransform(), ratio = h.ratio, nose = h.nose;
    h.nx = (face.e + face.c * nose + face.a * (pose.nose || 0)) / ratio;
    h.ny = (face.f + face.d * nose + face.b * (pose.nose || 0)) / ratio;
    h.hx = face.e / ratio; h.hy = face.f / ratio;
    // Include the projected ears and tall hats, even under tilt and squash.
    const height = Math.max(35, CAT_HAT_HEIGHT[pose.hat] || 0);
    h.top = h.hy - (32 * Math.abs(face.b) + height * Math.abs(face.d)) / ratio;
    petExpression(pose);
  });
  drawCat(x, y, size, key, o);
  const fit = o.fit ?? catFit(catShape(key), o.hat, o.wake);
  const co = Math.cos(o.lean || 0), si = Math.sin(o.lean || 0);
  const sx = size * (o.sx || 1) / 100, sy = size * (o.sy || 1) / 100;
  const X = x + sx * si * 37 * fit, Y = y + sy * (37 - (o.hop || 0) - co * 37 * fit);
  h.x = (root.e + root.a * X + root.c * Y) / ratio;
  h.y = (root.f + root.b * X + root.d * Y) / ratio;
  h.a = (root.a * sx * co + root.c * sy * si) * fit / ratio;
  h.b = (root.b * sx * co + root.d * sy * si) * fit / ratio;
  h.c = (root.c * sy * co - root.a * sx * si) * fit / ratio;
  h.d = (root.d * sy * co - root.b * sx * si) * fit / ratio;
  h.unit = Math.hypot(h.a, h.b);
  const stretch = o.stretch || 0, dir = o.direction || 1;
  const shift = (o.shift || 0) - dir * 11 * stretch;
  const tailSide = o.pivot != null || o.follow?.active ? 1 : o.tailSide ?? 1;
  for (let i = 0; i < 8; i++) {
    const tx = (o.wake ? tailX[i] : TAIL_CURL[2*i]) * tailSide;
    const ty = o.wake ? tailY[i] : TAIL_CURL[2*i+1];
    h.plume[2*i] = tx + shift - dir * .19 * stretch * ty;
    h.plume[2*i+1] = ty * (1 + .13 * stretch) - .025 * shift * (1 - (o.stride || 0)) * tx - (o.haunch || 0) - 8 * stretch;
  }
  h.wake = o.wake; h.knead = o.kneadL || 0;
}
function beanHit(b, x, y) {
  if (b.scene === "room") return petHit(b, x, y);
  if (b.bounds.view) return portraitHit(b.bounds, x, y);
  const h = b.bounds;
  if (!h.unit) return;
  const dx = x - h.x, dy = y - h.y, det = h.a * h.d - h.b * h.c;
  const u = (dx * h.d - dy * h.c) / det, v = (dy * h.a - dx * h.b) / det;
  const side = u < 0 ? -1 : 1;
  if (Math.hypot(x - h.nx, y - h.ny) < 8 * h.unit) return { zone: "nose", side };
  if (h.wake > .6) for (let d = -1; d <= 1; d += 2) {
    const paw = h.mittens[d];
    if (!paw.rx) continue;
    const c = Math.cos(paw.angle), s = Math.sin(paw.angle), px = u - paw.x, py = v - paw.y;
    if (Math.hypot((c*px + s*py) / paw.rx, (c*py - s*px) / paw.ry) <= 1)
      return { zone: "paw", side: d };
  }
  const head = Math.hypot((x - h.hx) / 34, (y - h.hy) / 29) < h.unit && (v < 15 || h.wake < .6);
  if (head) return { zone: "head", side };
  for (let i = 14; i >= 4; i -= 2) {
    const tx = h.plume[i], ty = h.plume[i+1];
    if (Math.hypot(u - tx, v - ty) < 10) return { zone: "tail", side: Math.sign(tx) || 1 };
  }
  if (v > 10 && v < 40 && Math.abs(u) < 29) return { zone: "belly", side };
  if (v < 10 && v > -48 && Math.abs(u) < 33) return { zone: "head", side };
}

let beanPointer = null, portraitLife = null;
function beanPoint(b, x, y) {
  const h = b.bounds;
  beanTrack(b, Math.tanh((x - h.hx) / (32 * h.unit)) * Math.sign(h.a), Math.tanh((y - h.hy) / (36 * h.unit)));
}
// Observe the owning finger before main.js dispatches the normal tap. A
// stroke stays bound to its starting surface even when the tail moves away.
function beanDown(e) {
  if (opening || overlay || (press && press.id !== e.pointerId && !e.isPrimary)) return;
  if (beanPointer) beanUp({ pointerId: beanPointer.id, type: "pointercancel" });
  const b = screen === "home" ? homeCat.life : screen === "mycat" ? portraitLife : screen === "room" && pet?.life;
  if (!b || (screen === "room" && decorating)) return;
  const x = e.clientX - canvasLeft, y = e.clientY;
  beanInput(b);
  const hit = beanHit(b, x, y);
  for (let i = buttons.length - 1; i >= 0; i--) {
    const box = buttons[i];
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) continue;
    if (box.bean === b) {
      if (screen === "room" && !hit) continue;
      break;
    }
    if (!box.visit) return;
    // The actual plume and reaching wrist extend beyond the body box.
    // Preserve the foreground bowl/toy and the gaps between the two.
    if (screen === "room" && (hit?.zone === "paw" || hit?.zone === "tail") &&
        !petFrontInk(box.visit, x, y)) break;
    beanPointer = { id: e.pointerId, visit: box.visit, room: pet.room, item: roomShow(box.visit), b };
    return;
  }
  if (!hit) {
    // A tap on the mat itself: she takes the hint.
    if (screen === "home" && !S.calm && b.reaction?.zone !== "mat" && !giftReady()) {
      const { cx, cushY, cs } = homeStage();
      if (Math.hypot((x - cx) / (.52 * cs), (y - cushY) / (.25 * cs)) < 1) beanReact(b, "mat", x < cx ? -1 : 1);
    }
    return;
  }
  beanPointer = { id: e.pointerId, b, zone: hit.zone, x, y };
  b.held = true;
  b.finger.outside = b.finger.returned = null;
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* optional on older browsers */ }
  if (screen === "room" && pet.pose !== "sit") {
    petSit(pet);
    pet.stretch = -9;
    if (pet.at) pet.homeAt = time + 3.5;
  }
  beanPoint(b, x, y); beanReact(b, hit.zone, hit.side);
}
function beanMove(e) {
  if (!beanPointer || beanPointer.id !== e.pointerId || overlay) return;
  const { b } = beanPointer, x = e.clientX - canvasLeft, y = e.clientY;
  if (beanPointer.visit) {
    if (!press || press.moved || Math.hypot(x - press.x, y - press.y) > 10) beanPointer = null;
    return;
  }
  beanPoint(b, x, y);
  const hit = beanHit(b, x, y);
  if (!hit && b.finger.outside == null) b.finger.outside = b.now;
  if (b.scene !== "room" && b.now - b.touched > .15 && ["head","cheek","chin","back"].includes(beanPointer.zone)) beanPurr(b);
  if (!hit || b.now - b.touched < .15) return;
  if (hit.zone !== beanPointer.zone || b.now - b.touched > .9) {
    if (b.scene !== "room" && hit.zone !== beanPointer.zone &&
        Math.hypot(x-beanPointer.x,y-beanPointer.y) < 3*b.bounds.unit) return;
    beanPointer.x = x; beanPointer.y = y;
    beanPointer.zone = hit.zone; beanReact(b, hit.zone, hit.side, true);
  }
}
function beanUp(e) {
  if (!beanPointer || beanPointer.id !== e.pointerId) return;
  const { b, visit, room, item } = beanPointer;
  beanPointer = null;
  if (visit) {
    // Consume even a stale tap, so release cannot hit a replacement.
    if (!press || press.id !== e.pointerId || press.moved || e.type === "pointercancel") return;
    press.moved = true;
    if (screen === "room" && !overlay && !decorating && pet?.life === b && curRoom() === room &&
        roomShow(visit) === item) petVisit(visit);
    return;
  }
  b.held = false; beanTrack(b, 0, 0);
  b.finger.returned = b.now;
  if (b.finger.outside != null && b.reaction?.zone === "head") {
    // Release into the tracked pose instead of closing her eyes a second time.
    const from = { ...beanOffsets(b) };
    from.smile *= 1 - catEase(b.now - b.finger.outside, .2);
    b.reaction = { ...b.reaction, interrupted: b.scene === "room" ? null : portraitPose(b), zone: "release", from, at: b.now, end: b.now + .16 };
  }
  if (e.type === "pointercancel" || overlay || b.scene !== screen || !press || press.moved) return;
  // A moving cat may have uncovered a different button by release.
  press.moved = true;
  if (screen === "room") petCat(true);
  else if (screen === "home") purrHome();
  else beanPurr(b);
}
function beanCancelVisit() {
  if (!beanPointer?.visit) return;
  if (press?.id === beanPointer.id) press.moved = true;
  beanPointer = null;
}
window.addEventListener?.("resize", beanCancelVisit);
cv.addEventListener?.("pointerdown", beanDown);
cv.addEventListener?.("pointermove", beanMove);
cv.addEventListener?.("pointerup", beanUp);
cv.addEventListener?.("pointercancel", beanUp);

const homeCat = { squishT: -9, fx: [] };
function openKeepsakes() {
  if (!S.keepsakesSeen) { S.keepsakesSeen = true; save(); }
  overlay = { kind: "keepsakes", t: 0, delay: 0, at: time };
}
let welcomePending = null;
function welcomeHome() {
  if (welcomePending !== S || press || toastMsg || savePending || exitFrame) return;
  welcomePending = null;
  if (!S.setup || S.firstPlay || introduced === S || overlay || saveBlocked || !totalStars()) return;
  if (xmasYear && S.xmasGift !== xmasYear) giveChristmasGift();
  else if (!S.keepsakesSeen && roomOpen(2) && KEEPSAKES.some(it => S.stars[it.level - 1])) openKeepsakes();
  else if (!S.shapesSeen && !S.shapes) {
    S.shapesSeen = true; save();
    openChoice("shapes")();
  }
  if (overlay) introduced = S;
}
function homeUpdate(dt, time = stageTime()) {
  welcomeHome();
  const h = homeCat;
  if (!h.life || h.enter !== screenAt) {
    h.life = homeLife(); h.enter = screenAt; h.fx.length = 0;
  }
  beanAdvance(h.life, dt, time - h.squishT > .68);
  const b = h.life, mat = b.reaction?.zone === "mat" ? b.reaction : b.action?.requested && b.action;
  if (mat && b.now - dt < mat.at + MAT_START && b.now >= mat.at + MAT_START) roomSound("scratch");
  beanFollow(b, dt);
  if (S.calm) { h.fx.length = 0; h.squishT = -9; return; }
  if (h.fx.length) stepHearts(h.fx, dt);
}
function beanFollow(b, dt) {
  const follow = b.follow;
  if (S.calm || document.hidden || dt < 0 || dt > .051) resetFollow(follow);
  else {
    follow.remainder += dt;
    while (follow.remainder >= CAT_DT - 1e-10) {
      follow.remainder -= CAT_DT;
      const q = beanOffsets(b, b.now - follow.remainder);
      catMount(follow, 2.7 * q.skull + .5 * q.shift + 13 * q.stretch + 37 * q.lean,
        q.nod + 16 * q.stretch - q.hop, q.skull);
    }
  }
}
function stepHearts(effects, dt) {
  let keep = 0;
  for (const f of effects) {
    f.life -= dt; f.y = f.startY + f.vy * (f.max - f.life); f.x += f.vx * dt;
    if (f.life > 0) effects[keep++] = f;
  }
  effects.length = keep;
}
function beanPurr(b) {
  if (time < b.soundAt) return;
  b.soundAt = time + 1.3;
  if (!S.calm) b.purrAt = b.now;
  sfx.purr();
}
function purrHome() {
  const h = homeCat;
  if (!h.life) h.life = homeLife();
  beanPurr(h.life);
  if (time < h.soundAt) return;
  h.soundAt = time + 1.3;
  if (S.calm) return;
  const b = h.life.bounds;
  if (h.fx.length > 9) h.fx.splice(0, h.fx.length - 9);
  const y = b.top - 12;
  const { stageTop, cs, cx } = homeStage();
  // In a shallow stage send hearts up either side of the ears. Reserve
  // the entire sprite above and below its centre, including at launch.
  if (y < stageTop + 24) {
    const lane = .55 * cs + 12;
    if (cx - lane < 46) return;
    const startY = Math.max(stageTop + 28, b.hy);
    for (const d of [-1, 1]) h.fx.push({ x: cx + d * lane, y: startY, startY,
      vx: d * 10, vy: -18, life: .9, max: .9, lateral: true });
    return;
  }
  const speed = Math.min(48, Math.max(12, y - stageTop));
  for (let i = -1; i <= 1; i++) h.fx.push({ x: b.hx + i * 26, y, startY: y,
    vx: i * 12, vy: -speed * (1 + i / 6), life: .9, max: .9 });
}

// A damped impulse in seconds, sampled analytically so a missed paint
// cannot delay the cushion. Resting load is 3.2% of the cushion height.
function cushionSink(hop, land) {
  if (S.calm) return .032;
  const impulse = land > 0 && land < .55 ? .135 * Math.exp(-12 * land) * Math.sin(20 * land) : 0;
  return .032 * (1 - catEase(hop, 3.8)) + impulse;
}
// Three claw grooves for every pull. They follow the mitten in, then the
// springy cover slowly closes over them again.
function matCloth(s, q, t) {
  ctx.save();
  oval(0, 0, s * .448, s * .20); ctx.clip();
  ctx.lineCap = "round";
  for (let k = 0; k < 7; k++) {
    const d = k % 2 ? 1 : -1, age = t - MAT_START - k / (MAT_RATE * 2), pull = catSine(age * MAT_RATE / MAT_PULL);
    const left = q.scratch ? 1 - catEase(age - .42, .95) : 0;
    if (age <= 0 || !left) continue;
    const drift = (k % 3 - 1) * s * .022, x0 = d * s * .235 + drift, x1 = d * s * lerp(.235, .085, pull) + drift * .5;
    const y0 = s * .125, y1 = s * lerp(.125, -.045, pull);
    for (let layer = 0; layer < 2; layer++) {
      ctx.globalAlpha = Math.min(1, q.scratch * 1.6) * left;
      ctx.strokeStyle = layer ? "#FFF7FA" : "#D9688A"; ctx.lineWidth = s * (layer ? .006 : .0135);
      const o = layer * s * .009;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(x0 + i * s * .036 + o, y0 + s * .012 * (1 - Math.abs(i)));
        ctx.quadraticCurveTo(x0 + i * s * .034 + o, lerp(y0, y1, .6), x1 + i * s * .027 + o, y1);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
// Fluff works loose near the end of each pull and drifts down beside her.
function matFluff(b, cx, y, s) {
  const r = b.reaction, a = b.action, since = r?.zone === "mat" ? r.at : a?.name === "scratch" ? a.at : null;
  if (since == null || S.calm) return;
  const t = b.now - since, last = Math.floor((t - MAT_START) * MAT_RATE * 2);
  for (let k = Math.max(0, last - 3); k <= Math.min(6, last); k++) {
    const side = k % 2 ? 1 : -1, age = t - MAT_START - k / (MAT_RATE * 2) - .13, u = age / .92;
    if (u <= 0 || u >= 1) continue;
    const out = .29 + .23 * catSine(u) + .02 * (k % 3), high = .23 * catArc(u, 1.25) - .06 + .02 * (k % 2);
    particle("puff", cx + side * s * out, y - s * high, s * (.15 + .035 * (k % 3)), .1 + .9 * u, k % 3 ? 2 : 1);
  }
}
function homeSupport(cx, y, s, hop, land, b, pose, scale = homeScale(cx,y-.4*s,s)) {
  // beanPose has already sampled the cloth and paw cues for this frame.
  const q = b && !S.calm && b.pose;
  const sink = cushionSink(hop, land), drop = s * .256 * sink;
  // Her weight moves from paw to paw, and the stuffing follows it.
  const tug = S.calm || !q ? 0 : 1.25 * q.scratch * (q.rakeL - q.rakeR) + .8 * q.knead;
  ctx.save();
  ctx.translate(cx + tug * s * .02, y + drop); ctx.rotate(-.034 * tug); ctx.scale(1 + .3 * sink, 1 - sink);
  cushion(0, 0, s * .8, PINK_BED);
  if (q?.scratch && !S.calm) matCloth(s, q, b.now - (b.reaction?.zone === "mat" || !b.action ? b.reaction?.at ?? b.now : b.action.at));
  ctx.restore();
  contactShadow(cx + (pose?.root || 0)*scale, y + drop - .018*s, scale*(32+8*(pose?.gait || 0)), scale*5.8, hop / 7);
  if (pose && q?.knead) for (const p of pose.legs) if (p.front && p.y > -5)
    contactShadow(cx+p.x*scale,y+drop,10*scale,4*scale,0,Math.min(1,p.y+5));
  return drop;
}
function purrShift(age) {
  return S.calm || !(age > 0 && age < PURR_SHOW) ? 0 :
    .32 * Math.sin(14 * Math.PI * age) * catPulse(age, PURR_SHOW);
}
// A short crossing on the cushion. Fold the tall tail back over the rump
// and foreshorten the stride to fit the width of the Home stage. At each
// stop carry the last four prints into the turn, including a half step.
const HOME_STEP = { cycles:.5, travel:.64, rate:1.25, ramp:.24 };
const HOME_CROSS = { ...HOME_STEP, cycles:1, travel:1.04 };
function homeStride(trip, age, dir) {
  const n = petCycles(trip, age), s = 36, distance = n*s;
  const q = CatRig.sample("walk", .8 + .8*n);
  q.facing = dir; q.look = dir; q.yaw = .9*dir;
  q.head.x = dir*25; q.roll *= dir;
  for (let i=0; i<4; i++) {
    const p = q.legs[i], f = n - PET_CONTACTS[i] + 1e-9;
    const phase = f - Math.floor(f), mid = n-phase + PET_DUTY/2;
    const u = clamp01((phase-PET_DUTY)/(1-PET_DUTY));
    const print = v => s*Math.max(0,Math.min(trip.cycles,v));
    const x = lerp(print(mid),print(mid+1),petEase(u));
    p.x = dir*((p.front ? 23 : -23) + x - distance + (p.far ? -1 : 1));
    p.pin = phase < PET_DUTY;
    p.fold = Math.sin(Math.PI*u)**2;
    p.y = (p.far ? -10 : -5) - p.fold*(p.front ? 7 : 5.8);
    p.angle = dir*(p.front ? .68 : -.29)*Math.sin(Math.PI*u)*Math.sin(Math.PI*(u+.28));
  }
  q.root = dir*distance;
  return q;
}
// Each diagonal takes weight in turn. Only the lifted pair can change
// prints. The eyes lead the chin, then the chest rises over the forefeet.
function homeStand(t, stand) {
  const seat = CatRig.reset(), u = catEase(t-.14,.55), head = catEase(t-.075,.53);
  const q = CatRig.blend(seat,stand,u);
  q.facing = stand.facing; // Shoulder sockets already travel with gait.
  q.head.x = stand.head.x*head - 2*catPulse(t,.35);
  q.head.y = lerp(-51,stand.head.y,head) + 2*catPulse(t,.42);
  q.look = -catEase(t-.04,.14); q.yaw = -.9*head;
  q.earL -= .85*catPulse(t,.29);
  const brace = catPulse(t-.11,.43);
  portraitKnot(q,1,0,3.2*brace);
  portraitKnot(q,2,-1.7*brace,-2.2*brace);
  q.head.y -= 1.9*catPulse(t-.31,.38);
  for (let i=0; i<4; i++) {
    const p = q.legs[i], a = seat.legs[i], b = stand.legs[i];
    const v = catEase(t-(i===0 || i===3 ? .12 : .41),.29);
    p.x = lerp(a.x,b.x,v); p.y = lerp(a.y,b.y,v) - 5*Math.sin(Math.PI*v);
    p.pin = v===0 || v===1;
    p.fold = b.fold*v; p.angle = b.angle*v;
  }
  return q;
}
function homePivot(t, dir, from, to) {
  const q = CatRig.sample("turn", t + (dir<0 ? 0 : 1.13));
  q.head.x *= 25/35;
  // Preserve the pivot's stagger and toe lift, substituting the prints
  // from the two neighbouring trips for its demonstration stance.
  for (let i=0; i<4; i++) {
    const p = q.legs[i], sign = -dir, d = p.far ? -1 : 1;
    const lead = (d*sign>0) === p.front;
    const start = catEase(t-(lead ? .045 : .24),.195);
    const finish = catEase(t-(lead ? .445 : .645),.2);
    p.x = lerp(lerp(from.legs[i].x,d*(p.front ? 10 : 15),start),to.legs[i].x,finish);
    p.y = lerp(lerp(from.legs[i].y,p.front ? -5 : -11,start),to.legs[i].y,finish) - 4*Math.sin(Math.PI*(start+finish))**2;
    p.pin = (start===0 || start===1) && (finish===0 || finish===1);
    p.fold = from.legs[i].fold*(1-start)+to.legs[i].fold*finish+.54*Math.sin(Math.PI*(start+finish))**2;
    p.angle = lerp(from.legs[i].angle,0,start) + to.legs[i].angle*finish;
  }
  const end = t<.4 ? from : to;
  const v = 1-petBeat(t,0,.26,.64,.93);
  end.root = 0;
  const pose = CatRig.blend(q,end,v);
  pose.legs = q.legs;
  return pose;
}
function homeWalk(t) {
  const step = HOME_STEP, cross = HOME_CROSS, stride = (trip,age,d) => homeStride(trip,age,d);
  let q;
  if (t<.74) q = homeStand(t,stride(step,0,-1));
  else if (t<1.38) q = stride(step,t-.74,-1);
  else if (t<2.66) {
    q = homePivot(Math.max(0,t-1.59),-1,stride(step,.64,-1),stride(cross,0,1));
    q.root = -18;
  } else if (t<3.70) {
    q = stride(cross,t-2.66,1); q.root -= 18;
  } else if (t<4.98) {
    q = homePivot(Math.max(0,t-3.91),1,stride(cross,1.04,1),stride(step,0,-1));
    q.root = 18;
  } else if (t<5.62) {
    q = stride(step,t-4.98,-1); q.root += 18;
  } else {
    const end = stride(step,.64,-1); end.root = 0;
    q = homeStand(6.36-t,end);
    q.head.y += 1.5*catPulse(t-6.05,.33);
  }
  const rest = CatRig.reset().tail, high = [26,-40,45,-40,48,-61,43,-73,40,-80,34,-81,30,-77];
  // Lift in an arc as the pelvis changes sides. The hook follows the
  // base, clearing both ears (and the crown of a tall hat) at mid-turn.
  const sweep = [0,-40,0,-63,17,-77,12,-93,9,-103,0,-106,-6,-101];
  for (let i=0; i<14; i++) {
    const age = t - (i>>1)*.019;
    const side = Math.cos(Math.PI*petBeat(age,1.62,2.49,3.94,4.81));
    const rise = petBeat(age,.12,.69,5.65,6.21);
    const arc = 1-side*side, dir = t<3 ? 1 : -1;
    const tip = S.hat ? 15 : 0;
    const value = i%2 ? lerp(high[i],sweep[i]-tip*(i>>1)/6,arc*(2-arc)) :
      high[i]*side + dir*sweep[i]*arc;
    q.tail[i] = lerp(rest[i],value+(i>>1)*.48*Math.sin(age*3),rise);
  }
  return q;
}
// Translate a complete knot with both handles to keep the outline smooth.
function portraitKnot(q, j, dx, dy) {
  for (let k=-2; k<=2; k+=2) {
    const i = (6*j+k+36)%36;
    q.body[i] += dx; q.body[i+1] += dy;
  }
  q.body[36] = q.body[0]; q.body[37] = q.body[1];
}
function homeBow(t) {
  const q = CatRig.sample("stretch",t), seat = CatRig.reset();
  const u = q.bow;
  q.look = petBeat(t,.03,.20,1.87,2.38);
  q.earR -= .72*catPulse(t,.3);
  // Place one paw, then the other. Leave each planted through the bow.
  for (let i=0; i<4; i++) {
    const p = q.legs[i], s = seat.legs[i], v = i===1 || i===2 ? .16 : 0;
    const open = petBeat(t,.18+v,.77+v,1.69+v,2.38+v);
    p.x = lerp(s.x,[42,53,-30,-18][i],open);
    p.y = lerp(s.y,p.far ? -10 : -5,open)-4*Math.sin(Math.PI*open);
    p.pin = open===0 || open===1;
  }
  const arch = petBeat(t,.09,.53,.71,1.13) + petBeat(t,1.78,2.18,2.34,2.78);
  for (let i=0; i<14; i++) {
    const v = petBeat(t-(i>>1)*.018,.15,1.01,1.71,2.55);
    q.tail[i] = lerp(seat.tail[i],i%2 ? q.tail[i] : q.tail[i]*.62,v);
    // The tip lifts over the back as the forepaws reach out.
    if (i%2) q.tail[i] = lerp(q.tail[i],-36-(S.hat ? 73 : 60)*(i>>1)/6,arch);
    else q.tail[i] = lerp(q.tail[i],[-13,-15,6,5,4,-3,-11][i/2],arch);
  }
  // Draw the belly up behind the reaching shoulder. Let the back
  // lengthen again after the forepaws have stopped.
  const pull = petBeat(t,.65,1.2,1.49,2.15);
  portraitKnot(q,1,-2.4*pull,-3*u-2.5*pull);
  portraitKnot(q,2,2.3*pull,1.5*pull);
  portraitKnot(q,5,0,-2*pull);
  q.head.y += 1.7*pull; q.earL += .54*catPulse(t-.81,.83);
  return q;
}
function homeNap(b, now) {
  const wake = b.waking, age = now-b.last-b.nap;
  const elapsed = wake ? now-wake.at : 0;
  const rise = wake ? elapsed-.26-wake.curl*.74 : -1;
  if (rise>=0) return homeBow(rise);
  const t = wake ? Math.min(wake.curl,-rise/.74) : age;
  let q = CatRig.sample("curl",Math.max(0,t));
  if (wake && elapsed < .26 && wake.elapsed>t)
    q = CatRig.blend(CatRig.sample("curl",wake.elapsed),q,catEase(elapsed,.26));
  q.blink = Math.max(q.blink,.85*catEase(t,.72));
  if (wake) {
    q.earL -= .85*catPulse(elapsed,.42);
    q.blink *= 1-.65*catEase(elapsed-.12,.52);
  }
  return q;
}
// The yarn rolls out from behind the haunch, is batted at .94 s,
// then rolls back down the slope of the cushion. No prop timer in draw.
function yarnPose(q,t,d) {
  const ready = petBeat(t,.32,.73,.78,1.02), hit = petBeat(t,.76,.95,1.06,1.48);
  const watch = petBeat(t,.03,.22,2.55,3.22);
  q.look = d*watch; q.gazeY = 3*watch;
  q.yaw = d*.33*petBeat(t,.15,.58,2.61,3.28);
  q.roll = d*(.13*watch-.24*hit);
  q.head.x += d*(4*watch + 3*hit - 2.8*ready); q.head.y += 4*watch-3*ready;
  q.earL -= .82*catPulse(t,.32);
  const p = q.legs[d<0 ? 0 : 1];
  p.x += d*(3*ready+13*hit); p.y -= 11*ready+2*hit; p.pin = !ready && !hit;
  p.angle = d*.42*ready;
  portraitKnot(q,2,3*d*hit,2*hit);
  portraitKnot(q,0,-2*d*ready,1.8*ready);
  q.earR += .64*catPulse(t-.9,.41);
  q.blink = .52*catPulse(t-.91,.28);
  const out = catEase(t,.94), roll = clamp01((t-.94)/.65), back = catEase(t-1.75,1.4);
  q.ball = d*(31*out + 11*(1-(1-roll)**2))*(1-back);
  if (d>0) for (let i=2; i<14; i+=2) q.tail[i+1] -= 16*petBeat(t-.01*i,.1,.58,2.57,3.19);
}
// Carry the stroke from the shoulder blades into the haunch and plume.
function strokeBack(q,age,d) {
  const lift = catPulse(age-.12,.79);
  portraitKnot(q,3,3*d*lift,-2*lift);
  portraitKnot(q,2,4*d*lift,-5*catPulse(age,.65));
  portraitKnot(q,1,-4*d*lift,-7*lift);
  portraitKnot(q,0,-3*d*lift,-3*catPulse(age-.29,.69));
  for(let j=0;j<14;j+=2) {
    const wave = catPulse(age-.21-j*.014,.64);
    q.tail[j] -= d*j*.62*wave;
    q.tail[j+1] -= (3+j*1.27)*wave;
  }
}
function portraitPose(b) {
  const now = Math.round(b.now*1e9)/1e9;
  if (S.calm) {
    const q = CatRig.reset(b.sleep ? "curl" : "sit",{calm:true});
    if (!b.sleep) q.smile = b.reaction ? 1 : 0;
    return q;
  }
  const a = b.action, r = b.reaction, name = a?.name, t = a ? now-a.at : 0;
  const age = r ? now-r.at : 0, side = r?.side || 1;
  const nap = b.scene==="home" && (b.waking || now-b.last>=b.nap);
  let q;
  if (nap) q = homeNap(b,now);
  else if (name==="walk") q = homeWalk(t);
  else if (name==="loaf") {
    const u = Math.min(t,8-t);
    q = CatRig.sample("loaf",Math.min(1.6,u));
    portraitKnot(q,1,0,-1.2*Math.sin(t*2.82)*petBeat(t,1.3,2,6,6.7));
    q.earL -= .64*catPulse(t-3.22,.38);
    q.look = a.side*petBeat(t,3.27,3.41,4.66,4.92); q.head.x += 2*a.side*petBeat(t,3.34,3.8,4.78,5.34);
  } else if (name==="stretch") q = homeBow(t);
  else if (name==="wash" || name==="knead") {
    q = CatRig.sample(name==="wash" ? "groom" : name,t);
    q = CatRig.blend(CatRig.reset(),q,petBeat(t,0,.16,a.end-a.at-.31,a.end-a.at));
    q.content *= petBeat(t,0,.21,2.63,3);
    if (name==="knead") for (const p of q.legs) if (p.front) p.x = p.far ? -10 : 10;
  } else {
    q = CatRig.reset();
    if (name==="yarn") yarnPose(q,t,a.side);
  }
  if (name==="stretch" || nap) {
    const remaining = (b.waking || a)?.end-now;
    if (remaining<.36) q = CatRig.blend(CatRig.reset(),q,catEase(remaining,.36));
  }
  const seat = 1-Math.max(q.gait,q.loaf,q.curl);
  const o = {portrait:true}, c = b.pose;
  beanPose(b,o);
  const clip = !r && (name==="wash" || name==="knead" || name==="stretch");
  const touch = !r ? 0 : catEase(age,.18)*catEase(r.end-now,.21);
  const k = 1-Math.max(q.loaf,q.curl);
  const shift = (clip ? 0 : c.shift) + purrShift(now-b.purrAt);
  const breath = Math.sin(now*Math.PI*.9);
  const idle = seat * (clip ? 1-petBeat(t,0,.32,a.end-a.at-.4,a.end-a.at) : 1);
  const interest = (1-q.curl)*(1-q.loaf*.65);
  const head = o.headLook;
  // Keep the loaded paws through touch. A dorsal stroke or a rub can
  // ride on a step without redirecting the feet to the resting marks.
  const acting = Math.max(idle,touch*(1-q.curl));
  q.head.x += interest*(3.8*head + .72*shift);
  q.head.y += idle*(o.nod-(clip ? c.nod : 0)-.68*breath) + (1-idle)*touch*c.nod;
  q.roll += interest*(clip ? 0 : o.tilt);
  q.yaw += .34*interest*head*(1-.72*q.gait);
  if (name!=="yarn" || r) q.look = lerp(q.look,Math.tanh(o.look*1.6),r ? touch : idle);
  q.gazeY += interest*o.gazeY;
  q.earL += k*o.earL*.72; q.earR += k*o.earR*.72;
  q.blink = Math.max(q.blink, acting*o.blink);
  q.smile = Math.max(q.smile, acting*o.smile);
  q.pupil *= 1+(o.pupil-1)*idle; q.content = Math.max(q.content,idle*o.content);
  q.nose = o.nose; q.yawn = c.yawn;
  q.follow = b.follow;
  if (q.yawn) {
    portraitKnot(q,1,0,-2*q.yawn);
    portraitKnot(q,2,0,-3*q.yawn);
    q.roll += .067*q.yawn;
  }
  const lean = idle*(shift + o.lean*18);
  portraitKnot(q,1,lean*.52,-.6*breath*idle);
  portraitKnot(q,2,lean,-breath*idle);
  portraitKnot(q,3,lean*.6,0);
  for (let i=0; i<2; i++) {
    const p = q.legs[i], d = i ? 1 : -1;
    const lift = idle*(i ? c.pawR : c.pawL);
    if (lift) {
      p.x += d*6*lift; p.y -= 9*lift; p.angle += d*.38*lift; p.pin = false;
    }
    if (c.scratch && seat>.99 && !nap && name!=="walk") {
      const pull = i ? c.rakeR : c.rakeL, up = i ? c.liftR : c.liftL;
      p.x = lerp(p.x,d*lerp(20,8,pull),c.scratch);
      p.y = lerp(p.y,lerp(6,-5,pull)-10*up,c.scratch); p.pin = false;
    }
  }
  if (r?.zone==="head" || r?.zone==="cheek") {
    const rub = petBeat(age,.075,.49,1.02,1.74)*(1-catEase(now-(b.finger.outside ?? Infinity),.2));
    q.head.x += side*(r.zone==="cheek" ? 6 : 4)*rub;
    q.head.y += (r.zone==="cheek" ? -2 : 2.2*Math.sin((age-.18)*5))*rub;
    portraitKnot(q,2,side*1.4*rub,0);
    q[side>0 ? "earR" : "earL"] += .48*rub;
  }
  if (r?.zone==="back") strokeBack(q,age,side);
  const tail = seat*(1-(q.bow || 0));
  for (let i=2; i<14; i+=2) {
    const lag = i*.01;
    const wag = beanTail(b,lag,false), curl = beanTail(b,lag,true);
    q.tail[i] += tail*i*(.16*Math.sin(now*1.8-lag) - .35*curl);
    q.tail[i+1] -= tail*i*4*wag;
  }
  if (r?.zone==="surprised" && !nap) q.height -= c.hop;
  if (q.gait) q.head.x -= q.gait*q.yaw*(S.hat==="santa" ? 6 : 3.5);
  if (r?.interrupted && age<.20) {
    const u = catEase(age,Math.min(.20,r.end-r.at));
    const mix = CatRig.blend(r.interrupted,q,u);
    // These two facial channels belong to catFace, outside the clip set.
    if (u>0 && u<1) for (const key of ["nose","yawn"]) mix[key] = lerp(r.interrupted[key] || 0,q[key] || 0,u);
    return mix;
  }
  return q;
}
function portraitHit(h,x,y) {
  const {view,pose} = h, side = x<h.hx ? -1 : 1;
  let zone = CatRig.hitTest(ctx,pose,x,y,view);
  if (!zone) return;
  if (/^[LR][FH]$/.test(zone)) return {zone:"paw",side:zone[0]==="L" ? -1 : 1};
  const a = pose.roll, dx = (x-h.hx)/h.unit, dy = (y-h.hy)/h.unit;
  const u = dx*Math.cos(a)+dy*Math.sin(a)-7.5*pose.yaw, v = dy*Math.cos(a)-dx*Math.sin(a);
  if (zone==="head" && Math.hypot(x-h.nx,y-h.ny)<8*h.unit) zone = "nose";
  if (zone==="tummy") zone = "belly";
  if (zone==="ear") zone = "head";
  if (zone==="head" && v>3 && Math.abs(u)>11) zone = "cheek";
  return {zone,side};
}
function paintPortrait(b,q,x,y,scale,outfit) {
  const h = b.bounds, m = ctx.getTransform(), ratio = cv.width/W || 1;
  x += q.root*scale; y += q.height*scale;
  const view = {x,y,scale,coat:S.hero,outfit};
  if (q.ball!=null) drawYarn(x+q.ball*scale,y-5*scale,23*scale,q.ball/7);
  const points = CatRig.draw(ctx,q,view);
  // The menu may scroll, the tab may be entering, or a purchase may
  // briefly enlarge the preview. Pick in the displayed coordinate system.
  const unit = scale*m.a/ratio;
  h.view = {...view,x:(x*m.a+m.e)/ratio,y:(y*m.d+m.f)/ratio,scale:unit};
  h.pose = q; h.unit = h.a = unit; h.ratio = ratio; h.wake = 1-q.curl;
  h.hx = (points.hat.x*m.a+m.e)/ratio; h.hy = (points.hat.y*m.d+m.f)/ratio;
  h.nx = (points.nose.x*m.a+m.e)/ratio; h.ny = (points.nose.y*m.d+m.f)/ratio;
  h.top = h.hy-unit*(Math.max(40,CAT_HAT_HEIGHT[outfit.hat] || 0)+6+24*Math.abs(q.roll));
}
function homeScale(cx,cy,s,b) {
  const stage = homeStage(), height = cy+.4*s-stage.stageTop;
  const chest = !shortWide() && homeCat.chest, hat = S.hat;
  const reach = hat ? 116 : 99;
  const seat = Math.max(.1,Math.min(s/100,(cx-21)/64,(height-6)/reach));
  const a = b?.action, walk = a?.name==="walk";
  if (S.calm || !walk && a?.name!=="stretch" && !b?.waking) return seat;
  const room = height-(chest ? Math.min(60,height*.42) : 6);
  const move = Math.min(seat,(cx-21)/(walk ? hat==="santa" ? 89 : 78 : 71),
    room/(hat ? 126 : 110));
  const age = b.now-(b.waking ? b.waking.end-CatRig.clips.stretch : a.at);
  const ease = walk ? petBeat(age,0,.71,5.65,6.36) : petBeat(age,0,.75,2.26,2.88);
  return lerp(seat,Math.max(.1,move),ease);
}
// A paused menu can paint the very same pose hundreds of times. Keep
// one impression only, made on the second paint. Moving poses always
// use the live rig. The original hit map belongs to this exact frame.
function repeatPortrait(b,cx,y,scale,tap) {
  const h = b.bounds, at = S.calm ? -1 : b.now;
  if (tap<1.07 || b.held || b.reaction || b.action || b.waking || !S.calm && b.sleep) {
    h.at = null; return false;
  }
  const repeat = h.at===at && h.rest===b.sleep && h.purr===b.purrAt;
  h.at = at; h.rest = b.sleep; h.purr = b.purrAt;
  if (!repeat) return false;
  const m = ctx.getTransform(), k = cv.width/W, v = h.view;
  const x = m.a*cx + m.e, base = m.d*y + m.f;
  const same = v && h.ratio===k &&
    h.a===scale*m.a/k && v.x===x/k && v.y===base/k && v.coat===S.hero &&
    v.outfit.hat===S.hat && v.outfit.neck===S.neck && !m.b && !m.c && m.d===m.a;
  if (!same) return false;
  const s = scale*m.a, left = Math.floor(x-70*s), top = Math.floor(base-122*s);
  const art = h.art || (h.art = document.createElement("canvas"));
  if (h.print !== h.pose) {
    art.width = Math.ceil(140*s)+2; art.height = Math.ceil(140*s)+2;
    const g = art.getContext("2d");
    CatRig.draw(g,h.pose,{...v,x:x-left,y:base-top,scale:s});
    h.print = h.pose;
  }
  return {art,left,top};
}
function drawHomeCat(cx, cy, s, time = stageTime(), supportY) {
  const h = homeCat, b = typeof opening !== "undefined" && opening ? null : h.life, tap = time-h.squishT;
  const scale = supportY == null && (typeof opening === "undefined" || !opening) ? s/100 : homeScale(cx,cy,s,b);
  const repeat = b && supportY!=null && !h.fx.length && repeatPortrait(b,cx,supportY+s*.256*cushionSink(0,-1),scale,tap);
  if (repeat) {
    homeSupport(cx,supportY,s,0,-1,b,b.bounds.pose,scale);
    ctx.save(); ctx.resetTransform(); ctx.drawImage(repeat.art,repeat.left,repeat.top); ctx.restore();
    return;
  }
  const q = b ? portraitPose(b) : CatRig.reset();
  if (b?.action?.name==="walk" && !S.calm && supportY!=null) {
    // The camera eases only while she rises and sits. Keep the grounded
    // ends of each diagonal in cushion space until that pair lifts.
    const age = b.now-b.action.at, t = Math.min(age,6.36-age);
    if (t<.71) {
      const seat = homeScale(cx,cy,s);
      const moving = homeScale(cx,cy,s,{action:b.action,now:b.action.at+1});
      for (let i=0;i<4;i++) {
        const u = catEase(t-(i===0 || i===3 ? .12 : .41),.29);
        const factor = lerp(seat,moving,u)/scale;
        q.legs[i].x *= factor; q.legs[i].y *= factor;
      }
    }
  }
  const jump = S.calm ? 0 : catArc(tap-.1,.42);
  if (!S.calm && tap>=0 && tap<.8) {
    const press = catPulse(tap,.1)*.076 + catPulse(tap-.52,.14)*.056 - jump*.044;
    q.height -= 7*jump; q.head.y += 52*press;
    q.earL += 1.65*catPulse(tap,.24); q.earR += 1.4*catPulse(tap,.24);
    portraitKnot(q,2,0,38*press);
    q.smile = Math.max(q.smile,jump);
    for (const p of q.legs) p.y -= jump*(p.front ? 3 : 1);
  }
  const hop = -q.height;
  let y = cy+.4*s;
  if (supportY != null) {
    const r = b?.reaction;
    const land = r?.zone === "surprised" ? b.now - r.at - .40 : tap - .52;
    y = supportY + homeSupport(cx,supportY,s,hop,land,b,q,scale);
  }
  if (b) {
    paintPortrait(b,q,cx,y,scale,{hat:S.hat,neck:S.neck});
    if (supportY != null) matFluff(h.life, cx, supportY, s);
    if (h.fx.length) {
      const root = ctx.getTransform(), top = (h.life.bounds.top * h.life.bounds.ratio - root.f) / root.d;
      const { stageTop, stageH, cx, cs } = homeStage();
      let keep = 0;
      for (const f of h.fx) {
        if (!f.lateral) f.y = Math.min(f.y, top - 12);
        else if (Math.abs(f.x - cx) < .5 * cs + 9) continue;
        if (f.y >= stageTop + 10 && f.y <= stageTop + stageH - 30 && f.x >= 26 && f.x <= W - 26)
          h.fx[keep++] = f;
      }
      h.fx.length = keep;
    }
  } else CatRig.draw(ctx,q,{x:cx,y:y-hop*scale,scale,coat:S.hero,outfit:{hat:S.hat,neck:S.neck}});
}
// A soft corner of her bedroom behind the stage: its wallpaper and floor, washed pale.
function weatherSnow(x, y, w, h, count, scale) {
  if (S.calm) return;
  const slots = Math.min(count, 12);
  for (let i = 0; i < slots; i++) {
    const cycle = time / 0.9 + i * 0.618;
    const u = cycle % 1;
    const px = x + w * (0.05 + 0.9 * ((i * 0.618 + 0.13) % 1)) + Math.sin(time + i) * scale * 5;
    const py = y + ((i * 37.1 + Math.floor(cycle) * 11 + u * 11) % h);
    particle(i % 4 ? "dot" : "glint", px, py, (i % 4 ? 6 : 11) * scale, u, 1, 0, true);
  }
}
function stageBackdrop(x, y, w, h) {
  ctx.save(); rr(x, y, w, h, 26); ctx.clip();
  const k = Math.max(0.8, w / RW * 1.25), floorAt = h * 0.68;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  (PATTERNS[roomPut("wall")] || PATTERNS.w_plain)(0, 0, w / k, floorAt / k);
  (PATTERNS[roomPut("floor")] || PATTERNS.f_wood)(0, floorAt / k, w / k, (h - floorAt) / k + 2);
  ctx.restore();
  ctx.fillStyle = "rgba(255, 249, 238, 0.62)"; ctx.fillRect(x, y, w, h);
  if (xmasYear && !S.calm) {
    ctx.fillStyle = roomShade(y, floorAt, "rgba(159,210,241,0.66)", "rgba(206,228,255,0)");
    ctx.fillRect(x, y, w, floorAt);
    weatherSnow(x, y, w, h * 0.84, 12, 1.45);
  }
  ctx.restore();
}
// Both scenes use the same cushion and paw line.
function homeStage() {
  const wide = shortWide(), small = !!menuScroll || H < 600, playH = small ? 52 : 64;
  const playY = tabTop() - (small ? 14 : 30) - playH;
  const lineY = playY - (small ? 44 : 56), stageTop = topY + (small ? 74 : 86);
  if (wide) {
    const stageH = Math.max(88,Math.min(tabTop()-10,menuScroll?.end ?? Infinity)-stageTop), cs = Math.min(195, stageH * .74), cx = W * .24;
    const cushY = stageTop + stageH - cs * .22 - 24;
    return { small, playH, playY, lineY, stageTop, stageH, cs, cx, cushY, catY: cushY - cs * .4 };
  }
  const keepsakes = roomOpen(2), goal = !!pinnedItem();
  const prev = homeCat.stage;
  if (prev && prev.cx === W / 2 && prev.stageTop === stageTop && prev.playY === playY && prev.small === small && prev.keepsakes === keepsakes && prev.goal === goal) return prev;
  const stageH = Math.min(Math.max(98, lineY - 10 - stageTop - (keepsakes ? 48 : 0)),
    menuScroll && !wide ? Math.max(98, menuScroll.end - stageTop - 6) : Infinity);
  const cs = Math.max(menuScroll ? 56 : 80, Math.min(W * 0.66, stageH * 0.66, W >= 700 ? 390 : 260)), cx = W / 2;
  const cushY = stageTop + stageH - Math.max(cs*.22+(small ? 24 : 34), Math.min(stageH*.36,98)) - .15*Math.max(0,stageH-310);
  return homeCat.stage = { goal, keepsakes, small, playH, playY, lineY, stageTop, stageH, cs, cx, cushY, catY: cushY - cs * 0.4 };
}
const PINK_BED = ["#C9667F", "#F6A9C0", "#FFE1EA"];
function drawOpening(age) {
  const { cs, cx, cushY, catY, small } = homeStage();
  const dissolve = easeInOutSine((age - 1.90) / 0.30);
  ctx.save();
  ctx.globalAlpha = 1 - dissolve;
  ctx.fillStyle = roomShade(0, H, "#FFF9EA", "#FFE2D9");
  ctx.fillRect(0, 0, W, H);
  // One live cat and one title throughout the dissolve, so the two
  // poses never double-expose. A first visit leads into the cat picker.
  ctx.globalAlpha = screen === "home" ? 1 : 1 - dissolve;
  const title = "Drop the Bean", initial = Math.min(46, W / 9.4, H / 12);
  const size = lerp(initial, small ? 17 : 21, dissolve);
  const clearance = Math.max(cs * 0.91, cs * 0.65 + initial * 0.86);
  const line = S.calm ? H / 2 : lerp(Math.max(topY + initial, catY - clearance), topY + (small ? 56 : 64), dissolve);
  if (S.calm) {
    ctx.globalAlpha = easeInOutSine(age / 0.4);
    logo(title, cx, line, size);
    ctx.restore();
    return;
  }
  const land = age - 1.04;
  const squash = catPulse(land, 0.14) - 0.18 * catPulse(land - 0.14, 0.14);
  ctx.save();
  ctx.globalAlpha *= catPulse(age - 1.35, 0.55);
  glow(cx, cushY - cs * 0.23, cs * 0.92, "#FFCE7A");
  ctx.restore();
  const fall = clamp01((age - 0.72) / 0.32) ** 2;
  const drop = homeSupport(cx, cushY, cs, (1 - fall) * 65, land);
  // The last letter settles at 0.72. Start just below its outline,
  // coming forward as she falls, with room for even the tallest hat.
  if (age >= 1.90) drawHomeCat(cx, catY + drop, cs);
  else if (age >= 0.72) {
    const reach = easeInOutSine((land + 0.15) / 0.14) * (1 - easeInOutSine(land / 0.08));
    const y = lerp(line + size * 0.8 + cs * 0.34, catY, fall) + drop + cs * (0.063 * squash - 0.04 * reach);
    const stir = easeInOutSine((age - 1.60) / 0.30);
    ctx.save();
    ctx.globalAlpha *= easeInOutSine((age - 0.72) / 0.08);
    const q = CatRig.reset(), scale = homeScale(cx,catY,cs)*lerp(.56,1,fall);
    q.blink = easeInOutSine((land-.08)/.28) - stir;
    q.head.y += 8*squash; portraitKnot(q,2,0,6*squash);
    for (const p of q.legs) if (p.front) p.y += reach*4;
    CatRig.draw(ctx,q,{x:cx,y:y+.4*cs,scale,coat:S.hero,outfit:{hat:S.hat,neck:S.neck}});
    ctx.restore();
  }
  if (land >= 0 && land < 0.42) for (const d of [-1, 1]) {
    const u = land / 0.42;
    particle("puff", cx + d * cs * (0.39 + 0.23 * easeOutBackK(u)), cushY - cs * 0.17 * arcHeight(u), 39, u, 1);
  }
  const z = easeInOutSine((age - 1.30) / 0.36);
  ctx.save(); ctx.globalAlpha *= catPulse(age - 1.30, 0.36);
  label("z", cx + cs * (0.28 + 0.06 * z), catY - cs * (0.23 + 0.24 * z), 23, SOFT, 900);
  ctx.restore();

  // Draw the wordmark in layers so adjacent outlines never cover a letter.
  ctx.font = '900 ' + size + 'px ' + FONT;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const left = cx - ctx.measureText(title).width / 2, letters = [];
  for (let i = 0; i < title.length; i++) {
    if (title[i] === " ") continue;
    const t = age - letters.length * 0.045;
    if (t < 0) break;
    const u = clamp01(t / 0.15), k = catPulse(t - 0.15, 0.12);
    const x = left + ctx.measureText(title.slice(0, i + 1)).width - ctx.measureText(title[i]).width / 2;
    letters.push({ ch: title[i], x, y: lerp(-size, line, u * u), k });
  }
  for (let layer = 0; layer < 3; layer++) for (const { ch, x, y, k } of letters) {
    ctx.save(); ctx.translate(x, y + k * size * 0.07); ctx.scale(1 + 0.12 * k, 1 - 0.18 * k);
    ctx.strokeStyle = layer ? INK : "#1F57B0"; ctx.lineWidth = size * (layer ? 0.2 : 0.3);
    if (layer < 2) ctx.strokeText(ch, 0, layer ? 0 : size * 0.09);
    else { ctx.fillStyle = "#FFFFFF"; ctx.fillText(ch, 0, 0); }
    ctx.restore();
  }
  ctx.restore();
}
function beanBusy(b) {
  return b && (b.action || b.reaction || b.held || b.now < b.blinkEnd ||
    (b.now >= b.changed && b.now - b.changed < b.blend) || (b.sleep > 0 && b.sleep < 1));
}
function homeBusy() {
  return !S.calm || !!beanBusy(homeCat.life);
}

function continueCaption() {
  const spot = S.spot;
  const title = S.stars[spot.level] ? "Continue replay " + (spot.level + 1) : t("continue_level", spot.level + 1);
  return title + (spot.snoozed || (spot.timer ?? S.timer) ? " · Timed" : "");
}
function drawKeepsakes() {
  buttons = [];
  const earned = KEEPSAKES.filter(it => S.stars[it.level - 1]);
  const next = KEEPSAKES.find(it => !S.stars[it.level - 1]);
  const list = earned.reverse();
  if (next) list.push(next);
  const w = Math.min(W - 32, 350 + S.textSize * 24), x = (W - w) / 2, step = 48 + S.textSize * 3;
  const tips = earned.length ? ["You earned these by playing.", "Tap one to put it in your room."] : [t("keep_wait", next.level)];
  const lines = tips.flatMap(s => wrapLines(s, w - 32, 14, 700)), pitch = readingSize(14) + 4;
  const h = 136 + step * list.length + pitch * lines.length, y = Math.max(topY, (H - h) / 2);
  scrollCard(x, y, w, h, 68);
  overlay.detail = tips.join(" ") + " " + list.map(it => t("ri_" + it.id) + ", " + (it === next ? t("level", it.level) : t("room_" + roomOfSpot(it.spot)))).join(". ");
  fitLabel(t(earned.length ? "keepsakes" : "keep_first"), W / 2, y + 29, 22, w - 30, INK, 900);
  const offset = earned.length ? lines.length * pitch : 0;
  lines.forEach((line, i) => fitLabel(line, W / 2, y + (offset ? 53 : 70 + step) + i * pitch, 14, w - 32, SOFT, 700));
  list.forEach((it, i) => {
    const cy = y + 50 + offset + (i + .5) * step;
    if (!(i % 2)) { rr(x + 12, cy - step / 2, w - 24, step, 12); fs("#FFF5E3"); }
    const room = roomOfSpot(it.spot), name = t("room_" + room);
    const compact = w < 330 || S.textSize === 2;
    drawThingPreview(it.spot, it.id, x + 40, cy, Math.min(30, step * .68));
    label(t("ri_" + it.id), x + 69, cy - (compact ? 10 : 0), 15, INK, 800, "left", w - (compact ? 100 : 182));
    label(it === next ? t("level", it.level) : name + " ›", compact ? x + 69 : x + w - 22, cy + (compact ? 10 : 0),
      14, it === next ? SOFT : "#904415", 800, compact ? "left" : "right", 92);
    if (it !== next) buttons.push({ x: x + 12, y: cy - step / 2, w: w - 24, h: step,
      label: t("ri_" + it.id) + ", visit " + name, onTap: () => {
        if (!roomOpen(room)) return toast(t("room_locked", name, ROOM_OPEN_AT[room]));
        S.roomView = room;
        goTab("room");
        if (roomPut(it.spot) !== it.id) { openPicker(it.spot); overlay.focus = it.id; }
      } });

  });
  pillButton(x + 26, y + h - 64 - cardFoot(), w - 52, 48, t("done"), () => { overlay = null; }, true);
}

function drawHome() {
  const next = nextUnsolved();
  const { small, playH, playY, lineY, stageTop, stageH, cs, cx, cushY, catY } = homeStage();
  const play = (caption, action) => {
    const draw = () => pillButton(mid - 130, playY - (menuScroll?.overflow || 0), 260, playH, caption, action, true, ui.play);
    if (menuScroll) menuScroll.play = draw; else draw();
  };
  topBar();
  if (!opening) logo("Drop the Bean", cx, topY + (small ? 56 : 64), small ? 17 : 21);
  const wide = shortWide(), mid = wide ? W * .73 : W / 2, panel = wide ? W * .52 : W;
  stageBackdrop(16, stageTop, cx * 2 - 32, stageH);
  if (!opening) nightButton(18, topY+45, 48);
  const warmth = S.calm ? 0 : catPulse(time - screenAt, 0.55);
  if (warmth) {
    animateUntil(screenAt + .55);
    ctx.save(); ctx.globalAlpha *= warmth;
    glow(cx, catY, cs * .75, "rgba(255, 214, 140, 0.62)");
    ctx.restore();
  }
  const h = homeCat;
  homeCat.chest = false;
  if (!menuScroll || wide) for (let n=0; n<chapCount(); n++) if (chestReady(n)) { homeCat.chest = true; break; }
  if (!opening) drawHomeCat(cx, catY, cs, stageTime(), cushY);
  // Her cat keeps the present at her paws until it is opened (day 7: a golden one).
  const goal = pinnedItem(), gift = giftReady(), gs = Math.max(26, cs * 0.3);
  const gpx = Math.min(cx + cs * .24, goal && !wide ? W - 117 - gs * .6 : W), gpy = cushY + cs * .02;
  if (gift) {
    ctx.save(); ctx.globalAlpha *= warmth;
    glow(gpx, gpy - gs * 0.5, gs * 1.1, "rgba(255, 220, 130, 0.61)");
    ctx.restore();
    drawPresent(gpx, gpy, gs, giftDay() === 7);
  }
  if (!S.calm) for (const f of h.fx) particle("heart", f.x, f.y, 18, 1 - f.life / f.max, 2);
  const nameW = wide ? cx * 2 - 48 : W - 232;
  fitLabel(gift ? t("open_gift") : catCaption(catName(S.hero), nameW, 800), cx, stageTop + stageH - (small ? 11 : 15), 15, nameW, gift ? "#9C3A00" : INK, 800);
  homeUI.cat.bean = gift ? null : h.life;
  homeUI.cat.label = gift ? "Open gift" : "Pet " + catName(S.hero);
  homeUI.cat.onTap = gift ? openGift : purrHome;
  // The present and cat are one action. Keep clear of the corner buttons.
  const half = Math.max(24, Math.min(cs * (gift ? .5 : .36), wide ? cx - 68 : cx - 112));
  const start = Math.max(stageTop, catY - cs * .55);
  placeButton(homeUI.cat, cx - half, start, 2 * half, Math.max(48, cushY + cs * .1 - start));
  // the daily nap: a small pillow at the bottom left of the stage, glowing softly when it is ready
  const ui = homeUI;
  const minute = Math.floor(Date.now() / 60000);
  if (ui.minute !== minute || ui.last !== S.daily.last) {
    ui.minute = minute; ui.day = todayKey(); ui.last = S.daily.last;
    ui.ready = !dailyDone();
  }
  const ready = ui.ready && (next !== 0 || S.stars[0] || levelsDone() > 0 || existingDaily(ui.day) >= 0);
  const goalX = wide ? Math.min(mid + 10, homeCat.chest ? W - 192 : W - 111) : W - 111;
  const px = wide ? Math.min(mid - 85, goal ? goalX - 52 : W) : 62, py = wide ? Math.max(topY + 70, lineY - (roomOpen(2) ? 108 : 60)) : Math.max(topY+115, stageTop + stageH - (small ? 50 : 58)), ps = small ? 44 : 56;
  if (ready && warmth) {
    ctx.globalAlpha = warmth * 0.55;
    glow(px, py, ps * 0.9, "#FFDC82");
    ctx.globalAlpha = 1;
  }
  rr(px - ps / 2, py - ps * 0.3 + 3, ps, ps * 0.6, ps * 0.24); ctx.fillStyle = "rgba(20, 28, 90, 0.16)"; ctx.fill();
  rr(px - ps / 2, py - ps * 0.3, ps, ps * 0.6, ps * 0.24); ctx.fillStyle = ready ? "#FFF3D6" : "#F3F0EA"; ctx.fill();
  ctx.strokeStyle = ready ? "#E0B866" : "#CFC6B8"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = ready ? "#E0A23A" : "#B9B2A6";                        // a little moon on it
  ctx.beginPath(); ctx.arc(px, py, ps * 0.14, 0.6, Math.PI * 2 - 0.6); ctx.arc(px + ps * 0.07, py, ps * 0.09, -1.05, 1.05, true); ctx.closePath(); ctx.fill();
  const daily = existingDaily(ui.day), nap = S.dailySpot?.level === daily ? spotMap(S.dailySpot) : LEVELS[daily];
  const shortNap = ready && (daily < 0 || nap.best <= 40);
  fitLabel(ui.ready ? WORDS.en.daily : t("cal_title"), px, py + ps * 0.3 + 12, 13, 96, INK, 800);
  if (!small && (shortNap || !ui.ready)) fitLabel(shortNap ? "Short puzzle" : WORDS.en.daily_done, px, py + ps * 0.3 + 28, 13, 96, SOFT, 700);
  ui.daily.label = ui.ready ? WORDS.en.daily + (shortNap ? ", Short puzzle" : "") : "Daily nap done, Gift week";
  placeButton(ui.daily, px - 44, py - ps * .5, 88, ps + 30);
  if (homeCat.chest) readyChest(W - 58, wide ? topY + 52 : stageTop + 8);
  if (goal) {
    const x = goalX, y = py - 23, price = shopPrice(goal);
    rr(x, y, 96, 60, 16); fs("#FFF8E9", "#E6BA7A", 1.4);
    fitLabel(goal.name.length <= 10 ? goal.name : albumPreview(goal.name, 86), x + 48, y + 17, 14, 86, INK, 800);
    drawCoin(x + 19, y + 40, 8);
    const label = price > S.coins ? (price - S.coins) + " more" : "Ready";
    fitLabel(label, x + 59, y + 41, 14, 64, "#88440E", 800);
    buttons.push({ x, y, w: 96, h: 60, label: (price > S.coins ? "Save up for " : "") + goal.name + ", " + label, onTap: () => {
      openShop(); S.shop.affordable = false; shopFilter(goal.filter); shopSelect(goal);
    } });
  }
  // the chapter she is in, with a thin bar: tapping it opens the Levels tab
  ctx.save();
  if (!S.stars[next] || S.spot) prepareBed(S.spot?.level ?? next, true);
  if (roomOpen(2)) {
    const item = KEEPSAKES.find(it => !S.stars[it.level - 1]);
    const caption = item ? t("keep_next", item.level, t("ri_" + item.id)) : t("keepsakes");
    const cy = lineY - 31, w = Math.min(288 + 24 * S.textSize, panel - 24);
    rr(mid - w / 2, cy - 17, w, 34, 17); fs("#FFF6DF", "#E6B979", 1.5);
    if (item) drawThingPreview(item.spot, item.id, mid - w / 2 + 23, cy, 26);
    else drawStar(mid - w / 2 + 23, cy, 10, true);
    fitLabel(caption, mid + 6, cy, 15, w - 68, "#834012", 800);
    const end = mid + w / 2 - 17;
    line([[end - 3, cy - 4], [end + 1, cy], [end - 3, cy + 4]], "#A46029", 2.3);
    ui.keepsakes.label = t("keepsakes") + (item ? ", next " + caption : "");
    placeButton(ui.keepsakes, mid - w / 2, cy - 24, w, 48);
  }
  if (S.stars[next]) {
    const title = "All " + counted(LEVELS.length.toLocaleString("en-US"), "level") + " complete";
    const choose = () => goTab("levels"), side = S.spot ? 134 : 88;
    fitLabel(title, mid - side / 2, lineY + 15, 16, panel - side - 30, INK, 800);
    pillButton(mid + panel / 2 - side - 12, lineY - 4, side, 36, S.spot ? "Choose a level" : t("album"), S.spot ? choose : openAlbum, false);
    ctx.restore();
    play(S.spot ? continueCaption() : "All tucked in!", S.spot ? resumeSpot : openComplete);
    return;
  }
  const ch = pageOf(next), from = ch * CHAPTER_SIZE, count = Math.min(CHAPTER_SIZE, LEVELS.length - from);
  let done = 0;
  for (let i = 0; i < count; i++) if (S.stars[from + i]) done++;
  if (ui.next !== next || ui.done !== done || ui.resume !== S.spot) {
    ui.next = next; ui.done = done; ui.resume = S.spot;
    ui.line = S.spot && S.spot.level !== next ? "Next unfinished level: " + (next + 1) : t("chapter_line", ch + 1, chapterTitle(ch), done, count);
    ui.caption = S.spot ? continueCaption() : t("play", next + 1);
  }
  fitLabel(ui.line, mid, lineY + 10, 15, panel - 20, INK, 800);
  const bw = Math.min(200, panel - 60);
  rr(mid - bw / 2, lineY + 24, bw, 6, 3); ctx.fillStyle = "rgba(20, 28, 90, 0.12)"; ctx.fill();
  rr(mid - bw / 2, lineY + 24, Math.max(6, bw * done / CHAPTER_SIZE), 6, 3); ctx.fillStyle = "#5C9E6E"; ctx.fill();
  ctx.restore();
  ui.chapter.label = ui.line;
  placeButton(ui.chapter, mid - bw / 2 - 20, lineY - 6, bw + 40, 48);
  play(ui.caption, S.spot ? resumeSpot : ui.start);
}

/* ---------- the Levels tab: the chapter banner and its 25 beds ---------- */
function drawLevelsTab() {
  topBar();
  const next = nextUnsolved();
  drawLevels(S.stars[next] ? -1 : next, topY + (shortWide() ? 49 : 52), tabTop() - (shortWide() ? 5 : 10));
}

function levelCrown(cx, cy, k) {
  ctx.beginPath();
  ctx.moveTo(cx - k, cy + k * .35); ctx.lineTo(cx - k * 1.05, cy - k * .55); ctx.lineTo(cx - k * .5, cy - k * .1);
  ctx.lineTo(cx, cy - k * .8); ctx.lineTo(cx + k * .5, cy - k * .1); ctx.lineTo(cx + k * 1.05, cy - k * .55); ctx.lineTo(cx + k, cy + k * .35);
  ctx.closePath(); ctx.fillStyle = "#FFD23F"; ctx.fill(); ctx.strokeStyle = "#B8860B";
  ctx.lineWidth = Math.max(1.2, k * .15); ctx.lineJoin = "round"; ctx.stroke();
}
// Each level is a little cat bed. Finished levels have a cat asleep in them;
// the next open bed has a label.
function levelBed(x, y, s, n, stars, isNext, pressed) {
  const TH = look(), gold = !stars && isGolden(n);                     // empty beds take the chapter's colors; a season finale is golden
  const rim = gold ? "#B8860B" : stars ? "#D9920C" : isNext ? "#B9590A" : TH.wall;
  const cushionCol = gold ? "#FFD23F" : stars ? "#FFD86B" : isNext ? "#FF8A1F" : TH.soft;
  const inner = gold ? "#FFF6D0" : stars ? "#FFF4CC" : isNext ? "#FFE3B8" : "#FFFFFF";
  if (!pressed) { rr(x, y + 4, s, s, s * 0.3); ctx.fillStyle = "rgba(20, 28, 90, 0.25)"; ctx.fill(); }
  rr(x, y, s, s, s * 0.3); ctx.fillStyle = rim; ctx.fill();
  rr(x + 3, y + 3, s - 6, s - 6, s * 0.26); ctx.fillStyle = cushionCol; ctx.fill();
  rr(x + s * 0.15, y + s * 0.15, s * 0.7, s * 0.7, s * 0.2); ctx.fillStyle = inner; ctx.fill();
  if (gold) levelCrown(x + s / 2, y + 1, s * .2);
  const text = String(n + 1);
  if (!stars && !isNext) {                                  // an empty bed, waiting
    fitLabel(text, x + s / 2, y + s * .51, Math.round(s * .32), s - 10, INK, 800);
    return;
  }
  if (isNext && !stars) {
    fitLabel(text, x + s / 2, y + s * .38, Math.round(s * .32), s - 9, INK, 900);
    rr(x + 3, y + s * .57, s - 6, s * .38, s * .16); fs("#954109");
    fitLabel("Next", x + s / 2, y + s * .76, 14, s - 9, "#FFFFFF", 900);
    return;
  }
  drawCat(x + s / 2, y + s * 0.44, s * 0.64, skin(CAST[(n * 3 + 1) % CAST.length]), { seed: n, noShadow: true, hat: hatFor(skin(CAST[(n * 3 + 1) % CAST.length])), neck: neckFor(skin(CAST[(n * 3 + 1) % CAST.length])) });
  // number tag
  const numSize = Math.max(12, Math.round(s * 0.2)), th = readingSize(numSize) + 3;
  ctx.font = `800 ${readingSize(numSize)}px ${FONT}`;
  const tw = Math.min(s + 2, Math.max(th, Math.ceil(ctx.measureText(text).width) + 8));
  rr(x - 2, y - 4, tw, th, th / 2); ctx.fillStyle = rim; ctx.fill();
  rr(x, y - 2, tw - 4, th - 4, th / 2); ctx.fillStyle = "#FFFFFF"; ctx.fill();
  label(text, x + tw / 2 - 2, y + th / 2 - 3, numSize, INK, 800, "center", tw - 6);
  if (stars) for (let k = 0; k < 3; k++) drawStar(x + s / 2 + (k - 1) * s * 0.22, y + s * 0.86, s * 0.095, k < stars);

}

function drawLevels(next, y0, y1) {
  const pages = Math.ceil(LEVELS.length / CHAPTER_SIZE);
  if (page < 0 || page >= pages) page = chapterAnchor();
  const TH = look();                                        // the page being shown sets the colors of the whole screen

  // which chapter, with arrows to turn the page
  roundButton(18, y0 + 2, 40, "back", () => { page--; }, { label: "Previous chapter", dim: page === 0 });
  roundButton(W - 18 - 40, y0 + 2, 40, "fwd", () => { page++; }, { label: "Next chapter", dim: page === pages - 1 });
  // the banner: tapping it opens the list of every chapter
  ctx.save();
  const bw = Math.max(60, W - 2 * (18 + 40 + 10)), bx = W / 2 - bw / 2, down = pressFeedback(bx, y0 + 2, bw, 40);
  if (!down) { rr(bx, y0 + 5, bw, 40, 20); ctx.fillStyle = TH.trayDark; ctx.fill(); }
  rr(bx, y0 + 2 + down, bw, 40, 20); ctx.fillStyle = TH.tray; ctx.fill();
  const to = Math.min(LEVELS.length, (page + 1) * CHAPTER_SIZE);
  const crown = isGolden(to - 1) && !S.stars[to - 1];
  const title = chapterTitle(page), numbered = (page + 1) + " · " + title;
  ctx.font = "800 " + readingSize(15) + "px " + FONT;
  fitLabel(ctx.measureText(numbered).width <= bw - 12 ? numbered : title, W / 2, y0 + 13 + down, 15, bw - 12, "#FFFFFF", 800);
  const cy = y0 + 31 + down;
  if (crown) {
    const cx = W / 2 - 16;
    label("Chapters", cx - 13, cy, 14, "#FFFFFF", 700, "right", bw / 2 - 32);
    levelCrown(cx, cy + 2, 8);
    label("Double coins", cx + 13, cy, 14, "#FFFFFF", 700, "left", bw / 2);
  } else fitLabel("Chapters · " + (page * CHAPTER_SIZE + 1) + "–" + to, W / 2, cy, 14, bw - 10, "#FFFFFF", 700);
  ctx.restore();
  buttons.push({ x: bx, y: y0, w: bw, h: 48, label: "Choose chapter, " + t("chapter_n", page + 1) + ", " + chapterTitle(page), onTap: openChapters });

  // 25 level buttons
  const room = y1 - (y0 + 54), landscape = room < 256 && W >= 500;
  const colsN = landscape ? 9 : 5, rowsN = Math.ceil(CHAPTER_SIZE / colsN), gap = landscape ? 6 : 10;
  const bs = Math.max(MIN_TAP - gap, Math.floor(Math.min(62, (W - 40 - gap * (colsN - 1)) / colsN, (room - gap * (rowsN - 1)) / rowsN)));
  const gw = colsN * bs + (colsN - 1) * gap, x0 = (W - gw) / 2;
  const top = y0 + 54 + Math.max(0, Math.floor((room - rowsN * bs - (rowsN - 1) * gap) / 2));
  for (let i = 0; i < CHAPTER_SIZE; i++) {
    const n = page * CHAPTER_SIZE + i;
    if (n >= LEVELS.length) break;
    const bx = x0 + (i % colsN) * (bs + gap), by = top + Math.floor(i / colsN) * (bs + gap);
    ctx.save();
    const down = pressFeedback(bx, by, bs, bs);
    // One small rise of the whole bed, then a pause.
    let bob = 0;
    if (n === next && !down && !S.calm && !overlay) {
      const beat = time % 4.5;
      bob = -2.5 * catPulse(beat, 2.6);
      nextCatMotion = beat < 2.6 ? time : time + 4.5 - beat;
    }
    levelBed(bx, by + down + bob, bs, n, S.stars[n] || 0, n === next, !!down);
    if (n === next && !S.calm) {
      glints(bx + bs / 2, by + bs / 2, bs * 0.62, bs * 0.62, time - screenAt - 0.16);
      animateUntil(screenAt + 0.56);
    }
    ctx.restore();
    buttons.push({ ...tapBox(bx, by, bs, bs + 4), label: "Level " + (n + 1) + ", " + (S.stars[n] || 0) + (S.stars[n] === 1 ? " star" : " stars") + (n === next ? ", Next" : "") + (isGolden(n) && !S.stars[n] ? ", Double coins" : ""), onTap: () => startLevel(n) });
  }
}

/* ==================================================================
   MY CAT: choose her, name her, dress her. One page, no tabs: her cat
   big at the top, her cat's name, then one row of cats and one row of
   outfits (hats and neck things together). A row too long for the screen
   slides sideways under a finger (main.js), or with its little arrows.
=================================================================== */
let nameBox = null, catTab = "cats";             // catTab: the page has no tabs any more; kept for old callers
// A hat or neck thing she does not own yet: the first tap tries it on the big cat, the second asks to buy it.
let tryOn = null;
let wiggleT = -9, previousLook = null;
// Save only the visible outfit. Choosing a cat still updates the save immediately.
function rememberLook() {
  const pose = portraitLife?.options;
  previousLook = S.calm || !pose ? null : {
    at: stageTime(), hero: S.hero, size: portraitLife.size,
    hat: pose.hat, neck: pose.neck, hatAlpha: pose.hatAlpha, neckAlpha: pose.neckAlpha,
  };
}
const OUTFITS = HATS.map(h => ({ slot: "hat", ...h })).concat(NECKS.map(q => ({ slot: "neck", ...q })));
const rowScroll = { cats: 0, outfits: 0, decor: 0, pick: 0 };   // how far each row has slid to the left, in pixels (decor and pick: My room)
const myRows = {};                               // where each row is on screen, for dragging it (main.js)
let rowDrag = null, myCatFresh = true;           // myCatFresh: the page was just opened (main.js sets it)
function rowAt(x, y, keys) {
  for (const key of keys || Object.keys(myRows)) {
    const r = myRows[key];
    if (r && r.max > 0 && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { key, x0: x, s0: rowScroll[key] };
  }
  return null;
}
function dragRow(x) {
  if (!rowDrag || !myRows[rowDrag.key]) return;
  rowScroll[rowDrag.key] = Math.max(0, Math.min(myRows[rowDrag.key].max, rowDrag.s0 - (x - rowDrag.x0)));
}
function pickCat(k) {
  if (!catOpen(k)) { toast(t("cat_locked", CATS[k].name, CAT_STARS[k])); sfx.no(); return; }     // not enough stars yet
  if (k !== S.hero || tryOn) rememberLook();
  // each cat keeps her own outfit: put away the one this cat wears, dress the new one in hers
  if (!S.wear || typeof S.wear !== "object") S.wear = {};
  if (S.hat || S.neck) S.wear[S.hero] = [S.hat, S.neck]; else delete S.wear[S.hero];
  tryOn = null; wiggleT = -9;
  S.hero = k; [S.hat, S.neck] = S.wear[k] || ["", ""]; delete S.wear[k]; save();
  catField();
  sfx.meow(0, VOICE[k]);
}
// Put on something she owns, take off the one she wears (tap it again), or try on and then buy.
function pickWear(slot, id) {
  const hat = slot === "hat", owned = hat ? S.hats : S.necks, worn = hat ? S.hat : S.neck;
  const wear = v => { if (hat) S.hat = v; else S.neck = v; save(); };
  if (!tryOn || tryOn.slot !== slot || tryOn.id !== id) rememberLook();
  if (!id || id === worn) { tryOn = null; wiggleT = -9; wear(""); return; }
  if (!S.calm && (!tryOn || tryOn.slot !== slot || tryOn.id !== id)) wiggleT = stageTime();
  if (owned.includes(id)) { tryOn = null; wear(id); return; }
  if (!tryOn || tryOn.slot !== slot || tryOn.id !== id) { tryOn = { slot, id }; sfx.peek(); return; }   // the line under the rows says: tap again to buy
  const name = t((hat ? "hat_" : "neck_") + id), price = (hat ? HATS : NECKS).find(q => q.id === id).price;
  askBuy({ name, price, pic: [slot, id] }, () => { if (!owned.includes(id)) owned.push(id); tryOn = null; wear(id); });
}
const pickHat = id => pickWear("hat", id);

// One row of cells, "cw" wide each. Too many to fit: the row slides, a soft arrow shows at each
// end that has more, and tapping an arrow slides one screenful. cell(i, cx, y) draws cell i
// centred on cx and returns its button details. "focus": the cell to show when the page opens.
function drawRow(key, n, focus, y, cw, ch, cell) {
  const start = shortWide() ? Math.min(300, W * .39) : 0, width = W - start;
  const total = n * cw, fits = total <= width - 24;
  const w = fits ? total : Math.max(1, Math.floor((width - 96) / cw)) * cw;
  const x0 = start + (width - w) / 2, max = total - w;
  if (myCatFresh) rowScroll[key] = (focus - Math.floor(w / cw / 2)) * cw;
  rowScroll[key] = Math.max(0, Math.min(max, rowScroll[key] || 0));
  const left = max > 0 ? x0 - rowScroll[key] : x0 + (w - total) / 2;
  myRows[key] = { x: x0, y, w, h: ch, max };
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 4, w, ch + 10); ctx.clip();
  for (let i = 0; i < n; i++) {
    const cx = left + i * cw;
    if (cx + cw < x0 || cx > x0 + w) continue;
    ctx.save();
    pressFeedback(cx, y, cw, ch);
    const tap = cell(i, cx + cw / 2, y);
    ctx.restore();
    const l = Math.max(x0, cx), r = Math.min(x0 + w, cx + cw);
    if (r - l >= MIN_TAP) buttons.push({ x: l, y, w: r - l, h: ch + 4, ...tap });
  }
  ctx.restore();
  rowArrows(key, x0, y, w, ch, Math.max(cw, w - cw));
}
// The soft arrows at the ends of a sliding row that has more to see. Tapping one slides by "page".
function rowArrows(key, x0, y, w, ch, page) {
  const max = myRows[key] ? myRows[key].max : 0;
  if (!max) return;
  const back = rowScroll[key] > 1, forward = rowScroll[key] < max - 1;
  // Room rows draw to the edge. Trim drawing and taps to the same gutters.
  if (key === "pick" || key === "decor") {
    const gutter = key === "decor" ? 44 : 38;
    const left = x0 + (back ? gutter : 0), right = x0 + w - (forward ? gutter : 0);
    const tile = key === "pick" ? sheetSize().tw : 0;
    let first = right, last = left;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (b.y !== y || b.x < x0 || b.x >= x0 + w) continue;
      const end = Math.min(b.x + b.w, right);
      b.x = Math.max(b.x, left);
      b.w = end - b.x;
      if (b.w < MIN_TAP || (tile && !rowDrag && b.w < tile - .01)) {
        buttons.splice(i, 1);
        continue;
      }
      first = Math.min(first, b.x);
      last = Math.max(last, end);
    }
    const sky = look().bg;
    ctx.fillStyle = tile ? "#FFFFFF" : roomShade(0, H, sky[0], sky[1]);
    if (back) ctx.fillRect(x0 - 3, y - 4, first - x0 + 1, ch + 12);
    if (forward) ctx.fillRect(last + 2, y - 4, x0 + w - last + 1, ch + 12);
    // Leave one tile in common between pages even when both arrows show.
    page = tile ? Math.max(1, Math.floor((w - 76 + 8) / (tile + 8)) - 1) * (tile + 8) : Math.min(page, right - left - 44);
    x0 = left; w = right - left;
  }
  for (const d of [-1, 1]) {
    if (d < 0 ? !back : !forward) continue;
    const ax = d < 0 ? x0 - 24 : x0 + w + 24, ay = y + ch / 2;
    ctx.fillStyle = "rgba(20, 28, 90, 0.14)"; oval(ax, ay + 2, 14, 14); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; oval(ax, ay, 14, 14); ctx.fill();
    ctx.strokeStyle = SOFT; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(ax - d * 2.5, ay - 5.5); ctx.lineTo(ax + d * 3, ay); ctx.lineTo(ax - d * 2.5, ay + 5.5); ctx.stroke();
    buttons.push({ x: ax - 24, y, w: MIN_TAP, h: ch + 4,
      label: (d < 0 ? "Previous " : "More ") + (key === "pick" ? "items" : key === "decor" ? "spots" : key),
      onTap: () => {
        const stops = myRows[key].stops;
        rowScroll[key] = stops ? stops[stops.indexOf(rowScroll[key]) + d] :
          Math.max(0, Math.min(max, rowScroll[key] + d * page));
      } });
  }
}
// The box behind one cell: warm when chosen, a dashed ring while trying on, pale when locked.
function cellBox(cx, y, cw, ch, on, trying, locked) {
  rr(cx - cw / 2 + 3, y, cw - 6, ch, 14);
  ctx.fillStyle = on || trying ? "#FFF0B3" : locked ? "rgba(255, 255, 255, 0.5)" : "#FFFFFF"; ctx.fill();
  if (on || trying) { ctx.strokeStyle = trying ? "#E0A23A" : "#FF8A1F"; ctx.lineWidth = 3; ctx.setLineDash(trying ? [5, 4] : []); ctx.stroke(); ctx.setLineDash([]); }
}
// What it takes, under a cell: stars for a cat, coins for an outfit.
function cellPrice(cx, ly, num, star) {
  ctx.font = `800 14px ${FONT}`;
  const left = cx - (ctx.measureText(num).width + 16) / 2;
  if (star) drawStar(left + 6, ly - 1, 6, true); else drawCoin(left + 6, ly - 1, 6);
  label(num, left + 16, ly, 14, INK, 800, "left");
}

// Show the free cats first without changing anyone's Home animation seed.
const PICKER_CATS = HEROES.slice().sort((a, b) => CAT_STARS[a] - CAT_STARS[b]);
function drawMyCat() {
  const s = safeArea(), setup = !S.setup, choosing = setup || S.firstPlay;
  if (catFromShop) {
    roundButton(16, topY + 6, 44, "back", () => openShop("mycat"));
    coinPill(W - 102, topY + 11);
    buttons.push({ x: W - 102, y: topY + 4, w: 86, h: 48, label: t("shop"), onTap: () => openShop("mycat") });
  } else if (!choosing) {
    coinPill(16, topY + 11);
    buttons.push({ x: 16, y: topY + 4, w: 86, h: 48, label: t("shop"), onTap: () => openShop("mycat") });
  }
  if (catFromShop) nightButton(66,topY+3,48);
  else nightButton(W-104,topY+2,94);
  fitLabel(setup ? t("pick_cat") : t("mycat"), setup ? (W-86)/2 : W/2 + (catFromShop ? 6 : 0), topY+28, 26, W-(setup ? 118 : catFromShop ? 228 : 212), INK, 900);

  // Everything sits between the title and the tab bar (or the Start button). The big cat takes
  // whatever room is left, and no size can drop below its smallest value.
  const top = topY + 56 + (H >= 700 ? 18 : 4), bottom = setup ? H - s.b - 76 : tabTop() - 8, room = Math.max(0, bottom - top);
  const wide = shortWide(), panel = wide ? Math.min(300, W * .39) : W, tight = room < 300;
  const cw = choosing ? Math.min(104, (W - (wide ? panel : 0) - 32) / 4) : S.textSize ? 92 : Math.max(74, Math.min(82, (W - 24) / 4.8));
  const cellH = wide ? Math.max(48, Math.min(76, room / (choosing ? 1 : 2) - 30)) : Math.max(tight ? 44 : 50, Math.min(choosing ? 96 : 80, room * (choosing ? .21 : .13))), head = tight ? 18 : 22, gap = tight ? 6 : 10;
  const tipH = !choosing && room >= 420 ? 24 : 0, bioH = choosing && room >= 220 || room >= 520 ? 22 : 0;
  const fixed = 50 + bioH + (choosing ? 1 : 2) * (head + cellH + gap) + tipH;
  const preview = wide ? Math.min(room - 62 - bioH, panel * .65) : Math.max(choosing ? 32 : 56, Math.min(W >= 700 ? 320 : 230, W * 0.6, room - fixed - 8));
  const spare = Math.max(0, room - fixed - preview), more = Math.min(14, spare * 0.12);   // a tall phone spreads things out a little
  let y = top + (choosing ? spare * .38 : Math.min(30, spare * 0.25));

  // Keep her paws in place while she tries on hats. A pointy one needs a little more room.
  const tryHat = tryOn?.slot === "hat" ? tryOn.id : inFlight(S.hat) ? purchase.before : S.hat;
  const tryNeck = tryOn?.slot === "neck" ? tryOn.id : inFlight(S.neck) ? purchase.before : S.neck;
  const now = stageTime(), base = y + preview;
  if (myCatFresh || S.calm || (previousLook && now - previousLook.at >= 0.24)) previousLook = null;
  const blend = previousLook ? catEase(now - previousLook.at, 0.24) : 1;
  function sizeFor(hat) {
    const height = hat === "party" || hat === "wizard" ? 1.29 : hat ? 1.18 : 1.06;
    return Math.min(preview, (base - topY - 50) / height);
  }
  const ps = previousLook ? lerp(previousLook.size, sizeFor(tryHat), blend) : sizeFor(tryHat);
  if (purchase) wearTarget(panel / 2, base - ps * 0.52, ps);
  cushion(panel / 2, base - ps * 0.32, ps, PINK_BED);
  if (myCatFresh || !portraitLife) {
    portraitLife = beanLife("mycat", () => .5);
    // Start the first touch from the unposed outfit preview.
    for (const key of BEAN_CHANNELS) portraitLife.from[key] = key === "pupil" ? 1 : 0;
    portraitLife.changed = Infinity;
  }
  const life = portraitLife;
  life.size = ps;
  // The preview uses the paused stage clock. Consume each 120 Hz mount
  // sample once even when an overlay repaints the same timestamp.
  const dt = now - life.now, follow = life.follow;
  life.now = now;
  if (follow.hero !== S.hero || follow.hatId !== tryHat || follow.neckId !== tryNeck) {
    resetFollow(follow);
    follow.hero = S.hero; follow.hatId = tryHat; follow.neckId = tryNeck;
  }
  beanFollow(life, dt);
  if (!S.calm && !document.hidden && !follow.ready && !life.reaction) catMount(follow, 0, 0, 0);
  if (now >= life.dwell && life.touched > -99)
    beanMood(life, life.mood === "surprised" ? "playful" : "happy", life.dwell, life.mood === "surprised" ? 5 : Infinity);
  if (life.reaction && now >= life.reaction.end) life.reaction = null;

  // Keep a single opaque cat. Fade just the changing slot through empty,
  // interpolating its fitted root about the paws before the happy wiggle.
  const pose = life.options = {}, old = previousLook;
  const age = now - wiggleT - .24, wiggle = S.calm ? 0 : catPulse(age, .56);
  pose.hat = blend < .5 ? old.hat : tryHat;
  pose.neck = blend < .5 ? old.neck : tryNeck;
  // Interrupt from the opacity actually on screen. A returning slot
  // reverses directly from its partial opacity without going through zero.
  function slotAlpha(slot, target) {
    if (!old) return 1;
    const alpha = old[slot + "Alpha"];
    if (old[slot] === target) return lerp(alpha, 1, blend);
    return blend < .5 ? alpha * (1 - 2 * blend) : 2 * blend - 1;
  }
  pose.hatAlpha = slotAlpha("hat", tryHat);
  pose.neckAlpha = slotAlpha("neck", tryNeck);
  const q = portraitPose(life);
  q.roll += wiggle*Math.sin(age*22)*.095;
  q.smile = Math.max(q.smile,wiggle);
  ctx.save();
  if (purchase) scaleAt(...purchase.target, purchaseScale());
  const hop = !S.calm && life.reaction?.zone === "surprised" ? beanOffsets(life).hop : 0;
  contactShadow(panel / 2, base - ps * .14, ps * .34, ps * .055, hop / 7);
  paintPortrait(life,q,panel/2,base-ps*.14,ps/100,pose);
  ctx.restore();
  y = base + 8;

  // her cat's name: a real text box placed over the canvas (see main.js)
  const own = madeCat(S.hero), nameW = Math.min(own ? 296 : 210, panel - 20);
  nameBox = { x: (panel - nameW) / 2, y, w: nameW - (own ? 70 : 0), h: 48 };
  if (own) pillButton(nameBox.x+nameBox.w+6,y,64,42,"Edit",()=>openMaker(S.hero),false,{label:"Edit cat"});
  y += 50;
  if (bioH) { fitLabel(choosing ? t("name_cat") : catBio(), panel / 2, y + 6, 14, panel - 28, SOFT, 700); y += bioH; }
  y = wide ? top : y + more;
  const headingX = 20 + (wide ? panel : 0);

  // the cats: her own shows the name she gave it, the others their own names
  const ownKeys = Object.keys(S.ownCats);
  const choices = choosing ? [...PICKER_CATS.filter(catOpen), "", ...ownKeys] : ["", ...ownKeys, ...PICKER_CATS];
  if (!choosing) label(t("tab_cats"), headingX, y + head / 2 - 1, 15, INK, 800, "left");
  y += head;
  drawRow("cats", choices.length, Math.max(0, choices.indexOf(S.hero)), y, cw, cellH, (i, cx, yy) => {
    const k = choices[i], on = k === S.hero, locked = !catOpen(k), ly = yy + cellH - 9;
    if (!k) {
      cellBox(cx, yy, cw, cellH, false, false, false);
      const cy = yy+(cellH-16)/2;
      oval(cx,cy,Math.min(17,cellH*.24),Math.min(17,cellH*.24)); fs("#B34A05");
      line([[cx-7,cy],[cx+7,cy]],"#FFFFFF",3); line([[cx,cy-7],[cx,cy+7]],"#FFFFFF",3);
      fitLabel("Make a cat",cx,ly,14,cw-2,INK,800);
      return { id:"make", label:"Make a cat", onTap:()=>openMaker() };
    }
    cellBox(cx, yy, cw, cellH, on, false, locked);
    ctx.globalAlpha = locked ? 0.5 : 1;
    const was = previousLook ? previousLook.hero === k : on;
    const wake = lerp(was ? 1 : 0, on ? 1 : 0, blend);
    drawCat(cx, yy + cellH * 0.42, Math.min(cw * 0.62, cellH * 0.54) * 1.1, k,
      { seed: HEROES.indexOf(k) * 1.7, wake, still: true, noShadow: true, wag: 0 });
    ctx.globalAlpha = 1;
    if (locked) cellPrice(cx, ly, String(CAT_STARS[k]), true); else fitLabel(catCaption(catName(k), cw - 6), cx, ly, 14, cw - 6, INK, 700);
    const same = choices.some(key => key && key !== k && catName(key) === catName(k));
    return { id: "cat" + k, label: (locked ? t("cat_locked", CATS[k].name, CAT_STARS[k]) : catName(k)) + (same ? ", " + coatName(k) : ""), state: on, onTap: () => pickCat(k) };
  });
  y += cellH + gap + more;
  if (choosing) {
    myCatFresh = false;
    delete myRows.outfits;
    if (setup) pillButton(W / 2 - 120, H - s.b - 66, 240, 50, t("start"), () => {
      S.setup = true;
      S.firstPlay = !totalStars();
      startLevel(0);
    }, true);
    return;
  }

  // the outfits: hats first, then neck things. One of each can be worn together.
  label(t("outfits"), headingX, y + head / 2 - 1, 15, INK, 800, "left");
  y += head;
  const outfits = OUTFITS.filter(q => !q.season || S[q.slot + "s"].includes(q.id));
  const wornAt = Math.max(0, outfits.findIndex(q => q.id === (S.hat || S.neck)));
  const outfitW = S.textSize ? 92 : Math.max(68, Math.min(76, (W - 24) / 5.4));
  drawRow("outfits", outfits.length, wornAt, y, outfitW, cellH, (i, cx, yy) => {
    const q = outfits[i], hat = q.slot === "hat", ly = yy + cellH - 9;
    const on = (hat ? S.hat : S.neck) === q.id, owned = (hat ? S.hats : S.necks).includes(q.id);
    const trying = !!tryOn && tryOn.slot === q.slot && tryOn.id === q.id;
    cellBox(cx, yy, outfitW, cellH, on, trying, false);
    drawCat(cx, yy + cellH * 0.46, Math.min(outfitW * 0.62, cellH * 0.5), S.hero, { wake: 1, still: true, noShadow: true, seed: 5, wag: 0,
      hat: hat ? q.id : "", neck: hat ? "" : q.id });
    if (owned) fitLabel(t(on ? "take_off" : "shop_wear"), cx, ly, 14, outfitW - 6, INK, 700); else cellPrice(cx, ly, String(q.price), false);
    return { id: q.slot + q.id, label: t(on ? "take_off" : owned ? "shop_wear" : trying ? "buy_wear" : "try") + " " + t(q.slot + "_" + q.id) + (owned ? "" : ", " + q.price + " coins"), state: on, onTap: () => pickWear(q.slot, q.id) };
  });
  y += cellH + 4;
  if (tipH) fitLabel(tryOn ? t("buy_tip") : t("wear_tip"), W / 2, y + 12, 14, W - 32, SOFT, 700);
  myCatFresh = false;

}

/* ==================================================================
   NAME AND SAVING: her name, and her progress saved as a small file.
   "Back up to Files" opens the phone's share sheet with a file, so she
   can keep it in Files or Notes or send it to herself. "Load a saved file"
   reads one back. The old code still works for anyone who prefers it.
   The text boxes are real ones placed over the canvas (see main.js).
=================================================================== */
let playerBox = null, codeBoxAt = null, restoreBoxAt = null, restoreArmed = 0, showCode = false;
function openBackup() {
  backupFrom = screen;
  go("backup");
  playerInput.value = S.player || "";
  codeBox.value = makeCode();
  restoreBox.value = "";
  restoreArmed = 0; showCode = false;
  if (deferredGames.size || liveConflict) {
    deferredGames.clear();
    saveLock(() => { if (screen === "backup" && !overlay) offerConflict(); });
  }
}
// "today", "yesterday", "3 days ago"
function agoText(ms) {
  const days = Math.floor((new Date(todayKey()) - new Date(todayKey(new Date(ms)))) / 86400000);
  return days <= 0 ? t("today") : days === 1 ? t("yesterday") : t("days_ago", days);
}
function markSaved(owner, levels) {
  if (owner !== S) return;
  S.saved.at = Date.now(); S.saved.levels = levels; save();
}

// Save: a small text file holding the backup code. On an iPhone the share sheet
// offers "Save to Files", Notes, Telegram and so on. Elsewhere the file downloads.
function saveToFile() {
  const code = makeCode(), day = todayKey();
  const text = "Drop the Bean save, " + day + (S.player ? ", " + S.player : "") + "\n\n" + code + "\n\n" +
    t("backup_skip") + " " + t("backup_photo") + "\nTo load it: Settings, then Name and saving, then Load a saved file.\n";
  const name = "drop-the-bean-save-" + day + ".txt";
  const owner = S, levels = Object.keys(S.stars).length;
  const done = () => {
    if (owner !== S) return;
    markSaved(owner, levels); toast(t("saved_ok")); sfx.coin();
  };
  let file = null;
  try { file = new File([text], name, { type: "text/plain" }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: "Drop the Bean save" }).then(done, err => {
      if (err && err.name === "AbortError") return;          // she closed the share sheet: nothing saved, no fuss
      if (owner === S) downloadFile(text, name);
    });
    return;
  }
  downloadFile(text, name);
}
function downloadFile(text, name) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) {                                              // last resort: copy the code itself
    return copyCode();
  }
  // A click gives no receipt. She can still copy the code to confirm a backup.
  toast("Download requested. Check your files.");
}
// Load: she picks the saved file; if it holds a good save, a card asks before replacing anything.
function loadFromFile() { fileInput.value = ""; fileInput.click(); }
function gotFile(file) {
  if (!file) return;
  if (file.size > maxBackupText) { toast(t("bad_file")); sfx.no(); return; }
  const reader = new FileReader();
  reader.onload = () => {
    if (screen !== "backup" || overlay) return; // the user has moved on or a conflict owns the screen
    const got = readCode(String(reader.result || ""));
    if (!got) { if (LEVELS.length) toast(t("bad_file")); sfx.no(); return; }
    buttons = [];
    overlay = { kind: "loadsave", t: 0, delay: 0, at: time, got };
  };
  reader.onerror = () => { toast(t("bad_file")); sfx.no(); };
  reader.readAsText(file);
}
// The record remains on disk until a choice is durable. If the primary
// changed again, both original branches are still available to reopen.
const deferredGames = new Map();
function decideLater() {
  for (const [key, raw] of overlay.records || []) deferredGames.set(key, raw);
  if (liveConflict) deferredGames.set(null, liveConflict);
  overlay = null;
  buttons = [];
}
function offerConflict() {
  const keys = saveKeys(conflictPrefix);
  if (liveConflict) keys.push(null);
  for (const key of deferredGames.keys()) if (!keys.includes(key)) deferredGames.delete(key);
  // A new version reopens the whole comparison. Never discard a deferred
  // choice the player did not see alongside the new one.
  const read = key => key ? localStorage.getItem(key) : liveConflict;
  if (keys.every(key => deferredGames.get(key) === read(key))) return;
  const records = [], choices = [S], head = localStorage.getItem(SAVE_KEY);
  const seen = new Set([progressOf(S)]);
  let badges = S.legacyChapterStickers, best = S.stats.bestChain, played = S.stats.time;
  for (const key of keys) {
    const pair = read(key);
    let copies;
    try {
      const record = readRecord(pair);
      copies = (record.local ? [record.local, record.remote] : [record]).map(copy =>
        unpackSave(parseSave(JSON.stringify(copy)), null));
    } catch (e) {
      // Keep the exact bytes, outside the update queue. If even a rename
      // cannot fit, leave the only copy in place and stop retrying.
      try { quarantine(key, pair); } catch (err) { deferredGames.set(key, pair); }
      continue;
    }
    if (key) records.push([key, pair]);
    for (const game of copies) {
      if (game.generation < S.generation) continue;
      badges = Math.max(badges, game.legacyChapterStickers);
      best = Math.max(best, game.stats.bestChain);
      played = Math.max(played, game.stats.time);
      const id = progressOf(game);
      if (seen.has(id)) continue;
      seen.add(id);
      const merged = withPreferences(JSON.parse(saveBody(game)), game, game, S);
      // Preserve the exact collection and goal offered for export or replay.
      for (const k of [...outfit, "shop"]) merged[k] = game[k];
      choices.push(unpackSave({ ...merged, player: game.player, names: game.names, revision: game.revision || 0 }, null));
    }
  }
  if (choices.length === 1) {
    liveConflict = null;
    if (!records.length || !head || head !== saveOrigins.get(S)?.raw || !storedSave(head)) return;
    if (badges > S.legacyChapterStickers || best > S.stats.bestChain || played > S.stats.time) {
      S.legacyChapterStickers = badges; S.stats.bestChain = best; S.stats.time = played;
      if (!writeSave(currentSave(), saveBody(S))) return;
    }
    if (progressOf(loadSave()) !== progressOf(S)) return;
    for (const [key, pair] of records) if (localStorage.getItem(key) === pair) localStorage.removeItem(key);
    return;
  }
  opening = null;
  buttons = [];
  introduced = S;
  overlay = { kind: "loadsave", head, records, keys, key: records[0]?.[0] || "live", choices, badges, best, played,
    t: 0, delay: 0, at: time };
}
async function useSave(got) {
  const card = overlay?.kind === "loadsave" ? overlay : null, epoch = saveEpoch;
  if (card?.saving) return;
  if (card) { buttons = []; card.saving = true; card.error = ""; card.conflicted = false; }
  // Even a discarded branch or a pre-migration backup can own a badge.
  got.legacyChapterStickers = Math.max(got.legacyChapterStickers, S.legacyChapterStickers, card?.badges ?? 0);
  if (card?.choices) {
    got.stats.bestChain = Math.max(got.stats.bestChain, card.best || 0);
    got.stats.time = Math.max(got.stats.time, card.played || 0);
  }
  if (!card?.key) {
    got.saved.at = Date.now();
    got.saved.levels = Object.keys(got.stars).length;
  }
  const result = save(got, card);
  const saved = result?.then ? await result : result;
  if (card) card.saving = false;
  if (!saved) {
    if (card) {
      card.error = epoch !== saveEpoch ? "Restore canceled. Please try again." :
        card.conflicted || card !== overlay ? "Save changed. Please compare again." :
        "Couldn’t save. Free up space and retry.";
    }
    if (savePending && !saveWarned) adoptNewSave();
    return;
  }
  restoreArmed = 0;
  ++saveEpoch;
  switchSavedGame(got);
  toast(refundMessage() || (card?.key ? "Progress saved." : t("restored")));
  sfx.magic();
  if (card?.key) savePending = true; // offer any remaining recovery copies on Home
}
function gameDetail(game, choices) {
  const differs = read => choices.some(g => read(g) !== read(game));
  for (const id of new Set(choices.flatMap(g => Object.keys(g.ownCats)))) {
    if (!differs(g => JSON.stringify(g.ownCats[id]))) continue;
    const cat = game.ownCats[id];
    if (!cat) return game.catGone.includes(id) ? "Cat removed" : "Cat not made yet";
    const key = Object.keys(cat).find(k => k !== "name" && differs(g => g.ownCats[id]?.[k]));
    const detail = makerExtras[key] ? makerExtras[key] + (cat[key] ? " on" : " off") : furLabel(cat[key] || cat.fur);
    return catCaption(cat.name || "Kitty", 112) + " · " + detail;
  }
  if (differs(g => g.shop.goal)) {
    const id = game.shop.goal;
    return id ? "Goal · " + t((styleById(id) ? "st_" : roomItem(id) ? "ri_" : HATS.some(h => h.id === id) ? "hat_" :
      NECKS.some(n => n.id === id) ? "neck_" : "") + id) : "No goal";
  }
  for (const spot of ALL_SPOTS) if (differs(g => g.room.put[spot]))
    return t("rs_" + spot) + " · " + (game.room.put[spot] ? t("ri_" + game.room.put[spot]) : "Empty");
  for (const k of HEROES) if (differs(g => g.names[k])) return game.names[k] || CATS[k].name;
  for (const p of POWERUPS) if (differs(g => g.pu[p.id])) return t("pu_" + p.id) + " · " + game.pu[p.id];
  for (const it of ROOM_ITEMS) if (differs(g => g.room.own.includes(it.id)))
    return t("ri_" + it.id) + (game.room.own.includes(it.id) ? " · Owned" : " · Not owned");
  for (let i = 0; i < LEVELS.length; i++) if (differs(g => g.stars[i]))
    return "Level " + (i + 1) + " · " + counted(game.stars[i] || 0, "star");
  for (const item of HATS) if (differs(g => g.hats.includes(item.id)))
    return t("hat_" + item.id) + (game.hats.includes(item.id) ? " · Owned" : " · Not owned");
  for (const item of NECKS) if (differs(g => g.necks.includes(item.id)))
    return t("neck_" + item.id) + (game.necks.includes(item.id) ? " · Owned" : " · Not owned");
  for (const k of ["spot", "dailySpot"]) if (differs(g => g[k]?.restart?.board.slides)) {
    const prior = game[k]?.restart;
    return prior ? "Before restart · " + counted(prior.board.slides, "step") : "No restart to undo";
  }
  if (differs(g => g.daily.last)) return game.daily.last ? "Daily nap · " + game.daily.last : "No Daily nap yet";
  if (differs(g => g.daily.pick)) return game.daily.pick == null ? "No Daily nap picked" : "Daily nap · Level " + (game.daily.pick + 1);
  for (const k of ["spot", "dailySpot"]) {
    const p = game[k];
    if (!p || differs(g => g[k]?.level) || differs(g => g[k]?.original?.map.join(""))) continue;
    const layers = bedLayers(spotMap(p));
    for (const [id, layer] of layers.entries()) {
      const bed = g => g[k].board.beds.find(b => b.id === id);
      const b = bed(game);
      if (!differs(g => bed(g)?.r) && !differs(g => bed(g)?.c)) continue;
      const hero = ownId(game.hero) ? "k" : game.hero;
      const color = layer.color === "k" ? hero : layer.color === hero ? "k" : layer.color;
      const name = (k === "dailySpot" ? "Daily · " : "") + coatName(color) + " bed";
      if (!b) return name + " · All tucked in";
      const [r, c] = layer.cells.slice().sort(([y,x],[v,u]) => y-v || x-u)[0];
      return name + " · row " + (b.r+r+1) + ", column " + (b.c+c+1);
    }
  }
  const p = game.spot || game.dailySpot;
  return p ? counted(p.board.catsLeft || 0, "cat") + " left" : counted(game.purr, "purr");
}
function drawConflict(o) {
  const w = Math.min(336, W - 24), x = (W - w) / 2, half = (w - 42) / 2;
  const setCode = i => {
    o.exportIndex = i; o.copied = null; buttons = [];
    codeBox.value = makeCode(i == null ? S : o.choices[i]);
  };
  if (o.exportIndex != null) {
    const i = o.exportIndex, game = o.choices[i], y = Math.max(topY, (H - 272) / 2);
    card(x, y, w, 272);
    fitLabel("Game " + (i + 1) + " · " + (game.player || "My game"), W / 2, y + 25, 18, w - 24, INK, 900);
    fitLabel(o.copied === i ? "Code copied." : "Press and hold to copy your code.", W / 2, y + 50, 14, w - 24);
    o.codeBox = { x: x + 16, y: y + 65, w: w - 32, h: 64 };
    backupLimits(y + 149, w - 20);
    const third = (w - 48) / 3;
    pillButton(x + 16, y + 201, third, 48, "Back", () => setCode(null), false);
    pillButton(x + 24 + third, y + 201, third, 48, "Copy", copyCode, true);
    pillButton(x + 32 + 2 * third, y + 201, third, 48, "Next code", () => setCode((i + 1) % o.choices.length), false);
    return;
  }
  // Keep each description with its own button, even with several recovery copies.
  const row = 139, h = 156 + row * o.choices.length, space = H - safeArea().b - 8 - topY;
  const visible = Math.floor((space - 156) / row);
  const shown = visible > 0 ? Math.min(h, 156 + row * visible) : h;
  const y = topY + Math.max(0, (space - shown) / 2);
  scrollCard(x, y, w, h, 90, visible > 0 ? 65 : 0, shown < h ? row : 0);
  const heading = () => {
    fitLabel("Which game should we keep?", W / 2, y + 25, 19, w - 20, INK, 900);
    fitLabel("Only the game you choose will stay.", W / 2, y + 48, 14, w - 20, SOFT, 700);
  };
  if (visible < 1) heading();
  o.details ||= o.choices.map(g => gameDetail(g, o.choices));
  o.choices.forEach((game, i) => {
    const p = game.spot || game.dailySpot, top = y + 65 + i * row;
    const board = p ? (p.daily ? "Daily " : "Level ") + (p.level + 1) + " · " + counted(p.board.slides, "step") : "No open board";
    const lines = [(game.player || "My game") + " · Save " + (game.revision || 0),
      counted(starSum(game), "star") + " · " + counted(game.coins, "coin"), board, o.details[i]];
    lines.forEach((line, j) => fitLabel(line, W / 2, top + 8 + j * 19, j ? 14 : 16, w - 22, INK, j ? 700 : 900));
    const text = i ? "Reopen game " + (i + 1) : "Keep current game";
    pillButton(x + 24, top + 79, w - 48, 48, text, () => useSave(game), !i, { label: [text, ...lines].join(", ") });
  });
  const end = y + h - cardFoot();
  if (visible > 0) heading();
  fitLabel(o.error || "You can compare again in Name and saving.", W / 2, end - 78, 14, w - 20, INK, 700);
  pillButton(x + 16, end - 61, half, 48, "Decide later", decideLater, false);
  pillButton(W / 2 + 5, end - 61, half, 48, "Export", () => setCode(0), false);
  if (o.saving || time - o.at < 0.3) buttons = [];
}
const cardWake = o => S.calm || o.skipped ? 1 : easeInOutSine(cardAge(o) / 0.26);
function drawLoadCard() {
  const o = overlay;
  const stars = n => counted(n, "star");
  buttons = [];
  if (o.choices) return drawConflict(o);
  const cw = Math.max(220, Math.min(332, W - 32)), ch = 350;
  const x = (W - cw) / 2, y = Math.max(4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 128);
  drawCat(W / 2, y + 42, 52, madeCat(o.got.hero, o.got) || o.got.hero, { wake: cardWake(o), still: true, noShadow: true, hat: o.got.hat, neck: o.got.neck });
  fitLabel(t("load_sure"), W / 2, y + 88, 18, cw - 26, INK, 900);
  fitLabel(t("load_current", stars(starSum(S))), W / 2, y + 117, 16, cw - 26, INK, 700);
  fitLabel(t("load_incoming", stars(starSum(o.got))), W / 2, y + 140, 16, cw - 26, INK, 800);
  backupLimits(y + 169, cw - 20);
  if (o.error) fitLabel(o.error, W / 2, y + 209, 14, cw - 16, INK, 800);
  const by = y + 226 - cardFoot();
  pillButton(x + 28, by, cw - 56, 48, t("load_yes"), () => useSave(o.got), true);
  pillButton(x + 28, by + 56, cw - 56, 48, t("load_no"), () => { overlay = null; }, false);
  if (o.saving || time - o.at < 0.3) buttons = [];           // no accidental double tap
}

async function copyCode() {
  const card = overlay?.exportIndex != null ? overlay : null;
  const code = makeCode(card ? card.choices[card.exportIndex] : S), owner = S, levels = Object.keys(S.stars).length;
  codeBox.value = code;
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(code); copied = true; }
  } catch (e) { /* try the older way below */ }
  if (owner !== S || (card && (card !== overlay || code !== codeBox.value))) return;
  if (!copied) {
    codeBox.focus(); codeBox.select?.();
    try { copied = document.execCommand("copy"); } catch (e) { /* she can still copy by hand */ }
    codeBox.blur();
  }
  if (card) { card.copied = copied ? card.exportIndex : null; return; }
  if (!copied) { showCode = true; toast("Press and hold your code to copy it."); return; }
  markSaved(owner, levels); toast(t("saved_copy"));
}
function restoreFromCode() {
  const got = readCode(restoreBox.value);
  if (!got) { if (LEVELS.length) toast(t("bad_code")); sfx.no(); restoreArmed = 0; return; }
  buttons = [];
  overlay = { kind: "loadsave", t: 0, delay: 0, at: time, got };
}

function backupLimits(y, w) {
  fitLabel(t("backup_skip"), W / 2, y, 14, w, SOFT, 700);
  fitLabel(t("backup_photo"), W / 2, y + 21, 14, w, SOFT, 700);
}
const backupStatus = () => S.saved.at ? t("last_saved", agoText(S.saved.at)) : t("never_saved");
const backupCodesOnly = () => showCode && (H - safeArea().b - topY < 654 || shortWide());
function drawBackup() {
  const s = safeArea(), height = H - s.b - topY;
  const wide = shortWide(), codesOnly = backupCodesOnly();
  roundButton(16, topY + 6, 44, "back", () => { if (codesOnly) showCode = false; else go(backupFrom); });
  fitLabel(t("backup"), W / 2, topY + 28, 24, W - 2 * 76, INK, 900);
  const bw = Math.min(320, W - 40), x = (W - bw) / 2;
  let y = topY + 74;
  if (wide) {
    const half = Math.min(340, W / 2 - 30), left = W / 2 - half - 12, right = W / 2 + 12;
    if (codesOnly) {
      playerBox = null;
      backupLimits(y, W - 48);
      [left, right].forEach((x, i) => {
        fitLabel(t(i ? "have_code" : "your_code"), x + half / 2, y + 56, 15, half - 8);
        const box = { x, y: y + 72, w: half, h: 58 };
        if (i) restoreBoxAt = box; else codeBoxAt = box;
        pillButton(x, y + 142, half, 44, t(i ? "restore" : "copy"), i ? restoreFromCode : copyCode, false);
      });
    } else {
      codeBoxAt = restoreBoxAt = null;
      const cx = left + half / 2;
      label(t("your_name"), cx, y, 15);
      playerBox = { x: left, y: y + 16, w: half, h: 48 };
      const lines = [backupStatus(),
        t("save_file_note"), t("backup_skip"), t("backup_photo")];
      lines.forEach((line, i) => fitLabel(line, cx, y + 85 + i * 24, 14, half + 4, i ? SOFT : INK));
      pillButton(right, y, half, 48, t("save_now"), saveToFile, true);
      pillButton(right, y + 64, half, 48, t("load_file"), loadFromFile, false);
      pillButton(right, y + 128, half, 44, t("or_code"), () => { showCode = true; codeBox.value = makeCode(); }, false);
    }
    return;
  }
  if (codesOnly) {
    playerBox = null;
    backupLimits(y, bw);
    y += 44;
  } else {
    label(t("your_name"), W / 2, y, 14, INK, 800);
    playerBox = { x, y: y + 14, w: bw, h: 48 };
    y += 80;
    const short = height < 420;
    if (short) {
      const w = Math.min(240, W / 2 - 22);
      pillButton(W / 2 - w - 6, y, w, 46, t("save_now"), saveToFile, true);
      pillButton(W / 2 + 6, y, w, 46, t("load_file"), loadFromFile, false, { fill: "#FFFFFF" });
    } else pillButton(x, y, bw, 52, t("save_now"), saveToFile, true);
    y += 66;
    fitLabel(backupStatus(), W / 2, y, 14, bw, S.saved.at ? INK : SOFT, 800);
    fitLabel(t("save_file_note"), W / 2, y + 20, 14, bw, SOFT, 700);
    backupLimits(y + 40, bw);
    y += 80;
    if (!short) {
      pillButton(x, y, bw, 46, t("load_file"), loadFromFile, false, { fill: "#FFFFFF" });
      y += 64;
    }
    if (!showCode) {
      pillButton(x + bw * 0.2, y, bw * 0.6, 36, t("or_code"), () => { showCode = true; codeBox.value = makeCode(); }, false, { fill: "#E6EEFF", text: 0.42 });
      codeBoxAt = null; restoreBoxAt = null;
      return;
    }
  }
  const room = H - s.b - y;
  const boxH = room > 300 ? 64 : 48;
  label(t("your_code"), W / 2, y, 13, INK, 800);
  codeBoxAt = { x, y: y + 13, w: bw, h: boxH };
  y += boxH + 21;
  pillButton(x, y, bw, 38, t("copy"), copyCode, false, { fill: "#FFFFFF", text: 0.42 });
  y += 60;
  label(t("have_code"), W / 2, y, 13, INK, 800);
  restoreBoxAt = { x, y: y + 13, w: bw, h: boxH };
  y += boxH + 21;
  pillButton(x, y, bw, 38, t("restore"), restoreFromCode, false, { fill: "#FFFFFF", text: 0.42 });
}

/* ==================================================================
   SHOP: powerups for coins
=================================================================== */
function pawIcon(cx, cy, k, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.rotate(-0.15);
  ctx.fillStyle = col;
  for (const sign of [-1, 1]) {
    oval(sign * 4, -8.6, 3, 4.3); ctx.fill();
    oval(sign * 10.4, -3.5, 2.8, 3.8); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(0, -2.5);
  ctx.bezierCurveTo(5, -2.5, 13, 8, 8, 11);
  ctx.bezierCurveTo(5, 13, 2, 10, 0, 10);
  ctx.bezierCurveTo(-2, 10, -5, 13, -8, 11);
  ctx.bezierCurveTo(-13, 8, -5, -2.5, 0, -2.5); ctx.fill();
  ctx.fillStyle = "#FFFFFF"; drawHeart(0, 5, 5.4);
  ctx.restore();
}
function peekIcon(cx, cy, k, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
  ctx.strokeStyle = col; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -16, 13, 0);
  ctx.quadraticCurveTo(0, 16, -13, 0); ctx.stroke();
  ctx.fillStyle = col; oval(0, 0, 5.2, 5.2); ctx.fill();
  ctx.fillStyle = "#FFFFFF"; oval(1.6, -1.8, 1.6, 1.6); ctx.fill();
  ctx.restore();
}
const PU_ICON = { hint: ["bulb", "#F2A900"], snooze: ["clock", "#3B8BEF"], treat: [pawIcon, "#E44976"], peek: [peekIcon, "#7662CE"], swipe: [swipeIcon, "#EE7A33"], bell: [bellIcon, "#E0A008"] };
function buyPowerup(id) {
  const name = t("pu_" + id), price = POWERUPS.find(q => q.id === id).price;
  askBuy({ name, price, pic: ["pu", id] }, () => { S.pu[id] = (S.pu[id] || 0) + 1; });
}

// Shop entries refer to the original items. Prices and ownership are read again on each
// purchase, so a gift or a piece bought in Decorate always counts towards a collection.
const COLLECTIONS = [
  { id: "first_nap", price: 75, ids: ["bow", "b_box", "y_yarn"] },
  { id: "rainy_afternoon", price: 210, ids: ["cap", "b_rain", "c_round"] },
  { id: "little_royalty", price: 420, ids: ["crown", "bowtie", "d_gold"] },
  ...ROOM_SETS,
];
const shopWear = q => q.kind === "hat" || q.kind === "neck";
const shopDecor = q => q.kind === "room" || q.kind === "style";
function shopOwned(q) {
  if (shopWear(q)) return S[q.kind + "s"].includes(q.id);
  if (q.kind === "style") return styleOwned(q.item);
  if (q.kind === "room") return roomOwns(q.id);
  if (q.kind === "set") return q.parts.every(shopOwned);
  return false;
}
const bedroomSet = q => q.kind === "set" && q.parts.every(p => p.kind === "room");
function shopUsing(q) {
  if (bedroomSet(q)) return q.parts.every(shopUsing);
  if (shopWear(q)) return S[q.kind] === q.id;
  if (q.kind === "room") return roomPut(q.item.spot) === q.id;
  if (q.kind === "style") return styleNow(styleRoom(q.item)) === q.item;
  return false;
}
const shopRetail = q => q.kind === "style" ? q.item.put.reduce((sum, id) => sum + roomItem(id).price, 0) : q.item.price;
const shopLocked = q => q.kind === "room" && q.item.level && !shopOwned(q);
function shopPrice(q) {
  if (shopLocked(q)) return Infinity; // exclude from affordable items and coin reminders
  if (q.kind === "style") return styleCost(q.item);
  if (q.kind === "set") {
    const credit = q.parts.reduce((sum, p) => sum + shopRetail(p) - shopPrice(p), 0);
    return Math.max(0, q.item.price - credit);
  }
  return shopOwned(q) ? 0 : q.item.price;
}
function shopList(filter, piecesOnly = false) {
  if (filter === "favorites") {
    const all = SHOP_FILTERS.slice(0, -1).flatMap(key => shopList(key, true));
    const byId = new Map(all.map(q => [q.id, q]));
    return S.favorites.map(id => byId.get(id)).filter(Boolean);
  }
  if (filter === "sets") {
    const all = ["hat", "neck", "bedroom"].flatMap(key => shopList(key, true));
    return COLLECTIONS.map(set => {
      const parts = set.ids.map(id => all.find(q => q.id === id)).filter(Boolean);
      const price = Math.min(set.price, parts.reduce((sum, p) => sum + shopRetail(p), 0));
      return { kind: "set", id: set.id, name: t(set.id), item: { price }, parts };
    }).filter(q => q.parts.length);
  }
  if (filter === "help") return POWERUPS.filter(p => puOpen(p.id)).map(item =>
    ({ kind: "pu", id: item.id, name: t("pu_" + item.id), item }));
  if (filter === "hat" || filter === "neck") {
    return (filter === "hat" ? HATS : NECKS).filter(it => !it.season || S[filter + "s"].includes(it.id))
      .map(item => ({ kind: filter, id: item.id, name: t(filter + "_" + item.id), item }));
  }
  const i = ROOMS.findIndex(r => r.id === filter), R = ROOMS[i];
  if (!R || !roomOpen(i)) return [];
  // Build the room order once. Keep ownership and prices live.
  if (!R.catalog) {
    const things = ROOM_ITEMS.filter(it => R.spots.includes(it.spot) && !R.pieces.includes(it.spot))
      .sort((a, b) => R.decor.indexOf(a.spot) - R.decor.indexOf(b.spot))
      .map(item => ({ kind: "room", id: item.id, name: t("ri_" + item.id), item }));
    const styles = R.styles.map(item => ({ kind: "style", id: item.id, name: t("st_" + item.id), item }));
    R.catalog = things.slice(0, 6).concat(styles, things.slice(6));
  }
  const catalog = R.catalog.filter(q => !q.item.secret || roomOwns(q.id));
  if (i === 0 && !piecesOnly) catalog.splice(6, 0, ...shopList("sets").filter(bedroomSet));
  return catalog;
}

// Try-ons live only in the dressing room. Tapping the action applies just the selected piece.
let shopTry = {}, shopVel = 0, shopDrag = null, shopBox = null, lastFilter = "hat";
function shopSelect(q) {
  S.shop.picks[S.shop.filter] = q.id;
  if (shopWear(q)) shopTry[q.kind] = q.id;
}
function shopFilter(filter) {
  if (S.firstPlay && ["hat", "neck", "sets"].includes(filter)) filter = "help";
  if (S.shop.filter !== "favorites") lastFilter = S.shop.filter;
  if (["hat", "neck", "sets"].includes(filter)) S.shop.outfits = filter;
  if (ROOMS.some(r => r.id === filter)) S.shop.room = filter;
  S.shop.filter = filter;
  shopVel = 0;
}
function shopFavorite(q) {
  if (S.favorites.includes(q.id)) S.favorites = S.favorites.filter(id => id !== q.id);
  else S.favorites.push(q.id);
  save();
}
function takeCollection(q) {
  for (const p of q.parts) {
    if (shopOwned(p)) continue;
    if (shopWear(p)) S[p.kind + "s"].push(p.id);
    else for (const id of p.kind === "style" ? p.item.put : [p.id]) if (!roomOwns(id)) S.room.own.push(id);
  }
}
// Purchase feedback follows the actual preview and counter, including after
// a resize. The previous look is for drawing only, never written back to S.
function startPurchase({ pic, price }) {
  if (screen === "game") return;
  const [kind, id] = pic;
  const item = kind === "room" ? roomItem(id) : kind === "style" ? styleById(id) : null;
  const q = kind === "set" ? shopList("sets").find(q => q.id === id) : { kind, id, item };
  const before = kind === "room" ? roomPut(item.spot) : S[kind];
  purchase = { at: time, q, price, before };
}
const inFlight = id => purchase && !S.calm && purchase.q.id === id && time - purchase.at < REWARD_LAND;
function wearTarget(x, y, size) {
  const { kind, id } = purchase.q;
  const dx = id === "bow" ? -0.24 : id === "flower" ? 0.24 : 0;
  purchase.target = [x + dx * size, y + size * (kind === "hat" ? -0.34 : 0.17)];
}
const purchaseScale = () => purchase && !S.calm ? 1 + 0.12 * catPulse(time - purchase.at - REWARD_LAND, 0.20) : 1;
function drawPurchase() {
  const { target, bank, q, price, at } = purchase;
  if (!target || S.calm) return;
  const age = time - at, [x, y] = target, beat = rewardBeat(age);
  // Keep the flight inside the preview lane, below the shop tabs.
  const [cx, cy] = purchase.origin || [W / 2, H / 2 - 41];
  if (bank && price) for (let i = 0; i < 3; i++) {
    const t = age - i * STAGGER, u = easeInOutSine(t / 0.47);
    if (u > 0 && u < 1) {
      if (purchase.origin) {
        // Cross below the heading and descend between the tab labels.
        const gutter = purchase.gutter;
        const px = lerp(bank[0], gutter, easeInOutSine(u / 0.45)) + (cx - gutter) * easeInOutSine((u - 0.85) / 0.15);
        const py = lerp(bank[1], topY + 46, easeInOutSine(u / 0.12)) + (cy - topY - 46) * easeInOutSine((u - 0.45) / 0.55);
        drawCoin(px, py, 7);
      } else drawCoin(lerp(bank[0], cx, u), lerp(bank[1], cy, u) - 18 * arcHeight(u), 8);
    }
  }
  if (!beat.landed) {
    ctx.save();
    ctx.globalAlpha *= clamp01(age / 0.10);
    const overHead = shopWear(q) && q.kind === "hat";
    ctx.translate(lerp(cx, x, beat.u) + (overHead ? 16 * beat.arc : 0),
      lerp(cy, y, beat.u) - (overHead ? 36 : 22) * beat.arc);
    ctx.rotate(-0.14 * beat.arc);
    shopArt(q, 0, 0, lerp(56, 40, beat.u) * beat.scale);
    glints(0, 0, 45, 32, age - 0.23);
    ctx.restore();
  } else glints(x, y, 46, 28, age - REWARD_LAND, 7, 7, 0.20);
}

function shopAction(id) {
  if (overlay || screen !== "shop") return;
  const q = shopList(S.shop.filter).find(it => it.id === id);
  if (!q || shopLocked(q)) return;
  if (shopUsing(q)) {
    if (shopWear(q)) { delete shopTry[q.kind]; pickWear(q.kind, id); }
    else if (q.kind === "room") placeThing(q.item.spot, "");
    else if (bedroomSet(q)) {
      for (const p of q.parts) delete S.room.put[p.item.spot];
      save();
    }
    return;
  }
  if (q.kind === "set") {
    if (shopOwned(q) && bedroomSet(q)) {
      for (const p of q.parts) S.room.put[p.item.spot] = p.id;
      save(); sfx.place();
    } else if (!shopOwned(q)) askBuy({ name: q.name, price: shopPrice(q), pic: ["set", id] }, () => takeCollection(q));
  } else if (q.kind === "pu") buyPowerup(id);
  else if (shopWear(q)) {
    tryOn = { slot: q.kind, id };
    pickWear(q.kind, id);
  } else if (q.kind === "room") {
    roomTry = { spot: q.item.spot, id };
    pickThing(q.item.spot, id);
  } else {
    roomTry = { style: id };
    pickStyle(q.item);
  }
}
function shopScroll(y) {
  const pos = Math.max(0, Math.min(shopBox.max, y));
  if (pos !== y) shopVel = 0;
  S.shop.scroll[S.shop.filter] = pos;
}
// Integrate exponential drag down to its exact stop threshold, even
// when that point lies halfway through the last frame.
function coastDistance(v, dt) {
  return Math.sign(v) * Math.max(0, Math.abs(v) - Math.max(8, Math.abs(v) * Math.exp(-4 * dt))) / 4;
}
function shopUpdate(dt) {
  if (S.calm) shopVel = 0;
  if (shopDrag || !shopVel || !shopBox || overlay) return;
  shopScroll((S.shop.scroll[S.shop.filter] || 0) + coastDistance(shopVel, dt));
  shopVel *= Math.exp(-dt * 4);
  if (Math.abs(shopVel) < 8) shopVel = 0;
}

function shopPowerIcon(id, x, y, k) {
  const p = POWERUPS.find(p => p.id === id), icon = PU_ICON[id] || p?.icon;
  if (Array.isArray(icon)) drawIcon(icon[0], x, y, k, icon[1]);
  else if (icon && ["bulb", "clock", "fish"].includes(icon)) drawIcon(icon, x, y, k, SOFT);
  else { ctx.fillStyle = "#EC6088"; paw(x, y, 18 * k); }
}
// Draw accessories at their own scale, so even a tiny flower fills its tile.
function shopArt(q, x, y, size) {
  const id = q.id;
  if (q.kind === "room") drawThingPreview(q.item.spot, id, x, y, size);
  else if (q.kind === "style") drawStyleSwatch(q.item, x, y, size);
  else if (q.kind === "pu") shopPowerIcon(id, x, y, size / 28);
  else if (q.kind === "set") {
    drawPresent(x, y + size * 0.42, size * 0.72, id === "little_royalty");
    shopArt(q.parts[0], x + size * 0.25, y + size * 0.15, size * 0.43);
  } else if (id === "sweater") {
    drawCat(x, y, size, S.hero, { wake: 1, still: true, noShadow: true, neck: id });
  } else if (q.kind === "hat") {
    const pin = id === "bow" || id === "flower", k = size * (pin ? 0.89 : id === "crown" ? 0.7 : 0.51);
    drawHat(id, x + k * (id === "bow" ? 0.69 : id === "flower" ? -0.69 : id === "cap" ? -0.17 : 0), y + k * (pin ? 0.87 : 1.12), k);
  } else {
    const k = size * (id === "bowtie" ? 0.96 : 0.55);
    for (const front of [false, true]) drawNeck(id, x, y - k, k, front);
  }
}
function shopStatus(q) {
  if (shopLocked(q)) return t("level", q.item.level);
  if (shopUsing(q)) return t(shopWear(q) ? "wearing" : "placed");
  if (shopOwned(q)) return t("owned");
  if (shopPrice(q) > S.coins) return t("shop_need", shopPrice(q) - S.coins);
  return "";
}
function shopButtonText(q) {
  if (shopLocked(q)) return t("keep_wait", q.item.level);
  if (shopUsing(q)) return q.kind === "style" ? shopStatus(q) : t(shopWear(q) ? "take_off" : "remove");
  if (q.kind === "set" && !bedroomSet(q) && shopOwned(q)) return shopStatus(q);
  if (shopOwned(q)) return t(shopWear(q) ? "shop_wear" : "shop_place");
  const price = shopPrice(q);
  if (!price) return t("shop_free");
  if (price > S.coins && q.kind !== "pu") return S.shop.goal === q.id ? "Unpin from Home" : "Save up for " + q.name;
  if (price > S.coins) return shopStatus(q);
  return (shopWear(q) ? t("buy_wear") : shopDecor(q) ? t("buy_place") : t("shop_buy", q.name)) + " · " + price;
}
function shopCard(q, x, y, w, h, selected) {
  const cx = x + w / 2;
  rr(x, y + 3, w, h, 17); fs(selected ? "#DE8D42" : "#A5BADF");
  rr(x, y, w, h, 17); fs(selected ? "#FFF1C6" : "#FFFDF9", selected ? "#E97F20" : null, 2.5);
  const price = shopPrice(q), short = !shopLocked(q) && price > S.coins;
  const tight = h < 103;
  shopArt(q, cx, y + (tight ? 16 : short ? 21 : 29), tight ? 25 : short ? 32 : 43);
  if (S.favorites.includes(q.id)) { ctx.fillStyle = "#D64069"; drawHeart(x + w - 14, y + 15, 19); }
  const lines = twoLines(q.name, w - 10), extra = h - 105;
  lines.forEach((line, i) => fitLabel(line, cx, y + (tight ? 43 : short ? 51 : 66) + extra / 3 + (i - (lines.length - 1) / 2) * (15 + 2 * S.textSize), 14, w - 8, INK, 800));
  const status = shopLocked(q) || shopOwned(q) ? shopStatus(q) : !price ? t("get") : "";
  if (status) fitLabel(status, cx, y + 92 + extra, 14, w - 8, shopLocked(q) ? "#914B10" : "#297454", 800);
  else {
    const py = y + extra + (short ? 74 : 92);
    drawCoin(cx - (price >= 1000 ? 21 : 16), py - 1, 8);
    label(String(price), cx + 10, py, 15, short ? SOFT : "#904415", 800);
    if (short) fitLabel(t("shop_short", price - S.coins), cx, y + 93 + extra, 14, w - 6, SOFT);
  }
  return q.name + ", " + (status || price + " coins");
}
// Her room, cropped around the chosen spot. Draw directly in room units, without moving her pet.
function shopRoomPreview(q, x, y, w, h) {
  const style = q.kind === "style", R = style ? styleRoom(q.item) : ROOMS[roomOfSpot(q.item.spot)];
  const [bx, by, bw, bh] = style ? [0, 0, RW, RH] : spotRect(q.item.spot);
  const k = style ? Math.min(w / RW, h / RH) : Math.min(w / (bw + 38), h / (bh + 38));
  const offset = (span, full, mid) => full * k < span ? (span - full * k) / 2 : Math.min(0, Math.max(span - full * k, span / 2 - mid * k));
  ctx.save(); rr(x, y, w, h, 18); ctx.clip();
  const ox = x + offset(w, RW, bx + bw / 2), oy = y + offset(h, RH, by + bh / 2);
  if (purchase?.q.id === q.id) purchase.target = [ox + k * (bx + bw / 2), oy + k * (by + bh / 2)];
  if (purchase?.q.id === q.id) scaleAt(...purchase.target, purchaseScale());
  ctx.translate(ox, oy); ctx.scale(k, k);
  clipRoom();
  roomTry = style ? { style: q.id } : { spot: q.item.spot, id: inFlight(q.id) ? purchase.before : q.id };
  try {
    R.base({});
    for (const sp of roomOrder(R)) {
      if (!roomShow(sp)) continue;
      const at = SPOT_AT[sp];
      ctx.save(); ctx.translate(at.x, at.y); THINGS[roomShow(sp)](); ctx.restore();
    }
  } finally { roomTry = null; ctx.restore(); }
}
function shopPreview(q, x, y, w, h) {
  const artW = Math.floor(w * (w < 315 ? .41 : .47)), cx = x + artW / 2, tx = x + artW + (w - artW) / 2;
  const textW = w - artW - 16, mid = y + h / 2, small = h < 135;
  rr(x, y, w, h, 22); fs("#FFF8EA");
  if (!q) return;
  const set = q.kind === "set", help = q.kind === "pu";
  if (purchase && q.id === purchase.q.id) {
    purchase.target = [cx, mid];
    purchase.origin = [x + artW - 14, mid + 12];
    purchase.gutter = x + w / 3;
  }
  ctx.save();
  if (!shopDecor(q) && purchase?.q.id === q.id) scaleAt(cx, mid, purchaseScale());
  if (bedroomSet(q)) {
    const step = Math.min((artW - 8) / 3, (h - 12) / 2);
    q.parts.forEach((part, i) => shopArt(part, cx + (i % 3 - 1) * step, mid + (i < 3 ? -.55 : .55) * step, step * .93));
  } else if (shopDecor(q)) shopRoomPreview(q, x + 4, y + 4, artW - 4, h - 8);
  else if (help) {
    oval(cx, mid, h * 0.33, h * 0.33); fs("#E6EEFF");
    shopArt(q, cx, mid, h * 0.44);
  } else {
    stageBackdrop(x + 3, y + 3, artW - 3, h - 6);
    const wear = set ? Object.fromEntries(q.parts.filter(shopWear).map(p => [p.kind, p.id])) :
      { hat: S.hat, neck: S.neck, ...shopTry, [q.kind]: q.id };
    const ps = Math.min(artW * 0.71, h * (set ? 0.61 : 0.72)), base = y + h - (set ? h * 0.18 : ps * 0.14);
    if (purchase?.q.id === q.id && shopWear(q)) {
      wearTarget(cx, base - ps * 0.49, ps);
      if (inFlight(q.id)) wear[q.kind] = purchase.before;
    }
    cushion(cx, base - ps * 0.23, ps * 0.91, ["#C9667F", "#F6A9C0", "#FFE1EA"]);
    CatRig.draw(ctx,CatRig.reset(),{x:cx,y:base-.12*ps,scale:ps/100,coat:S.hero,outfit:wear});
    if (set) q.parts.filter(shopDecor).forEach((p, i) => shopArt(p, cx + (i ? 1 : -1) * artW * 0.26, y + h * 0.81, h * 0.3));
  }
  ctx.restore();
  const fx = x + w - 24, fy = y + 24, liked = S.favorites.includes(q.id);
  ctx.fillStyle = liked ? "#E74771" : "#FFFDF9"; drawHeart(fx, fy + 1, 29);
  ctx.lineWidth = 2.2; ctx.strokeStyle = "#C83C65"; ctx.stroke();
  buttons.push({ x: fx - 24, y: fy - 24, w: 48, h: 48, label: "Favorite " + q.name, state: liked, onTap: () => shopFavorite(q) });
  rewardLabel(q.name, tx - 18, fy, textW - 36, INK, 18);
  const priceLine = shopPrice(q) > S.coins && textW < 150 ? t("shop_short", shopPrice(q) - S.coins) : shopStatus(q) || t("shop_cost", shopPrice(q));
  const pinned = S.shop.goal === q.id;
  if (!shopOwned(q) && shopPrice(q) <= S.coins && (pinned || bedroomSet(q))) {
    if (!small) fitLabel(bedroomSet(q) ? "Bedroom · 6 pieces" : priceLine, tx, mid - 9, 15, textW, SOFT, 800);
    pillButton(tx - textW / 2, y + h - 52, textW, 40, pinned ? "Unpin from Home" : "Pin to Home", () => pinGoal(q), false);
  } else if (bedroomSet(q)) {
    fitLabel("Bedroom · 6 pieces", tx, mid + (small ? 5 : -6), 15, textW, SOFT, 800);
    fitLabel(priceLine, tx, mid + 27, 14, textW, INK, 800);
  } else if (shopWear(q)) {
    if (!small) {
      fitLabel(catCaption(catName(S.hero),textW,800), tx, mid - 10, 18, textW, INK, 800);
      fitLabel(priceLine, tx, mid + 12, 14, textW, SOFT);
    }
    pillButton(tx - 55, y + h - 48, 110, 36, small ? catCaption(catName(S.hero),94,800) : t("mycat"), visitMyCat, false, { text: 0.42 });
  } else {
    const lines = set ? q.parts.map(p => p.name) :
      help ? wrapLines(WORDS.en["pu_" + q.id + "_d"] || "", textW, 15, 700) :
      [q.kind === "style" ? t("style") : t("rs_" + q.item.spot)];
    const status = help ? t("have", S.pu[q.id] || 0) : small && set ? "" : priceLine;
    const step = Math.min(21, (h - 43) / (lines.length + (status ? 1 : 0)));
    const first = mid + 17 - (lines.length - (status ? 0 : 1)) * step / 2;
    lines.forEach((name, i) => {
      const yy = first + i * step, owned = set && shopOwned(q.parts[i]);
      fitLabel(name, tx, yy, 15, textW - (owned ? 26 : 0), owned ? "#297454" : SOFT);
      if (owned) line([[tx + textW / 2 - 11, yy], [tx + textW / 2 - 7, yy + 4], [tx + textW / 2 - 1, yy - 4]], "#297454", 2);
    });
    if (status) fitLabel(status, tx, first + lines.length * step, 14, textW, INK, 800);
  }
}
function shopTabs(labels, active, x, y, w, choose, secondary) {
  const step = w / labels.length;
  if (secondary) { rr(x, y + 3, w, 38, 19); fs("rgba(255,255,255,0.65)"); }
  indicator(secondary ? "shopSub" : "shop", labels.findIndex(([id]) => id === active), i => {
    const left = x + i * step;
    if (secondary) { rr(left + 2, y + 5, step - 4, 34, 17); fs("#FFE7AA", "#EEAF51", 1.5); }
    else { rr(left + step * 0.21, y + 35, step * 0.58, 4, 2); fs("#CF5B16"); }
  });
  labels.forEach(([id, name, unlock], i) => {
    const left = x + i * step, on = id === active;
    fitLabel(t(name), left + step / 2, y + (unlock ? 14 : secondary ? 22 : 19), secondary ? 15 : 18, step - 9, on ? "#602906" : INK, on ? 900 : 700);
    if (unlock) fitLabel(t("shop_after", unlock), left + step / 2, y + 30, 14, step - 8, SOFT);
    buttons.push({ x: left, y, w: step, h: MIN_TAP, label: t(name) + (unlock ? ", " + t("shop_after", unlock) : ""), state: on, onTap: () => choose(id) });
  });
}
let shopSelection;
function drawShop() {
  const m = S.shop, f = m.filter, favorites = f === "favorites", ri = ROOMS.findIndex(r => r.id === f);
  const locked = ri >= 0 && !roomOpen(ri), help = f === "help";
  const bottom = H - safeArea().b, wide = shortWide();
  const w = Math.min(440, W - 28), x = (W - w) / 2;
  roundButton(wide ? 13 : x + 3, topY + 2, 42, "back", leaveShop);
  coinPill(wide ? W - 98 : x + w - 86, topY + 6);
  if (!wide) label(t("shop"), W / 2, topY + 23, 26, INK, 900);
  let y = topY + (wide ? 0 : 54);
  const tabs = [[m.room, "t_room"], ["help", "shop_help"]];
  if (!S.firstPlay) tabs.unshift([m.outfits, "outfits"]);
  shopTabs(tabs, f, wide ? 74 : x, y, wide ? W - 182 : w, shopFilter);
  y += MIN_TAP;
  if (!help && !favorites) {
    shopTabs(ri >= 0 ? ROOMS.map((r, i) => [r.id, "room_" + i, !roomOpen(i) && ROOM_OPEN_AT[i]]) :
      [["hat", "tab_hats"], ["neck", "neckwear"], ["sets", "collections"]], f, x, y, w, shopFilter, true);
    y += MIN_TAP;
  }
  const list = shopList(f).filter(q => !m.affordable || shopPrice(q) <= S.coins);
  const selected = list.find(q => q.id === m.picks[f]) || list[0];
  shopSelection = selected;
  const foot = bottom - (bottom < 520 ? 64 : 68), px = wide ? 12 : x, pw = wide ? W / 2 - 20 : w;
  const ph = Math.max(106, Math.min(foot - y - (wide ? 12 : S.textSize ? 182 : 170), bottom < 700 ? 170 : 184));
  shopPreview(selected, px, y + 4, pw, ph);
  if (!selected) {
    fitLabel(locked ? t("shop_open", ROOM_OPEN_AT[ri], t("room_" + ri)) :
      t(favorites && !S.favorites.length ? "no_faves" : "shop_empty"), px + pw / 2, y + ph / 2, 16, pw - 20, INK, 700);
  }
  const gridX = wide ? W / 2 + 8 : x, width = wide ? pw : w;
  y = wide ? y : y + ph + 6;
  const toggle = (left, name, on, action) => {
    const cx = left + width / 4;
    rr(cx - 61, y + 13, 18, 18, 5); fs(on ? "#37775D" : "#FFFFFF", on ? "#37775D" : SOFT, 1.8);
    if (on) line([[cx - 57, y + 22], [cx - 53, y + 26], [cx - 47, y + 18]], "#FFFFFF", 2.5);
    fitLabel(name, cx + 13, y + 22, 15, width / 2 - 35, INK);
    buttons.push({ x: left, y, w: width / 2, h: MIN_TAP, label: name, state: on, onTap: action });
  };
  toggle(gridX, t("affordable"), m.affordable, () => { m.affordable = !m.affordable; m.scroll = {}; shopVel = 0; });
  toggle(gridX + width / 2, t("favorites"), favorites, () => shopFilter(favorites ? lastFilter : "favorites"));
  y += MIN_TAP;
  const columns = width < 300 || S.textSize && width < 380 ? 2 : 3;
  const height = foot - y, cw = (width + 9) / columns - 9;
  const visible = Math.max(1, Math.floor(height / (S.textSize ? 122 : 110)));
  const step = Math.min(S.textSize ? 132 : 122, Math.floor(height / visible));
  shopBox = { x: gridX, y, w: width, h: height, step, visible, max: Math.max(0, (Math.ceil(list.length / columns) - visible) * step) };
  const saved = m.scroll[f] || 0;
  shopScroll(shopDrag || shopVel ? saved : Math.round(saved / step) * step);
  const scroll = m.scroll[f];
  ctx.save(); ctx.beginPath(); ctx.rect(gridX - 3, y, width + 6, height); ctx.clip();
  const first = Math.floor(scroll / step) * columns, end = Math.min(list.length, Math.ceil((scroll + height) / step) * columns);
  for (let i = first; i < end; i++) {
    const q = list[i], left = gridX + i % columns * (cw + 9), top = y + 2 + Math.floor(i / columns) * step - scroll;
    if (!shopDrag && !shopVel && top + step - 7 > foot) break;
    ctx.save();
    pressFeedback(left, top, cw, step - 11);
    const label = shopCard(q, left, top, cw, step - 11, q === selected);
    ctx.restore();
    const hit = Math.max(y, top), h = Math.min(foot, top + step - 7) - hit;
    if (h >= MIN_TAP) buttons.push({ x: left, y: hit, w: cw, h, label, state: q === selected, onTap: () => { shopSelect(q); sfx.peek(); } });
  }
  ctx.restore();
  if (shopBox.max > 0) {
    const thumb = Math.max(22, height * height / (height + shopBox.max));
    rr(gridX + width + 5, y + (height - thumb) * scroll / shopBox.max, 4, thumb, 2); fs("#8194BF");
  }
  const pin = selected && selected.kind !== "pu" && !shopLocked(selected) && shopPrice(selected) > S.coins;
  const action = pin ? () => pinGoal(selected) : selected ? () => shopAction(selected.id) : () => {
    if (locked) shopFilter("bedroom");
    else {
      m.affordable = false;
      if (favorites && !list.length) shopFilter(lastFilter);
    }
  };
  const disabled = selected && !pin && ((selected.kind === "style" && shopUsing(selected)) ||
    (selected.kind === "set" && !bedroomSet(selected) && shopOwned(selected)) || shopPrice(selected) > S.coins);
  const caption = selected ? shopButtonText(selected) : t(locked ? "room_0" : "all_items");
  if (disabled) {
    rr(x, foot + 5, w, 52, 26); fs("#FFF8EC");
    fitLabel(caption, W / 2, foot + 31, 18, w - 20, INK, 800);
  } else pillButton(x, foot + 5, w, 52, caption, action, !!selected, { label: selected && !pin ? caption + ", " + selected.name : caption });
}

/* ==================================================================
   CHAPTERS: one row per chapter, scrolled by dragging. Tapping a row
   opens that chapter's page on the home screen.
=================================================================== */
let chapVisited = false, chapScroll = 0, chapVel = 0, chapDrag = null;
const CHAP_ROW = 68;
function chapterStars(n) {
  let got = 0;
  const end = Math.min(LEVELS.length, (n + 1) * CHAPTER_SIZE);
  for (let i = n * CHAPTER_SIZE; i < end; i++) got += S.stars[i] || 0;
  return [got, (end - n * CHAPTER_SIZE) * 3];
}
let chapBox;
function chapListBox() {
  const top = topY + 62, end = H - safeArea().b, tight = end - top < CHAP_ROW + 76;
  const bottom = end - (tight ? 8 : 76);
  return { top, bottom, tight, h: bottom - top };
}
const chapCount = () => Math.max(1, Math.ceil(LEVELS.length / CHAPTER_SIZE));
const chapMax = () => Math.max(0, chapCount() * CHAP_ROW - chapListBox().h + 8);
function openChapters() {
  go("chapters");
  const box = chapListBox(), here = page < 0 ? chapterAnchor() : page;
  if (!chapVisited) chapScroll = Math.max(0, Math.min(chapMax(), here * CHAP_ROW - box.h / 2 + CHAP_ROW / 2));
  chapVel = 0; chapDrag = null; chapVisited = true;
}
function chaptersUpdate(dt) {
  if (S.calm) chapVel = 0;
  if (chapDrag || !chapVel) return;
  chapScroll += coastDistance(chapVel, dt);
  chapVel *= Math.exp(-dt * 4);
  if (Math.abs(chapVel) < 8) chapVel = 0;
  if (chapScroll < 0 || chapScroll > chapMax()) { chapScroll = Math.max(0, Math.min(chapMax(), chapScroll)); chapVel = 0; }
}
function chapterSwatch(n, x, y, s) {
  const lk = lookFor(n);
  ctx.save(); ctx.translate(x, y);
  rr(0, 0, s, s, 12); fs(roomShade(0, s, lk.bg[0], lk.bg[1]));
  ctx.restore();
  rr(x + s * 0.18, y + s * 0.42, s * 0.64, s * 0.42, 7); ctx.fillStyle = lk.tray; ctx.fill();
  rr(x + s * 0.26, y + s * 0.5, s * 0.2, s * 0.26, 4); ctx.fillStyle = lk.tiles[0]; ctx.fill();
  rr(x + s * 0.54, y + s * 0.5, s * 0.2, s * 0.26, 4); ctx.fillStyle = lk.wall; ctx.fill();
  ctx.save(); ctx.translate(x + s * 0.5, y + s * 0.22); ctx.fillStyle = ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineCap = "round"; ctx.lineJoin = "round"; drawMotif(lk.motif, s * (lk.motif === "zzz" ? 0.15 : 0.13)); ctx.restore();
  rr(x, y, s, s, 12); ctx.strokeStyle = "rgba(20, 28, 90, 0.18)"; ctx.lineWidth = 1.5; ctx.stroke();
}
// Left-aligned text that shrinks to fit "maxW".
function leftLabel(text, x, y, size, maxW, color) {
  label(text, x, y, size, color, 800, "left", maxW);
}
function drawChapters() {
  const s = safeArea(), box = chapListBox(), next = nextUnsolved(), here = chapterAnchor(next);
  roundButton(16, topY + 6, 44, "back", () => go("levels"));
  chapBox = box;
  const where = () => { page = here; go("levels"); };
  if (box.tight) {
    pillButton(W - 138, topY + 4, 126, 44, t("where"), where, true);
    fitLabel(t("chapters"), (W - 74) / 2, topY + 28, 22, W - 210, INK, 900);
  } else {
    starPill(W - 16 - 86, topY + 11);
    fitLabel(t("chapters"), W / 2, topY + 28, 26, W - 2 * 108, INK, 900);
  }
  chapScroll = Math.max(0, Math.min(chapMax(), chapScroll));
  const rw = Math.max(200, Math.min(380, W - 24)), rx = (W - rw) / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, box.top, W, box.h); ctx.clip();
  const first = Math.max(0, Math.floor(chapScroll / CHAP_ROW)), last = Math.min(chapCount() - 1, Math.ceil((chapScroll + box.h) / CHAP_ROW));
  for (let n = first; n <= last; n++) {
    const y = box.top + 4 + n * CHAP_ROW - chapScroll, h = CHAP_ROW - 10, mine = n === here;
    ctx.save();
    const down = pressFeedback(rx, y, rw, h);
    if (!down) { rr(rx, y + 4, rw, h, 18); ctx.fillStyle = mine ? "#D4620A" : "#8FB4E3"; ctx.fill(); }
    rr(rx, y + down, rw, h, 18); ctx.fillStyle = mine ? "#FFF0B3" : "#FFFFFF"; ctx.fill();
    if (mine) { ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 3; ctx.stroke(); }
    chapterSwatch(n, rx + 8, y + 7 + down, h - 14);
    const [got, max] = chapterStars(n), tx = rx + h + 6, starsW = 84;
    const room = rw - h - starsW - 14;
    const season = n >= 60 && n < 72 ? " · " + (n < 66 ? "Bunk Beds" : "Sweet Dreams") : "";
    leftLabel(t("chapter_n", n + 1) + (mine ? (room < 180 ? " · Here" : ".  " + t("you_here")) : room < 200 ? "" : season), tx, y + 18 + down, 12, room, mine ? "#9C3A00" : SOFT);
    leftLabel(chapterTitle(n), tx, y + 38 + down, 16, room, INK);
    const top = Math.max(y, box.top), bottom = Math.min(y + h + 4, box.bottom);
    if (bottom - top >= MIN_TAP) buttons.push({ x: rx, y: top, w: rw - (chestReady(n) ? starsW : 0), h: bottom - top, label: t("chapter_n", n + 1) + ", " + chapterTitle(n) + ", " + t("stars_of", got, max), onTap: () => { page = n; go("levels"); } });
    if (chestReady(n)) {                                    // 3 stars on all 25: a treasure chest waits here
      const cx = rx + rw - starsW / 2, cy = y + h / 2 + down;
      drawChest(cx, cy + 4, 34, false);
      label(t("open_chest"), cx, cy + 22, 14, "#9C3A00", 800);
      if (bottom - top >= MIN_TAP) buttons.push({ x: rx + rw - starsW, y: top, w: starsW, h: bottom - top, label: "Open chest for chapter " + (n + 1), onTap: () => openChest(n) });
    } else {
      const cx = rx + rw - starsW / 2;
      fitLabel("Stars", cx, y + h / 2 - 10 + down, 14, starsW - 8, SOFT);
      fitLabel(got + " of " + max, cx, y + h / 2 + 10 + down, 15, starsW - 8, INK, 800);
    }
    ctx.restore();
  }
  ctx.restore();
  // a soft edge where the list scrolls under the title and the button
  for (const [y0, dir] of [[box.top, 1], [box.bottom, -1]]) {
    ctx.save(); ctx.translate(0, y0); ctx.scale(1, dir);
    ctx.fillStyle = roomShade(0, 14, "rgba(20, 28, 90, 0.12)", "rgba(20, 28, 90, 0)");
    ctx.fillRect(0, 0, W, 14); ctx.restore();
  }
  const pw = Math.min(260, W - 72);
  if (!box.tight) pillButton(W / 2 - pw / 2, H - s.b - 64, pw, 48, t("where"), where, true);
}

/* ==================================================================
   GAME
=================================================================== */
// Ring the obstacle itself. For a push off the board, mark just that edge.
function markTile(tile, alpha = 1) {
  if (!tile || alpha <= 0) return;
  const { r, c } = tile, x = gx + c * cell, y = gy + r * cell;
  ctx.save(); ctx.globalAlpha *= alpha;
  const edge = r < 0 || c < 0 || r >= rows || c >= cols;
  const dx = c < 0 ? cell - 3 : c >= cols ? -3 : 2;
  const dy = r < 0 ? cell - 3 : r >= rows ? -3 : 2;
  rr(x + dx, y + dy, c < 0 || c >= cols ? 6 : cell - 4, r < 0 || r >= rows ? 6 : cell - 4, edge ? 3 : cell * .2);
  fs("rgba(255,230,149,.18)", "#983F39", 5);
  ctx.strokeStyle = "#FFF2AF"; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.restore();
}
function drawGuide() {
  if (drag || aim || overlay || thinking || assist || leaving.length || guideIdx >= guideRuns.length) return;
  const g = guideRuns[guideIdx], bed = beds.find(b => b.id === g.bed);
  if (!bed || bed.r !== g.start[0] || bed.c !== g.start[1] || g.path.length !== 1 || !canStep(bed, ...g.path[0])) return;      // the player went their own way
  const [bcx, bcy] = bedCenter(bed, gx + bed.c * cell, gy + bed.r * cell);
  const pts = [[bcx, bcy]];
  for (const [dr, dc] of g.path) { const q = pts[pts.length - 1]; pts.push([q[0] + dc * cell, q[1] + dr * cell]); }
  const ph = S.calm ? 0.78 : ((time - guideAt) % 2.4) / 2.4;
  const travel = catSine((ph - 0.18) / 0.6), along = travel * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(along)), f = along - i;
  const x = lerp(pts[i][0], pts[i + 1][0], f), y = lerp(pts[i][1], pts[i + 1][1], f);
  const a = ph < 0.1 ? ph / 0.1 : ph > 0.88 ? (1 - ph) / 0.12 : 1;
  ctx.save(); ctx.globalAlpha = a * 0.95 * (1 - guideSolo / 4);
  ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.setLineDash([2, 10]);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k <= i; k++) ctx.lineTo(pts[k][0], pts[k][1]);
  ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
  if (ph > 0.1 && ph < 0.86) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3;
    oval(x, y, 20, 20); ctx.stroke();
  }
  ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.translate(x + 6, y + 8); ctx.rotate(-0.35);
  rr(-8, -14, 16, 34, 8); ctx.fill(); ctx.stroke();
  rr(-14, 8, 30, 24, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-6.5, 6, 13, 8);
  ctx.restore();
}

// While a Helping Paw or a Hint is being aimed, this bar says what to tap. It takes the
// place of the undo / timer / restart row, so nothing there can be hit by mistake.
function drawAimBar() {
  const { mid: center, w: width, y: top, compact } = controls;
  const w = width - (compact ? 108 : 32), x = center - w / 2, y = top + (compact ? 0 : 62), h = 44;
  rr(x, y + 4, w, h, 22); ctx.fillStyle = "rgba(10, 16, 60, 0.25)"; ctx.fill();
  rr(x, y, w, h, 22); ctx.fillStyle = INK; ctx.fill();
  ctx.fillStyle = "#FFFFFF"; oval(x + 24, y + 22, 15, 15); ctx.fill();
  drawIcon(PU_ICON[aim][0], x + 24, y + 22, 0.62, PU_ICON[aim][1]);
  const mid = x + 44 + (w - 58) / 2;
  const brief = w < 270;
  const action = aim === "swipe" ? "Tap a block to clear it" : aim === "hint" ? "Tap a bed for steps" : "Tap a bed to slide it";
  fitLabel(brief ? action : t("aim_" + aim), mid, y + 13, 15, w - 58, "#FFFFFF", 800);
  fitLabel(brief ? "Tap away to cancel" : t("aim_cancel"), mid, y + 33, 12, w - 62, "rgba(255, 255, 255, 0.82)", 700);
}

// Keep the next star target visible until only one star is left.
function stepCount() {
  const goal = starMarks(L.best)[3 - starsNow()];
  const count = counted(slides, "step");
  return goal ? count + " · " + goal + " for" : count;
}
function starTarget(mid, y, w, h) {
  if (!overlay && !assist) buttons.push({ ...tapBox(mid - w / 2, y, w, h),
    id: "meter", label: "Stars and treasure, " + counted(starsNow(), "star") + ", " + (attemptTimer ? clock(timeLeft) : counted(slides, "step")),
    onTap: () => { paused = true; overlay = { kind: "stars", t: 0, delay: 0 }; } });
}
function drawClockPill(py, W) {
  const now = starsNow();
  const width = attemptTimer ? Math.max(120, Math.min(208, W - 138)) : Math.min(234, W - 132);
  starTarget(controls.mid, py, width, 38);
  if (!attemptTimer) {
    const cy = py + 19;
    pill((W - width) / 2, py, width, 38);
    let text = stepCount();
    const spacing = width < 184 ? 14 : width < 200 ? 17 : 20, room = width - now * spacing - 20;
    ctx.font = `800 ${readingSize(15)}px ${FONT}`;
    if (now > 1 && ctx.measureText(text).width > room) text = slides + "/" + starMarks(L.best)[3 - now];
    const left = (W - Math.min(room, ctx.measureText(text).width) - now * spacing - 6) / 2;
    label(text, left, cy + 1, 15, INK, 800, "left", room);
    for (let i = 0; i < now; i++) drawStar(W - left - (i + .5) * spacing, cy, spacing * .42, true);
    return;
  }
  if (now < meterStars) meterJump = time;
  meterStars = now;
  const low = timeLeft <= 10 && timerOn;
  const ph = 38, pw = width, px = W / 2 - pw / 2;
  rr(px, py + 3, pw, ph, ph / 2); ctx.fillStyle = low ? "#C28430" : now === 3 ? "#8FB4E3" : now === 2 ? "#D9A441" : "#D9788A"; ctx.fill();
  rr(px, py, pw, ph, ph / 2); ctx.fillStyle = low ? "#FFD17A" : now === 3 ? "#FFFFFF" : now === 2 ? "#FFEDB8" : "#FFD9DE"; ctx.fill();
  const spacing = pw < 160 ? 15 : 22, sx = px + pw - spacing * 2;
  const tc = low ? "#734100" : INK, cx = px + 18, cy = py + ph / 2;
  ctx.strokeStyle = tc; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  oval(cx, cy, 8.5, 8.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy - 4.5); ctx.lineTo(cx, cy); ctx.lineTo(cx + 3.5, cy + 2); ctx.stroke();
  label(clock(timeLeft), px + 32, cy + 1, 18, tc, 800, "left", sx - spacing - px - 44);
  const jump = S.calm ? 0 : Math.max(0, 1 - (time - meterJump) / 0.5);
  ctx.save();
  if (jump > 0) { const k = 1 + Math.sin(jump * Math.PI) * 0.12; ctx.translate(sx, py + ph / 2); ctx.scale(k, k); ctx.translate(-sx, -py - ph / 2); }
  for (let k = 0; k < 3; k++) drawStar(sx + (k - 1) * spacing, cy, spacing * .4, k < now);
  ctx.restore();
}

function drawStarCard() {
  buttons = [];
  const w = Math.min(332, W - 32), x = (W - w) / 2, cx = W / 2, h = 352, y = Math.max(topY, (H - h) / 2);
  scrollCard(x, y, w, h, 70);
  label("Stars and treasure", cx, y + 34, 22, INK, 900);
  const goals = attemptTimer ? [L.time / 2, L.time / 5] : starMarks(L.best);
  const descriptions = [];
  goals.forEach((goal, i) => {
    const cy = y + 79 + i * 37;
    for (let j = 0; j < 3; j++) drawStar(x + 32 + j * 22, cy, 10, j < 3 - i);
    const text = attemptTimer ? "At least " + goal + " sec left" : counted(goal, "step") + " or fewer";
    const rule = !i && snoozed ? "2 stars at most after Snooze" : text;
    descriptions.push(counted(3 - i, "star") + ", " + rule);
    label(rule, x + 103, cy, 16, INK, 800, "left", w - 115);
  });
  rr(x + 16, y + 146, w - 32, 48, 16); fs("#FFF1D3");
  pawIcon(x + 40, y + 170, .88, "#B34A05");
  label("Perfect", x + 66, y + 161, 15, INK, 900, "left");
  label("3 stars with no helpers", x + 66, y + 180, 14, INK, 700, "left", w - 90);
  const n = pageOf(levelIndex), [got, max] = chapterStars(n);
  overlay.detail = descriptions.join(". ") + ". Perfect needs 3 stars with no helpers. Chapter " + (n + 1) +
    " treasure needs 3 stars on every level. " + (S.chests.includes(n) ? "Chest opened" : t("stars_of", got, max));
  drawChest(x + 44, y + 254, 40, S.chests.includes(n));
  label("Chapter " + (n + 1) + " treasure", x + 78, y + 219, 16, INK, 900, "left", w - 94);
  label("3 stars on every level", x + 78, y + 241, 14, SOFT, 700, "left", w - 94);
  label(S.chests.includes(n) ? "Chest opened" : chestReady(n) ? "Ready to open" : t("stars_of", got, max),
    x + 78, y + 262, 14, INK, 800, "left", w - 94);
  pillButton(x + 22, y + h - 65 - cardFoot(), w - 44, 48, t("resume"), resumePlay, true);
}

// One cat on the floor: asleep, under a blanket, or behind a gate.
function drawFloorCat(r, c, cat, sc, wake) {
  const cx = gx + (c + 0.5) * cell, cy = gy + (r + 0.5) * cell, key = skin(cat.color);
  if (cat.hidden && !peeking()) { ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); drawBlanket(0, 0, cell * 0.95, cat.seed); ctx.restore(); }
  else {
    const match = drag && drag.bed.color === cat.color && !gateShut(cat);
    if (match) {
      ctx.fillStyle = CATS[key].bed; ctx.globalAlpha = S.calm ? 0.28 : 0.28 + Math.sin(time * 7) * 0.1;
      rr(cx - cell / 2 + 3, cy - cell / 2 + 3, cell - 6, cell - 6, cell * 0.16); ctx.fill(); ctx.globalAlpha = 1;
    }
    const peek = !S.calm && cat.peek < 1 ? 0.6 + 0.4 * easeOutBack(cat.peek) : 1;
    // Round out the overshoot against the floor. At rest the scale is
    // exactly one, so the cached sleeping head remains pixel-aligned.
    const press = Math.max(0, sc - 1);
    const stir = S.calm ? 0 : 4 * wake * (1 - wake);
    // A nudge rocks her. When her own bed is picked up, she hears it: one ear, then the other.
    const jolt = S.calm ? 9 : time - (cat.joltT ?? -9), rock = catPulse(jolt, 0.2) - 0.5 * catPulse(jolt - 0.16, 0.2);
    const mine = !S.calm && match ? (time - (drag.bed.popT ?? time) - cat.seed * 0.37 % 0.22) % 2.3 : 9;
    const hear = catPulse(mine, 0.16) + 0.8 * catPulse(mine - 0.2, 0.18), hop = 0.05 * catPulse(mine - 0.02, 0.3);
    drawCat(cx + rock * (cat.joltX || 0) * cell * 0.055, cy + rock * (cat.joltY || 0) * cell * 0.055 + cell * (0.35 * press + 0.3 * (0.05 * Math.max(0, rock) - hop)), cell * 0.95, key, {
      seed: cat.seed, still: true, scale: sc * peek, hat: hatFor(key), neck: neckFor(key),
      nap: true, wake, wag: 0, breath: 1, breathe: S.calm ? 1 : undefined, sy: 1 - press - 0.05 * Math.max(0, rock) + hop, sx: 1 + 0.33 * press + 0.04 * Math.max(0, rock) - hop * 0.5,
      tilt: 0.085 * stir + 0.07 * rock * (cat.joltX || 0), earL: 0.58 * stir + 0.5 * rock + 0.7 * hear, earR: 0.28 * stir + 0.3 * rock + 0.45 * catPulse(mine - 0.2, 0.2),
    });
    if (!S.shapes && (levelIndex < 2 || key === "f")) {
      const sx = cx + cell * 0.3, sy = cy + cell * 0.3, sr = cell * 0.15;
      ctx.fillStyle = CATS[key].dark; oval(sx, sy, sr + 1.5, sr + 1.5); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; oval(sx, sy, sr, sr); ctx.fill();
      ctx.fillStyle = key === "w" ? INK : CATS[key].bed;
      paw(sx, sy, sr * .87);
    }
  }
  if (gateShut(cat)) drawGate(cx, cy, cell * sc, skin(cat.gate));
  if (S.shapes && (!cat.hidden || peeking())) {
    const d = Math.min(cell * .29, cell / 2 - 10);
    colorBadge(key, cx + d, cy + d, cell);
  }
}

// The board, weather and transient UI share this frame's allowance.
// Keep room for foreground rewards when drawing the scene underneath.
const FX_LIMIT = 24, FX_COLORS = ["#FFBE54", "#FFF3CE", "#FF98AC"];
const fxSprites = new Map();
let particlesDrawn = 0;
function particle(type, x, y, size, progress, tint = 0, angle = 0, background = false) {
  if (S.calm || overlay?.skipped || progress < 0 || progress >= 1 || size <= 0 || ctx.globalAlpha <= 0) return;
  if (particlesDrawn >= (background && (overlay || purchase || discovery) ? 6 : FX_LIMIT)) return;
  particlesDrawn++;
  const key = type + tint;
  let stamp = fxSprites.get(key);
  if (!stamp) {
    stamp = document.createElement("canvas");
    stamp.width = stamp.height = 48;
    const g = stamp.getContext("2d");
    g.translate(24, 24);
    g.fillStyle = FX_COLORS[tint];
    if (type === "heart") {
      g.moveTo(0, 19);
      g.bezierCurveTo(-43, -9, -14, -29, 0, -12);
      g.bezierCurveTo(14, -29, 43, -9, 0, 19); g.fill();
    } else if (type === "puff") {
      for (const [a, b, r] of [[-10, 3, 11], [9, 4, 12], [0, -5, 13]]) {
        g.beginPath(); g.arc(a, b, r, 0, Math.PI * 2); g.fill();
      }
    } else if (type === "paw") {
      g.beginPath(); g.ellipse(0, 8, 13, 11, 0, 0, 2 * Math.PI); g.fill();
      for (const dx of PAW_TOES) {
        g.beginPath(); g.arc(34 * dx, Math.abs(dx) < .2 ? -14 : -7, 4.5, 0, 2 * Math.PI); g.fill();
      }
    } else if (type === "dot") {
      g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
    } else if (type === "paper" || type === "splinter") g.fillRect(-10, -20, 20, 40);
    else twinkle(0, 0, 18, g);
    fxSprites.set(key, stamp);
  }
  const d = size * (1 - 0.75 * progress);
  ctx.save();
  ctx.globalAlpha *= (1 - progress) ** 2;
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.drawImage(stamp, -d / 2, -d / 2, d, d);
  ctx.restore();
}
function glints(x, y, rx, ry, age, count = 6, size = 6, duration = 0.4) {
  if (S.calm || age < 0 || age >= duration) return;
  for (let i = 0; i < count; i++) {
    const a = i * 2 * Math.PI / count - 0.5;
    const u = (age / duration - (i % 3) * 0.08) / 0.84;
    const d = 0.84 + 0.34 * easeInOutSine(u);
    particle("glint", x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, size * 2.5, u, i % 3);
  }
}
function scaleAt(x, y, k) {
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
}
function bedShine(b) {
  const p = catPulse(b.leaveT - 0.08, 0.55);
  if (S.calm || !p) return;
  const ox = gx + b.x * cell, oy = gy + b.y * cell;
  const [x, y] = bedCenter(b, ox, oy);
  ctx.save();
  ctx.globalAlpha = p;
  bedPath(ox, oy, b.cells, -cell * 0.10, cell * 0.32); fs("rgba(255,222,123,0.34)");
  bedPath(ox, oy, b.cells, -cell * 0.035, cell * 0.29); fs("#FFF7BE");
  glints(x, y, x - ox + 9, y - oy + 9, (b.leaveT - 0.08), 10, cell * 0.13);
  ctx.restore();
}

const easeOutCubic = u => 1 - easeInCubic(1 - u);
// Full footprint at peak stretch. Check both ends of a slide, including
// the lifted bed and every cat still in flight. Never borrow a bed cell.
function comboLane(p, inset = safeArea().b) {
  const bed = p.bed, left = gx + bed.c * cell, top = gy + bed.r * cell;
  const [cx, cy] = bedCenter(bed, left, top);
  const minY = controls?.side ? topY : controls?.compact && gy < topY + 110 ? topY + 52 : topY + 112;
  const maxY = controls?.side ? H - inset : H - inset - 100 - (hintWordsShown() ? lessonHeight() : 0);
  const lane = toastMsg && !noticesPaused() && messageLane();
  const clear = (x, y, w, h) => {
    if (x - w < 3 || x + w > (controls?.side ? W - controls.w : W) - 3 || y - h < minY || y + h > maxY) return false;
    if (lane && !controls.side && y + h > lane.y && y - h < lane.y + lane.h) return false;
    const hits = (px, py, r) => Math.abs(px - x) < w + r && Math.abs(py - y) < h + r;
    const tile = (r, c, pad = 0) => hits(gx + (c + .5) * cell, gy + (r + .5) * cell, cell * .5 + pad);
    const occupied = b => {
      const lift = !S.calm && !b.need ? .3 * catSine((b.leaveT - .65) / .3) : 0;
      return b.cells.some(([r, c]) => tile(b.r + r, b.c + c) ||
        tile(b.y + b.ny + r - lift, b.x + b.nx + c, b === drag?.bed ? 6 : 1));
    };
    return !beds.some(occupied) && !leaving.some(occupied) &&
      !floorCats.some((row, r) => row.some((cat, c) => cat && tile(r, c))) &&
      !balls.some(b => tile(b.y, b.x) || tile(b.r, b.c)) &&
      !flying.some(f => hits(f.x, f.y, cell * .46));
  };
  const last = p.lane;
  if (last && last.cell === cell && last.calm === S.calm && clear(last.x, last.y, last.half, last.head)) {
    last.clear = clear;
    return last;
  }

  // Prefer the nearby gap, then a wider strip elsewhere on the board.
  // On boxed-in boards try a slim label before dropping the word.
  const tier = p.nap ? Math.min(3, p.count - 1) : p.count >= 10 ? 3 : p.count >= 7 ? 2 : p.count >= 5 ? 1 : 0;
  const wordW = p.nap ? 108 : p.word ? [51, 80, 91, 115][tier] : 0;
  let fallback = null;
  for (let mode = 0; mode <= (wordW ? 3 : 2); mode++) {
    const mini = mode === 2 && wordW && tier === 0;
    const size = mini ? 15 : mode >= 2 ? 17 : (mode ? 18 : 22) + tier * 2;
    const bh = mode >= 2 ? 22 : size + (mode ? 8 : 13);
    const badge = mini ? 26 : Math.round(size * (p.count >= 10 ? 2.27 : 1.85)) + (mode ? 2 : 8);
    const bw = mini ? 62 : badge + wordW * [1, .88, .8, 0][mode];
    const half = Math.ceil(bw * (S.calm ? .5 : mode ? .52 : .55) + 3);
    const head = Math.ceil(bh * (S.calm ? .5 : mode ? .55 : .60) + 4);
    let best = null, distance = Infinity;
    function trySpot(x, y) {
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d >= distance || !clear(x, y, half, head)) return;
      best = { clear, x, y, half, head, cell, tier, size, bw, bh, badge, mode, calm: S.calm,
        side: y < top ? "above" : y > 2 * cy - top ? "below" : x < cx ? "left" : "right", rise: 0 };
      distance = d;
    }
    const above = top - head - 4;
    trySpot(cx, above);
    if (!best) {
      for (let r = 0; r <= rows; r++) {
        const y = gy + r * cell;
        for (const yy of [y + cell / 2, y - head - 2, y + head + 2]) {
          if (yy < minY + head || yy > maxY - head || (yy - cy) ** 2 >= distance) continue;
          trySpot(cx, yy);
          for (let c = 0; c <= cols; c++) {
            if (mini) trySpot(gx + c * cell, yy);
            trySpot(gx + c * cell + half + 2, yy);
            trySpot(gx + c * cell - half - 2, yy);
          }
          trySpot(W / 2, yy);
        }
      }
    }
    if (best) {
      // Prefer the word to a bare number when it fits on a phone.
      if (mode === 3 && fallback && cell >= 36) break;
      if (Math.abs(best.x - cx) <= cell * 1.5 && Math.abs(best.y - cy) <= cell * 2)
        return p.lane = best;
      if (!fallback) fallback = best;
    }
  }
  return p.lane = fallback;
}

const COMBO_COLORS = [
  ["#FFD5E6", "#E35D8B", "#9B2455"], ["#FFD3B0", "#EE824F", "#963914"],
  ["#FFE3A0", "#EB9329", "#863905"], ["#FFDC63", "#DF861C", "#7D320D"],
];
function comboShine(x, y, w, h, age) {
  if (S.calm || age <= 0 || age >= .34) return;
  ctx.save();
  rr(x - w / 2, y - h / 2, w, h, h / 2); ctx.clip();
  ctx.translate(x + (age / .34 - .5) * (w + h), y);
  ctx.rotate(.38);
  ctx.fillStyle = "rgba(255,255,255,.46)";
  ctx.fillRect(-6, -h, 10, h * 2); ctx.fillRect(7, -h, 3, h * 2);
  ctx.restore();
}
function drawPopups(inset) {
  if (overlay && !overlay.delay) return;
  for (const p of popups) {
    const lane = comboLane(p, inset);
    if (!lane) continue;
    const { x, y, size, bw, bh, badge, tier, mode } = lane;
    const [cream, edge, ink] = COMBO_COLORS[tier];
    const age = p.t, shine = p.finale ? (cascadeLength(p.count) - 1) * BELL_GAP : .27;
    const n = S.calm || p.finale ? p.count : Math.min(p.count, p.from + Math.floor(age / TUCK_GAP));
    const kick = p.finale ? .42 * catPulse(age % BELL_GAP, BELL_GAP) * (age < shine ? 1 : 0)
      : catPulse(age - .06, .23) - .35 * catPulse(age - .29, .14);
    const squash = catPulse(age, .10);
    ctx.save();
    ctx.globalAlpha *= easeInOutSine(age / (S.calm ? .15 : .055)) * easeInOutSine((p.life - age) / .22);
    ctx.translate(x, y);
    if (!S.calm) {
      const k = mode ? .38 : 1, start = 1 - .28 * (1 - easeOutCubic(clamp01(age / .13)));
      ctx.scale(start + k * (.09 * kick + .08 * squash), start + k * (.19 * kick - .18 * squash));
    }
    const l = -bw / 2, t = -bh / 2, r = bh / 2;
    rr(l, t + 2, bw, bh, r); fs(edge, "#FFFFFF", 3);
    rr(l, t, bw, bh, r); fs(cream, edge, 2);
    rr(l + 3, t + 3, badge - 6, bh - 6, r - 3); fs("#FFFCF2");
    comboShine(0, 0, bw - 2, bh - 2, age - shine + (p.finale ? .09 : 0));
    fitLabel("x" + n, l + badge / 2, 1, size, badge - 9, ink, 900);
    if (p.word && mode !== 3) fitLabel(p.word, badge / 2 - 2, 1, mode ? 14 : 16, bw - badge - 6, ink, 900);
    ctx.restore();
    if (!S.calm) {
      const u = (age - (p.finale ? shine : .08)) / .45;
      if (u < 0 || u >= 1) continue;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - .34;
        const px = x + Math.cos(a) * (bw * .55 + 13 + 13 * u);
        const py = y + Math.sin(a) * (bh * .6 + 13 + 13 * u);
        if (lane.clear(px, py, 11, 11)) {
          const print = i === 2 || i === 5;
          particle(print ? "paw" : "glint", px, py, 21, u, print ? 2 : i % 3, print ? -.36 : 0);
        }
      }
    }
  }
}

// A quick perk for the star chimes, a slower, curious tilt when time runs out.
function drawResultCat(x, y, key, i, win, elapsed, stars = 0) {
  // One clean jump on the last earned star. Closely spaced chimes
  // must not stack parabolas or start another jump before touchdown.
  const age = win && stars && !S.calm ? elapsed - STAR_AT[stars - 1] - 0.04 : -1;
  const beat = catArc(age, 0.28), hop = beat * (6 + stars), lean = beat * (stars === 2 ? -0.075 : 0.075);
  const squash = 0.06 * catPulse(age - 0.28, 0.14) + 0.04 * catPulse(age + 0.1, 0.1);
  const t = elapsed - i * 0.035;
  const wake = S.calm ? 1 : catEase(t, win ? 0.30 : 0.46);
  const stir = S.calm ? 0 : catPulse(t, win ? 0.36 : 0.52);
  const joy = clamp01(hop / 6);
  const outfit = {hat:hatFor(key),neck:neckFor(key)};
  const q = CatRig.reset();
  q.blink = 1-wake; q.smile = joy;
  q.head.y += squash*51 + 3*(1-wake);
  q.earL = .9*stir+.5*joy; q.earR = .45*stir+.5*joy;
  q.roll = lean + (win ? .07*stir : (i%2 ? -1 : 1)*(.15*stir+.08*wake));
  q.content = win ? 0 : 1;
  if (win && !S.calm && stars) {
    const sway = i%2 ? 1 : -1;
    const settle = catPulse(age-.28,.23);
    portraitKnot(q,1,0,32*squash-2*joy);
    portraitKnot(q,2,sway*2*joy,38*squash);
    q.legs[i%2].y -= 7*joy;
    q.legs[1-i%2].y -= 2*joy;
    q.head.y += 1.4*settle; q.earR += .8*settle;
  }
  for (let j=0; j<14; j+=2) q.tail[j] *= .74+.06*catArc(age-j*.01,.28);
  const floor = y+23.68, scale = Math.max(.15,Math.min(.64,(floor-topY-1)/(outfit.hat ? 117 : 104)));
  CatRig.draw(ctx,q,{x,y:floor-hop*scale,scale,coat:key,outfit});
}

// Move toward the current spot in the bed, even if she keeps dragging it.
function drawTuck(fl) {
  const p = fl.f.t, u = clamp01((p - 0.1) / 0.9), e = catSine(u);
  const arc = 4 * u * (1 - u), push = catPulse(p, 0.22);
  const start = gx + (fl.f.fc + 0.5) * cell;
  const x = lerp(start, fl.tx, e);
  const y = lerp(gy + (fl.f.fr + 0.5) * cell, fl.ty, e) - arc * cell * 0.3;
  // Keep the bubble clear of her current position on the arc.
  fl.x = x; fl.y = y;
  // Keep the body curled. She peeks over the rim, then closes her eyes
  // before the first landed frame, even if the bed is still moving.
  const peekEyes = 0.86 * catEase(p - 0.08, 0.32) * (1 - catEase(p - 0.55, 0.4));
  drawCat(x, y + push * cell * 0.025, cell * lerp(0.95, 0.84, e), fl.key, {
    seed: fl.seed, still: true, noShadow: true, hat: hatFor(fl.key), neck: neckFor(fl.key),
    peekEyes, content: 1, lean: 0.11 * arc * Math.tanh((fl.tx - start) / cell),
    earL: push - 0.35 * arc, earR: 0.72 * push - 0.28 * arc,
    sx: lerp(1, fl.sx, e) - arc * 0.05 + push * 0.055,
    sy: lerp(1, fl.sy, e) + arc * 0.08 - push * 0.08,
  });
}

function drawTurnCard() {
  buttons = [];
  const w = Math.min(464, W - 40), x = (W - w) / 2;
  const y = (H - safeArea().b - 204) / 2;
  card(x, y, w, 204);
  const cx = W / 2;
  rr(cx - 17, y + 22, 34, 54, 8); fs("#FFF1D3", INK, 2.5);
  pawIcon(cx, y + 46, 1, "#B34A05");
  line([[cx - 4, y + 69], [cx + 4, y + 69]], INK, 2);
  rewardLabel(t("upright"), cx, y + 104, w - 36, INK, 20);
  pillButton(cx - 104, y + 134, 208, 46, t("home"), goHome, true);
}

function pauseGame() {
  if (overlay || finished || assist) return;
  cancelCombo();
  paused = true; overlay = { kind: "pause", t: 0, delay: 0 };
}
function lessonWords() {
  const match = S.hero === "f" ? t("teal_bed", catName("f")) : "Drag the bed over cats of its color.";
  return L.hint === "h_drag" ? [match, t("bed_count"), controls.w < 350 ? "One step per square. Undo a drag." : "Each square is a step. Undo reverses the drag."] :
    L.hint === "h_block" && catsLeft === 1 ? [S.hero === "f" ? match : "Slide the other bed to its cat."] :
    hintWordsShown() ? t(L.hint) : rugLesson() && !slides ? [t("rug_hint")] : [];
}
function drawGame() {
  if (beforeTurn) {
    if (turnPrompt()) drawTurnCard();
    return;
  }
  const s = safeArea(), TH = look();
  // Let the result take over the space behind the cats on short screens.
  const resultCard = overlay?.kind === "win" || overlay?.kind === "lose";
  const reveal = L.picture && overlay?.kind === "win";
  const hud = reveal ? (S.calm ? 0 : catEase(overlay.delay - 1, .3)) : resultCard ? 1 - catEase(overlay.t, .22) : 1;
  ctx.save();
  ctx.globalAlpha = hud;
  const { side, compact, w, mid, y, by } = controls;
  const left = W - w, pauseSize = compact ? 36 : 44, inset = compact ? 7 : 16;
  const py = y + (compact ? 5 : 6), jarX = W - inset - pauseSize;
  roundButton(left + inset, py, pauseSize, "pause", pauseGame);
  if (newRules.length && !overlay) ruleDot(left + inset + pauseSize - 4, py + 3);
  drawJarButton(jarX, py, pauseSize);
  const title = isDaily ? t("daily") : t("level", levelIndex + 1);
  if (!compact) fitLabel(title, mid, y + 28, 24, w - 130, INK, 900);

  if (aim) drawAimBar();
  else {
    const yy = compact ? py : y + 65, gap = compact ? 56 : 18, size = compact ? 36 : 40;
    roundButton(left + gap, yy, size, "undo", undo, { dim: (!undoStack.length && !restartBefore) || !!overlay || !!assist });
    roundButton(W - gap - size, yy, size, "restart", requestRestart, { dim: !!overlay || !!assist });
    if (compact) {
      const width = w - 202;
      starTarget(mid, y - 1, width, 48);
      pill(mid - width / 2, y - 1, width, 48);
      fitLabel(title, mid, y + 11, 16, width - 8, INK, 900);
      const goal = starMarks(L.best)[3 - starsNow()], target = !attemptTimer && goal;
      const value = attemptTimer ? clock(timeLeft) : target ? slides + "/" + goal : counted(slides, "step");
      const spacing = attemptTimer ? 16 : width < 140 ? 11 : 13;
      const icons = spacing * 3;
      fitLabel(value, mid - icons / 2 - 1, y + 33, 15, width - icons - 10, timeLeft <= 10 && attemptTimer ? "#A02740" : INK, 800);
      if (icons) for (let i = 0; i < 3; i++) drawStar(mid + width / 2 - 3 - (2.5 - i) * spacing, y + 32, spacing * .46, i < starsNow());
    } else {
      ctx.save(); ctx.translate(left, 0); drawClockPill(yy + 1, w); ctx.restore();
    }
  }
  ctx.restore();

  // board, in this chapter's colors
  const bw = cols * cell, bh = rows * cell, m = 12;
  drawPartyGlow(gx - m, gy - m, bw + m * 2, bh + m * 2 + 4);
  drawBoardSurface(TH, bw, bh);
  if (reveal && overlay.delay <= 1) { buttons = []; return; }

  // Keep the same pose under a Snooze purchase card. After the clock
  // resumes, curl back up from precisely the pose on the loss card.
  const result = overlay && overlay.kind === "buy" ? overlay.prev : overlay;
  const wake = result && result.kind === "lose" ? (S.calm ? 1 : catEase(result.t, 0.28))
    : !S.calm && time - snoozeAt < 0.26 ? snoozeWake * (1 - catEase(time - snoozeAt, 0.26)) : 0;
  if (wake > 0 && wake < 1) nextCatMotion = time;
  // Sleeping cats pop in one by one when the level starts.
  const popIn = n => S.calm || introT > 1.6 ? 1 : Math.max(0, easeOutBack(clamp01((introT - n * 0.03) / 0.3)));
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cat = floorCats[r][c];
    if (!cat) continue;
    const sc = popIn(n++);
    if (sc > 0) drawFloorCat(r, c, cat, sc, wake);
  }
  // yarn balls sit on the floor, under the beds (a bed never covers one)
  balls.forEach((b, i) => { const sc = popIn(n + i); if (sc > 0) drawYarn(gx + (b.x + 0.5) * cell, gy + (b.y + 0.5) * cell, cell * sc, b.rot); });

  // Aiming: the board dims and the things she can tap stay bright.
  const dimBoard = () => { rr(gx - m, gy - m, bw + m * 2, bh + m * 2, 24); ctx.fillStyle = "rgba(20, 26, 80, 0.45)"; ctx.fill(); };
  const beat = S.calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 6);
  if (aim) dimBoard();

  flying = [];
  const bedIn = i => S.calm || introT > 1.6 ? undefined : Math.max(0.01, easeOutBack(clamp01((introT - 0.15 - i * 0.05) / 0.3)));
  if (!S.calm && !overlay && introT < 1.6) {
    const end = Math.min(1.6, Math.max(0.3 + 0.03 * (n + balls.length - 1), ...beds.map(b => 0.45 + b.id * 0.05)));
    if (introT < end) animateUntil(time + end - introT);
  }
  for (const b of leaving) bedShine(b);
  for (const b of leaving) if (!b.under) drawBed(b, false);                          // under the others, so nothing hides a live bed
  const keyBed = !aim && !overlay && beds.find(b => time < b.keyUntil);
  for (const b of beds) if (b !== keyBed && b !== drag?.bed) {
    // Build each bitmap at its entrance cue, instead of all at once for
    // the tiny pre-entrance pose. A press can still pick up any bed.
    if (!S.calm && !touched && !aim && introT < .15 + b.id * .05) continue;
    drawBed(b, false, bedIn(b.id));
  }
  if (keyBed) {
    if (drag && drag.bed !== keyBed) drawBed(drag.bed, true);
    dimBoard();
    drawBed(keyBed, false, bedIn(keyBed.id));
  }
  // Let the filled top lift off briefly. Input already belongs to the lower bed.
  if (!aim && !keyBed) for (const b of leaving) if (b.under && b.leaveT < .5) drawBed(b, false);
  if (drag && !keyBed) drawBed(drag.bed, true);
  for (const fl of flying) drawTuck(fl);

  if (!aim && !overlay) {
    if (obstruction && time - obstruction.at < .55)
      markTile(obstruction, S.calm ? .9 : clamp01((.55 - time + obstruction.at) * 3));
    else if (paidGuideActive()) markTile(hintFocus);
  }
  if (avoid && !aim && !overlay) {
    const x = gx + (avoid.c + .5) * cell, y = gy + (avoid.r + .5) * cell, s = Math.min(12, cell * .24);
    ctx.save();
    ctx.globalAlpha = clamp01(avoid.left * 2);
    oval(x, y, s, s); fs("#FFE8ED", "#B35270", 1.5);
    for (const d of [-1, 1]) line([[x - s * .36, y - d * s * .36], [x + s * .36, y + d * s * .36]], "#A54461", 2.5);
    ctx.restore();
  }
  if (arrowLesson >= 0 && !aim) {
    const x = gx + (arrowLesson % cols) * cell, y = gy + Math.floor(arrowLesson / cols) * cell;
    rr(x + 2, y + 2, cell - 4, cell - 4, cell * .18);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = "#FFF2A5"; ctx.lineWidth = 2.5; ctx.stroke();
  }
  // An arrow under a bed peeks out at the bottom left, away from sleepy faces.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!(oneway[r] && oneway[r][c] >= 0) || !bedAtCell(r, c, null)) continue;
    const k = r * cols + c, ft = arrowT[k] === undefined ? 9 : time - arrowT[k], fl = ft < 0.6 ? 1 - ft / 0.6 : 0;
    const held = !S.calm && drag && bedAtCell(r, c, null) === drag.bed ? -3 : 0;
    ctx.globalAlpha = S.calm ? 0.92 - 0.3 * fl : 0.92;
    chevron(gx + (c + 0.22) * cell, gy + (r + 0.79) * cell + held, cell * 0.14 * (S.calm ? 1 : 1 + fl * 0.2), oneway[r][c], fl > 0 ? "#C22B3F" : "#FFFFFF", fl > 0 ? "#FFFFFF" : "rgba(20, 28, 90, 0.75)");
    ctx.globalAlpha = 1;
  }

  if (aim === "swipe") drawSwipeTargets(beat);
  else if (aim) {                                                      // every bed glows and can be tapped
    const target = aim;
    for (const b of beds) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.12 + 0.2 * beat})`;
      bedPath(gx + b.x * cell, gy + b.y * cell, b.cells, cell * 0.05, cell * 0.26); ctx.fill();
      for (const [dr, dc] of b.cells) buttons.push({ x: gx + (b.c + dc) * cell, y: gy + (b.r + dr) * cell, w: cell, h: cell, target, label: "Choose " + catName(skin(b.color)) + " bed", targetBed: b, onTap: () => hintBed(b, target) });
    }
  }
  drawSwipe();
  drawBellRing();
  drawPopups(s.b);
  for (const f of effects) {
    const d = f.type === "puff" ? 22 : f.type === "splinter" ? cell * 0.18 : cell * 0.29;
    particle(f.type, f.x, f.y, d, 1 - f.life / f.max, f.tint, f.type === "heart" ? 0 : f.rot, true);
  }
  drawJarHearts(jarX + pauseSize / 2, py + pauseSize / 2);
  if (!keyBed) drawGuide();

  // Seats depend on the original board, never the current move or guide.
  const helperNotice = toastMsg && !noticesPaused() && messageLane().y === by;
  if (finished || overlay || assist) {
    buttons = [];
    if (assist && !helperNotice) fitLabel(t("paw_busy"), mid, by + 36, 17, w - 30, INK, 800);
    return;
  }
  if (helperNotice) return;
  if (inlineRule && !seenCard(inlineRule) && !slides && !aim && !toastMsg) {
    const lane = messageLane();
    if (lane.y < by) {
      const lines = twoLines(shortRules[inlineRule], w - 22);
      lines.forEach((line, i) => fitLabel(line, mid, lane.y + 24 + (i - (lines.length - 1) / 2) * 20, 15, w - 22, INK, 800));
    }
  }
  const free = learning() || freeGuideActive() || paidGuideActive() || thinking?.id === "guide";
  const pus = L.blankets?.length ? ["hint", "peek", "treat"] : ["hint", "treat"];
  // These two keep their seats for the whole level, so no button moves under her finger.
  if (puOpen("swipe") && L.map.some(row => row.includes("#"))) pus.push("swipe");
  if (puOpen("bell") && levelShuts()) pus.push("bell");
  const use = { hint: useHint, treat: useTreat, peek: usePeek, swipe: useSwipe, bell: useBell };
  const step = Math.min(learning() ? 118 : 92, (w - 12) / pus.length);
  const size = Math.min(compact ? 40 : 54, step - 5);
  pus.forEach((id, i) => {
    const cx = mid + (i - (pus.length - 1) / 2) * step, x = cx - size / 2, count = S.pu[id];
    const guide = free && id === "hint";
    const think = thinking && thinking.id === (guide ? "guide" : id), active = id === "peek" && peeking();
    if (aim === id || think || active) {                                       // the one being aimed (or thinking) wears a ring
      ctx.fillStyle = PU_ICON[id][1]; ctx.globalAlpha = 0.3 + 0.25 * beat; oval(cx, by + size / 2, size * .62, size * .62); ctx.fill(); ctx.globalAlpha = 1;
    }
    const disabled = active || (id === "peek" && !hasBlanket()) || (id === "bell" && !anythingShut()) || (id === "swipe" && !hasWalls()) || (guide && (freeGuideActive() || think));
    roundButton(x, by, size, PU_ICON[id][0], use[id],
      { label: guide ? WORDS.en.guide_again : WORDS.en["pu_" + id] + (think ? ", thinking" : count ? ", " + count + " left" : ", " + routePrice(id) + " coins"),
        state: aim === id, color: PU_ICON[id][1], badge: think || guide ? undefined : active ? Math.ceil(peekLeft) + "s" : count || undefined, dim: disabled && !active });
    if (active) buttons.pop(); // Readable countdown, no second tap.
    if (!disabled && !guide && !count && !think) {
      const right = x + size + 4;
      rr(right - 41, by - 5, 41, 21, 10); fs("#FFF2C5", "#B57926", 1.3);
      drawCoin(right - 32, by + 5, 6);
      fitLabel(String(routePrice(id)), right - 13, by + 6, 14, 22, "#713600", 900);
    }
    if (!disabled) {
      const target = buttons[buttons.length - 1];
      target.x = cx - step / 2; target.w = step; target.h = size + 28;
    }
    if (think) {                                                       // thinking: three dots take the place of the count
      const bx = x + size - 6, bdy = by + 6;
      rr(bx - 16, bdy - 9, 32, 18, 9); ctx.fillStyle = INK; ctx.fill();
      for (let k = 0; k < 3; k++) {
        const hop = S.calm ? 0 : Math.max(0, Math.sin(time * 9 - k * 0.9)) * 3;
        ctx.fillStyle = "#FFFFFF"; oval(bx - 8 + k * 8, bdy - hop, 2.6, 2.6); ctx.fill();
      }
    }
    let caption = guide && paidGuideActive() ? t("pu_hint") : guide && freeGuideActive() ? "Guiding" : t(think ? "thinking" : guide ? "guide_again" :
      (pus.length > 2 && id !== "hint" && id !== "peek" ? "pu_short_" : "pu_") + id);
    ctx.font = "800 14px " + FONT;
    if (guide && ctx.measureText(caption).width > step - 3) caption = "Guide";
    fitLabel(caption, cx, by + size + 16, 14, step - 3, disabled ? SOFT : INK, 800);
  });

  const lessonY = by - (side && keyTools ? 60 : 0);
  if (rugLesson() && !slides && (side || gy + bh + 36 < by)) {
    fitLabel(t("rug_hint"), mid, lessonY - 28, 15, w - 20, INK, 700);
  }
  if (hintWordsShown() && !overlay) {                                  // words for the first two teaching levels
    const copy = lessonWords();
    let lines = copy.flatMap(line => wrapLines(line, w - 20, 15, 700));
    const pitch = 18 + S.textSize * 2;
    const room = lessonY - (side ? y + 110 : gy + bh + 22);
    if (lines.length * pitch + 14 > room) {
      lines = copy;
    }
    lines.forEach((line, i) => fitLabel(line, mid, lessonY - 22 - (lines.length - i - 1) * pitch, 15, w - 20, INK, 700));
  }
}

/* ---------- twist cards ---------- */
// A small picture of a twist on a floor tile, centred on cx, cy, s wide.
const matchCat = () => skin(layers.some(b => b.color === "k") ? "k" : layers[0]?.color || "k");
function drawTwistPic(kind, cx, cy, s) {
  const TH = look(), x = cx - s / 2, y = cy - s / 2;
  rr(x + 1.5, y + 1.5, s - 3, s - 3, s * 0.16); ctx.fillStyle = TH.tiles[0]; ctx.fill();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (kind === "creaky") drawPlank(x, y, s);
  else if (kind === "oneway") drawArrowTile(x, y, s, 3, TH, 0, 0, 0);
  else if (kind === "bunk") bunkIcon(x, y, s);
  else if (kind === "rug") drawRug(cx, cy, s, skin("p"));
  else if (kind === "yarn") drawYarn(cx, cy - s * 0.04, s, 0.5);
  else if (kind === "jar") drawJar(cx, cy, s * .84, .62);
  else if (kind === "swipe") { drawWallBlock(x + s * .02, y + s * .02, s * .96, TH); swipeIcon(cx, cy, s / 44, "#FFFFFF"); }
  else if (kind === "bell") bellIcon(cx, cy, s / 34, "#F0AE1C");
  else if (kind === "blanket") drawBlanket(cx, cy, s * 0.95, 1);
  else if (kind === "gate") { drawCat(cx, cy, s * 0.9, "o", { still: true, noShadow: true, seed: 1 }); drawGate(cx, cy, s, "b"); }
  else if (kind === "match") drawCat(cx, cy, s * .92, matchCat(), { still: true, noShadow: true, seed: 1 });
  else if (kind === "undo") drawIcon("undo", cx, cy, s / 42, INK);
  else if (kind === "wall") drawWallBlock(x, y, s, TH);
  else if (kind === "picture") {
    ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = L?.picture === "moon" ? "#9290CC" : "#EB9EB5";
    drawMotif(L?.picture || "heart", s * .32); ctx.restore();
  }
  else {                                                    // a little bed: rails (arrows) or a padlock with its key
    const C = coatSpec(kind === "number" ? matchCat() : kind === "rail" ? "o" : "b"), m = s * 0.1;
    rr(x + m, y + m, s - 2 * m, s - 2 * m, s * 0.24); ctx.fillStyle = C.dark; ctx.fill();
    rr(x + m * 1.6, y + m * 1.6, s - 3.2 * m, s - 3.2 * m, s * 0.2); ctx.fillStyle = C.bed; ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    if (kind === "number") {
      oval(cx, cy, s * .23, s * .23); fs("#FFFFFF");
      label("2", cx, cy + 1, s * .34, INK, 900);
    } else if (kind === "rail") {
      rr(cx - s * 0.3, cy - s * 0.12, s * 0.6, s * 0.24, s * 0.12); ctx.fill();
      ctx.fillStyle = C.dark;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + d * s * 0.24, cy); ctx.lineTo(cx + d * s * 0.08, cy - s * 0.09); ctx.lineTo(cx + d * s * 0.08, cy + s * 0.09); ctx.closePath(); ctx.fill(); }
    } else {
      pairBadge(cx, cy, s * .2, PAIR[0], true);
    }
  }
}
// The card: a picture of the twist and its words, with an OK button.
function drawTwistCard() {
  const o = overlay, tw = TWISTS[o.tw];
  buttons = [];
  const cw = Math.min(320, W - 40), x = (W - cw) / 2, words = t(tw[0]);
  const lines = wrapLines(words[0], cw - 40, 17, 800).concat(wrapLines(words[1], cw - 40, 14, 700));
  const ch = 214 + lines.length * 22 + 66, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 70);
  const title = tw[1] === "picture" ? "Picture tiles" : t(tw[1] === "jar" ? "h_jar_title" : FUN_CARDS.includes(tw[1]) ? "helper_new" : "twist_new");
  label(title, W / 2, y + 36, 22, INK, 900);
  drawTwistPic(tw[1], W / 2, y + 120, 96);
  const first = wrapLines(words[0], cw - 40, 17, 800).length;
  lines.forEach((line, i) => fitLabel(line, W / 2, y + 196 + i * 22, i < first ? 17 : 14, cw - 30, i < first ? INK : SOFT, i < first ? 800 : 700));
  pillButton(x + 28, y + ch - 66 - cardFoot(), cw - 56, 48, t("ok"), closeTwist, true);
  if (time - o.at < 0.3) buttons = [];                                  // the tap that opened it can't also close it
}

/* ==================================================================
   POP-UP CARDS: win, lose, pause, settings
=================================================================== */
function leaveResult(o, then) {
  if (o?.kind === "win" && o.note >= 0 && !o.noteShown) {
    introduced = S;
    o.noteShown = true;
    openNote(o.note, then);
  } else then();
}
const goHome = () => leaveResult(overlay, () => {
  if (overlay?.kind === "win") welcomePending = S;
  const advance = overlay?.kind === "win" && !isDaily && !S.stars[nextUnsolved()];
  showLevel(advance ? overlay.next ?? levelIndex + 1 : levelIndex);
  if (!isDaily) S.lastChapter = page;
  const complete = overlay?.kind === "win" && !isDaily &&
    ((!advance && overlay.party) || (overlay.golden && levelIndex === LEVELS.length - 1));
  go("home");
  if (complete) { welcomePending = null; openComplete(); }
});

function openComplete() { overlay = { kind: "complete", t: 0, delay: 0 }; }
function drawComplete() {
  buttons = [];
  const w = Math.min(348, W - 32), x = (W - w) / 2, h = 426, y = Math.max(topY, (H - h) / 2);
  scrollCard(x, y, w, h, 60);
  const cx = W / 2, left = x + 20, bw = w - 40;
  cushion(cx, y + 105, 112, ["#7668AC", "#A795D3", "#E7D8FC"]);
  CatRig.draw(ctx,CatRig.reset("curl",{calm:true}),{x:cx,y:y+104,scale:1.02,coat:S.hero,outfit:{hat:S.hat,neck:S.neck}});
  fitLabel(t("win"), cx, y + 158, 24, bw, INK, 900);
  fitLabel(S.stars[nextUnsolved()] ? "You found a bed for every cat." : "You reached the last bed!", cx, y + 187, 16, bw, SOFT, 700);
  const missing = LEVELS.findIndex((_, i) => (S.stars[i] || 0) < 3);
  if (missing >= 0) pillButton(left, y + 209, bw, 44, "Find missing stars", () => { showLevel(missing); go("levels"); }, true);
  else fitLabel("You found every star!", cx, y + 232, 18, bw, "#924314", 800);
  pillButton(left, y + 263, bw, 44, "Choose a level", () => goTab("levels"), missing < 0);
  pillButton(left, y + 317, bw, 44, "Visit the room", () => goTab("room"), false);
  pillButton(left, y + 370 - cardFoot(), bw, 44, t("home"), () => { overlay = null; }, false, { quiet: true });
}

const STAR_AT = [0.10, 0.24, 0.38]; // start of each rise, chime and crest 0.18 s later
// Keep every unlock and payout. Praise only fills a spare line.
const winSummary = o => attemptTimer ? t("time_left", clock(o.left)) : t("move_done", slides);
function winNews(o) {
  const news = [];
  // Every milestone also gives a helper on its first clear only.
  const item = o.gift && KEEPSAKES.find(it => it.level === levelIndex + 1);
  if (item) news.push(t("keep_won", t("ri_" + item.id), t("room_" + roomOfSpot(item.spot))));
  if (o.unlocked) news.push(t("new_cat", CATS[o.unlocked].name));
  if (o.room) news.push(t("new_room", t("room_" + o.room)));
  if (o.daily) news.push("Your gift is ready at Home.");
  const gifts = o.purr?.gifts || [], helpers = o.gift ? [o.gift, ...gifts] : gifts;
  const small = o.chest ? [t("chest_ready")] : [];
  if (helpers.length) {
    const names = helpers.map(id => t(small.length && helpers.length > 1 && WORDS.en["pu_short_" + id] ? "pu_short_" + id : "pu_" + id));
    const prize = names[0] === names[1] ? "+2 " + names[0] : "+1 " + names.join(" +1 ");
    small.push((o.gift ? "" : "Jar · ") + prize);
  }
  if (small.length) news.push(small.join(" · "));
  if (o.jarLesson) news.push("Tucks in a row add extra purrs.", "Fill the jar for a free helper.");
  if (o.next != null) news.push(o.replay ? "Replay done. Level " + (o.next + 1) + " is next." : "Next unfinished level: " + (o.next + 1));
  if (!news.length) { const next = nextGoal(); if (next) news.push(next); }
  return news;
}
// Keep the board visible while she checks the single bed that will move.
function drawRoute(o) {
  buttons = [];
  const b = beds.find(b => b.id === o.path[0][0]);
  if (o.id === "hint") markTile(o.focus);
  if (b && o.id === "hint" && o.wait) {
    // Show the starting bed, keeping the actual moves for the paid guide.
    ctx.save();
    ctx.translate(gx + b.c * cell, gy + b.r * cell);
    bedOutline(b.cells, .05, .26, cell, ctx);
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = "#FFF599"; ctx.stroke();
    const [r, c] = b.cells[0], x = (c + .5) * cell, y = (r + .5) * cell;
    oval(x, y, 15, 15); fs("#FFF599", INK, 2);
    drawIcon("bulb", x, y, .72, PU_ICON.hint[1]);
    ctx.restore();
  }
  if (b && o.id === "treat") {
    const [x, y] = bedCenter(b, gx + b.c * cell, gy + b.r * cell);
    ctx.save();
    ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3;
    bedPath(gx + b.c * cell, gy + b.r * cell, b.cells, cell * 0.05, cell * 0.26); ctx.stroke();
    let px = x, py = y;
    for (const [id, dr, dc] of o.path.slice(0, o.count)) {
      if (id !== b.id) break;
      const n = Math.max(3, Math.round(cell / 13));
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = INK; oval(px, py, 5, 5); ctx.fill();
        ctx.fillStyle = "#FFFFFF"; oval(px, py, 3.2, 3.2); ctx.fill();
        px += dc * cell / n; py += dr * cell / n;
      }
    }
    ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = PU_ICON.treat[1]; ctx.lineWidth = 2.5;
    oval(px, py, 15, 15); ctx.fill(); ctx.stroke();
    pawIcon(px, py, 0.78, PU_ICON.treat[1]);
    ctx.restore();
  }
  if (!S.calm) ctx.translate(0, 16 * (1 - easeOutBackK(o.t / CARD_IN)));
  const mid = controls.mid, w = Math.min(controls.w - 12, 380), x = mid - w / 2;
  const tight = controls.compact && gy + rows * cell + 22 > H - safeArea().b - 90;
  const y = H - safeArea().b - (tight ? 76 : 90), by = y + (tight ? 23 : 33);
  rr(x, y, w, tight ? 74 : 86, 24); ctx.fillStyle = INK; ctx.fill();
  const moves = counted(o.count, "step");
  const title = o.free ? "Free Paw" : o.wait ? "This bed first" : t("pu_" + o.id);
  const detail = o.warn ? t("route_warn") : o.free ? "Next tuck" : moves;
  const preview = pawSetup(o) ? (o.warn ? "No cat yet · " + detail : "Move this bed first. No cat yet.") : title + " · " + detail;
  fitLabel(preview, mid, y + (tight ? 12 : 17), 15, w - 14, "#FFFFFF", 800);
  const yes = o.cost ? t("buy_use", o.cost) : t(o.id === "hint" ? "hint_use" : "paw_slide");
  const left = Math.round(w * 0.34);
  pillButton(x + 10, by, left, 44, t("buy_no"), () => { overlay = null; }, false);
  pillButton(x + 20 + left, by, w - 30 - left, 44, yes, () => confirmRoute(o), true);
  if (o.t < 0.2) buttons = [];
}
function drawGameChoice(o) {
  buttons = [];
  const dead = o.kind === "stuck", replace = o.kind === "replace";
  const free = dead && !recovery && freePawReady();
  const w = Math.min(326, W - 32), h = dead ? (free || o.suggestion ? 252 : 192) : 208, x = (W - w) / 2, y = (H - h) / 2;
  card(x, y, w, h);
  if (dead) {
    const pulse = S.calm ? 0 : catPulse(o.t, 0.52);
    oval(W / 2, y + 32, 22 + 3 * pulse, 22 + 3 * pulse); fs("#FFE9EF");
    pawIcon(W / 2, y + 32, 1.1 + pulse * 0.15, PU_ICON.treat[1]);
    fitLabel(t("stuck"), W / 2, y + 68, 18, w - 28, INK, 800);
    fitLabel(t(attemptTimer ? "stuck2" : "stuck_free"), W / 2, y + 94, 14, w - 32, SOFT, 700);
    pillButton(x + 22, y + 116, w - 44, 52, t(recovery ? "thinking" : "go_back"), goBackSafe, true, { dim: !!recovery });
    if (free) pillButton(x + 22, y + 184, w - 44, 46, t("free_paw"), offerFreeTuck, false);
    else if (o.suggestion) pillButton(x + 22, y + 184, w - 44, 46, t("free_step"), () => goBackSafe(true), false);
    return;
  }
  fitLabel(replace ? t("replace_spot", S.spot.level + 1) : t("restart_q"), W / 2, y + 35, 22, w - 28, INK, 900);
  if (replace) fitLabel(t("replace_warn"), W / 2, y + 65, 14, w - 24, SOFT, 700);
  else fitLabel("You can undo a restart.", W / 2, y + 65, 16, w - 24, SOFT, 700);
  pillButton(x + 24, y + 86, w - 48, 44, t("buy_no"), () => { overlay = o.prev || null; }, true);
  pillButton(x + 24, y + 142, w - 48, 44, replace ? t("play", o.level + 1) : t("restart"),
    () => replace ? startLevel(o.level, false, false, true) : restartLevel(), false);
  if (o.t < 0.2) buttons = [];
}

// Visual bookkeeping only. finish() has already saved the full reward.
const WIN_BUTTON_AT = .44;
const coinCount = o => Math.min(o.coins || 0, 4);
const lastCoin = o => 0.66 + (coinCount(o) - 1) * STAGGER;
const winDuration = o => Math.max(1.00, lastCoin(o) + 0.20, o.party || o.perfect ? 1.14 : 0);

function winRewards(o, y, news) {
  const cx = W / 2, cy = y + 193, age = S.calm ? 2 : o.t;
  const text = "+" + counted(o.coins, "coin");
  ctx.font = '800 18px ' + FONT;
  const left = cx - (o.perfect ? 49 : 0), coinX = left - ctx.measureText(text).width / 2 - 10;
  drawCoin(coinX, cy, 10);
  label(text, left + 11, cy + 1, 18, "#A95E09", 800);
  if (o.perfect) {
    const t0 = age - STAGGER, beat = rewardBeat(t0);
    ctx.save();
    ctx.globalAlpha *= clamp01(t0 / 0.15);
    ctx.translate(cx + 62 + 10 * (1 - beat.u), cy - 2 * beat.arc);
    ctx.scale(beat.scale, beat.scale);
    rr(-47, -12, 94, 24, 12); fs("#FFF0F3", "#D94572", 2);
    ctx.fillStyle = "#CB3668"; paw(-32, 0, 13);
    label(t("perfect"), 9, 1, 15, "#B8234F", 900);
    glints(0, 0, 50, 13, t0 - REWARD_LAND, 6, 5, 0.20);
    ctx.restore();
  }
  news.forEach((line, i) => {
    const enter = easeInOutSine((age - 0.42 - i * STAGGER) / 0.24);
    const room = o.room && line === t("new_room", t("room_" + o.room));
    ctx.save();
    ctx.globalAlpha *= enter;
    const ny = y + 216 + i * 22 + 5 * (1 - enter);
    if (room) { rr(cx - 108, ny - 10, 216, 21, 10); fs("#E2F6E9"); }
    fitLabel(line, cx, ny, 14, room ? 196 : Math.min(290, W - 70), room ? "#267457" : "#AE5309", 800);
    ctx.restore();
  });
  const compact = y - topY < 100;
  const px = compact ? Math.max(20, cx - 150) + 8 : 16, py = compact ? y + 84 : topY + 5;
  const n = coinCount(o), land = age - lastCoin(o);
  const paid = n ? Math.round(o.coins * clamp01((1 + Math.floor((age - 0.66) / STAGGER + 1e-8)) / n)) : 0;
  coinPill(px, py, S.coins - o.coins + paid, n ? catPulse(land, 0.20) : 0);
  if (!compact && o.purr) drawJarPill(W - 16 - 96, py, o);
  if (S.calm) return;
  for (let j = 0; j < n; j++) {
    const t0 = age - j * STAGGER, u = easeInOutSine((t0 - 0.19) / 0.47);
    if (t0 <= 0 || u === 1) continue;
    // Bend out along the card margin before climbing past the stars.
    const edge = Math.max(12, cx - 163);
    const x = lerp(coinX, edge, easeInOutSine(u / 0.36)) + (px + 19 - edge) * easeInOutSine((u - 0.73) / 0.27);
    drawCoin(x, lerp(cy, py + 17, u * u), 10 * (1 + 0.30 * catPulse(t0, 0.26)));
  }
  if (n) glints(px + 19, py + 17, 24, 19, land, 5, 5, 0.20);
}

// Keep the exit outside the clip. Only the visible part of a scrolling
// row is live, and a sliver never becomes a tiny button.
let cardScroll = null;
function scrollCard(x, y, w, h, footer, header = 0, row = 0) {
  const limit = H - safeArea().b - 8;
  const overflow = row ? Math.ceil((y + h - limit) / row) * row : Math.max(0, y + h - limit);
  const bottom = y + h - overflow;
  card(x, y, w, h - overflow);
  cardScroll = null;
  if (!overflow) return;
  const top = y + header, end = bottom - footer;
  let offset = Math.min(overflow, Math.max(0, overlay.scroll || 0));
  const snap = !!row || ["pause", "settings", "choose", "lose"].includes(overlay.kind);
  if (row) overlay.stops = Array.from({ length: overflow / row + 1 }, (_, i) => i * row);
  const stops = snap && overlay.stops;
  if (!press?.scroll && stops && offset && offset < overflow)
    offset = stops.reduce((a, b) => Math.abs(a - offset) <= Math.abs(b - offset) ? a : b);
  overlay.scroll = offset;
  cardScroll = { owner: overlay, top, end, overflow, offset, snap, row, right: x + w };
  ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, end - top); ctx.clip();
  ctx.translate(0, -offset);
}
function cardFoot() {
  if (!cardScroll) return 0;
  const { top, end, offset, overflow, right } = cardScroll;
  cardScroll.footer = true;
  ctx.restore();
  if (cardScroll.snap && !cardScroll.row && buttons.length) {
    const stops = [0, overflow];
    for (const b of buttons) if (b.y > top && b.y - top < overflow) stops.push(b.y - top);
    overlay.stops = stops.sort((a, b) => a - b);
  }
  buttons = buttons.filter(b => {
    const y = b.y - offset;
    if (cardScroll.snap && !press?.scroll && (y < top - .01 || y + b.h > end + .01)) return false;
    b.y = Math.max(y, top); b.h = Math.min(y + b.h, end) - b.y;
    return b.h >= MIN_TAP;
  });
  const h = end - top - 14, thumb = Math.max(18, h * h / (h + overflow));
  rr(right - 9, top + 7 + (h - thumb) * offset / overflow, 4, thumb, 2); fs("#8494BC");
  return overflow;
}

function drawOverlay() {
  if (turnPrompt()) return;
  const o = overlay, u = clamp01(cardAge(o) / CARD_IN);
  const enter = S.calm ? u : easeOutBackK(u);
  ctx.save();
  ctx.globalAlpha *= clamp01(enter);
  if (o.kind !== "roompick" && o.kind !== "route") {
    ctx.fillStyle = o.kind === "lose" ? "rgba(45,48,98,0.38)" : "rgba(20,26,80,0.5)";
    ctx.fillRect(0, 0, W, H);
  }
  if (!S.calm && o.kind !== "route") ctx.translate(0, 16 * (1 - enter));
  drawCardContents(o);
  ctx.restore();
}
function drawCardContents(o) {
  if (o.kind === "route") return drawRoute(o);
  if (["stuck", "restart", "replace"].includes(o.kind)) return drawGameChoice(o);
  if (o.kind === "roompick") return drawRoomPick();
  if (o.kind === "choose") return drawChoose();
  if (o.kind === "settings") return drawSettings();
  if (o.kind === "pause") return drawPause();
  if (o.kind === "rules") return drawRules(o);
  if (o.kind === "stars") return drawStarCard();
  if (o.kind === "buy") return drawBuy();
  if (o.kind === "note") return drawNote();
  if (o.kind === "loadsave") return drawLoadCard();
  if (o.kind === "complete") return drawComplete();
  if (o.kind === "treasure" || o.kind === "chest") return drawChestCard();
  if (o.kind === "gift") return drawGiftCard();
  if (o.kind === "calendar") return drawCalendar();
  if (o.kind === "keepsakes") return drawKeepsakes();
  if (o.kind === "twist") return drawTwistCard();
  buttons = [];                                 // nothing behind the card can be tapped
  const win = o.kind === "win";
  for (const c of confetti) {
    particle(c.soft ? "glint" : "paper", c.x, c.y, c.soft ? c.r * 2.5 : 13, 1 - c.life / c.max, c.tint, c.rot, true);
  }
  // Make room for each reward before placing the buttons.
  const target = o.allDone ? LEVELS.length : o.next ?? levelIndex + 1;
  if (win && !isDaily) prepareBed(target, true);
  const news = win ? winNews(o) : [], more = Math.max(0, news.length - 1) * 22;
  const wide = shortWide();
  const banner = win && (o.party || o.note >= 0);
  const trim = wide && win && !banner && H - safeArea().b - topY < 346 ? 42 : 0;
  const cw = Math.min(wide ? 460 : 320, W - 40);
  const ch = wide ? (win ? 290 - trim + more : 282) : win ? 372 + more : o.relax ? 398 : 354;
  const x = (W - cw) / 2, y = Math.max(topY + 50, (H - ch) / 2 + 20);

  // Save the middle seat for her own cat on every win, even with an odd number of friends.
  const cats = [...new Set(layers.map(b => skin(b.color)))];
  const kinds = win ? cats.filter(k => k !== S.hero).slice(0, 4) : cats.slice(0, 5);
  const middle = win ? Math.ceil(kinds.length / 2) : (kinds.length - 1) / 2;
  if (win) kinds.splice(middle, 0, S.hero);
  const step = Math.min(62, (cw - 40) / (middle * 2 + 1));
  kinds.forEach((k, i) => {
    drawResultCat(W / 2 + (i - middle) * step, y - 22, k, i, win, o.t, i === middle ? o.stars : 0);
  });
  scrollCard(x, y, cw, ch, wide ? 64 : win ? 140 : o.relax ? 116 : 72);
  if (win) winCardLight(x, y, cw, ch);
  if (banner) {
    const elapsed = S.calm ? 2 : o.t - STAGGER, beat = rewardBeat(elapsed);
    ctx.save();
    ctx.globalAlpha *= clamp01(elapsed / 0.15);
    ctx.translate(W / 2 - 20 * (1 - beat.u), y + 16 - 5 * beat.arc);
    ctx.scale(beat.scale, beat.scale);
    rr(-100, -10, 200, 21, 11); fs("#FFF0C6");
    label(o.party ? t("chapter_n", pageOf(levelIndex) + 1) + " complete!" : "Chapter note unlocked", 0, 0, 14, "#98500F", 800);
    glints(0, 0, 100, 13, elapsed - REWARD_LAND, 6, 5, 0.20);
    ctx.restore();
  }
  label(win ? t("win") : t("lose"), W / 2, y + (banner ? 48 : trim ? 24 : 42), trim ? 24 : 28, win ? INK : "#50588E", 900);

  const bw = cw - 56;
  if (win) {
    // On a short screen the balance shares the star row, away from the cats.
    const compact = y - topY < 100, rad = compact ? 20 : 26;
    for (let i = 0; i < 3; i++) {
      const age = S.calm ? 2 : o.t - STAR_AT[i], sx = W / 2 + (compact ? 45 : 0) + (i - 1) * (compact ? 49 : 64);
      const sy = y + 106 - trim * .82 - (i === 1 ? 10 : 0);
      drawStar(sx, sy, rad - 2, false);
      if (i >= o.stars || age < 0) continue;
      const rise = easeInOutSine(age / 0.18);
      ctx.save();
      ctx.globalAlpha *= clamp01(age / 0.07);
      const k = 1 - 0.20 * (1 - rise) + 0.30 * catPulse(age - 0.10, 0.16);
      drawStar(sx, sy + 10 * (1 - rise), rad * k, true);
      glints(sx, sy, rad + 7, rad + 5, age - 0.18, 5, 5, 0.26);
      ctx.restore();
    }
    // time left, and how stars are won
    const detailsY = y - trim;
    const head = winSummary(o);
    fitLabel(head, W / 2, detailsY + 148, 15, cw - 30, INK, 800);
    fitLabel(attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0]), W / 2, detailsY + 167, 14, cw - 30, SOFT, 700);
    // rewards
    winRewards(o, detailsY, news);
    // On the first clear of the last bed, show its note before moving on.
    const leave = fn => () => leaveResult(o, fn);
    const b1 = detailsY + (wide ? 230 : 236) + more - cardFoot(), b2 = wide ? b1 : b1 + 70;
    const firstW = wide ? 145 : bw, firstH = wide ? 44 : 54;
    const secondX = x + 28 + (wide ? firstW + 10 : 0), secondW = bw - (secondX - x - 28);
    ctx.save();
    const enter = S.calm ? 1 : easeInOutSine((o.t - .12) / (WIN_BUTTON_AT - .12));
    ctx.globalAlpha *= 0.45 + 0.55 * enter;
    if (!S.calm) ctx.translate(0, 7 * (1 - enter));
    const next = !isDaily && target < LEVELS.length;
    pillButton(x + 28, b1, firstW, firstH, o.next != null ? t("play", target + 1) : t(next ? "next" : "home"), next ? leave(() => startLevel(target)) : goHome, true);
    glints(x + 28 + firstW / 2, b1 + firstH / 2, firstW * 0.52, 31, o.t - 0.31, 6, 5);
    if (!S.calm && !wide) ctx.translate(0, 4 * (1 - enter));
    const retry = leave(() => startLevel(levelIndex, isDaily));
    const tryThree = o.stars < 3, replay = tryThree || !o.perfect;
    if (next) {
      pillButton(secondX, b2, replay ? 92 : secondW, 44, t("home"), goHome, false);
    }
    if (!next || replay) {
      const offset = next ? 102 : 0;
      pillButton(secondX + offset, b2, secondW - offset, 44, t(tryThree ? "try_three" : "again"), retry, false,
        { text: 0.34, quiet: !tryThree });
    }
    ctx.restore();
  } else {
    if (freePawReady()) {
      pillButton(x + 28, y + 68, bw, 46, "Free Paw without the timer", offerFreeTuck, false);
    } else {
      ctx.fillStyle = "#EEBA5E"; drawShape("c", W / 2, y + 72, 9);
      fitLabel(catsRemaining(), W / 2, y + 96, 16, cw - 30, SOFT, 700);
    }
    // a Snooze buys 30 more seconds and drops you back into the level
    const have = canSnooze();
    const actionW = wide ? (bw - 12) / 2 : bw;
    const right = wide ? W / 2 + 6 : x + 28;
    pillButton(x + 28, y + 130, actionW, 50, S.pu.snooze ? t("use_snooze") : "Snooze · " + routePrice("snooze") + " coins", useSnooze, false, { dim: !have, text: 0.34 });
    fitLabel(S.pu.snooze ? t("snooze_cap") : "+30 seconds · Up to 2 stars", x + 28 + actionW / 2, y + 199, 14, actionW, SOFT, 800);
    pillButton(right, y + (wide ? 130 : 220), actionW, 50, t("retry"), () => startLevel(levelIndex, isDaily), false);
    const homeY = y + (wide ? 220 : 288) - cardFoot();
    pillButton(x + 28, homeY, o.relax ? actionW : bw, 44, t("home"), goHome, false);
    if (o.relax) pillButton(right, homeY + (wide ? 0 : 52), actionW, 44, t("relax_q"), continueUntimed, true);
  }
  ctx.globalAlpha = 1;
}

function ruleDot(x, y) {
  oval(x, y, 6, 6); fs("#E75277", "#FFFFFF", 2);
}
function drawRules(o) {
  buttons = [];
  const rules = ["match", "number", ...boardRules, ...(L.picture ? ["picture"] : []), ...(L.map.some(r => r.includes("#")) ? ["wall"] : []), "undo"];
  const notes = {
    match: ["Matching cats", madeCat(S.hero) ? "Drag beds over matching cats. Cats you make live at Home and in the rooms." :
      matchCat() === "f" ? "Drag beds over matching cats. " + catName("f") + " has a teal bed." : "Drag a bed over cats of its color."],
    number: ["Bed number", t("bed_count")],
    rail: ["Rails", "Follow the arrows on the bed."],
    lock: ["Locks and keys", t("h_lock")[1]],
    gate: ["Gates", "Fill the matching bed to open the gate."],
    blanket: ["Blankets", "Slide a bed alongside to see the cat."],
    bunk: t("h_bunk"), picture: t("h_picture"),
    rug: ["Rugs", "Only a matching bed can cross."],
    creaky: ["Creaky boards", "When a bed leaves, the board breaks into a hole."],
    oneway: ["Floor arrows", t("h_oneway")[1]],
    yarn: ["Yarn", "Push a ball one square onto plain floor."],
    wall: ["Blocks", "Slide around these."],
    undo: ["Undo", "Each square is a step. Undo reverses the drag."],
  };
  const w = Math.min(368 + 18 * S.textSize, W - 28), x = (W - w) / 2, available = H - safeArea().b - topY - 16;
  const pitch = readingSize(14) + 3;
  const rowH = Math.max(78, ...rules.map(id => 36 + pitch * wrapLines(notes[id][1], w - 98, 14, 700).length));
  const pages = Math.ceil(rules.length / Math.max(1, Math.floor((available - 136) / rowH)));
  const p = Math.min(o.page || 0, pages - 1), per = rules.length / pages;
  const visible = rules.slice(Math.ceil(p * per), Math.ceil((p + 1) * per));
  const h = 136 + Math.ceil(per) * rowH, y = topY + Math.max(0, (available + 16 - h) / 2);
  scrollCard(x, y, w, h, 70);
  o.visible = visible;
  o.detail = (pages > 1 ? "Page " + t("page_of", p + 1, pages) + ". " : "") + visible.map(id => notes[id].join(". ")).join(" ");
  label(t("how_play"), W / 2, y + 32, 22, INK, 900);
  visible.forEach((id, i) => {
    const cy = y + 66 + rowH * (i + .5), textW = w - 98, [title, body] = notes[id];
    if (i) line([[x + 18, cy - rowH / 2], [x + w - 18, cy - rowH / 2]], "#EFE4D5", 1);
    drawTwistPic(id, x + 44, cy, 54);
    if (newRules.includes(id)) ruleDot(x + 66, cy - 22);
    const lines = wrapLines(body, textW, 14, 700), top = cy - pitch * lines.length / 2;
    label(title, x + 82, top, 16, INK, 900, "left", textW);
    lines.forEach((v, j) => label(v, x + 82, top + 4 + (j + 1) * pitch, 14, SOFT, 700, "left", textW));
  });
  const turn = page => {
    rememberRules(visible.filter(id => newRules.includes(id)));
    if (page === null) overlay = o.prev;
    else { o.page = page; o.scroll = 0; }
    buttons = [];
  };
  if (pages > 1) label(t("page_of", p + 1, pages), W / 2, y + 56, 14, SOFT);
  const bottom = y + h - 62 - cardFoot();
  if (pages > 1) {
    roundButton(x + 18, bottom, 44, "back", () => turn(p - 1), { label: "Previous page", dim: !p });
    roundButton(x + w - 62, bottom, 44, "fwd", () => turn(p + 1), { dim: p + 1 === pages });
  }
  const side = pages > 1 ? 76 : 22;
  pillButton(x + side, bottom, w - side * 2, 44, t("back"), () => turn(null), true);
}
const openChoice = what => () => {
  overlay = { kind: "choose", what, t: 1, delay: 0, at: time, prev: overlay };
};
function drawPause() {
  buttons = [];
  const wide = W > H && W >= 480, cw = Math.min(wide ? 514 : 320, W - 40);
  const rows = wide ? (L.guide ? 5 : 4) : L.guide ? 9 : 8, available = H - safeArea().b - topY - 12;
  const head = Math.max(66, Math.min(96, available - rows * 49 - 12));
  const rowH = Math.max(49, Math.min(54, (available - head - 12) / rows));
  const ch = head + rows * rowH + 12;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - safeArea().b - ch) / 2);
  const width = wide ? (cw - 60) / 2 : cw - 48;
  const row = (i, text, fn, primary, next, state) => pillButton(x + 24 + (wide ? i % 2 : 0) * (width + 12),
    y + head + (wide ? Math.floor(i / 2) : i) * rowH, width, rowH - 9, text, fn, primary, { id: "pause" + i, next, state });
  // Pin the first row, including Resume, above the scroll area.
  scrollCard(x, y, cw, ch, 6, head + rowH - 2);
  row(2, t("home"), goHome);
  row(3, t("s_sound", S.sound ? t("on") : t("off")), flipSetting("sound"), false, false, S.sound);
  row(4, musicLabel(), openChoice("music"), false, true);
  if (L.guide) row(5, freeGuideActive() ? "Hide guide" : t("guide_again"), freeGuideActive() ? () => {
    setGuide([]); resumePlay();
  } : showGuideAgain);
  const first = L.guide ? 6 : 5;
  row(first, t("s_calm", S.calm ? t("on") : t("off")), flipSetting("calm"), false, false, S.calm);
  row(first + 1, t("s_shapes", S.shapes ? t("on") : t("off")), flipSetting("shapes"), false, false, S.shapes);
  row(first + 2, t("how_play"), () => { overlay = { kind: "rules", t: 0, delay: 0, prev: overlay }; });
  const help = buttons[buttons.length - 1];
  if (newRules.length) ruleDot(help.x + help.w - 12, help.y + 8);
  if (!wide) row(1, t("restart"), requestRestart);
  cardFoot();
  fitLabel(t(beforeTurn ? "upright" : "paused"), W / 2, y + head * .35, beforeTurn ? 20 : 26, cw - 20, INK, 900);
  fitLabel(attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0]), W / 2, y + head * .73, 15, cw - 32, SOFT, 700);
  row(0, t("resume"), resumePlay, true);
  if (wide) row(1, t("restart"), requestRestart);
  buttons.sort((a, b) => a.y - b.y || a.x - b.x);
}

// "Buy this?": every purchase stops here first. Nothing is spent until she taps Buy.
function drawBuy() {
  const o = overlay, it = o.item, kind = it.pic[0], id = it.pic[1];
  buttons = [];                                                         // nothing behind the card can be tapped
  const snooze = id === "snooze" && o.prev?.kind === "lose";
  const cw = Math.max(200, Math.min(300, W - 40)), ch = snooze ? 316 : 294;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, snooze ? 98 : 76);
  rewardLabel(t(it.price ? "buy_q" : "shop_get", it.name), W / 2, y + 34, cw - 36, INK, 20);
  // what it is: the powerup's sign, or her cat wearing it
  const py = y + 106;
  ctx.fillStyle = "#EEF3FF"; oval(W / 2, py, 46, 46); ctx.fill();
  if (kind === "pu") shopPowerIcon(id, W / 2, py, 2);
  else if (kind === "set") {
    const parts = shopList("sets").find(q => q.id === id).parts;
    parts.forEach((part, i) => shopArt(part, W / 2 + (i % 3 - 1) * 72,
      py + (parts.length > 3 ? i < 3 ? -25 : 25 : 0), parts.length > 3 ? 46 : 54));
  }
  else if (kind === "room") drawThingPreview(roomItem(id).spot, id, W / 2, py, 72);
  else if (kind === "style") drawStyleSwatch(styleById(id), W / 2, py, 72);
  else CatRig.draw(ctx,{...CatRig.reset(),blink:1-cardWake(o)},{x:W/2,y:py+34,scale:.6,coat:S.hero,
    outfit:{hat:kind==="hat" ? id : S.hat,neck:kind==="neck" ? id : S.neck}});
  // the price, and the coins she has
  const text = String(it.price);
  ctx.font = `800 22px ${FONT}`;
  const tw = ctx.measureText(text).width;
  drawCoin(W / 2 - tw / 2 - 8, y + 176, 12);
  label(text, W / 2 + 12, y + 177, 22, INK, 800);
  const helper = screen === "game" && kind === "pu" && !snooze;
  fitLabel(helper ? t("pu_" + id + "_d") : t("buy_left", S.coins - it.price), W / 2, y + 202, 14, cw - 36, SOFT, 700);
  const bw = (cw - 48 - 10) / 2;
  const foot = y + 222 - cardFoot();
  pillButton(x + 24, foot, bw, 46, t("buy_no"), buyNo, false);
  pillButton(x + 24 + bw + 10, foot, bw, 46, t(it.price ? "buy_yes" : "get"), buyYes, true);
  if (snooze) fitLabel(t("snooze_cap"), W / 2, foot + 69, 14, cw - 36, SOFT, 800);
  if (time - o.at < 0.3) buttons = [];                                  // a stray double tap can never buy by accident
}

// Keep each collection small enough for three rows upright or two sideways.
const MUSIC_GROUPS = [
  { title: "Cozy", ids: [11, 12, 13, 14, 15, 16] },
  { title: "Retro", ids: [0, 1, 2, 3, 4] },
  { title: "Recorded", ids: [5, 6, 7, 8, 9, 10] },
];
function trackLength(id) {
  const song = SONGS[id];
  const sec = song ? Math.round(song.beat * song.lead.length * (1 + song.variations.length)) : [160, 47, 106, 155, 128, 96][id - 5];
  return (id === 0 ? "Default · " : sec >= 90 ? "Long · " : "") + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
function drawMusicPicker(o) {
  if (!o.group) o.group = MUSIC_GROUPS.find(g => g.ids.includes(S.track)) || MUSIC_GROUPS[0];
  const wide = W > H && W >= 480, cols = wide ? 3 : 2, rows = 6 / cols;
  const cw = Math.min(wide ? 576 : 364, W - 24), x = (W - cw) / 2;
  const extra = wide ? 0 : 54;
  const recordings = o.group.ids.filter(id => TRACK_FILES[id]);
  const missing = recordings.filter(id => !downloadedMusic.has(id)).length;
  const hint = missing ? (missing === o.group.ids.length ? "These recordings need downloading" : "Some recordings need downloading") : "";
  const space = hint ? 26 : 0, bottom = H - safeArea().b;
  const rowH = Math.min(78, Math.max(66, (bottom - topY - 196 - extra - space) / rows));
  const ch = 180 + extra + space + rows * rowH, y = topY + Math.max(0, (bottom - topY - ch) / 2);
  const left = x + 14, width = cw - 28, tabW = width / MUSIC_GROUPS.length;
  scrollCard(x, y, cw, ch, 66);
  if (recordings.length && !o.checkedDownloads) {
    o.checkedDownloads = true;
    recordings.forEach(checkDownload);
  }
  o.detail = musicLabel() + ", " + o.group.title + (hint ? ". " + hint + "." : "");
  const mix = S.music && S.track === CALM_MIX, headerW = wide ? width * .61 : width;
  const center = left + headerW / 2, tabs = y + extra;
  fitLabel(musicLabel(), center, y + 26, 21, headerW, INK, 900);
  pillButton(wide ? left + headerW + 6 : left, y + (wide ? 3 : 52), wide ? width - headerW - 6 : width, 40,
    t("m_17"), () => chooseTrack(CALM_MIX), mix, { state: mix, fill: "#FFF3DF" });
  rr(left, tabs + 54, width, 44, 22); fs("#FFF3DF");
  MUSIC_GROUPS.forEach((group, i) => {
    const tx = left + i * tabW, active = group === o.group;
    if (active) { rr(tx + 3, tabs + 57, tabW - 6, 38, 19); fs("#FFE7AA", "#EEAF51", 1.5); }
    pillButton(tx + 1, tabs + 54, tabW - 2, 39, group.title, () => { o.group = group; }, false, { quiet: true, text: .4, state: active });
  });
  if (hint) {
    fitLabel(hint, W / 2 + 9, tabs + 115, 14, width - 18, SOFT, 700);
    ctx.font = labelFonts.get(hint).font;
    downloadMark(W / 2 - ctx.measureText(hint).width / 2 - 7, tabs + 114, secondaryInk);
  }
  const bw = (width + 8) / cols - 8;
  o.group.ids.forEach((id, i) => {
    const bx = left + (i % cols) * (bw + 8), by = tabs + 108 + space + Math.floor(i / cols) * rowH;
    pillButton(bx, by, bw, Math.max(40, rowH - 31), t("m_" + id), () => chooseTrack(id),
      S.music && S.track === id, { fill: "#FFFFFF", text: .35, wrap: true, id: "track" + id, label: t("m_" + id) + ", " + trackLength(id) + (TRACK_FILES[id] && !downloadedMusic.has(id) ? ", needs first download" : ""), state: S.music && S.track === id, download: TRACK_FILES[id] && !downloadedMusic.has(id) });
    label(trackLength(id), bx + bw / 2, by + rowH - 12, 13, SOFT, 700, "center", bw);
  });
  const side = Math.floor((width - 16) * .26), footer = y + ch - 63 - cardFoot();
  pillButton(left, footer, side, 44, t("off"), () => chooseTrack(-1), !S.music, { state: !S.music });
  pillButton(left + side + 8, footer, width - 2 * side - 16, 44,
    S.quietMusic ? "Volume: Quiet" : "Volume: Normal", toggleMusicLevel, false, { id: "volume", text: .34 });
  pillButton(left + width - side, footer, side, 44, t("done"), () => { overlay = o.prev || null; }, true);
}

// Choosing previews a sound immediately. Done goes back to Settings.
function drawChoose() {
  const o = overlay;
  buttons = [];
  if (o.what === "music") {
    drawMusicPicker(o);
    if (time - o.at < 0.25) buttons = [];
    return;
  }
  if (o.what === "shapes") return drawShapeOffer();
  const opts = MEOW_FILES.map((_, i) => i);
  const wide = W > H && W >= 480;
  const colsN = wide ? 3 : 1, rowsN = Math.ceil(opts.length / colsN);
  const cw = Math.max(220, Math.min(wide ? 600 : 340, W - 32));
  const rowH = 52, head = S.sound ? 60 : 82;
  const ch = head + rowsN * rowH + 76;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 68);
  if (!S.sound) fitLabel("Turn on Sound effects to hear a preview.", W / 2, y + 60, 15, cw - 20, SOFT);
  label(t("pick_meow"), W / 2, y + 34, 22, INK, 900);
  const bw = (cw - 40 - (colsN - 1) * 8) / colsN;
  opts.forEach((id, i) => {
    const bx = x + 20 + (i % colsN) * (bw + 8), by = y + head + Math.floor(i / colsN) * rowH;
    pillButton(bx, by, bw, rowH - 8, t("w_" + id), () => {
      S.meow = id; save(); meow(0, 1);
    }, (S.meow || 0) === id, { state: (S.meow || 0) === id, fill: "#FFFFFF", text: 0.42 });
  });
  pillButton(x + 24, y + ch - 64 - cardFoot(), cw - 48, 48, t("done"), () => { overlay = o.prev || null; }, true);
  if (time - o.at < 0.25) buttons = [];                                 // the tap that opened it can't also choose
}

const flipSetting = key => () => { S[key] = !S[key]; if (key === "shapes") S.shapesSeen = true; save(); };
function drawShapeOffer() {
  const w = Math.min(346, W - 24), x = (W - w) / 2, y = Math.max(topY, (H - 288) / 2);
  scrollCard(x, y, w, 288, 68);
  fitLabel("Hard to tell the colors apart?", W / 2, y + 28, 20, w - 20, INK, 900);
  fitLabel("Match each cat to its bed.", W / 2, y + 56, 15, w - 24, SOFT);
  for (const [i, key] of ["b", "p"].entries()) {
    const cx = W / 2 + (i - .5) * 136;
    drawCat(cx - 30, y + 113, 56, key, { wake: 1, still: true, noShadow: true });
    ctx.drawImage(bedArt(key, [[0, 0]], 58 * cv.width / W).face, cx + 3, y + 84, 58, 58);
    if (S.shapes) colorBadge(key, cx + 32, y + 113, 58);
    else { ctx.fillStyle = bedding[key].print; paw(cx + 32, y + 113, 14); }
    if (S.shapes) colorBadge(key, cx - 14, y + 130, 58);
  }
  pillButton(x + 24, y + 160, w - 48, 44, t("s_shapes", t(S.shapes ? "on" : "off")), flipSetting("shapes"), false, { state: S.shapes });
  pillButton(x + 24, y + 220 - cardFoot(), w - 48, 48, t("done"), () => { overlay = null; }, true);
}
const TEXT_SIZES = ["Normal", "Large", "Extra large"];
function drawSettings() {
  buttons = [];
  const wide = W > H && W >= 480, cw = Math.min(wide ? 560 : 330, W - 32);
  const rows = wide ? 4 : 8, head = wide ? 52 : 64, foot = wide ? 56 : 84;
  const available = H - safeArea().b - topY - 12;
  const rowH = Math.max(wide ? 48 : 50, Math.min(S.textSize ? 58 : 52, (available - head - foot) / rows));
  const ch = head + rows * rowH + foot;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - safeArea().b - ch) / 2);
  scrollCard(x, y, cw, ch, foot - 2);
  label(t("settings"), W / 2, y + head / 2 - 9, 24, INK, 900);
  fitLabel("Version " + GAME_VERSION + "  ·  " + counted(LEVELS.length.toLocaleString("en-US"), "level"), W / 2, y + head / 2 + 14, 13, cw - 24, SOFT, 700);
  const onOff = v => t(v ? "on" : "off");
  const width = wide ? (cw - 60) / 2 : cw - 48;
  const row = (i, text, fn, next, state) => pillButton(x + 24 + (wide ? i % 2 : 0) * (width + 12),
    y + head + (wide ? Math.floor(i / 2) : i) * rowH, width, Math.max(40, rowH - 10), text, fn, false, { id: "setting" + i, next, state });
  row(0, t("s_sound", onOff(S.sound)), flipSetting("sound"), false, S.sound);
  row(1, musicLabel(), openChoice("music"), true);
  row(2, "Timer for new games: " + onOff(S.timer), flipSetting("timer"), false, S.timer);
  row(3, t("s_shapes", onOff(S.shapes)), flipSetting("shapes"), false, S.shapes);
  row(4, t("s_calm", onOff(S.calm)), flipSetting("calm"), false, S.calm);
  row(5, t("s_meow", t("w_" + (S.meow || 0))), openChoice("meow"), true);
  row(6, "Text size: " + TEXT_SIZES[S.textSize], () => { S.textSize = (S.textSize + 1) % 3; save(); });
  row(7, t("backup"), openBackup, true);
  const next = nextCat(), end = y + head + rows * rowH - cardFoot();
  fitLabel(next ? t("next_cat", CATS[next].name, CAT_STARS[next]) : t("all_cats"), wide ? x + 24 + width / 2 : W / 2,
    end + (wide ? 27 : 10), 14, wide ? width : cw - 30, SOFT, 700);
  pillButton(wide ? W / 2 + 6 : x + 24, end + (wide ? 3 : 24), width, wide ? 44 : 48, t("done"), () => { overlay = null; }, true);
}

function toastProgress({ t: age, sticky }) {
  return (S.calm ? clamp01(age / 0.22) : easeOutBackK(age / 0.22)) -
    (sticky ? 0 : easeInCubic((age - 1.82) / 0.18));
}
// The same slot for gate feedback, lessons and notices. On very short
// screens use the helper strip, keeping the tray and top controls live.
function messageLane() {
  const { w, mid, y, by, compact, side } = controls;
  const top = y + (compact ? 50 : 114);
  return { mid, w: w - 12, y: side || top + 48 <= gy - 12 ? top : by, h: 48 };
}
// Measure once. Menu fields and tabs must leave exactly the space we draw.
function noticeLayout() {
  if (!toastMsg || noticesPaused()) return null;
  const { text, sticky } = toastMsg;
  const lane = screen === "game" && !overlay && controls && messageLane(), center = lane ? lane.mid : W / 2;
  const span = lane ? lane.w : W - 32, padding = sticky ? 42 : 24;
  const lines = toastMsg.lesson ? [text] : lane ? twoLines(text, span - padding) : wrapLines(text, span - padding, 15, 800);
  const pitch = 18 + S.textSize * 2;
  const width = Math.max(...lines.map(line => ctx.measureText(line).width));
  const w = toastMsg.lesson ? span : Math.min(span, Math.max(88, width + padding + (lane ? 12 : 0))), h = lane ? lane.h : Math.max(44, lines.length * pitch + 16);
  const x = center - w / 2, y = lane ? lane.y : safeArea().t + 6;
  return { text, sticky, lane, center, padding, lines, pitch, x, y, w, h };
}
function drawToast(box = noticeLayout()) {
  if (!box) return;
  const { text, sticky, lane, center, padding, lines, pitch, x, y, w, h } = box;
  ctx.save();
  const show = toastProgress(toastMsg);
  ctx.globalAlpha = clamp01(show);
  if (!lane && !S.calm) ctx.translate(0, (sticky ? -6 : 6) * (1 - show));
  rr(x, y, w, h, 18); fs("rgba(37, 42, 92, 0.96)");
  if (toastMsg.lesson) {
    ctx.font = "700 " + readingSize(14) + "px " + FONT;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, center, y + h / 2 + 1, w - 16);
  } else lines.forEach((line, i) => fitLabel(line, center - (sticky ? 9 : 0), y + h / 2 + 1 + (i - (lines.length - 1) / 2) * pitch, 15, w - padding, "#FFFFFF", 800));
  if (sticky) {
    const cx = x + w - 16, cy = y + h / 2;
    for (const d of [-1, 1]) line([[cx - 4, cy - d * 4], [cx + 4, cy + d * 4]], "#FFFFFF", 2);
  }
  ctx.restore();
  // Include the six-pixel entrance and exit travel in the shield.
  if (buttons.length || sticky) {
    const top = lane ? y : y - 6, bottom = y + h + (lane ? 0 : 6);
    buttons = buttons.filter(b => b.y >= bottom || b.y + b.h <= top || b.x >= x + w || b.x + b.w <= x);
    buttons.push({ x, y: top, w, h: bottom - top, notice: toastMsg, label: "Dismiss message, " + text, onTap: dismissToast });
  }
}
