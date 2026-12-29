/* --- Lectura de la grabacion en un instante --- */
function at(r, t, p, q, po) {
  const k = r.k,
    n = r.n,
    L = k.length / n;
  if (!L || t < k[0] - 0.06 || t > k[(L - 1) * n] + 0.06) return false;
  let i = clamp(r.i, 0, L - 1);
  if (k[i * n] > t) {
    let a = 0,
      b = i;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      k[m * n] <= t ? (a = m) : (b = m - 1);
    }
    i = a;
  }
  while (i < L - 1 && k[(i + 1) * n] <= t) i++;
  r.i = i;
  const a = i * n,
    b = Math.min(L - 1, i + 1) * n,
    dt = k[b] - k[a];
  if (!k[a + 8] || dt > 0.3) return dt > 0.3 ? t - k[a] < 0.05 && !!k[a + 8] : false;
  let f = dt > 1e-4 ? clamp((t - k[a]) / dt, 0, 1) : 0;
  if (
    Math.abs(k[b + 1] - k[a + 1]) + Math.abs(k[b + 2] - k[a + 2]) + Math.abs(k[b + 3] - k[a + 3]) >
    900 * Math.max(dt, 0.03) + 6
  )
    f = 0;
  if (p) p.set(lerp(k[a + 1], k[b + 1], f), lerp(k[a + 2], k[b + 2], f), lerp(k[a + 3], k[b + 3], f));
  if (q) {
    q.set(k[a + 4], k[a + 5], k[a + 6], k[a + 7]);
    if (f) q.slerp(_q9.set(k[b + 4], k[b + 5], k[b + 6], k[b + 7]), f);
  }
  if (po) for (let j = 9; j < n; j++) po[j - 9] = lerp(k[a + j], k[b + j], f);
  return true;
}
const _q9 = new THREE.Quaternion(),
  PV = new Float32Array(14),
  POR = { ab: [0, 0], pow: [0, 0] };
const poObj = (v) => {
  POR.sw = v[0];
  POR.n = v[1];
  POR.flap = v[2];
  POR.de = v[3];
  POR.da = v[4];
  POR.dr = v[5];
  POR.brk = v[6];
  POR.gear = v[7];
  POR.ab[0] = v[8];
  POR.ab[1] = v[9];
  POR.pow[0] = v[10];
  POR.pow[1] = v[11];
  POR.h = v[12];
  return POR;
};
function pxAt(t) {
  const a = REC.px;
  let lo = 0,
    hi = a.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    a[m].t <= t ? (lo = m) : (hi = m - 1);
  }
  return [a[lo], a[Math.min(a.length - 1, lo + 1)]];
}
function jTo(t) {
  const J = REC.J;
  while (REP.ji > 0 && J[REP.ji - 1].t > t) J[--REP.ji].u();
  while (REP.ji < J.length && J[REP.ji].t <= t) J[REP.ji++].r();
}
const lowT = (a, t) => {
  let lo = 0,
    hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    a[m].t <= t ? (lo = m + 1) : (hi = m);
  }
  return lo;
};
/* coloca todo el mundo tal como estaba en t */
function pose(t) {
  T = t;
  U.uT.value = t;
  jTo(t);
  REP.snd.length = 0;
  for (const r of REC.tr.values()) {
    const o = r.o,
      v = at(r, t, _rp, _rq, r.n > 9 ? PV : null);
    o.visible = v;
    r.v = v;
    if (!v) continue;
    if (r.mx) {
      o.matrix.compose(_rp, _rq, _r1);
      o.matrixWorldNeedsUpdate = true;
    } else {
      o.position.copy(_rp);
      o.quaternion.copy(_rq);
    }
    o.updateMatrixWorld(true);
    if (r.kind === 'yo') {
      if (P.pos !== r.pos) r.pos = P.pos;
      P.pos.copy(_rp);
      P.q.copy(_rq);
      r.pv = PV.slice();
    } else if (r.kind === 'e') {
      r.m.dm.uJI.value.copy(r.m.body.matrixWorld).invert();
      r.m.pl.forEach((q) => {
        q.material.uniforms.p.value = 0.05 + PV[13];
        q.scale.z = 1.6 + PV[13] * 4.4;
      });
    } else if (r.kind === 'w') poseJet(r.m, poObj(PV));
    if (r.kind === 'arma' || r.kind === 'e' || r.kind === 'w' || r.kind === 'linea') {
      r.pos = o.position;
      REP.snd.push(r);
    }
  }
  const [a, b] = pxAt(t),
    f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0,
    L = (i) => lerp(a[i], b[i], f),
    F = P.fd,
    y = REC.tr.get(G.pj.grp);
  P.dead = !!a[20] || !y || !y.v;
  P.g = L(1);
  P.thr = L(2);
  F.M = L(3);
  F.kias = L(4);
  F.buf = L(5);
  P.pow = L(6);
  P.ab = L(7);
  P.alt = L(8);
  P.vel.set(L(9), L(10), L(11));
  P.gnd = !!a[13];
  P.msl = a[14];
  P.sto = { bomb: a[15], gbu: a[16], roc: a[17], tank: a[18] };
  P.firing = a[21] ? T + 1 : 0;
  P.spd = L(29);
  DES.rub.count = Math.min(a[22], RUBN);
  DES.sc.count = Math.min(a[23], SCN);
  const K = G.pj;
  K.dm.uHN.value = Math.min(14, a[19]);
  for (let i = 0; i < 2; i++) {
    K.wsk[i].userData.u.uCut.value.x = a[24 + i];
    K.fsk[i].userData.u.uCut.value.y = a[26 + i];
    K.rdl[i].visible = a[24 + i] > 50;
    K.fdec[i].visible = K.rgv[i].visible = a[26 + i] > 50;
  }
  if (G.chute && a[28]) {
    const c = clamp((a[28] - 0.12) / 0.88, 0, 1);
    G.chute.can.scale.set(a[28], 0.4 + c * 0.6, a[28]);
  }
  if (y && y.v) {
    const v = y.pv;
    P.sweep = v[0];
    F.flap = v[2];
    F.de = v[3];
    F.da = v[4];
    F.dr = v[5];
    P.brake = v[6];
    P.gear = v[7];
    F.ab = [v[8], v[9]];
    F.pow = [v[10], v[11]];
    const vs = K.grp.visible;
    jetFx(0);
    K.grp.visible = vs;
  }
  /* balas y restos: trayectoria exacta en forma cerrada */ let n = 0;
  const kd = 0.34;
  for (const s of REC.bl) {
    if (s.t0 > t || s.t1 < t || n >= BMAX) continue;
    const u = t - s.t0,
      e = Math.exp(-kd * u),
      vt = -GRAV / kd;
    _rv.set(s.v.x * e, (s.v.y - vt) * e + vt, s.v.z * e);
    const g = (1 - e) / kd;
    _rp.set(s.p.x + s.v.x * g, s.p.y + (s.v.y - vt) * g + vt * u, s.p.z + s.v.z * g);
    lookQ(_rq, _rv, AXU);
    _rm.makeRotationFromQuaternion(_rq);
    _rm.setPosition(_rp);
    bm.setMatrixAt(n++, _rm);
  }
  bm.count = n;
  bm.instanceMatrix.needsUpdate = true;
  n = 0;
  for (const s of REC.db) {
    if (s.t0 > t || s.t1 < t || n >= 64) continue;
    const u = t - s.t0,
      e = Math.exp(-0.25 * u),
      vt = -60,
      g = (1 - e) / 0.25;
    _rp.set(s.p.x + s.v.x * g, s.p.y + (s.v.y - vt) * g + vt * u, s.p.z + s.v.z * g);
    _rq.setFromAxisAngle(s.a, s.r + s.w * u);
    _rm.compose(_rp, _rq, _rv.setScalar(s.s));
    dbm.setMatrixAt(n++, _rm);
  }
  dbm.count = n;
  dbm.instanceMatrix.needsUpdate = true;
  poseCascotes(t);
  poseAutos(t);
}
function fxPush(a, b) {
  const E_ = REC.em;
  for (let i = lowT(E_, a); i < E_.length && E_[i].t <= b; i++) {
    const q = E_[i].a;
    for (let k = 0; k < q.length; k++) FX.q.push(q[k]);
  }
}
function fxClear() {
  if (!FX.on || !FX.a) return;
  FX.q.length = 0;
  const c = R3.getClearAlpha(),
    old = R3.getClearColor(new THREE.Color());
  R3.setClearColor(0, 0);
  for (const r of [FX.a, FX.b]) {
    R3.setRenderTarget(r);
    R3.clear(true, false, false);
  }
  R3.setClearColor(old, c);
}
/* salta a un instante y rehace el humo que habia en el aire */
function seek(t) {
  t = clamp(t, REP.a, REP.b);
  fxClear();
  const n = 22,
    w = 6.6;
  for (let i = 0; i < n; i++) {
    const a = t - w + (w * i) / n,
      b = a + w / n;
    stepFX(w / n);
    fxPush(a, b);
    let g = 9;
    while (FX.q.length && g--) stepFX(0);
  }
  REP.t = t;
  REP.si = lowT(REC.ev, t);
  REP.k = null;
  havePrev = false;
  G.rst = 1;
  pose(t);
}
