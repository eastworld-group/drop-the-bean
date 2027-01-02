# Drop the Bean 50

This release was rebuilt from the published version 49 (`e861a1f`) in the cloud. The unfinished Mac worktrees and design brief were unavailable. The 12 new notes were approved before release. The first 88 notes are unchanged.

## Game changes

- Added chapters 89–100 to Home, the level list, Album, the chapter selector and completion checks. The golden finales at 2,400 and 2,500 pay the existing double first-win reward. All 100 chapters together are worth 7,500 stars.
- Kept the flat cat design. On Home, Bean tracks the yarn with her eyes before turning her head. Her ribs and chin rise at slightly different times, her tail has a softer rhythm and she sometimes pricks an ear during a long pause. Calm stays still. The walking rig, outfits, sounds, prices and controls are unchanged.
- The 15 edited layouts keep the old route available for an unfinished attempt. New attempts use the current layout. Made the save warning fit a 320-pixel screen.
- Kept the same device storage key, writer and locking scheme. The shipped 49 reader could accept a later backup and silently drop a chapter 100 note and chest. Backups with progress beyond the old catalog now use format 3. Old codes still open in version 50.

## Save and update evidence

Level 1,875 reproduced the need for the Continue fix. After 23 slides on the old board, the new layout could discard the entire Undo history. Version 50 now recognizes an attempt created before the change and attaches the exact previous map before validating it. This includes Restart history. See [the independent review](REVIEW-50.md) for the older-app write hazard. Keep the version 49 tag for reference. Fix forward after release.

The local HTTPS update tests used clean Chromium profiles, real service workers and synthetic version 49 saves with 5,736 coins each. No personal saves were used.

| Level | Stars before update | Slides and Undo entries restored | Result |
|---|---:|---:|---|
| 1,230 | 3,650 | 22 | Three-star win and offline reopen |
| 1,987 | 5,921 | 14 | Won on the old layout and replayed the new one offline |
| 2,000 | 5,960 | 27 | Golden win, note and chest saved, 2,001 next |

The campaign check also plays 501 consecutive wins from level 2,000. It reopens the save and checks the backup after every chapter, ending with all 7,500 stars, 100 notes, 100 chests and 100 chapter portraits. These checks cannot certify an individual phone. Safari and WebKit were unavailable and the owner approved proceeding with Chromium coverage. No software was installed.

## Assessment

My scores for game integration are 9/10 for clarity and 8/10 for Home motion. The cat is readable on a small screen and keeps her feet planted when she turns. Some gestures still repeat, and a stylized face limits subtle changes in expression. I rate confidence in the forward update 9/10 given the coverage above and the missing Safari check. These are engineering judgments. For puzzle scores and their limits, see the [level builder](LEVELS-50.md), [polish review](POLISH-50.md) and [independent review](REVIEW-50.md).

## Final checks

All 51 test groups passed in the cloud. The five animation groups ran after the last Home edit. The full gameplay, upgrade, browser and picture tests ran again on the final level catalog.

- The 5,222 self-test checks included a win on every board. The solver verified 11,110 legal opening moves. Chapter layouts, difficulty and solution checks passed.
- Tested 200 save sequences, 1,000 mixed interruptions and 500 damaged saves. The midpoint checks covered levels 1–1,800, the old 1,801–2,200 boards and every new board. Upgrade checks included older writers and the previous draft catalog.
- The animation checks covered 1,485 outfit combinations and 7,200 stride renders. The picture suite checked 159 boards. The highest observed warm update and render time across the three test sizes was 3.51 ms on the cloud computer.
- All 100 chapter files matched the two joined data files. The first 1,800 layouts and solutions matched the published bytes. Running the manifest generator twice produced identical files. All 25 pinned game assets matched their recorded digests.

See [the release instructions](HANDOVER.md) for commands and update guidance.
