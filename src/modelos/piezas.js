/* ===== Piezas para modelos procedurales: secciones, alas, textura de chapa, llamas, misiles ===== */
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
  uEmb: { value: 0 },
  /* donde se corto: punta de ala izquierda y derecha, deriva izquierda y derecha. 99: entera */
  uCor: { value: new THREE.Vector4(99, 99, 99, 99) },
});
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
