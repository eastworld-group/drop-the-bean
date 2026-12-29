# Drop the Bean · Version 48 (boards pending)

[Play](https://eastworld-group.github.io/drop-the-bean/) · [Code](https://github.com/eastworld-group/drop-the-bean)

`main` is live at version 47. This workspace contains the version 48 code changes; the 2,200 real boards and the files owned by the board worker are still pending. Do not publish this partial workspace. Generate `release-manifest.json` only after the finished 2,200-level catalog arrives.

Progress lives on the player's device. In **Settings › More › Name and saving**, copy the BEAN- code and keep it somewhere safe. GitHub has no copy of the player's save.

## Run locally

Clone the repository with Git. In the game folder, run `python3 -m http.server 8642` and open http://localhost:8642. The game uses plain JavaScript and HTML canvas. No build is needed.

## Find the code

- `js/core.js` handles saves, words and sound. `js/main.js` handles input, updates and the game loop.
- `js/play.js` holds the rules, `js/fun.js` the helpers and combos, and `js/screens.js` the menus.
- `js/cat-rig.js` moves the cats. `js/cat-maker.js` defines custom cats. `js/art.js` and `js/board-art.js` draw the game.
- `levels-data.js` currently holds the live 1,800 levels. Version 48 needs 2,200. The manifest tool generates `js/boards-46.js` so players can finish older boards.

## Check a release

Use Node.js with `@napi-rs/canvas` on `NODE_PATH`. Keep the Git history for the version 46 tests. The v48 manifest builder refuses to generate a release from the temporary 1,800-level catalog.
For a new release, match `GAME_VERSION` in `js/core.js` to the number in `CACHE` in `sw.js`. Add new game files to `FILES`. Generate the manifest after the last game edit so the worker checks use the right files.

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

Ship `sw.js`, `release-manifest.json` and the game files together. Keep old saves and BEAN- codes working. Preserve the cat names, notes, meow and tuck sounds.
