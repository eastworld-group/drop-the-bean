"use strict";
/* ==================================================================
   DROP THE BEAN - main: touch input, the frame loop, start-up.
=================================================================== */

// Even v46 HTML can get this script during takeover. Stop before touching
// storage. A URL marker works with full/disabled storage and dies on success.
function checkRelease() {
  if (typeof location === "undefined") return true; // offline drawing tools have no document URL
  const url = new URL(location.href), retry = "bean-retry";
  const mixed = !window.beanStartup || typeof GAME_VERSION === "undefined" || GAME_VERSION !== 48 ||
    !["access", "screens", "notes", "room"].every(id => window.beanStartup.parts?.has(id)) ||
    typeof welcomePending === "undefined" || (window.LEVELS && !window.V46_SLOTS);
  if (mixed) {
    if (!url.searchParams.has(retry)) {
      url.searchParams.set(retry, "1");
      location.replace(url.href);
    }
    return false;
  }
  if (window.beanStartup.failed || ROOM_ITEMS.some(it => !isPiece(it.spot) && typeof THINGS[it.id] !== "function"))
    return false;
  if (url.searchParams.has(retry)) {
    url.searchParams.delete(retry);
    window.history?.replaceState(null, "", url.href);
  }
  return true;
}
if (!checkRelease()) {
  const message = document.getElementById("startup");
  if (message) message.hidden = false;
  throw Error("Incomplete game files");
}

if (window.beanStartup) window.beanStartup.main = GAME_VERSION;
let canvasLeft = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const s = safeArea();
  canvasLeft = s.l || 0;
  W = window.innerWidth - canvasLeft - (s.r || 0); H = window.innerHeight;
  cv.style.marginLeft = canvasLeft + "px"; cv.style.width = W + "px";
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  roomPaint.clear();
  layout();
  if (checkingSave) drawCheckingSave();
}
window.addEventListener("resize", resize);
document.addEventListener("gesturestart", e => e.preventDefault());
cv.addEventListener("contextmenu", e => e.preventDefault());

/* ---------- touch ---------- */
// Only one finger plays at a time. The finger that went down first owns the press (and any
// drag) until it lifts; other fingers are ignored meanwhile. A phone marks the first finger
// of a touch as "primary", so if a new primary finger arrives the old one must be gone
// (its lift was missed), and the new one takes over instead of the game locking up.
let lastInput = 0;
const ours = e => !!press && e.pointerId === press.id;
function wakeSound() {
  if (!levelsReady) return;
  if (S.sound || S.music) audio();
  recordedMusic(true);
}
function beginDrag(b, x, y) {
  drag = { bed: b, offX: x - (gx + b.c * cell), offY: y - (gy + b.r * cell), snap: snapshot(), saved: false };
  touched = true;
  b.popT = time; sfx.pick();                      // the bed lifts with a little pop
}
cv.addEventListener("pointerdown", e => {
  if (checkingSave && !recoveryText) return;
  if (press && e.pointerId !== press.id && !e.isPrimary) return;      // a second finger: not now
  if (typeof strokeAt !== "undefined") strokeAt = null;
  if (opening) { finishOpening(); wakeSound(); return; }
  wakeSound();
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();   // tapping the game closes the keyboard
  lastInput = time;
  exitFrame = null;
  checkpointDrag();
  drag = null;
  press = { at: time, id: e.pointerId, x: (e.clientX - canvasLeft), y: e.clientY, moved: false, overlay };
  // A press that began under a notice or before a confirmation was
  // actionable must not turn into a purchase when the finger lifts.
  const top = buttons[buttons.length - 1];
  if (top?.notice && pressedIn(top.x, top.y, top.w, top.h)) { press.notice = top.notice; return; }
  if (turnPrompt()) return; // only the prompt's Home button can receive this tap
  if (confirmingAction() && !buttons.length) { press = null; return; }
  if (rewardActive(overlay) && !(rewardReady(overlay) && buttons.some(b => pressedIn(b.x, b.y, b.w, b.h)))) {
    press.skip = true; return;
  }
  tapPulse = press;
  if (overlay) {
    if (cardScroll?.owner === overlay && press.y >= cardScroll.top && press.y < cardScroll.end)
      press.scroll = cardScroll;
    if (overlay.kind === "roompick") rowDrag = rowAt(press.x, press.y, ["pick"]);
    return;
  }
  if (menuScroll?.owner === screen && press.y < menuScroll.end) { press.menu = menuScroll; press.menuStart = menuScroll.offset; }
  if (screen === "shop" && !shopSelection && shopBox) {
    shopVel = 0;
    const b = shopBox;
    if (press.x >= b.x && press.x <= b.x + b.w && press.y >= b.y - (press.menu?.offset || 0) && press.y <= b.y + b.h - (press.menu?.offset || 0))
      shopDrag = { scroll: S.shop.scroll[S.shop.filter] || 0, y: press.y, t: time };
  }
  if (screen === "chapters") { chapDrag = { y0: e.clientY, s0: chapScroll, y: e.clientY, t: time }; chapVel = 0; }
  if (screen === "mycat") rowDrag = rowAt(press.x, press.y + (press.menu?.offset || 0), ["cats", "outfits"]);   // a row of cats or outfits can slide sideways
  if (screen === "room") rowDrag = rowAt(press.x, press.y, ["decor"]);           // and the row of spot names in My room
  if (screen === "game" && !aim && !assist && !stuck && !finished) {                    // while she is aiming a powerup, a touch picks its target instead of sliding a bed
    if (buttons.some(b => pressedIn(b.x, b.y, b.w, b.h))) return;
    const b = bedAtPoint(press.x, press.y);
    if (b) {
      beginDrag(b, press.x, press.y);
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine without it */ }
    }
  }
});
cv.addEventListener("pointermove", e => {
  if (!ours(e) || press.skip) return;
  lastInput = time;
  const x = e.clientX - canvasLeft;
  if (press && Math.hypot(x - press.x, e.clientY - press.y) > 10) press.moved = true;
  if (press.menu && press.moved && !shopDrag && menuScroll && !overlay &&
      Math.abs(press.y - e.clientY) > Math.abs(press.x - x)) {
    menuScroll.offset = Math.max(0, Math.min(menuScroll.overflow, press.menuStart + press.y - e.clientY));
    return;
  }
  if (press.scroll && press.moved && overlay === press.scroll.owner) {
    overlay.scroll = Math.max(0, Math.min(press.scroll.overflow, press.scroll.offset + press.y - e.clientY));
    return;
  }
  if (drag && !overlay) dragTo(x, e.clientY);
  if (screen === "room") roomStroke(x, e.clientY);          // stroking her cat in My room
  if (rowDrag && press.moved) dragRow(x);                     // sliding a row (My cat, My room)
  if (shopDrag && press.moved) {
    const dt = Math.max(1 / 120, time - shopDrag.t);
    shopVel = lerp(shopVel, (shopDrag.y - e.clientY) / dt, 1 - Math.exp(-60 * Math.LN2 * dt));
    shopDrag.y = e.clientY; shopDrag.t = time;
    shopScroll(shopDrag.scroll + press.y - e.clientY);
  }
  if (chapDrag && press.moved) {                      // dragging the chapter list
    const dt = Math.max(1 / 120, time - chapDrag.t);
    chapVel = lerp(chapVel, -(e.clientY - chapDrag.y) / dt, 1 - Math.exp(-60 * Math.LN2 * dt));
    chapDrag.y = e.clientY; chapDrag.t = time;
    chapScroll = Math.max(0, Math.min(chapMax(), chapDrag.s0 - (e.clientY - chapDrag.y0)));
  }
});
function activateButton(hit) {
  // Only a target drawn for this helper may act, by touch or keyboard.
  if (aim && !turnPrompt() && hit?.target !== aim) return cancelAim();
  if (hit) {
    // Keep the plain click for navigation. Actions and previews have their own sounds.
    const from = screen, card = overlay;
    hit.onTap();
    if (card !== overlay || from !== screen) buttons = [];
    if (card && card !== overlay && from === screen && !fade) captureExit();
    if ((screen !== from && !(card && card.kind === "loadsave")) ||
        (!card && overlay && ["pause", "settings", "calendar", "roompick"].includes(overlay.kind))) sfx.tap();
  }
}
function release() {
  checkpointDrag();
  if (typeof strokeAt !== "undefined") strokeAt = null;
  wakeSound();                                        // an iPhone only lets sound start as a finger lifts
  if (drag && beds.includes(drag.bed)) { drag.bed.dropT = time; sfx.drop(); }   // put down: a little squish and a soft thud
  drag = null; rowDrag = null;
  if (shopDrag) {
    if (!press?.moved || S.calm || time - shopDrag.t > 0.12) shopVel = 0;
    shopDrag = null;
  }
  if (chapDrag) { if (S.calm || !press || !press.moved || time - chapDrag.t > 0.12) chapVel = 0; chapDrag = null; }
  // A card that opened under her finger needs a tap of its own.
  if (press && !press.moved && press.overlay === overlay) {
    if (press.notice) {
      if (aim && !turnPrompt()) cancelAim();
      if (press.notice === toastMsg) dismissToast();
      press = null;
      return;
    }
    if (press.skip || (rewardActive(overlay) && !rewardReady(overlay))) { press = null; skipReward(overlay); return; }
    let hit = null;
    for (let i = buttons.length - 1; i >= 0 && !hit; i--) {            // the last one drawn is on top
      const b = buttons[i];
      if (press.x >= b.x && press.x <= b.x + b.w && press.y >= b.y && press.y <= b.y + b.h) hit = b;
    }
    press = null;
    activateButton(hit);
    return;
  }
  press = null;
}
cv.addEventListener("wheel", e => {
  if (menuScroll && !overlay) {
    menuScroll.offset = Math.max(0, Math.min(menuScroll.overflow, menuScroll.offset + e.deltaY));
    return;
  }
  if (!overlay || cardScroll?.owner !== overlay) return;
  const step = overlay.stops?.filter(stop => (stop - cardScroll.offset) * e.deltaY > 0);
  overlay.scroll = step?.length ? step[e.deltaY > 0 ? 0 : step.length - 1] :
    Math.max(0, Math.min(cardScroll.overflow, cardScroll.offset + e.deltaY));
  lastInput = time;
});
cv.addEventListener("pointerup", e => { if (ours(e)) release(); });
cv.addEventListener("pointercancel", e => {
  if (!ours(e)) return;
  checkpointDrag();
  drag = null; press = null; chapDrag = null; rowDrag = null;
  shopDrag = null; shopVel = 0;
  if (typeof chapVel !== "undefined") chapVel = 0;
  if (typeof strokeAt !== "undefined") strokeAt = null;
  if (typeof pet !== "undefined" && pet) pet.rub = 0;
});

// The cat's name is typed into a real text box, so the phone keyboard works.
nameInput.addEventListener("input", () => {
  if (madeCat(S.hero)) {
    const name = catText(nameInput.value);
    if (name !== nameInput.value) nameInput.value = name;
    S.ownCats[S.hero] = { ...madeCat(S.hero), name: name.trim() };
    save(); return;
  }
  const v = nameInput.value.trim().slice(0, 12);
  if (v) S.names[S.hero] = v; else delete S.names[S.hero];
  save();
});
makerInput.addEventListener("input", e => { if (!e.isComposing) makerTyping(); });
makerInput.addEventListener("compositionend", makerTyping);
makerInput.addEventListener("blur", () => { if (maker) maker.typing = false; });
makerInput.addEventListener("keydown", e => { if (e.key === "Enter") makerInput.blur(); });
nameInput.addEventListener("keydown", e => { if (e.key === "Enter") nameInput.blur(); });
playerInput.addEventListener("input", () => { S.player = playerInput.value.trim().slice(0, 16); save(); codeBox.value = makeCode(); });
playerInput.addEventListener("keydown", e => { if (e.key === "Enter") playerInput.blur(); });

// Only keep pixels for the brief dissolve. Discard old controls immediately,
// and never run a dismissed card's drawing code against a new game state.
let exitFrame = null, exitSheet = null, screenAt = -9, purchase = null;
function captureExit() {
  const sheet = exitSheet || (exitSheet = document.createElement("canvas"));
  const scale = Math.min(1, 760 / Math.max(W, H));
  if (sheet.width !== Math.round(W * scale)) sheet.width = Math.round(W * scale);
  if (sheet.height !== Math.round(H * scale)) sheet.height = Math.round(H * scale);
  sheet.getContext("2d").drawImage(cv, 0, 0, sheet.width, sheet.height);
  exitFrame = { sheet, at: time };
}
const CARD_IN = 0.30, CARD_OUT = 0.17;
const cardAge = o => Math.min(o.t, time - (o.at ?? -Infinity));
function cardDuration(o) {
  if (S.calm) return CARD_IN;
  switch (o.kind) {
    case "win": return winDuration(o);
    case "gift": case "chest": return PARCEL_END;
    case "note": return o.fresh ? REWARD_END : CARD_IN;
    case "calendar": return calendarEnd(o);
    case "stuck": return 0.52;
    case "lose": return 0.66;
    default: return CARD_IN;
  }
}
// A press begun while the buttons were moving still only skips.
const rewardReady = o => o && buttons.length && !purchase && !discovery && !o.delay &&
  cardAge(o) >= (o.kind === "win" ? WIN_BUTTON_AT : CARD_IN);
function rewardActive(o) {
  if (turnPrompt() || confirmingAction()) return false;
  if (purchase || discovery || (!o && stickerPlaying())) return true;
  if (!o || o.skipped) return false;
  const reward = ["win", "chest", "gift", "calendar"].includes(o.kind) || (o.kind === "note" && o.fresh);
  return reward && (o.delay > 0 || cardAge(o) < cardDuration(o));
}
function skipReward(o) {
  if (purchase || discovery) {
    purchase = discovery = roomPop = null;
    roomFx.length = 0;
  } else if (!o) finishStickers();
  else {
    o.skipped = true;
    o.delay = 0;
    o.t = Math.max(o.t, 2);
    o.at = time - o.t;
    if (o.kind === "win") {
      o.rang = true;
      o.starsRung = o.stars;
      effects.length = confetti.length = popups.length = flying.length = leaving.length = 0;
      introT = 9;
    }
  }
  uiUntil = 0;
  indicators.clear();
  exitFrame = tapPulse = null;
  fade = 0;
  buttons = [];
}
function feedbackBusy() {
  if (opening || exitFrame || purchase || discovery || time < uiUntil ||
      (toastMsg && !noticesPaused() && (toastMsg.t < 0.22 || (!toastMsg.sticky && toastMsg.t > 1.82)))) return true;
  return !!overlay && !overlay.skipped && (overlay.delay > 0 || cardAge(overlay) < cardDuration(overlay));
}
let uiUntil = 0;
function animateUntil(end) { uiUntil = Math.max(uiUntil, end); }

// The opening starts after the save check. Keep stage, pending cards,
// messages and audio paused, including during the final dissolve.
let opening = { t: 0 };
prefetchEffects();
function finishOpening() {
  if (checkingSave) return;
  opening = null;
  screenAt = time;
  buttons = [];
  if (overlay) overlay.at = time;
  lastDraw = -Infinity;
}

/* ---------- one step of time ---------- */
// Preserve the fraction left after one of the original 60 Hz steps.
const SLIDE_RATE = -60 * Math.log(1 - 26 / 60), NUDGE_RATE = -60 * Math.log(1 - 14 / 60);
let calendarMinute = -1, menuElapsed = 0;
const stageTime = () => time - menuElapsed;
function update(dt) {
  if (!levelsReady) return;
  if (savePending && screen === "home" && !overlay && !press) adoptNewSave();
  // An installed game may stay open across midnight or resume weeks later.
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== calendarMinute) {
    calendarMinute = minute;
    xmasYear = christmasYear();
  }
  if (opening) {
    opening.t += dt;
    menuElapsed += dt;
    if (opening.t >= (S.calm ? 0.4 : 2.2) - 1e-8) finishOpening();
    return;
  }
  if (fade > 0) fade = Math.max(0, fade - dt * 4);
  updateToast(dt);
  if (tapPulse && time - tapPulse.at >= 0.12) tapPulse = null;
  if (discovery && time - discovery.at >= 1.1) discovery = null;
  if (purchase && time - purchase.at >= (S.calm ? CARD_IN : REWARD_END)) purchase = null;
  if (exitFrame && time - exitFrame.at >= CARD_OUT) exitFrame = null;
  if (S.calm) {
    effects.length = confetti.length = roomFx.length = 0;
    discovery = null;
  }
  if (screen === "room") roomUpdate(dt);
  if (screen === "chapters") chaptersUpdate(dt);
  if (screen === "shop") shopUpdate(dt);
  if (overlay?.kind === "win") {
    if (S.calm) leaving.length = popups.length = 0;
  }
  if (screen !== "game") {
    // Hold the dimmed stage while the card keeps its own clock. Input
    // guards, toasts and music still use elapsed time.
    if (overlay) {
      overlay.t += dt;
      menuElapsed += dt;
    } else if (screen === "home") homeUpdate(dt);
    return;
  }

  introT += dt;
  searchTick();                                                         // a few milliseconds of hint or trapped-check searching
  while (guideIdx < guideRuns.length) {                                 // move the finger demo on as the player follows it
    const g = guideRuns[guideIdx], gb = beds.find(b => b.id === g.bed);
    if (!gb || (gb.r === g.end[0] && gb.c === g.end[1])) guideIdx++; else break;
  }
  if (hinting && guideIdx >= guideRuns.length) hinting = false;

  if (!overlay && !paused && !document.hidden) S.stats.time += dt;     // time played (saved with the next save)
  // She can still slide other beds while the cats wake up. The clock waits for them all.
  if (timerOn && !leaving.length && !overlay && !paused && !aim && !thinking && !stuck && attemptTimer) {
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; finish("lose", 0.2); }
  }
  const ease = 1 - Math.exp(-SLIDE_RATE * dt), nudge = Math.exp(-NUDGE_RATE * dt);
  for (const b of beds.concat(leaving)) {
    const x0 = b.x, y0 = b.y;
    b.x += (b.c - b.x) * ease; b.y += (b.r - b.y) * ease;
    if (dt > 0) wobble(b, (b.x - x0) / dt, (b.y - y0) / dt, dt);
    b.nx *= nudge; b.ny *= nudge;
    b.squash = Math.max(0, b.squash - dt * 5);
    for (const f of b.fills) f.t = Math.min(9, f.t + dt * 4);
  }
  for (const b of leaving) b.leaveT += dt;
  playExtras(dt, ease);                                                 // yarn balls rolling, combo bubbles and coins (play.js)
  leaving = leaving.filter(b => b.leaveT < LEAVE);
  for (const row of floorCats) for (const cat of row) if (cat && cat.peek < 1) cat.peek = Math.min(1, cat.peek + dt * 4);
  for (const f of effects) { f.life -= dt; f.x += f.vx * dt; f.y += (f.vy + 80 * dt) * dt; f.vy += 160 * dt; f.rot += dt * 5; }
  if (effects.length) effects = effects.filter(f => f.life > 0);
  let effectDt = dt;
  if (overlay) {
    const wait = Math.min(dt, Math.max(0, overlay.delay || 0));
    if (wait) overlay.delay -= wait;
    if (overlay.delay <= 0) {
      if (!overlay.rang && (overlay.kind === "win" || overlay.kind === "lose")) {
        overlay.rang = true;
        if (overlay.kind === "win") {
          if (!overlay.chain) {
            if (overlay.party || overlay.golden) sfx.win();
            else sfx.finish(Math.max(0, .96 - (time - lastNapT)));
          }
          effectDt = dt - wait;
          if (overlay.party || overlay.perfect || overlay.purr?.gifts.length) throwConfetti(); else softSparkle();
        } else sfx.lose();
      }
      overlay.t += dt - wait;
      if (overlay.kind === "win") {                   // Calm only rings the last star
        overlay.starsRung = overlay.starsRung || 0;
        while (overlay.starsRung < overlay.stars && overlay.t >= STAR_AT[overlay.starsRung] + 0.18) {
          const i = overlay.starsRung++;
          if (!S.calm || i === overlay.stars - 1) sfx.star(i);
        }
      }
    }
  }
  for (const c of confetti) { c.x += c.vx * effectDt; c.y += c.vy * effectDt; c.rot += c.spin * effectDt; c.life -= effectDt; }
  if (confetti.length) confetti = confetti.filter(c => c.y < H + 30 && c.life > 0);
}

/* ---------- one picture ---------- */
// Real text boxes sit on top of the canvas. Show each one only on its own screen.
function placeBox(el, box) {
  const style = box ? `display:block;left:${box.x + canvasLeft}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;font-size:${readingSize(el === codeBox || el === restoreBox ? 16 : 20)}px` : "display:none";
  if (el.dataset.at !== style) { el.dataset.at = style; el.style.cssText = style; }
}
function render() {
  if (checkingSave) return drawCheckingSave();
  if (!levelsReady) return drawLoadError();
  // Reserve a separate line so the warning never covers a control. Let
  // the current gesture finish before changing the board geometry.
  const inset = saveWarned ? 20 : 0;
  if (saveInset !== inset && !press && !drag) {
    saveInset = inset;
    if (screen === "game" && !overlay) layout();
    else topY = safeArea().t + 8;
  }
  nextCatMotion = Infinity;
  buttons.length = 0;
  const tools = typeof gameAccess !== "undefined" && gameAccess.space?.() || 0;
  cardScroll = null;
  if (opening && typeof gameAccess !== "undefined") gameAccess.sync();
  if (screen !== "mycat" && screen !== "goodnight") myCatFresh = true;          // next time My cat opens, its rows show her cat and her outfit
  if (screen !== "room") roomLeave();                 // the room opens clean, not in decorate mode, her cat in the middle
  particlesDrawn = 0;
  if (opening && (S.calm || opening.t < 1.9)) { drawOpening(opening.t); window.beanDrawn?.(); return; }
  drawBackground();
  const notice = noticeLayout(), noticeHeight = notice && !notice.lane ? notice.h + 12 : 0;
  topY += noticeHeight;
  ctx.save();
  if (!S.calm && hasTabs()) ctx.translate(0, 7 * easeInOutSine(fade));
  if (!overlay) H -= tools;
  beginMenu(noticeHeight);
  try {
    if (screen === "home") drawHome();
    else if (screen === "game") drawGame();
    else if (screen === "mycat") drawMyCat();
    else if (screen === "maker") drawMaker();
    else if (screen === "goodnight") drawGoodnight();
    else if (screen === "backup") drawBackup();
    else if (screen === "room") drawRoomScreen();
    else if (screen === "chapters") drawChapters();
    else if (screen === "album") drawAlbum();
    else if (screen === "levels") drawLevelsTab();
    else drawShop();
  } finally { endMenu(); }
  ctx.restore();
  if (hasTabs()) drawTabBar();
  if (!overlay) H += tools;
  if (opening) {
    topY -= noticeHeight;
    drawOpening(opening.t);
    buttons = [];
    return;
  }
  if (discovery) drawDiscovery();
  if (purchase) drawPurchase();
  if (overlay && overlay.delay <= 0) {
    H -= tools;
    try { drawOverlay(); } finally { H += tools; }
  }
  if (exitFrame) {
    ctx.save();
    ctx.globalAlpha = 1 - easeInCubic((time - exitFrame.at) / CARD_OUT);
    ctx.drawImage(exitFrame.sheet, 0, 0, W, H);
    ctx.restore();
  }
  topY -= noticeHeight;
  drawToast(notice);
  if (fade > 0) { ctx.globalAlpha = easeInOutSine(fade); ctx.fillStyle = look().bg[0]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }

  if (saveWarned) {
    const y = safeArea().t - saveInset;
    rr(W / 2 - 64, y + 1, 128, 19, 9); fs("#FFF4CC");
    fitLabel(unsavedLabel, W / 2, y + 11, 14, 120, INK, 800);
  }
  placeBox(makerInput, (screen === "maker" || screen === "goodnight") && !overlay && makerBox);
  placeBox(nightImage, screen === "goodnight" && !overlay && night.hold && night.box);
  placeBox(nameInput, screen === "mycat" && !overlay && nameBox);
  placeBox(playerInput, screen === "backup" && !overlay && playerBox);
  placeBox(codeBox, overlay?.exportIndex != null ? overlay.codeBox : screen === "backup" && !overlay && codeBoxAt);
  placeBox(restoreBox, screen === "backup" && !overlay && restoreBoxAt);
  window.beanDrawn?.();
  if (typeof gameAccess !== "undefined") { gameAccess.sync(); gameAccess.drawTools?.(); }
}

// Idle at about 20 Hz on both 60 and 120 Hz displays. Allow 1 ms of
// timestamp jitter so a 50 ms interval doesn't cost another refresh.
const IDLE_MS = 1000 / 20 - 1;
let last = performance.now(), lastDraw = -Infinity, drawnScreen, frameError = false;
// The simulation owns all spring and scheduler timestamps. Freeze those
// together and rebase only the wall clock (also covers bfcache restores).
function rebaseFrame() {
  last = null;
  lastDraw = -Infinity;
}
document.addEventListener("visibilitychange", rebaseFrame);
window.addEventListener("pageshow", rebaseFrame);
function frame(now) {
  // One bad frame must never freeze the game. Note it once and carry on.
  try {
    if (document.hidden) { rebaseFrame(); return; }
    const dt = last === null ? 0 : Math.min(.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt > 0) {
      time += dt;
      update(dt);
      if (!opening) musicTick();
    }
    // When nothing is moving and nobody is touching, draw less often to save battery.
    // Director's call: in normal mode the home, room and My cat stages keep full frame rate so the cat stays fluid.
    const boardBusy = screen === "game" && (drag || (!S.calm && aim) || assist || thinking || stuckJob ||
      effects.length || popups.length || leaving.length || confetti.length || (!S.calm && introT < 2) ||
      !S.calm && !overlay && (time - lastPushT < 0.6 || time - lastTuckT < 0.52));
    const stageBusy = !overlay && ((screen === "home" && homeBusy()) ||
      (screen === "maker" && !S.calm) || (screen === "mycat" && (!S.calm || beanBusy(portraitLife))) || (screen === "chapters" && chapVel) || (screen === "shop" && shopVel) ||
      (screen === "room" && (roomFx.length || roomBusy())));
    const busy = fade > 0 || feedbackBusy() || time - lastInput < 0.6 || (!overlay && time >= nextCatMotion) ||
      boardBusy || stageBusy;
    if (busy || screen !== drawnScreen || now - lastDraw >= IDLE_MS) {
      lastDraw = now; drawnScreen = screen;
      try { render(); } catch (e) { resize(); throw e; }   // resize() resets the drawing state
    }
  } catch (e) {
    if (!frameError) { frameError = true; console.error(e); }
  } finally { requestAnimationFrame(frame); }
}

/* ---------- start ---------- */
// Game sounds should behave like sound effects on an iPhone: quiet when the silent switch
// is on, and never stopping music she is playing in another app.
try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* older phones: nothing to set */ }
function showSavedGame() {
  welcomePending = S;
  // Storage opens after the scripts load. Only newly earned stickers should pop.
  stickerAt.clear(); ownedStickers.clear();
  for (const st of STICKERS) if (st.got()) ownedStickers.add(st);
  maker = night = null; catField();
  screen = S.setup ? "home" : "mycat";      // first visit: pick and name your cat
  layout();
}
clearSaveWarning = () => {
  const stale = message => message?.text === saveWarning || message?.text === openWarning;
  if (stale(toastMsg?.next)) delete toastMsg.next;
  if (stale(toastMsg)) dismissToast();
};
// Match the opening's first frame. Most launches finish before there's
// anything to explain, including to VoiceOver.
let checkMessage = "";
function drawCheckingSave(message = checkMessage) {
  checkMessage = message;
  ctx.fillStyle = roomShade(0, H, "#FFF9EA", "#FFE2D9");
  ctx.fillRect(0, 0, W, H);
  if (recoveryText) return drawRecovery();
  logo("Drop the Bean", W / 2, H / 2 - 20, Math.min(46, W / 9.4));
  if (!message) return;
  const status = document.getElementById("spoken");
  if (status && status.textContent !== message) status.textContent = message;
  fitLabel(message, W / 2, H / 2 + 40, 16, W - 28, SOFT, 700);
}
// The worker pins and stores the archive in both offline copies. Load
// it outside the writer lock, then re-read the turn under the lock.
function loadBoards46(done) {
  const script = document.createElement("script");
  script.src = "js/boards-46.js";
  script.onerror = () => { if (!recoveryText) failLevels(); };
  script.onload = () => { if (!recoveryText) usableBoards46() ? done() : failLevels(); };
  document.body.appendChild(script);
}
// The deadline also covers a silent worker, an archive fetch and a lock
// whose callback never runs. Once the card is up no late reply can publish.
let singleGame = false, recoveryText = "";
const waitingForSave = () => checkingSave && !recoveryText;
function recoveryCard(message) {
  if (!checkingSave) return;
  if (!recoveryText) codeBox.value = "";
  recoveryText = message || "Your progress hasn’t been changed.";
  opening = press = null;
  screen = "loadError";
  drawCheckingSave();
  window.beanDrawn?.();
}
function drawRecovery() {
  buttons = [];
  const w = Math.min(344, W - 32), x = (W - w) / 2, y = (H - 284) / 2;
  card(x, y, w, 284);
  fitLabel("Let’s try again", W / 2, y + 35, 23, w - 32, INK, 900);
  fitLabel(recoveryText, W / 2, y + 66, 15, w - 24, SOFT, 700);
  placeBox(codeBox, codeBox.value && { x: x + 18, y: y + 82, w: w - 36, h: 56 });
  if (!codeBox.value) drawCat(W / 2, y + 112, 56, "k", { still: true });
  pillButton(x + 22, y + 150, w - 44, 46, "Try again", () => location.reload(), true);
  pillButton(x + 22, y + 212, w - 44, 46, "Copy backup code", copyRecovery, false);
  gameAccess.invalidate(); gameAccess.sync();
}
// No save(), reminder or repair while exporting from a blocked launch.
async function copyRecovery() {
  const head = recoveryHead();
  if (!head?.readable) return recoveryCard("No readable copy yet. Please retry.");
  codeBox.value = earlyBackup + "\n" + encodeBackup(head.game);
  recoveryCard("Hold the code to copy it.");
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(codeBox.value);
      recoveryCard(earlyBackup);
    } else { codeBox.focus(); codeBox.select?.(); }
  } catch (e) { /* keep the selectable code visible */ }
}
function recoveryHead() {
  try {
    readOnlyTurn();
    return currentSave();
  } catch (e) {
    const readable = storedSave(mirrorRaw) || storedSave(mirror47);
    if (readable) return { readable, game: unpackSave(readable, null, true) };
  }
}
function openSavedGame() {
  if (!waitingForSave()) return;
  if (checkMessage) drawCheckingSave("Checking your save…");
  let reading = false, free = false, waitingLock = false;
  checkingMirror = true;
  let outstanding = 2;
  function checked() {
    if (--outstanding) return;
    // An archive-only board can arrive after provisional play has begun.
    if (levelsReady && !window.BOARDS46 && [mirror47, mirrorRaw, ...pending47.values()].some(needsBoards46))
      return loadBoards46(finishRead);
    finishRead();
  }
  function finishRead() {
    checkingMirror = false;
    if (levelsReady) recoverMirror();
    else if (!reading) readTurn();
  }
  readMirror47(checked);
  mirrorBest(null, checked);
  // Prefer the mirror first: a full phone may have its newest win only
  // there. A stalled mirror may be bypassed only for a verified local turn.
  if (checkingSave) setTimeout(() => {
    if (!waitingForSave() || !singleGame) return;
    if (!reading) readTurn();
    if (!waitingLock) return;
    const locks = navigator.locks;
    if (locks?.query) {
      locks.query().then(state => {
        free = !state.held.some(l => l.name === legacyKey) && state.pending.filter(l => l.name === legacyKey).length <= 1;
      }).catch(() => {});
    } else free = !window.Storage; // isolated in-memory writer
  }, 1200);
  if (checkingSave) setTimeout(() => {
    if (!waitingForSave() || !singleGame || !waitingLock || !free) return;
    const head = recoveryHead();
    if (!head?.readable || head.branches?.length || liveConflict) return;
    try {
      if (!window.BOARDS46 && needsArchive(legacyTurn()) || saveKeys(conflictPrefix).length) return;
    } catch (e) { return; }
    start(head, true, true);
  }, 2000);
  function readTurn() {
    if (!waitingForSave()) return;
    reading = waitingLock = true;
    const ready = requestSaveLock(() => {
      waitingLock = false;
      if (provisional) return adoptNewSave(true);
      if (!waitingForSave()) return;
      const turn = legacyTurn(), old = turn47();
      if (!window.BOARDS46 && needsArchive(turn, old)) return "archive";
      if (checkingMirror) {
        const copy = recoveryHead();
        // A verified v46 primary is still the original until import runs.
        if (copy?.readable && copy.raw === null && (copy.source === turn?.raw || copy.source === old?.raw)) copy.damaged = false;
        return copy?.readable ? { ...copy, provisional: true } : "wait";
      }
      import47(old);
      const prior = import46(turn);
      if (prior && !saveKeys(pendingPrefix).length) return prior;
      reconcilePending();
      const head = currentSave();
      if (!head.readable && saveKeys(SAVE_KEY + ".damaged.").length) head.damaged = true;
      return head;
    });
    function finish(head) {
      if (!waitingForSave()) return;
      waitingLock = false;
      if (head === "archive") return loadBoards46(readTurn);
      if (head === "wait") {
        reading = false;
        if (!checkingMirror) readTurn();
        return;
      }
      if (!head) {
        if (!window.BOARDS46) {
          let needed = needsBoards46(mirrorRaw) || needsBoards46(mirror47);
          try { needed ||= needsArchive(legacyTurn()); } catch (e) { /* denied local storage */ }
          if (needed) return loadBoards46(readTurn);
        }
        const copy = recoveryHead();
        if (!copy?.readable) return recoveryCard();
        return start(copy, true, checkingMirror);
      }
      if (!head.readable && (head.damaged || saveNotice === openWarning)) {
        saveBlocked = true;
        saveNotice = "";
      }
      start(head, false, head.provisional);
    }
    if (ready?.then) ready.then(finish); else finish(ready);
  }
  function start(head, readOnly, waiting = false) {
    provisional = waiting;
    levelsReady = true;
    loadRoomPhoto();
    S = head.game;
    if (head.damaged && head.readable && !readOnly) saveNotice = "Opened your last good save.";
    checkBootSpots(spotVersion);
    showSavedGame();
    checkingSave = false;
    if (saveBlocked) { screen = "backup"; opening = null; }
    if (readOnly && !waiting) {
      saveFailed();
      if (liveConflict) offerConflict();
    }
    if (saveOrigins.get(S)?.moved) save();
    const refund = refundMessage();
    if (refund) toast(refund);
    if (!waitingLock) adoptNewSave();
    offerLevelsHint();
    try {
      const best = localStorage.getItem(bestKey);
      if (!saveBlocked && !saveWarned && best && best !== mirrorRaw) mirrorBest(best);
    } catch (e) { /* unavailable */ }
    setInterval(checkStorage, 5000);
    setTimeout(maybeRemindSave, refund ? 3000 : 1500);
    // The wait already served as the opening. Make the first verified
    // screen usable immediately, even before the next animation tick.
    if (checkMessage || saveBlocked) { finishOpening(); render(); }
    requestAnimationFrame(frame);
  }
}
// A network page can be opened outside the old worker's control. Require
// the active release to check its other clients before opening storage.
function checkWindows() {
  if (!waitingForSave()) return;
  const shell = navigator.serviceWorker;
  if (!shell?.getRegistration || location.protocol !== "https:") {
    singleGame = !window.Storage;
    return openSavedGame();
  }
  function wait(busy) {
    if (!waitingForSave()) return;
    drawCheckingSave(busy === true ? "Please close the other game." : "Checking your save…");
    setTimeout(checkWindows, 2500);
  }
  function ask(worker) {
    if (!waitingForSave()) return;
    if (!worker) {
      // A first installation can still be staging, with no other game.
      setTimeout(checkWindows, 500);
      return;
    }
    const channel = new MessageChannel(), count = new MessageChannel();
    count.port1.onmessage = e => { singleGame = e.data === true; count.port1.close(); };
    const timer = setTimeout(() => { channel.port1.close(); count.port1.close(); wait(); }, 3000);
    channel.port1.onmessage = e => {
      clearTimeout(timer);
      channel.port1.close();
      if (e.data === "drop-the-bean-v" + GAME_VERSION) openSavedGame();
      else wait(e.data === "busy");
    };
    try { worker.postMessage("open-save", [channel.port2, count.port2]); }
    catch (e) { clearTimeout(timer); channel.port1.close(); wait(); }
  }
  if (shell.controller) return ask(shell.controller);
  shell.getRegistration().then(reg => {
    if (reg) ask(reg.active || reg.waiting || reg.installing);
    else registration.then(reg => reg ? ask(reg.active || reg.waiting || reg.installing) : openSavedGame());
  }, wait);
}
function failLevels() {
  checkingSave = false;
  opening = null;
  screen = "loadError";
  drawLoadError();
  window.beanDrawn?.();
  window.addEventListener("resize", drawLoadError);
}
resize();
setTimeout(() => {
  if (checkingSave && !checkMessage) drawCheckingSave("Checking your save…");
}, 450);
// Paint before inspecting the full 2,200-map catalog. No minimum wait for the check.
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (usableLevels(LEVELS)) {
    setTimeout(() => {
      if (waitingForSave()) recoveryCard(checkMessage.startsWith("Please close") ? checkMessage : "");
    }, 2600);
    checkWindows();
  } else failLevels();
}));
function saveOnHide() {
  if (!levelsReady || saveBlocked) return;
  if (screen === "game") {
    timerOn = false;
    drag = null; press = null; thinking = null;
  }
  ++saveEpoch;
  hiding = true;
  try { saveProgress(); } finally { hiding = false; }
}
// Only switch complete games at a safe boundary. Never attach an outgoing
// board to another writer's inventory or leave old callbacks on screen.
function switchSavedGame(game, card = null) {
  const hadIntro = introduced === S;
  S = game;
  if (hadIntro) introduced = S;
  buttons = [];
  opening = drag = press = rowDrag = shopDrag = chapDrag = assist = aim = thinking = stuckJob = null;
  purchase = discovery = tapPulse = exitFrame = toastMsg = tryOn = goalCache = null;
  overlay = card;
  paused = timerOn = catFromShop = chapVisited = false;
  page = -1; albumPage = 0; shopTry = {};
  finishStickers();
  showSavedGame();
  welcomePending = null; // A restore or another tab is not a new session.
  screenAt = time;
  lastDraw = -Infinity;
}
// A late save may arrive with her code already on screen.
function switchIncoming(game, card) {
  const backup = screen === "backup";
  switchSavedGame(game, card);
  if (backup) {
    screen = "backup";
    playerInput.value = S.player || "";
    codeBox.value = makeCode();
  }
}
function recoverMirror() {
  // A delayed read goes through the writer lock. If the local store
  // cannot even be opened or repaired, still let her play and export.
  savePending = true;
  if (!provisional && (press || screen === "game")) return;
  const fallback = () => {
    if (!saveWarned || overlay || press || screen === "game") return;
    const copy = storedSave(mirrorRaw) || storedSave(mirror47);
    if (copy && (progressOrder(copy, S) === 1 ||
        emptyGame(S) && (copy.generation || 0) === S.generation && (copy.setup || !emptyGame(copy)))) {
      switchIncoming(unpackSave(copy, null));
      saveBlocked = false;
      saveNotice = saveWarning;
    }
  };
  const result = adoptNewSave();
  if (result?.then) result.then(fallback); else fallback();
}
function adoptNewSave(underLock = false) {
  if (!levelsReady || checkingMirror || document.hidden) return;
  savePending = false;
  const epoch = saveEpoch;
  function adopt() {
    if (document.hidden || (!provisional && epoch !== saveEpoch)) return;
    const joining = provisional;
    if (joining) {
      // The read-only fallback may itself be a v46 journal. Import the
      // real parent and its receipt before committing any of our turns.
      legacyFallback = null;
      import47(turn47());
      import46();
      provisional = false;
    }
    reconcilePending();
    const origin = saveOrigins.get(S);
    const head = currentSave(), { raw, source } = head;
    protectBranches(head);
    if (!joining && head.readable && !head.damaged) {
      const text = source.includes(',"checksum":') ? source : seal(source, head.readable);
      keepBest(text, head.readable, head.best);
    }
    if (joining || raw !== origin?.raw || source !== origin?.source || head.damaged || (raw === null && !emptyGame(S))) {
      if (!head.readable && head.damaged) return; // keep damaged data for recovery
      if (!head.stored && !head.readable && emptyGame(S) && !S.setup) return;
      const body = saveBody(S);
      // Even an idle tab may have the last copy of a win after eviction.
      const merged = writeSave(head, body);
      if (joining && activeJournal) {
        localStorage.removeItem(activeJournal);
        activeJournal = "";
      }
      const incoming = overlay?.kind === "loadsave" && !overlay.key ? overlay : null;
      if (incoming) {
        incoming.error = "Save changed. Please compare again.";
        incoming.at = time;
      }
      if (!merged) {
        // A lock requested on Home can arrive after the first move.
        if (screen === "game" && (press || head.game.generation <= S.generation)) { savePending = true; return; }
        const next = currentSave();
        if (!next.stored) return;
        switchIncoming(next.game, incoming);
        saveSucceeded();
        savePending = false;
        if (!incoming && !saveKeys(conflictPrefix).length)
          toast(refundMessage() || (joining && screen === "backup" ? "Code updated. Copy it again." : "Opened your newer save."));
      }
      if (merged && screen === "backup" && overlay?.exportIndex == null) codeBox.value = makeCode();
    }
    if (overlay?.records && (overlay.head !== localStorage.getItem(SAVE_KEY) || changedChoices(overlay))) {
      overlay = null;
      buttons = [];
    }
    // A resume or delayed lock can arrive during an attempt, rotation or
    // another confirmation. Keep the choice pending until Home is free.
    if (screen === "game" || overlay || press) {
      if (saveKeys(conflictPrefix).length) savePending = true;
    } else offerConflict();
  }
  return underLock ? adopt() : saveLock(adopt);
}
window.addEventListener("storage", e => {
  if (!levelsReady || !(e.key === null || e.key === SAVE_KEY || e.key?.startsWith(pendingPrefix) || e.key?.startsWith(conflictPrefix))) return;
  savePending = true;
  if (e.key === null || (e.key === SAVE_KEY && e.newValue === null)) {
    try {
      if (localStorage.getItem(SAVE_KEY) === null || screen === "game") {
        const saved = screen === "game" && !assist ? saveProgress() : (!emptyGame(S) || S.setup) && save();
        if (saved?.then) saved.then(ok => { if (ok) recoverPhoto(); });
        else if (saved) recoverPhoto();
        return;
      }
    } catch (err) { saveFailed(); return; }
  }
  if (!press && ((screen === "home" && !overlay) || overlay?.kind === "loadsave" ||
      (e.key === SAVE_KEY && storedSave(e.newValue)?.generation > S.generation))) adoptNewSave();
});
function resumeSaves() {
  if (levelsReady && saveWarned) checkStorage();
  adoptNewSave();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) saveOnHide(); else resumeSaves(); });
window.addEventListener("pageshow", resumeSaves);
window.addEventListener("focus", resumeSaves);
window.addEventListener("pagehide", saveOnHide);
function checkStorage() {
  if (document.hidden || saveWriters || press || drag || assist || overlay?.saving) return;
  if (provisional) return adoptNewSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (saveWarned || raw === null && (S.setup || !emptyGame(S))) saveProgress();
    else if (raw !== saveOrigins.get(S)?.raw) {
      const disk = storedSave(raw);
      if (disk?.generation > S.generation || (screen === "home" && !overlay)) adoptNewSave();
      else if (disk && disk.revision <= S.revision && screen === "game") saveProgress();
    }
    if (roomPhotoData && !localStorage.getItem(PHOTO_KEY)) recoverPhoto();
  } catch (e) { saveFailed(); }
}
fileInput.addEventListener("change", () => gotFile(fileInput.files && fileInput.files[0]));

// Ask the phone to keep this game's saved data even when space runs low.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* fine either way */ });

// A gentle nudge, at most once a day on the home screen, when she has played a fair
// amount since her last save (25 levels or more, or a week with any new levels).
function maybeRemindSave() {
  if (provisional || screen !== "home" || welcomePending === S || overlay || toastMsg || saveNotice) return;
  const done = Object.keys(S.stars).length, since = done - (S.saved.levels || 0);
  if (!S.setup || S.saved.reminded === todayKey() || since < 1) return;
  const week = !S.saved.at || Date.now() - S.saved.at > 7 * 86400000;
  if (since >= 25 || (week && since >= 5)) {
    S.saved.reminded = todayKey(); save();
    toast(t("save_remind")); toastMsg.homeOnly = true;
  }
}

// A new version is ready behind this page. Open it from a quiet Home screen,
// never in the middle of a level, a card or a tap.
let updateTimer = 0;
const updateHome = () => levelsReady && !provisional && screen === "home" && !overlay && !press &&
  !savePending && !saveBlocked && !saveNotice && !document.hidden && !saveWriters;
const updateCanOpen = () => updateHome() && !saveWarned;
async function savedForUpdate() {
  if (!updateHome()) return false;
  try {
    if (saveKeys(conflictPrefix).length || saveKeys(pendingPrefix).length) {
      await adoptNewSave();
      if (!updateHome() || saveKeys(conflictPrefix).length || saveKeys(pendingPrefix).length) return false;
    }
  } catch (e) { return saveFailed(); }
  const owner = S, epoch = saveEpoch;
  // A failed save can retry here, but never let a failed or stale retry reload.
  if (!await save(null, null, true) || owner !== S || epoch !== saveEpoch || !updateCanOpen()) return false;
  try {
    const origin = saveOrigins.get(S);
    return !!origin?.raw && origin.raw === localStorage.getItem(SAVE_KEY) && origin.clean === saveBody(S) &&
      !saveKeys(pendingPrefix).length && !saveKeys(conflictPrefix).length;
  } catch (e) { return saveFailed(); }
}
function takeUpdate() {
  if (updateTimer) return;
  updateTimer = setInterval(async () => {
    if (!await savedForUpdate() || !updateCanOpen()) return;
    clearInterval(updateTimer);
    try { sessionStorage.setItem("dropthebean-updated", "1"); } catch (e) { /* no message, same update */ }
    window.location.reload();
  }, 1000);
}
function offerLevelsHint() {
  try {
    if (!sessionStorage.getItem("dropthebean-updated")) return;
    sessionStorage.removeItem("dropthebean-updated");
    const hint = "dropthebean-levels-hint";
    if (S.setup && !localStorage.getItem(hint)) setTimeout(() => {
      if (screen !== "home" || overlay || toastMsg || saveNotice || saveWarned || saveBlocked) return;
      toast("Levels are now under Play");
      try { localStorage.setItem(hint, "1"); } catch (e) { /* storage blocked */ }
    }, 700);
  } catch (e) { /* storage blocked */ }
}

// On a real https address, keep a copy on the phone so it opens with no internet.
let registration;
if ("serviceWorker" in navigator && location.protocol === "https:") {
  const shell = navigator.serviceWorker, updating = !!shell.controller;
  shell.addEventListener("message", async e => {
    if (e.data === "bean-version") return e.ports[0]?.postMessage("drop-the-bean-v" + GAME_VERSION);
    if (e.data !== "prepare-update" || !e.ports[0]) return;
    const port = e.ports[0];
    port.postMessage("saving");
    if (await savedForUpdate() && updateCanOpen()) port.postMessage("ready and saved");
    else {
      // A busy or full page has a veto. Ask the waiting worker to check
      // all clients again once we can actually leave this game.
      const retry = setInterval(async () => {
        if (e.source.state === "redundant" || e.source.state === "activated") return clearInterval(retry);
        if (e.source.state !== "installed" || !await savedForUpdate() || !updateCanOpen()) return;
        clearInterval(retry);
        e.source.postMessage("check-pages");
      }, 5000);
    }
  });
  shell.addEventListener("controllerchange", () => { if (updating) takeUpdate(); });
  registration = shell.register("sw.js", { updateViaCache: "none" }).then(reg => {
    // Ask only once the verified worker is waiting. A closed page
    // needs no handshake, the browser activates the update itself.
    function checkWaiting() {
      if (shell.controller && reg.waiting) reg.waiting.postMessage("check-pages");
    }
    function watchInstall() {
      const worker = reg.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed") checkWaiting();
      });
    }
    reg.addEventListener?.("updatefound", watchInstall);
    watchInstall();
    checkWaiting();
    // A Home Screen game can stay open for days. Look again when she comes back,
    // and soon after that: GitHub may still hand out the old file for a while.
    let asked = Date.now();
    const ask = () => {
      if (document.hidden || Date.now() - asked < 60000) return;
      asked = Date.now();
      reg.update().catch(() => { /* no internet right now */ });
    };
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("pageshow", ask);
    setInterval(ask, 5 * 60000);
    return reg;
  }).catch(() => { /* still playable online */ });
}
