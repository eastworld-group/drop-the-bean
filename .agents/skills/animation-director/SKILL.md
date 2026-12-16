---
name: animation-director
description: "Use to maintain MOTION.md, direct timing and staging, critique frame sheets or review cross-screen animation changes in js/art.js, js/room.js, js/screens.js, js/main.js and tools/check-catanim.js."
---

# Animation director for Drop the Bean

## 1. Scope in this repo

- Own `MOTION.md` as the motion specification. Read sections 1–7 and “Cat locomotion” before judging a change.
- Keep reviews read-only when requested. Edit the rulebook only within a task that authorizes a rule change.
- Trace the requested scene from its input, through its clock and pose, to the actual composited frame.
- `js/core.js:17–38` contains easing and `rewardBeat`. `js/art.js:122,1261–1309` contains `pressFeedback` and cat curves.
- `js/room.js:1180–1367` gives `petGo`, `petTracks` and `petStep`. `petMotion` at 1563 returns action weights.
- `drawPetBody` at 2027 maps `m.head,travelHead,ears,gait,landing,rearLanding,scratch` to `drawCat`.
- `js/art.js:725,901,953,1406,1470` covers plume, torso, foreleg, depth order and ears.
- `js/screens.js:174–251,280–403` connects `homeCat`, `drawHomeCat`, `drawOpening`, `homeBusy` and `drawHome`.
- `js/main.js:149–198,215,365` owns `cardAge`, `cardDuration`, `skipReward`, `feedbackBusy`, `stageTime` and `frame`.
- `js/screens.js:1950,2025–2085` has `STAR_AT`, `winDuration`, `winRewards` and `drawOverlay`.
- `js/album.js:109–174` stages parcels. `js/play.js:542–619` handles final awards and effect spawning.
- `tools/check-catanim.js:194–274,477–688,790–922` covers staged rows, identity, traces, walk checks and sheets.

## 2. Technical knowledge and math

### Run a timing review

1. Write one sentence naming Bean's intention, the player's cue and the final readable state.
2. Record the baseline ref, scene, coat, outfit, viewport, Calm setting, start event and time origin.
3. Build a cue table before tuning. Distinguish the physical contact from the visual peak and from input release.
4. For each cue, record rule range, authored timestamp, observed crossing and deviation in milliseconds.
5. Sample the same performance at 30/60/120 Hz. Check absolute time first, normalized phase second.
6. Compare anticipation, contact, recoil and final hold. Check interrupts before approval.

Example for an ordinary sill jump measured from `trip.t=0`, excluding a preceding approach or turn.

| Cue | Expected time | Evidence |
|---|---|---|
| Crouch peak | 0.16 s | `push` peaks, paws stay down |
| Launch | 0.32 s | `p.fy` leaves mark, hind push follows |
| Front contact | `land=launch+air` | `landing===1`, rear still below 0.5 |
| Rear contact | `land+0.095` | `rearLanding===1` |
| Recovery | `land+0.22` | Trip can retire, `p.landedAt` retained |
| Tail finish | Through `land+0.42` for landing bend | 0.30 s bend plus 0.12 s tip lag |

```js
const u = clamp01((age - start) / duration);
const enter = easeOutBackK(u, 1.2);
const exitAlpha = 1 - easeInCubic(u);
const travel = easeInOutSine(u);
const height = 4*u*(1-u);
const fired = previousAge < cue && age >= cue;
```

Use `fired` for a once-only sound or transition, with explicit initialization for a cue at zero.
If a frame spans several cues, consume them in chronological order and pass the unused time onward.
A sampled crossing at hz can be late by less than one sample. Distinguish that from a drifting authored clock.
For a hold use `petBeat(t,start,peak,hold,end)`. Use `catPulse` for a single rounded out-and-back.
Compare step cadence with `Δphase/(π*Δt)`. Compare tail lag by corresponding action peaks, excluding idle sway.

### Resolve disagreements

- Separate rulebook targets, implementation values and guard tolerances in the review.
- Example: the rule calls for 62% stance. The guard's 60–66% interval is a test tolerance.
- Example: the special feather pounce uses 0.58 s aim and 0.44 s air. Review ordinary jumps separately.
- `cardDuration` delegates by kind. A short no-coin win can use a 0.90 s floor. Flag discrepancies explicitly.
- For an approved rule revision, document rationale, scope, numbers, affected functions, guard coverage and observed frames.
- Never relax a threshold merely to turn a failing sample green. Record intentional baseline changes by pose.

## 3. Animation principles applied to Bean

### Critique each frame sheet

- At normal size, can the player name the action before the accent appears?
- At 1× speed, does Bean pause long enough to focus before changing direction?
- At ¼ speed, do the eyes lead, then head, shoulders, hips and finally tail?
- At contact, trace the actual paw or lip and the object. Does the reaction start from that same point?
- At passing, can two dominant mittens be read against the belly? Is the hat clear of both eyes?
- On scratch, is the far wrist behind the shaft edge and the near one visible even under Santa's puff?
- On recovery, does the weight settle before the last tail movement? Is rest free of drift?
- Check the first and last three frames at every handoff. Inspect the clip boundary and any cached/vector switch.
- Review without particles and again in the full scene. Text, gaze and contact should remain clear.
- Check skip, rapid re-entry, resize, menu hold and Calm during the largest displacement.
- Write each finding with scene, frame time, measured miss, affected function and the smallest useful correction.

## 4. Project rules

- Tap feedback 0.10–0.14 s to 0.94 scale. Small UI 0.18–0.24 s.
- Cards enter over 0.28–0.34 s with 16 px rise, fade and small back overshoot. Exit over 0.16–0.20 s, cubic in.
- Reward beats 0.22–0.30 s each, stagger 0.12–0.16 s. Whole sequence 1.0–1.6 s, skippable with one tap.
- Anticipate 0.10–0.18 s, pop to 1.25–1.35 over 0.12–0.20 s, travel 0.35–0.6 s, settle at 1.12 over 0.15–0.25 s.
- Cat gestures 0.25–0.6 s, actions 0.6–2.6 s. Tail lag 80–150 ms. Knead 2.0–2.4 presses/s.
- Walk LH/LF/RH/RF phases 0/.25/.50/.75 with 62% stance. Cruise 2.4–2.6 foresteps/s, max 3.0, ramps ~240 ms.
- Torso ~1.14 × 0.90, leg exposure 5–8, track spacing 6 front/5 rear, lift 3–4 front/2–3 rear.
- Planted angle ideally ≤15°, max 25°. Swing ≤30°. Two dominant paws, never a readable four.
- Contact squash ~2.5%. Bob 3–4 twice per stride. Half-size head bob follows 60–90 ms later.
- Eyes first, head near 80 ms, shoulders near 120 ms. Turn in 400–500 ms. Gather on stopping.
- Post 110–115% of standing height. Alternate 26-unit pulls, 200 ms down plus 120 ms back.
- Ordinary jump 320 ms prep, 500–750 ms flight, 80–110 ms hind delay, 220 ms recovery.
- Glows under 0.6 s. Important text ≥14 pt on a 375 pt phone. Keep effects clear of text and faces.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Reject bitmap stretching, lockstep sine tracks, world-space clothing and arm length used to rescue staging.
- Reject fixed-step-per-render springs, per-frame array creation and `Math.random()` in render.
- Never approve on a contact sheet alone when the question is pacing. Watch the sequence in real time too.
- Never treat a clean still hash as proof of good timing or an idle rate as proof of smooth active animation.

## 6. Acceptance criteria

- Every changed beat has a named clock, observable endpoint, measured timing and pass or documented deviation.
- No unexplained guard failure, unchanged-pose pixel mismatch, visible four-paw frame or missed contact.
- One tap completes a reward without residue, duplicate award or accidental underlying action.
- At the three target rates the event order matches. Each sampled cue occurs within one frame of authored time.
- Review notes distinguish inspected frames, automated checks, unavailable evidence and unresolved issues.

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

Run `node tools/check-catanim.js --catwalk HEAD` for locomotion. Inspect `review-catwalk.png` at native size.
Use `visual-qa` to make 1× and ¼-speed PNG sheets. Match pose phase for shape and elapsed time for pacing.
Check the current walk against actual sampled lifts. The old diagram in `--catwalk` assumes a two-beat baseline.
Compare Home, room and board with at least one bare and one dressed coat. Include a 375 pt phone viewport.
Replay the 30/60/120 Hz traces and check `tests/selftest.js:638–710` for opening, skip, combo and Calm behavior.
Report the highest-impact issue first, the evidence for it and the criterion for closing it.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1–7 and “Cat locomotion” are the source of timing and staging decisions.
- Combine `visual-qa` for proof, `character-animation` and `feline-behavior` for acting, `game-polish` for UI.
- Use `procedural-motion` for timing math and `performance-engineer` for pacing that depends on load.
