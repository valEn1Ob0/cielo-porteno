/* ---------- Portaaviones ---------- */
const CV = { x: wx(1770), z: wz(560), y: 9.4, L: 118, W: 25 };
{
  const d = V3(wx(1430) - CV.x, 0, wz(900) - CV.z).normalize();
  CV.dx = d.x;
  CV.dz = d.z;
}
const cvLocal = (x, z) => {
  const a = x - CV.x,
    b = z - CV.z;
  return [a * CV.dx + b * CV.dz, -a * CV.dz + b * CV.dx];
}; // [adelante, estribor]
function surface(x, z) {
  if (runwayDist(x, z) < 60) return { y: RWY.y, k: 1 };
  const [u, v] = cvLocal(x, z);
  if (Math.abs(u) < CV.L && v > -CV.W - 1 && v < CV.W) return { y: CV.y, k: 2 };
  return null;
}
function buildCarrier() {
  const g = new THREE.Group(),
    st = [],
    C = (o, c) => {
      o.userData.c = new THREE.Color(c);
      st.push(o);
      return o;
    },
    B = (w, h, d, x, y, z, c, ry = 0) => {
      const o = new THREE.BoxGeometry(w, h, d);
      if (ry) o.rotateY(ry);
      o.translate(x, y, z);
      return C(o, c);
    };
  const L = CV.L,
    W = CV.W,
    D = CV.y;
  /* casco: secciones con lanzamiento de proa */ const sec = [
    [-L + 2, 0.72, 0.9],
    [-L * 0.7, 0.8, 1],
    [-L * 0.2, 0.86, 1],
    [L * 0.3, 0.8, 1],
    [L * 0.62, 0.6, 0.94],
    [L * 0.84, 0.32, 0.78],
    [L * 0.95, 0.1, 0.6],
  ];
  C(
    loft(
      sec.map((s) => {
        const w = W * 0.62 * s[1],
          t = W * 0.82 * s[2],
          r = [],
          n = 10;
        for (let i = 0; i <= n; i++) {
          const f = i / n,
            y = -2 + f * (D + 1.2),
            x = lerp(w, t, Math.pow(f, 2.2));
          r.push([x, y, -s[0] - f * (s[0] > L * 0.6 ? 9 : 0)]);
        }
        for (let i = n; i >= 0; i--) r.push([-r[i][0], r[i][1], r[i][2]]);
        return r;
      }),
      true,
      true,
    ),
    0x6d757c,
  );
  /* cubierta con pista en angulo */ const sh = new THREE.Shape();
  [
    [-W * 0.55, -L],
    [W * 0.72, -L],
    [W * 0.92, -L * 0.8],
    [W * 0.96, L * 0.3],
    [W * 0.7, L * 0.62],
    [W * 0.58, L],
    [-W * 0.5, L],
    [-W * 0.62, L * 0.55],
    [-W, L * 0.28],
    [-W, -L * 0.35],
    [-W * 0.8, -L * 0.75],
  ].forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const dg = new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false });
  dg.rotateX(-Math.PI / 2);
  dg.translate(0, D - 1.12, 0);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 2048;
  const c = cv.getContext('2d'),
    X = (x) => (x / (W * 2) + 0.5) * 512,
    Y = (y) => (0.5 - y / (L * 2)) * 2048;
  c.fillStyle = '#676d71';
  c.fillRect(0, 0, 512, 2048);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(${Math.random() < 0.5 ? '20,20,20' : '120,120,120'},.07)`;
    c.fillRect(Math.random() * 512, Math.random() * 2048, 3 + Math.random() * 22, 10 + Math.random() * 60);
  }
  c.strokeStyle = '#e9e9e2';
  c.fillStyle = '#e9e9e2';
  c.lineWidth = 3;
  const ln = (a, b, d, e, w = 3, ds = []) => {
    c.lineWidth = w;
    c.setLineDash(ds);
    c.beginPath();
    c.moveTo(X(a), Y(b));
    c.lineTo(X(d), Y(e));
    c.stroke();
    c.setLineDash([]);
  };
  ln(-8, -L + 3, -8, L * 0.42, 5, [40, 26]);
  ln(-18, -L + 3, -18, L * 0.3, 4);
  ln(3, -L + 3, 3, L * 0.5, 4);
  for (const x of [-7, 7]) {
    ln(x, L * 0.1, x, L - 3, 2);
    ln(x + 0.7, L * 0.1, x + 0.7, L - 3, 2);
  }
  c.strokeStyle = '#d9a520';
  ln(12, -L * 0.9, 14, L * 0.8, 3, [14, 10]);
  c.strokeStyle = '#14161a';
  for (let i = 0; i < 4; i++) ln(-20, -L * 0.72 + i * 9, 6, -L * 0.72 + i * 9, 3);
  c.fillStyle = 'rgba(15,15,15,.4)';
  for (let i = 0; i < 60; i++)
    c.fillRect(X(-10 + Math.random() * 5), Y(-L * 0.3 + Math.random() * 40), 3, 60 + Math.random() * 160);
  c.fillStyle = '#e9e9e2';
  c.font = '800 120px "Saira Extra Condensed","Arial Narrow",sans-serif';
  c.textAlign = 'center';
  c.fillText('25', X(0), Y(L * 0.82));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  {
    const u = dg.attributes.uv,
      p = dg.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / (W * 2) + 0.5, -p.getZ(i) / (L * 2) + 0.5);
  }
  const dm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  const de = mesh(dg, dm);
  g.add(de);
  /* isla */ B(6, 8, 24, W * 0.78, D + 4, -8, 0x7b838a);
  B(5, 5, 13, W * 0.78, D + 10.5, -10, 0x7f878e);
  B(5.6, 1.2, 13.6, W * 0.78, D + 11, -10, 0x1b2329);
  B(5.4, 1, 24.6, W * 0.78, D + 6, -8, 0x1b2329);
  B(1, 15, 1, W * 0.78, D + 19, -7, 0x60686f);
  B(7, 0.4, 0.4, W * 0.78, D + 22, -7, 0x60686f);
  B(5, 0.4, 0.4, W * 0.78, D + 25, -7, 0x60686f);
  const fu = new THREE.CylinderGeometry(1.8, 2.3, 7, 14);
  fu.translate(W * 0.78, D + 14, -1.5);
  C(fu, 0x5b6269);
  const rd = B(6, 2.4, 0.3, 0, 0, 0, 0x4a5157);
  {
    const m = new THREE.Mesh(rd, new THREE.MeshStandardMaterial({ color: 0x4a5157 }));
    st.pop();
    m.position.set(W * 0.78, D + 17.5, -14);
    g.add(m);
    CV.radar = m;
  }
  for (const z of [-L * 0.5, L * 0.45, L * 0.1]) B(3, 2, 5, -W * 0.95, D - 2, z, 0x646c73);
  for (let i = 0; i < 22; i++) B(0.1, 1, 0.1, W * 0.95 * (i % 2 ? 1 : -0.98), D + 0.3, -L * 0.3 + i * 5, 0x9aa0a5);
  {
    /* estacionados con las alas plegadas hacia atras y el tren abajo */
    const [gp, mp] = avionParado('f14', { flecha: 1.05, tren: 1, comp: 0.55 }),
      es = new THREE.InstancedMesh(gp, mp, 6);
    for (let i = 0; i < 6; i++) {
      const a = i < 4 ? { x: W * 0.62, z: 24 + i * 13.5, r: 2.2 } : { x: W * 0.55, z: 78 + (i - 4) * 13, r: 2.5 };
      q1.setFromAxisAngle(AXU, a.r);
      es.setMatrixAt(i, _m.compose(t1.set(a.x, D + 1.64, a.z), q1, t2.setScalar(0.72)));
    }
    es.castShadow = es.receiveShadow = true;
    es.computeBoundingSphere();
    G.estac = es;
    g.add(es);
  }
  for (let i = 0; i < 5; i++)
    B(
      1.4,
      1.1,
      2.6,
      W * 0.5 - (i % 2) * 2,
      D + 0.5,
      -40 + i * 6,
      [0xd9b021, 0xd9b021, 0xb9402a, 0xd9b021, 0x3a6a40][i],
    );
  {
    const R = rng(3),
      cs = [0xd9b021, 0xc2402c, 0x3b7a45, 0x7a3fa0, 0x2f66b0, 0xe4e4de];
    for (let i = 0; i < 26; i++) {
      const x = W * 0.3 + R() * W * 0.5,
        z = -60 + R() * 130,
        c2 = cs[(R() * 6) | 0];
      B(0.34, 0.5, 0.24, x, D + 0.95, z, c2);
      B(0.3, 0.55, 0.22, x, D + 0.38, z, 0x24303a);
      const h = new THREE.SphereGeometry(0.17, 8, 6);
      h.translate(x, D + 1.35, z);
      C(h, c2);
    }
  }
  const m = new THREE.Mesh(
    mergeG(st, true),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15 }),
  );
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  g.position.set(CV.x, 0, CV.z);
  g.rotation.y = Math.atan2(-CV.dx, -CV.dz);
  g.traverse((o) => (o.frustumCulled = false));
  scene.add(g);
  CV.g = g;
  const isl = V3(W * 0.78, 0, -8)
    .applyAxisAngle(AXU, g.rotation.y)
    .add(g.position);
  const os = CITY.solids;
  CITY.solids = (x, y, z, r) => {
    const h = os(x, y, z, r);
    if (h) return h;
    const [u, v] = cvLocal(x, z);
    if (Math.abs(u) < CV.L && Math.abs(v) < CV.W && y < CV.y - 1.5) return CV.y;
    if (
      Math.abs(x - isl.x) < 12 &&
      Math.abs(z - isl.z) < 12 &&
      y < CV.y + 14 &&
      Math.abs(u - 8) < 12 &&
      Math.abs(v - CV.W * 0.78) < 3.4 + r
    )
      return CV.y + 14;
    return 0;
  };
  /* luces de cubierta */ const q = [];
  for (let i = 0; i < 26; i++) {
    const u = -CV.L + 5 + i * 6.2;
    for (const v of [-18, 3]) q.push(CV.x + CV.dx * u - CV.dz * v, CV.y + 0.4, CV.z + CV.dz * u + CV.dx * v);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  const l = new THREE.Points(lg, G.lamps.material);
  l.frustumCulled = false;
  scene.add(l);
  LM.porta = [mx(CV.x), mz(CV.z), 0, 'Portaaviones'];
}
