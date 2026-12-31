/* ===== Ayudas de vuelo: salida de picada y camara de derrumbes ===== */

/* --- No chocar: mira unos segundos adelante y, recien cuando ya casi no alcanza la altura, nivela las alas y tira.
   Empujar el stick a fondo la anula: si alguien quiere estrellarse, puede --- */
const SALV = { t: 0, on: 0 };
const _sp = V3();
/* techo o suelo mas alto debajo de un punto */
const techoEn = (x, z) => {
  const g = Math.max(groundH(x, z), 0);
  return Math.max(g, hitBuilding(x, g + 2, z, 3));
};
function hayQueSalir() {
  const V = P.spd,
    s = clamp(-P.vel.y / Math.max(V, 1), 0, 1),
    n = clamp(6.2 * (P.fd.kias / 430) ** 2, 2.2, 6.2),
    R = (V * V) / (GRAV * (n - 1)),
    tr = 0.3 + Math.abs(P.bank) * 0.42; // lo que tarda en enderezarse
  if (P.gear > 0.5 && V * s < 12) return false;
  if (P.alt > 900) return false;
  /* picada: altura que se come la recuperacion */
  if (s > 0.03) {
    const need = R * (1 - Math.sqrt(1 - s * s)) + V * s * tr + 9;
    let piso = -9;
    for (const k of [0.3, 0.9, 1.6, 2.4]) piso = Math.max(piso, techoEn(P.pos.x + P.vel.x * k, P.pos.z + P.vel.z * k));
    if (P.pos.y - piso < need) return true;
  }
  /* algo adelante, a la misma altura */
  if (P.pos.y < 195)
    for (const k of [0.5, 0.9, 1.3, 1.7, 2.2]) {
      _sp.copy(P.pos).addScaledVector(P.vel, k);
      const tope = hitBuilding(_sp.x, _sp.y, _sp.z, 5);
      if (!tope) continue;
      const falta = tope + 8 - _sp.y,
        t = Math.max(k - tr, 0.05);
      return 0.5 * (n - 1) * GRAV * t * t < falta * 1.7;
    }
  return false;
}
function stepSalva(dt) {
  if (!SET.salva || TR.fantasma || TR.rebote || P.gnd || P.cat || P.loc > 0 || P.fd.kias < 150 || IN.p < -0.85) {
    SALV.on = 0;
    P.salva = 0;
    return false;
  }
  SALV.t -= dt;
  if (SALV.t <= 0) {
    SALV.t = 0.04;
    if (hayQueSalir()) SALV.on = 0.45;
  }
  SALV.on = Math.max(0, SALV.on - dt);
  P.salva = SALV.on > 0 ? 1 : Math.max(0, (P.salva || 0) - dt * 2);
  return SALV.on > 0;
}

/* --- Cuando se viene abajo algo grande que rompiste, la camara va a mirarlo unos segundos y el avion sube solo --- */
const CINE = { on: false, t: 0, cd: 0, p: V3(), l: V3(), c: V3() };
/* se pide cuando algo cede; si justo no se puede (el avion esta encima o saliendo de la picada), se reintenta un rato */
function verDerrumbe(p, alto) {
  if (!CINE.on && !(CINE.pend && CINE.pend.alto > alto)) CINE.pend = { p, alto, t: 2.2 };
}
function probarCine(p, alto) {
  if (CINE.on || !SET.cine || state !== 'fly' || P.dead || P.gnd || P.cat || TU) return;
  if (mode !== 'libre' && !(MI && MI.m.cine)) return;
  const d = p.distanceTo(P.pos);
  if (T < CINE.cd || alto < 24 || d < 110 || d > 2200 || P.alt < 45 || P.fd.kias < 170) return;
  if (E.some((e) => !e.dead) || P.salva || hayQueSalir()) return;
  CINE.c.copy(p).setY(Math.max(groundH(p.x, p.z), 0));
  CINE.p.copy(
    spotFor({
      t: T,
      p: t1
        .copy(CINE.c)
        .setY(CINE.c.y + 6)
        .clone(),
      vic: null,
      air: false,
      r: alto * 0.75,
    }),
  );
  /* un poco mas alta, para que ningun techo tape la base */
  CINE.p.y += alto * 0.3;
  CINE.l.copy(CINE.c).setY(CINE.c.y + alto * 0.5);
  CINE.h = alto;
  CINE.t = 0;
  CINE.pend = null;
  CINE.on = true;
  FUN = 1;
  havePrev = false;
  G.rst = 1;
}
function finCine() {
  CINE.on = false;
  FUN = 1;
  CINE.cd = T + (MI ? 9 : 35);
  camS.init = false;
  havePrev = false;
  G.rst = 1;
}
function camaraCine(dt) {
  if (!CINE.on) {
    const q = CINE.pend;
    if (!q) return false;
    if ((q.t -= dt) < 0) CINE.pend = null;
    else probarCine(q.p, q.alto);
    if (!CINE.on) return false;
  }
  CINE.t += dt;
  const quieto = CINE.t > 3 && !CRP.l.length;
  if (P.dead || CINE.t > 9 || quieto || IN.ev.cam || IN.ev.msl || IN.gun) {
    IN.ev.cam = IN.ev.msl = 0;
    finCine();
    return false;
  }
  G.pj.grp.visible = true;
  const k = clamp(CINE.t / 4, 0, 1);
  t1.copy(CINE.c).setY(CINE.c.y + CINE.h * lerp(0.5, 0.22, k));
  CINE.l.lerp(t1, 1 - Math.exp(-2.2 * dt));
  camera.position.copy(CINE.p);
  camera.up.copy(AXU);
  camera.lookAt(CINE.l);
  const s = camS.sh * 0.014;
  q1.setFromEuler(new THREE.Euler(rnd(s), rnd(s), rnd(s)));
  camera.quaternion.multiply(q1);
  camera.fov = clamp(2 * Math.atan((CINE.h * 0.85 + 14) / CINE.p.distanceTo(CINE.c)) * 57.3, 24, 64);
  camera.updateProjectionMatrix();
  return true;
}
