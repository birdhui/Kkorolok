/* Foot-following swim VFX. Original model, rig, animations and camera are untouched.
   Bubbles use the supplied bubble_5_grayscale sprite in PlayCanvas particle emitters.
   The soft flow ribbon uses PlayCanvas' dynamic Mesh API and existing wake masks. */
globalThis.createBadaSwimVfxV02=async function({app,pc,player,camera,canvas,load,mode}){
  const showBubbles=mode==='bubbles'||mode==='combined';
  const showWake=mode==='wake'||mode==='combined';
  const assets=await Promise.all([
    load('../swim-vfx-kick-test-v01/assets/bubble_5_grayscale.png','texture'),
    load('../swim-vfx-kick-test-v01/assets/kenney_/smoke_01.png','texture'),
    load('../swim-vfx-kick-test-v01/assets/kenney_/trace_02.png','texture')
  ]);
  const [bubble5,smoke,trace]=assets.map(a=>a.resource);
  if(assets.some(a=>!a?.resource))throw Error('Swim VFX texture failed to load');
  canvas.dataset.swimVfxTextures=assets.map(a=>a.name||a.file?.url||'loaded').join('|');
  const bones=['Left','Right'].map(side=>player.findByName(`mixamorig:${side}ToeBase`)||player.findByName(`CC_Base_${side==='Left'?'L':'R'}_ToeBase`));
  if(bones.some(x=>!x))throw Error('Left/Right toe bone missing from the existing rig');
  const emitters=[];
  if(showBubbles){
    for(let side=0;side<2;side++)for(let fast=0;fast<2;fast++){
      const entity=new pc.Entity(`Swim ${side?'R':'L'} ${fast?'fast':'normal'} varied kick bubbles`);
      const alpha=new pc.Curve([0,0,.06,.55,.22,.68,.68,.38,1,0]);
      const small=fast?.006:.011,large=fast?.036:.065;
      const scale=new pc.Curve([0,small*.64,.12,small,.55,small*1.25,1,small*.92]);
      const scale2=new pc.Curve([0,large*.7,.12,large,.55,large*1.16,1,large]);
      entity.addComponent('particlesystem',{
        autoPlay:false,loop:false,localSpace:false,numParticles:fast?28:14,
        lifetime:fast?1.7:1.4,rate:fast?.008:.014,rate2:fast?.012:.022,
        emitterShape:pc.EMITTERSHAPE_BOX,emitterExtents:new pc.Vec3(fast?.32:.25,.18,fast?.42:.34),
        colorMap:bubble5,blendType:pc.BLEND_NORMAL,
        lighting:false,depthWrite:false,sort:pc.PARTICLESORT_DISTANCE,
        alphaGraph:alpha,scaleGraph:scale,scaleGraph2:scale2,
        velocityGraph:new pc.CurveSet([[0,-.16,1,-.27],[0,.13,1,.42],[0,-.13,1,-.26]]),
        velocityGraph2:new pc.CurveSet([[0,.16,1,.27],[0,.43,1,.88],[0,.13,1,.26]]),
        localVelocityGraph:new pc.CurveSet([[0,0,1,0],[0,0,1,0],[0,fast?-2.0:-1.25,1,fast?-1.0:-.58]]),
        localVelocityGraph2:new pc.CurveSet([[0,0,1,0],[0,0,1,0],[0,fast?-2.8:-1.75,1,fast?-1.5:-.9]])
      });
      app.root.addChild(entity);
      emitters.push({entity,side,fast,last:-100});
    }
  }
  // A few world-space, camera-facing flow patches. No circles, ring geometry or line primitives.
  const capacity=18,positions=new Float32Array(capacity*12),uvs=new Float32Array(capacity*8),
    colors=new Uint8Array(capacity*16),indices=new Uint16Array(capacity*6);
  const patches=Array.from({length:capacity},()=>({alive:false,age:0,life:0,point:new pc.Vec3(),velocity:new pc.Vec3(),dir:new pc.Vec3(),width:0,length:0,opacity:0}));
  for(let i=0;i<capacity;i++){
    uvs.set([0,0,1,0,1,1,0,1],i*8);
    let j=i*4;indices.set([j,j+1,j+2,j,j+2,j+3],i*6);
  }
  let wakeMesh=null,wakeMaterial=null,wakeCursor=0,wakeSpawned=0;
  if(showWake){
    wakeMaterial=new pc.ShaderMaterial({
      uniqueName:'BadaCC0SwimFlowV02',
      attributes:{vertex_position:pc.SEMANTIC_POSITION,vertex_texCoord0:pc.SEMANTIC_TEXCOORD0,vertex_color:pc.SEMANTIC_COLOR},
      vertexGLSL:`attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;attribute vec4 vertex_color;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;varying vec4 vColor;void main(void){vUv=vertex_texCoord0;vColor=vertex_color;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.0);}`,
      fragmentGLSL:`precision highp float;uniform sampler2D uSmoke;uniform sampler2D uTrace;uniform float uTime;varying vec2 vUv;varying vec4 vColor;
      void main(void){
        float across=1.0-abs(vUv.x*2.0-1.0);
        float ends=smoothstep(0.0,.17,vUv.y)*(1.0-smoothstep(.72,1.0,vUv.y));
        vec2 wobble=vec2(sin(vUv.y*11.0+uTime*3.3)*.053+sin(vUv.y*5.0-uTime*2.0)*.020, -uTime*.44);
        float cloud=texture2D(uSmoke, vec2(vUv.x*.92+.04,vUv.y*.71+.14)+wobble).a;
        float filament=texture2D(uTrace,vec2(vUv.x*.85+.075,vUv.y*.88+.06)+wobble*.58).a;
        float filament2=texture2D(uTrace,vec2(vUv.x*.91-.15,vUv.y*.78+.10)-wobble*.41).a;
        float broken=texture2D(uSmoke,vec2(vUv.x*.72+.10,vUv.y*.40+.25)-wobble*.33).a;
        float flow=clamp(cloud*1.65+filament*2.6+filament2*1.55+broken*.65,0.0,.90);
        float alpha=flow*pow(max(across,0.0),.65)*ends*vColor.a;
        if(alpha<.006)discard;
        vec3 water=mix(vec3(.30,.66,.74),vec3(.78,.93,.95),clamp((filament+filament2)*.75+cloud*.12,0.0,.8));
        gl_FragColor=vec4(water,alpha);
      }`
    });
    wakeMaterial.blendType=pc.BLEND_NORMAL;wakeMaterial.depthWrite=false;wakeMaterial.depthTest=true;wakeMaterial.cull=pc.CULLFACE_NONE;
    wakeMesh=new pc.Mesh(app.graphicsDevice);
    wakeMesh.setPositions(positions);wakeMesh.setUvs(0,uvs);wakeMesh.setColors32(colors);wakeMesh.setIndices(indices);wakeMesh.update();
    const entity=new pc.Entity('Swim wake CC0 advected flow trial');
    const mi=new pc.MeshInstance(wakeMesh,wakeMaterial);mi.cull=false;
    mi.setParameter('uSmoke',smoke);mi.setParameter('uTrace',trace);mi.setParameter('uTime',0);
    entity.addComponent('render',{meshInstances:[mi]});app.root.addChild(entity);
    wakeMaterial._trialMeshInstance=mi;
  }
  const lastY=[null,null],cooldown=[0,0],events=[];let clock=0,lastKick=-1,lastSpawnClock=-10,rootPrev=player.getPosition().clone();
  function spawn(side,toe,motion,speed){
    const backward=motion.lengthSq()>.0001?motion.clone().normalize().mulScalar(-1):new pc.Vec3(0,0,1);
    const sideName=side?'Right':'Left';
    const fast=canvas.dataset.swimState==='SwimFast';
    if(showBubbles){
      emitters.filter(e=>e.side===side&&e.fast===Number(fast)).forEach(e=>{
        // Toe position is sampled from the evaluated 23-bone Swim pose, not a fixed body offset.
        const p=toe.clone().add(backward.clone().mulScalar(.20));
        e.entity.setPosition(p);
        e.entity.lookAt(p.clone().add(backward));
        e.entity.particlesystem.reset();
        e.entity.particlesystem.play();
        e.last=clock;
      });
    }
    if(showWake)for(let k=0;k<(fast?4:3);k++){
      const p=patches[wakeCursor];wakeCursor=(wakeCursor+1)%capacity;
      p.alive=true;p.age=0;p.life=(fast?.72:.58)+k*.10;
      p.point.copy(toe).add(backward.clone().mulScalar(.48+k*.31));
      p.point.y+=(k-1)*.065;
      p.dir.copy(backward);
      p.velocity.copy(backward).mulScalar((fast?.7:.48)+k*.14);p.velocity.y=.045;
      p.width=(.32+k*.085)*Math.min(1.12,Math.max(.70,speed/2.5));
      p.length=((fast?2.1:1.65)+k*.33)*Math.min(1.25,Math.max(.76,speed/2.5));
      p.opacity=.27-k*.035;wakeSpawned++;
    }
    events.push({time:+clock.toFixed(3),foot:sideName,world:[toe.x,toe.y,toe.z].map(n=>+n.toFixed(3)),speed:+speed.toFixed(2)});
    if(events.length>40)events.shift();
    canvas.dataset.kickEvents=String(events.length);
  }
  function updateWake(dt){
    if(!showWake)return 0;
    const viewPos=camera.getPosition();let active=0;
    for(let i=0;i<capacity;i++){
      const p=patches[i];
      if(p.alive){p.age+=dt;if(p.age>=p.life)p.alive=false;else{
        p.point.add(p.velocity.clone().mulScalar(dt));p.velocity.y+=.05*dt;active++;
      }}
      const off=i*12,co=i*16,point=p.point;
      const toward=viewPos.clone().sub(point).normalize();
      const along=p.dir.clone().sub(toward.clone().mulScalar(p.dir.dot(toward)));
      if(along.lengthSq()<.00001)along.copy(camera.up);
      along.normalize();
      const right=new pc.Vec3().cross(along,toward).normalize();
      const life=p.age/(p.life||1);
      const halfW=p.width*(.65+life*.72)*.5,halfL=p.length*(.7+life*.65)*.5;
      const alpha=p.alive?Math.min(255,Math.round(255*p.opacity*Math.pow(1-life,1.4))):0;
      const signs=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(let v=0;v<4;v++){
        const sx=signs[v][0],sy=signs[v][1],j=off+v*3;
        positions[j]=point.x+sx*right.x*halfW+sy*along.x*halfL;
        positions[j+1]=point.y+sx*right.y*halfW+sy*along.y*halfL;
        positions[j+2]=point.z+sx*right.z*halfW+sy*along.z*halfL;
        colors.set([255,255,255,alpha],co+v*4);
      }
    }
    wakeMesh.setPositions(positions);wakeMesh.setColors32(colors);wakeMesh.update(pc.PRIMITIVE_TRIANGLES,false);
    wakeMaterial._trialMeshInstance.setParameter('uTime',clock);
    return active;
  }
  function update(dt){
    dt=Math.min(.05,dt);clock+=dt;
    const root=player.getPosition(),motion=root.clone().sub(rootPrev),speed=dt>0?motion.length()/dt:0;rootPrev.copy(root);
    const feet=bones.map(b=>b.getPosition().clone()),heights=feet.map(f=>f.y-root.y);
    const velocities=heights.map((h,i)=>lastY[i]===null?0:(h-lastY[i])/Math.max(dt,.001));
    for(let i=0;i<2;i++){
      cooldown[i]=Math.max(0,cooldown[i]-dt);
      if(canvas.dataset.moving==='true'&&speed>.15&&cooldown[i]===0&&lastKick!==i&&
        velocities[i]<-.23&&velocities[i]<velocities[1-i]-.08){
        spawn(i,feet[i],motion,speed);cooldown[i]=canvas.dataset.swimState==='SwimFast'?.24:.38;lastKick=i;lastSpawnClock=clock;
      }
      lastY[i]=heights[i];
    }
    // The fast clip's small flutter can skip the velocity threshold between
    // sampled frames. Keep its alternating toe bursts aligned to the posed
    // feet while avoiding a single, intermittent burst over a long swim.
    if(canvas.dataset.moving==='true'&&canvas.dataset.swimState==='SwimFast'&&speed>.15&&clock-lastSpawnClock>.33){
      const side=lastKick===0?1:0;
      spawn(side,feet[side],motion,speed);lastKick=side;lastSpawnClock=clock;
    }
    if(canvas.dataset.moving!=='true'){lastKick=-1;cooldown[0]=cooldown[1]=.25}
    const wakeCount=updateWake(dt);
    canvas.dataset.swimVfxActive=String(wakeCount);
    canvas.dataset.swimVfxSpawned=String(wakeSpawned);
    canvas.dataset.swimVfxBubbleEmitters=String(emitters.length);
  }
  return {update,events,bones,emitters,patches,assets:{bubble5,smoke,trace}};
};
