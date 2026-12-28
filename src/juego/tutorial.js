/* ---------- Tutorial ---------- */
const stickT = () => (IN.src === 'pad' ? 'el stick izquierdo' : null);
const TUT = [
  {
    t: () =>
      stickT()
        ? 'Llevá el stick izquierdo hacia vos para subir y hacia adelante para bajar'
        : `Apretá ${hint('pu')} para levantar la nariz y ${hint('pd')} para bajarla`,
    ok(s) {
      if (P.pitch > 0.28) s.a = 1;
      if (P.pitch < -0.12) s.b = 1;
      return s.a && s.b;
    },
    p: (s) => `${s.a ? 'Subiste. ' : ''}${s.b ? 'Bajaste.' : ''}`,
  },
  {
    t: () =>
      stickT() ? 'Llevá el stick a los costados para inclinar las alas' : `Inclinate con ${hint('rl')} y ${hint('rr')}`,
    ok(s) {
      if (P.bank > 0.9) s.a = 1;
      if (P.bank < -0.9) s.b = 1;
      return s.a && s.b;
    },
    p: (s) => `${s.b ? 'Izquierda. ' : ''}${s.a ? 'Derecha.' : ''}`,
  },
  {
    t: () => `Mantené ${hint('thp')} hasta encender la postcombustión. Con ${hint('thm')} bajás la potencia`,
    ok(s, dt) {
      s.n = P.ab > 0.8 ? (s.n || 0) + dt : 0;
      return s.n > 1;
    },
  },
  {
    t: () => 'Para virar, inclinate y tirá de la nariz. Pasá por los tres aros',
    init() {
      f_.copy(AXF).applyQuaternion(P.q).setY(0).normalize();
      const p = P.pos.clone();
      let a = Math.atan2(f_.x, -f_.z);
      for (let i = 0; i < 3; i++) {
        a += [0, 0.7, -0.5][i];
        const v = V3(Math.sin(a), 0, -Math.cos(a));
        p.addScaledVector(v, i ? 950 : 900);
        addGate(p.x, clamp(P.pos.y, 380, 900) + [0, 40, -20][i], p.z, v, 62);
      }
    },
    ok: () => !GATES.length,
    p: () => `Faltan ${GATES.length}`,
    step() {
      if (GATES[0]) OBJ = { pos: GATES[0].pos, n: '' };
    },
  },
  {
    t: () => `Acercate al blanco naranja, poné la mira sobre el círculo y dispará con ${hint('gun')}`,
    init(s) {
      drone(850);
    },
    ok: () => !E.length || E.every((e) => e.dead),
    step(s) {
      if (P.ammo < 100) P.ammo = 675;
      far(s, 850);
    },
  },
  {
    t: () =>
      P.lock >= 1
        ? `¡BLOQUEADO! Lanzá el misil con ${hint('msl')}`
        : 'Mantené el blanco adelante hasta que el recuadro diga BLOQUEADO',
    init() {
      P.msl = 8;
      drone(1900);
    },
    ok: () => !E.length || E.every((e) => e.dead),
    step(s) {
      if (P.msl < 2) P.msl = 8;
      far(s, 1900);
    },
  },
  {
    t: (s) =>
      s.hit
        ? `Ese te alcanzaba. Tirá bengalas (${hint('flare')}) y virá fuerte cuando aparezca MISIL`
        : `Viene un misil de práctica: tirá bengalas con ${hint('flare')} y virá fuerte`,
    init(s) {
      s.w = 3;
    },
    ok(s, dt) {
      P.flares = Math.max(P.flares, 12);
      if (!s.m) {
        s.w -= dt;
        if (s.w <= 0) {
          f_.copy(AXF).applyQuaternion(P.q);
          r_.copy(AXR).applyQuaternion(P.q);
          const p = P.pos.clone().addScaledVector(f_, -1500).addScaledVector(r_, 700);
          p.y += 120;
          const v = P.pos.clone().sub(p).normalize();
          lookQ(q2, v, AXU);
          s.m = launch(p, v.clone().multiplyScalar(260), q2.clone(), P, 0);
          s.m.prac = true;
          s.hit = false;
          voz('¡Misil! ¡Misil!', 1);
        }
      } else if (!MS.includes(s.m)) {
        if (s.m.hitP) {
          s.hit = true;
          s.m = null;
          s.w = 3;
        } else return true;
      }
    },
  },
  {
    t: () =>
      P.gnd
        ? 'Frená hasta detenerte'
        : P.gear > 0.5
          ? 'Seguí las agujas amarillas hasta la pista, a unos 135 nudos'
          : `Último paso: aterrizá en Aeroparque. Bajá el tren con ${hint('gear')}. Desde Pausa podés saltearlo`,
    init() {
      P.pos.set(RWY.ax - RWY.dx * 2300, 175, RWY.az - RWY.dz * 2300);
      lookQ(P.q, V3(RWY.dx, 0.04, RWY.dz), AXU);
      P.vel.set(RWY.dx, 0, RWY.dz).multiplyScalar(82);
      P.w.set(0, 0, 0);
      P.thr = 0.55;
      P.tookOff = true;
      LN.t = 74;
      camS.init = false;
      havePrev = false;
    },
    ok: () => P.gnd && P.spd < 1.5,
    step() {
      OBJ = { pos: V3(RWY.ax, RWY.y, RWY.az), n: 'Aeroparque' };
    },
  },
];
function drone(d) {
  f_.copy(AXF).applyQuaternion(P.q).setY(0).normalize();
  const p = P.pos.clone().addScaledVector(f_, d);
  p.y = clamp(P.pos.y + 20, 420, 1100);
  spawnE('dron', p, f_.clone(), {});
}
function far(s, d) {
  const e = E.find((q) => !q.dead);
  if (e && e.pos.distanceTo(P.pos) > 3600) {
    scene.remove(e.m.grp);
    E.length = 0;
    P.tgt = null;
    drone(d);
  }
}
function tutNext() {
  TU.i++;
  TU.s = {};
  TU.d = 0;
  OBJ = null;
  clearGates();
  E.forEach((e) => scene.remove(e.m.grp));
  E.length = 0;
  if (TU.i >= TUT.length) {
    SET.tut = true;
    saveSet();
    endPanel('Tutorial completo', 'Ya sabés volar, pelear y aterrizar. Te espera la primera misión.', 0, () =>
      startMission(0),
    );
    return;
  }
  TUT[TU.i].init?.(TU.s);
}
function stepTut(dt) {
  if (!TU || TU.i >= TUT.length || P.dead) return;
  stepGates();
  const q = TUT[TU.i];
  if (TU.d > 0) {
    TU.d -= dt;
    if (TU.d <= 0) tutNext();
    return;
  }
  q.step?.(TU.s);
  if (q.ok(TU.s, dt)) {
    TU.d = 1.5;
    beep(1046, 0.1, 0.08);
    beep(1568, 0.16, 0.08, 0.1);
  }
}
