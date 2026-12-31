/* ===== Repeticion con camaras de cine y modo foto ===== */
/* --- Grabacion: muestras de cada objeto, particulas, sonidos, balas y un diario reversible de la destruccion --- */
const REC = {
  on: true,
  tr: new Map(),
  em: [],
  ev: [],
  bl: [],
  db: [],
  J: [],
  px: [],
  bp: new Map(),
  ls: -9,
  lt: 0,
  td: 0,
  tq: null,
  cl: 0,
  WIN: 60,
};
const REP = {
    on: false,
    t: 0,
    a: 0,
    b: 0,
    play: true,
    sp: 1,
    cam: 0,
    sh: [],
    ji: 0,
    si: 0,
    snd: [],
    from: 'pausa',
    fp: V3(),
    idle: 0,
    bw: 1,
  },
  RSP = [0.1, 0.25, 0.5, 1, 2],
  RCAM = ['Director', 'Persecución', 'Ala', 'Sobrevuelo', 'Órbita', 'Frente'];
const _rp = V3(),
  _rq = new THREE.Quaternion(),
  _rv = V3(),
  _rw = V3(),
  _ra = V3(),
  _rb = V3(),
  _rm = new THREE.Matrix4(),
  _r1 = V3(1, 1, 1);
function recClear() {
  if (REP.on) return;
  REC.tr.clear();
  for (const k of ['em', 'ev', 'bl', 'db', 'J', 'px']) REC[k].length = 0;
  CAS.seg.length = AUT.seg.length = 0;
  REC.ls = -9;
  REC.td = 0;
  REC.tq = null;
}
const recLive = () => REC.on && !REP.on && (state === 'fly' || state === 'dead') && (!REC.td || T < REC.td + 10);
function recEmit(a, i) {
  if (!recLive()) return;
  const q = REC.tq || (REC.tq = []);
  for (let k = 0; k < 10; k++) q.push(a[i + k]);
}
function recEv(k, p, s) {
  if (!recLive() || k === 'sel' || k === 'no') return;
  const c = p || (['golpazo', 'eyec', 'cable', 'goma', 'cat', 'sonico'].includes(k) ? P.pos : null);
  REC.ev.push({ t: T, k, p: p ? p.clone() : null, c: c ? c.clone() : null, s });
}
/* diario: cada cambio del mundo guarda como deshacerlo y como rehacerlo */
const jot = (u, r) => {
  if (recLive()) REC.J.push({ t: T, u, r });
};
function jA(at, o, prev) {
  if (!recLive()) return;
  const nx = at.array.slice(o, o + prev.length),
    w = (v) => {
      at.array.set(v, o);
      at.needsUpdate = true;
    };
  jot(
    () => w(prev),
    () => w(nx),
  );
}
function recB(i) {
  if (REP.on || !DES.orig.has(i)) return;
  const o = i * 4,
    g = DES.orig.get(i),
    pv_ = REC.bp.get(i) || (g ? [...g[0], ...g[1], ...g[2]] : null),
    nx = [...CITY.P.slice(o, o + 4), ...CITY.D.slice(o, o + 4), ...CITY.C.slice(o, o + 4)];
  if (!pv_) return;
  REC.bp.set(i, nx);
  const w = (v) => {
    for (let k = 0; k < 4; k++) {
      CITY.P[o + k] = v[k];
      CITY.D[o + k] = v[4 + k];
      CITY.C[o + k] = v[8 + k];
    }
    markB(i, 1);
  };
  jot(
    () => w(pv_),
    () => w(nx),
  );
}
/* objetos que se mueven: posicion y giro a 30 por segundo */
function trk(o, kind, x) {
  let r = REC.tr.get(o);
  if (!r) {
    r = { o, kind, k: [], i: 0, n: x && x.po ? 23 : 9, ...x };
    REC.tr.set(o, r);
  }
  return r;
}
function smp(r, v, po) {
  const o = r.o;
  if (r.mx) {
    r.o.matrix.decompose(_rp, _rq, _rv);
  } else {
    _rp.copy(o.position);
    _rq.copy(o.quaternion);
  }
  const k = r.k;
  k.push(T, _rp.x, _rp.y, _rp.z, _rq.x, _rq.y, _rq.z, _rq.w, v ? 1 : 0);
  if (r.n > 9) {
    const q = po || {};
    k.push(
      q.sw || 0,
      q.n || 1,
      q.flap || 0,
      q.de || 0,
      q.da || 0,
      q.dr || 0,
      q.brk || 0,
      q.gear || 0,
      q.ab ? q.ab[0] : 0,
      q.ab ? q.ab[1] : 0,
      q.pow ? q.pow[0] : 0.9,
      q.pow ? q.pow[1] : 0.9,
      q.h || 0,
      q.e || 0,
    );
  }
}
const cutOf = (k, i, f) => corteDe(k, i + (f ? 2 : 0));
function recTick() {
  if (REC.tq) {
    REC.em.push({ t: T, a: Float32Array.from(REC.tq) });
    REC.tq = null;
  }
  if (P.dead && !REC.td) REC.td = T;
  if (!P.dead) REC.td = 0;
  REC.lt = T;
  for (const b of BL) {
    if (!b.rc) {
      b.rc = { p: b.p.clone(), v: b.v.clone(), t0: T, own: b.own };
      REC.bl.push(b.rc);
    }
    b.rc.t1 = T;
  }
  for (const d of DB) {
    if (!d.rc) {
      d.rc = { p: d.p.clone(), v: d.v.clone(), a: d.a, w: d.w, s: d.s, r: d.r, t0: T };
      REC.db.push(d.rc);
    }
    if (!d.fl) d.rc.t1 = T;
  }
  if (T - REC.ls < 0.03) return;
  REC.ls = T;
  const K = G.pj;
  smp(trk(K.grp, 'yo', { m: K, po: 1 }), !P.dead || !!(P.ej && !P.ej.gone) || !!(P.ag && P.ag.ver), {
    sw: P.sweep,
    n: P.g,
    flap: P.fd.flap,
    de: P.fd.de,
    da: P.fd.da,
    dr: P.fd.dr,
    brk: P.brake || 0,
    gear: P.gear,
    ab: P.fd.ab,
    pow: P.fd.pow,
    h: P.pos.y * MPU,
  });
  for (const e of E) smp(trk(e.m.grp, 'e', { m: e.m, po: 1, en: 1 }), e.dead ? 0 : 1, { e: e.fd.ab[0] });
  for (const b of RST.l) {
    const r = trk(b.me, 'tope', { mx: 1 });
    if (b.fijo && r.k.length) r.quieto = true;
    else smp(r, 1);
  }
  if (WM)
    smp(trk(WM.m.grp, 'w', { m: WM.m, po: 1 }), WM.dead ? 0 : 1, {
      sw: WM.sw,
      n: WM.n,
      de: (WM.n - 1) * -0.05,
      gear: P.gear > 0.5 ? P.gear : 0,
      ab: [WM.ab, WM.ab],
      pow: [0.9, 0.9],
      h: WM.pos.y * MPU,
    });
  for (const m of MS) smp(trk(m.g, 'arma', { own: m.own === 1, cohete: 1 }), 1);
  for (const o of BO) if (o.t >= 0) smp(trk(o.g, 'arma', { own: true, bomba: o.k }), 1);
  for (const o of GT) smp(trk(o.g, 'gt'), 1);
  if (LN.g) smp(trk(LN.g, 'linea'), LN.g.visible);
  if (TK.k && TK.m[TK.k]) smp(trk(TK.m[TK.k], 'cis'), TK.m[TK.k].visible);
  if (G.chute && P.ej) {
    smp(trk(G.chute, 'par'), G.chute.visible);
    smp(trk(G.chute.asi, 'par'), G.chute.asi.visible);
  }
  for (const s of DES.top) smp(trk(s.me, 'tope', { mx: 1 }), 1);
  for (const b of CRP.l) smp(trk(b.me, 'tope', { mx: 1 }), 1);
  const F = P.fd,
    S = P.sto || {},
    c = G.chute && P.ej ? P.ej.par || 0 : 0;
  REC.px.push(
    Float32Array.of(
      T % 86400,
      P.g,
      P.thr,
      F.M,
      F.kias,
      F.buf || 0,
      P.pow,
      P.ab,
      P.alt,
      P.vel.x,
      P.vel.y,
      P.vel.z,
      F.V || 0,
      P.gnd ? 1 : 0,
      P.msl,
      S.bomb || 0,
      S.gbu || 0,
      S.roc || 0,
      S.tank || 0,
      K.hn || 0,
      P.dead ? 1 : 0,
      P.firing > T ? 1 : 0,
      DES.rn,
      DES.sn,
      cutOf(K, 0),
      cutOf(K, 1),
      cutOf(K, 0, 1),
      cutOf(K, 1, 1),
      c,
      P.spd,
      P.hp,
      F.al || 0,
      P.dm.fL || P.dm.fR ? 1 : 0,
      0,
    ),
  );
  REC.px[REC.px.length - 1].t = T;
  if (T - REC.cl > 3) {
    REC.cl = T;
    const lim = T - REC.WIN - 5,
      cut = (a) => {
        let n = 0;
        while (n < a.length && a[n].t < lim) n++;
        if (n) a.splice(0, n);
      };
    cut(REC.em);
    cut(REC.ev);
    cut(REC.J);
    cut(REC.px);
    CAS.seg = CAS.seg.filter((s) => s.t1 > lim);
    AUT.seg = AUT.seg.filter((s) => s.t1 > lim);
    for (const k of ['bl', 'db']) {
      let n = 0;
      const a = REC[k];
      while (n < a.length && a[n].t1 < lim) n++;
      if (n) a.splice(0, n);
    }
    for (const [o, r] of REC.tr) {
      let n = 0;
      const k = r.k;
      while (n < k.length && k[n] < lim) n += r.n;
      /* lo que quedo quieto en el piso conserva su ultima posicion */
      if (r.quieto) n = Math.min(n, k.length - r.n);
      if (n) k.splice(0, n);
      if (!k.length) REC.tr.delete(o);
    }
  }
}
