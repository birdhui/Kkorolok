// The guide robot roams independently. Its model and expression clips come
// from the approved Guide_Robot_01 asset.
globalThis.createBadaGuideRobot=async function({app,pc,canvas,player,interior,load}){
  const asset=await load('../guide-robot-work/Guide_Robot_01.glb','container');
  const model=asset.resource.instantiateRenderEntity();
  const anchor=new pc.Entity('Guide robot roaming anchor');
  anchor.addChild(model);app.root.addChild(anchor);
  anchor.setLocalScale(2.1,2.1,2.1);
  model.forEach(e=>{if(!e.render)return;
    e.render.castShadows=true;e.render.receiveShadows=false;
    for(const mi of e.render.meshInstances){
      mi.castShadow=true;mi.receiveShadow=false;
      const material=mi.material.clone();
      material.name=`Guide robot matte ${mi.material.name}`;
      material.useMetalness=false;material.metalness=0;
      material.metalnessMap=null;material.glossMap=null;
      material.gloss=.035;material.specularMap=null;
      material.specular=new pc.Color(.008,.010,.012);
      material.clearCoat=0;material.reflectivity=0;
      material.useSkybox=false;material.update();
      mi.material=material;
    }
  });
  const clips=asset.resource.animations||[];
  model.addComponent('anim',{activate:true});
  for(const clip of clips)model.anim.assignAnimation(clip.resource?.name||clip.name,clip.resource||clip);
  model.anim.baseLayer.play('Guide_Robot_Default');

  // A soft floor contact sits under the real, room-lit moving mesh shadow.
  // The robot never calls the player's footprint emitter.
  const shadowAsset=await load('assets/interior_contact_shadow.png','texture');
  const shadowMat=new pc.StandardMaterial();
  shadowMat.diffuse=new pc.Color(.12,.18,.23);
  shadowMat.diffuseMap=shadowAsset.resource;
  shadowMat.opacityMap=shadowAsset.resource;shadowMat.opacityMapChannel='a';
  shadowMat.opacity=.22;shadowMat.useLighting=false;
  shadowMat.blendType=pc.BLEND_NORMAL;shadowMat.depthWrite=false;
  shadowMat.cull=pc.CULLFACE_NONE;shadowMat.update();
  const contact=new pc.Entity('Guide robot soft contact shadow');
  contact.addComponent('render',{type:'plane'});
  contact.render.castShadows=false;contact.render.receiveShadows=false;
  for(const mi of contact.render.meshInstances)mi.material=shadowMat;
  contact.setLocalScale(1.35,1,1.05);app.root.addChild(contact);

  // The emotion meshes stay unloaded until a later dialogue/event requests
  // one. The neutral robot therefore costs only its own model and shadow.
  const emotionFiles={happy:['Happy_Bubbles','Emotion_Happy_Loop','Robot_Eyes_Happy'],
    sad:['Sad_Raincloud','Emotion_Sad_Loop','Robot_Eyes_Sad'],
    angry:['Angry_Pressure','Emotion_Angry_Loop','Robot_Eyes_Angry']};
  const effects={};let emotion='neutral';
  async function setEmotion(next){
    if(next!=='neutral'&&!emotionFiles[next])return;
    if(next===emotion)return;
    for(const effect of Object.values(effects))effect.enabled=false;
    emotion=next;
    if(next==='neutral'){
      model.anim.baseLayer.transition('Guide_Robot_Default',.25);
      canvas.dataset.guideRobotEmotion='neutral';return;
    }
    const [file,animation,eyes]=emotionFiles[next];
    model.anim.baseLayer.transition(eyes,.25);
    if(!effects[next]){
      const fxAsset=await load(`../emotion-effects-work/exports/${file}.glb`,'container');
      const effect=fxAsset.resource.instantiateRenderEntity();
      effect.name=`Guide robot ${next} emotion`;
      effect.setLocalScale(1.07,1.07,1.07);
      model.addChild(effect);
      for(const e of [effect])e.forEach(part=>{if(part.render){part.render.castShadows=false;
        for(const mi of part.render.meshInstances){mi.castShadow=false;
          if(mi.material.blendType!==pc.BLEND_NONE)mi.material.depthWrite=false}}});
      const clip=fxAsset.resource.animations?.find(a=>(a.resource?.name||a.name)===animation);
      if(clip){effect.addComponent('anim',{activate:true});effect.anim.assignAnimation(animation,clip.resource||clip);effect.anim.baseLayer.play(animation)}
      effects[next]=effect;
    }
    for(const [name,effect] of Object.entries(effects))effect.enabled=name===next;
    canvas.dataset.guideRobotEmotion=next;
  }

  let seed=47121;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
  let room='hall',x=interior.rooms.hall.x+8,z=interior.rooms.hall.z+6;
  let goal=null,wait=0,clock=0,yaw=0,arrival=0;
  let roomChangeTimer=24+random()*18;
  // Dialogue / onboarding hooks: hold = stand still and turn to face someone; roomLock = never leave the current room.
  let hold=false,faceYaw=null,roomLock=false,parked=false,escape=false,hoverY=0;
  function clearLine(id,ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(d/.45));
    for(let i=0;i<=steps;i++){const t=i/steps;if(!interior.canOccupy(id,ax+(bx-ax)*t,az+(bz-az)*t,1.65))return false}
    return true;
  }
  function findOpen(id,px,pz){if(interior.canOccupy(id,px,pz,1.65))return [px,pz];
    for(let radius=1;radius<8;radius+=.75)for(let j=0;j<16;j++){
      const angle=j*Math.PI/8,tx=px+radius*Math.cos(angle),tz=pz+radius*Math.sin(angle);
      if(interior.canOccupy(id,tx,tz,1.65))return [tx,tz];
    }
    return [interior.rooms[id].x,interior.rooms[id].z];
  }
  [x,z]=findOpen(room,x,z);
  function chooseGoal(){
    const r=interior.rooms[room];
    for(let n=0;n<72;n++){
      const angle=random()*Math.PI*2,distance=3+random()*10;
      const tx=x+Math.cos(angle)*distance,tz=z+Math.sin(angle)*distance;
      if(interior.canOccupy(room,tx,tz,1.8)&&clearLine(room,x,z,tx,tz)){
        goal=[tx,tz];return;
      }
    }
    goal=null;wait=.7;
  }
  function enterRoom(id){
    room=id;goal=null;wait=.35;arrival=1.1;
    const doorway=id==='bedroom'?[interior.portals.bedroom.exit[0]-4,interior.portals.bedroom.exit[1]]:
      id==='lab'?[interior.portals.lab.exit[0]+4,interior.portals.lab.exit[1]]:
      [interior.rooms.hall.x+7,interior.rooms.hall.z+5];
    [x,z]=findOpen(id,...doorway);
    anchor.enabled=false;contact.enabled=false;
  }
  function update(dt){
    const step=Math.min(.05,Math.max(0,dt));clock+=step;
    // Room changes are on the robot's own timer. It keeps roaming when the
    // player leaves, and only travels while off camera so it never teleports
    // out of a visible room or appears to follow the player through a tunnel.
    roomChangeTimer-=step;
    if(roomChangeTimer<=0&&!roomLock){
      roomChangeTimer=24+random()*18;
      if(room!==interior.room)enterRoom(room==='hall'?(random()<.5?'bedroom':'lab'):'hall');
    }
    if(arrival>0)arrival-=step;
    const visible=room===interior.room&&arrival<=0;
    anchor.enabled=visible;contact.enabled=visible;
    if(wait>0)wait-=step;
    if(hold)goal=null;
    if(parked){goal=null;wait=1}
    if(!goal&&wait<=0&&arrival<=0&&!hold&&!parked)chooseGoal();
    if(hold&&faceYaw!==null){const delta=((faceYaw-yaw+540)%360)-180;yaw+=delta*(1-Math.exp(-9*step))}
    let gliding=false;
    if(goal&&arrival<=0){const dx=goal[0]-x,dz=goal[1]-z,d=Math.hypot(dx,dz);
      if(d<.24){goal=null;escape=false;wait=1.2+random()*2.5}
      else{
        const move=Math.min(d,1.55*step),nx=x+dx/d*move,nz=z+dz/d*move;
        if(escape||interior.canOccupy(room,nx,nz,1.65)){
          x=nx;z=nz;gliding=true;
          const target=Math.atan2(-dz,dx)*180/Math.PI+90;
          const delta=((target-yaw+540)%360)-180;
          yaw+=delta*(1-Math.exp(-5*step));
        }else{goal=null;wait=.2}
      }
    }
    const floor=interior.floorAt(room,x,z);
    hoverY+=((parked?4.0:0)-hoverY)*(1-Math.exp(-2.2*step));   // parked at the desk chair, the robot floats above it
    anchor.setPosition(x,floor+hoverY+.035*Math.sin(clock*2.5)+hoverY*.07*Math.sin(clock*1.7),z);
    anchor.setEulerAngles(0,yaw,0);
    contact.setPosition(x,floor+.024,z);
    // Contact stays under the body while the real shadow changes continuously
    // with the room light, heading and the robot's own hover animation.
    canvas.dataset.guideRobotPosition=[x.toFixed(2),anchor.getPosition().y.toFixed(2),z.toFixed(2)].join(',');
    canvas.dataset.guideRobotRoom=room;
    canvas.dataset.guideRobotVisible=String(visible);
    canvas.dataset.guideRobotMoving=String(gliding);
    canvas.dataset.guideRobotAvoidsFurniture='true';
    canvas.dataset.guideRobotFootprints='0';
    canvas.dataset.guideRobotShadow='room-light-360-and-soft-contact';
  }
  update(0);
  canvas.dataset.guideRobot='approved-glb';
  canvas.dataset.guideRobotEmotion='neutral';
  // Highest point of the posed robot (world y) — used to float UI above its head.
  function headTop(){let top=-1e9;model.forEach(e=>{if(!e.render)return;for(const mi of e.render.meshInstances){if(!mi.visible)continue;const a=mi.aabb;top=Math.max(top,a.center.y+a.halfExtents.y)}});return top}
  function bounds(){let lo=1e9,hi=-1e9;model.forEach(e=>{if(!e.render)return;for(const mi of e.render.meshInstances){const a=mi.aabb;lo=Math.min(lo,a.center.y-a.halfExtents.y);hi=Math.max(hi,a.center.y+a.halfExtents.y)}});return [lo,hi]}
  return {anchor,model,contact,update,setEmotion,headTop,bounds,
    setHold(on){hold=!!on;if(!hold)faceYaw=null},
    faceToward(tx,tz){faceYaw=Math.atan2(-(tz-z),tx-x)*180/Math.PI+90},
    lockRoom(on){roomLock=!!on},
    park(px,pz){x=px;z=pz;yaw=0;parked=true;goal=null;hoverY=4.0;anchor.setPosition(x,interior.floorAt(room,x,z)+hoverY,z)},
    unpark(){if(!parked)return;parked=false;const r=interior.rooms.hall,t=findOpen('hall',r.x+1,r.z-8.5);goal=t;escape=true;wait=0},
    get visible(){return anchor.enabled},
    get room(){return room}};
};
