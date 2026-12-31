/* ===== Choque contra el agua =====
   Entrando rasante el avion pica como una piedra; entrando de punta levanta una columna y se parte.
   Despues flota con empuje de Arquimedes sobre las olas, se va llenando, mete la trompa y se hunde. */

/* altura de la superficie: las mismas olas de Gerstner que dibuja la placa */
function olaY(x, z) {
  const sh = clamp(-coastDist(x, z) / 60, 0.12, 1);
  let y = 0;
  for (const w of WAVES) {
    const l = Math.hypot(w[0], w[1]),
      k = 6.28318 / w[2];
    y += w[3] * sh * Math.sin((k * (w[0] * x + w[1] * z)) / l - Math.sqrt(9.8 * k) * T * 1.25);
  }
  return y * U.uMar.value;
}
/* piso para las camaras: el suelo, o la ola que tenga debajo mas un margen */
const pisoCam = (x, z, m = 1.4) =>
  coastDist(x, z) < 6 ? Math.max(groundH(x, z), olaY(x, z) + 0.9 * U.uMar.value) + m : groundH(x, z) + m;
const enAgua = (p) => coastDist(p.x, p.z) < 0;

/* acomoda un casco sobre el agua: mira la superficie en nueve puntos y toma la altura y la inclinacion medias.
   Por eso una lancha sube y baja con cada ola y un carguero casi no se entera. base: cuanto sobresale. giro: por si la proa es +x */
const _fF = V3(),
  _fU = V3();
function flotar(o, x, z, fx, fz, largo, ancho, base, proa = 0, giro = 0) {
  let y = 0,
    c = 0,
    r = 0;
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++) {
      const h = olaY(
        x + fx * i * largo * 0.36 - fz * j * ancho * 0.4,
        z + fz * i * largo * 0.36 + fx * j * ancho * 0.4,
      );
      y += h;
      c += h * i;
      r += h * j;
    }
  c /= 6 * largo * 0.36;
  r /= 6 * ancho * 0.4;
  o.position.set(x, y / 9 + base, z);
  _fF.set(fx, c + proa, fz);
  _fU.set(-fx * c + fz * r, 1, -fz * c - fx * r);
  lookQ(o.quaternion, _fF, _fU);
  if (giro) o.quaternion.multiply(q1.setFromAxisAngle(AXU, giro));
}
/* ondas y espuma que deja cada golpe; el agua dibuja las 6 mas recientes */
const ONDAS = { l: [], u: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1, 0)) };
function onda(x, z, s) {
  const l = ONDAS.l;
  l.push([x, z, T, s]);
  if (l.length > 24) l.shift();
}
function stepOndas() {
  const v = ONDAS.l.filter((o) => T >= o[2] && T - o[2] < 26);
  v.sort((a, b) => b[3] / (1 + T - b[2]) - a[3] / (1 + T - a[2]));
  ONDAS.u.forEach((u, i) => (v[i] ? u.set(v[i][0], v[i][1], T - v[i][2], v[i][3]) : u.set(0, 0, -1, 0)));
  if (G.water) G.water.material.uniforms.uOnN.value = Math.min(6, v.length);
}

/* salpicadura: chorro central, corona que se abre y bruma que queda flotando. d: hacia donde va el golpe */
function splash(p, s = 1, d = null, ancho = 1) {
  const R = () => (Math.random() - 0.5) * 2,
    dx = d ? d.x : 0,
    dz = d ? d.z : 0,
    y = 0.6;
  for (let i = 0; i < 110 * s; i++) {
    const k = Math.random();
    emit(5, p.x + R() * 2 * ancho, y, p.z + R() * 2 * ancho, dx * k + R() * 6, 14 + k * 26 * Math.sqrt(s), dz * k + R() * 6, 1.4 + Math.random() * 1.6, 0.7 + Math.random() * 1.1); // prettier-ignore
  }
  const n = Math.round(70 * s);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + R() * 0.1,
      v = (9 + Math.random() * 9) * Math.sqrt(s);
    emit(5, p.x + Math.cos(a) * 2 * ancho, y, p.z + Math.sin(a) * 2 * ancho, Math.cos(a) * v + dx * 0.5, 9 + Math.random() * 13 * Math.sqrt(s), Math.sin(a) * v + dz * 0.5, 1 + Math.random() * 1.2, 0.5 + Math.random() * 0.9); // prettier-ignore
  }
  for (let i = 0; i < 2.2 * s; i++)
    emit(6, p.x + R() * 5 * ancho, 1 + Math.random() * 5 * s, p.z + R() * 5 * ancho, dx * 0.3 + R() * 5, 3 + Math.random() * 9, dz * 0.3 + R() * 5, 1.2 + Math.random() * 1.3, 1.1 + Math.random() * 1.1 * Math.sqrt(s)); // prettier-ignore
  onda(p.x, p.z, s);
}
/* gotas en el lente cuando el golpe es cerca de la camara */
const LENTE = { t: 0 };
function mojarLente(p, s) {
  const d = p.distanceTo(camera.position);
  if (d < 90) LENTE.t = Math.max(LENTE.t, (1 - d / 90) * 2.6 * Math.min(1, s / 2));
}

function chocarAgua() {
  const v = P.vel.length(),
    baja = Math.asin(clamp(-P.vel.y / Math.max(v, 1), 0, 1)),
    plano = baja < 0.26 && Math.abs(P.bank) < 0.7 && v > 45,
    f = clamp(v / 150, 0.35, 1.8);
  const a = (P.ag = {
    t: 0,
    ver: true,
    plano,
    picos: plano ? 1 + ((v / 75) | 0) : 0,
    v: P.vel.clone(),
    w: V3(plano ? -0.25 : -1.1 - baja, R1() * 0.5, R1() * (plano ? 0.5 : 1.6)),
    lleno: plano ? 0 : 0.18 + baja * 0.22,
    giro: R1() * 0.5,
    e: 0,
    onda: 0,
  });
  P.pos.y = olaY(P.pos.x, P.pos.z) + 0.6;
  P.fd.ab = [0, 0];
  P.fd.pow = [0.1, 0.1];
  P.ab = P.pow = 0;
  camS.sh = Math.max(camS.sh, 1.5);
  rumble(1, 1, 800);
  if (plano) {
    a.v.y = Math.abs(a.v.y) * 0.35 + 5;
    a.v.multiplyScalar(0.72);
    splash(P.pos, 1.7 * f, t1.copy(P.vel).multiplyScalar(0.35), 1.5);
    ev('agua', P.pos, 1.6);
  } else {
    splash(P.pos, 3.6 * f, t1.copy(P.vel).multiplyScalar(0.16), 1.9);
    ev('agua', P.pos, 2.6);
    ev('boom', P.pos, 0.3);
    ev('golpazo'); // el fuselaje que se rompe
    a.v.multiplyScalar(0.2);
    a.v.y = -7;
    /* entra de punta: se hace pedazos, y cada uno flota o se hunde por su cuenta */
    a.ver = false;
    G.pj.grp.visible = false;
    P.roto = romperAvion(G.pj, { p: P.pos.clone(), q: P.q.clone(), v: P.vel.clone(), w: P.w.clone().applyQuaternion(P.q), golpe: P.pos.clone(), n: AXU.clone() }); // prettier-ignore
    for (const b of RST.l) if (b.t === 0) (b.v.multiplyScalar(0.55), (b.fuego *= 0.2));
    /* el combustible de los tanques rotos prende un instante */
    if (v > 110)
      for (let i = 0; i < 14; i++)
        emit(1, P.pos.x + R1() * 4, 1.5 + Math.random() * 3, P.pos.z + R1() * 4, R1() * 18, 10 + Math.random() * 22, R1() * 18, 0.4 + Math.random() * 0.5, 1.4 + Math.random() * 1.8); // prettier-ignore
  }
  mojarLente(P.pos, 3);
}
const R1 = () => (Math.random() - 0.5) * 2;
/* arranca puntas de ala y suelta restos que flotan */
function partir(n) {
  for (let i = 0; i < 2; i++) {
    if (n < 2 && i) break;
    arrancarAla(n < 2 ? (Math.random() * 2) | 0 : i);
  }
  throwDebris(t2.copy(P.pos).setY(P.pos.y + 1), t3.copy(P.vel).multiplyScalar(0.45).setY(12), 5 + n * 3);
}
function stepAgua(dt) {
  const a = P.ag;
  LENTE.t = Math.max(0, LENTE.t - dt);
  if (!a) return;
  a.t += dt;
  if (!a.ver) return;
  const p = P.pos,
    y = olaY(p.x, p.z),
    hun = clamp((y - p.y + 1.1) / 2.6, 0, 1), // parte sumergida
    vh = Math.hypot(a.v.x, a.v.z);
  /* rebotes sobre la superficie */
  if (a.picos > 0 && a.v.y < 0 && p.y < y + 0.4) {
    a.picos--;
    a.v.y = 3 + vh * 0.05;
    a.v.x *= 0.68;
    a.v.z *= 0.68;
    a.w.set(a.w.x - 0.15, a.w.y + R1() * 0.5, a.w.z + R1() * 0.9);
    splash(t1.set(p.x, y, p.z), 0.9 + vh / 90, t2.copy(a.v).multiplyScalar(0.4), 1.4);
    ev('agua', p, 1.3);
    mojarLente(p, 2);
    camS.sh = Math.max(camS.sh, 0.9);
    if (!a.picos) {
      /* el ultimo clava una punta y lo cruza */
      a.w.y = a.giro * 3.2;
      partir(1);
    }
  }
  /* empuje, peso y freno del agua */
  a.lleno = Math.min(1, a.lleno + dt * (hun > 0.2 ? 0.075 : 0) * (1 + a.lleno));
  a.v.y += (hun * GRAV * 2.1 * (1 - a.lleno * 0.78) - GRAV) * dt;
  a.v.x *= Math.exp(-dt * (0.1 + 1.5 * hun));
  a.v.z *= Math.exp(-dt * (0.1 + 1.5 * hun));
  a.v.y *= Math.exp(-dt * (0.05 + 2.4 * hun));
  p.addScaledVector(a.v, dt);
  /* giro: el golpe lo revolea y el agua lo va calmando; al llenarse pesa la trompa */
  a.w.multiplyScalar(Math.exp(-dt * (0.25 + 2.6 * hun)));
  P.q.multiply(q1.set((a.w.x * dt) / 2, (a.w.y * dt) / 2, (a.w.z * dt) / 2, 1).normalize()).normalize();
  if (hun > 0.05) {
    f_.set(0, 0, -1).applyQuaternion(P.q).setY(0);
    if (f_.lengthSq() < 0.01) f_.set(1, 0, 0);
    f_.normalize();
    const e = 7,
      ol = (olaY(p.x + f_.x * e, p.z + f_.z * e) - olaY(p.x - f_.x * e, p.z - f_.z * e)) / (2 * e);
    f_.y = ol * 0.8 - 0.06 - a.lleno * a.lleno * 1.5;
    t2.set(Math.sin(a.giro * 1.6 * a.lleno + Math.sin(a.t * 0.9) * 0.07), 1, a.giro * a.lleno * 0.6);
    lookQ(q2, t3.copy(f_).normalize().clone(), t2.clone().normalize());
    P.q.slerp(q2, 1 - Math.exp(-dt * 1.5 * hun));
  }
  /* surco, vapor de los motores y burbujas */
  a.e += dt;
  while (a.e > 0.03) {
    a.e -= 0.03;
    if (hun > 0 && vh > 5)
      for (const l of [-1, 1])
        emit(5, p.x + R1() * 2, y + 0.4, p.z + R1() * 2, a.v.x * 0.5 - a.v.z * 0.22 * l, 4 + vh * 0.16 * Math.random(), a.v.z * 0.5 + a.v.x * 0.22 * l, 0.8 + Math.random() * 0.6, 0.9 + vh * 0.012); // prettier-ignore
    if (hun > 0.15 && a.t < 9 && Math.random() < 0.4 - a.t * 0.035) {
      t1.set(R1() * 2.4, 0.4, 4 + Math.random() * 3)
        .applyQuaternion(P.q)
        .add(p);
      if (t1.y > y - 2)
        emit(
          6,
          t1.x,
          y + 0.5,
          t1.z,
          1.5 + R1() * 3,
          5 + Math.random() * 6,
          R1() * 3,
          1.6 + Math.random() * 1.6,
          0.7 + Math.random() * 0.6,
        );
    }
    if (a.lleno > 0.6 && Math.random() < 0.5) emit(5, p.x + R1() * 3.5, y + 0.2, p.z + R1() * 3.5, R1(), 2 + Math.random() * 3, R1(), 0.5, 0.5); // prettier-ignore
  }
  a.onda -= dt;
  if (a.onda < 0 && hun > 0) {
    a.onda = vh > 8 ? 0.35 : 1.7;
    onda(p.x, p.z, vh > 8 ? 0.5 : 0.35);
  }
  if (p.y < y - 9) {
    a.ver = false;
    onda(p.x, p.z, 1.1);
  }
  const g = G.pj.grp;
  g.visible = a.ver;
  g.position.copy(p);
  g.quaternion.copy(P.q);
}
/* la camara sigue el resto del avion desde cerca y casi al ras */
function camaraAgua(dt) {
  const a = P.ag,
    k = a.t * 0.16 + a.giro;
  if (a.az === undefined) a.az = Math.atan2(camera.position.x - P.pos.x, camera.position.z - P.pos.z);
  const d = 30 + Math.min(a.t, 5) * 2.2;
  t1.set(Math.sin(a.az + k) * d, 7.5 + Math.min(a.t, 6) * 0.7, Math.cos(a.az + k) * d).add(P.pos);
  t1.y = Math.max(t1.y, olaY(t1.x, t1.z) + 4, groundH(t1.x, t1.z) + 3);
  camera.position.lerp(t1, 1 - Math.exp(-2.1 * dt));
  camera.position.y = Math.max(camera.position.y, olaY(camera.position.x, camera.position.z) + 2.5);
  camera.up.copy(AXU);
  t2.copy(P.pos);
  t2.y = Math.max(t2.y, -1) + 2.2;
  a.mira = a.mira || t2.clone();
  a.mira.lerp(t2, 1 - Math.exp(-5 * dt));
  camera.lookAt(a.mira);
  if (SET.shake) {
    const s = camS.sh * 0.018;
    q1.setFromEuler(new THREE.Euler(R1() * s, R1() * s, R1() * s));
    camera.quaternion.multiply(q1);
  }
  camera.fov = damp(camera.fov, 52, 1.6, dt);
  camera.updateProjectionMatrix();
}
