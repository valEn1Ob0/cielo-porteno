/* ---------- Pista ---------- */
function makeRunway() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3b3c3e';
  g.fillRect(0, 0, 2048, 128);
  for (let i = 0; i < 5000; i++) {
    const k = (48 + Math.random() * 26) | 0;
    g.fillStyle = `rgba(${k},${k},${k},.5)`;
    g.fillRect(Math.random() * 2048, Math.random() * 128, 6 + Math.random() * 20, 1.5);
  }
  g.fillStyle = 'rgba(16,16,16,.45)';
  for (const x of [110, 1700])
    for (let i = 0; i < 40; i++)
      g.fillRect(x + Math.random() * 160, 44 + Math.random() * 40, 60 + Math.random() * 90, 2);
  g.fillStyle = '#e8e8e2';
  for (let i = 0; i < 34; i++) g.fillRect(150 + i * 52, 62, 30, 4);
  g.fillRect(0, 6, 2048, 3);
  g.fillRect(0, 119, 2048, 3);
  for (const x of [20, 1978]) for (let i = 0; i < 10; i++) if (i !== 4 && i !== 5) g.fillRect(x, 14 + i * 10.4, 50, 6);
  for (const x of [250, 1758]) {
    g.fillRect(x, 34, 44, 14);
    g.fillRect(x, 80, 44, 14);
  }
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center';
  g.save();
  g.translate(108, 64);
  g.rotate(Math.PI / 2);
  g.fillText('13', 0, 16);
  g.restore();
  g.save();
  g.translate(1940, 64);
  g.rotate(-Math.PI / 2);
  g.fillText('31', 0, 16);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  const m = new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -40,
    }),
    rot = -Math.atan2(RWY.dz, RWY.dx);
  patch(
    m,
    'pista',
    'varying vec3 vWp;',
    { begin_vertex: 'vec3 transformed=position;vWp=(modelMatrix*vec4(position,1.)).xyz;' },
    GL_BAKE,
    { map_fragment: 'crat(vWp.xz);\n#include <map_fragment>' },
  );
  const p = new THREE.PlaneGeometry(RWY.len, 46);
  p.rotateX(-Math.PI / 2);
  const r = new THREE.Mesh(p, m);
  r.position.set((RWY.ax + RWY.bx) / 2, RWY.y, (RWY.az + RWY.bz) / 2);
  r.rotation.y = rot;
  r.receiveShadow = true;
  scene.add(r);
  const m2 = new THREE.MeshStandardMaterial({
    color: 0x515355,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -30,
  });
  for (const [w, d, x, z] of [
    [RWY.len * 0.92, 14, 0, 38],
    [260, 34, 60, 48],
    [16, 40, -RWY.len * 0.42, 22],
    [16, 40, RWY.len * 0.42, 22],
    [16, 40, 0, 22],
  ]) {
    const q = new THREE.PlaneGeometry(w, d);
    q.rotateX(-Math.PI / 2);
    q.translate(x, 0, z);
    const o = new THREE.Mesh(q, m2);
    o.position.copy(r.position);
    o.position.y -= 0.06;
    o.rotation.y = rot;
    o.receiveShadow = true;
    scene.add(o);
  }
}
/* ---------- Autopistas elevadas ---------- */
function makeHighways() {
  const P = [],
    N = [],
    UV = [],
    I = [],
    pil = [];
  const W = 9;
  G.hw = { h: [], pil: new Map() };
  let sv = 0;
  for (const h of CITY.hwy) {
    let L = 0;
    const n = h.length,
      dk = h.map((p, i) => landH(p[0], p[1]) + 6.5 * Math.min(1, i / 7, (n - 1 - i) / 7) + 0.4);
    G.hw.h.push({ s: sv, p: h, y: dk });
    sv += (n - 1) * 48;
    for (let i = 0; i < n; i++) {
      const a = h[Math.max(0, i - 1)],
        b = h[Math.min(n - 1, i + 1)],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz) || 1,
        nx = -dz / l,
        nz = dx / l,
        x = h[i][0],
        z = h[i][1],
        y = dk[i];
      const o = P.length / 3;
      const sec = [
        [-W, 0.9, 0],
        [-W, -0.9, 0],
        [W, -0.9, 0],
        [W, 0.9, 0],
        [W - 0.5, 0.9, 0],
        [W - 0.5, 0.1, 1],
        [-W + 0.5, 0.1, 1],
        [-W + 0.5, 0.9, 0],
      ];
      for (const s of sec) {
        P.push(x + nx * s[0], y + s[1], z + nz * s[0]);
        N.push(0, 1, 0);
        UV.push(s[0], L, s[2]);
      }
      if (i) {
        L += 0;
        for (let k = 0; k < 8; k++) {
          const k2 = (k + 1) % 8,
            A = o - 8 + k,
            B = o - 8 + k2,
            C = o + k,
            D = o + k2;
          I.push(A, B, C, B, D, C);
        }
      }
      L += l / 2;
      if (i % 2 === 0 && dk[i] - landH(x, z) > 3) pil.push([x, landH(x, z), z, dk[i] - landH(x, z)]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aU', new THREE.Float32BufferAttribute(UV, 3));
  g.setIndex(I);
  const h = g.toNonIndexed();
  h.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  m.userData.u = { uGa: { value: G.ga } };
  patch(
    m,
    'hwy',
    'attribute vec3 aU;varying vec3 vWp,vU;',
    { begin_vertex: 'vec3 transformed=position;vWp=position;vU=aU;' },
    GL_BAKE + 'uniform highp sampler2DArray uGa;varying vec3 vU;',
    {
      map_fragment: `vec3 as=texture(uGa,vec3(vWp.xz/12.,0.)).rgb*1.5,co=texture(uGa,vec3(vWp.xz/9.+vWp.y*.1,2.)).rgb*.8;float x=abs(vU.x);float w=fwidth(vU.x)+.02;float ln=(1.-smoothstep(.09,.09+w,abs(x-3.1)))*step(.55,fract(vU.y/7.))+(1.-smoothstep(.09,.09+w,abs(x-5.7)))*step(.55,fract(vU.y/7.))+(1.-smoothstep(.3,.3+w,x));ln*=smoothstep(1.4,.3,w);diffuseColor.rgb=mix(co,mix(as,vec3(.75),clamp(ln,0.,1.)),step(.99,vU.z));`,
      lights_fragment_end: GL_LIT,
    },
  );
  const me = new THREE.Mesh(h, m);
  G.hw.at = h.attributes.position;
  me.castShadow = me.receiveShadow = true;
  trocear(me, 2048);
  const im = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1.1, 1.1, 1, 10),
      new THREE.MeshStandardMaterial({ color: 0xa8a49a, roughness: 0.9 }),
      pil.length,
    ),
    M = new THREE.Matrix4();
  pil.forEach((p, i) => {
    M.makeScale(1, p[3], 1);
    M.setPosition(p[0], p[1] + p[3] / 2 - 0.5, p[2]);
    im.setMatrixAt(i, M);
    G.hw.pil.set(p[0] + ',' + p[2], [i, p[1], p[3]]);
  });
  G.hw.im = im;
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  scene.add(im);
}
/* cupulas de las esquinas porteñas, balizas y carteles */
function cellInst(L, f, nearG, farG, mat, dn, df, cs = 512) {
  const by = new Map(),
    M = new THREE.Matrix4();
  for (const o of L) {
    const q = f(o);
    q.o = o;
    const k = Math.floor(q[0] / cs) + ',' + Math.floor(q[2] / cs);
    (by.get(k) || by.set(k, []).get(k)).push(q);
  }
  for (const [k, A] of by) {
    const [i, j] = k.split(',').map(Number),
      cx = (i + 0.5) * cs,
      cz = (j + 0.5) * cs;
    for (const [g, lo, hi] of [
      [nearG, 0, dn],
      [farG, dn, df],
    ]) {
      const im = new THREE.InstancedMesh(g, mat, A.length);
      A.forEach((q, n) => {
        M.makeScale(q[3], q[3], q[3]);
        M.setPosition(q[0], q[1], q[2]);
        im.setMatrixAt(n, M);
        (q.o.refs || (q.o.refs = [])).push([im, n]);
      });
      im.boundingSphere = new THREE.Sphere(V3(cx, 30, cz), cs * 0.75 + 20);
      im.castShadow = lo === 0;
      im.receiveShadow = true;
      im.visible = false;
      scene.add(im);
      CELLS.push({ me: im, cx, cz, r: cs * 0.7, lo, hi });
    }
  }
}
function makeCupolas() {
  const col = (g, c) => {
      g.userData.c = new THREE.Color(c);
      return g;
    },
    cy = (a, b, h, y, c, n = 12) => {
      const g = new THREE.CylinderGeometry(a, b, h, n);
      g.translate(0, y + h / 2, 0);
      return col(g, c);
    };
  const roofs = [
    [0x3d4a50, 0x5d6a70],
    [0x5f8a78, 0x6f9a88],
    [0x6b4538, 0x7d5545],
  ];
  roofs.forEach((r, v) => {
    const L = CITY.cup.filter((c) => c[4] === v);
    if (!L.length) return;
    const parts = [cy(1.05, 1.08, 1.5, 0, 0xe0d8c6), cy(1.22, 1.22, 0.18, 1.5, 0xeee7d8)];
    for (let i = 0; i < 8; i++) {
      const w = new THREE.BoxGeometry(0.3, 0.85, 0.1);
      w.translate(0, 0.8, 1.04);
      w.rotateY((i * Math.PI) / 4);
      parts.push(col(w, 0x20262a));
    }
    const d = new THREE.SphereGeometry(1.1, 14, 9, 0, 6.2832, 0, Math.PI / 2);
    d.scale(1, v === 0 ? 1.75 : 1.3, 1);
    d.translate(0, 1.66, 0);
    parts.push(col(d, r[0]));
    const top = 1.66 + 1.1 * (v === 0 ? 1.75 : 1.3);
    parts.push(
      cy(0.26, 0.3, 0.55, top - 0.06, 0xe0d8c6, 8),
      cy(0.02, 0.32, 0.5, top + 0.5, r[1], 8),
      cy(0.02, 0.03, 0.9, top + 1, 0x888880, 4),
    );
    const ds = new THREE.SphereGeometry(1.1, 7, 3, 0, 6.2832, 0, Math.PI / 2);
    ds.scale(1, v === 0 ? 1.75 : 1.3, 1);
    ds.translate(0, 1.66, 0);
    const nearG = mergeG(parts, true),
      farG = mergeG(
        [cy(1.05, 1.08, 1.66, 0, 0xcfc7b5, 6), col(ds, r[0]), cy(0.05, 0.28, 1.2, top - 0.06, 0xe0d8c6, 4)],
        true,
      ),
      mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    cellInst(L, (c) => [c[0], c[1], c[2], c[3]], nearG, farG, mt, 420, 2300);
  });
  /* balizas rojas en las torres */ const q = CITY.tops.slice();
  for (const k of ['obelisco', 'espacial', 'alvear', 'kavanagh']) {
    const l = LM[k],
      x = wx(l[0]),
      z = wz(l[1]);
    q.push(x, landH(x, z) + { obelisco: 36, espacial: 110, alvear: 128, kavanagh: 58 }[k], z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', (G.topsP = new THREE.Float32BufferAttribute(q, 3)));
  const p = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
      uniforms: U,
      vertexShader:
        'uniform float uNight,uT,uStorm;varying float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float ph=fract(uT*.55+fract(position.x*.137)*.35);k=smoothstep(0.,.12,ph)*smoothstep(.55,.35,ph)*(uNight*.7+uStorm*.3);gl_PointSize=clamp(2600./max(-m.z,1.),1.5,12.);k*=clamp(2600./max(-m.z,1.),.12,1.);if(k<.01)gl_PointSize=0.;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(16.,.7,.35)*pow(max(1.-r,0.),2.)*k,0.);}',
    }),
  );
  p.frustumCulled = false;
  scene.add(p);
  /* carteles sobre la 9 de Julio y Corrientes, marcas inventadas */
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const c = cv.getContext('2d'),
    ads = [
      ['CAFÉ OMBÚ', 'tostado desde 1921', '#7a1f16', '#ffe9c2'],
      ['YERBA LA COSTERA', 'suave, con palo', '#1c6b3a', '#f6f1d2'],
      ['RADIO RIACHUELO', '99.7', '#0f2f6b', '#ffd23f'],
      ['TEATRO DEL SUR', 'temporada de tango', '#1a1a1f', '#ff5a7a'],
      ['MALBEC 1816', 'Valle de Uco', '#3a1030', '#f3d9c0'],
      ['AEROLÍNEA PAMPA', 'volá más cerca', '#e9f3fa', '#1a5f9c'],
      ['HELADOS LUCERNA', 'dulce de leche', '#f4c6d2', '#7a2f4a'],
      ['ALFAJORES TÍA NELLY', 'triple', '#e8a62a', '#4a2408'],
    ];
  ads.forEach((a, i) => {
    const x = (i % 2) * 512,
      y = (i >> 1) * 256;
    c.fillStyle = a[2];
    c.fillRect(x, y, 512, 256);
    c.fillStyle = a[3];
    c.textAlign = 'center';
    let s = 74;
    do {
      c.font = `800 ${s}px "Saira Extra Condensed","Arial Narrow",sans-serif`;
      s -= 4;
    } while (c.measureText(a[0]).width > 460);
    c.fillText(a[0], x + 256, y + 132);
    c.font = '400 34px "Saira Extra Condensed","Arial Narrow",sans-serif';
    c.fillText(a[1], x + 256, y + 186);
    c.strokeStyle = a[3];
    c.lineWidth = 6;
    c.strokeRect(x + 16, y + 16, 480, 224);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mt = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 });
  mt.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.uniforms.uStorm = U.uStorm;
    s.fragmentShader =
      'uniform float uNight,uStorm;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*1.1+uStorm*.5+.05);',
      );
  };
  const gs = [],
    fr = [];
  const near = (x, z) => {
    let h = 0,
      bx = 0,
      bz = 0,
      tall = 0;
    const a = hcell(x),
      b = hcell(z);
    for (let j = b - 1; j <= b + 1; j++)
      for (let i = a - 1; i <= a + 1; i++)
        for (let k = CITY.head[j * HG + i]; k >= 0; k = CITY.next[k]) {
          const o = k * 4,
            d = Math.hypot(CITY.P[o] - x, CITY.P[o + 2] - z);
          if (d < 22 && CITY.D[o + 1] > 34) tall = 1;
          if (d < 26 && CITY.D[o] > 6 && CITY.D[o + 1] > h && CITY.D[o + 1] < 32) {
            h = CITY.D[o + 1];
            bx = CITY.P[o];
            bz = CITY.P[o + 2];
          }
        }
    return h ? [bx, landH(bx, bz) + h - 1, bz, tall] : null;
  };
  let k = 0;
  const used = new Set();
  for (let py = 800; py < 1080; py += 9)
    for (const s of [-1, 1]) {
      let cxp = 1384;
      for (let i = 1; i < NINE.length; i++)
        if (py <= NINE[i][1]) {
          cxp = lerp(NINE[i - 1][0], NINE[i][0], (py - NINE[i - 1][1]) / (NINE[i][1] - NINE[i - 1][1]));
          break;
        }
      const q = near(wx(cxp + s * 9.4), wz(py));
      if (!q || used.has(q[0]) || q[3]) continue;
      used.add(q[0]);
      const id = k++ % 8,
        W = 13,
        H = 6.5,
        y = q[1] + H / 2 + 0.8,
        g = new THREE.PlaneGeometry(W, H),
        u = g.attributes.uv;
      for (let i = 0; i < 4; i++) u.setXY(i, ((id % 2) + u.getX(i)) / 2, 1 - ((id >> 1) + 1 - u.getY(i)) / 4);
      const ang = (-s * Math.PI) / 2 + (py < 915 ? 1 : -1) * s * 0.5 * -1;
      g.rotateY(ang);
      g.translate(q[0] - s * 1.5, y, q[2]);
      gs.push(g);
      const f = new THREE.BoxGeometry(W + 0.4, H + 0.4, 0.3);
      f.translate(0, 0, -0.22);
      f.rotateY(ang);
      f.translate(q[0] - s * 1.5, y, q[2]);
      f.userData.c = new THREE.Color(0x2b2e31);
      fr.push(f);
      (G.adsL || (G.adsL = [])).push({ x: q[0], z: q[2], r: [] });
    }
  if (gs.length) {
    let P = [],
      N = [],
      UV = [],
      I = [];
    gs.forEach((g) => {
      const o = P.length / 3;
      P.push(...g.attributes.position.array);
      N.push(...g.attributes.normal.array);
      UV.push(...g.attributes.uv.array);
      I.push(...Array.from(g.index.array, (i) => i + o));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(I);
    const o = new THREE.Mesh(g, mt);
    o.frustumCulled = false;
    scene.add(o);
    const f = new THREE.Mesh(mergeG(fr, true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    {
      let a = 0,
        b = 0;
      gs.forEach((q, i) => {
        const n = q.attributes.position.count,
          m = fr[i].attributes.position.count;
        G.adsL[i].r.push([o.geometry.attributes.position, a, n], [f.geometry.attributes.position, b, m]);
        a += n;
        b += m;
      });
    }
    f.castShadow = true;
    f.frustumCulled = false;
    scene.add(f);
  }
}
/* sendas peatonales en cada esquina */
function makeCrossings() {
  const cells = new Map();
  for (const b of CITY.blocks) {
    if (b.t !== 0) continue;
    const p = b.p,
      n = p.length / 2;
    if (n > 7) continue;
    const ck = Math.floor(b.i.cx / 512) + ',' + Math.floor(b.i.cz / 512),
      cell = cells.get(ck) || cells.set(ck, { v: [], uv: [] }).get(ck),
      v = cell.v,
      uv = cell.uv;
    const s = b.i.a > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        ax = p[i * 2],
        az = p[i * 2 + 1],
        ex = p[j * 2] - ax,
        ez = p[j * 2 + 1] - az,
        L = Math.hypot(ex, ez);
      if (L < 24) continue;
      const ux = ex / L,
        uz = ez / L,
        nx = -uz * s,
        nz = ux * s,
        w = b.sub ? 5.6 : 5.2,
        a0 = p[j * 2] + nx * 1.4 + ux * 0.3,
        b0 = p[j * 2 + 1] + nz * 1.4 + uz * 0.3;
      const h = 0.16,
        q = [
          [a0, b0, 0, -1],
          [a0 + ux * w, b0 + uz * w, w, -1],
          [a0 + ux * w + nx * 1.9, b0 + uz * w + nz * 1.9, w, 1],
          [a0 + nx * 1.9, b0 + nz * 1.9, 0, 1],
        ],
        o = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      if (onNine(a0, b0) || coastDist(a0 + ux * w, b0 + uz * w) < 8) continue;
      for (const k of o) {
        v.push(q[k][0], landH(q[k][0], q[k][1]) + h, q[k][1]);
        uv.push(q[k][2], q[k][3]);
      }
    }
  }
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: 12,
    side: THREE.DoubleSide,
  });
  patch(
    m,
    'cross',
    'varying vec3 vWp;varying vec2 vU;',
    { begin_vertex: 'vec3 transformed=position;vWp=position;vU=uv;' },
    GL_BAKE + 'varying vec2 vU;',
    {
      map_fragment:
        'crat(vWp.xz);float w=fwidth(vU.x);if(w>.9||distance(cameraPosition,vWp)>900.)discard;float s=abs(fract(vU.x/.8)-.5)*.8;if(s>.2+w*.5)discard;diffuseColor.rgb=vec3(.68,.68,.64)*mix(1.,.7,uWet);',
      lights_fragment_end: GL_LIT,
      aomap_fragment: 'totalEmissiveRadiance+=vec3(1.,.55,.2)*uNight*.12;',
    },
  );
  for (const [k, { v, uv }] of cells) {
    if (!v.length) continue;
    const [i, j] = k.split(',').map(Number),
      cx = (i + 0.5) * 512,
      cz = (j + 0.5) * 512,
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const nn = new Int8Array(v.length);
    for (let q = 1; q < nn.length; q += 3) nn[q] = 127;
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
    g.boundingSphere = new THREE.Sphere(V3(cx, 10, cz), 440);
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.visible = false;
    scene.add(o);
    CELLS.push({ me: o, cx, cz, r: 380, lo: 0, hi: 620 });
  }
}
/* demarcacion vial: 9 de Julio completa y eje de las calles largas */
function makeMarks(M) {
  const v = [],
    uv = [],
    quad = (ax, az, bx, bz, w, k, h) => {
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1) return;
      const nx = (-(bz - az) / L) * w,
        nz = ((bx - ax) / L) * w,
        y0 = landH(ax, az) + h,
        y1 = landH(bx, bz) + h;
      const a = [
        [ax + nx, y0, az + nz, -w, 0],
        [ax - nx, y0, az - nz, w, 0],
        [bx + nx, y1, bz + nz, -w, L],
        [bx - nx, y1, bz - nz, w, L],
      ];
      for (const i of [0, 2, 1, 1, 2, 3]) {
        v.push(a[i][0], a[i][1], a[i][2]);
        uv.push(a[i][3], a[i][4], k);
      }
    };
  const nine = catmull(NINE, 30);
  for (let i = 0; i < nine.length - 1; i++) quad(nine[i][0], nine[i][1], nine[i + 1][0], nine[i + 1][1], 34, 1, 0.13);
  const r = b64u16(M.roads);
  for (let i = 0; i < r.length;) {
    const n = r[i++];
    for (let k = 0; k < n; k++) {
      if (k) quad(wx(r[i - 2] / 20), wz(r[i - 1] / 20), wx(r[i] / 20), wz(r[i + 1] / 20), 2.2, 0, 0.1);
      i += 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 3));
  const nn = new Float32Array(v.length);
  for (let i = 1; i < nn.length; i += 3) nn[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: 20,
  });
  m.userData.u = { uGa: { value: G.ga } };
  patch(
    m,
    'marks',
    'attribute vec3 aU;varying vec3 vWp,vU;',
    { begin_vertex: 'vec3 transformed=position;vWp=position;vU=aU;' },
    GL_BAKE + 'uniform highp sampler2DArray uGa;varying vec3 vU;',
    {
      map_fragment: `crat(vWp.xz);float x=vU.x,w=fwidth(x)+.01,ln;float ds=step(.5,fract(vU.y/6.));float ax=abs(x),mb=0.,sp=0.;if(vU.z>.5){float q=abs(fract(x/2.9+.5)-.5)*2.9;ln=(1.-smoothstep(.07,.07+w,q))*ds*step(8.8,ax)*step(ax,24.9);ln=max(ln,1.-smoothstep(.1,.1+w,abs(ax-8.9)));ln=max(ln,(1.-smoothstep(.09,.09+w,min(abs(ax-.22),abs(ax-5.5)))));mb=step(ax,5.6);sp=step(5.7,ax)*step(ax,8.5);}else ln=(1.-smoothstep(.06,.06+w,abs(x)))*ds;ln*=smoothstep(1.6,.4,w)*.75;if(vU.z<.5&&ln<.2)discard;vec3 rd=texture(uGa,vec3(vWp.xz/14.,0.)).rgb*mix(1.6,1.2,step(.5,vU.z));rd=mix(rd,rd*vec3(1.5,1.12,.95),mb);rd=mix(rd,texture(uGa,vec3(vWp.xz/9.,2.)).rgb*.8,sp);diffuseColor.rgb=mix(rd,vec3(.72,.72,.68),ln*(1.-sp));`,
      lights_fragment_end: GL_LIT,
      aomap_fragment: 'totalEmissiveRadiance+=vec3(1.,.74,.44)*uNight*.07;',
    },
  );
  const me = new THREE.Mesh(g, m);
  me.receiveShadow = true;
  me.userData.sinReflejo = true;
  trocear(me, 4096, 4, (x, z) => coastDist(x, z) > 1); // sin rayas pintadas sobre el agua
}
/* muro costero siguiendo la costa real */
function makeWalls(M) {
  const v = [],
    ix = [];
  const seg = (ps, close) => {
    const q = close ? [...ps, ps[0]] : ps;
    for (let i = 0; i < q.length - 1; i++) {
      const a = q[i],
        b = q[i + 1],
        o = v.length / 3;
      if (Math.abs(a[0]) > 2600) continue;
      const ax = wx(a[0]),
        az = wz(a[1]),
        bx = wx(b[0]),
        bz = wz(b[1]),
        h = Math.max(landH(ax, az), 3) + 0.5;
      v.push(ax, -2.5, az, bx, -2.5, bz, ax, h, az, bx, h, bz);
      ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  };
  seg(M.coast, 0);
  seg(M.south.slice(1), 0);
  M.docks.forEach((d) => seg(d, 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  const n = g.toNonIndexed();
  n.computeVertexNormals();
  const m = new THREE.Mesh(
    n,
    new THREE.MeshStandardMaterial({ color: 0x8d8577, roughness: 0.95, side: THREE.DoubleSide }),
  );
  m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
}
