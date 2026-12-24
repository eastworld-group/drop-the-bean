# Next steps for version 47 (not live yet)

Version 46 is live. This branch joins six pieces of work: saving, clarity, layout, access, level rhythm, keepsakes. Three fresh reviewers scored it: fun and clarity 8.0, bugs and saving 6.5, buttons, text and screens 7.4. Fix the findings below, test, review once more, then publish as HANDOVER.md describes.

## Decisions
- Fix every CONFIRMED finding below unless listed here.
- Updating from 46: players must still get 47 without closing every tab. Keep the automatic takeover, wait longer (about 10 seconds) for pages of the old version, and let pages of 47 and later answer that they are ready and saved before it happens. Closing the old-page gap fully is not possible from the new side; reduce it.
- Moved boards: carry an unfinished v46 board to the new place of that same board using the tools/rhythm.js order, checked, never lost silently.
- Checkpoint a save after each finished drag, joined together so play stays smooth.
- Picture chapter 50: do not change boards. Vary the look of the heart prints (soft colour or pattern) from level to level, and give the finished picture a short clear moment before the win card.
- Very small square windows (320 by 320): keep a friendly message that makes sense, reachable buttons, no zoomable board.
- Pinch zoom of the page stays off because it fights dragging. The Text size setting covers reading. Board squares of 44 or more are accepted where the board has 8 rows.
- Keep it calm: remove words before adding words.

===== rescore-fun completed 
# Drop the Bean v47 — Fun and clarity

**Overall 8.0/10** · Strict pre-launch assessment

| Player | Fun | Clarity | Combined |
|---|---:|---:|---:|
| Stranger, first installation | 8.8 | 8.4 | **8.6** |
| Loyal player, level 1226 | 7.5 | 7.3 | **7.4** |

The opening is genuinely charming. Sliding beds feels purposeful, the cats reward each success, and level 3 hands control to the player at the right moment. Later puzzles retain substance, but their presentation and reward system need refinement.

**Verified:** Played both sizes through level 10 using the game's pointer handlers, with Bean and Frieda. Cleared 101, 1101, 1226 and 1501, recovered from 703, exercised all six helpers, filled the jar, played Daily nap and inspected How to play. Examined rendered PNGs at 390×844 and 320×568. Used solver-assisted routes and simulated returning saves.

### Everything keeping it from 10

Sizes estimate implementation and focused testing. S ≤½ day, M 1–2 days, L 3–5 days.

| Severity | Status | Evidence and exact fix | Size |
|---|---|---|---|
| High | CONFIRMED | **Duplicate Hint charges.** L1226, selecting the same locked bed twice spent 3→2→1 hints for identical nine-step guidance, zero movement. `play.js:1199–1225`. Reuse an active hint free until the board changes. | S |
| High | CONFIRMED | **Visible Undo stops working.** At 320px the gate message removes Undo and Restart hitboxes for two seconds. Tapping x73,y32 failed. `screens.js:3827–31`. Reserve a message lane that never intersects controls. | M |
| Medium | CONFIRMED | **Hint can spend on a different bed.** L1226 selected locked green, received black guidance. `play.js:1186–94`. Preview the substitute and ask before charging, as Helping Paw does. | S |
| Medium | CONFIRMED | **The hidden picture never gets its moment.** Final bed departs over 0.95s, result covers the heart after 0.30s. `core.js:17`, `play.js:581`. Give picture boards a skippable clear-board reveal before results. | M |
| Medium | SUSPECTED | **Chapter 50 may exhaust its surprise.** All 21 picture puzzles among levels 1226–1250 reproduce the same heart silhouette, including six consecutively. `levels-data.js:1229–1253`. Introduce four evolving heart variations and revalidate solutions. | L |
| Medium | CONFIRMED | **Teaching sometimes arrives late.** Chapter 1's note consumes the introduction, so rails first appear on 26 and their explanation on 27. `play.js:165–177`. Keep the note and display one inline rule on the teaching board. | M |
| Medium | CONFIRMED | **Helper label clips.** L151's “Show me again” measures 96.7px in 58.6px of available width at 320px, colliding with Peek. `screens.js:3126–51`. Use “Guide” whenever space is insufficient. | S |
| Medium | CONFIRMED | **Rewards disappear from the summary.** L25 omitted both chest readiness and jar payout behind Navy and chain news. Veteran Daily omitted streak behind jar and roll. `screens.js:3250–64`. Group earned helpers and prioritize unlocks and Daily progress over praise. | M |
| Medium | CONFIRMED | **Jar explanation arrives after payout.** My uninterrupted run reached exactly 100 on L11, then introduced the jar on L12. `fun.js:321–35`. Explain it inline on the first win that earns bonus purrs. | S |
| Medium | CONFIRMED | **Undo retains combo credit.** L5 returned to the identical five-step position with four purrs instead of two. `play.js:319–354`, `fun.js:36`. Snapshot and restore bonus purrs with the board. | S |
| Low | CONFIRMED | **Compact star warning overflows.** L1226 after 20 detour steps, the warning crosses both adjacent controls. `screens.js:2992–3011`. Put “May lose a star” inside the helper confirmation. | S |
| Low | CONFIRMED | **Combo meaning is underexplained.** First win announces x2 without explaining chains or their benefit. `play.js:619–663`, `fun.js:54–85`. Add a short explanation to the jar tip, including consecutive tucks and bonus purrs. | S |
| Low | CONFIRMED | **Repeated praise loses information.** “On a roll!” appeared on seven consecutive wins, L3–9. `play.js:791–93`. Announce at 3, 5, 10 and subsequent milestones, otherwise show the next goal. | S |
| Low | CONFIRMED | **First Daily can repeat the tutorial immediately.** After L1, Daily was identical L1 for +41 coins. `core.js:1240–59`. Offer an alternate introductory puzzle until two suitable boards are available. | M |
| Low | CONFIRMED | **Snooze hides its cost to stars.** The two-star ceiling is disclosed after use. `screens.js:3536–40`, `play.js:752–57`. Add “Maximum 2 stars” beneath the purchase/use button. | S |

**Nag check — PASS.** Five returning-save combinations produced at most one unsolicited card between launch and the next win. Christmas, keepsakes, color shapes and lessons respected that boundary. One minor exception in feel is the save reminder followed by a welcome card after approximately two seconds of usable Home. **Low · CONFIRMED · S** — defer the reminder when a welcome is pending (`main.js:587–597`, `screens.js:858–868`).

**Keep:** forgiving star thresholds, free dead-end recovery and repeat-mistake guidance, optional timer, personal notes, cat names and calm atmosphere.

Only real players can establish whether chapter repetition causes fatigue, whether newcomers discover the star rules independently, and whether the reward rhythm sustains weeks of play. These are design scores, not retention measurements.

No project files edited. Evidence and scratch harness remain in `.shots/`.
===== rescore-bugs completed 
**BUGS AND SAVING — 6.5/10. Hold v47 before updating her phone.**
I reviewed the 84-file diff against `main`, using actual v46 and v47 scripts with headless Canvas, simulated storage, locks, events and worker registration. No project files changed.
**Passed** — All 4,149 self-tests, 1,800 level solutions, 7,286 legal openings and worker checks. My v46 level-1226 fixture retained 3,675 stars, coins, all 145 paid room items, placements, outfits and its unfinished board. The backup restored all earned progress.
Fix sizes are estimated production-code changes. S ≤15 lines, M 16–60, L >60. JavaScript references below are under `js/` unless otherwise indicated.

**Release blockers**
1. **CRITICAL · CONFIRMED** — Full storage during upgrade. Run v46, install v47, reject writes, win 1226, return Home. The old page reloads despite its save warning. Reopening gives 1226 again. `sw.js:208–213`, v46 `main.js:541–549`. Remove forced takeover for legacy clients. Let v46 close naturally. **S**.
2. **CRITICAL · CONFIRMED** — Two-tab storage wipe. Leave B in Settings, win 1226 in A, clear storage, let stale B acquire the recovery lock first. A adopts B's older game. Primary, `.good` and conflict copies all lack the win. `main.js:519–575`, `core.js:1022–1035`. Preserve both live snapshots and compare pre-wipe revisions before adoption. **L**.
3. **HIGH · CONFIRMED mixed-build failure, SUSPECTED phone timing** — Deliver v46 HTML through `core.js`, then v47 scripts after takeover. `KEEPSAKES` fails. Switching after `screens.js` gives undefined `welcomePending`, with no old-page watchdog. `sw.js:208–228`, `main.js:467`. Keep each client on its original release until navigation. **M**.
4. **HIGH · CONFIRMED** — Kill without lifecycle events after two ordinary slides on 1226. Reopening loses both moves. Pagehide preserved both in the control run. `play.js:366–380,1453–1457`, `main.js:124–153`. Checkpoint completed drags and interrupted drags, coalescing writes without delaying inventory transactions. **M**.
5. **HIGH · CONFIRMED** — Upgrade a moved v46 board, e.g. 179 or 180. Continue disappears. All 447 reordered slots are affected by the version rule. Old bytes survive but have no playable recovery path. `play.js:360–362`, `core.js:639–659`. Migrate by original board identity using the inverse `tools/rhythm.js` permutation, validate and retain the original. **L**.
6. **HIGH · CONFIRMED** — Open two tabs, explicitly restore an empty backup in A, deliver the storage event to B. B silently reinstates its 3,675-star game. `core.js:835–841,891`, `main.js:533–546`. Persist an explicit restore generation so other tabs honor intentional replacements. **M**.
7. **HIGH · CONFIRMED** — Create conflicting saves, fill storage, reopen at 390×844. Both choices fail to save and touch users have no exit to backup. `screens.js:1856–1863,1872–1893`. Always expose Decide later and an export action, retaining every conflict. **M**.

**Saving and recovery**
8. **MEDIUM · CONFIRMED** — Leave B on Name and saving, win in A, type “Alexandria” in B. Ten conflict records consumed 294,548 characters. `main.js:180`, `core.js:875–895`. Merge player-name edits independently and consolidate successive snapshots from one branch. **M**.
9. **MEDIUM · CONFIRMED** — Two tabs independently make the same first move on 1226. A conflict appears despite identical gameplay because random cat seeds differ. `play.js:235,322`, `core.js:822–832`. Exclude cosmetic seeds from progress comparisons. **S**.
10. **MEDIUM · CONFIRMED** — Give conflict copies identical stars, coins and board counts but different names or room arrangements. The choice labels are indistinguishable. `screens.js:1880–1887`. Show distinguishing differences, revision and player name before destructive selection. **M**.
11. **MEDIUM · CONFIRMED** — Keep the current branch against a distinct recovery copy holding best chain 8 and 999 seconds. Both records revert to zero. `screens.js:1811–1838,1848`. Apply maximum personal records to every selectable branch before publishing. **S**.
12. **MEDIUM · CONFIRMED** — Delay the restore lock, confirm an empty backup, press Escape, release the lock. The dismissed restore still replaces 3,675 stars with zero. `access.js:20–38`, `core.js:989–1003`. Block Back while committing or invalidate the dismissed operation. **S**.
13. **MEDIUM · CONFIRMED** — Leave a malformed `.conflict.*` record, then request an update. Four Home checks produced four redundant primary writes and no reload or recovery prompt. `screens.js:1840`, `main.js:605–623`. Quarantine damaged records, explain recovery and back off retries. **M**.
14. **MEDIUM · CONFIRMED** — Clear storage silently during active play. After ten seconds nothing was recreated. An explicit storage event successfully recovered the game. `main.js:562–578`. Add a low-frequency foreground check and restore verified live progress under lock. **M**.
15. **LOW · CONFIRMED** — Clear storage with a custom room photo loaded. Progress recovers, the JPEG key remains missing and the next launch loses the photo. `room.js:286–304,337–340`. Retain its validated thumbnail for opt-in recovery. **S**.
16. **LOW · CONFIRMED** — Buy Hint number 1,000, export and restore. Only 999 remain. `screens.js:2045–2048`, `core.js:1159`. Match import limits to valid purchasing limits. **S**.

**Gameplay, input and offline reliability**
17. **MEDIUM · CONFIRMED** — On replay level 4, request Hint twice for bed 0 without moving. Identical guidance charged twice, inventory 3→2→1. `play.js:1209–1213,1362–1372`. Reuse the active paid guide until the board changes. **S**.
18. **MEDIUM · CONFIRMED** — Use Peek on v46 level 76 and upgrade immediately. Inventory decreases but remaining Peek disappears. v46 `play.js:298–310,1268`; v47 `play.js:396`. The old format lacks remaining time. Let the old session finish before activation and document this limitation. **S**.
19. **MEDIUM · CONFIRMED** — Use v47 Peek, wait six seconds, kill without pagehide, resume. Another five seconds are available without payment. `play.js:691,1381–1382`. Persist expiration or checkpoint consumed time, preserving legitimate pauses. **M**.
20. **MEDIUM · CONFIRMED** — Level 501, bed 2 up/right, then left and 31 down/up cycles in one held drag. Rescue returns to step 0 despite a solver-verified step 2 in Undo. `play.js:578,1252–1277`. Search the union of pending and undo snapshots newest-first. **S**.
21. **MEDIUM · CONFIRMED** — Level 4, bed 1 left/right/up, bed 0 down, undo four times, repeat four times, finish slowly. Eight purrs versus four in the control. `fun.js:36,59`, `play.js:319–354`. Include earned combo bonuses in reversible snapshots. **S**.
22. **MEDIUM · CONFIRMED** — Remove both cached copies of `kitchen-things.js` offline. Home dismisses startup failure, then Kitchen bowl picker throws `THINGS[id] is not a function`. `index.html:75–83`, `room.js:1138`. Require successful module registration before clearing startup failure. **M**.
23. **LOW · CONFIRMED** — Hide during startup for 12 seconds or simulate 3 Hz. A healthy game displays the connection error until opening finishes. `index.html:77`, `main.js:271–275,416,435`. Count visible startup time and acknowledge successful rendering earlier. **S**.
24. **LOW · CONFIRMED** — Level 1 at 390×844, drag from the empty square at row 2 column 2. The bed above moves from 43 pixels away. `play.js:1417–1429`. Cap assistance at approximately 12 pixels and reject empty-cell centers. **S**.
25. **LOW · CONFIRMED** — At 375×640, open backup codes, paste, blur and press Escape. Backup closes and reopening clears the paste. `access.js:44`, `screens.js:1945`. Share the same codes-only layout predicate. **S**.

**Performance and remaining uncertainty**
26. **MEDIUM · CONFIRMED headless cost, SUSPECTED phone impact** — Cold 1226 rendering at DPR3 had 232 ms p95 across 30 forced cache misses. Individual bed preparation took 16–53 ms. `art.js:2591–2655,2763–2779`. Split mask generation into bounded idle work. **L**.
27. **LOW · CONFIRMED** — Resize Home through 100 distinct heights. `roomPaint` grew from 2 to 202 entries. `room.js:133–142`. Bound gradient caches or invalidate size-dependent entries on resize. **S**.
Warm 1226 rendering p95 was 2.64 ms versus v46's 3.26 ms. Access synchronization measured 0.0005 ms steady and 0.040 ms rebuilding. Bed caches stayed bounded. Native memory grew similarly on both versions under Node Canvas, so a phone leak remains unproven.
Clock rollback, second-finger rejection, rotation cancellation, repeated Bell/Swipe/Peek/Snooze, interrupted Helping Paw, normal rescue and single-cache-file recovery passed. Only real-phone testing can settle WebKit eviction, actual worker takeover timing, sustained memory pressure, native accessibility overhead and touch latency.
**Before installing on her phone, preserve and independently verify her v46 BEAN code, finish the current board, and fix findings 1–7.**
===== rescore-ui completed 
**Drop the Bean v47 — 7.4/10.** Beautiful, warm and unusually thoughtful about accessibility. I would fix the high-severity issues before launch.
[View the 12-picture evidence sheet](.shots/ui-problems.png)
I inspected 445 rendered views across all eight requested sizes, both text settings, both shape settings and the specified insets. I also measured all 1,800 board layouts and completed level 718 by keyboard in 63 steps.
The real game ran through the Node canvas headless runner. Chromium was sandbox-blocked. Native fields were approximated visually, with DOM behavior tested separately.
**All findings below are CONFIRMED unless marked SUSPECTED.** S = up to half a day, M = 1–2 days, L = 3–5 days. File references are under `js/` unless specified.
**High severity**
1. **M · Indistinguishable saves.** A, `screens.js:1872–1912`. Different cleared levels produce identical summaries. Show progress differences, possessions and open boards before confirming replacement.
2. **M · Stale timed-board control.** E, `access.js:289,307–315`. Two stars at 1:25 still exposed three at 1:29, and activation failed. Use stable IDs, refresh elapsed seconds and announce star thresholds.
3. **M · Invisible keyboard actions.** `access.js:214–235,247–249`, `index.html:49–55`. Describe, directions and paging are transparent rectangles over unrelated artwork. Provide a visible, labelled keyboard toolbar with 48px targets.
4. **M · Peek consumes a charge silently.** `play.js:1376–1383`, `access.js:93–113`. Four blankets revealed on level 718 without an announcement. Announce revealed colours and coordinates immediately.
5. **L · Square-screen play fails.** G–H, `play.js:69–80`. 1,341 levels demand rotation, which cannot help a square window. The other 459 have undersized cells. Implement compact, zoomable play with lessons outside the board.
6. **M · Four-digit levels become indistinguishable.** B, `screens.js:1363–1374,1424`. Perfect paws obscure final digits at 320px XL. Move stamps below the number and include Perfect in accessible names.
7. **M · Undersized board targets.** `play.js:69–80`, `screens.js:3101`, `fun.js:259`. Cells reach 46px on 1,591 levels at 320×568 and 44px on 1,179 landscape levels. Reclaim margins or provide enlarged selection controls.
8. **M · Magnification disabled.** `index.html:5,18,23`, `main.js:18`. Remove zoom restrictions and allow pinch zoom while preserving single-finger dragging.
**Medium severity**
9. **S · Counter collision.** D, `screens.js:3002–3011`. At 101 steps the text crosses into stars. Use compact `101/111` with separate star space.
10. **S · Statistics overlap.** C, `album.js:390–404`. Counts and time collide because measurement uses 13px. Measure the actual font and switch to one column when necessary.
11. **S · Messages conceal controls.** F, `screens.js:3808–3831`. Jar feedback covers Undo, restart, stars and board edges. Reserve a message lane or show progress beside the jar.
12. **M · Home hides Play.** I, `screens.js:130–153`. At 320×320 tabs cut through Bean’s name with no visible scroll hint. Pin Play and indicate overflow.
13. **M · Decoration preview unusable.** J, `room.js:3580–3583,3874–3879`. The picker hides the bed. Window view and sill share the same 48px rectangle. Collapse the picker for preview and separate spot selection.
14. **M · Shop loses all selectable items.** K, `screens.js:2423–2436`, `access.js:243–249`. At 264px scroll, no item qualifies and More items is offscreen. Fit one complete row, snap scrolling and correct focus coordinates.
15. **S · Clipped actions.** L, `screens.js:3380–3402`. Resume obscures Show me again, whose remaining fragment is inert. Snap scrollable cards to complete rows.
16. **S · Duplicate cancellation.** `access.js:258–259`, `screens.js:1892`. Three-save comparison exposes two Decide later buttons, one at y=−11. Always draw and expose exactly one.
17. **S · Misleading helper focus.** `access.js:257–275`, `main.js:111–114`. Pause during Hint only cancels aiming. Expose only valid targets, Describe and Cancel, then focus the first target.
18. **M · Board narration overload.** `access.js:93–113,153–158,173–174`. Level 718 describes 48 cells in one announcement. Add row navigation, announce lock/gate changes and speak Paw route directions.
19. **S · Focus restoration breaks.** `access.js:319,333–357`. Changing music then returning focuses the hidden heading instead of Music. Keep stable control IDs independent of displayed values.
20. **S · Page changes lack announcements.** `access.js:323–325,363–367`. How to play changes non-live text. Announce the new page, title and instructions, including album and chapter changes.
21. **M · Form reading order.** `index.html:59–66`. Start playing precedes the name field, Restore precedes pasted text. Interleave native inputs with their related actions.
22. **S · Back inconsistency.** `access.js:44`, `screens.js:1945`. At 360×640 Escape leaves Backup while its arrow hides the code. Share the same 654px/wide-screen condition.
23. **S · Weak contrast.** `art.js:47–49,3007`, `core.js:71`, `index.html:27,36`. Star fills differ by 1.13:1, green counts reach 4.42:1 and field borders 2.14–2.36:1. Use hollow/solid stars, darker outlines and navy counts.
24. **M · Missing accessible information.** `access.js:166–203`. Timed wins omit remaining time, lessons diverge from the canvas, and download, preview, backup and several stats states are missing. Generate both presentations from shared text and state.
**Low severity**
25. **S · Truncated personal detail.** `album.js:376`. “Finished with…” loses even Bean at 320px XL. Put the cat’s name first or on its own line.
26. **S · Crowded labels.** B, `screens.js:1391–1395`, `art.js:180–183`. Add 8px around the chapter menu icon and enlarge fixed 22px helper badges for three-digit counts.
27. **S · Wording and names.** `access.js:194–200`, `core.js:288,1368,1389`. Fix “1 levels/1 cats/1 gifts,” distinguish duplicate custom names by coat, number both Window Seat chapters and say “Tap Swipe” instead of “Tap the paw.”
28. **S · SUSPECTED copy/paste interference.** `main.js:19`, `index.html:20`. Exempt text fields from context-menu suppression and restore native touch callouts.
**What works well:** conventional canvas buttons met 48px in the sampled screens. Colour shapes are clear at ordinary sizes, landscape is playable, Calm motion genuinely reduces movement, and the English is affectionate and generally well edited. Tablet layouts are spacious.
**Real-phone checks remain** for VoiceOver/TalkBack speech and touch exploration, system Back, keyboard obstruction, clipboard menus, physical finger accuracy and actual display contrast. No project files were edited. Only the requested contact sheet remains from my review.
