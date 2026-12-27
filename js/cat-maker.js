"use strict";
// Loaded before core so even the first disk read can validate a coat.
// Only these small choices travel in a save. All colors come from here.
const makerFur = { Black: "#363442", Grey: "#9899A9", White: "#FFFCF6", Orange: "#F99A4C",
  Cream: "#F8D7A4", Brown: "#A57252", Chocolate: "#654338", Silver: "#CDD3DC" };
const makerEye = { Yellow: "#FFE363", Green: "#99DF86", Blue: "#85D6FF", Copper: "#FFA25A" };
const makerOptions = {
  fur: Object.keys(makerFur), pattern: ["Plain", "Tuxedo", "Tabby", "Calico", "Tortoiseshell", "Siamese", "Cow spots"],
  eyes: [...Object.keys(makerEye), "One of each"], paws: ["Plain", "Socks", "Mittens"],
  nose: ["Pink", "Dark"], tip: ["Plain", "White", "Black", "Cream", "Orange"],
};
const makerExtras = { chin: "White chin", chest: "White chest", freckle: "Freckle", cheeks: "Pink cheeks" };
const makerStart = { fur: "Cream", pattern: "Tabby", eyes: "Green", nose: "Pink", paws: "Socks", tip: "Plain", cheeks: true };
function secondFurs(q) {
  if (q.pattern === "Plain") return [];
  const palette = {
    Tuxedo: ["White", "Cream", "Silver"], Tabby: ["Chocolate", "Brown", "Grey", "Black"],
    Calico: ["Black", "Chocolate", "Grey", "Orange"], Tortoiseshell: ["Orange", "Cream", "Chocolate", "Black"],
    Siamese: ["Chocolate", "Grey", "Brown", "Black"], "Cow spots": ["Black", "White", "Chocolate", "Brown"],
  }[q.pattern];
  const distinct = palette.filter(k => contrast(makerFur[k], makerFur[q.fur]) >= 1.55);
  if (distinct.length < 2) distinct.push(...["Black", "Chocolate", "Cream", "White"].filter(k =>
    !distinct.includes(k) && contrast(makerFur[k], makerFur[q.fur]) > 2).slice(0, 2 - distinct.length));
  return distinct;
}
const catSegments = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function" && new Intl.Segmenter("en", { granularity: "grapheme" });
function catText(value, limit = 12) {
  if (typeof value !== "string") return "";
  const text = value.slice(0, 512).replace(/[\u0000-\u001f\u007f\ud800-\udfff]/gu, "");
  let out = "";
  for (const part of catSegments ? catSegments.segment(text) : text) {
    const next = part.segment || part;
    if (!limit-- || out.length + next.length > 144) break;
    out += next;
  }
  return out;
}
// Keep full names in saves and spoken labels. Never split a paw or family
// emoji when a small tile needs a shorter caption.
function catCaption(name, width, weight = 700) {
  if (width >= name.length * 24) return name;
  ctx.font = weight + " " + readingSize(14) + "px " + FONT;
  if (ctx.measureText(name).width <= width) return name;
  for (let n=11; n>0; n--) {
    const s = catText(name,n) + "…";
    if (ctx.measureText(s).width <= width) return s;
  }
  return "…";
}
function cleanCoat(data) {
  if (!data || !makerOptions.fur.includes(data.fur)) return null;
  const q = { name: catText(data.name).trim() };
  for (const [key, list] of Object.entries(makerOptions)) q[key] = list.includes(data[key]) ? data[key] : list[0];
  const colors = secondFurs(q);
  q.second = colors.includes(data.second) ? data.second : colors[0] || "";
  for (const key of Object.keys(makerExtras)) q[key] = data[key] === true;
  return q;
}
const catLimit = 6;
const ownId = id => typeof id === "string" && /^cat-[a-z0-9-]{6,64}$/.test(id);
function cleanOwn(game) {
  const gone = Array.isArray(game.catGone) ? game.catGone.filter(ownId) : [];
  game.catGone = [...new Set(gone)].slice(-96);
  const cats = game.ownCats, clean = {};
  if (cats && typeof cats === "object" && !Array.isArray(cats)) {
    for (const id of Object.keys(cats)) {
      if (!ownId(id) || game.catGone.includes(id)) continue;
      const q = cleanCoat(cats[id]);
      if (q) clean[id] = q;
      if (Object.keys(clean).length === catLimit) break;
    }
  }
  game.ownCats = clean;
}
const madeCat = (key, game = S) => ownId(key) && game.ownCats?.[key];
// Only commit the choices she actually changed. Another tab may rename
// this cat even while the editor is open or a save is waiting for its lock.
function mergeCoat(start, draft, current) {
  const q = { ...current };
  for (const k of Object.keys(draft)) if (start[k] !== draft[k]) q[k] = draft[k];
  return cleanCoat(q);
}
function mergeOwn(out, base, local, remote) {
  const gone = g => Array.isArray(g.catGone) ? g.catGone.filter(ownId) : [];
  out.catGone = [...new Set([...gone(remote), ...gone(local)])];
  out.ownCats = {};
  // Keep the disk order. A stale edit cannot revive a deleted cat, even
  // after its tombstone ages out, if it was present in that tab's base.
  for (const id of new Set([...Object.keys(remote.ownCats || {}), ...Object.keys(local.ownCats || {})])) {
    const a = madeCat(id, base), b = madeCat(id, local), c = madeCat(id, remote);
    if (!ownId(id) || out.catGone.includes(id) || a && (!b || !c)) continue;
    out.ownCats[id] = a ? mergeCoat(a,b,c) : b || c;
  }
  cleanOwn(out);
}

// Region data are independent of pose, scale and paint caches. See COAT-SPEC.md.
const coatCache = new WeakMap(), ownShapes = new WeakMap();
function coatSpec(key, game = S) {
  const draft = typeof key === "object" ? key : madeCat(key, game);
  const src = draft || (HEROES.includes(key) ? CATS[key] : CATS.k);
  if (coatCache.has(src)) return coatCache.get(src);
  const q = draft && cleanCoat(draft);
  if (draft && !q) return coatSpec("k", game);
  const C = q ? customCoat(q) : src;
  const mk = C.mark, white = "#FFFFFF", tux = mk === "tux" || mk === "tabbytux";
  C.base = C.fur;
  C.belly = q ? q.chest ? white : tux ? C.light : C.base : ["patch", "tabby"].includes(mk) ? C.base : C.light;
  C.eyes = [C.eye || C.face, C.otherEye || C.eye || C.face];
  C.nose = C.nose || "#EE7589";
  C.socks = q ? q.paws : tux ? "Socks" : "Plain";
  C.front = C.socks === "Plain" ? C.foot || C.base : white;
  C.rear = C.socks === "Socks" ? white : C.foot || C.base;
  C.tailTip = C.tip || C.tail || C.base;
  // Only outline ink on the panels that can actually cross a feature.
  const mask = mk === "points", multi = ["cow","patches","tortie"].includes(mk);
  const dark = c => !!q && contrast(c,C.face) < 4;
  C.rim = dark(C.base) || (mask || multi) && dark(C.patchA) || mk === "tortie" && dark(C.patchB);
  C.mouthRim = dark(mask || tux ? C.light : C.base) || mk === "tortie" && (dark(C.patchA) || dark(C.patchB));
  C.cheeks = C.cheeks !== false;
  C.markings = [];
  const mark = (region, kind, color) => C.markings.push({ region, kind, color });
  if (mk === "tabby" || mk === "tabbytux") for (const part of ["head", "body", "tail"]) mark(part, "stripes", C.stripe || C.dark);
  if (mk === "calico" || mk === "patches" || mk === "tortie" || mk === "cow") {
    for (const part of ["head", "body"]) {
      mark(part, mk, C.patchA || C.tip);
      if (mk !== "cow") mark(part, mk, C.patchB || C.tail);
    }
  }
  if (mk === "patch" || mk === "sparkle") for (const part of ["head", "body"]) mark(part, mk, mk === "patch" ? "#FFCB7A" : C.light);
  if (q && mk === "points") mark("head", "mask", C.ear);
  if (tux || !q && mk !== "patch") mark("head", mk === "tux" ? "blaze" : "muzzle", C.light);
  if (C.belly !== C.base) mark("body", "bib", C.belly);
  if (C.chin) mark("head", "chin", white);
  if (C.freckle) mark("head", "freckle", C.face);
  coatCache.set(src, C);
  return C;
}
function coatRegion(C, region) {
  return { color: C[region] || C.base, markings: C.markings.filter(m => m.region === region) };
}
function catShape(key) {
  if (HEROES.includes(key)) return CAT_SHAPES[key];
  const C = coatSpec(key);
  if (!ownShapes.has(C)) {
    const { ear, spread, cheek, hip, lift } = CAT_SHAPES.k;
    ownShapes.set(C, { ear, spread, cheek, hip, lift });
  }
  return ownShapes.get(C);
}
function customCoat(q) {
  const mk = ["plain", "tux", "tabby", "patches", "tortie", "points", "cow"][makerOptions.pattern.indexOf(q.pattern)];
  const fur = makerFur[q.fur], second = makerFur[q.second], points = mk === "points";
  const odd = q.eyes === "One of each", face = "#201A2B";
  const patchB = mk === "tortie" ? (["Chocolate","Black","Brown"].includes(q.second) ? "#F2A65B" : "#643D36") :
    [fur, second].includes(makerFur.Orange) ? [fur, second].includes(makerFur.Black) ? "#FFF6E6" : "#403440" : "#F39848";
  const tail = points ? second : mk === "patches" ? patchB : undefined;
  const dark = mix(fur, "#100D25", .68);
  return { custom: true, name: q.name || "Kitty", mark: mk, fur, dark, light: second || fur,
    face, bed: mix(fur, "#6653A0", .42), stripe: mk === "tabby" ? second : undefined,
    patchA: second, patchB, ear: points ? second : undefined, foot: points ? second : undefined,
    eye: makerEye[odd ? "Green" : q.eyes], otherEye: odd ? makerEye.Blue : undefined,
    nose: q.nose === "Pink" ? "#FC8CA0" : face, tail, tip: makerFur[q.tip],
    chin: q.chin, cheeks: q.cheeks, freckle: q.freckle };
}

// All masks use the same clipped head and moving haunches as Bean.
function makerMask(g, C) {
  const spot = (x, y, rx, ry, a, fill) => {
    g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 2 * Math.PI); g.fillStyle = fill; g.fill();
  };
  const a = C.patchA, b = C.patchB;
  if (C.mark === "points") {
    g.fillStyle = a; g.beginPath(); g.moveTo(0, -15);
    for (const d of [1, -1]) {
      g.bezierCurveTo(10*d, -14, 25*d, -10, 24*d, 2);
      g.bezierCurveTo(23*d, 12, 10*d, 19, 0, 19);
      if (d === 1) g.moveTo(0, -15);
    }
    g.fill();
  } else if (C.mark === "cow") {
    spot(-21, -15, 18, 26, .18, a);
    spot(23, -26, 11, 17, -.55, a);
    spot(25, 13, 6, 5, .4, a);
  } else if (C.mark === "patches" || C.mark === "tortie") {
    g.fillStyle = a; g.beginPath(); g.moveTo(-42,-46); g.lineTo(-3,-46);
    g.bezierCurveTo(1,-26,-10,-21,-6,-12);
    g.bezierCurveTo(-1,1,-6,12,-17,11); g.bezierCurveTo(-27,11,-23,2,-40,1); g.fill();
    g.fillStyle = b; g.beginPath(); g.moveTo(42,-46); g.lineTo(4,-46);
    g.bezierCurveTo(16,-25,-2,-14,11,-10);
    g.bezierCurveTo(24,-8,18,4,38,3); g.fill();
    if (C.mark === "tortie") {
      spot(-1,-19,4,10,.45,a); spot(18,4,10,8,-.6,a); spot(26,13,4,3,-.4,b);
      spot(-22,14,7,4,.6,b); spot(-13,-14,4,6,-.6,b); spot(6,18,6,5,.1,a);
      spot(18,-15,3,5,.5,a); spot(-6,11,3,3,0,b);
    }
  }
}
function makerHaunch(C, x, y, mirrored) {
  ctx.save(); ctx.clip(); ctx.scale(mirrored ? -x : x, y);
  ctx.fillStyle = C.patchA;
  oval(-.86, .4, .36, .46, -.28); ctx.fill();
  oval(.65, -.45, .39, .55, -.45); ctx.fill();
  if (C.mark !== "cow") ctx.fillStyle = C.patchB;
  oval(.96, .48, .32, .32, .36); ctx.fill();
  oval(-.59, -.6, .27, .26); ctx.fill();
  if (C.mark === "tortie") {
    ctx.fillStyle = C.patchA; oval(.56,.32,.22,.33,.28); ctx.fill();
    ctx.fillStyle = C.patchB; oval(-.98,.24,.21,.17,.18); ctx.fill();
  }
  ctx.restore();
}
const coatRim = "#FFF1DD";
function makerRim(g, show, extra = 1.35) {
  if (!show) return;
  g.save(); g.strokeStyle = coatRim; g.lineWidth += extra; g.stroke(); g.restore();
}

/* ---------- Make a cat ---------- */
// Keep the original palette keys in saves.
const furLabel = v => v === "Grey" ? "Gray" : v;
const makerTabs = { fur: "Fur", pattern: "Pattern", second: "Second color", eyes: "Eyes", paws: "Paws", nose: "Nose", tip: "Tail tip", extras: "Extras" };
const makerInput = document.getElementById("makerInput"), nightImage = document.getElementById("nightImage");
let maker = null, makerBox = null, night = null, catSerial = 0;
const makerPages = () => Object.keys(makerTabs).filter(k => k !== "second" || maker.q.pattern !== "Plain");
const makerTitle = () => maker.id ? "Edit cat" : "Make a cat";
const catBio = () => madeCat(S.hero) ? "Made by you" : t("b_" + S.hero);
function catField() {
  const own = madeCat(S.hero);
  nameInput.maxLength = own ? 144 : 12;
  nameInput.value = own ? own.name : S.names[S.hero] || "";
  nameInput.placeholder = own ? "Kitty" : CATS[S.hero].name;
}
function openMaker(id = "") {
  if (!id && Object.keys(S.ownCats).length >= catLimit) return toast("You have six cats. Choose one to edit.");
  const q = madeCat(id) || cleanCoat(makerStart);
  maker = { id, q, start: q, tab: "fur", undo: [], pet: -9, ask: "", menu: false };
  setupMakerField("Your cat's name", q.name, "Kitty", "words");
  go("maker");
}
function setupMakerField(label, value, placeholder, caps) {
  makerInput.setAttribute("aria-label", label);
  makerInput.setAttribute("autocapitalize", caps);
  makerInput.placeholder = placeholder;
  makerInput.value = value;
}
function makerTyping() {
  const name = screen === "maker", value = catText(makerInput.value, name ? 12 : 36);
  if (makerInput.value !== value) makerInput.value = value;
  if (name && maker) changeMaker({ ...maker.q, name: value }, true);
  if (screen === "goodnight" && night) night.line = value;
}
function changeMaker(q, typing = false) {
  const m = maker;
  if (!typing) q = cleanCoat(q);
  if (sameValue(m.q, q)) return;
  if (!typing || !m.typing) m.undo.push(m.q);
  if (m.undo.length > 60) m.undo.shift();
  m.typing = typing;
  m.q = q; m.samples = null;
  if (!makerPages().includes(m.tab)) m.tab = "pattern";
  if (!typing) makerInput.value = q.name;
}
function undoMaker() {
  if (!maker.undo.length) return;
  maker.q = maker.undo.pop();
  makerInput.value = maker.q.name;
  maker.samples = null; maker.typing = false;
  if (!makerPages().includes(maker.tab)) maker.tab = "pattern";
}
function surpriseCat() {
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const pattern = pick(makerOptions.pattern);
  const natural = { Calico: ["White", "Cream"], Tortoiseshell: ["Black", "Chocolate", "Brown"],
    Siamese: ["Cream", "White", "Silver"], "Cow spots": ["White", "Black"], Tuxedo: ["Black", "Grey", "Chocolate"] };
  const fur = pick(natural[pattern] || makerOptions.fur);
  const q = { name: maker.q.name, pattern, fur, eyes: pattern === "Siamese" ? "Blue" : pick(makerOptions.eyes),
    nose: pick(makerOptions.nose), paws: pick(makerOptions.paws), tip: pick(["Plain", "Plain", "White"]),
    cheeks: Math.random() < .65, freckle: Math.random() < .25, chin: Math.random() < .3 };
  q.second = pattern === "Tabby" ? pick(secondFurs(q)) : secondFurs(q)[0];
  changeMaker(q);
}
function makerBack() {
  if (screen === "goodnight") {
    if (night.hold) { night.hold = false; return; }
    go(night.from); night = null;
    nightImage.removeAttribute("src");
    return;
  }
  if (maker.menu) maker.menu = false;
  else if (maker.ask && maker.ask !== "gone") maker.ask = "";
  else if (!maker.ask && !sameValue(maker.q, maker.start)) maker.ask = "leave";
  else { maker = null; go("mycat"); }
}
function saveMaker() {
  const m = maker;
  if (m.id && !madeCat(m.id)) return toast("This cat was removed.");
  if (!m.id && Object.keys(S.ownCats).length >= catLimit) return toast("You have six cats. Choose one to edit.");
  const id = m.id || "cat-" + saveWriter + "-" + ++catSerial;
  S.ownCats[id] = m.id ? mergeCoat(m.start, m.q, madeCat(id)) : cleanCoat(m.q);
  if (m.wear) S.wear[id] = m.wear;
  if (S.hero !== id) pickCat(id);
  catField();
  maker = null; go("mycat");
}
function deleteMaker() {
  const m = maker;
  if (!madeCat(m.id)) return makerBack();
  m.q = madeCat(m.id);
  m.wear = [hatFor(m.id), neckFor(m.id)];
  if (S.hero === m.id) pickCat("k");
  delete S.wear[m.id]; delete S.ownCats[m.id];
  S.catGone = [...S.catGone, m.id].slice(-96);
  m.ask = "gone"; save();
}
function makerPrompt(x, y, w) {
  const ask = maker.ask, gone = ask === "gone", del = ask === "delete";
  const name = catCaption(maker.start.name || "Kitty", w-116, 900);
  fitLabel(del ? "Remove " + name + "?" : gone ? "Cat removed" : "Leave without saving?", x+w/2, y+19, 18, w-20, INK, 900);
  fitLabel(del ? "Your album pictures will stay." : gone ? "You can still bring this cat back." : "Your changes will be lost.",
    x+w/2, y+48, 14, w-16, SOFT);
  const half = w/2 - 5;
  pillButton(x, y+78, half, 44, gone ? "Done" : del ? "Delete cat" : "Leave", () => {
    if (del) deleteMaker();
    else { maker = null; go("mycat"); }
  }, false);
  pillButton(x+half+10, y+78, half, 44, gone ? "Undo" : del ? "Keep cat" : "Keep editing", () => {
    if (gone) { maker.id = ""; saveMaker(); } else maker.ask = "";
  }, true);
}
function makerPicture(key, value, q, cx, cy, s) {
  if (key === "pattern") {
    drawCat(cx, cy-1, s * 1.08, q, { still: true, wake: 1, noShadow: true });
    return;
  }
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s/44, s/44);
  ctx.lineCap = ctx.lineJoin = "round";
  const C = coatSpec(q), edge = C.dark;
  if (key === "fur" || key === "second") {
    oval(0,0,18,18); fs(makerFur[value], "#52425677", 1.6);
    line([[-10,-9],[-6,-12],[-2,-13]], "#FFFFFF99", 3);
  } else if (key === "eyes") {
    C.eyes.forEach((c,i) => {
      const x = i ? 12 : -12;
      oval(x,0,10,12); fs(c, C.face, 2);
      oval(x,0,5.8,9); fs(C.face); oval(x-2,-4,3,3); fs("#FFFFFF");
    });
  } else if (key === "paws") {
    for (const d of [-1,1]) {
      oval(15*d,-5,9,8); fs(C.rear, edge, 1.8);
      oval(9*d,5,9,10); fs(C.front, edge, 2);
      for (const x of [-3,3]) line([[d*9+x,14],[d*9+x,10]],edge,1.4);
    }
  } else if (key === "nose") {
    ctx.beginPath(); ctx.moveTo(0,3); ctx.bezierCurveTo(-4,3,-17,-11,-7,-11);
    ctx.bezierCurveTo(17,-14,8,-2,0,3); fs(C.nose,C.face,2);
    ctx.beginPath(); ctx.moveTo(-12,6); ctx.quadraticCurveTo(-6,14,0,3); ctx.quadraticCurveTo(6,14,12,6); fs(null,C.face,2.6);
  } else if (key === "tip") {
    for (const [color, width] of [[edge,17],[C.tail || C.base,13]]) {
      ctx.beginPath(); ctx.moveTo(-13,12); ctx.bezierCurveTo(3,16,15,5,10,-12);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    line([[10,-12],[10.6,-7]],C.tailTip,13);
  }
  ctx.restore();
}
function makerGrid(x, y, w, h) {
  const m = maker, key = m.tab, menu = m.menu, extras = !menu && key === "extras";
  const list = menu ? makerPages() : extras ? Object.keys(makerExtras) : key === "second" ? secondFurs(m.q) : makerOptions[key];
  const cols = extras ? 2 : list.length === 5 ? 3 : Math.min(4, list.length), cw = w/cols, ch = h/2;
  if (!menu && (!m.samples || m.sampleKey !== key)) {
    m.sampleKey = key;
    m.samples = list.map(v => cleanCoat({ ...m.q, [key]: v }));
  }
  if (!menu && key === "pattern" && m.q.second) {
    const mid = x+cw*3.5, top = y+ch;
    rr(mid-cw/2+3,top+3,cw-6,ch-6,15); fs("#FFFDF9","#B34A05",1.5);
    oval(mid,top+ch*.36,Math.min(ch*.18,14),Math.min(ch*.18,14)); fs(makerFur[m.q.second],INK,1.5);
    fitLabel("Color",mid,top+ch-15,14,cw-8,INK,800);
    buttons.push({x:mid-cw/2+2,y:top+2,w:cw-4,h:ch-4,label:"Second color, "+furLabel(m.q.second),onTap:()=>{m.tab="second";}});
  }
  list.forEach((v,i) => {
    const mid = x+cw*(i%cols+.5+(list.length === 5 && i >= 3 ? .5 : 0)), top = y+ch*Math.floor(i/cols)+(list.length <= cols ? ch/2 : 0);
    const on = menu ? key === v : extras ? m.q[v] : m.q[key] === v;
    const title = menu ? makerTabs[v] : extras ? makerExtras[v] : furLabel(v);
    const box = { x: mid-cw/2+2, y: top+2, w: cw-4, h: ch-4 };
    ctx.save(); pressFeedback(box.x,box.y,box.w,box.h);
    rr(box.x+1,box.y+1,box.w-2,box.h-2,15);
    fs(on ? "#FFF0C6" : "#FFFDF9", on ? "#B34A05" : "#DAD7E5", on ? 3 : 1.3);
    if (menu || extras) {
      if (extras) {
        const bx = mid-cw/2+21, by = top+ch/2;
        oval(bx,by,10,10); fs(on ? "#277557" : "#FFFFFF", "#277557", 1.6);
        if (on) line([[bx-5,by],[bx-1,by+4],[bx+5,by-4]],"#FFFFFF",2.6);
      }
      const words = menu ? title.split(" ") : [title];
      words.forEach((s,j) => fitLabel(s, mid+(extras ? 11 : 0), top+ch/2+(j-(words.length-1)/2)*19, 15, cw-(extras ? 44 : 10), INK, 800));
    } else {
      const s = Math.min(50, ch-28, cw*.73);
      makerPicture(key,v,m.samples[i],mid,top+(ch-17)/2,s);
      const short = { Tortoiseshell: "Tortie" };
      fitLabel(short[v] || title,mid,top+ch-15,14,cw-8,INK,800);
    }
    ctx.restore();
    const full = { Socks: "White socks", Mittens: "White mittens in front", Tabby: "Tabby stripes", Calico: "Calico patches", Siamese: "Siamese points", "One of each": "One of each, green and blue" };
    buttons.push({ ...box, label: full[title] || title, state: on, onTap: () => {
      if (menu) { m.tab = v; m.menu = false; m.samples = null; }
      else changeMaker({ ...m.q, [extras ? v : key]: extras ? !on : v });
    } });
  });
}
function drawMaker() {
  const m = maker, wide = shortWide(), bottom = H-safeArea().b-10, top = topY+56;
  const panel = wide ? Math.min(W*.4, 330) : 0, w = Math.min(504, W-panel-24), x = panel+(W-panel-w)/2;
  const cx = (panel || W)/2, h = Math.max(122, Math.min(204, (bottom-top)*(wide ? .5 : .285)));
  const grid = bottom-h-55, controls = grid-56, nameY = (wide ? bottom : controls-10)-48;
  const catH = nameY-top-6, s = Math.min((panel || W)*.72, catH*.88, 455);
  const cy = top+catH*.43;
  makerBox = null;
  if (!m.ask) {
    roundButton(14,topY+3,40,"back",makerBack);
    pillButton(W-94,topY+2,82,41,"Save",saveMaker,true);
  }
  fitLabel(makerTitle(), W/2-(m.ask ? 0 : 12),topY+25,23,W-184,INK,900);
  cushion(cx,cy+.29*s,s,PINK_BED);
  const age = time-m.pet, smile = S.calm ? +(age < .75) : catPulse(age,.94);
  const q = CatRig.reset();
  q.smile = smile; q.roll = S.calm ? 0 : -.105*smile;
  if (!S.calm) {
    q.blink = catPulse((time+1)%4.7,.23);
    q.head.y -= .8*Math.sin(time*2.8);
    q.tail[12] += 2*Math.sin(time*2)+3*smile;
  }
  CatRig.draw(ctx,q,{x:cx,y:cy+.36*s,scale:s/100,coat:m.q});
  if (m.ask) return makerPrompt(x,wide ? top+28 : controls,w);
  buttons.push({x:cx-s*.53,y:top,w:1.06*s,h:catH,label:"Pet " + (m.q.name || "Kitty"),onTap:()=>{ m.pet=time; }});
  const nw = Math.min(314,(panel || W)-26);
  makerBox = { x:cx-nw/2, y:nameY, w:nw-(m.id ? 92 : 0), h:48 };
  if (m.id) pillButton(cx+nw/2-86,nameY,86,42,"Delete",()=>{m.ask="delete";},false);
  const pages = makerPages(), index = pages.indexOf(m.tab);
  const step = d => { m.menu=false; m.tab=pages[(index+d+pages.length)%pages.length]; };
  roundButton(x+5,controls+4,40,"back",()=>step(-1),{label:"Previous choice"});
  roundButton(x+w-45,controls+4,40,"fwd",()=>step(1),{label:"Next choice"});
  const mid = x+w/2;
  const text = m.menu ? "Choose a part" : makerTabs[m.tab];
  fitLabel(text,mid-7,controls+17,19,w-142,INK,900);
  line([[mid+74,controls+14],[mid+79,controls+19],[mid+84,controls+14]],INK,2.4);
  pages.forEach((k,i)=>{ oval(mid+13*(i-(pages.length-1)/2),controls+37,i===index?4:2.7,i===index?4:2.7); fs(i===index?"#AA4100":"#656685"); });
  buttons.push({ x:x+54,y:controls,w:w-108,h:48,label:text+", "+(index+1)+" of "+pages.length+", choose a part",onTap:()=>{m.menu=!m.menu;} });
  makerGrid(x,grid,w,h);
  const foot = bottom-46;
  roundButton(x+5,foot,40,"undo",undoMaker,{ label:"Undo last change",dim:!m.undo.length });
  pillButton(x+60,foot-1,w-120,43,"Surprise me",surpriseCat,false);
  roundButton(x+w-45,foot,40,"restart",()=>changeMaker(m.start),{label:"Start over"});
}
function makerDescription() {
  const m = maker;
  if (m.ask) return m.ask === "delete" ? "Remove " + (m.start.name || "Kitty") + "? Your album pictures will stay." :
    m.ask === "gone" ? "Cat removed. You can still bring this cat back." : "Leave without saving?";
  return [furLabel(m.q.fur), m.q.pattern, furLabel(m.q.second), m.q.eyes + " eyes", m.q.paws + " paws", m.q.nose + " nose",
    furLabel(m.q.tip) + " tail tip", ...Object.keys(makerExtras).filter(k => m.q[k]).map(k => makerExtras[k])].filter(Boolean).join(", ");
}

/* ---------- Goodnight card ---------- */
const nightLines = [
  "I saved you a warm spot.", "My paws are off duty.", "Meet me in the morning sun.",
  "One last purr for you.", "The moon is on tiptoe.", "My dreams have whiskers.",
  "Sleep well, my favorite human.", "Your side is still warm.", "I put the stars to bed.", "Goodnight from under the quilt."
];
function nightMoon(x,y,r) {
  ctx.beginPath(); ctx.moveTo(x+r*.33,y-r*.95);
  ctx.bezierCurveTo(x-r*1.25,y-r*1.21,x-r*1.35,y+r*.97,x+r*.05,y+r);
  ctx.quadraticCurveTo(x+r*.81,y+r,x+r,y+r*.26);
  ctx.bezierCurveTo(x+r*.14,y+r*.63,x-r*.26,y-r*.46,x+r*.33,y-r*.95);
  fs("#FFDF83","#FFF1B6",r*.075);
}
const moonButton = {label:"Goodnight card", onTap:openGoodnight};
// Keep static Home icons out of the per-frame drawing work.
function homeStamp(button, x, y, size, paint) {
  if (button.size !== size) {
    const live = ctx, stamp = document.createElement("canvas");
    stamp.width = stamp.height = 150;
    try {
      ctx = stamp.getContext("2d");
      ctx.translate(75,75); ctx.scale(3,3);
      paint(size);
    } finally { ctx = live; }
    button.art = stamp; button.size = size;
  }
  ctx.drawImage(button.art,x-25,y-25,50,50);
}
function moonIcon() {
  ctx.rotate(-.12);
  rr(-21,-17,42,34,8); fs("#484875","#FFF9EB",3);
  nightMoon(-5,0,11); ctx.fillStyle="#FFF3C5"; twinkle(10,-6,3.5); twinkle(13,4,2);
}
function nightButton(x,y,w) {
  if (w > 48) return pillButton(x,y+2,w,40,"Goodnight card",openGoodnight,false,{wrap:true});
  if (tapPulse) { ctx.save(); pressFeedback(x,y,w,48); }
  homeStamp(moonButton,x+24,y+24,48,moonIcon);
  if (tapPulse) ctx.restore();
  placeButton(moonButton,x,y,w,48);
}
function openGoodnight() {
  night = { from:screen, index:0, line:"", hold:false };
  setupMakerField("Your goodnight message","","Write your own line","sentences");
  go("goodnight");
}
const nightWords = () => night.line.trim() || nightLines[night.index];
const holdWords = "Press and hold the picture to save it.";
const nightDescription = () => catName(S.hero) + " asleep under the moon. " + nightWords() + (night.hold ? " "+holdWords : "");
function nightPicture(words) {
  const sheet = document.createElement("canvas");
  sheet.width = 1080; sheet.height = 1350;
  const live = ctx;
  try {
    ctx = sheet.getContext("2d");
    ctx.scale(3,3);
    ctx.lineJoin = ctx.lineCap = "round";
    nightScene(words);
  } finally { ctx = live; }
  return sheet;
}
function nightScene(words) {
  const wall = roomPut("wall"), floor = roomPut("floor");
  const [deep,soft] = ({
    w_stripe:["#42568D","#A4CAFF"], w_dots:["#884875","#FFB4C6"], w_flower:["#366A6C","#9BDCCA"],
    w_fish:["#385B82","#90D4E5"], w_plain:["#885065","#FFB697"],
  })[wall] || ["#695183","#D8B8F3"];
  const paper = "#FFF4D9", ink = "#393358";
  const text = (s,y,size,width,color,weight=800) => {
    ctx.fillStyle=color; ctx.textAlign="center"; ctx.textBaseline="middle";
    do { ctx.font=weight+" "+size--+"px "+FONT; } while (size>8 && ctx.measureText(s).width>width);
    ctx.fillText(s,180,y,width);
  };
  (PATTERNS[wall] || PATTERNS.w_plain)(0,0,360,350);
  (PATTERNS[floor] || PATTERNS.f_wood)(0,350,360,100);
  ctx.fillStyle="#3B31694A"; ctx.fillRect(0,0,360,450);
  // A round-topped window set into her wallpaper.
  const arch = () => {
    ctx.beginPath(); ctx.moveTo(27,262); ctx.lineTo(27,157);
    ctx.bezierCurveTo(27,-26,333,-26,333,157); ctx.lineTo(333,262); ctx.closePath();
  };
  arch(); fs(paper,deep,13); ctx.strokeStyle=paper; ctx.lineWidth=9; ctx.stroke();
  ctx.save(); arch(); ctx.clip();
  const sky=ctx.createLinearGradient(0,20,0,254);
  sky.addColorStop(0,"#232551"); sky.addColorStop(.56,"#514884"); sky.addColorStop(1,soft);
  ctx.fillStyle=sky; ctx.fillRect(0,0,360,270);
  const glow=ctx.createRadialGradient(178,63,10,178,63,64);
  glow.addColorStop(0,"#FFD98766"); glow.addColorStop(1,"#FFBE7900"); ctx.fillStyle=glow; ctx.fillRect(100,0,160,140);
  nightMoon(178,62,26);
  ctx.fillStyle=paper;
  for (const [x,y,r] of [[74,84,4],[104,64,2],[131,76,3],[212,46,2],[211,83,4],[250,64,3],[281,82,2],[307,128,4],[52,138,3],[106,151,4],[266,159,4]]) twinkle(x,y,r);
  for (let i=0;i<32;i++) {
    const x=40+i*147%284, y=32+i*37%147;
    if (y>91 && y<129 || Math.abs(x-180)<40) continue;
    oval(x,y,i%3===1?1.2:.75,.9); ctx.fill();
  }
  for (const side of [-1,1]) {
    ctx.save(); ctx.translate(side===1 ? 0 : 360,side===1 ? 0 : -13); ctx.scale(side,1);
    ctx.beginPath(); ctx.moveTo(15,176); ctx.bezierCurveTo(24,156,54,152,60,179);
    ctx.bezierCurveTo(71,165,98,175,98,190); ctx.quadraticCurveTo(131,175,146,224);
    ctx.lineTo(15,240); fs("#FFF1EE55"); ctx.restore();
  }
  text(words,111,19,267,paper);
  ctx.restore();
  // Bed posts, paired pillows, then her curled silhouette.
  oval(180,395,161,19); fs("#302B5540");
  for (const x of [55,305]) { rr(x-13,359,26,42,8); fs(soft,deep,3); }
  rr(27,208,306,161,38); fs(soft,deep,4);
  rr(35,217,290,141,30); fs(mix(soft,paper,.48),deep,1.5);
  for (const side of [-1,1]) {
    const x=180+side*76;
    ctx.save(); ctx.translate(x,265); ctx.rotate(.115*side);
    rr(-63,-39,126,78,22); fs("#FFF7E8",deep,2.6);
    ctx.setLineDash([3,4]); rr(-56,-32,112,64,16); fs(null,soft,1.6); ctx.setLineDash([]);
    ctx.fillStyle=soft; drawHeart(side*31,0,23); ctx.restore();
  }
  oval(180,303,111,17); fs("#4840664D");
  CatRig.draw(ctx,CatRig.reset("curl",{calm:true}),{x:184,y:300,scale:S.hat ? 1.88 : 2.31,coat:S.hero,outfit:{hat:S.hat,neck:S.neck}});
  // Individually pieced quilt with a rolled hem and stitched name tag.
  ctx.save(); rr(17,295,326,95,22); ctx.clip();
  const quilt=[soft,mix(soft,paper,.58),mix(soft,deep,.63),paper];
  for (let i=0;i<16;i++) {
    const x=17+i%8*41, y=i<8 ? 295 : 343;
    ctx.fillStyle=quilt[(i+(i<8?0:2))%4]; ctx.fillRect(x,y,42,49);
    if (i%3===0) { ctx.fillStyle=deep; drawHeart(x+20,y+27,18); }
    else { poly([[x,y],[x+41,y],[x,y+48]]); fs("#FFFFFF55"); }
  }
  ctx.setLineDash([2,3]);
  for (let i=1;i<8;i++) line([[17+i*41,299],[17+i*41,390]],"#FFFFFFC9",1.6);
  line([[17,343],[343,343]],"#FFFFFFC9",1.6);
  ctx.restore(); rr(17,295,326,95,22); fs(null,deep,3.5);
  rr(15,294,330,17,9); fs(mix(soft,paper,.58),deep,3);
  rr(90,321,180,54,22); fs(paper,deep,2);
  ctx.setLineDash([2,4]); rr(95,326,170,44,18); fs(null,deep,1.2); ctx.setLineDash([]);
  text(catName(S.hero),349,24,151,ink,900);
  rr(124,412,112,24,12); fs("#FFF4D9EC");
  text("Drop the Bean",424,11,98,ink);
}
function nightPreview() {
  const n = night, words = nightWords();
  if (n.words !== words || n.hero !== S.hero || n.coat !== coatSpec(S.hero) || n.hat !== S.hat || n.neck !== S.neck) {
    Object.assign(n,{ words, hero:S.hero, coat:coatSpec(S.hero), hat:S.hat, neck:S.neck, picture:nightPicture(words) });
  }
  return n.picture;
}
function holdPicture(url) {
  nightImage.alt = nightDescription();
  nightImage.src = url;
  night.hold = true;
  gameAccess.invalidate();
}
function homeScreenPhone(nav) {
  return (nav.standalone || window.matchMedia?.("(display-mode: standalone)").matches) &&
    (/iPhone|iPad|iPod/.test(nav.userAgent) || nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
}
function sendPicture(share) {
  const n = night;
  // Keep user activation on iOS. Encode only on request, before any awaits.
  const url = nightPreview().toDataURL("image/png"), name = "goodnight.png";
  if (share) {
    try {
      const bytes = Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0));
      const file = new File([bytes], name, {type:"image/png"});
      const data = {files:[file]};
      if (navigator.share && navigator.canShare?.(data)) {
        navigator.share(data).catch(err => {
          if (err?.name !== "AbortError" && night === n) holdPicture(url);
        });
        return;
      }
    } catch (e) { /* File sharing unavailable. Offer the local picture. */ }
    toast("Share the saved picture from your files.");
  }
  const link = document.createElement("a");
  if (homeScreenPhone(navigator) || !("download" in link)) return holdPicture(url);
  try {
    link.href = url; link.download = name; document.body.appendChild(link); link.click();
  } catch (e) { holdPicture(url); }
  finally { link.remove(); }
}
function drawGoodnight() {
  const n = night, wide = shortWide(), bottom = H-safeArea().b-12, top = topY+59;
  const panel = wide ? .47*W : 0, w = Math.min(W-panel-24,460), x = panel+(W-panel-w)/2;
  const width = Math.min((panel || W)-32, (bottom-top-(wide?0:n.hold?50:190))*.8, 534);
  const cy = wide ? (bottom+top)/2 : top+width*.625;
  n.box = { x: ((panel || W)-width)/2, y: cy-width*.625, w:width, h:width*1.25 };
  roundButton(14,topY+3,40,"back",makerBack);
  fitLabel("Goodnight card",W/2,topY+25,23,W-120,INK,900);
  const b = n.box;
  rr(b.x-3,b.y-3,b.w+6,b.h+6,5); fs("#FFFFFF");
  ctx.drawImage(nightPreview(),b.x,b.y,b.w,b.h);
  makerBox = null;
  if (n.hold) return fitLabel(holdWords,x+w/2,wide?cy:bottom-19,15,w,INK,800);
  const y = wide ? cy-90 : b.y+b.h+Math.max(12,(bottom-b.y-b.h-166)/2);
  const step = d => {
    n.index = (n.index+d+nightLines.length)%nightLines.length;
    makerInput.value = n.line = "";
  };
  roundButton(x+4,y+2,40,"back",()=>step(-1),{label:"Previous line"});
  roundButton(x+w-44,y+2,40,"fwd",()=>step(1),{label:"Next line"});
  const lines = wrapLines(nightLines[n.index],w-108,15,800);
  lines.forEach((s,i)=>fitLabel(s,x+w/2,y+23+(i-(lines.length-1)/2)*20,15,w-108,INK,800));
  makerBox = {x,y:y+60,w,h:48};
  const half = w/2-5;
  pillButton(x,y+122,half,44,"Share",()=>sendPicture(true),false);
  pillButton(x+w-half,y+122,half,44,"Save picture",()=>sendPicture(false),true);
}
