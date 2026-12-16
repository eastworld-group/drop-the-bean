---
name: visual-qa
description: "Use to inspect animation defects, compare PNG contact sheets, measure pixel identity, foot drift and outfit occlusion with tools/check-catanim.js, tests/selftest.js, js/art.js and js/room.js."
---

# Visual QA for Drop the Bean

## 1. Scope in this repo

- `tools/check-catanim.js:1–113` provides `poseCanvas`, `game`, `harness`, `reset`, `visit`, `room` and `frame`.
- `game(ref)` reads tracked scripts from a Git ref. `game()` loads working files in `index.html` order.
- It omits `js/main.js` and stubs `stageTime=()=>time`. Only the running game can demonstrate real frame pacing.
- `poses` and `phaseTwo` around 113–240 supply action rows. `pixels` at 241 captures RGBA buffers.
- `guard` at 274 checks reach, `timing` at 477 checks sampled clocks and `walkGuard` at 602 checks stance.
- `visibility` at 688 measures surviving ink. `film` at 790 and `walkSheet` at 842 compose gait strips.
- `js/room.js:1269,1563,1964,2027` maps `petTracks` through `petMotion`, `petLocal` and `drawPetBody`.
- Trace `wx,wy,lift,unfold`, root `x,y,s,sx,sy,angle`, `rake,postAngle,landing,rearLanding` and `tailWag(.12)`.
- `js/art.js:828–1031,1309–1531` contains `catPaw`, `catForeleg`, `drawCat`, `catCoat`, `paintHead` and `drawNapHead`.
- `js/screens.js:213,1509,1713` draws Home, floor and tuck poses. `tests/selftest.js:638` checks motion and skip.

## 2. Technical knowledge and math

### Triage by symptom

| Defect | Evidence to gather | First boundary to inspect |
|---|---|---|
| Jitter | Alternating sign errors at constant target or consecutive redraws | `catNeck` timestamp, device-pixel alignment |
| Clipping | Contour cut flat against a crop, shelf or rim | Compare full canvas with tile, inspect save/clip/restore |
| Floating | Gap from toe or belly to its support | `p.fy`, `catFit` pivot, `m.sink`, grounding oval |
| Foot slide | Moving world center during loaded stance | `foot.wx,wy` vs transformed `catPaw` |
| Popping | Single abrupt pose, alpha or size jump | Trip handoff, cached head, wake thresholds, Calm toggle |
| Sync | Simultaneous inert parts or delayed impact reaction | Plot eyes, head, contact, object and tip times |
| Silhouette | Four spread toes, thin arms, flattened torso | `catWalkLeg` angle and `catTorso` scales |
| Z-order | Wrong wrist, plume seam or cheek hidden | `postEdge`, front plume clip, final grooming pass |
| Outfit misfit | Detached seam, hat slip or covered paw | `catHeadPose`, `catSweater`, `trailHat`, parent transforms |

For a local paw center (x,y) project the full Canvas transform before measuring in room space.
Use no review zoom for the measurement, or invert the camera transform first.

```js
const {a,b,c,d,e,f} = ctx.getTransform();
const X = a*x + c*y + e, Y = b*x + d*y + f;
const err = Math.hypot(X-foot.wx,Y-foot.wy)*170/(pet.k*PET_S);
```

Only count `lift===0 && unfold===1`. Also compare to the first loaded sample of that same stance.
Discard the saved reference on swing. Check the near and far leg separately through perspective ramps.

### Compare pixels

Keep backend, resolution, DPR, seed, coat, pose times, crop and background identical.
Compare raw RGBA bytes before adding labels. PNG compression and font rasterization can obscure the cause.
The built-in `pixels` hashes wake 0/1 portraits, room, Home, floor and bed poses including cached head hits.
It covers bare, party/scarf and Santa/sweater for each hero. Dynamic transitions need independent inspection.
To locate a mismatch, reuse the harness prefix in section 7 and capture copies before the canvas is reused.

```js
const snap = ref => game(ref).pixels(data => Buffer.from(data)).result;
const before = snap("HEAD"), after = snap(null);
for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
  const a = before[id], b = after[id];
  if (!a || !b || a.length !== b.length) throw Error(id);
  let n=0, peak=0, x0=400, y0=400, x1=-1, y1=-1;
  for (let i=0; i<a.length; i+=4) {
    let delta=0;
    for (let j=0; j<4; j++) delta=Math.max(delta,Math.abs(a[i+j]-b[i+j]));
    if (!delta) continue;
    const x=(i/4)%400, y=Math.floor(i/1600);
    n++; peak=Math.max(peak,delta);
    x0=Math.min(x0,x); y0=Math.min(y0,y);
    x1=Math.max(x1,x); y1=Math.max(y1,y);
  }
  if (n) console.log(id,{n,peak,x0,y0,x1,y1});
}
```

The default harness canvas is 400 × 400. Use its actual width if changing size.
For local inspection paint differing pixels bright magenta on a separate transparent canvas and overlay the candidate.
Keep a count of changed pixels, maximum channel delta, bounding box and pose ID. Exact identity means zero.

## 3. Animation principles applied to Bean

- Start at intended size with no overlays. Judge gaze, intent, weight, contact and recovery before zooming.
- Read strips left to right, then compare the same column between coats and outfits.
- Freeze a floor marker for drift. A camera that follows Bean can disguise sliding and exaggerate motion.
- Inspect above and below every boundary, especially `wake` 0.12, 0.6, 0.88 and the `side` 0.5 crossover.
- View the live sequence at 1×. Use slower sampling to diagnose a defect already localized in time.
- Record severity, setup, exact t, affected landmark, expected result, observed delta and reproduction steps.

## 4. Project rules

- Tail lag 80–150 ms. Head bob half the 3–4 unit body bob, delayed 60–90 ms.
- Walk phases LH/LF/RH/RF 0/.25/.50/.75 at 62% stance. Cruise 2.4–2.6 foresteps/s, max 3.0.
- Torso ~1.14 × 0.90, 5–8 leg units exposed, stance ideally ≤15°, max 25°, swing ≤30°.
- Scratch pulls ~26 units every 320 ms. Rear jump contact trails the front by 80–110 ms.
- Important text ≥14 pt at 375 pt width. No text or face covered by effects. Soft glows under 0.6 s.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never infer visual quality from geometry, logs or a successful PNG write. Inspect pixels and playback.
- Never use a new baseline to hide a regression or diff two differently scaled contact sheets.
- Avoid `Math.random()` in render, fixed per-frame advances, array churn and smoothing the entire image to hide jitter.
- Do not mistake a cropped tile for runtime clipping. Do not use marked QA ink as the final art review.

## 6. Acceptance criteria

- All protected samples are byte-identical and cached head draws are nonzero. Account for any intended difference by ID.
- Normalized drift <1 px. At 120/150/170 px, ≥80% of tested full-gait frames show two dominant paws.
- A paw is counted from ≥25% retained marked area. No tested frame has four. Scratch mittens each retain ≥80%.
- Toy, nudge and meal errors ≤0.25 room units. No early reaction or detached visual contact.
- Post, feather and hop fields in `timing` differ by <1e-7 across the three rates. All nine symptoms have a disposition.

## 7. Testing and verification procedure

Run from the repository root. Node checks only the first expanded script with the glob, so also run the loop.

```sh
node --check js/*.js
for file in js/*.js; do node --check "$file" || exit 1; done
node tools/check.js
node tools/check-catanim.js
```

The stock guard checks geometry and selected 30/60/120 Hz traces. For raster checks use an available
`@napi-rs/canvas` installation. This example uses the local Codex runtime. Substitute its parent `node_modules` as needed.
Use the pre-change Git ref in place of `HEAD` if changes are already committed. Review commands write PNGs at the repo root.

```sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules${NODE_PATH:+:$NODE_PATH}"
node -p 'require.resolve("@napi-rs/canvas")'
node tools/check-catanim.js --review2 HEAD
node tools/check-catanim.js --review HEAD
```

Check the identical-render count and cached head hits from `--review2`. Inspect `review-catanim2.png` and `review-catanim.png`.
Serve with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/tests/?run`.
Wait for the final summary. Record failures from `selfTest.report()` and any unavailable checks.

Run `node tools/check-catanim.js --catwalk HEAD`. Inspect `review-catwalk.png` including the 12-phase side strip.
Its historical before diagram assumes a two-beat walk. Use measured phases for a modern baseline.
For custom PNGs run this from the same shell with raster support and permission to write review files.
It uses the local harness in memory. The sampling interval is 1/12 s at 1× and 1/48 s at ¼ speed.

```sh
node - <<'NODE'
const fs = require("node:fs"), path = require("node:path");
const source = fs.readFileSync("tools/check-catanim.js", "utf8");
const end = source.indexOf("const checks = game(");
if (end < 0) throw Error("Recheck harness entry point");
const game = Function("require", "__dirname", source.slice(0,end) + "\nreturn game;")(
  require, path.resolve("tools"));
const {createCanvas} = require("@napi-rs/canvas");
for (const speed of [1, .25]) {
  const sheet = createCanvas(2000, 228), c = sheet.getContext("2d");
  c.fillStyle = "#fff7ed"; c.fillRect(0,0,2000,228);
  c.fillStyle = "#252a5c"; c.font = "16px sans-serif";
  let found = false;
  game().phaseTwo((label, times, render) => {
    if (label !== "Home hop") return;
    found = true;
    const start = speed === 1 ? 0 : .43;
    for (let j=0; j<10; j++) {
      const t = start + j*speed/12;
      const frame = render(t);
      c.drawImage(frame, 200*j, 0, 200, 200);
      c.fillText(speed+"x  "+t.toFixed(3)+" s", 200*j+8, 220);
    }
  });
  if (!found) throw Error("Missing row");
  fs.writeFileSync("review-home-"+speed+".png",sheet.toBuffer("image/png"));
}
NODE
```

Inspect `review-home-1.png` and `review-home-0.25.png`. The slow strip brackets the 0.52 s landing.
For pixel diagnostics replace the code after the `game` declaration with the `snap` block from section 2.
For another row choose its label and time origin. Reset separately for each speed and advance monotonically.
For stateful scenes warm up from a repeatable start. Run all simulation ticks even between captured samples.
For 30/60/120 Hz simulation, reset each run, set `time=i/hz`, call `roomUpdate(1/hz)` and compare every `hz/30` ticks.
Let the update advance `pet.clock` and the trip. Avoid also calling the harness's manual `room(t)` step.
Capture full-screen UI separately in the browser. Check both Calm states, narrow viewports and at least two DPRs.
Report which sheets, rows, times and live sequences were actually viewed.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–7 and “Cat locomotion” supply expectations. Guard tolerances live in `tools/check-catanim.js`.
- Combine `animation-director` for timing critique, `garment-fitting` for occlusion and `procedural-motion` for drift.
- Use `performance-engineer` to separate missed frames from pose jitter.
