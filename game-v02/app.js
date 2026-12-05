/* Seabed planting + underwater motion trial. Source game and GLBs stay intact. */
(async()=>{
  const q=new URLSearchParams(location.search),stage=q.get('stage')||'full';
  const baseScale=Math.min(1,Math.max(.4,Number(q.get('baseScale')||1)));
  const environmentRefined=q.get('environment')!=='before';
  const pipelineFix=q.get('pipeline')==='fixed';
  const softShade=q.get('softShade')||'A';if(!['A','B','C'].includes(softShade))throw new Error('Unknown softShade');
  const focusPass=q.get('focusPass')!=='0';
  const playerMode=q.get('player')||'selected',selectedPlayer=playerMode==='selected',revised=playerMode!=='before',capture=q.get('capture')==='1',causticMode=q.get('caustics')||'world',cameraMode=q.get('cam')||'rear7';
  const deepSea=q.get('deepSea')!=='0';
  const abyss=deepSea&&(q.get('seaMood')||'abyss')==='abyss';
  const interiorMode=q.get('interior')==='1';
  const vfxMode=interiorMode||q.get('swimVfx')==='off'?'off':'bubbles',kickVfxEnabled=vfxMode==='bubbles';
  if(capture)document.body.classList.add('capture');if(q.get('ui')==='1')document.body.classList.add('ui');
  const canvas=document.querySelector('#scene'),status=document.querySelector('#status'),label=document.querySelector('#label');
  if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
  canvas.tabIndex=0;canvas.addEventListener('pointerdown',()=>canvas.focus());
  const app=new pc.Application(canvas,{graphicsDeviceOptions:{antialias:true}});app.graphicsDevice.maxPixelRatio=1;
  app.setCanvasFillMode(pc.FILLMODE_NONE);app.setCanvasResolution(pc.RESOLUTION_AUTO);
  const resize=()=>app.resizeCanvas(innerWidth,innerHeight);resize();addEventListener('resize',resize);
  const fogEnabled=stage!=='baseline',kelpEnabled=['kelp','snow','shafts','caustics','full'].includes(stage),snowEnabled=!interiorMode&&['snow','shafts','caustics','full'].includes(stage),raysEnabled=!interiorMode&&['shafts','caustics','full'].includes(stage),causticsEnabled=!interiorMode&&['caustics','full'].includes(stage),bubblesEnabled=!interiorMode&&['bubbles','full'].includes(stage);
  const waterColor=deepSea?new pc.Color(.018,.085,.16):new pc.Color(.025,.23,.31);
  app.scene.ambientLight=deepSea?new pc.Color(.14,.19,.25):new pc.Color(.18,.23,.27);
  app.scene.fog.type=fogEnabled?(focusPass?pc.FOG_LINEAR:pc.FOG_EXP):pc.FOG_NONE;
  app.scene.fog.color=deepSea?(focusPass?new pc.Color(.05,.15,.24):new pc.Color(.025,.105,.19)):new pc.Color(.055,.28,.36);
  app.scene.fog.density=fogEnabled?(deepSea?.017:.011):0;
  if(focusPass){app.scene.fog.start=12;app.scene.fog.end=52}
  if(['map','top'].includes(q.get('view'))){app.scene.fog.start=38;app.scene.fog.end=245}
  if(causticMode==='cookie'||causticMode==='hybrid'){
    app.scene.lighting.cookiesEnabled=true;
    app.scene.lighting.cookieAtlasResolution=1024;
  }
  const camera=new pc.Entity('Fixed third person trial camera');
  camera.addComponent('camera',{nearClip:.1,farClip:500,fov:57,clearColor:waterColor});app.root.addChild(camera);
  if(q.get('view')==='map'){camera.setPosition(112,105,132);camera.lookAt(new pc.Vec3(0,-12,0));camera.camera.fov=74}
  else if(q.get('view')==='top'){camera.setPosition(0,165,8);camera.lookAt(new pc.Vec3(0,-10,0));camera.camera.fov=75}
  else if(q.get('view')==='wide'){camera.setPosition(112,50,122);camera.lookAt(new pc.Vec3(0,22,0))}
  else if(q.get('view')==='baseShadow'){camera.setPosition(38,13,38);camera.lookAt(new pc.Vec3(4,2,0))}
  else{camera.setPosition(62,-3.0,70);camera.lookAt(new pc.Vec3(53,-5.2,56))}
  const frame=new pc.CameraFrame(app,camera.camera);frame.rendering.toneMapping=pc.TONEMAP_NEUTRAL;
  if(pipelineFix)frame.rendering.samples=4;frame.bloom.intensity=0;frame.taa.enabled=false;frame.ssao.type=pc.SSAOTYPE_NONE;frame.update();
  function light(name,type,rgb,intensity,pos,range){const e=new pc.Entity(name);e.addComponent('light',{type,color:new pc.Color(...rgb),intensity,range,castShadows:false});if(pos)e.setPosition(...pos);app.root.addChild(e);return e;}
  function addTrimRingIndirectLights(scale){
    const rings=[{name:'bedroom',x:-85.66,z:-15.61,y:38.50,r:23.49},{name:'main hall',x:-5.02,z:-.96,y:36.20,r:30.91},{name:'observatory',x:78.31,z:-15.59,y:37.41,r:23.49}];
    const positions=[],indices=[];
    for(const ring of rings){
      for(let side=0;side<4;side++){
        const base=positions.length/3,angle=side*Math.PI/2,segments=8,arc=.24;
        for(let i=0;i<=segments;i++){
          const theta=angle+(i/segments-.5)*arc,x=(ring.x+Math.cos(theta)*(ring.r+.08))*scale,z=(ring.z+Math.sin(theta)*(ring.r+.08))*scale;
          positions.push(x,(ring.y-.16)*scale,z,x,(ring.y+.16)*scale,z);
        }
        for(let i=0;i<segments;i++){const v=base+i*2;indices.push(v,v+1,v+2,v+1,v+3,v+2)}
      }
      light('STEP01 '+ring.name+' trim indirect fill','omni',[1,.88,.72],.22,[ring.x*scale,(ring.y+1)*scale,ring.z*scale],27*scale);
    }
    const mesh=new pc.Mesh(app.graphicsDevice);mesh.setPositions(positions);mesh.setIndices(indices);mesh.update();
    const material=new pc.StandardMaterial();material.diffuse=new pc.Color(1,.86,.67);material.emissive=new pc.Color(1,.86,.67);material.emissiveIntensity=.75;material.useLighting=false;material.opacity=.70;material.blendType=pc.BLEND_ADDITIVEALPHA;material.depthWrite=false;material.cull=pc.CULLFACE_NONE;material.update();
    const entity=new pc.Entity('STEP01 twelve curved outer trim light bars');entity.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,material)]});app.root.addChild(entity);
    return {bars:12,fillLights:3,triangles:indices.length/3};
  }
  const sun=light('underwater daylight','directional',deepSea?[.63,.78,1]:[.70,.87,1],deepSea?.64:.78);sun.setEulerAngles(35,18,0);
  light('main hall warm fill','omni',[1,.78,.52],1.75,[0,51,0],48);
  light('bedroom warm fill','omni',[1,.78,.52],1.75,[-85,51,-15],48);
  light('observatory warm fill','omni',[1,.78,.52],.9,[78,51,-15],35);
  // Models and textures are fetched by us (no engine retries) and handed to the engine as blobs.
  // Some hosts (the artifact host) answer 403 for .hdr/.glb and only serve the file under a .wasm suffix,
  // and refuse query strings on them: so no ?v= here, and whichever spelling worked first is tried first next time.
  const preferWasm={};   // per file type (.glb / .hdr / .png ...)
  const getBlob=async url=>{
    const ext=/\.(glb|hdr)$/.test(url)?'bin':url.split('.').pop(),tries=preferWasm[ext]?[url+'.wasm',url]:[url,url+'.wasm'];
    for(const u of tries){try{const r=await fetch(u);if(r.ok){preferWasm[ext]=u!==url;return r.blob()}}catch(e){}}
    throw new Error(`${url}: not found`)};
  const load=(url,type)=>getBlob(url).then(b=>new Promise((resolve,reject)=>{
    app.assets.loadFromUrlAndFilename(URL.createObjectURL(b),url.split('/').pop(),type,(err,a)=>err?reject(new Error(`${url}: ${String(err)}`)):resolve(a))}));
  const instances=root=>{const out=[];root.forEach(e=>{if(e.render)out.push(...e.render.meshInstances)});return out};
  function makeSnow(){
    const count=210,positions=new Float32Array(count*3),particles=[];let seed=7257;
    const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
    const origin=camera.getPosition(),lastCamera=origin.clone();
    for(let i=0;i<count;i++){const p={x:origin.x+(random()-.5)*42,y:origin.y+(random()-.5)*21,z:origin.z+(random()-.5)*38,speed:.10+random()*.28,phase:random()*6.283};particles.push(p);positions.set([p.x,p.y,p.z],i*3)}
    const material=new pc.ShaderMaterial({uniqueName:'TrialMarineSnowSoftGlow',attributes:{vertex_position:pc.SEMANTIC_POSITION},vertexGLSL:`attribute vec3 vertex_position;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;uniform vec3 view_position;varying float vAlpha;void main(void){vec4 p=matrix_model*vec4(vertex_position,1.0);float d=distance(p.xyz,view_position);gl_Position=matrix_viewProjection*p;gl_PointSize=clamp(195.0/max(d,8.0),3.0,9.0);vAlpha=.60*(1.0-smoothstep(13.0,58.0,d));}`,fragmentGLSL:`precision mediump float;varying float vAlpha;void main(void){float r=length(gl_PointCoord-vec2(.5));float halo=exp(-r*r*21.0)*.28;float core=exp(-r*r*105.0)*.55;float a=(halo+core)*vAlpha*(1.0-smoothstep(.37,.5,r));if(a<.008)discard;gl_FragColor=vec4(.72,.91,1.0,a);}`});
    material.blendType=pc.BLEND_NORMAL;material.depthWrite=false;material.cull=pc.CULLFACE_NONE;
    const mesh=new pc.Mesh(app.graphicsDevice);mesh.setPositions(positions);mesh.update(pc.PRIMITIVE_POINTS);
    const entity=new pc.Entity('Trial camera-local marine snow');const mi=new pc.MeshInstance(mesh,material);mi.cull=false;entity.addComponent('render',{meshInstances:[mi]});app.root.addChild(entity);
    return dt=>{const c=camera.getPosition(),dx=c.x-lastCamera.x,dz=c.z-lastCamera.z,travel=Math.hypot(dx,dz),fx=travel>.0001?dx/travel:0,fz=travel>.0001?dz/travel:-1;for(let i=0;i<count;i++){const p=particles[i];p.y-=p.speed*dt;p.x+=Math.sin(p.phase+performance.now()*.00024)*dt*.025;if(Math.abs(p.y-c.y)>12||Math.abs(p.x-c.x)>25||Math.abs(p.z-c.z)>24){p.y=c.y+(random()-.5)*20;p.x=c.x+fx*19+(random()-.5)*24;p.z=c.z+fz*19+(random()-.5)*24}positions.set([p.x,p.y,p.z],i*3)}lastCamera.copy(c);mesh.setPositions(positions);mesh.update(pc.PRIMITIVE_POINTS,false)};
  }
  async function makeRays(){
    const texture=(await load('soft_ray_mask.png','texture')).resource;
    const material=new pc.StandardMaterial();material.diffuse=new pc.Color(.78,.88,.80);material.diffuseMap=texture;material.opacityMap=texture;material.opacityMapChannel='a';material.opacity=.40;material.emissive=new pc.Color(.26,.34,.30);material.emissiveIntensity=.35;material.useLighting=false;
    material.blendType=pc.BLEND_ADDITIVEALPHA;material.depthWrite=false;material.depthTest=true;material.cull=pc.CULLFACE_NONE;material.update();
    let debugMaterial=null;if(q.has('debugRays')){debugMaterial=new pc.StandardMaterial();debugMaterial.diffuse=new pc.Color(1,0,0);debugMaterial.emissive=new pc.Color(1,0,0);debugMaterial.emissiveIntensity=1;debugMaterial.opacity=.8;debugMaterial.blendType=pc.BLEND_NORMAL;debugMaterial.cull=pc.CULLFACE_NONE;debugMaterial.depthTest=false;debugMaterial.depthWrite=false;debugMaterial.update()}
    [[58,55,3,0],[62,52,2.7,1]].forEach(([x,z,width,phase],i)=>{
      const dx=width*.42,dz=-width*.27,top=14,bottom=-19;
      const mesh=new pc.Mesh(app.graphicsDevice);
      mesh.setPositions([x-dx,bottom,z-dz,x+dx,bottom,z+dz,x+dx+4,top,z+dz-2,x-dx+4,top,z-dz-2]);
      mesh.setUvs(0,[0,0,1,0,1,1,0,1]);mesh.setIndices([0,1,2,0,2,3]);mesh.update();
      const e=new pc.Entity('Trial soft shaft '+(i+1));const mi=new pc.MeshInstance(mesh,debugMaterial||material);mi.cull=false;mi.setParameter('uPhase',phase);e.addComponent('render',{meshInstances:[mi]});app.root.addChild(e);
    });
  }
  function makeBubbles(player){
    const count=22,positions=new Float32Array(count*3),particles=[];let seed=23481;
    const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
    const origin=player.getPosition();
    for(let i=0;i<count;i++){const age=random()*1.8;const p={age,drift:random()*6.28,lifetime:1.1+random()*.9};particles.push(p);positions.set([origin.x+(random()-.5)*1.2,origin.y+age*.6,origin.z+1+age*.45],i*3)}
    const mat=new pc.ShaderMaterial({uniqueName:'TrialSwimBubbleTrail',attributes:{vertex_position:pc.SEMANTIC_POSITION},vertexGLSL:`attribute vec3 vertex_position;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;uniform vec3 view_position;varying float vAlpha;void main(void){vec4 p=matrix_model*vec4(vertex_position,1.0);float d=distance(p.xyz,view_position);gl_Position=matrix_viewProjection*p;gl_PointSize=clamp(100.0/max(d,5.0),2.3,6.5);vAlpha=.49*(1.0-smoothstep(25.0,70.0,d));}`,fragmentGLSL:`precision mediump float;varying float vAlpha;void main(void){float r=length(gl_PointCoord-vec2(.5));float ring=(smoothstep(.23,.34,r)-smoothstep(.40,.49,r));float core=(1.0-smoothstep(.06,.21,r))*.20;float a=(ring+core)*vAlpha;if(a<.02)discard;gl_FragColor=vec4(.79,.95,1.0,a);}`});
    mat.blendType=pc.BLEND_NORMAL;mat.depthWrite=false;mat.cull=pc.CULLFACE_NONE;
    const mesh=new pc.Mesh(app.graphicsDevice);mesh.setPositions(positions);mesh.update(pc.PRIMITIVE_POINTS);
    const e=new pc.Entity('Trial reusable swim bubble trail');const mi=new pc.MeshInstance(mesh,mat);mi.cull=false;e.addComponent('render',{meshInstances:[mi]});app.root.addChild(e);
    const update=dt=>{const o=player.getPosition();for(let i=0;i<count;i++){const p=particles[i];p.age+=dt*.55;if(p.age>p.lifetime)p.age=0;positions.set([o.x+Math.sin(p.drift+p.age*2)*(.25+p.age*.06),o.y-.3+p.age*.85,o.z+1.1+p.age*.65],i*3)}mesh.setPositions(positions);mesh.update(pc.PRIMITIVE_POINTS,false)};
    update.entity=e;return update;
  }
  async function makeCaustics(){
    const [surface,asset]=await Promise.all([fetch('caustics_surface.json').then(r=>r.json()),load('caustics_light_net.png','texture')]);
    const texture=asset.resource;texture.addressU=pc.ADDRESS_REPEAT;texture.addressV=pc.ADDRESS_REPEAT;
    const mesh=new pc.Mesh(app.graphicsDevice);mesh.setPositions(surface.positions);mesh.setUvs(0,surface.uvs);mesh.setIndices(surface.indices);mesh.update();
    const material=new pc.StandardMaterial();material.diffuse=new pc.Color(.88,.97,.90);material.diffuseMap=texture;material.opacityMap=texture;material.opacityMapChannel='a';material.opacity=.95;material.useLighting=false;material.blendType=pc.BLEND_ADDITIVEALPHA;material.depthWrite=false;material.cull=pc.CULLFACE_NONE;material.update();
    const overlay=new pc.Entity('Trial seabed caustic light net');const mi=new pc.MeshInstance(mesh,material);mi.cull=false;overlay.addComponent('render',{meshInstances:[mi]});app.root.addChild(overlay);
    let clock=0;return dt=>{clock+=dt;material.diffuseMapOffset.set(clock*.006,clock*.003);material.opacityMapOffset.set(clock*.006,clock*.003);material.update()};
  }
  async function makeCookieCaustics(){
    const [a,b]=await Promise.all([
      load('../caustics-cookie-test-v01/Blender_Caustics_Cookie_A.png','texture'),
      load('../caustics-cookie-test-v01/Blender_Caustics_Cookie_B.png','texture')]);
    const style=q.get('cookieStyle')||'distributed';
    const stronger=style==='strong';
    // Review-only long-range coverage: two overlapping, shadow-free projectors.
    // Their original Blender-derived irregular cookie textures and slow drift stay unchanged.
    const definitions=style==='distributed'?[
      {name:'Trial distributed caustic near seabed',texture:a.resource,position:[55,15,61],color:[.66,.87,.82],intensity:1.35,outer:27,inner:17,range:75,initial:0},
      {name:'Trial distributed caustic middle and distant seabed',texture:b.resource,position:[50,17,36],color:[.83,.88,.78],intensity:1.15,outer:43,inner:27,range:83,initial:21}
    ]:style==='hybrid'?[
      {name:'Trial hybrid caustic near projector',texture:a.resource,position:[54,22,59],color:[.62,.88,.85],intensity:1.95,outer:20,inner:15,range:70,initial:0}
    ]:style==='coverage'?[
      {name:'Trial caustic foreground',texture:a.resource,position:[54,22,59],color:[.62,.88,.85],intensity:1.95,outer:20,inner:15,range:70,initial:0},
      {name:'Trial caustic distant seabed',texture:b.resource,position:[42,34,27],color:[.87,.88,.76],intensity:.85,outer:37,inner:23,range:100,initial:21}
    ]:stronger?[
      {name:'Trial focused caustic cool',texture:a.resource,position:[54,22,59],color:[.62,.88,.85],intensity:1.95,outer:20,inner:15,initial:0},
      {name:'Trial focused caustic warm',texture:b.resource,position:[65,24,52],color:[.96,.88,.72],intensity:1.10,outer:20,inner:15,initial:21}
    ]:[
      {name:'Blender cookie caustic cool',texture:a.resource,position:[53,22,62],color:[.63,.88,.88],intensity:1.28,outer:41,inner:29,initial:0},
      {name:'Blender cookie caustic warm',texture:b.resource,position:[70,24,49],color:[1,.91,.72],intensity:.72,outer:39,inner:27,initial:21}
    ];
    const lights=definitions.map(d=>{
      d.texture.addressU=pc.ADDRESS_CLAMP_TO_EDGE;d.texture.addressV=pc.ADDRESS_CLAMP_TO_EDGE;
      const e=new pc.Entity(d.name);
      e.addComponent('light',{type:'spot',color:new pc.Color(...d.color),intensity:abyss?d.intensity*(focusPass?2.0:q.get('causticGlow')==='0'?2.45:3.15):deepSea?d.intensity*.84:d.intensity,range:d.range||70,
        innerConeAngle:d.inner,outerConeAngle:d.outer,castShadows:false,affectSpecularity:false,
        cookie:d.texture,cookieChannel:'rgb',cookieIntensity:focusPass?.78:1,cookieFalloff:true,
        cookieAngle:d.initial,cookieOffset:new pc.Vec2(0,0)});
      e.setPosition(...d.position);app.root.addChild(e);if(environmentRefined)e.light.intensity*=.62;return e;
    });
    // deep floor caustics: a light net that follows the swimmer just above the abyss floor
    const deepNet=new pc.Entity('Deep floor caustic');
    deepNet.addComponent('light',{type:'spot',color:new pc.Color(.6,.9,.95),intensity:0,range:150,innerConeAngle:26,outerConeAngle:40,castShadows:false,affectSpecularity:false,cookie:lights[1]?lights[1].light.cookie:lights[0].light.cookie,cookieChannel:'rgb',cookieIntensity:1,cookieFalloff:true,cookieAngle:0,cookieOffset:new pc.Vec2(0,0)});
    app.root.addChild(deepNet);
    let clock=0;const follow={x:0,z:0};
    return dt=>{
      clock+=dt;
      {const pp=player.getPosition(),k=Math.min(1,Math.max(0,(-60-pp.y)/60));
       if(k>0&&globalThis.badaTrench){const f=globalThis.badaTrench.floorAt(pp.x,pp.z);if(Number.isFinite(f)&&pp.y-f<170){deepNet.setPosition(pp.x,f+70,pp.z);deepNet.light.intensity=3.2*k;deepNet.light.cookieOffset=new pc.Vec2(clock*.02,clock*.011);deepNet.light.cookieAngle=Math.sin(clock*.13)*2;}else deepNet.light.intensity=0}
       else deepNet.light.intensity=0}
      lights[0].light.cookieOffset=new pc.Vec2(clock*.018,clock*.008);
      if(lights[1])lights[1].light.cookieOffset=new pc.Vec2(-clock*.012,clock*.014);
      lights[0].light.cookieAngle=Math.sin(clock*.15)*1.6;
      if(lights[1])lights[1].light.cookieAngle=21+Math.sin(clock*.12+.7)*1.2;
      // the projectors follow the swimmer (they used to sit over the arrival point only, so the floor elsewhere lost its caustics)
      const fp=player.getPosition();follow.x+=((fp.x-55)-follow.x)*Math.min(1,dt*2.5);follow.z+=((fp.z-61)-follow.z)*Math.min(1,dt*2.5);
      lights[0].setPosition(definitions[0].position[0]+follow.x+Math.sin(clock*.20)*2.5,definitions[0].position[1],definitions[0].position[2]+follow.z+Math.sin(clock*.14)*1.8);
      if(lights[1])lights[1].setPosition(definitions[1].position[0]+follow.x-Math.sin(clock*.17+.4)*2.0,definitions[1].position[1],definitions[1].position[2]+follow.z+Math.sin(clock*.12+.9)*2.2);
    };
  }
  async function makeWorldCaustics(sandMaterials,distantOnly=false){
    // Port of the Blender Ocean_Scene "Caustics" node group: two layers of animated Voronoi
    // distance-to-edge, domain-warped by slow noise, soft (1-d/0.16)^3 light lines, fading with depth.
    // The sand albedo also follows the Blender depth ramp (dark deep floor -> pale shallow sand).
    const glsl=`
uniform float uBadaCausticTime;
uniform vec3 uBadaCausticCamera;
vec2 bcHash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float bcNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  float a=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453),b=fract(sin(dot(i+vec2(1,0),vec2(12.9898,78.233)))*43758.5453);
  float c=fract(sin(dot(i+vec2(0,1),vec2(12.9898,78.233)))*43758.5453),d=fract(sin(dot(i+vec2(1,1),vec2(12.9898,78.233)))*43758.5453);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float bcEdge(vec2 x,float t){
  vec2 n=floor(x),f=fract(x),mg=vec2(0),mr=vec2(0);float md=8.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=.5+.5*sin(t+6.2831*bcHash(n+g));vec2 r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
  md=8.0;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(float(i),float(j));vec2 o=.5+.5*sin(t+6.2831*bcHash(n+g));vec2 r=g+o-f;vec2 dr=r-mr;if(dot(dr,dr)>.00001)md=min(md,dot(.5*(mr+r),normalize(dr)));}
  return md;}
float bcShallow(){return .75+.25*smoothstep(-60.0,6.0,vPositionW.y);}   // caustics now reach the whole shelf floor and the deep floor too (they used to fade out below y -44)
float bcLight(){
  vec2 p=vPositionW.xz;float t=uBadaCausticTime*.12;   // slow, calm drift
  vec2 w1=(vec2(bcNoise(p*.06+vec2(t*.5,0.)),bcNoise(p*.06+vec2(17.3,t*.5)))*1.6+vec2(bcNoise(p*.31+vec2(3.1,t)),bcNoise(p*.31+vec2(t,9.4)))*.9);
  vec2 w2=(vec2(bcNoise(p*.06+vec2(41.7,t*.35)),bcNoise(p*.06+vec2(t*.35,63.1)))*2.4+vec2(bcNoise(p*.22+vec2(7.7,t*.8)),bcNoise(p*.22+vec2(t*.8,2.2)))*1.3);
  float e1=bcEdge((p+w1)*.42,t*2.2),e2=bcEdge((p+w2)*.27+vec2(5.3,1.7),t*1.55);
  float c=pow(clamp(1.0-e1/.27,0.,1.),2.0)+.8*pow(clamp(1.0-e2/.27,0.,1.),2.0);   // softer, wider lines
  return c*pow(bcShallow(),2.2);}`;
    const emissive=`${glsl}
void getEmission(){
  float dist=distance(vPositionW,uBadaCausticCamera);
  float far=${distantOnly?'smoothstep(12.0,55.0,dist)':'1.0'}*(1.0-.75*smoothstep(25.0,95.0,dist));
  vec3 tint=vec3(.66,.90,.94);
  dEmission=tint*bcLight()*.19*far;
}`;
    const diffuse=`
uniform vec3 material_diffuse;
void getAlbedo(){
  float k=pow(smoothstep(-44.0,4.0,vPositionW.y),1.4);
  dAlbedo=mix(vec3(.15,.24,.32),vec3(.40,.52,.55),k);
}`;
    for(const m of sandMaterials){
      m.emissive=new pc.Color(1,1,1);m.emissiveIntensity=.001;
      const chunks=m.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
      chunks.set('emissivePS',emissive);
      if(q.get('sandRamp')!=='0')chunks.set('diffusePS',diffuse);
      m.setParameter('uBadaCausticCamera',[camera.getPosition().x,camera.getPosition().y,camera.getPosition().z]);
      m.setParameter('uBadaCausticTime',0);m.update();
    }
    // rocks, corals, plants and the swimmer get the very same moving light net (world-space, so the pattern is continuous across the sand)
    const extra=[],seen=new Set();
    const emissiveOther=amt=>`${glsl}
void getEmission(){
  float dist=distance(vPositionW,uBadaCausticCamera);
  if(dist>105.0){dEmission=vec3(0.0);return;}
  float far=1.0-.75*smoothstep(25.0,95.0,dist);
  float up=clamp(normalize(vNormalW).y*.75+.35,0.0,1.0);
  dEmission=vec3(.66,.90,.94)*bcLight()*${(amt*.55).toFixed(2)}*up*far;
}`;
    function add(mats,amt=.3){
      for(const m of mats){
        if(!m||seen.has(m)||m.name==='Sand'||m.blendType!==pc.BLEND_NONE||m.emissiveMap||(m.emissive&&(m.emissive.r+m.emissive.g+m.emissive.b)>.02&&m.emissiveIntensity>.01))continue;
        seen.add(m);m.emissive=new pc.Color(1,1,1);m.emissiveIntensity=.001;
        m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS',emissiveOther(amt));
        m.setParameter('uBadaCausticCamera',[camera.getPosition().x,camera.getPosition().y,camera.getPosition().z]);m.setParameter('uBadaCausticTime',0);m.update();extra.push(m)}
    }
    let clock=0;const fn=dt=>{clock+=dt;const c=camera.getPosition();for(const m of sandMaterials){m.setParameter('uBadaCausticTime',clock);m.setParameter('uBadaCausticCamera',[c.x,c.y,c.z])}
      for(const m of extra){m.setParameter('uBadaCausticTime',clock);m.setParameter('uBadaCausticCamera',[c.x,c.y,c.z])}};
    fn.add=add;return fn;
  }
  try{
    const hdr=(await load('../p1-small-test-v01/neutral_underwater_ibl.hdr','texture')).resource;
    const src=pc.EnvLighting.generateLightingSource(hdr);app.scene.envAtlas=pc.EnvLighting.generateAtlas(src);src.destroy();
    app.scene.skybox=null;const sky=app.scene.layers.getLayerById(pc.LAYERID_SKYBOX);if(sky)sky.enabled=false;app.scene.exposure=1;
    const normalTrial=q.get('normalTrial')||'B';if(!['B','D','E','F'].includes(normalTrial))throw new Error('Unknown normal trial');
    const normalTrialGlb=normalTrial==='D'?'../normal-surface-test-v01/D-safe-normals-control.glb':normalTrial==='E'?'../normal-surface-test-v01/E-face-curvature.glb':normalTrial==='F'?'../normal-surface-test-v01/F-rounded-boundary.glb':'assets/Bada_Player_AccuRig_Swim_Trial.glb';
    const [seaAsset,baseAsset,playerAsset,tunnelArchAsset]=await Promise.all([
      load('../game-ready-v01/exports/Bada_SeaEnvironment_v01.glb','container'),
      load(q.has('trialGLB')?'Bada_DeepSeaBase_Scaled065_Trial.glb':'../game-ready-v01/exports/Bada_DeepSeaBase_Mobile_v01.glb','container'),
      load(selectedPlayer?normalTrialGlb:'../swim-animation-test-v01/Player_SwimForward_Idle_Trial.glb','container'),
      load('assets/tunnel_arches_v04.glb','container')]);
    const sea=seaAsset.resource.instantiateRenderEntity(),base=baseAsset.resource.instantiateRenderEntity(),player=playerAsset.resource.instantiateRenderEntity();
    app.root.addChild(sea);app.root.addChild(base);app.root.addChild(player);
    const bind=[];player.forEach(e=>bind.push([e,e.getLocalPosition().clone(),e.getLocalRotation().clone(),e.getLocalScale().clone()]));
    const activeBaseScale=q.has('trialGLB')?1:baseScale;
    base.setLocalScale(activeBaseScale,activeBaseScale,activeBaseScale);
    // Reuse the previously approved-looking v04 exterior arches on both
    // passages. The original glass and interior walkway remain in the base.
    const tunnelArches=tunnelArchAsset.resource.instantiateRenderEntity();
    tunnelArches.name='STEP01 both tunnel exterior arches v04';
    tunnelArches.setLocalScale(activeBaseScale,activeBaseScale,activeBaseScale);
    tunnelArches.forEach(e=>{if(e.render){e.render.castShadows=false;e.render.receiveShadows=true}});
    app.root.addChild(tunnelArches);
    canvas.dataset.tunnelArches='v04:two-passages:five-arches-each';
    // STEP 01: keep only the architecture above each base skirt. The lower
    // skirts, old pillars and the main-hall submersible dock are hidden.
    // Both corridor cylinders imported with an opaque "Glass Clear Window" material.
    let hiddenSupports=0,hiddenSkirts=0,hiddenDock=0,transparentCorridors=0;
    base.forEach(e=>{
      if(!e.render)return;
      if(/PillarCollar|PillarFloo?t|SupportPillar/i.test(e.name)){e.enabled=false;hiddenSupports++;return}
      if(/BaseSkirt/i.test(e.name)){e.enabled=false;hiddenSkirts++;return}
      if(/^(?:DK_|LT_DK_|RT_DK_|STAIRCASE$)|DockingRoom_Shell/i.test(e.name)){e.enabled=false;hiddenDock++;return}
      if(!/^(?:Bedroom_Copy_)?Cylinder\.119$/.test(e.name))return;
      for(const mi of e.render.meshInstances){
        const m=mi.material.clone();m.name='STEP01_Transparent_Corridor_Glass';
        m.diffuse=new pc.Color(.65,.83,.88);m.opacity=.25;m.blendType=pc.BLEND_NORMAL;
        m.depthWrite=false;m.twoSidedLighting=true;m.cull=pc.CULLFACE_NONE;
        m.useMetalness=true;m.metalness=0;m.gloss=.28;m.reflectivity=.12;m.update();mi.material=m;
      }
      e.render.castShadows=false;transparentCorridors++;
    });
    canvas.dataset.baseTrial=JSON.stringify({hiddenSupports,hiddenSkirts,hiddenDock,transparentCorridors});
    canvas.dataset.trimLights=JSON.stringify(addTrimRingIndirectLights(activeBaseScale));
    const mapTrial=await createStep01Map({app,pc,sea,load,canvas});
    if(q.get('baseShadows')!=='off'){
      // A single soft shadow map: only opaque base architecture casts.
      // Seabed, rocks and coral receive the projection on their actual 3D form.
      let casters=0;
      sea.forEach(e=>{if(e.render){e.render.castShadows=false;e.render.receiveShadows=true}});
      base.forEach(e=>{if(!e.render)return;
        const name=e.name||'';
        const structural=e.enabled&&/BaseTrimRing|BaseWall|DomeFrame/i.test(name);
        e.render.castShadows=structural;e.render.receiveShadows=true;
        if(structural)casters++;
      });
      sun.light.castShadows=true;
      sun.light.shadowType=pc.SHADOW_PCF5_32F;
      sun.light.shadowResolution=1024;
      sun.light.shadowDistance=95;
      sun.light.shadowIntensity=.34;
      sun.light.numCascades=1;
      sun.light.normalOffsetBias=.02;
      canvas.dataset.baseShadowCasters=String(casters);
      canvas.dataset.baseShadowMethod='single real shadow map, PCF5';
    }
    // Keep the same previously reviewed P1 candidate across all stages.
    const sandMaterials=[];
    for(const mi of instances(sea))if(mi.material.name==='Sand'){const m=mi.material.clone();m.diffuseMap=null;m.diffuse=abyss?new pc.Color(.27,.39,.45):deepSea?new pc.Color(.67,.72,.69):new pc.Color(253/255,241/255,215/255);m.emissiveMap=null;m.emissive=new pc.Color(0,0,0);m.emissiveIntensity=0;m.useMetalness=true;m.metalness=0;m.gloss=.05;m.update();mi.material=m;sandMaterials.push(m)}
    // wider sea + south cliff into the abyss (deep_trench.js); shares the sand look and caustics
    if(!interiorMode&&deepSea&&sandMaterials.length&&globalThis.createBadaDeepTrench&&q.get('trench')!=='0'){
      const m=sandMaterials[0].clone();m.update();sandMaterials.push(m);
      globalThis.badaTrench=globalThis.createBadaDeepTrench({app,pc,sea,instances,material:m});
      canvas.dataset.trench=JSON.stringify(globalThis.badaTrench.bounds);
    }
    if(deepSea){const reefMaterials=new Map();let reefCount=0;
      for(const mi of instances(sea))if(/^(Glow_)?Reef_/i.test(mi.node.name||'')){
        const source=mi.material;let m=reefMaterials.get(source);
        if(!m){m=source.clone();m.name=`Trial_DeepSea_${source.name}`;m.diffuse=new pc.Color(.84,.86,.91);m.useMetalness=true;m.metalness=0;m.gloss=Math.min(m.gloss,focusPass?.08:.15);if(focusPass){m.glossMap=null;m.specularMap=null}m.emissiveIntensity=Math.min(m.emissiveIntensity,focusPass?.18:.42);m.update();reefMaterials.set(source,m)}
        mi.material=m;reefCount++
      }
      canvas.dataset.deepReefMeshes=String(reefCount)
      // Keep the existing seabed layout while nudging local coral volume:
      // rock-adjacent reef stays fuller; isolated pieces recede gently.
      const reefEntities=[],rockPositions=[];
      sea.forEach(e=>{if(!e.render)return;const n=e.name||'',p=e.getPosition();
        if(/^Rock_/i.test(n))rockPositions.push(p.clone());
        if(/^Reef_/i.test(n))reefEntities.push(e)
      });
      let adjusted=0;
      for(const e of reefEntities){const p=e.getPosition();if(Math.hypot(p.x-55,p.z-61)>55)continue;
        let nearest=Infinity;for(const r of rockPositions){const d=Math.hypot(p.x-r.x,p.z-r.z);if(d<nearest)nearest=d}
        const inTravelLane=focusPass&&p.z>42&&p.z<70&&Math.abs(p.x-55)<10;
        const factor=inTravelLane?.48:nearest<8?1.07:nearest>12?(focusPass?.62:.90):1;
        if(factor!==1){const s=e.getLocalScale();e.setLocalScale(s.x*factor,s.y*factor,s.z*factor);adjusted++}
      }
      canvas.dataset.deepReefVolumeAdjusted=String(adjusted);
      const reefMoves={
        'Reef_03.i.023':[50.5,-4.7,37.2],
        'Reef_03.i.024':[53.5,-4.7,36.7]
      };
      let moved=0;for(const e of reefEntities){const p=reefMoves[e.name];if(p){e.setPosition(...p);moved++}}
      canvas.dataset.deepReefRelocated=String(moved);
      if(focusPass){
        const rockMats=new Map();
        for(const mi of instances(sea))if(/^Rock_/i.test(mi.node.name||'')){
          const source=mi.material;let m=rockMats.get(source);
          if(!m){m=source.clone();m.name=`FocusRock_${source.name}`;m.gloss=Math.min(Number.isFinite(m.gloss)?m.gloss:.12,.12);m.glossMap=null;m.specularMap=null;if(Number.isFinite(m.bumpiness))m.bumpiness=Math.min(m.bumpiness,.3);m.useMetalness=true;m.metalness=0;m.update();rockMats.set(source,m)}
          mi.material=m;
        }
      }
    }
    if(abyss&&q.get('surfacePools')!=='0'){
      // Local pools of refracted surface light illuminate existing geometry.
      // No emissive sand, coral repaint, or extra mesh is introduced.
      const pools=[
        {name:'Trial scattered light near rock and coral',position:[59,-14,57],color:[.49,.79,.85],intensity:1.15,range:14},
        {name:'Trial distant scattered light by reef',position:[48,-10,48],color:[.40,.68,.79],intensity:.75,range:14}
      ];
      for(const d of pools){
        const e=new pc.Entity(d.name);
        e.addComponent('light',{type:'omni',color:new pc.Color(...d.color),intensity:d.intensity,range:d.range,
          castShadows:false,affectSpecularity:false});
        e.setPosition(...d.position);app.root.addChild(e);
      }
      canvas.dataset.surfaceLightPools=String(pools.length);
    }
    const frameTexture=(await load('../p1-small-test-v01/bakes/P1_Frame_Color.png','texture')).resource;
    for(const mi of instances(base)){if(mi.material.name==='Bada_GameGlass_AlphaBlend'){const m=mi.material.clone();m.opacity=.12;m.blendType=pc.BLEND_NORMAL;m.depthWrite=false;m.update();mi.material=m}else if(mi.material.name==='Brushed metal'&&mi.node.name==='MH_DomeFrame'){const m=mi.material.clone();m.diffuseMap=frameTexture;m.diffuse=new pc.Color(1,1,1);m.useMetalness=true;m.metalness=.25;m.gloss=.22;m.emissiveIntensity=0;m.update();mi.material=m}}
    // Retain glass and light emitters; soften glossy opaque furnishings and structures.
    const matteMaterials=new Map();
    for(const mi of [...instances(sea),...instances(base)]){
      const source=mi.material,name=source.name||'';
      if(source.blendType!==pc.BLEND_NONE||/glass|water|light|glow|emiss/i.test(name)||name.startsWith('STEP01_Outcrop_'))continue;
      if(source.gloss<=.2&&source.useMetalness&&source.metalness===0)continue;
      let matte=matteMaterials.get(source);
      if(!matte){matte=source.clone();matte.gloss=Math.min(source.gloss,.2);matte.useMetalness=true;matte.metalness=0;matte.update();matteMaterials.set(source,matte)}
      mi.material=matte;
    }
    if(environmentRefined){
      const materials=new Map(),casters=[];let rocks=0,corals=0;
      for(const mi of instances(sea)){
        const name=mi.node.name||'',rock=/^Rock_/i.test(name),coral=/^(Glow_)?(Reef|Plant)_/i.test(name);
        if(!rock&&!coral)continue;
        const source=mi.material,key=(rock?'rock:':'coral:')+source.id;let m=materials.get(key);
        if(!m){m=source.clone();m.name='SoftEnvironment_'+source.name;m.useMetalness=true;m.metalness=0;m.metalnessMap=null;m.emissiveMap=null;m.emissiveIntensity=0;m.glossInvert=false;m.gloss=rock?.12:.17;m.glossMap=null;m.specularMap=null;m.reflectivity=rock?.025:.04;m.clearCoat=0;m.bumpiness=rock?.10:.14;
          if(rock){m.diffuse=new pc.Color(.82,.88,.92);m.normalMap=null;}
          else {m.diffuse=new pc.Color(.82,.84,.86);m.emissiveIntensity=Math.min(m.emissiveIntensity,.06);}
          m.update();materials.set(key,m);
        }
        mi.material=m;mi.receiveShadow=true;rock?rocks++:corals++;
        const p=mi.aabb.center,d=Math.hypot(p.x-55,p.z-61);
        if(d<28)casters.push({mi,d,rock});
      }
      casters.sort((a,b)=>a.d-b.d);for(const {mi} of casters.slice(0,24))mi.castShadow=true;
      sun.light.shadowIntensity=.26;sun.light.shadowDistance=65;
      canvas.dataset.environmentRefined=JSON.stringify({rocks,corals,shadowCasters:Math.min(24,casters.length),materials:materials.size});
    }
    player.setPosition(50,-6.0,100);player.setEulerAngles(0,selectedPlayer&&normalTrial==='B'?180:145,0);
    // The selected GLB's root already carries a 0.0048 import scale.
    if(selectedPlayer)player.setLocalScale(.0048*1.79*2,.0048*1.79*2,.0048*1.79*2);
    // The selected GLB keeps both an earlier simplified Swim (index 2) and
    // the original Mixamo kick cycle (index 4). Use the latter for propulsion.
    const animations=playerAsset.resource.animations;
    const findClip=name=>animations.find(a=>a.name===name||a.resource?.name===name);
    const forward=selectedPlayer?(findClip('Swim_Forward_AccuRig')||findClip('Swim_Forward_CharacterFit')||findClip('Swim_Mixamo_Source')):animations[4];
    const fast=selectedPlayer?(findClip('Swim_Fast_AccuRig')||findClip('Swim_Forward_Fast')):forward;
    const idle=selectedPlayer?(findClip('Swim_Idle_Treading_Water_AccuRig')||findClip('Swim_Idle_Treading_Water')):animations[5];
    if(!forward||!fast||!idle)throw new Error(`Player swim/fast/idle animation is missing: ${animations.map(a=>`${a.name}:${a.resource?.name}`).join(', ')}`);
    player.addComponent('anim',{activate:true});player.anim.assignAnimation('SwimForward',forward.resource||forward);player.anim.assignAnimation('SwimFast',fast.resource||fast);player.anim.assignAnimation('SwimIdle',idle.resource||idle);player.anim.baseLayer.play('SwimForward');
    if(!selectedPlayer&&revised){const [color,mr]=await Promise.all([load('../underwater-atmosphere-test-v01/textures/Player_B_Refined.png','texture'),load('../underwater-atmosphere-test-v01/textures/Player_B_Refined_MR.png','texture')]);for(const mi of instances(player)){const m=mi.material.clone();m.diffuseMap=color.resource;m.glossMap=mr.resource;m.glossMapChannel='g';m.glossInvert=true;m.bumpiness=.45;m.useMetalness=true;m.metalness=0;m.update();mi.material=m}}
    else if(!selectedPlayer){const [color,mr]=await Promise.all([load('../player-integration-test-v01/textures/Player_B_SoftColor.png','texture'),load('../player-integration-test-v01/textures/Player_BC_MetallicRoughness.png','texture')]);for(const mi of instances(player)){const m=mi.material.clone();m.diffuseMap=color.resource;m.glossMap=mr.resource;m.glossMapChannel='g';m.glossInvert=true;m.bumpiness=.65;m.useMetalness=true;m.metalness=0;m.update();mi.material=m}}
    if(selectedPlayer&&focusPass&&!pipelineFix&&q.get('softCharacter')!=='0'){
      const aoTexture=softShade==='C'?(await load('../soft-shading-test-v01/white-ao-trigger.png','texture')).resource:null;
      const contactNodes=aoTexture?['mixamorig:Neck','mixamorig:LeftShoulder','mixamorig:RightShoulder'].map(n=>player.findByName(n)):[];
      const contactMaterials=[];
      for(const mi of instances(player)){
        const m=mi.material.clone();m.name=`SoftWorld_${m.name}`;
        m.diffuse=new pc.Color(.82,.89,.91);m.useMetalness=false;m.specular=new pc.Color(.012,.016,.018);
        m.gloss=Math.min(Number.isFinite(m.gloss)?m.gloss:.025,.025);
        m.glossMap=null;m.specularMap=null;
        if(Number.isFinite(m.bumpiness))m.bumpiness=Math.min(m.bumpiness,.28);
        m.clearCoat=0;m.emissiveIntensity=0;
        if(softShade!=='A')m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('lightDiffuseLambertPS',`float getLightDiffuse(vec3 worldNormal, vec3 viewDir, vec3 lightDirNorm){float n=dot(worldNormal,-lightDirNorm);return clamp((n+0.28)/1.28,0.0,1.0);}`);
        if(aoTexture){
          m.aoMap=aoTexture;m.aoMapUv=0;m.aoMapChannel='r';m.aoIntensity=1;
          m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('aoPS',`uniform vec3 uBadaContactNeck;uniform vec3 uBadaContactLeft;uniform vec3 uBadaContactRight;void getAO(){float n=exp(-dot(vPositionW-uBadaContactNeck,vPositionW-uBadaContactNeck)/0.025);float l=exp(-dot(vPositionW-uBadaContactLeft,vPositionW-uBadaContactLeft)/0.045);float r=exp(-dot(vPositionW-uBadaContactRight,vPositionW-uBadaContactRight)/0.045);dAo=1.0-0.07*clamp(n+l+r,0.0,1.0);}`);
          contactMaterials.push(m);
        }
        m.update();mi.material=m;
      }
      if(contactMaterials.length)app.on('update',()=>{const pts=contactNodes.map(n=>n?n.getPosition():player.getPosition());for(const m of contactMaterials){m.setParameter('uBadaContactNeck',[pts[0].x,pts[0].y,pts[0].z]);m.setParameter('uBadaContactLeft',[pts[1].x,pts[1].y,pts[1].z]);m.setParameter('uBadaContactRight',[pts[2].x,pts[2].y,pts[2].z]);}});
      canvas.dataset.characterSurface=`soft-world-${softShade}`;
    }
    if(selectedPlayer&&focusPass&&!pipelineFix){
      const upper=light('Trial soft swimmer upper light','omni',[.58,.72,.83],.32,[55,-2,60],6);
      const lower=light('Trial soft swimmer teal fill','omni',[.22,.54,.57],.25,[55,-7,61],4.5);
      upper.light.affectSpecularity=false;lower.light.affectSpecularity=false;
      app.on('update',()=>{const p=player.getPosition();upper.setPosition(p.x+1,p.y+2.8,p.z-.8);lower.setPosition(p.x,p.y-1.8,p.z+.4)});
      canvas.dataset.characterLighting='upper-soft-plus-lower-teal-fill';
    }
    const helmetMode=q.get('helmet')||'off';
    if(!['off','dynamic','mobile'].includes(helmetMode))throw new Error('Unknown helmet trial mode '+helmetMode);
    const helmetTrial=helmetMode==='off'?null:await globalThis.createBadaHelmetTrial({app,pc,player,camera,frame,load,mode:helmetMode,canvas});
    if(helmetTrial)app.on('update',()=>helmetTrial.update());
    const kelpControllers=[],kelpRoots=[];
    const kelpReview=q.get('kelpReview')||'allLightSage',replaceKelp=['A','B','C','allLightSage'].includes(kelpReview);
    const ribbonMode=q.get('ribbon')||'existing';
    const ribbonReview=['existing','static','sway','final'].includes(ribbonMode);
    if(!ribbonReview)throw new Error(`Unknown ribbon review mode: ${ribbonMode}`);
    const ribbonControllers=[],ribbonPlants=[];
    if(kelpEnabled&&!replaceKelp){
      const placements=await(await fetch('kelp_placements.json')).json();
      const names=[...new Set(placements.map(p=>p.asset))];
      const assets=Object.fromEntries(await Promise.all(names.map(async n=>[n,await load(`../kelp-assets-v01/exports/${n}.glb`,'container')])));
      for(const [i,p] of placements.entries()){
        // This isolated comparison swaps two plants in place; production assets stay untouched.
        if(ribbonMode!=='existing' && (i===2||i===3))continue;
        const asset=assets[p.asset],plant=asset.resource.instantiateRenderEntity();plant.name=`Planted ${p.asset} ${i}`;
        const position=focusPass&&i===16?[68,p.y,60]:focusPass&&i===11?[47,p.y,52]:[p.x,p.y,p.z];
        plant.setPosition(...position);plant.setLocalScale(p.scale*2.3,p.scale*2.3,p.scale*2.3);plant.setEulerAngles(0,p.rotation,0);app.root.addChild(plant);kelpRoots.push(plant);
        const clip=asset.resource.animations[0];if(clip){plant.addComponent('anim',{activate:true});plant.anim.assignAnimation('SwayLoop',clip.resource||clip);plant.anim.baseLayer.play('SwayLoop');plant.anim.baseLayer.activeStateCurrentTime=(i*.47)%4;kelpControllers.push(plant.anim)}
      }
      if(ribbonMode!=='existing'){
        const definitions=[
          {asset:'Bada_RibbonKelp_Sage_Stem_A',position:[48,-7.259,45],scale:1.55,rotation:0},
          {asset:'Bada_RibbonKelp_MutedTeal_Stem_B',position:[60,-8.327,47],scale:1.55,rotation:0}
        ];
        for(const [i,d] of definitions.entries()){
          const asset=await load(`../ribbon-kelp-integrated-test-v01/exports/${d.asset}.glb`,'container');
          const plant=asset.resource.instantiateRenderEntity();plant.name=`Review ribbon ${d.asset}`;
          plant.setPosition(...d.position);plant.setLocalScale(d.scale,d.scale,d.scale);plant.setEulerAngles(0,d.rotation,0);app.root.addChild(plant);kelpRoots.push(plant);
          ribbonPlants.push(plant);
          const clip=asset.resource.animations[0];
          if(clip){plant.addComponent('anim',{activate:true});plant.anim.assignAnimation('SwayLoop',clip.resource||clip);plant.anim.baseLayer.play('SwayLoop');
            plant.anim.baseLayer.activeStateCurrentTime=(ribbonMode==='static'?0:1)+i*.14;
            if(ribbonMode==='static')plant.anim.baseLayer.pause();else ribbonControllers.push(plant.anim)}
        }
      }
    }
    if(q.has('kelpCandidate')){
      const candidates={original:'KelpWall_Original_Normalized_Review.glb',sage:'KelpWall_Sage_Trial.glb',teal:'KelpWall_MutedTeal_Trial.glb'};
      const choice=q.get('kelpCandidate');
      if(!candidates[choice])throw new Error(`Unknown kelp candidate: ${choice}`);
      const candidateAsset=await load(`../kelp-replacement-test-v01/${candidates[choice]}`,'container');
      const candidate=candidateAsset.resource.instantiateRenderEntity();
      candidate.name=`Review-only KelpWall ${choice}`;
      candidate.setPosition(61,-11.38,52);
      app.root.addChild(candidate);
      canvas.dataset.kelpCandidate=choice;
      const candidateMeshes=instances(candidate);
      canvas.dataset.kelpCandidateMeshCount=String(candidateMeshes.length);
      canvas.dataset.kelpCandidateAabb=JSON.stringify(candidateMeshes.map(mi=>({center:[mi.aabb.center.x,mi.aabb.center.y,mi.aabb.center.z],halfExtents:[mi.aabb.halfExtents.x,mi.aabb.halfExtents.y,mi.aabb.halfExtents.z]})));
    }
    const heightMode=q.get('kelpHeight')||'final';
    const heightControllers=[];
    if(heightMode&&!replaceKelp){
      if(!['source','tallStatic','tallSway','final'].includes(heightMode))throw new Error(`Unknown height review: ${heightMode}`);
      const source=heightMode==='source';
      const file=source?'../kelp-replacement-test-v01/KelpWall_Sage_Trial.glb':'../kelp-height-test-v01/KelpWall_Sage_Tall170_Sway_Trial.glb';
      const asset=await load(file,'container');
      const plant=asset.resource.instantiateRenderEntity();plant.name=`Review original-shape kelp ${heightMode}`;
      const grounded=q.get('plantGround')!=='0';
      plant.setPosition(focusPass?65:grounded?60:61,grounded?-12.05:-11.38,focusPass?48:52);
      if(grounded)plant.setEulerAngles(0,-40,0);
      app.root.addChild(plant);kelpRoots.push(plant);
      const clip=asset.resource.animations?.[0];
      if(clip){plant.addComponent('anim',{activate:true});plant.anim.assignAnimation('GentleSway',clip.resource||clip);plant.anim.baseLayer.play('GentleSway');
        if(heightMode==='tallStatic')plant.anim.baseLayer.pause();else heightControllers.push(plant.anim)}
      canvas.dataset.kelpHeight=heightMode;
      canvas.dataset.kelpHeightMeshes=String(instances(plant).length);
      canvas.dataset.plantGround=grounded?'terrain-aligned-and-buried-0.1m':'previous-placement';
    }
    if(kelpEnabled&&replaceKelp){
      // Full placement-set replacement is isolated to this review mode. The
      // original 19 modular plants and extra height-test plant are not loaded.
      const asset=await load('../kelp-height-test-v01/KelpWall_Sage_Tall170_Sway_Trial.glb','container');
      const placements=await(await fetch('kelp_placements.json')).json();
      const variants={A:[.68,.82,.66],B:[.74,.77,.57],C:[.58,.80,.79],allLightSage:[.66,.79,.65]};
      const selected=kelpReview==='allLightSage'?placements:[0,2,4,5,15,18].map(i=>placements[i]);
      if(kelpReview!=='allLightSage')selected.push({x:60,y:-12.05,z:52,rotation:-40});
      let sharedMaterial=null;
      for(const [i,p] of selected.entries()){
        const plant=asset.resource.instantiateRenderEntity();plant.name=`Review unified kelp ${kelpReview} ${i}`;
        const scale=kelpReview==='allLightSage'?p.scale*(focusPass&&p.z>42&&p.z<70&&Math.abs(p.x-55)<10?.68:.84):[.81,.98,.88,1.05,.78,.94,.91][i];
        plant.setPosition(p.x,p.y,p.z);plant.setLocalScale(scale,scale,scale);plant.setEulerAngles(0,p.rotation,0);app.root.addChild(plant);kelpRoots.push(plant);
        if(!sharedMaterial){const original=instances(plant)[0].material;sharedMaterial=original.clone();sharedMaterial.name=`Trial_Kelp_${kelpReview}_PastelMatte`;
          const originalPaint=original.diffuseMap;
          sharedMaterial.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('diffusePS',`uniform sampler2D uKelpPaint;
uniform vec3 uKelpColor;
void getAlbedo(){
  vec3 paint=texture2D(uKelpPaint,vUv0).rgb;
  float tone=dot(paint,vec3(.25,.60,.15));
  float brush=clamp(.94+(tone-.48)*.38,.80,1.09);
  dAlbedo=uKelpColor*brush;
}`);
          sharedMaterial.setParameter('uKelpPaint',originalPaint);sharedMaterial.setParameter('uKelpColor',variants[kelpReview]);
          sharedMaterial.useMetalness=true;sharedMaterial.metalness=0;sharedMaterial.gloss=.08;
          const color=variants[kelpReview];sharedMaterial.emissive.set(color[0]*.18,color[1]*.18,color[2]*.18);sharedMaterial.emissiveIntensity=.3;
          sharedMaterial.opacity=1;sharedMaterial.blendType=pc.BLEND_NONE;sharedMaterial.update()}
        for(const mi of instances(plant))mi.material=sharedMaterial;
        const clip=asset.resource.animations?.[0];if(clip){plant.addComponent('anim',{activate:true});plant.anim.assignAnimation('SwayLoop',clip.resource||clip);plant.anim.baseLayer.play('SwayLoop');plant.anim.baseLayer.activeStateCurrentTime=(i*.39)%4;kelpControllers.push(plant.anim)}
      }
      canvas.dataset.kelpReview=kelpReview;canvas.dataset.kelpReplacementCount=String(selected.length);
    }
    if(kelpReview==='unifiedA'){
      // Final selected light-sage palette, applied to every existing trial
      // kelp instance. The meshes, positions, and source GLBs stay unchanged.
      const materials=new Map();let count=0;
      for(const root of kelpRoots)for(const mi of instances(root)){
        const original=mi.material;let m=materials.get(original);
        if(!m){m=original.clone();m.name=`Trial_Unified_LightSage_${materials.size}`;
          const paint=original.diffuseMap;
          if(paint){m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('diffusePS',`uniform sampler2D uKelpPaint;
uniform vec3 uKelpColor;
void getAlbedo(){
  vec3 paint=texture2D(uKelpPaint,vUv0).rgb;
  float tone=dot(paint,vec3(.25,.60,.15));
  dAlbedo=uKelpColor*clamp(.95+(tone-.48)*.30,.84,1.08);
}`);m.setParameter('uKelpPaint',paint);m.setParameter('uKelpColor',deepSea?[.66,.79,.65]:[.68,.82,.66])}
          else{m.diffuse=new pc.Color(...(deepSea?[.66,.79,.65]:[.68,.82,.66]))}
          m.useMetalness=true;m.metalness=0;m.gloss=.08;m.emissive=new pc.Color(0,0,0);m.emissiveIntensity=0;
          m.opacity=1;m.blendType=pc.BLEND_NONE;m.update();materials.set(original,m)}
        mi.material=m;count++
      }
      canvas.dataset.kelpReview='unifiedA';canvas.dataset.kelpUnifiedMeshes=String(count);
    }
    const cameraSettings={
      medium:{distance:12.0,rise:1.55,fov:53,lookAhead:.45},close:{distance:11.0,rise:1.4,fov:50,lookAhead:.35},
      rear11:{distance:11,rise:1.35,fov:50,lookAhead:1.1,shoulder:.34},
      rear85:{distance:8.5,rise:1.35,fov:50,lookAhead:1.1,shoulder:.34},
      rear7:{distance:7,rise:2.1,fov:50,lookAhead:1.1,shoulder:.34,aimUp:1.0},
      rearFocus:{distance:6.0,rise:.2,fov:50,lookAhead:.2,shoulder:-1.8}
    };
    const rearCamera=cameraMode.startsWith('rear');
    const swimHeading=rearCamera?new pc.Vec3(0,0,-1):new pc.Vec3(-.54,0,-.84),cameraLook=new pc.Vec3();
    const cameraPosition=new pc.Vec3(),cameraTarget=new pc.Vec3();
    const occluders=[];
    if(cameraSettings[cameraMode]){
      const kelpMeshes=new Set(kelpRoots.flatMap(instances));
      const candidates=[...instances(sea),...instances(base),...kelpMeshes];
      for(const mi of candidates){
        if(rearCamera&&kelpMeshes.has(mi))continue; // foliage fades; solid obstacles move the camera
        if(!kelpMeshes.has(mi)&&!/rock|outcrop|basewall|baseskirt|domeframe|kelp/i.test(mi.node?.name||''))continue;
        const a=mi.aabb,c=a.center,h=a.halfExtents;
        if(Math.max(h.x,h.y,h.z)>35)continue;
        occluders.push([c.x-h.x,c.y-h.y,c.z-h.z,c.x+h.x,c.y+h.y,c.z+h.z]);
      }
    }
    function cameraCollision(target,ideal){
      const d=ideal.clone().sub(target),len=d.length();if(len<.01)return ideal;
      let nearest=1;const margin=.35;
      for(const a of occluders){
        let t0=0,t1=1,blocked=true;
        for(let k=0;k<3;k++){
          const start=k===0?target.x:k===1?target.y:target.z;
          const delta=k===0?d.x:k===1?d.y:d.z;
          const lo=a[k]-margin,hi=a[k+3]+margin;
          if(Math.abs(delta)<1e-5){if(start<lo||start>hi){blocked=false;break}}else{
            const x=(lo-start)/delta,y=(hi-start)/delta;t0=Math.max(t0,Math.min(x,y));t1=Math.min(t1,Math.max(x,y));if(t0>t1){blocked=false;break}
          }
        }
        if(blocked&&t0>.04)nearest=Math.min(nearest,t0);
      }
      canvas.dataset.cameraObstructed=nearest<1?'true':'false';
      return nearest<1?target.clone().add(d.mulScalar(Math.max(.30,nearest-.06))):ideal;
    }
    // Free swim camera (kids): drag anywhere on the scene to look around (yaw + tilt); the joystick
    // moves relative to where the camera looks, and while swimming forward the camera slowly swings
    // back behind the swimmer. ?freeCam=0 restores the old fixed rear camera.
    const freeCam={on:rearCamera&&q.get('freeCam')!=='0',yaw:0,pitch:0,dragAt:-1e9};
    globalThis.badaFreeCam=freeCam;
    if(freeCam.on){
      let drag=null;
      canvas.style.touchAction='none';
      canvas.addEventListener('pointerdown',e=>{if(drag||e.button>0&&e.pointerType==='mouse'&&e.button!==2&&e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
      canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
        const k=Math.PI/Math.max(320,canvas.clientWidth*.55);
        freeCam.yaw-=dx*k;freeCam.pitch=pc.math.clamp(freeCam.pitch+dy*k*.8,-.45,.9);freeCam.dragAt=performance.now()});
      const end=e=>{if(drag&&e.pointerId===drag.id)drag=null};
      canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
      canvas.addEventListener('contextmenu',e=>e.preventDefault());
    }
    function setTrialCamera(mode,instant=false,dt=.016,verticalInput=0){
      if(freeCam.on&&mode.startsWith('rear')){swimHeading.set(-Math.sin(freeCam.yaw),0,-Math.cos(freeCam.yaw))}
      const p=player.getPosition();
      if(mode==='current'){
        camera.camera.fov=57;camera.setPosition(p.x+7,p.y+2,p.z+9);camera.lookAt(new pc.Vec3(p.x-2,p.y-.2,p.z-5));
        canvas.dataset.cameraObstructed='unchecked';return;
      }
      const s=cameraSettings[mode];if(!s)return;
      const target=new pc.Vec3(p.x+swimHeading.x*s.lookAhead,p.y+(mode==='rearFocus'?.35:.15)+(s.aimUp||0)+verticalInput*.35,p.z+swimHeading.z*s.lookAhead);
      const shoulder=s.shoulder||0;
      const orbit=new pc.Vec3(-swimHeading.x+shoulder*swimHeading.z,0,-swimHeading.z-shoulder*swimHeading.x).normalize();
      let ideal=new pc.Vec3(target.x+orbit.x*s.distance,target.y+s.rise,target.z+orbit.z*s.distance);
      if(freeCam.on&&mode.startsWith('rear')){
        const r=Math.hypot(s.distance,s.rise),a=Math.atan2(s.rise,s.distance)+freeCam.pitch;
        ideal=new pc.Vec3(target.x+orbit.x*r*Math.cos(a),target.y+r*Math.sin(a),target.z+orbit.z*r*Math.cos(a));
      }
      const safe=cameraCollision(target,ideal);
      camera.camera.fov=s.fov;
      if(instant||cameraPosition.distance(safe)>30){cameraPosition.copy(safe);cameraTarget.copy(target)}   // snap after a teleport / room change
      else{cameraPosition.lerp(cameraPosition,safe,1-Math.exp(-6*Math.min(dt,.05)));cameraTarget.lerp(cameraTarget,target,1-Math.exp(-8*Math.min(dt,.05)))}
      camera.setPosition(cameraPosition);camera.lookAt(cameraTarget);
    }
    if(!['wide','baseShadow','map','top'].includes(q.get('view'))&&(cameraMode==='current'||cameraSettings[cameraMode]))setTrialCamera(cameraMode,true);
    const foliage=[];
    if(rearCamera){
      for(const root of kelpRoots){const mats=new Map();for(const mi of instances(root)){
        let m=mats.get(mi.material);if(!m){m=mi.material.clone();m.name+=` CameraFade ${foliage.length}`;mats.set(mi.material,m)}mi.material=m;
      }foliage.push({root,materials:[...mats.values()],alpha:1})}
    }
    function projectedBounds(meshes){
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,nearest=Infinity;
      const eye=camera.getPosition();
      for(const mi of meshes){const a=mi.aabb,c=a.center,h=a.halfExtents;
        for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
          const point=new pc.Vec3(c.x+x*h.x,c.y+y*h.y,c.z+z*h.z),screen=camera.camera.worldToScreen(point);
          if(!Number.isFinite(screen.x)||!Number.isFinite(screen.y))continue;
          left=Math.min(left,screen.x);top=Math.min(top,screen.y);right=Math.max(right,screen.x);bottom=Math.max(bottom,screen.y);
          nearest=Math.min(nearest,eye.distance(point));
        }
      }
      return {left,top,right,bottom,nearest};
    }
    function updateFoliageVisibility(dt,instant=false){
      if(!rearCamera||!foliage.length)return;
      const pp=projectedBounds(instances(player)),w=Math.max(1,pp.right-pp.left),h=Math.max(1,pp.bottom-pp.top);
      let faded=0;
      for(const f of foliage){const kb=projectedBounds(instances(f.root));
        const iw=Math.max(0,Math.min(pp.right,kb.right)-Math.max(pp.left,kb.left));
        const ih=Math.max(0,Math.min(pp.bottom,kb.bottom)-Math.max(pp.top,kb.top));
        const overlap=iw*ih/(w*h),inFront=kb.nearest<pp.nearest-.4;
        const target=(inFront&&overlap>.13) ? .22 : 1;
        f.alpha=instant?target:f.alpha+(target-f.alpha)*(1-Math.exp(-8*Math.min(dt,.05)));
        if(f.alpha<.99)faded++;
        for(const m of f.materials){const blend=f.alpha<.995?pc.BLEND_NORMAL:pc.BLEND_NONE;
          if(Math.abs(m.opacity-f.alpha)>.005||m.blendType!==blend){m.opacity=f.alpha;m.blendType=blend;m.depthWrite=blend===pc.BLEND_NONE;m.update()}}
      }
      canvas.dataset.cameraFadedKelp=String(faded);
    }
    if(capture)updateFoliageVisibility(.05,true);
    canvas.dataset.cameraMode=cameraMode;
    canvas.dataset.cameraOccluders=String(occluders.length);
    const updateSnow=snowEnabled?makeSnow():null,updateBubbles=bubblesEnabled&&!kickVfxEnabled?makeBubbles(player):null,updateCaustics=causticsEnabled?await(causticMode==='world'?makeWorldCaustics(sandMaterials):causticMode==='hybrid'?(async()=>{const world=await makeWorldCaustics(sandMaterials,true);const spot=await makeCookieCaustics();return dt=>{world(dt);spot(dt)}})():causticMode==='cookie'?makeCookieCaustics():makeCaustics()):null;
    if(!interiorMode&&updateCaustics&&updateCaustics.add&&q.get('rockCaustics')!=='0'){const sm=[];for(const root of [sea,...kelpRoots])for(const mi of instances(root))sm.push(mi.material);updateCaustics.add(sm,.3)}
    const kickVfx=kickVfxEnabled?await globalThis.createBadaSwimVfxV02({app,pc,player,camera,canvas,load,mode:vfxMode}):null;
    const curvedRays=raysEnabled&&q.get('rays')!=='straight'?globalThis.createBadaCurvedRays(app,pc,q.has('debugRays'),deepSea):null;
    if(raysEnabled&&!curvedRays)await makeRays();
    if(!interiorMode&&deepSea&&q.get('shallowGlow')!=='0'){
      // Depth-graded water: near the base / upper reef (y > ~-5) the sea opens up to bright turquoise,
      // and it settles back to the deep-sea tones by about y -40.
      const daylight=app.root.findByName('underwater daylight');
      const deepFog=app.scene.fog.color.clone(),deepAmb=app.scene.ambientLight.clone(),deepClear=camera.camera.clearColor.clone();
      const shallowFog=new pc.Color(.11,.42,.55),shallowAmb=new pc.Color(.34,.43,.48),shallowClear=new pc.Color(.10,.40,.54);
      const deepSun=daylight?daylight.light.intensity:0,fog=new pc.Color(),amb=new pc.Color(),clear=new pc.Color();
      const deepStart=app.scene.fog.start,deepEnd=app.scene.fog.end;let glow=-1;
      // below the cliff (y −60 → −380) the water keeps darkening toward the abyss
      const abyssFog=new pc.Color(.03,.1,.17),abyssAmb=new pc.Color(.17,.25,.34),abyssClear=new pc.Color(.02,.07,.13);
      let deepK=-1;
      const lamp=new pc.Entity('Swimmer helmet lamp');lamp.addComponent('light',{type:'omni',color:new pc.Color(.78,.9,1),intensity:0,range:36,castShadows:false});
      app.root.addChild(lamp);
      app.on('update',()=>{const p=player.getPosition();lamp.setPosition(p.x,p.y+1.6,p.z);});
      globalThis.badaHelmetLamp=lamp;
      const shade=()=>{const y=camera.getPosition().y,t=Math.min(1,Math.max(0,(y+40)/38)),k=t*t*(3-2*t);
        const u=Math.min(1,Math.max(0,(-60-y)/320)),dk=u*u*(3-2*u)*.8;
        if(Math.abs(k-glow)<.002&&Math.abs(dk-deepK)<.002)return;glow=k;deepK=dk;
        fog.lerp(deepFog,shallowFog,k);amb.lerp(deepAmb,shallowAmb,k);clear.lerp(deepClear,shallowClear,k);
        if(dk>0){fog.lerp(fog,abyssFog,dk);amb.lerp(amb,abyssAmb,dk);clear.lerp(clear,abyssClear,dk)}
        lamp.light.intensity=2.4*Math.min(1,Math.max(0,(-70-y)/80));canvas.dataset.abyss=dk.toFixed(2);
        app.scene.fog.color=fog;app.scene.ambientLight=amb;camera.camera.clearColor=clear;
        if(app.scene.fog.type===pc.FOG_LINEAR){app.scene.fog.start=deepStart+16*k;app.scene.fog.end=deepEnd+58*k}
        if(daylight)daylight.light.intensity=deepSun*(1+1.0*k)*(1-.55*dk);
        if(curvedRays&&curvedRays.setShallow)curvedRays.setShallow(k);
        canvas.dataset.shallowGlow=k.toFixed(2)};
      shade();app.on('update',shade);
    }
    if(updateSnow||updateBubbles||updateCaustics||curvedRays)app.on('update',dt=>{const elapsed=Math.min(dt,.05);if(updateSnow)updateSnow(elapsed);if(updateBubbles&&updateBubbles.entity.enabled)updateBubbles(elapsed);if(updateCaustics)updateCaustics(elapsed);if(curvedRays)curvedRays.update(elapsed)});
    if(pipelineFix){
      const layer=new pc.Layer({name:'Character standard PBR'});
      app.scene.layers.insertOpaque(layer,app.scene.layers.getOpaqueIndex(app.scene.layers.getLayerById(pc.LAYERID_WORLD))+1);
      camera.camera.layers=[...camera.camera.layers,layer.id];
      if(globalThis.badaHelmetLamp)globalThis.badaHelmetLamp.light.layers=[...globalThis.badaHelmetLamp.light.layers,layer.id];
      player.forEach(e=>{if(e.render){e.render.layers=[layer.id];e.render.castShadows=true;e.render.receiveShadows=true;}});
      for(const mi of instances(player)){
        const old=mi.material,m=new pc.StandardMaterial();m.name='Clean StandardMaterial';
        m.diffuseMap=old.diffuseMap;m.diffuse=new pc.Color(1,1,1);m.useMetalness=true;m.metalness=0;
        m.gloss=.14;m.specular=new pc.Color(.025,.025,.025);m.reflectivity=.04;m.useFog=true;m.cull=old.cull;m.update();mi.material=m;mi.castShadow=true;mi.receiveShadow=true;
      }
      if(!interiorMode&&updateCaustics&&updateCaustics.add&&q.get('rockCaustics')!=='0')updateCaustics.add(instances(player).map(mi=>mi.material),.22);   // the swimmer catches the light net too
      const key=light('Character soft self-shadow key','directional',[1,.94,.86],1.15);key.setPosition(2,3,2);key.lookAt(new pc.Vec3(0,.6,0));key.rotateLocal(90,0,0);
      key.light.layers=[layer.id];key.light.affectSpecularity=false;key.light.castShadows=true;key.light.shadowType=pc.SHADOW_PCF5_32F;key.light.shadowResolution=1024;key.light.shadowDistance=8;key.light.normalOffsetBias=.02;key.light.shadowBias=.3;key.light.shadowIntensity=.24;
      const fill=light('Character underwater fill','directional',[.72,.88,.93],.48);fill.setPosition(1,1.3,-2);fill.lookAt(new pc.Vec3(0,.6,0));fill.rotateLocal(90,0,0);fill.light.layers=[layer.id];fill.light.affectSpecularity=false;
      // Preserve changing ocean light in attenuated diffuse-only form, same real cookie texture and motion.
      const links=[];app.root.forEach(e=>{if(e.light&&e.light.cookie&&e.name.includes('caustic'))links.push(e)});
      for(const source of links){const copy=source.clone();copy.name='Character linked '+source.name;copy.light.layers=[layer.id];copy.light.intensity=source.light.intensity*.15/(environmentRefined?.62:1);copy.light.affectSpecularity=false;app.root.addChild(copy);app.on('update',()=>{copy.setPosition(source.getPosition());copy.setRotation(source.getRotation());copy.light.cookieOffset=source.light.cookieOffset.clone();copy.light.cookieAngle=source.light.cookieAngle;});}
      canvas.dataset.pipeline='clean-standard-self-shadow-water-linked';
    }
    const shadowTrial=!interiorMode&&(q.get('helmetShadow')==='1'||selectedPlayer&&focusPass&&q.get('softShadow')!=='0')?await globalThis.createBadaPlayerShadowTrial({app,pc,player,canvas}):null;
    if(shadowTrial)app.on('update',dt=>shadowTrial.update(dt));
    // clear bubble helmet while exploring (swim_helmet.js); ?swimHelmet=0 hides it
    const swimHelmet=!interiorMode&&selectedPlayer&&q.get('swimHelmet')!=='0'&&globalThis.createBadaSwimHelmet?globalThis.createBadaSwimHelmet({app,pc,player,camera}):null;
    // Wildlife stays out of the environment by default while the requested motion previews are reviewed.
    const marineLife=q.get('life')==='1'?await createBadaMarineLife({app,pc,player,camera,sea,base,kelpRoots,instances,load,canvas}):null;
    const interiorTrial=interiorMode?await globalThis.createBadaInteriorCameraTrial({app,pc,player,camera,base,canvas,load}):null;
    const guideRobot=interiorTrial?await globalThis.createBadaGuideRobot({app,pc,canvas,player,interior:interiorTrial,load}):null;
    // One dialogue system for every 1:1 conversation; onboarding (?onboard=0 turns it off) is its first user.
    const talkUI=(interiorTrial||marineLife)&&globalThis.createBadaTalkUI?globalThis.createBadaTalkUI({pc,camera}):null;
    const dialogue=talkUI&&globalThis.createBadaDialogue?globalThis.createBadaDialogue({app,pc,canvas,camera,player,interior:interiorTrial||null,blocked:marineLife?(p,r)=>marineLife.blocked(p,r):undefined}):null;
    const onboarding=dialogue&&interiorTrial&&guideRobot&&q.get('onboard')!=='0'&&globalThis.createBadaOnboarding?globalThis.createBadaOnboarding({app,pc,canvas,camera,player,interior:interiorTrial,robot:guideRobot,dialogue,talk:talkUI}):null;
    const seaTalk=dialogue&&marineLife&&globalThis.createBadaSeaTalk?globalThis.createBadaSeaTalk({pc,canvas,talk:talkUI,dialogue,marineLife,player}):null;
    let moving=false;
    const swimSfx=!interiorMode&&globalThis.createBadaSwimSfx?globalThis.createBadaSwimSfx():null;
    if(q.get('interactive')==='1'||(!capture&&!q.has('interactive'))){
      const held=new Set(),joystick={x:0,z:0,active:false},verticalTouch={up:false,down:false};
      const basisForward=new pc.Vec3(0,0,-1),basisRight=new pc.Vec3(1,0,0),rawCameraForward=new pc.Vec3(),rawCameraRight=new pc.Vec3();
      let basisKey='',basisDirty=true;
      const blendedRotation=new pc.Quat(),headingTurn=new pc.Quat(),desiredRotation=new pc.Quat(),swimPitch=new pc.Quat();
      // The imported Mixamo Swim is already prone along local +X, while the
      // treading clip is already upright. Both face local +X; do not pitch
      // the idle rig another 90 degrees (that made it look seated/reclined).
      let headingDegrees=selectedPlayer&&normalTrial==='B'?180:interiorMode?90:-90;   // sea: arrive facing south, toward the deep
      player.anim.baseLayer.transition('SwimIdle',.35);if(updateBubbles)updateBubbles.entity.enabled=false;
      let runLatch=false,motionState='SwimIdle',lastForwardTap=-1000,boostUntil=0,currentSpeed=2.6;
      const joy=document.querySelector('.joy'),thumb=joy?.querySelector('i');
      if(joy){
        const sample=e=>{const r=joy.getBoundingClientRect(),radius=r.width*.42,dx=(e.clientX-r.left-r.width*.5)/radius,dz=(e.clientY-r.top-r.height*.5)/radius,length=Math.max(1,Math.hypot(dx,dz));joystick.x=dx/length;joystick.z=dz/length;thumb.style.transform=`translate(${joystick.x*radius*.55}px,${joystick.z*radius*.55}px)`};
        joy.addEventListener('pointerdown',e=>{joystick.active=true;basisDirty=true;joy.setPointerCapture(e.pointerId);sample(e);e.preventDefault()});
        joy.addEventListener('pointermove',e=>{if(joystick.active){sample(e);e.preventDefault()}});
        const release=()=>{joystick.active=false;joystick.x=joystick.z=0;thumb.style.transform='translate(0,0)'};
        joy.addEventListener('pointerup',release);joy.addEventListener('pointercancel',release);
      }
      for(const [button,field] of [[document.querySelector('.buttons span:first-child'),'up'],[document.querySelector('.buttons span:last-child'),'down']]){
        if(!button)continue;
        button.addEventListener('pointerdown',e=>{verticalTouch[field]=true;button.setPointerCapture(e.pointerId);e.preventDefault()});
        button.addEventListener('pointerup',()=>verticalTouch[field]=false);
        button.addEventListener('pointercancel',()=>verticalTouch[field]=false);
      }
      const movementKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ControlLeft','ControlRight','ShiftLeft','ShiftRight'];
      addEventListener('keydown',e=>{if((e.code==='KeyW'||e.code==='ArrowUp')&&!held.has(e.code)&&!e.repeat){const now=performance.now();if(now-lastForwardTap<330)boostUntil=now+2200;lastForwardTap=now}if(movementKeys.includes(e.code)){held.add(e.code);e.preventDefault()}});
      addEventListener('keyup',e=>{if(movementKeys.includes(e.code)){held.delete(e.code);e.preventDefault()}});
      addEventListener('blur',()=>{held.clear();joystick.active=false;joystick.x=joystick.z=0;verticalTouch.up=verticalTouch.down=false});
      app.on('update',dt=>{
        const chat=!interiorTrial&&dialogue&&dialogue.locked;   // sea conversation: input paused, player stays in swim-idle
        const rawX=chat?0:pc.math.clamp(Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'))+joystick.x,-1,1);
        const rawZ=chat?0:pc.math.clamp(Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'))+joystick.z,-1,1);
        if(interiorTrial){
          const analog=Math.hypot(joystick.x,joystick.z);
          if(!joystick.active)runLatch=false;else if(analog>.8)runLatch=true;else if(analog<.55)runLatch=false;   // hysteresis: running never flickers at the threshold
          const runRequested=held.has('ShiftLeft')||held.has('ShiftRight')||
            runLatch||performance.now()<boostUntil&&rawZ<-.01;
          const talk=dialogue&&dialogue.locked;   // dialogue rule 1: movement input is paused during a conversation
          interiorTrial.update(talk?0:rawX,talk?0:rawZ,dt,talk?false:runRequested);return;
        }
        const nextBasisKey=`${Math.sign(rawX)}:${Math.sign(rawZ)}`;
        if(freeCam.on){basisForward.set(-Math.sin(freeCam.yaw),0,-Math.cos(freeCam.yaw));basisRight.set(Math.cos(freeCam.yaw),0,-Math.sin(freeCam.yaw))}
        else if(nextBasisKey!==basisKey||basisDirty){
          camera.getRotation().transformVector(new pc.Vec3(0,0,-1),rawCameraForward);
          camera.getRotation().transformVector(new pc.Vec3(1,0,0),rawCameraRight);
          rawCameraForward.y=rawCameraRight.y=0;
          if(rawCameraForward.lengthSq()>.001)basisForward.copy(rawCameraForward).normalize();
          if(rawCameraRight.lengthSq()>.001)basisRight.copy(rawCameraRight).normalize();
          basisKey=nextBasisKey;basisDirty=false;
        }
        const x=rawX*basisRight.x-rawZ*basisForward.x;
        const z=rawX*basisRight.z-rawZ*basisForward.z;
        let y=chat?0:Number(held.has('Space')||verticalTouch.up)-Number(held.has('ControlLeft')||held.has('ControlRight')||verticalTouch.down);
        if(freeCam.on){
          const forward=Math.max(0,-rawZ);
          // looking down (camera tilted up) and swimming forward dives; looking up rises
          if(forward>.05)y=pc.math.clamp(y-forward*Math.sin(freeCam.pitch)*1.25,-1,1);
          // the camera drifts back behind the swimmer when the child is not steering it
          if(forward>.2&&performance.now()-freeCam.dragAt>1400&&Math.hypot(x,z)>.05){
            const want=Math.atan2(-x,-z);let d=want-freeCam.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));
            freeCam.yaw+=d*(1-Math.exp(-1.1*Math.min(dt,.05))*1)*forward;
          }
        }
        const input=Math.hypot(x,y,z),now=input>.01;
        const analog=Math.hypot(joystick.x,joystick.z),fastSwimming=now&&(analog>.72&&joystick.z<-.55||performance.now()<boostUntil&&rawZ<-.01);
        const nextState=!now?'SwimIdle':fastSwimming?'SwimFast':'SwimForward';
        if(nextState!==motionState){player.anim.baseLayer.transition(nextState,nextState==='SwimIdle'?.5:.24);motionState=nextState}moving=now;if(swimSfx)swimSfx.set(now,fastSwimming,currentSpeed);
        const targetSpeed=fastSwimming?4.8:joystick.active?2.6*Math.max(.3,analog):2.6;
        currentSpeed+=(targetSpeed-currentSpeed)*(1-Math.exp(-6*Math.min(dt,.05)));
        if(selectedPlayer){
          if(chat&&dialogue.heading!=null)headingDegrees=dialogue.heading+(normalTrial==='B'?90:0);
          else if(Math.hypot(x,z)>.01)headingDegrees=Math.atan2(-z,x)*180/Math.PI+(normalTrial==='B'?90:0);
          headingTurn.setFromAxisAngle(pc.Vec3.UP,headingDegrees);
          // The approved colorful GIF shows the authored AccuRig pose with
          // no extra root pitch. Keep that exact rear-view silhouette.
          swimPitch.setFromAxisAngle(normalTrial==='B'?new pc.Vec3(1,0,0):new pc.Vec3(0,0,1),now?(normalTrial==='B'?0:-35+pc.math.clamp(y,-1,1)*(Math.hypot(x,z)>.05?28:12)):0);
          desiredRotation.copy(headingTurn).mul(swimPitch);
          blendedRotation.slerp(player.getRotation(),desiredRotation,1-Math.exp(-8*Math.min(dt,.05)));
          player.setRotation(blendedRotation);
        }
        if(updateBubbles)updateBubbles.entity.enabled=now;
        if(now){const p=player.getPosition(),step=currentSpeed*Math.min(dt,.1)/Math.max(1,input);if(marineLife)marineLife.movePlayer(new pc.Vec3(x*step,y*step,z*step));else player.setPosition(p.x+x*step,p.y+y*step,p.z+z*step)}
        if(cameraSettings[cameraMode]){
          // Follow the player's position, not their yaw: turning right shows
          // the right profile, and swimming toward the camera shows the face.
          if(!['wide','baseShadow','map','top'].includes(q.get('view')))setTrialCamera(cameraMode,false,dt,y);
          updateFoliageVisibility(dt);
        }else{const p=player.getPosition();camera.setPosition(p.x+7,p.y+2,p.z+9);camera.lookAt(new pc.Vec3(p.x-2,p.y-.2,p.z-5))}
        canvas.dataset.moving=String(now);canvas.dataset.swimState=motionState;canvas.dataset.swimSpeed=currentSpeed.toFixed(2);
      });
    }
    // Limb clearance and the lowered treading legs are authored in the trial
    // GLB. Do not overwrite the animated bones again at runtime.
    // The application update event fires after the Anim component has posed the rig.
    // Register after input movement so toe positions and world-space motion match this frame.
    if(guideRobot)app.on('update',dt=>guideRobot.update(dt));
    if(dialogue)app.on('update',dt=>dialogue.update(dt));   // after the room camera / input / robot, so it can override the camera
    const photoCam=!interiorMode&&marineLife&&globalThis.createBadaCameraMode?globalThis.createBadaCameraMode({app,pc,player,camera,canvas,marineLife}):null;
    if(photoCam)app.on('update',dt=>photoCam.update(dt));   // photo camera: first-person / selfie view overrides the swim camera (after dialogue)
    globalThis.badaCameraMode=photoCam;
    if(!interiorMode)document.documentElement.classList.add('kk-swim');   // lighter glass blur while swimming (see embed.css)
    {// plants only sway near the swimmer: hundreds of always-running animation controllers were a steady per-frame cost
      const all=[...kelpControllers,...ribbonControllers,...heightControllers];let ck=0;
      if(all.length)app.on('update',dt=>{ck+=dt;if(ck<.25)return;ck=0;const pp=player.getPosition();for(const an of all){const on=an.entity.getPosition().distance(pp)<70;if(an.enabled!==on)an.enabled=on}})}
    if(onboarding)app.on('update',()=>onboarding.update());
    if(seaTalk)app.on('update',()=>seaTalk.update());
    if(kickVfx)app.on('update',dt=>kickVfx.update(dt));
    label.textContent=`${stage} · ${selectedPlayer?'selected character':revised?'refined B':'previous B'} · WASD/방향키 이동 · Shift+이동 달리기 · W/↑ 두 번 빠른 이동 · 조이스틱 크게 밀기`;
    status.hidden=true;app.start();
    if(capture&&!q.has('pipelineView')){const layer=player.anim.baseLayer;if(q.get('capturePose')==='idle')layer.play('SwimIdle');layer.pause();layer.activeStateCurrentTime=.75;player.setEulerAngles(0,90,0);for(const anim of kelpControllers)anim.baseLayer.pause();for(const anim of ribbonControllers){anim.baseLayer.pause();anim.baseLayer.activeStateCurrentTime=(ribbonMode==='final'?2:1)}for(const anim of heightControllers){anim.baseLayer.pause();anim.baseLayer.activeStateCurrentTime=(heightMode==='final'?2:1)}canvas.dataset.poseFrozen='true';canvas.dataset.animationTime=String(layer.activeStateCurrentTime);if(updateSnow)updateSnow(0);if(updateBubbles)updateBubbles(0);app.render()}
    if(capture&&!q.has('pipelineView')&&['front','side','back'].includes(q.get('inspectView'))){
      const view=q.get('inspectView'),head=player.findByName('mixamorig:Head'),orientation=head?head.getRotation():player.getRotation(),dir=orientation.transformVector(view==='side'?new pc.Vec3(1,0,0):new pc.Vec3(0,0,view==='front'?1:-1)).normalize();
      const parts=instances(player),min=new pc.Vec3(Infinity,Infinity,Infinity),max=new pc.Vec3(-Infinity,-Infinity,-Infinity);
      for(const mi of parts){const c=mi.aabb.center,h=mi.aabb.halfExtents;min.x=Math.min(min.x,c.x-h.x);min.y=Math.min(min.y,c.y-h.y);min.z=Math.min(min.z,c.z-h.z);max.x=Math.max(max.x,c.x+h.x);max.y=Math.max(max.y,c.y+h.y);max.z=Math.max(max.z,c.z+h.z)}
      const target=new pc.Vec3((min.x+max.x)/2,(min.y+max.y)/2,(min.z+max.z)/2),distance=Math.max(2.0,(max.y-min.y)*2.5);
      camera.setPosition(target.x+dir.x*distance,target.y+.15,target.z+dir.z*distance);camera.lookAt(target);camera.camera.fov=42;canvas.dataset.inspectView=view;app.render();
    }
    if(q.has('pipelineView')){
      player.anim.enabled=false;
      for(const [e,p,r,sc] of bind){e.setLocalPosition(p);e.setLocalRotation(r);e.setLocalScale(sc);}
      player.setPosition(55,0,61);
      const sign=q.get('pipelineView')==='back'?-1:1;
      camera.camera.projection=pc.PROJECTION_ORTHOGRAPHIC;camera.camera.orthoHeight=.71;
      camera.setPosition(55+sign*3,1.1,61);camera.lookAt(new pc.Vec3(55,.54,61));
      canvas.dataset.poseFrozen='true';app.render();
    }
    if(q.has('zone')&&marineLife)marineLife.review(q.get('zone'));
    if(!interiorMode)freeCam.yaw=Math.PI;   // camera looks south (+z)
    if(!interiorMode&&q.get('spawn')==='deep'){player.setPosition(45,-350,372);player.setEulerAngles(0,180,0)}   // wrapper "깊은 수심" page
    canvas.dataset.loaded='true';canvas.dataset.stage=stage;canvas.dataset.focusPass=focusPass?'on':'off';canvas.dataset.player=selectedPlayer?'selected':revised?'refined':'previous';canvas.dataset.swimForwardClip=forward.resource?.name||forward.name;canvas.dataset.swimFastClip=fast.resource?.name||fast.name;canvas.dataset.swimIdleClip=idle.resource?.name||idle.name;canvas.dataset.baseScale=String(baseScale);canvas.dataset.deepSea=deepSea?'trial':'off';canvas.dataset.snowCount=snowEnabled?'210':'0';canvas.dataset.bubbleCount=bubblesEnabled&&!kickVfxEnabled?'22':vfxMode==='bubbles'||vfxMode==='combined'?'11 normal / 21 fast per kick':'0';canvas.dataset.swimVfxMode=vfxMode;canvas.dataset.kelpCount=String(kelpControllers.length);canvas.dataset.ribbonMode=ribbonMode;canvas.dataset.ribbonCount=ribbonMode==='existing'?'0':'2';canvas.dataset.shaftCount=raysEnabled?String(curvedRays?.count||2):'0';canvas.dataset.rayMode=curvedRays?'curved':raysEnabled?'old':'off';canvas.dataset.rayTriangles=curvedRays?String(curvedRays.triangles):'0';canvas.dataset.causticMode=causticsEnabled?causticMode:'off';canvas.dataset.causticsTriangles=causticsEnabled&&causticMode==='overlay'?'5244':'0';canvas.dataset.fogDensity=String(app.scene.fog.density);
    canvas.dataset.seaMood=abyss?'abyss':'previous';
    globalThis.badaDialogue=dialogue;globalThis.badaOnboarding=onboarding;globalThis.badaSeaTalk=seaTalk;globalThis.badaTalkUI=talkUI;
    globalThis.badaOceanLifeTrial={app,frame,marineLife,camera,sea,base,player,mapTrial,interiorTrial,guideRobot,kelpControllers,ribbonControllers,ribbonPlants,heightControllers,cameraCollision,cameraOccluders:occluders,kickVfx,helmetTrial,shadowTrial};
  }catch(e){console.error(e);status.textContent='시험 장면 실패: '+String(e?.message||e);canvas.dataset.error=String(e?.stack||e?.message||e)}
})();
