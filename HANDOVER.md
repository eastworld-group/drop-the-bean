# Drop the Bean · Version 49

[Play](https://eastworld-group.github.io/drop-the-bean/) · [Code](https://github.com/eastworld-group/drop-the-bean)

This checkout starts with the shipped v48 boards. Rebuild the manifest and rerun every check below after any game or board change. Version 49 keeps the v48 save format.

## Picture wins

The last tuck pays and saves in `finish` as before. During the existing one-second picture pause, the prints fade into one flat drawing from 0.07 to 0.49 seconds. Calm uses the same fade. Tapping skips to the ordinary card. Every 25th level and archived Continue boards keep the original finish.

`tools/picture-subjects.json` is provisional until the new board set arrives. Keys are one-based level numbers. Each entry gives a subject and a zero-based rectangle in cells, ordered by column, row, width and height. Replace the file alongside the final boards. The manifest tool embeds the table in `js/board-art.js` and leaves out chapter endings. Run the picture review again after replacing it. Labels marked “preview” show drawings without an assigned board on a sample tray.

For a changed level above 1800, the manifest tool adds the exact v48 map to the existing on-demand Continue file. The game checks the archive before using it. Continue keeps the old attempt and Undo history. A new attempt uses the current map. An invalid old position gets a fresh board with a notice and keeps earned rewards.

Progress lives on the player's device. In **Settings › More › Name and saving**, copy the BEAN- code and keep it somewhere safe. GitHub has no copy of the player's save.

Versions 47, 48 and 49 share `dropthebean.save.v3`, its spares, journals, mirror and conflict records. Keep the v2 writer lock, older saves and import receipts intact. Journal suffixes determine replay order. Never rename them during an update.

Version 48 keeps later progress in the usual fields and adds one optional `later` field inside the same checksummed save and journal bodies. Players without later data keep the exact 47 format. There is no second storage key, database record or write for this field.

- On load, combine notes, opened chests and Album pictures for chapters 81–88 and Paw help above level 1800 with the regular fields. A chest claim and its coins travel in one turn. Merge notes, pictures and Paw help only within the same save generation. Each chest receipt stays with the branch that was paid.
- Rebuild placement, chapter position and Daily pick from the current game on each 48 write. A newer 47 selection takes priority. Continue uses the normal board and Undo stack first. If 47 temporarily occupies that slot, recover the unfinished board from its preserved history or the three-step fallback in `later` when the slot is free.
- Shipped 47 retains later stars, perfects and the unknown field through settings, pending writes, replay, conflict archives, the selected branch, spares and the IndexedDB mirror. It cannot display the later rewards. Its backup code omits the unknown field. Restoring a code starts a new generation and replaces the old progress, including any later rewards.

Backup codes omit unfinished boards and the local photo. Version 48 reads v1 and v2 and writes v1 whenever the exported fields are compatible with 47. Use 48 to make and restore backups with later rewards. Version 47 declines a v2 code without changing the game.

## Run locally

Clone the repository with Git. In the game folder, run `python3 -m http.server 8642` and open http://localhost:8642. The game uses plain JavaScript and HTML canvas. No build is needed.

## Find the code

- `js/core.js` handles saves, words and sound. `js/main.js` handles input, updates and the game loop.
- `js/play.js` holds the rules, `js/fun.js` the helpers and combos, and `js/screens.js` the menus.
- `js/cat-rig.js` moves the cats. `js/cat-maker.js` defines custom cats. `js/art.js` and `js/board-art.js` draw the game.
- `levels-data.js` holds 2,200 levels. The manifest tool generates `js/boards-46.js` so players can finish older boards.

## Check a release

Use Node.js with `@napi-rs/canvas` on `NODE_PATH`. Keep Git history for the shipped writers at `d574fa4`, `7d8a850` and `2abf221`. Match `GAME_VERSION` in `js/core.js`, the release check in `js/main.js` and `CACHE` in `sw.js`. Add new game files to `FILES`. After the last game edit, run the manifest tool. It checks the 1,800 shipped boards and solutions, the Continue table and all 2,200 layouts, then updates the catalog and archive IDs, drawings table, manifest and worker pin together. Repeating it should produce identical bytes.

```sh
for file in js/*.js tools/*.js tests/*.js levels-data.js sw.js; do node --check "$file" || exit 1; done
node tools/make-manifest.js
node tools/check-pictures.js --review
for part in 1 2 3 4 5 6 7 8 9 10; do node tools/run-selftest.js --part "$part" || exit 1; done
node tools/check-catanim.js
node tools/check-saves.js 1 200
node tools/check-saves.js --mixed 1 1000
node tools/check-saves.js --midpoints
node tools/check-saves.js --midpoints48
node tools/check-saves.js --upgrade
node tools/check-saves.js --damage 1 500
node tools/check.js
node tools/quality.js
node tests/selftest.js
```

The upgrade suite runs the shipped 46, 47 and 48 writers. It compares 47, 48 and 49 storage byte for byte at level 1226 after move 29, a Bell purchase and half a Daily, settings changes and a pending win. It interrupts the final moves and chapter 81 payout at every write, checks both lock orders, branch selection, delayed mirrors, stale data and restores, and rejects mixed scripts. It finishes a half-played v48 board after two launches, using a replacement in memory if the layouts are still identical. A healthy pending move must open quietly while IndexedDB catches up.

Ship `sw.js`, `release-manifest.json` and the game files together. Keep old saves and BEAN- codes working. Preserve the cat names, notes, meow and tuck sounds.
