/* ===== Rotura de aviones =====
   Nada esta predefinido: al chocar se toma la chapa del avion tal como esta en ese instante (alas, flaps, tren), se arruga
   contra lo que golpeo y se parte alrededor de puntos al azar, mas juntos cerca del golpe. Cada pedazo es un cuerpo con su
   peso y su forma, que rebota, rueda, se prende fuego, flota o se vuelve a partir. */
const RST = { l: [], max: 96, id: 0 };
/* onda barata, parecida al seno: esto se llama cientos de miles de veces en el cuadro del choque */
const on_ = (x) => {
  x = x * 0.159155;
  x -= Math.floor(x) + 0.5;
  return x * (16 * Math.abs(x) - 8);
};
const ruidoS = (x, y, z) =>
  on_(x * 1.7 + y * 2.3 + 1.1) * on_(y * 1.9 - z * 1.3 + 2.7) + 0.5 * on_(z * 3.7 + x * 2.9) * on_(y * 4.1 + x * 1.3);
const ruidoC = (x, y, z) => {
  const s = Math.sin(Math.floor(x * 2.4) * 12.9 + Math.floor(y * 2.4) * 78.2 + Math.floor(z * 2.4) * 37.7) * 43758.5;
  return s - Math.floor(s);
};
/* chapa en triangulos sueltos, con los grandes subdivididos para que las roturas salgan irregulares. Se hace una vez por modelo */
function chapaFina(M, fina) {
  const k = fina ? 'finaA' : 'finaB';
  if (M[k]) return M[k];
  const g = fina ? M.mallas.cuerpo : M.mallas.lejos,
    I = g.index.array,
    A = g.attributes,
    P_ = A.position.array,
    N = A.normal.array,
    L2 = 0.85 ** 2,
    o = { P: [], N: [], U: [], C: [], Z: [], B: [] };
  const pon = (a, b, c, i, n) => {
    const ab = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
      bc = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2 + (b[2] - c[2]) ** 2,
      ca = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2 + (c[2] - a[2]) ** 2,
      m = Math.max(ab, bc, ca);
    if (m > L2 && n < 9) {
      /* se corta siempre por el lado mas largo: dos caras vecinas cortan igual y no quedan rendijas */
      const [p, q, r] = m === ab ? [a, b, c] : m === bc ? [b, c, a] : [c, a, b],
        h = new Array(8);
      for (let k = 0; k < 8; k++) h[k] = (p[k] + q[k]) / 2;
      pon(p, h, r, i, n + 1);
      pon(h, q, r, i, n + 1);
      return;
    }
    for (const v of [a, b, c]) {
      o.P.push(v[0], v[1], v[2]);
      o.N.push(v[3], v[4], v[5]);
      o.U.push(v[6], v[7]);
    }
    const w = i * 4;
    o.C.push(Co[w], Co[w + 1], Co[w + 2]);
    o.Z.push(Zo[w], Zo[w + 1]);
    o.B.push(So[w]);
  };
  const Co = A.aCol.array,
    Zo = A.aZ.array,
    So = A.skinIndex.array,
    Uo = A.aUv.array,
    v = (i) => [P_[i * 3], P_[i * 3 + 1], P_[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], Uo[i * 2] / 65535, Uo[i * 2 + 1] / 65535]; // prettier-ignore
  for (let i = 0; i < I.length; i += 3) pon(v(I[i]), v(I[i + 1]), v(I[i + 2]), I[i], 0);
  return (M[k] = {
    n: o.B.length,
    P: new Float32Array(o.P),
    N: new Float32Array(o.N),
    U: new Float32Array(o.U),
    C: new Uint8Array(o.C),
    Z: new Uint8Array(o.Z),
    B: new Uint8Array(o.B),
  });
}
/* se prepara de a un modelo por vez mientras se mira el menu, para que el primer choque no trabe */
function prepararChapas() {
  const l = [
    ['f14', true],
    ['f16', true],
    ['mig', false],
    ['mirage', false],
    ['f14', false],
    ['f16', false],
  ];
  const uno = () => {
    const q = l.shift();
    if (!q) return;
    chapaFina(AVI.m[q[0]], q[1]);
    setTimeout(uno, 60);
  };
  setTimeout(uno, 400);
}
/* la chapa en la pose actual, en unidades del juego y respecto del centro del avion. filtro(z, x, y, triangulo): que se lleva */
function chapaAhora(K, fina, filtro) {
  const F = chapaFina(K.a.M, fina),
    B = K.a.sk.boneMatrices,
    e = K.body.scale.x,
    c = K.dm.uCor.value,
    S = { n: 0, P: new Float32Array(F.n * 9), N: new Float32Array(F.n * 9), U: new Float32Array(F.n * 6), C: new Uint8Array(F.n * 3), Z: new Uint8Array(F.n * 2) }; // prettier-ignore
  for (let t = 0; t < F.n; t++) {
    const b = F.B[t] * 16;
    if (!B[b] && !B[b + 1] && !B[b + 2]) continue; // pieza escondida
    const z = F.Z[t * 2 + 1],
      x = Math.abs(F.P[t * 9]),
      y = F.P[t * 9 + 1];
    const afuera = z === 1 ? x > c.x : z === 2 ? x > c.y : z === 3 ? y > c.z : z === 4 ? y > c.w : false;
    if (filtro ? !filtro(z, x, y, t) || afuera : afuera) continue;
    const q = S.n * 9;
    for (let k = 0; k < 9; k += 3) {
      const i = t * 9 + k,
        px = F.P[i],
        py = F.P[i + 1],
        pz = F.P[i + 2],
        nx = F.N[i],
        ny = F.N[i + 1],
        nz = F.N[i + 2];
      S.P[q + k] = (B[b] * px + B[b + 4] * py + B[b + 8] * pz + B[b + 12]) * e;
      S.P[q + k + 1] = (B[b + 1] * px + B[b + 5] * py + B[b + 9] * pz + B[b + 13]) * e;
      S.P[q + k + 2] = (B[b + 2] * px + B[b + 6] * py + B[b + 10] * pz + B[b + 14]) * e;
      S.N[q + k] = B[b] * nx + B[b + 4] * ny + B[b + 8] * nz;
      S.N[q + k + 1] = B[b + 1] * nx + B[b + 5] * ny + B[b + 9] * nz;
      S.N[q + k + 2] = B[b + 2] * nx + B[b + 6] * ny + B[b + 10] * nz;
    }
    for (let k = 0; k < 6; k++) S.U[S.n * 6 + k] = F.U[t * 6 + k];
    for (let k = 0; k < 3; k++) S.C[S.n * 3 + k] = F.C[t * 3 + k];
    S.Z[S.n * 2] = F.Z[t * 2];
    S.Z[S.n * 2 + 1] = z;
    S.n++;
  }
  return S;
}
/* aplasta la chapa contra lo que golpeo. d: hacia donde iba, en ejes del avion. hondo: cuanto se acorta */
function arrugar(S, d, hondo) {
  let mx = -1e9,
    mn = 1e9;
  const P_ = S.P;
  for (let i = 0; i < S.n * 9; i += 3) {
    const s = P_[i] * d.x + P_[i + 1] * d.y + P_[i + 2] * d.z;
    if (s > mx) mx = s;
    if (s < mn) mn = s;
  }
  const zona = hondo * 2.6;
  for (let i = 0; i < S.n * 9; i += 3) {
    const x = P_[i],
      y = P_[i + 1],
      z = P_[i + 2],
      s = x * d.x + y * d.y + z * d.z,
      k = clamp((s - (mx - zona)) / zona, 0, 1);
    if (!k) continue;
    /* se acorta y a la vez se pliega como un acordeon */
    const r = -k * k * hondo + ruidoS(x * 1.8, y * 1.8, z * 1.8) * 0.16 * k * Math.min(1, hondo),
      a = 0.17 * k * Math.min(1.4, hondo);
    P_[i] += d.x * r + ruidoS(y * 2.1, z * 2.1, x * 2.1) * a;
    P_[i + 1] += d.y * r + ruidoS(z * 1.9 + 4, x * 1.9, y * 1.9) * a;
    P_[i + 2] += d.z * r + ruidoS(x * 2 + 9, y * 2, z * 2) * a;
  }
  return [mn, mx];
}
/* elige los centros de cada pedazo: bien repartidos, y mas juntos cerca del golpe */
function centros(S, n, g, junto) {
  const c = [],
    al = () => {
      const t = ((Math.random() * S.n) | 0) * 9;
      return [S.P[t], S.P[t + 1], S.P[t + 2]];
    };
  c.push(al());
  while (c.length < n) {
    let m = -1,
      q = null;
    for (let k = 0; k < 14; k++) {
      const p = al();
      let d = 1e9;
      for (const o of c) d = Math.min(d, (p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 + (p[2] - o[2]) ** 2);
      if (g) d /= 1 + Math.hypot(p[0] - g.x, p[1] - g.y, p[2] - g.z) * junto;
      if (d > m) {
        m = d;
        q = p;
      }
    }
    c.push(q);
  }
  return c;
}
/* reparte los triangulos entre los centros y arma un cuerpo por grupo */
function fracturar(S, cs, base) {
  const n = cs.length,
    de = new Uint8Array(S.n),
    bo = new Uint8Array(S.n),
    cu = new Uint32Array(n);
  for (let t = 0; t < S.n; t++) {
    const i = t * 9,
      x = (S.P[i] + S.P[i + 3] + S.P[i + 6]) / 3,
      y = (S.P[i + 1] + S.P[i + 4] + S.P[i + 7]) / 3,
      z = (S.P[i + 2] + S.P[i + 5] + S.P[i + 8]) / 3,
      j = (ruidoC(x, y, z) - 0.5) * 0.4;
    let a = 1e9,
      b = 1e9,
      k = 0;
    for (let q = 0; q < n; q++) {
      const c = cs[q],
        /* el avion se quiebra mas facil a lo ancho que a lo largo */
        d = Math.sqrt((x - c[0]) ** 2 * 1.5 + (y - c[1]) ** 2 + (z - c[2]) ** 2) + j * ((q & 1) - 0.5);
      if (d < a) {
        b = a;
        a = d;
        k = q;
      } else if (d < b) b = d;
    }
    de[t] = k;
    bo[t] = clamp(1 - (b - a) / 0.7, 0, 1) * 255;
    cu[k]++;
  }
  const r = [],
    tri = Array.from(cu, (c) => new Uint32Array(c)),
    w = new Uint32Array(n);
  for (let t = 0; t < S.n; t++) tri[de[t]][w[de[t]]++] = t;
  for (let q = 0; q < n; q++) if (cu[q] > 5) r.push(pedazo(S, tri[q], bo, base));
  return r;
}
const matMotor = () =>
  RST.mm || (RST.mm = new THREE.MeshStandardMaterial({ color: 0x4a443e, metalness: 0.85, roughness: 0.48 }));
/* base: {p, q, v, w, mat, nivel} del cuerpo que se rompe */
function pedazo(S, tri, bo, base) {
  const n = tri ? tri.length : S.n,
    p = new Float32Array(n * 9),
    nn = new Float32Array(n * 9),
    u = new Float32Array(n * 6),
    c = new Uint8Array(n * 12),
    z = new Uint8Array(n * 12),
    com = V3();
  let o = 0,
    ar = 0;
  for (; o < n;) {
    const t = tri ? tri[o] : o,
      i = t * 9;
    for (let k = 0; k < 9; k++) {
      p[o * 9 + k] = S.P[i + k];
      nn[o * 9 + k] = S.N[i + k];
    }
    for (let k = 0; k < 6; k++) u[o * 6 + k] = S.U[t * 6 + k];
    for (let k = 0; k < 3; k++) {
      const j = o * 12 + k * 4;
      c[j] = S.C[t * 3];
      c[j + 1] = S.C[t * 3 + 1];
      c[j + 2] = S.C[t * 3 + 2];
      z[j] = S.Z[t * 2];
      z[j + 2] = bo ? bo[t] : 0;
    }
    _c1.set(S.P[i + 3] - S.P[i], S.P[i + 4] - S.P[i + 1], S.P[i + 5] - S.P[i + 2]);
    _c2.set(S.P[i + 6] - S.P[i], S.P[i + 7] - S.P[i + 1], S.P[i + 8] - S.P[i + 2]);
    const a = _c1.cross(_c2).length() + 1e-6;
    ar += a;
    com.x += ((S.P[i] + S.P[i + 3] + S.P[i + 6]) / 3) * a;
    com.y += ((S.P[i + 1] + S.P[i + 4] + S.P[i + 7]) / 3) * a;
    com.z += ((S.P[i + 2] + S.P[i + 5] + S.P[i + 8]) / 3) * a;
    o++;
  }
  com.divideScalar(ar);
  /* el pedazo se tuerce y los bordes arrancados se doblan */
  const f = base.torcer ?? 0.1,
    s0 = Math.random() * 9;
  let xx = 0,
    yy = 0,
    zz = 0;
  const mu = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] - com.x,
      y = p[i + 1] - com.y,
      w = p[i + 2] - com.z,
      b = f * (0.35 + (z[(i / 3) * 4 + 2] / 255) * 1.6);
    p[i] = x + ruidoS(y * 0.9 + s0, w * 0.9, x) * b;
    p[i + 1] = y + ruidoS(w * 0.8, x * 0.8 + s0, y) * b * 1.3;
    p[i + 2] = w + ruidoS(x + s0, y, w * 0.9) * b;
    xx += p[i] ** 2;
    yy += p[i + 1] ** 2;
    zz += p[i + 2] ** 2;
    if (i % 27 === 0) mu.push(V3(p[i], p[i + 1], p[i + 2]));
  }
  const g = new THREE.BufferGeometry(),
    at = (a, s, m) => new THREE.BufferAttribute(a, s, m);
  g.setAttribute('position', at(p, 3));
  g.setAttribute('normal', at(nn, 3));
  g.setAttribute('aUv', at(u, 2));
  g.setAttribute('aCol', at(c, 4, true));
  g.setAttribute('aZ', at(z, 4));
  if (f > 0.05) {
    /* chapa abollada: caras planas donde se doblo */
    for (let i = 0; i < p.length; i += 9) {
      _c1.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]);
      _c2.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]);
      _c1.cross(_c2).normalize();
      if (_c1.x * nn[i] + _c1.y * nn[i + 1] + _c1.z * nn[i + 2] < 0) _c1.negate();
      const k = clamp(0.25 + z[(i / 3) * 4 + 2] / 380 + f, 0, 0.9);
      for (let j = 0; j < 9; j += 3) {
        _c2.set(lerp(nn[i + j], _c1.x, k), lerp(nn[i + j + 1], _c1.y, k), lerp(nn[i + j + 2], _c1.z, k)).normalize();
        nn[i + j] = _c2.x;
        nn[i + j + 1] = _c2.y;
        nn[i + j + 2] = _c2.z;
      }
    }
  }
  const v = p.length / 3,
    m = Math.max(0.05, ar * 0.5),
    e = 0.06;
  const b = cuerpoResto(new THREE.Mesh(g, base.mat), m, V3((yy + zz) / v + e, (xx + zz) / v + e, (xx + yy) / v + e), mu, base); // prettier-ignore
  b.S = { n, P: p, N: nn, U: u, C: null, c, z };
  b.p.copy(com).applyQuaternion(base.q).add(base.p);
  b.v.copy(base.v);
  if (base.w) b.v.add(_c1.copy(base.w).cross(_c2.copy(b.p).sub(base.p)));
  b.l0 = com.clone();
  colocar(b);
  return b;
}
function cuerpoResto(me, m, I, mu, base) {
  const b = {
    me,
    m,
    I: I.multiplyScalar(m),
    pts: elegir(mu, 9),
    p: V3(),
    q: base.q.clone(),
    v: V3(),
    w: base.w ? base.w.clone() : V3(),
    t: 0,
    quieto: 0,
    ruido: Math.random() * 0.2,
    nivel: base.nivel || 0,
    fuego: 0,
    humo: 0,
    enfr: 0.15,
    golpes: 0,
    mat: base.mat,
    id: RST.id++,
  };
  b.R = b.pts.reduce((a, q) => Math.max(a, q.length()), 0.3);
  me.matrixAutoUpdate = false;
  me.castShadow = me.receiveShadow = true;
  if (me.geometry) me.geometry.boundingSphere = new THREE.Sphere(V3(), b.R + 0.4);
  scene.add(me);
  RST.l.push(b);
  return b;
}
/* pintura quemada: la misma del avion, con hollin en los bordes y brasas que se apagan */
function matResto(K) {
  const dm = newDM(),
    n = Math.min(14, K.hn || 0);
  /* conserva los agujeros de bala que ya tenia solo como hollin general */
  dm.uEmb.value = 0.8;
  const m = pielAvion(K.a.M, dm, K.tinte, { resto: 1 });
  m.userData.dm = dm;
  m.userData.sucio = n;
  return m;
}
/* o: {p, q, v, w, golpe (punto), n (normal de lo que choco), partes, aire, agua} -> el pedazo mas grande */
function romperAvion(K, o) {
  const fina = o.fina ?? K === G.pj,
    S = chapaAhora(K, fina),
    v = o.v.length(),
    inv = _cq.copy(o.q).conjugate().clone(),
    dir = V3().copy(o.v).applyQuaternion(inv).normalize(),
    nl = o.n ? o.n.clone().applyQuaternion(inv) : null,
    vn = o.n ? Math.max(0, -o.v.dot(o.n)) : 0,
    fu = clamp(vn / 90, 0, 1.6), // cuanto fue de frente
    mat = matResto(K);
  let ext = [0, 1];
  if (o.n && !o.aire) {
    /* choca contra el plano: lo que se hunde es lo que apunta al piso o a la pared, y tambien lo que va adelante */
    const d = V3()
      .copy(nl)
      .negate()
      .multiplyScalar(0.55 + fu)
      .addScaledVector(dir, 0.5)
      .normalize();
    ext = arrugar(S, d, clamp(0.3 + vn * 0.035, 0.3, 4.6));
    o.dd = d;
  }
  const gl = o.golpe ? o.golpe.clone().sub(o.p).applyQuaternion(inv) : null,
    N = o.partes || Math.round(clamp(8 + v * 0.05 + vn * 0.11, 8, 28)),
    base = {
      p: o.p,
      q: o.q,
      v: o.v,
      w: o.w,
      mat,
      nivel: 0,
      torcer: o.aire ? 0.07 : clamp(0.08 + fu * 0.16, 0.08, 0.32),
    };
  hacerLugar(N + 4);
  const l = fracturar(S, centros(S, N, gl, o.aire ? 0.5 : 0.22), base);
  l.sort((a, b) => b.m - a.m);
  const L = Math.max(1, ext[1] - ext[0]);
  for (const b of l) {
    const r = b.l0;
    if (o.aire) {
      /* en el aire: la explosion los abre y siguen de largo, cada uno a su ritmo */
      _c1.copy(b.p).sub(o.golpe || o.p);
      const d = _c1.length() + 0.6;
      b.v.addScaledVector(_c1.divideScalar(d), (o.fza ?? 26) / (0.6 + d * 0.35 + b.m * 0.06));
      b.v.multiplyScalar(rnd(0.05) + 0.93);
      b.w.add(_c2.set(rnd(), rnd(), rnd()).multiplyScalar(6 / (1 + b.m * 0.14)));
    } else {
      /* contra algo: se pierde lo que iba de frente, lo de adelante se frena y la cola sigue */
      const atras = clamp((ext[1] - (r.x * o.dd.x + r.y * o.dd.y + r.z * o.dd.z)) / L, 0, 1);
      const pn = b.v.dot(o.n);
      if (pn < 0) b.v.addScaledVector(o.n, -pn * (1.08 + rnd(0.1) + 0.2 * Math.random()));
      b.v.multiplyScalar(lerp(0.28, 0.78, atras) * (0.85 + Math.random() * 0.25));
      b.v.addScaledVector(o.n, (2 + vn * 0.16) * (0.3 + Math.random()) * (1.15 - atras * 0.6));
      _c1.copy(b.p).sub(o.golpe || o.p);
      _c1.addScaledVector(o.n, -_c1.dot(o.n)).normalize();
      b.v.addScaledVector(_c1, (2.5 + vn * 0.13) * Math.random());
      b.w.add(_c2.set(rnd(), rnd(), rnd()).multiplyScalar(clamp(v * 0.07, 2, 11) / (1 + b.m * 0.05)));
      /* lo pesado no rebota: se clava y se arrastra */
      const up = b.v.dot(o.n),
        tope = 4 + (9 + vn * 0.05) / (0.7 + b.m * 0.12);
      if (up > tope) b.v.addScaledVector(o.n, tope - up);
      b.enfr = 0.35;
    }
  }
  /* los que llevan combustible y motores arden */
  let q = 0;
  for (const b of l)
    if (q < (o.aire ? 3 : 6) && b.m > 1.2 && Math.random() < 0.8) ((b.fuego = 6 + Math.random() * 9), q++);
  for (const b of l) b.humo = b.fuego + (b.m > 0.8 ? 8 + Math.random() * 14 : 3);
  if (!o.aire || o.motores) motoresSueltos(K, o, base);
  soltarCargas(K, o, base);
  const nu =
    l[0] ||
    cuerpoResto(mesh(new THREE.BoxGeometry(1, 1, 1), matMotor()), 1, V3(1, 1, 1), [V3(1, 0, 0), V3(0, 1, 0)], base);
  nu.nuc = true;
  nu.K = K;
  if (o.aire) nu.fuego = 30;
  return nu;
}
let motG;
function motoresSueltos(K, o, base) {
  if (!motG) {
    motG = new THREE.LatheGeometry(
      [[0, -1.7], [0.3, -1.68], [0.33, -1.2], [0.27, -1.1], [0.29, -0.5], [0.34, -0.42], [0.34, 0.2], [0.26, 0.3], [0.25, 0.9], [0.32, 1], [0.3, 1.6], [0.2, 1.62], [0.12, 1.2], [0, 1.2]].map((p) => new THREE.Vector2(p[0], p[1])), // prettier-ignore
      14,
    );
    motG.rotateX(Math.PI / 2);
    const p = motG.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * (1 + ruidoS(p.getZ(i) * 5, i, 0) * 0.12), p.getY(i));
    motG.computeVertexNormals();
  }
  for (const s of K.one ? [0] : [-1, 1]) {
    if (K.n === 'mig' || K.n === 'mirage' ? Math.random() < 0.4 : false) continue;
    const mu = [];
    for (let i = 0; i < 12; i++)
      mu.push(V3(Math.cos(i * 1.57) * 0.33, Math.sin(i * 1.57) * 0.33, ((i / 4) | 0) * 1.6 - 1.6));
    const b = cuerpoResto(new THREE.Mesh(motG, matMotor()), 9, V3(0.9, 0.9, 0.12), mu, base);
    b.p
      .set(s * 1.05, -0.1, 3)
      .applyQuaternion(o.q)
      .add(o.p);
    b.v.copy(o.v).multiplyScalar(0.6 + Math.random() * 0.25);
    if (o.n) {
      const pn = b.v.dot(o.n);
      if (pn < 0) b.v.addScaledVector(o.n, -pn * 1.25);
    }
    b.v.add(_c1.set(rnd(5), 2 + Math.random() * 7, rnd(5)));
    b.w.add(_c1.set(rnd(5), rnd(4), rnd(5)));
    b.fuego = 9 + Math.random() * 8;
    b.humo = b.fuego + 16;
    b.fijoG = true;
    colocar(b);
  }
}
/* bombas, tanques y cohetes que iban colgados salen rodando */
function soltarCargas(K, o, base) {
  if (!K.sto) return;
  let n = 0;
  for (const k in K.sto)
    for (const m of K.sto[k]) {
      if (!m.visible || n++ > 5) continue;
      const c = m.clone(),
        g = new THREE.Group();
      c.position.set(0, 0, 0);
      g.add(c);
      g.scale.setScalar(1);
      c.scale.multiplyScalar(K.body.scale.x);
      const L = k === 'tank' ? 1.9 : 0.8,
        b = cuerpoResto(g, k === 'tank' ? 3 : 2, V3(L * L * 0.4, L * L * 0.4, 0.05), [V3(0, 0, -L), V3(0, 0, L), V3(0.18, 0, 0), V3(-0.18, 0, 0), V3(0, 0.2, 0.3), V3(0, -0.2, -0.3)], base); // prettier-ignore
      b.p.copy(m.position).multiplyScalar(K.body.scale.x).applyQuaternion(o.q).add(o.p);
      b.v.copy(o.v).multiplyScalar(0.55 + Math.random() * 0.4);
      if (o.n && b.v.dot(o.n) < 0) b.v.addScaledVector(o.n, -b.v.dot(o.n) * 1.2);
      b.w.add(_c1.set(rnd(4), rnd(4), rnd(4)));
      b.fijoG = true;
      colocar(b);
    }
}
/* arranca un pedazo de un avion que sigue volando: punta de ala, deriva o un panel. Devuelve el pedazo */
function arrancar(K, p, q, v, w, filtro) {
  const S = chapaAhora(K, true, filtro);
  if (S.n < 4) return null;
  hacerLugar(2);
  const base = { p, q, v, w, mat: matResto(K), nivel: 1, torcer: 0.09 },
    b = pedazo(S, null, null, base);
  b.v.multiplyScalar(0.93).add(_c1.set(rnd(6), rnd(5), rnd(6)));
  b.w.add(_c1.set(rnd(5), rnd(3), 6 * (Math.random() < 0.5 ? -1 : 1)));
  b.humo = 5;
  b.fuego = Math.random() < 0.5 ? 2.5 : 0;
  return b;
}
/* panel de chapa alrededor de un punto del avion (en metros del modelo) */
function arrancarPanel(K, l, r, p, q, v, w) {
  const F = chapaFina(K.a.M, true),
    r2 = r * r;
  return arrancar(K, p, q, v, w, (z, x, y, t) => {
    const i = t * 9;
    return (F.P[i] - l.x) ** 2 + (F.P[i + 1] - l.y) ** 2 + (F.P[i + 2] - l.z) ** 2 < r2;
  });
}
/* un pedazo se parte otra vez al pegar fuerte */
function repartir(b, vi, gp, n) {
  const S = b.S;
  if (!S || b.nivel >= 2 || S.n < 90) return false;
  /* vuelve de los atributos de la malla a triangulos con color por cara */
  if (!S.C) {
    S.C = new Uint8Array(S.n * 3);
    S.Z = new Uint8Array(S.n * 2);
    for (let t = 0; t < S.n; t++) {
      for (let k = 0; k < 3; k++) S.C[t * 3 + k] = S.c[t * 12 + k];
      S.Z[t * 2] = S.z[t * 12];
    }
  }
  const inv = _cq.copy(b.q).conjugate().clone(),
    N = n || Math.round(clamp(2 + vi * 0.03 + S.n / 900, 2, 7));
  if (n) arrugar(S, V3().copy(b.v).applyQuaternion(inv).normalize(), clamp(vi * 0.03, 0.2, 2.4));
  const base = {
    p: b.p.clone(),
    q: b.q.clone(),
    v: b.v.clone(),
    w: b.w.clone(),
    mat: b.mat,
    nivel: b.nivel + 1,
    torcer: 0.1,
  };
  const l = fracturar(S, centros(S, N, gp.clone().sub(b.p).applyQuaternion(inv), 0.4), base);
  l.sort((a, c) => c.m - a.m);
  l.forEach((c, i) => {
    _c1.copy(c.p).sub(gp).normalize();
    c.v.addScaledVector(_c1, vi * 0.14 * Math.random());
    c.v.y = Math.min(c.v.y + vi * 0.08 * Math.random(), 9);
    c.w.add(_c2.set(rnd(3), rnd(3), rnd(3)));
    c.fuego = i < 3 ? b.fuego * (0.6 + Math.random() * 0.4) : 0;
    c.humo = i < 4 ? b.humo : 2;
    c.golpes = 1;
    c.enfr = 0.3;
  });
  if (b.nuc && l[0]) {
    l[0].nuc = true;
    b.sigue = l[0];
  }
  quitarResto(b);
  return true;
}
function quitarResto(b) {
  scene.remove(b.me);
  if (!b.fijoG && b.me.geometry) b.me.geometry.dispose();
  b.fin = true;
  b.S = null;
  /* en la repeticion se sigue viendo hasta donde llego */
}
/* si hay demasiados, se van los mas viejos y chicos */
function hacerLugar(n) {
  const l = RST.l.filter((b) => !b.nuc).sort((a, b) => b.t * (b.m < 1 ? 2 : 1) - a.t * (a.m < 1 ? 2 : 1));
  for (let i = 0; RST.l.length + n - i > RST.max && i < l.length; i++) quitarResto(l[i]);
  RST.l = RST.l.filter((b) => !b.fin);
}
/* chapa contra el asfalto: chispas mientras patina; se lleva los autos por delante */
function raspar(b, vr, dt) {
  const y = b.p.y - b.R * 0.45,
    n = clamp(vr * 0.12, 1, 6) * dt * 60 * (b.m > 1 ? 1 : 0.35);
  for (let i = Math.random(); i < n; i++) emit(2, b.p.x + rnd(b.R * 0.5), y, b.p.z + rnd(b.R * 0.5), b.v.x * rnd(0.3, 0.8) + rnd(6), 1.5 + Math.random() * 8, b.v.z * rnd(0.3, 0.8) + rnd(6), 0.3 + Math.random() * 0.6, 0.1); // prettier-ignore
  if (b.m > 1.5) barrerAutos(b.p, b.R + 2, b.v);
}
function barrerAutos(p, r, v) {
  for (const c of G.carL || []) {
    if (Math.hypot(c.cx - p.x, c.cz - p.z) > c.R + r) continue;
    const a = c.a.array,
      q = c.b.array;
    for (let i = 0; i < a.length; i += 4) {
      if (q[i] < -50 || Math.abs(q[i] - p.y) > 5) continue;
      const k = (((q[i + 1] + T * q[i + 2]) % 1) + 1) % 1;
      if (Math.hypot(a[i] + (a[i + 2] - a[i]) * k - p.x, a[i + 1] + (a[i + 3] - a[i + 1]) * k - p.z) < r + 2)
        quitarAuto(c, i / 4, V3(v.x * 0.4 + rnd(3), 3 + Math.random() * 4, v.z * 0.4 + rnd(3)));
    }
  }
}
const _rn = V3(),
  _ra2 = V3();
function moverResto(b, dt) {
  b.t += dt;
  b.enfr -= dt;
  b.ruido -= dt;
  if (b.fijo) return;
  const v = b.v.length(),
    N = v > 60 ? 3 : 2,
    h = dt / N,
    agua = coastDist(b.p.x, b.p.z) < 0;
  let golpe = 0,
    gp = null,
    gk = -1;
  const cer = [];
  if (b.p.y - b.R < 190)
    nearB(b.p.x, b.p.z, b.R + 2, (k) => {
      if (CITY.D[k * 4 + 1] > 0.4) cer.push(k);
    });
  const ce2 = [];
  for (const v of BLQ.v.values())
    if (v.vivos && Math.hypot(v.x - b.p.x, v.z - b.p.z) < v.r + b.R && v.y + v.D[1] > b.p.y - b.R) ce2.push(v);
  for (let s = 0; s < N; s++) {
    b.v.y -= GRAV * h;
    /* las chapas livianas planean y se frenan mucho mas que un motor */
    const k = (0.0016 + 0.004 / (0.4 + b.m)) * b.v.length() * h;
    b.v.multiplyScalar(1 / (1 + k));
    b.w.multiplyScalar(1 - 0.22 * h);
    const wl = b.w.length();
    if (wl > 13) b.w.multiplyScalar(13 / wl);
    b.p.addScaledVector(b.v, h);
    if (wl > 1e-4) b.q.premultiply(_cq.setFromAxisAngle(_c1.copy(b.w).normalize(), Math.min(wl, 13) * h)).normalize();
    b.hondo = 0;
    b.hn = b.hn || V3();
    b.toca = 0;
    for (const l of b.pts) {
      _cr.copy(l).applyQuaternion(b.q);
      _cp.copy(b.p).add(_cr);
      let d = 0,
        kk = -1;
      if (!agua) {
        const sf = surface(_cp.x, _cp.z),
          g = sf && b.p.y > sf.y - 1 ? sf.y : pisoDe(_cp.x, _cp.z);
        if (_cp.y < g) {
          d = g - _cp.y;
          _cn.set(0, 1, 0);
        }
      } else {
        const sf = surface(_cp.x, _cp.z);
        if (sf && _cp.y < sf.y && _cp.y > sf.y - 3) {
          d = sf.y - _cp.y;
          _cn.set(0, 1, 0);
        }
      }
      if (!d)
        for (const i of cer) {
          d = contraCaja(i, _cp, _cn);
          if (d) {
            kk = i;
            break;
          }
        }
      if (!d)
        for (const v of ce2) {
          d = contraVolumen(v, _cp, _cn);
          if (d) break;
        }
      if (!d) continue;
      b.toca++;
      _rn.copy(_cn);
      const vi = contacto(b, _cr, _cn, d);
      if (vi > golpe) {
        golpe = vi;
        gp = _cp.clone();
        gk = kk;
        _ra2.copy(_rn);
      }
    }
    if (b.hondo > 0) b.p.addScaledVector(b.hn, Math.min(b.hondo, 1.2) * 0.6);
  }
  /* apoyado: el roce del suelo lo termina de frenar */
  if (b.toca) {
    const vr = Math.hypot(b.v.x, b.v.z);
    if (vr > 9 && !agua) raspar(b, vr, dt);
    const k = b.v.length() < 6 ? 2.4 : 0.5;
    b.v.multiplyScalar(Math.exp(-k * dt));
    b.w.multiplyScalar(Math.exp(-(k + 0.6) * dt));
  }
  if (golpe > 3) {
    b.golpes++;
    if (b.ruido <= 0) {
      b.ruido = 0.16 + Math.random() * 0.12;
      if (golpe > 7) ev(b.m > 3 ? 'arranca' : 'roto', gp, clamp(golpe / 45, 0.12, 0.9));
      const c = clamp(golpe / 6, 1, 7) | 0;
      for (let i = 0; i < c; i++) {
        emit(2, gp.x, gp.y + 0.1, gp.z, b.v.x * 0.5 + rnd(9), 2 + Math.random() * 7, b.v.z * 0.5 + rnd(9), 0.4 + Math.random() * 0.5, 0.11); // prettier-ignore
        if (i % 2 === 0) emit(8, gp.x, gp.y + 0.3, gp.z, b.v.x * 0.18 + rnd(2), 2 + Math.random() * 3, b.v.z * 0.18 + rnd(2), 1.6, 0.9 + b.m * 0.03); // prettier-ignore
      }
    }
    /* un avion que venia cayendo entero explota recien aca */
    if (b.nuc && b.K && b.golpes === 1 && !b.exploto && b.caia) {
      b.exploto = true;
      boom(gp, 1.6, b.v);
      if (gk >= 0) hurtAt(gp, 9, 110);
      camS.sh = Math.max(camS.sh, 1);
      if (repartir(b, golpe + 20, gp, Math.round(clamp(6 + golpe * 0.09, 6, 14)))) return;
    } else if (golpe > 24 && b.enfr < 0 && RST.l.length < RST.max - 6) {
      if (gk >= 0 && golpe * b.m > 90) hurtAt(gp, 4, clamp(golpe * b.m * 0.1, 10, 70));
      if (repartir(b, golpe, gp)) return;
    }
  }
  if (agua && b.p.y < olaY(b.p.x, b.p.z) + 0.3 && !surface(b.p.x, b.p.z)) mojar(b, dt);
  const e = b.v.lengthSq() + b.w.lengthSq() * b.R * 0.4;
  b.quieto = b.toca && e < 1.6 ? b.quieto + dt : Math.max(0, b.quieto - dt);
  if (b.quieto > 0.6 || (b.t > 26 && !b.moj)) {
    b.fijo = true;
    b.S = null;
    const r = REC.tr.get(b.me);
    if (r) r.quieto = true;
  }
  colocar(b);
}
/* en el agua: golpe, flota un rato segun lo liviano y lo hueco que sea, y se hunde */
function mojar(b, dt) {
  const y = olaY(b.p.x, b.p.z);
  if (!b.moj) {
    b.moj = 0.001;
    b.flota = b.fijoG ? 0 : clamp(16 / (0.8 + b.m), 1.5, 14) * (0.6 + Math.random() * 0.8);
    const s = clamp(Math.abs(b.v.y) * (0.3 + b.m * 0.05) * 0.05, 0.12, 2.2);
    if (b.nuc && b.K && b.caia && !b.exploto) {
      b.exploto = true;
      splash(b.p, 3, t1.copy(b.v).multiplyScalar(0.15));
      ev('agua', b.p.clone(), 2.2);
    } else {
      splash(_c5.copy(b.p).setY(0.3).clone(), s, null, 0.6);
      if (s > 0.3) ev('agua', b.p.clone(), s * 0.7);
    }
    b.fuego = Math.min(b.fuego, 0.6);
  }
  b.moj += dt;
  const hu = clamp((y - b.p.y + 0.5) / 1.2, 0, 1),
    em = b.moj < b.flota ? 2.3 : 0.75;
  b.v.y += GRAV * em * hu * dt;
  b.v.multiplyScalar(Math.exp(-dt * (0.3 + 2.8 * hu)));
  b.w.multiplyScalar(Math.exp(-dt * (0.3 + 1.8 * hu)));
  /* se acuesta sobre la ola */
  _c1.copy(b.pts[0]).applyQuaternion(b.q).normalize();
  b.w.addScaledVector(_c2.set(-_c1.z, 0, _c1.x), _c1.y * hu * dt * 1.6);
  if (b.moj > b.flota && Math.random() < dt * 8)
    emit(5, b.p.x + rnd(), y + 0.1, b.p.z + rnd(), rnd(), 1.6, rnd(), 0.5, 0.4);
  if (b.p.y < -11) {
    const r = REC.tr.get(b.me);
    quitarResto(b);
    if (r) r.quieto = false;
  }
}
let fueT = 0;
function stepRestos(dt) {
  if (!RST.l.length) return;
  dt = Math.min(dt, 1 / 30);
  for (const b of RST.l.slice()) if (!b.fin) moverResto(b, dt);
  RST.l = RST.l.filter((b) => !b.fin);
  /* fuego y humo de lo que arde; las brasas de los bordes se apagan de a poco */
  fueT += dt;
  const paso = fueT > 0.033;
  if (paso) fueT = 0;
  const vm = new Set();
  let ard = 0;
  for (const b of RST.l) {
    const m = b.mat;
    if (m && !vm.has(m)) {
      vm.add(m);
      const u = m.userData.dm;
      if (u) u.uEmb.value = Math.max(0, u.uEmb.value - dt * 0.1);
    }
    b.fuego -= dt;
    b.humo -= dt;
    if (!paso || b.humo < 0 || ard > 9) continue;
    const mov = b.v.length() > 12 && !b.fijo;
    if (b.fuego > 0) {
      ard++;
      const s = clamp(0.5 + b.R * 0.24, 0.5, 1.5) * clamp(b.fuego / 3, 0.35, 1);
      if (Math.random() < (mov ? 0.9 : 0.55)) emit(1, b.p.x + rnd(b.R * 0.4), b.p.y + 0.3, b.p.z + rnd(b.R * 0.4), b.v.x * 0.35 + rnd(1.5), b.v.y * 0.35 + 2.4 + Math.random() * 3, b.v.z * 0.35 + rnd(1.5), 0.45 + Math.random() * 0.4, s); // prettier-ignore
      if (Math.random() < (mov ? 0.8 : 0.28)) emit(0, b.p.x, b.p.y + 0.8, b.p.z, b.v.x * 0.12 + rnd(1.2), 2.6 + Math.random() * 2, b.v.z * 0.12 + rnd(1.2), mov ? 2.4 : 4.5, s * 1.25); // prettier-ignore
    } else if (Math.random() < (mov ? 0.6 : 0.07)) emit(0, b.p.x, b.p.y + 0.4, b.p.z, b.v.x * 0.1, 1.8, b.v.z * 0.1, 3, 0.7); // prettier-ignore
  }
  /* la camara y el sonido siguen al pedazo principal */
  if (P.dead && P.roto && !P.ej) {
    while (P.roto.sigue) P.roto = P.roto.sigue;
    if (!P.roto.fin) P.pos.copy(P.roto.p);
  }
}
function limpiarRestos() {
  for (const b of RST.l) quitarResto(b);
  RST.l.length = 0;
  P.roto = null;
}
/* mira los restos de cerca, girando despacio, sin meterse en un edificio ni en el piso */
const CRE = { az: 0, h: 0, d: 0 };
function camaraRestos(dt) {
  const b = P.roto,
    v = b.v.length();
  if (P.deadT < dt * 1.5) {
    CRE.az = Math.atan2(camera.position.x - P.pos.x, camera.position.z - P.pos.z);
    CRE.mira = P.pos.clone();
    CRE.d = 26;
    CRE.h = 9;
  }
  CRE.az += dt * 0.13;
  CRE.d = damp(CRE.d, clamp(24 + v * 0.16, 24, 44), 1.2, dt);
  let h = CRE.h;
  for (let k = 0; k < 5; k++) {
    t1.set(Math.sin(CRE.az) * CRE.d, h, Math.cos(CRE.az) * CRE.d).add(P.pos);
    t1.y = Math.max(t1.y, pisoCam(t1.x, t1.z, 4));
    if (!hitBuilding(t1.x, t1.y, t1.z, 2.5)) break;
    h += 9;
  }
  CRE.h = damp(CRE.h, h > CRE.h ? h : 9 + Math.min(P.deadT, 5) * 1.1, 1.6, dt);
  camera.position.lerp(t1, 1 - Math.exp(-(v > 30 ? 5 : 2.6) * dt));
  camera.position.y = Math.max(camera.position.y, pisoCam(camera.position.x, camera.position.z, 2.5));
  CRE.mira.lerp(P.pos, 1 - Math.exp(-6 * dt));
  camera.up.copy(AXU);
  camera.lookAt(CRE.mira);
  if (SET.shake) {
    const s = camS.sh * 0.018;
    q1.setFromEuler(new THREE.Euler(R1() * s, R1() * s, R1() * s));
    camera.quaternion.multiply(q1);
  }
  camera.fov = damp(camera.fov, 52, 1.6, dt);
  camera.updateProjectionMatrix();
}
