/* 꼬로록 · wider sea with a real drop-off into the deep.
   Builds one extra seabed mesh around the original 330 × 330 m seabed:
   - east / west / north: a wide shelf that continues from the original edge and slopes gently down
   - south: the shelf runs to a cliff (≈ z 300) that falls about 360 m straight down to an abyss floor
   The original seabed is left untouched; the new mesh starts exactly at its edge heights.
   Returns { entity, bounds, floorAt(x,z) } for collision and the HUD. */
globalThis.createBadaDeepTrench = function ({ app, pc, sea, instances, material }) {
  const IN = { x0: -165, x1: 165, z0: -155, z1: 175 };          // original seabed
  const OUT = { x0: -430, x1: 430, z0: -330, z1: 640 };          // new playable extent
  const ABYSS = -420;                                            // abyss floor height

  // 1. original edge heights (the seabed is a regular 181 × 181 grid)
  const ground = instances(sea).find(m => m.node.name === 'Seabed');
  const pos = []; ground.mesh.getPositions(pos);
  const wt = ground.node.getWorldTransform(), N = 181, grid = new Float32Array(N * N);
  const v = new pc.Vec3(), w = new pc.Vec3();
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2]); wt.transformPoint(v, w);
    const gx = Math.round((w.x - IN.x0) / (IN.x1 - IN.x0) * (N - 1)), gz = Math.round((w.z - IN.z0) / (IN.z1 - IN.z0) * (N - 1));
    if (gx >= 0 && gx < N && gz >= 0 && gz < N) grid[gz * N + gx] = w.y;
  }
  function inner(x, z) {                                          // bilinear height on the original seabed
    const fx = (x - IN.x0) / (IN.x1 - IN.x0) * (N - 1), fz = (z - IN.z0) / (IN.z1 - IN.z0) * (N - 1);
    const ix = Math.max(0, Math.min(N - 2, Math.floor(fx))), iz = Math.max(0, Math.min(N - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - ix)), tz = Math.min(1, Math.max(0, fz - iz));
    const a = grid[iz * N + ix], b = grid[iz * N + ix + 1], c = grid[(iz + 1) * N + ix], d = grid[(iz + 1) * N + ix + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  // smooth value noise
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
  }
  const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 7, z * 2.1 + 3) * .3 + noise(x * 4.3 + 11, z * 4.3 + 5) * .15;
  const smooth = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

  // 2. height outside the original seabed
  const cliffZ = x => 300 + 26 * Math.sin(x * .017 + .6) + 12 * Math.sin(x * .049 + 2.1);
  function height(x, z) {
    const cx = Math.min(IN.x1, Math.max(IN.x0, x)), cz = Math.min(IN.z1, Math.max(IN.z0, z));
    const d = Math.hypot(x - cx, z - cz);                         // distance from the original seabed
    const edge = inner(cx, cz);
    // shelf: keeps the edge height, then slopes down gently with low rolling hills
    let h = edge - Math.min(1, d / 160) * 26 - d * .02 + (fbm(x * .018, z * .018) - .5) * 14 * smooth(0, 40, d);
    // the far rim of the wings rises a little so the map has a soft wall instead of an edge
    const rim = Math.max(Math.abs(x) - 380, -z - 290, 0);
    h += smooth(0, 50, rim) * 40;
    // south cliff: a near-vertical drop with ledges, then the abyss floor
    const zc = cliffZ(x), drop = smooth(zc - 10, zc + 42, z);
    if (drop > 0) {
      const ledges = Math.sin((z - zc) * .32) * 6 * drop * (1 - drop) * 4;         // small terraces on the face
      const floor = ABYSS + (fbm(x * .012 + 40, z * .012) - .5) * 40 + Math.max(0, z - zc - 120) * .05;
      h = h * (1 - drop) + floor * drop + ledges + (fbm(x * .08, z * .08) - .5) * 10 * drop * (1 - drop) * 4;
    }
    return h;
  }

  // 3. mesh (3 m grid; cells fully inside the original seabed are skipped)
  const S = 3, nx = Math.round((OUT.x1 - OUT.x0) / S) + 1, nz = Math.round((OUT.z1 - OUT.z0) / S) + 1;
  const P = new Float32Array(nx * nz * 3), H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = OUT.x0 + i * S, z = OUT.z0 + j * S, k = j * nx + i;
    const insideOld = x > IN.x0 && x < IN.x1 && z > IN.z0 && z < IN.z1;
    const y = insideOld ? inner(x, z) - .35 : height(x, z);      // tuck under the old seabed where they overlap
    P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; H[k] = y;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const x = OUT.x0 + i * S, z = OUT.z0 + j * S;
    if (x >= IN.x0 + 3 && x + S <= IN.x1 - 3 && z >= IN.z0 + 3 && z + S <= IN.z1 - 3) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const mesh = new pc.Mesh(app.graphicsDevice);
  mesh.setPositions(P); mesh.setIndices(idx);
  const normals = pc.calculateNormals(Array.from(P), idx); mesh.setNormals(normals);
  mesh.update();
  const entity = new pc.Entity('Deep trench and wide shelf');
  entity.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)] });
  entity.render.castShadows = false; entity.render.receiveShadows = true;
  app.root.addChild(entity);

  function floorAt(x, z) {                                        // height of the new ground (bilinear on the grid)
    const fx = (x - OUT.x0) / S, fz = (z - OUT.z0) / S, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return Infinity;
    const tx = fx - i, tz = fz - j, k = j * nx + i;
    return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + nx] * (1 - tx) + H[k + nx + 1] * tx) * tz;
  }
  return { entity, bounds: OUT, abyss: ABYSS, cliffZ, floorAt };
};
