# Bean at home

**Give Bean one skin.** Keep the existing stride clock. Direct the stance width and the wrist arcs in the new profile. Change the drawing that connects them. In the [large comparison](.shots/compare.png), follow the underside of the chin into the shoulder at 0.93 s. The old arm has a dark border all the way around its root. The new border goes from the ear down the back, around the feet and up the outside of the working paw. One small pale fold tells you where she is bearing weight.

[Film, 13 shots](.shots/compare.mp4) · [22 key poses per cat and 60 px silhouettes](.shots/poses.png) · [12-frame walk cycle](.shots/walk-strip.png) · [Three original body studies](.shots/methods.png) · [All coats](.shots/coats.png) · [Bean strips](.shots/strips-k0.png) · [Frieda dressed](.shots/strips-f1.png)

**Joined 47 handoff.** [CatRig v1](js/cat-rig.js) loads after room.js. No screen calls it yet. The game keeps its live drawing, saves, levels, clocks, sounds and rewards. The Node driver exercises the registered file directly. See [all 22 accessories](.shots/outfits.png), [other gestures](.shots/drape.png), [both directions](.shots/turns.png) and [seven maker patterns](.shots/rig-maker.png). The film records the preceding drawing review. The stills show this revision.

## Interface

Use the script-scope constant `CatRig` after game scripts load. The stage owns one clock and one placement per cat. Sampling, picking and painting never advance that clock. Treat all input records and returned poses as immutable. Keep the last pose and the exact view used to draw it for pointer events.

~~~js
const q = CatRig.sample("walk", elapsedSeconds, {calm: S.calm})
const view = {x: floorX, y: floorY, scale: size / 100, flip: false,
  coat: S.hero, outfit: {hat: S.hat, neck: S.neck}}
const points = CatRig.draw(ctx, q, view)
const part = CatRig.hitTest(ctx, q, pointerX, pointerY, view)
~~~

| Call | Contract |
|---|---|
| `CatRig.clips` | Frozen duration map in seconds. Names are sit, walk, trot, turn, reach, rub, loaf, curl, groom, knead, stretch, jump and pounce. |
| `sample(clip, seconds=0, {calm=false}={})` | Deterministic local pose. Pass finite seconds, clamp to clip duration for a final hold. No implicit loop. Calm holds the settled curl or loaf and uses a quiet seat for the other clips. |
| `blend(a,b,u)` | Mix corresponding local landmarks before solving. Linear fraction from 0 to 1, exact endpoint poses. |
| `interrupt(from,clip,age,{duration=.2,calm=false}={})` | Snapshot the displayed pose once at the change. Use elapsed seconds since that change on every frame. Eases toward the new clip at its running age. Capture the current result for a second interruption. Zero duration or Calm selects the target immediately. Continuity is positional. Route incompatible supports through release or landing in the stage. |
| `reset(clip="sit", options={})` | Returns a fresh time-zero pose. Drop the stage's previous snapshot, timers and pins on reset. There is no hidden cat instance. |
| `draw(ctx,q,view={})` | Paints to the supplied Canvas 2D context at its current transform. Saves and restores drawing state. Finish pending paths first. Returns the same points as `anchors(q,view)`, which can run before draw. |
| `hitTest(ctx,q,x,y,view={})` | Returns nose, chin, ear, head, back, tummy, tail, LF, RF, LH, RH or null. Uses body geometry. Handle prop and UI interception separately. |

**Space.** Defaults are `{x:0,y:0,scale:1,flip:false,coat:"k",outfit:{},targets:{}}`. The floor origin is the final placement in logical stage coordinates, y down, before the context transform. One local unit spans `scale` stage units. Convert pointer and contact positions to this space once. For a stage with its own route, use its floor coordinates directly. To play the demonstration path instead, add `(flip ? -1 : 1) * scale * q.root` to x and `scale * q.height` to y. Keep the same flip throughout a turn. Let the head and hips change direction in the clip.

**Contacts.** Both `hat` (skull centre) and `neck` carry x, y, angle in radians and radius. Mouth and nose use `mouth` and `nose` points. Each of `paws.LF`, `RF`, `LH`, `RH` has x, y, planted, socket and joint. L/R are persistent rig labels, F/H mean front/hind. A flip reflects space and preserves labels. Planted reports authored support relative to the floor or a supplied target. A raking paw slides along the rail. To hold a contact, copy its centre into e.g. `view.targets = {LF:{x,y}}` for each supported frame, including blends. Remove it on release. The inverse transform and IK run after blending. Keep goals within reach of the authored pose. The socket follows a distant target and cannot keep an arbitrarily far paw attached. Move the cat closer first.

**Appearance.** Pass a built-in key, the record used by today's `catCoat` painter (`CATS[key]`), or an immutable plain `coatSpec` record. Once the maker is loaded, IDs and immutable drafts work too. Replace the record on edit. Unknown IDs fall back to Bean. The adapter uses Bean's proportions for made cats, preserves distinct eyes, markings and socks, and reverses asymmetric masks back on flip. Both `outfit.hat` and `outfit.neck` take inventory IDs or an empty string. Sweater is a neck item. Version 47 has 14 hats and eight neck items, including the sleep mask. There is no glasses slot.

**Stage example.** On a pet, store `from = lastPose` and `started = now` once. Each update computes `lastPose = CatRig.interrupt(from, "rub", now - started, {calm: S.calm})`. Retain placement across the handoff. Store the returned anchors for particles or scoring contacts. Fire events only from the stage update.

## A. What to borrow from a cat

The observations and measurements below come from the linked sources. The second column is direction for this particular drawing. Times in that column are authored choices, including existing MOTION.md constraints. A laboratory maximum jump, a defensive crouch and a kitten on a cushion are different situations.

| Observation and source | Direction at 60 frames/s |
|---|---|
| A seated cat supports the front on extended forelimbs and folds the hindquarters down. Standing brings the pelvis up over the feet. See the illustrated [domestic cat ethogram](https://www.mdpi.com/2813-9372/1/3/21). | Let the haunch spread on sitting. To stand, lean over the prints for 8 frames, lift pelvis and unfold the back for 14, then free the leading foot. Keep the round belly a beat behind. A comfortable sit can be quietly watchful. |
| [Overground gait](https://journals.physiology.org/doi/full/10.1152/jn.00240.2026) proceeds hind then same-side fore, then the other side. Mean same-side lag was 20.60% with a range of 11.98–33.41%. [Freely walking cats](https://pubmed.ncbi.nlm.nih.gov/8374802/) usually alternate three and two supports, including both diagonal and same-side pairs. | Keep LH, LF, RH, RF contacts at frames 0, 12, 24, 36 of 48. RH to LF spans 36 frames forward, LF to RH 12. An overlap of diagonal supports is ordinary. Simultaneous diagonal strikes would read as trotting. Show all four legs on separate depth planes. Allow brief overlap during passing. |
| [Cycle measurements](https://pmc.ncbi.nlm.nih.gov/articles/PMC3331602/) include .80–1.00 s cycles, mean .92, stance .59 and swing .33. [Paw trajectories](https://pmc.ncbi.nlm.nih.gov/articles/PMC4137248/) give about .60 hind and .64 fore duty. [Walking head motion](https://pubmed.ncbi.nlm.nih.gov/27339731/) is coordinated with strides. | .80 s cruise at 2.5 front steps/s, .496 s stance, .304 s swing. Ease speed for .24 s. Integrate distance once. Lift 7 front, 5.8 rear. Fold the swinging wrist. Oppose shoulder and hip over two body pulses per stride. Head moves about half as far, .075 s later. |
| [Pinna orienting](https://pubmed.ncbi.nlm.nih.gov/9592101/), [gaze shifts](https://pmc.ncbi.nlm.nih.gov/articles/PMC1279357/) and [postural adjustments](https://pubmed.ncbi.nlm.nih.gov/31844580/) support separate controllers. A 20° eye movement with head fixed takes about .11 s. A common head delay was .03 s. | For a sound, swivel the near ear on frame 0. Start eyes on 2–3 and skull on 4–5, then shoulders on 7 and pelvis on 11. Turn on supporting feet through front in about 48 frames. Let the tail finish 5–9 frames later. A quiet glance can stop at the eyes. |
| [Crouched walking](https://pubmed.ncbi.nlm.nih.gov/8899606/) changes limb configuration. The [Cats Protection guide](https://www.cats.org.uk/media/3ewentik/beh_25_542-behaviour-guide-2025_w83400_lr.pdf) illustrates posture, ears and tail in context. | Stalk with bent limbs, low shoulders, steady gaze and one small tail-tip cue. Rock onto the hinds, hold 12–30 frames, pounce, close paws on the toy and pause. Keep ears oriented and body loose for play. A tucked tail and pinned ears together suggest distress. Avoid those on a happy scratch. |
| [Jump propulsion](https://pubmed.ncbi.nlm.nih.gov/7241037/) has variable preparation followed by roughly .15 s launch, proximal extensors first. In [drop landings](https://pubmed.ncbi.nlm.nih.gov/6832259/) elbow flexion speed peaked around .028 s and displacement around .085 s. [Joint mechanics](https://pubmed.ncbi.nlm.nih.gov/31531125/) show multiple joints sharing impact. | Measure and load .17 s then drive .15 s. Fly .50–.75 s. Extend front paws before contact. Allow the chest to yield within 2 frames, bottom out by 5–6, bring hind feet down .08–.11 s after fore and recover over .22 s. Leave the shadow on the receiving plane. |
| [Loafing](https://www.petmd.com/cat/behavior/why-do-cats-loaf) hides paws under the body and can be awake. At home the [respiratory study](https://pubmed.ncbi.nlm.nih.gov/29680402/) found median rest and sleep rates of 27 and 20/min. | Fold one wrist, transfer, fold the other. Hold an alert loaf with visible neck before sleep. Lower the chin, soften ears, bring the tail around last. Use 60/27 = 2.22 s resting and 3 s asleep. Move lower ribs about 1 unit, head .6, never inflate the feet. |
| [Slow blinking](https://www.nature.com/articles/s41598-020-73426-0) includes partial narrowing and feline responses to human interaction. The human demonstration duration is not a universal feline eyelid time. | Offer a soft look, .36 s narrowing, .33 s held, .52 s reopening. Preserve the closed lid arc and remove the glint before it collapses to a pin. A social slow blink suits a gentle touch. Drowsiness adds head weight. |
| The [ethogram](https://www.mdpi.com/2813-9372/1/3/21) separates alternating paw pressure, grooming, stretching and scratching. [Scratching guidance](https://www.cats.org.uk/help-and-advice/cat-behaviour/scratching) describes stretching and marking on a stable surface. | Knead at 2.2 alternating presses/s, with local cushion dents and quiet satisfaction. Wash with two licks, turn the wrist, sweep one cheek, pause and blink. Stretch after rest with hips high, chest dropping between planted forefeet, then ripple back. On the rope, raise the rib cage, brace low and pull down for 12 frames, return for 7. Scratch communicates normal activity, not a furious attack. |
| [Body language](https://www.cats.org.uk/media/3ewentik/beh_25_542-behaviour-guide-2025_w83400_lr.pdf) relies on combinations. | Tail lifted loosely plus soft eyes suggests greeting. A trailing tip and orienting ear imply interest. Broad whipping plus ear withdrawal calls for a pause. Keep one ear listening in an otherwise quiet hold. A face rub solicits contact. A visible tummy alone is no invitation to grab it. |

### Animation craft and game references

- Block the silhouette, contact, passing pose and next contact before secondary detail. Track the rib cage and pelvis separately. Plot wrist, nose and tail-tip arcs over a fixed floor. Contrast a 7-frame preparation, a quick 4-frame accent and a 60–180-frame hold. Follow the main action with successively smaller delayed responses. See Animation Mentor on [quadruped walks](https://www.animationmentor.com/blog/tutorial-how-to-animate-a-quadruped-walk-cycle/) and [overlapping action](https://www.animationmentor.com/blog/follow-through-and-overlapping-action-the-12-basic-principles-of-animation/).
- The [Neko Atsume developer interview](https://www.inven.co.kr/webzine/news/?news=152427&site=to) suggests using recognizable habits in very simple drawings. A head left resting against a cushion can be the whole payoff. [Rain World’s procedural design](https://unity.com/blog/exploring-procedural-design-rain-world) suggests separating intention, environment and movement. Its creature is fictional. The [Little Kitty, Big City animator interview](https://www.gamedeveloper.com/art/deep-dive-how-little-kitty-big-city-rejects-realism-to-achieve-authenticity) is a 3D acting reference for observation, ear accents and rhythm only. No assets, clips or engine code taken.
- Compare [weighted meshes](https://en.esotericsoftware.com/spine-demos/), [two-bone IK](https://en.esotericsoftware.com/spine-ik-constraints), [animation tracks](https://en.esotericsoftware.com/spine-applying-animations/) and [physics constraints](https://us.esotericsoftware.com/spine-physics-constraints). Adopt local bind coordinates, world targets, masked channels and damped offsets in plain JS. Preserve projected area on squash with horizontal scale 1/s for vertical scale s. For a circular 3D cross-section the volume analogue is 1/√s on each transverse axis. A turn changes projected area naturally.

## B. The shipped cat

### Where the blocky impression comes from

1. **The biggest defect is the ink at the shoulder.** In js/art.js:1504–1550, catArmPath closes around the root and catArm outlines that closed path. A sleeve adds another stroke. On the rope at .78 s this draws a complete dark-ended bar across the chest. A light highlight makes it read like a rigid handle. The current check allows a raised root-to-wrist chord near 46 units and observed 45.8. Ordinary checked forelegs top out at 22. A precise target can still produce an implausibly long arm.
2. **The gait math is worth keeping.** js/room.js:1481–1551 already integrates stride distance and pins prints. The current headless check measured 36,400 contacts, 62% duty on each foot and 0.00000 px maximum drift. The maximum reported angle including swing was 28.37°. js/art.js:1363 already masks far feet and adds roll. Its high attachment is inferred back from the foot, with clamped dx and dy. The torso at 1432 remains a separately drawn mass. The viewer sees little shoulder travel through the back even as the socks alternate. Adding more visible leg segments would amplify the spider impression.
3. **The joints exist in several incompatible drawings.** Compare catWalkLeg, catForeleg at 1471, catArm at 1523 and catLeg at 1575. A curved control point gives bend without a persistent upper/lower length or a shared scapula. catBodyPath at 918 is four cubics. The shoulder, bib, head and knit each have their own edge. catCoat at 2197 orders them sensibly, but edges meet differently in each pose.
4. **The acting already has overlap.** catNeck at 2018, beanOffsets at js/screens.js:498, beanFollow at 881 and petActivity at js/room.js:2127 separate gaze, tilt, tail, ear and prop cues. In a head rub, several channels still peak and hold together for over a second. In rolls the hip, ribs and chin are timed separately but the large shared rotation dominates. A moving neck attachment and local compression will sell the timings already present.
5. **Several effects belong to the stage.** Home support and touch live at js/screens.js:686–841 and 998. Wardrobe slot blending at 1600–1664, result hops at 2915 and Swipe at js/fun.js:211 have different constraints. Bedroom, kitchen and garden use the same room pet with different destinations, masks and objects. Keep those contracts. Never drive every cat with the large Home renderer.

### Film-strip ledger, weakest first

Each ID indexes a real-time strip. Page = ceil(ID / 12). Open `.shots/audit-<page>-<coat>.png` with coat 0 Bean, 1 Frieda, 2 Tigger, 3 Meowsy. Each row has nine samples left to right bare, then the same nine with Santa and sweater requested. Times are start + column × (end − start)/8 seconds, column 0–8. The printed bounds and the script’s list command give exact clocks. [Post examples](.shots/audit-5-0.png), [kitchen](.shots/audit-9-1.png), [garden](.shots/audit-10-2.png), [helpers](.shots/audit-11-3.png), [touch and second bout](.shots/audit-12-0.png).

152 probes × 9 times × 4 starting coats × 2 wardrobe states = 10,944 samples. I reviewed contact sheets for all rows, plus large crops, without inspecting every variant frame at full resolution. These are isolated pose and stage draws with forced cues, seeded decisions and 60 Hz substeps. Travel crops track the cat. Setup deliberately switches coat, previews change clothing, and some icons ignore wardrobe. Card, picker, board wake and gift probes recreate the drawing inputs. They do not simulate purchases, taps, unlocks, names or save writes. Short windows isolate beats within longer visits. Repeated data skins and shared motion are grouped. H is Home, M is setup or My cat, R covers all room routes, B is board or helper.

All component ratings are visual judgments out of 10. W weight, J joints and anatomical continuity, A arcs, T timing, H charm, X creepiness where high is bad. Score = (W + J + A + T + H + 10 − X) / 6. For face-only work, judge stability of the supporting pose and the moving feature. Ties share a rank. Each ID in one row gets the listed scores.

| Score | IDs and action | W | J | A | T | H | X | What the frames show |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 3.8 | 143 R repeat post bout | 4 | 3 | 4 | 5 | 5 | 8 | The reset at 2.60 s drops the chest then immediately repeats the high bar, making the second rise look mechanical. |
| 4.0 | 58,59,60 R rope, fish, cactus | 4 | 3 | 4 | 6 | 5 | 8 | At .78 s the dark arm cap sits on the bib like a hinge. The same pair of long parallel bars crosses all three posts. |
| 4.0 | 61 R rope pull detail | 4 | 3 | 3 | 7 | 5 | 8 | The working mitten tracks the shaft from .78 to .98. Near full pull the other bar cuts across it and the elbow scarcely reads. |
| 4.3 | 121 B Paw Swipe | 4 | 2 | 4 | 7 | 5 | 6 | The mitten has a nice curved swat. Its single quadratic starts offscreen, so reach grows with the chosen column and has no visible weight transfer. The strip uses a near block. |
| 5.2 | 14,116 H and R stretch | 5 | 4 | 5 | 6 | 6 | 5 | Halfway down the forehead leads both prints. The back tips with the face and the raised haunch almost disappears. |
| 5.5 | 19,137 H spontaneous and tapped mat rake | 5 | 5 | 5 | 6 | 6 | 4 | Seven quick changes of white glove under a square chest. The finish shake is clear, but the wide paws and steady gaze compete. |
| 5.7 | 62 R release and satisfied blink | 5 | 5 | 5 | 7 | 7 | 5 | Two wrists recede together across the white chest before the pleasing smile. The shoulder outline survives almost to sit. |
| 5.7 | 43,46 R reverse and mid-route redirect | 5 | 5 | 5 | 6 | 7 | 4 | At front crossing the rear width contracts, the tail swings broadside and the face returns to camera before the hip reads as pivoting. |
| 5.7 | 53 R unreachable feather | 5 | 5 | 5 | 7 | 6 | 4 | Mittens lift at empty air under a high target. The intentional miss needs a tracking hold and an elbow fold. |
| 5.8 | 63 R three bare-floor pulls | 6 | 5 | 5 | 6 | 7 | 4 | The bow reads. Against bare floor the two tiny forward rakes have little visible resistance and merge under the chin. |
| 5.8 | 44 R walk in depth | 5 | 5 | 5 | 6 | 7 | 3 | Scaling and short front alternation carry depth. The fixed frontal chest hides the hind push and can read as walking in place. |
| 6.0 | 64,96 R round and kitchen fish rugs | 6 | 5 | 5 | 7 | 7 | 4 | Repeated pulls stay on the cloth. Shut eyes and a rocking head hide which wrist takes the load. |
| 6.0 | 144 R rake into roll | 6 | 5 | 6 | 6 | 7 | 4 | The halfway upright reset separates the two intentions. The subsequent roll uses a large trunk pivot. |
| 6.2 | 41 R rise | 6 | 5 | 5 | 7 | 7 | 3 | Hocks come out of the hem cleanly but the rounded trunk extends as one shape before the first visible supporting shoulder. |
| 6.2 | 47 R move aside to decorate | 6 | 5 | 6 | 6 | 7 | 3 | Shrinking into the aside seat dominates the stride. The head and bib stay in presentation view. |
| 6.3 | 42 R cruise | 6 | 5 | 6 | 7 | 7 | 3 | Clean alternating prints. At passing the same high head sits on a largely unchanged oval while the low outlined feet change angle. |
| 6.3 | 45 R brake and sit | 6 | 5 | 6 | 7 | 7 | 3 | Last prints gather convincingly. The lower outline rounds up at once before a distinct pelvis drop is visible. |
| 6.3 | 56,57 R kitchen table and garden bank routes | 6 | 5 | 6 | 7 | 7 | 3 | Path and scale changes work around obstacles. Under the fixed head the trunk barely banks through the table bend or loads the foot by the pond. |
| 6.3 | 70,71,72 R basket, cave and round bed | 6 | 5 | 6 | 7 | 7 | 3 | The sniff turns into a face orbit with little stepping. Basket rim, cave mouth and low rim conceal different amounts of the same fold. |
| 6.3 | 28 H fall asleep | 6 | 5 | 6 | 7 | 7 | 3 | Paws remain visible like a second row of teeth above a dark tail ring. The head sinks while the haunch stays tall. |
| 6.5 | 65,97 R paw and lemon rug rolls | 6 | 6 | 6 | 7 | 7 | 3 | The delayed chin saves the roll. Once over, the paws and sweater still rotate as a single group. |
| 6.5 | 51 R hop down | 7 | 5 | 6 | 7 | 7 | 3 | Descending arc has speed. A narrow forefoot lead is hard to see before the body rebounds. |
| 6.5 | 83,84,85,86,87 R shelf books, jar, vine, trophy, music | 6 | 6 | 6 | 7 | 7 | 3 | Precise nudge at each edge. Paw emerges sideways from the chest, then the tail drops abruptly over the shelf lip. |
| 6.5 | 89,90,91 R sill fishbowl, cactus, flower | 6 | 6 | 6 | 7 | 7 | 3 | Look and paw arrive in order. Short lateral prods have the same shoulder silhouette irrespective of the object. |
| 6.5 | 111 R tunnel inspection | 6 | 6 | 6 | 7 | 7 | 3 | A quick forward mitten checks the entrance. Little neck extension follows the first look. |
| 6.5 | 23,139 H and M belly touch | 6 | 6 | 6 | 7 | 8 | 4 | Two opposing leans and a lifted paw crowd the same beat. The planted side barely flattens. |
| 6.5 | 26,142 H and M rapid-tap startle | 6 | 6 | 6 | 7 | 7 | 3 | The .29 s hop is quick and readable. The entire outline rises without an unfolding back. |
| 6.5 | 30 H gift squish | 6 | 5 | 6 | 7 | 7 | 2 | A short pad accent reads, with the torso and head squeezed on the same axis. |
| 6.5 | 124 B Peek | 5 | 6 | 6 | 7 | 7 | 2 | Blanket switches to the curled drawing for the reveal. There is little body motion to carry the switch. |
| 6.5 | 125,134 B uncover and board entry | 6 | 5 | 6 | 7 | 7 | 2 | A quick overshoot reads immediately. The whole sleeper grows around one centre and settles together. |
| 6.7 | 75 R mouse chase, trap and return | 7 | 6 | 6 | 7 | 7 | 3 | The toy travels first. The chase carries a rigid chest sideways, then the same tight paw pair catches and hops back. |
| 6.7 | 88 R empty shelf perch | 7 | 6 | 6 | 7 | 7 | 3 | Good low perch. The hanging tail straightens into a near vertical strap as the chin comes down. |
| 6.7 | 120,13 R and H wash | 7 | 6 | 6 | 7 | 8 | 4 | Two licks and a pause make sense. During the 1.13–2.09 s wipe the outlined paw moves across the cheek with little wrist rotation. |
| 6.7 | 10 H weight shift | 6 | 6 | 6 | 7 | 7 | 2 | Feet remain planted while both sides of the chest drift sideways in parallel. |
| 6.7 | 29 H wake | 6 | 6 | 6 | 7 | 8 | 3 | Eyes and tail release clearly. Both forefeet unfold as a pair without a preceding shift. |
| 6.7 | 35 M picker wake pair | 6 | 6 | 6 | 7 | 7 | 2 | The two icons exchange wake at equal speed. Uncurl and sit happen almost simultaneously. |
| 6.7 | 122,123 B neighbouring thump and directional wave | 6 | 6 | 6 | 7 | 7 | 2 | The two-lobe rock reads at tile size. Only displacement direction changes and the cat pivots like a token. |
| 6.7 | 130 B time-up wake and Snooze return | 6 | 6 | 6 | 7 | 7 | 2 | The .28 s rise and .26 s reversal are clear but compress the entire fold and unfold into one short beat. |
| 6.8 | 48,49 R sill and shelf ascent | 7 | 5 | 7 | 7 | 8 | 3 | Body arcs to the correct ledge. Feet bunch beneath the face on ascent and read as one set on touchdown. |
| 6.8 | 73 R box sleep, stir and wake | 7 | 5 | 7 | 7 | 8 | 3 | The rim holds the body still. Tail unwrap and head rise are clear but no visible wrist bears the new weight. |
| 6.8 | 11 H paw lift and replace | 7 | 6 | 6 | 7 | 8 | 3 | There is a useful preparatory shift. The lifted sock reads as an oval against the belly until the wider print lands. |
| 6.8 | 31 M setup and switch | 6 | 7 | 6 | 7 | 7 | 2 | The chosen coat changes immediately on a stable base. This is a selection cue with almost no bodily transition. |
| 6.8 | 135 B card wake | 6 | 6 | 6 | 7 | 8 | 2 | Brief eye opening and tail release make an effective icon. The front and rear rise together. |
| 7.0 | 66 R sunbeam roll | 7 | 6 | 7 | 7 | 8 | 3 | Longer cheek rest and eyelid closure sell warmth. A single rotated belly still carries both wrists back upright. |
| 7.0 | 50,52 R round bed and hammock ascent | 7 | 5 | 7 | 8 | 8 | 3 | The cushion or sling gives way attractively. The chin hides the first catch and the whole torso shortens together. |
| 7.0 | 67,68 R round and bean cushion knead to nap | 7 | 6 | 7 | 7 | 8 | 3 | Alternating presses have good spacing. The whole chest scales on each press and the paws remain in a row until folded. |
| 7.0 | 76,110 R yarn and garden ball pounce | 7 | 6 | 7 | 7 | 8 | 3 | The low aim and bound read at 1.82–2.36 s. Front and rear overlap at the catch, obscuring the braking sequence. |
| 7.0 | 79,80,81 R basic, double and gold meal | 7 | 6 | 7 | 7 | 8 | 3 | Nose reaches the bowl. Low chin covers both supports at the bite and the torso hinges forward regardless of rim height. |
| 7.0 | 98,99,100,101 R kitchen fish, twin, stand, blossom bowls | 7 | 6 | 7 | 7 | 8 | 3 | The lip accurately changes level. Deep dips hide the bent elbow and both paws look stuck to the rim. |
| 7.0 | 106 R crane over counter | 7 | 6 | 7 | 7 | 8 | 3 | Upward nose and small recoil land well. Vertical stretch affects the entire bib instead of a rising shoulder. |
| 7.0 | 136 B holiday outfit reward | 6 | 6 | 7 | 7 | 8 | 2 | The clothing arrives on the reward beat, but the body scales like the gift and the hat appears in one frame. |
| 7.2 | 54 R feather crouch, wiggle and catch | 7 | 6 | 7 | 8 | 8 | 3 | The rump cue and two-hand close read. Both wrist outlines meet beneath the nose on the trap. |
| 7.2 | 74 R yarn bat and leave | 7 | 6 | 7 | 8 | 8 | 3 | Good look before impact and a readable pause after the roll. The near paw extends from an outlined socket. |
| 7.2 | 77 R track ball | 7 | 6 | 7 | 7 | 8 | 2 | The paw follows the ring well. The elbow stays nearly straight as the ball starts around it. |
| 7.2 | 78,112 R plume and butterfly | 7 | 6 | 7 | 8 | 8 | 3 | Nice spring return to a second catch. The arm remains outlined like a paddle when the tip comes back. |
| 7.2 | 117 R pet, hop, purr and perk | 7 | 6 | 7 | 8 | 8 | 3 | A pleasant directional lean. The room hop and the head reaction stack over the same support. |
| 7.2 | 1 H opening drop, settle and wake | 7 | 6 | 7 | 8 | 8 | 3 | The drop lands around 1.04 s. The pad answers it but the paws arrive together and the body compresses uniformly. |
| 7.2 | 15 H knead | 7 | 6 | 7 | 8 | 8 | 3 | The nod follows alternating presses. Small hands seem to pedal because there is little local pad indentation. |
| 7.2 | 18,20 H first and second invitation | 7 | 6 | 7 | 8 | 8 | 3 | Eyes look up before the paw. The higher second lift shows more wrist outline without extra counterweight. |
| 7.2 | 150 H surprised mood | 7 | 6 | 7 | 7 | 8 | 2 | Wide pupils and high ears form a quick change in .30 s. Without the tap hop the chest gives no recoil. |
| 7.3 | 93,94 R stars and rain | 7 | 7 | 7 | 7 | 8 | 2 | The absence of chatter suits a quiet watch. Small upturns are hard to distinguish once the visitor is out of frame. |
| 7.3 | 102 R fountain laps | 7 | 7 | 7 | 7 | 8 | 2 | Fast tongue accents read against water. Head travels as a whole through the first drinking bout. |
| 7.3 | 104,105 R kitchen day and rain watch | 7 | 7 | 7 | 7 | 8 | 2 | Head follows the eyes up. Rain quiets the ear, but the held chest silhouette matches daylight. |
| 7.3 | 107 R kitchen jars | 7 | 7 | 7 | 7 | 8 | 2 | Good high fixation with a pause. The paws stay paired under an almost still neck. |
| 7.3 | 118 R look toward next visit | 7 | 7 | 7 | 7 | 8 | 2 | Eyes anticipate departure in the last .45 s. Rib cage gives little clue about the next supporting foot. |
| 7.3 | 21,34 H and M head rub | 7 | 6 | 7 | 8 | 9 | 3 | Lovely initial tilt. From .18 to 1.35 s smile, ears and lean hold almost exactly the same value. |
| 7.3 | 24,140 H and M paw touch | 7 | 6 | 7 | 8 | 8 | 2 | Shift away starts before the lift. Glove remains isolated at the top of the pose. |
| 7.3 | 33 M change hat or sweater and wiggle | 7 | 6 | 7 | 8 | 8 | 2 | The slot clears before refilling over .24 s. Feet stay fixed, then the portrait rocks rigidly over them. |
| 7.3 | 132 B bed settle | 7 | 6 | 7 | 8 | 8 | 2 | A small after-bounce ends quickly. Bed and curled body compress nearly together. |
| 7.3 | 145,146,148,151 H happy, curious, excited, playful | 7 | 7 | 7 | 7 | 8 | 2 | Happy holds the base. Curious lifts the chin, excited raises pupils and playful tilts. All four keep much the same supported shape. |
| 7.5 | 82 R swallow, upward glance, last bite and lip lick | 7 | 7 | 7 | 8 | 8 | 2 | The lifted eyes interrupt the repeated dip. Lick gives a clear end, but jaw and shoulders rise together. |
| 7.5 | 92 R day visitor and chatter | 7 | 7 | 7 | 8 | 8 | 2 | Pupils follow the passing visitor and the mouth bursts twice. A nearly fixed neck limits the sense of following through. |
| 7.5 | 103 R duck bath laps | 7 | 7 | 7 | 8 | 8 | 2 | The duck bobs just after the tongue. Head obscures the supporting leg at the low point. |
| 7.5 | 109 R striped hammock nap | 7 | 7 | 7 | 8 | 8 | 2 | The sagging sling supports a convincing low hold. The wrist tuck is masked by the edge. |
| 7.5 | 114 R bird watch and chatter | 7 | 7 | 7 | 8 | 8 | 2 | The rapid jaw cue is distinct from the held head. Planted torso offers little directional support. |
| 7.5 | 115 R koi pond peek | 7 | 7 | 7 | 8 | 8 | 2 | Two prints stay under the long look down, followed by a small recoil. Torso scales as a single wedge at the bank. |
| 7.5 | 2 H sit, breathe and tail sway | 7 | 7 | 7 | 8 | 8 | 2 | Quiet and recognizable. The bib swells with the head and the tail returns at a predictable interval. |
| 7.5 | 16 H droop | 7 | 7 | 7 | 8 | 8 | 2 | Lids, nod and tuck support one idea. They peak together instead of letting the chin settle last. |
| 7.5 | 32 M preview and naming hold | 7 | 7 | 7 | 8 | 8 | 2 | Quiet sway keeps clothing readable. Breath changes the whole portrait width together. |
| 7.5 | 36,37,38 Last earned star, one through three | 7 | 6 | 7 | 8 | 9 | 2 | One .28 s hop lands cleanly after the final star. Height changes and the second leans the other way, but both feet rise in unison. |
| 7.5 | 39 Win side cat | 7 | 7 | 7 | 8 | 8 | 2 | The .035 s index delay gives a gentle stagger. The whole curled shape opens at once. |
| 7.5 | 127 B sleeping breath and Z | 7 | 7 | 7 | 8 | 8 | 2 | Tiny rhythmic lift leaves the curled silhouette stable. The glyph competes with the tail tip. |
| 7.5 | 133 B bed cheer | 7 | 6 | 7 | 8 | 9 | 2 | The open smile and ears announce completion. The whole sleeper springs into sit on one beat. |
| 7.7 | 55 R proud release | 7 | 7 | 7 | 8 | 9 | 2 | The chest lifts with the smile then settles. No new direction in the ears during the hold. |
| 7.7 | 69 R sun cushion press and sigh | 7 | 7 | 7 | 8 | 9 | 2 | Light answers the working paw. The long sigh separates sleep from kneading. The sweater expands with the entire chest. |
| 7.7 | 95 R admire fir | 7 | 7 | 7 | 8 | 9 | 2 | High gaze and a long closed-eye pause make a warm finish. The torso remains quite upright under the lift. |
| 7.7 | 108 R nest swing | 7 | 8 | 7 | 8 | 8 | 2 | Counter-tilt against basket swing sells mass. The paws vanish early behind the rim. |
| 7.7 | 113 R bubbles | 7 | 7 | 7 | 8 | 9 | 2 | A precise flinch and later tilted search separate surprise and curiosity. The near arm still reads as a cuffed piece. |
| 7.7 | 119 R listen | 7 | 7 | 8 | 8 | 8 | 2 | Good asymmetric head angle and a clean hold. The shoulders stay level through the turn. |
| 7.7 | 12 H tail flick | 7 | 7 | 8 | 8 | 8 | 2 | Visible wave ends at the tip. A simultaneous ear pulse draws attention away from its start. |
| 7.7 | 17 H yawn | 7 | 7 | 7 | 8 | 9 | 2 | An appealing mouth shape and hold. The head, ears and eyes use the same weight throughout. |
| 7.7 | 27 H held finger and tracking | 7 | 7 | 8 | 8 | 8 | 2 | The eye target leads and the head eases in. The chest reaches a fixed tilt even when the point stays off-centre. |
| 7.7 | 40 Time-up card | 7 | 7 | 7 | 8 | 9 | 2 | Slower wake and small puzzled head tilt avoid a harsh failure beat. Both feet still appear together. |
| 7.7 | 131 B tuck flight | 7 | 7 | 7 | 8 | 9 | 2 | A well-aimed arc with a tiny peek that closes before contact. Limbs stay bundled throughout. |
| 7.7 | 147,149 H sleepy and relaxed | 7 | 7 | 8 | 8 | 8 | 2 | Lower lids and a tail settling toward the pad separate both from alert, with only a small difference in shoulder height. |
| 7.7 | 152 H affectionate | 7 | 7 | 7 | 8 | 9 | 2 | Soft eyes and a small lean read warmly. The same-side cheek stays rigid against the unchanging bib. |
| 7.8 | 4 H double blink | 8 | 7 | 8 | 8 | 8 | 2 | Distinct second closure through .84 s. The two evenly placed reopenings feel counted. |
| 7.8 | 8 H tilt | 7 | 7 | 8 | 8 | 9 | 2 | A pleasing oblique hold. The jaw sweeps over a fixed collar. |
| 7.8 | 22,138 H and M nose touch | 7 | 7 | 8 | 8 | 9 | 2 | Blink, recoil and a tiny nose oscillation are readable in .62 s. The head could yield sooner. |
| 8.0 | 9 H curiosity | 7 | 8 | 8 | 8 | 9 | 2 | Chin lifts, torso joins late and the gaze holds. The whole bib tilts to follow. |
| 8.2 | 5 H slow blink | 8 | 8 | 8 | 8 | 9 | 2 | The hold makes the response legible. On the way down a thin bright eye persists before the curved lid takes over. |
| 8.2 | 7 H look | 7 | 8 | 8 | 8 | 9 | 1 | Gaze gets ahead of the skull and pauses. Only the shoulders fail to continue the direction. |
| 8.2 | 25,141 H and M tail touch | 7 | 8 | 8 | 8 | 9 | 1 | One ear and the eyes locate the touch first. The delayed skull makes this one of the clearest responses. |
| 8.2 | 126 B hear matching bed | 7 | 8 | 8 | 8 | 9 | 1 | Ear one, small hop, ear two. The alternating silhouette is readable even at tile size. |
| 8.2 | 128,129 B sleep ear and tail tip | 7 | 8 | 8 | 8 | 9 | 1 | Isolated movement keeps the sleeper calm. Its phase can be missed behind a hat or rim. |
| 8.3 | 3 H single blink | 8 | 8 | 8 | 8 | 9 | 1 | A clear lid closure in .42 s. The iris briefly flattens to a tiny oval. |
| 8.5 | 6 H independent ear twitch | 8 | 8 | 9 | 8 | 9 | 1 | A small asymmetric tip deflection and recoil work above a stable face. A hat reduces the visible range. |

**Coverage by entry point.** Home opens with 1, runs 2–20 and 145–152, touches 21–27 and 137, naps and returns at 28–29, and reacts to a gift at 30. In the current code a fresh non-Calm Home visit actively selects scratch after four seconds when eligible. This makes even a good animation feel compulsory. My cat and first-play setup use 31–35, 138–142 and the same finger tracking and purr as 27 and 21. The name input adds no pose. Preview, shop try-on and purchase reuse the fitted root and slot fade, with stage scale on purchase. The little accessory tiles are still. Result cats use 36–40.

Rooms share free quiet actions from 2–18 and 20, plus the touch reactions through beanDown, beanReact and petCat. A grab can interrupt travel or a visit. The seven-tap photo is a separate reward. Bedroom adds 41–55, 58–95, 116–120, 143–144. Kitchen uses the same movement, 56 and 96–107. Garden uses 52, 57 and 108–115. Decor variants that only change the painted object share their spot’s motion. Floor, rug, sling, meal, view and loose-toy branches come from petPlan and petActivity. See js/room.js:1656, 1813, 2127, 2303–2469, 2827 and 3083. Rearranging, pausing and Calm can hold or release the same pose.

The board’s distinct acting is 121–136. Swipe has a drawn arm, impact and neighbouring rock. Peek uncovers for five seconds, Snooze settles the wake pose, and matching drag raises ears. Helping Paw uses a real bed move and normal tuck, settle and cheer. Hint draws a guide. Bell opens locks and gates with a ring and can trigger normal board resolution. Neither has a unique cat action. The jar, combo, static help symbols, room thumbnails and photo are props or stills. Reward, holiday and other card wakes share 135–136. See js/fun.js:203–250 and 266, js/screens.js:2675, 2915–2948 and 3023, js/art.js:2786. Preserve frame ownership of sound and game events.

## C. The production design

### Decide the skin before the performance

In the original experiment [the three alternatives](.shots/methods.png) share the exact same clocks, head paths, limb targets, prop coordinates and tail. The independent variable is the torso and how its colour follows it. No art from another game is used. The first study is of the body in isolation, so the rope is omitted. Compare against the [staged reach](.shots/strips-k1.png) for actual grip.

| Approach | Walk, reach and curl evidence | Verdict |
|---|---|---|
| A, variable-radius skeleton envelope | Nine overlapping cross sections along the bowed hip–chest centreline. At 1.12 s Frieda’s back makes a good easy arc. Bean at .78 has a small ledge beneath the face. At 1.48 Tigger’s low belly bulges under the ribs and the tail transition narrows. | Useful for contact flesh, neck and limbs. A change of radius affects both top and bottom, making it difficult to direct the flank independently. Its inner material mask still uses the matched landmarks. |
| B, shipped torso as texture | Draw catBody with a negligible stroke to a 256 px tile. Weight 11 × 9 vertices between chest and hip with smoothstep and project 160 clipped affine triangles over a continuous undercolour. At .86 Frieda keeps the extra dark patch. At .78 the gradient up Bean’s bib is stretched. At 1.70 Tigger’s crouch keeps a high rounded centre. | Preserves the original paint best. A single seated texture bakes in lighting and gives too little control of the outside edge. Overlapping triangles hide cracks at this size but are costly. A torso test only, with common procedural limbs and face. |
| C, matching contour drawings | Ten matching knots for seat, stride, reach and curl with a closed cubic through them. Move knots by hip and chest displacement, sample a smooth arc, then unite with the limb and neck envelope from A. At 1.12 Frieda keeps a flatter lower flank, at .93 Bean can pull with a short arm and at 1.83 the chin can settle inside a long low curl. | **Use C plus A.** The top of the shoulder, belly clearance and underside can each be directed. A pure silhouette must read at 60 px before any marking is added. |

**The approved combination is C plus A.** Keep the experiment above in [.shots/first-study.js](.shots/first-study.js) as a record of why. Its low walk, wide curl and raster outline are retired. The corrected drawings are in [poses](.shots/poses.png). Read the black row first. Pose sheets isolate the character. Use the film for the load against the rope, ball or cushion.

The implementation now lives in [js/cat-rig.js](js/cat-rig.js). See [Interface](#interface) for the shared contract. The CLI in tools/cat-prototype.js loads the same code as the app. The [legacy comparison](.shots/legacy.log) matched 2,970 before/after drawCat images across the whole built-in wardrobe at wake 0 and 1.

| Drawing decision | Evidence and rule going forward |
|---|---|
| Clean silhouette | Match six cubic spans at the rump, dorsal crest, withers, breast, brisket and belly. Translate each knot with both adjacent handles. Soft tapered foreleg, continuous thigh–hock–foot curve, normal-offset tail ribbon and exact catHead path complete the envelope. Paint the round dilations behind **all** opaque interiors. Their union leaves one visible outside border. This uses several vector paths and a neck exclusion clip, with no sampled grid or marching squares. Match the 2.7-unit head ink at large scale. Keep the flank and elbow creases light. |
| Seat and walk | Show two short front legs with a narrow centre fold and two haunch curves at rest. In profile draw all four legs. The 5-unit higher far plane, tinted socks and independent wrists give depth. A natural crossing can briefly hide a toe. The guard that rewarded the two-mitten side view is obsolete. See [one stride](.shots/walk-strip.png) at 0, 12, 24 and 36. Track the central opening even with all dye removed. |
| Rump and tail | Start inside the upper rump. Core width 7.16 plus 3.37 ink gives 10.53 units against about 20 before. Taper to a round cap. In happy gait the S rises and the last tip control follows .132 s late. Open the sit and walk hooks into a broad curve. Project the turning tail behind the rump while it crosses. Ease the back down behind the withers and round off the hip. Shade the low brace by only 11% over the chest fur. |
| Resting shapes | A loaf has high chest, hidden wrists and partly lowered lids. Sleep is a separate arch, about 87 units across vs 69 seated excluding the loose tail and whiskers. Hide the tail in loaf. In sleep keep both ears legible against the arch, round the lower haunch and rest the tapered tip beside the paws. Breathe through the back over 3 s. Check that the front tuck and the back still read in black. |
| Dye and clothing | Reuse the shipped head shape and shading, including cheek width, ear geometry, muzzle and facial markings. Reuse catPaint body, bib, iris and paw gradients. Bind cached torso patches to the moving flank bounds and shear them in a reach. Slide bib position with facing. Keep both flanks striped, the calico’s four patches and tail band, coloured points, Butter’s patch, Magic’s stars, Eda’s sprout, socks, rings and tips. Cuffs follow wrists, the Santa mount follows skull roll. [All 11 coats](.shots/coats.png) show four bare keys and two dressed keys. This is a low-order surface fit. It can stretch a patch unevenly under twisting. Use a finer bind for large torsion if the ink moves relative to a landmark. Fit the knit to the moving flank, roll the cuff back for the face wipe and cut the scarf around the passing paws. |

### Future stage layers and evaluation order

Keep seconds and continuous unwrapped angles in simulation. Use local cat units, y down, 100 units per scale reference and y = 0 at the floor. Translate once at the stage. Here is the proposed authoring format. At runtime, load named keys into reused numeric buffers.

~~~js
const ropePull = {
  base: "standL", seconds: .32, mask: ["ribs", "nearFore", "lids"],
  keys: [ // t, chest x/y, pitch, working paw in post coordinates
    [0,   -17, -51, .11, 4.35, -71.32],
    [.20, -17, -49, .17, 4.35, -45.88],
    [.32, -17, -51, .11, 4.35, -71.32]
  ],
  pins: [["LH","floor",0,.32], ["RH","floor",0,.32],
         ["farFore","postLow",0,.32], ["nearFore","postRail",0,.32]],
  events: [[.20,"ropeRelease"]]
}
~~~

One scene owns a clock, seed, pending intent, final transforms, current pose, captured pose with derivatives, four world pins and spring state. A sampled pose contains root x/y/scale/heading, hip and rib positions and angles, spine sag, scapula slides, neck socket, skull x/y/roll/yaw, two ear pairs, gaze x/y, pupil, lids, mouth and cheek compression, four paw targets with pole direction, layer depth and contact, tail controls and garment anchors. Store the final inverse transforms for picking. A pose samples an instant. Advance decisions or emit events only in update.

| Order | Owner and rules |
|---|---|
| 1. Support and base | Stage provides floor or cushion, route tangent, post axis, rim masks, destination and world-to-cat matrix. Choose seat, alert loaf, crouch, side, upright reach, roll or curl. Sample matched landmarks. Root travel belongs to one clock. |
| 2. Breath | Add asymmetric rib expansion and a delayed belly fall. Hold hips, paw pins and nose contact. Reduce amplitudes to 15% in effort and blend back over .4 s. Vary phase continuously between breathing rates. |
| 3. Attention | Convert target to skull space. Allow tiny eye-only checks. Send sound first to one ear. Clamp pupil movement inside the iris. Limit skull yaw and neck stretch, then send distant targets to the chest. |
| 4. Mood | Mix existing BEAN_MOODS over .58 s or .30 s for surprise. Bias eyelid resting openness, ear spread, head carriage and tail curve. Bound total rotation so touch and mood cannot double the tilt. |
| 5. Action | Use component masks for the current gesture. Override mouth for a bite, lids for a blink and near wrist for a pull. Use the strongest lid closure. Suppress idle lean in flight, wipe or contact. One controlling action per paw. |
| 6. Constraints | Fit a cubic spine from pelvis to sternum with separately controlled endpoint tangents and belly sag. Slide shoulder blades along the upper rib curve by 1–3 units. Solve feet after all offsets. Move the neck base with the chest. Keep the skull counter-rotated for a stable horizon. |
| 7. Secondary response | Reuse catFollow, catMount and the existing .12 s tail lag. Drive a chain of 5–7 length-constrained links from hip velocity. Fit a smooth tapered curve. Add small, bounded ear, cheek, whisker and hat residuals after contact. Reproject pins and garment mounts. Draw and publish hit geometry once. |

**IK.** In the constraint pass, invert the current world transform to find each planted point. Move the shoulder or hip socket toward unreachable targets and then step the body if needed. With equal links L = 16 for a foreleg or 18 for a hind leg, midpoint M and endpoint distance d, elbow = M ± perpendicular(unit direction) × √(L² − d²/4). Limit d to 2L − .05, choose the previous bend side through near-zero spans and keep the elbow back and stifle forward in profile. Suggest the hock by heel tangent inside the rear flesh. Avoid a third visible hinge. The proof moves the socket to preserve reach. Cap production socket excursion anatomically, then replan a closer stance. Length checks alone cannot detect a floating shoulder.

**Views and contact changes.** Keep distinct frontal, left and right side chest paths with shared knot identities. Draw halfway poses at roughly 30° and 60°. At 30° compress the far shoulder and show the supporting prints. At 60° expose the flank, shorten the far ear and turn the muzzle. Left and right keep their own dye, ear identity and hat orientation. The [turn strip](.shots/turns.png) samples both directions with the clock above each frame. The second pivot begins at 1.13 s. The nose crosses first, the chest narrows through front, the pelvis takes the new bearing and the tail passes behind. Hide the depth order change behind the body. Ease the last step short, plant the front, fold the hocks in sequence and bring the pelvis down before tucking the neck. A seated reversal can route through neutral front. A moving one needs an inside pivot and outside recovery step.

**Future velocity matching.** For a more elaborate stage transition, capture the last evaluated pose, velocities, tail samples, mask weights, prop frame and pin owners. Resolve competing requests by contact safety, touch, travel, then idle. For matching supports, cubic Hermite from captured position and velocity to the incoming clip sampled .16–.24 s ahead. Limit tangents near extrema and take the shortest angle. For conflicting supports insert a bridge. Release a rope perpendicular to its surface, put the paw under the chest, then step. Land before a rub, unfold a sleeping wrist before a bat. Keep any common pin in world space throughout. Recompute IK and material after mixing. Interrupting an interruption replaces one snapshot. No accumulation of old actions. Cancel a queued sound or prop event only under existing game rules. Redraw, pause and tab return must never replay a contact.

**Springs and clothes.** Step at 1/120 s with a fixed accumulator or exact damped solution. For residual offset x use x″ = ω²(target − x) − 2ζωx′. Start tail at 3 Hz, ears 7, cheek 9, hat 5, damping ratio .8–1.0. Bound ear overshoot to 4°, cheek to .6 unit, hat to 4°. Prevent overshoot on the contact axis. Keep the last two samples for display interpolation. Reset velocities on pause, fit change and Calm. Stiffen cloth at the collar and allow 1–2 units of hem lag. Sleeve follows the smoothed upper and lower contours, cuff normal follows the wrist tangent and the toes stay visible. Fit hats using catFit before freezing targets. Keep the accessory mount above the eyes and outside the working paw. Preserve slot-only fades, existing collar IDs and cached art. The clip demonstration uses deterministic lag curves and the existing hat drawing. These independent production springs and arbitrary action bridges are design work.

### A day with Bean

Keep beanLife’s decision clock at 30 Hz and existing cooldowns. Generate one session seed, then derive independent streams per hero, scene, choice, blink and side. Inject seed 34 for tests. Sample only at decision boundaries. Exclude the last two substantial gestures, downweight recently used side and prop, keep 1.05–3.15 s quiet after a gesture and occasionally extend to 5–9 s. Preserve the two-invite cap, 22–34 s initial attention deadline and 68–84 s Home nap window. Replace the forced early scratch with an eligible weighted choice. Preserve the current explicit mat tap. Randomize holds and gaze direction, never a locked print, grip or impact.

Evaluate local hour on entry and at idle boundaries. Increase curious and playful weights ×1.3 at 06–09 and 17–21, relaxed ×1.2 through the day, sleepy ×1.5 at 21–06. Avoid a forced pose at a clock boundary. A recent stroke takes priority for ten seconds. Keep existing affection decay, three quick taps to startle and refractory time. No new persistent state. Do not use time of day for eligibility, rewards or deadlines.

| Touch in the final pose | Response and limit |
|---|---|
| Forehead or ear base | Look first, soften near ear, shift ribs 2–3 units, rub cheek toward the stroke for .35–.5 s, linger then release. Keep paws down. |
| Chin, new | Narrow underside band below the muzzle, above the bib. Lift the jaw 3 units over .20 s, blink, hold .55 s and return over .32 s. Never stretch the throat. |
| Back, new | Stroke along visible dorsal contour. Roll a 2-unit rise from shoulders toward hips over .45 s. Tail base follows about .10 s later. |
| Tummy | Briefly tuck and turn one wrist with a .3 s shift onto the other. On repeat, ease away and give a quiet pause. |
| Tail | Only the exposed tail responds. Small tip bend, same-side ear and glance back, .8–1.15 s total. Never tow the body with it. |
| Nose, paw, mat | Keep the .62 s nose recoil, 1.05 s paw reply and explicit mat rake. A tap on the pad must miss the cat first. |

Use the current owning finger and inverse hit tests. Hit visible nose and paw first, then chin, head, exposed tail and dorsal or belly polygons. Maintain stroke ownership with a 3-unit hysteresis. Respect control hit boxes, room feather and outfit selection. Quiet hours never silence a requested response.

**Calm.** Provide a deterministic still seated, loaf or arrived pose, immediate final placement and matching hit map. Suppress flights, overshoot, dress wiggle, rake, particles and spring history. Keep optional slow breath, blink or small head turn only where MOTION.md allows it. A full still must work too. Reset stored pins when leaving Calm. Keep gameplay, existing sound clocks, overlays and reward skip intact.

### Work order with separate owners

| Stage | Portrait worker | Room worker |
|---|---|---|
| First placement | Own js/screens.js. Adapt beanDraw and beanHit at the same floor origin, then drawHomeCat. Keep beanLife, attention, gestures and outfit selection on the existing clock. | Own js/room.js. Pass petMotion placement through drawPetBody. Keep petCycles, petProgress, petTracks, petPoint, petPostAngle and petRake compatible. CatRig shares the gait and post math. |
| Contact | Connect drawMyCat and try-on. Check head, chin, back, tummy and tail touches in both orientations. Then handle setup and the win card. Keep board sleepers separate. | Use petContact, petPostPoint and petMuzzle to place props. Check the sliding post paw, cushion, then kitchen and garden masks in js/kitchen*.js and js/garden*.js. Keep room props and travel under one owner. |
| Join | Check portrait cancellation, Calm, preview changes and small card framing. Supply isolated tests for the joiner. | Check landing, interruption, meal contacts, toys, pause and resume. Supply isolated tests for the joiner. |

Keep the shared rig, art and interface stable during parallel work. Coordinate js/art.js with the maker worker, especially catFace and catPaint. Keep the explicit brush when merging those changes. One joiner combines tests, script lists and generated manifest. No save migration. The layers and spring ideas above are future stage design. This interface already handles pose sampling, blending, direct interruptions, contacts, outfit projection and picking.

### Performance and acceptance

**Budget.** At 60 Hz allow less than 2.0 ms p95 for one active dressed phone cat. Start with .35 ms for sampling and constraints, .65 for contours and 1.0 for paint and clothing. Leave 8 ms for stage and UI, 2 ms for effects and input and 4.67 ms margin. Test 120 Hz separately. Keep stills cached for board sizes. Retest a 10-minute idle, touch and room sequence on the owner's phone, including p99, missed refreshes and heat.

**Measurement.** [Dressed results](.shots/rig-bench.log), Node 24.15, macOS arm64, the project’s existing headless Canvas backend. Same timed loop as the first study, now dressed throughout. Logical 375 × 812, backing 750 × 1624, scale 3.4 backing pixels per unit. Seed 34. Fifty warmups, then two batches of 50 sampled every .05 s from zero to 2.45 s. Time clear, sample, constraints and draw including the common prop. Exclude the stage tick, setup, video, readback and I/O. This measures desktop CPU submission and omits presentation. The benchmark misses the ends of longer clips. All 13 dressed p95s cleared 2.0 ms here. No phone was available for profiling.

| Dressed clip | Current p50 / p95 ms | CatRig p50 / p95 ms |
|---|---:|---:|
| sit | 0.185 / 0.211 | 0.204 / 0.226 |
| walk | 0.234 / 0.277 | 0.241 / 0.297 |
| reach | 0.319 / 0.339 | 0.271 / 0.372 |
| rub | 0.173 / 0.188 | 0.199 / 0.221 |
| curl | 0.171 / 0.189 | 0.272 / 0.376 |
| jump | 0.217 / 0.273 | 0.254 / 0.328 |
| loaf |  | 0.203 / 0.302 |
| groom | 0.191 / 0.215 | 0.222 / 0.243 |
| knead | 0.190 / 0.198 | 0.193 / 0.231 |
| stretch |  | 0.231 / 0.345 |
| pounce |  | 0.262 / 0.343 |
| trot |  | 0.241 / 0.318 |
| turn |  | 0.237 / 0.307 |

The earlier dressed reach cost 3.917 ms p95 in the [first study](.shots/isolated.log). Use surface-local brushes and weak caches keyed by context and immutable coat for gradients and local Path2D markings. Replace the dense coverage field, blur, isoline tracing and resampling with direct cubic ink. Keep readback entirely in the offline tests. Cache stills by hero, clothes, scale and pose if profiling justifies it. Dynamic paths and pose arrays still allocate. Pool these before increasing active cat count.

| Gate | What the prototype measures and what to keep checking |
|---|---|
| Contacts | [Verification](.shots/rig-verify.log) compares shared 30/60/120 Hz pose samples and checks Calm invariance. 2,571 adjacent planted pairs per 13-clip pass. Measure the sliding forepaws in the post frame separately. Maximum world-target drift 6.67 × 10⁻¹⁵ units or less. At least two pins through every pivot. The 48-frame walk strikes LH, LF, RH, RF. The average of the two belly knot heights divided by dorsal height stays at 30.74–33.65% before ink. Check actual screen drift ≤.25 logical px with room perspective. |
| Skeleton | Maximum two-link error 1.43 × 10⁻¹⁴ units or less. Transverse error against both moving rope targets below 1.25 × 10⁻¹⁴. Retain tolerance .1 unit and inspect the shoulder socket before approving a longer reach. These measurements concern targets and the hidden links. The hock and loaded elbow have separately directed silhouette controls. |
| Connection | [Coverage](.shots/rig-coverage.log) rendered 18,128 masks at one pixel/unit, 60 Hz including clip endpoints where sampled, k/f/o/g bare and Santa plus knit. All had one eight-connected alpha component above 127, ignoring islands of four pixels or fewer. Four-neighbour tracing split a five-pixel diagonal whisker tip in 16 frames. Inspected its coordinates before using diagonal adjacency. A connected mask can still contain holes. The earlier extraction study checked torso coverage independently. Inspect negative spaces at 3× and reject any new hole inside the torso, sleeve or neck. |
| Pops and volume | Largest observed adjacent projected area step 4.62% in Meowsy’s turn. Reject ≥3% for quiet actions and locomotion or ≥5.2% for jump, pounce and turns. Also reject paw jumps of ≥7 or ≥10 units per 60 Hz frame respectively. Projected area includes changing occlusion. For pure same-view squash preserve torso area within 3% with reciprocal width. Plot velocities and inspect ±1 frame on every contact or layer change. Reject unexplained steps >.5 logical px or angular pops >3°. |
| Character and fit | Check the 60 px black silhouettes without captions. Inspect each colour at 3× for sliding patches, tail pinches, arm bars, hat overlap and exposed slivers. Test 320×568, 375×812, 430×932 and 820×1180 in the integrated layout. Require four working side legs. Replace side-view assumptions in the future companion test block. Keep unrelated pose, wardrobe and gameplay checks intact. |
| Behavior | Compare seeds after redraw, pause, resume and hour changes. Exhaust all ordered clip pairs at 10%, impact and 90%. Check hit geometry and still images in Calm. Require zero duplicate events and no change to audio, reward or movement clocks. The new catRigCheck covers all 169 ordered pairs for finite blended geometry. Full event tests belong to the stages. |

**Wardrobe.** [Fit results](.shots/fit.log) cover the 11 built-ins × 15 head choices × 9 neck choices × 4 poses, plus 22 individual items at 10 samples in each of 13 clips. All 8,800 retained the same anchors and passed the eye-patch comparison. The visual review caught a hanging scarf and the pixel test caught the grooming cuff. The maker comparison renders each of seven patterns at four keys from an ID and a draft with maker loaded, then a plain record with and without maker.

## D. Earlier film and art review

The owner rated this film's walk about 8.5. The table preserves the earlier self-review. The updated [pose sheet](.shots/poses.png) and [wardrobe](.shots/outfits.png) supersede the film for drawing and fit.

[Watch the 13 shots](.shots/compare.mp4) or inspect [22 pairs of keys](.shots/poses.png), [the 12-frame walk](.shots/walk-strip.png) and [the 3× joint row](.shots/compare.png). The MP4 is silent H.264, 1280 × 640, 60 fps, 2,255 frames, 37.583 s and 4,340,744 bytes. The comparison sheet is 1760 × 2356 with 3.39 px/unit close-ups vs 1.13 in the corresponding rows. The camera follows the root on sheets and stays fixed in each film shot. The marks below walking paws indicate contacts. The large pose pairs are fitted independently for inspection. The black reductions are 60 px high.

**Scoring correction.** I overrated the first prototype. Its owner scores were walk 5.5, curl 6, jump 6.5, reach 7.5, sit 8 and rub 8. Smooth joins alone did not make the poses convincing. The next pass started with [static silhouettes](.shots/first-keys.png) and [revised keys](.shots/draft.png) before timing. I raised the brisket, spaced the ground planes, narrowed the plume, separated the loaf from sleep and rebuilt the launch. Later passes opened the bib, dropped the brace, moved the elbow under load, staggered pivots and widened the film camera after spotting a cropped tail. [Takeoff](.shots/takeoff.png) samples consecutive frames from .15 s. My ratings below judge the new performance against polished cartoon acting. A 9 needs readable weight, face and contacts through the transitions. The ratings are my own review, with no independent audience test.

| Film start | Shot | /10 | Frame to inspect and remaining sensitivity |
|---:|---|---:|---|
| 0.00 | Sit | 9.1 | Ear at .39, eyes .46, head .49. The two short legs retain their centre fold while the head turns. Keep the last glint from lingering as the lids close. |
| 4.10 | Walk | 9.0 | Look at frames 20, 24 and 28. The near wrist folds under the chest while the opposite forefoot carries weight. Brief toe overlap is strongest at 04 and 28. Preserve the open space between the pairs. |
| 7.40 | Scratch | 9.0 | Compare .75 and .98. The shoulder and head follow the 24-unit pull. The fixed low paw clears the working elbow. The white sock against rope remains the key contrast check. |
| 10.50 | Head rub | 9.1 | At .55 the cheek lifts into the contact while both feet stay down. Eye closure and the delayed return complete the stroke. The heart is a scripted cue. |
| 12.75 | Curl | 9.0 | Compare 1.26, 1.83 and 2.52. The raised arch survives the tuck. The tail tip comes up under the nose. White on white at the cheek relies on the small contact shadow. |
| 16.20 | Cushion jump | 9.0 | Load and wiggle, drive .20–.38, fly .38–.92. Compare .57 extension with .745 tuck. Forefeet meet first at .92, rear at 1.018. Watch the far wrist disappearing behind the cheek at launch. |
| 18.10 | Loaf | 9.0 | Both wrists have disappeared by 1.28. The chest stays high and the eyes stay open enough to distinguish drowsiness. Check pupil shine when reduced. |
| 20.80 | Groom | 9.0 | Two licks, then a rotated paw crosses one eye at 1.49. The loaded wrist reads best in motion. The tongue is tiny on a phone-sized still. |
| 23.85 | Knead | 9.0 | The shoulder goes down over the loaded paw, with the opposite sock lifting. The test cushion has no local fabric dents. |
| 26.80 | Bow | 9.0 | High rump, low chin and stretched paws hold through 1.69. Far forepaw foreshortening is strongest at the bottom. |
| 29.70 | Toy pounce | 9.0 | Long measuring crouch, .84 departure and low catch at 1.20. Reaching follows the line to the ball. Its bounce is staged. |
| 32.25 | Trot | 9.0 | Diagonal strikes, .50 s cycle and .45 duty. Stronger suspension and faster recoveries distinguish the trot from the walk. Check the near toes against a dark floor. |
| 35.23 | Half-turns | 9.0 | Nose leads the narrowing shoulders. Two supports survive the weight transfer. The tail is briefly hidden behind the head. The coat and hat retain their handedness. |

The left side calls the current drawHomeCat or drawPetBody in shots 1–6, 8 and 9. In the other five, both panes are labelled prototypes showing Bean and Frieda. Each clip is an independent test. The walk covers 124 room units at .65 scale. The low cushion target is 77 cat units across and 14 higher. The rope shares the game pivot and angle. The one-working-paw direction supersedes the two-high-paw routine for this study. This film predates registration.

### Reproduce from the worktree

Use the headless setup in BRIEF.md. The fixture reads tools/check-catanim.js and initializes an isolated game with seed 34. Run bench by itself. The earlier A/B/C experiment remains reproducible through the studies mode of .shots/first-study.js.

~~~sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
mkdir -p .shots
node tools/cat-prototype.js list
node tools/cat-prototype.js audit
node tools/cat-prototype.js poses
node tools/cat-prototype.js walk
node tools/cat-prototype.js detail
node tools/cat-prototype.js coats
node tools/cat-prototype.js strips
node tools/cat-prototype.js verify
node tools/cat-prototype.js coverage
node tools/cat-prototype.js turns
node tools/cat-prototype.js outfits
node tools/cat-prototype.js drape
node tools/cat-prototype.js fit
node tools/cat-prototype.js maker ../maker/js/cat-maker.js
node tools/cat-prototype.js bench
node tools/cat-prototype.js board
node tools/cat-prototype.js movie
~~~

Strip names use k, f, o, g for Bean, Frieda, Tigger and Meowsy, with 0 bare and 1 dressed. Run node --check on changed scripts, node tools/make-manifest.js after shell edits, node tools/check.js, node tests/selftest.js and node tools/run-selftest.js --part N for parts 1 through 10. The new catRigCheck runs in part 2. See the [cat motion skill](tools/cat-motion/SKILL.md) for the drawing checklist.
