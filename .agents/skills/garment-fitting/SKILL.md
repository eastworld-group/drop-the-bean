---
name: garment-fitting
description: "Use for hat or sweater fit, scarf and collar placement, sleeves, clipping, attachment anchors and outfit z-order in js/art.js, js/core.js, js/room.js and js/screens.js."
---

# Garment fitting for Drop the Bean

## 1. Scope in this repo

- `js/core.js:62–94` defines `CATS`, `HEROES`, `HATS` and `NECKS`. Read IDs and seasonal flags without changing unlocks.
- `js/art.js:293–410` draws `drawHat(id,hx,hy,hr)`. `drawNeck(id,hx,hy,hr,front,stride,dir)` starts at 413.
- `drawNeck` returns immediately for sweater. `catTorso` at 901 calls `catSweater(shape,w,detail)` at 444.
- `CAT_SHAPES` at 505 varies `ear,spread,cheek,hip,lift` by coat. Read the active shape, including Eda's sprout via `C.sprout`.
- `catFit` at 1299 uses `CAT_HAT_HEIGHT` at 1258. `drawCat` at 1309 fits around paw level, y=37.
- `catCoat` at 1406 handles `stride,paws,side,direction,stand,stretch,shift,haunch,wrap` and layer order.
- `catHeadPose` at 1463 and `paintHead` at 1470 separate skull position from internal `yaw,earL,earR`.
- `js/room.js:1964–2076` has `petLocal`, `petContact`, `petMuzzle`, `drawPetBody` and `drawPostEdge`.
- `js/screens.js:213,665,1044,1196` covers `drawHomeCat`, `drawMyCat`, `wearTarget` and `shopPreview`.
- `js/art.js:1515,1731` and `js/screens.js:1509` cover cached heads, bed occupants and floor cats.

## 2. Technical knowledge and math

### Define parent coordinates first

| Parent | Established transform | Attach here |
|---|---|---|
| Fitted root | `s/100` then `catFit` around y=37 | Shared basis before body and head split |
| Torso | `catSpine` then `catTorso` stand shear and walk roll | Knit, seams and chest decoration in cat units |
| Head | Look, shift, nod, muzzle, then `catHeadPose` and standing width | Hat with radius 27 |
| Neck | Jaw frame, radius 27 for collar and `27-3.5*stride` for other trim | Rear band before face, front knot after face |
| Arm | Resolved shoulder, `atan2(dy,dx)` and `unfold` in `catForeleg` | Sleeve following actual curved limb |
| Paw | Final wrist, curl and mitten scale in `catLeg` | Cuff only if clear of contact and toes |

Let `w=clamp01(o.wake||0)` and `H=CAT_HAT_HEIGHT[hat]||0`.
The fit is `k=lerp(1,min(1,91/(H+shape.lift+37)),w)`. A local point becomes `(k*x,37+k*(y-37))`.
The head translates by `(-10*(1-w),lerp(-4,-shape.lift,w))`, rotates by `-0.1*(1-w)+tilt` and scales 0.92→1.
Use the active context to inherit this transform. `paintHead`'s feature shift belongs inside the face.
For a normalized parent point (u,v), radius r, angle a and origin (x,y), use this projection for diagnostics.

```js
const c = Math.cos(a), sn = Math.sin(a);
out.x = x + r * (u*c - v*sn);
out.y = y + r * (u*sn + v*c);
```

For shear, reflection or unequal scales read `ctx.getTransform()` in a review harness.
Project with `X=a*u+c*v+e` and `Y=b*u+d*v+f` using the matrix entries after parent scaling.
`drawPetBody` already applies `ctx.scale(-sx,sy)`. Keep the asymmetric hat stable on pivots.

### Reuse the garment attachment table

`CAT_ATTACH` in `js/art.js` defines the mounts. Each row maps an outfit ID to a bone, a neutral offset, a rotation follow fraction, a paint layer and an occlusion mask. All mounts inherit the fitted root. Positive Y points down.

| ID | Anchor bone | Neutral offset | Rotation follow | Layer | Occlusion |
|---|---|---|---|---|---|
| All hats, including the bow | skull | 0, 0 head radii | 1 | hat | Keep loose ends outside the eyes and working paws |
| collar | jaw and sternum | 0, 1.13 neck radii | 0.42 jaw | band+trim | Band behind jaw, bell in front, exclude mittens on both passes |
| bowtie | jaw | 0, 1.045 neck radii | 1 | trim | Exclude mittens and slide toward the exposed shoulder in a nap |
| scarf | jaw | 0.35, 0.91 neck radii | 1 | band+trim | Exclude mittens and trail the free end in stride |
| sweater | spine | 0, 23 cat units | 1 | torso | Under near arms and chin, over far legs |
| cuff | shoulder | 0, 0 limb units | 1 | sleeve | Clip to the arm before painting the mitten |

Reuse a row for a shared mount or add an ID and a local painter. Keep the shared table read-only.
The hat offset locates the whole drawing. Jaw offsets locate the free trim, with the band drawn in the same frame.
Use `catPawMask` with the final fitted wrist transform, then `excludePaws` in fitted space before applying a neck mount.
Exclude overlapping paws one at a time. The head and the final groom pass remain independent.
Keep the shoulder seam on the resolved arm. Preserve stitch proportions under the standing shear.

Room updates `p.follow` with `petTurnFollow` and elapsed seconds. Reuse the bounded `hat` or `neck` angle for a free end.
Home samples the same solver's precomputed hop and glance tracks. Portraits and sleepers have no spring history.
Keep the neutral pose in Calm and after a reset. Use `node tools/check-catanim.js --rig HEAD` with raster support to compare the old and new fits.

## 3. Animation principles applied to Bean

- Paint the far legs, torso and knit, near legs, then head. Retain the existing partial-depth crossover.
- `farBehind` applies with side and stride both above 0.5. Preserve the far sock clip in `catWalkLeg`.
- Let the sweater rotate around the exposed shoulder asleep. Its current angle is `-1.32*(1-w)`.
- Scale knit width toward `shape.hip/25` as Bean wakes. Preserve the chest shear when standing to scratch.
- Keep scarf ends behind the leading toe. The front scarf pivots from x=0.35 toward `-dir*0.35` at y=0.91.
- Keep `postEdge` between wrists. `trailHat` eases Santa’s fold over the ears while the brim stays fixed. Check the puff at full reach.
- Preserve `groom`'s final paw pass after the head and hat. A cheek wipe must remain visible.
- For a cached nap, keep the rear band behind `drawNapHead` and front parts outside the cached head.

## 4. Project rules

- Fit the walking torso at about 1.14 × 0.90 with 5–8 units of leg showing. Keep two dominant paws.
- Walk contact squash ~2.5%, bob 3–4 units twice per stride, head follows 60–90 ms later at half amplitude.
- Check the entire 400–500 ms turn. The tail trails by 0.08–0.15 s.
- Post height ~110–115% of standing Bean. Keep both high paws clear throughout 26-unit strokes every 320 ms.
- Test 200 ms down, 120 ms return with far wrist behind the edge and near paw in front.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never draw clothes in world space, mirror the entire outfit on a turn or position a hat from screen Y.
- Never fit the sweater through `drawNeck` or shear the whole cat image to align a chest stripe.
- Avoid duplicate `catFit`, a hat-specific foot offset, or clipping the contact paw to hide a bad seam.
- Avoid rebuilding tables or arrays each frame, `Math.random()` in render and cache keys tied to animation time.
- Keep `ctx.save/restore` balanced across early returns so clips and alpha cannot leak into another cat.

## 6. Acceptance criteria

- At fixed pose and size, the fitted root's y=37 is unchanged by a hat. No loose seam in sleep, turn or stretch.
- `visibility` checks at least 500 outfit combinations. Face >100 marked pixels, hat >30 if worn, sweater >150 if worn.
- Both scratch mittens retain ≥80% marked area and both arms >4 marked pixels each in sampled poses.
- The tested near forepaw retains ≥80% on left and right walks. No four-paw spread.
- Static, Home, room and board samples match the designated baseline outside intentional changes.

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

Run `node tools/check-catanim.js --catwalk HEAD` and inspect `review-catwalk.png`. Verify the raster visibility log.
Make 1× and ¼-speed PNG contact sheets per `visual-qa` for a wake blend, pivot, jump, wash and all three posts.
Add bare and Santa/sweater pairs for Bean, tall-eared Meowsy, wide Butter and sprouted Eda.
Exercise every `HEROES × (empty + HATS) × (empty + NECKS)` combination including seasonal items.
At 30/60/120 Hz compare anchor projections at equal ages. Check 120, 150 and 170 px walks plus small board cells.
Inspect My cat, Shop, Home and a cached bed sleeper. Verify the item does not jump when equipped.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 4–7 and “Cat locomotion” on silhouette, layering and scratching.
- `tools/check-catanim.js:688–789` defines the visibility masks and thresholds.
- Combine `accessory-physics` for free ends, `character-animation` for arm targets and `visual-qa` for pixel diffs.
