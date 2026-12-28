/* ---------- Numeral: compañero de ala ---------- */
let WM = null;
function radio(q, t, w = 1) {
  say(`${q}: «${t}»`, 3);
  voz(t, 4, w, 1);
}
function spawnWing() {
  if (WM || !SET.numeral) return;
  const W_ = G.wmjs || (G.wmjs = {}),
    k = W_[P.av] || (W_[P.av] = P.av === 'f16' ? buildF16() : buildPlayerJet());
  scene.add(k.grp);
  k.grp.visible = true;
  clearDamage(k);
  f_.copy(AXF).applyQuaternion(P.q);
  r_.copy(AXR).applyQuaternion(P.q);
  const pos = P.pos.clone().addScaledVector(r_, 34).addScaledVector(f_, -30);
  pos.y = Math.max(pos.y, groundH(pos.x, pos.z) + 120);
  WM = {
    m: k,
    pos,
    vel: P.vel.clone(),
    f: f_.clone(),
    up: V3(0, 1, 0),
    q: P.q.clone(),
    sp: Math.max(P.spd, 130),
    hp: 100,
    tr: 0,
    gcd: 2,
    mcd: 9,
    st: 0,
    n: 1,
    dead: false,
    sw: 0,
    ab: 0,
    wob: Math.random() * 9,
  };
  radio('Dos', 'En posición, a tu derecha');
}
function wingDown() {
  if (!WM || WM.dead) return;
  WM.dead = true;
  WM.wt = 0;
  boom(WM.pos, 1.2, WM.vel);
  throwDebris(WM.pos, WM.vel, 9);
  radio('Dos', 'Me dieron, me eyecto');
}
function clearWing() {
  if (WM) {
    scene.remove(WM.m.grp);
    WM = null;
  }
}
function stepWing(dt) {
  if (!WM) {
    if (
      SET.numeral &&
      !P.dead &&
      !P.gnd &&
      P.alt > 90 &&
      !['libre', 'tutorial'].includes(mode) &&
      !(MI && MI.m.wing === false) &&
      T > (P.wmT || 0)
    )
      spawnWing();
    return;
  }
  const w = WM,
    k = w.m;
  if (w.dead) {
    w.wt += dt;
    w.vel.y -= GRAV * dt;
    w.pos.addScaledVector(w.vel, dt);
    q1.setFromAxisAngle(AXF, 4 * dt);
    w.q.multiply(q1);
    k.grp.position.copy(w.pos);
    k.grp.quaternion.copy(w.q);
    emit(1, w.pos.x, w.pos.y, w.pos.z, 0, 0, 0, 0.5, 1.6);
    emit(0, w.pos.x, w.pos.y, w.pos.z, 0, 0, 0, 3.5, 1.6);
    if (w.pos.y < groundH(w.pos.x, w.pos.z) || w.wt > 12) {
      boom(w.pos, 1.5);
      clearWing();
      P.wmT = T + 45;
    }
    return;
  }
  w.gcd -= dt;
  w.mcd -= dt;
  f_.copy(AXF).applyQuaternion(P.q);
  r_.copy(AXR).applyQuaternion(P.q);
  let tg = null,
    bd = 3600;
  for (const e of E)
    if (!e.dead) {
      const q = e.pos.distanceTo(w.pos) + (e === P.tgt ? 900 : 0) - (e.foe === 'w' ? 300 : 0);
      if (q < bd) {
        bd = q;
        tg = e;
      }
    }
  let des,
    want,
    inc = MS.find((m) => !m.own && m.tgt === w && m.pos.distanceTo(w.pos) < 1300);
  if (inc) {
    des = V3().crossVectors(t3.copy(inc.vel).normalize(), AXU);
    des.y = -0.15;
    want = 220;
    if (!w.fl || T - w.fl > 4) {
      w.fl = T;
      dropFlares(w, 1);
    }
  } else if (tg) {
    const d = tg.pos.distanceTo(w.pos),
      tl = clamp(d / MUZ, 0, 1.3);
    des = tg.pos.clone().addScaledVector(tg.vel, tl).addScaledVector(w.vel, -tl).sub(w.pos).normalize();
    want = clamp(145 + d * 0.05, 150, 225);
    const off = w.f.dot(t3.copy(tg.pos).sub(w.pos).normalize());
    if (off > 0.994 && d < 600 && w.gcd <= 0) {
      w.bur = 0.45;
      w.gcd = 3.4;
    }
    if (off > 0.96 && d > 600 && d < 2500 && w.mcd <= 0) {
      w.mcd = 26;
      launch(w.pos.clone().addScaledVector(w.f, 6), w.vel, w.q, tg, 2);
      radio('Dos', 'Fox dos');
    }
    if (d < 110) des.y += 0.8;
    if (w.bur > 0) {
      w.bur -= dt;
      w.bc = (w.bc || 0) - dt;
      if (w.bc <= 0) {
        w.bc = 0.07;
        shot(
          w.pos.clone().addScaledVector(w.f, 8),
          t1
            .copy(des)
            .add(t3.set((Math.random() - 0.5) * 0.022, (Math.random() - 0.5) * 0.022, (Math.random() - 0.5) * 0.022))
            .normalize()
            .clone(),
          w.vel,
          2,
        );
      }
    }
  } else {
    /* formacion cerrada */ const s = P.pos.clone().addScaledVector(r_, 21).addScaledVector(f_, 7);
    s.y -= 0.6;
    const e = s.sub(w.pos),
      d = e.length(),
      al = e.dot(f_);
    des =
      d > 160
        ? e.normalize()
        : f_.clone().multiplyScalar(60).add(e.addScaledVector(f_, -al).multiplyScalar(0.9)).normalize();
    want = P.spd + clamp(al * 0.55, -45, 70);
  }
  const fl = groundH(w.pos.x, w.pos.z);
  if (w.pos.y + w.vel.y * 2 < fl + (tg ? 120 : 22)) {
    des.y = Math.max(des.y, 0.35);
  }
  if (w.pos.distanceTo(P.pos) < 13) des.addScaledVector(t3.copy(w.pos).sub(P.pos).normalize(), 0.5);
  des.normalize();
  const thr = w.sp < want ? 1 : 0.1,
    en = energy(WG, w.sp, w.vel.y, w.pos.y * MPU, w.tr, dt, thr),
    an = w.f.angleTo(des),
    st = Math.min(an, en.rate * 0.85 * dt * clamp(an * 7, 0.1, 1));
  w.tr = damp(w.tr, st / dt, 6, dt);
  w.n = damp(w.n, en.n, 5, dt);
  t1.copy(w.f);
  if (an > 1e-3) w.f.lerp(des, clamp(st / an, 0, 1)).normalize();
  t2.copy(w.f)
    .sub(t1)
    .multiplyScalar(1 / Math.max(dt, 0.001));
  if (!tg && w.pos.distanceTo(P.pos) < 90) t3.copy(AXU).applyQuaternion(P.q);
  else {
    t3.copy(t2).multiplyScalar(5).add(AXU);
  }
  t3.addScaledVector(w.f, -t3.dot(w.f)).normalize();
  w.up.lerp(t3, 1 - Math.exp(-3 * dt)).normalize();
  w.sp = !tg && w.pos.distanceTo(P.pos) < 260 ? damp(w.sp, want, 1.6, dt) : en.sp;
  w.vel.copy(w.f).multiplyScalar(w.sp);
  w.pos.addScaledVector(w.vel, dt);
  lookQ(w.q, w.f.clone(), w.up.clone());
  k.grp.position.copy(w.pos);
  k.grp.quaternion.copy(w.q);
  k.grp.updateMatrixWorld(true);
  w.ab = damp(w.ab, (tg && thr > 0.5) || P.ab > 0.5 ? 1 : 0, 3, dt);
  w.sw = damp(w.sw, tab(SWEEP, (w.sp * MPU) / 335), 1, dt);
  poseJet(k, {
    sw: w.sw,
    n: w.n,
    flap: 0,
    de: (w.n - 1) * -0.05,
    da: 0,
    dr: 0,
    brk: 0,
    gear: P.gear > 0.5 && !tg ? P.gear : 0,
    ab: [w.ab, w.ab],
    pow: [0.9, 0.9],
    h: w.pos.y * MPU,
  });
  if (w.hp < 50) emit(0, w.pos.x, w.pos.y, w.pos.z, w.vel.x * 0.2, w.vel.y * 0.2, w.vel.z * 0.2, 1.6, 0.6);
  if (w.n > 4.6 && Math.random() < dt * 50)
    for (const s of [-1, 1]) {
      t1.set(s * 5.8, 0.4, 2)
        .applyQuaternion(w.q)
        .add(w.pos);
      emit(3, t1.x, t1.y, t1.z, 0, 0, 0, 0.9, 0.11);
    }
}
