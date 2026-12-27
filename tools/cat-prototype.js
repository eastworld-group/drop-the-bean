// Run from the worktree with the same NODE_PATH as tools/check-catanim.js.
// The node driver uses only the existing isolated Canvas fixture. No DOM startup.
"use strict";
const fs = require("node:fs"), {createCanvas, Path2D} = require("@napi-rs/canvas");
const {spawn} = require("node:child_process");
const src=fs.readFileSync("tools/check-catanim.js","utf8");
const fixture=Function("fs","createCanvas","Path2D","assert",
  "const fixtureCrypto={randomUUID:()=> '00000000-0000-4000-8000-000000000001'};function polishChecks(){}\n"+
  src.slice(src.indexOf("const fixtureTime ="),src.indexOf("function companionChecks()"))+"\nreturn companionGame;")
  (fs,createCanvas,Path2D,require("node:assert/strict"));
function studio(){
  function reset(key="k",dress=false,view=0,dpr=1){
    Math.random=seededRandom(34); S=freshSave();
    Object.assign(S,{setup:true,firstPlay:false,hero:key,roomView:view,feather:true,calm:false,music:false,sound:false,
      hat:dress?"santa":"",neck:dress?"sweater":""});
    S.stars[249]=S.stars[699]=3; S.room.put={};
    screen="room"; time=menuElapsed=screenAt=fade=roomFit=roomHint=xmasYear=0;
    opening=overlay=press=beanPointer=pet=roomPaused=tryOn=previousLook=portraitLife=null;
    myCatFresh=true; wiggleT=-9; decorating=false; roomFx.length=homeCat.fx.length=0;
    homeCat.squishT=-9;homeCat.neck={};homeCat.life=beanLife("home");homeCat.enter=0;
    Object.assign(window,{innerWidth:375,innerHeight:812,devicePixelRatio:dpr});
    resize();pet=newPet();pet.until=Infinity;pet.life.next=Infinity;
    pet.life.faceWeight=pet.life.weight=1;
    return pet;
  }
  function advance(t){
    while(time<t-1e-9){
      const dt=Math.min(1/60,t-time);time+=dt;
      if(screen==="room")roomUpdate(dt);
      if(screen==="home"){beanAdvance(homeCat.life,dt,false);beanFollow(homeCat.life,dt);}
    }
  }
  function view(x,y,size,draw){
    buttons=[];particlesDrawn=0;ctx.resetTransform();ctx.clearRect(0,0,cv.width,cv.height);
    ctx.save();ctx.scale(375/size,375/size);ctx.translate(size/2-x,size/2-y);draw();ctx.restore();return cv;
  }
  function roomFrame(){
    const m=petMotion(pet), order=roomOrder(curRoom());if(m.visitor)drawVisitor(m.visitor);
    ctx.save();clipRoom();
    for(const sp of order) if(roomShow(sp)&&!petFront(sp))drawThing(sp,roomShow(sp),m);
    if(["sill","shelf"].includes(pet.at?.sp)){const a=SPOT_AT[pet.at.sp];rr(a.x-60,a.y,120,8,3);fs("#e5ab89");}
    if(pet.at?.sp==="sun")drawSunbeam();
    if(xmasYear)drawFir(firSite(curRoom()));
    ctx.restore();drawRoomPet(pet,order,m);
  }
  function arrive(sp,id,u=.25){
    if(id)S.room.put[sp]=id;
    const a=sp==="floor"?{...petHome(),sp,pose:"mat"}:petDestination(sp);
    a.plan=petPlan(a,{random:()=>u});petArrive(pet,a);pet.rest=0;return a;
  }
  function travel(mode){
    Object.assign(pet,{x:118,fy:395,k:.65,face:1});
    let dest={x:242,feet:395,k:.65,face:1};
    if(mode==="reverse")pet.face=-1;
    if(mode==="depth")dest={x:118,feet:294,k:.49,face:1};
    if(mode==="decor")decorating=true;
    if(mode==="decor")return;
    if(mode==="high"||mode==="catch"){
      const y=mode==="high"?195:370;
      pet.feather={x:214,y,tx:214,ty:y,press:null,weight:1,still:0};return;
    }
    if(mode==="table"){S.room.put.ktable="kt_round";dest=petDestination("kview");pet.fy=426;pet.x=70;}
    if(mode==="bank"){S.room.put.gpond="gp_lily";dest=petDestination("gbird");pet.x=201;pet.fy=425;}
    if(["bed","sill","shelf","ghammock","down"].includes(mode)){
      const sp=mode==="down"?"bed":mode;
      if(sp==="bed")S.room.put.bed="b_round";
      if(sp==="ghammock")S.room.put.ghammock="gm_stripe";
      const d=petFoot(sp);Object.assign(pet,d,{fy:d.feet});dest=petSeat(sp);
      if(mode==="down"){petArrive(pet,dest);pet.pose="sit";dest=d;}
    }
    petGo(pet,dest);
  }
  const rows=[];
  function row(name,end,setup,start=0){
    rows.push({id:rows.length+1,name,end,start,setup});
  }
  function home(name){
    screen="home";const b=homeCat.life;
    b.next=b.left=b.right=b.blinkAt=b.dwell=Infinity;
    if(BEAN_KEYS.includes(name))beanAction(b,name,0);
    if(name==="second"){b.requests=2;beanAction(b,"invite",0);}
    if(["head","nose","belly","pawTap","tail","surprised"].includes(name)){
      beanReact(b,name==="pawTap"?"paw":name,1);b.purrAt=0;
    }
    if(name==="finger"){beanReact(b,"head",1);beanTrack(b,1,-.5);b.finger.outside=.18;}
    if(["single","slow","double"].includes(name)){b.blink=name;b.closedAt=0;}
    if(name==="ear")b.leftAt=0;
    if(name==="gift")homeCat.squishT=0;
    if(name==="sleep")b.nap=0;
    if(name==="wake"){b.sleep=1;beanInput(b);}
    return t=>{advance(t);return view(0,-2,178,()=>drawHomeCat(0,0,134,t,53.6));};
  }
  row("Opening",1.94,()=>{screen="home";const a=homeStage();return t=>view(a.cx,a.catY-20,a.cs*1.36,()=>drawOpening(t));},.72);
  for(const [name,dur] of Object.entries({idle:4.2,single:.42,double:.84,slow:1.14,ear:.54,...Object.fromEntries(
    BEAN_KEYS.map(n=>[n,BEAN_ACTIONS[n][0]/(["wash","knead","scratch"].includes(n)?1:1.05)])),second:1.86,
    head:1.85,nose:.62,belly:1.05,pawTap:1.05,tail:1.15,surprised:.72,finger:1.15,sleep:1.84,wake:.68,gift:.77}))
    row("H "+name,dur,()=>home(name));
  function portrait(n){
    S.setup=n!=="setup";screen="mycat";buttons=[];drawMyCat();
    if(n==="wear"){rememberLook();S.hat=S.hat?"wizard":"santa";S.neck=S.neck?"scarf":"sweater";wiggleT=0;}
    if(n==="setup"){rememberLook();S.hero=S.hero==="k"?"g":"k";}
    if(n==="touch")beanReact(portraitLife,"head",1);
    if(n.startsWith("tap "))beanReact(portraitLife,n.slice(4),1);
    return t=>{time=t;return view(187.5, n==="setup"?290:235,n==="setup"?345:312,drawMyCat);};
  }
  for(const [n,t] of [["setup",.32],["preview",4.2],["wear",.85],["touch",1.85]])row("M "+n,t,()=>portrait(n));
  row("Picker pair",.24,()=>t=>view(0,0,152,()=>{for(const d of [-1,1])drawCat(36*d,0,57,d<0?S.hero:"g",
    {wake:d<0?1-catEase(t,.24):catEase(t,.24),still:true,noShadow:true});}));
  for(const n of [1,2,3,0,-1])row(n===-1?"Time up":n?"Star "+n:"Win side",n===3?.9:.75,()=>t=>{
    time=t;return view(0,-6,86,()=>drawResultCat(0,0,S.hero,n?0:1,n!==-1,t,Math.max(0,n)));});
  for(const [n,end,start=0] of [["rise",.49],["walk",1.6,.8],["reverse",.6],["depth",2.35],["sit",2.82,2.08],
    ["redirect",2.3,.82],["decor",2.85],["sill",1.4],["shelf",1.4],["bed",1.1],["down",1.5],["ghammock",1.5],
    ["high",1.1],["catch",1.67],["proud",3.08,1.67],["table",2.6],["bank",3.3]]){
    row("R "+n,end,()=>{
      travel(n==="proud"?"catch":n);
      let changed=false;
      return t=>{
        if(n==="redirect"&&!changed&&t>=1){advance(1);petGo(pet,{x:85,feet:398,k:.65,face:-1});changed=true;}
        advance(t);
        return view(pet.x,pet.fy-63,Math.max(188,pet.k*PET_S*1.35),roomFrame);
      };
    },start);
  }
  for(const [sp,ids,end,u=.25,start=0] of [
    ["post","o_rope o_fish o_cactus",2.6],["post","o_rope",1.1,.25,.78],
    ["post","o_rope",3.35,.25,2.18],["floor","",2.78],["rug","u_round",3.73],["rug","u_paw",4.4,.9],
    ["sun","",5.28],["cush","c_round c_bean c_sun",2.7],["bed","b_basket b_cave b_round",2.5],
    ["bed","b_box",7.75,.25,5.6],["toy","y_yarn",1.95,.1],["toy","y_mouse",3.81,.46],
    ["toy","y_yarn",3.92,.94],["toy","y_track y_plume",2.3],["bowl","d_basic d_double d_gold",1.48],
    ["bowl","d_basic",5,.25,2.7],["shelf","s_books s_jar s_vine s_trophy s_music",1.29],
    ["shelf","",1.26],["sill","l_fishbowl l_cactus l_flower",1.12],["sill","v_day v_stars v_rain",5.2],
    ["fir","",4.75],["krug","kru_fish",3.75],["krug","kru_lemon",4.5,.92],
    ["kbowl","kb_fish kb_twin kb_stand kb_blossom kb_fountain kb_duck",1.7],
    ["kview","kv_day kv_rain",3.86],["kcounter","kc_wood",3.86],["kshelf","ksh_jars",3.86],
    ["ghammock","gm_nest gm_stripe",2.6],["gtoy","gy_ball",3.88,.8],["gtoy","gy_tunnel gy_butterfly gy_bubbles",2.25],
    ["gbird","gh_box",3.4],["gpond","gp_koi",3.7]
  ])for(const id of ids.split(" "))row(sp+" "+id,end,()=>{
    if(sp==="fir")xmasYear=2026;
    if(id.startsWith("v_"))S.room.put.view=id;
    const a=arrive(sp,id.startsWith("v_")?"":id,u);
    return t=>{advance(t);const s=a.k*PET_S;
      return view(a.x+(sp==="post"?-18:a.face*8),a.feet-(sp==="post"?62:.4*s),s*(sp==="post"?1.52:1.29),roomFrame);};
  },start);
  for(const n of ["stretch","pet","chain","listen","wash"])row("R "+n,n==="wash"?2.84:n==="chain"?1.3:1.86,()=>{
    if(n==="stretch")pet.stretch=0;
    if(n==="pet"){beanReact(pet.life,"head",1);pet.tapT=0;}
    if(n==="chain"){S.room.put.bowl="d_basic";arrive("toy","y_track");pet.arrival=pet.at;pet.homeAt=1;pet.nextVisit=petDestination("bowl");}
    if(n==="listen"||n==="wash")beanAction(pet.life,n==="listen"?"tilt":n,0);
    return t=>{advance(t);return view(pet.x,pet.fy-61,201,roomFrame);};
  });
  for(const [n,end] of Object.entries({Swipe:.85,thump:.39,wave:.39,Peek:.28,uncover:.27,hear:.42,
    Z:1.7,ear:.6,tip:1.6,Snooze:.54,tuck:.25,settle:.26,cheer:.68,intro:.32,card:.28,holiday:1.04})){
    row("B "+n,end,()=>{
      screen="game";cell=70;gx=gy=0;drag=null;swipeFx={side:-1,r:0,c:0,at:0,hit:true};
      const f={color:"k",seed:0,peek:1};levelIndex=6;
      return t=>{time=t;
        if(n==="Swipe")return view(60,40,190,drawSwipe);
        if(n==="card"||n==="holiday")return view(0,0,126,()=>{
          const q=rewardBeat(t),gift=n==="holiday";
          drawCat(0,0,90*(gift?q.scale:1),S.hero,{wake:easeInOutSine(t/.26),still:true,hat:gift&&q.landed?"santa":S.hat,neck:gift&&q.landed?"sweater":S.neck});});
        if(n==="tuck")return view(70,32,149,()=>drawTuck({f:{t:t*4,fr:0,fc:0},tx:105,ty:35,key:S.hero,seed:1,sx:1,sy:1}));
        if(n==="cheer"||n==="settle")return view(35,35,88,()=>drawBedCat(35,35,70,S.hero,1,{t:1+t*4},n==="cheer",t));
        if(n==="thump"||n==="wave")Object.assign(f,{joltT:0,joltX:n==="thump"?1:0,joltY:n==="wave"?-1.5:0});
        if(n==="hear")drag={bed:{color:"k",popT:0}};
        if(n==="Peek"){f.hidden=true;peekLeft=t>.04?5:0;}
        if(n==="uncover")f.peek=Math.min(1,4*t);
        if(n!=="Z")time+=n==="tip"?7.3:n==="ear"?9.7:3;
        if(n==="hear")drag.bed.popT=3;
        if(f.joltT===0)f.joltT=3;
        return view(35,35,88,()=>drawFloorCat(0,0,f,n==="intro"?easeOutBack(t/.3):1,n==="Snooze"?catEase(t,.28)*(1-catEase(t-.28,.26)):0));};
    });
  }

  row("H mat touch",3.6,()=>{const draw=home("idle");beanReact(homeCat.life,"mat",1);return draw;});
  for(const [zone,dt] of Object.entries({nose:.62,belly:1.05,paw:1.05,tail:1.15,surprised:.72}))
    row("M "+zone,dt,()=>portrait("tap "+zone));
  row("R second bout",5.79,()=>{
    const a=arrive("post","o_rope",.8);
    return t=>{advance(t);return view(a.x-18,a.feet-62,a.k*PET_S*1.52,roomFrame);};
  },2.4);
  row("R rake roll",6.8,()=>{
    const a=arrive("rug","u_round",.61);
    return t=>{advance(t);return view(a.x,a.feet-65,a.k*PET_S*1.38,roomFrame);};
  });
  for(const mood of Object.keys(BEAN_MOODS))row("H "+mood,1.8,()=>{
    const draw=home("idle");beanMood(homeCat.life,mood,0,3);return draw;
  });
  function prepare(r,key,dress){
    reset(key,dress,/^(k|R table)/.test(r.name)?1:/^(g|R bank|R ghammock)/.test(r.name)?2:0);
    return r.setup();
  }
  // ENGINE
  // Comparisons use identical ground marks. The room jump uses a low
  // destination on the real bed route, without changing the travel functions.
  function pair(kind,key,dress,dpr=2){
    const p=reset(key,dress,0,dpr);
    const living=["sit","rub","curl","groom","knead"].includes(kind),b=homeCat.life;
    let origin=0,ground=0,scale=1;
    if(living){
      home(kind==="rub"?"head":kind==="curl"?"sleep":kind==="groom"?"wash":kind==="knead"?"knead":"idle");
      if(kind==="sit"){beanAction(b,"look",.46);b.action.side=1;b.blink="slow";b.closedAt=2.03;}
    }
    if(kind==="reach")arrive("post","o_rope");
    if(kind==="walk")travel(kind);
    if(kind==="jump"){
      S.room.put.bed="b_round";const mark=petFoot("bed");
      Object.assign(p,mark,{fy:mark.feet});
      const k=mark.k*PET_S/100;
      petGo(p,{...petSeat("bed"),feet:p.fy-14*k,x:p.x+77*k,k:p.k,pose:"sit"});
    }
    origin=p.x;ground=p.fy;scale=p.k*PET_S/100;
    function tick(t){advance(t);}
    function draw(t,after,method="C"){
      const q=after?CatRig.sample(kind,t):{},m=after||living?null:petMotion(p);
      const pad=(x,y,size,drop)=>{
        ctx.save();ctx.translate(x,y+drop);ctx.scale(1+.011*drop,1-.046*drop);
        ctx.scale(.5,.5);cushion(0,0,size*2,PINK_BED);ctx.restore();
      };
      if(living||kind==="loaf")pad(0,2,84,0);
      if(kind==="jump")pad(77,-11,95,after?q.sink:m.drop/scale);
      if(kind==="reach"){
        ctx.save();ctx.translate(-53/1.06,-5/1.06);ctx.scale(1/1.06,1/1.06);THINGS.o_rope(m?.postAngle??q.postAngle);ctx.restore();
      }
      if(kind==="pounce"){
        const roll=catEase(t-1.2,.37);
        ctx.save();ctx.translate(115+15*roll,-7-4*Math.sin(Math.PI*roll));ctx.rotate(roll*2);
        oval(0,0,7,7);fs("#f36755","#6f3446",1.3);
        ctx.beginPath();ctx.moveTo(-5,-4);ctx.quadraticCurveTo(-7,3,4,5);
        ctx.moveTo(-3,-6);ctx.quadraticCurveTo(-5,1,6,3);ctx.lineWidth=1.4;ctx.strokeStyle="#ffcf88";ctx.stroke();ctx.restore();
      }
      if(after){
        contactShadow(q.root,1-(kind==="jump"?14*catEase(q.root-22,36):0)+q.sink-1.2*q.curl,29+7*q.gait,4.4,q.air);
        ctx.save();ctx.translate(q.root,q.height);
        CatRig.draw(ctx,q,{coat:after===2?"f":key,outfit:dress?{hat:"santa",neck:"sweater"}:{}});ctx.restore();
      }else if(living)drawHomeCat(0,-39,100,t);
      else{
        ctx.save();ctx.scale(1/scale,1/scale);ctx.translate(-origin,-ground);
        drawPetBody(p,m);ctx.restore();
      }
      if(kind==="rub"){
        const a=catEase(t,.17)-catEase(t-1.22,.27);
        ctx.save();ctx.globalAlpha*=a;
        const x=13+8*Math.sin(4.8*t-1),y=-78+1.2*Math.sin(4.8*t);
        oval(x,y,6,6);fs("#fff8f1","#ce808d",1);
        ctx.fillStyle="#ec7091";ctx.beginPath();ctx.moveTo(x,y+3);
        ctx.bezierCurveTo(x-7,y-2,x-2,y-5,x,y-1);ctx.bezierCurveTo(x+2,y-5,x+7,y-2,x,y+3);
        ctx.fill();ctx.restore();
      }
      return q;
    }
    function frame(t,after,method="C",zoom=2.9){
      ctx.resetTransform();ctx.clearRect(0,0,cv.width,cv.height);
      ctx.save();ctx.translate(cv.width/2,cv.height/2);ctx.scale(zoom,zoom);ctx.translate(-40,0);
      const q=draw(t,after,method);ctx.restore();return {cv,q};
    }
    return {tick,draw,frame,cv};
  }
  function benchmark(kind,after,dress,method){
    const a=pair(kind,"k",dress,2),ms=[];

    // Reset the travel fixture once per batch. Exclude all setup and all I/O.
    for(let i=0;i<3;i++){
      const run=i?pair(kind,"k",dress,2):a;const z=3.4;
      ctx.setTransform(z,0,0,z,220,490);
      for(let j=0;j<50;j++){
        const t=j/20;run.tick(t);
        const t0=performance.now();
        ctx.clearRect(-64,-144,220,215);run.draw(t,after,method);
        const dt=performance.now()-t0;if(i)ms.push(dt);
      }
    }
    ms.sort((a,b)=>a-b);
    console.log(kind,after?method:"old",dress?"dressed":"bare",ms[49].toFixed(3),ms[94].toFixed(3));
  }
  return {rows,prepare,reset,pair,benchmark,CatRig,HATS,NECKS,HEROES,CATS};


}
const app=fixture(null,34,studio), out=".shots/";
function png(c,n){fs.writeFileSync(out+n+".png",c.toBuffer("image/png"));}
function label(g,s,x,y,size,col="#382c4b"){
  g.font="bold "+size+"px Helvetica";g.fillStyle=col;g.fillText(s,x,y);
}
function audit(){
  const all=app.rows;
  for(let i=12*((Number(process.argv[3])||1)-1);i<all.length;i+=12){
    const batch=all.slice(i,i+12), w=100,h=101;
    for(const variant of [0,1,2,3]){
      const sheet=createCanvas(2*9*w,batch.length*h),g=sheet.getContext("2d");
      batch.forEach((r,j)=>{
        for(let dress=0;dress<2;dress++){
          const key="kfog"[variant],x=dress*9*w,y=h*j;
          g.fillStyle=(j+dress)%2?"#faefd9":"#f4e1db";g.fillRect(x,y,w*9,h-1);
          const draw=app.prepare(r,key,!!dress);
          for(let a=0;a<9;a++){
            const t=r.start+(r.end-r.start)*a/8;
            const c=draw(t);
            g.drawImage(c,0,0,375,375,x+a*w+6,y+12,88,88);
          }
          label(g,r.id+"  "+r.name+"    "+key+(dress?" + Santa & knit":"")+"    "+r.start+" to "+r.end+" s",x+6,y+11,12);
        }
      });
      png(sheet,"audit-"+(i/12+1)+"-"+variant);
    }
  }
}
if(process.argv[2]==="audit")audit();
if(process.argv[2]==="list")for(let r of app.rows)console.log(r.id,r.name,r.start,r.end);
const scenes=[
  ["sit","Listen and slow blink",4.1,[0,.57,1.16,1.85,2.25,2.54,3.06,3.8]],
  ["walk","Rise, walk and sit",3.35,[0,.32,.64,.82,1.04,1.28,1.5,1.74,2,2.29,2.58,2.9]],
  ["reach","One paw on the rope",3.15,[.1,.36,.59,.78,.88,.98,1.07,1.31,1.62,2.14,2.36,2.69]],
  ["rub","Lean into a stroke",2.35,[0,.18,.38,.58,.91,1.24,1.58,1.99]],
  ["curl","Curl to sleep",3.48,[.02,.28,.56,.81,1.12,1.4,1.73,2.3]],
  ["jump","Jump onto a cushion",1.82,[0,.18,.32,.42,.59,.72,.82,.9,1.06,1.34]]
];
function paint(g,run,t,after,x,y,w,h,z,center,gy,method,zoom=2.9){
  const {cv,q}=run.frame(t,after,method,zoom);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.translate(x+w*.5-center*z,y+gy);g.scale(z/zoom,z/zoom);
  g.drawImage(cv,-cv.width/2+40*zoom,-cv.height/2);g.restore();return q;
}
const plum="#332b43",rose="#a24952",peach="#fff0dd",cool="#eeeaf0";
const grey="#70657c",paper="#fffcf7";
const proofTimes=[
  [.02,.91,2.58,3.55],[.21,.85,1.38,2.55],[.38,.78,.98,2.34],
  [.04,.49,1.22,1.82],[.27,.88,1.57,2.57],[.18,.58,1.02,1.42]
];
function block(g,col,x,y,w,h){g.fillStyle=col;g.fillRect(x,y,w,h);}
function board(){
  const c=createCanvas(1760,2356),g=c.getContext("2d");
  block(g,paper,0,0,c.width,c.height);
  label(g,"Bean in motion",36,68,52,plum);
  label(g,"HOME     /     06   MOTION STUDIES                                      CANVAS   2D",979,59,19,grey);
  for(let side=0;side<2;side++){
    const x=36+side*852;
    block(g,side?rose:plum,x,98,836,52);
    label(g,side?"Prototype":"Today",x+19,133,26,paper);
    label(g,side?"One continuous outline":"Current cat art",x+535,131,20,paper);
  }
  for(const [i,[kind,title]] of scenes.entries()){
    const y=156+i*233,run=app.pair(kind,"k",false);
    for(let d=0;d<2;d++){
      const x=36+d*852;
      block(g,d?peach:cool,x,y,836,225);
      label(g,"0"+(i+1)+"    "+title,x+18,y+31,22,d?rose:plum);
    }
    for(const [j,t] of proofTimes[i].entries()){
      run.tick(t);const q=app.CatRig.sample(kind,t);
      for(const d of [0,1]){
        const x=36+d*852+j*209,center=kind==="jump"?q.root:kind==="walk"?q.root-4:kind==="reach"?-7:3;
        paint(g,run,t,d,x,y+34,209,166,1.07,center,kind==="jump"?139:kind==="reach"?161:126);
        label(g,t.toFixed(2)+" s",x+76,y+214,16,grey);
      }
    }
  }
  label(g,"Shoulder, hip and neck   /   3×",36,1604,32,plum);
  label(g,"Prototype    •    same scale across all three poses",1162,1601,21,grey);
  for(const [i,[kind,t,title]] of [["walk",1.15,"Mid-stride"],["reach",.93,"Pulling down"],["curl",1.83,"Tucking in"]].entries()){
    const run=app.pair(kind,"k",false,3),x=36+568*i;
    block(g,peach,x,1628,552,473);run.tick(t);
    const pos=app.CatRig.sample(kind,t);
    paint(g,run,t,1,x,1628,552,462,3.21,kind==="reach"?-6:kind==="walk"?pos.root-8:6,kind==="reach"?423:kind==="walk"?352:314,"C",3.85);
    label(g,title,x+22,2088,24,rose);label(g,t.toFixed(2)+" s",x+446,2088,20,grey);
  }
  for(const [i,[key,name]] of [["k","Bean"],["f","Frieda"],["o","Tigger"],["g","Meowsy"]].entries()){
    const x=36+i*426;
    block(g,cool,x,2118,410,208);
    label(g,name,x+17,2149,21,plum);
    for(const d of [0,1]){
      still(g,"walk",1.4,key,!!d,x+7+d*201,2139,197,190,1.16,-6,151);
    }
  }
  png(c,"compare");
}
if(process.argv[2]==="board")board();
function still(g,k,t,key,dress,x,y,w,h,s,cx,gy,black=false){
  const run=app.pair("sit",key,dress,3);
  const q=app.CatRig.sample(k,t);
  const cv=run.cv,b=cv.getContext("2d");
  b.resetTransform();b.clearRect(0,0,cv.width,cv.height);
  b.save();b.translate(560-5*cx,720);b.scale(5,5);app.CatRig.draw(b,q,{coat:key,outfit:dress?{hat:"santa",neck:"sweater"}:{}});b.restore();
  if(black){b.save();b.globalCompositeOperation="source-in";block(b,"#000000",0,0,cv.width,cv.height);b.restore();}
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.translate(x+w/2,y+gy);g.scale(s/5,s/5);
  g.drawImage(cv,-560,-720);g.restore();
}
function walkStrip(){
  const c=createCanvas(1760,1250),g=c.getContext("2d");
  block(g,paper,0,0,1760,1250);
  label(g,"Bean   /   One stride",28,52,33);
  label(g,"0.80 s    •    60 fps    •    every fourth frame",1165,49,25,grey);
  for(let j=0;j<12;j++){
    const x=18+(j%3)*578,y=86+Math.floor(j/3)*289,t=1.4+j/15;
    block(g,peach,x,y,568,280);
    const q=app.CatRig.sample("walk",t);
    for(const p of q.legs)if(p.pin){
      block(g,"#debaa4",x+284+2.7*(p.x+7)-20,y+256+2.7*(p.y+6),40,3);
    }
    still(g,"walk",t,"k",false,x,y,568,280,2.7,-7,255);
    label(g,String(4*j).padStart(2,"0"),x+15,y+34,22,grey);
    if(j%3===0)label(g,["Left hind","Left fore","Right hind","Right fore"][j/3],x+422,y+32,22,rose);
  }
  png(c,"walk-strip");
}
if(process.argv[2]==="walk")walkStrip();

const shots=[
 ["sit","Listen and blink",4.1,[0,.41,.5,.71,1.14,1.85,2.14,2.43,2.95,3.48]],
 ["walk","Walk",3.3,[0,.25,.39,.65,1.1,1.56,1.93,2.4,2.6,2.83]],
 ["reach","Scratch the rope",3.1,[.21,.35,.49,.61,.75,.89,.98,1.07,2.21,2.53]],
 ["rub","Lean into a stroke",2.25,[0,.14,.32,.44,.55,.8,1.14,1.36,1.64,1.88]],
 ["curl","Curl to sleep",3.45,[.19,.53,.82,1,1.26,1.43,1.64,1.88,2.08,2.7]],
 ["jump","Jump to the cushion",1.9,[0,.16,.28,.38,.47,.58,.74,.92,1.02,1.27]],
 ["loaf","A quiet loaf",2.7,[0,.24,.38,.57,.73,.89,1.03,1.19,1.53,2.4]],
 ["groom","Lick and wipe",3.05,[.1,.33,.6,.94,1.16,1.46,1.63,1.9,2.25,2.51]],
 ["knead","Knead",2.95,[.03,.24,.47,.64,.8,1.13,1.45,1.67,2.2,2.6]],
 ["stretch","Stretch and bow",2.9,[.05,.23,.46,.69,.86,1.22,1.79,2.04,2.26,2.53]],
 ["pounce","Catch the ball",2.55,[.17,.41,.56,.71,.85,1.01,1.16,1.32,1.65,1.92]],
 ["trot","Happy trot",2.98,[.27,.51,.72,.83,.92,1.04,1.15,1.23,1.64,2.21]],
 ["turn","Both half-turns",2.35,[0,.19,.26,.34,.44,.53,.66,.8,1.5,1.81]]
];
function motionTest(key,dress,name){
 const c=createCanvas(1800,13*152),g=c.getContext("2d");
 for(const [i,[kind,title,duration,times]] of shots.entries()){
   const run=app.pair(kind,key,dress,3);
   for(const [j,t] of times.entries()){
      run.tick(t);const q=app.CatRig.sample(kind,t);
      const x=j*180,y=i*152,z=kind==="jump"?.74:kind==="reach"?.91:kind==="pounce"?.75:.91;
      block(g,i%2?peach:cool,x,y,180,151);
      paint(g,run,t,1,x,y,180,151,z,q.root+(kind==="reach"?-5:0),kind==="jump"?121:136,"C",3.35);
      label(g,(j?"":kind+"   ")+t,x+5,y+14,12);
   }
 }
 png(c,name);
}
if(process.argv[2]==="motion")motionTest("k",false,"motion2");
if(process.argv[2]==="dress")motionTest("f",true,"clothes");
async function movie(){
  const width=1280,height=640,hz=60;
  const c=createCanvas(width,height),g=c.getContext("2d");
  const video=spawn("ffmpeg",["-loglevel","error","-y","-f","rawvideo","-pixel_format","rgba","-video_size",width+"x"+height,
    "-framerate",hz,"-i","pipe:0","-an","-c:v","libx264","-pix_fmt","yuv420p","-threads","3","-preset","veryfast","-crf","19",
    "-movflags","+faststart",out+"compare.mp4"],{stdio:["pipe","ignore","inherit"]});
  const done=new Promise((resolve,reject)=>video.on("close",code=>code?reject(Error("Encoder failed "+code)):resolve()));
  try{
    for(const [i,[kind,title,duration]] of shots.entries()){
      const run=app.pair(kind,"k",false,3),n=Math.round(duration*hz);
      const compare=i<6||kind==="groom"||kind==="knead";
      const [z,center,gy]=({
        walk:[2.27,32,351],trot:[2.02,51,341],reach:[3.13,-5,457],
        jump:[2.35,31,405],pounce:[2.33,20,372],stretch:[3.04,-5,401],turn:[3,0,393]
      })[kind]||[3.89,4,414];
      for(let j=0;j<n;j++){
        const t=j/hz;run.tick(t);
        block(g,paper,0,0,width,height);
        label(g,"Bean in motion",30,51,31,plum);
        label(g,String(i+1).padStart(2,"0")+"    /    "+title,450,49,26,rose);
        label(g,t.toFixed(2)+" s",1156,48,22,grey);
        for(const d of [0,1]){
          const x=26+d*622,y=79;

          block(g,d?peach:cool,x,y,606,516);
          label(g,compare?(d?"Prototype":"Today"):(d?"Frieda   /   Prototype":"Bean   /   Prototype"),x+23,y+43,26,d?rose:plum);
          if(kind==="walk"||kind==="reach")block(g,d?"#f7e3cc":"#e5dfea",x,y+gy,606,516-gy);
          paint(g,run,t,compare?d:d+1,x,y,606,516,z,center,gy,"C",3.52);
        }
        for(let a=0;a<shots.length;a++){
          block(g,"#eadfe1",26+95*a,613,87,5);
          block(g,rose,26+95*a,613,87*(a<i?1:a===i?(j+1)/n:0),5);
        }
        const bytes=Buffer.from(g.getImageData(0,0,width,height).data.buffer);
        if(!video.stdin.write(bytes))await new Promise(res=>video.stdin.once("drain",res));
      }
    }
  }finally{video.stdin.end();}
  await done;
}
if(process.argv[2]==="movie")movie().catch(e=>{console.error(e);process.exitCode=1;});


// Read the same alpha used for the beauty render. This makes the reduction
// exactly 60 px high regardless of the ears, reach or viewing angle.
function poseSheet(){
  const cards=[
    ["sit",0,"Sit"],["rub",.55,"Rub"],
    ["walk",1.40,"Walk   /   contact"],["walk",1.865,"Walk   /   pass"],
    ["trot",.83,"Trot"],["turn",.31,"Turn in"],
    ["turn",.44,"Lead with the head"],["turn",1.79,"Turn out"],
    ["reach",.75,"Reach"],["reach",.98,"Pull"],
    ["loaf",1.65,"Loaf"],["curl",2.52,"Sleep"],
    ["groom",.61,"Lick"],["groom",1.49,"Wipe"],
    ["knead",.69,"Knead"],["stretch",1.32,"Bow"],
    ["jump",.21,"Load"],["jump",.38,"Launch"],
    ["jump",.57,"Flight"],["jump",.745,"Tuck"],
    ["jump",1.015,"Yield"],["pounce",1.21,"Pounce"]
  ];
  const c=createCanvas(1760,88+cards.length/2*388),g=c.getContext("2d");
  block(g,paper,0,0,c.width,c.height);
  label(g,"Key poses    /    Bean and Frieda",24,53,35);
  label(g,"Bare coats    •    60 px silhouettes below",1240,50,23,grey);
  for(const [i,[kind,t,title]] of cards.entries()){
    const x=19+i%2*868,y=79+Math.floor(i/2)*388;
    block(g,i%2?cool:peach,x,y,853,374);
    label(g,title,x+19,y+33,23,rose);label(g,t.toFixed(3)+" s",x+742,y+32,21,grey);
    for(const [d,key] of ["k","f"].entries()){
      const tile=createCanvas(840,520),b=tile.getContext("2d");
      still(b,kind,t,key,false,0,0,840,520,4,0,486);
      const pixels=b.getImageData(0,0,840,520).data;
      let x0=840,y0=520,x1=0,y1=0;
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]>32){
        const u=(j>>2)%840,v=(j/3360)|0;
        x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
      }
      const w=x1-x0+1,h=y1-y0+1,scale=Math.min(389/w,238/h,.707);
      const center=x+214+425*d;
      const stamp=(s,base)=>g.drawImage(tile,x0-1,y0-1,w+2,h+2,center-(w+2)*s/2,base-(h+2)*s,(w+2)*s,(h+2)*s);
      stamp(scale,y+285);
      b.globalCompositeOperation="source-in";block(b,"black",0,0,840,520);
      stamp(60/(h+2),y+361);
    }
  }
  png(c,"poses");
}
function coatSheet(){
  const c=createCanvas(1750,1935),g=c.getContext("2d");
  block(g,paper,0,0,c.width,c.height);
  const cats=["Bean","Frieda","Tigger","Meowsy","Navy","Butter","Jelly","Eda","Azuki","Cocoa","Magic"];
  for(const [j,[kind,t,title]] of [["sit",0,"Sit"],["walk",1.4,"Walk"],["reach",.77,"Reach"],["curl",2.6,"Curl"],["walk",1.4,"Knit   /   Walk"],["reach",.77,"Knit   /   Reach"]].entries()){
    const x=127+j*270;label(g,title,x+42,40,22);
    for(const [i,key] of [..."kfogbwpmacz"].entries()){
      const y=58+170*i;
      if(!j)label(g,cats[i],10,y+86,21);
      block(g,i%2?peach:cool,x,y,265,165);
      still(g,kind,t,key,j>3,x,y,265,165,kind==="reach"?1.09:1.39,kind==="walk"?-7:0,150);
    }
  }
  png(c,"coats");
}
if(process.argv[2]==="poses")poseSheet();
if(process.argv[2]==="coats")coatSheet();
if(process.argv[2]==="strips")for(const key of "kfog")for(const d of [0,1])motionTest(key,!!d,"strips-"+key+d);

if(process.argv[2]==="bench")for(const [i,[kind]] of shots.entries()){
  if(i<6||kind==="groom"||kind==="knead")app.benchmark(kind,false,true,"old");
  app.benchmark(kind,true,true,"C");
}

// The renderer never reads pixels. Only this offline regression pass does.
function verify(wardrobe){
  const assert=require("node:assert/strict");
  // A one-unit whisker can touch the next pixel on a diagonal.
  const W=236,H=176,count=W*H,seen=new Uint8Array(count),stack=new Int32Array(count);
  function mask(b){
    const rgba=b.getImageData(0,0,W,H).data;
    let area=0,outer=0;
    for(let i=0;i<count;i++){seen[i]=rgba[4*i+3]>127;area+=seen[i];}
    for(let i=0;i<count;i++)if(seen[i]){
      let n=1,size=0;stack[0]=i;seen[i]=0;
      while(n){
        const j=stack[--n];size++;
        for(const k of [j-1,j+1,j-W,j+W,j-W-1,j-W+1,j+W-1,j+W+1])if(seen[k]){seen[k]=0;stack[n++]=k;}
      }
      if(size>4)outer++;
    }
    return {area,outer};
  }
  let bone=0,drift=0,pins=0,rail=0,frames=0,errors=0;
  const ratios=[],beats=[];
  for(const key of wardrobe?"kfog":"k")for(let d=0;d<=(wardrobe?1:0);d++){
    for(const [kind,,duration] of shots){
      const run=app.pair("sit",key,!!d,1),b=run.cv.getContext("2d");
      assert.deepEqual(app.CatRig.sample(kind,0,{calm:true}),app.CatRig.sample(kind,duration,{calm:true}));
      let prev,area=0,jump=0,when=0,speed=0;
      const samples=[];
      for(const hz of wardrobe?[60]:[30,60,120])for(let i=0;i<=Math.floor(hz*duration);i++){
        const t=i/hz,q=app.CatRig.sample(kind,t);
        if(!wardrobe&&i%(hz/30)===0){
          if(hz===30)samples.push(q);
          else assert.deepEqual(q,samples[i/(hz/30)]);
        }
        if(hz!==60)continue;
        b.resetTransform();b.clearRect(0,0,W,H);b.save();b.translate(116,147);
        const anchors=app.CatRig.draw(b,q,{coat:key,outfit:d?{hat:"santa",neck:"sweater"}:{}});b.restore();
        const m=mask(b);frames++;
        if(m.outer!==1&&errors++<12)console.log("split",kind,key,d,t,m);
        if(area&&Math.abs(m.area/area-1)>jump){jump=Math.abs(m.area/area-1);when=t;}
        area=m.area;
        if(kind==="turn")assert.ok(q.legs.filter(p=>p.pin).length>=2);
        if(kind==="walk"&&i>=84&&i<132)ratios.push((q.body[25]+q.body[31])/(2*q.body[7]));
        for(const [j,p] of q.legs.entries()){
          const {socket,joint}=Object.values(anchors.paws)[j];
          for(const u of [socket,p])bone=Math.max(bone,Math.abs(Math.hypot(u.x-joint.x,u.y-joint.y)-(p.front?16:18)));
          if(kind==="reach"&&p.front&&t>=.73&&t<=2.07){
            const proj=(p.x*1.06+53)*Math.cos(q.postAngle)+(p.y*1.06+5)*Math.sin(q.postAngle);
            rail=Math.max(rail,Math.abs(proj-(p.far?1.4:4.35)));
          }
          if(!prev)continue;
          const a=prev.legs[j];
          speed=Math.max(speed,Math.hypot(p.x-a.x,p.y-a.y));
          if(kind==="walk"&&i>=84&&i<132&&p.pin&&!a.pin)beats.push(j);
          if(p.pin&&a.pin){
            pins++;drift=Math.max(drift,Math.hypot(p.x+q.root-a.x-prev.root,p.y-a.y));
          }
        }
        prev=q;
      }
      const dynamic=["jump","pounce","turn"].includes(kind);
      assert.ok(jump<(dynamic?.052:.03),kind+" area discontinuity at "+when);
      assert.ok(speed<(dynamic?10:7),kind+" sudden paw displacement");
      console.log(kind,key,d,"max step",speed.toFixed(2),"area change %",(100*jump).toFixed(2),"at",when.toFixed(3));
    }
  }
  const range=[Math.min(...ratios),Math.max(...ratios)];
  console.log({frames,errors,drift,pins,bone,rail,range,beats});
  assert.equal(errors,0);
  assert.ok(bone<.1&&rail<.01&&drift<.01);
  assert.deepEqual(beats,Array.from({length:wardrobe?8:1},()=>[2,0,3,1]).flat());
  assert.ok(range[0]>=.28&&range[1]<=.35);
}
if(["verify","coverage"].includes(process.argv[2]))verify(process.argv[2]==="coverage");
if(process.argv[2]==="detail"){
  const c=createCanvas(1620,1690),g=c.getContext("2d");
  block(g,peach,0,0,c.width,c.height);
  for(let j=0;j<24;j++){
    const t=.15+j/60,x=(j%4)*405,y=Math.floor(j/4)*281;
    still(g,"jump",t,"k",false,x,y,405,281,2.13,-7,235);
    label(g,t.toFixed(3),x+13,y+30,19);
  }
  png(c,"takeoff");
}

if(process.argv[2]==="turns"){
  const frames=Math.ceil(app.CatRig.clips.turn*60)+1;
  const c=createCanvas(1500,Math.ceil(frames/6)*146),g=c.getContext("2d");
  block(g,peach,0,0,c.width,c.height);
  for(let j=0;j<frames;j++){
    const x=j%6*250,y=Math.floor(j/6)*146,t=j/60;
    still(g,"turn",t,"k",false,x,y,250,146,1.33,0,136);
    label(g,t.toFixed(2),x+7,y+16,13,grey);
  }
  png(c,"turns");
}

const wardrobe=[...app.HATS.map(h=>({hat:h.id})),...app.NECKS.map(n=>({neck:n.id}))];
const fitKeys=[["sit",0],["walk",1.4],["reach",.76],["curl",2.5]];
function outfits(){
  const c=createCanvas(1760,102+wardrobe.length*225),g=c.getContext("2d");
  block(g,paper,0,0,c.width,c.height);
  label(g,"Wardrobe    /    All 22 items",24,47,34);
  label(g,"SIT                                        WALK                                       REACH                                       SLEEP",253,86,21,grey);
  for(const [i,outfit] of wardrobe.entries()){
    const y=100+i*225;
    block(g,i%2?cool:peach,14,y,1732,220);
    label(g,String(i+1).padStart(2,"0")+"    "+(outfit.hat?"Hat":"Neck"),32,y+99,18,grey);
    label(g,outfit.hat||outfit.neck,32,y+130,24,rose);
    for(const [j,[clip,t]] of fitKeys.entries()){
      const q=app.CatRig.sample(clip,t);
      const x=355+j*395;
      app.CatRig.draw(g,q,{x:x+(clip==="walk"?14:-10),y:y+194,scale:[1.66,1.68,1.35,2.01][j],coat:"kfog"[j],outfit});
    }
  }
  png(c,"outfits");
}
if(process.argv[2]==="outfits")outfits();
const gestures=[["rub",.55],["turn",.28],["stretch",1.43],["loaf",1.62],["knead",.71],["groom",1.51],["jump",.57],["pounce",1.2],["trot",1.18]];
function drape(){
  const c=createCanvas(1800,8*175),g=c.getContext("2d");
  for(const [i,{id:neck}] of app.NECKS.entries())for(const [j,[kind,t]] of gestures.entries()){
    const x=j*200,y=i*175;
    block(g,i%2?peach:cool,x,y,199,174);
    app.CatRig.draw(g,app.CatRig.sample(kind,t),{x:x+100,y:y+147,scale:1,coat:"kfgo"[j%4],
      outfit:{hat:app.HATS[(i+j)%14].id,neck}});
  }
  png(c,"drape");
}
if(process.argv[2]==="drape")drape();

function fitCheck(){
  const rig=app.CatRig, assert=require("node:assert/strict");
  const cv=createCanvas(248,176),g=cv.getContext("2d"),w=cv.width,h=cv.height;
  let frames=0,least=Infinity,blocked=0;
  const byItem=new Map();
  function check(coat,kind,t,options){
    const pose=rig.sample(kind,t),view={coat,x:125,y:149,scale:1},bare=rig.anchors(pose,view);
    const a=bare.hat.angle,c=Math.cos(a),s=Math.sin(a);
    const eyes=[-1,1].map(sign=>{
      const u=7.5*pose.yaw+sign*13.6*(1-.15*Math.abs(pose.yaw)-.09*pose.stand);
      return [Math.round(bare.hat.x+u*c-2*s),Math.round(bare.hat.y+u*s+2*c)];
    });
    const render=outfit=>{
      g.clearRect(0,0,w,h);
      assert.deepEqual(rig.draw(g,pose,{...view,outfit}),bare);
      return new Uint32Array(g.getImageData(0,0,w,h).data.buffer);
    };
    const ref=render({});
    for(const outfit of options){
      const pixels=render(outfit);
      let changed=0;
      for(let i=0;i<pixels.length;i++)if(ref[i]!==pixels[i])changed++;
      const item=outfit.neck||outfit.hat;
      if(item){
        least=Math.min(least,changed);
        if(changed<(byItem.get(item)?.changed??Infinity))byItem.set(item,{changed,kind,t,coat});
        assert.ok(changed>0,"hidden "+item+" "+kind+" "+t+" "+coat);
      }
      for(const [x,y] of eyes){
        let covered=0;
        for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)if(ref[j*w+i]!==pixels[j*w+i])covered++;
        if(covered>4&&blocked++<9)console.log("eye",item,coat,kind,t,covered);
      }
      frames++;
    }
  }
  const pairs=[{},...app.HATS].flatMap(h=>[{},...app.NECKS].map(n=>({hat:h.id,neck:n.id})));
  for(const key of app.HEROES)for(const [k,t] of fitKeys)check(key,k,t,pairs);
  const main=frames;
  for(const [k,,,times] of shots)for(const t of times)check("k",k,t,wardrobe);
  console.log({frames,main,least,blocked});
  console.log(Object.fromEntries(byItem));
  assert.equal(blocked,0);
}
if(process.argv[2]==="fit")fitCheck();

// Optional integration probe. Only the maker data and mask definitions
// are read. The editor and save code never start or touch a real profile.
function makerCheck(path){
  const assert=require("node:assert/strict");
  const defs=fs.readFileSync(path,"utf8").split("/* ---------- Make a cat")[0];
  const mock={readFileSync(name,encoding){
    const source=fs.readFileSync(name,encoding);
    return name==="js/core.js"&&!source.includes("function coatSpec(")?defs+"\n"+source:source;
  }};
  const load=Function("fs","createCanvas","Path2D","assert",
    "const fixtureCrypto={randomUUID:()=> '00000000-0000-4000-8000-000000000001'};function polishChecks(){}\n"+
    src.slice(src.indexOf("const fixtureTime ="),src.indexOf("function companionChecks()"))+"\nreturn companionGame;")
    (mock,createCanvas,Path2D,assert);
  const maker=load(null,34,function(){
    S=freshSave();S.ownCats={};
    const cases=makerOptions.pattern.map((pattern,i)=>{
      const draft=Object.freeze(cleanCoat({...makerStart,pattern,fur:["White","Black","Orange","White","Black","Cream","White"][i],
        eyes:"One of each",nose:i%2?"Dark":"Pink",paws:i%2?"Mittens":"Socks",
        cheeks:i%2===0,chin:true,chest:i%2===0,freckle:true,tip:"White"}));
      const id="cat-abcdef"+i;
      S.ownCats[id]=draft;
      return {pattern,draft,id,C:coatSpec(draft)};
    });
    return {rig:CatRig,cases};
  });
  const cv=createCanvas(1480,1540),g=cv.getContext("2d");
  const tile=createCanvas(370,220),b=tile.getContext("2d");
  for(const [i,{pattern,draft,id,C}] of maker.cases.entries()){
    const frozen=JSON.stringify(C);
    for(const [j,[kind,t]] of fitKeys.entries()){
      const x=370*j,y=i*220;
      block(g,i%2?peach:cool,x,y,369,219);
      const q=maker.rig.sample(kind,t);
      function render(rig,coat){
        b.clearRect(0,0,370,220);
        rig.draw(b,q,{coat,flip:j===2,x:185,y:188,scale:1.52});
        return Buffer.from(b.getImageData(0,0,370,220).data.buffer);
      }
      const expected=render(maker.rig,id);
      assert.ok(expected.equals(render(maker.rig,draft)));
      assert.ok(expected.equals(render(maker.rig,C)));
      assert.ok(expected.equals(render(app.CatRig,C)),pattern+" "+kind);
      assert.equal(JSON.stringify(C),frozen);
      g.drawImage(tile,x,y);
      if(!j)label(g,pattern,x+10,y+24,18);
    }
  }
  png(cv,"rig-maker");
  console.log(maker.cases.length,"patterns, ID/draft/spec and standalone record matched at four keys");
}
if(process.argv[2]==="maker")makerCheck(process.argv[3]||"js/cat-maker.js");
