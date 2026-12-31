/* --- armas y tanques colgados: modelo propio de cada una, a la misma escala que el avion --- */
const ARM = { bomb: 'bomba', gbu: 'guiada', roc: 'cohetera' };
function storeMesh(k) {
  const g = new THREE.Group();
  g.add(mallaVeh(ARM[k] || k, undefined, 90));
  if (k === 'gbu') {
    /* aletas plegadas: se abren cuando se suelta */
    g.al = mallaVeh('aletas', undefined, 90);
    g.add(g.al);
  }
  return g;
}
/* soporte de ala del Chimango: chapa con perfil, mas ancha arriba */
function pilon(alto, largo) {
  const g = new THREE.BoxGeometry(0.085, alto, largo, 1, 2, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / largo,
      y = p.getY(i) / alto;
    p.setX(i, p.getX(i) * (1 - Math.abs(z) * 1.5) * 1.2);
    p.setZ(i, p.getZ(i) * (y > 0 ? 1.12 : 0.86) - (y > 0 ? 0 : 0.12));
  }
  g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ color: 0x8b979f, roughness: 0.55, metalness: 0.2 }));
}
/* donde va cada carga: x, y, z del centro. Los misiles ademas llevan modelo y si los empuja un eyector (1) o salen del riel (0) */
const par = (x, y, z, ...r) => [[-x, y, z, ...r], [x, y, z, ...r]], // prettier-ignore
  SPOT = {
    f14: {
      msl: [
        ...par(3.67, -0.06, 0.48, 'misilIR', 0),
        ...par(3.28, -0.57, 0.48, 'misilIR', 0),
        ...par(0.56, -0.43, -2.5, 'misilLargo', 1),
        [0, -0.45, -0.27, 'misilLargo', 1],
        [0, -0.44, 3.4, 'misilLargo', 1],
      ],
      bomb: [...par(0.72, -0.78, -1.1), ...par(0.34, -0.78, -1.1), ...par(0.72, -0.78, 3.2), ...par(0.34, -0.78, 3.2)],
      gbu: [...par(0.53, -0.78, -1.1), ...par(0.53, -0.78, 3.2)],
      roc: par(0.53, -0.8, -1.3),
      tank: par(1.435, -1.1, 1.05),
    },
    f16: {
      msl: [
        ...par(4.93, 0.12, 1.9, 'misilRad', 0),
        ...par(3.99, -0.24, 2.1, 'misilIR', 0),
        ...par(3.05, -0.3, 1.6, 'misilRad', 1),
      ],
      bomb: [...par(1.8, -0.36, 1.5), ...par(2.83, -0.36, 1.5), ...par(3.27, -0.36, 1.5), ...par(3.05, -0.56, 1.5)],
      gbu: [...par(3.05, -0.36, 1.5), ...par(1.8, -0.36, 1.5)],
      roc: par(3.05, -0.37, 1.3),
      tank: par(1.8, -0.42, 1.5),
    },
  };
function showStores(k, av, s) {
  if (!k.sto) {
    k.sto = {};
    for (const q in SPOT[av])
      k.sto[q] = SPOT[av][q].map((p) => {
        const m = storeMesh(q === 'tank' ? (av === 'f16' ? 'tanque16' : 'tanque14') : q === 'msl' ? p[3] : q);
        m.position.set(p[0], p[1], p[2]);
        m.userData.y = p[1];
        m.userData.k = 0;
        m.visible = false;
        k.body.add(m);
        return m;
      });
    k.pil = [];
    if (av === 'f14') {
      const m = mallaVeh('pilones14', undefined, 90);
      k.body.add(m);
    } else
      for (const x of [1.8, 3.05, 3.99])
        for (const e of [-1, 1]) {
          const m = pilon(0.3, x > 3.5 ? 1.5 : 1.9);
          m.position.set(x * e, -0.02, x > 3.5 ? 1.95 : 1.55);
          m.userData.x = x;
          k.body.add(m);
          k.pil.push(m);
        }
  }
  const dt = clamp(T - (k.tS ?? T - 9), 0, 9),
    vuela = dt < 0.3 && state === 'fly';
  k.tS = T;
  let nueva = false;
  const usa = [];
  for (const q in k.sto)
    k.sto[q].forEach((m, i) => {
      const v = q === 'roc' ? !!LOD().roc : i < (q === 'msl' ? P.msl : s[q]),
        d = m.userData;
      /* al cambiar de armamento, cada una sube hasta su soporte y traba */
      if (v && !m.visible) {
        d.k = vuela ? 0 : 1;
        nueva = nueva || d.k === 0;
      }
      m.visible = v;
      if (v) {
        usa.push(Math.abs(m.position.x));
        if (d.k < 1) {
          d.k = Math.min(1, d.k + Math.min(dt, 0.1) * (2.6 - i * 0.14));
          m.position.y = d.y - (1 - d.k) ** 2 * 0.9;
          m.scale.setScalar(0.4 + 0.6 * d.k);
        } else if (m.position.y !== d.y) {
          m.position.y = d.y;
          m.scale.setScalar(1);
        }
      }
    });
  if (nueva) ev('clicR');
  for (const m of k.pil) m.visible = usa.some((x) => Math.abs(x - m.userData.x) < 0.3);
}
function setPlane(av) {
  if (!G.pjs) return;
  P.av = av;
  const k = G.pjs[av];
  GH = k.gh;
  if (G.pj !== k) {
    const vis = G.pj.grp.visible;
    G.pj.grp.visible = false;
    if (G.vap) k.grp.add(G.vap);
    G.pj = k;
    k.grp.visible = vis;
  }
  P.fd.ac = av === 'f16' ? PLANES.f16.ac : undefined;
  if (av === 'f16') P.fd.sw = PLANES.f16.ac.sw;
}
/* de que soporte sale la proxima. En vuelo libre no se gastan: se van turnando y el soporte se vuelve a cargar */
function soporte(q, quedan) {
  const n = SPOT[P.av][q].length,
    total = q === 'msl' ? Math.min(MXM(), n) : n;
  let i = Math.min(quedan, total - 1);
  if (mode === 'libre' || TR.municion) {
    k_rot[q] = ((k_rot[q] || 0) + 1) % total;
    i = total - 1 - k_rot[q];
  }
  const m = G.pj.sto && G.pj.sto[q] && G.pj.sto[q][i];
  if (m) m.userData.k = 0;
  return SPOT[P.av][q][i];
}
const k_rot = {};
