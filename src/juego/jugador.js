/* --- Estado del jugador --- */
let state = 'menu',
  mode = 'combate',
  T = 0,
  score = 0,
  wave = 0,
  kills = 0,
  best = 0;
try {
  best = +localStorage.getItem('cieloporteno_rec') || 0;
} catch (e) {}
const P = {
  pos: V3(),
  q: new THREE.Quaternion(),
  vel: V3(),
  w: V3(),
  thr: 0.7,
  pow: 0.7,
  ab: 0,
  spd: 180,
  hp: 100,
  g: 1,
  gs: 1,
  aoa: 0,
  msl: 8,
  ammo: 675,
  flares: 24,
  fd: null,
  dm: null,
  ext: 2,
  gear: 0,
  gearOn: false,
  sweep: 0,
  lock: 0,
  tgt: null,
  gunHeat: 0,
  dead: false,
  cam: 0,
  gnd: false,
  alt: 0,
  hurt: 0,
  reloadT: 0,
  boost: 0,
  warn: '',
};
const AXF = V3(0, 0, -1),
  AXU = V3(0, 1, 0),
  AXR = V3(1, 0, 0);
const f_ = V3(),
  u_ = V3(),
  r_ = V3(),
  t1 = V3(),
  t2 = V3(),
  t3 = V3(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  MUZ = 1030 / MPU;
let GRAV = G9 / MPU; // la consola la puede cambiar
const E = [],
  MS = [],
  BL = [],
  FL = [];
let msgs = [];
/* k: los mensajes de la misma clase se reemplazan, no se apilan */
const say = (s, d = 3, k = s) => {
  msgs = msgs.filter((m) => m.k !== k);
  msgs.push({ s, t: d, k });
  if (msgs.length > 3) msgs.shift();
};
function lookQ(q, fwd, up) {
  t1.copy(fwd).negate().normalize();
  t2.crossVectors(up, t1).normalize();
  t3.crossVectors(t1, t2);
  _m.makeBasis(t2, t3, t1);
  return q.setFromRotationMatrix(_m);
}
function resetPlayer() {
  Object.assign(P, {
    thr: 0.72,
    pow: 0.72,
    ab: 0,
    hp: 100,
    g: 1,
    gs: 1,
    msl: 8,
    ammo: 675,
    flares: 24,
    gearOn: false,
    gear: 0,
    lock: 0,
    tgt: null,
    dead: false,
    gnd: false,
    hurt: 0,
    sweep: 0,
    gray: 0,
    salva: 0,
    catT: -99,
    cat: 0,
    arr: 0,
    deck: false,
    gy: RWY.y,
    mach: false,
    bank: 0,
    pitch: 0,
    rearm: 0,
  });
  P.w.set(0, 0, 0);
  camS.init = false;
  P.fd = newFdm();
  P.dm = noDmg();
  P.ext = 2;
  P.gl = 1;
  P.loc = 0;
  P.ej = P.ag = P.roto = null;
  P.fireT = 0;
  P.bingo = 0;
  P.nh = 0;
  P.skid = false;
  P.ejT = 0;
  {
    const f = SK() === 'porta',
      av = f || !PLANES[SET.av] ? 'f14' : SET.av;
    setPlane(av);
    P.fd.fuel = PLN().ac.fuel * 0.8;
    if (G.pjs) {
      fillStores();
      P.fd.fuel += extFuel();
    }
    P.wp = 'msl';
    if (f && SET.av === 'f16')
      setTimeout(() => state === 'fly' && say('El Chimango no opera en portaaviones: salís con el Carancho', 5), 400);
  }
  clearDamage(G.pj);
  if (SK() === 'porta') {
    toCatapult();
    say(`Potencia a fondo con ${hint('thp')} para la catapulta`, 6);
  } else if (SK() === 'despegue') {
    P.pos.set(RWY.ax + RWY.dx * 22, RWY.y + GH, RWY.az + RWY.dz * 22);
    lookQ(P.q, t1.set(RWY.dx, 0, RWY.dz).clone(), AXU);
    P.vel.set(0, 0, 0);
    P.thr = P.pow = 0;
    P.gear = 1;
    P.gearOn = true;
    P.gnd = true;
    say('Potencia al máximo (R2 / Shift) y levantá la nariz a 130 nudos', 7);
  } else {
    P.pos.set(wx(1150), 330, wz(1370));
    lookQ(P.q, V3(0.52, 0, -0.85), AXU);
    P.vel.set(0.52, 0, -0.85).normalize().multiplyScalar(152);
    P.tookOff = true;
    P.thr = P.pow = 0.8;
    P.fd.pow = [0.8, 0.8];
    if (mode === 'tutorial') {
      P.pos.set(wx(1290), 640, wz(760));
    }
  }
}
/* altura del centro del avion parado sobre sus ruedas: la pone cada avion */
let GH = 1.62;
const FT = MPU * 3.28084; // pies por unidad
function toCatapult() {
  const u = 6,
    v = 7;
  P.pos.set(CV.x + CV.dx * u - CV.dz * v, CV.y + GH, CV.z + CV.dz * u + CV.dx * v);
  lookQ(P.q, V3(CV.dx, 0, CV.dz), AXU);
  P.vel.set(0, 0, 0);
  P.w.set(0, 0, 0);
  P.thr = P.pow = 0;
  P.gear = 1;
  P.gearOn = true;
  P.gnd = P.deck = true;
  P.gy = CV.y;
  P.cat = 1;
  P.arr = 0;
  P.rearm = 0;
  P.spd = 0;
  camS.init = false;
}
function catapult(dt) {
  /* 1: enganchado, 2: lanzamiento a ~2,4 g */
  const m = P.fd;
  P.thr = clamp(P.thr + IN.th * dt * 0.75, 0, 1.1);
  for (let i = 0; i < 2; i++) {
    m.pow[i] += clamp(clamp(P.thr, 0.05, 1) - m.pow[i], -0.5 * dt, 0.45 * dt);
    m.ab[i] += clamp((P.thr > 1.02 && m.pow[i] > 0.93 ? 1 : 0) - m.ab[i], -2 * dt, 1.25 * dt);
  }
  P.pow = m.pow[0];
  P.ab = m.ab[0];
  m.flap = damp(m.flap, 1, 2, dt);
  m.sw = 0;
  m.kias = P.spd * MPU * 1.944;
  m.M = (P.spd * MPU) / 340;
  m.n = 1;
  m.al = 0;
  m.buf = 0;
  m.wind.set(0, 0, 0);
  m.de = -IN.p;
  m.da = IN.r;
  P.alt = GH;
  P.g = 1;
  P.aoa = 0;
  P.warn = '';
  P.bank = 0;
  P.pitch = 0;
  P.sweep = 0;
  if (P.cat === 1) {
    if (P.pow > 0.5)
      emit(
        6,
        P.pos.x - CV.dx * 4 + (Math.random() - 0.5) * 6,
        CV.y + 0.4,
        P.pos.z - CV.dz * 4 + (Math.random() - 0.5) * 6,
        -CV.dx * 14,
        4,
        -CV.dz * 14,
        0.8,
        1.1,
      );
    if (P.thr > 1.04 && P.ab > 0.85) {
      P.cat = 2;
      ev('cat');
      rumble(1, 1, 900);
      camS.sh = 1.2;
    }
    return;
  }
  P.spd += 17 * dt;
  P.g = 1;
  P.gx = 2.4;
  P.vel.set(CV.dx, 0, CV.dz).multiplyScalar(P.spd);
  P.pos.addScaledVector(P.vel, dt);
  camS.sh = Math.max(camS.sh, 0.5);
  for (let i = 0; i < 2; i++)
    emit(
      6,
      P.pos.x + (Math.random() - 0.5) * 5,
      CV.y + 0.3,
      P.pos.z + (Math.random() - 0.5) * 5,
      0,
      5 + Math.random() * 5,
      0,
      1.4,
      1.2,
    );
  if (cvLocal(P.pos.x, P.pos.z)[0] > CV.L - 3) {
    P.cat = 0;
    P.gnd = P.deck = false;
    P.vel.y = 1.5;
    q1.setFromAxisAngle(AXR, 0.16);
    P.q.multiply(q1);
    P.catT = T;
    say(`¡Fuera de la cubierta! Subí el tren con ${hint('gear')}`);
    P.tookOff = true;
  }
}
function boom(p, s = 1, v) {
  s = Math.min(s * TR.bum, 10);
  const m = Math.min(s, 3.5); // las enormes usan particulas mas grandes, no diez veces mas
  const vx = v ? v.x * 0.3 : 0,
    vy = v ? v.y * 0.3 : 0,
    vz = v ? v.z * 0.3 : 0,
    R = () => (Math.random() - 0.5) * 2;
  for (let i = 0; i < 46 * m; i++)
    emit(
      1,
      p.x + R() * 3,
      p.y + R() * 3,
      p.z + R() * 3,
      vx + R() * 30,
      vy + R() * 26 + 5,
      vz + R() * 30,
      0.5 + Math.random() * 1.1,
      3 + Math.random() * 4 * s,
    );
  for (let i = 0; i < 40 * m; i++)
    emit(
      0,
      p.x + R() * 4,
      p.y + R() * 4,
      p.z + R() * 4,
      vx + R() * 20,
      vy + R() * 16 + 5,
      vz + R() * 20,
      2.5 + Math.random() * 4,
      3 + Math.random() * 3 * s,
    );
  for (let i = 0; i < 90 * m; i++)
    emit(
      2,
      p.x,
      p.y,
      p.z,
      vx + R() * 110,
      vy + R() * 90 + 20,
      vz + R() * 110,
      1 + Math.random() * 1.8,
      0.22 + Math.random() * 0.3,
    );
  for (let i = 0; i < 6; i++) emit(7, p.x, p.y, p.z, vx, vy, vz, 0.22, 14 * s);
  const d = p.distanceTo(camera.position);
  ev('boom', p, s);
  blast(p, s);
  if (d < 500) {
    camS.sh = Math.max(camS.sh, 1.4 * (1 - d / 500));
    rumble(1 - d / 500, 0.6, 420);
  }
}
