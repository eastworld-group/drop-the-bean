---
name: game-polish
description: "Use for grounding shadows, cushion compression, tap feel, tuck and combo feedback, reward flights, particles, skippable cards and UI transitions in js/art.js, js/screens.js, js/main.js, js/play.js, js/room.js and js/album.js."
---

# Game polish for Drop the Bean

## 1. Scope in this repo

- `js/core.js:16–38` defines `LEAVE`, shared easing, `REWARD_LAND`, `REWARD_END`, `STAGGER` and `rewardBeat`.
- `js/art.js:115–131` contains `tapBox` and `pressFeedback`. `drawCat` at 1309 paints an optional contact oval before hop.
- `drawBedCat` and `drawBed` at 1731–1775 use `f.t,leaveT,popT,dropT,stopT` for arrival and release.
- `js/screens.js:8–47` paints `coinPill` and `cushion`. `homeStage`, `drawOpening` and `drawHome` at 280–403 share a paw line.
- `js/room.js:945–974,1735–1747,2027–2036,2085` connects `drawThing`, `bedSquash`, `petMotion`, `drawPetBody` and `drawPetRim`.
- `js/play.js:395,480,489,542,591–619` owns `tuck`, `comboStep`, `playExtras`, `finish`, `burst`, `softSparkle` and `throwConfetti`.
- `js/screens.js:1035–1080,1539–1586,1603–1732` handles purchase, particles, combo lanes, results and `drawTuck`.
- `STAR_AT` at 1950, `winDuration` and `winRewards` at 2025, `drawOverlay` at 2073 and `toastProgress` at 2305 set UI timing.
- `js/main.js:38,95,141–198,216–305,313–365` handles input, card clocks, updates, effect cleanup and redraw.
- `js/album.js:109–174,212,293` owns `parcel`, `drawNote` and `finishStickers`. `js/notes.js` contains note text.
- `js/room.js:2609–2656` handles gift cards and `calendarEnd`. Keep reward state separate from presentation.

## 2. Technical knowledge and math

### Ground the cat on the correct surface

- For default portraits `drawCat` draws a filled oval at (3,37) with radii 35 and 6 before applying `-hop`.
- Home and room pass `noShadow:true`. Keep exactly one contact cue owned by the supporting surface.
- The room uses `p.fy`, radii `s*(0.34+0.10*roll)` and `s*0.057` and a translucent blue-violet fill.
- Fade the oval by `1-petEase(flight/0.4)` below 0.4 flight weight. Fade again by `1-m.amt` for bed entry.
- During a scratch, bat or nudge center under `m.x`. Keep the support at floor height while the head rises.
- For supported naps apply `ctx.scale(1+0.3*m.sink,1-m.sink)` about the spot origin on both bed passes.
- Add `m.sink*PET_BEDS[id][0]` to the root Y. Avoid applying that height correction to the hammock fallback.
- `homeStage` uses `catY=cushY-0.4*cs`. Keep Home's `cs*0.8` cushion registered through opening and resize.

The opening lands at age 1.04 s after a quadratic fall from 0.72 s. Keep cushion and body on the same impact clock.

```js
const land = age - 1.04;
const bed = catPulse(land,.18) - .22*catPulse(land-.18,.17);
const squash = catPulse(land,.14) - .18*catPulse(land-.14,.14);
const bedY = cushY + cs*.04*bed;
const width = 1 + .10*bed, height = 1 - .21*bed;
```

The cushion responds a little longer than the body. The opening dissolves from 1.90 to 2.20 s.
Calm uses a 0.40 s title fade. Keep pending cards and stage time paused through `finishOpening`.

### Stage a reward using the existing beat

```js
const age = time - startedAt - index*STAGGER;
const beat = rewardBeat(age);
const x = lerp(fromX,toX,beat.u);
const y = lerp(fromY,toY,beat.u) - 22*beat.arc;
if (!beat.landed && age >= 0) drawCoin(x,y,10*beat.scale);
if (beat.landed) glints(toX,toY,24,19,age-REWARD_LAND,5,5,.20);
```

This example assumes the destination already draws its final value at impact and the skip path ends the sequence.
`rewardBeat` squeezes by 0.08 over 0.15 s, pops by 0.30 over 0.18 s and starts travel at 0.33 s.
`u=easeInOutSine((age-0.33)/0.47)`. `arc=4*u*(1-u)`. Land at 0.80 s, settle by 1.00 s.
Recompute the destination each draw. `wearTarget` and `coinPill` supply live endpoints for purchases.
Parcels add `PARCEL_START=0.18` so `PARCEL_END=1.18`. Use `cardDuration` for the active kind.
For wins use the dedicated visual coin count of at most four, first landing 0.66 s, stagger 0.14 s.
The three star rises begin at 0.10, 0.24 and 0.38 s. Chimes occur 0.18 s after each rise.
Keep `finish` responsible for awarding once. Visual count-up never writes `S.coins` or grants an item.

### Budget, skip and settle

- `render` resets `particlesDrawn` once. Route transient accents through `particle` or `glints`.
- `FX_LIMIT=24`. Background calls stop at count 6 under overlay, purchase or discovery to reserve foreground space.
- `burst` budgets against existing effects and confetti. `softSparkle` spawns 9 and `throwConfetti` uses up to 24.
- `fxSprites` caches 48 px shapes by type and tint. With progress u, opacity is `(1-u)**2` and size factor `1-0.75*u`.
- `rewardActive` intercepts press. `release` consumes the tap via `skipReward` before an underlying action can fire.
- Ensure skip clears the transient owner, pending effects, active buttons, deadlines and any unplayed sounds.
- For an overlay preserve the final visible card. Align `o.at` with `o.t` so `cardAge` cannot restart the sequence.

## 3. Animation principles applied to Bean

- Give one event a clear sequence of preparation, impact and rest. Let the landing surface respond where Bean touches.
- `pressFeedback` reaches 0.94 in 0.05 s and returns over 0.07 s. Calm changes alpha. Keep `tapBox` at least 44 × 44.
- `drawOverlay` rises 16 px except for the route exception. `captureExit` fades the old frame with cubic-in progress.
- `toastProgress` enters over 0.22 s. A nonsticky toast exits from 1.82 to 2.00 s.
- `drawTuck` uses `f.t` advancing at 4/s. Keep the 0.25 s tuck, peek and settle inside the existing 0.95 s departure.
- Let other beds slide immediately. Keep the newest combo bubble above the bed when clear, else use `comboLane`.
- Confirm rewards with one destination bump. Keep gold, cream and soft pink accents behind the information.

## 4. Project rules

- Tap 0.10–0.14 s to 0.94. Small UI 0.18–0.24 s. Enter cards over 0.28–0.34 s, exit over 0.16–0.20 s.
- Use `easeOutBackK` around 1.2 on entry, `easeInCubic` on exit and sine or cubic in-out for point-to-point travel.
- Reward beat 0.22–0.30 s, stagger 0.12–0.16 s, full sequence 1.0–1.6 s, always skippable with one tap.
- Anticipation 0.10–0.18 s. Pop to 1.25–1.35 over 0.12–0.20 s. Travel 0.35–0.6 s. Settle at 1.12 over 0.15–0.25 s.
- Use real falling arcs. Tail trails 0.08–0.15 s. Keep contact objects responsive and paws planted.
- Glows and rays under 0.6 s. No harsh white flashes. Keep important text ≥14 pt at 375 pt width and faces clear.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Never use blurred shadows, a second floor oval on a cushion or a whole-cat bitmap squish for a landing.
- Avoid synchronous sine waves, hardcoded flight endpoints, `Math.random()` in render and per-frame sprite arrays.
- Do not add an uncapped particle pass, stretch board lockout, delay an award to the landing or replay a chime on skip.
- Never animate a displayed counter by mutating the save. Avoid click-through when a tap finishes a purchase.

## 6. Acceptance criteria

- On a 375 pt viewport each reward label clears the art. The newest bubble clears a crowded sleeper and expires by 0.9 s.
- No gap opens between rim, bed and cat at peak compression. Home has one visible cat at the opening handoff.
- A normal reward tap at 0.02 or 0.50 s finishes immediately, grants once and leaves no visible particles or queued chimes.
- Calm shows final rewards without flights. Normal `particlesDrawn ≤ 24` and Calm `particlesDrawn === 0` every frame.
- At 30/60/120 Hz the same action triggers each chime once. Reward skip clears its busy interval.
- Level replay and board input remain unchanged. The next legal slide can begin during a tuck or cheer.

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

Use `tests/selftest.js:638–710` to verify opening, early skip, crowded level 15, discovery, purchase and sticker paths.
Make 1× and ¼-speed PNG strips per `visual-qa` for bed entry, tuck, opening impact and a three-star win.
For full UI use the isolated browser game frame. Capture around 1.04 s opening, each star crest and the last coin landing.
At 30/60/120 Hz record actual event crossings, particle count, final totals and `feedbackBusy()` after skip.
Test early and late taps, rapid repeated taps, resize in flight, a tall hat, a blocked combo lane and Calm toggles.
Check equal baseline pixels for sleepers and inspect a live crowded board for responsive consecutive slides.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–7, especially “The four beats of any reward”, “Effects rules” and “Calm mode”.
- Combine `soft-body-physics` for cushion weight, `animation-director` for sequence timing and `visual-qa` for readability.
- Use `performance-engineer` for cache and pacing audits and `garment-fitting` for wear destinations.
