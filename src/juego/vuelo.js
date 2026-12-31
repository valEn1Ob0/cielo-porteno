/* ---------- Eyeccion ---------- */
function eject() {
  if (P.dead || (P.gnd && P.cat)) return;
  u_.copy(AXU).applyQuaternion(P.q);
  P.dead = true;
  P.deadT = 0;
  P.why = coastDist(P.pos.x, P.pos.z) < 0 ? 'Te eyectaste sobre el río' : 'Te eyectaste';
  const b = t2.set(0, 1.1, -6.2).multiplyScalar(0.72).applyQuaternion(P.q).add(P.pos); // prettier-ignore
  P.ej = {
    t: 0,
    p: b.clone(),
    /* el cañon del asiento lo saca y el cohete termina de alejarlo */
    v: P.vel.clone().addScaledVector(u_, 13),
    up: u_.clone(),
    jp: P.pos.clone(),
    jv: P.vel.clone(),
    jq: P.q.clone(),
    jw: V3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2),
    gone: false,
    q: P.q.clone(),
    eje: u_.clone(),
    gi: 0,
    ts: -1,
  };
  G.chute.piso = undefined;
  soltarCabina(b);
  ev('eyec');
  camS.sh = 1.5;
  rumble(1, 1, 700);
  for (let i = 0; i < 26; i++)
    emit(1, b.x, b.y, b.z, P.vel.x * 0.7 + rnd(5), P.vel.y + 10 + Math.random() * 20, P.vel.z * 0.7 + rnd(5), 0.4, 0.8);
  G.chute.visible = true;
  guardarRecord();
  if (mode !== 'libre') onDead(9500);
}
/* el vidrio vuela un instante antes que el asiento */
function soltarCabina(b) {
  const K = G.pj;
  if (!K.vi) return;
  K.vi.visible = false;
  const m = new THREE.Mesh(K.vi.geometry, K.vi.material),
    g = new THREE.Group(),
    c = K.vi.geometry.boundingSphere?.center || V3();
  m.position.copy(c).negate();
  g.add(m);
  g.scale.setScalar(0.72);
  g.position.copy(b);
  g.quaternion.copy(P.q);
  scene.add(g);
  P.ej.vid = { g, v: P.vel.clone().multiplyScalar(0.93).addScaledVector(u_, 17), w: V3(rnd(5), rnd(2), rnd(3)) };
}
const _ax = V3(),
  _ax2 = V3();
function stepEject(dt) {
  const e = P.ej;
  if (!e) return;
  const c = G.chute;
  e.t += dt;
  const t = e.t,
    agua = coastDist(e.p.x, e.p.z) < 0,
    techo = e.ts < 0 ? techoBajo(e.p.x, e.p.z, e.p.y) : e.piso,
    gy = agua ? olaY(e.p.x, e.p.z) - 0.35 : techo,
    op = sstep(PARA.boca, PARA.llena, t);
  if (e.ts < 0) {
    /* viento y freno: el asiento corta el aire, el chico frena algo, el grande lo clava */
    t1.copy(e.v).sub(t2.copy(P.fd.wind).divideScalar(MPU));
    const dr = 0.0035 + 0.011 * sstep(PARA.freno, 0.6, t) * (t < PARA.suelta ? 1 : 0.2) + 0.012 * sstep(PARA.estira, PARA.boca, t) + 0.33 * op * op, // prettier-ignore
      vr = t1.length();
    e.tiron = Math.min(7.5 * GRAV, dr * vr * vr);
    e.v.addScaledVector(t1, (-e.tiron * dt) / Math.max(vr, 0.1));
    e.v.y -= GRAV * dt;
    if (t < 0.42) {
      e.v.addScaledVector(e.up, 62 * dt);
      for (let k = 0; k < 3; k++) {
        t2.copy(e.p).addScaledVector(e.up, -0.8);
        emit(k ? 0 : 4, t2.x, t2.y, t2.z, e.v.x * 0.9 - e.up.x * 14 + rnd(2), e.v.y - e.up.y * 14, e.v.z * 0.9 - e.up.z * 14 + rnd(2), k ? 0.9 : 0.12, k ? 0.5 : 0.7); // prettier-ignore
      }
    }
    /* con la tela abierta se maneja tirando de las bandas */
    if (op > 0.9) {
      e.gi = damp(e.gi, IN.r * 1.1, 2, dt);
      e.dir = (e.dir ?? Math.atan2(e.v.x, -e.v.z)) + e.gi * dt;
      e.v.x += (Math.sin(e.dir) * 3.4 * (1 - IN.p * 0.8) + P.fd.wind.x / MPU - e.v.x) * dt * 0.9;
      e.v.z += (-Math.cos(e.dir) * 3.4 * (1 - IN.p * 0.8) + P.fd.wind.z / MPU - e.v.z) * dt * 0.9;
    }
    e.p.addScaledVector(e.v, dt);
    if (op > 0.95 && e.p.y > gy + 1 && hitBuilding(e.p.x, e.p.y, e.p.z, 0.8)) {
      /* contra una pared: resbala */
      e.p.addScaledVector(e.v, -dt * 2);
      e.v.x *= -0.4;
      e.v.z *= -0.4;
      e.dir = (e.dir || 0) + 2.2;
    }
    /* hacia donde queda la tela: contra el viento relativo, y despues arriba con balanceo */
    _ax.copy(t1).multiplyScalar(-1);
    _ax.y += GRAV * 0.9;
    _ax.normalize();
    if (t < PARA.freno) _ax.copy(e.up);
    const ba = op * Math.exp(-(t - PARA.llena) * 0.16);
    _ax.x += Math.sin(t * 1.35) * 0.3 * ba + Math.sin(e.dir || 0) * 0.05 + e.gi * Math.cos(e.dir || 0) * 0.22;
    _ax.z += Math.cos(t * 1.18) * 0.24 * ba + e.gi * Math.sin(e.dir || 0) * 0.22;
    e.eje.lerp(_ax.normalize(), 1 - Math.exp(-(t < PARA.suelta ? 5 : 3.2) * dt)).normalize();
    if (t > PARA.boca && !e.son) {
      e.son = 1;
      sfx('suelta', 1);
      ev('racha', e.p.clone());
    }
    if (t > PARA.llena - 0.25 && e.son === 1) {
      e.son = 2;
      camS.sh = Math.max(camS.sh, 1.1);
      rumble(0.8, 0.7, 260);
      ev('golpazo', e.p.clone());
    }
    if (e.p.y < gy + 0.55) {
      e.ts = 0;
      e.piso = gy;
      e.agua = agua;
      e.p.y = gy + 0.55;
      if (agua) {
        splash(e.p, 0.5, t1.copy(e.v).multiplyScalar(0.3), 0.5);
        ev('agua', e.p.clone(), 0.7);
        if (mode === 'libre') say('Caíste al río: te levanta una lancha', 3.5);
      } else {
        dust(e.p.x, gy, e.p.z, 1.2, 5);
        ev('choque', e.p.clone());
      }
      c.piso = gy;
      e.v.set(0, 0, 0);
      if (op < 0.8) P.why = 'El paracaídas no llegó a abrirse';
      else if (mode === 'libre') {
        aPieDesde(e);
        /* la tela cae hacia un costado despejado, adelante del piloto, y no adentro de una pared */
        const m = e.dir || 0;
        for (const g of [0.6, -0.6, 1.3, -1.3, 0, 2.2, -2.2, 3.1]) {
          const x = Math.sin(m + g),
            z = -Math.cos(m + g);
          if ([3, 6, 9].some((d) => hitBuilding(e.p.x + x * d, gy + 1, e.p.z + z * d, 1.5))) continue;
          e.dir = m + g - Math.PI / 2;
          break;
        }
      }
    }
  } else {
    e.ts += dt;
    e.eje.lerp(AXU, 1 - Math.exp(-3 * dt)).normalize();
    if (e.agua) e.p.y = olaY(e.p.x, e.p.z) + 0.2;
  }
  c.position.copy(e.p);
  _ax2.set(Math.sin(e.dir ?? Math.atan2(e.up.x, -e.up.z) ?? 0), 0, -Math.cos(e.dir ?? 0));
  if (t < PARA.suelta) {
    /* todavia en el asiento: conserva la postura del avion y el freno lo va girando */
    _ax2.copy(AXF).applyQuaternion(e.q);
  }
  _ax2.addScaledVector(e.eje, -_ax2.dot(e.eje)).normalize();
  if (_ax2.lengthSq() < 0.5) _ax2.set(1, 0, 0);
  lookQ(q2, _ax2.clone(), e.eje);
  c.quaternion.slerp(q2, t < 0.05 ? 1 : 1 - Math.exp(-7 * dt));
  formaChute(t, e.ts, e.agua);
  e.par = e.ts < 0 ? Math.max(t, 0.01) : -Math.max(e.ts, 0.01);
  /* asiento: con el piloto hasta que se suelta, y despues cae solo */
  const s = c.asi;
  if (t < PARA.suelta) {
    s.visible = true;
    s.position.set(0, -0.95, 0.08).applyQuaternion(c.quaternion).add(e.p);
    s.quaternion.copy(c.quaternion);
    e.av = e.v.clone();
    e.aw = V3(rnd(4), rnd(2), rnd(4));
  } else if (s.visible) {
    if (e.av.lengthSq() > 0) e.av.addScaledVector(e.av, -0.004 * e.av.length() * dt).y -= GRAV * dt;
    s.position.addScaledVector(e.av, dt);
    q1.set((e.aw.x * dt) / 2, (e.aw.y * dt) / 2, (e.aw.z * dt) / 2, 1).normalize();
    s.quaternion.multiply(q1).normalize();
    const y = pisoDe(s.position.x, s.position.z);
    if (s.position.y < Math.max(y, -0.5) + 0.2) {
      if (y < -1) {
        splash(s.position, 0.3);
        s.visible = false;
      } else {
        s.position.y = y + 0.2;
        if (e.av.y < -3) ev('choque', s.position.clone());
        e.av.set(0, 0, 0);
        e.aw.set(0, 0, 0);
      }
    }
  }
  if (e.vid) {
    const k = e.vid;
    k.v.addScaledVector(k.v, -0.012 * k.v.length() * dt).y -= GRAV * dt;
    k.g.position.addScaledVector(k.v, dt);
    k.g.quaternion.multiply(q1.set((k.w.x * dt) / 2, (k.w.y * dt) / 2, (k.w.z * dt) / 2, 1).normalize()).normalize();
    if (k.g.position.y < pisoDe(k.g.position.x, k.g.position.z) || t > 14) {
      scene.remove(k.g);
      e.vid = null;
    }
  }
  if (!e.gone) {
    e.jv.y -= GRAV * 0.7 * dt;
    e.jp.addScaledVector(e.jv, dt);
    q1.set((e.jw.x * dt) / 2, (e.jw.y * dt) / 2, (e.jw.z * dt) / 2, 1).normalize();
    e.jq.multiply(q1).normalize();
    const g = G.pj.grp;
    g.visible = true;
    g.position.copy(e.jp);
    g.quaternion.copy(e.jq);
    if (Math.random() < 0.7) emit(0, e.jp.x, e.jp.y, e.jp.z, e.jv.x * 0.2, e.jv.y * 0.2, e.jv.z * 0.2, 3, 1.1);
    const y = groundH(e.jp.x, e.jp.z);
    if (e.jp.y < y || (e.jp.y < 190 && hitBuilding(e.jp.x, e.jp.y, e.jp.z, 1))) {
      const wat = coastDist(e.jp.x, e.jp.z) < 0,
        pared = e.jp.y > y + 3;
      e.gone = true;
      g.visible = false;
      boom(e.jp, wat ? 0.9 : 1.8);
      if (wat) splash(e.jp, 3);
      if (G.pj.vi) G.pj.vi.visible = true;
      f_.copy(e.jv).normalize();
      romperAvion(G.pj, { p: e.jp.clone(), q: e.jq.clone(), v: e.jv.clone(), w: e.jw.clone(), golpe: e.jp.clone().addScaledVector(f_, 4), n: pared ? V3(-f_.x, 0.1, -f_.z).normalize() : AXU.clone() }); // prettier-ignore
      throwDebris(e.jp, V3(0, 30, 0), 12);
    }
  }
}
/* con trucos de la consola no hay record */
function guardarRecord() {
  if (score <= best || hayTrucos()) return;
  best = score;
  try {
    localStorage.setItem('cieloporteno_rec', best);
  } catch (e) {}
}
function die(why) {
  if (P.dead) return;
  if (TR.dios || (TR.rebote && /suelo|edificio|río|tierra|portaaviones/.test(why))) return rebotar(why);
  P.dead = true;
  CINE.on = false;
  P.ej = null;
  P.hp = 0;
  P.why = why;
  P.deadT = 0;
  P.ag = null;
  const agua = enAgua(P.pos) && P.pos.y < 20 && !P.deck && !surface(P.pos.x, P.pos.z),
    pared = /edificio|isla/.test(why),
    aire = !agua && !pared && !P.gnd && P.alt > 9;
  G.pj.grp.visible = agua;
  P.roto = null;
  if (agua) chocarAgua();
  else {
    const vel = P.vel.clone(),
      f = t1.copy(vel).normalize(),
      golpe = P.pos.clone().addScaledVector(f, aire ? rnd(2) : 5),
      /* contra que choco: el piso, o la pared que tenia adelante */
      n = pared ? V3(-f.x, 0.12, -f.z).normalize() : AXU.clone();
    boom(aire ? P.pos : golpe, aire ? 1.2 : 1.8, vel);
    if (!aire && !pared && golpe.y < P.gy) golpe.y = P.gy;
    P.roto = romperAvion(G.pj, { p: P.pos.clone(), q: P.q.clone(), v: vel, w: P.w.clone().applyQuaternion(P.q), golpe, n: aire ? null : n, aire, partes: aire ? 6 : 0, fza: 22 }); // prettier-ignore
    if (aire) P.roto.caia = true;
    throwDebris(P.pos, P.vel, aire ? 14 : 22);
    ev('arranca', P.pos.clone(), 1);
    /* el avion entra: el agujero sigue para adentro */
    if (P.spd > 60 && !aire) hurtAt(t2.copy(P.vel).setLength(9).add(P.pos).clone(), 13, 170);
  }
  guardarRecord();
  /* deja ver como termina de caer todo */
  onDead(aire ? 8000 : 6000);
}

const CT = {};
let gust = V3(),
  gT = V3(),
  gN = 0;
function stepWind(dt) {
  gN -= dt;
  const lo = clamp(1.4 - P.pos.y / 900, 0.25, 1.4),
    am = (0.35 + WX.wv * 0.11 + WX.st * 3.4) * lo;
  if (gN <= 0) {
    gN = 0.16 + Math.random() * 0.5;
    gT.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2).multiplyScalar(am);
  }
  gust.lerp(gT, 1 - Math.exp(-3.2 * dt));
  const pr = clamp(0.45 + P.pos.y / 1400, 0.45, 1.7);
  P.fd.wind.set(Math.sin(WX.wd) * WX.wv * pr, 0, -Math.cos(WX.wd) * WX.wv * pr).add(gust);
}
/* rodando por afuera del asfalto de Aeroparque: a los costados o pasada la punta */
function sobrePasto() {
  const [t, l] = pistaLocal(),
    acceso = Math.abs(Math.abs(t - RWY.len / 2) - RWY.len * 0.42) < 9; // calles que unen la pista con la de rodaje
  return t > RWY.len + 6 || t < -16 || l > 26 || l < -46 || (l < -26 && l > -30 && !acceso);
}
function rearm(full) {
  fillStores();
  Object.assign(P, { hp: 100, ammo: 675, flares: 24, ext: 2, bingo: 0, skid: false });
  P.dm = noDmg();
  clearDamage(G.pj);
  P.fd.fuel = fcap() * (full ? 1 : 0.8);
}
function flight(dt) {
  if (P.cat) return catapult(dt);
  const m = P.fd,
    d = P.dm,
    out = P.loc > 0;
  P.thr = clamp(P.thr + (out ? 0 : IN.th) * dt * 0.62, 0, 1.1);
  if (IN.th < 0 && P.thr > 1) P.thr = Math.max(1, P.thr - dt);
  P.brake = damp(P.brake || 0, IN.brk && !P.gnd ? 1 : 0, 4, dt);
  {
    /* compuertas, patas y traba: tarda lo suyo, y mas si falla el hidraulico */
    const q = P.gearOn ? (d.gear > 0.8 ? 0.45 : 1) : 0,
      r = dt / (d.hyd > 0.8 ? 11 : 3.8);
    /* el hidraulico arranca y frena suave en cada punta, y al final traba con un golpe */
    const g0 = P.gear,
      sua = Math.min(1, 0.4 + 7 * Math.min(g0, 1 - g0));
    P.gear += clamp(q - P.gear, -r * sua, r * sua);
    if (P.gear !== g0 && P.gear === q) ev('traba');
  }
  stepWind(dt);
  let r = out ? 0 : IN.r,
    p = out ? 0.0 : IN.p;
  if (
    ast() &&
    !P.gnd &&
    !out &&
    Math.abs(IN.r) < 0.05 &&
    Math.abs(IN.p) < 0.25 &&
    Math.abs(P.bank) < 0.7 &&
    Math.abs(P.pitch) < 0.9
  )
    r = clamp(-P.bank * 0.55, -0.32, 0.32);
  if (ast() && Math.abs(IN.p) < 0.05 && !P.gnd && Math.abs(P.bank) < 0.5)
    p = clamp((-P.vel.y / Math.max(P.spd, 30)) * 0.5, -0.1, 0.1) * (P.gear > 0.5 ? 0.25 : 1);
  /* recien salido de la catapulta: sostiene la trompa arriba unos segundos si nadie la mueve */
  if (ast() && T - (P.catT ?? -99) < 5 && Math.abs(IN.p) < 0.25) p = clamp((0.17 - P.pitch) * 2.4, -0.1, 0.55);
  if (CINE.on) {
    r = clamp(-P.bank * 0.9, -0.7, 0.7);
    p = clamp((0.2 - P.pitch) * 1.4, -0.15, 0.6);
  }
  if (stepSalva(dt)) {
    r = clamp(-P.bank * 1.9 + P.w.z * 0.25, -1, 1);
    p = Math.abs(P.bank) < 1.2 ? 1 : 0.1;
  }
  Object.assign(CT, {
    p,
    r,
    y: out ? 0 : IN.y,
    thr: P.thr,
    gear: P.gear,
    /* con ayuda y el tren abajo frena mas: da tiempo a ordenar la aproximacion */
    brake: P.brake * (ast() && P.gear > 0.5 && m.kias > 135 ? 2.1 : 1),
    assist: ast(),
    msl: P.msl,
    ammo: P.ammo,
    stm: P.sto ? stoDrag()[0] : 0,
    std: P.sto ? stoDrag()[1] : 0,
  });
  fdmStep(P, m, CT, d, dt, { inf: !SET.comb || TR.nafta, agl: P.alt });
  P.pow = (m.pow[0] + m.pow[1]) / 2;
  P.ab = (m.ab[0] + m.ab[1]) / 2;
  P.g = damp(P.g, P.gnd ? 1 : m.n, 12, dt);
  P.gx = m.nx;
  P.aoa = m.al;
  P.sweep = PLN().one ? 0 : m.sw;
  P.spd = m.V / MPU;
  f_.copy(AXF).applyQuaternion(P.q);
  u_.copy(AXU).applyQuaternion(P.q);
  r_.copy(AXR).applyQuaternion(P.q);
  P.bank = Math.atan2(-r_.y, u_.y);
  P.pitch = Math.asin(clamp(f_.y, -1, 1));
  const gs = Math.hypot(P.vel.x, P.vel.z);
  const sd0 = surface(P.pos.x, P.pos.z);
  if (P.gnd) {
    /* rodaje: ruedas, frenos, timon de nariz */
    const wow = clamp(1 - m.n * u_.y, 0, 1),
      brk = P.thr < 0.12 ? 0.34 : IN.brk ? 0.42 : 0,
      pasto = !P.deck && sobrePasto(),
      mu = P.skid ? 0.5 : 0.02 + brk + (pasto ? 0.32 : sd0 ? 0 : 0.1);
    if (pasto && gs > 8) {
      /* fuera del asfalto: tierra, sacudones y mucho freno */
      camS.sh = Math.max(camS.sh, Math.min(1.1, gs / 45));
      for (const l of [-1.4, 1.4]) emit(8, P.pos.x + r_.x * l, P.gy + 0.4, P.pos.z + r_.z * l, P.vel.x * 0.25 + rnd(3), 3 + Math.random() * 6, P.vel.z * 0.25 + rnd(3), 1.5, 1.2); // prettier-ignore
    }
    if (P.vel.y < 0) P.vel.y = 0;
    const dec = mu * GRAV * wow * dt,
      hv = Math.hypot(P.vel.x, P.vel.z);
    if (hv > dec) {
      P.vel.x *= (hv - dec) / hv;
      P.vel.z *= (hv - dec) / hv;
    } else {
      P.vel.x = P.vel.z = 0;
    }
    const side = P.vel.dot(r_);
    P.vel.addScaledVector(r_, -side * clamp(dt * (P.skid ? 1.5 : 7), 0, 1));
    const st = clamp(gs / 9, 0, 1) / (1 + gs * 0.035);
    P.w.z = 0;
    P.w.y = -(IN.r + IN.y) * 0.55 * st + (P.skid ? (Math.random() - 0.5) * 0.1 : 0);
    const kt = m.kias;
    P.w.x = IN.p > 0.08 && kt > 112 && P.pitch < 0.2 ? IN.p * 0.17 : P.pitch > 0.004 ? -0.14 : 0;
    const e = new THREE.Euler().setFromQuaternion(P.q, 'YXZ');
    e.z = P.skid ? 0.06 : 0;
    if (e.x < 0) e.x = 0;
    P.q.setFromEuler(e);
    if (P.skid && gs > 4) {
      for (let i = 0; i < 3; i++)
        emit(
          2,
          P.pos.x + (Math.random() - 0.5) * 4,
          P.gy + 0.3,
          P.pos.z + (Math.random() - 0.5) * 4,
          P.vel.x * 0.5 + (Math.random() - 0.5) * 20,
          6 + Math.random() * 12,
          P.vel.z * 0.5 + (Math.random() - 0.5) * 20,
          0.7,
          0.16,
        );
      emit(0, P.pos.x, P.gy + 0.5, P.pos.z, P.vel.x * 0.2, 2, P.vel.z * 0.2, 1.6, 1);
      camS.sh = Math.max(camS.sh, 0.5);
    }
  }
  P.pos.addScaledVector(P.vel, dt);
  const sd = coastDist(P.pos.x, P.pos.z),
    gy = sd > 0 ? landH(P.pos.x, P.pos.z) : 0.3,
    sf = surface(P.pos.x, P.pos.z),
    rw = !!sf && (sf.k === 1 || P.pos.y > sf.y - 1.6),
    floor = rw ? sf.y : gy,
    gh = P.skid ? 0.95 : GH;
  P.alt = P.pos.y - floor;
  if (P.gnd && P.deck && !rw) P.gnd = P.deck = false;
  if (P.gnd && P.arr) {
    const hv = P.vel.length(),
      k = Math.max(0, hv - 19 * dt);
    if (hv > 0.01) P.vel.multiplyScalar(k / hv);
    P.gx = -2.7;
    camS.sh = Math.max(camS.sh, 0.35);
    if (k < 0.8) {
      P.arr = 0;
      P.thr = 0;
      P.rearm = 2.4;
      rearm(1);
      score += 1000;
      say('¡Enganche! +1000. Reparado, rearmado y con combustible', 5);
      voz('Buen enganche');
    }
  }
  if (P.rearm > 0) {
    P.rearm -= dt;
    if (P.rearm <= 0) {
      toCatapult();
      say('Listo en catapulta: potencia a fondo', 4);
      havePrev = false;
      return;
    }
  }
  if (P.gnd && P.deck && hitBuilding(P.pos.x, P.pos.y + 2, P.pos.z, 1)) die('Chocaste contra la isla del portaaviones');
  if (P.gnd) {
    if (P.vel.y > 0.25 && P.pos.y > P.gy + gh + 0.04 && !P.arr && !P.skid) {
      P.gnd = false;
      if (!P.tookOff) {
        P.tookOff = true;
        say(`¡En el aire! Subí el tren con ${hint('gear')}`);
      }
    } else P.pos.y = Math.max(P.pos.y, P.gy + gh);
    if (P.vel.y <= 0) P.pos.y = P.gy + gh;
    if (!rw && gs > 22 && sd < 0) die('Te fuiste al río');
    if (!rw && hitBuilding(P.pos.x, P.pos.y, P.pos.z, 3)) die('Chocaste en tierra');
    if (gs < 1.2 && P.thr < 0.1 && P.tookOff && !P.arr) {
      P.tookOff = false;
      const sk = P.skid;
      if (sk) {
        score += 300;
        say('Aterrizaje de emergencia: +300. El equipo de tierra repara el avión', 5);
      } else {
        score += 500;
        say('Aterrizaje perfecto: +500. Reparado, rearmado y con combustible', 5);
      }
      rearm(1);
      P.gearOn = true;
      P.gear = 1;
    }
  } else if (P.pos.y < floor + gh) {
    const vs = -P.vel.y * MPU,
      lvl = Math.abs(P.bank) < 0.3 && P.pitch > -0.12,
      max = sf && sf.k === 2 ? 8.8 : 7.4;
    if (rw && lvl && P.gear > 0.8 && vs < max) {
      P.gnd = true;
      P.gy = sf.y;
      P.deck = sf.k === 2;
      P.vel.y = 0;
      if (vs > max * 0.72) damageComp('gear', 0.35);
      if (P.deck) {
        P.arr = 1;
        ev('cable');
        rumble(1, 0.8, 700);
        camS.sh = 1;
      }
      say(`Toque: ${vs.toFixed(1)} m/s`, 2);
      ev('goma', null, clamp(vs / 4, 0.5, 1.6));
      for (let i = 0; i < 14; i++)
        emit(
          0,
          P.pos.x + r_.x * (i % 2 ? 1.4 : -1.4),
          floor + 0.4,
          P.pos.z + r_.z * (i % 2 ? 1.4 : -1.4),
          P.vel.x * 0.3,
          2,
          P.vel.z * 0.3,
          1.4,
          0.8,
        );
      rumble(0.7, 0.4, 220);
    } else if (
      (lvl && vs < 11 && sf && sf.k === 1) ||
      (lvl && vs < 4.5 && sd > 40 && !hitBuilding(P.pos.x, P.pos.y, P.pos.z, 4))
    ) {
      P.gnd = true;
      P.skid = true;
      P.deck = false;
      P.gy = floor;
      P.vel.y = 0;
      P.gearOn = false;
      P.gear = 0;
      P.hp = Math.max(6, P.hp - 25);
      damageComp('gear', 1);
      damageComp('hyd', 0.3);
      say('¡Colapsó el tren! Mantené el eje', 3);
      ev('golpazo');
      ev('cable');
      camS.sh = 1.6;
      rumble(1, 1, 900);
    } else
      die(
        sf && sf.k === 2
          ? 'Impactaste contra el portaaviones'
          : sd < 0
            ? 'Impactaste contra el río'
            : 'Impactaste contra el suelo',
      );
  } else {
    const top = hitBuilding(P.pos.x, P.pos.y, P.pos.z, 2.2);
    if (top && !TR.fantasma) die('Impactaste contra un edificio');
  }
  let warn = '';
  if (!P.gnd && P.vel.y < -4) {
    /* en la senda, con el tren abajo y bajando despacio, acercarse al suelo es lo correcto */
    const senda = P.gear > 0.5 && ILS_.on && P.vel.y > -10;
    for (const k of senda ? [0.5] : [1, 2, 3.2]) {
      const x = P.pos.x + P.vel.x * k,
        z = P.pos.z + P.vel.z * k,
        y = P.pos.y + P.vel.y * k;
      if (y < groundH(x, z) + 14 && !(P.gear > 0.5 && surface(x, z))) {
        warn = '¡LEVANTÁ!';
        break;
      }
    }
  }
  if (!P.gnd && (m.stall > 0.15 || m.kias < 105)) warn = 'PÉRDIDA';
  P.warn = warn;
  if (warn) voz(warn === 'PÉRDIDA' ? 'Pérdida' : '¡Levante! ¡Levante!', 2.4);
  if (m.M > 1.005 && !P.mach) {
    P.mach = true;
    estampido();
    ev('sonico');
    camS.sh = Math.max(camS.sh, 0.7);
    rumble(0.7, 0.3, 260);
    say('Mach 1', 1.6);
  } else if (m.M < 0.97) P.mach = false;
  if (warn && T % 0.5 < dt) beep(warn === 'PÉRDIDA' ? 330 : 520, 0.16, 0.07, 0, 'square');
}
/* salidas de motor */
const EXH = [V3(-1.07, -0.19, 6), V3(1.07, -0.19, 6), V3(0, 0.07, 4.5)];
let vapT = 0;
const PO = { ab: [0, 0], pow: [0, 0] };
function jetFx(dt) {
  const k = G.pj,
    m = P.fd,
    d = P.dm;
  k.grp.position.copy(P.pos);
  k.grp.quaternion.copy(P.q);
  k.grp.updateMatrixWorld(true);
  const menu = state === 'menu';
  Object.assign(PO, {
    sw: P.sweep,
    n: P.g,
    flap: m.flap,
    de: menu ? 0 : m.de,
    da: m.da,
    dr: m.dr,
    brk: P.brake || 0,
    gear: P.gear,
    h: P.pos.y * MPU,
  });
  PO.pow = menu ? [0.95, 0.95] : m.pow;
  PO.ab = menu ? [P.ab, P.ab] : m.ab;
  /* tren: carga sobre las ruedas, giro, rueda de nariz, gancho y sonda */
  k.tierra = damp(k.tierra || 0, P.gnd && !menu ? 1 : 0, 9, dt);
  k.giro = (k.giro || 0) + (P.gnd && !menu ? P.spd * dt * (k.one ? 10 : 36) : 0);
  k.nws = damp(k.nws || 0, P.gnd ? -(IN.r + IN.y) * 0.5 : 0, 5, dt);
  k.barra = damp(k.barra || 0, P.cat ? 1 : 0, 4, dt);
  k.gancho = damp(
    k.gancho || 0,
    !menu && P.gearOn && (P.arr || Math.hypot(P.pos.x - CV.x, P.pos.z - CV.z) < 1600) && !P.cat ? 1 : 0,
    2,
    dt,
  );
  k.sonda = damp(k.sonda || 0, TK.k === 'hose' && TK.d < 700 && !menu ? 1 : 0, 1.4, dt);
  poseJet(k, PO);
  if (P.sto) showStores(k, P.av, P.sto);
  const hum = clamp(0.35 + WX.cov * 0.7 + WX.st * 0.4, 0.4, 1.3);
  if (G.vap) {
    const q = (m.M - 0.985) / 0.03,
      v = Math.exp(-q * q) * (P.gnd || P.pos.y > 2900 ? 0 : 1) * 0.85 * hum + clamp((P.g - 7.2) * 0.14 * hum, 0, 0.3);
    G.vap.visible = v > 0.03;
    G.vap.material.uniforms.k.value = v;
  }
  if (menu) return;
  vapT -= dt;
  if (vapT <= 0) {
    vapT = 0.012;
    const vx = P.vel.x,
      vy = P.vel.y,
      vz = P.vel.z,
      at = (x, y, z) => t1.set(x, y, z).applyQuaternion(P.q).add(P.pos);
    if (!P.gnd)
      for (const s of [-1, 1]) {
        const cutW = (s < 0 ? d.wL : d.wR) >= 0.7,
          on1 = PLN().one;
        if (P.g > 4.6 - hum || cutW) {
          puntaAla(k, s, t2, cutW ? 0.62 : 1);
          at(t2.x, t2.y, t2.z);
          emit(3, t1.x, t1.y, t1.z, 0, 0, 0, 0.7 + Math.max(0, P.g - 4) * 0.3, cutW ? 0.3 : 0.11);
        }
        if (P.g > 6.9 - hum && P.pos.y < 3200 && Math.random() < clamp((P.g - 5.4) * 0.4, 0, 0.75)) {
          at(s * (1.5 + Math.random() * 1.2), 0.5, 0.5 + Math.random() * 2.6);
          emit(6, t1.x, t1.y, t1.z, vx * 0.72, vy * 0.72, vz * 0.72, 0.17, (0.45 + Math.random() * 0.4) * hum);
        }
        if (P.pos.y * MPU > 6800) {
          at(on1 ? 0 : s * 1.15, 0, 7.5);
          emit(3, t1.x, t1.y, t1.z, 0, 0, 0, 5, 0.5);
        }
      }
    for (let i = 0; i < 2; i++) {
      const e = i ? d.eR : d.eL,
        f = i ? d.fR : d.fL,
        o = PLN().one ? EXH[2] : EXH[i];
      if ((e > 0.3 && e < 1) || (e >= 1 && Math.random() < 0.35)) {
        at(o.x, 0.2, o.z);
        emit(0, t1.x, t1.y, t1.z, vx * 0.25, vy * 0.25, vz * 0.25, 1.2 + e * 2.6, 0.5 + e * 0.7);
      }
      if (f) {
        at(o.x + (Math.random() - 0.5) * 0.6, 0.35, 2.5 + Math.random() * 3);
        emit(1, t1.x, t1.y, t1.z, vx * 0.9, vy * 0.9, vz * 0.9, 0.3, 0.9 + Math.random() * 0.6);
        emit(0, t1.x, t1.y, t1.z, vx * 0.35, vy * 0.35, vz * 0.35, 3.4, 1.1);
      }
      if (m.stl && m.stl[i] > 4.2 && Math.random() < 0.3) {
        at(o.x, 0, 7);
        emit(1, t1.x, t1.y, t1.z, vx, vy, vz, 0.25, 1.4);
      }
    }
    if (d.tank > 0.1 && P.fd.fuel > 0) {
      at(0.3, -0.4, 2);
      emit(6, t1.x, t1.y, t1.z, vx * 0.3, vy * 0.3, vz * 0.3, 1.5, 0.45 + d.tank * 0.5);
    }
    if (P.alt < 14 && P.spd > 80) {
      const wat = coastDist(P.pos.x, P.pos.z) < 0;
      for (let i = 0; i < 2; i++)
        emit(
          wat ? 5 : 8,
          P.pos.x + (Math.random() - 0.5) * 8 - vx * 0.05,
          P.pos.y - P.alt + 0.5,
          P.pos.z + (Math.random() - 0.5) * 8 - vz * 0.05,
          vx * 0.12,
          wat ? 9 + Math.random() * 8 : 3,
          vz * 0.12,
          0.9,
          0.9,
        );
    }
  }
}
