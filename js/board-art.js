"use strict";
/* The puzzle has one replaceable plate. Keep moving pieces, gates, revealed
   prints, arrow feedback and opening holes on the live side of the cache. */
const boardArt = { sheet: null, key: "", details: [] };

// Once the last bed is full, let the picture stand alone.
const visibleRug = i => L.picture && overlay?.kind === "win" ? null : rugs[i];
function boardKey(th) {
  let key = [levelIndex, W, H, cv.width, cv.height, cell, rows, cols, S.hero, S.shapes,
    th.tray, th.trayDark, th.wall, th.wallDark, th.soft, th.tiles, th.bg, L.picture, L.map].join("|");
  // Include live terrain even when a helper or Undo edits just one cell in place.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    key += walls[r][c] ? "#" : oneway[r][c] >= 0 ? ARROWS[oneway[r][c]]
      : creaky[r][c] ? String(creaky[r][c]) : visibleRug(r * cols + c) || ".";
  }
  return key;
}

// Chapter 50 keeps the same silhouette. Pair seven dyes with four stitched patterns.
const heartDyes = [
  ["#FFD6E5", "#DF779F"], ["#DCD8FF", "#9785DB"], ["#FFE0C9", "#E88E68"],
  ["#C4EEE8", "#59B7AE"], ["#FFD6D2", "#E97780"], ["#CFDEFF", "#7699DC"],
  ["#FFE7AF", "#D49247"],
];
function drawBoardSurface(th, w, h) {
  const art = boardArt, key = boardKey(th), pad = 36;
  // Bound even a minimum-cell board on a tiny viewport to one backing store.
  // Even dimensions give the 3x renderer an exact two-pixel step.
  const width = w + pad * 2 + w % 2, height = h + pad * 2 + h % 2;
  if (art.key !== key) {
    const sheet = art.sheet || (art.sheet = document.createElement("canvas"));
    const scale = Math.min(cv.width === W * 2 ? 1 : cv.width / W, 1.5, Math.sqrt(cv.width * cv.height / (width * height)));
    const pw = Math.max(1, Math.floor(width * scale)), ph = Math.max(1, Math.floor(height * scale));
    if (sheet.width !== pw) sheet.width = pw;
    if (sheet.height !== ph) sheet.height = ph;
    const g = sheet.getContext("2d");
    g.save();
    g.clearRect(0, 0, pw, ph);
    g.scale(pw / width, ph / height);
    g.translate(pad, pad);
    art.details.length = 0;
    paintBoard(g, th, w, h, art.details);
    g.restore();
    art.key = key;
  }
  // The soft plate is already antialiased. Replicate exact 2:1 pixels on
  // high-density screens, and keep interpolation on for fractional scales.
  const double = width * cv.width === art.sheet.width * W * 2 && height * cv.height === art.sheet.height * H * 2;
  if (double) { ctx.save(); ctx.imageSmoothingEnabled = false; }
  ctx.drawImage(art.sheet, gx - pad, gy - pad, width, height);
  if (double) ctx.restore();
  for (const item of art.details) {
    const {r, c, way, print} = item, x = gx + c * cell, y = gy + r * cell, k = r * cols + c;
    if (way >= 0) {
      const age = time - arrowT[k];
      if (age < .6) drawArrowTile(x, y, cell, way, th, S.calm ? .5 : .8 * (1 - age / .6), r, c);
    } else if (print) {
      if (floorCats[r][c]) continue;
      ctx.save();
      ctx.translate(x + cell / 2, y + cell / 2);
      ctx.fillStyle = item.dye ? item.dye[1] : print === "heart" ? "#EB9EB5" : print === "star" ? "#DDB455" : "#A8A4DC";
      drawMotif(print, cell * .26);
      if (item.dye) {
        ctx.fillStyle = "#FFF9F4";
        if (item.pattern === 1) drawMotif("heart", cell * .14);
        if (item.pattern === 2) drawMotif("star", cell * .11);
        if (item.pattern === 3) paw(0, 0, cell * .17);
      }
      if (!S.calm && overlay?.kind === "win" && overlay.delay > 0 && overlay.delay <= 1) {
        const age = 1 - overlay.delay - .62 * (r + c) / (rows + cols - 2);
        ctx.globalAlpha = .42 * catPulse(age, .34);
        ctx.fillStyle = "#FFFFFF";
        drawMotif(print, cell * .26);
      }
      ctx.restore();
    } else drawHole(x, y, cell, S.calm ? 1 : clamp01((time - (holeT[k] ?? -9)) / .25));
  }
}

function boardRect(g, x, y, w, h, radius, color) {
  g.beginPath(); addRR(x, y, w, h, radius, g);
  g.fillStyle = color; g.fill();
}

function paintBoard(g, th, w, h, details) {
  const s = cell, dark = mix(th.trayDark, INK, .38);
  const rim = (edge, dy, color) => boardRect(g, -edge, dy - edge, w + 2 * edge, h + 2 * edge, 12 + edge, color);
  const light = (...stops) => catStops(g.createLinearGradient(0, 0, w * .65, h), ...stops);
  // Broad penumbra below the tray, close contact under its lower lip.
  g.save();
  g.translate(3, 11);
  g.beginPath(); addRR(-10, -10, w + 20, h + 20, 22, g);
  g.strokeStyle = dark;
  for (let i = 7; i >= 1; i--) {
    g.globalAlpha = .116 - .015 * i;
    g.lineWidth = i * 3.8;
    g.stroke();
  }
  g.restore();
  // Only shade the perimeter. No stacked full-tray gradient fills.
  rim(12, 8, dark);
  g.save();
  g.beginPath(); g.rect(-14, -14, w + 28, h + 36);
  addRR(2, 2, w - 4, h - 4, 10, g); g.clip("evenodd");
  rim(12, 6, light(0, th.tray, .65, th.trayDark, 1, dark));
  rim(12, 0, light(0, th.soft, .5, th.tray, 1, th.trayDark));
  rim(10.5, .6, light(0, mix(th.tray, "#FFF8E7", .62), .55, th.wall, 1, th.tray));
  rim(9, 1.3, light(0, mix(th.tray, "#FFF8E7", .27), .51, th.tray, 1, th.trayDark));
  rim(5, 1, light(0, th.tray, .8, th.trayDark, 1, th.wall));
  rim(3, 0, light(0, dark, .52, th.trayDark, 1, th.wall));
  g.restore();
  rim(0, 0, mix(th.tray, th.trayDark, .52));

  const tiles = new Map();
  g.lineCap = g.lineJoin = "round";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (walls[r][c]) continue;
    const x = c * s, y = r * s, way = oneway[r][c];
    if (way >= 0) {
      details.push({r, c, way});
      continue;
    }
    if (creaky[r][c] === 1) { drawPlank(x, y, s, g); continue; }
    const print = L.picture && CAST.includes(L.map[r][c]) && (L.picture !== "heart" && c === cols - 1 ? "star" : L.picture);
    if (print) {
      const n = levelIndex - 49 * CHAPTER_SIZE;
      const dye = print === "heart" && n >= 0 && n < CHAPTER_SIZE && heartDyes[n % heartDyes.length];
      const ink = dye ? dye[0] : print === "heart" ? "#FFDFE9" : print === "star" ? "#FFEDBE" : "#E2DFFF";
      boardRect(g, x + 1.4, y + 1.5, s - 2.8, s - 2.8, s * .16, ink);
      details.push({r, c, print, dye, pattern: n % 4});
      continue;
    }
    const base = th.tiles[(r + c) % 2];
    let tile = tiles.get(base);
    if (!tile) {
      const low = mix(base, th.trayDark, .32), high = mix(base, "#FFFFFF", .78);
      tile = {
        edge: catStops(g.createLinearGradient(0, 0, s * .10, s), 0, "#FFFFFF", .34, base, .86, low, 1, mix(low, dark, .18)),
        face: catStops(g.createLinearGradient(0, 0, s * .55, s), 0, high, .48, base, 1, mix(base, th.trayDark, .13))
      };
      tiles.set(base, tile);
    }
    g.save();
    g.translate(x, y);
    boardRect(g, 1.4, 1.5, s - 2.8, s - 2.8, s * .16, tile.edge);
    boardRect(g, 2.3, 3, s - 5, s - 5 - s * .04, s * .14, tile.face);
    g.restore();
    if (creaky[r][c] === 2) details.push({r, c});
  }
  // A single pool of window light across the grid. The rim casts inward
  // along the top and left, with a thinner occlusion line at the far edges.
  g.save();
  g.beginPath(); addRR(0, 0, w, h, 12, g); g.clip();
  g.fillStyle = light(0, "#FFF9E82E", .36, "#FFFFFF00", 1, th.trayDark + "18");
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = dark; g.globalAlpha = .067 - i * .01;
    g.lineWidth = 3 + i * s * .085;
    g.beginPath(); addRR(1, 2, w, h, 12, g); g.stroke();
  }
  g.restore();
  // Keep the chapter tint and rim shadow off the directional and color cues.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (walls[r][c]) continue;
    const way = oneway[r][c], rug = visibleRug(r * cols + c);
    if (way >= 0) drawArrowTile(c * s, r * s, s, way, th, 0, r, c, g);
    else if (rug) drawRug((c + .5) * s, (r + .5) * s, s, skin(rug), g);
  }
  paintWalls(g, th, s, w, h);
}

// Walk exposed edges clockwise. A right turn keeps diagonally touching
// blocks separate. Round both the outer corners and the inside of an L.
function wallLoops() {
  const edges = new Map(), stride = cols + 1, step = [1, stride, -1, -stride];
  const add = (p, d) => edges.set(p * 4 + d, true);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!walls[r][c]) continue;
    const p = r * stride + c;
    if (!walls[r - 1]?.[c]) add(p, 0);
    if (!walls[r][c + 1]) add(p + 1, 1);
    if (!walls[r + 1]?.[c]) add(p + stride + 1, 2);
    if (!walls[r][c - 1]) add(p + stride, 3);
  }
  const loops = [];
  while (edges.size) {
    const start = edges.keys().next().value, loop = [];
    let d = start % 4, p = (start - d) / 4;
    do {
      edges.delete(p * 4 + d);
      p += step[d];
      const next = [1, 0, 3].map(turn => (d + turn) % 4).find(k => p * 4 + k === start || edges.has(p * 4 + k));
      if (next !== d) loop.push({x:p % stride, y:Math.floor(p / stride),
        dx:d === 1 || next === 1 ? -1 : 1, dy:d === 0 || next === 0 ? 1 : -1, convex:next === (d + 1) % 4});
      d = next;
    } while (p * 4 + d !== start);
    loops.push(loop);
  }
  return loops;
}

function paintWalls(g, th, s, w, h) {
  const loops = wallLoops();
  if (!loops.length) return;
  const layer = (inset, dx, dy, color) => {
    g.beginPath();
    for (const loop of loops) {
      const x = p => p.x * s + p.dx * inset + dx, y = p => p.y * s + p.dy * inset + dy;
      const a = loop[0], b = loop[loop.length - 1];
      g.moveTo((x(a) + x(b)) / 2, (y(a) + y(b)) / 2);
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        g.arcTo(x(p), y(p), x(q), y(q), p.convex ? s * .25 - inset : Math.max(0, s * .035 + inset));   // real browsers refuse a negative radius
      }
      g.closePath();
    }
    g.fillStyle = color; g.fill();
  };
  const deep = mix(th.wallDark, INK, .34), warm = mix(th.wall, "#FFFAE9", .68);
  const tint = (a, b) => catStops(g.createLinearGradient(0, 0, w * .55, h), 0, a, 1, b);
  g.save();
  for (let i = 0; i < 5; i++) {
    g.globalAlpha = .145 - .025 * i;
    layer(s * (.032 - .017 * i), s * .042, s * .082, deep);
  }
  g.restore();
  layer(s * .035, 0, s * .04, deep);
  layer(s * .035, 0, s * .014, th.wallDark);
  layer(s * .035, 0, -s * .04, mix(th.wall, th.wallDark, .58));
  layer(s * .052, -s * .012, -s * .054, th.soft);
  layer(s * .073, -s * .014, -s * .058, warm);
  layer(s * .086, -s * .008, -s * .04, mix(th.wall, warm, .61));
  layer(s * .096, s * .006, -s * .018, mix(th.wall, warm, .3));
  layer(s * .107, s * .015, -.003 * s, tint(mix(th.wall, warm, .18), th.wall));
  // Catch the light above each exposed run, even on the inside of a step.
  g.save(); g.clip();
  g.lineCap = "round"; g.strokeStyle = "#FFFFF37D"; g.lineWidth = s * .038;
  const crown = catStops(g.createRadialGradient(0, 0, 0, 0, 0, 1),
    0, "#FFFCE88A", .55, "#FFFCE832", 1, "#FFFCE800");
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!walls[r][c] || walls[r - 1]?.[c]) continue;
    const left = c;
    while (walls[r][c + 1] && !walls[r - 1]?.[c + 1]) c++;
    const width = (c + 1 - left) * s;
    g.save();
    g.translate(left * s + width * .42, r * s);
    g.scale(width * .57, s * .62);
    g.fillStyle = crown; g.fillRect(-1, -1, 2, 2);
    g.restore();
    const y = (r + .139) * s, x = (left + .24) * s;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .28, y); g.stroke();
  }
  g.restore();
}

// Local coordinates keep the same gradients through pop-in, rolls and resize.
let boardPaint;
function boardDyes() {
  if (boardPaint) return boardPaint;
  const linear = (x, y, u, v, ...stops) => catStops(ctx.createLinearGradient(x, y, u, v), ...stops);
  return boardPaint = {
    button: linear(0, 0, 0, 1, 0, "#FFF6CE90", .22, "#FFE69200", .46, "#9A300013", .84, "#84280233", 1, "#76270066"),
    pressed: linear(0, 0, 0, 1, 0, "#782502BB", .22, "#8A27035C", .82, "#9A300040", 1, "#FFCF7670"),
    sweep: linear(-.5, 0, .5, 0, 0, "#FFF4B000", .47, "#FFFDDC96", .65, "#FFF6C845", 1, "#FFF8B000"),
    wood: linear(.15, 0, .42, 1, 0, "#FFF2BC", .29, "#E8B672", .66, "#D9A86C", 1, "#AE6435"),
    folds: linear(-.46, 0, .46, -.04, 0, "#513A9AB0", .13, "#FFFFFF6A", .24, "#FFFFFF10", .29, "#513A9A68",
      .39, "#FFF6E96A", .58, "#FFFFFF00", .71, "#513A9A80", .8, "#FFF5FF48", 1, "#452D8EBD"),
    metal: linear(-.6, -.9, .6, .9, 0, "#FFFDE2C0", .38, "#FFFFFF00", .81, "#FFFFFF00", 1, "#87233666"),
    yarn: catStops(ctx.createRadialGradient(-.38, -.5, .03, -.15, -.22, 1.24),
      0, "#FFF9E9C0", .43, "#FFB2C400", .73, "#D83B7660", .92, "#802054A8", 1, "#B7337290"),
    contact: catStops(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), 0, "#38193C99", .56, "#44204755", 1, "#45204600")
  };
}

// A stripe of sunlight through the window, drifting behind the interface.
// Each season changes the slant, warmth and dust. The clock stops in Calm.
let skySeason = -1, skyRays;
function boardSky() {
  const season = SEASON_ENDS.findIndex(n => n > levelIndex);
  const slope = .44 + season % 4 * .1;
  if (skySeason !== season || !skyRays) {
    skySeason = season;
    const sun = ["#FFFBE8", "#FFFFFF", "#FFFADC", "#F0F6FF", "#FFF2DA"][season % 5] || "#FFFFFF";
    const d = 1 / (1 + slope * slope);
    skyRays = catStops(ctx.createLinearGradient(0, 0, d, -slope * d),
      0, sun + "00", .24, sun + "4D", .6, sun + "3D", 1, sun + "00");
  }
  const t = S.calm ? 0 : time, drift = Math.sin(t * .095) * .1;
  const h = gy / W;
  ctx.save(); ctx.scale(W, W);
  ctx.fillStyle = skyRays;
  for (let i = 0; i < 3; i++) {
    const w = i === 0 ? .29 : i === 1 ? .09 : .19;
    ctx.save();
    ctx.translate(drift + (i === 0 ? -.18 : i === 1 ? .12 : .52), 0);
    ctx.scale(w, w);
    const y = h / w, x = slope * y;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1, 0);
    ctx.lineTo(x + 1, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (S.calm || overlay || leaving.length || effects.length) return;
  ctx.save();
  ctx.globalAlpha = .72;
  for (let i = 0; i < 10; i++) {
    const x = W * ((.09 + i * .382 + .04 * Math.sin(i + t * .19)) % 1);
    const y = ((i * .517 + .084 + t * (.003 + (i % 3) * .001)) % 1) * (H + 16) - 8;
    if (y > gy - 6 && y < gy + rows * cell + 14) continue;
    particle("dot", x, y, 3 + (i % 3) * 1.7, .12 + .1 * Math.sin(i + t * .61), 1, 0, true);
  }
  ctx.restore();
}

function bedSweep(bed, x, y, w, h) {
  const u = (bed.leaveT - .18) / .49;
  if (S.calm || u <= 0 || u >= 1 || (levelIndex + bed.id) % 2) return;
  ctx.save();
  bedPath(x, y, bed.cells, cell * BED_EDGE, cell * BED_ROUND); ctx.clip();
  ctx.translate(x + (w + h * .32 + 1) * cell * u - .5 * cell, y);
  ctx.transform(cell, 0, -.32 * cell, cell, 0, 0);
  ctx.fillStyle = boardDyes().sweep;
  ctx.fillRect(-.5, 0, 1, h);
  ctx.restore();
}

function winCardLight(x, y, w, h) {
  ctx.save();
  rr(x, y, w, h, 28); ctx.clip();
  // Leave the white field under every line of type intact.
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = 4 + i * 4;
    ctx.strokeStyle = i < 2 ? "#F1C89866" : "#EFAF681A";
    ctx.stroke();
  }
  rr(x + 4, y + 3, w - 8, h - 7, 24);
  ctx.strokeStyle = "#FFFCF3"; ctx.lineWidth = 2.5; ctx.stroke();
  rr(x + 9, y + 9, w - 18, h - 18, 21);
  ctx.setLineDash([4, 6]); ctx.lineWidth = 1.6; ctx.strokeStyle = "#F0C696"; ctx.stroke();
  ctx.restore();
}

function primaryLight(x, y, w, h, pressed) {
  ctx.save();
  rr(x, y, w, h, h / 2); ctx.clip();
  ctx.translate(x, y); ctx.scale(w, h);
  ctx.fillStyle = pressed ? boardDyes().pressed : boardDyes().button;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
  if (!pressed) {
    rr(x + 3, y + 2, w - 6, h - 6, (h - 6) / 2);
    ctx.lineWidth = 1.4; ctx.strokeStyle = "#FFE08780"; ctx.stroke();
  }
}
