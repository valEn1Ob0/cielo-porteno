/* --- cargas colgadas --- */
function storeMesh(k, one) {
  const g = new THREE.Group(),
    ol = new THREE.MeshStandardMaterial({ color: 0x4d5535, roughness: 0.7 }),
    wt = new THREE.MeshStandardMaterial({ color: 0xc9ced0, roughness: 0.45 }),
    lat = (p, m) => {
      const q = new THREE.LatheGeometry(
        p.map((v) => new THREE.Vector2(v[0], v[1])),
        16,
      );
      q.rotateX(Math.PI / 2);
      return mesh(q, m);
    },
    fins = (n, w, l, z, m) => {
      for (let i = 0; i < n; i++) {
        const f = mesh(new THREE.BoxGeometry(w, 0.02, l), m, 0, 0, z);
        f.rotation.z = (i * Math.PI) / n + 0.785;
        g.add(f);
      }
    };
  if (k === 'bomb' || k === 'gbu') {
    g.add(
      lat(
        [
          [0, -1.1],
          [0.06, -1],
          [0.12, -0.75],
          [0.137, -0.4],
          [0.137, 0.3],
          [0.1, 0.75],
          [0.07, 1.1],
          [0, 1.12],
        ],
        ol,
      ),
    );
    if (k === 'bomb') {
      fins(2, 0.42, 0.34, 0.95, ol);
      g.add(
        mesh(
          new THREE.TorusGeometry(0.138, 0.012, 6, 18),
          new THREE.MeshStandardMaterial({ color: 0xd9b52a }),
          0,
          0,
          -0.62,
        ),
      );
    } else {
      g.add(
        lat(
          [
            [0, -1.75],
            [0.05, -1.7],
            [0.06, -1.2],
            [0.1, -1],
          ],
          wt,
        ),
      );
      fins(2, 0.5, 0.2, -1.3, wt);
      fins(2, 0.95, 0.42, 1, wt);
    }
  } else if (k === 'roc') {
    const c = new THREE.CylinderGeometry(0.2, 0.2, 2.3, 18);
    c.rotateX(Math.PI / 2);
    g.add(mesh(c, wt));
    const f = mesh(
      new THREE.CircleGeometry(0.19, 18),
      new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.9 }),
      0,
      0,
      -1.16,
    );
    f.rotation.y = Math.PI;
    g.add(f);
    for (let i = 0; i < 7; i++) {
      const a = i * 1.047,
        r = i ? 0.11 : 0,
        q = mesh(new THREE.SphereGeometry(0.03, 8, 6), wt, Math.cos(a) * r, Math.sin(a) * r, -1.17);
      g.add(q);
    }
  } else
    g.add(
      lat(
        [
          [0, -2.7],
          [0.1, -2.55],
          [0.27, -1.9],
          [0.35, -1],
          [0.35, 1],
          [0.24, 2.1],
          [0.05, 2.75],
          [0, 2.76],
        ],
        wt,
      ),
    );
  if (k !== 'tank' || one) {
    const p = mesh(new THREE.BoxGeometry(0.09, 0.34, k === 'tank' ? 2.2 : 1.1), wt, 0, 0.3, 0.1);
    g.add(p);
  }
  return g;
}
const SPOT = {
  f14: {
    bomb: [
      [-0.55, -0.78, -2.6],
      [0.55, -0.78, -2.6],
      [-0.55, -0.7, 0.1],
      [0.55, -0.7, 0.1],
      [-0.55, -0.62, 2.8],
      [0.55, -0.62, 2.8],
      [-1.75, -1.05, 0.2],
      [1.75, -1.05, 0.2],
    ],
    gbu: [
      [-0.55, -0.8, -2.2],
      [0.55, -0.8, -2.2],
      [-0.55, -0.68, 1.9],
      [0.55, -0.68, 1.9],
    ],
    roc: [
      [-1.75, -1.15, 0],
      [1.75, -1.15, 0],
    ],
    tank: [
      [-1.75, -1.32, 0.4],
      [1.75, -1.32, 0.4],
    ],
  },
  f16: {
    bomb: [
      [-1.95, -0.62, 1.3],
      [1.95, -0.62, 1.3],
      [-2.35, -0.62, 1.3],
      [2.35, -0.62, 1.3],
      [-2.15, -0.9, 1.3],
      [2.15, -0.9, 1.3],
      [-2.85, -0.5, 1.9],
      [2.85, -0.5, 1.9],
    ],
    gbu: [
      [-1.9, -0.62, 1.1],
      [1.9, -0.62, 1.1],
      [-2.8, -0.52, 1.8],
      [2.8, -0.52, 1.8],
    ],
    roc: [
      [-2.25, -0.62, 1.4],
      [2.25, -0.62, 1.4],
    ],
    tank: [
      [-1.85, -0.82, 1.3],
      [1.85, -0.82, 1.3],
    ],
  },
};
function showStores(k, av, s) {
  if (!k.sto) {
    k.sto = {};
    for (const q in SPOT[av])
      k.sto[q] = SPOT[av][q].map((p) => {
        const m = storeMesh(q, av === 'f16');
        m.position.set(...p);
        m.visible = false;
        k.body.add(m);
        return m;
      });
  }
  for (const q in k.sto)
    k.sto[q].forEach((m, i) => {
      m.visible = q === 'roc' ? !!LOD().roc : i < s[q];
    });
}
function setPlane(av) {
  if (!G.pjs) return;
  P.av = av;
  const k = G.pjs[av];
  if (G.pj !== k) {
    const vis = G.pj.grp.visible;
    G.pj.grp.visible = false;
    if (G.vap) k.grp.add(G.vap);
    G.pj = k;
    k.grp.visible = vis;
    if (G.ck && G.ck.arc) {
      G.ck.arc.forEach((o) => (o.visible = av === 'f14'));
      G.ck.st.position.x = av === 'f14' ? 0 : 0.37;
    }
  }
  P.fd.ac = av === 'f16' ? PLANES.f16.ac : undefined;
  if (av === 'f16') P.fd.sw = PLANES.f16.ac.sw;
}
