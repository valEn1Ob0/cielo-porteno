/* --- mezcla por cuadro --- */
const sA = (p, v, k = 0.08) => {
  if (!Number.isFinite(v)) return;
  const o = p._v;
  if (o !== undefined && Math.abs(o - v) <= Math.abs(o) * 0.006 + 1e-5) return;
  p._v = v;
  p.setTargetAtTime(v, AU.c.currentTime, k);
};
function stepAudio() {
  if (!AU.on) return;
  const L = AU.L,
    rep_ = state === 'rep',
    fly = state === 'fly' || (rep_ && REP.play),
    live = fly && !P.dead,
    menu = state === 'menu',
    ck = P.cam === 1 && live,
    dt = clamp(T - (AU.pt ?? T), 0, 0.1);
  AU.pt = T;
  /* si el navegador dejo el sonido en pausa, se vuelve a pedir */
  if (AU.c.state === 'suspended' && !document.hidden && performance.now() - (AU.tr || 0) > 900) {
    AU.tr = performance.now();
    AU.c.resume();
  }
  sA(AU.m.gain, SET.vol, 0.03);
  sA(AU.sfx.gain, SET.volS);
  sA(AU.vz.gain, SET.volV);
  sA(AU.mus.gain, SET.volM * (menu ? 3.4 : 2.1), 0.3);
  sA(
    AU.pz.gain,
    state === 'pause' || state === 'foto' || (rep_ && !REP.play) ? 0 : state === 'fin' ? 0.25 : menu ? 0.3 : 1,
    0.12,
  );
  sA(AU.cab.frequency, ck ? 1300 : rep_ && REP.sp * REP.bw < 0.7 ? 950 : 18000, 0.06);
  sA(AU.cabG.gain, ck ? 0.62 : 1, 0.06);
  sA(AU.duck.gain, AU.vzT > AU.c.currentTime ? 0.45 : 1, 0.15);
  stepMus();
  if (!L.ron) return;
  /* avion propio */
  const on = live || menu ? 1 : 0,
    F = P.fd,
    p0 = menu ? 0.8 : F.pow[0],
    p1 = menu ? 0.8 : F.pow[1],
    pw = (p0 + p1) / 2,
    ab = P.ab,
    qd = menu ? 0.35 : Math.min(2.4, (F.kias / 520) ** 2),
    M = F.M;
  _aD.copy(camera.position).sub(P.pos).normalize();
  f_.copy(AXF).applyQuaternion(P.q);
  const rear = ck ? 0.45 : clamp(0.5 - _aD.dot(f_) * 0.5, 0, 1),
    xt = ck ? 0 : 1;
  /* grabaciones: escape y chorro por detras, admision por delante, ralenti a baja potencia, y las tomas de cabina */ const rp =
      0.72 + 0.34 * pw,
    k2 = Math.max(0, pw - 0.12) ** 1.5,
    low = clamp(1.25 - pw * 1.35, 0, 1);
  sA(L.ron.g, on * (0.05 + pw * pw * 0.16) * (xt ? 0.7 + 0.5 * rear : 0.5));
  sA(L.ron.f, 90 + pw * 130 + ab * 90);
  if (L.mil) {
    const g6 = P.av === 'f16' ? 1 : 0.3;
    if (L.e14) {
      sA(L.e14.g, on * (1 - g6) * k2 * (xt ? 0.26 + 0.62 * rear : 0.06) * (1 - ab * 0.35));
      sA(L.e14.r, rp + ab * 0.04);
      sA(L.e14.f, xt ? 2400 + 9000 * pw : 900);
      sA(L.b14.g, on * (1 - g6) * ab * (xt ? 0.4 + 0.36 * rear : 0.06));
    }
    sA(L.mil.g, on * g6 * k2 * (xt ? 0.22 + 0.52 * rear : 0.05) * (1 - ab * 0.35));
    sA(L.mil.r, rp + ab * 0.05);
    sA(L.mil.f, xt ? 2600 + 9000 * pw : 900);
    sA(L.fre.g, on * k2 * (xt ? 0.07 + 0.34 * (1 - rear) : 0.03));
    sA(L.fre.r, 0.66 + 0.42 * pw);
    sA(L.ral.g, on * (0.05 + low * 0.3) * (xt ? 0.5 + 0.5 * (1 - rear) : 0.22) * (p0 + p1 > 0.05 ? 1 : 0));
    sA(L.ral.r, 0.62 + 0.75 * Math.sqrt(pw));
    sA(L.abE.g, on * g6 * ab * (xt ? 0.42 + 0.34 * rear : 0.05));
    sA(L.abE.r, 0.92 + 0.1 * ab);
    sA(L.abI.g, ck ? ab * 0.55 : 0);
    sA(L.cab.g, ck ? 0.1 + k2 * 0.42 : 0);
    sA(L.cab.r, 0.74 + 0.32 * pw);
    sA(L.via.g, on * Math.min(1, qd) * (ck ? 0.22 : 0.18) * (1 + Math.min(1, Math.abs(P.g - 1) * 0.16)));
    sA(L.via.r, clamp(0.7 + F.kias / 1100, 0.7, 1.5));
  }
  sA(L.vie.g, on * qd * (ck ? 0.24 : 0.25) * (1 + (P.brake || 0) * 0.9 + Math.min(0.6, Math.abs(P.g - 1) * 0.09)));
  sA(L.vie.f, 420 + F.kias * 1.9);
  sA(L.sil.g, on * qd * (ck ? 0.06 : 0.045) * (M > 1 ? 0.45 : 1));
  sA(L.aire.g, ck ? 0.045 : 0);
  sA(L.sac.g, on * (F.buf * 1.1 + (P.g > 5 ? (P.g - 5) * 0.07 : 0) + (M > 0.94 && M < 1.04 ? 0.22 : 0)));
  if (L.buf) sA(L.buf.g, on * clamp(F.buf * 1.1, 0, 0.8));
  sA(
    L.tra.g,
    on *
      (P.gnd
        ? Math.min(0.8, P.spd / 55)
        : P.gear * Math.min(0.5, qd * 1.6) + (F.flap || 0) * qd * 0.25 + (P.brake || 0) * Math.min(1, qd * 1.6) * 0.5),
  );
  sA(L.tra.f, P.gnd ? 900 + P.spd * 30 : 420);
  sA(L.tra.r, P.gnd ? clamp(0.55 + P.spd / 95, 0.5, 1.6) : 1);
  const D = P.dm,
    hole = live ? Math.max(D.wL || 0, D.wR || 0, D.fin || 0, D.tank || 0) : 0;
  sA(L.agu.g, hole > 0.2 ? hole * qd * 0.1 : 0);
  sA(L.agu.f, 900 + F.kias * 1.8 + Math.sin(T * 7) * 120);
  if (L.fue && L.llE) {
    sA(L.fue.g, live && (D.fL || D.fR) ? 0.34 : 0);
    const st = (on || AP.on) && WX.ll > 0.02,
      ll = Math.min(1, WX.ll * 1.2);
    sA(L.llu.g, st && ck ? 0.42 * ll * (0.6 + qd * 0.5) : 0);
    sA(L.llu.r, clamp(0.85 + qd * 0.3, 0.8, 1.5));
    sA(L.llE.g, st && !ck ? 0.22 * ll : 0);
  }
  /* respiracion en la mascara: mas rapida y fuerte con la carga G */ if (L.res) {
    const ef = clamp((1.15 - (P.gl ?? 1)) * 1.1 + Math.max(0, P.g - 3) * 0.1, 0.12, 1.2);
    sA(L.res.g, ck ? 0.9 * (0.35 + ef) : live && ef > 0.55 ? 0.4 * ef : 0, 0.1);
    sA(L.res.r, 0.85 + ef * 0.75, 0.2);
  }
  /* postcombustion que enciende, avisos */ if (live) {
    if (ab > 0.06 && (AU.ab0 || 0) <= 0.06) sfx('bang', 0.4 + 0.2 * xt, { r: 0.7 });
    AU.ab0 = ab;
    if (P.warn && !AU.w0) AU.w0 = 1;
  }
  /* ambiente segun el lugar */ if (L.ciu) {
    const cp = camera.position,
      h = cp.y,
      land = coastDist(cp.x, cp.z),
      lo = clamp(1 - h / 260, 0, 1);
    /* entre edificios todo rebota mas */ if (AU.rvG) sA(AU.rvG.gain, land > 10 ? 0.4 + lo * 0.65 : 0.35, 0.4);
    sA(L.ciu.g, (live || state === 'dead') && land > 10 ? lo * 0.16 : 0, 0.4);
    sA(L.ola.g, (live || state === 'dead') && land < 60 ? clamp(1 - h / 90, 0, 1) * 0.3 : 0, 0.4);
    let cr = 0;
    for (const k of ['river', 'boca', 'huracan', 'sanlo', 'velez', 'racing', 'indep', 'ferro']) {
      const l = LM[k],
        d = Math.hypot(cp.x - wx(l[0]), cp.z - wz(l[1]), h);
      if (d < 520) cr = Math.max(cr, 1 - d / 520);
    }
    sA(L.hin.g, live ? cr * cr * 0.85 : 0, 0.3);
  }
  /* otros aviones */ {
    const S = [];
    const ad = (o, pos, g, c) => {
      const d = pos.distanceTo(camera.position);
      if (d < 1700) S.push({ o, d, g: ((g * 95) / (95 + d)) * Math.exp(-d / 1300), c, pos });
    };
    if (rep_) {
      if (fly)
        for (const r of REP.snd)
          ad(r, r.pos, r.kind === 'arma' ? (r.bomba ? 0 : 0.8) : r.kind === 'e' ? 1.2 : 0.6, r.kind === 'arma' ? 1 : 0);
    } else if (fly || state === 'dead') {
      for (const e of E) ad(e, e.pos, e.dead ? 0.8 : 1 + (e.ab || 0) * 0.6, 0);
      if (WM) ad(WM, WM.pos, 0.34 + (WM.ab || 0) * 0.4, 0);
      if (LN.g && LN.g.visible) ad(LN, LN.g.position, 0.7, 0);
      for (const m of MS) ad(m, m.pos, m.own === 1 ? 0.55 : 0.95, 1);
    }
    S.sort((a, b) => b.g - a.g);
    const top = S.slice(0, 4);
    for (const e of AU.em)
      if (e.o && !top.some((q) => q.o === e.o)) {
        e.o = null;
        sA(e.j.g, 0, 0.05);
        sA(e.c.g, 0, 0.05);
      }
    for (const q of top) {
      let e = AU.em.find((x) => x.o === q.o);
      if (!e) {
        e = AU.em.find((x) => !x.o);
        if (!e) continue;
        e.o = q.o;
        e.ld = q.d;
        e.rv = 0;
      }
      if (dt > 0.001) {
        const rv = ((q.d - e.ld) / dt) * MPU;
        if (e.rv < -40 && rv >= -5 && q.d < 260 && (q.o.sp || 0) * MPU > 343) ev('sonico', q.pos);
        e.rv += (rv - e.rv) * 0.35;
      }
      e.ld = q.d;
      const dop = clamp(343 / (343 + clamp(e.rv, -215, 700)), 0.4, 2.4);
      sA(e.j.g, q.c ? 0 : q.g * 1.35, 0.05);
      sA(e.c.g, q.c ? q.g * 1.5 : 0, 0.05);
      sA(e.j.r, dop, 0.05);
      sA(e.c.r, dop, 0.05);
      sA(e.f, clamp(14000 * Math.exp(-q.d / 520), 260, 14000), 0.05);
      _aR.set(1, 0, 0).applyQuaternion(camera.quaternion);
      _aD.copy(q.pos).sub(camera.position);
      sA(e.p, clamp(_aD.dot(_aR) / Math.max(q.d, 5), -1, 1) * 0.9, 0.04);
    }
  }
  /* balas que pasan cerca */ if (live && !rep_)
    for (const b of BL)
      if (!b.own && !b.sn && b.p.distanceTo(camera.position) < 22) {
        b.sn = 1;
        if (AU.c.currentTime - (AU.sn || 0) > 0.035) {
          AU.sn = AU.c.currentTime;
          sfx('chasquido', 0.4, { pan: (Math.random() - 0.5) * 1.6 });
        }
      }
  /* cañon propio */ {
    const f = live && P.firing > T;
    if (f && !AU.gun && AU.B.canon) {
      const c = AU.c,
        s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = AU.B.canon;
      s.loop = true;
      g.gain.value = ck ? 0.5 : 0.62;
      s.connect(g);
      g.connect(AU.own);
      /* cuerpo del cañon: un golpe grave a su cadencia, que la grabacion no trae */
      const o = c.createOscillator(),
        gr = c.createGain(),
        am = c.createOscillator(),
        ag = c.createGain();
      o.type = 'triangle';
      o.frequency.value = 62;
      am.frequency.value = 20;
      ag.gain.value = ck ? 0.2 : 0.26;
      gr.gain.value = ck ? 0.24 : 0.3;
      am.connect(ag);
      ag.connect(gr.gain);
      o.connect(gr);
      gr.connect(g);
      o.start();
      am.start();
      s.onended = () => {
        o.stop();
        am.stop();
      };
      s.start();
      AU.gun = { s, g };
    } else if (!f && AU.gun) {
      const t = AU.c.currentTime;
      AU.gun.g.gain.setTargetAtTime(0, t, 0.012);
      AU.gun.s.stop(t + 0.08);
      AU.gun = null;
      sfx('canonFin', 0.4);
    }
  }
  /* buscador del misil y alerta */ {
    const l = live && P.tgt && P.msl > 0 && !P.gnd ? P.lock : 0,
      t = T;
    if (L.gru) {
      sA(L.gru.g, l >= 1 ? 0.3 : l > 0 ? 0.07 + l * 0.1 : 0, 0.03);
      sA(L.gru.r, l >= 1 ? 1.45 : 0.8 + l * 0.25, 0.05);
    }
    const mi = live && !rep_ && MS.some((m) => !m.own && m.tgt === P && !m.fl && !m.lost);
    sA(L.ala.g, mi ? 0.045 : 0, 0.008);
    if (mi) sA(L.ala.f, (t * 7) % 1 < 0.5 ? 1480 : 1960, 0.003);
  }
  if (live && !rep_) stepAprox();
}
