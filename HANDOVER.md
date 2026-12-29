# Drop the Bean · Version 48

[Play](https://eastworld-group.github.io/drop-the-bean/) · [Code](https://github.com/eastworld-group/drop-the-bean)

The final boards and solutions for levels 1801–2200 are included. Version 47 is the compatibility baseline. Rebuild the manifest and rerun every check below after any game or board change.

Progress lives on the player's device. In **Settings › More › Name and saving**, copy the BEAN- code and keep it somewhere safe. GitHub has no copy of the player's save.

Versions 47 and 48 share `dropthebean.save.v3`, its spares, journals, mirror and conflict records. Keep the v2 writer lock, older saves and import receipts intact. Journal suffixes determine replay order. Never rename them during an update.

The regular save contains all progress. When needed, `dropthebean.extra.v1`, its `.good` spare and a record in the existing IndexedDB mirror protect later Album rewards, room placements, chapter position, Paw help, Daily picks and Continue boards across a cached 47 visit. The optional record has no stars, coins or inventory. The full Undo history stays in the regular save. The extra board copy keeps three recent steps. A confirmed restore replaces or clears the extra record and changes the save generation so stale copies cannot reappear.

Backup codes omit unfinished boards and the local photo. Version 48 reads v1 and v2 and writes v1 whenever the exported fields are compatible with 47. Use 48 to restore a v2 code.

## Run locally

Clone the repository with Git. In the game folder, run `python3 -m http.server 8642` and open http://localhost:8642. The game uses plain JavaScript and HTML canvas. No build is needed.

## Find the code

- `js/core.js` handles saves, words and sound. `js/main.js` handles input, updates and the game loop.
- `js/play.js` holds the rules, `js/fun.js` the helpers and combos, and `js/screens.js` the menus.
- `js/cat-rig.js` moves the cats. `js/cat-maker.js` defines custom cats. `js/art.js` and `js/board-art.js` draw the game.
- `levels-data.js` holds 2,200 levels. The manifest tool generates `js/boards-46.js` so players can finish older boards.

## Check a release

Use Node.js with `@napi-rs/canvas` on `NODE_PATH`. Keep Git history for the shipped writers at `d574fa4` and `7d8a850`. Match `GAME_VERSION` in `js/core.js`, the release check in `js/main.js` and `CACHE` in `sw.js`. Add new game files to `FILES`. After the last game edit, run the manifest tool. It checks the 1,800 shipped boards and solutions, the Continue table and all 2,200 layouts, then updates `CATALOG_ID` in core, the manifest and the worker pin together. Repeating it should produce identical bytes.

```sh
for file in js/*.js tools/*.js tests/*.js levels-data.js sw.js; do node --check "$file" || exit 1; done
node tools/make-manifest.js
for part in 1 2 3 4 5 6 7 8 9 10; do node tools/run-selftest.js --part "$part" || exit 1; done
node tools/check-catanim.js
node tools/check-saves.js 1 200
node tools/check-saves.js --mixed 1 1000
node tools/check-saves.js --midpoints
node tools/check-saves.js --upgrade
node tools/check-saves.js --damage 1 500
node tools/check.js
node tools/quality.js
node tests/selftest.js
```

The upgrade suite runs the shipped 46 and 47 writers. It checks identical 47 and 48 storage at level 1226, interrupts the last two moves at each write, tests both lock orders and verifies all 126 mixed script combinations. Keep the pinned 1,800-level prefix and require the plain board checker to pass.

Ship `sw.js`, `release-manifest.json` and the game files together. Keep old saves and BEAN- codes working. Preserve the cat names, notes, meow and tuck sounds.
