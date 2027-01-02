"use strict";
// Run with the same NODE_PATH as run-selftest. --review also writes the
// two phone contact sheets, a timing strip and temporary size comparisons.
const {page,read} = require("./run-selftest");
const {createCanvas} = require("@napi-rs/canvas");
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const subjects = require("./picture-subjects.json"), routes = require("./solutions.json");
const names = "heart moon star sun fish house cup boat umbrella kite sock bow flower cat paw tree balloon apple key bell crown cloud mitten candle butterfly mushroom".split(" ");
const samples = new Map(names.map(name => [name,0]));
for (const [n,{subject}] of Object.entries(subjects)) if (subject && n%25 && !samples.get(subject)) samples.set(subject,+n);
// Draft cell spans for subjects still waiting for a level.
const previews = {flower:[0,1,6,7],tree:[0,1,5,6],key:[1,0,3,7],
  crown:[0,1,6,4],balloon:[1,0,4,7],apple:[0,1,6,7]};
const review = process.argv.includes("--review");
const frame = {style:{width:375,height:667}}, w = page(frame), disk = new Map();
const run = code => vm.runInContext(code,w);
let frames = 2;
Object.assign(w, {routes, assert, localStorage:{
  get length() {return disk.size;}, key:i=>[...disk.keys()][i], getItem:k=>disk.get(k)??null,
  setItem:(k,v)=>disk.set(k,String(v)), removeItem:k=>disk.delete(k)
}, requestAnimationFrame(fn){if(frames-->0)fn(0);},setTimeout(){},setInterval(){}});
w.runTags(read("index.html"));
const cv = run(`
opening=null; time=10; S.setup=S.peekGift=S.shapesSeen=S.keepsakesSeen=true;
S.sound=S.music=false; S.twists=TWISTS.map((_,i)=>i);
let seed49=21; Math.random=()=>((seed49=(Math.imul(seed49,1664525)+1013904223)>>>0)/4294967296);
function advance49(dt) {
  while(dt>1e-9) {
    const tick=Math.min(dt,.05);
    time+=tick; update(tick); dt-=tick;
  }
}
function solve49(n,calm) {
  S.calm=calm; startLevel(n-1,false,false,true); overlay=null; introT=9; fade=0;
  for(const [id,r,c] of routes[levelIndex]) assert(doStep(beds.find(b=>b.id===id),r,c));
  assert.equal(overlay.kind,"win");
  if(L.picture) assert.equal(overlay.delay,1+(calm?0:LEAVE));
  assert(!overlay.pictureSheet);
  const saved=JSON.parse(localStorage.getItem(SAVE_KEY));
  assert(saved.stars[levelIndex] && !saved.spot && saved.coins===S.coins, "win absent before first picture frame");
}
function tap49(x=W/2,y=H/2){
  for(const type of ["pointerdown","pointerup"])
    cv.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,clientX:x,clientY:y}));
}
cv`);
for (const [n,{subject,rect}] of Object.entries(subjects)) {
  if (subject && n%25) assert.equal(run("JSON.stringify(PICTURE_MAP["+n+"])"),JSON.stringify([subject,...rect]));
  else assert(!run("PICTURE_MAP["+n+"]"));
}
w.subjects49=subjects;
run(`
assert(LEVELS.every((l,i)=>!!subjects49[i+1]===!!l.picture));
for(const [i,l] of LEVELS.entries()) if(l.picture){
  solve49(i+1,true); advance49(.7); render();
  const expected=!!(subjects49[i+1].subject && (i+1)%25);
  assert.equal(!!overlay.pictureSheet,expected,"picture "+(i+1));
  advance49(expected ? .99 : .29);
  assert(overlay.delay>0 && !overlay.rang);
  advance49(.02);
  assert(!overlay.delay && overlay.rang);
}
for(const calm of [true,false]) for(const hz of [30,60,120]){
  solve49(1230,calm);
  const wait=overlay.delay+.7;
  for(let j=1;j<=Math.ceil(wait*hz)+1;j++){
    advance49(1/hz); render();
    if(j/hz<wait-1e-6) assert(overlay.delay>0 && !overlay.t && !overlay.rang);
    if(j/hz>=wait-1.2 && j/hz<wait-1e-6)
      assert(overlay.pictureSheet && !buttons.length && rewardActive(overlay));
  }
  assert(!overlay.delay && overlay.t>0 && overlay.rang);
  assert(Math.abs(overlay.t-((Math.ceil(wait*hz)+1)/hz-wait))<1e-6);
  for(const t of [.02,.26,.86,1.05,1.67]){
    solve49(1230,calm);
    const balance=S.coins;
    advance49(overlay.delay-1+.02); render();
    const sheet=overlay.pictureSheet;
    assert(sheet);
    advance49(t-.02); render();
    assert(overlay.pictureSheet===sheet && !buttons.length && (!calm || !particlesDrawn));
    tap49(t>1?4:W/2,t>1?H-4:H/2); render();
    assert(overlay.skipped && !overlay.delay && buttons.length && !rewardActive(overlay));
    assert(!leaving.length && !effects.length && !confetti.length && S.coins===balance);
    startLevel(1236,false,false,true); render();
    assert(!overlay && !finished && !boardArt.details.some(d=>d.print));
  }
}
for(const calm of [false,true]){
  // A failed stamp still opens on the old one-second boundary.
  const paint=paintPicture;
  paintPicture=()=>{throw Error("picture failed")};
  solve49(1230,calm); advance49((calm?0:LEAVE)+.6); render();
  paintPicture=paint;
  assert(overlay.pictureSheet===null);
  advance49(.41);
  assert(!overlay.delay && overlay.rang && Math.abs(overlay.t-.01)<1e-6);

  const sounds=[], original={...sfx};
  for(const name of ["finish","cascade","win","star"]) sfx[name]=()=>sounds.push(name);
  solve49(1230,calm); advance49((calm?0:LEAVE)+.6); render();
  advance49(.6); render();
  const card=overlay, hold=card.pictureHold, coins=S.coins;
  assert(hold>0 && !card.rang && card.chain && sounds.join()==="cascade");
  document.hidden=true; document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("pagehide")); frame(10000);
  document.hidden=false; document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("pageshow")); frame(40000);
  assert(overlay===card && hold===card.pictureHold && !frameError && S.coins===coins);
  advance49(.49); render(); assert(!card.rang && !buttons.length);
  advance49(1.6);
  assert(card.rang && sounds.join()===(calm?"cascade,star":"cascade,star,star,star"));

  sounds.length=0;
  solve49(1230,calm); advance49((calm?0:LEAVE)+.6); render(); advance49(.6);
  tap49(); render();
  // Simulate a ringing bell without requiring an audio device.
  const ringing={}; bellBus=ringing; S.sound=true; advance49(.1);
  assert(bellBus===ringing && sounds.join()==="cascade");
  bellBus=null; S.sound=false;
  Object.assign(sfx,original);

  solve49(1237,calm);
  assert.equal(overlay.delay,calm?0:.30);
  advance49(.31); render();
  assert(overlay.rang && !overlay.pictureSheet && Math.abs(overlay.t-(calm ? .31 : .01))<1e-6);
}
`);
// Check the actual reveal sequence, including gaps and chapter endings.
// Compare the rendered stamps too, so an empty switch arm cannot pass.
const gallery = [];
for(const subject of names) {
  const levels=Object.keys(subjects).filter(n=>subjects[n].subject===subject).map(Number);
  if(!["heart","moon","star","cup"].includes(subject) && levels.length<=4) continue;
  const min=subject==="heart"?10:subject==="moon"?8:4;
  const seen=new Map();
  let last, previous;
  for(const n of levels) {
    if(n%25===0) continue;
    const v=run("pictureVariant("+JSON.stringify(subject)+","+n+").id");
    assert.notEqual(v,last,"repeated design at "+n);
    const stamp=run("solve49("+n+",false);advance49(LEAVE+.6);render();overlay.pictureSheet");
    assert(stamp,"missing "+subject+" at "+n);
    const pixels=stamp.getContext("2d").getImageData(0,0,640,640).data;
    assert(pixels.some((value,i)=>i%4===3 && value===255),"empty picture "+n);
    const hash=require("node:crypto").createHash("sha256").update(pixels).digest("hex");
    assert.notEqual(hash,previous,"same drawing at "+n);
    if(!seen.has(v)) seen.set(v,hash);
    last=v; previous=hash;
    gallery.push([subject,n]);
  }
  assert(seen.size>=Math.min(min,levels.filter(n=>n%25).length),subject+" variants");
  assert.equal(new Set(seen.values()).size,seen.size,subject+" duplicate drawing");
  console.log(subject,seen.size,"distinct variants");
}
// Real game paints, one frame at a time. Exclude cold stamp creation,
// input dispatch, screen capture and VM entry from the sample.
for (const [width,height] of [[375,667],[390,844],[768,1024]]) {
  Object.assign(frame.style,{width,height}); run("resize()");
  // A busy computer can stall any single frame. A slow drawing is slow in
  // every round, so only a limit missed three times in a row is a failure.
  let benchmark;
  for (let round = 0; round < 3 && !(benchmark?.[119] < 8); round++) benchmark = run(`(()=>{
    const frames=[];
    for(const calm of [false,true]) {
      solve49(1230,calm); advance49((calm?0:LEAVE)+.10); render();
      const first=overlay.pictureSheet;
      for(let j=0;j<60;j++){
        const t=performance.now();
        advance49(1/120); render();
        frames.push(performance.now()-t);
        assert(first===overlay.pictureSheet);
      }
    }
    return frames.sort((a,b)=>a-b);
  })()`);
  console.log(width+"x"+height,"warm update + render ms, n=120, median, p95, max",
    ...[59,113,119].map(i=>benchmark[i].toFixed(3)));
  assert(benchmark[119]<8);
}
console.log(Object.keys(subjects).length,"pictures checked, including unchanged finales. Save, clock, Calm, tap and next level passed.");
function sheet(width,height) {
  const canvas=createCanvas(width,height), g=canvas.getContext("2d");
  g.fillStyle="#fff5e8"; g.fillRect(0,0,width,height);
  g.fillStyle="#523649"; g.font="bold 15px sans-serif"; g.imageSmoothingQuality="high";
  return g;
}
function put(g,x,y,width,height,full=false) {
  const [a,b,c,d]=full?[0,0,cv.width,cv.height]:run("[gx-16,gy-16,cols*cell+32,rows*cell+38]");
  const k=Math.min(width/c,height/d);
  g.drawImage(cv,a,b,c,d,x+(width-c*k)/2,y+(height-d*k)/2,c*k,d*k);
}
function write(g,path){fs.writeFileSync(path,g.canvas.toBuffer("image/png"));}
if (review) {
  fs.mkdirSync(".shots",{recursive:true});
  const strip=sheet(8*225,2*308);
  for (const [width,height] of [[375,667],[390,844],[768,1024]]) {
    Object.assign(frame.style,{width,height}); run("resize()");
    const columns=9, contact=sheet(columns*204,Math.ceil((samples.size+1)/columns)*286);
    const specialColumns=10, special=sheet(specialColumns*204,Math.ceil(gallery.length/specialColumns)*286);
    const overview=[[subjects[1230].subject,1230],...samples];
    let j=0;
    for(const [name,n] of [...overview,...gallery]){
      const extra=j>=overview.length, dest=extra?special:contact, perRow=extra?specialColumns:columns;
      const pos=extra?j-overview.length:j, level=n||1230, x=(pos%perRow)*204, y=Math.floor(pos/perRow)*286;
      const original=run("PICTURE_MAP["+level+"]");
      if(!n) run("PICTURE_MAP[1230]="+JSON.stringify([name,...(previews[name]||[0,1,6,6])]));
      for(const calm of [false,true]){
        run("solve49("+level+","+calm+");if(!S.calm)advance49(LEAVE)");
        let prev=0, stamp;
        for(const [k,t] of [.04,.15,.23,.32,.41,.55,1.65,3.15].entries()){
          run("advance49("+(t-prev)+");render()"); prev=t;
          if(k===1) stamp=run("overlay.pictureSheet");
          if(k>1) assert(stamp && stamp===run("overlay.pictureSheet"));
          if(k===5 && !calm) {
            put(dest,x+3,y+22,198,261);
            dest.fillText((n||"preview")+"  "+name,x+13,y+17);
          }
          if(!j && width===375) {
            const u=k*225, v=calm?308:0;
            put(strip,u,v+22,225,282,k===7);
            strip.fillText((calm?"Calm   ":"")+t.toFixed(2)+" s",u+18,v+17);
          }
        }
      }
      if(!n) { w.original49=original; run("PICTURE_MAP[1230]=original49"); }
      j++;
    }
    write(special,width===375?".shots/hearts-moons-50.png":require("node:path").join(require("node:os").tmpdir(),"variants50-"+width+".png"));
    write(contact,width===375?".shots/pictures-50.png":require("node:path").join(require("node:os").tmpdir(),"bean50-"+width+".png"));
  }
  write(strip,".shots/melt-50.png");
}
w.dispose();
