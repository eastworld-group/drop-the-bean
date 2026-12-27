// Publish from the project root AFTER bumping CACHE in sw.js and finishing
// all game edits: node tools/make-manifest.js
// Ship release-manifest.json and the updated sw.js together with the game.
// Rerun after any shell change. No dependencies or network access required.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file));
const hash = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const worker = read("sw.js").toString();
const release = worker.match(/const CACHE = "([^"]+)"/)[1];
const list = worker.match(/const FILES = (\[[\s\S]*?\]);/)[1];
const files = JSON.parse(list.replace(/\/\/[^\n]*/g, ""));
const name = "release-manifest.json";
if (!files.includes(name)) throw Error("Add " + name + " to FILES");
// The rig has no screen consumer yet. Still require it in both shell lists.
const rig = "js/cat-rig.js";
if (!files.includes(rig) || !read("index.html").toString().includes('src="' + rig + '"'))
  throw Error("Register " + rig + " in index.html and sw.js before publishing");
const entries = {};
for (const file of files) {
  if (file === name || file.startsWith("sounds/")) continue;
  const bytes = read(file === "./" ? "index.html" : file);
  if (!bytes.length) throw Error("Empty shell file " + file);
  entries[file] = { size: bytes.length, sha256: hash(bytes) };
}
// Keep core's synchronous boot check in step with the shipped level data.
const levels = require("node:vm").runInNewContext(read("levels-data.js") + "\nwindow.LEVELS", { window: {} });
const json = JSON.stringify(levels);
let id = 2166136261;
for (let i = 0; i < json.length; i++) id = Math.imul(id ^ json.charCodeAt(i), 16777619);
const core = read("js/core.js").toString();
if (!core.includes("levels.length !== " + levels.length + ")") || !core.includes("(hash >>> 0) !== " + (id >>> 0) + ")"))
  throw Error("Review the new catalog before publishing. Expected count and id in usableLevels should be " + levels.length + " and " + (id >>> 0));
if (!core.includes("const GAME_VERSION = " + release.match(/\d+$/)[0] + ";"))
  throw Error("Set GAME_VERSION in js/core.js to match " + release);
const manifest = JSON.stringify({ release, entries }, null, 2) + "\n";
const pin = /const MANIFEST_HASH = "[a-f0-9]*";/;
if (!pin.test(worker)) throw Error("Missing MANIFEST_HASH in sw.js");
fs.writeFileSync(path.join(root, name), manifest);
fs.writeFileSync(path.join(root, "sw.js"), worker.replace(pin, 'const MANIFEST_HASH = "' + hash(manifest) + '";'));
console.log(release, Object.keys(entries).length, "verified files in", name);
