// node tools/check-catanim.js
// node tools/check-catanim.js --review [baseline git ref]
// Headless render test only. Supply @napi-rs/canvas on NODE_PATH for pixel
// comparisons and the review sheet. The PWA has no dependency on it.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const review = process.argv[2] === "--review";
const createCanvas = review ? require("@napi-rs/canvas").createCanvas : poseCanvas;
process.chdir(require("node:path").resolve(__dirname, ".."));

// The geometry guard runs with stock Node. Keep only the affine transform
// through the real canvas calls, so a rotated, squashed leg is measured in
// screen space. The review pass uses an actual raster canvas.
function poseCanvas() {
  let mat = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const ctx = {
    save() { stack.push(mat); },
    restore() { mat = stack.pop(); },
    transform(x, y, z, w, u, v) {
      const [a, b, c, d, e, f] = mat;
      mat = [a*x+c*y, b*x+d*y, a*z+c*w, b*z+d*w, e+a*u+c*v, f+b*u+d*v];
    },
    translate(x, y) { this.transform(1, 0, 0, 1, x, y); },
    scale(x, y) { this.transform(x, 0, 0, y, 0, 0); },
    rotate(t) { this.transform(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0); },
    getTransform() {
      const [a, b, c, d, e, f] = mat;
      return { a, b, c, d, e, f };
    },
    ellipse() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    closePath() {}, fill() {}, stroke() {},
  };
  return { getContext: () => ctx };
}

function game(ref, canvas = createCanvas(400, 400)) {
  const read = file => ref ? execFileSync("git", ["show", ref + ":" + file], { encoding: "utf8" }) : fs.readFileSync(file, "utf8");
  const source = [...read("index.html").matchAll(/src="(js\/[^"]+\.js)"/g)]
    .map(m => m[1]).filter(file => file !== "js/main.js").map(read).join("\n");
  const document = {
    addEventListener() {}, body: { appendChild() {} },
    getElementById: () => canvas, createElement: tag => tag === "canvas" ? createCanvas(1, 1) : { style: {} },
  };
  return Function("document", "window", "localStorage", "assert", source + "\nreturn (" + harness + ")()")(
    document, {}, { getItem: () => null }, assert);
}

function harness() {
  S = freshSave(); S.calm = false;
  W = H = 200;
  function reset(key, hat, neck) {
    time = 0;
    Object.assign(S, { hero: key, hat, neck });
    S.room.put = {};
    pet = newPet();
    pet.blinkAt = pet.earAt = pet.swishAt = Infinity;
  }
  function visit(sp, id) {
    S.room.put[sp] = id;
    petArrive(pet, petSeat(sp));
    pet.rest = 0;
  }
  function room(t) {
    const p = pet;
    const dt = t - time;
    time = p.clock = t;
    if (p.move) petStep(p, dt);
    if (p.feather && !p.move && p.proud < 0) p.paw = catPulse(t, .78);
    if (p.tapT === 0) p.smile = clamp01(t / PET_BLEND);
    if (p.pose === "nap") p.wake = 1 - petEase(t / PET_BLEND);
    const m = petMotion(p);
    if (m.visitor) drawVisitor(m.visitor);
    if (p.at && p.at.sp === "sun") drawSunbeam();
    if (p.at && ["shelf", "sill"].includes(p.at.sp)) {
      const a = SPOT_AT[p.at.sp];
      rr(a.x - 59, a.y, 118, 9, 3); fs("#edc28e", "#b58858", 1.5);
    }
    if (p.at && !petFront(p.at.sp)) drawThing(p.at.sp, p.at.id, m);
    drawPetBody(p, m);
    if (p.pose === "nap") drawPetRim(p.at, m);
    if (p.at) {
      drawPetPlay(p, m);
      if (petFront(p.at.sp)) drawPetFront(p.at.sp, p, m);
    }
    if (p.feather) drawFeather(p.feather);
  }
  function frame(draw, x, y, zoom) {
    ctx.clearRect(0, 0, 400, 400);
    ctx.save();
    ctx.translate(200, 200); ctx.scale(zoom, zoom); ctx.translate(-x, -y);
    draw();
    ctx.restore();
    return cv;
  }
  function poses(row, before) {
    const scratch = [0.12, 0.36, 0.55, 0.73, 0.86, 0.99, 1.12, 1.25, 1.38, 2.25];
    for (const key of ["k", "o"]) for (const sweater of [false, true]) {
      reset(key, sweater ? "santa" : "", sweater ? "sweater" : "");
      visit("post", key === "k" ? "o_rope" : "o_cactus");
      row((before ? "Before" : "After") + "  /  " + CATS[key].name + (sweater ? " in Santa hat and sweater" : "") + "  /  scratch", scratch,
        t => frame(() => room(t), 134, 277, 2.35));
    }
    if (before) return;
    reset("g", "wizard", "bowtie");
    visit("post", "o_fish");
    row("After  /  Meowsy in wizard hat and bow tie  /  fish post", scratch,
      t => frame(() => room(t), 134, 277, 2.35));
    const seq = (end, start = 0) => Array.from({ length: 10 }, (_, i) => lerp(start, end, i / 9));
    const actions = [
      ["Bat and chase", "toy", "y_yarn"], ["Bat and chase", "toy", "y_mouse"], ["Bat", "toy", "y_track"],
      ["Garden chase", "gtoy", "gy_ball"], ["Garden bat", "gtoy", "gy_tunnel"], ["Garden bat", "gtoy", "gy_butterfly"],
      ["Nudge and perch", "shelf", "s_books"], ["Nudge", "shelf", "s_jar"],
      ["Nudge", "shelf", "s_vine"], ["Nudge", "shelf", "s_trophy"],
      ["Nudge and watch", "sill", "l_fishbowl"], ["Nudge", "sill", "l_cactus"], ["Nudge", "sill", "l_flower"],
      ["Bird chatter", "sill", "", seq(2.3, 1.35)],
      ["Roll", "sun", "", seq(5.6)], ["Kitchen roll", "krug", "kru_fish", seq(5.6)],
      ["Kitchen sip and lick", "kbowl", "kb_fountain", [0, .27, .52, .8, 1, 1.3, 4.75, 4.9, 5, 5.3]],
      ["Sink into bed", "bed", "b_basket", seq(.8)], ["Garden nap", "ghammock", "gm_stripe", seq(.8)],
    ];
    for (const [label, spot, id, times] of actions) {
      reset("k", "", ""); visit(spot, id);
      const shelf = spot === "shelf";
      const x = pet.x + pet.face * (id ? 10 : 0), y = pet.fy - (shelf ? 0.22 : 0.39) * pet.k * PET_S;
      row(label + (id ? "  /  " + WORDS.en["ri_" + id] : ""), times || seq(1.6),
        t => frame(() => room(t), x, y, (shelf ? 215 : 245) / (pet.k * PET_S)));
    }
    for (const [label, setup, end] of [
      ["Feather tap", p => { p.feather = { x: 221, y: 258, weight: 1, tx: 221 }; }, .78],
      ["Feather pounce and shimmy", p => { p.feather = { x: 255, y: 382, weight: 1, tx: 255 };
        petGo(p, { x: 235, feet: 394, k: .71, face: 1, catchToy: true }); }, 1.42],
      ["Walk", p => petGo(p, { x: 260, feet: 400, k: .71, face: 1 }), 1.3],
      ["Jump to sill", p => { Object.assign(p, petFoot("sill"), { fy: 336 }); petGo(p, petSeat("sill")); }, 1.7],
      ["Stretch", p => { p.stretch = 0; }, 1.4],
      ["Yawn", p => { p.yawnAt = 0; }, 2.1],
      ["Loaf", p => { p.loafAt = 0; }, .65],
      ["Pet and knead", p => { p.tapT = 0; p.hop = 1; }, 1.58],
    ]) {
      reset("k", "", "");
      Object.assign(pet, { k: .7, x: 145, fy: 395, face: 1 });
      setup(pet);
      row(label, seq(end), t => frame(() => room(t), 190, label.startsWith("Jump") ? 213 : 318, label.startsWith("Jump") ? 1.21 : 1.25));
    }
    for (const tap of [false, true]) {
      reset("k", "party", "scarf");
      Object.assign(homeCat, { neck: {}, knead: false, pawAt: 0, squishT: tap ? 0 : -9 });
      row(tap ? "Home  /  tap and purr" : "Home  /  paw lift", seq(tap ? 1.45 : 2.2), t => {
        homeCat.purr = tap ? clamp01(t / .18) : 0;
        return frame(() => drawHomeCat(0, 0, 140, t), 0, -14, 2.25);
      });
    }

    reset("k", "", "");
    const floor = { color: "k", seed: 1.1, peek: 1 };
    cell = 60;
    row("Board  /  level intro", seq(.30, .01), t => frame(() => {
      time = 3 + t; drawFloorCat(0, 0, floor, easeOutBack(t / .30), 0);
    }, 30, 30, 4.9));
    for (const full of [false, true]) {
      const f = { fr: 0, fc: 0, t: 0 };
      const bed = { id: 0, x: 1, y: 0, nx: 0, ny: 0, color: "k", cells: [[0, 0], [0, 1]],
        need: full ? 0 : 1, total: 2, fills: [f, { t: 9 }] };
      const ts = full ? [.25, .32, .39, .47, .52, .58, .63, .69, .76, .88] : [0, .03, .075, .115, .16, .205, .25, .31, .4, .52];
      row(full ? "Full bed  /  wake, cheer and leave" : "Tuck  /  spring, peek, close eyes and settle", ts,
        t => frame(() => {
          time = 3 + t; f.t = t * 4; bed.leaveT = t; bed.squash = clamp01(1 - t * 5);
          flying = [];
          drawBed(bed, false);
          for (const fl of flying) drawTuck(fl);
        }, full ? 120 : 90, 21, full ? 3.2 : 2.16));
    }
    row("Board  /  wake at time up and curl back up on Snooze", seq(.54), t => frame(() => {
      time = 3 + t; drawFloorCat(0, 0, floor, 1, catEase(t, .28) * (1 - catEase(t - .28, .26)));
    }, 30, 30, 4.9));
    for (const win of [true, false]) {
      row(win ? "Win  /  wake and star hop" : "Time up  /  sleepy head tilt", seq(.66), t => frame(() => {
        time = 3 + t;
        const beat = win ? catPulse(t - STAR_AT[0] - .04, .28) : 0;
        drawResultCat(0, 0, "k", 0, win, t, beat * 7, beat * .075);
      }, 0, -5, 4.9));
    }
  }
  function pixels(hash) {
    const result = {};
    let hits = 0;
    const nap = drawNapHead;
    drawNapHead = (...args) => { hits++; nap(...args); };
    function capture(id, draw) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save(); ctx.scale(2, 2); draw(); ctx.restore();
      result[id] = hash(ctx.getImageData(0, 0, cv.width, cv.height).data);
    }
    for (const key of HEROES) for (const [hat, neck] of [["", ""], ["party", "scarf"], ["santa", "sweater"]]) {
      reset(key, hat, neck);
      const id = [key, hat, neck].join("/");
      for (const wake of [0, 1]) {
        time = 3;
        capture(id + "/portrait/" + wake, () => drawCat(100, 100, 145, key, { wake, still: true, hat, neck }));
      }
      time = pet.clock = .65;
      Object.assign(pet, { x: 100, fy: 158, k: .60, face: 1 });
      capture(id + "/room", () => drawPetBody(pet, petMotion(pet)));
      homeCat.neck = {};
      capture(id + "/home", () => drawHomeCat(100, 100, 145, time));
      cell = 53;
      for (const tick of [.12, 3, 7.5]) {
        time = tick;
        capture(id + "/floor/" + tick, () => drawFloorCat(1, 1, { color: "k", seed: 0, peek: 1 }, 1, 0));
        capture(id + "/bed/" + tick, () => drawBedCat(80, 80, cell, key, 0, { t: 9 }, false, 0));
      }
    }
    drawNapHead = nap;
    assert(hits > 0);
    return { result, hits };
  }
  function guard() {
    // Measure the actual taper at the wrist, ignoring the outline. Include
    // squash, rotation, perspective and the size of the unfolding leg.
    const leg = catForeleg, lineTo = ctx.lineTo;
    let count = 0, worst = 0, gesture, inside = false, maxLength = 0;
    const wrists = [];
    catForeleg = function (...args) {
      inside = true;
      leg(...args);
      inside = false;
    };
    ctx.lineTo = function (x, y) {
      if (inside) {
        const { a, b, c, d, e, f } = ctx.getTransform();
        wrists.push({ x: e + x * a, y: f + x * b });
        const length = x * Math.hypot(a, b);
        const width = 2 * y * Math.abs(a * d - b * c) / Math.hypot(a, b);
        const ratio = length / width;
        assert(x > 0 && x <= 25 && ratio > 0 && ratio < 2.25, gesture + " foreleg " + x + " units, aspect " + ratio);
        count++; worst = Math.max(worst, ratio); maxLength = Math.max(maxLength, x);
      }
      lineTo.call(ctx, x, y);
    };
    // Skip unrelated layers for the dense frame sweep.
    const draw = drawCat;
    drawCat = (x, y, s, key, o) => {
      const fit = catFit(CAT_SHAPES[key], o.hat, o.wake);
      ctx.save(); ctx.scale(s * (o.sx || 1) / 100, s * (o.sy || 1) / 100);
      ctx.translate(0, 37 * (1 - fit)); ctx.scale(fit, fit);
      catPaws(CATS[key], {}, o.wake, 2.7, true, o);
      ctx.restore();
    };
    function sample(name, duration, update = () => {}) {
      gesture = name;
      const start = count;
      for (let i = 0; i <= duration * 60; i++) {
        time = pet.clock = i / 60;
        wrists.length = 0;
        update(time);
        if (pet.move) petStep(pet, 1 / 60);
        if (name.startsWith("home")) drawHomeCat(0, 0, 145, time);
        else {
          const m = petMotion(pet);
          drawPetBody(pet, m);
          if (m.scratch === 1) {
            assert.equal(wrists.length, 2);
            const [left, right] = wrists;
            for (const pt of wrists) {
              assert(Math.abs(pt.x - SPOT_AT.post.x) < 14 && pt.y < SPOT_AT.post.y - 21, name + " off post");
            }
            assert(right.x - left.x > 11 && (left.y - right.y) * m.rake >= -0.01, name + " rakes");
          }
        }
      }
      assert(count > start, "Missing reach in " + name);
    }
    const hats = new Set(["", "santa", ...HATS.map(q => q.id)]);
    const necks = new Set(["", "sweater", ...NECKS.map(q => q.id)]);
    for (const key of HEROES) for (const hat of hats) for (const neck of necks) {
      for (const { spot, id } of ROOM_ITEMS) {
        if (!["post", "toy", "gtoy", "shelf", "sill"].includes(spot)) continue;
        reset(key, hat, neck); visit(spot, id);
        sample(id, spot === "post" ? 2.6 : 1.8);
      }
      for (const side of [-1, 1]) {
        reset(key, hat, neck);
        pet.pawSide = side;
        pet.feather = { weight: 1, x: side > 0 ? 360 : 0, y: 0 };
        sample("tapPaw", 1, t => { pet.paw = catPulse(t, 1); pet.feather.y = t * 440; });
      }
      reset(key, hat, neck); pet.stretch = 0; sample("stretch", 1.4);
      reset(key, hat, neck); pet.smile = 1; sample("knead", 1);
      reset(key, hat, neck); petGo(pet, { x: 260, feet: 350, k: 0.6, face: 1, catchToy: true });
      sample("pounce", 1.4);
      reset(key, hat, neck); petGo(pet, petSeat("sill")); sample("walk and jump", 4);
      reset(key, hat, neck); visit("shelf", "s_jar"); petGo(pet, petHome()); sample("jump down", 2.2);
      for (const knead of [false, true]) {
        reset(key, hat, neck); Object.assign(homeCat, { pawAt: 0, knead });
        sample("home paw", 2.2);
      }
    }
    S.calm = true;
    reset("k", "santa", "sweater"); visit("post", "o_fish");
    for (const t of [0.5, 0.9, 1.5, 2.4]) {
      time = pet.clock = t;
      const m = petMotion(pet);
      assert.equal(m.scratch, 1);
      assert(!m.rake && !m.breath && !m.sway && !m.wag);
    }
    assert(!homeBusy() && !roomBusy());
    S.calm = false;
    assert(homeBusy() && roomBusy());
    ctx.lineTo = lineTo; catForeleg = leg; drawCat = draw;
    console.log(HEROES.length * hats.size * necks.size + " coat/outfit combinations, " + count + " forelegs, longest " + maxLength.toFixed(2) + " units, max length/width " + worst.toFixed(3));
  }
  return { poses, guard, pixels };
}

game(null, poseCanvas()).guard();
if (!review) process.exit(0);
const rows = [];
let baseline;
for (const before of [true, false]) {
  const g = game(before ? process.argv[3] || "HEAD" : null);
  const pixels = g.pixels(data => require("node:crypto").createHash("sha256").update(data).digest("hex"));
  if (before) baseline = pixels;
  else {
    assert.deepEqual(pixels, baseline);
    console.log(Object.keys(pixels.result).length + " identical renders, " + pixels.hits + " cached head draws");
  }
  g.poses((label, times, render) => {
    const strip = createCanvas(2000, 242), c = strip.getContext("2d");
    c.fillStyle = "#f1edf9"; c.fillRect(0, 0, strip.width, strip.height);
    c.fillStyle = "#353155"; c.font = "bold 22px Helvetica"; c.fillText(label, 15, 29);
    times.forEach((t, i) => {
      c.fillStyle = i % 2 ? "#fff7ed" : "#fffdf8"; c.fillRect(i * 200, 42, 200, 200);
      c.drawImage(render(t), i * 200, 42, 200, 200);
    });
    rows.push(strip);
  }, before);
}
const sheet = createCanvas(2000, rows.length * 242);
rows.forEach((strip, i) => sheet.getContext("2d").drawImage(strip, 0, i * 242));
fs.writeFileSync("review-catanim.png", sheet.toBuffer("image/png"));
