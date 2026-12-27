"use strict";
/* ==================================================================
   DROP THE BEAN - album: chapter chests, love notes, and the Album tab
   with Notes, Stickers and Stats.
=================================================================== */

Object.assign(WORDS.en, {
  notes_none: "Clear a chapter’s last bed to unlock a note.", pic_locked: "Clear level {0} to unlock this note.",
  open_chest: "Chest", chest_coins: "+{0} coins", chest_extra: "Every outfit is yours, so: extra coins!",
  st_levels: "Levels done", st_stars: "Stars", st_cats: "Cats tucked in", st_perfect: "Perfect levels", st_best: "Best chain", st_run: "Best perfect run", st_chapters: "Chapters done",
  st_streak: "Best daily streak", st_gifts: "Gifts opened", st_time: "Time played", stats_title: "My stats",
  time_hm: "{0} h {1} min", time_m: "{0} min", finished_with: "Finished with {0}",
});

/* ---------- wrapping words into lines ---------- */
function wrapLines(text, maxW, size, weight) {
  ctx.font = `${weight || 700} ${readingSize(size)}px ${FONT}`;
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
   Opening it (once) gives coins and a hat or neckwear she does not own yet, in order.
   With every outfit already hers, it gives extra coins instead. */
const CHEST_COINS = 300, CHEST_EXTRA = 500;
function chapterDone(n, required = 1) {
  const end = (n + 1) * CHAPTER_SIZE;
  if (end > LEVELS.length) return false;
  for (let i = n * CHAPTER_SIZE; i < end; i++) if ((S.stars[i] || 0) < required) return false;
  return true;
}
const chapterFull = n => chapterDone(n, 3);
const chestReady = n => chapterFull(n) && !S.chests.includes(n);
function openChest(n) {
  if (!chestReady(n) || overlay) return;
  const left = HATS.filter(h => !S.hats.includes(h.id)).map(h => ["hat", h.id]).concat(NECKS.filter(q => !S.necks.includes(q.id)).map(q => ["neck", q.id]));
  const item = left[0] || null;
  const coins = CHEST_COINS + (item ? 0 : CHEST_EXTRA);
  overlay = { kind: "treasure", t: 0, delay: 0, n, coins, item };
  buttons = [];
}
function claimChest(o) {
  if (overlay !== o || o.kind !== "treasure" || !chestReady(o.n)) return;
  const { n, coins, item } = o;
  if (item && S[item[0] + "s"].includes(item[1])) { overlay = null; openChest(n); return; }
  if (item) (item[0] === "hat" ? S.hats : S.necks).push(item[1]);
  S.coins += coins;
  S.chests = chapList(S.chests.concat([n]));
  save();
  sfx.magic();
  overlay = { kind: "chest", t: 0, delay: 0, at: time, n, coins, item };
}
// The rear seam is fixed. Project the front edge through the hinge angle.
// As it passes edge-on the gold shell gives way to the lining.
function drawChest(x, y, s, open, contents) {
  const lw = Math.max(1.5, s * 0.05), edge = "#8A5027";
  const theta = Number(open) * 1.94, hinge = y - 0.75 * s;
  const front = hinge + s * (0.15 * Math.cos(theta) - 0.42 * Math.sin(theta));
  const depth = front - hinge, half = s * (0.44 + 0.06 * Math.cos(theta));
  ctx.save();
  ctx.lineJoin = "round";
  // The cavity and both hinge pins sit behind the moving prize.
  rr(x - s * 0.47, hinge, s * 0.94, s * 0.28, s * 0.07); fs("#874628", edge, lw);
  oval(x, y - s * 0.635, s * 0.42, s * 0.08); fs("#FFDA83");
  ctx.save(); ctx.translate(x, hinge);
  ctx.beginPath(); ctx.moveTo(-s * 0.44, 0); ctx.lineTo(-half, depth);
  ctx.quadraticCurveTo(0, depth - s * 0.30 * Math.cos(theta * 0.8), half, depth);
  ctx.lineTo(s * 0.44, 0); ctx.closePath(); fs("#EDA54E", edge, lw);
  if (depth < -s * 0.06) {
    rr(-half * 0.84, depth * 0.91, half * 1.68, -depth * 0.81, -depth * 0.17); fs("#A75134", "#FFD376", lw * 0.63);
    oval(0, depth * 0.5, s * 0.07, -depth * 0.15); fs("#F6B65E");
  }
  ctx.restore();
  if (contents) contents();
  rr(x - s * 0.5, y - s * 0.60, s, s * 0.60, s * 0.1); fs("#D98A3F", edge, lw);
  ctx.fillStyle = "#FFD45D";
  for (const d of [-1, 1]) ctx.fillRect(x + d * s * 0.33 - s * 0.04, y - s * 0.57, s * 0.08, s * 0.54);
  rr(x - s * 0.49, y - s * 0.60, s * 0.98, s * 0.10, s * 0.04); fs("#FFCD69", edge, lw * 0.55);
  rr(x - s * 0.11, y - s * 0.51, s * 0.22, s * 0.24, s * 0.05); fs("#FFD23F", edge, lw * 0.7);
  oval(x, y - s * 0.40, s * 0.035, s * 0.05); fs(edge);
  ctx.restore();
}
function giftBox(age, big, contents) {
  const box = big ? "#FFD23F" : "#FF8FB3", edge = big ? "#B8860B" : "#B02567", silk = big ? "#FF5C8A" : "#FFD23F";
  const u = clamp01((age - 0.15) / 0.40), release = easeInOutSine((age - 0.08) / 0.29);
  const bounce = catPulse(age - 0.55, 0.14);
  ctx.save();
  ctx.translate(-89 * easeInOutSine(u), -64 + 53 * u - 61 * arcHeight(u) - 5 * bounce);
  ctx.rotate(-0.55 * Math.sin(Math.PI * u) - 0.06 * bounce);
  rr(-43, -10, 86, 20, 5); fs(box, edge, 4);
  for (const d of [-1, 1]) {
    ctx.save(); ctx.scale(d, 1);
    oval(14 + 6 * release, -17 + 14 * release, 15, 9 - 6 * release, -0.48 * (1 - release)); fs(silk, edge, 2);
    ctx.restore();
  }
  ctx.restore();
  rr(-39, -60, 78, 19, 8); fs("#FFF1BD", edge, 3);
  contents();
  rr(-39, -55, 78, 55, 8); fs(box, edge, 4);
  ctx.fillStyle = silk; ctx.fillRect(-7, -55 + release * 54, 14, 54 * (1 - release));
  for (const d of [-1, 1]) {
    ctx.save(); ctx.scale(d, 1);
    ctx.beginPath(); ctx.moveTo(0, -55 + 54 * release);
    ctx.bezierCurveTo(10, -55 + 54 * release, 35 + 12 * release, -72 + 66 * release, 39 + 23 * release, -54 + 58 * release);
    ctx.lineWidth = 5; ctx.strokeStyle = silk; ctx.lineCap = "round"; ctx.stroke();
    ctx.restore();
  }
}

const PARCEL_START = 0.18, PARCEL_END = PARCEL_START + REWARD_END;
function parcelPrizes(o) {
  if (o.christmas) return [["hat", "santa", 0, 88], ["neck", "sweater", 0, 156]];
  if (o.kind === "chest") return [["coin", "", -54, 190], ...(o.item ? [[...o.item, 44, o.item[0] === "hat" ? 99 : 140]] : [])];
  const g = o.got, slots = [];
  if (g.item) slots.push(["room", g.item, g.pu ? 14 : 40, 116]);
  if (g.pu) slots.push(["pu", g.pu, g.item ? 78 : 40, 116]);
  if (g.coins) slots.push(["coin", "", slots.length ? -54 : 40, slots.length ? 170 : 116]);
  return slots;
}
// Draw the destination first and hand the very same picture to its slot
// at impact. Only the wrapping dissolves during the flight.
function parcel(o, y, destination) {
  const age = S.calm ? PARCEL_END : o.t, t = age - PARCEL_START;
  const beat = rewardBeat(t), cx = W / 2, chest = o.kind === "chest";
  const prizes = parcelPrizes(o), wrap = 1 - easeInOutSine((t - 0.37) / 0.21);
  if (wrap < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - wrap;
    destination(beat);
    ctx.restore();
    if (!beat.landed) buttons = [];
  }
  if (beat.landed) {
    for (const [, , x, dy] of prizes) glints(cx + x, y + dy, 35, 21, t - REWARD_LAND, 5, 5, 0.20);
    return;
  }
  const squeeze = catPulse(age, 0.15), lift = easeInOutSine((t - 0.06) / 0.18);
  ctx.save();
  ctx.translate(cx, y + 218);
  ctx.scale(1 + squeeze * 0.06, 1 - squeeze * 0.1);
  const contents = () => {
    if (!lift) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(-144, -170, 288, 115 + 75 * beat.u); ctx.clip();
    prizes.forEach(([kind, id, x, dy], i) => {
      const side = i - (prizes.length - 1) / 2;
      const px = lerp(side * 39 * lift, x, beat.u);
      const py = lerp(-24 - 78 * lift + Math.abs(side) * 5, dy - 218, beat.u) - 16 * beat.arc;
      const base = prizes.length > 1 ? 34 : 42;
      const size = lerp(base, kind === "room" || kind === "pu" ? 46 : base, beat.u) * beat.scale;
      if (kind === "coin") drawCoin(px, py, lerp(size * 0.39, dy > 160 ? 10 : 18, beat.u));
      else shopArt({ kind, id, item: kind === "room" ? roomItem(id) : null }, px, py, size);
    });
    ctx.restore();
  };
  if (wrap) {
    const opacity = ctx.globalAlpha;
    ctx.save(); ctx.globalAlpha *= wrap;
    ctx.save(); ctx.globalAlpha *= catPulse(age - 0.15, 0.50);
    glow(0, -82, 88, "#FFCE64"); ctx.restore();
    oval(0, 2, 53, 7); fs("rgba(140,81,54,0.12)");
    // Compensate for the wrapping fade while drawing the prize layer.
    const inside = () => { ctx.save(); ctx.globalAlpha = opacity; contents(); ctx.restore(); };
    if (chest) drawChest(0, 0, 92, easeInOutSine((age - 0.15) / 0.30), inside);
    else giftBox(age, o.christmas || o.day === 7, inside);
    ctx.restore();
    glints(0, -95, 64, 29, t - 0.20, 7, 6);
  } else contents();
  ctx.restore();
}
function rewardLabel(text, x, y, w, color = INK, size = 14) {
  const lines = twoLines(text, w);
  const height = lines.length > 1 ? 16 + 2 * S.textSize : size;
  lines.forEach((line, i) => fitLabel(line, x, y + (i - (lines.length - 1) / 2) * height, lines.length > 1 ? 14 : size, w, color, 800));
}
function drawChestCard() {
  const o = overlay, cx = W / 2;
  buttons = [];
  const cw = Math.max(220, Math.min(310, W - 40)), ch = 320;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 70);
  label(t("chest_title"), cx, y + 34, 24, INK, 900);
  fitLabel(t("note_from", o.n + 1, chapterTitle(o.n)), cx, y + 58, 14, cw - 30, SOFT, 800);
  if (o.kind === "treasure") {
    drawChest(cx, y + 154, 70, false);
    fitLabel(t("chest_coins", o.coins), cx, y + 189, 19, cw - 32, "#914B10", 800);
    if (o.item) rewardLabel(t("chest_got", t(o.item.join("_"))), cx, y + 221, cw - 30);
    const foot = y + ch - 66 - cardFoot(), w = (cw - 42) / 2;
    pillButton(x + 16, foot, w, 48, t("buy_no"), () => { overlay = null; }, false);
    pillButton(cx + 5, foot, w, 48, "Open chest", () => claimChest(o), true);
    if (o.t < .3) buttons = [];
    return;
  }
  parcel(o, y, beat => {
    drawChest(cx - 54, y + 156, 62, true);
    const item = beat.landed && o.item;
    drawCat(cx + 44, y + 128, 70 * beat.scale, S.hero, { wake: cardWake(o), still: true, noShadow: true, seed: 5,
      hat: item && item[0] === "hat" ? item[1] : S.hat, neck: item && item[0] === "neck" ? item[1] : S.neck });
    if (beat.landed) {
      drawCoin(cx - 54, y + 190, 10 * beat.scale);
      fitLabel(t("chest_coins", o.coins), cx + 10, y + 190, 18 * beat.scale, cw - 60, "#A95E09", 800);
      const what = item ? t("chest_got", t(item[0] + "_" + item[1])) : t("chest_extra");
      rewardLabel(what, cx, y + 222, cw - 30);
    }
  });
  const foot = y + ch - 66 - cardFoot();
  if (S.calm || o.t >= PARCEL_START + REWARD_LAND)
    pillButton(x + 28, foot, cw - 56, 48, t("done"), () => { overlay = null; }, true);
}

/* ---------- love notes ----------
   One note per chapter, from js/notes.js. The first time she clears its last bed it shows
   as she leaves the win card; any unlocked note can be read again in the Album. */
const noteText = n => (typeof NOTES !== "undefined" && NOTES[n]) || "You did it. Time for a little nap together.";
function openNote(n, then) {
  const fresh = !S.notes.includes(n);
  if (fresh) { S.notes = chapList(S.notes.concat([n])); save(); }
  overlay = { kind: "note", fresh, t: 0, delay: 0, at: time, n, then: then || null, prev: then ? overlay : null };
  sfx.purr();
}
function closeNote() {
  const o = overlay;
  overlay = o.prev || null;                     // back to the win card first, so "Home" or "Next" act as before
  if (o.then) o.then();
}
function envelope(x, y, w) {
  ctx.save(); ctx.translate(x, y); ctx.scale(w / 24, w / 24);
  rr(-12, -9, 24, 18, 4); fs("#FFE8CE", "#A33960", 2);
  line([[-11, -6], [0, 2], [11, -6]], "#B34063", 2);
  oval(0, 2, 3, 3); fs("#E65376");
  ctx.restore();
}
function drawNote() {
  const o = overlay;
  buttons = [];
  const compact = W > H && H < 460;
  const cw = Math.max(220, Math.min(compact ? 510 : 320, W - 40)), lines = wrapLines(noteText(o.n), cw - 48, 18, 700);
  const ch = 150 + lines.length * 26 + 96;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 70);
  const beat = rewardBeat(o.fresh ? o.t : REWARD_END);
  const hx = W / 2 - 66 * (1 - beat.u), hy = y + 40 - beat.arc * 12;
  envelope(hx, hy, 34 * beat.scale);
  if (o.fresh) {
    glints(hx, hy, 29, 16, o.t - 0.21, 5, 5);
    glints(hx, hy, 29, 16, o.t - REWARD_LAND, 6, 5, 0.20);
  }
  fitLabel(t("note_title"), W / 2, y + 76, 21, cw - 30, INK, 900);
  fitLabel(t("note_from", o.n + 1, chapterTitle(o.n)), W / 2, y + 100, 12, cw - 30, SOFT, 800);
  lines.forEach((ln, i) => label(ln, W / 2, y + 140 + i * 26, 18, INK, 700));
  fitLabel(t("note_where"), W / 2, y + ch - 82, 11, cw - 30, SOFT, 700);
  pillButton(x + 28, y + ch - 64 - cardFoot(), cw - 56, 46, t("done"), closeNote, true);
  if (o.t < 0.3) buttons = [];
}

/* ---------- stickers: 21 things to collect. Each is worked out from what she has done ---------- */
const levelsDone = () => Object.keys(S.stars).length;
const chaptersDone = () => { let n = 0; for (let c = 0; c * CHAPTER_SIZE < LEVELS.length; c++) if (chapterDone(c)) n++; return n; };
const chapterSticker = n => S.legacyChapterStickers >= n || chaptersDone() >= n;
const perfectCount = () => Object.keys(S.perfect).length;
const STICKERS = [
  { id: "first", icon: "paw", col: "#FF8A1F", name: "First nap", how: "Win your first level", got: () => levelsDone() >= 1 },
  { id: "lv100", icon: "num", num: "100", col: "#3B8BEF", name: "100 levels", how: "Win 100 levels", got: () => levelsDone() >= 100 },
  { id: "lv500", icon: "num", num: "500", col: "#6431BD", name: "500 levels", how: "Win 500 levels", got: () => levelsDone() >= 500 },
  { id: "ch1", icon: "book", col: "#2B8261", name: "Chapter done", how: "Finish a chapter", got: () => chapterSticker(1) },
  { id: "ch10", icon: "num", num: "10", col: "#2B8261", name: "10 chapters", how: "Finish 10 chapters", got: () => chapterSticker(10) },
  { id: "stars500", icon: "star", col: "#D9920C", name: "500 stars", how: "Collect 500 stars", got: () => totalStars() >= 500 },
  { id: "cats500", icon: "cat", col: "#FF8A1F", name: "500 cats", how: "Tuck in 500 cats", got: () => S.stats.cats >= 500 },
  { id: "cats2500", icon: "cat", col: "#B4296B", name: "2500 cats", how: "Tuck in 2500 cats", got: () => S.stats.cats >= 2500 },
  { id: "perfect10", icon: "stamp", col: "#FF5C8A", name: "10 perfect", how: "Get 3 stars without helpers on 10 levels", got: () => perfectCount() >= 10 },
  { id: "perfect50", icon: "stamp", col: "#B8234F", name: "50 perfect", how: "Get 3 stars without helpers on 50 levels", got: () => perfectCount() >= 50 },
  { id: "streak3", icon: "moon", col: "#4450B8", name: "3-day streak", how: "Win the Daily nap 3 days in a row", got: () => S.stats.best >= 3 },
  { id: "streak7", icon: "moon", col: "#2A337F", name: "7-day streak", how: "Win the Daily nap 7 days in a row", got: () => S.stats.best >= 7 },
  { id: "room1", icon: "heart", col: "#FF5C8A", name: "First decor", how: "Buy your first room thing", got: () => S.room.own.length >= 1 },
  { id: "room25", icon: "heart", col: "#C2456E", name: "Cozy home", how: "Own 25 room things", got: () => S.room.own.length >= 25 },
  { id: "kitchen", icon: "fish", col: "#3B8BEF", name: "Kitchen", how: "Pass level 250 to open the Kitchen", got: () => roomOpen(1) },
  { id: "garden", icon: "leaf", col: "#37843A", name: "Garden", how: "Pass level 700 to open the Garden", got: () => roomOpen(2) },
  { id: "allcats", icon: "cat2", col: "#17AFA6", name: "Every cat", how: "Open every cat in My cat", got: () => HEROES.every(catOpen) },
  { id: "outfit", icon: "crown", col: "#D9920C", name: "Dressed up", how: "Get your first hat or neckwear", got: () => S.hats.length + S.necks.length >= 1 },
  { id: "chest", icon: "chest", col: "#B5652A", name: "Treasure", how: "Open a chapter chest: 3 stars on all 25 levels", got: () => S.chests.length >= 1 },
  { id: "giftweek", icon: "gift", col: "#FF7EB6", name: "Gift week", how: "Win the Daily nap on 7 days to fill a gift week", got: () => S.gift.weeks >= 1 },
  { id: "roll", icon: "roll", col: "#E0732A", name: "On a roll", how: "Get 3 stars without helpers 3 times in a row", got: () => S.rollBest >= 3 },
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
const stickerAt = new Map(), ownedStickers = new Set();
let stickerEnd = 0;
const stickerPlaying = () => screen === "album" && albumTab === "stickers" && time < stickerEnd;
function clearStickerTip() {
  if (toastMsg?.next?.sticker) delete toastMsg.next;
  if (toastMsg?.sticker) dismissToast();
}
function finishStickers() {
  if (stickerEnd) for (const n of stickerAt.keys()) stickerAt.set(n, -Infinity);
  stickerEnd = 0;
}
function openAlbum() { albumTab = "chapters"; albumPage = -1; go("album"); }
function latestNote() {
  let latest = 0;
  for (let i = chapterCount() - 1; i >= 0; i--) if (noteUnlocked(i)) {
    if (!S.notes.includes(i)) return i;
    latest = Math.max(i, latest);
  }
  return latest;
}
// One painted chapter picture: her cat asleep on a cushion, in that chapter's colors.
function drawChapterCard(n, x, y, w, h, done) {
  if (!done) {
    rr(x, y, w, h, 14); ctx.fillStyle = "rgba(255, 255, 255, 0.45)"; ctx.fill();
    ctx.setLineDash([5, 5]); rr(x, y, w, h, 14); ctx.strokeStyle = "#B5BDD3"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    label(String(n + 1), x + w / 2, y + h * 0.5, 24, SOFT, 900);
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
  if (!S.notes.includes(n)) envelope(x + 16, y + 14, 21);     // a note not read yet
}
// A paged grid: works out how many fit, draws the page arrows, and calls "cellAt" for each.
// "extra" pages (after the grid's own) are drawn by the caller; returns { pages, onExtra }.
// 40px round arrows own 4px above and 8px below, plus a gap to content.
const PAGER_SPACE = 52 + 8;
function albumGrid(count, colsN, cw, chh, gap, top, bottom, cellAt, extra) {
  const rowsN = Math.max(1, Math.floor((bottom - top - PAGER_SPACE + gap) / (chh + gap))), per = colsN * rowsN;
  const gridPages = Math.max(1, Math.ceil(count / per)), pages = gridPages + (extra || 0);
  if (albumPage < 0 && albumTab === "chapters") albumPage = Math.floor(latestNote() / per);
  albumPages = pages;
  albumPage = Math.max(0, Math.min(pages - 1, albumPage));
  const gw = colsN * cw + (colsN - 1) * gap, x0 = (W - gw) / 2;
  if (albumPage < gridPages) for (let i = 0; i < per; i++) {
    const n = albumPage * per + i;
    if (n >= count) break;
    cellAt(n, x0 + (i % colsN) * (cw + gap), top + Math.floor(i / colsN) * (chh + gap));
  }
  if (pages > 1) {
    const py = bottom - 48;
    roundButton(W / 2 - 96, py, 40, "back", () => { albumPage--; }, { label: "Previous page", dim: albumPage === 0 });
    roundButton(W / 2 + 56, py, 40, "fwd", () => { albumPage++; }, { dim: albumPage >= pages - 1 });
    label(t("page_of", albumPage + 1, pages), W / 2, py + 20, 14, INK, 800);
  }
  return { pages, onExtra: albumPage >= gridPages, extraIndex: albumPage - gridPages };
}
const chapterCount = () => Math.min(MAX_CHAPTERS, Math.ceil(LEVELS.length / CHAPTER_SIZE));
const noteUnlocked = n => !!S.stars[(n + 1) * CHAPTER_SIZE - 1] || S.notes.includes(n);
function albumPreview(text, width, weight = 700) {
  ctx.font = `${weight} ${readingSize(14)}px ${FONT}`;
  if (ctx.measureText(text).width <= width) return text;
  let line = text;
  do {
    const space = line.lastIndexOf(" ");
    line = line.slice(0, space > 0 ? space : -1).replace(/[.,!?;:]+$/, "");
  } while (line && ctx.measureText(line + "…").width > width);
  return line + "…";
}
// The Notes tab: each chapter's picture, and the first line of its love note under it.
function drawAlbumChapters(top, bottom) {
  const count = chapterCount();
  let open = 0; for (let n = 0; n < count; n++) if (noteUnlocked(n)) open++;
  if (!open) fitLabel(t("notes_none"), W / 2, top + 6, 13, W - 40, SOFT, 800);
  const lead = open ? 0 : 24, gap = 8, colsN = Math.max(2, Math.min(4, Math.floor((W - 32 + gap) / (150 + gap))));
  const cw = Math.min(180, (W - 40 - gap * (colsN - 1)) / colsN);
  const pitch = 17 + S.textSize * 2, caption = 5 + pitch * (Object.keys(S.mem).length ? 3 : 2);
  const available = bottom - top - lead - PAGER_SPACE;
  const rows = Math.max(1, Math.floor((available + gap) / (cw * .46 + caption + gap)));
  const ph = Math.max(48, Math.min(Math.round(cw * .65), Math.floor((available + gap) / rows) - gap - caption));
  const chh = ph + caption;
  albumGrid(count, colsN, cw, chh, gap, top + lead, bottom, (n, x, y) => {
    const done = noteUnlocked(n);
    drawChapterCard(n, x, y, cw, ph, done);
    const title = (done ? (n + 1) + " · " : "") + chapterTitle(n);
    ctx.font = "800 14px " + FONT;
    label(ctx.measureText(title).width <= cw - 4 ? title : albumPreview(chapterTitle(n), cw - 4, 800), x + cw / 2, y + ph + 11, 14, SOFT, 800, "center", cw - 4);
    if (done) {
      label(albumPreview(noteText(n), cw - 4), x + cw / 2, y + ph + 11 + pitch, 14, INK, 700);
      if (S.mem[n]) fitLabel(catCaption(S.mem[n][1], cw - 4), x + cw / 2, y + ph + 11 + pitch * 2, 14, cw - 4, INK, 700);
    }
    const ready = done && chestReady(n);
    buttons.push({ x, y, w: cw - (ready ? 48 : 0), h: chh, label: t("chapter_n", n + 1) + ", " + chapterTitle(n) + (done ? (S.notes.includes(n) ? ", read note" : ", unread note") + (S.mem[n] ? ", " + t("finished_with", S.mem[n][1]) : "") : ", locked"), onTap: () => { if (done) openNote(n); else { toast(t("pic_locked", (n + 1) * CHAPTER_SIZE)); sfx.no(); } } });
    if (ready) {
      const cx = x + cw - 24, cy = y + ph - 24;
      oval(cx, cy, 20, 20); fs("#FFF3C4", "#FFFFFF", 2);
      drawChest(cx, cy + 11, 28, false);
      buttons.push({ x: cx - 24, y: cy - 24, w: 48, h: 48, label: "Open chest for chapter " + (n + 1), onTap: () => openChest(n) });
    }
  });
}
let albumPages = 1, albumStats = null;
function statsRows() {
  const secs = Math.floor(S.stats.time), hrs = Math.floor(secs / 3600), mins = Math.floor((secs % 3600) / 60);
  return [["st_levels", levelsDone()], ["st_stars", totalStars()], ["st_cats", S.stats.cats], ["st_perfect", perfectCount()],
    ["st_best", S.stats.bestChain], ["st_run", S.rollBest], ["st_chapters", chaptersDone()], ["st_streak", S.stats.best], ["st_gifts", S.stats.gifts], ["st_time", hrs ? t("time_hm", hrs, mins) : t("time_m", mins)]];
}
function statsLayout() {
  const rows = statsRows(), w = Math.min(shortWide() ? 560 : 424, W - 24);
  const values = rows.map(([, v]) => {
    ctx.font = `900 ${readingSize(14)}px ${FONT}`;
    return Math.ceil(ctx.measureText(String(v)).width);
  });
  ctx.font = `800 ${readingSize(14)}px ${FONT}`;
  const cols = !shortWide() && W < 560 || rows.some(([key], i) => ctx.measureText(t(key)).width + values[i] + 30 > w / 2) ? 1 : 2;
  const step = shortWide() ? 24 : Math.min(48, Math.floor((tabTop() - topY - 140) * cols / rows.length));
  return { rows, cols, w, values, step, h: step * rows.length / cols + 14 };
}
function drawStatsBlock(y, stats) {
  albumStats = stats.rows;
  const { w, h, cols, rows, values } = stats, rx = (W - w) / 2, width = w / cols;
  rr(rx, y + 3, w, h, 16); fs("#8FB4E3");
  rr(rx, y, w, h, 16); fs("#FFFFFF");
  if (cols === 2) { ctx.fillStyle = "#EEF3FF"; ctx.fillRect(W / 2 - .75, y + 10, 1.5, h - 20); }
  rows.forEach(([key, val], i) => {
    const cx = rx + i % cols * width, cy = y + 7 + (Math.floor(i / cols) + .5) * stats.step;
    leftLabel(t(key), cx + 12, cy, 14, width - values[i] - 30, INK);
    label(String(val), cx + width - 12, cy, 14, "#9C3A00", 900, "right");
  });
}
// Stickers and lessons share the same pager.
function drawAlbumStickers(top, bottom) {
  const met = TWISTS.map((_, i) => i).filter(i => S.twists.includes(i));
  const perRow = Math.max(1, Math.floor((W - 12) / MIN_TAP)), size = Math.min(50, (W - 12) / Math.max(1, Math.min(perRow, met.length)));
  const colsN = W >= 560 ? 7 : W >= 340 ? 4 : 3, gap = 8;
  const stripH = 24 + Math.ceil(met.length / perRow) * size;
  const available = bottom - top - PAGER_SPACE;
  const cw = Math.max(52, Math.min(84, (W - 24 - gap * (colsN - 1)) / colsN, (available - 37) / .68));
  const chh = cw * .68 + 37;
  const separate = available < stripH + chh;
  const gTop = separate ? top : top + stripH, rowsAll = Math.ceil(STICKERS.length / colsN);
  function drawTwists(top) {
    fitLabel(met.length ? "Lessons" : t("twists_none"), W / 2, top + 6, 13, W - 32, SOFT, 800);
    met.forEach((i, j) => {
      const row = Math.floor(j / perRow), count = Math.min(perRow, met.length - row * perRow);
      const tx = W / 2 + (j % perRow - (count - 1) / 2) * size, y = top + 18 + row * size;
      drawTwistPic(TWISTS[i][1], tx, y + size / 2, size - 6);
      buttons.push({ x: tx - size / 2, y, w: size, h: size, label: t(TWISTS[i][0])[0], onTap: () => { overlay = { kind: "twist", tw: i, t: 1, delay: 0, at: time }; } });
    });
  }
  if (!separate) drawTwists(top);
  const gridH = rowsAll * chh + (rowsAll - 1) * gap;
  let arrival = 0;
  const sticker = (n, x, y) => {
    if (separate && available < 2 * chh + gap) y += Math.max(0, (available - chh) / 2);
    const st = STICKERS[n], got = st.got(), r = cw * 0.3;
    const cx = x + cw / 2, cy = y + r + 3;
    if (got && !stickerAt.has(n)) {
      const fresh = !S.calm && !ownedStickers.has(st) && arrival < 8;
      const at = time + (fresh ? STAGGER * arrival++ : 0);
      if (!fresh) ownedStickers.add(st);
      stickerAt.set(n, at);
      stickerEnd = Math.max(stickerEnd, at + (fresh ? 0.52 : 0.20));
    }
    const age = time - stickerAt.get(n);
    ctx.save();
    if (got && age < 0.52) {
      animateUntil(stickerEnd);
      ctx.globalAlpha *= easeInOutSine(age / 0.20);
      if (!S.calm && !ownedStickers.has(st)) {
        scaleAt(cx, cy, 1 + 0.30 * catPulse(age, 0.26));
        glints(cx, cy, r + 4, r + 3, age - 0.12, 5, 4);
      }
    }
    drawSticker(st, cx, cy, r, got);
    ctx.restore();
    rewardLabel(st.name, cx, y + r * 2 + 23, cw - 2, got ? INK : SOFT);
    buttons.push({ x, y, w: cw, h: chh, label: st.name + (got ? ", earned" : ", locked"), onTap: () => toast(st.how, true) });
  };
  if (!separate && gTop + gridH <= bottom) {
    albumPage = 0;
    const gw = colsN * cw + (colsN - 1) * gap, x0 = (W - gw) / 2;
    STICKERS.forEach((_, n) => sticker(n, x0 + (n % colsN) * (cw + gap), gTop + Math.floor(n / colsN) * (chh + gap)));
    return;
  }
  const grid = albumGrid(STICKERS.length, colsN, cw, chh, gap, gTop, bottom, sticker, separate ? 1 : 0);
  if (grid.onExtra) drawTwists(top + Math.max(0, (available - stripH) / 2));
}
function drawAlbum() {
  albumStats = null; albumPages = 1;
  const wide = shortWide(), ty = topY + (wide ? 0 : 48);
  if (albumTab !== "stats") starPill(W - 106, topY + 7);
  if (!wide) menuTitle(t("album"));
  const tabs = ["chapters", "stickers", "stats"], width = Math.min(420, W - (wide ? 152 : 40));
  sectionTabs("album", tabs.map(id => [id, t("tab_" + id)]), albumTab, wide ? 20 : (W - width) / 2, ty, width, id => {
    if (albumTab !== id) { clearStickerTip(); albumTab = id; albumPage = id === "chapters" ? -1 : 0; }
  });
  const top = ty + 56, bottom = tabTop() - 8;
  if (albumTab === "chapters") {
    drawAlbumChapters(top, bottom - (wide ? 0 : 56));
    const keepsakes = roomOpen(2);
    if (keepsakes) {
      const x = wide ? 20 : W / 2 - 140;
      drawStar(x + 12, bottom - 24, 10, true);
      fitLabel("Keepsakes", x + 72, bottom - 24, 16, 96, INK, 800);
      buttons.push({ x, y: bottom - 48, w: 120, h: 48, label: t("keepsakes"), onTap: openKeepsakes });
    }
    nightButton(wide ? W - 176 : W / 2 + (keepsakes ? -16 : -78), bottom - 48, 156);
  }
  else if (albumTab === "stickers") {
    if (!toastMsg?.sticker) rewardLabel("Tap a sticker to see how to earn it.", W / 2, top + 23, W - 28, SOFT);
    drawAlbumStickers(top + 56, bottom);
  }
  else {
    albumPage = 0;
    const stats = statsLayout();
    if (stats.h > bottom - top) { stats.cols = 2; stats.step = 22; stats.h = 124; }
    drawStatsBlock(top + Math.max(0, Math.min(34, (bottom - top - stats.h) / 2)), stats);
  }
}
