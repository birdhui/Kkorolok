/* Review-only underwater scattering volume. It does not replace scene lighting. */
globalThis.createBadaCurvedRays = function createBadaCurvedRays(app, pc, debug = false, deep = false) {
  const positions = [];
  const uv0 = [];
  const uv1 = [];
  const indices = [];
  // Sparse, deterministic world-space lattice: beams stay put as the player
  // travels, while every area of the seabed has some scattered surface light.
  // Beams live in one TILE x TILE patch that wraps around a point just ahead of the camera,
  // so in the shallows a few beams are always on screen; each beam keeps its world spot until it wraps.
  const TILE=78, ANCHOR_Y=-6, raySeeds=[];
  for(let gx=0;gx<5;gx++)for(let gz=0;gz<5;gz++){
    const n=gx*19+gz*37+3;
    if((gx*7+gz*3)%5===4)continue;
    raySeeds.push([(gx+.5+.38*Math.sin(n*1.7))*TILE/5,(gz+.5+.38*Math.cos(n*.9))*TILE/5,.55+.35*(.5+.5*Math.sin(n*2.3))]);
  }
  const uv2=[];
  const rows = 16, cols = 3;
  // The air-to-water tilt follows Snell's law. The slight curve is the soft
  // envelope of changing surface wavelets and scattering, not a photon path.
  for (let ray = 0; ray < raySeeds.length; ray++) {
    const [sx, sz, size] = raySeeds[ray];
    const phase = ray * 2.39996;
    const slopeX = -.32 + .055 * Math.sin(sx * .13 + phase);
    const slopeZ = -.055 + .045 * Math.cos(sz * .11 + phase);
    const airAngle = Math.atan(Math.hypot(slopeX, slopeZ));
    const waterAngle = Math.asin(Math.sin(airAngle) / 1.333);
    const refractionScale = Math.tan(waterAngle) / Math.max(.0001, Math.hypot(slopeX, slopeZ));
    const top = 54 + (ray % 3) * 2.1, bottom = -72;
    const depth = top - bottom;
    const driftX = slopeX * refractionScale * depth;
    const driftZ = slopeZ * refractionScale * depth;
    const curveSign = ray % 2 ? 1 : -1;
    const curveAmount = (3.25 + (ray % 4) * .37) * curveSign;
    // move the beam so it crosses ANCHOR_Y at the seed point
    const tA=(top-ANCHOR_Y)/depth, ax=sx, az=sz;
    const ox=-(driftX*tA+curveAmount*Math.sin(Math.PI*tA)), oz=-(driftZ*tA+curveAmount*.54*Math.sin(Math.PI*tA));
    const base = positions.length / 3;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const envelope = Math.sin(Math.PI * t);
      const x = sx + ox + driftX * t + curveAmount * envelope;
      const z = sz + oz + driftZ * t + curveAmount * .54 * envelope;
      const y = top - depth * t;
      for (let col = 0; col < cols; col++) {
        const u = col - 1;
        positions.push(x, y, z);
        uv0.push(u, t);
        uv1.push(phase, size);
        uv2.push(ax, az);
      }
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols - 1; col++) {
      const a = base + row * cols + col;
      const b = a + cols;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const mesh = new pc.Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setUvs(0, uv0);
  mesh.setUvs(1, uv1);
  mesh.setUvs(2, uv2);
  mesh.setIndices(indices);
  mesh.update();
  const material = new pc.ShaderMaterial({
    uniqueName: 'BadaTrialRefractedScatteringRays',
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_texCoord0: pc.SEMANTIC_TEXCOORD0,
      vertex_texCoord1: pc.SEMANTIC_TEXCOORD1,
      vertex_texCoord2: pc.SEMANTIC_TEXCOORD2
    },
    vertexGLSL: `
      attribute vec3 vertex_position;
      attribute vec2 vertex_texCoord0;
      attribute vec2 vertex_texCoord1;
      attribute vec2 vertex_texCoord2;
      uniform vec2 uCenter;
      uniform float uTile;
      varying float vWrapFade;
      uniform mat4 matrix_model;
      uniform mat4 matrix_viewProjection;
      uniform vec3 view_position;
      uniform float uTime;
      uniform float uDeep;
      varying vec2 vUv;
      varying vec2 vRay;
      varying float vDistance;
      varying float vWorldY;
      void main(void) {
        vec3 p = vertex_position;
        vec2 rel = mod(vertex_texCoord2 - uCenter + .5 * uTile, uTile) - .5 * uTile;
        p.xz += uCenter + rel - vertex_texCoord2;
        vWrapFade = 1.0 - smoothstep(.68, .98, max(abs(rel.x), abs(rel.y)) / (.5 * uTile));
        float envelope = sin(3.14159265 * vertex_texCoord0.y);
        p.x += .19 * envelope * sin(uTime * .34 + vertex_texCoord1.x + vertex_texCoord0.y * 3.4);
        p.z += .13 * envelope * cos(uTime * .29 + vertex_texCoord1.x);
        vec3 toEye = normalize(view_position - p);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toEye));
        float width = mix(.32 + 3.65 * pow(vertex_texCoord0.y, 1.02), .20 + 2.65 * pow(vertex_texCoord0.y, 1.1), uDeep) * vertex_texCoord1.y;
        p += right * vertex_texCoord0.x * width;
        vec4 world = matrix_model * vec4(p, 1.0);
        gl_Position = matrix_viewProjection * world;
        vUv = vertex_texCoord0;
        vRay = vertex_texCoord1;
        vDistance = distance(world.xyz, view_position);
        vWorldY=world.y;
      }`,
    fragmentGLSL: `
      precision highp float;
      uniform float uTime;
      uniform float uDebug;
      uniform float uDeep;
      uniform float uShallow;
      varying float vWrapFade;
      varying vec2 vUv;
      varying vec2 vRay;
      varying float vDistance;
      varying float vWorldY;
      void main(void) {
        if (uDebug > .5) { gl_FragColor = vec4(1.0, .05, .05, .6); return; }
        float radial = exp(-5.0 * vUv.x * vUv.x);
        float halo = exp(-1.8 * vUv.x * vUv.x);
        float edgeFade = 1.0 - smoothstep(.62, 1.0, abs(vUv.x));
        float surfaceEntry = smoothstep(0.0, .075, vUv.y);
        float waterLoss = pow(max(0.0, 1.0 - vUv.y), 1.02);
        float distanceFade = 1.0 - smoothstep(42.0, 90.0, vDistance);
        float depthFade=smoothstep(-67.0,14.0,vWorldY);
        float shimmer = .94 + .06 * sin(uTime * .47 + vRay.x + vUv.y * 12.0);
        float shallowBoost = 2.7 * pow(uShallow, 1.3) * vWrapFade * smoothstep(1.5, 6.0, vDistance);
        float alpha = mix(.048 * radial + .360 * halo, .035 * radial + .205 * halo, uDeep) * edgeFade * surfaceEntry * waterLoss * distanceFade * depthFade * vRay.y * shimmer * shallowBoost;
        if (alpha < .001) discard;
        vec3 deepColor = mix(vec3(.52, .81, .82),vec3(.48,.66,.87),uDeep);
        vec3 surface = mix(vec3(.89, .96, .81),vec3(.78,.87,.98),uDeep);
        vec3 color = mix(deepColor, surface, pow(1.0 - vUv.y, 1.8));
        gl_FragColor = vec4(color, alpha);
      }`
  });
  material.blendType = pc.BLEND_ADDITIVEALPHA;
  material.depthWrite = false;
  material.depthTest = !debug;
  if (debug) material.blendType = pc.BLEND_NORMAL;
  material.cull = pc.CULLFACE_NONE;
  const entity = new pc.Entity('Trial world-anchored curved scattering beams');
  const instance = new pc.MeshInstance(mesh, material);
  instance.cull = false;
  instance.setParameter('uTime', 0);
  instance.setParameter('uDebug', debug ? 1 : 0);
  instance.setParameter('uDeep', deep ? 1 : 0);
  instance.setParameter('uShallow', 1);
  instance.setParameter('uTile', TILE);
  instance.setParameter('uCenter', [0, 0]);
  const cam = app.root.findComponents('camera')[0];
  entity.addComponent('render', { meshInstances: [instance] });
  app.root.addChild(entity);
  let elapsed = 0;
  return {
    entity, count: raySeeds.length, triangles: indices.length / 3,
    update(dt) {
      elapsed += dt; instance.setParameter('uTime', elapsed);
      if (cam) { const c = cam.entity.getPosition(), f = cam.entity.forward, h = Math.hypot(f.x, f.z) || 1;
        instance.setParameter('uCenter', [c.x + f.x / h * 22, c.z + f.z / h * 22]); }
    },
    setShallow(k) { instance.setParameter('uShallow', k); }
  };
};
