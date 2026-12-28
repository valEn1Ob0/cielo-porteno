/* --- modelo del Chimango, monomotor (f16 en el código) --- */
function buildF16() {
  const j = new THREE.Group(),
    b = new THREE.Group();
  j.add(b);
  const dm = newDM(),
    K = {
      grp: j,
      body: b,
      dm,
      one: true,
      cut: 2.2,
      fz: 3.55,
      nosw: true,
      wsk: [],
      fsk: [],
      flp: [],
      slt: [],
      nzm: [],
      w: [],
      stab: [],
      rud: [],
      rgv: [],
      fdec: [],
      rdl: [],
      pl: [],
      noz: [],
      msl: [],
    };
  const top = 0x727d86,
    bot = 0x9eaab0,
    hull = skin(top, bot, { nose: 0x4a525a, zn: -6.7, dm }),
    flat = skin(top, bot, { dm }),
    met = skin(0x4a4744, 0x3f3b38, { metal: 0.9, rough: -0.15 }),
    dk = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1, side: THREE.DoubleSide });
  met.side = THREE.DoubleSide;
  b.add(
    mesh(
      loft(
        [
          [-7.95, 0, -0.1, 0.02, 0.02, 0.02],
          [-7.7, 0, -0.1, 0.11, 0.11, 0.11],
          [-7, 0, -0.07, 0.28, 0.28, 0.28],
          [-6, 0, -0.02, 0.43, 0.43, 0.41],
          [-5, 0, 0.02, 0.53, 0.52, 0.48],
          [-3.8, 0, 0.06, 0.62, 0.6, 0.5, 2.2],
          [-2.4, 0, 0.1, 0.78, 0.62, 0.5, 2.4],
          [-0.8, 0, 0.1, 0.98, 0.6, 0.5, 2.6],
          [1, 0, 0.08, 1.06, 0.6, 0.56, 2.6],
          [3, 0, 0.05, 1.0, 0.62, 0.62, 2.4],
          [4.8, 0, 0.02, 0.84, 0.64, 0.64, 2.1],
          [6.2, 0, 0, 0.66, 0.64, 0.64, 2],
          [6.55, 0, 0, 0.62, 0.62, 0.62, 2],
        ].map((s) => ring(s[0], s[1], s[2], s[3], s[4], s[5], s[6] || 2)),
      ),
      hull,
    ),
  );
  /* toma ventral */ b.add(
    mesh(
      loft(
        [
          [-3.5, 0.6, 0.24, 0.33],
          [-3.2, 0.64, 0.27, 0.37],
          [-2, 0.67, 0.3, 0.42],
          [-0.4, 0.7, 0.34, 0.42],
          [1.4, 0.7, 0.36, 0.36],
          [3.2, 0.6, 0.36, 0.2],
          [4.6, 0.45, 0.3, 0.06],
        ].map((s) => ring(s[0], 0, -0.72, s[1], s[2], s[3], 2.7)),
        false,
        true,
      ),
      hull,
    ),
  );
  b.add(
    mesh(loft([ring(-3.44, 0, -0.73, 0.56, 0.2, 0.3, 2.7), ring(-1.4, 0, -0.7, 0.42, 0.2, 0.3, 2.4)], false, true), dk),
  );
  b.add(mesh(new THREE.BoxGeometry(0.9, 0.05, 2.4), flat, 0, -0.47, -2.2));
  for (const s of [-1, 1]) {
    b.add(mesh(wing([0.42 * s, 0.16, -4.3, 4.2, 0.08], [0.98 * s, 0.12, -1.6, 2.6, 0.1]), flat));
    const w = new THREE.Group();
    w.position.set(0.95 * s, 0.1, -0.75);
    const wm = skin(top, bot, { dm, ds: 1 });
    K.wsk.push(wm);
    w.add(mesh(wing([0, 0, 0, 4.75, 0.21], [3.68 * s, -0.03, 3.1, 1.2, 0.06]), wm));
    {
      const fg = new THREE.Group();
      fg.position.set(0, 0, 3.55);
      fg.add(mesh(wing([0.1 * s, 0, 0, 1.22, 0.12], [2.45 * s, -0.02, 0, 0.85, 0.07]), wm));
      w.add(fg);
      K.flp.push(fg);
      const sg = new THREE.Group();
      K.slt.push(sg);
      w.add(sg);
    }
    const rd = mesh(
      new THREE.CircleGeometry(0.46, 28),
      new THREE.MeshStandardMaterial({
        map: K.dec || (K.dec = decal()),
        transparent: true,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
      2.3 * s,
      0.105,
      3,
    );
    rd.rotation.x = -Math.PI / 2;
    rd.castShadow = false;
    w.add(rd);
    K.rdl.push(rd);
    const rail = new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8);
    rail.rotateX(Math.PI / 2);
    w.add(mesh(rail, flat, 3.74 * s, -0.03, 3.4));
    const lt = mesh(
      new THREE.SphereGeometry(0.06, 8, 6),
      new THREE.MeshBasicMaterial({ color: s < 0 ? new THREE.Color(14, 0.5, 0.3) : new THREE.Color(0.3, 12, 2) }),
      3.7 * s,
      0.05,
      3.2,
    );
    lt.castShadow = false;
    w.add(lt);
    b.add(w);
    K.w.push(w);
    const st = new THREE.Group();
    st.position.set(0.82 * s, -0.08, 5.1);
    st.add(mesh(wing([0, 0, -0.7, 2.1, 0.13], [1.95 * s, -0.3, 0.85, 0.75, 0.05]), flat));
    b.add(st);
    K.stab.push(st);
    const vf = mesh(fin([0, 0, 3.6, 1.3, 0.06], [0, 0.7, 3.95, 0.8, 0.04]), flat, 0.52 * s, -0.55, 0);
    vf.rotation.z = Math.PI - 0.3 * s;
    b.add(vf);
  }
  const fm = skin(top, top, { dm, ds: 1 });
  K.fsk.push(fm, fm);
  const vt = new THREE.Group();
  vt.position.set(0, 0.55, 0);
  vt.add(mesh(fin([0, 0, 2.2, 4.1, 0.24], [0, 2.95, 5.2, 1.5, 0.09]), fm));
  vt.add(mesh(fin([0, 0, 0.2, 2.6, 0.12], [0, 0.55, 2.4, 0.6, 0.08]), fm));
  const rg = new THREE.Group();
  rg.position.set(0, 0.35, 6.15);
  rg.add(mesh(fin([0, 0, 0, 0.8, 0.11], [0, 2.2, 0.5, 0.55, 0.06]), fm));
  vt.add(rg);
  K.rud.push(rg);
  K.rgv.push(rg, rg);
  for (const s of [-1, 1]) {
    const fl = mesh(
      new THREE.PlaneGeometry(0.95, 0.58),
      new THREE.MeshStandardMaterial({
        map: K.fl || (K.fl = flagTex()),
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
      0.1 * s,
      2.1,
      5.45,
    );
    fl.rotation.y = (Math.PI / 2) * s;
    fl.castShadow = false;
    vt.add(fl);
    K.fdec.push(fl);
  }
  b.add(vt);
  const noz = new THREE.LatheGeometry(
    [
      [0.63, 0],
      [0.66, 0.2],
      [0.6, 0.65],
      [0.48, 1.1],
      [0.44, 1.12],
      [0.43, 0.85],
      [0.5, 0.2],
    ].map((p) => new THREE.Vector2(p[0], p[1])),
    26,
  );
  noz.rotateX(Math.PI / 2);
  const nm = mesh(noz, met, 0, 0, 6.5);
  b.add(nm);
  K.nzm.push(nm);
  const inn = mesh(new THREE.CircleGeometry(0.47, 24), nozInMat(), 0, 0, 6.8);
  inn.castShadow = false;
  b.add(inn);
  K.noz.push(inn);
  const pl = new THREE.CylinderGeometry(0.03, 0.43, 1, 20, 14, true);
  pl.rotateX(Math.PI / 2);
  pl.translate(0, 0, 0.5);
  const pm = mesh(pl, plumeMat(), 0, 0, 7.55);
  pm.castShadow = pm.receiveShadow = false;
  pm.scale.set(1, 1, 6);
  pm.renderOrder = 5;
  b.add(pm);
  K.pl.push(pm);
  /* cupula de una pieza, sin arco delantero */ const can = mesh(
    loft(
      [
        [-5.75, 0.36, 0.03, 0.03],
        [-5.4, 0.4, 0.22, 0.26],
        [-4.7, 0.45, 0.38, 0.55],
        [-3.9, 0.5, 0.45, 0.72],
        [-3.1, 0.54, 0.45, 0.68],
        [-2.4, 0.58, 0.38, 0.48],
        [-1.7, 0.62, 0.24, 0.24],
        [-1.2, 0.66, 0.06, 0.06],
      ].map((q) => ring(q[0], 0, q[1], q[2], q[3], 0.2, 2, 24)),
    ),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b2f16,
      roughness: 0.03,
      metalness: 0.55,
      transparent: true,
      opacity: 0.46,
      envMapIntensity: 1.5,
    }),
  );
  can.renderOrder = 4;
  can.castShadow = false;
  b.add(can);
  b.add(
    mesh(
      new THREE.SphereGeometry(0.17, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: 0.25 }),
      0,
      0.92,
      -3.95,
    ),
  );
  b.add(
    mesh(new THREE.BoxGeometry(0.42, 0.62, 0.28), new THREE.MeshStandardMaterial({ color: 0x3b4334 }), 0, 0.62, -3.65),
  );
  b.add(
    mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.05, metalness: 0.6 }),
      0,
      0.92,
      -4.03,
    ),
  );
  {
    const ag = new THREE.Group();
    ag.position.set(0, 0.12, 5.6);
    for (const s of [-1, 1]) ag.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 1), flat, 0.72 * s, 0, 0.5));
    b.add(ag);
    K.brk = ag;
  }
  for (const [x, y, z] of [
    [-4.72, 0.02, 2.4],
    [4.72, 0.02, 2.4],
    [-3.45, -0.3, 1.6],
    [3.45, -0.3, 1.6],
  ]) {
    const m = buildMissile(0.92);
    m.position.set(x, y, z);
    b.add(m);
    K.msl.push(m);
  }
  const gear = new THREE.Group(),
    gm = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4, metalness: 0.3 }),
    tm = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
  for (const [x, z, r] of [
    [0, -2.6, 0.26],
    [-1.15, 1.35, 0.36],
    [1.15, 1.35, 0.36],
  ]) {
    const l = new THREE.CylinderGeometry(0.07, 0.07, 1.55, 8);
    if (x) l.rotateZ(x > 0 ? 0.32 : -0.32);
    gear.add(mesh(l, gm, x * 0.8, -1.55, z));
    const wh = new THREE.CylinderGeometry(r, r, 0.22, 18);
    wh.rotateZ(Math.PI / 2);
    gear.add(mesh(wh, tm, x, -2.6 + r, z));
  }
  b.add(gear);
  K.gear = gear;
  b.scale.setScalar(0.72);
  K.lt = [];
  return K;
}
