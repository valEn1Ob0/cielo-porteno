/* ===== En la calle: a pie y manejando =====
   Se llega saltando en paracaidas, bajando del avion parado, o desde el menu. Cualquier auto del transito se puede agarrar:
   sale de la fila y pasa a tener su propia fisica (motor, giro con agarre limitado, freno de mano, suspension y golpes). */
const AP = {
  on: false,
  m: 'pie',
  p: V3(),
  v: V3(),
  a: 0,
  vz: 0,
  u: 0,
  w: 0,
  paso: 0,
  cam: 0,
  son: null,
  msg: 0,
  desc: null,
};
/* por tipo de auto: velocidad maxima y aceleracion (unidades), masa relativa, giro, y como se llama */
const MAN = [
  { n: 'Hatchback', vm: 25, ac: 5.6, m: 1, g: 0.62 },
  { n: 'Compacto', vm: 22, ac: 5.2, m: 0.85, g: 0.66 },
  { n: 'Sedán', vm: 27, ac: 6.2, m: 1.1, g: 0.6 },
  { n: 'Familiar', vm: 24, ac: 5, m: 1.2, g: 0.58 },
  { n: 'Monovolumen', vm: 22, ac: 4.6, m: 1.3, g: 0.56 },
  { n: 'Furgón', vm: 20, ac: 4, m: 1.7, g: 0.54 },
  { n: 'Camioneta', vm: 23, ac: 4.8, m: 1.7, g: 0.56 },
  { n: 'Camión', vm: 16, ac: 3, m: 3.4, g: 0.5 },
  { n: 'Colectivo 160', vm: 16, ac: 2.8, m: 5, g: 0.46 },
];
const _pa = V3(),
  _pb = V3(),
  _pn = V3(),
  _tb = {};
/* manzana que hay en un punto: la vereda y el pasto estan un cordon mas arriba que la calle */
const MZG = new Map();
function manzanaEn(x, z) {
  if (!MZG.size)
    for (const b of CITY.blocks) {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < b.p.length; i += 2) {
        x0 = Math.min(x0, b.p[i]);
        x1 = Math.max(x1, b.p[i]);
        z0 = Math.min(z0, b.p[i + 1]);
        z1 = Math.max(z1, b.p[i + 1]);
      }
      for (let i = Math.floor(x0 / 96); i <= Math.floor(x1 / 96); i++)
        for (let j = Math.floor(z0 / 96); j <= Math.floor(z1 / 96); j++) {
          const k = i * 4096 + j;
          (MZG.get(k) || MZG.set(k, []).get(k)).push(b);
        }
    }
  for (const b of MZG.get(Math.floor(x / 96) * 4096 + Math.floor(z / 96)) || []) if (inPoly(b.p, x, z)) return b;
  return null;
}
const cordon = (x, z) => (manzanaEn(x, z) ? 0.28 : 0);
/* la calzada de la 9 de Julio es una faja plana de vereda a vereda, no sigue el terreno */
let _nue = null;
function calzadaNueve(x, z) {
  if (!_nue) {
    const c = catmull(NINE, 30);
    _nue = c.slice(1).map((b, i) => [c[i][0], c[i][1], b[0], b[1], landH(c[i][0], c[i][1]), landH(b[0], b[1])]);
  }
  for (const [ax, az, bx, bz, ha, hb] of _nue) {
    if (z < Math.min(az, bz) - 6 || z > Math.max(az, bz) + 6) continue;
    const dx = bx - ax,
      dz = bz - az,
      l = Math.hypot(dx, dz),
      t = ((x - ax) * dx + (z - az) * dz) / (l * l);
    if (t < 0 || t > 1 || Math.abs((x - ax) * dz - (z - az) * dx) / l > 34) continue;
    return lerp(ha, hb, t) + 0.13;
  }
  return -99;
}
const pisoAP = (x, z) => {
  const s = surface(x, z);
  return s ? s.y : Math.max(pisoDe(x, z) + Math.max(0.08, cordon(x, z)), calzadaNueve(x, z));
};
/* techo o piso mas alto que quede por debajo de y */
function techoBajo(x, z, y) {
  let r = pisoAP(x, z);
  const s = surface(x, z);
  if (s && s.y > r) r = s.y;
  nearB(x, z, 2, (i) => {
    const t = CITY.P[i * 4 + 1] + CITY.D[i * 4 + 1];
    if (CITY.D[i * 4 + 1] > 1 && t > r && t < y + 1.2 && footIn(i, x, z, 0.1)) r = t;
  });
  return r;
}
function pilotoAP() {
  if (!G.pie) {
    G.pie = buildPiloto();
    G.pie.scale.setScalar(0.56);
    scene.add(G.pie);
  }
  return G.pie;
}
/* desde el paracaidas, al tocar el piso */
function aPieDesde(e) {
  AP.on = true;
  AP.m = 'pie';
  AP.p.copy(e.p).setY(e.piso);
  if (e.agua) {
    aLaOrilla(AP.p);
    havePrev = false;
    FUN = 1;
  }
  AP.a = e.dir || 0;
  AP.v.set(0, 0, 0);
  AP.vz = 0;
  AP.cam = 0;
  AP.nac = T;
  AP.desc = 'salto';
  pilotoAP().visible = true;
  G.chute.pil.visible = false;
  P.dead = true;
  say(`${teclaAP()} para subirte a un auto`, 5, 'calle');
}
const teclaAP = () => (IN.src === 'pad' ? 'Triángulo' : IN.src === 'touch' ? 'Subir' : keyName(KB.baja));
/* bajarse del avion parado */
function bajarAvion() {
  if (TU || MI || P.dead || !P.gnd || P.spd > 4 || P.cat || P.deck) {
    if (!P.dead && P.gnd && P.deck) say('En el portaaviones te quedás a bordo', 2.5);
    return;
  }
  AP.on = true;
  AP.m = 'pie';
  AP.desc = 'avion';
  AP.av = { p: P.pos.clone(), q: P.q.clone() };
  P.dead = true;
  P.ej = P.ag = P.roto = null;
  P.thr = 0;
  P.fd.pow = [0.05, 0.05];
  P.vel.set(0, 0, 0);
  _pa.set(-3.4, 0, -3).applyQuaternion(P.q).add(P.pos); // prettier-ignore
  AP.p.set(_pa.x, pisoAP(_pa.x, _pa.z), _pa.z);
  f_.copy(AXF).applyQuaternion(P.q);
  AP.a = Math.atan2(f_.x, -f_.z);
  AP.v.set(0, 0, 0);
  AP.nac = T;
  pilotoAP().visible = true;
  havePrev = false;
  say('Bajaste del avión. Volvé cuando quieras', 4);
}
function volverAvion() {
  const a = AP.av;
  salirDeAPie();
  P.dead = false;
  P.pos.copy(a.p);
  P.q.copy(a.q);
  P.vel.set(0, 0, 0);
  P.w.set(0, 0, 0);
  G.pj.grp.visible = true;
  camS.init = false;
  havePrev = false;
  say('A bordo', 2);
}
function salirDeAPie() {
  if (AP.me) scene.remove(AP.me);
  AP.me = null;
  if (G.pie) G.pie.visible = false;
  if (AP.son) sA(AP.son.g.gain, 0, 0.05);
  for (const d of AP.dej || []) scene.remove(d.me);
  AP.dej = [];
  AP.on = false;
  $('t-auto').hidden = true;
}
/* faros: el charco de luz sobre el asfalto, adelante del auto */
function luzFaros(g, M) {
  if (!AP.faro) {
    AP.faro = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uNight: U.uNight, uWet: U.uWet },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vQ;void main(){vQ=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform float uNight,uWet;varying vec2 vQ;void main(){float d=vQ.y,l=0.;for(int i=0;i<2;i++){float x=(vQ.x-.5+(float(i)-.5)*(.1+.05*d))/(.045+.3*d);l+=exp(-x*x*2.2);}l*=smoothstep(0.,.05,d)*exp(-d*2.4)*(1.-smoothstep(.6,1.,d));gl_FragColor=vec4(vec3(1.,.9,.7)*l*.2*clamp(uNight+uWet*.25,0.,1.),1.);}',
      }),
    );
    AP.faro.renderOrder = 3;
  }
  AP.faro.scale.set(16, 1, 44);
  AP.faro.position.set(0, 0.09, M.lo[2] - 21.5);
  g.add(AP.faro);
}
/* arma el auto propio: carroceria y cuatro ruedas que giran y doblan */
function armarAuto(tp, col) {
  const M = VEH.m[TIPOS[tp]],
    g = new THREE.Group(),
    cu = new THREE.Group(),
    mat = matVeh(col, 1),
    I = M.g.index.array,
    par = [[], [], [], [], []];
  for (let t = 0; t < I.length; t += 3) par[M.pz[I[t]]].push(I[t], I[t + 1], I[t + 2]);
  g.ru = [];
  par.forEach((L, k) => {
    if (!L.length) return;
    const m = new THREE.Mesh(M.geo(L), mat);
    m.castShadow = m.receiveShadow = true;
    if (!k) return cu.add(m);
    const c = M.ruedas[k],
      e = new THREE.Group(),
      r = new THREE.Group();
    m.position.set(-c[0], -c[1], -c[2]);
    r.add(m);
    e.add(r);
    e.position.set(c[0], c[1], c[2]);
    g.add(e);
    g.ru.push({ e, r, x: c[0], y: c[1], z: c[2], R: Math.max(0.2, c[1]) });
  });
  g.add(cu);
  g.cu = cu;
  g.scale.setScalar(AE);
  scene.add(g);
  return g;
}
const lin = (v) => Math.pow(v / 255, 2.2);
/* saca un auto del transito; la repeticion y la ciudad nueva lo devuelven */
function sacarAuto(c, i) {
  const K = c.c.array,
    o = i * 4,
    b0 = c.b.array.slice(o, o + 4);
  DES.car.push([c, i, b0, K.slice(o, o + 4)]);
  c.b.array[o] = -80;
  jA(c.b, o, b0);
  c.b.needsUpdate = true;
}
/* antes de aparecer en la calle: que no haya otro auto en el mismo lugar */
function despejarCalle(x, z, a) {
  const fx = Math.sin(a),
    fz = -Math.cos(a);
  for (const c of G.carL) {
    if (Math.hypot(c.cx - x, c.cz - z) > c.R + 20) continue;
    for (let i = 0; i < c.t.length; i++) {
      if (c.b.array[i * 4] < -50) continue;
      posAuto(c, i, _tb);
      const l = (_tb.x - x) * fx + (_tb.z - z) * fz,
        w = (_tb.z - z) * fx - (_tb.x - x) * fz;
      if (Math.abs(w) < 1.5 && l > -13 && l < 12) sacarAuto(c, i);
    }
  }
}
/* sube al auto mas cercano: uno propio estacionado o el primero del transito */
function subirAuto() {
  let m = 8,
    q = null;
  for (const d of AP.dej || []) {
    const e = Math.hypot(d.p.x - AP.p.x, d.p.z - AP.p.z);
    if (e < m) ((m = e), (q = { d }));
  }
  for (const [c, i] of TRN.l) {
    if (c.b.array[i * 4] < -50) continue;
    posAuto(c, i, _tb);
    const e = Math.hypot(_tb.x - AP.p.x, _tb.z - AP.p.z);
    if (e < m && Math.abs(_tb.y - AP.p.y) < 3) ((m = e), (q = { c, i, ..._tb }));
  }
  if (!q) return false;
  if (q.d) {
    AP.dej.splice(AP.dej.indexOf(q.d), 1);
    ponerAuto(q.d.tp, q.d.col, q.d.p.x, q.d.p.z, q.d.a, 0, q.d.me, q.d.hp);
  } else {
    const K = q.c.c.array,
      o = q.i * 4;
    sacarAuto(q.c, q.i);
    ponerAuto(q.c.t[q.i], [lin(K[o]), lin(K[o + 1]), lin(K[o + 2])], q.x, q.z, Math.atan2(q.fx, -q.fz), q.v * 0.3);
  }
  return true;
}
function ponerAuto(tp, col, x, z, a, u = 0, me = null, hp = 100) {
  initMotorAuto();
  const M = VEH.m[TIPOS[tp]];
  Object.assign(AP, { on: true, m: 'auto', tp, col, a, u, w: 0, gi: 0, ro: 0, ca: 0, rp: 0, su: 0, sv: 0, hp, rpm: 0, mar: 1, L: (M.hi[2] - M.lo[2]) * AE, W: (M.hi[0] - M.lo[0]) * AE, me: me || armarAuto(tp, col) }); // prettier-ignore
  AP.p.set(x, pisoAP(x, z), z);
  luzFaros(AP.me, M);
  AP.faro.visible = true;
  P.dead = true;
  if (G.pie) G.pie.visible = false;
  camS.yaw = camS.pit = 0;
  ev('puerta');
  say(
    `${MAN[tp].n}. ${teclaAP()} para bajarte, ${IN.src === 'pad' ? 'Cruz' : 'Espacio'} freno de mano, ${IN.src === 'pad' ? 'Cuadrado' : 'G'} bocina`,
    4.5,
    'calle',
  );
}
function bajarAuto() {
  if (Math.abs(AP.u) > 9) return say('Frená antes de bajarte', 2, 'calle');
  const s = -(AP.W / 2 + 0.7);
  (AP.dej = AP.dej || []).push({ me: AP.me, p: AP.p.clone(), a: AP.a, tp: AP.tp, col: AP.col, hp: AP.hp });
  if (AP.dej.length > 5) scene.remove(AP.dej.shift().me);
  AP.me = null;
  AP.faro.visible = false;
  AP.p.x += Math.cos(AP.a) * s;
  AP.p.z += Math.sin(AP.a) * s;
  AP.p.y = pisoAP(AP.p.x, AP.p.z);
  AP.m = 'pie';
  AP.v.set(0, 0, 0);
  pilotoAP().visible = true;
  ev('puerta');
}
/* menu: arranca directamente en la calle, al pie del Obelisco */
function startCalle() {
  start('libre');
  G.pj.grp.visible = false;
  msgs = [];
  AP.desc = 'menu';
  ponerAuto(0, [0.42, 0.02, 0.015], ...carrilLibre(wx(1387) + 8, wz(1000), 0));
  havePrev = false;
  camS.init = false;
  say(`${IN.src === 'pad' ? 'Share' : keyName(KB.mapa)}: mapa, para ir a cualquier lugar`, 5);
}
function stepAPie(dt) {
  dt = Math.min(dt, 0.05);
  const e = IN.ev;
  if (e.baja || e.tgt) {
    if (AP.m === 'auto') bajarAuto();
    else if (AP.av && AP.desc === 'avion' && AP.p.distanceTo(AP.av.p) < 9) return volverAvion();
    else if (!subirAuto()) {
      if (cercaHangar()) return start('despegue');
      say('No hay ningún auto cerca', 1.8, 'calle');
    }
  }
  if (e.flare && AP.m === 'auto') bocina();
  if (e.cam) {
    AP.cam = (AP.cam + 1) % 3;
    havePrev = false;
  }
  if (AP.m === 'auto') moverAuto(dt);
  else caminar(dt);
  if (!AP.on) return;
  /* el resto del mundo sigue al jugador */
  P.pos.copy(AP.p);
  P.pos.y += 0.8;
  P.alt = 1;
  P.spd = AP.m === 'auto' ? Math.abs(AP.u) : AP.v.length();
  if (AP.t0 === undefined || T - AP.t0 > 2.5) {
    AP.t0 = T;
    if (Math.random() < 0.5) poblarAves(AP.p.x, AP.p.z, 2);
  }
}
const cercaHangar = () => Math.hypot(AP.p.x - RWY.ax, AP.p.z - RWY.az) < 60;
/* --- a pie --- */
function caminar(dt) {
  const g = G.pie,
    ca = AP.az ?? AP.a,
    adel = -IN.p * (SET.inv ? -1 : 1),
    lado = IN.r,
    l = Math.min(1, Math.hypot(adel, lado)),
    corre = IN.th > 0.3,
    vm = corre ? 5 : 1.75;
  if (l > 0.08) {
    const d = ca + Math.atan2(lado, adel);
    AP.a += Math.atan2(Math.sin(d - AP.a), Math.cos(d - AP.a)) * (1 - Math.exp(-9 * dt));
    _pa.set(Math.sin(d), 0, -Math.cos(d)).multiplyScalar(vm * l);
  } else _pa.set(0, 0, 0);
  AP.v.lerp(_pa, 1 - Math.exp(-7 * dt));
  const nx = AP.p.x + AP.v.x * dt,
    nz = AP.p.z + AP.v.z * dt,
    y = AP.p.y,
    libre = (x, z) => !hitBuilding(x, y + 0.6, z, 0.22) && pisoAP(x, z) < y + 0.9 && coastDist(x, z) > 0.5;
  if (libre(nx, nz)) {
    AP.p.x = nx;
    AP.p.z = nz;
  } else if (libre(nx, AP.p.z)) AP.p.x = nx;
  else if (libre(AP.p.x, nz)) AP.p.z = nz;
  const s = techoBajo(AP.p.x, AP.p.z, AP.p.y + 0.6);
  if (AP.p.y > s + 0.25) {
    AP.vz -= GRAV * dt;
    AP.p.y = Math.max(s, AP.p.y + AP.vz * dt);
  } else {
    if (AP.vz < -9) {
      ev('choque', AP.p.clone());
      camS.sh = 0.8;
    }
    AP.vz = 0;
    AP.p.y = damp(AP.p.y, s, 14, dt);
  }
  if (IN.gun && AP.p.y <= s + 0.05) {
    AP.vz = 4.4;
    AP.p.y += 0.3;
  }
  /* de noche lo alcanza la luz de los faroles */
  if (AP.nn !== U.uNight.value) {
    AP.nn = U.uNight.value;
    g.traverse((o) => o.isMesh && o.material.emissive?.copy(o.material.color).multiplyScalar(0.05 * AP.nn));
  }
  /* marcha */
  const v = Math.hypot(AP.v.x, AP.v.z);
  const k = clamp(v / 1.6, 0, 1),
    c = clamp((v - 2) / 2.6, 0, 1),
    A = lerp(0.5, 0.92, c) * k,
    f0 = AP.paso;
  /* cada paso avanza lo que abren las piernas: asi el pie no patina */
  AP.paso += (v * dt * Math.PI) / (1.3 * Math.sin(Math.max(A, 0.2)) * lerp(1, 1.4, c));
  const f = AP.paso,
    ai = AP.p.y > s + 0.12 ? 1 : 0,
    r = Math.sin(T * 1.6) * 0.03;
  if (v > 0.5 && !ai && Math.floor(f / Math.PI + 0.5) !== Math.floor(f0 / Math.PI + 0.5))
    ev('paso', AP.p.clone(), lerp(0.6, 1, c));
  g.position.copy(AP.p);
  g.position.y += Math.abs(Math.cos(f)) * 0.03 * k;
  g.rotation.set(0, -AP.a, 0);
  posarPiloto(
    g,
    [Math.sin(f) * A * 0.8 + r + ai + 0.06, 0.1 - r * 0.6, 0.3 + c * 1.1 + (1 - k) * 0.12],
    [-Math.sin(f) * A * 0.8 - r + ai - 0.04, 0.1 + r * 0.6, 0.3 + c * 1.1 + (1 - k) * 0.3],
    -Math.sin(f) * A + ai * 0.5,
    Math.sin(f) * A + ai * 0.2,
    -Math.max(0, Math.cos(f)) * A * 1.4 - ai * 0.7,
    -Math.max(0, -Math.cos(f)) * A * 1.4 - ai * 0.5,
    -0.03 - c * 0.14,
  );
  /* te atropellan */
  for (const [q, i] of TRN.l) {
    posAuto(q, i, _tb);
    const d = Math.hypot(_tb.x - AP.p.x, _tb.z - AP.p.z);
    if (d > 1 || Math.abs(_tb.y - AP.p.y) > 1.5) continue;
    if (_tb.v < 1) {
      /* uno estacionado: se lo rodea */
      AP.p.x += ((AP.p.x - _tb.x) / Math.max(d, 0.1)) * (1 - d);
      AP.p.z += ((AP.p.z - _tb.z) / Math.max(d, 0.1)) * (1 - d);
      continue;
    }
    AP.v.set(_tb.fx * 6 - _tb.fz * 5, 0, _tb.fz * 6 + _tb.fx * 5);
    AP.vz = 3;
    AP.p.y += 0.35;
    ev('choque', AP.p.clone());
    camS.sh = 0.9;
    rumble(0.8, 0.5, 200);
  }
}
/* --- auto --- */
function moverAuto(dt) {
  const C = MAN[AP.tp],
    me = AP.me,
    mano = IN.gun,
    gas = clamp(IN.th + (IN.src === 'pad' ? 0 : -IN.p * (SET.inv ? -1 : 1)), -1, 1),
    roto = AP.hp <= 0,
    lluvia = 1 - U.uWet.value * 0.28,
    pasto = Math.abs(AP.p.y) < 40 && sobreVerde(AP.p.x, AP.p.z),
    ag = (pasto ? 0.62 : 1) * lluvia;
  AP.gi = damp(AP.gi, IN.r * C.g * lerp(1, 0.2, clamp(Math.abs(AP.u) / 24, 0, 1)), 7, dt);
  /* motor y freno */
  let a = 0;
  if (!roto && gas > 0.03) a = AP.u < -0.5 ? 14 * gas : C.ac * gas * Math.max(0, 1 - (AP.u / C.vm) ** 2);
  else if (gas < -0.03) a = AP.u > 0.6 ? -15 * -gas : -C.ac * 0.7 * -gas * Math.max(0, 1 - (AP.u / -7) ** 2);
  a *= ag;
  a -= AP.u * 0.045 + Math.sign(AP.u) * Math.min(Math.abs(AP.u) / dt, pasto ? 1.4 : 0.45);
  if (mano) a -= Math.sign(AP.u) * Math.min(Math.abs(AP.u) / dt, 6 * ag);
  AP.u += a * dt;
  if (Math.abs(AP.u) < 0.04 && Math.abs(gas) < 0.03) AP.u = 0;
  /* giro: bicicleta con agarre limitado; con freno de mano la cola se va */
  const Lb = AP.L * 0.62,
    r = (AP.u / Lb) * Math.tan(AP.gi),
    lim = ((mano ? 4.5 : 10.5) * ag) / Math.max(Math.abs(AP.u), 1),
    rr = clamp(r, -lim * 1.35, lim * 1.35);
  AP.ro = damp(AP.ro, rr * (mano ? 1.55 : 1), mano ? 5 : 11, dt);
  AP.a += AP.ro * dt;
  AP.w += -AP.ro * AP.u * dt;
  const lat = clamp(-AP.w / dt, -11 * ag * (mano ? 0.32 : 1), 11 * ag * (mano ? 0.32 : 1));
  AP.w += lat * dt;
  const fx = Math.sin(AP.a),
    fz = -Math.cos(AP.a),
    vx = fx * AP.u - fz * AP.w,
    vz = fz * AP.u + fx * AP.w;
  AP.v.set(vx, 0, vz);
  const x0 = AP.p.x,
    z0 = AP.p.z;
  AP.p.x += vx * dt;
  AP.p.z += vz * dt;
  chocarAuto(x0, z0, fx, fz);
  if (AP.m !== 'auto') return;
  /* suspension: el piso bajo cada rueda da altura, cabeceo y rolido */
  const h = (l, w) => pisoAP(AP.p.x + fx * l - fz * w, AP.p.z + fz * l + fx * w),
    l = AP.L * 0.34,
    w = AP.W * 0.42,
    a1 = h(l, -w),
    a2 = h(l, w),
    a3 = h(-l, -w),
    a4 = h(-l, w),
    ym = (a1 + a2 + a3 + a4) / 4;
  if (coastDist(AP.p.x, AP.p.z) < -1.5) return hundirAuto();
  AP.sv += ((ym - AP.p.y) * 150 - AP.sv * 15) * dt;
  AP.p.y = Math.max(ym - 0.06, AP.p.y + AP.sv * dt);
  AP.ca = damp(AP.ca, Math.atan2((a1 + a2 - a3 - a4) / 2, 2 * l), 9, dt);
  AP.rp = damp(AP.rp, Math.atan2((a1 + a3 - a2 - a4) / 2, 2 * w), 9, dt);
  AP.su = damp(AP.su, clamp(a * 0.0085, -0.07, 0.07), 6, dt);
  AP.li = damp(AP.li || 0, clamp(-AP.ro * AP.u * 0.0075, -0.085, 0.085), 6, dt);
  me.position.copy(AP.p);
  me.quaternion.setFromEuler(new THREE.Euler(AP.ca, -AP.a, AP.rp, 'YXZ'));
  me.cu.rotation.set(AP.su, 0, -AP.li);
  for (const q of me.ru) {
    if (q.z < 0) q.e.rotation.y = -AP.gi;
    if (!(mano && q.z > 0)) q.r.rotation.x -= (AP.u * dt) / (q.R * AE);
  }
  /* humo de goma, polvo en el pasto y humo del motor golpeado */
  const des = Math.abs(AP.w) + (mano ? Math.abs(AP.u) * 0.4 : 0);
  if (des > 2.6 && Math.random() < dt * 40) {
    const s = Math.random() < 0.5 ? -1 : 1;
    emit(pasto ? 8 : 3, AP.p.x - fx * l - fz * w * s, AP.p.y + 0.15, AP.p.z - fz * l + fx * w * s, rnd(1), 0.6, rnd(1), 0.9, 0.34); // prettier-ignore
  }
  if (!pasto && des > 3.4 && T > (AP.gomaT || 0)) {
    AP.gomaT = T + 0.55;
    ev('goma', AP.p.clone(), 0.5);
  }
  if (AP.hp < 45 && Math.random() < dt * 20) emit(0, AP.p.x + fx * l, AP.p.y + 0.6, AP.p.z + fz * l, rnd(0.5), 1.4, rnd(0.5), 1.6, 0.35); // prettier-ignore
  if (AP.hp <= 0) {
    AP.fu = (AP.fu || 0) + dt;
    emit(1, AP.p.x + fx * l, AP.p.y + 0.5, AP.p.z + fz * l, rnd(0.6), 2, rnd(0.6), 0.4, 0.5);
    if (AP.fu > 4.5) estallarAuto();
  }
  /* cambios: el regimen sube y cae con cada marcha */
  const vk = Math.abs(AP.u) / C.vm,
    mar = clamp(Math.floor(vk * 5.2), 0, 4);
  AP.mar = AP.u < -0.3 ? 'R' : mar + 1;
  AP.rpm = damp(AP.rpm, roto ? 0 : 0.2 + (vk * 5.2 - mar) * 0.55 + Math.max(0, gas) * 0.16, 8, dt);
  sonidoAuto(gas, des);
}
/* pasto, tierra y arena: donde no hay calle ni vereda */
const sobreVerde = (x, z) => [1, 4, 5, 6].includes(manzanaEn(x, z)?.t);
function golpeAuto(v, x, y, z) {
  if (v < 2.5) return;
  const d = clamp((v - 2.5) * 1.7, 0, 60);
  AP.hp -= d;
  ev(v > 11 ? 'golpazo' : 'choque', V3(x, y, z));
  camS.sh = Math.max(camS.sh, clamp(v / 14, 0.15, 1.2));
  rumble(clamp(v / 16, 0.2, 1), 0.6, 220);
  if (v > 6) for (let i = 0; i < clamp(v - 4, 2, 10); i++) emit(2, x, y, z, rnd(9), rnd(1, 7), rnd(9), 0.45, 0.07);
  if (v > 8) dust(x, y, z, 0.8, 4);
  if (AP.hp <= 0 && !AP.fu) say('El motor se prende fuego: salí ya', 3.5, 'calle');
}
function chocarAuto(x0, z0, fx, fz) {
  const l = AP.L / 2,
    w = AP.W / 2,
    y = AP.p.y + 0.55;
  /* paredes: se mira en seis puntos del contorno */
  for (const [a, b] of [
    [l, -w],
    [l, 0],
    [l, w],
    [-l, -w],
    [-l, w],
    [0, w],
    [0, -w],
  ]) {
    // prettier-ignore
    const x = AP.p.x + fx * a - fz * b,
      z = AP.p.z + fz * a + fx * b;
    if (!hitBuilding(x, y, z, 0.08)) continue;
    const i = HIT.i,
      v = AP.v.length();
    let d = i >= 0 && CITY.D[i * 4 + 1] > 0 ? contraCaja(i, _pb.set(x, y, z), _pn) : 0;
    if (!d || _pn.y > 0.5) {
      _pn.set(x0 - AP.p.x, 0, z0 - AP.p.z);
      if (_pn.lengthSq() < 1e-6) _pn.set(-fx, 0, -fz);
      _pn.normalize();
      d = 0.12;
    }
    AP.p.x += _pn.x * (d + 0.02);
    AP.p.z += _pn.z * (d + 0.02);
    const vn = AP.v.dot(_pn);
    if (vn < 0) {
      golpeAuto(-vn, x, y, z);
      AP.v.addScaledVector(_pn, -vn * 1.25);
      AP.u = AP.v.x * fx + AP.v.z * fz;
      AP.w = -AP.v.x * fz + AP.v.z * fx;
      AP.u *= 0.93;
      /* pegarle de costado lo hace girar */
      AP.ro += (a * (_pn.x * -fz + _pn.z * fx) - b * (_pn.x * fx + _pn.z * fz)) * -vn * 0.12;
      if (i >= 0 && -vn > 17) hitB(i, v * 1.1, V3(x, y, z), 1.1);
    }
  }
  /* pilares de autopista */
  for (const p of HWB.pi) {
    if (p.roto) continue;
    const dx = AP.p.x - p.x,
      dz = AP.p.z - p.z,
      d = Math.hypot(dx, dz);
    if (d > 1 + w || d < 0.01) continue;
    _pn.set(dx / d, 0, dz / d);
    AP.p.addScaledVector(_pn, 1 + w - d);
    const vn = AP.v.dot(_pn);
    if (vn < 0) {
      golpeAuto(-vn, p.x + _pn.x, y, p.z + _pn.z);
      AP.u *= -0.25;
      AP.w *= 0.3;
    }
  }
  /* otros autos: salen despedidos segun el peso de cada uno */
  const C = MAN[AP.tp];
  for (const [c, i] of TRN.l) {
    if (c.b.array[i * 4] < -50) continue;
    posAuto(c, i, _tb);
    const dx = _tb.x - AP.p.x,
      dz = _tb.z - AP.p.z,
      a = dx * fx + dz * fz,
      b = -dx * fz + dz * fx,
      o = medidaAuto(c.t[i]);
    if (Math.abs(a) > l + o.x * 0.42 || Math.abs(b) > w + o.z * 0.6 || Math.abs(_tb.y - AP.p.y) > 1.6) continue;
    const m = MAN[c.t[i]].m,
      rx = AP.v.x - _tb.fx * _tb.v,
      rz = AP.v.z - _tb.fz * _tb.v,
      v = Math.hypot(rx, rz);
    if (v < 1.2) {
      AP.p.x -= rx * 0.02;
      continue;
    }
    golpeAuto((v * m) / (m + C.m) + 1.5, AP.p.x + dx / 2, y, AP.p.z + dz / 2);
    quitarAuto(c, i, V3((rx * C.m * 1.5) / (m + C.m) + rnd(1), 1.2 + v * 0.16, (rz * C.m * 1.5) / (m + C.m) + rnd(1)));
    AUT.l[AUT.l.length - 1].w = clamp(v * 0.32, 0.4, 5) * (Math.random() < 0.5 ? -1 : 1);
    AP.u *= clamp(C.m / (m + C.m) + 0.12, 0.2, 0.95);
    AP.ro += rnd(v * 0.05);
  }
}
/* la orilla mas cercana con lugar para pararse: se sigue la distancia a la costa */
function aLaOrilla(p) {
  for (let k = 0; k < 60; k++) {
    const d = coastDist(p.x, p.z);
    if (d > 4 && !hitBuilding(p.x, landH(p.x, p.z) + 0.6, p.z, 0.4)) break;
    const gx = coastDist(p.x + 3, p.z) - coastDist(p.x - 3, p.z),
      gz = coastDist(p.x, p.z + 3) - coastDist(p.x, p.z - 3),
      l = Math.hypot(gx, gz) || 1,
      q = d < 0 ? -d * 0.8 + 4 : 4;
    p.x += (gx / l) * q + (l < 0.5 ? rnd(20) : 0);
    p.z += (gz / l) * q + (l < 0.5 ? rnd(20) : 0);
  }
  p.y = pisoAP(p.x, p.z);
}
function hundirAuto() {
  splash(AP.p, 0.9, t1.copy(AP.v).multiplyScalar(0.4), 0.8);
  ev('agua', AP.p.clone(), 1);
  scene.remove(AP.me);
  AP.me = null;
  aLaOrilla(AP.p);
  AP.m = 'pie';
  AP.v.set(0, 0, 0);
  pilotoAP().visible = true;
  if (AP.son) sA(AP.son.g.gain, 0, 0.1);
  havePrev = false;
  say('El auto se fue al río. Saliste nadando', 3.5);
}
function estallarAuto() {
  const p = AP.p.clone();
  AP.fu = 0;
  bajarAuto_();
  boom(p.setY(p.y + 0.6), 0.9);
  say('El auto explotó', 2.5, 'calle');
}
function bajarAuto_() {
  vuelaAuto(AP.p.x, AP.p.y + 0.6, AP.p.z, AP.a - Math.PI / 2, AP.tp, [0.03, 0.03, 0.03], V3(rnd(2), 9, rnd(2)));
  scene.remove(AP.me);
  AP.me = null;
  AP.p.x += Math.cos(AP.a) * -3.4;
  AP.p.z += Math.sin(AP.a) * -3.4;
  AP.p.y = pisoAP(AP.p.x, AP.p.z);
  AP.m = 'pie';
  AP.v.set(0, 0, 0);
  pilotoAP().visible = true;
  if (AP.son) sA(AP.son.g.gain, 0, 0.1);
}
/* motor: dos osciladores desafinados por un filtro que se abre con el acelerador */
function initMotorAuto() {
  if (AP.son || !AU.on) return;
  const c = AU.c,
    g = c.createGain(),
    f = c.createBiquadFilter(),
    o = [0, 1, 2].map((i) => {
      const q = c.createOscillator(),
        h = c.createGain();
      q.type = i === 1 ? 'square' : 'sawtooth';
      h.gain.value = [0.5, 0.28, 0.22][i];
      q.connect(h).connect(f);
      q.start();
      return q;
    });
  f.type = 'lowpass';
  f.Q.value = 1.1;
  g.gain.value = 0;
  f.connect(g).connect(AU.pz);
  AP.son = { g, f, o };
}
function sonidoAuto(gas) {
  const s = AP.son;
  if (!s) return;
  const b = (AP.tp > 6 ? 30 : AP.tp > 4 ? 40 : 48) * (0.75 + AP.rpm * 2.7);
  sA(s.o[0].frequency, b, 0.05);
  sA(s.o[1].frequency, b * 0.502, 0.05);
  sA(s.o[2].frequency, b * 2.01 + Math.sin(T * 31) * 2, 0.05);
  sA(s.f.frequency, 240 + AP.rpm * 900 + Math.max(0, gas) * 900, 0.06);
  sA(s.g.gain, AP.hp > 0 ? 0.045 + Math.max(0, gas) * 0.05 + AP.rpm * 0.03 : 0, 0.06);
}
/* camara en tercera persona, con el mouse o el stick para mirar alrededor */
function camaraAPie(dt) {
  const au = AP.m === 'auto',
    lar = au ? AP.L : 1;
  P.deadT += dt;
  if (au && AP.cam === 1) {
    /* desde el paragolpes: el camino entero a la vista */
    const y = VEH.m[TIPOS[AP.tp]].hi[1] * AE;
    camera.position.set(0, y * 0.62, -AP.L * 0.5 - 0.12).applyQuaternion(AP.me.quaternion).add(AP.p); // prettier-ignore
    q2.setFromEuler(new THREE.Euler(camS.pit - 0.02, -camS.yaw, 0, 'YXZ'));
    camera.quaternion.copy(AP.me.quaternion).multiply(q2);
    camera.fov = damp(camera.fov, 66, 4, dt);
    camera.updateProjectionMatrix();
    AP.az = AP.a;
    return;
  }
  const lejos = au ? (AP.cam === 2 ? 3.4 : 2) * lar + 2.4 : AP.cam === 2 ? 6.5 : 3.8,
    alto = au ? (AP.cam === 2 ? 3.3 : 1.35) + lar * 0.26 : 1.35;
  /* de a poco vuelve a ponerse atras */
  const at = au ? AP.a + (AP.u < -2 ? 0 : clamp(AP.w * 0.03, -0.35, 0.35)) : (AP.az ?? AP.a);
  AP.az = AP.az ?? AP.a;
  if (au)
    AP.az += Math.atan2(Math.sin(at - AP.az), Math.cos(at - AP.az)) * (1 - Math.exp(-(2 + Math.abs(AP.u) * 0.16) * dt));
  else {
    AP.az += (IN.lx * 2.6 + (mouse.x - (AP.mx || 0)) * 1.6) * dt * (mouse.d ? 60 : 1) * (mouse.d ? 1 : 1);
    AP.mx = mouse.x;
    /* caminando para adelante la camara se acomoda sola */
    if (Math.abs(IN.lx) < 0.05 && !mouse.d && AP.v.lengthSq() > 1) AP.az += Math.atan2(Math.sin(AP.a - AP.az), Math.cos(AP.a - AP.az)) * (1 - Math.exp(-0.9 * dt)); // prettier-ignore
  }
  const az = AP.az + (au ? camS.yaw : 0),
    pi = clamp(0.2 + (au ? 0 : 0.05) - camS.pit * 0.7, -0.05, 1.1);
  _pa.copy(AP.p);
  _pa.y += au ? 0.75 : 0.85;
  let d = lejos;
  for (let k = 0; k < 9; k++) {
    t1.set(-Math.sin(az) * Math.cos(pi) * d, Math.sin(pi) * d + alto * 0.55, Math.cos(az) * Math.cos(pi) * d).add(_pa);
    t1.y = Math.max(t1.y, pisoAP(t1.x, t1.z) + 0.45);
    if (!hitBuilding(t1.x, t1.y, t1.z, 0.35)) break;
    d *= 0.78;
  }
  if (!AP.cp || camera.position.distanceTo(t1) > 60) camera.position.copy(t1);
  AP.cp = 1;
  /* de atras acompaña rapido; de costado con un poco de inercia */
  camera.position.lerp(t1, 1 - Math.exp(-(d < lejos * 0.8 ? 20 : au ? 11 : 13) * dt));
  camera.up.copy(AXU);
  t2.copy(_pa);
  t2.y += au ? 0.35 : 0.12;
  camera.lookAt(t2);
  if (SET.shake && camS.sh > 0.01) {
    const s = camS.sh * 0.012;
    camera.quaternion.multiply(q1.setFromEuler(new THREE.Euler(rnd(s), rnd(s), rnd(s))));
  }
  camera.fov = damp(camera.fov, 58 + (au ? clamp(Math.abs(AP.u) * 0.55, 0, 16) : 0), 3, dt);
  camera.updateProjectionMatrix();
}
