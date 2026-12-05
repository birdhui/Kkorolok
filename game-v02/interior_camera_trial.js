// Footstep sound: the supplied cartoon-walk recording (leading part cut away) is stored as ui/audio/steps.mp3; every footfall plays one of its
// five single steps at a slightly different pitch / level. Only used on the base floor (this file is the base-interior controller).
globalThis.badaStepSfx=(()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return()=>{};
 let ctx=null,buf=null,last=-1;const OFF=[.22,.67,1.15,1.62,2.12],LEN=.3,VOL=.5;
 function build(){if(ctx)return;ctx=new AC();fetch('ui/audio/steps.mp3').then(r=>r.arrayBuffer()).then(ab=>new Promise((a,b)=>ctx.decodeAudioData(ab,a,b))).then(b=>{buf=b}).catch(()=>{})}
 const wake=()=>{build();if(ctx.state==='suspended')ctx.resume().catch(()=>{})};
 for(const ev of['pointerdown','keydown','touchend'])addEventListener(ev,wake,{passive:true,capture:true});
 return function(run){if(!ctx||ctx.state!=='running'||!buf)return;let i;do{i=Math.floor(Math.random()*OFF.length)}while(i===last);last=i;
  const t=ctx.currentTime,src=ctx.createBufferSource(),g=ctx.createGain(),rate=(run>.5?1.12:1)*(.95+Math.random()*.1),len=LEN/rate;
  src.buffer=buf;src.playbackRate.value=rate;const v=VOL*(.85+Math.random()*.3);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.setValueAtTime(v,t+len-.08);g.gain.linearRampToValueAtTime(0,t+len);
  src.connect(g).connect(ctx.destination);src.start(t,OFF[i],LEN)}})();
// Separate interior trial: enter a tunnel, load the next room, emerge there.
// The corridor interior is never traversed or simulated.
globalThis.createBadaInteriorCameraTrial=async function({app,pc,player,camera,base,canvas,load}){
  const rooms={
    bedroom:{label:'내 방',x:-85.66,y:42.95,floorY:43.132,z:-15.61,radius:20.5,camR:15.2},
    hall:{label:'메인홀',x:-5.02,y:41.85,floorY:42.088,z:-.96,radius:24.5,camR:26.6},
    lab:{label:'연구실',x:78.31,y:41.86,floorY:42.047,z:-15.59,radius:20.5,camR:15.2}
  };
  const portals={
    bedroom:{from:'hall',to:'bedroom',entry:[-27.02,2.74],exit:[-69.49,-7.71],dir:-1,u:[-.971,-.239],label:'내 방 가기',backLabel:'메인홀 가기'},
    lab:{from:'hall',to:'lab',entry:[16.98,2.74],exit:[61.85,-8.3],dir:1,u:[.971,-.239],label:'연구실 가기',backLabel:'메인홀 가기'}
  };
  const overlay=document.createElement('div');overlay.className='interior-loading-slot';
  overlay.setAttribute('aria-label','이동 중');document.body.appendChild(overlay);
  document.body.classList.add('interior-mode');
  // Preserve each original dome, cutting just a camera-facing wedge from
  // its roof geometry so the existing glass and ribs frame the room.
  const domeRoom={MH:rooms.hall,BR:rooms.bedroom,OL:rooms.lab};
  base.forEach(e=>{
    const match=/^(MH|BR|OL)_Dome(?:Glass|Frame)$/.exec(e.name);
    if(!match||!e.render||!globalThis.badaDomeWedge)return;   // the follow camera is inside the dome, so the full glass dome stays
    const r=domeRoom[match[1]],kept=[],side=match[1]==='BR'?-1:1,cutX=match[1]==='MH'?0:.385*side,cutZ=match[1]==='MH'?1:.923;
    for(const mi of e.render.meshInstances){
      const positions=[],normals=[],uvs=[],indices=[];
      mi.mesh.getPositions(positions);mi.mesh.getNormals(normals);
      mi.mesh.getUvs(0,uvs);mi.mesh.getIndices(indices);
      if(!positions.length||!indices.length){kept.push(mi);continue}
      const filtered=[],transform=mi.node.getWorldTransform();
      for(let i=0;i<indices.length;i+=3){
        let dx=0,dz=0,dy=0;
        for(let j=0;j<3;j++){
          const k=indices[i+j]*3,p=transform.transformPoint(new pc.Vec3(positions[k],positions[k+1],positions[k+2]));
          dx+=p.x-r.x;dz+=p.z-r.z;dy+=p.y-r.y;
        }
        // Remove the near upper quadrant, retaining the rear roof and sides.
        if((dx*cutX+dz*cutZ)/3>r.radius*.30&&dy/3>r.radius*.12)continue;
        filtered.push(indices[i],indices[i+1],indices[i+2]);
      }
      const mesh=new pc.Mesh(app.graphicsDevice);
      mesh.setPositions(positions);if(normals.length)mesh.setNormals(normals);
      if(uvs.length)mesh.setUvs(0,uvs);mesh.setIndices(filtered);mesh.update();
      kept.push(new pc.MeshInstance(mesh,mi.material,mi.node));
    }
    e.render.meshInstances=kept;
  });
  for(const name of ['main hall warm fill','bedroom warm fill','observatory warm fill']){
    const lamp=app.root.findByName(name);
    if(lamp?.light){lamp.light.color=new pc.Color(.98,.97,.95);lamp.light.intensity=name==='observatory warm fill'?1.38:1.50;lamp.light.affectSpecularity=false}
  }
  app.root.find(e=>e.light&&/trim indirect fill/.test(e.name)).forEach(e=>{
    e.light.color=new pc.Color(.90,.96,1);e.light.intensity=.20;e.light.affectSpecularity=false;
  });
  const palette={
    'MH_InteriorFloor':[.81,.85,.84],'BR_InteriorFloor':[.84,.86,.83],'OL_InteriorFloor':[.80,.85,.85],
    'Modern Curved Boucle Sofa':[.68,.79,.82],'Modern Curved Boucle Sofa.001':[.68,.79,.82],
    'Tectra 2 Coffee Table':[.69,.79,.80],
    'bed':[.71,.81,.85],'piping':[.76,.84,.87],'wood frame':[.72,.77,.76],
    'mattres':[.73,.83,.87],'blanket':[.73,.83,.87],'pillow':[.84,.89,.90],
    'Ply Round Area Rug':[.72,.82,.84],'Round embossed flower carpet':[.72,.83,.85],
    'OL_CurvedDesk':[.69,.79,.82],'Circle.004':[.79,.86,.86],
    'CHAIRS 2.001':[.69,.80,.83],'CHAIRS 2.002':[.69,.80,.83],'CHAIRS 2.005':[.69,.80,.83],
    'body':[.79,.85,.87],'Cube.002':[.73,.82,.83],
    'vgtZ4006':[.47,.63,.53],'vgtZ4003':[.68,.77,.75],
    'House Plant Dracaena Lemon Lime':[.48,.63,.50],
    'Indoor Table  Plant':[.46,.61,.51],
    'Cube.019':[.69,.78,.79],'Circle.002':[.76,.83,.82],'Circle.003':[.69,.78,.79]
  };
  base.forEach(e=>{if(!e.render)return;const color=palette[e.name];
    const ring=/^(MH|BR|OL)_FloorLight_Ring$/.test(e.name),frame=/^(MH|BR|OL)_DomeFrame$/.test(e.name);
    if(!color&&!ring&&!frame)return;
    for(const mi of e.render.meshInstances){if(mi.material.blendType!==pc.BLEND_NONE)continue;
      const m=mi.material.clone();m.name='Interior storybook '+e.name;
      if(color){m.diffuseMap=null;m.diffuse=new pc.Color(...color);m.normalMap=null;m.bumpiness=0}
      if(/^(?:bed|piping|wood frame|mattres|blanket|pillow)$/.test(e.name)){
        m.opacityMap=null;m.opacity=1;m.alphaTest=0;m.blendType=pc.BLEND_NONE;m.depthWrite=true;
      }
      if(frame){m.diffuse=new pc.Color(.68,.78,.82);m.emissive=new pc.Color(.26,.34,.38);m.emissiveIntensity=.14}
      if(ring){m.diffuse=new pc.Color(.70,.82,.86);m.emissive=new pc.Color(.70,.82,.86);m.emissiveIntensity=.30}
      else if(!frame){m.emissiveMap=null;m.emissiveIntensity=0}
      m.useMetalness=false;m.specular=new pc.Color(.015,.019,.021);m.specularMap=null;
      m.glossMap=null;m.gloss=.055;m.clearCoat=0;m.reflectivity=.015;m.update();mi.material=m;
    }
  });
  // Keep every bed component; shift the assembly into the camera's clear view.
  // The imported clear piping is repositioned behind the mattress instead
  // of being hidden or allowed to veil the near half of the bed.
  for(const name of ['bed','piping','wood frame','mattres','blanket','pillow']){
    const part=base.findByName(name);if(!part)continue;
    const pos=part.getPosition().clone();
    part.setPosition(pos.x+2.5,pos.y,pos.z-1.3-(name==='piping'?5.3:0));
  }
  let bedroomDecoOn=false;const floorSurfaces={};const obstacles={hall:[],bedroom:[],lab:[]};
  const obstacleNames=/^(?:bed|OL_CurvedDesk|Circle\.004|CHAIRS 2\.(?:001|002|005)|Cube\.002|vgtZ4003|body|House Plant Dracaena Lemon Lime)$/i;
  base.forEach(e=>{if(!e.render)return;const b=e.render.meshInstances[0]?.aabb;if(!b)return;
    if(/^(?:MH|BR|OL)_InteriorFloor$|^Ply Round Area Rug$|^Round embossed flower carpet$/.test(e.name))floorSurfaces[e.name]=b;
    if(!obstacleNames.test(e.name))return;
    const id=Object.keys(rooms).sort((a,c)=>Math.hypot(b.center.x-rooms[a].x,b.center.z-rooms[a].z)-Math.hypot(b.center.x-rooms[c].x,b.center.z-rooms[c].z))[0];
    obstacles[id].push({name:e.name,minX:b.center.x-b.halfExtents.x,maxX:b.center.x+b.halfExtents.x,minZ:b.center.z-b.halfExtents.z,maxZ:b.center.z+b.halfExtents.z});
  });
  // ---- main-hall decoration (built in Blender, exported as one glb): replaces the old sofas and coffee table
  base.forEach(e=>{if(/^(?:Modern Curved Boucle Sofa(?:\.001)?|Tectra 2 Coffee Table)$/.test(e.name))e.enabled=false});
  const hallDeco={root:null,bubbles:[]};
  try{
    const asset=await load('assets/hall_deco.glb','container');
    const deco=asset.resource.instantiateRenderEntity();deco.name='Main hall decoration';
    const H=rooms.hall;deco.setPosition(H.x,H.floorY+.40,H.z);app.root.addChild(deco);hallDeco.root=deco;
    deco.forEach(e=>{
      if(!e.render)return;
      e.render.castShadows=false;e.render.receiveShadows=false;
      const bub=/^(tank[LR])_bub([ABC])$/.exec(e.name);
      if(bub)hallDeco.bubbles.push({e,phase:'ABC'.indexOf(bub[2])/3,base:e.getLocalPosition().clone()});
      for(const mi of e.render.meshInstances){const m=mi.material;
        // the clear tank bodies and bubbles are drawn after the opaque room
        m.cull=pc.CULLFACE_NONE;m.twoSidedLighting=true;
        if(m.blendType!==pc.BLEND_NONE)m.depthWrite=false;
        if(m.blendType===pc.BLEND_NONE&&!m.__decoTuned){m.__decoTuned=true;   // the room lights are bright: pull the Blender colours down so the lavender / navy look survives
          const k=/floor/.test(e.name)?.88:.72;m.diffuse=new pc.Color(m.diffuse.r*k,m.diffuse.g*k,m.diffuse.b*k)}
        m.update();
      }
    });
    canvas.dataset.hallDeco='ready';
  }catch(err){canvas.dataset.hallDeco='failed: '+err.message}
  // collision for the new props (hall-local blender x,y -> game x = hall.x + X, z = hall.z - Y)
  {const H=rooms.hall,add=(x,y,r,name)=>obstacles.hall.push({name,minX:H.x+x-r,maxX:H.x+x+r,minZ:H.z-y-r,maxZ:H.z-y+r}),
    rect=(x0,x1,y0,y1,name)=>obstacles.hall.push({name,minX:H.x+x0,maxX:H.x+x1,minZ:H.z-y1,maxZ:H.z-y0});
    add(0,0,4.3,'deco core');rect(-6.7,6.7,11.9,18.8,'deco desk');
    add(-10.5,15,2.2,'deco monL');add(10.5,15,2.2,'deco monR');add(-11.34,-18.15,2.4,'deco monSW');add(11.34,-18.15,2.4,'deco monSE');
    add(-17.2,10.8,3.7,'deco tankL');add(17.2,10.8,3.7,'deco tankR');
    add(-17.26,-16.67,2.1,'deco pillarL');add(17.26,-16.67,2.1,'deco pillarR');add(10.5,-12.5,1.2,'deco lampA');add(-10.5,-12.5,1.2,'deco lampB');
    for(const [x,y] of [[3.12,-22.18],[5.42,-21.73],[7.66,-21.05]]){add(x,y,.95,'deco canR');add(-x,y,.95,'deco canL')}}
  // ---- my room (bedroom) decoration, built in Blender: replaces the old bed / rug / lamp
  const BEDX=-7.76,BEDY=9.93,BEDYAW=38;   // bed centre in the room's blender frame (x east, y north) and its axis
  const bedroomDeco={root:null};
  try{
    const R=rooms.bedroom;
    base.forEach(e=>{if(!e.render)return;const b=e.render.meshInstances[0]?.aabb;if(!b)return;
      if(Math.hypot(b.center.x-R.x,b.center.z-R.z)>22)return;
      if(/^(?:bed|piping|wood frame|mattres|blanket|pillow|Cube\.002|Ply Round Area Rug|Round embossed flower carpet|Circle|Cylinder\.001|Cylinder\.002|Cylinder\.006|Book|Book 1|vgtZ400[346]|House Plant Dracaena Lemon Lime)$/.test(e.name))e.enabled=false});
    // the dome frame ribs are hidden only behind the curved wide window (north arc, below the window header): glass only there
    {let cut=0;const R2=rooms.bedroom,tp=new pc.Vec3();
      base.forEach(e=>{if(e.name!=='BR_DomeFrame'||!e.render)return;
        for(const mi of e.render.meshInstances){const mesh=mi.mesh,wt=mi.node.getWorldTransform();
          const pos=[],idx=[];mesh.getPositions(pos);mesh.getIndices(idx);if(!pos.length||!idx.length)continue;
          const keep=[],ang=(i)=>{tp.set(pos[i*3],pos[i*3+1],pos[i*3+2]);wt.transformPoint(tp,tp);return [Math.atan2(-(tp.z-R2.z),tp.x-R2.x)*180/Math.PI,tp.y-R2.floorY]};
          for(let k=0;k<idx.length;k+=3){const a=ang(idx[k]),b=ang(idx[k+1]),c=ang(idx[k+2]);
            const th=(a[0]+b[0]+c[0])/3,hy=Math.max(a[1],b[1],c[1]);
            if(th>26&&th<154&&hy<15.5){cut++;continue}
            keep.push(idx[k],idx[k+1],idx[k+2])}
          mesh.setIndices(keep);mesh.update()}});
      canvas.dataset.bedroomFrameCut=String(cut)}
    obstacles.bedroom.length=0;
    const asset=await load('assets/bedroom_deco.glb','container');
    const deco=asset.resource.instantiateRenderEntity();deco.name='My room decoration';
    deco.setPosition(R.x,R.floorY+.40,R.z);app.root.addChild(deco);bedroomDeco.root=deco;
    deco.forEach(e=>{
      if(!e.render)return;
      e.render.castShadows=false;e.render.receiveShadows=false;
      for(const mi of e.render.meshInstances){const m=mi.material;
        m.cull=pc.CULLFACE_NONE;m.twoSidedLighting=true;
        if(m.emissiveIntensity!==undefined&&!m.__emBoost){m.__emBoost=true;m.emissiveIntensity*=1.35}   // keep the glow while the room exposure is lower
        if(m.blendType!==pc.BLEND_NONE)m.depthWrite=false;
        if(m.blendType===pc.BLEND_NONE&&!m.__decoTuned){m.__decoTuned=true;
          const k=/floor/.test(e.name)?.88:.72;m.diffuse=new pc.Color(m.diffuse.r*k,m.diffuse.g*k,m.diffuse.b*k)}
        m.update();
      }
    });
    canvas.dataset.bedroomDeco='ready';bedroomDecoOn=true;
    const add=(x,y,r,name)=>obstacles.bedroom.push({name,minX:R.x+x-r,maxX:R.x+x+r,minZ:R.z-y-r,maxZ:R.z-y+r});
    const ax=-Math.sin(BEDYAW*Math.PI/180),ay=Math.cos(BEDYAW*Math.PI/180);
    for(const t of [-4.2,-1.4,1.4,4.2])add(BEDX+ax*t,BEDY+ay*t,3.0,'deco bed');
    for(const x of [-3.5,0,3.5])add(8.37+x*.848,13.4-x*.53,2.4,'deco desk');
    add(7.4,9.5,1.6,'deco chair');
    for(const x of [-2.4,.6,3.0])add(-.6+x,17,1.9,'deco shelf');
    add(-13.6,6.2,2.3,'deco side table');add(15,5.8,1.2,'deco lamp');add(-15.6,-2.4,1.6,'deco monA');add(2.8,16.2,1.2,'deco monD');
    for(let a=206;a<=258;a+=8){const q=a*Math.PI/180;add(Math.cos(q)*16,Math.sin(q)*16,2.6,'deco sofa')}
    {const q=232*Math.PI/180;add(Math.cos(q)*10.2,Math.sin(q)*10.2,3.0,'deco table')}
  }catch(err){canvas.dataset.bedroomDeco='failed: '+err.message}

  // ---- observatory (lab) decoration, built in Blender: curved dome window + big telescope + command table + curved desks
  const SCOPEX=0,SCOPEY=13.2,SCOPEYAW=-32;   // telescope stand in the lab's blender frame, and its aiming yaw (degrees, counter-clockwise)
  const labDeco={root:null};let labDecoOn=false;
  function trimDomeFrame(frameName,R,a0,a1,hmax){let cut=0;const tp=new pc.Vec3();
    base.forEach(e=>{if(e.name!==frameName||!e.render)return;
      for(const mi of e.render.meshInstances){const mesh=mi.mesh,wt=mi.node.getWorldTransform();
        const pos=[],idx=[];mesh.getPositions(pos);mesh.getIndices(idx);if(!pos.length||!idx.length)continue;
        const keep=[],ang=(i)=>{tp.set(pos[i*3],pos[i*3+1],pos[i*3+2]);wt.transformPoint(tp,tp);return [Math.atan2(-(tp.z-R.z),tp.x-R.x)*180/Math.PI,tp.y-R.floorY]};
        for(let k=0;k<idx.length;k+=3){const a=ang(idx[k]),b=ang(idx[k+1]),c=ang(idx[k+2]);
          const th=(a[0]+b[0]+c[0])/3,hy=Math.max(a[1],b[1],c[1]);
          if(th>a0&&th<a1&&hy<hmax){cut++;continue}
          keep.push(idx[k],idx[k+1],idx[k+2])}
        mesh.setIndices(keep);mesh.update()}});
    return cut}
  try{
    const R=rooms.lab;
    // the base scene's own observation-monitor-wall chairs (around the sides of the room) are removed entirely --
    // destroy(), not just enabled=false, so nothing of them (mesh, collision, node) is left behind. This is
    // separate from the labDeco console chair pair below, which is the one chair that should stay.
    const sideChairs=[];base.forEach(e=>{if(/^CHAIRS 2\.00[125]$/.test(e.name))sideChairs.push(e)});
    sideChairs.forEach(e=>e.destroy());   // collected first, then destroyed -- destroying mid-traversal can skip siblings
    canvas.dataset.labSideChairsRemoved=String(sideChairs.length);
    base.forEach(e=>{if(!e.render)return;const b=e.render.meshInstances[0]?.aabb;if(!b)return;
      if(Math.hypot(b.center.x-R.x,b.center.z-R.z)>22||b.center.y<R.floorY-1||b.center.y>R.floorY+16)return;
      if(/^(?:Fiction book|Indoor Table  Plant|OL_CurvedDesk|Old book with a pen\.001|Cylinder\.004|Round embossed flower carpet|Stack of books|felt_pen_1_low\.002|Sphere|Torus|Torus\.001|Circle\.00[234]|Cube\.019)$/.test(e.name))e.enabled=false});
    canvas.dataset.labFrameCut=String(trimDomeFrame('OL_DomeFrame',R,28,152,14.8));
    obstacles.lab=obstacles.lab.filter(o=>o.name==='body');
    const asset=await load('assets/lab_deco.glb','container');
    const deco=asset.resource.instantiateRenderEntity();deco.name='Observatory decoration';
    deco.setPosition(R.x,R.floorY+.40,R.z);app.root.addChild(deco);labDeco.root=deco;
    // lab_deco.glb's own console chair (lab_lab_chair / lab_lab_chair2, an overlapping duplicate pair at the
    // exact same spot) stays exactly as it was -- this is the one chair in the middle the room should keep.
    deco.forEach(e=>{
      if(!e.render)return;
      e.render.castShadows=false;e.render.receiveShadows=false;
      for(const mi of e.render.meshInstances){const m=mi.material;
        m.cull=pc.CULLFACE_NONE;m.twoSidedLighting=true;
        if(m.emissiveIntensity!==undefined&&!m.__emBoost){m.__emBoost=true;m.emissiveIntensity*=1.35}
        if(m.blendType!==pc.BLEND_NONE)m.depthWrite=false;
        if(m.blendType===pc.BLEND_NONE&&!m.__decoTuned){m.__decoTuned=true;
          const k=/floor/.test(e.name)?.9:.78;m.diffuse=new pc.Color(m.diffuse.r*k,m.diffuse.g*k,m.diffuse.b*k)}
        m.update();
      }
    });
    canvas.dataset.labDeco='ready';labDecoOn=true;
    const add=(x,y,r,name)=>obstacles.lab.push({name,minX:R.x+x-r,maxX:R.x+x+r,minZ:R.z-y-r,maxZ:R.z-y+r});
    const pol=(r,a)=>[Math.cos(a*Math.PI/180)*r,Math.sin(a*Math.PI/180)*r];
    add(0,0,4.6,'deco console');add(0,-5.3,1.5,'deco console chair');
    add(SCOPEX,SCOPEY,2.0,'deco scope');
    for(const [a0,a1] of [[148,178],[2,32]]){for(let a=a0+2;a<=a1-1;a+=5){const q=pol(14.2,a);add(q[0],q[1],2.2,'deco desk')}}
    for(const [a0,a1] of [[38,64],[116,142]])for(let a=a0+2;a<=a1-1;a+=5){const q=pol(15.4,a);add(q[0],q[1],2.2,'deco rack')}
    for(let a=-42;a<=-12;a+=5){const q=pol(13.9,a);add(q[0],q[1],2.2,'deco sample')}
    for(let a=36;a<=144;a+=6){const q=pol(17.8,a);add(q[0],q[1],2.4,'deco window base')}
  }catch(err){canvas.dataset.labDeco='failed: '+err.message}

  function animateHallDeco(t){const P=3.67;
    for(const b of hallDeco.bubbles){const ph=((t*1.4/P+b.phase)%1+1)%1;b.e.setLocalPosition(b.base.x,b.base.y+(ph-1)*P,b.base.z)}}
  function floorAt(id,x,z){let y=rooms[id].floorY;
    if(id==='hall'&&hallDeco.root)return rooms.hall.floorY+.45;   // stand on the new floor tiles (they sit above the old floor)
    if(id==='lab'&&labDecoOn)return rooms.lab.floorY+.43;
    if(id==='bedroom'&&bedroomDecoOn){   // the new floor tiles / rugs sit above the old floor: stand on them
      const R=rooms.bedroom,bx=x-R.x,by=-(z-R.z),on=(cx,cy,r)=>Math.hypot(bx-cx,by-cy)<r;
      y=R.floorY+.43;
      if(on(-6.84,8.75,7.3)||on(7.33,9.38,4.8))y=R.floorY+.56;
      return y}
    const rug=floorSurfaces[id==='bedroom'?'Ply Round Area Rug':id==='lab'?'Round embossed flower carpet':''];
    if(rug){const u=(x-rug.center.x)/rug.halfExtents.x,v=(z-rug.center.z)/rug.halfExtents.z;
      if(u*u+v*v<.90)y=Math.max(y,rug.center.y+rug.halfExtents.y)}
    return y}
  function blocked(id,x,z){const margin=.60;return obstacles[id].some(b=>x>b.minX-margin&&x<b.maxX+margin&&z>b.minZ-margin&&z<b.maxZ+margin)}
  // Broad neutral room light keeps the whole fixed-camera composition readable.
  // The cool distant haze preserves the transparent dome and underwater depth.
  app.scene.ambientLight=new pc.Color(.32,.36,.40);
  app.scene.fog.color=new pc.Color(.44,.61,.68);
  app.scene.fog.start=20;app.scene.fog.end=70;
  app.scene.exposure=1.01;
  player.forEach(e=>{if(e.render){e.render.castShadows=true;e.render.receiveShadows=false;
    for(const mi of e.render.meshInstances){mi.castShadow=true;mi.receiveShadow=false}}});
  // In the room view, dome ribs made broad hard bands across the floor.
  // Keep the room's realtime shadow pass focused on the animated player.
  base.forEach(e=>{if(e.render){
    e.render.castShadows=false;
    e.render.receiveShadows=/^(?:MH|BR|OL)_InteriorFloor$|^Ply Round Area Rug$|^Round embossed flower carpet$/.test(e.name);
  }});
  const sunlight=app.root.findByName('underwater daylight');
  if(sunlight?.light)sunlight.light.castShadows=false;
  // The player is drawn on its PBR layer, but the floor lives on World.
  // Register the animated meshes on World as shadow casters only.
  const world=app.scene.layers.getLayerById(pc.LAYERID_WORLD);
  const actorMeshes=[];player.forEach(e=>{if(e.render)actorMeshes.push(...e.render.meshInstances)});
  world.addShadowCasters(actorMeshes);
  const roomShadowLights={
    hall:app.root.findByName('main hall warm fill'),
    bedroom:app.root.findByName('bedroom warm fill'),
    lab:app.root.findByName('observatory warm fill')
  };
  for(const [id,lamp] of Object.entries(roomShadowLights))if(lamp?.light){
    const r=rooms[id];lamp.setPosition(r.x+2.5,r.floorY+17,r.z+2.5);
    lamp.light.range=id==='hall'?49:43;
    lamp.light.castShadows=true;lamp.light.shadowType=pc.SHADOW_PCF3_32F;
    lamp.light.shadowResolution=512;lamp.light.shadowIntensity=.30;
    lamp.light.shadowUpdateMode=pc.SHADOWUPDATE_REALTIME;
    lamp.light.normalOffsetBias=.035;
  }
  for(const [id,r] of Object.entries(rooms)){
    for(const [i,dx,dz] of [[0,-.50,-.35],[1,.50,-.35],[2,0,.42]]){
      const fill=new pc.Entity(`Interior ${id} broad matte fill ${i}`);
      fill.addComponent('light',{type:'omni',color:new pc.Color(.94,.97,1),
        intensity:id==='hall'?.50:.57,range:id==='hall'?39:34,castShadows:false});
      fill.light.affectSpecularity=false;
      fill.setPosition(r.x+r.radius*dx,r.floorY+8.5,r.z+r.radius*dz);
      app.root.addChild(fill);
    }
  }
  canvas.dataset.interiorShadow='animated-mesh-room-light-and-contact';
  const [contactAsset,footprintAsset]=await Promise.all([
    load('assets/interior_contact_shadow.png','texture'),
    load('assets/interior_soft_footprint.png','texture')
  ]);
  const contactMap=contactAsset.resource,footprintMap=footprintAsset.resource;
  function decalMaterial(map,color,opacity){const m=new pc.StandardMaterial();
    m.diffuse=new pc.Color(...color);m.diffuseMap=map;m.opacityMap=map;m.opacityMapChannel='a';
    m.opacity=opacity;m.useLighting=false;m.blendType=pc.BLEND_NORMAL;
    // The main hall's broad base-wall mesh has a higher depth surface than
    // its walkable floor. Draw floor decals after that surface; the player is
    // still rendered later on its own layer and naturally covers the decals.
    m.depthTest=false;m.depthWrite=false;m.cull=pc.CULLFACE_NONE;m.update();return m}
  const contactShadow=new pc.Entity('Interior player soft contact shadow');
  contactShadow.addComponent('render',{type:'plane'});
  contactShadow.render.castShadows=false;contactShadow.render.receiveShadows=false;
  for(const mi of contactShadow.render.meshInstances)mi.material=decalMaterial(contactMap,[.11,.16,.21],.28);
  const contactMaterial=contactShadow.render.meshInstances[0].material;
  contactShadow.setLocalScale(3.3,1,1.9);app.root.addChild(contactShadow);
  function updateShadow(x,z,id){const floor=floorAt(id,x,z);
    const lamp=roomShadowLights[id],r=rooms[id];
    if(lamp)lamp.setPosition(x+(id==='bedroom'?-3:id==='lab'?3:0),r.floorY+17,z+5);
    // the soft contact shadow sits on the far side of the room light, so it never shows in front of the player
    const lightPos=lamp?.getPosition();
    const dx=lightPos?x-lightPos.x:0,dz=lightPos?z-lightPos.z:0;
    const reach=Math.hypot(dx,dz),offset=Math.min(id==='hall'?1.7:1.3,reach*.19);
    const ux=reach>.001?dx/reach:0,uz=reach>.001?dz/reach:1;
    contactShadow.setPosition(x+ux*offset,floor+.018,z+uz*offset);
    contactShadow.setEulerAngles(0,Math.atan2(ux,uz)*180/Math.PI,0);
    const stretch=1+(locomoting?.10:0)*Math.abs(Math.sin(walkPhase));
    contactShadow.setLocalScale((id==='hall'?3.3:2.6)*stretch,1,id==='hall'?1.9:1.6);
  }
  const footprints=Array.from({length:16},(_,i)=>{const entity=new pc.Entity('Interior fading footprint '+i);
    const material=decalMaterial(footprintMap,[.20,.27,.32],0);
    entity.addComponent('render',{type:'plane'});
    entity.render.castShadows=false;entity.render.receiveShadows=false;
    for(const mi of entity.render.meshInstances)mi.material=material;
    entity.setLocalScale(.94,1,1.22);entity.enabled=false;app.root.addChild(entity);
    return {entity,material,age:2,life:1.7,room:null,side:0}});
  const footBones=[player.findByName('CC_Base_L_Foot'),player.findByName('CC_Base_R_Foot')];
  const lowerBody=player.findByName('Bada_Player_Continuous_Torso_Legs');
  const gaitNames=['CC_Base_L_Thigh','CC_Base_R_Thigh','CC_Base_L_Calf','CC_Base_R_Calf',
    'CC_Base_L_Clavicle','CC_Base_R_Clavicle','CC_Base_L_Upperarm','CC_Base_R_Upperarm',
    'CC_Base_Spine01','CC_Base_Spine02','CC_Base_Head'];
  const gaitBones=gaitNames.map(name=>player.findByName(name));let gaitRest=null,walkPhase=0;
  function poseGait(phase,moving,runBlend){
    if(!gaitRest)gaitRest=gaitBones.map(b=>b?.getLocalRotation().clone());
    const s=moving?Math.sin(phase):0,leg=18+runBlend*20;
    // Keep the walking knee pose; only the run bends the trailing shin backward.
    const calf=13*(1-runBlend)-28*runBlend;
    const angles=[s*leg,-s*leg,Math.max(0,-s)*calf,Math.max(0,s)*calf,
      -runBlend*5,runBlend*5,-s*3-runBlend*6,s*3+runBlend*6,
      runBlend*13,runBlend*13,-runBlend*7];
    gaitBones.forEach((bone,i)=>{if(!bone||!gaitRest[i])return;
      const q=new pc.Quat();q.setFromEulerAngles(angles[i],0,0);
      bone.setLocalRotation(gaitRest[i].clone().mul(q));
    });
  }
  let footprintIndex=0,lastFoot=-1,walkDistance=0;
  const scale=player.getLocalScale().clone().mulScalar(2.4);
  player.setLocalScale(scale);
  let portalsLocked=false;   // onboarding keeps the player inside the room: tunnels stay closed
  let portalArmed=true;const PORTAL_R=5.2,SHOW_R=9,GUIDE_R=10.5;
  let offer=null,goRequest=false,guideMouth=null;
  let room='hall',travel=null,clock=0,locomoting=false,runBlend=0,groundSkinStamp=1000000;
  const roomLightList=app.root.findComponents('light').map(l=>{const n=l.entity.name;return {l,r:/hall/i.test(n)?'hall':/bedroom/i.test(n)?'bedroom':/observatory|\blab\b/i.test(n)?'lab':null}}).filter(x=>x.r);
  function setRoom(id){const r=rooms[id];room=id;canvas.dataset.interiorRoom=id;
    app.scene.exposure=id==='bedroom'?.80:id==='lab'?.86:1.01;   // my room / the observatory are a little dimmer so their indirect lights read
    for(const x of roomLightList)x.l.enabled=x.r===id;   // only this room's lights are evaluated (fewer per-pixel lights = smoother on iPad)
    for(const mark of footprints)if(mark.room&&mark.room!==id){mark.entity.enabled=false;mark.age=mark.life}
    for(const [name,lamp] of Object.entries(roomShadowLights))if(lamp?.light){
      lamp.light.castShadows=name===id;
      lamp.light.shadowIntensity=name==='hall'?.43:.30;
    }
    contactMaterial.opacity=id==='hall'?.82:.58;contactMaterial.update();
    camera.camera.clearColor=new pc.Color(.43,.59,.66);
    const aspect=app.graphicsDevice.width/app.graphicsDevice.height;
    const ipadFit=aspect<1.58?1+(1.58-aspect)*.44:1;
    camera.setPosition(r.x+(id==='hall'?0:r.radius*.49*(id==='bedroom'?-1:1)),
      r.y+r.radius*.49+(id==='hall'?4.9:4.1),
      r.z+r.radius*(id==='hall'?1.10:.97)*ipadFit);
    camera.lookAt(r.x,r.y+(id==='hall'?.7:1.0),r.z-r.radius*.08);
    camera.camera.fov=(id==='hall'?66.5:62.5)+(ipadFit-1)*28;
    camera.camera.nearClip=.1;}
  // The visible floor height is eased (rug edges are small steps) and the player's feet are grounded with a low-pass
  // filter, so walking never pops or jitters from frame to frame.
  let floorS=null,floorRoom=null,groundRel=null,lastFinalY=null,placeDt=.016;
  function place(id,x,z){const target=floorAt(id,x,z);
    if(floorS===null||floorRoom!==id){floorS=target;floorRoom=id}else floorS+=(target-floorS)*(1-Math.exp(-14*placeDt));
    const floor=floorS;
    // the idle "breathing" bob (a tiny sine sway while standing still) is meant to be subtle during free exploration --
    // but the 1:1 dialogue camera zooms in close on the player, which blew this up into what read as constant shaking/
    // jitter the whole time the player is talking to the robot. Suppress it while a conversation is on (badaCamHold is
    // already set true for exactly that, each frame, right before this runs).
    const breathe=locomoting||globalThis.badaCamHold?0:Math.sin(clock*2.1)*.025;
    player.setPosition(x,floor-.39+breathe,z);
    updateShadow(x,z,id)}
  function begin(portal,reverse){
    const from=reverse?portal.to:portal.from,to=reverse?portal.from:portal.to;
    travel={from,to,start:reverse?portal.exit:portal.entry,end:reverse?portal.entry:portal.exit,
      dir:reverse?-portal.dir:portal.dir,stage:'enter',time:0};
    {const a=travel.start,b=travel.end,l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;travel.u=portal.u?(reverse?[-portal.u[0],-portal.u[1]]:portal.u.slice()):[(b[0]-a[0])/l,(b[1]-a[1])/l]}   // walk along the real direction of the tunnel
    offer=null;goRequest=false;portalBtn.classList.remove('on');if(goBtn)goBtn.classList.remove('on');
    portalArmed=false;
    canvas.dataset.interiorPassage=from+'-'+to;canvas.dataset.interiorTransition='enter';
  }
  // Replace this event listener with the real loading page / room asset load.
  async function loadDestination(id){canvas.dispatchEvent(new CustomEvent('bada:room-load',{detail:{room:id}}));return id}
  setRoom('hall');place('hall',rooms.hall.x,rooms.hall.z+8);player.anim.baseLayer.play('SwimIdle');
  player.anim.baseLayer.activeStateCurrentTime=.75;player.anim.baseLayer.pause();
  // Floor decals (contact shadow, footprints) are transparent and do not depth-test, so in the default
  // order they draw after the player and showed on top of the legs. Give them their own layer just
  // before the character layer: the floor is drawn, then the decals, then the player over both.
  let decalsOrdered=false;
  function orderDecals(){
    if(decalsOrdered||new URLSearchParams(location.search).get('decalOrder')==='0')return;const layers=app.scene.layers,ch=layers.getLayerByName('Character standard PBR');
    if(!ch&&(orderDecals.tries=(orderDecals.tries||0)+1)<120)return;   // wait for app.js to add the character layer
    const decal=new pc.Layer({name:'Interior floor decals'});
    const at=ch?layers.getOpaqueIndex(ch):layers.getTransparentIndex(world);
    layers.insertOpaque(decal,at);layers.insertTransparent(decal,at+1);
    camera.camera.layers=[...camera.camera.layers,decal.id];
    for(const e of [contactShadow,...footprints.map(f=>f.entity)])e.render.layers=[decal.id];
    decalsOrdered=true;
  }
  function updateCore(rawX,rawZ,dt,runRequested=false){
    orderDecals();
    const step=Math.min(dt,.05),input=Math.hypot(rawX,rawZ);placeDt=step;
    const running=!!runRequested&&!travel&&input>.1;
    runBlend+=(Number(running)-runBlend)*(1-Math.exp(-9*step));
    const speed=5.2+runBlend*3.2;clock+=step;if(room==='hall')animateHallDeco(clock);
    const before=player.getPosition().clone(),beforeRoom=room;
    const active=!!travel||input>.1;
    if(active!==locomoting){
      locomoting=active;
      player.anim.baseLayer.pause();walkDistance=active&&!travel ? 0.75 : 0;
    }
    if(travel){
      const t=travel;t.time+=step;
      if(t.stage==='enter'){
        const a=Math.min(1,t.time/1.5),e=a;
        place(t.from,t.start[0]+t.u[0]*13*e,t.start[1]+t.u[1]*13*e);   // the character walks into the tunnel, then the loading page comes
        if(a>=1){t.stage='loading';t.time=0;overlay.classList.add('active');canvas.dataset.interiorTransition='loading';
          loadDestination(t.to).then(()=>{t.ready=true});}
      }else if(t.stage==='loading'&&t.time>=.95&&t.ready){
        setRoom(t.to);place(t.to,t.end[0]-t.u[0]*5,t.end[1]-t.u[1]*5);snapFollow();follow.yaw=follow.head=Math.atan2(-t.u[0],-t.u[1])+follow.off*.6;placeFollow(1,1);
        t.stage='exit';t.time=0;overlay.classList.remove('active');canvas.dataset.interiorTransition='exit';
      }else if(t.stage==='exit'){
        const a=Math.min(1,t.time/.9),e=a;
        place(t.to,t.end[0]-t.u[0]*5*(1-e),t.end[1]-t.u[1]*5*(1-e));
        if(a>=1){travel=null;canvas.dataset.interiorPassage='';canvas.dataset.interiorTransition='ready'}
      }
    }else{
      const p=player.getPosition();let x=p.x+rawX*speed*step,z=p.z+rawZ*speed*step;
      let selected=null,reverse=false;
      // standing near a tunnel mouth only OFFERS the trip: the camera turns to the entrance and a glass button appears
      const near=(q)=>Math.hypot(p.x-q[0],p.z-q[1]);
      const cand=[];
      if(room==='hall'){cand.push([portals.bedroom,false,portals.bedroom.entry],[portals.lab,false,portals.lab.entry])}
      else if(room==='bedroom')cand.push([portals.bedroom,true,portals.bedroom.exit]);
      else if(room==='lab')cand.push([portals.lab,true,portals.lab.exit]);
      if(!portalArmed&&cand.every(c=>near(c[2])>SHOW_R+3))portalArmed=true;
      let best=null;
      if(portalArmed)for(const c of cand){const d=near(c[2]);if(d<GUIDE_R&&(!best||d<best.d))best={portal:c[0],reverse:c[1],pt:c[2],d}}
      guideMouth=null;offer=null;
      if(best){const u=best.portal.u?(best.reverse?[-best.portal.u[0],-best.portal.u[1]]:best.portal.u):[0,-1];
        const mouth=[best.pt[0]+u[0]*5,best.pt[1]+u[1]*5];guideMouth=mouth;   // the camera turns to the entrance from a distance
        if(!portalsLocked&&best.d<SHOW_R)offer={portal:best.portal,reverse:best.reverse,mouth,label:best.reverse?best.portal.backLabel:best.portal.label}}
      canvas.dataset.interiorOffer=offer?offer.label:(guideMouth?'locked-or-far':'');
      if(goRequest&&offer){selected=offer.portal;reverse=offer.reverse}
      goRequest=false;
      if(selected)begin(selected,reverse);
      else{const r=rooms[room],dx=x-r.x,dz=z-r.z,d=Math.hypot(dx,dz);
        if(d>r.radius){x=r.x+dx/d*r.radius;z=r.z+dz/d*r.radius}
        // Resolve each axis independently and in a fixed order (x, then z against the already-resolved x) instead
        // of re-deciding "keep x" vs "keep z" from scratch against the combined (x,z) test every frame. The old
        // 3-way branch compared the new position to blocked(x,p.z) / blocked(p.x,z) each frame; right at a wall
        // of obstacles (the lab's densely packed desk/rack boxes, 5-6deg apart with a .60 margin that fuses them
        // into a near-continuous ring) tiny per-frame differences flipped which branch won, snapping the player
        // between two slightly different resolved spots every frame -- that reads as the buzzing/stutter near
        // furniture. Sequential per-axis resolution (same technique marine_life.js already uses for the sea,
        // which has no such reports) slides smoothly along a wall instead.
        let nx=p.x,nz=p.z;
        if(!blocked(room,x,nz))nx=x;
        if(!blocked(room,nx,z))nz=z;
        x=nx;z=nz;
        place(room,x,z)}
    }
    if(travel&&travel.stage!=='loading'){const u=travel.u,want=Math.atan2(-u[1],u[0])*180/Math.PI+90,cur=player.getEulerAngles().y,d=((want-cur+540)%360)-180;
      player.setEulerAngles(0,cur+d*(1-Math.exp(-14*step)),0)}
    if(!travel&&Math.hypot(rawX,rawZ)>.1){const want=Math.atan2(-rawZ,rawX)*180/Math.PI+90,cur=player.getEulerAngles().y,d=((want-cur+540)%360)-180;
      player.setEulerAngles(0,cur+d*(1-Math.exp(-16*step)),0)}
    let p=player.getPosition();const dx=p.x-before.x,dz=p.z-before.z,distance=Math.hypot(dx,dz);
    if(distance>.001&&locomoting)walkPhase+=distance*(2.03-.26*runBlend);
    poseGait(walkPhase,distance>.001,runBlend);
    // The AccuRig foot pivots sit above the visible soles; ground against the skinned mesh.
    const groundMeshes=lowerBody?.render?.meshInstances||[];
    for(const mi of groundMeshes)mi.skinInstance?.updateMatrices(mi.node,++groundSkinStamp);
    const meshBottom=Math.min(...groundMeshes.map(mi=>
      mi.aabb.center.y-mi.aabb.halfExtents.y));
    if(Number.isFinite(meshBottom)){const desired=floorS!==null&&floorRoom===room?floorS+.08-runBlend*.045:floorAt(room,p.x,p.z)+.08-runBlend*.045;
      // sole height relative to the player root, low-passed: the swinging legs change the lowest point every step,
      // and following that frame by frame made the whole body bob and catch
      const rel=meshBottom-p.y;
      groundRel=groundRel===null?rel:groundRel+(rel-groundRel)*(1-Math.exp(-3*step));
      const y=Math.max(p.y-.6,Math.min(p.y+.6,desired-groundRel));
      player.setPosition(p.x,y,p.z);lastFinalY=y}
    p=player.getPosition();canvas.dataset.interiorPlayer=[p.x.toFixed(2),p.y.toFixed(2),p.z.toFixed(2)].join(',');
    updateShadow(p.x,p.z,room);
    // Interior travel still shows the same floor response while the character
    // enters or leaves a tunnel; only the hidden loading interval has no steps.
    if(room===beforeRoom&&distance>.001&&travel?.stage!=='loading'){
      walkDistance+=distance;
      const stride=1.55+.20*runBlend;
      if(walkDistance>=stride){walkDistance-=stride;
        const footY=footBones.map(b=>b?.getPosition().y??Infinity);
        let side=footY[0]<=footY[1]?0:1;
        if(side===lastFoot)side=1-side;
        lastFoot=side;if(!travel)try{globalThis.badaStepSfx(runBlend)}catch(e){}
        const normalX=-dz/distance,normalZ=dx/distance,bone=footBones[side],bonePos=bone?.getPosition();
        let x=p.x+normalX*(side?-.35:.35),z=p.z+normalZ*(side?-.35:.35);
        if(bonePos&&Math.hypot(bonePos.x-p.x,bonePos.z-p.z)<1.5){x=bonePos.x;z=bonePos.z}
        const mark=footprints[footprintIndex++%footprints.length];
        mark.age=0;mark.life=runBlend>.55?1.25:1.7;mark.room=room;mark.side=side;
        mark.entity.enabled=true;mark.entity.setPosition(x,floorAt(room,x,z)+.033,z);
        mark.entity.setEulerAngles(0,Math.atan2(dx,dz)*180/Math.PI,0);
      }
    }else if(!travel||travel.stage==='loading'||room!==beforeRoom)walkDistance=0;
    for(const mark of footprints){if(mark.age>=mark.life)continue;
      mark.age+=step;const fade=Math.max(0,1-mark.age/mark.life);mark.material.opacity=(mark.room==='hall'?.94:.72)*fade*fade;mark.material.update();
      if(mark.age>=mark.life)mark.entity.enabled=false;
    }
    canvas.dataset.interiorFootprints=String(footprints.filter(f=>f.entity.enabled).length);
    canvas.dataset.interiorWalkPose=locomoting?(runBlend>.55?'procedural-run':'procedural-gait'):'quiet-idle';
    canvas.dataset.interiorRunBlend=runBlend.toFixed(2);
    canvas.dataset.interiorMoveSpeed=speed.toFixed(2);
    canvas.dataset.interiorFloorY=floorAt(room,p.x,p.z).toFixed(3);
    canvas.dataset.interiorObstacleCount=String(obstacles[room].length);
    canvas.dataset.interiorLoading=overlay.classList.contains('active')?'true':'false';
  }
  // ---- follow camera: stays behind the character and swings round to the walking direction
  // (joystick is relative to the camera at the moment the stick is pressed, so a held stick walks a straight line while the view turns)
  // glass "go" button shown at the tunnel mouth
  const portalBtn=document.createElement('button');portalBtn.type='button';portalBtn.className='kk-portal-btn';
  {const st=document.createElement('style');st.textContent=`.kk-portal-btn{position:fixed;left:0;top:0;z-index:30;transform:translate(-50%,-50%) scale(.9);opacity:0;pointer-events:none;
    padding:15px 30px;border-radius:999px;border:1.5px solid rgba(255,255,255,.75);color:#0D0D0D;font:700 20px/1 inherit;font-family:inherit;letter-spacing:-.01em;
    background:linear-gradient(135deg,rgba(255,255,255,.58),rgba(190,230,245,.30));-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);
    box-shadow:0 8px 26px rgba(20,70,100,.28),inset 0 1px 0 rgba(255,255,255,.85);transition:opacity .35s ease,transform .35s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}
    .kk-portal-btn.on{opacity:1;pointer-events:auto;transform:translate(-50%,-50%) scale(1)}
    .kk-portal-btn:active{transform:translate(-50%,-50%) scale(.95)}`;document.head.appendChild(st)}
  document.body.appendChild(portalBtn);
  for(const ev of ['pointerdown','touchstart','mousedown'])portalBtn.addEventListener(ev,e=>e.stopPropagation());
  portalBtn.addEventListener('click',e=>{e.stopPropagation();if(offer)goRequest=true});
  const btnPt=new pc.Vec3(),btnOut=new pc.Vec3();
  // the "go" button is a clone of the robot's 말걸기 button (same glass bubble, font and hover), living in the talk UI overlay
  let goBtn=null;
  function ensureGoBtn(){
    if(goBtn)return goBtn;const talk=globalThis.badaTalkUI;if(!talk)return null;
    const src=talk.root.querySelector('.ob-talk');if(!src)return null;
    goBtn=src.cloneNode(true);goBtn.classList.remove('on');goBtn.classList.add('kk-go');goBtn.setAttribute('aria-label','이동');
    for(const ev of ['pointerdown','touchstart','mousedown'])goBtn.addEventListener(ev,e=>e.stopPropagation());
    goBtn.addEventListener('click',e=>{e.stopPropagation();if(offer)goRequest=true});
    talk.root.appendChild(goBtn);talk.park(goBtn);return goBtn}
  const goPt=new pc.Vec3();
  function updatePortalButton(){
    const talk=globalThis.badaTalkUI,btn=ensureGoBtn();
    if(!btn||!offer||travel||(globalThis.badaDialogue&&globalThis.badaDialogue.active)){portalBtn.classList.remove('on');if(btn){btn.classList.remove('on');talk.park(btn)}return}
    portalBtn.classList.remove('on');
    const span=btn.querySelector('span');if(span&&span.textContent!==offer.label)span.textContent=offer.label;
    const r=rooms[room];goPt.set(offer.mouth[0],r.floorY+4.2,offer.mouth[1]);
    const sc=talk.screenOf(goPt);
    if(sc.ok){talk.place(btn,talk.clampX(sc.x-64,128),talk.clampY(sc.y-50-10));btn.classList.add('on')}else{btn.classList.remove('on');talk.park(btn)}}
  const follow={vx:0,vz:0,prevAng:0,guide:0,mx:0,mz:0,yaw:0,head:0,hd:0,target:new pc.Vec3(),latch:0,held:false,ready:false,room:null,dist:17.5,elev:27*Math.PI/180,off:.2,aim:2.9,fov:55,tmpA:new pc.Vec3()};
  function snapFollow(){const p=player.getPosition();follow.yaw=follow.off;follow.head=follow.off;follow.latch=0;follow.held=false;follow.hd=0;
    follow.target.set(p.x,floorS!==null?floorS+3.0:p.y+3.3,p.z);placeFollow(1,1)}
  function placeFollow(k,kh){
    const r=rooms[room],p=player.getPosition(),T=follow.target;
    // height follows the smoothed floor, not the gait-bobbing body, so walking never shakes the view
    const ty=(floorS!==null?floorS:p.y+.4)+3.0;
    T.x+=(p.x-T.x)*k;T.z+=(p.z-T.z)*k;T.y+=(ty-T.y)*Math.min(1,k*.6);
    const gx=T.x+(follow.mx-T.x)*.38*follow.guide,gz=T.z+(follow.mz-T.z)*.38*follow.guide;   // while guided, look a little toward the tunnel mouth
    const D=follow.dist,E=follow.elev;
    // how far the dome wall lets the camera back off; eased so reaching the wall never snaps the camera
    const dxc=T.x-r.x,dzc=T.z-r.z;let want=D*Math.cos(E);
    {const sy=Math.sin(follow.yaw),cy=Math.cos(follow.yaw),lim=r.camR||r.radius+1.2;
      // distance from T along (sy,cy) until leaving the circle of radius lim
      const bq=dxc*sy+dzc*cy,cq=dxc*dxc+dzc*dzc-lim*lim,disc=bq*bq-cq;
      if(disc>0){const tmax=-bq+Math.sqrt(disc);want=Math.min(want,Math.max(5,tmax))}}
    if(!follow.hd)follow.hd=want;else follow.hd+=(want-follow.hd)*Math.min(1,kh*1.0);
    const hd=follow.hd,vh=D*Math.sin(E)*(.78+.22*hd/(D*Math.cos(E)));
    camera.setPosition(gx+Math.sin(follow.yaw)*hd,T.y+vh,gz+Math.cos(follow.yaw)*hd);
    camera.lookAt(gx,T.y+follow.aim,gz);   // aiming above the character puts it lower in the frame
    const aspect=app.graphicsDevice.width/app.graphicsDevice.height;
    camera.camera.fov=follow.fov+(aspect<1.58?(1.58-aspect)*12:0);camera.camera.nearClip=.1}

  // ---- lying down on the bed: a glass "눕기" button near the bed, then the character climbs on and sleeps with floating zZ
  const lie={stage:null,t:0,fromP:new pc.Vec3(),fromQ:new pc.Quat(),toP:new pc.Vec3(),toQ:new pc.Quat(),btn:null,zT:0,want:false,offer:false};
  {const st=document.createElement('style');st.textContent=`#kkOb .kk-z{position:absolute;left:0;top:0;pointer-events:none;z-index:14}
    #kkOb .kk-z i{display:block;font:800 30px/1 inherit;font-family:inherit;font-style:normal;color:#fff;-webkit-text-stroke:1.5px rgba(70,120,200,.55);
      text-shadow:0 2px 0 rgba(90,140,220,.55),0 0 10px rgba(150,205,255,.85);animation:kkZ 2.6s ease-out forwards}
    @keyframes kkZ{0%{opacity:0;transform:translate(0,6px) scale(.5) rotate(-8deg)}18%{opacity:1}60%{opacity:1}100%{opacity:0;transform:translate(36px,-78px) scale(1.45) rotate(14deg)}}`;document.head.appendChild(st)}
  const BEDROT=BEDYAW*Math.PI/180,BAX=-Math.sin(BEDROT),BAY=Math.cos(BEDROT);   // blender axis from foot to head
  const bedG=(t,side=0)=>{const R=rooms.bedroom;return [R.x+BEDX+BAX*t,R.z-(BEDY+BAY*t)]};
  function ensureLieBtn(){
    if(lie.btn)return lie.btn;const talk=globalThis.badaTalkUI;if(!talk)return null;
    const src=talk.root.querySelector('.ob-talk');if(!src)return null;
    const b=src.cloneNode(true);b.classList.remove('on');b.classList.add('kk-lie');b.setAttribute('aria-label','눕기');
    for(const ev of ['pointerdown','touchstart','mousedown'])b.addEventListener(ev,e=>e.stopPropagation());
    b.addEventListener('click',e=>{e.stopPropagation();lie.want=true});
    talk.root.appendChild(b);talk.park(b);lie.btn=b;return b}
  const lieHead=new pc.Vec3(),liePt=new pc.Vec3();
  function lieTargets(){
    const R=rooms.bedroom,hx=BAX,hz=-BAY,m=new pc.Mat4();
    // body axis (feet -> head) along the bed, the face looks up
    m.data.set([-hz,0,hx,0, hx,0,hz,0, 0,1,0,0, 0,0,0,1]);
    lie.toQ.setFromMat4(m);
    const f=bedG(-.4);lie.toP.set(f[0],R.floorY+.40+3.0+.75,f[1])}
  function startLie(){
    if(lie.stage||room!=='bedroom'||travel)return;
    lieTargets();lie.fromP.copy(player.getPosition());lie.fromQ.copy(player.getRotation());
    lie.stage='in';lie.t=0;lie.want=false;canvas.dataset.interiorLie='in';
    locomoting=false;player.anim.baseLayer.pause()}
  function endLie(){
    if(lie.stage!=='on')return;
    const s=bedG(-10.6);lie.fromP.copy(player.getPosition());lie.fromQ.copy(player.getRotation());
    lie.toP.set(s[0],floorAt('bedroom',s[0],s[1])-.39,s[1]);lie.toQ.setFromEulerAngles(0,Math.atan2(-BAX,BAY)*180/Math.PI+180,0);
    lie.stage='out';lie.t=0;lie.want=false;canvas.dataset.interiorLie='out'}
  function updateLie(step){
    const talk=globalThis.badaTalkUI,btn=ensureLieBtn();
    const talking=!!(globalThis.badaDialogue&&globalThis.badaDialogue.active);
    if(lie.stage){
      lie.t+=step;
      const dur=lie.stage==='in'?1.1:.9,a=Math.min(1,lie.t/dur),e=a*a*(3-2*a);
      if(lie.stage==='on'){
        const br=Math.sin(clock*1.6)*.045;player.setPosition(lie.toP.x,lie.toP.y+br,lie.toP.z);player.setRotation(lie.toQ);
        lie.zT-=step;
        if(lie.zT<=0&&talk){lie.zT=1.15;const n=document.createElement('div');n.className='kk-z';
          const sp=document.createElement('i');sp.textContent=(lie.zN=(lie.zN||0)+1)%2?'z':'Z';sp.style.fontSize=(lie.zN%2?26:34)+'px';n.appendChild(sp);talk.root.appendChild(n);
          lieHead.set(lie.toP.x+BAX*3.6,lie.toP.y+1.6,lie.toP.z-BAY*3.6);
          const sc=talk.screenOf(lieHead);if(sc.ok)talk.place(n,sc.x,sc.y-6);setTimeout(()=>n.remove(),2700)}
      }else{
        const p=new pc.Vec3().lerp(lie.fromP,lie.toP,e);p.y+=Math.sin(Math.PI*e)*(lie.stage==='in'?1.8:1.2);
        const q=new pc.Quat().slerp(lie.fromQ,lie.toQ,e);player.setPosition(p);player.setRotation(q);
        if(a>=1){
          if(lie.stage==='in'){lie.stage='on';lie.zT=.4;canvas.dataset.interiorLie='on'}
          else{lie.stage=null;canvas.dataset.interiorLie='';place('bedroom',lie.toP.x,lie.toP.z);player.setEulerAngles(0,Math.atan2(-BAX,BAY)*180/Math.PI+180,0);snapFollow()}}
      }
      if(lie.want&&lie.stage==='on')endLie();
      else if(lie.want)lie.want=false;
    }
    // the button: "눕기" near the bed, "일어나기" while sleeping
    const show=room==='bedroom'&&btn&&!travel&&!talking&&(lie.stage==='on'||(!lie.stage&&Math.hypot(player.getPosition().x-(rooms.bedroom.x+BEDX),player.getPosition().z-(rooms.bedroom.z-BEDY))<11));
    if(!btn)return;
    if(!show||lie.stage==='in'||lie.stage==='out'||(offer&&!lie.stage)){btn.classList.remove('on');talk.park(btn);return}
    const sp=btn.querySelector('span');const want=lie.stage==='on'?'일어나기':'눕기';if(sp&&sp.textContent!==want)sp.textContent=want;
    const R=rooms.bedroom;liePt.set(R.x+BEDX+BAX*-1,R.floorY+8.2,R.z-(BEDY+BAY*-1));
    const sc=talk.screenOf(liePt);
    if(sc.ok){talk.place(btn,talk.clampX(sc.x-64,128),talk.clampY(sc.y-50-10));btn.classList.add('on')}else{btn.classList.remove('on');talk.park(btn)}}
  // ---- observatory telescope: a "관찰하기" button near the scope, then a first-person view through one round eyepiece frame onto the real sea
  const obs={on:false,btn:null,ov:null,yaw:0,pitch:0,ty:0,tp:0,fade:0,drag:null,base:0};
  const SCOPEDIR=[Math.sin(-SCOPEYAW*Math.PI/180),-Math.cos(-SCOPEYAW*Math.PI/180)];   // game-space direction the tube points (x, z)
  {const st=document.createElement('style');st.textContent=`#kkScope{position:fixed;inset:0;z-index:60;opacity:0;pointer-events:none;transition:opacity .55s ease;touch-action:none;cursor:grab;
      --r:min(44vh,44vw);background:radial-gradient(circle at 50% 50%,transparent 0,transparent calc(var(--r) - 1px),#04070a calc(var(--r) + 1.2px))}
    #kkScope.on{opacity:1;pointer-events:auto}#kkScope:active{cursor:grabbing}
    #kkScope .rim{position:absolute;left:50%;top:50%;width:calc(var(--r)*2);height:calc(var(--r)*2);transform:translate(-50%,-50%);border-radius:50%;pointer-events:none;
      box-shadow:inset 0 0 0 2px rgba(205,225,215,.45),inset 0 0 38px 10px rgba(0,8,14,.62),0 0 0 6px rgba(70,84,92,.55)}
    #kkScope .xh{position:absolute;left:50%;top:50%;pointer-events:none;background:rgba(10,20,26,.38)}
    #kkScope .xh.v{width:1px;height:calc(var(--r)*2);transform:translate(-50%,-50%)}
    #kkScope .xh.h{height:1px;width:calc(var(--r)*2);transform:translate(-50%,-50%)}
    #kkScope .sx{position:absolute;right:0;top:0;transform-origin:100% 0;width:130px;height:130px;pointer-events:auto}
    #kkScope .sx .gbtn{position:absolute;right:98px;top:96px;width:130px;height:130px;border:0;padding:0;cursor:pointer}
    body.kk-obs #ghud,body.kk-obs .joy,body.kk-obs .buttons,body.kk-obs #kkOb,body.kk-obs .kk-go,body.kk-obs .kk-portal-btn,body.kk-obs .kk-lie,body.kk-obs .kk-obsbtn{opacity:0!important;visibility:hidden!important;pointer-events:none!important}`;document.head.appendChild(st)}
  function ensureObsUI(){
    if(obs.ov)return obs.ov;
    const ov=document.createElement('div');ov.id='kkScope';
    ov.innerHTML='<i class="rim"></i><i class="xh v"></i><i class="xh h"></i><div class="sx"><button type="button" class="glass gbtn ink" aria-label="닫기"><img src="ui/bn/a/gi-close.png" alt="" width="35.89" height="35.89"></button></div>';
    document.body.appendChild(ov);obs.ov=ov;
    const fit=()=>{const pt=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pt'));const k=pt>0?1/pt:.3734;ov.querySelector('.sx').style.transform=`scale(${k})`};fit();addEventListener('resize',fit);obs.fit=fit;
    ov.querySelector('.gbtn').addEventListener('click',e=>{e.stopPropagation();endObs()});
    for(const ev of ['pointerdown'])ov.querySelector('.sx').addEventListener(ev,e=>e.stopPropagation());
    ov.addEventListener('pointerdown',e=>{obs.drag={x:e.clientX,y:e.clientY};try{ov.setPointerCapture(e.pointerId)}catch(_){}});
    ov.addEventListener('pointermove',e=>{if(!obs.drag)return;const dx=e.clientX-obs.drag.x,dy=e.clientY-obs.drag.y;obs.drag.x=e.clientX;obs.drag.y=e.clientY;
      obs.ty=Math.max(-16,Math.min(56,obs.ty+dx*.07));obs.tp=Math.max(-13,Math.min(32,obs.tp+dy*.07))});
    const up=()=>{obs.drag=null};ov.addEventListener('pointerup',up);ov.addEventListener('pointercancel',up);
    addEventListener('keydown',e=>{if(!obs.on)return;if(e.code==='Escape')endObs();
      const k=3;if(e.code==='ArrowLeft'||e.code==='KeyA')obs.ty=Math.min(56,obs.ty+k);if(e.code==='ArrowRight'||e.code==='KeyD')obs.ty=Math.max(-16,obs.ty-k);
      if(e.code==='ArrowUp'||e.code==='KeyW')obs.tp=Math.min(32,obs.tp+k);if(e.code==='ArrowDown'||e.code==='KeyS')obs.tp=Math.max(-13,obs.tp-k)},true);
    return ov}
  function ensureObsBtn(){
    if(obs.btn)return obs.btn;const talk=globalThis.badaTalkUI;if(!talk)return null;
    const src=talk.root.querySelector('.ob-talk');if(!src)return null;
    const b=src.cloneNode(true);b.classList.remove('on');b.classList.add('kk-obsbtn');b.setAttribute('aria-label','관찰하기');const sp=b.querySelector('span');if(sp)sp.textContent='관찰하기';
    for(const ev of ['pointerdown','touchstart','mousedown'])b.addEventListener(ev,e=>e.stopPropagation());
    b.addEventListener('click',e=>{e.stopPropagation();startObs()});
    talk.root.appendChild(b);talk.park(b);obs.btn=b;return b}
  // sea creatures that swim past the dome: only shown (and only animated) while looking through the telescope
  const obsLife={root:null,loading:false,items:[]};
  async function ensureObsLife(){
    if(obsLife.root||obsLife.loading)return;obsLife.loading=true;
    try{
      const R=rooms.lab,root=new pc.Entity('Telescope sea life');root.enabled=false;app.root.addChild(root);
      const fishA=await load('assets/marine/fish_animated.glb','container'),jellyA=await load('assets/marine/crystal_jellyfish_leptomedusae.glb','container');
      const mk=(asset,size,raw,c,orient)=>{const pv=new pc.Entity('sea life');const m=asset.resource.instantiateRenderEntity();const k=size/raw;
        m.setLocalScale(k,k,k);m.setLocalPosition(-c[0]*k,-c[1]*k,-c[2]*k);m.setLocalEulerAngles(orient[0],orient[1],orient[2]);
        m.forEach(e=>{if(e.render){e.render.castShadows=false;e.render.receiveShadows=false;for(const mi of e.render.meshInstances){mi.material.cull=pc.CULLFACE_NONE;mi.material.update()}}});
        pv.addChild(m);root.addChild(pv);return pv};
      const base0=SCOPEYAW*Math.PI/180;
      // fish schools
      for(let g=0;g<4;g++){
        const a=base0+(g-1.5)*.42,dist=34+g%2*12+Math.random()*8;
        const gx=R.x+SCOPEX+Math.sin(-a)*dist*-1*-1,gz=R.z-SCOPEY-Math.cos(a)*dist,gy=R.floorY+(g%2?-3:4)+Math.random()*4;
        for(let i=0;i<7;i++)obsLife.items.push({pv:mk(fishA,2.1*(.8+Math.random()*.4),127.1,[-23.234,39.656,-22.164],[90,0,0]),kind:'fish',gx,gy,gz,r:5+Math.random()*4,w:(.28+Math.random()*.2)*(g%2?1:-1),ph:Math.random()*6.28,vy:Math.random()*6.28,ay:1+Math.random()*2.2})}
      for(let g=0;g<5;g++){
        const a=base0+(g-2)*.3,dist=26+Math.random()*20;
        obsLife.items.push({pv:mk(jellyA,2.1+Math.random()*.8,9.98,[.424,-4.173,.5],[0,0,90]),kind:'jelly',gx:R.x+SCOPEX+Math.sin(-a)*dist*-1*-1,gz:R.z-SCOPEY-Math.cos(a)*dist,gy:R.floorY+Math.random()*9,r:2+Math.random()*2,w:.12+Math.random()*.1,ph:Math.random()*6.28,vy:Math.random()*6.28,ay:2})}
      obsLife.root=root;
    }catch(err){canvas.dataset.obsLife='failed: '+err.message}
    obsLife.loading=false}
  function updateObsLife(t){
    if(!obsLife.root)return;
    for(const o of obsLife.items){
      const ph=o.ph+t*o.w,x=o.gx+Math.cos(ph)*o.r,z=o.gz+Math.sin(ph)*o.r,y=o.gy+Math.sin(t*.7+o.vy)*o.ay;
      o.pv.setPosition(x,y,z);
      const sg=Math.sign(o.w),vx=-Math.sin(ph)*sg,vz=Math.cos(ph)*sg;   // direction of travel along the circle
      o.pv.setEulerAngles(o.kind==='fish'?Math.sin(t*3+o.vy)*6:0,o.kind==='fish'?Math.atan2(-vx,-vz)*180/Math.PI+FISH_YAW:t*20,0)}}
  const FISH_YAW=0;
  const obsPos=new pc.Vec3(),obsPt=new pc.Vec3();
  function startObs(){
    if(obs.on||room!=='lab'||travel||!labDecoOn)return;
    const R=rooms.lab,sx=R.x+SCOPEX,sz=R.z-SCOPEY;
    obs.on=true;obs.base=SCOPEYAW;obs.yaw=obs.ty=0;obs.pitch=obs.tp=-5;
    // eye behind the eyepiece, looking along the tube
    obsPos.set(sx-SCOPEDIR[0]*5.2,R.floorY+.40+7.0,sz-SCOPEDIR[1]*5.2);
    if(labDeco.root)labDeco.root.enabled=false;   // the eye sits inside the tube: hide the telescope and the window furniture so nothing blocks the view
    player.forEach(e=>{if(e.render)e.render.enabled=false});
    obs.fog=[app.scene.fog.start,app.scene.fog.end];app.scene.fog.start=45;app.scene.fog.end=190;   // the telescope sees far: thin out the haze
    ensureObsLife().then(()=>{if(obs.on&&obsLife.root)obsLife.root.enabled=true});if(obsLife.root)obsLife.root.enabled=true;
    document.body.classList.add('kk-obs');ensureObsUI().classList.add('on');canvas.dataset.interiorObserve='on';
    for(const mark of footprints){mark.entity.enabled=false;mark.age=mark.life}
  }
  function endObs(){
    if(!obs.on)return;obs.on=false;
    player.forEach(e=>{if(e.render)e.render.enabled=true});
    if(labDeco.root)labDeco.root.enabled=true;
    if(obsLife.root)obsLife.root.enabled=false;
    if(obs.fog){app.scene.fog.start=obs.fog[0];app.scene.fog.end=obs.fog[1]}
    document.body.classList.remove('kk-obs');obs.ov&&obs.ov.classList.remove('on');canvas.dataset.interiorObserve='';
    camera.camera.nearClip=.1;snapFollow()}
  function updateObs(step){
    obs.t=(obs.t||0)+step;updateObsLife(obs.t);
    const k=1-Math.exp(-9*step);obs.yaw+=(obs.ty-obs.yaw)*k;obs.pitch+=(obs.tp-obs.pitch)*k;
    camera.setPosition(obsPos);camera.setEulerAngles(obs.pitch,obs.base+obs.yaw,0);
    camera.camera.fov=24;camera.camera.nearClip=.3}
  function updateObsButton(){
    const talk=globalThis.badaTalkUI,btn=ensureObsBtn();if(!btn)return;
    const talking=!!(globalThis.badaDialogue&&globalThis.badaDialogue.active);
    const R=rooms.lab,p=player.getPosition();
    const near=room==='lab'&&labDecoOn&&!travel&&!talking&&!obs.on&&Math.hypot(p.x-(R.x+SCOPEX),p.z-(R.z-SCOPEY))<9.5;
    if(!near||(offer&&near&&Math.hypot(p.x-(R.x+SCOPEX),p.z-(R.z-SCOPEY))>7)){btn.classList.remove('on');talk.park(btn);return}
    obsPt.set(R.x+SCOPEX,R.floorY+9.6,R.z-SCOPEY);const sc=talk.screenOf(obsPt);
    if(sc.ok){talk.place(btn,talk.clampX(sc.x-64,128),talk.clampY(sc.y-50-10));btn.classList.add('on')}else{btn.classList.remove('on');talk.park(btn)}}
  function update(rawX,rawZ,dt,runRequested=false){
    if(obs.on){globalThis.badaCamHold=true;updateObs(Math.min(dt,.05));return}
    globalThis.badaCamHold=!!(globalThis.badaDialogue&&globalThis.badaDialogue.active);
    if(lie.stage){if(lie.stage==='on'&&Math.hypot(rawX,rawZ)>.55)lie.want=true;rawX=0;rawZ=0}
    if(lie.want&&!lie.stage)startLie();
    const step=Math.min(dt,.05),mag=Math.hypot(rawX,rawZ);
    // 360° movement: the stick is always read against the CURRENT view (up = away from the camera, left = screen left ...)
    // and the character walks straight in that direction while its body turns to face it (updateCore).
    // The old version only ever walked forward along a slowly turning heading and swung the camera behind it; the swing
    // re-based the stick, so holding left/right chased its own tail: the body kept turning, the view kept swinging and
    // the walk flickered on and off. Now the camera only straightens up behind the character when the push is close to
    // "forward", so sideways and backward walks leave the view still.
    const wrapA=a=>((a+Math.PI*3)%(Math.PI*2))-Math.PI;
    const base=follow.yaw-follow.off,c=Math.cos(base),s=Math.sin(base);
    const m=Math.min(1,mag),tx=mag>.1?(rawX*c+rawZ*s)/mag*m:0,tz=mag>.1?(-rawX*s+rawZ*c)/mag*m:0;
    const ease=1-Math.exp(-14*step);   // soft start / stop and smooth direction changes
    follow.vx+=(tx-follow.vx)*ease;follow.vz+=(tz-follow.vz)*ease;
    const vm=Math.hypot(follow.vx,follow.vz),wx=vm>.04?follow.vx:0,wz=vm>.04?follow.vz:0;
    updateCore(wx,wz,dt,runRequested);
    updateLie(step);
    if(!follow.ready||follow.room!==room){follow.ready=true;follow.room=room;snapFollow()}
    if(travel&&travel.stage!=='loading'){const u=travel.u,want=Math.atan2(-u[0],-u[1])+follow.off*.6,d=wrapA(want-follow.yaw);follow.yaw+=d*(1-Math.exp(-2.4*step));follow.head=follow.yaw}
    else if(mag>.1&&!travel){
      const fwd=-rawZ/mag;   // 1 = pushing straight up
      if(fwd>.8){const want=Math.atan2(-tx,-tz)+follow.off,d=wrapA(want-follow.yaw);follow.yaw+=d*(1-Math.exp(-1.8*step))*(fwd-.8)/.2}
      follow.head=follow.yaw}
    else follow.head=follow.yaw;
    // near a tunnel mouth the camera turns by itself so the entrance is in view
    {const gm=guideMouth&&!travel?guideMouth:null,g=gm?1:0;follow.guide+=(g-follow.guide)*(1-Math.exp(-2.2*step));
     if(gm){const p=player.getPosition(),want=Math.atan2(-(gm[0]-p.x),-(gm[1]-p.z))+follow.off*.6;
       const d=((want-follow.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;follow.yaw+=d*(1-Math.exp(-2.0*step));follow.head=follow.yaw;
       follow.mx=gm[0];follow.mz=gm[1]}}
    updatePortalButton();updateObsButton();
    if(!globalThis.badaCamHold)placeFollow(1-Math.exp(-10*step),1-Math.exp(-3*step))}
  function previewRoom(id){travel=null;portalArmed=true;overlay.classList.remove('active');setRoom(id);
    place(id,rooms[id].x-2,rooms[id].z+(id==='lab'?11:5));
    player.setEulerAngles(0,35,0);snapFollow()}
  return {update,previewRoom,rooms,observe:{start:startObs,end:endObs,look(y,p){obs.ty=y;obs.tp=p},get on(){return obs.on}},lie:{start(){lie.want=true},end(){lie.want=true},get stage(){return lie.stage}},portals,floorAt,blocked,lockPortals(on){portalsLocked=!!on},get portalsLocked(){return portalsLocked},
    canOccupy(id,x,z,edge=1.3){const r=rooms[id];return !!r&&Math.hypot(x-r.x,z-r.z)<r.radius-edge&&!blocked(id,x,z)},
    get room(){return room},get transition(){return travel?.stage||'ready'}};
};
