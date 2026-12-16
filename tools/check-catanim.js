// node tools/check-catanim.js
// node tools/check-catanim.js --review [baseline git ref]
// node tools/check-catanim.js --review2 [baseline git ref]
// node tools/check-catanim.js --rig [baseline git ref]
// node tools/check-catanim.js --catwalk [baseline git ref]
// Headless render test only. Supply @napi-rs/canvas on NODE_PATH for pixel
// comparisons and the review sheet. The PWA has no dependency on it.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const phaseTwo = process.argv[2] === "--review2";
const catwalk = process.argv[2] === "--catwalk";
const rig = process.argv[2] === "--rig";
const review = rig || catwalk || phaseTwo || process.argv[2] === "--review";
let createCanvas = poseCanvas;
try { createCanvas = require("@napi-rs/canvas").createCanvas; }
catch (e) { if (review || e.code !== "MODULE_NOT_FOUND") throw e; }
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
    closePath() {}, fill() {}, stroke() {}, clip() {}, arcTo() {}, arc() {}, rect() {}, fillRect() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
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
  // main.js is omitted here. No menus pause the stage during pose checks.
  const clock = "\nconst stageTime = () => time, purchase = null;\n";
  const math = Object.create(Math);
  let seed = 12345;
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Function("document", "window", "localStorage", "assert", "Math", source + clock + "return (" + harness + ")()")(
    document, {}, { getItem: () => null }, assert, math);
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
    if (p.feather && !p.move && p.proud < 0) p.paw = catPulse(t, .50);
    if (p.tapT === 0) p.smile = clamp01(t / PET_BLEND);
    if (p.pose === "nap") p.wake = 1 - petEase(t / .80);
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
      if (petFront(p.at.sp)) drawPetFront(p.at.sp, p, m);
      drawPetPlay(p, m);
    }
    if (p.feather) drawFeather(p.feather);
  }
  function frame(draw, x, y, zoom) {
    particlesDrawn = 0;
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
      ["Feather tap", p => { p.feather = { x: 221, y: 258, weight: 1, tx: 221, ty: 258 }; }, .5],
      ["Feather pounce and shimmy", p => { p.feather = { x: 255, y: 382, weight: 1, tx: 255, ty: 382 };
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
      row(tap ? "Home  /  tap and purr" : "Home  /  paw lift", seq(tap ? 1.45 : .45), t => {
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
        drawResultCat(0, 0, "k", 0, win, t, win ? 1 : 0);
      }, 0, -5, 4.9));
    }
  }
  function phaseTwo(row) {
    const scratch = [0.10, 0.42, 0.64, 0.76, 0.88, 1.12, 2.5, 3.24, 3.96, 5.3];
    for (const id of ["o_rope", "o_cactus"]) {
      for (const [key, hat, neck] of [["k", "", ""], ["k", "santa", "sweater"], ["o", "", ""]]) {
        reset(key, hat, neck); visit("post", id);
        row("Scratch   /   " + CATS[key].name + (hat ? " in sweater + Santa hat" : "") + "   /   " + WORDS.en["ri_" + id],
          scratch, t => frame(() => room(t), 128, 277, 2.58));
      }
    }
    reset("k", "", ""); visit("toy", "y_yarn");
    row("Bat the yarn", [0, .15, .31, .48, .60, .70, .80, 1, 1.26, 1.78],
      t => frame(() => room(t), 158, 383, 2.6));
    reset("k", "", "");
    Object.assign(pet, { k: .7, x: 141, fy: 395, face: 1 });
    pet.feather = { x: 255, y: 382, weight: 1, tx: 255, ty: 382 };
    petGo(pet, { x: 255, feet: 382, k: .7, face: 1, catchToy: true });
    row("Feather pounce", [0, .26, .54, .66, .80, .94, 1.02, 1.10, 1.19, 1.34],
      t => frame(() => room(t), 176, 313, 1.31));
    for (const [label, sp, id] of [["Eat", "bowl", "d_basic"], ["Drink", "kbowl", "kb_fountain"]]) {
      reset("k", "", ""); visit(sp, id);
      row(label, [0, .18, .38, .56, .70, .81, .94, 1.22, 1.45, 4.93],
        t => frame(() => room(t), pet.x + 4, 385, 2.68));
    }
    reset("k", "", "");
    Object.assign(homeCat, { neck: {}, knead: false, pawAt: 9, squishT: 0 });
    row("Home hop", [0, .05, .10, .19, .31, .43, .52, .59, .66, .78],
      t => frame(() => drawHomeCat(0, 0, 140, t), 0, -14, 2.25));
    const small = () => {
      reset("k", "", "");
      Object.assign(pet, { x: 172, k: .72, fy: 395, tapT: 0, hop: 1 });
    };
    small();
    row("Room small hop", [0, .065, .13, .20, .29, .39, .45, .52, .59, .71],
      t => frame(() => room(t), 161, 322, 1.83));
    S.calm = true; small();
    Object.assign(pet, { blinkAt: .45, lookAt: .06, target: "toy" });
    row("Calm room   /   fixed feet, blink and head turn", [0, .18, .39, .55, .68, .81, 1.1, 1.7, 2.2, 2.6],
      t => frame(() => room(t), 161, 322, 1.83));
    S.calm = false;
    reset("k", "", "");
    Object.assign(homeCat, { neck: {}, squishT: 0, pawAt: 9 });
    row("Tail follow-through   /   home landing at 0.52s", [.31, .37, .43, .49, .52, .58, .64, .70, .76, .82],
      t => frame(() => drawHomeCat(0, 0, 140, t), 0, -14, 2.25));
    reset("o", "", ""); visit("post", "o_fish");
    row("Tail lag   /   Pinto on fish post", [.24, .36, .48, .60, .72, .84, .96, 1.08, 1.20, 1.32],
      t => frame(() => room(t), 134, 277, 2.65));
  }
  function pixels(hash) {
    const result = {};
    let hits = 0;
    const nap = drawNapHead;
    drawNapHead = (...args) => { hits++; nap(...args); };
    function capture(id, draw) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save(); ctx.scale(2, 2); draw(); ctx.restore();
      result[id] = hash(ctx.getImageData(0, 0, cv.width, cv.height).data, id);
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
    // Track the centres of the painted mittens independently of the
    // foreleg length check. Include the final rotation and paw scale.
    const mittens = [], paw = catPaw;
    catPaw = (C, paint, x, y) => {
      const { a, b, c, d, e, f } = ctx.getTransform();
      mittens.push({ x: e + x * a + y * c, y: f + x * b + y * d });
    };
    const metrics = {};
    function check(kind, error, limit) {
      assert(error <= limit, gesture + " " + kind + " error " + error + " at " + time);
      const stat = metrics[kind] ||= { count: 0, max: 0 };
      stat.count++; stat.max = Math.max(stat.max, error);
    }
    const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    function contact(m) {
      if (m.scratch === 1) {
        assert.equal(mittens.length, 2);
        const half = gesture === "o_cactus" ? 12 : 8;
        // Undo the post's rotation independently of the rig.
        const [left, right] = mittens.map(pt => {
          const dx = pt.x - SPOT_AT.post.x, dy = pt.y - SPOT_AT.post.y;
          const c = Math.cos(m.postAngle), s = Math.sin(m.postAngle);
          const x = dx * c + dy * s, y = dy * c - dx * s;
          check("post offset " + half, Math.abs(x), half);
          assert(y <= -61.99 && y >= -88.01, gesture + " off post");
          return { x, y };
        });
        check("shaft spacing", Math.abs(right.x - left.x - 11), 1.01);
        check("held paw", Math.abs(Math.min(left.y, right.y) + 88), 0.01);
        const beat = m.bout - 0.78;
        if (beat <= 0 || beat >= 1.28) check("high reach", Math.abs(Math.max(left.y, right.y) + 88), 0.01);
        else {
          const stroke = Math.floor(beat / 0.32);
          const down = stroke % 2 ? right : left;
          if (Math.abs(beat % 0.32 - 0.20) < 1 / 120) {
            assert(down.y + 88 >= 24, "short stroke " + stroke);
            check("pull depth", Math.abs(down.y + 62), 0.5);
          }
        }
      }
      if (m.bat === 1 || m.nudge === 1) {
        const obj = m.bat ? m.toy : m.shelf;
        const contactPaw = mittens[pet.face < 0 ? 1 : 0];
        check(m.bat ? "toy" : "nudge", distance(contactPaw, obj.point), 0.25);
        if (gesture === "y_track") {
          // Check the moving gold ball against the actual drawing transform.
          const ellipse = ctx.ellipse;
          let ball;
          ctx.ellipse = (x, y, rx) => {
            if (rx !== 4.5) return;
            const { a, b, c, d, e, f } = ctx.getTransform();
            ball = { x: e + x * a + y * c, y: f + x * b + y * d };
          };
          drawPetFront("toy", pet, m); ctx.ellipse = ellipse;
          check("track ball centre", distance(contactPaw, ball), 4.5);
        }
      }
    }
    catForeleg = function (...args) {
      inside = true;
      leg(...args);
      inside = false;
    };
    ctx.lineTo = function (x, y) {
      if (inside) {
        const { a, b, c, d } = ctx.getTransform();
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
        mittens.length = 0;
        update(time);
        if (pet.move) petStep(pet, i ? 1 / 60 : 0);
        if (name.startsWith("home")) drawHomeCat(0, 0, 145, time);
        else {
          const m = petMotion(pet);
          drawPetBody(pet, m);
          if (pet.at?.sp === "post" && time % 2.6 >= .60 && time % 2.6 <= 2.20 && time < 5.2)
            assert.equal(m.scratch, 1, "missing rake " + time);
          contact(m);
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
        sample(id, spot === "post" ? 5.8 : 1.8);
        if (spot === "post") assert.equal(petMotion(pet).scratch, 0);
        if (spot === "toy" || spot === "gtoy") {
          for (const start of [0.6, 1.4, 3.7]) {
            pet.since = start;
            for (const delta of [0, 0.05]) {
              time = pet.clock = start + 0.70 + delta;
              const m = petMotion(pet);
              mittens.length = 0; drawPetBody(pet, m);
              assert.equal(m.bat, 1);
              contact(m);
            }
          }
        }
      }
      for (const side of [-1, 1]) {
        reset(key, hat, neck);
        pet.pawSide = side;
        pet.feather = { weight: 1, x: side > 0 ? 360 : 0, y: 0 };
        sample("tapPaw", 1, t => { pet.paw = catPulse(t, 1); pet.feather.y = t * 440; });
      }
      reset(key, hat, neck); pet.stretch = 0; sample("stretch", 1.4);
      reset(key, hat, neck); pet.smile = 1; sample("knead", 1);
      reset(key, hat, neck);
      pet.feather = { x: 260, y: 350, weight: 1, caught: false };
      petGo(pet, { x: 260, feet: 350, k: 0.6, face: 1, catchToy: true });
      sample("pounce", 1.4);
      for (const face of [-1, 1]) {
        reset(key, hat, neck); pet.face = face;
        const x = 180 + face * 95, y = 382;
        const f = pet.feather = { x, y, weight: 1, caught: false };
        petGo(pet, { x, feet: y, k: 0.71, face, catchToy: true });
        const trip = pet.move;
        for (const t of [0.58, 1.019, 1.02]) {
          const dt = t - time; time = pet.clock = t; petStep(pet, dt);
          assert.equal(f.caught, t === 1.02);
        }
        assert(trip.hit);
        mittens.length = 0; drawPetBody(pet, petMotion(pet));
        assert.equal(mittens.length, 2);
        assert((mittens[0].x - x) * (mittens[1].x - x) < 0);
        for (const pt of mittens) check("feather", distance(pt, f), 5.01);
      }
      reset(key, hat, neck); petGo(pet, petSeat("sill")); sample("walk and jump", 4);
      reset(key, hat, neck); visit("shelf", "s_jar"); petGo(pet, petHome()); sample("jump down", 2.2);
      for (const knead of [false, true]) {
        reset(key, hat, neck); Object.assign(homeCat, { pawAt: 0, knead });
        sample("home paw", 2.2);
      }
    }
    ctx.lineTo = lineTo; catForeleg = leg; catPaw = paw; drawCat = draw;
    // Measure the actual lip in the full face transform. Independent
    // landmarks come from the kibble, rim or water ellipse in each drawing.
    const surfaces = { d_basic: [0,-21], d_double: [-14,-18], d_gold: [2,-26],
      kb_fish: [0,-16], kb_twin: [-14,-18], kb_stand: [-14,-26], kb_fountain: [-13,-14] };
    const face = catFace;
    let lip;
    catFace = (ctx, C) => {
      const { c, d, e, f } = ctx.getTransform(), y = C.mark === "bean" ? 15 : 12.5;
      lip = { x: e + c * y, y: f + d * y };
    };
    for (const key of HEROES) for (const hat of hats) for (const neck of necks) {
      for (const [id, [dx, dy]] of Object.entries(surfaces)) {
        const sp = id.startsWith("kb") ? "kbowl" : "bowl", a = SPOT_AT[sp];
        reset(key, hat, neck); visit(sp, id); gesture = id;
        for (const t of [0.70, 2.39, 4.06]) {
          time = pet.clock = t; lip = null;
          drawPetBody(pet, petMotion(pet));
          check("muzzle", distance(lip, { x: a.x + dx, y: a.y + dy }), 0.25);
        }
      }
    }
    catFace = face;
    S.calm = true;
    reset("k", "santa", "sweater"); visit("post", "o_fish");
    for (const t of [0.5, 0.9, 1.5, 2.4]) {
      time = pet.clock = t;
      const m = petMotion(pet);
      assert.equal(m.scratch, 0);
      assert(!m.rake && m.breath && !m.sway && !m.tailWag(0.12));
    }
    assert(!homeBusy() && !roomBusy());
    S.calm = false;
    assert(homeBusy() && roomBusy());
    for (const [kind, stat] of Object.entries(metrics))
      console.log(kind + ": " + stat.count + " samples, max " + stat.max.toFixed(4) + " room units");
    console.log(HEROES.length * hats.size * necks.size + " coat/outfit combinations, " + count + " forelegs, longest " + maxLength.toFixed(2) + " units, max length/width " + worst.toFixed(3));
  }
  // Drive the update loop on three grids, comparing the common timestamps.
  // Include a walk into a visit, a held feather and a mid-flight Calm switch.
  function timing() {
    function run(hz, action) {
      reset("k", "santa", "sweater");
      Object.assign(pet, { x: 154, fy: 395, k: .7, face: 1 });
      if (action === "post") {
        S.room.put.post = "o_rope";
        petGo(pet, petSeat("post"));
      } else if (action === "hop") {
        pet.tapT = 0; pet.hop = 1;
      } else {
        pet.feather = { x: 246, y: 382, tx: 246, ty: 382, press: null, still: 0, weight: 1, caught: false };
      }
      const samples = [];
      for (let i = 1; i <= hz * (action === "post" ? 7 : 2); i++) {
        time = i / hz;
        roomUpdate(1 / hz);
        if (i % (hz / 30)) continue;
        const m = petMotion(pet);
        if (pet.feather) {
          assert.equal(pet.feather.caught, time >= 1.36);
          if (time === 1) pet.feather.tx += 5; // already locked
          if (time > 1 && time < 1.36) assert.equal(pet.feather.x, 246);
        }
        samples.push([m.x, m.y, m.s, m.sx, m.sy, m.scratch, m.postAngle, m.rake, m.reach,
          m.landing, m.tailWag(0.12), m.head, m.look]);
      }
      return samples;
    }
    for (const action of ["post", "feather", "hop"]) {
      const reference = run(30, action);
      for (const hz of [60, 120]) {
        run(hz, action).forEach((sample, i) => sample.forEach((v, j) => {
          const base = reference[i][j];
          assert(Math.abs(v - base) < 1e-7, action + " " + hz + "Hz sample " + i + "/" + j + ": " + v + " vs " + base);
        }));
      }
    }
    reset("o", "", "");
    petGo(pet, { x: 275, feet: 387, face: 1, k: .7, catchToy: true });
    petStep(pet, .8);
    assert(pet.move.flight > .9);
    S.calm = true;
    roomFit = .48;
    time = .81; roomUpdate(.01);
    assert.equal(roomFit, 0);
    assert(!pet.move && !petMotion(pet).reach);
    const pos = [pet.x, pet.fy, pet.k];
    pet.feather = { x: 206, y: 207, tx: 206, ty: 207, press: null, still: 0, weight: 1 };
    for (let i = 0; i < 90; i++) {
      time += 1 / 30; roomUpdate(1 / 30);
      assert(!pet.move && !pet.paw);
      assert.deepEqual([pet.x, pet.fy, pet.k], pos);
    }
    pet.feather = null;
    for (const [sp, id] of [["post", "o_cactus"], ["toy", "y_yarn"], ["bowl", "d_basic"], ["shelf", "s_jar"]]) {
      S.room.put[sp] = id;
      petGo(pet, petSeat(sp));
      assert(!pet.move && pet.fadeFrom);
      const ground = [pet.x, pet.fy, pet.k];
      for (let i = 0; i < 90; i++) {
        time += 1 / 30; roomUpdate(1 / 30);
        const m = petMotion(pet);
        assert(!m.gait && !m.dip && !m.scratch && !m.nudge && !m.bat && !m.tapPaw);
        assert.deepEqual([pet.x, pet.fy, pet.k], ground);
      }
      assert(!pet.fadeFrom);
    }
    beds = [{ c: 2, r: 3, x: 0, y: .5, nx: .09, ny: .05 }];
    balls = [{ c: 3, r: 3, x: .5, y: 1, rot: 0 }];
    playExtras(.01, .12);
    assert.deepEqual([beds[0].x, beds[0].y, beds[0].nx, beds[0].ny, balls[0].x, balls[0].y], [2,3,0,0,3,3]);
    S.calm = false;
    console.log("30/60/120 Hz poses, Calm transition, feather tracking and board snap pass");
  }
  function route(name, dressed = false) {
    reset("k", dressed ? "santa" : "", dressed ? "sweater" : "");
    pet.rest = 0;
    let to;
    if (name === "review") {
      Object.assign(pet, { x: 145, fy: 395, k: .70, face: 1 });
      to = { x: 260, feet: 400, k: .71, face: 1 };
    } else if (name === "right" || name === "left" || name === "turn") {
      const left = name === "left";
      Object.assign(pet, { x: left ? 290 : 70, fy: 395, k: 150 / PET_S, face: name === "right" ? 1 : -1 });
      to = { x: left ? 70 : 290, feet: 395, k: pet.k, face: 1 };
    } else if (name === "depth") {
      Object.assign(pet, { x: 180, fy: 294, k: .46, face: 1 });
      to = { x: 180, feet: 424, k: .86, face: 1 };
    } else if (name === "jump") {
      const mark = petFoot("sill");
      Object.assign(pet, mark, { fy: mark.feet });
      to = petSeat("sill");
    } else {
      const id = { toy: "y_yarn", post: "o_rope", cush: "c_bean", sill: "" }[name];
      S.room.put[name] = id;
      const home = petHome();
      Object.assign(pet, home, { fy: home.feet });
      to = petSeat(name);
    }
    petGo(pet, to);
    return pet.move;
  }
  const routes = ["review", "toy", "sill", "post", "cush", "right", "left", "depth"];
  function cadence(before) {
    for (const name of routes) {
      const m = route(name);
      const start = -m.t, n = Math.ceil(m.travel * 120);
      let prev = 0, peak = 0;
      petStep(pet, start);
      for (let i = 1; i <= n; i++) {
        const { x, fy, k } = pet;
        petStep(pet, m.travel / n);
        const ds = (pet.k - k) * PET_S;
        const distance = Math.hypot(pet.x - x, pet.fy - fy, 0.78 * ds);
        const speed = distance * n / m.travel;
        if (!before) assert(2 * speed / (.40 * PET_S * pet.k) < 3, "perspective speed " + name);
        const steps = m.phase / Math.PI;
        peak = Math.max(peak, (steps - prev) * n / m.travel);
        prev = steps;
      }
      if (!before) assert(peak >= 2.399 && peak <= 2.601, name + " cruise " + peak);
      console.log(name, m.x, m.feet, m.k.toFixed(3), m.travel.toFixed(3) + "s",
        (prev / m.travel).toFixed(2) + " avg", peak.toFixed(2) + " peak");
    }
  }
  function walkGuard() {
    // Locate contacts from the lift waveform, independently of the
    // production phase table. Measure the complete stride on a fine grid.
    const trip = route("right");
    const grounded = [0, 0, 0, 0], contacts = [];
    let previous;
    for (let i = -1; i < 1000; i++) {
      petTracks(pet, trip, 1 + (i + 0.5) / 1000);
      const down = trip.paws.map(foot => foot.lift < 1e-10);
      if (previous) down.forEach((on, j) => {
        if (on) grounded[j]++;
        if (on && !previous[j]) contacts.push([j, i]);
      });
      previous = down;
    }
    assert.deepEqual(contacts, [[2, 0], [0, 250], [3, 500], [1, 750]]);
    for (const frames of grounded) assert(frames >= 600 && frames <= 660);
    const rates = new Set();
    for (let i = 0; i < 10; i++) {
      const m = pet.move;
      assert(m.rate * 2 >= 2.4 && m.rate * 2 <= 2.6);
      rates.add(m.rate);
      petStep(pet, m.dur - m.t);
      petGo(pet, { x: 360 - pet.x, feet: pet.fy, k: pet.k, face: -pet.face });
    }
    assert(rates.size > 2);
    const jump = route("jump");
    assert(jump.launch === .32 && jump.air >= .5 && jump.air <= .75);
    petStep(pet, jump.launch + jump.air);
    const landing = petMotion(pet);
    assert(landing.landing === 1 && landing.rearLanding < .5);
    petStep(pet, .095);
    assert.equal(petMotion(pet).rearLanding, 1);
    reset("k", "", "");
    for (const [age, pose] of [[.57, "lick"], [.96, "lick"], [1.7, "wipe"], [2.55, "blink"]]) {
      time = pet.clock = 1.8 + age;
      assert(petMotion(pet)[pose] > .99, "wash " + pose);
    }
    // Observe the *painted* paw in world coordinates, including coat fit,
    // body squash, perspective, both velocity ramps and interrupted trips.
    const leg = catWalkLeg, paw = catPaw, arm = catForeleg;
    let index, last, drift = 0, count = 0, maxAngle = 0;
    catWalkLeg = (...args) => {
      index = (args[4] ? 2 : 0) + (args[3] > 0 ? 1 : 0);
      leg(...args);
    };
    catForeleg = (...args) => {
      const angle = Math.abs(args[3] - Math.PI / 2) * 180 / Math.PI;
      assert(angle <= (pet.move.paws[index].lift ? 30 : 25));
      maxAngle = Math.max(angle, maxAngle);
      arm(...args);
    };
    catPaw = (C, paint, x, y) => {
      const foot = pet.move.paws[index];
      if (foot.lift || foot.unfold < 1) { last[index] = null; return; }
      const { a, b, c, d, e, f } = ctx.getTransform();
      const pos = [e + x*a + y*c, f + x*b + y*d];
      const scale = 170 / (pet.k * PET_S);
      for (const point of [last[index], [foot.wx, foot.wy]]) {
        if (!point) continue;
        const error = Math.hypot(point[0] - pos[0], point[1] - pos[1]) * scale;
        assert(error < 1, "planted drift " + error);
        drift = Math.max(drift, error); count++;
      }
      last[index] ||= pos;
    };
    for (const hz of [30, 60, 120]) for (const name of [...routes, "brake"]) for (const outfit of [false, true]) {
      const m = route(name === "brake" ? "left" : name, outfit);
      last = [];
      const start = -m.t;
      for (let i = 1; pet.move === m; i++) {
        time = pet.clock = i / hz;
        petStep(pet, 1 / hz);
        if (name === "brake" && time >= start + 1 && m.brake == null) petGo(pet, null);
        if (pet.move !== m || !m.gait) continue;
        if (m.t >= 0 && m.t <= m.travel && !(m.brake > .25)) assert.equal(m.gait, 1);
        drawPetBody(pet, petMotion(pet));
      }
    }
    catWalkLeg = leg; catPaw = paw; catForeleg = arm;
    assert(count > 10000);
    console.log("LH LF RH RF duty", grounded.map(n => n / 10), count, "contacts checked, max drift",
      drift.toFixed(5), "px, max angle", maxAngle.toFixed(2));
  }
  // Use unique ink for each interior. Compare pixels just after a mitten
  // is painted with pixels left after all later layers, including outfits.
  function visibility(before) {
    const colors = Array.from({ length: 9 }, (_, i) => "rgb(1, " + (i+1) + ", 253)");
    function scan(x, y, w, h) {
      const data = ctx.getImageData(x, y, w, h).data;
      const counts = new Array(colors.length).fill(0);
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 1 && data[i+2] === 253 && data[i+1] <= colors.length) counts[data[i+1]-1]++;
      return counts;
    }
    const paw = catPaw, arm = catForeleg, face = catFace, hat = drawHat, knit = catSweater;
    const fill = ctx.fill, stroke = ctx.stroke;
    let areas, arms;
    catPaw = (C, paint, x, y, lw, detail) => {
      const ink = colors[areas.length];
      paw(C, { ...paint, paw: ink, socks: ink }, x, y, lw, detail);
      const { a, b, c, d, e, f } = ctx.getTransform();
      const cx = Math.round(e + a*x + c*y), cy = Math.round(f + b*x + d*y);
      areas.push(scan(cx - 22, cy - 22, 44, 44)[areas.length]);
    };
    function mark(fn, id, args) {
      ctx.fill = function (...params) {
        ctx.save(); ctx.fillStyle = colors[id]; fill.apply(ctx, params); ctx.restore();
      };
      // Count outlines and the embroidered pattern in the garment.
      if (id === 8) ctx.stroke = function (...params) {
        ctx.save(); ctx.strokeStyle = colors[id]; stroke.apply(ctx, params); ctx.restore();
      };
      fn(...args);
      ctx.fill = fill; ctx.stroke = stroke;
    }
    function render(m, zoom, centerX, centerY) {
      areas = []; arms = 0;
      frame(() => {
        if (m.scratch) drawThing("post", pet.at.id, m);
        drawPetBody(pet, m);
      }, centerX, centerY, zoom);
      const pixels = scan(85, 84, 230, 232);
      const fractions = areas.map((total, i) => total ? pixels[i] / total : 0);
      return { pixels, fractions };
    }
    for (const size of [120, 150, 170]) for (const name of ["right", "left", "dressed", "toy", "sill", "post", "cush", "depth"]) {
      const m = route(name === "dressed" ? "right" : name, name === "dressed");
      const distribution = [0, 0, 0, 0, 0];
      const start = -m.t;
      for (let i = 1; i < (start + m.dur) * 60; i++) {
        time = pet.clock = i / 60;
        petStep(pet, 1 / 60);
        if (!m.gait) continue;
        const pose = petMotion(pet);
        const { fractions } = render(pose, size / pose.s, pet.x, pet.fy - pose.s * .4);
        const visible = fractions.filter(f => f >= .25).length;
        if (!before) assert(visible < 4, "four paw spread " + name);
        if (m.gait === 1 && m.t < m.travel) distribution[visible]++;
      }
      const total = distribution.reduce((a, b) => a + b);
      console.log(before ? "old" : "new", size, name, "0/1/2/3/4 paws", distribution.join("/"));
      if (!before) assert(total && distribution[2] >= 0.8 * total, "two dominant paws " + name);
    }
    if (!before) {
      catForeleg = (...args) => mark(arm, 4 + arms++ % 2, args);
      catFace = (...args) => mark(face, 6, args);
      drawHat = (...args) => mark(hat, 7, args);
      catSweater = (...args) => mark(knit, 8, args);
      let outfits = 0, worst = 1;
      const hats = new Set(["", "santa", ...HATS.map(q => q.id)]);
      const necks = new Set(["", "sweater", ...NECKS.map(q => q.id)]);
      for (const key of HEROES) for (const h of hats) for (const neck of necks) {
        outfits++;
        const outfit = (pixels, info) => {
          assert(pixels[6] > 100 && (!h || pixels[7] > 30) && (neck !== "sweater" || pixels[8] > 150),
            "face or outfit lost " + info);
        };
        for (const direction of ["right", "left"]) {
          const m = route(direction);
          Object.assign(S, { hero: key, hat: h, neck });
          time = pet.clock = -m.t + .76;
          petStep(pet, time);
          const { pixels, fractions } = render(petMotion(pet), 1, pet.x, pet.fy - 60);
          const info = [key, h, neck, direction, pixels, fractions].join(" ");
          outfit(pixels, info);
          assert(pixels[5] > 4 && fractions[3] >= .8, "covered forepaw " + info);
        }
        for (const id of ["o_rope", "o_fish", "o_cactus"]) {
          reset(key, h, neck); visit("post", id);
          for (const t of [.67, .88, .98, 1.20, 1.30, 2.15]) {
            time = pet.clock = t;
            const { pixels, fractions } = render(petMotion(pet), 1.5, 134, 266);
            const info = [key, h, neck, id, t, pixels, fractions].join(" ");
            assert.equal(areas.length, 4, info);
            const visible = Math.min(...fractions.slice(2));
            worst = Math.min(worst, visible);
            assert(visible >= .80, "covered mitten " + info);
            assert(pixels[4] > 4 && pixels[5] > 4, "hidden arm " + info);
            outfit(pixels, info);
          }
        }
      }
      assert(outfits >= 500);
      console.log(outfits, "walk and scratch outfits, minimum exposed scratch mitten", (100 * worst).toFixed(1) + "%");
    }
    catPaw = paw; catForeleg = arm; catFace = face; drawHat = hat; catSweater = knit;
  }
  function film(row, before) {
    // Sample the same phases of a complete stride in both builds, despite
    // their different clocks. Keep each cat at 150 px in the side strips.
    let m = route("right"), start = -m.t;
    const phases = Array.from({ length: 12 }, (_, i) => 1 + i / 12);
    const times = phases.map(cycle => {
      if (m.paws) return start + cycle / m.rate + m.ramp / 2;
      let lo = 0, hi = 1;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (petEase(mid) * m.cycles < cycle) lo = mid;
        else hi = mid;
      }
      return start + hi * m.travel;
    });
    function moving(t, zoom) {
      const dt = t - time;
      time = pet.clock = t;
      if (pet.move) petStep(pet, dt);
      const pose = petMotion(pet);
      return frame(() => drawPetBody(pet, pose), pet.x, pet.fy - pose.s * .41, zoom);
    }
    row((before ? "Before" : "After") + (m.paws ? "    /    4 beats" : "    /    2 beats"),
      times, t => moving(t, 1), 174, m.paws ? "new" : "old");
    if (before) return;
    m = route("depth");
    row("Depth    /    toward the camera", Array.from({ length: 8 }, (_, i) => -m.t + m.travel * (i + .5) / 8),
      t => moving(t, 1), 218);
    m = route("turn");
    const stop = -m.t + m.travel;
    row("Start    /    turn right, rise, brake and gather", [0, .12, .30, .67, .94, stop - .12, stop + .26, stop + .50],
      t => moving(t, 1.22), 206);
    for (const id of ["o_rope", "o_fish", "o_cactus"]) for (const dressed of [false, true]) {
      reset("k", dressed ? "santa" : "", dressed ? "sweater" : "");
      visit("post", id);
      row(WORDS.en["ri_" + id] + (dressed ? "    /    Santa hat and sweater" : "    /    bare"),
        [.12, .40, .68, .98, 1.30, 1.62, 1.94, 2.14, 2.38, 2.60],
        t => frame(() => room(t), 139, 264, 1.31), 222);
    }
    m = route("jump");
    const land = m.launch + m.air;
    row("Jump    /    sill", [0, .22, .32, .52, .78, land, land + .095, land + .22],
      t => frame(() => {
        if (pet.move) {
          rr(203, 170, 118, 9, 3); fs("#edc28e", "#b58858", 1.5);
        }
        room(t);
      }, 211, 200, 1.08), 338);
  }
  // Always warm up on the real update path. Never advance the trip a second
  // time for a review crop. Use the same size and seed on both sides.
  function rigStart(kind, neck = "", hat = "", key = "k") {
    S.calm = false;
    if (kind === "turn" || kind === "jump" || kind === "walk") route(kind === "walk" ? "right" : kind);
    else reset(key, hat, neck);
    Object.assign(S, { hero: key, hat, neck });
    if (kind === "post") visit("post", "o_rope");
    if (kind === "approach") { route("post"); S.hat = hat; }
    if (kind === "bat") visit("toy", "y_yarn");
    if (kind === "meal") visit("bowl", "d_basic");
    if (kind === "roll") visit("sun", "");
    if (kind === "nap") visit("bed", "b_basket");
    if (kind === "stretch") pet.stretch = 0;
    if (kind === "knead") pet.happy = 2;
    if (kind === "hop") Object.assign(pet, { tapT: 0, hop: 1 });
    if (kind === "gaze") Object.assign(pet, { lookAt: 0, target: "view" });
    pet.until = pet.lookAt = pet.loafAt = pet.yawnAt = Infinity;
    if (kind === "home") Object.assign(homeCat, { neck: {}, squishT: -9, purr: 0, pawAt: 9, tiltAt: 9 });
  }
  function rigAdvance(t, hz = 120) {
    while (time < t - 1e-9) {
      const dt = Math.min(t - time, 1 / hz);
      time += dt; roomUpdate(dt);
    }
    return petMotion(pet);
  }
  function rigFrame(kind, t, zoom = 2.6, dx = 0, dy = -5, prop = false) {
    if (kind === "home") return frame(() => drawHomeCat(0, 0, 100, t), dx, dy, zoom);
    const m = rigAdvance(t), u = m.s / 100;
    return frame(() => {
      if (prop) drawThing("post", "o_rope", m);
      drawPetBody(pet, m);
    }, m.x + dx * u, m.y + dy * u, zoom / u);
  }
  function rigRows(row) {
    const seq = (n, t, dt) => Array.from({length:n}, (_, i) => t + i * dt);
    function strip(label, kind, neck, hat, times, zoom, dx, dy) {
      rigStart(kind, neck, hat);
      row(label, times.map(t => t.toFixed(3)), i => rigFrame(kind, times[i], zoom, dx, dy, kind === "post"));
    }
    rigStart("approach", "", "santa");
    const arrival = pet.move.dur - pet.move.t;
    const entry = [-.008, .009, .065, .12, .175, .23, .285, .34];
    row("Santa   /   approach", entry.map(t => t.toFixed(3)), i =>
      rigFrame("approach", arrival + entry[i], 3.7, 0, -33, true));
    strip("Santa   /   release", "post", "", "santa", [5.20,5.27,5.34,5.41,5.48,5.56,7.10,7.12], 3.7, 0, -33);
    function poses(label, id, samples) {
      row(label, samples.map(a => a[0]), i => {
        const [,kind,t] = samples[i];
        rigStart(kind, id);
        return rigFrame(kind, t, kind === "post" ? 2.65 : 3.4, 0, kind === "post" ? -26 : 0, kind === "post");
      });
    }
    poses("Collar", "collar", [["Home","home",.5],["stride","walk",1.4],["pass","walk",1.67],["stretch","stretch",.75],["launch","jump",.36],["air","jump",.69],["reach","jump",1],["land","jump",1.155]]);
    poses("Bow tie", "bowtie", [["nap","nap",1.1],["lift","knead",.5],["press","knead",.68],["lift","knead",.9],["stretch","stretch",.75]]);
    poses("Knit", "sweater", [["Home","home",.5],["press","knead",.68],["press","knead",1.12],["tuck","hop",.29],["air","jump",.69],["reach","jump",.9],["high","post",.69],["pull","post",.98]]);
    strip("Tail   /   pivot", "turn", "", "", seq(10,.09,.042), 2.7,0,0);
    strip("Puff + bell   /   hop", "hop", "collar", "santa", seq(12,.45,1/40), 3.35, -6,-12);
    strip("Ears   /   head turn", "turn", "", "", seq(10,.18,1/30), 4.25,0,-16);
  }

  function followGuard() {
    let peak = 0, settled = 0, spread = 0;
    for (const kind of ["hop","turn","jump","post","gaze"]) {
      let trace;
      for (const hz of [30,60,120]) {
        rigStart(kind,"collar","santa");
        const samples = [];
        for (let i=1; i<=hz*1.6; i++) {
          time = i/hz; roomUpdate(1/hz);
          const q = pet.follow;
          assert(Math.abs(q.hat) <= .19 && Math.abs(q.neck) <= .18 && Math.abs(q.whisker) <= Math.PI/120);
          if (kind === "hop") {
            peak = Math.max(peak,Math.abs(q.hat),Math.abs(q.neck));
            if (Math.max(Math.abs(q.hat)*15, Math.abs(q.neck)*5)*1.7 > .1) settled = Math.max(settled,time-.59);
          }
          if (!(i % (hz/30))) samples.push(q.hat,q.neck,q.left,q.right,q.whisker);
        }
        if (trace) samples.forEach((v,i) => {
          spread = Math.max(spread,Math.abs(v-trace[i]));
          assert.equal(v,trace[i],kind+" "+hz+"Hz rig sample "+i+" spread "+spread);
        });
        trace = samples;
      }
    }
    assert(peak > .03 && settled > 0 && settled < .6);
    const q = catFollow();
    // Measure rebound against the first peak for each independent ear.
    catMount(q,0,0,0); catMount(q,0,0,1);
    let left = 0, right = 0, backL = 0, backR = 0;
    for (let i = 0; i < 72; i++) {
      left = Math.max(left,q.left); right = Math.max(right,-q.right);
      backL = Math.max(backL,-q.left); backR = Math.max(backR,q.right);
      catMount(q,0,0,1);
    }
    assert(left > 0 && right > 0 && left !== right && backL/left <= .15 && backR/right <= .15);
    console.log("Ear rebound %", (100*backL/left).toFixed(2), (100*backR/right).toFixed(2));
    resetFollow(q);
    catMount(q,0,0,0); catMount(q,1,0,1);
    assert(q.hat < 0 && q.neck < 0);
    for (let i=2; i<=72; i++) catMount(q,i,0,1);
    assert(Math.max(Math.abs(q.hat),Math.abs(q.neck),Math.abs(q.left),Math.abs(q.right)) < .001);
    rigStart("hop","scarf","beanie"); rigAdvance(.18);
    const state = JSON.stringify(pet.follow);
    drawPetBody(pet,petMotion(pet)); drawPetBody(pet,petMotion(pet));
    assert.equal(JSON.stringify(pet.follow),state);
    S.calm = true; rigAdvance(.2);
    assert(!pet.follow.ready && !pet.follow.hat && !pet.follow.neck && pet.follow.speed.every(v=>!v));
    S.calm = false;
    rigStart("turn","bowtie","bow"); rigAdvance(.20);
    assert(pet.follow.hat && pet.follow.neck);
    roomLeave();
    assert(!pet.follow.ready && !pet.follow.hat && !pet.follow.neck);
    time += 10; roomUpdate(CAT_DT);
    assert(!pet.follow.hat && !pet.follow.neck);
    S.hat = "party"; roomUpdate(CAT_DT);
    assert(!pet.follow.hat && !pet.follow.neck);
    console.log("Mount peak",peak.toFixed(4),"rad, last >0.1px at +"+settled.toFixed(3)+"s, rate spread",spread);
  }

  function rigInk(before) {
    const paw = catPaw, knit = catSweater, trim = drawNeck, plume = catPlume, hat = drawHat;
    const fill = ctx.fill, stroke = ctx.stroke, translate = ctx.translate;
    function ink(fn, id, args) {
      function mark(method, style) {
        return function(...params) {
          ctx.save(); ctx[style] = "rgb(1,"+id+",253)"; method.apply(ctx,params); ctx.restore();
        };
      }
      ctx.fill = mark(fill,"fillStyle"); ctx.stroke = mark(stroke,"strokeStyle");
      fn(...args);
      ctx.fill = fill; ctx.stroke = stroke;
    }
    function counts() {
      const sum = [0,0,0,0,0,0], data = ctx.getImageData(0,0,400,400).data;
      for (let i=0; i<data.length; i+=4)
        if (data[i]===1 && data[i+2]===253 && data[i+3]===255 && data[i+1]<6) sum[data[i+1]]++;
      return sum;
    }
    let cover = 0, band = Infinity, panel = Infinity, tail = Infinity, step = 0, length = 0, puff;
    catPaw = (...args) => ink(paw,1,args);
    catSweater = (...args) => ink(knit,2,args);
    catPlume = (...args) => ink(plume,3,args);
    drawNeck = (...args) => {
      const initial = counts()[1];
      ink(trim,args[4]?5:4,args);
      if (initial) cover = Math.max(cover,1-counts()[1]/initial);
    };
    for (const key of HEROES) for (const id of ["collar","scarf","bowtie","sweater"]) {
      rigStart("home",id,"",key); rigFrame("home",.5);
      const home = counts();
      for (const [kind,times] of [["walk",[1.4,1.56,1.73,1.93,2.08]],["nap",[.5,1.1]],["stretch",[.48,.75,1.12]],
        ["knead",[.5,.68,.9,1.12,1.24]],["hop",[.29]],["jump",[.18,13/60,.33,.49,.69,.73,.80,.82,.835,.95,1.06,1.155]],
        ["post",[.69,.98]],["groom",[2.7,3.49]],["meal",[.8]],["roll",[.96]],["bat",[.67]],["turn",[.3]]]) {
        rigStart(kind,id,"",key);
        for (const t of times) {
          rigFrame(kind,t);
          const px = counts();
          if (id==="collar" && ["walk","stretch","jump"].includes(kind)) {
            const value = px[4]/home[4];
            if (!before && value<band && value<.4) console.log("Low band",key,kind,t,px[4],home[4]);
            band = Math.min(band,value);
          }
          if (id==="sweater" && ["knead","hop","jump"].includes(kind)) {
            const value = px[2]/home[2];
            if (!before && value<panel && value<.35) console.log("Low knit",key,kind,t,px[2],home[2]);
            panel = Math.min(panel,value);
          }
        }
      }
    }
    drawNeck = trim;
    for (const direction of [1, -1]) {
      rigStart("turn");
      if (direction < 0) {
        pet.move = null; pet.face = 1; pet.x = 290;
        petGo(pet,{ x:70, feet:395, k:pet.k, face:-1 });
      }
      for (let i=0;i<=56;i++) {
        rigFrame("turn",i/120,1.7);
        // HEAD compressed the entire path in X after computing the guide.
        const scale = before ? petMotion(pet).tailSide : 1;
        tail = Math.min(tail,counts()[3]);
        let lastAngle;
        for (let j=1;j<=7;j++) {
          const angle = Math.atan2(tailY[j]-tailY[j-1],tailX[j]-tailX[j-1]);
          if (!before && j > 1) assert(Math.cos(angle-lastAngle) >= Math.cos(.861), "joint limit");
          lastAngle = angle;
          const l = Math.hypot(scale*(tailX[j]-tailX[j-1]),tailY[j]-tailY[j-1]);
          const rest = Math.hypot(TAIL_UP[2*j]-TAIL_UP[2*j-2],TAIL_UP[2*j+1]-TAIL_UP[2*j-1]);
          length = Math.max(length,Math.abs(l/rest-1));
        }
      }
    }
    drawHat = (...args) => {
      ctx.translate = function(x,y) {
        translate.call(ctx,x,y);
        const m = ctx.getTransform();
        puff = m.e;
      };
      hat(...args); ctx.translate = translate;
    };
    // Sample both real p.at handoffs plus an interrupted first reach.
    for (const hz of [30,60,120]) for (const interrupted of [false,true]) {
      rigStart("approach","","santa");
      const arrival = pet.move.dur - pet.move.t;
      let prev, exited = false, stopped = false;
      for (let i = 1; i <= hz * (arrival + 7.3); i++) {
        const t = i/hz, age = t - arrival;
        time = t; roomUpdate(1/hz);
        if (age < -.1) continue;
        if (interrupted && !stopped && age > .25) { petGo(pet,petHome()); stopped = true; }
        const m = petMotion(pet);
        frame(() => drawPetBody(pet,m),m.x,m.y,170/m.s);
        if (prev != null) {
          const dx = Math.abs(puff-prev);
          if (hz === 60) step = Math.max(step,dx);
          if (!before) assert(dx <= 12*60/hz, "Santa jump "+dx+"px at "+hz+"Hz age "+age);
        }
        prev = puff;
        if (age > .2 && !pet.at) { exited = true; break; }
      }
      assert(exited,"missed post exit");
    }
    catPaw = paw; catSweater = knit; catPlume = plume; drawHat = hat;
    console.log(before ? "HEAD" : "Rig", {step,band,cover,tail,length,panel});
    if (!before) {
      assert(step < 12,"Santa horizontal step at 170px / 60Hz");
      assert(band>=.4 && cover<=.03 && panel>=.35,"neck or sweater fit");
      assert(tail>0 && length<=.02,"turn silhouette or length");
    }
  }
  return { rigRows, rigInk, followGuard, film, visibility, walkGuard, cadence, poses, phaseTwo, guard, timing, pixels };
}

// Assemble strips at native pixel size, with one clock per row.
function walkSheet() {
  const width = 2160, strips = [];
  function row(label, times, render, height, diagram) {
    const w = width / times.length, base = 50 + height + 24;
    const canvas = createCanvas(width, base + (diagram ? 104 : 6)), c = canvas.getContext("2d");
    c.fillStyle = "#ece9f6"; c.fillRect(0, 0, width, canvas.height);
    c.fillStyle = "#312c53"; c.font = "bold 24px Helvetica"; c.fillText(label, 24, 33);
    c.font = "18px Helvetica"; c.textAlign = "right";
    c.fillText(diagram ? "150 px     /     one stride     /     colored bars show ground contact" : "Elapsed seconds", width - 20, 32);
    c.textAlign = "center";
    times.forEach((t, i) => {
      const x = i * w;
      c.fillStyle = i % 2 ? "#fff5ea" : "#fffcf6"; c.fillRect(x, 50, w, height + 24);
      c.drawImage(render(t), 200 - w / 2, 200 - height / 2, w, height, x, 50, w, height);
      c.fillStyle = "#665770"; c.font = "16px Helvetica";
      c.fillText(t.toFixed(3) + " s", x + w / 2, base - 8);
    });
    if (diagram) {
      const old = diagram === "old", duty = old ? .50 : .62;
      const phases = old ? [.5, 0, 0, .5] : [0, .25, .5, .75];
      const colors = ["#895cb5", "#cc6482", "#47829e", "#2a9287"];
      ["LH", "LF", "RH", "RF"].forEach((label, i) => {
        const y = base + i * 22 + 8;
        c.fillStyle = "#514667"; c.font = "bold 15px Helvetica"; c.fillText(label, 38, y + 13);
        c.fillStyle = "#fff"; c.fillRect(w / 2, y, width - w / 2, 16);
        c.fillStyle = colors[i];
        for (const a of [phases[i] - 1, phases[i]]) {
          const x = w / 2 + width * a, from = Math.max(w / 2, x);
          if (x + duty * width > from) c.fillRect(from, y, x + duty * width - from, 16);
        }
      });
    }
    strips.push(canvas);
  }
  const old = game(process.argv[3] || "HEAD");
  old.cadence(true); old.visibility(true);
  old.film(row, true); game().film(row, false);
  const sheet = createCanvas(width, strips.reduce((h, s) => h + s.height, 0));
  let y = 0;
  for (const strip of strips) { sheet.getContext("2d").drawImage(strip, 0, y); y += strip.height; }
  fs.writeFileSync("review-catwalk.png", sheet.toBuffer("image/png"));
}

function rigSheet(ref) {
  const sheet = createCanvas(2280, 8 * 468 + 78), c = sheet.getContext("2d");
  c.fillStyle = "#24213c"; c.fillRect(0,0,sheet.width,sheet.height);
  c.fillStyle = "#fff7ee"; c.font = "bold 32px Helvetica";
  c.fillText("DROP THE BEAN     /     Rig study", 24,49);
  c.font = "20px Helvetica"; c.fillStyle = "#ded9f6";
  c.fillText("Upper strip   "+ref+"       •       Lower strip   working tree       /       time in seconds", 1450,46);
  for (const before of [true,false]) {
    let index = 0;
    game(before ? ref : null).rigRows((label, frames, render) => {
      const top = 78 + index++ * 468;
      const y = top + (before ? 48 : 254), width = Math.floor(2160/frames.length);
      if (before) {
        c.fillStyle = "#383353"; c.fillRect(0,top,2280,48);
        c.fillStyle = "#fffaf4"; c.font = "bold 24px Helvetica"; c.fillText(label,22,top+32);
      }
      c.fillStyle = before ? "#f7c59e" : "#9fdfcc"; c.font = "bold 16px Helvetica";
      c.fillText(before ? "BEFORE" : "AFTER",20,y+105);
      frames.forEach((name, i) => {
        const x = 112 + i * width, size = Math.min(184,width);
        c.fillStyle = i%2 ? "#f9f0e8" : "#fffaf4"; c.fillRect(x,y,width,204);
        c.drawImage(render(i),x+(width-size)/2,y,size,size);
        c.fillStyle = "#5a5061"; c.font = "16px Helvetica"; c.textAlign = "center"; c.fillText(name,x+width/2,y+198); c.textAlign = "left";
      });
    });
  }
  fs.writeFileSync("review-rig.png",sheet.toBuffer("image/png"));
}

const checks = game(null, poseCanvas());
if (rig) {
  const ref = process.argv[3] || "HEAD";
  rigSheet(ref);
  game(ref).rigInk(true);
}
checks.followGuard();
checks.timing();
checks.walkGuard();
checks.cadence(false);
checks.guard();
if (createCanvas !== poseCanvas) { game().rigInk(false); game().visibility(false); }
else console.log("Set NODE_PATH to @napi-rs/canvas to also run pixel visibility gates");
if (!review || rig) process.exit(0);
if (catwalk) { walkSheet(); process.exit(0); }
const rows = [];
let baseline;
for (const before of [true, false]) {
  const g = game(before ? process.argv[3] || "HEAD" : null);
  const digest = data => require("node:crypto").createHash("sha256").update(data).digest("hex");
  const pixels = g.pixels((data,id) => {
    const full = digest(data);
    // Only the lower fit area of these specific dressed poses can change.
    // Keep exact whole-frame hashes for every sleeper and bare sample.
    if (/^.[/]party[/]scarf[/](portrait[/][01]|home|room)$|^.[/]santa[/]sweater[/](home|room)$/.test(id))
      for (let y=215; y<330; y++) data.fill(0,(400*y+95)*4,(400*y+305)*4);
    return { full, protected: digest(data) };
  });
  if (before) baseline = pixels;
  else {
    assert.equal(pixels.hits,baseline.hits);
    assert.deepEqual(Object.keys(pixels.result),Object.keys(baseline.result));
    let identical = 0;
    for (const [id,sample] of Object.entries(pixels.result)) {
      assert.equal(sample.protected,baseline.result[id].protected,id);
      if (sample.full === baseline.result[id].full) identical++;
    }
    console.log(identical+" identical renders, "+(Object.keys(pixels.result).length-identical)+
      " dressed fit changes, "+pixels.hits+" cached head draws");
  }
  if (phaseTwo && before) continue;
  (phaseTwo ? g.phaseTwo : g.poses)((label, times, render) => {
    const strip = createCanvas(2000, 242), c = strip.getContext("2d");
    c.fillStyle = "#f1edf9"; c.fillRect(0, 0, strip.width, strip.height);
    c.fillStyle = "#353155"; c.font = "bold 22px Helvetica"; c.fillText(label, 15, 29);
    times.forEach((t, i) => {
      c.fillStyle = i % 2 ? "#fff7ed" : "#fffdf8"; c.fillRect(i * 200, 42, 200, 200);
      c.drawImage(render(t), i * 200, 42, 200, 200);
      if (phaseTwo) {
        c.fillStyle = "#5E526B"; c.font = "14px Helvetica";
        c.fillText(t.toFixed(2) + "s", i * 200 + 8, 233);
      }
    });
    rows.push(strip);
  }, before);
}
const sheet = createCanvas(2000, rows.length * 242);
rows.forEach((strip, i) => sheet.getContext("2d").drawImage(strip, 0, i * 242));
fs.writeFileSync(phaseTwo ? "review-catanim2.png" : "review-catanim.png", sheet.toBuffer("image/png"));
