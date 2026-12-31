/* ===== El resto del mundo que se rompe: crateres, arboles, autos y autopistas ===== */

/* --- crateres: el suelo no tiene detalle para hundirse, asi que se le hace un agujero y abajo se pone un cuenco ---
   Un mapa visto desde arriba, centrado en la camara, dice donde esta agujereado (igual que el mapa de espuma) */
const CRA = { l: [], max: 180, me: null, rt: null, sc: null, mk: null, L: 0, x: 0, z: 0, nv: -1 };
function initCrateres() {
  const R = [
      [0, -0.4],
      [0.3, -0.37],
      [0.58, -0.25],
      [0.82, -0.08],
      [0.97, 0.05],
      [1.1, 0.07],
      [1.42, -0.005],
    ],
    N = 26,
    p = [],
    c = [],
    ix = [];
  R.forEach(([r, y], i) => {
    for (let k = 0; k < N; k++) {
      const a = (k / N) * 6.2832,
        j = i ? 1 + (azarB(k * 7 + i * 31) - 0.5) * 0.16 : 1;
      p.push(Math.cos(a) * r * j, y + (i > 1 ? (azarB(k * 3 + i * 17) - 0.5) * 0.06 : 0), Math.sin(a) * r * j);
      const s = (i < 2 ? 0.3 : i < 4 ? 0.62 : 1) * (0.75 + azarB(k * 11 + i * 5) * 0.5);
      c.push(0.2 * s, 0.155 * s, 0.11 * s);
      if (i < R.length - 1) {
        const q = i * N + k,
          w = i * N + ((k + 1) % N);
        ix.push(q, w, q + N, w, w + N, q + N);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  CRA.me = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    CRA.max,
  );
  CRA.me.count = 0;
  CRA.me.frustumCulled = false;
  CRA.me.receiveShadow = true;
  scene.add(CRA.me);
  const d = new THREE.CircleGeometry(1, 24);
  CRA.mk = new THREE.InstancedMesh(
    d,
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: 'void main(){gl_Position=vec4((instanceMatrix*vec4(position,1.)).xy,0.,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    }),
    CRA.max,
  );
  CRA.mk.frustumCulled = false;
  CRA.sc = new THREE.Scene();
  CRA.sc.add(CRA.mk);
  CRA.rt = new THREE.WebGLRenderTarget(1024, 1024, { ...HF, type: THREE.UnsignedByteType });
}
function crater(x, z, r) {
  if (coastDist(x, z) < 5) return;
  for (const c of CRA.l) if (Math.hypot(c.x - x, c.z - z) < (c.r + r) * 0.4 && c.r >= r * 0.8) return;
  if (CRA.l.length >= CRA.max) CRA.l.shift();
  CRA.l.push({ x, z, r, a: Math.random() * 6.28, t: T });
  CRA.nv = -1;
  for (let i = -Math.ceil(r / 2); i <= Math.ceil(r / 2); i++)
    for (let j = -Math.ceil(r / 2); j <= Math.ceil(r / 2); j++) {
      const d = Math.hypot(i * 2, j * 2) / r;
      if (d < 1) MONT.set(mk_(x + i * 2, z + j * 2), -r * 0.4 * (1 - d * d));
    }
}
function stepCrateres() {
  const u = U.uCrP.value;
  let n = 0;
  if (!CRA.l.length) {
    CRA.me.count = 0;
    u.w = 0;
    return;
  }
  const c = camera.position,
    L = c.y < 160 ? 1500 : c.y < 700 ? 3000 : 6000;
  for (const q of CRA.l) if (q.t <= T) n++;
  if (n === CRA.nv && L === CRA.L && Math.max(Math.abs(c.x - CRA.x), Math.abs(c.z - CRA.z)) < L * 0.2) return;
  CRA.nv = n;
  CRA.L = L;
  CRA.x = c.x;
  CRA.z = c.z;
  let k = 0;
  for (const q of CRA.l) {
    if (q.t > T) continue;
    dzM.compose(dzV.set(q.x, landH(q.x, q.z) + 0.3, q.z), dzQ.setFromAxisAngle(AXU, q.a), dzW.set(q.r, q.r, q.r));
    CRA.me.setMatrixAt(k, dzM);
    const e = ((q.r * 0.93) / L) * 2;
    dzM.makeScale(e, e, 1);
    dzM.setPosition(((q.x - c.x) / L) * 2, ((q.z - c.z) / L) * 2, 0);
    CRA.mk.setMatrixAt(k++, dzM);
  }
  CRA.me.count = CRA.mk.count = k;
  CRA.me.instanceMatrix.needsUpdate = CRA.mk.instanceMatrix.needsUpdate = true;
  R3.setRenderTarget(CRA.rt);
  R3.setClearColor(0, 0);
  R3.clear();
  R3.render(CRA.sc, fsCam);
  U.uCrT.value = CRA.rt.texture;
  u.set(c.x, c.z, 1 / L, k ? 1 : 0);
}

/* --- arboles que se quiebran por la base y caen para el lado contrario a la explosion --- */
const ARB = { l: [], max: 150, me: null, act: 0 };
function initArboles() {
  const { g, t } = G.arb,
    m = new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide });
  m.userData.u = { tL: { value: t } };
  patch(
    m,
    'arbolC',
    'attribute float aK;varying vec2 vU;varying float vA;',
    { begin_vertex: 'vec3 transformed=position;vU=uv;vA=aK;' },
    'uniform sampler2D tL;varying vec2 vU;varying float vA;',
    {
      map_fragment:
        'vec4 L=texture2D(tL,vU);if(vA>.5){if(L.a<.42)discard;diffuseColor.rgb=vec3(.35+L.r*1.1);}else diffuseColor.rgb=vec3(.9,.65,.45);',
    },
  );
  ARB.me = new THREE.InstancedMesh(g, m, ARB.max);
  ARB.me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ARB.max * 3).fill(0.3), 3);
  ARB.me.count = 0;
  ARB.me.frustumCulled = false;
  ARB.me.castShadow = ARB.me.receiveShadow = true;
  scene.add(ARB.me);
}
function caeArbol(x, y, z, s, col, p) {
  const dx = x - p.x,
    dz = z - p.z,
    d = Math.hypot(dx, dz) || 1;
  if (ARB.l.length >= ARB.max) ARB.l.shift();
  ARB.l.push({
    x,
    y,
    z,
    s,
    dx: dx / d,
    dz: dz / d,
    r: Math.random() * 6.28,
    t: T + rnd(0, 0.25),
    c: col,
    k: rnd(1.5, 2.3),
  });
  ARB.act = T + 6;
}
function stepArboles() {
  if (!ARB.l.length && !ARB.me.count) return;
  if (T > ARB.act && !REP.on && ARB.me.count === ARB.l.length) return;
  let n = 0;
  for (const a of ARB.l) {
    const t = T - a.t;
    if (t < 0) continue;
    /* pendulo invertido: arranca lento y cae rapido, con un rebote corto */
    const e = 0.05 * Math.cosh(a.k * t),
      an = e < 1.42 ? e : 1.42 - 0.1 * Math.exp(-3 * (t - Math.acosh(28.4) / a.k)) * Math.abs(Math.sin(9 * (t - Math.acosh(28.4) / a.k))); // prettier-ignore
    dzQ.setFromAxisAngle(dzV.set(a.dz, 0, -a.dx), an);
    dzQ.multiply(_cq.setFromAxisAngle(AXU, a.r));
    dzV.set(0, 1.42 * a.s, 0).applyQuaternion(dzQ);
    dzV.x += a.x;
    dzV.y += a.y + 0.15 * a.s;
    dzV.z += a.z;
    dzM.compose(dzV, dzQ, dzW.set(a.s, a.s, a.s));
    ARB.me.setMatrixAt(n, dzM);
    ARB.me.setColorAt(n++, dzC.setRGB(...a.c));
  }
  ARB.me.count = n;
  ARB.me.instanceMatrix.needsUpdate = ARB.me.instanceColor.needsUpdate = true;
}

/* --- autos que vuelan, dan tumbos y quedan volcados --- */
const AUT = { l: [], max: 160, me: [], seg: [], act: 0 };
function initAutos() {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  m.userData.u = { uVeh: { value: VEH.tx } };
  /* golpeado y tiznado: la chapa pierde brillo */
  patch(m, 'autosRotos', VEH_V, { begin_vertex: 'vec3 transformed=position;' + VEH_V1 }, VEH_F, {
    map_fragment: VEH_F1('vColor'),
    roughnessmap_fragment: VEH_R.replace('?.3:', '?.55:'),
    metalnessmap_fragment: VEH_M,
  });
  TIPOS.forEach((n, t) => {
    const M = VEH.m[n],
      me = new THREE.InstancedMesh(M.g, m, AUT.max);
    me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(AUT.max * 3).fill(0.5), 3);
    me.count = 0;
    me.visible = t === 0;
    me.frustumCulled = false;
    me.castShadow = me.receiveShadow = true;
    /* del modelo (mira a -z, apoyado) al cuerpo suelto (mira a +x, centrado) */
    me.userData.b = new THREE.Matrix4()
      .makeRotationY(-Math.PI / 2)
      .scale(V3(AE, AE, AE))
      .multiply(new THREE.Matrix4().makeTranslation(0, -M.hi[1] / 2, 0));
    scene.add(me);
    AUT.me.push(me);
  });
}
const medidaAuto = (t) => {
  const M = VEH.m[TIPOS[t]];
  return V3((M.hi[2] - M.lo[2]) * AE, M.hi[1] * AE, (M.hi[0] - M.lo[0]) * AE);
};
function ponerAutos(L) {
  for (const m of AUT.me) m.count = 0;
  for (const [p, q, tp, c] of L) {
    const m = AUT.me[tp];
    if (m.count >= AUT.max) continue;
    m.setMatrixAt(m.count, dzM.compose(p, q, dzW.set(1, 1, 1)).multiply(m.userData.b));
    m.setColorAt(m.count++, dzC.setRGB(...c));
  }
  for (const m of AUT.me) {
    m.visible = m.count > 0;
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
}
function vuelaAuto(x, y, z, dir, tp, col, v) {
  const c = {
    p: V3(x, y, z),
    v,
    s: medidaAuto(tp),
    tp,
    q: new THREE.Quaternion().setFromAxisAngle(AXU, -dir),
    e: V3(rnd(), rnd(0.25), rnd()).normalize(),
    w: rnd(tp === 8 ? 2 : 6),
    a: 0,
    c: col,
    n: 0,
    fijo: false,
  };
  if (AUT.l.length >= AUT.max) {
    const i = AUT.l.findIndex((o) => o.fijo);
    AUT.l.splice(Math.max(0, i), 1);
  }
  AUT.l.push(c);
  tramoAuto(c);
}
function tramoAuto(c) {
  if (c.g) c.g.t1 = T;
  c.g = recLive()
    ? { t0: T, t1: Infinity, p: c.p.clone(), v: c.v.clone(), s: c.s, q: c.q.clone(), e: c.e, w: c.w, a: c.a, c: c.c, f: c.fijo, tp: c.tp } // prettier-ignore
    : null;
  if (c.g) AUT.seg.push(c.g);
}
function stepAutos(dt) {
  const g = GC();
  let mueve = AUT.n !== AUT.l.length;
  for (let i = AUT.l.length - 1; i >= 0; i--) {
    const c = AUT.l[i];
    if (c.fijo) continue;
    mueve = true;
    c.p.addScaledVector(c.v, dt);
    c.p.y -= g * dt * dt * 0.5;
    c.v.y -= g * dt;
    c.a += c.w * dt;
    const f = pisoDe(c.p.x, c.p.z) + c.s.y * 0.5;
    if (c.p.y > f) continue;
    if (f < -5) {
      if (c.p.y > 0) continue;
      splash(c.p, 0.6);
      ev('agua', c.p.clone(), 1);
      if (c.g) c.g.t1 = T;
      AUT.l.splice(i, 1);
      continue;
    }
    c.p.y = f;
    c.n++;
    if (c.n < 3) ev('choque', c.p.clone());
    if (Math.abs(c.v.y) < 3 || c.n > 4) {
      /* termina sobre las ruedas, de costado o patas arriba */
      dzQ.setFromAxisAngle(c.e, c.a).multiply(c.q);
      dzV.set(0, 1, 0).applyQuaternion(dzQ);
      const cara = [V3(0, 1, 0), V3(0, -1, 0), V3(0, 0, 1), V3(0, 0, -1)].sort(
          (a, b) => b.applyQuaternion(dzQ).y - a.applyQuaternion(dzQ).y,
        )[0],
        k = _cq.setFromUnitVectors(cara.normalize(), AXU);
      c.q.copy(k.multiply(dzQ));
      c.a = c.w = 0;
      c.v.set(0, 0, 0);
      if (Math.abs(dzV.y) < 0.6) c.p.y += (c.s.z - c.s.y) * 0.5;
      c.fijo = true;
      if (Math.random() < 0.45) blaze(c.p.clone(), 0.45, rnd(18, 40));
      tramoAuto(c);
      continue;
    }
    c.v.y *= -0.3;
    c.v.x *= 0.55;
    c.v.z *= 0.55;
    c.w *= 0.6;
    tramoAuto(c);
    dust(c.p.x, c.p.y, c.p.z, 1.5, 2);
  }
  if (!mueve) return;
  AUT.n = AUT.l.length;
  ponerAutos(AUT.l.map((c) => [c.p, new THREE.Quaternion().setFromAxisAngle(c.e, c.a).multiply(c.q), c.tp, c.c]));
}
function poseAutos(t) {
  const g = GC(),
    L = [];
  for (const s of AUT.seg) {
    if (s.t0 > t || s.t1 < t) continue;
    const u = t - s.t0;
    L.push([
      V3(s.p.x + s.v.x * u, s.p.y + s.v.y * u - (s.f ? 0 : g * u * u * 0.5), s.p.z + s.v.z * u),
      new THREE.Quaternion().setFromAxisAngle(s.e, s.a + s.w * u).multiply(s.q),
      s.tp,
      s.c,
    ]);
  }
  ponerAutos(L);
  AUT.n = -1;
}

/* --- autopistas: tramos entre pilares. Si un pilar cae, se vienen abajo los dos tramos que sostenia --- */
const HWB = { tr: [], pi: [] };
function golpeAutopista(p, rc) {
  for (const w of HWB.pi)
    if (!w.roto && Math.hypot(p.x - w.x, p.z - w.z) < rc * 0.75 + 1 && p.y < w.y + w.h + rc) romperPilar(w, p);
  for (const s of HWB.tr) {
    if (s.v || Math.abs(p.y - s.y) > rc + 2 || Math.hypot(p.x - s.x, p.z - s.z) > s.L / 2 + 9 + rc) continue;
    const u = Math.abs((p.x - s.x) * s.dx + (p.z - s.z) * s.dz) - s.L / 2,
      w = Math.abs(-(p.x - s.x) * s.dz + (p.z - s.z) * s.dx) - 9;
    if (Math.hypot(Math.max(0, u), Math.max(0, w), p.y - s.y) < rc) {
      const v = volumenTramo(s);
      if (v) romper(v, p, rc, 1);
    }
  }
}
function romperPilar(w, p) {
  w.roto = true;
  const ver = (k) => {
    dzM.makeScale(k, k ? w.h : 0, k);
    dzM.setPosition(w.x, w.y + w.h / 2 - 0.5, w.z);
    w.im.setMatrixAt(w.i, dzM);
    w.im.instanceMatrix.needsUpdate = true;
  };
  ver(0);
  jot(
    () => ver(1),
    () => ver(0),
  );
  w.ver = ver;
  for (let k = 0; k < 9; k++)
    cascote(V3(w.x + rnd(1), w.y + (k / 9) * w.h, w.z + rnd(1)), V3((w.x - p.x) * 0.8 + rnd(5), rnd(1, 7), (w.z - p.z) * 0.8 + rnd(5)), rnd(0.7, 1.5), [0.5, 0.48, 0.44]); // prettier-ignore
  dust(w.x, w.y + 2, w.z, 3, 6);
  for (const s of w.tr) {
    const v = s.v || volumenTramo(s);
    if (!v || !v.vivos) continue;
    v.pisa = [];
    revisarLuego(v);
  }
}
function volumenTramo(s) {
  if (s.v) return s.v;
  if (BLQ.v.size >= BLQ.max + 40) return null;
  const n = [10, 2, clamp(Math.round(s.L / 2.2), 3, 40)],
    v = nuevoVolumen(
      s.id,
      [18, 1.8, s.L + 0.6, 0.5],
      [120, 118, 112, 10],
      n,
      s.x,
      s.y - 0.9,
      s.z,
      Math.atan2(-s.dx, s.dz),
    );
  v.o.fill(1);
  v.vivos = v.ini = v.o.length;
  v.col = new Int32Array(v.o.length);
  v.pisa = [];
  for (let a = 0; a < v.o.length; a++) {
    const x = a % n[0],
      z = ((a / n[0]) | 0) % n[2],
      y = (a / (n[0] * n[2])) | 0;
    v.col[a] = !x || x === n[0] - 1 ? 0xaaa59a : y ? 0x4a4a4c : 0x8f8a80;
    if (!z || z === n[2] - 1) v.pisa.push(a);
  }
  s.v = v;
  BLQ.v.set(s.id, v);
  const ver = (on) => {
    const at = G.hwAt;
    for (const [a, m] of s.r) {
      for (let i = a; i < a + m; i++) at.array[i * 3 + 1] += on ? 900 : -900;
      tramoAt(at, a * 3, m * 3);
    }
  };
  ver(false);
  jot(
    () => ver(true),
    () => ver(false),
  );
  s.ver = ver;
  mostrar(s.id, datosVol(v));
  /* los autos que venian por ahi no siguen de largo por el aire */
  for (const c of G.carL || []) {
    if (Math.hypot(c.cx - s.x, c.cz - s.z) > c.R + s.L) continue;
    const a = c.a.array,
      b = c.b.array;
    for (let i = 0; i < a.length / 4; i++) {
      const q = i * 4;
      if (b[q] < landH(s.x, s.z) + 3) continue;
      const dx = a[q + 2] - a[q],
        dz = a[q + 3] - a[q + 1],
        l = clamp(((s.x - a[q]) * dx + (s.z - a[q + 1]) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(a[q] + dx * l - s.x, a[q + 1] + dz * l - s.z) < 12) quitarAuto(c, i, V3(rnd(3), 2, rnd(3)));
    }
  }
  return v;
}
/* saca un auto del transito y lo convierte en un cuerpo suelto */
function quitarAuto(c, i, vel) {
  const q = i * 4,
    a = c.a.array,
    b = c.b.array,
    K = c.c.array;
  if (b[q] < -50) return;
  const k = (((b[q + 1] + T * b[q + 2]) % 1) + 1) % 1,
    dx = a[q + 2] - a[q],
    dz = a[q + 3] - a[q + 1],
    l = Math.hypot(dx, dz) || 1,
    x = a[q] + dx * k - (dz / l) * b[q + 3],
    z = a[q + 1] + dz * k + (dx / l) * b[q + 3],
    y = b[q],
    b0 = b.slice(q, q + 4),
    tp = c.t[i];
  DES.car.push([c, i, b0, K.slice(q, q + 4)]);
  b[q] = -80;
  jA(c.b, q, b0);
  c.b.needsUpdate = true;
  vel.x += (dx / l) * l * b0[2] * 0.6;
  vel.z += (dz / l) * l * b0[2] * 0.6;
  const s = (v) => Math.pow(v / 255, 2.2);
  vuelaAuto(x, y + 0.6, z, Math.atan2(dz, dx), tp, [s(K[q]), s(K[q + 1]), s(K[q + 2])], vel);
}
function initAutopistas() {
  const H = G.hw;
  G.hwAt = H.at;
  let id = 0;
  for (const h of H.h) {
    for (let i = 0; i + 2 < h.p.length; i += 2) {
      const a = h.p[i],
        b = h.p[i + 2],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        s = {
          id: 'autopista' + id++,
          x: (a[0] + b[0]) / 2,
          z: (a[1] + b[1]) / 2,
          y: (h.y[i] + h.y[i + 2]) / 2,
          L,
          dx: (b[0] - a[0]) / L,
          dz: (b[1] - a[1]) / L,
          r: [[h.s + i * 48, 96]],
          v: null,
        };
      if (h.y[i] - landH(...a) < 2.5 && h.y[i + 2] - landH(...b) < 2.5) continue; // rampa apoyada en el piso
      HWB.tr.push(s);
      for (const q of [a, b]) {
        const pl = HWB.pi.find((o) => Math.hypot(o.x - q[0], o.z - q[1]) < 0.5);
        if (pl) pl.tr.push(s);
        else if (H.pil.has(q[0] + ',' + q[1])) {
          const [k, y, hh] = H.pil.get(q[0] + ',' + q[1]);
          HWB.pi.push({ x: q[0], z: q[1], y, h: hh, i: k, im: H.im, tr: [s], roto: false });
        }
      }
    }
  }
}

/* --- pasada rasante: el aire del avion levanta polvo y hojas, y el estampido sonico revienta vidrios --- */
function estampido() {
  if (P.alt > 130 || coastDist(P.pos.x, P.pos.z) < 5) return;
  let n = 0;
  nearB(P.pos.x, P.pos.z, 60, (i) => {
    const o = i * 4;
    if (n > 26 || CITY.D[o + 1] < 6 || Math.random() < 0.5) return;
    n++;
    const y = CITY.P[o + 1] + rnd(0.2, 0.95) * CITY.D[o + 1],
      a = CITY.P[o + 3] + ((Math.random() * 4) | 0) * 1.5708,
      w = (Math.max(CITY.D[o], CITY.D[o + 2]) / 2) * 0.9;
    for (let k = 0; k < 5; k++)
      emit(2, CITY.P[o] + Math.cos(a) * w, y, CITY.P[o + 2] + Math.sin(a) * w, Math.cos(a) * 6 + rnd(4), rnd(1, 5), Math.sin(a) * 6 + rnd(4), 1.2, 0.18); // prettier-ignore
    if (n < 5) ev('roto', V3(CITY.P[o], y, CITY.P[o + 2]), 0.4);
  });
}
function limpiarEntorno() {
  CRA.l.length = ARB.l.length = AUT.l.length = AUT.seg.length = 0;
  CRA.nv = -1;
  U.uCrP.value.w = 0;
  CRA.me.count = ARB.me.count = AUT.me.count = 0;
  for (const s of HWB.tr) {
    if (s.v) s.ver(true);
    s.v = null;
  }
  for (const w of HWB.pi) {
    if (w.roto) w.ver(1);
    w.roto = false;
  }
}
