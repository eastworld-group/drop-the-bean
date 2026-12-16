---
name: character-animation
description: "Use for Bean pose design, foreleg IK, mitten reach, walking, jumping, scratching, facial acting or contact fixes in js/art.js, js/room.js and js/screens.js."
---

# Character animation for Drop the Bean

## 1. Scope in this repo

- Start at `js/core.js:62–94`. Bean is `CATS.k` with mark `tux`. Use `HEROES` for all ten coats.
- `js/art.js:505–518` gives `CAT_SHAPES[key]` with ear, spread, cheek, hip and lift in cat units.
- `drawCat(cx, cy, s, key, o)` at 1309 uses `s/100`. Default wake is 0. Set `still: true` for scripted poses.
- `catCoat` at 1406 dispatches back plume, far legs, torso, near legs and optional front plume.
- `catPaw`, `catWalkLeg`, `catTorso`, `catForeleg`, `catLeg` and `catPaws` span 828–1031.
- `catNeck` at 1277 handles `neckJoint`. `paintHead` at 1470 rotates `earL` and `earR` independently.
- `catFace` at 1148 combines `peekEyes`, `wake`, `blink`, `smile`, `mood`, `look`, `yaw` and `gazeY`.
- `js/room.js:1180–1367` connects `petGo`, `petCycles`, `petProgress`, `petTracks` and `petStep`.
- `petMotion(p)` at 1563 returns `x,y,s,sx,sy,angle,wake` plus action and expression weights at 1783.
- `drawPetBody` at 2027 maps `head → nod`, `gait → stride`, `scratch → stand` and `knead → kneadL/-kneadR`.
- Compare `petCat` at 1808 with `purrHome` and `drawHomeCat` in `js/screens.js:202–251` before sharing a gesture.

## 2. Technical knowledge and math

### Solve contact in the final rig

1. Choose a visible target in room units. Use `petPostPoint`, `petToy`, `petShelf` or `petMeal`.
2. Resolve the body first. For a bat or nudge, `petMotion` moves the chest to within 0.25 fitted widths.
3. Convert via `petLocal(m, point)` at 1964. It undoes rotation, negative X scale and `catFit` about y=37.
4. `petContact` returns a single `{side, x, y, amount, planted}` or a pair keyed by -1 and 1 with optional `curl`.
5. Preserve `catLeg`'s planted shoulder roll toward 20 units, then its universal 22-unit clamp.
6. Keep the rounded path in `catForeleg`. Its shoulder and wrist half-widths are 9.5 and 6.75.

For a new bent pose, use an optional two-bone construction to guide the elbow control point.
The current renderer uses a curved outline. These guide lengths are an example, in cat units.

```js
function elbow(out, ax, ay, tx, ty, side) {
  const a = 11, b = 11, dx = tx - ax, dy = ty - ay;
  const raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(a-b) + 1e-5, Math.min(a+b - 1e-5, raw));
  const c = (a*a + d*d - b*b) / (2*a*d);
  const axis = raw > 1e-5 ? Math.atan2(dy, dx) : Math.PI/2;
  const q = axis + side * Math.acos(Math.max(-1, Math.min(1, c)));
  out.x = ax + a * Math.cos(q);
  out.y = ay + a * Math.sin(q);
}
```

Use a stable bend side for each arm. Reuse the last valid axis at a folded singularity if available.
Clamp the wrist on the same ray. A missed target calls for staging the shoulder closer.
Measure painted length after squash. For Canvas matrix `[a,b,c,d,e,f]` and local length L, wrist half-width r,

```js
const axis = Math.hypot(a,b);
const aspect = (L * axis) / (2*r * Math.abs(a*d-b*c) / axis);
```

Skip zero-scale hidden limbs before measuring. The denominator projects width perpendicular to the axis.

### Keep the feet honest

`PET_CONTACTS` is stored LF, RF, LH, RH. Read the phases in time order when posing.
`petTracks` writes `wx,wy,lift,unfold,flat,scale`. Recompute local `x,y` only after the final body transform.
Lock the stance print through squash. Let the shoulder and hip oppose each other around the spine.

## 3. Animation principles applied to Bean

- Block intent, contact and recovery as three silhouettes. Check each with the face and clothing hidden in a review harness.
- For a scratch, lead with eyes, brace the hips, unfold tall, place both mittens high and pull one at a time.
- Carry the far wrist behind `drawPostEdge`. Keep the near mitten in front. Release fluff at the end of the pull.
- For a jump, measure the ledge, push with the hind legs, tuck in flight and reach before landing.
- Use `landing` and `rearLanding` independently. Let the ears settle and the eight-point `catPlume` finish last.
- Keep asymmetry through a pivot. `drawPetBody` already mirrors X and negates look, tilt and direction.
- Use `o.groom` to lift the wiping paw above the cheek only during the wash.

## 4. Project rules

- Gestures last 0.25–0.6 s, actions 0.6–2.6 s. Tail lag is 0.08–0.15 s, currently 0.12 s.
- Walk LH 0.00, LF 0.25, RH 0.50, RF 0.75. Ground each 62%. Cruise at 2.4–2.6 foresteps/s, never above 3.0.
- Ease over about 240 ms. Turn over 400–500 ms. Eyes start first, head around 80 ms later, shoulders around 120 ms.
- Torso about 1.14 × 0.90. Expose 5–8 leg units. Front/rear tracks about 6/5 apart, lifts 3–4/2–3.
- Stance within 15° of vertical, 25° maximum. Swing within 30°. Show mostly two paws, never four.
- Bob 3–4 units twice per stride. Head follows at half amplitude, 60–90 ms late. Contact squash about 2.5%.
- Scratch in profile or strong three-quarter view against a post 110–115% of standing height.
- Alternate 26-unit pulls every 320 ms, 200 down and 120 back. Keep hind feet planted and tail low.
- Ordinary jumps use 320 ms prep, 500–750 ms airborne, hind contact 80–110 ms after front, 220 ms recovery.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never scale a single cat bitmap to fake breathing, a walk or a reach. Preserve joint-level motion.
- Avoid synchronous sine motion on eyes, ears, shoulders and tail. Sample the gesture at distinct ages.
- Do not move a planted foot to fix an elbow, or enlarge a mitten to conceal a long wrist.
- Avoid `Math.random()` in render and per-frame arrays of joint positions. Use the trip's four foot records.
- Do not apply the post's rotation a second time or treat head-local offsets as room coordinates.

## 6. Acceptance criteria

- Across coats and outfits, the guard reports local foreleg length ≤25 and aspect strictly below 2.25.
- Fully planted walk drift stays below 1 px normalized to a 170 px cat. No four-paw frame.
- Bat, nudge and meal landmark errors stay ≤0.25 room units at full contact.
- The high paw stays at post y=-88 within 0.01. The pulling paw reaches -62 within 0.5 at the sampled bottom.
- At the sill, front landing equals 1 at impact and rear landing reaches 1 by +0.095 s.
- No action fires in Calm beyond the allowed idle cues. Baseline hashes match for untouched poses.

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

Run `node tools/check-catanim.js --catwalk HEAD` with a compatible baseline. Inspect `review-catwalk.png`.
Check both directions, depth travel, abrupt redirection, all three posts, bare Bean and Santa with sweater.
Make normal and ¼-speed PNG contact sheets using the `visual-qa` sampling method.
Center the slow strip on the first rake at 0.78–1.10 s and the jump's front/hind landing interval.
Replay identical routes at 30/60/120 Hz. Compare painted paw centers and contact order at shared times.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–2, 4, 6–7 and “Cat locomotion” govern timing, acting and silhouette.
- Combine `procedural-motion` for trajectory clocks, `soft-body-physics` for weight and `garment-fitting` for layered reaches.
- Use `feline-behavior` for intent and `visual-qa` for contact evidence.
