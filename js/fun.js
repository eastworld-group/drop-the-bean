"use strict";
/* ==================================================================
   DROP THE BEAN - fun: bigger combos, the purr jar, Paw Swipe, Jingle Bell.
   Nothing here is left to luck. The jar fills with every cat she tucks in,
   combos fill it faster, and the next present is always shown.
=================================================================== */

/* ---------- this attempt ---------- */
let bonusPurrs = 0, levelCats = 0;               // extra purrs from combos, and every cat in this level
let napRun = 0, lastNapT = -9;                   // beds finished close together
let openedWalls = [], freed = false;             // blocks knocked away, and whether the bell has rung
let swipeFx = null, bellT = -9, jarHearts = [], jarBump = -9;

function resetFun(cats) {
  bonusPurrs = napRun = 0; levelCats = cats; lastNapT = bellT = jarBump = -9;
  openedWalls = []; freed = false; swipeFx = null; jarHearts = [];
}
const funState = () => ({ opened: openedWalls.map(a => a.slice()), freed, purrs: bonusPurrs });
// Helpers she paid for stay used, even through Undo, Go back and Continue.
function applyFun(p) {
  openedWalls = (p.opened || []).map(a => a.slice());
  for (const [r, c] of openedWalls) walls[r][c] = false;
  freed = p.freed === true;
  bonusPurrs = p.purrs || 0;
  dropGates();
}
function dropGates() {
  if (freed) for (const row of floorCats) for (const cat of row) if (cat) cat.gate = null;
}

/* ---------- the purr jar ----------
   S.purr only ever goes up. Every 100 purrs is a full jar and one helper, in a fixed order. */
const JAR_SIZE = 100, JAR_GIFTS = ["hint", "swipe", "treat", "bell"];
const jarGift = n => { const id = JAR_GIFTS[n % JAR_GIFTS.length]; return puOpen(id) ? id : "hint"; };
// One purr for each cat in bed. Combos can double that, never more.
const attemptPurrs = () => { const cats = levelCats - catsLeft; return cats + Math.min(bonusPurrs, cats); };
function collectPurrs() {
  const from = S.purr, got = attemptPurrs(), gifts = [];
  S.purr += got;
  for (let n = Math.floor(from / JAR_SIZE); n < Math.floor(S.purr / JAR_SIZE); n++) {
    const id = jarGift(n);
    S.pu[id]++; gifts.push(id);
  }
  return { from: from % JAR_SIZE, got, gifts };
}
// The next jar starts only when collectPurrs pays out. Undo can still undo a tuck.
const jarLevel = () => Math.min(JAR_SIZE, S.purr % JAR_SIZE + (finished ? 0 : attemptPurrs()));
function jarTip() {
  const level = jarLevel(), gift = t("pu_" + jarGift(Math.floor(S.purr / JAR_SIZE)));
  toast(level === JAR_SIZE ? t("jar_wait", gift) : t("jar_tip", level, JAR_SIZE, gift));
}

/* ---------- combos ---------- */
const NAP_WINDOW = 6, NAP_WORDS = ["Double nap!", "Triple nap!", "Nap party!", "Dreamland!"];
// Called after each tuck. "from" and "to": the chain before and after.
function partyStep(bed, from, to) {
  const more = to - Math.max(2, from);
  if (more <= 0) return;
  bonusPurrs += more;
  if (S.calm) return;
  const [x, y] = bedCenter(bed, gx + bed.c * cell, gy + bed.r * cell);
  for (let i = 0; i < Math.min(more, 4); i++) sendHeart(x + (i - more / 2) * 12, y, i * TUCK_GAP);
  // A happy wave runs through the cats still waiting, outward from the bed.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cat = floorCats[r][c];
    if (!cat || cat.hidden || gateShut(cat)) continue;
    cat.joltT = time + .04 * Math.hypot(gx + (c + .5) * cell - x, gy + (r + .5) * cell - y) / cell;
    cat.joltX = 0; cat.joltY = -1.5;
  }
  if (from < 7 && to >= 7) burst(x, y, "paw", "", 9);
  animateUntil(time + 1);
}
// Two or more beds finished within a few seconds of each other.
function napStep(bed) {
  napRun = time - lastNapT < NAP_WINDOW ? napRun + 1 : 1;
  lastNapT = time;
  if (napRun < 2) return;
  bonusPurrs += napRun;
  // A milestone earned by the same slide keeps its bubble. Leave the last wake-up clear.
  if (!(popups[0]?.word && popups[0].t === 0)) popups = [{ bed, count: napRun, from: napRun, nap: true, word: NAP_WORDS[Math.min(napRun, 5) - 2], t: 0, life: 1.2 }];
  if (catsLeft) sfx.nap(napRun);
  if (S.calm) return;
  const [x, y] = bedCenter(bed, gx + bed.c * cell, gy + bed.r * cell);
  for (let i = 0; i < Math.min(5, napRun); i++) sendHeart(x + (i - napRun / 2) * 14, y, .10 + i * .07);
  if (napRun >= 4) burst(x, y, "paw", "", 10);
}
function sendHeart(x, y, delay) {
  if (jarHearts.length < 10) jarHearts.push({ x, y, at: time + delay, bend: jarHearts.length % 2 ? 1 : -1 });
  animateUntil(time + delay + .8);
}
// A warm rim around the board while a chain is alive. It dims as the chain runs out.
function drawPartyGlow(x, y, w, h) {
  if (combo < 3 || overlay) return;
  const left = S.calm ? .5 : clamp01((comboUntil - time) / COMBO_WINDOW), strong = Math.min(1, (combo - 1) / 9);
  const beat = S.calm ? 0 : .22 * catPulse(time - lastTuckT, .4);
  const color = COMBO_COLORS[combo >= 10 ? 3 : combo >= 7 ? 2 : combo >= 5 ? 1 : 0][1];
  ctx.save();
  ctx.strokeStyle = color; ctx.lineJoin = "round";
  for (const [wide, alpha] of [[26, .16], [15, .24], [6, .62]]) {
    ctx.globalAlpha = Math.min(1, alpha * (.55 + .45 * strong + beat)) * Math.min(1, left * 2.2);
    ctx.lineWidth = wide * (.7 + .3 * strong + beat);
    rr(x, y, w, h, 24); ctx.stroke();
  }
  ctx.restore();
}
// Hearts from a combo fly up into the jar, one by one.
function drawJarHearts(jx, jy) {
  if (S.calm) { jarHearts.length = 0; return; }
  for (const f of jarHearts) {
    const u = (time - f.at) / .62;
    if (u < 0) continue;
    if (u >= 1) { f.done = true; jarBump = time; continue; }
    const e = easeInOutSine(u), arc = 4 * u * (1 - u);
    ctx.globalAlpha = Math.min(1, u * 8);
    const x = lerp(f.x, jx, e) + f.bend * 26 * arc, y = lerp(f.y, jy, e * e) - 16 * arc, s = lerp(20, 13, e) * (1 + .25 * catPulse(u, .4));
    ctx.fillStyle = "#FFFFFF"; drawHeart(x, y + 1, s * 1.35);
    ctx.fillStyle = "#F0557F"; drawHeart(x, y, s);
  }
  ctx.globalAlpha = 1;
  jarHearts = jarHearts.filter(f => !f.done);
}

/* ---------- the jar picture ---------- */
// Glass, a cork lid and a heart. "level" 0 to 1 is how full it is.
function drawJar(cx, cy, s, level, bump = 0) {
  ctx.save();
  ctx.translate(cx, cy + s * .5); ctx.scale(1 + .10 * bump, 1 - .08 * bump); ctx.translate(0, -s * .5);
  const w = s * .78, h = s * .80, x = -w / 2, y = -h / 2 + s * .10;
  rr(x, y, w, h, s * .23); fs("#EAF5FF");
  ctx.save();
  rr(x + s * .05, y + s * .05, w - s * .10, h - s * .10, s * .18); ctx.clip();
  const top = y + h - s * .05 - (h - s * .10) * clamp01(level);
  if (level > 0) {
    ctx.beginPath(); ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + w * .25, top - s * .045, 0, top); ctx.quadraticCurveTo(x + w * .75, top + s * .045, x + w, top);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, y + h); g.addColorStop(0, "#FF9DBA"); g.addColorStop(1, "#EC4F7D");
    ctx.fillStyle = g; ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = level > .52 ? "#FFFFFF" : "#F0557F"; drawHeart(0, y + h * .56, s * .40);
  rr(x, y, w, h, s * .23); ctx.strokeStyle = "#5B6FA8"; ctx.lineWidth = Math.max(1.4, s * .055); ctx.stroke();
  rr(x + s * .10, y + s * .14, s * .085, h * .46, s * .04); fs("rgba(255,255,255,.85)");
  rr(-s * .27, y - s * .15, s * .54, s * .19, s * .06); fs("#D9A066", "#7F5230", Math.max(1.3, s * .05));
  ctx.restore();
}
const jarIcon = (cx, cy, k) => drawJar(cx, cy, 34 * k, .6);
// The seat opposite Pause. It shows the jar filling as she plays.
function drawJarButton(x, y, size) {
  const level = jarLevel(), cx = x + size / 2, cy = y + size / 2;
  const down = pressFeedback(x, y, size, size);
  oval(cx, cy + 4, size / 2, size / 2); fs("#8FB4E3");
  oval(cx, cy + down, size / 2, size / 2); fs("#FFFFFF");
  drawJar(cx, cy + down - 1, size * .74, level / JAR_SIZE, S.calm ? 0 : catPulse(time - jarBump, .26));
  if (level === JAR_SIZE) catBow(cx + 7, cy + down - 12, 17, true, 0, { bow: "#FF7799" });
  if (!overlay && !assist) buttons.push({ ...tapBox(x - 4, y - 4, size + 8, size + 12), label: "Purr jar, " + level + " of " + JAR_SIZE, onTap: jarTip });
}
// On the win card, opposite the coins.
function drawJarPill(x, y, o) {
  const p = o.purr, age = S.calm ? 9 : o.t, u = easeInOutSine((age - .35) / .75), now = p.from + p.got * u;
  const full = p.gifts.length && now >= JAR_SIZE, level = now % JAR_SIZE / JAR_SIZE;
  const hit = p.gifts.length ? .35 + .75 * (.5 - Math.sin(Math.asin(1 - 2 * clamp01((JAR_SIZE - p.from) / p.got)) / 3)) : 9;
  const bump = S.calm ? 0 : catPulse(age - .35, .2) + 1.4 * catPulse(age - hit, .4);
  ctx.save();
  pill(x, y, 96, 34);
  rr(x + 34, y + 12, 52, 11, 5.5); fs("#E5ECFA");
  ctx.save(); rr(x + 34, y + 12, 52, 11, 5.5); ctx.clip();
  ctx.fillStyle = "#F0557F"; ctx.fillRect(x + 34, y + 12, 52 * level, 11);
  ctx.fillStyle = "rgba(255,255,255,.38)"; ctx.fillRect(x + 34, y + 13, 52 * level, 3.5);
  ctx.restore();
  drawJar(x + 18, y + 14, 34, full && age - hit < .5 ? 1 : level, bump);
  glints(x + 18, y + 14, 24, 22, age - hit, 8, 7, .5);
  ctx.restore();
}

/* ---------- Paw Swipe: knock one block off the board ---------- */
const hasWalls = () => walls.some(row => row.some(Boolean));
const helperBlocked = () => overlay || finished || assist || thinking || stuck || beforeTurn;
function useSwipe() {
  if (aim) return cancelAim();
  if (helperBlocked() || !hasWalls()) return;
  setAim("swipe");
}
// The board just got easier. Forget searches made for the old one.
function boardOpened() {
  usedPowerup = true; memo = null; thinking = null; stuckJob = null; drag = null;
  if (tricky()) checkStuck();
  saveProgress();
  animateUntil(time + 1.3);
}
function swipeWall(r, c) {
  if (aim !== "swipe") return;
  cancelAim();
  if (helperBlocked() || !walls[r]?.[c]) return;
  needPowerup("swipe", () => {
    S.pu.swipe--;
    walls[r][c] = false; openedWalls.push([r, c]);
    swipeFx = { r, c, at: time, side: (c + .5) * 2 < cols ? -1 : 1, hit: false };
    boardOpened();
    sfx.swipe(S.calm ? 0 : SWIPE_HIT);
  });
}
const SWIPE_HIT = .30, SWIPE_END = 1.05;
function drawWallBlock(x, y, s, TH) {
  // One loose cushion, lit like the walls painted in board-art.js.
  const warm = mix(TH.wall, "#FFFAE9", .68), at = (inset, dy, color) => { rr(x + s * inset, y + s * (inset + dy), s * (1 - inset * 2), s * (1 - inset * 2), s * (.25 - inset)); fs(color); };
  at(.035, .04, mix(TH.wallDark, INK, .34)); at(.035, .014, TH.wallDark);
  at(.052, -.03, TH.soft); at(.073, -.035, warm); at(.096, -.01, mix(TH.wall, warm, .3)); at(.107, 0, TH.wall);
}
// Her own cat reaches in from the nearer side, winds up, and bats the block away.
function drawSwipe() {
  const f = swipeFx;
  if (!f) return;
  const age = time - f.at;
  if (S.calm || age >= SWIPE_END) { swipeFx = null; return; }
  const cx = gx + (f.c + .5) * cell, cy = gy + (f.r + .5) * cell, dir = -f.side, fly = age - SWIPE_HIT;
  if (fly >= 0 && !f.hit) { f.hit = true; burst(cx, cy, "puff", "", 6); jostleAround(f.r, f.c); }
  ctx.save();
  const u = Math.max(0, fly) / (SWIPE_END - SWIPE_HIT);
  ctx.globalAlpha = clamp01((1 - u) * 3.5);
  ctx.translate(cx + dir * u * cell * 2.6 + (fly < 0 ? .04 * cell * dir * Math.sin(age * 50) * clamp01((age - .16) * 8) : 0),
    cy - cell * (3.6 * u - 5.2 * u * u));
  ctx.rotate(dir * u * 5.4); ctx.scale(1 + .10 * catPulse(fly, .16) - .30 * u, 1 - .16 * catPulse(fly, .16) - .30 * u);
  drawWallBlock(-cell / 2, -cell / 2, cell, look());
  ctx.restore();

  const C = coatSpec(S.hero), edge = f.side < 0 ? -30 : W + 30;
  const inward = catEase(age, .20) - .22 * catPulse(age - .10, .20), back = catSine((age - .46) / .34);
  const reach = (inward + .16 * catPulse(age - .20, .34)) * (1 - back);
  if (reach > 0) {
    const tx = cx + f.side * cell * .42, x = lerp(edge, tx, reach), y = cy + cell * (.30 - .62 * catPulse(age - .12, .32));
    const y0 = cy + cell * .95, mx = lerp(edge, x, .55), my = lerp(y0, y, .30) + cell * .12, thick = cell * .36, line = Math.max(3, cell * .055);
    ctx.save(); ctx.lineCap = "round";
    const arm = (color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(edge, y0); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke(); };
    arm(C.dark, thick + line * 2); arm(C.fur, thick);
    const mitt = C.tip || C.light || "#FFFFFF";
    oval(x + dir * cell * .06, y, cell * .25, cell * .225); fs(mitt, C.dark, line);
    ctx.strokeStyle = C.dark; ctx.lineWidth = line * .62;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + dir * cell * .28, y + d * cell * .075); ctx.lineTo(x + dir * cell * .16, y + d * cell * .075); ctx.stroke(); }
    ctx.restore();
  }
  animateUntil(time + .1);
}
// Whatever sat next to the block feels the thump.
function jostleAround(r, c) {
  for (const [dr, dc] of DIRS4) {
    const bed = bedAtCell(r + dr, c + dc, null), cat = floorCats[r + dr]?.[c + dc];
    if (bed) { bed.ux += dc * 2.4; bed.uy += dr * 2.4; bed.goX = dc; bed.goY = dr; }
    if (cat && !cat.hidden && !gateShut(cat)) { cat.joltT = time; cat.joltX = dc; cat.joltY = dr; }
  }
}
function drawSwipeTargets(beat) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!walls[r][c]) continue;
    const x = gx + c * cell, y = gy + r * cell;
    drawWallBlock(x, y, cell, look());
    rr(x + 3, y + 1, cell - 6, cell - 6, cell * .22); fs(`rgba(255,255,255,${.10 + .18 * beat})`, "#FFFFFF", 2.5);
    pawIcon(x + cell / 2, y + cell * .47, cell / 62, "#FFFFFF");
    buttons.push({ x, y, w: cell, h: cell, target: "swipe", label: "Remove block, row " + (r + 1) + " column " + (c + 1), onTap: () => swipeWall(r, c) });
  }
}

/* ---------- Jingle Bell: open every lock and gate ---------- */
const levelShuts = () => !!L && ((L.gates || []).length > 0 || L.beds.some(b => b.lock !== undefined));
const anythingShut = () => beds.some(isLocked) || floorCats.some(row => row.some(cat => cat && gateShut(cat)));
function useBell() {
  if (aim) return cancelAim();
  if (helperBlocked() || !anythingShut()) return;
  needPowerup("bell", () => {
    S.pu.bell--;
    for (const b of beds) if (isLocked(b)) burst(gx + (b.c + .5) * cell, gy + (b.r + .5) * cell, "spark", "", 6);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (floorCats[r][c] && gateShut(floorCats[r][c]))
      burst(gx + (c + .5) * cell, gy + (r + .5) * cell, "spark", "", 5);
    freed = true; dropGates();
    toast("Bell opens every lock and gate.");
    bellT = time;
    boardOpened();
    sfx.jingle();
  });
}
function bellIcon(cx, cy, k, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
  oval(0, 10.5, 3.6, 3.6); fs("#8A5A00");
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.bezierCurveTo(-8, 4, -9, -10, 0, -10); ctx.bezierCurveTo(9, -10, 8, 4, 12, 8); ctx.closePath();
  ctx.lineJoin = "round"; fs(col, "#955000", 2.4);
  oval(0, -12, 2.8, 2.8); fs(col);
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4.4, -3.5); ctx.quadraticCurveTo(-5.4, 1, -6.6, 4); ctx.stroke();
  ctx.restore();
}
function swipeIcon(cx, cy, k, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
  ctx.strokeStyle = "#A54616"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (const [x, y, l] of [[-14, -7, 7], [-15.5, 0, 6], [-14, 7, 7]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); }
  ctx.restore();
  pawIcon(cx + 4.5 * k, cy, k * 1.05, "#A54616");
  pawIcon(cx + 4.5 * k, cy, k * .86, col);
}
function drawBellRing() {
  const age = time - bellT;
  if (age < 0 || age >= 1.15) return;
  const fade = clamp01((1.15 - age) / .3) * clamp01(age / .08), x = gx + cols * cell / 2, y = gy + rows * cell * .32, k = cell / 26;
  ctx.save(); ctx.globalAlpha = fade;
  if (!S.calm) for (const d of [0, .22, .44]) {
    const u = (age - d) / .6;
    if (u <= 0 || u >= 1) continue;
    ctx.globalAlpha = fade * (1 - u); ctx.strokeStyle = "#FFF2B8"; ctx.lineWidth = 5 * (1 - u) + 1;
    oval(x, y, cell * (.6 + 1.7 * u), cell * (.6 + 1.7 * u)); ctx.stroke();
  }
  ctx.globalAlpha = fade;
  ctx.translate(x, y - 12 * k);
  if (!S.calm) { ctx.rotate(.46 * Math.sin(age * 19) * Math.exp(-age * 2.1)); const pop = .7 + .3 * easeOutBack(clamp01(age / .24)); ctx.scale(pop, pop); }
  bellIcon(0, 12 * k, k * 1.18, "#FFFFFF"); bellIcon(0, 12 * k, k, "#F5B31F");
  ctx.restore();
  animateUntil(time + .1);
}

/* ---------- cards that introduce them ----------
   One new idea at a time, on an ordinary level, with two free ones to try. */
const cardOf = pic => TWISTS.findIndex(x => x[1] === pic), seenCard = pic => S.twists.includes(cardOf(pic));
const FUN_CARDS = ["jar", "swipe", "bell"];
function nextFunCard(i) {
  if (L.hint || L.guide || i < 11) return "";
  if (!seenCard("jar")) return "jar";
  if (!seenCard("swipe")) return i >= 25 && hasWalls() ? "swipe" : "";
  return !seenCard("bell") && i >= 60 && levelShuts() ? "bell" : "";
}
function introduceFun(i) {
  const pic = nextFunCard(i);
  if (!pic || overlay) return;
  // Count the card and its presents together, so a closed app can never pay twice.
  S.twists.push(cardOf(pic));
  const free = S.pu[pic] !== undefined;
  if (free) S.pu[pic] += 2;
  save();
  overlay = { kind: "twist", tw: cardOf(pic), t: 1, delay: 0, at: time, free: free && pic };
}

/* ---------- what comes next ----------
   When a win has no other news, name the nearest treat. Always true, never a countdown. */
function nextGoal() {
  if (isDaily) return "";
  const next = nextUnsolved(), goals = [];
  if (S.stars[next] || levelIndex + 1 !== next) return "";
  const gift = 10 - next % 10, chapter = CHAPTER_SIZE - next % CHAPTER_SIZE;
  goals.push([gift, gift === 1 ? t("goal_gift1") : t("goal_gift", gift)]);
  goals.push([chapter - .5, t(chapter === 1 ? "goal_chapter1" : "goal_chapter", chapter, chapterName(pageOf(next)))]);
  const cat = nextCat(), stars = cat ? CAT_STARS[cat] - totalStars() : 0;
  if (cat && stars > 0) goals.push([Math.ceil(stars / 3) - .7, t("goal_cat", stars, CATS[cat].name)]);
  const left = JAR_SIZE - S.purr % JAR_SIZE;
  if (left <= 20) goals.push([1.2, t("goal_jar")]);
  goals.sort((a, b) => a[0] - b[0]);
  return goals[0][0] <= 10 ? goals[0][1] : "";
}
