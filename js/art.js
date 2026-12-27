"use strict";
/* ==================================================================
   DROP THE BEAN - art: everything that gets drawn.
=================================================================== */

/* ---------- small shapes ---------- */
function addRR(x, y, w, h, r, target = ctx) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  target.moveTo(x + r, y);
  target.arcTo(x + w, y, x + w, y + h, r);
  target.arcTo(x + w, y + h, x, y + h, r);
  target.arcTo(x, y + h, x, y, r);
  target.arcTo(x, y, x + w, y, r);
  target.closePath();
}
function rr(x, y, w, h, r) { ctx.beginPath(); addRR(x, y, w, h, r); }
function oval(x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, Math.PI * 2); }

// Stage-owned contact only. A flat translucent oval needs no gradient
// or blur. Keep a faint footprint even at the top of the arc.
function contactShadow(x, y, rx, ry, height, weight = 1, ledge = false) {
  if (weight <= 0) return;
  const u = clamp01(height), scale = 1 - .32 * u;
  ctx.save();
  ctx.globalAlpha *= weight * (1 - .62 * u);
  ctx.fillStyle = ledge ? "rgba(47,38,89,0.20)" : "rgba(30,40,100,0.14)";
  oval(x, y, rx * scale, ry * scale);
  ctx.fill();
  ctx.restore();
}

const PAW_TOES = [-.42, -.15, .15, .42];
function paw(x, y, s) {
  oval(x, y + s * 0.25, s * 0.42, s * 0.34); ctx.fill();
  for (let i = 0; i < 4; i++) {
    oval(x + PAW_TOES[i] * s, y - (i === 0 || i === 3 ? .2 : .45) * s, s * .14, s * .18); ctx.fill();
  }
}

function drawStar(cx, cy, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = "#FFD23F";
  ctx.strokeStyle = filled ? "#9C5708" : "#58669B";
  ctx.lineWidth = Math.max(1.2, r * 0.12); ctx.lineJoin = "round";
  if (filled) ctx.fill();
  ctx.stroke();
}

function drawHeart(x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.6, y - s * 0.2, x - s * 0.25, y - s * 0.65, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.25, y - s * 0.65, x + s * 0.6, y - s * 0.2, x, y + s * 0.3);
  ctx.fill();
}

function drawCoin(x, y, r) {
  ctx.fillStyle = "#B8860B"; oval(x, y + r * 0.12, r, r); ctx.fill();
  ctx.fillStyle = "#FFD23F"; oval(x, y, r, r); ctx.fill();
  ctx.fillStyle = "#FFE98A"; oval(x, y, r * 0.74, r * 0.74); ctx.fill();
  ctx.fillStyle = "#D9920C"; paw(x, y - r * 0.04, r * 0.62);
}

// One simple shape per color, so color is never the only clue.
function drawShape(key, x, y, r, target = ctx) {
  const ctx = target;
  ctx.beginPath();
  if (key === "k" || key === "f") ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (key === "g") { // hollow hexagon, distinct from Bean's solid circle
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1); }
    ctx.closePath(); ctx.moveTo(x + .49 * r, y); ctx.arc(x, y, .49 * r, 0, -Math.PI * 2, true);
  }
  else if (key === "o") { ctx.moveTo(x, y - r * 1.1); ctx.lineTo(x + r * 1.05, y + r * 0.8); ctx.lineTo(x - r * 1.05, y + r * 0.8); ctx.closePath(); }
  else if (key === "b") ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (key === "w") { ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r * 0.9, y); ctx.lineTo(x, y + r * 1.15); ctx.lineTo(x - r * 0.9, y); ctx.closePath(); }
  else if (key === "p") { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r * 1.15; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
  else if (key === "a") {                                    // heart
    ctx.moveTo(x, y + r * 1.1);
    ctx.bezierCurveTo(x - r * 2.1, y - r * 0.3, x - r * 0.8, y - r * 1.7, x, y - r * 0.5);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.7, x + r * 2.1, y - r * 0.3, x, y + r * 1.1);
  } else if (key === "c") {                                  // crescent moon
    ctx.arc(x, y, r * 1.15, 0.6, Math.PI * 2 - 0.6); ctx.arc(x + r * 0.575, y, r * 0.75, -1.049, 1.049, true); ctx.closePath();
  } else if (key === "z") {                                  // four-point sparkle
    for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, q = i % 2 ? r * 0.42 : r * 1.3; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath();
  }
  else { ctx.rect(x - r * 0.35, y - r, r * 0.7, r * 2); ctx.rect(x - r, y - r * 0.35, r * 2, r * 0.7); }
  ctx.fill();
}

// One badge on every surface, including cached mats and the lower bunk.
function colorBadge(key, x, y, s, target = ctx) {
  const r = Math.max(6, s * .125);
  target.beginPath(); target.arc(x, y, r * 1.55, 0, 2 * Math.PI);
  target.fillStyle = "#FFF8EC"; target.fill();
  target.strokeStyle = INK; target.lineWidth = r * .16; target.stroke();
  target.fillStyle = INK; drawShape(key, x, y, r, target);
}

/* ---------- icons and buttons ---------- */
function drawIcon(icon, cx, cy, k, col) {
  if (typeof icon === "function") return icon(cx, cy, k, col);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3 * Math.max(0.8, k); ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (icon === "pause") { rr(cx - 8 * k, cy - 9 * k, 6 * k, 18 * k, 2 * k); ctx.fill(); rr(cx + 2 * k, cy - 9 * k, 6 * k, 18 * k, 2 * k); ctx.fill(); }
  else if (icon === "restart") {
    ctx.beginPath(); ctx.arc(cx, cy, 10 * k, -0.3 * Math.PI, 1.35 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 6 * k, cy - 13 * k); ctx.lineTo(cx + 9 * k, cy - 7 * k); ctx.lineTo(cx + 3 * k, cy - 5 * k); ctx.stroke();
  } else if (icon === "undo") {
    ctx.beginPath(); ctx.moveTo(cx - 9 * k, cy - 3 * k); ctx.lineTo(cx + 3 * k, cy - 3 * k);
    ctx.arc(cx + 3 * k, cy + 3 * k, 6 * k, -0.5 * Math.PI, 0.5 * Math.PI); ctx.lineTo(cx - 4 * k, cy + 9 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 4 * k, cy - 8 * k); ctx.lineTo(cx - 9 * k, cy - 3 * k); ctx.lineTo(cx - 4 * k, cy + 2 * k); ctx.stroke();
  } else if (icon === "back") {
    ctx.beginPath(); ctx.moveTo(cx + 4 * k, cy - 9 * k); ctx.lineTo(cx - 5 * k, cy); ctx.lineTo(cx + 4 * k, cy + 9 * k); ctx.stroke();
  } else if (icon === "fwd") {
    ctx.beginPath(); ctx.moveTo(cx - 4 * k, cy - 9 * k); ctx.lineTo(cx + 5 * k, cy); ctx.lineTo(cx - 4 * k, cy + 9 * k); ctx.stroke();
  } else if (icon === "bulb") {
    ctx.strokeStyle = "#965100"; ctx.lineWidth = 2 * k;
    rr(cx - 4.5 * k, cy + 5 * k, 9 * k, 6 * k, 2 * k); ctx.stroke();
    oval(cx, cy - 3 * k, 8.5 * k, 8.5 * k); ctx.fill(); ctx.stroke();
    rr(cx - 4.5 * k, cy + 5 * k, 9 * k, 6 * k, 2 * k); ctx.fill();
    ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.arc(cx, cy - 3 * k, 5 * k, 1.1 * Math.PI, 1.5 * Math.PI); ctx.stroke();
  } else if (icon === "clock") {
    ctx.lineWidth = 2.8 * k; oval(cx, cy + 1 * k, 9.5 * k, 9.5 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 4.5 * k); ctx.lineTo(cx, cy + 1 * k); ctx.lineTo(cx + 4 * k, cy + 3 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 9 * k, cy - 9 * k); ctx.lineTo(cx - 5 * k, cy - 12 * k); ctx.moveTo(cx + 9 * k, cy - 9 * k); ctx.lineTo(cx + 5 * k, cy - 12 * k); ctx.stroke();
  } else if (icon === "fish") {
    oval(cx - 2 * k, cy, 9 * k, 5.5 * k); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 5 * k, cy); ctx.lineTo(cx + 12 * k, cy - 6 * k); ctx.lineTo(cx + 12 * k, cy + 6 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; oval(cx - 6 * k, cy - 1.5 * k, 1.6 * k, 1.6 * k); ctx.fill();
  }
}

// A button is "pressed" while a finger rests on it, so it can dip down.
function pressedIn(x, y, w, h) {
  return !!press && !press.moved && press.x >= x && press.x <= x + w && press.y >= y && press.y <= y + h;
}

// Expand small drawings around their center without changing the artwork.
const MIN_TAP = 48;
function placeButton(box, x, y, w, h) {
  if (box.x !== x || box.y !== y || box.w !== w || box.h !== h) {
    box.x = x; box.y = y; box.w = w; box.h = h;
  }
  buttons.push(box);
}
function tapBox(x, y, w, h) {
  const width = Math.max(MIN_TAP, w), height = Math.max(MIN_TAP, h);
  return { x: x + (w - width) / 2, y: y + (h - height) / 2, w: width, h: height };
}
// A quick tap can finish between frames. Keep its feedback on the
// original surface and let the spring finish after the finger lifts.
let tapPulse = null;
function pressFeedback(x, y, w, h) {
  const p = tapPulse;
  if (!p || p.overlay !== overlay || p.moved || p.skip || time - p.at >= 0.12 ||
      p.x < x || p.x > x + w || p.y < y || p.y > y + h) return 0;
  const age = time - p.at;
  const k = age < 0.05 ? easeInOutSine(age / 0.05) : 1 - easeOutBackK((age - 0.05) / 0.07);
  if (S.calm) { ctx.globalAlpha *= 1 - 0.18 * k; return 0; }
  scaleAt(x + w / 2, y + h / 2, 1 - 0.06 * k);
  return k * 2;
}
const EMPTY_OPTIONS = {};
const iconLabels = { back: "Back", fwd: "Next page", pause: "Pause", undo: "Undo", restart: "Restart" };
function roundButton(x, y, size, icon, onTap, o) {
  o = o || EMPTY_OPTIONS;
  ctx.save();
  const down = o.dim ? 0 : pressFeedback(x, y, size, size);
  const cx = x + size / 2, cy = y + size / 2 + (S.calm ? 0 : down);
  if (o.dim) ctx.globalAlpha *= 0.45;
  ctx.fillStyle = "#8FB4E3"; oval(cx, cy + 4 - down, size / 2, size / 2); ctx.fill();
  ctx.fillStyle = "#FFFFFF"; oval(cx, cy, size / 2, size / 2); ctx.fill();
  drawIcon(icon, cx, cy, size / 44, o.color || INK);
  if (o.badge !== undefined) {
    const text = String(o.badge), by = y + 6 + (S.calm ? 0 : down);
    ctx.font = `800 14px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = Math.max(22, Math.ceil(ctx.measureText(text).width) + 8), bx = x + size + 5 - w / 2;
    ctx.fillStyle = text === "+" ? "#257047" : INK; rr(bx - w / 2, by - 11, w, 22, 11); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, bx, by + 1);
  }
  ctx.restore();
  if (!o.dim) buttons.push({ ...tapBox(x - 4, y - 4, size + 8, size + 12), onTap, label: o.label || iconLabels[icon], state: o.state });
}

// One button system: "primary" is orange and filled (the main thing to do), the rest are cream
// with a warm outline, and o.quiet is plain text. o.fill can still tint a second button.
const smallPrimary = "#B34A05";
function downloadMark(x, y, color) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  line([[x, y - 7], [x, y + 2]], color, 2);
  line([[x - 4, y - 1], [x, y + 3], [x + 4, y - 1]], color, 2);
  line([[x - 5, y + 6], [x + 5, y + 6]], color, 2);
  ctx.restore();
}
function pillButton(x, y, w, h, text, onTap, primary, o) {
  o = o || EMPTY_OPTIONS;
  ctx.save();
  // Keep clipped slivers out of both the drawing and the focus order.
  const area = typeof cardScroll !== "undefined" && cardScroll;
  if (area?.snap && !area.footer && !press?.scroll) {
    const top = y + Math.min(0, (h + 5 - MIN_TAP) / 2), end = top + Math.max(MIN_TAP, h + 5);
    if (top - area.offset < area.top - .01 || end - area.offset > area.end + .01) ctx.globalAlpha = 0;
  }
  const held = primary && !o.dim && !press?.skip && press?.overlay === overlay && pressedIn(x, y, w, h);
  const pulse = o.dim ? 0 : pressFeedback(x, y, w, h);
  const down = held && !S.calm ? 4 : pulse;
  if (o.dim) ctx.globalAlpha *= 0.5;     // a button fades in with its card
  const size = Math.round(h * (o.text || 0.38)), small = size < 19;
  if (!o.quiet) {
    rr(x, y + 5, w, h, h / 2); ctx.fillStyle = primary ? (small ? "#903704" : "#B94D08") : "#E2C9A2"; ctx.fill();
    rr(x, y + down, w, h, h / 2); ctx.fillStyle = primary ? (small ? smallPrimary : "#E5660A") : (o.fill || "#FFF8EC"); ctx.fill();
    if (primary) primaryLight(x, y + down, w, h, held || pulse > 1);
    else { rr(x + 1, y + 1 + down, w - 2, h - 2, h / 2 - 1); ctx.strokeStyle = "#E9D3B0"; ctx.lineWidth = 2; ctx.stroke(); }
  }
  const inset = o.download || o.next ? 18 : o.inset || 0;
  if (o.next) drawIcon("fwd", x + w - 17, y + h / 2 + down, .57, secondaryInk);
  if (o.download) downloadMark(x + w - 16, y + h / 2 + down, primary ? "#FFFFFF" : INK);
  const room = w - (o.quiet ? 8 : 16) - inset;
  const lines = h >= 40 && (o.wrap || S.textSize) ? wrapLines(text, room, Math.min(16, size), 800) : null;
  const cx = x + (w - inset) / 2, cy = y + h / 2 + 1 + down, ink = primary ? "#FFFFFF" : o.quiet ? SOFT : INK;
  if (!lines || lines.length < 2) label(text, cx, cy, size, ink, 800, "center", room);
  else {
    const rows = lines.length > 2 ? twoLines(text, room) : lines;
    for (let i = 0; i < rows.length; i++) label(rows[i], cx, cy + (i - (rows.length - 1) / 2) * 19,
      rows.length === 2 ? 14 : size, ink, 800, "center", room);
  }
  ctx.restore();
  if (!o.dim) {
    const box = o.box || {};
    box.onTap = onTap; box.id = o.id; box.label = o.label || text; box.state = o.state;
    const bw = Math.max(MIN_TAP, w), bh = Math.max(MIN_TAP, h + 5);
    placeButton(box, x + (w - bw) / 2, y + (h + 5 - bh) / 2, bw, bh);
  }
}

function pill(x, y, w, h, fill) {
  rr(x, y + 3, w, h, h / 2); ctx.fillStyle = "#8FB4E3"; ctx.fill();
  rr(x, y, w, h, h / 2); ctx.fillStyle = fill || "#FFFFFF"; ctx.fill();
}

function card(x, y, w, h) {
  rr(x, y + 8, w, h, 28); ctx.fillStyle = "rgba(10,16,60,0.25)"; ctx.fill();
  rr(x, y, w, h, 28); ctx.fillStyle = "#FFFFFF"; ctx.fill();
}

// Bounded by the visible label set. Reuse the selected font, never
// TextMetrics or pixels. A changed width or string requires a fresh fit.
const labelFonts = new Map();
const secondaryInk = "#323B69";
// Reading copy grows by two or four pixels. A bounded, single-line label
// can step down to its original minimum, without distorting the letters.
const readingSize = size => Math.max(14, size) + (S.textSize || 0) * 2;
function label(text, x, y, size, color, weight, align, maxW) {
  ctx.save();
  size = readingSize(size);
  ctx.fillStyle = color === SOFT ? secondaryInk : color || INK;
  weight = weight || 800;
  const fit = labelFonts.get(text);
  if (fit && fit.width === maxW && fit.size === size && fit.weight === weight) ctx.font = fit.font;
  else {
    const initial = size;
    let font = ctx.font = weight + " " + size + "px " + FONT;
    while (maxW && size > 14 && ctx.measureText(text).width > maxW) {
      size = Math.max(14, size - 1);
      font = ctx.font = weight + " " + size + "px " + FONT;
    }
    if (labelFonts.size >= 128) labelFonts.clear();
    labelFonts.set(text, { width: maxW, size: initial, weight, font });
  }
  ctx.textAlign = align || "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function logo(text, x, y, size) {
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1F57B0"; ctx.lineWidth = size * 0.3; ctx.strokeText(text, x, y + size * 0.09);
  ctx.strokeStyle = INK; ctx.lineWidth = size * 0.2; ctx.strokeText(text, x, y);
  ctx.fillStyle = "#FFFFFF"; ctx.fillText(text, x, y);
}

/* ---------- chapter looks ---------- */
// Which chapter's look to show: the level being played, or the page open on the home screen.
function look() {
  let n = screen === "game" && L ? pageOf(levelIndex) : page;
  if (!(n >= 0)) n = pageOf(nextUnsolved());
  return lookFor(n);
}

// One of the little shapes that drift across the background, drawn around 0,0.
function drawMotif(kind, s) {
  ctx.beginPath();
  if (kind === "star") {
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * 0.48 : s; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  } else if (kind === "bunk") {
    for (const y of [-.72, .16]) { rr(-s, s * y, 2 * s, .56 * s, s * .25); ctx.fill(); }
    for (const x of [-.8, .6]) ctx.fillRect(s * x, -.9 * s, s * .2, 1.8 * s);
  } else if (kind === "moon") {
    ctx.arc(0, 0, s, 0.6, Math.PI * 2 - 0.6); ctx.arc(s * 0.5, 0, s * 0.652, -1.049, 1.049, true); ctx.closePath(); ctx.fill();
  } else if (kind === "leaf") {
    ctx.moveTo(0, -s * 1.1); ctx.quadraticCurveTo(s * 0.95, 0, 0, s * 1.1); ctx.quadraticCurveTo(-s * 0.95, 0, 0, -s * 1.1); ctx.fill();
  } else if (kind === "heart") drawHeart(0, s * 0.15, s * 1.7);
  else if (kind === "paw") paw(0, 0, s * 1.1);
  else if (kind === "fish") {
    ctx.ellipse(-s * 0.2, 0, s * 0.9, s * 0.5, 0, 0, Math.PI * 2);
    ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 1.25, -s * 0.55); ctx.lineTo(s * 1.25, s * 0.55); ctx.closePath(); ctx.fill();
  } else if (kind === "cloud") {
    for (const [x, y, rx, ry] of [[-0.65, 0.15, 0.6, 0.45], [0, -0.15, 0.75, 0.6], [0.7, 0.15, 0.55, 0.42]]) {
      ctx.moveTo((x + rx) * s, y * s); ctx.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (kind === "bubble") {
    ctx.lineWidth = Math.max(1, s * 0.2); ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2); ctx.stroke();
    oval(-s * 0.3, -s * 0.3, s * 0.16, s * 0.16); ctx.fill();
  } else if (kind === "zzz") {
    ctx.font = `900 ${Math.round(s * 1.9)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("z", 0, 0);
  } else if (kind === "diamond") {
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); ctx.fill();
  } else if (kind === "patch") { addRR(-s * 0.8, -s * 0.8, s * 1.6, s * 1.6, s * 0.35); ctx.fill(); }
  else if (kind === "confetti") { addRR(-s * 0.32, -s * 0.75, s * 0.64, s * 1.5, s * 0.2); ctx.fill(); }
  else if (kind === "key") {
    ctx.lineWidth = Math.max(1, s * 0.26);
    ctx.arc(-s * 0.6, 0, s * 0.42, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.18, 0); ctx.lineTo(s * 1.0, 0);
    ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.55, s * 0.4);
    ctx.moveTo(s * 0.92, 0); ctx.lineTo(s * 0.92, s * 0.4); ctx.stroke();
  } else if (kind === "yarn") {
    ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.62); ctx.quadraticCurveTo(s * 1.0, s * 1.1, s * 1.5, s * 0.6); ctx.stroke();
  } else { oval(0, 0, s * 1.15, s * 0.72); ctx.fill(); }               // "bean"
}

const MOTIF_SPINS = { star: 1, leaf: 1, diamond: 1, patch: 1, confetti: 1, bean: 1 };
const MOTIF_RISES = { bubble: 1, zzz: 1, heart: 1 };
function drawBackground() {
  const TH = look();
  const g = roomShade(0, H, TH.bg[0], TH.bg[1]);
  const puzzle = screen === "game" && L && !beforeTurn;
  ctx.fillStyle = g;
  if (puzzle) {
    // Skip sky completely hidden by the opaque part of the tray.
    const y = gy + 4, h = rows * cell - 8, x = gx + 4;
    ctx.fillRect(0, 0, W, y + 1); ctx.fillRect(0, y + h - 1, W, H - y - h + 1);
    ctx.fillRect(0, y, x, h); ctx.fillRect(x + cols * cell - 8, y, W, h);
    boardSky();
  } else ctx.fillRect(0, 0, W, H);
  // The walls and floor cover the middle of the stage. Leave room for its rounded corners.
  const stage = screen === "home" && !menuScroll && !fade && !shortWide() ? homeStage() : null;
  const kind = TH.motif, span = H + 80, dir = MOTIF_RISES[kind] ? -1.5 : 1;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let i = 0; i < 10; i++) {
    const x = ((i * 137 + 20) % 100) / 100 * W + (S.calm ? 0 : Math.sin(time * 0.2 + i * 2.1) * 5);
    const y = ((((i * 71 + 30) % 100) / 100 * H + (S.calm ? 0 : time) * (1.5 + (i % 3) * 0.5) * dir) % span + span) % span - 40;
    if (stage && x > 72 && x < W - 72 && y > stage.stageTop + 56 && y < stage.stageTop + stage.stageH - 56) continue;
    if (puzzle && x > gx + 28 && x < gx + cols * cell - 28 && y > gy + 28 && y < gy + rows * cell - 28) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(MOTIF_SPINS[kind] ? 0.6 + i + (S.calm || kind === "bean" ? 0 : time * 0.05 * (i % 2 ? 1 : -1)) : Math.sin(i * 1.7) * 0.35);
    ctx.fillStyle = ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
    drawMotif(kind, 13 + (i % 3) * 5);
    ctx.restore();
  }
}

/* ---------- garment attachment table ----------
   bone       x,y in parent units      follow (rotation)    layer / occlusion
   skull      head radii               skull                over face, outside eyes
   jaw        neck radii               skull or chest mix   back under chin, trim outside paw ink
   spine      cat units                spine + breath       under near arms, above far legs
   shoulder   limb units               arm                  clipped to arm, under mitten
   Rows are shared. The fitted root owns occlusion. Swing belongs to the live cat.
   A new item can share an existing row or supply its own mount and local painter. */
const CAT_HAT = { bone: "skull", x: 0, y: 0, follow: 1, layer: "hat", mask: "aboveEyes" };
const CAT_BIB = { bone: "jaw", x: 0, y: .99, follow: 1, layer: "trim", mask: "paws" };
const CAT_ATTACH = {
  frog: CAT_HAT, bee: CAT_HAT, berry: CAT_HAT, mask: CAT_HAT, egg: CAT_HAT,
  cape: CAT_BIB, daisy: CAT_BIB, bib: CAT_BIB, pearl: CAT_BIB,
  santa: CAT_HAT, party: CAT_HAT, beanie: CAT_HAT, cap: CAT_HAT, crown: CAT_HAT,
  flower: CAT_HAT, wizard: CAT_HAT, tophat: CAT_HAT, bow: CAT_HAT,
  collar: { bone: "jaw", x: 0, y: 1.13, follow: .42, layer: "band+trim", mask: "paws" },
  bowtie: { bone: "jaw", x: 0, y: 1.045, follow: 1, layer: "trim", mask: "paws" },
  scarf: { bone: "jaw", x: .35, y: .91, follow: 1, layer: "band+trim", mask: "paws" },
  sweater: { bone: "spine", x: 0, y: 23, follow: 1, layer: "torso", mask: "nearArms" },
  cuff: { bone: "shoulder", x: 0, y: 0, follow: 1, layer: "sleeve", mask: "arm" },
};

// Hat and trim paths use head radii, the sweater uses cat units. Both
// share these two sets of dyes regardless of coat, size or swing.
const catDyes = [];
// Default brush keeps existing calls on the game canvas. A second surface
// supplies its own primitives and gradient cache without swapping globals.
const catGameBrush = { ctx, catDyes, oval, rr, paw, twinkle,
  rim(extra = 1.35) { ctx.save(); ctx.strokeStyle = "#FFF1DD"; ctx.lineWidth += extra; ctx.stroke(); ctx.restore(); },
  fs: (...args) => fs(...args), starPath: (...args) => starPath(...args), heartPath: (...args) => heartPath(...args) };
function catCloth(d, brush = catGameBrush) {
  const { ctx, catDyes } = brush;
  const i = d < 0 ? 1 : 0;
  if (catDyes[i]) return catDyes[i];
  const dye = (colour, x = 0, y = -1.12, w = .7, h = .42) =>
    catStops(ctx.createLinearGradient(x - w*d,y - h,x + w*d,y + h),
      0,mix(colour,"#FFF1DB",.27), .48,colour, .91,mix(colour,"#502863",.22), 1,mix(colour,"#502863",.14));
  return catDyes[i] = {
    santa: dye("#ED3544"), fleece: dye("#FFFCF1",0,-.84,.8,.24), puff: dye("#FFFCF1",0,0,.2,.25),
    beanie: dye("#F76258"), cap: dye("#7693FF"), crown: dye("#FFD447"),
    flower: dye("#FF97B7",.69,-.86,.32,.28), party: dye("#FF74A4",0,-1.15,.37,.25),
    frog: dye("#7BDDA0"), mask: dye("#C3AAFF"), berry: dye("#FF5266",0,0,.62,.34),
    cape: dye("#8264EB",0,0,.65,.22), bib: dye("#20C4B0",0,0,.5,.3),
    wizard: dye("#6958CE"), tophat: dye("#414266"),
    bow: dye("#FF749B",0,0,.48,.26), bowtie: dye("#557DF3",0,0,.48,.26),
    collar: dye("#F45855",0,.87,.74,.19), bell: dye("#FFD44B",0,1.13,.14,.14),
    scarf: dye("#FFC844",0,.87,.74,.19), fringe: dye("#FFC844",0,.3,.12,.27),
    sweater: dye("#E32B41",0,-2,21,10), wool: dye("#FFF7E5",0,-6,21,6),
    sleeve: dye("#E32B41",0,0,6,7),
  };
}

// One gathered ribbon for both bows. Dimensions are relative to the head.
function catBow(x, y, r, pink, swing, cloth, brush = catGameBrush) {
  const { ctx, rr } = brush;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(pink ? -0.22 : 0); ctx.scale(r, r);
  ctx.lineWidth = 0.09; ctx.strokeStyle = pink ? "#B72A55" : "#253C95";
  ctx.fillStyle = pink ? cloth.bow : cloth.bowtie;
  for (let d = -1; d <= 1; d += 2) {
    ctx.save();
    ctx.rotate(swing * (d > 0 ? 1 : -.75));
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(d * 0.47, -0.41, d * 0.62, -0.34, d * 0.56, 0);
    ctx.bezierCurveTo(d * 0.62, 0.34, d * 0.47, 0.41, 0, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d * 0.09, 0);
    ctx.quadraticCurveTo(d * 0.19, -0.04, d * 0.3, -0.06); ctx.lineWidth = 0.055; ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = pink ? "#FFA7BE" : "#99B7FF";
  rr(-0.13, -0.15, 0.26, 0.3, 0.11); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawHat(id, hx, hy, hr, trail = 0, swing = 0, d = 1, brush = catGameBrush) {
  const { ctx, oval, rr, fs, twinkle } = brush;
  const cloth = catCloth(d, brush);
  ctx.save();
  ctx.translate(hx, hy); ctx.scale(hr, hr);
  ctx.lineWidth = 0.1; ctx.lineJoin = "round"; ctx.lineCap = "round";
  const pin = id === "bow" || id === "flower";
  if (pin || id === "party" || id === "crown" || id === "cap" || id === "beanie" || id === "tophat" || id === "wizard") {
    const wide = id === "cap" || id === "beanie";
    const span = id === "party" ? 0.43 : id === "crown" ? 0.53 : 0.86;
    ctx.fillStyle = "rgba(51,25,65,0.19)";
    if (pin) oval(id === "bow" ? -0.65 : 0.68, -0.76, 0.41, 0.23);
    else oval(0, wide ? -0.60 : -0.73, span, 0.15);
    ctx.fill();
  }
  if (id === "bow") {
    catBow(-0.69, -0.87, 1, true, swing, cloth, brush);
  } else if (id === "frog") {
    oval(0, -.66, .81, .16); fs("rgba(51,25,65,.19)");
    ctx.beginPath(); ctx.moveTo(-.91, -.56);
    ctx.bezierCurveTo(-.99, -1.59, .99, -1.59, .91, -.56);
    ctx.quadraticCurveTo(.87, -.41, .67, -.52);
    ctx.quadraticCurveTo(0, -.73, -.67, -.52);
    ctx.quadraticCurveTo(-.87, -.41, -.91, -.56); fs(cloth.frog, "#276855", .08);
    for (let side = -1; side <= 1; side += 2) {
      const x = side * .48;
      oval(x, -1.24, .29, .29); fs("#8AE2A6", "#276855", .075);
      oval(x, -1.24, .19, .19); fs("#FFFBE6");
      oval(x, -1.22, .105, .125); fs("#304254");
      oval(x - .035, -1.27, .035, .035); fs("#FFFFFF");
      oval(x, -.87, .125, .055); fs("#FF99A3");
    }
    ctx.beginPath(); ctx.moveTo(-.16, -.94); ctx.quadraticCurveTo(0, -.78, .16, -.94);
    fs(null, "#276855", .06);
  } else if (id === "bee") {
    ctx.beginPath(); ctx.moveTo(-.78, -.62); ctx.quadraticCurveTo(0, -1.23, .78, -.62);
    fs(null, "#563543", .22); fs(null, cloth.crown, .10);
    for (let side = -1; side <= 1; side += 2) {
      const x = .52 * side - .52 * Math.sin(swing);
      ctx.beginPath(); ctx.moveTo(.28 * side, -.9); ctx.quadraticCurveTo(.23 * side, -1.28, x, -1.42);
      fs(null, "#563543", .09);
      oval(x, -1.45, .195, .195); fs(cloth.crown, "#563543", .08);
      oval(x - .055, -1.52, .065, .046, -.5); fs("#FFFADD");
    }
  } else if (id === "berry") {
    oval(0, -.7, .64, .13); fs("#A22D4C", "#812643", .075);
    ctx.translate(.04, -1.05); ctx.rotate(-.14);
    oval(0, 0, .84, .42); fs(cloth.berry, "#972440", .084);
    for (let i = -2; i <= 2; i++) {
      oval(i * .26, i % 2 ? .14 : -.07, .041, .075, -.14 * i); fs("#FFEEAB");
    }
    ctx.rotate(swing);
    for (let i = -1; i <= 1; i++) {
      oval(.16 * i, i ? -.42 : -.49, .085, .19, i * 1.17); fs("#71CC79", "#276855", .05);
    }
  } else if (id === "mask") {
    rr(-.92, -1, 1.84, .21, .09); fs("#FFABCA", "#673B81", .07);
    ctx.beginPath(); ctx.moveTo(0, -1.22);
    ctx.bezierCurveTo(-1.1, -1.49, -.93, -.35, -.32, -.6);
    ctx.quadraticCurveTo(0, -.82, .32, -.6);
    ctx.bezierCurveTo(.93, -.35, 1.1, -1.49, 0, -1.22); fs(cloth.mask, "#56377B", .08);
    for (let side = -1; side <= 1; side += 2) {
      const x = side * .4;
      ctx.beginPath(); ctx.moveTo(x - .18, -.96); ctx.quadraticCurveTo(x, -.77, x + .18, -.96);
      ctx.moveTo(x + .10 * side, -.89); ctx.lineTo(x + .15 * side, -.82); fs(null, "#49346E", .06);
    }
    ctx.fillStyle = "#FFF2A6"; twinkle(0, -1.05, .105);
  } else if (id === "egg") {
    ctx.beginPath(); ctx.moveTo(-.47, -.7);
    ctx.bezierCurveTo(-1.08, -.72, -.72, -1.16, -.46, -1.15);
    ctx.bezierCurveTo(-.14, -1.57, .24, -1.12, .45, -1.13);
    ctx.bezierCurveTo(.96, -1.11, .82, -.61, .37, -.72);
    ctx.quadraticCurveTo(.04, -.57, -.47, -.7); fs(cloth.fleece, "#A36342", .075);
    oval(-.04, -1.06, .31, .27); fs("#FFBF38", "#E28A29", .06);
    oval(-.14, -1.16, .095, .05, -.5); fs("#FFF5C9");
  } else if (id === "santa") {
    // Lift the fold over the ear before laying it down on the other side.
    // Both halves converge on the same upright crown. The brim never mirrors.
    const side = 1 - 2 * trail, reach = Math.abs(side);
    const drop = reach ** 3, dx = .60 * Math.sin(swing) * reach;
    const px = 1.33 * side + dx, py = -1.66 + 1.30 * drop;
    const sign = side < 0 ? -1 : 1;
    ctx.save(); ctx.scale(sign, 1);
    ctx.fillStyle = catCloth(d * sign, brush).santa; ctx.strokeStyle = "#842039"; ctx.lineWidth = 0.085;
    ctx.beginPath(); ctx.moveTo(lerp(-.74, -.72, reach), lerp(-.85, -.89, reach));
    // Match the reverse quadratic exactly at the vertical midpoint.
    ctx.bezierCurveTo(lerp(-.74 + .26 * 2/3, -.55, reach), lerp(-.85 - .83 * 2/3, -1.55, reach),
      lerp(-.32, .02, reach), lerp(-1.68, -1.85, reach), .66 * reach, lerp(-1.68, -1.59, reach));
    ctx.bezierCurveTo(1.17 * reach, lerp(-1.68, -1.41, drop), 1.42 * reach + dx * sign,
      lerp(-1.68, -.85, drop), 1.34 * reach + dx * sign, lerp(-1.68, -.37, drop));
    ctx.quadraticCurveTo(lerp(.48, 1.02, reach), lerp(-1.68, -.93, drop), lerp(.74, .71, reach), lerp(-.85, -.97, reach));
    ctx.lineTo(lerp(.74, .77, reach), lerp(-.85, -.74, reach)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha *= drop;
    ctx.fillStyle = "#B71E38";
    ctx.beginPath(); ctx.moveTo(.71, -.95);
    ctx.quadraticCurveTo(.66, -1.23, .38, -1.39);
    ctx.quadraticCurveTo(.92 + .10 * reach, -1.13, 1.26 * reach + dx * sign, py - .21 * drop); ctx.fill();
    ctx.restore(); ctx.lineWidth = .085;

    // Scalloped fleece, with a matching puff at the end.
    ctx.fillStyle = cloth.fleece; ctx.strokeStyle = "#743444";
    ctx.beginPath(); ctx.moveTo(-0.78, -0.97);
    ctx.quadraticCurveTo(-0.64, -1.18, -0.41, -1.1);
    ctx.quadraticCurveTo(-0.22, -1.21, -0.04, -1.12);
    ctx.quadraticCurveTo(0.22, -1.18, 0.39, -1.04);
    ctx.quadraticCurveTo(0.6, -1.07, 0.73, -0.89);
    ctx.bezierCurveTo(1, -0.83, 0.89, -0.42, 0.61, -0.56);
    ctx.quadraticCurveTo(0.42, -0.51, 0.29, -0.65);
    ctx.quadraticCurveTo(0.07, -0.59, -0.08, -0.71);
    ctx.quadraticCurveTo(-0.26, -0.63, -0.46, -0.72);
    ctx.quadraticCurveTo(-0.64, -0.62, -0.76, -0.7);
    ctx.bezierCurveTo(-0.99, -0.65, -1.01, -0.94, -0.78, -0.97);
    ctx.fill(); ctx.stroke();
    ctx.translate(px, py); ctx.rotate(-swing); ctx.fillStyle = cloth.puff;
    ctx.beginPath(); ctx.moveTo(0, -0.25);
    for (let i = 1; i <= 8; i++) {
      const a = i * Math.PI / 4, b = a - Math.PI / 8;
      ctx.quadraticCurveTo(0.35 * Math.sin(b), -0.35 * Math.cos(b), 0.25 * Math.sin(a), -0.25 * Math.cos(a));
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === "cap" || id === "beanie") {
    const knit = id === "beanie";
    ctx.fillStyle = cloth[id]; ctx.strokeStyle = knit ? "#A8313D" : "#3347AC";
    ctx.beginPath(); ctx.moveTo(-0.8, -0.69);
    if (knit) {
      ctx.bezierCurveTo(-0.78, -1.57, 0.78, -1.57, 0.8, -0.69);
    } else {
      ctx.bezierCurveTo(-0.44, -1.53, 0.54, -1.72, 1.06, -0.96);
      ctx.quadraticCurveTo(0.74, -1.02, 0.76, -0.7);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = knit ? "#FFF2D9" : "#FFFFFF";
    oval(knit ? -.32 * Math.sin(swing) : 1.05, knit ? -1.43 : -0.86, 0.2, 0.2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.79, -0.86);
    ctx.quadraticCurveTo(0, -0.99, 0.79, -0.86);
    ctx.bezierCurveTo(0.96, -0.83, 0.95, -0.52, 0.76, -0.55);
    ctx.quadraticCurveTo(0, -0.65, -0.76, -0.55);
    ctx.bezierCurveTo(-0.95, -0.52, -0.96, -0.83, -0.79, -0.86); ctx.fill(); ctx.stroke();
    if (knit) {
      ctx.lineWidth = 0.05; ctx.strokeStyle = "#E6AC8E"; ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.31, y = -0.76 + x * x * 0.08;
        ctx.moveTo(x, y - 0.08); ctx.lineTo(x, y + 0.08);
      }
      ctx.stroke();
    }
  } else if (id === "flower") {
    ctx.fillStyle = cloth.flower; ctx.strokeStyle = "#BE426C"; ctx.lineWidth = 0.075;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 - Math.PI / 2;
      oval(0.69 + Math.cos(a) * 0.24, -0.86 + Math.sin(a) * 0.24, 0.2, 0.18, a);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#FFD966"; oval(0.69, -0.86, 0.17, 0.17); ctx.fill(); ctx.stroke();
  } else if (id === "party") {
    ctx.fillStyle = cloth.party; ctx.strokeStyle = "#B02567";
    ctx.beginPath(); ctx.moveTo(-0.46, -0.77);
    ctx.lineTo(0.04, -1.76); ctx.lineTo(0.5, -0.77);
    ctx.quadraticCurveTo(0, -0.63, -0.46, -0.77); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#FFE96C"; ctx.lineWidth = 0.11;
    ctx.beginPath(); ctx.moveTo(-0.18, -1.13); ctx.lineTo(0.26, -1.04);
    ctx.moveTo(-0.04, -1.42); ctx.lineTo(0.13, -1.39); ctx.stroke();
    ctx.fillStyle = "#FFE35A"; ctx.strokeStyle = "#B57B17"; ctx.lineWidth = 0.08;
    oval(0.04 - .23 * Math.sin(swing), -1.77, 0.15, 0.15); ctx.fill(); ctx.stroke();
  } else if (id === "crown") {
    ctx.fillStyle = cloth.crown; ctx.strokeStyle = "#B87B13";
    ctx.beginPath(); ctx.moveTo(-0.55, -0.75);
    ctx.lineTo(-0.63, -1.32); ctx.lineTo(-0.28, -1.08); ctx.lineTo(0, -1.47);
    ctx.lineTo(0.28, -1.08); ctx.lineTo(0.63, -1.32); ctx.lineTo(0.55, -0.75);
    ctx.quadraticCurveTo(0, -0.63, -0.55, -0.75); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FF5C8A"; oval(0, -0.98, 0.11, 0.12); ctx.fill();
    ctx.fillStyle = "#5AA9FF"; oval(-0.36, -0.92, 0.08, 0.08); ctx.fill(); oval(0.36, -0.92, 0.08, 0.08); ctx.fill();
  } else if (id === "tophat" || id === "wizard") {
    const magic = id === "wizard";
    ctx.fillStyle = cloth[id]; ctx.strokeStyle = magic ? "#302572" : "#1A1937";
    if (magic) {
      ctx.beginPath(); ctx.moveTo(-0.64, -0.79);
      // Flex the point above its stitched brim.
      const tip = .85 * Math.sin(swing);
      ctx.bezierCurveTo(-0.13, -1.34, -0.1 + tip, -2.27, 0.6 + tip, -1.71);
      ctx.quadraticCurveTo(0.12 + tip, -1.76, 0.64, -0.79); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#FFE477"; twinkle(-0.11, -1.19, 0.16); twinkle(0.16 + tip * .7, -1.49, 0.095);
    } else {
      rr(-0.56, -1.71, 1.12, 0.92, 0.13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#F76165"; ctx.fillRect(-0.51, -1.19, 1.02, 0.24);
    }
    ctx.fillStyle = cloth[id];
    oval(0, -0.84, 0.95, 0.18); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// The strap sits behind the chin. The knot or bell hangs in front.
function drawNeck(id, hx, hy, hr, front, stride = 0, dir = 1, swing = 0, nap = 0, stretch = 0, d = 1, roll = 0, brush = catGameBrush) {
  const { ctx, oval, rr, fs, twinkle, paw, starPath, heartPath } = brush;
  const cloth = catCloth(d, brush);
  if (id === "sweater") return; // Worn on the body, below the paws and chin.
  ctx.save();
  ctx.translate(hx, hy); ctx.scale(hr, hr);
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = 0.085;
  const scarf = id === "scarf", mount = CAT_ATTACH[id];
  if (!front && (id === "collar" || scarf)) {
    ctx.beginPath(); ctx.ellipse(0, 0.53, 0.81, 0.49, 0.03 * Math.PI, 0.04 * Math.PI, 0.96 * Math.PI);
    ctx.strokeStyle = scarf ? "#AA630D" : "#A32C40"; ctx.lineWidth = scarf ? 0.43 : 0.33; ctx.stroke();
    ctx.strokeStyle = cloth[id]; ctx.lineWidth -= 0.16; ctx.stroke();
  } else if (front && id === "collar") {
    ctx.translate(mount.x - dir * (.12 * stride + .32 * stretch), mount.y - .17 - .09 * stride - .07 * stretch);
    ctx.rotate(-swing);
    const size = 1 - .16 * Math.max(stride, stretch);
    ctx.scale(size, size); ctx.translate(0, -.96);
    ctx.fillStyle = cloth.bell; ctx.strokeStyle = "#9B5B15";
    oval(0, 1.13, 0.18, 0.18); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.14, 1.11); ctx.lineTo(0.14, 1.11);
    ctx.moveTo(0, 1.22); ctx.lineTo(0, 1.3); ctx.stroke();
    ctx.fillStyle = "#9B5B15"; oval(0, 1.2, 0.045, 0.045); ctx.fill();
    ctx.fillStyle = "#FFF6BF"; oval(-0.065, 1.04, 0.05, 0.027, -0.5); ctx.fill();
  } else if (front && id === "bowtie") {
    catBow(mount.x + .90 * nap - .45 * dir * stretch, mount.y - .24 * nap - .18 * stretch, .93 - .34 * nap - .20 * stretch, false, swing, cloth, brush);
  } else if (front && mount === CAT_BIB) {
    // Follow the exposed shoulder as she folds up, inside the mitten mask.
    ctx.translate(mount.x + .90 * nap - dir * (.66 * stretch + .11 * stride + .55 * roll),
      mount.y - .24 * nap - .11 * stretch - .08 * roll);
    const size = 1 - .4 * nap - .33 * stretch - .10 * stride - .34 * roll;
    ctx.scale(size, size);
    if (id === "cape") {
      for (let side = -1; side <= 1; side += 2) {
        ctx.save(); ctx.scale(side, 1); ctx.rotate(-side * swing * .45);
        ctx.beginPath(); ctx.moveTo(0, -.05);
        ctx.quadraticCurveTo(.41, -.1, .62, -.24);
        ctx.quadraticCurveTo(.84, -.01, .88, .44);
        ctx.quadraticCurveTo(.31, .46, 0, .04); fs(cloth.cape, "#45358F", .066);
        ctx.beginPath(); ctx.moveTo(.26, .16); ctx.quadraticCurveTo(.5, .34, .78, .35);
        fs(null, "#FFDA84", .048);
        ctx.fillStyle = "#FFF1A4"; twinkle(.55, .083, .107); ctx.restore();
      }
      ctx.rotate(-swing);
      starPath(0, .02, .26, .56); fs("#FFE268", "#A45B38", .057);
    } else if (id === "bib") {
      ctx.rotate(-swing * .48);
      ctx.beginPath(); ctx.moveTo(-.63, -.17);
      ctx.quadraticCurveTo(0, -.05, .63, -.17);
      ctx.lineTo(.14, .36); ctx.quadraticCurveTo(0, .49, -.14, .36);
      ctx.closePath(); fs(cloth.bib, "#176373", .065);
      ctx.fillStyle = "#FFF9E9"; paw(0, .11, .22);
    } else {
      const flowers = id === "daisy";
      for (let i = -2; i <= 2; i++) {
        const x = i * .296, y = .037 - i * i * .043;
        if (flowers) {
          ctx.beginPath();
          for (let j = 0; j < 5; j++) {
            const a = j * Math.PI * .4;
            const px = x + .098 * Math.sin(a), py = y - .098 * Math.cos(a);
            ctx.moveTo(px + .077, py); ctx.arc(px, py, .077, 0, 2 * Math.PI);
          }
          fs(null, "#995347", .082); fs("#FFFAE7");
          oval(x, y, .075, .075); fs("#FFB52E");
        } else {
          oval(x, y, .142, .142); fs("#F8E2F7", "#894C87", .046);
          oval(x - .035, y - .047, .063, .047, -.45); fs("#FFFFFF");
        }
      }
      if (!flowers) {
        ctx.rotate(-swing);
        heartPath(0, .17, .55); fs("#FF759F", "#923362", .052);
        oval(-.072, .064, .045, .026, -.45); fs("#FFE0EB");
      }
    }
  } else if (front && scarf) {
    // The loose end sweeps back along the flank, above the stepping toe.
    ctx.translate(lerp(mount.x, -dir * mount.x, stride), mount.y);
    ctx.rotate(lerp(-0.37, dir * 1.03, stride) - swing);
    ctx.fillStyle = cloth.fringe; ctx.strokeStyle = "#AA630D";
    rr(-0.18, 0, 0.36, 0.59, 0.09); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#EF6052"; ctx.fillRect(-0.14, 0.21, 0.28, 0.09); ctx.fillRect(-0.14, 0.38, 0.28, 0.09);
  }
  ctx.restore();
}

// In cat units. As she curls up, turn the knit around her exposed shoulder.
function catSweater(shape, w, detail, o, breathe, light) {
  const cloth = catCloth(light);
  const red = cloth.sweater, seam = "#8A2039", wool = "#FFF7E5";
  ctx.save();
  ctx.globalAlpha *= o.neckAlpha ?? 1;
  const stand = o.stand || 0, reach = Math.max(o.reach || 0, o.tuck || 0, o.stretch || 0);
  const panel = CAT_ATTACH.sweater;
  const chest = lerp(6, 17, w);
  if (w && breathe !== 1) {
    ctx.translate(6 * (1 - w), chest); ctx.scale(breathe, breathe); ctx.translate(-6 * (1 - w), -chest);
  }
  ctx.translate(panel.x + 22 * (1 - w), lerp(1, panel.y + (10 - shape.lift) * 0.65, w) + 19 * w * (1 - w));
  ctx.rotate(-1.32 * (1 - w));
  ctx.scale(lerp(0.72, shape.hip / 25, w), lerp(0.9, Math.min(1, 0.7 + shape.lift * 0.03), w));
  ctx.strokeStyle = seam; ctx.lineWidth = 2;
  ctx.fillStyle = red;
  // Leave knit showing outside the bent sleeves. Bias the hem toward
  // the wrist taking the load while the other side tucks up.
  const press = o.kneadL || 0, hem = 5.5 * Math.max(reach, Math.abs(press));
  const left = 2.5 * Math.max(0, press), right = 2.5 * Math.max(0, -press);
  // Standing tall, the neck of the knit draws in around her longer chest.
  const nape = 1 - .1 * stand;
  ctx.beginPath(); ctx.moveTo(-18 * nape, -15);
  ctx.bezierCurveTo(-26 * nape, -12, -26 - left, 0, -22 - left, 5 + left);
  ctx.quadraticCurveTo(0, 16 + hem, 22 + right, 5 + right);
  ctx.bezierCurveTo(26 + right, 0, 26 * nape, -12, 18 * nape, -15);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // The neckband dips below the chin, with fine ribbing on larger cats.
  ctx.beginPath(); ctx.moveTo(-21 * nape, -14);
  ctx.bezierCurveTo(-18 * nape, -2.5, 18 * nape, -2.5, 21 * nape, -14);
  ctx.lineWidth = 5.3; ctx.stroke();
  ctx.lineWidth = 3.3; ctx.strokeStyle = cloth.wool; ctx.stroke();
  if (detail) {
    ctx.lineWidth = 0.95; ctx.strokeStyle = "#E7B9A1";
    ctx.beginPath();
    for (let i = -5; i <= 5; i++) {
      const x = i * 3.3 * nape, y = -5.4 - x * x * 0.014;
      ctx.moveTo(x - x * 0.04, y - 1.1); ctx.lineTo(x + x * 0.04, y + 1.1);
    }
    ctx.stroke();
  }
  // Preserve the stitch aspect in the sheared standing pose.
  const tall = 1 + .80 * stand;
  for (let d = -1; d <= 1; d += 2) {
    const press = (d < 0 ? o.kneadL : o.kneadR) || 0;
    ctx.save(); ctx.scale(d, 1);
    const cuff = catEase(Math.abs(press), .68);
    ctx.translate(18.5 - 1.2 * reach - 6 * cuff, 4 + 1.3 * press - 3 * reach - 9 * stand + 5 * Math.min(0, press));
    ctx.globalAlpha *= 1 - Math.max(stand, cuff, reach);
    ctx.rotate(-.28 - .24 * reach); ctx.scale(1, 1 / tall);
    ctx.lineWidth = 1.5; ctx.strokeStyle = seam; ctx.fillStyle = wool;
    rr(-6, -2.5, 12, 5.5, 2); ctx.fill(); ctx.stroke();
    if (detail) {
      ctx.strokeStyle = "#E7B9A1"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -3; i <= 3; i += 3) { ctx.moveTo(i, -1); ctx.lineTo(i, 1.5); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.translate(d * (8.3 - 4 * Math.max(reach, Math.abs(press))), .65 + hem * .47);
    if (stand) ctx.transform(1, 0, (o.direction || 1) * CAT_LEAN * stand / tall, 1 / tall, 0, 0);
    ctx.strokeStyle = wool; ctx.lineWidth = detail ? 1.05 : 1.9;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(0, 3.5); ctx.lineTo(0, -3.5);
      if (detail) {
        ctx.moveTo(-0.88, -2.9); ctx.lineTo(0, -2); ctx.lineTo(0.88, -2.9);
        ctx.moveTo(-0.88, 2.9); ctx.lineTo(0, 2); ctx.lineTo(0.88, 2.9);
      }
      ctx.stroke(); ctx.rotate(Math.PI / 3);
    }
    ctx.restore();
  }
  ctx.strokeStyle = wool; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = -3; i <= 3; i++) ctx.lineTo(i * 2.65, 5.3 + hem * .55 + (i % 2 ? 2.5 / tall : 0) - i * i * .08);
  ctx.stroke(); ctx.restore();
}

/* ---------- cats ----------
   Work in a 100-unit square, so all coats can share the same poses.
   Ear height and spread are measured from the face centre. Cheek and hip
   are half widths. Lift is the height of the face above the centre when sitting. */
const CAT_SHAPES = {
  k: { ear: 39, spread: 24, cheek: 33, hip: 25, lift: 10 },
  g: { ear: 43, spread: 21, cheek: 31, hip: 24, lift: 11 },
  o: { ear: 38, spread: 26, cheek: 34, hip: 26, lift:  9 },
  b: { ear: 35, spread: 21, cheek: 32, hip: 24, lift:  6 },
  w: { ear: 37, spread: 25, cheek: 35, hip: 29, lift:  9 },
  p: { ear: 41, spread: 19, cheek: 31, hip: 23, lift: 10 },
  m: { ear: 36, spread: 27, cheek: 32, hip: 26, lift:  8 },
  a: { ear: 34, spread: 23, cheek: 34, hip: 27, lift:  7 },
  c: { ear: 37, spread: 28, cheek: 33, hip: 25, lift:  8 },
  z: { ear: 42, spread: 24, cheek: 32, hip: 23, lift: 11 },
  f: { ear: 39, spread: 24, cheek: 33, hip: 25, lift: 10 },
};

function catSocks(C) {
  if (C.custom) return C.front;
  return C.mark === "bean" || C.mark === "tux" || C.mark === "tabbytux" ? C.light : C.fur;
}

// Stops are built once, in the local coordinates of the existing paths.
// A second palette reverses the light across Room's reflected drawing axis.
function catStops(g, ...stops) {
  for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
  return g;
}

// At board scale the player sees the average colour of the whole curl.
// Use saturated midtones instead of mixing cream into every highlight.
const CAT_SMALL = {
  k: ["#474351", "#262532", "#131529"],
  g: ["#BFC1CF", "#A6ABBC", "#8B91A9"],
  o: ["#FFCA64", "#FFA733", "#F6851F"],
  b: ["#75C4FF", "#51B4FF", "#347DF9"],
  w: ["#FFFFFF", "#FFFFFF", "#F0F4FF"],
  p: ["#D49FFF", "#BC73FF", "#A651FF"],
  m: ["#A6FA74", "#79E752", "#56C342"],
};

<<<<<<< HEAD
function catPaint(C, d, key, brush = catGameBrush) {
  const { ctx } = brush;
  const black = C.mark === "tux", pale = C.mark === "patch" || C.mark === "calico";
=======
function catPaint(C, d, key) {
  const black = C.custom ? C.base === makerFur.Black : C.mark === "tux", pale = C.mark === "patch" || C.mark === "calico";
>>>>>>> codex-maker
  const base = C.fur, milk = C.light, socks = catSocks(C), tuft = C.tail || base;
  // Give the whites a periwinkle penumbra. Keep Bean's deepest shadows
  // bluer than her ink and confine the warm lift to the crown.
  const warm = pale ? "#FFF9ED" : mix(base, "#FFF0D9", black ? .19 : .31);
  const cool = black ? "#191A30" : pale ? "#CDD6F7" : mix(mix(base, C.dark, .29), "#51428F", .085);
  const rim = mix(cool, "#FFE8D9", black ? .13 : .27);
  const shade = mix(milk, "#8A97D4", .32);
  const fur = catStops(ctx.createRadialGradient(-21*d,-21,2,-7*d,-11,41),
    0,warm, .28,mix(warm,base,.28), .59,base, .7,mix(base,cool,.13), .84,cool, .935,rim);
  const body = catStops(ctx.createRadialGradient(-17*d,-5,1,-4*d,-6,28),
    0,warm, .52,base, .84,cool, .95,rim);
  const [sun, mid, edge] = CAT_SMALL[key] || [warm, base, cool];
  const small = catStops(ctx.createRadialGradient(-19*d,-20,1,-6*d,-10,41),
    0,sun, .55,mid, .86,edge, 1,mix(mid,edge,.42));
  const nap = catStops(ctx.createRadialGradient(21-5*d,-11,1,5,4,36),
    0,sun, .48,mid, .87,edge, 1,mix(mid,edge,.43));
  // The bib emerges from under the chin, then turns away behind the toes.
  const bib = catStops(ctx.createRadialGradient(0,-22,17,-2*d,-22,44),
    0,shade, .16,mix(shade,milk,.37), .38,milk, .57,milk, .82,shade, .96,milk);
  const muzzle = catStops(ctx.createLinearGradient(-1*d,9,1*d,25),
    0,milk, .34,milk, .84,shade, 1,mix(milk,"#FFE6D5",.18));
  const hue = C.eye || C.face;
  const makeIris = hue => catStops(ctx.createRadialGradient(0,-4,1,0,-3,10),
    0,mix(hue,C.face,.68), .44,mix(hue,C.face,.3), .68,hue,
    .76,mix(hue,C.eye ? "#FFF9CD" : base,.15), .91,mix(hue,C.eye ? "#FFF9CD" : base,C.eye ? .65 : .4));
  const iris = makeIris(hue), otherIris = C.otherEye && makeIris(C.otherEye);
  const blush = catStops(ctx.createRadialGradient(0,0,0,0,0,8),
    0,"rgba(255,131,151,0.56)", .48,"rgba(255,112,140,0.35)", 1,"rgba(255,97,138,0)");
  const tipShade = C.tail ? mix(tuft, C.dark, .18) : cool;
  // Tip-relative falloff shades the last quarter where the tail meets the hip.
  const plumeLight = side => catStops(ctx.createRadialGradient(-3*d*side,-3,0,0,0,40),
    0,mix(tuft,"#FFF0D9",black ? .14 : .28), .38,tuft, .76,tipShade, 1,mix(tipShade,C.dark,.13));
  const tail = catStops(ctx.createRadialGradient(28-6*d,-7,3,28,-9,23),
    0,mix(tuft,"#FFF0D9",black ? .08 : .17), .48,tuft, .88,tipShade, 1,tuft);
  const pawShade = C.custom && socks === makerFur.Black ? "#363343" : socks === base ? cool : C.custom ? mix(socks, "#8A97D4", .32) : shade;
  const paw = catStops(ctx.createLinearGradient(0,29,0,41),
    0,mix(socks,"#FFF5DB",.32), .35,socks, .85,pawShade, 1,mix(pawShade,"#FFE8D9",.28));
  const leg = catStops(ctx.createLinearGradient(-6,0,15,0),
    0,mix(cool,C.dark,pale ? .09 : .22), .38,cool, .74,base, 1,mix(base,cool,.45));
  // The calico mask already has its own counter-reflection. Anchor the
  // two colours in those unreflected marking coordinates.
  const charcoal = C.mark === "calico" && catStops(ctx.createLinearGradient(-22,-25,-5,11),
    0,"#695C5C", .62,C.tip, 1,"#312D41");
  const ginger = C.mark === "calico" && catStops(ctx.createLinearGradient(9,-24,28,-3),
    0,"#FFA957", .45,C.tail, 1,"#D86936");
  const patch = C.mark === "patch" && catStops(ctx.createLinearGradient(20-7*d,-24,20+6*d,0),
    0,"#FFDA97", .55,"#FFCB7A", 1,"#FFAF68");
  return { fur, small, body, nap, bib, iris, otherIris, blush, tail, muzzle, plume: plumeLight(1), back: plumeLight(-1),
    paw, socks, leg, d, charcoal, ginger, patch, tipInk: C.tip, tailInk: C.tail };
}

// Like the paw mask, this flag belongs to the current draw, never to a
// cached palette. Keep these short tapered hairs off small portraits.
let catLarge = false;
// One reusable pair per surface. Both cheeks share a single fill.
const hair = "q1 -.7 3 .8 q-2 0 -3 -.8 m-1 1.6 q1 -.6 2.4 .9 q-1.4 0 -2.4 -.9";
const catHairs = window.Path2D && {
  chest: new window.Path2D("M-1 6" + hair),
  tip: new window.Path2D("M-1 -2" + hair),
  cheeks: new window.Path2D("M21 14" + hair + "M-21 14q-1 -.7 -3 .8 q2 0 3 -.8 m1 1.6 q-1 -.6 -2.4 .9 q1.4 0 2.4 -.9"),
};
function catFurTicks(ctx, path, pale) {
  ctx.fillStyle = pale ? "rgba(110,89,145,.19)" : "rgba(255,239,201,.16)";
  ctx.fill(path);
}

// Keep the falloff fully inside the opaque torso. A second pass over
// the antialiased perimeter would change the edge coverage on small cats.
let chinShade, pawShadeL, pawShadeR;
function catShadeAt(x, y, r, brush = catGameBrush) {
  const { ctx } = brush;
  return catStops(ctx.createRadialGradient(x,y,0,x,y,r),
    0,"rgba(36,26,69,.16)", .54,"rgba(42,34,81,.085)", 1,"rgba(55,47,106,0)");
}
function catContactShade(w, chest) {
  if (ctx.globalAlpha !== 1) return;
  ctx.fillStyle = chinShade ||= catShadeAt(0,-5,14);
  ctx.fillRect(-14,-19,28,28);
  if (w === 1 && !chest) {
    ctx.fillStyle = pawShadeL ||= catShadeAt(-11,14,5.5);
    ctx.fillRect(-17,8,12,12);
    ctx.fillStyle = pawShadeR ||= catShadeAt(11,14,5.5);
    ctx.fillRect(5,8,12,12);
  }
}

function catBodyPath(x, y, shoulder) {
  ctx.beginPath();
  ctx.moveTo(0, -y);
  ctx.bezierCurveTo(shoulder, -y, x, 0, x, y * 0.32);
  ctx.bezierCurveTo(x, y * 0.93, x * 0.65, y, 0, y);
  ctx.bezierCurveTo(-x * 0.65, y, -x, y * 0.93, -x, y * 0.32);
  ctx.bezierCurveTo(-x, 0, -shoulder, -y, 0, -y);
  ctx.closePath();
}

function catBody(C, x, paint, w, breathe, lw, detail, chest = 0, mirrored = false) {
  const y = lerp(27, 21, w);
  const shoulder = x * lerp(1.05, 0.72, w);
  ctx.save();
  ctx.translate(6 * (1 - w), lerp(6, 17, w));
  ctx.scale(breathe, breathe);
  catBodyPath(x, y, shoulder);
  ctx.fillStyle = paint.body; ctx.fill();
  if (C.custom && ["patches", "cow", "tortie"].includes(C.mark)) {
    makerHaunch(C, x, y, mirrored);
    catBodyPath(x, y, shoulder);
  } else if (C.mark === "calico") {
    // Anchor the patches to the haunches as the back stretches into a curl.
    ctx.save(); ctx.clip();
    ctx.scale(mirrored ? -x : x, y);
    ctx.fillStyle = C.tail;
    oval(-.91, .18, .34, .49, -.28); ctx.fill();
    oval(.58, -.68, .38, .56, -.44); ctx.fill();
    ctx.fillStyle = C.tip;
    oval(.91, .31, .31, .37, .36); ctx.fill();
    oval(-.59, -.59, .27, .26); ctx.fill();
    ctx.restore();
    catBodyPath(x, y, shoulder);
  } else if (C.mark === "bean") {
    // Her white chest continues down both legs, leaving the outer hips black.
    ctx.save(); ctx.clip(); ctx.fillStyle = C.light;
    oval(chest - 10 * (1 - w), 5, x * lerp(0.6, 0.78, w), y * 1.06); ctx.fill();
    ctx.restore();
    catBodyPath(x, y, shoulder);
  }
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();

  const mk = C.mark;
  if (mk === "tabby" || mk === "tabbytux") {
    ctx.fillStyle = C.stripe || C.dark;
    for (let i = 0; i < 3; i++) {
      const u = x - (i === 0 ? 7 : i === 1 ? 2 : 1), v = -y * 0.5 + i * 10;
      ctx.beginPath(); ctx.moveTo(u, v - 3);
      ctx.bezierCurveTo(u - 17, v + 1, u - 15, v + 6, u + 1, v + 2);
      ctx.closePath(); ctx.fill();
    }
  } else if (mk === "patch") {
    ctx.fillStyle = "#FFCB7A"; oval(x * 0.58, -1, x * 0.29, y * 0.47, -0.35); ctx.fill();
  } else if (mk === "sparkle") {
    ctx.fillStyle = C.light; twinkle(x * 0.67, 3, 4); twinkle(-x * 0.68, 5, 3);
  }
  if (C.custom) {
    if (C.belly !== C.base) {
      ctx.fillStyle = C.belly;
      oval(chest - 9 * (1 - w), 1, x * .53, y * .88); ctx.fill();
    }
    if (C.socks === "Socks" && w > .6) {
      ctx.save(); catBodyPath(x, y, shoulder); ctx.clip();
      ctx.fillStyle = C.rear;
      for (const side of [-1, 1]) { oval(side * x * .73, y * .67, x * .32, y * .26); ctx.fill(); }
      ctx.restore(); catBodyPath(x, y, shoulder); ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();
    }
  } else if (mk !== "patch" && mk !== "tabby" && mk !== "bean") {
    const bib = mk === "tux" || mk === "tabbytux";
    ctx.fillStyle = paint.bib;
    oval(chest - 9 * (1 - w), bib ? 1 : 4, x * (bib ? 0.52 : 0.59), y * (bib ? 0.9 : 0.73)); ctx.fill();
  }
  if (detail) catContactShade(w, chest);
  if (catLarge && w > .8) catFurTicks(ctx, catHairs.chest, mk !== "tabby");
  if (detail && w > 0.5) {
    ctx.globalAlpha *= (w - 0.5) * 2 * (1 - Math.abs(chest) / 8);
    ctx.strokeStyle = C.dark; ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let d = -1; d <= 1; d += 2) {
      ctx.moveTo(d * 15, 15); ctx.quadraticCurveTo(d * 17, 11, d * 16, 7);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// One continuous contour for tiny curled cats. Move the end of the curl
// and its white sock together, keeping the join at the hip still.
function catNap(C, hip, breathe, lw, tip, paint) {
  const x = 6 + hip * breathe;
  ctx.beginPath(); ctx.moveTo(-25, 1);
  ctx.bezierCurveTo(-6, -32, x, -25 * breathe, x, 14);
  ctx.bezierCurveTo(x, 40, 4, 43, -25, 33.6 + tip);
  ctx.bezierCurveTo(-32, 31 + tip, -28, 19.8 + tip, -21, 22.4 + tip);
  ctx.lineTo(-19, 3); ctx.closePath();
  ctx.fillStyle = paint.nap; ctx.fill();
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();
  if (C.tip) {
    ctx.fillStyle = C.tip;
    ctx.beginPath(); ctx.moveTo(-14, 33.9 + tip);
    ctx.bezierCurveTo(-31, 32 + tip, -30, 20 + tip, -14, 26 + tip); ctx.quadraticCurveTo(-12, 30 + tip, -14, 33.9 + tip); ctx.fill();
  }
  if (C.stripe || C.mark === "tabby") {
    ctx.strokeStyle = C.stripe || C.dark;
    ctx.beginPath(); ctx.moveTo(x - 9, -6); ctx.lineTo(x - 16, -2);
    ctx.moveTo(x - 4, 3); ctx.lineTo(x - 12, 6); ctx.stroke();
    ctx.strokeStyle = C.dark;
  } else if (C.mark === "patch") {
    ctx.fillStyle = "#FFCB7A"; oval(x - 13, 2, 7, 10, -0.4); ctx.fill();
  } else if (C.mark === "sparkle") {
    ctx.fillStyle = C.light; twinkle(x - 12, 3, 5);
  }
  if (C.tail) {
    ctx.fillStyle = C.tail;
    ctx.beginPath(); ctx.moveTo(-21, 22.4 + tip);
    ctx.bezierCurveTo(-1, 29 + tip, x - 14, 24, x - 14, 11);
    ctx.quadraticCurveTo(x - 10, 21, x - 3, 19);
    ctx.bezierCurveTo(x - 7, 36, 6, 39, -23, 32 + tip); ctx.quadraticCurveTo(-31, 29 + tip, -21, 22.4 + tip); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(-21, 22.4 + tip);
  ctx.bezierCurveTo(-1, 29 + tip, x - 14, 24, x - 14, 11); ctx.stroke();
}

// Exact rested outlines. In-between poses use the articulated plume below.
function catTailPath(nap, base, tx, ty, wag, tip) {
  ctx.beginPath();
  if (nap) {
    ctx.moveTo(base, -14 - tip);
    ctx.bezierCurveTo(base, 12 - tip, base * 0.42, 15, -2, 5.6);
    ctx.bezierCurveTo(-9, 3, -5, -8.2, 2, -5.6);
    const root = Math.max(7, base - 14);
    ctx.bezierCurveTo(base * 0.34, 0.6, root, -4 - tip, root, -17 - tip);
  } else {
    ctx.moveTo(16 - tx, 20 - ty);
    ctx.bezierCurveTo(36 - tx, 23 - ty, -1 + wag * 0.3, 14, -5.5, 2);
    ctx.bezierCurveTo(-8.3, -5.3, 2.7, -9.3, 5.5, -2);
    ctx.bezierCurveTo(13 - wag * 0.45, 16, 53 - tx, 39 - ty, 16 - tx, 35 - ty);
  }
}

// Tip-relative coordinates keep the white fur and rings in place through a wag.
function catTail(C, hip, paint, w, wag, breathe, lw, detail, tip = 0) {
  const nap = !w;
  const tx = nap ? -23 : 42 + wag, ty = nap ? 28 + tip : -8;
  const base = hip * breathe + 6 * (1 - w) - tx;
  ctx.save(); ctx.translate(tx, ty);
  catTailPath(nap, base, tx, ty, wag, tip);
  ctx.closePath();
  ctx.fillStyle = nap ? paint.tail : paint.plume; ctx.fill();
  const rings = detail && (C.stripe || C.mark === "tabby");
  if (C.tip || rings) {
    ctx.save(); ctx.clip();
    if (C.tip) {
      ctx.fillStyle = C.tip;
      ctx.beginPath();
      if (nap) {
        ctx.moveTo(-9, -9); ctx.lineTo(11, -9); ctx.quadraticCurveTo(8, 0, 10, 12); ctx.lineTo(-9, 12);
      } else {
        ctx.moveTo(-10, -9); ctx.lineTo(12, -9); ctx.lineTo(12, 5); ctx.quadraticCurveTo(4, 3, -10, 10);
      }
      ctx.fill();
    }
    if (rings) {
      ctx.strokeStyle = C.stripe || C.dark; ctx.lineWidth = 4;
      for (let i = 0; i < 2; i++) {
        const x = (C.tip ? 16 : 6) + i * 10;
        ctx.beginPath();
        if (nap) { ctx.moveTo(x, -7); ctx.quadraticCurveTo(x + 2, 0, x, 14); }
        else { ctx.moveTo(-18, x + 4); ctx.quadraticCurveTo(1, x - 2, 15, x - 2); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (nap || C.tip || rings) catTailPath(nap, base, tx, ty, wag, tip);
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();
  if (catLarge && ctx.globalAlpha === 1) catFurTicks(ctx, catHairs.tip, C.tip === "#FFFFFF" || C.mark === "patch");
  ctx.restore();
}

// Eight points along the centre of the plume. The middle guide takes the
// tip out around the hip on its way to the paws. Reuse scratch space across
// cats, including the short foreground pass when the tip crosses the feet.
const TAIL_UP = [16,27.5, 26.7,27.4, 34.7,24.6, 40,19.7, 43.3,13.4, 44.5,6.2, 44,-1.1, 42,-8];
const TAIL_WALK = [21,13, 31,14, 39,10, 44,2, 46,-7, 46,-16, 43,-24, 37,-28];
const TAIL_OUT = [16,26, 23,24, 30,20, 36,16, 42,11, 48,8, 54,8, 59,13];
const TAIL_ARC = [16,24, 21,19, 26,14, 33,11, 40,12, 46,17, 47,24, 44,31];
const TAIL_DOWN = [16,22, 23,19, 30,17, 36,19, 41,24, 41,31, 36,36, 29,38];
const TAIL_WRAP = [16,20, 24,20, 30,23, 33,30, 30,36, 23,38, 13,38, 3,37];
const TAIL_CURL = [34,12, 33,20, 27,26, 19,29.5, 9,31.5, -2,32, -13,31, -23,28];
const TAIL_SHELF = [18,21, 24.7,24.6, 27.8,32.1, 28.6,42.1, 28.6,53.3, 29,64.4, 31.4,74.1, 37,81];
const TAIL_GUIDES = [TAIL_UP, TAIL_UP, TAIL_OUT, TAIL_ARC, TAIL_DOWN, TAIL_WRAP, TAIL_WRAP];
const tailX = new Float32Array(8), tailY = new Float32Array(8);
const normalX = new Float32Array(8), normalY = new Float32Array(8);
// Seven rigid links. Solve once in fitted coordinates, then taper and paint.
// Turn the headings through a low sweep behind the haunches instead of
// flattening X. Ease each successive link later, 80 ms to the tip on pivots and 120 ms on the action guides.
const CAT_LINK = new Float64Array(8);
for (let i = 1; i < 8; i++) {
  const j = i * 2;
  CAT_LINK[i] = Math.hypot(TAIL_UP[j] - TAIL_UP[j-2], TAIL_UP[j+1] - TAIL_UP[j-1]);
}
function catChain(o, wrap) {
  const side = o.tailSide ?? 1;
  let x = tailX[0], y = tailY[0], heading = 0;
  const from = o.pivotFrom || side, pivot = o.pivot;
  // Fan the base ahead of the sock. This keeps the root in the haunch
  // instead of lifting it up behind the head at the middle of the sweep.
  const fan = pivot == null ? 0 : from * catPulse(pivot, .34);
  tailX[0] *= side;
  let bottom = y;
  for (let i = 1; i <= 7; i++) {
    const dx = tailX[i] - x, dy = tailY[i] - y;
    x = tailX[i]; y = tailY[i];
    const delay = .08 * i / 7;
    const balance = pivot == null ? side : from * (1 - 2 * catEase(pivot - delay, .26));
    const target = Math.PI / 2 + balance * (Math.atan2(dy, dx) - Math.PI / 2) + fan * (1.2 - 1.6 * i / 7);
    const bend = Math.atan2(Math.sin(target - heading), Math.cos(target - heading));
    heading = i === 1 ? target : heading + Math.max(-.86, Math.min(.86, bend));
    const length = lerp(CAT_LINK[i], Math.hypot(dx, dy), wrap);
    tailX[i] = tailX[i-1] + length * Math.cos(heading);
    tailY[i] = tailY[i-1] + length * Math.sin(heading);
    bottom = Math.max(bottom, tailY[i]);
  }
  // The hidden root slides up the back as the plume passes along the floor.
  if (pivot != null && bottom > 39)
    for (let i = 0; i < 8; i++) tailY[i] -= bottom - 39;
}
// At the room edge allow for the entire stroke. The outline lies inside
// the hull of its curve controls, including the two controls of the tip.
function clearTailFloor(floorY, lw) {
  const { b, d, f } = ctx.getTransform();
  let bottom = -Infinity;
  for (let i = 0; i < 8; i++) {
    const y = f + b * tailX[i] + d * tailY[i];
    const edge = Math.abs(b * normalX[i] + d * normalY[i]);
    const cap = i === 7 ? 1.33 * (b * normalY[i] - d * normalX[i]) : 0;
    bottom = Math.max(bottom, y + edge + Math.max(0, cap));
  }
  const excess = bottom + .5 * lw * Math.hypot(b, d) - floorY;
  if (excess > 0 && d > 0) for (let i = 0; i < 8; i++) tailY[i] -= excess / d;
}
// Slide the hidden root behind the hip when the room wall is closer
// than a full plume. Keep link lengths and the touch map together.
function clearTailWall(wall, side, lw) {
  const { a, c, e } = ctx.getTransform();
  const dir = Math.sign(wall - e);
  if (!a || !side || Math.abs(a) < Math.abs(c) || !dir) return;
  let excess = 0;
  const margin = (10 + lw * .5) * Math.hypot(a, c);
  for (let i = 0; i < 8; i++) {
    const x = e + a * side * tailX[i] + c * tailY[i];
    excess = Math.max(excess, dir * (x - wall) + margin);
  }
  if (excess) for (let i = 0; i < 8; i++) tailX[i] -= dir * excess / (a * side);
}
function catPlume(C, paint, lw, o, w, detail, front, tip = 0) {
  // First draw the sock out from under the chin. From the paws the
  // existing wrap guides run in reverse, carrying it around the flank.
  const shelf = o.perch || 0, curled = shelf ? 0 : 1 - catEase(w, 0.36);
  const wrap = Math.max(o.wrap || 0, shelf ? 0 : 1 - catEase(w - 0.32, 0.68));
  const chain = o.pivot != null || o.follow?.active;
  const side = chain ? 1 : o.tailSide ?? 1;
  if (!front) {
    // Cubic interpolation keeps the velocity continuous through each guide.
    const k = Math.min(3, Math.floor(wrap * 4)), v = wrap * 4 - k;
    const a = -0.5 * v * (1 - v) ** 2, b = 1 - v * v * (2.5 - 1.5 * v);
    const c = v * (0.5 + v * (2 - 1.5 * v)), d = -0.5 * v * v * (1 - v);
    const prev = TAIL_GUIDES[k], start = TAIL_GUIDES[k + 1], end = TAIL_GUIDES[k + 2], next = TAIL_GUIDES[k + 3];
    const stride = o.stride || 0;
    for (let i = 0; i <= 7; i++) {
      const u = i / 7, j = 2 * i, lag = u * CAT_TAIL_LAG;
      const t = (o.clock ?? time) - lag, swish = (o.swish ?? -1) - lag;
      // Preserve the resting wave's spatial shape. Only action timing
      // propagates down the plume, from the anchored root to the tip.
      const wave = (o.sway || 0) * (5.4 * Math.sin(t * 1.34 - 1.8948 * u) + 2.1 * Math.sin(t * 2.3 - 3.506 * u));
      const whip = catPulse(swish, 0.87) * Math.sin(swish * 10) * 10;
      const counter = stride * 4 * Math.sin((o.phase || 0) - 1.1 * u);
      const curl = ((o.tailCurl ? o.tailCurl(lag) : o.curl || 0) + 0.45 * stride) * u ** 4 * (1 - wrap);
      const bend = u * (wave + whip + counter + 100 * (o.tailWag ? o.tailWag(lag) : o.wag || 0));
      tailX[i] = lerp(a * prev[j] + b * start[j] + c * end[j] + d * next[j], TAIL_WALK[j], stride)
        + (1 - wrap) ** 3 * (bend - 5 * curl);
      tailY[i] = lerp(a * prev[j + 1] + b * start[j + 1] + c * end[j + 1] + d * next[j + 1], TAIL_WALK[j + 1], stride)
        - 2 * curl + (1 - wrap) * (0.19 * bend + 1.4 * Math.sin(3 * u) * (o.sway || 0));
      if (o.stand) {
        tailX[i] = lerp(tailX[i], TAIL_OUT[j] + 0.4 * bend, o.stand);
        tailY[i] = lerp(tailY[i], TAIL_OUT[j + 1] + 10 * u + 0.15 * bend, o.stand);
      }
      if (curled) {
        tailX[i] = lerp(tailX[i], TAIL_CURL[j], curled);
        tailY[i] = lerp(tailY[i], TAIL_CURL[j + 1], curled);
        if (C.mark === "calico") {
          // Keep the root inside the hip while the sleeping tip flicks.
          tailX[i] -= 1.25 * curled * (1 - u) ** 4;
          tailY[i] += tip * u * u;
        }
      } else if (shelf) {
        const swing = (o.energy ?? 1) * Math.sin(t * 2.85) * u * u;
        tailX[i] = lerp(tailX[i], TAIL_SHELF[j] + 11 * swing, shelf) + 76 * shelf * (1 - shelf) * u;
        tailY[i] = lerp(tailY[i], TAIL_SHELF[j + 1] - 3 * swing * swing, shelf);
      }
    }
    if (chain) catChain(o, Math.max(wrap, shelf));
    if (o.wallX != null) clearTailWall(o.wallX, side, lw);
    for (let i = 0; i <= 7; i++) {
      const prev = Math.max(0, i - 1), next = Math.min(7, i + 1);
      const dx = tailX[next] - tailX[prev], dy = tailY[next] - tailY[prev];
      const k = (7.6 - 1.8 * (i / 7) ** 2) / Math.max(1, Math.hypot(dx, dy));
      normalX[i] = -dy * k; normalY[i] = dx * k;
    }
    if (o.pivot != null) clearTailFloor(o.floorY, lw);
  }
  ctx.save();
  ctx.scale(side, 1);
  // Only the part below the bend comes in front of her paws. Clip the
  // same outline on both passes so there is no seam or extra round cap.
  if (front) {
    const seam = 27 - 8 * curled;
    ctx.beginPath();
    if (curled && C.mark === "calico") {
      // Let the hip patch curve over the root as the tip comes to rest.
      ctx.moveTo(-38, seam); ctx.lineTo(16, seam);
      ctx.bezierCurveTo(29, seam + 5 * curled, 25, seam - 10 * curled, 44, seam - 3 * curled);
      ctx.lineTo(72, seam); ctx.lineTo(72, 87); ctx.lineTo(-38, 87);
    } else ctx.rect(-38, seam, 110, 60);
    ctx.clip();
  }
  ctx.translate(tailX[7], tailY[7]);
  plumePath();
  ctx.fillStyle = side < 0 ? paint.back : paint.plume; ctx.fill();
  const rings = detail && (C.stripe || C.mark === "tabby");
  if (rings || C.tip) {
    ctx.save(); ctx.clip();
    if (C.mark === "calico") {
      // A broad band across the same link in both passes of the plume.
      const x = tailX[3] - tailX[7], y = tailY[3] - tailY[7];
      ctx.strokeStyle = C.tip; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(x - normalX[3], y - normalY[3]);
      ctx.quadraticCurveTo(x - .4 * normalY[3], y + .4 * normalX[3], x + normalX[3], y + normalY[3]); ctx.stroke();
    }
    if (rings) {
      ctx.strokeStyle = C.stripe || C.dark; ctx.lineWidth = 4;
      for (let i = C.tip ? 4 : 5; i <= (C.tip ? 5 : 6); i++) {
        const x = tailX[i] - tailX[7], y = tailY[i] - tailY[7];
        ctx.beginPath(); ctx.moveTo(x - normalX[i], y - normalY[i]);
        ctx.lineTo(x + normalX[i], y + normalY[i]); ctx.stroke();
      }
    }
    if (C.tip) {
      ctx.rotate(Math.atan2(normalY[7], normalX[7]));
      ctx.fillStyle = C.tip; ctx.beginPath();
      ctx.moveTo(-10, -9); ctx.lineTo(10, -9); ctx.lineTo(10, 6);
      ctx.quadraticCurveTo(0, 4, -10, 7); ctx.fill();
    }
    ctx.restore();
    plumePath();
  }
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();
  if (catLarge && ctx.globalAlpha === 1) catFurTicks(ctx, catHairs.tip, C.tip === "#FFFFFF" || C.mark === "patch");
  ctx.restore();
}

// Offset the centreline on each side, tapering from the hip to the tip.
// Midpoint quadratics give adjacent segments a common tangent.
function plumePath() {
  const x = tailX[7], y = tailY[7];
  ctx.beginPath(); ctx.moveTo(tailX[0] - x - normalX[0], tailY[0] - y - normalY[0]);
  for (let side = -1; side <= 1; side += 2) {
    for (let j = 1; j <= 6; j++) {
      const i = side < 0 ? j : 7 - j;
      const u = tailX[i] - x + side * normalX[i], v = tailY[i] - y + side * normalY[i];
      const a = tailX[i - side] - x + side * normalX[i - side], b = tailY[i - side] - y + side * normalY[i - side];
      ctx.quadraticCurveTo(u, v, j === 6 ? a : (u + a) / 2, j === 6 ? b : (v + b) / 2);
    }
    if (side < 0) {
      const nx = normalX[7], ny = normalY[7];
      ctx.bezierCurveTo(-nx + 1.33 * ny, -ny - 1.33 * nx, nx + 1.33 * ny, ny - 1.33 * nx, nx, ny);
    }
  }
  ctx.closePath();
}

// Transient fitted-root geometry, like tailX/Y. Four mittens maximum.
// Intersect the two exclusions separately so overlapping toes don't cancel.
const pawMasks = new Float64Array(4 * 5);
let pawCount = -1;
// Preserve each final forepaw in fitted-root coordinates for touch. The
// garment masks are shared scratch space and include hidden hind feet.
function catTouchPaw(o, side, x, y, angle, sx, sy) {
  if (!o?.touchPaws) return;
  const paw = o.touchPaws[side];
  paw.x = x; paw.y = y; paw.angle = angle;
  paw.rx = 8 * sx; paw.ry = 6 * sy;
}
function catPawMask(x, y, angle = 0, sx = 1, sy = 1) {
  if (pawCount < 0 || pawCount >= pawMasks.length) return;
  pawMasks[pawCount++] = x; pawMasks[pawCount++] = y; pawMasks[pawCount++] = angle;
  pawMasks[pawCount++] = sx; pawMasks[pawCount++] = sy;
}
function excludePaws(lw) {
  for (let i = 0; i < pawCount; i += 5) {
    ctx.beginPath(); ctx.rect(-150, -150, 300, 300);
    ctx.save();
    ctx.translate(pawMasks[i], pawMasks[i+1]); ctx.rotate(pawMasks[i+2]);
    ctx.scale(pawMasks[i+3] * (1 + lw * .047), pawMasks[i+4] * (1 + lw * .065));
    catPawPath(0, 0); ctx.restore();
    ctx.clip("evenodd");
  }
}
function catPawPath(x, y) {
  ctx.moveTo(x - 8, y + 1);
  ctx.bezierCurveTo(x - 8, y - 8, x + 8, y - 8, x + 8, y + 1);
  ctx.bezierCurveTo(x + 8, y + 4, x + 5, y + 5.5, x + 3, y + 5);
  ctx.quadraticCurveTo(x, y + 6.5, x - 3, y + 5);
  ctx.bezierCurveTo(x - 5, y + 5.5, x - 8, y + 4, x - 8, y + 1);
  ctx.closePath();
}
function catPaw(C, paint, x, y, lw, detail, rear = false) {
  ctx.fillStyle = rear && C.custom && C.front !== C.rear ? C.rear : detail ? paint.paw : paint.socks;
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw * 0.82;
  ctx.beginPath(); catPawPath(x, y); ctx.fill(); ctx.stroke();
  if (detail) {
    ctx.strokeStyle = C.custom && C.front === makerFur.Black ? "#82798B" : "rgba(47,28,66,0.40)"; ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(x - 2.9, y + 4.5); ctx.quadraticCurveTo(x - 3.3, y + 3, x - 2.5, y + 1.65);
    ctx.moveTo(x + 2.9, y + 4.5); ctx.quadraticCurveTo(x + 3.3, y + 3, x + 2.5, y + 1.65); ctx.stroke();
    ctx.strokeStyle = C.dark; ctx.lineWidth = lw * 0.82;
  }
}

// Fold the hind feet under the haunch when she sits. In flight they trail
// the push, then stay tucked a little longer than the front feet on landing.
function catHindLegs(C, paint, o, lw, detail) {
  const dir = o.direction || 1, push = o.pushOff || 0, land = o.rearLanding || 0;
  const amount = Math.max(push, land);
  if (!amount) return;
  for (let d = -1; d <= 1; d += 2) {
    const hip = -dir * 14 + d * 7;
    const print = o.hindPrints?.[d];
    const x = print ? lerp(hip, print.x, land) : hip - dir * (7 * push + 8 * land);
    const y = print ? lerp(24, print.y, land) : 24 + 11 * (push + land);
    const size = amount * (d === dir ? 0.72 : 0.84);
    ctx.beginPath(); ctx.moveTo(hip, 14);
    ctx.quadraticCurveTo(hip - dir * (5 + land * 5), y - 3, x, y);
    ctx.strokeStyle = C.dark; ctx.lineWidth = 15 * amount; ctx.stroke();
    ctx.strokeStyle = C.fur; ctx.lineWidth = 11 * amount; ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size); ctx.translate(0, -35);
    catPaw(C, paint, 0, 35, lw, detail, true);
    ctx.restore();
  }
}

function catChestEdge(x, y) {
  ctx.moveTo(x - 12, y - 5);
  ctx.quadraticCurveTo(x, y + 5, x + 12, y - 5);
}
// Slide the shoulder blade (or hip) under the fur. Constrain the angle
// at the root, never by shortening a planted foot's world-space reach.
const CAT_FAR_HIDE = .86;
function catWalkLeg(C, paint, o, d, rear, lw, detail) {
  const foot = o.paws[(rear ? 2 : 0) + (d > 0 ? 1 : 0)];
  const { x, y, lift, flat } = foot, dir = o.direction, walk = o.stride;
  const far = d !== dir, side = o.side;
  // In depth both front mittens lead and the belly hides the hocks.
  const profile = side > 0.5;
  if (rear && !profile) return;
  const anchor = dir * (rear ? -14.5 : 14.5) * side + (o.shift || 0) + d * 9 * (1 - side);
  const roll = (rear ? -1 : 1) * d * Math.sin(o.phase) * 0.8;
  const dy = Math.min(18, Math.max(6, y - 21 - o.bob * 1.6 - roll));
  const limit = dy * (lift ? 0.54 : 0.44);
  const dx = Math.max(-limit, Math.min(limit, (x - anchor) * 0.33));
  const size = lerp(1, foot.scale * (far ? 1 - 0.18 * side : 0.96), walk);
  ctx.save();
  if (rear && !far && walk < 1) {
    // The hock descends behind the curved hem. Reveal a full-size sock
    // from below, then clear the mask before the first loaded stride.
    const edge = 39 - 11 * catEase(walk - .09, .75) - 27 * catEase(walk - .84, .16);
    ctx.beginPath(); ctx.moveTo(x - 16, edge - 4);
    ctx.quadraticCurveTo(x, edge + 4, x + 16, edge - 4);
    ctx.lineTo(x + 16, 60); ctx.lineTo(x - 16, 60); ctx.closePath(); ctx.clip();
  }
  let hem;
  if (far && profile) {
    // Slide the far mitten under the chest. Swap layers only when the
    // visible window has closed, then admit the inside edge below the flank.
    const inset = catEase(walk, CAT_FAR_HIDE);
    const behind = rear || walk >= CAT_FAR_HIDE;
    if (behind) {
      const top = rear ? -40 : 31 - 71 * catEase(walk - CAT_FAR_HIDE, 1 - CAT_FAR_HIDE);
      ctx.beginPath(); ctx.rect(-60 + 39 * inset, top, 120 - 78 * inset, 31 - top); ctx.clip();
    } else {
      // Curl the chest over the far sock. The opening closes from the
      // middle out, leaving a rounded edge and the knit seam on top.
      // First follow the wrist, then meet the lower chest at y=33.
      // During a room pivot keep the loaded sock visible under the bib
      // until the other foot has taken the weight.
      const fold = y - 7 + 14 * catEase(walk + .035, .63);
      hem = lerp(fold, 33, catEase(walk - .22, .22)) + 6 * catEase(walk - .44, CAT_FAR_HIDE - .44);
      if (o.turnStep) hem = lerp(hem, y - 6, o.turnStep);
      ctx.beginPath(); catChestEdge(x, hem);
      ctx.lineTo(x + 12, 60); ctx.lineTo(x - 12, 60); ctx.closePath(); ctx.clip();
    }
  }
  if (walk) catForeleg(C, x - dx * walk, y - dy * walk,
    Math.atan2(dy, dx), Math.hypot(dx, dy), walk, dir * (rear ? -0.44 : 0.44), lw, 0, paint);
  const seam = hem != null && hem < y + 4 * size;
  if (seam) ctx.save();
  if (!rear && !(far && profile && walk >= CAT_FAR_HIDE) && !(hem > y))
    catTouchPaw(o, d, x, y, dir * lift * .11, size * (1 + .045 * flat), size * (1 - .065 * flat));
  catPawMask(x, y, dir * lift * .11, size * (1 + .045 * flat), size * (1 - .065 * flat));
  ctx.translate(x, y); ctx.rotate(dir * lift * 0.11);
  ctx.scale(size * (1 + 0.045 * flat), size * (1 - 0.065 * flat));
  ctx.translate(0, -35);
  catPaw(C, paint, 0, 35, lw, detail && !far, rear);
  if (seam) {
    ctx.restore();
    ctx.beginPath(); catPawPath(x, y); ctx.clip();
    ctx.beginPath(); catChestEdge(x, hem);
    ctx.strokeStyle = o.neck === "sweater" ? "#8A2039" : C.dark;
    ctx.lineWidth = 1.4 * lw; ctx.stroke();
  }
  ctx.restore();
}

// Lower the belly between the two pairs of feet. Counter-rotate the hips
// and chest around the spine while keeping the sweater on the shoulders.
// How far the chest leans over the hips when she stands up at the post.
const CAT_LEAN = .34;
function catTorso(C, shape, hip, paint, w, breathe, lw, detail, o) {
  const walk = o.stride || 0, dir = o.direction || 1, stand = o.stand || 0;
  if (stand) {
    // Unfold from the hips. The sweater follows the same chest as the coat.
    ctx.save();
    ctx.translate(0, 37);
    ctx.transform(1, 0, -dir * CAT_LEAN * stand, 1 + 0.80 * stand, 0, 0);
    ctx.translate(0, -37);
  }
  if (walk) {
    const roll = walk * Math.sin(o.phase) * 0.026;
    const squash = 0.025 * Math.max(0, o.bob);
    ctx.save();
    ctx.transform(1 + 0.14 * walk * o.side, roll, 0, 1 - 0.10 * walk - squash,
      0, 1.65 * o.bob + 17 * squash);
  }
  // Rotate the chest about the pelvic pivot while the hips catch up.
  const twist = o.twist || 0;
  if (twist) {
    ctx.save();
    ctx.transform(1, -.032 * twist, -.18 * twist, 1, 4.86 * twist, 0);
  }
  catBody(C, hip, paint, w, breathe, lw, detail, dir * (6 * walk * (o.side || 0) + 6 * stand) + 3 * twist, o.mirrored);
  if (CAT_ATTACH[o.neck]?.layer === "torso") catSweater(shape, w, detail, o, breathe, paint.d);
  if (twist) ctx.restore();
  if (walk) ctx.restore();
  if (stand) {
    ctx.restore();
    for (let d = -1; d <= 1; d += 2) {
      catPawMask(d * 9, 35, 0, stand, stand);
      ctx.save(); ctx.translate(d * 9, 35); ctx.scale(stand, stand); ctx.translate(0, -35);
      catPaw(C, paint, 0, 35, lw, detail, true);
      ctx.restore();
    }
  }
}

// Rounded shoulder, curved elbow and a narrow wrist tucked inside the mitten.
// Work along the shoulder-to-paw axis, with the normal pointing out of the leg.
function catForeleg(C, x, y, angle, length, bend, d, lw, sleeve, paint) {
  const root = 9.5 - 1.60 * sleeve, wrist = 6.75;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(bend, bend);
  ctx.beginPath();
  ctx.moveTo(0, -root);
  ctx.quadraticCurveTo(length * 0.5, -root + d * 3, length, -wrist);
  ctx.lineTo(length, wrist);
  ctx.quadraticCurveTo(length * 0.5, root + d * 3, 0, root);
  ctx.bezierCurveTo(-10, root, -10, -root, 0, -root);
  ctx.closePath();
  ctx.fillStyle = C.mark === "bean" ? C.light : paint.leg;
  ctx.fill();
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw * 0.74; ctx.stroke();
  if (sleeve) {
    ctx.clip();
    const cuff = CAT_ATTACH.cuff, edge = Math.min(length * .46, 6);
    ctx.translate(cuff.x, cuff.y);
    ctx.globalAlpha *= sleeve;
    ctx.fillStyle = catCloth(paint.d).sleeve; ctx.fillRect(-10, -12, 10 + edge, 24);
    ctx.beginPath(); ctx.moveTo(edge, -12); ctx.quadraticCurveTo(edge + 2.5, 0, edge, 12);
    ctx.strokeStyle = "#8A2039"; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.strokeStyle = "#FFF7E5"; ctx.lineWidth = 2.2; ctx.stroke();
  }
  ctx.restore();
}

// The raised arm is one limb: a round shoulder on the ribs, a soft elbow that
// hangs a little, and a wrist that narrows into the mitten. Lit from above.
let armCap = 1;
const ARM_STEPS = 12, armSide = new Float32Array(4 * (ARM_STEPS + 1));
function catArmPath(from, to, grow) {
  const at = i => i * 4;
  ctx.beginPath();
  for (let i = from; i <= to; i++) {
    const j = at(i); ctx.lineTo(armSide[j] + armSide[j + 2] * grow, armSide[j + 1] + armSide[j + 3] * grow);
  }
  for (let i = to; i >= from; i--) {
    const j = at(i); ctx.lineTo(armSide[j] - armSide[j + 2] * grow, armSide[j + 1] - armSide[j + 3] * grow);
  }
  if (!from) {
    // Go around the back of the shoulder, whichever side is on top.
    const nx = armSide[2] * grow, ny = armSide[3] * grow;
    for (let i = 1; i < 8; i++) {
      const a = Math.PI * i / 8, c = -Math.cos(a), q = Math.sin(a) * armCap;
      ctx.lineTo(armSide[0] + nx * c + ny * q, armSide[1] + ny * c - nx * q);
    }
  }
  ctx.closePath();
}
function catArm(C, x0, y0, x1, y1, x2, y2, open, lw, sleeve, paint) {
  // Keep the light on the upper edge whichever way she reaches.
  const up = x2 >= x0 ? -1 : 1;
  for (let i = 0; i <= ARM_STEPS; i++) {
    const u = i / ARM_STEPS, v = 1 - u, j = i * 4;
    let tx = v * (x1 - x0) + u * (x2 - x1), ty = v * (y1 - y0) + u * (y2 - y1);
    const n = Math.hypot(tx, ty) || 1, r = open * (u < .3 ? 8.6 : lerp(8.6, 6.1, catEase(u - .3, .7)));
    armSide[j] = v * v * x0 + 2 * v * u * x1 + u * u * x2;
    armSide[j + 1] = v * v * y0 + 2 * v * u * y1 + u * u * y2;
    armSide[j + 2] = ty / n * r * up; armSide[j + 3] = -tx / n * r * up;
  }
  armCap = up;
  const shape = () => catArmPath(0, ARM_STEPS, 1);
  const fur = C.mark === "bean" ? C.light : C.fur;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "butt";
  const alpha = ctx.globalAlpha;
  shape(); ctx.strokeStyle = C.dark; ctx.lineWidth = lw * 1.48; ctx.stroke();
  if (sleeve) { ctx.globalAlpha = alpha * sleeve; ctx.strokeStyle = "#8A2039"; ctx.stroke(); ctx.globalAlpha = alpha; }
  ctx.fillStyle = fur; ctx.fill();
  if (sleeve) { ctx.globalAlpha = alpha * sleeve; ctx.fillStyle = "#E32B41"; ctx.fill(); ctx.globalAlpha = alpha; }
  if (sleeve) {
    // Bare fur starts past the cuff, just before the wrist.
    const cuff = 8;
    ctx.globalAlpha = alpha * sleeve;
    catArmPath(cuff, ARM_STEPS, 1); ctx.strokeStyle = C.dark; ctx.lineWidth = lw * 1.48; ctx.stroke();
    ctx.fillStyle = fur; ctx.fill();
    catArmPath(cuff - 1, cuff, 1.12);
    ctx.strokeStyle = "#8A2039"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "#FFF7E5"; ctx.fill();
    ctx.globalAlpha = alpha;
  }
  // Round the form with a soft light and a soft shade inside the outline.
  shape(); ctx.clip();
  for (let side = -1; side <= 1; side += 2) for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let i = 0; i <= ARM_STEPS; i++) {
      const j = i * 4; ctx.lineTo(armSide[j] + side * armSide[j + 2], armSide[j + 1] + side * armSide[j + 3]);
    }
    ctx.lineWidth = (2.6 + 2.6 * k) * open;
    ctx.strokeStyle = side < 0 ? "rgba(255,255,255,.075)" : "rgba(28,12,44,.10)"; ctx.stroke();
  }
  ctx.restore();
}

// Shared with the ledge solver at full extension.
function catReachX(d, dir, reach, knit) {
  return d * (11 + 7.3 * knit) + 14 * reach * dir;
}

// Each paw stays in its original paint coordinates. The shoulder travels
// with the chest, while the elbow folds outward as that foot leaves the floor.
function catLeg(C, paint, o, d, lw, detail, w) {
  const seated = catEase(w - 0.6, 0.4);
  if (o.stride && o.paws) return catWalkLeg(C, paint, o, d, false, lw, detail);
  const dir = o.direction || 1, pitch = o.pitch || 0;
  const knead = (d < 0 ? o.kneadL : o.kneadR) || 0;
  const lift = (d === (o.pawSide || -1) ? o.pawLift || 0 : 0) + Math.max(0, -knead) * 0.53;
  const tuck = o.tuck || 0, stretch = o.stretch || 0, reach = o.reach || 0;
  // The airborne reach opens the sleeves. During a press the loaded
  // wrist stays over its print, and the opposite wrist lifts independently.
  const knit = o.neck === "sweater" ? Math.max(tuck, reach) : 0;
  let x = catReachX(d, dir, reach, knit) + d * (lift * 2 - tuck * 3) + 35 * pitch + 20 * stretch * dir;
  let y = 35 - 11 * lift - 7 * tuck + 2.4 * stretch + 1.6 * knead - pitch * x + 4.4 * (o.landing || 0);
  const stand = o.stand || 0;
  const target = o.contact && (o.contact.side === d ? o.contact : o.contact[d]);
  const contact = target ? target.amount : 0;
  if (contact) {
    // Reach around the cheek before sliding up the post.
    x = lerp(x, target.x, stand ? 1 - (1 - contact) ** 3 : contact);
    y = lerp(y, target.y, contact) - (target.lift || 0);
  }
  x = lerp(-13 + d * 8, d * 11, w) + (x - d * 11) * seated;
  y = lerp(20 - d, 35, w) + (y - 35) * seated;
  // A ledge print constrains the existing reach without adding a second
  // reaching gesture or raising the shoulder over the sweater.
  const gesture = target?.ledge ? 0 : contact;
  const bend = seated * Math.max(lift, tuck, stretch, reach, Math.abs(knead), gesture, stand);
  const curl = target?.curl || 0;
  const angle = seated * (-pitch - dir * 0.12 * stretch + d * lift * 0.23 + stand * dir * (0.25 + 0.34 * curl));
  const size = 1 - 0.12 * stand;
  const mitten = Math.max(stand, gesture, reach, lift, stretch);
  const sx = size * (1 + .07 * knead), sy = size * (1 - .08 * knead + .35 * mitten);
  if (stretch && o.floorY != null) {
    // Project the rounded toe and its outline onto the screen vertical
    // before solving the elbow. Preserve forward reach and the room clip.
    const { b, d: down, f } = ctx.getTransform();
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const bottom = Math.hypot((b * cos + down * sin) * sx * (8 + .41 * lw),
      (down * cos - b * sin) * sy * (6 + .41 * lw));
    if (down > 0) y = Math.min(y, (o.floorY - f - b * x - bottom) / down);
  }
  if (bend) {
    // The scratch target rounds the flank early. Unfold the wrist while
    // it is still under the chest, before the mitten clears the silhouette.
    const unfold = catEase(bend, stand ? .14 : .82);
    let shoulder = lerp(d * (12 + 6.8 * knit) + (o.shift || 0) + dir * (8 * stretch + 5 * reach)
      + d * 5 * gesture, dir * 21 + d * 5, stand);
    let shoulderY = lerp(22 + stretch * 3 - 5 * gesture + 1.3 * knead, -14, stand);
    if (contact && target.planted) {
      // Roll the shoulder forward with the chest. Keep a little bend
      // even at full contact, before applying the universal hard limit.
      const distance = Math.hypot(x - shoulder, y - shoulderY), slack = 20 + 5 * stand;
      if (distance > slack) {
        const roll = (1 - slack / distance) * contact;
        shoulder += (x - shoulder) * roll;
        shoulderY += (y - shoulderY) * roll;
      }
    }
    // Bound the actual joint, including planted feet and arbitrary touch targets.
    // Stop at the limit even when the target is outside the room.
    const dx = x - shoulder, dy = y - shoulderY, length = Math.hypot(dx, dy);
    const limit = 22 + 5 * stand, k = length > limit ? limit / length : 1;
    x = shoulder + dx * k; y = shoulderY + dy * k;
    const knitted = o.neck === "sweater" ? unfold * (o.neckAlpha ?? 1) : 0;
    if (stand) {
      // Root the arm on the rib cage, not on the moving end of the reach.
      const rx = lerp(shoulder, dir * 16 + d * 5, stand), ry = lerp(shoulderY, -5, stand);
      catArm(C, lerp(x, rx, unfold), lerp(y, ry, unfold), lerp(x, shoulder, unfold),
        lerp(y, shoulderY + 5 * stand, unfold), x, y, unfold, lw, knitted, paint);
    } else if (length) catForeleg(C, lerp(x, shoulder, unfold), lerp(y, shoulderY, unfold),
      Math.atan2(dy, dx), length * k, unfold, d, lw, knitted, paint);
  }
  ctx.save(); ctx.translate(x, y);
  ctx.rotate(angle);
  catTouchPaw(o, d, x, y, angle, sx, sy);
  catPawMask(x, y, angle, sx, sy);
  ctx.scale(sx, sy);
  ctx.translate(0, -35);
  catPaw(C, paint, 0, 35, lw, detail);
  ctx.restore();
}

function catPaws(C, paint, w, lw, detail, o, touch) {
  const alpha = ctx.globalAlpha;
  if (!detail && w < 0.4) ctx.globalAlpha *= w / 0.4;
  // The far shoulder passes behind the near mitten at the scratching post.
  const near = o && o.stand ? -(o.direction || 1) : 1;
  for (let d = -1; d <= 1; d += 2) {
    if (o?.groom && d < 0) continue;
    if (o && w > 0.6) catLeg(C, paint, o, d * near, lw, detail, w);
    else {
      const x = lerp(-13 + d * 8, d * 11, w), y = lerp(20 - d, 35, w);
      catTouchPaw(touch, d, x, y, 0, 1, 1);
      catPawMask(x, y);
      catPaw(C, paint, x, y, lw, detail);
    }
  }
  ctx.globalAlpha = alpha;
}

// The ears flow into the cheeks, with no seam across the forehead.
function catHead(ctx, x, h, r, sad, fluffy, rx, rh) {
  ctx.beginPath?.(); // also accepts a fresh Path2D for picking
  ctx.moveTo(-10, -24);
  ctx.bezierCurveTo(-5, -26, 5, -26, 10, -24);
  if (sad) {
    ctx.bezierCurveTo(25, -23, 36, -18, 37, -8);
    ctx.quadraticCurveTo(37, -3, r - 1, -5);
  } else {
    ctx.bezierCurveTo(14, -28, rx - 6, -rh, rx, -rh);
    ctx.bezierCurveTo(rx + 7, -rh, r - 2, -21, r - 3, -10);
  }
  ctx.bezierCurveTo(r - 1, -5, r, -2, r, 4);
  if (fluffy) {
    ctx.quadraticCurveTo(r + 5, 10, r - 1, 10);
    ctx.quadraticCurveTo(r + 1, 15, r - 5, 16);
  }
  ctx.bezierCurveTo(r - (fluffy ? 8 : 0), 21, 17, 25, 0, 25);
  ctx.bezierCurveTo(-17, 25, -r + (fluffy ? 8 : 0), 21, fluffy ? 5 - r : -r, fluffy ? 16 : 4);
  if (fluffy) {
    ctx.quadraticCurveTo(-r - 1, 15, 1 - r, 10);
    ctx.quadraticCurveTo(-r - 5, 10, -r, 4);
  }
  ctx.bezierCurveTo(-r, -2, 1 - r, -5, (sad ? 1 : 3) - r, sad ? -5 : -10);
  if (sad) {
    ctx.quadraticCurveTo(-37, -3, -37, -8);
    ctx.bezierCurveTo(-36, -18, -25, -23, -10, -24);
  } else {
    ctx.bezierCurveTo(3 - r, -20, -x - 5, -h, -x, -h);
    ctx.bezierCurveTo(3 - x, -h, -15, -28, -10, -24);
  }
  ctx.closePath();
}

function catEars(ctx, C, lx, lh, r, sad, detail, rx, rh) {
  for (let d = -1; d <= 1; d += 2) {
    const x = d > 0 ? rx : lx, h = d > 0 ? rh : lh;
    const patch = C.mark === "patch" && d > 0;
    if (!sad && (C.ear || patch)) {
      ctx.fillStyle = patch ? "#FFCB7A" : C.ear;
      ctx.beginPath(); ctx.moveTo(d * 8, -26);
      ctx.lineTo(d * x, -48); ctx.lineTo(d * 35, -40); ctx.lineTo(d * 34, -5);
      ctx.quadraticCurveTo(d * 27, -21, d * 8, -23); ctx.fill();
    }
    ctx.fillStyle = C.earIn || "#FFA2B2";
    ctx.beginPath();
    if (sad) {
      ctx.moveTo(d * 24, -17); ctx.quadraticCurveTo(d * 33, -14, d * 33, -8);
      ctx.quadraticCurveTo(d * 28, -10, d * 24, -17);
    } else {
      ctx.moveTo(d * 15, -23);
      ctx.quadraticCurveTo(d * (x - 2), 5 - h, d * x, 5 - h);
      ctx.quadraticCurveTo(d * (r - 7), 5 - h, d * (r - 7), -14);
      ctx.quadraticCurveTo(d * 22, -20, d * 15, -23);
    }
    ctx.closePath(); ctx.fill();
    if (detail && !sad) {
      ctx.fillStyle = "rgba(191,54,94,0.34)";
      ctx.beginPath(); ctx.moveTo(d * 15, -23);
      ctx.quadraticCurveTo(d * (x - 2), 5 - h, d * x, 5 - h);
      ctx.quadraticCurveTo(d * (x + 1), 10 - h, d * 15, -23); ctx.fill();
    }
  }
}

function catMarkings(ctx, C, r, muzzle, paint) {
  const mk = C.mark;
  if (mk === "tabby" || mk === "tabbytux") {
    ctx.fillStyle = C.stripe || C.dark;
    ctx.beginPath();
    ctx.moveTo(-3.3, -27); ctx.bezierCurveTo(-3, -8, 3, -8, 3.3, -27);
    for (let d = -1; d <= 1; d += 2) {
      ctx.moveTo(d * 6, -27); ctx.bezierCurveTo(d * 5, -11, d * 10, -10, d * 12, -26);
      ctx.moveTo(d * r, -7); ctx.quadraticCurveTo(d * (r - 15), -1, d * (r + 1), -1);
      ctx.moveTo(d * (r + 1), 1); ctx.quadraticCurveTo(d * (r - 11), 4, d * (r + 1), 6);
    }
    ctx.fill();
  } else if (mk === "calico") {
    // The white blaze bends around a charcoal eye patch and a shorter ginger cap.
    ctx.fillStyle = C.tip === paint.tipInk ? paint.charcoal : C.tip;
    ctx.beginPath(); ctx.moveTo(-45, -46); ctx.lineTo(-2, -46);
    ctx.bezierCurveTo(-4, -26, -10, -19, -5, -10);
    ctx.bezierCurveTo(0, -1, -4, 11, -15, 11);
    ctx.bezierCurveTo(-23, 12, -22, 4, -30, 4);
    ctx.quadraticCurveTo(-38, 3, -45, -4); ctx.fill();
    ctx.fillStyle = C.tail === paint.tailInk ? paint.ginger : C.tail;
    ctx.beginPath(); ctx.moveTo(45, -46); ctx.lineTo(4, -46);
    ctx.bezierCurveTo(11, -24, 0, -15, 8, -10);
    ctx.bezierCurveTo(13, -7, 19, -11, 22, -3);
    ctx.bezierCurveTo(25, 4, 33, 5, 45, -1); ctx.fill();
  } else if (mk === "patch") {
    ctx.fillStyle = paint.patch;
    ctx.beginPath(); ctx.moveTo(10, -26); ctx.bezierCurveTo(-1, -8, 15, 9, 36, -4);
    ctx.lineTo(33, -28); ctx.closePath(); ctx.fill();
    return;
  } else if (mk === "sparkle") {
    ctx.fillStyle = C.light; twinkle(0, -14, 6.2, ctx); twinkle(8, -17, 2.1, ctx);
  }
  if (C.custom && mk !== "tux") {
    makerMask(ctx, C);
    return;
  }
  ctx.fillStyle = muzzle;
  ctx.beginPath();
  if (mk === "bean") {
    // The cap dips under each eye. A rounded blaze joins the two white cheeks.
    ctx.moveTo(-r - 1, -0.5);
    ctx.bezierCurveTo(-22, 0.5, -19, 8, -12, 7);
    ctx.bezierCurveTo(-4, 6, -7, -16, 0.5, -16);
    ctx.bezierCurveTo(7, -16, 4, 6, 12, 7);
    ctx.bezierCurveTo(19, 8, 23, 0.5, r + 1, -0.5);
    ctx.lineTo(r + 1, 27); ctx.lineTo(-r - 1, 27); ctx.closePath(); ctx.fill();
    return;
  } else if (mk === "tux") {
    ctx.moveTo(-9, 8.8);
    ctx.bezierCurveTo(-3.4, 9.6, -3.9, -18, -0.5, -18);
    ctx.bezierCurveTo(3, -18, 3.4, 9.6, 9, 8.8);
  } else {
    ctx.moveTo(-9, 8.8); ctx.quadraticCurveTo(0, mk === "tabbytux" ? -1 : 3, 9, 8.8);
  }
  const wide = mk === "tux" || mk === "tabbytux" || mk === "points";
  if (wide) {
    ctx.bezierCurveTo(21, 6.8, 24, 22, 13, 27);
    ctx.lineTo(-13, 27);
    ctx.bezierCurveTo(-24, 22, -21, 6.8, -9, 8.8);
  } else {
    ctx.bezierCurveTo(21, 6, 18, 22, 0, 22);
    ctx.bezierCurveTo(-18, 22, -21, 6, -9, 8.8);
  }
  ctx.closePath(); ctx.fill();
}

function catFace(ctx, C, paint, r, w, o, sad, lw, detail, brush = catGameBrush) {
  const { oval } = brush;
  const bean = C.mark === "bean";
  const awake = o.peekEyes || clamp01((w - 0.4) / 0.4);
  const smile = awake && !sad ? awake * clamp01(o.smile ?? (o.happy ? 1 : 0)) : 0;
  const open = awake * (1 - Math.max(smile, clamp01(o.blink || 0)));
  // Keep the iris clear of the lid on the companion's lingering squints.
  const lidWeight = o.pupil ? 1 - catEase(open - .24, .12) : open ? 1 - catEase(open - 0.11, 0.25) : 1;
  const shine = open ? catEase(open - 0.32, 0.43) : 0;
  for (let d = -1; d <= 1; d += 2) {
    const lid = C.mark === "calico" && d === (o.mirrored ? 1 : -1) ? C.light : C.lid || C.face;
    ctx.save();
    ctx.translate(d * (r - 10), 10.5);
    ctx.scale(1, 0.6);
<<<<<<< HEAD
    if (C.cheeks !== false) { ctx.fillStyle = paint.blush; ctx.fillRect(-8, -8, 16, 16); }
=======
    if (!C.custom || C.cheeks) { ctx.fillStyle = paint.blush; ctx.fillRect(-8, -8, 16, 16); }
>>>>>>> codex-maker
    ctx.restore();
    if (detail) {
      const lag = !S.calm && o.follow?.whisker;
      if (lag) {
        ctx.save(); ctx.translate(d * (r - 5), 10); ctx.rotate(lag); ctx.translate(-d * (r - 5), -10);
      }
      ctx.lineWidth = 1.1; ctx.strokeStyle = C.dark;
      ctx.beginPath(); ctx.moveTo(d * (r - 5), 8); ctx.lineTo(d * (r + 2.7), 6);
      ctx.moveTo(d * (r - 6), 12); ctx.lineTo(d * (r + 1.5), 14); ctx.stroke();
      if (lag) ctx.restore();
    }
    const x = d * 13.6;
    const alpha = ctx.globalAlpha;
    if (lidWeight) {
      if (lidWeight < 1) ctx.globalAlpha = alpha * lidWeight;
      ctx.strokeStyle = lid; ctx.lineWidth = lw * 0.97;
      ctx.beginPath();
      const edge = 0.4 + 3.6 * smile, arch = 4.8 - 7.5 * smile;
      ctx.moveTo(x - 5.2, edge);
      ctx.bezierCurveTo(x - 3, arch, x + 3, arch, x + 5.2, edge);
<<<<<<< HEAD
      if (C.rim) brush.rim();
      ctx.stroke();
=======
      makerRim(ctx, C.rim); ctx.stroke();
>>>>>>> codex-maker
      if (lidWeight < 1) ctx.globalAlpha = alpha;
    }
    if (lidWeight < 1) {
      if (lidWeight) ctx.globalAlpha = alpha * (1 - lidWeight);
      if (sad) {
        ctx.strokeStyle = lid; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(d * 9, -7); ctx.quadraticCurveTo(d * 11, -5, d * 15, -5); ctx.stroke();
      }
      const look = o.neckJoint ? o.neckJoint.eyes : o.look || 0;
      ctx.save(); ctx.translate(x + look * 1.25, sad ? 5 : 2.5 + (o.gazeY || 0));
      ctx.scale(1 - 0.24 * Math.max(0, d * (o.yaw || 0)), open);
<<<<<<< HEAD
      oval(0, 0, 6.2, 7.2); ctx.fillStyle = d > 0 && paint.otherIris || paint.iris; ctx.fill();
      ctx.lineWidth = 0.95; ctx.strokeStyle = C.face; if (C.rim) brush.rim(1.1); ctx.stroke();
=======
      oval(0, 0, 6.2, 7.2); ctx.fillStyle = C.otherEye && d === (o.mirrored ? -1 : 1) ? paint.otherIris : paint.iris; ctx.fill();
      ctx.lineWidth = 0.95; ctx.strokeStyle = C.face; makerRim(ctx, C.rim, 1.1); ctx.stroke();
>>>>>>> codex-maker
      if (C.eye) {
        oval(-d * 0.25 + look * 1.3, -0.45, 3.65 * (o.pupil || 1), 5 * (o.pupil || 1)); ctx.fillStyle = !C.custom && (bean || C.mark === "tux") ? C.dark : C.face; ctx.fill();
      }
      if (shine) {
        if (shine < 1) ctx.globalAlpha *= shine;
        ctx.fillStyle = "#FFFFFF";
        oval(-1.95, -3.1, 2.25, 2.25); ctx.fill();
        if (detail) { oval(2.2, 2, 0.92, 0.92); ctx.fill(); }
      }
      ctx.restore();
      if (lidWeight) ctx.globalAlpha = alpha;
    }
  }

  // A quiet contented smile stays closed. Blinking leaves the mouth alone.
  if (bean) { ctx.save(); ctx.translate(0, 2.5); }
  ctx.lineWidth = lw * 0.63; ctx.strokeStyle = C.face;
<<<<<<< HEAD
  if (C.freckle) { oval(-9, 11.7, 1.6, 1.5); if (C.mouthRim) brush.rim(0); ctx.fillStyle = C.face; ctx.fill(); }
=======
  if (C.freckle) {
    oval(o.mirrored ? 9 : -9, 11.7, 1.6, 1.5);
    makerRim(ctx, C.mouthRim, 0); ctx.fillStyle = C.face; ctx.fill();
  }
>>>>>>> codex-maker
  if (sad) {
    ctx.beginPath(); ctx.moveTo(-3, 14); ctx.quadraticCurveTo(0, 11, 3, 14); makerRim(ctx, C.mouthRim); ctx.stroke();
  } else {
    const content = o.content ?? (o.mood === "content" ? 1 : 0);
    const mouth = awake && catEase(awake - 0.32, 0.53) * (1 - content * (1 - (o.pupil ? smile ** 3 : smile)));
    if (C.mouthRim && mouth) {
      ctx.beginPath(); ctx.moveTo(-6.3, 10.8); ctx.quadraticCurveTo(-4, 14.8, 0, 10.3);
      ctx.quadraticCurveTo(4, 14.8, 6.3, 10.8); makerRim(ctx, true);
    }
    if (mouth) {
      // Stretch the same mouth and tongue with the jaw, in face coordinates.
      const yawn = o.yawn || 0, alpha = ctx.globalAlpha;
      ctx.globalAlpha *= mouth;
      const width = 4 + 1.5 * yawn, bottom = lerp(18 + 2 * smile, 23, yawn);
      ctx.fillStyle = "#7E3048";
      ctx.beginPath(); ctx.moveTo(-width, 12); ctx.lineTo(0, 10.4); ctx.lineTo(width, 12);
      ctx.bezierCurveTo(width, bottom, -width, bottom, -width, 12);
      ctx.closePath(); makerRim(ctx, C.mouthRim); ctx.fill(); ctx.stroke();
      if (detail) {
        ctx.fillStyle = "#FF879B";
        oval(0, lerp(14.5 + 1.1 * smile, 17.8, yawn), 2.55 + 0.65 * yawn, 1 + 0.5 * smile + 0.4 * yawn); ctx.fill();
      }
      ctx.globalAlpha = alpha;
    }
    ctx.beginPath(); ctx.moveTo(-6.3, 10.8); ctx.quadraticCurveTo(-4, 14.8, 0, 10.3);
<<<<<<< HEAD
    ctx.quadraticCurveTo(4, 14.8, 6.3, 10.8); if (C.mouthRim) brush.rim(); ctx.stroke();
=======
    ctx.quadraticCurveTo(4, 14.8, 6.3, 10.8);
    if (!mouth) makerRim(ctx, C.mouthRim);
    ctx.stroke();
>>>>>>> codex-maker
  }
  if (bean) {
    ctx.restore();
    if (o.nose) { ctx.save(); ctx.translate(o.nose, 0); }
    // Black nose and a little off-centre ink spot on the upper lip.
    ctx.fillStyle = C.dark;
    ctx.beginPath(); ctx.moveTo(0, 8.5);
    ctx.bezierCurveTo(-1.3, 8.5, -5.3, 4.3, -2, 4.2);
    ctx.quadraticCurveTo(0, 3.8, 2, 4.2);
    ctx.bezierCurveTo(5.3, 4.3, 1.3, 8.5, 0, 8.5); ctx.fill();
    const side = o.mirrored ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(0, 9.3);
    ctx.bezierCurveTo(side * 2.3, 6.7, side * 5.6, 9.4, side * 7, 9.1);
    ctx.bezierCurveTo(side * 7.5, 12.9, side * 1.3, 12.4, 0, 9.3); ctx.fill();
    if (detail) {
      ctx.fillStyle = "#737182"; oval(-1.2, 5.3, 0.85, 0.4, -0.2); ctx.fill();
    }
    if (o.nose) ctx.restore();
    return;
  }
  if (o.nose) { ctx.save(); ctx.translate(o.nose, 0); }
<<<<<<< HEAD
  ctx.fillStyle = C.nose || "#EE7589";
  ctx.beginPath(); ctx.moveTo(0, 10.7);
  ctx.bezierCurveTo(-1, 10.7, -4.4, 7, -1.8, 7);
  ctx.quadraticCurveTo(0, 6.7, 1.8, 7);
  ctx.bezierCurveTo(4.4, 7, 1, 10.7, 0, 10.7); if (C.mouthRim) brush.rim(); ctx.fill();
=======
  ctx.fillStyle = C.nose;
  ctx.beginPath(); ctx.moveTo(0, 10.7);
  ctx.bezierCurveTo(-1, 10.7, -4.4, 7, -1.8, 7);
  ctx.quadraticCurveTo(0, 6.7, 1.8, 7);
  ctx.bezierCurveTo(4.4, 7, 1, 10.7, 0, 10.7);
  if (C.custom) {
    ctx.lineWidth = 1.25; makerRim(ctx, C.mouthRim); ctx.stroke();
  }
  ctx.fill();
>>>>>>> codex-maker
  if (detail) {
    ctx.fillStyle = "#FFC7CA"; oval(-0.95, 8, 0.7, 0.36, -0.25); ctx.fill();
  }
  if (o.nose) ctx.restore();
}

// Distance from the face centre to the top of the tallest hats, including trim.
const CAT_HAT_HEIGHT = { frog: 43, bee: 46, berry: 48, mask: 36, egg: 38, party: 53, wizard: 52, tophat: 48, beanie: 45, santa: 47 };

// Ease from rest to rest, or out and back, over a fixed number of seconds.
const CAT_TAIL_LAG = 0.12;
const catSine = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u));
function catArc(t, duration) {
  const u = clamp01(t / duration);
  return 4 * u * (1 - u);
}
function catEase(t, duration) {
  const u = clamp01(t / duration);
  return u * u * (3 - 2 * u);
}
function catPulse(t, duration) {
  return t <= 0 || t >= duration ? 0 : 0.5 - 0.5 * Math.cos(t * (2 * Math.PI / duration));
}

// Fixed-rate mount samples in cat units. Only the update owns the spring
// history. No canvas, viewport scale, random input or per-tick objects.
const CAT_DT = 1 / 120;
function catFollow() {
  return { ready: false, active: false, hero: null, hatId: null, neckId: null, room: null, remainder: 0, x: 0, y: 0, vx: 0, vy: 0, turn: 0,
    hat: 0, neck: 0, left: 0, right: 0, whisker: 0, speed: new Float64Array(5) };
}
function resetFollow(q) {
  q.ready = false;
  q.x = q.y = q.turn = 0;
  q.hat = q.neck = q.left = q.right = q.whisker = q.remainder = q.vx = q.vy = 0;
  q.speed.fill(0);
}
// Semi-implicit damped torsion about a sewn pivot. Drop outward momentum
// at the stop. The ear damping ratio gives a small single rebound.
function catSpring(q, index, angle, drive, omega, limit, damping) {
  let v = q.speed[index];
  v += CAT_DT * (drive - omega * (omega * angle + 2 * damping * v));
  const a = angle + CAT_DT * v;
  if (Math.abs(a) > limit) {
    q.speed[index] = 0;
    return Math.sign(a) * limit;
  }
  if (Math.abs(a) < .00005 && Math.abs(v) < .001 && Math.abs(drive) < .001) {
    q.speed[index] = 0;
    return 0;
  }
  q.speed[index] = v;
  return a;
}
function catMount(q, x, y, turn) {
  // Remove sub-nanounit clock roundoff before the second difference.
  x = Math.round(x * 1e9) * 1e-9;
  y = Math.round(y * 1e9) * 1e-9;
  turn = Math.round(turn * 1e9) * 1e-9;
  if (!q.ready) {
    q.ready = true; q.x = x; q.y = y; q.turn = turn;
    return;
  }
  const vx = (x - q.x) / CAT_DT, vy = (y - q.y) / CAT_DT;
  const ax = (vx - q.vx) / CAT_DT, ay = (vy - q.vy) / CAT_DT;
  const spin = (turn - q.turn) / CAT_DT;
  q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.turn = turn;
  // Project onto the oblique fold and the almost vertical bell thread.
  // Soft saturation absorbs a hard landing or an interrupted tracking cue.
  const puff = -180 * Math.tanh((ax + ay * .52) / 2000);
  const bell = -165 * Math.tanh((ax + ay * (.27 - Math.sin(q.neck))) / 1700);
  q.hat = catSpring(q, 0, q.hat, puff, 21, .19, .68);
  q.neck = catSpring(q, 1, q.neck, bell, 24, .18, .71);
  const turnDrive = 150 * Math.tanh(spin / 5);
  q.left = catSpring(q, 2, q.left, turnDrive + puff * .38, 25, .31, .62);
  q.right = catSpring(q, 3, q.right, -turnDrive + puff * .32, 29, .28, .65);
  q.whisker = catSpring(q, 4, q.whisker, -turnDrive * .22, 34, Math.PI / 120, .8);
}

// Home has a closed, scripted hop. Bake its mount response once so Home
// needs no new owner, timer or mutable simulation in drawHomeCat.
const CAT_HOP = [], CAT_GLANCE = [];
{
  const q = catFollow();
  for (let i = 0; i <= 152; i++) {
    const t = i * CAT_DT, jump = catArc(t - .10, .42);
    const press = .076 * catPulse(t, .10) + .056 * catPulse(t - .52, .14) - .044 * jump;
    catMount(q, 0, 50 * press - 8.7 * jump + 1.6 * catPulse(t - .4, .28), 0);
    CAT_HOP.push({ hat: q.hat, neck: q.neck, left: q.left, right: q.right, whisker: q.whisker });
  }
  for (let d = -1; d <= 1; d += 2) {
    resetFollow(q);
    const track = CAT_GLANCE[d > 0 ? 1 : 0] = [];
    for (let i = 0; i < 348; i++) {
      const t = i * CAT_DT, turn = d * (catEase(t, .47) - catEase(t - 1.9, 1));
      catMount(q, 2.7 * turn + d * 3 * catPulse(t - .38, 2.3), 0, turn);
      track.push({ hat: q.hat, neck: q.neck, left: q.left, right: q.right, whisker: q.whisker });
    }
  }
}

// A live cat owns its neck state. Repainting a timestamp cannot advance it.
// Keep the eyes just ahead of the head when tracking a moving toy.
function catNeck(joint, o) {
  // Scripted glances already have independently timed eye and skull
  // tracks. Sampling those directly also makes contact frame-rate invariant.
  if (o.headLook != null) {
    joint.at = o.clock; joint.eyes = o.look; joint.look = o.headLook;
    joint.tilt = o.tilt; joint.nod = o.nod;
    return;
  }
  const now = o.clock ?? time, dt = Math.max(0, now - (joint.at ?? now));
  const follow = 1 - Math.exp(-14 * dt);
  joint.at = now;
  joint.eyes = lerp(joint.eyes || 0, o.look || 0, 1 - Math.exp(-32 * dt));
  joint.look = lerp(joint.look || 0, o.look || 0, follow);
  joint.tilt = lerp(joint.tilt || 0, o.tilt || 0, follow);
  const phase = !S.calm && !o.mirrored && o.swish != null ?
    .72 * (Math.sin(now * 1.5) - Math.sin(now * 1.5 - .26)) : 0;
  joint.nod = lerp(joint.nod || 0, (o.nod || 0) + phase, follow);
}

function catSpine(shift, lift, stretch, dir, walk) {
  ctx.translate(shift, -lift);
  ctx.transform(1, -0.025 * shift * (1 - (walk || 0)), -dir * 0.19 * stretch, 1 + stretch * 0.13, 0, 0);
}

function catFit(shape, hat, w) {
  return lerp(1, Math.min(1, 91 / ((CAT_HAT_HEIGHT[hat] || 0) + shape.lift + 37)), w);
}

// The next gesture on the visible board. Fold the deadlines into the
// existing nap timers so idle frames never have to rescan the grid.
let nextCatMotion = Infinity;

// wake blends the curled and seated poses. Awake cats blink without losing
// their smile. A sad mood takes precedence over the petting squint.
function drawCat(cx, cy, s, key, o) {
  o = o || EMPTY_OPTIONS;
  const C = coatSpec(key), shape = catShape(key);
  const flipped = !!o.mirrored !== (o.sx < 0);
  const paint = flipped ? (shape.reverse ||= catPaint(C, -1, key)) : (shape.paint ||= catPaint(C, 1, key));
  catLarge = s >= 120 && catHairs && ctx.globalAlpha === 1;
  const seed = o.seed || 0, tt = time + seed, w = clamp01(o.wake || 0);
  const auto = w && !o.still && !S.calm;
  const hop = o.hop ?? (auto ? catPulse(tt % 1.9, 0.48) * 6 * w : 0);
  const wag = (o.wag ?? (auto ? 0.045 * Math.sin(tt * 2) : 0)) * 100 * w;
  const breathe = o.breathe ?? (1 + Math.sin(tt * 2.2) * 0.022 * (1 - w)
    + (w && o.breath ? Math.sin(tt * 1.5) * 0.014 * w * o.breath : 0));
  if (auto) nextCatMotion = time;
  const scale = (o.scale === undefined ? 1 : o.scale) * s / 100;
  const detail = o.detail || s >= 80, lw = 2.7 + 1.45 * clamp01((95 - s) / 50);
  const sad = o.mood === "sad";
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(scale * (o.sx || 1), scale * (o.sy || 1));
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (!o.noShadow) {
    ctx.fillStyle = "rgba(30,40,100,0.16)"; oval(3, 37, 35, 6); ctx.fill();
  }
  ctx.translate(0, -hop);
  if (o.lean) {
    ctx.translate(0, 37); ctx.rotate(o.lean); ctx.translate(0, -37);
  }
  // Only board sleepers opt into these independent cycles. The little z
  // stays in the empty corner above the rump, even on a crowded board.
  let flick = 0, tip = 0;
  if (o.nap && !S.calm && w < 0.12) {
    const ear = (time + seed * 2.3) % 9.7;
    flick = catPulse(ear, 0.34) - 0.32 * catPulse(ear - 0.34, 0.26);
    const tail = (time + seed * 3.7) % 7.3;
    tip = catPulse(tail, 1.6) * 4;
    const nap = w ? 1 - catEase(w, 0.12) : 1;
    if (w) { flick *= nap; tip *= nap; }
    const z = ((time + seed * 8.1) % 39) / 1.65;
    if (nextCatMotion > time) nextCatMotion = ear < 0.6 || tail < 1.6 || z < 1 ? time :
      Math.min(nextCatMotion, time + Math.min(9.7 - ear, 7.3 - tail, 39 - z * 1.65));
    if (z < 1) {
      const x = 23 + 7 * catEase(z, 1), y = -23 - 19 * z;
      ctx.save(); ctx.globalAlpha *= 0.78 * catPulse(z, 1) * nap;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y - 4);
      ctx.lineTo(x - 4, y + 4); ctx.lineTo(x + 4, y + 4);
      ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore();
    }
  }
  // Keep a tall outfit within the same headroom as Meowsy's ears. Scale
  // around the paws so trying on a hat never lifts her off the cushion.
  if ((o.hat || o.fit) && w > 0) {
    const k = o.fit ?? catFit(shape, o.hat, w);
    if (k < 1) { ctx.translate(0, 37 * (1 - k)); ctx.scale(k, k); }
  }
  const hip = lerp(35 + (shape.hip - 25) * 0.45, shape.hip, w);
  const trim = CAT_ATTACH[o.neck];
  pawCount = trim?.mask === "paws" ? 0 : -1;
  if (!w && !detail && o.neck !== "sweater" && C.mark !== "calico") {
    catNap(C, hip, breathe, lw, tip, paint);
  } else {
    catCoat(C, shape, hip, paint, w, wag, breathe, lw, detail, tip, o);
  }

  const cached = !flipped && o.nap && !w && !detail && !flick && o.scale === 1 && !o.tilt && !sad && Number.isInteger(cv.width / W);
  const joint = o.neckJoint;
  if (joint && !cached) catNeck(joint, o);
  if (joint && joint === homeCat.neck && !S.calm) {
    const glance = o.clock - o.seed - homeCat.tiltAt;
    o.follow = CAT_HOP[Math.round(o.swish / CAT_DT)] ||
      (!homeCat.purr && CAT_GLANCE[homeCat.side > 0 ? 1 : 0][Math.round(glance / CAT_DT)]);
  }
  const neck = joint || o, walk = o.stride || 0, stretch = o.stretch || 0;
  const dir = o.direction || 1, stand = o.stand || 0;
  const posed = !cached && (joint || o.nod || stretch || o.shift || walk || stand);
  let hx = posed ? 2.7 * (neck.look || 0) + .5 * (o.shift || 0) +
    (13 * stretch + 13 * walk * (o.side || 0) + (2 - 1.2 * (shape.cheek - 33)) * stand) * dir : 0;
  // The upper spine catches up a little after the ribs expand.
  const nodLag = o.follow?.ready && !o.muzzle && !S.calm ? .31 * Math.sin(o.clock * 1.65 - .31) * (1 - walk) * (1 - stand) * w : 0;
  const hy = posed ? (neck.nod || 0) + 16 * stretch + 3 * walk - 31 * stand + nodLag : 0;
  // Ease the head back over the bib on the last steps into a corner.
  // The fitted paws and a meal's authored lip position stay put.
  if (o.wallX != null && !o.muzzle) {
    const { a, c, e } = ctx.getTransform();
    const sign = Math.sign(o.wallX - e);
    const gap = sign * (o.wallX - e - a * hx - c * (hy - shape.lift));
    const radius = (o.hat === "santa" ? 43 : 39) * Math.hypot(a, c);
    if (Math.abs(a) > Math.abs(c)) hx -= sign * Math.max(0, radius - gap) / a;
  }
  const tilt = cached ? 0 : neck.tilt || 0;
  const jaw = trim?.bone === "jaw";
  if (jaw && trim.layer === "band+trim") catTrim(trim, o, shape, w, lw, hx, hy, tilt, false, paint.d);
  // When the chin drops over the bowl, the loose trim stays on the
  // chest behind the cheek, clear of the food and the floor.
  if (jaw && o.dip) catTrim(trim, o, shape, w, lw, hx, hy, tilt, true, paint.d);
  if (jaw || o.groom) ctx.save();
  if (cached) {
    drawNapHead(C, shape, paint, s, lw, cx, cy);
    if (o.hat) catHeadPose(ctx, shape, 0, 0);
  } else {
    if (hx || hy) ctx.translate(hx, hy);
    if (o.muzzle) ctx.translate(o.muzzle.x, o.muzzle.y);
    catHeadPose(ctx, shape, w, tilt);
    if (o.stand) ctx.scale(1 - .09 * o.stand, 1);
    paintHead(ctx, C, shape, paint, lw, detail, w, o, sad, flick);
    if (o.expression) o.expression(o);
  }
  const hat = CAT_ATTACH[o.hat];
  if (hat) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha *= o.hatAlpha ?? 1;
    drawHat(o.hat, 27 * hat.x, 27 * hat.y, 27, o.trailHat, S.calm ? 0 : (o.follow?.hat || 0) * (1 - stand), paint.d);
    ctx.globalAlpha = alpha;
  }
  if (jaw || o.groom) ctx.restore();
  if (jaw && !o.dip) catTrim(trim, o, shape, w, lw, hx, hy, tilt, true, paint.d);
  pawCount = -1;
  if (o.groom) catLeg(C, paint, o, -1, lw, detail, w);
  ctx.restore();
}

function catTrim(trim, o, shape, w, lw, hx, hy, tilt, front, light) {
  const walk = o.stride || 0, dir = o.direction || 1, stretch = o.stretch || 0, stand = o.stand || 0;
  ctx.save();
  ctx.globalAlpha *= o.neckAlpha ?? 1;
  excludePaws(lw);
  if (trim.follow < 1) {
    // Fit between the projected sternum and lower jaw. Keep the band at
    // jaw width even when the head travels out over a leading foot.
    const chestX = (o.shift || 0) + dir * (7 * walk * (o.side || 0) + 4 * stretch + 15 * stand);
    const chestY = 17 - (o.haunch || 0) + 1.65 * (o.bob || 0) - 20 * stand;
    const share = (1 - trim.follow) * w;
    const jawY = hy - shape.lift + 25;
    ctx.translate(lerp(hx, chestX, share), hy + .55 + 1.4 * walk + 1.1 * stretch +
      Math.max(-1.5, Math.min(2, (chestY - jawY) * share * .22)));
  } else ctx.translate(hx, hy);
  if (o.muzzle) ctx.translate(o.muzzle.x, o.dip ? -9 * o.dip : o.muzzle.y);
  catHeadPose(ctx, shape, w, tilt * trim.follow);
  if (stand) ctx.scale(1 - .09 * stand, 1);
  drawNeck(o.neck, 0, 0, 27 - (trim.follow === 1 ? 3.5 * walk : 0), front,
    walk, dir, S.calm ? 0 : o.follow?.neck || 0, 1 - w, stretch, light, o.roll);
  ctx.restore();
}

// Only the short handoff from the flat nap and to a stationary portrait
// needs a dissolve. Moving cats keep one full-length tail all the way.
function catCoat(C, shape, hip, paint, w, wag, breathe, lw, detail, tip, o) {
  // Keep the calico's broad band on one continuous plume, even in tiny naps.
  const calico = C.mark === "calico";
  const live = calico || o.sway != null || o.swish != null || o.wrap || o.curl || o.stride;
  const unfold = !calico && w < 0.12 ? catEase(w, 0.12) : 1;
  const still = !live && w > 0.88 ? catEase(w - 0.88, 0.12) : 0;
  const flat = !detail && o.neck !== "sweater", alpha = ctx.globalAlpha;
  // Bring the next contour to full opacity before retiring the first.
  const napAlpha = alpha * Math.min(1, 2 * (1 - unfold));
  const coatAlpha = alpha * Math.min(1, 2 * unfold);
  const stretch = o.stretch || 0, dir = o.direction || 1;
  const shift = (o.shift || 0) - dir * 11 * stretch, lift = (o.haunch || 0) + 8 * stretch;
  const move = shift || lift || stretch;
  if (flat && unfold < 1) {
    ctx.globalAlpha = napAlpha;
    catNap(C, hip, breathe, lw, tip, paint);
  }
  if (move) { ctx.save(); catSpine(shift, lift, stretch, dir, o.stride); }
  if (still) {
    ctx.globalAlpha = alpha * Math.min(1, 2 * still);
    catTail(C, hip, paint, 1, wag, breathe, lw, detail);
  }
  if (unfold && still < 1) {
    ctx.globalAlpha = still ? alpha * Math.min(1, 2 * (1 - still)) : coatAlpha;
    catPlume(C, paint, lw, o, w, detail, false, tip);
  }
  ctx.globalAlpha = flat ? coatAlpha : alpha;
  const walk = o.stride && o.paws;
  const farBehind = o.side > 0.5 && o.stride >= CAT_FAR_HIDE;
  if (walk || o.pushOff || o.rearLanding) {
    if (move) ctx.restore();
    if (walk) {
      catWalkLeg(C, paint, o, -dir, true, lw, detail);
      if (farBehind) catWalkLeg(C, paint, o, -dir, false, lw, detail);
    } else catHindLegs(C, paint, o, lw, detail);
    if (move) { ctx.save(); catSpine(shift, lift, stretch, dir, o.stride); }
  }
  catTorso(C, shape, hip, paint, w, breathe, lw, detail, o);
  if (!flat && unfold < 1) {
    ctx.globalAlpha = napAlpha;
    catTail(C, hip, paint, 0, 0, breathe, lw, detail, tip);
  }
  if (move) ctx.restore();
  ctx.globalAlpha = alpha;
  const legs = o.stride || o.stand || o.contact || o.pawLift || o.kneadL || o.kneadR || o.tuck || stretch || o.reach;
  if (walk) {
    catWalkLeg(C, paint, o, dir, true, lw, detail);
    if (!farBehind) catWalkLeg(C, paint, o, -dir, false, lw, detail);
    catWalkLeg(C, paint, o, dir, false, lw, detail);
  } else catPaws(C, paint, w, lw, detail, legs ? o : null, o);
  // Keep the white tip in front of both socks until it clears the feet.
  if (o.wrap > 0.65 || (unfold && !o.perch && w < 0.63)) {
    ctx.save(); ctx.globalAlpha = coatAlpha;
    if (move) catSpine(shift, lift, stretch, dir, o.stride);
    catPlume(C, paint, lw, o, w, detail, true);
    ctx.restore();
  }
}

function catHeadPose(ctx, shape, w, tilt) {
  ctx.translate(-10 * (1 - w), lerp(-4, -shape.lift, w));
  ctx.rotate(-0.1 * (1 - w) + (tilt || 0));
  const k = lerp(0.92, 1, w);
  ctx.scale(k, k);
}

function paintHead(ctx, C, shape, paint, lw, detail, w, o, sad, flick) {
  // Short, soft ears: each cat keeps a little of her own ear height, but none stand tall.
  const r = shape.cheek, x = shape.spread + 1 + 2 * (1 - w), h = 27 + (shape.ear - 27) * 0.55 - 4 * (1 - w);
  const fluffy = C.mark === "patch";
  // Swivel the tip about its root, keeping the cheek and forehead fixed.
  // Board sleepers retain the original inexpensive right-ear flick.
  let lx = x, lh = h, rx = x + flick * 3, rh = h - flick * 2.5;
  const l = (o.earL || 0) + (S.calm ? 0 : o.follow?.left || 0);
  const rEar = (o.earR || 0) + (S.calm ? 0 : o.follow?.right || 0);
  if (l) {
    const a = l * 0.24, c = Math.cos(a), s = Math.sin(a);
    lx = 18 + (x - 18) * c + (h - 18) * s;
    lh = 18 + (h - 18) * c - (x - 18) * s;
  }
  if (rEar) {
    const a = rEar * 0.24, c = Math.cos(a), s = Math.sin(a);
    rx = 18 + (x - 18) * c + (h - 18) * s;
    rh = 18 + (h - 18) * c - (x - 18) * s;
  }
  const yaw = o.yaw || 0;
  if (yaw > 0) { rx -= 4 * yaw; rh -= 3 * yaw; }
  if (yaw < 0) { lx += 4 * yaw; lh += 3 * yaw; }
  if (C.sprout) {
    ctx.lineWidth = lw * 0.85; ctx.strokeStyle = C.dark;
    ctx.beginPath(); ctx.moveTo(0, -23); ctx.quadraticCurveTo(2, -28, -1, -34); ctx.stroke();
    ctx.fillStyle = "#ACF478";
    for (let d = -1; d <= 1; d += 2) {
      ctx.beginPath(); ctx.ellipse(d * 6, -36 - d, 7.3, 4, -d * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  catHead(ctx, lx, lh, r, sad, fluffy, rx, rh);
  ctx.fillStyle = detail ? paint.fur : paint.small; ctx.fill();
  ctx.save(); ctx.clip();
  const reverse = (C.custom || C.mark === "calico") && o.mirrored;
  if (yaw || reverse) {
    ctx.save(); ctx.translate(5 * yaw, 0);
    if (reverse) ctx.scale(-1, 1);
  }
  catMarkings(ctx, C, r, detail ? paint.muzzle : C.light, paint);
  if (C.chin) { ctx.beginPath(); ctx.ellipse(0, 20, 11, 7, 0, 0, 2*Math.PI); ctx.fillStyle = "#FFFFFF"; ctx.fill(); }
  if (yaw || reverse) ctx.restore();
  catEars(ctx, C, lx, lh, r, sad, detail, rx, rh);
  if (catLarge) catFurTicks(ctx, catHairs.cheeks, fluffy || C.mark === "calico");
  ctx.restore();
  catHead(ctx, lx, lh, r, sad, fluffy, rx, rh);
  ctx.strokeStyle = C.dark; ctx.lineWidth = lw; ctx.stroke();
  if (yaw) { ctx.save(); ctx.translate(7.5 * yaw, 0); ctx.scale(1 - 0.15 * Math.abs(yaw) - .09 * (o.stand || 0), 1); }
  catFace(ctx, C, paint, r, w, o, sad, lw, detail);
  if (yaw) ctx.restore();
}

// One transparent bitmap per coat, at device resolution. Match half-pixel
// cell centres so switching to the vector ear flick never shifts the face.
function drawNapHead(C, shape, paint, s, lw, cx, cy) {
  const dpr = cv.width / W, unit = s * dpr / 100;
  const dx = (cx * dpr) % 1, dy = (cy * dpr) % 1;
  let stamp = shape.nap;
  if (!stamp || stamp.unit !== unit || stamp.dx !== dx || stamp.dy !== dy || stamp.lw !== lw) {
    const frame = stamp ? stamp.frame : document.createElement("canvas");
    frame.width = frame.height = Math.ceil(100 * unit) + 2;
    const x = Math.ceil(50 * unit) + dx, y = Math.ceil(50 * unit) + dy;
    const g = frame.getContext("2d");
    g.setTransform(unit, 0, 0, unit, x, y);
    g.lineJoin = g.lineCap = "round";
    catHeadPose(g, shape, 0, 0);
    paintHead(g, C, shape, paint, lw, false, 0, {}, false, 0);
    stamp = shape.nap = { frame, unit, dx, dy, lw, x, y };
  }
  ctx.drawImage(stamp.frame, -stamp.x / unit, -stamp.y / unit, stamp.frame.width / unit, stamp.frame.height / unit);
}
// A small four-point sparkle, filled with the current color.
function twinkle(x, y, r, target = ctx) {
  target.beginPath();
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, q = i % 2 ? r * 0.4 : r * 1.25; target.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  target.closePath(); target.fill();
}
// Only the player's own cat is dressed up.
// Each cat keeps her own outfit: the one she is dressing now wears S.hat and S.neck, every
// other cat wears what she last put on that cat in My cat (S.wear), or nothing.
const hatFor = key => (key === S.hero ? S.hat : S.wear?.[key]?.[0]) || "";
const neckFor = key => (key === S.hero ? S.neck : S.wear?.[key]?.[1]) || "";

/* ---------- a cat hiding under a blanket ---------- */
function drawBlanket(cx, cy, s, seed) {
  const br = S.calm ? 1 : 1 + Math.sin((time + seed) * 2.2) * 0.02;
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = "rgba(30, 40, 100, 0.16)"; oval(0, s * 0.36, s * 0.38, s * 0.08); ctx.fill();
  ctx.scale(br, br);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.32);
    ctx.quadraticCurveTo(-s * 0.44, -s * 0.2, -s * 0.2, -s * 0.22);
    ctx.quadraticCurveTo(-s * 0.15, -s * 0.42, -s * 0.06, -s * 0.24);
    ctx.quadraticCurveTo(s * 0.03, -s * 0.42, s * 0.1, -s * 0.22);
    ctx.quadraticCurveTo(s * 0.46, -s * 0.18, s * 0.4, s * 0.32);
    ctx.closePath();
  };
  shape(); ctx.fillStyle = "#C2B0F2"; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = "#DCD0FB"; ctx.lineWidth = s * 0.035;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * s * 0.16 - s * 0.3, -s * 0.5); ctx.lineTo(i * s * 0.16 + s * 0.3, s * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * s * 0.16 + s * 0.3, -s * 0.5); ctx.lineTo(i * s * 0.16 - s * 0.3, s * 0.5); ctx.stroke();
  }
  ctx.scale(s, s);
  ctx.fillStyle = "#EDE6FF"; ctx.fillRect(-.5, .2, 1, .2);
  ctx.fillStyle = boardDyes().folds; ctx.fillRect(-.5, -.45, 1, .9);
  ctx.fillStyle = "#FFFFFFB0"; ctx.fillRect(-.5, .2, 1, .024);
  ctx.restore();
  shape(); ctx.strokeStyle = "#6A55B0"; ctx.lineWidth = Math.max(1.6, s * 0.042); ctx.lineJoin = "round"; ctx.stroke();
  ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "#6A55B0"; ctx.lineWidth = s * 0.05;
  ctx.font = `900 ${Math.max(12, Math.round(s * 0.32))}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.strokeText("?", s * 0.02, s * 0.02); ctx.fillText("?", s * 0.02, s * 0.02);
  ctx.restore();
}

/* ---------- a gate around a cat: opens when the bed of its color is full ---------- */
function drawGate(cx, cy, s, key) {
  const C = CATS[key];
  const x = cx - s * 0.46, y = cy - s * 0.46, wd = s * 0.92;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [col, lwBar, lwFrame] of [[C.dark, s * 0.085, s * 0.11], [C.bed, s * 0.045, s * 0.06]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lwBar;
    for (const dx of [-0.17, 0.17]) { ctx.beginPath(); ctx.moveTo(cx + dx * s, y + 2); ctx.lineTo(cx + dx * s, y + wd - 2); ctx.stroke(); }
    ctx.lineWidth = lwFrame;
    rr(x, y, wd, wd, s * 0.2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.strokeStyle = boardDyes().folds; ctx.lineWidth = .055;
  rr(-.46, -.46, .92, .92, .2); ctx.stroke();
  ctx.strokeStyle = "#FFFFFF80"; ctx.lineWidth = .013;
  for (const u of [-.18, .16]) {
    ctx.beginPath(); ctx.moveTo(u, -.45); ctx.lineTo(u, .42); ctx.stroke();
  }
  ctx.restore();
  // Keep the gate's badge in its own square, clear of the bed just above it.
  const r = s * 0.15, by = y + r;
  ctx.fillStyle = C.dark; oval(cx, by, r + s * 0.035, r + s * 0.035); ctx.fill();
  ctx.fillStyle = C.bed; oval(cx, by, r, r); ctx.fill();
  ctx.fillStyle = key === "w" ? INK : "#FFFFFF";
  if (S.shapes) colorBadge(key, cx, cy - s * .24, s); else paw(cx, by, r * 0.75);
}

/* ---------- creaky boards ----------
   A creaky board is a worn wooden plank with a crack: the same warm wood in every chapter,
   so it never looks like a wall block or a floor tile. Once it breaks it is a dark hole. */
function drawPlank(x, y, s, target = ctx) {
  const ctx = target;
  boardRect(ctx, x + 2, y + 2, s - 4, s - 4, s * .14, "#85502D");
  boardRect(ctx, x + 3.5, y + 3, s - 7, s - 8.5, s * .12, "#D9A86C");
  ctx.save(); ctx.clip();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = boardDyes().wood;
  ctx.fillRect(0, 0, 1, 1);
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const v = .12 + i * .093;
    ctx.strokeStyle = i % 2 ? "#A55E2944" : "#FFF1AD80"; ctx.lineWidth = .013;
    ctx.beginPath(); ctx.moveTo(.03, v);
    ctx.bezierCurveTo(.35, v + .12, .45, v - .075, .97, v + .025); ctx.stroke();
  }
  for (const v of [.36, .66]) {
    ctx.fillStyle = "#9D592F"; ctx.fillRect(0, v - .02, 1, .036);
    ctx.fillStyle = "#FFDC9B"; ctx.fillRect(0, v + .016, 1, .023);
  }
  for (const u of [.18, .82]) for (const v of [.2, .8]) {
    ctx.fillStyle = "#935630"; ctx.beginPath(); ctx.arc(u, v, .037, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = "#FFDB99"; ctx.beginPath(); ctx.arc(u - .01, v - .012, .015, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "#5C3A1B"; ctx.lineWidth = Math.max(1.8, s * 0.045); ctx.lineJoin = "round";
  ctx.beginPath();                                            // the crack
  ctx.moveTo(x + s * 0.2, y + s * 0.5); ctx.lineTo(x + s * 0.38, y + s * 0.44); ctx.lineTo(x + s * 0.47, y + s * 0.56);
  ctx.lineTo(x + s * 0.62, y + s * 0.47); ctx.lineTo(x + s * 0.8, y + s * 0.55);
  ctx.moveTo(x + s * 0.47, y + s * 0.56); ctx.lineTo(x + s * 0.5, y + s * 0.7);
  ctx.stroke();
  ctx.restore();
}
// "open" grows from 0 to 1 just after the board breaks.
function drawHole(x, y, s, open) {
  const k = 0.55 + 0.45 * catSine(open), m = s * (1 - k) / 2;
  rr(x + 3 + m, y + 3 + m, s - 6 - 2 * m, s - 6 - 2 * m, s * 0.2); ctx.fillStyle = "#3B2614"; ctx.fill();
  rr(x + 6 + m, y + 7 + m, s - 12 - 2 * m, s - 12 - 2 * m, s * 0.18); ctx.fillStyle = "#140C14"; ctx.fill();
  // broken plank ends around the edge
  ctx.fillStyle = "#B98349";
  for (const [u, v, w, h] of [[0.12, 0.08, 0.22, 0.1], [0.64, 0.84, 0.24, 0.09], [0.06, 0.6, 0.08, 0.2], [0.86, 0.3, 0.08, 0.18]]) {
    rr(x + s * u, y + s * v, s * w, s * h, s * 0.03); ctx.fill();
  }
}

/* ---------- one-way floor ----------
   A floor tile in the chapter's colors, tinted a little toward the board color, with a bold
   chevron in the board color pointing the only way a bed may slide on it. Flat, so it never
   looks like a raised wall block; light, so it never looks like a hole or a wooden plank.
   "way": 0 up, 1 down, 2 left, 3 right. "flash" goes from 1 to 0 just after it refused a bed. */
const WAY_TURN = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
function chevron(cx, cy, s, way, fill, edge, target = ctx) {
  const ctx = target;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(WAY_TURN[way]);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.72); ctx.lineTo(s * 0.42, 0); ctx.lineTo(-s * 0.5, s * 0.72);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(4, s * 0.62); ctx.stroke(); }
  ctx.strokeStyle = fill; ctx.lineWidth = Math.max(2.6, s * 0.38); ctx.stroke();
  ctx.restore();
}
function drawArrowTile(x, y, s, way, TH, flash, r, c, target = ctx) {
  const ctx = target;
  const felt = mix(TH.tiles[(r + c) % 2], TH.tray, .14);
  ctx.save(); ctx.translate(x, y);
  boardRect(ctx, 1.5, 1.5, s - 3, s - 3, s * .16, mix(felt, TH.trayDark, .38));
  boardRect(ctx, 2, 3, s - 4, s - 4.5, s * .15, felt);
  if (flash > 0) { ctx.globalAlpha *= flash; ctx.fillStyle = "#FFD86B"; ctx.fill(); ctx.globalAlpha = 1; }
  ctx.translate(s / 2, s / 2); ctx.rotate(WAY_TURN[way]);
  boardRect(ctx, -s * .36, -s * .07, s * .5, s * .14, s * .07, mix(TH.tiles[0], TH.tray, .32));
  ctx.restore();
  const k = S.calm ? 1 : 1 + flash * .18;
  const cx = x + s * (.5 + [0, 0, -1, 1][way] * .06), cy = y + s * (.5 + [-1, 1, 0, 0][way] * .06);
  chevron(cx, cy + s * .022, s * .28 * k, way, "#FFFFFF", null, ctx);
  chevron(cx, cy, s * .28 * k, way, flash > 0 ? mix(TH.trayDark, "#9C3A00", flash) : TH.trayDark, null, ctx);
  ctx.save(); ctx.setLineDash([s * .026, s * .054]);
  ctx.strokeStyle = "#FFFFFF70"; ctx.lineWidth = s * .015;
  ctx.beginPath(); addRR(x + s * .12, y + s * .12, s * .76, s * .76, s * .105, ctx); ctx.stroke();
  ctx.restore();
}

// A flat, round mat with a stitched border and short fringe. Its symbol
// matches Color shapes on the beds, and stays visible in either mode.
function drawRug(cx, cy, s, key, target = ctx) {
  const ctx = target;
  const C = CATS[key];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) for (let i = -3; i <= 3; i++) {
    const x = i * .078, y = side * (.35 - .009 * i * i);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x * 1.14, y + side * (.085 + .02 * (i & 1)));
    ctx.strokeStyle = C.dark; ctx.lineWidth = .043; ctx.stroke();
    ctx.strokeStyle = C.light; ctx.lineWidth = .016; ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, .39, .36, 0, 0, 2 * Math.PI);
  ctx.fillStyle = C.bed; ctx.fill(); ctx.strokeStyle = C.dark; ctx.lineWidth = .045; ctx.stroke();
  ctx.save(); ctx.clip();
  for (let i = -8; i <= 8; i++) {
    ctx.fillStyle = "#FFFFFF26"; ctx.fillRect(-.4, i * .046, .8, .019);
    ctx.fillStyle = C.dark + "36"; ctx.fillRect(i * .05, -.4, .015, .8);
  }
  ctx.restore();
  ctx.strokeStyle = "#FFFAEC"; ctx.lineWidth = .026;
  ctx.setLineDash([.055, .052]);
  ctx.beginPath(); ctx.ellipse(0, 0, .32, .29, 0, 0, 2 * Math.PI); ctx.stroke();
  ctx.fillStyle = C.bed; ctx.beginPath(); ctx.arc(0, 0, .235, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = contrast(C.bed, "#FFFFFF") > contrast(C.bed, INK) ? "#FFFFFF" : INK;
  if (!S.shapes) drawShape(key, 0, 0, .155, ctx);
  else { ctx.scale(1 / s, 1 / s); colorBadge(key, 0, 0, s, ctx); }
  ctx.restore();
}

/* ---------- yarn balls ----------
   A round ball of soft rose yarn on the floor: no rim and no corners like a bed, no face like a
   cat, never raised like a wall block. Wound lines cross it, and a little loose strand trails
   on the floor. "rot" turns the wound lines as it rolls (the strand stays put). */
const YARN = { ball: "#F6A9C0", dark: "#C9668A" };
function drawYarn(cx, cy, s, rot) {
  const R = Math.max(3, s * 0.31);
  const dye = boardDyes();
  ctx.save(); ctx.translate(cx, cy); ctx.scale(R, R);
  ctx.save(); ctx.translate(.12, .86); ctx.scale(1.18, .42);
  ctx.fillStyle = dye.contact; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  ctx.strokeStyle = YARN.dark; ctx.lineWidth = .12; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(.55, .72);
  ctx.bezierCurveTo(.95, 1.2, 1.3, .5, 1.48, .98); ctx.stroke();
  ctx.fillStyle = YARN.dark; oval(0, .055, 1, 1); ctx.fill();
  ctx.fillStyle = YARN.ball; oval(0, 0, 1, 1); ctx.fill();
  ctx.save(); ctx.clip(); ctx.rotate(rot || 0);
  // Each pass winds across the previous band. The light stays in world space.
  for (let band = 0; band < 3; band++) {
    ctx.rotate(band ? 1.86 : .48);
    for (let i = 0; i < (band ? 4 : 10); i++) {
      const u = i * .235 - (band ? .38 : 1.02);
      ctx.beginPath(); ctx.moveTo(u - .28, -1.1);
      ctx.bezierCurveTo(u + .52, -.44, u + .52, .45, u - .28, 1.1);
      ctx.strokeStyle = YARN.dark; ctx.lineWidth = .29; ctx.stroke();
      ctx.strokeStyle = YARN.ball; ctx.lineWidth = .19; ctx.stroke();
      ctx.strokeStyle = "#FFDFE9"; ctx.lineWidth = .065; ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = dye.yarn; oval(0, 0, 1, 1); ctx.fill();
  ctx.restore();
}

/* ---------- beds ---------- */
// Mix the colors once. Even Butter's white cushion gets a clear little paw.
const bedding = {};
for (const [key, C] of Object.entries(CATS)) {
  const inside = C.bedIn || C.light;
  bedding[key] = {
    inside, shine: mix(C.bed, "#FFFFFF", 0.46), seam: mix(C.bed, C.dark, 0.55),
    shade: mix(inside, C.dark, 0.21), print: mix(mix(inside, C.bed, 0.25), INK, 0.42),
    stitch: mix(inside, C.dark, 0.42),
  };
}

function bedPath(ox, oy, cells, inset, radius, s = cell, target = ctx) {
  const has = (r, c) => cells.some(([a, b]) => a === r && b === c);
  target.beginPath();
  for (const [r, c] of cells) {
    const x = ox + c * s, y = oy + r * s;
    addRR(x + inset, y + inset, s - inset * 2, s - inset * 2, radius, target);
    const right = has(r, c + 1), down = has(r + 1, c);
    if (right) target.rect(x + s / 2, y + inset, s, s - inset * 2);
    if (down) target.rect(x + inset, y + s / 2, s - inset * 2, s);
    if (right && down && has(r + 1, c + 1)) target.rect(x + s / 2, y + s / 2, s, s);
  }
}

/* ---------- plush beds ----------
   A tiny software shader. Each bed is sculpted once as a height map: a round
   bolster, a stitched groove, then a puffy cushion over every square. One lamp
   at the upper left lights it. The finished picture is kept, so sliding a bed
   costs two image copies however soft it looks. All lengths are in squares. */
const BED_EDGE = 0.05, BED_ROUND = 0.26, BED_ROLL = 0.165, BED_PAD = 0.16;
// Resolve the exposed edges and inside corners once per square. Keep the
// original pixel centers, including the half-pixel edges at fractional DPR.
// Yield only between rows. All intermediate floats and sums stay in order.
function* bedLight(cells, w, h, q) {
  const { min, max, hypot, exp, sqrt, pow, abs } = Math;
  const has = (r, c) => cells.some(([a, b]) => a === r && b === c);
  const pw = Math.ceil(w * q), ph = Math.ceil(h * q), high = new Float32Array(pw * ph), deep = new Float32Array(pw * ph).fill(-1);
  const wave = new Float64Array(pw);
  for (let x = 0; x < pw; x++) wave[x] = Math.sin(Math.PI * ((x + .5) / q % 1));
  const edge = c => Math.ceil(c * q - .5);
  for (const [r, c] of cells) {
    const l = has(r, c - 1), rt = has(r, c + 1), top = has(r - 1, c), bottom = has(r + 1, c);
    const tl = top && l && !has(r - 1, c - 1), tr = top && rt && !has(r - 1, c + 1);
    const bl = bottom && l && !has(r + 1, c - 1), br = bottom && rt && !has(r + 1, c + 1);
    const x0 = edge(c), x1 = edge(c + 1), y1 = edge(r + 1);
    for (let y = edge(r); y < y1; y++) {
      if (!(y % 8)) yield;
      const v = (y + .5) / q - r, end = min(top ? 9 : v, bottom ? 9 : 1 - v) - BED_EDGE;
      const sy = Math.sin(Math.PI * v);
      for (let x = x0; x < x1; x++) {
        const u = (x + .5) / q - c, side = min(l ? 9 : u, rt ? 9 : 1 - u) - BED_EDGE;
        const i = y * pw + x;
        let d = side < BED_ROUND && end < BED_ROUND ? BED_ROUND - hypot(BED_ROUND - side, BED_ROUND - end) : min(side, end);
        if (tl) d = min(d, hypot(u, v) - BED_EDGE);
        if (tr) d = min(d, hypot(1 - u, v) - BED_EDGE);
        if (bl) d = min(d, hypot(u, 1 - v) - BED_EDGE);
        if (br) d = min(d, hypot(1 - u, 1 - v) - BED_EDGE);
        deep[i] = d;
        if (d <= 0) continue;
        const t = d / BED_ROLL * 2 - 1, k = d - BED_ROLL;
        high[i] = k < 0 ? 0.095 * sqrt(max(0, 1 - t * t))
          : 0.085 * (1 - exp(-k / 0.07)) + 0.036 * (wave[x] * sy) ** 2;
      }
    }
  }
  // Slide the same box filter across the stuffing. Sum in doubles and
  // round only the final average, keeping the crisp roll untouched.
  const reach = max(1, Math.round(q * 0.035)), soft = high.slice();
  const span = reach * 2 + 1, sums = new Float64Array(pw);
  for (let y = 0; y < ph; y++) {
    if (!(y % 8)) yield;
    let sum = 0;
    for (let x = 0; x < pw; x++) {
      sums[x] += high[y * pw + x];
      if (y >= span) sums[x] -= high[(y - span) * pw + x];
      sum += sums[x];
      if (x >= span) sum -= sums[x - span];
      if (x < span - 1 || y < span - 1) continue;
      const i = (y - reach) * pw + x - reach;
      if (deep[i] >= BED_ROLL + 0.035) soft[i] = sum / (span * span);
    }
  }
  const mask = new Int16Array(pw * ph), alpha = new Uint8ClampedArray(1);
  const at = (x, y) => soft[max(0, min(ph - 1, y)) * pw + max(0, min(pw - 1, x))];
  const lx = -0.46, ly = -0.66, lz = 0.595;
  for (let y = 0; y < ph; y++) {
    if (!(y % 4)) yield;
    for (let x = 0; x < pw; x++) {
      const i = y * pw + x, d = deep[i];
      if (d < 0) continue;
      const dx = (at(x + 1, y) - at(x - 1, y)) * q / 2, dy = (at(x, y + 1) - at(x, y - 1)) * q / 2;
      const n = 1 / sqrt(dx * dx + dy * dy + 1), lit = (-dx * lx - dy * ly + lz) * n;
      const groove = exp(-pow((d - BED_ROLL) / 0.024, 2));
      const base = max(0, (-dx * lx * 0.56 - dy * ly * 0.56 + 0.893) * n);
      const square = base * base, fourth = square * square, eighth = fourth * fourth;
      const shine = eighth * eighth * eighth * square * (d < BED_ROLL ? 0.34 : 0.10);
      const tone = (lit - lz) * (d < BED_ROLL ? 0.72 : 0.62) - groove * 0.20 + shine;
      alpha[0] = 255 * min(tone > 0 ? 0.62 : 0.46, abs(tone));
      mask[i] = tone > 0 ? alpha[0] : -alpha[0];
    }
  }
  return mask;
}
// The sign of the opacity chooses warm light or the cloth's own dark ink.
function tintBed(mask, w, h, q, dark) {
  const [dr, dg, db] = hexRGB(dark), abs = Math.abs;
  const sheet = document.createElement("canvas");
  sheet.width = Math.ceil(w * q); sheet.height = Math.ceil(h * q);
  const g = sheet.getContext("2d"), image = g.createImageData(sheet.width, sheet.height), out = image.data;
  for (let i = 0; i < mask.length; i++) {
    const a = mask[i], j = i * 4;
    out[j] = a > 0 ? 255 : dr; out[j + 1] = a > 0 ? 252 : dg; out[j + 2] = a > 0 ? 240 : db;
    out[j + 3] = abs(a);
  }
  g.putImageData(image, 0, 0);
  return sheet;
}
// Feathered, so a lifted bed throws a softer and wider shadow.
function bedShade(cells, w, h, q) {
  const { min, max, sqrt } = Math;
  const sheet = document.createElement("canvas"), pw = Math.ceil((w + BED_PAD * 2) * q), ph = Math.ceil((h + BED_PAD * 2) * q);
  sheet.width = pw; sheet.height = ph;
  const g = sheet.getContext("2d"), image = g.createImageData(pw, ph);
  // Adjacent pairs already cover both end squares. Only a single needs its own box.
  const boxes = [];
  for (const [r, c] of cells) for (const [a, b] of cells)
    if (cells.length === 1 || a >= r && b >= c && a - r + b - c === 1)
      boxes.push({ left: c + .17, top: r + .17, a, b });
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const px = (x + 0.5) / q - BED_PAD, py = (y + 0.5) / q - BED_PAD;
    let dist = .09;
    for (const box of boxes) {
      const dx = max(box.left - px, 0, px - box.b - .83), dy = max(box.top - py, 0, py - box.a - .83);
      dist = min(dist, dx * dx + dy * dy);
    }
    const far = sqrt(dist);
    const j = (y * pw + x) * 4;
    image.data[j] = 20; image.data[j + 1] = 22; image.data[j + 2] = 78;
    image.data[j + 3] = 255 * 0.42 * (1 - catSine(far / 0.30));
  }
  g.putImageData(image, 0, 0);
  return sheet;
}
// The one outline around all the squares, moved inward, for the row of stitches.
function bedOutline(cells, inset, radius, s, g) {
  const has = (r, c) => cells.some(([a, b]) => a === r && b === c), next = new Map();
  for (const [r, c] of cells) {
    if (!has(r - 1, c)) next.set(r + "," + c + ",0", [r, c + 1]);
    if (!has(r, c + 1)) next.set(r + "," + (c + 1) + ",1", [r + 1, c + 1]);
    if (!has(r + 1, c)) next.set((r + 1) + "," + (c + 1) + ",2", [r + 1, c]);
    if (!has(r, c - 1)) next.set((r + 1) + "," + c + ",3", [r, c]);
  }
  const start = next.keys().next().value, first = start.split(",").map(Number), corners = [];
  let [r, c, way] = first;
  for (let guard = 0; guard < 99; guard++) {
    [r, c] = next.get(r + "," + c + "," + way);
    const turn = [way, (way + 1) % 4, (way + 3) % 4].find(d => next.has(r + "," + c + "," + d));
    if (turn !== way) {
      // Step inward from both walls that meet at this corner.
      const inward = d => [[1, 0], [0, -1], [-1, 0], [0, 1]][d], [a, b] = inward(way), [e, f] = inward(turn);
      corners.push([(c + (b + f) * inset) * s, (r + (a + e) * inset) * s]);
    }
    way = turn;
    if (r === first[0] && c === first[1] && way === first[2]) break;
  }
  const last = corners[corners.length - 1];
  g.beginPath(); g.moveTo((last[0] + corners[0][0]) / 2, (last[1] + corners[0][1]) / 2);
  corners.forEach((p, i) => { const q = corners[(i + 1) % corners.length]; g.arcTo(p[0], p[1], q[0], q[1], radius * s); });
  g.closePath();
}
const bedArtwork = new Map(), bedMasks = new Map(), bedShadows = new Map();
function keepBed(cache, id, value, limit) {
  if (cache.size >= limit) cache.delete(cache.keys().next().value);
  cache.set(id, value);
  return value;
}
function bedArt(key, cells, s = cell * (cv.width / W), prep) {
  const shape = cells.join("|"), id = key + shape + "/" + s;
  const art = bedArtwork.get(id);
  if (art) return art;
  const C = CATS[key], cloth = bedding[key], q = Math.min(s, 72);
  const w = Math.max(...cells.map(b => b[1])) + 1, h = Math.max(...cells.map(b => b[0])) + 1;
  // Stitches start at the first cell, but the masks are independent of order.
  const outline = cells.slice().sort().join("|"), light = outline + "/" + q;
  let mask = bedMasks.get(light);
  if (!mask) {
    const work = prep?.work || bedLight(cells, w, h, q);
    const until = prep ? performance.now() + 2 : Infinity;
    let step;
    do { step = work.next(); } while (!step.done && (!prep || performance.now() < until));
    if (step.done) mask = keepBed(bedMasks, light, step.value, 36);
    if (prep) {
      prep.work = step.done ? null : work;
      return; // leave tinting and the first copy for their own frame
    }
  }
  const shadow = bedShadows.get(outline) || keepBed(bedShadows, outline, bedShade(cells, w, h, 20), 32);
  const face = document.createElement("canvas");
  face.width = Math.ceil(w * s); face.height = Math.ceil(h * s);
  const g = face.getContext("2d");
  const layer = (color, inset, radius) => { g.fillStyle = color; bedPath(0, 0, cells, s * inset, s * radius, s, g); g.fill(); };
  layer(C.dark, BED_EDGE, BED_ROUND);
  layer(C.bed, 0.083, 0.227);
  layer(cloth.shade, 0.205, 0.105);
  layer(cloth.inside, 0.222, 0.09);
  g.globalCompositeOperation = "source-atop";
  g.imageSmoothingQuality = "high";
  g.drawImage(tintBed(mask, w, h, q, mix(C.dark, INK, 0.25)), 0, 0, w * s, h * s);
  g.globalCompositeOperation = "source-over";
  bedOutline(cells, 0.262, 0.07, s, g);
  g.setLineDash([s * 0.05, s * 0.045]); g.lineCap = "round";
  g.lineWidth = s * 0.018; g.strokeStyle = cloth.stitch; g.stroke();
  // Pearl edging on one of each close pair. Keep the other roll plain.
  if ("pmaf".includes(key)) {
    bedOutline(cells, .144, .166, s, g);
    g.setLineDash([.004 * s, .18 * s]);
    g.lineWidth = .075 * s; g.strokeStyle = "#FFF8ECDD"; g.stroke();
  }
  return keepBed(bedArtwork, id, { face, w, h, shadow }, 32);
}
// Use the existing Home and win frames, including in Calm. A different
// level or a quick tap can always draw the exact art immediately.
let bedPrep, bedSample;
function prepareBed(index, idle = false) {
  const level = LEVELS[index];
  if (!level) return;
  if (bedPrep?.level === level && bedPrep.hero === S.hero && bedPrep.i >= bedPrep.list.length) return;
  const s = boardLayout(index, safeArea()).size * (cv.width / W);
  if (bedPrep?.level !== level || bedPrep.s !== s || bedPrep.hero !== S.hero) {
    bedPrep = { level, hero: S.hero, s, list: bedLayers(level), i: 0 };
  }
  if (bedPrep.i >= bedPrep.list.length || bedPrep.queued) return;
  if (idle && window.requestIdleCallback) {
    const job = bedPrep;
    job.queued = true;
    window.requestIdleCallback(() => {
      job.queued = false;
      if (job === bedPrep) prepareBed(index);
    }, { timeout: 80 });
    return;
  }
  const b = bedPrep.list[bedPrep.i], art = bedArt(skin(b.color), b.cells, s, bedPrep);
  if (!art) return;
  bedPrep.i++;
  // Some canvases postpone painting until the first copy.
  if (!bedSample) {
    const sample = document.createElement("canvas");
    sample.width = sample.height = 1;
    bedSample = sample.getContext("2d");
  }
  bedSample.drawImage(art.face, 0, 0);
}
function bedCenter(bed, ox, oy) {
  const [mr, mc] = bed.cells.reduce((m, [r, c]) => [Math.max(m[0], r), Math.max(m[1], c)], [0, 0]);
  return [ox + (mc + 1) * cell / 2, oy + (mr + 1) * cell / 2];
}

function drawBedCat(x, y, s, key, seed, f, going, lt) {
  // A fill travels for a quarter second. Let the last arrival touch
  // the cushion before joining the others, still inside the same LEAVE.
  const landed = (f.t - 1) / 4;
  const age = Math.min(lt, landed) - (seed * 0.017 % 0.05);
  const cheer = going && !S.calm;
  const wake = !going ? 0 : S.calm ? 1 : catEase(age, 0.26);
  const settle = !S.calm && landed < 0.26;
  const land = settle ? 0.115 * catPulse(landed, 0.13) - 0.032 * catPulse(landed - 0.12, 0.14) : 0;
  const rock = settle ? catPulse(landed, 0.15) - 0.55 * catPulse(landed - 0.12, 0.14) : 0;
  const stretch = cheer ? catPulse(age - 0.07, 0.25) * 0.09 : 0;
  const bounce = cheer ? catArc(age - 0.21, 0.24) : 0;
  const squash = land - stretch + (cheer ? catPulse(age - 0.45, 0.14) * 0.045 : 0);
  drawCat(x, y + squash * s * 0.3, s * 0.84, key, {
    seed, wake, still: true, noShadow: true, nap: !settle, breath: 1, breathe: S.calm ? 1 : undefined,
    lean: 0.06 * rock, earL: 0.7 * rock, earR: 0.38 * rock,
    tuck: bounce * 0.55, tilt: bounce * 0.065,
    hat: hatFor(key), neck: neckFor(key), sx: 1 + squash * 0.7, sy: 1 - squash,
    hop: bounce * 7, wag: cheer ? catArc(age - 0.21 - CAT_TAIL_LAG, 0.24) * 0.055 : 0, smile: cheer ? catPulse(age - 0.23, 0.16) : 0,
  });
}

// Match silhouette as well as color. The three pairs retain their outlines
// as beds disappear, even on a one-square bed with a rail.
const pairInk = "#191B40";
function pairBadge(x, y, r, pair, lock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineJoin = ctx.lineCap = "round";
  if (pair === PAIR[0]) oval(0, 0, 1, 1);
  else if (pair === PAIR[1]) rr(-.94, -.94, 1.88, 1.88, .18);
  else poly([[-1, -.92], [1, -.92], [1, .2], [.72, .68], [0, 1.13], [-.72, .68], [-1, .2]]);
  ctx.lineWidth = .34; ctx.strokeStyle = "#FFFFFF"; ctx.stroke();
  fs(pair[0], pairInk, .19);
  ctx.save(); ctx.clip();
  ctx.fillStyle = boardDyes().metal; ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  ctx.fillStyle = "#FFFDE9"; oval(-.43, -.58, .22, .085, -.56); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = pairInk;
  ctx.lineWidth = .23;
  if (lock) {
    ctx.beginPath(); ctx.arc(0, -.12, .32, Math.PI, 0); ctx.stroke();
    rr(-.51, -.14, 1.02, .67, .14); ctx.fill();
  } else {
    ctx.rotate(-Math.PI / 4);
    oval(-.34, 0, .28, .28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-.06, 0); ctx.lineTo(.64, 0);
    ctx.lineTo(.64, .29); ctx.moveTo(.3, 0); ctx.lineTo(.3, .22); ctx.stroke();
  }
  ctx.restore();
}

// Keep both cushions inside the footprint. The little ladder sits on
// the lowest exposed edge, away from the upper rail and count.
function bunkTrim(x, y, s, key, child) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineCap = "round";
  for (const [ink, width] of [["#763E27", .078], ["#FFCE87", .04]]) {
    ctx.beginPath();
    for (const u of [.15, .34]) { ctx.moveTo(u, -.4); ctx.lineTo(u - .04, -.065); }
    for (const v of [-.3, -.18]) { ctx.moveTo(.14, v); ctx.lineTo(.31, v); }
    ctx.strokeStyle = ink; ctx.lineWidth = width; ctx.stroke();
  }
  ctx.restore();
  if (S.shapes) colorBadge(key, x + .47 * s, y - Math.max(8, .19 * s), s);
  if (child) pairBadge(x + .8 * s, y - .16 * s, s * .145, pairOf(child.id), false);
}
function bunkIcon(x, y, s) {
  for (const [key, dy] of [[skin("k"), .39], [skin("o"), .06]]) {
    const C = CATS[key];
    rr(x + .07 * s, y + dy * s, .86 * s, .54 * s, .18 * s);
    fs(C.bed, C.dark, s * .045);
    rr(x + .17 * s, y + (dy + .085) * s, .66 * s, .28 * s, .13 * s);
    fs(bedding[key].inside);
    if (dy === .39) continue;  // the exposed lower edge gets its symbol on the trim
    ctx.fillStyle = bedding[key].print;
    if (S.shapes) colorBadge(key, x + .5 * s, y + (dy + .22) * s, s);
    else paw(x + .5 * s, y + (dy + .22) * s, .17 * s);
  }
  bunkTrim(x + .035 * s, y + s, s, skin("k"));
}

function drawBed(bed, lifted, intro) {
  const key = skin(bed.color), C = CATS[key], s = cell;
  // A full bed (need 0): its cats wake up, sit up and cheer, the bed gives a happy little
  // bounce, then it floats up and fades away, all within LEAVE (0.95 seconds).
  const going = bed.need === 0;
  const lt = going ? bed.leaveT : 0;
  const fade = going ? (bed.under ? catEase(lt - .24, .25) : clamp01((lt - 0.65) / 0.3)) : 0;
  if (fade === 1) return;
  let ox = gx + (bed.x + bed.nx) * s, oy = gy + (bed.y + bed.ny) * s - (S.calm ? 0 : catSine(fade) * s * 0.3);
  let sx = 1, sy = 1, lift = 0;
  if (!S.calm) {
    if (bed.revealAt !== undefined) {
      const age = time - bed.revealAt;
      oy -= catPulse(age - .32, .32) * s * .085;
      sy += .045 * catPulse(age - .32, .26) - .032 * catPulse(age - .58, .16);
    }
    const pick = bed.popT ?? -9, drop = bed.dropT ?? -9;
    lift = lifted ? catEase(time - pick, 0.16) : catEase(drop - pick, 0.16) * (1 - catEase(time - drop, 0.12));
    const stop = time - (bed.stopT ?? -9);
    const down = time - drop;
    // Releasing on arrival is one impact. A slide can also stop under a held finger.
    const press = Math.max(catPulse(stop, 0.18), catPulse(down - 0.04, 0.18));
    const rebound = catPulse(Math.min(stop, down - 0.04) - 0.18, 0.14);
    const squash = 0.046 * press - 0.013 * rebound;
    sx += lift * 0.025 + squash * 0.7; sy += lift * 0.025 - squash;
    const shake = time - (bed.shakeT === undefined ? -9 : bed.shakeT);
    if (shake < 0.3) {
      const k = Math.sin(shake * 60) * (1 - shake / 0.3) * s * 0.045;
      ox += k * (bed.shakeX || 0); oy += k * (bed.shakeY || 0);
    }
  }
  // Soft stuffing: long while it slides, then it bunches up, leans and settles.
  const jw = bed.w || (bed.w = Math.max(...bed.cells.map(b => b[1])) + 1), jh = bed.h || (bed.h = Math.max(...bed.cells.map(b => b[0])) + 1);
  const jx = S.calm ? 0 : bed.wx || 0, jy = S.calm ? 0 : bed.wy || 0;
  const longX = jx * (bed.goX || 0) / jw, longY = jy * (bed.goY || 0) / jh;
  sx += longX * 0.62 - longY * 0.38; sy += longY * 0.62 - longX * 0.38;
  const skewX = -jx * 0.62 / jh, skewY = -jy * 0.40 / jw;
  ctx.save();
  let grow = intro === undefined ? 1 : intro;
  if (!S.calm) grow *= 1 + (going ? catPulse(lt, 0.3) * 0.05 : catPulse(1 - bed.squash, 1) * 0.03);
  let pivotX = 0, pivotY = 0;
  if (grow !== 1 || sx !== 1 || sy !== 1 || skewX || skewY) {
    [pivotX, pivotY] = bedCenter(bed, ox, oy);
    ctx.translate(pivotX, pivotY); ctx.transform(grow * sx, skewY, skewX, grow * sy, 0, 0); ctx.translate(-pivotX, -pivotY);
  }
  ctx.globalAlpha *= 1 - fade;
  const cloth = bedding[key];
  const art = bedArt(key, bed.cells), spread = BED_PAD * s * (1 + lift * 0.5);
  ctx.drawImage(art.shadow, ox - spread, oy - spread + s * 0.09 + lift * s * 0.10, art.w * s + spread * 2, art.h * s + spread * 2);
  oy -= lift * Math.min(6, s * 0.09);
  const height = bed.under ? 1 - .255 / art.h : 1;
  if (bed.under) {
    if (!going) {
      const lower = bedArt(skin(bed.under.color), bed.cells);
      ctx.drawImage(lower.face, ox, oy, art.w * s, art.h * s);
    }
    ctx.save();
    ctx.translate(0, oy); ctx.scale(1, height); ctx.translate(0, -oy);
  }
  ctx.drawImage(art.face, ox, oy, art.face.width / (cv.width / W), art.face.height / (cv.width / W));
  if (going) bedSweep(bed, ox, oy, jw, jh);
  const layer = (color, inset, radius) => { ctx.fillStyle = color; bedPath(ox, oy, bed.cells, s * inset, s * radius); ctx.fill(); };

  if (!going && isLocked(bed)) layer("rgba(24, 30, 90, 0.38)", 0.05, 0.26);

  // one spot per cat this bed holds
  const done = bed.total - bed.need;
  bed.cells.forEach(([r, c], j) => {
    if (j >= bed.total) return;
    const cx = ox + (c + 0.5) * s, cy = oy + (r + 0.5) * s;
    const f = j < done ? bed.fills[j] : null;
    // Let the first cat snuggle up beside the rail, with both eyes showing.
    const rail = j === 0 && bed.axis;
    const x = cx + (rail === "v" ? s * 0.08 : 0), y = cy + (rail === "h" ? s * 0.06 : 0);
    const seed = bed.id * 7 + j + 0.5;
    // Keep the cat and its shape round on the shallower top cushion.
    if (bed.under) {
      ctx.save();
      ctx.translate(x, y); ctx.scale(height, 1); ctx.translate(-x, -y);
    }
    if (f && (f.t >= 1 || S.calm)) {
      drawBedCat(x, y, s, key, seed, f, going, lt);
    } else {
      ctx.fillStyle = cloth.print;
      const px = cx - (j === bed.cells.length - 1 ? s * 0.05 : 0);
      // Pressed into the cushion: a lit lower lip under the dark print.
      if (S.shapes) {
        ctx.save();
        ctx.translate(px, cy - (bed.under ? s * .045 : 0)); ctx.scale(1 / height, 1 / height);
        colorBadge(key, 0, 0, s);
        ctx.restore();
      }
      else {
        ctx.fillStyle = "rgba(255,255,255,0.75)"; paw(px + s * 0.008, cy + s * 0.02, s * 0.24);
        ctx.fillStyle = cloth.print; paw(px, cy, s * 0.24);
      }
      // The flight is drawn above all beds, outside the bed's transform.
      if (f) flying.push({ key, f, seed, sx: grow * sx * height, sy: grow * sy * height,
        tx: pivotX + (x - pivotX) * grow * sx, ty: pivotY + (y - (y - oy) * (1 - height) - pivotY) * grow * sy });
    }
    if (bed.under) ctx.restore();
  });

  if (!going) {
    // Even a single square has four spots: rail and key above, floor arrow and count below.
    const [r0, c0] = bed.cells[0];
    const locked = isLocked(bed), child = !freed && beds.find(b => b.lock === bed.id);
    if (bed.axis) {                        // rails: arrows show the only way this bed slides
      const vertical = bed.axis === "v", q = s * 0.103;
      ctx.save();
      ctx.translate(ox + (c0 + (vertical ? 0.16 : 0.26)) * s, oy + (r0 + (vertical ? 0.26 : 0.16)) * s);
      if (vertical) ctx.rotate(Math.PI / 2);
      rr(-q * 2.2, -q * 1.15, q * 4.4, q * 2.3, q * 1.15);
      ctx.fillStyle = "#FFFFFF"; ctx.fill(); ctx.strokeStyle = C.dark; ctx.lineWidth = s * 0.04; ctx.stroke();
      ctx.fillStyle = key === "w" ? INK : C.dark;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * q * 1.6, 0); ctx.lineTo(d * q * 0.45, -q * 0.7); ctx.lineTo(d * q * 0.45, q * 0.7); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (locked || child) {
      const right = bed.cells.reduce((end, [r, c]) => r === r0 ? Math.max(end, c) : end, c0);
      const bx2 = ox + (right + 0.77) * s, by2 = oy + (r0 + 0.22) * s, rad = s * 0.18;
      if (child && time < bed.keyUntil) {
        bedPath(ox, oy, bed.cells, s * .05, s * .26);
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = "#FFF1A6"; ctx.lineWidth = 3; ctx.stroke();
      }
      pairBadge(bx2, by2, rad, pairOf(locked ? bed.id : child.id), locked);
    }
    // how many cats it still needs
    const [tr, tc] = bed.cells[bed.cells.length - 1];
    if (bed.under) ctx.restore();
    const tx = ox + (tc + (bed.under ? .8 : .76)) * s, ty = oy + (tr + (bed.under ? .70 : .76)) * s * height;
    const rad = Math.max(5.8, s * (bed.under ? .16 : .2));
    ctx.fillStyle = C.dark; oval(tx, ty, rad + s * 0.04, rad + s * 0.04); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; oval(tx, ty, rad, rad); ctx.fill();
    label(String(bed.need), tx, ty - 0.5, Math.round(rad * 1.4), INK);
    if (bed.under) {
      const foot = bed.cells.find(([r]) => r === art.h - 1);
      bunkTrim(ox + foot[1] * s, oy + art.h * s, s, skin(bed.under.color), beds.find(b => b.lock === bed.lower));
    }
  } else if (bed.under) ctx.restore();
  ctx.restore();
}
