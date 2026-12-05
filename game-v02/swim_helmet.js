/* 꼬로록 · clear glass bubble helmet while exploring the sea.
   A see-through sphere around the swimmer's head (ears included), so the head reads from every side.
   The glass is drawn in its own layer BEFORE the character, so the character — including the swimming
   arms when they pass the head — is always drawn on top of the glass; only the rim and highlights of
   the bubble show around the head. Sea mode only.
   Sizes are in the player model's units, measured on the AccuRig rig (neck → head joint = 0.161). */
globalThis.createBadaSwimHelmet = function ({ app, pc, player, camera }) {
  const head = player.findByName('CC_Base_Head'), neck = player.findByName('CC_Base_NeckTwist01');
  if (!head || !neck) return null;
  const NECK_TO_HEAD = .1608, CENTER_UP = .15, RADIUS = .45;

  const material = new pc.StandardMaterial();
  material.name = 'Swim bubble helmet glass';
  material.diffuse = new pc.Color(.86, .94, 1);
  material.specular = new pc.Color(.8, .9, .98);
  material.useMetalness = false; material.gloss = .82;
  material.emissive = new pc.Color(1, 1, 1); material.emissiveIntensity = 1;
  material.opacity = .36; material.blendType = pc.BLEND_NORMAL;
  material.depthWrite = false; material.cull = pc.CULLFACE_BACK;
  material.useFog = true;
  // clear in the middle, milky toward the rim (fresnel), plus two small soft reflections
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('opacityPS', `
uniform float material_opacity;
void getOpacity() {
  vec3 n = normalize(dVertexNormalW), v = normalize(view_position - vPositionW);
  float edge = pow(1.0 - abs(dot(n, v)), 1.6);
  dAlpha = clamp(material_opacity * (0.18 + 1.9 * edge), 0.0, 0.7);
}`);
  material.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS', `
uniform vec3 uHelmetRight;
uniform vec3 uHelmetUp;
void getEmission() {
  vec3 n = normalize(dVertexNormalW);
  float x = dot(n, uHelmetRight), y = dot(n, uHelmetUp);
  float g1 = exp(-((x + .42) * (x + .42) * 22.0 + (y - .52) * (y - .52) * 34.0));
  float g2 = exp(-((x - .5) * (x - .5) * 60.0 + (y + .38) * (y + .38) * 90.0));
  vec3 v = normalize(view_position - vPositionW);
  float rim = pow(1.0 - abs(dot(n, v)), 3.0);
  dEmission = vec3(.9, .97, 1.0) * (g1 * .55 + g2 * .25) + vec3(.55, .78, .9) * rim * .25;
}`);
  material.update();

  const opts = { radius: 1, latitudeBands: 40, longitudeBands: 48 };
  const mesh = pc.SphereGeometry && pc.Mesh.fromGeometry ? pc.Mesh.fromGeometry(app.graphicsDevice, new pc.SphereGeometry(opts)) : pc.createSphere(app.graphicsDevice, opts);
  const helmet = new pc.Entity('Swim bubble helmet');
  helmet.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)] });
  helmet.render.castShadows = false; helmet.render.receiveShadows = false;
  app.root.addChild(helmet);

  // own layer, placed just before the character layer (falls back to the world transparent pass)
  let ordered = false, tries = 0;
  function order() {
    if (ordered) return;
    const layers = app.scene.layers, ch = layers.getLayerByName('Character standard PBR');
    if (!ch && ++tries < 120) return;
    const layer = new pc.Layer({ name: 'Swim helmet glass' });
    const at = ch ? layers.getOpaqueIndex(ch) : layers.getTransparentIndex(layers.getLayerById(pc.LAYERID_WORLD)) + 1;
    layers.insertTransparent(layer, at);
    camera.camera.layers = [...camera.camera.layers, layer.id];
    helmet.render.layers = [layer.id];
    ordered = true;
  }
  const a = new pc.Vec3(), b = new pc.Vec3(), up = new pc.Vec3(), c = new pc.Vec3(), r = new pc.Vec3(), u = new pc.Vec3();
  const mi = helmet.render.meshInstances[0];
  app.on('update', () => {
    order();
    a.copy(head.getPosition()); b.copy(neck.getPosition());
    up.sub2(a, b); const s = up.length() / NECK_TO_HEAD; if (s < 1e-6) return; up.mulScalar(1 / up.length());
    c.copy(up).mulScalar(CENTER_UP * s).add(a);
    helmet.setPosition(c); helmet.setLocalScale(RADIUS * s, RADIUS * s, RADIUS * s);
    camera.getRotation().transformVector(pc.Vec3.RIGHT, r); camera.getRotation().transformVector(pc.Vec3.UP, u);
    mi.setParameter('uHelmetRight', [r.x, r.y, r.z]); mi.setParameter('uHelmetUp', [u.x, u.y, u.z]);
  });
  return { entity: helmet, material };
};
