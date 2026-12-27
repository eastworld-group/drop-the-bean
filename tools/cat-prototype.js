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
  // BEGIN CatRig. Plain Canvas and the shared art.js palette and face paths.
  const CatRig=(()=>{
    const {sin,cos,PI,hypot,abs,min,max}=Math;
    const V=(x,y)=>({x,y}), P=()=>new window.Path2D();
    const ease=(t,a,b)=>catEase(t-a,b-a), hold=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
    const pulse=(t,a,b)=>sin(PI*ease(t,a,b));
    // Corresponding cubic spans: rump to back, withers, breast, brisket,
    // belly and haunch. Control handles share tangents on the silhouette.
    const drawings={
      sit:[-27,-15, -27,-31,-19,-43,-5,-44, 3,-45,12,-45,18,-39, 24,-33,27,-24,27,-15,
        27,-5,23,-3,13,-3, 4,-3,-7,-3,-14,-3, -23,-3,-27,-6,-27,-15],
      walk:[-41,-36, -41,-49,-32,-58,-20,-58, -8,-58,6,-54,18,-56, 30,-58,37,-47,37,-36,
        37,-25,31,-18,18,-18, 5,-18,-7,-22,-18,-20, -29,-18,-41,-21,-41,-36],
      reach:[-37,-53, -37,-65,-29,-75,-19,-75, -7,-75,4,-66,11,-54, 18,-42,23,-21,23,-14,
        23,-5,18,-3,8,-3, -11,-3,-17,-16,-21,-26, -25,-36,-37,-41,-37,-53],
      curl:[-34,-23, -34,-49,-12,-64,8,-64, 24,-64,31,-54,36,-41, 39,-33.2,40,-26,39,-20,
        37,-8,29,-3,14,-3, 5,-3,-9,-3,-17,-4, -28,-5.38,-34,-10,-34,-23],
      loaf:[-31,-21, -31,-37,-22,-47,-7,-48, 6,-49,20,-46,29,-38, 38,-30,40,-22,40,-17,
        40,-6,32,-2,17,-2, 3,-2,-8,-2,-16,-3, -26,-4.25,-31,-10,-31,-21],
      bow:[-41,-34, -41,-48,-33,-55,-22,-55, -1,-55,1,-34,19,-32, 30,-30.78,36,-25,36,-17,
        36,-8,29,-6,17,-7, 3,-8.17,-4,-21,-18,-20, -31,-19.07,-41,-21,-41,-34],
      fly:[-49,-31, -49,-46,-31,-57,-12,-57, 6,-57,16,-51,31,-47, 46,-43,50,-38,50,-30,
        50,-22,41,-15,28,-16, 10,-17.38,-4,-26,-22,-20, -37,-15,-49,-18,-49,-31]
    };
    const key=(body,head,feet,tail,yaw=0,roll=0)=>({id:body,body:drawings[body],head,feet,tail,yaw,roll});
    const up=[-31,-45,-65,-45,-48,-79,-70,-80,-78,-80,-82,-73,-78,-67];
    const rest=[17,-13,46,-1,55,-14,52,-29,51,-35,46,-38,42,-35];
    const low=[12,-13,25,-6,38,-2,52,-8,59,-11,61,-15,62,-18];
    // Feet ordered LF RF LH RH. Coordinates are paw centres.
    const keys={
      sit:key("sit",[0,-51],[-10,-5,10,-5,-15,-9,15,-9],rest),
      walk:key("walk",[35,-47],[37,-10,15,-5,-37,-10,-15,-5],up,.99),
      reach:key("reach",[-5,-80],[-48,-29,-46,-72,-11,-5,12,-5],low,-.81,.09),
      curl:key("curl",[-14,-32],[-22,-6,-6,-6,18,-14,22,-12],
        [31,-33,44,-8,28,-6,14,-6,7,-6,0,-8,-3,-14],.18,-.17),
      loaf:key("loaf",[-8,-44],[-15,-11,0,-11,15,-12,22,-12],
        [26,-24,50,-20,41,-6,26,-6,19,-6,15,-6,10,-6],-.22),
      bow:key("bow",[25,-34],[48,-9,61,-5,-32,-10,-20,-5],up,.81,.07),
      fly:key("fly",[37,-48],[72,-28,65,-12,-64,-22,-54,-10],
        [-40,-32,-59,-25,-74,-28,-84,-37,-89,-42,-90,-46,-95,-46],1,.13)
    };
    keys.rub=key("sit",[9,-54],keys.sit.feet,rest,.22,.27);
    keys.knead=key("sit",[1,-49],[-10,-10,11,-4,-15,-9,15,-9],rest,0,.04);
    keys.groom=key("sit",[-4,-46],[-10,-5,6,-28,-15,-9,15,-9],rest,.05,.14);
    keys.wipe=key("sit",[-3,-47],[-10,-5,18,-47,-15,-9,15,-9],rest,.18,.18);
    keys.half=key("walk",[21,-49],[18,-9,14,-5,-21,-9,-7,-5],up,.62,.04);
    keys.trot=key("walk",[36,-47],[12,-16,37,-5,-13,-10,-34,-14],up,.96);
    keys.pounce=key("bow",[34,-35],[46,-10,56,-5,-27,-13,-16,-9],up,.88,.1);
    keys.launch=key("fly",[31,-58],[38,-30,51,-23,-38,-10,-28,-5],up,.94,-.19);
    keys.land=key("bow",[35,-41],[35,-10,28,-5,-29,-21,-18,-16],up,1,.12);
    function base(k,kind,t){
      const a=keys[k],legs=[],id=k;
      k=a.id;
      for(let i=0;i<4;i++)legs.push({x:a.feet[2*i],y:a.feet[2*i+1],front:i<2,far:!(i%2),fold:0,angle:0});
      return {kind,t,body:a.body.slice(),head:V(...a.head),tail:a.tail.slice(),yaw:a.yaw,roll:a.roll,
        legs,root:0,height:0,air:0,sink:0,gait:+["walk","bow","fly"].includes(k),stand:+(k==="reach"),
        curl:+(k==="curl"),loaf:+(k==="loaf"),bow:+(k==="bow"),fly:+(k==="fly"),facing:1,
        blink:k==="curl"?1:k==="loaf"?.422:0,earL:0,earR:k==="curl"?.91:0,pupil:1,look:a.yaw,
        content:k==="curl"?1:0,smile:0,gazeY:0,postAngle:0,wipe:+(id==="wipe"),lick:+(id==="groom"),drag:0};
    }
    // Blend authored contours and targets before solving the legs.
    function toward(q,k,u){
      if(!u)return q;
      const b=typeof k==="string"?base(k,q.kind,q.t):k;
      for(const field of ["body","tail"])for(let j=0;j<q[field].length;j++)
        q[field][j]=lerp(q[field][j],b[field][j],u);
      for(const f of ["x","y"]){
        q.head[f]=lerp(q.head[f],b.head[f],u);
        for(let i=0;i<4;i++)q.legs[i][f]=lerp(q.legs[i][f],b.legs[i][f],u);
      }
      for(const f of ["gait","stand","curl","loaf","bow","fly","yaw","roll","blink","earL","earR","look","content","wipe","lick"])
        q[f]=lerp(q[f],b[f],u);
      return q;
    }
    // Offset complete handle pairs. Preserve each cubic's tangent.
    function knot(q,j,x,y){
      for(let k=-2;k<=2;k+=2){
        const i=(6*j+k+36)%36;q.body[i]+=x;q.body[i+1]+=y;
      }
      q.body[36]=q.body[0];q.body[37]=q.body[1];
    }
    const cruise={cycles:124/(.65*236*.4),ramp:.24,rate:1.25,travel:124/(.65*236*.5)+.24};
    const fast={cycles:3,ramp:.18,rate:2,travel:1.68};
    function travelPose(kind,t){
      const trot=kind==="trot",trip=trot?fast:cruise,stop=.48+trip.travel;
      const cycle=u=>petCycles(trip,u-.48),n=cycle(t),a=n*PI*2;
      const g=hold(t,.11,.48,stop,stop+.5);
      const q=base("sit",kind,t);
      for(let i=0;i<14;i+=2)q.tail[i]*=-1;
      toward(q,"walk",g);
      const look=hold(t,.04,.15,stop+.13,stop+.31),yaw=hold(t,.07,.39,stop+.10,stop+.48);
      q.root=n*40;q.phase=a;q.look=look;q.yaw=yaw*.99;
      q.earR=-.75*pulse(t,0,.23);
      const transfer=pulse(t,0,.33)-pulse(t,stop,stop+.4);
      const bob=(trot?2.7:1.35)*cos(a*2-.4),hip=g*(bob+1.45*sin(a+.6)),chest=g*(bob-1.45*sin(a+.6));
      knot(q,0,0,hip);knot(q,1,.8*g*sin(a),hip);knot(q,2,1.1*g*cos(a),chest);
      knot(q,3,transfer*2,chest*.72);knot(q,4,0,.7*chest);knot(q,5,0,.6*hip);
      q.head.x=35*yaw+1.6*transfer;
      q.head.y+=g*(trot?1.4:.68)*cos(4*PI*cycle(t-.075)-.4);
      q.roll=g*(.012+.017*sin(2*a-.6));q.hipBob=hip;q.chestBob=chest;
      // Hold world contacts. Ease swing between adjacent stance midpoints.
      for(const [i,p] of q.legs.entries()){
        const offset=trot?[.5,0,0,.5][i]:PET_CONTACTS[i],duty=trot?.45:PET_DUTY;
        const f=n-offset+1e-10,phase=f-Math.floor(f),mid=n-phase+duty/2;
        const u=clamp01((phase-duty)/(1-duty)),fold=sin(PI*u)**2;
        const wx=40*lerp(max(0,min(trip.cycles,mid)),max(0,min(trip.cycles,mid+1)),petEase(u));
        const lead=p.far!==p.front;
        const open=lead?hold(t,.115,.3,stop+.24,stop+.49):hold(t,.3,.48,stop,stop+.24);
        const spread=p.front?26:-26;
        p.x=lerp((i%2?1:-1)*(p.front?10:15),spread+wx-q.root+(p.far?-1:1),open);
        p.y=-5-(p.front?0:4)*(1-open)-open*((p.far?5:0)+fold*(trot?10:p.front?7:5.8))-3.5*sin(PI*open);
        p.fold=fold*g;p.angle=g*(p.front?.68:-.29)*sin(PI*u)*sin(PI*(u+.28));
        p.pin=phase<duty&&t>=.48&&t<=stop;
      }
      for(let i=0;i<14;i+=2){
        const lag=i*.011,u=hold(t-lag,.11,.48,stop,stop+.5);
        q.tail[i]=lerp(-rest[i],up[i]+sin(1.96*(t-lag))*i*.46,u);
        q.tail[i+1]=lerp(rest[i+1],up[i+1]+hip*(1-i/12)+i*.39*sin(2.77*(t-lag)),u);
      }
      return q;
    }
    function pivot(clock){
      // Two half-turns, with a held profile. Reverse the projected targets,
      // never the canvas or the asymmetric coat.
      const sign=clock<1.13?1:-1,t=sign>0?clock:clock-1.13;
      const q=base("sit","turn",clock);
      const u=sign*(2*ease(t,.1,.78)-1),k=abs(u),h=sign*(2*ease(t,.07,.62)-1);
      toward(q,"walk",k);q.facing=sign*(2*ease(t,.32,.56)-1);
      q.head=V(35*h-7*h*(1-k),-47-4*(1-k));q.yaw=.99*h;
      q.look=sign*(2*ease(t,.035,.48)-1);
      q[sign>0?"earR":"earL"]=-.72*pulse(t,0,.29);
      q.roll=.06*sin(PI*h);
      for(const p of q.legs){
        const d=p.far?-1:1;
        // Change support diagonals halfway through each projected step.
        const lead=(d*sign>0)===p.front;
        const start=lead?ease(t,.09,.28):ease(t,.28,.44);
        const finish=lead?ease(t,.445,.645):ease(t,.645,.845);
        p.pin=(start===0||start===1)&&(finish===0||finish===1);
        const side=sign*(p.front?25:-25),mid=d*(p.front?10:15),pad=d*(p.front?8:-8);
        p.x=lerp(lerp(-side-sign*pad,mid,start),side+sign*pad,finish);
        p.y=lerp(-5-5*+p.far,p.front?-5:-11,start-finish)-4*sin(PI*(start+finish))**2;
        p.fold=.54*sin(PI*(start+finish))**2;
      }
      const dir=sign*(2*ease(t,.26,.89)-1);
      for(let i=0;i<14;i+=2){
        q.tail[i]=up[i]*dir;
        q.tail[i+1]=up[i+1]+(1-dir*dir)*i*3.7;
      }
      return q;
    }
    function leap(kind,t){
      const toy=kind==="pounce",start=toy?.84:.38,end=start+(toy?.36:.54);
      const q=base("sit",kind,t);
      for(let i=0;i<14;i+=2)q.tail[i]*=-1;
      const crouch=ease(t,.04,start-.18),wiggle=sin(t*32)*pulse(t,.05,start-.08);
      const drive=ease(t,start-.18,start),long=ease(t,start,start+.16);
      const gather=hold(t,start+(toy?.055:.12),end-.15,end-.12,end-.03),catching=ease(t,end-.15,end);
      const drop=pulse(t,end,end+.18),rear=pulse(t,end+.09,end+.29);
      const settle=ease(t,end+(toy?.44:.18),end+(toy?.93:.59));
      const v=clamp01((t-start)/(end-start));
      toward(q,"bow",crouch);toward(q,"launch",drive);toward(q,"fly",long);
      toward(q,"walk",gather*.76);toward(q,toy?"pounce":"land",catching);
      const compact=crouch*(1-drive);
      q.push=drive*(1-long);
      q.gather=gather*(1-catching);
      q.content=clamp01(crouch-settle);
      // Keep the low measuring pose compact. Open the hind legs before
      // liftoff so there is a visible push through the toes.
      knot(q,0,10*q.push,-compact-9*q.push);
      knot(q,1,7*q.push,-3*q.push);
      knot(q,2,0,-2*compact);


      knot(q,1,2*wiggle,12*compact-7*drive*(1-long));knot(q,0,2*wiggle,9*compact);
      knot(q,2,0,-13*drive*(1-long)+6*drop);
      knot(q,3,0,-12*drive*(1-long)+4*drop);
      knot(q,5,0,-14*q.push);knot(q,4,0,-4*q.push);
      q.head.y+=-3*drive*(1-long)+6*drop+2*rear;
      q.head.x-=7*compact;q.earL=.6*compact+.6*rear;q.earR=.4*compact+.9*drop;
      q.look=hold(t,.03,.14,end,end+.4);q.gazeY=-3*compact+2*catching;
      q.blink=drop*.92;q.air=4*v*(1-v);
      q.root=v*(toy?55:77);q.sink=toy?0:3.2*ease(t,end,end+.087)-2.2*ease(t,end+.087,end+.32);
      q.height=-(toy?12:36)*q.air-(toy?0:14)*v+q.sink;
      for(const [i,p] of q.legs.entries()){
        const d=p.far?-1:1;
        if(!p.front){
          const open=ease(t,.075,start-.18);
          p.x=lerp(lerp(15*d,-30+6*d,open),p.x,ease(t,start,start+.15));
          p.y=lerp(-9+4*open-5*open*+p.far-3*sin(PI*open),p.y,ease(t,start,start+.14));
          const land=ease(t,end,end+.098);
          p.y=lerp(p.y,-5-5*+p.far,land)-q.gather*5;
        }else{
          const set=ease(t,.06,start-.16);
          const brace=lerp(10*d,25+8*d,set);
          p.x=lerp(brace,p.x+9*q.push,ease(t,start-.18,start));
          p.y=lerp(-5-4*set*+p.far,p.y-7*q.push,drive)-3*sin(PI*set);
          p.y=lerp(p.y,-5-5*+p.far,catching);
          p.angle=.47*gather;p.y-=5*q.gather;
        }
      }
      knot(q,1,0,17*ease(t,end,end+.14));
      knot(q,0,0,13*ease(t,end,end+.14));
      const a=q.tail;
      for(let j=0;j<14;j+=2){
        const sweep=hold(t-j*.008,start-.13,start+.2,end-.12,end+.22);
        a[j]=lerp(a[j],keys.fly.tail[j],sweep)+9*drive*(1-long)*(1-j/12);
        a[j+1]=lerp(a[j+1],keys.fly.tail[j+1],sweep)+compact*wiggle*j*.47+(15*compact-5*q.push)*(1-j/12)**3;
      }
      const sit=base("sit",kind,t);for(let i=0;i<14;i+=2)sit.tail[i]*=-1;
      toward(q,sit,settle);
      for(const p of q.legs)p.y-=sin(PI*settle)*3;
      return q;
    }
    function pose(kind,t,calm=false){
      if(calm)return pose(kind==="curl"?"curl":kind==="loaf"?"loaf":"sit",kind==="sit"?0:2.58);
      if(kind==="walk"||kind==="trot")return travelPose(kind,t);
      if(kind==="turn")return pivot(t);
      if(kind==="jump"||kind==="pounce")return leap(kind,t);
      const q=base("sit",kind,t),breath=sin(2*PI*t/(kind==="curl"?3:60/27));
      if(kind==="sit"){
        const u=hold(t,.49,.87,1.53,1.99);
        q.earR=-.89*pulse(t,.39,.86)-.3*u;q.earL=.2*u;
        q.look=hold(t,.46,.58,1.44,1.62);q.gazeY=-1.6*q.look;
        q.head.x+=4*u;q.head.y-=2*u;q.yaw=.33*u;q.roll=.095*u;
        q.blink=hold(t,2.03,2.39,2.72,3.24);q.head.y+=1.6*q.blink;
      }else if(kind==="reach"){
        const open=hold(t,.18,.67,2.1,2.69),drag=abs(petRake(t));
        toward(q,"reach",open);q.drag=drag;q.postAngle=petPostAngle(t);
        q.head.y+=4*drag;q.head.x-=2.3*drag;q.roll+=.068*drag;
        q.earL=-.67*pulse(t,0,.24);q.look=-hold(t,.04,.17,2.15,2.45);
        q.blink=hold(t,.76,.96,1.86,2.31);q.smile=.92*pulse(t,2.27,2.97);
        knot(q,2,3*drag,5*drag);knot(q,3,2*drag,0);knot(q,1,-1.5*drag,4*drag);
        for(const p of q.legs){
          if(!p.front){p.x=p.far?-11:12;p.y=-5;continue;}
          const hand=hold(t,p.far?.21:.32,p.far?.55:.73,p.far?2.26:2.07,p.far?2.64:2.46);
          const mark=petPoint({x:-53,y:-5},p.far?1.4:4.35,5+1.06*(p.far?-29:-72+24*drag),q.postAngle);
          p.x=lerp(p.far?-10:10,mark.x/1.06,hand)-10*sin(PI*hand);
          p.y=lerp(-5,mark.y/1.06,hand)-2*sin(PI*hand);
        }
      }else if(kind==="rub"){
        const u=hold(t,.08,.42,1.25,1.92);
        toward(q,"rub",u);q.smile=u;q.earR=.65*u;q.earL=.32*u;
        q.head.x+=2.3*u*cos((t-.55)*6);q.head.y+=3.5*u*sin(5*t-.9);
        q.roll+=.065*u*cos(5*t);knot(q,2,3*u,-2*u);knot(q,1,2*u,0);
      }else if(kind==="curl"||kind==="loaf"){
        const nap=kind==="curl",u=ease(t,.19,1.28);
        toward(q,"loaf",u);
        if(nap){
          toward(q,"curl",ease(t,.97,2.03));q.blink=ease(t,.78,1.62);
          const sweep=ease(t,.75,2.25);
          for(let i=0;i<14;i++){
            const mid=[24,-21,48,-22,59,-12,47,-6,42,-3,36,-4,29,-5];
            q.tail[i]=lerp(lerp(rest[i],mid[i],ease(t,.31,1)),keys.curl.tail[i],sweep);
          }
        }
        for(const p of q.legs)if(p.front)p.y-=3*pulse(t,p.far?.2:.42,p.far?.89:1.2);
        knot(q,1,0,-1.6*breath*u);knot(q,2,0,-breath*u);
        q.content=u;
      }else if(kind==="groom"){
        const lift=hold(t,.15,.54,1.91,2.35),wipe=hold(t,1.05,1.5,1.58,2.06);
        toward(q,"groom",lift);toward(q,"wipe",wipe);
        q.lick=lift*(pulse(t,.46,.78)+pulse(t,.81,1.12));
        q.blink=max(wipe,hold(t,2.35,2.49,2.61,2.86));q.head.y+=2*q.lick;q.head.x+=1.5*q.lick;q.gazeY=2*lift;
        q.legs[1].x+=4.9*sin(PI*wipe)-2*lift*(1-wipe);q.legs[1].y+=3*lift-5*wipe;
        q.foreground=lift;q.content=1-q.lick;q.legs[1].angle=-.35*lift-.23*wipe;q.earR=wipe;
      }else if(kind==="knead"){
        const u=hold(t,.06,.3,2.16,2.65),a=sin(t*PI*2.2)*u;
        q.blink=.95*u;q.smile=.88*u;q.head.x+=1.75*a;q.head.y+=2*a*a;
        knot(q,3,1.9*a,1.8*a);knot(q,0,1.9*a,-1.8*a);
        for(const p of q.legs.slice(0,2)){
          const f=(p.far?1:-1)*a;p.y-=6*max(0,f)+1.7*min(0,f);p.x+=a;
        }
      }else if(kind==="stretch"){
        const u=hold(t,.17,.93,1.69,2.54);
        for(let i=0;i<14;i+=2)q.tail[i]*=-1;
        toward(q,"bow",u);q.blink=hold(t,.22,.73,1.83,2.42);
        q.head.y+=1.6*pulse(t,.72,1.94);q.roll+=.055*u;
        for(const p of q.legs)if(p.front)p.y-=4*sin(PI*u);
      }
      if(q.blink>.46)q.blink=.46+.54*petEase((q.blink-.46)/.18);
      q.head.y-=.62*breath;
      if(kind==="loaf")q.pupil=1+.06*q.loaf;
      if(kind==="groom"&&q.lick<.001)q.lick=0;
      knot(q,2,0,-.9*breath);
      if(!q.curl&&!q.loaf)for(let i=6;i<14;i+=2)q.tail[i]+=sin(1.82*t-i*.017)*i*.21;
      return q;
    }
    // END CLIPS
    function bodyPath(a){
      const p=P();p.moveTo(a[0],a[1]);
      for(let i=2;i<a.length;i+=6)p.bezierCurveTo(a[i],a[i+1],a[i+2],a[i+3],a[i+4],a[i+5]);
      p.closePath();return p;
    }
    function ovalPath(x,y,rx,ry,angle=0){
      const p=P();p.ellipse(x,y,rx,ry,angle,0,PI*2);return p;
    }
    function fill(p,c){ctx.fillStyle=c;ctx.fill(p);}
    function line(p,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(p);}
    function crease(c,w,x,y,a,b,u,v){
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(a,b,u,v);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
    }
    // Two equal links with the bend pulled into the flesh rather than
    // outlining the joint. For short legs the hock turns back under the knee.
    function limb(q,p,i){
      const front=p.front,d=i%2?1:-1,g=q.gait,r=q.stand,c=q.curl,l=q.loaf,f=q.facing;
      const x=p.x,y=p.y;
      const ax=front?d*(12.5-10.5*g-12.5*r)+f*(23*g+8*q.fly)-28*r-15*c-8*l:
        d*(15-13*g-8*r)-f*(23*g+10*q.fly)+17*c+13*l+13*(q.push||0);
      const ay=front?-24-8*g-32*r+13*q.bow+9*q.fly+7*c+(q.chestBob||0)-18*(q.push||0):
        -16-18*g-4*r+7*q.fly+(q.hipBob||0)-13*(q.push||0);
      const dx=x-ax,dy=y-ay,D=max(.001,hypot(dx,dy)),L=front?16:18;
      const span=min(D,2*L-.05),h=Math.sqrt(L*L-span*span/4);
      const a=p.a=V(x-span*dx/D,y-span*dy/D);
      const pole=front?1:-1;
      const e=p.e=V((a.x+x)/2-pole*h*dy/D,(a.y+y)/2+pole*h*dx/D);
      const m=P();
      if(!front){
        // Rotate the hock gradually onto the trailing line of action in
        // flight. The same two cubic spans survive takeoff and touchdown.
        const b=q.fly,side=g*(1-b),angle=PI/2+Math.atan2(-dx,dy);
        const rot=b*(angle-PI/2),u=cos(rot),v=sin(rot);
        const ax=(a.x-x)*u+(a.y-y)*v,ay=(a.y-y)*u-(a.x-x)*v;
        const hx=-4.5*side*f+.17*ax,hy=lerp(-9,.42*ay,b),w=8+4*side+3*b-2*r;
        const X=(s,t)=>x+u*s-v*t,Y=(s,t)=>y+v*s+u*t;
        const cubic=(i,j,k,l,t,r)=>m.bezierCurveTo(X(i,j),Y(i,j),X(k,l),Y(k,l),X(t,r),Y(t,r));
        m.moveTo(X(ax-w,ay),Y(ax-w,ay));
        cubic(ax-w-1,ay+9,hx-5.5,hy-5,hx-5.5,hy);
        cubic(hx-5.5,hy+4,-6,0,-4,2);m.lineTo(X(5,1),Y(5,1));
        cubic(4,-4,hx+4,hy+5,hx+5,hy+1);
        cubic(hx+6,hy-3,ax+w+5*side,ay+9,ax+w,ay);
        m.quadraticCurveTo(X(ax,ay-13),Y(ax,ay-13),X(ax-w,ay),Y(ax-w,ay));
      }else{
        // Bend on the return stroke and soften the heel of the mitten.
        const k=.025+.475*r+.53*p.fold,ux=dy/D,uy=-dx/D;
        const mx=lerp((a.x+x)/2,e.x,k),my=lerp((a.y+y)/2,e.y,k);
        const w=4.2+3.5*max(g,r,q.foreground||0),n=4.65+.85*max(g,r),up=p.far?0:ease(r,.5,1);
        const wrist=x-3*f*p.fold,elbow=-36+q.drag*3;
        const A=(v,w)=>lerp(v,w,up);
        m.moveTo(A(a.x-w*ux,-20),A(a.y-w*uy,-59+4*q.drag));
        m.bezierCurveTo(A(mx-w*ux,-23),A(my-w*uy,-46+10*q.drag),
          A(wrist-n*ux+uy*6,elbow),A(y-n*uy-ux*6,-42+11*q.drag),A(x-n*ux-1,-41-3*q.drag),A(y-n*uy,-52+12*q.drag));
        m.quadraticCurveTo(A(x,x-7),A(y+4,y+3),A(x+n*ux,x),A(y+n*uy,y));
        m.bezierCurveTo(A(wrist+n*ux+uy*6,x+6),A(y+n*uy-ux*6,y-3),
          A(mx+w*ux,-33-8*q.drag),A(my+w*uy,-49-5*q.drag),A(a.x+w*ux,-28),A(a.y+w*uy,-66+4*q.drag));
        m.quadraticCurveTo(A(a.x+11*uy,-22),A(a.y-11*ux,-66),A(a.x-w*ux,-20),A(a.y-w*uy,-59+4*q.drag));
      }
      m.closePath();
      p.shape=m;p.foot=ovalPath(x,y,7.45,5.1,p.angle);
      p.visible=front?1-l:max(g,r);
    }
    function ears(q,shape){
      const side=d=>{
        const a=(d>0?q.earR:q.earL)*.24,u=shape.spread-17,v=9+(shape.ear-27)*.55;
        const far=max(0,q.yaw*d);
        return [18+u*cos(a)+v*sin(a)-4*far,18+v*cos(a)-u*sin(a)-3*far];
      };
      return [...side(-1),...side(1)];
    }
    function head(q,C,shape,paint,under,body){
      const [x,h,rx,rh]=q.ears,r=shape.cheek;
      ctx.save();ctx.translate(q.head.x,q.head.y);ctx.rotate(q.roll);
      if(C.sprout&&!under){
        crease(C.dark,2.3,0,-23,2,-28,-1,-34);
        for(const d of [-1,1]){
          const leaf=ovalPath(d*6,-36-d,7.3,4,-d*.58);fill(leaf,"#ACF478");line(leaf,C.dark,2.3);
        }
      }
      catHead(ctx,x,h,r,false,C.mark==="patch",rx,rh);
      if(under){
        ctx.lineWidth=2.7;ctx.strokeStyle=C.dark;ctx.stroke();ctx.restore();return;
      }
      ctx.fillStyle=paint.fur;ctx.fill();
      ctx.save();ctx.clip();ctx.save();ctx.translate(5*q.yaw,0);
      catMarkings(ctx,C,r,paint.muzzle,paint);ctx.restore();
      catEars(ctx,C,x,h,r,false,true,rx,rh);
      if(catHairs)catFurTicks(ctx,catHairs.cheeks,!!paint.patch||C.mark==="calico");
      ctx.restore();
      catHead(ctx,x,h,r,false,C.mark==="patch",rx,rh);
      // Exclude the neck from the inside half of the exact head stroke.
      // Work in cat space for the overlap mask, then resume skull space.
      ctx.save();
      ctx.rotate(-q.roll);ctx.translate(-q.head.x,-q.head.y);
      const outside=new window.Path2D(body);outside.rect(-130,-158,260,200);
      ctx.clip(outside,"evenodd");
      ctx.translate(q.head.x,q.head.y);ctx.rotate(q.roll);
      ctx.lineWidth=2.7;ctx.strokeStyle=C.dark;ctx.stroke();ctx.restore();
      ctx.translate(7.5*q.yaw,0);ctx.scale(1-.15*abs(q.yaw)-.09*q.stand,1);
      catFace(ctx,C,paint,r,1,q,false,2.7,true);
      if(q.lick>0){
        ctx.beginPath();ctx.moveTo(-1,14);ctx.quadraticCurveTo(1,18+6*q.lick,5,16+4*q.lick);
        ctx.quadraticCurveTo(7,13,2,13);ctx.fillStyle="#ff8e9d";ctx.fill();
      }
      ctx.restore();
    }
    const marks=new Map();
    function dyes(C){
      if(marks.has(C))return marks.get(C);
      const a=[],mk=C.mark;
      if(mk==="calico"){
        for(const [x,y,w,h,r,col] of [[-.91,.18,.34,.49,-.28,C.tail],[.58,-.68,.38,.56,-.44,C.tail],
          [.91,.31,.31,.37,.36,C.tip],[-.59,-.59,.27,.26,0,C.tip]])
          a.push([ovalPath(x*25,y*21,w*25,h*21,r),col]);
      }else if(C.stripe||mk==="tabby"){
        for(let j=0;j<3;j++){
          const p=P(),x=-25,y=-10.5+j*10;
          p.moveTo(x,y-3);p.bezierCurveTo(x+19,y+1,x+18,y+6,x,y+3);p.closePath();a.push([p,C.stripe||C.dark]);
        }
      }else if(mk==="patch")a.push([ovalPath(14.5,-1,7.25,9.87,-.35),"#ffcb7a"]);
      marks.set(C,a);return a;
    }
    function coat(q,p,C,paint,dress){
      const a=q.body,w=(a[18]-a[0])/50,h=(a[25]-a[7])/42;
      const cx=(a[18]+a[0])/2,cy=(a[25]+a[7])/2;
      ctx.save();ctx.clip(p);ctx.translate(cx,cy);
      ctx.transform(w,0,q.stand*.4,h,0,0);
      ctx.fillStyle=dress?"#df3045":paint.body;ctx.fillRect(-54,-50,108,100);
      if(dress){
        for(const y of [-12,3,14]){
          ctx.beginPath();ctx.moveTo(-36,y);
          for(let i=-36;i<36;i+=12)ctx.quadraticCurveTo(i+6,y+4,i+12,y);
          ctx.lineWidth=2.9;ctx.strokeStyle=y===14?"#a72844":"#fff2df";ctx.stroke();
        }
        ctx.fillStyle="#fff3dd";for(let i=-24;i<=24;i+=12)twinkle(i,-3,4);
      }else{
        for(const [part,col] of dyes(C)){
          fill(part,col);
          if(C.stripe||C.mark==="tabby"){
            ctx.save();ctx.scale(-1,1);fill(part,col);ctx.restore();
          }
        }
        if(C.mark==="sparkle"){ctx.fillStyle=C.light;twinkle(16,3,4);twinkle(-16,5,3);}
        if(C.mark!=="tabby"&&C.mark!=="patch"){
          const bib=C.mark==="tux"||C.stripe;
          ctx.save();ctx.translate(14*q.gait*q.facing-10*q.curl-5*q.loaf,1);
          ctx.beginPath();ctx.ellipse(0,0,bib?13:15,bib?18.9:15.3,0,0,2*PI);ctx.fillStyle=paint.bib;ctx.fill();ctx.restore();
        }
        catContactShade(1,0);
      }
      ctx.restore();
    }
    function legBase(q,p,C,paint,dress){
      const a=q.body,w=(a[18]-a[0])/50,h=(a[25]-a[7])/42;
      const cx=(a[18]+a[0])/2,cy=(a[25]+a[7])/2;
      ctx.save();ctx.clip(p.shape);ctx.translate(cx,cy);
      ctx.transform(w,0,q.stand*.4,h,0,0);
      ctx.fillStyle=dress&&p.front?"#db2e48":paint.body;ctx.fillRect(-115,-115,230,230);ctx.restore();
    }
    function limbInk(q,p,C,paint,dress,footOnly=false){
      const {x,y,front,far}=p;
      ctx.save();
      const shade=far?max(q.gait,front?.6*q.stand:0):0;
      if(!footOnly)legBase(q,p,C,paint,dress);
      if(shade){ctx.globalAlpha*=shade;fill(p.shape,!dress&&C.mark==="tux"?"#4e4d65":"rgba(44,33,77,.25)");ctx.restore();ctx.save();}
      if(dress&&front&&!footOnly){
        ctx.save();ctx.clip(p.shape);
        const dx=x-p.a.x,dy=y-p.a.y,len=hypot(dx,dy)||1;
        ctx.translate(x-7*dx/len,y-7*dy/len);ctx.rotate(Math.atan2(dy,dx));
        ctx.fillStyle="#ffe2bf";ctx.fillRect(-1.2,-9,2.4,18);ctx.restore();
      }
      line(p.foot,"rgba(34,28,60,.4)",1.6);fill(p.foot,catSocks(C));
      ctx.clip(p.foot);
      ctx.translate(x,y);ctx.rotate(p.angle);ctx.translate(0,-35);
      ctx.fillStyle=paint.paw;ctx.fillRect(-10,27,20,17);
      if(shade){ctx.fillStyle="rgba(44,33,77,"+(.32*shade)+")";ctx.fillRect(-10,27,20,17);}
      ctx.strokeStyle="rgba(30,24,44,.43)";ctx.lineWidth=1.1;
      for(const u of [-2,2]){ctx.beginPath();ctx.moveTo(u,37.1);ctx.lineTo(u+.1,40);ctx.stroke();}
      ctx.restore();
    }
    // A tapered ribbon. Offset both edges of each cubic in its local normal
    // direction, using the same normal at the common knot. Round the tip.
    function tailPath(a){
      const p=P(),xs=[],ys=[];
      for(let i=0;i<=6;i++){
        const j=i*2,k=max(0,j-2),l=min(12,j+2);
        const dx=a[l]-a[k],dy=a[l+1]-a[k+1],r=(3.58-i*.121)/(hypot(dx,dy)||1);
        xs.push(-dy*r);ys.push(dx*r);
      }
      const x=(i,d)=>a[i*2]+d*xs[i],y=(i,d)=>a[i*2+1]+d*ys[i];
      p.moveTo(x(0,1),y(0,1));
      for(const d of [1,-1]){
        for(let i=d===1?0:6;i>=0&&i<=6&&i+3*d>=0&&i+3*d<=6;i+=3*d)
          p.bezierCurveTo(x(i+d,d),y(i+d,d),x(i+2*d,d),y(i+2*d,d),x(i+3*d,d),y(i+3*d,d));
        const i=d>0?6:0,u=ys[i]*d*1.333,v=-xs[i]*d*1.333;
        p.bezierCurveTo(x(i,d)+u,y(i,d)+v,x(i,-d)+u,y(i,-d)+v,x(i,-d),y(i,-d));
      }
      p.closePath();return p;
    }
    function tailInk(q,C,paint){
      const a=q.tail;
      fill(q.plume,C.tail||C.fur);
      if(C.tip||C.stripe||C.mark==="tabby"){
        ctx.save();ctx.clip(q.plume);
        const rev=P();rev.moveTo(a[12],a[13]);rev.bezierCurveTo(a[10],a[11],a[8],a[9],a[6],a[7]);
        rev.bezierCurveTo(a[4],a[5],a[2],a[3],a[0],a[1]);
        ctx.lineCap="butt";
        if(C.stripe||C.mark==="tabby"){
          ctx.setLineDash([4,5,4,500]);ctx.lineDashOffset=C.tip?-12:-6;line(rev,C.stripe||C.dark,10);
          ctx.lineDashOffset=0;
        }
        if(C.mark==="calico"){
          const angle=Math.atan2(a[9]-a[5],a[8]-a[4]);
          ctx.save();ctx.translate(a[6],a[7]);ctx.rotate(angle);
          ctx.fillStyle=C.tip;ctx.fillRect(-4.8,-6,9.6,12);ctx.restore();
        }
        if(C.tip){
          ctx.setLineDash([10,500]);line(rev,C.tip,9);
          fill(ovalPath(a[12],a[13],3.34,3.34),C.tip);
        }
        ctx.restore();
      }
    }
    function draw(q,key,dress){
      const C=CATS[key],shape=CAT_SHAPES[key],paint=shape.paint||=catPaint(C,1,key);
      const body=bodyPath(q.body);q.ears=ears(q,shape);q.plume=tailPath(q.tail);
      const garment=dress&&typeof dress==="object"?dress.sweater:dress;
      const hat=dress&&typeof dress==="object"?dress.hat:dress?"santa":"";
      ctx.save();ctx.lineJoin=ctx.lineCap="round";
      // For round joins dilation distributes over union. All dark edges go
      // down first. Opaque interiors erase every internal overlap.
      line(q.plume,C.dark,3.37);line(body,C.dark,4.7);fill(body,C.dark);
      for(let i=0;i<4;i++){
        const p=q.legs[i];limb(q,p,i);if(!p.visible)continue;
        line(p.shape,C.dark,4.7);line(p.foot,C.dark,4.7);
      }
      head(q,C,shape,paint,true);
      tailInk(q,C,paint);
      // The back pair emerges from behind the flank. The far foreleg
      // crosses the breastbone only as the body faces the viewer.
      for(const p of q.legs)if(p.visible&&(!p.front||p.far&&(q.gait||q.stand)||q.loaf))
        limbInk(q,p,C,paint,garment);
      coat(q,body,C,paint,garment);
      for(const i of [2,3,0,1]){
        const p=q.legs[i];if(!p.visible)continue;
        const show=p.front?(1-ease(q.loaf,.39,.95))*(p.far?1-ease(max(q.gait,q.stand),.14,.63):1):
          p.far?ease(q.stand,.1,.68):ease(max(q.gait,q.stand),.12,.72);
        if(show<=0)continue;
        ctx.save();
        if(show<1){
          const edge=p.y+6-12*show-27*show**4;
          ctx.beginPath();ctx.moveTo(p.x-46,edge-4);ctx.quadraticCurveTo(p.x,edge+4,p.x+46,edge-4);
          ctx.lineTo(p.x+46,18);ctx.lineTo(p.x-46,18);ctx.clip();
        }
        limbInk(q,p,C,paint,garment,!p.front&&(q.stand>0||garment));
        ctx.restore();
      }
      const fold=C.mark==="tux"?"rgba(175,177,201,.42)":"rgba(58,34,78,.3)";
      const seat=1-max(q.stand,q.gait,q.curl,q.loaf);
      ctx.save();ctx.clip(body);
      if(seat>0){
        ctx.save();ctx.globalAlpha*=seat;
        for(const d of [-1,1])crease(fold,1.1,d*21,-9,d*21,-17,d*16,-19);
        crease(fold,.86,0,-16,-.6,-10,0,-6);ctx.restore();
      }
      if(q.gait){
        ctx.save();ctx.globalAlpha*=q.gait;ctx.translate(-23*q.facing,(q.hipBob||0)+9*q.fly-12*(q.push||0)+9*q.bow);
        ctx.scale(q.facing||.01,1);
        crease(fold,1.1,-5,-39,10,-43,12,-26+q.legs[3].fold*2);ctx.restore();
      }
      if(q.curl){
        ctx.save();ctx.globalAlpha*=q.curl;crease(fold,1.32,25,-12,36,-42,13,-40);ctx.restore();
      }
      if(q.stand){
        ctx.save();ctx.globalAlpha*=q.stand;
        crease(fold,1.2,-37,-47+7*q.drag,-30,-44+9*q.drag,-24,-58+3*q.drag);ctx.restore();
      }
      ctx.restore();
      // Contact shadow cast by the chin, clipped to the chest only.
      ctx.save();ctx.clip(body);ctx.translate(q.head.x,q.head.y);
      ctx.rotate(q.roll);ctx.scale(1,.38);ctx.translate(0,68);
      ctx.fillStyle=chinShade ||= catShadeAt(0,-5,14);ctx.scale(1.55,1.5);ctx.fillRect(-14,-19,28,28);ctx.restore();
      head(q,C,shape,paint,false,body);
      if(q.foreground){
        const p=q.legs[1];
        ctx.save();ctx.globalAlpha*=ease(q.foreground,0,.5);
        crease("rgba(52,36,66,.45)",1.3,p.a.x+6,p.a.y,p.x+10,(p.y+p.a.y)/2,p.x+5,p.y);
        limbInk(q,p,C,paint,garment);ctx.restore();
      }
      if(q.curl||q.loaf){
        ctx.save();ctx.globalAlpha*=ease(q.curl+q.loaf,.48,.98);
        ctx.beginPath();ctx.moveTo(-60,-29);ctx.quadraticCurveTo(36,0,49,-27);
        ctx.lineTo(71,-27);ctx.lineTo(71,5);ctx.lineTo(-60,5);ctx.clip();
        line(q.plume,"rgba(70,55,85,.44)",1.6);tailInk(q,C,paint);ctx.restore();
      }
      if(hat){
        const mount=CAT_ATTACH[hat];
        ctx.save();ctx.translate(q.head.x,q.head.y);ctx.rotate(q.roll);
        drawHat(hat,27*mount.x,27*mount.y,27,0,-.09*q.roll,1);ctx.restore();
      }
      ctx.restore();return q;
    }
    return {pose,draw,base,toward};
  })();
  // END CatRig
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
      const q=after?CatRig.pose(kind,t):{},m=after||living?null:petMotion(p);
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
        CatRig.draw(q,after===2?"f":key,dress);ctx.restore();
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
  return {rows,prepare,reset,pair,benchmark,CatRig};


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
      run.tick(t);const q=app.CatRig.pose(kind,t);
      for(const d of [0,1]){
        const x=36+d*852+j*209,center=kind==="jump"?q.root:kind==="walk"?q.root-4:kind==="reach"?-7:3;
        paint(g,run,t,d,x,y+34,209,166,kind==="jump"?1.07:1.13,center,kind==="jump"?139:kind==="reach"?161:126);
        label(g,t.toFixed(2)+" s",x+76,y+214,16,grey);
      }
    }
  }
  label(g,"Shoulder, hip and neck   /   3×",36,1604,32,plum);
  label(g,"Prototype    •    same scale across all three poses",1162,1601,21,grey);
  for(const [i,[kind,t,title]] of [["walk",1.15,"Mid-stride"],["reach",.93,"Pulling down"],["curl",1.83,"Tucking in"]].entries()){
    const run=app.pair(kind,"k",false,3),x=36+568*i;
    block(g,peach,x,1628,552,473);run.tick(t);
    const pos=app.CatRig.pose(kind,t);
    paint(g,run,t,1,x,1628,552,462,3.39,kind==="reach"?-6:kind==="walk"?pos.root-5:6,kind==="reach"?423:kind==="walk"?352:314,"C",3.85);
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
function still(g,k,t,key,dress,x,y,w,h,s,cx,gy,black=false,staticKey=false){
  const run=app.pair("sit",key,dress,3);
  const q=staticKey?app.CatRig.base(k,k,t):app.CatRig.pose(k,t);
  const cv=run.cv,b=cv.getContext("2d");
  b.resetTransform();b.clearRect(0,0,cv.width,cv.height);
  b.save();b.translate(560-5*cx,720);b.scale(5,5);app.CatRig.draw(q,key,dress);b.restore();
  if(black){b.save();b.globalCompositeOperation="source-in";block(b,"#000000",0,0,cv.width,cv.height);b.restore();}
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.translate(x+w/2,y+gy);g.scale(s/5,s/5);
  g.drawImage(cv,-560,-720);g.restore();
}
function draft(){
  const c=createCanvas(1600,1680),g=c.getContext("2d");
  block(g,peach,0,0,c.width,c.height);
  for(const [i,k] of ["sit","walk","reach","curl","loaf","bow","fly","walk","groom","wipe","knead","rub","trot","launch","pounce","half"].entries()){
    const x=i%4*400,y=(i>>2)*420;
    still(g,k,0,i===7?"f":"k",false,x,y,400,320,2.09,k==="walk"?-8:0,292,false,true);
    still(g,k,0,"k",false,x,y+319,400,100,.67,0,87,true,true);
  }
  png(c,"draft");
}
if(process.argv[2]==="draft")draft();
function walkStrip(){
  const c=createCanvas(1760,1250),g=c.getContext("2d");
  block(g,paper,0,0,1760,1250);
  label(g,"Bean   /   One stride",28,52,33);
  label(g,"0.80 s    •    60 fps    •    every fourth frame",1165,49,25,grey);
  for(let j=0;j<12;j++){
    const x=18+(j%3)*578,y=86+Math.floor(j/3)*289,t=1.4+j/15;
    block(g,peach,x,y,568,280);
    const q=app.CatRig.pose("walk",t);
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
      run.tick(t);const q=app.CatRig.pose(kind,t);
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
      assert.deepEqual(app.CatRig.pose(kind,0,true),app.CatRig.pose(kind,duration,true));
      let prev,area=0,jump=0,when=0,speed=0;
      const samples=[];
      for(const hz of wardrobe?[60]:[30,60,120])for(let i=0;i<=Math.floor(hz*duration);i++){
        const t=i/hz,q=app.CatRig.pose(kind,t);
        if(!wardrobe&&i%(hz/30)===0){
          if(hz===30)samples.push(q);
          else assert.deepEqual(q,samples[i/(hz/30)]);
        }
        if(hz!==60)continue;
        b.resetTransform();b.clearRect(0,0,W,H);b.save();b.translate(116,147);
        app.CatRig.draw(q,key,!!d);b.restore();
        const m=mask(b);frames++;
        if(m.outer!==1&&errors++<12)console.log("split",kind,key,d,t,m);
        if(area&&Math.abs(m.area/area-1)>jump){jump=Math.abs(m.area/area-1);when=t;}
        area=m.area;
        if(kind==="turn")assert.ok(q.legs.filter(p=>p.pin).length>=2);
        if(kind==="walk"&&i>=84&&i<132)ratios.push((q.body[25]+q.body[31])/(2*q.body[7]));
        for(const [j,p] of q.legs.entries()){
          for(const u of [p.a,p])bone=Math.max(bone,Math.abs(Math.hypot(u.x-p.e.x,u.y-p.e.y)-(p.front?16:18)));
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

// Simulate moving just the marked block to game scope, entirely in memory.
// Byte-compare the two renderers and check opaque skin inside the torso.
function portable(){
  const assert=require("node:assert/strict"),body=studio.toString();
  const start=body.indexOf("// BEGIN CatRig"),stop=body.indexOf("// END CatRig");
  assert.ok(start>0&&stop>start);
  const rig=body.slice(start,stop),driver=Function("return ("+body.slice(0,start)+body.slice(stop)+")")();
  const isolated=Function("fs","createCanvas","Path2D","assert","polishChecks",
    "const fixtureCrypto={randomUUID:()=> '00000000-0000-4000-8000-000000000001'};\n"+
    src.slice(src.indexOf("const fixtureTime ="),src.indexOf("function companionChecks()"))+"\nreturn companionGame;")
    (fs,createCanvas,Path2D,assert,rig);
  const moved=isolated(null,34,driver);
  const w=236,h=176,mask=createCanvas(w,h).getContext("2d");
  let checked=0,solid=0;
  function frame(host,ctx,kind,t,key,d){
    const q=host.CatRig.pose(kind,t);
    ctx.resetTransform();ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(116,147);
    host.CatRig.draw(q,key,d);ctx.restore();
    return [q.body,ctx.getImageData(0,0,w,h).data];
  }
  for(const key of "kfog")for(const d of [false,true]){
    const a=app.pair("sit",key,d,1).cv.getContext("2d");
    const b=moved.pair("sit",key,d,1).cv.getContext("2d");
    for(const [kind,,,times] of shots)for(const t of times){
      const [,before]=frame(app,a,kind,t,key,d);
      const [points,after]=frame(moved,b,kind,t,key,d);
      assert.ok(Buffer.from(before.buffer).equals(Buffer.from(after.buffer)),kind+" at "+t);
      mask.resetTransform();mask.clearRect(0,0,w,h);mask.translate(116,147);
      mask.beginPath();mask.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=6)mask.bezierCurveTo(...points.slice(i,i+6));
      mask.closePath();mask.fill();
      const inside=mask.getImageData(0,0,w,h).data;
      for(let i=3;i<inside.length;i+=4)if(inside[i]===255){
        solid++;if(after[i]<254)throw Error("clear torso pixel in "+kind+" at "+t);
      }
      checked++;
    }
  }
  console.log(checked,"identical frames after extraction,",solid,"opaque torso samples");
}
if(process.argv[2]==="portable")portable();
