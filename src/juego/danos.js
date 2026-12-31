/* ---------- Daños por componentes ---------- */
const COMP = {
  eL: 'motor izquierdo',
  eR: 'motor derecho',
  wL: 'ala izquierda',
  wR: 'ala derecha',
  tail: 'estabilizadores',
  fin: 'derivas',
  hyd: 'sistema hidráulico',
  tank: 'tanque de combustible',
  avi: 'aviónica',
  can: 'cabina',
  gear: 'tren de aterrizaje',
};
function clearDamage(k) {
  if (!k || !k.dm) return;
  k.dm.uHN.value = 0;
  k.dm.uEmb.value = 0;
  k.hn = 0;
  k.dm.uCor.value.set(99, 99, 99, 99);
}
function addHole(k, l, r) {
  const d = k.dm,
    i = (k.hn = (k.hn || 0) + 1) - 1;
  d.uH.value[i % 14].set(l.x, l.y, l.z, r);
  d.uHN.value = Math.min(14, k.hn);
  d.uEmb.value = 1;
}
function compAt(l) {
  if (l.z < -5.2) return Math.random() < 0.5 ? 'avi' : 'can';
  if (Math.abs(l.x) > 2.5 && l.z < 5) return l.x < 0 ? 'wL' : 'wR';
  if (l.z > 5.6 && l.y > 0.7) return 'fin';
  if (l.z > 6 && Math.abs(l.x) > 2.1) return 'tail';
  if (l.z > 0.5) return Math.random() < 0.72 ? (l.x < 0 ? 'eL' : 'eR') : Math.random() < 0.5 ? 'hyd' : 'tail';
  return ['tank', 'hyd', 'tank', 'gear'][(Math.random() * 4) | 0];
}
const lp_ = V3();
function randomSkin(dir) {
  const l = randomSkin0(dir);
  if (PLN().one) {
    if (Math.abs(l.x) > 2.7) l.x *= 0.6;
    else if (l.y > 1) l.x = 0;
  }
  return l;
}
function randomSkin0(dir) {
  /* punto probable de impacto en el fuselaje, segun de donde viene */ const r = Math.random(),
    z = -7 + Math.random() * 15;
  if (r < 0.34) {
    const s = dir && Math.abs(dir.x) > 0.35 ? Math.sign(dir.x) : Math.random() < 0.5 ? -1 : 1;
    return lp_.set(s * (2.8 + Math.random() * 4.5), 0.4, -0.2 + Math.random() * 2.6);
  }
  if (r < 0.5)
    return lp_.set((Math.random() < 0.5 ? -1 : 1) * 1.72, 1 + Math.random() * 2.2, 5.6 + Math.random() * 1.6);
  const back = dir && dir.z > 0.4 ? 3 : 0,
    zz = clamp(z + back, -7.5, 7.4);
  return lp_.set(
    (Math.random() - 0.5) * (zz > -2.5 ? 4.4 : 1.2),
    (Math.random() < 0.5 ? 0.75 : -0.6) * (zz > -2.5 ? 1 : 0.8),
    zz,
  );
}
const compN = (k) =>
  PLN().one && (k === 'eL' || k === 'eR') ? 'motor' : PLN().one && k === 'fin' ? 'deriva' : COMP[k];
function damageComp(k, a) {
  const one = PLN().one;
  if (one && k === 'eR') k = 'eL';
  const d = P.dm,
    o = d[k];
  d[k] = Math.min(1, o + a);
  if (one && k === 'eL') d.eR = d.eL;
  const n = compN(k),
    cross = (v) => o < v && d[k] >= v;
  if (cross(0.25)) say(`Daño: ${n}`, 2.6);
  if ((k === 'eL' || k === 'eR') && cross(0.45)) {
    d[k === 'eL' ? 'fL' : 'fR'] = 1;
    if (one) d.fR = 1;
    say(`¡Fuego en ${n}! Matafuego con K / L3`, 4);
    voz(one ? 'Fuego, motor' : k === 'eL' ? 'Fuego, motor izquierdo' : 'Fuego, motor derecho', 3);
  }
  if (cross(0.999) && k[0] === 'e') {
    say(`${n[0].toUpperCase() + n.slice(1)} apagado`, 3);
    ev('apaga');
    ev('caut');
  }
  if (k === 'hyd' && cross(0.6)) {
    say('Falla hidráulica: mandos pesados, alas trabadas', 3.5);
    voz('Falla hidráulica', 3);
  }
  if (k === 'tank' && cross(0.2)) {
    say('Pérdida de combustible', 3);
    voz('Pérdida de combustible', 3);
  }
  if (k === 'avi' && cross(0.6)) {
    say('Radar y visor dañados', 3);
  }
  if ((k === 'wL' || k === 'wR') && cross(0.7)) {
    const i = k === 'wL' ? 0 : 1;
    arrancarAla(i);
    say(`¡Se arrancó la punta del ${n}!`, 4);
    voz('Daño estructural', 3);
  }
  if (k === 'fin' && cross(0.75)) {
    arrancarDeriva(one ? 0 : (Math.random() * 2) | 0);
  }
  if (k === 'gear' && cross(0.8)) say('Tren dañado: no va a trabar', 3);
}
/* se arranca de verdad: el pedazo de ala o de deriva sale volando y el avion queda sin el */
function trasArrancar(n) {
  throwDebris(P.pos, P.vel, n);
  ev('arranca');
  camS.sh = Math.max(camS.sh, 1.1);
  rumble(1, 0.8, 420);
}
function arrancarAla(i) {
  const K = G.pj;
  if (corteDe(K, i) < 50) return;
  const c = K.corte[0] - Math.random() * 0.9;
  arrancar(K, P.pos, P.q, P.vel, _c5.copy(P.w).applyQuaternion(P.q).clone(), (z, x) => z === i + 1 && x > c);
  cortar(K, i, c);
  trasArrancar(4);
}
function arrancarDeriva(i) {
  const K = G.pj;
  if (corteDe(K, 2 + i) < 50) return;
  const c = K.corte[1] + Math.random() * 0.5;
  arrancar(K, P.pos, P.q, P.vel, _c5.copy(P.w).applyQuaternion(P.q).clone(), (z, x, y) => z === i + 3 && y > c);
  cortar(K, 2 + i, c);
  trasArrancar(3);
}
/* un misil cerca levanta chapa: el panel sale volando y queda el agujero */
function tearOff(l) {
  arrancarPanel(G.pj, l, 0.75 + Math.random() * 0.5, P.pos, P.q, P.vel, V3(rnd(3), rnd(3), rnd(3)));
  trasArrancar(5);
}
function hurt(a, why, from) {
  if (P.dead || TR.dios) return;
  const big = a > 20,
    dir = from ? from.clone().sub(P.pos).normalize().applyQuaternion(q2.copy(P.q).invert()) : null;
  const n = big ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const l = randomSkin(dir).clone();
    addHole(G.pj, l, big ? 0.55 + Math.random() * 0.6 : 0.13 + Math.random() * 0.08);
    damageComp(
      compAt(l),
      big ? ((i ? 0.3 : 0.62) * (0.6 + Math.random() * 0.7) * a) / 40 : 0.07 + (Math.random() * 0.1 * a) / 5,
    );
    t1.copy(l).multiplyScalar(0.72).applyQuaternion(P.q).add(P.pos);
    for (let k = 0; k < (big ? 14 : 5); k++)
      emit(
        2,
        t1.x,
        t1.y,
        t1.z,
        P.vel.x * 0.7 + (Math.random() - 0.5) * 60,
        P.vel.y * 0.7 + (Math.random() - 0.5) * 60,
        P.vel.z * 0.7 + (Math.random() - 0.5) * 60,
        0.5 + Math.random() * 0.5,
        0.16,
      );
    if (big)
      for (let k = 0; k < 8; k++) emit(1, t1.x, t1.y, t1.z, P.vel.x * 0.8, P.vel.y * 0.8, P.vel.z * 0.8, 0.4, 1.6);
  }
  P.hp -= a * (big ? 0.8 : 0.75);
  if (big && P.hp > 0) for (let i = 0; i < 3; i++) beep(i % 2 ? 660 : 880, 0.13, 0.055, 0.6 + i * 0.17);
  if (big) tearOff(G.pj.dm.uH.value[(G.pj.hn - 1) % 14]);
  P.hurt = big ? 1 : 0.55;
  camS.sh = Math.max(camS.sh, big ? 1.5 : 0.5);
  rumble(big ? 1 : 0.6, 0.9, big ? 420 : 160);
  ev(big ? 'golpazo' : 'impacto');
  if (P.hp <= 0) die(why || 'Te derribaron');
}
function stepDamage(dt) {
  const d = P.dm,
    k = G.pj;
  k.dm.uEmb.value = Math.max(d.fL || d.fR ? 0.5 : 0, k.dm.uEmb.value - dt * 0.16);
  if (IN.ev.ext) {
    if (d.fL || d.fR) {
      if (P.ext > 0) {
        P.ext--;
        if (Math.random() < 0.85) {
          if (d.fL) d.eL = 1;
          if (d.fR) d.eR = 1;
          d.fL = d.fR = 0;
          P.fireT = 0;
          say('Fuego extinguido, motor cortado', 3);
          ev('mata');
        } else say('El matafuego no alcanzó: probá de nuevo', 3);
      } else say('Sin matafuegos', 2);
    }
  }
  if (d.fL || d.fR) {
    P.fireT += dt;
    for (const s of ['L', 'R'])
      if (d['f' + s]) {
        d['e' + s] = Math.min(1, d['e' + s] + dt * 0.018);
        if (P.fd.V > 290 && Math.random() < dt * 0.06) {
          d['f' + s] = 0;
          say('El viento apagó el fuego', 2.5);
        }
      }
    P.hp -= dt * 0.9;
    if (P.fireT > 14) voz('Fuego. Fuego. Eyecte', 7);
    if (P.fireT > 38 || P.hp <= 0) return die('El fuego alcanzó los tanques');
  }
  if (d.tank > 0) d.tank = Math.max(0, d.tank - dt * 0.006);
  /* limites estructurales */ const m = P.fd;
  if (PLN().one) {
    d.eR = d.eL = Math.max(d.eL, d.eR);
    d.fR = d.fL = Math.min(d.fL, d.fR);
    if (m.stl) m.stl[1] = m.stl[0] = Math.max(m.stl[0], m.stl[1]);
  }
  if (m.n > PLN().gl || m.n < -4) {
    damageComp(Math.random() < 0.5 ? 'wL' : 'wR', dt * (Math.abs(m.n) - PLN().gl + 0.6) * 0.22);
    if (T - (P.ovg || 0) > 3) {
      P.ovg = T;
      say('Sobrecarga estructural', 2);
      voz('Sobrecarga', 3);
    }
  }
  if (m.kias > 860) {
    damageComp(Math.random() < 0.5 ? 'fin' : 'tail', dt * (m.kias - 860) * 0.004);
    if (T - (P.ovs || 0) > 3) {
      P.ovs = T;
      say('Exceso de velocidad: la estructura vibra', 2);
      voz('Velocidad', 3);
    }
  }
  if ((d.wL >= 1 && d.wR < 1) || (d.wR >= 1 && d.wL < 1)) P.hp = Math.min(P.hp, 22);
  /* perdida de compresor por angulo de ataque extremo */ m.stl = m.stl || [0, 0];
  if (!ast() && m.al > 0.6 && Math.abs(m.be) > 0.12 && P.thr > 0.7 && Math.random() < dt * 0.5) {
    const i = (Math.random() * 2) | 0;
    if (m.stl[i] <= 0) {
      m.stl[i] = 5;
      say('Pérdida de compresor: bajá la nariz', 3);
      voz('Pérdida de compresor', 4);
      ev('bang');
      camS.sh = 1;
    }
  }
  /* combustible */ if (P.fd.fuel < PLN().bingo && !P.bingo) {
    P.bingo = 1;
    say(
      PLN().one
        ? 'Combustible mínimo: volvé a Aeroparque o buscá la cisterna'
        : 'Combustible mínimo: volvé a la pista, al portaaviones o a la cisterna',
      5,
    );
    voz('Combustible mínimo', 5);
  }
  if (P.fd.fuel <= 0 && P.bingo === 1) {
    P.bingo = 2;
    say('Sin combustible: planeá o eyectate (J)', 6);
    voz('Motores apagados', 5);
  }
  if (P.fd.fuel > PLN().bingo + 200) P.bingo = 0;
  /* piloto: tolerancia a G con maniobra anti-G */ const g = m.n;
  if (g > 4.8) P.gl -= (g - 4.4) * (ast() ? 0.028 : 0.042) * dt;
  else P.gl += dt * 0.24;
  if (g < -1.8) {
    P.red = Math.min(1, (P.red || 0) + dt * 0.4);
  } else P.red = Math.max(0, (P.red || 0) - dt * 0.7);
  P.gl = clamp(P.gl, ast() ? 0.3 : 0, 1);
  P.gray = clamp((0.85 - P.gl) * 1.15, 0, 1);
  if (P.gl <= 0 && P.loc <= 0) {
    P.loc = 4.2;
    say('G-LOC: perdiste el conocimiento', 3);
  }
  if (P.loc > 0) {
    P.loc -= dt;
    P.gray = 1;
    if (P.loc <= 0) P.gl = 0.35;
  }
  if (IN.ev.eject) {
    if (T < P.ejT) return eject();
    P.ejT = T + 1.8;
    say('Apretá de nuevo para eyectarte', 1.8);
  }
}
