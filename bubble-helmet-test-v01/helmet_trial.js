/* Review-only helmet. The original player, rig, clips and game build stay untouched. */
globalThis.createBadaHelmetTrial=async function({app,pc,player,camera,frame,load,mode,canvas}){
  const asset=await load('../bubble-helmet-test-v01/Helmet_Bubble_v01.glb','container');
  const helmet=asset.resource.instantiateRenderEntity();
  helmet.name='Review only - separate bubble helmet';
  const head=player.findByName('mixamorig:Head');
  if(!head)throw new Error('Player Head bone not found');
  head.addChild(helmet);
  // The GLB globe is authored at the source Head joint. No extra pivot or
  // player-mesh changes are needed while the 23-joint Swim clip poses it.
  helmet.setLocalPosition(0,0,0);
  const meshes=[];helmet.forEach(e=>{if(e.render)meshes.push(...e.render.meshInstances)});
  const glass=meshes.find(mi=>/glass/i.test(mi.node.name));
  const neck=meshes.find(mi=>/ring/i.test(mi.node.name));
  if(!glass||!neck)throw new Error('Helmet GLB shell or neck ring missing');
  const material=new pc.StandardMaterial();
  material.name=mode==='dynamic'?'Helmet_A_DynamicRefraction':'Helmet_B_MobileFresnel';
  material.diffuse=new pc.Color(.86,.94,1);
  material.specular=new pc.Color(.76,.88,.96);
  material.emissive=new pc.Color(.02,.04,.055);
  material.emissiveIntensity=.02;
  material.useMetalness=false;
  material.gloss=mode==='dynamic'?.72:.68;
  material.opacity=mode==='dynamic'?.34:.31;
  material.blendType=pc.BLEND_NORMAL;
  material.depthWrite=false;
  material.cull=pc.CULLFACE_BACK;
  material.fresnelModel=pc.FRESNEL_SCHLICK;
  material.envAtlas=app.scene.envAtlas;
  material.useSkybox=false;
  // View-dependent milky edge and small, separated reflected light patches.
  // The face-facing center remains readable; neither effect is painted onto
  // the player's texture or stored in the source character GLB.
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('opacityPS',`
uniform float material_opacity;
void getOpacity() {
  vec3 n=normalize(dVertexNormalW);
  vec3 v=normalize(view_position-vPositionW);
  float edge=pow(1.0-abs(dot(n,v)),1.35);
  dAlpha=clamp(material_opacity*(0.45+1.28*edge),0.0,0.58);
}`);
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS',`
uniform vec3 uHelmetCameraRight;
uniform vec3 uHelmetCameraUp;
void getEmission() {
  vec3 n=normalize(dVertexNormalW);
  float x=dot(n,uHelmetCameraRight);
  float y=dot(n,uHelmetCameraUp);
  float glintOne=exp(-((x+0.46)*(x+0.46)*19.0+(y-0.50)*(y-0.50)*30.0));
  float second=exp(-((x-0.57)*(x-0.57)*49.0+(y-0.70)*(y-0.70)*57.0));
  dEmission=vec3(1.9,2.05,2.15)*(1.10*glintOne+0.20*second);
}`);
  if(mode==='dynamic'){
    material.refraction=.24;
    material.refractionIndex=1/1.045;
    material.thickness=.014;
    material.useDynamicRefraction=true;
    frame.rendering.sceneColorMap=true;
    frame.update();
  }else{
    material.refraction=0;
    material.useDynamicRefraction=false;
  }
  material.update();
  glass.material=material;
  // The exported warm ivory collar stays opaque and uses its own glTF PBR data.
  helmet.enabled=true;
  canvas.dataset.helmetMode=mode;
  canvas.dataset.helmetHeadBone=head.name;
  canvas.dataset.helmetMeshCount=String(meshes.length);
  canvas.dataset.helmetRefraction=String(material.refraction);
  canvas.dataset.helmetDynamic=String(material.useDynamicRefraction);
  const update=()=>{
    const r=camera.right,u=camera.up;
    material.setParameter('uHelmetCameraRight',[r.x,r.y,r.z]);
    material.setParameter('uHelmetCameraUp',[u.x,u.y,u.z]);
  };
  update();
  return {helmet,head,glass,neck,material,asset,update};
};

globalThis.createBadaPlayerShadowTrial=async function({app,pc,player,canvas}){
  const surface=await(await fetch('caustics_surface.json')).json();
  const vertices=surface.positions,indices=surface.indices;
  // triangles are bucketed on a grid once, so a lookup only touches the few triangles around the point (a full scan every call caused hitches)
  const CELL=6,tgrid=new Map(),tkey=(i,j)=>i*100003+j;
  for(let k=0;k<indices.length;k+=3){
    const ia=indices[k]*3,ib=indices[k+1]*3,ic=indices[k+2]*3;
    const xs=[vertices[ia],vertices[ib],vertices[ic]],zs=[vertices[ia+2],vertices[ib+2],vertices[ic+2]];
    const i0=Math.floor(Math.min(...xs)/CELL),i1=Math.floor(Math.max(...xs)/CELL),j0=Math.floor(Math.min(...zs)/CELL),j1=Math.floor(Math.max(...zs)/CELL);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const kk=tkey(i,j);let l=tgrid.get(kk);if(!l)tgrid.set(kk,l=[]);l.push(k)}
  }
  function seabedHeight(x,z,limit){
    let best=-Infinity;
    const list=tgrid.get(tkey(Math.floor(x/CELL),Math.floor(z/CELL)))||[];
    for(const k of list){
      const ia=indices[k]*3,ib=indices[k+1]*3,ic=indices[k+2]*3;
      const ax=vertices[ia],az=vertices[ia+2],bx=vertices[ib],bz=vertices[ib+2],cx=vertices[ic],cz=vertices[ic+2];
      const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(den)<1e-8)continue;
      const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den;
      const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den;
      if(u<-.001||v<-.001||u+v>1.001)continue;
      const y=u*vertices[ia+1]+v*vertices[ib+1]+(1-u-v)*vertices[ic+1];
      if(y<limit&&y>best)best=y;
    }
    return Number.isFinite(best)?best:-12;
  }
  const mesh=new pc.Mesh(app.graphicsDevice);
  const grid=8,uvs=[],triangles=[];
  for(let z=0;z<=grid;z++)for(let x=0;x<=grid;x++)uvs.push(x/grid,z/grid);
  for(let z=0;z<grid;z++)for(let x=0;x<grid;x++){
    const a=z*(grid+1)+x,b=a+1,c=a+grid+1,d=c+1;
    triangles.push(a,c,b,b,c,d);
  }
  mesh.setPositions(new Array((grid+1)*(grid+1)*3).fill(0));
  mesh.setUvs(0,uvs);mesh.setIndices(triangles);mesh.update();
  const mat=new pc.ShaderMaterial({uniqueName:'BadaReviewSoftSeabedShadow',
    attributes:{vertex_position:pc.SEMANTIC_POSITION,vertex_texCoord0:pc.SEMANTIC_TEXCOORD0},
    vertexGLSL:`attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;void main(void){vUv=vertex_texCoord0;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.0);}`,
    fragmentGLSL:`precision highp float;varying vec2 vUv;uniform float uShadowAlpha;void main(void){vec2 p=(vUv-.5)*2.;float r=length(p);float a=(1.-smoothstep(.18,1.,r))*uShadowAlpha;if(a<.004)discard;gl_FragColor=vec4(.035,.115,.18,a);}`
  });
  mat.blendType=pc.BLEND_NORMAL;mat.depthWrite=false;mat.depthTest=true;mat.cull=pc.CULLFACE_NONE;
  const e=new pc.Entity('Review-only projected swimmer shadow');
  e.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,mat)]});app.root.addChild(e);
  let clock=.2,lastY=-12;
  const update=dt=>{
    clock+=dt;
    const p=player.getPosition();
    if(clock>.15){
      lastY=seabedHeight(p.x,p.z,p.y-.1);clock=0;
      const altitude=Math.max(0,p.y-lastY),spread=1.15+Math.min(altitude,12)*.14,positions=[];
      for(let z=0;z<=grid;z++)for(let x=0;x<=grid;x++){
        const lx=(x/grid-.5)*2*spread*1.3,lz=(z/grid-.5)*2*spread*.75;
        const ground=seabedHeight(p.x+lx,p.z+lz,p.y-.1);
        positions.push(lx,Math.max(-.6,Math.min(.6,ground-lastY))+.045,lz);
      }
      mesh.setPositions(positions);mesh.update();
    }
    const altitude=Math.max(0,p.y-lastY);
    e.setPosition(p.x,lastY,p.z);
    mat.setParameter('uShadowAlpha',Math.max(.025,.38*Math.exp(-altitude*.12)));
    canvas.dataset.shadowAltitude=altitude.toFixed(2);
  };
  update(.2);
  canvas.dataset.playerShadow='soft seabed projection trial';
  return {entity:e,material:mat,update,seabedHeight};
};
