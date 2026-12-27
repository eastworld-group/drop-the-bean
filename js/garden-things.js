"use strict";
/* ==================================================================
   DROP THE BEAN - the Garden's things, each drawn around its anchor
   at 0,0 in room units (standing things stand on 0 and go up).
=================================================================== */

// The string the lights hang on: from one side of the garden to the other, with a gentle sag.
const lampAt = v => [-170 + v * 340, 10 + Math.sin(v * Math.PI) * 30];
function lampString(col) {
  ctx.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = lampAt(i / 20); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  fs(null, col, 2);
}
function canopy(cx, cy, r, fill, dark) {
  for (const [dx, dy, k] of [[-0.5, 0.2, 0.62], [0.5, 0.2, 0.62], [0, -0.3, 0.75], [0, 0.25, 0.7]]) { oval(cx + dx * r, cy + dy * r, r * k, r * k * 0.9); fs(fill, dark, 2.6); }
  for (const [dx, dy, k] of [[-0.5, 0.2, 0.62], [0.5, 0.2, 0.62], [0, -0.3, 0.75], [0, 0.25, 0.7]]) { oval(cx + dx * r, cy + dy * r, r * k - 1.5, r * k * 0.9 - 1.5); fs(fill); }
}
function trunk() {
  poly([[-12, 0], [12, 0], [8, -170], [-8, -170]]); fs("#B07A48", "#6B4523", 2.8);
  line([[4, -110], [34, -142]], "#6B4523", 9); line([[4, -110], [34, -142]], "#B07A48", 5);     // a branch to sit on
}
function fence(post, rail, dark, pointed) {
  for (const y of [-44, -18]) { rr(0, y, RW, 7, 2); fs(rail, dark, 2); }
  for (let x = 6; x < RW; x += 24) {
    if (pointed) { poly([[x, 0], [x + 14, 0], [x + 14, -54], [x + 7, -62], [x, -54]]); fs(post, dark, 2.2); }
    else { rr(x, -58, 14, 58, 3); fs(post, dark, 2.2); }
  }
}
function birdPole(h) { rr(-4, -h, 8, h, 2); fs("#B07A48", "#6B4523", 2.2); }
function littleBird(x, y, col) {
  oval(x, y, 7, 5.5); fs(col, "#1F57B0", 1.6); oval(x - 5, y - 4, 4, 4); fs(col, "#1F57B0", 1.6);
  poly([[x - 9, y - 4], [x - 12, y - 3], [x - 9, y - 2]]); fs("#FFB13D");
  ctx.fillStyle = INK; oval(x - 6, y - 5, 1, 1); ctx.fill();
}

Object.assign(THINGS, {
  gf_white: () => fence("#FFFFFF", "#F1F1F6", "#9AA7C9", true),
  gf_wood: () => fence("#D9A86C", "#C08A50", "#8A5A2E", false),
  gf_hedge: () => {
    rr(0, -58, RW, 60, 24); fs("#5FB85A", "#2F7D32", 2.6);
    ctx.fillStyle = "#79CC6A"; for (let x = 10; x < RW; x += 26) { oval(x, -46 + (x % 3) * 6, 9, 7); ctx.fill(); }
    ctx.fillStyle = "#FFFFFF"; for (let x = 30; x < RW; x += 70) { oval(x, -38, 3, 3); ctx.fill(); }
  },
  gf_bamboo: () => {
    for (let x = 4; x < RW; x += 12) { rr(x, -60, 10, 60, 4); fs("#D9C46A", "#8A7A2A", 1.8); line([[x + 1, -40], [x + 9, -40]], "#8A7A2A", 1.6); line([[x + 1, -18], [x + 9, -18]], "#8A7A2A", 1.6); }
    rr(0, -46, RW, 5, 2); fs("#8A5A2E");
  },
  gl_bulbs: () => {
    lampString("#4A4A63");
    const cols = ["#FFD84D", "#FF8FB3", "#8CC4FF", "#9BE38A"];
    for (let i = 1; i < 14; i++) {
      const [x, y] = lampAt(i / 14);
      glow(x, y + 6, 10, "rgba(255, 230, 150, 0.45)");
      oval(x, y + 6, 4, 5); fs(cols[i % 4], "#4A4A63", 1.4);
    }
  },
  gl_paper: () => {
    lampString("#8A6A4A");
    const cols = [["#FF9D8A", "#C2513D"], ["#FFE08A", "#C9A227"], ["#FFB7C5", "#C2456E"]];
    for (let i = 1; i < 7; i++) {
      const [x, y] = lampAt(i / 7), sw = wob(0.8, i) * 0.06, [f, d] = cols[i % 3];
      ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
      line([[0, 0], [0, 6]], d, 1.6); oval(0, 16, 9, 11); fs(f, d, 2); line([[-9, 16], [9, 16]], d, 1.2);
      ctx.restore();
    }
  },
  gl_star: () => {
    lampString("#8A6A4A");
    for (let i = 1; i < 5; i++) {                                // star lanterns, each with two little tails
      const [x, y] = lampAt(i / 5), col = ["#F4877A", "#FFD45E", "#7FB2E5", "#8FD47E"][i - 1];
      line([[x, y], [x, y + 6]], "#8A6A4A", 1.6);
      glow(x, y + 20, 18, "rgba(255, 230, 150, 0.4)");
      starPath(x, y + 20, 13, 0.5); fs(col, "#8A3A3A", 2);
      line([[x - 4, y + 30], [x - 6, y + 42]], col, 2); line([[x + 4, y + 30], [x + 6, y + 42]], col, 2);
    }
  },
  gt_round: () => { trunk(); canopy(0, -210, 62, "#6CC35E", "#2F7D32"); },
  gt_mango: () => {
    trunk(); canopy(0, -210, 64, "#4FA35B", "#22663A");
    for (const [x, y] of [[-30, -190], [10, -176], [34, -206], [-8, -228], [-44, -214]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 7, 0.3, 0, Math.PI * 2); fs("#FFC23D", "#C97E1A", 1.6); }
  },
  gt_cherry: () => {
    trunk(); canopy(0, -210, 62, "#FFC2D6", "#D46A8E");
    ctx.fillStyle = "#FF8FB3"; for (let i = 0; i < 14; i++) { oval(-50 + (i * 37) % 100, -250 + (i * 23) % 80, 3, 3); ctx.fill(); }
  },
  gt_house: () => {
    trunk(); canopy(0, -230, 64, "#6CC35E", "#2F7D32");
    rr(-6, -172, 76, 8, 2); fs("#C08A50", "#8A5A2E", 2.2);                  // the platform and a little house
    rr(30, -206, 36, 34, 3); fs("#FF9D8A", "#B5574A", 2.2);
    poly([[26, -206], [48, -226], [70, -206]]); fs("#C26A5E", "#8A3A32", 2.2);
    rr(42, -196, 12, 24, 5); fs("#5C3A1B");
    for (let y = -160; y < -6; y += 14) line([[-14, y], [-24, y + 4]], "#8A5A2E", 2.4);      // a ladder up the trunk
    line([[-26, -164], [-26, -2]], "#8A5A2E", 2.4);
  },
  gh_box: () => {
    contactShadow(1, 0, 13, 3, 0);
    birdPole(96); line([[-2, -90], [-2, -6]], "#D59865", 1.5);
    rr(-18, -128, 36, 34, 4); fs(roomShade(-128, 34, "#B8E4FF", "#70A9EA"), "#2F6AB0", 2.4);
    rr(-14, -123, 4, 16, 2); fs("#E4F7FF");
    oval(0, -112, 5, 5); fs("#1F2E4A");
    rr(-17, -127, 34, 4, 1); fs("rgba(34,48,98,.2)");
    rr(-20, -132, 40, 6, 2); fs("#2F6AB0");
  },
  gh_house: () => {
    birdPole(90); rr(-20, -118, 40, 30, 3); fs("#FFE08A", "#C9A227", 2.4);
    poly([[-26, -118], [0, -138], [26, -118]]); fs("#F4A08E", "#B5574A", 2.4);
    oval(0, -104, 5, 5); fs("#5C3A1B"); littleBird(14, -142, "#8CC4FF");
  },
  gh_bath: () => {
    rr(-6, -44, 12, 44, 3); fs("#E3DED4", "#9A9080", 2.2); rr(-14, -6, 28, 6, 2); fs("#E3DED4", "#9A9080", 2);
    oval(0, -46, 26, 7); fs("#E3DED4", "#9A9080", 2.4); oval(0, -47, 20, 4.5); fs("#8CC4FF");
    littleBird(12 + wob(0.7) * 2, -56, "#FFB3C6");
  },
});

function bedSoil() { rr(-60, -14, 120, 16, 7); fs("#8A5A2E", "#5C3A1B", 2.2); }
function stems(n, each) { for (let i = 0; i < n; i++) { const x = -50 + i * (100 / (n - 1)), h = 22 + (i % 3) * 6; line([[x, -10], [x + wob(0.6, i) * 1.5, -10 - h]], "#2F7D32", 2.4); each(x + wob(0.6, i) * 1.5, -10 - h, i); } }
function nestEdge(drop, swing, clip) {
  ctx.beginPath(); ctx.moveTo(swing - 47, -41 + drop);
  ctx.quadraticCurveTo(swing, -33 + drop, swing + 47, -41 + drop);
  if (!clip) { fs(null, "#AD4866", 9); fs(null, "#FFABC2", 5); return; }
  // The tail can hang over either end while she curls into the basket.
  ctx.lineTo(swing + 47, 4); ctx.lineTo(240, 4); ctx.lineTo(240, -500);
  ctx.lineTo(-240, -500); ctx.lineTo(-240, 4); ctx.lineTo(swing - 47, 4); ctx.closePath();
}
function hammock(fabric, dark, stripes, clipDrop) {
  // A quadratic's midpoint moves half as far as its control point.
  const drop = clipDrop ?? hammock.drop ?? 0;
  const sway = wob(.5) * 2;
  const edge = () => {
    ctx.beginPath(); ctx.moveTo(-58, -52);
    ctx.quadraticCurveTo(sway, -22 + 2 * drop, 58, -52);
  };
  if (clipDrop != null) {
    edge();
    ctx.lineTo(240, -52); ctx.lineTo(240, -500);
    ctx.lineTo(-240, -500); ctx.lineTo(-240, -52); ctx.closePath();
    return;
  }
  for (const d of [-1, 1]) { line([[d * 66, 0], [d * 58, -58]], "#8A5A2E", 5); line([[d * 66, 0], [d * 58, -58]], "#C08A50", 2.4); }
  line([[-70, 0], [70, 0]], "#8A5A2E", 5);
  const cloth = () => {
    edge(); ctx.quadraticCurveTo(sway, -6 + 2 * drop, -58, -52); ctx.closePath();
  };
  cloth();
  if (stripes) {
    ctx.save(); ctx.clip();
    stripes.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(-60, -56 + i * (50 / stripes.length), 120, 50 / stripes.length + 1); });
    ctx.restore();
    cloth(); fs(null, dark, 2.4);
  } else fs(fabric, dark, 2.4);
}
function gardenKoi(t, phase = 0) {
  const a = S.calm ? phase : t * .5 + phase;
  return { x:Math.cos(a) * 36, y:Math.sin(a) * 9 };
}
const gardenSwing = () => wob(.6) * .04;
function pond(lily, koi) {
  oval(0, 0, 70, 24); fs("#B9AE9C", "#8A7E6C", 2.4);
  oval(0, 0, 62, 19); fs("#7FC6E8", "#2F7FA8", 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)"; ctx.lineWidth = 1.6;
  const rip = S.calm ? 0.5 : (time * 0.3) % 1;                          // one slow ripple (calm: still)
  ctx.globalAlpha = 1 - rip; oval(-18, -2, 6 + rip * 14, 2 + rip * 5); ctx.stroke(); ctx.globalAlpha = 1;
  if (lily) for (const [x, y, r] of [[22, -4, 9], [-30, 5, 7], [6, 8, 6]]) { ctx.beginPath(); ctx.arc(x, y, r, 0.4, Math.PI * 2); ctx.lineTo(x, y); ctx.closePath(); fs("#6CC35E", "#2F7D32", 1.6); }
  if (lily) { oval(22, -6, 3.5, 3.5); fs("#FFB3C6", "#D46A8E", 1.2); }
  if (koi) for (const [k, col] of [[0, "#FF8A3D"], [2.5, "#FFFFFF"]]) {
    const {x:fx, y:fy} = gardenKoi(time, k);
    fishShape(fx, fy, 6, fy > 0 ? -1 : 1); fs(col, "#C25E12", 1.4);
  }
}
Object.assign(THINGS, {
  gb_daisy: () => { bedSoil(); stems(6, (x, y) => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; oval(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 3); fs("#FFFFFF", "#C9C2DE", 1); } oval(x, y, 2.6, 2.6); fs("#FFD23F"); }); },
  gb_tulip: () => { bedSoil(); stems(6, (x, y, i) => { ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x - 5, y - 6); ctx.lineTo(x - 2, y - 3); ctx.lineTo(x, y - 8); ctx.lineTo(x + 2, y - 3); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y + 2); ctx.closePath(); fs(["#FF6B6B", "#FFD23F", "#FF8FB3"][i % 3], "#9E1F2E", 1.4); }); },
  gb_sun: () => { bedSoil(); stems(4, (x, y) => { for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; oval(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3.2, 3.2); fs("#FFD23F", "#D9920C", 1); } oval(x, y, 4.5, 4.5); fs("#8A5A2E"); }); },
  gb_rose: () => {
    bedSoil();
    for (let i = 0; i < 7; i++) { oval(-48 + i * 16, -20 - (i % 2) * 6, 10, 8); fs("#4FA35B", "#22663A", 1.6); }
    for (let i = 0; i < 6; i++) { oval(-42 + i * 17, -26 - (i % 2) * 7, 4.5, 4.5); fs(i % 2 ? "#FF5C8A" : "#FF8A8A", "#B8234F", 1.4); }
  },
  gn_wood: () => {
    for (const x of [-44, 38]) { rr(x, -26, 6, 26, 2); fs("#8A5A2E"); }
    rr(-50, -30, 100, 8, 3); fs("#D9A86C", "#8A5A2E", 2.2);
    for (const y of [-52, -42]) { rr(-48, y, 96, 7, 3); fs("#D9A86C", "#8A5A2E", 2); }
    for (const x of [-44, 38]) { rr(x, -54, 6, 26, 2); fs("#8A5A2E"); }
  },
  gn_iron: () => {
    ctx.strokeStyle = "#3E4A7A"; ctx.lineWidth = 3;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 46, 0); ctx.quadraticCurveTo(d * 40, -16, d * 46, -28); ctx.stroke(); ctx.beginPath(); ctx.arc(d * 44, -50, 6, 0, Math.PI * 2); ctx.stroke(); }
    for (let x = -42; x < 46; x += 12) { rr(x, -32, 9, 6, 2); fs("#FFFFFF", "#3E4A7A", 1.6); rr(x, -56, 9, 22, 3); fs("#FFFFFF", "#3E4A7A", 1.6); }
  },
  gn_swing: () => {
    for (const d of [-1, 1]) { line([[d * 50, 0], [d * 44, -56]], "#8A5A2E", 5); }
    line([[-48, -56], [48, -56]], "#8A5A2E", 5);
    const sw = gardenSwing();
    ctx.save(); ctx.translate(0, -56); ctx.rotate(sw);
    for (const x of [-34, 34]) line([[x, 0], [x, 30]], "#C9A27A", 1.6);
    rr(-38, 26, 76, 8, 3); fs("#FFB7C5", "#C2456E", 2.2); rr(-38, 10, 76, 16, 4); fs("#FFE3EE", "#C2456E", 2);
    ctx.restore();
  },
  gp_boats: () => {
    oval(0, 0, 71, 25); fs("#E0C3AC", "#916352", 2.6);
    oval(0, 0, 64, 19); fs("#84DBD6", "#388C9C", 2);
    for (const d of [-1, 1]) {
      const x = 24 * d, y = 4 + 5 * d;
      oval(x, y, 22, 5); fs(null, "#DFF8E5", 1.8);
      poly([[x - 12, y - 5], [x, y - 21], [x + 12, y - 5]]); fs("#FFF9DE", "#795683", 2);
      poly([[x - 18, y - 11], [x - 9, y], [x + 9, y], [x + 18, y - 11], [x, y - 6]]);
      fs(d < 0 ? "#FFA5AD" : "#FFCF79", "#795683", 2);
      line([[x, y - 6], [x - 9, y]], "#795683", 1.4);
    }
    for (const x of [-48, 0, 48]) { starPath(x, x > 0 ? -6 : 9, 4); fs("#FFFAC5"); }
  },
  gl_comets: () => {
    lampString("#725376");
    for (let i = 1; i < 10; i++) {
      const [x, y] = lampAt(i / 10);
      oval(x, y, 3, 3); fs("#FFF6BA", "#A5672E", 1.5);
      line([[x, y], [x, y + 13]], "#995F52", 1.6);
      if (i % 2) {
        starPath(x, y + 15, i === 5 ? 15 : 11, .57); fs("#FFCD62", "#AC622F", 2);
        starPath(x - 1, y + 14, 5); fs("#FFF7CC");
      } else {
        poly([[x, y + 5], [x + 6, y + 14], [x, y + 23], [x - 6, y + 14]]);
        fs(i % 4 ? "#F5A7BC" : "#B4AAFF", "#725376", 2);
      }
    }
  },
  gpt_cat: () => {
    const rim = "#706273";
    for (const d of [-1, 1, 0]) {
      leaf(d * 5, -24, 32, 10, d * .72 - Math.PI / 2, d ? "#83CC95" : "#B8E584", "#398565");
    }
    for (const d of [-1, 1]) {
      poly([[d * 21, -16], [d * 20, -35], [d * 5, -24]]); fs("#FFCF89", rim, 2.2);
    }
    rr(-22, -25, 44, 25, 10); fs("#FFF7E5", rim, 2.4);
    for (const d of [-1, 1]) {
      oval(d * 14, -9, 4, 2); fs("#F8ABA4");
      ctx.beginPath(); ctx.arc(d * 9, -13, 3, Math.PI, 2 * Math.PI); fs(null, rim, 2);
      oval(d * 9, -1, 5, 3); fs("#FFF7E5", rim, 1.8);
    }
    heartPath(0, -10, 7); fs("#AF625E");
  },
  gt_wish: () => {
    trunk();
    for (const d of [-1, 1]) {
      leaf(d * 10, 0, 22, 9, d * .85 - Math.PI / 2, "#9BDD99", "#388377");
      starPath(d * 14, -8, 6); fs("#FFDB75", "#AB663A", 1.6);
    }
    rr(-12, -91, 24, 10, 3); fs("#FFAAAB", "#9D515A", 2);
    heartPath(0, -84, 24); fs("#FFF3BF", "#9D515A", 2);
    canopy(1, -213, 55, "#8ED9C0", "#388377");
    canopy(-14, -179, 39, "#70C5AD", "#388377");
    for (const [x, y] of [[-33, -222], [-12, -242], [8, -200], [32, -228], [-14, -171], [32, -176]]) {
      line([[x, y], [x, y + 14]], "#7E524B", 1.6);
      starPath(x, y, 6); fs("#FFEA95", "#AC703A", 1.6);
      ctx.save(); ctx.translate(x, y + 11); ctx.rotate(x * .008);
      rr(-6, 0, 12, 23, 3); fs(x < 0 ? "#FFD5DD" : "#FFF3BF", "#AE6265", 1.7);
      heartPath(0, 8, 10); fs("#E87973");
      line([[-2, 16], [2, 16]], "#AE6265", 1.5);
      ctx.restore();
    }
  },
  gp_small: () => pond(false, false),
  gp_lily: () => pond(true, false),
  gp_koi: () => pond(true, true),
  gpt_berry: () => {
    contactShadow(0, 0, 18, 4, 0);
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const x = i * 13, y = -46 + Math.abs(i) * 10;
      ctx.moveTo(0, -17); ctx.lineTo(x, y);
      for (let d = -1; d <= 1; d += 2) {
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - 9, x + d * 10, y - 11);
        ctx.quadraticCurveTo(x + d * 9, y - 2, x, y);
      }
    }
    fs("#8DD469", "#32754A", 2);
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const x = i * 13, y = -46 + Math.abs(i) * 10;
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 16, y - 5, x - 6, y + 14, x, y + 14);
      ctx.bezierCurveTo(x + 6, y + 14, x + 16, y - 5, x, y);
    }
    fs("#FF657A", "#AF394C", 1.8);
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) for (let d = -1; d <= 1; d++) {
      const x = i * 13 + 4 * d, y = -46 + Math.abs(i) * 10 + (d ? 4 : 8);
      ctx.moveTo(x + 1, y); ctx.ellipse(x, y, 1, 1.5, 0, 0, 2 * Math.PI);
    }
    fs("#FFF2A6");
    pot(31, 20, "#FFE2BB", "#A2603D");
    ctx.fillStyle = "#F27077"; heartPath(0, -7, 12); ctx.fill();
  },
  gy_bubbles: (toy) => {
    contactShadow(-6, 0, 18, 3, 0);
    rr(-23, -18, 31, 17, 8); fs(roomShade(-18, 17, "#C5BFFF", "#8C86E8"), "#56479C", 2);
    rr(-9, -21, 13, 7, 3); fs("#7ED9E3", "#31798F", 1.8);
    oval(-15, -9, 3, 3); fs("#FFE277", "#9F5661", 1.4);
    const pop = toy?.pop || 0;
    const r = 9 * (1 - pop);
    if (r > .4) {
      oval(3, -30 + pop * 9, r, r); fs("rgba(180,237,255,.65)", "#509DC4", 1.7);
      oval(3 - .36 * r, -30 + pop * 9 - .42 * r, .29 * r, .16 * r, -.64); fs("#FFFFFF");
      oval(3 + .35 * r, -30 + pop * 9 + .43 * r, .37 * r, .15 * r, -.61); fs("#FFBBD9");
    }
    if (toy?.burst) {
      ctx.save(); ctx.globalAlpha *= toy.burst;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + .3, dist = 14 + 12 * (1 - toy.burst);
        oval(3 + dist * Math.cos(a), -30 + dist * Math.sin(a), 4 * toy.burst, 2 * toy.burst, a);
        fs(i % 2 ? "#FFE599" : "#FFF8FF", "#4097B0", 1.3);
      }
      ctx.restore();
    }
  },
  gm_nest: (drop = 0, swing = 0) => {
    contactShadow(0, 0, 69, 5, 0);
    for (let d = -1; d <= 1; d += 2) {
      line([[d * 68, 0], [d * 63, -58]], "#905333", 6);
      line([[d * 63, -55], [d * 47 + swing, -39 + drop]], "#BA7C48", 3);
      oval(d * 63, -56, 5, 5); fs("#FFD478", "#905333", 2);
    }
    ctx.save(); ctx.translate(swing, drop);
    ctx.beginPath(); ctx.moveTo(-50, -41);
    ctx.bezierCurveTo(-47, -4, 47, -4, 50, -41);
    ctx.quadraticCurveTo(0, -31, -50, -41);
    fs(roomShade(-40, 28, "#FFCC7D", "#D58A4A"), "#905333", 2.5);
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      const x = i * 11;
      ctx.moveTo(x, -34); ctx.lineTo(x * .85, -16 - i * i * 1.2);
    }
    fs(null, "#B76D39", 2);
    nestEdge(0, 0);
    heartPath(0, -24, 17); fs("#FFF1D2", "#AA5941", 1.5); ctx.restore();
  },
  gm_rope: () => hammock("#F4E3C4", "#A68A64", null),
  gm_stripe: () => hammock("", "#2F6AB0", ["#FFFFFF", "#8CC4FF", "#FFFFFF", "#8CC4FF", "#FFFFFF"]),
  gm_rainbow: () => hammock("", "#8A3A6A", ["#FF8A8A", "#FFB066", "#FFE08A", "#9BE38A", "#8CC4FF", "#C2A5FF"]),
  gpt_fern: () => { for (let i = 0; i < 6; i++) leaf(0, -24, 26 - Math.abs(i - 2.5) * 3, 6, -Math.PI / 2 + (i - 2.5) * 0.42 + wob(0.6, i) * 0.03, "#5DBB63", "#2F7D32"); pot(30, 24, "#E07A5F", "#A6452D"); },
  gpt_cactus: () => { rr(-8, -56, 16, 36, 8); fs("#7BC86C", "#2F7D32", 2.4); rr(-18, -44, 8, 16, 4); fs("#7BC86C", "#2F7D32", 2); rr(10, -48, 8, 14, 4); fs("#7BC86C", "#2F7D32", 2); oval(0, -58, 4, 4); fs("#FF7EB6", "#B02567", 1.6); pot(30, 22, "#F2C14E", "#A8730A"); },
  gpt_bamboo: () => { for (const [x, h] of [[-8, 56], [0, 64], [8, 50]]) { rr(x - 3, -h, 6, h - 20, 2); fs("#9BCB5A", "#4F7A2A", 1.6); leaf(x, -h + 4, 12, 4, -0.6 + x * 0.05, "#7ED36B", "#2F7D32"); } pot(32, 22, "#FFFFFF", "#9AA7C9"); },
  gy_ball: (angle) => {
    toyShadow(11, angle);
    oval(0, -10, 10, 10); fs(roomShade(-20, 20, "#FFA595", "#E66060"), "#B04A40", 2.2);
    ctx.save(); oval(0, -10, 10, 10); ctx.clip(); ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-10, -12, 20, 4); ctx.restore();
    oval(-3, -15, 3.1, 1.4, -.45); fs("#FFEBDB");
  },
  gy_tunnel: () => { rr(-26, -20, 52, 20, 10); fs("#C7A8EE", "#7A5BB0", 2.4); for (let x = -18; x < 26; x += 9) line([[x, -19], [x, -1]], "#A98AD8", 1.6); oval(-26, -10, 6, 10); fs("#4A3878", "#7A5BB0", 2); },
  gy_butterfly: () => {
    line([[-14, 0], [-14, -22]], "#8A5A2E", 2.2); line([[-14, -22], [6, -30]], "#8A5A2E", 1.4);       // a wand with a butterfly on a string
    const flap = S.calm ? 1 : 0.6 + 0.4 * Math.abs(Math.sin(time * 4));
    ctx.save(); ctx.translate(8, petButterfly());
    for (const d of [-1, 1]) { ctx.save(); ctx.scale(d * flap, 1); oval(5, -3, 6, 5); fs("#FFB066", "#C25E12", 1.4); oval(4, 4, 4, 3.5); fs("#FFD23F", "#C25E12", 1.2); ctx.restore(); }
    oval(0, 0, 1.6, 5); fs("#4A2A12"); ctx.restore();
  },
});
Object.assign(PREVIEW_BOX, { gf_white: [0, -64, 120, 68], gf_wood: [0, -64, 120, 68], gf_hedge: [0, -64, 120, 68], gf_bamboo: [0, -64, 120, 68],
  gl_comets: [-62, 0, 124, 88], gp_boats: [-74, -40, 148, 80],
  gl_bulbs: [-90, 0, 120, 64], gl_paper: [-90, 0, 120, 64], gl_star: [-110, 0, 130, 64],
  gp_small: [-74, -40, 148, 80], gp_lily: [-74, -40, 148, 80], gp_koi: [-74, -40, 148, 80], gy_ball: [-18, -26, 36, 30] });
