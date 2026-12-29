"use strict";
if (window.beanStartup) {
  if (window.beanStartup.parts) window.beanStartup.parts.add("room");
  else window.beanStartup.failed = true; // a v47 core cannot use this script
}
/* ==================================================================
   DROP THE BEAN - room: her cats' own room, decorated with coins.
   One cozy room with 16 spots (the list is ROOM_SPOTS in core.js).
   The room opens clean. The Decorate button turns on decorate mode: her
   cat steps aside to a free corner and sits small, each empty spot shows
   a faint dashed shape of what goes there (with its name), and each
   filled spot gets a soft outline. A row of names at the bottom opens
   each spot's picker, and so does tapping a spot. The picker is a small
   sheet at the bottom, so the room stays in view: tapping something new
   shows it in the room first, a second tap asks "Buy?". Things she owns
   go in at once. The wallpaper, floor and window view are chosen together
   as one Style (each room's "styles" list).
   Her own cat lives here, big, in front: she sits, naps, blinks and purrs.
   Everything is drawn in "room units": the room is 360 wide and 440
   tall, and the whole picture is scaled to fit the screen.
=================================================================== */

Object.assign(WORDS.en, {
  ri_y_plume: "Tickler", ri_c_sun: "Sun puff", ri_m_moon: "Moon lamp",
  xmas_title: "A Christmas gift!", xmas_set: "A Santa hat and a cozy sweater",
  xmas_saved: "Yours to keep in My cat", xmas_wear: "Wear it",
  ri_p_photo: "My photo", ri_p_bean: "The real Bean", found_bean: "You found the real Bean! She is on your wall now.",
  found_bean_away: "You found the real Bean! Hang her up in your Bedroom.", photo_add: "Tap to add a photo", photo_local: "Saved on this phone",
  photo_error: "Could not open this photo. Try another.",
  photo_full: "No space to save this photo.",
  rs_wall: "Wallpaper", rs_floor: "Floor", rs_view: "Window view", rs_pic: "Picture", rs_shelf: "Shelf",
  rs_hang: "Hanging", rs_sill: "Window sill", rs_lamp: "Lamp", rs_plant: "Plant", rs_tree: "Cat tree",
  rs_rug: "Rug", rs_post: "Scratch post", rs_bed: "Cat bed", rs_cush: "Cushion", rs_toy: "Toy", rs_bowl: "Food bowl",
  ri_w_plain: "Cream", ri_w_stripe: "Stripes", ri_w_dots: "Polka dots", ri_w_flower: "Flowers", ri_w_fish: "Little fish",
  ri_f_wood: "Wood", ri_f_tile: "Tiles", ri_f_check: "Checkers", ri_f_carpet: "Soft carpet", ri_f_bamboo: "Bamboo",
  ri_v_day: "Sunny day", ri_v_rain: "Rainy day", ri_v_sunset: "Sunset", ri_v_stars: "Starry night", ri_v_rainbow: "Rainbow",
  ri_p_fish: "Fish picture", ri_p_heart: "Heart picture", ri_p_hills: "Green hills", ri_p_cat: "Cat portrait",
  ri_s_books: "Books", ri_s_jar: "Treat jar", ri_s_vine: "Trailing plant", ri_s_trophy: "Gold trophy",
  ri_h_lantern: "Paper lantern", ri_h_plant: "Hanging plant", ri_h_mobile: "Star mobile",
  ri_l_cactus: "Little cactus", ri_l_flower: "Sunflower", ri_l_fishbowl: "Fish bowl",
  ri_p_lake: "Moon lake", ri_h_moons: "Moon chimes", ri_s_sky: "Star jars",
  ri_m_star: "Star lamp", ri_u_dusk: "Twilight rug", ri_d_night: "Night bowl",
  ri_p_berry: "Berry patch", ri_h_berries: "Berry chimes", ri_s_jam: "Jam jars",
  ri_m_berry: "Berry lamp", ri_u_berry: "Berry rug", ri_d_berry: "Berry bowl",
  ri_m_round: "Round lamp", ri_m_tall: "Tall lamp", ri_m_mush: "Mushroom lamp",
  ri_t_fern: "Fern", ri_t_snake: "Snake plant", ri_t_leaf: "Big leaf plant", ri_t_banana: "Banana plant",
  ri_r_small: "Small cat tree", ri_r_tall: "Tall cat tree", ri_r_castle: "Cat castle",
  ri_u_round: "Round rug", ri_u_stripe: "Striped rug", ri_u_paw: "Paw rug", ri_u_rainbow: "Rainbow rug",
  ri_o_rope: "Rope post", ri_o_fish: "Fish post", ri_o_cactus: "Cactus post",
  ri_b_box: "Cardboard box", ri_b_basket: "Basket", ri_b_round: "Round bed", ri_b_cave: "Cozy cave", ri_b_cloud: "Cloud bed",
  ri_c_round: "Round cushion", ri_c_heart: "Heart cushion", ri_c_star: "Star cushion", ri_c_bean: "Bean bag",
  ri_y_yarn: "Yarn ball", ri_y_mouse: "Toy mouse", ri_y_track: "Ball track",
  ri_d_basic: "Blue bowl", ri_d_double: "Two bowls", ri_d_gold: "Golden bowl",
  room_0: "Bedroom", room_1: "Kitchen", room_2: "Garden", room_locked: "The {0} opens after level {1}",
  gift_week: "Gift week", gift_from: "A gift from {0}!", gift_day: "Day {0} of 7", gift_big: "Day 7: a big gift!",
  gift_coins: "+{0} coins", gift_pu: "1 {0}", gift_item: "For your room: {0}", gift_item_tip: "Tap Decorate in the {0} to put it out.",
  cal_title: "Gift week", cal_day: "Day {0}", cal_today: "Today", cal_next: "Next",
  cal_tip: "Win a Daily nap for a gift. Miss a day and your gifts will wait.",
  open_gift: "Tap the gift",
  decorate: "Decorate", style: "Style", style_of: "{0} style", style_mix: "Now: your own mix",
  try_tip: "Try or place a piece.", try_buy: "Tap to buy and place.",
  st_b_cozy: "Cozy", st_b_rain: "Rainy day", st_b_sunset: "Pink sunset", st_b_night: "Starry night", st_b_spring: "Spring",
  st_k_sunny: "Sunny", st_k_mint: "Mint", st_k_picnic: "Picnic", st_k_lemon: "Lemon", st_k_brick: "Warm brick",
  st_g_sunny: "Sunny", st_g_clover: "Clover", st_g_sunset: "Sunset", st_g_night: "Starry night", st_g_rainbow: "Rainbow",
});

const RW = 360, RH = 440, WALL_Y = 290;
/* Where each spot is. (x, y) is the spot's anchor: the top-left of the wall and floor, the
   middle of the window glass and picture, the ceiling point a hanger hangs from, the board a
   shelf or sill thing stands on, and the floor point a standing thing stands on. box = [dx, dy,
   w, h] from the anchor: the part a finger can tap, also used to fit the thing into a picker
   tile. "depth" sorts floor things and cats so the nearer ones are drawn on top. "lab": where
   the spot's name sits in decorate mode (from the anchor), when not just under the box.
   The floor has three rows: tall things along the wall, the rug in the middle, small things
   at the front. One front corner stays free for her cat while she decorates. */
const SPOT_AT = {
  wall:  { x: 0, y: 0, box: [0, 0, RW, WALL_Y], layer: 0 },
  floor: { x: 0, y: WALL_Y, box: [0, 0, RW, RH - WALL_Y], layer: 0 },
  view:  { x: 262, y: 107, box: [-58, -62, 116, 124], layer: 0 },
  pic:   { x: 84, y: 64, box: [-42, -34, 84, 68], layer: 1 },
  shelf: { x: 90, y: 160, box: [-56, -48, 112, 60], layer: 1 },
  hang:  { x: 156, y: 0, box: [-30, 0, 60, 92], layer: 1 },
  sill:  { x: 262, y: 170, box: [-30, -46, 60, 48], layer: 1 },
  plant: { x: 34, y: 324, box: [-32, -116, 64, 120], layer: 2, depth: 324 },
  post:  { x: 100, y: 326, box: [-30, -136, 60, 140], layer: 2, depth: 326, lab: [0, -65] },
  lamp:  { x: 166, y: 322, box: [-30, -128, 60, 132], layer: 2, depth: 322 },
  bed:   { x: 234, y: 330, box: [-48, -68, 96, 72], layer: 2, depth: 330 },
  tree:  { x: 318, y: 320, box: [-42, -234, 84, 238], layer: 2, depth: 320, gbox: [-38, -140, 76, 144], lab: [0, -48] },
  rug:   { x: 166, y: 384, box: [-108, -28, 216, 56], layer: 2, depth: 0, lab: [0, 0] },
  cush:  { x: 52, y: 430, box: [-38, -28, 76, 32], layer: 2, depth: 430, lab: [0, -40] },
  toy:   { x: 136, y: 434, box: [-26, -28, 52, 32], layer: 2, depth: 434, lab: [0, -40] },
  bowl:  { x: 216, y: 434, box: [-30, -28, 60, 32], layer: 2, depth: 434, lab: [0, -40] },
};
// The spots that fill the whole wall, floor, sky and window get a square swatch in the picker.
const SWATCH = { wall: 1, floor: 1, view: 1 };
const WINDOW_SPOTS = { view: 1 };                    // swatches drawn as a little window
/* ---------- the rooms ----------
   Each room: its spots, where its wall meets its floor (cats above it are "up high"), how to
   draw its fixed parts, and where cats can be. The Kitchen and the Garden add themselves in
   js/kitchen.js and js/garden.js. */
const ROOMS = [];
const curRoom = () => ROOMS[roomOpen(S.roomView) && ROOMS[S.roomView] ? S.roomView : 0];
const roomOfSpot = spot => Math.max(0, ROOMS.findIndex(R => R.spots.includes(spot)));
const roomPut = spot => S.room.put[spot] || ROOM_FREE[spot] || "";
const roomOwns = id => ownsThing(roomItem(id), S.room, S.stars);
// Trying something before buying it: { spot, id } for one thing, or { style } for a Style. It shows in
// the room while the picker (or its "Buy?" card) is open, and is never saved.
let roomTry = null;
let roomFocus = null;                            // the picker group whose spot glows ("style" or a spot id)
function roomShow(spot) {
  const tr = roomTry;
  if (tr && (screen === "shop" || overlay?.kind === "roompick" || overlay?.kind === "buy")) {
    if (tr.spot === spot) return tr.id;
    if (tr.style) { const st = styleById(tr.style), i = st ? styleRoom(st).pieces.indexOf(spot) : -1; if (i >= 0) return st.put[i]; }
  }
  return roomPut(spot);
}

/* ---------- drawing helpers, in room units ---------- */
function fs(fill, stroke, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke(); }
}
function poly(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
function line(pts, stroke, lw) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); fs(null, stroke, lw); }
function heartPath(x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.6, y - s * 0.2, x - s * 0.25, y - s * 0.65, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.25, y - s * 0.65, x + s * 0.6, y - s * 0.2, x, y + s * 0.3);
  ctx.closePath();
}
function starPath(x, y, r, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * (inner || 0.48) : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
}
// Fixed palettes, in local coordinates. Even the garden string lights
// can share one gradient as their centres move.
const roomPaint = new Map();
function roomShade(y, h, top, bottom) {
  const key = top + "/" + bottom + "/" + y + "/" + h;
  let g = roomPaint.get(key);
  if (!g) {
    g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    roomPaint.set(key, g);
  }
  return g;
}
function glow(x, y, r, color) {
  let g = roomPaint.get(color);
  if (!g) {
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, "rgba(255, 230, 150, 0)");
    roomPaint.set(color, g);
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r);
  ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
}
const wob = (speed, seed) => (S.calm ? 0 : Math.sin(time * speed + (seed || 0)));
function fishShape(x, y, s, dir) {           // a little fish, facing left (dir 1) or right (dir -1)
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.58, 0, 0, Math.PI * 2);
  ctx.moveTo(x + dir * s * 0.8, y); ctx.lineTo(x + dir * s * 1.5, y - s * 0.6); ctx.lineTo(x + dir * s * 1.5, y + s * 0.6); ctx.closePath();
}
function pot(w, h, fill, dark) {             // a flower pot standing on 0,0
  poly([[-w / 2, -h], [w / 2, -h], [w * 0.38, 0], [-w * 0.38, 0]]); fs(fill, dark);
  rr(-w / 2 - 3, -h - 2, w + 6, 9, 4); fs(fill, dark);
}
function leaf(x, y, len, wid, ang, fill, dark) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -wid, len, 0); ctx.quadraticCurveTo(len * 0.5, wid, 0, 0); ctx.closePath();
  fs(fill, dark, 2.2);
  line([[2, 0], [len * 0.85, 0]], dark, 1.4);
  ctx.restore();
}

/* ---------- wall, floor and window patterns: drawn into a rectangle ---------- */
const PATTERNS = {
  w_plain: (x, y, w, h) => {
    ctx.fillStyle = "#FFF1DE"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#FBE4C8"; for (let i = 0; i < w; i += 45) ctx.fillRect(x + i, y, 2, h);
  },
  w_stripe: (x, y, w, h) => {
    ctx.fillStyle = "#E6F0FF"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#CFE0FA"; for (let i = 0; i < w; i += 34) ctx.fillRect(x + i, y, 15, h);
  },
  w_dots: (x, y, w, h) => {
    ctx.fillStyle = "#FFE8EE"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#FFC4D3";
    for (let r = 0, j = 0; r < h + 30; r += 30, j++) for (let c = (j % 2) * 15; c < w + 30; c += 30) { oval(x + c, y + r, 5, 5); ctx.fill(); }
  },
  w_flower: (x, y, w, h) => {
    ctx.fillStyle = "#E9F6E3"; ctx.fillRect(x, y, w, h);
    for (let r = 12, j = 0; r < h + 46; r += 46, j++) for (let c = 12 + (j % 2) * 23; c < w + 46; c += 46) {
      ctx.fillStyle = "#FFFFFF";
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; oval(x + c + Math.cos(a) * 5, y + r + Math.sin(a) * 5, 4, 4); ctx.fill(); }
      ctx.fillStyle = "#FFD23F"; oval(x + c, y + r, 3, 3); ctx.fill();
    }
  },
  w_fish: (x, y, w, h) => {
    ctx.fillStyle = "#E2F2FA"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#BCDDEE";
    for (let r = 16, j = 0; r < h + 48; r += 48, j++) for (let c = 16 + (j % 2) * 24; c < w + 48; c += 48) { fishShape(x + c, y + r, 7, j % 2 ? -1 : 1); ctx.fill(); }
  },
  f_wood: (x, y, w, h) => {
    ctx.fillStyle = "#DDA66A"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#C08A50"; ctx.lineWidth = 2;
    for (let r = 0, j = 0; r < h; r += 25, j++) {
      ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + w, y + r); ctx.stroke();
      for (let c = (j * 67) % 120; c < w; c += 120) { ctx.beginPath(); ctx.moveTo(x + c, y + r); ctx.lineTo(x + c, y + r + 25); ctx.stroke(); }
    }
  },
  f_tile: (x, y, w, h) => {
    ctx.fillStyle = "#F4EFE8"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#DCD2C4"; ctx.lineWidth = 2;
    for (let r = 0; r <= h; r += 36) { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + w, y + r); ctx.stroke(); }
    for (let c = 0; c <= w; c += 36) { ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + c, y + h); ctx.stroke(); }
  },
  f_check: (x, y, w, h) => {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#F9CFD9";
    for (let r = 0, j = 0; r < h; r += 30, j++) for (let c = (j % 2) * 30; c < w; c += 60) ctx.fillRect(x + c, y + r, 30, 30);
  },
  f_carpet: (x, y, w, h) => {
    ctx.fillStyle = "#BFCDF2"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#AABBE8";
    for (let i = 0; i < w * h / 160; i++) { oval(x + (i * 37.3) % w, y + (i * 61.7 + (i % 7) * 3) % h, 1.6, 1.6); ctx.fill(); }
  },
  f_bamboo: (x, y, w, h) => {
    ctx.fillStyle = "#EAD69C"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#CDB574"; ctx.lineWidth = 2;
    for (let c = 0, j = 0; c < w; c += 14, j++) {
      ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + c, y + h); ctx.stroke();
      for (let r = (j * 23) % 40; r < h; r += 40) { ctx.beginPath(); ctx.moveTo(x + c + 3, y + r); ctx.lineTo(x + c + 11, y + r); ctx.stroke(); }
    }
  },
  // window views: x, y, w, h is the glass
  v_day: (x, y, w, h) => {
    ctx.fillStyle = roomShade(y, h, "#8FD3FF", "#DDF3FF"); ctx.fillRect(x, y, w, h);
    oval(x + w * 0.74, y + h * 0.24, 11, 11); fs("#FFD84D", "#F2A900", 2.5);
    const cx = x + w * 0.32 + wob(0.22) * 16;
    ctx.fillStyle = "#FFFFFF"; for (const [dx, dy, r] of [[-10, 2, 8], [0, -3, 10], [11, 2, 8]]) { oval(cx + dx, y + h * 0.34 + dy, r, r * 0.8); ctx.fill(); }
    oval(x + w * 0.3, y + h * 1.02, w * 0.6, h * 0.3); fs("#8FD67A");
    oval(x + w * 0.85, y + h * 1.06, w * 0.45, h * 0.28); fs("#7CC86A");
  },
  v_rain: (x, y, w, h) => {
    ctx.fillStyle = roomShade(y, h, "#8FA3BF", "#C3CFDF"); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#E3E8F0"; for (const [dx, dy, r] of [[-14, 2, 10], [0, -4, 13], [15, 2, 10]]) { oval(x + w * 0.5 + dx + wob(0.24) * 18, y + h * 0.2 + dy, r, r * 0.8); ctx.fill(); }
    oval(x + w * 0.5, y + h * 1.05, w * 0.7, h * 0.24); fs("#7FAF7A");
    if (S.calm || xmasYear) return; // the snowy window supplies flakes instead
    for (let i = 0; i < 10; i++) {
      const u = (time / 0.9 + i * 0.37) % 1;
      particle("paper", x + (i * 23.7) % w, y + h * (0.3 + u * 0.7), 9, u, 1, 0.35, true);
    }
  },
  v_sunset: (x, y, w, h) => {
    ctx.fillStyle = roomShade(y, h, "#FF8F70", "#FFD49A"); ctx.fillRect(x, y, w, h);
    oval(x + w * 0.5, y + h * 0.82, 20, 20); fs("#FF6F59");
    ctx.save(); ctx.translate(wob(0.32) * 15, wob(0.67) * 3);
    line([[x + w * 0.22, y + h * 0.28], [x + w * 0.26, y + h * 0.33], [x + w * 0.3, y + h * 0.28]], "#8A3A3A", 2);
    line([[x + w * 0.36, y + h * 0.2], [x + w * 0.39, y + h * 0.24], [x + w * 0.42, y + h * 0.2]], "#8A3A3A", 2);
    ctx.restore();
    oval(x + w * 0.2, y + h * 1.05, w * 0.5, h * 0.25); fs("#9A7BC0");
    oval(x + w * 0.85, y + h * 1.08, w * 0.5, h * 0.26); fs("#86669F");
  },
  v_stars: (x, y, w, h) => {
    ctx.fillStyle = roomShade(y, h, "#1F2560", "#3D4B92"); ctx.fillRect(x, y, w, h);
    ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.28, 13, 0.6, Math.PI * 2 - 0.6); ctx.arc(x + w * 0.7 + 6.5, y + h * 0.28, 8.5, -1.049, 1.049, true); ctx.closePath();
    fs("#FFF1A8");
    for (let i = 0; i < 11; i++) {
      ctx.globalAlpha = 0.55 + 0.45 * (S.calm ? 1 : Math.abs(Math.sin(time * 1.3 + i * 1.7)));
      ctx.fillStyle = "#FFFFFF"; twinkle(x + (i * 31.7 + 9) % w, y + (i * 19.3 + 7) % (h * 0.8), i % 3 ? 2 : 3.2);
    }
    ctx.globalAlpha = 1;
    oval(x + w * 0.4, y + h * 1.06, w * 0.7, h * 0.22); fs("#28306E");
  },
  v_rainbow: (x, y, w, h) => {
    ctx.fillStyle = roomShade(y, h, "#A9E0FF", "#E8F7FF"); ctx.fillRect(x, y, w, h);
    ["#FF6B6B", "#FFA24D", "#FFD84D", "#7ED36B", "#5AA9FF", "#9C7BF4"].forEach((col, i) => {
      ctx.strokeStyle = col; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.95, 64 - i * 6, Math.PI, 0); ctx.stroke();
    });
    ctx.fillStyle = "#FFFFFF";
    for (const cx of [x + w * 0.12, x + w * 0.88]) for (const [dx, dy, r] of [[-8, 0, 8], [3, -4, 10], [12, 1, 7]]) { oval(cx + dx + wob(0.33) * 7, y + h * 0.86 + dy, r, r * 0.8); ctx.fill(); }
  },
};

/* ---------- My photo ----------
   Only the item number travels with a backup. The frame reads a small local
   JPEG, never a URL from a save. The original file is only used for decoding. */
const PHOTO_KEY = "dropthebean.photo", PHOTO_LIMIT = 40000;
let roomPhotoData = "", roomPhoto = null, photoInput = null, photoRequest = 0, realBean = null;
function photoImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
async function loadRoomPhoto() {
  const request = photoRequest;
  try {
    const data = localStorage.getItem(PHOTO_KEY);
    if (!data || data.length > PHOTO_LIMIT || !data.startsWith("data:image/jpeg;base64,")) return;
    const img = await photoImage(data);
    if (request === photoRequest) { roomPhoto = img; roomPhotoData = data; }
  } catch (e) { /* A missing or unreadable picture leaves the frame empty. */ }
}

function cropRoomPhoto(img) {
  const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
  if (!side) throw new Error("Empty photo");
  const tile = document.createElement("canvas");
  tile.width = tile.height = 200;
  const pen = tile.getContext("2d");
  pen.fillStyle = "#FFF8EE"; pen.fillRect(0, 0, 200, 200);
  pen.imageSmoothingQuality = "high";
  pen.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 200, 200);
  for (const quality of [0.8, 0.68, 0.5, 0.32]) {
    const data = tile.toDataURL("image/jpeg", quality);
    if (data.length <= PHOTO_LIMIT && data.startsWith("data:image/jpeg;base64,")) return data;
  }
  throw new Error("Photo too large");
}
async function setRoomPhoto(file) {
  if (!file) return; // picker cancelled
  const request = ++photoRequest, target = S;
  let src, data, thumbnail;
  try {
    src = URL.createObjectURL(file);
    data = cropRoomPhoto(await photoImage(src));
    thumbnail = await photoImage(data);
  } catch (e) {
    if (request === photoRequest) toast(t("photo_error"));
    return;
  } finally {
    if (src) URL.revokeObjectURL(src);
  }
  if (request !== photoRequest || S !== target) return;
  try { localStorage.setItem(PHOTO_KEY, data); }
  catch (e) { toast(t("photo_full")); return; }
  roomPhoto = thumbnail; roomPhotoData = data;
  placeThing("pic", "p_photo");
}
// Only the decoded thumbnail she chose for this frame, never the source
// file or a photo from a backup. Progress gets the first claim on space.
function recoverPhoto() {
  if (!roomPhotoData || S.room.put.pic !== "p_photo" || saveWarned) return;
  try {
    if (localStorage.getItem(SAVE_KEY) && localStorage.getItem(PHOTO_KEY) === null)
      verifiedWrite(PHOTO_KEY, roomPhotoData);
  } catch (e) { toast(t("photo_full")); }
}
function pickRoomPhoto() {
  // Stay on the original pointer-up call stack for iPhone Safari.
  if (!photoInput) {
    photoInput = document.createElement("input");
    photoInput.type = "file"; photoInput.accept = "image/*"; photoInput.hidden = true;
    photoInput.onchange = () => {
      const file = photoInput.files && photoInput.files[0];
      photoInput.value = ""; // release the original and allow picking the same file again
      return setRoomPhoto(file);
    };
    document.body.appendChild(photoInput);
  }
  try { photoInput.click(); } catch (e) { toast(t("photo_error")); }
}

/* ---------- the things: each drawn around its anchor at 0,0 ---------- */
function picFrame(fill, dark, inner) {
  rr(-38, -30, 76, 60, 7); fs(fill, dark);
  rr(-30, -22, 60, 44, 4); fs(inner, dark, 2);
}
const THINGS = {
  p_lullaby: () => {
    picFrame("#F9C570", "#935336", "#464976");
    ctx.save(); rr(-29, -21, 58, 42, 4); ctx.clip();
    oval(-17, -10, 7, 7); fs("#FFF1AB");
    oval(-14, -13, 6, 6); fs("#464976");
    for (const [x, y] of [[-5, -15], [14, -11], [22, -3]]) { starPath(x, y, 2.7); fs("#FFF5D0"); }
    oval(1, 23, 34, 11); fs("#B3A7EE");
    drawCat(1, 3, 42, S.hero, { still: true, breathe: 1, noShadow: true });
    ctx.restore();
    for (const x of [-34, 34]) for (const y of [-26, 26]) { oval(x, y, 2, 2); fs("#FFF2BC"); }
    heartPath(0, 26, 15); fs("#FD8B89", "#994251", 1.6);
  },
  s_music: () => {
    // A wind-up star with the key just where she can nudge it.
    const gold = "#AE682A", plum = "#714D85";
    line([[0, -14], [0, -32]], gold, 3);
    starPath(0, -33, 14, .58); fs("#FFDA76", gold, 2);
    for (const x of [-3, 3]) { oval(x, -33, 1.2, 1.6); fs(plum); }
    for (const d of [-1, 1]) {
      const x = d * 22, y = d < 0 ? -30 : -23;
      oval(x, y, 4, 2.7, -.3); fs(plum);
      line([[x + 3, y], [x + 3, y - 10], [x + 7, y - 8]], plum, 2.5);
    }
    line([[16, -8], [23, -8]], gold, 3);
    for (const y of [-11, -5]) { oval(24, y, 3, 3); fs("#FFE29A", gold, 1.7); }
    rr(-17, -16, 34, 16, 5); fs("#BEA2E7", plum, 2.4);
    rr(-19, -19, 38, 6, 3); fs("#FFD28C", gold, 2);
    heartPath(0, -6, 11); fs("#FFFAE1");
  },
  h_crane: () => {
    const rim = "#A94B53";
    line([[0, 0], [0, 78]], "#996140", 1.6);
    for (const y of [16, 63, 73]) { oval(0, y, 4, 4); fs("#FFD57E", "#BA762B", 1.6); }
    poly([[0, 75], [-5, 87], [5, 87]]); fs("#F48979", rim, 1.8);
    poly([[-12, 49], [-20, 30], [-28, 34], [-20, 24], [0, 47], [27, 32], [9, 53], [-7, 53]]);
    fs("#FFB29A", rim, 2.2);
    poly([[-8, 48], [15, 20], [10, 48]]); fs("#FFF0BC", rim, 2);
    poly([[-11, 48], [17, 42], [6, 59]]); fs("#FF827F", rim, 2);
    line([[-8, 48], [6, 51], [14, 44]], "#FFDBAA", 1.8);
  },
  b_quilt: () => {
    const edge = "#90516A";
    rr(-42, -41, 84, 41, 14); fs("#FFCCB6", edge, 2.8);
    for (const d of [-1, 1]) {
      rr(d * 18 - 15, -37, 30, 16, 6); fs("#FFF4DD", "#C87C76", 1.8);
      heartPath(d * 18, -28, 10); fs("#ED9094");
    }
    ctx.save(); rr(-42, -23, 84, 23, 8); ctx.clip();
    // One patch per cat, and a second one for her own.
    for (let i = 0; i < 12; i++) {
      const x = -42 + i % 6 * 14, y = i < 6 ? -23 : -11;
      ctx.fillStyle = coatSpec(HEROES[i] || S.hero).bed;
      ctx.fillRect(x, y, 14, 12);
      if (i % 2) { poly([[x, y], [x + 14, y], [x, y + 12]]); fs("#FFFFFF80"); }
    }
    ctx.setLineDash([2, 2]);
    for (let x = -28; x <= 28; x += 14) line([[x, -23], [x, 0]], "#FFF5D7", 1.2);
    line([[-42, -11], [42, -11]], "#FFF5D7", 1.2);
    ctx.restore(); rr(-42, -23, 84, 23, 8); fs(null, edge, 2.6);
  },
  p_photo: () => {
    rr(-33, -32, 66, 65, 8); fs("#DA995E", "#8A512F");
    line([[-26, -28], [25, -28]], "#FFCD8D", 2);
    rr(-27, -26, 54, 54, 5); fs("#FFF6DA", "#A6673B", 1.8);
    ctx.save(); rr(-24, -23, 48, 48, 3); ctx.clip();
    if (roomPhoto) ctx.drawImage(roomPhoto, -24, -23, 48, 48);
    else {
      fs("#DCEAF9");
      oval(0, 28, 22, 18); fs("#819BCB");
      oval(0, -4, 11, 11); fs("#819BCB");
      oval(15, 15, 9, 9); fs("#F4879B", "#FFFFFF", 2);
      line([[11, 15], [19, 15]], "#FFFFFF", 2.4);
      line([[15, 11], [15, 19]], "#FFFFFF", 2.4);
    }
    ctx.restore();
    heartPath(27, -26, 20); fs("#FF8797", "#A84B58", 1.8);
  },
  // The secret frame: a photo of the real Bean, the cat this game is named after.
  p_bean: () => {
    rr(-33, -32, 66, 65, 8); fs("#F2C14E", "#A8741A");
    line([[-26, -28], [25, -28]], "#FFE3A0", 2);
    rr(-27, -26, 54, 54, 5); fs("#FFF0D6", "#A8741A", 1.8);
    if (!realBean) { realBean = new Image(); realBean.src = "images/real-bean.jpg"; }
    if (realBean.complete && realBean.naturalWidth) {
      ctx.save(); rr(-24, -23, 48, 48, 3); ctx.clip();
      ctx.drawImage(realBean, -24, -23, 48, 48);
      ctx.restore();
    }
    heartPath(27, -26, 20); fs("#FF8797", "#A84B58", 1.8);
  },
  p_fish: () => { picFrame("#D9A86C", "#8A5A2E", "#CDEBFA"); fishShape(-3, 0, 12, 1); fs("#FF9E4A", "#C25E12", 2.4); ctx.fillStyle = "#2E2E44"; oval(-9, -2, 1.8, 1.8); ctx.fill(); oval(18, -10, 3, 3); fs(null, "#8CC3E0", 1.6); oval(14, -16, 2, 2); fs(null, "#8CC3E0", 1.6); },
  p_heart: () => { picFrame("#F7B8C8", "#C26A86", "#FFF1F4"); heartPath(0, 3, 34); fs("#F08AA6", "#C26A86", 2.4); },
  p_hills: () => {
    picFrame("#FFFFFF", "#9AA7C9", "#BFE6FF");
    ctx.save(); rr(-30, -22, 60, 44, 4); ctx.clip();
    oval(16, -9, 6, 6); fs("#FFD84D");
    oval(-14, 26, 30, 20); fs("#7CC86A"); oval(18, 30, 30, 22); fs("#8FD67A");
    ctx.restore(); rr(-30, -22, 60, 44, 4); fs(null, "#9AA7C9", 2);
  },
  p_cat: () => {
    picFrame("#FFD23F", "#B8860B", "#FFF6DA");
    ctx.save(); rr(-30, -22, 60, 44, 4); ctx.clip();
    drawCat(0, 6, 40, S.hero, { wake: 1, still: true, noShadow: true, hat: S.hat, neck: S.neck, seed: 4 });
    ctx.restore(); rr(-30, -22, 60, 44, 4); fs(null, "#B8860B", 2);
  },
  s_books: () => {
    for (const [x, w, h, f, d] of [[-46, 10, 34, "#8DB8E8", "#4A72A8"], [-35, 8, 28, "#F4A08E", "#B5574A"], [-26, 12, 38, "#A8D49A", "#4E8A45"]]) {
      rr(x, -h, w, h, 2); fs(f, d, 2.4); line([[x + 2, -h + 6], [x + w - 2, -h + 6]], d, 1.6);
    }
    ctx.save(); ctx.translate(-8, 0); ctx.rotate(0.35); rr(-1, -32, 10, 32, 2); fs("#F2CF6B", "#A8862A", 2.4); ctx.restore();
    rr(22, -18, 18, 18, 4); fs("#FFFFFF", "#9AA7C9", 2.4);                      // a mug
    ctx.beginPath(); ctx.arc(41, -10, 5, -Math.PI / 2, Math.PI / 2); fs(null, "#9AA7C9", 2.4);
    ctx.fillStyle = "#F4A6BE"; heartPath(31, -9, 9); ctx.fill();
  },
  s_jar: () => {
    rr(-14, -36, 28, 36, 7); fs("rgba(214, 238, 255, 0.8)", "#7FA6C9", 2.6);
    ctx.save(); rr(-14, -36, 28, 36, 7); ctx.clip();
    for (const [x, y, d] of [[-6, -6, 1], [5, -9, -1], [-2, -15, -1], [7, -20, 1], [-6, -24, 1]]) { fishShape(x, y, 4, d); fs("#FFA24D", "#C25E12", 1.2); }
    ctx.restore();
    rr(-16, -43, 32, 9, 4); fs("#F2A35E", "#B5672A", 2.4);
    for (const [x, h, f, d] of [[-46, 22, "#C7A8EE", "#7A5BB0"], [-46, 12, "#8FD9C4", "#3E8C78"]]) { rr(x, -h - (h === 12 ? 22 : 0), 26, h === 12 ? 10 : 22, 2); fs(f, d, 2.2); }
  },
  s_vine: () => {
    for (let i = 0; i < 6; i++) leaf(-4 + i * 2, -14, 14, 6, -2.2 + i * 0.4, "#6FCF5A", "#2F7D32");
    pot(26, 20, "#E07A5F", "#A6452D");
    ctx.strokeStyle = "#2F7D32"; ctx.lineWidth = 2;
    for (const [sx, ex, ey] of [[-10, -30, 44], [10, 26, 38]]) {
      const sway = wob(0.9, sx) * 2;
      ctx.beginPath(); ctx.moveTo(sx, -12); ctx.quadraticCurveTo(sx * 2.4, 6, ex + sway, ey); ctx.stroke();
      for (let k = 0.3; k <= 1; k += 0.23) {
        const px = lerp(sx, ex + sway, k), py = lerp(-12, ey, k);
        leaf(px, py, 10, 5, sx < 0 ? 2.6 : 0.5, "#82DD5C", "#2F7D32");
      }
    }
  },
  s_trophy: () => {
    rr(-16, -6, 32, 6, 2); fs("#B8860B", "#7A5A08", 2);
    rr(-5, -16, 10, 10, 2); fs("#FFD23F", "#B8860B", 2.4);
    ctx.beginPath(); ctx.moveTo(-17, -46); ctx.lineTo(17, -46); ctx.quadraticCurveTo(16, -16, 0, -16); ctx.quadraticCurveTo(-16, -16, -17, -46); ctx.closePath();
    fs("#FFD23F", "#B8860B", 2.6);
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(d * 18, -38, 6, d > 0 ? -Math.PI / 2 : Math.PI / 2, d > 0 ? Math.PI / 2 : Math.PI * 1.5); fs(null, "#B8860B", 3); }
    ctx.fillStyle = "#D9920C"; paw(0, -32, 9);
    ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = 0.5 + 0.5 * Math.abs(wob(2)); twinkle(24, -50, 4); ctx.globalAlpha = 1;
  },
  h_lantern: () => {
    line([[0, 0], [0, 32]], "#8A6A4A", 2);
    glow(0, 58, 46, "rgba(255, 200, 150, 0.45)");
    const sw = wob(1.1) * 0.05;
    ctx.save(); ctx.translate(0, 32); ctx.rotate(sw);
    oval(0, 26, 22, 24); fs("#FF9D8A", "#C2513D", 2.6);
    for (const k of [-0.55, 0, 0.55]) { oval(0, 26, Math.abs(k) * 22 + 0.5, 23.5); fs(null, "#E0705C", 1.6); }
    rr(-9, -1, 18, 6, 2); fs("#C2513D"); rr(-8, 48, 16, 6, 2); fs("#C2513D");
    line([[0, 54], [0, 66]], "#C2513D", 2.4);
    ctx.restore();
  },
  h_plant: () => {
    for (const x of [-16, 0, 16]) line([[0, 0], [x, 50]], "#C9A27A", 1.6);
    for (let i = 0; i < 7; i++) {
      const sway = wob(0.8, i) * 0.08;
      leaf(-14 + i * 4.6, 60, 22 + (i % 3) * 6, 6, Math.PI / 2 + (i - 3) * 0.22 + sway, "#6FCF5A", "#2F7D32");
    }
    ctx.beginPath(); ctx.moveTo(-19, 48); ctx.lineTo(19, 48); ctx.quadraticCurveTo(18, 68, 0, 68); ctx.quadraticCurveTo(-18, 68, -19, 48); ctx.closePath();
    fs("#FFFFFF", "#9AA7C9", 2.6);
    line([[-15, 56], [15, 56]], "#FF9DB5", 2.4);
  },
  h_mobile: () => {
    line([[0, 0], [0, 26]], "#8A6A4A", 2);
    const tilt = wob(0.7) * 0.06;
    ctx.save(); ctx.translate(0, 28); ctx.rotate(tilt);
    rr(-28, -2, 56, 5, 2); fs("#D9A86C", "#8A5A2E", 2);
    for (const [x, y, kind] of [[-24, 34, "star"], [0, 50, "moon"], [24, 32, "fish"]]) {
      const sw = wob(1.3, x) * 0.15;
      ctx.save(); ctx.translate(x, 2); ctx.rotate(sw);
      line([[0, 0], [0, y - 10]], "#8A6A4A", 1.4);
      if (kind === "star") { starPath(0, y, 10); fs("#FFD23F", "#D9920C", 2.2); }
      else if (kind === "moon") { ctx.beginPath(); ctx.arc(0, y, 10, 0.6, Math.PI * 2 - 0.6); ctx.arc(5, y, 6.5, -1.049, 1.049, true); ctx.closePath(); fs("#FFF1A8", "#C9A227", 2.2); }
      else { fishShape(0, y, 8, 1); fs("#8DB8E8", "#4A72A8", 2.2); }
      ctx.restore();
    }
    ctx.restore();
  },
  l_cactus: () => {
    rr(-6, -40, 12, 28, 6); fs("#7BC86C", "#2F7D32", 2.4);
    ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-12, -24); ctx.lineTo(-12, -32); fs(null, "#2F7D32", 5); ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-12, -24); ctx.lineTo(-12, -32); fs(null, "#7BC86C", 2);
    ctx.beginPath(); ctx.moveTo(6, -28); ctx.lineTo(12, -28); ctx.lineTo(12, -36); fs(null, "#2F7D32", 5); ctx.beginPath(); ctx.moveTo(6, -28); ctx.lineTo(12, -28); ctx.lineTo(12, -36); fs(null, "#7BC86C", 2);
    oval(0, -41, 3.5, 3.5); fs("#FF7EB6", "#B02567", 1.6);
    pot(22, 14, "#E07A5F", "#A6452D");
  },
  l_flower: () => {
    line([[0, -14], [0, -30]], "#2F7D32", 3);
    leaf(0, -20, 12, 5, -0.5, "#7BC86C", "#2F7D32"); leaf(0, -24, 12, 5, Math.PI + 0.5, "#7BC86C", "#2F7D32");
    const tilt = wob(0.6) * 0.08;
    ctx.save(); ctx.translate(0, -34); ctx.rotate(tilt);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; oval(Math.cos(a) * 8, Math.sin(a) * 8, 4.5, 4.5); fs("#FFD23F", "#D9920C", 1.4); }
    oval(0, 0, 6, 6); fs("#8A5A2E", "#5C3A1B", 1.6);
    ctx.restore();
    pot(22, 15, "#8DB8E8", "#4A72A8");
  },
  l_fishbowl: () => {
    oval(0, -19, 19, 18); fs("rgba(190, 230, 255, 0.8)", "#6FA3CF", 2.6);
    ctx.save(); oval(0, -19, 17, 16); ctx.clip();
    ctx.fillStyle = "#E8D49A"; ctx.fillRect(-20, -8, 40, 10);
    const fx = wob(1.2) * 6, dir = Math.cos(time * 1.2) > 0 || S.calm ? -1 : 1;
    fishShape(fx, -20, 5, dir); fs("#FF9E4A", "#C25E12", 1.6);
    ctx.restore();
    oval(0, -35, 10, 3); fs("#E2F2FA", "#6FA3CF", 2);
  },
  m_moon: () => {
    contactShadow(0, 0, 23, 4, 0);
    oval(0, -4, 18, 5); fs("#AAA0ED", "#65539E", 2.6);
    rr(-3, -80, 6, 75, 3); fs("#F6DEAC", "#A07045", 2.2);
    glow(0, -94, 48, "rgba(255,219,113,.53)");
    ctx.beginPath(); ctx.moveTo(10, -119);
    ctx.bezierCurveTo(-31, -138, -43, -63, 3, -68);
    ctx.quadraticCurveTo(18, -69, 24, -84);
    ctx.bezierCurveTo(-4, -72, -15, -107, 10, -119);
    fs(roomShade(-121, 53, "#FFFBC0", "#FFC155"), "#C88229", 2.6);
    ctx.beginPath(); ctx.moveTo(-19, -95); ctx.quadraticCurveTo(-17, -91, -13, -95); fs(null, "#754340", 2);
    oval(-16, -89, 4, 2); fs("#FF9E7F");
    starPath(12, -100, 10, .57); fs("#FFDF61", "#C88229", 2);
  },
  c_sun: (press = 0) => {
    contactShadow(0, 0, 32, 5, 0);
    ctx.save(); ctx.translate(0, -12); ctx.scale(1, .45);
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10, r = i % 2 ? 26 : 35;
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath(); fs("#FFBB49", "#B5662D", 3);
    ctx.restore();
    oval(0, -12, 25, 12); fs("#FFE482", "#DA8837", 2);
    for (let d = -1; d <= 1; d += 2) {
      ctx.beginPath(); ctx.moveTo(d * 6, -13); ctx.quadraticCurveTo(d * 9, -9, d * 12, -13); fs(null, "#814739", 1.8);
      oval(d * 15, -10, 3, 1.6); fs("#FF9877");
      if (d * press > 0) {
        ctx.save(); ctx.globalAlpha *= d * press;
        ctx.fillStyle = "#FFF8BB"; twinkle(d * 32, -19 - d * press * 6, 5); ctx.restore();
      }
    }
  },
  y_plume: (toy) => {
    const x = toy?.flex || 0;
    contactShadow(-5, 0, 17, 3, 0);
    oval(-5, -4, 15, 5); fs("#88DFCC", "#32837A", 2);
    ctx.beginPath(); ctx.moveTo(-5, -5);
    ctx.bezierCurveTo(-15, -13, 6, -9, -5, -15);
    ctx.quadraticCurveTo(-10 + x, -19, 2 + x, -24); fs(null, "#5D497F", 2);
    ctx.save(); ctx.translate(2 + x, -24); ctx.rotate(x * .036);
    oval(-5, -2, 5, 10, -.78); fs("#FFBC55", "#C36339", 1.8);
    oval(4, -4, 6, 13, .6); fs(roomShade(-15, 22, "#FFB9CB", "#EF6893"), "#B23666", 2);
    line([[0, 2], [8, -10]], "#FFF2D9", 1.6);
    oval(0, 3, 4, 4); fs("#FFDF69", "#A8632D", 1.6); ctx.restore();
  },
  m_round: () => {
    glow(0, -96, 58, "rgba(255, 228, 140, 0.5)");
    oval(0, -3, 18, 5); fs("#9AA6D6", "#4A5596", 2.6);
    line([[0, -4], [0, -86]], "#4A5596", 5); line([[0, -4], [0, -86]], "#9AA6D6", 2.4);
    rr(-24, -114, 48, 30, 14); fs("#FFE08A", "#C9A227", 2.8);
  },
  m_tall: () => {
    glow(0, -108, 58, "rgba(255, 228, 140, 0.5)");
    for (const x of [-16, 16]) line([[x, 0], [0, -64]], "#8A5A2E", 5);
    for (const x of [-16, 16]) line([[x, 0], [0, -64]], "#D9A86C", 2.2);
    line([[0, -60], [0, -96]], "#8A5A2E", 4);
    poly([[-13, -124], [13, -124], [26, -94], [-26, -94]]); fs("#FFFFFF", "#9AA7C9", 2.8);
    line([[-20, -102], [20, -102]], "#FF9DB5", 2.4);
  },
  m_mush: () => {
    glow(0, -48, 52, "rgba(255, 200, 140, 0.5)");
    rr(-10, -52, 20, 52, 9); fs("#FFF3D6", "#C9A27A", 2.6);
    ctx.beginPath(); ctx.ellipse(0, -50, 34, 30, 0, Math.PI, 0); ctx.closePath(); fs("#F08A7E", "#B5574F", 2.8);
    for (const [x, y, r] of [[-18, -60, 5], [2, -70, 6], [19, -58, 4.5], [-4, -55, 3.5]]) { oval(x, y, r, r); fs("#FFFFFF"); }
  },
  t_fern: () => {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42 + wob(0.7, i) * 0.03, len = 44 - Math.abs(i - 3) * 4;
      ctx.save(); ctx.translate(0, -28); ctx.rotate(a);
      line([[0, 0], [len, 0]], "#2F7D32", 2);
      for (let k = 8; k < len; k += 7) { leaf(k, 0, 9, 3.5, -0.9, "#5DBB63", "#2F7D32"); leaf(k, 0, 9, 3.5, 0.9, "#5DBB63", "#2F7D32"); }
      ctx.restore();
    }
    pot(36, 30, "#E07A5F", "#A6452D");
  },
  t_snake: () => {
    for (const [x, h, a] of [[-12, 70, -0.15], [-4, 92, -0.05], [5, 84, 0.06], [13, 66, 0.16], [0, 58, 0]]) {
      ctx.save(); ctx.translate(x, -30); ctx.rotate(a + wob(0.5, x) * 0.02);
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-7, -h * 0.6, 0, -h); ctx.quadraticCurveTo(7, -h * 0.6, 6, 0); ctx.closePath();
      fs("#4FA35B", "#2F6B3A", 2.4);
      line([[-2, -h * 0.25], [2, -h * 0.3]], "#C9D96A", 1.6); line([[-2, -h * 0.5], [2, -h * 0.55]], "#C9D96A", 1.6);
      ctx.restore();
    }
    pot(34, 30, "#FFFFFF", "#9AA7C9");
    line([[-14, -18], [14, -18]], "#8DB8E8", 2.6);
  },
  t_leaf: () => {
    for (const [x, y, r, a] of [[-14, -66, 17, -0.5], [14, -78, 19, 0.4], [-2, -100, 16, 0], [18, -48, 13, 0.8], [-20, -44, 12, -0.9]]) {
      line([[0, -30], [x, y]], "#2F7D32", 2.4);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + wob(0.6, x) * 0.04);
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2); fs("#3FAE6A", "#1E6B3E", 2.4);
      line([[0, r * 0.82], [0, -r * 0.6]], "#1E6B3E", 1.6);
      for (const d of [-1, 1]) line([[d * r, -2], [d * r * 0.45, 0]], "#1E6B3E", 2);
      ctx.restore();
    }
    pot(36, 30, "#F2C14E", "#A8730A");
  },
  t_banana: () => {
    rr(-5, -84, 10, 56, 4); fs("#9BC46A", "#4F7A2A", 2.4);
    for (const [a, len] of [[-2.5, 50], [-1.9, 56], [-1.25, 56], [-0.65, 50], [-1.55, 44]]) {
      ctx.save(); ctx.translate(0, -84); ctx.rotate(a + wob(0.5, a) * 0.04);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -14, len, 4); ctx.quadraticCurveTo(len * 0.5, 10, 0, 0); ctx.closePath();
      fs("#7ED36B", "#2F7D32", 2.4);
      line([[2, 0], [len * 0.9, 3]], "#2F7D32", 1.6);
      ctx.restore();
    }
    for (const [x, y] of [[8, -60], [12, -55], [6, -52]]) { ctx.beginPath(); ctx.ellipse(x, y, 7, 2.6, 0.6, 0, Math.PI * 2); fs("#FFD84D", "#B8860B", 1.6); }
    pot(40, 30, "#A992D6", "#6A55A0");
  },
  r_small: () => {
    rr(-34, -10, 68, 10, 4); fs("#B59AD6", "#6E55A6", 2.6);
    rr(-7, -92, 14, 84, 3); fs("#E8C99A", "#A6834F", 2.6);
    for (let y = -86; y < -12; y += 7) line([[-6, y], [6, y + 3]], "#A6834F", 1.6);
    rr(-32, -100, 64, 11, 5); fs("#B59AD6", "#6E55A6", 2.6);
    const sw = wob(1.4) * 3;
    line([[26, -90], [26 + sw, -64]], "#6E55A6", 1.6); oval(26 + sw, -60, 5, 5); fs("#FF7EB6", "#B02567", 2);
  },
  r_tall: () => {
    rr(-40, -10, 80, 10, 4); fs("#7FC6E8", "#2F7FA8", 2.6);
    for (const [x, top, bottom] of [[-20, -104, -8], [14, -192, -8]]) {
      rr(x - 7, top, 14, bottom - top, 3); fs("#E8C99A", "#A6834F", 2.6);
      for (let y = top + 6; y < bottom - 4; y += 7) line([[x - 6, y], [x + 6, y + 3]], "#A6834F", 1.6);
    }
    rr(-42, -112, 50, 11, 5); fs("#7FC6E8", "#2F7FA8", 2.6);
    rr(-14, -200, 54, 11, 5); fs("#7FC6E8", "#2F7FA8", 2.6);
    rr(12, -150, 28, 30, 6); fs("#7FC6E8", "#2F7FA8", 2.6);                         // a little box to hide in
    oval(26, -134, 8, 9); fs("#2F5F7E");
    const sw = wob(1.2) * 3;
    line([[-38, -102], [-38 + sw, -78]], "#2F7FA8", 1.6); oval(-38 + sw, -74, 5, 5); fs("#FFD23F", "#B8860B", 2);
  },
  r_castle: () => {
    rr(-36, -186, 72, 186, 6); fs("#F2E2C8", "#A68A64", 2.8);
    ctx.strokeStyle = "#D8C3A0"; ctx.lineWidth = 1.6;
    for (let y = -170, j = 0; y < -6; y += 18, j++) {
      ctx.beginPath(); ctx.moveTo(-33, y); ctx.lineTo(33, y); ctx.stroke();
      for (let x = -33 + (j % 2) * 12; x < 33; x += 24) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 18); ctx.stroke(); }
    }
    for (const x of [-36, -14, 8, 26]) { rr(x, -198, 12, 14, 2); fs("#F2E2C8", "#A68A64", 2.6); }
    line([[0, -198], [0, -232]], "#8A5A2E", 2.4);
    const flap = wob(3) * 3;
    poly([[0, -232], [22, -226 + flap], [0, -219]]); fs("#FF7EB6", "#B02567", 2);
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-14, -34); ctx.arc(0, -34, 14, Math.PI, 0); ctx.lineTo(14, 0); ctx.closePath(); fs("#5C3A1B", "#3B2614", 2.4);
    ctx.beginPath(); ctx.moveTo(-8, -150); ctx.lineTo(-8, -160); ctx.arc(0, -160, 8, Math.PI, 0); ctx.lineTo(8, -150); ctx.closePath(); fs("#2F3B6E", "#A68A64", 2.4);
    rr(-44, -120, 88, 11, 5); fs("#FF9DB5", "#C2456E", 2.6);                        // a balcony to sit on
  },
  u_round: () => { oval(0, 0, 96, 24); fs("#FFB385", "#E07A4F", 3); oval(0, 0, 72, 17); fs("#FFD3B5"); oval(0, 0, 40, 9); fs("#FFB385"); },
  u_stripe: () => {
    rr(-100, -22, 200, 44, 20); fs("#BFD7FF", "#5F86C9", 3);
    ctx.save(); rr(-100, -22, 200, 44, 20); ctx.clip();
    ctx.fillStyle = "#FFFFFF"; for (let x = -88; x < 100; x += 32) ctx.fillRect(x, -22, 14, 44);
    ctx.restore(); rr(-100, -22, 200, 44, 20); fs(null, "#5F86C9", 3);
    for (const d of [-1, 1]) for (let y = -16; y <= 16; y += 6) line([[d * 100, y], [d * 108, y]], "#5F86C9", 1.6);
  },
  u_paw: () => {
    oval(0, 0, 96, 25); fs("#FFC6D9", "#D46A8E", 3);
    ctx.save(); ctx.scale(1, 0.42); ctx.fillStyle = "#FF8FB3"; paw(0, 6, 46); ctx.restore();
  },
  u_rainbow: () => {
    ["#FF8A8A", "#FFB066", "#FFE08A", "#9BE38A", "#8CC4FF", "#C2A5FF"].forEach((col, i) => { oval(0, 0, 100 - i * 13, 26 - i * 3.4); fs(col, i ? null : "#B85C8A", 3); });
  },
  o_rope: angle => {
    rr(-22, -9, 44, 9, 3); fs("#B59AD6", "#6E55A6", 2.6);
    if (angle) ctx.rotate(angle);
    rr(-8, -115, 16, 107, 3); fs("#E8C99A", "#A6834F", 2.6);
    for (let y = -110; y < -10; y += 6) line([[-7, y], [7, y + 3]], "#A6834F", 1.6);
    rr(-13, -130, 26, 16, 4); fs("#B59AD6", "#6E55A6", 2.6);
    const sw = wob(1.5) * 3;
    line([[-10, -122], [-17 + sw, -94]], "#6E55A6", 1.6); oval(-17 + sw, -90, 5, 5); fs("#FFD23F", "#B8860B", 2);
  },
  o_fish: angle => {
    rr(-22, -9, 44, 9, 3); fs("#7FC6E8", "#2F7FA8", 2.6);
    if (angle) ctx.rotate(angle);
    rr(-8, -112, 16, 104, 3); fs("#E8C99A", "#A6834F", 2.6);
    for (let y = -107; y < -10; y += 6) line([[-7, y], [7, y + 3]], "#A6834F", 1.6);
    fishShape(-4, -120, 18, 1); fs("#8DB8E8", "#4A72A8", 2.8);
    ctx.fillStyle = "#FFFFFF"; oval(-12, -123, 3.5, 3.5); ctx.fill(); ctx.fillStyle = INK; oval(-12, -123, 1.8, 1.8); ctx.fill();
  },
  o_cactus: angle => {
    if (angle) ctx.rotate(angle);
    rr(-12, -124, 24, 116, 12); fs("#7BC86C", "#2F7D32", 2.8);
    for (let y = -114; y < -14; y += 7) line([[-10, y], [10, y + 2]], "#5DA84F", 1.4);
    ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-22, -46); ctx.lineTo(-22, -64); fs(null, "#2F7D32", 12); ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-22, -46); ctx.lineTo(-22, -64); fs(null, "#7BC86C", 7);
    ctx.beginPath(); ctx.moveTo(12, -32); ctx.lineTo(22, -32); ctx.lineTo(22, -46); fs(null, "#2F7D32", 12); ctx.beginPath(); ctx.moveTo(12, -32); ctx.lineTo(22, -32); ctx.lineTo(22, -46); fs(null, "#7BC86C", 7);
    oval(0, -126, 5, 5); fs("#FF7EB6", "#B02567", 2);
    if (angle) ctx.rotate(-angle);
    rr(-18, -10, 36, 10, 3); fs("#E07A5F", "#A6452D", 2.6);
  },
  b_box: () => {
    poly([[-34, -36], [-46, -50], [-24, -54], [-14, -36]]); fs("#C8935A", "#8A5A2E", 2.6);
    poly([[34, -36], [46, -50], [24, -54], [14, -36]]); fs("#C8935A", "#8A5A2E", 2.6);
    rr(-34, -36, 68, 36, 3); fs("#D9A86C", "#8A5A2E", 2.8);
    line([[-34, -30], [34, -30]], "#B98349", 2);
    rr(-10, -24, 20, 9, 2); fs("#F4E3C4", "#B98349", 1.6);
  },
  b_basket: () => {
    rr(-40, -30, 80, 30, 14); fs("#E3B26B", "#9A6B30", 2.8);
    ctx.save(); rr(-40, -30, 80, 30, 14); ctx.clip();
    ctx.strokeStyle = "#C28E46"; ctx.lineWidth = 1.6;
    for (let x = -44; x < 44; x += 8) { ctx.beginPath(); ctx.moveTo(x, -30); ctx.lineTo(x + 8, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 8, -30); ctx.lineTo(x, 0); ctx.stroke(); }
    ctx.restore();
    oval(0, -29, 38, 7); fs("#C28E46", "#9A6B30", 2.6);
    oval(0, -30, 31, 5); fs("#FFE3EE", "#D46A8E", 2);
  },
  b_round: () => {
    oval(0, -14, 42, 16); fs("#94BFEA", "#4A72B0", 2.8);
    oval(0, -17, 28, 9); fs("#E3EEFA", "#4A72B0", 2);
  },
  b_cave: () => {
    for (const d of [-1, 1]) { poly([[d * 10, -50], [d * 26, -66], [d * 28, -40]]); fs("#C2B0F2", "#6A55B0", 2.6); }
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 56, 0, Math.PI, 0); ctx.closePath(); fs("#C2B0F2", "#6A55B0", 2.8);
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 36, 0, Math.PI, 0); ctx.closePath(); fs("#4B3C7E", "#6A55B0", 2.4);
    oval(0, -2, 22, 5); fs("#EDE6FF", "#6A55B0", 2);
  },
  b_cloud: () => {
    const puff = () => { ctx.beginPath(); addRR(-42, -24, 84, 24, 12); for (const [x, y, r] of [[-26, -24, 16], [0, -32, 21], [25, -25, 16]]) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); } };
    puff(); fs(null, "#9AB3E0", 6); puff(); fs("#FFFFFF");
    oval(0, -22, 26, 7); fs("#EAF2FF", "#B9CBEA", 2);
    ctx.fillStyle = "#FFD23F";
    for (const [x, y, i] of [[-36, -44, 0], [38, -42, 1]]) { ctx.globalAlpha = 0.5 + 0.5 * Math.abs(wob(1.6, i * 2)); twinkle(x, y, 4); }
    ctx.globalAlpha = 1;
  },
  c_round: () => { oval(0, -8, 33, 11); fs("#FFB37A", "#C27236", 2.8); oval(0, -10, 26, 7); fs("#FFD0A6"); oval(0, -10, 3, 2); fs("#C27236"); },
  c_heart: () => {
    contactShadow(0, 0, 21, 4.5, 0);
    ctx.save(); ctx.translate(0, -10); ctx.scale(1, .5);
    heartPath(0, 6, 64); fs("#FFAAC2", "#C25A82", 4);
    ctx.restore();
  },
  c_star: () => {
    contactShadow(0, 0, 26, 5, 0);
    ctx.save(); ctx.translate(0, -10); ctx.scale(1, .5);
    starPath(0, 0, 36, .55); fs("#FFDC79", "#C9A23A", 4.5);
    ctx.restore();
  },
  c_bean: () => {
    ctx.beginPath(); ctx.moveTo(-36, 0); ctx.bezierCurveTo(-42, -30, -18, -40, 0, -34); ctx.bezierCurveTo(20, -42, 42, -30, 36, 0); ctx.closePath();
    fs("#8FD4B4", "#3E8C6C", 2.8);
    ctx.beginPath(); ctx.moveTo(-16, -18); ctx.quadraticCurveTo(0, -10, 18, -20); fs(null, "#3E8C6C", 2);
  },
  y_yarn: () => {
    oval(0, -11, 11, 11); fs("#F7A3C0", "#C25A82", 2.6);
    ctx.save(); oval(0, -11, 11, 11); ctx.clip();
    for (const k of [-6, 0, 6]) { ctx.beginPath(); ctx.ellipse(k, -11, 4, 12, 0.5, 0, Math.PI * 2); fs(null, "#C25A82", 1.4); }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(9, -4); ctx.quadraticCurveTo(18, 2, 24, -3); fs(null, "#C25A82", 2);
  },
  y_mouse: (angle) => {
    toyShadow(16, angle);
    ctx.beginPath(); ctx.moveTo(12, -6); ctx.quadraticCurveTo(24, -2, 22, -12); fs(null, "#6B7089", 2);
    ctx.beginPath(); ctx.ellipse(0, -8, 14, 8, 0, 0, Math.PI * 2); fs(roomShade(-16, 16, "#DFE4F4", "#999FB8"), "#6B7089", 2.6);
    oval(1, -12, 4, 1.6); fs("#F2F4FD");
    oval(-8, -15, 4.5, 4.5); fs("#FFB3C6", "#6B7089", 2);
    ctx.fillStyle = INK; oval(-11, -9, 1.6, 1.6); ctx.fill();
    ctx.fillStyle = "#FF6F8E"; oval(-14.5, -7, 2, 2); ctx.fill();
  },
  y_track: (spin = 0, reach = 0) => {
    ctx.save(); ctx.globalAlpha *= 1 - reach;
    petTrackRim(); ctx.restore();
    const ball = petTrack(spin);
    oval(ball.x, ball.y, 4.5, 4.5); fs("#FFD23F", "#B8860B", 1.8);
    line([[0, -9], [0, -26]], "#8A5A2E", 2.4);
    for (const d of [-1, 1]) leaf(0, -26, 10, 3.5, -Math.PI / 2 + d * 0.5 + wob(2) * 0.1, "#FF9DB5", "#C2456E");
  },
  d_basic: () => {
    for (const [x, y] of [[-8, -17], [0, -19], [8, -17], [-3, -15], [5, -15]]) { oval(x, y, 3.5, 2.6); fs("#B9783D", "#7A4A1E", 1.2); }
    poly([[-21, -16], [21, -16], [15, 0], [-15, 0]]); fs("#8DB8E8", "#4A72A8", 2.6);
    ctx.fillStyle = "#FFFFFF"; paw(0, -8, 6);
  },
  d_double: () => {
    rr(-34, -4, 68, 8, 4); fs("#FFD3E0", "#D46A8E", 2.4);
    for (const [x, y] of [[-21, -15], [-14, -16], [-9, -14], [-17, -13]]) { oval(x, y, 3, 2.3); fs("#B9783D", "#7A4A1E", 1.2); }
    poly([[-29, -14], [-3, -14], [-6, -1], [-26, -1]]); fs("#F4A08E", "#B5574A", 2.4);
    oval(16, -14, 11, 2.6); fs("#8CC4FF");
    poly([[3, -14], [29, -14], [26, -1], [6, -1]]); fs("#A8D49A", "#4E8A45", 2.4);
  },
  d_gold: () => {
    fishShape(2, -22, 10, -1); fs("#C3CBE0", "#6B7089", 2);
    ctx.fillStyle = INK; oval(10, -23, 1.6, 1.6); ctx.fill();
    poly([[-24, -17], [24, -17], [17, 0], [-17, 0]]); fs("#FFD23F", "#B8860B", 2.8);
    ctx.fillStyle = "#D9920C"; paw(0, -9, 7);
    ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = 0.5 + 0.5 * Math.abs(wob(2.2)); twinkle(-20, -26, 4); twinkle(22, -6, 3); ctx.globalAlpha = 1;
  },
  s_sunrise: () => {
    // A little brass clock with the first rays of morning behind it.
    const brass = "#AD592B", teal = "#316574";
    for (let i = -3; i <= 3; i++) {
      ctx.save(); ctx.translate(0, -21); ctx.rotate(i * .48);
      rr(-2, -27, 4, 8, 2); fs("#FFD468", brass, 1.5); ctx.restore();
    }
    oval(0, -21, 18, 18); fs("#FFAD44", brass, 2.4);
    oval(0, -21, 14, 14); fs("#FFF4CA", "#DA7C32", 1.6);
    for (const d of [-1, 1]) {
      oval(11 * d, -21, 1.4, 1.4); fs(brass);
      oval(0, -21 + 11 * d, 1.4, 1.4); fs(brass);
    }
    line([[-5, -16], [0, -21], [0, -29]], teal, 2.5);
    oval(0, -21, 2.5, 2.5); fs("#F87968", brass, 1);
    rr(-21, -7, 42, 7, 3); fs("#79C7BD", teal, 2);
    line([[-15, -4], [9, -4]], "#D9FFF3", 1.5);
  },
  p_morning: () => {
    // Her own cat, awake in the meadow opposite the sleeping moon portrait.
    picFrame("#FFCB80", "#964F37", "#FFE4AD");
    ctx.save(); rr(-29, -21, 58, 42, 4); ctx.clip();
    oval(15, -10, 12, 12); fs("#FFAD54");
    oval(15, -10, 9, 9); fs("#FFF5AB");
    oval(-19, -11, 13, 3); fs("#FFFAE8");
    oval(-16, -13, 6, 4); fs("#FFFAE8");
    oval(-20, 14, 43, 17); fs("#82C6BE");
    oval(20, 21, 41, 19); fs("#489784");
    drawCat(-4, 4, 43, S.hero, { wake: 1, still: true, breathe: 1, noShadow: true });
    for (const x of [-23, 16, 24]) {
      const y = x === 16 ? 16 : 11;
      line([[x, y], [x, 22]], "#C2E690", 1.7);
      heartPath(x, y, 10); fs("#FF858B", "#FFF2BB", 1.4);
    }
    ctx.restore();
    for (const x of [-34, 34]) for (const y of [-26, 26]) { oval(x, y, 2, 2); fs("#FFF2BC"); }
    starPath(0, 26, 6, .62); fs("#FFEC7F", "#BA642C", 1.5);
  },
};

// Bedroom collections share their little painted details across the six spots.
function bedroomPiece(spot, berry) {
  const rim = berry ? "#A03956" : "#534285", main = berry ? "#F47989" : "#8D87D6";
  const pale = berry ? "#FFE5C9" : "#D1D9FF", trim = berry ? "#427859" : "#AD691E";
  const accent = berry ? "#91C97D" : "#FFCC66";
  function motif(x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 10, r / 10);
    if (berry) {
      ctx.beginPath(); ctx.moveTo(0, 10);
      ctx.bezierCurveTo(-6, 9, -16, -10, 0, -7);
      ctx.bezierCurveTo(16, -10, 6, 9, 0, 10);
      fs("#FF6377", rim, 1.4);
      for (const [u, v] of [[-4, -2], [4, -2], [0, 0], [-2, 4], [2, 4]]) {
        oval(u, v, .8, 1.25); fs("#FFEDB5");
      }
      for (const d of [-1, 0, 1]) { oval(d * 3.3, -7, 2.1, 4.4, -d * 1.1); fs(accent, trim, 1); }
    } else {
      ctx.beginPath(); ctx.moveTo(4, -10);
      ctx.bezierCurveTo(-14, -13, -13, 13, 3, 9);
      ctx.quadraticCurveTo(9, 7, 10, 3);
      ctx.bezierCurveTo(-1, 8, -6, -6, 4, -10);
      fs("#FFDB79", trim, 1.4);
      starPath(6, -4, 3.5, .53); fs("#FFF1A5", trim, .9);
    }
    ctx.restore();
  }
  function bloom(x, y, r) {
    if (!berry) { starPath(x, y, r, .5); fs("#FFF2A0", trim, .8); return; }
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * .4;
      oval(x + Math.sin(a) * r * .56, y + Math.cos(a) * r * .56, r * .45, r * .45); fs("#FFFCED");
    }
    oval(x, y, r * .36, r * .36); fs("#FFBD40");
  }
  if (spot === "pic") {
    picFrame(pale, rim, berry ? "#B7DCCD" : "#434480");
    ctx.save(); rr(-29, -21, 58, 42, 4); ctx.clip();
    oval(-16, 21, 40, 16); fs(berry ? "#6FA66B" : "#7477B9");
    oval(22, 24, 37, 15); fs(berry ? "#A5CA7B" : "#A6C5F7");
    for (const d of [-1, 1]) { bloom(d * 20, -9, 4); bloom(d * 14, 4, 2.8); }
    if (!berry) for (const [x, y] of [[-8, 12], [4, 16], [11, 11]]) line([[x - 4, y], [x + 5, y]], "#FFF7D4", 1.6);
    motif(0, -3, 13); ctx.restore();
  } else if (spot === "hang") {
    line([[0, 0], [0, 15], [-20, 30], [20, 30], [0, 15]], trim, 2);
    rr(-24, 27, 48, 6, 3); fs(accent, trim, 1.8);
    for (const d of [-1, 0, 1]) {
      const x = d * 19, y = d ? 52 + d * 5 : 70;
      line([[x, 33], [x, y]], rim, 1.6);
      oval(x, y - 10, 3, 3); fs(pale, rim, 1.2);
      if (d) bloom(x, y, 8); else motif(x, y, 14);
    }
  } else if (spot === "shelf") {
    for (const d of [-1, 1]) {
      const x = d * 16, h = d < 0 ? 30 : 40;
      rr(x - 13, -h, 26, h, 7); fs(pale, rim, 2.1);
      rr(x - 10, -h + 6, 20, h - 9, 5); fs(main);
      rr(x - 14, -h - 4, 28, 8, 3); fs(accent, trim, 2);
      for (const dx of [-8, 0, 8]) line([[x + dx, -h - 2], [x + dx, -h + 2]], trim, 1);
      oval(x, -h / 2, 9, 9); fs("#FFF8E6");
      motif(x, -h / 2, 7);
    }
  } else if (spot === "lamp") {
    contactShadow(0, 0, 22, 4, 0);
    oval(0, -4, 20, 5); fs(main, rim, 2.5);
    rr(-3, -90, 6, 83, 3); fs(accent, trim, 2);
    line([[17, -81], [17, -59]], trim, 1.8);
    bloom(17, -57, 6);
    oval(0, -14, 9, 10); fs(pale, rim, 2);
    glow(0, -92, 46, "rgba(255,213,108,.38)");
    ctx.beginPath(); ctx.moveTo(-27, -80);
    ctx.bezierCurveTo(-25, -131, 25, -131, 27, -80);
    ctx.closePath(); fs(roomShade(-119, 40, pale, main), rim, 2.5);
    for (let x = -20; x <= 20; x += 10) { oval(x, -80, 5.6, 5); fs(pale, rim, 1.5); }
    motif(0, -99, 11);
    bloom(0, -121, 6);
  } else if (spot === "rug") {
    oval(0, 3, 101, 24); fs(rim);
    oval(0, 0, 101, 24); fs(main, rim, 2.5);
    ctx.setLineDash([4, 4]); oval(0, 0, 94, 20); fs(null, "#FFF6DD", 1.6); ctx.setLineDash([]);
    oval(0, 0, 79, 16); fs(pale, rim, 1.6);
    ctx.save(); ctx.scale(1, .57);
    for (const d of [-1, 1]) { bloom(d * 55, 0, 11); bloom(d * 33, -2, 6); }
    motif(0, 0, 21); ctx.restore();
  } else {
    contactShadow(0, 0, 26, 4, 0);
    oval(0, -17, 25, 7); fs(pale, rim, 2);
    for (const [x, y] of [[-12,-19],[2,-23],[12,-19],[-4,-18]]) { oval(x, y, 6, 4); fs("#DA9852", "#965B3B", 1.4); }
    ctx.beginPath(); ctx.moveTo(-25, -17);
    ctx.quadraticCurveTo(0, -11, 25, -17);
    ctx.quadraticCurveTo(23, 1, 12, 0); ctx.lineTo(-12, 0);
    ctx.quadraticCurveTo(-23, 1, -25, -17); fs(main, rim, 2.3);
    oval(0, -8, 9, 8); fs(pale); motif(0, -8, 6);
  }
}
ROOM_SETS.forEach(set => {
  for (const id of set.ids) {
    const { spot } = roomItem(id);
    THINGS[id] = () => bedroomPiece(spot, set.id === "strawberry");
  }
});

/* ---------- the faint shapes of empty spots (decorate mode) ----------
   Each is drawn around the spot's anchor, the same way and at the same size as the things
   that go there: a soft white fill, a pale edge, then soft blue dashes, so it shows on a light
   wall and on a night sky alike. */
function gfs(fill) {
  if (fill !== false) { ctx.fillStyle = "rgba(255, 255, 255, 0.4)"; ctx.fill(); }
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.setLineDash([]); ctx.strokeStyle = "rgba(255, 255, 255, 0.75)"; ctx.lineWidth = 4.4; ctx.stroke();
  ctx.setLineDash([7, 5]); ctx.strokeStyle = "rgba(70, 82, 156, 0.8)"; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.setLineDash([]);
}
function gline(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); gfs(false); }
function gpot(w, h) { poly([[-w / 2, -h], [w / 2, -h], [w * 0.38, 0], [-w * 0.38, 0]]); gfs(); }
function gleaf(x, y, len, wid, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -wid, len, 0); ctx.quadraticCurveTo(len * 0.5, wid, 0, 0); ctx.closePath();
  gfs(); ctx.restore();
}
function gbowl(w) { poly([[-w, -16], [w, -16], [w * 0.72, 0], [-w * 0.72, 0]]); gfs(); }
const GHOSTS = {
  pic: () => { rr(-38, -30, 76, 60, 7); gfs(); rr(-28, -20, 56, 40, 4); gfs(false); gline([[-24, 14], [-8, -2], [4, 9], [14, 1], [24, 12]]); },
  shelf: () => {
    for (const [x, w, h] of [[-44, 10, 34], [-32, 9, 28], [-20, 12, 38]]) { rr(x, -h, w, h, 2); gfs(); }
    rr(10, -30, 26, 30, 7); gfs(); rr(8, -37, 30, 8, 3); gfs();
  },
  hang: () => { gline([[0, 0], [0, 32]]); oval(0, 58, 22, 24); gfs(); rr(-9, 30, 18, 6, 2); gfs(false); gline([[0, 82], [0, 90]]); },
  sill: () => { for (const a of [-1.9, -1.57, -1.24]) gleaf(0, -14, 24, 6, a); gpot(24, 14); },
  lamp: () => { oval(0, -3, 18, 5); gfs(); gline([[0, -8], [0, -84]]); rr(-24, -114, 48, 30, 14); gfs(); },
  plant: () => { for (let i = 0; i < 5; i++) gleaf(0, -30, 46 + (2 - Math.abs(i - 2)) * 14, 13, -Math.PI / 2 + (i - 2) * 0.42); gpot(36, 30); },
  tree: () => {
    rr(-38, -10, 76, 10, 4); gfs();
    rr(-24, -100, 14, 90, 3); gfs(); rr(-36, -110, 52, 11, 5); gfs();
    rr(10, -130, 14, 120, 3); gfs(); rr(-8, -140, 46, 11, 5); gfs();
  },
  rug: () => { oval(0, 0, 96, 24); gfs(); oval(0, 0, 62, 14); gfs(false); },
  post: () => { rr(-22, -9, 44, 9, 3); gfs(); rr(-8, -115, 16, 107, 3); gfs(); rr(-13, -130, 26, 16, 4); gfs(); },
  bed: () => { oval(0, -16, 44, 17); gfs(); oval(0, -19, 29, 9); gfs(false); },
  cush: () => { oval(0, -9, 33, 11); gfs(); },
  toy: () => { oval(0, -11, 11, 11); gfs(); ctx.beginPath(); ctx.moveTo(9, -4); ctx.quadraticCurveTo(18, 2, 24, -3); gfs(false); },
  bowl: () => gbowl(21),
};

// One path for the view and her gaze. The visitor passes behind the window bars.
function windowVisitor(t, weight, v = {}) {
  const view = roomShow("view");
  v.rain = view === "v_rain"; v.stars = view === "v_stars"; v.t = t;
  for (let i = 0; i < 2; i++) {
    const age = t - i * .08;
    const f = clamp01((age - .18) / 4.9);
    // A brief hover by the mullion. The second sample drives the skull.
    const u = v.rain ? f : f + .035 * Math.sin(4 * Math.PI * f + Math.PI);
    const x = 328 - 132 * u;
    const y = v.rain ? 64 + f * 90 : 78 + 9 * Math.sin(u * 7) + 4 * Math.cos(age * 5);
    if (i) { v.prevX = x; v.prevY = y; }
    else { v.x = x; v.y = y; v.alpha = weight * petBeat(f, 0, .12, .88, 1); }
  }
  return v;
}
function drawVisitor(v) {
  if (!v.alpha) return;
  ctx.save(); ctx.translate(v.x, v.y); ctx.globalAlpha *= v.alpha;
  if (v.stars) {
    line([[1, -1], [22, -10]], "#BDADE8", 1.6);
    ctx.fillStyle = "#FFE991"; twinkle(0, 0, 5 + Math.sin(v.t * 6));
  } else if (v.rain) {
    ctx.beginPath(); ctx.moveTo(0, -7);
    ctx.bezierCurveTo(-14, 10, 14, 10, 0, -7); fs("#AEDFFE", "#F7FDFF", 1.5);
    oval(-1, 0, 1, 1.6); fs("#FFFFFF");
  } else {
    const flap = Math.sin(v.t * 14);
    ctx.rotate(0.12 * Math.cos(v.t * 5));
    poly([[5, 0], [15, -5], [13, 2], [6, 4]]); fs("#5885BB", "#354D85", 1.5);
    poly([[-8, -4], [-14, -1], [-8, 1]]); fs("#FFB437", "#974B39", 1.2);
    oval(-1, 0, 9, 7.5); fs("#66ACE1", "#354D85", 1.7);
    oval(-3, 3, 5.8, 3.6); fs("#FFF3D2");
    oval(-5, -2.4, 1.6, 1.8); fs(INK);
    ctx.rotate(-0.35 + 0.96 * flap);
    oval(6, 0, 7, 3.6); fs("#97DDF6", "#354D85", 1.5);
  }
  ctx.restore();
}

// A foreshortened reflection of the panes, across the boards or the rug.
const BEAM_X = 190, BEAM_Y = 363;
function drawSunbeam(age = 0) {
  const view = roomShow("view");
  if (view === "v_rain") return;
  const night = view === "v_stars";
  ctx.save(); ctx.translate(BEAM_X, BEAM_Y); ctx.transform(1, 0, -0.64, 0.51, 0, 0);
  const light = S.calm ? 0 : catPulse(age, 0.55);
  if (light) {
    ctx.save(); ctx.globalAlpha *= light;
    glow(0, 0, 112, night ? "rgba(157,194,255,0.33)" : "rgba(255,243,157,0.61)");
    ctx.restore();
    animateUntil(screenAt + 0.55);
  }
  ctx.fillStyle = night ? "rgba(201,230,255,0.17)" : "rgba(255,251,196,0.31)";
  for (const x of [-66, 3]) for (const y of [-57, 3]) {
    rr(x, y, 63, 54, 6); ctx.fill();
  }
  ctx.restore();
  if (S.calm) return;
  for (let i = 0; i < 6; i++) {
    const u = (Math.round(pet.clock / .9 * 1e9) / 1e9 + i * .37) % 1;
    particle("dot", BEAM_X - 53 + (i * 47) % 110 + 12 * u,
      BEAM_Y + 14 - (i * 23) % 66 - u * 24, 4, u, 1, 0, true);
  }
}

function snowyView(x, y, w, h) {
  oval(x + w * 0.27, y + h, w * 0.83, h * 0.29); fs("#D1E5F9");
  oval(x + w * 0.87, y + h * 1.07, w * 0.8, h * 0.29); fs("#FBFDFF");
  oval(x + w * 0.15, y + h * 1.08, w * 0.6, h * 0.2); fs("#E9F5FF");
  weatherSnow(x, y, w, h * 0.92, 10, 0.92);
}
function christmasLights() {
  ctx.beginPath(); ctx.moveTo(0, 2);
  for (let x = 0; x < RW; x += 120) ctx.quadraticCurveTo(x + 60, 26, x + 120, 2);
  fs(null, "#617C68", 2);
  for (let i = 0; i < 15; i++) {
    const u = (i % 5 + 0.5) / 5, x = 12 + 24 * i, y = 9 + 48 * u * (1 - u);
    const shine = wob(1.65, i * 2.35);
    glow(x, y, 14 + shine * 4, "rgba(255,201,74,0.78)");
    rr(x - 2, y - 8, 4, 6, 1.5); fs("#617C68");
    oval(x, y, 3.7, 4.8); fs("#FFDB68", "#CE862B", 1.25);
    oval(x, y, 2 + shine * 0.75, 2.6 + shine * 0.75); fs("#FFFDE0");
  }
}

// Use an empty back corner first, then the clear patch at the front.
// These are scenery and a temporary visit, never entries in room.put.
const FIR_SITES = {
  bedroom: [{ spot: "tree", x: 314, y: 321 }, { spot: "plant", x: 36, y: 320, k: 0.81 }, { x: 310, y: 420 }],
  kitchen: [{ spot: "kfridge", x: 55, y: 308 }, { spot: "kstove", x: 312, y: 312 }, { x: 52, y: 424, k: 0.87 }],
  garden: [{ spot: "gtree", x: 56, y: 325 }, { spot: "gbird", x: 320, y: 318, k: 0.85 }, { x: 322, y: 420, k: 0.82 }],
};
function firSite(room) {
  for (const site of FIR_SITES[room.id]) if (!site.spot || !roomShow(site.spot)) return site;
}
function firRect(site) {
  const k = site.k || 1;
  return [site.x - 40 * k, site.y - 135 * k, 80 * k, 135 * k];
}
const FIR_BRANCHES = [[-70, 40, "#309276"], [-93, 33, "#44AA84"], [-119, 25, "#69C89C"]];
const FIR_BAUBLES = [[-8, -93, "#F96273"], [13, -75, "#FFCF55"], [-16, -65, "#FF97BB"],
  [2, -52, "#F96273"], [-23, -38, "#FFCF55"], [22, -35, "#FFA3BC"]];
function drawFir(site) {
  ctx.save(); ctx.translate(site.x, site.y);
  if (site.k) ctx.scale(site.k, site.k);
  oval(0, -1, 34, 6); fs("rgba(65,40,55,0.16)");
  pot(34, 20, "#ED795F", "#A45043");
  heartPath(0, -6, 12); fs("#FFF1D2");
  for (const [top, r, green] of FIR_BRANCHES) {
    const y = top + 44;
    ctx.beginPath(); ctx.moveTo(0, top);
    ctx.quadraticCurveTo(6, top - 2, r, y - 4);
    ctx.quadraticCurveTo(r + 5, y + 6, r * 0.36, y + 4);
    ctx.quadraticCurveTo(0, y + 14, -r * 0.36, y + 4);
    ctx.quadraticCurveTo(-r - 5, y + 6, -r, y - 4);
    ctx.quadraticCurveTo(-6, top - 2, 0, top);
    fs(green, "#206452", 2.7);
    ctx.beginPath(); ctx.moveTo(-r * 0.73, y - 16);
    ctx.quadraticCurveTo(0, y - 2, r * 0.8, y - 11); fs(null, "#FFE28B", 2.1);
  }
  for (const [x, y, color] of FIR_BAUBLES) {
    oval(x, y, 5.3, 5.6); fs(color, "#86454A", 1.5);
    oval(x - 1.5, y - 1.8, 1.6, 1.6); fs("#FFF8E4");
  }
  glow(0, -119, 24 + 3 * wob(1.8), "rgba(255,208,73,0.8)");
  starPath(0, -119, 15, 0.54); fs("#FFDC56", "#D58628", 2.4);
  starPath(0, -120, 7, 0.54); fs("#FFF5AF");
  ctx.restore();
}

// The fixed parts of the room: wall, floor, window frame and curtains, the shelf board, the sill.
function drawWindow(view, x, y, w, h, visitor) {
  rr(x - 6, y - 6, w + 12, h + 12, 9); fs("#FFFFFF", "#B9A48E", 3);
  ctx.save(); rr(x, y, w, h, 4); ctx.clip();
  (PATTERNS[view] || PATTERNS.v_day)(x, y, w, h);
  if (xmasYear && view !== "kv_snow") snowyView(x, y, w, h);
  if (visitor) drawVisitor(visitor);
  ctx.restore();
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x + w / 2 - 3, y, 6, h); ctx.fillRect(x, y + h / 2 - 3, w, 6);
  rr(x, y, w, h, 4); fs(null, "#B9A48E", 2);
}
function drawRoomBase(m) {
  PATTERNS[roomShow("wall")](0, 0, RW, WALL_Y);
  PATTERNS[roomShow("floor")](0, WALL_Y, RW, RH - WALL_Y);
  ctx.fillStyle = roomShade(WALL_Y, 26, "rgba(60, 40, 30, 0.22)", "rgba(60, 40, 30, 0)");
  ctx.fillRect(0, WALL_Y, RW, 26);
  rr(-4, WALL_Y - 10, RW + 8, 12, 3); fs("#FFFFFF", "#C9B8A6", 2.4);           // skirting board
  // window, curtains and sill
  const v = SPOT_AT.view;
  drawWindow(roomShow("view"), v.x - 52, v.y - 58, 104, 112, m.visitor);
  line([[v.x - 76, v.y - 72], [v.x + 76, v.y - 72]], "#8A5A2E", 5); line([[v.x - 76, v.y - 72], [v.x + 76, v.y - 72]], "#C98E58", 2.4);
  for (const d of [-1, 1]) {                                                     // curtains, tied back
    const outer = v.x + d * 80, inner = v.x + d * 46, tie = v.x + d * 64, top = v.y - 72, tieY = v.y + 8, bottom = v.y + 58;
    const sway = wob(1.14, d * 0.4) * 3.2 + wob(1.8, d) * 0.9;
    ctx.beginPath();
    ctx.moveTo(outer, top); ctx.lineTo(inner, top);
    ctx.quadraticCurveTo(inner + sway * 0.38, tieY - 30, tie, tieY);
    ctx.quadraticCurveTo(inner + d * 4 + sway, bottom - 18, inner + d * 8 + sway, bottom);
    ctx.lineTo(outer + sway, bottom);
    ctx.closePath(); fs("#FFB7C5", "#E07A93", 2.6);
    ctx.beginPath(); ctx.moveTo(tie + 5 * d, tieY);
    ctx.quadraticCurveTo(tie + sway, bottom - 24, tie + 2 * d + sway, bottom - 5);
    fs(null, "#FFCED8", 3);
    line([[tie - d * 3, tieY - 4], [outer, tieY - 2]], "#E07A93", 3);
  }
  rr(v.x - 70, SPOT_AT.sill.y, 140, 11, 3); fs("#FFFFFF", "#B9A48E", 2.4);
  // shelf board and its brackets
  const sh = SPOT_AT.shelf;
  for (const d of [-1, 1]) { poly([[sh.x + d * 36, sh.y + 8], [sh.x + d * 36, sh.y + 24], [sh.x + d * 24, sh.y + 8]]); fs("#B98349", "#8A5A2E", 2); }
  rr(sh.x - 56, sh.y, 112, 10, 3); fs("#C98E58", "#8A5A2E", 2.6);
}

// One placed thing, drawn at its spot (with a pop when it was just placed).
let roomPop = null;
function drawThing(spot, id, m, toy) {
  const at = SPOT_AT[spot], fn = THINGS[id];
  if (!fn) return;
  ctx.save(); ctx.translate(at.x, at.y);
  if (roomPop && roomPop.spot === spot && !S.calm) {
    const p = clamp01((time - roomPop.t) / 0.35);
    if (p < 1) { const k = Math.max(0.05, easeOutBack(p)); const [bx, by, bw, bh] = at.box; ctx.translate(bx + bw / 2, by + bh); ctx.scale(k, k); ctx.translate(-bx - bw / 2, -by - bh); }
  }
  if (spot === "shelf" || spot === "sill") {
    const shelf = pet.at?.sp === spot && m.shelf || petShelf(spot, id, 0, 0);
    ctx.translate(shelf.offset, 0); ctx.scale(shelf.sx, shelf.sy); ctx.rotate(shelf.angle);
  }
  if (spot === "hang" && m.perch) {
    ctx.rotate(m.perch * wob(3.2) * 0.09);
    if (id === "h_mobile") ctx.scale(1 - m.perch * (1 + wob(2.7)) * 0.18, 1);
  }
  if ((spot === "plant" || spot === "gpot" || spot === "gflower") && !S.calm) {
    const near = petEase(1 - Math.abs(m.x - at.x) / (m.s * 0.53 + 48)) * petEase(1 - Math.abs(m.y - at.y) / 140);
    const brush = m.gait + m.reach + m.chase + m.amt * catPulse(m.t, 0.9);
    ctx.transform(1, 0, near * brush * wob(15) * 0.13, 1, 0, 0);
  }
  // Leave the decoration targets at their original anchors. In play,
  // give the table a foreground tile and the beds enough usable surface.
  if (spot === "ktable") ctx.translate(0, -PET_TABLE_INSET * (1 - petEase(roomFit)));
  if (PET_BEDS[id] && spot !== "ghammock") bedSquash(m, id);
  if (spot === "ghammock") hammock.drop = m.sling;
  if (id === "gm_nest") fn(m.sling, m.swing);
  else if (id === "c_sun") fn(m.sunPress);
  else if (id === "kb_duck") fn(m.duck, m.dip);
  else if (id === "y_plume" || id === "gy_bubbles") fn(toy);
  else if (id === "y_mouse" || id === "gy_ball") fn(toy?.angle);
  else if (id === "y_track") fn(m.toy?.spin || 0, m.bat);
  else if (spot === "post") fn(m.postAngle);
  else if ((spot === "rug" || spot === "krug") && (m.press || m.flip > 0) && pet.at?.id === id) drawBunchedMat(fn, id, m);
  else fn();
  if (spot === "ghammock") hammock.drop = 0;
  ctx.restore();
}
function bedSquash(m, id) {
  const sink = m.support?.id === id ? m.sink : 0;
  const width = lerp(PET_BEDS[id][2], 1, petEase(roomFit));
  ctx.scale(width * (1 + sink * .3), 1 - sink);
}
// Some things are much smaller than their spot: they get a closer frame in the picker.
const PREVIEW_BOX = { s_music: [-32, -50, 66, 54], s_sunrise: [-30, -51, 60, 54], p_morning: [-40, -32, 80, 64], b_quilt: [-46, -43, 92, 46],
  y_plume: [-23, -44, 46, 48], c_sun: [-38, -31, 76, 38], m_moon: [-32, -126, 64, 132],
  kb_duck: [-31, -36, 62, 40], gy_bubbles: [-30, -42, 50, 46], gpt_berry: [-27, -62, 54, 66],
  r_small: [-40, -108, 80, 112], r_tall: [-44, -210, 88, 214], s_books: [-48, -42, 96, 46], s_jar: [-48, -46, 96, 50],
  s_trophy: [-30, -54, 60, 58], u_round: [-100, -50, 200, 100], u_stripe: [-110, -50, 220, 100], u_paw: [-100, -50, 200, 100], u_rainbow: [-104, -52, 208, 104] };
// A small picture of a thing, fitted into a square of "size" pixels around cx, cy (screen units).
function drawThingPreview(spot, id, cx, cy, size) {
  ctx.save();
  if (SWATCH[spot]) {
    const k = size / 100;
    ctx.translate(cx, cy); ctx.scale(k, k);
    if (WINDOW_SPOTS[spot]) drawWindow(id, -40, -40, 80, 80);
    else { rr(-46, -46, 92, 92, 14); ctx.save(); ctx.clip(); PATTERNS[id](-46, -46, 92, 92); ctx.restore(); rr(-46, -46, 92, 92, 14); fs(null, "#C9B8A6", 2.4); }
  } else {
    const [bx, by, bw, bh] = PREVIEW_BOX[id] || SPOT_AT[spot].box, k = size / Math.max(bw, bh);
    ctx.beginPath(); ctx.rect(cx - size * 0.78, cy - size * 0.72, size * 1.56, size * 1.3); ctx.clip();   // wide things stay in their tile
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-(bx + bw / 2), -(by + bh / 2));
    THINGS[id]();
  }
  ctx.restore();
}

/* Each room also lists:
   pieces: the spots that make its Style (wall, floor and window view; sky and ground in the Garden).
   styles: 5 matching sets, cheapest first. "put" names one existing thing for each piece, in the
     same order, so things she already owns or has placed keep working. A style is hers when she owns
     every piece (free pieces need no owning); buying it buys the pieces she does not have yet.
   decor: the other spots, in the order the names show in the row under the room in decorate mode
     (the big things first). Each spot has its own picker. */
ROOMS.push({ id: "bedroom", spots: ROOM_SPOTS, wallY: WALL_Y, base: drawRoomBase,
  pieces: ["wall", "floor", "view"],
  styles: [
    { id: "b_cozy", put: ["w_plain", "f_wood", "v_day"] },           // free
    { id: "b_rain", put: ["w_stripe", "f_tile", "v_rain"] },
    { id: "b_sunset", put: ["w_dots", "f_check", "v_sunset"] },
    { id: "b_night", put: ["w_fish", "f_carpet", "v_stars"] },
    { id: "b_spring", put: ["w_flower", "f_bamboo", "v_rainbow"] },
  ],
  decor: ["bed", "cush", "rug", "lamp", "plant", "tree", "post", "pic", "shelf", "sill", "hang", "toy", "bowl"] });

/* ---------- styles and decor spots: helpers for every room ---------- */
const styleById = id => { for (const R of ROOMS) { const st = R.styles.find(q => q.id === id); if (st) return st; } return null; };
const styleRoom = st => ROOMS.find(R => R.styles.includes(st)) || ROOMS[0];
const isPiece = spot => ROOMS.some(R => R.pieces.includes(spot));
// The style the room shows now, or null when its pieces are her own mix from before.
const styleNow = R => R.styles.find(st => R.pieces.every((sp, i) => roomPut(sp) === st.put[i])) || null;
const styleOwned = st => st.put.every(roomOwns);
const styleCost = st => st.put.reduce((sum, id) => sum + (roomOwns(id) ? 0 : roomItem(id).price), 0);   // only the pieces she lacks
// The picker groups of a room: first its Style, then each spot.
function decorList(R) {
  if (!R._decor) R._decor = [{ key: "style", style: true, spots: R.pieces }].concat(R.decor.map(d => ({ key: [].concat(d).join("_"), spots: [].concat(d) })));
  return R._decor;
}
const decorOf = spot => { const R = ROOMS[roomOfSpot(spot)]; return decorList(R).find(d => d.spots.includes(spot)) || decorList(R)[0]; };
// A small picture of a style: its wall above, its floor below, a little window with its view.
function drawStyleSwatch(st, cx, cy, size) {
  const R = styleRoom(st), k = size / 100, [wall, floor, view] = st.put;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
  rr(-46, -46, 92, 92, 14); ctx.save(); ctx.clip();
  PATTERNS[wall](-46, -46, 92, 64);
  if (R.id === "garden") { oval(-30, 18, 40, 12); fs("#B7E3A0"); oval(26, 20, 44, 13); fs("#A8DB90"); }   // the far hills
  PATTERNS[floor](-46, 18, 92, 28);
  ctx.restore();
  if (view) drawWindow(view, -2, -36, 40, 40);
  rr(-46, -46, 92, 92, 14); fs(null, "#C9B8A6", 2.4);
  ctx.restore();
}

/* ---------- her cat ----------
   A visit is a short trip from the foreground to one placed thing, a few moments
   there, then back to her person. All coordinates are in room units at paw level.
   No part of a visit belongs in the save. */
const PET_S = 236, PET_FEET = RH - 14, PET_SPOTS = [180, 132, 228], ASIDE_K = 0.45;
const PET_USES = { fir: "admire", bed: "nap", cush: "nap", ghammock: "nap", bowl: "eat", kbowl: "eat",
  toy: "bat", gtoy: "bat", post: "scratch", tree: "roost", gbench: "roost", sill: "watch", shelf: "perch", sun: "roll", rug: "mat", krug: "mat" };
// Projected size at paw level. Platforms have a fixed footprint, independent
// of their elevation on the wall. Beds store height, size and usable width scale.
const PET_TABLE_INSET = 21;
const petFloor = y => 128 + .31 * (y - 330);
const PET_BEDS = { b_box: [26, 122, 1.34], b_basket: [20, 124, 1.23], b_round: [14, 124, 1.18],
  b_cave: [3, 120, 1.26], b_cloud: [18, 124, 1.17], b_quilt: [22, 124, 1.2], c_round: [9, 138, 1.42],
  c_heart: [8, 138, 1.42], c_star: [9, 138, 1.32], c_bean: [12, 138, 1.27],
  c_sun: [11, 138, 1.37], gm_nest: [37, 140, 1],
  gm_rope: [37, 140, 1], gm_stripe: [37, 140, 1], gm_rainbow: [37, 140, 1] };
function petSpots(spots = []) {
  const room = curRoom();
  spots.length = 0;
  for (const sp of room.spots)
    if ((PET_USES[sp] || PET_VIEWS[sp]) && (sp === "sill" || sp === "shelf" || sp === "kshelf" || roomShow(sp))) spots.push(sp);
  if (room.id === "bedroom" && roomShow("view") !== "v_rain") spots.push("sun");
  if (xmasYear) spots.push("fir");
  return spots;
}
function petNight() {
  const hour = new Date().getHours();
  return hour >= 21 || hour < 6;
}
const petDelay = (first = false) => time + (first ? 3 + Math.random() * 3 : 10 + Math.random() * 8);
const petEase = t => { const f = clamp01(t); return f * f * (3 - 2 * f); };
let pet = null, roomFx = [], strokeAt = null;
function petHome(spot = 0) {
  const to = { x: PET_SPOTS[spot], feet: PET_FEET, k: petFloor(PET_FEET) / PET_S, face: 1, spot };
  // Score the actual furniture footprints only when choosing a destination.
  // Tall props count less than small usable items. Her tail needs its own lane.
  const obstacles = [];
  for (const sp of curRoom().spots) {
    const at = SPOT_AT[sp], id = roomShow(sp);
    if (!id || at.layer !== 2) continue;
    const [x, y, w, h] = boxFor(sp, id);
    const importance = !at.depth ? 0.35 : PET_USES[sp] ? 4 : 1;
    obstacles.push({ box: [at.x + x, at.y + y, w, h], weight: importance / (w * h) });
  }
  if (!obstacles.length) return to;
  if (xmasYear) {
    const box = firRect(firSite(curRoom()));
    obstacles.push({ box, weight: 2 / (box[2] * box[3]) });
  }
  const kitchen = curRoom().id === "kitchen" && roomShow("ktable");
  const garden = curRoom().id === "garden" && roomShow("ghammock");
  let best = Infinity, home;
  for (const feet of [406, 426]) {
    const s = petFloor(feet), k = s / PET_S;
    for (let x = 66; x <= 294; x += 6) for (const face of [1, -1]) {
      if (Math.min(x, RW - x) < s * 0.36) continue;
      // Leave a walkable lane on the same side as the first step.
      if (kitchen && (x > 72 || feet < 426)) continue;
      if (garden && x < 198) continue;
      const edge = x - face * 0.52 * s;
      if (edge < 3 || edge > RW - 3) continue;
      const body = [x - s * 0.35, feet - s * 0.9, s * 0.7, s * 0.92];
      const tail = [Math.min(edge, x - face * 0.35 * s), feet - s * 0.56, 0.17 * s, s * 0.56];
      let score = Math.abs(x - 180) * 0.001 + (feet - 406) * .012;
      for (const o of obstacles) {
        const [left, y, w, h] = o.box;
        const gap = [left - 10, y, w + 20, h];
        score += o.weight * (overlap(body, o.box) + 0.7 * overlap(tail, o.box) + 0.12 * overlap(body, gap));
      }
      if (score < best) { best = score; home = { x, feet, k, face }; }
    }
  }
  return home;
}
function petSeat(sp) {
  if (sp === "fir") {
    const site = firSite(curRoom()), face = site.x < RW / 2 ? -1 : 1;
    let x = site.x - face * 92, feet = Math.min(site.y + 48, 411);
    if (curRoom().id === "garden") { x = Math.max(200, x); feet = 410; }
    if (curRoom().id === "kitchen" && roomShow("ktable")) feet = 428;
    return { sp, pose: PET_USES.fir, x, feet, k: petFloor(feet) / PET_S, face };
  }
  if (sp === "sun") return { sp, pose: "roll", x: BEAM_X, feet: BEAM_Y + 19, k: petFloor(BEAM_Y + 19) / PET_S, face: 1 };
  const at = SPOT_AT[sp], id = roomShow(sp), pose = PET_USES[sp];
  const seat = (dx, dy, size, face = 1) => ({ sp, id, pose, x: at.x + dx, feet: at.y + dy, k: size / PET_S, face });
  switch (pose) {
    case "nap": {
      const [height, size] = PET_BEDS[id];
      return seat(sp === "cush" ? 13 : 2, -height, size, sp === "ghammock" ? -1 : 1);
    }
    case "eat": {
      const twin = id === "d_double" || id === "kb_twin" || id === "kb_stand";
      const food = twin ? -15 : petWater(id) ? -12 : 0;
      const dy = -6;
      return seat(food - (sp === "kbowl" ? 34 : 45), dy, petFloor(at.y + dy));
    }
    case "bat": return seat(59, 424 - at.y, petFloor(424), -1);
    case "roost":
      if (sp === "gbench") return seat(0, id === "gn_iron" ? -32 : -30, 118);
      // The tall tree's lower step clears both the brim and the dangling toy.
      return seat(id === "r_tall" ? -17 : -12, id === "r_small" ? -100 : id === "r_tall" ? -112 : -120, 106, -1);
    case "scratch": return seat(7 + 46, PET_POST_FEET, 106, -1);
    case "watch": return seat(id ? -45 : -24, -2, 118);
    case "perch": return seat(id ? 26 : 6, -2, 116, -1);
    case "mat": return sp === "krug" ? seat(22, -10, petFloor(318)) : seat(-16, 3, petFloor(at.y + 3));
  }
}
function newPet() {
  const home = petHome();
  return { room: curRoom(), spot: 0, x: home.x, fy: home.feet, k: home.k, face: home.face, pose: "sit", wake: 1,
    at: null, move: null, aside: false, homeAt: Infinity, since: time, stop: -9, stretch: -9,
    until: petDelay(true), last: "", life: beanLife("room"), visits: {}, frequency: {}, previous: "", outings: 0, blinkAt: Infinity, swishAt: Infinity,
    neck: {}, follow: catFollow(), tailAt: -9, ear: 1, pawSide: 1, paw: 0, rest: 1, sleep: 0, smile: 0, hop: 0, clock: 0, energy: S.calm ? 0 : 1, purred: -9, earAt: Infinity,
    lookAt: Infinity, loafAt: Infinity, yawnAt: Infinity,
    perk: -9, happy: -9, purrAt: -9, meowAt: -9, tapT: -9, rub: 0, feather: null, proud: -9 };
}
// The part of the room she covers, in room units, standing on x, feet at size k (her tail is left out:
// it curls toward the room's edge).
const catRect = (x, feet, k) => { const s = PET_S * k; return [x - s * 0.3, feet - s * 0.98, s * 0.6, s * 0.98]; };
const overlap = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
const spotRect = spot => { const at = SPOT_AT[spot], [bx, by, bw, bh] = at.box; return [at.x + bx, at.y + by, bw, bh]; };
// Where she sits while decorating: the front corner that covers no spot (the right one first), or else
// the place along the front, then the back, that covers the least.
function petAside(R) {
  const s = PET_S * ASIDE_K, feet = RH - 10, side = s * 0.3 + 4, list = [];
  for (const f of [feet, R.wallY + 60]) {
    list.push({ x: RW - side, feet: f, face: -1 }, { x: side, feet: f, face: 1 });
    for (let x = RW - side - 30; x > side; x -= 30) list.push({ x, feet: f, face: x > RW / 2 ? -1 : 1 });
  }
  const spots = R.spots.filter(sp => SPOT_AT[sp].layer > 0);
  let best = null;
  for (const c of list) {
    c.cover = spots.reduce((sum, sp) => sum + overlap(catRect(c.x, c.feet, ASIDE_K), spotRect(sp)), 0);
    if (!best || c.cover < best.cover) best = c;
    if (!c.cover) break;
  }
  return Object.assign({ k: ASIDE_K }, best);
}
// Keep the last activity attached until its weight reaches zero, including
// when a second invitation arrives halfway through getting up.
const PET_BLEND = 0.36, PET_TURN = 0.46, PET_RISE = 0.48, PET_SIT = 0.50, PET_YAWN = 2.1;
function petSit(p) {
  if (p.pose === "sit") return;
  if (p.pose === "nap" && !S.calm && p.wake < 0.3) p.stretch = time;
  p.pose = "sit"; p.stop = time;
}
function petArrive(p, to, elapsed = 0) {
  p.x = to.x; p.fy = to.feet; p.k = to.k; p.face = to.face;
  p.spot = to.spot || 0; p.at = to.sp ? to : null;
  p.pose = to.pose || "sit"; p.since = time - elapsed; p.stop = p.pose === "sit" ? -9 : Infinity;
  p.homeAt = p.at ? p.since + (p.pose === "nap" ? 7.5 : 5.8) : Infinity;
  if (to.catchToy) {
    p.proud = p.clock - elapsed;
    p.homeAt = p.since + 3.2;
  }
  p.move = null;
}
// Both directions use the same takeoff mark. In Calm motion she watches
// the window from the floor instead of climbing the wall.
function petFoot(sp) {
  const mark = (x, feet, face) => ({ x, feet, k: petFloor(feet) / PET_S, face });
  if (sp === "tree") return mark(237, 372, 1);
  if (sp === "gbench") return mark(206, 413, -1);
  if (sp === "shelf") return mark(159, 342, -1);
  if (sp === "sill") return roomShow("bed") ? mark(180, 359, 1) : mark(188, 336, 1);
  if (sp === "bed") return mark(199, 372, 1);
  if (sp === "ghammock") return mark(199, 419, -1);
}
function petGo(p, to) {
  const m = p.move;
  // Observation choices belong to the activity scheduler. Put the approach
  // on dry ground and use the same projection as the rest of the floor.
  if (to?.pose === "observe") {
    const pond = p.room.id === "garden" && roomShow("gpond");
    if (pond && to.sp === "gpond") { to.x = 282; to.feet = 409; }
    if (pond && to.sp === "gbird") to.feet = 313;
    to.k = petFloor(to.feet) / PET_S;
  }
  if (S.calm) {
    // Resolve to a single supported pose, even halfway through a jump.
    if (!to || to.catchToy) to = m ? petHome() : { x: p.x, feet: p.fy, k: p.k, face: p.face };
    if (to.sp === "bed" || to.sp === "ghammock") to = { ...to, ground: true };
    else if (petFoot(to.sp)) to = { ...to, ...petFoot(to.sp), ground: true, pose: "watch" };
    petArrive(p, to);
    p.sleep = p.pose === "nap" ? 1 : 0; p.wake = 1 - p.sleep;
    p.paw = p.hop = p.smile = 0;
    return;
  }
  if (m) {
    // The latest request wins. Finish a pivot or a flight, but coast to
    // a stop on the current path if we have a paw on the ground.
    m.redirect = to;
    // Before the first step the root hasn't moved. Run the same stance
    // tracks backwards, so each loaded foot lifts only when it folds.
    if (m.paws && m.t < 0 && m.gait > 0 && !m.turn) m.gather ??= m.t;
    if (!m.jump && m.t >= 0 && m.t < m.travel && m.brake == null) m.brake = 0;
    return;
  }
  if (!to) {
    petSit(p);
    p.homeAt = time + 3.5;
    return;
  }
  if (p.at && p.at.sp === to.sp && p.at.id === to.id && p.pose === to.pose) return;
  petSit(p);
  p.homeAt = Infinity;
  const foot = petFoot(to.sp);
  // Calm naps are already on the support. If motion resumes there,
  // leave by the same hop, unlike a ground-level Calm window visit.
  const down = p.at && (!p.at.ground || p.at.pose === "nap") && petFoot(p.at.sp);
  let jump = false, next = null;
  if (down && p.at.sp !== to.sp) {
    next = to; to = down; to.face *= -1; jump = true;
  } else if (foot && !(p.at && p.at.sp === to.sp && !p.at.ground)) {
    if (p.x === foot.x && p.fy === foot.feet && p.k === foot.k) jump = true;
    else { next = to; to = foot; }
  }
  // Include depth in stride length. A walk straight towards the viewer
  // still needs footfalls even if both floor marks share an x coordinate.
  const dx = to.x - p.x, dy = to.feet - p.fy, ds = PET_S * (to.k - p.k);
  const distance = Math.hypot(dx, dy, ds * 0.78);
  const face = to.catchToy || Math.abs(dx) < 8 ? to.face : Math.sign(dx);
  const turn = p.face !== face ? PET_TURN : 0;
  const tuck = time >= p.loafAt && time < p.loafAt + 5 ? p.rest * PET_BLEND : 0;
  const wait = Math.max(tuck, p.stretch + 1.35 - time, p.stop + PET_BLEND - time);
  const pounce = !!to.catchToy;
  if (pounce) jump = true;
  const launch = pounce ? 0.58 : 0.32;
  const support = jump && !pounce ? (down ? p.at : to) : null;
  const air = pounce ? 0.44 : support?.sp === "bed" ? .50 : jump ? (Math.abs(dy) > 90 ? 0.74 : 0.62) : 0;
  if (p.life.reaction) petReleaseCue(p, true);
  const trip = p.move = { to, next, jump, air, launch, pounce, support, face, from: p.face, origin: p.at, x: p.x, feet: p.fy, k: p.k,
    t: -wait - turn, turn, distance, phase: 0, gait: 0, flight: 0 };
  if (pounce) {
    // A release during anticipation must still have a floor to land on.
    to.x = p.x; to.feet = p.fy; to.k = p.k;
    petAimPounce(trip, p.feather);
  }
  if (jump) trip.travel = launch + air + (pounce ? .76 : .54);
  else if (distance) {
    // A single cadence clock along a rounded corner. Tabulate arc length
    // once on departure. The same curve is sampled by feet, root and hat.
    const kitchen = p.room.id === "kitchen" && roomShow("ktable");
    const back = Math.min(p.fy, to.feet) < 365;
    let cx, cy;
    const pond = p.room.id === "garden" && roomShow("gpond") && back && Math.max(p.fy, to.feet) > 385;
    if (pond) {
      // Two rounded turns share a vertical tangent on the dry bank.
      // A single bend cuts through the lilies from the seasonal floor mark.
      cx = 303; cy = SPOT_AT.gpond.y;
    } else if (kitchen && back && Math.max(p.fy, to.feet) > 390) {
      const frontX = p.fy > to.feet ? p.x : to.x;
      // The mat has two exits. A direct invitation from the bowls takes
      // the short right-hand one without revisiting the left corner.
      cx = frontX < 172 ? (dy > 0 ? 74 : 62) : 302;
      cy = Math.min(p.fy, to.feet, 315);
    } else if (kitchen && !back && Math.min(p.fy, to.feet) < 426 && Math.abs(dx) > 58) {
      cx = lerp(p.x, to.x, p.fy < to.feet ? .06 : .94);
      cy = 428;
    } else if (p.room.id === "bedroom" && back && Math.abs(dx) > 55 &&
        (roomShow("post") || roomShow("bed"))) {
      cx = lerp(p.x, to.x, p.fy < to.feet ? .15 : .85);
      cy = Math.max(373, (p.fy + to.feet) / 2);
    }
    if (cx != null) {
      const path = trip.path = [{ x: p.x, y: p.fy, k: p.k, length: 0 }];
      for (let i = 1; i <= 24; i++) {
        const u = i / 24, v = 1 - u;
        const curve = (a, b, c) => v*v*v*a + 3*u*v*b + u*u*u*c;
        const h = 2 * Math.min(u, v);
        const x = pond ? lerp(u < .5 ? p.x : to.x, cx, 1 - (1 - h) ** 3) : curve(p.x, cx, to.x);
        const y = pond ? lerp(u < .5 ? p.fy : to.feet, cy, h ** 3) : curve(p.fy, cy, to.feet);
        const k = pond ? petFloor(y) / PET_S : curve(p.k, petFloor(cy) / PET_S, to.k);
        const prev = path[i - 1], step = Math.hypot(x - prev.x, y - prev.y, .78 * PET_S * (k - prev.k));
        // Bring both tracks under the chest before turning up the bank.
        const profile = petEase(((x - prev.x) * face / step - .12) / .58);
        const side = pond ? profile * petEase((291 - x) / 28) : profile;
        prev.side = side;
        path.push({ x, y, k, length: prev.length + step, side });
      }
      trip.distance = path.at(-1).length;
    }
    // Integrate distance / projected stride, then run the clock in strides.
    // The inverse below makes even a shrinking cat keep a steady cadence.
    const dk = to.k - p.k;
    trip.length = trip.distance / (0.40 * PET_S);
    trip.cycles = trip.length * (dk ? Math.log1p(dk / p.k) / dk : 1 / p.k);
    // Vary consecutive trips without depending on frame rate or gameplay RNG.
    p.walks = (p.walks || 0) + 1;
    trip.rate = 1.25 * (1 + Math.max(-0.04, Math.min(0.04, 0.05 * Math.sin((p.walks - 1) * 2.4))));
    trip.trot = !!(to.chase || (to.pose === "bat" && distance > 85));
    if (trip.trot) trip.rate = 2;
    const cruise = trip.cycles / trip.rate;
    trip.ramp = Math.min(trip.trot ? .18 : .24, cruise);
    trip.travel = cruise + trip.ramp;
    trip.side = petEase((Math.abs(dx) / distance - 0.12) / 0.58);
    trip.bedroom = p.room.id === "bedroom" && !!(roomShow("post") || roomShow("bed"));
    trip.kitchen = !!kitchen;
    trip.bank = Math.min(p.fy, to.feet) < 365 && Math.max(p.fy, to.feet) > 390 ?
      ((p.fy > to.feet ? p.x : to.x) < 172 ? -1 : 1) : 0;
    trip.pond = p.room.id === "garden" && !!roomShow("gpond");
    trip.paws = [{}, {}, {}, {}];
    // Turn and rise share the weight shift, with a little longer to pivot.
    trip.prep = turn ? .55 : PET_RISE;
    trip.t = -wait - trip.prep;
    if (trip.path) trip.side = trip.path[0].side;
  } else trip.travel = 0;
  trip.end = trip.travel + (trip.paws ? PET_SIT : 0);
  trip.dur = trip.end + (face !== to.face ? PET_TURN : 0);
}

// Integral of smoothstep velocity. The two ramps together cost one ramp
// of distance. Mirror the integral for braking, including very short trips.
function petRamp(age, r) {
  const u = clamp01(age / r);
  return r * u ** 3 * (1 - .5 * u);
}
function petCycles(m, t) {
  const r = m.ramp;
  if (t < r) return m.rate * petRamp(t, r);
  if (t > m.travel - r) return m.cycles - m.rate * petRamp(m.travel - t, r);
  return m.rate * (t - r / 2);
}
function petProgress(m, cycle, out) {
  const dk = m.to.k - m.k;
  const f = clamp01(dk ? m.k * Math.expm1(cycle * dk / m.length) / dk : cycle / m.cycles);
  if (!out) return f;
  if (!m.path) {
    out.x = lerp(m.x, m.to.x, f); out.y = lerp(m.feet, m.to.feet, f);
    out.k = lerp(m.k, m.to.k, f); out.side = m.side;
  } else {
    const dist = m.distance * f;
    let i = 1;
    while (i < m.path.length - 1 && m.path[i].length < dist) i++;
    const a = m.path[i-1], b = m.path[i], u = (dist - a.length) / (b.length - a.length);
    out.x = lerp(a.x, b.x, u); out.y = lerp(a.y, b.y, u);
    out.k = lerp(a.k, b.k, u); out.side = lerp(a.side, b.side, u);
  }
  return out;
}

// Storage order LF, RF, LH, RH. Each stance owns one world-space print.
// Only the swing interpolates between prints. Clamp the last mid-stance
// to the destination so the last step shortens before the feet gather.
const PET_TROT = [.5, 0, 0, .5];
const PET_CONTACTS = [0.25, 0.75, 0, 0.5], PET_DUTY = 0.62;
function petTracks(p, m, cycle) {
  m.phase = cycle * 2 * Math.PI;
  for (let i = 0; i < 4; i++) {
    const foot = m.paws[i], rear = i >= 2, d = i % 2 ? 1 : -1;
    const duty = m.trot ? .45 : PET_DUTY;
    const offset = cycle - (m.trot ? PET_TROT : PET_CONTACTS)[i] + 1e-10, phase = offset - Math.floor(offset);
    const swing = clamp01((phase - duty) / (1 - duty));
    const mid = cycle - phase + duty / 2;
    const near = d === 1, u = petEase(swing);
    // A stance remembers its own tangent. Only an airborne foot can
    // change tracks, even as the chest turns around a table corner.
    const a = petProgress(m, mid, m.printA ||= {});
    const b = petProgress(m, mid + 1, m.printB ||= {});
    const k = lerp(a.k, b.k, u), unit = PET_S / 100;
    // Each print owns its bearing, even when the body is already
    // turning. Shorten the projected stride along the narrow dry lanes.
    const spread = (rear ? -1 : 1) * (near ? 24 : 13);
    // Choose a lane at mid-stance, before interpolation. In particular
    // the back paw cannot switch banks halfway through its swing.
    const print = pt => {
      const half = (spread * pt.side + d * lerp(10, 1, pt.side)) * unit * pt.k * m.face;
      const depth = rear ? near ? lerp(21,5,pt.side) : 29 : near ? 5 : lerp(8,25,petEase(pt.side*1.36));
      let x = Math.max(17, Math.min(RW - 17, pt.x + half)), y = pt.y - depth * unit * pt.k;
      if (m.bedroom && (x < 127 || x > 181)) y = Math.max(334, y);
      if (m.kitchen) {
        if (pt.y <= 344) y = Math.min(332, y);
        else if (m.bank && pt.y < 408) x = m.bank < 0 ? Math.min(105, x) : Math.max(238, x);
        else if (pt.y > 390) y = Math.max(407, y);
      }
      if (m.pond) {
        if (pt.y < 335) y = Math.min(332, y);
        else if (pt.y < 389) x = Math.max(287, x);
        else y = Math.max(391, y);
      }
      pt.wx = x; pt.wy = y;
    };
    print(a); print(b);
    const lift = Math.sin(Math.PI * swing) ** 2 * petEase((m.cycles - cycle) / 0.20);
    // Round the corner along the outside of the bank instead of
    // cutting the chord through the pond or under the table.
    const bank = m.pond ? 287 : m.kitchen && m.bank ? (m.bank > 0 ? 238 : 105) : 0;
    const front = m.pond ? 389 : 406;
    const lane = pt => bank === 105 ? pt.wx <= bank : pt.wx >= bank;
    let ux = u, uy = u;
    if (m.bedroom && Math.min(a.wy,b.wy) < 334 && (Math.min(a.wx,b.wx) < 127 || Math.max(a.wx,b.wx) > 181)) {
      ux = petEase(2*swing - +(a.wy < 334)); uy = petEase(2*swing - +(b.wy < 334));
    }
    if (bank && lane(a) !== lane(b)) {
      const cross = lane(a) ? a : b, flat = lane(a) ? b : a;
      if (flat.wy >= front && cross.wy < front || flat.wy <= 332 && cross.wy > 332) {
        ux = petEase(2 * swing - +lane(a)); uy = petEase(2 * swing - +lane(b));
      }
    }
    foot.wx = lerp(a.wx, b.wx, ux);
    const height = (m.trot ? 9 : rear ? 5.8 : 7) * unit * k;
    const floor = m.pond ? 389 : m.kitchen ? 406 : m.bedroom ? 333 : 0;
    const y = lerp(a.wy,b.wy,uy);
    const free = m.bedroom ? foot.wx >= 127 && foot.wx <= 181 : bank && (bank === 105 ? foot.wx <= bank : foot.wx >= bank);
    const clearance = !free && y >= floor ? Math.max(1, y - floor) : height;
    foot.wy = y - lift * Math.min(clearance,height);
    foot.swing = swing;
    foot.scale = k / p.k;
    foot.lift = lift;
    // A short unweighted step into and out of the walking stance.
    // Forefeet brace first and stay down as the hindquarters fold.
    // Gather in sequence during the stationary sit. Leave every loaded
    // world-space print untouched until the travel clock has stopped.
    const gather = m.t > m.travel || m.brake > .25;
    const fold = m.brake > .25 ? (m.brake - .25) / .32 : (m.t - m.travel) / PET_SIT;
    const lead = gather ? rear === near : rear !== near;
    foot.unfold = gather ? 1 - petEase((fold - (lead ? 0 : .41)) / .59) :
      petEase((m.t + .32 - (lead ? 0 : .10)) / (rear || m.turn ? .22 : .17));
    foot.flat = catPulse(phase, 0.19);
  }
}
// Only adopt reachable marks. Retain the last dry print if she loses
// sight of the feather, but never claim a catch up on the wall.
function petAimPounce(m, f) {
  if (!f || f.y < 308 || f.y > RH - 8) return false;
  const feet = Math.min(RH - 8, f.y + 11), size = petFloor(feet);
  const x = Math.max(size * .34, Math.min(RW - size * .34, f.x - m.face * size * .38));
  const reach = (f.x - x) * m.face / size;
  if (reach < .13 || reach > .46 || Math.hypot(x - m.x, feet - m.feet) > 108) return false;
  if (curRoom().id === "garden" && roomShow("gpond") && feet < 399 && feet > 333 && x < 287 ||
      curRoom().id === "kitchen" && roomShow("ktable") && feet < 405 && feet > 334 && x > 106 && x < 237) return false;
  m.to.x = x; m.to.feet = feet; m.to.k = size / PET_S;
  return true;
}
function petStep(p, dt) {
  const m = p.move, to = m.to, braking = m.brake != null;
  // Integrate the smoothstep brake over this interval, including
  // the fraction of a frame that crosses its end.
  if (braking) {
    const travel = t => { const u = clamp01(t / 0.25); return 0.25 * (u - u ** 3 + u ** 4 / 2); };
    m.t += travel(m.brake + dt) - travel(m.brake);
    m.brake += dt;
  } else if (m.gather) {
    m.t -= dt;
    if (m.t <= -PET_RISE + .16) {
      p.face = m.face;
      p.move = null; petGo(p, m.redirect);
      if (p.move) petStep(p, -PET_RISE + .16 - m.t);
      return;
    }
  } else m.t += dt;
  // Snap numerical residue at authored boundaries, never the stride.
  if (Math.abs(m.t) < 1e-9) m.t = 0;
  if (Math.abs(m.t - m.travel) < 1e-9) m.t = m.travel;
  // A redirect brakes the clock first. Fold only once the root has stopped.
  const coast = braking ? 1 - petEase((m.brake - 0.25) / 0.32) : 1;
  if (braking) m.t = Math.min(m.travel, m.t);
  const prep = m.prep || m.turn;
  const age = m.t + prep;
  if (m.turn && age < PET_TURN) p.face = lerp(m.from, m.face, petEase((age - .12) / (PET_TURN - .12)));
  if (m.t < (m.paws ? -PET_RISE + .16 : 0)) {
    if (m.redirect !== undefined && age <= 0) {
      p.move = null; petGo(p, m.redirect);
    }
    return;
  }
  if (m.redirect !== undefined && !braking && !m.gather && m.t >= 0 && m.t <= dt) {
    if (m.paws) m.brake = 0;
    else { p.face = m.face; p.move = null; petGo(p, m.redirect); return; }
  }
  const u = m.jump ? clamp01((m.t - m.launch) / m.air) : 0;
  if (m.pounce && !m.committed) {
    const f = p.feather, reachable = petAimPounce(m, f);
    if (m.t >= m.launch - 1e-9) {
      m.committed = true;
      if (reachable) m.target = { x: f.x, y: f.y, feather: f };
    }
  }
  const cycle = m.paws ? petCycles(m, m.t) : 0;
  const f = m.jump ? catSine(u) : m.paws ? petProgress(m, cycle) : 1;
  if (!m.turn || age >= PET_TURN) p.face = lerp(m.face, to.face, petEase((m.t - m.end - 0.12) / (PET_TURN - 0.12)));
  if (f > 0) p.at = null;
  p.x = lerp(m.x, to.x, f); p.k = lerp(m.k, to.k, f);
  p.fy = lerp(m.feet, to.feet, f);
  if (m.jump) {
    m.flight = 4 * u * (1 - u);
    if (m.target && !m.hit && m.t >= m.launch + m.air - 1e-9) {
      m.hit = true;
      const feather = m.target.feather;
      if (p.feather === feather) {
        feather.caught = true;
        feather.hitAt = p.clock - (m.t - m.launch - m.air);
      }
    }
    // A single parabola. The two square roots give the exact takeoff
    // and landing speeds for unequal heights without easing at contact.
    const apex = Math.min(m.feet, to.feet) - (m.pounce ? 23 : m.air > 0.7 ? 15 : 34);
    const height = lerp(-Math.sqrt(m.feet - apex), Math.sqrt(to.feet - apex), u);
    p.fy = apex + height * height;
  } else if (m.paws) {
    if (m.path) {
      const pos = petProgress(m, cycle, m.pos ||= {});
      p.x = pos.x; p.fy = pos.y; p.k = pos.k; m.side = pos.side;
    }
    m.gait = coast * petBeat(m.t, -PET_RISE + 0.16, 0, m.travel + 0.10, m.end);
    petTracks(p, m, cycle);
  }
  if (m.t >= m.dur - 1e-9 || !coast) {
    const elapsed = braking ? Math.max(0, m.brake - 0.57) : Math.max(0, m.t - m.dur);
    if (m.jump) p.landedAt = p.clock - (m.t - m.launch - m.air);
    if (m.t >= m.dur - 1e-9) petArrive(p, m.redirect === undefined ? to : { ...to, pose: "sit" }, elapsed);
    else p.move = null;
    if (m.redirect !== undefined) petGo(p, m.redirect);
    else if (m.next) petGo(p, m.next);
    else if (!p.at && !p.aside) p.until = Math.max(time + 1.2, p.until);
    // Carry the unused part of the frame into the next leg of the trip.
    if (elapsed && p.move) petStep(p, elapsed);
  }
}
// Decorate on: she goes aside. Done: back to the foreground.
function petPlace(p) {
  const aside = decorating && screen === "room";
  if (aside === p.aside) return;
  p.aside = aside; p.until = petDelay();
  petGo(p, aside ? petAside(curRoom()) : petHome());
}
// These are places to *look from*. Keep feet on the floor beside the pond
// or below the shelf. Only petFoot decides which destinations need a jump.
const PET_VIEWS = {
  kview: [116, 326, 1], kcounter: [255, 321, -1], kshelf: [225, 335, 1],
  gpond: [298, 380, -1], gbird: [251, 323, 1],
};
function petDestination(sp) {
  if (!PET_VIEWS[sp]) return petSeat(sp);
  const [x, feet, face] = PET_VIEWS[sp];
  return { sp, x, feet, face, k: 123 / PET_S, id: roomShow(sp), ground: true, pose: "observe" };
}

// One choice per invitation. Carry it on the destination through redirects
// and intermediate landings. All durations start at arrival, never departure.
function petPlan(to, b, rest) {
  const u = b.random(), sp = to.sp;
  let duration = 4.2 + u * 1.5;
  if (to.pose === "nap") {
    const settle = sp === "cush" ? 1.62 : sp === "bed" ? 1.26 : .64;
    duration = settle + .85 + 5.4 + 3 * u + .7 + (petNight() ? 8 : 0);
    return { duration, settle };
  }
  if (to.pose === "bat") {
    const loose = to.id === "gy_ball" || to.id === "y_yarn" || to.id === "y_mouse";
    // A loose toy stays where the paw left it. If it's already far
    // out, hook it back instead of driving it through the next prop.
    const origin = loose && rest?.id === to.id ? rest.offset : 0;
    const distance = loose ? (origin > 17 ? 6 * u : Math.min(36, origin + 12 + u * 24)) : 0;
    const outcome = !loose ? (petSpringToy(to.id) ? "spring" : "inspect") :
      distance < 17 ? "leave" : distance < 28 ? "chase" : "pounce";
    return { origin, distance, outcome, duration: (outcome === "leave" ? 3.3 : 4.5) + b.random() };
  }
  if (to.pose === "scratch") duration = u < .55 ? 3.42 : 5.8;
  if (to.pose === "watch" || to.pose === "admire") duration = 5.55 + u;
  if (to.pose === "eat") duration = 5.15 + .6 * u;
  if (to.pose === "mat") {
    const floor = sp === "floor", pulls = floor ? 3 : u < .75 ? 6 : 0;
    const rollAt = pulls ? PET_MAT_START + pulls * PET_RAKE + 1.05 : 0;
    const hold = !floor && u >= .48 ? 1.55 + .78 * b.random() : 0;
    return { pulls, rollAt, hold, duration: rollAt + (hold ? hold + 2.42 : .26) };
  }
  if (to.pose === "roll") {
    const hold = (sp === "sun" ? 2.55 : 1.55) + u * .78;
    return { hold, duration: hold + 2.42 };
  }
  return { duration };
}
function petVisit(sp, invited = true) {
  if (decorating || overlay || !petSpots().includes(sp)) return;
  const p = pet, b = p.life, to = petDestination(sp);
  to.invited = invited;
  to.plan = petPlan(to, b, p.looseToy);
  p.nextVisit = null;
  p.previous = p.last; p.last = sp;
  p.visits[sp] = b.now + 18;
  p.frequency[sp] = (p.frequency[sp] || 0) + 1;
  p.outings++;
  p.until = time;
  petReleaseCue(p);
  petGo(p, to);
}
function petIdle(p, nearby = false) {
  const spots = petSpots(), b = p.life;
  // A bare floor is already under her feet. No trip, shop item or saved
  // destination. Give a new kitten a chance to stretch on her first pause.
  if (!nearby && !S.calm && !p.at && p.pose === "sit" && b.now >= (p.floorAgain || 0) &&
      !roomPut("rug") && !roomPut("krug") && !S.room.own.some(id => {
        const sp = roomItem(id)?.spot;
        return sp === "rug" || sp === "krug";
      }) && b.random() < (p.floorAgain == null ? .38 : .18)) {
    p.floorAgain = b.now + 48;
    petArrive(p, { sp: "floor", pose: "mat", x: p.x, feet: p.fy, k: p.k, face: p.face, spot: p.spot });
    return;
  }
  if (spots.length && !S.calm) {
    const favourite = b.mood === "sleepy" ? "nap" : b.mood === "curious" ? "observe" :
      b.mood === "relaxed" || b.mood === "affectionate" ? "roll" : "bat";
    let total = 0, chosen;
    for (const sp of spots) {
      if (b.now < p.visits[sp] || (spots.length > 1 && sp === p.last)) continue;
      if (nearby) {
        const to = petDestination(sp);
        if (petFoot(sp) || Math.hypot(to.x - p.x, to.feet - p.fy) > 128) continue;
      }
      const kind = PET_USES[sp] || "observe";
      const familiar = kind === (PET_USES[p.last] || "observe");
      const quiet = kind === "nap" || kind === "roll" || kind === "roost";
      const weight = (petNight() ? quiet ? 1.8 : kind === "bat" ? .5 : 1 : 1) * (kind === favourite ? 2 : 1) * (sp === p.previous ? .14 : 1) *
        (familiar ? .6 : 1) / (1 + 3 * (p.frequency[sp] || 0)) ** 2;
      total += weight;
      if (b.random() * total < weight) chosen = sp;
    }
    if (chosen && nearby) {
      p.nextVisit = petDestination(chosen);
      p.homeAt = time + .45;
      p.chain = false;
    } else if (chosen) petVisit(chosen, false);
    else if (nearby) petGo(p, petHome());
    else p.until = time + 3;
    return;
  }
  // In calm motion she stays put until invited. With no usable things,
  // keep her old naps and strolls between the three big floor spots.
  p.until = time + 15 + Math.random() * 15;
  if (p.pose === "nap") petSit(p);
  else if (!S.calm && Math.random() < 0.4) {
    p.pose = "nap"; p.since = time; p.stop = Infinity; p.until = time + 12 + Math.random() * 10;
  } else if (!S.calm && Math.random() < 0.6) {
    const to = petHome((p.spot + 1 + Math.floor(Math.random() * 2)) % 3);
    to.face = Math.sign(to.x - p.x) || 1;
    petGo(p, to);
  }
}
// Sample the traveling head mount analytically between updates. Use the
// trip clock before petStep retires it, including the fraction past landing.
function petTurnFollow(p, dt) {
  const q = p.follow;
  const paused = S.calm || overlay || document.hidden || !(dt > 0) || dt > .051;
  if (paused ||
      q.hero !== S.hero || q.hatId !== S.hat || q.neckId !== S.neck || q.room !== p.room) {
    resetFollow(q);
    q.hero = S.hero; q.hatId = S.hat; q.neckId = S.neck; q.room = p.room;
    if (paused) return;
  }
  const m = p.move;
  q.active = true;
  q.remainder += dt;
  while (q.remainder >= CAT_DT - 1e-10) {
    q.remainder -= CAT_DT;
    const now = time - q.remainder, tap = now - p.tapT;
    const target = SPOT_AT[p.target];
    const glance = target ? Math.sign(target.x - p.x) * petBeat(now - p.lookAt, 0, .35, 1.8, 2.5) : 0;
    let turn = -glance, x = p.x, y = p.fy;
    let nod = p.hop * (2.25 * (catPulse(tap, .13) + .6 * catPulse(tap - .45, .14)) - 6.9 * catArc(tap - .13, .32));
    if (m) {
      const age = m.t + (m.gather ? -1 : 1) * (dt - q.remainder);
      const start = age + (m.prep || m.turn);
      const aim = lerp(m.face * petEase((start - .08) / .16), m.to.face, petEase((age - m.end - .08) / .18));
      turn = -aim * (1 - petEase((age - m.dur + .20) / .20));
      if (m.jump) {
        const u = clamp01((age - m.launch) / m.air), land = age - m.launch - m.air;
        const apex = Math.min(m.feet, m.to.feet) - (m.pounce ? 23 : m.air > .7 ? 15 : 34);
        y = apex + lerp(-Math.sqrt(m.feet - apex), Math.sqrt(m.to.feet - apex), u) ** 2;
        x = lerp(m.x, m.to.x, catSine(u));
        nod += 9 * (petBeat(age, m.pounce ? 0 : .09, m.pounce ? .16 : .225, m.launch - .06, m.launch + .1) +
          petBeat(land, .018, .10, .115, m.pounce ? .30 : .22));
      } else if (m.paws) {
        const pos = petProgress(m, petCycles(m, age), m.mount ||= {});
        x = pos.x; y = pos.y;
        nod += .76 * petBeat(age, -.32, 0, m.travel + .10, m.end) *
          Math.cos(4 * Math.PI * petCycles(m, age - .075) - .24 * Math.PI);
      }
    } else if (p.at?.pose === "scratch") {
      const t = Math.min(now, p.stop) - p.since, b = t % PET_BOUT;
      const release = t < petScratchEnd(p.at.plan) ? petEase(1 - (now - p.stop) / PET_BLEND) : 0;
      turn = release * petBeat(b, .06, .18, 2.16, 2.56);
      nod -= release * petStand(b) * (40 - 1.3 * Math.abs(petRake(b)));
    }
    if (p.feather) turn = -1.28 * Math.tanh((p.feather.x - p.x) / (.32 * p.k * PET_S)) * petEase(p.feather.weight);
    const stretch = (p.at?.sp === "ghammock" ? .30 : 1) * petBeat(now - p.stretch, .12, .6, .9, 1.35);
    nod += 13.4 * stretch;
    if (!m && !p.feather && p.life.weight && (p.life.action || p.life.reaction)) {
      const cue = beanOffsets(p.life, p.life.now + dt - q.remainder);
      turn += cue.skull;
      nod += cue.nod + 16 * cue.stretch - cue.hop;
    }
    const unit = 100 / PET_S;
    catMount(q, -x * unit + 2.7 * turn - 13 * p.face * stretch, y * unit + nod, turn);
  }
}

// The Home scheduler has one "free" flag for both expressions and limbs.
// Reserve the action slots while busy, leaving its eyes and ears running.
function petReleaseCue(p, leaving = false) {
  const b = p.life;
  if (b.action || leaving) {
    const cue = beanOffsets(b);
    if (cue.stretch || cue.pawL || cue.pawR) p.releaseCue = { ...cue, at:p.clock };
  }
  b.action = b.print = null;
}
function petLife(p, dt, free) {
  const b = p.life, next = b.next, attention = b.attention;
  const awake = !p.aside && p.sleep < .5;
  if (!free) {
    petReleaseCue(p);
    b.next = b.attention = Infinity;
  }
  const before = b.action;
  beanAdvance(b, dt, awake);
  if (!free) { b.next = next; b.attention = attention; }
  // Keep the shared lean out of the locked landing prints, including
  // their gather. Blink and ear deadlines keep advancing across impact.
  const land = p.move?.jump ? p.move.t - p.move.launch - p.move.air : p.clock - (p.landedAt ?? -9);
  b.faceWeight = clamp01((b.faceWeight || 0) + (p.aside ? -dt : dt) / .16);
  b.weight = b.faceWeight * clamp01(Math.max(-.20 - land, land - .22) / .16);
  const cue = b.action;
  if (cue && cue !== before && (cue.name === "look" || cue.name === "curiosity")) {
    // Even the decor she cannot climb can catch her eye. Sample once
    // per glance and remember the previous target separately from trips.
    const props = p.room.spots.filter(sp => sp !== p.lastLook && roomShow(sp) &&
      (SPOT_AT[sp].layer || WINDOW_SPOTS[sp]));
    const target = props[Math.floor(b.random() * props.length)] ||
      (p.room.id === "garden" ? "gbird" : p.room.id === "kitchen" ? "kview" : "view");
    p.lastLook = target;
    cue.side = Math.sign(p.x - SPOT_AT[target].x) || 1;
    cue.height = SPOT_AT[target].y < p.fy - PET_S * p.k * .5 ? -1 : 1;
  }
}
function petPause(p, now) {
  const b = p.life;
  const stay = p.outings >= 2 || b.random() < .28;
  p.until = p.since + (stay ? 6 + b.random() * 3 + (petNight() ? 4 : 0) : 1.6 + b.random() * 1.6);
  if (!stay) return;
  p.outings = 0;
  // Some holds are just eye contact. Leave an invitation due if she's
  // already waiting for a hand, and leave a breath after a wash.
  if (b.requests < 2 && now >= b.attention || b.held || b.reaction) return;
  if (p.pause !== "wash" && !(now < b.cool.wash) && (b.random() < .53 || !b.cool.wash && now > 35)) {
    p.pause = "wash";
    beanAction(b, "wash", now + .45);
  } else {
    p.pause = p.pause !== "watch" && b.random() < .6 ? "watch" : "listen";
    if (p.pause === "listen") beanAction(b, "tilt", now + .4);
  }
  b.next = Math.max(b.next, now + p.until - p.since);
}
const PET_BITES = [.70, 2.39, 4.06];
const PET_LAPS = [.70, .99, 1.28, 2.39, 2.68, 3.77, 4.06];
function petVisitClock(p, dt) {
  const at = p.at, t = time - p.since;
  if (at && !p.move && at !== p.arrival && p.pose === at.pose) {
    p.arrival = at; p.nextVisit = null;
    at.plan ||= petPlan(at, p.life, p.looseToy);
    p.homeAt = p.since + at.plan.duration;
    p.chain = at.sp !== "floor" && !petFoot(at.sp) && p.pose !== "nap" && p.outings === 1 && p.life.random() < .55;
  }
  if (p.aside) p.looseToy = null;
  else if (p.pose === "bat" && at?.plan?.distance && !S.calm) {
    const rest = p.looseToy || (p.looseToy = { pivot: {} });
    rest.id = at.id; rest.sp = at.sp;
    petRollToy(rest, at, t);
  }
  if (S.calm) p.sleep = Number(p.pose === "nap");
  else if (p.pose === "nap" && at) {
    const settle = at.plan?.settle ?? .3;
    p.sleep = clamp01((t - settle - .12) / .65) * clamp01((p.homeAt - time) / .55);
  } else p.sleep = clamp01(p.sleep + (p.pose === "nap" ? dt / .8 : -dt / PET_BLEND));
  p.wake = 1 - petEase(p.sleep);
  if (at?.invited && !p.move && p.pose === at.pose && !S.calm && !overlay && !decorating) {
    const hit = beat => t >= beat && t - dt < beat;
    if (at.id === "s_music" && !at.ground && hit(PET_NUDGE)) playMusicBox();
    else if (p.pose === "eat" && hit(PET_LAPS[0])) roomSound(petWater(at.id) ? "drink" : "bite");
    else if (p.pose === "bat" && hit(PET_BAT)) roomSound("toy");
    else if (p.pose === "scratch" && hit(PET_RAKE_START)) roomSound("scratch");
    else if (p.pose === "mat" && hit(PET_MAT_START)) roomSound("scratch");
    else if (p.pose === "nap" && hit(at.plan.settle + .6)) roomSound("sigh");
    else if (at.sp === "gpond" && hit(.78)) roomSound("pond");
  }
}

// Freeze the room clock off screen. Re-enter on the very same stride,
// even when a menu has been up for several minutes.
let roomPaused = null;
function roomUpdate(dt) {
  if (overlay || decorating) beanCancelVisit();
  if (!pet) pet = newPet();
  const p = pet;
  if (roomPaused !== null) {
    for (const key of ["since", "stop", "stretch", "homeAt", "until", "blinkAt", "swishAt", "lookAt", "earAt",
      "yawnAt", "loafAt", "perk", "happy", "tapT", "tailAt", "purred", "meowAt", "purrAt"]) p[key] += time - roomPaused - dt;
    roomPaused = null;
    if (!p.move && !p.at) p.until = petDelay(true);
  }
  if (p.room !== curRoom()) {
    // Tab changes replace the entire stage, including its supports.
    // No old shelf, bowl or pending landing belongs in the next room.
    Object.assign(p, newPet(), {aside:decorating, arrival:null, looseToy:null, nextVisit:null, lastLook:null});
    strokeAt = p.feather = null; roomFx.length = 0; p.until = petDelay(true);
    if (decorating) petGo(p, petAside(p.room));
  }
  if (S.calm) {
    if (p.move) petGo(p, p.move.redirect !== undefined ? p.move.redirect : p.move.next || p.move.to);
    else if (p.at && !p.at.ground && petFoot(p.at.sp)) petGo(p, p.at);
    p.paw = p.energy = p.hop = 0;
    roomFit = decorating ? 1 : 0;
  } else roomFit = clamp01(roomFit + (decorating ? dt : -dt) / 0.4);
  p.clock += dt;
  stepFeather(p, dt);
  const toy = p.feather;
  const paw = !S.calm && toy && !p.move && toy.ty < p.room.wallY - 26 ?
    .74 * petBeat(toy.still, .08, .32, .67, .98) * petEase(toy.weight) : 0;
  if (!p.paw && paw) p.pawSide = Math.sign(toy.x - p.x) || 1;
  p.paw = paw || (!S.calm && toy && toy.ty >= p.room.wallY - 26 ? Math.max(0, p.paw - dt * 5) : 0);
  petPlace(p);
  petTurnFollow(p, dt);
  if (p.move) {
    petStep(p, dt);
    if (!p.move) p.stopped = p.clock;
    if (!p.move && !p.at && !p.aside && !p.feather && !p.life.held && !p.life.reaction && !overlay && !S.calm)
      petPause(p, p.life.now + dt - (time - p.since));
  }
  petVisitClock(p, dt);
  // Decide on the same 30 Hz boundaries as beanDecide, independent of
  // how many subframes displayed the preceding action.
  const decision = p.life.tick + 1 <= (p.life.now + dt) * 30 + 1e-7;
  if (decision && !p.move && !S.calm && !p.aside && !p.feather && !p.life.held && time >= p.perk && !overlay) {
    if (time >= p.homeAt) {
      if (p.pose === "nap") p.stretch = time;
      if (p.nextVisit && p.at && p.pose === p.at.pose && petSpots().includes(p.nextVisit.sp))
        petVisit(p.nextVisit.sp, false);
      else if (p.chain && p.at && p.pose === p.at.pose) petIdle(p, true);
      else petGo(p, petHome());
    } else if (!p.at && !p.life.action && !p.life.reaction && time >= p.until) petIdle(p);
  }
  const resting = !p.move && !p.at && !p.aside && !p.feather && p.pose === "sit" && time >= p.perk;
  if (!overlay) petLife(p, dt, resting && time >= p.stretch + 1.35 && p.clock >= p.proud + 1.36);
  const approach = (v, on) => clamp01(v + (on ? dt : -dt) / PET_BLEND);
  p.rest = approach(p.rest, resting);
  p.energy = approach(p.energy, !S.calm && !overlay);
  p.smile = approach(p.smile, time < p.happy);
  if (roomFx.length) stepHearts(roomFx, dt);
}
function roomLeave() {
  beanCancelVisit();
  decorating = false; roomTry = null; roomFocus = null; strokeAt = null;
  if (pet && (pet.pose === "mat" || pet.pose === "scratch" || PET_PLAYTHINGS.has(pet.at?.id))) { petSit(pet); pet.homeAt = time + 3.5; }
  if (pet && roomPaused === null) { roomPaused = time; resetFollow(pet.follow); pet.rub = 0; pet.feather = null; }
}
// A held gesture, with separate times to reach and relax.
const petBeat = (t, start, peak, hold, end) => petEase((t - start) / (peak - start)) * petEase((end - t) / (end - hold));
const petLedge = sp => sp === "sill" || sp === "shelf" || sp === "tree" || sp === "gbench";
const PET_LEDGE_REACH = .63, PET_UNLOAD = .14;
// A shared high hold, four weighted pulls and a final long reach.
const PET_RAKE = 0.32, PET_PULL = 0.20, PET_RAKE_START = 0.78, PET_BOUT = 2.6;
const petScratchEnd = plan => plan?.duration < 5 ? PET_BOUT : 2 * PET_BOUT;
const petStand = t => petBeat(t, 0.20, 0.60, 2.20, PET_BOUT);
function petPostAngle(t) {
  let angle = 0;
  for (let i = 0; i < 4; i++) {
    const age = t - PET_RAKE_START - i * PET_RAKE;
    if (age > 0 && age < .54) {
      // She draws the shaft towards her, then the rope unloads.
      const u = Math.max(0, age - PET_PULL);
      angle += .046 * petEase(age / PET_PULL) * Math.cos(25 * u) * Math.exp(-9 * u) * petEase((.54 - age) / .1);
    }
  }
  return angle;
}
function petPoint(a, x, y, angle, out = {}) {
  const c = Math.cos(angle), s = Math.sin(angle);
  out.x = a.x + x * c - y * s; out.y = a.y + x * s + y * c;
  return out;
}
const PET_POST_FEET = 5, PET_POST_HOLD = 73, PET_POST_PULL = 26;
function petPostPoint(id, side, rake, angle, out) {
  // Both mittens stay on the shaft, on the half that faces her. The far one
  // holds a little higher, so the near one never hides it.
  const depth = Math.max(0, side * rake);
  return petPoint(SPOT_AT.post, side > 0 ? -3 : 7.9,
    PET_POST_FEET - (PET_POST_HOLD + (side > 0 ? 3.5 : 0) - PET_POST_PULL * depth), angle, out);
}
// Sign selects the moving arm. The other paw holds the high print.
function petRake(t) {
  const age = t - PET_RAKE_START;
  if (age < 0 || age >= 4 * PET_RAKE) return 0;
  const u = age % PET_RAKE;
  return (Math.floor(age / PET_RAKE) % 2 ? -1 : 1) *
    (u < PET_PULL ? petEase(u / PET_PULL) : petEase((PET_RAKE - u) / (PET_RAKE - PET_PULL)));
}

// These visits also unload on leaving the room. Keep their last sample
// through PET_BLEND, before giving a new gesture control of the wrists.
const PET_PLAYTHINGS = new Set(["c_sun", "gm_nest", "y_plume", "gy_bubbles", "kb_duck"]);
const petWater = id => id === "kb_fountain" || id === "kb_duck";
const petSpringToy = id => id === "gy_butterfly" || id === "y_plume";
// The edge of the food or water, in the same coordinates as THINGS.
const PET_MEAL = {
  kb_duck: [-17, -17],
  d_basic: [0, -21], d_double: [-14, -18], d_gold: [2, -26], d_night: [2, -26], d_berry: [2, -26],
  kb_blossom: [0, -16], kb_fish: [0, -16], kb_twin: [-14, -18], kb_stand: [-14, -26], kb_fountain: [-13, -14],
};
function petMeal(at) {
  const [x, y] = PET_MEAL[at.id];
  return petPoint(SPOT_AT[at.sp], x, y, 0);
}

const PET_BAT = 0.70, PET_NUDGE = 0.45;
function petTrackRim() {
  oval(0, -9, 24, 9); fs(null, "#2B5FA8", 8);
  oval(0, -9, 24, 9); fs(null, "#5AA9FF", 4.5);
}
function petTrack(spin) {
  const a = S.calm ? 1 : time * 2.4 + spin;
  return { x: Math.cos(a) * 24, y: -9 + Math.sin(a) * 9 };
}
function petButterfly() { return -22 + wob(1.2) * 2; }
function petRollToy(toy, at, t) {
  const u = clamp01((t - PET_BAT) / .67);
  const offset = toy.offset = lerp(at.plan.origin || 0, at.plan.distance, 1 - (1 - u) ** 2);
  const dx = at.face * offset, a = SPOT_AT[at.sp];
  toy.pivot.x = a.x + dx; toy.pivot.y = a.y - 10 - offset * .24;
  toy.angle = dx * (at.id === "y_mouse" ? .016 : .085);
}
function petVisibleToy(p, sp) {
  if (p.at?.sp === sp && p.motion?.toy) return p.motion.toy;
  const rest = p.looseToy;
  return rest?.sp === sp && roomShow(sp) === rest.id ? rest : null;
}
function petToy(p, t, amt) {
  const { id, sp } = p.at, a = SPOT_AT[sp];
  const ball = id === "y_yarn" || id === "gy_ball";
  const plan = p.at.plan;
  const distance = plan?.distance ?? (ball ? 26 : id === "y_mouse" ? 21 : 0);
  const toy = p.toyPose || (p.toyPose = { pivot: {}, point: {} });
  toy.distance = distance;
  toy.outcome = plan?.outcome || (distance ? "chase" : petSpringToy(id) ? "spring" : "inspect");
  const free = clamp01((t - PET_BAT) / .67);
  // Coast to a stop, then wait for the second contact. The staked toy
  // bends about the foot of its wand and springs back in .28 seconds.
  const roll = amt * (1 - (1 - free) ** 2);
  const dx = p.face * distance * roll, spin = roll * 1.4;
  const pivot = toy.pivot;
  pivot.x = a.x + dx; pivot.y = a.y - 10 - Math.abs(dx) * .24;
  const angle = id === "gy_butterfly" ? amt * (.26 * catPulse(t - PET_BAT, .28) + .13 * catPulse(t - 1.68, .28)) :
    dx * (ball ? .085 : .016);
  if (id === "gy_butterfly") {
    pivot.x = a.x + 14 * (Math.cos(angle) - 1) + 10 * Math.sin(angle);
    pivot.y = a.y + 14 * Math.sin(angle) - 10 * Math.cos(angle);
  }
  // Local contacts on the near upper edge, before the toy rolls.
  let x, y;
  switch (id) {
    case "y_track": {
      const track = petTrack(spin);
      x = track.x + 3; y = track.y - 3; break;
    }
    case "y_plume": {
      // Bend only the wire. Share the deflected tip with the planted paw.
      const a = t - PET_BAT, b = t - 1.68;
      toy.flex = amt * (-13 * catPulse(a, .32) + 5 * catPulse(a - .32, .28) -
        2 * catPulse(a - .60, .24) - 9 * catPulse(b, .32) + 3 * catPulse(b - .32, .30));
      x = 2 + toy.flex; y = -24; break;
    }
    case "gy_bubbles": {
      const age = t - PET_BAT;
      toy.pop = amt * petBeat(age, 0, .075, .64, 1.18);
      toy.burst = amt * petBeat(age, 0, .045, .10, .39);
      x = 11; y = -28; break;
    }
    case "gy_butterfly": x = 6; y = petButterfly(); break;
    case "gy_tunnel": x = -26; y = -19; break;
    case "gy_ball": x = -6; y = -18; break;
    case "y_mouse": x = 7; y = -15; break;
    default: x = 7; y = -19.5;
  }
  toy.angle = angle; toy.spin = spin;
  if (plan?.distance) petRollToy(toy, p.at, t);
  if (ball) {
    // The ball turns under the paw. Keep the next print on its upper edge.
    toy.point.x = pivot.x + x; toy.point.y = pivot.y + y + 10;
  } else petPoint(pivot, x, y + 10, toy.angle, toy.point);
  return toy;
}
const shelfOrigin = { x: 0, y: 0 }, stillShelf = { point: {} };
function petShelf(sp, id, t, amt, out = stillShelf) {
  const shelf = sp === "shelf", space = 1 - petEase(roomFit);
  const offset = (shelf ? (id === "s_jar" ? -8 : id === "s_sunrise" ? -27 : -21) : 9) * space;
  const a = SPOT_AT[sp], age = Math.max(0, t - PET_NUDGE);
  const angle = (shelf ? -1 : 1) * 0.16 * amt * Math.sin(age * 15) * Math.exp(-age * 3.4);
  const x = shelf ? (id === "s_books" ? 45 : id === "s_jar" ? 14 : id === "s_trophy" ? 14 : id === "s_sky" || id === "s_jam" ? 28 : 12)
    : id === "l_fishbowl" ? -18 : -10;
  const y = id === "s_trophy" ? -5 : id === "l_fishbowl" ? -14 : -10;
  const point = petPoint(shelfOrigin, x, y, angle, out.point);
  const sx = id === "s_books" ? 1 - 0.31 * space : 1, sy = id === "s_books" ? 1 - 0.12 * space : 1;
  point.x = a.x + offset + sx * point.x; point.y = a.y + sy * point.y;
  out.offset = offset; out.sx = sx; out.sy = sy; out.angle = angle;
  return out;
}

const petWeight = a => Math.cos(2 * a - .24 * Math.PI);
function petLead(m, start, energy, delay) {
  const bearing = m.path ? petProgress(m, petCycles(m, m.t + .18 - delay), m.lead ||= {}).side : m.side;
  const out = m.face * petEase((start - delay) / 0.16) * (m.paws ? .55 + .45 * bearing : 1);
  const end = m.t - m.end;
  const aim = m.face === m.to.face ? out : lerp(out, m.to.face, petEase((end - delay) / 0.18));
  if (m.gather) return aim * petEase((m.t + PET_RISE - .16) / (m.gather + PET_RISE - .16)) * energy;
  return aim * (1 - petEase((m.t - m.dur + 0.20) / 0.20)) * energy;
}
// Her eyes can follow a new invitation immediately. The wrists have
// to finish unloading before a feather swipe or high five takes over.
const petFreePaws = (p, use) => use === "mat" || use === "scratch" || PET_PLAYTHINGS.has(p.at?.id) ?
  petEase((time - p.stop - PET_BLEND) / .22) : 1;

// Activity pass. Sample once per pose, before applying travel or support.
// sx/sy are deltas, angle is local, lean/rise are fractions of nominal
// size. look/headLook/tilt are already signed for the room. Other channels
// use the same units as petMotion. The scratch record never owns a print.
function petActivity(p, t, amt, out) {
  const at = p.at, use = at?.pose, sp = at?.sp;
  const energy = S.calm ? 0 : petEase(p.energy), action = energy * amt;
  const release = petEase(1 - (time - p.stop) / PET_BLEND);
  const attend = S.calm ? amt : energy * release;
  const f = p.face, plan = at?.plan;
  out.sx = out.sy = out.angle = out.lean = out.rise = out.shift = out.tuck = out.haunch = 0;
  out.head = out.look = out.tilt = out.gazeY = out.ears = out.blink = out.smile = 0;
  out.headLook = null;
  out.rollHip = out.cheek = out.rollAge = out.roll = out.fold = out.knead = out.wrap = out.tip = out.shadowX = out.shadowWidth = 0;
  out.dip = out.brace = out.bite = out.lap = out.chatter = out.inspect = 0;
  out.bat = out.trap = out.chase = out.bound = out.tapPaw = 0;
  out.scratch = out.bout = out.rake = out.postAngle = out.watch = out.nudge = 0;
  out.toy = out.visitor = out.shelf = out.focus = null;
  out.bow = out.press = out.flip = out.matTime = out.matWeight = out.peek = 0;
  out.guard = out.sunPress = out.swing = out.duck = 0;
  out.hitAge = Infinity;
  const wash = beanOffsets(p.life);
  out.groom = S.calm ? 0 : wash.wash * petEase(p.life.weight || 0);
  out.wipe = wash.wipe;
  out.lick = out.groom ? wash.lick : 0;
  if (!S.calm && p.life.action?.name === "wash") out.blink = wash.blink;
  const proud = energy * petBeat(p.clock - p.proud, 0, .24, .87, 1.36);
  out.sy += .042 * proud; out.head -= 2.8 * proud; out.smile = proud;

  if (use === "mat" && plan?.pulls && action) petMatPose(p, t, action, out);
  const rolling = use === "mat" && plan?.hold && t >= plan.rollAt;
  if ((use === "roll" || rolling) && action) {
    if (rolling) t -= plan.rollAt;
    // First tuck, then yield at one hip. Leave the head high until the
    // ribs are down. Reverse that order when she braces to get back up.
    const up = .87 + (plan?.hold ?? (sp === "sun" ? 2.9 : 1.9));
    const hip = action * petBeat(t, .12, .42, up + .36, up + .83);
    const side = action * petBeat(t, .24, .68, up + .16, up + .74);
    const cheek = action * petBeat(t, .52, .87, up, up + .38);
    out.fold = action * petBeat(t, 0, .24, up + .42, up + .91);
    out.roll = side; out.rollHip = hip; out.cheek = cheek; out.rollAge = t;
    out.angle = .29 * hip + .96 * side;
    out.lean = -.085 * hip + .09 * side;
    out.haunch = -8 * hip;
    out.shift = -3.2 * hip;
    out.sx = -.07 * side; out.sy = .045 * hip;
    out.rise = -.064 * side;
    out.tuck = .72 * out.fold;
    out.tilt = f * (-.91 * side + .15 * cheek);
    out.head = -5 * side + 7 * cheek;
    out.headLook = out.look = .58 * f * cheek;
    out.ears = .54 * cheek;
    out.wrap = (.58 + .065 * catPulse(t - 1.02, 1.3)) * action * petBeat(t, .28, .92, up + .31, up + .92);
    out.tip = 2.3 * action * catPulse(t - .92, 1.15);
    out.blink = cheek * (sp === "sun" ? .93 : .48) + .48 * catPulse(t - .68, .78) * action;
    out.smile = .86 * action * catPulse(t - .57, .98);
    out.shadowX = -.06 * side; out.shadowWidth = .14 * side;
  }
  if (use === "nap" && action) {
    const pad = sp === "cush", sling = sp === "ghammock";
    const start = plan?.settle ?? (pad ? 1.62 : sling ? .64 : 1.26);
    const waking = t - (plan?.duration ?? 7.5) + .7;
    const sleep = action * (1 - p.wake);
    const sniff = action * catPulse(t, sling ? .52 : .56);
    const circle = !pad && !sling ? action * petBeat(t, .12, .42, .89, 1.24) : 0;
    const arc = 2 * Math.PI * petEase((t - .22) / .98);
    out.lean = .084 * circle * Math.sin(arc);
    out.angle = .13 * circle * Math.cos(arc) + (pad ? -.12 : sling ? .13 : .025) * sleep;
    out.look = f * (sniff + circle * Math.cos(arc));
    out.headLook = f * (sniff + circle * Math.cos(arc - .48));
    out.gazeY = 2.3 * sniff;
    out.fold = action * petBeat(t, start - .49, start, start + .36, start + .69);
    out.knead = pad ? action * petBeat(t, .09, .29, 1.27, 1.49) * Math.sin((t - .13) * Math.PI * 2.2) : 0;
    out.shift = 2.7 * out.knead + 2.4 * circle * Math.sin(arc);
    out.sy = (sling ? -.085 : pad ? .012 : -.05) * sleep - .046 * out.knead ** 2;
    out.sx = (sling ? .07 : pad ? -.045 : .012) * sleep;
    out.head = 4 * sniff + 2 * out.knead ** 2 + (pad ? 1 : sling ? 6 : 3) * sleep;
    out.tilt = (sling ? .17 : pad ? -.09 : .055) * sleep;
    out.blink = action * petEase((t - start) / .45) * (1 - petEase((waking - .16) / .46));
    out.ears = .6 * sleep;
    out.wrap = action * petEase((t - start - .31) / .52) * (1 - petEase(waking / .56));
    out.tip = action * catPulse(t - start - .15, .58);
    out.flick = action * beanTwitch(waking);
    if (at.id === "c_sun") {
      // Alternate the lit rays under the loaded mitten, then a long sigh.
      out.sunPress = out.knead;
      const sigh = action * petBeat(t, 1.21, 1.53, 1.69, 2.17);
      out.head -= 5 * sigh;
      out.sy += .072 * sigh;
      out.blink = Math.max(out.blink, sigh);
      out.tip += 1.4 * action * catPulse(t - 1.45, .74);
    } else if (at.id === "gm_nest") {
      // Counterbalance the basket as it swings back under her weight.
      out.swing = -10 * action * Math.sin(6.6 * t) * petEase((2.62 - t) / 2.4);
      out.tilt -= .012 * out.swing;
      out.shift -= .26 * out.swing;
    }
  } else out.flick = 0;
  if (use === "scratch") {
    const end = petScratchEnd(plan);
    const b = out.bout = t % PET_BOUT;
    const load = t < end ? energy * release : 0;
    const brace = load * catPulse(b, .20);
    const high = load * petBeat(b - .08, 0, .12, 2.10, 2.50);
    out.scratch = load * petStand(b);
    out.rake = out.scratch * petRake(b);
    out.postAngle = t < end ? action * petPostAngle(b) : 0;
    out.ears = .52 * brace - .85 * out.scratch;
    out.look = f * load * petBeat(b, 0, .12, 2.10, 2.50);
    out.headLook = f * high;
    out.gazeY = -1.8 * high;
    out.tilt = f * (.04 * out.rake - .105 * high);
    out.head = -.4 * high - 5 * out.scratch + 1.3 * Math.abs(out.rake);
    out.sy = -.085 * brace; out.sx = .055 * brace;
    const pleased = action * petBeat(t - end, -.14, .09, .28, .56);
    out.smile = out.blink = pleased;
    out.head -= 4 * pleased;
    out.tilt += f * .13 * pleased;
    out.sy += .06 * pleased;
    out.tip = 1.65 * pleased;
    out.guard = load * petBeat(b, .29, .40, .75, .88);
  }
  if (use === "bat" && action) petBatPose(p, t, action, out);
  if (use === "eat" && action) petMealPose(p, t, action, out);
  if (use === "watch" || use === "perch") {
    out.watch = use === "watch" ? amt : 0;
    out.sx = -.04 * out.watch * energy;
    if (at.id && !at.ground && !S.calm) {
      out.shelf = petShelf(sp, at.id, t, action, p.shelfPose || (p.shelfPose = { point: {} }));
      out.nudge = action * petBeat(t, .12, PET_NUDGE, .54, .87);
      out.angle = .07 * out.nudge; out.lean = out.nudge * (sp === "shelf" ? .17 : .15);
      out.guard = petBeat(t, .14, .25, .60, .72);
      out.look = f * attend * petBeat(t, 0, .12, .54, .87);
      out.headLook = f * attend * petBeat(t - .08, 0, .12, .54, .87);
      out.head = 1.6 * Math.abs(out.headLook); out.tilt = .085 * out.headLook;
    }
    if (out.watch && !S.calm && !at.ground) {
      const v = out.visitor = windowVisitor(t, amt, out.visitorPose || (out.visitorPose = {}));
      if (!v.rain && !v.stars) out.chatter = v.alpha * (catPulse(t - 1.3, 1.1) +
        catPulse(t - 3, 1.12)) * (.5 + .5 * Math.cos(t * 32));
    }
  }
  if (use === "roost" || use === "observe" || use === "admire" || out.watch && !out.visitor)
    petViewPose(p, t, amt, out);
  if (p.nextVisit && use && !p.move && !p.feather && !S.calm && p.pose === use) {
    const age = time - p.homeAt + .45;
    const dir = Math.sign(p.nextVisit.x - p.x);
    out.look = lerp(out.look, dir, petEase(age / .17));
    out.headLook = lerp(out.headLook || 0, dir, petEase((age - .08) / .21));
    out.gazeY = lerp(out.gazeY, 1.65, petEase(age / .17));
  }
  // Follow the orange fish with the eyes first, then the chin.
  if (at?.id === "gp_koi" && action) {
    const a = SPOT_AT.gpond, now = gardenKoi(time), prev = gardenKoi(time - .12);
    out.visitor = { x:a.x + now.x, y:a.y + now.y, prevX:a.x + prev.x, prevY:a.y + prev.y, alpha:out.peek };
  }
  if (at?.id === "gn_swing") out.swing = -26 * Math.sin(gardenSwing());
  const focus = out.focus = p.feather || out.visitor;
  if (focus) {
    const s = PET_S * p.k, bird = !p.feather;
    const track = bird ? focus.alpha * (1 - out.nudge) : petEase(focus.weight);
    const dx = Math.tanh((focus.x - p.x) / (.32 * s));
    const dy = Math.tanh((focus.y - p.fy + .5 * s) / (.38 * s));
    const hx = bird ? Math.tanh((focus.prevX - p.x) / (.32 * s)) : dx;
    const hy = bird ? Math.tanh((focus.prevY - p.fy + .5 * s) / (.38 * s)) : dy;
    if (!bird) {
      out.tapPaw = energy * p.paw * petFreePaws(p, use);
      out.lean += .045 * f * out.tapPaw * dx;
      out.sy += .055 * out.tapPaw;
      out.head -= 1.6 * out.tapPaw;
      out.ears -= .56 * track * energy;
    }
    out.look = lerp(out.look, dx * 1.28, track);
    out.headLook = lerp(out.headLook || 0, hx * 1.21, track);
    out.gazeY = lerp(out.gazeY, dy * 3.4, track);
    out.tilt = lerp(out.tilt, hx * hy * .23, track);
    out.head += track * (hy * 4.1 + out.chatter * 1.8);
  }
  return out;
}

// A fast loaded stroke, then an unloaded arc back to the long print.
// Both paws, the folds and the tufts sample the same arrival clock.
const PET_MAT_START = .78, PET_MAT_PULL = .14;
const matPrintX = (far, pull) => far ? 48 - 16 * pull : 25 - 17 * pull;
const matPrintY = far => far ? .5 : 8;
function petMatPose(p, t, action, a) {
  const count = p.at.plan.pulls, end = PET_MAT_START + count * PET_RAKE;
  if (t >= end + 1.05) return;
  const age = a.matTime = t - PET_MAT_START;
  const sniff = action * (catPulse(t - .03, .43) + .52 * catPulse(t - .37, .26));
  const bow = a.bow = action * petBeat(t, .31, .74, end + .17, end + .65);
  const eye = action * petBeat(t, 0, .21, end + .16, end + .55);
  const turn = action * petBeat(t, .08, .34, end + .23, end + .62);
  const finish = action * petBeat(t - end, .32, .61, .78, 1.05);
  const shake = finish * Math.sin((t - end - .39) * 22);
  let load = 0, rock = 0;
  a.matWeight = action;
  for (let i = 0; i < count; i++) {
    const u = age - i * PET_RAKE;
    if (u <= 0 || u >= .62) continue;
    const pull = petBeat(u, 0, PET_MAT_PULL, .16, .345);
    load += pull;
    rock += (i % 2 ? -1 : 1) * pull;
    if (p.at.id) {
      const spring = Math.max(0, u - .16);
      a.press += action * petBeat(u, 0, .155, .17, .42);
      a.flip += action * petEase(u / .16) * Math.exp(-8 * spring) *
        Math.cos(22 * spring) * petEase((.62 - u) / .12);
    }
  }
  a.look = p.face * eye;
  a.headLook = p.face * turn;
  a.gazeY = 3 * eye;
  a.ears = .52 * bow - .52 * finish;
  a.blink = Math.max(.96 * bow, finish);
  a.smile = Math.max(.89 * bow, finish);
  // Clear the returning far mitten with a little chin lift.
  const reach = age < count * PET_RAKE ? catPulse(age % (2 * PET_RAKE) - .12, .23) : 0;
  a.head = 11 * sniff + bow * (-12.6 + 1.4 * load - 4 * reach) - 4 * finish;
  a.tilt = p.face * (.13 * sniff + bow * (-.04 + .06 * rock) + .18 * shake);
  a.lean = .042 * sniff + bow * (.035 - .058 * load);
  a.haunch = bow * (-2 + 2.3 * rock);
  a.shift = bow * (2.2 * rock - 2.6);
  a.angle = .045 * sniff + bow * (.19 + .045 * load);
  a.sy = -.084 * sniff - bow * (.055 + .034 * load) + .045 * finish;
  a.sx = .03 * sniff + .045 * bow;
  a.shadowX = .088 * bow; a.shadowWidth = .118 * bow;
  a.tip = 1.45 * bow + finish;
}

function petViewPose(p, t, amt, a) {
  const sp = p.at.sp, fir = sp === "fir", pond = sp === "gpond";
  const f = p.face, slow = sp === "kview" && roomShow(sp) === "kv_rain";
  const peak = fir ? 1.1 : pond ? .78 : 1.32, end = fir ? 3.6 : 2.63;
  const eye = petBeat(t, .04, .23, end + .55, end + 1.18) * amt;
  const turn = petBeat(t - .08, .04, .26, end + .55, end + 1.18) * amt;
  const high = petBeat(t, peak, peak + .33, end, end + .4);
  const chin = petBeat(t - .08, peak, peak + .33, end, end + .4);
  const y = pond ? 1 : fir || sp === "kcounter" ? .18 : -.55;
  a.look = f * eye * (1.15 - .59 * high);
  a.headLook = f * turn * (1.15 - .59 * chin);
  a.gazeY = eye * (2.7 * y - (pond ? 1.15 : 2.45) * high);
  a.tilt = f * turn * (y * .14 - .19 * chin);
  a.head = turn * (4 * y - 4.5 * chin);
  if (S.calm) return;
  a.ears = (slow ? -.1 : -.58) * eye;
  a.lean = .027 * turn * chin;
  if (pond || sp === "kcounter") {
    // Look over the bank, or crane up to see over the worktop. Transfer
    // weight between two fixed prints as the nose follows the eyes.
    const peek = a.peek = turn * petBeat(t, peak - .45, peak + .28, end, end + .53);
    const recoil = peek * catPulse(t - peak - .52, .54);
    a.lean = (pond ? .115 : .045) * peek - .046 * recoil;
    a.head += (pond ? 9 : -4) * peek - 3 * recoil;
    a.gazeY += (pond ? 2 : -1.5) * peek;
    a.tilt += f * ((pond ? .23 : -.12) * peek - .15 * recoil);
    a.sy = (pond ? -.116 : .088) * peek + .046 * recoil;
    a.angle = (pond ? .106 : -.072) * peek;
    a.tip = 1.48 * recoil;
  }
  a.blink = fir ? amt * petBeat(t, 2.3, 2.67, 2.87, 3.43) : 0;
  if (sp === "gbird") a.chatter = turn * catPulse(t - 1.35, .78) * (.5 + .5 * Math.cos(t * 30));
}

function petBatPose(p, t, action, a) {
  const toy = a.toy = petToy(p, t, action);
  const jump = toy.outcome === "pounce", loose = toy.outcome === "chase" || jump;
  const next = toy.outcome === "spring" ? 1.68 : jump ? 2.36 : 2.05;
  const wind = action * catPulse(t - .12, .36);
  const home = t - next - .55;
  const chase = a.chase = loose ? action * petBeat(t, jump ? 1.82 : 1.6, next, next + .74, next + 1.16) : 0;
  const bat = a.bat = action * petBeat(t, .26, PET_BAT, .76, 1.09);
  const trap = a.trap = loose || toy.outcome === "spring" ?
    action * petBeat(t - next, -.35, 0, .12, .44) : 0;
  const aim = jump ? action * catPulse(t - 1.37, .49) : 0;
  const bound = a.bound = jump ? action * catArc(t - 1.82, .54) : 0;
  const stop = toy.outcome === "leave" ? 1.27 : next + .63;
  const see = a.inspect = action * petBeat(t, .06, .23, stop, stop + .58);
  a.look = p.face * see * (1 + .34 * catPulse(t - .68, .95));
  a.headLook = p.face * action * petBeat(t - .08, .06, .23, stop, stop + .58);
  a.head = 2.2 * Math.abs(a.headLook) + 3.1 * chase - 2.4 * bound;
  a.gazeY = 2.3 * see;
  a.tilt = p.face * (.085 * see + .095 * chase);
  a.guard = Math.max(petBeat(t, .39, .5, .85, .97), trap ? petBeat(t - next, -.3, -.2, .15, .29) : 0);
  a.ears = .53 * wind + .73 * aim - .5 * see;
  a.angle = .1 * bat + .095 * chase;
  a.sy = -.08 * bat - .07 * wind - .14 * aim - .08 * chase;
  a.lean = .1 * bat - .038 * wind + chase * (.15 + toy.distance / (PET_S * p.k)) +
    (toy.outcome === "spring" ? .24 * trap : 0);
  a.tuck = .48 * bound; a.rise = .119 * bound;
  a.tip = 1.2 * aim + .85 * catPulse(t - .75, .54) * action;
  a.smile = .76 * action * catPulse(t - stop - .13, .71);
  if (loose) {
    // Gather before the return hop. Travel only while airborne and let
    // the chest yield twice, first on the catch and then back at rest.
    const back = action * catArc(home - .19, .42);
    const skip = jump ? 0 : action * catArc(t - 1.6, next - 1.6);
    const load = action * (catPulse(home, .19) + catPulse(home - .61, .23) +
      petBeat(t - next, 0, .095, .11, .28));
    // A tap can release the chase during its planted pause. Give her
    // a smaller hop back under the hips as the visit blends away.
    a.bound += back + skip + 2.6 * chase * (1 - action);
    a.rise += .094 * back + .066 * skip;
    a.tuck += .58 * back + .39 * skip;
    a.sy -= .116 * load;
    a.sx += .062 * load;
    a.head += 2.9 * load - 3.1 * back;
    a.ears += .62 * load;
    a.angle -= .13 * back;
  }
  if (p.at.id === "gy_bubbles") {
    const flinch = action * catPulse(t - PET_BAT, .41);
    a.blink = flinch; a.ears += flinch;
    a.head -= 6 * flinch; a.sy += .066 * flinch;
    a.tilt -= .18 * action * catPulse(t - 1.29, .94);
  }
  a.shadowX = a.lean;
}
function petMealPose(p, t, action, a) {
  const water = petWater(p.at.id);
  let age = Infinity;
  for (const hit of water ? PET_LAPS : PET_BITES) {
    const d = t - hit;
    if (d >= 0) age = d;
    if (p.at.id === "kb_duck") a.duck += action * (catPulse(d, .27) - .47 * catPulse(d - .27, .28));
    if (water) a.lap += action * petBeat(d, -.12, 0, .032, .155);
    else a.bite += action * petBeat(d, -.1, .015, .08, .25);
    a.guard = Math.max(a.guard, petBeat(d, -.29, -.2, .15, .24));
  }
  a.hitAge = age;
  const sniff = action * catPulse(t - .07, .31);
  const swallow = action * (catPulse(t - (water ? 1.43 : .93), .45) + catPulse(t - 2.88, .45));
  a.brace = action * petBeat(t, .04, .36, 4.27, 4.85);
  const low = water ? petBeat(t, .27, .66, 1.41, 1.95) + petBeat(t, 1.96, 2.35, 2.84, 3.29) +
    petBeat(t, 3.31, 3.73, 4.18, 4.61) :
    petBeat(t, .24, .68, .86, 1.34) + petBeat(t, 2.05, 2.36, 2.48, 2.94) + petBeat(t, 3.62, 4, 4.16, 4.53);
  a.dip = action * low;
  a.lick = water ? 0 : action * catPulse(t - 4.47, .5);
  a.angle = .092 * a.brace + .047 * a.dip;
  a.sy = -.075 * a.brace - .02 * a.dip;
  a.lean = .085 * a.brace;
  a.haunch = 2.9 * a.brace;
  a.look = p.face * (a.brace - .92 * catPulse(t - 3, .49) * action);
  a.headLook = p.face * (a.brace - .92 * catPulse(t - 3.08, .49) * action);
  a.tilt = -.08 * p.face * a.dip;
  a.gazeY = 2.4 * a.brace - 2.65 * action * catPulse(t - 3, .52);
  a.head = 3.2 * sniff + 6 * a.brace - 4.4 * swallow + 1.6 * a.lick;
  a.ears = -.4 * sniff + .42 * swallow;
  a.blink = (water ? .17 : .3) * a.dip + .67 * swallow + .66 * action * catPulse(t-2.31,.48);
  a.smile = a.lick;
}

// Run the shared facial channels even while the body is occupied. Keep
// Home's full gestures on the free floor, including its delayed tip curl.
function petActivityFace(p, m, pose) {
  const b = p.life, weight = petEase(b.weight || 0);
  pose.bite = m.bite;
  pose.peekEyes = 0;
  if (m.use === "nap" && p.pose === "nap" && !S.calm) {
    const wake = time - p.homeAt + .7;
    if (wake > 0) pose.peekEyes = petEase((wake - .16) / .42);
  }
  if (!weight) return pose;
  if (!p.move && !m.amt && !m.tapPaw && !p.feather && p.pose === "sit" && !m.stretch) {
    const contact = pose.contact, shift = pose.shift;
    beanPose(b, pose, weight);
    const free = petFreePaws(p, m.use);
    if (free < 1) {
      pose.lean *= free; pose.hop *= free; pose.tuck *= free;
      pose.shift = lerp(shift, pose.shift, free);
      if (b.tail) b.tail.weight *= free;
      if (pose.contact && !contact) {
        pose.contact[-1].amount *= free;
        pose.contact[1].amount *= free;
      }
    }
    if (contact) pose.contact = contact;
    return pose;
  }
  const face = beanOptions(b);
  beanPose(b, face, weight);
  const impact = p.move?.jump ? petBeat(m.landAge, -.31, -.2, .15, .26) : 0;
  const safe = 1 - Math.max(impact, m.guard);
  const awake = p.wake;
  // Soften a long sleepy mood without trimming the peaks of a blink.
  const age = b.now - (b.closedAt ?? -9);
  const closing = b.blink === "slow" ? petBeat(age, 0, .39, .62, 1.14) :
    petBeat(age, 0, .14, .21, .42) + (b.blink === "double" ? petBeat(age, .46, .59, .65, .84) : 0);
  const lids = b.reaction ? face.blink : Math.max(.58 * face.blink, closing * weight);
  pose.blink = Math.max(pose.blink, lids * (b.reaction ? 1 : safe));
  pose.smile = Math.max(pose.smile, face.smile * awake);
  pose.content = Math.max(pose.content, face.content * awake);
  pose.pupil = 1 + .82 * (face.pupil - 1) + .13 * m.inspect;
  pose.nose = face.nose;
  pose.earL += face.earL * awake; pose.earR += face.earR * awake;
  if (!m.dip && !m.gait && !p.move && ((!m.scratch && !m.bow) || p.pose === "sit")) {
    const free = 1 - Math.max(m.bow, m.scratch);
    pose.nod += .6 * face.nod * awake * free;
    pose.look += face.look * free; pose.headLook = (pose.headLook || 0) + face.headLook * free;
    pose.tilt += face.tilt * free; pose.gazeY += face.gazeY * free;
  }
  return pose;
}

function petSamples(p) {
  const out = { p, tailWag: lag => petBend(out, lag) };
  return out;
}
function petBend(out, lag) {
  const { p, st, tap, energy, focus, visitor, landAge } = out, m = p.move;
  const sw = st - lag, clock = p.clock - lag;
  let bend = sw > 0 && sw < 1.8 ? catPulse(sw, 1.8) * (0.04 * Math.sin(sw * 4) - 0.018) : 0;
  if (m?.paws) bend += 0.045 * catPulse(m.t - m.travel - lag + 0.12, 0.33);
  bend += 0.03 * petBeat(time - lag - p.stretch, 0.12, 0.6, 0.9, 1.35);
  bend += 0.08 * p.hop * catArc(tap - lag - 0.13, 0.32);
  if (out.bow) bend += out.bow * (.075 + .106 * Math.sin(6 * (out.matTime - lag)));
  bend += out.scratch * (.055 + .032 * out.rake);
  bend -= 0.1 * petBeat(landAge - lag, 0.018, 0.115, 0.13, 0.30);
  if (m?.jump) {
    const j = m.t - lag;
    bend += 0.065 * catArc(j - m.launch, m.air);
    if (m.pounce) bend += 0.045 * Math.sin(j * 32) * petBeat(j, 0, 0.16, m.launch - 0.06, m.launch + 0.1);
  }
  if (focus) bend += (p.feather ? petEase(focus.weight) : visitor.alpha) * 0.078 * Math.sin(clock * 17) * catPulse(clock % 1.65, 0.8);
  return energy * bend;
}

function petMotion(p) {
  const s = PET_S * p.k, energy = S.calm ? 0 : petEase(p.energy), rest = energy * petEase(p.rest);
  const t = Math.max(0, Math.round((Math.min(time, p.stop) - p.since) * 1e9) / 1e9);
  const use = p.at && p.at.pose;
  const release = petEase(1 - (time - p.stop) / PET_BLEND);
  const amt = petEase(t / PET_BLEND) * release;
  const perch = use === "perch" && !S.calm ? amt * petEase((t - 0.55) / 0.53) : 0;
  const loaf = Math.max(perch, rest * petBeat(time - p.loafAt, 0, 0.4, 4.6, 5));
  const yawn = rest * (1 - loaf) * petBeat(time - p.yawnAt, 0.1, 0.85, 1.18, PET_YAWN);
  const sling = p.at?.sp === "ghammock";
  const stretch = energy * (sling ? .30 : 1) * petBeat(time - p.stretch, 0.12, 0.6, 0.9, 1.35);
  const glance = (S.calm ? 1 : rest) * (1 - loaf) * petBeat(time - p.lookAt, 0, 0.35, 1.8, 2.5);
  const target = SPOT_AT[p.target], gaze = target ? glance * Math.sign(target.x - p.x) : 0;
  const flick = rest * (catPulse(time - p.earAt, 0.31) - 0.32 * catPulse(time - p.earAt - 0.31, 0.27));
  const blink = (S.calm ? 1 : energy) * petBeat(time - p.blinkAt, 0, 0.18, 0.27, 0.52);
  const purring = time - Math.max(p.tapT, p.purred);
  const rumble = energy * purrShift(purring);
  const tap = time - p.tapT;
  const lift = energy * p.hop * catArc(tap - 0.13, 0.32);
  const squash = energy * p.hop * (catPulse(tap, 0.13) + 0.6 * catPulse(tap - 0.45, 0.14));
  let sx = 1 + 0.036 * squash - 0.02 * lift, sy = 1 - 0.048 * squash + 0.032 * lift;
  let rise = 0.054 * lift, lean = 0, angle = 0;
  const wake = p.wake * (1 - 0.86 * loaf);
  let head = 0, tilt = gaze * (target && target.y < p.fy - s * 0.5 ? -0.105 : 0.09), look = gaze;
  const st = time - p.swishAt;
  const swish = Math.min(time - p.tailAt, st >= 0 ? st : Infinity);
  const m = p.move, turn = 1 - p.face * p.face;
  const gait = m ? m.gait : 0, phase = m ? m.phase : 0;
  const step = Math.sin(phase), side = m?.side || 0;
  let tailSide = p.face, pivot = null, pivotFrom = 0, twist = 0;
  const stride = gait * energy;
  // Keep the feet in floor space. The chest and hips roll above them.
  sy -= 0.063 * turn * energy; sx -= 0.065 * turn * energy;
  // Two weight transfers per stride. Low just after contact, high at
  // passing. Sample the skull on the same path 75 ms behind the chest.
  const bob = stride * petWeight(phase);
  const delayed = m?.paws ? petCycles(m, m.t - 0.075) * Math.PI * 2 : 0;
  head += 0.76 * stride * petWeight(delayed);
  let travelLook = 0, travelHead = 0, transfer = 0;
  const start = m ? m.t + (m.prep || m.turn) : 0;
  if (m) {
    const entering = m.turn && start < PET_TURN;
    if (entering || (m.t > m.end && m.face !== m.to.face)) {
      pivotFrom = entering ? m.from : m.face;
      pivot = (entering ? start : m.t - m.end) - .12;
      const pelvis = petEase((pivot + .08) / .30), shoulders = petEase((pivot - .005) / .31);
      twist = 1.55 * pivotFrom * (shoulders - pelvis);
      tailSide = pivotFrom * (1 - 2 * pelvis);
    }
  }
  if (m && !m.pounce) {
    transfer = m.face * (petBeat(start, 0.12, 0.28, 0.30, 0.50) -
      petBeat(m.t - m.travel, -0.11, 0.02, 0.05, 0.22)) * energy;
    travelLook = petLead(m, start, energy, 0);
    travelHead = petLead(m, start, energy, 0.08);
    look += travelLook * (m.jump ? .85 : .98);
    if (m.paws) {
      const pitch = Math.sign(m.to.feet - m.feet) * (1 - side) * stride;
      head += 2.4 * pitch;
      tilt += .075 * pitch * m.face;
    }
  }
  tilt += p.face * stride * (0.026 * Math.sin(phase - 0.6) - 0.054);
  let shimmy = 0, reach = 0, tuck = 0.53 * lift, haunch = 0, pushOff = 0, landing = 0, rearLanding = 0;
  let ears = 1.15 * squash - 0.28 * lift;
  let aimY = m?.paws ? 1.85 * Math.sign(m.to.feet - m.feet) * (1 - side) * stride : 0;
  if (m && m.jump) {
    const land = m.t - m.launch - m.air, flight = m.flight;
    const push = petBeat(m.t, m.pounce ? 0 : .09, m.pounce ? .16 : .225, m.launch - 0.06, m.launch + 0.1);
    const absorb = petBeat(land, 0.018, 0.10, 0.115, m.pounce ? 0.30 : 0.22);
    pushOff = petBeat(m.t - m.launch, -0.20, -0.075, 0.02, 0.19);
    landing = petBeat(land, -0.17, -0.015, 0.025, 0.16);
    // The front paws take the weight first. Let the hind feet catch up
    // before the belly settles over them at the bottom of the squash.
    rearLanding = petBeat(land, -0.055, 0.095, 0.12, 0.22);
    const launch = petBeat(m.t - m.launch, -0.08, 0.06, 0.11, 0.28);
    const air = clamp01((m.t - m.launch) / m.air);
    tuck += petBeat(air, 0, 0.34, 0.57, 0.92) + 0.25 * push;
    const brace = !m.pounce ? petBeat(land, -.17, -.015, PET_UNLOAD, .22) : landing;
    reach = PET_LEDGE_REACH * brace + .24 * launch;
    ears += 0.82 * push + 0.55 * absorb - 0.18 * launch;
    haunch += 3.5 * launch + 1.6 * push + 4.5 * landing;
    rise += 0.044 * landing;
    head += 2.5 * (push + absorb) - 2 * launch;
    // A short ledge landing reads through the paws and hips first.
    const compression = push + (m.pounce ? 1 : .56) * absorb;
    sx += .083 * compression - .048 * flight - .035 * launch;
    sy += .055 * flight + .105 * launch - .15 * compression;
    angle += flight * (m.feet > m.to.feet ? -0.16 : 0.19) + 0.055 * absorb;
    tilt -= p.face * 0.075 * flight;
    if (!m.pounce) {
      // Measure the mark from eye height. A low basket is below her
      // nose even on the way up. Her chin follows the eyes by 80 ms.
      const dy = m.to.feet - m.feet + .64 * PET_S * m.k;
      const pitch = m.to.sp === "gbench" ? -.58 : dy / Math.hypot(dy, m.to.x - m.x);
      const inspect = lerp(pitch, .85, petEase((air - .35) / .46));
      aimY = 3.3 * inspect * petBeat(m.t, 0, .12, m.launch + m.air, m.travel);
      const chin = inspect * petBeat(m.t, .08, .20, m.launch + m.air, m.travel);
      // Keep the bib visible when she extends. Aim down with pupils
      // and tilt, then let the head follow the shoulders into contact.
      head += 3.7 * Math.min(0, chin) + 2.8 * Math.max(0, chin) * (1 - catEase(air, .34));
      tilt += .13 * chin * m.face;
      lean += .036 * petBeat(m.t, .08, .18, .20, .32);
      // The elbows yield first, the rump follows at the rear print.
      const elbows = petBeat(land, 0, .052, .07, .19);
      const hips = petBeat(land, 0, .095, .12, .22);
      head += 2.6 * elbows - 4.1 * absorb;
      haunch += 1.1 * landing - hips;
      angle += .076 * (elbows - hips);
      pushOff = petBeat(m.t - m.launch, -.16, -.05, .08, .35 * m.air);
    }
    if (m.pounce) {
      haunch -= 2.5 * absorb;
      shimmy = Math.sin(m.t * 32) * push * energy;
      sy -= 0.055 * push;
      lean -= 0.035 * push;
      reach = petBeat(land, -0.38, -0.14, 0.06, 0.27);
      angle += 0.12 * reach - 0.05 * launch;
    }
  }
  // Sample local activity once. Reuse the same record for the final
  // transform, contact solver, face, tail and props.
  const out = petActivity(p, t, amt, p.motion ||= petSamples(p));
  const { scratch, bat, nudge, toy, shelf } = out;
  sx += out.sx + .03 * stretch;
  sy += out.sy + .055 * yawn - .066 * stretch;
  angle += out.angle + .11 * stretch - .065 * yawn;
  lean += out.lean; rise += out.rise; tuck += out.tuck; haunch += out.haunch;
  head += out.head - 2.1 * yawn;
  look += out.look; tilt += out.tilt; aimY += out.gazeY;
  ears += out.ears + .68 * yawn;
  const breath = Math.sin(p.clock * 1.65) * (1 - gait) * (1 - scratch) * (S.calm ? 0.009 : 0.015 * energy);
  sy += breath - 0.11 * loaf; sx += 0.055 * loaf;
  // Contact begins at the front print, before the visit clock starts.
  // Keep weight through the departure crouch and unload at toe-off.
  const landAge = m?.jump ? m.t - m.launch - m.air : p.clock - (p.landedAt ?? -9);
  const support = m?.support || p.at;
  const bed = support && PET_BEDS[support.id];
  const entering = m?.jump && support === m.to;
  const age = entering ? landAge : time - p.since + (support?.sp === "cush" ? 0 : .54);
  const unload = !m || entering ? 1 : m.jump ? catEase(m.launch - m.t, .12) : catEase(-m.t, .32);
  const caught = support?.sp === "ghammock";
  const sag = caught ? unload * (S.calm ? 5 : 6.8 * catEase(age, .12) -
    2.3 * catEase(age - .12, .17) + .6 * catEase(age - .29, .26) - 15 * breath * catEase(age - .55, .4)) : 0;
  const sink = !bed ? 0 : caught ? sag / bed[0] : S.calm ? (p.pose === "nap" ? .08 : .052) :
    unload * catEase(age, .13) * (.052 + amt * (.028 + energy * (.045 * catPulse(t - .08, .49) - breath * .55)));
  const drop = sink ? sink * bed[0] : 0;
  let x = p.x + p.face * s * lean + out.swing;
  const second = p.at?.id === "y_plume" && out.trap;
  if (bat || nudge || second) {
    // Carry the shoulder into range before unfolding the short foreleg.
    const point = (nudge ? shelf : toy).point;
    const unit = s * sx * catFit(catShape(S.hero), S.hat, wake);
    x = lerp(x, point.x - p.face * unit * 0.25, bat || nudge || second);
  }
  const y = p.fy - s * (0.37 * sy + rise) + drop;
  const smile = S.calm ? 0 : Math.max(petEase(p.smile), out.smile);
  const content = energy * petEase(p.smile) * wake * (1 - Math.max(gait, stretch, lift, amt));
  const knead = content * Math.sin(p.clock * Math.PI * 2.2);
  const sway = energy * (1 - 0.8 * scratch) * (0.62 + 0.24 * Math.sin(p.clock * 0.76));
  const wrap = rest * (1 - loaf) * petBeat(time - p.loafAt, -5, -3.75, -1.58, -0.14);
  const shift = rumble - 1.65 * transfer + 0.8 * stride * step + 1.5 * knead - shimmy * 4 + rest * Math.sin(p.clock * 1.1);
  head += knead * knead * 1.35 - stretch * 2.6;
  tilt += p.face * stretch * 0.12;
  if (!p.feather && (travelLook || travelHead)) out.headLook = travelHead * (m.jump ? .85 : .98);
  out.s = s; out.x = x; out.y = y; out.sx = sx; out.sy = sy; out.angle = angle * p.face; out.wake = wake;
  out.tailSide = tailSide; out.pivot = pivot; out.pivotFrom = pivotFrom; out.twist = twist; out.head = head;
  out.tilt = tilt; out.look = look; out.flick += flick; out.smile = smile;
  out.gazeY = aimY; out.knead += knead; out.ears = ears;
  out.shift += shift;
  out.haunch = haunch; out.tuck = tuck; out.sway = sway; out.wrap = Math.max(wrap, out.wrap); out.pushOff = pushOff;
  out.landing = landing; out.rearLanding = rearLanding; out.swish = !energy ? -1 : m && m.pounce ? m.t : swish;
  out.gait = gait; out.phase = phase; out.stride = stride; out.bob = bob; out.side = side;
  out.travelHead = travelHead; out.loaf = loaf; out.breath = breath; out.purring = purring;
  out.blink = Math.max(blink, out.blink, yawn, clamp01(1.65 * stretch));
  out.t = t; out.amt = amt; out.stretch = stretch; out.yawn = yawn; out.perch = perch;
  out.sink = sink; out.shimmy = shimmy; out.reach = reach; out.st = st; out.tap = tap;
  out.energy = energy; out.use = use; out.landAge = landAge; out.lift = lift;
  out.support = support; out.drop = drop; out.sling = sag;
  out.inside = bed && (!m || !m.jump || (entering ? landAge >= -m.air * .38 : m.t <= m.launch + m.air * .38));
  return out;
}
// Follow the visible body, including the jump, wiggle and tap hop. Small
// curled cats still have a fingertip-sized target.
function petBox(m = petMotion(pet)) {
  const h = pet.life.bounds, v = h.view, k = h.k, q = h.pose;
  const box = m.box ||= {};
  let left = h.hx - 35 * h.unit, right = h.hx + 35 * h.unit;
  const include = x => {
    left = Math.min(left, x - 10 * h.unit);
    right = Math.max(right, x + 10 * h.unit);
  };
  for (const key of PET_FEET_IDS) include(h.ox + k * h.points.paws[key].x);
  for (let i = 0; i < 14; i += 2) include(h.ox + k * (v.x + (v.flip ? -1 : 1) * v.scale * q.tail[i]));
  box.x = left; box.y = Math.min(h.top, h.oy + k * v.y - 64 * h.unit);
  box.w = Math.max(MIN_TAP, right - left);
  box.h = Math.max(MIN_TAP, h.oy + k * v.y - box.y + 4 * h.unit);
  return box;
}
function hearts(n) {
  if (S.calm) return;
  n = Math.min(n, 16 - roomFx.length);
  const { ox, oy, k } = roomAt, head = pet.life.bounds;
  const x = (head.hx - ox) / k, y = (head.top - oy) / k - 15;
  for (let i = 0; i < n; i++) {
    const lane = i - (n - 1) / 2;
    roomFx.push({ x: x + lane * Math.max(18, 22 * pet.k), y, startY: y, vx: lane * 14, vy: -34 - i * 6, life: .9, max: .9 });
  }
}
// Keep taps (including discovery) distinct from stroke samples and idle cues.
const TAP_HOP = 0.6, PURR_SHOW = 1.6;
function petCat(reacted = false) {
  if (!pet) return;
  const p = pet;
  p.feather = null;
  if (time - p.tapT >= TAP_HOP) p.tapT = time;
  if (!p.aside) {
    if (p.move) petGo(p, null);
    else {
      petSit(p);
      if (p.at || p.k !== petHome().k) p.homeAt = time + 3.5;
    }
  }
  p.perk = time + 3; p.until = petDelay();
  if (!reacted) beanReact(p.life, "head", 1);
  if (time > p.meowAt) { p.meowAt = time + 1.4; meow(0.05, VOICE[S.hero]); }
  if (time > p.purrAt) { p.purrAt = time + 1.3; sfx.purr(); }
  hearts(3);
  // The easter egg: pet her seven times in a row (each tap within 1.2 s of the last)
  // and the real Bean turns up in a frame.
  p.pets = time - (p.petAt ?? -9) < 1.2 ? (p.pets || 0) + 1 : 1;
  p.petAt = time;
  if (p.pets >= 7 && !S.room.own.includes("p_bean")) foundRealBean();
}
let discovery = null;
function foundRealBean() {
  S.room.own.push("p_bean");
  const here = curRoom().spots.includes("pic");
  if (here) placeThing("pic", "p_bean"); else save();
  roomPop = null;
  roomFx.length = 0;
  if (!realBean) { realBean = new Image(); realBean.src = "images/real-bean.jpg"; }
  if (!S.calm) discovery = { at: time, here, x: pet.x, y: pet.fy - PET_S * pet.k * 0.62 };
  sfx.magic();
  toast(t(here ? "found_bean" : "found_bean_away"));
}
// Outside the bedroom, return the keepsake to the Bedroom selector.
function drawDiscovery() {
  const { here, at, x, y } = discovery, age = time - at;
  const { k, ox, oy } = roomAt, beat = rewardBeat(age - 0.10);
  const tab = Math.max(64, Math.min(110, (W - 48) / 3));
  const tx = here ? ox + k * SPOT_AT.pic.x : W / 2 - tab - 8;
  const ty = here ? oy + k * SPOT_AT.pic.y : topY + 72;
  const sx = ox + k * (x < RW / 2 ? Math.min(RW - 54, x + 114) : Math.max(54, x - 114));
  const sy = oy + k * Math.max(65, y);
  const px = lerp(sx, tx, beat.u), py = lerp(sy, ty, beat.u) - 68 * k * beat.arc;
  const scale = lerp(Math.max(0.74, k * 1.15), here ? k : 0.44, beat.u) * beat.scale;
  ctx.save();
  ctx.globalAlpha *= clamp01(age / 0.10);
  ctx.translate(px, py); ctx.scale(scale, scale);
  THINGS.p_bean();
  glints(0, 0, 48, 43, age - 0.32, 6, 7);
  glints(0, 0, 48, 43, age - 0.90, 7, 8, 0.20);
  ctx.restore();
}
// Bind the gesture to the original press, even if she walks under the finger.
// main.js owns capture, the drag threshold, tap dispatch and cancellation.
function roomGesture() {
  if (!press || press.overlay || decorating || overlay) return "";
  if (press.roomGesture !== undefined) return press.roomGesture;
  const { x, y } = press, { ox, oy, k } = roomAt;
  const inside = x >= ox && x <= ox + RW * k && y >= oy && y <= oy + RH * k;
  const cat = !beanPointer?.visit && beanPointer?.b === pet.life && beanPointer.id === press.id;
  press.roomGesture = cat ? "pet" : inside ? "play" : "";
  return press.roomGesture;
}
function dragFeather(p, x, y) {
  const { ox, oy, k } = roomAt;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const tx = Math.max(12, Math.min(RW - 12, (x - ox) / k));
  const ty = Math.max(0, Math.min(RH, (y - oy) / k));
  let f = p.feather;
  if (!f || f.press !== press) {
    f = p.feather = { press, x: tx, y: ty, anchorX: tx, anchorY: ty, still: 0, weight: 0, caught: false };
    if (!S.feather) { S.feather = true; save(); }
    if (p.move || p.at || p.pose !== "sit") petGo(p, null);
    p.until = petDelay();
  }
  f.tx = tx;
  f.ty = Math.max(14, Math.min(RH - 15, ty + 34));
  if (Math.hypot(tx - f.anchorX, ty - f.anchorY) > 7) {
    f.anchorX = tx; f.anchorY = ty; f.still = 0; f.caught = false;
  }
}
function stepFeather(p, dt) {
  if (press) roomGesture();
  const f = p.feather;
  if (!f) return;
  const held = press === f.press && !overlay && !decorating && !document.hidden;
  f.weight = clamp01(f.weight + dt * (held ? 7 : -5));
  if (p.move?.target?.feather === f && !p.move.hit) {
    f.weight = 1;
    return;
  }
  if (!held && !f.weight) { p.feather = null; return; }
  // Stop tracking at the exact launch instant if this step crosses it.
  const trackTime = p.move?.pounce && !p.move.target ? Math.min(dt, Math.max(0, p.move.launch - p.move.t)) : dt;
  const follow = S.calm ? 1 : 1 - Math.exp(-19 * trackTime);
  f.x = lerp(f.x, f.tx, follow); f.y = lerp(f.y, f.ty, follow);
  if (f.caught && Math.hypot(f.tx - f.x, f.ty - f.y) > 7) f.caught = false;
  if (!held || p.move || f.caught) return;
  // Come down from the sill before chasing. Never redirect a flight in midair.
  if (p.at && !p.at.ground && petFoot(p.at.sp) && f.y > p.room.wallY && !S.calm) {
    petGo(p, petHome()); return;
  }
  const s = PET_S * p.k, dx = f.x - p.x;
  if (f.ty < p.room.wallY - 26) { f.still += dt; return; }
  if (Math.hypot(dx, f.y - p.fy + s * .24) > Math.max(112, s * .86)) {
    // Close the distance on foot. Re-evaluate the finger after gathering.
    if (!S.calm && Math.abs(dx) > 90) {
      const feet = Math.min(424, Math.max(404, f.y + 14)), face = Math.sign(dx);
      petGo(p, { x: f.x - face * 79, feet, face, k: petFloor(feet) / PET_S, chase: true });
    }
    return;
  }
  f.still += dt;
  if (f.still < 0.34 || S.calm || f.y < 308 || p.fy < p.room.wallY) return;
  const face = f.x < 0.3 * s ? -1 : f.x > RW - 0.3 * s ? 1 : Math.abs(dx) < 0.16 * s ? p.face : Math.sign(dx);
  petGo(p, { x: f.x, feet: f.y, face, k: Math.min(p.k, 0.82), catchToy: true });
  // Start at the threshold, not one whole frame before or after it.
  if (p.move) p.move.t -= Math.max(0, dt - (f.still - 0.34));
}
function drawFeather(f) {
  ctx.save(); ctx.globalAlpha *= petEase(f.weight); ctx.lineCap = "round";
  const pinned = pet.move?.target?.feather === f;
  const recoil = S.calm ? 0 : catPulse(pet.clock - (f.hitAt ?? -9), 0.19);
  const swing = pinned ? 0.34 * recoil : Math.max(-0.65, Math.min(0.65, (f.tx - f.x) / 42)) + wob(4) * 0.09;
  ctx.translate(0, 3 * recoil);
  ctx.beginPath(); ctx.moveTo(f.tx, f.ty - 34);
  ctx.quadraticCurveTo(f.x + swing * 10, f.y - 20, f.x, f.y - 10);
  fs(null, "#684469", 1.8);
  ctx.translate(f.x, f.y - 10); ctx.rotate(swing);
  for (const d of [-1, 1]) {
    ctx.save(); ctx.rotate(d * 0.41);
    oval(0, 11, 5, 12, -0.13); fs(d < 0 ? "#62DFD2" : "#FF779C", d < 0 ? "#288793" : "#B4356A", 1.8);
    line([[0, 2], [1, 17]], "#FFF5E3", 1.5); ctx.restore();
  }
  oval(0, 0, 4.6, 4.6); fs("#FFDA55", "#AF5C33", 1.7);
  ctx.restore();
}

// A finger stroking across her: a happy squint and a purr.
function roomStroke(x, y) {
  if (!pet || overlay || screen !== "room") return;
  const gesture = roomGesture();
  if (gesture === "play" && press.moved) dragFeather(pet, x, y);
  if (gesture !== "pet") return;
  if (!petHit(pet.life, x, y)) { strokeAt = null; return; }
  if (strokeAt) pet.rub += Math.hypot(x - strokeAt[0], y - strokeAt[1]);
  strokeAt = [x, y];
  if (pet.rub > 0 && (pet.rub >= 50 || time - pet.purred < 2.6)) strokePurr();
  if (pet.rub < 50) return;
  petSit(pet);
  pet.rub = 0; pet.perk = Math.max(pet.perk, time + 2);
  if (time > pet.purrAt) { pet.purrAt = time + 2.6; pet.purred = time; hearts(1); }
}

// Extra gestures drawn over the muzzle in head coordinates.
function petExpression(o) {
  if (o.bite > 0) {
    oval(0, 12 + o.bite, 3.9, 3.3 * o.bite); fs("#88314B", coatSpec(S.hero).face, 1);
    oval(0, 14, 2.5, 1.4 * o.bite); fs("#FF96A9");
  }
  if (o.chatter > 0) {
    oval(0, 12 + 3.2 * o.chatter, 3.6, 4 * o.chatter); fs("#88314B", coatSpec(S.hero).face, 1.4);
    oval(0, 12 + 5.1 * o.chatter, 2.5, 1.6 * o.chatter); fs("#FF96A9");
  }
  if (o.lick > 0) {
    oval(-4 * o.lick, 13 + (o.groom ? 3 : -3.8) * o.lick, 3.2 * o.lick, 5 * o.lick, -0.44);
    fs("#FF92AD", "#AC395F", 0.9 * o.lick);
  }
}

// Keep a single oval on the nearer support, faintest at the handoff.
function petShadow(p, m, hop) {
  const trip = p.move, s = m.s;
  const height = Math.max(hop / 7, m.lift, m.bound, trip?.flight || 0);
  if (trip?.jump && !trip.pounce) {
    const u = (trip.t - trip.launch) / trip.air, up = trip.support === trip.to;
    const ledge = up ? trip.to : trip.origin;
    // Keep the floor cue until the paws clear the lip.
    const weight = catEase((up ? u : 1 - u) - .52, .28);
    if (weight < .5) contactShadow(p.x, up ? trip.feet : trip.to.feet, s * .34, s * .057, height * .78, 1 - weight);
    else contactShadow(ledge.x, ledge.feet + m.drop, s * .34, s * .047, height * .78, weight, true);
    return;
  }
  const ledge = p.at && !p.at.ground && petLedge(p.at.sp);
  const x = m.view.x + (m.bow ? .07 * p.face * s : 0);
  const y = trip?.jump ?
    lerp(trip.feet, trip.to.feet, catSine((trip.t - trip.launch) / trip.air)) : p.fy;
  const drop = m.drop;
  contactShadow(x, y + drop, s * (.31 + .10 * m.gait + m.shadowWidth), s * (ledge ? .047 : .057), height,
    p.at?.pose === "nap" ? 1 - .65 * m.amt : 1, ledge);
}
// The stage owns floor space. Blend the skin first, then solve each loaded
// paw in that space. Never accumulate corrections into a sampled pose.
const PET_FEET_IDS = ["LF", "RF", "LH", "RH"];
// Only these two keys have a fixed clock. Read them through petSkin or
// blend them into another pose, never edit the shared records.
let petSeatedKey, petBowKey;
const petBow = () => petBowKey ||= CatRig.sample("stretch", 1.2);
// Keep stage edits off the shared rig's sampled records, including
// the two exact endpoints where blend returns one of its inputs.
function petSkin(q) {
  return { ...q, head:{ ...q.head }, legs:q.legs.map(p => ({ ...p })), body:q.body.slice(), tail:q.tail.slice() };
}
function petContact(q, view, i, x, y, amount = 1, lift = 0) {
  const paw = q.legs[i], d = view.flip ? -1 : 1;
  paw.x = lerp(paw.x, d * (x - view.x) / view.scale, amount);
  paw.y = lerp(paw.y, (y - view.y) / view.scale, amount) - lift;
  paw.pin = amount === 1 && Math.abs(lift) < 1e-9;
  if (paw.pin) view.targets[PET_FEET_IDS[i]] = { x, y };
}
function petStride(p, m, seat, view) {
  const trip = p.move, trot = trip.trot, n = m.phase / (2 * Math.PI);
  // Sample the middle of the steady portion of the authored cycle.
  const u = n - Math.floor(n - .25);
  const step = CatRig.sample(trot ? "trot" : "walk", trot ? .57 + .5 * u : .6 + .8 * u);
  const g = m.gait, profile = .18 + .82 * m.side;
  const q = petSkin(CatRig.blend(seat, step, g * profile));
  q.head.x = step.head.x * g * profile;
  q.head.y += (1 - profile) * g * (m.head + 1.6 * m.bob);
  // Scapula leads the reaching wrist. The soft underside trails it.
  const beat = Math.sin(m.phase - .32) * g, load = Math.sin(2*m.phase - .64)*g;
  const weight = (trot ? 1.5 : 1)*profile;
  portraitKnot(q,1,-1.8*beat,1.25*beat*weight);
  portraitKnot(q,2,1.5*beat,-1.45*beat*weight);
  portraitKnot(q,4,-.9*beat,.9*load*weight);
  portraitKnot(q,5,-1.2*beat,-.68*load*weight);
  q.head.y += .52*weight*load;
  q.earR += .19*load; q.earL -= .16*beat;
  q.roll += .045 * m.twist + .018*beat;
  const loadHips = Math.sin(g*Math.PI) * (trip.t<0 ? -1 : 1);
  portraitKnot(q,0,0,2*loadHips);
  portraitKnot(q,1,0,3.5*loadHips);
  q.head.y += 2.4*loadHips;
  q.look = trip.face * m.look;
  q.yaw = g * trip.face * m.travelHead * (.34 + .64 * m.side);
  for (let i = 0; i < 4; i++) {
    const f = trip.paws[i], paw = q.legs[i], start = seat.legs[i];
    paw.x = start.x; paw.y = start.y;
    petContact(q, view, i, f.wx, f.wy, f.unfold, 3.5 * Math.sin(Math.PI * f.unfold));
    paw.fold = g * f.lift;
    paw.angle = (i < 2 ? .42 : -.25) * f.lift * (1 - 2*f.swing);
    paw.pin = f.unfold === 1 && !f.lift;
    if (!paw.pin) delete view.targets[PET_FEET_IDS[i]];
  }
  // Follow the trip clock through cycle seams, including the tip's lag.
  const plume = [-31,-45,-57,-46,-54,-75,-71,-79,-78,-81,-84,-78,-88,-72];
  for (let j = 0; j < 14; j += 2) {
    const t = p.clock - j * .011, k = g * (.64 + .36 * profile);
    q.tail[j] = lerp(seat.tail[j], plume[j] + .46 * j * Math.sin(1.96 * t), k);
    q.tail[j+1] = lerp(seat.tail[j+1], plume[j+1] + .39 * j * Math.sin(2.77 * t), k);
  }
  return q;
}
function petLeap(p, m, view) {
  const trip = p.move, toy = trip.pounce, age = m.landAge;
  const start = toy ? .84 : .38, end = toy ? 1.2 : .92;
  const t = trip.t < trip.launch ? start * trip.t / trip.launch :
    age < 0 ? end + (end - start) * age / trip.air :
    end + age + (toy ? .17 : .05) * petEase((age - .18) / (toy ? .58 : .36));
  const q = petSkin(CatRig.sample(toy ? "pounce" : "jump", t));
  if (toy) {
    const focus = petBeat(trip.t,0,.18,trip.launch+.04,trip.launch+.32);
    q.look = lerp(q.look, .82, focus);
    q.gazeY = lerp(q.gazeY, 2.6, focus);
  }
  // Aim the spine along the rising or descending arc. Unwind before
  // the wrists take weight so the landing pins stay in stage space.
  if (trip.flight && !toy) {
    const pitch = .32 * Math.tanh((trip.to.feet - trip.feet) / 85) * trip.flight;
    const c = Math.cos(pitch), s = Math.sin(pitch);
    const turn = (x, y) => [c*x - s*(y+35), s*x + c*(y+35) - 35];
    for (const a of [q.body, q.tail]) for (let i=0; i<a.length; i+=2)
      [a[i], a[i+1]] = turn(a[i], a[i+1]);
    for (const pt of [q.head, ...q.legs]) [pt.x, pt.y] = turn(pt.x, pt.y);
    q.roll += pitch * .67;
  }
  // Keep the hocks braced while the forefeet gather. Settle over
  // the mittens before folding the rear pair.
  const gather = toy ? .32 : .14;
  const wind = 1 - petEase(trip.t / .14), sit = petEase((age - (toy ? .44 : .22)) / .32);
  q.gazeY = lerp(q.gazeY, m.gazeY, Math.max(sit, age < 0 ? petEase(1 - trip.flight) : 0));
  q.head.y += (wind + sit) * (m.head + .7 * Math.sin(2.83 * p.clock));
  for (let i = 0; i < 4; i++) {
    const paw = q.legs[i], sign = i % 2 ? 1 : -1;
    // Bring the paired foreprints in under the chest on small shelves.
    const catchAt = paw.front ? 0 : .095;
    const reach = paw.front ? .19 : .095;
    const hold = petEase((age - catchAt + reach) / reach);
    if (!hold) continue;
    const span = paw.front ? 22 : -19;
    const x = toy && paw.front && trip.target ? trip.target.x + trip.face * sign * 5 :
      trip.to.x + trip.face * (span + sign * 5) * view.scale;
    const y = toy && paw.front && trip.target ? trip.target.y :
      view.y - (paw.far ? 9 : 5) * view.scale;
    const fold = petEase((age - gather - (paw.front ? 0 : .21)) / (paw.front ? .21 : toy ? .23 : .19));
    if (age >= catchAt) {
      paw.x = sign * (paw.front ? 10 : 15);
      paw.y = paw.front ? -5 : -9;
    }
    petContact(q, view, i, x, y, hold * (1 - fold), 3.5 * Math.sin(Math.PI * fold));
    if (age >= catchAt && fold === 1) paw.pin = paw.front;
    if (age < catchAt) { paw.pin = false; delete view.targets[PET_FEET_IDS[i]]; }
  }
  return q;
}
function petMuzzle(q, view, p, m) {
  const mouth = CatRig.anchors(q, view).mouth, pt = petMeal(p.at);
  const lift = petWater(p.at.id) ? (6.8 + 1.8*Math.sin(m.t*4)) * (1 - m.lap) : 0;
  q.head.x += (pt.x - mouth.x) * m.dip / view.scale;
  q.head.y += (pt.y - lift - mouth.y) * m.dip / view.scale;
}
function petWork(p, m, q, view) {
  const s = view.scale, f = view.flip ? -1 : 1;
  if (m.scratch) {
    const reach = petSkin(CatRig.sample("reach", .78 + Math.min(1.28, Math.max(0, m.bout - .78))));
    reach.head.x += 7;
    q = CatRig.blend(q, reach, m.scratch);
    q.grip = m.scratch;
    const pull = Math.abs(m.rake);
    portraitKnot(q,1,2.2*m.rake,1.6*pull);
    portraitKnot(q,2,-2*m.rake,2*pull);
    q.roll += .046*m.rake;
    q.earL += .5*catPulse(m.bout-1.63,.53)*m.scratch;
    if(p.face<0) for(const paw of q.legs) if(!paw.front)
      paw.x = lerp(paw.far ? 15 : -15, paw.far ? -11 : 12, m.scratch);
    for (let i = 0; i < 2; i++) {
      const pt = petPostPoint(p.at.id, i ? -1 : 1, m.rake, m.postAngle);
      const u = m.scratch;
      q.legs[i].x = p.face * (i ? 10 : -10); q.legs[i].y = -5;
      petContact(q, view, i, pt.x, pt.y, u, 4 * Math.sin(Math.PI * u));
    }
  } else if (m.bow || m.brace || m.stretch) {
    const w = Math.max(m.bow, m.brace, m.stretch);
    const bow = petSkin(petBow());
    bow.blink = 0;
    q = CatRig.blend(q, bow, w);
    if (m.brace) {
      const taste = m.lap || m.bite, swallow = catPulse(m.t-1.45,.46)+catPulse(m.t-2.93,.51);
      const dip = m.dip*(1+.13*Math.sin(m.t*3));
      portraitKnot(q,2,2*dip,3.4*dip+1.2*taste);
      portraitKnot(q,1,-1.5*dip,-1.6*dip);
      q.earR += .45*swallow*m.brace;
      q.head.y -= (12 + 3*swallow) * m.brace;
      q.roll += .068*Math.sin(m.t*3.7)*m.brace; q.roll += .22 * m.dip;
      for (let i = 0; i < 2; i++) {
        const paw = q.legs[i];
        paw.x = lerp(i ? 10 : -10, i ? 18 : 1, w);
        paw.y = -5 - (i ? 0 : 5) * w - 3 * Math.sin(Math.PI * w);
        paw.pin = w === 1;
      }
    }
    if (m.bow) {
      const rock = m.bow*Math.sin(Math.PI*(m.matTime-.055)/PET_RAKE);
      portraitKnot(q,2,-2.4*m.press,1.9*rock);
      portraitKnot(q,1,1.5*rock,-2*rock);
      q.roll += .053*rock;
      q.earR += .3*m.press;
    }
    if (m.bow) for (let i = 0; i < 2; i++) {
      const far = !i, age = m.matTime - (far ? 0 : PET_RAKE), u = age % (2 * PET_RAKE);
      const active = age >= 0 && m.matTime < p.at.plan.pulls * PET_RAKE;
      const pull = active ? petEase(u / PET_MAT_PULL) * petEase((PET_RAKE - u) / (PET_RAKE - PET_MAT_PULL)) : 0;
      const lift = active ? catPulse(u - PET_MAT_PULL, PET_RAKE - PET_MAT_PULL) : 0;
      const floor = Math.min(RH - 4, p.fy + s * matPrintY(far));
      q.legs[i].x = i ? 10 : -10; q.legs[i].y = -5;
      petContact(q, view, i, Math.min(RW - 13, Math.max(13, p.x + f * s * matPrintX(far, pull))), floor - 6 * s, w + .45 * w * (1 - w) * (1 - 2 * w), w * lift * ((far ? 8 : 10) + 1.5*Math.sin(4*age)));
    }
  } else if (m.bat || m.nudge || m.trap) {
    const pt = (m.nudge ? m.shelf : m.toy).point, w = Math.max(m.bat, m.trap, m.nudge);
    const i = m.trap && m.toy.outcome !== "spring" ? 0 : 1;
    const dx = (pt.x - view.x) * f / s;
    // The shoulder follows the toy. The other wrist stays under the chest.
    const lean = Math.min(.86, Math.max(0, (dx - 16) / 36)) * w;
    q = CatRig.blend(q, petBow(), lean);
    q.blink = 0;
    q.head.y -= 6 * lean;
    q.roll -= .075*w;
    q.earR -= .58*w;
    portraitKnot(q,2,3.2*w,2*w);
    portraitKnot(q,0,-2*w,1.4*w);
    // Keep the airborne tuck until the reaching arm takes over.
    for (const paw of q.legs) if (paw.front) {
      paw.x = lerp(paw.x, paw.far ? -10 : 10, w);
      paw.y = lerp(paw.y, -5, w);
    }
    petContact(q, view, i, pt.x, pt.y, w, 9 * Math.sin(Math.PI * w));
  }
  return q;
}
// Fold the tail back along the wall before it reaches the frame. Move
// the head only within the shoulder span. Prints stay on their marks.
function petClearance(q, view) {
  const s = view.scale, x = view.x;
  const left = (view.flip ? RW - x : x) / s, right = RW / s - left;
  // A short tuck through the flank on narrow exits. Ease the free
  // hock into the frame as it trails the body on the way down.
  if (Math.min(left, right) < 66) {
    for (let i = 0; i < q.body.length; i += 2) {
      const a = q.body[i], edge = (a < 0 ? left : right) - 5;
      if (Math.abs(a) > edge - 8)
        q.body[i] = Math.sign(a) * (edge - 8 + 8 * Math.tanh((Math.abs(a) - edge + 8) / 8));
    }
    for (let i = 0; i < 4; i++) {
      const p = q.legs[i];
      if (!view.targets[PET_FEET_IDS[i]]) p.x = Math.max(10 - left, Math.min(right - 10, p.x));
    }
  }
  const pad = S.hat ? 35 : 34;
  q.head.x = Math.max(pad - left, Math.min(right - pad, q.head.x));
  q.head.y = Math.max(q.head.y, Math.max(34, (CAT_HAT_HEIGHT[S.hat] || 0) + 6) - view.y / s);
  for (let i = 0; i < 14; i += 2) {
    const v = q.tail[i], limit = Math.max(6, (v < 0 ? left : right) - 8.5);
    if (Math.abs(v) < .68 * limit) continue;
    const excess = Math.abs(v) - .68 * limit;
    q.tail[i] = Math.sign(v) * limit * (.68 + .32 * Math.tanh(excess / (.32 * limit)));
    q.tail[i+1] -= Math.min(excess * .25, 14) * i / 12;
  }
}
function petRig(p, m) {
  const trip = p.move, b = p.life, r = b.reaction;
  const moving = trip?.paws && m.gait > 0, leap = trip?.jump && trip.t >= 0 && trip.t < trip.travel;
  const scratch = m.use === "scratch" && m.scratch;
  const dir = moving || leap ? trip.face : scratch ? 1 : p.face < 0 ? -1 : 1;
  const view = m.view = { x: p.x + m.swing, y: p.fy + m.drop, scale: m.s / 100,
    flip: dir < 0, coat: S.hero, outfit: {hat:S.hat, neck:S.neck}, targets:{} };
  const o = beanOptions(p);
  o.blink = m.blink; o.smile = m.smile; o.content = m.watch;
  o.earL = o.earR = m.ears; o.look = -m.look; o.headLook = -(m.headLook || 0);
  o.gazeY = m.gazeY; o.nod = m.head; o.tilt = -m.tilt;
  petActivityFace(p, m, o);
  const seat = petSkin(petSeatedKey ||= CatRig.reset());
  for (let i = 0; i < 14; i += 2) seat.tail[i] *= -dir * m.tailSide;
  // Keep the plume above the silhouette as the haunch turns through
  // centre. Its tip lags the pelvis instead of flattening in projection.
  if (m.pivot != null) {
    const arch = [0,-38,0,-65,15,-78,12,-96,10,-105,0,-108,-7,-101];
    for (let j=0;j<14;j+=2) {
      const side = Math.cos(Math.PI*catEase(m.pivot+.06-.006*j,.32));
      const u = 1-side*side;
      seat.tail[j] = -dir*m.pivotFrom*(petSeatedKey.tail[j]*side+arch[j]*u);
      seat.tail[j+1] = lerp(seat.tail[j+1],arch[j+1],u);
    }
  }
  // Keep the same world paw on each diagonal when the view reverses.
  // Place one across the midline, then bring the second underneath.
  if (m.pivot != null) for (const paw of seat.legs) {
    const u = petEase((m.pivot + .105 - (paw.front === paw.far ? 0 : .16)) / .18);
    paw.x *= dir*m.pivotFrom*(1-2*u);
    paw.y -= 4*Math.sin(Math.PI*u);
    paw.pin = paw.front && (u===0 || u===1);
  }
  let q = seat;
  const nap = !p.wake, calm = S.calm;
  if (calm) {
    if (nap || m.use === "roll" || m.use === "roost") q = petSkin(CatRig.sample(nap ? "curl" : "loaf", 0, {calm:true}));
    q.look = .4 * dir * p.face; q.smile = r ? .78 : .12;
  } else {
    const rest = Math.max(m.roll, m.loaf), sleep = 1 - p.wake;
    if (moving) q = petStride(p, m, seat, view);
    else if (leap) q = petLeap(p, m, view);
    else if (m.roll || m.rollHip) {
      q = CatRig.sideLie(seat, m.rollHip, m.roll, m.cheek, m.rollAge);
    } else if (sleep || rest) {
      const curl = sleep >= rest, age = p.clock % 3;
      const low = petSkin(CatRig.sample(curl ? "curl" : "loaf", 3 + age));
      q = CatRig.blend(m.stretch || m.nudge ? petWork(p, m, q, view) : q, low, Math.max(sleep, rest));
    } else if (m.groom && b.action?.name === "wash") {
      q = petSkin(CatRig.sample("groom", Math.max(0, b.now - b.action.at)));
      q.tail = seat.tail;
    } else {
      if (m.chase) view.x += dir * m.chase * (m.toy.distance + .15 * m.s);
      view.y -= m.bound * .106 * m.s + (o.hop || 0) * view.scale;
      if (m.bound) {
        // On the way out the toes reach under the toy. On the return
        // tuck the forefeet, then extend them just before touching down.
        const air = m.bound, back = m.t > (m.toy.outcome === "pounce" ? 2.9 : 2.6);
        q = CatRig.blend(q, petBow(), air * .56);
        q.blink *= .12;
        for (let i = 0; i < 2; i++) {
          q.legs[i].y -= air * (back ? 7 : 3);
          q.legs[i].pin = false;
        }
      }
      q = petWork(p, m, q, view);
    }
    const free = 1 - Math.max(m.gait, leap ? 1 : 0, sleep, rest, m.scratch, m.groom);
    const turn = -(o.headLook || 0) * dir;
    q.head.x += free * (5 * turn - dir * (o.shift + 18 * o.lean));
    q.head.y += free * (o.nod + .7 * Math.sin(2.83 * p.clock) + 3 * m.bite);
    q.roll -= free * dir * o.tilt;
    q.yaw = Math.min(1, Math.max(-1, q.yaw + free * .41 * turn));
    q.look = lerp(q.look, -dir * o.look, free);
    q.gazeY = leap ? q.gazeY : o.gazeY;
    q.blink = Math.max(q.blink * (1 - o.peekEyes), o.blink, m.blink);
    q.pupil = o.pupil || 1;
    q.nose = o.nose; q.smile = Math.max(q.smile, o.smile);
    q.yawn = Math.max(o.yawn || 0, m.yawn); q.content = Math.max(q.content, o.content);
    q.earL += dir > 0 ? o.earR + p.follow.right : o.earL + p.follow.left;
    q.earR += dir > 0 ? o.earL + p.follow.left : o.earR + p.follow.right;
    if (m.pivot != null && !leap) {
      const shift = m.twist * dir * (1 - m.gait);
      q.roll += .076 * shift;
      portraitKnot(q,0,5*shift,1.7*Math.abs(shift));
      portraitKnot(q,1,4*shift,-1.3*Math.abs(shift));
      portraitKnot(q,2,-3*shift,2*shift);
      q.head.x -= 3*shift;
    }
    if (m.watch) {
      for (let i = 2; i < 14; i += 2) {
        q.tail[i] = lerp(q.tail[i], -21 - 1.18 * i, m.watch);
        q.tail[i+1] = lerp(q.tail[i+1], -4 + .095 * i * i + .8 * Math.sin(.9 * p.clock - i * .02), m.watch);
      }
    }
    if (m.dip) petMuzzle(q, view, p, m);
    const knead = m.knead || o.kneadL;
    if (knead && free) for (let i = 0; i < 2; i++) {
      const load = knead * (i ? -1 : 1) * free;
      q.legs[i].y -= 6 * Math.max(0, load) + 1.6 * Math.min(0, load);
      q.legs[i].pin = load < 0;
    }
    const release = p.releaseCue && 1 - petEase((p.clock - p.releaseCue.at) / .22);
    if (free && (!trip || release) && !m.stretch && !m.groom) {
      const cue = release ? p.releaseCue : beanOffsets(b), age = r ? b.now - r.at : -1;
      const amount = release || petEase((p.clock - (p.stopped ?? -1)) / .18);
      if (cue.stretch) q = CatRig.blend(q, petSkin(petBow()), cue.stretch * amount);
      for (let i = 0; i < 2; i++) {
        const w = m.tapPaw ? ((i ? 1 : -1) === p.pawSide * dir ? m.tapPaw : 0) :
          ((i ? dir : -dir) > 0 ? cue.pawL : cue.pawR) / 1.55;
        const lift = w * amount * petFreePaws(p, m.use) * (1 - m.amt);
        q.legs[i].x += (i ? 13 : -13) * lift; q.legs[i].y -= 21 * lift;
      }
      if (r?.zone === "chin") {
        const w = petBeat(age, 0, .2, .73, 1.05);
        q.head.y -= 3 * w; q.blink = Math.max(q.blink, w);
      }
      if (r?.zone === "back") strokeBack(q,age,-dir*r.side);
    }
    const breath = (1 - Math.max(q.gait, q.curl, q.stand)) * m.breath * 60;
    for (let j = 11; j <= 15; j += 2) q.body[j] -= breath;
    for (let j = 4; j < 14; j += 2) {
      const lag = j * .01, a = p.clock - lag;
      const tilt = m.tailWag(lag) + beanTail(b, lag, false);
      q.tail[j] += (1 - m.watch) * (1 - q.curl) * j * (.22 * Math.sin(a * 1.8) + tilt);
      q.tail[j+1] -= j * (tilt + .24 * m.tip);
    }
  }
  // A touch can interrupt the wipe while the wrist is over an eye.
  // Release that exact silhouette before the first step of a new trip.
  if (!calm && p.washPose && q.kind !== "groom") {
    const u = petEase((p.clock - p.washAt) / .2);
    if (u < 1 && !Object.keys(view.targets).length) q = petSkin(CatRig.blend(p.washPose, q, u));
  }
  petClearance(q, view);
  // Stationary wrist contacts follow the support. A claw dragging
  // along cloth and an airborne reach are separate from floor stance.
  if (!moving && !leap) for (const paw of q.legs) {
    if (m.bound || m.knead || m.tapPaw || m.bow && paw.front && paw.x !== matPrintX(paw.far,0) ||
        !q.gait && !q.stand && paw.front && paw.y !== -5) paw.pin = false;
  }
  return q;
}
function petHit(b, x, y) {
  const h = b.bounds, v = h.view;
  if (!v) return;
  const u = (x - h.ox) / h.k, w = (y - h.oy) / h.k;
  if (u < 0 || u > RW || w < 0 || w > RH) return;
  if (h.rim && w >= h.rim) return;
  const part = CatRig.hitTest(ctx, h.pose, u, w, v);
  if (!part) return;
  const zone = part.length === 2 ? "paw" : part === "tummy" ? "belly" : part === "ear" ? "head" : part;
  return { zone, side: u > v.x ? -1 : 1 };
}
function drawPetBody(p, m) {
  const q = petRig(p, m), v = m.view;
  if (q.kind === "groom" && m.groom) { p.washPose = q; p.washAt = p.clock; }
  if (m.scratch) drawPetRakes(p.at.id, m);
  if (m.bat && p.at.id === "y_track") {
    ctx.save(); petToyTransform(m.toy); petTrackRim(); ctx.restore();
  }
  petShadow(p, m, p.options.hop);
  const h = p.life.bounds, ratio = cv.width / W || 1, root = ctx.getTransform();
  const a = h.points = CatRig.draw(ctx, q, v);
  if (m.bite || m.chatter || m.use === "eat" && m.lick) {
    ctx.save(); ctx.translate(a.mouth.x, a.mouth.y); ctx.rotate(a.hat.angle);
    ctx.scale(v.scale, v.scale); ctx.translate(0, -13);
    petExpression(m); ctx.restore();
  }
  h.ratio = ratio; h.pose = q; h.view = v;
  h.ox = root.e / ratio; h.oy = root.f / ratio; h.k = root.a / ratio;
  h.unit = h.k * v.scale; h.a = -h.unit;
  h.hx = h.ox + h.k * a.hat.x; h.hy = h.oy + h.k * a.hat.y;
  h.nx = h.ox + h.k * a.nose.x; h.ny = h.oy + h.k * a.nose.y;
  h.top = h.hy - (Math.max(35, CAT_HAT_HEIGHT[S.hat] || 0) + 32 * Math.abs(q.roll)) * h.unit;
  h.rim = m.inside && ["b_box","b_basket"].includes(m.support.id) ? v.y - 4 : null;
  if (m.matWeight && p.at.id) drawMatFluff(p, m);
}
// Reuse the actual front edge of her bed, above her paws and curled tail.
function drawPetRim(at, m) {
  const { sp, id } = at, a = SPOT_AT[sp];
  if (sp === "cush" && id !== "c_bean") return;
  if (id === "gm_nest") {
    // The mask already protects the basket. Only the piping crosses her paws.
    ctx.save(); ctx.translate(a.x, a.y); nestEdge(m.sling, m.swing); ctx.restore();
    return;
  }
  if (sp === "ghammock") {
    drawThing(sp, id, m);
    return;
  }
  ctx.save(); ctx.translate(a.x, a.y); bedSquash(m, id); ctx.beginPath();
  if (id === "b_box") ctx.rect(-35, -37, 70, 38);
  else {
    const w = id === "b_basket" ? 37 : id === "b_cave" ? 22 : 29;
    const h = id === "b_cave" ? 1 : id === "b_basket" ? 26 : PET_BEDS[id][0] - 3;
    ctx.moveTo(-w, -h - 7); ctx.quadraticCurveTo(0, -h + 5, w, -h - 7);
    ctx.lineTo(w, 5); ctx.lineTo(-w, 5);
  }
  ctx.clip(); THINGS[id](); ctx.restore();
}
// Draw from the original rug every time. Pin the back edge and pull
// the pattern in with the hem. The last fold trails the wrist.
function drawBunchedMat(fn, id, m) {
  const blue = id === "u_stripe" || id === "kru_stripe";
  const pink = id === "u_paw" || id === "u_rainbow", lemon = id === "kru_lemon";
  const shade = blue ? "#5F86C9" : pink ? "#C45483" : lemon ? "#D9A441" : "#D76E43";
  const cloth = blue ? "#D3E6FF" : pink ? "#FFBDD4" : lemon ? "#FFED93" : "#FFC796";
  const press = m.press;
  ctx.save();
  ctx.translate(-96, 0); ctx.scale(1 - .043 * press, 1); ctx.translate(96, 0);
  fn();
  const flip = Math.max(0, m.flip);
  if (flip) {
    ctx.save(); ctx.globalAlpha *= Math.min(1, 4 * flip);
    ctx.translate(96, 0); ctx.scale(flip, flip);
    ctx.beginPath(); ctx.moveTo(-25, 16);
    ctx.quadraticCurveTo(-8, 14, -1, -5);
    ctx.quadraticCurveTo(-19, -22, -25, 16);
    fs(cloth, shade, 2.3);
    ctx.restore();
  }
  const kitchen = pet.at.sp === "krug";
  const x = kitchen ? 61 : 44;
  for (let i = 0; press && i < (kitchen ? 2 : 3); i++) {
    const h = press * (1 - .13 * i);
    ctx.save();
    ctx.translate(x + i * 15 - 10 * h, kitchen ? 0 : 4);
    ctx.globalAlpha *= Math.min(1, 1.65 * h);
    ctx.scale(h, 1 - i * .11);
    ctx.beginPath(); ctx.moveTo(-8, 12);
    ctx.bezierCurveTo(-4, 9, -10, -12, -3, -16);
    ctx.bezierCurveTo(9, -22, 13, 10, 6, 12);
    ctx.quadraticCurveTo(1, 4, -8, 12);
    fs(cloth, shade, 1.7);
    ctx.beginPath(); ctx.moveTo(-4, 3); ctx.quadraticCurveTo(-7, -18, 0, -13);
    fs(null, "#FFF9DE", 3);
    ctx.restore();
  }
  ctx.restore();
}
function drawMatFluff(p, m) {
  const unit = m.s / 100;
  for (let i = 0; i < p.at.plan.pulls; i++) {
    const u = (m.matTime - i * PET_RAKE - PET_MAT_PULL) / .51;
    if (u < 0 || u >= 1) continue;
    const x = p.x + matPrintX(!(i % 2), 1) * unit;
    const y = p.fy + matPrintY(!(i % 2)) * unit;
    ctx.save(); ctx.globalAlpha *= m.matWeight;
    particle("puff", x + 68 * u, y - 23 * catArc(u, 1), 12, u, 1, i + u * 4);
    particle("puff", x + 88 * u, y - 10 * catArc(u, 1), 9, u, i % 2 ? 0 : 1, -5 * u);
    ctx.restore();
  }
}
// Paint underneath the paws. The tracks fade on the next stroke.
function drawPetRakes(id, m) {
  for (let i = 0; i < 4; i++) {
    const age = m.bout - PET_RAKE_START - i * PET_RAKE, side = i % 2 ? -1 : 1;
    if (age < 0 || age > 0.55) continue;
    const pt = m.fibre || (m.fibre = {});
    const depth = petEase(age / PET_PULL);
    if (age < .4) {
      petPostPoint(id, side, side * depth, m.postAngle, pt);
      ctx.save(); ctx.globalAlpha *= m.scratch * (1 - catSine((age - PET_RAKE) / .16));
      ctx.translate(pt.x, pt.y); ctx.rotate(m.postAngle);
      ctx.beginPath();
      for (let d = -1.5; d <= 1.5; d += 3) { ctx.moveTo(d, 0); ctx.lineTo(d, -PET_POST_PULL * depth); }
      fs(null, "#FFF7D9", 1.7);
      ctx.restore();
    }
    const fall = (age - PET_PULL) / .35;
    if (fall < 0) continue;
    const release = PET_RAKE_START + i * PET_RAKE + PET_PULL;
    petPostPoint(id, side, side, petPostAngle(release), pt);
    ctx.save(); ctx.globalAlpha *= m.scratch;
    for (let j = 0; j < 3; j++) {
      const x = pt.x - (55 + 16 * j) * fall;
      const y = pt.y + 55 * fall * fall - (21 + 22 * j) * fall;
      particle("splinter", x, y, 13 - j, fall, j === 1 ? 0 : 1, i + (j - 1.4) * fall * 8);
    }
    ctx.restore();
  }
}
function drawPetPlay(p, m) {
  const { dip, amt } = m;
  const { id } = p.at;
  ctx.save();
  if (dip && !S.calm) {
    const water = petWater(id), pt = petMeal(p.at);
    const f = clamp01((m.hitAge ?? Infinity) / (water ? .28 : .42));
    if (water && m.lap) {
      const lip = p.life.bounds.points.mouth;
      const reach = Math.max(0, pt.y - lip.y);
      oval(lip.x, lip.y + reach * .43, 2.7 * m.lap, 3.4 * m.lap + reach * .42);
      fs("#FF92AD", "#AC395F", .85 * m.lap);
    }
    ctx.globalAlpha *= amt * (1 - f) ** 2;
    if (water) {
      if (f) { oval(pt.x, pt.y, 10 * f, 3 * f); fs(null, "#E1FAFF", 1.4); }
    } else if (f) for (const d of [-1, 1]) {
      oval(pt.x + d * f * 23, pt.y - catArc(f, 1) * (d > 0 ? 14 : 9), 2.5 * (1 - f), 1.9 * (1 - f), f * 5);
      fs("#FFC169", "#A55F33", 1 - f);
    }
  }
  ctx.restore();
}
const petFront = sp => PET_USES[sp] === "bat" || PET_USES[sp] === "eat";
// Keep the footprint level as the ball or mouse rolls around (0, -10).
function toyShadow(width, angle) {
  ctx.save();
  if (angle) { ctx.translate(0, -10); ctx.rotate(-angle); ctx.translate(0, 10); }
  contactShadow(0, 0, width, 2.7, 0);
  ctx.restore();
}
function petToyTransform({ pivot, angle }) {
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(angle); ctx.translate(0, 10);
}
function drawPetFront(sp, p, m) {
  const id = roomShow(sp);
  if (!id) return;
  ctx.save();
  const toy = p.at?.sp === sp && m.toy || petVisibleToy(p, sp);
  if (toy) {
    petToyTransform(toy);
    ctx.translate(-SPOT_AT[sp].x, -SPOT_AT[sp].y);
  }
  if (id === "kb_fountain") {
    // Fixed spout on the far bank, shallow back rim under the nose.
    // The tongue and contact rings are in the final foreground pass.
    const at = SPOT_AT[sp];
    ctx.translate(at.x, at.y);
    poly([[-24,-14],[24,-14],[18,0],[-18,0]]); fs("#BFEBDD", "#3E9C82", 2.6);
    ctx.beginPath(); ctx.moveTo(-24, -14);
    ctx.bezierCurveTo(-16, -14, 20, -22, 24, -14);
    ctx.bezierCurveTo(24, -7, -24, -7, -24, -14); fs("#8CC4FF", "#3E9C82", 2);
    ctx.translate(20, 0);
    rr(-4, -30, 8, 16, 3); fs("#FFFFFF", "#3E9C82", 2);
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 3; i++) {
      const u = S.calm ? .4 : (time * .8 + i / 3) % 1;
      ctx.globalAlpha = alpha * (1 - u); oval((i - 1) * 3, -32 - u * 8, 2.4, 2.4); fs("#8CC4FF");
    }
  } else drawThing(sp, id, m, toy);
  ctx.restore();
}
function clipRoom() {
  rr(0, 0, RW, RH, 20 / roomAt.k); ctx.clip();
}
function drawRoomPet(p, order, m) {
  const { x, y, s, purring } = m;
  // Skip the costly rounded clip for the many coat strokes whenever
  // her silhouette fits safely inside. Keep it for the foreground props.
  const clipCat = Math.min(x, RW - x) < 0.7 * s + 20 / roomAt.k || p.fy + s * 0.1 > RH || m.roll > 0 || m.dip > 0;
  ctx.save();
  if (clipCat) clipRoom();
  // Mask to the very same quadratic used to paint the sling. The
  // posts stay fixed while the middle takes the load.
  const support = m.support;
  const rim = m.inside && p.room.spots.includes(support.sp) && roomShow(support.sp) === support.id;
  const cloth = rim && support.sp === "ghammock";
  if (cloth) {
    ctx.save();
    const a = SPOT_AT.ghammock;
    ctx.translate(a.x, a.y);
    if (support.id === "gm_nest") nestEdge(m.sling, m.swing, true);
    else hammock(null, null, null, m.sling);
    ctx.clip();
    ctx.translate(-a.x, -a.y);
  }
  drawPetBody(p, m);
  if (cloth) ctx.restore();
  if (!clipCat) clipRoom();
  if (rim) drawPetRim(support, m);
  if (m.tableFront) drawThing("ktable", m.tableFront, m);
  if (roomFit < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - petEase(roomFit);
    for (const sp of order) if (petFront(sp)) drawPetFront(sp, p, m);
    ctx.restore();
  }
  if (m.dip && p.room.spots.includes(p.at.sp)) drawPetPlay(p, m);
  if (!S.calm && purring >= 0 && purring < PURR_SHOW && p.wake > 0.5) {
    const a = Math.sin(purring / PURR_SHOW * Math.PI) * 0.55;
    ctx.strokeStyle = "rgba(255,92,138," + a + ")"; ctx.lineWidth = Math.max(1.5, 3 * p.k); ctx.lineCap = "round";
    for (const d of [-1, 1]) for (let i = 0; i < 2; i++) {
      const r = s * (0.34 + i * 0.07) + 4 * (1 - Math.cos(purring * 10));
      ctx.beginPath(); ctx.arc(x, y, r, d > 0 ? -0.35 : Math.PI - 0.35, d > 0 ? 0.35 : Math.PI + 0.35); ctx.stroke();
    }
  }
  if (m.wake < 0.5 && p.pose === "nap" && !S.calm) {
    const zt = (p.clock * 0.45) % 1;
    ctx.globalAlpha = Math.sin(zt * Math.PI) * 0.8 * petEase(1 - 2 * m.wake);
    label("z", x + s * 0.40 + zt * 8, y - s * 0.45 - zt * 22, Math.round(12 + p.k * 7 + zt * 6), INK, 900);
    ctx.globalAlpha = 1;
  }
  // An ascending head can overtake even a correctly spawned heart.
  // Limit only the painted position, preserving the time-based trajectory.
  if (roomFx.length) {
    const room = ctx.getTransform(), h = p.life.bounds;
    const ceiling = (h.top * h.ratio - room.f) / room.d - 15;
    for (const f of roomFx) particle("heart", f.x, Math.min(f.y, ceiling), 22, 1 - f.life / f.max, 2);
  }
  if (p.feather) drawFeather(p.feather);
  ctx.restore();
  return petBox(m);
}
// Reuse stationary hit boxes, but rebuild the stack in live occlusion
// order. A prop can move behind Bean as soon as she arrives.
const visitBoxes = {};
function petFrontInk(sp, x, y) {
  if (!petFront(sp)) return false;
  const id = roomShow(sp), at = SPOT_AT[sp], { ox, oy, k } = roomAt;
  const toy = petVisibleToy(pet, sp);
  const dx = (x - ox) / k - (toy ? toy.pivot.x : at.x);
  const dy = (y - oy) / k - (toy ? toy.pivot.y + 10 : at.y);
  if (id === "gy_bubbles" || id === "y_plume") return Math.abs(dx) < 24 && dy > -41 && dy < 2;
  if (id === "kb_duck") return Math.abs(dx) < 29 && dy >= -21 && dy < 2 || Math.abs(dx - 21) < 10 && dy >= -31 && dy < -16;
  if (id === "gy_ball" || id === "y_yarn") return Math.hypot(dx, dy + 10) < 12;
  if (id === "kb_fountain") return Math.abs(dx) < 25 && dy >= -19 && dy < 1 ||
    Math.abs(dx - 20) < 6 && dy >= -34 && dy < -14;
  if (sp === "bowl" || sp === "kbowl") return Math.abs(dx) < 28 && dy > -27 && dy < 2;
  return Math.abs(dx) < 30 && dy > -30 && dy < 2;
}
function visitButton(sp, p) {
  const { k, ox, oy } = roomAt, site = sp === "fir" ? firSite(p.room) : null;
  let box = visitBoxes[sp];
  const bounds = petFront(sp) && ITEM_BOX[roomShow(sp)];
  if (!box || box.k !== k || box.ox !== ox || box.oy !== oy || box.site !== site || box.bounds !== bounds) {
    // Include both slanted corners of the panes (66 + .64 * 57).
    const [x, y, w, h] = sp === "sun" ? [BEAM_X - 103, BEAM_Y - 30, 206, 60] :
      site ? firRect(site) : sp === "sill" ? [192, 49, 140, 132] : spotRect(sp);
    const extra = bounds ? SPOT_AT[sp].box[1] - bounds[1] : 0;
    box = visitBoxes[sp] = { bounds, ...tapBox(ox + x * k, oy + (y - extra) * k, w * k, (h + extra) * k),
      k, ox, oy, site, visit: sp, label: "Visit " + (sp === "sun" ? "sunbeam" : sp === "fir" ? "Christmas tree" : t("rs_" + sp)), onTap: () => petVisit(sp) };
  }
  if (petFront(sp)) {
    const pivot = petVisibleToy(p, sp)?.pivot;
    box.baseX ??= box.x; box.baseY ??= box.y;
    box.x = box.baseX + (pivot ? k * (pivot.x - SPOT_AT[sp].x) : 0);
    box.y = box.baseY + (pivot ? k * (pivot.y + 10 - SPOT_AT[sp].y) : 0);
  }
  buttons.push(box);
}
function petButtons(p, box) {
  if (decorating) return;
  const spots = petSpots(p.spots || (p.spots = []));
  if (spots.includes("sun")) visitButton("sun", p);
  for (const sp of spots) if (sp !== "sun" && (!petFront(sp) || p.at?.sp === sp)) visitButton(sp, p);
  box.bean = p.life; box.onTap = petCat; box.label = "Pet " + catName(S.hero);
  buttons.push(box);
  for (const sp of spots) if (petFront(sp) && p.at?.sp !== sp) visitButton(sp, p);
}
function petBusy(p) {
  // The awake plume and drifting sleep mark both need every frame.
  if ((!S.calm && !overlay) || p.feather) return true;
  return !!beanBusy(p.life) || !!p.move || p.wake !== (p.pose === "nap" ? 0 : 1) || p.energy > 0 ||
    (p.smile > 0 && p.smile < 1) || (p.rest > 0 && p.rest < 1) ||
    (p.stop !== Infinity && time - p.stop < PET_BLEND) || (!!p.at && time - p.since < PET_BLEND);
}

// The seasonal present never uses up a Daily nap reward.
function giveChristmasGift() {
  if (!HATS.some(q => q.id === "santa") || !NECKS.some(q => q.id === "sweater")) return;
  if (!S.hats.includes("santa")) S.hats.push("santa");
  if (!S.necks.includes("sweater")) S.necks.push("sweater");
  S.xmasGift = xmasYear;
  save();
  overlay = { kind: "gift", christmas: true, key: S.hero, at: time, t: 0, delay: 0 };
}
function drawChristmasGift(x, y, w, beat) {
  const cx = W / 2;
  oval(cx, y + 127, 78, 62); fs("#E5F6F4");
  drawCat(cx, y + 135, 124 * beat.scale, overlay.key, { wake: cardWake(overlay), still: true, wag: 0, seed: 4, hat: beat.landed ? "santa" : S.hat, neck: beat.landed ? "sweater" : S.neck });
  drawPresent(cx + 57, y + 179, 34, true);
  fitLabel(t("xmas_set"), cx, y + 211, 16, w - 26, INK, 800);
  fitLabel(t("xmas_saved"), cx, y + 232, 14, w - 26, SOFT, 700);

}

/* ---------- the daily cat gift ----------
   One daily habit: winning today's Daily nap. Once she has, her cat holds a small present on
   the home screen; tapping it opens it. Each Daily nap won is one day of the gift week
   (markDaily in core.js counts it); day 7 is a bigger present. Missing a day takes nothing
   away: the week just carries on from where she is. The gift week card opens from Home. */
const giftReady = () => S.gift.waiting > 0;
// Open the oldest first. Even if a new week has begun, her golden day 7 still waits.
const giftDay = () => 1 + (S.gift.day + 7 - S.gift.waiting % 7) % 7;
const giftCatKey = () => S.hero;                              // her own cat brings it
// Every week follows the same order. Use the first missing piece in an
// open room, falling back to coins if she already has the whole shelf.
function rollGift(day) {
  const coins = [0, 30, 0, 40, 0, 50, 0, 150][day];
  const pu = day === 2 ? "hint" : day === 6 ? "treat" : day === 7 ? jarGift(3) : "";
  const cap = day === 4 ? 520 : day === 7 ? 1000 : 0;
  const item = cap && ROOM_ITEMS.find(it => it.price > 0 && !it.secret && it.price <= cap &&
    !isPiece(it.spot) && !roomOwns(it.id) && roomOpen(roomOfSpot(it.spot)));
  return { coins: day === 4 && !item ? 60 : coins, pu, item: item?.id || "" };
}
function openGift() {
  if (!giftReady() || overlay) return;
  const day = giftDay(), key = giftCatKey(), got = rollGift(day);
  S.coins += got.coins;
  if (got.pu) S.pu[got.pu]++;
  if (got.item && !S.room.own.includes(got.item)) S.room.own.push(got.item);
  S.gift = Object.assign({}, S.gift, { last: todayKey(), waiting: S.gift.waiting - 1 });
  S.stats.gifts++;
  save();
  sfx.magic();
  homeCat.squishT = stageTime();                                // her cat on the home screen gives a little happy squish
  overlay = { kind: "gift", t: 0, delay: 0, at: time, day, key, got };
}
const roomBusy = () => (!!pet && petBusy(pet)) || roomFx.length > 0 || (decorating && !!roomFocus && !S.calm && !overlay) || roomFit !== (decorating ? 1 : 0);

/* ---------- the room screen ---------- */
// A small wrapped present, standing on x, y (in whatever units are in use). Day 7's is golden.
const GOLD_WRAP = ["#FFD23F", "#B8860B", "#FF5C8A"], PINK_WRAP = ["#FF8FB3", "#B02567", "#FFD23F"];
function drawPresent(x, y, s, big) {
  const box = big ? GOLD_WRAP : PINK_WRAP;
  rr(x - s / 2, y - s * 0.78, s, s * 0.78, s * 0.1); fs(box[0], box[1], Math.max(1.5, s * 0.07));
  rr(x - s * 0.6, y - s * 0.96, s * 1.2, s * 0.24, s * 0.08); fs(box[0], box[1], Math.max(1.5, s * 0.07));
  ctx.fillStyle = box[2]; ctx.fillRect(x - s * 0.08, y - s * 0.95, s * 0.16, s * 0.93);
  for (const d of [-1, 1]) { oval(x + d * s * 0.2, y - s * 1.06, s * 0.2, s * 0.12, d * 0.5); fs(box[2], box[1], Math.max(1.2, s * 0.05)); }
}
// The row of rooms at the top of My room. A room not open yet says when it opens.
function drawRoomTabs(y) {
  const width = Math.min(408, W - (decorating && shortWide() ? 152 : 40)), tw = width / 3;
  const left = decorating && shortWide() ? W - 20 - width : (W - width) / 2;
  chipIndicator("room", ROOMS.indexOf(curRoom()), left + tw / 2, y + 42, tw);
  ROOMS.forEach((R, i) => {
    const x = left + i * tw, open = roomOpen(i), name = t("room_" + i), on = curRoom() === R;
    fitLabel(name, x + tw / 2 - (open ? 0 : 7), y + 22, 16, tw - (open ? 4 : 24), on ? INK : SOFT, on ? 900 : 700);
    buttons.push({ x, y, w: tw, h: 48, label: open ? name : t("room_locked", name, ROOM_OPEN_AT[i]), state: on, onTap: () => {
      if (!open) { toast(t("room_locked", name, ROOM_OPEN_AT[i])); sfx.no(); return; }
      if (S.roomView !== i) { S.roomView = i; rowScroll.decor = rowScroll.pick = 0; save(); }
    } });
    if (!open) {                                              // a small padlock
      const lx = x + tw - 13, ly = y + 20;
      ctx.strokeStyle = SOFT; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(lx, ly - 2, 3.2, Math.PI, 0); ctx.stroke();
      rr(lx - 4.5, ly - 2, 9, 7, 2); ctx.fillStyle = SOFT; ctx.fill();
    }
  });
}
let roomAt = { k: 1, ox: 0, oy: 0 };
let decorating = false;                           // decorate mode: the spots show; Done hides them again
// The picker sheet at the bottom of the screen: the size of its tiles and its height.
function sheetSize() {
  const small = H < 640, tw = small ? 88 : 92, th = small ? 100 : 116;
  return { tw, th, h: 64 + th + 12 + safeArea().b };
}
// Fit the room between navigation and the sheet. On very short screens
// Preview gives the whole height to the room until she returns to the items.
let roomFit = 0;                                  // 0: the room as it opens, 1: room made for the picker sheet
// Use the full height beside the picker on a sideways phone.
function roomPreviewWidth() {
  return W > H && W >= 480 ? Math.min(W - 272, (H - topY - safeArea().b - 20) * RW/RH + 32) : 0;
}
function roomLayout(side = 0) {
  if (side) {
    const k = (side - 32) / RW;
    return { k, ox: 16, oy: (H + topY - safeArea().b - RH*k) / 2 };
  }
  const top = topY + (decorating && !shortWide() ? 112 : 64), full = tabTop() - 80;
  if (roomPreviewWidth() && H < 560) {
    // Keep the navigation tabs in place, with the controls alongside the
    // room instead of taking another row out of its height.
    const k = Math.min((W - 300) / RW, Math.max(88, tabTop() - top - 14) / RH);
    const panel = Math.max(W * .45, RW * k + 32);
    return { k, ox: (panel - RW * k) / 2, oy: top + 3, panel };
  }
  // A short portrait needs the entire space above the sheet for the preview.
  const sheetTop = H - sheetSize().h - 12;
  if (overlay?.kind === "roompick" && (overlay.preview || sheetTop < top + 190)) {
    const end = overlay.preview ? H - safeArea().b - 76 : sheetTop;
    const k = Math.min((W - 24) / RW, (end - topY - 8) / RH);
    return { k, ox: (W - RW * k) / 2, oy: (topY + end - RH * k) / 2, solo: true };
  }
  const bottom = lerp(full, Math.min(full, Math.max(top + 88, sheetTop)), petEase(roomFit));
  const availH = Math.max(60, bottom - top);
  // Leave just the white frame and a small gutter around the open room.
  const k = Math.max(0.2, Math.min((W - 16) / RW, availH / RH));
  return { k, ox: (W - RW * k) / 2, oy: top + Math.max(0, (availH - RH * k) * 0.5) };
}
// The part of a thing to outline or light up: most fill their spot's box; a few are much smaller.
const ITEM_BOX = { y_plume: [-26, -42, 52, 46], gy_bubbles: [-28, -42, 56, 46], kb_duck: [-34, -34, 68, 38],
  r_small: [-40, -108, 80, 112], r_tall: [-44, -210, 88, 214], gh_box: [-24, -136, 48, 140], gh_bath: [-30, -66, 60, 70] };
const boxFor = (spot, id) => (id && ITEM_BOX[id]) || (!id && SPOT_AT[spot].gbox) || SPOT_AT[spot].box;
// Decorate already sends her to petAside via petGo. Let that trip finish,
// including any pivot or jump, even if the picker changes halfway there.
function pickerFade({ spot, id }, m) {
  const at = SPOT_AT[spot];
  const [bx, by, w, h] = boxFor(spot, id);
  // Room units, including the trailing tail and the longer walking pose.
  const { x, y, s, tailSide } = m, half = s * (.35 + .14 * m.gait * m.side);
  const left = x - Math.max(half, .55 * s * tailSide), right = x + Math.max(half, -.55 * s * tailSide);
  const top = y - (.55 + .42 * m.scratch) * s, bottom = y + .43 * s;
  const dx = Math.min(right - (at.x + bx), at.x + bx + w - left);
  const dy = Math.min(bottom - (at.y + by), at.y + by + h - top);
  // Ease back to full opacity over the last nine units of overlap.
  return (S.calm ? .65 : 1) * petEase(Math.min(dx, dy) / 9);
}
// Fade her as one silhouette. Lowering alpha on each coat stroke would
// still leave the overlapping layers almost opaque. Copy at device scale.
let pickerSheet = null;
const PICKER_FADE = .14, PICKER_READY = .18;
function drawPickerPet(p, order, m, fade) {
  const sheet = pickerSheet || (pickerSheet = document.createElement("canvas"));
  const { a, d, e, f } = ctx.getTransform();
  const x = Math.floor(e), y = Math.floor(f);
  const w = Math.ceil(RW * a) + 1, h = Math.ceil(RH * d) + 1;
  if (sheet.width !== w) sheet.width = w;
  if (sheet.height !== h) sheet.height = h;
  sheet.getContext("2d").drawImage(cv, x, y, w, h, 0, 0, w, h);
  const bounds = drawRoomPet(p, order, m);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const age = time - (roomTry.at ?? -Infinity);
  // Start clearing on the selection paint. The first coat is already
  // translucent while the item grows, even if no update tick has run.
  ctx.globalAlpha = fade * (.25 + .75 * petEase(age / PICKER_FADE));
  ctx.drawImage(sheet, x, y);
  ctx.restore();
  return bounds;
}
const chipName = d => (d.style ? t("style") : t("rs_" + d.spots[0]));
// Positions, depth and hit rectangles belong to the room layout.
// A furnishing swap changes the sprite only. Resolve roomShow live.
const roomOrders = new WeakMap();
function roomOrder(R) {
  let order = roomOrders.get(R.spots);
  if (!order) {
    order = R.spots.filter(sp => SPOT_AT[sp].layer > 0)
      .sort((a, b) => SPOT_AT[a].layer - SPOT_AT[b].layer || (SPOT_AT[a].depth || 0) - (SPOT_AT[b].depth || 0));
    order.taps = R.spots.filter(sp => SPOT_AT[sp].layer > 0 || WINDOW_SPOTS[sp]).map(sp => [sp, spotRect(sp)])
      .sort((a, b) => b[1][2] * b[1][3] - a[1][2] * a[1][3]);
    roomOrders.set(R.spots, order);
  }
  return order;
}
function drawRoomScreen() {
  const R = curRoom();
  if (overlay?.kind === "roompick" && (roomLayout().solo || roomPreviewWidth() && cardAge(overlay) >= CARD_IN)) return;
  if (decorating) {
    coinPill(20, topY + 7);
    buttons.push({ x: 20, y: topY, w: 86, h: 48, label: t("shop"), onTap: () => openShop("room") });
  }
  drawRoomTabs(topY + (decorating && !shortWide() ? 48 : 0));
  const tb = tabTop();
  drawRoomView(R);
  const panel = roomAt.panel || 0, cx = (W + panel) / 2;
  const by = panel ? (topY + 58 + tb) / 2 - 24 : tb - 64;
  if (!decorating) {
    const bw = Math.min(280, W - panel - 40);
    pillButton(cx - bw / 2, by, bw, 50, t("decorate"), () => { decorating = true; roomFocus = null; }, true);
  } else drawDecorChips(R, by, panel);
}
function drawRoomView(R, side = 0) {
  roomAt = roomLayout(side);
  const { k, ox, oy } = roomAt;
  if (!pet) pet = newPet();
  const p = pet, show = decorating;
  if (purchase) {
    const [x, y, w, h] = purchase.q.kind === "room" ? spotRect(purchase.q.item.spot) : [0, 0, RW, RH];
    purchase.target = [ox + (x + w / 2) * k, oy + (y + h / 2) * k];
  }

  // the room itself, in room units
  rr(ox - 5, oy - 5 + 6, RW * k + 10, RH * k + 10, 24); ctx.fillStyle = "rgba(20, 28, 90, 0.22)"; ctx.fill();
  rr(ox - 5, oy - 5, RW * k + 10, RH * k + 10, 24); ctx.fillStyle = "#FFFFFF"; ctx.fill();
  ctx.save();
  ctx.translate(ox, oy); ctx.scale(k, k);
  ctx.save(); clipRoom();
  const m = petMotion(p);
  R.base(m);
  if (xmasYear && (R.id !== "garden" || !roomShow("glamp"))) christmasLights();
  // Its things: the wall things, then the floor things from back to front. Decorating, an empty spot
  // shows the faint shape of what goes there, in the same place and at the same size.
  const order = roomOrder(R);
  const table = !show && R.id === "kitchen" && roomShow("ktable");
  m.tableFront = table && !inFlight(table) && p.fy < SPOT_AT.ktable.y - PET_TABLE_INSET && table;
  const preview = show && roomTry?.spot && roomTry.spot === roomFocus && roomShow(roomFocus) === roomTry.id;
  const fade = preview ? pickerFade(roomTry, m) : 0;
  for (const sp of order) {
    if ((fade && sp === roomFocus) || (sp === "ktable" && m.tableFront)) continue;
    const id = roomShow(sp), at = SPOT_AT[sp];
    if (!show && roomFit === 0 && petFront(sp)) continue;
    if (id === "p_bean" && discovery?.here) continue;
    if (id && !inFlight(id)) {
      ctx.save();
      if (purchase?.q.id === id) {
        const [x, y, w, h] = spotRect(sp);
        scaleAt(x + w / 2, y + h / 2, purchaseScale());
      }
      drawThing(sp, id, m);
      ctx.restore();
    } else if (show && GHOSTS[sp]) { ctx.save(); ctx.translate(at.x, at.y); GHOSTS[sp](); ctx.restore(); }
    if (sp === "rug") drawSunbeam(time - screenAt);
  }
  // Leave all the dashed targets clear when decorating.
  if (xmasYear && !show) drawFir(firSite(R));
  // Decorating: a soft outline around each filled spot, and a gentle glow on the one being picked.
  if (show) for (const sp of order) {
    const id = roomShow(sp);
    if (!id || sp === roomFocus) continue;
    const at = SPOT_AT[sp], [bx, by, bw, bh] = boxFor(sp, id);
    rr(at.x + bx - 3, at.y + by - 3, bw + 6, bh + 6, 12);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)"; ctx.lineWidth = 4; ctx.stroke();
    ctx.setLineDash([9, 7]); ctx.strokeStyle = "rgba(70, 82, 156, 0.5)"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
  }
  // Keep the trial piece and its outline legible even over her face.
  // Only the paint order changes. The spot targets below keep their priority.
  let petBounds;
  if (fade) {
    petBounds = drawPickerPet(p, order, m, fade);
    drawThing(roomFocus, roomTry.id, m);
    if (roomFocus === "rug") drawSunbeam(time - screenAt);
  }
  const lit = !show || !roomFocus ? "" : roomFocus === "style" ? R.pieces.find(sp => WINDOW_SPOTS[sp]) || "" : roomFocus;
  if (lit) {
    const at = SPOT_AT[lit], [bx, by, bw, bh] = boxFor(lit, SWATCH[lit] ? "" : roomShow(lit));
    const a = !S.calm && overlay?.kind === "roompick" ? catPulse(cardAge(overlay), 0.52) : 0;
    if (a) animateUntil(overlay.at + 0.52);
    ctx.save();
    rr(at.x + bx - 5, at.y + by - 5, bw + 10, bh + 10, 14);
    ctx.fillStyle = "rgba(255, 232, 160, 0.22)"; ctx.fill();
    if (a) for (const width of [13, 8]) {
      ctx.strokeStyle = `rgba(255, 186, 60, ${a * 0.24})`; ctx.lineWidth = width; ctx.stroke();
    }
    ctx.strokeStyle = "#F9A03E"; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  if (!fade) petBounds = drawRoomPet(p, order, m);
  ctx.restore();

  // Small scenes use the named spot row when there is no separate hit area.
  if (show && !roomAt.solo) {
    const photo = R.id === "bedroom" && roomShow("pic") === "p_photo";
    const taps = order.taps;
    for (const [sp, r] of taps) buttons.push({ ...tapBox(ox + r[0] * k, oy + r[1] * k, r[2] * k, (sp === "view" ? 60 : r[3]) * k),
      label: sp === "pic" && photo ? "Change photo" : "Decorate " + t("rs_" + sp), onTap: sp === "pic" && photo ? changeRoomPhoto : () => openPicker(sp), spotTap: true });
    if (photo && !roomPhoto) {
      const cx = ox + SPOT_AT.pic.x * k, cy = oy + 103 * k, width = Math.min(130, 150 * k);
      rr(cx - width / 2, cy - 10, width, 20, 10); fs("#FFFDF5", "#C98E58", 1.5);
      fitLabel(t("photo_add"), cx, cy + 1, 14, width - 8, INK, 800);
      // The entire photo already opens the same file picker.
    }
  }
  petButtons(p, petBounds);
  // The scenery has depth, but its tap areas stop at the navigation.
  const top = side ? topY : topY + (decorating && !shortWide() ? 104 : 56);
  const bottom = side ? H - safeArea().b : overlay?.kind === "roompick" ? H - sheetSize().h - 8 : tabTop() - (roomAt.panel ? 0 : 72);
  for (const b of buttons) if (b.spotTap || b.visit || b.bean) {
    b.w = Math.max(MIN_TAP, b.w); b.h = Math.max(MIN_TAP, Math.min(b.h, bottom - top));
    b.x = Math.max(0, Math.min(b.x, (side || roomAt.panel || W) - b.w));
    b.y = Math.max(top, Math.min(b.y, bottom - b.h));
  }
  // Visits stay on their painted objects. The live picker resolves
  // depth and exposed fur, including a beam underneath a moving cat.
  if (show || roomAt.panel) separateSpots(top, bottom, side || roomAt.panel || W);
}

// Keep the cat's gesture area. Trim the surrounding spots to the nearest
// free rectangle, using the chip instead of a misplaced miniature target.
function separateSpots(top, bottom, right) {
  const occupied = buttons.filter(b => b.bean);
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.spotTap && !b.visit) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let rect = { x: b.x, y: b.y, w: b.w, h: b.h };
    const conflicts = a => rect.x < a.x + a.w && a.x < rect.x + rect.w && rect.y < a.y + a.h && a.y < rect.y + rect.h;
    if (occupied.some(conflicts)) {
      let best, distance = Infinity;
      const x = cx - 24, y = cy - 24;
      const horizontal = [x], vertical = [y];
      for (const a of occupied) {
        horizontal.push(a.x - 48, a.x + a.w);
        vertical.push(a.y - 48, a.y + a.h);
      }
      for (const left of horizontal)
        for (const up of vertical) {
          const d = (left - x) ** 2 + (up - y) ** 2;
          if (d >= distance || left < 0 || left + 48 > right || up < top || up + 48 > bottom) continue;
          rect = { x: left, y: up, w: 48, h: 48 };
          if (!occupied.some(conflicts)) { best = rect; distance = d; }
        }
      if (!best || b.spotTap && distance > 32 ** 2) { buttons.splice(i, 1); continue; }
      buttons[i] = { ...b, ...best };
    }
    occupied.push(buttons[i]);
  }
}
// The row of names under the room while decorating: the Style first, then every spot. Too many to
// fit: it slides, with a soft arrow at the end that has more. Tapping a name lights up its spot and
// opens its picker. Done is always at the right.
function drawDecorChips(R, y, panel = 0) {
  const doneW = 88, x0 = panel + 12, w = Math.max(60, W - panel - 24 - doneW - 8), ch = 44, gap = 8;
  ctx.font = `800 ${readingSize(14)}px ${FONT}`;
  const list = decorList(R), gutter = 44;
  const sizes = list.map(d => Math.min(w - 2*gutter, Math.max(64, Math.ceil(ctx.measureText(chipName(d)).width) + 24)));
  const total = sizes.reduce((sum, cw) => sum + cw + gap, -gap);
  // Stop at a measured leading edge. Reserve space for the next
  // arrow until the entire remaining row fits.
  const stops = [0];
  for (let i = 0, x = 0; total - x > w - (i ? gutter : 0); i++) {
    x += sizes[i] + gap;
    stops.push(x - gutter);
  }
  const max = stops.at(-1), drag = rowDrag?.key === "decor" && press?.moved;
  let offset = Math.max(0, Math.min(max, rowScroll.decor || 0));
  if (!drag) offset = stops.reduce((a,b) => Math.abs(b-offset) < Math.abs(a-offset) ? b : a);
  rowScroll.decor = offset;
  myRows.decor = { x: x0, y, w, h: ch, max, stops };
  const left = x0 + (offset ? gutter : 0), right = x0 + w - (offset < max ? gutter : 0);
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, y - 4, w + 4, ch + 12); ctx.clip();
  let cx = max > 0 ? x0 - rowScroll.decor : x0 + (w - total) / 2;
  list.forEach((d, i) => {
    const cw = sizes[i];
    if (drag ? cx + cw > x0 && cx < x0 + w : cx >= left && cx + cw <= right) {
      const on = roomFocus === d.key, filled = d.style || d.spots.some(sp => S.room.put[sp]), down = pressedIn(cx, y, cw, ch) ? 3 : 0;
      rr(cx, y + 4, cw, ch, ch / 2); ctx.fillStyle = "rgba(20, 28, 90, 0.12)"; ctx.fill();
      rr(cx, y + down, cw, ch, ch / 2); ctx.fillStyle = on ? "#FFF0B3" : "#FFFFFF"; ctx.fill();
      if (on) { ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 2.6; ctx.stroke(); }
      else if (!filled) { ctx.setLineDash([5, 4]); ctx.strokeStyle = "#8FA0D8"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }   // empty: dashed, like its shape in the room
      else { ctx.strokeStyle = "#E9D3B0"; ctx.lineWidth = 2; ctx.stroke(); }
      fitLabel(chipName(d), cx + cw / 2, y + ch / 2 + 1 + down, 14, cw - 12, INK, 800);
      const l = Math.max(x0, cx), r = Math.min(x0 + w, cx + cw);
      if (r - l >= MIN_TAP) buttons.push({ x: l, y, w: r - l, h: ch + 4, label: chipName(d), state: on, onTap: () => openPicker(d.spots[0]) });
    }
    cx += cw + gap;
  });
  ctx.restore();
  rowArrows("decor", x0, y, w, ch, Math.max(80, w - 80));
  pillButton(W - 12 - doneW, y - 1, doneW, 46, t("done"), () => { decorating = false; roomFocus = null; roomTry = null; }, true);
}

/* ---------- the picker: a small sheet at the bottom, for one spot or for the Style ---------- */
// Any spot can be asked for: a wall, floor or window view opens its room's Style picker.
function openPicker(spot) {
  decorating = true; roomFocus = decorOf(spot).key; roomTry = null; rowScroll.pick = -1;     // -1: slide to the one in use
  overlay = { kind: "roompick", spot, t: 1, delay: 0, at: time };
}
function closePicker() { overlay = null; roomTry = null; roomFocus = null; }
function changeRoomPhoto() {
  openPicker("pic");
  pickRoomPhoto();
}
function placeThing(spot, id) {
  if (id && (!roomOwns(id) || roomItem(id).spot !== spot)) return;
  if (spot === "pic") photoRequest++; // a later choice wins over a slow decode
  if (id) S.room.put[spot] = id; else delete S.room.put[spot];
  roomTry = null;
  save();
  roomPop = { spot, t: time };
  sfx.place();
}
// A tile. Hers, or None: it goes in at once. Not hers yet: the first tap shows it in the room, the
// second asks "Buy?" (the picker stays open behind that card).
function pickThing(spot, id) {
  if (id === "p_photo") {
    roomTry = null;
    if (!roomPut("pic") || roomPhoto) placeThing("pic", id);
    pickRoomPhoto();
    return;
  }
  if (!id || roomOwns(id)) { placeThing(spot, id); return; }
  if (!roomTry || roomTry.spot !== spot || roomTry.id !== id) {
    // Swapping tiles pops the new item without restarting Bean's fade.
    roomTry = { spot, id, at: roomTry?.spot === spot ? roomTry.at : time, ready: time + PICKER_READY };
    animateUntil(roomTry.ready);
    roomPop = { spot, t: time }; sfx.peek(); return;
  }
  const it = roomItem(id), name = t("ri_" + id);
  if (it.level) return;
  askBuy({ name, price: it.price, pic: ["room", id] }, () => {
    if (!S.room.own.includes(id)) S.room.own.push(id);
    placeThing(spot, id);
  });
}
// Put a style's pieces in the room. Not hers yet: shown first, then the "Buy?" card for the pieces she lacks.
function useStyle(st) {
  const R = styleRoom(st);
  R.pieces.forEach((sp, i) => { S.room.put[sp] = st.put[i]; });
  roomTry = null;
  save();
  sfx.place();
}
function pickStyle(st) {
  if (styleOwned(st)) { useStyle(st); return; }
  if (!roomTry || roomTry.style !== st.id) { roomTry = { style: st.id }; sfx.peek(); return; }
  askBuy({ name: t("style_of", t("st_" + st.id)), price: styleCost(st), pic: ["style", st.id] }, () => {
    for (const id of st.put) if (roomItem(id).price > 0 && !S.room.own.includes(id)) S.room.own.push(id);
    useStyle(st);
  });
}
// A name in up to two lines that fit "maxW" at 14px.
function twoLines(text, maxW) {
  ctx.font = `700 ${readingSize(14)}px ${FONT}`;
  if (ctx.measureText(text).width <= maxW) return [text];
  const words = text.split(" ");
  let best = [text], width = Infinity;
  for (let n = 1; n < words.length; n++) {
    const a = words.slice(0, n).join(" "), b = words.slice(n).join(" ");
    const longest = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
    if (longest < width) { width = longest; best = [a, b]; }
  }
  return best;
}
function drawRoomPick() {
  const o = overlay, d = decorOf(o.spot), R = ROOMS[roomOfSpot(o.spot)], spot = d.style ? "" : d.spots[0];
  const side = roomPreviewWidth(), width = W - side;
  const { tw, th, h } = sheetSize(), y = side ? (H - h) / 2 : H - h;
  const solo = !side && roomLayout().solo;
  const trial = roomTry?.style ? t("st_" + roomTry.style) : roomTry?.id ? t("ri_" + roomTry.id) : "";
  if (side || solo) {
    buttons = [];
    drawBackground();
    drawRoomView(curRoom(), side);
  }
  buttons = buttons.filter(b => b.spotTap);
  if (o.preview && !side) {
    pillButton(W / 2 - 100, H - safeArea().b - 60, 200, 46, "Back to items", () => { o.preview = false; }, true);
    o.detail = "Preview. " + (trial || chipName(d));
    return;
  }
  const preview = !side && H - safeArea().b - topY < 600;
  rr(side, y - 5, width, h + (side ? 10 : 40), 26); ctx.fillStyle = "rgba(20, 28, 90, 0.16)"; ctx.fill();
  rr(side, y, width, h + (side ? 0 : 40), 26); ctx.fillStyle = "#FFFFFF"; ctx.fill();
  const now = d.style ? styleNow(R) : null, doneW = 88;
  const trying = !!roomTry && (d.style ? !!roomTry.style : roomTry.spot === spot && time >= roomTry.ready);
  const textW = width - 20 - doneW - 26;
  if (preview) pillButton(W - doneW - 104, y + 5, 80, 36, "Preview", () => { o.preview = true; }, false, { text: .4 });
  leftLabel(d.style ? t("style") : t("rs_" + spot), side + 20, y + 25, 20, textW - (preview ? 86 : 0), INK);
  if (trying || roomTry?.spot !== spot) {
    const level = trying && roomItem(roomTry.id)?.level;
    const tip = level ? t("keep_wait", level) : trying ? t("try_buy") : spot === "pic" && !roomItem(roomPut(spot))?.level ? t("photo_local") : d.style && !now ? t("style_mix") : t("try_tip");
    o.detail = (trying && trial ? trial + ". " : "") + tip;
    label(tip, side + 20, y + 49, 14, trying ? "#9C3A00" : SOFT, 800, "left", textW);
  }
  pillButton(W - 16 - doneW, y + 14, doneW, 42, t("done"), closePicker, true);
  // the tiles, in a row that slides when there are more than fit
  // Keep the original tile order until she earns the keepsake.
  const free = it => it.price === 0 && roomOwns(it.id);
  const ids = d.style ? R.styles.map(q => q.id) : [""].concat(ROOM_ITEMS.filter(it => it.spot === spot && (!it.secret || S.room.own.includes(it.id)))
    .sort((a, b) => free(b) - free(a)).map(it => it.id));
  const gap = 8, x0 = side + 12, w = Math.max(60, width - 24), ty = y + 64, total = ids.length * (tw + gap) - gap, max = Math.max(0, total - w);
  const cur = d.style ? (now ? now.id : null) : S.room.put[spot] || "";
  if (rowScroll.pick < 0) rowScroll.pick = Math.max(0, ids.indexOf(o.focus || cur)) * (tw + gap) + tw / 2 - w / 2;   // the one in use shows
  rowScroll.pick = Math.max(0, Math.min(max, rowScroll.pick || 0));
  myRows.pick = { x: x0, y: ty, w, h: th, max };
  const left = max > 0 ? x0 - rowScroll.pick : x0 + (w - total) / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, ty - 4, w + 4, th + 10); ctx.clip();
  ids.forEach((id, i) => {
    const tx = left + i * (tw + gap);
    if (tx + tw < x0 || tx > x0 + w) return;
    const st = d.style ? styleById(id) : null, on = id === cur;
    const tried = !!roomTry && (st ? roomTry.style === id : roomTry.spot === spot && roomTry.id === id);
    const owned = st ? styleOwned(st) : !id || roomOwns(id), down = pressedIn(tx, ty, tw, th) ? 2 : 0, top = ty + down;
    rr(tx, top, tw, th, 16); ctx.fillStyle = on ? "#FFF0B3" : tried ? "#FFF7DE" : "#F1F5FF"; ctx.fill();
    if (on) { ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 3; ctx.stroke(); }
    else if (tried) { ctx.setLineDash([6, 4]); ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 2.6; ctx.stroke(); ctx.setLineDash([]); }
    const py = top + th * 0.26, ps = Math.min(tw * 0.6, th * 0.41);
    if (st) drawStyleSwatch(st, tx + tw / 2, py, ps);
    else if (id) drawThingPreview(spot, id, tx + tw / 2, py, ps);
    else { oval(tx + tw / 2, py, ps * 0.36, ps * 0.36); ctx.setLineDash([5, 4]); ctx.strokeStyle = "#8FA0D8"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
    // its name (two lines at most), and the price while it is not hers
    const lines = twoLines(st ? t("st_" + id) : id ? t("ri_" + id) : t("remove"), tw - 10);
    const ny = top + th * 0.55 + (lines.length > 1 ? 0 : 7);
    lines.forEach((ln, j) => fitLabel(ln, tx + tw / 2, ny + j * 15, 14, tw - 8, INK, 700));
    const level = !st && !owned && roomItem(id).level;
    if (level) fitLabel(t("level", level), tx + tw / 2, top + th - 13, 14, tw - 6, "#914B10", 800);
    else if (!owned) {
      const num = String(st ? styleCost(st) : roomItem(id).price);
      ctx.font = `800 14px ${FONT}`;
      const lx = tx + tw / 2 - (ctx.measureText(num).width + 16) / 2, ly = top + th - 13;
      drawCoin(lx + 6, ly - 1, 6.5);
      label(num, lx + 16, ly, 14, INK, 800, "left");
    }
    const action = !id ? "" : !owned ? tried && !level ? "Buy and place" : t("try") : on ? t("placed") : t("shop_place");
    if (owned && id) fitLabel(action, tx + tw / 2, top + th - 13, 14, tw - 8, "#297454", 800);
    const l = Math.max(x0, tx), r = Math.min(x0 + w, tx + tw);
    if (r - l >= MIN_TAP) buttons.push({ id: "pick" + id, x: l, y: ty, w: r - l, h: th, state: on,
      label: (action ? action + " " : "") + lines.join(" ") + (level ? ", " + t("keep_wait", level) : owned ? "" : ", " + (st ? styleCost(st) : roomItem(id).price) + " coins"),
      onTap: () => (st ? pickStyle(st) : pickThing(spot, id)) });
  });
  ctx.restore();
  rowArrows("pick", x0, ty, w, th, Math.max(tw + gap, w - tw - gap));
  if (time - o.at < 0.25) buttons = [];                                 // the tap that opened it can't also choose
}

/* ---------- the gift card: what was in today's present ---------- */
function drawGiftCard() {
  const o = overlay, g = o.got;
  buttons = [];
  const cw = Math.max(220, Math.min(310, W - 40)), ch = 316;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 68);
  if (o.christmas) fitLabel(t("xmas_title"), W / 2, y + 34, 23, cw - 28, INK, 900);
  else {
    fitLabel(t("gift_from", catName(o.key)), W / 2, y + 34, 21, cw - 30, INK, 900);
    fitLabel(o.day === 7 ? t("gift_big") : t("gift_day", o.day), W / 2, y + 58, 14, cw - 30, SOFT, 800);
  }
  parcel(o, y, beat => {
    if (o.christmas) drawChristmasGift(x, y, cw, beat);
    else drawDailyGift(o, g, x, y, cw, ch, beat);
  });
  const base = y - cardFoot();
  if (!S.calm && o.t < PARCEL_START + REWARD_LAND) return;
  if (!o.christmas) return pillButton(x + 28, base + ch - 66, cw - 56, 48, t("done"), () => { overlay = null; }, true);
  const cx = W / 2;
  const bw = (cw - 48) / 2;
  pillButton(x + 18, base + 252, bw, 46, t("done"), () => { overlay = null; }, false);
  pillButton(cx + 6, base + 252, bw, 46, t("xmas_wear"), () => {
    S.hat = "santa"; S.neck = "sweater"; tryOn = null;
    save(); overlay = null; sfx.magic();
  }, true);
}
function drawDailyGift(o, g, x, y, cw, ch, beat) {
  const cx = W / 2;
  drawCat(cx - 60, y + 118, 62, o.key, { wake: cardWake(o), still: true, noShadow: true, seed: 4, hat: hatFor(o.key), neck: neckFor(o.key) });
  for (const [kind, id, dx, dy] of parcelPrizes(o)) {
    const px = cx + dx, py = y + dy, small = dy > 160;
    if (!small) { oval(px, py, 30, 30); fs("#EEF3FF"); }
    if (!beat.landed) continue;
    if (kind === "coin") drawCoin(px, py, (small ? 10 : 18) * beat.scale);
    else shopArt({ kind, id, item: kind === "room" ? roomItem(id) : null }, px, py, 46 * beat.scale);
  }
  if (beat.landed) {
    let line = y + 170;
    if (g.coins) {
      fitLabel(t("gift_coins", g.coins), cx + (g.pu || g.item ? 10 : 0), line, 16 * beat.scale, cw - 48, "#A95E09", 800);
      line += 18;
    }
    if (g.pu) { fitLabel(t("gift_pu", t("pu_" + g.pu)), cx, line, 16, cw - 30, INK, 800); line += 18; }
    if (g.item) {
      rewardLabel(t("gift_item", t("ri_" + g.item)), cx, line, cw - 30);
      rewardLabel(t("gift_item_tip", t("room_" + roomOfSpot(roomItem(g.item).spot))), cx, line + 24, cw - 30, SOFT);
    }
  }

}

/* ---------- the gift week: 7 days, one for each Daily nap won; day 7 a big present ---------- */
const calendarDay = () => S.gift.day >= 7 && !dailyDone() ? 0 : S.gift.day;
let seenGiftDay = calendarDay();
function calendarEnd(o) {
  return Math.max(CARD_IN, (o.newDays || 0) ? (o.newDays - 1) * STAGGER + 0.52 : 0);
}
function drawCalendar() {
  const o = overlay;
  buttons = [];
  const cw = Math.max(220, Math.min(330, W - 32)), gap = 8, bs = Math.floor((cw - 40 - 3 * gap) / 4);
  const tips = wrapLines(t("cal_tip"), cw - 28, 14, 700);
  const pitch = 18 + S.textSize * 2;
  const ch = 60 + 2 * (bs + 18) + gap + 86 + tips.length * pitch;
  const x = (W - cw) / 2, y = Math.max(topY + 4, (H - ch) / 2);
  scrollCard(x, y, cw, ch, 68);
  label(t("cal_title"), W / 2, y + 34, 22, INK, 900);
  // The days she won the Daily nap this week. A finished week shows full until the next day; then a new
  // week starts. The next box says Today until today's Daily nap is won, then Next.
  const won = dailyDone(), shown = calendarDay();
  if (o.newDays == null) {
    o.newDays = shown - (shown < seenGiftDay ? 0 : seenGiftDay);
    seenGiftDay = shown;
  }
  for (let i = 0; i < 7; i++) {
    const row = i < 4 ? 0 : 1, col = i < 4 ? i : i - 4, wide = i === 6;
    const bx = x + 20 + col * (bs + gap), by = y + 58 + row * (bs + 18 + gap), bw = wide ? bs * 2 + gap : bs, bh = bs + 18;
    const done = i < shown, next = i === shown;
    rr(bx, by, bw, bh, 14); ctx.fillStyle = done ? "#E3F5DC" : next ? "#FFF0B3" : "#F1F5FF"; ctx.fill();
    if (next) { ctx.strokeStyle = "#FF8A1F"; ctx.lineWidth = 2.5; ctx.stroke(); }
    fitLabel(next ? t(won ? "cal_next" : "cal_today") : t("cal_day", i + 1), bx + bw / 2, by + 14, 14, bw - 4, done ? "#2F7D32" : next ? "#9C3A00" : INK, 800);
    const cx = bx + bw / 2, cy = by + bh - 14;
    ctx.save();
    const fresh = !S.calm && done && i >= shown - o.newDays;
    const age = o.t - (fresh ? (i - shown + o.newDays) * STAGGER : 0);
    ctx.globalAlpha *= easeInOutSine(age / 0.2);
    if (fresh) {
      scaleAt(cx, cy - 10, 1 + 0.30 * catPulse(age, 0.26));
      glints(cx, cy - 10, 22, 17, age - 0.12, 5, 4);
    }
    if (done) {                                               // opened: a tick
      ctx.strokeStyle = "#2F9E5B"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 10); ctx.lineTo(cx - 2, cy - 3); ctx.lineTo(cx + 10, cy - 17); ctx.stroke();
    } else {
      const g = rollGift(i + 1);
      const prize = [g.coins && g.coins + " coins", g.pu && t(WORDS.en["pu_short_" + g.pu] ? "pu_short_" + g.pu : "pu_" + g.pu), g.item && "Decor"].filter(Boolean);
      const lines = wide ? [prize.slice(0, 2).join(" + "), ...prize.slice(2)] : prize;
      lines.forEach((text, j) => fitLabel(text, cx, cy - 6 + (j - (lines.length - 1) / 2) * 16, 13, bw - 5, INK, 800));
    }
    ctx.restore();
  }
  const ty = y + 58 + 2 * (bs + 18 + gap) + 10;
  tips.forEach((line, i) => fitLabel(line, W / 2, ty + i * pitch, 14, cw - 28, SOFT, 700));
  const foot = y + ch - 60 - cardFoot();
  pillButton(x + 16, foot, 88, 44, t("done"), () => { overlay = null; }, false);
  pillButton(x + 114, foot, cw - 130, 44, won ? t("again") : t("daily"), playDaily, true);
  if (o.t < 0.25) buttons = [];
}
