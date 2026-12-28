/* --- Entrar, avanzar y salir --- */
const repLen = () => (REC.px.length > 2 ? REC.lt - REC.px[0].t : 0),
  recOK = () => repLen() > 3;
function saveLive() {
  const s = {
    P: { ...P },
    fd: { ...P.fd },
    v: ['pos', 'q', 'vel', 'w'].map((k) => [k, P[k].clone()]),
    T,
    LNt: LN.t,
    cs: { sh: camS.sh, fov: camS.fov },
    cp: camera.position.clone(),
    cq: camera.quaternion.clone(),
    cu: camera.up.clone(),
    cf: camera.fov,
    rub: DES.rub.count,
    sc: DES.sc.count,
    hn: G.pj.dm.uHN.value,
    bm: bm.count,
    db: dbm.count,
    cu2: [0, 1].map((i) => [
      cutOf(G.pj, i),
      cutOf(G.pj, i, 1),
      G.pj.rdl[i].visible,
      G.pj.fdec[i].visible,
      G.pj.rgv[i].visible,
    ]),
    o: [],
    vap: G.vap && G.vap.visible,
    gd: G.pj.grp.visible,
    gr: matOut.uniforms.uG.value,
    hu: matOut.uniforms.uHurt.value,
  };
  for (const r of REC.tr.values())
    s.o.push([r.o, r.o.parent, r.o.visible, r.o.position.clone(), r.o.quaternion.clone(), r.o.matrix.clone()]);
  return s;
}
function backLive(s) {
  for (const [o, p, v, a, b, m] of s.o) {
    if (!p) scene.remove(o);
    o.visible = v;
    o.position.copy(a);
    o.quaternion.copy(b);
    o.matrix.copy(m);
    o.matrixWorldNeedsUpdate = true;
  }
  const vv = Object.fromEntries(s.v.map(([k]) => [k, P[k]])),
    fd = P.fd;
  Object.assign(P, s.P);
  for (const [k, v] of s.v) {
    P[k] = vv[k];
    P[k].copy(v);
  }
  Object.assign(fd, s.fd);
  P.fd = fd;
  T = s.T;
  U.uT.value = T;
  LN.t = s.LNt;
  Object.assign(camS, s.cs);
  camS.init = false;
  camera.position.copy(s.cp);
  camera.quaternion.copy(s.cq);
  camera.up.copy(s.cu);
  camera.fov = s.cf;
  camera.updateProjectionMatrix();
  DES.rub.count = s.rub;
  DES.sc.count = s.sc;
  const K = G.pj;
  K.dm.uHN.value = s.hn;
  s.cu2.forEach(([a, b, c, d, e], i) => {
    K.wsk[i].userData.u.uCut.value.x = a;
    K.fsk[i].userData.u.uCut.value.y = b;
    K.rdl[i].visible = c;
    K.fdec[i].visible = d;
    K.rgv[i].visible = e;
  });
  bm.count = s.bm;
  dbm.count = s.db;
  FX.mute = true;
  jetFx(0);
  FX.mute = false;
  K.grp.visible = s.gd;
  if (G.vap) G.vap.visible = s.vap;
  matOut.uniforms.uG.value = s.gr;
  matOut.uniforms.uHurt.value = s.hu;
  havePrev = false;
  G.rst = 1;
}
function repOn(from) {
  if (REP.on || !recOK()) return;
  REP.from = from;
  REP.back = state;
  REP.live = saveLive();
  REP.on = true;
  state = 'rep';
  REP.b = REC.lt;
  REP.a = Math.max(REC.px[0].t + 0.05, REP.b - REC.WIN);
  for (const r of REC.tr.values()) if (!r.o.parent) scene.add(r.o);
  P.cam = 0;
  P.tgt = null;
  P.lock = 0;
  P.warn = '';
  P.ej = null;
  P.gray = 0;
  matOut.uniforms.uG.value = matOut.uniforms.uHurt.value = 0;
  P.dm = { ...P.dm, fL: 0, fR: 0 };
  REP.ji = REC.J.length;
  FX.mute = true;
  REP.sh = buildShots(REP.a, REP.b);
  REP.cam = 0;
  REP.free = {};
  REP.play = true;
  REP.sp = 1;
  REP.idle = 0;
  show('rep');
  document.activeElement?.blur?.();
  IN.ev = {};
  seek(Math.max(REP.a, REP.b - 32));
  repUI();
}
function repOff(quiet) {
  if (FO.on) fotoOff(true);
  if (!REP.on) return;
  jTo(Infinity);
  const t = REP.live.T;
  fxClear();
  for (let i = 0; i < 22; i++) {
    const a = t - 6.6 + 0.3 * i;
    stepFX(0.3);
    fxPush(a, a + 0.3);
    let g = 9;
    while (FX.q.length && g--) stepFX(0);
  }
  backLive(REP.live);
  REP.on = false;
  FX.mute = false;
  state = REP.back;
  if (AU.on) {
    AU.pt = T;
  }
  IN.ev = {};
  if (!quiet) {
    show(REP.from);
    $(REP.from === 'fin' ? 'b-repf' : 'b-rep').focus();
  }
}
const curShot = (t) => {
  if (REP.cam) return REP.free[REP.cam] || (REP.free[REP.cam] = { k: RKIND[REP.cam] });
  for (const s of REP.sh) if (t >= s.a && t < s.b) return s;
  return REP.sh[REP.sh.length - 1];
};
function stepRep(dt) {
  const o = IN.po,
    pe = padEdge(o);
  if (pe.x) repPlay();
  if (pe.o) return repOff();
  if (pe.tr) repCamN(1);
  if (pe.sq) return fotoOn('rep');
  if (pe.up) repSp(1);
  if (pe.dn) repSp(-1);
  if (pe.lf) repSkip(-5);
  if (pe.rt) repSkip(5);
  const sc = o ? (o.r2 > 0.15 ? o.r2 : 0) - (o.l2 > 0.15 ? o.l2 : 0) : 0;
  if (Object.keys(pe).length || sc) REP.idle = 0;
  REP.idle += dt;
  const sh = curShot(REP.t);
  let v = REP.play ? REP.sp : 0;
  /* el director frena el tiempo en el impacto */ let w = 1;
  if (sh && !REP.cam && sh.k === 'impacto' && REP.sp >= 0.5) {
    const x = REP.t - sh.m.t;
    w = x > -0.45 && x < 1.25 ? 0.28 : 1;
  }
  REP.bw = damp(REP.bw, w, 7, dt);
  v *= REP.bw;
  if (sc) {
    REP.play = false;
    seek(REP.t + sc * dt * 9);
  }
  let d = dt * v;
  const t0 = REP.t;
  if (REP.t + d >= REP.b) {
    d = Math.max(0, REP.b - REP.t);
    if (REP.play) {
      REP.play = false;
      REP.idle = 0;
      repUI();
    }
  }
  REP.t += d;
  if (d > 0) {
    const L = REC.ev;
    while (REP.si < L.length && L[REP.si].t <= REP.t) {
      const e = L[REP.si++];
      if (['caut', 'clicR', 'baja', 'aro', 'mal', 'despues', 'trueno'].includes(e.k)) continue;
      ev(e.k, e.p, e.s);
      if (e.c && (e.k === 'boom' || e.k === 'derrumbe')) {
        const q = e.c.distanceTo(camera.position);
        if (q < 420) camS.sh = Math.max(camS.sh, 1.2 * (1 - q / 420));
      }
    }
    stepFX(d);
    fxPush(t0, REP.t);
    let g = 9;
    while (FX.q.length && g--) stepFX(0);
  }
  pose(REP.t);
  const lt = LN.t,
    lp = LN.g && [LN.g.position.clone(), LN.g.quaternion.clone(), LN.g.visible];
  stepWorld(0);
  if (lp) {
    LN.t = lt;
    LN.g.position.copy(lp[0]);
    LN.g.quaternion.copy(lp[1]);
    LN.g.visible = lp[2];
  }
  repCam(curShot(REP.t), REP.t, dt);
  const y = me();
  G.pj.grp.visible = !!(y && y.v);
  IN.ev = {};
  stepAudio();
  if (performance.now() - (REP.u || 0) > 90) repUI();
}
let pe0 = {};
function padEdge(o) {
  const r = {};
  if (!o) {
    pe0 = {};
    return r;
  }
  for (const k of ['x', 'o', 'sq', 'tr', 'up', 'dn', 'lf', 'rt', 'opt', 'l1', 'r1', 'share']) {
    const v = o[k] > 0.5;
    if (v && pe0[k] === false) r[k] = 1;
    pe0[k] = v;
  }
  return r;
}
const repPlay = () => {
    if (!REP.play && REP.t >= REP.b - 0.05) seek(REP.a);
    REP.play = !REP.play;
    REP.idle = 0;
    repUI();
  },
  repSkip = (s) => {
    seek(REP.t + s);
    REP.idle = 0;
    repUI();
  },
  repSp = (d) => {
    REP.sp = RSP[clamp(RSP.indexOf(REP.sp) + d, 0, RSP.length - 1)];
    REP.idle = 0;
    repUI();
  },
  repCamN = (d) => {
    REP.cam = (REP.cam + d + RCAM.length) % RCAM.length;
    REP.free = {};
    REP.k = null;
    REP.idle = 0;
    repUI();
  };
function repUI() {
  REP.u = performance.now();
  const s = $('r-bar');
  if (document.activeElement !== s || REP.play) s.value = Math.round(((REP.t - REP.a) / (REP.b - REP.a)) * 1000);
  $('r-t').textContent = `${mmss(REP.t - REP.a)} / ${mmss(REP.b - REP.a)}`;
  $('r-play').textContent = REP.play ? 'Pausar' : REP.t >= REP.b - 0.05 ? 'Ver de nuevo' : 'Seguir';
  $('r-sp').textContent = `Velocidad ×${String(REP.sp).replace('.', ',')}`;
  $('r-cam').textContent = `Cámara: ${RCAM[REP.cam]}`;
  $('rep').classList.toggle('quieto', REP.play && REP.idle > 3.2 && !$('rep').contains(document.activeElement));
}
