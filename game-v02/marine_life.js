/* STEP02 isolated wildlife and conservative collision trial. */
globalThis.createBadaMarineLife=async function({app,pc,player,camera,sea,base,kelpRoots,instances,load,canvas}){
 const cell=8,grid=new Map(),boxes=[],triGrid=new Map(),stats={hits:0,blockedCreatureSteps:0};
 const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 function register(b){b.id=boxes.length;boxes.push(b);for(let x=Math.floor(b.min.x/cell);x<=Math.floor(b.max.x/cell);x++)for(let z=Math.floor(b.min.z/cell);z<=Math.floor(b.max.z/cell);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b)}}
 for(const root of [sea,base])for(const mi of instances(root)){
  const name=mi.node.name||'';if(name==='Seabed'||/glass|water/i.test(mi.material.name))continue;
  if(root===sea&&!/Rock_|Reef_|Plant_|Ruin_|outcrop/i.test(name))continue;
  const a=mi.aabb,c=a.center,h=a.halfExtents;if(Math.max(h.x,h.y,h.z)>110||h.length()<.08)continue;
  register({name,type:root===base?'base':/Rock|outcrop/.test(name)?'rock':/Ruin/.test(name)?'ruin':'coral/vegetation',min:c.clone().sub(h),max:c.clone().add(h)});
 }
 for(const root of kelpRoots){const m=instances(root);if(!m.length)continue;let lo=new pc.Vec3(Infinity,Infinity,Infinity),hi=new pc.Vec3(-Infinity,-Infinity,-Infinity);for(const mi of m){const a=mi.aabb;lo.min(a.center.clone().sub(a.halfExtents));hi.max(a.center.clone().add(a.halfExtents));}const p=root.getPosition();register({name:root.name,type:'kelp stem',min:new pc.Vec3(p.x-.22,lo.y,p.z-.22),max:new pc.Vec3(p.x+.22,hi.y,p.z+.22)})}
 const ground=instances(sea).find(m=>m.node.name==='Seabed');
 if(ground){const p=[],ix=[];ground.mesh.getPositions(p);ground.mesh.getIndices(ix);const world=ground.node.getWorldTransform(),verts=[];for(let i=0;i<p.length;i+=3)verts.push(world.transformPoint(new pc.Vec3(p[i],p[i+1],p[i+2])));for(let i=0;i<ix.length;i+=3){const t=[verts[ix[i]],verts[ix[i+1]],verts[ix[i+2]]];const minx=Math.min(...t.map(v=>v.x)),maxx=Math.max(...t.map(v=>v.x)),minz=Math.min(...t.map(v=>v.z)),maxz=Math.max(...t.map(v=>v.z));for(let x=Math.floor(minx/cell);x<=Math.floor(maxx/cell);x++)for(let z=Math.floor(minz/cell);z<=Math.floor(maxz/cell);z++){const k=x+','+z;if(!triGrid.has(k))triGrid.set(k,[]);triGrid.get(k).push(t)}}}
 function floor(x,z){let top=globalThis.badaTrench?globalThis.badaTrench.floorAt(x,z):-Infinity;if(!Number.isFinite(top))top=-Infinity;for(const [a,b,c]of triGrid.get(key(x,z))||[]){const det=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(det)<1e-9)continue;const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/det,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/det;if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)top=Math.max(top,u*a.y+v*b.y+(1-u-v)*c.y)}return top}
 function candidates(p,r){const set=new Set();for(let x=Math.floor((p.x-r)/cell);x<=Math.floor((p.x+r)/cell);x++)for(let z=Math.floor((p.z-r)/cell);z<=Math.floor((p.z+r)/cell);z++)for(const b of grid.get(x+','+z)||[])set.add(b);return set}
 function overlap(p,r,b){let d=0;for(const k of ['x','y','z']){const v=Math.max(b.min[k]-p[k],0,p[k]-b.max[k]);d+=v*v}return d<r*r}
 const B=globalThis.badaTrench?globalThis.badaTrench.bounds:{x0:-165,x1:165,z0:-155,z1:175};
 function blocked(p,r){if(p.x-r<B.x0+2||p.x+r>B.x1-2||p.z-r<B.z0+2||p.z+r>B.z1-2||p.y+r>34)return true;const f=floor(p.x,p.z);if(!Number.isFinite(f)||p.y-r<f+.06)return true;for(const b of candidates(p,r))if(overlap(p,r,b))return true;return false}

 // ════════════════════════════════════════════════════════════════════════════════════════
 //  Wildlife: free roaming (waypoint steering with obstacle avoidance), schooling fish, body-wave swimming for the
 //  models that have no skeleton (shark, whale), pulsing glow + light for jellies and deep-sea lights, depth-matched
 //  deep-sea habitats, and a shared "talk to a creature" hook (marineLife.nearestTalkable / npcFor).
 // ════════════════════════════════════════════════════════════════════════════════════════
 const SURFACE_Y=42,D2R=Math.PI/180,V=(x,y,z)=>new pc.Vec3(x,y,z);
 const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
 const wrapDeg=a=>((a+540)%360)-180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // measured (animated pose) size/centre of the skinned models; the static ones are measured from their bounds
 // habitat: region + how high above the seabed (above) or absolute y range (y); speed in m/s, turn in deg/s
 const SHALLOW={x:[-120,120],z:[-95,150]},DEEP={x:[-60,150],z:[335,500]};
 const SP={
  fish:{file:'fish_animated.glb',size:1.05,radius:.5,raw:{max:127.1,c:[-23.234,39.656,-22.164]},orient:[0,0,0],label:'물고기',
   speed:1.9,turn:150,pitch:26,roll:22,arrive:2.5,hab:{...SHALLOW,above:[3,18]},school:true,animRate:1},
  jelly:{file:'crystal_jellyfish_leptomedusae.glb',size:2.1,radius:1.2,raw:{max:9.98,c:[.424,-4.173,.5]},orient:[0,0,90],label:'해파리',
   speed:.55,turn:35,pitch:12,roll:0,arrive:3,hab:{...SHALLOW,above:[5,22]},tilt:true,animRate:1,
   glow:{mats:/bell2|canal|bell1|tentacle/i,color:[.55,.95,1],base:1.5,light:{color:[.55,.9,1],range:11,intensity:1.3}}},
  hammer:{file:'happy_shark.glb',size:5.2,radius:2.3,orient:[0,0,0],label:'망치상어',
   speed:2.3,turn:48,pitch:16,roll:14,arrive:7,hab:{...SHALLOW,above:[3,11]},animRate:1},
  leopard:{file:'leopard_shark.glb',size:5.0,radius:2.0,orient:[0,90,0],label:'레오파드상어',
   speed:2.1,turn:50,pitch:14,roll:12,arrive:6,hab:{...SHALLOW,above:[3,12]},animRate:1,
   und:{type:'lateral',head:[0,0,1],disp:[1,0,0],amp:.09,cycles:.8,a0:.15,freq:1.0}},
  otter:{file:'otter_swim.glb',size:3.0,radius:1.3,orient:[8,0,0],label:'해달',
   // the original otter.glb was a single static mesh with no skeleton at all, so it always rendered frozen in
   // its raw modelling pose — arms straight out to the sides, legs hanging down, i.e. exactly a T-pose, which
   // is the "T포즈" the player was seeing (the old `und` body-wave shader bend below only added a tiny wobble
   // on top of that frozen T-pose; it never looked like swimming). otter_swim.glb replaces it with a rigged +
   // hand-animated version: a real sea otter swims mainly by undulating its hind flippers and tail up and down
   // together (a dolphin-style kick) while its front paws stay tucked near its chest, with a gentle whole-body
   // dorsoventral wave through the spine — so the rig/clip tucks the arms in and loops exactly that motion.
   speed:1.2,turn:75,pitch:6,roll:6,arrive:5,hab:{...SHALLOW,above:[2,13]},animRate:1},
  octopus:{file:'octopus.glb',size:1.9,radius:.9,orient:[0,0,0],label:'문어',
   speed:.55,turn:90,pitch:0,roll:0,arrive:1.6,hab:{...SHALLOW,crawl:true},animRate:1},
  starfish:{file:'starfish.glb',size:1.25,radius:.55,orient:[0,0,0],label:'불가사리',
   speed:.14,turn:50,pitch:0,roll:0,arrive:1.2,hab:{...SHALLOW,crawl:true},animRate:1},
  whale:{file:'cute_whale.glb',size:12.5,radius:5.4,orient:[0,0,0],label:'고래',
   speed:1.7,turn:26,pitch:12,roll:7,arrive:12,hab:{...SHALLOW,above:[9,24]},
   und:{type:'vertical',head:[0,0,1],disp:[0,1,0],amp:.07,cycles:.55,a0:.1,freq:.4}},
  butterfly:{file:'deep/clione.glb',size:1.1,radius:.55,raw:{max:.08,c:[0,.011,.0014]},orient:[90,0,0],label:'클리오네',
   flap:{nodes:['Fin_l','Fin_r'],axis:[0,1,0],amp:42,freq:2.6},
   speed:1.0,turn:120,pitch:40,roll:30,arrive:2,hab:{...DEEP,y:[-150,-60]},school:true,animRate:1.1,
   glow:{mats:/./,color:[.5,.7,.95],base:.22,light:null}},
  comb:{file:'deep/comb_jellyfish.glb',size:2.6,radius:1.2,raw:{max:4.5,c:[.397,.005,.911]},orient:[0,180,0],label:'빗해파리',
   speed:.38,turn:30,pitch:20,roll:0,arrive:3,hab:{...DEEP,y:[-250,-130]},tilt:true,animRate:1,
   glow:{mats:/comb|canal/i,color:[.4,.9,1],base:.9,rainbow:true,light:{color:[.4,.9,1],range:16,intensity:1.5}}},
  angler:{file:'deep/baby_angler.glb',size:2.6,radius:1.2,raw:{max:5.39,c:[.248,2.438,.443]},orient:[0,0,0],label:'아기 초롱아귀',
   speed:.55,turn:55,pitch:22,roll:10,arrive:3,hab:{...DEEP,y:[-340,-220]},animRate:1,
   glow:{mats:/Material\.006|EyeGlow/i,color:[.35,1,.95],base:3.2,light:{color:[.45,1,.9],range:30,intensity:3.4}}},
  barreleye:{file:'deep/barreleye.glb',size:1.6,radius:.8,raw:{max:2.8,c:[.007,-.081,.02]},orient:[0,0,0],label:'데메니기스',
   speed:.45,turn:70,pitch:25,roll:8,arrive:2.5,hab:{...DEEP,y:[-400,-300]},animRate:1,
   glow:{mats:/dome/i,color:[.25,.9,.6],base:.5,light:{color:[.4,1,.7],range:10,intensity:.8}}},
  vampire:{file:'deep/squid.glb',size:3.0,radius:1.4,orient:[-90,0,0],label:'오징어',
   speed:.6,turn:45,pitch:20,roll:6,arrive:3,hab:{...DEEP,y:[-410,-320]},animRate:1,
   glow:{mats:/nomatch/,color:[.2,.4,1],base:0,light:{color:[.3,.5,1],range:12,intensity:1.1}}},
  dumbo:{file:'deep/dumbo_octopus.glb',size:3.0,radius:1.5,raw:{max:4.13,c:[.002,.805,.307]},orient:[0,180,0],label:'덤보 문어',
   speed:.7,turn:50,pitch:14,roll:6,arrive:3,hab:{...DEEP,floor:[3.5,9]},animRate:1},
  seapig:{file:'deep/sea_pig.glb',size:2.2,radius:1.0,raw:{max:4.12,c:[0,2.185,-.042]},orient:[0,0,0],label:'바다돼지',
   speed:.28,turn:40,pitch:0,roll:0,arrive:2,hab:{...DEEP,crawl:true},animRate:1},
 };
 // how many, and in what groups
 const SHALLOW_PLAN=[['fish',12,'school'],['fish',9,'school'],['fish',8,'school'],['jelly',6],['hammer',2],['leopard',2],['whale',1],['otter',3],['octopus',4],['starfish',16]];
 const DEEP_PLAN=[['butterfly',9,'school'],['butterfly',7,'school'],['comb',6],['angler',5],['barreleye',5],['vampire',4],['dumbo',5],['seapig',6],['jelly',4]];
 const zones={monterey:{name:'몬터레이 만 · 기지 근처',center:V(55,-3,65)},deep:{name:'마리아나 해구',center:V(40,-250,400)}};

 // ── shader: body wave for models without a skeleton ──
 let transformPatched=null;
 function patchedTransform(){
  if(transformPatched!==null)return transformPatched;
  try{
   const def=pc.ShaderChunks.get(app.graphicsDevice,pc.SHADERLANGUAGE_GLSL).get('transformVS');
   if(!def||!/vec3 localPos = getLocalPosition\(vertexPosition\);/.test(def)){transformPatched=false;return false}
   transformPatched='uniform vec4 uBadaS;uniform vec3 uBadaDisp;uniform vec4 uBadaW;\nvec3 badaBend(vec3 p){float s=clamp(dot(uBadaS.xyz,p)+uBadaS.w,0.0,1.0);float env=uBadaW.w+(1.0-uBadaW.w)*s*s;return p+uBadaDisp*(uBadaW.x*env*sin(6.2831853*uBadaW.y*s-uBadaW.z));}\n'+
    def.replace('vec3 localPos = getLocalPosition(vertexPosition);','vec3 localPos = badaBend(getLocalPosition(vertexPosition));');
  }catch(e){transformPatched=false}
  return transformPatched;
 }
 const assets={},templates={};
 async function loadKind(k){if(assets[k])return assets[k];const sp=SP[k];return assets[k]=await load('assets/marine/'+sp.file,'container')}
 // shared, tuned materials per species (authored texture and colours kept; glow parts get an emissive tint)
 function templateFor(k,asset,meshes){
  if(templates[k])return templates[k];const sp=SP[k],list=[];
  const cache=new Map();
  for(const mi of meshes){
   let m=cache.get(mi.material);
   if(!m){m=mi.material.clone();m.metalness=0;m.metalnessMap=null;m.useMetalness=true;m.glossInvert=false;m.gloss=.08;m.glossMap=null;m.specularMap=null;m.specular=new pc.Color(.025,.03,.035);m.reflectivity=.025;m.clearCoat=0;m.clearCoatGlossiness=0;m.bumpiness=.1;m.useFog=true;
    const g=sp.glow;m.__glow=false;
    if(g&&g.mats.test(m.name)){m.emissive=new pc.Color(...g.color);m.emissiveIntensity=g.base;m.__glow=true;m.__base=g.base}
    else if(m.useLighting!==false){m.emissiveIntensity=0;m.emissiveMap=null}   // unlit models take their colour from the emissive map: leave it
    if(k==='vampire'){m.opacity=1;m.blendType=pc.BLEND_NONE;m.depthWrite=true;m.cull=pc.CULLFACE_NONE}
    if(sp.und){const chunk=patchedTransform();if(chunk)m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('transformVS',chunk)}
    m.update();cache.set(mi.material,m);if(m.__glow)list.push(m)}
  }
  return templates[k]={cache,glowMats:list};
 }
 const actors=[],audit=[],schools=[],fq1=new pc.Quat(),fq2=new pc.Quat();
 function floorY(x,z){const f=floor(x,z);return Number.isFinite(f)?f:-Infinity}
 // random point inside a species' habitat (null if none found)
 function habitatPoint(sp,r,terr){
  const h=sp.hab;
  for(let i=0;i<40;i++){
   const x=terr?Math.min(h.x[1],Math.max(h.x[0],terr.c.x+rand(-terr.r,terr.r))):rand(h.x[0],h.x[1]),z=terr?Math.min(h.z[1],Math.max(h.z[0],terr.c.z+rand(-terr.r,terr.r))):rand(h.z[0],h.z[1]),f=floorY(x,z);if(!Number.isFinite(f))continue;
   if(h.crawl&&h.x===SHALLOW.x&&f>-9)continue;   // crawlers live on the sea floor, never on the island / surface
   let y;
   if(h.crawl)y=f+r*.35;else if(h.floor)y=f+rand(h.floor[0],h.floor[1]);
   else if(h.above)y=Math.min(f+rand(h.above[0],h.above[1]),30);
   else y=Math.max(terr&&terr.yr?rand(terr.yr[0],terr.yr[1]):rand(h.y[0],h.y[1]),f+r+3);
   const p=V(x,y,z);if(h.crawl||!blocked(p,r+.3))return p;
  }
  return null;
 }
 function freeSpot(sp,r,spread){const c=habitatPoint(sp,r);return c}
 async function spawn(k,count,mode,zone,terr){
  const sp=SP[k],asset=await loadKind(k),group=[];
  const home=mode==='school'?habitatPoint(sp,sp.radius+2,terr):null;
  const sch=mode==='school'&&home?{leader:null,members:[],home,terr}:null;
  if(sch)schools.push(sch);
  for(let n=0;n<count;n++){
   const model=asset.resource.instantiateRenderEntity();model.setPosition(0,0,0);app.root.addChild(model);
   const meshes=instances(model);
   // model-space bounds / centre for the static models; measured values for the skinned ones
   let lo=V(1e9,1e9,1e9),hi=V(-1e9,-1e9,-1e9);for(const mi of meshes){const a=mi.aabb;lo.min(a.center.clone().sub(a.halfExtents));hi.max(a.center.clone().add(a.halfExtents))}
   const ext=hi.clone().sub(lo),center=sp.raw?V(...sp.raw.c):lo.clone().add(hi).mulScalar(.5),rawMax=sp.raw?sp.raw.max:Math.max(ext.x,ext.y,ext.z),scale=sp.size/rawMax;
   const root=new pc.Entity('Marine '+k+' '+actors.length),orient=new pc.Entity('Orient'),scaled=new pc.Entity('Size'),off=new pc.Entity('Centre');
   app.root.addChild(root);root.addChild(orient);orient.addChild(scaled);scaled.addChild(off);
   orient.setLocalEulerAngles(...sp.orient);scaled.setLocalScale(scale,scale,scale);
   // body-wave parameters in each mesh's local space
   let undParams=null;
   if(sp.und&&patchedTransform()){
    const u=sp.und,head=V(...u.head),tail=head.clone().mulScalar(-1),disp=V(...u.disp);
    const L=Math.abs(ext.x*tail.x)+Math.abs(ext.y*tail.y)+Math.abs(ext.z*tail.z),s0=center.dot(tail)-L/2;
    undParams={u,L,scale,list:[]};
    for(const mi of meshes){
     const M=mi.node.getWorldTransform(),d=M.data,inv=M.clone().invert();
     const row=[d[0]*tail.x+d[1]*tail.y+d[2]*tail.z,d[4]*tail.x+d[5]*tail.y+d[6]*tail.z,d[8]*tail.x+d[9]*tail.y+d[10]*tail.z];
     const w=(d[12]*tail.x+d[13]*tail.y+d[14]*tail.z-s0)/L,dl=inv.transformVector(disp,new pc.Vec3());
     mi.setParameter('uBadaS',[row[0]/L,row[1]/L,row[2]/L,w]);mi.setParameter('uBadaDisp',[dl.x,dl.y,dl.z]);
     undParams.list.push(mi);
    }
   }
   if(sp.raw)off.setLocalPosition(-center.x,-center.y,-center.z);else off.setLocalPosition(-center.x,-center.y,-center.z);
   model.reparent(off);
   const tpl=templateFor(k,asset,meshes);
   for(const mi of meshes){mi.material=tpl.cache.get(mi.material)||mi.material;mi.castShadow=false;mi.receiveShadow=true}
   const clip=asset.resource.animations?.[0];
   if(clip){model.addComponent('anim',{activate:true});model.anim.assignAnimation('NativeSwim',clip.resource||clip);model.anim.baseLayer.play('NativeSwim');model.anim.baseLayer.activeStateCurrentTime=Math.random()*2}
   let flap=null;
   if(sp.flap){const list=sp.flap.nodes.map(nm=>model.findByName(nm)).filter(Boolean);if(list.length)flap={list:list.map(n=>({n,base:n.getLocalRotation().clone()})),axis:V(...sp.flap.axis),ph:rand(0,6.28)}}
   const p=(sch&&n>0)?sch.home.clone().add(V(rand(-2.5,2.5),rand(-1,1),rand(-2.5,2.5))):habitatPoint(sp,sp.radius+.2,terr);
   if(!p||(!sp.hab.crawl&&blocked(p,sp.radius))){root.destroy();audit.push({kind:k,status:'skipped: no free spot'});continue}
   root.setPosition(p);
   const a={kind:k,sp,zone,terr:mode==='school'?null:terr||null,root,model,pos:p.clone(),yaw:rand(-180,180),pitch:0,roll:0,v:sp.speed*.5,goal:null,goalT:0,radius:sp.radius,
    hold:false,faceTarget:null,flap,phase:rand(0,6.28),undPhase:rand(0,6.28),und:undParams,school:sch,offset:sch?V(rand(-1.8,1.8),rand(-.8,.8),-Math.abs(rand(.4,3.4))):null,
    speedMul:rand(.85,1.15),glowMats:tpl.glowMats,light:null,tick:Math.random(),enabledNow:true,animOn:true,label:sp.label,talk:null};
   if(sch){if(!sch.leader)sch.leader=a;else sch.members.push(a)}
   if(sp.glow&&sp.glow.light){const L=sp.glow.light,e=new pc.Entity('Glow');e.addComponent('light',{type:'omni',color:new pc.Color(...L.color),intensity:L.intensity,range:L.range,castShadows:false});e.enabled=false;root.addChild(e);a.light=e;a.lightBase=L.intensity}
   actors.push(a);group.push(a);
  }
  audit.push({kind:k,zone,count:group.length});
  return group;
 }
 // ── movement ──
 const tmpC=new pc.Vec3(),tmpV=new pc.Vec3(),tmpQ=new pc.Quat(),qy=new pc.Quat(),qx=new pc.Quat(),qz=new pc.Quat();
 const fwdOf=(yaw,pitch,out)=>{const cy=Math.cos(pitch*D2R);return out.set(Math.sin(yaw*D2R)*cy,Math.sin(pitch*D2R),Math.cos(yaw*D2R)*cy)};
 let psCache=null,psFrame=-1,psNodes=null,frameNo=0,bigs=[];
 function playerSpheres(){                                   // nodes are looked up once; positions are re-read at most once per frame
  if(psCache&&psFrame===frameNo)return psCache;
  if(!psNodes){psNodes=[];for(const [name,r]of [['Head',.55],['Hips',.42],['LeftFoot',.23],['RightFoot',.23]]){const n=player.findByName('mixamorig:'+name);if(n)psNodes.push({n,r})}}
  psCache=psNodes.length?psNodes.map(o=>({p:o.n.getPosition().clone(),r:o.r})):[{p:player.getPosition().clone(),r:.75}];psFrame=frameNo;return psCache}
 function clearAt(a,p){
  if(a.sp.hab.crawl){if(a.zone!=='deep'&&floorY(p.x,p.z)>-9)return false;tmpC.copy(p);tmpC.y+=a.radius*1.3;if(blocked(tmpC,a.radius*.8))return false}
  else if(blocked(p,a.radius))return false;
  const ps=playerSpheres();for(const s of ps)if(p.distance(s.p)<s.r+a.radius+.15)return false;
  for(const b of bigs){if(b===a||!b.root.enabled)continue;if(a.school&&b.school===a.school)continue;if(p.distance(b.pos)<a.radius+b.radius+.1)return false}   // only large animals are avoided; small fish ignore each other
  return true;
 }
 function pickGoal(a){
  const sp=a.sp;
  if(a.school&&a.school.leader!==a&&a.school.leader){a.goal=null;return}
  const origin=a.school?a.school.home:null;
  for(let i=0;i<12;i++){
   const tr=a.terr||(a.school&&a.school.terr)||null,p=habitatPoint(sp,a.radius+.3,tr);if(!p)continue;
   // prefer goals roughly ahead, and not through terrain
   const d=p.clone().sub(a.pos);if(d.length()<sp.arrive*2.2)continue;
   let ok=true;for(let j=1;j<=6;j++){if(!a.sp.hab.crawl&&blocked(a.pos.clone().lerp(a.pos,p,j/6),a.radius*.8)){ok=false;break}}
   if(!ok)continue;
   a.goal=p;a.goalT=rand(10,26);return;
  }
  a.goal=a.pos.clone().add(fwdOf(a.yaw+rand(-90,90),0,new pc.Vec3()).mulScalar(rand(6,14)));a.goalT=6;
 }
 function stepActor(a,dt,t){
  const sp=a.sp,pp=player.getPosition();
  let goal=a.goal,spd=sp.speed*a.speedMul;
  if(a.hold){                                                   // talking: stop and face the player, keep swimming in place
   a.v+=(0-a.v)*(1-Math.exp(-3.2*dt));
   if(a.faceTarget){const dx=a.faceTarget.x-a.pos.x,dz=a.faceTarget.z-a.pos.z,dy=a.faceTarget.y-a.pos.y;
    const wy=Math.atan2(dx,dz)/D2R,wp=sp.pitch?clamp(Math.atan2(dy,Math.hypot(dx,dz))/D2R,-sp.pitch,sp.pitch):0;
    a.yaw+=clamp(wrapDeg(wy-a.yaw),-sp.turn*1.4*dt,sp.turn*1.4*dt);a.pitch+=clamp(wp-a.pitch,-40*dt,40*dt);a.roll+=(0-a.roll)*(1-Math.exp(-3*dt))}
   return;
  }
  // choose the point to head for
  const lead=a.school&&a.school.leader!==a?a.school.leader:null;
  if(lead){
   fwdOf(lead.yaw,0,tmpV);const right=V(Math.cos(lead.yaw*D2R),0,-Math.sin(lead.yaw*D2R));
   goal=lead.pos.clone().add(right.mulScalar(a.offset.x)).add(V(0,a.offset.y,0)).add(tmpV.clone().mulScalar(a.offset.z*1.0));
   const dist=a.pos.distance(goal);spd=Math.max(.2,lead.v)+Math.min(dist*1.1,sp.speed*.9);
  }else{
   a.goalT-=dt;if(!goal||a.pos.distance(goal)<sp.arrive||a.goalT<=0){pickGoal(a);goal=a.goal}
   // startle: small animals scatter a little when the player rushes at them
   if(sp.school&&pp.distance(a.pos)<4.5){const away=a.pos.clone().sub(pp).normalize().mulScalar(10).add(a.pos);goal=a.goal=away;a.goalT=2.5;spd*=1.7}
  }
  if(!goal)return;
  const d=goal.clone().sub(a.pos),hd=Math.hypot(d.x,d.z);
  const wy=Math.atan2(d.x,d.z)/D2R,wp=sp.pitch?clamp(Math.atan2(d.y,Math.max(.01,hd))/D2R,-sp.pitch,sp.pitch):0;
  // while actively dodging a wall/terrain/another animal the turn rate is boosted (banks into the new heading
  // like a real swimmer would, instead of the lazy cruise turn) so the curve-away finishes in a beat or two
  a.avoidT=Math.max(0,(a.avoidT||0)-dt);
  const dyaw=wrapDeg(wy-a.yaw),turnMax=sp.turn*(lead?2.4:a.avoidT>0?2.1:1)*dt;
  const applied=clamp(dyaw,-turnMax,turnMax);a.yaw+=applied;
  a.pitch+=clamp(wp-a.pitch,-40*dt,40*dt);
  const rollWant=sp.roll?clamp(-applied/Math.max(dt,.001)*.22,-sp.roll,sp.roll):0;a.roll+=(rollWant-a.roll)*(1-Math.exp(-4*dt));
  // speed: slow down for tight turns, vary a little so the motion is not mechanical
  const align=Math.max(.35,Math.cos(clamp(dyaw,-80,80)*D2R));
  const target=spd*align*(1+.18*Math.sin(t*.9+a.phase));
  a.v+=(target-a.v)*(1-Math.exp(-2.2*dt));
  // walk forward; steer around terrain / others
  fwdOf(a.yaw,sp.hab.crawl?0:a.pitch,tmpV);
  let step=a.v*dt,next=a.pos.clone().add(tmpV.clone().mulScalar(step));
  if(sp.hab.crawl){next.y=floorY(next.x,next.z)+a.radius*.35}
  const look=a.pos.clone().add(tmpV.clone().mulScalar(Math.max(a.radius*1.6,a.v*.9+a.radius)));
  if(!clearAt(a,look)||!clearAt(a,next)){
   let avoided=false;
   for(const off of [35,-35,70,-70,110,-110,160]){const y2=a.yaw+off,dir=fwdOf(y2,0,new pc.Vec3()),L=Math.max(a.radius*1.6,a.v*.9+a.radius),probe=a.pos.clone().add(dir.clone().mulScalar(L));
    if(clearAt(a,probe)){a.goal=a.pos.clone().add(dir.mulScalar(L*4+4));a.goalT=4;avoided=true;a.avoidT=1.1;break}}
   // keep gliding (slower) along the heading that's already swinging toward the clear direction, instead of
   // freezing in place and pivoting on the spot — a stopped-dead turn reads as robotic, a slow curve reads as natural
   const glideStep=a.v*.4*dt,glideNext=a.pos.clone().add(tmpV.clone().mulScalar(glideStep));
   if(avoided&&clearAt(a,glideNext)){a.v*=.7;step=glideStep;next=glideNext}
   else if(!clearAt(a,next)){a.v*=.5;step=0;next=a.pos.clone();if(!avoided)a.goal=null}
  }
  if(step>0)a.pos.copy(next);
 }
 function applyTransform(a,t){
  const bob=a.sp.hab.crawl?0:Math.sin(t*1.1+a.phase)*a.radius*.05;
  a.root.setPosition(a.pos.x,a.pos.y+bob,a.pos.z);
  qy.setFromEulerAngles(0,a.yaw,0);qx.setFromEulerAngles(-a.pitch,0,0);qz.setFromEulerAngles(0,0,a.roll);
  tmpQ.copy(qy).mul(qx).mul(qz);
  if(a.sp.tilt){qx.setFromEulerAngles(Math.sin(t*.5+a.phase)*6,0,Math.cos(t*.4+a.phase)*5);tmpQ.copy(qy).mul(qx)}   // drifting jellies: upright, gentle sway
  a.root.setRotation(tmpQ);
 }
 const lightsActive=[];
 let time=0,glowClock=0,rainbow=0;
 function update(dt){
  dt=Math.min(dt,.05);time+=dt;frameNo++;const pp=player.getPosition();if(!bigs.length||bigs.length>actors.length)bigs=actors.filter(a=>a.radius>=1);else if(bigs.length&&frameNo%120===0)bigs=actors.filter(a=>a.radius>=1);
  let ai=0;for(const a of actors){a.idx=ai++;
   const dist=a.pos.distance(pp);
   const small=a.radius<1.5,vis=dist<(small?85:170),animOn=dist<(small?42:75);
   if(vis!==a.root.enabled)a.root.enabled=vis;
   if(!vis)continue;
   if(a.model.anim&&a.animOn!==animOn){a.model.anim.enabled=animOn;a.animOn=animOn}
   if(dist<230){if(dist<45||((frameNo+a.idx)&1)===0)stepActor(a,dist<45?dt:dt*2,time)}   // far animals think every other frame
   applyTransform(a,time);
   // swimming animation: tail-beat / pulse rate follows the speed (and keeps going while talking)
   const sp=a.sp,rel=clamp(a.v/Math.max(.1,sp.speed),0,1.6);
   if(a.model.anim&&animOn)a.model.anim.speed=(a.hold?.8:.55+.65*rel)*(sp.animRate||1);
   if(a.flap&&animOn){const F=sp.flap;a.flap.ph+=dt*6.2831853*F.freq*(a.hold?.8:.6+.8*rel);const ang=F.amp*Math.sin(a.flap.ph);
    for(const f of a.flap.list){fq1.setFromAxisAngle(a.flap.axis,ang);f.n.setLocalRotation(fq2.copy(f.base).mul(fq1))}}
   if(a.und&&animOn){const u=a.und.u;a.undPhase+=dt*6.2831853*u.freq*(a.hold?.7:.5+.7*rel);
    const amp=u.amp*sp.size/a.und.scale*(a.hold?.7:.55+.5*rel);
    for(const mi of a.und.list)mi.setParameter('uBadaW',[amp,u.cycles,a.undPhase,u.a0])}
  }
  // glow: soft pulse; only the nearest few lights are switched on (they are the expensive part)
  glowClock+=dt;rainbow+=dt*.35;
  for(const k of Object.keys(templates)){const g=SP[k].glow;if(!g)continue;const T=templates[k];
   for(const m of T.glowMats){const pulse=.78+.22*Math.sin(time*(k==='angler'?1.6:.9)+(k.length));
    m.emissiveIntensity=m.__base*pulse*(zoneDeep(pp)?1:.9);
    if(g.rainbow){m.emissive.fromString?0:0;const h=(rainbow%1);const c=hsv(h,.55,1);m.emissive.set(c[0],c[1],c[2])}}}
  if(glowClock>.3){glowClock=0;const cand=actors.filter(a=>a.light&&a.root.enabled).map(a=>({a,d:a.pos.distance(pp)})).sort((x,y)=>x.d-y.d);
   cand.forEach((c,i)=>{const on=i<4&&c.d<42;if(c.a.light.enabled!==on)c.a.light.enabled=on})}
  for(const a of actors)if(a.light&&a.light.enabled){const L=a.sp.glow.light;a.light.light.intensity=L.intensity*(.75+.25*Math.sin(time*(a.kind==='angler'?1.7:1)+a.phase))*(zoneDeep(pp)?1:.8)}
  if(info)info.textContent='해양 생물 · '+actors.length+'마리';
 }
 const zoneDeep=p=>p.y<-60;
 function hsv(h,s,v){const i=Math.floor(h*6),f=h*6-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6]}

 // ── player collision against creatures / terrain (used by the swim controller) ──
 function movePlayer(delta){psFrame=-1;const points=playerSpheres(),origin=player.getPosition().clone(),position=origin.clone(),steps=Math.max(1,Math.ceil(delta.length()/.18)),step=delta.clone().mulScalar(1/steps);let hits=0;
  for(let i=0;i<steps;i++)for(const axis of ['x','z','y']){if(!step[axis])continue;const target=position.clone();target[axis]+=step[axis];const shift=target.clone().sub(origin);let collision=points.some(s=>blocked(s.p.clone().add(shift),s.r));if(!collision)for(const a of actors){if(!a.root.enabled)continue;if(points.some(s=>s.p.clone().add(shift).distance(a.pos)<s.r+a.radius*.8)){collision=true;break}}
   if(!collision)position.copy(target);else hits++;
  }player.setPosition(position);stats.hits+=hits;return {moved:position.clone().sub(origin).length(),hits};}
 function freePoint(target,r=.9){for(let lift=0;lift<12;lift+=1)for(let j=0;j<24;j++){const radius=Math.floor(j/8)*2,ang=j*Math.PI/4,p=target.clone().add(new pc.Vec3(Math.cos(ang)*radius,lift,Math.sin(ang)*radius));if(!blocked(p,r)&&actors.every(a=>a.pos.distance(p)>a.radius+r))return p}return null}

 // ── "talk to a creature": same hooks for every species (dialogue.js / talk_ui.js do the rest) ──
 // Fill globalThis.badaCreatureTalk[kind] = { lines:[{text,emotion?}], name? } later; until then a placeholder line is used.
 globalThis.badaCreatureTalk=globalThis.badaCreatureTalk||{};
 const placeholder=[{text:'...'}];
 // returns a FRESH array every call: dialogue.js splices the chosen reply straight into this array
 // (st.lines), so handing out the same shared array twice would make every re-conversation start
 // from whatever the previous conversation had already spliced into it.
 function linesFor(a){
  const t=globalThis.badaCreatureTalk[a.kind];if(!t)return placeholder.slice();
  const zoned=a.zone==='deep'?t.deep:t.shallow;
  const src=(zoned||t).lines;
  return src&&src.length?src.slice():placeholder.slice();
 }
 function headPoint(a){return V(a.pos.x,a.pos.y+a.radius*.62+.55,a.pos.z)}
 // nearest creature in talking range (with hysteresis through `current`), in front of the camera
 function nearestTalkable(current,near=1,far=1.25){
  const pp=player.getPosition();let best=null,bd=1e9;
  const cf=camera.forward;
  for(const a of actors){if(!a.root.enabled||a.hold||a.school||a.kind==='fish'||a.kind==='butterfly')continue;      // schooling fish are far too many to talk to
   const d=a.pos.distance(pp)-a.radius,lim=(5+Math.min(a.radius,3))*(a===current?far:near);
   if(d>lim)continue;
   const to=a.pos.clone().sub(camera.getPosition());if(to.dot(cf)<=0)continue;
   if(d<bd){bd=d;best=a}}
  return best;
 }
 function npcFor(a){
  return {isCreature:true,actor:a,radius:a.radius,sep:Math.max(5.2,a.radius+3.6),headroom:a.radius*.4+1.2,
   position:()=>a.pos.clone(),
   bounds:()=>[a.pos.y-a.radius*.55,a.pos.y+a.radius*.55],
   setHold(on){a.hold=!!on;if(!on)a.faceTarget=null;if(!on){a.goal=null}},
   faceToward(x,z){const py=player.getPosition().y;a.faceTarget=V(x,py+.4,z)},
   setEmotion(){},
   headPoint:()=>headPoint(a),lines:()=>linesFor(a),label:a.label};
 }

 let info=null;
 function review(zone){const group=actors.filter(a=>a.zone===(zone==='deep'?'deep':'monterey'));if(!group.length)return;const t=group[0].pos.clone();const p=freePoint(t.clone().add(V(-3,0,6)),1.1);if(p)player.setPosition(p)}

 const ui=document.createElement('div');ui.style.cssText='position:fixed;right:18px;bottom:18px;z-index:8;padding:12px;border-radius:16px;background:#102d40b8;color:#e4f3f3;font:13px system-ui;backdrop-filter:blur(8px)';ui.innerHTML='<div id="marine-zone-info" style="margin-bottom:8px"></div><div style="display:flex;gap:6px"></div><small>WASD 이동 · Space 상승 · Ctrl 하강</small>';if(new URLSearchParams(location.search).get('lifePanel')!=='1')ui.style.display='none';document.body.appendChild(ui);info=ui.firstElementChild;for(const [k,z]of Object.entries(zones)){const b=document.createElement('button');b.textContent=z.name;b.style.cssText='border:1px solid #adcdd044;background:#274755;color:white;border-radius:8px;padding:7px;cursor:pointer';b.onclick=()=>review(k);ui.children[1].appendChild(b)}if(new URLSearchParams(location.search).has('capture'))ui.style.display='none';

 // ── populate: the shallow shelf now, the deep trench lazily (only when the player goes down / spawns there) ──
 const initial=freePoint(player.getPosition(),1.1);if(initial)player.setPosition(initial);
 // fetch every shallow species' GLB in parallel first (they were being awaited one at a time, so the network/parse
 // time for ~8 separate files added up back to back); spawn() below then hits the already-warm asset cache instantly
 await Promise.all([...new Set(SHALLOW_PLAN.map(([k])=>k))].map(k=>loadKind(k).catch(()=>null)));
 for(const [k,n,mode] of SHALLOW_PLAN)await spawn(k,n,mode,'monterey');
 // dense local life: a territory grid over the whole shelf, plus extra groups right around the arrival point
 {const sp0=player.getPosition().clone(),cellS=44,H=SP.fish.hab;let ci=0;
  const cells=[];for(let x=H.x[0]+22;x<H.x[1];x+=cellS)for(let z=H.z[0]+22;z<H.z[1];z+=cellS)cells.push({c:V(x,0,z),r:cellS*.6});
  cells.push({c:V(sp0.x,0,sp0.z),r:16},{c:V(sp0.x+18,0,sp0.z-14),r:16},{c:V(sp0.x-16,0,sp0.z+16),r:16});
  for(const t of cells){await spawn('fish',5+(ci%4),'school','monterey',t);if(ci%2===0)await spawn('fish',4,'school','monterey',t);if(ci%3===0)await spawn('jelly',1+(ci%2),null,'monterey',t);ci++}
  await spawn('jelly',2,null,'monterey',{c:sp0,r:20});await spawn('fish',7,'school','monterey',{c:sp0,r:14});
  // a pod right around the arrival point, so the big animals are always there together: hammerhead + leopard shark + whale + octopus + starfish
  await spawn('hammer',1,null,'monterey',{c:sp0,r:36});await spawn('leopard',1,null,'monterey',{c:sp0,r:36});await spawn('whale',1,null,'monterey',{c:sp0,r:46});await spawn('otter',1,null,'monterey',{c:sp0,r:30});
  await spawn('octopus',2,null,'monterey',{c:sp0,r:20});await spawn('starfish',8,null,'monterey',{c:sp0,r:24})}
 let deepState=new URLSearchParams(location.search).get('spawn')==='deep'?'loading':'idle';
 async function ensureDeep(){
  if(deepState==='done'||deepState==='busy')return;deepState='busy';
  for(const [k,n,mode] of DEEP_PLAN){await spawn(k,n,mode,'deep');await new Promise(r=>setTimeout(r,0))}
  // crowded hot spot around the deep arrival point (x 45, y −350, z 380)
  {const T=(r)=>({c:V(45,0,380),r,yr:[-385,-325]});
   for(const [k,n,mode,r] of [['comb',5,null,26],['angler',4,null,26],['butterfly',9,'school',20],['butterfly',7,'school',24],['barreleye',3,null,26],['comb',3,null,16],['angler',2,null,16],['dumbo',4,null,30],['seapig',5,null,30],['vampire',2,null,30],['jelly',5,null,32]]){await spawn(k,n,mode,'deep',T(r));await new Promise(r=>setTimeout(r,0))}}
  deepState='done';
 }
 if(deepState==='loading')await ensureDeep();
 let deepCheck=0;
 app.on('update',dt=>{update(dt);deepCheck+=dt;if(deepCheck>1){deepCheck=0;if(deepState==='idle'&&player.getPosition().y<-55)ensureDeep()}});
 const validate=()=>({obstacles:boxes.length,categories:boxes.reduce((r,b)=>(r[b.type]=(r[b.type]||0)+1,r),{}),terrainCells:triGrid.size,actors:actors.length,kinds:actors.reduce((r,a)=>(r[a.kind]=(r[a.kind]||0)+1,r),{}),stats,audit});
 canvas.dataset.marineLife=JSON.stringify(validate());
 return {actors,audit,zones,movePlayer,review,blocked,floor,boxes,playerSpheres,validate,stats,nearestTalkable,npcFor,headPoint,ensureDeep,SP};
};
