/* ---------- Tipos de rival: celdas propias, misma aerodinamica que el jugador ---------- */
const mkAC = (S, m, mil, ab, b, sw) => ({
  ...AC,
  S,
  c: (S / b) * 0.9,
  b0: b,
  b1: b,
  empty: m,
  crew: 90,
  mil,
  abt: ab,
  Ixx: m * 1.35,
  Iyy: m * 6.2,
  Izz: m * 7,
  arm: 0.5,
  sw,
});
const KIND = {
  agil: {
    n: 'Bandido',
    hp: 62,
    ac: mkAC(30, 8600, 38e3, 62e3, 9.6, 0.42),
    g: 0.82,
    aim: 0.017,
    want: 175,
    col: [0x24282e, 0x4a5058, 0x9a1f18],
    pts: 1,
  },
  veloz: {
    n: 'Interceptor',
    hp: 78,
    ac: mkAC(36, 10600, 54e3, 90e3, 9, 0.8),
    g: 0.6,
    aim: 0.02,
    want: 225,
    col: [0x8b8f8c, 0xb9bcb6, 0x2a2c2e],
    delta: 1,
    pts: 1.2,
  },
  as: {
    n: 'El As',
    hp: 170,
    ac: mkAC(40, 11800, 60e3, 102e3, 11, 0.32),
    g: 1,
    aim: 0.008,
    want: 185,
    col: [0x7a1512, 0x2a0f0e, 0x111111],
    fl: 1,
    pts: 3,
  },
  dron: {
    n: 'Blanco',
    hp: 14,
    ac: mkAC(30, 8600, 38e3, 62e3, 9.6, 0.42),
    g: 0.4,
    aim: 1,
    want: 105,
    col: [0xe06a1c, 0xf0a060, 0xffffff],
    pas: 1,
    pts: 0.2,
  },
};
const _ds = V3();
function pilot(e, des, thr, k, dt) {
  /* autopiloto: inclina el plano de sustentacion hacia el objetivo y tira */
  _ds.copy(des).applyQuaternion(q2.copy(e.q).invert());
  const an = Math.acos(clamp(-_ds.z, -1, 1)),
    phi = Math.atan2(_ds.x, _ds.y);
  let p,
    r,
    y = 0;
  if (an < 0.09) {
    p = _ds.y * 7;
    r = clamp(_ds.x * 7 + e.w.z * 0.3, -0.7, 0.7);
    y = clamp(_ds.x * 5, -1, 1);
    if (Math.abs(_ds.x) < 0.03) r += clamp((AXR.x ? 1 : 1) * V3(1, 0, 0).applyQuaternion(e.q).y * 0.5, -0.3, 0.3);
  } else {
    r = clamp(phi * 1.7 + e.w.z * 0.34, -1, 1);
    p = clamp(an * 2.1, 0, 1) * Math.pow(Math.max(0, Math.cos(phi)), 1.4) * k;
    if (an < 0.4 && Math.abs(phi) > 2.3) {
      p = -an * 1.4;
      r = clamp((phi > 0 ? phi - Math.PI : phi + Math.PI) * 1.2 + e.w.z * 0.3, -0.6, 0.6);
    }
  }
  const c = e.ct;
  c.p = clamp(p, -1, k);
  c.r = r;
  c.y = y;
  c.thr = thr;
  c.brake = 0;
  const n = dt > 0.02 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    fdmStep(e, e.fd, c, ND_, dt / n, OI_);
    e.pos.addScaledVector(e.vel, dt / n);
  }
  e.f.copy(AXF).applyQuaternion(e.q);
  e.sp = e.vel.length();
  e.n = e.fd.n;
}
const PO_ = { ab: [0, 0], pow: [0.95, 0.95], h: 0 };
const ND_ = noDmg(),
  OI_ = { inf: 1, agl: 99 };
function spawnE(kind, pos, dir, o = {}) {
  const K = KIND[kind],
    m = buildBandit(kind),
    f = dir.clone().normalize();
  scene.add(m.grp);
  m.grp.visible = true;
  const e = {
    k: kind,
    K,
    m,
    pos: pos.clone(),
    vel: f.clone().multiplyScalar(K.want * 0.85),
    f,
    q: new THREE.Quaternion(),
    w: V3(),
    sp: K.want * 0.85,
    hp: K.hp * (1 + (SET.dif - 1) * 0.12),
    st: 'caza',
    t: Math.random() * 3,
    gcd: 2,
    mcd: 6 + Math.random() * 8,
    fcd: 0,
    wob: Math.random() * 9,
    id: (spawnE.n = (spawnE.n || 0) + 1),
    n: 1,
    foe: 'p',
    fd: newFdm(),
    ct: { p: 0, r: 0, y: 0, thr: 1, gear: 0, brake: 0, assist: true, msl: 0, ammo: 0 },
    ...o,
  };
  e.name = o.name || K.n;
  e.fd.ac = K.ac;
  e.fd.fuel = 1500;
  e.fd.sw = K.ac.sw;
  e.fd.pow = [0.95, 0.95];
  lookQ(e.q, f.clone(), AXU);
  m.grp.position.copy(pos);
  m.grp.quaternion.copy(e.q);
  E.push(e);
  return e;
}
/* oleadas del modo combate */
function spawnWave() {
  wave++;
  const n = Math.min(2 + Math.floor((wave - 1) * 0.7 + SET.dif * 0.5), 6),
    ace = wave % 4 === 0;
  say(ace ? `Oleada ${wave}: viene El As` : `Oleada ${wave}: ${n} bandidos en la zona`, 4);
  beep(700, 0.1, 0.1);
  beep(900, 0.1, 0.1, 0.14);
  const a0 = Math.random() * 6.28,
    N = ace ? Math.max(1, n - 2) : n;
  for (let i = 0; i < N; i++) {
    const a = a0 + i * 0.3,
      d = 2300 + Math.random() * 900,
      k = ace && i === 0 ? 'as' : wave > 1 && i % 3 === 1 ? 'veloz' : 'agil';
    spawnE(
      k,
      V3(P.pos.x + Math.cos(a) * d, 480 + Math.random() * 700, P.pos.z + Math.sin(a) * d),
      V3(-Math.cos(a), 0, -Math.sin(a)),
      { foe: WM && !WM.dead && i % 2 ? 'w' : 'p' },
    );
  }
}
function downed(e, mate) {
  if (e.dead) return;
  e.dead = true;
  e.wt = 0;
  MI_.kills++;
  const pr = e.k === 'dron';
  if (mate) {
    score += 100;
    radio('Dos', 'Blanco abajo');
  } else {
    kills++;
    const s = Math.round((250 + wave * 25) * e.K.pts);
    score += s;
    say(`${e.name} derribado: +${s}`);
    if (!pr && WM && !WM.dead && Math.random() < 0.5)
      radio('Dos', ['Buen tiro, Uno', 'Lo vi caer', 'Confirmado, cayó'][(Math.random() * 3) | 0]);
  }
  boom(e.pos, e.golpe ? 1.2 : 0.8, e.vel);
  throwDebris(e.pos, e.vel, 9);
  caeRoto(e, e.m, e.golpe ? Math.round(rnd(6, 9)) : Math.round(rnd(2, 4)));
  voz('Blanco destruido', 1);
  ev('baja');
  if (P.tgt === e) {
    P.tgt = null;
    P.lock = 0;
  }
}
/* un avion derribado se parte en el aire; lo mas grande sigue cayendo en llamas y explota contra el piso */
function caeRoto(e, m, n) {
  m.grp.updateMatrixWorld(true);
  e.roto = romperAvion(m, { p: e.pos.clone(), q: e.q.clone(), v: e.vel.clone(), w: V3(rnd(2), rnd(1), rnd(3)), golpe: e.golpe || e.pos.clone().add(V3(rnd(3), rnd(1), rnd(3))), aire: true, partes: n, fza: e.golpe ? 30 : 12 }); // prettier-ignore
  e.roto.caia = true;
  m.grp.visible = false;
}
/* true cuando ya no hace falta seguirlo */
function sigueRoto(e, max) {
  while (e.roto.sigue) e.roto = e.roto.sigue;
  if (!e.roto.fin) {
    e.pos.copy(e.roto.p);
    e.vel.copy(e.roto.v);
  }
  return e.roto.fin || e.roto.golpes > 0 || !!e.roto.moj || e.wt > max;
}
function stepEnemies(dt) {
  let atk = 0;
  for (let i = E.length - 1; i >= 0; i--) {
    const e = E[i],
      K = e.K;
    e.hitT = (e.hitT || 0) - dt;
    if (e.dead) {
      e.wt += dt;
      if (sigueRoto(e, 14)) {
        scene.remove(e.m.grp);
        E.splice(i, 1);
      }
      continue;
    }
    e.t -= dt;
    e.gcd -= dt;
    e.mcd -= dt;
    e.fcd -= dt;
    e.apu = Math.max(0, (e.apu || 0) - dt);
    const FO = typeof e.foe === 'object' ? (e.foe.dead ? P : e.foe) : e.foe === 'w' && WM && !WM.dead ? WM : P,
      big = FO.r || 0;
    t2.copy(FO.pos).sub(e.pos);
    const d = t2.length(),
      toP = t2.clone().divideScalar(d || 1),
      off = e.f.dot(toP),
      ang = e.pos.clone().sub(P.pos).normalize(),
      beh = P.dead ? -1 : AXF.clone().applyQuaternion(P.q).dot(ang),
      dp = e.pos.distanceTo(P.pos);
    let des = toP.clone(),
      want = K.want,
      k = K.g,
      inc = MS.find((m) => m.own && m.tgt === e && !m.fl && m.pos.distanceTo(e.pos) < 1600);
    if (K.pas) {
      des
        .set(e.f.x, 0, e.f.z)
        .normalize()
        .addScaledVector(V3(-e.f.z, 0, e.f.x), Math.sin(T * 0.16 + e.wob) * 0.25);
      des.y = clamp((e.alt0 ??= e.pos.y) - e.pos.y, -60, 60) * 0.004;
    } else if (e.st === 'corte') {
      des = e.brk.clone();
      want = K.want + 25;
      if (e.t <= 0) e.st = 'caza';
    } else if (P.dead && FO === P) {
      des.set(-toP.z, 0.05, toP.x);
    } else if (inc && inc.pos.distanceTo(e.pos) < 1300) {
      /* rompe hacia el haz y tira bengalas */ t3.copy(inc.vel).normalize();
      des.crossVectors(t3, AXU).multiplyScalar(e.f.dot(t1.crossVectors(t3, AXU)) > 0 ? 1 : -1);
      des.y = Math.sin(T * 1.3 + e.wob) * 0.4 - 0.12;
      want = K.want + 40;
      k = 1;
      if (e.fcd <= 0 && inc.pos.distanceTo(e.pos) < 460) {
        e.fcd = (K.fl ? 3.2 : 7) - SET.dif;
        dropFlares(e, 0);
      }
    } else if (beh > 0.93 && dp < 750) {
      /* defensiva: tijeras y viraje quebrado */ t1.crossVectors(e.f, AXU).normalize();
      const s = Math.sin(T * (K.fl ? 1.1 : 0.7) + e.wob);
      des.copy(e.f).addScaledVector(t1, Math.sign(s) * 1.5);
      des.y += K.fl ? Math.cos(T * 0.8 + e.wob) * 1.1 : 0.25;
      want = K.fl ? 140 : K.want + 20;
      k = Math.min(1, K.g + 0.12);
    } else {
      atk++;
      const tl = clamp(d / MUZ, 0, 1.4);
      des.copy(FO.pos).addScaledVector(FO.vel, tl).addScaledVector(e.vel, -tl).sub(e.pos);
      des.y += GRAV * 0.5 * tl * tl;
      if (atk > 2 && !big) {
        /* tactica de par: uno ataca, el resto toma altura y flanco */ des.x += Math.cos(e.wob + T * 0.2) * 800;
        des.y += 320;
        des.z += Math.sin(e.wob + T * 0.2) * 800;
      }
      des.normalize();
      if (K.delta && off < 0.35 && d < 1100 && !big) {
        /* el interceptor no se queda a virar: se aleja y vuelve */ e.st = 'corte';
        e.t = 4.5;
        e.brk = e.f.clone().setY(0.22).normalize();
      }
      want = K.delta ? K.want : clamp(140 + d * 0.05, 150, K.want + 35);
      const near = 250 + big * 6;
      if (d < near && off > 0.3) {
        e.st = 'corte';
        e.t = (big ? 5 : 2.2) + Math.random() * 1.5;
        e.brk = V3(Math.random() - 0.5, 0.35 + Math.random() * 0.3, Math.random() - 0.5)
          .addScaledVector(e.f, 0.8)
          .normalize();
      }
      if (off > 0.994 && d < 640 + big * 6 && e.gcd <= 0 && atk <= 2) {
        e.bur = 0.55;
        e.gcd = 3.1 - SET.dif * 0.6;
      }
      const tiro =
        !TR.pacificos &&
        off > 0.95 &&
        d > (big ? 450 : 900) &&
        d < 2700 &&
        e.mcd <= 0 &&
        !MS.some((m) => !m.own && m.tgt === FO);
      /* antes de tirarle al jugador lo ilumina un rato con el radar: hay tiempo de virar */
      if (tiro && FO === P && e.apu < 2.6 - SET.dif * 0.6) {
        e.apu += dt * 2;
        if ((e.pip = (e.pip || 0) - dt) < 0) {
          e.pip = 0.42;
          beep(1250, 0.05, 0.05, 0, 'square');
        }
      } else if (tiro) {
        e.apu = 0;
        e.mcd = (big ? 11 : 17) - SET.dif * 2.5;
        launch(e.pos.clone().addScaledVector(e.f, 7), e.vel, e.q, FO, 0);
        if (FO === P) {
          voz('¡Misil! ¡Misil!', 2);
        } else if (FO === WM) radio('Dos', 'Misil encima, rompo');
        else say(`Misil contra ${FO.name}`, 2.5);
      }
    }
    if (e.bur > 0) {
      e.bur -= dt;
      e.bc = (e.bc || 0) - dt;
      if (e.bc <= 0) {
        e.bc = 0.07;
        const j = K.aim * (1.25 - SET.dif * 0.22);
        t1.copy(e.f)
          .lerp(des, 0.6)
          .add(t3.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j))
          .normalize();
        shot(e.pos.clone().addScaledVector(e.f, 9), t1.clone(), e.vel, 0);
        if (dp < 900) ev('tiroE', e.pos);
      }
    }
    /* no estrellarse: altura necesaria para salir de la picada */ const gy = Math.max(
        groundH(e.pos.x, e.pos.z),
        groundH(e.pos.x + e.vel.x * 2, e.pos.z + e.vel.z * 2),
      ),
      sg = clamp(-e.vel.y / Math.max(e.sp, 1), -1, 1),
      R = (e.sp * e.sp) / (GRAV * 3.4),
      need = (sg > 0 ? R * (1 - Math.sqrt(1 - sg * sg)) + e.sp * sg * 1.1 : 0) + 125;
    if (e.pos.y - gy < need) {
      des.set(e.f.x, 0, e.f.z).normalize();
      des.y = 0.55;
      k = 1;
    }
    if (e.pos.y > 2900) des.y = Math.min(des.y, -0.1);
    if (e.sp < 88) {
      des.y = Math.min(des.y, -0.12);
      k = Math.min(k, 0.4);
    }
    for (const o of E)
      if (o !== e && !o.dead && o.pos.distanceTo(e.pos) < 70)
        des.addScaledVector(t1.copy(e.pos).sub(o.pos).normalize(), 0.6);
    des.normalize();
    const thr = e.sp < want - 4 ? 1.1 : e.sp < want + 12 ? 0.85 : 0.15;
    pilot(e, des, thr, k, dt);
    e.m.grp.position.copy(e.pos);
    e.m.grp.quaternion.copy(e.q);
    const ab = e.fd.ab[0];
    e.m.dm.uEmb.value = Math.max(0, e.m.dm.uEmb.value - dt * 0.3);
    if (e.n > 5.4 && e.pos.y < 3000 && Math.random() < dt * 40)
      emit(6, e.pos.x, e.pos.y + 0.8, e.pos.z, e.vel.x * 0.75, e.vel.y * 0.75, e.vel.z * 0.75, 0.2, 0.9);
    PO_.ab[0] = PO_.ab[1] = ab;
    PO_.de = e.fd.de;
    PO_.da = e.fd.da;
    PO_.dr = e.fd.dr;
    poseJet(e.m, PO_);
    verAvion(e.m, e.pos);
    if (e.hp < K.hp * 0.45) emit(0, e.pos.x, e.pos.y, e.pos.z, e.vel.x * 0.1, e.vel.y * 0.1, e.vel.z * 0.1, 2, 0.8);
    if (e.n > 4 && Math.random() < dt * 45)
      for (const s of [-1, 1]) {
        t1.set(s * 5.8, 0, 2.6)
          .applyQuaternion(e.q)
          .add(e.pos);
        emit(3, t1.x, t1.y, t1.z, 0, 0, 0, 1.4, 0.16);
      }
    if (e.pos.y < groundH(e.pos.x, e.pos.z) + 1 || (e.pos.y < 160 && hitBuilding(e.pos.x, e.pos.y, e.pos.z, 1))) {
      e.self = true;
      downed(e, true);
      continue;
    }
    if (dp < 9 && !P.dead) {
      downed(e);
      die('Colisión en el aire');
    }
  }
  if (
    ['combate', 'despegue', 'porta'].includes(mode) &&
    !E.length &&
    !P.dead &&
    (mode === 'combate' || (P.alt > 200 && !P.gnd))
  ) {
    waveT -= dt;
    if (waveT <= 0) {
      if (wave) resupply();
      spawnWave();
      waveT = 4;
    }
  }
}
let waveT = 3;
function resupply() {
  P.msl = Math.min(MXM(), P.msl + 4);
  for (const k of ['bomb', 'gbu', 'roc']) P.sto[k] = Math.min(LOD()[k] || 0, P.sto[k] + Math.ceil((LOD()[k] || 0) / 2));
  P.ammo = Math.min(675, P.ammo + 400);
  P.flares = Math.min(24, P.flares + 12);
  if (ast()) {
    P.hp = Math.min(100, P.hp + 40);
    P.fd.fuel = Math.min(fcap(), P.fd.fuel + (PLN().one ? 700 : 1500));
    const w = Object.keys(COMP).reduce((a, b) => (P.dm[a] > P.dm[b] ? a : b));
    if (P.dm[w] < 0.7) P.dm[w] = 0;
  }
}
