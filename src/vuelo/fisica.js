/* ===== Dinamica de vuelo en unidades reales (SI) =====
   Caza naval biturbina de geometria variable: masas, superficies y empujes publicados.
   1 unidad de juego = 1,389 m a escala del avion. */
/* multiplicadores que se pueden tocar desde la consola: gravedad, empuje, sustentacion y resistencia */
const FIS = { g: 1, emp: 1, sus: 1, res: 1 };
const MPU = 1.389,
  G9 = 9.80665,
  DEG = Math.PI / 180;
const AC = {
  S: 52.49,
  c: 2.99,
  b0: 19.54,
  b1: 11.65,
  empty: 18951,
  crew: 420,
  fuel: 7348,
  msl: 88,
  rnd: 0.26,
  Ixx: 90000,
  Iyy: 330000,
  Izz: 385000,
  mil: 61400,
  abt: 123700,
  arm: 1.6,
  inst: 0.88,
};
function atm(h) {
  h = clamp(h, 0, 20000);
  const T = Math.max(216.65, 288.15 - 0.0065 * h),
    a = Math.sqrt(1.4 * 287.05 * T),
    r11 = 1.225 * Math.pow(216.65 / 288.15, 4.2559);
  return { T, a, rho: h < 11000 ? 1.225 * Math.pow(T / 288.15, 4.2559) : r11 * Math.exp(-(h - 11000) / 6341.6) };
}
const tab = (t, x) => {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++)
    if (x < t[i][0]) return lerp(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return t[t.length - 1][1];
};
const SWEEP = [
  [0.4, 0],
  [0.7, 0.1],
  [0.8, 0.32],
  [0.9, 0.66],
  [1, 1],
]; // 0 = 20 grados, 1 = 68 grados
const CD0T = [
  [0, 0.0205],
  [0.8, 0.0205],
  [0.9, 0.024],
  [0.97, 0.034],
  [1.05, 0.046],
  [1.2, 0.0445],
  [1.6, 0.038],
  [2.2, 0.033],
];
function aero(al, M, sw, flap) {
  const cl = Math.cos((20 + 48 * sw) * DEG),
    pg = 1 / Math.sqrt(Math.max(0.42, 1 - Math.pow(Math.min(M, 0.98) * cl, 2))),
    sup = M > 1 ? 1 / (1 + (M - 1) * 0.9) : 1;
  const a0 = lerp(5.1, 3.15, sw) * Math.min(pg, 1.32) * sup,
    mx = lerp(1.85, 1.38, sw) * (1 - 0.25 * sstep(0.75, 1.1, M)) + flap * 0.55,
    cz = flap * 0.38;
  const lin = a0 * al + cz,
    x = lin / mx,
    as = (lerp(23, 28, sw) + 0) * DEG,
    ps = sstep(as, as + 16 * DEG, Math.abs(al));
  let CL = (mx * x) / Math.pow(1 + x * x * x * x, 0.25);
  CL = lerp(CL, Math.sign(al) * 1.05 * Math.sin(2 * Math.min(Math.abs(al), 1.57)), ps);
  const K = lerp(0.082, 0.19, sw);
  let CD =
    tab(CD0T, M) -
    sw * 0.001 +
    K * CL * CL +
    ps * 1.5 * Math.sin(al) ** 2 +
    0.35 * Math.max(0, Math.abs(al) - 14 * DEG) ** 2 +
    flap * 0.035;
  return { CL, CD, a0, mx, cz, as };
}
const alphaFor = (CL, A) => {
  const y = clamp(CL / A.mx, -0.985, 0.985),
    x = y / Math.pow(1 - y * y * y * y, 0.25);
  return (x * A.mx - A.cz) / A.a0;
};
function newFdm() {
  return {
    fuel: AC.fuel * 0.8,
    pow: [0.72, 0.72],
    ab: [0, 0],
    sw: 0,
    flap: 0,
    al: 0,
    be: 0,
    M: 0.5,
    V: 180,
    n: 1,
    qS: 0,
    th: [0, 0],
    ff: 0,
    buf: 0,
    de: 0,
    da: 0,
    dr: 0,
    kias: 350,
    mass: 26000,
    stall: 0,
    wind: V3(),
    dmgRoll: 0,
    spin: 0,
  };
}
const noDmg = () => ({
  eL: 0,
  eR: 0,
  wL: 0,
  wR: 0,
  tail: 0,
  fin: 0,
  hyd: 0,
  tank: 0,
  avi: 0,
  can: 0,
  gear: 0,
  fL: 0,
  fR: 0,
});
const _f = V3(),
  _u = V3(),
  _rr = V3(),
  _va = V3(),
  _vh = V3(),
  _ld = V3(),
  _ac = V3(),
  _dq = new THREE.Quaternion();
/* s: {pos,vel,q,w} en unidades de juego; c: mandos; d: daños; avanza dt */
function fdmStep(s, m, c, d, dt, o) {
  const C_ = m.ac || AC;
  _f.set(0, 0, -1).applyQuaternion(s.q);
  _u.set(0, 1, 0).applyQuaternion(s.q);
  _rr.set(1, 0, 0).applyQuaternion(s.q);
  _va.copy(s.vel).multiplyScalar(MPU).sub(m.wind);
  const V = Math.max(_va.length(), 0.5),
    h = s.pos.y * MPU,
    A = atm(h),
    vf = _va.dot(_f),
    vu = _va.dot(_u),
    vr = _va.dot(_rr),
    al = V > 6 ? Math.atan2(-vu, Math.max(vf, 0.1)) : 0,
    be = V > 6 ? Math.asin(clamp(vr / V, -1, 1)) : 0,
    M = V / A.a,
    qb = 0.5 * A.rho * V * V,
    qS = qb * C_.S;
  _vh.copy(_va).divideScalar(V);
  m.al = al;
  m.be = be;
  m.M = M;
  m.V = V;
  m.qS = qS;
  m.kias = V * Math.sqrt(A.rho / 1.225) * 1.94384;
  const hyd = 1 - d.hyd * 0.82,
    ele = hyd * (1 - d.tail * 0.75),
    rol = hyd * (1 - 0.25 * (d.wL + d.wR));
  if (d.hyd < 0.9 && !m.ac) m.sw = m.sw + clamp(tab(SWEEP, M) - m.sw, -dt * 0.16, dt * 0.16);
  const fT = (1 - sstep(105, 135, V)) * (d.hyd < 0.7 ? 1 : 0) * (c.gear > 0.5 ? 1 : 0.55);
  m.flap += clamp(fT - m.flap, -dt * 0.3, dt * 0.3);
  const b = lerp(C_.b0, C_.b1, m.sw);
  m.mass = C_.empty + C_.crew + m.fuel + (c.msl || 0) * C_.msl + (c.ammo || 0) * C_.rnd + (c.stm || 0);
  const W = m.mass * G9;
  /* motores: inercia del compresor, encendido de la poscombustion, densidad y Mach */
  m.ff = 0;
  for (let i = 0; i < 2; i++) {
    const dead = m.fuel <= 0 || (i ? d.eR : d.eL) >= 1 || (m.stl && m.stl[i] > 0),
      tgt = dead ? 0 : clamp(c.thr, 0.05, 1),
      tau = lerp(2.6, 0.9, m.pow[i]);
    m.pow[i] += clamp((tgt - m.pow[i]) / tau, -0.5, 0.42) * dt;
    const wa = !dead && c.thr > 1.02 && m.pow[i] > 0.93 && (i ? d.eR : d.eL) < 0.55 ? 1 : 0;
    m.ab[i] += clamp(wa - m.ab[i], -dt * 2.2, dt * 1.25);
    const dl = Math.pow(A.rho / 1.225, 0.72),
      k = 1 - 0.8 * Math.min(1, i ? d.eR : d.eL);
    const N =
      C_.inst *
      k *
      dl *
      lerp(C_.mil * (1 - 0.1 * M + 0.12 * M * M), C_.abt * (1 + 0.07 * M * M), m.ab[i]) *
      Math.pow(m.pow[i], 1.6);
    m.th[i] = N;
    m.ff += N * lerp(1.95e-5, 5.5e-5, m.ab[i]) + 0.09 * (dead ? 0 : 1);
  }
  if (m.stl) {
    m.stl[0] -= dt;
    m.stl[1] -= dt;
  }
  m.fuel = Math.max(0, m.fuel - (o && o.inf ? 0 : m.ff * dt) - d.tank * 14 * dt);
  const Tt = (m.th[0] + m.th[1]) * FIS.emp;
  /* fuerzas */ const X = aero(al, M, m.sw, m.flap),
    ge = o && o.agl < 14 ? 1 + 0.14 * Math.exp((-o.agl * MPU) / (b * 0.25)) : 1,
    wl = 1 - 0.62 * d.wL,
    wr = 1 - 0.62 * d.wR,
    wav = (wl + wr) / 2;
  const L = qS * X.CL * ge * wav * FIS.sus;
  let CD =
    X.CD * (C_.cd || 1) +
    (c.std || 0) +
    (c.gear || 0) * 0.024 +
    (c.brake || 0) * 0.06 +
    0.55 * be * be +
    0.03 * (d.wL + d.wR) +
    0.012 * (d.eL + d.eR + d.tail + d.can);
  const D = qS * CD * FIS.res,
    Y = -qS * 0.95 * be;
  _ld.copy(_u).addScaledVector(_vh, -_u.dot(_vh));
  if (_ld.lengthSq() < 1e-6) _ld.copy(_u);
  _ld.normalize();
  _ac
    .copy(_ld)
    .multiplyScalar(L / m.mass)
    .addScaledVector(_vh, -D / m.mass)
    .addScaledVector(_rr, Y / m.mass)
    .addScaledVector(_f, Tt / m.mass);
  m.n = _ac.dot(_u) / G9;
  m.nx = _ac.dot(_f) / G9;
  _ac.y -= G9 * FIS.g;
  s.vel.addScaledVector(_ac, dt / MPU);
  /* mando de cabeceo: la palanca pide G; la autoridad depende de la presion dinamica */
  const cg = Math.sqrt(Math.max(0, 1 - _vh.y * _vh.y)),
    cb = _u.y / Math.max(0.2, cg),
    base = (c.assist ? (cb > 0.42 ? cg / cb : clamp(_u.y, -1, 1)) : cg) * FIS.g,
    gp = c.assist ? C_.ga || 7.3 : C_.gm || 9.6,
    gn = c.assist ? -2.4 : -3.4,
    lim = (c.assist ? C_.l0 || 21 : C_.l1 || 34) * DEG;
  const nc = c.p >= 0 ? base + Math.pow(c.p, 1.25) * (gp - base) : base + c.p * (base - gn);
  let ac = clamp(
    alphaFor((nc * W) / Math.max(qS * wav * Math.max(FIS.sus, 0.05), 1), X),
    -14 * DEG,
    lim * lerp(0.86, 1, Math.max(0, c.p)),
  );
  if (!c.assist && c.p > 0.92 && nc * W > qS * X.mx) ac = lim;
  const qk = (L / m.mass - G9 * FIS.g * _ld.y) / Math.max(V, 25),
    qd = clamp(qk + 2.7 * (ac - al), -1.1, 1.35),
    nat = (-0.22 * al * qb * C_.S * C_.c) / C_.Iyy,
    Mq = ((qb * C_.S * C_.c * 0.4) / C_.Iyy) * ele;
  const pw = 7 * (qd - s.w.x),
    qa = clamp(pw, nat - Mq, nat + Mq);
  m.de = clamp((qa - nat) / Math.max(Mq, 0.02), -1, 1) * 0.8 + (ac - al) * 0.4;
  s.w.x += qa * dt;
  /* alabeo */ const pm =
      (C_.pm || lerp(2.5, 3.05, m.sw)) * Math.min(1, V / 145) * (1 - 0.62 * sstep(12 * DEG, 27 * DEG, al)) * rol,
    Mp = Math.min(9, ((qb * C_.S * b * 0.05) / C_.Ixx) * rol) + 0.02,
    dm = (qS * X.CL * 0.5 * (wr - wl) * b * 0.2) / C_.Ixx;
  m.dmgRoll = dm;
  const pa = clamp(8 * (-c.r * pm - s.w.z), -Mp, Mp);
  m.da = clamp(c.r, -1, 1);
  s.w.z += (pa + dm) * dt;
  /* guiñada: estabilidad de veleta, amortiguador, timon y empuje asimetrico */ const wn = Math.min(
      7,
      (qb * C_.S * b * 0.13 * (1 - 0.75 * d.fin)) / C_.Izz,
    ),
    yd = s.w.z * Math.tan(clamp(al, -0.5, 0.5)) + ((G9 * -_rr.y) / Math.max(V, 40)) * -1 * 0;
  let ya =
    -wn * be -
    2 * 0.62 * Math.sqrt(wn + 0.05) * (1 - 0.55 * d.hyd) * (s.w.y - yd) -
    c.y * wn * 0.15 * hyd +
    ((m.th[1] - m.th[0]) * C_.arm) / C_.Izz;
  m.dr = c.y;
  /* entrada en perdida: caida de ala y autorrotacion si se insiste */ m.stall = sstep(
    X.as - 0.03,
    X.as + 0.12,
    Math.abs(al),
  );
  if (m.stall > 0.2 && !c.assist) {
    const sg = Math.sign(s.w.y * 3 + be + (d.wR - d.wL)) || 1;
    m.spin = damp(m.spin, m.stall, 0.7, dt);
    ya += sg * m.spin * 1.1;
    s.w.z += sg * m.spin * 1.3 * dt;
  } else m.spin = damp(m.spin, 0, 2, dt);
  s.w.y += ya * dt;
  s.w.multiplyScalar(1 - 0.02 * dt);
  _dq.set((s.w.x * dt) / 2, (s.w.y * dt) / 2, (s.w.z * dt) / 2, 1).normalize();
  s.q.multiply(_dq).normalize();
  m.buf = clamp(
    sstep(12 * DEG, 24 * DEG, Math.abs(al)) * Math.min(1, qb / 9000) +
      (M > 0.93 && M < 1.03 ? 0.35 : 0) * Math.min(1, qb / 30000),
    0,
    1,
  );
  return m;
}
/* energia de los rivales y del numeral: mismo aire, mismas leyes, celda mas chica */
const WG = { WS: 470, TW: 0.95, CLm: 1.75, CD0: 0.021, K: 0.09, G: 7 };
function energy(e, sp, vy, h, need, dt, thr = 1) {
  const A = atm(h),
    V = Math.max(sp * MPU, 40),
    q = 0.5 * A.rho * V * V,
    M = V / A.a,
    nL = Math.min(e.G, (q * e.CLm) / (e.WS * G9)),
    n = clamp(Math.sqrt(1 + ((need * V) / G9) ** 2), 1, nL),
    CL = (n * e.WS * G9) / q,
    T = e.TW * thr * Math.pow(A.rho / 1.225, 0.72) * G9,
    D = (q * ((e.CD0 * tab(CD0T, M)) / 0.0205 + e.K * CL * CL)) / e.WS;
  return {
    sp: Math.max(40, sp + ((T - D - (G9 * vy) / sp) * dt) / MPU),
    rate: (G9 * Math.sqrt(Math.max(0.02, nL * nL - 1))) / V,
    n,
  };
}
