# Version 50 review of levels 1801–2200

I rebuilt this pass from the published version 49 at `e861a1f`. The Mac edits were unavailable. The review covers the original 400 late boards only. It uses the repository's solver and seeded players. It does not measure how a human feels about the changes.

## What changed

I changed cat locations on 15 boards and updated nine shortest solutions. Bed positions, rules, walls, pictures and optimal slide counts stayed the same. All 15 have at least two distinct beds that can begin a shortest win. The existing clock formula shortened three timers because the saved routes switch beds less often. Level 2073 went from 80 to 70 seconds, 2118 from 105 to 100, and 2138 from 115 to 110.

I looked for long waits between tucks, poor recovery after wrong turns, and chapter endings where the three-slide player rarely earned three stars. The goal was to reward a player who finds a way back into the puzzle. The short breaks at 1934, 1983 and 1987 became more forgiving. On finale 2125 three beds can now start a shortest win, up from two. The seven-color season endings at 2000 and 2200 remain untouched.

The table uses column letters and row numbers from the top left. A double arrow swaps two cats. Detours counts three-star results in 50 games with occasional wrong turns. Critic counts three-star results in 12 games with a three-slide lookahead. Timeouts use that same group of 12. Gap is the longest wait for a tuck in 100 nearest and detour games. Close counts cats in the final run of the stored solution.

| Level | Cat move | Detours | Critic | Timeouts | Gap | Close |
|---:|:---|---:|---:|---:|---:|---:|
| 1875 | E3→C3 | 49 → 48 | 0 → 4 | 0 | 11 → 10 | 2 |
| 1899 | A6→B7 | 25 → 35 | 11 | 0 | 10 | 2 → 3 |
| 1934 | D5→E5 | 30 → 46 | 0 → 11 | 0 | 9 | 3 |
| 1950 | D6→D2 | 36 → 44 | 0 → 8 | 0 | 10 → 9 | 2 |
| 1953 | C1↔F5 | 36 → 50 | 7 | 0 | 14 → 9 | 3 |
| 1983 | A6→B6 | 28 → 43 | 1 → 2 | 0 | 8 | 2 |
| 1987 | D3→E2 | 27 → 37 | 0 | 0 | 11 | 4 |
| 2048 | C8→C7 | 30 → 35 | 5 → 12 | 0 | 11 | 3 |
| 2051 | D6→F6 | 28 → 38 | 7 → 11 | 0 | 9 → 8 | 3 |
| 2073 | C4↔C5 | 35 → 46 | 9 | 0 | 13 → 10 | 2 → 3 |
| 2110 | F3→D4 | 27 → 38 | 1 | 0 | 11 | 2 |
| 2118 | A4→E6 | 33 → 43 | 5 → 9 | 0 | 13 → 10 | 3 |
| 2125 | C7→C5 | 30 → 49 | 6 → 10 | 0 | 10 | 2 |
| 2138 | B3→D7 | 30 → 47 | 1 → 4 | 0 | 12 → 11 | 2 |
| 2152 | A5→F5 | 29 → 40 | 0 | 1 → 0 | 10 | 3 → 2 |

## Tradeoffs and progression

The new chapter 75 finale lost one detour three-star result but shortens the worst gap and gives the critic four three-star wins. At 1950 one opening tuck remains available instead of two. The final run at 2152 falls from three cats to two. The route needs less empty positioning, the critic finishes all twelve trials and the detour player gets eleven more three-star results. The old protected puzzle at 1993 still times out in all twelve critic trials.

Across the four successive hundreds, mean difficulty rises from 123.39 to 134.11, 142.48 and 152.19. The shortest routes retain their lengths. The change from chapter 81 to 82 is still slight, and chapter 88 still contains some long gaps. The late puzzles would benefit from a human playthrough before release.

## Checks

`node tools/check.js --chapters=73-88` passed on all 400 levels and verified all 1,963 legal openings. The largest risky board had 147,736 reachable states against the 150,000-state limit. No losing states were found in these boards. The validator confirmed all 329 signature conditions. The two seeded players finished all 40,000 games without a loss.

A direct comparison with `e861a1f` confirmed all 1,800 earlier boards and solutions are byte-identical. The published files also match outside the 15 changed board records and nine corresponding solution records. No game code, save key, metadata for picture levels or existing love notes changed in this branch.

| Simulated result for 1801–2200 | Version 49 | Polished |
|---|---:|---:|
| Three stars following the nearest cat, out of 20,000 | 19,730 | 19,743 |
| Three stars with wrong turns, out of 20,000 | 17,115 | 17,281 |
| Critic three-star wins, out of 4,800 | 2,331 | 2,377 |
| Critic timeouts | 65 | 64 |
| Boards with a gap above 12 slides | 13 | 10 |
| Closing runs of three or more | 184 | 185 |

The simulated players are deterministic, and I used their results to select edits. These figures describe those runs only. This branch needs the game branch's checks for unfinished attempts on changed boards before release.

## Design estimates out of ten

| Fun | Variety | Clarity | Fairness | Looks | Pacing | Progression | Finales |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 8.5 | 8.4 | 8.6 | 9.3 | 9.1 | 8.7 | 8.0 | 8.3 |

These are my estimates for the original 400 late boards. I kept the previous visual score because the art and silhouettes are largely unchanged. My main concern is that the last chapters still rely on long routes, with small steps in difficulty between some chapters. The revised endings at 1950 and 2125 make it easier to recover from a detour. At 1875 the main gain was a shorter wait between tucks.
