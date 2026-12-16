# Drop the Bean · Whole-game re-audit

16 December 2026 · v35 · `ecdfecb` · iPhone canvas PWA · Compared with [the first audit](GAME-AUDIT.md) at `084be6d`

**Protect the win first.** The old idle-tab rollback is fixed. A tab that is still playing can now show a perfectly valid three-star win, go Home and silently lose it to a music preference. There is also a narrow write race in which neither stored copy retains the win. I would fix those paths, the covered Buy button and the cached bad-release loop before relying on this build for a long campaign.

The puzzle itself held up. All **1,500** routes won again in 78,644 square steps, yielding **4,500 stars, 60 completed chapters and 41,085 coins** before shopping, Daily or chest rewards. The first two lessons are clearer. Free recovery, the optional clock and the small cat interactions are worth keeping.

## Evidence

Every cell is a complete game viewport. Letters run across, numbers run down. I inspected all four sheets. Later balances, unlocks and some screen entries are fixtures. The two-step replay and the purchasing tests below use separate runs.

| Sheet | What to compare |
|---|---|
| [Play · 375 × 667](audit2-play.png) | A1–D1 onboarding and a detour, A2–B2 paid help on replay, C2–D2 crowded boards, A3–D3 lock and arrow cues |
| [Progress · 375 × 667](audit2-progress.png) | A1–C1 Retry, restore and quota, D1–C2 early finale through last gap, D2 Album, A3–D3 endgame and a hidden Continue |
| [Turn · 667 × 375](audit2-turn.png) | Pause, prompt, Settings, music, two kinds of purchase, Sticker overlap and room preview |
| [Bean · 430 × 932](audit2-bean.png) | Sleep, wake, present, all three music collections, early and settled furniture previews, feather |

## 1 · Retest of the first audit

Numbers follow the original ranking. **Pass** means the reported sequence worked. **Partial** identifies remaining failures or a narrower implementation. References such as B1 in the last column refer to the bug list below when no sheet name precedes them.

| # | Verdict | Reproduction and evidence |
|---|---|---|
| 1 · Lessons | **Pass on first attempts** | Even with the old learned flag, level 2 opened with eight steps. Move black right, Undo, restart and all eight return. Detour again, Home, Continue retains step one without a stale finger. With zero coins and Hints, Show me again found seven legal steps. Following them earned three stars, a paw and 25 coins. Level 1’s free button left all three Hints. All 13 teaching routes played. Play B1–D1. Replay caveat B9. |
| 2 · Newest save | **Partial, high risk** | A won level 1. Idle B hid, fired pagehide and changed a setting. The primary stayed byte-identical at 85 coins and three stars. B adopted it on return. Legacy migration, tied-revision detection and interrupted queues worked in isolation. Two active players can still lose progress, even on the same phone. B1–B3. |
| 3 · Steps | **Pass** | One downward pointer drag on level 1 gave three steps. Two squares in one drag made one Undo entry and Undo returned to zero. Count uses singular at one, the goal disappears above it, Timer retains its own meter. Across every shipped target and count through that target the widest text measured 108.93 px at 15 px. Available widths were 117 at 320 and 154 at 375/390/430, after reserving the stars. “123 steps” measured 70.26 px at 16. Play B1, C1, C2. `js/screens.js:2136–2156`. |
| 4 · Win wording | **Pass** | A three-star Hint replay paid “+1 coin”, showed Play again, Home and Next, with no new Perfect award. A two-star card offered Try for 3 stars. Album’s Perfect sticker details explain three stars without helpers. Play B2. `js/screens.js:2854–2885`, `js/album.js:249–250`. |
| 5 · Launch and offline | **Partial** | With level 11 saved two squares in, no script, an empty list, 1,499 entries and a null first level all gave Retry. Hide and pagehide preserved the exact save. Retry called reload and a good boot resumed level 11 at two. A failed cache open fetched online. A cached script beat redirected HTML. Short whole chapters and valid-MIME bad downloads remain unsafe. Progress A1. See B4–B5 below. |
| 6 · Lock pairs | **Pass** | Exercised every initially locked bed, 2,511 across the catalog with 1,025 multi-lock boards. Each picked exactly its own key, with distinct pair styles per board. No duplicate key parents or chained locks in this data. Circle, square and shield remain distinguishable on 709. The single-cell orange key on 143 keeps its rail and count. Minimum glyph/base contrast 7.01∶1. Play D2, A3–B3. `js/art.js:2096–2119,2194–2226`, `js/play.js:1193–1204`. |
| 7 · Rotation | **Partial** | On 1500, (274,312) did nothing. At (330,98) Settings stayed open and music did not open. Sound and Music now have a 12 px horizontal gap. All eight Settings and six guided Pause actions were reachable. Same prompt at 932 × 430 with 21 bottom inset. Board, timer, Peek and Paw results below. Turn A1–B3. B6, B10, B12. |
| 8 · Arrows | **Pass** | Both 701 and the Album → Stickers arrow gave “Slide onto and off an arrow in the direction it points.” With Calm and no finger, the outline appeared at row 6 column 2 on step 18 and cleared on step 19 as the bed left. Play C3–D3. `js/play.js:339–351,469–472`, `js/screens.js:22,2527–2533`. |
| 9 · Daily | **Pass** | Fresh December 16 pillow stayed Home with an explanation and no pick. After level 1 it selected 1. Balance went 60 → 85 → 126 and one gift waited. Repeating a completed Daily paid one without another gift. A sole clear of 25 picked 25. Changing clears preserved the day’s pick. A preexisting Daily spot and two waiting gifts survived with no campaign stars. Play A1, Bean C1. `js/core.js:861–887,897–904`. |
| 10 · Chapters and ending | **Partial, two regressions** | Clearing only 25 gave the note, portrait and 75 coins, zero completed chapters and no Chapter done sticker. Filling the last gap on 1 celebrated Chapter 1, without an early chest. A final 1500 clear at 4,500 stars led through note 60 to Home, Choose a level and Album. No 1501 access. Existing shortcut stickers and postgame replays need attention. Progress D1, A2–C2 and A3–D3. See B7–B8. |
| 11 · Furniture visibility | **Still open** | The general move aside helps once settled. While it runs, Tap again to buy can appear with the box entirely behind Bean. No selected-item collision check was added. Bean A3–B3, Turn B4. B11. |
| 12 · Type and hit areas | **Pass on original rows, partial elsewhere** | SE now shows four full 68 px cat cells before the arrow, and three whole 92 px bed-picker tiles. Paging reached all six bed choices at 320, 375, 390 and 430. All 60 note previews fit 162 px with ellipses. Chapter 17 fits. Minimum secondary ink/background sample 4.62∶1, small primary with highlight 4.76∶1. Progress D2. Album still collides sideways, B10. |

**Other original repros.** A 30-coin Hint at zero steps changed 85 → 55. Restart asked first. Cancelling sideways and returning upright kept all three guide steps and 55 coins. Play A2. Timer still belongs to the attempt. On timed level 3 move the black bed (index 1) one square right, go Home, turn Timer off, Continue and move the same bed down. The clock ran to 39.4 of 40 seconds. This is intentional persistence with missing guidance, B13. Backup scope and both star totals now appear before replacement. Declining 3 → 0 kept 85 coins and three stars. A damaged checksum was rejected. Progress B1.

## 2 · Bugs, exact repros and repairs

High means progress, offline access or a meaningful spend is at risk. Medium means a lost choice, reward, control or clear recovery path. Low means confusing feedback or brief friction. Injected cases establish a failure path, not its frequency on iOS.

### Save and release integrity

**B1 · High · A later setting displaces a win, then the recovery copy can disappear.** Start two instances with one memory store. With B playing level 1, let A reread the current save. A selects Rainy Window (12). Deliver the storage event to B while still playing. Finish in B. Its win says 85 coins and three stars. Tap Home. B opens A’s 60-coin zero-star save with “Opened your newer save.” The 85 survives only in `.conflict.<writer>`, which no recovery screen reads. In B open My cat, in A choose 13, then type a name in B. The same key now contains 60. No read or write failure is needed. Even two launches can collide because starting a board deletes a normalized null spot and can claim a revision before a move.

- `js/core.js:530–536,611–632,657–665`, `js/main.js:219,440–475`, `js/play.js:145,175`. Compare the common base. Apply independent preferences separately. For divergent progress, retain immutable versions until resolved, show stars, coins and board for both, and offer reopen or export before discarding either. Never sum rewards. Normalize empty spots consistently.

**B2 · High · Two writes can pass the same last check. Injected interleaving.** Start both from revision 1, 60 coins. A is two steps into level 1. B has an unsaved Shapes change. In the storage stub, pause B’s synchronous hide write after its last equality read and before setting the primary. Finish A’s third step, then resume B’s write. A committed revision 2 at 85. B committed revision 2 at 60. Primary and `.good` both held 60. A’s pageshow adopted 60 without a conflict copy because its own win looked clean. This is a modeled scheduling window, distinct from B1.

- `js/core.js:626–631,640–680`, `js/main.js:428–450`. Put comparison and publication in one transaction. If dismissal cannot await the foreground lock, use a separate writer-specific pending snapshot and reconcile on reopen. Keep the last committed generation until the replacement is durable.

**B3 · Medium · Failed restore can look inert.** Queue Web Locks callbacks, confirm a valid backup and hide before the lock runs. Drain the queue and show the tab. The old track 13 remained and the confirmation silently re-enabled. Separately, deny writes, acknowledge the first sticky warning and retry restore while still full. The warning is one-shot. After freeing space a successful retry can leave the old failure message above the success message.

- `js/core.js:633–655,681–690`, `js/main.js:434–436`, `js/screens.js:1456–1474`. Report cancelled, conflicted and failed restores on the card every time. Clear stale warnings on a verified write. Keep the original until replacement succeeds.

**B4 · High · A shorter valid catalog can erase Continue. Injected release mismatch.** Save two moves into 1500. Reload with `window.LEVELS` set to the first 1,475 shipped entries. Startup succeeded and normalized the spot to null. Hide alone left the raw primary intact. Change Music, save, then change another setting. The first write removes the spot and the next can rotate away the intact copy.

- `js/core.js:335–371,439–441,573–575,664–677`. Validate the release’s expected count and content identity before loading progress. Preserve unknown boards verbatim until compatible data returns. Keep the read-only Retry path.

**B5 · High · Cache-first Retry can replay a bad release indefinitely. Injected responses.** Install with every required response valid except a same-origin basic 200 `text/javascript` with an empty body for levels-data.js. Activate. Restore a healthy network. Two successive script reads still returned empty. The Retry button only reloads. The same installer accepted differently versioned JS bodies with correct types. Separately evict just play.js after a good install and serve the next release online. Core stayed 35, play came from 36, and the next offline request for play failed. A normal intact installation did not mix versions.

- `sw.js:16–25,58–77,106–123`, `js/screens.js:8–16`. Verify required responses against a release manifest with sizes and hashes, including HTML and levels. Keep a known-good generation. On Retry request a verified whole-shell repair or rollback before reloading. Avoid filling a shell hole with arbitrary current JS. Keep optional sound and music independent.

### Interaction and progression

**B6 · High · A message covers a live purchase.** At 375 × 667, after setup with 60 coins, tap locked Pinto, wait 0.2 s, tap Bow twice 0.2 s apart, rotate to 667 × 375 and wait 0.4 s. “Pinto joins you at 30 stars” now hides the button labels. Tap the message at (375,274). The bow equips and the balance falls to zero. Turn B3. This spends earned coins only.

- `js/screens.js:1152–1175,2924–2953,3052–3075`, `js/main.js:94–110,344–356`. Suspend unrelated notices while a confirmation is visible. Never allow a tap through an obscured purchase control. Restart the visible confirmation delay after a layout change.

**B7 · Medium · Old stickers relock. Regression.** Load a pre-v35 profile with only level 25 starred. The old Chapter done check returned true. In v35 it returns false. Repeat with only the first ten chapter finales and both chapter stickers relock. Notes and portraits remain. Compare `084be6d:js/album.js:236–243` with `js/album.js:238–245,419–444`. Migrate legacy sticker entitlements once and preserve them in backups. Keep the new all-25 rule for statistics and new awards. An unversioned old code may require a one-time compatibility choice.

**B8 · Medium · All-complete Home hides an unfinished replay. Regression.** With every level starred, make two moves on 1500, Pause → Home and relaunch. Choose a level opens chapter 1. Where I am from chapter 60 also returns to 1. Manually selecting 1500 restores step two. The spot still exists. Progress A3–D3 shows the same-session path before relaunch.

- `js/screens.js:98,995–1002,1023–1024,2044,2085–2087`, `js/core.js:844`. Prefer Continue level 1500 when a replay exists, keep Choose a level alongside it and anchor the chapter shortcut to that spot or the last viewed chapter.

**B9 · Medium · A replay can still charge for an identical lesson.** Win 1, replay, Pause → Show me again. With the free three-step finger visible, tap Hint and the bed. The identical three steps remain, Hints drop 3 → 2 and `usedPowerup` becomes true. The first-win flow is fixed. Separately, on level 2 after a one-right detour request free help and follow up, left, left, up about 150 ms apart. The requested seven-step route clears after four, leaving three. It can be requested again.

- `js/play.js:133–134,211–233,1000–1029,1155–1163`, `js/screens.js:2564–2576,2917`. Track an explicitly requested free guide independently of automatic teaching. Keep it until deviation, dismissal or completion. Disable duplicate paid guidance while that path is valid.

**B10 · Medium · Sticker labels and pager share taps.** At 667 × 375 with all eight twists met, open Album → Stickers, wait for reveals, tap (410,265) on “10 chapters”. Page advances. Sticker spans y=186–280 and the overlaid next button starts at 257. Turn A4. `js/album.js:323–341,404–452`, `js/art.js:153–169`. Reserve the full pager hit height first. Put the twist strip on its own page when one row cannot fit.

**B11 · Medium · Quick preview still hides furniture.** At 430 × 932 with motion on, enter Bedroom, Decorate, open Cat bed after 0.3 s and select Cardboard box 0.3 s later. At +0.25 s Bean obscures the placement while the second tap is already invited. Waiting clears the view. A settled kitchen table was visible. Sideways the room shrinks to a thumbnail. Bean A3–B3, Turn B4. `js/room.js:1141–1156,1378–1384,2345–2358,2537–2545,2632,2712–2726`. Temporarily fade the overlapping pet or provide a clear inset preview, then restore on cancel.

**B12 · Low · Prompt Home sometimes consumes the first tap.** With Calm off finish level 1, rotate immediately, tap (330,250) on Home 0.1 s later. The hidden win gets skipped and the game remains sideways. The second tap works. `js/main.js:37–42,94–99,165–187`, `js/screens.js:2401–2417,2774`. Let the visible prompt own input. Pause hidden reward time and sounds or route Home through the normal result exit, including a pending note.

**B13 · Low · Timer preference looks ignored.** Follow the timed level 3 sequence above. `js/play.js:277–303,452`, `js/screens.js:3032–3036`. Label the setting “Timer for new games” and mark a timed Continue. Keep existing attempts intact.

### Bean and music

**B14 · Medium · A moving cat can steal a prop tap.** December 16, 375 × 667, fresh Bedroom with cardboard bed and yarn, normal motion. Tap the shelf at (105,242). About 1.70 s later press the exposed sunbeam at (175,446), hold 0.167 s and lift without moving. At down the top target was sun and no cat zone claimed it. At up the moving body won, `pet.pets` rose to 1 and the destination never changed to sun. Timing depends on the starting pose.

- `js/screens.js:614–642,653–671`, `js/main.js:94–109`, `js/room.js:1910–1920,2415–2423`. Bind the original eligible prop ID on down, just as cat strokes bind to Bean. On release verify the scene and prop still exist. Clear on drag, cancel, resize or overlay.

**B15 · Medium · A rejected recording can leave silence.** Stub a recording’s `play()` to reject while paused without a media error. Pick Hot Springs Town. After 75 ticks, playingTrack was 5, the element was paused, songId was −1 and no fallback was armed. A real error event instead started track 0, but the heading still named the recording. A later touch after 21 seconds recovered it in the stub. `js/core.js:1495–1539,1569`. Handle rejection for the still-selected player. Distinguish a touch-required retry from a failed file. Indicate the actual fallback and clear it on playing. Ignore intentional switch or hide cancellations.

**B16 · Low · Invalid local track yields three answers.** Inject numeric track 99 in an otherwise valid local save. Settings says “Music: m_99”, the synth selects 0, and export/reimport selects 16. Valid IDs passed. `js/core.js:559–574,809,1479–1482,1495–1498`. Share one integer membership check across local load, code import and picker. Use a boot-safe list of valid IDs because the initial save loads before the song table.

## 3 · Additional end-to-end checks

| Area | Observed behavior |
|---|---|
| First use and storage | Untouched fresh hide/pagehide made zero keys. Entered Puddle, tapped Start, dismissed the December gift and rebooted to Home with name and 2026 gift flag intact. Denied reads opened Home with a persistent recovery notice. Denied writes allowed play and an in-memory code at 85, with a sticky warning. A persistent local save cannot be promised in either case. |
| Restore and concurrency | Normal and Daily spots on the same level reloaded at one and two steps respectively. Codes omitted the spots. A corrupt primary recovered 88 and retained the damaged text. Restoring an older backup advanced revision and kept the replaced game in `.good`. Track 14 survived confirmation and reboot. A win arriving during restore refreshed the comparison to 3 versus 0 and required fresh confirmation. Queued tracks 12 then 13 plus hide left 13 after callbacks drained. |
| Worker | All 33 paths exist. Simulated a v34 store, redirected JS, failed required put, missing WAVs, successful install, activation and offline fetches. A put failure left 32 staged files but the prior store intact. Successful activation migrated an old recording, preserved another app’s cache and served all 33 cached requests offline in the complete run. Cached suffix and open-ended ranges returned 206, past-end and reversed ranges 416. A slow asset used the cached response at the stubbed three-second deadline. |
| Rotation and helpers | A held level 2 drag was cancelled on resize. One step and one Undo remained. The clock held 74.8 through two seconds sideways, then reached 74.3 after 0.5 s upright. Manual Pause survived the round trip. Sideways Show me again waited for portrait. Rotating with a finger down on paid Peek cancelled the press. A fresh upright confirmation spent 10 once and nearly 4.8 s remained after six seconds sideways. Paw froze on step one with its supply intact and finished at step three with one debit. The old 501 up/right/left trap recovered the second step for free. |
| Shopping and goals | Confirmed Bow then box at 351 → 291 → 191, equipped and placed. First nap then cost 20. A normal My cat Buy stayed actionable sideways and the bow equipped once through rotation. An in-game Buy stayed behind the prompt until upright. The difference follows the board-only guard in `js/play.js:58–75`. |
| Music | Tapped all 17 choices through the picker, checked local reload, code decode and hide/show on each. Retro 0–4, Recorded 5–10 and Cozy 11–16 stayed distinct. The six new arrangements scheduled through the loop boundary at 48/64/64/64/64/64 steps respectively. No invalid scheduled starts were observed. Hide cleared the synth bus and pending sources or paused the recording. Show resumed the selected track. Off retained the last ID and Done returned to Settings. All 20 named audio files exist. Bean A2–C2, Turn B2. |
| Living Bean | Pointer events at sampled head, nose, belly, paw and tail coordinates produced the matching reactions across Home, My cat and Room with Calm both ways, 30 combinations. A seeded 95 s Home scheduler run gave the same mood/action sequence at 30/60/120 Hz, two invitations and sleep. A nose tap woke Bean. Seven close room taps unlocked the real-Bean frame once. A waiting present opened once without recording a pet. Yarn, shelf, sill and tree accepted invitations. A stroke starting on Bean stayed petting off-body. An empty-space drag across Bean stayed feather play and pointercancel released it. See B14 for the reverse tap case. |
| Layout and performance | Minimum cells across all levels were 51 at 375 × 667, 64 at 430 × 932 and 26 at 320 × 480. A 3× 430 × 932 full-save probe with readback gave median / p95 ms of 16.3 / 16.5 on 1500, 31.6 / 31.8 in Bedroom, 16.0 / 16.5 in My cat and 21.7 / 21.8 in Levels. Forty fixed-time samples after 15 warmups per scene. Readback forces synchronization. Profile Room on hardware before drawing conclusions about frame rate. |

## 4 · Further improvements ranked for relaxed play

These follow the fixes above. Effort is approximate, including a focused retest. S is a few hours, M one to two days, L several days or more.

| Rank | Impact / effort | Player benefit and acceptance check |
|---|---|---|
| 1 | High / S | **Offer Calm and Color shapes from Pause.** A player who struggles with 709 should be able to see the new symbols immediately, keep the same board and leave the timer paused. Use a second settings page if needed. |
| 2 | High / M | **Make help available without a purchase decision.** Offer a free, optional first nudge after repeated Undo on an unfamiliar rule. Point to a useful bed, leave the move to the player and preserve Perfect eligibility. Keep it quiet after dismissal. A paid Hint costs more than a normal first win. |
| 3 | High / M | **Make returning predictable.** Put the level, steps and clock state on Continue. Give a saved Daily its own small resume marker. Show a persistent local save status and verified offline readiness in Settings. Test one interrupted board of each kind and a full phone. |
| 4 | High for affected players / L | **Make the canvas operable without precision dragging.** Start with semantic navigation and modal focus, then selectable beds with spoken color, shape, remaining cats and legal directions. Test a complete level, Undo and dismissal with VoiceOver. Preserve immediate drag play. |
| 5 | Medium / S | **Give music a quiet default option.** Offer a lower music level independent of effects, mark recordings that need a first download and keep the six Cozy pieces usable offline. Check the selection, actual playback and saved state agree. |
| 6 | Medium / M | **Make short sessions easy to find.** Add an optional short, familiar replay filter in Levels using completed boards and their step counts. Leave the full catalog open. Keep notes independent of mastery chests and the gift week forgiving of missed days. |
| 7 | Medium / M | **Measure idle battery cost.** Profile Home and Bedroom after the nap, during feather play and behind cards. Reduce idle redraws only where gaze, breathing and finger response remain smooth. Check a 60 Hz and a 120 Hz phone. |

### Quick wins

| Estimate | Change | Verify |
|---|---|---|
| 15 min | Label Timer as applying to new games. | Resume timed level 3 after switching it off. |
| 20 min | Drop the old locked-cat toast when Buy opens and block tap-through for any covering message. | Repeat Turn B3. Both choices must be visible before any debit. |
| 20 min | Keep the current chapter or saved replay as the destination for Where I am after completion. | Reopen chapter 60 after a full clear. |
| 25 min | Show “60 coins to start” during the first Bow preview. | Confirm the remaining zero is visible before buying. |
| 25 min | Normalize unknown track IDs and say when Lullaby is filling in. | Try ID 99 and a missing recording, then reconnect. |
| 30 min | Add a specific restore error on every unsuccessful confirmation. | Deny storage twice, then free it. Only the final success should remain visible. |

## Coverage and limits

Syntax checks for every game script and the worker passed. `node tools/check.js` passed 6,013 openings. `node tools/check-catanim.js` passed its motion guards, including 249 matching RGBA frames across rates and 10,000 balanced renders. `node tests/selftest.js` passed its standalone worker checks.

Temporary Node 24.15.0 scripts loaded the game in index order including main.js, with seeded randomness, December 16 local time, memory storage and simulated DOM, safe areas and pointer events. I ran the in-frame helpers from `tests/selftest.js` directly. The 39 focused/guide checks and 1,904 screen and game-state cases across seven sizes, empty/full saves and both Calm states returned no failures. The separate bulk replay used the shipped paths and real step and win rules without animation delays. All lengths matched the shipped best values. This does not establish optimality. Extra probes exercised the live pointer listeners, 60 Hz updates, storage events, queued locks and failure injections. Screen smoke tests alone missed the hit-order issues.

Sheets use actual `@napi-rs/canvas` draws at 2× or 3× reduced to logical size. Native input boxes are simulated and hidden on the captured cards. Cache, network, audio nodes, media promises and reload were stubbed. There was no physical iPhone, live Safari install or keyboard, listening test, VoiceOver session or battery measurement. A useful device retest is to interrupt an update, reopen offline, switch between two open copies, rotate through a purchase, then lock and unlock during both Cozy and Recorded playback.
