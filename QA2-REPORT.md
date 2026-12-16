# Drop the Bean · independent animation QA, pass 2

**Overall polish 7/10. All ten original repros are fixed. Nine additional findings remain, five medium and four low.** Reviewed `ecdfecb` on 16 December 2026 against [MOTION.md](MOTION.md) and the [visual QA standard](.claude/skills/visual-qa/SKILL.md). The comparison build is `084be6d` from [pass 1](QA-REPORT.md).

**Fix the interrupted walk first.** A tap just before the first step moves Bean’s nose 22.5 px in one frame. The most visible new side effect of the fixes is in landscape Home, where moving hearts clear the hat but cross the title. During steady motion the alternating footfalls, post work and grooming read well. Calm now skips the long sleep curl.

[Room](qa2-room.png) · [Portrait](qa2-portrait.png) · [Findings](qa2-findings.png) · [Input](qa2-input.png) · [Life](qa2-life.png)

Read rows left to right. Each label identifies the cell and usually the elapsed seconds. Life A–C compare moods at +0.650 s. Crops stay fixed within a row, with some details enlarged. Measurements use original logical screen pixels. Medium indicates a visible break in continuity, visibility or input feedback. Low indicates a brief or localized issue most apparent on close inspection. No high-severity failure confirmed in this pass.

## Reproduction key

Use Node 24.15.0 with `@napi-rs/canvas` on the requested NODE_PATH. Load the prefix of `tools/check-catanim.js` before `const checks = game(`. Use a fresh `companionGame()` per run, or `companionGame("084be6d")` for comparison. Keep its fixed UUID, date fixture, seeded random stream, real pointer handlers and simulated DOM/storage. The first two sheets use `animScene` and the original cues directly. Additional cases expose the same loader’s local functions in memory.

Unless specified, use Bean (`k`), seed 34, 375 × 667, DPR 1, normal motion, 60 Hz, bare. Call `init(screen)`, which advances 0.500 s. Clear the toast, set `xmasYear=0`, own the tested items, set the outfit and prevent unrelated idle trips with `pet.until=Infinity`. Render the initial pose. Advance `time=.5+i/hz` and `update(1/hz)` every tick. Render at sample times and before inputs. Use paired pointerdown/up at the indicated frame, after painting it. Triple taps hit the current head at 0, .150 and .300 s.

- **Walk** starts at x 80, fy 395, k 150/236 and face +1. Call `petGo(pet,{x:280,feet:395,k:pet.k,face:1})`. The reverse-start test begins facing −1.
- **Turn** requests `petGo(pet,petSeat("shelf"))` from the default empty bedroom at (180,426), k 1, facing right. **Jump** starts on `petFoot(sp)` with fy set to feet, then requests `petSeat(sp)` for sill or shelf.
- **Props** use `S.room.put[sp]=id`, `petArrive(pet,petSeat(sp))` and `pet.rest=0`. Use post/o_rope, bed/b_basket and bowl/d_double. For knead or groom run `beanAction(pet.life,"knead",pet.life.now)` or the same call with `"wash"` at the empty seat.

## Original ten defects

| ID | Status | Repro and observed evidence |
|---|---|---|
| 01 · Calm sleep and wake | **Fixed** | Home, wizard/scarf. Portrait A1–A6 switches straight to the finished curl at 73.300, holds at 73.900 and 74.200, then wakes on the next tick after the 75.250 head tap. All 181 checked samples had binary wake and valid head, nose and tail hits. |
| 02 · Hearts over eyes | **Fixed** | Room A2–A6 and B1–B6. Tap the post pose at .800 near (165,333) or the sill jump at .600 near (218,246). Eyes remain clear during descent and ascent. Minimum sprite-edge clearance above the projected head was 4.42 and 3.68 px respectively. See N2 for a different collision. |
| 03 · Detached scratch mitten | **Fixed** | Room C2–C5 and D2–D5. Bare reach at .300–.333 and sweater release at 2.450–2.467 have continuous wrists. At 120 Hz both paw centers were connected to the head through alpha ≥128 in 191 transition frames per outfit across two bouts. |
| 04 · Turn clips tail | **Fixed** | Room E1–E6. At .217 and .300–.333 the tip stays rounded above the white frame. The isolated 120 Hz plume had at least 3 px clearance. N4 concerns the toes in a different action. |
| 05 · Kneading slide | **Fixed** | Room F1–F6 versus G1–G6, sweater versus bare. From .450 through .683 to .900 the supporting mitten stays put while the other lifts. Loaded lateral spans were .061 and .061 px, with identical bare and dressed traces. |
| 06 · Double portrait | **Fixed** | My Cat, Santa/sweater. Select wizard, remove Santa or select scarf in separate runs. Portrait B–D shows one face throughout .050–.167. One opaque head and one torso per frame for 15 ticks in each change. N3 concerns a second selection in flight. |
| 07 · Vanishing forepaw and miniature rear toe | **Fixed at original thresholds** | Room H3–H4 and I3–I4. At .317–.333 and 3.683–3.700 the paw area changes progressively. The rear sock emerges full-sized below the belly. Largest marked-area step was 33.7% rightward and 38.5% leftward, both bare and dressed. N8 records a new contour artifact. |
| 08 · Sill landing slide | **Fixed** | Room J2–J6, sweater. The right and left centers hold at x 259.32 and 235.77 through 1.200. Across 30/60/120 Hz drift stayed below .00005 px, followed by a 2.73–2.97 px lift. Shelf remains affected in N6. |
| 09 · Rigid My Cat accessories | **Fixed** | Portrait E2–E5 versus F2–F5, triple tap with wizard/scarf. At rise .483, apex .550 and landing .700 the mounts now follow through. My Cat and Home spring traces matched at all three rates. Absolute 60 Hz peaks were .0540 rad for the hat and .0332 for the scarf. |
| 10 · Aliased purr | **Fixed** | Portrait G–I, single Home head tap with wizard/scarf, six successive frames per rate from .700. The 30 Hz nose x sequence is 190.66, 191.08, 191.05, 190.58, 190.46, 190.87. Seven cycles in one second at each rate and zero common-tick nose spread. |

## Additional findings

### N1 · Medium · A head tap cancels an almost complete rise in one frame

**Input A3–A4 versus B3–B4.** Start the sweater walk. At .450 tap (133.14,398.89). By .467 the long side pose has become a front-facing sit. The nose goes from (117.35,427.17) to (95.43,421.99), a 22.53 px jump. Both feet reset together. The untapped control keeps its pose. Reproduced on both revisions.

**Likely cause and fix.** In `js/room.js:1195–1204,1327–1330` a redirect before travel clears the trip while gait is already .975. Preserve the current rise and reverse it through a short gather, maintaining the planted feet. Let the face acknowledge the tap immediately.

### N2 · Medium · Landscape hearts cross the Home title

**Findings A1–A6 versus B1–B6.** At 667 × 375, DPR 1, wizard/sweater, tap the head once. At .017–.183 all three hearts pass over the lettering. At .050 the middle heart is at y 72.3, previously 96.0. The earlier hat overlap has moved into the title. This is a regression against §5.

**Likely cause and fix.** `js/screens.js:716–728,787–791,922–943` constrains hearts against the moving head without reserving the logo. When vertical clearance runs out, use lateral lanes inside the stage or suppress the hearts. Check all sprite edges against both bounds.

### N3 · Medium · An interrupted outfit fade flashes the intended hat and resizes the face

**Findings C2–C6 versus D2–D6.** My Cat, Santa/sweater, owned wizard. Set `rowScroll.outfits=408` and render. Tap Wizard at (153,530) at 0 and again at .100 to remove it. At .100 Santa is still translucent. At .117 an almost opaque wizard hat appears, then fades away. Head center drops 8.53 px and fitted scale falls from 1.834 to 1.685 px/unit in one tick. Single selection passes smoothly through bare ears. The old build also flashed the target, with double facial features. The new single-body transition retains the interruption problem.

**Likely cause and fix.** `js/screens.js:1130–1136,1165–1171,1287–1294,1318–1327` saves the selected IDs as the outgoing look. Capture the currently painted slot, opacity, size and fit instead. Reverse the active blend when the same item is deselected. Keep the shared opaque body.

### N4 · Medium · A natural stretch cuts off both forepaws

**Findings E1–E6.** Empty Room, sweater, seed 49. Leave trips enabled and wait. The first stretch starts at 1.300. At 2.000–2.250 both white toes end flat on the white border. In an isolated draw at 2.000 the silhouette reaches y 523, with 257 pixels at alpha ≥128 below the last visible row y 517. Bare also clips under a direct stretch cue. Confirmed on both revisions.

**Likely cause and fix.** `js/art.js:1160–1167,1219–1225` advances and lengthens the mittens as they reach. `js/room.js:2225–2229,2349–2352` supplies a floor constraint during pivots only. Limit the transformed toe bottoms during stretch or shift the shoulders back and up to retain the reach. Keep the room clip.

### N5 · Medium · Visible moving paw centers can select furniture or belly

**Input C2–C6, D2–D6 and E2–E6.** Wear the sweater. In independent rope-post runs tap (111,354) at .467 or (120,331) at .800. Both are on white mittens. Scratching continues with no pet count or reaction. At .800 the local hit test recognizes a paw, but only the post button covers the point. Separately, tap the shelf landing’s left mitten at (95,256) at 1.133. The selected zone is belly. The projected center is (95.26,256.16). The reach miss and shelf misclassification also occur on the old build.

**Likely cause and fix.** `js/room.js:1910–1918,2415–2423` extends the hit box upward for scratch, leaving the outstretched wrists outside its width. `js/screens.js:585–605,618–637` tests a simplified contact pose and gives the covering prop priority. Store the final visible paw centers and radii from `js/art.js:1156–1227`, including reach, pitch and nonlinear extension. Test exposed mitten ink before the prop, keeping the rest of the post tappable.

### N6 · Low · The shelf still lets the landing feet slide

**Findings F1–F6 versus Room J2–J6.** Jump to the shelf in the sweater. From 1.067 to 1.200 the screen-left print moves right from x 92.65 to 102.42 while y changes from 256.01 to 256.45. The other moves from x 115.05 to 119.24. There is no corresponding unloading lift. This is the shelf version of 08.

**Likely cause and fix.** The brace in `js/room.js:1760–1766` and print solver at `2090–2112` explicitly select the sill. Share that treatment with supported shelf landings, using the actual facing and scale. Check both travel directions.

### N7 · Low · The walking nose reaction expires while Bean brakes

**Input F1–F6 versus G1–G6.** In the sweater walk tap the nose at 2.000 near (214.92,426.90). The handler selects nose and hearts appear. Blink and nose displacement both remain zero for the next 42 ticks at 60 Hz. The seated control closes its eyes by .183. A nose tap at .400 of the sill jump also expires before seating. The walking case reproduces on both builds.

**Likely cause and fix.** `js/room.js:1523–1539,2240–2242` gates the entire reaction on availability while `js/screens.js:350–356,393–399` advances its .62 s timer. Allow a short blink and nose twitch during travel while preserving authored contacts and direction.

### N8 · Low · The new paw reveal cuts a straight edge across the sweater

**Findings G2–G5 and H3–H6.** Watch the central white forepaw on the sweater walk at .283–.333 and again at 3.667–3.717. The upper outline is cut horizontally in the middle of the red knit. The straight white edge passes through the pattern, above the curved hem. The old tiny rear foot and binary swap are gone. The replacement mask is visible at quarter speed.

**Likely cause and fix.** `js/art.js:1059–1067,1770–1793` clips the front-facing pass against a moving rectangle. Align the reveal with the curved lower chest or hem and retain the dark seam over the covered portion. Keep the current foot scale and contact tracks.

### N9 · Low · Calm shelf fade puts one face inside the other

**Life K1–K5.** With Calm on and wizard/scarf equipped, request the shelf from the default seat. At .050–.150 the smaller destination face appears across the departing cat’s eye and muzzle. The old eyes and brim remain visible through it. Both versions show this. The fade itself is allowed by §6. The overlapping facial features are the visual defect.

**Likely cause and fix.** `js/room.js:1184–1193,2352–2357` paints both rigs with per-stroke alpha. When projected face bounds intersect, fade the finished outgoing pose to empty before revealing the destination, or switch directly as on Calm Home. Keep both roots stationary.

## Scorecard

A 5 indicates a repeated visible weakness, 7 a convincing result with identifiable flaws and 9 a near-clean result across the cases examined. Overall polish is an independent judgment.

| Category | /10 | Evidence |
|---|---:|---|
| Animation fluidity | 7 | Life H1–H8 flows through lick, wipe, return and blink. Input A3–A4 still snaps when the first step is interrupted. |
| Character personality | 8 | Life D5 and D7 distinguish the two requests for attention. Input H–J gives belly, paw and tail touches different intent. |
| Physical weight | 7 | Room F–G holds the loaded mitten and J adds an unloading lift. Findings F shows the remaining 9.77 px shelf slide. |
| Clothing fit | 7 | Life F3–F7 keeps the Santa pom clear of the mittens. Findings G–H exposes the rectangular cut through the knit. |
| Accessory physics | 8 | Portrait E–F now shares the same follow-through. The mount test peaked at .0665 rad and settled below .1 px after about .160 s. No detached mount confirmed. |
| Touch responsiveness | 6 | All 126 stationary input cases passed initial selection. Input C–F shows missed moving paws and a lost nose cue. |
| Visual consistency | 6 | Life A–C carries the same mood across all three surfaces. Findings A, C and E show title overlap, a size jump and clipped toes. |
| Facial expressiveness | 8 | Life E2–E3 and H5–H8 show a wipe, wide yawn and delayed blink. Curious and surprised are close in the settled A–C portraits. |
| Natural idle behavior | 7 | Life D–E shows varied requests, grooming, shifts and sleep. My Cat starts from a much more static preview. The Room stretch breaks the resting silhouette. |
| Performance | 8 | 249 stock common-rate RGBA frames and all 66 added resume pairs matched. Local p95 stayed below 5.6 ms. Device presentation is unverified. |
| **Overall polish** | **7** | The old face obstruction and Calm sleep failure are resolved. Movement interrupted by input and the landscape title collision still need work. |

## Coverage and limits

**Speed and visual review.** Used the skill’s ordered raster strips at 1/12 s per sample for 1× and 1/48 s for 0.25×. Advanced all intervening simulation ticks, usually at 60 and 240 Hz respectively. Inspected thumbnail sequences for continuity, then larger crops and successive native ticks for individual findings. The five linked sheets select representative times, often irregularly spaced. Full-scene checks included 375 × 667 DPR 1, 320 × 568 DPR 2 and landscape Home at 667 × 375 DPR 1.

**Idle and moods.** Reviewed 90 s of Home at both intervals for seed 34 in wizard/scarf and seed 1 in sweater, plus seed 34 in Calm. Seed 34 includes droop, flick, curiosity, knead, tilt, paw, invite, look, wash, stretch and shift. Seed 1 adds yawns. Both reach sleep around 75 s. Life D and E show the two normal runs. Compared all eight moods on Home, Room and My Cat at both intervals with Calm off and on. Life A–C uses direct `beanMood` cues with unrelated blinks and decisions held, including enabling the touched portrait path. These are controlled expressions. Surprise was also triggered by real pointer events.

**Interaction and Room.** Reviewed head, nose, belly, paw, tail, finger tracking and triple taps on all three surfaces in both modes at both intervals. For tracking, press the head, move by (+100,−60), reverse to (−155,+45) at .400, release at .850. Also checked head-to-tail strokes and seven Room head taps .300 s apart. The photo reward unlocked in both modes, with discovery animation only in normal. The separate rate sweep used Meowsy, wizard/scarf, seven inputs × three screens × two modes × three rates. It checked initial zones, surprise and selected Calm effects. N5 and N7 require moving targets.

Reviewed walk, reverse start, turn, stop, sill and shelf jumps, rope post, basket nap and wake, knead, wash, double bowl and the three My Cat outfit changes. Life F–J shows selected actions. Calm destination tests used `petGo` and held poses. No forbidden jump, flight or particle burst confirmed in the sampled Calm character sequences. No persistent floating, alternating planted-foot jitter, over-elastic arm, detached accessory or mechanical four-foot synchronization confirmed. At full gait the stock test measured 62% stance on each track, 2.50 peak foresteps/s and 0.00000 px normalized drift over 39,468 loaded contacts. At 120/150/170 px the worst two-paw result was 182/191, with no readable four-paw frames in the measured set. Minimum exposed scratch mitten was 92.6%. Maximum foreleg length was 22.00 units and length/width 1.949. Toy, nudge and muzzle errors were zero at reported precision.

**Outfits.** Used every `HEROES` coat × empty or one of nine hats × empty or one of four neck items. The 500 looks were repainted at 30 selected poses across ten scenes, then at five samples centered on each of scratch .980, walk 1.200, nap .480, wash 1.650 and meal .740 at each speed. That is 40,000 raster draws including repeated centers. All returned finite face coordinates and nonempty sampled pixels near the nose. Visually inspected three 500-look thumbnail grids distributing poses across combinations, plus the focused sequences. The raster count is a coverage check. Individual fit across all 40,000 draws and independently simulated motion histories for every look remain **unverified**.

**Rates and suspension.** Tested 30/60/120 Hz with both Calm settings. Paused Home after a head tap, turn, sill, shelf, scratch, basket, wash, knead, bowl, My Cat wizard-to-Santa change and walk. Pauses occurred at .400 except turn .300, jumps .700, change .100 and walk 1.200. Dispatched hidden visibility, ran hidden frames at 10 and 20 s, then restored visibility and ran the first frame at 60 s. All 66 before/after full-frame SHA-256 hashes matched. Common 30 Hz samples up to each interruption had zero measured nose spread. These results concern the tested windows.

**Local workload.** Timed update, full draw and 1 × 1 readback with `process.hrtime.bigint()` at 60 Hz, 375 × 667 DPR 1, wizard/scarf. Discarded 60 warm-up frames per scene, then timed 600. No main-context gradient creation during the measured frames. Simulated normal redraw was 60/s and quiet Calm 20/s on all three screens.

| Scene | Median ms | p95 ms | Max ms |
|---|---:|---:|---:|
| Home idle | 3.43 | 3.57 | 4.43 |
| Room turn, walk, settle | 4.51 | 5.54 | 5.85 |
| My Cat preview | 5.04 | 5.12 | 6.67 |

**Verification boundary.** JavaScript syntax checks, `node tools/check.js` and `node tools/check-catanim.js` passed. All 300 protected raster hashes matched `084be6d`, with 60 cached head hits per build. Chrome exited with SIGABRT before the browser self-test started. Live 1× and 0.25× playback, the browser suite, DOM overlays, installed-PWA lifecycle, OS backgrounding, GPU frame presentation, mobile pacing and touch-to-photon latency remain **unverified**. No tracked files changed.
