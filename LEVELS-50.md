# Drop the Bean · Chapters 89–100

I rebuilt these chapters in the cloud from the version 49 release at `e861a1f`. The unfinished Mac layouts and original chapter brief were unavailable. I used the game's existing rules and designed the new chapter order, picture arrangements and pacing here.

## What changed

- Added 300 boards and 300 shortest routes, with chapter sources and merged game data. This branch preserves all 2,200 earlier boards and routes byte for byte. The separate polish branch handles any changes to the last 400 of those.
- Added 48 picture boards using the existing 20 subjects. Some motifs have smaller silhouettes to leave room for beds to pass. Each chapter has a different finale outline, one compact surprise, four picture boards and six or seven shorter pauses.
- Extended the chapter tools to 100 chapters. The quality checks include seven puzzles per new chapter with specific moves or events that must occur on an optimal route. Both golden finales have all seven colours, a six-cell family bed and multiple optimal starts.
- Left runtime, saving, pricing, sounds and cat motion untouched.

## Pacing

The last four chapters of version 49 averaged about 153 difficulty points on the project's scale. Chapter 89 drops to 112. This is a deliberate restart after the previous reunion. It makes the early stretch easier for experienced players. I kept opportunities to move a bed aside, let another pass and come back. The timer still reaches its usual lower limit and gives shorter pauses the usual extra time.

The target in `tools/quality.js` starts over for chapters 89–100. Each group of four chapters climbs, then the next group steps back. I used a minimum one-point increase between new groups, compared with eight points within the version 49 run. The earlier checks still apply to the earlier chapters. The new groups must also increase the number of extra turns needed.

| Levels | Mean difficulty | Mean extra turns |
| --- | ---: | ---: |
| 2201–2300 | 114.22 | 2.47 |
| 2301–2400 | 117.81 | 2.87 |
| 2401–2500 | 119.24 | 2.89 |

The final hundred barely increases the extra turns. Both finales peak over their own season. Level 2400 takes 51 slides and level 2500 takes 53. The full range is 15–55, averaging 36.45. All 300 boards have at least two beds that can start a shortest win. On 284 boards the ending groups at least two quick tucks together. On 57 it groups at least three.

## Verification

I compared the serialized prefix with `e861a1f`, checked chapter variety and replayed all 300 stored routes. An independent shortest-path search confirmed the lengths. I checked for unsafe openings, losing positions on short pauses, late losses, repeated mixes and near-copies. The initial quality run found a reachable loss on the yarn puzzle at 2414. Commit `7924944` replaces it with a 19-slide blanket puzzle. The replacement has three optimal starting beds, no irreversible floor rule and no losses in the 100 nearest-cat and wrong-turn trials. The full 300-board safety pass succeeded after the change.

The combined release suite and independent review belong to integration. I did not test on the player's device or use her save.

## Builder's assessment

These are personal estimates out of ten based on the layouts, verified routes and simulated play. They are separate from the independent review.

| Fun | Variety | Clarity | Fairness | Looks | Pacing | Progression | Finales |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 8.1 | 8.3 | 8.5 | 9.1 | 8.2 | 8.0 | 7.1 | 8.0 |

The strongest feature is the choice of safe openings. The biggest weakness is the large difficulty drop after 2200. Several chapters return to familiar locks and blankets, and the last four chapters could build more strongly toward the reunion. The looks score covers picture layouts only.
