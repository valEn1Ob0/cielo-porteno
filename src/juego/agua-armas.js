/* ===== Armas contra el agua =====
   El agua no se incendia ni levanta polvo. Las balas pinchan chorros finos y rebotan si llegan rasantes. Una bomba entra,
   frena, y recien abajo estalla: primero se infla un domo blanco, despues sube la columna y al final cae sobre su propia bruma. */
const AGUA = { q: [], rec: 0 };
/* bala: chorro angosto y alto; rasante sigue de largo picando. Devuelve true si reboto */
function balaAgua(b) {
  const v = b.v.length(),
    baja = -b.v.y / Math.max(v, 1),
    n = (2 + Math.random() * 2) | 0;
  for (let i = 0; i < n; i++)
    emit(5, b.p.x + rnd(0.3), 0.3, b.p.z + rnd(0.3), b.v.x * 0.02 + rnd(1.2), 15 + Math.random() * 15, b.v.z * 0.02 + rnd(1.2), 0.7 + Math.random() * 0.5, 0.32 + Math.random() * 0.25); // prettier-ignore
  if (Math.random() < 0.4) emit(6, b.p.x, 0.6, b.p.z, rnd(1), 3, rnd(1), 0.6, 0.5);
  if (T > AGUA.rec) {
    AGUA.rec = T + 0.16;
    onda(b.p.x, b.p.z, 0.13);
    ev('agua', b.p.clone(), 0.3);
  }
  if (baja > 0.2 || b.reb >= 2 || Math.random() > 0.75) return false;
  b.reb = (b.reb || 0) + 1;
  b.p.y = 0.2;
  b.v.multiplyScalar(0.62);
  b.v.y = Math.abs(b.v.y) * (0.35 + Math.random() * 0.4) + 3;
  b.v.x += rnd(9);
  b.v.z += rnd(9);
  return true;
}
/* bomba o cohete que toca el agua. true: sigue viva (reboto o se hundio) */
function entrarAgua(o, hit) {
  const v = o.vel.length(),
    baja = Math.asin(clamp(-o.vel.y / Math.max(v, 1), 0, 1)),
    roc = o.k === 'roc';
  /* rasante y rapida: pica como una piedra chata, igual que las bombas de rebote */
  if (baja < 0.21 && v > 85 && (o.reb || 0) < 3) {
    o.reb = (o.reb || 0) + 1;
    o.pos.copy(hit).setY(0.5);
    o.vel.multiplyScalar(0.7);
    o.vel.y = Math.abs(o.vel.y) * 0.45 + 5;
    o.aim = null;
    splash(o.pos, roc ? 0.25 : 0.6, t1.copy(o.vel).multiplyScalar(0.35), 0.8);
    ev('agua', o.pos, 0.8);
    return true;
  }
  splash(hit, roc ? 0.3 : 0.55, t1.copy(o.vel).multiplyScalar(0.06), 0.55);
  ev('agua', hit, roc ? 0.6 : 0.9);
  o.sub = 0;
  o.pos.copy(hit).setY(-0.4);
  o.vel.multiplyScalar(0.3);
  return true;
}
/* debajo del agua frena enseguida; la espoleta la hace estallar a unos metros */
function hundirArma(o, dt) {
  o.sub += dt;
  o.vel.multiplyScalar(Math.exp(-3.4 * dt));
  o.vel.y -= GRAV * 0.45 * dt;
  o.pos.addScaledVector(o.vel, dt);
  if (o.pos.y < -2.5) o.g.visible = false;
  if (Math.random() < 0.6)
    emit(5, o.pos.x + rnd(0.8), 0.2, o.pos.z + rnd(0.8), rnd(1), 3 + Math.random() * 3, rnd(1), 0.4, 0.4);
  return o.sub > (o.k === 'roc' ? 0.12 : 0.34);
}
/* explosion bajo el agua. s: 1.5 una bomba, 0.55 un cohete, 0.9 un misil */
function boomAgua(p, s) {
  s = Math.min(s * TR.bum, 8);
  const q = V3(p.x, 0, p.z);
  AGUA.q.push({ p: q, s, t: 0, e: 0, cae: false });
  ev('boom', q, s * 0.42); // el golpe llega apagado
  ev('agua', q, 1.2 + s * 0.6);
  onda(q.x, q.z, 1 + s * 1.3);
  susto(q, 10 + 9 * s);
  if (p.y > -1) for (let i = 0; i < 3; i++) emit(7, q.x, 1, q.z, 0, 0, 0, 0.07, 5 * s);
  const d = q.distanceTo(camera.position);
  mojarLente(q, 1.4 * s);
  if (d < 420) {
    camS.sh = Math.max(camS.sh, 1.1 * (1 - d / 420));
    rumble(1 - d / 420, 0.4, 420);
  }
}
function stepAguaArmas(dt) {
  for (let i = AGUA.q.length - 1; i >= 0; i--) {
    const a = AGUA.q[i],
      { p, s } = a,
      r = Math.sqrt(s);
    a.t += dt;
    a.e += dt;
    /* domo: la superficie se hincha y se rompe en espuma */
    if (a.t < 0.2)
      for (let k = 0; k < 420 * s * dt; k++) {
        const an = Math.random() * 6.283,
          d = Math.sqrt(Math.random()) * 5 * r,
          u = 1 - (d / (5.6 * r)) ** 2;
        emit(5, p.x + Math.cos(an) * d, 0.5, p.z + Math.sin(an) * d, Math.cos(an) * d * 1.6, (8 + 13 * u) * r, Math.sin(an) * d * 1.6, 0.8 + Math.random() * 0.5, 1.2 + Math.random() * 1.3 * r); // prettier-ignore
      }
    /* columna: sube angosta y rapida, mas floja a medida que se vacia la burbuja */
    if (a.t > 0.12 && a.t < 0.75)
      for (let k = 0; k < 560 * s * dt; k++) {
        const an = Math.random() * 6.283,
          u = Math.random(),
          h = (1 - (a.t - 0.12) * 1.1) * (24 + 34 * (1 - u * u)) * r;
        emit(5, p.x + Math.cos(an) * u * 2.4 * r, 1 + Math.random() * 3, p.z + Math.sin(an) * u * 2.4 * r, Math.cos(an) * u * 6.5 * r, h, Math.sin(an) * u * 6.5 * r, 2 + Math.random() * 1.5 * r, 0.9 + Math.random() * 1.5 * r); // prettier-ignore
      }
    /* lo que sube baja: cortina de agua, segundo golpe y bruma que corre al ras */
    if (a.t > 1.15 * r && !a.cae) {
      a.cae = true;
      ev('agua', p, 1 + s * 0.4);
      onda(p.x, p.z, 0.8 + s * 0.7);
      const n = Math.round(34 * s);
      for (let k = 0; k < n; k++) {
        const an = (k / n) * 6.283 + rnd(0.1),
          v = (10 + Math.random() * 8) * r;
        emit(6, p.x + Math.cos(an) * 3 * r, 1 + Math.random() * 1.5, p.z + Math.sin(an) * 3 * r, Math.cos(an) * v * 1.7, 1.5 + Math.random() * 3, Math.sin(an) * v * 1.7, 1.8 + Math.random() * 1.6, 1.7 + Math.random() * 1.6 * r); // prettier-ignore
        if (k % 2) emit(5, p.x + Math.cos(an) * 2.4 * r, 0.6, p.z + Math.sin(an) * 2.4 * r, Math.cos(an) * v * 0.8, 6 + Math.random() * 7, Math.sin(an) * v * 0.8, 0.9 + Math.random() * 0.6, 0.8 + Math.random() * 0.8); // prettier-ignore
      }
    }
    /* llovizna que queda flotando y burbujeo */
    if (a.t < 3.4 && a.e > 0.07) {
      a.e = 0;
      if (a.t > 0.5) emit(6, p.x + rnd(6 * r), 3 + Math.random() * 16 * r * Math.max(0, 1 - a.t / 3.4), p.z + rnd(6 * r), U.uWind.value.x ? rnd(2) + 1.5 : rnd(2), -2, rnd(2), 1.5, 1.6 * r); // prettier-ignore
      if (a.t > 1.2) emit(5, p.x + rnd(4 * r), 0.2, p.z + rnd(4 * r), rnd(1), 3 + Math.random() * 3, rnd(1), 0.5, 0.7);
    }
    if (a.t > 3.6) AGUA.q.splice(i, 1);
  }
}
/* explosion de un arma, segun donde sea */
function explotar(p, s, v) {
  if (p.y < 2.5 && enAgua(p) && !hitBuilding(p.x, p.y, p.z, 0.3)) {
    boomAgua(p, s);
    return true;
  }
  boom(p, s, v);
  /* en el aire y cerca del agua, la onda de choque la aplasta */
  if (p.y < 26 && enAgua(p)) onda(p.x, p.z, s * 0.6 * (1 - p.y / 26));
  return false;
}
