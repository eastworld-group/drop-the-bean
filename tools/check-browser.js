// node tools/check-browser.js [webkit]. Use a temporary HTTPS origin and
// a clean Playwright profile. No requests to the live game, no device data.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), https = require("node:https");
const { execFileSync } = require("node:child_process");
const engine = process.argv[2] || "chromium";
const launch = engine === "chromium" && fs.existsSync("/usr/bin/chromium")
  ? {executablePath:"/usr/bin/chromium", args:["--ignore-certificate-errors"]} : {};
const git = file => execFileSync("git", ["show","e861a1f:"+file],{maxBuffer:8e6});
const routes = JSON.parse(git("tools/solutions.json"));
const mime = {".html":"text/html", ".js":"text/javascript", ".json":"application/json",
  ".png":"image/png",".jpg":"image/jpeg",".wav":"audio/wav",".webmanifest":"application/manifest+json"};
const scratch=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"bean-"));
async function test() {
  const key = path.join(scratch,"key.pem"), cert = path.join(scratch,"cert.pem");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost",
    "-addext","subjectAltName=IP:127.0.0.1","-keyout",key,"-out",cert],{stdio:"ignore"});
  let published=false;
  const server=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>{
    const file = new URL(req.url,"https://localhost").pathname.slice(1) || "index.html";
    if(!mime[path.extname(file)] || !/^[a-zA-Z0-9_./-]+$/.test(file) || file.includes("..") || !fs.existsSync(file)) {
      res.writeHead(404); res.end(); return;
    }
    const bytes=published ? fs.readFileSync(file) : git(file);
    res.writeHead(200,{"Cache-Control":"no-store","Content-Type":mime[path.extname(file)]});
    res.end(bytes);
  });
  const browser=await require("playwright")[engine].launch(launch);
  try {
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    const url="https://127.0.0.1:"+server.address().port+"/";
    const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},hasTouch:true});
    ctx.setDefaultTimeout(25000);
    const errors=[];
    const open=async version=>{
      const page=await ctx.newPage();
      page.on("pageerror",e=>errors.push(e.message));
      console.log("opening",version);
      await page.goto(url);
      await page.waitForFunction("levelsReady && !checkingSave && !provisional");
      assert.equal(await page.evaluate("GAME_VERSION"),version);
      return page;
    };
    const old=await open(49);
    await old.evaluate("navigator.serviceWorker.ready.then(()=>true)");
    await old.reload();
    await old.waitForFunction("levelsReady && !provisional && navigator.serviceWorker.controller");
    const route=routes[1229], mid=Math.floor(route.length/2);
    const play=steps=>{ for(const [id,r,c] of steps) {
      pushUndo(snapshot());
      if(!doStep(beds.find(b=>b.id===id),r,c)) throw Error("illegal slide "+slides);
    }};
    await old.evaluate(`opening=null; S.setup=S.peekGift=S.shapesSeen=S.keepsakesSeen=true;
      S.timer=S.music=S.sound=false; S.coins=5736;
      for(let i=0;i<1229;i++) S.stars[i]=i<37 ? 2 : 3;
      startLevel(1229,false,false,true); overlay=null; introT=9;`);
    await old.evaluate(play,route.slice(0,mid));
    await old.evaluate("saveProgress()");
    await old.waitForFunction("!saveWriters && !savePending && !saveWarned");
    const state="({stars:totalStars(),coins:S.coins,level:S.spot?.level,board:S.spot?.board,undo:S.spot?.undo})";
    const half=await old.evaluate(state);
    assert.deepEqual([half.stars,half.coins,half.board.slides,half.undo.length],[3650,5736,mid,mid]);
    console.log(engine,"v49",half.stars,"stars",half.coins,"coins",mid,"slides");
    published=true;
    await old.evaluate("navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)");
    console.log("update requested");
    await old.waitForFunction("navigator.serviceWorker.getRegistration().then(r=>!!r?.waiting)",null,{polling:200});
    assert.equal(await old.evaluate("GAME_VERSION"),49);
    console.log("replacement worker ready");
    await old.close();
    // Allow the browser to release the last v49 client and activate the waiting cache.
    await new Promise(resolve=>setTimeout(resolve,10000));
    const next=await open(50);
    assert.deepEqual(await next.evaluate(state),half);
    await next.evaluate("opening=null;resumeSpot();overlay=null");
    assert.deepEqual(await next.evaluate("[slides,undoStack.length]"),[mid,mid]);
    await next.evaluate(play,route.slice(mid));
    await next.waitForFunction("overlay?.kind==='win' && !saveWriters && !savePending");
    const result="({stars:totalStars(),coins:S.coins,won:S.stars[1229],spot:!!S.spot})";
    const win=await next.evaluate(result);
    assert(win.stars===3653 && win.won===3 && win.coins>5736 && !win.spot);
    console.log(engine,"v50 restored exact board and Undo, won",win);
    await next.close();
    await ctx.setOffline(true);
    server.close();
    const offline=await open(50);
    assert.deepEqual(await offline.evaluate(result),win);
    for (const [width,height] of [[320,568],[375,667],[390,844],[768,1024]]) {
      await offline.setViewportSize({width,height});
      await offline.evaluate("opening=null;resize();startLevel(2499,false,false,true);overlay=null;introT=9;render()");
      assert(await offline.evaluate("gx>=0 && gy>=0 && gx+cell*cols<=W+1 && gy+cell*rows<=H+1 && LEVELS.length===2500"));
    }
    assert.deepEqual(errors,[]);
    console.log(engine,"offline win retained, level 2500 fits four screen sizes");
  } finally { await browser.close(); server.close(); }
}
test().finally(()=>fs.rmSync(scratch,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1;});
