/* ===== Modelos procedurales: cazas, misiles, hitos de Buenos Aires, autopistas, transito ===== */
function loft(rings, cap0 = true, cap1 = true) {
  // rings: array de arrays [x,y,z]
  const n = rings[0].length,
    p = [],
    ix = [];
  rings.forEach((r) => r.forEach((q) => p.push(...q)));
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j,
        b = i * n + ((j + 1) % n),
        c = a + n,
        d = b + n;
      ix.push(a, c, b, b, c, d);
    }
  const cap = (r, f) => {
    const b = p.length / 3;
    let c = [0, 0, 0];
    r.forEach((q) => {
      p.push(...q);
      c = c.map((v, i) => v + q[i] / n);
    });
    p.push(...c);
    for (let j = 0; j < n; j++) f ? ix.push(b + n, b + j, b + ((j + 1) % n)) : ix.push(b + n, b + ((j + 1) % n), b + j);
  };
  if (cap0) cap(rings[0], true);
  if (cap1) cap(rings[rings.length - 1], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/* seccion superelíptica: e=2 circulo, e>2 cuadrada */
function ring(z, cx, cy, rx, ru, rd = ru, e = 2, n = 28) {
  const o = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a),
      k = 2 / e;
    o.push([cx + rx * Math.sign(c) * Math.abs(c) ** k, cy + (s > 0 ? ru : rd) * Math.sign(s) * Math.abs(s) ** k, z]);
  }
  return o;
}
/* ala con perfil: raiz y punta [x,y,z borde de ataque, cuerda, espesor] */
function wing(root, tip, mid) {
  const st = mid ? [root, mid, tip] : [root, tip],
    C = [0, 0.02, 0.08, 0.2, 0.4, 0.65, 0.85, 1],
    T = [0, 0.35, 0.72, 1, 0.95, 0.6, 0.28, 0.02];
  const rings = st.map((s) => {
    const o = [];
    for (let i = 0; i < C.length; i++) o.push([s[0], s[1] + (T[i] * s[4]) / 2, s[2] + C[i] * s[3]]);
    for (let i = C.length - 2; i > 0; i--) o.push([s[0], s[1] - (T[i] * s[4]) / 2, s[2] + C[i] * s[3]]);
    return o;
  });
  if (tip[0] < root[0]) rings.forEach((r) => r.reverse());
  return loft(rings);
}
function fin(root, tip) {
  const g = wing([0, 0, root[2], root[3], root[4]], [tip[1] - root[1], 0, tip[2], tip[3], tip[4]]);
  g.rotateZ(Math.PI / 2);
  return g;
}

let jetTex;
function makeJetTex() {
  // paneles, remaches y desgaste: normal + rugosidad + suciedad
  const n = 1024,
    H = new Float32Array(n * n).fill(0.5),
    R = rng(77);
  const ln = (x0, y0, x1, y1, d, w = 1) => {
    const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= L; i++) {
      const x = Math.round(lerp(x0, x1, i / L)),
        y = Math.round(lerp(y0, y1, i / L));
      for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) H[((y + b) & 1023) * n + ((x + a) & 1023)] = d;
    }
  };
  for (let i = 0; i < 9; i++) {
    const y = i * 114 + ((R() * 30) | 0);
    ln(0, y, 1023, y, 0.1, 2);
    for (let q = 0; q < 1023; q += 14) H[((y + 7) & 1023) * n + q] = 0.85;
  }
  for (let i = 0; i < 40; i++) {
    const x = (R() * 1024) | 0,
      y = ((R() * 9) | 0) * 114,
      h = 114 * (1 + ((R() * 2) | 0));
    ln(x, y, x, y + h, 0.1, 2);
    for (let q = 0; q < h; q += 14) H[((y + q) & 1023) * n + ((x + 7) & 1023)] = 0.85;
  }
  for (let i = 0; i < 26; i++) {
    const x = (R() * 1024) | 0,
      y = (R() * 1024) | 0,
      w = (24 + R() * 60) | 0,
      h = (18 + R() * 40) | 0;
    ln(x, y, x + w, y, 0.15);
    ln(x, y + h, x + w, y + h, 0.15);
    ln(x, y, x, y + h, 0.15);
    ln(x + w, y, x + w, y + h, 0.15);
  }
  const D = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        dx = (H[y * n + ((x + 1) & 1023)] - H[y * n + ((x - 1) & 1023)]) * 0.9,
        dy = (H[((y + 1) & 1023) * n + x] - H[((y - 1) & 1023) * n + x]) * 0.9,
        k = 1 / Math.hypot(dx, dy, 1);
      const st = fbm((x / 1024) * 6, (y / 1024) * 34, 34 * 6, 2),
        bl = fbm((x / 1024) * 7 + 3, (y / 1024) * 7, 7, 3);
      D[i * 4] = 127.5 - 127.5 * dx * k;
      D[i * 4 + 1] = 127.5 - 127.5 * dy * k;
      D[i * 4 + 2] = clamp((0.32 + bl * 0.32) * 255, 0, 255);
      D[i * 4 + 3] = clamp((H[i] < 0.3 ? 0.42 : 1) * (0.78 + st * 0.16 + bl * 0.16) * 255, 0, 255);
    }
  jetTex = new THREE.DataTexture(D, n, n);
  jetTex.wrapS = jetTex.wrapT = THREE.RepeatWrapping;
  jetTex.generateMipmaps = true;
  jetTex.minFilter = THREE.LinearMipmapLinearFilter;
  jetTex.magFilter = THREE.LinearFilter;
  jetTex.anisotropy = 8;
  jetTex.needsUpdate = true;
}
const newDM = () => ({
    uH: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uHN: { value: 0 },
    uJI: { value: new THREE.Matrix4() },
    uEmb: { value: 0 },
  }),
  DM0 = newDM();
function skin(top, bot, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    metalness: o.metal ?? 0.25,
    side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
  });
  m.userData.u = {
    tJ: { value: jetTex },
    cT: { value: new THREE.Color(top) },
    cB: { value: new THREE.Color(bot) },
    rA: { value: o.rough ?? 0 },
    cN: { value: new THREE.Color(o.nose || top) },
    zN: { value: o.zn ?? -99 },
    uCut: { value: new THREE.Vector2(99, 99) },
    uFx: { value: 0 },
    ...(o.dm || DM0),
  };
  return patch(
    m,
    'skin' + (o.ds ? 1 : 0),
    'uniform mat4 uJI;uniform float uFx;varying vec3 vOP,vON,vBP;',
    {
      begin_vertex:
        'vec3 transformed=position;vOP=position;vON=normal;transformed.y+=uFx*pow(abs(position.x)/6.6,2.);vBP=(uJI*modelMatrix*vec4(transformed,1.)).xyz;',
    },
    'uniform vec3 uSun,uSunCol,uAmb;uniform vec4 uH[14];uniform int uHN;uniform float uEmb;uniform vec2 uCut;varying vec3 vBP;float gEm;uniform mat3 normalMatrix;uniform sampler2D tJ;uniform vec3 cT,cB,cN;uniform float rA,zN;varying vec3 vOP,vON;vec4 gJ;',
    {
      map_fragment: `vec2 ju=abs(vON.y)>.62?vOP.xz:vOP.yz;gJ=texture2D(tJ,ju/6.5);diffuseColor.rgb=mix(cB,cT,smoothstep(-.25,.2,vON.y))*gJ.a;if(vOP.z<zN)diffuseColor.rgb=cN*mix(1.,gJ.a,.4);gEm=0.;{float nz=texture2D(tJ,vBP.xz*.21+vBP.y*.13).b,nf=texture2D(tJ,vBP.xz*.9+vBP.yy*.7).b;float cx=abs(vOP.x)-(uCut.x+(nf-.45)*1.3),cy=vOP.y-(uCut.y+(nf-.45)*1.1);float cc=max(cx,cy);if(cc>0.)discard;float bk=smoothstep(-1.1,-.05,cc);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),bk*.9);gEm+=smoothstep(-.18,-.02,cc)*uEmb;for(int i=0;i<14;i++){if(i>=uHN)break;vec4 h=uH[i];float d=distance(vBP,h.xyz)/abs(h.w)+(nz-.45)*1.5;float so=smoothstep(2.6,.5,d);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015),so*.92);float rim=smoothstep(.62,.5,d)*smoothstep(.36,.46,d);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.5),rim*step(abs(h.w),.5));if(d<.4){diffuseColor.rgb=vec3(.003);}gEm+=smoothstep(.75,.45,d)*smoothstep(.3,.45,d)*uEmb*step(.5,h.w);}}`,
      emissivemap_fragment:
        'totalEmissiveRadiance+=vec3(9.,1.9,.25)*gEm;{vec3 Vr=normalize(vViewPosition);float bo=pow(1.-clamp(abs(dot(normal,Vr)),0.,1.),3.5),co=pow(max(dot(-Vr,mat3(viewMatrix)*uSun),0.),2.);totalEmissiveRadiance+=bo*(uAmb*.42+uSunCol*(.012+.11*co))*(1.-roughnessFactor*.5);}',
      roughnessmap_fragment: 'float roughnessFactor=clamp(gJ.b+rA,.12,1.);',
      normal_fragment_maps: `{vec2 e=gJ.rg*2.-1.;vec3 dN=abs(vON.y)>.62?vec3(e.x,0.,e.y):vec3(0.,e.x,e.y);normal=normalize(normal+normalMatrix*dN*.8);}`,
    },
  );
}
function decal() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  [
    ['#6fb7e0', 62],
    ['#f2f4f4', 41],
    ['#6fb7e0', 21],
  ].forEach(([k, r]) => {
    g.fillStyle = k;
    g.beginPath();
    g.arc(64, 64, r, 0, 7);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function flagTex() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 60;
  const g = c.getContext('2d');
  g.fillStyle = '#6fb7e0';
  g.fillRect(0, 0, 96, 60);
  g.fillStyle = '#f2f4f4';
  g.fillRect(0, 20, 96, 20);
  g.fillStyle = '#e8a915';
  g.beginPath();
  g.arc(48, 30, 7, 0, 7);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const plumeMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
    uniforms: { uT: U.uT, p: { value: 0 } },
    vertexShader:
      'varying vec3 v;varying vec3 vn,ve;void main(){v=position;vec4 m=modelViewMatrix*vec4(position,1.);vn=normalMatrix*normal;ve=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform float uT,p;varying vec3 v,vn,ve;void main(){float k=clamp(v.z,0.,1.);float e=pow(abs(dot(normalize(vn),normalize(ve))),1.6);float d=.55+.45*sin(k*34.-uT*3.)*smoothstep(1.,.1,k);float f=(1.-k)*(1.-k)*e*p*(.85+.15*sin(uT*90.+k*9.));vec3 c=mix(vec3(9.,3.2,.7),vec3(3.,4.6,14.),smoothstep(.25,.0,k));c=mix(c,vec3(16.,9.,3.),d*smoothstep(.7,.05,k)*.6);gl_FragColor=vec4(c*f*d*1.5,0.);}',
  });
const nozInMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.06, 0.01) });
function mesh(g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/* Interceptor biturbina de geometria variable, original, inspirado en los cazas navales de los 70-80 */
function buildPlayerJet() {
  const j = new THREE.Group(),
    b = new THREE.Group();
  j.add(b);
  const dm = newDM();
  const K = { grp: j, dm, wsk: [], fsk: [], flp: [], slt: [], nzm: [] };
  const hull = skin(0x6d7884, 0xa9b1b6, { nose: 0x3c434b, zn: -8.35, dm }),
    flat = skin(0x67727e, 0xa4acb1, { dm }),
    met = skin(0x57524d, 0x4a4643, { metal: 0.9, rough: -0.15 });
  const F = [
    [-10.1, 0, -0.12, 0.02, 0.02],
    [-9.9, 0, -0.12, 0.1, 0.1],
    [-9.2, 0, -0.1, 0.27, 0.27],
    [-8.3, 0, -0.06, 0.45, 0.46],
    [-7.2, 0, 0, 0.61, 0.62],
    [-6, 0, 0.08, 0.73, 0.74],
    [-4.6, 0, 0.14, 0.82, 0.86, 0.84, 2.2],
    [-3, 0, 0.2, 0.9, 0.9, 0.86, 2.5],
    [-1.2, 0, 0.24, 1.0, 0.86, 0.8, 2.8],
    [1, 0, 0.22, 1.05, 0.74, 0.62, 3],
    [3.5, 0, 0.16, 1.0, 0.56, 0.46, 3],
    [6, 0, 0.1, 0.92, 0.36, 0.32, 3],
    [8.6, 0, 0.04, 0.8, 0.12, 0.14, 3],
    [9.2, 0, 0.02, 0.7, 0.04, 0.05, 3],
  ];
  b.add(mesh(loft(F.map((s) => ring(s[0], s[1], s[2], s[3], s[4], s[5] ?? s[4], s[6] || 2))), hull));
  for (const s of [-1, 1]) {
    // gondolas de motor con toma en cuña
    const N = [
      [-2.9, 1.72, 0.05, 0.5, 0.66, 0.74, 7],
      [-1.2, 1.76, 0.0, 0.56, 0.7, 0.76, 6],
      [1, 1.74, -0.04, 0.64, 0.72, 0.76, 4],
      [3.5, 1.68, -0.06, 0.7, 0.72, 0.74, 2.8],
      [5.8, 1.62, -0.06, 0.7, 0.7, 0.7, 2.2],
      [7.3, 1.6, -0.05, 0.64, 0.64, 0.64, 2],
      [7.7, 1.6, -0.05, 0.62, 0.62, 0.62, 2],
    ].map((q) => ring(q[0], q[1] * s, q[2], q[3], q[4], q[5], q[6]));
    N[0] = N[0].map((p) => [p[0], p[1], p[2] + (p[1] < 0 ? 0.75 : 0) * Math.min(1, -p[1] / 0.6)]);
    b.add(mesh(loft(N, false, false), hull));
    b.add(
      mesh(
        loft(
          [ring(-2.05, 1.72 * s, 0.02, 0.47, 0.62, 0.66, 7), ring(-0.2, 1.74 * s, 0, 0.4, 0.5, 0.5, 4)],
          false,
          true,
        ),
        new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1, side: THREE.DoubleSide }),
      ),
    );
    const noz = new THREE.LatheGeometry(
      [
        [0.6, 0],
        [0.64, 0.25],
        [0.6, 0.7],
        [0.5, 1.18],
        [0.46, 1.2],
        [0.44, 0.9],
        [0.5, 0.2],
      ].map((p) => new THREE.Vector2(p[0], p[1])),
      26,
    );
    noz.rotateX(Math.PI / 2);
    met.side = THREE.DoubleSide;
    {
      const nm = mesh(noz, met, 1.6 * s, -0.05, 7.6);
      b.add(nm);
      K.nzm.push(nm);
    }
    const inn = mesh(new THREE.CircleGeometry(0.48, 24), nozInMat(), 1.6 * s, -0.05, 7.9);
    inn.castShadow = false;
    b.add(inn);
    const pl = new THREE.CylinderGeometry(0.03, 0.42, 1, 20, 14, true);
    pl.rotateX(Math.PI / 2);
    pl.translate(0, 0, 0.5);
    const pm = mesh(pl, plumeMat(), 1.6 * s, -0.05, 8.7);
    pm.castShadow = pm.receiveShadow = false;
    pm.scale.set(1, 1, 6);
    pm.renderOrder = 5;
    b.add(pm);
    (K.pl = K.pl || []).push(pm);
    (K.noz = K.noz || []).push(inn);
    b.add(mesh(wing([0.8 * s, 0.42, -3.6, 6.8, 0.34], [2.95 * s, 0.4, -0.4, 3.9, 0.3]), flat)); // guante
    const w = new THREE.Group();
    w.position.set(2.75 * s, 0.42, 0.9);
    const wg = wing([0, 0, -1.55, 3.4, 0.32], [6.6 * s, -0.12, 0.95, 1.25, 0.1]);
    const wm = skin(0x67727e, 0xa4acb1, { dm, ds: 1 });
    K.wsk.push(wm);
    w.add(mesh(wg, wm));
    {
      const fg = new THREE.Group();
      fg.position.set(0, -0.02, 1.45);
      fg.add(mesh(wing([0.5 * s, 0, 0, 0.78, 0.13], [5.5 * s, -0.1, 0.22, 0.55, 0.06]), wm));
      w.add(fg);
      K.flp.push(fg);
      const sg = new THREE.Group();
      sg.add(mesh(wing([0.4 * s, 0, -1.42, 0.42, 0.16], [6.2 * s, -0.11, 0.77, 0.22, 0.06]), wm));
      w.add(sg);
      K.slt.push(sg);
    }
    const rd = mesh(
      new THREE.CircleGeometry(0.62, 28),
      new THREE.MeshStandardMaterial({
        map: K.dec || (K.dec = decal()),
        transparent: true,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
      3.6 * s,
      0.16,
      0.75,
    );
    rd.rotation.x = -Math.PI / 2;
    rd.castShadow = false;
    w.add(rd);
    (K.rdl = K.rdl || []).push(rd);
    const lt = mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshBasicMaterial({ color: s < 0 ? new THREE.Color(14, 0.5, 0.3) : new THREE.Color(0.3, 12, 2) }),
      6.62 * s,
      -0.1,
      1.3,
    );
    lt.castShadow = false;
    w.add(lt);
    b.add(w);
    (K.w = K.w || []).push(w);
    const st = new THREE.Group();
    st.position.set(2.15 * s, -0.05, 6.9);
    st.add(mesh(wing([0, 0, -1.3, 3.1, 0.2], [2.75 * s, -0.05, 0.9, 1.3, 0.07]), flat));
    b.add(st);
    (K.stab = K.stab || []).push(st);
    const vt = new THREE.Group();
    vt.position.set(1.72 * s, 0.55, 0);
    vt.rotation.z = -0.09 * s;
    const vg = fin([0, 0, 4.1, 3.5, 0.24], [0, 3.05, 6.4, 1.65, 0.1]);
    const fm = skin(0x23282d, 0x2b3035, { rough: 0.1, dm, ds: 1 });
    K.fsk.push(fm);
    vt.add(mesh(vg, fm));
    K.fdec = K.fdec || [];
    const rg = new THREE.Group();
    rg.position.set(0, 0.2, 7.35);
    const rud = fin([0, 0, 0, 0.75, 0.12], [0, 2.5, 0.62, 0.5, 0.07]);
    rg.add(mesh(rud, fm));
    K.rgv = (K.rgv || []).concat(rg);
    vt.add(rg);
    (K.rud = K.rud || []).push(rg);
    const fl = mesh(
      new THREE.PlaneGeometry(1.0, 0.6),
      new THREE.MeshStandardMaterial({
        map: K.fl || (K.fl = flagTex()),
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
      0.125 * s,
      1.75,
      6.35,
    );
    fl.rotation.y = (Math.PI / 2) * s;
    fl.castShadow = false;
    vt.add(fl);
    K.fdec.push(fl);
    b.add(vt);
    const vf = mesh(fin([0, 0, 5.2, 1.7, 0.12], [0, 0.75, 6, 0.8, 0.06]), flat, 1.75 * s, -0.6, 0);
    vf.rotation.z = Math.PI - 0.25 * s;
    b.add(vf);
  }
  const cg = loft(
    [
      [-7.35, 0.42, 0.02, 0.03],
      [-7, 0.47, 0.27, 0.26],
      [-6.4, 0.52, 0.43, 0.52],
      [-5.6, 0.58, 0.5, 0.68],
      [-4.6, 0.64, 0.52, 0.72],
      [-3.7, 0.72, 0.48, 0.62],
      [-2.9, 0.82, 0.36, 0.42],
      [-2.2, 0.92, 0.1, 0.12],
    ].map((q) => ring(q[0], 0, q[1], q[2], q[3], 0.2, 2, 24)),
  );
  const cm = new THREE.MeshPhysicalMaterial({
    color: 0x0e161b,
    roughness: 0.03,
    metalness: 0.55,
    transparent: true,
    opacity: 0.66,
    envMapIntensity: 1.5,
  });
  const can = mesh(cg, cm);
  can.renderOrder = 4;
  can.castShadow = false;
  b.add(can);
  const fr = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.5 });
  for (const z of [
    [-6.35, 0.435, 0.54],
    [-4.55, 0.525, 0.73],
  ]) {
    const t = new THREE.TorusGeometry(1, 0.035, 6, 24, Math.PI);
    t.scale(z[1], z[2], 1.2);
    b.add(mesh(t, fr, 0, z[0] < -5 ? 0.52 : 0.64, z[0]));
  }
  for (const z of [-5.75, -4.15]) {
    b.add(
      mesh(
        new THREE.SphereGeometry(0.17, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: 0.25 }),
        0,
        0.92,
        z,
      ),
    );
    b.add(
      mesh(
        new THREE.BoxGeometry(0.42, 0.6, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x3b4334 }),
        0,
        0.6,
        z + 0.22,
      ),
    );
    const v = mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.05, metalness: 0.6 }),
      0,
      0.92,
      z - 0.07,
    );
    b.add(v);
  }
  {
    const ag = new THREE.Group();
    ag.position.set(0, 0.2, 6.3);
    const ab = mesh(new THREE.BoxGeometry(1.25, 0.07, 1.5), flat, 0, 0.03, 0.75);
    ag.add(ab);
    b.add(ag);
    K.brk = ag;
  }
  K.msl = [];
  for (const [x, y, z] of [
    [-3.05, -0.15, 0.2],
    [3.05, -0.15, 0.2],
    [-0.62, -0.62, -0.6],
    [0.62, -0.62, -0.6],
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
    [0, -5.4, 0.3],
    [-1.9, 2.2, 0.46],
    [1.9, 2.2, 0.46],
  ]) {
    gear.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8), gm, x, -1.3, z));
    const wh = new THREE.CylinderGeometry(r, r, 0.26, 18);
    wh.rotateZ(Math.PI / 2);
    gear.add(mesh(wh, tm, x, -2.6 + r, z));
  }
  b.add(gear);
  K.gear = gear;
  b.scale.setScalar(0.72);
  K.body = b;
  K.lt = [];
  return K;
}
function buildMissile(s = 1) {
  const g = new THREE.Group(),
    w = new THREE.MeshStandardMaterial({ color: 0xd9dcdc, roughness: 0.4 });
  const c = new THREE.CylinderGeometry(0.1, 0.1, 3, 10);
  c.rotateX(Math.PI / 2);
  g.add(mesh(c, w));
  const n = new THREE.SphereGeometry(0.1, 10, 8);
  n.scale(1, 1, 2.6);
  g.add(mesh(n, new THREE.MeshStandardMaterial({ color: 0x30363c, roughness: 0.2 }), 0, 0, -1.5));
  for (let i = 0; i < 4; i++) {
    const f = new THREE.BoxGeometry(0.72, 0.02, 0.36);
    const m = mesh(f, w, 0, 0, 1.25);
    m.rotation.z = (((i * Math.PI) / 4) * 2) / 2;
    if (i < 2) {
      m.rotation.z = (i * Math.PI) / 2 + 0.785;
      g.add(m);
      const q = mesh(new THREE.BoxGeometry(0.5, 0.02, 0.24), w, 0, 0, -0.8);
      q.rotation.z = m.rotation.z;
      g.add(q);
    }
  }
  g.scale.setScalar(s);
  return g;
}

/* Caza rival: monoderiva ligero con librea oscura */
let banditProto;
const protos = {};
function buildBandit(kind = 'agil') {
  const KD = KIND[kind],
    delta = !!KD.delta,
    col = KD.col;
  banditProto = protos[delta ? 1 : 0];
  if (!banditProto) {
    const parts = { hull: [], met: [] };
    const h = parts.hull;
    h.push(
      loft(
        [
          [-7.6, 0.0, 0.02, 0.02],
          [-7.2, 0, 0.12, 0.12],
          [-6, 0.03, 0.33, 0.34],
          [-4.4, 0.08, 0.52, 0.56],
          [-2.6, 0.1, 0.66, 0.7, 2.4],
          [-0.4, 0.08, 0.95, 0.66, 3.2],
          [2, 0.05, 1.0, 0.62, 3.2],
          [4.5, 0.05, 0.92, 0.58, 2.8],
          [6.4, 0.05, 0.82, 0.52, 2.6],
        ].map((q) => ring(q[0], 0, q[1], q[2], q[3], q[3], q[4] || 2, 22)),
      ),
    );
    for (const s of [-1, 1]) {
      if (delta) {
        h.push(wing([0.6 * s, 0.02, -3.2, 9, 0.3], [4.3 * s, -0.04, 4.3, 1.2, 0.07]));
        h.push(wing([0.5 * s, 0.32, -4.4, 1.5, 0.1], [1.9 * s, 0.34, -3.3, 0.6, 0.05]));
      } else {
        h.push(wing([0.7 * s, 0.05, -1.6, 4.6, 0.26], [4.4 * s, 0.0, 1.6, 1.3, 0.08]));
        h.push(wing([0.6 * s, 0.1, -4.2, 3.2, 0.1], [1.0 * s, 0.08, -1.9, 1.2, 0.08]));
        h.push(wing([0.7 * s, -0.05, 4.7, 2, 0.14], [2.6 * s, -0.12, 6, 0.9, 0.06]));
      }
      const m = new THREE.CylinderGeometry(0.09, 0.09, 2.8, 8);
      m.rotateX(Math.PI / 2);
      m.translate((delta ? 3 : 4.45) * s, delta ? -0.4 : 0, delta ? 3 : 1.9);
      h.push(m);
    }
    const f = fin([0, 0, 2.6, 3.6, 0.2], [0, 2.7, 5.2, 1.4, 0.08]);
    f.translate(0, 0.55, 0);
    h.push(f);
    for (const s of [-1, 1]) {
      const n = new THREE.LatheGeometry(
        [
          [0.42, 0],
          [0.43, 0.3],
          [0.34, 0.85],
          [0.3, 0.85],
          [0.34, 0.1],
        ].map((p) => new THREE.Vector2(p[0], p[1])),
        18,
      );
      n.rotateX(Math.PI / 2);
      n.translate(0.45 * s, 0.05, 6.3);
      parts.met.push(n);
    }
    banditProto = protos[delta ? 1 : 0] = {
      hull: mergeG(h),
      met: mergeG(parts.met),
      can: loft(
        [
          [-5.2, 0.36, 0.02, 0.02],
          [-4.7, 0.42, 0.28, 0.34],
          [-3.7, 0.5, 0.36, 0.52],
          [-2.7, 0.58, 0.3, 0.4],
          [-1.8, 0.66, 0.06, 0.08],
        ].map((q) => ring(q[0], 0, q[1], q[2], q[3], 0.15, 2, 16)),
      ),
    };
  }
  const g = new THREE.Group(),
    b = new THREE.Group();
  g.add(b);
  const dm = newDM();
  const met = skin(0x3a3633, 0x3a3633, { metal: 0.8, ds: 1, dm });
  b.add(mesh(banditProto.hull, skin(col[0], col[1], { nose: col[2], zn: -6.6, dm })));
  b.add(mesh(banditProto.met, met));
  b.add(mesh(banditProto.can, new THREE.MeshStandardMaterial({ color: 0x14100a, roughness: 0.05, metalness: 0.7 })));
  const K = { grp: g, body: b, pl: [], dm };
  for (const s of [-1, 1]) {
    const pl = new THREE.CylinderGeometry(0.02, 0.3, 1, 14, 8, true);
    pl.rotateX(Math.PI / 2);
    pl.translate(0, 0, 0.5);
    const m = mesh(pl, plumeMat(), 0.45 * s, 0.05, 7.1);
    m.castShadow = m.receiveShadow = false;
    m.scale.z = 4;
    b.add(m);
    K.pl.push(m);
    const i = mesh(
      new THREE.CircleGeometry(0.32, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.4, 0.3) }),
      0.45 * s,
      0.05,
      6.7,
    );
    i.castShadow = false;
    b.add(i);
  }
  const st = mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0xb3261e }), 0.12, 1.9, 5.3);
  st.rotation.set(0, Math.PI / 2, 0);
  st.rotateZ(0.785);
  const s2 = st.clone();
  s2.position.x = -0.12;
  s2.rotation.set(0, -Math.PI / 2, 0);
  s2.rotateZ(0.785);
  b.add(st, s2);
  b.scale.setScalar(1.3);
  return K;
}
function mergeG(a, col) {
  let n = 0,
    m = 0;
  a = a.map((g) =>
    g.index
      ? g
      : (() => {
          const i = [];
          for (let k = 0; k < g.attributes.position.count; k++) i.push(k);
          g.setIndex(i);
          return g;
        })(),
  );
  a.forEach((g) => {
    n += g.attributes.position.count;
    m += g.index.count;
  });
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    I = new Uint32Array(m),
    C = col ? new Float32Array(n * 3) : null;
  let o = 0,
    k = 0;
  a.forEach((g) => {
    P.set(g.attributes.position.array, o * 3);
    N.set(g.attributes.normal.array, o * 3);
    if (C) {
      const c = g.userData.c;
      for (let i = 0; i < g.attributes.position.count; i++) {
        C[(o + i) * 3] = c.r;
        C[(o + i) * 3 + 1] = c.g;
        C[(o + i) * 3 + 2] = c.b;
      }
    }
    for (let i = 0; i < g.index.count; i++) I[k + i] = g.index.array[i] + o;
    k += g.index.count;
    o += g.attributes.position.count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
