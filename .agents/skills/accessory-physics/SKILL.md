---
name: accessory-physics
description: "Use for Santa pom-pom lag, beanie puff, ribbon sway, scarf drag, swinging collar bell or tag motion attached to Bean in js/art.js, js/room.js and js/screens.js."
---

# Accessory physics for Drop the Bean

## 1. Scope in this repo

- `js/art.js:293–410` paints hats in radius units. Santa's folded tip ends near (1.34,-0.37), puff center (1.33,-0.36).
- The beanie puff is at (0,-1.43), radius 0.2. The party dot is at (0.04,-1.77), radius 0.15.
- `drawNeck` at 413 uses two passes. The collar bell is centered at (0,1.13), radius 0.18 on the front pass.
- The bow tie uses `catBow(0,1.045,0.93,false)`. The scarf end starts at y=0.91 and extends 0.59.
- `drawCat` at 1309 applies `catFit`, `neckJoint`, `nod`, `tilt`, `muzzle`, `stride` and `stand` before accessories.
- At 1394 the front neck radius is `27-3.5*stride`. `trailHat` flips Santa only. Hat radius is 27.
- `js/room.js:1123,1406,1563,2027` gives `newPet`, `roomUpdate`, `petMotion` and `drawPetBody`.
- `js/screens.js:174–251,371` gives `homeCat`, `homeUpdate`, `purrHome`, `drawHomeCat` and `homeBusy`.
- `js/core.js:83–94` lists IDs. Treat additional ribbons and tags as possible future attachments.
- The current hat and bell are painted shapes. The state and solver below are optional extensions for live poses.

## 2. Technical knowledge and math

### Drive a pendulum from the mount

Define a pivot on the stitched edge and a rest center. Keep the sewn part fixed in its parent.
Use the same physical coordinates for successive pivot measurements, e.g. room units before camera scaling.
Exclude viewport motion. Measure the motion of the pivot before the free end swings.
For positive angle toward +X from downward +Y, tip offset is `(L*sin(q), L*cos(q))`.
Project parent acceleration onto the tangent `(cos(q),-sin(q))`. Positive base acceleration produces negative lag.
For a short flexible seam use a restoring torque about the authored rest angle and a damped angular velocity.

```js
function swing(q, x, y, dt, L, omega, zeta, limit) {
  if (!(dt > 0) || !(L > 0)) return;
  if (!q.ready) {
    q.x = x; q.y = y; q.vx = q.vy = q.angle = q.speed = 0;
    q.prevDt = 0; q.ready = true;
    return;
  }
  const vx = (x-q.x)/dt, vy = (y-q.y)/dt;
  const inv = q.prevDt ? 2/(dt+q.prevDt) : 0;
  const ax = (vx-q.vx)*inv, ay = (vy-q.vy)*inv;
  q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.prevDt = dt;
  const n = Math.max(1, Math.ceil(dt*omega*(1+zeta)/.35));
  const h = dt/n;
  for (let i=0; i<n; i++) {
    const a = q.angle;
    const drive = (-ax*Math.cos(a) + ay*Math.sin(a))/L;
    q.speed += (drive - omega*omega*a - 2*zeta*omega*q.speed)*h;
    const next = a + q.speed*h;
    q.angle = Math.max(-limit, Math.min(limit, next));
    if (q.angle !== next) q.speed = 0;
  }
}
```

Supply acceleration axes aligned with the neutral suspension direction. For a tilted mount, project the
world acceleration into that basis after differencing. Avoid differencing positions in a moving frame.
Set `omega = sqrt(g/L)` for a small-angle hanging tag or choose `2*π*f` for a soft stitched puff.
Example tuning starts at f=3 Hz, ζ=0.8 and limit=0.20 radians. Tune against actual clearances.
For an available lateral clearance c at the tip edge, cap by `asin(clamp01(c/L))` for small swings.
Include puff radius and stroke in c. Test the whole swept shape, especially at the post.
For scripted poses sample analytic anchor acceleration or use a delayed pulse to preserve deterministic contacts.

### Hand the result to the painter

A positive physical swing here rotates downward toward +X. Canvas uses the opposite sign for that convention.

```js
ctx.save();
ctx.translate(pivotX, pivotY);
ctx.rotate(-mirrorSign * swingAngle);
ctx.translate(-pivotX, -pivotY);
paintLooseEnd();
ctx.restore();
```

Use `mirrorSign=-1` only for a reflected parent when converting a world-signed angle.
If the angle is already parent-local, use 1. Count room reflection and the Santa flip separately.
Keep a puff connected by moving the last curve controls with its center. Rotate the bell's highlights with its shell.
For ribbons pin the first node. For each later node predict motion with damped Verlet and project length.
Use `delta=atan2(sin(angle-rest),cos(angle-rest))` before clamping the bend per link.
Reuse two or three links for a short end. Keep old and current positions in preallocated storage.

## 3. Animation principles applied to Bean

- Select a single moving accent per beat. A hop moves the skull first, then the puff, then a small return.
- Preserve the existing scarf's stride rotation `lerp(-0.37,dir*1.03,stride)` as the neutral pose.
- Blend down free movement before a scratch. Keep `postEdge` and both pulling paws readable throughout.
- Store state per wearer and slot, e.g. on `p` or `homeCat`. Never share across Shop, Home and portraits.
- Sample live mount motion once per update. Keep `catNeck`'s state ownership intact if extracting shared pose math.
- Reset history on equipment changes, teleport, pause discontinuity, scale rebase and Calm. Clear output too.
- If residual motion remains visible, keep its stage busy until settled. Use an explicit finite rest threshold.

## 4. Project rules

- Preserve Bean's 0.25–0.6 s gestures and 0.6–2.6 s actions. Secondary motion must fit the primary beat.
- Tail lag is 0.08–0.15 s. The head trails walk bob by 60–90 ms. Avoid adding these delays twice to a hat.
- Check 400–500 ms pivots and 320 ms scratch strokes including 200 ms down and 120 ms return.
- No accessory, including Santa's pom-pom, may cover the working mittens or obscure the face.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never solve from a fixed 1/60 per draw, pixels rounded to a device grid or a newly randomized render impulse.
- Do not rotate the entire hat, skull or cat image to suggest a floppy tip. Preserve the brim contact.
- Avoid per-frame link arrays, accumulating `ctx` transforms, duplicate integration and synchronized sine waves.
- Never inherit velocity from another coat or a preview draw. Do not create a perpetual busy flag for tiny residuals.

## 6. Acceptance criteria

- At rest, unmodified portraits, previews and board sleepers retain the authored silhouette and pixel hashes.
- On a positive horizontal acceleration the first driven deflection is negative in unmirrored coordinates.
- Angle remains finite and within the selected limit. With constant pivot velocity it decays toward zero.
- Set a measurable settle target such as <0.5 displayed px residual tip offset by 0.6 s after the last impulse.
- A repeated render does not change state. On Calm or removal, rendered deflection and stored speed are zero.
- Scratch visibility remains ≥80% for both mittens across the raster matrix. No eye or paw crosses the puff.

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

Build normal and ¼-speed PNG sheets per `visual-qa` for Home hop, sill impact, direction change and tapping rapidly.
Run `node tools/check-catanim.js --catwalk HEAD`. Inspect `review-catwalk.png` and add front/side close-ups.
At 30/60/120 Hz apply the same smooth pivot trace, stop, reverse, switch outfits and toggle Calm mid-swing.
Compare peak angle, settle time and projected tip at shared timestamps. Target <1 px rate spread at 170 px.
Draw a temporary review overlay of pivot, tip radius and limit arc. Inspect plain frames afterward.
Test without an accessory and revisit Home after a long menu. Check for a single-frame kick.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1, 4, 6–7 and “Cat locomotion” on face, turns and scratching.
- Use `garment-fitting` for mounts, `soft-body-physics` for variable-step constraints and `performance-engineer` for sleep.
- Combine `visual-qa` for occlusion and `procedural-motion` for analytic follow-through.
