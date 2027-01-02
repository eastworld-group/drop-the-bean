# Independent review of Drop the Bean 50

I reviewed the revised game at `ff72930` against the published version 49 at `e861a1f`. I did not build these changes. I inspected the actual game scripts, route data and canvas renders, then used synthetic saves in isolated storage. I did not access the player's phone or save. These are my judgments, without a playtest by the intended player.

## Save safety

**I found no remaining blocker for the forward update in the cases I exercised.** I tested two extra interrupted games with a simulated IndexedDB mirror, 79 previous chapter notes and 79 claimed chests. In version 49 I played half a level and used Restart. In 50 I used Undo, reopened the game again and finished the original solution.

| Starting level | Stars kept | Moves and Undo steps restored | Starting coins | Coins after winning |
|---|---:|---:|---:|---:|
| 1,987, a revised board | 5,921 | 14 | 5,736 | 5,761 |
| 2,000, a golden finale | 5,960 | 27 | 5,736 | 5,886 |

Both wins gave three stars and cleared Continue. The golden finale also offered the chapter 80 note. The combined campaign test log recorded a separate 501-win run ending with 7,500 stars, 25,911 coins and all 100 chapter rewards after reopening. The real-browser update and offline checks belong to integration.

I also checked which earlier findings still apply. The latest revision kept the save logic and the same 15 revised boards from my review at `a128f09`.

- At level 1,230 I played 22 moves on version 49 with 3,650 stars and 5,736 coins. I opened 50, 49 and 50 in turn, saving a setting each time. The complete serialized attempt stayed identical, including all 22 Undo steps. Stars and coins stayed unchanged.
- For each of the 15 revised boards I played halfway in 49, restarted, loaded 50 and used Undo. All recovered their original layout, move count and full pre-Restart Undo stack. Each old solution finished for three stars, awarded the expected coins and cleared Continue. Level 1,875 recovered all 23 moves.
- I reproduced the original backup problem with chapter 100 data. Version 49 accepted an export and silently lost later metadata. The revised format-3 export was rejected by the shipped 49 reader, preventing a partial import. The on-device save key stays the same.

**Rollback hazard** — Do not redeploy 49 once players have earned chapter 89–100 rewards. Fix release problems with a build that understands all 100 chapters.

I saved a synthetic chapter 100 record with three stars at level 2,500, 1,234 coins, a note, a chest receipt, a portrait and Paw help. I then ran the shipped 49 writer against that storage. After winning level 1 and returning Home, the primary and both local spares had dropped the chapter 100 fields. After winning level 2 and reopening 50, the level 2,500 stars and 1,284 coins survived. The later note, chest receipt, portrait and Paw help did not. This test used local storage without an IndexedDB mirror. The export fix protects backup imports. An old app writing directly to the same device remains a risk.

## Home and new chapters

I sampled the Home yarn action at eight points over 3.2 seconds with level 2,000 ready. Bean's gaze shifts before the paw lifts, the paw meets the pink yarn, and the head stays low as the ball rolls back. On the pale pink cushion the ball is easiest to see near the outside of its roll. The Play label and level number remained clear. In a separate pose check, the ear and eyes moved before the head during the listening gesture. The head settled by 1.5 seconds and Calm suppressed the gesture.

I examined every stored route for the new chapters. The average number of times a solution switches beds rises from 9.59 to 9.82 to 10.81 across the three new hundreds. The previous last hundred averaged 11.29. The increase now comes from more decisions as well as more slides. The 33 short puzzles featuring bunks, arrows, creaky floors or yarn give the player a change of pace.

| Category | Score out of 10 | Reason |
|---|---:|---|
| Fun | 8.6 | Moving one bed aside and coming back for it gives the longer puzzles a satisfying payoff. The short yarn puzzles break up the routine. |
| Variety | 8.5 | I counted 13 bunk boards, seven with arrows, seven with creaky floors and six with yarn. Gates remain common, appearing on 152 of the 300 boards. |
| Clarity | 8.6 | The rail at 2,201 and the arrow at 2,493 read clearly. The ladder and key sharing one small bed at 2,414 take a closer look. |
| Fairness | 9.2 | Multiple opening beds can lead to an optimal win. The shorter special boards let players revisit risky rules without a long run back. Simulations cannot predict every player's mistakes. |
| Looks | 9.1 | Bean follows the yarn convincingly. The flower and bow-topped heart are distinct, warm rewards in the last chapter. |
| Pacing | 8.7 | Four picture breaks and six or seven short rests per chapter interrupt the longer routes. The pattern does become familiar. |
| Progression | 8.2 | The challenge now builds across all three hundreds. Chapter 89 still eases off considerably from 88, and the final hundred remains slightly gentler than levels 2,101–2,200. |
| Finales | 8.4 | The 53-slide and 51-slide finales give seven colors room to interact. The family bed starts on opposite sides, but both finales use a blue six-cat bed and a lock. A different final obstacle would make them more distinct. |

I inspected 375 × 667 renders of starts at 2,201, 2,204, 2,215, 2,308, 2,367, 2,400, 2,414, 2,448, 2,493 and 2,500, plus picture wins at 2,479 and 2,497. The scores reflect this review of the revised layouts.
