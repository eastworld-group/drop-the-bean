---
name: procedural-motion
description: "Use for gait phases, foot slide, easing, deterministic pose sampling, path redirects, tail lag or frame-rate drift in js/room.js, js/art.js, js/screens.js and js/main.js."
---

# Procedural motion for Drop the Bean

## 1. Scope in this repo

- `index.html:53–65` loads plain scripts in one global scope. Keep shared easing helpers available in that order.
- `js/core.js:17–38` defines `lerp`, `clamp01`, `easeOutBackK`, `easeInCubic`, `easeInOutSine` and `arcHeight`.
- `js/art.js:1261–1301` defines `CAT_TAIL_LAG`, `catSine`, `catArc`, `catEase`, `catPulse`, `catNeck` and `catFit`.
- `js/room.js:1059,1156–1250` gives `petEase`, `petGo`, `PET_TURN`, `PET_RISE`, `PET_SIT` and the trip record.
- `petCycles`, `petProgress` and `petTracks` at 1253–1296 map elapsed seconds to strides, distance and prints.
- `petStep(p, dt)` at 1297 advances the route. `roomUpdate` at 1406 owns `p.clock` and calls it once.
- `petBeat` at 1476 shapes holds. `petMotion` at 1563 samples `gait,phase,stride,bob,side,travelHead,tailSide`.
- `drawPetBody` at 2027 supplies `o.stride = m.gait`. Local `stride = gait * energy` weights bob and acting.
- `js/screens.js:174–251,371` keeps Home timers on `stageTime()`. `js/main.js:215,365` defines stage and frame clocks.

## 2. Technical knowledge and math

### Select the clock and curve

Use `time` for absolute room deadlines such as `p.blinkAt`. Rebase new deadlines alongside `roomPaused`.
Use `p.clock` for accumulated room motion, `m.t` for trip age and `stageTime()` for Home.
`m.t` can be negative during preparation. Preserve that interval when sampling new tracks.

```js
const age = now - startedAt;
const rise = catEase(age, 0.28);        // smoothstep with seconds
const same = petEase(age / 0.28);      // smoothstep with normalized input
const hold = petBeat(age, 0, .18, .27, .52);
const flick = catPulse(age, .31) - .32 * catPulse(age - .31, .27);
const arc = catArc(age - .10, .42);
```

Smoothstep is `u*u*(3-2*u)` for clamped u. `catPulse` has zero slope at both ends.
`catArc` gives `4*u*(1-u)` with speed at contact. Avoid easing vertical time before the arc.
For live tracking use exponential follow. Keep authored contact cues analytic.

```js
const dt = Math.max(0, now - (joint.at ?? now));
joint.at = now;
joint.eyes += (target - joint.eyes) * (1 - Math.exp(-32 * dt));
joint.look += (target - joint.look) * (1 - Math.exp(-14 * dt));
```

Initialize both channels before this example. `catNeck` directly samples scripted `headLook != null`, including zero.
Repainting a timestamp must leave the next frame unchanged.

### Solve distance from cadence

- Let `dk = to.k - p.k`, `D = hypot(dx, dy, 0.78 * PET_S * dk)` and `L = D / (0.40 * PET_S)`.
- `PET_S = 236`. Integrate inverse projected stride length along the segment to get cycles N.
- Use the constant-depth limit when dk=0. Handle zero distance as a pivot or arrival before dividing.

```js
const N = L * (dk ? Math.log1p(dk / k0) / dk : 1 / k0);
const cruise = N / rate;               // rate in full strides per second
const ramp = Math.min(.24, cruise);
const travel = cruise + ramp;
const u = clamp01(age / ramp);
const startCycles = rate * ramp * u**3 * (1 - .5*u);
const f = dk ? k0 * Math.expm1(cycle * dk / L) / dk : cycle / N;
```

Mirror the start integral for deceleration. Cruise phase is `rate * (age - ramp/2)`.
Use the actual `petCycles` result as `cycle`. Its derivative reaches the chosen rate continuously.
For a redirected walk integrate the brake over each frame, coast for 0.25 s and fold over 0.32 s.
Preserve the remaining frame time when `petStep` chains a trip. Finish an airborne leg before redirecting.

### Sample each foot

```js
const offset = cycle - PET_CONTACTS[i];
const phase = offset - Math.floor(offset);
const swing = clamp01((phase - PET_DUTY) / (1 - PET_DUTY));
const mid = cycle - phase + PET_DUTY/2;
const lift = Math.sin(Math.PI*swing)**2 * petEase((m.cycles-cycle)/.20);
```

Sample prints at `mid` and `mid+1` clamped to the trip. Interpolate only during swing using `petEase(swing)`.
Store `wx,wy` in room units with the print's own depth and hat fit. Use `petLocal` after root motion.
At a ledge apex A above both marks, use `y=A+lerp(-sqrt(y0-A),sqrt(y1-A),u)**2`, with linear flight age u.

## 3. Animation principles applied to Bean

- Shift weight during `PET_RISE=0.48` before advancing. Shorten the final print, gather during `PET_SIT=0.50`.
- Drive `bob` from `cos(2*phase - 0.24*π)`. Evaluate the head on `petCycles(m,m.t-0.075)` through the ramps.
- Let the eyes turn first. The current `lead(0)` and `lead(0.08)` feed different channels.
- Rotate the shoulders from 0.12 s and sweep `tailSide` from 0.21 s through the 0.46 s pivot.
- In `catPlume` at 725 sample `tailWag(lag)` and `tailCurl(lag)` at `lag=i/7*0.12` for eight points.
- Retain `p.landedAt` so follow-through survives retirement of the jump trip.

## 4. Project rules

- Walk in lateral sequence LH 0.00, LF 0.25, RH 0.50, RF 0.75. Storage LF, RF, LH, RH is [.25,.75,0,.5].
- Duty 62%. Cruise 2.4–2.6 forefoot steps/s, never above 3.0. Use about 240 ms ramps and 400–500 ms turns.
- Keep the torso about 1.14 × 0.90 with 5–8 units of leg exposed. Front tracks ~6 apart, rear ~5.
- Toe lift 3–4 front and 2–3 rear. Stance within 15° of vertical, 25° max. Swing within 30°.
- Settle about 2.5%. Bob 3–4 units twice per stride. Head bob half as large and 60–90 ms late.
- Tail lag 80–150 ms. Ordinary jumps use 320 ms prep, 500–750 ms flight, 80–110 ms rear delay and 220 ms recovery.
- Feather pounce has its own existing 0.58/0.44/0.30 s clock. Keep its target locked after launch.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Avoid `phase += constant` per draw, fixed-dt integration, `Date.now()` for poses and `Math.random()` in render.
- Avoid JS remainder for negative phase. Before first contact it yields a negative value.
- Never infer speed from screen X alone. Depth-only travel still requires footfalls.
- Never lerp world prints through stance, pair diagonals for normal walking or reverse the entire cat on a turn.
- Reuse `trip.paws`. Avoid allocating new arrays per frame or accumulating history for scripted lag.

## 6. Acceptance criteria

- A 1,000-sample cycle lands indices 2,0,3,1 at samples 0,250,500,750. Aim for 620 grounded each.
- `walkGuard` allows 600–660 samples and requires <1 px normalized drift at 170 px for fully planted feet.
- Measured peak cadence on guard routes stays within 2.399–2.601. Vary the rate across trips.
- Selected post, feather and hop traces differ by <1e-7 across guard rates at common timestamps.
- Redirect, pause, resume and a mid-flight Calm toggle yield no stranded action or stale target.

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

Run `node tools/check-catanim.js --catwalk HEAD`. Inspect `review-catwalk.png` for depth, lift and gather.
Make 1× and ¼-speed PNG strips per `visual-qa`. Label elapsed seconds and normalized stride separately.
At 30/60/120 Hz reset each route, step by `1/hz` and compare every `hz/30` ticks to the 30 Hz trace.
Include short distance, a reversal in the first ramp, a late brake, a sill jump and a feather retarget.
Inspect consecutive frames spanning both ramp boundaries and compare toe centers against one fixed floor mark.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–2, 4, 6–7 and “Cat locomotion”.
- Combine `character-animation` for IK, `soft-body-physics` for landing and `performance-engineer` for skipped draws.
- Use `visual-qa` for equal-time versus equal-phase comparisons.
