"use strict";
/* ==================================================================
   DROP THE BEAN - album: chapter chests, love notes, and the Album tab
   with two tabs: Chapters (each chapter's picture and its love note) and
   Stickers (stickers, the twists she has met, and her stats).
=================================================================== */

Object.assign(WORDS.en, {
  open_chest: "Open me", chest_coins: "+{0} coins", chest_extra: "Every outfit is yours, so: extra coins!",
  st_levels: "Levels done", st_stars: "Stars", st_cats: "Cats tucked in", st_perfect: "Perfect levels", st_chapters: "Chapters done",
  st_streak: "Best daily streak", st_gifts: "Gifts opened", st_time: "Time played", stats_title: "My stats",
  time_hm: "{0} h {1} min", time_m: "{0} min", finished_with: "Finished with {0}",
});

/* ---------- wrapping words into lines ---------- */
function wrapLines(text, maxW, size, weight) {
  ctx.font = `${weight || 700} ${size}px ${FONT}`;
  const out = [];
  let cur = "";
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? cur + " " + word : word;
    if (cur && ctx.measureText(next).width > maxW) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/* ---------- chapter chests ----------
   When every level of a chapter has 3 stars, a chest shows on its row in the chapter list.
   Opening it (once) gives coins and a hat or neck thing she does not own yet, picked at random.
   With every outfit already hers, it gives extra coins instead. */
const CHEST_COINS = 300, CHEST_EXTRA = 500;
function chapterFull(n) {
  const end = (n + 1) * CHAPTER_SIZE;
  if (end > LEVELS.length) return false;
  for (let i = n * CHAPTER_SIZE; i < end; i++) if ((S.stars[i] || 0) < 3) return false;
  return true;
}
const chestReady = n => chapterFull(n) && !S.chests.includes(n);
function openChest(n) {
  if (!chestReady(n) || overlay) return;
  const left = HATS.filter(h => !S.hats.includes(h.id)).map(h => ["hat", h.id]).concat(NECKS.filter(q => !S.necks.includes(q.id)).map(q => ["neck", q.id]));
  const item = left.length ? left[Math.floor(Math.random() * left.length)] : null;
  const coins = CHEST_COINS + (item ? 0 : CHEST_EXTRA);
  if (item) (item[0] === "hat" ? S.hats : S.necks).push(item[1]);
  S.coins += coins;
  S.chests = chapList(S.chests.concat([n]));
  save();
  sfx.magic();
  overlay = { kind: "chest", t: 0, delay: 0, at: time, n, coins, item };
}
// A treasure chest standing on x, y (the middle of its bottom). Open shows the lid up and a glow.
function drawChest(x, y, s, open) {
  const lw = Math.max(1.5, s * 0.06);
  ctx.lineJoin = "round";
  const lift = Number(open);
  ctx.save();
  ctx.translate(x - s * 0.08 * lift, y - s * (0.6 + 0.28 * lift));
  ctx.rotate(-0.20 * lift);
  ctx.beginPath(); ctx.moveTo(-s / 2, 0); ctx.quadraticCurveTo(0, -s * 0.42, s / 2, 0);
  ctx.lineTo(s / 2, s * 0.055); ctx.lineTo(-s / 2, s * 0.055); ctx.closePath(); fs("#E3A04F", "#8A5A2E", lw);
  ctx.restore();
  if (lift) { oval(x, y - s * 0.64, s * 0.45, s * 0.17 * lift); fs("#FFF2B3"); }
  rr(x - s * 0.5, y - s * 0.62, s, s * 0.62, s * 0.1); fs("#D98A3F", "#8A5A2E", lw);
  ctx.fillStyle = "#FFD23F"; ctx.fillRect(x - s * 0.5 + lw, y - s * 0.36, s - lw * 2, s * 0.1);
  rr(x - s * 0.1, y - s * 0.46, s * 0.2, s * 0.24, s * 0.05); fs("#FFD23F", "#8A5A2E", lw * 0.8);
}
// The claim is already saved. One tap on the scene finishes the reveal,
// then a separate tap can dismiss it or put on the Christmas outfit.
const PARCEL_END = 0.91;
function parcel(o, y) {
  if (S.calm || o.t >= PARCEL_END) return 1;
  const age = o.t, chest = o.kind === "chest", big = o.christmas || o.day === 7;
  // Fade the wrapping first, so the reward text never sits over the box.
  const lift = catEase(age - 0.32, 0.26), wrapping = 1 - catEase(age - 0.65, 0.13);
  const reveal = catEase(age - 0.74, PARCEL_END - 0.74);
  if (!wrapping) return reveal;
  const cx = W / 2, bottom = y + 216, shine = catPulse(age - 0.29, 0.58);
  ctx.save();
  ctx.globalAlpha *= wrapping;
  ctx.translate(cx, bottom);
  ctx.rotate(0.10 * Math.sin(age * 32) * catPulse(age, 0.38));
  if (shine) {
    ctx.save();
    ctx.translate(0, -53);
    ctx.globalAlpha *= shine;
    for (let j = 0; j < 12; j++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-9, -87); ctx.lineTo(9, -87);
      ctx.closePath(); fs(j % 2 ? "#FFF3C7" : "#FFE29C");
    }
    oval(0, 0, 57, 57); fs("#FFF5D3");
    ctx.restore();
  }
  oval(0, 2, 53, 7); fs("rgba(140,81,54,0.12)");
  if (chest) drawChest(0, 0, 92, lift);
  else {
    const box = big ? "#FFD23F" : "#FF8FB3", edge = big ? "#B8860B" : "#B02567", silk = big ? "#FF5C8A" : "#FFD23F";
    const untie = catEase(age - 0.12, 0.27);
    rr(-39, -60, 78, 60, 9); fs(box, edge, 4);
    rr(-36, -59, 72, 9 * lift, 4); fs("#FFFBE4");
    ctx.save();
    ctx.translate(-49 * lift, -64 - 29 * lift); ctx.rotate(-lift * 0.63);
    rr(-46, -10, 92, 20, 5); fs(box, edge, 4);
    ctx.restore();
    ctx.fillStyle = silk; ctx.fillRect(-7, -73 + untie * 72, 14, 72 * (1 - untie));
    for (const d of [-1, 1]) {
      ctx.save(); ctx.scale(d, 1);
      const u = untie;
      ctx.globalAlpha *= 1 - lift;
      if (u < 1) {
        oval(16 + 29 * u, -83 + 12 * u, 16 * (1 - u), 9 * (1 - u), -0.48); fs(silk, edge, 3);
      }
      ctx.beginPath(); ctx.moveTo(0, -75 + 60 * u);
      ctx.bezierCurveTo(25, -74 + 60 * u, 44 + 22 * u, -101 + 32 * u, 46 + 38 * u, -71 + 38 * u);
      ctx.lineWidth = 7; ctx.strokeStyle = silk; ctx.lineCap = "round"; ctx.stroke();
      ctx.restore();
    }
  }
  if (lift) {
    const pop = catEase(age - 0.37, 0.24);
    ctx.globalAlpha *= pop;
    if (chest || o.got?.coins) {
      drawCoin(34 * pop, -48 - 34 * pop, 12);
      drawCoin(-20 * pop, -48 - 20 * pop, 10);
    }
    const py = -52 - pop * 68;
    if (o.item || o.christmas) {
      const [kind, id] = o.item || ["hat", "santa"];
      shopArt({ kind, id }, 0, py, 43);
    } else if (o.got?.item) drawThingPreview(roomItem(o.got.item).spot, o.got.item, 0, py, 49);
    else if (o.got?.pu) shopPowerIcon(o.got.pu, 0, py, 1.45);
    else drawCoin(0, py, 19);
    glints(0, -77, 85, 63, age - 0.43, 9, 8);
  }
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= wrapping;
  label("Tap to skip", cx, y + 266, 14, SOFT, 700);
  ctx.restore();
  return reveal;
}

function drawChestCard() {
  const o = overlay;
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.max(220, Math.min(310, W - 40)), ch = 320;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  label(t("chest_title"), W / 2, y + 34, 24, INK, 900);
  fitLabel(t("note_from", o.n + 1, chapterName(o.n)), W / 2, y + 58, 13, cw - 30, SOFT, 800);
  const reveal = parcel(o, y);
  if (!reveal) return;
  ctx.save();
  ctx.globalAlpha *= reveal;
  drawChest(W / 2 - 54, y + 150, 64, true);
  drawCat(W / 2 + 44, y + 128, 70, S.hero, { wake: cardWake(o), still: true, noShadow: true, seed: 5,
    hat: o.item && o.item[0] === "hat" ? o.item[1] : S.hat, neck: o.item && o.item[0] === "neck" ? o.item[1] : S.neck });
  glints(W / 2 + 44, y + 123, 53, 49, o.t - 0.78);
  fitLabel(t("chest_coins", o.coins), W / 2, y + 190, 18, cw - 30, "#B8730A", 800);
  const what = o.item ? t("chest_got", t((o.item[0] === "hat" ? "hat_" : "neck_") + o.item[1])) : t("chest_extra");
  fitLabel(what, W / 2, y + 216, 14, cw - 30, INK, 800);
  pillButton(x + 28, y + ch - 66, cw - 56, 48, t("done"), () => { overlay = null; }, true);
  ctx.restore();
  if (reveal < 1) buttons = [];
}

/* ---------- love notes ----------
   One note per chapter, from js/notes.js. The first time she finishes a chapter it shows
   as she leaves the win card; any finished chapter's note can be read again in the Album. */
const noteText = n => (typeof NOTES !== "undefined" && NOTES[n]) || "You did it. Every cat in this chapter is asleep and happy.";
function openNote(n, then) {
  if (!S.notes.includes(n)) { S.notes = chapList(S.notes.concat([n])); save(); }
  overlay = { kind: "note", t: 0, delay: 0, at: time, n, then: then || null, prev: then ? overlay : null };
  sfx.purr();
}
function closeNote() {
  const o = overlay;
  overlay = o.prev || null;                     // back to the win card first, so "Home" or "Next" act as before
  if (o.then) o.then();
}
function drawNote() {
  const o = overlay;
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.max(220, Math.min(320, W - 40)), lines = wrapLines(noteText(o.n), cw - 48, 18, 700);
  const ch = 150 + lines.length * 26 + 96;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  const beat = S.calm ? 0 : catPulse(o.t - 0.08, 0.41);
  ctx.fillStyle = "#FF5C8A"; drawHeart(W / 2, y + 40, 34 + 6 * beat);
  glints(W / 2, y + 37, 32, 23, o.t - 0.15, 6, 5);
  fitLabel(t("note_title"), W / 2, y + 76, 21, cw - 30, INK, 900);
  fitLabel(t("note_from", o.n + 1, chapterName(o.n)), W / 2, y + 100, 12, cw - 30, SOFT, 800);
  lines.forEach((ln, i) => label(ln, W / 2, y + 140 + i * 26, 18, INK, 700));
  fitLabel(t("note_where"), W / 2, y + ch - 82, 11, cw - 30, SOFT, 700);
  pillButton(x + 28, y + ch - 64, cw - 56, 46, t("done"), closeNote, true);
  if (o.t < 0.3) buttons = [];
}

/* ---------- stickers: 21 things to collect. Each is worked out from what she has done ---------- */
const levelsDone = () => Object.keys(S.stars).length;
const chaptersDone = () => { let n = 0; for (let c = 0; c * CHAPTER_SIZE < LEVELS.length; c++) if (S.stars[c * CHAPTER_SIZE + CHAPTER_SIZE - 1]) n++; return n; };
const perfectCount = () => Object.keys(S.perfect).length;
const STICKERS = [
  { id: "first", icon: "paw", col: "#FF8A1F", name: "First nap", how: "Win your first level", got: () => levelsDone() >= 1 },
  { id: "lv100", icon: "num", num: "100", col: "#3B8BEF", name: "100 levels", how: "Win 100 levels", got: () => levelsDone() >= 100 },
  { id: "lv500", icon: "num", num: "500", col: "#6431BD", name: "500 levels", how: "Win 500 levels", got: () => levelsDone() >= 500 },
  { id: "ch1", icon: "book", col: "#2B8261", name: "Chapter done", how: "Finish a chapter", got: () => chaptersDone() >= 1 },
  { id: "ch10", icon: "num", num: "10", col: "#2B8261", name: "10 chapters", how: "Finish 10 chapters", got: () => chaptersDone() >= 10 },
  { id: "stars500", icon: "star", col: "#D9920C", name: "500 stars", how: "Collect 500 stars", got: () => totalStars() >= 500 },
  { id: "cats500", icon: "cat", col: "#FF8A1F", name: "500 cats", how: "Tuck in 500 cats", got: () => S.stats.cats >= 500 },
  { id: "cats2500", icon: "cat", col: "#B4296B", name: "2500 cats", how: "Tuck in 2500 cats", got: () => S.stats.cats >= 2500 },
  { id: "perfect10", icon: "stamp", col: "#FF5C8A", name: "10 perfect", how: "10 perfect levels: 3 stars, no powerups", got: () => perfectCount() >= 10 },
  { id: "perfect50", icon: "stamp", col: "#B8234F", name: "50 perfect", how: "50 perfect levels: 3 stars, no powerups", got: () => perfectCount() >= 50 },
  { id: "streak3", icon: "moon", col: "#4450B8", name: "3 day streak", how: "Play the daily nap 3 days in a row", got: () => S.stats.best >= 3 },
  { id: "streak7", icon: "moon", col: "#2A337F", name: "7 day streak", how: "Play the daily nap 7 days in a row", got: () => S.stats.best >= 7 },
  { id: "room1", icon: "heart", col: "#FF5C8A", name: "First decor", how: "Buy your first room thing", got: () => S.room.own.length >= 1 },
  { id: "room25", icon: "heart", col: "#C2456E", name: "Cozy home", how: "Own 25 room things", got: () => S.room.own.length >= 25 },
  { id: "kitchen", icon: "fish", col: "#3B8BEF", name: "Kitchen", how: "Pass level 250 to open the Kitchen", got: () => roomOpen(1) },
  { id: "garden", icon: "leaf", col: "#37843A", name: "Garden", how: "Pass level 700 to open the Garden", got: () => roomOpen(2) },
  { id: "allcats", icon: "cat2", col: "#17AFA6", name: "Every cat", how: "Open every cat in My cat", got: () => HEROES.every(catOpen) },
  { id: "outfit", icon: "crown", col: "#D9920C", name: "Dressed up", how: "Get your first hat or neck thing", got: () => S.hats.length + S.necks.length >= 1 },
  { id: "chest", icon: "chest", col: "#B5652A", name: "Treasure", how: "Open a chapter chest: 3 stars on all 25 levels", got: () => S.chests.length >= 1 },
  { id: "giftweek", icon: "gift", col: "#FF7EB6", name: "Gift week", how: "Win the Daily nap on 7 days to fill a gift week", got: () => S.gift.weeks >= 1 },
  { id: "roll", icon: "roll", col: "#E0732A", name: "On a roll", how: "3 perfect levels in a row: 3 stars, no powerups", got: () => S.rollBest >= 3 },
];
// A round sticker. Not earned yet: a grey outline only.
function drawSticker(st, x, y, r, got) {
  const ink = got ? "#FFFFFF" : "#B5BDD3";
  if (got) { oval(x, y + 2, r, r); ctx.fillStyle = "rgba(20, 28, 90, 0.2)"; ctx.fill(); oval(x, y, r, r); ctx.fillStyle = st.col; ctx.fill(); oval(x, y, r - 3, r - 3); ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2; ctx.stroke(); }
  else { ctx.setLineDash([4, 4]); oval(x, y, r, r); ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke(); ctx.setLineDash([]); }
  ctx.fillStyle = ink; ctx.strokeStyle = ink;
  const k = r / 26;
  if (st.icon === "paw" || st.icon === "stamp") paw(x, y, 22 * k);
  else if (st.icon === "roll") for (let i = 0; i < 3; i++) paw(x + (i - 1) * 11 * k, y + (1 - i) * 6 * k, 11 * k);   // three little paws in a row
  else if (st.icon === "num") label(st.num, x, y + 1, Math.round((st.num.length > 2 ? 17 : 21) * k), ink, 900);
  else if (st.icon === "star") { starPath(x, y, 15 * k); ctx.fill(); }
  else if (st.icon === "heart") drawHeart(x, y + 2 * k, 30 * k);
  else if (st.icon === "moon") { ctx.beginPath(); ctx.arc(x, y, 13 * k, 0.6, Math.PI * 2 - 0.6); ctx.arc(x + 6.5 * k, y, 8.5 * k, -1.049, 1.049, true); ctx.closePath(); ctx.fill(); }
  else if (st.icon === "fish") { fishShape(x - 3 * k, y, 10 * k, 1); ctx.fill(); }
  else if (st.icon === "leaf") { ctx.save(); ctx.translate(x, y); drawMotif("leaf", 12 * k); ctx.restore(); }
  else if (st.icon === "book") { rr(x - 13 * k, y - 10 * k, 12 * k, 20 * k, 2); ctx.fill(); rr(x + 1 * k, y - 10 * k, 12 * k, 20 * k, 2); ctx.fill(); }
  else if (st.icon === "crown") { if (got) drawHat("crown", x, y + 14 * k, 14 * k); else { poly([[x - 11 * k, y + 7 * k], [x - 12 * k, y - 8 * k], [x - 5 * k, y], [x, y - 11 * k], [x + 5 * k, y], [x + 12 * k, y - 8 * k], [x + 11 * k, y + 7 * k]]); ctx.fill(); } }
  else if (st.icon === "chest") { if (got) drawChest(x, y + 11 * k, 26 * k, false); else { rr(x - 13 * k, y - 8 * k, 26 * k, 18 * k, 3); ctx.stroke(); } }
  else if (st.icon === "gift") { if (got) drawPresent(x, y + 11 * k, 22 * k, false); else { rr(x - 11 * k, y - 6 * k, 22 * k, 16 * k, 3); ctx.stroke(); } }
  else if (got) drawCat(x, y + 4 * k, 34 * k, st.icon === "cat2" ? "z" : "o", { wake: 0, still: true, noShadow: true, seed: 2 });
  else { oval(x, y + 3 * k, 12 * k, 9 * k); ctx.fill(); }
}

/* ---------- the Album screen ----------
   Two tabs. Chapters: a card for each chapter, its picture with the first line of its love
   note under it (tap to read the whole note; a small heart means not read yet). Stickers: the
   stickers, the twists she has met in a row above them, and her stats in a small block below. */
let albumTab = "chapters", albumPage = 0;
// Reveal each earned sticker once per session, when its page is visible.
const stickerAt = new Map();
function openAlbum() { albumTab = "chapters"; albumPage = 0; go("album"); }
// One painted chapter picture: her cat asleep on a cushion, in that chapter's colors.
function drawChapterCard(n, x, y, w, h, done) {
  if (!done) {
    rr(x, y, w, h, 14); ctx.fillStyle = "rgba(255, 255, 255, 0.45)"; ctx.fill();
    ctx.setLineDash([5, 5]); rr(x, y, w, h, 14); ctx.strokeStyle = "#B5BDD3"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    label(String(n + 1), x + w / 2, y + h * 0.5, Math.round(Math.min(w * 0.26, h * 0.4)), "#9AA3CC", 900);
    return;
  }
  const lk = lookFor(n), m = Math.min(w, h * 1.15);                    // the cat and cushion fit a wide card too
  ctx.save(); rr(x, y, w, h, 14); ctx.clip();
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = roomShade(0, h, lk.bg[0], lk.bg[1]); ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.fillStyle = ctx.strokeStyle = "rgba(255, 255, 255, 0.55)"; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [u, v, k] of [[0.16, 0.22, 0.09], [0.84, 0.3, 0.07], [0.68, 0.12, 0.05]]) { ctx.save(); ctx.translate(x + w * u, y + h * v); drawMotif(lk.motif, m * k); ctx.restore(); }
  oval(x + w / 2, y + h * 0.8, m * 0.4, h * 0.13); ctx.fillStyle = lk.trayDark; ctx.fill();         // a cushion in the chapter's colors
  oval(x + w / 2, y + h * 0.77, m * 0.36, h * 0.11); ctx.fillStyle = lk.tray; ctx.fill();
  const [cat, , hat, neck] = S.mem[n] || [S.hero, "", S.hat, S.neck];
  drawCat(x + w / 2, y + h * 0.6, m * 0.6, cat, { wake: 0, still: true, noShadow: true, seed: n, hat, neck });
  ctx.restore();
  rr(x, y, w, h, 14); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3; ctx.stroke();
  if (!S.notes.includes(n)) { ctx.fillStyle = "#FF5C8A"; drawHeart(x + w - 13, y + 15, 16); }     // a note not read yet
}
// A paged grid: works out how many fit, draws the page arrows, and calls "cellAt" for each.
// "extra" pages (after the grid's own) are drawn by the caller; returns { pages, onExtra }.
function albumGrid(count, colsN, cw, chh, gap, top, bottom, cellAt, extra) {
  const rowsN = Math.max(1, Math.floor((bottom - top - 50 + gap) / (chh + gap))), per = colsN * rowsN;
  const gridPages = Math.max(1, Math.ceil(count / per)), pages = gridPages + (extra || 0);
  albumPage = Math.max(0, Math.min(pages - 1, albumPage));
  const gw = colsN * cw + (colsN - 1) * gap, x0 = (W - gw) / 2;
  if (albumPage < gridPages) for (let i = 0; i < per; i++) {
    const n = albumPage * per + i;
    if (n >= count) break;
    cellAt(n, x0 + (i % colsN) * (cw + gap), top + Math.floor(i / colsN) * (chh + gap));
  }
  if (pages > 1) {
    const py = Math.max(top, Math.min(bottom - 44, top + rowsN * (chh + gap) + 2));
    roundButton(W / 2 - 96, py, 40, "back", () => { albumPage--; }, { dim: albumPage === 0 });
    roundButton(W / 2 + 56, py, 40, "fwd", () => { albumPage++; }, { dim: albumPage >= pages - 1 });
    label(t("page_of", albumPage + 1, pages), W / 2, py + 20, 14, INK, 800);
  }
  return { pages, onExtra: albumPage >= gridPages };
}
const chapterCount = () => Math.min(MAX_CHAPTERS, Math.ceil(LEVELS.length / CHAPTER_SIZE));
const chapterDone = n => !!S.stars[n * CHAPTER_SIZE + CHAPTER_SIZE - 1];
// The Chapters tab: each chapter's picture, and the first line of its love note under it.
function drawAlbumChapters(top, bottom) {
  const count = chapterCount();
  let open = 0; for (let n = 0; n < count; n++) if (chapterDone(n)) open++;
  fitLabel(open ? t("notes_count", open, count) : t("notes_none"), W / 2, top + 6, 13, W - 40, SOFT, 800);
  const gap = 10, colsN = Math.max(2, Math.min(4, Math.floor((W - 32 + gap) / (150 + gap))));
  const cw = Math.max(60, Math.min(180, (W - 32 - gap * (colsN - 1)) / colsN)), ph = Math.round(cw * 0.46);
  const chh = ph + 38 + (Object.keys(S.mem).length ? 16 : 0);
  albumGrid(count, colsN, cw, chh, gap, top + 22, bottom, (n, x, y) => {
    const done = chapterDone(n);
    drawChapterCard(n, x, y, cw, ph, done);
    fitLabel(t("note_from", n + 1, chapterName(n)), x + cw / 2, y + ph + 11, 11, cw - 4, SOFT, 800);
    if (done) {
      const lines = wrapLines(noteText(n), cw - 6, 13, 700);
      fitLabel(lines.length > 1 ? lines[0].replace(/[.,!?;:]+$/, "") + "..." : lines[0],x + cw / 2, y + ph + 28, 13, cw - 4, INK, 700);
      if (S.mem[n]) fitLabel(t("finished_with", S.mem[n][1]), x + cw / 2, y + ph + 44, 12, cw - 4, INK, 700);
    }
    const ready = done && chestReady(n);
    buttons.push({ x, y, w: cw, h: chh, onTap: () => { if (done) openNote(n); else { toast(t("pic_locked", n + 1)); sfx.no(); } } });
    if (ready) {
      const cx = x + cw - 23, cy = y + ph - 22;
      oval(cx, cy, 20, 20); fs("#FFF3C4", "#FFFFFF", 2);
      drawChest(cx, cy + 11, 28, false);
      buttons.push({ x: cx - 22, y: cy - 22, w: 44, h: 44, onTap: () => openChest(n) });
    }
  });
}
// Her stats in a small block: two columns of four.
const STATS_ROW = 22;
function drawStatsBlock(y) {
  const secs = Math.floor(S.stats.time), hrs = Math.floor(secs / 3600), mins = Math.floor((secs % 3600) / 60);
  const rows = [["st_levels", levelsDone()], ["st_stars", totalStars()], ["st_cats", S.stats.cats], ["st_perfect", perfectCount()],
    ["st_chapters", chaptersDone()], ["st_streak", S.stats.best], ["st_gifts", S.stats.gifts], ["st_time", hrs ? t("time_hm", hrs, mins) : t("time_m", mins)]];
  const rw = Math.max(200, Math.min(380, W - 24)), rx = (W - rw) / 2, half = rw / 2, h = 4 * STATS_ROW + 14;
  rr(rx, y + 3, rw, h, 16); ctx.fillStyle = "#8FB4E3"; ctx.fill();
  rr(rx, y, rw, h, 16); ctx.fillStyle = "#FFFFFF"; ctx.fill();
  ctx.fillStyle = "#EEF3FF"; ctx.fillRect(rx + half - 0.75, y + 10, 1.5, h - 20);
  rows.forEach(([key, val], i) => {
    const col = i % 2, cx = rx + col * half, cy = y + 7 + Math.floor(i / 2) * STATS_ROW + STATS_ROW / 2;
    ctx.font = `900 13px ${FONT}`;
    const vw = Math.min(half * 0.45, ctx.measureText(String(val)).width);
    leftLabel(t(key), cx + 12, cy, 12, Math.max(20, half - vw - 30), INK);
    fitLabel(String(val), cx + half - 12 - vw / 2, cy, 13, half * 0.45, "#9C3A00", 900);
  });
  return h;
}
const statsBlockH = () => 4 * STATS_ROW + 14;
// The Stickers tab: the twists she has met, the stickers, and her stats. When it all fits it is
// one page; on a smaller screen the stickers are paged and the stats get the last page.
function drawAlbumStickers(top, bottom) {
  const met = TWISTS.map((_, i) => i).filter(i => S.twists.includes(i));
  const perRow = Math.max(1, Math.floor((W - 12) / 44)), size = Math.min(50, (W - 12) / Math.max(1, Math.min(perRow, met.length)));
  fitLabel(met.length ? t("twists_met") : t("twists_none"), W / 2, top + 6, 13, W - 32, SOFT, 800);
  met.forEach((i, j) => {
    const row = Math.floor(j / perRow), count = Math.min(perRow, met.length - row * perRow);
    const tx = W / 2 + (j % perRow - (count - 1) / 2) * size, y = top + 18 + row * size;
    drawTwistPic(TWISTS[i][1], tx, y + size / 2, size - 6);
    buttons.push({ x: tx - size / 2, y, w: size, h: size, onTap: () => { overlay = { kind: "twist", tw: i, t: 1, delay: 0, at: time }; } });
  });
  const colsN = W >= 560 ? 7 : W >= 340 ? 5 : 4, gap = 8;
  const cw = Math.max(52, Math.min(84, (W - 24 - gap * (colsN - 1)) / colsN)), chh = cw * 0.68 + 20;
  const gTop = top + 24 + Math.ceil(met.length / perRow) * size, rowsAll = Math.ceil(STICKERS.length / colsN);
  const gridH = rowsAll * chh + (rowsAll - 1) * gap, statsH = statsBlockH();
  let arrival = 0;
  const sticker = (n, x, y) => {
    const st = STICKERS[n], got = st.got(), r = cw * 0.3;
    const cx = x + cw / 2, cy = y + r + 3;
    if (got && !stickerAt.has(n)) stickerAt.set(n, time + 0.022 * arrival++);
    const age = time - stickerAt.get(n);
    ctx.save();
    if (got && age < 0.55) {
      animateUntil(stickerAt.get(n) + 0.55);
      ctx.globalAlpha *= catEase(age, 0.18);
      if (!S.calm) scaleAt(cx, cy, 0.55 + 0.45 * easeOutBack(clamp01(age / 0.26)));
      glints(cx, cy, r + 5, r + 5, age - 0.13, 5, 4);
    }
    drawSticker(st, cx, cy, r, got);
    ctx.restore();
    fitLabel(st.name, x + cw / 2, y + r * 2 + 13, 11, cw - 2, got ? INK : SOFT, 800);
    buttons.push({ x, y, w: cw, h: chh, onTap: () => toast(st.name + ": " + st.how) });
  };
  if (gTop + gridH + 12 + statsH <= bottom) {                // everything on one page
    albumPage = 0;
    const gw = colsN * cw + (colsN - 1) * gap, x0 = (W - gw) / 2;
    STICKERS.forEach((_, n) => sticker(n, x0 + (n % colsN) * (cw + gap), gTop + Math.floor(n / colsN) * (chh + gap)));
    drawStatsBlock(Math.max(gTop + gridH + 12, bottom - statsH - 4));
    return;
  }
  const grid = albumGrid(STICKERS.length, colsN, cw, chh, gap, gTop, bottom, sticker, 1);
  if (grid.onExtra) {                                       // the last page: her stats
    label(t("stats_title"), W / 2, gTop + 8, 15, INK, 900);
    drawStatsBlock(gTop + 22);
  }
}
function drawAlbum() {
  starPill(W - 16 - 86, topY + 11);
  fitLabel(t("album"), W / 2, topY + 28, 26, W - 2 * 108, INK, 900);
  if (albumTab !== "chapters" && albumTab !== "stickers") albumTab = albumTab === "stats" ? "stickers" : "chapters";   // the old tab names
  const tabs = ["chapters", "stickers"], tw = Math.max(80, Math.min(140, (W - 32 - 8) / 2));
  tabs.forEach((id, i) => pillButton(W / 2 + (i - 0.5) * (tw + 8) - tw / 2, topY + 52, tw, 40, t("tab_" + id), () => { if (albumTab !== id) { albumTab = id; albumPage = 0; } },
    albumTab === id, { fill: "#FFFFFF", text: 0.38 }));
  const top = topY + 104, bottom = tabTop() - 8;
  if (albumTab === "chapters") drawAlbumChapters(top, bottom);
  else drawAlbumStickers(top, bottom);
}
