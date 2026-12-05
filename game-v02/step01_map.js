// Keep the elevated base shelf while restoring the original seabed rocks and coral.
globalThis.createStep01Map=async function({app,pc,sea,load,canvas}){
  const [layout,outcrop13,outcrop14]=await Promise.all([
    fetch('layout.json').then(r=>r.json()),
    load('assets/outcrop13.glb','container'),load('assets/outcrop14.glb','container')]);
  const asset={outcrop13,outcrop14};
  // Retain the original painted seabed and its exact rock/coral/plant layout.
  // The original Ocean environment already carries the previous Rock_ and
  // Reef_/Plant_ placements. Leave those meshes, transforms and materials in
  // the scene; only the under-base outcrops are authored by STEP 01.
  const materialCache=new Map(),placed=[];
  const beforeCompare=new URLSearchParams(location.search).get('cliffCompare')==='before';
  let originalRockMaterial=null;
  sea.forEach(e=>{if(originalRockMaterial||!e.render||!/^Rock_/i.test(e.name))return;
    originalRockMaterial=e.render.meshInstances.find(mi=>mi.material)?.material||null;
  });
  function style(root,kind){
    root.forEach(e=>{if(!e.render)return;
      e.render.castShadows=kind!=='heliopora';e.render.receiveShadows=true;
      if(!kind.startsWith('outcrop'))return; // Preserve the supplied stylized rock/coral materials.
      for(const mi of e.render.meshInstances){
        const source=mi.material,key=kind+':'+source.id;let m=materialCache.get(key);
        if(!m){m=(originalRockMaterial||source).clone();m.name=beforeCompare?'STEP01_Outcrop_BeforeAtlas':'STEP01_Outcrop_MatteBlueRock';
          // The original rock atlas UVs do not match the FBX outcrop UVs.
          // Keep its lighting response, but use one rock-blue base color.
          if(!beforeCompare){m.diffuseMap=null;m.diffuse=new pc.Color(.13,.23,.36);
            // PlayCanvas enables a specular shader whenever useMetalness is
            // true, even at metalness 0. Disable that path for these cliffs.
            m.useMetalness=false;m.metalness=0;m.metalnessMap=null;
            m.gloss=0;m.glossMap=null;m.specular=new pc.Color(0,0,0);
            m.specularMap=null;m.reflectivity=0;m.useSkybox=false;
            m.cubeMap=null;m.sphereMap=null;m.envAtlas=null;
            m.enableGGXSpecular=false;m.clearCoat=0;m.emissiveIntensity=0;}
          m.update();materialCache.set(key,m)}
        mi.material=m;
      }
    });
  }
  function add(p,i){
    const type=p.kind==='rock'?'rock':p.kind;
    const root=asset[type].resource.instantiateRenderEntity();root.name=`Step01_${p.kind}_${i}`;
    root.setPosition(p.x,p.y,p.z);root.setLocalScale(p.scale,p.scale,p.scale);root.setEulerAngles(p.tilt||0,p.yaw||0,0);
    sea.addChild(root);style(root,p.kind);placed.push(root);
  }
  layout.cliff.forEach(add);
  const result={removed:{rocks:0,corals:0,legacyPlants:0,seabed:0},restoredOriginal:{rocks:layout.sourceCounts.rocks,corals:layout.sourceCounts.corals,legacyPlants:layout.sourceCounts.legacyPlants},placed:{cliff:layout.cliff.length,rocks:0,corals:0},cliffMaterial:originalRockMaterial?.name||'source fallback',flattenedBaseFootprints:0,baseUntouched:true};
  canvas.dataset.mapStep01=JSON.stringify(result);
  return {result,placed,layout};
};
