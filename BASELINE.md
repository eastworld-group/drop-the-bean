# Drop the Bean · Cat animation baseline

Worktree `d751dc0` · 16 Dec 2026 · Audit only. The clearest defects are a one-frame Santa hat reversal, neckwear covering paws, and the tail disappearing during turns. Planted walking feet tested well.

## 1. Architecture

References below use **A** for [js/art.js](js/art.js), **R** for [js/room.js](js/room.js), **S** for [js/screens.js](js/screens.js) and **M** for [js/main.js](js/main.js). Numbers are source lines. [MOTION.md](MOTION.md) lines 37–45 and 54–77 are the review criteria.

- **Renderer.** One immediate-mode Canvas 2D surface, CSS coordinates, DPR capped at 3 (core.js 42–58, M6–13). `render` rebuilds buttons, background, active screen, tabs and overlays (M313–359). Cats are paths, fills, strokes and clips in 100-unit local space. Coat proportions and paints come from `CAT_SHAPES` and `catPaint` (A505–559). Detail normally starts at size 80. Room forces it.
- **Draw order.** `drawCat` (A1309–1402) applies root scale, optional oval shadow, hop, lean about y=37, sleep mark and hat fit about the feet. `catCoat` (A1406–1461) paints rear tail, far legs, torso and sweater, near legs or seated paws, then the clipped wrapping tail. Far foreleg moves behind the body only above both side and stride thresholds of 0.5. Scratch inserts the post edge between forelegs (A1019–1030, R2076–2083).
- **Head pass.** Head offset, muzzle correction and `catHeadPose` → rear neck band → `paintHead` (sprout, head fill, clipped markings and ear interiors, outline, face) → expression → front neck trim → hat → grooming arm in restored body space (A1379–1401,1463–1511). Small sleepers can use `catNap` and a cached resting head (A620–655,1362–1378,1515–1532).
- **Hierarchy.** Nested canvas transforms with a separate head branch, spine/torso branch, root-space limbs and a mutable neck record. No general bone tree, skin weights or animation clips. `catLeg` moves the shoulder and caps reach at 22 units. `petLocal` inverts pose and fit for foot and prop contacts (A953–1016, R1964–2013,2043–2072).
- **Garments.** `drawHat` and both `drawNeck` passes inherit head position, scale, tilt, nod and muzzle offsets. Their radius is 27, reduced to 23.5 at full stride for neckwear only. They sit outside face yaw and ear swivels. The scarf end interpolates by stride/direction. `catSweater` shares spine, stand shear and walk squash, with its own wake/hip/lift fit. It misses `catBody`’s inner breathing scale and has no sleeve or arm attachments (A293–450,570–578,901–925,1299–1301,1382–1399).
- **Home.** `homeUpdate` changes independent deadlines, purr and hearts. `drawHomeCat` builds the pose from `homeCat`, hero seed and stage time. `drawHome` paints the cushion, cat, present and controls (S174–250,378–404).
- **Room.** `roomUpdate` advances state, `petGo/Step/Tracks` plan travel and four world-space feet, `petMotion` combines action envelopes, and `drawPetBody` mirrors the cat, converts targets and maps fields into `drawCat` (R1180–1368,1406–1469,1563–1788,2027–2073). `drawRoomPet` clips, restores rims/foreground props and adds feedback (R2166–2215).
- **Board.** `drawFloorCat` supplies seed, peek scale, wake, press, tilt and ears. `drawBedCat` handles settle/cheer, `drawTuck` the flight and peek. `drawCat` computes sleeper breath, right ear, tip and Z deadlines (S1509–1526,1713–1730, A1313–1353,1731–1751).
- **My Cat.** `drawMyCat.portrait` supplies breath, sway and a 0.56 s try-on lean/blink/smile. Previous and current looks blend over 0.24 s. Thumbnails have separate simplified poses (S563–605,689–714,726–752).
- **Timing and physics.** rAF advances seconds with dt capped at 50 ms. Menu time is subtracted from `stageTime`. Room updates before the menu branch, with a separate off-screen pause adjustment (M214–253,365–388, R1406–1414,1471–1476). Smoothstep, cosine pulses, sine easing and parabolic jumps drive the poses. `catNeck` exponentially follows eyes at 32/s and skull at 14/s unless `headLook` supplies scripted tracks. No cat spring velocities, inertial ears or simulated tail joints (A1261–1297, R1321–1354).
- **Input.** One pointer owns a press. Travel over 10 px cancels a tap. Release tests the original point against buttons in reverse draw order (M28–69,83–125). No dedicated head, nose, belly or paw zone on any of the three screens.

| Screen | Actual cat target and result |
|---|---|
| Home | One 0.72 × 0.95 cat-size rectangle. Tap calls `purrHome` or opens a waiting gift. No stroking or tail target (S202–211,392–404). |
| Room | Moving `petBox`, 44 px minimum, extended for scratch. Foreground items can win. Tap calls `petCat`. An awake tail region can start a pet gesture, but rub distance accrues only inside the body box. Every 50 px triggers affection. No tail-only tap or distinct tail response. Other room drags can spawn the feather (R1791–1833,1868–1880,1947–1960,2216–2229). |
| My Cat | No portrait hit target. Cat/outfit rows select, scroll or preview. A portrait tap leaves the current pose running (S665–752, M51,69). |

## 2. Rig checklist

**Present** means an independently driven feature. **Partial** includes static artwork, conditional controls and shared transforms. Motion is scripted unless a follow or delay is specified. No part has a physical spring.

| Part | Status | Fields and actual motion |
|---|---|---|
| Root | Present | `cx,cy,s,scale,sx,sy,hop,lean`, Room `x,y,angle`. Scripted travel, arcs and squash. |
| Pelvis | Partial | `shape.hip,haunch,shift,stretch,stand`. Hip width and spine offset, no independent pelvic rotation. |
| Torso | Present | `wake,breathe,shift,haunch,stride,side,phase,bob,stand,stretch`. Sine, shear and scale. |
| Chest | Partial | `chest` argument shifts bib, `breathe` scales body, `phase` rolls torso. No separate chest joint. |
| Neck | Partial | `neckJoint.at,eyes,look,tilt,nod`. First-order follow or direct `headLook`, no neck geometry. |
| Head | Present | `wake,look,nod,tilt,yaw,muzzle,shift,stand,stride,stretch`. Filtered or scripted, yaw shifts features. |
| Ear L / R | Present / Present | `earL,earR`, sleeper `flick` on R, `yaw` foreshortening. Tip rotations with scripted rebound (A1470–1489). |
| Eyes | Present | `wake,peekEyes,look,gazeY,yaw,neckJoint.eyes`. Both track one target, horizontal follow. |
| Eyelids | Partial | `blink,smile,peekEyes,wake` control paired scaling and lid crossfade. No wink (A1148–1202). |
| Pupils | Partial | `C.eye,look` or filtered `eyes`. Horizontal offset on eligible coats, fixed size. |
| Eyebrows | Partial | Only worried strokes under `mood === "sad"` with open eyes. No independent controls. |
| Nose | Partial | Static per-coat path, `mirrored` spot and shared muzzle transform. No twitch. |
| Mouth | Present | `smile,happy,content,mood,yawn,lick,chatter`. Scripted mouth and tongue (A1204–1255, R2016–2025). |
| Cheeks | Partial | `shape.cheek,paint.blush`. Fixed contour/blush, follow face only. |
| Whiskers | Partial | `detail` gates fixed strokes. No bend or lag. |
| Front legs | Present | `paws,contact,stand,reach,tuck,pitch,stretch,groom`. Scripted shoulder-to-mitten solve (A932–1030). |
| Back legs | Partial | `paws[2..3],side,stride,pushOff,rearLanding`. Profile gait and jumps, stand uses two paw stamps (A849–927). |
| Individual paws | Present | `paws[0..3].wx/wy,x/y,lift,flat,unfold,scale`, `pawSide,pawLift,kneadL/R,contact[d].curl`. Planted tracks and scripted curl. |
| Tail segments | Partial | Eight `tailX/Y` guide samples, `sway,swish,tailWag,tailCurl,wrap,perch,tailSide,phase`. Spatial waves and up to 120 ms delayed action sampling, no length constraints or momentum (A714–805). |
| Clothing | Partial | `neck` selects sweater, scarf, collar or bow tie. Transform inheritance and stride blend only. |
| Accessories | Partial | `hat,trailHat`, bell, bows, puffs and sprout. Rigid paths with inherited head follow only. |

## 3. Behavior checklist

Home (S174–250) uses fixed first cues then separate random rests. Room (R1051–1058,1123–1130,1156–1172,1380–1465) waits 3–6 s initially, sets a 10–18 s deadline at visit selection. It prefers a different activity, then a different spot, then samples uniformly. Visits last 5.8 s or 7.5 s for naps. Without usable spots it rolls 40% nap, then 60% stroll if still awake. There is no shared weighted mood scheduler.

| Behavior | Status | Trigger and timing |
|---|---|---|
| Breathing | Present | Continuous sine in Home/My Cat at 1.5 rad/s, Room 1.65 with gait/scratch suppression, board sleep 2.2 (S223,706, R1735–1738, A1317–1318). |
| Ear twitch | Present | Home 0.55 s then 2.5–8.5 s rest, random side. Room 0.58 s then 4–12 s, alternating. Board fixed seeded 9.7 s period. |
| Blink | Present | Home 0.62 s then 3–7 s rest. Room 0.52 s then 2.5–6 s. My Cat only during try-on. |
| Double blink | Missing | No paired idle cue. Groom wipe closure and later blink are separate action beats. |
| Look around | Present | Home chooses a side after 2.9 s plus 2.5–7.5 s rest. Room glance lasts 2.5 s, rests 4–10 s, 60% toy if available, otherwise view. Also tracks visitors/feather (R1573–1576,1701–1734). |
| Head tilt | Present | Home pulse starts 0.38 s after glance. Room uses gaze, travel, play and action curves. No separate scheduler. |
| Paw reposition | Partial | Home 0.45 s alternate lift or knead then 6–14 s rest. Returns to the same seat. Room feet gather after travel. |
| Tail flick | Present | Home curl 1.5 s plus 2–7 s rest, wrap 6 s plus 10–22 s. Room swish 1.8 s plus 5–11 s. Board tip repeats every 7.3 s. |
| Weight shift | Present | Home sine plus paw compensation. Room transfer, twice-stride bob and 75 ms delayed head, phase-driven (R1591–1620,1754). |
| Stretch | Present | Room `petSit` after deep nap, fixed 0.12–1.35 s envelope (R1157–1160,1572). |
| Yawn | Present | Room first at 5–8 s, 2.1 s envelope then 14–27 s rest. Suppressed by loaf/activity (R1454,1571). |
| Groom | Present | Room seated age +1.8 s, two licks, wipe, pause, blink through wash age 2.8 s. Fixed, interruptible (R1669–1677,1988–1989). |
| Knead | Present | Home 55% on subsequent paw rolls or after tap. Room on contented petting. Opposed sine gives 2.2 presses/s (S232–245, R1748–1755). |
| Sleepy | Present | Room loaf 5 s with 6–15 s reschedule, naps and wake blend. Board sleepers use seeded periods. |
| Attention seeking | Partial | Returns to foreground, Home raises paw. No explicit wait-for-player cue or escalation. |
| Curiosity | Present | Timed glances, toy tracking, sill visitor and chatter. Ends when the target or cue goes away. |
| Purr reaction | Present | Home 1.64 s hold, 0.56 s release, repeat extends. Room tap happy 1.8 s, rumble 1.6 s, hop/meow/purr gates 0.6/1.4/1.3 s. Stroke purr gate 2.6 s (R1577–1582,1807–1828,1956–1959). |

**Mood coverage.** These ratings describe visible states. The renderer recognizes `sad` and `content` literals plus numeric controls (A1150–1153,1210–1216,1322). No persistent mood selection, dwell weights or transitions between named moods.

| Mood | Status | Where and scheduling |
|---|---|---|
| Happy | Present | Home purr, Room `happy → smile`, win hop. Timed by tap or reward (S1691–1709). |
| Curious | Partial | Room glance/track and Home tilt, inherited target timers. |
| Sleepy | Present | Room loaf, yawn and nap timers, board sleep. |
| Excited | Partial | Feather shimmy, catch `proud` and star hop, event envelopes (R1644–1649,1680). |
| Relaxed | Partial | Quiet watch `content`, loaf and resting breath. Bound to activities. |
| Surprised | Missing | No startle, pupil widening or recovery cue. |
| Playful | Present | Toy visits, 1.8 s bat/chase loop and user-led feather play (R1655–1658,1678–1679,1879–1926). |
| Affectionate | Present | Touch-driven purr, hearts, squint and knead, subject to the gates above. |

## 4. Outfit fit audit

[Bean · k](baseline-outfits-k.png) · [Meowsy · g](baseline-outfits-g.png) · [Magic · z](baseline-outfits-z.png) · [Transition close-ups](baseline-outfits-detail.png)

- **Coverage.** All IDs from core.js 83–93, including seasonal items. (9 hats + bare) × (4 neck items + none) × 3 coats × 13 poses = **1,950 frames**, including 1,404 fully dressed. Each hat has five rows in order of none, collar, bowtie, scarf, sweater. View at native size.
- **Capture.** Node loaded the game scripts in HTML order with canvas, DOM and storage shims. Normal mode, seeded randomness, no opening, gift or holiday scenery. Pose sheets use real cat and prop passes, a simple sill marker and a tracking crop, with unrelated Room timers held back. Home at 0.50/2.25 s, walk at cycles 1, 1⅓, 1⅔, rope at 0.69 s, sill at 0.80/1.155 s, basket at 1.10 s, tap at 0.70 s, wash at seated age 3.49 s, wake stretch at 0.75 s and basic bowl at 0.80 s.
- **Checks.** Reviewed the sheets and repeated the matrix with separate flat inks for head, hats, knit, neck passes and paws. Percentages below use opaque interior pixels at sheet scale. Paw overlap is the fraction of still-visible paw ink immediately before front trim that trim replaces. Knit visibility compares final pixels with the original knit pass. These measurements describe layer overlap.
- **Hats and gaps.** All 1,755 hatted poses overlap head ink (minimum 188 px). No detached hat, separated limb or crop cut detected in the isolated silhouettes at half alpha, ignoring islands ≤8 px. Broad brims flatten the ear silhouette, especially top hat and wizard (rows 36–45). Pins ride the skull through ear motion.
- **Confirmed pop.** Detail rows 01–02, columns 4→5. Santa’s entire folded crown and puff reverse in one frame at both post handoffs. `trailHat` follows `p.at` (R1334,1356–1365,2068, A1395). This clears the scratching paws, but the abrupt side switch is conspicuous. The Room mirror also swaps asymmetric hats relative to Home.
- **Collar placement.** The bell hangs under the jaw while the band nearly vanishes during walking (4–14 visible band pixels versus 196–260 at Home). See detail 03 and rows 02/27. In stretch the bell sits on a mitten. The head-driven anchor lets the collar drift away from the chest.
- **Wrong depth.** Bow tie overwrites 68–69% of remaining paw ink in nap, 23–26% in stretch and 12–16% in knead. Scarf covers 13–16% in flight and about 9% during Home tilt. See rows 03–04, 13–14 and detail 04–05. Groom correctly puts the wiping arm over trim. The foreground bowl hides the bell and bow at peak dip, consistent with its depth.
- **Sweater.** No wholesale torso separation. High scratch stretches the pattern vertically, with bare arms emerging across the ribbing. Only 6–11% of knit survives the tuck and 8–12% the knead, versus 55–65% at Home. It reads as two red side slivers, then a full panel on landing (every fifth row, detail 06). The hem cannot follow local breathing.
- **Loose parts.** Puffs, bow loops, ribbon and bell remain rigid through launch and contact. The scarf changes angle for walking only. No independent settling, cuff deformation or collision response.

## 5. Motion baseline

- [Home idle](baseline-idle.png) has 41 portrait crops from 0–10 s inclusive at 0.25 s, plus 16 frames each at 0.05 s around blink and ear twitch. At 2.15 s the shrinking iris and lid briefly overlap. The mouth stays open through the blink. The ear moves mostly at the tip around 3.60 s. The 5.25 s paw lift returns to precisely the old spot.
- **Rhythm.** Home breath and nod share the 1.5 rad/s sine. Knead drives opposing feet, shift and tilt together. The torso feels stiff between events. Tail waves and lateral sway have distinct clocks. No clear random jitter in these samples. Sparse strips cannot rule out single-frame hitches.
- [Room motion](baseline-room.png) shows one stride, turn, stop, sill jump, scratch and pet. The turn compresses the tail horizontally until it disappears around 0.30–0.37 s, then reappears on the opposite side (R1611–1615, A730–731,774). The chest stays nearly frontal. Paws bunch at 1.40/2.10 s and again as the stop folds into a sit.
- **Grounding.** No sustained walk slide observed. `node tools/check-catanim.js` with raster gates (lines 274,477,602,688) passed 30/60/120 Hz checks, 62% duty on each foot, 40,552 planted contact comparisons with max drift 0.00000 px as reported, 2.50 peak steps/s on the listed routes, and ≥92.6% exposed scratch mitten across 500 looks. The drift test excludes lifting/unfolding feet. Scratch pulls make contact, though the head remains almost face-on.
- **Jump.** Sill launch at 0.32 s, touch at 1.06 s and rear peak 95 ms later match the timing targets. During flight the shadow disappears above 0.4 flight weight. In the landing squash the whole cat compresses while the puff stays fixed. The small tap hop leaves a fixed-width oval beneath the feet (R1623–1643,2030–2036).
- [Touch](baseline-touch.png) uses real pointer down/up at the portrait centre after 0.50 s, through +1.00 s. Home and Room both hop, close eyes, show hearts and knead. At +1 s the hearts are gone, both still smile and Room retains purr arcs. Home has no changing contact shadow or cushion compression, so the hop can look suspended (S33–39,215,389–401). My Cat shows only idle movement. The ring is an audit annotation.

## 6. Performance baseline

Node 24.15.0, `@napi-rs/canvas` 0.1.100 via `NODE_PATH=$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules`. Bean at 390 × 844, DPR 1. Fixed timestamps, 150 warm-ups then **2,000 calls per row** timed with `hrtime.bigint`. Cat rows replay captured options without pose construction or outer room transforms. Full rows call M313 `render()` with UI and background, excluding update, audio and browser compositing.

| Workload | Size | Median call (ms) | Median including 1 px readback (ms) |
|---|---:|---:|---:|
| Board sleeper, cached head | 57 | 0.014 | 0.059 |
| Home idle, bare | 257.4 | 0.118 | 0.908 |
| Home idle, Santa + sweater | 257.4 | 0.185 | 1.364 |
| Walk, wizard + scarf | 150 | 0.212 | 0.904 |
| High scratch, Santa + sweater | 91 | 0.240 | 0.875 |
| Landing, party + bow tie | 82 | 0.197 | 0.542 |
| Basket nap, beanie + collar | 84 | 0.113 | 0.438 |
| Full Home, bare | 390 × 844 | 0.606 | 2.941 |
| Full bedroom, bare, seated | 390 × 844 | 0.706 | 3.705 |

- **Interpretation.** Readback after every call forces deferred work and adds synchronization cost. Neither column predicts phone FPS. A separate 500-render V8 allocation sample (512-byte interval, including collected objects) estimated ~36 KiB/Home and ~50 KiB/Room per render. Exact object counts and native allocations were unavailable.
- **Work per frame.** Warm Home/Room issued 133/150 path starts, 43/52 saves, 3/5 clips and built 13/14 buttons. Repeated labels, pose objects and closures (S215,241–242, R1596–1603,1703,1752–1787), local foot points, prop filtering/sorting (R2046–2071,2380–2383), and button rebuilding are allocation candidates. My Cat redraws previews and can paint two portraits during a blend.
- **Paint.** Zero gradient creations and zero `Math.random` calls in either warm render probe. Nine coat gradients cached per shape, room shades/glows memoized, tail arrays reused (A524–558,723–724,1312, R133–153). Randomness mostly schedules updates or initializes state, including lazy `newPet` on first Room draw. Shadows are translucent shapes. No canvas blur shadow or filter found.
- **Pacing.** M361–388 runs update each rAF, generally redraws idle at ~20 Hz. Recent input (0.6 s), fade/UI, board jobs, effects, intro, pushes/tucks, cat deadlines, scroll inertia and screen changes can force draws. Normal unobscured Room and My Cat stay full rate. Home uses gesture windows, purr and FX despite M373’s comment (S371–375, R2230–2236,2304). In a simulated 60 Hz run Home ranged from 20 to 60 draws/s. Room and My Cat held 60. All three settled at 20 in Calm. Overlays suppress stage-busy checks.

## Priorities by visible impact

1. **[technical-artist]** Keep Santa’s fold on a continuous path into and out of scratch. Preserve the clear high mittens.
2. **[technical-artist]** Give the collar a chest-to-jaw anchor. Keep a visible band behind the bell through stride and stretch.
3. **[technical-artist]** Split neck trim around raised paws. Check nap bow tie, stretch and airborne scarf first.
4. **[physics]** Carry the tail behind the hips on turns with a length-preserving chain. Retain the 80–150 ms tip lag.
5. **[technical-artist]** Fit sweater shoulder openings and hem to breath and reach. Keep a recognizable knit panel between pressing paws.
6. **[touch]** Add pose-relative head, nose, belly and paw hits with distinct responses on Home and Room. Preserve gift and prop priority.
7. **[touch]** Follow the visible tail for taps and rubs. Let a stroke continue onto the tail without starting feather play.
8. **[touch]** Make the My Cat portrait respond to petting while preserving row drags and try-on gestures.
9. **[polish]** Compress the Home cushion under contact and vary the shadow with hop height. Anchor the sill landing to its surface.
10. **[physics]** Add damped follow-through to puffs, ribbon, bell and scarf with clearance for eyes and paws.
11. **[behavior]** Coordinate Home gestures with weighted choices, cooldowns and pauses. Vary wash onset and add occasional double blinks.
12. **[technical-artist]** Separate shoulder and pelvic turns. Carry the face into a stronger three-quarter scratch and smooth the final paw gather.
13. **[behavior]** Give curiosity, affection and sleepiness distinct gaze and rest patterns. Add an occasional invitation and brief surprise recovery.
14. **[physics]** Let ears settle independently after motion and offset the head from the breathing cycle. Preserve Calm and frame-rate invariance.
15. **[performance]** Cache stable room ordering and repeated UI work. Reuse pose scratch storage and gate quiet redraws while preserving fast gestures.
