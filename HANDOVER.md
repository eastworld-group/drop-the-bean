# Handover: Drop the Bean

How to carry on with this game from another computer, or with another helper (Claude, Codex or a person).

## What it is
An original cat bed-sliding puzzle: 1,800 levels, a cat to dress and rooms to decorate. Plain HTML canvas and JavaScript. No accounts, no server, nothing to install or build.

- **Play:** https://eastworld-group.github.io/drop-the-bean
- **Code:** https://github.com/eastworld-group/drop-the-bean
- **`main` is the live game.** Anything pushed to `main` reaches players within minutes.
- **`v47-work` is unfinished work.** It is not live.

## Before the v46 update
Keep and check a BEAN- code first. Finish any Peek and return Home with room to save. The old game records the helper charge but no remaining Peek time. The new worker allows ten seconds for old pages. A v46 page cannot confirm a successful save before it reloads.

## Start on another computer
1. Install Git and Node.js.
2. `git clone https://github.com/eastworld-group/drop-the-bean.git`
3. `cd drop-the-bean`, then `git switch v47-work` if that branch still exists.
4. Run `python3 -m http.server 8642` and open http://localhost:8642
5. Give your helper this file first.

Pushing needs a GitHub account with access to the `eastworld-group` organization.

## What lives where
| Thing | Place |
|---|---|
| Code, levels, art, sounds, tests | GitHub |
| A player's progress | Only on that player's phone |
| A copy of that progress | The BEAN- code: Settings, Name and saving |

The code cannot recover a player's progress. Copy the BEAN- code now and then and keep it in Notes or a message.

## Files
- `js/core.js` state, saves, words, sound. `js/play.js` rules. `js/screens.js` screens. `js/main.js` loop, touch, updates.
- `js/art.js`, `js/board-art.js` cats, beds, board. `js/room.js`, `js/kitchen*.js`, `js/garden*.js` rooms.
- `js/fun.js` combos, purr jar, helpers. `js/access.js` keyboard and screen readers. `sw.js` offline play and updates.
- `MOTION.md` how cats move. `PROGRESSION.md` how levels are planned. `CREDITS.md` sound licences.

## Test before publishing
1. `node tools/check.js` checks every level can be solved.
2. `node tests/selftest.js` checks offline play and updates.
3. `node tools/run-selftest.js --part 1` up to `--part 10`, and `node tools/check-catanim.js --part 1` up to `--part 5`. These two need the `@napi-rs/canvas` package on `NODE_PATH`.
4. Or serve the folder and open `/tests/?run` in a browser.

## Publish
1. Raise the number in `CACHE` (`sw.js`) and `GAME_VERSION` (`js/core.js`). They must match.
2. New shipped files go into `FILES` in `sw.js`.
3. Run `node tools/make-manifest.js`, then `node tests/selftest.js`.
4. Commit and push to `main`. Settings in the game shows the new version number.

## Rules to keep
- Never break an old save or an old BEAN- code. Never renumber items or levels carelessly.
- Never copy another game's art, words or levels.
- Keep it calm, cute and simple. Short soft ears, short chubby front legs. Keep the "mrow" meow as it is.
- English only, simple words. No ads, no gambling-style rewards.
