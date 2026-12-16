# Drop the Bean · independent character animation review

**Overall polish 6/10 · 2 high, 5 med, 3 low**  
Revision `084be6d` · 16 December 2026 · reviewed against [MOTION.md](MOTION.md) and [.claude/skills/visual-qa/SKILL.md](.claude/skills/visual-qa/SKILL.md).

**Fix the Calm sleep transition and the hearts over the eyes first.** The strongest motion is the sequence from looking up to asking for attention, then settling. The clearest breaks occur between poses. A scratch mitten briefly separates, the turning tail hits the bottom of the room, and a clothing change draws two faces. The steady walking tests pass.

[Home](qa-home.png) · [Touch](qa-touch.png) · [Room](qa-room.png) · [Clothing and Calm](qa-style.png) · [Timing and outfits](qa-timing.png)

Read each row left to right. The label under each frame gives its cell and time in seconds. The crops keep a fixed camera within each comparison. Some deliberately enlarge only the feet or face. The horizontal white frame in Room C is the game's own boundary.

## Reproduction

Unless specified, use Bean (`k`), bare, normal motion, 375 × 667 at DPR 1, 60 Hz. Times are elapsed from the test cue, rounded to the nearest tick. Use a fresh `companionGame` from `tools/check-catanim.js:1222–1278`, default seed 34. Its `init` advances 0.500 s before the cue. Set the named outfit, clear the toast and seasonal decor, suppress unrelated Room trips with `pet.until = Infinity`, then render. Advance `time = 0.5 + i / hz`, `update(1 / hz)`, `render()`. Use `tap(b, zone)` for paired pointer events. A triple tap is three head taps at 0, 0.150 and 0.300 s. Each My Cat item tested was owned.

For a stationary prop, set `S.room.put[spot] = id`, call `petArrive(pet, petSeat(spot))` and set `pet.rest = 0`. Start the sill jump at `petFoot("sill")` with `fy = feet`, then call `petGo(pet, petSeat("sill"))`. The horizontal walk starts at x 80, feet 395, k 150/236, face +1, and ends at x 280 at the same depth and size. Use face −1 for the turn-then-walk timing test. The separate bottom-edge turn starts at the default empty-bedroom seat. Measurements use original screen coordinates before evidence-sheet scaling.

## Defects

High means a direct Calm or face-visibility violation. Med means a visible break in anatomy, contact or layering. Low means a smaller discrepancy most apparent under magnification or slow sampling.

### 01 · High · Calm still animates the full sleep curl and wake

**Home · wizard and scarf · [qa-style.png](qa-style.png) F1–F6.** Enable Calm before the idle interval. Leave the screen untouched. The seeded nap begins at +73.300 s (life clock 73.800). At +73.900 the tail swings out, by +74.200 it crosses the cushion, and the paws rise while the torso rolls into the curl. Tap the head at +75.250. The tail sweeps back out by +75.600. This exceeds the breathing, blink, head-turn and fade allowance in §6.

**Likely cause and fix.** `js/screens.js:284–296,718–745` applies the same 1.65 s sleep and 0.62 s wake interpolation in Calm. `js/art.js:845–885,1693–1747` converts it into body and tail travel. In Calm, select the two settled poses and fade between their finished images, or change state directly. Keep hit testing on the active pose.

### 02 · High · Hearts cover the eyes during a scratch or jump

**Room · rope post or sill · [qa-touch.png](qa-touch.png) A1–A6, B1–B6.** Start `post/o_rope`. At +0.800 tap the head near (165, 333). At +0.817 the hearts mask both eyes. They pass up the forehead as Bean sits. Separately, tap at (218, 246) at +0.600 of the sill jump. The ascending face passes behind the hearts at +0.750–0.850. The standing and airborne poses expose the problem much more clearly than the seated control in C3.

**Likely cause and fix.** `js/room.js:1918–1923,1939–1943,2358` spawns hearts at a fixed distance above the feet and paints them last. Start above the transformed head with a margin for sprite radius. Clip or move active hearts around the moving face on every frame, including flight.

### 03 · Med · A white mitten separates from the arm

**Room · rope post · [qa-room.png](qa-room.png) A3–A5, B2–B5.** Watch the screen-left mitten as Bean reaches up at +0.300–0.333 and releases at +2.450–2.467. A strip of background opens between the mitten and chest. The forearm has already shrunk away. This repeats with the sweater. In the isolated bare render, the disconnected piece occupies 143 and 140 pixels respectively at the two release ticks.

**Likely cause and fix.** `js/art.js:1083–1090,1114–1179` scales the whole foreleg by the unfolding amount while the paw follows a separate target curve from `js/room.js:2083–2099`. Keep a full-width wrist connecting the rendered paw and moving shoulder until the body hides the join. Test both directions of the transition, including the second bout.

### 04 · Med · The tail is cut flat at the bottom of a turn

**Room · empty bedroom · [qa-room.png](qa-room.png) C1–C6.** Start at (180, 426), k 1, facing right. Request the shelf with `petGo(pet, petSeat("shelf"))`. At +0.217 and +0.300–0.333 the plume dips through the white room border. The tip ends abruptly at y 517. With only the room clip omitted for diagnosis, the silhouette reaches y 526 at +0.333.

**Likely cause and fix.** `js/art.js:819–843` caps the lowest joint at 39 local units, leaving the outline and tip radius outside that limit. `js/room.js:2310–2319` clips the result. Constrain the painted outer contour to the available floor clearance after scale and rotation. Preserve the lag and the room clip.

### 05 · Med · The sweater makes both paws skate sideways while kneading

**Room · sweater only · [qa-room.png](qa-room.png) D1–D6 versus E1–E6.** At the default seat start `beanAction(pet.life, "knead", pet.life.now)`. From +0.450 to +0.683 the loaded screen-left paw moves from x 163.0 to 147.7, then back by +0.900. Bare, it moves from 163.4 to 163.6. Both sleeves spread and close together on each press. This is separate from the walking stance test.

**Likely cause and fix.** `js/art.js:1114–1127,1138–1141` adds 7.3 units times the absolute knead amount to each paw for sweater clearance. Keep the loaded paw fixed. Fit the cuff and panel around the alternating wrists, allowing the free paw to travel.

### 06 · Med · Changing clothes doubles the portrait

**My Cat · Santa and sweater · [qa-style.png](qa-style.png) A2–A5, B2–B5, C2–C5.** In independent runs choose wizard, tap Santa again to remove it, or choose scarf. At +0.050–0.083 there are two eye and muzzle outlines, grey transparent patches and doubled toes. At +0.117–0.167 the old hat remains behind the new one. Removing Santa shows the old cap through the ears.

**Likely cause and fix.** `js/screens.js:1082–1089,1116–1127,1210–1252` paints two entire cats with differing size, wiggle and alpha. Paint one shared body, face and paw pose. Blend outgoing and incoming clothing at the same anchors, then play the reaction. If a full dissolve is needed, composite finished portraits once each.

### 07 · Med · A forepaw disappears abruptly and a miniature foot grows through the flank

**Room · horizontal walk · sweater only · [qa-room.png](qa-room.png) F1–F6, bare stop G2–G5.** Between +0.317 and +0.333 the central white forepaw vanishes behind the sweater as stride changes from 0.484 to 0.562. A tiny white rear toe is already visible high on the red panel. At the stop the central paw reappears between +3.683 and +3.700 as stride falls through 0.5. The middle of the walk reads much better in [qa-timing.png](qa-timing.png) J1–J6.

**Likely cause and fix.** `js/art.js:1011–1039,1714–1742` scales the rear foot from zero and switches the far front leg across the torso at a hard threshold. Uncover a normal-sized rear foot progressively below the belly. Move the far leg behind the torso while it is already occluded, or use a continuous silhouette mask.

### 08 · Low · Forefeet slide inward after landing on the sill

**Room · sweater only · [qa-room.png](qa-room.png) H2–H6.** From +1.067 to +1.200, the screen-right forepaw shifts from x 259.3 to 249.0 while y stays within about one pixel of 265. The other retracts from x 235.8 to 231.4. The body settles convincingly, but there is no visible lift to explain the change of print.

**Likely cause and fix.** `js/room.js:1751–1768` releases reach during compression. `js/art.js:1120–1127` also widens sweater paws with reach. Capture the landing prints in ledge coordinates and use `petLocal` until unloading, then gather with a small lift.

### 09 · Low · My Cat accessories move rigidly through the surprise hop

**My Cat versus Home · wizard and scarf · [qa-style.png](qa-style.png) D1–D6 versus E1–E6.** Triple-tap the head. Compare the rise at +0.483, apex at +0.550 and landing at +0.700. My Cat's brim and scarf stop with their parent pose. The two scenes reach the same 4.195-unit hop, but the My Cat secondary-motion inputs remain absent. Peak absolute hat and neck offsets over 1.3 s were 0 and 0 there, versus 0.054 and 0.033 radians on Home.

**Likely cause and fix.** `js/screens.js:449–455,1230–1244` clears the follow state without installing the equivalent of Home's `homeUpdate` and `pose.follow`. `js/art.js:1661,1687` falls back to zero. Update one portrait spring per simulation step and share it across clothing layers. Reset it in Calm.

### 10 · Low · The purr changes apparent frequency at 30 Hz

**Home · wizard and scarf · [qa-timing.png](qa-timing.png) A1–C6.** Tap the head once. Read six consecutive frames starting at +0.700 at each rate. At 30 Hz nose x goes 190.86 → 191.23 → 191.21 → 190.78 → 190.35 → 190.33. At 60 Hz it reverses direction almost every frame. The excursion is under one screen pixel in these samples, easiest to see enlarged.

**Likely cause and fix.** `js/screens.js:712–715,745,1238` and `js/room.js:1708` use a 25 Hz sine. At 30 samples/s it appears as a slower 5 Hz wobble even when common timestamps match. Use a lower-frequency, low-amplitude body cue below 15 Hz or attenuate the high-frequency component for long frame intervals.

## Scores

Scores reflect the rendered character, including the transitions. A 5 indicates a repeated visible weakness, 7 a convincing result with identifiable flaws and 9 a near-clean result across the tested cases. Overall polish is an independent judgment.

| Category | /10 | Evidence and judgment |
|---|---:|---|
| Animation fluidity | 6 | Home C1–C6 carries a continuous lick, wipe and return. Room A–B and F–G break the contour at both ends of an action. |
| Character personality | 8 | Home B4 and D1 show a stronger second request. Touch E–G distinguish a belly lean, a raised paw and a glance back at the tail. |
| Physical weight | 6 | Timing D–F shows a measured crouch, arc and staggered contact. Room D versus E and H show the two sliding contacts. |
| Clothing fit | 6 | Timing I1–I6 shows trim clear of the scratching mittens across coats. Room D and F expose the cost of making space for the sweater. |
| Accessory physics | 6 | Style D versus E shows the missing portrait follow-through. The stock mount test peaked at 0.0665 rad and settled below 0.1 px after about 160 ms. No detached hat confirmed. |
| Touch responsiveness | 8 | All 126 sampled input cases selected the expected initial reaction. Touch C–I shows distinct zone responses, gaze reversal and surprise. Hearts obscure feedback in A–B. |
| Visual consistency | 6 | The same expression reads across all three surfaces in Touch C–G. Style A–C doubles the silhouette and Room C clips the turning tail. |
| Facial expressiveness | 8 | Home C, F and G show a cheek wipe, closed-eye smile, gradual reopening and yawn. The smaller mood differences rely heavily on lid height. |
| Natural idle behavior | 7 | Home A–G covers varied activity and two requests with quiet gaps. The sleepy look in D5 largely disappears behind closed lids. The untouched My Cat preview held a much more fixed expression. |
| Performance | 7 | Local p95 elapsed times were 3.53, 5.52 and 5.76 ms. All 21 immediate resume comparisons matched. The 30 Hz purr differs perceptually and real-device pacing is unverified. |
| **Overall polish** | **6** | The character is appealing and responsive. Repeated scratch, outfit and turn defects plus the two rule violations keep this below sign-off. |

## Coverage and evidence limits

**Method.** The temporary Node scripts used the source and seeded loaders from `tools/check-catanim.js`, with `@napi-rs/canvas` from the requested runtime. The full-screen companion loader includes the main loop up to startup and uses simulated storage, visibility, pointer and clock events. The isolated checks use the real drawing routines. No game source was changed. All five sheets contain actual rendered crops with labels outside the artwork.

- **Speed review.** Used the skill's ordered frame strips at 1/12 s for 1× and 1/48 s for 0.25×, plus consecutive native-rate frames around discontinuities. The 60-second Home run was inspected in four 180-frame grids at 1× and twelve 240-frame grids at 0.25×, with larger quarter-speed strips on individual actions and the nap transition. Simulation ticks advanced between captures. For slow strips, 240 simulation ticks/s allowed exact sample intervals. Separate 30/60/120 Hz runs used native ticks. The five saved sheets select key frames, often spaced irregularly.
- **Home.** Seed 34 produced droop, flick, curiosity, knead, tilt, paw, invite, look, wash and stretch in the first minute. The first and second requests started at +24.700 and +37.633. Happy, excited, playful, relaxed and sleepy occurred naturally. Seed 1 supplied affectionate and curious, yawn at +13.767 and shift at +50.067. Surprise came from rapid taps. Extended seed 34 past sleep and tapped at +76.000. Single and double blinks were sampled. The minute-long grids were thumbnail reviews for continuity.
- **Input.** Inspected all five touch zones, finger follow and rapid taps on all three screens at both sampling intervals. For Touch H, press the head, move by (+100, −60) immediately, then to (−155, +45) relative to the press at +0.400 and release at +0.850. Separate sweeps used Meowsy with wizard and scarf, seven input cases × three screens × two Calm settings × three rates. Zero wrong initial reactions or missed triple-tap surprise states. No hop or particles in the sampled Calm reactions. Also inspected seven taps 0.300 s apart, including the Room photo reward.
- **Inactivity.** Only Home has the timed inactivity nap in `beanAdvance`. The default empty Room visited the sill, sun and shelf over 88 s. Basket sleep and tap-to-wake were exercised independently (Touch J). My Cat stayed awake through +88 s. No separate inactivity sleep/wake path was found for those two screens. A spontaneous furnished-room nap remains **unverified**.
- **Room and outfits.** Inspected walk, turn, stop, jump, scratch, basket nap, knead, groom and eat. Automated raster coverage comprised 10 coats × 10 hat choices × 5 neck choices including empty slots, at 61 samples (30,500 renders). These included 26 Room action samples, 14 Home action/sleep samples and seven touch samples per surface. The sweep repainted each combination at the sampled pose and checked image data and finite face coordinates. It did not independently simulate every outfit's history. Visually reviewed all 500 looks distributed over five 100-cell comparisons at scratch +0.98, walk +1.20, nap +0.48, wash +1.65 and eat +0.74, plus focused strips and post variants. **Unverified** for every individual outfit at every pose, time, speed and rate. The matrix measures rendering coverage.
- **Scratch follow-up.** At ten ticks (17–21 and 146–150 at 60 Hz) checked 5,000 isolated character frames without shadows or rake marks. An eight-connected alpha mask at ≥128 looked for a separate 50–230 pixel island near the reaching paw. It flagged 494 distinct looks at least once, including 459 at tick 148. This is a screening count. The Bean examples in Room A–B were checked against the normal composited scene.
- **Other checks.** No persistent planted-foot jitter, excessive elastic stretching, detached hats, clearly visible four-paw spread during cruise, persistent shadow gap or cushion mismatch confirmed in the inspected samples. The Home hop test unloaded to zero sink and exceeded 8% on landing. The stock gait test measured 62% stance on all four tracks, 2.50 peak foresteps/s and 0.00000 px reported drift across 39,468 loaded contacts. At 120/150/170 px the worst reported two-paw count was 182/191. Minimum exposed scratch mitten was 92.6%. These measurements concern full contact and do not clear the transition defects.

### Timing and performance

| Simulated screen · wizard and scarf | Median ms | p95 ms | Max ms |
|---|---:|---:|---:|
| Home idle | 3.44 | 3.53 | 4.49 |
| Room turn, walk, settle | 4.53 | 5.52 | 5.96 |
| My Cat preview | 5.67 | 5.76 | 7.38 |

Measured with Node 24.15.0 at 375 × 667, DPR 1, 60 Hz simulation. Each sample timed one update, full render and 1 × 1 pixel readback with `process.hrtime.bigint()`. Discarded 60 warm-up frames, then measured 600 frames per screen. None of these 1,800 samples exceeded 8.33 ms. No new main-context gradients observed in these runs. The stock simulated frame loop drew 60 times/s on all three normal screens and 20 times/s in quiet Calm. These are local workload timings and simulated draw counts.

**Visibility and refresh.** At each rate, hid and resumed during Home finger follow, Room turn, sill flight, scratch, basket settle, meal and My Cat outfit change. Hid at +0.400 except flight (+0.700) and change (+0.100). Dispatched `visibilitychange` on both edges, ran hidden frames at 10 and 20 s wall time, then resumed at 60 s. All 21 first-visible full-frame RGBA hashes matched the frame just before hiding. Timing D2–F3 shows the flight pairs.

The stock guard matched 249 common RGBA frames at all three rates. In the additional comparisons, the sill jump, basket settle and outfit change also matched. Small differences occurred during turn completion, scratch release, eating and finger release. With events aligned to common ticks, the largest measured nose-position spread in these four tests was 0.122 px at turn completion. Finger release on a 0.850 s cue also rounds to different ticks at 30 and 60 Hz. No visible resume jump was confirmed.

**Verification limits.** JavaScript syntax checks, `node tools/check.js` and `node tools/check-catanim.js` passed. All 300 protected samples compared identically to the same checked-out HEAD, with 60 cache hits. This checks reproducibility only. Full-screen canvas spot checks also covered 320 × 568 at DPR 2. Chrome exited with SIGABRT before the browser self-test started. Live 1× and 0.25× playback, the browser self-test, real OS backgrounding, DOM text-field overlays, installed-PWA behavior, GPU presentation, mobile frame pacing and touch-to-photon latency remain **unverified**.
