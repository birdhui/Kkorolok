// 1:1 dialogue system — one set of rules for every conversation in the game (sea, base, any NPC).
//
//   1. player movement input is paused
//   2. player and partner turn to face each other where they stand
//   3. a camera framing is computed around the midpoint between the two
//   4. the camera zooms / moves there smoothly (~0.5 s)
//   5. the dialogue UI is shown and the line's emotion is played
//   6. on end the camera returns to where it was and control resumes
//
// There is no NPC-specific camera code: every conversation goes through start().
// The camera is read from / written to the live game camera, so the base's fixed
// camera and any other camera use the same path. A partner ("npc") is an adapter:
//   { position():Vec3, bounds():[lowY,highY], headroom:Number,
//     setHold(bool), faceToward(x,z), setEmotion(name) }
// A UI is an adapter: { showLine(line,npc), hide() } — call dialogue.advance() on "next".
//
// Camera safety:
//   - the camera never gets closer to the room's centre than the dome wall (+margin), so it can't
//     pass through the glass dome; it is also kept at least MIN_DIST from the subject
//   - if the two characters don't fit in the safe area, the zoom is loosened (up to LOOSEN x the base fov)
//   - if they still don't fit, the room's preset conversation framing (the original camera pose) is used
globalThis.createBadaDialogue=function({app,pc,canvas,camera,player,interior,blocked}){
  // interior = the base (fixed camera, walls, dome). Without it (sea) the camera orbits the pair and uses `blocked(point,r)` for collisions.
  const free=!interior;
  const DUR=.5,MIN_FOV=34,LOOSEN=1.12,MIN_DIST=6,DOME_MARGIN=.6,MAX_DOLLY=0;
  const SAFE_V=.8,SAFE_H=.82;
  const ELEV=24,SEP=5.6,STAGE_ANGLE=55,WALL=2.4;             // characters never closer than SEP (no overlap); player stands ~55deg off the partner->camera line                       // share of the half-screen the characters may use
  const V=(x,y,z)=>new pc.Vec3(x,y,z);
  const ease=t=>t*t*(3-2*t);
  const st={phase:'idle',t:0,npc:null,lines:[],idx:0,ui:null,onEnd:null,base:null,goal:null,usedPreset:false,stage:null,from:null};

  const poseNow=()=>{const pos=camera.getPosition().clone();
    return {pos,target:pos.clone().add(camera.forward.clone().mulScalar(20)),fov:camera.camera.fov}};
  function bounds(e){let lo=1e9,hi=-1e9;e.forEach(n=>{if(!n.render)return;for(const mi of n.render.meshInstances){
    const a=mi.aabb;lo=Math.min(lo,a.center.y-a.halfExtents.y);hi=Math.max(hi,a.center.y+a.halfExtents.y)}});
    return lo>hi?[0,3]:[lo,hi]}
  const domeSafe=pos=>{const r=interior&&interior.rooms[interior.room];
    return !r||Math.hypot(pos.x-r.x,pos.z-r.z)>=r.radius+DOME_MARGIN};

  // Frame both characters (plus head room for the speech bubble) from a camera at `pos` looking at the midpoint.
  function fit(pos,M,pts,baseFov,aspect){
    const f=M.clone().sub(pos).normalize(),right=new pc.Vec3().cross(f,pc.Vec3.UP).normalize(),up=new pc.Vec3().cross(right,f);
    let need=0;
    for(const p of pts){const v=p.clone().sub(pos),z=v.dot(f);if(z<=.1)return null;
      need=Math.max(need,Math.abs(v.dot(up))/z/SAFE_V,Math.abs(v.dot(right))/z/(SAFE_H*aspect))}
    return 2*Math.atan(need)*180/Math.PI;
  }
  // Where the player stands for the conversation: SEP away from the partner, to the side of the partner->camera line
  // (partner faces the camera 3/4, the player is seen from behind-side — never in front of the partner).
  // Sea: the player is moved (not the creature) to a comfortable talking distance in front of it, at the player's depth.
  function chooseStageFree(){
    const P=player.getPosition(),N=st.npc.position();let dx=P.x-N.x,dz=P.z-N.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;
    const sep=st.npc.sep||SEP;
    for(const k of [1,1.25,1.6,.8]){const x=N.x+dx*sep*k,z=N.z+dz*sep*k,p=V(x,P.y,z);
      if(!blocked||!blocked(p,1.0))return p}
    return P.clone();
  }
  function chooseStage(base){
    if(free)return chooseStageFree();
    if(interior)return player.getPosition().clone();   // 1:1 talk right where the player stands: the player is never moved
    const P=player.getPosition(),N=st.npc.position(),r=interior&&interior.rooms[interior.room];
    const u=V(base.pos.x-N.x,0,base.pos.z-N.z).normalize();
    const f=V(N.x-base.pos.x,0,N.z-base.pos.z).normalize(),right=new pc.Vec3().cross(f,pc.Vec3.UP).normalize();
    let best=null;
    for(let a=-110;a<=110;a+=10){
      const rad=a*Math.PI/180,c=Math.cos(rad),sn=Math.sin(rad);
      const dx=u.x*c-u.z*sn,dz=u.x*sn+u.z*c,x=N.x+dx*SEP,z=N.z+dz*SEP;
      if(r&&Math.hypot(x-r.x,z-r.z)>r.radius-WALL)continue;
      if(interior.blocked&&interior.blocked(interior.room,x,z))continue;
      const side=dx*right.x+dz*right.z;                    // <0 = left of the screen
      const score=Math.hypot(x-P.x,z-P.z)+(side<0?0:1.5)+Math.abs(Math.abs(a)-STAGE_ANGLE)*.04;
      if(!best||score<best.score)best={x,z,score};
    }
    if(!best){                                             // fallback: push away from the partner along the current line
      let dx=P.x-N.x,dz=P.z-N.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;
      best={x:N.x+dx*Math.max(SEP,d),z:N.z+dz*Math.max(SEP,d)};
      if(r){const e=Math.hypot(best.x-r.x,best.z-r.z),m=r.radius-1;if(e>m){best.x=r.x+(best.x-r.x)/e*m;best.z=r.z+(best.z-r.z)/e*m}}
    }
    return V(best.x,P.y,best.z);
  }
  // Sea: orbit to the side of the pair (both visible, partner seen from the side/front), outside walls and rocks.
  function computeFrameFree(base){
    const P=st.stage,N=st.npc.position(),[pl,ph]=bounds(player),[nl,nh]=st.npc.bounds();
    const lo=Math.min(pl,nl)-.2,hi=Math.max(ph+.3,nh+(st.npc.headroom||1.2));
    const M=V((P.x+N.x)/2,(lo+hi)/2,(P.z+N.z)/2),aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)||1.44;
    const ax=V(N.x-P.x,0,N.z-P.z);if(ax.lengthSq()<1e-4)ax.set(0,0,1);ax.normalize();
    const nr=st.npc.radius||1.2,pts=[];
    for(const [c,r] of [[P,1.1],[N,nr]])for(const y of [lo,hi])for(const s of [-1,1])pts.push(V(c.x+(-ax.z)*s*r,y,c.z+ax.x*s*r));
    const sides=[V(-ax.z,0,ax.x),V(ax.z,0,-ax.x)].sort((a,b)=>M.clone().add(a).sub(base.pos).lengthSq()-M.clone().add(b).sub(base.pos).lengthSq());
    for(const D of [9,11,13,16,20,25,32,42,56])for(const lift of [.18,.32,.05])for(const side of sides){
      const dir=side.clone().add(V(0,lift,0)).normalize(),pos=M.clone().add(dir.mulScalar(D));
      if(blocked&&(blocked(pos,.9)||blocked(M.clone().lerp(M,pos,.5),.6)))continue;
      const fov=fit(pos,M,pts,base.fov,aspect);
      if(fov!==null&&fov<=52)return {pos,target:M,fov:Math.max(fov,MIN_FOV),preset:false};
    }
    return {pos:base.pos.clone(),target:base.target.clone(),fov:base.fov,preset:true};
  }
  function computeFrame(base){
    if(free)return computeFrameFree(base);
    const P=st.stage,N=st.npc.position();
    const [pl,ph]=bounds(player),[nl,nh]=st.npc.bounds();
    const lo=Math.min(pl,nl)-.2,hi=Math.max(ph+.5,nh+(st.npc.headroom||2.4));
    const M=V((P.x+N.x)/2,(lo+hi)/2,(P.z+N.z)/2);
    const pts=[];
    for(const c of [P,N])for(const y of [lo,hi])for(const s of [-1.3,1.3])pts.push(V(c.x+s,y,c.z));   // shoulder width, world x
    // c.x+-s above is only an approximation of the sideways spread; refine with the real camera right vector
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)||1.44;
    // 1) move: dolly toward the midpoint, never into the dome wall / the subject
    const dir=M.clone().sub(base.pos),dist=dir.length();dir.normalize();
    let dolly=Math.min(MAX_DOLLY,Math.max(0,dist-MIN_DIST),dist*.3),pos=base.pos.clone().add(dir.clone().mulScalar(dolly));
    while(dolly>0&&!domeSafe(pos)){dolly-=.5;pos=base.pos.clone().add(dir.clone().mulScalar(Math.max(0,dolly)))}
    // 1b) come down toward the faces: lower the camera to ELEV degrees above the midpoint (never raise it, never closer than the dome)
    {const h=Math.hypot(pos.x-M.x,pos.z-M.z),y=M.y+h*Math.tan(ELEV*Math.PI/180);
     if(y<pos.y){const lo=pos.clone();lo.y=y;if(domeSafe(lo))pos=lo}}
    // 2) zoom: smallest fov that fits both characters
    let fov=fit(pos,M,pts,base.fov,aspect);
    if(fov!==null&&fov<=base.fov*LOOSEN){
      return {pos,target:M,fov:Math.min(Math.max(fov,MIN_FOV),base.fov*LOOSEN),preset:false};
    }
    // 3) cannot fit: the room's preset conversation framing (the original fixed pose)
    return {pos:base.pos.clone(),target:base.target.clone(),fov:base.fov,preset:true};
  }
  function applyPose(a,b,t){
    const pos=new pc.Vec3().lerp(a.pos,b.pos,t),target=new pc.Vec3().lerp(a.target,b.target,t);
    camera.setPosition(pos);camera.lookAt(target);camera.camera.fov=a.fov+(b.fov-a.fov)*t;
  }
  function yawTo(from,to){return Math.atan2(-(to.z-from.z),to.x-from.x)*180/Math.PI+90}
  function faceStep(dt){
    const P=player.getPosition(),N=st.npc.position();
    const want=yawTo(P,N);st.heading=want;
    if(!free){const cur=player.getEulerAngles().y,d=((want-cur+540)%360)-180;player.setEulerAngles(0,cur+d*(1-Math.exp(-12*Math.min(dt,.05))),0)}   // sea: the swim controller reads .heading
    st.npc.faceToward(P.x,P.z);
  }

  function start({npc,lines,ui,onEnd}){
    if(st.phase!=='idle'||!lines||!lines.length)return false;
    Object.assign(st,{phase:'enter',t:0,npc,lines,idx:0,ui,onEnd});
    st.npc.setHold(true);                                  // 1 + 2
    st.base=poseNow();st.from=player.getPosition().clone();st.stage=chooseStage(st.base);st.goal=computeFrame(st.base);       // 3
    st.usedPreset=st.goal.preset;
    canvas.dataset.dialogue='enter';canvas.dataset.dialoguePreset=String(st.usedPreset);
    sendDuck(true);
    return true;
  }
  // the page wrapper lowers the background music while a conversation is on
  function sendDuck(on){try{if(parent!==window)parent.postMessage({kkorolok:'talk',on},'*')}catch(e){}}
  function showLine(){
    const line=st.lines[st.idx];
    // hook for per-line sound effects (robot electronic voice etc.): globalThis.badaDialogueSfx=(npc,line)=>{}
    try{if(globalThis.badaDialogueSfx)globalThis.badaDialogueSfx(st.npc,line)}catch(e){}
    st.ui.showLine(line,st.npc);
    if(line.emotion)Promise.resolve().then(()=>st.npc.setEmotion(line.emotion)).catch(()=>{});   // 5
    canvas.dataset.dialogue='talk';
  }
  function advance(){
    if(st.phase!=='talk')return;
    st.idx++;
    if(st.idx>=st.lines.length)end();else showLine();
  }
  // a line with `choices:[{key,text}]` waits for the player's pick; line.onChoose(key) may return {lines:[...]} to insert follow-up lines
  function choose(key){
    if(st.phase!=='talk')return;
    const line=st.lines[st.idx];let r=null;
    try{r=line.onChoose&&line.onChoose(key)}catch(e){}
    if(r&&r.lines&&r.lines.length)st.lines.splice(st.idx+1,0,...r.lines);
    advance();
  }
  function end(){
    if(st.phase==='idle'||st.phase==='exit')return;
    st.ui.hide();Promise.resolve().then(()=>st.npc.setEmotion('neutral')).catch(()=>{});
    st.phase='exit';st.t=0;canvas.dataset.dialogue='exit';
    sendDuck(false);
  }
  function update(dt){
    if(st.phase==='idle')return;
    st.t+=Math.min(dt,.05);
    faceStep(dt);
    const a=ease(Math.min(1,st.t/DUR));
    if(st.phase==='enter'){
      const q=player.getPosition();player.setPosition(st.from.x+(st.stage.x-st.from.x)*a,q.y,st.from.z+(st.stage.z-st.from.z)*a);
      applyPose(st.base,st.goal,a);                        // 4
      if(st.t>=DUR){st.phase='talk';st.t=0;showLine()}
    }else if(st.phase==='talk'){
      applyPose(st.goal,st.goal,1);
    }else if(st.phase==='exit'){
      applyPose(st.goal,st.base,a);                        // 6
      if(st.t>=DUR){
        applyPose(st.base,st.base,1);
        const npc=st.npc,done=st.onEnd;
        npc.setHold(false);
        Object.assign(st,{phase:'idle',npc:null,lines:[],ui:null,onEnd:null});
        canvas.dataset.dialogue='idle';
        if(done)done();
      }
    }
  }
  canvas.dataset.dialogue='idle';
  return {start,advance,choose,end,update,
    get active(){return st.phase!=='idle'},
    get phase(){return st.phase},
    // movement input is ignored for the whole conversation (enter, talk and exit)
    get locked(){return st.phase!=='idle'},
    // sea: heading (degrees, swim-controller convention) that faces the partner, or null
    get heading(){return st.phase==='idle'||st.heading===undefined?null:st.heading}};
};
