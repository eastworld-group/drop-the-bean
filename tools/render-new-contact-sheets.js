// Render the new boards in a compact review sheet. Floor tiles, prints, rugs,
// arrows and walls go through the game's real paintBoard implementation.
"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const { createCanvas } = require("@napi-rs/canvas");
global.window = {};
require("../levels-data.js");
const all = global.window.LEVELS;
const colors = { k: "#27252E", g: "#90949A", o: "#E8A35A", b: "#7298D2", w: "#E8D9B6", p: "#C584B7", m: "#78B59A" };
const source = fs.readFileSync(require.resolve("../js/board-art.js"), "utf8");
const coreCanvas = createCanvas(1, 1), base = coreCanvas.getContext("2d");
const ctx = {
  console, boardArt: undefined, rows: 0, cols: 0, cell: 22, rugs: [], walls: [], oneway: [], creaky: [], overlay: null,
  L: null, S: { hero: "k", shapes: [], calm: true }, CHAPTER_SIZE: 25, levelIndex: 0,
  TH: { tray: "#E5D7C1", trayDark: "#9E8872", wall: "#8D7562", wallDark: "#745F50", soft: "#F7EAD6",
    tiles: ["#EADFCF", "#F2E7D8"] }, INK: "#292734", floorCats: [],
  mix: (a, b, t) => {
    const x = a.slice(1), y = b.slice(1), c = [0, 2, 4].map(i => Math.round(parseInt(x.slice(i, i + 2), 16) * (1 - t) + parseInt(y.slice(i, i + 2), 16) * t));
    return "#" + c.map(n => n.toString(16).padStart(2, "0")).join("");
  },
  catStops: (grad, ...stops) => { for (let i = 0; i < stops.length; i += 2) grad.addColorStop(stops[i], stops[i + 1]); return grad; },
  addRR: (x, y, w, h, r, g) => { g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); },
  skin: key => colors[key.toLowerCase()] || "#887CA8",
  drawPlank: (x, y, s, g) => { g.fillStyle = "#C8A77A"; g.fillRect(x + 2, y + s * .38, s - 4, s * .25); },
  drawArrowTile: (x, y, s, way, th, alpha, r, c, g) => {
    g.save(); g.globalAlpha = .9; g.fillStyle = "#D8B766"; g.fillRect(x + 2, y + 2, s - 4, s - 4);
    g.fillStyle = "#554D55"; g.font = `bold ${s * .72}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(["↑", "↓", "←", "→"][way], x + s / 2, y + s / 2); g.restore();
  },
  drawRug: (x, y, s, color, g) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, s * .34, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#FFF9ED"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, s * .22, 0, Math.PI * 2); g.stroke(); },
  paintWalls: (g, th, s, w, h) => { for (let r = 0; r < ctx.rows; r++) for (let c = 0; c < ctx.cols; c++) if (ctx.walls[r][c]) { g.fillStyle = th.wall; g.fillRect(c * s + 1, r * s + 1, s - 2, s - 2); g.fillStyle = th.wallDark; g.fillRect(c * s + 2, r * s + s * .78, s - 4, 2); } },
};
vm.createContext(ctx); vm.runInContext(source, ctx, { filename: "js/board-art.js" });
const paintBoard = ctx.paintBoard;
const labels = createCanvas(1, 1).getContext("2d");
function render(level, index, target, ox, oy, tw, th) {
  const g = target.getContext("2d"), cell = Math.min(18, Math.floor((tw - 20) / level.cols), Math.floor((th - 36) / level.rows));
  const w = cell * level.cols, h = cell * level.rows;
  g.fillStyle = "#F8F4ED"; g.fillRect(ox, oy, tw, th);
  g.fillStyle = "#5C5260"; g.font = "bold 12px sans-serif"; g.fillText(`${index + 1} · ${level.best}`, ox + 7, oy + 15);
  ctx.rows = level.rows; ctx.cols = level.cols; ctx.cell = cell; ctx.levelIndex = index; ctx.L = level;
  ctx.rugs = [...level.map.join("")].map(ch => ch >= "A" && ch <= "Z" ? ch.toLowerCase() : null);
  ctx.walls = level.map.map(row => [...row].map(ch => ch === "#"));
  ctx.oneway = level.map.map(row => [...row].map(ch => "^v<>".indexOf(ch)));
  ctx.creaky = level.map.map(row => [...row].map(ch => ch === "c" ? 1 : 0));
  ctx.floorCats = level.map.map(row => [...row].map(ch => colors[ch] ? ch : null));
  g.save(); g.translate(ox + (tw - w) / 2, oy + 23); paintBoard(g, ctx.TH, w, h, []); g.restore();
  for (const [r, row] of level.map.entries()) for (const [c, ch] of [...row].entries()) {
    if (!colors[ch]) continue;
    const x = ox + (tw - w) / 2 + c * cell, y = oy + 23 + r * cell;
    g.fillStyle = colors[ch]; g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * .19, 0, Math.PI * 2); g.fill();
  }
  for (const bed of level.beds) {
    const color = colors[bed.color];
    for (const [dr, dc] of bed.cells) {
      const x = ox + (tw - w) / 2 + (bed.c + dc) * cell, y = oy + 23 + (bed.r + dr) * cell;
      g.fillStyle = color; g.globalAlpha = .88; g.beginPath(); g.roundRect(x + 2, y + 2, cell - 4, cell - 4, cell * .18); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = "#FFF9ED"; g.lineWidth = 1; g.stroke();
    }
  }
}
for (let sheet = 0; sheet < 4; sheet++) {
  const canvas = createCanvas(1900, 1570), g = canvas.getContext("2d");
  g.fillStyle = "#EDE5DA"; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#413844"; g.font = "bold 26px sans-serif"; g.fillText(`V48 boards ${1801 + sheet * 100}–${1900 + sheet * 100}`, 22, 34);
  for (let j = 0; j < 100; j++) render(all[1800 + sheet * 100 + j], 1800 + sheet * 100 + j, canvas, 10 + j % 10 * 188, 48 + Math.floor(j / 10) * 150, 180, 148);
  fs.writeFileSync(`.shots/boards-${sheet + 1}.png`, canvas.toBuffer("image/png"));
}
console.log("Rendered four 100-board sheets with js/board-art.js paintBoard().");
