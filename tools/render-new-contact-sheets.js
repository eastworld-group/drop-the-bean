// NODE_PATH must include @napi-rs/canvas. One sheet per chapter.
// Run the PWA at phone size with a disposable save, then crop the actual tray.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createCanvas, Path2D } = require("@napi-rs/canvas");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const source = [...read("index.html").matchAll(/src="(js\/[^"]+\.js)"/g)]
  .map(m => m[1]).filter(name => name !== "js/main.js").map(read).join("\n");
global.window = { Path2D, crypto: { randomUUID: () => "00000000-0000-4000-8000-000000000001" } };
require("../levels-data");
const phone = createCanvas(390, 844);
const document = {
  addEventListener() {}, body: { appendChild() {} }, getElementById: () => phone,
  createElement: tag => tag === "canvas" ? createCanvas(1, 1) : { style: {} },
};
function harness() {
  W = cv.width; H = cv.height; time = 10;
  S = freshSave(); S.calm = true; S.peekGift = true;
  return (i, steps, paint = true) => {
    startLevel(i, false, false, true);
    overlay = null;
    if (i >= 1800 && starMarks(L.best).join() !== limits(L.best).join())
      throw Error("Star thresholds disagree at " + (i+1));
    if (steps) {
      for (const [id, dr, dc] of steps) {
        const bed = beds.find(b => b.id === id);
        if (!bed || !doStep(bed, dr, dc)) throw Error("Illegal move at " + (i+1) + "/" + (slides+1));
      }
      if (beds.length || catsLeft || overlay?.kind !== "win" || slides !== L.best || !S.stars[i])
        throw Error("Incomplete replay at " + (i+1));
      if (!paint) return;
    }
    introT = 2;
    ctx.clearRect(0, 0, W, H);
    drawGame();
    return [gx-19, gy-19, cols*cell+38, rows*cell+42];
  };
}
const math = Object.create(Math);
let seed;
math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const draw = Function("document","window","localStorage","getComputedStyle","Math","limits",
  source + "\nlet exitFrame=null,screenAt=0,purchase=null,uiUntil=0,opening=null; const stageTime=()=>time,animateUntil=()=>{}; return (" + harness + ")()")(document, window, { getItem: () => null, setItem() {}, removeItem() {} }, () => ({}), math, require("./quality").limits);
const solutions = require("./solutions.json");
if (process.argv[2] === "--replay") {
  if (solutions.length !== window.LEVELS.length) throw Error("Missing solutions");
  solutions.forEach((steps, i) => { seed = i+1; draw(i,steps,false); });
  console.log("js/play.js won", solutions.length, "levels in", solutions.flat().length, "slides");
  process.exit(0);
}
const compact = process.argv.includes("--compact");
const out = path.resolve(root, process.env.SHEET_DIR || ".shots");
fs.mkdirSync(out, {recursive:true});
// Pass --levels=1804,1932,... for compact review sheets. Use the same
// game drawing for the opening and for the pastel print after a win.
function tray(g, i, x, y, tw, th, finished) {
  const level = window.LEVELS[i];
  seed = i+1;
  const rect = draw(i, finished && solutions[i]);
  const scale = Math.min((tw-8)/rect[2], (th-30)/rect[3]);
  const w = rect[2]*scale, h = rect[3]*scale;
  g.fillStyle = "#433949"; g.font = "bold 16px sans-serif";
  g.fillText(compact ? `${i+1}    ·    ${level.best}` : `${i+1}    ·    ${level.best} slides`, x+14, y+21);
  g.drawImage(phone,...rect,x+(tw-w)/2,y+27+(th-30-h)/2,w,h);
}
if (process.argv[2]?.startsWith("--levels=")) {
  const ids = process.argv[2].slice(9).split(",").map(n => Number(n)-1);
  if (!ids.every(i => Number.isInteger(i) && i>=1800 && i<2200)) throw Error("Invalid level list");
  for (const finished of [false, true]) {
    const list = ids.filter(i => !finished || window.LEVELS[i].picture);
    const tw = finished ? 178 : 240, th = finished ? 244 : 314;
    for (let k=0; k<list.length; k+=20) {
      const page = list.slice(k,k+20);
      const canvas = createCanvas(5*tw,Math.ceil(page.length/5)*th), g = canvas.getContext("2d");
      g.fillStyle = "#F3EFE7"; g.fillRect(0,0,canvas.width,canvas.height);
      g.imageSmoothingQuality = "high";
      page.forEach((i,j) => tray(g,i,j%5*tw,Math.floor(j/5)*th,tw,th,finished));
      const name = (finished ? "prints" : "changes") + "-" + (1+k/20) + ".jpg";
      fs.writeFileSync(path.join(out,name),canvas.toBuffer("image/jpeg",90));
    }
  }
  process.exit(0);
}
const from = Number(process.argv[2] || 73), to = Number(process.argv[3] || (process.argv[2] ? from : 88));
const album = createCanvas(8*174,8*232), art = album.getContext("2d");
let count = 0;
const tw = compact ? 146 : 288, th = compact ? 187 : 370;
for (let ch = from; ch <= to; ch++) {
  const canvas = createCanvas(tw*5,th*5), g = canvas.getContext("2d");
  g.fillStyle = "#F3EFE7"; g.fillRect(0,0,canvas.width,canvas.height);
  g.imageSmoothingQuality = "high";
  for (let j=0; j<25; j++) {
    const i = (ch-1)*25+j, level = window.LEVELS[i];
    tray(g,i,j%5*tw,Math.floor(j/5)*th,tw,th,false);
    if (level.picture) {
      const crop = draw(i, solutions[i]);
      const u = count%8*174, v = Math.floor(count/8)*232;
      art.fillStyle = "#F3EFE7"; art.fillRect(u,v,174,232);
      art.fillStyle = "#433949"; art.font = "bold 14px sans-serif";
      art.fillText(String(i+1),u+6,v+15);
      art.drawImage(phone,...crop,u+4,v+18,166,214);
      count++;
    }
  }
  fs.writeFileSync(path.join(out,`chapter-${ch}.png`),canvas.toBuffer("image/png"));
}
if (from === 73 && to === 88) fs.writeFileSync(path.join(out,"pictures.png"), album.toBuffer("image/png"));
