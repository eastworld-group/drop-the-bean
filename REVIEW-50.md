# Independent review of Drop the Bean 50

I reviewed the cloud reconstruction through commit `a128f09` against the published `e861a1f`. I did not build these changes. I used the actual game scripts with simulated device storage and sampled the canvas at 375 × 667. I used no personal save data. These are my judgments, without a playtest by the intended player.

## Save safety

**Forward update** — No remaining blocker found in the cases I exercised.

- On level 1,230 I played 22 moves on version 49 with 3,650 stars and 5,736 coins. I then opened 50, 49 and 50 in turn, saving a setting each time. The complete serialized attempt stayed identical, including all 22 Undo steps. Stars and coins stayed unchanged.
- Comparing the two catalogs found exactly 15 edited boards. For each one I played halfway in 49, tapped Restart through the game's own function, loaded 50 and used Undo. Every one recovered its original layout, move count and full pre-Restart Undo stack. Each old solution then finished for three stars, awarded the expected coins and cleared Continue. Level 1,875 recovered all 23 moves.
- I reproduced a real import problem before the backup fix. Version 49 accepted a newer backup and lost chapter 100 metadata. The corrected format-3 export was rejected by the shipped 49 reader. That prevents a partial restore. No new on-device save key is needed.

**Rollback hazard** — Do not redeploy 49 over a site where players have earned chapter 89–100 rewards. Fix release problems with an updated build that understands the full 100 chapters.

I saved a synthetic chapter 100 record with three stars at level 2,500, 1,234 coins, a note, a chest receipt, a portrait and Paw help. I then ran the shipped 49 writer against that storage. After winning level 1 and returning Home, the primary and both local spares had dropped the chapter 100 reward fields. After winning level 2 and reopening 50, the level 2,500 stars and 1,284 coins survived. The later note, chest receipt, portrait and Paw help did not. This test used local storage without an IndexedDB mirror. The backup fix protects code imports, but an old app writing directly to the same device remains a risk. This is a rollback constraint after new rewards are earned. The forward update at level 1,230 passed.

## New chapters

| Category | Score out of 10 | Reason |
|---|---:|---|
| Fun | 8.2 | Freeing one bed to make room for another feels satisfying. Several chapters lean heavily on one familiar trick. |
| Variety | 7.7 | The pictures, bed shapes and chapter themes vary. Across 300 new boards I counted only five bunk puzzles, one arrow board, one creaky board and no yarn. |
| Clarity | 8.6 | The opener has a readable cluster of gray cats and a clear rail. The corner icons for locks and rails are small on dense boards. |
| Fairness | 9.1 | The lighter start and frequent short puzzles make recovery easier. The change to level 2,414 removes a risky yarn setup. |
| Looks | 9.0 | The flower, sleeping cat, sun and heart reveals in chapter 100 are distinct and easy to read. The small heart with a bow is a warm final picture. |
| Pacing | 8.4 | Four picture breaks per chapter and shorter puzzles give regular pauses. Their regular spacing becomes predictable. |
| Progression | 6.9 | The late-game reset is pronounced. Stored solutions averaged 11.3 bed changes in chapter 88, 9.4 in chapter 89 and 10.1 in chapter 100. The last stretch remains easier than the prior ending. |
| Finales | 8.3 | The pale six-cat family bed anchors each golden finale. Blankets in 2,400 and a lock in 2,500 ask different questions. Both use all seven colors. |

I inspected rendered starts for levels 1,875, 2,201, 2,204, 2,333, 2,400 and 2,500, and rendered wins at 2,479, 2,485, 2,491 and 2,497. The full release suite and real-browser checks are separate from this review.
