# Drop the Bean · Version 50

[Play](https://eastworld-group.github.io/drop-the-bean/) · [Code](https://github.com/eastworld-group/drop-the-bean)

The game has 2,500 levels in 100 chapters. The last 12 chapters add 300 puzzles, 48 picture boards and 12 notes. Levels 2,400 and 2,500 are golden finales. Levels 1–1,800 and their solutions are byte-identical to `e861a1f`. See [the level report](LEVELS-50.md), [the polish report](POLISH-50.md) and [the independent review](REVIEW-50.md).

## Updating safely

Open the existing Home Screen game while online. Let the update download for at least 10 seconds, close the game fully and reopen it. Check Settings for version 50. Keep the same icon and the same site. Never remove the icon or clear site data.

**Always fix forward after version 50.** Version 49 cannot retain all chapter 89–100 rewards when it writes a new turn. The old Git tag is a reference for tests. Do not redeploy it on the game origin.

## Picture wins

The last tuck pays and saves in `finish` as before. After the beds leave, the prints fade into one flat drawing from 0.07 to 0.49 seconds. A successful drawing stays fully visible for about 1.21 seconds before the card opens at 1.70 seconds. Calm skips the bed departure and uses the same picture timing. Tap anywhere to skip straight to the card. The final bells can finish ringing. The picture clock pauses while the game is hidden. Every 25th level and archived Continue boards keep the original finish. Each win prepares at most one picture canvas. Bad entries, unavailable drawing contexts and drawing errors leave the original prints and card timing in place for that win.

`tools/picture-subjects.json` covers all 159 picture levels. Each key is a one-based level number. The rectangle uses zero-based column and row, then width and height in cells. The manifest tool embeds the table in `js/board-art.js` and leaves out chapter endings. The drawing counts earlier reveals of the same subject, so replaying a level gives the same design. Hearts cycle through 12 designs, moons through 10, stars and cups through four. A reassigned subject with more than four reveals also gets four designs. No picture state is saved.

Run `node tools/check-pictures.js --review` after changing pictures or boards. Inspect `.shots/hearts-moons-50.png`, `.shots/pictures-50.png` and `.shots/melt-50.png`. Labels marked “preview” show drawings without an assigned board on a sample tray.

Version 50 uses the existing `dropthebean.save.v3` key, writer and locking scheme. The 15 polished boards use attempt revision 4. On read, a revision 3 attempt at one of these levels gets its exact version 49 map from `BOARDS49` before validation. Continue, Daily, Restart and parked attempts use that map until the player finishes the old puzzle. A fresh play uses the updated layout. Levels 1–1800 retain their revisions and all 346 previous Continue maps. Other boards above 1800 use revision 3.

**Known rollback limit.** A player who left a level above 1800 unfinished in v48, played its replacement in v49 and then rolled back to v48 or v47 can lose access to the new attempt. After another level takes the slot and is finished, Continue can find the older parked copy first and reject it. Both attempts can remain stored while the new board opens at move zero without Undo. Rolling back after winning the replacement can also offer the old attempt as a replay. Stars and coins survive and the first-clear reward is paid only once. The current player had no such v48 attempt. Version 49 accepts this limitation and keeps the v48 save code.

Save writing, replay and recovery notices follow v48. A slow IndexedDB read can still show “Opened your last good save.” With IndexedDB denied and too little space for a pending turn, closing before the writer finishes can leave the last move to replay. The quota test charges two bytes per UTF-16 code unit. It checks both the interrupted and completed writer against the shipped game.

Progress lives on the player's device. In **Settings › More › Name and saving**, copy the BEAN- code and keep it somewhere safe. GitHub has no copy of the player's save.

Versions 47 through 50 share `dropthebean.save.v3`, its spares, journals, mirror and conflict records. Keep the v2 writer lock, older saves and import receipts intact. Journal suffixes determine replay order. Never rename them during an update.

Version 48 keeps later progress in the usual fields and adds one optional `later` field inside the same checksummed save and journal bodies. Players without later data keep the exact 47 format. There is no second storage key, database record or write for this field.

- On load, combine notes, opened chests and Album pictures for chapters 81–100 and Paw help above level 1800 with the regular fields. A chest claim and its coins travel in one turn. Merge notes, pictures and Paw help only within the same save generation. Each chest receipt stays with the branch that was paid.
- Rebuild placement, chapter position and Daily pick from the current game on each 48 write. A newer 47 selection takes priority. Continue uses the normal board and Undo stack first. If 47 temporarily occupies that slot, recover the unfinished board from its preserved history or the three-step fallback in `later` when the slot is free.
- Shipped 47 retains later stars, perfects and the unknown field through settings, pending writes, replay, conflict archives, the selected branch, spares and the IndexedDB mirror. It cannot display the later rewards. Its backup code omits the unknown field. Restoring a code starts a new generation and replaces the old progress, including any later rewards.

Backup codes omit unfinished boards and the local photo. Version 50 reads formats 1, 2 and 3. It emits format 3 for progress beyond the version 49 catalog so a version 49 reader will reject the import rather than discard rewards. Existing progress still exports in the compatible format.

## Run locally

Clone the repository with Git. In the game folder, run `python3 -m http.server 8642` and open http://localhost:8642. The game uses plain JavaScript and HTML canvas. No build is needed.

## Find the code

- `js/core.js` handles saves, words and sound. `js/main.js` handles input, updates and the game loop.
- `js/play.js` holds the rules, `js/fun.js` the helpers and combos, and `js/screens.js` the menus.
- `js/cat-rig.js` moves the cats. `js/cat-maker.js` defines custom cats. `js/art.js` and `js/board-art.js` draw the game.
- `levels-data.js` holds 2,500 levels. The manifest tool generates `js/boards-46.js` so players can finish older boards.

## Check a release

Use Node.js with `@napi-rs/canvas` on `NODE_PATH`. Keep Git history for the shipped writers at `d574fa4`, `7d8a850`, `2abf221` and `e861a1f` and the draft at `7f061fd`. Match `GAME_VERSION` in `js/core.js`, the release check in `js/main.js` and `CACHE` in `sw.js`. Add new game files to `FILES`. After the last game edit, run the manifest tool. It checks the 1,800 shipped boards and solutions, the Continue table and all 2,500 layouts, then updates the catalog ID, drawings table, manifest and worker pin together. Repeating it should produce identical bytes.

```sh
for file in js/*.js tools/*.js tests/*.js levels-data.js sw.js; do node --check "$file" || exit 1; done
node tools/make-manifest.js
node tools/check-pictures.js --review
for part in 1 2 3 4 5 6 7 8 9 10; do node tools/run-selftest.js --part "$part" || exit 1; done
node tools/check-catanim.js
node tools/check-saves.js 1 200
node tools/check-saves.js --mixed 1 1000
node tools/check-saves.js --midpoints
node tools/check-saves.js --fresh48
node tools/check-saves.js --fresh49
node tools/check-saves.js --fresh50
node tools/check-saves.js --campaign
node tools/check-saves.js --upgrade
node tools/check-saves.js --damage 1 500
node tools/check.js
node tools/quality.js
node tests/selftest.js
# These browser checks require Playwright, the named browser and OpenSSL.
node tools/check-browser.js
node tools/check-browser.js chromium 1987
node tools/check-browser.js chromium 2000
node tools/check-browser.js webkit
```

The upgrade suite runs the shipped 46, 47, 48 and 49 writers. It compares 47, 48, 49 and 50 storage byte for byte at level 1226 after move 29, a Bell purchase and half a Daily, settings changes and a pending win. It interrupts the final moves and chapter 81 payout at every write, checks both lock orders, branch selection, delayed mirrors, stale data and restores, and rejects mixed scripts. It compares low-space wins at 1230 and 1803, mirror recovery and failed drawings with v48. It plays through 49 → 50 → 49 → 50, 48 → 50 → 48 → 50 and 48 → 47 → 50 at 1230. It checks later rewards and a fresh start after 48 → 47 → 50 at 1803.

`--fresh48` opens all 400 v48 midpoints from campaign, Daily and parked saves against draft `7f061fd` in memory. It also tests a wall change that passes ordinary snapshot validation. Run `node tools/check-saves.js --fresh48 1801 2200 local` to test the current release boards. A Git revision can replace `local`.

`--fresh49` tests all 400 midpoints at levels 1801–2200 with the shipped version 49 writer. It compares the board and Undo history in campaign, Daily and parked slots. `--fresh50` repeats those tests for all 300 new levels using version 50 for both writing and reading. `--campaign` carries a single save from version 49 through levels 2000–2500 and checks each chapter after reopening and decoding the backup. The browser test uses a temporary local HTTPS site and an isolated profile. It checks the real service worker, Continue at levels 1230, 1987 and 2000, the win, offline reopening and four screen sizes.

Ship `sw.js`, `release-manifest.json` and the game files together. Keep old saves and BEAN- codes working. Preserve the cat names, notes, meow and tuck sounds.
