# Drop the Bean · Version 48 (boards pending)

[Play](https://eastworld-group.github.io/drop-the-bean/) · [Code](https://github.com/eastworld-group/drop-the-bean)

`main` is live at version 47. Levels 1801–2200 are drafts. Do not publish the draft manifest. Replace the boards and solutions together, rebuild the manifest and rerun every release check below.

Progress lives on the player's device. In **Settings › More › Name and saving**, copy the BEAN- code and keep it somewhere safe. GitHub has no copy of the player's save.

Version 48 writes `dropthebean.save.v4` and its own recovery copies. Keep v3 (47) and v2 (46 and earlier) intact, including their journals, mirrors and import receipts. The writer lock still uses the v2 name. A cached 47 page sees its own progress. If she plays both versions, 48 can offer both games on the next launch. Back up both before choosing. Codes omit unfinished boards and the local photo. A code with data that 47 cannot keep needs 48 to restore.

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

The draft's `tools/check.js` expects a 1,800-level HEAD. This worktree already has 2,200. Before release, have the board checker compare both files against shipped commit `7d8a850` with enough Git output buffer, keep the pinned digest, and require the plain command above to pass.

Ship `sw.js`, `release-manifest.json` and the game files together. Keep old saves and BEAN- codes working. Preserve the cat names, notes, meow and tuck sounds.
