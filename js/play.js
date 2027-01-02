"use strict";
if (window.beanStartup) {
  if (typeof GAME_VERSION !== "undefined" && GAME_VERSION === 50) window.beanStartup.parts.add("play50");
  else window.beanStartup.failed = true;
}
/* ==================================================================
   DROP THE BEAN - play: the rules of a level, hints, powerups, rewards.
=================================================================== */

let screen = "home", fade = 0;
let L = null, levelIndex = 0, rows = 0, cols = 0;
let walls = [], floorCats = [], beds = [], leaving = [], effects = [], confetti = [], flying = [], undoStack = [], buttons = [];
let catsLeft = 0, timeLeft = 0, timerOn = false, overlay = null, drag = null, touched = false;
let slides = 0, isDaily = false, guideRuns = [], guideIdx = 0, hinting = false, paused = false, introT = 9;
let cell = 60, gx = 0, gy = 0, topY = 0;
let toastMsg = null, press = null;
let guideAt = 0, guideSolo = 0, requestedGuide = false;
let aim = null;                     // "treat", "hint" or "swipe" while choosing a target
let snoozeAt = -9, snoozeWake = 0;          // visual return to sleep, never saved
let snoozed = false, usedPowerup = false;   // this level: was a Snooze used, was any powerup used
let attemptTimer = false, peekLeft = 0, assist = null;
let lastSafe = null, pendingSteps = [], recovery = null;
let rescued = new Set(), avoid = null;
let restartBefore = null, obstruction = null, hintFocus = null;
let finished = false;                        // a result card ends the attempt unless she uses a Snooze
let meterStars = 3, meterJump = -9; // the slide meter remembers the last star count, to jump when one is lost
let creaky = [];                    // per cell: 0 plain floor, 1 a creaky board, 2 a board that broke (a hole)
let holeT = {};                     // when each hole opened (r * cols + c), so it can open with a little give
let rugs = [];                     // static, by cell index, even when the matching bed has gone
let oneway = [];                    // per cell: -1, or the only way a bed on it may slide (0 up, 1 down, 2 left, 3 right)
let arrowLesson = -1;              // highlighted tile, -1 waiting for an approach, -2 crossed
let arrowT = {};                    // when each arrow last refused a bed, so it can flash
let stuck = false;                  // a broken board or an arrow left no bed a way to any of its cats
let stuckJob = null;                // the search that checks for that, a little each frame
let thinking = null;                // a hint being worked out, a little each frame (see hintTick)
let memo = null;                    // the last whole solution found, and how far along it she is
let combo = 0, lastTuckT = -9, comboUntil = 0, comboBed = null;
let newChain = 0;                   // best improved this attempt, even if the last chain is shorter
let nextTuckT = 0;                 // leave a little space between notes, even in one quick drag
let chorusDone = false;             // the cat chorus (six cats in a row) has sung this level
let popups = [];                    // the small "x3" bubbles, floating over the board
// Yarn balls: "y" in a level's map. Each is { r, c, x, y, rot }: x and y follow r and c
// smoothly, rot turns as it rolls. A ball never sits under a bed, a cat or on a special tile.
let balls = [], lastPushT = -9;

function go(where) {
  if (screen === "album") clearStickerTip();
  if (screen === "game" && where !== "game") {
    cancelCombo();
    if (toastMsg?.next?.lesson) delete toastMsg.next;
    if (toastMsg?.lesson) dismissToast();
  }
  if (screen === "levels" && page >= 0) S.lastChapter = page;
  if (where === "home" && screen !== "home" && typeof maybeRemindSave === "function") setTimeout(maybeRemindSave, 600);
  if (where === "home") saveProgress();
  else save();                                        // keeps the time played and anything else that changed
  opening = discovery = tapPulse = null;
  uiUntil = 0;
  finishStickers();
  beforeTurn = null;
  screen = where;
  if (!hasTabs()) indicators.clear();
  purchase = null;
  screenAt = time;
  exitFrame = null;
  fade = S.calm ? 0 : 1;
  overlay = null; paused = false; aim = null; thinking = null;
  tryOn = null;                                       // a hat being tried on in My cat comes off
  layout();
}

// A rotation is a temporary pause layered over the current card or attempt.
let beforeTurn = null, controls = null, keyTools = false;
const shortWide = () => W >= 500 && W > H && H - topY - safeArea().b < 510;
const turnPrompt = () => beforeTurn && !["pause", "restart", "note", "choose", "more"].includes(overlay?.kind);
const confirmingAction = () => overlay?.kind === "buy" || overlay?.kind === "route" || overlay?.kind === "loadsave";
const noticesPaused = () => turnPrompt() || (!!overlay && overlay.kind !== "roompick");
// Home preparation and the actual board must agree down to the pixel.
function boardLayout(index, s) {
  const { cols, rows, hint } = screen === "game" && levelIndex === index && L || LEVELS[index];
  const height = H - s.t - s.b, side = W > H;
  const min = rows === 8 ? 44 : 48;
  const column = Math.min(380, Math.max(316, W * .42), W - 32 - cols * min);
  const sideCell = Math.floor(Math.min((W - column - 32) / cols, (height - (height < 36 + rows * min ? 8 : 36)) / rows, 118));
  const tools = keyTools && !side ? 54 : 0;
  const lesson = BASIC_HINTS.includes(hint) ? lessonHeight(hint) : hint === "h_rug" && !S.stars[index] ? 34 : 0;
  // Allow for the keyboard strip and the message above the tray before sizing cells.
  const spare = height - tools - lesson - rows * min;
  const compact = !side && spare < 304;
  const lane = !side && spare >= 210 ? 48 : 0;
  const top = s.t + (compact ? (lane ? 70 : 68) : 136) + lane, bottom = (compact ? 92 : 120) + lesson + s.b + tools;
  const availH = H - top - bottom;
  const margin = W < cols * min + 44 ? 32 : 44;
  const size = side ? Math.max(24, sideCell) :
    Math.max(24, Math.floor(Math.min((W - margin) / cols, availH / rows, W >= 700 ? 118 : 86)));
  const turn = side ? sideCell < min || column < 254 || height < 252 : size < min;
  return { height, side, column, compact, lesson, top, availH, size, turn };
}
function layout() {
  bedPrep = null; // Recheck pixel sizes after a resize or text change.
  // The old position of a purchase or save choice is no longer a safe target.
  if (confirmingAction()) { overlay.at = time; overlay.t = 0; }
  const s = safeArea();
  topY = s.t + 8;
  checkpointDrag();
  // Hit boxes and pointer offsets belong to the old canvas.
  if (press && cv.hasPointerCapture?.(press.id)) cv.releasePointerCapture(press.id);
  buttons = [];
  drag = press = tapPulse = rowDrag = shopDrag = chapDrag = exitFrame = null;
  controls = null;
  if (screen !== "game" || !L) { beforeTurn = null; return; }
  const { height, side, column, compact, lesson, top, availH, size, turn } = boardLayout(levelIndex, s);
  cell = size;
  if (turn) {
    if (!beforeTurn) beforeTurn = { paused };
    cancelCombo();
    paused = true;
  } else if (beforeTurn) {
    paused = beforeTurn.paused;
    beforeTurn = null;
  }
  gx = Math.round((W - (side ? column : 0) - cols * cell) / 2);
  gy = side ? s.t + Math.floor((height - rows * cell) / 2) - 2 :
    Math.round(top + Math.max(0, (availH - rows * cell) * .32));
  const w = side ? column : W, mid = W - w / 2;
  const y = topY + (side ? Math.max(0, (height - 288 - lesson) / 2) : 0);
  controls = { keys: keyTools, side, compact, w, mid, y, by: H - s.b - (keyTools && !side ? 54 : 0) - (compact ? 72 : 92) - (y - topY) };
}

// One message on screen, one waiting. Storage failures stay until acknowledged.
function toast(text, sticker = false) {
  if (sticker && toastMsg?.sticker) { toastMsg = { ...toastMsg, text, t: .22 }; return; }
  if (sticker && toastMsg?.next?.sticker) { toastMsg.next.text = text; return; }
  if (toastMsg && (toastMsg.text === text || toastMsg.next?.text === text)) return;
  const lesson = text === t("picture_tip");
  const msg = { text, lesson, sticker, t: lesson || sticker ? .22 : 0, sticky: text === saveNotice || text === t("photo_full") };
  if (!toastMsg) toastMsg = msg;
  else if ((msg.sticky || lesson) && !toastMsg.sticky) {
    msg.next = toastMsg;
    delete toastMsg.next;
    toastMsg = msg;
  } else if (!toastMsg.next || msg.sticky) toastMsg.next = msg;
}
function dismissToast() { toastMsg = toastMsg?.next || null; }
function updateToast(dt) {
  if (press) return; // Moving a menu row now could change which button receives the lift.
  if (saveNotice) { toast(saveNotice); saveNotice = ""; }
  if (finished && screen === "game" && toastMsg && !toastMsg.sticky) dismissToast();
  if (toastMsg?.homeOnly && (screen !== "home" || overlay)) dismissToast();
  if (toastMsg && !noticesPaused()) {
    toastMsg.t += toastMsg.lesson && toastMsg.t < 1.82 ? dt / 3 : dt;
    if (!toastMsg.sticky && toastMsg.t >= 2) dismissToast();
  }
}

// The words at the bottom of a teaching level. The first two levels and the bunk lesson keep them.
// Every twist is taught once, by its twist card and the finger demo.
const rugLesson = () => !!L && L.hint === "h_rug" && !S.stars[levelIndex];
const BASIC_HINTS = ["h_drag", "h_block", "h_bunk"];
const hintWordsShown = () => !!L && BASIC_HINTS.includes(L.hint);
const lessonHeight = () => 40 + S.textSize * 2;

/* ---------- twists ----------
   Each twist has a card she sees once, the first time she opens the level that brings it in
   (its "hint" words, and a small picture). The order is fixed: S.twists and the backup code
   keep these numbers, so only add new twists at the end. */
const TWISTS = [["h_rail", "rail"], ["h_lock", "lock"], ["h_blanket", "blanket"], ["h_gate", "gate"], ["h_creaky", "creaky"], ["h_oneway", "oneway"], ["h_yarn", "yarn"], ["h_rug", "rug"], ["h_bunk", "bunk"],
  ["h_jar", "jar"], ["h_swipe", "swipe"], ["h_bell", "bell"], ["h_picture", "picture"]];
// Use the original board so Pause can still explain a gate that just opened.
const BOARD_RULES = {
  rail: l => l.beds.some(b => b.axis || b.under?.axis),
  lock: l => l.beds.some(b => b.lock !== undefined),
  blanket: l => l.blankets?.length,
  gate: l => l.gates?.length,
  creaky: l => l.map.some(row => row.includes("c")),
  oneway: l => l.map.some(row => /[<>^v]/.test(row)),
  yarn: l => l.map.some(row => row.includes("y")),
  rug: l => l.map.some(row => Array.from(row).some(rugColor)),
  bunk: l => l.beds.some(b => b.under),
};
// One unsolicited introduction per launch or win. Chapter notes and
// board lessons share the slot with the Home welcome.
let introduced = null, boardRules = [], newRules = [], inlineRule = "";
const shortRules = {
  rail: "Beds on rails follow their arrows.",
  lock: "Fill the key bed to unlock the other bed.",
  blanket: "Slide next to a blanket to peek.",
  gate: "Fill the bed that matches the gate.",
  creaky: "Creaky boards break as beds leave.",
  oneway: "Follow the arrows on the floor.",
  yarn: "Push yarn one square at a time.",
};
// A chapter note can take the slot just before the first teaching board.
// Show the teaching line here. Keep any other lessons for the next relevant board.
const deferredRules = new WeakMap();
function introduceRules(resume) {
  boardRules = Object.keys(BOARD_RULES).filter(id => BOARD_RULES[id](L));
  const deferred = deferredRules.get(S);
  newRules = boardRules.filter(id => !seenCard(id) && (
    (!S.stars[levelIndex] && deferred?.has(id)) || !LEVELS.some((l, i) => S.stars[i] && BOARD_RULES[id](l))));
  inlineRule = newRules.find(id => shortRules[id] && TWISTS[cardOf(id)][0] === L.hint) || "";
  if (resume) return;
  if (introduced === S) {
    if (newRules.length) deferredRules.set(S, new Set([...(deferred || []), ...newRules]));
    return;
  }
  // Keep the dedicated lesson paired with its finger demo.
  const first = newRules.find(id => TWISTS[cardOf(id)][0] === L.hint) || newRules[0];
  if (first) overlay = { kind: "twist", tw: cardOf(first), t: 1, delay: 0, at: time };
}
function rememberRules(ids) {
  for (const id of ids) deferredRules.get(S)?.delete(id);
  const fresh = ids.filter(id => !seenCard(id));
  if (fresh.length) { S.twists.push(...fresh.map(cardOf)); save(); }
  newRules = newRules.filter(id => !ids.includes(id));
}
function closeTwist() {
  const o = overlay;
  if (!o || o.kind !== "twist") return;
  rememberRules([TWISTS[o.tw][1]]);
  overlay = null;
  if (o.peekGift) toast(t("peek_free"));
  if (o.free) toast(t("fun_free", t("pu_" + o.free)));
}

/* ---------- starting a level ---------- */
let layers = [], resumedCampaign = false;
function makeBed(id, r, c, need) {
  const src = layers[id];
  const fills = [];
  for (let i = 0; i < src.need - need; i++) fills.push({ t: 9, fr: r, fc: c });
  return { id, color: src.color, lower: src.lower, under: src.under, need, total: src.need, cells: src.cells, axis: src.axis, lock: src.lock,
    r, c, x: c, y: r, nx: 0, ny: 0, squash: 0, fills, leaveT: 0,
    wx: 0, wy: 0, ux: 0, uy: 0, goX: 0, goY: 0 };              // how the soft stuffing leans, and which way it last slid
}

// A star is the durable lesson record. Old phone-local flags could mean only a detour.
const learning = () => !!L?.guide && !S.stars[levelIndex];
const spotKey = daily => daily ? "dailySpot" : "spot";
function startLevel(i, asDaily, resume = false, replace = false) {
  const key = spotKey(asDaily), old = S[key];
  if (!resume && !replace && old && (screen !== "game" || isDaily !== !!asDaily || old.level !== i)) {
    if (old.level === i && (!asDaily || !old.day || old.day === todayKey())) return asDaily ? resumeBoard(old) : resumeSpot();
    if (!asDaily && (old.board.slides || old.usedPowerup || old.restart?.board.slides || old.restart?.usedPowerup)) {
      overlay = { kind: "replace", t: 0, delay: 0, level: i, prev: overlay };
      return;
    }
  }
  if (!resume) delete S[key];
  restartBefore = obstruction = hintFocus = null;
  attemptTimer = S.timer;
  dragChanged = false; assist = null; peekLeft = 0; recovery = null; pendingSteps = []; lastSafe = null;
  rescued = new Set(); avoid = null;
  finished = false;
  levelIndex = i; L = resume && old?.original ? spotMap(old) : LEVELS[i]; isDaily = !!asDaily; slides = 0;
  if (!resume) resumedCampaign = false;
  rows = L.rows; cols = L.cols;
  arrowLesson = L.hint === "h_oneway" && learning() ? -1 : -2;
  rugs = Array.from(L.map.join(""), rugColor);
  walls = []; floorCats = []; creaky = []; oneway = []; holeT = {}; arrowT = {}; catsLeft = 0; balls = []; lastPushT = -9;
  for (let r = 0; r < rows; r++) {
    walls[r] = []; floorCats[r] = []; creaky[r] = []; oneway[r] = [];
    for (let c = 0; c < cols; c++) {
      const ch = L.map[r][c];
      walls[r][c] = ch === "#";
      creaky[r][c] = ch === "c" ? 1 : 0;                 // "c" is a creaky board: floor, not a cat
      oneway[r][c] = ARROWS.indexOf(ch);                 // "^ v < >" are one-way floor: floor, not cats, and they never break
      if (ch === "y") balls.push(newBall(r, c));         // "y" is a yarn ball: floor, not a cat
      floorCats[r][c] = CAST.includes(ch) ? { color: ch, seed: Math.random() * 10, hidden: false, gate: null, peek: 1 } : null;
      if (floorCats[r][c]) catsLeft++;
    }
  }
  resetFun(catsLeft);
  for (const [r, c] of L.blankets || []) if (floorCats[r][c]) floorCats[r][c].hidden = true;
  for (const [r, c, color] of L.gates || []) if (floorCats[r][c]) floorCats[r][c].gate = color;
  layers = bedLayers(L);
  beds = L.beds.map((b, id) => makeBed(id, b.r, b.c, b.need));
  leaving = []; effects = []; confetti = []; undoStack = [];
  drag = null; touched = false; hinting = false;
  timeLeft = L.time; timerOn = false; introT = 0;
  meterStars = 3; meterJump = -9; snoozeAt = -9; snoozed = false; usedPowerup = false;
  stuck = false; stuckJob = null; memo = null;
  cancelCombo(); newChain = 0; chorusDone = false;
  go("game");
  setGuide(learning() ? L.guide : []);
  peekAround(true);
  lastSafe = snapshot();
  introduceRules(resume);
  if (L.picture === "heart" && !seenCard("picture")) {
    toast(t("picture_tip"));
    rememberRules(["picture"]);
  }
  if (L.blankets && L.blankets.length && !S.peekGift) {
    S.peekGift = true; S.pu.peek += 2; save();
    if (overlay) overlay.peekGift = true;
    else toast(t("peek_free"));
  }
  if (!resume && introduced !== S) introduceFun(i);
  if (overlay?.kind === "twist") introduced = S;
}

/* ---------- the finger demo (teaching levels and hints) ---------- */
const paidGuideActive = () => hinting && guideIdx < guideRuns.length;
const freeGuideActive = () => requestedGuide && guideIdx < guideRuns.length;
function setGuide(runs, requested = false) {
  requestedGuide = requested;
  guideIdx = 0; guideRuns = []; guideSolo = 0; guideAt = time;
  const at = {}; beds.forEach(b => { at[b.id] = [b.r, b.c]; });
  for (const g of runs) {
    // The guide can cross a reveal. The last top step is the lower bed's start.
    if (!at[g.bed]) at[g.bed] = at[layers[g.bed]?.top];
    if (!at[g.bed]) break;
    for (const [dr, dc] of g.path) {
      const start = at[g.bed], end = [start[0] + dr, start[1] + dc];
      at[g.bed] = end;
      guideRuns.push({ bed: g.bed, path: [[dr, dc]], start, end });
    }
  }
}
function runsOf(path) {
  const runs = [];
  for (const [bed, dr, dc] of path) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun.bed === bed) lastRun.path.push([dr, dc]); else runs.push({ bed, path: [[dr, dc]] });
  }
  return runs;
}

function advanceGuide(bed) {
  const g = guideRuns[guideIdx];
  if (!g) return;
  const follows = g.bed === bed.id && g.end[0] === bed.r && g.end[1] === bed.c;
  // A few squares ahead of the finger means she has the idea. Fade
  // the lesson, but keep a requested Hint until its last step.
  if (!hinting && !requestedGuide && drag) guideSolo = time - guideAt < 0.7 ? guideSolo + 1 : 0;
  guideAt = time;
  if (follows && ++guideIdx < guideRuns.length && guideSolo < 4) return;
  hinting = false; setGuide([]);
}
function resumePlay() {
  overlay = null;
  paused = !!beforeTurn;
  if (beforeTurn) beforeTurn.paused = false;
}
function showGuideAgain() {
  if (!L.guide || finished || assist || stuck) return;
  resumePlay();
  cancelAim(); hinting = false; thinking = null;
  setGuide(slides ? [] : L.guide, true);
  if (slides) startHint(null, "guide");  // from her current position, without spending a Hint
}

/* ---------- undo ---------- */
function pushUndo(board) {
  undoStack.push(board);
  if (undoStack.length > SPOT_UNDO) undoStack.shift();
}
function snapshot() {
  return {
    beds: beds.map(b => ({ id: b.id, r: b.r, c: b.c, need: b.need })),
    cats: floorCats.map(row => row.map(c => c ? { color: c.color, seed: c.seed, hidden: c.hidden, gate: c.gate, peek: 1 } : null)),
    boards: creaky.map(row => row.slice()),              // broken boards come back on undo
    balls: balls.map(b => [b.r, b.c]),                   // and yarn balls go back where they were
    catsLeft, slides, purrs: bonusPurrs,
  };
}
// A full bed is gone. The remaining bed ids and the cats' gate colors tell
// isLocked and gateShut which locks and gates are still closed.
function restoreBoard(s, fallback = 0) {
  // Older spots only kept the current bonus, never the earlier drag totals.
  bonusPurrs = Number.isSafeInteger(s.purrs) && s.purrs >= 0 && s.purrs < 1000 ? s.purrs : fallback;
  jarHearts = []; jarBump = -9;
  avoid = null;
  beds = s.beds.map(b => makeBed(b.id, b.r, b.c, b.need));
  // Settings can save the last checkpoint while this board is changing.
  floorCats = s.cats.map(row => row.map(cat => cat && { ...cat }));
  catsLeft = s.catsLeft; slides = s.slides;
  creaky = s.boards.map(row => row.slice());
  balls = s.balls.map(([r, c]) => newBall(r, c));
  dropGates();                                          // a rung bell stays rung
  if (L.hint === "h_oneway" && learning()) {
    arrowLesson = -1;
    updateArrowLesson();
  }
}
function undo() {
  if (overlay || finished || assist || stuck) return;
  if (!undoStack.length) {
    if (!restartBefore) return;
    const prior = restartBefore, spent = usedPowerup, extras = funState();
    resumeBoard(prior);
    usedPowerup ||= spent;
    // A Swipe or Bell used since Restart still counts.
    if (extras.opened.length || extras.freed) {
      const opened = openedWalls.concat(extras.opened.filter(([r, c]) => walls[r][c]));
      applyFun({ opened, freed: freed || extras.freed, purrs: bonusPurrs });
      if (tricky()) checkStuck();
    }
    saveProgress(); sfx.undo();
    return;
  }
  obstruction = hintFocus = null;
  restoreBoard(undoStack.pop());
  cancelCombo(); effects = [];
  stuck = false; stuckJob = null; thinking = null; memo = null;
  leaving = []; drag = null; cancelAim();
  hinting = false; setGuide([]);
  pendingSteps = []; lastSafe = null;
  sfx.undo();
  if (tricky()) checkStuck();
  saveProgress();
}

/* ---------- Save My Spot ---------- */
// A moved board supersedes both old versions. Keep the arrow and lock
// revisions everywhere else, including the refitted breather at 935.
// A v48 snapshot can fit changed walls. Give the 400 new layouts
// their own value in the existing attempt version field.
const spotVersion = i => i >= 1800 ? (BOARDS49[i + 1] ? 4 : 3) : window.REORDERED_LEVELS?.has(i + 1) ? 2 :
  [707, 742, 787, 799, 816, 866, 873, 896, 935, 949, 957, 968, 971, 975, 999].includes(i + 1) ? 1 : 0;
for (const key of ["spot", "dailySpot"]) if (S[key] && (S[key].version ?? 0) !== spotVersion(S[key].level)) delete S[key];

// Save the board with each powerup spent, too. The spot never owns the inventory.
// A resumed clock waits for the first successful slide. Settings apply to new attempts.
// A bed can disappear before pointerup. Track the gesture independently.
let dragChanged = false;
function checkpointDrag() {
  if (dragChanged && !finished && screen === "game" && !assist) saveProgress(true);
  dragChanged = false;
}
function saveProgress(checkpoint = false) {
  dragChanged = false;
  if (screen === "game" && !finished && catsLeft) {
    if (assist) cancelAssist();  // pagehide: never persist a half-played, half-paid gesture
    S[spotKey(isDaily)] = {
      level: levelIndex, version: spotVersion(levelIndex), daily: isDaily, day: isDaily ? todayKey() : undefined,
      timer: attemptTimer, timeLeft, snoozed, usedPowerup, ...funState(),
      ...(L !== LEVELS[levelIndex] ? { original: L } : {}),
      restart: restartBefore || undefined,
      peekLeft: peekLeft || undefined,
      board: snapshot(), undo: undoStack.slice(-SPOT_UNDO),
      safe: lastSafe, pending: pendingSteps.slice(-SPOT_UNDO),
      avoid: avoid ? { ...avoid } : undefined,
      rescued: rescued.size ? Array.from(rescued).slice(-SPOT_UNDO) : undefined,
      guideIdx, requestedGuide: freeGuideActive(), hint: guideRuns.length ? guideRuns : null, teaching: !hinting && guideRuns.length > 0,
    };
  }
  return save(null, null, false, checkpoint);
}
function resumeSpot() {
  const p = S.spot;
  if (!p) return;
  resumeBoard(p);
}
function resumeBoard(p) {
  startLevel(p.level, p.daily, true);           // static map, rails, teaching guide and fresh animation state
  resumedCampaign = !isDaily;
  restartBefore = p.restart || null;
  attemptTimer = p.snoozed || (p.timer ?? S.timer);
  lastSafe = p.safe || lastSafe; pendingSteps = (p.pending || []).slice();
  if (Array.isArray(p.rescued)) rescued = new Set(p.rescued.slice(-SPOT_UNDO).filter(k => typeof k === "string"));
  applyFun(p);
  restoreBoard(p.board, bonusPurrs);
  if (p.avoid) avoid = { ...p.avoid };
  undoStack = p.undo.slice(-SPOT_UNDO);
  peekLeft = p.peekLeft || 0;
  timeLeft = p.timeLeft; snoozed = p.snoozed; usedPowerup = p.usedPowerup;
  if (p.hint) { guideRuns = p.hint; hinting = !p.teaching; requestedGuide = p.requestedGuide === true; }
  else setGuide([]);
  guideIdx = p.guideIdx;
  if (paidGuideActive()) hintFocus = hintTarget(beds.find(b => b.id === guideRuns[guideIdx].bed));
  touched = slides > 0; introT = 9; meterStars = starsNow();
  if (tricky()) checkStuck();
}

/* ---------- rules ---------- */
function bedAtCell(r, c, except) {
  for (const b of beds) {
    if (b === except || b === except?.original) continue;
    for (const [dr, dc] of b.cells) if (b.r + dr === r && b.c + dc === c) return b;
  }
  return null;
}
// A locked bed waits until its key bed is full and gone.
const keyBedFor = bed => beds.find(b => b.id === bed.lock || b.lower === bed.lock);
const isLocked = bed => !freed && bed.lock !== undefined && !!keyBedFor(bed);
const pairOf = id => { const n = L.beds.filter(b => b.lock !== undefined).findIndex(b => b === L.beds[id]); return PAIR[Math.max(0, n) % PAIR.length]; };
// A gate stays shut until the bed of the gate's color is full and gone.
const gateBedFor = cat => !freed && cat.gate && beds.find(b => b.color === cat.gate || b.under?.color === cat.gate);
const gateShut = cat => !!gateBedFor(cat);
function pointToGate(cat) {
  const opener = gateBedFor(cat);
  if (!opener) return;
  opener.keyUntil = time + 1.6;
  toast(t(opener.color === cat.gate ? "open_gate" : "open_lower"));
}

// One-way floor: the way a slide goes, as an arrow number (0 up "^", 1 down "v", 2 left "<", 3 right ">").
const wayOf = (dr, dc) => (dr < 0 ? 0 : dr > 0 ? 1 : dc < 0 ? 2 : 3);
// The arrows that refuse this slide: every arrow under the bed, before or after the slide,
// must point the way it goes. Used to flash them when a held bed bumps.
function arrowsRefuse(bed, dr, dc) {
  const way = wayOf(dr, dc), out = [];
  for (const [sr, sc] of bed.cells) for (const [r, c] of [[bed.r + sr, bed.c + sc], [bed.r + sr + dr, bed.c + sc + dc]]) {
    const w = oneway[r] ? oneway[r][c] : -1;
    if (w >= 0 && w !== way) out.push([r, c]);
  }
  return out;
}
const onArrow = cells => cells.some(([r, c]) => oneway[r] && oneway[r][c] >= 0);
// Follow the floor, independently of the finger demo. Only outline an arrow
// a bed can actually enter. A bed may leave the board on the entry step.
function updateArrowLesson() {
  if (arrowLesson === -2) return;
  if (arrowLesson >= 0 && bedAtCell(Math.floor(arrowLesson / cols), arrowLesson % cols)) return;
  arrowLesson = -1;
  for (const b of beds) for (const [r, c] of bedCells(b)) {
    if (oneway[r][c] >= 0) { arrowLesson = r * cols + c; return; }
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (oneway[r + dr]?.[c + dc] === wayOf(dr, dc) && canStep(b, dr, dc)) {
        arrowLesson = (r + dr) * cols + c + dc;
        return;
      }
    }
  }
}
// A level where one careless slide can ruin it: creaky boards or one-way floor.
// A yarn push or a bunk reveal can also strand a bed.
const tricky = () => !!L && (layers.length > L.beds.length || L.map.some(row => /[c^v<>y]/.test(row)));

/* ---------- yarn balls ----------
   When a bed slides one cell, every ball in a cell it newly covers is pushed one cell further
   the same way. The ball may only go onto plain floor inside the board: no wall, hole, creaky
   board, arrow tile, cat, bed (the moving bed's new cells count), and no other ball (no pushing
   two at once). If any ball cannot go, the bed does not slide. Balls never disappear.
   The search (makeSearch) follows the same rule, with "y" in its board string. */
const newBall = (r, c) => ({ r, c, x: c, y: r, rot: Math.random() * 6 });
const ballAt = (r, c) => balls.findIndex(b => b.r === r && b.c === c);
function ballCanGo(r, c, bed, dr, dc) {
  if (r < 0 || c < 0 || r >= rows || c >= cols) return false;
  if (walls[r][c] || rugs[r * cols + c] || creaky[r][c] || oneway[r][c] >= 0 || floorCats[r][c] || ballAt(r, c) >= 0) return false;
  if (bedAtCell(r, c, bed)) return false;
  return !bed.cells.some(([sr, sc]) => bed.r + dr + sr === r && bed.c + dc + sc === c);
}

// Can this bed slide one cell? Returns the cats it would tuck in, or null if blocked.
function canStep(bed, dr, dc, blocked) {
  function stop(r, c) {
    if (blocked) blocked({ r, c });
    return null;
  }
  if (bed.axis === "h" && dr) return stop(...bedCells(bed)[0]);        // rails: side to side only
  if (bed.axis === "v" && dc) return stop(...bedCells(bed)[0]);        // rails: up and down only
  if (isLocked(bed)) return stop(...bedCells(bed)[0]);
  const got = [], way = wayOf(dr, dc);
  for (const [sr, sc] of bed.cells) {
    const from = oneway[bed.r + sr][bed.c + sc];
    if (from >= 0 && from !== way) return stop(bed.r + sr, bed.c + sc);   // one-way floor: a bed on an arrow only slides the way it points
    const r = bed.r + dr + sr, c = bed.c + dc + sc;
    if (r < 0 || c < 0 || r >= rows || c >= cols) return stop(r, c);
    if (oneway[r][c] >= 0 && oneway[r][c] !== way) return stop(r, c);   // and it only slides onto an arrow the way it points
    if (walls[r][c] || creaky[r][c] === 2) return stop(r, c);   // a broken board is a hole: like a wall
    const rug = rugs[r * cols + c];
    if (rug && rug !== bed.color) return stop(r, c);
    if (bedAtCell(r, c, bed)) return stop(r, c);
    const cat = floorCats[r][c];
    if (cat) {
      if (cat.color !== bed.color || gateShut(cat)) return stop(r, c);
      got.push([r, c]);
    }
  }
  if (got.length > bed.need) return stop(...got[bed.need]);
  // yarn balls in the way: each is pushed one cell on, or the slide is refused.
  // (A ball is never under a bed, so any ball in the cells it slides into is newly covered.)
  got.balls = [];
  if (balls.length) for (const [sr, sc] of bed.cells) {
    const r = bed.r + dr + sr, c = bed.c + dc + sc, k = ballAt(r, c);
    if (k < 0) continue;
    if (!ballCanGo(r + dr, c + dc, bed, dr, dc)) return stop(r + dr, c + dc);
    got.balls.push([k, r + dr, c + dc]);
  }
  return got;
}

// Creaky boards: any of these cells that no bed covers any more breaks for good.
// Returns true if one broke.
function breakUncovered(cells) {
  let broke = false;
  for (const [r, c] of cells) {
    if (!creaky[r] || creaky[r][c] !== 1 || bedAtCell(r, c, null)) continue;
    creaky[r][c] = 2; broke = true; holeT[r * cols + c] = time;
    burst(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, "splinter", "#A8713F", 10);
  }
  if (broke) sfx.crack();
  return broke;
}
const bedCells = bed => bed.cells.map(([sr, sc]) => [bed.r + sr, bed.c + sc]);
// After a board breaks, a bed steps onto a creaky board, or a bed crosses an arrow: can the
// level still be won from here? If not, say so gently. The search runs a little each frame (searchTick), and a search
// that reaches the limit can only offer a suggestion.
const STUCK_CAP = 150000;
function checkStuck() {
  stuckJob = null;
  if (!catsLeft || overlay || stuck) return;
  // Only a proven dead end shows the stuck card.
  stuckJob = makeSearch(boardForSearch(undefined, true, STUCK_CAP));
}

function tuck(bed, r, c) {
  floorCats[r][c] = null;
  bed.need--; catsLeft--;
  bed.fills.push({ t: S.calm ? 1 : 0, fr: r, fc: c });
  burst(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, "spark", CATS[skin(bed.color)].fur, 4);
}

function flashBlock(tile) {
  obstruction = { ...tile, at: time };
  animateUntil(time + .55);
}

// Trace the straight approach to the closest matching cat. Show the first
// obstacle to that shortcut, or the cat itself if there's a clear run.
function hintTarget(bed) {
  if (!bed) return null;
  let nearest, distance = Infinity;
  for (const [br, bc] of bedCells(bed)) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (floorCats[r][c]?.color !== bed.color) continue;
    const d = Math.abs(br - r) + Math.abs(bc - c);
    if (d < distance || (d === distance && gateShut(floorCats[r][c]))) { nearest = { r, c, dy: r - br, dx: c - bc }; distance = d; }
  }
  if (!nearest) return null;
  const { r, c, dy, dx } = nearest;
  if (gateShut(floorCats[r][c])) return { r, c };
  if (isLocked(bed)) return { r: bed.r, c: bed.c };
  // On a diagonal check both simple approaches. A clear first leg alone
  // doesn't tell us whether she can actually reach the cat.
  const vertical = [Math.sign(dy), 0, Math.abs(dy)], horizontal = [0, Math.sign(dx), Math.abs(dx)];
  let first;
  paths: for (const path of [[vertical, horizontal], [horizontal, vertical]]) {
    const probe = { ...bed, original: bed };
    for (const [dr, dc, steps] of path) for (let i = 0; i < steps; i++) {
      const move = canStep(probe, dr, dc, tile => first ||= tile);
      if (!move) continue paths;
      if (move.length) return { r: move[0][0], c: move[0][1] };
      if (move.balls.length) {
        const ball = balls[move.balls[0][0]];
        return { r: ball.r, c: ball.c };
      }
      probe.r += dr; probe.c += dc;
    }
  }
  return first;
}

function doStep(bed, dr, dc) {
  const got = canStep(bed, dr, dc, flashBlock);
  if (!got) return false;
  avoid = obstruction = hintFocus = null;
  const before = bedCells(bed), pending = !!stuckJob;
  if (arrowLesson !== -2 && onArrow(before)) arrowLesson = -2;
  const prior = !assist && tricky() ? snapshot() : null;
  if (thinking) toast(t("route_changed"));
  thinking = null; stuckJob = null;
  // following the last whole solution found keeps it good for the next hint
  if (memo && memo.at < memo.path.length && memo.path[memo.at][0] === bed.id && memo.path[memo.at][1] === dr && memo.path[memo.at][2] === dc) memo.at++;
  else memo = null;
  bed.r += dr; bed.c += dc; slides++;
  advanceGuide(bed);
  bed.arriving = true;                                   // wait for the drawn bed to catch up before it settles
  timerOn = true;                                         // a touch or a blocked slide leaves the clock waiting
  for (const [k, r, c] of got.balls) { balls[k].r = r; balls[k].c = c; }        // yarn balls roll on ahead of the bed
  if (got.balls.length) { lastPushT = time; sfx.yarn(); }
  if (got.length) comboStep(bed, got.length);
  for (const [r, c] of got) tuck(bed, r, c);
  if (bed.need === 0) {
    bed.singleArrival = got.length === 1 && !S.calm;
    completeBed(bed);
  }
  if (arrowLesson !== -2) {
    if (!bed.need && onArrow(bedCells(bed))) arrowLesson = -2;
    else updateArrowLesson();
  }
  // the boards it slid off break; a bed that just filled up leaves its boards too
  const broke = breakUncovered(before.concat(bedCells(bed)));
  peekAround(false);
  // check only when it can have changed: a board broke, a bed filled up while there are holes,
  // the bed slid on or off an arrow (a slide it may not undo), the bed slid onto a creaky board
  // (the board will break once it leaves, so the level can already be lost now), or a check was
  // still running. The check is the same sliced, capped search: it says something only when it
  // proves no way is left or reaches the search limit.
  const ontoCreaky = bed.need > 0 && bedCells(bed).some(([r, c]) => creaky[r] && creaky[r][c] === 1);
  if (prior && (broke || pending || (bed.under && got.length) || ontoCreaky || got.balls.length || onArrow(before) || onArrow(bedCells(bed)) || !bed.need)) {
    prior.move = [bed.id, dr, dc]; // the bed might disappear or reveal a bunk on this step
    pendingSteps.push(prior);
    if (pendingSteps.length > SPOT_UNDO) pendingSteps.shift();
    checkStuck();
  }
  if (catsLeft === 0 && !overlay) finish("win", L.picture ? 1 + (S.calm ? 0 : LEAVE) : S.calm ? 0 : 0.30);
  return true;
}

function completeBed(bed) {
  if (bed.under) {
    const lower = makeBed(bed.lower, bed.r, bed.c, bed.total);
    lower.x = bed.x; lower.y = bed.y;
    if (!S.calm) lower.revealAt = time;
    beds[beds.indexOf(bed)] = lower;
  } else beds = beds.filter(b => b !== bed);
  bed.leaveT = 0;
  leaving.push(bed);
  if (drag && drag.bed === bed) { bed.dropT = time; drag = null; }
  burst(gx + (bed.c + 0.5) * cell, gy + (bed.r + 0.5) * cell, "heart", "#FF5C8A", 3);
  const C = CATS[skin(bed.color)];                          // a small, short sparkle in the cat's own color
  for (const [r, c] of bedCells(bed)) burst(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, "glint", C.fur === "#FFFFFF" ? C.dark : C.fur, 2);
  sfx.done(VOICE[skin(bed.color)]);                       // every full bed gets a meow, in that cat's own voice
  sfx.tuckIn();                                             // and a quiet happy purr as they wake
  let opened = false;
  for (const b of beds) if (!freed && b.lock === bed.id) {            // this bed was a key: its lock pops open
    burst(gx + (b.c + 0.5) * cell, gy + (b.r + 0.5) * cell, "spark", pairOf(b.id)[0], 12);
    opened = true;
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cat = floorCats[r][c];
    if (cat && cat.gate === bed.color) {                    // gates of this color swing open
      burst(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, "spark", CATS[skin(bed.color)].bed, 10);
      opened = true;
    }
  }
  if (opened) sfx.unlock();
  napStep(bed);
}

/* ---------- combos ----------
   Count cats, including several under one leading edge. The window starts
   at the last pluck of that slide. No timer on screen and no reward changes. */
const COMBO_WINDOW = 2.4, TUCK_GAP = .09;
const COMBO_WORDS = { 3: "Mew!", 5: "Purrfect!", 7: "Pawsome!", 10: "Meowvelous!", 14: "Cat-tastic!", 18: "Nap legend!" };
function cancelCombo() {
  combo = nextTuckT = comboUntil = 0;
  lastTuckT = lastNapT = -9; napRun = 0; comboBed = null; popups.length = 0;
  stopBells();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) cancelCombo(); });

function endCombo(won = false) {
  if (combo >= 4) {
    // Keep a win flourish clear of the final pluck, without delaying the card.
    const delay = won ? Math.max(.14, nextTuckT - time + .05) : 0;
    sfx.cascade(combo, delay);
    if (won) {
      overlay.chain = combo;
      overlay.shineAt = delay + (cascadeLength(combo) - 1) * BELL_GAP - overlay.delay;
    }
    else popups = [{ bed: comboBed, count: combo, t: 0, life: .9, finale: true }];
  }
  combo = 0; comboBed = null;
}
function comboStep(bed, count) {
  if (combo && time >= comboUntil - 1e-8) endCombo();
  const from = combo;
  nextTuckT = combo ? Math.max(time, nextTuckT) : time;
  let word = "";
  for (let i = 0; i < count; i++) {
    sfx.tuck(combo, nextTuckT - time);
    nextTuckT += TUCK_GAP;
    combo++;
    if (COMBO_WORDS[combo]) word = COMBO_WORDS[combo];
  }
  lastTuckT = time;
  comboUntil = time + COMBO_WINDOW + (count - 1) * TUCK_GAP;
  comboBed = bed;
  bed.squash = 1;
  if (combo >= 2 && combo > S.stats.bestChain) {
    newChain = combo;
    S.stats.bestChain = combo;
  }
  if (combo >= 3) popups = [{ bed, count: combo, from: Math.max(3, from + 1), word, t: 0, life: .9 }];
  if (combo >= 6 && !chorusDone) { chorusDone = true; if (count < catsLeft && count < bed.need) sfx.chorus(VOICE[skin(bed.color)]); }
  partyStep(bed, from, combo);
}
// Each frame (main.js update): yarn balls roll to their cells, popups float and fade.
// A damped spring in fixed steps, so a bed feels as soft at 30 frames a second as at 120.
function wobble(b, vx, vy, dt) {
  if (S.calm) { b.wx = b.wy = b.ux = b.uy = 0; return; }
  if (Math.abs(vx) > 0.6) { b.goX = Math.sign(vx); if (Math.abs(vy) < 0.6) b.goY = 0; }
  if (Math.abs(vy) > 0.6) { b.goY = Math.sign(vy); if (Math.abs(vx) < 0.6) b.goX = 0; }
  const cap = v => Math.max(-0.17, Math.min(0.17, v * 0.016)), tx = cap(vx), ty = cap(vy);
  if (!tx && !ty && Math.abs(b.wx) + Math.abs(b.wy) < 0.0008 && Math.abs(b.ux) + Math.abs(b.uy) < 0.02) { b.wx = b.wy = b.ux = b.uy = 0; return; }
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    b.ux += ((tx - b.wx) * 620 - b.ux * 10) * h; b.uy += ((ty - b.wy) * 620 - b.uy * 10) * h;
    b.wx = Math.max(-0.2, Math.min(0.2, b.wx + b.ux * h)); b.wy = Math.max(-0.2, Math.min(0.2, b.wy + b.uy * h));
  }
  animateUntil(time + 0.1);
}
// A bed comes to rest or leans on something: whatever it touches on that side feels it.
function jostle(bed, dx, dy, force) {
  if (S.calm || (!dx && !dy)) return;
  for (const [sr, sc] of bed.cells) {
    const r = bed.r + sr + dy, c = bed.c + sc + dx, other = bedAtCell(r, c, bed);
    if (other && other.joltAt !== time) { other.joltAt = time; other.ux += dx * 2.6 * force; other.uy += dy * 2.6 * force; other.goX = dx; other.goY = dy; }
    const cat = floorCats[r]?.[c];
    if (cat && !cat.hidden && !gateShut(cat)) { cat.joltT = time; cat.joltX = dx; cat.joltY = dy; animateUntil(time + 0.5); }
  }
}
function playExtras(dt, ease) {
  // Compress only the last solo flight to meet Mrow. Keep the full landing and wake.
  for (const b of leaving) if (b.singleArrival) {
    const f = b.fills[b.fills.length - 1];
    f.t = b.leaveT < .16 ? b.leaveT / .16 : 1 + (b.leaveT - .16) * 4;
    if (f.t >= 1) b.singleArrival = false;
  }
  if (!paused && !overlay && !beforeTurn && !document.hidden) {
    if (peekLeft) {
      // Count only visible play. Checkpoint each consumed second and expiry,
      // including a slow frame that steps over several seconds at once.
      const before = Math.ceil(peekLeft);
      peekLeft = Math.max(0, peekLeft - dt);
      if (peekLeft < 1e-8) peekLeft = 0;
      if (before !== Math.ceil(peekLeft) && !assist && !finished) saveProgress(true);
    }
    if (avoid && !aim && (avoid.left -= dt) <= 0) avoid = null;
  }
  if (assist && !overlay && !beforeTurn && !document.hidden) {
    assist.wait -= dt;
    if (assist.wait <= 0) assistStep();
  }
  for (const group of [beds, leaving]) for (const b of group) {
    if (S.calm) {
      b.x = b.c; b.y = b.r; b.nx = b.ny = 0;
    }
    if (b.arriving && Math.abs(b.x - b.c) + Math.abs(b.y - b.r) < 0.075) {
      b.arriving = false; b.stopT = time;
      jostle(b, b.goX, b.goY, 1);
    }
  }
  for (const b of balls) {
    if (S.calm) { b.x = b.c; b.y = b.r; continue; }
    const px = b.x, py = b.y;
    b.x += (b.c - b.x) * ease; b.y += (b.r - b.y) * ease;
    b.rot += ((b.x - px) + (b.y - py)) * 2.6;      // it rolls a little as it goes (not with calm motion)
  }
  // Skipping the picture leaves the final cascade free to ring out.
  if ((paused && !beforeTurn) || (overlay && (overlay.kind !== "win" || (overlay.skipped && !overlay.pictureSheet)))) {
    if (combo || popups.length || bellBus) cancelCombo();
  } else {
    if (!S.sound && bellBus) stopBells();
    if (combo && time >= comboUntil - 1e-8) endCombo();
  }
  for (const p of popups) p.t += dt;
  popups = popups.filter(p => p.t < p.life - 1e-8);
}

// Lift the blanket off any hidden cat that a bed is now next to.
function peekAround(quiet) {
  let any = false;
  for (const b of beds) for (const [sr, sc] of b.cells) {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r = b.r + sr + dr, c = b.c + sc + dc;
      const cat = r >= 0 && c >= 0 && r < rows && c < cols ? floorCats[r][c] : null;
      if (cat && cat.hidden) {
        cat.hidden = false; cat.peek = quiet ? 1 : 0; any = true;
        if (!quiet) burst(gx + (c + 0.5) * cell, gy + (r + 0.5) * cell, "puff", "#DCD0FB", 8);
      }
    }
  }
  if (any && !quiet) sfx.peek();
}

/* ---------- winning, losing, rewards ----------
   Stars come from the time left on the clock:
   3 stars with half the time or more left, 2 stars with a fifth or more, else 1.
   A Snooze gives more time, so a level that used one gives at most 2 stars.
   In relaxed mode (no clock) stars quietly come from how few slides she used. */
// Three stars leave room for a few detours: a quarter more than the shortest way.
const starMarks = best => [best + Math.max(4, Math.ceil(best * 0.25)), best + Math.max(8, Math.ceil(best * 0.75))];
const starsFor = (n, best) => { const [three, two] = starMarks(best); return n <= three ? 3 : n <= two ? 2 : 1; };
function starsNow(remaining = timeLeft) {
  if (!attemptTimer) return starsFor(slides, L.best);
  const frac = remaining / L.time;
  const st = frac >= 0.5 ? 3 : frac >= 0.2 ? 2 : 1;
  return snoozed ? Math.min(2, st) : st;
}

function finish(kind, delay) {
  if (finished) return;
  if (assist && kind === "lose") cancelAssist();
  finished = true;
  buttons = []; thinking = null; stuckJob = null;
  delete S[spotKey(isDaily)];                               // clear it in the same save as the reward
  timerOn = false; drag = null; aim = null;
  const stars = starsNow();
  overlay = { kind, stars, delay, t: 0, left: timeLeft, rang: false, coins: 0, gift: null, unlocked: null, daily: false, perfect: false,
    party: false, golden: false, note: -1, room: 0 };
  if (kind === "lose" && attemptTimer) { overlay.relax = true; S.relaxSeen = true; noteFailure(); }
  if (kind !== "win") { cancelCombo(); save(); return; }
  introduced = null;
  if (inlineRule && !seenCard(inlineRule)) S.twists.push(cardOf(inlineRule));
  S.firstPlay = false;
  overlay.newChain = newChain;
  overlay.purr = collectPurrs();
  if (bonusPurrs && !seenCard("jar")) {
    overlay.jarLesson = true;
    S.twists.push(cardOf("jar"));
  }
  endCombo(true);
  // A borrowed Daily pays the usual replay reward. Leave her campaign intact.
  const practice = isDaily && S.daily.borrowed === true && S.daily.pick === levelIndex && !S.stars[levelIndex];
  const previous = S.stars[levelIndex] || 0, first = !previous && !practice, before = totalStars();
  const chapterEnd = (levelIndex + 1) % CHAPTER_SIZE === 0;
  // The last bed unlocks a keepsake, even if she skipped earlier beds.
  if (first && chapterEnd && pageOf(levelIndex) < MAX_CHAPTERS) {
    const n = pageOf(levelIndex);
    if (!S.notes.includes(n)) overlay.note = n;
    if (!S.mem[n]) S.mem[n] = [madeCat(S.hero) || S.hero, catName(S.hero), S.hat, S.neck];
  }
  const chestBefore = chestReady(pageOf(levelIndex));
  S.stats.cats += layers.reduce((total, b) => total + b.need, 0);      // every cat in the level went to bed
  const roomsBefore = [1, 2].filter(roomOpen);
  if (!practice && previous < stars) S.stars[levelIndex] = stars;     // stars already earned are never lowered
  if (resumedCampaign) {
    const next = nextUnsolved();
    if (S.stars[next]) overlay.allDone = true;
    else if (previous || next !== levelIndex + 1) {
      overlay.next = next;
      overlay.replay = !!previous;
    }
  }
  overlay.party = first && chapterDone(pageOf(levelIndex));
  if (stars === 3 && !usedPowerup) { if (!practice) S.perfect[levelIndex] = 1; overlay.perfect = true; }   // 3 stars with no powerups: counted under Stats
  // perfect levels in a row: any win that is not perfect starts the count again (a lost level does not count)
  S.roll = overlay.perfect ? S.roll + 1 : 0;
  S.rollBest = Math.max(S.rollBest, S.roll);
  overlay.roll = S.roll === 3 || S.roll === 5 || (S.roll > 0 && S.roll % 10 === 0);
  overlay.chest = !chestBefore && chestReady(pageOf(levelIndex));          // 3 stars on all 25: its chest is ready
  let coins = practice ? 1 : first ? 10 + stars * 5 : Math.max(1, (stars - previous) * 10);
  if (first && chapterEnd) coins += 50;                                     // finishing a chapter
  if (first && isGolden(levelIndex)) { coins *= 2; overlay.golden = true; }  // a golden finale: double coins
  if (isDaily && markDaily()) { coins += 40; overlay.daily = true; }        // and her cat brings today's gift (home screen)
  if (first && (levelIndex + 1) % 10 === 0) {                              // a gift every tenth level
    const open = POWERUPS.filter(p => puOpen(p.id));
    const pu = open[((levelIndex + 1) / 10 - 1) % open.length].id;
    S.pu[pu]++; overlay.gift = pu;
  }
  S.coins += coins; overlay.coins = coins;
  overlay.room = [1, 2].find(i => roomOpen(i) && !roomsBefore.includes(i)) || 0;   // a new room opened
  // enough stars for a new cat to choose in My cat?
  overlay.unlocked = HEROES.find(k => CAT_STARS[k] > before && CAT_STARS[k] <= totalStars() && !S.cats.includes(k)) || null;
  save();
}

function burst(x, y, type, color, n) {
  if (S.calm) return;
  n = Math.min(n, FX_LIMIT - effects.length - confetti.length);
  const small = type === "heart" || type === "glint" || type === "spark";
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = small ? 40 + Math.random() * 80 : 50 + Math.random() * 130;
    const life = type === "heart" ? 0.8 : type === "glint" ? 0.45 : type === "spark" ? 0.4 : 0.55;
    effects.push({ type, tint: type === "heart" ? 2 : type === "puff" ? 1 : i % 3, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (type === "heart" ? 110 : 30),
      life, max: life, rot: Math.random() * 6 });
  }
}
// An ordinary win: a few soft gold sparkles drift up and fade. Calm motion: none.
function softSparkle() {
  if (S.calm) return;
  effects.length = confetti.length = 0;
  for (let i = 0; i < 9; i++) {
    confetti.push({ soft: true, x: W / 2 + (Math.random() - 0.5) * Math.min(W, 320), y: H * (0.3 + Math.random() * 0.4), vx: (Math.random() - 0.5) * 8,
      vy: -14 - Math.random() * 16, rot: 0, spin: 0, life: 0.9, max: 0.9, r: 4 + Math.random() * 3, tint: i % 3 });
  }
}
function throwConfetti() {
  if (S.calm) return;
  effects.length = confetti.length = 0;
  for (let i = 0; i < FX_LIMIT; i++) {
    confetti.push({ x: Math.random() * W, y: -12 - Math.random() * 80, vx: (Math.random() - 0.5) * 56,
      vy: 145 + Math.random() * 175, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 8,
      tint: i % 3, life: 0.9, max: 0.9 });
  }
}

/* ---------- routes for Hint and Helping Paw ----------
   Search for a finish even on plain floors. When moves matter, a bounded
   search can revisit a position by a shorter route. For confirmation,
   replay just the proposed path through these same rules. */
// One search over whole board states. Same rules as canStep and tools/levels.js slide():
// walls, holes, other beds, rails, locks, gates, cats of other colors, creaky boards
// breaking, one-way floor, and yarn balls pushed ahead of a bed.
// P: { rows, cols, colors, shapes, axis, lock, gate, ow, rugs, pos, cats, only, whole, cap }
//   cats: one character per cell: "#" a wall or a hole, "~" a creaky board, "y" a yarn ball, "." floor,
//   else a cat's color. Balls move, so where they are is part of each state (like the cats).
//   ow: per cell, -1, or the only way a bed on it may slide (an index into DIRS4).
//   whole = false: the shortest way to tuck in one more cat (any bed, or only bed "only").
//   whole = true: a way to tuck in every cat. With "only" set, that bed alone moves until it
//   has tucked in a cat. It aims for a finish first, so it may not be the very fewest slides.
// run(ms) works for about ms milliseconds, then returns null if it is not done yet, or
// { path } (every move as [bed, dr, dc, tucked a cat]), { none: true } or { capped: true }.
const DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];        // up, down, left, right: also the arrows ^ v < >
const ARROWS = "^v<>";
const SEARCH_WEIGHT = 3;                 // how much a whole search leans toward finishing over the fewest slides
function makeSearch(P) {
  const { rows, cols, colors, shapes, axis, lock, gate, ow, rugs = [], whole } = P;
  const limit = P.limit ?? Infinity, weight = P.weight ?? (P.limit === undefined ? SEARCH_WEIGHT : 1);
  const blockedByRug = (k, i) => rugs[k] && rugs[k] !== colors[i];
  const nb = colors.length, N = rows * cols, cap = P.cap, only = P.only === undefined ? -1 : P.only;
  // the states, in arrays that grow as needed
  let size = 4096, posA = new Int16Array(size * nb), catsOf = new Int32Array(size), parent = new Int32Array(size);
  let mv = new Int16Array(size), gA = new Int16Array(size), freeA = new Uint8Array(size), hashA = new Int32Array(size);
  let heap = new Int32Array(size), pri = new Float64Array(size), table = new Int32Array(size * 2).fill(-1);
  const grow = () => {
    const more = (A, k) => { const B = new A.constructor(size * 2 * k); B.set(A); return B; };
    posA = more(posA, nb); catsOf = more(catsOf, 1); parent = more(parent, 1); mv = more(mv, 1); gA = more(gA, 1);
    freeA = more(freeA, 1); hashA = more(hashA, 1); heap = more(heap, 1); pri = more(pri, 1);
    size *= 2;
    table = new Int32Array(size * 2).fill(-1);                     // every state found so far, by its hash
    for (let s = 0; s < count; s++) { let at = hashA[s] & (table.length - 1); while (table[at] >= 0) at = (at + 1) & (table.length - 1); table[at] = s; }
  };
  // Number the cats of each color (at most six). A compact mask tells
  // which ones still need a bed, including after a multi-cat tuck.
  const catsList = [], catsIds = new Map(), catsNeed = [], catsMasks = [];
  const colorAt = {}; colors.forEach((c, i) => { colorAt[c] = i; });
  const bits = new Uint8Array(N), counts = new Uint8Array(nb);
  for (let k = 0; k < N; k++) {
    const b = colorAt[P.cats[k]];
    if (b !== undefined) bits[k] = 1 << counts[b]++;
  }
  const intern = s => {
    let id = catsIds.get(s);
    if (id === undefined) {
      id = catsList.length; catsList.push(s); catsIds.set(s, id);
      const need = new Int8Array(nb), masks = new Uint8Array(nb);
      for (let k = 0; k < N; k++) {
        const b = colorAt[s[k]];
        if (b !== undefined) { need[b]++; masks[b] |= bits[k]; }
      }
      catsNeed.push(need); catsMasks.push(masks);
    }
    return id;
  };

  // Lower bound for a three-star finish. Solve each bed alone, ignoring
  // other beds, yarn, locks, gates and future holes. Those constraints can
  // only add moves. Work backwards from every possible final square, so
  // every state in the real search can look up the cost of all its cats.
  const reach = !whole || P.replay ? null : colors.map((color, b) => {
    const sh = shapes[b], masks = 1 << counts[b];
    const covered = new Uint8Array(N), incoming = Array.from({ length: N }, () => []);
    const dist = new Int16Array(N * masks).fill(-1), queue = new Int16Array(N * masks);
    let head = 0, tail = 0;
    for (let p = 0; p < N; p++) {
      const r = Math.floor(p / cols), c = p % cols;
      if (sh.some(([y, x]) => {
        const k = (r + y) * cols + c + x;
        return r + y >= rows || c + x >= cols || P.cats[k] === "#" || blockedByRug(k, b);
      })) continue;
      for (const [y, x] of sh) {
        const k = (r + y) * cols + c + x;
        if (P.cats[k] === color) covered[p] |= bits[k];
      }
      dist[p] = 0; queue[tail++] = p;
    }
    for (let p = 0; p < N; p++) if (dist[p] === 0) {
      for (let d = 0; d < 4; d++) {
        const [dr, dc] = DIRS4[d], q = p + dr * cols + dc;
        if (dist[q] !== 0 || p % cols + dc < 0 || p % cols + dc >= cols ||
            (axis[b] === "h" && dr) || (axis[b] === "v" && dc)) continue;
        const allows = k => ow[k] < 0 || ow[k] === d;
        if (sh.every(([y, x]) => allows(p + y * cols + x) && allows(q + y * cols + x))) incoming[q].push(p);
      }
    }
    while (head < tail) {
      const at = queue[head++], p = at % N, mask = Math.floor(at / N) | covered[p];
      for (const q of incoming[p]) {
        const prev = mask * N + q;
        if (dist[prev] >= 0) continue;
        dist[prev] = dist[at] + 1; queue[tail++] = prev;
      }
    }
    // A path visiting extra squares still works if those cats are gone.
    for (let mask = masks - 1; mask > 0; mask--) for (let p = 0; p < N; p++) {
      const moves = dist[mask * N + p];
      if (moves < 0) continue;
      for (let bit = 1; bit <= mask; bit *= 2) if (mask & bit) {
        const sub = (mask ^ bit) * N + p;
        if (dist[sub] < 0 || dist[sub] > moves) dist[sub] = moves;
      }
    }
    return dist;
  });
  const guess = (base, cid) => {
    if (!reach) return 0;
    let h = 0;
    for (let b = 0; b < nb; b++) {
      const p = posA[base + b];
      if (p < 0) continue;
      const d = reach[b][catsMasks[cid][b] * N + p];
      if (d < 0) return -1;
      h += d;
    }
    return h;
  };
  const hashOf = (base, cid, free) => {
    let h = Math.imul(cid + 1, 0x9E3779B1) ^ free;
    for (let i = 0; i < nb; i++) h = Math.imul(h ^ (posA[base + i] + 2), 0x85EBCA77) + 0x27D4EB2F | 0;
    return (h ^ (h >>> 15)) | 0;
  };
  // Is state t (already written at the end) one that was found before? If not, remember it.
  const isNew = t => {
    const h = hashA[t], tb = t * nb, mask = table.length - 1;
    let at = h & mask;
    for (let s = table[at]; s >= 0; at = (at + 1) & mask, s = table[at]) {
      if (hashA[s] !== h || catsOf[s] !== catsOf[t] || freeA[s] !== freeA[t]) continue;
      let same = true;
      for (let j = 0, sb = s * nb; j < nb; j++) if (posA[sb + j] !== posA[tb + j]) { same = false; break; }
      if (same && (P.limit === undefined || gA[s] <= gA[t])) return false;
    }
    table[at] = t;
    return true;
  };
  let heapN = 0, count = 0, out = null;
  const push = s => {
    let i = heapN++;
    while (i > 0) { const up = (i - 1) >> 1; if (pri[heap[up]] <= pri[s]) break; heap[i] = heap[up]; i = up; }
    heap[i] = s;
  };
  const pop = () => {
    const top = heap[0], last = heap[--heapN];
    let i = 0;
    for (;;) {
      const a = 2 * i + 1;
      if (a >= heapN) break;
      const m = a + 1 < heapN && pri[heap[a + 1]] < pri[heap[a]] ? a + 1 : a;
      if (pri[heap[m]] >= pri[last]) break;
      heap[i] = heap[m]; i = m;
    }
    heap[i] = last;
    return top;
  };
  const walkBack = (s, last) => {
    const path = [last];
    for (let j = s; j > 0; j = parent[j]) { const m = mv[j], d = DIRS4[(m >> 1) & 3]; path.push([m >> 3, d[0], d[1], (m & 1) === 1]); }
    return path.reverse();
  };
  // the start
  for (let i = 0; i < nb; i++) posA[i] = P.pos[i];
  catsOf[0] = intern(P.cats); parent[0] = -1; hashA[0] = hashOf(0, catsOf[0], 0);
  count = 1; isNew(0); pri[0] = 0; push(0);
  if (P.pos.every(p => p < 0)) out = whole ? { path: [] } : { none: true };

  const occ = new Int8Array(N), eat = [], roll = [];
  function expand(s) {
    const base = s * nb, cid0 = catsOf[s], cats = catsList[cid0], need = catsNeed[cid0], free = freeA[s], g = gA[s];
    const creaks = cats.indexOf("~") >= 0;
    const move = P.replay && P.replay[g];
    if ((P.replay && !move) || g >= limit) return;
    occ.fill(-1);
    for (let i = 0; i < nb; i++) { const p = posA[base + i]; if (p >= 0) { const pr = (p / cols) | 0, pc = p % cols; for (const [sr, sc] of shapes[i]) occ[(pr + sr) * cols + pc + sc] = i; } }
    for (let i = 0; i < nb; i++) {
      if (move && i !== move[0]) continue;
      if (only >= 0 && i !== only && !free) continue;
      const p = posA[base + i];
      if (p < 0 || (lock[i] >= 0 && need[lock[i]] > 0)) continue;
      const pr = (p / cols) | 0, pc = p % cols;
      for (let d = 0; d < 4; d++) {
        const dr = DIRS4[d][0], dc = DIRS4[d][1];
        if (move && (dr !== move[1] || dc !== move[2])) continue;
        if ((axis[i] === "h" && dr) || (axis[i] === "v" && dc)) continue;
        const br = pr + dr, bc = pc + dc;
        let ok = true;
        eat.length = 0; roll.length = 0;
        for (const [sr, sc] of shapes[i]) {
          const r = br + sr, c = bc + sc;
          if (r < 0 || c < 0 || r >= rows || c >= cols) { ok = false; break; }
          const idx = r * cols + c, ch = cats[idx], from = idx - dr * cols - dc;
          if ((occ[idx] !== -1 && occ[idx] !== i) || ch === "#" || blockedByRug(idx, i) || (gate[idx] >= 0 && need[gate[idx]] > 0)) { ok = false; break; }
          if ((ow[idx] >= 0 && ow[idx] !== d) || (ow[from] >= 0 && ow[from] !== d)) { ok = false; break; }   // one-way floor
          if (ch === "y") {                                  // a yarn ball: pushed one cell on, onto plain floor only
            const yr = r + dr, yc = c + dc, yi = yr * cols + yc;
            if (yr < 0 || yc < 0 || yr >= rows || yc >= cols || cats[yi] !== "." || rugs[yi] || ow[yi] >= 0 || (occ[yi] !== -1 && occ[yi] !== i)) { ok = false; break; }
            for (const [tr, tc] of shapes[i]) if ((br + tr) * cols + bc + tc === yi) { ok = false; break; }   // nor into this bed's new cells
            if (!ok) break;
            roll.push(idx, yi);
            continue;
          }
          if (ch !== "." && ch !== "~") { if (ch !== colors[i]) { ok = false; break; } eat.push(idx); }
        }
        if (!ok || eat.length > need[i]) continue;
        if (eat.length && !whole) { out = { path: walkBack(s, [i, dr, dc, true]) }; return; }    // found the next cat
        const gone = eat.length > 0 && eat.length === need[i];
        // Tucked-in cats leave the floor. Creaky boards the bed no longer covers break; a full bed
        // leaves, and the boards under it break too.
        let a = null;
        if (eat.length) { a = cats.split(""); for (const e of eat) a[e] = "."; }
        if (roll.length) {
          a = a || cats.split("");
          for (let j = 0; j < roll.length; j += 2) a[roll[j]] = ".";
          for (let j = 0; j < roll.length; j += 2) a[roll[j + 1]] = "y";
        }
        if (creaks) for (const [sr, sc] of shapes[i]) {
          const from = (pr + sr) * cols + pc + sc, to = (br + sr) * cols + bc + sc;
          let still = false;
          if (!gone) for (const [tr, tc] of shapes[i]) if ((br + tr) * cols + bc + tc === from) { still = true; break; }
          if (!still && cats[from] === "~") (a || (a = cats.split("")))[from] = "#";
          if (gone && cats[to] === "~") (a || (a = cats.split("")))[to] = "#";
        }
        const lower = gone ? P.lower?.[i] : undefined;
        if (whole && gone && lower === undefined) {
          let all = true;
          for (let j = 0; j < nb; j++) if (j !== i && posA[base + j] >= 0) { all = false; break; }
          if (all) { out = { path: walkBack(s, [i, dr, dc, true]) }; return; }     // every cat is in bed
        }
        if (count >= cap) { out = { capped: true }; return; }
        if (count >= size) grow();
        const t = count, tb = t * nb;
        for (let j = 0; j < nb; j++) posA[tb + j] = posA[base + j];
        posA[tb + i] = gone ? -1 : br * cols + bc;
        if (lower !== undefined) posA[tb + lower] = br * cols + bc;
        catsOf[t] = a ? intern(a.join("")) : cid0;
        freeA[t] = free || eat.length ? 1 : 0;
        hashA[t] = hashOf(tb, catsOf[t], freeA[t]);
        gA[t] = g + 1;
        const h = guess(tb, catsOf[t]);
        if (h < 0 || g + 1 + h > limit || !isNew(t)) continue;
        parent[t] = s; mv[t] = (i << 3) | (d << 1) | (eat.length ? 1 : 0);
        count++;
        pri[t] = g + 1 + weight * h - (g + 1) * 0.001;
        push(t);
      }
    }
  }
  return {
    get states() { return count; },
    run(ms) {
      const end = performance.now() + ms;
      for (let n = 1; !out; n++) {
        if (!heapN) { out = { none: true }; break; }
        if ((n & 7) === 0 && performance.now() > end) return null;
        expand(pop());
      }
      return out;
    },
  };
}

// The board as it is now, for a search.
function boardForSearch(only, whole, cap, state) {
  const catsNow = state ? state.cats : floorCats, boards = state ? state.boards : creaky;
  const yarn = state ? state.balls : balls.map(b => [b.r, b.c]);
  const N = rows * cols, colors = layers.map(b => b.color);
  const gate = new Int8Array(N).fill(-1), ow = new Int8Array(N).fill(-1);
  let cats = "";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cat = catsNow[r][c], k = r * cols + c;
    cats += walls[r][c] || boards[r][c] === 2 ? "#" : cat ? cat.color : boards[r][c] === 1 ? "~" : yarn.some(([y, x]) => y === r && x === c) ? "y" : ".";
    if (cat && cat.gate && !freed) gate[k] = colors.indexOf(cat.gate);
    ow[k] = oneway[r][c];
  }
  const live = id => (state ? state.beds : beds).find(b => b.id === id);
  return { rows, cols, colors, cats, gate, ow, rugs, only, whole, cap,
    lower: layers.map(b => b.lower), shapes: layers.map(b => b.cells), axis: layers.map(b => b.axis || ""), lock: layers.map(b => freed || b.lock === undefined ? -1 : b.lock),
    pos: layers.map((_, i) => { const b = live(i); return b ? b.r * cols + b.c : -1; }) };
}
const HINT_CAP = 300000, HINT_BED_CAP = 150000, SLICE_MS = 5, THINK_MAX = 8000, PAW_STEP = 0.18;
const upToCat = path => path.slice(0, path.findIndex(m => m[3]) + 1 || path.length);
const boardStamp = () => JSON.stringify([levelIndex, isDaily, attemptTimer, openedWalls.length, freed, snapshot()]);
const routePrice = id => S.pu[id] > 0 ? 0 : POWERUPS.find(p => p.id === id).price;

// First try to keep the stars and her choice of bed, then keep the stars
// with any bed. Only an unrestricted search can prove a dead end.
function routeSearch(bed, id) {
  const stages = [], stars = starsNow();
  function add(limit) {
    if (bed !== undefined) stages.push({ only: bed, limit });
    stages.push({ limit });
  }
  if (!attemptTimer && stars > 1) add(starMarks(L.best)[3 - stars] - slides);
  add(undefined);
  return { id, bed, stages, stamp: boardStamp(), spent: 0, job: null };
}
function hintStep(th, ms) {
  const stage = th.stages[0], { only, limit } = stage;
  if (!th.job) {
    if (memo && memo.at < memo.path.length) {
      const rest = memo.path.slice(memo.at);
      if ((limit === undefined || rest.length <= limit) && (only === undefined || upToCat(rest).every(m => m[0] === only))) return { path: rest };
    }
    const cap = only === undefined ? HINT_CAP : HINT_BED_CAP;
    // Keep the hard move limit. A slight preference for nearing the
    // finish saves work on larger levels. If the queue fills, try another
    // order before offering a path that may cost a star.
    const weight = limit === undefined ? SEARCH_WEIGHT : stage.weight ?? 1.25;
    th.job = makeSearch({ ...boardForSearch(only, true, cap), limit, weight });
  }
  const t0 = performance.now(), r = th.job.run(ms);
  th.spent += performance.now() - t0;
  if (th.spent > THINK_MAX) return { capped: true };
  if (!r || r.path) return r;
  th.job = null;
  if (r.capped && only === undefined && limit !== undefined && stage.weight !== 1) {
    stage.weight = stage.weight === 2 ? 1 : 2;
    return null;
  }
  th.stages.shift();
  return th.stages.length ? null : r;
}
// Synchronous counterpart for checks.
function hintPath(only) {
  const th = routeSearch(only, "hint");
  let r;
  while (!r) r = hintStep(th, Infinity);
  return r.path ? upToCat(r.path).map(m => m.slice(0, 3)) : null;
}
function startHint(bed, id = "hint") {
  thinking = routeSearch(bed ? bed.id : undefined, id);
}
function hintTick() {
  const th = thinking;
  if (!th) return;
  const r = hintStep(th, SLICE_MS);
  if (!r) return;
  thinking = null;
  if (th.stamp !== boardStamp()) return toast(t("route_changed"));
  if (r.none) return foundStuck();
  if (!r.path || !r.path.length) { toast(t("route_failed")); sfx.no(); return; }
  const path = r.path, first = upToCat(path);
  if (th.id === "guide") { setGuide(runsOf(path), true); return; }
  const other = first.findIndex(m => m[0] !== first[0][0]);
  const count = !th.free && th.id === "treat" && other > 0 ? other : first.length;
  const wait = !th.free && (first[0][0] !== th.bed || other > 0);
  const cost = th.free ? 0 : routePrice(th.id);
  const expected = attemptTimer ? starsNow(timeLeft - (count - 1) * (PAW_STEP + 0.05)) : starsFor(slides + path.length, L.best);
  const warn = expected < starsNow();
  const plan = { kind: "route", t: 0, delay: 0, id: th.id, free: th.free, focus: th.id === "hint" ? hintTarget(beds.find(b => b.id === th.bed)) : null, stamp: th.stamp, path, count, wait, warn, cost };
  if (th.id === "treat" || wait || warn || cost) { buttons = []; overlay = plan; }
  else confirmRoute(plan);
}

const pawSetup = o => o.id === "treat" && !o.path[o.count - 1][3];

// Recheck the entire route from the live position, without branching.
// Nothing is spent on a stale preview, a broken path or a cancelled search.
function confirmRoute(plan) {
  if (finished || assist || stuck || (plan.id === "hint" && (freeGuideActive() || paidGuideActive()))) return;
  if (overlay !== plan && (overlay || plan.id === "treat" || plan.wait || plan.warn || plan.cost)) return;
  overlay = null; buttons = [];
  const { path, count, id, stamp, cost } = plan;
  if (stamp !== boardStamp() || (plan.free ? !freePawReady() || id !== "treat" || cost : routePrice(id) !== cost) || S.coins < cost) return toast(t("route_changed"));
  const replay = makeSearch({ ...boardForSearch(undefined, true, path.length + 1), replay: path }).run(Infinity);
  if (!replay.path || replay.path.length !== path.length || count < 1 || count > path.length) return toast(t("route_failed"));
  memo = { path: replay.path, at: 0 };
  stuckJob = null; pendingSteps = []; lastSafe = snapshot();
  if (id === "hint") {
    hintFocus = plan.focus;
    spendRoute(plan);
    setGuide(runsOf(path.slice(0, count))); hinting = true;
    saveProgress();
    sfx.magic();
    return;
  }
  // A closed app can always return to the unpaid starting position.
  saveProgress();
  assist = { plan, before: snapshot(), at: 0, stamp, wait: 0 };
  assistStep();
}
function spendRoute(plan) {
  if (plan.free) S.pawHelp[levelIndex] = 4;
  else if (plan.cost) { S.coins -= plan.cost; S.spent += plan.cost; }
  else S.pu[plan.id]--;
  usedPowerup = true;
}
function cancelAssist() {
  restoreBoard(assist.before);
  assist = null; memo = null; leaving = []; effects = []; cancelCombo();
  lastSafe = snapshot();
}
function assistStep() {
  const a = assist, [id, dr, dc] = a.plan.path[a.at], bed = beds.find(b => b.id === id);
  if (a.stamp !== boardStamp() || !bed || !canStep(bed, dr, dc)) {
    cancelAssist(); toast(t("route_changed")); return;
  }
  // Debit before the last doStep, which can itself award the win and save.
  const last = ++a.at === a.plan.count;
  if (last) { pushUndo(a.before); spendRoute(a.plan); }
  touched = true; hinting = false; setGuide([]);
  doStep(bed, dr, dc);
  if (!last) { a.wait = PAW_STEP; a.stamp = boardStamp(); return; }
  assist = null;
  if (!finished) { lastSafe = snapshot(); saveProgress(); }
}

// Three setbacks unlock one optional tuck. A fourth mark means it was used.
const freePawReady = () => S.pawHelp[levelIndex] === 3;
function noteFailure() {
  const n = S.pawHelp[levelIndex] || 0;
  if (n < 3) S.pawHelp[levelIndex] = n + 1;
}
function continueUntimed() {
  if (overlay?.kind !== "lose") return;
  finished = attemptTimer = snoozed = timerOn = false;
  timeLeft = L.time;
  overlay = null; buttons = []; meterStars = starsNow();
  if (tricky()) checkStuck();
  saveProgress();
}
function offerFreeTuck() {
  if (!freePawReady() || recovery) return;
  if (overlay?.kind === "stuck") goBackSafe();
  else if (overlay?.kind === "lose") continueUntimed();
  else return;
  if (overlay || stuck) return;
  startHint(null, "treat");
  thinking.free = true;
}
// A fast drag can cross several squares before the first trap check
// finishes. Walk those positions backwards to the latest proven finish.
function foundStuck() {
  if (stuck) return;
  noteFailure();
  thinking = null; aim = null; drag = null; stuckJob = null;
  stuck = true; timerOn = false; buttons = [];
  // A long drag can evict its own start. Prefer the per-step copy with the move.
  const byStep = new Map();
  for (const s of undoStack.concat(pendingSteps)) byStep.set(s.slides, s);
  recovery = { choices: [...byStep.values()].sort((a, b) => a.slides - b.slides), job: null };
  overlay = { kind: "stuck", t: 0, delay: 0 };
  sfx.no();
}
function recoveryTick() {
  const r = recovery;
  if (!r.choices.length) { recovery = null; return; }
  const prev = r.choices[r.choices.length - 1];
  if (!r.job) r.job = makeSearch(boardForSearch(undefined, true, HINT_CAP, prev));
  const result = r.job.run(SLICE_MS);
  if (!result) return;
  if (result.path) {
    lastSafe = prev; recovery = null;
    // Identify the same position even after a detour. Ignore clocks, steps and cat animation.
    const move = prev.move;
    if (Array.isArray(move) && move.every(Number.isInteger) && Math.abs(move[1]) + Math.abs(move[2]) === 1) {
      const { cats, pos } = boardForSearch(undefined, true, HINT_CAP, prev);
      const key = [cats, pos, freed, move].join("|");
      if (rescued.has(key)) overlay.suggestion = result.path[0];
      rescued.add(key);
      overlay.mistake = move;
    }
    return;
  }
  r.choices.pop(); r.job = null;
}
function goBackSafe(suggest = false) {
  if (!stuck || recovery) return;
  if (!lastSafe) {
    const flags = { attemptTimer, snoozed, usedPowerup, timeLeft }, fun = funState();
    startLevel(levelIndex, isDaily);
    ({ attemptTimer, snoozed, usedPowerup, timeLeft } = flags); applyFun({ ...fun, purrs: 0 });
    saveProgress();
    return;
  }
  undoStack = undoStack.filter(s => s.slides < lastSafe.slides);
  restoreBoard(lastSafe);
  const { mistake, suggestion } = overlay;
  if (mistake) {
    const [id, dr, dc] = mistake, bed = beds.find(b => b.id === id);
    const edge = bed && bedCells(bed).find(([r, c]) => bedAtCell(r + dr, c + dc) !== bed);
    if (edge) avoid = { r: edge[0] + dr, c: edge[1] + dc, left: 2.6 };
  }
  lastSafe = snapshot(); pendingSteps = [];
  stuck = false; overlay = null; memo = null; hinting = false; setGuide([]);
  if (suggest && suggestion) setGuide(runsOf([suggestion]), true);
  leaving = []; effects = []; cancelCombo();
  saveProgress(); sfx.undo();
}
function searchTick() {
  if (screen !== "game" || beforeTurn) return;
  if (recovery) { recoveryTick(); return; }
  if (overlay || assist || drag) return;
  if (thinking) { hintTick(); return; }
  if (stuckJob) {
    const r = stuckJob.run(SLICE_MS);
    if (!r) return;
    stuckJob = null;
    if (r.capped) toast(t("search_limit"));
    if (r.none && catsLeft) foundStuck();
    if (r.path) { lastSafe = snapshot(); pendingSteps = []; memo = { path: r.path, at: 0 }; }
  }
}

/* ---------- buying: always ask first ----------
   Nothing is ever spent without a yes. askBuy shows a small card (drawn in
   screens.js) with the thing, its price and her coins. "item" is
   { name, price, pic: ["hat" | "neck" | "pu", id] }. onYes runs after the coins are taken. */
function askBuy(item, onYes) {
  if (S.coins < item.price) { toast(t("need_coins", item.price - S.coins)); sfx.no(); return; }
  const lockedCat = msg => msg && HEROES.some(k => msg.text === t("cat_locked", CATS[k].name, CAT_STARS[k]));
  if (lockedCat(toastMsg?.next)) delete toastMsg.next;
  if (lockedCat(toastMsg)) dismissToast();
  buttons = [];
  overlay = { kind: "buy", t: 1, delay: 0, at: time, item, onYes, prev: overlay };    // "prev": the card to go back to (Time's up)
}
function buyNo() { if (overlay && overlay.kind === "buy") overlay = overlay.prev || null; }
function buyYes() {
  const o = overlay;
  if (!o || o.kind !== "buy") return;
  overlay = o.prev || null;
  if (S.coins < o.item.price) return;
  S.coins -= o.item.price; S.spent += o.item.price;
  sfx.coin();
  startPurchase(o.item);
  o.onYes();
  save();
}

/* ---------- powerups ---------- */
// Run "then" once she owns at least one of this powerup. With none left she is
// asked whether to buy one; saying no changes nothing. Using it up is the caller's job.
function needPowerup(id, then) {
  if (S.pu[id] > 0) { then(); return; }
  const price = POWERUPS.find(q => q.id === id).price;
  askBuy({ name: t("pu_" + id), price, pic: ["pu", id] }, () => { S.pu[id]++; then(); });
}
function setAim(id) { aim = id; buttons = []; }
function cancelAim() { setAim(null); }

// Hint and Helping Paw both start by picking a bed. With an empty
// inventory the exact coin price appears only once a route is ready.
function aimRoute(id) {
  if (overlay || finished || assist || stuck || !beds.length) return;
  if (thinking) { thinking = null; return; }
  if (aim) return cancelAim();
  if (id === "hint" && paidGuideActive()) { guideAt = time; return; }
  const cost = routePrice(id);
  if (S.coins < cost) { toast(t("need_coins", cost - S.coins)); return; }
  setAim(id);
}
function useHint() {
  if (aim) return cancelAim();
  if (freeGuideActive() || thinking?.id === "guide") return;
  if (learning()) showGuideAgain(); else aimRoute("hint");
}
function useTreat() { aimRoute("treat"); }
function hintBed(bed, id) {
  if (aim !== id || (id !== "hint" && id !== "treat")) return;
  cancelAim();
  if (helperBlocked() || !beds.includes(bed) || (id === "hint" && (freeGuideActive() || paidGuideActive()))) return;
  startHint(bed, id);
}
const hasBlanket = () => floorCats.some(row => row.some(cat => cat && cat.hidden));
const peeking = () => peekLeft > 0;
function usePeek() {
  if (aim) return cancelAim();
  if (overlay || finished || assist || thinking || peeking() || !hasBlanket()) return;
  needPowerup("peek", () => {
    S.pu.peek--; usedPowerup = true;
    peekLeft = 5;
    toast("Peek shows the cats for 5 seconds.");
    saveProgress(); sfx.peek();
  });
}
function restartLevel() {
  // Keep one bounded checkpoint. Its inventory always belongs to the live save.
  restartBefore = null;
  saveProgress();
  const prior = S[spotKey(isDaily)];
  // Keep the old spot on disk until the new board and its Undo are ready.
  startLevel(levelIndex, isDaily, true);
  restartBefore = prior;
  saveProgress();
}
function requestRestart() {
  if (finished || assist || (overlay && overlay.kind !== "pause")) return;
  cancelCombo();
  if (slides < 5 && catsLeft === levelCats) return restartLevel();
  overlay = { kind: "restart", t: 0, delay: 0, prev: overlay };
}
const canSnooze = () => S.coins >= routePrice("snooze");
const catsRemaining = () => catsLeft === 1 ? t("need_bed1") : t("need_bed", catsLeft);
// Snooze: only on the Time's up card (and for sale in the Shop), so there is always a clock to add to.
function useSnooze() {
  if (!attemptTimer || !overlay || overlay.kind !== "lose") return;
  needPowerup("snooze", () => {
    snoozeAt = time; snoozeWake = catEase(overlay.t, 0.28);
    S.pu.snooze--;
    timeLeft += 30; snoozed = true; usedPowerup = true;
    finished = false; overlay = null; timerOn = true;        // time was up: back into the level
    saveProgress();
    sfx.magic();
    burst(W / 2, topY + 85, "spark", "#3B8BEF", 14);
  });
}
/* ---------- dragging a bed ---------- */
function bedAtPoint(x, y) {
  if (beforeTurn) return null;
  const c = Math.floor((x - gx) / cell), r = Math.floor((y - gy) / cell);
  const inside = r >= 0 && c >= 0 && r < rows && c < cols;
  for (const b of beds) b.keyUntil = 0;
  if (inside && floorCats[r][c]?.gate) pointToGate(floorCats[r][c]);
  let bed = inside && bedAtCell(r, c, null);
  if (!bed) {
    if (inside && (floorCats[r][c] || walls[r][c] || creaky[r][c] === 2 ||
        balls.some(b => b.r === r && b.c === c))) return null;
    // Compare distances to exposed edges once per bed, including locked
    // neighbours. Leave a neutral strip where two are close.
    let first = Infinity, second = Infinity;
    for (const b of beds) {
      let distance = Infinity;
      for (const [dr, dc] of b.cells) {
        const dx = Math.abs(x - gx - (b.c + dc + .5) * cell) - cell / 2;
        const dy = Math.abs(y - gy - (b.r + dr + .5) * cell) - cell / 2;
        distance = Math.min(distance, Math.hypot(Math.max(0, dx), Math.max(0, dy)));
      }
      if (distance < first) { second = first; first = distance; bed = b; }
      else second = Math.min(second, distance);
    }
    if (!bed || first > (inside ? Math.min(12, cell * .4) : 10) ||
        second - first < 6 || isLocked(bed)) return null;
  }
  if (bed && isLocked(bed)) {
    flashBlock({ r, c });
    keyBedFor(bed).keyUntil = time + 1.6;
    return null;
  }
  return bed;
}
// Follow the finger: slide the held bed cell by cell toward it.
function dragTo(px, py) {
  if (!drag || assist || finished || overlay || stuck) return;
  const d = drag, bed = d.bed;
  const tr = (py - d.offY - gy) / cell, tc = (px - d.offX - gx) / cell;
  for (let i = 0; i < 14 && drag; i++) {
    const dr = tr - bed.r, dc = tc - bed.c;
    // Let a clear turn release the axis. A blocked slide never falls through
    // to the other direction just because the finger drifted a little.
    const x = Math.abs(dc), y = Math.abs(dr);
    if (d.turnRow === undefined) { d.turnRow = bed.r; d.turnCol = bed.c; }
    if (!d.axis && Math.max(x, y) > 0.55) d.axis = x >= y ? "x" : "y";
    if (i === 0 && d.axis === "x" && y > 0.72 && y > x + 0.32 && Math.abs(tr - d.turnRow) > 0.32) d.axis = "y";
    else if (i === 0 && d.axis === "y" && x > 0.72 && x > y + 0.32 && Math.abs(tc - d.turnCol) > 0.32) d.axis = "x";
    const moved = d.axis === "x" ? x > 0.55 && doStep(bed, 0, Math.sign(dc)) :
      y > 0.55 && doStep(bed, Math.sign(dr), 0);
    if (moved) {
      for (const b of beds) b.keyUntil = 0;
      d.turnRow = tr; d.turnCol = tc;
      if (!d.saved) { pushUndo(d.snap); d.saved = true; }
      dragChanged = !finished;
      continue;
    }
    if (L.gates?.length && !bed.axis && d.axis && (d.axis === "x" ? x : y) > .55) {
      const row = bed.r + (d.axis === "y" ? Math.sign(dr) : 0), col = bed.c + (d.axis === "x" ? Math.sign(dc) : 0);
      for (const [r, c] of bed.cells) {
        const cat = floorCats[row + r]?.[col + c];
        if (cat?.color === bed.color && gateShut(cat)) { flashBlock({ r: row + r, c: col + c }); pointToGate(cat); break; }
      }
    }
    if (Math.abs(dr) > 0.9 || Math.abs(dc) > 0.9) {         // blocked: lean into the obstacle so the reason shows
      const across = d.axis === "x";
      if (!S.calm) {
        if (across) bed.nx = Math.sign(dc) * 0.09; else bed.ny = Math.sign(dr) * 0.09;
      }
      if (bumpReady()) {                         // and a short, gentle shake of this bed alone
        bed.shakeT = time; bed.shakeX = across ? 1 : 0; bed.shakeY = across ? 0 : 1;
        jostle(bed, across ? Math.sign(dc) : 0, across ? 0 : Math.sign(dr), 1);
      }
      // an arrow that says no flashes, so she can see why
      for (const [ddr, ddc] of [[Math.abs(dr) > 0.55 ? Math.sign(dr) : 0, 0], [0, Math.abs(dc) > 0.55 ? Math.sign(dc) : 0]]) {
        if (ddr || ddc) for (const [r, c] of arrowsRefuse(bed, ddr, ddc)) arrowT[r * cols + c] = time;
      }
      sfx.bump();
    }
    break;
  }
}
