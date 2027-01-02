"use strict";
/* ==================================================================
   DROP THE BEAN - core: canvas, saved data, words, cats, sound.
   Load cat-maker before core and cat-rig after room.
=================================================================== */

const LEVELS = Array.isArray(window.LEVELS) ? window.LEVELS : [];
const GAME_VERSION = 50;                                          // matches CACHE in sw.js; shown in Settings
// Even an uncontrolled page can receive individual scripts from the old release.
if (window.beanStartup) window.beanStartup.parts = new Set();
const CHAPTER_SIZE = 25;
const CHAPTER_KEYS = ["c_nap", "c_rails", "c_lock", "c_blanket", "c_gate", "c_house", "c_maze", "c_dream",
  "c_9", "c_10", "c_11", "c_12", "c_13", "c_14", "c_15", "c_16", "c_17", "c_18", "c_19", "c_20",
  "c_21", "c_22", "c_23", "c_24", "c_25", "c_26", "c_27", "c_28"];
const INK = "#252A5C";
const SOFT = "#5F6AA6";
const FONT = 'ui-rounded, "SF Pro Rounded", -apple-system, "Helvetica Neue", system-ui, sans-serif';
const MEOW_COUNT = 3;                // meow sounds to choose from (MEOW_FILES, further down)
const LEAVE = 0.95;                 // seconds a full bed takes to wake its cats, cheer and go
const lerp = (a, b, v) => a + (b - a) * v;
const clamp01 = v => Math.max(0, Math.min(1, v));
function easeOutBackK(u, k = 1.2) {
  const v = clamp01(u) - 1;
  return 1 + (k + 1) * v ** 3 + k * v ** 2;
}
const easeOutBack = u => easeOutBackK(u);
const easeInCubic = u => clamp01(u) ** 3;
const easeInOutSine = u => (1 - Math.cos(Math.PI * clamp01(u))) / 2;
const arcHeight = u => 4 * u * (1 - u);

// One clock for parcels, purchases, badges and discoveries. The drawing
// owns the endpoints, so resizing never invalidates a flight.
const REWARD_LAND = 0.80, REWARD_END = 1, STAGGER = 0.14;
function rewardBeat(age) {
  if (S.calm) age = REWARD_END;
  const u = easeInOutSine((age - 0.33) / 0.47);
  const settle = catPulse(age - REWARD_LAND, 0.20);
  return {
    u, arc: arcHeight(u), landed: age >= REWARD_LAND,
    scale: 1 - 0.08 * catPulse(age, 0.15) + 0.30 * catPulse(age - 0.15, 0.18) + 0.12 * settle,
  };
}

/* ---------- canvas ---------- */
const cv = document.getElementById("game");
let ctx = cv.getContext("2d");
const nameInput = document.getElementById("nameInput");
const playerInput = document.getElementById("playerInput");
const codeBox = document.getElementById("codeBox");
const restoreBox = document.getElementById("restoreBox");
const fileInput = document.getElementById("fileInput");
let W = 0, H = 0, time = 0;

const probe = document.createElement("div");
probe.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;" +
  "padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right);padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);";
document.body.appendChild(probe);
let saveInset = 0;
function safeArea() {
  const cs = getComputedStyle(probe);
  return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0,
    t: (parseFloat(cs.paddingTop) || 0) + saveInset, b: parseFloat(cs.paddingBottom) || 0 };
}

/* ---------- the cast ----------
   Bean and Meowsy are the two stars. "mark" picks the fur pattern. */
const CATS = {
  k: { name: "Bean",   mark: "tux",      fur: "#2C2C3A", dark: "#0B0B12", light: "#FFFFFF", bed: "#4A4A63", bedIn: "#D4D4E6", face: "#1B1B28", lid: "#F2F2FA", eye: "#FFE35A", tip: "#FFFFFF" },
  g: { name: "Meowsy", mark: "tabbytux", fur: "#A6ABBB", dark: "#474D61", light: "#FFFFFF", bed: "#7E869F", bedIn: "#ECEEF4", face: "#2E3345", eye: "#8FDD5F", tip: "#FFFFFF", stripe: "#6A7086" },
  o: { name: "Tigger", mark: "tabby",    fur: "#FFA63D", dark: "#B9590A", light: "#FFE3B8", bed: "#FF8A1F", face: "#4A2A12" },
  b: { name: "Navy",   mark: "belly",    fur: "#5AA9FF", dark: "#1F57B0", light: "#DCEBFF", bed: "#3B8BEF", face: "#16335F" },
  w: { name: "Butter", mark: "patch",    fur: "#FFFFFF", dark: "#8F9AC4", light: "#FFFFFF", bed: "#D3DBF3", face: "#3A3F66" },
  p: { name: "Jelly",  mark: "points",   fur: "#B981FF", dark: "#6431BD", light: "#EFE2FF", bed: "#9C5BF4", face: "#35176E", ear: "#8E55E6", tail: "#8E55E6" },
  m: { name: "Eda",    mark: "belly",    fur: "#82DD5C", dark: "#35891E", light: "#E1F8D3", bed: "#5FCB36", face: "#1E4D12", sprout: true },
  // The following cats never sleep on a level floor. They can only be the player's own cat,
  // so their colors are kept well away from the seven above.
  a: { name: "Azuki",  mark: "belly",    fur: "#FF86B8", dark: "#B4296B", light: "#FFE3EF", bed: "#FF5C9D", face: "#6B123D", earIn: "#FFD6E6" },
  c: { name: "Cocoa",  mark: "points",   fur: "#9A6842", dark: "#55331A", light: "#F4DEC3", bed: "#7D4E2C", face: "#3A200E", ear: "#6E4526", tail: "#6E4526" },
  z: { name: "Magic",  mark: "sparkle",  fur: "#3FCFC4", dark: "#0E7C78", light: "#D5F7F3", bed: "#17AFA6", face: "#0B4F4C", eye: "#FFE35A" },
  f: { name: "Frieda", mark: "calico",   fur: "#FFFAF1", dark: "#342937", light: "#FFFFFF", bed: "#278875", bedIn: "#D7F1E6", face: "#241C2B", eye: "#9CD985", tail: "#F78B36", tip: "#403C48" },
};
const CAST = ["k", "g", "o", "b", "w", "p", "m"];            // the cats that appear in levels
// A rug uses the uppercase letter of the bed that can cross it.
const RUGS = CAST.join("").toUpperCase();
const rugColor = ch => RUGS.includes(ch) ? ch.toLowerCase() : null;
const HEROES = CAST.concat(["a", "c", "z", "f"]);                 // the cats she can choose as her own
// Stars open up new cats to choose. Bean, Meowsy and Frieda are free.
const CAT_STARS = { k: 0, g: 0, o: 30, b: 75, w: 150, p: 250, m: 400, a: 600, c: 900, z: 1200, f: 0 };
const HATS = [
  { id: "bow", price: 25 }, { id: "cap", price: 35 }, { id: "flower", price: 50 },
  { id: "party", price: 65 }, { id: "beanie", price: 80 }, { id: "crown", price: 100 },
  { id: "tophat", price: 140 }, { id: "wizard", price: 200 },
  { id: "santa", price: 50, season: "xmas" },
  { id: "frog", price: 150 }, { id: "bee", price: 85 }, { id: "berry", price: 120 },
  { id: "mask", price: 95 }, { id: "egg", price: 60 },
];
// A second thing to wear, at the neck.
const NECKS = [
  { id: "collar", price: 30 }, { id: "bowtie", price: 60 }, { id: "scarf", price: 95 },
  { id: "sweater", price: 80, season: "xmas" },
  { id: "cape", price: 130 }, { id: "daisy", price: 80 }, { id: "bib", price: 55 }, { id: "pearl", price: 110 },
];
const POWERUPS = [
  { id: "hint", price: 15 }, { id: "snooze", price: 10 }, { id: "treat", price: 20 }, { id: "peek", price: 5 },
  { id: "swipe", price: 20 }, { id: "bell", price: 15 },
];
// With the clock off, keep her Snoozes but leave them out of gifts and the Shop.
const puOpen = id => id === "hint" || id === "treat" || (id === "peek" && S.peekGift) || ((id === "swipe" || id === "bell") && seenCard(id)) || (id === "snooze" && !!S.timer);
/* ---------- the cat room ----------
   One room with 16 spots. Each spot takes one thing from its own list. The spot id is also
   the name of its list. Wallpaper, floor and window view start with a free choice; every
   other spot starts empty. "n" is a fixed number for each thing, used by the backup code:
   never change or reuse one, only add new numbers at the end. The pictures are in js/room.js. */
const ROOM_SPOTS = ["wall", "floor", "view", "pic", "shelf", "hang", "sill", "lamp", "plant", "tree", "rug", "post", "bed", "cush", "toy", "bowl"];
const ROOM_ITEMS = [
  { n: 0, id: "w_plain", spot: "wall", price: 0 }, { n: 1, id: "w_stripe", spot: "wall", price: 60 }, { n: 2, id: "w_dots", spot: "wall", price: 100 },
  { n: 3, id: "w_flower", spot: "wall", price: 200 }, { n: 4, id: "w_fish", spot: "wall", price: 180 },
  { n: 5, id: "f_wood", spot: "floor", price: 0 }, { n: 6, id: "f_tile", spot: "floor", price: 40 }, { n: 7, id: "f_check", spot: "floor", price: 100 },
  { n: 8, id: "f_carpet", spot: "floor", price: 140 }, { n: 9, id: "f_bamboo", spot: "floor", price: 215 },
  { n: 10, id: "v_day", spot: "view", price: 0 }, { n: 11, id: "v_rain", spot: "view", price: 80 }, { n: 12, id: "v_sunset", spot: "view", price: 120 },
  { n: 13, id: "v_stars", spot: "view", price: 200 }, { n: 14, id: "v_rainbow", spot: "view", price: 280 },
  { n: 15, id: "p_fish", spot: "pic", price: 60 }, { n: 16, id: "p_heart", spot: "pic", price: 100 }, { n: 17, id: "p_hills", spot: "pic", price: 140 },
  { n: 18, id: "p_cat", spot: "pic", price: 230 },
  { n: 19, id: "s_books", spot: "shelf", price: 50 }, { n: 20, id: "s_jar", spot: "shelf", price: 100 }, { n: 21, id: "s_vine", spot: "shelf", price: 160 },
  { n: 22, id: "s_trophy", spot: "shelf", price: 295 },
  { n: 23, id: "h_lantern", spot: "hang", price: 100 }, { n: 24, id: "h_plant", spot: "hang", price: 140 }, { n: 25, id: "h_mobile", spot: "hang", price: 230 },
  { n: 26, id: "l_cactus", spot: "sill", price: 40 }, { n: 27, id: "l_flower", spot: "sill", price: 120 }, { n: 28, id: "l_fishbowl", spot: "sill", price: 200 },
  { n: 29, id: "m_round", spot: "lamp", price: 120 }, { n: 30, id: "m_tall", spot: "lamp", price: 180 }, { n: 31, id: "m_mush", spot: "lamp", price: 310 },
  { n: 32, id: "t_fern", spot: "plant", price: 60 }, { n: 33, id: "t_snake", spot: "plant", price: 120 }, { n: 34, id: "t_leaf", spot: "plant", price: 180 },
  { n: 35, id: "t_banana", spot: "plant", price: 265 },
  { n: 36, id: "r_small", spot: "tree", price: 180 }, { n: 37, id: "r_tall", spot: "tree", price: 360 }, { n: 38, id: "r_castle", spot: "tree", price: 840 },
  { n: 39, id: "u_round", spot: "rug", price: 80 }, { n: 40, id: "u_stripe", spot: "rug", price: 120 }, { n: 41, id: "u_paw", spot: "rug", price: 200 },
  { n: 42, id: "u_rainbow", spot: "rug", price: 330 },
  { n: 43, id: "o_rope", spot: "post", price: 80 }, { n: 44, id: "o_fish", spot: "post", price: 160 }, { n: 45, id: "o_cactus", spot: "post", price: 230 },
  { n: 46, id: "b_box", spot: "bed", price: 40 }, { n: 47, id: "b_basket", spot: "bed", price: 120 }, { n: 48, id: "b_round", spot: "bed", price: 180 },
  { n: 49, id: "b_cave", spot: "bed", price: 265 }, { n: 50, id: "b_cloud", spot: "bed", price: 680 },
  { n: 51, id: "c_round", spot: "cush", price: 60 }, { n: 52, id: "c_heart", spot: "cush", price: 120 }, { n: 53, id: "c_star", spot: "cush", price: 200 },
  { n: 54, id: "c_bean", spot: "cush", price: 310 },
  { n: 55, id: "y_yarn", spot: "toy", price: 40 }, { n: 56, id: "y_mouse", spot: "toy", price: 100 }, { n: 57, id: "y_track", spot: "toy", price: 180 },
  { n: 58, id: "d_basic", spot: "bowl", price: 50 }, { n: 59, id: "d_double", spot: "bowl", price: 140 }, { n: 60, id: "d_gold", spot: "bowl", price: 390 },
];
/* ---------- two more rooms: the Kitchen and the Garden ----------
   Each spot id is used by one room only, so all rooms share one "put" list in the save.
   Same rule as above: the "n" numbers are fixed. Only add new things at the end. */
const KITCHEN_SPOTS = ["kwall", "kfloor", "kview", "kshelf", "kpans", "kclock", "kfridge", "kcounter", "kstove", "ktable", "krug", "kbowl"];
const GARDEN_SPOTS = ["gsky", "gground", "gfence", "glamp", "gtree", "gbird", "gflower", "gbench", "gpond", "ghammock", "gpot", "gtoy"];
ROOM_ITEMS.push(
  { n: 61, id: "kw_cream", spot: "kwall", price: 0 }, { n: 62, id: "kw_mint", spot: "kwall", price: 60 }, { n: 63, id: "kw_lemon", spot: "kwall", price: 120 },
  { n: 64, id: "kw_check", spot: "kwall", price: 215 }, { n: 65, id: "kw_brick", spot: "kwall", price: 230 },
  { n: 66, id: "kf_tile", spot: "kfloor", price: 0 }, { n: 67, id: "kf_wood", spot: "kfloor", price: 60 }, { n: 68, id: "kf_check", spot: "kfloor", price: 120 },
  { n: 69, id: "kf_terra", spot: "kfloor", price: 200 },
  { n: 70, id: "kv_day", spot: "kview", price: 0 }, { n: 71, id: "kv_rain", spot: "kview", price: 80 }, { n: 72, id: "kv_sunset", spot: "kview", price: 160 },
  { n: 73, id: "kv_snow", spot: "kview", price: 265 },
  { n: 74, id: "ksh_jars", spot: "kshelf", price: 80 }, { n: 75, id: "ksh_plates", spot: "kshelf", price: 120 }, { n: 76, id: "ksh_herbs", spot: "kshelf", price: 180 },
  { n: 77, id: "ksh_teapots", spot: "kshelf", price: 295 },
  { n: 78, id: "kp_pans", spot: "kpans", price: 100 }, { n: 79, id: "kp_garlic", spot: "kpans", price: 140 }, { n: 80, id: "kp_copper", spot: "kpans", price: 230 },
  { n: 81, id: "kk_round", spot: "kclock", price: 100 }, { n: 82, id: "kk_fish", spot: "kclock", price: 160 }, { n: 83, id: "kk_cat", spot: "kclock", price: 265 },
  { n: 84, id: "kr_white", spot: "kfridge", price: 180 }, { n: 85, id: "kr_mint", spot: "kfridge", price: 330 }, { n: 86, id: "kr_retro", spot: "kfridge", price: 680 },
  { n: 87, id: "kc_wood", spot: "kcounter", price: 140 }, { n: 88, id: "kc_blue", spot: "kcounter", price: 230 }, { n: 89, id: "kc_marble", spot: "kcounter", price: 420 },
  { n: 90, id: "ks_white", spot: "kstove", price: 180 }, { n: 91, id: "ks_red", spot: "kstove", price: 310 }, { n: 92, id: "ks_copper", spot: "kstove", price: 520 },
  { n: 93, id: "kt_round", spot: "ktable", price: 120 }, { n: 94, id: "kt_square", spot: "ktable", price: 200 }, { n: 95, id: "kt_picnic", spot: "ktable", price: 340 },
  { n: 96, id: "kru_stripe", spot: "krug", price: 100 }, { n: 97, id: "kru_fish", spot: "krug", price: 140 }, { n: 98, id: "kru_lemon", spot: "krug", price: 230 },
  { n: 99, id: "kb_fish", spot: "kbowl", price: 60 }, { n: 100, id: "kb_twin", spot: "kbowl", price: 120 }, { n: 101, id: "kb_stand", spot: "kbowl", price: 200 },
  { n: 102, id: "kb_fountain", spot: "kbowl", price: 420 },
  { n: 103, id: "gs_day", spot: "gsky", price: 0 }, { n: 104, id: "gs_sunset", spot: "gsky", price: 120 }, { n: 105, id: "gs_night", spot: "gsky", price: 280 },
  { n: 106, id: "gs_rainbow", spot: "gsky", price: 360 },
  { n: 107, id: "gg_grass", spot: "gground", price: 0 }, { n: 108, id: "gg_clover", spot: "gground", price: 140 }, { n: 109, id: "gg_stone", spot: "gground", price: 200 },
  { n: 110, id: "gg_flowers", spot: "gground", price: 295 },
  { n: 111, id: "gf_white", spot: "gfence", price: 100 }, { n: 112, id: "gf_wood", spot: "gfence", price: 180 }, { n: 113, id: "gf_hedge", spot: "gfence", price: 265 },
  { n: 114, id: "gf_bamboo", spot: "gfence", price: 390 },
  { n: 115, id: "gl_bulbs", spot: "glamp", price: 120 }, { n: 116, id: "gl_paper", spot: "glamp", price: 200 }, { n: 117, id: "gl_star", spot: "glamp", price: 330 },
  { n: 118, id: "gt_round", spot: "gtree", price: 200 }, { n: 119, id: "gt_mango", spot: "gtree", price: 390 }, { n: 120, id: "gt_cherry", spot: "gtree", price: 740 },
  { n: 121, id: "gt_house", spot: "gtree", price: 1000 },
  { n: 122, id: "gh_box", spot: "gbird", price: 100 }, { n: 123, id: "gh_house", spot: "gbird", price: 180 }, { n: 124, id: "gh_bath", spot: "gbird", price: 265 },
  { n: 125, id: "gb_daisy", spot: "gflower", price: 80 }, { n: 126, id: "gb_tulip", spot: "gflower", price: 140 }, { n: 127, id: "gb_sun", spot: "gflower", price: 200 },
  { n: 128, id: "gb_rose", spot: "gflower", price: 295 },
  { n: 129, id: "gn_wood", spot: "gbench", price: 140 }, { n: 130, id: "gn_iron", spot: "gbench", price: 230 }, { n: 131, id: "gn_swing", spot: "gbench", price: 420 },
  { n: 132, id: "gp_small", spot: "gpond", price: 200 }, { n: 133, id: "gp_lily", spot: "gpond", price: 360 }, { n: 134, id: "gp_koi", spot: "gpond", price: 680 },
  { n: 135, id: "gm_rope", spot: "ghammock", price: 230 }, { n: 136, id: "gm_stripe", spot: "ghammock", price: 330 }, { n: 137, id: "gm_rainbow", spot: "ghammock", price: 520 },
  { n: 138, id: "gpt_fern", spot: "gpot", price: 80 }, { n: 139, id: "gpt_cactus", spot: "gpot", price: 120 }, { n: 140, id: "gpt_bamboo", spot: "gpot", price: 200 },
  { n: 141, id: "gy_ball", spot: "gtoy", price: 60 }, { n: 142, id: "gy_tunnel", spot: "gtoy", price: 140 }, { n: 143, id: "gy_butterfly", spot: "gtoy", price: 230 },
  { n: 144, id: "p_photo", spot: "pic", price: 0 },
  // A secret: the real Bean in a frame. Never sold or gifted; found by petting her cat (js/room.js).
  { n: 145, id: "p_bean", spot: "pic", price: 1, secret: true },
  { n: 146, id: "y_plume", spot: "toy", price: 145 }, { n: 147, id: "c_sun", spot: "cush", price: 195 },
  { n: 148, id: "m_moon", spot: "lamp", price: 225 }, { n: 149, id: "kb_duck", spot: "kbowl", price: 155 },
  { n: 150, id: "kk_toast", spot: "kclock", price: 115 }, { n: 151, id: "gy_bubbles", spot: "gtoy", price: 260 },
  { n: 152, id: "gm_nest", spot: "ghammock", price: 380 }, { n: 153, id: "gpt_berry", spot: "gpot", price: 135 },
);
// These have a placement number, never an ownership bit. A single star is enough.
const KEEPSAKES = [
  { n: 154, id: "p_lullaby", spot: "pic", price: 0, level: 800 },
  { n: 155, id: "kb_blossom", spot: "kbowl", price: 0, level: 900 },
  { n: 156, id: "b_quilt", spot: "bed", price: 0, level: 1000 },
  { n: 157, id: "gp_boats", spot: "gpond", price: 0, level: 1100 },
  { n: 158, id: "s_music", spot: "shelf", price: 0, level: 1200 },
  { n: 159, id: "gl_comets", spot: "glamp", price: 0, level: 1300 },
  { n: 160, id: "kk_honey", spot: "kclock", price: 0, level: 1400 },
  { n: 161, id: "gpt_cat", spot: "gpot", price: 0, level: 1500 },
  { n: 162, id: "h_crane", spot: "hang", price: 0, level: 1600 },
  { n: 163, id: "kru_melon", spot: "krug", price: 0, level: 1700 },
  { n: 164, id: "gt_wish", spot: "gtree", price: 0, level: 1800 },
  { n: 177, id: "s_sunrise", spot: "shelf", price: 0, level: 2000 },
  { n: 178, id: "p_morning", spot: "pic", price: 0, level: 2200 },
];
const ROOM_OWN_BYTES = Math.ceil(ROOM_ITEMS.length / 8);
ROOM_ITEMS.push(...KEEPSAKES);
// New bedroom sets use numbers beyond the keepsakes. Keep the old ownership
// bytes intact, including their padding, for the original BEAN codes.
const ROOM_SETS = [
  { id: "moonlight", price: 1800, ids: ["p_lake", "h_moons", "s_sky", "m_star", "u_dusk", "d_night"] },
  { id: "strawberry", price: 1800, ids: ["p_berry", "h_berries", "s_jam", "m_berry", "u_berry", "d_berry"] },
];
ROOM_SETS.forEach((set, i) => set.ids.forEach((id, j) => ROOM_ITEMS.push({
  n: 165 + i * 6 + j, id, spot: ["pic", "hang", "shelf", "lamp", "rug", "bowl"][j],
  price: [280, 340, 310, 480, 440, 250][j],
})));
const ALL_SPOTS = ROOM_SPOTS.concat(KITCHEN_SPOTS, GARDEN_SPOTS);
// A room opens once she has passed this level (counted from 1): the Bedroom at once,
// the Kitchen at the end of season 1, the Garden at the end of season 3.
const ROOM_OPEN_AT = [0, 250, 700];
const roomOpen = i => i === 0 || (i < ROOM_OPEN_AT.length && !!S.stars[ROOM_OPEN_AT[i] - 1]);
const roomItem = id => ROOM_ITEMS.find(it => it.id === id);
// what the whole-wall, floor and window spots show until she picks
const ROOM_FREE = { wall: "w_plain", floor: "f_wood", view: "v_day", kwall: "kw_cream", kfloor: "kf_tile", kview: "kv_day", gsky: "gs_day", gground: "gg_grass" };
// Keep only things this game knows: owned once each (free ones need no owning), and each
// placed thing must be hers and belong to that spot.
function ownsThing(it, room, stars) {
  return !!it && (it.level ? !!stars[it.level - 1] : it.price === 0 || room.own.includes(it.id));
}
function cleanRoom(r, stars) {
  const out = { own: [], put: {} };
  if (!r || typeof r !== "object") return out;
  for (const id of Array.isArray(r.own) ? r.own : []) { const it = roomItem(id); if (it && it.price > 0 && !out.own.includes(id)) out.own.push(id); }
  const put = r.put && typeof r.put === "object" ? r.put : {};
  for (const spot of ALL_SPOTS) {
    const it = roomItem(put[spot]);
    if (it && it.spot === spot && ownsThing(it, out, stars)) out.put[spot] = it.id;
  }
  return out;
}
/* ---------- seasons ----------
   The last level of each season (see PROGRESSION.md) is a golden finale: a golden bed on the
   level page, and double coins the first time. Counted from 1. */
const SEASON_ENDS = [250, 500, 700, 900, 1100, 1300, 1500, 1650, 1800, 2000, 2200, 2400, 2500];
const isGolden = i => SEASON_ENDS.includes(i + 1);
const MAX_CHAPTERS = 100;
const PAIR =[["#FFC93C", "#8A5A00"],["#FF7EB6", "#A02567"], ["#5FE0C0", "#1E7A62"]];     // lock-and-key pair colors
/* ---------- chapter looks ----------
   Every chapter (25 levels) has its own colors and its own little shapes drifting
   in the background. All backgrounds stay light, so the dark text is easy to read.
   bg: top and bottom of the sky. tray: the board. wall: blocks. tiles: the floor. */
const LOOKS = [
  { bg: ["#A9DCFF", "#E3F4FF"], tray: "#4A5BC4", trayDark: "#2B3783", wall: "#6577DC", wallDark: "#35449E", tiles: ["#F4F7FF", "#E5EBFC"], motif: "bean" },      // 1 Nap Time
  { bg: ["#FFC2A1", "#FFF0DC"], tray: "#BE5439", trayDark: "#8C3521", wall: "#E07A5F", wallDark: "#A6452D", tiles: ["#FFF8F0", "#FBE8D8"], motif: "diamond" },   // 2 On Rails
  { bg: ["#FFE08A", "#FFF7DA"], tray: "#A06917", trayDark: "#7F5008", wall: "#D9A441", wallDark: "#9A6B14", tiles: ["#FFFCF0", "#FBF0CF"], motif: "key" },       // 3 Lock and Key
  { bg: ["#CDBBFF", "#F1EAFF"], tray: "#6B4FC0", trayDark: "#44308A", wall: "#7C6CC8", wallDark: "#4C3F96", tiles: ["#FAF7FF", "#EBE3FB"], motif: "patch" },     // 4 Blanket Fort
  { bg: ["#A8E6C4", "#EAFBF1"], tray: "#2B8261", trayDark: "#1D6349", wall: "#4DB58D", wallDark: "#247256", tiles: ["#F5FFF9", "#E0F5E9"], motif: "leaf" },      // 5 Baby Gates
  { bg: ["#FFB8CC", "#FFECF1"], tray: "#C2456E", trayDark: "#8A2A4B", wall: "#CF6684", wallDark: "#96405B", tiles: ["#FFF7F9", "#FBE3EA"], motif: "heart" },     // 6 Full House
  { bg: ["#F3D9B5", "#FFF6E6"], tray: "#9A6A3E", trayDark: "#6B4523", wall: "#C08F5E", wallDark: "#855A30", tiles: ["#FFFBF3", "#F6EAD6"], motif: "cloud" },     // 7 Pillow Maze
  { bg: ["#B3BEFF", "#E8ECFF"], tray: "#4450B8", trayDark: "#2A337F", wall: "#6B78DD", wallDark: "#3C479E", tiles: ["#F6F7FF", "#E4E7FB"], motif: "star" },      // 8 Dream Team
  { bg: ["#A7A2F0", "#E4DDFF"], tray: "#3B2F8F", trayDark: "#241C63", wall: "#5B4DC0", wallDark: "#30267A", tiles: ["#F7F5FF", "#E7E2FA"], motif: "moon" },      // 9 Night Train
  { bg: ["#9FE3E6", "#E6FAFA"], tray: "#22808C", trayDark: "#125660", wall: "#3D95A1", wallDark: "#1F6570", tiles: ["#F3FEFF", "#DDF3F4"], motif: "bubble" },    // 10 Safe and Sound
  { bg: ["#CDEB9A", "#F4FCE0"], tray: "#558120", trayDark: "#3E6311", wall: "#739F3D", wallDark: "#4A6E1F", tiles: ["#FBFFF2", "#EAF5D3"], motif: "diamond" },   // 11 Side Tracks
  { bg: ["#E5B8F4", "#FBEFFF"], tray: "#8E3FA8", trayDark: "#622377", wall: "#A565B8", wallDark: "#74408A", tiles: ["#FEF8FF", "#F2E2F8"], motif: "zzz" },       // 12 Hide and Sleep
  { bg: ["#FFC6DD", "#FFF5DC"], tray: "#C84274", trayDark: "#9C2A56", wall: "#D9668F", wallDark: "#9E3A62", tiles: ["#FFF9FB", "#FDE6EE"], motif: "confetti" },  // 13 Pajama Party
  { bg: ["#B5C7F2", "#EAF0FF"], tray: "#34437A", trayDark: "#1F2A54", wall: "#566AB0", wallDark: "#333F78", tiles: ["#F5F7FF", "#E2E7F7"], motif: "fish" },      // 14 Midnight Snack
  { bg: ["#A3D4F0", "#E2F3FB"], tray: "#1F6591", trayDark: "#124466", wall: "#3F8CBB", wallDark: "#1F5F87", tiles: ["#F4FBFF", "#DDEDF6"], motif: "zzz" },       // 15 Deep Sleep
  { bg: ["#E3D6C6", "#F8F3EC"], tray: "#70625A", trayDark: "#4A3F39", wall: "#978679", wallDark: "#65574D", tiles: ["#FDFBF8", "#EFE8E0"], motif: "patch" },     // 16 Rail Yard
  { bg: ["#FFD3A0", "#FFF3E0"], tray: "#A65B1E", trayDark: "#74390B", wall: "#B5743C", wallDark: "#7D4A1C", tiles: ["#FFFAF2", "#FAEAD5"], motif: "key" },       // 17 Under Lock and Key
  { bg: ["#C6E2FF", "#FFEFF6"], tray: "#5372BB", trayDark: "#3A5599", wall: "#86A4E6", wallDark: "#4F6FB5", tiles: ["#F8FBFF", "#E9EFFB"], motif: "cloud" },     // 18 Pillow Fort
  { bg: ["#BDB8F5", "#FBF3D2"], tray: "#4A3F9E", trayDark: "#2E2670", wall: "#7468CF", wallDark: "#463B99", tiles: ["#FAF8FF", "#ECE8FA"], motif: "moon" },      // 19 Full Moon
  { bg: ["#FFC4E6", "#E8F0FF"], tray: "#B9479B", trayDark: "#822C6C", wall: "#DB74BE", wallDark: "#9A4183", tiles: ["#FFF8FD", "#FAE4F3"], motif: "heart" },     // 20 Sweet Dreams
  { bg: ["#B7E8D8", "#EFFBF6"], tray: "#3A7D78", trayDark: "#235551", wall: "#54978F", wallDark: "#2F6B65", tiles: ["#F5FFFC", "#DFF3ED"], motif: "paw" },       // 21 Sleepwalkers
  { bg: ["#F0CDB0", "#FFF4EA"], tray: "#A8563A", trayDark: "#753521", wall: "#CF8163", wallDark: "#964D34", tiles: ["#FFF9F4", "#F8E6D9"], motif: "yarn" },      // 22 Cat Tower
  { bg: ["#C3CFEA", "#F2F5FC"], tray: "#4B5A8C", trayDark: "#303B63", wall: "#7484BA", wallDark: "#48568A", tiles: ["#F8FAFF", "#E6EAF5"], motif: "moon" },      // 23 Moonlight
  { bg: ["#B6EBA5", "#F0FCEA"], tray: "#37843A", trayDark: "#266A2B", wall: "#4C9C63", wallDark: "#2B6B40", tiles: ["#F7FFF4", "#E2F5DC"], motif: "leaf" },      // 24 Catnip Club
  { bg: ["#A9E0FF", "#FFF6D6"], tray: "#3479B4", trayDark: "#235C91", wall: "#62A8E3", wallDark: "#3476B0", tiles: ["#F6FCFF", "#E2F1FB"], motif: "cloud" },     // 25 Window Seat
  { bg: ["#D2D8E8", "#F6F7FB"], tray: "#566080", trayDark: "#394060", wall: "#7F8AAE", wallDark: "#525C80", tiles: ["#FAFBFE", "#E8EBF3"], motif: "yarn" },      // 26 Purr Factory
  { bg: ["#9FB0F5", "#DCD6FF"], tray: "#2C2F7E", trayDark: "#1A1C55", wall: "#4A50B5", wallDark: "#2A2E7A", tiles: ["#F5F6FF", "#E1E3FA"], motif: "star" },      // 27 Starry Night
  { bg: ["#FFE7A3", "#FFF1F7"], tray: "#8A3F9E", trayDark: "#5F2670", wall: "#A468B5", wallDark: "#733F85", tiles: ["#FFFAFF", "#F5E6F8"], motif: "paw" },       // 28 Nine Lives
];
// Blend two "#RRGGBB" colors: v = 0 gives the first, v = 1 the second.
function mix(a, b, v) {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map(i => Math.round(lerp(p(a, i), p(b, i), v)).toString(16).padStart(2, "0")).join("");
}
for (const lk of LOOKS) lk.soft = mix(lk.wall, "#FFFFFF", 0.45);     // a pale version, for the empty level beds on the home screen

/* ---------- chapters past the 28 hand-made ones ----------
   The game is built to grow to 100 chapters (2500 levels). Chapters 1 to 28 have their own
   names and looks. After that, a name is made from two word lists and a look is a blend of
   two of the 28 looks with the colors turned around the color wheel. The same chapter number
   always gives the same name and look. Every look is checked so text stays easy to read:
   dark text on the sky and tiles, white text on the board color, both at least 4.5 to 1. */
const NAME_A = ["Sleepy", "Cozy", "Snug", "Quiet", "Lazy", "Fluffy", "Warm", "Drowsy", "Golden", "Velvet", "Purring", "Misty", "Gentle"];
const NAME_B = ["Hideout", "Corner", "Garden", "Attic", "Hammock", "Basket", "Sunbeam", "Teacup", "Porch", "Bookshelf", "Lantern", "Meadow"];
// Titles and background accents echo the puzzles on each chapter page.
const PUZZLE_THEMES = [
  ["Knitting Basket", "yarn"], ["Heart Hollow", "heart"], ["Zigzag Quilts", "patch"], ["Family Yarn", "yarn"],
  ["Matching Rugs", "diamond"], ["Rug Runners", "patch"], ["Tiny Guests", "fish"], ["Paw Prints", "paw"],
  ["Looking Glass", "diamond"], ["A Heart of Cats", "heart"], ["Family Rescue", "key"], ["Patchwork", "patch"],
  ["Teacup Cafe", "bubble"], ["Window Seat 54", "cloud"], ["Long Loungers", "zzz"], ["Little Houses", "heart"],
  ["Twin Beds", "bean"], ["Moon and Stars", "moon"], ["Winding Paths", "leaf"], ["Cozy Reunion", "star"],
  ["Top Bunk", "bunk"], ["Spare Keys", "key"], ["Pillow Island", "cloud"], ["Little Sleepers", "paw"],
  ["Stairway to Bed", "leaf"], ["Double Decker", "bunk"], ["Dream Hourglass", "diamond"], ["Stretch and Yawn", "zzz"],
  ["Bedtime Books", "patch"], ["Shooting Stars", "star"], ["Family Cuddle", "heart"], ["Goodnight, Bean", "moon"],
];
const LATE_CHAPTERS = [
  ["Pajama Party", "heart"], ["Mitten Weather", "patch"], ["Little Boats", "cloud"], ["Mushroom Cottage", "leaf"],
  ["Cloud Pillows", "cloud"], ["Lantern Lane", "moon"], ["Garden Gate", "leaf"], ["Two Thousand Dreams", "star"],
  ["Sunrise Stretch", "bean"], ["Breakfast Table", "bubble"], ["Butterfly Naps", "paw"], ["Laundry Basket", "yarn"],
  ["Picnic Blanket", "patch"], ["Rainbow Quilt", "heart"], ["Seaside Snooze", "fish"], ["Good Morning, Bean", "heart"],
  ["Harbor Lights", "fish"],
  ["Kites in Bloom", "leaf"],
  ["Rain on the Roof", "cloud"],
  ["Keys to the Castle", "key"],
  ["Paw in Hand", "paw"],
  ["Apple Orchard", "leaf"],
  ["Home by Sea", "fish"],
  ["A Paper Crown", "star"],
  ["Coffee for Two", "bubble"],
  ["Up on the Hill", "cloud"],
  ["Starlight Paws", "moon"],
  ["Always, Bean", "heart"],
];
function chapterTitle(n) {
  const name = chapterName(n), suffix = " " + (n + 1);
  return name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}
function chapterName(n) {                       // n counts from 0
  if (LATE_CHAPTERS[n - 72]) return LATE_CHAPTERS[n - 72][0];
  if (PUZZLE_THEMES[n - 40]) return PUZZLE_THEMES[n - 40][0];
  if (n < CHAPTER_KEYS.length) return t(CHAPTER_KEYS[n]);
  const k = n - CHAPTER_KEYS.length;            // 13 x 12 = 156 different names before any comes back
  return NAME_A[(k * 5 + 2) % NAME_A.length] + " " + NAME_B[(k * 7 + 3) % NAME_B.length];
}
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbHex = c => "#" + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
function luminance(h) {
  const c = hexRGB(h).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
// Turn a color around the color wheel by "deg" degrees, keeping how light and how strong it is.
function hueShift(h, deg) {
  let [r, g, b] = hexRGB(h).map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60;
  }
  hh = ((hh + deg) % 360 + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2;
  const seg = Math.floor(hh / 60);
  [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][seg] || [c, x, 0];
  return rgbHex([r, g, b].map(v => (v + m) * 255));
}
// Make a color darker (toward "to" = black) or lighter (toward white) until the test passes.
function nudge(h, to, ok) { for (let i = 0; i < 60 && !ok(h); i++) h = mix(h, to, 0.06); return ok(h) ? h : to; }
const MOTIFS = ["bean", "diamond", "key", "patch", "leaf", "heart", "cloud", "star", "moon", "bubble", "zzz", "confetti", "fish", "paw", "yarn"];
const lookCache = {};
function lookFor(n) {
  n = Math.max(0, Math.floor(n) || 0);
  if (n < LOOKS.length) return LOOKS[n];
  if (lookCache[n]) return lookCache[n];
  const k = n - LOOKS.length;
  const A = LOOKS[(k * 7 + 3) % LOOKS.length], B = LOOKS[(k * 11 + 8) % LOOKS.length];
  const deg = 25 + (k * 47) % 310;
  const blend = key => hueShift(mix(A[key], B[key], 0.5), deg);
  const lk = {
    bg: [0, 1].map(i => hueShift(mix(A.bg[i], B.bg[i], 0.5), deg)),
    tiles: [0, 1].map(i => hueShift(mix(A.tiles[i], B.tiles[i], 0.5), deg)),
    tray: blend("tray"), trayDark: blend("trayDark"), wall: blend("wall"), wallDark: blend("wallDark"),
    motif: LATE_CHAPTERS[n - 72]?.[1] || (PUZZLE_THEMES[n - 40] ? PUZZLE_THEMES[n - 40][1] : MOTIFS[(k * 5 + 1) % MOTIFS.length]),
  };
  const inkOK = c => contrast(c, INK) >= 4.6;
  lk.bg = lk.bg.map(c => nudge(c, "#FFFFFF", inkOK));
  lk.tiles = lk.tiles.map(c => nudge(c, "#FFFFFF", inkOK));
  lk.tray = nudge(lk.tray, "#000000", c => contrast(c, "#FFFFFF") >= 4.6);
  lk.trayDark = nudge(lk.trayDark, "#000000", c => luminance(c) < luminance(lk.tray) * 0.7);
  lk.wallDark = nudge(lk.wallDark, "#000000", c => luminance(c) < luminance(lk.wall) * 0.7);
  lk.soft = mix(lk.wall, "#FFFFFF", 0.45);
  return (lookCache[n] = lk);
}

/* ---------- Christmas, by the local calendar ---------- */
const forceXmas = /[?&]xmas=1(?:&|$)/.test(window.location && window.location.search);
function isXmas(date = new Date()) {
  const month = date.getMonth(), day = date.getDate();
  return forceXmas || (month === 11 && day >= 15) || (month === 0 && day <= 6);
}
// January belongs to the December just gone. Zero means the season is over.
function christmasYear(date = new Date()) {
  return isXmas(date) ? date.getFullYear() - (date.getMonth() === 0 ? 1 : 0) : 0;
}
const cleanXmasYear = v => Number.isInteger(v) && v > 0 && v <= 9999 ? v : 0;
let xmasYear = christmasYear();

/* ---------- saved on this device ---------- */
// Never rotate a v47 checksum into a slot that v46 can rewrite.
const SAVE_KEY = "dropthebean.save.v3";
const legacyKey = "dropthebean.save.v2";
// As in tools/levels.js, lower ids follow all starting ids in top-bed order.
// A hidden layer already counts as a key, but occupies no extra squares.
function bedLayers(level) {
  const layers = level.beds.slice();
  level.beds.forEach((b, top) => {
    if (!b.under) return;
    layers[top] = { ...b, lower: layers.length };
    layers.push({ ...b.under, cells: b.cells, need: b.cells.length, top, r: b.r, c: b.c });
  });
  return layers;
}
function layoutHash(value) {
  const json = JSON.stringify(value), multiply = Math.imul;
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) hash = multiply(hash ^ json.charCodeAt(i), 16777619);
  return hash;
}
const CATALOG_ID = 2698191699; // generated by tools/make-manifest.js
// Validate once, before even trying to recover a save. A partial release can't
// tell a damaged Continue board from a board whose level hasn't loaded.
function usableLevels(levels) {
  // A cached v47 main would accept any newer core. Require the reverse handshake.
  if (window.beanStartup && window.beanStartup.main !== GAME_VERSION) return false;
  if (levels.length !== MAX_CHAPTERS * CHAPTER_SIZE || (layoutHash(levels) >>> 0) !== CATALOG_ID) return false;
  if (window.BOARDS46 && !usableBoards46()) return false;
  if (!window.REORDERED_LEVELS || (layoutHash([[...window.REORDERED_LEVELS], window.V46_SLOTS]) >>> 0) !== 2492182826) return false;
  return true;
}
// Run before pinning the catalog. At launch we check the identity of the
// entire validated array, without walking every cell and layer a second time.
function validBoards(levels) {
  const tiles = ".#cy^v<>" + RUGS + CAST.join("");
  const pos = n => Number.isSafeInteger(n) && n > 0;
  const pair = a => Array.isArray(a) && Number.isInteger(a[0]) && Number.isInteger(a[1]);
  for (const l of levels) {
    if (!l || !pos(l.rows) || !pos(l.cols) || !pos(l.time) || !pos(l.best) ||
        !Array.isArray(l.map) || l.map.length !== l.rows || !Array.isArray(l.beds) || !l.beds.length) return false;
    const cats = {};
    for (const row of l.map) {
      if (typeof row !== "string" || row.length !== l.cols) return false;
      for (const ch of row) {
        if (!tiles.includes(ch)) return false;
        if (CAST.includes(ch)) cats[ch] = (cats[ch] || 0) + 1;
      }
    }
    const inside = (r, c) => r >= 0 && r < l.rows && c >= 0 && c < l.cols;
    if (l.beds.some(b => !b || (b.under !== undefined && (!b.under ||
        Object.keys(b.under).some(k => k !== "color" && k !== "axis"))))) return false;
    const layers = bedLayers(l);
    if (layers.length > 7 || (layers.length > l.beds.length && /[c^v<>A-Z]/.test(l.map.join("")))) return false;
    for (const b of layers) {
      if (!b || !CAST.includes(b.color) || !Number.isInteger(b.r) || !Number.isInteger(b.c) ||
          !Array.isArray(b.cells) || !pos(b.need) || b.cells.length !== b.need ||
          (b.lock !== undefined && (!Number.isInteger(b.lock) || !layers[b.lock] || layers[b.lock] === b || b.lock === b.lower)) ||
          (b.axis !== undefined && !["h", "v"].includes(b.axis)) || cats[b.color] !== b.need) return false;
      delete cats[b.color];
      for (const a of b.cells) if (!pair(a) || !inside(b.r + a[0], b.c + a[1])) return false;
    }
    if (Object.keys(cats).length) return false;
    for (const list of [l.blankets, l.gates]) {
      if (list === undefined) continue;
      if (!Array.isArray(list)) return false;
      for (const a of list) if (!pair(a) || !inside(a[0], a[1])) return false;
    }
    for (const [r, c, key] of l.gates || []) {
      const owner = layers.find(b => b.color === l.map[r][c]);
      if (!owner || key === owner.color || key === owner.under?.color || !layers.some(b => b.color === key)) return false;
    }
    if (l.guide !== undefined && (!Array.isArray(l.guide) || !l.guide.every(g =>
      g && layers[g.bed] && Array.isArray(g.path) && g.path.every(pair)))) return false;
  }
  return true;
}
let levelsReady = false, checkingSave = true;
const SHOP_FILTERS = ["hat", "neck", "sets", "bedroom", "kitchen", "garden", "help", "favorites"];
// No room scripts are loaded yet. Check the ids against the visible catalog when opening it.
const shopId = id => typeof id === "string" && /^[a-z0-9_]{1,32}$/.test(id);
function cleanShop(shop = {}) {
  const filter = SHOP_FILTERS.includes(shop?.filter) ? shop.filter : "hat";
  const picks = {}, scroll = {};
  for (const key of SHOP_FILTERS) {
    if (shopId(shop?.picks?.[key])) picks[key] = shop.picks[key];
    if (Number.isFinite(shop?.scroll?.[key]) && shop.scroll[key] > 0) scroll[key] = Math.min(10000, Math.round(shop.scroll[key]));
  }
  const outfits = ["hat", "neck", "sets"].includes(shop?.outfits) ? shop.outfits : "hat";
  const room = ["bedroom", "kitchen", "garden"].includes(shop?.room) ? shop.room : "bedroom";
  return { filter, outfits, room, picks, scroll, ...(shopId(shop?.goal) ? { goal: shop.goal } : {}), affordable: shop?.affordable === true };
}
const cleanFavorites = ids => Array.isArray(ids) ? [...new Set(ids.filter(shopId))].slice(0, 256) : [];
// Three unsuccessful attempts earn a choice. Four means the free tuck was used.
function cleanPawHelp(raw) {
  return Object.fromEntries(Object.entries(raw || {}).filter(([i, n]) =>
    String(+i) === i && Number.isInteger(+i) && LEVELS[i] && Number.isInteger(n) && n >= 1 && n <= 4));
}
function fixTextSize(n) { return n === 1 || n === 2 ? n : 0; }
function freshSave(calm = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
  return { generation: 0, spent: 0, stars: {}, coins: 60, pu: { hint: 3, snooze: 2, treat: 1, hammer: 0, peek: 0, swipe: 0, bell: 0 }, purr: 0, peekGift: false, hammerGot: false, perfect: {}, hero: "k", cats: [], ownCats: {}, catGone: [], names: {}, hat: "", hats: [], wear: {},
    neck: "", necks: [], sound: true, music: true, quietMusic: false, track: 0, meow: 0, timer: false, textSize: 0, shapes: false, calm,
    daily: { last: "", streak: 0, borrowed: false }, setup: false, firstPlay: false, shapesSeen: false, keepsakesSeen: false, player: "", room: { own: [], put: {} }, roomView: 0,
    // notes: chapters whose love note she has read. chests: chapters whose treasure she opened.
    // gift: last opened, Daily naps won this week, whole weeks done, presents still waiting.
    // stats: cats tucked in, seconds played, longest daily streak, gifts opened, longest tuck chain.
    xmasGift: 0, favorites: [], shop: cleanShop(), legacyChapterStickers: 0,
    notes: [], chests: [], mem: {}, gift: { last: "", day: 0, weeks: 0, waiting: 0 }, stats: { cats: 0, time: 0, best: 0, gifts: 0, bestChain: 0 },
    // saving: when she last saved a backup (ms), how many levels she had then, the day she was last reminded
    saved: { at: 0, levels: 0, reminded: "" },
    // roll: perfect levels in a row now (3 stars, no powerups). rollBest: the most ever in a row.
    roll: 0, rollBest: 0,
    // twists: the twist cards she has seen (numbers into TWISTS in play.js). relaxSeen: the
    // "Go on without the timer" offer was shown once.
    pawHelp: {}, twists: [], relaxSeen: false, feather: false };
}
// Save loading runs before SONGS and TRACK_FILES are initialized.
const TRACK_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const CALM_MIX = 17;
const fixTrack = id => id === CALM_MIX || TRACK_IDS.includes(id) ? id : 0;
// Before v35, a starred finale counted as a chapter for stickers. Snapshot
// the two nested badges on load, before any new wins. Zero is final too.
function chapterBadges(value, stars) {
  if (value !== undefined) return value === 1 || value === 10 ? value : 0;
  let finales = 0;
  for (let i = CHAPTER_SIZE - 1; i < LEVELS.length; i += CHAPTER_SIZE) if (stars[i]) finales++;
  return finales >= 10 ? 10 : finales ? 1 : 0;
}
// Older meows fall back to Mrow.
const fixMeow = v => (Number.isInteger(v) && v >= 0 && v < MEOW_COUNT ? v : 0);
// A list of chapter numbers: whole numbers, each once, in order.
const chapList = list => (Array.isArray(list) ? list : []).filter((n, i, all) => Number.isInteger(n) && n >= 0 && n < MAX_CHAPTERS && all.indexOf(n) === i).sort((a, b) => a - b);
const starSum = sv => Object.values(sv.stars).reduce((a, b) => a + b, 0);
// "cats" lists cats that stay hers whatever her star count: the cat she already had
// as her own before cats needed stars is never taken away.
function keepHero(sv) { if (CAT_STARS[sv.hero] > starSum(sv) && !sv.cats.includes(sv.hero)) sv.cats.push(sv.hero); }
// Each cat's own outfit, { cat: [hat, neck] }: only cats she can choose and things she owns.
function cleanWear(w, s) {
  const out = {};
  if (w && typeof w === "object") for (const k of Object.keys(w)) {
    if (!(HEROES.includes(k) || madeCat(k, s)) || !Array.isArray(w[k])) continue;
    const hat = s.hats?.includes(w[k][0]) ? w[k][0] : "", neck = s.necks?.includes(w[k][1]) ? w[k][1] : "";
    if (hat || neck) out[k] = [hat, neck];
  }
  return out;
}
// Chapter pictures keep the name and outfit she finished with, even after a change.
function cleanMem(mem) {
  const out = {};
  if (!mem || typeof mem !== "object" || Array.isArray(mem)) return out;
  for (let n = 0; n < MAX_CHAPTERS; n++) {
    const pic = mem[n];
    if (!Array.isArray(pic) || pic.length !== 4) continue;
    const [cat, name, hat, neck] = pic;
    const coat = HEROES.includes(cat) ? cat : cleanCoat(cat);
    if (!coat || typeof name !== "string" || !name.trim()) continue;
    out[n] = [coat, catText(name.trim()), HATS.some(h => h.id === hat) ? hat : "", NECKS.some(q => q.id === neck) ? neck : ""];
  }
  return out;
}

// A spot belongs to this phone only. Check the board and each undo against the
// level before offering Continue. A bad spot should never cost her the whole save.
const SPOT_UNDO = 60;
// The 129 refitted boards have a separate layout revision. Keep the old
// arrow/lock version too (935 already had version 1 before the refit).
function refittedBoard(i) {
  if (!Number.isInteger(i)) return false;
  const n = i + 1;
  return n >= 180 && n <= 995 && n % 5 === 0 && n % 25 !== 0 &&
    n !== 505 && n !== 705 && n !== 905;
}
// One letter per moved board, in the original slot order (tools/rhythm.js).
const movedSpots = new Map(Array.from(window.REORDERED_LEVELS || [], (n, j) =>
  [n - 1, Math.floor((n - 1) / 25) * 25 + (window.V46_SLOTS || "").charCodeAt(j) - 97]));
const oldSpotVersion = i => +[707, 742, 787, 799, 816, 866, 873, 896, 935, 949, 957, 968, 971, 975, 999].includes(i + 1);
// A replay may be far from the next unplayed level. Keep Continue pointing
// at that puzzle, but never carry a drag, helper target or undo across maps.
function freshSpot(p, level, l) {
  const balls = [], covered = new Set();
  let catsLeft = 0;
  const beds = l.beds.map(({ r, c, need, cells }, id) => {
    for (const [y, x] of cells) covered.add((r + y) * l.cols + c + x);
    return { id, r, c, need };
  });
  const cats = l.map.map((row, r) => [...row].map((color, c) => {
    if (color === "y") balls.push([r, c]);
    if (!CAST.includes(color)) return null;
    catsLeft++;
    return { color, seed: (r * l.cols + c) * .19, hidden: false, gate: null, peek: 1 };
  }));
  for (const [r, c, key] of l.gates || []) cats[r][c].gate = key;
  for (const [r, c] of l.blankets || []) {
    const i = r * l.cols + c;
    cats[r][c].hidden = ![i - l.cols, i + l.cols, c ? i - 1 : -1, c + 1 < l.cols ? i + 1 : -1].some(k => covered.has(k));
  }
  const boards = l.map.map(row => [...row].map(ch => +(ch === "c")));
  return { level, version: movedSpots.has(level) ? 2 : 0, layout: layoutHash(l) >>> 0,
    daily: p.daily, day: p.day, timeLeft: l.time, usedPowerup: false, snoozed: false,
    board: { beds, cats, boards, balls, catsLeft, slides: 0, purrs: 0 }, undo: [] };
}
// Store the exact map with the attempt (including its Restart). Never
// trust an arbitrary map from storage as executable puzzle data.
const BOARDS49 = {
  1875: {"rows":8,"cols":6,"map":["##.m##","k.....","....oo","....^k","gk.pgm","......","..p...","##..##"],"beds":[{"color":"o","need":2,"r":5,"c":2,"cells":[[0,0],[0,1]]},{"color":"p","need":2,"r":7,"c":2,"cells":[[0,0],[0,1]]},{"color":"m","need":2,"r":3,"c":2,"cells":[[0,0],[0,1]]},{"color":"k","need":3,"r":5,"c":4,"cells":[[0,0],[0,1],[1,0]],"lock":2},{"color":"g","need":2,"r":1,"c":1,"cells":[[0,0],[0,1]],"lock":0}],"best":46,"time":110},
  1899: {"rows":8,"cols":5,"map":["#.#..","....m",".p.g.","..o..",".g...","go..k","..g..","##b##"],"beds":[{"color":"o","need":2,"r":0,"c":3,"cells":[[0,0],[1,0]]},{"color":"k","need":1,"r":6,"c":4,"cells":[[0,0]]},{"color":"p","need":1,"r":3,"c":4,"cells":[[0,0]]},{"color":"m","need":1,"r":6,"c":3,"cells":[[0,0]]},{"color":"b","need":1,"r":2,"c":2,"cells":[[0,0]]},{"color":"g","need":4,"r":1,"c":0,"cells":[[0,0],[0,1],[0,2],[1,0]],"lock":2}],"best":36,"time":85,"gates":[[6,2,"p"]]},
  1934: {"rows":5,"cols":5,"map":["bw.g.","p...k",".ww.g","..#g.","..#g."],"beds":[{"color":"w","need":3,"r":0,"c":1,"cells":[[0,1],[1,0],[1,1]]},{"color":"b","need":1,"r":3,"c":4,"cells":[[0,0]]},{"color":"k","need":1,"r":1,"c":3,"cells":[[0,0]],"under":{"color":"p"}},{"color":"g","need":4,"r":3,"c":0,"cells":[[0,0],[0,1],[1,0],[1,1]]}],"best":26,"time":75},
  1950: {"rows":8,"cols":6,"map":["b.##..","....bm","kw..k.","#....#","#g...#","...b.g","w..m.p","w.##.."],"beds":[{"color":"k","need":2,"r":2,"c":2,"cells":[[0,0],[0,1]],"axis":"h"},{"color":"m","need":2,"r":5,"c":1,"cells":[[0,0],[1,0]],"lock":0},{"color":"b","need":3,"r":4,"c":2,"cells":[[0,0],[0,1],[1,0]]},{"color":"g","need":2,"r":3,"c":2,"cells":[[0,0],[0,1]]},{"color":"w","need":3,"r":0,"c":1,"cells":[[0,0],[1,0],[1,1]]},{"color":"p","need":1,"r":4,"c":4,"cells":[[0,0]]}],"best":38,"time":95},
  1953: {"rows":8,"cols":6,"map":["..mp..","...kp.","....b.","...g..","...ogp","#.g.o#","...w..","#.w..#"],"beds":[{"color":"b","need":1,"r":7,"c":4,"cells":[[0,0]],"lock":3},{"color":"p","need":3,"r":4,"c":1,"cells":[[0,0],[1,0],[2,0]]},{"color":"k","need":1,"r":1,"c":2,"cells":[[0,0]]},{"color":"w","need":2,"r":2,"c":2,"cells":[[0,0],[0,1]]},{"color":"m","need":1,"r":0,"c":4,"cells":[[0,0]]},{"color":"g","need":3,"r":0,"c":0,"cells":[[0,0],[0,1],[1,1]]},{"color":"o","need":2,"r":3,"c":0,"cells":[[0,0],[0,1]]}],"gates":[[2,4,"m"]],"best":45,"time":105},
  1983: {"rows":6,"cols":6,"map":["..#...","..k#.g","..m...","......","m.m.g.","m.kkgk"],"beds":[{"color":"g","need":3,"r":0,"c":4,"cells":[[0,0],[0,1],[1,0]],"axis":"v"},{"color":"k","need":4,"r":2,"c":0,"cells":[[0,0],[0,1],[1,1],[2,1]]},{"color":"m","need":4,"r":2,"c":3,"cells":[[0,2],[1,0],[1,1],[1,2]]}],"best":26,"time":70},
  1987: {"rows":6,"cols":6,"map":[".p#.g.","..p#..","..km.k","..w...","...wk.","...mk."],"beds":[{"color":"k","need":4,"r":4,"c":0,"cells":[[0,0],[0,1],[0,2],[1,1]]},{"color":"p","need":2,"r":1,"c":0,"cells":[[0,0],[1,0]]},{"color":"w","need":2,"r":3,"c":0,"cells":[[0,0],[0,1]]},{"color":"g","need":1,"r":5,"c":2,"cells":[[0,0]]},{"color":"m","need":2,"r":2,"c":4,"cells":[[0,0],[1,0]]}],"gates":[[0,4,"w"]],"best":28,"time":85},
  2048: {"rows":8,"cols":6,"map":[".p....",".gp...",".w..mm",".bm...","...o.b","#..k.#","...o..","#kw..#"],"beds":[{"color":"b","need":2,"r":0,"c":3,"cells":[[0,0],[0,1]],"lock":2},{"color":"k","need":2,"r":3,"c":4,"cells":[[0,0],[1,0]]},{"color":"o","need":2,"r":1,"c":0,"cells":[[0,0],[1,0]]},{"color":"p","need":2,"r":1,"c":3,"cells":[[0,0],[1,0]]},{"color":"m","need":3,"r":4,"c":1,"cells":[[0,0],[1,0],[1,1]]},{"color":"g","need":1,"r":0,"c":2,"cells":[[0,0]]},{"color":"w","need":2,"r":5,"c":4,"cells":[[0,0],[1,0]]}],"gates":[[3,2,"g"],[2,5,"b"]],"best":49,"time":115},
  2051: {"rows":6,"cols":6,"map":["##..##","..gb..","..b...",".k..p.","...g..","k..p.."],"beds":[{"color":"p","need":2,"r":1,"c":4,"cells":[[0,0],[1,0]]},{"color":"k","need":2,"r":1,"c":1,"cells":[[0,0],[1,0]]},{"color":"b","need":2,"r":3,"c":5,"cells":[[0,0],[1,0]]},{"color":"g","need":2,"r":3,"c":0,"cells":[[0,0],[1,0]]}],"best":21,"time":55},
  2073: {"rows":6,"cols":6,"map":[".#..#.","g.....","w.....","..k...","w.b..b",".gk.##"],"beds":[{"color":"w","need":2,"r":3,"c":4,"cells":[[0,0],[1,0]]},{"color":"g","need":2,"r":3,"c":1,"cells":[[0,0],[1,0]]},{"color":"k","need":2,"r":2,"c":1,"cells":[[0,0],[0,1]]},{"color":"b","need":2,"r":2,"c":3,"cells":[[0,1],[0,0]]}],"best":22,"time":80},
  2110: {"rows":8,"cols":6,"map":["oko...",".kkb..","....og",".#g.#.","...w..","m...w.",".pm...",".p...."],"beds":[{"color":"o","need":3,"r":2,"c":1,"cells":[[0,0],[0,1],[0,2]]},{"color":"g","need":2,"r":1,"c":4,"cells":[[0,0],[0,1]]},{"color":"p","need":2,"r":6,"c":3,"cells":[[0,0],[0,1]],"lock":0},{"color":"b","need":1,"r":3,"c":5,"cells":[[0,0]]},{"color":"w","need":2,"r":2,"c":0,"cells":[[0,0],[1,0]]},{"color":"k","need":3,"r":0,"c":3,"cells":[[0,0],[0,1],[0,2]]},{"color":"m","need":2,"r":7,"c":2,"cells":[[0,0],[0,1]],"lock":5}],"blankets":[[0,0],[0,1]],"best":44,"time":110},
  2118: {"rows":8,"cols":6,"map":["k.m.wg",".o.p..","..ow..","m.....",".ob.mp","......","k.....",".#..#."],"beds":[{"color":"g","need":1,"r":1,"c":5,"cells":[[0,0]]},{"color":"b","need":1,"r":5,"c":0,"cells":[[0,0]]},{"color":"p","need":2,"r":1,"c":4,"cells":[[0,0],[1,0]]},{"color":"m","need":3,"r":2,"c":4,"cells":[[0,1],[1,0],[1,1]]},{"color":"k","need":2,"r":5,"c":2,"cells":[[0,0],[1,0]]},{"color":"o","need":3,"r":5,"c":3,"cells":[[0,0],[1,0],[2,0]]},{"color":"w","need":2,"r":3,"c":2,"cells":[[0,0],[0,1]]}],"best":42,"time":105},
  2125: {"rows":8,"cols":6,"map":["..##Oo","..o..O",".#..#.","...p..","gb....","w#w.#k","m.w..k","m.##.k"],"beds":[{"color":"m","need":2,"r":4,"c":3,"cells":[[0,0],[1,0]]},{"color":"o","need":2,"r":3,"c":0,"cells":[[0,0],[0,1]]},{"color":"p","need":1,"r":6,"c":4,"cells":[[0,0]]},{"color":"k","need":3,"r":2,"c":5,"cells":[[0,0],[1,0],[2,0]]},{"color":"g","need":1,"r":1,"c":0,"cells":[[0,0]]},{"color":"w","need":3,"r":2,"c":2,"cells":[[0,0],[0,1],[1,0]]},{"r":1,"c":3,"cells":[[0,0]],"need":1,"color":"b"}],"blankets":[[0,5],[5,0]],"best":41,"time":95},
  2138: {"rows":7,"cols":6,"map":["om.B..","...g..","wwW...","....w.","mk...m","#pW.b.","##w..b"],"beds":[{"color":"p","need":1,"r":3,"c":5,"cells":[[0,0]]},{"color":"k","need":1,"r":3,"c":1,"cells":[[0,0]]},{"color":"g","need":1,"r":1,"c":0,"cells":[[0,0]]},{"color":"b","need":2,"r":0,"c":4,"cells":[[0,0],[1,0]]},{"color":"w","need":4,"r":1,"c":3,"cells":[[0,2],[1,0],[1,1],[1,2]]},{"color":"m","need":3,"r":3,"c":2,"cells":[[0,1],[1,0],[1,1]]},{"r":1,"c":1,"cells":[[0,0]],"need":1,"color":"o"}],"gates":[[1,3,"k"]],"best":46,"time":115},
  2152: {"rows":7,"cols":6,"map":["#B..P#","....pg","......","wpog..","kb..b.","kg.k..","...m##"],"beds":[{"color":"k","need":3,"r":2,"c":4,"cells":[[0,0],[1,0],[1,1]]},{"color":"p","need":2,"r":4,"c":2,"cells":[[0,0],[1,0]]},{"color":"g","need":3,"r":1,"c":2,"cells":[[0,0],[0,1],[1,0]]},{"color":"b","need":2,"r":0,"c":2,"cells":[[0,0],[0,1]]},{"color":"m","need":1,"r":2,"c":3,"cells":[[0,0]]},{"r":1,"c":0,"cells":[[0,0]],"need":1,"color":"w"},{"r":4,"c":3,"cells":[[0,0]],"need":1,"color":"o"}],"best":45,"time":105}
};
function spotMap(p) {
  if (!Number.isInteger(p?.level) || !LEVELS[p.level]) return null;
  if (!p.original) return LEVELS[p.level];
  const map = BOARDS49[p.level + 1] || window.BOARDS46?.[p.level + 1];
  return map && sameValue(p.original, map) ? map : null;
}
// Resolve numbering before replacements. A v47 attempt already uses
// the destination, including early saves with layout 1.
function spotDestination(p) {
  const version = p.version ?? 0;
  if (!Number.isInteger(p.level)) return {};
  const moved = version === oldSpotVersion(p.level) && movedSpots.has(p.level);
  const level = moved ? movedSpots.get(p.level) : p.level;
  const fresh = LEVELS[level]?.refit && (version === 0 || (version === 2 && movedSpots.has(level))) &&
    (p.layout === undefined || p.layout === 1) && p.board;
  return { level, moved, fresh };
}
function usableBoards46() {
  return window.BOARDS46 && (layoutHash(window.BOARDS46) >>> 0) === 581286841 &&
    LEVELS.every((l, i) => !!l.refit === !!window.BOARDS46[i + 1]);
}
// Inspect live slots, never preservedSpots. Journals store both turns
// as strings, while conflict choices hold the objects.
function needsBoards46(raw) {
  if (!raw || !raw.includes("board")) return false;
  try {
    const record = JSON.parse(raw);
    const games = record.body ? [JSON.parse(record.base), JSON.parse(record.body)] :
      record.local ? [record.local, record.remote] : [record];
    return games.some(g => [g?.spot, g?.dailySpot].some(p => p && ((p.original && !BOARDS49[p.level + 1]) || spotDestination(p).fresh)));
  } catch (e) { return false; } // normal validation handles damaged copies
}
function moveSpot(game, key) {
  const p = game[key];
  if (!p || !Number.isInteger(p.level)) return;
  const { level, moved, fresh } = spotDestination(p), l = LEVELS[level];
  if (!fresh && !moved) return;
  const original = fresh && window.BOARDS46?.[level + 1];
  if (fresh && !original) return; // a missing file must never reset a turn
  const migrate = q => ({ ...q, level, version: movedSpots.has(level) ? 2 : 0,
    layout: original ? layoutHash(original) >>> 0 : 1, ...(original ? { original } : {}) });
  let next = migrate(p);
  if (p.restart) next.restart = migrate(p.restart);
  // An invalid old snapshot cannot be played. Keep the raw record too.
  if (fresh && !cleanSpot(JSON.parse(JSON.stringify(next)))) next = freshSpot(p, level, l);
  if (!cleanSpot(JSON.parse(JSON.stringify(next)))) return; // protectSpots keeps the original
  game.preservedSpots = [...(Array.isArray(game.preservedSpots) ? game.preservedSpots : []), p];
  game[key] = next;
  if (p.daily && game.daily.pick === p.level) {
    game.daily.pick = level;
    if (moved && !game.stars[level]) game.daily.borrowed = true;
  }
}
const retiredSpot = p => p && refittedBoard(p.level) && p.layout === undefined && [0, 1].includes(p.version ?? 0);
function dropRetiredSpots(game) {
  for (const key of ["spot", "dailySpot"]) if (retiredSpot(game[key])) delete game[key];
  if (Array.isArray(game.preservedSpots)) {
    game.preservedSpots = game.preservedSpots.filter(p => !retiredSpot(p));
    if (!game.preservedSpots.length) delete game.preservedSpots;
  }
  return game;
}
function cleanSpot(p, nested = false) {
  const l = spotMap(p);
  if (!p || !Number.isInteger(p.level) || !l || typeof p.daily !== "boolean" ||
      (LEVELS[p.level].refit && p.layout !== (layoutHash(l) >>> 0)) ||
      (refittedBoard(p.level) && p.layout !== 1) ||
      !Number.isFinite(p.timeLeft) || p.timeLeft <= 0 || p.timeLeft > l.time + 30 || typeof p.usedPowerup !== "boolean" ||
      typeof p.snoozed !== "boolean" || !Array.isArray(p.undo)) return null;
  if (p.day !== undefined && !saveDay(p.day)) return null;
  if (p.version !== undefined && !saveCount(p.version, 255)) return null;
  if (p.layout !== undefined && !saveCount(p.layout, 0xffffffff)) return null;
  for (const key of ["requestedGuide", "teaching"]) if (typeof p[key] !== "boolean") delete p[key];
  if (Array.isArray(p.rescued)) p.rescued = p.rescued.slice(-SPOT_UNDO).filter(k => typeof k === "string" && k.length <= 4096);
  else delete p.rescued;
  const layers = bedLayers(l), yarn = l.map.join("").split("y").length - 1;
  const grid = a => Array.isArray(a) && a.length === l.rows && a.every(row => Array.isArray(row) && row.length === l.cols);
  const inside = (r, c) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < l.rows && c >= 0 && c < l.cols;
  // Blocks she knocked away with Paw Swipe are floor for the rest of the attempt.
  const opened = Array.isArray(p.opened) ? p.opened : [], gone = new Set();
  if (opened.length > l.rows * l.cols) return null;
  for (const a of opened) {
    if (!Array.isArray(a) || a.length !== 2 || !inside(a[0], a[1]) || l.map[a[0]][a[1]] !== "#") return null;
    gone.add(a[0] * l.cols + a[1]);
  }
  p.opened = opened; p.freed = p.freed === true;
  p.purrs = Number.isSafeInteger(p.purrs) && p.purrs > 0 && p.purrs < 1000 ? p.purrs : 0;
  function valid(s) {
    if (!s || !Number.isSafeInteger(s.slides) || s.slides < 0 || !grid(s.cats) || !grid(s.boards) ||
        !Array.isArray(s.beds) || !s.beds.length || s.beds.length > l.beds.length ||
        !Array.isArray(s.balls) || s.balls.length !== yarn) return false;
    if (!saveCount(s.purrs, 999)) delete s.purrs;
    const left = {}, taken = new Set();
    let count = 0;
    for (let r = 0; r < l.rows; r++) for (let c = 0; c < l.cols; c++) {
      const ch = l.map[r][c], cat = s.cats[r][c], board = s.boards[r][c];
      if (ch === "c" ? board !== 1 && board !== 2 : board !== 0) return false;
      if (cat === null) continue;
      if (!cat || !CAST.includes(ch) || cat.color !== ch || !Number.isFinite(cat.seed) || Math.abs(cat.seed) > 1e6 ||
          typeof cat.hidden !== "boolean" || cat.peek !== 1 || !(cat.gate === null || CAST.includes(cat.gate))) return false;
      left[ch] = (left[ch] || 0) + 1;
      count++;
    }
    function occupy(r, c, color) {
      if (!inside(r, c)) return false;
      const k = r * l.cols + c;
      const rug = rugColor(l.map[r][c]);
      if (rug && rug !== color) return false;
      if (taken.has(k) || (l.map[r][c] === "#" && !gone.has(k)) || s.cats[r][c] || s.boards[r][c] === 2) return false;
      taken.add(k);
      return true;
    }
    for (const b of s.beds) {
      if (!b || !Number.isInteger(b.id) || !layers[b.id] || !inside(b.r, b.c)) return false;
      const src = layers[b.id];
      if (src.under) {
        if (left[src.under.color] !== src.need) return false;
        delete left[src.under.color];
      }
      if (!left[src.color] || b.need !== left[src.color] || b.need > src.need) return false;
      delete left[src.color];
      for (const [dr, dc] of src.cells) if (!occupy(b.r + dr, b.c + dc, src.color)) return false;
    }
    return count === s.catsLeft && !Object.keys(left).length && s.balls.every(a =>
      Array.isArray(a) && a.length === 2 && occupy(a[0], a[1]) && !"c^v<>".includes(l.map[a[0]][a[1]]));
  }
  if (!valid(p.board)) return null;
  if (p.restart && (nested || p.restart.level !== p.level || p.restart.daily !== p.daily ||
      p.restart.version !== p.version || spotMap(p.restart) !== l || !cleanSpot(p.restart, true))) delete p.restart;
  if (p.safe && !valid(p.safe)) delete p.safe;
  p.pending = Array.isArray(p.pending) ? p.pending.slice(-SPOT_UNDO).filter(valid) : [];
  if (typeof p.timer !== "boolean") delete p.timer;
  if (!Number.isFinite(p.peekLeft) || p.peekLeft <= 0 || p.peekLeft > 5) delete p.peekLeft;
  if (p.avoid && (!inside(p.avoid.r, p.avoid.c) || !Number.isFinite(p.avoid.left) || p.avoid.left <= 0 || p.avoid.left > 2.61)) delete p.avoid;
  p.undo = p.undo.slice(-SPOT_UNDO);
  if (!p.undo.every(valid)) p.undo = [];
  // A paid finger demo can still be showing when she puts the phone down.
  const point = a => Array.isArray(a) && a.length === 2 && inside(a[0], a[1]);
  if (!Array.isArray(p.hint) || !p.hint.length || p.hint.length > 256 || !p.hint.every(g =>
    g && Number.isInteger(g.bed) && layers[g.bed] && point(g.start) && point(g.end) &&
    Array.isArray(g.path) && g.path.length && g.path.length <= 256 && g.path.every(d =>
      Array.isArray(d) && d.length === 2 && d.every(Number.isInteger) && Math.abs(d[0]) + Math.abs(d[1]) === 1))) p.hint = null;
  if (!saveCount(p.guideIdx, p.hint?.length || 0)) p.guideIdx = 0;
  return p;
}
let saveBlocked = false, saveWarned = false, saveNotice = "";
const openWarning = "Can’t open save. Restore in Settings.";
// Give back what each Hammer cost. Keep the message with the save she is looking at,
// so opening a backup and then tapping Cancel never shows a refund.
const hammerRefunds = new WeakMap();
function refundHammers(sv) {
  const n = Math.floor(Number(sv.pu.hammer));
  sv.pu.hammer = 0;
  if (!Number.isSafeInteger(n) || n <= 0) return;
  sv.coins = (Number(sv.coins) || 0) + n * 40;
  hammerRefunds.set(sv, n * 40);
}
function refundMessage() {
  const coins = hammerRefunds.get(S);
  hammerRefunds.delete(S);
  return coins ? t(coins === 40 ? "refund_one" : "refund_many", coins) : "";
}
// Only rotate a readable game into the recovery slot. Older games may
// lack newer fields. A parseable but empty object is not a saved game.
// Seal the exact bytes, including revision, settings and any nested
// snapshots. Two fields make a damaged field name fail closed too.
// Strip both before migration so neither becomes part of the live game.
const saveMultiply = Math.imul;
function seal(raw, game) {
  const counts = [Object.keys(game.stars).length, starSum(game), Object.keys(game.perfect || {}).length];
  const text = raw.trimEnd().slice(0, -1) + ',"counts":' + JSON.stringify(counts);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = saveMultiply(hash ^ text.charCodeAt(i), 16777619);
  return text + ',"checksum":' + (hash >>> 0) + '}';
}
function readRecord(raw) {
  const v = JSON.parse(raw);
  if (v && (v.counts !== undefined || v.checksum !== undefined)) {
    const body = raw.slice(0, raw.lastIndexOf(',"counts":')) + '}';
    if (seal(body, v.local || (v.body ? JSON.parse(v.body) : v)) !== raw) throw Error("Damaged save");
    delete v.counts;
    delete v.checksum;
  }
  return v;
}
const saveObject = v => !!v && typeof v === "object" && !Array.isArray(v);
const saveCount = (v, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= 0 && v <= max;
const saveDay = v => Number.isFinite(dayNumber(v)) ? v : "";
const saveLevel = k => /^(0|[1-9]\d{0,3})$/.test(k) && +k < 5000;
function cleanDaily(d) {
  const daily = { last: saveDay(d?.last), streak: saveCount(d?.streak, 99999) ? d.streak : 0, borrowed: d?.borrowed === true };
  if (Array.isArray(d?.paid)) daily.paid = paidDays(d.paid);
  if (Number.isInteger(d?.zone) && Math.abs(d.zone) <= 840) daily.zone = d.zone;
  if (saveDay(d?.day) && Number.isInteger(d.pick) && LEVELS[d.pick]) {
    daily.day = d.day; daily.pick = d.pick;
  }
  return daily;
}
// A v49 position can pass the new board check but lose its Undo history
// (level 1875 after slide 23). Attach the trusted map before validation,
// including the parked fallback. New attempts use revision 4 without a map.
function continue49(p) {
  if (p?.version !== 3 || !Number.isInteger(p.level) || !BOARDS49[p.level + 1]) return;
  p.original = BOARDS49[p.level + 1];
  p.version = 4;
  if (p.restart?.level === p.level && p.restart.version === 3) {
    p.restart.original = p.original;
    p.restart.version = 4;
  }
}
// Clean optional fields independently before comparing copies. Leave missing
// fields absent until unpacking (in particular v46 had no spent counter).
function cleanProgress(v) {
  delete v.__proto__;
  const count = (n, max) => saveCount(n, max) ? n : 0;
  for (const key of ["generation", "spent", "revision"]) if (key in v && !saveCount(v[key])) delete v[key];
  if (typeof v.writer !== "string" || v.writer.length > 128) delete v.writer;
  for (const key of ["setup", "firstPlay", "shapesSeen", "keepsakesSeen", "peekGift", "hammerGot", "relaxSeen",
    "feather", "music", "sound", "timer", "shapes", "calm", "quietMusic"]) if (typeof v[key] !== "boolean") delete v[key];
  if ("player" in v) v.player = catText(v.player, 16).slice(0, 16);
  if ("names" in v) v.names = Object.fromEntries(HEROES.filter(k => typeof v.names?.[k] === "string" && v.names[k])
    .map(k => [k, catText(v.names[k]).slice(0, 12)]));
  if ("perfect" in v) v.perfect = Object.fromEntries(Object.entries(saveObject(v.perfect) ? v.perfect : {})
    .filter(([i, n]) => saveLevel(i) && v.stars[i] && (n === 1 || n === true)));
  if ("daily" in v) v.daily = cleanDaily(v.daily);
  if ("pu" in v) {
    const pu = {};
    for (const key of ["hint", "snooze", "treat", "hammer", "peek", "swipe", "bell"])
      if (v.pu?.[key] !== undefined) pu[key] = count(v.pu[key], key === "hammer" ? 999 : Number.MAX_SAFE_INTEGER);
    v.pu = pu;
  }
  if ("stats" in v) {
    const s = v.stats || {};
    v.stats = { cats: count(s.cats, 1e9), time: Number.isFinite(s.time) && s.time >= 0 && s.time <= 1e9 ? s.time : 0,
      best: count(s.best, 99999), gifts: count(s.gifts, 1e9), bestChain: cleanChain(s.bestChain) };
  }
  if ("gift" in v) {
    const g = v.gift || {};
    v.gift = { last: saveDay(g.last), day: count(g.day, 7), weeks: count(g.weeks, 99999), waiting: count(g.waiting, 99999) };
  }
  if ("saved" in v) {
    const s = v.saved || {};
    v.saved = { at: count(s.at, 8640000000000000), levels: count(s.levels, 5000), reminded: saveDay(s.reminded) };
  }
  if (!saveCount(v.lastChapter, MAX_CHAPTERS - 1)) delete v.lastChapter;
  if ("roomView" in v) v.roomView = count(v.roomView, 2);
  if ("roll" in v) v.roll = count(v.roll, 99999);
  if ("rollBest" in v) v.rollBest = count(v.rollBest, 99999);
  if ("purr" in v) v.purr = cleanPurr(v.purr);
  if ("textSize" in v) v.textSize = fixTextSize(v.textSize);
  if ("track" in v) v.track = fixTrack(v.track);
  if ("meow" in v) v.meow = fixMeow(v.meow);
  if ("xmasGift" in v) v.xmasGift = cleanXmasYear(v.xmasGift);
  if ("favorites" in v) v.favorites = cleanFavorites(v.favorites);
  if ("shop" in v) v.shop = cleanShop(v.shop);
  if ("notes" in v) v.notes = chapList(v.notes);
  if ("chests" in v) v.chests = chapList(v.chests);
  if ("mem" in v) v.mem = cleanMem(v.mem);
  if ("pawHelp" in v) v.pawHelp = cleanPawHelp(v.pawHelp);
  if ("room" in v) v.room = cleanRoom(v.room, v.stars);
  if ("ownCats" in v || "catGone" in v) cleanOwn(v);
  const known = (list, ok) => [...new Set(Array.isArray(list) ? list.filter(ok) : [])];
  if ("twists" in v) v.twists = known(v.twists, n => saveCount(n, 31));
  if ("cats" in v) v.cats = known(v.cats, id => HEROES.includes(id));
  if ("hats" in v) v.hats = known(v.hats, id => HATS.some(h => h.id === id));
  if ("necks" in v) v.necks = known(v.necks, id => NECKS.some(h => h.id === id));
  if ("hero" in v && !HEROES.includes(v.hero) && !madeCat(v.hero, v)) v.hero = "k";
  if ("hat" in v && !HATS.some(h => h.id === v.hat)) v.hat = "";
  if ("neck" in v && !NECKS.some(h => h.id === v.neck)) v.neck = "";
  if ("wear" in v) v.wear = cleanWear(v.wear, v);
  if (!Array.isArray(v.preservedSpots)) delete v.preservedSpots;
  for (const key of ["spot", "dailySpot"]) {
    continue49(v[key]);
    continue49(v.later?.[key]);
  }
  v.preservedSpots?.forEach(continue49);
  if (saveObject(v.later)) readLater(v, v.later);
  delete v.later;
  return dropRetiredSpots(v);
}
function parseSave(raw) {
  const v = readRecord(raw);
  if (!saveObject(v) || !saveObject(v.stars) || !saveCount(v.coins)) throw Error("Invalid progress");
  for (const k of Object.keys(v.stars)) if (!saveLevel(k) || ![1, 2, 3].includes(v.stars[k])) delete v.stars[k];
  return cleanProgress(v);
}
function keepBroken(raw) {
  if (raw === null) return;
  const key = SAVE_KEY + ".broken";
  if (localStorage.getItem(key) !== raw) localStorage.setItem(key, raw);
  if (localStorage.getItem(key) !== raw) throw new Error("Could not keep the original");
}
const saveWriter = window.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
// The saved origin belongs to the loaded object. A second load (including a
// comparison in a different tab) must never move the base of the live board.
const saveOrigins = new WeakMap(), opaqueSpots = new WeakMap();
let boardVersion = null; // supplied by play.js at startup
function protectSpots(game, original) {
  const kept = {};
  for (const key of ["spot", "dailySpot"]) {
    const p = original[key];
    if (p && (!game[key] || (boardVersion && (p.version ?? 0) !== boardVersion(p.level)))) {
      kept[key] = p;
      delete game[key];
    }
  }
  if (Object.keys(kept).length) opaqueSpots.set(game, kept);
}
// 47 round-trips unknown fields. Rebuild this one from the live slots on
// every write, including checkpoints, so clearing a slot clears its backup.
function laterEarned(g) {
  const out = {};
  for (const k of ["notes", "chests"]) {
    const list = g[k]?.filter(n => n >= 80);
    if (list?.length) out[k] = list;
  }
  for (const k of ["mem", "pawHelp"]) {
    const entries = Object.entries(g[k] || {}).filter(([i]) => +i >= (k === "mem" ? 80 : 1800));
    if (entries.length) out[k] = Object.fromEntries(entries);
  }
  return out;
}
const laterItems = put => Object.fromEntries(Object.entries(put || {}).filter(([, id]) => roomItem(id)?.n >= 177));
const laterBoard = p => saveCount(p?.level, LEVELS.length - 1) && p.level >= 1800;
function withLater(g) {
  const x = laterEarned(g);
  if (g.lastChapter >= 80) x.lastChapter = g.lastChapter;
  const put = laterItems(g.room?.put);
  if (Object.keys(put).length) x.put = put;
  if (g.daily?.pick >= 1800) x.pick = { day: g.daily.day, pick: g.daily.pick, borrowed: g.daily.borrowed };
  for (const k of ["spot", "dailySpot"]) {
    const p = laterBoard(g[k]) ? g[k] : g.preservedSpots?.find(q => laterBoard(q) && q.daily === (k === "dailySpot"));
    if (p) x[k] = shorterHistory({ [k]: p }, 3)[k];
  }
  if (Object.keys(x).length) g.later = x;
  else delete g.later;
  return g;
}
function addEarned(g, x) {
  for (const k of ["notes", "chests"]) if (x[k]) g[k] = chapList([...(g[k] || []), ...x[k]]);
  if (x.mem) g.mem = { ...x.mem, ...g.mem };
  for (const [i, n] of Object.entries(x.pawHelp || {})) (g.pawHelp ||= {})[i] = Math.max(g.pawHelp[i] || 0, n);
}
function readLater(g, x) {
  addEarned(g, laterEarned({ notes: chapList(x.notes), chests: chapList(x.chests),
    mem: cleanMem(x.mem), pawHelp: cleanPawHelp(x.pawHelp) }));
  if (g.lastChapter == null && saveCount(x.lastChapter, MAX_CHAPTERS - 1) && x.lastChapter >= 80) g.lastChapter = x.lastChapter;
  if (g.room && x.put) g.room = cleanRoom({ ...g.room, put: { ...laterItems(x.put), ...g.room.put } }, g.stars);
  if (g.daily && !g.daily.day && saveCount(x.pick?.pick) && x.pick.pick >= 1800)
    g.daily = cleanDaily({ ...g.daily, day: x.pick.day, pick: x.pick.pick, borrowed: x.pick.borrowed });
  // 47 carries the unplayable Daily in its original slot even after
  // picking or completing a different nap. The new pick takes priority.
  if (laterBoard(g.dailySpot) && g.daily?.day && g.daily.pick !== g.dailySpot.level && g.daily.pick < 1800)
    delete g.dailySpot;
  for (const k of ["spot", "dailySpot"]) {
    const p = x[k];
    if (laterBoard(g[k]) || !laterBoard(p) || p.daily !== (k === "dailySpot")) continue;
    if (p.daily) {
      const day = dayNumber(p.day);
      if (g.daily?.last === p.day || g.daily?.day !== p.day || g.daily?.pick !== p.level ||
          g.daily.paid?.some(([a, b]) => a <= day && day <= b)) continue;
    } else if (g.stars[p.level]) continue;
    // 47 parks the full Undo stack here while another board uses the slot.
    const kept = g.preservedSpots?.find(q => q?.level === p.level && q.daily === p.daily && sameValue(q.board, p.board));
    const spot = cleanSpot(JSON.parse(JSON.stringify(kept || p)));
    if (!spot) continue;
    if (g[k]) {
      // A compact 47 mirror omits preservedSpots. Keep the fallback parked.
      if (!kept) (g.preservedSpots ||= []).push(spot);
    } else {
      g[k] = spot;
      if (kept) g.preservedSpots = g.preservedSpots.filter(q => q !== kept);
    }
  }
}
function saveBody(game) {
  const { revision, writer, mirrorBase, mirrorSeen, counts, checksum, spot, dailySpot, ...data } = game;
  // Missing and null are the same empty slot. Carry unplayable boards
  // untouched, even if she later starts a different board in that slot.
  for (const key of ["spot", "dailySpot"]) {
    const kept = opaqueSpots.get(game)?.[key];
    if (game[key] && kept) data.preservedSpots = [...(data.preservedSpots || []), kept];
    if (game[key] || kept) data[key] = game[key] || kept;
  }
  return JSON.stringify(withLater(data));
}
let savePending = false, mirrorRaw = null;
// While either startup read is outstanding only this page's own journal
// may change. A late reply must see the parent we actually played from.
let checkingMirror = false, provisional = false;
const bestKey = SAVE_KEY + ".best", bestLimit = 500000;
function loadSave() {
  if (!levelsReady) return freshSave();
  let raw = null;
  try {
    const head = currentSave();
    raw = head.raw;
    if (head.damaged) {
      try { keepBroken(raw); } catch (e) { /* retry before publishing */ }
      if (!head.readable) throw Error("Missing save");
      saveNotice = "Opened your last good save.";
    }
    saveBlocked = false;
    return head.game;
  } catch (e) {
    const mirror = storedSave(mirrorRaw);
    if (mirror) {
      saveBlocked = false;
      saveFailed();
      return unpackSave(mirror, null);
    }
    saveBlocked = true;
    saveNotice = openWarning;
    return unpackSave({ ...freshSave(), setup: true }, raw);
  }
}
const cleanPurr = n => Number.isSafeInteger(n) && n > 0 && n <= 1e8 ? n : 0;
const cleanChain = n => Number.isSafeInteger(n) && n > 0 && n <= 999 ? n : 0;
function unpackSave(got, raw, checked = false) {
  if (got && !checked) got = cleanProgress({ ...got });
  const base = got ? freshSave(false) : freshSave();  // old saves keep their original motion default
  if (got) {
    for (const key of ["pu", "daily", "gift", "stats", "saved"]) got[key] = { ...base[key], ...got[key] };
    Object.assign(base, got);
    base.timer = got.timer !== false;  // before a choice was saved, the clock was on
    base.quietMusic = got.quietMusic === true;
    base.legacyChapterStickers = chapterBadges(got.legacyChapterStickers, got.stars);
  }
  for (const key of ["spot", "dailySpot"]) moveSpot(base, key);
  const original = { spot: base.spot, dailySpot: base.dailySpot };
  for (const key of ["spot", "dailySpot"]) {
    if (base[key] && (!Number.isInteger(base[key].level) || boardVersion && (base[key].version ?? 0) !== boardVersion(base[key].level))) base[key] = null;
    else base[key] = base[key] ? cleanSpot(JSON.parse(JSON.stringify(base[key]))) : null;
  }
  if (base.spot?.daily && !original.dailySpot) {
    base.dailySpot = base.spot;
    base.spot = null;
    original.dailySpot = original.spot;
    delete original.spot;
  } else if (base.spot?.daily) base.spot = null;
  if (base.dailySpot && !base.dailySpot.daily) base.dailySpot = null;
  protectSpots(base, original);
  base.stats.best = Math.max(base.stats.best, base.daily.streak);
  base.rollBest = Math.max(base.roll, base.rollBest);
  delete base.theme;
  base.firstPlay = base.firstPlay && !Object.keys(base.stars).length;
  refundHammers(base);
  keepHero(base);
  // The normalized game can differ from the stored JSON even when she
  // hasn't played. Don't let that evict .good or a previous conflict.
  saveOrigins.set(base, { raw, revision: base.revision, writer: base.writer, clean: saveBody(base),
    bootSpots: boardVersion ? null : original });
  return base;
}
function storedSave(raw) {
  if (typeof raw !== "string") return null;
  try { return parseSave(raw); } catch (e) { return null; } // keepBroken handles this separately
}
const pendingPrefix = SAVE_KEY + ".pending.", conflictPrefix = SAVE_KEY + ".conflict.";
const unsavedLabel = "Not saved yet";
const saveWarning = "Can’t save. Back up in Settings.";
let hiding = false, saveEpoch = 0, snapshotNumber = 0;
function saveFailed() {
  if (!saveWarned) saveNotice = saveWarning;
  saveWarned = true;
  return false;
}
function verifiedWrite(key, text) {
  localStorage.setItem(key, text);
  if (localStorage.getItem(key) !== text) throw new Error("Save verification failed");
}
function saveKeys(prefix) {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys;
}
function snapshotKey(prefix) {
  let key;
  do { key = prefix + saveWriter + "." + ++snapshotNumber; } while (localStorage.getItem(key) !== null);
  return key;
}

// Web Locks cover the entire read/compare/publish operation. On older
// browsers serialize the same synchronous operation inside an exclusive
// IndexedDB transaction. A rejected lock must NEVER retry without a lock.
let saveWriters = 0;
function saveLock(work) {
  ++saveWriters;
  const result = requestSaveLock(work);
  if (result?.then) {
    const timer = setTimeout(saveFailed, 4000);
    return result.finally(() => { clearTimeout(timer); --saveWriters; });
  }
  --saveWriters;
  return result;
}
function asyncWriter() {
  return !!window.navigator?.locks?.request || (window.Storage && localStorage instanceof window.Storage);
}
function requestSaveLock(work) {
  const run = () => { try { return work(); } catch (e) { return saveFailed(); } };
  try {
    const locks = window.navigator?.locks;
    if (locks?.request) return locks.request(legacyKey, run).catch(saveFailed);
    // A private in-memory store (the offline self-test) has just one writer.
    if (!asyncWriter()) return run();
    return new Promise((resolve, reject) => {
      const open = window.indexedDB.open(legacyKey, 1);
      open.onupgradeneeded = () => open.result.createObjectStore("writers");
      open.onerror = reject;
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction("writers", "readwrite");
          tx.onabort = reject;
          tx.objectStore("writers").get(0).onsuccess = () => resolve(run());
        } catch (e) { reject(e); }
        db.close();
      };
    }).catch(saveFailed);
  } catch (e) { return saveFailed(); }
}
const preferences = ["player", "names", "shapesSeen", "keepsakesSeen", "music", "quietMusic", "track", "sound", "textSize", "shapes", "calm", "meow", "timer", "favorites", "shop", "roomView", "saved", "lastChapter"];
const outfit = ["ownCats", "catGone", "hero", "hat", "neck", "wear"];
const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function progressOf(game, playOnly = false) {
  // Apply Continue migrations. Sort sets, never move lists or Undo history.
  const input = opaqueSpots.has(game) ? JSON.parse(saveBody(game)) : { ...game };
  const data = JSON.parse(saveBody(unpackSave(input, null)));
  for (const list of [data.cats, data.hats, data.necks, data.room.own, data.twists]) list.sort();
  for (const p of [data.spot, data.dailySpot]) if (p) {
    if (Array.isArray(p.opened)) p.opened.sort();
    if (Array.isArray(p.rescued)) p.rescued.sort();
  }
  delete data.later; // the normalized fields already participate in comparisons
  delete data.stats.time;
  delete data.stats.bestChain; // personal records travel across both branches
  delete data.legacyChapterStickers; // badges can be combined without choosing a branch
  // A conflict choice must identify the actual cats and goal. During a
  // three-way merge those travel independently of the board and wallet.
  const goal = data.shop.goal;
  for (const key of [...preferences, ...outfit, "revision", "writer"]) {
    if (!playOnly && (key === "ownCats" || key === "catGone")) continue;
    delete data[key];
  }
  if (!playOnly && goal) data.shop = { goal };
  return JSON.stringify(data, (key, value) => key === "seed" ? undefined : value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]])) : value);
}
// A new tab can finish setup or visit Levels before it sees the real game.
function emptyGame(g) {
  if (g.shop?.goal || Object.keys(g.pawHelp || {}).length || g.daily?.paid?.length || g.daily?.day || Object.keys(g.mem || {}).length) return false;
  if (Object.keys(g.ownCats || {}).length || g.catGone?.length || g.spent || Object.keys(g.stars).length || g.spot || g.dailySpot || g.preservedSpots?.length || opaqueSpots.has(g)) return false;
  const defaults = freshSave();
  return g.coins === defaults.coins && !g.purr && !g.daily?.last && !g.gift?.waiting &&
    !g.room?.own?.length && !g.hats?.length && !g.necks?.length && !g.cats?.length &&
    !g.notes?.length && !g.chests?.length && !g.stats?.cats && !g.stats?.gifts &&
    !g.peekGift && !g.feather && POWERUPS.every(p => (g.pu?.[p.id] ?? defaults.pu[p.id]) === defaults.pu[p.id]);
}
// Pick ONE complete progress tree. Ownership, inventory, streaks, rewards
// and Continue boards travel together. Each setting merges independently.
function withPreferences(progress, base, local, remote) {
  const out = { ...progress };
  const choose = (a, b, c) => sameValue(a, b) ? c : b;
  for (const key of preferences) out[key] = choose(base[key], local[key], remote[key]);
  // Browsing a different shelf in another tab must not unpin a goal.
  out.shop = cleanShop({ ...out.shop, goal: choose(base.shop?.goal, local.shop?.goal, remote.shop?.goal) });
  out.track = fixTrack(out.track);
  out.quietMusic = out.quietMusic === true;
  out.legacyChapterStickers = Math.max(...[base, local, remote].map(g => chapterBadges(g.legacyChapterStickers, g.stars)));
  out.stats = { ...progress.stats, time: Math.max(base.stats.time, local.stats.time, remote.stats.time),
    bestChain: Math.max(...[base, local, remote].map(g => cleanChain(g.stats.bestChain))) };
  mergeOwn(out, base, local, remote);
  if (!HEROES.includes(out.hero) && !madeCat(out.hero, out)) out.hero = "k";
  const hero = choose(base.hero, local.hero, remote.hero);
  if (madeCat(hero, out) || HEROES.includes(hero) && (CAT_STARS[hero] <= starSum(out) || out.cats.includes(hero))) out.hero = hero;
  const clothes = (g, k) => k === g.hero ? [g.hat, g.neck] : g.wear[k] || ["", ""];
  out.wear = {};
  for (const k of HEROES.concat(Object.keys(out.ownCats))) {
    const a = clothes(base, k), b = clothes(local, k), c = clothes(remote, k);
    const items = [out.hats, out.necks].map((owned, i) => {
      const id = choose(a[i], b[i], c[i]);
      return !id || owned.includes(id) ? id : clothes(progress, k)[i];
    });
    if (k === out.hero) [out.hat, out.neck] = items;
    else if (items.some(Boolean)) out.wear[k] = items;
  }
  return out;
}
// Generation wins only on an explicit restore. Otherwise compare earned
// progress in both directions. Equal totals may hide different wins.
// Only a true tie uses revision. Incomparable branches need a choice.
function progressOrder(a, b, playOnly = false) {
  if (!b) return 1;
  const gen = (a.generation || 0) - (b.generation || 0);
  if (gen) return Math.sign(gen);
  const left = covers(a, b, playOnly), right = covers(b, a, playOnly);
  return left && right ? 0 : left ? 1 : right ? -1 : null;
}
// Two offline copies can have exactly the same play but different free
// cats. Keep both collections when they fit. A deletion always wins.
function combineCats(a, b) {
  if ((b.revision || 0) > (a.revision || 0)) [a, b] = [b, a];
  const joined = { ...a, wear: { ...a.wear }, ownCats: { ...b.ownCats, ...a.ownCats },
    catGone: [...new Set([...(b.catGone || []), ...(a.catGone || [])])] };
  for (const id of joined.catGone) {
    delete joined.ownCats[id]; delete joined.wear[id];
    if (joined.hero === id) { joined.hero = "k"; [joined.hat, joined.neck] = joined.wear.k || ["", ""]; delete joined.wear.k; }
  }
  if (Object.keys(joined.ownCats).length > catLimit || joined.catGone.length > 96) return null;
  for (const id of Object.keys(joined.ownCats)) if (!a.ownCats?.[id]) {
    const clothes = id === b.hero ? [b.hat, b.neck] : b.wear?.[id];
    if (clothes?.some(Boolean)) joined.wear[id] = clothes;
  }
  return joined;
}
let legacyFallback = null, receiptAfterChoice = null;
function compare46(primary, spare) {
  return primary && spare && (!covers(primary, spare) || spare.revision > primary.revision ||
    primary.saved?.at && primary.saved.at !== spare.saved?.at && primary.coins < spare.coins);
}
// If quota or the lock prevents migration, still open the best readable
// turn. Never remove, acknowledge or commit a journal without the lock.
function readOnlyTurn() {
  try {
    const head = currentSave(), keys = saveKeys(pendingPrefix);
    if (!head.readable || !localStorage.getItem(SAVE_KEY + ".import")) {
      const raw = localStorage.getItem(legacyKey);
      const other = localStorage.getItem(legacyKey + ".good");
      const primary = storedSave(raw), spare = storedSave(other);
      if (!head.readable) legacyFallback = primary ? raw : spare ? other : null;
      if (!liveConflict && compare46(primary, spare))
        liveConflict = seal(JSON.stringify({ local: primary, remote: spare }), primary);
      keys.push(...saveKeys(legacyKey + ".pending."));
    }
    let parent = storedSave(legacyFallback) || head.readable;
    for (const key of pendingOrder(keys)) {
      try {
        const record = readRecord(localStorage.getItem(key));
        const base = parseSave(record.base), local = parseSave(record.body);
        if (!base.stats || !local.stats || !local.pu ||
            (base.generation || 0) !== (local.generation || 0)) continue;
        const order = progressOrder(local, parent);
        if (order !== 1 && !(order === 0 && progressOf(base) === progressOf(parent))) continue;
        local.revision = (parent?.revision || 0) + 1;
        parent = local;
        legacyFallback = seal(JSON.stringify(local), local);
      } catch (e) { /* partial journal: keep looking */ }
    }
  } catch (e) { /* denied localStorage: loadSave still checks the mirror */ }
}
// Copy once under the same writer lock as v46. Keep the originals even
// after success. The receipt is last, so an interrupted import can retry.
function legacyTurn() {
  const raw = localStorage.getItem(legacyKey), good = localStorage.getItem(legacyKey + ".good");
  const pending = saveKeys(legacyKey + ".pending."), conflicts = saveKeys(legacyKey + ".conflict.");
  if (raw === null && good === null && !pending.length && !conflicts.length) return null;
  const receipt = SAVE_KEY + ".import";
  const records = [...pending, ...conflicts].sort().map(key => [key, localStorage.getItem(key)]);
  const stamp = String(layoutHash([raw, good, records]));
  return { raw, good, pending, records, receipt, stamp, previous: localStorage.getItem(receipt) };
}
function needsArchive(turn) {
  if (needsBoards46(mirrorRaw)) return true;
  const raw = localStorage.getItem(SAVE_KEY);
  if (turn && (needsBoards46(turn.raw) || needsBoards46(turn.good) || turn.records.some(([, text]) => needsBoards46(text))) &&
      (turn.previous !== turn.stamp || !storedSave(raw))) return true;
  return needsBoards46(raw) || [SAVE_KEY + ".good", bestKey, ...saveKeys(pendingPrefix), ...saveKeys(conflictPrefix)]
    .some(key => needsBoards46(localStorage.getItem(key)));
}
function import46(turn = legacyTurn()) {
  if (!turn) return;
  const { raw, good, pending, records, receipt, stamp, previous } = turn, head = currentSave();
  if (previous === stamp && head.readable) return head;
  // Under quota the comparison can be memory-only. A later verified
  // choice covers this exact pair, never unseen journals or newer writes.
  if (!records.length) receiptAfterChoice = stamp;
  const primary = storedSave(raw), spare = storedSave(good);
  const old = primary || spare;
  if (!old && !head.readable && (raw !== null || good !== null)) {
    saveNotice = openWarning;
    if (!records.length) return head; // no verified turn to acknowledge
  }
  const game = head.readable ? head.game : old && unpackSave({ ...old }, null);
  if (!head.readable && old) {
    const text = seal(JSON.stringify(old), old);
    verifiedWrite(SAVE_KEY, text);
    if (!primary) saveNotice = "Opened your last good save.";
  }
  function compare(copy) {
    const other = unpackSave({ ...copy, generation: game?.generation || 0 }, null);
    if (game && progressOf(other) !== progressOf(game)) keepConflict(other, game);
  }
  // A newer, smaller v46 primary may be her deliberate backup restore.
  // A later write from a suspended 46 page is also a separate choice.
  if (old && head.readable) compare(old);
  if (compare46(primary, spare)) compare(spare);
  for (const [key, text] of records) {
    const id = "v46." + layoutHash([key, text]);
    let record;
    try {
      record = readRecord(text);
      if (pending.includes(key)) {
        parseSave(record.base);
        parseSave(record.body);
      } else {
        // Only the unsealed v46 pair format can contain stale *nested*
        // marks copied by its writer. Validate each branch independently.
        for (const part of ["local", "remote"]) {
          const { counts, checksum, ...body } = record[part];
          record[part] = parseSave(JSON.stringify(body));
        }
      }
    } catch (e) {
      verifiedWrite(SAVE_KEY + ".damaged." + id, text);
      saveNotice = "One spare save was damaged.";
      continue;
    }
    if (pending.includes(key)) {
      if (previous && head.readable) compare(parseSave(record.body));
      else verifiedWrite(pendingPrefix + id, seal(JSON.stringify(record), parseSave(record.body)));
    } else {
      for (const part of ["local", "remote"]) record[part].generation = game?.generation || 0;
      verifiedWrite(conflictPrefix + id, seal(JSON.stringify(record), record.local));
    }
  }
  verifiedWrite(receipt, stamp);
  receiptAfterChoice = null;
}
function currentSave() {
  const raw = localStorage.getItem(SAVE_KEY), good = localStorage.getItem(SAVE_KEY + ".good");
  const best = localStorage.getItem(bestKey);
  const copies = [];
  let readable = null, source = null, fork;
  for (const text of new Set([raw, good, best, mirrorRaw, legacyFallback])) {
    const copy = storedSave(text);
    if (!copy) continue;
    copies.push(copy);
    let order = progressOrder(copy, readable);
    // A quota-only turn can outlive a whole session without IndexedDB.
    // Two revision counters no longer order those attempts. Compare
    // against the actual parent and use Undo to prove a continuation.
    if (text === mirrorRaw && readable && Number.isInteger(copy.mirrorBase) && copy.writer !== readable.writer &&
        readable.mirrorSeen !== layoutHash(text) && copy.generation === readable.generation && order !== null) {
      const disk = progressOf(readable, true);
      if (copy.mirrorBase !== layoutHash(disk) && progressOf(copy, true) !== disk) {
        if (continuesPlay(copy, readable)) order = 1;
        else if (continuesPlay(readable, copy)) order = -1;
        else fork = [copy, readable];
      }
    }
    if (order === 1 || (order === 0 && (copy.revision || 0) > (readable.revision || 0))) {
      readable = copy;
      source = text;
    } else if (order === null && progressOf(copy, true) === progressOf(readable, true)) {
      const joined = combineCats(readable, copy);
      if (joined) {
        readable = joined;
        source = seal(JSON.stringify(withLater(joined)), joined);
      }
    }
  }
  // A tied writer may have spent coins in a different tab before the
  // spent counter existed. Preserve that branch if the wins are equal.
  const branches = copies.filter(g => g !== readable && (progressOrder(g, readable) === null ||
    (g.writer && g.writer !== readable.writer && g.revision === readable.revision &&
      (g.generation || 0) === (readable.generation || 0) && g.coins !== readable.coins &&
      (g.spent || 0) === (readable.spent || 0) && starSum(g) === starSum(readable))));
  if (fork) branches.push(...fork.filter(g => g !== readable));
  const game = unpackSave(readable && { ...readable }, raw, true);
  saveOrigins.get(game).source = source;
  const damaged = source !== raw || (!readable && (good !== null || best !== null || mirrorRaw !== null));
  return { raw, good, best, source, damaged, branches, stored: !damaged && readable, readable, game, body: saveOrigins.get(game).clean };
}
function protectBranches(head) {
  for (const game of head.branches) keepConflict(unpackSave({ ...game }, null), head.game);
}
// Heavy campaign and Daily attempts can each have two full histories.
// Shorten only the spare's history, keeping both restart points playable.
function shorterHistory(game, limit = 20) {
  const { preservedSpots, ...copy } = game;
  function trim(p, nested = false) {
    if (!p || !Array.isArray(p.undo)) return p;
    const next = { ...p, undo: p.undo.slice(-limit) };
    if (Array.isArray(p.pending)) next.pending = p.pending.slice(-limit);
    if (!nested && p.restart) next.restart = trim(p.restart, true);
    return next;
  }
  for (const k of ["spot", "dailySpot"]) if (copy[k]) copy[k] = trim(copy[k]);
  return copy;
}
function boundedCopy(text, game) {
  if (text.length <= bestLimit) return text;
  const extended = withLater({ ...game });
  const compact = seal(JSON.stringify(shorterHistory(extended)), game);
  if (compact.length <= bestLimit) return compact;
  const { spot, dailySpot, preservedSpots, ...earned } = extended;
  const small = seal(JSON.stringify(earned), earned);
  return small.length <= bestLimit ? small : null;
}
let cachedBest = null;
// Refresh mutable keepsakes when earnings tie. Changing a setting or
// browsing a shelf alone needn't copy the entire undo stack.
function improvesCopy(game, previous) {
  const order = progressOrder(game, previous);
  if (order !== 0) return order === 1;
  if ((game.revision || 0) < (previous.revision || 0)) return false;
  const details = g => [g.ownCats, g.catGone, g.shop?.goal, g.daily, g.mem, g.room?.put, g.pu,
    g.spot?.board, g.dailySpot?.board, g.spot?.freed, g.dailySpot?.freed, g.spot?.opened, g.dailySpot?.opened,
    g.spot?.restart?.board, g.dailySpot?.restart?.board, g.stats?.bestChain, g.legacyChapterStickers];
  return !sameValue(details(game), details(previous));
}
function keepBest(text, game, old) {
  const previous = cachedBest && old === cachedBest.text ? cachedBest.game : storedSave(old);
  if (!improvesCopy(game, previous)) return old;
  const copy = boundedCopy(text, game);
  if (!copy) return old;
  mirrorBest(copy);
  try {
    verifiedWrite(bestKey, copy);
    cachedBest = { text: copy, game };
    return copy;
  } catch (e) { return old; } // optional copy, never fail a committed save
}

// The mirror has its own database, independent of the fallback writer
// lock. Compare and replace in one transaction across tabs. Coalesce
// requests behind a slow open and never await the mirror in gameplay.
function progressStore(work, finish = () => {}) {
  let open;
  try { open = window.indexedDB?.open(bestKey, 1); }
  catch (e) { /* unavailable */ }
  if (!open) return finish();
  open.onupgradeneeded = () => open.result.createObjectStore("progress");
  open.onerror = finish;
  open.onsuccess = () => {
    const db = open.result;
    try {
      const tx = db.transaction("progress", "readwrite"), store = tx.objectStore("progress");
      tx.onabort = tx.oncomplete = finish;
      work(store);
    } catch (e) { finish(); }
    db.close();
  };
}
let mirrorBusy = false, mirrorNext, lastMirror, separateAttempt = false;
function mirrorBest(text, boot, journal) {
  if (!boot && (provisional || checkingMirror)) return;
  if (mirrorBusy) {
    const candidate = storedSave(text);
    if (candidate && improvesCopy(candidate, storedSave(mirrorNext?.text))) mirrorNext = {text, journal};
    return;
  }
  mirrorBusy = true;
  function finish() {
    mirrorBusy = false;
    boot?.();
    if (mirrorNext) {
      const next = mirrorNext;
      mirrorNext = null;
      mirrorBest(next.text, null, next.journal);
    }
  }
  progressStore(store => {
    // A different window may have filled the mirror during a quota
    // failure. Hand its separate attempts to the usual journal reader.
    if (boot && store.openCursor) store.openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if (!recoveryText && String(cursor.key).startsWith(pendingPrefix)) {
        try {
          archive(snapshotKey(pendingPrefix), cursor.value);
          cursor.delete();
        } catch (e) { saveFailed(); } // keep the only copy until it fits
      }
      cursor.continue();
    };
    const get = store.get(0);
    get.onsuccess = () => {
      try {
        // An unreadable mirror still distinguishes damage from a first visit.
        if (boot) {
          if (get.result != null) mirrorRaw = typeof get.result === "string" ? get.result : "";
          return;
        }
        const stored = storedSave(get.result), candidate = storedSave(text);
        const unseen = stored && get.result !== text && get.result !== mirrorRaw && get.result !== lastMirror;
        if (journal && (unseen || separateAttempt)) {
          separateAttempt = true;
          store.put(journal, pendingPrefix + saveWriter);
        }
        if (unseen) {
          mirrorRaw = get.result;
          recoverMirror();
        } else if (candidate && !(journal && separateAttempt) && improvesCopy(candidate, stored)) {
          store.put(text, 0);
          lastMirror = text;
          if (separateAttempt) {
            store.delete(pendingPrefix + saveWriter);
            separateAttempt = false;
          }
        }
      } catch (e) { /* private storage or quota */ }
    };
  }, finish);
}
// A denied local store still has a last known revision. Without it a
// rename, pin or restart alone looks older than the mirror it came from.
function mirrorAttempt(game, origin) {
  const base = origin?.clean || saveBody(freshSave()), revision = origin?.revision || 0;
  const journal = seal(JSON.stringify({ base, body: saveBody(game), writer: saveWriter, revision }), game);
  if (provisional) {
    separateAttempt = true;
    return progressStore(store => store.put(journal, pendingPrefix + saveWriter));
  }
  const candidate = { ...game, revision: revision + 1, writer: saveWriter,
    mirrorBase: layoutHash(progressOf(storedSave(origin?.raw) || parseSave(base), true)) };
  mirrorBest(boundedCopy(seal(JSON.stringify(withLater(candidate)), candidate), candidate), null, journal);
}
// Reserve room for the primary and .good. Never evict an undecided branch.
// A full archive takes the same path as a quota error: keep the live game.
const archiveLimit = 1500000;
function archive(key, text) {
  const keys = saveKeys(SAVE_KEY + ".").filter(k => k !== SAVE_KEY + ".good" && k !== bestKey && k !== key);
  if (keys.length >= 12 || keys.reduce((n, k) => n + localStorage.getItem(k).length, text.length) > archiveLimit)
    throw Error("Recovery space full");
  verifiedWrite(key, text);
}
// If even the archive won't fit, leave both the live game and primary
// untouched. The same comparison can export either without a write.
let liveConflict = null;
function keepConflict(local, remote) {
  const left = progressOf(local), right = progressOf(remote);
  let replace;
  for (const key of saveKeys(conflictPrefix)) {
    try {
      const old = readRecord(localStorage.getItem(key));
      if (!old.local || (old.local.generation || 0) !== local.generation) continue;
      const a = progressOf(old.local), b = progressOf(old.remote);
      if ((a === left && b === right) || (a === right && b === left)) return;
      // Only supersede our own branch if it has advanced from the same base.
      if (old.branch === saveWriter && old.local.revision === local.revision && b === right &&
          covers(local, old.local) && a !== left) replace = key;
    } catch (e) { /* offerConflict quarantines unreadable records */ }
  }
  const pair = seal(JSON.stringify({ local: withLater({ ...local }), remote: withLater({ ...remote }), branch: saveWriter }), local);
  try {
    archive(replace || snapshotKey(conflictPrefix), pair);
    liveConflict = null;
  } catch (e) {
    liveConflict = pair;
    if (!checkingSave && screen === "home" && !overlay && !press) offerConflict();
    throw e;
  }
  savePending = true;
}
// A purchase lowers the balance, but never the total earned or spent.
// Revisions alone cannot order branches after a wipe or an older .good.
function covers(a, b, playOnly = false) {
  // v46 had no spending counter. Buying a helper could legitimately
  // lower its balance between two otherwise consecutive revisions.
  const legacyPurchase = b.spent == null && a.revision > b.revision;
  if (!playOnly) {
    const gone = a.catGone || [];
    if (!Object.keys(b.ownCats || {}).every(id => a.ownCats?.[id] || gone.includes(id))) return false;
    // A full deletion history rolls forward, dropping its oldest ids.
    if (!(b.catGone || []).every(id => gone.includes(id) ||
        (gone.length === 96 && a.revision > b.revision && !a.ownCats?.[id]))) return false;
  }
  const paid = paidDays(a.daily?.paid);
  return (a.spent || 0) >= (b.spent || 0) &&
    paidDays(b.daily?.paid).every(([from, to]) => paid.some(([l, r]) => l <= from && r >= to)) &&
    Object.entries(b.pawHelp || {}).every(([i, n]) => a.pawHelp?.[i] >= n) &&
    Object.keys(b.mem || {}).every(i => a.mem?.[i]) &&
    (legacyPurchase || a.coins + (a.spent || 0) >= b.coins + (b.spent || 0)) &&
    Object.keys(b.stars).every(i => a.stars[i] >= b.stars[i]) &&
    Object.keys(b.perfect || {}).every(i => a.perfect?.[i]) &&
    ["cats", "hats", "necks", "notes", "chests"].every(k => (b[k] || []).every(id => a[k]?.includes(id))) &&
    (b.room?.own || []).every(id => a.room?.own?.includes(id)) &&
    (a.purr || 0) >= (b.purr || 0) && (!b.feather || a.feather) &&
    ["cats", "gifts", "best"].every(k => (a.stats?.[k] || 0) >= (b.stats?.[k] || 0)) &&
    (a.rollBest || 0) >= (b.rollBest || 0) && (a.gift?.weeks || 0) >= (b.gift?.weeks || 0) &&
    (a.xmasGift || 0) >= (b.xmasGift || 0) && (!b.peekGift || a.peekGift) &&
    (a.gift?.waiting || 0) + (a.stats?.gifts || 0) >= (b.gift?.waiting || 0) + (b.stats?.gifts || 0);
}
// A larger step count isn't proof. Look for the earlier board in Undo,
// with the same map, helpers, other board and wallet.
function continuesPlay(next, prior) {
  for (const key of ["spot", "dailySpot"]) {
    const a = next[key], b = prior[key];
    if (!a?.board || !b?.board || a.board.slides <= b.board.slides || !Array.isArray(a.undo)) continue;
    // A pause can break a combo on the same route. Never cut its bonus.
    if (!a.undo.some(turn => turn?.slides === b.board.slides && (turn.purrs || 0) >= (b.board.purrs || 0) &&
        sameValue({ ...turn, purrs: b.board.purrs }, b.board))) continue;
    const attempt = p => [p.level, p.version, p.original, p.day, p.restart, p.freed, p.opened, p.usedPowerup, p.snoozed];
    if (sameValue(attempt(a), attempt(b)) && progressOf({ ...next, [key]: b }, true) === progressOf(prior, true)) return true;
  }
  return false;
}
function mergeGame(base, local, remote) {
  if (!remote || (local.generation || 0) > (remote.generation || 0)) return { result: local, incoming: false };
  if ((remote.generation || 0) > (local.generation || 0)) {
    // Old idle tabs must not resurrect a discarded game. A win or purchase
    // made since this tab's base belongs in the current comparison first.
    const attempt = { ...local, generation: remote.generation };
    if (progressOf(base) !== progressOf(local) && progressOf(attempt) !== progressOf(remote))
      keepConflict(attempt, remote);
    return { result: remote, incoming: true };
  }
  // Same generation only. A prior claim travels with either choice, but
  // never combine balances, outfits or the two active boards.
  const earned = laterEarned(local);
  addEarned(earned, laterEarned(remote));
  delete earned.chests; // Each receipt stays with the branch that received its coins and outfit.
  for (const game of [base, local, remote]) addEarned(game, earned);
  const a = progressOf(base, true), b = progressOf(local, true), c = progressOf(remote, true);
  function merged(incoming) {
    const result = withPreferences(incoming ? remote : local, base, local, remote);
    // Two pages can fill the last place at once. Preserve the other
    // sixth cat as a playable choice before replacing the local list.
    if (Object.keys(local.ownCats || {}).some(id => !madeCat(id, base) &&
        !madeCat(id, result) && !result.catGone.includes(id))) keepConflict(local, result);
    return { result, incoming };
  }
  // Equal play stays on disk as-is, even if these cats have different seeds.
  if (b === c) return merged(false);
  const order = progressOrder(local, remote, true);
  const localHasAll = order === 0 || order === 1, remoteHasAll = order === 0 || order === -1;
  let incoming;
  if (emptyGame(remote) && !emptyGame(local)) incoming = false;
  else if (emptyGame(local) && !emptyGame(remote)) incoming = true;
  else if (a === c && localHasAll) incoming = false;
  else if (a === b && remoteHasAll && (!localHasAll || remote.revision >= local.revision)) incoming = true;
  else if (order === 0 && continuesPlay(remote, local)) incoming = true;
  else if (order === 0 && continuesPlay(local, remote)) incoming = false;
  // A lesson can be dismissed just before the first drag. If that was
  // the only local change and the other page saw it too, keep its board.
  else if (remoteHasAll && remote.revision >= local.revision && local.twists?.length > base.twists?.length &&
      base.twists.every(id => local.twists.includes(id)) && local.twists.every(id => remote.twists?.includes(id)) &&
      progressOf({ ...base, twists: local.twists }, true) === b) incoming = true;
  else if (a === b && localHasAll && !remoteHasAll && remote.revision < local.revision) incoming = false;
  else {
    keepConflict(local, remote);
    incoming = remoteHasAll || !localHasAll;
  }
  return merged(incoming);
}
// Only called under the writer lock. A failed replacement leaves the old
// primary in place. Keep a verified copy before the atomic setItem as well.
function publish(head, body, floor = 0, check = parseSave(body)) {
  // Recreating a wiped, unchanged save must not manufacture a newer turn.
  const base = saveOrigins.get(S)?.clean;
  const unchanged = !head.readable && head.raw === null && floor && base &&
    (body === base || progressOf(check) === progressOf(parseSave(base)));
  const revision = unchanged ? floor : Math.max(floor || 0, head.game.revision || 0) + (!head.stored && head.game.revision ? 2 : 1);
  if (!Number.isSafeInteger(revision) || !check.pu || !POWERUPS.every(p => p.id in check.pu))
    throw new Error("Incomplete save");
  // body is already serialized and checked. Avoid encoding the Undo history twice.
  // A kill can leave the same quota turn in IndexedDB after more local
  // moves. Carry its receipt until the mirror catches up.
  const seen = mirrorRaw?.includes('"mirrorBase":') ? layoutHash(mirrorRaw) : (head.readable || head).mirrorSeen;
  const receipt = Number.isInteger(seen) ? ',"mirrorSeen":' + seen : "";
  const next = seal(body.slice(0, -1) + receipt + ',"revision":' + revision + ',"writer":' + JSON.stringify(saveWriter) + '}', check);
  let good = head.good;
  try {
    if (head.stored) {
      good = head.raw.includes(',"checksum":') ? head.raw : seal(head.raw, head.stored);
      verifiedWrite(SAVE_KEY + ".good", good);
    } else keepBroken(head.raw);
    verifiedWrite(SAVE_KEY, next);
    legacyFallback = null;
  } catch (e) {
    // A full local store may still have a working IndexedDB. Never mirror
    // an uncommitted restore, which would change the generation on retry.
    if (check.generation === S.generation) mirrorAttempt(check, saveOrigins.get(S));
    throw e;
  }
  if (!good || (!head.stored && !storedSave(good))) {
    try { verifiedWrite(SAVE_KEY + ".good", next); good = next; }
    catch (e) { /* the primary is already durable */ }
  }
  const best = keepBest(next, { ...check, revision, writer: saveWriter }, head.best);
  // A regressed child can never use the fast path to rotate its parent.
  const parent = head.readable || head.parent;
  const safe = !parent || check.generation > (parent.generation || 0) || covers(check, parent);
  return { raw: next, source: next, good, best, mirror: mirrorRaw, mirrorSeen: seen, clean: body, revision, writer: saveWriter,
    verified: true, parent: safe ? check : null };
}
function saveSucceeded() {
  saveBlocked = saveWarned = false;
  if (saveNotice === saveWarning || saveNotice === openWarning) saveNotice = "";
  clearSaveWarning();
}
let clearSaveWarning = () => {}; // installed when the toast queue is available
function remember(game, origin) {
  game.revision = origin.revision;
  game.writer = origin.writer;
  saveOrigins.set(game, origin);
  if (origin.verified) saveSucceeded();
}
function quarantine(key, raw) {
  // Never remove the only copy if the rename itself fails.
  verifiedWrite(snapshotKey(SAVE_KEY + ".damaged."), raw);
  localStorage.removeItem(key);
  saveNotice = "Spare damaged. Your game is safe.";
}
function pendingOrder(keys) {
  if (keys.length < 2) return keys;
  // Replay parents first. Checkpoint numbers start over on each launch,
  // so only use them to prefer newer snapshots of the same revision.
  const revisions = new Map();
  for (const key of keys) {
    try {
      const rev = JSON.parse(localStorage.getItem(key))?.revision;
      if (saveCount(rev)) revisions.set(key, rev);
    } catch (e) { /* the reader handles damaged journals */ }
  }
  const number = k => Number(k.slice(k.lastIndexOf(".") + 1)) || 0;
  return keys.sort((a, b) => (revisions.get(a) || 0) - (revisions.get(b) || 0) || number(b) - number(a));
}
function reconcilePending() {
  const keys = pendingOrder(saveKeys(pendingPrefix).filter(k => k !== activeJournal));
  const committed = new Map();
  // A clear can race an old tab's pagehide. Re-establish the live game's
  // verified base before comparing any snapshots against the missing file.
  const origin = saveOrigins.get(S);
  if (keys.length && origin?.raw && !emptyGame(S)) {
    const head = currentSave(), base = parseSave(origin.clean);
    if (head.raw === null && !head.readable && !emptyGame(base)) remember(S, publish(head, origin.clean, origin.revision));
  }
  for (const key of keys) {
    let base, local, writer, parent;
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    try {
      const record = readRecord(raw);
      writer = record.writer;
      parent = record.base;
      if (writer && committed.get(writer) === parent) { localStorage.removeItem(key); continue; }
      base = parseSave(record.base);
      local = parseSave(record.body);
      local.revision = record.revision || 0;
      if (!Number.isSafeInteger(local.revision) || local.revision < 0 || !base.stats || !local.stats || !local.pu ||
          (base.generation || 0) !== (local.generation || 0)) throw Error("Incomplete snapshot");
      base = JSON.parse(saveBody(unpackSave(base, null)));
      local = unpackSave(local, null);
      local = { ...JSON.parse(saveBody(local)), revision: local.revision };
    } catch (e) {
      quarantine(key, raw);
      continue;
    }
    const head = currentSave();
    protectBranches(head);
    const remote = head.readable ? { ...parseSave(head.body), revision: head.game.revision || 0 } : null;
    // A compact spare of this exact base is not a competing turn.
    // Recover the full Undo history from the journal when available.
    const compact = !head.stored && remote && local.revision === remote.revision &&
      saveBody(shorterHistory(base)) === head.body;
    const { result } = mergeGame(base, local, compact ? null : remote);
    const merged = saveBody(result);
    if (!head.stored || merged !== head.body) publish(head, merged, local.revision);
    if (writer) committed.set(writer, parent);
    localStorage.removeItem(key); // immutable, and either committed or archived
  }
}
let checkpointNumber = 0;
function changedChoices(card) {
  return card?.records && (card.records.some(([key, raw]) => localStorage.getItem(key) !== raw) ||
    saveKeys(conflictPrefix).some(key => !card.keys.includes(key)));
}
function save(restored = null, card = null, verify = false, checkpoint = false) {
  if (!levelsReady || (provisional && restored)) return false;
  if (saveBlocked && !restored && !Object.keys(S.stars).length) return saveFailed();
  const owner = S, epoch = saveEpoch, submitted = saveOrigins.get(S);
  const point = checkpoint ? ++checkpointNumber : 0;
  // Save the requested point even if play continues before the lock arrives.
  let body, data;
  try {
    const game = restored || S;
    // Only live attempts from saveProgress get the new marker. Never stamp
    // incoming snapshots, conflict choices or opaque recovery copies.
    if (!restored) for (const key of ["spot", "dailySpot"]) {
      const p = game[key];
      if (p && refittedBoard(p.level)) p.layout = 1;
      if (p && LEVELS[p.level]?.refit) p.layout = layoutHash(spotMap(p)) >>> 0;
    }
    body = saveBody(game);
    data = parseSave(body);
    if (Object.keys(data.stars).length !== Object.keys(game.stars).length) throw Error("Invalid stars");
    for (const key of ["spot", "dailySpot"]) {
      if (game[key] && !cleanSpot(data[key])) throw Error("Incomplete board");
    }
  } catch (e) { return saveFailed(); }
  // A browser may disable localStorage altogether while leaving
  // IndexedDB usable. Preserve validated earnings there even on hide.
  let onDisk;
  try { onDisk = localStorage.getItem(SAVE_KEY); }
  catch (e) {
    if (!restored && (submitted?.revision || !emptyGame(data))) mirrorAttempt(data, submitted);
    return saveFailed();
  }
  // A kill need not send pagehide. Journal the complete turn *before*
  // queuing an asynchronous writer. Its own lock must not replay it.
  if (hiding && restored) return false;
  let journal, archived = false;
  if (!restored && (provisional || hiding || asyncWriter())) {
    try {
      const base = saveOrigins.get(S)?.clean || saveBody(freshSave());
      const missing = onDisk === null || (onDisk !== submitted?.raw && emptyGame(storedSave(onDisk) || freshSave()));
      if (body !== base || (missing && !emptyGame(S))) {
        const text = seal(JSON.stringify({ base, body, writer: saveWriter, revision: submitted?.revision || 0 }), data);
        if (localStorage.getItem(lastPending) !== text) {
          const previous = lastPending;
          const key = snapshotKey(pendingPrefix);
          archive(key, text);
          lastPending = key;
          if (previous && localStorage.getItem(previous) && readRecord(localStorage.getItem(previous)).base === base)
            localStorage.removeItem(previous);
        }
        journal = lastPending;
      } else if (provisional && activeJournal && readRecord(localStorage.getItem(activeJournal))?.base === base) {
        // She changed her mind before the opening read finished.
        localStorage.removeItem(activeJournal);
        activeJournal = lastPending = "";
      }
      if (journal) activeJournal = journal;
      if (provisional) return !verify;
      if (hiding) { activeJournal = ""; return true; }
    } catch (e) {
      mirrorAttempt(data, submitted);
      saveFailed();
      if (provisional || hiding) { activeJournal = ""; return false; }
    }
  }
  const commit = () => {
    if (owner !== S || epoch !== saveEpoch || (point && point !== checkpointNumber)) return false;
    // A later checkpoint already journaled this turn and retired ours.
    if (journal && activeJournal && journal !== activeJournal && !localStorage.getItem(journal)) return false;
    reconcilePending();
    const origin = saveOrigins.get(S);
    // The usual drag has the same verified parent. No need to unpack it again.
    if (!restored && !verify && origin === submitted && origin?.parent &&
        localStorage.getItem(SAVE_KEY) === origin.raw && localStorage.getItem(bestKey) === origin.best &&
        localStorage.getItem(SAVE_KEY + ".good") === origin.good && mirrorRaw === origin.mirror) {
      if (body !== origin.clean || saveWarned)
        remember(S, publish({ ...origin, stored: true, game: origin }, body, 0, data));
      return true;
    }
    const head = currentSave();
    protectBranches(head);
    if (restored) {
      // A comparison can only discard the exact branches on its card.
      // Pending wins recovered while she was reading require a fresh look.
      if (!card?.choices && (liveConflict || saveKeys(conflictPrefix).length)) {
        deferredGames.clear();
        offerConflict();
        if (overlay?.choices) return false;
      }
      if (head.raw !== (card?.head !== undefined ? card.head : submitted?.raw ?? null) ||
          (!card?.choices && head.source !== (submitted?.source ?? null)) || changedChoices(card)) {
        if (card) card.conflicted = true;
        savePending = true;
        return false;
      }
      if (card && card !== overlay) return false;
      const generation = Math.max(S.generation, head.game.generation) + 1;
      remember(restored, publish(head, saveBody({ ...data, generation }), S.revision));
      restored.generation = generation;
      if ((card?.choices || card?.repair) && receiptAfterChoice) {
        try { verifiedWrite(SAVE_KEY + ".import", receiptAfterChoice); receiptAfterChoice = null; }
        catch (e) { /* a repeat comparison is safer than losing the choice */ }
      }
      liveConflict = null;
      for (const [key] of card?.records || []) {
        try { localStorage.removeItem(key); } catch (e) { /* stale generations cannot win */ }
      }
      return true;
    }
    // An earlier queued point may already have merged another writer's
    // settings. Carry them forward unless this request edited them too.
    if (submitted && origin !== submitted) {
      const local = parseSave(body);
      body = saveBody(withPreferences(local, parseSave(submitted.clean), local, parseSave(origin.clean)));
    }
    const saved = writeSave(head, body);
    // Incoming also means the comparison, if needed, is durable.
    archived = !saved;
    if (saved && verify) {
      const origin = saveOrigins.get(S);
      if (!origin.raw || localStorage.getItem(SAVE_KEY) !== origin.raw) return saveFailed();
      if (origin.raw === head.raw) verifiedWrite(SAVE_KEY, origin.raw);
      saveSucceeded();
    }
    return saved;
  };
  return saveLock(() => {
    const ok = commit();
    if ((ok || archived) && journal && journal === activeJournal) {
      activeJournal = "";
      localStorage.removeItem(journal);
    }
    return ok;
  });
}
function writeSave(head, body) {
  const origin = saveOrigins.get(S);
  if ((origin?.raw === head.raw && origin?.source === head.source) || !head.readable) {
    if (body === origin?.clean && !origin.moved && head.stored?.revision && !head.stored.pu?.hammer && !saveWarned) return true;
    remember(S, publish(head, body, origin?.revision));
    return true;
  }
  const base = parseSave(origin?.clean || saveBody(freshSave()));
  const local = { ...parseSave(body), revision: origin?.revision || 0 };
  const remote = { ...parseSave(head.body), revision: head.game.revision || 0 };
  const { result, incoming } = mergeGame(base, local, remote);
  const merged = saveBody(result);
  const next = head.stored && merged === head.body ? saveOrigins.get(head.game) : publish(head, merged, origin?.revision);
  S.legacyChapterStickers = Math.max(S.legacyChapterStickers, result.legacyChapterStickers);
  if (incoming) { savePending = true; return false; }
  addEarned(S, laterEarned(result));
  const previousHero = S.hero, previousName = madeCat(S.hero)?.name;
  for (const key of [...preferences, ...outfit]) {
    if (sameValue(S[key], local[key])) S[key] = result[key];
  }
  if (previousHero !== S.hero || previousName !== madeCat(S.hero)?.name) catField();
  if (madeCat(local.hero, local) && !madeCat(local.hero, result) && !madeCat(local.hero, base) &&
      Object.keys(result.ownCats).length === catLimit) toast("All six places are full. Choose a save on Home.");
  S.stats.time = Math.max(S.stats.time, result.stats.time);
  S.stats.bestChain = Math.max(S.stats.bestChain, result.stats.bestChain);
  // Cosmetic seeds may differ between the verified disk and live boards.
  for (const key of [...preferences, ...outfit, "stats", "legacyChapterStickers"]) local[key] = result[key];
  remember(S, { ...next, clean: saveBody(local) });
  return true;
}
let lastPending = "", activeJournal = "";
let S = freshSave();
function checkBootSpots(version) {
  boardVersion = version;
  const origin = saveOrigins.get(S);
  if (!origin) return;
  if (origin.bootSpots) protectSpots(S, origin.bootSpots);
  const before = (S.spot || S.dailySpot) && storedSave(origin.source);
  const changed = ["spot", "dailySpot"].filter(k => before?.[k] && S[k] &&
    (before[k].level !== S[k].level || (LEVELS[S[k].level].refit && before[k].layout !== S[k].layout)));
  if (changed.length && !saveNotice) {
    const key = changed[0], p = S[key], n = p.level + 1;
    if (LEVELS[p.level].refit && !p.original)
      saveNotice = "Level " + n + " · fresh board, rewards kept";
    else if (p.daily) {
      if (!p.day || p.day === todayKey()) saveNotice = "You can finish your Daily nap.";
    } else if (before[key].level !== p.level) saveNotice = "Your board moved to level " + n + ".";
    else saveNotice = "Finish your board on level " + n + ".";
  }
  delete origin.bootSpots;
  origin.clean = saveBody(S);
  if (changed.length || hammerRefunds.has(S)) {
    // Persist the validated move once, retaining the original in preservedSpots.
    origin.moved = true;
    if (!checkingSave) save();
  }
}

/* ---------- backup code ----------
   Everything a player has earned, packed into one line of text that starts with
   "BEAN-". Typing it into the game on another phone brings it all back.
   Nothing is sent anywhere: the code is the save. */
function b64(bytes) {
  // Album portraits and long cat names can exceed the argument limit.
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const unb64 = str => Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/")), ch => ch.charCodeAt(0));
const codeSum = body => { let sum = 0; for (const ch of body) sum = (sum * 31 + ch.charCodeAt(0)) % 65536; return sum.toString(16).padStart(4, "0"); };

// A set of small whole numbers as bits, and back again.
function packBits(list) {
  let n = 0; for (const i of list) n = Math.max(n, i + 1);
  const a = new Uint8Array(Math.ceil(n / 8));
  for (const i of list) a[i >> 3] |= 1 << (i & 7);
  return b64(a);
}
function unpackBits(str, max) {
  const out = [];
  try { const a = unb64(String(str || "")); for (let i = 0; i < a.length * 8 && i < max; i++) if ((a[i >> 3] >> (i & 7)) & 1) out.push(i); } catch (e) { /* damaged: none */ }
  return out;
}

const earlyBackup = "This backup may miss your newest turns.";
function makeCode(game = S) {
  return checkingSave ? "" : (provisional ? earlyBackup + "\n" : "") + encodeBackup(game);
}
function encodeBackup(game) {
  let n = 0, np = 0;
  for (const k in game.stars) n = Math.max(n, Number(k) + 1);
  for (const k in game.perfect) np = Math.max(np, Number(k) + 1);
  const stars = new Uint8Array(Math.ceil(n / 4));                    // two bits per level
  for (let i = 0; i < n; i++) stars[i >> 2] |= (game.stars[i] || 0) << ((i & 3) * 2);
  const perfect = new Uint8Array(Math.ceil(np / 8));                 // one bit per level: solved in the fewest slides
  for (let i = 0; i < np; i++) if (game.perfect[i]) perfect[i >> 3] |= 1 << (i & 7);
  // v47 can round-trip future stars and perfects, but drops later chapters,
  // new room placements, and Daily picks or Paw help beyond its catalog.
  const newer = Math.max(n, np) > 2000 || game.notes.some(i => i >= 80) || game.chests.some(i => i >= 80) ||
    Object.keys(game.mem || {}).some(i => +i >= 80) || game.daily.pick >= 1800 ||
    Object.keys(game.pawHelp || {}).some(i => +i >= 1800) ||
    Object.values(game.room.put).some(id => roomItem(id)?.n >= 177);
  // v49 accepts format 2 but silently truncates chapter bits after 88.
  // Only mark exports with new progress. Device saves keep their format.
  const extended = Math.max(n, np) > 2200 || game.notes.some(i => i >= 88) || game.chests.some(i => i >= 88) ||
    Object.keys(game.mem || {}).some(i => +i >= 88) || game.daily.pick >= 2200 ||
    Object.keys(game.pawHelp || {}).some(i => +i >= 2200);
  const data = { v: extended ? 3 : newer ? 2 : 1, p: game.player || "", s: b64(stars), pf: b64(perfect), c: game.coins, u: [game.pu.hint, game.pu.snooze, game.pu.treat, 0, game.pu.peek, game.pu.swipe, game.pu.bell], pr: game.purr, pg: game.peekGift ? 1 : 0, hg: game.hammerGot ? 1 : 0,
    h: game.hero, ck: game.cats, n: game.names, t: game.hat, o: game.hats, nk: game.neck, ns: game.necks, w: game.wear, d: [game.daily.last, game.daily.streak],
    x: [game.sound ? 1 : 0, game.music ? 1 : 0, game.track, game.meow || 0, game.timer ? 1 : 0, game.shapes ? 1 : 0, game.calm ? 1 : 0, game.quietMusic ? 1 : 0] };
  if (Object.keys(game.ownCats || {}).length) data.mc = game.ownCats;
  if (game.catGone?.length) data.mg = game.catGone;
  if (game.textSize) data.x.push(game.textSize);
  if (game.shapesSeen || game.keepsakesSeen || game.firstPlay) data.intro = +game.shapesSeen + 2 * game.keepsakesSeen + 4 * game.firstPlay;
  if (game.daily.paid?.length) data.paid = game.daily.paid;
  if (Number.isInteger(game.daily.zone)) data.d.push(game.daily.zone);
  if (game.daily.day && Number.isInteger(game.daily.pick)) data.pick = [game.daily.day, game.daily.pick, +!!game.daily.borrowed];
  if (game.spent) data.spent = game.spent;
  // the room: one bit per thing she owns (by its fixed number), then what stands in each spot (-1: nothing)
  const extended = game.room.own.some(id => roomItem(id)?.n >= 165);
  const own = new Uint8Array(extended ? Math.ceil(ROOM_ITEMS.length / 8) : ROOM_OWN_BYTES);
  for (const id of game.room.own) { const it = roomItem(id); if (it && !it.level) own[it.n >> 3] |= 1 << (it.n & 7); }
  data.rm = b64(own);
  const spotNums = list => list.map(spot => { const it = roomItem(game.room.put[spot]); return it ? it.n : -1; });
  data.rp = spotNums(ROOM_SPOTS);
  data.rk = spotNums(KITCHEN_SPOTS);                                 // the Kitchen and the Garden, the same way
  data.rg = spotNums(GARDEN_SPOTS);
  data.nr = packBits(game.notes);                                       // love notes read, one bit per chapter
  data.cs = packBits(game.chests);                                      // chapter chests opened
  data.lc = game.legacyChapterStickers;                                 // include zero to prevent another migration
  if (game.mem && Object.keys(game.mem).length) data.mem = cleanMem(game.mem);
  data.gf = [game.gift.last, game.gift.day, game.gift.weeks];
  if (game.gift.waiting) data.gf.push(game.gift.waiting);
  if (game.xmasGift) data.xg = game.xmasGift;
  data.st = [game.stats.cats, Math.floor(game.stats.time), game.stats.best, game.stats.gifts, game.stats.bestChain];
  data.ro = [game.roll, game.rollBest];                                    // perfect levels in a row: now, and the best
  data.tw = packBits(game.twists);                                      // twist cards seen
  if (Object.keys(game.pawHelp || {}).length) data.pa = cleanPawHelp(game.pawHelp);
  data.rx = game.relaxSeen ? 1 : 0;                                     // the relaxed-mode offer was shown
  if (game.favorites.length) data.fav = game.favorites;
  data.shop = cleanShop(game.shop);
  if (game.feather) data.ft = 1;
  const body = b64(new TextEncoder().encode(JSON.stringify(data)));
  return "BEAN-" + body + "-" + codeSum(body);
}

// Find the code inside whatever was pasted. Line breaks and spaces inside it are fine, and so are
// words before or after it ("my code: BEAN-... thanks!"). The check digits must still match.
const maxBackupText = 262144;
function findCode(text, decode = body => body) {
  text = String(text);
  if (text.length > maxBackupText) return null;
  const flat = text.replace(/\s+/g, "");
  // One rolling checksum per plausible JSON start. Bound both scanning
  // and decoding, including pasted runs of fake prefixes or check digits.
  let work = 4 * maxBackupText;
  for (let at = flat.indexOf("BEAN-"); at >= 0; at = flat.indexOf("BEAN-", at + 5)) {
    const start = at + 5;
    if (flat[start] !== "e") continue; // every exported JSON object starts with {
    let sum = 0;
    for (let i = start; i < flat.length && /[A-Za-z0-9_-]/.test(flat[i]); i++) {
      if (--work < 0) return null;
      if (flat[i] === "-" && sum.toString(16).padStart(4, "0") === flat.slice(i + 1, i + 5)) {
        if ((work -= i - start) < 0) return null;
        try {
          const body = flat.slice(start, i);
          const data = JSON.parse(new TextDecoder().decode(unb64(body)));
          const got = [1, 2, 3].includes(data?.v) && typeof data.s === "string" && decode(body, data);
          if (got) return got;
        } catch (e) { /* a name or damaged code may precede the real one */ }
      }
      sum = (sum * 31 + flat.charCodeAt(i)) & 65535;
    }
  }
  return null;
}

function readCode(text) {
  if (!levelsReady || !LEVELS.length) { toast("Levels could not load. Please reopen the game to restore."); return null; }
  return findCode(text, (_, data) => decodeSave(data));
}
function decodeSave(d) {
  const count = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const out = freshSave();
  out.setup = true;
  out.shapesSeen = !!(d.intro & 1);
  out.keepsakesSeen = !!(d.intro & 2);
  out.player = String(d.p || "").slice(0, 16);
  // A newer game may have more levels than this phone has yet.
  const limit = 5000;
  try {
    const stars = unb64(String(d.s || ""));
    for (let i = 0; i < stars.length * 4 && i < limit; i++) { const v = (stars[i >> 2] >> ((i & 3) * 2)) & 3; if (v) out.stars[i] = v; }
  } catch (e) { return null; }
  try {                                               // older codes have no "pf": no paw stamps, nothing else lost
    const perfect = unb64(String(d.pf || ""));
    for (let i = 0; i < perfect.length * 8 && i < limit; i++) if (out.stars[i] && (perfect[i >> 3] >> (i & 7)) & 1) out.perfect[i] = 1;
  } catch (e) { out.perfect = {}; }
  out.coins = count(d.c, Number.MAX_SAFE_INTEGER);
  out.spent = count(d.spent, Number.MAX_SAFE_INTEGER);
  const u = Array.isArray(d.u) ? d.u : [];
  // The fourth slot and hg keep codes readable both ways, even on an older phone.
  out.pu = Object.fromEntries(["hint", "snooze", "treat", "hammer", "peek", "swipe", "bell"].map((id, i) =>
    [id, count(u[i], id === "hammer" ? 999 : Number.MAX_SAFE_INTEGER)]));
  out.purr = cleanPurr(d.pr);                         // older codes have no jar yet: it starts empty
  out.peekGift = d.pg === 1;
  out.hammerGot = d.hg === 1;
  refundHammers(out);
  // Lists keep only the ids this game knows, each one once. Older codes have no "ck", "nk" or "ns": those start empty.
  const known = (list, ok) => [...new Set(Array.isArray(list) ? list : [])].filter(ok);
  out.ownCats = d.mc; out.catGone = d.mg; cleanOwn(out);
  out.hero = HEROES.includes(d.h) || madeCat(d.h, out) ? d.h : "k";
  out.cats = known(d.ck, k => HEROES.includes(k) && CAT_STARS[k] > 0);
  keepHero(out);                                      // the cat she had as her own stays hers
  if (d.n && typeof d.n === "object") for (const k of Object.keys(d.n)) if (HEROES.includes(k) && typeof d.n[k] === "string" && d.n[k]) out.names[k] = d.n[k].slice(0, 12);
  out.hats = known(d.o, id => HATS.some(h => h.id === id));
  out.hat = out.hats.includes(d.t) ? d.t : "";
  out.necks = known(d.ns, id => NECKS.some(q => q.id === id));
  out.neck = out.necks.includes(d.nk) ? d.nk : "";
  out.wear = cleanWear(d.w, out);                     // older codes have no "w": the other cats wear nothing
  if (Array.isArray(d.d)) out.daily = { ...out.daily, last: String(d.d[0] || ""), streak: count(d.d[1], 9999) };
  if (d.paid) out.daily.paid = paidDays(d.paid);
  if (Number.isInteger(d.d?.[2]) && Math.abs(d.d[2]) <= 840) out.daily.zone = d.d[2];
  if (Array.isArray(d.pick) && Number.isFinite(dayNumber(d.pick[0])) && Number.isInteger(d.pick[1]) && LEVELS[d.pick[1]]) {
    out.daily.day = d.pick[0]; out.daily.pick = d.pick[1]; out.daily.borrowed = d.pick[2] === 1;
  }
  const x = Array.isArray(d.x) ? d.x : [1, 1, 0, 0, 1, 0, 0];
  out.sound = !!x[0]; out.music = !!x[1]; out.track = fixTrack(x[2]);
  out.meow = fixMeow(count(x[3], 99));                // a meow that was taken out comes back as Mrow
  out.textSize = fixTextSize(x[8]);
  out.firstPlay = !!(d.intro & 4) && !Object.keys(out.stars).length;
  out.timer = !!x[4]; out.shapes = !!x[5]; out.calm = !!x[6];
  out.quietMusic = x[7] === 1;
  // Older codes have no room ("rm", "rp"): the room starts empty. Codes from before the Kitchen
  // and the Garden have no "rk" or "rg": those rooms start empty. Unknown numbers are dropped.
  try {
    const bits = unb64(String(d.rm || "")), room = { own: [], put: {} };
    for (const it of ROOM_ITEMS) if ((bits[it.n >> 3] >> (it.n & 7)) & 1) room.own.push(it.id);
    for (const [list, nums] of [[ROOM_SPOTS, d.rp], [KITCHEN_SPOTS, d.rk], [GARDEN_SPOTS, d.rg]]) {
      const rp = Array.isArray(nums) ? nums : [];
      list.forEach((spot, i) => { const it = ROOM_ITEMS.find(q => q.n === rp[i]); if (it) room.put[spot] = it.id; });
    }
    out.room = cleanRoom(room, out.stars);
  } catch (e) { out.room = { own: [], put: {} }; }
  // Older codes have none of these: no notes read, no chests opened, a fresh gift week, zero counts.
  out.notes = unpackBits(d.nr, MAX_CHAPTERS);
  out.chests = unpackBits(d.cs, MAX_CHAPTERS);
  out.legacyChapterStickers = chapterBadges(d.lc, out.stars);
  out.mem = cleanMem(d.mem);
  const gf = Array.isArray(d.gf) ? d.gf : [];
  out.gift = { last: /^\d{4}-\d\d-\d\d$/.test(String(gf[0] || "")) ? String(gf[0]) : "", day: count(gf[1], 7), weeks: count(gf[2], 99999) };
  out.gift.waiting = count(gf[3], 99999);
  out.xmasGift = cleanXmasYear(d.xg);
  const st = Array.isArray(d.st) ? d.st : [];
  out.stats = { cats: count(st[0], 1e9), time: count(st[1], 1e9), best: Math.max(count(st[2], 99999), out.daily.streak), gifts: count(st[3], 1e9), bestChain: cleanChain(st[4]) };
  const ro = Array.isArray(d.ro) ? d.ro : [];                         // older codes have no "ro": no streak yet
  out.roll = count(ro[0], 99999); out.rollBest = Math.max(out.roll, count(ro[1], 99999));
  out.twists = unpackBits(d.tw, 32);                                  // older codes: no twist cards seen yet
  out.pawHelp = cleanPawHelp(d.pa);
  out.relaxSeen = d.rx === 1;
  out.favorites = cleanFavorites(d.fav);
  out.shop = cleanShop(d.shop);
  out.feather = d.ft === 1;
  return cleanProgress(out);
}

const totalStars = () => starSum(S);
const nextUnsolved = () => { for (let i = 0; i < LEVELS.length; i++) if (!S.stars[i]) return i; return 0; };
// A cat can be chosen once she has enough stars for it (or it was already hers).
const catOpen = k => !!madeCat(k) || totalStars() >= CAT_STARS[k] || S.cats.includes(k);
const nextCat = () => HEROES.find(k => !catOpen(k)) || "";

// Only the original cast trades places with Bean. Made cats never recolour a puzzle.
function skin(key) {
  if (S.hero === "k" || ownId(S.hero)) return key;
  if (key === "k") return S.hero;
  if (key === S.hero) return "k";
  return key;
}
const coats = { k: "Black", g: "Gray", o: "Orange", b: "Blue", w: "White", p: "Purple",
  m: "Green", a: "Pink", c: "Brown", z: "Teal", f: "Calico" };
const coatName = key => coats[key] || furLabel(madeCat(key)?.fur);
const catName = key => (!ownId(key) && S.names[key]) || coatSpec(key).name;

/* ---------- daily puzzle ---------- */
const todayKey = d => { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// Keep an existing Daily even on an older phone with no campaign clears.
function existingDaily(day) {
  const spot = S.dailySpot;
  if (spot && (!spot.day || spot.day === day)) return spot.level;
  if (S.daily.day === day && Number.isInteger(S.daily.pick) && S.daily.pick >= 0 && S.daily.pick < LEVELS.length) return S.daily.pick;
  return -1;
}
function dailyIndex() {
  const day = todayKey(), existing = existingDaily(day);
  if (existing >= 0) return existing;
  let pool = [];
  for (let i = 0; i < LEVELS.length; i++) if (S.stars[i]) pool.push(i);
  // A short, familiar nap, with no lesson, creaky boards, arrows or yarn.
  const cozy = pool.filter(i => {
    const l = LEVELS[i];
    return l.best <= 40 && !l.guide && !l.hint && !/[c^v<>y]/.test(l.map.join(""));
  });
  // If the only cozy one was yesterday's, give the others a turn too.
  if (cozy.length > 1 || (cozy.length === 1 && cozy[0] !== S.daily.pick)) pool = cozy;
  if (!pool.length) return -1;
  // Borrow a short, lesson-free puzzle until she has two of her own.
  if (!dailyDone() && S.stars[0] && cozy.length < 2 && pool.every(i => i < 4)) pool = [2, 3];
  let h = 2166136261;
  for (const ch of day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  let at = (h >>> 0) % Math.max(1, pool.length);
  if (pool.length > 1 && pool[at] === S.daily.pick) at = (at + 1) % pool.length;      // never the same level two days running
  S.daily.day = day; S.daily.pick = pool[at] || 0;
  S.daily.borrowed = !S.stars[S.daily.pick];
  save();
  return S.daily.pick;
}
// Remember paid calendar days as inclusive runs. A short rollback is
// travel (practice only). A larger correction can start a new streak,
// but jumping back and forth never pays for the same date twice.
function dayNumber(key) {
  if (typeof key !== "string" || !/^\d{4}-\d\d-\d\d$/.test(key)) return NaN;
  const ms = Date.parse(key + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(key) ? ms / 86400000 : NaN;
}
function paidDays(list) {
  const runs = Array.isArray(list) ? list.filter(r => Array.isArray(r) && r.length === 2 &&
    r.every(Number.isSafeInteger) && r[0] >= -719528 && r[1] <= 2932896 && r[0] <= r[1]).sort((a, b) => a[0] - b[0]) : [];
  const out = [];
  for (const [start, end] of runs) {
    const last = out[out.length - 1];
    if (last && start <= last[1] + 1) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  // Even after years of gaps, retain a conservative lower bound.
  if (out.length > 512) out.splice(0, out.length - 511, [out[0][0], out[out.length - 512][1]]);
  return out;
}
function dailyDone() {
  const today = dayNumber(todayKey()), last = dayNumber(S.daily.last);
  return last >= today && last - today < Math.max(3, S.daily.paid ? 0 : S.daily.streak || 0) ||
    !!S.daily.paid?.some(([a, b]) => a <= today && today <= b);
}
function dailyStreak() {
  if (dailyDone()) return S.daily.streak || 1;
  if (S.daily.last > todayKey()) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (S.daily.last === todayKey(y)) return S.daily.streak || 0;
  // A trip east can skip a calendar day. Also check the last win's zone.
  const zone = S.daily.zone;
  if (Number.isInteger(zone) && Math.abs(zone) <= 840 && zone > new Date().getTimezoneOffset()) {
    const yesterday = new Date(Date.now() - zone * 60000 - 86400000).toISOString().slice(0, 10);
    if (S.daily.last >= yesterday) return S.daily.streak || 0;
  }
  return 0;
}
// Winning today's Daily nap is the one daily habit: it keeps the streak going, counts one
// day of the gift week (day 7 rounds off a week), and her cat brings today's gift (room.js).
function markDaily() {
  if (dailyDone()) return false;
  const today = dayNumber(todayKey()), last = dayNumber(S.daily.last);
  const prior = S.daily.paid || (Number.isFinite(last) ? [[last - Math.max(1, S.daily.streak) + 1, last]] : []);
  const paid = paidDays([...prior, [today, today]]);
  S.daily = Object.assign({}, S.daily, { last: todayKey(), paid, streak: dailyStreak() + 1, zone: new Date().getTimezoneOffset() });
  S.stats.best = Math.max(S.stats.best, S.daily.streak);
  const day = S.gift.day >= 7 ? 1 : S.gift.day + 1;
  S.gift = Object.assign({}, S.gift, { day, weeks: S.gift.weeks + (day === 7 ? 1 : 0), waiting: (S.gift.waiting || 0) + 1 });
  return true;
}

/* ---------- words ---------- */
const WORDS = {
  en: {
    play: "Play level {0}", continue_level: "Continue level {0}", daily: "Daily nap", daily_done: "Daily nap done", streak: "Streak: {0}",
    mycat: "My cat", shop: "Shop", settings: "Settings", level: "Level {0}",
    left: "{0} left", slides: "{0} slides", slides_of: "{0} / {1} slides",
    win: "All tucked in!", lose: "Time's up!", paused: "Paused",
    win_slides: "Solved in {0} slides", win_slide1: "Solved in 1 slide", perfect: "Perfect!",
    star_marks: "3 stars: {0} or fewer. 2 stars: {1} or fewer.",
    star_rule: "Half the time left for 3 stars", star_snooze: "Snooze caps stars at 2",
    star_relaxed: "Relaxed mode: fewer moves, more stars.", relaxed_done: "Solved", time_left: "Time left: {0}",
    coin_won: "+1 coin", coins_won: "+{0} coins", gift: "A gift: 1 {0}!", new_cat: "New cat: {0}!", streak_days: "Daily streak: {0}",
    next: "Next level", again: "Play again", retry: "Try again", home: "Home", resume: "Resume", restart: "Restart",
    done: "Done", back: "Back", start: "Start playing",
    need_bed: "{0} cats still need a bed.", need_bed1: "1 cat still needs a bed.", use_snooze: "Snooze +30 sec", snooze_cap: "Maximum 2 stars",
    s_sound: "Sound effects: {0}", s_music: "Music: {0}", m_0: "Lullaby", m_1: "Sunny Window", m_2: "Tiptoe", m_3: "Dreamy", m_4: "Zoomies", m_5: "Hot Springs Town", m_6: "Happy Adventure", m_7: "Flowerbed Fields", m_8: "Catmint", m_9: "Cozy Puzzle", m_10: "Hush Hamlet", m_17: "Calm mix",
    pick_music: "Music", pick_meow: "Meow sound",
    s_meow: "Meow: {0}", w_0: "Mrow", w_1: "Soft mew", w_2: "Kitten", s_timer: "Timer: On", s_timer_off: "Timer: Off (relaxed)",
    s_shapes: "Shapes on cats: {0}", s_calm: "Calm motion: {0}", on: "On", off: "Off",
    next_cat: "Next cat: {0} at {1} stars", all_cats: "All cats are yours!", cat_locked: "{0} joins you at {1} stars",
    stars_of: "{0} of {1} stars",
    pu_hint: "Hint", pu_snooze: "Snooze", pu_treat: "Helping Paw", pu_peek: "Peek", pu_swipe: "Paw Swipe", pu_bell: "Jingle Bell", pu_short_treat: "Paw", pu_short_swipe: "Swipe", pu_short_bell: "Bell",
    pu_swipe_d: "Knocks one block off the board", pu_bell_d: "Opens every lock and gate",
    ri_p_lullaby: "Sleepy portrait", ri_kb_blossom: "Blossom bowl", ri_b_quilt: "Patchwork bed",
    ri_gp_boats: "Paper boats", ri_s_music: "Music box", ri_gl_comets: "Star garland",
    ri_kk_honey: "Honey clock", ri_gpt_cat: "Cat planter", ri_h_crane: "Paper crane",
    ri_kru_melon: "Melon mat", ri_gt_wish: "Wishing tree", ri_s_sunrise: "Sunrise clock", ri_p_morning: "Morning light",
    keepsakes: "Your keepsakes", keep_next: "Level {0} · {1}", keep_won: "{0} for the {1}!",
    keep_first: "Your first keepsake", keep_tip: "Tap Decorate in your room to place them.", keep_wait: "Finish level {0} to keep it.",
    goal_gift: "{0} more levels to a gift!", goal_gift1: "Next level brings a gift!", goal_chapter: "{0} more levels to finish {1}", goal_chapter1: "One more level finishes {1}!", goal_cat: "{0} more stars and {1} joins you!", goal_jar: "The purr jar is almost full!",
    jar_tip: "{0}/{1} purrs for 1 {2}. Quick tucks add extra purrs.", fun_free: "You got 2 free: {0}!", jar_full: "Purr jar full: 1 {0}!", helper_new: "A new helper!", h_jar_title: "Something new!",
    jar_wait: "Jar full! Finish this level to get your {0}.",
    open_gate: "Fill this bed to open the gate.", open_lower: "Fill both bunks to open the gate.",
    h_picture: ["A hidden picture", "Beds slide over the prints as usual."],
    picture_tip: "Beds can cross pink hearts.",
    how_play: "How to play", free_step: "Show one free step", free_paw: "Paw can tuck one in for free",
    bed_count: "The number shows how many cats still fit.",
    teal_bed: "Drag the teal bed to {0}.",
    pu_hint_d: "Shows steps to the next cat", pu_snooze_d: "Adds 30 seconds", pu_treat_d: "Slides a bed for you", pu_peek_d: "See under blankets for 5 seconds",
    peek_free: "2 free Peeks! Tap the eye to see under blankets.",
    move_goal: "{0} steps for 3 stars", move_count: "{0} / {1} steps", move_done: "Solved in {0} steps",
    try_three: "Try for 3 stars", guide_again: "Show me again", go_back: "Go back",
    restart_q: "Start this level over?", replace_spot: "Leave level {0}?", replace_warn: "Starting this level will clear your saved moves.",
    paw_slide: "Slide for me", paw_route: "Helping Paw", paw_first: "Move this bed first", paw_moves: "{0} steps", paw_one: "1 move",
    route_warn: "May lose a star",
    hint_use: "Use hint", route_changed: "The beds moved. Try again.", route_failed: "No safe path found. Try Undo.",
    paw_busy: "Helping Paw is sliding the bed", buy_use: "Use for {0} coins",
    refund_one: "Your Hammer became {0} coins", refund_many: "Your Hammers became {0} coins",
    bought: "Bought 1 {0}", bought_item: "It's yours: {0}!", need_coins: "You need {0} more coins",
    buy_q: "Buy {0}?", buy_yes: "Buy", buy_no: "Not now", buy_have: "You have {0} coins",
    aim_treat: "Pick a bed. Paw slides it.", aim_hint: "Pick a bed. Hint shows steps.", aim_swipe: "Tap a block to remove it.", aim_cancel: "Tap away to cancel",
    bed_wait: "This bed has to wait. Try this first.", no_hint: "No hint right now",
    thinking: "Thinking", hint_lost: "Try undo or restart",
    pick_cat: "Pick your cat", name_cat: "Tap the name to change it", no_hat: "None",
    tab_cats: "Cats", tab_hats: "Hats", tab_neck: "Neck", wear_tip: "Try or wear. Tap again to take off.", buy_tip: "Tap again to buy and wear.", outfits: "Outfits",
    shop_help: "Helpers", neckwear: "Neckwear", collections: "Collections", favorites: "Favorites",
    moonlight: "Moonlight", strawberry: "Strawberry", first_nap: "First nap", rainy_afternoon: "Rainy afternoon", little_royalty: "Little royalty",
    affordable: "I can afford", owned: "Owned", wearing: "Wearing", placed: "In room",
    shop_short: "{0} more", shop_need: "Need {0} more coins", shop_wear: "Wear", shop_place: "Place", take_off: "Take off", remove: "Remove", try: "Try",
    buy_wear: "Buy and wear", buy_place: "Buy and place", shop_buy: "Buy {0}", buy_left: "{0} coins left after buying",
    shop_fave: "{0} · {1} coins", shop_empty: "Nothing in this price range yet",
    no_faves: "Tap a heart to save a favorite", all_items: "Show all", shop_open: "Finish level {0} to open the {1}",
    shop_after: "After level {0}", shop_free: "Get collection", shop_get: "Get {0}?", get: "Get", shop_cost: "{0} coins",
    hat_bow: "Bow", hat_cap: "Nightcap", hat_flower: "Flower", hat_party: "Party hat", hat_crown: "Crown",
    hat_beanie: "Beanie", hat_tophat: "Top hat", hat_wizard: "Wizard hat", hat_santa: "Santa hat",
    neck_collar: "Bell collar", neck_bowtie: "Bow tie", neck_scarf: "Scarf", neck_sweater: "Christmas sweater",
    hat_frog: "Frog hat", hat_bee: "Bee tips", hat_berry: "Berry", hat_mask: "Eye mask", hat_egg: "Fried egg",
    neck_cape: "Star cape", neck_daisy: "Daisies", neck_bib: "Paw bib", neck_pearl: "Pearls",
    backup: "Name and saving", your_name: "Your name", your_code: "Your backup code", copy: "Copy backup code",
    copied: "Copied! Send it to yourself to keep it safe.", code_note: "It holds your stars, coins, cats, outfits and room.",
    code_note2: "Copy a fresh one now and then.", have_code: "New phone? Paste your code here", restore: "Restore",
    restore_sure: "Tap Restore again to replace this phone's progress", bad_code: "That code doesn't look right",
    restored: "Progress restored!", welcome: "Welcome back, {0}!",
    powerups: "Powerups", have: "You have {0}",
    c_nap: "Nap Time", c_rails: "On Rails", c_lock: "Lock and Key", c_blanket: "Blanket Fort",
    c_gate: "Baby Gates", c_house: "Full House", c_maze: "Pillow Maze", c_dream: "Dream Team",
    c_9: "Night Train", c_10: "Safe and Sound", c_11: "Side Tracks", c_12: "Hide and Sleep",
    c_13: "Pajama Party", c_14: "Midnight Snack", c_15: "Deep Sleep", c_16: "Rail Yard",
    c_17: "Under Lock and Key", c_18: "Pillow Fort", c_19: "Full Moon", c_20: "Sweet Dreams",
    c_21: "Sleepwalkers", c_22: "Cat Tower", c_23: "Moonlight", c_24: "Catnip Club",
    c_25: "Window Seat 25", c_26: "Purr Factory", c_27: "Starry Night", c_28: "Nine Lives",
    b_k: "Naps anywhere. Even on your keyboard.", b_g: "Chirps at birds. Has never caught one.",
    b_o: "Thinks every box is a gift for him.", b_b: "Loves the rain. From indoors.",
    b_w: "Soft as butter. Steals your pillow.", b_p: "Wobbles when she runs. Runs a lot.",
    b_m: "Grows a little sprout when happy.",
    b_a: "Sweet as a bun. Hides your socks.", b_c: "Warm like hot cocoa. Sits on your book.",
    b_z: "Vanishes at bath time. Every time.", b_f: "Follows the sun from chair to chair.",
    h_drag: ["Drag the bed over the sleeping cats.", "It takes cats of its own color."],
    h_block: ["Another cat blocks the way.", "Tuck that cat in first."],
    h_rail: ["New: beds with arrows are on rails.", "They only slide the way the arrows point."],
    h_lock: ["New: a locked bed can't move.", "Fill the bed with the key to open it."],
    h_blanket: ["New: who is under the blanket?", "Slide a bed next to it to peek."],
    h_gate: ["New: a gate keeps beds away from a cat.", "Fill the bed of the gate's color to open it."],
    h_mix: ["Rails and locks together.", "Plan the order before you slide."],
    h_mix2: ["Gates, locks and blankets.", "Peek first, then plan."],
    h_all: ["Everything at once.", "Take your time. You know all the tricks."],
    h_creaky: ["New: creaky boards break after a bed crosses them.", "Plan your path. A broken board is a hole."],
    h_oneway: ["New: arrow tiles go one way.", "A bed on an arrow can only move the way it points."],
    h_bunk: ["Two beds in one!", "Fill the top bed, then the bottom one."],
    h_rug: ["Matching rugs", "Only a bed of the same color can cross. Yarn stays off rugs."],
    h_jar: ["The purr jar", "Each cat adds a purr. Tuck cats in a row for extra purrs. A full jar gives a helper."],
    h_swipe: ["Paw Swipe", "Tap Swipe, then tap a block."],
    h_bell: ["Jingle Bell", "One ring opens every lock and gate on the board."],
    rug_hint: "Slide the matching bed over the rug.",
    h_yarn: ["New: yarn balls.", "A bed pushes a ball one square. A ball in a corner stays stuck."],
    t_levels: "Levels", t_home: "Home", t_room: "Room", chapter_line: "Chapter {0} · {1}",
    on_roll: "{0} perfect levels in a row!", twist_new: "A new twist!", ok: "OK", twists_met: "Twists you have met. Tap one to see it again.",
    twists_none: "New twists you meet will show here.", relax_q: "Go on without the timer", chest_ready: "Chest ready!",
    search_limit: "I’m unsure. Undo can help if you’re stuck.",
    stuck: "The beds can't reach their cats now.", stuck2: "Go back for free. Your clock is paused.", stuck_free: "Go back for free to try a new way.",
    room: "My room", room_tip: "Tap a spot to decorate", room_none: "Nothing here", in_room: "In your room",
    chapters: "Chapters", chapter_n: "Chapter {0}", where: "Where I am", you_here: "You are here",
    new_room: "New room: the {0}!",
    note_title: "A note for you", note_from: "Chapter {0}: {1}", note_where: "Read it again any time in the Album.",
    notes_none: "Finish a chapter to unlock your first note.", notes_count: "{0} of {1} notes unlocked",
    save_now: "Back up to Files", save_file_note: "Keep the file in Files or Notes.",
    backup_skip: "Skips open boards", backup_photo: "and your room photo.",
    load_file: "Load a saved file", or_code: "Or use a code", last_saved: "Last backup: {0}", never_saved: "No backup made",
    saved_ok: "Keep your backup file safe.", saved_copy: "Code copied. Paste it somewhere safe.",
    load_sure: "Replace this phone's progress?",
    load_current: "On this phone · {0}", load_incoming: "In this backup · {0}", load_yes: "Yes, load it", load_no: "Not now",
    bad_file: "No save found in that file.", save_remind: "Time to back up in Settings › More.",
    today: "today", yesterday: "yesterday", days_ago: "{0} days ago",
    album: "Album", tab_chapters: "Notes", tab_stats: "Stats", tab_stickers: "Stickers",
    page_of: "{0} of {1}", pic_locked: "Finish chapter {0} to paint this one",
    chest_title: "Treasure!", chest_got: "For your cat: {0}", chest_tip: "3 stars on every level of a chapter opens its chest",
  },
};
function counted(n, noun, more = "") {
  return n + " " + more + noun + (Number(n) === 1 ? "" : "s");
}
function t(key) {
  const v = WORDS.en[key] || key;
  if (typeof v !== "string" || !v.includes("{")) return v;
  const args = arguments;
  // Match the template only. A player's name must never be edited.
  return v.replace(/\{(\d)\}(?:( (?:more )?)(star|coin|level|step|day|move|purr|slide|cat|bed)s\b)?/g, (_, i, gap, noun) => {
    const value = args[Number(i) + 1];
    return noun ? counted(value, noun, gap.slice(1)) : value;
  });
}
const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* ---------- sound: made on the fly, no audio files ---------- */
let actx = null;
function audio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (e) { return null; }
    makeBuses();
    decodeEffects();
  }
  // An iPhone pauses audio when you leave the game ("suspended" or "interrupted").
  // Wake it again on the next touch, whatever the paused state is called.
  if (actx.state !== "running") { try { const p = actx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* try again next touch */ } }
  return actx;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && actx && (S.sound || S.music)) audio(); recordedMusic(false); });

/* Two mixing buses. Every sound effect goes through a soft limiter, so a full bed's tuck note,
   chime, meow and purr can land together without crackling on a phone speaker. All music goes
   through its own volume, which dips for a moment under a meow or the win tune, then comes back. */
let sfxBus = null, musicBus = null;
// Web Audio's compressor adds its own make-up gain. This trim takes it back off, so sounds
// below the limit play exactly as loud as before (measured with OfflineAudioContext).
const LIMIT_TRIM = 0.816;
function makeBuses() {
  try {
    const lim = actx.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 20;
    lim.attack.value = 0.003; lim.release.value = 0.15;
    const trim = actx.createGain(); trim.gain.value = LIMIT_TRIM;
    lim.connect(trim); trim.connect(actx.destination);
    sfxBus = lim;
    musicBus = actx.createGain(); musicBus.connect(actx.destination);
  } catch (e) { sfxBus = musicBus = null; }
}
const sfxOut = () => sfxBus || actx.destination;
const musicOut = () => musicBus || actx.destination;
// Lower the music to "level" (0 to 1) for "hold" seconds, then let it ease back.
const ducks = [];
function duckMusic(level, hold) {
  if (!musicBus || !S.music || !S.sound) return;
  const g = musicBus.gain, now = actx.currentTime;
  // Keep only the deepest hold at each expiry, including longer, shallower tails.
  ducks.push({ level, end: now + hold });
  ducks.sort((a, b) => a.level - b.level || b.end - a.end);
  g.cancelScheduledValues(now);
  let at = now, count = 0;
  for (const d of ducks) if (d.end > at) {
    g.setTargetAtTime(d.level, at, count ? .3 : .04);
    ducks[count++] = d;
    at = d.end;
  }
  ducks.length = count;
  g.setTargetAtTime(1, at, .3);
}

function tone(freq, dur, o) {
  o = o || {};
  if (!(o.music ? S.music : S.sound)) return;
  const a = audio(); if (!a || a.state !== "running") return;
  const osc = a.createOscillator(), g = a.createGain(), t0 = o.at || a.currentTime + (o.delay || 0);
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t0 + (o.attack || 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(o.bus || (o.music ? musicOut() : sfxOut()));
  osc.start(t0); osc.stop(t0 + dur + 0.03);
}
// Each cat has its own voice: higher or lower.
const VOICE = { k: 1.0, g: 1.18, o: 0.86, b: 0.95, w: 1.3, p: 1.42, m: 1.1, a: 1.24, c: 0.8, z: 1.5, f: 0.92 };

// A meow, built from scratch: a buzzy note that rises ("me") then falls ("ow"),
// pushed through a filter that slides from a bright "e" sound to a round "o" sound.
// Three recordings to choose from in Settings (see CREDITS.md). The first is the owner's own pick: it is the default.
const MEOW_FILES = ["sounds/meow-mrow.wav", "sounds/meow-soft.wav", "sounds/meow-kitten.wav"];
// Levelled by ear-weighted loudness: Mrow sits a touch lower than before (the music now dips
// under every meow, so it still stands out), and the soft meow is brought up nearer the others.
const MEOW_GAIN = [0.66, 1.0, 0.5];
const MEOW_SPREAD = [0.1, 0.4, 0.4];      // how much each cat's voice shifts the pitch (the default stays close to the original)
const meowBuffers = [];
// o (optional): { vol, rate } to play it softer (vol 0 to 1) and higher (rate), for the cat chorus.
function meow(delay, pitch, o) {
  if (!S.sound) return;
  const a = audio(); if (!a || a.state !== "running") return;
  o = o || {};
  const vol = o.vol === undefined ? 1 : o.vol, rate = o.rate || 1;
  const rec = meowBuffers[S.meow];
  if (rec) {                                       // the real recording, a little higher or lower for each cat
    const src = a.createBufferSource(), g = a.createGain();
    src.buffer = rec;
    const spread = MEOW_SPREAD[S.meow] || 0.4;
    src.playbackRate.value = (1 - spread * 0.2 + ((pitch || 1) - 0.86) * spread) * rate;
    g.gain.value = (MEOW_GAIN[S.meow] || 0.6) * vol;
    src.connect(g); g.connect(sfxOut());
    src.start(a.currentTime + (delay || 0));
    duckMusic(0.55, (delay || 0) + 0.7);
    return;
  }
  const t0 = a.currentTime + (delay || 0), dur = 0.5 + Math.random() * 0.12;
  const f0 = 540 * (pitch || 1) * rate * (0.97 + Math.random() * 0.06);
  const osc = a.createOscillator(); osc.type = "sawtooth";
  osc.frequency.setValueAtTime(f0 * 0.72, t0);
  osc.frequency.linearRampToValueAtTime(f0 * 1.28, t0 + 0.13);
  osc.frequency.linearRampToValueAtTime(f0 * 1.08, t0 + 0.3);
  osc.frequency.linearRampToValueAtTime(f0 * 0.6, t0 + dur);
  const mouth = a.createBiquadFilter(); mouth.type = "bandpass"; mouth.Q.value = 3.2;
  mouth.frequency.setValueAtTime(2400, t0);
  mouth.frequency.linearRampToValueAtTime(1500, t0 + 0.2);
  mouth.frequency.linearRampToValueAtTime(780, t0 + dur);
  const body = a.createBiquadFilter(); body.type = "lowpass"; body.frequency.value = 1000;
  const g = a.createGain(), g2 = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.55 * vol), t0 + 0.07);
  g.gain.setValueAtTime(Math.max(0.001, 0.55 * vol), t0 + 0.28);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g2.gain.setValueAtTime(0.0001, t0);
  g2.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.07 * vol), t0 + 0.07);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(mouth); mouth.connect(g); g.connect(sfxOut());
  osc.connect(body); body.connect(g2); g2.connect(sfxOut());
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

/* ---------- recorded sound effects ----------
   Short recordings for the moments that matter most (see sounds/manifest.json and CREDITS.md),
   with in-game volume trims. If a file did not load, the made-in-code sound
   below plays instead, so the game never goes quiet. "tuck2" is a warm kalimba note: it is
   pitched up one step for each cat tucked in a row, which stays sweet where the bright
   first pick would get shrill. */
const SFX_FILES = {
  pickup: ["sounds/sfx-pickup.wav", 0.16], drop: ["sounds/sfx-drop.wav", 0.16], bump: ["sounds/sfx-bump.wav", 0.18],   // sliding sounds kept soft: she asked for quieter
  crack: ["sounds/sfx-crack.wav", 0.32], tuck: ["sounds/sfx-tuck.wav", 0.7], tuck2: ["sounds/sfx-tuck-2.wav", 0.7],
  star: ["sounds/sfx-star.wav", 0.16], win: ["sounds/sfx-win.wav", 0.36], coin: ["sounds/sfx-coin.wav", 0.35],
  tap: ["sounds/sfx-tap.wav", 0.35], purr: ["sounds/sfx-purr.wav", 0.55],
};
const sfxBuffers = {};
// Fetch during the opening. No context or playback until a gesture.
const wavData = new Map();
function prefetchEffects() {
  if (typeof fetch !== "function") return;
  for (const url of [...MEOW_FILES, ...Object.values(SFX_FILES).map(f => f[0])]) {
    if (!wavData.has(url)) wavData.set(url, fetch(url).then(r => r.ok ? r.arrayBuffer() : null)
      .catch(() => null).then(data => { if (!data) wavData.delete(url); return data; }));
  }
}
function decodeEffects() {
  prefetchEffects();
  for (const [url, data] of wavData) {
    const i = MEOW_FILES.indexOf(url);
    const name = Object.keys(SFX_FILES).find(k => SFX_FILES[k][0] === url);
    data.then(bytes => {
      if (bytes) actx.decodeAudioData(bytes, buf => {
        if (i >= 0) meowBuffers[i] = buf;
        else sfxBuffers[name] = buf;
      }, () => {});
    }).catch(() => {}); // Synth fallback on a missing or unsupported recording.
  }
  wavData.clear();
}
// Play a recording. Returns false only when the recording is not there, so the caller can
// fall back to its made-in-code sound. With sound off nothing plays (and it returns true).
function playRec(name, o) {
  if (!S.sound) return true;
  const buf = sfxBuffers[name];
  if (!buf) return false;
  o = o || {};
  const a = audio(); if (!a || a.state !== "running") return true;
  const src = a.createBufferSource(), g = a.createGain();
  src.buffer = buf; src.playbackRate.value = o.rate || 1;
  g.gain.value = SFX_FILES[name][1] * (o.vol === undefined ? 1 : o.vol);
  src.connect(g); g.connect(sfxOut());
  src.start(a.currentTime + (o.delay || 0));
  return true;
}

// Major pentatonics, by save ID. Tiptoe uses E minor (= G major).
// 5–10 follow the recordings' pitch classes (A G F C B D). A failed
// download actually plays Lullaby. Keep the first strike near C5.
const BELL_ROOT = [72, 72, 67, 72, 72, 69, 67, 65, 72, 71, 74, 74, 65, 67, 69, 70, 75];
const BELL_STEPS = [0, 2, 4, 7, 9];
const BELL_GAP = .08;
const cascadeLength = count => Math.min(count, S.calm ? 4 : 8);
let bellBus = null;
function stopBells() {
  if (!bellBus) return;
  // Fade even already scheduled strikes without touching the tuck recordings.
  bellBus.gain.setTargetAtTime(0, actx.currentTime, .004);
  bellBus = null;
}
function comboBell(step, delay, run, last) {
  if (!S.sound) return;
  const a = audio();
  if (!a || a.state !== "running") return;
  if (!bellBus) { bellBus = a.createGain(); bellBus.connect(sfxOut()); }
  const id = S.music && !usingFallback(S.track) ? activeTrack() : 0;
  const root = BELL_ROOT[id] ?? 72;
  const pitch = root + BELL_STEPS[step % 5] + 12 * Math.floor(step / 5);
  // Roll the upper octave back into a softer lower one on long chains.
  const midi = pitch > 96 ? 85 + (pitch - 85) % 12 : pitch;
  const f = 440 * 2 ** ((midi - 69) / 12);
  const vol = (run ? .112 : .158) * (S.calm ? .38 : 1) * Math.min(1, (1100 / f) ** .52);
  const at = a.currentTime + delay;
  // Rounded bar resonance, octave shimmer and a short glassy mallet strike.
  const ring = (ratio, amp, dur, attack) => tone(f * ratio, dur, { at, vol: vol * amp, attack, bus: bellBus });
  ring(1, 1, last ? .79 : run ? .34 : .48, .006);
  ring(2.004, last ? .28 : .21, last ? .64 : .21, .004);
  if (!S.calm) {
    ring(4.14, .105, .085, .003);
    if (!run && midi > 87) ring(.5, (midi - 87) * .075, .37, .009);
  }
}

// Route exactly two bars outside the ducked background, with their own release.
let boxVoice = null, boxLevel = null, boxEnd = 0;
function playMusicBox() {
  if (!S.music || !S.sound || S.calm || boxLevel || actx?.state !== "running" || document.hidden) return;
  const song = SONGS[11], now = actx.currentTime;
  boxEnd = now + 5;
  duckMusic(.2512, 5);
  boxLevel = actx.createGain();
  boxLevel.gain.value = songGain(11) * musicLevel();
  boxLevel.connect(actx.destination);
  boxVoice = actx.createGain();
  boxVoice.connect(boxLevel);
  boxVoice.gain.setValueAtTime(1, boxEnd - .45);
  boxVoice.gain.linearRampToValueAtTime(0, boxEnd);
  try {
    for (let i = 0; i < 12; i++) song.play(Math.floor(i / 6), i % 6, song.lead[i], now + i * song.beat);
  } finally { boxVoice = null; }
}

// One small contact per visit, with a shared refractory period across rooms.
let roomSoundAt = -10, strokeAtTime = -10, strokeVoice = null;
function roomSound(kind) {
  if (!S.sound || S.calm || actx?.state !== "running" || document.hidden) return;
  const now = actx.currentTime;
  if (now - roomSoundAt < 4 || now < strokeVoice?.end) return;
  roomSoundAt = now;
  if (kind === "bite") sfx.slide();
  else if (kind === "scratch" || kind === "sigh") {
    const sigh = kind === "sigh", dur = sigh ? .42 : .17;
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = actx.createBuffer(1, Math.ceil(actx.sampleRate * dur), actx.sampleRate);
    const samples = src.buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < samples.length; i++) {
      low += (Math.random() * 2 - 1 - low) * (sigh ? .075 : .28);
      samples[i] = low * (sigh ? .024 : .018);
    }
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(1, now + (sigh ? .12 : .018));
    g.gain.linearRampToValueAtTime(0, now + dur);
    src.connect(g); g.connect(sfxOut()); src.start(now);
  } else if (kind === "toy") tone(310, .105, { to: 155, type: "triangle", vol: .021 });
  else if (kind === "pond") tone(375, .19, { to: 670, attack: .035, vol: .014 });
  else tone(540, .09, { to: 390, vol: .017 });
}

// Renew one envelope while the finger moves. A lift or pause needs no timer.
function strokePurr() {
  if (!S.sound || S.calm || !sfxBuffers.purr || actx?.state !== "running") return;
  const now = actx.currentTime;
  if (!strokeVoice || now >= strokeVoice.end) {
    if (now - strokeAtTime < 4) return;
    strokeAtTime = now;
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = sfxBuffers.purr; src.loop = true;
    g.gain.value = 0;
    src.connect(g); g.connect(sfxOut()); src.start(now);
    strokeVoice = { src, g };
  }
  const v = strokeVoice;
  fadeGain(v.g, .045, .055);
  v.g.gain.setTargetAtTime(0, now + .13, .08);
  v.src.stop(v.end = now + .6);
}

let lastBump = 0;
const bumpReady = () => time - lastBump > .45;
const sfx = {
  slide:  () => tone(320, 0.035, { type: "triangle", vol: 0.018 }),
  // a cat hops into bed. n = how many came right before it (1, 2, 3 ...): each one a step higher
  tuck:   (n, delay = 0) => {
    const rate = Math.pow(2, Math.min(n, 8) / 12);
    if (!playRec(n ? "tuck2" : "tuck", { rate, delay, vol: delay ? 0.75 : 1 })) sfx.tuckTone(delay);
    if (n) { sfx.combo(n, delay); duckMusic(.794, delay + .35); }
  },
  tuckTone: delay => { tone(520, 0.13, { to: 900, vol: 0.15, delay }); tone(780, 0.1, { to: 1350, vol: 0.05, delay: delay + 0.03 }); },
  // a bed is full: a soft chime, then that cat's own meow
  done:   pitch => { [659, 831, 988].forEach((f, i) => tone(f, 0.22, { vol: 0.05, delay: i * 0.05, type: "triangle" })); meow(0.1, pitch); },
  purr:   () => playRec("purr") || sfx.purrTone(),
  purrTone: () => { for (let i = 0; i < 12; i++) tone(52 + (i % 2) * 6, 0.05, { type: "sawtooth", vol: 0.045, delay: 0.15 + i * 0.045 }); },
  meow:   (d, pitch) => meow(d, pitch),
  win:    () => { duckMusic(0.35, 2.4); playRec("win") || sfx.winTone(); },
  // every win: four warm kalimba notes, in tune with the climbing tuck notes
  finish: (delay = 0) => { [0, 4, 7, 12].forEach((step, i) => playRec("tuck2", { rate: 2 ** (step / 12), delay: delay + i * 0.1, vol: 0.5 + i * 0.1 }) || tone(523 * 2 ** (step / 12), 0.24, { vol: 0.1, type: "triangle", delay: delay + i * 0.1 })); },
  winTone: () => { [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.26, { vol: 0.14, delay: 0.1 + i * 0.11, type: "triangle" }); tone(f * 1.5, 0.2, { vol: 0.04, delay: 0.1 + i * 0.11 }); }); },
  lose:   () => { duckMusic(0.5, 1); [523, 392].forEach((f, i) => tone(f, 0.42, { vol: 0.08, delay: i * 0.2, attack: 0.03 })); },
  bump:   () => { if (bumpReady()) { lastBump = time; playRec("bump") || tone(120, 0.07, { type: "square", vol: 0.04 }); } },
  tap:    () => playRec("tap") || tone(440, 0.05, { vol: 0.07, type: "triangle" }),
  undo:   () => tone(500, 0.12, { to: 300, vol: 0.17, type: "triangle" }),
  unlock: () => { tone(659, 0.16, { vol: 0.085, type: "triangle", delay: 0.2 }); tone(988, 0.26, { vol: 0.075, type: "triangle", delay: 0.28 }); },
  coin:   () => playRec("coin") || sfx.coinTone(),
  coinTone: () => { tone(1319, 0.07, { vol: 0.1 }); tone(1760, 0.16, { vol: 0.1, delay: 0.06 }); },
  peek:   () => tone(600, 0.12, { to: 1000, vol: 0.13, type: "triangle" }),
  magic:  () => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0.18, { vol: 0.08, delay: i * 0.05 })),
  no:     () => tone(200, 0.12, { to: 150, vol: 0.08, type: "triangle" }),
  // picking a bed up and putting it down
  pick:   () => playRec("pickup") || tone(560, 0.07, { to: 760, vol: 0.05, type: "triangle" }),
  drop:   () => playRec("drop") || sfx.dropTone(),
  dropTone: () => { tone(170, 0.09, { to: 110, vol: 0.04 }); tone(340, 0.04, { vol: 0.012, type: "triangle", delay: 0.01 }); },
  // Let the original pluck speak first. Calm accents every other tuck.
  combo: (n, delay = 0) => {
    if (!S.calm || n % 2 === 0) comboBell(n - 1, delay + .048, false, false);
  },
  cascade: (count, delay = 0) => {
    if (!S.sound) return;
    const notes = cascadeLength(count);
    for (let i = 0; i < notes; i++) comboBell(i, delay + i * BELL_GAP, true, i === notes - 1);
  },
  // a star lands on the win card (i = 0, 1, 2)
  star:   i => playRec("star", { rate: [1, 1.12, 1.26][i] || 1.26 }) || sfx.starTone(i),
  starTone: i => { tone([784, 988, 1175][i] || 1175, 0.14, { vol: 0.09, type: "triangle" }); tone(([784, 988, 1175][i] || 1175) * 1.5, 0.1, { vol: 0.03, delay: 0.02 }); },
  // a creaky board breaks
  crack:  () => playRec("crack") || sfx.crackTone(),
  crackTone: () => { tone(1500, 0.025, { type: "square", vol: 0.04 }); tone(420, 0.12, { to: 70, type: "sawtooth", vol: 0.08, delay: 0.015 }); tone(900, 0.03, { type: "square", vol: 0.03, delay: 0.07 }); tone(110, 0.16, { to: 60, vol: 0.08, delay: 0.05 }); },
  // a yarn ball pushed along: a soft, low thump
  yarn:   () => { tone(150, 0.09, { to: 95, vol: 0.05 }); tone(300, 0.05, { vol: 0.012, type: "triangle", delay: 0.01 }); },
  // six cats in a row: two soft meows together, in harmony (a major third apart), quieter than a normal meow
  chorus: pitch => { meow(0.05, pitch, { vol: 0.42 }); meow(0.09, pitch, { vol: 0.34, rate: 1.26 }); },
  // a full bed's cover is pulled over its cats: a quiet purr under the chime and meow
  tuckIn: () => playRec("purr", { vol: 0.32, delay: 0.12 }) || tone(90, 0.3, { vol: 0.03, delay: 0.12, attack: 0.08 }),
  // Paw Swipe: a whoosh, then a soft wooden bonk as the paw lands
  swipe:  (hit = 0) => { if (hit) tone(240, 0.16, { to: 720, vol: 0.09, type: "triangle", delay: hit - 0.15, attack: 0.05 }); tone(330, 0.17, { to: 130, vol: 0.34, type: "triangle", delay: hit }); tone(820, 0.07, { to: 430, vol: 0.16, type: "triangle", delay: hit }); },
  // Jingle Bell: two bright rings
  jingle: () => { for (const [d, k] of [[0, 1], [0.17, 1.26], [0.34, 1], [0.51, 1.5]]) { tone(1568 * k, 0.38, { vol: 0.085, delay: d }); tone(3136 * k, 0.16, { vol: 0.015, delay: d }); } },
  // beds finished one after another: a warm little chord that climbs
  nap:    n => { const k = 2 ** (Math.min(n, 5) * 2 / 12); [523, 659, 784].forEach((f, i) => tone(f * k / 1.12, 0.42, { vol: 0.09, delay: 0.16 + i * 0.07, type: "triangle" })); },
  place:  () => { tone(392, 0.08, { vol: 0.07, type: "triangle" }); tone(587, 0.12, { vol: 0.06, type: "triangle", delay: 0.07 }); },
};

// The five original chiptunes. Each step can carry a melody note;
// every fourth step adds a low note with a gentle fifth above it.
const SONGS = [
  { beat: 0.42, wave: "triangle",          // Lullaby: slow and sleepy
    lead: [659, 0, 587, 523, 440, 0, 392, 0, 440, 523, 587, 0, 523, 0, 0, 0, 587, 0, 523, 440, 392, 0, 330, 0, 392, 440, 523, 0, 440, 0, 0, 0],
    bass: [131, 110, 87.3, 98, 131, 110, 87.3, 98] },
  { beat: 0.3, wave: "triangle",           // Sunny Window: bright and happy
    lead: [523, 659, 784, 0, 659, 784, 1047, 0, 880, 784, 659, 0, 784, 0, 0, 0, 587, 698, 880, 0, 698, 880, 1175, 0, 988, 880, 784, 0, 659, 0, 0, 0],
    bass: [131, 131, 175, 196, 147, 147, 196, 131] },
  { beat: 0.34, wave: "triangle",            // Tiptoe: sneaky and playful
    lead: [330, 0, 0, 392, 0, 0, 440, 0, 392, 0, 330, 0, 294, 0, 0, 0, 330, 0, 0, 440, 0, 0, 494, 0, 440, 0, 392, 0, 330, 0, 0, 0],
    bass: [82.4, 82.4, 110, 98, 82.4, 82.4, 123.5, 98] },
  { beat: 0.5, mix: .891, wave: "sine",               // Dreamy: wide and floaty
    lead: [784, 0, 0, 0, 659, 0, 587, 0, 0, 0, 523, 0, 587, 0, 0, 0, 880, 0, 0, 0, 784, 0, 659, 0, 0, 0, 587, 0, 659, 0, 0, 0],
    bass: [87.3, 131, 110, 98, 87.3, 131, 147, 98] },
  { beat: 0.22, wave: "triangle",          // Zoomies: fast and bouncy
    lead: [392, 494, 587, 494, 392, 494, 587, 784, 440, 523, 659, 523, 440, 523, 659, 880, 349, 440, 523, 440, 349, 440, 523, 698, 392, 494, 587, 784, 587, 494, 392, 0],
    bass: [98, 98, 110, 110, 87.3, 87.3, 98, 98] },
];

// Eight bars apiece. Each line of the melody is four bars (A, then B).
// Mix trims target the chiptunes' ~-42 dBFS RMS over a full loop.
// MIDI pitches, 0 = rest. The step clock counts eighths, including in 3/4.
// IDs 5–10 belong to recordings, so index by save ID, never by menu position.
SONGS[11] = {
  name: "Music Box Nap", beat: 30 / 72, mix: .82,  // D major, 3/4
  lead: [
    78,0,81,76,74,0,  73,0,76,0,69,0,  71,74,78,0,76,74,  73,0,0,69,0,0,
    71,0,79,78,76,0,  74,0,81,0,78,74,  76,79,83,0,81,79,  76,0,73,0,74,0,
  ],
  bass: [50,49,47,45,43,42,40,45],
  chords: [[57,62,66],[57,61,64],[54,59,62],[55,61,64],[55,59,62],[57,62,66],[55,59,64],[55,61,64]],
  play(bar, step, n, at) {
    if (!step) musicNote(this.bass[bar], at, 2.1, .022, .055);
    // The left hand rocks up on two and answers more quietly on three.
    if (step === 2 || step === 4) musicChord(this.chords[bar], at, 1.18, step === 2 ? .008 : .005, .048);
    if (n) {
      musicNote(n, at, bar === 4 && step === 2 ? .65 : 1.6, .021, .012);
      musicNote(n, at, .38, .005, .009, 4.14); // short, inharmonic celesta strike
    }
  },
};
SONGS[12] = {
  name: "Rainy Window", beat: 30 / 68, swing: .19, mix: .87,  // F major
  lead: [
    0,0,0,69,72,0,67,0,  0,65,0,64,0,60,0,0,  0,0,65,69,0,72,0,69,  67,0,0,64,0,0,0,0,
    74,0,0,72,69,0,65,0,  0,0,67,69,0,65,0,0,  62,0,65,0,0,69,67,0,  0,64,0,62,60,0,0,0,
  ],
  bass: [41,45,46,48,38,41,43,48],
  chords: [[57,64,67],[55,60,64],[57,62,65],[58,62,64],[53,60,64],[57,60,64],[53,58,62],[52,58,62]],
  play(bar, step, n, at) {
    if (!step) {
      musicNoise(at, 8 * this.beat + .65, .003, .5, .85);
      musicNote(this.bass[bar], at, 3.6, .021, .08, 1, .1);
    }
    if (!step || step === (bar % 2 ? 5 : 3)) {
      const vol = step ? .005 : .009;
      musicChord(this.chords[bar], at, 2.4, vol, .035);
      musicChord(this.chords[bar], at, .48, vol * .23, .014, 2.01);
    }
    if (n) {
      musicNote(n, at + .025, 1.68, .017, .028);
      musicNote(n, at + .025, .32, .004, .012, 3);
    }
  },
};
SONGS[13] = {
  name: "Garden Morning", beat: 30 / 96, mix: 1.08,  // G major
  lead: [
    71,74,0,69,0,67,0,0,  64,0,67,71,74,0,0,0,  72,0,76,74,0,67,69,0,  66,0,0,69,62,0,0,0,
    76,74,0,79,0,76,72,0,  71,0,74,0,67,0,0,0,  69,72,0,76,74,0,66,0,  67,0,0,62,0,0,0,0,
  ],
  bass: [43,40,48,38,48,43,45,43],
  chords: [[55,59,62],[55,59,64],[55,60,64],[54,57,62],[55,60,64],[55,59,62],[57,60,64],[55,59,62]],
  play(bar, step, n, at, verse) {
    if (!step || step === 4) musicNote(this.bass[bar] + (step ? 7 : 0), at, 1.2, step ? .016 : .022, .032);
    if (!step || step === 3) musicChord(this.chords[bar], at, 1.25, step ? .005 : .008, .024);
    if (step % 2) musicNoise(at, .11, step === 3 ? .007 : .004, .014);
    if (n) musicNote(n, at, .79, .023, .01, 1, .015, "triangle");
    if (bar % 2 && step === 6) {
      const chirp = (bar === 1 ? 83 : bar === 3 ? 81 : 86) - (verse % 2 ? 12 : 0);
      musicNote(chirp, at, .23, .009, .018);
      musicNote(chirp + (bar === 1 ? 1 : 2), at + .1, .21, .008, .015);
      musicNote(chirp, at + .2, .35, .006, .02);
    }
  },
};
SONGS[14] = {
  name: "Starry Night", beat: 30 / 54, mix: .87,  // A major
  lead: [
    0,0,76,0,0,83,0,0,  85,0,0,0,0,0,0,0,  0,0,0,80,0,76,0,0,  0,78,0,0,0,0,0,0,
    0,81,0,0,88,0,85,0,  0,0,83,0,0,0,0,0,  0,0,0,78,0,81,0,0,  80,0,0,0,76,0,0,0,
  ],
  bass: [45,38,49,42,38,45,47,40],
  chords: [[57,61,64],[57,62,66],[56,59,64],[57,61,66],[57,61,66],[57,61,64],[57,62,66],[56,59,66]],
  play(bar, step, n, at) {
    if (!step) {
      musicNote(this.bass[bar], at, 5.1, .012, .76, 1, .6);
      musicChord(this.chords[bar], at, 5.45, .007, 1.12, 1, .62);
    }
    if (n) {
      musicNote(n, at, 2.65, .012, .085);
      musicNote(n + 12, at + .06, 1.24, .002, .06);
    }
  },
};
SONGS[15] = {
  name: "Cafe Paws", beat: 30 / 88, swing: .25, mix: 1,  // B flat major
  lead: [
    0,65,69,0,0,67,65,0,  62,0,0,58,0,62,0,0,  0,63,67,0,70,0,0,67,  65,0,0,60,63,0,0,0,
    74,0,0,72,69,0,65,0,  0,67,70,0,0,69,0,67,  63,0,0,62,60,0,0,57,  58,0,62,0,0,65,0,0,
  ],
  bass: [46,45,41,42, 43,46,50,49, 48,46,43,42, 41,45,48,49,
         50,48,45,44, 43,46,50,49, 48,43,41,45, 46,41,38,45],
  chords: [[57,62,65],[58,62,65],[58,63,67],[57,60,63],[60,65,69],[58,62,65],[58,63,67],[57,62,65]],
  play(bar, step, n, at) {
    if (!(step % 2)) musicNote(this.bass[bar * 4 + step / 2], at, .71, .019, .035, 1, .07, "triangle");
    if (step === 2 || step === 6) musicNoise(at, .36, .009, .046);
    if (step === (bar % 2 ? 1 : 0) || step === 5)
      musicChord(bar === 6 && step === 5 ? this.chords[3] : this.chords[bar], at, 1.24, .008, .027);
    if (n) musicNote(n, at, bar === 6 && step === 7 ? .3 : 1, .019, .035);
  },
};
SONGS[16] = {
  name: "Snowy Window", beat: 30 / 78, mix: .81,  // E flat major
  lead: [
    75,0,0,70,79,0,77,75,  74,0,70,0,0,0,67,0,  68,0,0,72,75,0,79,0,  77,0,0,74,70,0,0,0,
    79,0,82,0,0,80,79,0,  75,0,0,72,68,0,0,0,  70,74,0,77,80,0,74,0,  75,0,0,67,70,0,0,0,
  ],
  bass: [51,50,44,46,48,44,46,39],
  chords: [[55,58,63],[55,58,62],[56,60,63],[53,58,62],[55,60,63],[56,60,63],[56,62,65],[55,58,63]],
  play(bar, step, n, at) {
    if (!step) {
      musicNote(this.bass[bar], at, 3.1, .019, .08, 1, .12);
      musicChord(this.chords[bar], at, 3.7, .006, .38, 1, .38);
    }
    // Lower chimes answer the high bells, in reverse order in B.
    if (step % 2) {
      const index = (step >> 1) % 3;
      musicNote(this.chords[bar][bar < 4 ? index : 2 - index], at, 1.35, .009, .022);
    }
    if (n) {
      musicNote(n, at, !bar && step === 7 ? .6 : 1.86, .016, .024);
      musicNote(n, at, .92, .004, .018, 2.005);
      musicNote(n, at, .54, .002, .016, 3.01);
    }
  },
};
// Eight-bar answers over the same accompaniment. MIDI, with 0 for a rest.
// Keep the original lead as the first verse (Retro originals use Hz).
SONGS[0].variations = [
  [72,0,69,67, 64,0,67,0, 65,69,72,0, 71,0,69,0, 67,0,64,62, 60,0,64,0, 65,0,69,67, 62,0,0,67],
  [64,67,0,72, 69,0,64,0, 60,0,65,69, 67,0,0,0, 72,0,76,74, 72,0,69,0, 67,65,0,60, 62,0,67,0],
  [76,0,74,72, 69,0,72,0, 77,0,76,72, 71,0,67,0, 64,0,67,0, 69,67,64,0, 65,0,60,0, 62,0,0,67],
];
SONGS[1].variations = [
  [76,0,79,84, 83,79,76,0, 77,81,0,77, 74,0,79,0, 77,0,81,86, 84,81,77,0, 79,74,71,0, 72,0,0,0],
  [67,72,76,0, 79,0,76,0, 81,77,72,0, 71,74,79,0, 81,0,77,74, 69,0,74,77, 76,74,71,0, 72,0,0,0],
  [84,79,0,76, 72,0,76,79, 77,0,72,69, 67,0,0,0, 74,77,0,81, 86,0,81,77, 74,0,79,83, 84,0,0,0],
  [72,0,67,0, 64,67,72,0, 69,0,72,77, 79,0,74,0, 77,0,74,0, 69,74,77,0, 71,0,74,79, 76,0,0,0],
  [79,76,72,0, 76,0,79,0, 81,84,81,0, 79,0,0,74, 77,81,86,0, 81,0,77,0, 79,0,74,71, 72,0,0,0],
];
SONGS[2].variations = [
  [59,0,64,0, 67,0,0,64, 69,0,72,0, 71,0,0,0, 67,0,0,64, 59,0,62,0, 66,0,0,69, 67,0,0,0],
  [0,64,0,67, 71,0,0,0, 72,0,69,0, 67,0,62,0, 0,64,0,71, 76,0,0,0, 74,0,71,0, 67,0,0,0],
  [67,0,0,71, 64,0,0,0, 60,0,0,64, 62,0,0,0, 59,0,64,67, 71,0,0,67, 66,0,62,0, 59,0,0,0],
  [64,0,0,67, 0,0,71,0, 72,0,0,69, 67,0,0,62, 64,0,0,59, 0,0,67,0, 66,0,59,0, 62,0,0,0],
];
SONGS[3].variations = [
  [77,0,0,0, 76,0,0,72, 0,0,69,0, 67,0,0,0, 72,0,0,0, 79,0,0,76, 0,0,77,0, 74,0,0,0],
  [0,0,81,0, 84,0,0,0, 81,0,76,0, 79,0,0,0, 0,0,77,0, 76,0,0,0, 74,0,69,0, 67,0,0,0],
  [72,0,0,69, 67,0,0,0, 64,0,69,0, 71,0,0,0, 72,0,0,77, 79,0,0,0, 81,0,77,0, 74,0,0,0],
];
SONGS[4].variations = [
  [79,74,71,0, 67,0,71,74, 81,76,72,0, 69,0,72,76, 77,72,69,0, 65,0,69,72, 71,74,79,0, 74,71,67,0],
  [67,0,74,71, 79,0,74,0, 69,0,76,72, 81,0,76,0, 65,0,72,69, 77,0,72,0, 67,71,74,79, 83,0,79,0],
  [71,74,0,79, 74,71,67,0, 72,76,0,81, 76,72,69,0, 69,72,0,77, 72,69,65,0, 67,0,74,0, 71,0,67,0],
  [62,67,71,0, 74,0,71,0, 64,69,72,0, 76,0,72,0, 60,65,69,0, 72,0,69,0, 62,67,71,0, 74,0,0,0],
  [79,0,79,74, 71,0,74,0, 76,0,81,76, 72,0,76,0, 77,0,77,72, 69,0,72,0, 74,71,67,0, 62,67,71,0],
  [67,71,0,74, 0,79,74,0, 69,72,0,76, 0,81,76,0, 65,69,0,72, 0,77,72,0, 71,0,74,0, 79,0,0,0],
  [83,79,74,71, 67,0,74,0, 84,81,76,72, 69,0,76,0, 81,77,72,69, 65,0,72,0, 67,71,74,0, 67,0,0,0],
];
SONGS[11].variations = [
  [74,0,78,0,81,0, 76,0,73,69,0,0, 71,0,74,0,78,74, 76,0,0,73,0,0,
   79,0,83,0,79,0, 81,0,78,74,0,0, 71,0,76,79,0,76, 73,0,69,0,0,0],
  [81,0,78,76,74,0, 69,0,73,0,76,0, 78,0,74,0,71,0, 73,76,0,81,0,0,
   83,0,79,0,74,0, 78,0,81,0,74,0, 79,0,76,0,71,0, 73,0,76,0,74,0],
];
SONGS[12].variations = [
  [0,0,72,0,69,0,67,0, 64,0,0,67,0,72,0,0, 0,0,74,0,72,0,69,0, 0,67,0,64,0,0,0,0,
   65,0,0,69,0,72,0,0, 0,69,0,65,64,0,60,0, 0,0,62,0,67,0,70,0, 0,67,0,62,64,0,0,0],
];
SONGS[13].variations = [
  [67,0,71,0,74,0,0,0, 76,74,0,71,0,67,0,0, 64,67,72,0,76,0,72,0, 69,0,0,66,0,62,0,0,
   67,0,72,76,0,79,0,0, 74,0,71,0,67,0,0,0, 72,69,0,64,0,66,0,0, 67,0,0,71,0,0,0,0],
  [74,0,79,0,76,74,0,0, 71,67,0,64,0,0,0,0, 67,0,72,0,76,74,72,0, 69,0,66,0,62,0,0,0,
   72,76,0,79,0,72,0,0, 74,0,0,71,67,0,0,0, 69,0,72,0,74,0,69,0, 71,0,0,67,0,0,0,0],
];
SONGS[14].variations = [
  [0,0,81,0,0,76,0,0, 78,0,0,0,0,0,0,0, 0,0,83,0,0,80,0,0, 81,0,0,0,0,0,0,0,
   0,0,78,0,0,85,0,0, 0,0,88,0,0,0,0,0, 0,86,0,0,0,81,0,0, 83,0,0,0,80,0,0,0],
];
SONGS[15].variations = [
  [62,0,0,65,0,69,0,0, 0,67,0,62,58,0,0,0, 60,0,63,0,0,67,70,0, 0,69,0,65,0,0,0,0,
   65,69,0,72,0,74,0,0, 70,0,67,0,62,0,0,0, 0,60,0,63,0,65,0,0, 62,0,0,58,0,0,0,0],
  [0,70,0,65,62,0,0,0, 0,58,62,0,0,67,0,0, 70,0,0,67,63,0,60,0, 0,63,0,60,0,0,0,0,
   0,65,69,0,72,0,69,0, 67,0,0,70,74,0,70,0, 67,0,63,0,0,60,0,0, 58,0,0,62,0,65,0,0],
];
SONGS[16].variations = [
  [70,0,75,0,79,0,82,0, 77,0,0,74,70,0,0,0, 72,0,68,0,0,75,0,0, 74,0,77,0,70,0,0,0,
   75,0,0,79,0,82,0,0, 80,0,75,0,72,0,0,0, 74,0,0,70,77,0,74,0, 75,0,0,70,67,0,0,0],
  [79,0,0,75,70,0,67,0, 70,0,74,0,0,77,0,0, 80,0,0,75,72,0,68,0, 70,0,0,74,0,0,0,0,
   72,0,75,0,79,0,75,0, 80,0,0,72,75,0,0,0, 77,0,80,0,0,82,0,0, 79,0,0,75,0,0,0,0],
];
SONGS.forEach((song, id) => { if (song.name) WORDS.en["m_" + id] = song.name; });

// A private gain for the current arrangement, upstream of the usual music
// ducking. Fade the entire batch (including queued starts) on a switch.
let songBus = null, songAt = 0, songStep = 0, songId = -1, lastStepAt = 0;
const musicSources = [];
function releaseMusicSource() {
  this.disconnect();
  this.envelope.disconnect();
  const i = musicSources.indexOf(this);
  if (i >= 0) {
    musicSources[i] = musicSources[musicSources.length - 1];
    musicSources.pop();
  }
}
function fadeGain(node, target, seconds = .15) {
  const g = node.gain;
  if (!actx || !g.cancelScheduledValues) { g.value = target; return; }
  const now = actx.currentTime, level = g.value;
  g.cancelScheduledValues(now);
  g.setValueAtTime(level, now);
  g.linearRampToValueAtTime(target, now + seconds);
}
function stopSong(pause, seconds = .15) {
  if (songBus) {
    const now = actx.currentTime, end = now + seconds;
    fadeGain(songBus, 0, seconds);
    for (let i = 0; i < musicSources.length; i++) musicSources[i].stop(end);
    musicSources.length = 0;
    songBus = null;
    // The lookahead can contain at most one future step. Replay it on wake.
    if (lastStepAt > now) songStep--;
  }
  if (!pause) { songId = -1; songStep = 0; }
}

// One mono source and one envelope per partial. Share the end callback,
// and never retain a voice for the length of the song.
function musicVoice(source, at, dur, vol, attack, tail, classic) {
  const env = actx.createGain(), gain = env.gain;
  source.envelope = env;
  source.onended = releaseMusicSource;
  if (!boxVoice) musicSources.push(source);
  if (classic) {
    gain.setValueAtTime(.0001, at);
    gain.exponentialRampToValueAtTime(vol, at + attack);
    gain.exponentialRampToValueAtTime(.0001, at + dur);
    gain.linearRampToValueAtTime(0, at + dur + .02);
  } else {
    at += Math.random() * .012;
    vol *= .93 + .14 * Math.random();
    gain.setValueAtTime(0, at);
    gain.linearRampToValueAtTime(vol, at + attack);
    gain.exponentialRampToValueAtTime(vol * tail, at + dur * (tail > .3 ? .79 : .92));
    gain.linearRampToValueAtTime(0, at + dur);
  }
  source.connect(env);
  env.connect(boxVoice || songBus);
  source.start(at);
  source.stop(at + dur + .025);
}
function musicNote(pitch, at, dur, vol, attack, ratio = 1, tail = .025, wave = "sine") {
  const osc = actx.createOscillator();
  osc.type = wave;
  osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12) * ratio;
  musicVoice(osc, at, dur, vol, attack, tail, false);
}
function musicChord(notes, at, dur, vol, attack, ratio = 1, tail = .035) {
  for (let i = 0; i < notes.length; i++) musicNote(notes[i], at + i * .013, dur, vol, attack, ratio, tail);
}

// Filter once into reusable mono noise. A short bright brush for the
// shaker, a darker wash for rain and snare. No per-hit filter or samples.
const noiseBuffers = [];
function musicNoise(at, dur, vol, attack, tail = .025) {
  const bright = dur < .2 ? 1 : 0;
  if (!noiseBuffers[bright]) {
    const buffer = actx.createBuffer(1, bright ? Math.ceil(actx.sampleRate / 8) : 8 * actx.sampleRate, actx.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0, high = 0;
    for (let i = 0; i < data.length; i++) {
      const x = Math.random() * 2 - 1;
      low += (x - low) * (bright ? .31 : .045);
      high += (x - high) * (bright ? .85 : .35);
      data[i] = (high - low) * Math.min(1, i / 64, (data.length - 1 - i) / 64);
    }
    noiseBuffers[bright] = buffer;
  }
  const src = actx.createBufferSource();
  src.buffer = noiseBuffers[bright]; src.loop = true;
  musicVoice(src, at, dur, vol, attack, tail, false);
}

function classicNote(freq, at, dur, vol, attack, wave = "sine") {
  const osc = actx.createOscillator();
  osc.type = wave; osc.frequency.value = freq;
  musicVoice(osc, at, dur, vol, attack, 0, true);
}
function classicStep(song, i, at, freq) {
  const vol = song === SONGS[1] ? .02224 : song === SONGS[2] ? .022 : .028;
  if (freq) classicNote(freq, at, song.beat * 1.3, vol, .012, song.wave);
  if (i % 4 === 0) {
    const b = song.bass[i / 4];
    classicNote(b, at, song.beat * 3.6, .034, .05);
    classicNote(b * 3, at, song.beat * 3.2, .012, .2);
  }
}

// Recording IDs are unchanged. TRACK_IDS is available even during boot.
const TRACK_FILES = [null, null, null, null, null,
  "sounds/music-hot-springs.m4a", "sounds/music-happy-adventure.m4a", "sounds/music-flowerbed-fields.m4a",
  "sounds/music-catmint.m4a", "sounds/music-cozy-puzzle.m4a", "sounds/music-hush-hamlet.m4a"];
while (TRACK_FILES.length < SONGS.length) TRACK_FILES.push(null);
// Match at -25 LUFS before the common trim. Track 6 measured after the 45 Hz cut.
const trackGain = lufs => 0.475 * 10 ** ((-25 - lufs) / 20);
const TRACK_VOL = {
  5: trackGain(-22.8), 6: trackGain(-26.5), 7: trackGain(-22.7),
  8: trackGain(-25.4), 9: trackGain(-19.2), 10: trackGain(-24.3),
};
const trackVol = id => TRACK_VOL[id] ?? 0.475;
const players = {}, recordingGains = {};
// The made-in-code songs measured about 10 dB under the recordings. This brings them up to
// just below, so changing songs no longer changes how loud the game is.
const SYNTH_GAIN = 2.4;
const songGain = id => SYNTH_GAIN * (SONGS[id].mix || (id === 2 ? 1.15 : 1));
const musicLevel = () => S.quietMusic ? 0.35 : 1;
let appliedLevel = 1;
function applyMusicLevel() {
  appliedLevel = musicLevel();
  if (songBus) fadeGain(songBus, songGain(songId) * appliedLevel, .05);
  if (loopPlayer) fadeGain(loopPlayer.bus, trackVol(loopPlayer.id) * appliedLevel, .05);
  if (boxLevel) fadeGain(boxLevel, songGain(11) * appliedLevel, .05);
  for (const id in players) {
    const volume = trackVol(id) * appliedLevel;
    if (recordingGains[id]) { if (+id === playingTrack) fadeGain(recordingGains[id], volume, .05); }
    else players[id].volume = volume;
  }
}
function toggleMusicLevel() {
  S.quietMusic = !S.quietMusic;
  applyMusicLevel();
  save();
}

// Match the worker's whole recording, not a partial media response or a
// previous play. Never fetch a song just to populate the picker.
const downloadedMusic = new Set();
async function checkDownload(id) {
  try {
    const response = await window.caches.match(TRACK_FILES[id], { cacheName: "drop-the-bean-music" });
    if (response?.status === 200) downloadedMusic.add(id);
    else downloadedMusic.delete(id);
  } catch { downloadedMusic.delete(id); }
}
const brokenAt = {};                // recorded tracks that would not load (no internet yet), and when that happened
let playingTrack = -1, resumeTrack = -1, playAttempt = 0;
const retryOnTouch = new Set();
const trackBroken = id => brokenAt[id] !== undefined;
const usingFallback = id => trackBroken(id) || retryOnTouch.has(id);
// Shuffle the gentle built-in scores without requiring a download or another gesture.
const calmSongs = [14, 12, 16, 0, 3];
let mixSong = 14, mixLeft = 0, mixClock = null, mixBag = [];
const activeTrack = () => S.track === CALM_MIX ? mixSong : S.track;
function tickMix() {
  if (S.track !== CALM_MIX || !S.music || document.hidden || actx?.state !== "running") {
    mixClock = null;
    return;
  }
  const now = actx.currentTime;
  if (mixClock !== null) mixLeft -= now - mixClock;
  mixClock = now;
  if (mixLeft > 0) return;
  if (!mixBag.length) mixBag = calmSongs.slice();
  let i = Math.floor(Math.random() * mixBag.length);
  if (mixBag[i] === mixSong) i = (i + 1) % mixBag.length;
  mixSong = mixBag.splice(i, 1)[0];
  mixLeft = 180 + Math.random() * 120;
  if (songBus && songId !== mixSong) stopSong(false, 2);
}

// For the three audible joins, fold the opening into the tail just once.
// Start at zero, then loop back to the first sample beyond the overlap.
const seamSeconds = { 5: .03, 8: .06, 9: .04 };
function blendSeam(buffer, seconds) {
  const n = Math.round(seconds * buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c), end = data.length - n;
    for (let i = 0; i < n; i++) data[end + i] += (data[i] - data[end + i]) * i / n;
  }
  return n / buffer.sampleRate;
}
let loopPlayer = null, loadingLoop = null, pausedLoop = null;
function playLoop(id, buffer, start, offset = 0) {
  const source = actx.createBufferSource(), bus = actx.createGain();
  source.buffer = buffer;
  source.loopStart = start;
  source.loop = true;
  source.connect(bus); bus.connect(musicOut());
  bus.gain.value = 0;
  fadeGain(bus, trackVol(id) * musicLevel());
  source.start(0, offset);
  loopPlayer = { id, source, bus, origin: actx.currentTime - offset };
}
async function startLoop(id) {
  const request = loadingLoop = { id };
  try {
    const r = await fetch(TRACK_FILES[id]);
    if (!r.ok) throw new Error("missing");
    const bytes = await r.arrayBuffer();
    if (loadingLoop !== request) return;
    const buffer = await actx.decodeAudioData(bytes);
    if (loadingLoop !== request) return;
    playLoop(id, buffer, blendSeam(buffer, seamSeconds[id]));
    delete brokenAt[id];
    if (songBus) stopSong(false);
    checkDownload(id);
  } catch {
    if (loadingLoop === request) brokenAt[id] = Date.now();
  } finally {
    if (loadingLoop === request) loadingLoop = null;
  }
}

// A failed recording falls back to Lullaby until the player recovers.
function synthTrack() {
  const id = activeTrack();
  if (!S.music || document.hidden || (TRACK_FILES[id] && !usingFallback(id))) return -1;
  return SONGS[id] ? id : 0;
}
// Start, switch or stop the recorded track so it matches the setting.
// A phone only lets sound start from a touch, so starting waits for one.
function recordedMusic(fromTouch) {
  tickMix();
  if (boxLevel && (!S.music || !S.sound || document.hidden || actx.currentTime >= boxEnd)) {
    fadeGain(boxLevel, 0);
    boxLevel = null;
  }
  if (ducks.length && (!S.sound || !S.music || document.hidden)) {
    ducks.length = 0;
    fadeGain(musicBus, 1, .3);
  }
  if (appliedLevel !== musicLevel()) applyMusicLevel();
  const want = S.music && TRACK_FILES[S.track] && !document.hidden ? S.track : -1;
  if (songBus && songId !== synthTrack()) stopSong(document.hidden && S.music);
  if (document.hidden && playingTrack !== -1) resumeTrack = playingTrack;
  if (playingTrack !== -1 && playingTrack !== want) {
    playAttempt++;
    const old = playingTrack, el = players[old];
    if (recordingGains[old] && !document.hidden) {
      fadeGain(recordingGains[old], 0);
      setTimeout(() => { if (playingTrack !== old) el.pause(); }, 155);
    } else el.pause();
    playingTrack = -1;
  }
  if (pausedLoop && pausedLoop.id !== S.track) pausedLoop = null;
  if (loadingLoop && loadingLoop.id !== want) {
    if (document.hidden && S.music) resumeTrack = loadingLoop.id;
    loadingLoop = null;
  }
  if (loopPlayer && loopPlayer.id !== want) {
    if (document.hidden && S.music) {
      const { buffer, loopStart } = loopPlayer.source;
      const elapsed = actx.currentTime - loopPlayer.origin;
      const offset = elapsed < buffer.duration ? elapsed : loopStart + (elapsed - buffer.duration) % (buffer.duration - loopStart);
      resumeTrack = loopPlayer.id;
      pausedLoop = { id: resumeTrack, buffer, loopStart, offset };
    }
    fadeGain(loopPlayer.bus, 0);
    loopPlayer.source.stop(actx.currentTime + .15);
    loopPlayer = null;
  }
  if (want === -1 || (!fromTouch && resumeTrack !== want)) return;
  if (seamSeconds[want] && actx?.decodeAudioData && !players[want]) {
    resumeTrack = -1;
    if (pausedLoop?.id === want) {
      playLoop(want, pausedLoop.buffer, pausedLoop.loopStart, pausedLoop.offset);
      pausedLoop = null;
    }
    if (!loopPlayer && !loadingLoop && (!trackBroken(want) || Date.now() - brokenAt[want] >= 20000)) startLoop(want);
    return;
  }
  let el = players[want];
  const current = () => players[want] === el && playingTrack === want && S.music && S.track === want && !document.hidden;
  const failedFile = () => {
    if (players[want] !== el) return;
    if (current()) brokenAt[want] = Date.now();
    if (playingTrack === want) playingTrack = -1;
    delete players[want];
    delete recordingGains[want];
  };
  if (!el) {
    if (trackBroken(want) && Date.now() - brokenAt[want] < 20000) return;     // it just failed: wait a little before trying again
    el = players[want] = new Audio(TRACK_FILES[want]);
    el.loop = true; el.preload = "auto";
    // iPhones can ignore media element volume. Route each player through one gain node.
    try {
      const gain = actx.createGain();
      gain.gain.value = 0;
      gain.connect(musicOut());
      let input = actx.createMediaElementSource(el);
      if (want === 6 || want === 7) {
        const eq = actx.createBiquadFilter();
        eq.type = want === 6 ? "highpass" : "peaking";
        eq.frequency.value = want === 6 ? 45 : 3500;
        eq.Q.value = want === 6 ? -3.01 : .8; // Web Audio high-pass Q is in dB.
        eq.gain.value = -3;
        input.connect(eq); input = eq;
      }
      input.connect(gain);
      recordingGains[want] = gain;
    } catch (e) { el.volume = trackVol(want) * musicLevel(); }
    el.addEventListener("error", failedFile);
    el.addEventListener("playing", () => {
      if (!current()) return;
      delete brokenAt[want];
      retryOnTouch.delete(want);
      if (songBus) stopSong(false);
      checkDownload(want);
    });
  }
  if (playingTrack !== want && recordingGains[want]) fadeGain(recordingGains[want], trackVol(want) * musicLevel());
  playingTrack = want;
  if (el.paused) {
    const attempt = ++playAttempt;
    const rejected = () => {
      if (attempt !== playAttempt || !current()) return;
      if (el.error) return failedFile();
      if (!el.paused) return;
      // A gesture restriction is not a missing file. Keep the player
      // and let the very next touch retry, with Lullaby in the meantime.
      retryOnTouch.add(want);
      playingTrack = -1;
    };
    try { el.play()?.catch(rejected); } catch { rejected(); }
  }
  resumeTrack = -1;
}

function musicTick() {
  recordedMusic(false);
  const id = synthTrack();
  if (id < 0 || !actx || actx.state !== "running") return;
  const song = SONGS[id], now = actx.currentTime;
  if (!songBus) {
    if (songId !== id) songStep = 0;
    songId = id;
    songBus = actx.createGain();
    songBus.gain.value = 0;
    fadeGain(songBus, songGain(id) * musicLevel(), S.track === CALM_MIX ? 2 : .15);
    songBus.connect(musicOut());
    songAt = now + .04;
  }
  if (songAt < now) songAt = now + .025; // never burst through missed notes after a stall
  while (songAt < now + .18) {
    const i = songStep % song.lead.length;
    const verse = Math.floor(songStep / song.lead.length) % (song.variations.length + 1);
    const note = (verse ? song.variations[verse - 1] : song.lead)[i];
    if (song.play) {
      const steps = song.lead.length / 8;
      song.play(Math.floor(i / steps), i % steps, note, songAt, verse);
    } else classicStep(song, i, songAt, verse && note ? 440 * 2 ** ((note - 69) / 12) : note);
    lastStepAt = songAt;
    songAt += song.beat * (1 + (i % 2 ? -1 : 1) * (song.swing || 0));
    songStep++;
  }
}
// Music on or off (the pause menu), or one track chosen from the list in Settings (-1: off).
function toggleMusic() { S.music = !S.music; save(); if (S.music) audio(); recordedMusic(true); }
function chooseTrack(id) {
  if (id === -1) S.music = false; else { S.music = true; S.track = fixTrack(id); }
  save(); if (S.music) audio();
  recordedMusic(true);
}
function musicLabel() {
  if (!S.music) return t("s_music", t("off"));
  if (usingFallback(S.track)) return t("s_music", t("m_0")) + " (fallback)";
  return t("s_music", t("m_" + S.track));
}
