"use strict";
/* CatRig v1 | Plain Canvas, no scene or save state. See MOTION-PLAN.md, Interface.
   sample(clip, seconds, {calm}) -> pose. clips[clip] is the duration in seconds.
   blend(a,b,u) mixes poses, u in [0,1]. interrupt(from,clip,age,{duration,calm})
   eases from a captured pose into a running clip. Capture its result to interrupt again.
   reset(clip="sit",options) returns a fresh starting pose. No per-cat globals.
   draw(ctx,pose,view) -> anchors. anchors(pose,view) also works before painting.
   hitTest(ctx,pose,x,y,view) -> part or null. All coordinates are in stage units.
   view = {x:0,y:0,scale:1,flip:false,coat:"k",outfit:{hat:"",neck:""},targets:{}}
   x,y are floor origin. scale = pixels per cat unit. Stage owns travel, q.root
   and q.height are suggestions. targets.LF/RF/LH/RH = {x,y} paw centres.
   coat accepts a game key, CATS record, maker ID/draft (with maker) or coatSpec.
   Anchors: hat/neck {x,y,angle,radius}, mouth/nose {x,y}, paws[foot]
   {x,y,planted,socket,joint}. Angles in radians. Pin after blending.
   Hits: nose, chin, ear, head, back, tummy, tail, LF, RF, LH, RH, null.
   Treat returned poses and input data as read-only. Drawing creates no events. */
const CatRig = (() => {
  const clips = Object.freeze({sit:4.1, walk:3.3, reach:3.1, rub:2.25, curl:3.45, jump:1.9,
    loaf:2.7, groom:3.05, knead:2.95, stretch:2.9, pounce:2.55, trot:2.98, turn:2.35});
  const feet = ["LF","RF","LH","RH"];
  const {sin,cos,PI,hypot,abs,min,max}=Math;
  const V=(x,y)=>({x,y}), P=()=>new window.Path2D();
  const ease=(t,a,b)=>catEase(t-a,b-a), hold=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
  const pulse=(t,a,b)=>sin(PI*ease(t,a,b));
  // Corresponding cubic spans: rump to back, withers, breast, brisket,
  // belly and haunch. Control handles share tangents on the silhouette.
  const drawings={
    sit:[-27,-15, -27,-31,-19,-43,-5,-44, 3,-45,12,-45,18,-39, 24,-33,27,-24,27,-15,
      27,-5,23,-3,13,-3, 4,-3,-7,-3,-14,-3, -23,-3,-27,-6,-27,-15],
    walk:[-41,-36, -41,-50,-31,-60,-20,-59, -9,-58,1,-52,16,-56, 31,-60,37,-47,37,-36,
      37,-25,31,-18,18,-18, 5,-18,-7,-22,-18,-20, -29,-18,-41,-22,-41,-36],
    reach:[-37,-53, -37,-65,-29,-75,-19,-75, -7,-75,4,-66,11,-54, 18,-42,23,-21,23,-14,
      23,-5,18,-3,8,-3, -11,-3,-17,-16,-21,-26, -25,-36,-37,-41,-37,-53],
    curl:[-34,-23, -34,-49,-12,-64,8,-64, 24,-64,31,-54,36,-41, 39,-33.2,40,-26,39,-20,
      37,-8,29,-3,14,-3, 5,-3,-9,-3,-17,-4, -28,-5.38,-34,-10,-34,-23],
    loaf:[-31,-21, -31,-37,-22,-47,-7,-48, 6,-49,20,-46,29,-38, 38,-30,40,-22,40,-17,
      40,-6,32,-2,17,-2, 3,-2,-8,-2,-16,-3, -26,-4.25,-31,-10,-31,-21],
    bow:[-41,-34, -41,-48,-33,-55,-22,-55, -1,-55,1,-34,19,-32, 30,-30.78,36,-25,36,-17,
      36,-8,29,-6,17,-7, 3,-8.17,-4,-21,-18,-20, -31,-19.07,-41,-21,-41,-34],
    side:[-47,-21, -47,-37,-36,-46,-21,-46, -8,-46,0,-43,13,-41, 26,-39,32,-29,32,-18,
      32,-7,24,-3,9,-3, -1,-3,-17,-2,-26,-3, -38,-4.33,-47,-9,-47,-21],
    fly:[-49,-31, -49,-46,-31,-57,-12,-57, 6,-57,16,-51,31,-47, 46,-43,50,-38,50,-30,
      50,-22,41,-15,28,-16, 10,-17.38,-4,-26,-22,-20, -37,-15,-49,-18,-49,-31]
  };
  const key=(body,head,feet,tail,yaw=0,roll=0)=>({id:body,body:drawings[body],head,feet,tail,yaw,roll});
  const up=[-31,-45,-57,-46,-54,-75,-71,-79,-78,-80.65,-84,-78,-88,-72];
  const rest=[17,-13,39,-2,57,-12,56,-29,55.5,-37.5,51,-43,44,-46];
  const low=[12,-13,25,-6,38,-2,52,-8,59,-11,61,-15,62,-18];
  // Feet ordered LF RF LH RH. Coordinates are paw centres.
  const keys={
    sit:key("sit",[0,-51],[-10,-5,10,-5,-15,-9,15,-9],rest),
    walk:key("walk",[35,-47],[37,-10,15,-5,-37,-10,-15,-5],up,.99),
    reach:key("reach",[-5,-80],[-48,-29,-46,-72,-11,-5,12,-5],low,-.81,.09),
    curl:key("curl",[-15,-33],[-19,-13,-6,-11,18,-14,22,-12],
      [32,-32,39,-18,31,-10,20,-9,14.5,-8.5,10,-8,7,-10],.18,-.125),
    loaf:key("loaf",[-8,-44],[-15,-11,0,-11,15,-12,22,-12],
      [24,-28,37,-22,33,-12,22,-11,18,-10.63,13,-11,9,-13],-.22),
    bow:key("bow",[25,-34],[48,-9,61,-5,-32,-10,-20,-5],up,.81,.07),
    side:key("side",[32,-30],[4,-26,0,-12,-28,-22,-21,-8],
      [-36,-26,-54,-26,-52,-6,-66,-6,-73,-6,-76,-9,-76,-15],-.18,1.28),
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
      sideLie:+(k==="side"),curl:+(k==="curl"),loaf:+(k==="loaf"),bow:+(k==="bow"),fly:+(k==="fly"),facing:1,
      blink:k==="curl"?1:k==="loaf"?.19:0,earL:0,earR:k==="curl"?.57:0,pupil:1,look:a.yaw,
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
    for(const f of ["sideLie","gait","stand","curl","loaf","bow","fly","yaw","roll","blink","earL","earR","look","content","wipe","lick"])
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
    q.head.x=35*yaw+1.6*transfer + .94*g*sin(a-.8);
    knot(q,5,0,.85*g*sin(2*a-.84));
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
    const weight=sign*pulse(t,.08,.52)-sign*pulse(t,.43,.86);
    knot(q,0,-3*weight,1.6*abs(weight));
    knot(q,1,-2*weight,-2*abs(weight));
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
    // A pivot carries the tip *around* the body in depth. Lower the
    // plume as it trails, cross behind the haunch, then lift the tip.
    const sweep=sign*(2*ease(t,.205,.84)-1);
    const side=sin(PI*.5*sweep),lift=side*side;
    const behind=[-19,-29,-42,-16,-57,-27,-72,-32,-78,-34,-84,-34,-88,-32];
    for(let i=0;i<14;i+=2){
      q.tail[i]=side*lerp(behind[i],up[i],lift);
      q.tail[i+1]=lerp(behind[i+1],up[i+1],lift);
    }
    return q;
  }
  function leap(kind,t){
    const toy=kind==="pounce",start=toy?.84:.38,end=start+(toy?.36:.54);
    const q=base("sit",kind,t);
    for(let i=0;i<14;i+=2)q.tail[i]*=-1;
    const crouch=ease(t,.04,start-(toy?.32:.18));
    const wiggle=sin(t*24)*pulse(t,.05,start-.11);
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
    if(toy){
      // Sight the toy from a still chin. Rock just the haunches, with
      // a short hold between the last weight shift and toe-off.
      const load=pulse(t,.12,.67);
      knot(q,0,2.8*wiggle,2*load);knot(q,1,2.3*wiggle,4*load);
      q.head.y+=3*load;q.head.x-=4*load;
      q.earL-=.86*compact;q.earR-=.65*compact;
    }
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
    // The sacrum sinks with the haunch. Lag starts beyond the root.
    const sink=ease(t,end,end+.14);
    knot(q,1,0,17*sink);
    knot(q,0,0,13*sink);
    const a=q.tail;
    for(let j=0;j<14;j+=2){
      const sweep=hold(t-j*.008,start-.13,start+.2,end-.12,end+.22);
      a[j]=lerp(a[j],keys.fly.tail[j],sweep)+9*drive*(1-long)*(1-j/12);
      a[j+1]=lerp(a[j+1],keys.fly.tail[j+1],sweep)+compact*wiggle*j*.47+(15*compact-5*q.push+17*sink)*(1-j/12)**3;
    }
    const sit=base("sit",kind,t);for(let i=0;i<14;i+=2)sit.tail[i]*=-1;
    toward(q,sit,settle);
    for(const [i,p] of q.legs.entries()){
      const fold=ease(settle,p.front?0:.5,p.front?.5:1);
      const d=p.far?-1:1;
      if(t>=end+(p.front?0:.098)){
        const mark=keys[toy?"pounce":"land"].feet;
        p.x=lerp(mark[i*2],d*(p.front?10:15),fold);
        p.y=lerp(p.far?-10:-5,p.front?-5:-9,fold)-3*sin(PI*fold);
        p.pin=fold===0||fold===1;
      }
    }
    return q;
  }
  function pose(kind,t,calm=false){
    if(calm)return kind==="curl"||kind==="loaf"?pose(kind,2.58):pose("sit",0);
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
        const sigh=pulse(t,1.51,2.51);
        q.head.y+=1.45*sigh;q.roll-=.065*sigh;knot(q,1,0,-1.85*sigh);
        for(let i=0;i<14;i++){
          const mid=[24,-21,48,-22,59,-12,47,-6,42,-3,36,-4,29,-5];
          q.tail[i]=lerp(lerp(rest[i],mid[i],ease(t,.31,1)),keys.curl.tail[i],sweep);
        }
      }
      // Load one forearm while the opposite wrist turns inward.
      for(const p of q.legs)if(p.front){
        const tuck=ease(t,p.far?.23:.56,p.far?.77:1.16),d=p.far?-1:1;
        p.x=lerp(10*d,p.x,tuck)-d*3*sin(PI*tuck);
        p.y=lerp(-5,p.y,tuck)-1.6*sin(PI*tuck);
        p.angle=d*.54*sin(PI*tuck);
      }
      const shift=pulse(t,.16,.68)-.8*pulse(t,.58,1.15);
      knot(q,3,2.4*shift,0);q.head.x+=1.8*shift;
      q.head.y+=2.4*pulse(t,.78,1.56);q.roll+=.046*shift;
      q.earR+=.4*pulse(t,.84,1.32);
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
  // Roll across the hip, then the ribs, then rest the cheek on the floor.
  // Reverse the sequence to get up. There is no rotation of the floor.
  function sideLie(seat,hip,ribs,cheek,t){
    const q=base("side","side",t),u=sin(2.12*t);
    const fold=pulse(t,.39,.95),reach=pulse(t,1.08,2.26);
    knot(q,1,0,-1.4*u);knot(q,2,0,-1.1*u);
    q.legs[1].x-=6*reach;q.legs[1].angle=-.33;
    q.legs[0].x+=5*fold;q.legs[0].angle=.62;
    q.legs[3].angle=.21;q.legs[3].x+=2*reach;
    q.earR=.72;q.earL=.3*pulse(t,1.4,1.91);
    q.head.x+=1.2*u;q.head.y-=.5*u;
    q.tail[11]-=2*u;q.tail[13]-=4*u;
    const out=blend(seat,q,ribs);
    if(hip!==ribs){
      knot(out,0,-11*(hip-ribs),0);knot(out,1,-8*(hip-ribs),3*(hip-ribs));
    }
    out.head.y-=5*(ribs-cheek);
    out.roll=.66*ribs+.62*cheek;
    out.content=cheek;
    return out;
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
  // Two equal links with the bend pulled into the flesh rather than
  // outlining the joint. For short legs the hock turns back under the knee.
  function solve(q,p,i){
    const front=p.front,d=i%2?1:-1,g=q.gait,r=q.stand,c=q.curl,l=q.loaf,f=q.facing;
    const x=p.x,y=p.y;
    const ax=lerp(front?d*(12.5-10.5*g-12.5*r)+f*(23*g+8*q.fly)-28*r-15*c-8*l:
      d*(15-13*g-8*r)-f*(23*g+10*q.fly)+17*c+13*l+13*(q.push||0),front?10:-26,q.sideLie);
    const ay=front?-24-8*g-32*r+13*q.bow+9*q.fly+7*c+(q.chestBob||0)-18*(q.push||0):
      -16-18*g-4*r+7*q.fly+(q.hipBob||0)-13*(q.push||0);
    const dx=x-ax,dy=y-ay,D=max(.001,hypot(dx,dy)),L=front?16:18;
    const span=min(D,2*L-.05),h=Math.sqrt(L*L-span*span/4);
    const a=p.a=V(x-span*dx/D,y-span*dy/D);
    const pole=front?1:-1;
    p.e=hypot(dx,dy)<.001?V(x+L*pole,y):V((a.x+x)/2-pole*h*dy/D,(a.y+y)/2+pole*h*dx/D);
    p.visible=front?1-l:max(g,r,q.sideLie);
  }
  function limb(q,p){
    const {front,x,y,a,e}=p,g=q.gait,r=q.stand,f=q.facing;
    const dx=x-a.x,dy=y-a.y,D=max(.001,hypot(dx,dy));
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
  }
  function ears(q,shape){
    const side=d=>{
      const a=(d>0?q.earR:q.earL)*.24,u=shape.spread-17,v=9+(shape.ear-27)*.55;
      const far=max(0,q.yaw*d);
      return [18+u*cos(a)+v*sin(a)-4*far,18+v*cos(a)-u*sin(a)-3*far];
    };
    return [...side(-1),...side(1)];
  }
  function smoothTail(a){
    // Project both handles onto a common tangent after all lag,
    // clearance and gesture offsets, including during the Home bow.
    const dx=a[8]-a[4],dy=a[9]-a[5],span=hypot(dx,dy);
    if(span>.01){
      const before=hypot(a[6]-a[4],a[7]-a[5]),after=hypot(a[8]-a[6],a[9]-a[7]);
      a=a.slice();
      a[4]=a[6]-dx*before/span;a[5]=a[7]-dy*before/span;
      a[8]=a[6]+dx*after/span;a[9]=a[7]+dy*after/span;
    }
    return a;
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
  function sample(clip, seconds=0, options={}){
    if(!Object.hasOwn(clips,clip))throw new RangeError("Unknown cat clip "+clip);
    if(!Number.isFinite(seconds))throw new RangeError("Expected seconds");
    const q=pose(clip,max(0,seconds),options.calm);
    for(const p of q.legs){
      if(p.pin!=null)continue;
      // A rake slides on a moving rail. Only the hind feet hold the floor.
      if(q.kind==="reach")p.pin=!p.front;
      else if(q.kind==="jump"||q.kind==="pounce"){
        const leave=q.kind==="jump"?.38:.84,land=q.kind==="jump"?.92:1.2;
        const fold=land+(q.kind==="jump"?.18:.44);
        p.pin=(seconds>=land+(p.front?0:.098)&&seconds<=fold)||
          (!p.front&&seconds>=leave-.18&&seconds<=leave)||
          (p.front&&seconds>=land+(q.kind==="jump"?.59:.93));
      }else p.pin=p.front&&p.y===-5;
    }
    return q;
  }
  function reset(clip="sit", options={}){
    return sample(clip,0,options);
  }
  // All channels stay in local space until the stage projects its contacts.
  // Endpoints return the exact input. There is no chain of former actions.
  function blend(a,b,u){
    if(u<=0)return a;
    if(u>=1)return b;
    const q={...a,kind:b.kind,head:{...a.head},tail:a.tail.slice(),body:a.body.slice(),
      legs:a.legs.map(p=>({...p}))};
    toward(q,b,u);
    for(const name of ["t","root","height","air","sink","facing","smile","gazeY","pupil","postAngle",
      "drag","phase","push","gather","hipBob","chestBob","foreground"]){
      q[name]=lerp(a[name]||0,b[name]||0,u);
    }
    for(const [i,p] of q.legs.entries()){
      const to=b.legs[i];
      p.fold=lerp(p.fold,to.fold,u);p.angle=lerp(p.angle,to.angle,u);
      p.pin=!!(p.pin&&to.pin&&p.x===to.x&&p.y===to.y);
    }
    return q;
  }
  function interrupt(from,clip,age,{duration=.2,calm=false}={}){
    const to=sample(clip,age,{calm});
    if(!from||calm||duration<=0||age>=duration)return to;
    return blend(from,to,petEase(age/duration));
  }

  const coats=new WeakMap();
  // Read the maker's published record, never its private draft fields.
  // Built-ins go straight through the legacy CATS adapter. In particular
  // coatSpec in early maker builds adds properties to its input for these.
  function material(input="k"){
    const key=typeof input==="string"?input:HEROES.find(id=>CATS[id]===input);
    let src=CATS.k;
    if(HEROES.includes(key))src=CATS[key];
    else if(input?.base||input?.fur?.[0]==="#")src=input;
    else if(input&&typeof coatSpec==="function"&&
      (typeof input==="object"||typeof madeCat==="function"&&madeCat(input)))src=coatSpec(input);
    if(coats.has(src))return coats.get(src);
    const original=HEROES.find(id=>CATS[id]===src||(!src.custom&&CATS[id].name===src.name));
    const C={...src};
    C.fur=C.base||C.fur;
    C.custom??=!!(C.markings&&!original);
    const list=C.markings||[];
    const ink=(region,kind)=>list.find(m=>m.region===region&&m.kind===kind)?.color;
    const mask=list.find(m=>["calico","tortie","patches","cow","sparkle","patch"].includes(m.kind));
    C.mark ||= mask?.kind||(ink("head","mask")?"points":ink("head","blaze")?"tux":ink("body","stripes")?"tabby":"plain");
    C.stripe ||= ink("body","stripes");
    if(mask){
      const parts=list.filter(m=>m.kind===mask.kind&&m.region==="head");
      C.patchA ||= parts[0]?.color; C.patchB ||= parts[1]?.color;
    }
    C.chin ||= !!ink("head","chin");C.freckle ||= !!ink("head","freckle");
    C.light ||= ink("head","blaze")||ink("head","muzzle")||C.belly||C.fur;
    C.front ||= C.socks&&C.socks!=="Plain"?"#FFFFFF":catSocks(C);
    C.rear ||= C.socks==="Mittens"?C.fur:C.front;
    if(C.eye&&C.eyes){C.eye=C.eyes[0];C.otherEye=C.eyes[1];}
    if(C.tip)C.tip=C.tailTip||C.tip;
    const record={C,key:original||"k",shape:CAT_SHAPES[original||"k"]};
    coats.set(src,record);return record;
  }
  function neckFrame(q){
    const nap=q.curl+.8*q.loaf,side=q.gait*q.facing,low=max(q.bow,q.curl,q.loaf);
    if(q.sideLie)return {x:lerp(q.head.x,7,q.sideLie),y:lerp(q.head.y+27,-25,q.sideLie),
      angle:1.46*q.sideLie,size:26-6*q.sideLie};
    return {x:q.head.x-(21+10*q.bow)*side+q.stand*3+nap*34-4*q.roll,
      y:q.head.y+27-16*q.curl-7*q.loaf-7*q.gait-10*q.bow,
      angle:q.roll*.48-.49*side+.11*q.stand-.76*nap,
      size:26-5*q.gait-8*low+10*q.bow};
  }
  function layout(pose,view){
    const {x=0,y=0,scale=1,flip=false,targets={},coat="k",outfit={}}=view;
    if(!(scale>0&&Number.isFinite(scale)))throw new RangeError("Expected a positive cat scale");
    const sx=flip?-scale:scale;
    const local=(u,v)=>V((u-x)/sx,(v-y)/scale);
    const project=p=>V(x+sx*p.x,y+scale*p.y);
    const q={...pose,tail:smoothTail(pose.tail),mirrored:flip,legs:pose.legs.map((p,i)=>{
      const goal=targets[feet[i]];
      if(!goal)return {...p};
      if(!Number.isFinite(goal.x)||!Number.isFinite(goal.y))throw new RangeError("Invalid paw target");
      return {...p,...local(goal.x,goal.y),fold:0,angle:0,pin:true};
    })};
    const {C,shape,key}=material(coat);
    q.ears=ears(q,shape);
    const mount=neckFrame(q),a=q.roll,c=cos(a),s=sin(a);
    const skull=(u,v)=>project(V(q.head.x+c*u-s*v,q.head.y+s*u+c*v));
    const angle=flip?-1:1;
    const points={hat:{...project(q.head),angle:a*angle,radius:27*scale},
      neck:{...project(mount),angle:mount.angle*angle,radius:mount.size*scale},
      mouth:skull(7.5*q.yaw,13),nose:skull(7.5*q.yaw,8.6),paws:{}};
    for(const [i,p] of q.legs.entries()){
      solve(q,p,i);
      points.paws[feet[i]]={...project(p),planted:!!p.pin,socket:project(p.a),joint:project(p.e)};
    }
    return {x,y,sx,scale,local,q,C,shape,key,points,mount,outfit};
  }
  function anchors(q,view={}){return layout(q,view).points;}
  function hitTest(ctx,pose,x,y,view={}){
    const {local,q,C,shape}=layout(pose,view),p=local(x,y);
    const dx=p.x-q.head.x,dy=p.y-q.head.y,c=cos(q.roll),s=sin(q.roll);
    const hx=dx*c+dy*s,hy=dy*c-dx*s;
    const inside=path=>ctx.isPointInPath(path,p.x,p.y);
    const [lx,lh,rx,rh]=q.ears,skull=P();
    catHead(skull,lx,lh,shape.cheek,false,C.mark==="patch",rx,rh);
    ctx.save();
    try{
      ctx.resetTransform();
      for(let i=0;i<4;i++)limb(q,q.legs[i],i);
      if(q.foreground&&inside(q.legs[1].foot))return "RF";
      if(ctx.isPointInPath(skull,hx,hy)){
        if(hypot(hx-7.5*q.yaw,hy-8.6)<4.2)return "nose";
        if(hy>17)return "chin";
        return hy<-19&&abs(hx)>13?"ear":"head";
      }
      const body=inside(bodyPath(q.body)),tail=inside(tailPath(q.tail));
      if(tail&&max(q.curl,q.loaf)>.65&&p.y>-16)return "tail";
      for(const i of [1,0,3,2]){
        const foot=q.legs[i];
        if(!foot.visible||(!foot.front&&body&&!q.stand)||(foot.far&&q.gait&&body))continue;
        if(inside(foot.foot))return feet[i];
      }
      if(body)return p.y<(q.body[7]+q.body[25])*.5?"back":"tummy";
      for(const i of [1,0,3,2])if(q.legs[i].visible&&inside(q.legs[i].shape))return feet[i];
      return tail?"tail":null;
    }finally{ctx.restore();}
  }

  // A surface owns every brush and palette used on it. Never redirect the
  // board context, even temporarily. Weak keys let previews and drafts die.
  const painters=new WeakMap();
  function draw(ctx,pose,view={}){
    let render=painters.get(ctx);
    if(!render){render=painter(ctx);painters.set(ctx,render);}
    const frame=layout(pose,view);
    ctx.save();
    try {
      ctx.translate(frame.x,frame.y);ctx.scale(frame.sx,frame.scale);
      ctx.setLineDash([]);ctx.lineDashOffset=0;
      render(frame);
    } finally {ctx.restore();}
    return frame.points;
  }
  function painter(ctx){
    const oval=(x,y,w,h,a=0)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,PI*2);};
    const brush={
      ctx,oval,catDyes:[],
      rr(x,y,w,h,r){ctx.beginPath();addRR(x,y,w,h,r,ctx);},
      twinkle:(x,y,r)=>twinkle(x,y,r,ctx),
      rim(extra=1.35){ctx.save();ctx.strokeStyle="#FFF1DD";ctx.lineWidth+=extra;ctx.stroke();ctx.restore();},
      fs(color,edge,w){
        if(color){ctx.fillStyle=color;ctx.fill();}
        if(edge){ctx.strokeStyle=edge;ctx.lineWidth=w||3;ctx.stroke();}
      },
      paw(x,y,s){
        oval(x,y+s*.25,s*.42,s*.34);ctx.fill();
        PAW_TOES.forEach((a,i)=>{oval(x+a*s,y-(i===0||i===3?.2:.45)*s,s*.14,s*.18);ctx.fill();});
      },
      starPath(x,y,r,inner){
        ctx.beginPath();
        for(let i=0;i<10;i++){
          const a=-PI/2+i*PI/5,k=i%2?r*inner:r;
          ctx.lineTo(x+cos(a)*k,y+sin(a)*k);
        }
        ctx.closePath();
      },
      heartPath(x,y,s){
        ctx.beginPath();ctx.moveTo(x,y+.3*s);
        ctx.bezierCurveTo(x-.6*s,y-.2*s,x-.25*s,y-.65*s,x,y-.25*s);
        ctx.bezierCurveTo(x+.25*s,y-.65*s,x+.6*s,y-.2*s,x,y+.3*s);ctx.closePath();
      }
    };
    const palettes=new WeakMap();
    const chin=catShadeAt(0,-5,14,brush),left=catShadeAt(-11,14,5.5,brush),right=catShadeAt(11,14,5.5,brush);
    function palette(C,key){
      if(palettes.has(C))return palettes.get(C);
      const paint=catPaint(C,1,key,brush);
      if(C.otherEye&&C.otherEye!==C.eye)paint.otherIris=catPaint({...C,eye:C.otherEye},1,key,brush).iris;
      if(C.custom){
        const dye=color=>catStops(ctx.createLinearGradient(0,29,0,41),
          0,mix(color,"#FFF5DB",.26),.35,color,1,mix(color,"#7778AD",.31));
        paint.paw=dye(C.front);paint.rear=dye(C.rear);
        if(C.belly&&C.belly!==C.light)paint.bib=catPaint({...C,light:C.belly},1,key,brush).bib;
      }
      palettes.set(C,paint);return paint;
    }
    function markings(C,r,paint){
      if(!C.custom||C.mark==="tux")catMarkings(ctx,C,r,paint.muzzle,paint);
      else if(C.mark==="tabby")catMarkings(ctx,C,r,"transparent",paint);
      else if(typeof makerMask==="function")makerMask(ctx,C);
      else{
        // Plain published records can also be displayed without the editor.
        const a=C.patchA,b=C.patchB;
        const spot=(x,y,w,h,angle,color)=>fill(ovalPath(x,y,w,h,angle),color);
        if(C.mark==="points"){
          ctx.beginPath();ctx.moveTo(0,-15);
          ctx.bezierCurveTo(10,-14,25,-10,24,2);ctx.bezierCurveTo(23,12,10,19,0,19);
          ctx.moveTo(0,-15);ctx.bezierCurveTo(-10,-14,-25,-10,-24,2);ctx.bezierCurveTo(-23,12,-10,19,0,19);
          ctx.fillStyle=a||C.ear;ctx.fill();
        }else if(C.mark==="cow"){
          spot(-21,-15,18,26,.18,a);spot(23,-26,11,17,-.55,a);spot(25,13,6,5,.4,a);
        }else if(C.mark==="patches"||C.mark==="tortie"){
          ctx.fillStyle=a;ctx.beginPath();ctx.moveTo(-42,-46);ctx.lineTo(-3,-46);
          ctx.bezierCurveTo(1,-26,-10,-21,-6,-12);ctx.bezierCurveTo(-1,1,-6,12,-17,11);
          ctx.bezierCurveTo(-27,11,-23,2,-40,1);ctx.fill();
          ctx.fillStyle=b;ctx.beginPath();ctx.moveTo(42,-46);ctx.lineTo(4,-46);
          ctx.bezierCurveTo(16,-25,-2,-14,11,-10);ctx.bezierCurveTo(24,-8,18,4,38,3);ctx.fill();
          if(C.mark==="tortie"){
            spot(-1,-19,4,10,.45,a);spot(18,4,10,8,-.6,a);spot(26,13,4,3,-.4,b);
            spot(-22,14,7,4,.6,b);spot(-13,-14,4,6,-.6,b);spot(6,18,6,5,.1,a);
            spot(18,-15,3,5,.5,a);spot(-6,11,3,3,0,b);
          }
        }
      }
      if(C.chin)fill(ovalPath(0,20,11,7),"#FFFFFF");
    }
    function trim(q,id,m,front){
      if(!id||id==="sweater")return;
      ctx.save();
      // One inverse mitten at a time. A union through even-odd would let
      // the scarf through wherever the front paws overlap each other.
      for(const p of q.legs){
        if(!p.visible || (p.far && q.gait && p.y < -18))continue;
        const cut=P();cut.rect(-160,-180,320,240);
        cut.moveTo(p.x+8.8*cos(p.angle),p.y+8.8*sin(p.angle));
        cut.ellipse(p.x,p.y,8.8,6.6,p.angle,0,2*PI);ctx.clip(cut,"evenodd");
      }
      ctx.globalAlpha*=q.neckAlpha;
      ctx.translate(m.x,m.y);ctx.rotate(m.angle);
      const dir=q.facing;
      drawNeck(id,0,-m.size,m.size,front,q.gait,dir,-q.roll*.3+(q.follow?.neck||0),0,0,1,0,brush);
      ctx.restore();
    }
    function fill(p,c){ctx.fillStyle=c;ctx.fill(p);}
    function line(p,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(p);}
    function crease(c,w,x,y,a,b,u,v){
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(a,b,u,v);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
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
      if(q.mirrored)ctx.scale(-1,1);
      markings(C,r,paint);ctx.restore();
      if(q.mirrored&&C.mark==="patch"){
        ctx.save();ctx.scale(-1,1);catEars(ctx,C,rx,rh,r,false,true,x,h);ctx.restore();
      }else catEars(ctx,C,x,h,r,false,true,rx,rh);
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
      if(q.curl){
        ctx.save();ctx.globalAlpha*=q.curl;
        ctx.beginPath();ctx.rect(12,-39,26,26);ctx.clip();
        ctx.beginPath();ctx.moveTo(10,-24);
        ctx.bezierCurveTo(14,-28,rx-6,-rh,rx,-rh);
        ctx.bezierCurveTo(rx+7,-rh,r-2,-21,r-3,-10);
        ctx.strokeStyle=C.dark;ctx.lineWidth=2.1;ctx.stroke();ctx.restore();
      }
      ctx.translate(7.5*q.yaw,0);ctx.scale(1-.15*abs(q.yaw)-.09*q.stand,1);
      if(q.mirrored)ctx.scale(-1,1);
      catFace(ctx,C,paint,r,1,q.mirrored?{...q,yaw:-q.yaw,look:-q.look,mirrored:false}:q,false,2.7,true,brush);
      if(q.lick>0){
        ctx.beginPath();ctx.moveTo(-1,14);ctx.quadraticCurveTo(1,18+6*q.lick,5,16+4*q.lick);
        ctx.quadraticCurveTo(7,13,2,13);ctx.fillStyle="#ff8e9d";ctx.fill();
      }
      ctx.restore();
    }
    const marks=new WeakMap();
    function dyes(C){
      if(marks.has(C))return marks.get(C);
      const a=[],mk=C.mark;
      if(mk==="calico"){
        for(const [x,y,w,h,r,col] of [[-.91,.18,.34,.49,-.28,C.tail],[.58,-.68,.38,.56,-.44,C.tail],
          [.91,.31,.31,.37,.36,C.tip],[-.59,-.59,.27,.26,0,C.tip]])
          a.push([ovalPath(x*25,y*21,w*25,h*21,r),col]);
      }else if(["tortie","cow","patches"].includes(mk)){
        const A=C.patchA,B=mk==="cow"?A:C.patchB;
        const specs=[[-.86,.4,.36,.46,-.28,A],[.65,-.45,.39,.55,-.45,A],
          [.96,.48,.32,.32,.36,B],[-.59,-.6,.27,.26,0,B]];
        if(mk==="tortie")specs.push([.56,.32,.22,.33,.28,A],[-.98,.24,.21,.17,.18,B]);
        for(const [x,y,w,h,r,col] of specs)a.push([ovalPath(x*25,y*21,w*25,h*21,r),col]);
      }else if(C.stripe||mk==="tabby"){
        for(let j=0;j<3;j++){
          const p=P(),x=-25,y=-10.5+j*10;
          p.moveTo(x,y-3);p.bezierCurveTo(x+19,y+1,x+18,y+6,x,y+3);p.closePath();a.push([p,C.stripe||C.dark]);
        }
      }else if(mk==="patch")a.push([ovalPath(14.5,-1,7.25,9.87,-.35),"#ffcb7a"]);
      marks.set(C,a);return a;
    }
    // Knit in the same coordinates as the coat. The ribbing follows
    // the chest and the six spokes stay round as the back lengthens.
    const flake=P();
    for(let i=0;i<6;i++){
      const a=i*PI/3,s=sin(a),c=cos(a);
      flake.moveTo(0,0);flake.lineTo(3.4*s,3.4*c);
      flake.moveTo(2.9*s-.96*c,2.9*c+.96*s);
      flake.lineTo(1.86*s,1.86*c);
      flake.lineTo(2.9*s+.96*c,2.9*c-.96*s);
    }
    function knit(q,w,h){
      if(q.sideLie)ctx.rotate(1.37*q.sideLie);
      const side=max(q.gait,q.curl,q.stand,q.loaf),y=5.6-8*side+3*q.loaf;
      const bend=x=>y-.008*x*x+.095*x*q.gait*q.facing;
      const wool="#fff5de",edge="#94203c";
      ctx.beginPath();
      ctx.moveTo(-32,bend(-32)-6);ctx.quadraticCurveTo(0,y+2.2,32,bend(32)-6);
      ctx.strokeStyle=edge;ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle=wool;ctx.lineWidth=3.6;ctx.stroke();
      ctx.beginPath();
      for(let x=-24;x<=24;x+=3){
        ctx.moveTo(x*.97,bend(x)-7.2);ctx.lineTo(x*1.03,bend(x)-4.8);
      }
      ctx.strokeStyle="#e7b9a1";ctx.lineWidth=.86;ctx.stroke();
      for(const start of [-24,-8,8,24]){
        const x=start+6*(q.curl+q.loaf);
        ctx.save();ctx.translate(x,bend(x));
        ctx.rotate(-.016*x+.095*q.gait*q.facing);
        ctx.scale(1/w,1/h);line(flake,wool,1.06);ctx.restore();
      }
      ctx.beginPath();
      for(let i=-12;i<=12;i++){
        const x=i*2.65;
        ctx.lineTo(x,bend(x)+4.9+(i%2?2.35:0));
      }
      ctx.strokeStyle=wool;ctx.lineWidth=1.45;ctx.stroke();
    }
    function coat(q,p,C,paint,dress){
      const a=q.body,w=(a[18]-a[0])/50,h=(a[25]-a[7])/42;
      const cx=(a[18]+a[0])/2,cy=(a[25]+a[7])/2;
      ctx.save();ctx.clip(p);ctx.translate(cx,cy);
      ctx.transform(w,0,q.stand*.4,h,0,0);
      ctx.fillStyle=dress?"#df3045":paint.body;ctx.fillRect(-54,-50,108,100);
      if(dress)knit(q,w,h);
      else{
        ctx.save();if(q.mirrored)ctx.scale(-1,1);
        for(const [part,col] of dyes(C)){
          fill(part,col);
          if(C.stripe||C.mark==="tabby"){
            ctx.save();ctx.scale(-1,1);fill(part,col);ctx.restore();
          }
        }
        if(C.mark==="sparkle"){ctx.fillStyle=C.light;brush.twinkle(16,3,4);brush.twinkle(-16,5,3);}
        ctx.restore();
        if(C.custom?C.belly&&C.belly!==C.fur:C.mark!=="tabby"&&C.mark!=="patch"){
          const bib=C.mark==="tux"||C.stripe;
          ctx.save();ctx.translate(14*q.gait*q.facing-10*q.curl-5*q.loaf,1);
          ctx.beginPath();ctx.ellipse(0,0,bib?13:15,bib?18.9:15.3,0,0,2*PI);ctx.fillStyle=paint.bib;ctx.fill();ctx.restore();
        }
        if(ctx.globalAlpha===1){
          ctx.fillStyle=chin;ctx.fillRect(-14,-19,28,28);
          ctx.fillStyle=left;ctx.fillRect(-17,8,12,12);
          ctx.fillStyle=right;ctx.fillRect(5,8,12,12);
        }
      }
      ctx.restore();
    }
    function legBase(q,p,C,paint,dress){
      const a=q.body,w=(a[18]-a[0])/50,h=(a[25]-a[7])/42;
      const cx=(a[18]+a[0])/2,cy=(a[25]+a[7])/2;
      ctx.save();ctx.clip(p.shape);ctx.translate(cx,cy);
      ctx.transform(w,0,q.stand*.4,h,0,0);
      ctx.fillStyle=dress&&p.front?"#df3045":paint.body;ctx.fillRect(-115,-115,230,230);
      if(dress&&p.front){
        const seat=1-max(q.sideLie,q.gait,q.stand,q.loaf,q.curl,p.fold,q.foreground||0);
        if(seat>0){ctx.globalAlpha*=seat;knit(q,w,h);}
      }
      ctx.restore();
    }
    function limbInk(q,p,C,paint,dress,footOnly=false){
      const {x,y,front,far}=p;
      ctx.save();
      const shade=far?q.gait:0, wipe=far?0:q.wipe;
      if(!footOnly)legBase(q,p,C,paint,dress&&!wipe&&q.neckAlpha===1);
      if(front&&far&&q.stand)fill(p.shape,"rgba(22,17,41,"+(.11*q.stand)+")");
      if(shade){ctx.globalAlpha*=shade;fill(p.shape,!dress&&C.mark==="tux"?"#4e4d65":"rgba(44,33,77,.25)");ctx.restore();ctx.save();}
      if(dress&&front&&!footOnly){
        ctx.save();ctx.clip(p.shape);ctx.globalAlpha*=q.neckAlpha;
        if(!wipe&&q.neckAlpha<1){ctx.fillStyle="#db2e48";ctx.fillRect(-115,-115,230,230);}
        const dx=x-p.a.x,dy=y-p.a.y,len=hypot(dx,dy)||1;
        const cuff=7+10*wipe;
        // Roll the sleeve up for a wipe so fur passes over the closed lid.
        ctx.translate(x-cuff*dx/len,y-cuff*dy/len);ctx.rotate(Math.atan2(dy,dx));
        if(wipe){ctx.fillStyle="#db2e48";ctx.fillRect(-60,-25,60,50);}
        brush.rr(-1.8,-7,3.6,14,1);brush.fs("#fff1d8","#962337",1);
        ctx.fillStyle="#e6b599";
        for(let i=-4;i<=4;i+=2.7)ctx.fillRect(-1.32,i,2.64,.76);
        ctx.restore();
      }
      line(p.foot,"rgba(34,28,60,.4)",1.6);fill(p.foot,front?C.front:C.rear);
      ctx.clip(p.foot);
      ctx.translate(x,y);ctx.rotate(p.angle);ctx.translate(0,-35);
      ctx.fillStyle=front?paint.paw:paint.rear||paint.paw;ctx.fillRect(-10,27,20,17);
      if(shade){ctx.fillStyle="rgba(44,33,77,"+(.32*shade)+")";ctx.fillRect(-10,27,20,17);}
      ctx.strokeStyle="rgba(30,24,44,.43)";ctx.lineWidth=1.1;
      for(const u of [-2,2]){ctx.beginPath();ctx.moveTo(u,37.1);ctx.lineTo(u+.1,40);ctx.stroke();}
      ctx.restore();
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
          ctx.setLineDash([10-4*q.curl,500]);line(rev,C.tip,9);
          fill(ovalPath(a[12],a[13],3.24,3.24),C.tip);
        }
        ctx.restore();
      }
    }
    function render({q,key,C,shape,mount,outfit}){
      const paint=palette(C,key);
      const body=bodyPath(q.body);q.plume=tailPath(q.tail);
      const {hat,neck}=outfit,garment=neck==="sweater";
      q.neckAlpha=outfit.neckAlpha??1;
      ctx.lineJoin=ctx.lineCap="round";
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
      for(const p of q.legs)if(p.visible&&(!p.front||p.far&&(q.gait||q.stand)||q.loaf||q.curl))
        limbInk(q,p,C,paint,garment);
      if(garment&&q.neckAlpha<1)coat(q,body,C,paint,false);
      ctx.save();if(garment)ctx.globalAlpha*=q.neckAlpha;
      coat(q,body,C,paint,garment);ctx.restore();
      for(const i of [2,3,0,1]){
        const p=q.legs[i];if(!p.visible)continue;
        const show=p.front?(1-ease(q.loaf+q.curl,p.far?.08:.48,p.far?.52:.99))*(p.far?1-ease(max(q.gait,q.stand),.14,.63):1):
          p.far?ease(q.stand,.1,.68):ease(max(q.gait,q.stand,q.sideLie),.12,.72);
        if(show<=0)continue;
        ctx.save();
        if(show<1){
          // The chest rounds over each folded wrist from the inside.
          const tuck=p.front&&(q.loaf||q.curl);
          const edge=p.y+8-14*show-27*show**4;
          const slope=tuck?(p.far?1:-1)*.42:0;
          const span=tuck?20:46,rise=tuck?29:48;
          ctx.beginPath();ctx.moveTo(p.x-span,edge-rise-span*slope);
          ctx.quadraticCurveTo(p.x,edge+rise,p.x+span,edge-rise+span*slope);
          ctx.lineTo(p.x+span,18);ctx.lineTo(p.x-span,18);ctx.clip();
        }
        limbInk(q,p,C,paint,garment,!p.front&&(q.stand>0||garment));
        ctx.restore();
      }
      const fold=C.mark==="tux"?"rgba(175,177,201,.42)":"rgba(58,34,78,.3)";
      const seat=1-max(q.sideLie,q.stand,q.gait,q.curl,q.loaf);
      if(q.sideLie){
        ctx.save();ctx.globalAlpha*=q.sideLie;
        crease(fold,1.05,7,-33,-7,-35,q.legs[0].x-6,-26);
        crease(fold,1.05,7,-20,-6,-21,q.legs[1].x-5,-15);
        crease(fold,1.25,-32,-26,-13,-33,-14,-15);ctx.restore();
      }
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
      ctx.fillStyle=chin;ctx.scale(1.55,1.5);ctx.fillRect(-14,-19,28,28);ctx.restore();
      if(q.curl||q.loaf){
        // Keep the round silhouette. Let the root disappear under the
        // haunch and the tip settle alongside the folded front paws.
        ctx.save();ctx.clip(body);ctx.globalAlpha*=ease(max(q.loaf,q.curl),.22,.93);
        ctx.beginPath();ctx.moveTo(-50,-30);ctx.quadraticCurveTo(14,-23,46,-20);
        ctx.lineTo(48,4);ctx.lineTo(-50,4);ctx.clip();
        ctx.strokeStyle=C.mark==="tux"?"#69647b":C.dark;ctx.lineWidth=1.65;ctx.stroke(q.plume);
        tailInk(q,C,paint);ctx.restore();
      }
      trim(q,neck,mount,false);
      head(q,C,shape,paint,false,body);
      trim(q,neck,mount,true);
      // Both grips wrap around the rope, clear of cheeks and cuffs.
      if(q.grip)for(const p of [q.legs[0],q.legs[1]]){
        ctx.save();ctx.clip(p.foot);ctx.globalAlpha*=q.grip;
        limbInk(q,p,C,paint,garment,true);ctx.restore();
      }
      if(q.foreground){
        const p=q.legs[1];
        ctx.save();ctx.globalAlpha*=ease(q.foreground,0,.5);
        crease("rgba(52,36,66,.45)",1.3,p.a.x+6,p.a.y,p.x+10,(p.y+p.a.y)/2,p.x+5,p.y);
        limbInk(q,p,C,paint,garment);ctx.restore();
      }

      if(hat&&CAT_ATTACH[hat]?.layer==="hat"){
        ctx.save();ctx.translate(q.head.x,q.head.y);ctx.rotate(q.roll);
        if(q.mirrored)ctx.scale(-1,1);
        ctx.globalAlpha*=outfit.hatAlpha??1;
        drawHat(hat,0,0,27,0,-.09*q.roll+(q.follow?.hat||0),1,brush);ctx.restore();
      }
      return q;
    }
    return render;
  }
  return Object.freeze({sideLie,clips,sample,blend,interrupt,draw,anchors,hitTest,reset});
})();
