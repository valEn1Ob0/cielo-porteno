/* --- Director: elige planos a partir de lo que paso --- */
const clr = (v) => {
  for (let i = 0; i < 14; i++) {
    const g = pisoCam(v.x, v.z, 2.4);
    if (v.y < g) v.y = g;
    if (v.y > 195 || !hitBuilding(v.x, v.y, v.z, 1.6)) break;
    v.y += 7;
  }
  return v;
};
const blk = (a, b, f1 = 0.82) => {
  let n = 0;
  for (let i = 1; i < 14; i++) {
    _rw.lerpVectors(a, b, (i / 14) * f1);
    if (_rw.y < 195 && (hitBuilding(_rw.x, _rw.y, _rw.z, 0.4) || _rw.y < groundH(_rw.x, _rw.z))) n++;
  }
  return n;
};
const me = () => REC.tr.get(G.pj.grp);
function moments(t0, t1) {
  const M = [];
  for (const e of REC.ev) {
    if (e.t < t0 || e.t > t1 || !e.c) continue;
    let w = 0;
    if (e.k === 'boom' && e.s >= 0.5) w = 1 + e.s;
    else if (e.k === 'derrumbe') w = 1.6 + e.s;
    else if (e.k === 'goma' || e.k === 'cable' || e.k === 'cat') w = 1.6;
    else if (e.k === 'golpazo' || e.k === 'eyec') w = 2.2;
    if (!w) continue;
    let vic = null,
      own = false;
    for (const r of REC.tr.values()) {
      if ((r.kind === 'e' || r.kind === 'gt') && at(r, e.t, _rp) && _rp.distanceTo(e.c) < 45) vic = r;
      if (r.kind === 'arma' && r.own && Math.abs(r.k[r.k.length - r.n] - e.t) < 0.25) {
        const j = r.k.length - r.n;
        if (Math.hypot(r.k[j + 1] - e.c.x, r.k[j + 2] - e.c.y, r.k[j + 3] - e.c.z) < 70) {
          own = r;
          w += 1;
        }
      }
    }
    if (vic) w += 2.5;
    else if (own && e.c.y > Math.max(groundH(e.c.x, e.c.z), 0) + 60) continue;
    if (e.k === 'goma' || e.k === 'cable' || e.k === 'cat' || e.k === 'golpazo' || e.k === 'eyec') vic = me();
    if (REC.td && Math.abs(e.t - REC.td) < 0.2) w += 3;
    const y = me();
    if (y && at(y, e.t, _rp) && _rp.distanceTo(e.c) > 2600 && !own) continue;
    const q = M.find((m) => e.t - m.te < 1.8 && e.t - m.t < 4 && m.p.distanceTo(e.c) < 170);
    if (q) {
      q.te = e.t;
      q.w = Math.max(q.w, w) + 0.1;
      q.r = Math.max(q.r, q.p.distanceTo(e.c));
      q.vic = q.vic || vic;
      q.arm = q.arm || own;
    } else
      M.push({
        t: e.t,
        te: e.t,
        p: e.c.clone(),
        w,
        vic,
        arm: own || null,
        r: 0,
        air: e.c.y > Math.max(groundH(e.c.x, e.c.z), 0) + 60,
      });
  }
  return M.sort((a, b) => b.w - a.w);
}
/* camara fija cerca del impacto, con vista despejada y luz a favor */
function spotFor(m) {
  let best = null,
    bs = -1e9;
  const s = U.uSun.value,
    seed = m.t * 7.3;
  const v0 = V3();
  if (m.vic && at(m.vic, m.t - 0.2, _ra) && at(m.vic, m.t, _rb)) v0.copy(_rb).sub(_ra).multiplyScalar(5);
  if (m.air) v0.multiplyScalar(0.35);
  else v0.set(0, 0, 0);
  const c = m.p.clone().add(v0);
  for (let i = 0; i < 16; i++)
    for (const [d, h] of m.air
      ? [
          [52, 6],
          [70, -14],
        ]
      : [
          [62 + m.r, 12],
          [80 + m.r, 32],
          [105 + m.r, 62],
          [140 + m.r, 88],
        ]) {
      const a = seed + (i / 16) * 6.283,
        v = V3(c.x + Math.cos(a) * d, c.y + h, c.z + Math.sin(a) * d),
        g = Math.max(groundH(v.x, v.z), 0) + 3;
      if (v.y < g) v.y = g;
      if (v.y < 195 && hitBuilding(v.x, v.y, v.z, 7)) continue;
      let bk = 0;
      const nx = -Math.sin(a),
        nz = Math.cos(a);
      for (const [l, u] of m.air
        ? [[0, 0]]
        : [
            [0, 5],
            [0, 20],
            [13, 10],
            [-13, 10],
          ])
        bk += blk(v, _ra.set(m.p.x + nx * l, m.p.y + u, m.p.z + nz * l), 0.8);
      const q =
        -bk * 0.8 + (((v.x - c.x) * s.x + (v.z - c.z) * s.z) / d) * 0.9 - h * 0.016 + Math.sin(i * 12.9 + seed) * 0.4;
      if (q > bs) {
        bs = q;
        best = v;
      }
    }
  return best || clr(c.clone().add(V3(70, 60, 40)));
}
function buildShots(t0, t1) {
  const S = [],
    M = moments(t0, t1),
    free = (a, b) => !S.some((s) => a < s.b - 0.05 && b > s.a + 0.05);
  for (const m of M.slice(0, 14)) {
    for (const s of S)
      if (s.m.te < m.t && s.b > m.t - 2.3) {
        const nb = Math.max(s.m.te + 0.9, m.t - 2.3);
        if (nb < m.t - 0.5) s.b = Math.min(s.b, nb);
      }
    const a = Math.max(t0, m.t - 2.3),
      b = Math.min(t1, Math.max(m.te + 1.6, m.t + 3.1));
    let aa = a;
    for (const s of S) if (s.b > aa && s.a < m.t - 0.5) aa = Math.max(aa, s.b);
    let bb = b;
    for (const s of S) if (s.a < bb && s.b > m.t + 0.5) bb = Math.min(bb, s.a);
    if (bb - aa < 1.4 || !free(aa, bb) || m.t < aa || m.t > bb) continue;
    S.push({ k: 'impacto', a: aa, b: bb, m, pos: spotFor(m) });
  }
  for (const s of [...S])
    if (s.m.arm) {
      const r = s.m.arm,
        a = Math.max(t0, r.k[0] + 0.15),
        b = s.a;
      if (b - a > 1.3 && free(a, b)) S.push({ k: 'arma', a, b, r });
      else if (b - a > 4 && free(b - 3.5, b)) S.push({ k: 'arma', a: b - 3.5, b, r });
    }
  S.sort((a, b) => a.a - b.a);
  const F = ['persecucion', 'sobrevuelo', 'ala', 'orbita', 'sobrevuelo', 'frente'],
    O = [];
  let t = t0,
    n = 0;
  const fill = (b) => {
    const L = b - t;
    if (L < 0.05) return;
    if (L < 1.3 && O.length) {
      O[O.length - 1].b = b;
      t = b;
      return;
    }
    const c = Math.max(1, Math.round(L / 5.2));
    for (let i = 0; i < c; i++)
      O.push({
        k: REC.td && t + (L * (i + 1)) / c > REC.td ? 'orbita' : F[n++ % F.length],
        a: t + (L * i) / c,
        b: t + (L * (i + 1)) / c,
      });
    t = b;
  };
  for (const s of S) {
    if (s.a > t) fill(s.a);
    O.push(s);
    t = Math.max(t, s.b);
  }
  fill(t1);
  return O;
}
function repCam(sh, t, dt) {
  const y = me(),
    k = REP.k !== sh;
  if (k) {
    REP.k = sh;
    havePrev = false;
    G.rst = 1;
    REP.f0 = 1;
  }
  const ok = y && at(y, t, _ra, _rq);
  if (!ok) {
    /* despues de la caida: mira el lugar */ const j = y ? y.k.length : 0;
    let q = null;
    if (y)
      for (let i = j - y.n; i >= 0; i -= y.n)
        if (y.k[i + 8] && y.k[i] <= t) {
          q = i;
          break;
        }
    if (q != null) _ra.set(y.k[q + 1], y.k[q + 2], y.k[q + 3]);
  }
  REP.fp.copy(_ra);
  let kind = sh.k;
  if (!ok && ['persecucion', 'ala', 'frente', 'sobrevuelo'].includes(kind)) kind = 'orbita';
  const C = camera.position,
    U1 = camera.up;
  U1.copy(AXU);
  let fov = 50;
  f_.copy(AXF).applyQuaternion(_rq);
  if (kind === 'impacto') {
    const m = sh.m;
    C.copy(sh.pos);
    C.y = Math.max(C.y, pisoCam(C.x, C.z, 2.4));
    _rb.copy(m.p);
    if (m.vic && at(m.vic, t, _rp)) _rb.lerp(_rp, m.air || m.vic === y ? 1 : 0.5);
    else if (m.arm && at(m.arm, t, _rp)) _rb.lerp(_rp, clamp((m.t - t) * 0.5, 0, 0.8));
    if (!m.air) _rb.y += clamp(m.r * 0.1 + 5, 5, 16);
    if (k || !sh.l) sh.l = _rb.clone();
    sh.l.lerp(_rb, 1 - Math.exp(-6 * Math.max(dt, 0.004)));
    if (m.vic === y || m.air) sh.l.copy(_rb);
    camera.lookAt(sh.l);
    const d = C.distanceTo(sh.l);
    fov = clamp(2 * Math.atan((m.air ? 20 : 34 + m.r * 0.5) / d) * 57.3, 16, 62);
    REP.fp.copy(m.air || m.vic === y ? sh.l : m.p);
  } else if (kind === 'arma' && at(sh.r, t, _rp, _rq)) {
    f_.copy(AXF).applyQuaternion(_rq);
    C.copy(_rp).addScaledVector(f_, -9.5);
    C.y += 2.1;
    clr(C);
    _rb.copy(_rp).addScaledVector(f_, 26);
    camera.lookAt(_rb);
    fov = 58;
    REP.fp.copy(_rp);
  } else if (kind === 'sobrevuelo') {
    if (sh.a != null ? !sh.pos : !sh.pos || sh.pos.distanceTo(_ra) > 330) {
      const tm = sh.a != null ? lerp(sh.a, sh.b, 0.48) : Math.min(REP.b, t + 1.3);
      if (y && at(y, tm, _rb, _rq)) {
        f_.copy(AXF).applyQuaternion(_rq);
        r_.set(-f_.z, 0, f_.x).normalize();
        const s = Math.sin(tm * 91) > 0 ? 1 : -1;
        sh.pos = clr(
          _rb
            .clone()
            .addScaledVector(r_, 15 * s)
            .add(V3(0, Math.sin(tm * 37) * 7 + 1, 0)),
        );
        if (sh.a == null) {
          havePrev = false;
        }
      } else sh.pos = clr(_ra.clone().add(V3(40, 12, 40)));
    }
    C.copy(sh.pos);
    C.y = Math.max(C.y, pisoCam(C.x, C.z, 2.4));
    camera.lookAt(_ra);
    fov = clamp(1200 / Math.max(C.distanceTo(_ra), 8), 10, 66);
  } else if (kind === 'ala') {
    const s = Math.sin((sh.a || 0) * 17) > 0 ? 1 : -1;
    C.set(6.4 * s, 1.7, 6.2)
      .applyQuaternion(_rq)
      .add(_ra);
    _rb
      .set(-1.2 * s, 0.3, -7)
      .applyQuaternion(_rq)
      .add(_ra);
    U1.copy(AXU).applyQuaternion(_rq);
    camera.lookAt(_rb);
    fov = 60;
  } else if (kind === 'frente') {
    C.set(5.5, 1.4, -15.5).applyQuaternion(_rq).add(_ra);
    clr(C);
    U1.copy(AXU).applyQuaternion(_rq).lerp(AXU, 0.35).normalize();
    _rb.set(0, 0.2, 3).applyQuaternion(_rq).add(_ra);
    camera.lookAt(_rb);
    fov = 46;
  } else if (kind === 'orbita') {
    const a = (t - REP.a) * 0.32 + (sh.a || 0),
      d = ok ? 25 : 80;
    C.set(_ra.x + Math.cos(a) * d, _ra.y + (ok ? 5 + Math.sin(t * 0.4) * 4 : 38), _ra.z + Math.sin(a) * d);
    clr(C);
    camera.lookAt(_ra);
    fov = 48;
  } else {
    /* persecucion con retardo */ if (!(y && at(y, t - 0.22, _rb, _rv.isVector3 ? _q8 : null))) _q8.copy(_rq);
    if (k || !REP.cq) REP.cq = _q8.clone();
    REP.cq.slerp(_q8, 1 - Math.exp(-4 * Math.max(dt, 0.002)));
    C.set(0, 4.4, 24).applyQuaternion(REP.cq).add(_ra);
    clr(C);
    _rb.set(0, -1.7, -14).applyQuaternion(REP.cq).add(_ra);
    U1.copy(AXU).applyQuaternion(REP.cq);
    camera.lookAt(_rb);
    fov = 52;
  }
  {
    const d = C.distanceTo(REP.fp);
    REP.nm = kind === 'impacto' && !(sh.m.air || sh.m.vic === y) ? 0.5 : d < 34 ? 34 : d < 420 ? d * 1.12 : 0.5;
  }
  /* ninguna camara atraviesa el agua ni el suelo, aunque el avion se hunda */
  C.y = Math.max(C.y, pisoCam(C.x, C.z, 1.6));
  /* pulso de camara en mano y sacudida por explosiones */ const h = kind === 'ala' ? 0.0012 : 0.0022,
    q = performance.now() / 1000;
  camS.sh = Math.max(0, camS.sh - dt * 1.5);
  const s = camS.sh * 0.02;
  q1.setFromEuler(
    _e9.set(
      Math.sin(q * 1.3) * h + Math.sin(q * 2.9) * h * 0.5 + rnd(s),
      Math.sin(q * 1.1 + 2) * h + Math.sin(q * 2.3) * h * 0.5 + rnd(s),
      rnd(s),
    ),
  );
  camera.quaternion.multiply(q1);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
const _q8 = new THREE.Quaternion(),
  _e9 = new THREE.Euler(),
  RKIND = [null, 'persecucion', 'ala', 'sobrevuelo', 'orbita', 'frente'];
