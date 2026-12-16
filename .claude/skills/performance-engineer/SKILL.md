---
name: performance-engineer
description: "Use for frame pacing, idle redraws, dropped frames, battery use, Canvas caching, allocation audits and 30/60/120 Hz profiling in js/main.js, js/art.js, js/screens.js, js/room.js and tools/check-catanim.js."
---

# Performance engineer for Drop the Bean

## 1. Scope in this repo

- `js/main.js:6–15` caps DPR at 3. `resize` rounds backing dimensions, resets the transform and calls `layout`.
- `captureExit` at 141 reuses a canvas whose longest side is at most 760. Capture once at transition.
- `cardAge`, `cardDuration`, `rewardActive`, `skipReward` and `feedbackBusy` are at 150–196.
- `animateUntil(end)` at 198 extends `uiUntil` with an absolute deadline. `stageTime` at 215 subtracts `menuElapsed`.
- `update(dt)` at 216 advances even without paint. `render` at 313 resets `nextCatMotion`, `buttons` and `particlesDrawn`.
- `frame(now)` at 365 schedules the next animation frame in `finally` and logs only the first frame error.
- `js/screens.js:174–251,371` covers Home intervals. `particle` and `glints` at 1542–1583 use `fxSprites`.
- `js/room.js:133–152` caches `roomShade` and `glow` in `roomPaint`. `petBusy` and `roomBusy` are at 2230 and 2304.
- `js/art.js:524,723,1305–1377,1515` covers `catPaint`, plume arrays, `nextCatMotion` and `drawNapHead`.
- `js/play.js:489,591,1060` covers `playExtras`, `burst` and `searchTick`. Separate search costs from paint.

## 2. Technical knowledge and math

### Trace the actual draw gate

- Frame dt in seconds is `min(0.05,(now-last)/1000)`. A stall consumes at most 50 ms of simulation time.
- `boardBusy` includes drag, non-Calm aim, assist, thinking, stuck search, effects, popups, leaving and confetti.
- Normal board intro lasts in the busy set until 2 s. Recent push/tuck windows are 0.60/0.52 s without an overlay.
- `stageBusy` requires no overlay. Check Home windows, normal My cat, scrolling chapters/shop and room activity.
- `petBusy` deliberately stays true for the visible normal room plume or a feather. Preserve that exception.
- `homeBusy` requires normal mode and effects, purr through +0.56 s or an active timed window.
- Home blink/tilt/ear/paw/curl/wrap busy spans are 0.62/2.9/0.55/2.2/1.5/6 s respectively.
- `feedbackBusy` covers opening, exit frame, purchase, discovery, `uiUntil`, toast entry/exit and active cards.
- `cardAge` takes the lesser of `o.t` and `time - (o.at ?? -Infinity)`. Calm `cardDuration` is 0.30 s.
- `busy` also sees fade, input within 0.6 s and due `nextCatMotion` when no overlay is present.
- A changed screen forces a draw. Otherwise idle threshold `IDLE_MS=1000/20-1` allows 1 ms jitter.
- At ideal 60 and 120 Hz this means every third or sixth tick. At 30 Hz expect about every second tick.

### Use actual elapsed time

```js
const rate = -60 * Math.log(1 - 26/60);
const ease = 1 - Math.exp(-rate*dt);
x += (target-x)*ease;
```

This reproduces the original 60 Hz fraction at any dt for a stationary target. See `SLIDE_RATE` and `NUDGE_RATE`.
Use the same timestamp when reevaluating `catNeck`. Keep room `p.clock` and menu-paused `stageTime()` distinct.
For timed effects give `animateUntil` a fixed `start+duration`. An end recomputed as `time+duration` never expires.

### Measure Node raster cost

With `NODE_PATH` set as in section 7, run a repeatable local benchmark. It measures the Home hop row including
clears and transforms, excludes harness setup and averages each batch of ten samples. Change the label for other rows.

```sh
node - <<'NODE'
const fs = require("node:fs"), path = require("node:path");
const source = fs.readFileSync("tools/check-catanim.js", "utf8");
const end = source.indexOf("const checks = game(");
if (end < 0) throw Error("Recheck harness entry point");
const game = Function("require", "__dirname", source.slice(0,end) + "\nreturn game;")(
  require, path.resolve("tools"));
const {performance} = require("node:perf_hooks");
const g = game();
const samples = new Float64Array(300);
for (let i=-40; i<samples.length; i++) {
  let cost = 0, frames = 0;
  g.phaseTwo((label, times, render) => {
    if (label !== "Home hop") return;
    const t0 = performance.now();
    for (const t of times) render(t);
    cost += performance.now()-t0;
    frames += times.length;
  });
  if (!frames) throw Error("Missing row");
  if (i>=0) samples[i] = cost/frames;
}
samples.sort();
console.log("median and p95 batch ms/frame", samples[150], samples[284]);
NODE
```

Keep the backend, process version, power state, canvas dimensions and pose identical before and after.
Report batch percentiles as such. The affine stub is useful for geometry only. Neither includes browser presentation.

### Measure the browser separately

Use a local test session with a disposable save. For a synchronous paint microbenchmark select a stable scene.
In the game frame's developer console, run this while no input or reward needs to advance.

```js
(() => {
  const ms = new Float64Array(240);
  for (let i=-30; i<ms.length; i++) {
    const start = performance.now();
    render();
    if (i>=0) ms[i] = performance.now()-start;
  }
  ms.sort();
  console.table({median:ms[120], p95:ms[227], max:ms[239]});
})();
```

This repeats a timestamp and measures CPU submission. Reload the test session after probing.
For actual pacing record a Performance timeline during a 10 s action and another 10 s at rest.
Count rAF callbacks versus `render` calls, compare update, scripting, raster, compositing and GC separately.
Measure callback intervals and p95 active frame cost. Exclude idle skips from the dropped-active-frame count.
`tests/selftest.js:152–189` stubs requestAnimationFrame in its iframe. Use a live game tab for the timeline.

## 3. Animation principles applied to Bean

### Audit allocations with visible motion in mind

- Profile a crowded sleeping board, a dressed scratch, a long walk, Home purring and a win with confetti.
- Use allocation sampling to rank stacks by bytes/s and retained size. Compare warm cache and cold construction.
- Inspect `beds.concat(leaving)`, effects filters, `homeBusy`'s arrays, `petMotion` closures and `drawPetBody` point objects.
- Treat these as candidates. Optimize only measured costs. Preserve iteration order, removal semantics and captured state.
- Reuse joint buffers like `tailX,tailY,normalX,normalY`. Never share writable history across live and preview cats.
- Keep `shape.paint` lazy. `shape.nap` keys include unit, subpixel dx/dy and line width at integer pixel ratios.
- Keep dynamic hats outside the nap bitmap. Test cached and flicking heads at the same cell center.
- Preserve board deadlines from ear, tail and sleep mark cycles of 9.7, 7.3 and 39 s without rescanning on idle ticks.
- Track `fxSprites.size` and `roomPaint.size` through repeated scenes. Use fixed palettes and local coordinates.
- `particle` uses 48 × 48 stamps. Background calls stop at count 6 under overlay, purchase or discovery.

## 4. Project rules

- Frame intervals are 33.33/16.67/8.33 ms at 30/60/120 Hz. Leave time for browser rasterization and presentation.
- Target about 20 Hz idle where permitted. Maintain fluid live poses and the tail's 0.08–0.15 s follow-through.
- Cards enter in 0.28–0.34 s and exit in 0.16–0.20 s. Keep skip immediate. No visual work delays a slide.
- Preserve cadence 2.4–2.6 foresteps/s, max 3.0, and 62% stance even when reducing work.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never skip `update` because a redraw was skipped, start a second rAF loop or replace dt with 1/60.
- Avoid new arrays per frame, `Math.random()` in render, canvas resizing per draw or caching by continuous angle.
- Avoid `getImageData`, logging or screenshots inside timed loops. They change the cost being measured.
- Do not remove the full-rate plume, shrink the whole cat bitmap or drop intermediate contact cues to meet a budget.
- Never present a Node loop or synthetic 120 Hz trace as a measured 120 Hz display result.

## 6. Acceptance criteria

- Record baseline and candidate median/p95, sample count, scene, viewport, DPR, device and backend.
- Target p95 active cost below the display interval. Report any overrun and its stack even when average cost is low.
- No new persistent busy flag after feedback ends. Confirm idle cadence with no tap, pending motion or forced scene.
- After warm-up, repeated identical scenes produce no unbounded cache growth or recurring new gradient allocation.
- Motion traces retain the guard's <1e-7 tolerance and all untouched rendered samples match.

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

Use the Node and browser probes in section 2 before and after a single change. Repeat noisy trials.
Replay 30/60/120 Hz using `1/hz` steps and compare common timestamps. Test a 50 ms stall, overlay pause and resize.
Make 1× and ¼-speed PNG contact sheets per `visual-qa` outside profiling. Inspect cache-to-vector transitions.
Use `node tools/check-catanim.js --catwalk HEAD` when optimizing gait. Inspect the resulting `review-catwalk.png`.
Measure active refresh on available hardware and label untested rates. Check a quiet board after all effects settle.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–2, 4–7 and “Cat locomotion” define performance and fidelity requirements.
- Combine `procedural-motion` for analytic timing, `visual-qa` for identity and `game-polish` for effect budgets.
- Consult `animation-director` when a proposed optimization changes timing or visibility.
