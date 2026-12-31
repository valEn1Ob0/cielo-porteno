/* ===== Lo que la consola puede cambiar mientras se vuela =====
   Con algo de esto activo no se guardan récords ni medallas. */
const TR0 = {
  dios: false,
  fantasma: false,
  municion: false,
  nafta: false,
  gravedad: 1,
  empuje: 1,
  sustentacion: 1,
  resistencia: 1,
  tiempo: 1,
  bum: 1,
  dano: 1,
  cadencia: 1,
  tamano: 1,
  balas: 'normales',
  pacificos: false,
  rebote: false,
  estela: false,
  fiesta: false,
};
const TR = { ...TR0, usado: false, sismo: 0, cae: [], mar: null, brillo: 1, luz: 1, campo: 0, res: 0 };
const hayTrucos = () => TR.usado || Object.keys(TR0).some((k) => TR[k] !== TR0[k]);
function ponerFisica() {
  FIS.g = TR.gravedad;
  FIS.emp = TR.empuje;
  FIS.sus = TR.sustentacion;
  FIS.res = TR.resistencia;
  GRAV = (G9 / MPU) * TR.gravedad;
}
/* en vez de estrellarse, rebota y sigue */
let rebT = 0;
function rebotar(por) {
  const f = t1.copy(P.vel).normalize();
  if (/edificio|isla|tierra/.test(por)) {
    P.pos.addScaledVector(f, -7);
    P.vel.x *= -0.55;
    P.vel.z *= -0.55;
    P.vel.y = Math.max(P.vel.y, 14);
  } else {
    P.pos.y = Math.max(P.pos.y, Math.max(0, groundH(P.pos.x, P.pos.z)) + 5);
    P.vel.y = TR.rebote ? Math.abs(P.vel.y) * 0.85 + 12 : Math.max(16, Math.abs(P.vel.y) * 0.4);
  }
  P.hp = 100;
  P.gnd = P.skid = false;
  if (P.vel.lengthSq() > 400) lookQ(P.q, t2.copy(P.vel).normalize().clone(), AXU);
  P.w.set(0, 0, 0);
  camS.sh = Math.max(camS.sh, 0.8);
  if (T > rebT) {
    rebT = T + 0.4;
    ev('golpazo');
    for (let i = 0; i < 10; i++)
      emit(2, P.pos.x, P.pos.y - 1, P.pos.z, rnd(20), 6 + Math.random() * 14, rnd(20), 0.7, 0.16);
  }
}
/* punto al que apunta la nariz: donde pega contra algo, o adelante */
function puntoMira(max = 2200) {
  f_.copy(AXF).applyQuaternion(P.q);
  const p = P.pos.clone();
  for (let d = 30; d < max; d += 9) {
    p.copy(P.pos).addScaledVector(f_, d);
    if (p.y < Math.max(0, groundH(p.x, p.z)) + 0.5) return ((p.y = Math.max(0, groundH(p.x, p.z)) + 0.5), p);
    if (p.y < 190 && hitBuilding(p.x, p.y, p.z, 0.5)) return p;
  }
  p.copy(P.pos).addScaledVector(f_, 420);
  p.y = Math.max(0, groundH(p.x, p.z)) + 1;
  return p;
}
const lugarCerca = (r0, r1) => {
  /* al azar, preferentemente adelante, para que se vea */
  const a = Math.atan2(P.vel.x, -P.vel.z) + rnd(0.75),
    d = rnd(r0, r1);
  return [P.pos.x + Math.sin(a) * d, P.pos.z - Math.cos(a) * d];
};
function stepTrucos(dt) {
  poneTamano();
  if (P.dead) return;
  if (TR.municion) {
    P.ammo = 675;
    P.flares = 24;
    P.msl = Math.max(P.msl, MXM());
    if (P.wp !== 'msl' && P.sto) P.sto[P.wp] = Math.max(P.sto[P.wp], 4);
  }
  if (TR.dios) {
    P.hp = 100;
    P.gl = 1;
  }
  if (TR.estela && !P.gnd)
    for (let i = 0; i < 2; i++) {
      t1.set(0, -0.1, 6 + i)
        .applyQuaternion(P.q)
        .add(P.pos);
      emit(0, t1.x, t1.y, t1.z, rnd(), rnd(), rnd(), 7, 0.8);
    }
  if (TR.fiesta) addHoras_(dt * 0.9);
  if (TR.sismo > 0) {
    TR.sismo -= dt;
    camS.sh = Math.max(camS.sh, 0.7);
    if (Math.random() < dt * 9) {
      /* sobre todo donde se esta mirando, con la polvareda de lo que cede */
      const [x, z] = lugarCerca(120, 620),
        y = Math.max(0, groundH(x, z));
      hurtAt(V3(x, y + rnd(3, 16), z), rnd(9, 16), rnd(150, 320));
      if (coastDist(x, z) > 0) dust(x, y + 1, z, 13, 9);
      const q = Math.random();
      if (q < 0.1) ev('derrumbe', V3(x, 5, z), 0.55);
      else if (q < 0.45) ev(q < 0.3 ? 'roto' : 'choque', V3(x, 5, z), 1.3);
    }
    rumble(0.6, 0.5, 90);
  }
  /* lluvias: cosas que caen del cielo de a poco */
  for (let i = TR.cae.length - 1; i >= 0; i--) {
    const c = TR.cae[i];
    c.t -= dt;
    if (c.t > 0) continue;
    c.t = c.cada * (0.5 + Math.random());
    const auto = c.k === 'autos',
      [x, z] = auto ? lugarCerca(50, 260) : lugarCerca(520, 1250),
      y = auto ? P.pos.y + rnd(25, 80) : Math.max(P.pos.y + 120, 260);
    if (auto)
      vuelaAuto(x, y, z, Math.random() * 6.28, (Math.random() * 9) | 0, [Math.random(), Math.random() * 0.7, Math.random()], V3(P.vel.x * 0.55 + rnd(14), -8, P.vel.z * 0.55 + rnd(14))); // prettier-ignore
    else soltarDelCielo(c.k, x, y, z);
    if (--c.n <= 0) TR.cae.splice(i, 1);
  }
}
const addHoras_ = (h) => {
  const t = simNow();
  CLK.p0 = performance.now();
  CLK.base = t + h * 3600000;
  if (CLK.mode === 'real') CLK.mode = 'ajustada';
};
/* meteoritos y bombas usan la misma balistica que las bombas del avion */
function soltarDelCielo(k, x, y, z) {
  const met = k === 'meteoritos',
    g = met
      ? mesh(new THREE.IcosahedronGeometry(1.6 + Math.random() * 2.4, 1), RST.met || (RST.met = new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 1, emissive: new THREE.Color(2.4, 0.5, 0.08) }))) // prettier-ignore
      : storeMesh('bomb');
  if (!met) g.scale.setScalar(1.6);
  g.position.set(x, y, z);
  scene.add(g);
  BO.push({
    k: 'bomb',
    g,
    pos: g.position,
    vel: met ? V3(70 + rnd(45), -105, 30 + rnd(45)) : V3(rnd(6), -30, rnd(6)),
    t: 0,
    aim: null,
    f: null,
    met,
  });
}
function trucosNormales() {
  if (!hayTrucos() && TR.mar === null && TR.brillo === 1 && TR.luz === 1 && !TR.campo && !TR.res && !alam) return;
  Object.assign(TR, TR0, { usado: false, sismo: 0, mar: null, brillo: 1, luz: 1, campo: 0, res: 0 });
  TR.cae.length = 0;
  ponerFisica();
  ponerEstilo();
  tamanoAvion(1);
  ponerEscalon();
  alambre(false);
}
/* tamaño del avion propio: se ve mas grande o mas chico, el vuelo no cambia */
function tamanoAvion(n) {
  TR.tamano = n;
  poneTamano();
}
/* desde la cabina el avion vuelve a su tamaño: el piloto no se agranda */
function poneTamano() {
  const s = 0.72 * (P.cam === 1 ? 1 : TR.tamano);
  for (const k in G.pjs) if (G.pjs[k].body.scale.x !== s) G.pjs[k].body.scale.setScalar(s);
}
let alam = false;
function alambre(v) {
  if (v === alam) return;
  alam = v;
  scene.traverse((o) => {
    for (const m of [].concat(o.material || [])) if ('wireframe' in m && !m.isShaderMaterial) m.wireframe = v;
  });
}
