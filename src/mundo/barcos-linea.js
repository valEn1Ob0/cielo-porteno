/* ---------- Barcos en marcha ---------- */
const SHIPS = [];
/* [modelo, largo en el juego, desde, hasta, velocidad, hundido] en puntos del mapa */
const RUTAS = [
  ['portacontenedores', 150, [1330, 330], [2050, 130], 9],
  ['buque', 74, [2350, 620], [1600, 760], 26],
  ['petrolero', 146, [2300, 1050], [1850, 260], 8],
  ['crucero', 120, [2500, 1420], [1640, 800], 9],
  ['catamaran', 15, [1500, 420], [1150, 230], 15],
  ['catamaran', 15, [980, 60], [1240, 250], 13],
  ['pesquero', 22, [1720, 980], [2080, 1240], 7],
  ['pesquero', 22, [1560, 560], [1880, 420], 6],
  ['velero', 10, [1420, 330], [1560, 500], 4],
  ['velero', 11, [1300, 260], [1440, 420], 4.5],
  ['velero', 9, [1640, 720], [1540, 580], 3.6],
  ['velero', 12, [1180, 160], [1330, 210], 4.2],
];
/* boyas del canal: rojas de un lado */
const BOYAS = [
  [1500, 640],
  [1580, 600],
  [1660, 556],
  [1740, 508],
  [1820, 456],
  [1900, 400],
];
function buildShips() {
  for (const [n, L, a, b, sp] of RUTAS) {
    const g = new THREE.Group(),
      M = VEH.m[n],
      e = L / (M.hi[2] - M.lo[2]),
      m = mallaVeh(n, undefined, 300 + L * 3);
    m.scale.setScalar(e);
    m.position.z = (-(M.hi[2] + M.lo[2]) / 2) * e;
    g.add(m);
    scene.add(g);
    SHIPS.push({ g, a: [wx(a[0]), wz(a[1])], b: [wx(b[0]), wz(b[1])], sp, L, W: (M.hi[0] - M.lo[0]) * e, n });
  }
  for (const [x, z] of BOYAS) {
    const m = mallaVeh('boya', undefined, 90),
      g = new THREE.Group();
    m.scale.setScalar(2.6);
    g.add(m);
    scene.add(g);
    SHIPS.boyas = SHIPS.boyas || [];
    SHIPS.boyas.push({ g, x: wx(x), z: wz(z) });
  }
}
/* ---------- Avion de linea en aproximacion a la pista 13 ---------- */
const LN = { t: 0 };
function buildLiner() {
  const g = new THREE.Group(),
    m = mallaVeh('linea', undefined, 260);
  m.scale.setScalar(0.62);
  m.position.y = -2.2;
  g.add(m);
  for (const [x, y, z, c] of [
    [-10.3, -0.1, 1.6, [14, 0.5, 0.3]],
    [10.3, -0.1, 1.6, [0.3, 12, 2]],
    [-1.3, -0.4, -3, [26, 24, 20]],
    [1.3, -0.4, -3, [26, 24, 20]],
  ]) {
    const l = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }),
    );
    l.position.set(x, y, z);
    g.add(l);
  }
  scene.add(g);
  LN.g = g;
}
/* donde esta un barco en el momento t y hacia donde apunta: va y viene por su ruta */
const _bq = {};
function barcoEn(s, t, o) {
  const dx = s.b[0] - s.a[0],
    dz = s.b[1] - s.a[1],
    L = Math.hypot(dx, dz),
    k = ((((t * s.sp) / L + 0.35) % 2) + 2) % 2,
    f = k < 1 ? k : 2 - k,
    d = (k < 1 ? 1 : -1) / L;
  o.x = s.a[0] + dx * f;
  o.z = s.a[1] + dz * f;
  o.fx = dx * d;
  o.fz = dz * d;
}
function stepWorld(dt) {
  for (const s of SHIPS) {
    barcoEn(s, T, _bq);
    flotar(s.g, _bq.x, _bq.z, _bq.fx, _bq.fz, s.L, s.W, 0);
  }
  for (const b of SHIPS.boyas || []) flotar(b.g, b.x, b.z, 0, -1, 4, 4, -0.2, Math.sin(T * 0.7 + b.x) * 0.08);
  if (CV.radar) CV.radar.rotation.y = T * 1.6;
  LN.t = (LN.t + dt) % 95;
  if (LN.t >= 0 && LN.t < 1 && (P.gear > 0.5 || TU) && P.pos.distanceTo(t1.set(RWY.ax, 0, RWY.az)) < 4000) LN.t = 0;
  {
    const v = 62,
      tt = LN.t,
      d = 3300 - v * tt;
    let x,
      y,
      z,
      p = -0.03;
    const td = 180;
    if (d > -td) {
      x = RWY.ax - RWY.dx * d;
      z = RWY.az - RWY.dz * d;
      y = Math.max(RWY.y + 2.2, RWY.y + 2.2 + (d + td) * 0.056);
      if (y < RWY.y + 12) p = 0.05;
    } else {
      const e = tt - (3300 + td) / v,
        ee = Math.min(e, v / 7.2);
      x = RWY.ax + RWY.dx * (td + v * ee - 3.6 * ee * ee);
      z = RWY.az + RWY.dz * (td + v * ee - 3.6 * ee * ee);
      y = RWY.y + 2.2;
      p = 0;
    }
    const vis = !(mode === 'despegue' && (P.gnd || state !== 'fly')) && LN.t < 74;
    LN.g.visible = vis;
    LN.g.position.set(x, y, z);
    lookQ(LN.g.quaternion, t1.set(RWY.dx, p, RWY.dz).clone(), AXU);
    if (vis && !P.dead && state === 'fly' && LN.g.position.distanceTo(P.pos) < 10)
      die('Chocaste contra un avión de línea');
  }
  stepStorm(dt);
}
