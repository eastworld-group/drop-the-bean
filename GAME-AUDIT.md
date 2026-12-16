# Drop the Bean · Whole-game audit

16 December 2026 · Worktree `084be6d` · iPhone PWA · English

**Keep the puzzle and the cat. Fix the moments when the game contradicts what she just did.** A single drag counts as three moves. Exploring the wrong bed can permanently dismiss a lesson. A three-star win can ask her to try for three stars. Those are small moments of doubt in a game that otherwise gives her room to experiment.

I’d start with the lesson and win-card fixes, and make save protection a release priority. Keep the clock off by default, leave every puzzle available and give her an easy way to put the phone down.

### Evidence sheets

Each cell shows a whole viewport. Letters run across, numbers run down. Balances on later-game fixtures are illustrative. The economy calculations below use separate runs.

| Sheet | What to look for |
|---|---|
| [First · 375 × 667](audit-first.png) | Opening, setup, try-on, Christmas, Home, lessons and the level 10 unlock |
| [Moments · 375 × 667](audit-moments.png) | Daily, gift, purchases, bedroom, assisted win, skipping to 25, note and Album |
| [Tall · 430 × 932](audit-tall.png) | Settings, chapter navigation, Calm guide, decorating, two late boards and Home after completion |
| [Side · 667 × 375](audit-side.png) | Setup, Home, Settings, early and late boards, Pause, Shop and bedroom |

## 1. Twelve improvements in priority order

Rank weighs frequency, frustration, potential loss and effort for one casual player. **XS** means under an hour, **S** a few hours, **M** roughly one to two days and **L** several days including regression tests. These are estimates.

| Rank | Player impact / effort | Evidence and concrete change | Risk to manage |
|---|---|---|---|
| 1 | **Keep lessons free after a mistake** · High / S | First B2–C2, js/play.js:198–217, 953–992. On guided boards, replace Hint with **Show me again** until the first win. After a detour, retire the stale path for that attempt only. Mark a lesson learned on success. Use the existing free route from her current position. | A finger that keeps returning can feel bossy. Restore it only on request or a fresh attempt. Never show an illegal step. |
| 2 | **Protect the newest save** · Critical / M | js/core.js:490–575, js/main.js:415–423. An older tab can overwrite a win just by closing. Compare the stored revision with the last one this instance read, serialize competing writes where possible and stop stale background writes. On return offer to reopen the newer game, keeping a recoverable copy of both. | Adding balances or merging inventories could pay twice. Preserve explicit restore, legacy saves and recovery from corrupt data. |
| 3 | **Explain the star target in squares** · High / S | First B2, js/play.js:412, 1173–1178, js/screens.js:2034–2037. One downward drag is three counted squares and one Undo. Replace “0 / 5 moves” with “0 steps · 5 for ★★★” using the existing star icons. Explain once that each square is a step and Undo reverses the drag. After the goal passes, keep counting without implying a loss. | Keep the existing scoring, time mode and saved slide counts. Check three-digit totals at 375 wide. |
| 4 | **Make the win card agree with the stars** · High / XS | Moments D2, js/play.js:568–575, js/screens.js:2711–2716. Choose “Try for 3 stars” only below three. With three assisted stars, keep Next or Home prominent and use a quiet “Play again” if needed. Explain the optional paw stamp in the Album. | A change to the Perfect flag would alter stamps and streaks. Change presentation only. |
| 5 | **Recover safely from a partial launch** · Critical / M | js/core.js:7, 400–403, 522–525, sw.js:51–73. With level data missing, Home showed 0 of 0, Play threw and hiding removed Continue. Gate startup and writes on a usable level set. Offer Retry. Prefer one complete cached release for the shell and level data, and fetch directly if cache access fails. | A cache-first release needs an update path. Stage the next complete version before switching and preserve the separate music cache. |
| 6 | **Make lock pairs legible without hue** · High / S | Tall A3–B3, js/art.js:2131–2146, js/play.js:300. **1,025 boards** have multiple locks. With Color shapes on, the key and padlock still pair by badge color. Give corresponding badges the same distinct outline or notches and use dark glyphs. Highlight the matching key on a blocked lock touch. | Keep pair markings separate from coat symbols and remaining-cat counts. Check a single-cell bed with a rail and key. |
| 7 | **Protect the board on rotation** · High when rotated / M | Side A2–B3, js/play.js:56–65, js/screens.js:2399–2433, 2735–2749, 2820–2839. Move controls and teaching text to side columns if 44 pt cells fit. Otherwise pause, preserve the attempt and show a gentle portrait prompt with a reachable Home action. Use two columns or scrolling for tall menus. | Cancel the held pointer, preserve the prior pause state and timer, and test both rotation directions during a purchase and a drag. |
| 8 | **Teach arrows where they actually matter** · High mid-game / S | Tall A2, levels-data.js:703, js/core.js:873, js/play.js:342–348. The first guided arrow entry is step **19 of 32**. Say “Slide onto and off an arrow in the direction it points.” Highlight the first relevant tile as the bed approaches. | Preserve the valid solution and avoid a second card. In Calm use a fixed outline that clears after crossing. |
| 9 | **Let the first win lead into Daily** · Medium / S | First A2, Moments A1–C1, js/core.js:755–775. A fresh December 16 Daily gave level 2 before she had learned to drag. Until a normal win, let the pillow explain “Play your first level to meet Daily nap.” Then sample completed levels even when there are fewer than five. | With only one clear, a repeat is friendlier than skipping the lesson. Preserve today’s existing pick, saved Daily and unclaimed gifts. |
| 10 | **Tell the truth about chapter progress and the ending** · Medium / M | Moments A3–D3, Tall C3, js/album.js:235–243, 341–354, js/core.js:736. Keep the last bed’s note and portrait. Say “Chapter 1 note unlocked” on an out-of-order finale, count completion when all 25 have stars and celebrate the last gap. When all 1,500 are done, offer **Choose a level** and a link to her Album. | Grandfather earned stickers, notes and room access. Keep chests tied to their own rule. Avoid indexing level 1501. |
| 11 | **Let her see what she is buying** · Medium / S | Moments B2 and Tall B2. Bean hides most of the cardboard box and nearly the whole round table while “Tap again to buy” is visible. In js/room.js:2525–2539, 2579–2595, compare the selected spot with the pet bounds. If they overlap, pose Bean beside it for the preview or fade the pet slightly. | Keep the cat present, preserve the photo frame and hit ordering, and avoid teleporting an active pet. Restore the pose on cancel. |
| 12 | **Give small labels and controls more room** · Medium / M | First B1, Moments C3, js/art.js:181–186, 209–228, js/screens.js:1133–1166. Reserve arrow gutters in horizontal rows. Measure Album previews at the final font size including the ellipsis. Darken small active chips and secondary text on pastel backgrounds. | Avoid shrinking the cat to make space. Keep visible cards at least 44 pt wide after excluding the arrow and test long names. |

## 2. Reproduced bugs and edge cases

All manipulations below were in memory. Numbers are the levels shown to the player. “Injected” identifies a failure condition introduced by the harness.

| Severity | How to reproduce | Observed result and expected behavior |
|---|---|---|
| High · stale save | Start two instances on one memory store at 60 coins. Win level 1 in A. Fire pagehide in idle B. Change another setting or decoration in B. | 85 coins and three stars revert to 60 and zero. The first overwrite keeps A in `.good`, then a changed write can rotate that away too. An idle copy should never roll back a win. js/core.js:553–573, js/main.js:415–423. |
| High · missing data, injected | Save two steps into level 11. Reload with only levels-data.js omitted. Hide the page, then try Play. | “0 of 0”, the primary save’s spot becomes null and reading `L.rows` throws. The original spot should survive a retry. js/core.js:400–403, 522–525, js/play.js:130–136. |
| High · cache failure, injected | Call the worker’s `fresh` with a rejecting `caches.open` and working network. Separately return a redirected 200 sign-in page for a JS request with a valid copy cached. | First case rejects with zero fetch attempts. Second serves HTML to the script request. Fall back to network in the first case and prefer the cached script in the second. sw.js:16–18, 51–73. |
| High · rotated input | At 667 × 375, open 1500 and tap the blue lower-left bed at (274,312). In Settings tap (330,98) near the lower edge of Sound. Pause on level 1. | The bed tap armed Hint. The Sound tap opened Music. “Show me again” starts at y=396, entirely off screen. Keep hit regions separate and controls reachable. Side A2–B3, js/main.js:94–106. |
| Medium · disappearing lesson | On a fresh level 2, move the black bed one square right instead of following gray. Undo, then restart or reopen. | The eight-step guide is gone and the local learned key is written. Pause → Show me again still works. An exploratory move should not permanently dismiss instruction. js/play.js:160–164, 198–216, 237–247. |
| Medium · duplicate help | On level 1 while the demo is visible, tap Hint and then the only bed. Follow the same three downward steps. | Hints fall from three to two for the same path. The win shows three stars and “Try for 3 stars”. The paid action also disqualifies the paw stamp. Moments D2 shows this on replay. js/play.js:987–992, js/screens.js:2711–2716. |
| Medium · early restart | Use a Hint at zero steps. Tap restart before five steps. | No confirmation, Hint remains spent and the paid path is cleared. Include `usedPowerup` in the restart guard, as the replace-board guard already does. js/play.js:125–128, 1135–1139. |
| Medium · chapter shortcut | On a fresh profile open Levels, select 25, solve it, leave the card and open Album → Stickers. | “Chapter 1 complete!” and Chapter done after one level. Notes intentionally follow the final level (js/notes.js:12–14). The completion claim and statistic should distinguish it from 25 clears. js/play.js:554–563, js/album.js:236–243. |
| Medium · end of game | Win with stars on every level, read the last note and go Home. | Progress points back to Chapter 1, 25 of 25, “Play level 1”. All 4,500 stars remain in the full-clear test. A replay should be an explicit choice. Tall C3, js/screens.js:953–970. |
| Low · timer expectation | Start a timed level, move once, go Home, turn Timer off and Continue. Move again. | The old clock still runs. This is deliberate attempt persistence (js/play.js:255–256, 275–283). Say “Applies to new games” when a saved attempt differs, or offer an untimed restart. |
| Low · replay copy | Replay a solved level without improving the stars. | “+1 coins” in Moments D2. Use “+1 coin”. js/core.js:805, js/screens.js:2566. |

### Puzzle feel and teaching

The drag threshold is just over half a square. A turn needs more deliberate sideways movement. A blocked path resists drift, and a new bed can move while the previous one is leaving. The first two lessons read clearly in portrait. On level 2 the two charcoal beds are close in tone, so the guide and the cats’ positions do real work. A player who holds on through corners gets a pleasant continuous sweep. The cost is that one Undo can rewind a long route (js/play.js:1154–1194).

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Stored square steps | 3 | 8 | 5 | 6 | 11 | 9 | 10 | 11 | 15 | 13 |
| Continuous same-bed drags in this replay | 1 | 2 | 2 | 2 | 3 | 3 | 3 | 4 | 4 | 3 |
| Beds | 1 | 2 | 2 | 2 | 3 | 3 | 2 | 3 | 4 | 3 |

Levels 3–4 let her practice without a finger. Level 5 adds a third bed and a larger grid. Level 7 eases the visual load, then 9 gives her four beds on a 6 × 5 grid. Level 10 gives a small rest and, on a perfect run, Pinto and a helper. Keep this pacing. Watch 14 → 15 → 16 at 13 → 23 → 27 steps before making the introduction harder.

**All 1,500 stored routes won**, using 78,644 square steps grouped into 19,623 drags. Each solution length equals the shipped `best`. These are reference paths. I did not independently prove minimality. The table uses nearest-rank percentiles of `tools/solutions.json` lengths grouped by the seasons in PROGRESSION.md.

| Levels | Mean | Median | 90th percentile | Range |
|---|---:|---:|---:|---:|
| 1–250 | 36.78 | 38 | 54 | 3–66 |
| 251–500 | 55.18 | 55 | 67 | 30–77 |
| 501–700 | 58.45 | 58 | 71 | 18–78 |
| 701–900 | 58.71 | 58 | 72 | 27–81 |
| 901–1,100 | 55.90 | 58 | 70 | 21–82 |
| 1,101–1,300 | 51.04 | 53 | 66 | 10–80 |
| 1,301–1,500 | 54.16 | 56 | 71 | 24–82 |

**Where a casual route differs.** I ran the generator’s nearest-reachable-cat strategy with a 400,000 search cap on each starting board (tools/levels.js:477–601, 1846–1860). It favors an immediate tuck and moves blockers when necessary. It matched all ten early targets. Across the game it earned three stars on 509 boards, finished 923 below three and reported 68 dead ends. It would open **zero of 60 chests** on one pass. Chapter 1 alone got 21 of 25 three-star results. This is a stress test of a plausible strategy, not a prediction of her success rate.

- **Chapter 29.** Level 701 takes 32 steps in eight grouped drags. The first guided action takes green up and back to tuck a cat. The finger can fade after four rapid steps, long before an arrow. Level 709 jumps from 32 to 55 steps with three locks, gates and blankets. Level 717 needs 76. On 725 the nearest-cat strategy dead-ends while the stored route wins in 69. The short lesson on rugs at 1101 demonstrates its rule on step one, a useful model for arrows.
- **Late game.** The deliberate rests at slots 5, 10, 15 and 20 in chapters 41–60 pass the checker. Some returns are steep. Level 1095 → 1096 goes from 27 to 78. Level 1442 ties the maximum at 82, with 47 straight runs in 13 grouped drags, two lock pairs and a gate. The nearest-cat route takes 91 against an 87-step three-star goal. The final board takes 66 against 70, with the nearest-cat route taking 78. The family bed, rugs and seven coats make a fitting reunion.
- **Tuning decision.** Keep completion forgiving. The three-star margin is the greater of two steps or 5% rounded up (js/play.js:533–539). A simulated 10% margin yielded 834 three-star boards but still no complete chest. Keep the optional mastery chest and give the ordinary chapter note and portrait pride of place. Before changing targets, watch whether she enjoys retrying 25 or simply wants to read her note.

### Rewards, shopping and returning

| Moment | Actual value and implication |
|---|---|
| First session | 60 starting coins. At 15 / 20 / 25 per first clear, ten wins leave 210 / 260 / 310 without spending. Bow costs 60, collar 80, cardboard box 100 and wizard hat 500. She can dress Bean immediately, though setup hides the balance. Show “60 coins to start” only while previewing a purchase. |
| A deliberate purchase | In Moments D1 → A2 → B2 → C2 the balance goes 351 → 291 → 191. Buy shows the remaining balance and equips the bow. The room picker applies the box after confirmation. First nap bundles bow, box and yarn for 180 versus 260 separately. After owning the first two it asks just 20. Preserve that credit. |
| Milestones | First chapter ends add 50. Seven golden ends double that entire first-win payout, up to 150. Every tenth first win grants an eligible helper. Three-star runs unlock Pinto at 10, Navy at 25 and the last cat at 400. Kitchen and Garden check wins on 250 and 700 specifically. Later chapters rely more on notes, puzzles and decorating. |
| Long-run budget | A uniform two-star first pass yields 33,550 including the starting 60. The all-three replay ended at 41,085 before chests, Daily or purchases. Ordinary outfits total 2,200. Unique priced, non-secret room pieces total 27,340 bedroom, 21,550 kitchen and 28,700 garden, counting shared style pieces once. A 3,000 treehouse is 120 ordinary three-star wins. Keep favorites and affordable filtering. A curated room is a realistic goal. Buying everything is a long optional project. |
| Chests and replays | A 75-star chapter pays 300 and an unowned wearable, or 800 once all are owned. Improving a replay pays 10 per new star, otherwise one coin. Chests can include seasonal pieces. Do not use all 60 payouts as a baseline budget. |
| Daily nap | After ten clears, December 16 picked level 5. An equal-star win gave 1 + 40 and one waiting present. Repeating a completed Daily gave one coin and no second gift. Seven equal-star Daily wins average 605 coins including gifts (7 × 41 + 6 × 0.70 × 40 + 150), plus helpers or objects. Days need not be consecutive. The full catalog has 236 preferred short, familiar candidates. |

Sources include js/core.js:82–105, 179–201, 348–351, 755–791, js/play.js:565–588, js/screens.js:1484–1528, js/album.js:28–50 and js/room.js:2418–2455. Totals exclude random prizes unless stated.

**Help and recovery.** Hint costs 30, Helping Paw 35, Peek 10 and Snooze 25 after supplies run out. A Hint or Paw therefore costs more than one normal win. The preview matters. Cancelling a 30-coin Hint left 60 intact. Confirming Paw on level 1 finished the three steps and deducted one Paw. Level 76 gave two Peeks and saved one remaining after use. Timed level 3 expired, offered relaxed play and resumed with a 30-second Snooze capped at two stars. On 501, moving bed index 2 up, right, then left triggered the stuck card. Go back recovered step two without a charge. Keep that safety net (js/play.js:977–1073, 1124–1151).

### Readability, accessibility and feel

- **Touch.** Across 1,500 layouts the minimum portrait cell was 51 pt on SE and 64 pt on Pro Max. The 40 pt Undo drawing has a 48 × 52 hit box. The 34 pt Shop pill gets 44 pt height. Main tabs offer 75 × 62 on SE. But the fifth My cat tile spans x=284–352 and the forward arrow starts at 327. Only 43 pt remain. In the SE room picker, the visible fourth tile has just 15 pt outside the arrow. Last-drawn wins. In landscape Settings the 44 pt boxes start 26 pt apart, overlapping by 18. On a 932 × 430 rotation with 21 pt bottom inset, board cells still hit the 24 pt floor and the targets start 11 pt before the board ends.
- **Type.** The shared label function already enforces 14 px. Canvas can still squeeze text horizontally. At SE width the chapter 17 Album heading measured 206 px for 163 px, and 36 of 60 note previews exceeded their width in a filled Album. The preview wraps at 13 before drawing at 14 and adding dots (js/album.js:344–358). Shorten “Chapter 17” to “17” in the grid and fit the ellipsis before drawing. Keep the full note at 18.
- **Contrast.** Using the game’s contrast function on solid inks, navy on white is 13.42∶1, secondary blue on white 5.12∶1 and the same blue on the top of chapter 1’s sky 3.51∶1. White on the orange button base is 3.37∶1, on gold key badges 1.54∶1 and on pink 2.36∶1. Use 4.5∶1 as a small-text design target. The existing darker orange edge gives white 5.09∶1. Preserve the bright large Play button. These are palette samples, excluding highlights and smoothing (js/core.js:269–273).
- **Access beyond color.** Shapes work across beds, cats, gates and rugs. The tiny circle and hexagon are close on a busy board. Put Color shapes and Calm motion within reach from Pause. The canvas has no equivalent focusable controls or announced board state. The text inputs have labels. For VoiceOver, start with semantic buttons mirroring the main navigation and cards, then selectable beds, spoken needs and directional actions using the same rules. Verify focus order and prevent double activation (index.html:5, 47–52, js/main.js:28–125).
- **Art, sound and motion.** The same coat, cushion, paw and warm gold vocabulary holds across Home, Shop and wins. The little try-on reaction, saved outfit per cat and “Finished with Bean” give a purchase meaning. Calm kept a static guide, snapped beds and a particle-free sampled win. Recorded tucks rise in pitch, a full bed adds chime, meow and purr, and music dips for major results. The limiter and separate toggles suit quiet play. Listen on phone for masking during rapid fills and for a recorded track failing to resume. A rejected play promise alone is swallowed, while built-in fallback depends on a media error (js/core.js:931–951, 1066–1113, 1153–1186). All 20 named audio files were present. No listening test was performed.

### Saving, offline use and iPhone performance

**Local recovery worked in isolation.** Normal and Daily spots retained separate moves. A damaged primary restored the previous 88-coin save and preserved the damaged text. A changed checksum was rejected. The full-run balance survived a backup round trip. File and code omit in-progress boards, and the custom room JPEG stays local. State those limits at export and compare current and incoming progress before replacement. The download fallback marks success after a click, before the file’s destination is known (js/core.js:607–641, js/screens.js:1322–1352, 1378–1389, js/room.js:282–285).

**Offline.** The standalone manifest requests portrait. Registration is HTTPS-only and failures are silent (js/main.js:443–446). All 33 worker entries exist, covering every script and about 2.0 MB of unique files. Sound failures are tolerated at install. Music caches separately on first play. Mocked worker calls returned a saved script offline and on 404, and a 206 range from cached audio. Each ordinary request races the network for three seconds. Slow or partial updates can combine different script versions. Test a clean install, first controlled reopen, airplane-mode relaunch and interrupted version upgrade before relying on offline play. A quiet “Ready offline” in Settings should require a verified shell.

**Performance probe.** Milliseconds per warm render on Node 24.15.0 with @napi-rs/canvas, fixed timestamps, 15 warmups then 75 samples per scene. The first pair shows CPU submission. The second includes an immediate one-pixel readback to force raster work. Each pair gives median / p95.

| Scene | SE 2× submit | SE with readback | Max 3× submit | Max with readback |
|---|---:|---:|---:|---:|
| Level 1500, shapes | 1.48 / 1.75 | 7.49 / 8.08 | 1.54 / 1.60 | 15.50 / 15.69 |
| Bedroom | 1.41 / 1.52 | 11.64 / 12.01 | 1.30 / 1.37 | 23.57 / 23.72 |
| My cat | 2.71 / 2.87 | 10.73 / 11.02 | 2.66 / 2.74 | 18.60 / 18.77 |
| Levels, populated | 3.03 / 3.16 | 12.34 / 12.66 | 3.01 / 3.18 | 20.69 / 21.19 |

Readback adds synchronization. These timings cannot establish iPhone FPS. Profile the bedroom backdrop and repeated portraits first on hardware. My cat and normal Room can stay at display rate while quiet scenes fall toward 20 Hz (js/main.js:384–396, js/room.js:2386–2391). A 3× Max surface alone is about 13.8 MiB in RGBA. Measure live 60/120 Hz frame times during search, dragging and room play before caching more layers. The opening Hint searches sampled on 1442 and 1500 took 16 and 7 calls respectively with a 5 ms slice budget. Preserve cancellation and immediate input.

## 3. Quick wins

Each estimate includes a focused check. These can ship independently.

| Estimate | Change | Check |
|---|---|---|
| 20 min | Select the retry caption using earned stars. Add singular coin wording. | Replay level 1 with Hint. Confirm three stars, “+1 coin” and no invitation to earn three again. |
| 20 min | Confirm restart after any spent helper. | Cancel at zero steps with a paid Hint still showing. Path and balance should remain unchanged. |
| 15 min | Describe entry and exit on the arrow card. | Read it on 701 and again from Album → Stickers. |
| 25 min | Use the dark badge ink for the key and lock drawing. | Check 709 and 1500 in grayscale. This improves glyph contrast while the pair outlines are pending. |
| 35 min | Label backup scope and show both star totals on restore. | Load an older code on SE, then decline without changing the save. |
| 25 min | Use “Chapter note unlocked” when the last bed is cleared early. | Win only 25, then compare with an in-order finish. Keep the note in both cases. |

## 4. Things to keep

- **Bean first.** Keep the skippable soft landing, pet reactions, names, remembered outfits and one obvious orange Play button. The seasonal set is a gift she can decline to wear.
- **Room to experiment.** Keep free Undo, free stuck recovery, clock off by default, optional Calm and the ability to slide another bed during a tuck. Keep the early practice dips and later short puzzles.
- **The shop’s honesty.** Keep try-on, explicit confirmation, the balance after buying, credit for owned parts and the affordable filter. No extra currencies or purchase prompts after a loss.
- **Reasons to come back at her own pace.** Keep the gift week that waits, unclaimed presents in order, the chapter portrait in the outfit she wore and the owner’s editable notes. Leave the puzzle, room play and notes available without streak requirements, ads or lives.

### Scope and limits

I read AUDIT.md, HOME-AUDIT.md and MARKET-AUDIT.md in the main checkout and PROGRESSION.md and BASELINE.md here. The current build already includes changes since the animation baseline. I checked the current files and ran syntax checks, `node tools/check.js` and `node tools/check-catanim.js`. Both guards passed, including 6,013 checked openings and the animation guard’s 30/60/120 Hz comparisons.

A temporary Node harness loaded the actual scripts in index order including main.js, with memory storage, seeded randomness, December 16 local date and simulated DOM, safe areas and pointer events. It used the test suite’s portrait insets of 0/0 and 59/34. Screens were drawn at 2× or 3× and reduced to logical size. The HTML name field is approximated over the real canvas. I inspected all four sheets. Some later saves and screen entries were staged to isolate a state. The bulk replay advanced no time between moves and bypassed transitions. Selected playthroughs stepped updates at 60 Hz. The worker tests used stubbed cache and network responses.

This was a code, simulation and raster audit. Physical touch comfort, Safari fonts and keyboard, live audio, VoiceOver, service-worker installation, battery drain and the player’s own difficulty preferences still need device or human observation.
