# Drop the Bean · Chapters 89–100

I built these chapters in the cloud from version 49 at `e861a1f`. The unfinished Mac layouts and original chapter brief were unavailable. I used the game's existing rules and designed the new layouts and pacing here.

## Changes

- Added 300 original boards and 300 shortest routes. This branch keeps the 2,200 earlier boards and routes byte for byte. The separate polish branch handles any changes to levels 1801–2200.
- After the first cloud draft, I revised 254 of the 300 boards in `40decdf`. The new puzzles ask players to move a bed aside more often, let another through and return to finish the first.
- Kept the 48 picture locations and all 20 drawing subjects. Each chapter has a different finale outline, one compact surprise, four picture boards and six or seven shorter pauses.
- The short pauses now include 13 bunk puzzles, seven with arrows, seven with creaky tiles and six with yarn. Each passed the safety check for every reachable position.
- Left the game runtime, saving, pricing, sounds and cat motion untouched.

## Pacing

The last four chapters of version 49 averaged about 153 difficulty points on the project's scale. Chapter 89 now starts at 129, up from 112 in the first cloud draft. Level 2201 is a 19-slide rail puzzle with three possible opening beds on a shortest route. It gives players a pause after the previous reunion. Chapter 100 reaches 147.75, still a little below the hardest stretch of version 49.

| Levels | First draft difficulty | Revised difficulty | First draft extra turns | Revised extra turns |
| --- | ---: | ---: | ---: | ---: |
| 2201–2300 | 114.22 | 131.80 | 2.47 | 3.15 |
| 2301–2400 | 117.81 | 136.65 | 2.87 | 3.44 |
| 2401–2500 | 119.24 | 143.88 | 2.89 | 3.69 |

An extra turn means a bed has to be picked up again after another bed moves. The revised checks require at least four more difficulty points and more than 0.1 extra turns between successive hundreds. Each chapter must stay within three points of its new target. Earlier chapters keep their existing checks.

The golden finales at 2400 and 2500 have all seven colours, a six-cell family bed and three optimal opening beds apiece. Their difficulty scores of 185 and 196 are the highest in their respective seasons. They take 53 and 51 slides. Across all 300 boards, shortest solutions range from 15 to 58 slides and average 37.56. Every board has at least two beds that can start a shortest win. On 278 boards the ending groups at least two quick tucks together, and on 52 it groups at least three.

## Verification

I checked the serialized prefix, chapter variety, picture assignments, timers, route replay and optimal solution lengths. I checked the new boards for unsafe openings, losses on short pauses, late losses, repeated mixes and near-copies. All 300 passed these targeted checks. I also generated seven sets of required moves or events per chapter for the quality suite to verify against shortest routes.

An earlier yarn puzzle at 2414 had a reachable loss. The final puzzle there uses a bunk and a lock, takes 25 slides and has two optimal opening beds. It passed the complete safety check.

The selected boards recorded zero losses across 15,000 nearest-cat and 15,000 wrong-turn simulations. The separate three-slide lookahead player timed out in 102 of 3,600 trials. Simulated play cannot predict exactly how a person will respond.

The combined release suite and independent review belong to integration. I did not test on the player's device or use her save.

## Builder's assessment

These are personal estimates out of ten based on the layouts, verified routes and simulated play.

| Fun | Variety | Clarity | Fairness | Looks | Pacing | Progression | Finales |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 8.5 | 8.4 | 8.4 | 9.1 | 8.2 | 8.5 | 8.3 | 8.5 |

The choice of safe openings and the stronger finales are the highlights. Gates still appear on 152 boards, and the first chapter remains noticeably easier than chapter 88. The looks score covers picture layouts only.
