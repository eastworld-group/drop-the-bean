// node tools/check-catanim.js
// node tools/check-catanim.js --part 1..5   (the same checks, side by side)
// node tools/check-catanim.js --mat [baseline git ref]
// node tools/check-catanim.js --fixanim [baseline git ref]
// node tools/check-catanim.js --animfix [baseline git ref]
// node tools/check-catanim.js --polish [baseline git ref]
// node tools/check-catanim.js --life [baseline git ref]
// node tools/check-catanim.js --review [baseline git ref]
// node tools/check-catanim.js --review2 [baseline git ref]
// node tools/check-catanim.js --light [baseline git ref]
// node tools/check-catanim.js --light-bench [baseline git ref]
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
const polish = process.argv[2] === "--polish";
const review = process.argv[2] === "--light" || process.argv[2] === "--light-bench" || process.argv[2] === "--fixanim" || process.argv[2] === "--animfix" || polish || process.argv[2] === "--life" || rig || catwalk || phaseTwo || process.argv[2] === "--review";
// Exact picking needs Path2D too. Look in the shared Node runtime when
// this script is launched without the project’s usual NODE_PATH.
const runtime = require("node:path").join(require("node:os").homedir(),
  ".cache/codex-runtimes/codex-primary-runtime/dependencies/node");
const {createCanvas, Path2D} = require(require.resolve("@napi-rs/canvas", {paths:[__dirname, runtime]}));
process.chdir(require("node:path").resolve(__dirname, ".."));

// The geometry guard uses a light canvas. Keep only the affine transform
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
    setTransform(...args) { mat = args; }, clearRect() {}, drawImage() {}, fillText() {}, strokeText() {},
    measureText(s) { return { width:String(s).length*8 }; }, setLineDash() {}, globalAlpha:1,
    ellipse() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    closePath() {}, fill() {}, stroke() {}, clip() {}, arcTo() {}, arc() {}, rect() {}, fillRect() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
  return { getContext: () => ctx };
}

// Each fixture has isolated storage and one writer. Keep its ID off the
// seeded Math.random stream that drives Bean's actions and nap time.
const fixtureCrypto = { randomUUID: () => "00000000-0000-4000-8000-000000000001" };

function game(ref, canvas = createCanvas(400, 400)) {
  const read = file => ref ? execFileSync("git", ["show", ref + ":" + file], { encoding: "utf8" }) : fs.readFileSync(file, "utf8");
  // Mark actual rig shapes inside the test copy only. Leave the camera,
  // paint order, clipping, hats and all subsequent overdraw intact.
  const source = [...read("index.html").matchAll(/src="(js\/[^"]+\.js)"/g)]
    .map(m => m[1]).filter(file => file !== "js/main.js").map(read).join("\n")
    .replace("      tailInk(q,C,paint);","      tailInk(q,C,paint);ctx.markTail?.(q);")
    .replace("if(dress)knit(q,w,h);","if(dress){knit(q,w,h);ctx.markKnit?.();}")
    .replace("line(p.foot,", "if(!footOnly)ctx.markArm?.(p,q.legs.indexOf(p));line(p.foot,")
    .replace(/ctx.restore\(\);\s*}\s*function tailInk/, "ctx.restore();ctx.markPaw?.(p,q.legs.indexOf(p));} function tailInk");
  const document = {
    addEventListener() {}, body: { appendChild() {} },
    getElementById: () => canvas, createElement: tag => tag === "canvas" ? createCanvas(1, 1) : { style: {} },
  };
  // main.js is omitted here. No menus pause the stage during pose checks.
  const clock = "\nconst stageTime = () => time, purchase = null, screenAt = 0;\n";
  const math = Object.create(Math);
  let seed = 12345;
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Function("document", "window", "localStorage", "assert", "Math", source + clock + "return (" + harness + ")()")(
    document, { crypto: fixtureCrypto, Path2D }, { getItem: () => null }, assert, math);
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
      homeCat.life = beanLife("home");
      if (tap) beanReact(homeCat.life,"head",1);
      else beanAction(homeCat.life,"paw",0);
      row(tap ? "Home  /  tap and purr" : "Home  /  paw lift", seq(tap ? 1.85 : 1), t => {
        homeCat.life.now = t;
        return frame(() => drawHomeCat(0, 0, 140, t), 0, -14, 2.25);
      });
      homeCat.life = null;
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
        drawResultCat(0, 0, S.hero, 0, win, t, win ? 1 : 0);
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
    row("Tail lag   /   Tigger on fish post", [.24, .36, .48, .60, .72, .84, .96, 1.08, 1.20, 1.32],
      t => frame(() => room(t), 134, 277, 2.65));
  }
  function friedaGuard() {
    // Canvas can silently discard bad geometry. Check the arguments before
    // they reach either the affine stub or the raster backend.
    let pose, frames = 0;
    for (const name of ["moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "ellipse", "arc", "rect",
      "fillRect", "translate", "rotate", "scale", "transform", "drawImage"]) {
      const draw = ctx[name];
      ctx[name] = function (...args) {
        for (const v of args) if (typeof v === "number") assert(Number.isFinite(v), pose + " " + name);
        return draw.apply(this, args);
      };
    }
    poses((label, times, render) => {
      S.hero = "f";
      for (const t of times) { pose = label + " " + t; render(t); frames++; }
    });
    reset("f", "", "");
    pose = "room wash";
    pet.life.weight = 1;
    beanAction(pet.life, "wash", 0);
    for (const t of [.4, .8, 1.2, 1.6, 2]) {
      pet.life.now = t;
      frame(() => room(t), pet.x, pet.fy - 60, 2);
      frames++;
    }
    for (pose of [...Object.keys(BEAN_MOODS), ...BEAN_KEYS, "head", "nose", "belly", "touch paw", "tail"]) {
      const life = homeCat.life = beanLife("home");
      if (BEAN_MOODS[pose]) beanMood(life, pose, 0, 5);
      else if (BEAN_ACTIONS[pose]) beanAction(life, pose, 0);
      else beanReact(life, pose === "touch paw" ? "paw" : pose, 1);
      for (const t of [.18, .54, .94, 1.6]) {
        life.now = t;
        frame(() => drawHomeCat(0, 0, 140, t), 0, 0, 2);
        frames++;
      }
    }
    console.log("Frieda:", frames, "finite room, Home, board and result frames");
    if (!ctx.getImageData) return;

    // Keep the exact same paths and cached base paints. Removing just the
    // patch ink must never reveal a transparent pixel under a marking.
    const C = CATS.f, { tail, tip } = C;
    const sample = (size, options) => {
      frame(() => drawCat(0, 0, size, "f", options), 0, 0, 2);
      return ctx.getImageData(0, 0, 400, 400).data;
    };
    for (const wake of [0, .1, .36, .62, .9, 1]) for (const yaw of [-1, 0, 1]) for (const size of [48, 135]) {
      const o = { wake, yaw, still: true, noShadow: true, earL: yaw, mirrored: yaw < 0, wrap: 1 - wake };
      const marked = sample(size, o);
      C.tip = C.tail = "transparent";
      const base = sample(size, o);
      C.tail = tail; C.tip = tip;
      let changed = 0;
      for (let i = 0; i < base.length; i += 4) {
        if (!base[i + 3] && marked[i + 3]) assert.fail("calico outside silhouette " + [wake, yaw, size, i / 4]);
        if (base[i] !== marked[i]) changed++;
      }
      assert(changed > 100, "missing calico markings");
      assert.deepEqual(sample(size, o), marked, "calico changed at a fixed time");
    }
    console.log("Frieda: stable clipped patches at 36 sizes, turns and wake samples");
  }
  function pixels(hash, keys = HEROES) {
    // Compare the actual path commands, transforms, layer order and stroke
    // widths, including the offscreen nap heads. Only the new interior
    // hairs and contact washes are extra. Both still face the RGBA checks.
    let trace = [], decoration = false;
    const restore = [];
    function observe(g) {
      for (const name of ["beginPath","closePath","moveTo","lineTo","quadraticCurveTo","bezierCurveTo",
        "arc","arcTo","ellipse","rect","clip","stroke","fill","fillRect","drawImage",
        "save","restore","scale","translate","rotate","transform","setTransform"]) {
        const original = g[name];
        g[name] = function (...args) {
          if (!decoration) {
            trace.push(name, ...args.slice(name === "drawImage" ? 1 : 0));
            if (name === "stroke") trace.push(g.lineWidth,g.lineCap,g.lineJoin);
          }
          return original.apply(this,args);
        };
        restore.push(()=>{ g[name] = original; });
      }
    }
    observe(ctx);
    const create = document.createElement;
    document.createElement = tag => {
      const element = create(tag);
      if (tag === "canvas") observe(element.getContext("2d"));
      return element;
    };
    function interior(paint) {
      return (...args) => {
        decoration = true;
        try { paint(...args); } finally { decoration = false; }
      };
    }
    if (typeof catFurTicks === "function") {
      const ticks = catFurTicks;
      catFurTicks = interior(ticks);
      restore.push(()=>{ catFurTicks = ticks; });
    }
    if (typeof catContactShade === "function") {
      const shade = catContactShade;
      catContactShade = interior(shade);
      restore.push(()=>{ catContactShade = shade; });
    }
    const result = {};
    let hits = 0;
    const nap = drawNapHead;
    drawNapHead = (...args) => { hits++; nap(...args); };
    function capture(id, draw, framed = false) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (framed) draw();
      else { ctx.save(); ctx.scale(2, 2); draw(); ctx.restore(); }
      result[id] = hash(ctx.getImageData(0, 0, cv.width, cv.height).data, id, JSON.stringify(trace));
      trace = [];
    }
    for (const key of keys) assert(HEROES.includes(key), "removed hero " + key);
    for (const key of keys) for (const [hat, neck] of [["", ""], ["party", "scarf"], ["santa", "sweater"]]) {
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
    for (const kind of ["walk","roll"]) for (const key of keys) {
      rigStart(kind,"","",key);
      capture(key+"/"+kind,()=>rigFrame(kind,kind === "walk" ? 1.04 : 1.6,2.8,0,0),true);
    }
    for (const undo of restore) undo();
    document.createElement = create;
    drawNapHead = nap;
    assert(hits > 0);
    return { result, hits, keys };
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
      // Bottom of the toe curve including the half stroke, in room units.
      mittens.push({ x: e + x * a + y * c, y: f + x * b + y * d,
        toe: f + x * b + y * d + 5.75 * d + 1.107 * Math.hypot(b,d) });
    };
    const metrics = {};
    function check(kind, error, limit) {
      assert(error <= limit, gesture + " " + kind + " error " + error + " at " + time);
      const stat = metrics[kind] ||= { count: 0, max: 0 };
      stat.count++; stat.max = Math.max(stat.max, error);
    }
    const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    function contact(m) {
      if (m.bow===1 && m.matTime>=0 && m.matTime<pet.at.plan.pulls*.32) {
        assert.equal(mittens.length,2);
        const stroke=Math.floor(m.matTime/.32), u=m.matTime-stroke*.32;
        const unit=m.view.scale;
        for (let j=0;j<2;j++) {
          const paw=mittens[j], moving=j===stroke%2;
          const print=Math.min(RH-4,pet.fy+unit*(j?8:.5));
          if (!moving || u<=.14) check("mat toe",Math.abs(paw.toe-print),.25);
          if (moving && u>=.2 && u<=.26) assert(print-paw.toe>6*unit,"flat return "+time);
          const dx=(paw.x-pet.x)/unit;
          if (!moving) check("braced paw",Math.abs(dx-(j?25:48)),.01);
          else if (u>.122 && u<.15) assert(dx<(j?10:34),"short mat pull");
        }
      }
      if (m.scratch === 1) {
        assert.equal(mittens.length, 2);
        const half = gesture === "o_cactus" ? 12 : 8;
        // The rig fits clothes to the cat and preserves the rail height.
        const fit = m.view.scale / 1.06, high = 5 - 73 * fit;
        // Undo the post's rotation independently of the rig.
        const [left, right] = mittens.map(pt => {
          const dx = pt.x - SPOT_AT.post.x, dy = pt.y - SPOT_AT.post.y;
          const c = Math.cos(m.postAngle), s = Math.sin(m.postAngle);
          const x = dx * c + dy * s, y = dy * c - dx * s;
          check("post offset " + half, Math.abs(x), half);
          assert(y <= high + 26 * fit + .01 && y >= high - 3.5 * fit - .01, gesture + " off post");
          assert(x > -3.8, "paw past the far side of the post");
          return { x, y };
        });
        // The far mitten holds a little higher. Compare both to the same mark.
        left.y += 3.5 * fit;
        check("shaft spacing", Math.abs(right.x - left.x - 11), 1.01);
        check("held paw", Math.abs(Math.min(left.y, right.y) - high), 0.01);
        const beat = m.bout - 0.78;
        if (beat <= 0 || beat >= 1.28) check("high reach", Math.abs(Math.max(left.y, right.y) - high), 0.01);
        else {
          const stroke = Math.floor(beat / 0.32);
          const down = stroke % 2 ? right : left;
          if (Math.abs(beat % 0.32 - 0.20) < 1 / 120) {
            assert(down.y - high >= 24 * fit, "short stroke " + stroke);
            check("pull depth", Math.abs(down.y - high - 26 * fit), 0.5);
          }
        }
      }
      if (m.bat === 1 || m.nudge === 1) {
        const obj = m.bat ? m.toy : m.shelf;
        const contactPaw = mittens[1];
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
    // The raised arm starts on the ribs, so measure it from there to the wrist.
    // It must stay a plump cat arm: under 0.7 of her head's width, never a tube.
    const raised = catArm;
    let longestArm = 0;
    catArm = function (C, x0, y0, x1, y1, x2, y2, open, ...rest) {
      const reach = Math.hypot(x2 - x0, y2 - y0), last = Math.hypot(x2 - x1, y2 - y1);
      assert(Number.isFinite(reach) && reach <= 46 && last <= 30, gesture + " raised arm " + reach + " / " + last + " at " + time);
      longestArm = Math.max(longestArm, reach);
      count++;
      raised(C, x0, y0, x1, y1, x2, y2, open, ...rest);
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
    function measure(m) {
      const q=petRig(pet,m), a=CatRig.anchors(q,m.view);
      mittens.length=0;
      for (const [i,p] of Object.values(a.paws).entries()) {
        const length=(i<2?16:18)*m.view.scale;
        check("upper link",Math.abs(distance(p.socket,p.joint)-length),.1);
        check("lower link",Math.abs(distance(p,p.joint)-length),.1);
        if(i<2) {
          longestArm=Math.max(longestArm,distance(p.socket,p)/m.view.scale);
          count++;
          mittens.push({...p,toe:p.y+6*m.view.scale});
        }
      }
      contact(m);
      return a;
    }
    function sample(name, duration, update = () => {}) {
      gesture = name;
      const start = count;
      for (let i = 0; i <= duration * 60; i++) {
        time = pet.clock = i / 60;
        mittens.length = 0;
        update(time);
        if (pet.move) petStep(pet, i ? 1 / 60 : 0);
        if (name.startsWith("home")) {
          const q=portraitPose(homeCat.life);
          const points=CatRig.anchors(q,{coat:S.hero,outfit:{hat:S.hat,neck:S.neck}});
          for(const p of [points.paws.LF,points.paws.RF]){
            const length=distance(p,p.socket);
            maxLength=Math.max(maxLength,length); worst=Math.max(worst,length/11.3);
            assert(length>0 && length<=25 && length/11.3<2.25,"Home foreleg "+length);
            assert(Math.abs(distance(p,p.joint)-16)<1e-6 && Math.abs(distance(p.socket,p.joint)-16)<1e-6);
            count++;
          }
        }
        else {
          const m = petMotion(pet);
          measure(m);
          if (pet.at?.sp === "post" && time % 2.6 >= .60 && time % 2.6 <= 2.20 && time < 5.2)
            assert.equal(m.scratch, 1, "missing rake " + time);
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
        // Rig geometry is coat-independent. Sweep every frame of each
        // hat fit, then repeat the contacts for the full wardrobe matrix.
        if(key==="k" && !neck) sample(id, spot === "post" ? 5.8 : 1.8);
        else for(const t of spot==="post"?[.6,.98,1.3,1.62,1.94,3.58,3.9,5.8]:[.45,.7,.75,1.68]){
          time=pet.clock=t;gesture=id;measure(petMotion(pet));
        }
        if (spot === "post") assert.equal(petMotion(pet).scratch, 0);
        if (spot === "toy" || spot === "gtoy") {
          for (const start of [0.6, 1.4, 3.7]) {
            pet.since = start;
            for (const delta of [0, 0.05]) {
              time = pet.clock = start + 0.70 + delta;
              const m = petMotion(pet);
              measure(m);
              assert.equal(m.bat, 1);
            }
          }
        }
      }
      if (key === "k" && !neck) {
        for (const side of [-1, 1]) {
          reset(key, hat, neck);
          pet.pawSide = side;
          pet.feather = { weight: 1, x: side > 0 ? 360 : 0, y: 0 };
          sample("tapPaw", 1, t => { pet.paw = catPulse(t, 1); pet.feather.y = t * 440; });
        }
        for (const sp of ["rug","krug"]) {
          reset(key,hat,neck); visit(sp,sp==="rug"?"u_paw":"kru_fish");
          pet.at.plan=petPlan(pet.at,{random:()=>.2});
          sample(sp,3.4);
        }
        reset(key, hat, neck); pet.stretch = 0; sample("stretch", 1.4);
        reset(key, hat, neck); pet.smile = 1; sample("knead", 1);
        reset(key, hat, neck);
        pet.feather = { x: 260, y: 350, weight: 1, caught: false };
        petGo(pet, { x: 260, feet: 350, k: 0.6, face: 1, catchToy: true });
        sample("pounce", 1.4);
      }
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
        measure(petMotion(pet));
        assert.equal(mittens.length, 2);
        assert((mittens[0].x - x) * (mittens[1].x - x) < 0);
        for (const pt of mittens) check("feather", distance(pt, f), 5.01);
      }
      if (key === "k" && !neck) {
        reset(key, hat, neck); petGo(pet, petSeat("sill")); sample("walk and jump", 4);
        reset(key, hat, neck); visit("shelf", "s_jar"); petGo(pet, petHome()); sample("jump down", 2.2);
      }
      for (const knead of [false, true]) {
        reset(key, hat, neck);
        homeCat.life = beanLife("home");
        beanAction(homeCat.life, knead ? "knead" : "paw", 0);
        sample("home paw", 2.2, t => homeCat.life.now = t);
        homeCat.life = null;
      }
    }
    ctx.lineTo = lineTo; catForeleg = leg; catArm = raised; catPaw = paw; drawCat = draw;
    // Measure the actual lip in the full face transform. Independent
    // landmarks come from the kibble, rim or water ellipse in each drawing.
    const surfaces = { d_basic: [0,-21], d_double: [-14,-18], d_gold: [2,-26],
      kb_fish: [0,-16], kb_twin: [-14,-18], kb_stand: [-14,-26], kb_fountain: [-13,-14], kb_duck: [-17,-17] };
    Object.assign(surfaces,{kb_blossom:[0,-16],d_night:[2,-26],d_berry:[2,-26]});
    for(const {spot,id} of ROOM_ITEMS) if(spot==="bowl"||spot==="kbowl")assert(surfaces[id],id);
    for (const key of HEROES) for (const hat of hats) for (const neck of necks) {
      for (const [id, [dx, dy]] of Object.entries(surfaces)) {
        const sp = id.startsWith("kb") ? "kbowl" : "bowl", a = SPOT_AT[sp];
        reset(key, hat, neck); visit(sp, id); gesture = id;
        for (const t of [0.70, 2.39, 4.06]) {
          time = pet.clock = t;
          const lip = measure(petMotion(pet)).mouth;
          check("muzzle", distance(lip, { x: a.x + dx, y: a.y + dy }), 0.25);
        }
      }
    }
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
    console.log(HEROES.length * hats.size * necks.size + " coat/outfit combinations, " + count + " forelegs, longest " + maxLength.toFixed(2) + " units, max length/width " + worst.toFixed(3) + ", longest raised arm " + longestArm.toFixed(1));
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
      assert(!pet.move && !pet.fadeFrom && pet.at.sp===sp);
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
        if (!before) assert(2 * speed / (.40 * PET_S * pet.k) < (m.trot?4.3:3), "perspective speed " + name);
        const steps = m.phase / Math.PI;
        peak = Math.max(peak, (steps - prev) * n / m.travel);
        prev = steps;
      }
      if (!before) assert(m.trot ? Math.abs(peak-4)<1e-7 : peak >= 2.399 && peak <= 2.601, name + " cruise " + peak);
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
    beanAction(pet.life, "wash", 1.8); pet.life.weight = 1;
    for (const [age, pose] of [[.57, "lick"], [.96, "lick"], [1.7, "wipe"], [2.55, "blink"]]) {
      time = pet.clock = pet.life.now = 1.8 + age;
      assert(petMotion(pet)[pose] > .99, "wash " + pose);
    }
    // Observe the *painted* paw in world coordinates, including coat fit,
    // body squash, perspective, both velocity ramps and interrupted trips.
    let last, drift = 0, count = 0;
    function measure(p,index) {
      const foot=pet.move.paws[index];
      if (foot.lift || foot.unfold < 1) { last[index] = null; return; }
      assert(p.planted);
      const pos=[p.x,p.y];
      const scale = 170 / (pet.k * PET_S);
      for (const point of [last[index], [foot.wx, foot.wy]]) {
        if (!point) continue;
        const error = Math.hypot(point[0] - pos[0], point[1] - pos[1]) * scale;
        assert(error < .25, "planted drift " + error);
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
        const motion=petMotion(pet),q=petRig(pet,motion);
        Object.values(CatRig.anchors(q,motion.view).paws).forEach(measure);
      }
    }
    assert(count > 10000);
    console.log("LH LF RH RF duty", grounded.map(n => n / 10), count, "contacts checked, max drift",
      drift.toFixed(5), "px");
  }
  // Identify paw interiors after every layer. Far paws are now actual
  // working legs, shaded in depth, rather than two suppressed sprites.
  // Yield between pose batches so Node can release native canvas buffers.
  // The game clock, sample positions and pixel comparisons stay deterministic.
  async function visibility() {
    const face=catFace,hat=drawHat;
    const ref=document.createElement("canvas");ref.width=40;ref.height=36;
    const probe=ref.getContext("2d");
    let faces=0,caps=0;
    catFace=(...args)=>{faces++;face(...args);};
    drawHat=(...args)=>{caps++;hat(...args);};
    ctx.markPaw=(p,i)=>{
      ctx.save();ctx.fillStyle="rgb(1,"+(i+1)+",253)";ctx.fill(p.foot);ctx.restore();
    };
    function sample(zoom, travel = false) {
      faces=caps=0;
      const m=petMotion(pet);
      // During the gait sweep only the lowest 90px can contribute
      // a paw pixel. Clip the remaining ink, keeping the whole draw order.
      frame(()=>{
        if(travel) {
          ctx.beginPath();ctx.rect(pet.x-190/zoom,pet.fy-65/zoom,380/zoom,90/zoom);ctx.clip();
        }
        drawPetBody(pet,m);
      },pet.x,pet.fy-50*m.s/100,zoom);
      const {view,pose,points}=pet.life.bounds;
      assert.equal(faces,1);assert.equal(caps,Number(!!S.hat));
      const size=zoom*view.scale;
      const counts=[];
      for(const [i,p] of Object.values(points.paws).entries()) {
        const x=200+zoom*(p.x-pet.x),y=200+zoom*(p.y-pet.fy+.5*m.s);
        const pixels=ctx.getImageData(Math.round(x)-20,Math.round(y)-18,40,36).data;
        let n=0;
        for(let j=0;j<pixels.length;j+=4) if(pixels[j]===1&&pixels[j+1]===i+1&&pixels[j+2]===253)n++;
        // Measure solid pixels against the same ellipse, at the same
        // subpixel origin. Antialiased edge pixels never match an ink ID.
        probe.clearRect(0,0,40,36);probe.beginPath();
        probe.ellipse(20+x-Math.round(x),18+y-Math.round(y),7.45*size,5.1*size,
          (view.flip?-1:1)*pose.legs[i].angle,0,2*Math.PI);
        probe.fill();
        const raw=probe.getImageData(0,0,40,36).data;
        let area=0;
        for(let j=3;j<raw.length;j+=4) if(raw[j]===255)area++;
        counts.push(n/area);
      }
      return counts;
    }
    let frames=0,min=1;
    for(const size of [120,150,170]) for(const name of [...routes,"turn"]) for(const dressed of [false,true]) {
      await new Promise(setImmediate);
      const m=route(name,dressed);
      let pair=0,total=0,dominant=0;
      for(let i=1;pet.move===m;i++) {
        time=pet.clock=i/60;petStep(pet,1/60);
        if(m.gait) {
          const values=sample(size/(PET_S*pet.k),true);
          const visible=values.filter(f=>f>=.25).length;
          assert(visible<4,"four paw spread "+[name,size,time,values]);
          if(m.gait!==1) continue;
          if(visible===2) dominant++;
          const other=Math.max(values[0],values[3]);
          // In profile both near feet must read. Facing the camera,
          // the far forefoot passes behind the chest during its swing.
          if(m.side>.96) assert(Math.min(values[1],values[3])>=.8,"lost near pair "+[size,name,time,values]);
          assert(values[1]>.5 && other>0,"lost foot "+[size,name,time,values]);
          if(other>.48)pair++;
          total++;
          frames++;
        }
      }
      assert(total && dominant>=.8*total,"two dominant paws "+[name,dominant,total]);
      assert(total && pair>=.8*total,"two readable paws "+[name,pair,total]);
    }
    // The hat is the last layer and has no coat or neck input. Raster
    // each one once at the actual mount, then intersect its alpha with
    // every underlying ink mask. Count even one alpha byte as occlusion.
    const hats=["",...HATS.map(v=>v.id)], layers=new Map();
    let outfits=0;
    const fill=ctx.fill,stroke=ctx.stroke;
    catFace=(...args)=>{
      faces++;
      ctx.fill=function(...args) {
        ctx.save();ctx.fillStyle="rgb(1,7,253)";fill.apply(ctx,args);ctx.restore();
      };
      ctx.stroke=function(...args) {
        ctx.save();ctx.strokeStyle="rgb(1,7,253)";stroke.apply(ctx,args);ctx.restore();
      };
      face(...args);ctx.fill=fill;ctx.stroke=stroke;
    };
    ctx.markArm=(p,i)=>{
      if(i>1)return;
      ctx.save();ctx.fillStyle="rgb(1,"+(5+i)+",253)";ctx.fill(p.shape);ctx.restore();
    };
    function wardrobe(id,t,zoom) {
      const areas=sample(zoom),{view,pose,points}=pet.life.bounds;
      const raster=ctx.getImageData(0,0,400,400).data;
      const ink=Array.from({length:9},()=>[]);
      for(let i=0;i<raster.length;i+=4){
        if(raster[i]===1 && raster[i+2]===253 && raster[i+1]<=7) ink[raster[i+1]].push(i+3);
        if(raster[i]===223&&raster[i+1]===48&&raster[i+2]===69)ink[8].push(i+3);
      }
      const mount=JSON.stringify([points.hat,view.flip,view.scale,pet.x,pet.fy,zoom]);
      if(!layers.has(mount)){
        drawHat=(...args)=>{
          ctx.save();ctx.resetTransform();ctx.clearRect(0,0,400,400);ctx.restore();hat(...args);
        };
        const masks=hats.map(h=>{
          if(!h)return null;
          frame(()=>CatRig.draw(ctx,pose,{...view,outfit:{hat:h}}),pet.x,pet.fy-50*view.scale,zoom);
          const data=ctx.getImageData(0,0,400,400).data, alpha=new Uint8Array(400*400);
          let count=0;
          for(let i=3;i<data.length;i+=4)if(data[i]){count++;alpha[i>>2]=1;}
          assert(count>30,"missing hat "+h);
          return alpha;
        });
        layers.set(mount,masks);
        drawHat=hat;
      }
      const walk=id==="left"||id==="right";
      for(const [j,mask] of layers.get(mount).entries()){
        const visible=i=>{
          let n=0;
          for(const px of ink[i]) if(!mask||!mask[px>>2])n++;
          return n;
        };
        const info=[S.hero,hats[j],S.neck,id,t];
        assert(visible(7)>100 && (S.neck!=="sweater"||visible(8)>150),"face or sweater "+info);
        assert(visible(6)>4 && (walk||visible(5)>4),"hidden sleeve "+info);
        for(const i of walk?[1]:[0,1]){
          const fraction=areas[i]*visible(i+1)/ink[i+1].length;
          assert(fraction>=.8,"covered mitten "+[...info,i,fraction]);
          if(!walk)min=Math.min(min,fraction);
        }
      }
    }
    for(const key of HEROES) for(const neck of ["",...NECKS.map(v=>v.id)]) {
      await new Promise(setImmediate);
      outfits+=hats.length;
      for(const dir of ["right","left"]) {
        const m=route(dir);
        Object.assign(S,{hero:key,hat:"",neck});
        time=pet.clock=-m.t+.76;petStep(pet,time);
        wardrobe(dir,time,1.25);
      }
      for(const id of ["o_rope","o_fish","o_cactus"]) {
        reset(key,"",neck);visit("post",id);
        for(const t of [.67,.88,.98,1.20,1.30,2.15]){
          time=pet.clock=t;wardrobe(id,t,1.5);
        }
      }
    }
    delete ctx.markArm;
    assert(outfits>=1485);
    console.log(frames,"stride rasters,",outfits,"outfits, least visible scratch paw",min);
    delete ctx.markPaw;catFace=face;drawHat=hat;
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
    if (pet.life && kind === "groom") beanAction(pet.life, "wash", 1.8);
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

  async function fitGuard(before) {
    const paw = catPaw, knit = catSweater, trim = drawNeck, plume = catPlume;
    const fill = ctx.fill, stroke = ctx.stroke;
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
    let cover = 0, band = Infinity, panel = Infinity, tail = Infinity, length = 0;
    // Mark the rig's clipped cloth, painted paws and plume as well as
    // their counterparts on the board. Measure after all overdraw.
    ctx.markPaw = p => ink(() => ctx.fill(p.foot),1,[]);
    ctx.markTail = q => ink(() => ctx.fill(q.plume),3,[]);
    ctx.markKnit = () => ink(() => {
      ctx.beginPath();ctx.rect(-54,-50,108,100);ctx.fill();
    },2,[]);
    catPaw = (...args) => ink(paw,1,args);
    catSweater = (...args) => ink(knit,2,args);
    catPlume = (...args) => ink(plume,3,args);
    drawNeck = (...args) => {
      const initial = counts()[1];
      ink(trim,args[4]?5:4,args);
      if (initial) cover = Math.max(cover,1-counts()[1]/initial);
    };
    for (const key of HEROES) for (const id of ["collar","scarf","bowtie","sweater"]) {
      await new Promise(setImmediate);
      rigStart("home",id,"",key); rigFrame("home",.5);
      // The rig paints its own knit. Check the actual red cloth, and
      // compare moving Room poses to their own full-size seated garment.
      if (!before && id==="sweater") {
        const mark=ctx.markKnit;
        delete ctx.markKnit;
        rigFrame("home",.5);
        ctx.markKnit=mark;
        const pixels=ctx.getImageData(0,0,400,400).data;
        let red=0;
        for (let j=0;j<pixels.length;j+=4)
          if (pixels[j]>155 && pixels[j+1]<65 && pixels[j+2]<95 && pixels[j+3]===255) red++;
        assert(red>1000,"missing Home knit "+key+" "+red);
      }
      if (!before && id==="collar") assert(counts()[4]>0,"missing Home collar");
      frame(()=>drawCat(0,0,100,key,{still:true,wake:1,noShadow:true,neck:id}),0,-5,2.6);
      const board = counts();
      if(id==="sweater" || id==="collar") assert(board[id==="collar"?4:2]>0);
      // Use the same painter at the same scale for numerator and denominator.
      frame(()=>CatRig.draw(ctx,CatRig.reset(),{y:36,scale:1,coat:key,outfit:{neck:id}}),0,-5,2.6);
      const home=counts();
      assert(id!=="sweater" || home[2]>1000);
      assert(id!=="collar" || home[4]>0);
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
        tail = Math.min(tail,counts()[3]);
        // Retain the seven-link chain's joint and length checks on the
        // board painter. The companion now uses two cubic spans.
        const m=petMotion(pet);
        frame(()=>drawCat(0,0,100,"k",{wake:1,still:true,noShadow:true,sway:0,tailSide:m.tailSide,
          pivot:m.pivot,pivotFrom:m.pivotFrom,follow:{active:true},floorY:390}),0,0,1.7);
        tail = Math.min(tail,counts()[3]);
        let lastAngle;
        for (let j=1;j<=7;j++) {
          const angle = Math.atan2(tailY[j]-tailY[j-1],tailX[j]-tailX[j-1]);
          if (!before && j > 1) assert(Math.cos(angle-lastAngle) >= Math.cos(.861), "joint limit");
          lastAngle = angle;
          const l = Math.hypot(tailX[j]-tailX[j-1],tailY[j]-tailY[j-1]);
          const rest = Math.hypot(TAIL_UP[2*j]-TAIL_UP[2*j-2],TAIL_UP[2*j+1]-TAIL_UP[2*j-1]);
          length = Math.max(length,Math.abs(l/rest-1));
        }
      }
    }
    const hatBefore = S.hat;
    for (const hat of ["","party","wizard","santa"]) {
      S.hat = hat;
      for (const start of [1.6,3.9]) for (let i=0;i<=66;i++) {
        const pose = homeWalk(start+i/60);
        frame(()=>CatRig.draw(ctx,pose,{y:55,scale:1,coat:"k",outfit:{hat}}),0,0,2);
        assert(counts()[3]>0,"Home turn lost tail "+hat+" at "+(start+i/60));
      }
    }
    S.hat = hatBefore;
    catPaw=paw; catSweater=knit; catPlume=plume;
    delete ctx.markPaw; delete ctx.markKnit; delete ctx.markTail;
    console.log("Garment and turn coverage",{band,cover,tail,length,panel});
    if (!before) {
      assert(band>=.4 && cover<=.03 && panel>=.35,"neck or sweater fit");
      assert(tail>0 && length<=.02,"turn silhouette or length");
    }
  }

  async function rigInk(before) {
    await fitGuard(before);
    const hat=drawHat,translate=ctx.translate;
    let puff,step=0;
    // Every trim must leave the eyes and loaded toes unchanged. Compare
    // pixels with the same pose stripped, including each turn direction.
    for(const key of HEROES) for(const kind of ["walk","turn","jump","nap","stretch","knead","hop","post","groom","meal","roll","bat"]) {
      await new Promise(setImmediate);
      rigStart(kind,"","",key);
      for(const t of [.3,.69,.98,1.13,1.56,1.94,2.18]) {
        const m=rigAdvance(t),q=petRig(pet,m);
        const v={...m.view,x:200,y:320,scale:2.2,coat:key};
        const a=CatRig.anchors(q,v);
        const pixels=neck=>{
          ctx.clearRect(0,0,400,400);
          const points=CatRig.draw(ctx,q,{...v,outfit:{neck}});
          assert.deepEqual(points,a);
          const data=ctx.getImageData(0,0,400,400).data;
          for(const pt of [points.hat,points.neck,...Object.values(points.paws)])
            assert(Number.isFinite(pt.x+pt.y));
          return data;
        };
        const base=pixels("");
        for(const neck of ["collar","scarf","bowtie","sweater"]){
          const art=pixels(neck);
          for(const pt of [a.hat,...Object.values(a.paws).filter((p,i)=>i<2&&p.planted)]) {
            let diff=0;
            for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
              const n=4*((Math.round(pt.y)+j)*400+Math.round(pt.x)+k);
              if(Math.abs(art[n]-base[n])>6)diff++;
            }
            assert(diff<=3,"trim covered eye or print "+[key,kind,t,neck,diff,pt.x,pt.y]);
          }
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
      await new Promise(setImmediate);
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
    drawHat=hat;
    assert(step<12,"Santa horizontal step");
    console.log("11 coats, accessory registration and interrupted Santa peak",step);
  }
  // Sample the actual world-space mitten and head transforms across a
  // cheek wipe -> high five, a paw switch, a stretch interrupt and a boop.
  function jointTrace(hz) {
    S.calm = false;
    reset("k","santa","sweater");
    const life = homeCat.life = beanLife("home",()=>.5);
    const trace = [];
    life.next = life.left = life.right = life.blinkAt = Infinity;
    let prev, peak = 0;
    for (let i=0; i<=hz*6; i++) {
      time=i/hz;
      if (i) homeUpdate(1/hz);
      if (i===0) beanAction(life,"wash",0);
      if (time===1.7) beanReact(life,"paw",1,true);
      if (time===2.1) beanReact(life,"paw",-1,true);
      if (time===2.5) beanReact(life,"tail",1,true);
      if (time===2.9) beanReact(life,"nose",1,true);
      if (time===3.6) beanAction(life,"stretch",life.now);
      if (time===4.4) beanReact(life,"head",-1,true);
      drawHomeCat(0,0,100,time);
      const {pose,view,nx,ny}=life.bounds;
      const a=CatRig.anchors(pose,view);
      const points=[a.paws.LF,a.paws.RF,a.paws.LH,a.paws.RH].map(p=>[p.x,p.y]);
      points.push([nx,ny],[view.x+view.scale*pose.tail[12],view.y+view.scale*pose.tail[13]]);
      if (prev) points.forEach(([x,y],j)=>{
        const speed=Math.hypot(x-prev[j][0], y-prev[j][1])*hz/60;
        peak=Math.max(peak,speed);
        assert(speed<6, "joint "+j+" at "+time+" jump "+speed);
      });
      if (!(i%(hz/30))) trace.push(...points.flat());
      prev=points;
    }
    homeCat.life=null;
    return {trace,peak};
  }
  function jointGuard() {
    W=cv.width=375; homeCat.enter = 0;
    S.xmasGift=xmasYear;
    const base=jointTrace(30);
    let spread=0, peak=base.peak;
    for (const hz of [60,120]) {
      const run=jointTrace(hz);
      run.trace.forEach((v,i)=>spread=Math.max(spread,Math.abs(v-base.trace[i])));
      peak=Math.max(peak,run.peak);
    }
    assert(spread<1e-7,"joint spread "+spread);
    console.log("Interrupted paw, nose and tip peak",peak.toFixed(3),"units per 60 Hz frame, spread",spread);
  }
  function lighting(show) {
    for (const key of "kgfowbpmacz") {
      reset(key,"","");
      show(CATS[key].name, frame(()=>drawCat(0,0,332,key,{wake:1,still:true}),6,0,1));
    }
    reset("k","","");
    show("Bean  /  mirrored",frame(()=>{
      ctx.scale(-1,1);
      drawCat(0,0,332,"k",{wake:1,still:true,mirrored:true});
    },-6,0,1));
    show("Bean  /  nap",frame(()=>drawCat(0,0,354,"k",{still:true}),0,0,1));
    rigStart("walk");
    show("Bean  /  walk right",rigFrame("walk",1.04,3.25,0,0));
    rigStart("roll");
    show("Bean  /  side lie",rigFrame("roll",1.6,2.8,0,0));
    for (const [key,hat,neck] of [["k","santa","sweater"],["f","beanie","collar"],["g","wizard","scarf"]]) {
      reset(key,hat,neck);
      show(CATS[key].name+"  /  "+hat+" + "+neck,frame(()=>drawCat(0,0,334,key,{wake:1,still:true,hat,neck}),0,-6,1));
    }
    route("left");
    show("Bean  /  walk left",rigFrame("walk",1.04,3.25,0,0));
  }
  return { lighting, friedaGuard, jointGuard, rigRows, rigInk, followGuard, film, visibility, walkGuard, cadence, poses, phaseTwo, guard, timing, pixels };
}

// Assemble strips at native pixel size, with one clock per row.
async function walkSheet() {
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
  old.cadence(true); await old.visibility(true);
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

// A wall-clock minute change must not re-enable seasonal scenery halfway
// through a rate comparison. The game clock still advances on every tick.
const fixtureTime = new Date(2026, 6, 8, 12).getTime();
class FixtureDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fixtureTime])); }
  static now() { return fixtureTime; }
}

function seededRandom(seed) {
  return () => (seed = (Math.imul(1664525,seed)+1013904223) >>> 0) / 4294967296;
}
// Include the real pointer handlers, layout, and screen stacking. Simulate
// only the DOM, storage and frame delivery. No installed game data is read.
function companionGame(ref, seed = 34, suite = companionChecks, outline = false) {
  const read = file => ref ? execFileSync("git", ["show", ref + ":" + file], { encoding:"utf8", maxBuffer: 8e6 }) : fs.readFileSync(file,"utf8");
  let source = [...read("index.html").matchAll(/src="(js\/[^"]+\.js)"/g)]
    .map(m => read(m[1])).join("\n").split("/* ---------- start ---------- */")[0];
  // The fixture stops before main's asynchronous startup. Enter the same
  // ready state as a checked, empty save before exercising live frames.
  if (source.includes("let levelsReady = false, checkingSave = true;"))
    source += "\nlevelsReady = usableLevels(LEVELS); assert(levelsReady); checkingSave = false;\n";
  // Paint the exact fill contours in isolation. No sleeve, hat, shadow
  // or outline stroke can disguise a gap between two parts of the cat.
  if (outline) source=source.replace("render(frame);",`
    const {q,shape,C}=frame,[lx,lh,rx,rh]=q.ears;
    ctx.fill(bodyPath(q.body)); ctx.fill(tailPath(q.tail));
    for (const p of q.legs) if (p.visible) {
      limb(q,p); ctx.fill(p.shape); ctx.fill(p.foot);
    }
    ctx.translate(q.head.x,q.head.y); ctx.rotate(q.roll);
    catHead(ctx,lx,lh,shape.cheek,false,C.mark==="patch",rx,rh); ctx.fill();`);
  const cv = createCanvas(375,667), listeners = {};
  cv.style = {}; // resize() also positions the canvas between landscape safe areas.
  cv.addEventListener = (type, fn) => (listeners[type] ||= []).push(fn);
  const dispatch = (type,x,y) => listeners[type].forEach(fn => fn({ type, pointerId: 7, isPrimary:true, clientX:x, clientY:y }));
  const element = () => ({style:{},dataset:{},addEventListener(){}});
  const doc = { body:{appendChild(){}}, addEventListener:cv.addEventListener, getElementById:id => id==="game" ? cv : element(),
    createElement:tag => tag==="canvas" ? createCanvas(1,1) : element() };
  const win = {crypto:fixtureCrypto, Path2D, addEventListener:cv.addEventListener};
  const data = new Map();
  const storage = {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  Function("window", read("levels-data.js"))(win);
  const math = Object.create(Math);
  math.random = seededRandom(seed);
  return Function("document","window","localStorage","getComputedStyle","Math","assert","dispatch","Date","seededRandom",
    source + "\nconst requestAnimationFrame = () => {};\n" + polishChecks + "\nreturn (" + suite + ")();")(doc,win,storage,()=>({}),math,assert,dispatch,FixtureDate,seededRandom);
}

// An isolated cat on transparent ground. Test the actual ink, including
// the tip and both pairs of paws, before room props can hide a break.
async function floorGuard() {
  const w=144,h=99,board=document.createElement("canvas");
  board.width=w; board.height=h;
  const c=board.getContext("2d"),queue=new Int32Array(w*h);
  const hops=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
  function connected(q,view,where) {
    c.clearRect(0,0,w,h);
    c.save();
    c.translate(w/2,82); c.scale(.62/view.scale,.62/view.scale);
    c.translate(-view.x,-view.y);
    CatRig.draw(c,q,view);
    c.restore();
    const ink=c.getImageData(0,0,w,h).data;
    let parts=0;
    for(let i=3;i<ink.length;i+=4) {
      if(ink[i]<64) continue;
      let n=1;
      queue[0]=i; ink[i]=0;
      for(let j=0;j<n;j++)for(let d=0;d<8;d++){
        const k=queue[j]+4*hops[d];
        if(ink[k]>=64){ink[k]=0;queue[n++]=k;}
      }
      if(n>=4)parts++;
    }
    assert.equal(parts,1,"split silhouette "+where);
  }
  function setup(v,put,n=0) {
    S=freshSave();
    Object.assign(S,{hero:["k","f","o","cat-sample"][n%4],neck:n%2?"sweater":"",hat:n%3?"beanie":"",
      setup:true,sound:false,music:false,feather:true,roomView:v,calm:false});
    S.ownCats["cat-sample"]=cleanCoat({...makerStart,pattern:"Siamese",eyes:"One of each"});
    S.stars[249]=S.stars[699]=3; S.room.put=put;
    Object.assign(window,{innerWidth:390,innerHeight:844,devicePixelRatio:1}); resize();
    time=menuElapsed=fade=screenAt=roomFit=xmasYear=0;
    screen="room"; opening=overlay=press=beanPointer=roomPaused=null; decorating=false; roomFx.length=0;
    pet=newPet(); pet.until=4; roomAt=roomLayout(0);
  }
  const dragTo=(x,y)=>dragFeather(pet,roomAt.ox+x*roomAt.k,roomAt.oy+y*roomAt.k);
  const rand=seededRandom(257753), pick=a=>a[Math.floor(rand()*a.length)];
  let frames=0,peak=0,prints=0,drags=0,taps=0;
  const seen=new Set();
  // First the mixed rooms. Then visit each usable item with every
  // combination of obstacles that changes the route in its room.
  const layouts=[];
  for(let v=0;v<3;v++){
    const items=ROOM_ITEMS.filter(a=>ROOMS[v].spots.includes(a.spot));
    const active=items.filter(a=>PET_USES[a.spot]||PET_VIEWS[a.spot]);
    for(let n=0;n<60;n++){
      const put={};
      for(const sp of ROOMS[v].spots){
        const ids=items.filter(a=>a.spot===sp);
        if(ids.length && n && (n%3||rand()<.55)) put[sp]=ids[n%ids.length].id;
      }
      const test=active[n-1];
      if(test)put[test.spot]=test.id;
      layouts.push({v,put,test,n,steps:600});
    }
    const room=ROOMS[v], obstacles=[["post","bed"],["ktable"],["gpond"]][v];
    const item=sp=>items.find(a=>a.spot===sp);
    for(const test of active) {
      const others=obstacles.filter(sp=>sp!==test.spot);
      for(let mask=0;mask<1<<others.length;mask++){
        const put={[test.spot]:test.id};
        others.forEach((sp,i)=>{if(mask>>i&1)put[sp]=item(sp).id;});
        layouts.push({v,put,test,n:layouts.length,steps:330});
      }
    }
    for(const style of room.styles){
      const put=Object.fromEntries(room.pieces.map((sp,i)=>[sp,style.put[i]]));
      layouts.push({v,put,n:layouts.length,steps:330});
    }
  }
  for(const set of ROOM_SETS){
    const put=Object.fromEntries(set.ids.map(id=>[roomItem(id).spot,id]));
    layouts.push({v:0,put,n:layouts.length,steps:330});
  }
  // Keep the seeded gestures independent of layout enumeration.
  layouts.sort((a,b)=>b.steps-a.steps);
  for(const {v,put,test,n,steps} of layouts){
    await new Promise(setImmediate);
    for(const id of Object.values(put))seen.add(id);
    setup(v,put,n);
    if(test)petVisit(test.spot);
    let prev={},pressEnd=0,next=test?330:1;
    for(let i=1;i<=steps;i++){
      if(i>=next){
        const sp=pick(petSpots()),roll=rand();
        if(roll<.26){
          beanReact(pet.life,pick(["head","paw","tail","belly","back"]),1);petCat(true);taps++;
        } else if(roll<.65){press={};pressEnd=i+Math.floor(30+rand()*88);drags++;}
        else if(sp){petVisit(sp);taps++;}
        next=i+Math.floor(24+rand()*196);
      }
      if(i===pressEnd)press=null;
      if(press)dragTo(pet.x+Math.sin(i*.056)*95,pressEnd-i<12?rand()*350:350+28*Math.sin(.037*i));
      time=i/60;roomUpdate(1/60);
      const m=petMotion(pet),q=petRig(pet,m),view=m.view;
      const paws=CatRig.anchors(q,view).paws;
      if(q.kind==="groom"&&m.groom){pet.washPose=q;pet.washAt=pet.clock;}
      const where=[v,n,i,pet.at?.sp,q.kind].join("/");
      connected(q,view,where);
      for(const [foot,b] of Object.entries(paws)){
        const a=prev[foot],s=view.scale;
        const d=a?Math.hypot(b.x-a.x,b.y-a.y):0;
        peak=Math.max(peak,d);
        // At 60 Hz even a dive from the shelf travels less than
        // a mitten width per sample. Lock stance on the support.
        assert(d<=16,"paw speed "+[where,foot,d]);
        const link=foot[1]==="F"?16:18;
        assert(Math.hypot(b.x-b.socket.x,b.y-b.socket.y)<2*link*s,where+" span");
        for(const end of [b,b.socket])assert(Math.abs(Math.hypot(end.x-b.joint.x,end.y-b.joint.y)/s-link)<.001,where+" link");
        const floor=pet.move?.paws && m.gait;
        let anchor=null;
        if(foot[1]==="F" && b.planted && !floor && view.targets[foot]){
          if(m.scratch)anchor=petPostPoint(pet.at.id,foot==="LF"?1:-1,m.rake,m.postAngle);
          else if(m.nudge)anchor=m.shelf.point;
          else if(m.bat||m.trap)anchor=m.toy.point;
          else if(m.bow) {
            const far=foot==="LF",age=m.matTime-(far?0:PET_RAKE),u=age%(2*PET_RAKE);
            const pull=age>=0&&m.matTime<pet.at.plan.pulls*PET_RAKE?
              petEase(u/PET_MAT_PULL)*petEase((PET_RAKE-u)/(PET_RAKE-PET_MAT_PULL)):0;
            anchor={x:Math.min(RW-13,Math.max(13,pet.x+pet.face*s*matPrintX(far,pull))),
              y:Math.min(RH-4,pet.fy+s*matPrintY(far))-6*s};
          }
        }
        if(anchor)assert(Math.hypot(anchor.x-b.x,anchor.y-b.y)<.01,where+" grip "+foot);
        b.support=anchor?"grip":floor?"floor":"seat";
        b.u=b.x-(floor?0:m.swing); b.v=b.y-(floor?0:m.drop);
        if(a?.planted&&b.planted&&!anchor&&a.support===b.support){
          assert(Math.hypot(b.u-a.u,b.v-a.v)<.01,where+" slide "+foot);prints++;
        }
      }
      prev=paws;frames++;
    }
  }
  assert(frames>=30*60*60);
  for(const it of ROOM_ITEMS)assert(seen.has(it.id),it.id);
  console.log(layouts.length,"layouts",frames,"silhouettes",seen.size,"items",prints,"stance pairs",taps,"taps",drags,"drags, peak",peak);
}

function companionChecks() {
  function init(where, w=375, h=667, dpr=1) {
    S = freshSave();
    Object.assign(S,{setup:true,hero:"k",hat:"",neck:"",music:false,sound:false,calm:false,xmasGift:xmasYear});
    S.gift.waiting = 0; S.room.put = {};
    screen = where; time = menuElapsed = screenAt = fade = 0;
    opening = overlay = press = pet = roomPaused = null;
    myCatFresh = true; tryOn = null; wiggleT = -9; homeCat.enter = -1; homeCat.neck = {}; homeCat.soundAt = -9;
    roomFx.length = 0;
    Object.assign(window, {innerWidth:w,innerHeight:h,devicePixelRatio:dpr});
    resize(); step(.5); render();
    return where === "home" ? homeCat.life : where === "room" ? pet.life : portraitLife;
  }
  function step(t) {
    while (t > time + 1e-9) {
      const dt = Math.min(t-time, 1/60);
      time += dt; update(dt);
    }
  }
  const zones = ["head","nose","belly","paw","tail"];
  function point(b,zone) {
    const h = b.bounds;
    if (zone === "nose") return [h.nx,h.ny];
    if (b.scene!=="room" && h.view) {
      const v=h.view,q=h.pose;
      const [u,w] = zone==="head" ? [q.head.x+9,q.head.y-10] :
        zone==="tail" ? q.tail.slice(12) : zone==="paw" ? [q.legs[0].x,q.legs[0].y] : [0,-16];
      return [v.x+u*v.scale,v.y+w*v.scale];
    }
    if (zone === "head") return [h.hx + 12*h.unit, h.hy - 12*h.unit];
    if (b.scene==="room") {
      const v=h.view, d=v.flip?-1:1, q=h.pose;
      const pt=zone==="paw" ? h.points.paws[v.flip?"LF":"RF"] :
        zone==="tail" ? {x:v.x+d*q.tail[12]*v.scale,y:v.y+q.tail[13]*v.scale} :
        {x:v.x,y:v.y-16*v.scale};
      return [h.ox+h.k*pt.x,h.oy+h.k*pt.y];
    }
    const [x,y] = zone==="belly" ? [0,21] : zone==="paw" ? [-11,35] : h.plume.slice(12,14);
    return [h.x+h.a*x+h.c*y,h.y+h.b*x+h.d*y];
  }
  function tap(b,zone) {
    const xy = point(b,zone);
    dispatch("pointerdown",...xy); dispatch("pointerup",...xy);
  }
  function hits() {
    let count = 0;
    for (const [w,h,dpr] of [[375,667,1],[667,375,2]]) for (const where of ["home","room","mycat"]) {
      for (const zone of zones) {
        const b = init(where,w,h,dpr);
        tap(b,zone);
        const id = where+" "+w+" "+zone;
        assert.equal(b.reaction?.zone,zone,id);
        step(.76); render();
        const q = beanOffsets(b);
        assert(({head:q.smile,nose:q.blink,belly:q.pawL+q.pawR,paw:q.pawL,tail:beanTail(b,0,false)})[zone] > .05,id+" missing acting");
        assert(!overlay && screen===where && !pet?.feather,id);
        count++;
      }
      const b = init(where,w,h,dpr), [x,y] = point(b,"head");
      dispatch("pointerdown",x,y); step(.7); render();
      dispatch("pointermove",...point(b,"tail")); step(.93); render();
      assert.equal(b.reaction.zone,"tail",where+" stroke");
      assert(!pet?.feather);
      dispatch("pointercancel",x,y); assert(!b.held && !press);
    }
    const b = init("home"); S.gift.waiting = 1; render(); tap(b,"head");
    assert(!overlay && b.reaction && S.gift.waiting===1,"pet with a gift waiting");
    homeUI.today.onTap(); render();
    buttons.find(b=>b.label==="Open gift").onTap();
    assert(overlay.kind==="gift" && !S.gift.waiting,"gift in Today");
    init("mycat"); catTab="outfits"; render();
    const row = myRows.outfits;
    dispatch("pointerdown",row.x+100,row.y+10); dispatch("pointermove",row.x+30,row.y+10);
    assert(rowDrag && !portraitLife.reaction); dispatch("pointerup",row.x+30,row.y+10);
    render();
    dispatch("pointerdown",row.x+105,row.y+12); dispatch("pointerup",row.x+105,row.y+12);
    assert((tryOn || S.hat) && !portraitLife.reaction,"outfit preview priority");
    const roomLife = init("room");
    decorating=true; render(); tap(roomLife,"head");
    assert(!roomLife.reaction && !pet.feather,"decorating priority");
    decorating=false;
    init("room");
    dispatch("pointerdown",roomAt.ox+12,roomAt.oy+16); dispatch("pointermove",roomAt.ox+48,roomAt.oy+20);
    assert(pet.feather && !pet.life.reaction,"play outside Bean");
    dispatch("pointercancel",0,0);
    const life=init("room");
    S.room.own.push("p_bean");
    for (let i=0;i<7;i++) {
      step(.5+i*.11); render(); tap(life,"head");
      if (i===1) assert.equal(life.mood,"affectionate");
      if (i===2) assert.equal(life.mood,"surprised");
    }
    step(1.52);
    assert.equal(life.mood,"playful"); assert.equal(pet.pets,7);
    console.log(count+" zone taps and six head-to-tail strokes, seven taps, gift, rows, preview, decorating and feather priority pass");
  }
  function roomIdle() {
    for (const [view,put] of [[0,{toy:"y_yarn",post:"o_rope",view:"v_rain"}],
      [1,{kbowl:"kb_fountain"}],[2,{gtoy:"gy_butterfly"}]]) {
      init("room");
      S.roomView=view; S.room.put=put; pet=newPet();
      const b=pet.life, seen={};
      let visits=0, last;
      for (let i=0;i<6000;i++) {
        time+=1/30; roomUpdate(1/30);
        assert(!b.action || (!pet.move && !pet.at && !b.reaction && !pet.feather),"idle lock");
        if (pet.move && pet.move!==last && pet.last && b.now+18-1/30 <= pet.visits[pet.last]+1e-7) {
          assert(!seen[pet.last] || b.now-seen[pet.last]>=18-1e-7,"repeat room visit");
          seen[pet.last]=b.now; visits++;
        }
        last=pet.move;
      }
      assert(visits>1 && b.requests===2,"room "+view+" visits "+visits+" requests "+b.requests);
      assert(!pet.pets,"automatic discovery");
    }
  }
  function schedule(hz,calm) {
    S.calm = calm;
    let seed = 74892;
    const b = beanLife("room", () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const events = [], seen = {}, moods = new Set(), kinds = new Set();
    let last = -10, previous, doubles=0, invites=0;
    for (let i=1; i<=600*hz; i++) {
      beanAdvance(b,1/hz);
      if (i%(hz/30)) continue;
      moods.add(b.mood);
      const a = b.action;
      if (a && a !== previous) {
        assert(a.at >= last + .99,"overlap or missing rest");
        assert(a.at >= (seen[a.name] || 0),a.name+" cooldown");
        seen[a.name] = a.end + BEAN_ACTIONS[a.name][1]; last = a.end;
        if (a.name === "invite") {
          if (!invites) assert(a.at>=20 && a.at<=40);
          invites++;
        }
        events.push([a.name,a.at,a.end,b.mood]); kinds.add(a.name);
      }
      previous = a;
      if (b.closedAt===i/hz && b.blink==="double") {
        doubles++; events.push(["double",b.closedAt]);
      }
      if (calm) {
        const o={}; beanPose(b,o);
        assert(!o.hop && !o.lean && !o.contact && !o.stretch && !o.shift && !o.kneadL && !o.tailWag);
      }
    }
    assert.equal(invites,2);
    assert(doubles && moods.size===7);
    if (!calm) assert.equal(kinds.size,BEAN_KEYS.length-1);   // scratching her cushion belongs to Home
    return {events,doubles};
  }
  function trace(hz,calm) {
    S.calm = calm;
    const b = beanLife("home",()=>.44), samples=[], moods=new Set();
    let prev, jump=0, blend=0;
    b.next = b.blinkAt = b.left = b.right = Infinity;
    for (let i=0; i<=hz*12; i++) {
      if (i) beanAdvance(b,1/hz);
      const t=i/hz;
      if (Number.isInteger(t) && t<7) beanMood(b,BEAN_FEELINGS[t],t,8);
      if (t===7 || t===7.2 || t===7.4 || t===7.6 || t===7.8) {
        const zone=zones[Math.round((t-7)*5)];
        const old = {...beanOffsets(b)};
        beanReact(b,zone,1,true);
        assert.deepEqual(beanOffsets(b),old, "interrupt discontinuity");
      }
      if (t===8.5 || t===8.6 || t===8.7) beanReact(b,"head",-1);
      if (t===9.5) assert.equal(b.mood,"playful");
      if (t===10) beanTrack(b,1,-1);
      if (t===11) beanTrack(b,0,0);
      const o = {}; beanPose(b,o); moods.add(b.mood);
      if (t===10.1) assert(o.look>.69 && o.look<.75 && o.headLook>.54 && o.headLook<.59);
      if (calm) assert(!o.hop && !o.lean && !o.shift && !o.contact && !o.tuck);
      const v=[o.nod,o.shift,35*o.lean,25*o.tilt,10*o.earL,10*o.earR,7*o.blink,5*o.pupil,
        o.hop,19*(o.contact?.[1]?.amount||0),o.look,o.headLook,o.nose,o.tailWag?.(.12)||0];
      if (prev) for (let j=0;j<v.length;j++) {
        const delta=Math.abs(prev[j]-v[j])*hz/60;
        if (t<7) blend=Math.max(blend,delta);
        jump=Math.max(jump,delta);
      }
      prev=v;
      if (!(i%(hz/30))) samples.push(...v);
    }
    assert.equal(moods.size,8);
    assert(blend < 1.7 && jump < 4.2, "joint speed "+blend+" / "+jump);
    return {samples,jump,blend};
  }
  function guard() {
    let spread=0, peak=0, mood=0;
    for (const calm of [false,true]) {
      const base=schedule(30,calm), pose=trace(30,calm);
      for (const hz of [60,120]) {
        assert.deepEqual(schedule(hz,calm),base);
        const run=trace(hz,calm);
        peak=Math.max(peak,run.jump); mood=Math.max(mood,run.blend);
        run.samples.forEach((x,i)=>spread=Math.max(spread,Math.abs(x-pose.samples[i])));
      }
      console.log(calm?"Calm":"Normal",base.events.length-base.doubles,"actions,",base.doubles,"double blinks / 600s");
    }
    assert(spread<1e-7,"refresh spread "+spread);
    console.log("Peak mood / reaction change per 60 Hz frame",mood.toFixed(3),peak.toFixed(3),"rate spread",spread);
    S.calm=false;
    const b=beanLife("home",()=>.5);
    beanAdvance(b,90); assert.equal(b.sleep,1);
    beanInput(b); beanReact(b,"head",1); beanAdvance(b,.7); assert.equal(b.sleep,0);
    hits(); roomIdle();
    if (ctx.getImageData) pickerVisibility();
    itemExits();
  }
  // Interrupt each responsive prop at maximum load, including during a
  // room pause. Both the prop and the pose should ease out of that sample.
  function itemExits() {
    const cases = [
      ["y_plume", .86, m => m.toy?.flex || 0],
      ["gy_bubbles", .79, m => m.toy?.pop || 0],
      ["c_sun", .81, m => m.sunPress],
      ["kb_duck", .83, m => m.duck],
      ["gm_nest", .69, m => m.swing],
    ];
    for (const [id,age,load] of cases) for (const exit of ["tap","feather","leave","decorate","calm"]) {
      decorating = false; roomFit = 0;
      init("room");
      const {spot} = roomItem(id);
      S.stars[249] = S.stars[699] = 3;
      S.roomView = roomOfSpot(spot);
      S.room.put[spot] = id;
      pet = newPet(); pet.rest = 0;
      petArrive(pet, petSeat(spot));
      step(time + age); render();
      const before = load(petMotion(pet)), info = id + " " + exit;
      assert(Math.abs(before) > .5, info + " missing contact");
      if (exit === "tap") petCat();
      if (exit === "feather") dragFeather(pet, 140, 180);
      if (exit === "leave") { roomLeave(); time += 12; roomUpdate(0); }
      if (exit === "decorate") { decorating = true; petPlace(pet); }
      if (exit === "calm") S.calm = true;
      else {
        assert(Math.abs(load(petMotion(pet)) - before) < 1e-7, info + " snapped");
        step(time + PET_BLEND / 2);
        assert(Math.abs(load(petMotion(pet)) / before - .5) < .001, info + " did not ease");
      }
      step(time + .4); render();
      const m = petMotion(pet);
      assert(!load(m) && !m.bat && !m.trap && !m.lap && !m.knead, info + " stuck");
    }
    console.log("Five room interactions release on tap, feather, leave, decorate and Calm");
  }
  // ----- Room picker visibility (audit 11) -----
  function pickerVisibility() {
    init("room");
    S.stars[249]=S.stars[699]=3; roomFit=1;
    const drawPet=drawRoomPet, pixels=()=>ctx.getImageData(0,0,W,H).data;
    let worst=1, cases=0, peakStep=0;
    for (const {spot,id,price,secret} of ROOM_ITEMS) {
      if (!price || secret || isPiece(spot)) continue;
      S.roomView=roomOfSpot(spot);
      for (const x of PET_SPOTS) for (const calm of [false,true]) {
        S.calm=calm; pet=newPet(); pet.x=x;
        // Stage an overlap even in Calm, which normally goes straight to the
        // decorating corner before the picker accepts a tap.
        pet.aside=calm;
        openPicker(spot); pickThing(spot,id); step(time+.4);
        render(); const actual=pixels();
        drawRoomPet=()=>{};
        render(); const clear=pixels();
        drawRoomPet=drawPet;
        // Rasterize the item alone. Transparent edges and lamp glows
        // can show some of Bean even when drawn entirely in front.
        const {ox,oy,k}=roomAt;
        ctx.clearRect(0,0,W,H); ctx.save(); ctx.translate(ox,oy); ctx.scale(k,k);
        clipRoom(); drawThing(spot,id,petMotion(pet)); ctx.restore();
        const mask=pixels();
        let ink=0, visible=0;
        for (let i=0;i<mask.length;i+=4) {
          const a=mask[i+3];
          if (!a) continue;
          ink+=a;
          const delta=Math.max(Math.abs(clear[i]-actual[i]),Math.abs(clear[i+1]-actual[i+1]),Math.abs(clear[i+2]-actual[i+2]));
          if (delta<=3+.35*(255-a)) visible+=a;
        }
        assert(ink && visible>=.8*ink, [id,x,calm,visible/ink].join(" "));
        worst=Math.min(worst,visible/ink); cases++;
        closePicker();
        assert(!roomTry && !roomPut(spot) && (!calm || (!pet.move && pet.x===x && pet.fy===PET_FEET)));
        if (calm && id==="kt_round" && x===180) {
          // Compare the same forehead pixel above the table, including
          // restoration on both dismissal and purchase.
          const h=pet.life.bounds;
          const i=4*(Math.round(h.hy-14*h.unit)*W+Math.round(h.hx+9*h.unit));
          render(); const full=pixels()[i];
          assert(Math.abs(full-clear[i])>100);
          assert(Math.abs((actual[i]-clear[i])/(full-clear[i])-.35)<.02);
          S.coins=price; openPicker(spot); pickThing(spot,"kt_square"); step(time+.2);
          pickThing(spot,id); render();
          assert(Math.abs(pixels()[i]-actual[i])<=3,"swapping tables restarted the fade");
          pickThing(spot,id); buyYes();
          render();
          assert(Math.abs(pixels()[i]-full)<=3,"purchase left Bean faded");
          assert.equal(roomPut(spot),id);
          closePicker(); skipReward(); S.room.put={}; S.room.own=[];
        }
      }
    }
    for (const hz of [30,60,120]) {
      S.calm=false; S.roomView=0; pet=newPet();
      for (let i=0;i<=5*hz;i++) {
        const {x,fy}=pet;
        if (!i) openPicker("bed");
        if (i===.3*hz) pickThing("bed","b_box");
        if (i===hz) { openPicker("lamp"); pickThing("lamp","m_round"); }
        if (i===1.5*hz) closePicker();
        time+=1/hz; roomUpdate(1/hz);
        if (i%(hz/10)===0) render();
        peakStep=Math.max(peakStep,Math.hypot(pet.x-x,pet.fy-fy)*hz/60);
      }
      assert(!pet.move && pet.x===petAside(curRoom()).x && peakStep<2.2);
    }
    console.log(cases,"picker previews, minimum visible",worst,"peak walk step per 60 Hz frame",peakStep);
  }
  // ----- End room picker visibility -----
  function study(before, cell) {
    const b = init("home"), {cx,catY,cs} = homeStage();
    function snap(row,col,n,label,x=cx,y=catY,s=cs) {
      render();
      cell(row,col,n,label,cv,x,y,s);
    }
    for (let i=0; i<60; i++) {
      step(.5+i/2);
      snap(2*Math.floor(i/12)+(before?0:1),i%12,12,time.toFixed(1)+"s");
    }
    if (before) return;
    Object.keys(BEAN_MOODS).forEach((name,i) => {
      const life=init("home");
      beanMood(life,name,0,6);
      snap(10,i,8,name);
    });
    const times = [[0,.1,.25,.6,1.42,1.9],[0,.1,.18,.27,.4,.62],[0,.15,.34,.49,.68,1],
      [0,.16,.28,.47,.72,1],[0,.18,.4,.61,.78,1.1],[0,.25,.5,.75,1,1.25],[0,.18,.3,.48,.74,1.06]];
    times.forEach((steps,i) => {
      const life=init("home");
      const [x,y]=point(life,"head");
      steps.forEach((age,j) => {
        if (i===6 && j===1) { step(.62); tap(life,"head"); }
        if (i===6 && j===2) { step(.74); tap(life,"head"); }
        step(.5+age);
        snap(11+i,j,6,"+"+age.toFixed(2)+(i===6?"   "+life.mood:""));
        if (i===5) {
          if (!j) dispatch("pointerdown",x,y);
          dispatch("pointermove",x+(j<2?90:-110),y+(j<2?-40:66));
          if (j===5) dispatch("pointercancel",x,y);
        } else if (!j) tap(life,zones[i] || "head");
      });
    });
    const sleepy=init("home");
    [sleepy.nap-2,sleepy.nap+.75,sleepy.nap+2,sleepy.nap+2.21,sleepy.nap+2.41,sleepy.nap+2.8].forEach((t,i)=>{
      step(t); snap(18,i,6,t.toFixed(2)+"s");
      if (i===2) tap(sleepy,"head");
    });
    for (const where of ["mycat","room"]) {
      const life=init(where);
      S.hat="santa"; S.neck="sweater"; render();
      const h=life.bounds, x=h.x, y=h.y, size=h.unit*100;
      [0,.12,.23,.43,.73,1.04].forEach((age,j)=>{
        step(.5+age);
        snap(where==="mycat"?19:20,j,6,"+"+age.toFixed(2),x,y,size*1.08);
        if (!j) tap(life,where==="mycat"?"head":"paw");
      });
    }
    for (const [i,name] of ["wash","stretch","knead","yawn","invite"].entries()) {
      const life=init("home");
      life.blinkAt=Infinity; life.requests=2;
      beanAction(life,name,.5);
      for (let j=0;j<12;j++) {
        const t=BEAN_ACTIONS[name][0]*j/11/life.action.rate;
        step(.5+t); snap(21+i,j,12,"+"+t.toFixed(2));
      }
    }
  }
  // QA-REPORT.md uses elapsed time after init's 500 ms warmup. Each case
  // owns its companionGame, including RNG, input listeners and spring history.
  function animScene(kind, hz = 60, neck = "", reverse = false) {
    const change = ["wizard","remove","scarf"].includes(kind);
    const home = ["calm","homeHop","purr"].includes(kind);
    const b = init(home ? "home" : change || kind === "hop" ? "mycat" : "room");
    toastMsg = null; xmasYear = 0; calendarMinute = Math.floor(Date.now()/60000);
    S.calm = kind === "calm";
    S.hat = change ? "santa" : home || kind === "hop" ? "wizard" : "";
    S.neck = change ? "sweater" : home || kind === "hop" ? "scarf" : neck;
    if (pet) pet.until = Infinity;
    if (kind === "scratch" || kind === "postTap") {
      S.room.put.post = "o_rope"; petArrive(pet, petSeat("post")); pet.rest = 0;
    }
    if (kind === "sill" || kind === "flight") {
      const mark = petFoot("sill");
      Object.assign(pet,mark,{fy:mark.feet}); petGo(pet,petSeat("sill"));
    }
    if (kind === "turn") petGo(pet,petSeat("shelf"));
    if (kind === "knead") beanAction(b,"knead",b.now);
    if (kind === "walk") {
      const face = reverse ? -1 : 1;
      Object.assign(pet,{x:reverse ? 280 : 80,fy:395,k:150/236,face});
      petGo(pet,{x:360-pet.x,feet:395,k:pet.k,face});
    }
    render();
    if (change) {
      S.hats = ["santa","wizard"]; S.necks = ["sweater","scarf"];
      pickWear(kind === "scarf" ? "neck" : "hat", kind === "remove" ? "santa" : kind);
    }
    const hop = kind === "homeHop" || kind === "hop";
    if (hop || kind === "purr") tap(b,"head");
    function tick(i, draw = true) {
      time = .5 + i/hz; update(1/hz);
      const t = i/hz;
      const touch = kind === "calm" && t === 75.25 || kind === "postTap" && t === .8 ||
        kind === "flight" && t === .6 || hop && (i === Math.round(.15*hz) || t === .3);
      if (draw || touch) render();
      if (touch) tap(b,"head");
    }
    return { b, tick, cv };
  }
  function animMeasure(kind, hz, neck, reverse) {
    const {b,tick} = animScene(kind,hz,neck,reverse);
    const h = b.bounds, samples = [];
    const {ox,oy,k} = roomAt;
    const paws = [], paw = catPaw;
    let mark = "";
    catPaw = (C,paint,x,y,...rest) => {
      const m = ctx.getTransform();
      paws.push([m.e+m.a*x+m.c*y, m.f+m.b*x+m.d*y, Math.hypot(m.a,m.b)]);
      paw(C,mark ? {...paint,paw:mark,socks:mark} : paint,x,y,...rest);
    };
    function isolated() {
      ctx.clearRect(0,0,W,H);
      ctx.save(); ctx.translate(ox,oy); ctx.scale(k,k);
      paws.length = 0;
      drawPetBody(pet,petMotion(pet));
      for (const f of ["LF","RF"]) {
        const pt=h.points.paws[f];
        paws.push([ox+k*pt.x,oy+k*pt.y,h.unit]);
      }
      ctx.restore();
    }
    if (kind === "calm") {
      b.nap=73.8; // Cross the boundary on the same tick, independent of the session seed.
      for (let i=1; i<=76*hz; i++) {
        tick(i,i>=73*hz);
        if (i<73*hz) continue;
        assert.equal(h.wake, Number(i/hz<73.3 || i/hz>75.25));
        assert.equal(beanHit(b,...point(b,"head"))?.zone,"head");
        assert.equal(beanHit(b,...point(b,"nose"))?.zone,"nose");
        assert.equal(beanHit(b,...point(b,"tail"))?.zone,"tail");
        assert(!h.pose.height && !h.pose.root && !homeCat.fx.length);
        if (i/hz===75.25) assert.equal(b.reaction?.zone,"head");
        samples.push(h.wake);
      }
    } else if (kind === "postTap" || kind === "flight") {
      const stamp = particle;
      particle = (type,x,y,size,...rest) => {
        if (type==="heart") samples.push(h.top-oy-k*(y+size/2));
        stamp(type,x,y,size,...rest);
      };
      for (let i=1; i<=1.75*hz; i++) {
        tick(i);
        if (i/hz===(kind==="postTap" ? .8 : .6)) {
          assert.equal(roomFx.length,3,kind+" "+JSON.stringify([point(b,"head"),b.reaction?.zone,pet.last,pet.motion.box.x,pet.motion.box.y]));
          for (const f of roomFx) assert(oy+k*(f.y+11)<h.top);
        }
      }
      assert(samples.length>=2*hz && Math.min(...samples)>2,"heart over head");
    } else if (kind === "scratch") {
      petShadow = drawPetRakes = () => {};
      for (let i=1; i<=5.2*hz; i++) {
        tick(i,false);
        const age = i/hz % 2.6;
        if (age<.2 || age>.6 && age<2.2) continue;
        isolated();
        // Flood the actual alpha silhouette from the face. A detached
        // mitten fails even if its centre still hits the post perfectly.
        const w=190, data=ctx.getImageData(65,270,w,170).data;
        const index = (x,y) => Math.round(x)-65+w*(Math.round(y)-270);
        const seen = new Uint8Array(w*170), stack=[index(h.hx,h.hy)];
        while (stack.length) {
          const j=stack.pop();
          if (seen[j] || !(data[4*j+3]>=128)) continue;
          seen[j]=1;
          stack.push(j-w-1,j-w,j-w+1,j-1,j+1,j+w-1,j+w,j+w+1);
        }
        assert(paws.length>=2);
        for (const pt of paws.slice(-2)) assert(seen[index(...pt)],"detached "+neck+" paw at "+i/hz);
        samples.push(i);
      }
    } else if (kind === "turn") {
      petShadow=()=>{};
      for (let i=1;i<=.46*hz;i++) {
        tick(i,false); isolated();
        const data=ctx.getImageData(0,400,W,160).data;
        let j=data.length-1;
        while (j>0 && data[j]<128) j-=4;
        assert(j>0,"missing turn");
        samples.push(oy+k*RH-(400+Math.floor(j/(4*W))+1));
      }
      assert(samples.length>.4*hz && Math.min(...samples)>1,"plume clipped by room");
    } else if (kind === "knead" || kind === "sill") {
      const sill=kind==="sill";
      let prints, lift=0, drift=0;
      for (let i=1;i<=1.4*hz;i++) {
        tick(i,false);
        if (i/hz<(sill ? 1.06 : .4)) continue;
        isolated();
        const pair=paws.slice(-2);
        assert.equal(pair.length,2);
        if (!sill) {
          const load=pet.options.kneadL;
          const [x]=pair[load>0 ? 1 : 0];
          samples.push([Math.sign(load),x]);
        } else {
          prints ||= pair;
          for (let d=0;d<2;d++) {
            const dx=pair[d][0]-prints[d][0], dy=pair[d][1]-prints[d][1];
            if (i/hz<=1.2) drift=Math.max(drift,Math.hypot(dx,dy));
            else lift=Math.max(lift,-dy);
          }
        }
      }
      if (sill) {
        assert(drift<.05 && lift>1.5,"landing slide or no gather lift "+[drift,lift]);
        return {drift,lift};
      }
    } else if (kind==="walk") {
      // No separate far-leg reveal mask. Check the actual opaque skin
      // area through each gather, plus the full-sized paw anchors.
      let peak=0,last=0;
      petShadow=()=>{};
      for (let i=1;i<=4*hz;i++) {
        tick(i,false);
        if (!pet.move?.gait || pet.move.gait===1) { last=0; continue; }
        isolated();
        assert(h.unit>=1.49*k);
        const data=ctx.getImageData(0,0,W,H).data;
        let area=0;
        for(let j=3;j<data.length;j+=4) if(data[j]>=128)area++;
        if(last)peak=Math.max(peak,Math.abs(area/last-1));
        last=area;samples.push(area);
      }
      assert(samples.length && peak<.052,"skin area step "+peak);
      return peak;
    } else if (kind==="hop" || kind==="homeHop") {
      const mount=catMount, draw=paintPortrait;
      let count=0, follow;
      catMount=(q,...rest)=>{ if(q===b.follow) count++; mount(q,...rest); };
      paintPortrait=(life,q,...args)=>{ follow=q.follow; draw(life,q,...args); };
      for (let i=1;i<=1.3*hz;i++) {
        tick(i);
        assert.equal(count,i*120/hz,"spring steps");
        assert.equal(follow,b.follow);
        if (kind==="homeHop" && i/hz<.85) {
          assert(homeCat.fx.length);
          // The tall rig sends hearts up side lanes in shallow stages.
          // Check each full sprite plus a 2 px margin against the actual
          // moving silhouette, including whiskers, tail and tilted hat.
          ctx.clearRect(0,0,W,H);
          CatRig.draw(ctx,h.pose,h.view);
          const stage=homeStage();
          for (const f of homeCat.fx) {
            if (!f.lateral) assert(f.y+9<h.top,"heart over Home hop");
            assert(f.y-9>=stage.stageTop && f.y+9<=stage.stageTop+stage.stageH && f.x>=25 && f.x<=W-25);
            const ink=ctx.getImageData(Math.floor(f.x)-11,Math.floor(f.y)-11,23,23).data;
            for (let j=3;j<ink.length;j+=4) assert(!ink[j],"heart touches cat");
          }
        }
        samples.push([follow.hat,follow.neck]);
        if (i/hz===.5) {
          const state=JSON.stringify(follow); render();
          assert.equal(JSON.stringify(follow),state,"spring changed on repaint");
        }
      }
      S.calm=true; tick(Math.floor(1.3*hz)+1);
      assert(!follow && !b.follow.ready && !b.follow.hat && !b.follow.neck && b.follow.speed.every(v=>!v));
    } else if (kind==="purr") {
      let prev=0, cycles=0;
      for (let i=1;i<=hz;i++) {
        tick(i);
        const v=purrShift(b.now-b.purrAt);
        if (i<hz && prev<=0 && v>0) cycles++;
        prev=v;
        if (i%(hz/30)===0) samples.push(h.nx);
      }
      assert.equal(cycles,7,"aliased purr at "+hz);
    } else {
      const head=catFace, draw=paintPortrait;
      let faces,bodies,active;
      paintPortrait=(...args)=>{ active=true; bodies++; draw(...args); active=false; };
      catFace=(c,...args)=>{ if(active) { faces++; assert.equal(c.globalAlpha,1); } head(c,...args); };
      for(let i=1;i<=.25*hz;i++) {
        faces=bodies=0; tick(i);
        assert.equal(faces,1,"double face"); assert.equal(bodies,1,"double body");
        samples.push(h.unit);
      }
      assert.equal(S.hat,kind==="remove" ? "" : kind==="wizard" ? kind : "santa");
      assert.equal(S.neck,kind==="scarf" ? kind : "sweater");
    }
    return samples;
  }
  // QA2 + GAME-AUDIT2. Each replay owns a fresh clock, canvas and RNG.
  // Read actual drawing transforms before the next cat reuses the rig.
  function replay(id, frames, capture, hz = 60, reverse = false) {
    const wide = id === "N2" || id === "B11L", picker = id.startsWith("B11");
    const walk = ["N1","N7","N8","N8b"].includes(id);
    let b = init(id === "N2" ? "home" : id === "N3" ? "mycat" : "room",
      wide ? 667 : picker ? 430 : 375, wide ? 375 : picker ? 932 : 667);
    toastMsg = null; xmasYear = 0; calendarMinute = Math.floor(Date.now()/60000);
    S.neck = id === "N9" ? "scarf" : picker || id === "B14" ? "" : "sweater";
    S.hat = id === "N3" ? "santa" : ["N2","N9"].includes(id) ? "wizard" : "";
    const click = (x,y) => { dispatch("pointerdown",x,y); dispatch("pointerup",x,y); };
    if (id==="N4") beanAction(b,"stretch",b.now+1.32);
    if (pet && id !== "N4") pet.until = Infinity;
    if (walk) {
      const face = reverse ? -1 : 1;
      Object.assign(pet,{x:reverse ? 280 : 80, fy:395, k:150/236, face});
      petGo(pet,{x:360-pet.x, feet:395, k:pet.k, face});
    } else if (id === "N3") {
      S.hats = ["santa","wizard"]; catTab = "outfits";
    } else if (id === "N5" || id === "N5b") {
      S.room.put.post = "o_rope"; petArrive(pet,petSeat("post")); pet.rest = 0;
    } else if (["N5c","N6","N7b"].includes(id)) {
      const sp = id === "N7b" ? "sill" : "shelf", mark = petFoot(sp), to = petSeat(sp);
      if (reverse) { to.x = 2*mark.x-to.x; mark.face = to.face = 1; }
      Object.assign(pet,mark,{fy:mark.feet}); petGo(pet,to);
    } else if (id === "B14") {
      S.room.put = {bed:"b_box",toy:"y_yarn"}; pet = newPet(); b=pet.life;
    }
    S.calm = id === "N9";
    render();
    if (id === "N2") tap(b,"head");
    let wizard;
    if (id === "N3") {
      while (!buttons.some(r => r.id === "hatwizard")) {
        const next = buttons.find(r => r.label === "More outfits");
        assert(next, "Wizard hat page"); next.onTap(); render();
      }
      const tile = buttons.find(r => r.id === "hatwizard");
      wizard = [tile.x + tile.w / 2, tile.y + tile.h / 2];
      click(...wizard);
    }
    if (id === "N9") petGo(pet,petSeat("shelf"));
    if (id === "B14") {
      // Cross an exposed sunbeam with the cat while the same finger
      // remains down. Set the path explicitly, independent of furnishings.
      Object.assign(pet,{x:59,fy:390,k:petFloor(390)/PET_S,face:1});
      petGo(pet,{x:260,feet:390,k:pet.k,face:1});
    }
    if (picker) {
      const decorate = buttons.find(r=>r.label===t("decorate"));
      click(decorate.x+100,decorate.y+23); assert(decorating);
      step(.8); openPicker("bed"); step(1.1); render();
      click(myRows.pick.x + 1.5*sheetSize().tw + 8, myRows.pick.y + 28);
      assert.equal(roomTry?.id,"b_box");
    }
    const text = label, body=drawPetBody;
    let paws = [], heads = 0, invite = false, cleared = 0;
    drawPetBody=(...args)=>{heads++;body(...args);};
    const image = ctx.drawImage;
    if (picker) ctx.drawImage = function(src,...args) {
      if (src === pickerSheet) cleared = this.globalAlpha;
      image.call(this,src,...args);
    };
    label = (str,...args) => { if (str === t("try_buy")) invite = true; text(str,...args); };
    const start = time, samples = [];
    for (let i=0; i<=frames.at(-1); i++) {
      if (i) { time=start+i/hz; update(1/hz); }
      const touch = id === "N1" && i === .45*hz ? [133.14,398.89] :
        id === "N3" && i === .1*hz ? wizard :
        id === "N5" && i === 28 ? [111,354] : id === "N5b" && i === 48 ? [120,331] :
        id === "N5c" && i === 68 ? [84,255] : id === "N7" && i === 2*hz ? [214.92,426.90] : null;
      if (!touch && !frames.includes(i)) continue;
      paws = []; heads = cleared = 0; invite = false;
      render();
      const h = b.bounds, o = h.points ? pet.options : {...h.pose,...h.view.outfit};
      if (h.points) paws=["LF","RF"].map(key=>{
        const pt=h.points.paws[key];return [h.ox+h.k*pt.x,h.oy+h.k*pt.y];
      });
      const q = {nx:h.nx, ny:h.ny, hy:h.hy, unit:h.unit, hat:o.hat, alpha:o.hatAlpha,
        blink:h.pose?.blink??o.blink, nose:h.pose?.nose??o.nose, smile:h.pose?.smile??o.smile, gait:pet?.motion.gait, stretch:Math.max(o.stretch||0,pet?.motion.stretch||0),
        heads, cleared, paws, skin:h.pose?.body, invite, height:roomAt.k*RH, x:pet?.x, fy:pet?.fy};
      // At the post, tap the mitten she is holding up, wherever it is drawn.
      if (touch) click(...(id.startsWith("N5") ? paws.find(pt=>beanHit(b,...pt)?.zone==="paw")||paws.at(-1) : id==="N1"?point(b,"head"):id==="N7"?point(b,"nose"):touch));
      if (id === "N7b" && i === .4*hz) tap(b,"nose");
      if (id === "B14") {
        const x=roomAt.ox+roomAt.k*(BEAM_X+51), y=roomAt.oy+roomAt.k*(BEAM_Y-21);
        q.cat=!!beanHit(b,x,y);
        const top=buttons.findLast(r=>(r.bean!==b || q.cat) && r.x<=x && r.x+r.w>=x && r.y<=y && r.y+r.h>=y);
        q.cat=q.cat && top?.bean===b;
        q.sun=!q.cat && top?.visit==="sun" && top.onTap===visitBoxes.sun.onTap;
        if (i===102) dispatch("pointerdown",x,y);
        if (i===102 || i===112) assert.equal(beanPointer?.visit,"sun");
        if (i===112) dispatch("pointerup",x,y);
      }
      q.zone = b.reaction?.zone; q.pets = pet?.pets || 0; q.last = pet?.last;
      if (id === "N2") {
        const stage = homeStage();
        q.hearts = homeCat.fx.length;
        q.gap = Math.min(...homeCat.fx.map(f => Math.min(f.y-9-stage.stageTop,
          stage.stageTop+stage.stageH-f.y-9, f.x-25, W-25-f.x,
          Math.max(h.top-f.y-9, Math.abs(f.x-h.hx)-.5*stage.cs-9))));
      }
      if (!frames.includes(i)) continue;
      capture?.(cv,i,q);
      if (id === "N4" && !capture) {
        const {ox,oy,k} = roomAt;
        ctx.clearRect(0,0,W,H); ctx.save(); ctx.translate(ox,oy); ctx.scale(k,k);
        drawPetBody(pet,petMotion(pet)); ctx.restore();
        const data = ctx.getImageData(0,0,W,H).data;
        q.bottom = 0; q.cut = 0;
        for (let j=4*W*450+3; j<data.length; j+=4) if (data[j]>=128) {
          q.bottom = Math.floor(j/(4*W));
          if (q.bottom >= Math.ceil(oy+k*RH)) q.cut++;
        }
      }
      if (picker && i === 15) {
        const pixels = () => ctx.getImageData(0,0,W,H).data;
        const actual = pixels(), draw = drawRoomPet;
        drawRoomPet = () => {}; render(); drawRoomPet = draw;
        const clear = pixels(), {ox,oy,k} = roomAt;
        ctx.clearRect(0,0,W,H); ctx.save(); ctx.translate(ox,oy); ctx.scale(k,k);
        drawThing("bed","b_box",petMotion(pet)); ctx.restore();
        const mask = pixels();
        let ink = 0, visible = 0;
        for (let j=0; j<mask.length; j+=4) if (mask[j+3] >= 250) {
          ink++;
          if ([0,1,2].every(c=>Math.abs(actual[j+c]-clear[j+c])<=5)) visible++;
        }
        q.ink = ink; q.visible = visible/ink;
      }
      samples.push(q);
    }
    return samples;
  }
  function visitCancel() {
    for (const mode of ["drag","cancel","resize","overlay","room","removed","changed"]) {
      init("room"); S.room.put.toy = "y_yarn"; render();
      const r = buttons.find(b=>b.visit==="toy"), x = r.x+r.w/2, y = r.y+r.h/2;
      dispatch("pointerdown",x,y); assert.equal(beanPointer?.visit,"toy");
      if (mode === "drag") dispatch("pointermove",x+25,y);
      if (mode === "cancel") dispatch("pointercancel",x,y);
      if (mode === "resize") dispatch("resize");
      if (mode === "overlay") { overlay={kind:"settings"}; roomUpdate(1/60); overlay=null; }
      if (mode === "room") { S.stars[249]=3; S.roomView = 1; }
      if (mode === "removed") delete S.room.put.toy;
      if (mode === "changed") S.room.put.toy = "y_track";
      if (["drag","cancel","resize","overlay"].includes(mode)) assert(!beanPointer,mode);
      dispatch("pointerup",x,y);
      assert(!pet.pets && !pet.last && !beanPointer,mode);
    }
  }
  // A phone-sized stage, including the real foreground and support layers.
  function travelGuard(hash) {
    init("room",375,812);
    S.stars[249]=S.stars[699]=3; S.feather=true; roomFit=xmasYear=0;
    function stage(view) {
      time=0; S.roomView=view;
      S.room.put=[{bed:"b_basket",shelf:"s_books",sill:"l_fishbowl",post:"o_rope",
        toy:"y_yarn",bowl:"d_basic",cush:"c_round",rug:"u_round"},
        {ktable:"kt_round",krug:"kru_fish",kbowl:"kb_twin"},
        {gpond:"gp_lily",ghammock:"gm_stripe",gtoy:"gy_ball"}][view];
      pet=newPet(); pet.until=Infinity;
    }
    function draw() {
      // Match render(): never accumulate the same mutable tap boxes.
      buttons.length = particlesDrawn = 0;
      ctx.clearRect(0,0,W,H); drawRoomView(curRoom());
    }
    // Rasterize the actual transformed face and ears in isolation. Count
    // rows of opaque ink, independent of the hat, tail and nominal scale.
    const paint=paintHead, mask=document.createElement("canvas");
    mask.width=W; mask.height=H;
    const ink=mask.getContext("2d");
    let height=0, min=Infinity, spots=0;
    paintHead=(c,...args)=>{
      ink.resetTransform(); ink.clearRect(0,0,W,H);
      ink.setTransform(c.getTransform());
      paint(ink,...args);
      const pixels=ink.getImageData(0,0,W,H).data;
      let a=3,b=pixels.length-1;
      while (a<b && pixels[a]<128) a+=4;
      while (b>a && pixels[b]<128) b-=4;
      height=1+Math.floor(b/(4*W))-Math.floor(a/(4*W));
    };
    const home=homeStage();
    const q=CatRig.reset(), shape=CAT_SHAPES.k;
    const scale=homeScale(home.cx,home.catY,home.cs);
    ink.resetTransform(); ink.clearRect(0,0,W,H);
    ink.translate(home.cx,home.cushY+scale*q.head.y); ink.scale(scale,scale);
    const ear=27+(shape.ear-27)*.55;
    catHead(ink,shape.spread+1,ear,shape.cheek,false,false,shape.spread+1,ear);
    ink.lineWidth=2.7; ink.fill(); ink.stroke();
    const maskData=ink.getImageData(0,0,W,H).data;
    let first=3,last=maskData.length-1;
    while(first<last && maskData[first]<128) first+=4;
    while(last>first && maskData[last]<128) last-=4;
    const portrait=1+Math.floor(last/(4*W))-Math.floor(first/(4*W));
    assert(portrait>130);
    for (let i=0;i<3;i++) {
      stage(i);
      for (const sp of [...petSpots(),"fir"]) {
        if (!PET_USES[sp]) continue;
        const ids=ROOM_ITEMS.filter(q=>q.spot===sp).map(q=>q.id);
        if (!ids.length || petLedge(sp)) ids.push("");
        for (const id of ids) {
          S.room.put[sp]=id;
          petArrive(pet,petSeat(sp)); pet.rest=0; height=0;
          draw();
          // Rasterize the same projected head path used by CatRig.
          const h=pet.life.bounds,v=h.view,q=h.pose;
          ink.resetTransform();ink.clearRect(0,0,W,H);
          ink.translate(h.hx,h.hy);ink.scale(h.unit,h.unit);ink.rotate(q.roll);
          const shape=catShape(S.hero);
          catHead(ink,shape.spread,shape.ear,shape.cheek,false,false,shape.spread,shape.ear);
          ink.fill();
          const rgba=ink.getImageData(0,0,W,H).data;
          let first=3,last=rgba.length-1;
          while(first<last && rgba[first]<128)first+=4;
          while(last>first && rgba[last]<128)last-=4;
          height=1+Math.floor(last/(4*W))-Math.floor(first/(4*W));
          assert(height>=.40*portrait,[sp,id,height,portrait].join(" "));
          min=Math.min(min,height); spots++;
        }
      }
    }
    paintHead=paint;
    console.log("Phone head height",min,"px / Home",portrait,"px in",spots,"room placements");
    let prints=0,maxDrift=0,clearance=Infinity;
    const toes=[];
    for (const sp of ["bed","ghammock","shelf","sill","tree","gbench"]) for (const down of [false,true]) {
      stage(sp==="ghammock"||sp==="gbench"?2:0);
      S.room.put.tree="r_tall"; S.room.put.gbench="gn_swing";
      const mark=petFoot(sp), seat=petSeat(sp);
      petArrive(pet,down?seat:mark);
      petGo(pet,down?petHome():seat);
      const trip=pet.move, land=trip.launch+trip.air;
      assert(trip.jump && trip.launch===.32);
      if (sp==="bed") assert.equal(trip.air,.5);
      const seek=t=>{
        const dt=t-trip.t;
        time+=dt; pet.clock+=dt; petStep(pet,dt);
        toes.length=0; draw();
        const paws=pet.life.bounds.points.paws;
        for(const key of ["LH","RH","LF","RF"]) toes.push([paws[key].x,paws[key].y]);
        return pet.motion;
      };
      const aim=seek(.13);
      assert((!down && petLedge(sp) ? -1 : 1)*aim.gazeY>1.5,sp+" target gaze");
      if (sp==="bed") {
        // Cross the basket edge while even the lowest painted mitten
        // is above the upper wicker outline. Repeat on the way out.
        for (const u of [.44,.5,.56]) {
          seek(.32+u*trip.air);
          for (const [,y] of toes) clearance=Math.min(clearance,300-y-9);
          assert(pet.fy<296 && clearance>0,"basket rim "+clearance);
        }
      }
      let anchors, high;
      for (const age of [0,.05,.095,.12,.14]) {
        const m=seek(land+age);
        if (!age) { assert(m.landing===1 && m.rearLanding<.5); high=m.haunch; }
        if (age===.095) assert(m.rearLanding===1 && high-m.haunch>=3,"rear catch");
        const pair=toes.slice(-2).map(([x,y])=>[x,y-m.drop]);
        assert.equal(pair.length,2);
        anchors ||= pair;
        for (let d=0;d<2;d++) {
          maxDrift=Math.max(maxDrift,Math.hypot(pair[d][0]-anchors[d][0],pair[d][1]-anchors[d][1]));
          prints++;
        }
        if (!down && sp==="ghammock" && age===.12) assert(Math.abs(m.sling-6.8)<.01);
      }
      if (!down && sp==="ghammock") {
        for (const [age,drop] of [[.29,4.5],[.55,5.1]]) {
          step(land+age); draw();
          assert(Math.abs(pet.motion.sling-drop)<.02,"sling rebound "+age);
        }
      }
    }
    // Isolate Bean on transparent canvas. Nothing, including a waking
    // stretch, can leave ink underneath the lowest point of the cloth.
    stage(2);
    petArrive(pet,petSeat("ghammock")); pet.rest=0;
    step(2); petGo(pet,petHome());
    for (let i=0;i<=16;i++) {
      step(2+i/12);
      const m=petMotion(pet), {ox,oy,k}=roomAt;
      ctx.clearRect(0,0,W,H); ctx.save(); ctx.translate(ox,oy); ctx.scale(k,k);
      drawRoomPet(pet,[],m); ctx.restore();
      const y=Math.ceil(oy+k*(430-29+m.sling+2));
      const under=ctx.getImageData(Math.round(ox+46*k),y,94,10).data;
      for(let j=3;j<under.length;j+=4) assert(!under[j],"toe below cloth "+i);
    }
    assert(maxDrift<.05,"loaded prints "+maxDrift);
    console.log(prints,"landing contacts, max drift",maxDrift,"minimum basket clearance",clearance);
    stage(0); petGo(pet,petSeat("cush")); assert(!pet.move.jump && !pet.move.next);
    stage(0); petArrive(pet,petFoot("bed")); petGo(pet,petSeat("bed"));
    petStep(pet,.6); petGo(pet,petSeat("toy"));
    assert(pet.move.flight>.8 && pet.move.redirect.sp==="toy");
    S.calm=true; roomUpdate(.01); assert(!pet.move && !pet.fadeFrom && pet.at.sp==="toy" && !petMotion(pet).reach);
    S.calm=false;
    // Direct invitations must not go via the home mark or stop at a
    // corner. Check the actual swept prints, including the return path.
    for (const [view,a,b] of [[1,"krug","kbowl"],[1,"kbowl","krug"],
      [0,"post","cush"],[0,"cush","post"],[0,"toy","sill"],[2,"gtoy","ghammock"]]) {
      stage(view); petArrive(pet,petSeat(a)); petGo(pet,petSeat(b));
      const trip=pet.move;
      assert.equal((trip.next || trip.to).sp,b);
      if (view===1) assert(trip.path && trip.distance<180);
      const anchors=[], ticks=Math.ceil((trip.travel-trip.t)*120);
      for (let i=0;i<ticks && pet.move===trip;i++) {
        petStep(pet,1/120);
        if (trip.t<0 || trip.t>=trip.travel) continue;
        assert.equal(trip.gait,1);
        trip.paws.forEach(({wx:x,wy:y,lift},j)=>{
          if (view===1) assert(x>233 || y<335 || y>405,"direct table "+[x,y]);
          if (view===0) assert((x>124 || y>329) && (x<184 || y>332),"post or bed "+[x,y]);
          if (view===2) assert(Math.hypot((x-214)/70,(y-362)/24)>1);
          if (lift) anchors[j]=null;
          else if (!anchors[j]) anchors[j]=[x,y];
          else assert(Math.hypot(x-anchors[j][0],y-anchors[j][1])<.01,"bend drift");
        });
      }
    }
    const samples=[];
    for (const hz of [30,60,120]) {
      // The shared face scheduler now chooses blinks during travel.
      // Replay identical choices for every refresh rate.
      Math.random=seededRandom(12345);
      const trace=[];
      for (const sp of ["krug","kbowl","gtoy","bed","ghammock","shelf"]) {
        stage(["krug","kbowl"].includes(sp)?1:sp[0]==="g"?2:0);
        const foot=petFoot(sp);
        if (foot) petArrive(pet,foot);
        const from=pet.k;
        petGo(pet,petSeat(sp));
        const m=pet.move;
        if (sp==="krug") assert(m.turn && -m.t<=.56 && m.path);
        const n=Math.floor(hz*(m.travel-m.t+.14));
        for(let i=1;i<=n;i++){
          time=i/hz; roomUpdate(1/hz);
          if (sp==="gtoy") assert(pet.k>=from-1e-8,"shrinking while approaching");
          if (sp==="krug" && time===.4) assert(m.gait>0 && Math.abs(petMotion(pet).look)>.4);
          if (m.gait===1) {
            for(const pt of m.paws) {
              const x=pt.wx,y=pt.wy;
              if (sp==="krug") assert(x<110 || y<334,"through the tabletop "+[x,y]);
              if (sp==="kbowl" && x>120 && x<225) assert(y>404,"through the table legs "+[x,y]);
              if (sp==="gtoy") assert(Math.hypot((x-214)/70,(y-362)/24)>1,"in pond");
            }
          }
          if (i%(hz/30)) continue;
          draw();
          if (sp==="krug" && pet.fy<380) assert.equal(pet.motion.tableFront,"kt_round");
          if (sp==="kbowl") assert(!pet.motion.tableFront);
          trace.push(hash(ctx.getImageData(0,0,W,H).data));
        }
      }
      if (hz===30) samples.push(...trace);
      else {
        assert.equal(samples.length,trace.length);
        trace.forEach((v,i)=>assert.equal(v,samples[i],"room travel "+hz+" Hz frame "+i));
      }
    }
    console.log(samples.length,"identical room travel RGBA frames at 30/60/120 Hz");
  }
  return {travelGuard,guard,study,animScene,animMeasure,replay,visitCancel,...polishChecks(init,step,tap)};
}

// Frame numbers at 60 Hz except the quarter-speed strips (240 Hz).
function qa2Guard() {
  const range = (a,b) => Array.from({length:b-a+1},(_,i)=>a+i);
  const run = (id,frames,hz,reverse) => companionGame(null,id==="N4"?49:34).replay(id,frames,null,hz,reverse);
  const jump = (a,b) => Math.hypot(a.nx-b.nx,a.ny-b.ny);
  const rise = run("N1",range(27,48));
  assert(rise[0].zone==="head" && rise[1].gait>.9 && rise[1].smile>0 && !rise.at(-1).gait);
  assert(jump(...rise)<3 && rise.every(q=>q.x===80));
  for (let d=0; d<2; d++) assert(Math.hypot(...rise[1].paws[d].map((x,i)=>x-rise[0].paws[d][i]))<.05);
  const hearts = run("N2",range(1,53));
  assert(hearts[0].hearts && hearts.every(q=>q.gap>=0));
  const look = run("N3",range(0,22));
  assert(look[6].hat==="santa" && look[6].alpha<1 && look[6].alpha>0);
  assert(look.every(q=>q.hat!=="wizard") && !look.at(-1).hat && jump(look[6],look[7])<1 &&
    Math.abs(look[6].unit-look[7].unit)<.01 && look[7].alpha<=look[6].alpha);
  const stretch = run("N4",range(113,137));
  assert(stretch.some(q=>q.stretch>.95) && stretch.every(q=>!q.cut && q.bottom>480));
  for (const [id,i] of [["N5",28],["N5b",48],["N5c",68]]) {
    const [q] = run(id,[i]);
    assert(q.zone==="paw" && q.pets===1,id+" "+q.zone);
  }
  let drift=0;
  for (const hz of [30,60,120]) for (const reverse of [false,true]) {
    const land = run("N6",range(Math.ceil(1.06*hz),Math.floor(1.27*hz)),hz,reverse);
    for (let d=0; d<2; d++) {
      const [x,y] = land[0].paws[d];
      const loaded = land.slice(0,Math.floor(1.2*hz)-Math.ceil(1.06*hz)+1);
      drift=Math.max(drift,...loaded.map(q=>Math.hypot(q.paws[d][0]-x,q.paws[d][1]-y)));
      assert(drift<.05 && land.some(q=>y-q.paws[d][1]>1.5),"shelf slide or missing lift "+drift);
    }
  }
  for (const [id,i] of [["N7",120],["N7b",24]]) {
    const nose = run(id,range(i,i+32));
    assert(nose[0].zone==="nose" && nose[11].blink>.95 && nose.some(q=>Math.abs(q.nose)>1),id);
  }
  const hem = run("N8",[17,18,19,20,220,221,222,223]);
  assert(hem.every(q=>q.gait>0 && q.gait<.86 && q.skin.length===38 && q.skin.every(Number.isFinite)),"rectangular forepaw reveal");
  const calm = run("N9",range(1,12));
  assert(calm.every(q=>q.heads===1 && q.x===159 && q.fy===342),"Calm double exposure");
  for (const id of ["B11","B11L"]) {
    const box = run(id,range(0,15));
    assert(box[0].cleared>0 && box[9].cleared>.99,"fade did not start or finish on time");
    assert(box.every(q=>!q.invite || q.cleared>.99) && box[15].invite);
    assert(box[15].height>300 && box[15].ink>500 && box[15].visible>.98,id);
  }
  const prop=run("B14",[102,112]);
  assert(prop[0].sun && prop[1].cat && prop[1].last==="sun" && !prop[1].pets);
  companionGame().visitCancel();
  console.log("QA2 N1–N9 + B11/B14 pass. Rise step",jump(...rise),"heart clearance",Math.min(...hearts.map(q=>q.gap)),
    "portrait step",jump(look[6],look[7]),"last stretch row",Math.max(...stretch.map(q=>q.bottom)),"shelf drift",drift);
}

function animGuard() {
  const run=(kind,hz=60,neck="",reverse=false)=>companionGame().animMeasure(kind,hz,neck,reverse);
  const span=xs=>Math.max(...xs)-Math.min(...xs);
  const outfits=["","sweater"], rates=[30,60,120];
  console.log("01 Calm settled poses and hits",run("calm").length);
  console.log("02 Minimum heart gaps, post and flight (px)",...["postTap","flight"].map(kind=>Math.min(...run(kind))));
  console.log("03 Connected scratch frames, bare and sweater",...outfits.map(n=>run("scratch",120,n).length));
  console.log("04 Unclipped tail clearance (px)",Math.min(...run("turn",120)));
  const presses=run("knead",60,"sweater"), bare=run("knead");
  assert.deepEqual(presses,bare);
  const drift=[-1,1].map(d=>span(presses.filter(([side])=>side===d).map(([,x])=>x)));
  assert(Math.max(...drift)<1);
  console.log("05 Loaded knead lateral travel (px)",drift);
  console.log("06 Single body and face frames",...["wizard","remove","scarf"].map(kind=>run(kind).length));
  console.log("07 Peak paw area change / full paw",...outfits.flatMap(n=>[false,true].map(dir=>run("walk",60,n,dir))));
  console.log("08 Sill contact and lift (px)",...rates.map(hz=>run("sill",hz,"sweater")));
  for (const hz of rates) {
    const hop=run("hop",hz), home=run("homeHop",hz);
    const peak=[0,1].map(d=>Math.max(...hop.map(x=>Math.abs(x[d]))));
    assert(peak[0]>.04 && peak[1]>.02);
    const delta=Math.max(...hop.flatMap((v,i)=>v.map((x,d)=>Math.abs(x-home[i][d]))));
    assert(delta<1e-7,"portrait spring differs from Home "+delta);
    console.log("09",hz,"Hz portrait peak (rad)",peak,"Home delta",delta);
  }
  const noses=rates.map(hz=>run("purr",hz));
  const spread=Math.max(...noses[0].map((_,i)=>span(noses.map(row=>row[i]))));
  assert(spread<.01);
  console.log("10 Purr 7 Hz, common-tick nose spread (px)",spread);
}

function animSheet(ref) {
  const slow = t => Array.from({length:6}, (_,i) => t + i/48);
  const rows = [
    ["01   Calm sleep and wake","calm",[73.25,73.9,74.2,75.25,75.4,75.6],190,255,270],
    ["02   Hearts at the post","postTap",[.8,49/60,.85,.9,1,1.1],152,341,124],
    ["02   Hearts in flight","flight",[.6,.65,.7,.75,.8,.85],220,222,146],
    ["03   Reach and release","scratch",[17,18,19,20,147,148].map(i=>i/60),144,395,86],
    ["03   Second release   /   ¼ speed","scratch",slow(5),141,390,92,"sweater",240],
    ["04   Turning plume","turn",[.2,13/60,.25,.3,19/60,20/60],188,465,233],
    ["05   Alternating presses","knead",[.45,.55,41/60,.8,.9,1.12],188,468,152,"sweater"],
    ["06   Santa to wizard","wizard",[.05,5/60,7/60,.15,10/60,.25],188,160,221],
    ["06   Remove Santa","remove",[.05,5/60,7/60,.15,10/60,.25],188,160,221],
    ["06   Sweater to scarf","scarf",[.05,5/60,7/60,.15,10/60,.25],188,160,221],
    ["07   First step","walk",[.267,.3,19/60,20/60,.367,.417],102,454,125,"sweater"],
    ["07   Gather to sit","walk",[3.6,3.65,3.683,3.7,3.733,3.8],282,454,125],
    ["08   Sill prints","sill",[1.067,1.1,1.15,1.2,1.233,1.283],242,255,75,"sweater"],
    ["09   Hat and scarf   /   Angular offsets in radians","hop",[.4,.483,.55,.633,.7,.8],188,172,235],
    ...[30,60,120].map(hz=>["10   Purr   /   "+hz+" Hz","purr",Array.from({length:6},(_,i)=>.7+i/hz),191,270,32,"",hz]),
  ];
  const width=186, left=102, height=430;
  const sheet=createCanvas(left+6*width+16,rows.length*height+68), c=sheet.getContext("2d");
  function label(s,x,y,size,color) {
    c.fillStyle=color; c.font="bold "+size+"px Helvetica"; c.fillText(s,x,y);
  }
  c.fillStyle="#272541"; c.fillRect(0,0,sheet.width,sheet.height);
  label("DROP THE BEAN    /    Animation fixes",20,40,27,"#fff5e7");
  label("Elapsed seconds from cue     •     375 × 667     •     Seed 34",708,40,17,"#e6dcff");
  rows.forEach(([title,kind,times,x,y,size,neck,hz=60],r)=>{
    const top=62+r*height, ticks=times.map(t=>Math.round(t*hz));
    c.fillStyle="#fff7ef"; c.fillRect(0,top,sheet.width,height-7);
    label(title,18,top+29,21,"#383051");
    ticks.forEach((tick,i)=>label("+"+(tick/hz).toFixed(3),left+i*width+58,top+51,15,"#665783"));
    for(const before of [true,false]) {
      const scene=companionGame(before ? ref : null).animScene(kind,hz,neck);
      const dy=top+(before?60:241);
      label(before?"Before":"After",19,dy+96,18,before?"#986266":"#117e73");
      for(let i=1;i<=ticks.at(-1);i++) {
        const col=ticks.indexOf(i);
        scene.tick(i,col>=0 || kind==="hop" || kind==="purr" || kind==="flight" || kind==="postTap");
        if (col<0) continue;
        const dx=left+col*width;
        c.drawImage(scene.cv,x-size/2,y-size/2,size,size,dx,dy,178,178);
        if (kind==="hop") {
          const q=scene.b.follow;
          c.fillStyle="#272541"; c.fillRect(dx,dy+160,178,18);
          label("Hat "+(q?.hat||0).toFixed(3)+"    Scarf "+(q?.neck||0).toFixed(3),dx+8,dy+174,13,"#fff7ef");
        }
      }
    }
  });
  fs.writeFileSync("review-animfix.png",sheet.toBuffer("image/png"));
}

function lifeSheet(ref) {
  const titles=["Moods","Head pet","Nose boop","Belly rub","High five","Tail flick","Finger follow","Rapid taps","Sleep and wake","My Cat  /  head","Room  /  paw","Wash","Stretch","Knead","Yawn","Second invitation"];
  const sheet=createCanvas(1704,10*139+192+10*224+5*139+66), c=sheet.getContext("2d");
  c.fillStyle="#242138"; c.fillRect(0,0,sheet.width,sheet.height);
  c.font="bold 28px Helvetica"; c.fillStyle="#fff7f0"; c.fillText("DROP THE BEAN     /     Companion study",20,42);
  c.font="19px Helvetica"; c.fillStyle="#eee5fa"; c.fillText("Home     •     30 s at 0.5 s intervals       /       "+ref+" and working tree",965,40);
  function cell(row,col,n,label,canvas,cx,cy,s) {
    const width=1536/n, height=n===12?139:n===8?192:224;
    const left=168+col*width, top=66+(row<10?row*139:1390+(row===10?0:192+Math.min(10,row-11)*224+Math.max(0,row-21)*139));
    if (!col) {
      c.fillStyle=row<10?(row%2?"#9fe4cc":"#ffd5ab"):"#eee5fa";
      c.font="bold 17px Helvetica"; c.textAlign="left";
      c.fillText(row<10?(row%2?"AFTER":"BEFORE"):titles[row-10],14,top+height/2,150);
    }
    c.fillStyle=col%2?"#f2eaf6":"#fbf4f7"; c.fillRect(left,top,width,height-2);
    const scale= Math.min(width/1.28,(height-26)/1.04);
    const w=s*width/scale, h=s*(height-26)/scale;
    c.drawImage(canvas,cx-w/2,cy-h/2-.046*s,w,h,left,top,width,height-26);
    c.fillStyle="#4a385a"; c.textAlign="center"; c.font="15px Helvetica";
    c.fillText(label,left+width/2,top+height-8);
  }
  companionGame(ref).study(true,cell);
  companionGame().study(false,cell);
  fs.writeFileSync("review-life.png",sheet.toBuffer("image/png"));
}


// Run the real update/render functions. Only the platform clock, audio,
// storage and events are simulated. Each captured pose owns a fresh game.
function polishChecks(init, step, tap) {
  function scene(where, calm = false) {
    const b = init(where,390,844);
    S.calm = calm;
    toastMsg = null; xmasYear = 0;
    calendarMinute = Math.floor(Date.now()/60000);
    if (pet) pet.until = Infinity;
    return b;
  }
  function jump(sp) {
    const mark = petFoot(sp);
    Object.assign(pet,mark,{fy:mark.feet});
    petGo(pet,petSeat(sp));
  }
  function workload(i) {
    if (i === 9) {
      init("home",375,667);
      startLevel(297);
      step(time+3);
      render();
      assert.equal(floorCats.flat().filter(c=>c && !c.hidden).length,17);
      return {draw:render,ctx,cv};
    }
    scene(i < 3 || i === 7 ? "home" : "room");
    if (i >= 7) return {draw:render,ctx};
    const hats = ["","","santa","wizard","santa","party","beanie"];
    const necks = ["","","sweater","scarf","sweater","bowtie","collar"];
    S.hat=hats[i]; S.neck=necks[i];
    if (i===3) {
      pet.k=150/PET_S; pet.x=80;
      petGo(pet,{x:280,feet:pet.fy,k:pet.k,face:1}); step(1.8);
    }
    if (i===5) { jump("sill"); step(1.65); }
    if (i===4 || i===6) {
      const sp=i===4?"post":"bed";
      S.room.put[sp]=i===4?"o_rope":"b_basket";
      petArrive(pet,petSeat(sp)); step(i===4?1.31:1.6);
    }
    if (i>0 && i<3 && typeof paintPortrait==="function") {
      const stage=homeStage();
      drawHomeCat(stage.cx,stage.catY,stage.cs,time,stage.cushY);
      const {pose,view}=homeCat.life.bounds;
      return {draw:()=>CatRig.draw(ctx,pose,view),ctx};
    }
    if (i>=3) return {draw:()=>drawPetBody(pet,petMotion(pet)),ctx};
    const original=drawCat;
    let args;
    drawCat=(x,y,s,key,o)=>{args=[195,422,s,key,o];};
    if (!i) {
      cell=60;
      drawFloorCat(0,0,{color:"k",seed:1,peek:1},1,0);
    } else drawHomeCat(195,422,homeStage().cs);
    drawCat=original;
    const draw=()=>drawCat(...args);
    if (!i) {
      // Seed 0 is still flicking an ear at this timestamp.
      draw();
      assert(CAT_SHAPES.k.nap && args[2]===57, "sleeper must use the head cache");
    }
    return {draw,ctx};
  }
  // Throttling and stack checks observe frame scheduling and transforms.
  // Keep the full JavaScript draw tree. The separate pixel replay still
  // uses untouched native paint calls at every measured timestamp.
  function stateOnly() {
    for (const fn of ["fill","stroke","fillText","strokeText","drawImage","fillRect","clearRect",
      "clip","beginPath","ellipse","arc","arcTo","lineTo","moveTo","quadraticCurveTo","bezierCurveTo","rect","closePath"])
      ctx[fn] = () => {};
  }
  function rate(where,calm,quiet) {
    stateOnly();
    const life=scene(where,calm);
    if(quiet) life.next=life.blinkAt=life.dwell=Infinity;
    last=0; lastDraw=-Infinity; lastInput=-9;
    let count=0;
    const paint=render;
    render=()=>{count++; paint();};
    for (let i=1;i<=360;i++) {
      frame(i*1000/60);
      if (i===60) count=0;
    }
    assert(!frameError);
    return count/5;
  }
  function prepare(kind) {
    const b = scene(kind==="sill" || kind==="shelf" || kind==="nap" || kind==="basket" ? "room" :
      kind==="mycat" ? "mycat" : "home");
    if (kind==="home") homeCat.squishT=stageTime();
    if (kind==="purr") tap(b,"head");
    if (kind==="mycat") beanReact(b,"surprised",1);
    if (kind==="sill" || kind==="shelf") jump(kind);
    if (kind==="nap" || kind==="basket") {
      const sp=kind==="nap"?"cush":"bed";
      S.room.put[sp]=kind==="nap"?"c_round":"b_basket";
      petArrive(pet,petSeat(sp));
    }
    return b;
  }
  function strip(kind,times,paint) {
    prepare(kind);
    const start=time;
    for (const age of times) {
      step(start+age); render();
      const h=homeStage(), {ox,oy,k}=roomAt;
      if (kind==="sill") paint(cv,ox+222*k,oy+207*k,308*k);
      else if (kind==="nap" || kind==="basket") paint(cv,ox+pet.x*k,oy+(pet.fy-28)*k,115*k);
      else if (kind==="purr") paint(cv,h.cx,h.catY+45,179);
      else paint(cv,h.cx,h.catY+13,363);
    }
  }
  function trace(kind,hz,digest) {
    const b=prepare(kind), samples=[], start=time;
    let shadows=0, min=1, peak=0, ledge=0, light=Infinity, heavy=0;
    const shadow=contactShadow, fill=ctx.fill;
    contactShadow=(x,y,rx,ry,h,w=1,onLedge)=>{
      if(w>0 && rx>0 && ry>0) {
        ctx.fill=function(...args) {
          shadows+=ctx.globalAlpha;
          if(pet && onLedge && y===petSeat(kind).feet) ledge+=ctx.globalAlpha;
          return fill.apply(this,args);
        };
        shadow(x,y,rx,ry,h,w,onLedge);
        ctx.fill=fill;
      }
    };
    const draws = kind==="sill" || kind==="shelf" ? 1.4 : 1.1;
    for(let i=1;i<=Math.round(draws*hz);i++) {
      const age=i/hz;
      time=start+age; update(1/hz);
      shadows=ledge=0;
      // Intermediate subframes still exercise all state and shadow
      // calls. Do not queue unseen pixels in front of the next readback.
      if (i%(hz/30)===0) render();
      else {
        ctx.save(); ctx.beginPath(); ctx.rect(0,0,0,0); ctx.clip();
        render(); ctx.restore();
      }
      assert(shadows>.25,kind+" shadow at "+age);
      if(kind==="home") {
        const sink=cushionSink(-b.bounds.pose.height,age-.52);
        min=Math.min(min,sink); peak=Math.max(peak,sink);
        assert(sink>=0 && sink<.11);
      }
      if((kind==="sill" || kind==="shelf") && age>=1.06) assert(ledge>.95,"ledge contact");
      light=Math.min(light,shadows); heavy=Math.max(heavy,shadows);
      if(i%(hz/30)===0 && digest) samples.push(digest(ctx.getImageData(0,0,W,H).data));
    }
    if(kind==="home") {
      assert(min===0 && peak>.08 && cushionSink(0,.58)===.032);
      assert(heavy-light>.5);
    }
    if(kind==="mycat") assert(heavy-light>.25);
    return samples;
  }
  function resume(kind) {
    const b=prepare(kind);
    step(time+.63); render();
    const pose=()=>[time,b.now,b.tick,b.bounds.hx,b.bounds.hy,...(b.bounds.pose?.tail || b.bounds.plume),pet?.clock||0,pet?.move?.t||0];
    const old=pose();
    document.hidden=true; dispatch("visibilitychange");
    frame(10000); frame(20000);
    document.hidden=false; dispatch("visibilitychange");
    frame(60000);
    assert(!frameError);
    const jump=Math.max(...pose().map((v,i)=>Math.abs(v-old[i])));
    assert(jump<1e-7,kind+" resume delta "+jump);
    const at=time;
    frame(61000);
    assert(Math.abs(time-at-.05)<1e-9);
    return jump;
  }
  function drift() {
    stateOnly();
    const save=ctx.save, restore=ctx.restore;
    let depth=0;
    ctx.save=function(){depth++;return save.call(this);};
    ctx.restore=function(){assert(--depth>=0);return restore.call(this);};
    for(const [kind,n] of [["home",4000],["sill",5000],["mycat",1000]]) {
      prepare(kind);
      for(let i=0;i<n;i++) {
        time+=1/60; update(1/60); render();
        const {a,b,c,d,e,f}=ctx.getTransform();
        assert(depth===0 && a===1 && d===1 && b===0 && c===0 && e===0 && f===0,kind+" drift "+i);
        if(ctx.getImageData && i%48===0) ctx.getImageData(0,0,1,1);
      }
    }
  }
  function materials() {
    scene("room");
    for(const [id,sp] of [["b_basket","bed"],["b_cloud","bed"],["c_round","cush"]]) {
      S.room.put[sp]=id; petArrive(pet,petSeat(sp)); step(time+1);
      const m=petMotion(pet);
      assert(m.sink>.05 && m.sink<.12);
      assert(Math.abs(m.y+.37*m.s*m.sy-pet.fy-m.sink*PET_BEDS[id][0])<1e-8);
      petSit(pet); step(time+.5);
      assert(petMotion(pet).sink>0);
      petGo(pet,petHome()); step(time+pet.move.dur-pet.move.t+.01); assert.equal(petMotion(pet).sink,0);
      pet=newPet();
    }
    let cycles=0;
    for(let i=1;i<1000;i++) {
      const v=purrShift(i/1000);
      assert(Math.abs(v)<=.6);
      if(v>0 && purrShift((i-1)/1000)<=0) cycles++;
    }
    assert.equal(cycles,7);
    S.calm=true; assert.equal(purrShift(.81),0); assert.equal(cushionSink(6,.05),.032);
  }
  return {workload,rate,strip,trace,resume,drift,materials};
}

const workloads=["Sleeper · 57","Home · bare","Home · Santa / sweater","Walk · wizard / scarf",
  "Scratch · Santa / sweater","Landing · party / bow","Basket · beanie / collar","Full Home","Full bedroom"];
function benchmark(ref,i,readback) {
  const {draw,ctx}=companionGame(ref).workload(i);
  const times=new Float64Array(2000);
  for(let j=-150;j<times.length;j++) {
    const start=process.hrtime.bigint();
    draw();
    if(readback) ctx.getImageData(0,0,1,1);
    const ns=process.hrtime.bigint()-start;
    if(j>=0) times[j]=Number(ns)/1e6;
    // Bound the backend's deferred command buffer outside the timed calls.
    if(!readback && j%32===0) ctx.getImageData(0,0,1,1);
  }
  times.sort();
  return [times[1000],times[1900]];
}

async function allocation(ref,i) {
  const {draw,ctx}=companionGame(ref).workload(i);
  for(let j=0;j<150;j++) draw();
  ctx.getImageData(0,0,1,1);
  const session=new (require("node:inspector").Session)();
  session.connect();
  const post=require("node:util").promisify(session.post.bind(session));
  try {
    await post("HeapProfiler.startSampling",{samplingInterval:512,
      includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
    for(let j=0;j<500;j++) draw();
    const {profile}=await post("HeapProfiler.stopSampling");
    // Native samples can be named "toString". Count them as numbers too.
    const costs=Object.create(null);
    function visit(n) {
      const k=n.callFrame.functionName;
      costs[k]=(costs[k]||0)+n.selfSize/512000;
      n.children.forEach(visit);
    }
    visit(profile.head);
    return Object.values(costs).reduce((a,b)=>a+b,0);
  } finally {session.disconnect();}
}


function polishSheet(ref,rows) {
  const sheet=createCanvas(1920,2070), g=sheet.getContext("2d");
  const ink="#302941", cream="#fff8f0", mint="#a1ebda", pink="#ffcebf";
  g.fillStyle=ink; g.fillRect(0,0,sheet.width,sheet.height);
  function text(s,x,y,size=19,color=cream,bold=false) {
    g.fillStyle=color; g.font=(bold?"bold ":"")+size+"px Helvetica"; g.fillText(s,x,y);
  }
  // The system Helvetica fallback has no arrow glyph.
  function comparison(a,b,x,y) {
    text(a,x,y);
    const mid=x+g.measureText(a).width+17;
    g.strokeStyle=mint; g.lineWidth=1.6; g.beginPath();
    g.moveTo(mid-7,y-6); g.lineTo(mid+7,y-6);
    g.moveTo(mid+2,y-11); g.lineTo(mid+7,y-6); g.lineTo(mid+2,y-1); g.stroke();
    text(b,mid+17,y);
  }
  text("DROP THE BEAN    /    Weight and contact",30,45,30,cream,true);
  text("03     •     "+ref+"   /   working tree      •      elapsed seconds",1385,44,18,mint);
  function strip(y,h,label,kind,times,before=false) {
    text(label,30,y+27,20,before?pink:mint,true);
    let i=0;
    const width=1860/times.length;
    companionGame(before?ref:null).strip(kind,times,(cv,cx,cy,size)=>{
      const x=30+i*width;
      const w=width-3, sourceW=size*w/h;
      g.fillStyle=cream; g.fillRect(x,y+39,w,h);
      g.drawImage(cv,cx-sourceW/2,cy-size/2,sourceW,size,x,y+39,w,h);
      text(times[i].toFixed(3),x+5,y+h+58,16);
      i++;
    });
  }
  const hop=[0,.08,.15,.23,.31,.45,.52,.57,.70,1.08];
  strip(67,176,"HOME    /    Before", "home",hop,true);
  strip(312,176,"HOME    /    After                                          Lift at 0.10 s     •     Touch at 0.52 s     •     Spring recovery", "home",hop);
  strip(557,296,"SILL    /    Floor to ledge                              Front contact at 1.06 s     •     Hind paws follow 95 ms later","sill",
    [0,.32,.43,.57,.71,.85,.99,1.06,1.155,1.33]);
  const nap=[0,.1,.18,.26,.34,.43,.54,.68,.84,1.08];
  strip(924,147,"ROOM    /    Cushion nap before","nap",nap,true);
  strip(1140,147,"ROOM    /    Cushion nap after","nap",nap);
  strip(1356,185,"PURR    /    Slow study                                  7 Hz     •     5 ms between frames","purr",
    Array.from({length:8},(_,i)=>.80+i*.005));
  text("Render cost in milliseconds",30,1652,24,mint,true);
  text("390 × 844   /   DPR 1   /   150 warm-ups + 2,000 calls   /   Node "+process.version+"   /   @napi-rs/canvas",30,1685,17);
  const col=[30,352,564,775];
  ["Pose or screen","Median","p95","Median + readback"].forEach((s,i)=>text(s,col[i],1724,19,pink,true));
  rows?.times.forEach((row,i)=>{
    text(workloads[i],30,1758+i*32,19);
    row.forEach(([a,b],j)=>comparison(a.toFixed(3),b.toFixed(3),col[j+1],1758+i*32));
  });
  text("V8 sampling    /    KiB per render",1090,1652,24,mint,true);
  text("500 renders   /   512-byte interval, including collected objects",1090,1685,17);
  rows?.alloc.forEach(([a,b],i)=>{
    text(i?"Bedroom":"Home",1090,1728+i*33);
    comparison(a.toFixed(2),b.toFixed(2),1300,1728+i*33);
    text(((b/a-1)*100).toFixed(1)+"%",1540,1728+i*33,19,mint,true);
  });
  text("Draws per second    /    Simulated 60 Hz",1090,1820,24,mint,true);
  ["Stage","Normal","Calm","Quiet Calm"].forEach((s,i)=>text(s,1090+200*i,1860,19,pink,true));
  rows?.rates.forEach((row,i)=>{
    text(["Home","Room","My Cat"][i],1090,1898+33*i);
    row.forEach((pair,j)=>comparison(String(pair[0]),String(pair[1]),1290+200*j,1898+33*i));
  });
  text("30 / 60 / 120 Hz     •     "+(rows?.frames||0)+" matched frames     •     Identity after 10,000 renders",1090,2022,18,mint);
  fs.writeFileSync("review-polish.png",sheet.toBuffer("image/png"));
}

// Keep V8 optimization history from earlier scenes out of the samples.
// A new process gives each revision exactly the same 150 warm-up calls.
function isolatedAllocation(ref,i) {
  return Number(execFileSync(process.execPath,[__filename,"--allocation",String(i),ref || ""],{encoding:"utf8"}));
}
if (process.argv[2]==="--allocation") {
  allocation(process.argv[4],Number(process.argv[3])).then(n=>console.log(n));
  return;
}
if (process.argv[2]==="--light") {
  const sheet = createCanvas(1920,2870), c = sheet.getContext("2d");
  c.fillStyle="#292440"; c.fillRect(0,0,sheet.width,sheet.height);
  function label(s,x,y,size=22,colour="#fff7eb") {
    c.fillStyle=colour; c.font="bold "+size+"px Helvetica"; c.fillText(s,x,y);
  }
  label("Drop the Bean     /     Storybook lighting",26,53,34);
  label("11 coats     /     Canvas 2D",1580,51,22,"#a3ebd8");
  label("Level 298    /    375 px",20,2150,25);
  label("At phone size",865,2150,25);
  for (const column of [0,1]) {
    const ref = column ? null : process.argv[3] || "HEAD";
    let i=0;
    const phone = [0,1,2,3,4,5,18,13,15];
    game(ref).lighting((name,frame)=>{
      const x=640*(i%3), y=80+338*Math.floor(i/3);
      if (i < 18) {
        if (!column) label(name,x+20,y+30);
        const left = x+8+312*column;
        c.fillStyle="#fff9f1"; c.fillRect(left,y+44,312,286);
        c.drawImage(frame,left+13,y+44,286,286);
        label(column?"AFTER":"BEFORE",left+12,y+66,13,column?"#247467":"#8c6753");
      }
      const j=phone.indexOf(i);
      if (j >= 0) {
        const u=865+348*(j%3)+column*168, v=2210+213*Math.floor(j/3);
        c.fillStyle="#fff9f1"; c.fillRect(u,v,168,185);
        c.drawImage(frame,u,v+8,168,168);
      }
      i++;
    });
    const x=20+column*395;
    label(column?"AFTER":"BEFORE",x,2182,16,column?"#a3ebd8":"#fad1aa");
    c.drawImage(companionGame(ref).workload(9).cv,x,2192);
  }
  fs.writeFileSync("review-light.png",sheet.toBuffer("image/png"));
  return;
}
if (process.argv[2]==="--light-bench") {
  const ref = process.argv[3] || "HEAD";
  const canvas = createCanvas(400,400), ctx = canvas.getContext("2d");
  let gradients = 0;
  for (const name of ["createLinearGradient","createRadialGradient"]) {
    const make = ctx[name];
    ctx[name] = function (...args) { gradients++; return make.apply(this,args); };
  }
  const cats = game(null,canvas);
  cats.lighting(name=>{
    if (name === "Bean" || name === "Bean  /  mirrored") {
      for (const x of [150,250]) {
        const fur = ctx.getImageData(x,120,1,1).data;
        assert.deepEqual([...fur],[44,44,58,255],name+" solid coat at "+x);
      }
    }
  });
  assert.equal(gradients,0,"initial cat gradients");
  cats.lighting(()=>{});
  assert.equal(gradients,0,"warm cat gradients");
  console.log("Solid coats, zero gradients on initial and repeat draws");

  // Alternate the order of the two revisions over the same warmed scenes
  // to share any load or clock-speed changes. Readback forces raster work.
  for (const i of [7,8,9]) {
    const pair = [ref,null].map(version=>companionGame(version).workload(i));
    const rows = [{},{}];
    for (const key of ["submit","raster"]) {
      const samples = [new Float64Array(600),new Float64Array(600)];
      for (let j=-150; j<600; j++) for (let k=0; k<2; k++) {
        const side = (j&1)^k, {draw,ctx} = pair[side];
        const start = process.hrtime.bigint();
        draw();
        if (key === "raster") ctx.getImageData(0,0,1,1);
        const elapsed = Number(process.hrtime.bigint()-start)/1e6;
        if (j>=0) samples[side][j] = elapsed;
        if (key === "submit" && j%32===0) ctx.getImageData(0,0,1,1);
      }
      samples.forEach((times,side)=>{
        times.sort();
        rows[side][key] = times[300];
        rows[side][key+"95"] = times[570];
      });
    }
    rows[0].KiB = isolatedAllocation(ref,i);
    rows[1].KiB = isolatedAllocation(null,i);
    console.log(workloads[i] || "Level 298", {before:rows[0],after:rows[1]});
    for (const key of ["submit","raster"]) assert(rows[1][key] <= rows[0][key]*1.25, key+" over budget");
  }
  return;
}
function polishGuard(ref,review) {
  const digest=data=>require("node:crypto").createHash("sha256").update(data).digest("hex");
  const rows={times:[],rates:[],alloc:[],frames:0};
  companionGame().materials();
  for(const kind of ["home","sill","shelf","nap","basket","purr","mycat"]) {
    const trace=companionGame().trace(kind,30,digest);
    for(const hz of [60,120]) assert.deepEqual(companionGame().trace(kind,hz,digest),trace,kind+" at "+hz+" Hz");
    rows.frames+=trace.length;
    companionGame().resume(kind);
  }
  console.log(rows.frames+" identical RGBA frames at 30/60/120 Hz, loaded cushions, shadow coverage, purr and resume pass");
  companionGame().drift();
  console.log("10,000 render passes, balanced saves and identity transforms");
  for(const i of [7,8]) {
    // The ordinary guard also works in a source archive without Git.
    const before=ref ? isolatedAllocation(ref,i) : i===7 ? 36 : 50;
    const after=isolatedAllocation(null,i);
    console.log(workloads[i],"KiB/render",before,after);
    rows.alloc.push([before,after]);
    if(i===7) assert(after<=before*.70,"Home must cut allocation by at least 30%");
  }
  for(const where of ["home","room","mycat"]) {
    const rate=[];
    for(const [calm,quiet] of [[false,false],[true,false],[true,true]]) {
      const pair=(ref?[ref,null]:[null]).map(version=>companionGame(version).rate(where,calm,quiet));
      if(quiet || !calm) assert.equal(pair.at(-1),quiet?20:60);
      rate.push(pair);
    }
    console.log(where,"normal, Calm and quiet Calm draws/s",rate);
    rows.rates.push(rate);
  }
  if(!review) return;
  for(let i=0;i<workloads.length;i++) {
    const row=[];
    for(const readback of [false,true]) {
      const a=benchmark(ref,i,readback), b=benchmark(null,i,readback);
      row.push([a[0],b[0]]);
      if(!readback) row.push([a[1],b[1]]);
    }
    console.log(workloads[i],"median, p95, median with readback",JSON.stringify(row));
    rows.times.push(row);
  }
  polishSheet(ref,rows);
}

function qa2Sheet(ref) {
  // Fixed logical crops, identical for both builds. Middle columns in
  // the slow rows are 5 updates apart at 240 Hz (1/48 real second).
  const rows = [
    ["N1","Rise interrupted at .450 s",[27,28,36,45],112,440,146],
    ["N2","Home title and hearts",[1,3,7,11],333,101,178],
    ["N3","Second wizard tap at .100 s",[6,7,10,19],188,163,237],
    ["N4","Stretch • seed 49",[95,109,120,135],210,484,166],
    ["N5","Post • (111,354)",[28,33,41,54],136,367,114],
    ["N5b","Post • (120,331)",[48,54,60,72],136,361,124],
    ["N5c","Shelf • (84,255)",[68,73,82,97],108,236,95],
    ["N6","Landing • ¼ speed",[256,261,266,271,276,281,286,291],104,243,67,240],
    ["N7","Nose • braking",[120,126,131,140],218,424,105],
    ["N7b","Nose • sill flight",[24,30,35,41],216,286,180],
    ["N8","Far forepaw • ¼ speed",[65,70,75,80],96,471,68,240],
    ["N8b","Gather • ¼ speed",[879,884,889,894],280,469,69,240],
    ["N9","Calm • wizard and scarf",[1,3,6,9],188,365,235],
    ["B11","Box • age from selection",[0,6,11,15],215,631,415],
    ["B11L","Box • 667 × 375",[15],333.5,187.5,375],
    ["B14","Sun • hold from 1.700 to 1.867 s",[102,107,112,147],175,413,155],
  ];
  const half=840, band=258, sheet=createCanvas(half*2+36,64+rows.length*band);
  const c=sheet.getContext("2d");
  c.fillStyle="#232141"; c.fillRect(0,0,sheet.width,sheet.height);
  const title=(s,x,y,color="#fff",size=16)=>{
    c.font="bold "+size+"px Helvetica"; c.fillStyle=color; c.fillText(s,x,y);
  };
  for (const before of [true,false]) {
    const left=before?12:half+24;
    title(before?"BEFORE   /   "+ref:"AFTER   /   working tree",left,40,before?"#ffc3af":"#82ebcc",23);
    rows.forEach(([id,name,frames,cx,cy,size,hz=60],r)=>{
      const top=64+band*r, tile=half/frames.length, wide=id==="B11L";
      title(id+"    "+name,left,top+14);
      const draw=(canvas,i,q)=>{
        const x=left+tile*frames.indexOf(i), y=top+23, w=wide?352:Math.min(tile-2,198), h=198;
        c.drawImage(canvas,cx-(wide?667:size)/2,cy-(wide?size:size*h/w)/2,wide?667:size,wide?size:size*h/w,x,y,w,h);
        const note=id.startsWith("N5") ? q.zone || "prop" : id==="B14" ? q.pets?"pet":q.last :
          id.startsWith("B11") ? q.invite?"buy invite":"preview" : "";
        title((i/hz).toFixed(3)+" s   "+note,x,top+242,"#dddaf8",14);
        if (wide) title("Room height   "+Math.round(q.height)+" px",x+w+25,top+110);
      };
      companionGame(before?ref:null,id==="N4"?49:34).replay(id,frames,draw,hz);
    });
  }
  fs.writeFileSync("review-fixanim.png",sheet.toBuffer("image/png"));
}

if (process.argv[2] === "--fixanim") {
  qa2Sheet(process.argv[3] || "HEAD");
  return;
}
if (process.argv[2] === "--animfix") {
  animSheet(process.argv[3] || "HEAD");
  return;
}
if (polish) {
  polishGuard(process.argv[3] || "HEAD",true);
  return;
}
// ----- ROOM-B · activity integration and phone regressions -----
function roomBFixture() {
  function setup(view, seed, sp, variant) {
    S = freshSave();
    const dress = seed === 71;
    Object.assign(S,{hero:"k",roomView:view,setup:true,feather:true,sound:false,music:false,calm:false,
      hat:dress ? view===1 ? "party" : "santa" : "", neck:dress ? view===1 ? "scarf" : "sweater" : ""});
    S.stars[249]=S.stars[699]=3;
    S.room.put = [
      {shelf:"s_books",sill:"l_fishbowl",plant:"t_fern",post:dress?"o_cactus":"o_rope",bed:dress?"b_round":"b_basket",
        rug:"u_round",cush:"c_round",toy:dress?"y_mouse":"y_yarn",bowl:"d_basic"},
      {kfridge:"kr_white",kcounter:"kc_wood",kstove:"ks_white",ktable:"kt_round",krug:"kru_fish",kbowl:dress?"kb_fountain":"kb_twin"},
      {gtree:"gt_round",gbench:"gn_wood",gflower:"gb_daisy",gbird:"gh_box",gpond:"gp_lily",ghammock:"gm_stripe",gtoy:dress?"gy_butterfly":"gy_ball"}
    ][view];
    xmasYear=dress?2026:0;
    Object.assign(window,{innerWidth:375,innerHeight:812,devicePixelRatio:1});
    resize(); roomFit = time = screenAt = 0;
    screen="room"; opening=overlay=press=beanPointer=roomPaused=null; roomFx.length=0;
    Math.random=seededRandom(seed);
    pet=newPet();
    if (sp) {
      const to = petDestination(sp);
      if (variant) to.plan=petPlan(to,{random:()=>variant});
      petArrive(pet,to); pet.rest=0;
    }
  }
  function paint() {
    particlesDrawn=0; buttons = []; ctx.clearRect(0,0,W,H); drawRoomView(curRoom());
    return {cv, ...roomAt, x:pet.x, y:pet.fy};
  }
  function advance(t,hz=96) {
    while (time<t-1e-9) {
      const dt=Math.min(1/hz,t-time); time+=dt; roomUpdate(dt);
    }
    return petMotion(pet);
  }
  function run(view,seed,hz=96) {
    setup(view,seed);
    const b=pet.life, visits=[], spans=[], blinks=[];
    let on=0, busy=0, off=0, prev, first, wash=0;
    for(let i=1;i<=180*hz;i++) {
      time=i/hz; roomUpdate(1/hz);
      // Cover the observation routes too, including the seasonal starting
      // mark. Measure the world prints throughout each swing and stance.
      if (pet.move?.gait===1) for (const {wx:x,wy:y} of pet.move.paws) {
        if (view===1) assert(x<110 || x>233 || y<335 || y>404,"table "+[x,y]);
        if (view===2) assert(Math.hypot((x-214)/70,(y-362)/24)>1,"pond "+[x,y]);
      }
      if (!b.weight) off++;
      if (b.closedAt!=null && b.closedAt!==prev) {
        prev=b.closedAt; blinks.push([time,b.blink]);
      }
      if (b.action?.name==="wash" && first!==b.action) { wash++; first=b.action; }
      const sp=pet.move ? "trip" : pet.at?.sp || "free";
      let span=spans.at(-1);
      if(span?.sp!==sp) {
        span={sp,from:(i-1)/hz}; spans.push(span);
        if(pet.at && !pet.move) visits.push(sp);
      }
      span.to=time;
      if (!pet.move && pet.at) {
        busy++;
        if (b.weight>=.7) on++;
      }
    }
    return {visits,spans,blinks,wash,face:on/busy,off:off/hz};
  }
  function homeBlinks(seed) {
    setup(0,seed);
    screen="home"; homeCat.enter=-1; xmasYear=0;
    let count=0, last;
    // A full awake minute before Home's first scheduled nap.
    for(let i=1;i<=60*96;i++) {
      time=i/96; homeUpdate(1/96,time);
      const at=homeCat.life.closedAt;
      if(at!=null && at!==last) { count++; last=at; }
    }
    return count;
  }
  function calmVisits(view) {
    setup(view,12345);
    S.calm=true;
    advance(180,30);
    assert(!pet.move && !pet.at && !roomFx.length);
    for(const sp of petSpots()) {
      petVisit(sp);
      const start=time;
      for (const t of [.08,.7,1.28,2.36]) {
        const m=advance(start+t,30); paint();
        assert(!pet.move && !roomFx.length && !pet.options.contact && !pet.options.hop);
        assert(!m.roll && !m.bat && !m.chase && !m.dip && !m.scratch && !m.nudge && !m.knead &&
          !m.groom && !m.lift && !m.sway && !m.chatter && !m.tailWag(.12), "Calm "+sp);
      }
    }
  }
  // Follow the painted tip as the floor layout changes. Exercise the
  // overlap with a background visit and the bare gap just beyond the fur.
  function plumePoint(view, gap=false) {
    // Put the actual exposed tip over a visit, then sample both sides
    // of its contour. No dependency on the scheduler's choice of seat.
    const sp=["bed","krug","gpond"][view], at=SPOT_AT[sp];
    const v=pet.life.bounds.view, tip=pet.life.bounds.pose.tail;
    const dir=v.flip?-1:1;
    pet.x=at.x-dir*v.scale*tip[12]; pet.fy=at.y-12-v.scale*tip[13];
    paint();
    const {k,ox,oy}=roomAt;
    return [ox+k*at.x,oy+k*(at.y-12-(gap?12:0))];
  }
  function tail(view,stroke=false) {
    setup(view,12345); advance(1); paint();
    const [x,y]=plumePoint(view);
    assert(buttons.some(b=>b.visit && x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h));
    assert.equal(beanHit(pet.life,x,y)?.zone,"tail","tail "+view+" "+JSON.stringify(roomAt));
    dispatch("pointerdown",x,y);
    assert.equal(beanPointer?.zone,"tail");
    if(stroke) dispatch("pointermove",x+25,y+11);
    advance(1+1/12); dispatch("pointerup",x,y);
    assert.equal(pet.pets || 0,stroke ? 0 : 1);
    assert(!pet.last && !pet.move && !pet.feather);
  }
  function guard() {
    const home = (homeBlinks(12345)+homeBlinks(71))/2;
    console.log("Home awake blinks/min",home);
    for (const view of [0,1,2]) {
      calmVisits(view);
      setup(view,12345); advance(1); paint();
      const [x,y]=plumePoint(view,true);
      assert(!beanHit(pet.life,x,y));
      dispatch("pointerdown",x,y);
      assert.equal(beanPointer?.visit,["bed","krug","gpond"][view]);
      dispatch("pointerup",x,y);
      assert(pet.move && !pet.pets);
      tail(view); advance(2.25); assert(!pet.move);
      tail(view,true);
      for(const seed of [12345,71]) {
        const {visits,face,blinks,wash,off}=run(view,seed);
        console.log("ROOM-B",view,seed,visits.join(" "),face.toFixed(3),"face",off.toFixed(1),"off",blinks.length,"blinks",wash,"washes");
        assert(face>=.70 && blinks.length>=23 && blinks.length<=42);
        assert(Math.abs(blinks.length/3-home)<=.25*home);
        const order=run(view,seed,30).visits;
        for(const hz of [60,120]) assert.deepEqual(run(view,seed,hz).visits,order);
        for(const required of [["post"],["kview","kshelf","kcounter"],["gbird","gpond"]][view])
          assert(order.includes(required),"missing "+required);
        assert(new Set(visits).size>=4 && !visits.some((sp,i)=>sp===visits[i-1] && sp===visits[i-2]));
      }
    }
    for(const hz of [30,60,120]) {
      // Check the *mapped* pose, including the protected contact window.
      setup(0,12345,"sill");
      advance(2.18,hz); paint();
      assert(pet.options.blink>.95 && pet.options.pupil>0 && pet.options.gazeY<0);
      setup(0,12345,"post",.2);
      advance(.98,hz); paint();
      assert(pet.life.bounds.points.paws.LF.planted && pet.life.bounds.points.paws.RF.planted);
      assert.equal(advance(3.23,hz).scratch,0);
      for(const [view,sp] of [[0,"bed"],[0,"cush"],[2,"ghammock"]]) {
        setup(view,12345,sp,.5);
        if(sp==="cush") for(const t of [.36,.815,1.27])
          assert(Math.abs(advance(t,hz).knead)>.97);
        const start=advance(2.5,hz);
        assert.equal(start.wake,0);
        assert.equal(advance(5.5,hz).wake,0);
      }
      for (const seed of [71,12345]) {
        setup(1,seed,"kbowl");
        const m=advance(.70,hz); paint();
        assert.equal(m.dip,1);
        assert.equal(pet.options.bite,m.bite);
        for(const d of ["LF","RF"]) assert(pet.life.bounds.points.paws[d].planted);
        assert(seed===71 ? m.lap>.99 && !m.bite : m.bite>.9 && !m.lap);
        assert.equal(advance(1.28,hz).lap>.99,seed===71);
      }
      setup(0,12345,"sun");
      for(let i=hz;i<=3*hz;i++) {
        const m=advance(i/hz,hz);
        const q=petRig(pet,m);
        assert(m.roll>.99 && q.sideLie>.99 && q.roll>1.1 && q.head.y>-33 && m.shadowWidth>.1);
      }
      for(const [v,name] of [[.1,"leave"],[.5,"chase"],[.9,"pounce"]]) {
        setup(2,12345,"gtoy",v);
        assert.equal(advance(.7,hz).bat,1); paint();
        assert(pet.life.bounds.points.paws.RF.planted);
        const x=advance(1.38,hz).toy.pivot.x;
        const m=advance(1.8,hz);
        assert.equal(m.toy.outcome,name); assert.equal(m.toy.pivot.x,x);
        const flight=advance(2.09,hz);
        assert.equal(flight.bound>0,name==="pounce");
        if(name==="chase") paint();
        assert.equal(advance(2.36,hz).chase>0,name!=="leave");
        if(name==="pounce") paint();
        if(name!=="leave") {
          assert(pet.life.bounds.points.paws.LF.planted);
        }
        assert.equal(advance(3.3,hz).bat,0);
        advance(5.9,hz);
        assert.equal(petVisibleToy(pet,"gtoy").pivot.x,x,"toy rewound");
      }
    }
  }
  function scene(view,sp,id,hero="k",walk=false) {
    setup(view,12345);
    S.hero=hero; S.neck=hero==="k" && id ? "sweater" : "";
    if (id) S.room.put[sp]=id;
    if (sp==="floor") { S.room.put={}; pet=newPet(); }
    const to=sp==="floor" ? {...petHome(),sp,pose:"mat"} : petDestination(sp);
    to.plan=petPlan(to,{random:()=>sp==="gtoy" ? .9 : .2});
    if (walk) {
      to.plan=petPlan(to,{random:()=>.6});
      petGo(pet,to);
      return pet.move.dur-pet.move.t;
    }
    petArrive(pet,to); pet.rest=0;
  }
  function matGuard(raster) {
    const rugs = ROOM_ITEMS.filter(q=>q.spot==="rug" || q.spot==="krug");
    let spread=0, interruptions=0, peak=0;
    const sample = m => {
      const q=petRig(pet,m), contact=CatRig.anchors(q,m.view).paws;
      const fields=[m.x,m.y,m.sx,m.sy,m.head,m.haunch,m.angle,m.shift,m.bow,m.press,m.flip,
        m.rake,m.postAngle,m.scratch,m.smile,m.roll,m.tailWag(.12)];
      for (const d of [-1,1]) {
        const pt=contact[d<0?"LF":"RF"];
        fields.push(pt.x,pt.y);
      }
      return fields;
    };
    const surface = () => {
      ctx.clearRect(0,0,W,H);
      drawThing(pet.at.sp,pet.at.id,petMotion(pet));
      return ctx.getImageData(0,0,W,H).data;
    };
    for (const {spot:sp,id} of rugs) {
      scene(Number(sp==="krug"),sp,id);
      const pristine=raster && surface();
      const m=advance(.94);
      assert(m.bow===1 && m.press>.96 && m.flip>.96);
      if (raster) assert.notDeepEqual(surface(),pristine);
      advance(3.78);
      assert(!m.press && !m.flip && !m.bow);
      if (raster) assert.deepEqual(surface(),pristine);
      for (const u of [.2,.6,.9]) {
        const plan=petPlan(pet.at,{random:()=>u});
        assert.equal(plan.pulls,u<.75?6:0);
        assert.equal(!!plan.hold,u>.48);
        pet.at.plan=plan; pet.since=time-plan.rollAt-1;
        assert.equal(petMotion(pet).roll,u>.48?1:0);
      }
    }
    for (const sp of ["rug","krug","floor","post"]) {
      const view=Number(sp==="krug");
      let trace;
      for (const hz of [30,60,120]) {
        scene(view,sp);
        const run=[];
        for (let i=1;i<=hz*(sp==="floor"?2.8:sp==="post"?3.3:3.9);i++) {
          const m=advance(i/hz,hz);
          if (i%(hz/30)) continue;
          run.push(...sample(m));
          if (raster && i%(hz/10)===0) {
            paint();
            assert(particlesDrawn<=24);
            const h=pet.life.bounds;
            run.push(h.hx,h.hy,...h.pose.tail);
          }
        }
        trace ||= run;
        assert.equal(run.length,trace.length);
        run.forEach((v,i)=>spread=Math.max(spread,Math.abs(v-trace[i])));
        assert(spread<1e-7,sp+" rate spread "+spread);
      }
      scene(view,sp);
      advance(1.02);
      if (raster) {
        paint();
        if (sp!=="floor") assert(particlesDrawn>0 && particlesDrawn<=24);
      }
      S.calm=true;
      for (const t of [1.03,1.24,1.47,2.1,2.62]) {
        const m=advance(t,30);
        if (raster) paint();
        assert(!m.bow && !m.press && !m.matWeight && !m.flip && !m.postAngle &&
          !m.scratch && !m.tailWag(.12) && !Object.keys(pet.motion.view.targets).length && !particlesDrawn, "Calm "+sp);
      }

      scene(view,sp);
      paint();
      const dest=pet.at;
      // Exercise each exit on every 60 Hz sample, including the second
      // post bout and the transition from the bow to a roll.
      dest.plan=petPlan(dest,{random:()=>sp==="post" ? .9 : .6});
      for (let frame=0;frame<dest.plan.duration*60;frame++) {
        for (const exit of ["tap","feather","leave","decorate"]) {
          roomFx.length=0; decorating=false; roomPaused=null;
          time=0; pet.tapT=pet.purred=-9; pet.feather=null; pet.aside=false; petArrive(pet,dest);
          time=pet.clock=frame/60;
          const before=sample(petMotion(pet));
          if (exit==="tap") { pet.pets=0; petCat(true); }
          if (exit==="feather") dragFeather(pet,180,280);
          if (exit==="leave") roomLeave();
          if (exit==="decorate") { decorating=true; petPlace(pet); }
          const after=sample(petMotion(pet));
          before.forEach((x,i)=>assert(Math.abs(x-after[i])<1e-7,sp+" snapped on "+exit+" "+frame+" field "+i));
          let prev=pet.motion.bow+pet.motion.scratch;
          for (let j=1;j<=22;j++) {
            time=(frame+j)/60;
            const m=petMotion(pet), weight=m.bow+m.scratch;
            peak=Math.max(peak,Math.abs(weight-prev));
            assert(weight<=prev+1e-8 && peak<.071);
            prev=weight;
          }
          assert(!prev && !pet.motion.roll && !pet.motion.press && !pet.motion.flip && !pet.motion.postAngle);
          interruptions++;
        }
      }
      // Follow the painted paw beyond the release. A smooth outgoing
      // weight alone can hide a one-frame switch to a raised wrist.
      for (const feather of [true,false]) for (const t of [.46,.93,1.25,1.68,2.05]) {
        decorating=false; roomPaused=null;
        scene(view,sp); roomAt=roomLayout(0); advance(t,60);
        const track = () => {
          particlesDrawn=0;
          drawPetBody(pet,petMotion(pet));
          const h=pet.life.bounds, points=[];
          for (const d of [-1,1]) {
            const pt=h.points.paws[d<0?"LF":"RF"];
            points.push(pt.x,pt.y);
          }
          return points;
        };
        let prev=track();
        if (feather) dragFeather(pet,240,200);
        else { beanReact(pet.life,"paw",1); petCat(true); }
        for (let i=1;i<=38;i++) {
          advance(t+i/60,60);
          const xy=track();
          for (const j of [0,2]) {
            const delta=Math.hypot(xy[j]-prev[j],xy[j+1]-prev[j+1]);
            assert(delta<(sp==="post"?9:6),sp+" wrist jump "+delta+" at "+t+" + "+i);
          }
          prev=xy;
        }
      }
      decorating=false; roomPaused=null;
    }
    setup(0,12345); S.room.put={}; pet=newPet(); pet.life.random=()=>0;
    petIdle(pet); assert.equal(pet.at.sp,"floor");
    S.room.own=["kru_fish"]; pet=newPet(); pet.life.random=()=>0;
    petIdle(pet); assert.notEqual(pet.at?.sp,"floor");
    console.log(rugs.length,"rugs restored,",interruptions,"scratch exits, peak weight step",peak,"rate spread",spread);
  }
  return {setup,paint,advance,run,tail,guard,scene,matGuard};
}
// Full-width crops of the actual 375 px room. Use the same clock and
// furnishings on both sides of each comparison.
function matSheet(ref) {
  const old = roomBGame(ref), live = roomBGame();
  const mat = [0,.27,.57,.78,.92,1.01,1.24,1.33,2.52,2.82,3.33,3.77];
  const post = [.12,.48,.78,.98,1.07,1.3,1.40,1.62,1.94,2.32,2.78,3.18];
  const watch = [0,.28,.54,.8,1.08,1.33,1.61,1.95,2.27,2.58,2.99,3.64];
  const chase = [1.7,1.89,2.09,2.3,2.46,2.78,2.95,3.08,3.21,3.34,3.52,3.75];
  const rows = [];
  for (const [v,sp,id,name] of [[0,"rug","u_stripe","Bedroom   /   Striped rug"],
    [0,"rug","u_paw","Bedroom   /   Paw rug"],[1,"krug","kru_fish","Kitchen   /   Fish mat"]]) {
    for (const [hero,title] of [["k","Bean in sweater"],["f","Frieda"],["g","Meowsy"]])
      rows.push([live,name+"   /   "+title,v,sp,mat,hero,id]);
  }
  rows.push([live,"Bedroom   /   Step on, scratch, then roll",0,"rug",
    [-1.3,-.86,-.44,.26,.78,1.24,2.52,3.33,4.12,4.49,5.62,7.64],"k","u_round"]);
  rows.push([live,"Bare floor   /   Bean",0,"floor",[0,.27,.55,.78,.92,1.01,1.24,1.33,1.56,1.83,2.4,2.8]]);
  for (const [v,sp,times,name] of [[0,"post",post,"Rope post"],[2,"gtoy",chase,"Ball   /   Pounce and return"],
    [2,"gpond",watch,"Pond   /   Peer down"],[1,"kcounter",watch,"Kitchen   /   Look up at the counter"]]) {
    for (const g of [old,live]) rows.push([g,(g===old?"Before":"After")+"   /   "+name,v,sp,times]);
  }
  const w=375, h=216, stride=h+56, sheet=createCanvas(12*w,rows.length*stride);
  const c=sheet.getContext("2d");
  rows.forEach(([g,name,v,sp,times,hero,id],i)=>{
    const y=i*stride;
    c.fillStyle=g===old?"#57485c":"#203f50"; c.fillRect(0,y,sheet.width,stride);
    c.fillStyle="#fff6e2"; c.font="bold 19px Helvetica";
    c.fillText(name,12,y+23);
    const arrival=g.scene(v,sp,id,hero,times[0]<0) || 0;
    times.forEach((t,j)=>{
      g.advance(arrival+t,120);
      const {cv,oy,k}=g.paint();
      const top=Math.round(oy+k*(sp==="post"?142:v===1?154:229));
      c.drawImage(cv,0,top,w,h,j*w,y+32,w,h);
      c.fillStyle="#fff6e2"; c.font="15px Helvetica"; c.fillText(t.toFixed(2)+" s",j*w+14,y+stride-7);
    });
  });
  fs.writeFileSync("review-mat.png",sheet.toBuffer("image/png"));
}
if(process.argv[2]==="--mat") {
  matSheet(process.argv[3] || "HEAD");
  return;
}

function roomBGame(ref=null) { return companionGame(ref,12345,roomBFixture); }
// ----- END ROOM-B -----

// Replay a level that reaches every tier before the last cat.
// Peak-stretch bounds must clear both the current and destination tiles.
function comboChecks() {
  return path => {
    opening = null;
    for (const [w,h,top,bottom] of [[320,568,20,0],[375,667,0,0],[430,932,59,34]]) {
      Object.assign(window, {innerWidth:w,innerHeight:h,devicePixelRatio:1});
      safeArea = () => ({ t:top, b:bottom });
      resize();
      for (const calm of [false,true]) {
        S = freshSave();
        Object.assign(S,{setup:true, sound:false, music:false, calm});
        S.twists = FUN_CARDS.map(cardOf);
        startLevel(24);
        const advance = frames => {
          for (let i = 0; i < frames; i++) { time += 1/60; update(1/60); }
          render();
          assert(particlesDrawn <= (calm ? 0 : 24));
        };
        function inspect() {
          const p = popups[0], lane = p?.lane;
          assert(lane && (!p.word || lane.bw > lane.badge), [w,h,calm,p?.count]);
          const {x,y,half,head} = lane;
          assert(x >= half && x <= W - half && y >= topY + 112 + head && y <= H - bottom - 92 - head);
          const clear = (r,c) => assert(Math.abs(gx+(c+.5)*cell-x) >= half+cell/2 ||
            Math.abs(gy+(r+.5)*cell-y) >= head+cell/2, [w,calm,p.count,r,c]);
          for (const b of beds.concat(leaving)) for (const [r,c] of b.cells) {
            clear(b.r+r, b.c+c);
            clear(b.y+r, b.x+c);
          }
          floorCats.forEach((row,r) => row.forEach((cat,c) => { if (cat) clear(r,c); }));
        }
        advance(120);
        const seen = [];
        for (const [id,dr,dc] of path) {
          const before = catsLeft;
          assert(doStep(beds.find(b => b.id === id), dr, dc));
          advance(10);
          if (before !== catsLeft && combo >= 3) {
            inspect();
            if (popups[0].word && !popups[0].nap) seen.push(combo);
          }
          if (combo === 10) break;
        }
        assert.deepEqual(seen, [3,5,7,10]);
        advance(Math.ceil((COMBO_WINDOW + .12) * 60));
        assert(popups[0].finale);
        inspect();
      }
    }
    // Exercise the actual bell scheduling with a silent Web Audio stand-in.
    const notes = [], muted = [];
    actx = { state:"running", currentTime:1, createGain:() => ({
      connect(){}, gain:{setTargetAtTime:v => muted.push(v)}
    }) };
    tone = (f,d,o) => notes.push([f,o.at,o.vol]);
    sfx.combo(1); sfx.cascade(10);
    assert.equal(notes.length,0);
    S.sound = true;
    for (const calm of [false,true]) {
      S.calm = calm;
      notes.length = 0;
      sfx.cascade(10);
      const fundamental = notes.filter((_,i) => i % (calm ? 2 : 3) === 0);
      assert.equal(fundamental.length,calm ? 4 : 8);
      fundamental.forEach(([freq,at,vol],i) => {
        assert(!i || freq > fundamental[i-1][0]);
        assert(Math.abs(at - 1 - i*.08) < 1e-8);
        assert(!calm || vol < .05);
      });
      cancelCombo();
      assert.equal(bellBus,null);
    }
    assert.deepEqual(muted,[0,0]);
    const recordings = [];
    playRec = (id,o) => { recordings.push([id,o.rate,o.delay,o.vol]); return true; };
    for (const calm of [false,true]) {
      S.calm = calm;
      for (let i = 0; i <= 10; i++) {
        notes.length = 0;
        const delay = i % 2 ? .09 : 0;
        sfx.tuck(i, delay);
        assert.deepEqual(recordings.pop(), [i ? "tuck2" : "tuck", 2 ** (Math.min(i,8)/12), delay, delay ? .75 : 1]);
        assert.equal(notes.length > 0, i > 0 && (!calm || i % 2 === 0));
      }
    }
    S.music = true;
    for (const id of TRACK_IDS) {
      S.track = id;
      notes.length = 0;
      sfx.cascade(4);
      assert(Number.isFinite(BELL_ROOT[id]));
      assert.equal(notes[0][0], 440 * 2 ** ((BELL_ROOT[id] - 69) / 12));
    }
    console.log("Tuck tiers, chain end, phone clearances, muted and Calm bells pass");
  };
}

// Two independent lanes for a complete run. Keep --part for debugging.
const full = process.argv.length === 2;
if (full) {
  const child = require("node:child_process").spawn(process.execPath, [__filename,"--ink"], {stdio:"inherit"});
  child.on("exit", code => { if (code !== 0) process.exitCode = 1; });
}
const part = process.argv[2] === "--part" ? +process.argv[3] : 0;
if (process.argv[2] === "--part" && ![1,2,3,4,5].includes(part)) throw Error("Use --part 1..5");
const runs = n => part ? part === n : full ? n===1 || n===4 || n===5 :
  process.argv[2] === "--ink" ? n===2 || n===3 : true;
async function runChecks() {
const checks = game(null, poseCanvas());
if (runs(1)) {
  companionGame(null,34,comboChecks)(JSON.parse(fs.readFileSync("tools/solutions.json","utf8"))[24]);
  roomBGame().guard();
  roomBGame().matGuard(true);
  game().friedaGuard();
  companionGame().guard();
  game(null,poseCanvas()).jointGuard();
}
if (process.argv[2] === "--life") { lifeSheet(process.argv[3] || "HEAD"); process.exit(0); }
if (rig) {
  const ref = process.argv[3] || "HEAD";
  rigSheet(ref);
  await game(ref).rigInk(true);
}
if (runs(2)) {
  checks.followGuard();
  checks.timing();
  checks.walkGuard();
  checks.cadence(false);
  checks.guard();
}
if (runs(3)) { await game().rigInk(false); await game().visibility(); }
if (!review) {
  // BASELINE.md §6 gives the reference KiB per render. --polish
  // additionally samples the requested Git revision on the same machine.
  if (runs(4)) companionGame().travelGuard(bytes=>require("node:crypto").createHash("sha256").update(bytes).digest("hex"));
  if (runs(4)) { qa2Guard(); await companionGame(null,12345,floorGuard,true); }
  if (runs(5)) {
    animGuard();
    polishGuard(null,false);
  }
  return;
}
if (!review || rig) process.exit(0);
if (catwalk) { await walkSheet(); process.exit(0); }
const rows = [];
let baseline;
for (const before of [true, false]) {
  const g = game(before ? process.argv[3] || "HEAD" : null);
  const digest = data => require("node:crypto").createHash("sha256").update(data).digest("hex");
  // Exact silhouette, even on antialiased edges. Bound colour on
  // premultiplied RGB so near-transparent pixels cannot amplify rounding.
  const { deflateSync, inflateSync } = require("node:zlib");
  let maxChannel = 0, maxMean = 0;
  const boardColours = [];
  function average(data) {
    const rgb = [0,0,0];
    let n = 0;
    for (let i=0; i<data.length; i+=4) if (data[i+3] === 255) {
      n++;
      for (let c=0; c<3; c++) rgb[c] += data[i+c];
    }
    assert(n > 0);
    return rgb.map(v=>v/n);
  }
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const pixels = g.pixels((data,id,trace) => {
    const geometry = digest(trace);
    if (before) return { geometry, rgba: deflateSync(data,{level:1}) };
    const expected = baseline.result[id];
    assert.equal(geometry,expected.geometry,id+" drawing geometry");
    const base = inflateSync(expected.rgba);
    assert.equal(data.length,base.length);
    // Compare whole, opaque sleepers at the cached board size. A bounded
    // per-pixel change alone would still permit desaturating all the coats.
    if ("kgobwpm".includes(id[0]) && id.endsWith("///floor/3")) {
      const old = average(base), now = average(data);
      for (const other of boardColours) {
        assert(distance(now,other.now) >= distance(old,other.old), id+" lost contrast with "+other.id);
      }
      boardColours.push({old,now,id});
    }
    let sum = 0, weight = 0, peak = 0;
    for (let i=0; i<data.length; i+=4) {
      const a = data[i+3];
      if (a !== base[i+3]) assert.fail(id+" alpha at pixel "+i/4);
      if (!a) continue;
      weight += a;
      for (let c=0; c<3; c++) {
        const delta = Math.abs(data[i+c]-base[i+c])*a;
        sum += delta;
        peak = Math.max(peak,delta/255);
      }
    }
    const mean = sum/(3*weight);
    assert(peak <= 80 && mean <= 12, id+" colour drift, peak "+peak+", mean "+mean);
    maxChannel = Math.max(maxChannel,peak);
    maxMean = Math.max(maxMean,mean);
    return geometry;
  }, baseline?.keys);
  if (before) baseline = pixels;
  else {
    assert.equal(boardColours.length,7);
    assert.equal(pixels.hits,baseline.hits);
    assert.deepEqual(Object.keys(pixels.result),Object.keys(baseline.result));
    console.log(Object.keys(pixels.result).length+" exact alpha and geometry matches, "+
      pixels.hits+" cached head draws, max RGB delta "+maxChannel.toFixed(2)+", worst mean "+maxMean.toFixed(2));
  }
  if (process.argv.includes("--no-sheet")) continue;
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
if (process.argv.includes("--no-sheet")) return;
const sheet = createCanvas(2000, rows.length * 242);
rows.forEach((strip, i) => sheet.getContext("2d").drawImage(strip, 0, i * 242));
fs.writeFileSync(phaseTwo ? "review-catanim2.png" : "review-catanim.png", sheet.toBuffer("image/png"));
}
runChecks().catch(error => { console.error(error); process.exitCode = 1; });
