/* ---------- Tutorial ---------- */
const stickT = () => (IN.src === 'pad' ? 'el stick izquierdo' : null);
/* cada paso habilita lo suyo y conserva lo anterior; lo que todavia no se enseño no responde */
const TUT_SIEMPRE = ['pause', 'ok', 'back', 'mu', 'md', 'mute', 'hud', 'labels'];
function permitido(id) {
  if (!TU || TU.i >= TUT.length || TUT_SIEMPRE.includes(id)) return true;
  if (TU.f) return false;
  return TUT.slice(0, TU.i + 1).some((q) => (q.k || []).includes(id));
}
/* saca de la entrada lo que no corresponde al paso, venga del mando, el teclado o la pantalla */
function trabarControles() {
  if (!TU || TU.i >= TUT.length || state !== 'fly') return;
  let no = false;
  const corta = (id, k) => {
    if (permitido(id)) return;
    if (IN[k] === true || Math.abs(IN[k]) > 0.3) no = true;
    IN[k] = typeof IN[k] === 'boolean' ? false : 0;
  };
  corta('pu', 'p');
  corta('rr', 'r');
  corta('yr', 'y');
  corta(IN.th > 0 ? 'thp' : 'thm', 'th');
  corta('gun', 'gun');
  corta('thm', 'brk');
  corta('look', 'look');
  for (const id in IN.ev)
    if (!permitido(id)) {
      delete IN.ev[id];
      no = true;
    }
  if (no && !TU.f && T > (TU.av || 0)) {
    TU.av = T + 3;
    say('Ese control se habilita en un paso más adelante', 2, 'traba');
    ev('no');
  }
}
const TUT = [
  {
    k: ['pu', 'pd', 'rl', 'rr'],
    t: (s) =>
      !s.a
        ? `Levantá la nariz: ${stickT() ? 'llevá el stick izquierdo hacia vos' : 'mantené ' + hint('pu')}`
        : `Ahora bajala: ${stickT() ? 'llevá el stick hacia adelante' : 'mantené ' + hint('pd')}`,
    ok(s) {
      if (P.pitch > 0.17) s.a = 1;
      if (s.a && P.pitch < -0.07) s.b = 1;
      return s.a && s.b;
    },
    b: (s) => (s.a ? 0.5 + clamp((0.17 - P.pitch) / 0.24, 0, 1) / 2 : clamp(P.pitch / 0.17, 0, 1) / 2),
  },
  {
    t: (s) =>
      !s.a
        ? `Inclinate a la derecha: ${stickT() ? 'stick a la derecha' : hint('rr')}`
        : `Ahora a la izquierda: ${stickT() ? 'stick a la izquierda' : hint('rl')}`,
    ok(s) {
      if (P.bank > 0.6) s.a = 1;
      if (s.a && P.bank < -0.6) s.b = 1;
      return s.a && s.b;
    },
    b: (s) => (s.a ? 0.5 + clamp((0.6 - P.bank) / 1.2, 0, 1) / 2 : clamp(P.bank / 0.6, 0, 1) / 2),
  },
  {
    k: ['thp', 'thm', 'brk'],
    /* media barra acelerando y la otra media frenando */
    t: (s) =>
      !s.a
        ? `Acelerá: mantené ${hint('thp')} hasta encender la postcombustión`
        : `Ahora frená: mantené ${hint('thm')} hasta bajar la potencia`,
    init(s) {
      s.t0 = P.thr;
    },
    ok(s) {
      if (P.thr > 1.02 && P.ab > 0.5) s.a = 1;
      if (s.a && P.thr < 0.25) s.b = 1;
      return s.a && s.b;
    },
    b: (s) =>
      s.a
        ? 0.5 + clamp((1.1 - P.thr) / 0.85, 0, 1) / 2
        : (clamp((P.thr - (s.t0 ?? 0.7)) / (1.05 - (s.t0 ?? 0.7)), 0, 1) * 0.8 + clamp(P.ab / 0.5, 0, 1) * 0.2) / 2,
  },
  {
    k: ['yl', 'yr', 'cam'],
    t: () =>
      P.thr < 0.55
        ? `Recuperá velocidad: mantené ${hint('thp')}`
        : 'Para virar, inclinate y tirá de la nariz. Pasá por los tres aros',
    init() {
      f_.copy(AXF).applyQuaternion(P.q).setY(0).normalize();
      const p = P.pos.clone();
      /* los aros van llevando de vuelta hacia la ciudad */
      let a = Math.atan2(f_.x, -f_.z);
      const c = Math.atan2(wx(1384) - p.x, -(wz(1000) - p.z)) - a,
        l = Math.sin(c) >= 0 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        a += [0, 0.7, Math.cos(c) > 0.3 ? -0.5 : 0.6][i] * l;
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
    k: ['gun', 'tgt', 'look'],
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
    k: ['msl'],
    t: () =>
      P.lock >= 1
        ? `¡BLOQUEADO! Lanzá el misil con ${hint('msl')}`
        : 'Mantené el blanco adelante hasta que el recuadro diga BLOQUEADO',
    init() {
      P.msl = 8;
      P.wp = 'msl';
      drone(1900);
    },
    ok: () => !E.length || E.every((e) => e.dead),
    step(s) {
      if (P.msl < 2) P.msl = 8;
      far(s, 1900);
    },
  },
  {
    k: ['flare'],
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
    k: ACTS.map((a) => a[0]).filter((q) => !['eject', 'time', 'wx', 'restart', 'foto', 'rep'].includes(q)),
    /* una cosa por vez, segun lo que haga falta en ese momento */
    t: (s) => {
      const v = P.fd.kias;
      /* una vez que frenaste no vuelve a retar por unos nudos de mas */
      s.fr = s.fr ? v > 145 : v > 168;
      if (P.gnd) return `Mantené ${hint('thm')} para frenar hasta detenerte`;
      if (!P.gearOn) return `Último paso: aterrizá en Aeroparque. Bajá el tren con ${hint('gear')}`;
      if (s.fr) return `Vas a ${Math.round(v)} nudos: mantené ${hint('thm')} para frenar hasta 140`;
      if (v < 118) return `Vas lento: dale potencia con ${hint('thp')}`;
      return 'Bien de velocidad. Llevá la cruz amarilla al centro y bajá con ella hasta la pista';
    },
    p: () => (P.gnd ? '' : 'Desde Pausa podés saltearlo.'),
    init() {
      P.pos.set(RWY.ax - RWY.dx * 2300, 175, RWY.az - RWY.dz * 2300);
      lookQ(P.q, V3(RWY.dx, 0.04, RWY.dz), AXU);
      P.vel.set(RWY.dx, 0, RWY.dz).multiplyScalar(70);
      P.w.set(0, 0, 0);
      P.thr = 0.32;
      P.tookOff = true;
      LN.t = 74;
      camS.init = false;
      havePrev = false;
    },
    ok: () => P.gnd && !P.skid && P.spd < 1.5 && enPista(),
    /* tocar afuera, irse de la pista o romper el tren: se repite el aterrizaje */
    mal() {
      if (P.skid) return P.gear > 0.5 || enPista() ? 'Se rompió el tren al tocar' : 'Aterrizaste fuera de la pista';
      if (!P.gnd || enPista()) return '';
      const [t] = pistaLocal();
      return t > RWY.len ? 'Te pasaste de la pista' : TU.s.toco ? 'Te saliste de la pista' : 'Aterrizaste fuera de la pista'; // prettier-ignore
    },
    step(s) {
      if (P.gnd && enPista()) s.toco = 1;
      OBJ = { pos: V3(RWY.ax, RWY.y, RWY.az), n: 'Aeroparque' };
    },
  },
];
/* a lo largo y a lo ancho de la pista de Aeroparque */
function pistaLocal() {
  const x = P.pos.x - RWY.ax,
    z = P.pos.z - RWY.az;
  return [x * RWY.dx + z * RWY.dz, x * RWY.dz - z * RWY.dx];
}
function enPista() {
  const [t, l] = pistaLocal();
  return t > -10 && t < RWY.len + 4 && Math.abs(l) < 25;
}
/* el paso salio mal: se explica por que y arranca de nuevo solo */
function fallarPaso(por, seg) {
  if (!TU || TU.f) return;
  TU.f = { por, t: seg };
  TU.d = 0;
  fanfarria(0);
  voz('Misión fallida', 1);
}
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
  if (!TU || TU.i >= TUT.length) return;
  if (TU.f) {
    TU.f.t -= dt;
    /* se funde a negro y vuelve a empezar */
    if (TU.f.t < 0.6) FUN = Math.max(FUN, 1.05 - TU.f.t / 0.6);
    if (P.gnd) P.thr = 0;
    if (TU.f.t <= 0) {
      start('tutorial', TU.i);
      FUN = 1.4;
    }
    return;
  }
  if (P.dead) return fallarPaso(P.why, 4.5);
  stepGates();
  const q = TUT[TU.i];
  if (TU.d > 0) {
    TU.d -= dt;
    if (TU.d <= 0) tutNext();
    return;
  }
  q.step?.(TU.s);
  const mal = q.mal?.();
  if (mal) return fallarPaso(mal, 2.6);
  if (q.ok(TU.s, dt)) {
    TU.d = 1.5;
    beep(784, 0.1, 0.05, 0, 'sine');
    beep(1046, 0.16, 0.05, 0.1, 'sine');
  }
}
