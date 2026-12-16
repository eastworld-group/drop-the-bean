---
name: soft-body-physics
description: "Use for squash and stretch, weight transfer, landing, breathing, cushion sink, spring stability or tail deformation in js/art.js, js/room.js and js/screens.js."
---

# Soft body physics for Drop the Bean

## 1. Scope in this repo

- `js/art.js:570–655` builds `catBody` and `catNap`. Preserve their coat-specific curves and breath scaling.
- `catPlume` and `plumePath` at 725–827 share eight samples in `tailX,tailY,normalX,normalY`.
- `catTorso` at 901 shears the standing chest about y=37 and rolls the walking body over planted feet.
- `catSpine` at 1294 maps `shift, lift, stretch, dir, walk`. `catCoat` at 1406 isolates the torso from the paws.
- `drawCat` at 1309 applies `scale,sx,sy,hop,lean` and `catFit`. Its `breathe` is a multiplier centered on 1.
- `js/room.js:1563–1649,1735–1787` computes `sx,sy,haunch,shift,breath,bob,landing,rearLanding,sink`.
- `drawThing`, `bedSquash` and `drawPetRim` at 945, 972 and 2085 use the same `m.sink`.
- `petLocal` at 1964 undoes the actual deformation. `drawPetBody` at 2027 already applies mirrored scale.
- `js/screens.js:213–251` derives Home press, jump and ear response from `homeCat.squishT`.
- Board settling stays in `js/art.js:1731–1775`, `drawBedCat` and `drawBed`. Keep `LEAVE` unchanged.

## 2. Technical knowledge and math

### Choose the smallest deformation

Prefer the existing analytic pulses for scripted impacts. Use a dynamic spring only for a changing input.
For a proposed soft torso material, preserve approximate volume by assuming equal width and depth scaling.

```js
const sy = Math.max(.80, Math.min(1.12, 1 - compression));
const sx = 1 / Math.sqrt(sy);    // sx * sx * sy = 1
const cy = feetY - .37 * s * sy;
```

These example bounds are local tuning values. The existing walk and meal poses are independently authored.
For constant 2D area the relationship would be `sx=1/sy`. Avoid its larger sideways bulge on Bean.
For rotation or hat fit use the full transform. The simple `cy` equation assumes a vertical seated root.
The room also subtracts `s*rise` and adds `sink*PET_BEDS[id][0]` for applicable beds.
Do not apply room deformation a second time in `drawCat`.

### Integrate a live response

Use natural angular frequency `ω=2πf` and damping ratio ζ. Units are seconds, displacement and displacement/s.
For mass 1 the acceleration is `ω²(target-x) - 2ζωv`. Semi-implicit Euler updates velocity before position.

```js
function stepSoft(q, target, dt, omega, zeta) {
  if (!(dt > 0)) return;
  const n = Math.max(1, Math.ceil(dt * omega * (1 + zeta) / .35));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    q.v += (omega*omega*(target-q.x) - 2*zeta*omega*q.v) * h;
    q.x += q.v * h;
  }
}
```

Keep ω positive and ζ nonnegative. Start around ζ=0.8 for a soft rebound or 1 for a quiet stop.
Use the frame clock's bounded dt. Split at input changes. Reinitialize after a teleport.
For critical damping and a piecewise constant target, prefer the exact interval solution for reproducible traces.

```js
function critical(q, goal, omega, dt) {
  const y = q.x - goal, b = q.v + omega*y, e = Math.exp(-omega*dt);
  q.x = goal + (y + b*dt)*e;
  q.v = (q.v - omega*b*dt)*e;
}
```

Keep `q` on the live owner. Step in update, once. Stop when projected displacement and velocity are negligible.
A hard limit should discard only outward velocity. Calm resets to the settled pose with zero velocity.

### Preserve the plume silhouette

The shipped tail interpolates guides and samples delayed signals. Keep that path for deterministic action beats.
For a requested flexible extension, allocate eight current and previous points once per live cat.
A variable-step Verlet prediction uses `p += (p-prev)*(dt/prevDt)*exp(-drag*dt) + a*dt*(dt+prevDt)/2`.
Save old p before prediction. Initialize with `prev=p` and `prevDt=dt` on the first positive step.
Pin point 0 to the hip. Derive seven rest lengths and signed turns from the active guide.
Project root to tip after prediction. For link angle q and desired guide-relative angle g use

```js
const delta = Math.atan2(Math.sin(q-g), Math.cos(q-g));
const limited = g + Math.max(-limit, Math.min(limit, delta));
x[i] = x[i-1] + length[i] * Math.cos(limited);
y[i] = y[i-1] + length[i] * Math.sin(limited);
```

Set g from the previous corrected heading plus the guide's rest turn. Handle coincident points using g.
Recompute tapered normals once. Both plume passes consume the same shape. Preserve wrap, perch and tip clipping.

## 3. Animation principles applied to Bean

- In a jump load the hindquarters before takeoff, extend in flight, then receive weight on front mittens.
- In `petMotion`, `absorb` starts 0.018 s after touchdown, peaks near 0.10 s and ends at 0.22 s for a ledge.
- On Home, press for 0.10 s, fly 0.42 s, then compress over 0.14 s from t=0.52. Let the ears answer.
- For walking, put opposing roll on shoulder and hip and let the belly rise at passing.
- For naps, use `amt * energy * (0.105 + 0.07*catPulse(t-0.08,0.49) - breath*1.25)` on supported beds.
- `bedSquash` widens by `0.3*sink` and shortens by `sink`. Clip the rim under the same transform.

## 4. Project rules

- Walk torso about 1.14 × 0.90, 5–8 leg units visible, ~2.5% contact squash.
- Body bob 3–4 units twice per stride. Head bob about half that and 60–90 ms late.
- Tail follows by 0.08–0.15 s. Current `CAT_TAIL_LAG` is 0.12 s across seven links.
- Ordinary jump prep 320 ms, flight 500–750 ms, hind contact 80–110 ms later, recovery 220 ms.
- Keep actions 0.6–2.6 s and gestures 0.25–0.6 s. Preserve real gravity and speed at contact.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Avoid global image scaling, deforming the skull with every chest breath or stretching an arm to absorb error.
- No fixed 1/60 step per render, unbounded catch-up, shared velocity across cats or residual spring in Calm.
- Avoid synchronized sine waves on every part, `Math.random()` during paint and fresh point arrays per frame.
- Never run a simulation separately for back and front tail passes or sample a spring twice during a hit test.

## 6. Acceptance criteria

- For a new volume-preserving channel, `abs(sx*sx*sy-1) < 1e-6` before artistic transforms.
- All scales stay finite and positive. Repainting one timestamp changes neither velocities nor shape.
- Fully planted drift remains <1 px normalized to 170 px. Ledge rear landing equals 1 at +95 ms.
- The existing timing guard retains <1e-7 differences for its selected samples. Keep analytic tracks exact.
- For a new approximate solver, compare peak and settle at each rate. Target <1 displayed pixel deviation.
- On settling, no visible vibration or busy flag remains attributable to the response. Calm resets in one update.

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

Build 1× and ¼-speed PNG strips as in `visual-qa` around Home t=0.52 and sill contact through +0.34 s.
Add `node tools/check-catanim.js --catwalk HEAD` for gait and jump frames. Inspect `review-catwalk.png`.
At 30/60/120 Hz plot `sy`, feet, head and tip against elapsed time, including a 0.05 s frame and a pause.
Test idle, repeated taps, interrupted stretch, bed entry, shelf departure and switching Calm during squash.
Compare bare and sweater poses. Trace the seam between the cushion back and its clipped rim.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–2, 4, 6–7 and “Cat locomotion” on weight and jumps.
- Combine `procedural-motion` for time sampling and `accessory-physics` for secondary objects.
- Use `garment-fitting` to keep the sweater on the deforming chest and `visual-qa` to quantify drift.
