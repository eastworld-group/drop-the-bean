// node tools/check-catanim.js
// node tools/check-catanim.js --review [baseline git ref]
// node tools/check-catanim.js --review2 [baseline git ref]
// Headless render test only. Supply @napi-rs/canvas on NODE_PATH for pixel
// comparisons and the review sheet. The PWA has no dependency on it.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const phaseTwo = process.argv[2] === "--review2";
const review = phaseTwo || process.argv[2] === "--review";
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
  const clock = "\nconst stageTime = () => time;\n";
  return Function("document", "window", "localStorage", "assert", source + clock + "return (" + harness + ")()")(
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
    if (p.feather && !p.move && p.proud < 0) p.paw = catPulse(t, .50);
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
      if (petFront(p.at.sp)) drawPetFront(p.at.sp, p, m);
      drawPetPlay(p, m);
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
          assert(y < -21 && y > -75, gesture + " off post");
          return { x, y };
        });
        assert(right.x - left.x > 11 && (left.y - right.y) * m.rake >= -0.01, gesture + " rakes");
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
          if (pet.at?.sp === "post" && time % 2.6 >= .64 && time % 2.6 <= 2.08 && time < 5.2)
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
  return { poses, phaseTwo, guard, timing, pixels };
}

const checks = game(null, poseCanvas());
checks.timing();
checks.guard();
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
