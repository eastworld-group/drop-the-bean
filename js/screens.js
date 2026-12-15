"use strict";
/* ==================================================================
   DROP THE BEAN - screens: home with the level pages, the game,
   My cat, Shop, and the pop-up cards.
=================================================================== */

/* ---------- shared pieces ---------- */
function coinPill(x, y, value = S.coins, bump = 0) {
  if (purchase && screen !== "game") {
    const age = time - purchase.at;
    purchase.bank = [x + 19, y + 17];
    if (!S.calm) {
      value += Math.round(purchase.price * (1 - catEase(age, 0.4)));
      bump = catPulse(age, 0.3);
    }
  }
  ctx.save();
  if (!S.calm && bump) scaleAt(x + 43, y + 17, 1 + bump * 0.09);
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
function cushion(x, y, s, cols) {
  const [edge, top, mid] = cols || ["#B9590A", "#FF8A1F", "#FFE3B8"];
  ctx.fillStyle = "rgba(20, 28, 90, 0.18)"; oval(x, y + s * 0.08, s * 0.62, s * 0.3); ctx.fill();
  ctx.fillStyle = edge; oval(x, y + s * 0.02, s * 0.62, s * 0.3); ctx.fill();
  ctx.fillStyle = top; oval(x, y, s * 0.56, s * 0.25); ctx.fill();
  ctx.fillStyle = mid; oval(x, y - s * 0.01, s * 0.44, s * 0.17); ctx.fill();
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
const hasTabs = () => ["home", "levels", "room", "album"].includes(screen) || (screen === "mycat" && S.setup);
// Switch tab: a quick 150ms fade (none with calm motion).
function goTab(where) {
  if (where === "levels" && page < 0) showLevel(nextUnsolved());
  if (where !== "mycat") catFromShop = false;
  go(where);
  fade = S.calm ? 0 : 0.6;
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
function drawTabBar() {
  const y = tabTop(), s = safeArea(), w = W / TABS.length;
  ctx.fillStyle = "rgba(20, 28, 90, 0.10)"; ctx.fillRect(0, y - 3, W, 3);
  ctx.fillStyle = "#FFFDF8"; ctx.fillRect(0, y, W, TAB_H + s.b);
  TABS.forEach(([id, key], i) => {
    const cx = w * (i + 0.5), on = screen === id || (id === "levels" && screen === "chapters"), mid = id === "home";
    if (mid) { ctx.fillStyle = on ? "#FFE9C7" : "#F3EEE6"; oval(cx, y + 22, 24, 20); ctx.fill(); }
    tabIcon(id, cx, y + 21, mid ? 1.15 : 1, on ? INK : "#7C84B0");
    fitLabel(t(key), cx, y + 47, 13, w - 4, on ? INK : SOFT, on ? 900 : 700);
    buttons.push({ x: w * i, y, w, h: TAB_H + s.b, onTap: () => { if (screen !== id) goTab(id); } });
  });
}

/* ---------- top bar: coins (opens the Shop), stars, and a quiet gear (Settings) ---------- */
let shopFrom = "home", catFromShop = false, shopDecorating = false, backupFrom = "home";
function openShop(from = screen) {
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
    label(t("open_chest"), cx, y + 37, 14, "#843B10", 800);
    buttons.push({ x: cx - 34, y, w: 68, h: 46, onTap: () => openChest(n) });
    break;
  }
}
let homeFavorite = null, lastWin = null;
function noticeFavorite(win) {
  if (win === lastWin) return;
  lastWin = win;
  homeFavorite = S.favorites.length && shopList("favorites").find(q => !shopOwned(q) && shopPrice(q) <= S.coins);
}
function topBar() {
  coinPill(16, topY + 2);
  buttons.push({ x: 16, y: topY - 2, w: 86, h: 44, onTap: () => openShop(screen) });
  const middle = (W - 44) / 2;
  if (screen === "home") {
    pillButton(middle - 32, topY + 2, 64, 34, t("shop"), () => openShop(), false, { text: 0.46 });
  } else readyChest(middle, topY - 2);
  starPill(W - 16 - 44 - 86, topY + 2);
  const gx = W - 16 - 22, gy = topY + 19;                     // the gear
  ctx.strokeStyle = SOFT; ctx.fillStyle = SOFT; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 8, gy + Math.sin(a) * 8); ctx.lineTo(gx + Math.cos(a) * 12, gy + Math.sin(a) * 12); ctx.stroke(); }
  ctx.lineWidth = 3; oval(gx, gy, 8, 8); ctx.stroke();
  buttons.push({ x: gx - 22, y: topY, w: 44, h: 44, onTap: () => { overlay = { kind: "settings", t: 0, delay: 0 }; } });
}

/* ---------- the stage ---------- */
// Each gesture has its own rest interval. The neck and tail keep their own
// clocks so a second tap can prolong the purr without restarting the hop.
const homeCat = { blinkAt: 2, tiltAt: 1, side: 1, earAt: 3.5, ear: -1, pawAt: 5, paw: -1,
  curlAt: 1.7, wrapAt: 10, squishT: -9, purrUntil: -9, purr: 0, neck: {}, fx: [], box: null };
function homeUpdate(dt, time = stageTime()) {
  if (xmasYear && S.xmasGift !== xmasYear && S.setup && !overlay && !toastMsg && !saveBlocked) giveChristmasGift();
  const h = homeCat;
  if (time - h.blinkAt > 0.62) h.blinkAt = time + 3 + Math.random() * 4;
  if (time - h.tiltAt > 2.9) {
    h.tiltAt = time + 2.5 + Math.random() * 5;
    h.side = Math.random() < 0.5 ? 1 : -1;
  }
  if (S.calm) {
    h.fx.length = 0; h.purr = 0; h.squishT = h.purrUntil = -9;
    return;
  }
  h.purr = time > h.purrUntil + 0.56 ? 0 : clamp01(h.purr + (time < h.purrUntil ? dt / 0.18 : -dt / 0.56));
  if (time - h.earAt > 0.55) {
    h.earAt = time + 2.5 + Math.random() * 6;
    h.ear = Math.random() < 0.5 ? 1 : -1;
  }
  if (time - h.pawAt > 0.45) {
    h.pawAt = time + 6 + Math.random() * 8;
    h.paw *= -1; h.knead = Math.random() < 0.55;
  }
  if (time - h.curlAt > 1.5) h.curlAt = time + 2 + Math.random() * 5;
  if (time - h.wrapAt > 6) h.wrapAt = time + 10 + Math.random() * 12;
  for (const f of h.fx) { f.life -= dt; f.y += f.vy * dt; f.x += f.vx * dt; }
  if (h.fx.length) h.fx = h.fx.filter(f => f.life > 0);
}
// Even between gestures the plume sways and her weight shifts.
const homeBusy = () => !S.calm;
function purrHome() {
  const h = homeCat, b = h.box, time = stageTime();
  sfx.purr();
  if (S.calm) return;
  // A second touch can arrive before the first update has raised purr.
  if (!h.purr && time >= h.purrUntil) h.squishT = time;
  h.purrUntil = time + 1.64;
  if (h.fx.length > 9) h.fx.splice(0, h.fx.length - 9);
  for (let i = -1; i <= 1; i++) h.fx.push({ x: b.cx + i * 26, y: b.top + 10, vx: i * 12, vy: -48 - i * 8, life: 1.1, max: 1.1 });
}
function drawHomeCat(cx, cy, s, time = stageTime()) {
  const h = homeCat, seed = 3 + HEROES.indexOf(S.hero) * 1.7;
  const pose = { wake: 1, hat: S.hat, neck: S.neck, noShadow: true, still: true, seed, wag: 0 };
  const t = time + seed, glance = time - h.tiltAt, tap = time - h.squishT;
  const purr = S.calm ? 0 : catEase(h.purr, 1);
  const tilt = h.side * catPulse(glance - 0.38, 2.3) * (1 - purr);
  const blink = catEase(time - h.blinkAt, 0.22) - catEase(time - h.blinkAt - 0.31, 0.31);
  pose.neckJoint = h.neck; pose.clock = t;
  pose.look = h.side * (catEase(glance, 0.47) - catEase(glance - 1.9, 1)) * (1 - purr);
  pose.tilt = tilt * 0.128 + pose.look * 0.026;
  pose.breathe = 1 + (S.calm ? 0.009 : 0.014) * Math.sin(t * 1.5);
  pose.blink = Math.max(blink, purr);
  if (!S.calm) {
    const jump = catArc(tap - 0.1, 0.42);
    const press = catPulse(tap, 0.1) * 0.076 + catPulse(tap - 0.52, 0.14) * 0.056 - jump * 0.044;
    const twitch = catPulse(time - h.earAt, 0.24) - 0.33 * catPulse(time - h.earAt - 0.24, 0.31);
    const flatten = 1.65 * catPulse(tap, 0.24) - 0.42 * catPulse(tap - 0.24, 0.3);
    const wrap = (catEase(time - h.wrapAt, 1.45) - catEase(time - h.wrapAt - 4.4, 1.6))
      * (1 - catEase(tap, 0.42) * purr);
    const idle = catPulse(time - h.pawAt, 0.45) * (1 - purr) * (1 - wrap);
    const knead = Math.max(h.knead ? idle : 0, purr * catEase(tap - 0.42, 0.32)) * Math.sin(t * 8.1);
    pose.tilt -= 0.039 * knead;
    pose.nod = 1.9 * blink - 1.7 * jump + 1.6 * catPulse(tap - 0.4, 0.28) + 1.5 * purr - 0.72 * Math.sin(t * 1.5);
    pose.shift = 1.24 * Math.sin(t * 0.92) + 1.65 * knead - h.paw * idle;
    pose.haunch = jump * 1.8 - press * 14;
    pose.earL = flatten - 0.25 * pose.look + (h.ear < 0 ? twitch : 0);
    pose.earR = flatten * 0.87 + 0.3 * pose.look + (h.ear > 0 ? twitch : 0);
    pose.sway = 1; pose.swish = tap; pose.wrap = wrap;
    pose.tailCurl = lag => catPulse(time - h.curlAt - lag, 1.5) + 0.65 * catArc(tap - 0.1 - lag, 0.42);
    pose.tailWag = lag => 0.065 * catArc(tap - 0.1 - lag, 0.42) - 0.04 * catPulse(tap - 0.52 - lag, 0.14);
    pose.pawLift = h.knead ? 0 : idle * (0.91 + 0.13 * Math.sin(8 * (time - h.pawAt)));
    pose.pawSide = h.paw;
    pose.kneadL = knead; pose.kneadR = -knead; pose.tuck = 0.56 * jump;
    pose.smile = purr;
    pose.sx = 1 + press * 0.65; pose.sy = 1 - press; pose.hop = jump * 7;
    cy += press * s * 0.4;
  }
  drawCat(cx, cy, s, S.hero, pose);
}
// A soft corner of her bedroom behind the stage: its wallpaper and floor, washed pale.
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
    drawSnow(x, y, w, h * 0.84, 22, 1.45);
  }
  ctx.restore();
}
function drawHome() {
  const s = safeArea(), next = nextUnsolved(), small = H < 600, bottom = tabTop();
  topBar();
  logo("Drop the Bean", W / 2, topY + (small ? 56 : 64), small ? 17 : 21);
  // from the bottom up: Play, then the chapter line, then the stage takes the rest
  const playH = small ? 52 : 64, playY = bottom - (small ? 14 : 30) - playH;
  const lineY = playY - (small ? 44 : 56), stageTop = topY + (small ? 74 : 86), stageH = Math.max(120, lineY - 10 - stageTop);
  stageBackdrop(16, stageTop, W - 32, stageH);
  // her cat, big, on a soft cushion, with a warm glow behind
  const cs = Math.max(80, Math.min(W * 0.66, stageH * 0.66, 260)), cx = W / 2;
  const cushY = stageTop + stageH - cs * 0.22 - (small ? 24 : 34), catY = cushY - cs * 0.4;
  glow(cx, catY, cs * 0.75, "rgba(255, 214, 140, 0.62)");
  cushion(cx, cushY, cs * 0.8, ["#C9667F", "#F6A9C0", "#FFE1EA"]);
  const h = homeCat;
  drawHomeCat(cx, catY, cs);
  h.box = { cx, top: catY - cs * 0.5 };
  // Her cat keeps the present at her paws until it is opened (day 7: a golden one).
  const gift = giftReady(), gs = Math.max(26, cs * 0.3), gpx = cx + cs * 0.24, gpy = cushY + cs * 0.02;
  if (gift) {
    glow(gpx, gpy - gs * 0.5, gs * 1.1, "rgba(255, 220, 130, 0.61)");
    drawPresent(gpx, gpy, gs, giftDay() === 7);
  }
  if (!S.calm) for (const f of h.fx) { ctx.globalAlpha = clamp01(f.life / f.max); ctx.fillStyle = "#FF5C8A"; drawHeart(f.x, f.y, 16); ctx.globalAlpha = 1; }
  fitLabel(gift ? t("open_gift") : catName(S.hero), cx, stageTop + stageH - (small ? 11 : 15), 15, W - 200, gift ? "#9C3A00" : INK, 800);
  buttons.push({ x: cx - cs * 0.36, y: catY - cs * 0.55, w: cs * 0.72, h: cs * 0.95, onTap: gift ? openGift : purrHome });
  if (gift) buttons.push({ ...tapBox(gpx - gs * 0.8, gpy - gs * 1.25, gs * 1.6, gs * 1.45), onTap: openGift });
  // the daily nap: a small pillow at the bottom left of the stage, glowing softly when it is ready
  const ready = !dailyDone(), px = 16 + 46, py = stageTop + stageH - 58, ps = small ? 44 : 56;
  if (ready) {
    ctx.globalAlpha = S.calm ? 0.5 : 0.4 + 0.15 * Math.sin(time * 2);
    glow(px, py, ps * 0.9, "#FFDC82");
    ctx.globalAlpha = 1;
  }
  rr(px - ps / 2, py - ps * 0.3 + 3, ps, ps * 0.6, ps * 0.24); ctx.fillStyle = "rgba(20, 28, 90, 0.16)"; ctx.fill();
  rr(px - ps / 2, py - ps * 0.3, ps, ps * 0.6, ps * 0.24); ctx.fillStyle = ready ? "#FFF3D6" : "#F3F0EA"; ctx.fill();
  ctx.strokeStyle = ready ? "#E0B866" : "#CFC6B8"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = ready ? "#E0A23A" : "#B9B2A6";                        // a little moon on it
  ctx.beginPath(); ctx.arc(px, py, ps * 0.14, 0.6, Math.PI * 2 - 0.6); ctx.arc(px + ps * 0.07, py, ps * 0.09, -1.05, 1.05, true); ctx.closePath(); ctx.fill();
  const streak = dailyStreak();
  fitLabel(ready ? t("daily") : t("daily_done"), px, py + ps * 0.3 + 12, 13, 96, INK, 800);
  if (streak && !small) fitLabel(t("streak", streak), px, py + ps * 0.3 + 28, 13, 96, SOFT, 700);
  buttons.push({ x: px - 44, y: py - ps * 0.5, w: 88, h: ps + 30, onTap: () => startLevel(dailyIndex(), true) });
  // the gift week: a small present at the bottom right of the stage, the pillow's partner.
  // Tapping it shows the week (one day for each Daily nap won; day 7 is a big one).
  const wx = W - 16 - 46, wr = ps * 0.36;
  ctx.fillStyle = "rgba(20, 28, 90, 0.16)"; oval(wx, py + 3, wr, wr); ctx.fill();
  ctx.fillStyle = "#FFF3D6"; oval(wx, py, wr, wr); ctx.fill(); ctx.strokeStyle = "#E0B866"; ctx.lineWidth = 2; ctx.stroke();
  drawPresent(wx, py + wr * 0.5, wr * 0.9, false);
  fitLabel(t("gift_week"), wx, py + ps * 0.3 + 12, 13, 84, INK, 800);
  buttons.push({ x: wx - 36, y: py - ps * 0.5, w: 72, h: ps + 30, onTap: () => { overlay = { kind: "calendar", t: 0, delay: 0, at: time }; } });

  readyChest(W - 58, stageTop + 8);
  const fav = homeFavorite;
  if (fav && S.favorites.includes(fav.id) && !shopOwned(fav) && shopPrice(fav) <= S.coins) {
    const fw = Math.min(212, W - 126), fy = stageTop + 9;
    rr(25, fy, fw, 32, 16); fs("#FFFDF9");
    ctx.fillStyle = "#DB426D"; drawHeart(42, fy + 17, 20);
    fitLabel(t("shop_fave", fav.name, shopPrice(fav)), 35 + fw / 2, fy + 16, 14, fw - 38, INK);
    buttons.push({ x: 25, y: fy - 6, w: fw, h: 44, onTap: () => {
      openShop(); shopFilter("favorites"); shopSelect(fav); S.shop.scroll.favorites = 0;
    } });
  }
  // the chapter she is in, with a thin bar: tapping it opens the Levels tab
  const ch = pageOf(next), from = ch * CHAPTER_SIZE, done = LEVELS.slice(from, from + CHAPTER_SIZE).filter((_, i) => S.stars[from + i]).length;
  fitLabel(t("chapter_line", ch + 1, chapterName(ch), done, Math.min(CHAPTER_SIZE, LEVELS.length - from)), W / 2, lineY + 10, 15, W - 40, INK, 800);
  const bw = Math.min(200, W - 80);
  rr(W / 2 - bw / 2, lineY + 24, bw, 6, 3); ctx.fillStyle = "rgba(20, 28, 90, 0.12)"; ctx.fill();
  rr(W / 2 - bw / 2, lineY + 24, Math.max(6, bw * done / CHAPTER_SIZE), 6, 3); ctx.fillStyle = "#5C9E6E"; ctx.fill();
  buttons.push({ x: W / 2 - bw / 2 - 20, y: lineY - 6, w: bw + 40, h: 44, onTap: () => { showLevel(next); goTab("levels"); } });
  // the one big button
  const play = S.spot ? t("continue_level", S.spot.level + 1) : t("play", next + 1);
  pillButton(W / 2 - 130, playY, 260, playH, play, S.spot ? resumeSpot : () => startLevel(next), true, { text: 0.36 });
}

/* ---------- the Levels tab: the chapter banner and its 25 beds ---------- */
function drawLevelsTab() {
  topBar();
  drawLevels(nextUnsolved(), topY + 52, tabTop() - 10);
}

// Each level is a little cat bed. Finished levels have a cat asleep in them;
// your own cat sits awake in the next one.
function levelBed(x, y, s, n, stars, isNext, pressed) {
  const TH = look(), gold = isGolden(n);                     // empty beds take the chapter's colors; a season finale is golden
  const rim = gold ? "#B8860B" : stars ? "#D9920C" : isNext ? "#B9590A" : TH.wall;
  const cushionCol = gold ? "#FFD23F" : stars ? "#FFD86B" : isNext ? "#FF8A1F" : TH.soft;
  const inner = gold ? "#FFF6D0" : stars ? "#FFF4CC" : isNext ? "#FFE3B8" : "#FFFFFF";
  if (!pressed) { rr(x, y + 4, s, s, s * 0.3); ctx.fillStyle = "rgba(20, 28, 90, 0.25)"; ctx.fill(); }
  rr(x, y, s, s, s * 0.3); ctx.fillStyle = rim; ctx.fill();
  rr(x + 3, y + 3, s - 6, s - 6, s * 0.26); ctx.fillStyle = cushionCol; ctx.fill();
  rr(x + s * 0.15, y + s * 0.15, s * 0.7, s * 0.7, s * 0.2); ctx.fillStyle = inner; ctx.fill();
  if (gold) {                                               // a small crown on top, standing still
    const cx = x + s / 2, cy = y + 1, k = s * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - k, cy + k * 0.35); ctx.lineTo(cx - k * 1.05, cy - k * 0.55); ctx.lineTo(cx - k * 0.5, cy - k * 0.1);
    ctx.lineTo(cx, cy - k * 0.8); ctx.lineTo(cx + k * 0.5, cy - k * 0.1); ctx.lineTo(cx + k * 1.05, cy - k * 0.55); ctx.lineTo(cx + k, cy + k * 0.35);
    ctx.closePath(); ctx.fillStyle = "#FFD23F"; ctx.fill(); ctx.strokeStyle = "#B8860B"; ctx.lineWidth = Math.max(1.2, s * 0.03); ctx.lineJoin = "round"; ctx.stroke();
  }
  const text = String(n + 1);
  if (!stars && !isNext) {                                  // an empty bed, waiting
    ctx.fillStyle = mix(cushionCol, INK, 0.3); paw(x + s / 2, y + s * 0.3, s * 0.14);
    label(text, x + s / 2, y + s * 0.6, Math.round(s * (text.length > 2 ? 0.27 : 0.32)), INK);
    return;
  }
  if (isNext && !stars) drawCat(x + s / 2, y + s * 0.5, s * 0.66, S.hero, { wake: 1, still: true, hop: 0, wag: 0, breath: 0, hat: S.hat, neck: S.neck, noShadow: true });
  else drawCat(x + s / 2, y + s * 0.44, s * 0.64, skin(CAST[(n * 3 + 1) % CAST.length]), { seed: n, noShadow: true, hat: hatFor(skin(CAST[(n * 3 + 1) % CAST.length])), neck: neckFor(skin(CAST[(n * 3 + 1) % CAST.length])) });
  // number tag
  const numSize = Math.max(12, Math.round(s * 0.2)), th = numSize + 5;
  ctx.font = `800 ${numSize}px ${FONT}`;
  const tw = Math.max(th, Math.ceil(ctx.measureText(text).width) + 8);
  rr(x - 2, y - 4, tw, th, th / 2); ctx.fillStyle = rim; ctx.fill();
  rr(x, y - 2, tw - 4, th - 4, th / 2); ctx.fillStyle = "#FFFFFF"; ctx.fill();
  label(text, x + tw / 2 - 2, y + th / 2 - 4, numSize, INK);
  if (stars) for (let k = 0; k < 3; k++) drawStar(x + s / 2 + (k - 1) * s * 0.22, y + s * 0.86, s * 0.095, k < stars);
  if (stars && S.perfect[n]) {                               // 3 stars with no powerups: a paw stamp
    const pr = s * 0.15, px = x + s - pr * 0.8, py = y + pr * 0.8;
    ctx.fillStyle = "#B8234F"; oval(px, py + 1, pr + 1.5, pr + 1.5); ctx.fill();
    ctx.fillStyle = "#FF5C8A"; oval(px, py, pr, pr); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; paw(px, py - pr * 0.05, pr * 0.95);
  }
}

function drawLevels(next, y0, y1) {
  const pages = Math.ceil(LEVELS.length / CHAPTER_SIZE);
  if (page < 0 || page >= pages) page = pageOf(next);
  const TH = look();                                        // the page being shown sets the colors of the whole screen

  // which chapter, with arrows to turn the page
  roundButton(18, y0 + 2, 40, "back", () => { page--; }, { dim: page === 0 });
  roundButton(W - 18 - 40, y0 + 2, 40, "fwd", () => { page++; }, { dim: page === pages - 1 });
  // the banner: tapping it opens the list of every chapter
  const bw = Math.max(60, W - 2 * (18 + 40 + 10)), bx = W / 2 - bw / 2, down = pressedIn(bx, y0 + 2, bw, 40) ? 3 : 0;
  if (!down) { rr(bx, y0 + 5, bw, 40, 20); ctx.fillStyle = TH.trayDark; ctx.fill(); }
  rr(bx, y0 + 2 + down, bw, 40, 20); ctx.fillStyle = TH.tray; ctx.fill();
  fitLabel(chapterName(page), W / 2 - 8, y0 + 16 + down, 15, bw - 44, "#FFFFFF", 800);
  const from = page * CHAPTER_SIZE + 1, to = Math.min(LEVELS.length, (page + 1) * CHAPTER_SIZE);
  label(`${from} - ${to}`, W / 2 - 8, y0 + 32 + down, 12, "#FFFFFF", 700);
  ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";   // a small "list" sign
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(bx + bw - 30, y0 + 15 + k * 6 + down); ctx.lineTo(bx + bw - 16, y0 + 15 + k * 6 + down); ctx.stroke(); }
  buttons.push({ x: bx, y: y0 + 2, w: bw, h: 44, onTap: openChapters });

  // 25 level buttons
  const room = y1 - (y0 + 54), landscape = room < 256 && W >= 500;
  const colsN = landscape ? 9 : 5, rowsN = Math.ceil(CHAPTER_SIZE / colsN), gap = landscape ? 6 : 10;
  const bs = Math.max(24, Math.floor(Math.min(62, (W - 40 - gap * (colsN - 1)) / colsN, (room - gap * (rowsN - 1)) / rowsN)));
  const gw = colsN * bs + (colsN - 1) * gap, x0 = (W - gw) / 2;
  const top = y0 + 54 + Math.max(0, Math.floor((room - rowsN * bs - (rowsN - 1) * gap) / 2));
  for (let i = 0; i < CHAPTER_SIZE; i++) {
    const n = page * CHAPTER_SIZE + i;
    if (n >= LEVELS.length) break;
    const bx = x0 + (i % colsN) * (bs + gap), by = top + Math.floor(i / colsN) * (bs + gap);
    const down = pressedIn(bx, by, bs, bs) ? 4 : 0;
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
    buttons.push({ ...tapBox(bx, by, bs, bs + 4), onTap: () => startLevel(n) });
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
  previousLook = S.calm ? null : {
    at: stageTime(), hero: S.hero, wiggleT,
    hat: tryOn && tryOn.slot === "hat" ? tryOn.id : S.hat,
    neck: tryOn && tryOn.slot === "neck" ? tryOn.id : S.neck,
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
  nameInput.value = S.names[k] || "";
  nameInput.placeholder = CATS[k].name;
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
// centred on cx and returns what a tap on it does. "focus": the cell to show when the page opens.
function drawRow(key, n, focus, y, cw, ch, cell) {
  const x0 = 12, w = Math.max(40, W - 24), total = n * cw, max = Math.max(0, total - w);
  if (myCatFresh) rowScroll[key] = focus * cw + cw / 2 - w / 2;
  rowScroll[key] = Math.max(0, Math.min(max, rowScroll[key] || 0));
  const left = max > 0 ? x0 - rowScroll[key] : x0 + (w - total) / 2;
  myRows[key] = { x: x0, y, w, h: ch, max };
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 4, w, ch + 10); ctx.clip();
  for (let i = 0; i < n; i++) {
    const cx = left + i * cw;
    if (cx + cw < x0 || cx > x0 + w) continue;
    const tap = cell(i, cx + cw / 2, y);
    const l = Math.max(x0, cx), r = Math.min(x0 + w, cx + cw);
    if (r - l >= 44) buttons.push({ x: l, y, w: r - l, h: ch + 4, onTap: tap });
  }
  ctx.restore();
  rowArrows(key, x0, y, w, ch, Math.max(cw, w - cw));
}
// The soft arrows at the ends of a sliding row that has more to see. Tapping one slides by "page".
function rowArrows(key, x0, y, w, ch, page) {
  const max = myRows[key] ? myRows[key].max : 0;
  if (!max) return;
  for (const d of [-1, 1]) {
    if (d < 0 ? rowScroll[key] <= 1 : rowScroll[key] >= max - 1) continue;
    const ax = d < 0 ? x0 + 14 : x0 + w - 14, ay = y + ch / 2;
    ctx.fillStyle = "rgba(20, 28, 90, 0.14)"; oval(ax, ay + 2, 14, 14); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; oval(ax, ay, 14, 14); ctx.fill();
    ctx.strokeStyle = SOFT; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(ax - d * 2.5, ay - 5.5); ctx.lineTo(ax + d * 3, ay); ctx.lineTo(ax - d * 2.5, ay + 5.5); ctx.stroke();
    buttons.push({ x: d < 0 ? x0 - 8 : x0 + w - 36, y, w: 44, h: ch + 4,
      onTap: () => { rowScroll[key] = Math.max(0, Math.min(max, rowScroll[key] + d * page)); } });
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
  ctx.font = `800 12px ${FONT}`;
  const left = cx - (ctx.measureText(num).width + 16) / 2;
  if (star) drawStar(left + 6, ly - 1, 6, true); else drawCoin(left + 6, ly - 1, 6);
  label(num, left + 16, ly, 12, INK, 800, "left");
}

function drawMyCat() {
  const s = safeArea(), setup = !S.setup;
  if (catFromShop) {
    roundButton(16, topY + 6, 44, "back", () => openShop("mycat"));
    coinPill(W - 102, topY + 11);
    buttons.push({ x: W - 102, y: topY + 6, w: 86, h: 44, onTap: () => openShop("mycat") });
  } else if (!setup) {
    coinPill(16, topY + 11);
    buttons.push({ x: 16, y: topY + 6, w: 86, h: 44, onTap: () => openShop("mycat") });
  }
  label(setup ? t("pick_cat") : t("mycat"), W / 2, topY + 28, 26, INK, 900);

  // Everything sits between the title and the tab bar (or the Start button). The big cat takes
  // whatever room is left, and no size can drop below its smallest value.
  const top = topY + 56 + (H >= 700 ? 18 : 4), bottom = setup ? H - s.b - 76 : tabTop() - 8, room = Math.max(0, bottom - top);
  const tight = room < 300;
  const cw = Math.max(68, Math.min(76, (W - 24) / 5.4));            // leave room for names like Wizard hat
  const cellH = Math.max(tight ? 44 : 50, Math.min(80, room * 0.13)), head = tight ? 18 : 22, gap = tight ? 6 : 10;
  const tipH = room >= 420 ? 24 : 0, bioH = room >= 520 ? 22 : 0;
  const fixed = 50 + bioH + 2 * (head + cellH + gap) + tipH;
  const preview = Math.max(56, Math.min(230, W * 0.6, room - fixed - 8));
  const spare = Math.max(0, room - fixed - preview), more = Math.min(14, spare * 0.12);   // a tall phone spreads things out a little
  let y = top + Math.min(30, spare * 0.25);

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
  const ps = previousLook ? lerp(sizeFor(previousLook.hat), sizeFor(tryHat), blend) : sizeFor(tryHat);
  if (purchase) wearTarget(W / 2, base - ps * 0.52, ps);
  cushion(W / 2, base - ps * 0.32, ps, ["#C9667F", "#F6A9C0", "#FFE1EA"]);
  function portrait(key, hat, neck, start, alpha) {
    const age = now - start, wiggle = S.calm ? 0 : catPulse(age, 0.56);
    ctx.globalAlpha = alpha;
    drawCat(W / 2, base - ps * 0.52, ps, key, { wake: 1, hat, neck, noShadow: true,
      still: true, breathe: 1 + 0.014 * Math.sin((now + 3) * 1.5), sway: S.calm ? undefined : 0.7, clock: now + 3,
      lean: wiggle * Math.sin(age * 22) * 0.095, blink: wiggle, smile: wiggle });
    ctx.globalAlpha = 1;
  }
  if (previousLook) portrait(previousLook.hero, previousLook.hat, previousLook.neck, previousLook.wiggleT, Math.min(1, 2 - 2 * blend));
  if (blend) portrait(S.hero, tryHat, tryNeck, wiggleT, Math.min(1, 2 * blend));
  y = base + 8;

  // her cat's name: a real text box placed over the canvas (see main.js)
  nameBox = { x: W / 2 - 105, y, w: 210, h: 44 };
  y += 50;
  if (bioH) { fitLabel(t("b_" + S.hero), W / 2, y + 6, 14, W - 40, SOFT, 700); y += bioH; }
  y += more;

  // the cats: her own shows the name she gave it, the others their own names
  label(t("tab_cats"), 20, y + head / 2 - 1, 15, INK, 800, "left");
  y += head;
  drawRow("cats", HEROES.length, Math.max(0, HEROES.indexOf(S.hero)), y, cw, cellH, (i, cx, yy) => {
    const k = HEROES[i], on = k === S.hero, locked = !catOpen(k), ly = yy + cellH - 9;
    cellBox(cx, yy, cw, cellH, on, false, locked);
    ctx.globalAlpha = locked ? 0.5 : 1;
    const was = previousLook ? previousLook.hero === k : on;
    const wake = lerp(was ? 1 : 0, on ? 1 : 0, blend);
    drawCat(cx, yy + cellH * 0.42, Math.min(cw * 0.62, cellH * 0.54) * 1.1, k,
      { seed: i * 1.7, wake, still: true, noShadow: true, wag: 0 });
    ctx.globalAlpha = 1;
    if (locked) cellPrice(cx, ly, String(CAT_STARS[k]), true); else fitLabel(catName(k), cx, ly, 12, cw - 8, INK, 700);
    return () => pickCat(k);
  });
  y += cellH + gap + more;

  // the outfits: hats first, then neck things. One of each can be worn together.
  label(t("outfits"), 20, y + head / 2 - 1, 15, INK, 800, "left");
  y += head;
  const outfits = OUTFITS.filter(q => !q.season || S[q.slot + "s"].includes(q.id));
  const wornAt = Math.max(0, outfits.findIndex(q => q.id === (S.hat || S.neck)));
  drawRow("outfits", outfits.length, wornAt, y, cw, cellH, (i, cx, yy) => {
    const q = outfits[i], hat = q.slot === "hat", ly = yy + cellH - 9;
    const on = (hat ? S.hat : S.neck) === q.id, owned = (hat ? S.hats : S.necks).includes(q.id);
    const trying = !!tryOn && tryOn.slot === q.slot && tryOn.id === q.id;
    cellBox(cx, yy, cw, cellH, on, trying, false);
    drawCat(cx, yy + cellH * 0.46, Math.min(cw * 0.62, cellH * 0.5), S.hero, { wake: 1, still: true, noShadow: true, seed: 5, wag: 0,
      hat: hat ? q.id : "", neck: hat ? "" : q.id });
    if (owned) fitLabel(t((hat ? "hat_" : "neck_") + q.id), cx, ly, 12, cw - 8, INK, 700); else cellPrice(cx, ly, String(q.price), false);
    return () => pickWear(q.slot, q.id);
  });
  y += cellH + 4;
  if (tipH) fitLabel(tryOn ? t("buy_tip") : t("wear_tip"), W / 2, y + 12, 14, W - 32, SOFT, 700);
  myCatFresh = false;

  // the first visit has a Start button; after that the tab bar takes you anywhere
  if (setup) pillButton(W / 2 - 120, H - s.b - 66, 240, 50, t("start"), () => { S.setup = true; save(); go("home"); }, true);
}

/* ==================================================================
   NAME AND SAVING: her name, and her progress saved as a small file.
   "Save my progress" opens the phone's share sheet with a file, so she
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
}
// "today", "yesterday", "3 days ago"
function agoText(ms) {
  const days = Math.floor((new Date(todayKey()) - new Date(todayKey(new Date(ms)))) / 86400000);
  return days <= 0 ? t("today") : days === 1 ? t("yesterday") : t("days_ago", days);
}
function markSaved() { S.saved.at = Date.now(); S.saved.levels = Object.keys(S.stars).length; save(); }

// Save: a small text file holding the backup code. On an iPhone the share sheet
// offers "Save to Files", Notes, Telegram and so on. Elsewhere the file downloads.
function saveToFile() {
  const code = makeCode(), day = todayKey();
  const text = "Drop the Bean save, " + day + (S.player ? ", " + S.player : "") + "\n\n" + code + "\n\nTo load it: Settings, then Name and saving, then Load a saved file.\n";
  const name = "drop-the-bean-save-" + day + ".txt";
  const done = () => { markSaved(); toast(t("saved_ok")); sfx.coin(); };
  let file = null;
  try { file = new File([text], name, { type: "text/plain" }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: "Drop the Bean save" }).then(done, err => {
      if (err && err.name === "AbortError") return;          // she closed the share sheet: nothing saved, no fuss
      downloadFile(text, name, done);
    });
    return;
  }
  downloadFile(text, name, done);
}
function downloadFile(text, name, done) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) {                                              // last resort: copy the code itself
    return copyCode();
  }
  done();
}
// Load: she picks the saved file; if it holds a good save, a card asks before replacing anything.
function loadFromFile() { fileInput.value = ""; fileInput.click(); }
function gotFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const got = readCode(String(reader.result || ""));
    if (!got) { if (LEVELS.length) toast(t("bad_file")); sfx.no(); return; }
    overlay = { kind: "loadsave", t: 0, delay: 0, at: time, got };
  };
  reader.onerror = () => { toast(t("bad_file")); sfx.no(); };
  reader.readAsText(file);
}
function useSave(got) {
  // Keep her current game until the phone has saved the one she chose.
  got.saved.at = Date.now(); got.saved.levels = Object.keys(got.stars).length;
  if (!save(got)) return;
  S = got;
  homeFavorite = null; catFromShop = false; shopTry = {};
  nameInput.value = S.names[S.hero] || ""; nameInput.placeholder = CATS[S.hero].name;
  page = -1; albumPage = 0; chapVisited = false; restoreArmed = 0; overlay = null;
  go("home");
  toast(refundMessage() || t("restored")); sfx.magic();
}
const cardWake = o => S.calm ? 1 : catEase(time - o.at, 0.26);
function drawLoadCard() {
  const o = overlay;
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.max(220, Math.min(320, W - 40)), lines = wrapLines(t("load_sure", starSum(o.got)), cw - 48, 17, 700);
  const ch = 96 + lines.length * 24 + 120, x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  drawCat(W / 2, y + 44, 56, o.got.hero, { wake: cardWake(o), still: true, noShadow: true, hat: o.got.hat, neck: o.got.neck });
  lines.forEach((ln, i) => label(ln, W / 2, y + 96 + i * 24, 17, INK, 700));
  const by = y + 96 + lines.length * 24 + 8;
  pillButton(x + 28, by, cw - 56, 46, t("load_yes"), () => useSave(o.got), true);
  pillButton(x + 28, by + 56, cw - 56, 40, t("load_no"), () => { overlay = null; }, false);
  if (time - o.at < 0.3) buttons = [];                       // no accidental double tap
}

async function copyCode() {
  const code = makeCode();
  codeBox.value = code;
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(code); copied = true; }
  } catch (e) { /* try the older way below */ }
  if (!copied) {
    codeBox.focus(); codeBox.select();
    try { copied = document.execCommand("copy"); } catch (e) { /* she can still copy by hand */ }
    codeBox.blur();
  }
  if (!copied) { showCode = true; toast("Press and hold your code to copy it."); return; }
  markSaved(); toast(t("saved_copy"));
}
function restoreFromCode() {
  const got = readCode(restoreBox.value);
  if (!got) { if (LEVELS.length) toast(t("bad_code")); sfx.no(); restoreArmed = 0; return; }
  overlay = { kind: "loadsave", t: 0, delay: 0, at: time, got };
}

function drawBackup() {
  const s = safeArea();
  roundButton(16, topY + 6, 44, "back", () => go(backupFrom));
  fitLabel(t("backup"), W / 2, topY + 28, 24, W - 2 * 76, INK, 900);
  const bw = Math.min(320, W - 40), x = (W - bw) / 2;
  let y = topY + 74;
  label(t("your_name"), W / 2, y, 14, INK, 800);
  playerBox = { x, y: y + 12, w: bw, h: 44 };
  y += 80;
  // the two big buttons: save, load
  pillButton(x, y, bw, 52, t("save_now"), saveToFile, true);
  y += 66;
  fitLabel(S.saved.at ? t("last_saved", agoText(S.saved.at)) : t("never_saved"), W / 2, y, 14, bw, S.saved.at ? INK : "#B8234F", 800);
  fitLabel(t("save_file_note"), W / 2, y + 20, 14, bw, SOFT, 700);
  y += 44;
  pillButton(x, y, bw, 46, t("load_file"), loadFromFile, false, { fill: "#FFFFFF" });
  y += 64;
  // the old way, for anyone who prefers a code: hidden until asked for
  if (!showCode) {
    pillButton(x + bw * 0.2, y, bw * 0.6, 36, t("or_code"), () => { showCode = true; codeBox.value = makeCode(); }, false, { fill: "#E6EEFF", text: 0.42 });
    codeBoxAt = null; restoreBoxAt = null;
    return;
  }
  const room = H - s.b - y;
  const boxH = room > 300 ? 64 : 48;
  label(t("your_code"), W / 2, y, 13, INK, 800);
  codeBoxAt = { x, y: y + 10, w: bw, h: boxH };
  y += boxH + 18;
  pillButton(x, y, bw, 38, t("copy"), copyCode, false, { fill: "#FFFFFF", text: 0.42 });
  y += 54;
  label(t("have_code"), W / 2, y, 13, INK, 800);
  restoreBoxAt = { x, y: y + 10, w: bw, h: boxH };
  y += boxH + 18;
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
const PU_ICON = { hint: ["bulb", "#F2A900"], snooze: ["clock", "#3B8BEF"], treat: [pawIcon, "#E44976"], peek: [peekIcon, "#7662CE"] };
function buyPowerup(id) {
  const name = t("pu_" + id), price = POWERUPS.find(q => q.id === id).price;
  askBuy({ name, price, pic: ["pu", id] }, () => { S.pu[id] = (S.pu[id] || 0) + 1; });
}

// Shop entries refer to the original items. Prices and ownership are read again on each
// purchase, so a gift or a piece bought in Decorate always counts towards a collection.
const COLLECTIONS = [
  { id: "first_nap", price: 180, ids: ["bow", "b_box", "y_yarn"] },
  { id: "rainy_afternoon", price: 650, ids: ["cap", "b_rain", "c_round"] },
  { id: "little_royalty", price: 1200, ids: ["crown", "bowtie", "d_gold"] },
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
function shopUsing(q) {
  if (shopWear(q)) return S[q.kind] === q.id;
  if (q.kind === "room") return roomPut(q.item.spot) === q.id;
  if (q.kind === "style") return styleNow(styleRoom(q.item)) === q.item;
  return false;
}
const shopRetail = q => q.kind === "style" ? q.item.put.reduce((sum, id) => sum + roomItem(id).price, 0) : q.item.price;
function shopPrice(q) {
  if (q.kind === "style") return styleCost(q.item);
  if (q.kind === "set") {
    const credit = q.parts.reduce((sum, p) => sum + shopRetail(p) - shopPrice(p), 0);
    return Math.max(0, q.item.price - credit);
  }
  return shopOwned(q) ? 0 : q.item.price;
}
function shopList(filter) {
  if (filter === "favorites") {
    const all = SHOP_FILTERS.slice(0, -1).flatMap(shopList);
    const byId = new Map(all.map(q => [q.id, q]));
    return S.favorites.map(id => byId.get(id)).filter(Boolean);
  }
  if (filter === "sets") {
    const all = ["hat", "neck", "bedroom"].flatMap(shopList);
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
  return R.catalog.filter(q => !q.item.secret || roomOwns(q.id));
}

// Try-ons live only in the dressing room. Tapping the action applies just the selected piece.
let shopTry = {}, shopVel = 0, shopDrag = null, shopBox = null, lastFilter = "hat";
function shopSelect(q) {
  S.shop.picks[S.shop.filter] = q.id;
  if (shopWear(q)) shopTry[q.kind] = q.id;
}
function shopFilter(filter) {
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
const inFlight = id => purchase && !S.calm && purchase.q.id === id && time - purchase.at < 0.48;
function wearTarget(x, y, size) {
  const { kind, id } = purchase.q;
  const dx = id === "bow" ? -0.24 : id === "flower" ? 0.24 : 0;
  purchase.target = [x + dx * size, y + size * (kind === "hat" ? -0.34 : 0.17)];
}
function drawPurchase() {
  const { target, bank, q, price, at } = purchase;
  if (!target) return;
  const age = time - at, [x, y] = target;
  ctx.save();
  if (S.calm) {
    ctx.globalAlpha *= 0.27 * catPulse(age, 0.52);
    oval(x, y, 36, 28); fs("#FFF3D4");
  } else {
    if (bank && price) for (let i = 0; i < 3; i++) {
      const u = clamp01((age - i * 0.06) / 0.36);
      if (u > 0 && u < 1) {
        ctx.globalAlpha = 1 - catEase(u - 0.68, 0.32);
        drawCoin(lerp(bank[0], x, u), lerp(bank[1], y, u) - 33 * Math.sin(u * Math.PI), 8);
      }
    }
    if (age < 0.48) {
      const k = catEase(age - 0.06, 0.42);
      ctx.globalAlpha = catEase(age, 0.12);
      ctx.translate(lerp(W / 2, x, k), lerp(H / 2 - 41, y, k) - 32 * Math.sin(k * Math.PI));
      ctx.rotate(-0.18 * Math.sin(k * Math.PI));
      shopArt(q, 0, 0, 56 + 7 * Math.sin(k * Math.PI));
    } else {
      const u = catEase(age - 0.48, 0.34);
      ctx.globalAlpha = (1 - u) * 0.89;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        oval(x + Math.cos(a) * (15 + 38 * u), y + Math.sin(a) * (10 + 23 * u), 13 - 5 * u, 10 - 5 * u);
        fs(i % 2 ? "#FFF2D2" : "#FFFFFF");
      }
      ctx.globalAlpha = 1;
      glints(x, y, 57, 35, age - 0.5, 8, 9);
    }
  }
  ctx.restore();
}

function shopAction(id) {
  if (overlay || screen !== "shop") return;
  const q = shopList(S.shop.filter).find(it => it.id === id);
  if (!q || shopUsing(q)) return;
  if (q.kind === "set") {
    if (!shopOwned(q)) askBuy({ name: q.name, price: shopPrice(q), pic: ["set", id] }, () => takeCollection(q));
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
function shopUpdate(dt) {
  if (shopDrag || !shopVel || !shopBox || overlay) return;
  shopScroll((S.shop.scroll[S.shop.filter] || 0) + shopVel * dt);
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
  if (shopUsing(q)) return t(shopWear(q) ? "wearing" : "placed");
  if (shopOwned(q)) return t("owned");
  if (shopPrice(q) > S.coins) return t("shop_need", shopPrice(q) - S.coins);
  return "";
}
function shopButtonText(q) {
  if (shopUsing(q) || (q.kind === "set" && shopOwned(q))) return shopStatus(q);
  if (shopOwned(q)) return t(shopWear(q) ? "shop_wear" : "shop_place");
  const price = shopPrice(q);
  if (!price) return t("shop_free");
  if (price > S.coins) return shopStatus(q);
  return (shopWear(q) ? t("buy_wear") : shopDecor(q) ? t("buy_place") : t("shop_buy", q.name)) + " · " + price;
}
function shopCard(q, x, y, w, h, selected) {
  const cx = x + w / 2;
  rr(x, y + 3, w, h, 17); fs(selected ? "#DE8D42" : "#A5BADF");
  rr(x, y, w, h, 17); fs(selected ? "#FFF1C6" : "#FFFDF9", selected ? "#E97F20" : null, 2.5);
  const price = shopPrice(q), short = price > S.coins;
  shopArt(q, cx, y + (short ? 21 : 29), short ? 32 : 43);
  if (S.favorites.includes(q.id)) { ctx.fillStyle = "#D64069"; drawHeart(x + w - 14, y + 15, 19); }
  const lines = twoLines(q.name, w - 10);
  lines.forEach((line, i) => fitLabel(line, cx, y + (short ? 51 : 66) + (i - (lines.length - 1) / 2) * 15, 14, w - 8, INK, 800));
  if (shopOwned(q) || !price) fitLabel(shopOwned(q) ? shopStatus(q) : t("get"), cx, y + 92, 14, w - 8, "#297454", 800);
  else {
    const py = y + (short ? 75 : 92);
    drawCoin(cx - (price >= 1000 ? 21 : 16), py - 1, 8);
    label(String(price), cx + 10, py, 15, short ? SOFT : "#904415", 800);
    if (short) fitLabel(t("shop_short", price - S.coins), cx, y + 93, 14, w - 8, SOFT);
  }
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
  ctx.translate(ox, oy); ctx.scale(k, k);
  clipRoom();
  roomTry = style ? { style: q.id } : { spot: q.item.spot, id: inFlight(q.id) ? purchase.before : q.id };
  try {
    R.base({});
    const order = R.spots.filter(sp => SPOT_AT[sp].layer && roomShow(sp))
      .sort((a, b) => SPOT_AT[a].layer - SPOT_AT[b].layer || (SPOT_AT[a].depth || 0) - (SPOT_AT[b].depth || 0));
    for (const sp of order) {
      const at = SPOT_AT[sp];
      ctx.save(); ctx.translate(at.x, at.y); THINGS[roomShow(sp)](); ctx.restore();
    }
  } finally { roomTry = null; ctx.restore(); }
}
function shopPreview(q, x, y, w, h) {
  const artW = Math.floor(w * 0.47), cx = x + artW / 2, tx = x + artW + (w - artW) / 2;
  const textW = w - artW - 16, mid = y + h / 2, small = h < 135;
  rr(x, y, w, h, 22); fs("#FFF8EA");
  if (!q) return;
  const set = q.kind === "set", help = q.kind === "pu";
  if (purchase && q.id === purchase.q.id) purchase.target = [cx, mid];
  if (shopDecor(q)) shopRoomPreview(q, x + 4, y + 4, artW - 4, h - 8);
  else if (help) {
    oval(cx, mid, h * 0.33, h * 0.33); fs("#E6EEFF");
    shopArt(q, cx, mid, h * 0.44);
  } else {
    stageBackdrop(x + 3, y + 3, artW - 3, h - 6);
    const wear = set ? Object.fromEntries(q.parts.filter(shopWear).map(p => [p.kind, p.id])) :
      { hat: S.hat, neck: S.neck, ...shopTry, [q.kind]: q.id };
    const ps = Math.min(artW * 0.78, h * (set ? 0.61 : 0.72)), base = y + h - (set ? h * 0.18 : ps * 0.14);
    if (purchase?.q.id === q.id && shopWear(q)) {
      wearTarget(cx, base - ps * 0.49, ps);
      if (inFlight(q.id)) wear[q.kind] = purchase.before;
    }
    cushion(cx, base - ps * 0.23, ps * 0.91, ["#C9667F", "#F6A9C0", "#FFE1EA"]);
    drawCat(cx, base - ps * 0.49, ps, S.hero, { ...wear, wake: 1, still: true, noShadow: true, wag: 0 });
    if (set) q.parts.filter(shopDecor).forEach((p, i) => shopArt(p, cx + (i ? 1 : -1) * artW * 0.26, y + h * 0.81, h * 0.3));
  }
  const fx = x + w - 24, fy = y + 23, liked = S.favorites.includes(q.id);
  ctx.fillStyle = liked ? "#E74771" : "#FFFDF9"; drawHeart(fx, fy + 1, 29);
  ctx.lineWidth = 2.2; ctx.strokeStyle = "#C83C65"; ctx.stroke();
  buttons.push({ x: fx - 22, y: fy - 22, w: 44, h: 44, onTap: () => shopFavorite(q) });
  fitLabel(q.name, tx - 18, fy, 18, textW - 36, INK, 900);
  const priceLine = shopStatus(q) || t("shop_cost", shopPrice(q));
  if (shopWear(q)) {
    if (!small) {
      fitLabel(catName(S.hero), tx, mid - 10, 18, textW, INK, 800);
      fitLabel(priceLine, tx, mid + 12, 14, textW, SOFT);
    }
    pillButton(tx - 55, y + h - 48, 110, 36, small ? catName(S.hero) : t("mycat"), visitMyCat, false, { text: 0.42 });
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
  labels.forEach(([id, name, unlock], i) => {
    const left = x + i * step, on = id === active;
    if (on && secondary) { rr(left + 2, y + 5, step - 4, 34, 17); fs("#FFE7AA", "#EEAF51", 1.5); }
    if (on && !secondary) { rr(left + step * 0.21, y + 35, step * 0.58, 4, 2); fs("#CF5B16"); }
    fitLabel(t(name), left + step / 2, y + (unlock ? 14 : secondary ? 22 : 19), secondary ? 15 : 18, step - 9, on ? "#893B0C" : INK, on ? 900 : 700);
    if (unlock) fitLabel(t("shop_after", unlock), left + step / 2, y + 30, 14, step - 8, SOFT);
    buttons.push({ x: left, y, w: step, h: 44, onTap: () => choose(id) });
  });
}
function drawShop() {
  const m = S.shop, f = m.filter, favorites = f === "favorites", ri = ROOMS.findIndex(r => r.id === f);
  const locked = ri >= 0 && !roomOpen(ri), help = f === "help";
  const bottom = H - safeArea().b, wide = W > 570 && H < 520;
  const w = Math.min(440, W - 28), x = (W - w) / 2;
  roundButton(x + 3, topY + 2, 42, "back", leaveShop);
  coinPill(x + w - 86, topY + 6);
  label(t("shop"), W / 2, topY + 23, 26, INK, 900);
  let y = topY + (bottom < 520 ? 48 : 51);
  shopTabs([[m.outfits, "outfits"], [m.room, "t_room"], ["help", "shop_help"]], f, x, y, w, shopFilter);
  y += 44;
  if (!help && !favorites) {
    shopTabs(ri >= 0 ? ROOMS.map((r, i) => [r.id, "room_" + i, !roomOpen(i) && ROOM_OPEN_AT[i]]) :
      [["hat", "tab_hats"], ["neck", "neckwear"], ["sets", "collections"]], f, x, y, w, shopFilter, true);
    y += 44;
  }
  const list = shopList(f).filter(q => !m.affordable || shopPrice(q) <= S.coins);
  const selected = list.find(q => q.id === m.picks[f]) || list[0];
  const foot = bottom - (bottom < 520 ? 64 : 68), px = wide ? 12 : x, pw = wide ? W / 2 - 20 : w;
  const ph = Math.max(92, Math.min(foot - y - (wide ? 12 : 160), bottom < 700 ? 170 : 184));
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
    buttons.push({ x: left, y, w: width / 2, h: 44, onTap: action });
  };
  toggle(gridX, t("affordable"), m.affordable, () => { m.affordable = !m.affordable; m.scroll = {}; shopVel = 0; });
  toggle(gridX + width / 2, t("favorites"), favorites, () => shopFilter(favorites ? lastFilter : "favorites"));
  y += 44;
  const step = 116, cw = (width - 18) / 3, height = foot - y;
  shopBox = { x: gridX, y, w: width, h: height, max: Math.max(0, Math.ceil(list.length / 3) * step - height - 5) };
  shopScroll(m.scroll[f] || 0);
  const scroll = m.scroll[f];
  ctx.save(); ctx.beginPath(); ctx.rect(gridX - 3, y, width + 6, height); ctx.clip();
  const first = Math.floor(scroll / step) * 3, end = Math.min(list.length, Math.ceil((scroll + height) / step) * 3);
  for (let i = first; i < end; i++) {
    const q = list[i], left = gridX + i % 3 * (cw + 9), top = y + 2 + Math.floor(i / 3) * step - scroll;
    shopCard(q, left, top, cw, 105, q === selected);
    const hit = Math.max(y, top), h = Math.min(foot, top + 109) - hit;
    if (h >= 44) buttons.push({ x: left, y: hit, w: cw, h, onTap: () => { shopSelect(q); sfx.peek(); } });
  }
  ctx.restore();
  if (shopBox.max > 0) {
    const thumb = Math.max(22, height * height / (height + shopBox.max));
    rr(gridX + width + 5, y + (height - thumb) * scroll / shopBox.max, 4, thumb, 2); fs("#8194BF");
  }
  const action = selected ? () => shopAction(selected.id) : () => {
    if (locked) shopFilter("bedroom");
    else {
      m.affordable = false;
      if (favorites && !list.length) shopFilter(lastFilter);
    }
  };
  const disabled = selected && (shopUsing(selected) || (selected.kind === "set" && shopOwned(selected)) || shopPrice(selected) > S.coins);
  const caption = selected ? shopButtonText(selected) : t(locked ? "room_0" : "all_items");
  if (disabled) {
    rr(x, foot + 5, w, 52, 26); fs("#FFF8EC");
    fitLabel(caption, W / 2, foot + 31, 18, w - 20, INK, 800);
  } else pillButton(x, foot + 5, w, 52, caption, action, !!selected);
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
function chapListBox() { const s = safeArea(); const top = topY + 62, bottom = Math.max(top + CHAP_ROW, H - s.b - 76); return { top, bottom, h: bottom - top }; }
const chapCount = () => Math.max(1, Math.ceil(LEVELS.length / CHAPTER_SIZE));
const chapMax = () => Math.max(0, chapCount() * CHAP_ROW - chapListBox().h + 8);
function openChapters() {
  go("chapters");
  const box = chapListBox(), here = page < 0 ? pageOf(nextUnsolved()) : page;
  if (!chapVisited) chapScroll = Math.max(0, Math.min(chapMax(), here * CHAP_ROW - box.h / 2 + CHAP_ROW / 2));
  chapVel = 0; chapDrag = null; chapVisited = true;
}
function chaptersUpdate(dt) {
  if (chapDrag || !chapVel) return;
  chapScroll += chapVel * dt;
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
  const s = safeArea(), box = chapListBox(), here = pageOf(nextUnsolved());
  roundButton(16, topY + 6, 44, "back", () => go("levels"));
  starPill(W - 16 - 86, topY + 11);
  fitLabel(t("chapters"), W / 2, topY + 28, 26, W - 2 * 108, INK, 900);
  chapScroll = Math.max(0, Math.min(chapMax(), chapScroll));
  const rw = Math.max(200, Math.min(380, W - 24)), rx = (W - rw) / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, box.top, W, box.h); ctx.clip();
  const first = Math.max(0, Math.floor(chapScroll / CHAP_ROW)), last = Math.min(chapCount() - 1, Math.ceil((chapScroll + box.h) / CHAP_ROW));
  for (let n = first; n <= last; n++) {
    const y = box.top + 4 + n * CHAP_ROW - chapScroll, h = CHAP_ROW - 10, mine = n === here;
    const down = !chapDrag && pressedIn(rx, y, rw, h) ? 3 : 0;
    if (!down) { rr(rx, y + 4, rw, h, 18); ctx.fillStyle = mine ? "#D4620A" : "#8FB4E3"; ctx.fill(); }
    rr(rx, y + down, rw, h, 18); ctx.fillStyle = mine ? "#FFF0B3" : "#FFFFFF"; ctx.fill();
    if (mine) { ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 3; ctx.stroke(); }
    chapterSwatch(n, rx + 8, y + 7 + down, h - 14);
    const [got, max] = chapterStars(n), tx = rx + h + 6, starsW = 84;
    const room = rw - h - starsW - 14;
    leftLabel(mine ? t("chapter_n", n + 1) + ".  " + t("you_here") : t("chapter_n", n + 1), tx, y + 18 + down, 12, room, mine ? "#9C3A00" : SOFT);
    leftLabel(chapterName(n), tx, y + 38 + down, 16, room, INK);
    const top = Math.max(y, box.top), bottom = Math.min(y + h + 4, box.bottom);
    if (bottom - top >= 44) buttons.push({ x: rx, y: top, w: rw, h: bottom - top, onTap: () => { page = n; go("levels"); } });
    if (chestReady(n)) {                                    // 3 stars on all 25: a treasure chest waits here
      const cx = rx + rw - starsW / 2, cy = y + h / 2 + down;
      drawChest(cx, cy + 4, 34, false);
      label(t("open_chest"), cx, cy + 22, 12, "#9C3A00", 800);
      if (bottom - top >= 44) buttons.push({ x: rx + rw - starsW, y: top, w: starsW, h: bottom - top, onTap: () => openChest(n) });
    } else {
      drawStar(rx + rw - starsW + 6, y + h / 2 + down, 9, got > 0);
      label(`${got} / ${max}`, rx + rw - starsW + 20, y + h / 2 + 1 + down, 14, INK, 800, "left");
    }
  }
  ctx.restore();
  // a soft edge where the list scrolls under the title and the button
  for (const [y0, dir] of [[box.top, 1], [box.bottom, -1]]) {
    ctx.save(); ctx.translate(0, y0); ctx.scale(1, dir);
    ctx.fillStyle = roomShade(0, 14, "rgba(20, 28, 90, 0.12)", "rgba(20, 28, 90, 0)");
    ctx.fillRect(0, 0, W, 14); ctx.restore();
  }
  const pw = Math.min(260, W - 72);
  pillButton(W / 2 - pw / 2, H - s.b - 64, pw, 48, t("where"), () => { page = here; go("levels"); }, true);
}

/* ==================================================================
   GAME
=================================================================== */
function drawGuide() {
  if (drag || aim || overlay || thinking || assist || leaving.length || guideIdx >= guideRuns.length) return;
  const g = guideRuns[guideIdx], bed = beds.find(b => b.id === g.bed);
  if (!bed || bed.r !== g.start[0] || bed.c !== g.start[1]) return;      // the player went their own way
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
  const x = 16, w = Math.max(120, W - 32), y = topY + 62, h = 44;
  rr(x, y + 4, w, h, 22); ctx.fillStyle = "rgba(10, 16, 60, 0.25)"; ctx.fill();
  rr(x, y, w, h, 22); ctx.fillStyle = INK; ctx.fill();
  ctx.fillStyle = "#FFFFFF"; oval(x + 24, y + 22, 15, 15); ctx.fill();
  drawIcon(PU_ICON[aim][0], x + 24, y + 22, 0.62, PU_ICON[aim][1]);
  const mid = x + 44 + (w - 58) / 2;
  fitLabel(t("aim_" + aim), mid, y + 15, 15, w - 62, "#FFFFFF", 800);
  fitLabel(t("aim_cancel"), mid, y + 32, 12, w - 62, "rgba(255, 255, 255, 0.82)", 700);
}

// One pill in the middle of the top row: the clock and the stars she would win right now
// (in relaxed mode, the move goal). The pill turns warmer as stars slip away, the stars
// give one small hop when one is lost (not with calm motion), and it turns amber near the end.
function drawClockPill(py) {
  const now = starsNow();
  if (now < meterStars) meterJump = time;
  meterStars = now;
  const low = attemptTimer && timeLeft <= 10 && timerOn;
  const ph = 38, pw = Math.max(120, Math.min(208, W - 138)), px = W / 2 - pw / 2;
  rr(px, py + 3, pw, ph, ph / 2); ctx.fillStyle = low ? "#C28430" : now === 3 ? "#8FB4E3" : now === 2 ? "#D9A441" : "#D9788A"; ctx.fill();
  rr(px, py, pw, ph, ph / 2); ctx.fillStyle = low ? "#FFD17A" : now === 3 ? "#FFFFFF" : now === 2 ? "#FFEDB8" : "#FFD9DE"; ctx.fill();
  let sx = W / 2;                                     // where the three stars sit
  if (attemptTimer) {
    const tc = low ? "#734100" : INK, cx = px + 20, cy = py + ph / 2;
    ctx.strokeStyle = tc; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    oval(cx, cy, 8.5, 8.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 4.5); ctx.lineTo(cx, cy); ctx.lineTo(cx + 3.5, cy + 2); ctx.stroke();
    label(clock(timeLeft), px + 34, cy + 1, 18, tc, 800, "left");
    sx = px + pw - 46;
  } else {
    sx = px + pw - 45;
    fitLabel(t("move_count", slides, starMarks(L.best)[0]), px + (pw - 78) / 2 + 3, py + ph / 2 + 1, 15, pw - 94, INK, 800);
  }
  const jump = S.calm ? 0 : Math.max(0, 1 - (time - meterJump) / 0.5);
  ctx.save();
  if (jump > 0) { const k = 1 + Math.sin(jump * Math.PI) * 0.12; ctx.translate(sx, py + ph / 2); ctx.scale(k, k); ctx.translate(-sx, -py - ph / 2); }
  for (let k = 0; k < 3; k++) drawStar(sx + (k - 1) * 22, py + ph / 2, 8.5, k < now);
  ctx.restore();
}

// One cat on the floor: asleep, under a blanket, or behind a gate.
function drawFloorCat(r, c, cat, sc, wake) {
  const cx = gx + (c + 0.5) * cell, cy = gy + (r + 0.5) * cell, key = skin(cat.color);
  if (cat.hidden && !peeking()) { ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); drawBlanket(0, 0, cell * 0.95, cat.seed); ctx.restore(); }
  else {
    if (drag && drag.bed.color === cat.color) {                      // the held bed can take this one: soft glow
      ctx.fillStyle = CATS[key].bed; ctx.globalAlpha = S.calm ? 0.28 : 0.28 + Math.sin(time * 7) * 0.1;
      rr(cx - cell / 2 + 3, cy - cell / 2 + 3, cell - 6, cell - 6, cell * 0.16); ctx.fill(); ctx.globalAlpha = 1;
    }
    const peek = !S.calm && cat.peek < 1 ? 0.6 + 0.4 * easeOutBack(cat.peek) : 1;
    // Round out the overshoot against the floor. At rest the scale is
    // exactly one, so the cached sleeping head remains pixel-aligned.
    const press = Math.max(0, sc - 1);
    const stir = S.calm ? 0 : 4 * wake * (1 - wake);
    drawCat(cx, cy + cell * 0.35 * press, cell * 0.95, key, {
      seed: cat.seed, still: true, scale: sc * peek, hat: hatFor(key), neck: neckFor(key),
      nap: true, wake, wag: 0, breath: 1, sy: 1 - press, sx: 1 + 0.33 * press,
      tilt: 0.085 * stir, earL: 0.58 * stir, earR: 0.28 * stir,
    });
    if (S.shapes) {
      const sx = cx + cell * 0.3, sy = cy + cell * 0.3, sr = cell * 0.15;
      ctx.fillStyle = CATS[key].dark; oval(sx, sy, sr + 1.5, sr + 1.5); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; oval(sx, sy, sr, sr); ctx.fill();
      ctx.fillStyle = key === "w" ? INK : CATS[key].bed; drawShape(key, sx, sy, sr * 0.58);
    }
  }
  if (gateShut(cat)) drawGate(cx, cy, cell * sc, skin(cat.gate));
}

// The small "x3" bubble over a bed. It floats up and fades; with calm motion it stays still and only fades.
// A few small stitches of light. Positions are a function of age so a
// redraw, resize or missed frame never starts a second burst.
function glints(x, y, rx, ry, age, count = 6, size = 6) {
  if (S.calm || age < 0 || age >= 0.4) return;
  const d = 0.72 + 0.44 * catEase(age, 0.4);
  for (let i = 0; i < count; i++) {
    const a = i * 2 * Math.PI / count - 0.5;
    const k = catPulse(age - (i % 3) * 0.035, 0.31);
    ctx.fillStyle = i % 2 ? "#FFB641" : "#FFE28A";
    twinkle(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, k * size);
  }
}
function scaleAt(x, y, k) {
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
}
function bedShine(b) {
  const p = catPulse(b.leaveT - 0.08, 0.72);
  if (S.calm || !p) return;
  const ox = gx + b.x * cell, oy = gy + b.y * cell;
  const [x, y] = bedCenter(b, ox, oy);
  ctx.save();
  ctx.globalAlpha = p;
  bedPath(ox, oy, b.cells, -cell * 0.10, cell * 0.32); fs("rgba(255,222,123,0.34)");
  bedPath(ox, oy, b.cells, -cell * 0.035, cell * 0.29); fs("#FFF7BE");
  glints(x, y, x - ox + 9, y - oy + 9, (b.leaveT - 0.08) * 0.55, 10, cell * 0.13);
  ctx.restore();
}

function drawPopups() {
  for (const p of popups) {
    const k = clamp01(p.t / p.life), a = k < 0.12 ? k / 0.12 : k > 0.6 ? (1 - k) / 0.4 : 1;
    const y = Math.max(topY + 119, p.y - (S.calm ? 0 : k * cell * 0.56));
    ctx.save();
    ctx.globalAlpha = clamp01(a);
    if (!S.calm) scaleAt(p.x, y, 0.68 + 0.32 * easeOutBack(clamp01(p.t / 0.26)));
    const fs = Math.round(Math.max(13, Math.min(20, cell * 0.28))), bw = fs * 2.3, bh = fs * 1.5;
    rr(p.x - bw / 2, y - bh / 2, bw, bh, bh / 2); ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.strokeStyle = "#F7B6C8"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#FFFFFF"; oval(p.x - bw * 0.22, y + bh * 0.62, fs * 0.16, fs * 0.16); ctx.fill(); ctx.stroke();   // a tiny bubble under it
    label(p.text, p.x, y + 1, fs, "#C2456E", 900);
    glints(p.x, y, bw * 0.72, bh * 0.72, p.t - 0.08, 4, 4);
    ctx.restore();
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
  drawCat(x, y + squash * 23.68, 64, key, {
    sx: 1 + squash * 0.65, sy: 1 - squash, tailWag: lag => catArc(age - lag, 0.28) * 0.065,
    seed: i * 0.7, wake, noShadow: true, hat: hatFor(key), neck: neckFor(key),
    still: true, breath: S.calm ? 0 : 1, hop, lean, wag: 0,
    sway: win && !S.calm ? 0.7 : undefined, clock: time + i,
    earL: 0.9 * stir + 0.5 * joy, earR: 0.45 * stir + 0.5 * joy,
    tilt: win ? 0.07 * stir : (i % 2 ? -1 : 1) * (0.15 * stir + 0.08 * wake),
    content: win ? 0 : 1, smile: joy, tuck: 0.55 * joy,
  });
}

// Move toward the current spot in the bed, even if she keeps dragging it.
function drawTuck(fl) {
  const p = fl.f.t, u = clamp01((p - 0.1) / 0.9), e = catSine(u);
  const arc = 4 * u * (1 - u), push = catPulse(p, 0.22);
  const start = gx + (fl.f.fc + 0.5) * cell;
  const x = lerp(start, fl.tx, e);
  const y = lerp(gy + (fl.f.fr + 0.5) * cell, fl.ty, e) - arc * cell * 0.3;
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

function drawGame() {
  const s = safeArea(), TH = look();
  // Let the result take over the space behind the cats on short screens.
  const resultCard = overlay?.kind === "win" || overlay?.kind === "lose";
  const hud = resultCard ? 1 - catEase(overlay.t, 0.22) : 1;
  ctx.save();
  ctx.globalAlpha = hud;
  roundButton(16, topY + 6, 44, "pause", () => {
    if (overlay || finished || assist) return;
    paused = true; overlay = { kind: "pause", t: 0, delay: 0 };
  });
  if (H - topY >= 540) ctx.globalAlpha = 1;
  if (overlay && overlay.kind === "route" && overlay.warn) {
    fitLabel(t(starsNow() === 3 ? "route_short" : "route_warn"), W / 2, topY + 28, 16, W - 134, INK, 900);
  } else fitLabel(isDaily ? t("daily") : t("level", levelIndex + 1), W / 2, topY + 28, 24, W - 144, INK, 900);

  ctx.globalAlpha = hud;
  // second row: undo, the clock with its stars, restart (or what to tap, while a powerup is being aimed).
  // Each bed shows how many cats it still needs, so there is no "cats left" count.
  if (aim) drawAimBar();
  else {
    const py = topY + 66;
    roundButton(18, py - 1, 40, "undo", undo, { dim: !undoStack.length || !!overlay || !!assist });
    roundButton(W - 18 - 40, py - 1, 40, "restart", requestRestart, { dim: !!overlay || !!assist });
    drawClockPill(py);
  }
  ctx.restore();

  // board, in this chapter's colors
  const bw = cols * cell, bh = rows * cell, m = 12;
  rr(gx - m, gy - m + 8, bw + m * 2, bh + m * 2, 24); ctx.fillStyle = TH.trayDark; ctx.fill();
  rr(gx - m, gy - m, bw + m * 2, bh + m * 2, 24); ctx.fillStyle = TH.tray; ctx.fill();
  rr(gx - m + 4, gy - m + 4, bw + m * 2 - 8, 10, 6); ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = gx + c * cell, y = gy + r * cell;
    if (walls[r][c]) {
      rr(x + 3, y + 5, cell - 6, cell - 6, cell * 0.2); ctx.fillStyle = TH.wallDark; ctx.fill();
      rr(x + 3, y + 1, cell - 6, cell - 6, cell * 0.2); ctx.fillStyle = TH.wall; ctx.fill();
      rr(x + 8, y + 5, cell - 16, (cell - 6) * 0.3, cell * 0.12); ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
    } else if (oneway[r] && oneway[r][c] >= 0) {
      const k = r * cols + c, ft = arrowT[k] === undefined ? 9 : time - arrowT[k];
      drawArrowTile(x, y, cell, oneway[r][c], TH, S.calm ? (ft < 0.6 ? 0.5 : 0) : clamp01(1 - ft / 0.6), r, c);
    } else if (creaky[r] && creaky[r][c] === 1) {
      drawPlank(x, y, cell);
    } else if (creaky[r] && creaky[r][c] === 2) {
      rr(x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.16); ctx.fillStyle = TH.tiles[(r + c) % 2]; ctx.fill();
      drawHole(x, y, cell, S.calm ? 1 : clamp01((time - (holeT[r * cols + c] === undefined ? -9 : holeT[r * cols + c])) / 0.25));
    } else {
      rr(x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.16);
      ctx.fillStyle = TH.tiles[(r + c) % 2]; ctx.fill();
      const rug = rugs[r * cols + c];
      if (rug) drawRug(x + cell / 2, y + cell / 2, cell, skin(rug));
      // Let the picture stay behind as its cats are tucked in. These
      // pastel prints are just floor, with no effect on a slide.
      if (L.picture && CAST.includes(L.map[r][c])) {
        const heart = L.picture === "heart", star = !heart && c === cols - 1;
        ctx.fillStyle = heart ? "#FFD5E3" : star ? "#FFE9A5" : "#D7D4FF";
        ctx.fill();
        if (!floorCats[r][c]) {
          ctx.save();
          ctx.translate(x + cell / 2, y + cell / 2);
          ctx.fillStyle = heart ? "#ED91AD" : star ? "#E3B342" : "#9B98D9";
          drawMotif(star ? "star" : L.picture, cell * 0.23);
          ctx.restore();
        }
      }
    }
  }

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
  for (const b of leaving) bedShine(b);
  for (const b of leaving) drawBed(b, false);                          // under the others, so nothing hides a live bed
  for (const b of beds) if (!drag || drag.bed !== b) drawBed(b, false, bedIn(b.id));
  if (drag) drawBed(drag.bed, true);
  for (const fl of flying) drawTuck(fl);

  // An arrow under a bed peeks out at the bottom left, away from sleepy faces.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!(oneway[r] && oneway[r][c] >= 0) || !bedAtCell(r, c, null)) continue;
    const k = r * cols + c, ft = arrowT[k] === undefined ? 9 : time - arrowT[k], fl = ft < 0.6 ? 1 - ft / 0.6 : 0;
    const held = !S.calm && drag && bedAtCell(r, c, null) === drag.bed ? -3 : 0;
    ctx.globalAlpha = S.calm ? 0.92 - 0.3 * fl : 0.92;
    chevron(gx + (c + 0.22) * cell, gy + (r + 0.79) * cell + held, cell * 0.14 * (S.calm ? 1 : 1 + fl * 0.2), oneway[r][c], fl > 0 ? "#C22B3F" : "#FFFFFF", fl > 0 ? "#FFFFFF" : "rgba(20, 28, 90, 0.75)");
    ctx.globalAlpha = 1;
  }

  if (aim) {                                                           // every bed glows and can be tapped
    for (const b of beds) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.12 + 0.2 * beat})`;
      bedPath(gx + b.x * cell, gy + b.y * cell, b.cells, cell * 0.05, cell * 0.26); ctx.fill();
      for (const [dr, dc] of b.cells) buttons.push({ x: gx + (b.c + dc) * cell, y: gy + (b.r + dr) * cell, w: cell, h: cell, onTap: () => hintBed(b) });
    }
  }
  for (const f of effects) {
    const a = Math.max(0, f.life / f.max);
    ctx.globalAlpha = a;
    if (f.type === "heart") { ctx.fillStyle = f.color; drawHeart(f.x, f.y, cell * 0.26); }
    else if (f.type === "puff") { ctx.fillStyle = f.color; oval(f.x, f.y, 4 + (1 - a) * 9, 4 + (1 - a) * 9); ctx.fill(); }
    else if (f.type === "glint") { ctx.fillStyle = f.color; twinkle(f.x, f.y, Math.max(1, cell * 0.11 * (0.5 + a))); }
    else if (f.type === "splinter") {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot * 2);
      ctx.fillStyle = f.color; ctx.fillRect(-cell * 0.07, -cell * 0.025, cell * 0.14, cell * 0.05); ctx.restore();
    }
    else {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = f.color; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const rad = i % 2 ? 2.5 : 7 * a + 2; const an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawPopups();
  drawGuide();

  // Keep Peek next to Hint only as long as there is a blanket.
  const by = H - s.b - 92;
  if (finished || overlay || assist) {
    buttons = [];
    if (assist) fitLabel(t("paw_busy"), W / 2, by + 36, 17, W - 30, INK, 800);
    return;
  }
  const pus = hasBlanket() ? ["hint", "peek", "treat"] : ["hint", "treat"];
  const use = { hint: useHint, treat: useTreat, peek: usePeek };
  const step = Math.min(92, W - 32 - 54);
  pus.forEach((id, i) => {
    const x = W / 2 + (i - (pus.length - 1) / 2) * step - 27, count = S.pu[id];
    const think = thinking && thinking.id === id, active = id === "peek" && peeking();
    if (aim === id || think || active) {                                       // the one being aimed (or thinking) wears a ring
      ctx.fillStyle = PU_ICON[id][1]; ctx.globalAlpha = 0.3 + 0.25 * beat; oval(x + 27, by + 29, 35, 35); ctx.fill(); ctx.globalAlpha = 1;
    }
    roundButton(x, by, 54, PU_ICON[id][0], use[id],
      { color: PU_ICON[id][1], badge: think ? undefined : active ? Math.ceil((peekUntil - performance.now()) / 1000) : count > 0 ? count : "+", dim: active });
    if (think) {                                                       // thinking: three dots take the place of the count
      const bx = x + 54 - 6, bdy = by + 6;
      rr(bx - 16, bdy - 9, 32, 18, 9); ctx.fillStyle = INK; ctx.fill();
      for (let k = 0; k < 3; k++) {
        const hop = S.calm ? 0 : Math.max(0, Math.sin(time * 9 - k * 0.9)) * 3;
        ctx.fillStyle = "#FFFFFF"; oval(bx - 8 + k * 8, bdy - hop, 2.6, 2.6); ctx.fill();
      }
    }
    fitLabel(think ? t("thinking") : t("pu_" + id), x + 27, by + 70, 13, step - 6, INK, 800);
  });

  if (rugLesson() && !slides && !overlay && gy + bh + 36 < by) {
    fitLabel(t("rug_hint"), W / 2, by - 32, 15, W - 28, INK, 700);
  }
  if (hintWordsShown() && !overlay) {                                  // words for the first two teaching levels
    const lines = t(L.hint), hy = by - 52;
    if (Array.isArray(lines)) lines.forEach((line, i) => fitLabel(line, W / 2, hy + i * 22, 15, W - 28, INK, 700));
  }
}

/* ---------- twist cards ---------- */
// A small picture of a twist on a floor tile, centred on cx, cy, s wide.
function drawTwistPic(kind, cx, cy, s) {
  const TH = look(), x = cx - s / 2, y = cy - s / 2;
  rr(x + 1.5, y + 1.5, s - 3, s - 3, s * 0.16); ctx.fillStyle = TH.tiles[0]; ctx.fill();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (kind === "creaky") drawPlank(x, y, s);
  else if (kind === "oneway") drawArrowTile(x, y, s, 3, TH, 0, 0, 0);
  else if (kind === "rug") drawRug(cx, cy, s, skin("p"));
  else if (kind === "yarn") drawYarn(cx, cy - s * 0.04, s, 0.5);
  else if (kind === "blanket") drawBlanket(cx, cy, s * 0.95, 1);
  else if (kind === "gate") { drawCat(cx, cy, s * 0.9, "o", { still: true, noShadow: true, seed: 1 }); drawGate(cx, cy, s, "b"); }
  else {                                                    // a little bed: rails (arrows) or a padlock with its key
    const C = CATS[kind === "rail" ? "o" : "b"], m = s * 0.1;
    rr(x + m, y + m, s - 2 * m, s - 2 * m, s * 0.24); ctx.fillStyle = C.dark; ctx.fill();
    rr(x + m * 1.6, y + m * 1.6, s - 3.2 * m, s - 3.2 * m, s * 0.2); ctx.fillStyle = C.bed; ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    if (kind === "rail") {
      rr(cx - s * 0.3, cy - s * 0.12, s * 0.6, s * 0.24, s * 0.12); ctx.fill();
      ctx.fillStyle = C.dark;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + d * s * 0.24, cy); ctx.lineTo(cx + d * s * 0.08, cy - s * 0.09); ctx.lineTo(cx + d * s * 0.08, cy + s * 0.09); ctx.closePath(); ctx.fill(); }
    } else {
      const [pc, pd] = PAIR[0], r = s * 0.2;
      ctx.fillStyle = pd; oval(cx, cy + 1.5, r + 2, r + 2); ctx.fill(); ctx.fillStyle = pc; oval(cx, cy, r, r); ctx.fill();
      ctx.strokeStyle = "#FFFFFF"; ctx.fillStyle = "#FFFFFF"; ctx.lineWidth = r * 0.22;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.15, r * 0.3, Math.PI, 0); ctx.stroke();
      rr(cx - r * 0.48, cy - r * 0.15, r * 0.96, r * 0.68, r * 0.16); ctx.fill();
    }
  }
}
// The card: a picture of the twist and its words, with an OK button.
function drawTwistCard() {
  const o = overlay, tw = TWISTS[o.tw];
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.min(320, W - 40), x = (W - cw) / 2, words = t(tw[0]);
  const lines = wrapLines(words[0], cw - 40, 17, 800).concat(wrapLines(words[1], cw - 40, 14, 700));
  const ch = 214 + lines.length * 22 + 66, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  label(t("twist_new"), W / 2, y + 36, 22, INK, 900);
  drawTwistPic(tw[1], W / 2, y + 120, 96);
  const first = wrapLines(words[0], cw - 40, 17, 800).length;
  lines.forEach((line, i) => fitLabel(line, W / 2, y + 196 + i * 22, i < first ? 17 : 14, cw - 30, i < first ? INK : SOFT, i < first ? 800 : 700));
  pillButton(x + 28, y + ch - 66, cw - 56, 48, t("ok"), closeTwist, true);
  if (time - o.at < 0.3) buttons = [];                                  // the tap that opened it can't also close it
}

/* ==================================================================
   POP-UP CARDS: win, lose, pause, settings
=================================================================== */
const goHome = () => { showLevel(levelIndex + (overlay && overlay.kind === "win" && !isDaily ? 1 : 0)); go("home"); };

const STAR_AT = [0.10, 0.32, 0.54]; // start of each rise, chime and crest 0.18 s later
// The news lines under the coins on a win card, the biggest first, two at most: something new
// to choose (a cat, a room), then a gift or a treasure chest, then on a roll, then the daily
// streak. Perfect gets a separate stamp. (A chapter's love note shows itself as she leaves the card.)
function winNews(o) {
  const news = [];
  if (o.unlocked) news.push(t("new_cat", CATS[o.unlocked].name));
  if (o.room) news.push(t("new_room", t("room_" + o.room)));
  if (o.gift) news.push(t("gift", t("pu_" + o.gift)));
  if (o.chest) news.push(t("chest_ready"));
  if (o.roll) news.push(t("on_roll"));                                  // three or more perfect levels in a row
  if (o.daily) news.push(t("streak_days", dailyStreak()));
  return news.slice(0, 2);
}
// Keep the board visible while she checks the single bed that will move.
function drawRoute(o) {
  buttons = [];
  const b = beds.find(b => b.id === o.path[0][0]);
  if (b && o.id === "treat") {
    const [x, y] = bedCenter(b, gx + b.c * cell, gy + b.r * cell);
    ctx.save();
    ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3;
    bedPath(gx + b.c * cell, gy + b.r * cell, b.cells, cell * 0.05, cell * 0.26); ctx.stroke();
    let px = x, py = y;
    for (const [, dr, dc] of o.path.slice(0, o.count)) {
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
  const w = Math.min(W - 24, 380), x = (W - w) / 2, y = H - safeArea().b - 96;
  rr(x, y, w, 90, 24); ctx.fillStyle = INK; ctx.fill();
  const moves = t(o.count === 1 ? "paw_one" : "paw_moves", o.count);
  const title = o.id === "hint" ? t("pu_hint") : t(o.wait ? "paw_first" : "paw_route") + " · " + moves;
  fitLabel(title, W / 2, y + 17, 15, w - 22, "#FFFFFF", 800);
  const yes = o.cost ? t("buy_use", o.cost) : t(o.id === "hint" ? "hint_use" : "paw_slide");
  const left = Math.round(w * 0.34);
  pillButton(x + 10, y + 33, left, 44, t("buy_no"), () => { overlay = null; }, false);
  pillButton(x + 20 + left, y + 33, w - 30 - left, 44, yes, () => confirmRoute(o), true);
  if (o.t < 0.2) buttons = [];
}
function drawGameChoice(o) {
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.48)"; ctx.fillRect(0, 0, W, H);
  const dead = o.kind === "stuck", replace = o.kind === "replace";
  const w = Math.min(326, W - 32), h = dead ? 192 : 208, x = (W - w) / 2, y = (H - h) / 2;
  card(x, y, w, h);
  if (dead) {
    const pulse = S.calm ? 0 : catPulse(o.t, 0.52);
    oval(W / 2, y + 32, 22 + 3 * pulse, 22 + 3 * pulse); fs("#FFE9EF");
    pawIcon(W / 2, y + 32, 1.1 + pulse * 0.15, PU_ICON.treat[1]);
    fitLabel(t("stuck"), W / 2, y + 68, 18, w - 28, INK, 800);
    fitLabel(t(attemptTimer ? "stuck2" : "stuck_free"), W / 2, y + 94, 14, w - 32, SOFT, 700);
    pillButton(x + 22, y + 116, w - 44, 52, t(recovery ? "thinking" : "go_back"), goBackSafe, true, { dim: !!recovery });
    return;
  }
  fitLabel(replace ? t("replace_spot", S.spot.level + 1) : t("restart_q"), W / 2, y + 35, 22, w - 28, INK, 900);
  if (replace) fitLabel(t("replace_warn"), W / 2, y + 65, 14, w - 24, SOFT, 700);
  else fitLabel(t("level", levelIndex + 1), W / 2, y + 65, 16, w - 24, SOFT, 700);
  pillButton(x + 24, y + 86, w - 48, 44, t("buy_no"), () => { overlay = o.prev || null; }, true);
  pillButton(x + 24, y + 142, w - 48, 44, replace ? t("play", o.level + 1) : t("restart"),
    () => replace ? startLevel(o.level, false, false, true) : startLevel(levelIndex, isDaily), false);
  if (o.t < 0.2) buttons = [];
}

// Visual bookkeeping only. finish() has already saved the full reward.
function winRewards(o, y, news) {
  const cx = W / 2, cy = y + 193, age = o.t;
  const earned = S.calm ? o.coins : Math.round(o.coins * catEase(age - 0.32, 0.52));
  const text = t("coins_won", earned);
  ctx.font = `800 18px ${FONT}`;
  const left = cx - (o.perfect ? 49 : 0), coinX = left - ctx.measureText(text).width / 2 - 10;
  drawCoin(coinX, cy, 10);
  label(text, left + 11, cy + 1, 18, "#A95E09", 800);
  if (o.perfect) {
    const x = cx + 62, land = age - 0.72;
    ctx.save();
    ctx.globalAlpha *= catEase(land, 0.12);
    ctx.translate(x, cy);
    if (!S.calm) {
      ctx.rotate(-0.09);
      const k = 1 + 0.30 * (1 - catEase(land, 0.15)) - 0.065 * catPulse(land - 0.12, 0.14);
      ctx.scale(k, k);
    }
    rr(-47, -13, 94, 26, 13); fs("#FFF0F3", "#D94572", 2);
    ctx.fillStyle = "#CB3668"; paw(-32, 0, 13);
    label(t("perfect"), 9, 1, 15, "#B8234F", 900);
    glints(0, 0, 56, 18, land - 0.1, 6, 5);
    ctx.restore();
  }
  news.forEach((line, i) => {
    const enter = catEase(age - 0.32 - i * 0.07, 0.24), room = o.room && line === t("new_room", t("room_" + o.room));
    ctx.save();
    ctx.globalAlpha *= enter;
    const ny = y + 216 + i * 22 + (S.calm ? 0 : 5 * (1 - enter));
    if (room) {
      rr(cx - 108, ny - 10, 216, 21, 10); fs("#E2F6E9");
      glints(cx, ny, 113, 14, age - 0.49);
    }
    fitLabel(line, cx, ny, 14, room ? 196 : Math.min(290, W - 70), room ? "#267457" : "#AE5309", 800);
    ctx.restore();
  });
  const compact = y - topY < 100;
  const px = compact ? Math.max(20, cx - 150) + 8 : 16, py = compact ? y + 84 : topY + 5;
  const paid = S.calm ? o.coins : Math.round(o.coins * catEase(age - 0.76, 0.28));
  coinPill(px, py, S.coins - o.coins + paid, catPulse(age - 0.81, 0.34));
  if (S.calm) return;
  const n = Math.min(o.coins, 4);
  for (let j = 0; j < n; j++) {
    const k = clamp01((age - 0.43 - j * 0.068) / 0.41);
    if (!k || k === 1) continue;
    const bend = 4 * k * (1 - k);
    const edge = compact ? px - 4 : 14;
    const arcX = lerp(coinX, edge, catEase(k, 0.34)) + (px + 19 - edge) * catEase(k - 0.65, 0.35);
    drawCoin(arcX + 2 * j * bend, lerp(cy, py + 17, k * k), 8 + 2 * bend);
  }
  glints(px + 19, py + 17, 24, 19, age - 0.80, 5, 5);
}

function drawOverlay() {
  const o = overlay;
  const age = o.kind === "win" || o.kind === "lose" ? o.t : Math.min(o.t, time - (o.at ?? -9));
  const enter = catEase(age, o.kind === "lose" ? 0.36 : 0.22);
  ctx.save();
  ctx.globalAlpha *= enter;
  if (!S.calm && enter < 1 && o.kind !== "route") scaleAt(W / 2, H / 2, 1 + (1 - enter) * 0.035);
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
  if (o.kind === "buy") return drawBuy();
  if (o.kind === "note") return drawNote();
  if (o.kind === "loadsave") return drawLoadCard();
  if (o.kind === "chest") return drawChestCard();
  if (o.kind === "gift") return drawGiftCard();
  if (o.kind === "calendar") return drawCalendar();
  if (o.kind === "twist") return drawTwistCard();
  buttons = buttons.filter(b => false);                                 // nothing behind the card can be tapped
  const a = ctx.globalAlpha, win = o.kind === "win";
  ctx.fillStyle = win ? "rgba(20,26,80,0.5)" : "rgba(45,48,98,0.38)"; ctx.fillRect(0, 0, W, H);
  for (const c of confetti) {
    if (c.soft) {                                                     // an ordinary win: soft sparkles drifting up
      ctx.globalAlpha = a * Math.sin(Math.PI * clamp01(c.life / c.max)) * 0.85;
      ctx.fillStyle = c.color; twinkle(c.x, c.y, c.r); ctx.globalAlpha = a;
      continue;
    }
    ctx.save(); ctx.globalAlpha *= clamp01(c.life / 0.32); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); ctx.restore();
  }
  // the news on a win card: two lines at most, the biggest first (see winNews)
  const news = win ? winNews(o) : [], more = Math.max(0, news.length - 1) * 22;
  const wide = H < 460 && W >= 480;
  const cw = Math.min(wide ? 460 : 320, W - 40);
  const ch = wide ? (win ? 290 + more : 260) : win ? 372 + more : o.relax ? 376 : 332;
  const x = (W - cw) / 2, y = Math.max(topY + 50, (H - ch) / 2 + 20);
  if (!S.calm) ctx.translate(0, (1 - a) * 10);
  ctx.globalAlpha = a;

  // Save the middle seat for her own cat on every win, even with an odd number of friends.
  const cats = [...new Set(L.beds.map(b => skin(b.color)))];
  const kinds = win ? cats.filter(k => k !== S.hero).slice(0, 4) : cats.slice(0, 5);
  const middle = win ? Math.ceil(kinds.length / 2) : (kinds.length - 1) / 2;
  if (win) kinds.splice(middle, 0, S.hero);
  const step = Math.min(62, (cw - 40) / (middle * 2 + 1));
  kinds.forEach((k, i) => {
    drawResultCat(W / 2 + (i - middle) * step, y - 22, k, i, win, o.t, i === middle ? o.stars : 0);
  });
  card(x, y, cw, ch);
  if (win && o.party) {
    rr(W / 2 - 90, y + 5, 180, 21, 11); fs("#FFF0C6");
    label(t("chapter_n", pageOf(levelIndex) + 1) + " complete!", W / 2, y + 16, 13, "#98500F", 800);
  }
  label(win ? t("win") : t("lose"), W / 2, y + (win && o.party ? 48 : 42), 28, win ? INK : "#50588E", 900);

  const bw = cw - 56;
  if (win) {
    // On a short screen the balance shares the star row, away from the cats.
    const compact = y - topY < 100, rad = compact ? 20 : 26;
    for (let i = 0; i < 3; i++) {
      const age = o.t - STAR_AT[i], sx = W / 2 + (compact ? 45 : 0) + (i - 1) * (compact ? 49 : 64);
      const sy = y + 106 - (i === 1 ? 10 : 0);
      drawStar(sx, sy, rad - 2, false);
      if (i >= o.stars || age < 0) continue;
      const rise = catEase(age, 0.18);
      ctx.save();
      ctx.globalAlpha *= rise;
      const k = S.calm ? 1 : 0.55 + 0.45 * rise + 0.15 * catPulse(age - 0.07, 0.22);
      drawStar(sx, sy - (S.calm ? 0 : 8 * (1 - rise)), rad * k, true);
      glints(sx, sy, rad + 8, rad + 6, age - 0.13);
      ctx.restore();
    }
    // time left, and how stars are won
    const head = attemptTimer ? t("time_left", clock(o.left)) : t("move_done", slides);
    fitLabel(head, W / 2, y + 148, 15, cw - 30, INK, 800);
    fitLabel(attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0]), W / 2, y + 167, 14, cw - 30, SOFT, 700);
    // rewards
    winRewards(o, y, news);
    // The first time a chapter is finished, its love note shows before she moves on.
    const leave = fn => () => {
      if (o.note >= 0 && !o.noteShown) { o.noteShown = true; openNote(o.note, fn); } else fn();
    };
    const hasNext = levelIndex + 1 < LEVELS.length;
    const b1 = y + (wide ? 230 : 236) + more, b2 = wide ? b1 : y + 306 + more;
    const firstW = wide ? 145 : bw, firstH = wide ? 44 : 54;
    const secondX = x + 28 + (wide ? firstW + 10 : 0), secondW = bw - (secondX - x - 28);
    ctx.save();
    const enter = catEase(o.t - 0.12, 0.32);
    ctx.globalAlpha *= 0.45 + 0.55 * enter;
    if (!S.calm) ctx.translate(0, 7 * (1 - enter));
    const next = !isDaily && hasNext;
    pillButton(x + 28, b1, firstW, firstH, t(next ? "next" : "home"), leave(next ? () => startLevel(levelIndex + 1) : goHome), true);
    glints(x + 28 + firstW / 2, b1 + firstH / 2, firstW * 0.52, 31, o.t - 0.31, 6, 5);
    if (!S.calm && !wide) ctx.translate(0, 4 * (1 - enter));
    const retry = leave(() => startLevel(levelIndex, isDaily));
    const tryThree = !o.perfect;
    if (next) {
      pillButton(secondX, b2, tryThree ? 92 : secondW, 44, t("home"), leave(goHome), false);
      if (tryThree) pillButton(secondX + 102, b2, secondW - 102, 44, t("try_three"), retry, false, { text: 0.34 });
    } else pillButton(secondX, b2, secondW, 44, t(tryThree ? "try_three" : "again"), retry, false);
    ctx.restore();
  } else {
    const moonY = y + 72;
    ctx.fillStyle = "#EEBA5E"; drawShape("c", W / 2, moonY, 9);
    fitLabel(catsLeft === 1 ? t("need_bed1") : t("need_bed", catsLeft), W / 2, y + 96, 16, cw - 30, SOFT, 700);
    // a Snooze buys 30 more seconds and drops you back into the level
    const have = S.pu.snooze > 0 || S.coins >= POWERUPS[1].price;
    const actionW = wide ? (bw - 12) / 2 : bw;
    const right = wide ? W / 2 + 6 : x + 28;
    pillButton(x + 28, y + 130, actionW, 50, t("use_snooze"), useSnooze, have, { dim: !have, text: 0.34 });
    pillButton(right, y + (wide ? 130 : 198), actionW, 50, t("retry"), () => startLevel(levelIndex, isDaily), !have);
    pillButton(x + 28, y + (wide ? 198 : 266), o.relax ? actionW : bw, 44, t("home"), goHome, false);
    // the first time time runs out: one tap turns the clock off (Settings, Timer) and tries again
    if (o.relax) pillButton(right, y + (wide ? 198 : 318), actionW, 44, t("relax_q"), () => { S.timer = false; save(); startLevel(levelIndex, isDaily); }, false, { fill: "#FFF4CC" });
  }
  ctx.globalAlpha = 1;
}

function drawPause() {
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.min(320, W - 40), rowH = 56, ch = 100 + (L.guide ? 6 : 5) * rowH + 10;
  const x = (W - cw) / 2, y = Math.max(topY + 8, (H - ch) / 2);
  card(x, y, cw, ch);
  label(t("paused"), W / 2, y + 40, 26, INK, 900);
  fitLabel(attemptTimer ? t(snoozed ? "star_snooze" : "star_rule") : t("move_goal", starMarks(L.best)[0]), W / 2, y + 72, 15, cw - 32, SOFT, 700);
  const row = (i, text, fn, primary) => pillButton(x + 24, y + 100 + i * rowH, cw - 48, 44, text, fn, primary);
  row(0, t("resume"), () => { overlay = null; paused = false; }, true);
  row(1, t("restart"), requestRestart);
  if (L.guide) row(5, t("guide_again"), showGuideAgain);
  row(2, t("home"), goHome);
  row(3, t("s_sound", S.sound ? t("on") : t("off")), () => { S.sound = !S.sound; save(); });
  row(4, t("s_music", S.music ? t("on") : t("off")), toggleMusic);   // a quick on/off here; tracks are chosen in Settings
}

// "Buy this?": every purchase stops here first. Nothing is spent until she taps Buy.
function drawBuy() {
  const o = overlay, it = o.item, kind = it.pic[0], id = it.pic[1];
  buttons = [];                                                         // nothing behind the card can be tapped
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.max(200, Math.min(300, W - 40)), ch = 294;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  fitLabel(t(it.price ? "buy_q" : "shop_get", it.name), W / 2, y + 38, 22, cw - 36, INK, 900);
  // what it is: the powerup's sign, or her cat wearing it
  const py = y + 106;
  ctx.fillStyle = "#EEF3FF"; oval(W / 2, py, 46, 46); ctx.fill();
  if (kind === "pu") shopPowerIcon(id, W / 2, py, 2);
  else if (kind === "set") {
    const parts = shopList("sets").find(q => q.id === id).parts;
    parts.forEach((part, i) => shopArt(part, W / 2 + (i - (parts.length - 1) / 2) * 72, py, 54));
  }
  else if (kind === "room") drawThingPreview(roomItem(id).spot, id, W / 2, py, 72);
  else if (kind === "style") drawStyleSwatch(styleById(id), W / 2, py, 72);
  else drawCat(W / 2, py + 12, 58, S.hero, { wake: cardWake(o), still: true, noShadow: true, seed: 5,
    hat: kind === "hat" ? id : S.hat, neck: kind === "neck" ? id : S.neck });
  // the price, and the coins she has
  const text = String(it.price);
  ctx.font = `800 22px ${FONT}`;
  const tw = ctx.measureText(text).width;
  drawCoin(W / 2 - tw / 2 - 8, y + 176, 12);
  label(text, W / 2 + 12, y + 177, 22, INK, 800);
  fitLabel(t("buy_left", S.coins - it.price), W / 2, y + 202, 14, cw - 36, SOFT, 700);
  const bw = (cw - 48 - 10) / 2;
  pillButton(x + 24, y + 222, bw, 46, t("buy_no"), buyNo, false);
  pillButton(x + 24 + bw + 10, y + 222, bw, 46, t(it.price ? "buy_yes" : "get"), buyYes, true);
  if (time - o.at < 0.3) buttons = [];                                  // a stray double tap can never buy by accident
}

// A list card to choose one music track (or Off), or one meow sound. Choosing plays it,
// so she can hear each one; Done goes back to Settings.
function drawChoose() {
  const o = overlay, music = o.what === "music";
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  // Only the display order changes. Keep a selected extra visible on the next visit.
  const opts = music ? [-1, 0, 3, 8, 10, 7, 5, 9, 1, 6] : MEOW_FILES.map((_, i) => i);
  if (music) {
    for (const id of [2, 4]) if (o.more || S.track === id) opts.push(id);
    if (!o.more) opts.push("more");
  }
  const colsN = music ? 2 : 1, rowsN = Math.ceil(opts.length / colsN);
  const cw = Math.max(220, Math.min(340, W - 32));
  const rowH = Math.max(30, Math.min(48, (H - topY - 12 - 60 - 76) / rowsN));
  const ch = 60 + rowsN * rowH + 76;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  label(music ? t("pick_music") : t("pick_meow"), W / 2, y + 34, 22, INK, 900);
  const bw = (cw - 40 - (colsN - 1) * 8) / colsN;
  opts.forEach((id, i) => {
    const bx = x + 20 + (i % colsN) * (bw + 8), by = y + 58 + Math.floor(i / colsN) * rowH;
    if (id === "more") {
      const cx = i % colsN ? bx + bw / 2 : W / 2;
      pillButton(cx - 48, by, 96, rowH - 8, "More", () => { o.more = true; }, false, { text: 0.38 });
      return;
    }
    const on = music ? (id < 0 ? !S.music : S.music && S.track === id) : (S.meow || 0) === id;
    const text = music ? (id < 0 ? t("off") : t("m_" + id)) : t("w_" + id);
    pillButton(bx, by, bw, rowH - 8, text, () => {
      if (music) chooseTrack(id); else { S.meow = id; save(); meow(0, 1); }
    }, on, { fill: "#FFFFFF", text: 0.42 });
  });
  pillButton(x + 24, y + ch - 64, cw - 48, 48, t("done"), () => { overlay = o.prev || null; }, true);
  if (time - o.at < 0.25) buttons = [];                                 // the tap that opened it can't also choose
}

function drawSettings() {
  buttons = [];
  ctx.fillStyle = "rgba(20, 26, 80, 0.5)"; ctx.fillRect(0, 0, W, H);
  const cw = Math.min(330, W - 32), rowH = Math.max(26, Math.min(52, (H - topY - 190) / 7));
  const ch = 62 + 7 * rowH + 92;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  card(x, y, cw, ch);
  label(t("settings"), W / 2, y + 36, 26, INK, 900);
  const onOff = v => (v ? t("on") : t("off"));
  const row = (i, text, fn) => pillButton(x + 24, y + 62 + i * rowH, cw - 48, rowH - 10, text, fn, false);
  const flip = key => () => { S[key] = !S[key]; save(); };
  row(0, t("s_sound", onOff(S.sound)), flip("sound"));
  row(1, musicLabel(), () => { overlay = { kind: "choose", what: "music", t: 1, delay: 0, at: time, prev: overlay }; });
  row(2, S.timer ? t("s_timer") : t("s_timer_off"), flip("timer"));
  row(3, t("s_shapes", onOff(S.shapes)), flip("shapes"));
  row(4, t("s_calm", onOff(S.calm)), flip("calm"));
  row(5, t("s_meow", t("w_" + (S.meow || 0))), () => { overlay = { kind: "choose", what: "meow", t: 1, delay: 0, at: time, prev: overlay }; });
  row(6, t("backup"), openBackup);
  const next = nextCat();                                               // stars open up new cats
  fitLabel(next ? t("next_cat", CATS[next].name, CAT_STARS[next]) : t("all_cats"), W / 2, y + 62 + 7 * rowH + 8, 13, cw - 30, SOFT, 700);
  pillButton(x + 24, y + 62 + 7 * rowH + 28, cw - 48, 48, t("done"), () => { overlay = null; }, true);
}

function drawToast() {
  if (!toastMsg) return;
  const { text, t: age, sticky } = toastMsg;
  const game = screen === "game", margin = game ? (sticky ? 32 : 70) : 16;
  const padding = sticky ? 42 : 24;
  const lines = wrapLines(text, W - 2 * margin - padding, 15, 800);
  const width = Math.max(...lines.map(line => ctx.measureText(line).width));
  const w = Math.min(W - 2 * margin, Math.max(88, width + padding)), h = Math.max(44, lines.length * 18 + 16);
  const x = (W - w) / 2, y = game || sticky ? topY + 2 : (hasTabs() ? tabTop() : H - safeArea().b) - h - 10;
  ctx.save();
  const show = Math.min(catEase(age, 0.2), sticky ? 1 : catEase(2 - age, 0.4));
  ctx.globalAlpha = show;
  if (!S.calm) ctx.translate(0, (game || sticky ? -6 : 6) * (1 - show));
  rr(x, y, w, h, 18); fs("rgba(37, 42, 92, 0.96)");
  lines.forEach((line, i) => fitLabel(line, W / 2 - (sticky ? 9 : 0), y + h / 2 + 1 + (i - (lines.length - 1) / 2) * 18, 15, w - padding, "#FFFFFF", 800));
  if (sticky) {
    const cx = x + w - 16, cy = y + h / 2;
    for (const d of [-1, 1]) line([[cx - 4, cy - d * 4], [cx + 4, cy + d * 4]], "#FFFFFF", 2);
  }
  ctx.restore();
  // Only a lasting warning takes taps. A short note fades by itself and never covers the buttons under it.
  if (sticky) buttons.push({ x, y, w, h, onTap: dismissToast });
}
