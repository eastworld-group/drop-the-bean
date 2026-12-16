# Drop the Bean · v36 room animation audit

**Bedroom 6/10 · Kitchen 4/10 · Garden 5/10 · Home 8/10**

Bean is most convincing when she notices something, commits her weight and gets an answer. Watch the white mittens pull down the post or close around the feather. Then watch her walk to the Kitchen mat. She shrinks, crosses the tabletop, tips over, sits upright and looks at us for another 3½ seconds. Five visits to that mat in three minutes all tell the same story.

**Start with the trip and the face.** Moving toward a nearby toy can halve Bean's size. The expressive cat from Home is already in the room, especially in the foreground. Most of the time her shared expression controls are faded out. Fixing those two things would improve almost every visit. Keep the round silhouette, little white socks, quiet holds and soft reaction to a hand.

[01 · Phone size and timelines](room-01-overview.png) · [02 · Travel](room-02-travel.png) · [03 · Support and jumps](room-03-support.png) · [04 · Activities](room-04-activities.png) · [05 · Face and touch](room-05-life.png)

Read **W5.3** as row W5, cell 3 from the left. S, C and T are on 01, W on 02, J on 03, P on 04 and L on 05. Start with 01 at native size. The other sheets use fixed crops within each row. Red rows show **0.25×**. KEYS rows skip time deliberately.

## What a player sees

| Room | Verdict | What dominates three minutes |
|---|---|---|
| Bedroom | **6** · Most rewarding to explore. Best vertical staging and clearest prop acting. | Great shelf-tail silhouette, scratch pulls and fishbowl nudge. The basket disappears behind the big cat, then she walks through its front. The cushion trip makes her tiny. Even with a post in both setups she never chose it in either run. S2, T1/T4, W10, J4, P6, P12 |
| Kitchen | **4** · Easiest to predict. | Mat → bowls → mat, with a foreground return every time. The table makes the walk look impossible. In the dressed run the fir breaks the pattern, but the fountain still reads as eating. The countertop, kitchen shelf and window are scenery. T2/T5, W1, P1, P3–4 |
| Garden | **5** · The ball earns a smile, then the pattern shows. | Ball and hammock alternate for the whole ordinary run. She seems to shrink as she comes **closer**. The hammock catches her at the waist, with white toes visible below the fabric. The pond and birdhouse offer little reason to look around. T3/T6, W3, J9–10, P8 |
| Home | **8** · Clear emotional reference. | The eyes, tipped head, settling paw and cushion are large enough to read together. A droop, yawn and gradual curl make the eventual nap feel earned. Some long smiles still look held. S1, C1–2, L1, L3, L5 |

### Time budget

Seconds out of 180 per run, rounded to tenths. **Trip** includes waiting to release, turning, rising, walking, flight and settling while `p.move` exists. **Visit** starts at arrival. **Free** is foreground time with neither a trip nor a prop. **Face off** is time with `p.life.weight === 0`, sampled separately at 48 Hz. Action-specific eyes, breathing, tail motion and some touch reactions still work then.

| Timeline | Seed | Trip | Visit | Free | Face off | Scheduled blinks |
|---|---:|---:|---:|---:|---:|---:|
| T1 Bedroom | 12345 | 89.7 | 63.1 | 27.2 | 151.3 | 11 |
| T2 Kitchen | 12345 | 96.9 | 58.0 | 25.1 | 153.4 | 11 |
| T3 Garden | 12345 | 85.2 | 68.3 | 26.5 | 151.8 | 12 |
| T4 Bedroom | 71 | 81.7 | 70.6 | 27.7 | 150.5 | 12 |
| T5 Kitchen | 71 | 74.8 | 63.8 | 41.4 | 136.8 | 15 |
| T6 Garden | 71 | 71.0 | 68.2 | 40.8 | 137.5 | 14 |

Home scheduled **13 and 16** blink events in just **90 s** per seed. A double counts once. This measures the shared blink scheduler, excluding smiles and scripted closures. In T2 the first three starts are 2.00, 19.33 and 37.50 s. In T1 only 49.1 of the 89.7 trip seconds are actual walking travel. In T2 that split is 64.4 of 96.9. Simply speeding up the feet misses a lot of the wait.

### Activity scores

10 means clear intent, convincing weight and a satisfying repeat at phone size. 5 means identifiable but mechanical or easy to miss. Scores describe the visible performance, including its staging.

| Moment | /10 | Player-eye read | Cells |
|---|---:|---|---|
| Sitting, breathing, watching us | 7 | The early tilt and blink work. The same open smile during a long visit looks vacant. | L2, P1.6–8 |
| Walking across / into depth | 6 / 4 | Cute two-sock rhythm across the floor. Going away, a forward-facing head and receding body give a sliding impression. | W6–7 |
| Turn / first step / last step | 5 / 5 / 6 | Tail changes sides more clearly than the chest turns. One sock gets swallowed by the bib. The final gather is softer, then she resets to camera. | W4–5, W8–9 |
| Shelf and sill up / down / landing | 6 / 5 / 6 | Real arc and crouch. The tucked sit hangs in the air and the target gets little advance inspection. Front contact reads better than rear weight. | J1–3 |
| Shelf perch and loaf | 7 | Lovely dangling tail and compact loaf. The little push is easy to miss beside the books. | C3, P12 |
| Bed entry / exit | 3 / 4 | A walk with a dissolving rim in both directions. There is no bed jump in v36. | J4–5 |
| Lying down / basket nap / cushion nap | 5 / 6 / 5 | A cute curl. Few signs of choosing a comfortable position. On the cushion the drifting z carries much of the motion. | J6–7 |
| Hammock up / sleep / wake and down | 5 / 5 / 4 | Good launch, rigid catch, same sleep as a basket. The wake stretch breaks the illusion of fabric. | J8–11 |
| Rug, mat and sun roll | 4 | The whole seated pose rotates onto its ear and rights itself. There is no sustained side lie. | P1–2 |
| Bedroom food / Kitchen food / water | 6 / 6 / 4 | Lip meets food. Repeated deep bows overwhelm the small mouth. The fountain hides the muzzle. | P3–5 |
| Scratching | 8 | Tall stretch, high brace, alternating pulls, low tail and responsive post all read. Second set is a replay. | P6–7 |
| Yarn / ball / butterfly | 6 / 6 / 5 | A real hit, then a predictable rewind. The staked toy gets almost the same gesture. | P8–9, P13 |
| High feather / low pounce | 4 / 8 | The high pat waves at empty air. The low catch has a delightful wait, wiggle, pin and proud lift. | L12–14 |
| Groom / knead | 7 / 6 | The cheek wipe is clear, the two licks much smaller. The press reads better from the shoulder shift than from the sock. Only one wash across T1–3. | L4, L1, T1–3 |
| Seasonal fir / window | 3 / 6 | One held tilt at the fir. The bird earns a real head turn, but it is easier to follow the bird than Bean's eyes. | P10–11 |
| Head tap / stroke / paw / tail | 8 / 7 / 7 / 3 | Warm lean, squint, purr marks and raised mitten. A visible tail can send her away. | L5–11 |
| Hats and outfits in motion | 7 | Santa's puff clears the scratch. The cuffs stay on the wrists. At the fountain and sill the small face competes with the hat and prop. | P4, P7, P9, P11, C3 |

## Twelve changes, ranked by visible payoff

Times below are seconds unless marked ms. Positions are room units unless described as rig units (100 per nominal cat size) or screen points. Each target is a proposal. Function names identify the **current** cause in `js/room.js`. Edit ownership is defined separately below.

### 1 · A · Keep Bean's size believable across the floor

**W2.1–8, W3.1–8, W10.1–8, C3–7.** Garden feet move from y394 to **424**, yet the nominal size drops from 203 to **100**. Kitchen y422 → 428 costs 175 → 108. The pad ends at 73. `petHome` and `petSeat` choose size independently. `petGo`, `petProgress` and `petStep` interpolate the difference throughout the trip. The player sees a zoom-out while Bean comes forward.

**Direct it.** Give the front lane one depth scale. Prototype 142–154 on the floor at y394–428, 118–132 near y330. Keep a larger foreground portrait only if it can blend into that lane without a visible size cliff. Aim for ≤15% change across a nearly level crossing. Move the approach mark back from the toy and recompute shoulder reach, hat clearance and prints at that size. Fit tiny supports by widening the usable cushion or bed and lowering the curled silhouette. Avoid squeezing the whole rig on the final step. Compare the same floorboards before and after.

### 2 · B · Let the face stay awake between gestures

**L1.2–7, L2.2–7, W6.1–8, P10.3–8, P11.2–8.** The shared look works in the foreground. `roomUpdate` gates `beanAdvance` with resting and available, then drains life weight in 160 ms. `drawPetBody` also excludes gait and multiplies by `1 - m.amt`. The old `newPet` blink and ear deadlines start at Infinity. `petMotion` holds a fir gaze after 0.36 s for almost the entire 5.8 s. At the sill tracking changes look, tilt and nod, with little vertical eye travel.

**Direct it.** Separate lids, pupil, one ear and gaze from body activity. Carry a softened mood through walks and awake holds. Allow a blink every 3–6 s when safe, closing by .14, holding to .21 and opening by .42. Protect the last .20 before contact and the next .15. At the fir find a low bauble at .15, lift eyes to the star at 1.1, tip the chin 80 ms later, blink slowly at 2.3, return to a light at 3.6. At the window lead the skull by 80 ms with the visitor's actual elevation, hold briefly at the mullion and release after it passes. Keep the rain quiet.

### 3 · A · Walk around things and spend less time retracing

**W1.3–7, W2.4–6, T2–3.** The paws cross the pink tabletop near 6.56 s. `petHome` scores a destination, `petGo` and `petStep` take a straight segment, and `drawRoomView` paints Bean after the table. On expiry `roomUpdate` sends her to the same foreground mark. Even the next nearby activity starts over there.

**Direct it.** Use a clear foot lane around the left of the table, then turn behind its top on the way to the mat. For bowls use the front lane with correct leg occlusion. Test the swept feet and belly against real table, pond, post and bed footprints. Start looking toward the bend .18 early, carry cadence through a shallow bend and replant each swinging paw on its new tangent. No intermediate sit. Permit a short direct trip between nearby compatible activities, with a .35–.55 look first. Preserve explicit invitations and committed flights.

### 4 · B · Break the mat–bowl and toy–nap loops

**T2, T3, T5, T6, L4.1–8, P6.3–4 versus P6.7–8.** `petIdle` prefers a different activity with an 18 s per-spot cooldown. With two usable spots this often guarantees alternation. `petVisit` starts its delay on departure. `petArrive` gives almost everything 5.8 s, naps 7.5. In T2 five identical mat/bowl pairs leave room for just one wash. `petMotion` gives the post two identical 2.6 s sets.

**Direct it.** After two outings, make staying put a real option for 4–7 s. Choose a 1.2 s listening pause, a 2.8 s wash or a gaze toward the birdhouse or kitchen window, followed by a quiet breath. Remember the last two actions. Choose duration and variant once at the decision, with mood bias. Keep the wash landmarks at .57/.96 lick, 1.70 wipe and 2.55 blink. Sometimes finish scratching after one set with a .35 shoulder release and .45 satisfied blink. Preserve the 200/120 ms pulls. Verify both seeds stop producing five identical pairs without turning every pause into a trick.

### 5 · A · Make the pivot and first step one decision

**W4.3–7, W5.2–7, W7.1–5, W8.4–8, W9.1–8.** The first Kitchen turn starts at 3.75. Travel waits until 4.69. `petGo` stacks .46 turn and .48 rise. `petStep`, `petLead` and `petMotion` already stagger the head, twist and plume, but the white bib stays nearly frontal. `petTracks` and `drawPetBody` fold one sock under the chest. On the depth route the far mitt and bib visually merge. This looks like skating even where the planted print is stable.

**Direct it.** Eyes at 0, nose at .08, shoulder at .12, hips at .20. Load the outside paw at .24, lift the inside mitten 3–4 rig units at .32, set it on the new bearing at .44. Overlap the rise so travel can start near .55. Keep the tail 80–150 ms behind. Show the bib moving over the planted paw and bias the head toward depth. Retain the four beats, 62% stance, 2.4–2.6 foresteps/s and .24 ramps. Finish with a short print, rear gather, then lower hips over .22–.30 while looking at the destination.

### 6 · B · Give Bean a real side lie

**P1.2–8, P2.2–8.** `petMotion` adds 1.46 radians plus wiggle to the whole cat, with little vertical compensation. The feet stack, the ear becomes the support and the shadow stays under the middle. The roll ends at 2.32, leaving 3.48 s upright. `petShadow` mostly widens the oval.

**Direct it.** Fold forepaws by .24, let one hip take weight at .42, lower ribs at .65 and rest cheek last at .87. Build a curved side silhouette with one low extended mitten and the other tucked. Lock the lower flank to the rug and spread the shadow there. Hold for 1.4–2.4 s with a breath and one delayed tip curl. To rise, lift head .16 before the chest, brace a paw, then gather over .45. Reuse the pose on the sun patch with a longer sleepy hold.

### 7 · A · Clear the bed rim and give the hammock weight

**J4.2–6, J5.5–8, J9.2–7, J10.5–6.** `petFoot` has marks only for shelf, sill and hammock. A basket gets a walk. `drawRoomPet` fades its rim over .28 s. The hammock isn't in `PET_BEDS`, so `petMotion` supplies no loaded sink. `drawPetRim` and `hammock` in garden-things.js use a small ambient sway. On landing and especially the stretch the toes show below the cloth.

**Direct it.** Stop outside the basket. Look down .15, compress to .32, make a low .50 arc clearing the front lip, forefeet inside first, hind +.09 and hips settle by +.22. Reverse the support order on exit. Step onto a low pad without a jump. At hammock contact drive the cloth center down 5–7 units over .12, rebound 2 by .29, settle loaded by .55. Share one fabric curve for shadow, body, rim and paw clipping, with fixed posts. Wake into a shorter in-sling stretch. No toe should emerge under the cloth.

### 8 · B · Answer the tail tap the player actually made

**L9.1–5 versus L10.1–8 and L11.1–8.** At 1.00 s, `beanHit` says tail at (215.54, 481.12) in Bedroom and (132.14, 523.78) in Kitchen. The Garden tail at (312.98, 484.26) correctly receives the same gesture. The presses resolve to **bed** and **krug**. `petBox` misses the outer plume. `petButtons` and `visitButton` leave a prop underneath, and `beanDown` in screens.js only rescues a reaching paw over a background visit. `petCat` never receives these taps.

**Direct it.** Honor a real visible plume hit above background props, keeping foreground bowl/toy ink and bare gaps tappable. Reuse the existing tail reaction. Ear turns by .12, eyes by .17, head by .27, tip curls after the ear, relax by 1.0. Keep head lean and purr, paw lift, stroke distance and seven-tap discovery intact. Test both coordinates and a point just beyond the tip. A tail stroke should stay attached to the cat.

### 9 · B · Let the result of a bat determine the next move

**P8.2/5/7 and .3/6/8, P9.3–8, P13.3–8, L12.2/7, L14.3–6.** `petMotion` runs a 1.8 s loop. `petToy` sends the ball out 26 units then back to origin by 1.72. There are hits at .70, 2.50 and 4.30, then the start of a fourth windup. The high-feather pulse in `roomUpdate` repeats every 1.26. At L12.2 the nearest mitten center is around (196, 512), feather center (180, 408). The low pin in `stepFeather` and `petContact` is much stronger.

**Direct it.** Keep the first hit. Let the ball coast and stop for .35–.65, eyes tracking ahead. Follow with a short shoulder scoot, a softer opposite-paw trap, then a .50 inspect. Finish at rest without a partial fourth bat. Give the butterfly a .28 spring-back and one tentative second touch. Above reach, follow with ears, chin and a held preparatory paw for .35, then wait for descent. Keep the low pounce's .58 aim, .44 flight, .30 recovery and locked launch target. Never lengthen the leg to cover the gap.

### 10 · B · Separate bites from laps

**P3.3/5/7, P4.3/5/7, P5.1–8.** `petMotion` repeats the same 1.6 s dip three times, reducing vertical scale by .28 and tipping the body .23 radians. `petMeal` and `petMuzzle` find the lip accurately. `drawPetPlay` swaps crumbs for a ripple, but the fountain column hides much of the face.

**Direct it.** Brace the mittens once, sniff at .20, lower shoulders into the first bite at .65–.85. Keep the hips up and use a small jaw/cheek pulse, swallow at 1.15, take a shorter second bite, then glance up before a last lick. At water, stage the nose beside the spout. Hold low for two or three .25–.33 tongue laps, each followed by a small contact ripple, then swallow for .45. Recompute lip position on each contact. Keep food sound crossings on bites only.

### 11 · B · Make the three naps feel chosen

**C2–4, J6.3–8, J7.1–8, J10.1–4, L3.5–8.** `petArrive` starts the nap immediately. `roomUpdate` closes wake over .80 s and reverses it in .36. `petMotion` suppresses content kneading during the visit. Much of the remaining 6.7 s is a similar curl with breathing and a z from `drawRoomPet`. `petSit` schedules a 1.35 s stretch on deep wake.

**Direct it.** After physical settling, sniff the basket edge for .28 and tuck paws one at a time. On the cushion do three alternating presses at 2.2/s before curling. Let the hammock rebound carry the chin down. Close lids over .45, lower chin .12 later and wrap the tip last. Leave 3–5 s genuinely quiet with one visible rib breath, optionally a single ear twitch. Wake ear first, slit eyes at .22 and lift head by .55 before the support-specific stretch. Keep the sleep mark secondary.

### 12 · A · Aim the jump and show two landings in one soft beat

**J1.2–7, J2.3–8, J3.2–8, J8.3–7.** The flight math works. From the shelf takeoff mark `petGo` gives .32 prep and .74 air. `petStep` lands at 75.484 s, and `petMotion` peaks rear weight .095 later. `petContact` locks the shelf prints. The cat still looks straight out for much of a near-vertical jump. The tiny change in hips gets lost behind the head. On descent the target is below her but the gaze is mainly lateral.

**Direct it.** Keep those clocks. Look up or down at the real mark for .12, draw chin after .08 and load the haunches by .22. Uncoil at .32, leave the back toes trailing for .08, tuck at 35% of flight and reach .17 before impact. Hold the foreprints, let shoulder drop 2–3 rig units, then visibly lower the rump another 3–4 at +.095. Settle by +.22, tip finishes by +.42. Judge the two beats at C3 scale before enlarging the motion.

## Parallel implementation map

The functions named above are where today's behavior comes from. **Only the owner below edits a function**, including its call sites inside that function. Keep the current files and Home behavior stable. The proposed helpers are new, room-only and can be built against captured pose inputs.

| Package | Ranked changes | Exclusive edit surface |
|---|---|---|
| **A · Travel and physical transitions** | 1, 3 | `petHome` 1063, `petSeat` 1100, `petFoot` 1177, `petGo` 1182, `petRamp`, `petCycles`, `petProgress`, `petStep` 1310. Own route selection, depth, waypoints and any occlusion in `roomOrder` 2631 and `drawRoomView` 2659. |
| A | 5, 7, 12 | `petSit` 1159, `petArrive` 1164, `petTracks` 1277, `petTurnFollow` 1436, `petLead` 1667, `petShadow` 2189, `drawPetRim` 2287, `drawRoomPet` 2368, `drawThing` 945, `bedSquash` 972, `PET_BEDS` and travel constants. Own `hammock` in garden-things.js. Use room-only inputs if adjusting art.js walk leg, torso or hind-leg rendering. |
| A · integration | Shared calls for 2, 4, 6, 8–11 | **Sole editor** of `petMotion` 1708, `petContact` 2103, `drawPetBody` 2209, `petSamples` and `petBend`. Retain root, support, jump, walk, pivot, shadow and locked contacts. Wire the B helpers at the boundaries below. |
| **B · Activities and idle life** | 2, 4, 11 | `newPet` 1125, `petDelay`, `petSpots`, `petVisit` 1395, `petIdle` 1400, `roomUpdate` 1495, `petInterest` 1674, `windowVisitor` 777, `petExpression` 2176. Own idle decisions, visit duration, expression timing, sleep and wake intent. |
| B | 6, 9, 10 | `petStand`, `petRake`, `petPostAngle`, `petToy` 1623, `petMeal`, `petMuzzle` 2165, `drawPetPlay` 2332, `drawPetFront` 2354, `dragFeather`, `stepFeather` 2029, `drawFeather`. Own activity helpers, prop responses, fountain and butterfly art if required. Keep the post pull geometry. |
| B | 8 | `petBox` 1924, `petCat` 1946, `roomGesture`, `roomStroke` 2079, `visitButton` 2431, `petButtons` 2442. Own the room-only hit priority branch in screens.js `beanDown` 644. |

**Agree these interfaces before branching.** No shared function needs two authors.

1. **Decide versus move.** B's `roomUpdate` picks when to stay, visit or return and calls the existing `petGo(p, to)`. A finds the path and reports arrival via `p.since`. B can replace the default deadline once per new arrival and finishes sleep acting before requesting release. A handles support unloading, stretch clearance and flight. An explicit tap wins over idle, with airborne redirects queued.
2. **Pose versus support.** B writes new `petActivity(p, t, amt, out)`, `petActivityHand(p, m, out)` and `petActivityFace(p, m, pose)` beside `petInterest`. A replaces the corresponding inline activity blocks with one call each. First returns local body offsets, gaze, timing, tail and shadow hints before world transforms. Second resolves activity wrists after final placement, only when A has no locked print. Third adds lids, ears and pupil after base pose mapping, without overwriting contacts. A owns deletion of old inline formulas so no channel runs twice. Use the same activity sample for follow-through and prop drawing. For independent branches A can keep the existing formulas as its temporary fallback when a helper is absent. B can test the new helpers directly. A removes that fallback at integration.
3. **Independent checks.** A can replay recorded destinations with the current activity outputs. B can start on the supplied visits with a stationary root and stubbed arrival time. Integrate by replaying T1–6 and the labeled contacts at 30/60/120 Hz. Preserve Calm fades, quiet breathing, blinks and head turns, no flights or particles. Keep state transient, choose randomness at decisions, reuse scratch records and retain Home and board pixel checks.

## Capture and limits

- Working tree at **bf0c8b6**. Bean `k`, 375 × 812, DPR 1, zero safe insets, feather hint dismissed, Calm off, sound disabled. Used the loader prefix of `tools/check-catanim.js`, its fixed crypto UUID, seeded LCG, isolated fresh save, index script order without main.js, and `@napi-rs/canvas`. Rendered `drawRoomView` with the furniture, shadows, front layers, clips and effects. Home uses `homeStage`, `stageBackdrop`, `drawHomeCat`, cushion and hearts. Navigation and menus are outside these crops.
- Seed 12345 used books, fishbowl, fern, rope post, basket, round rug and pad, yarn and blue bowl. Kitchen had fridge, counter, stove, round table, fish mat and twin bowls. Garden had tree, bench, daisies, bird box, lily pond, striped hammock and ball. Seed 71 enabled the seasonal fir and substituted cactus post, round bed, mouse, fountain and butterfly. Santa/sweater in Bedroom and Garden, party/scarf in Kitchen. These are contrasting setups, so differences cannot be attributed to seed alone. The admiring action belongs to **fir**. Neither the bedroom cat tree nor the garden tree is a visit target.
- Six autonomous 180 s runs and two 90 s Home runs. Updated at 96 Hz and rasterized at 48 Hz, giving 8,640 frames per room run. Reviewed the sequence across each run in sampled frames and replayed selected passages at 12 samples per playback second, advancing 1/12 s for 1× or 1/48 s for 0.25×. I inspected sampled headless sequences. I did not watch every frame in real time or measure device frame pacing. Counts come from the full runs. Schedules use simulation time and the strips round to the nearest tick.
- **Entry** rows follow autonomous clocks. **Visit** rows start with `petArrive(pet, petSeat(sp))` to isolate the action. **Input** rows start 1 s after entry, using the drawn hit map and pointer handlers. Tap release is +.083 s. Stroke traverses the forehead for about 1 s. Feather drags start at (86,366) and hold at (180,375) or (200,526). Extra checks included rain, dressed sill travel, other post shapes, track and tunnel. The sheets show selected examples.
- `node tools/check-catanim.js` passed with raster support. Its 39,468 loaded walk contacts reported 0.00000 px maximum drift, four 62% duties, and the minimum exposed scratch mitten was 92.6%. Its selected 249 RGBA frames matched at 30/60/120 Hz. This supports keeping the contact mechanics. It cannot tell whether the table is in the way or whether a player can see what Bean wants.
