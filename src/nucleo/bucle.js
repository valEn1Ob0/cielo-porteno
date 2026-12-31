/* --- Bucle --- */
let fpsN = 0,
  fpsT = 0,
  fpsV = 0;
let last = 0,
  menuA = 0;
function update(dt) {
  readInput(dt);
  padStatus();
  if (state === 'rep') return stepRep(dt);
  if (state === 'foto') return stepFoto(dt);
  if (state !== 'fly') {
    if (!$('plano').hidden) stepMapa(dt);
    menuPad();
    if (state === 'menu') {
      menuA += dt;
      const s = 168;
      P.pos.addScaledVector(P.vel, dt);
      if (P.pos.x > wx(1750) || P.pos.x < wx(300)) {
        resetPlayer();
        P.pos.set(wx(700), 300, wz(1080));
      }
      P.spd = s * 0.8;
      const b = Math.sin(menuA * 0.22) * 0.35;
      f_.set(1, Math.sin(menuA * 0.17) * 0.05, -0.16 + Math.sin(menuA * 0.11) * 0.12).normalize();
      P.vel.copy(f_).multiplyScalar(s);
      t3.set(-Math.sin(b) * f_.z * -1, Math.cos(b), Math.sin(b) * f_.x * 1).normalize();
      lookQ(P.q, f_.clone(), t3.clone());
      P.pow = 0.9;
      P.fd.flap = 0;
      P.fd.M = 0.7;
      P.sweep = damp(P.sweep, 0.25, 1, dt);
      P.ab = damp(P.ab, 0.75, 1, dt);
      P.alt = P.pos.y;
      P.g = 1;
      P.gear = 0;
      jetFx(dt);
      const a = 2.55 + Math.sin(menuA * 0.07) * 0.5;
      t1.set(Math.sin(a) * 25, 5.5 + Math.sin(menuA * 0.13) * 3.5, Math.cos(a) * 25);
      t1.applyAxisAngle(AXU, -Math.PI / 2);
      camera.position.copy(P.pos).add(t1);
      camera.up.copy(AXU);
      t2.copy(P.pos).addScaledVector(f_, 6);
      if (HW > 900) {
        t3.crossVectors(t1, AXU).normalize();
        t2.addScaledVector(t3, 8);
      }
      t2.y += HW < 700 ? -4 : 1;
      camera.lookAt(t2);
      if (camera.fov !== 52) {
        camera.fov = 52;
        camera.updateProjectionMatrix();
      }
      T += dt;
      U.uT.value = T;
      stepWorld(dt);
    }
    if (state === 'dead') {
      T += dt;
      U.uT.value = T;
      stepEject(dt);
      stepAgua(dt);
      stepWing(dt);
      stepCamera(dt);
      stepEnemies(dt);
      stepMissiles(dt);
      stepBombs(dt);
      stepAguaArmas(dt);
      stepTanker(dt);
      stepGun(dt);
      stepDebris(dt);
      stepRestos(dt);
      stepDestr(dt);
      stepWorld(dt);
      stepAves(dt);
      if (T < REC.td + 10) recTick();
    }
    if (IN.ev.time) addHours(1);
    IN.ev = {};
    stepAudio();
    return;
  }
  T += dt;
  U.uT.value = T;
  U.uWind.value.set(T * 6, T * 2);
  if (IN.ev.pause) {
    IN.ev = {};
    setPause(true);
    return;
  }
  if ((IN.ev.foto || IN.ev.rep) && !P.dead) {
    const r = IN.ev.rep;
    IN.ev = {};
    setPause(true);
    if (state === 'pause') r ? repOn('pausa') : fotoOn('pausa');
    return;
  }
  if (IN.ev.mapa) {
    IN.ev = {};
    abrirMapa();
    return;
  }
  if (IN.ev.baja && !AP.on) bajarAvion();
  else if (AP.on) stepAPie(dt);
  if (IN.ev.cam && !AP.on) {
    P.cam = (P.cam + 1) % 3;
    camS.init = false;
    if (P.cam === 0) G.pj.grp.visible = true;
    havePrev = false;
  }
  if (IN.ev.time) {
    addHours(1);
    say(`Adelantaste el reloj a las ${clockText().h.slice(0, 5)}`, 2.5, 'reloj');
  }
  if (IN.ev.wx) {
    const L = Object.keys(WXM),
      m = L[(L.indexOf(WX.mode) + 1) % L.length];
    setWeather(m);
    say(`El tiempo cambia: viene ${m === 'nubes' ? 'nubes dispersas' : m}`, 3, 'clima');
  }
  if (IN.ev.hud) hudOn = !hudOn;
  if (IN.ev.labels) {
    SET.labels = !SET.labels;
    $('s-lab').checked = SET.labels;
    saveSet();
  }
  if (IN.ev.mute) {
    SET.vol = SET.vol ? 0 : 0.7;
    $('s-vol').value = SET.vol;
    saveSet();
  }
  if (IN.ev.gear && !P.gnd && !P.dead) {
    P.gearOn = !P.gearOn;
    say(P.gearOn ? 'Tren abajo' : 'Tren arriba', 2, 'tren');
    ev('tren');
  }
  if (IN.ev.restart && !AP.on) {
    again();
    return;
  }
  const n = Math.max(1, Math.ceil(dt / 0.0085)),
    h = dt / n;
  if (!P.dead) {
    for (let i = 0; i < n && !P.dead; i++) flight(h);
  }
  stepTrucos(dt);
  if (!P.dead) stepTanker(dt);
  if (!P.dead) {
    stepDamage(dt);
  }
  if (!P.dead) {
    targeting(dt);
    jetFx(dt);
  } else {
    stepEject(dt);
    stepAgua(dt);
  }
  stepWing(dt);
  stepGun(dt);
  stepMissiles(dt);
  stepBombs(dt);
  stepAguaArmas(dt);
  stepFlares(dt);
  stepEnemies(dt);
  stepDebris(dt);
  stepRestos(dt);
  stepDestr(dt);
  stepGT(dt);
  stepWorld(dt);
  stepAves(dt);
  stepBarrio();
  stepSorpresas(dt);
  stepDestino();
  stepMission(dt);
  if (TU) stepTut(dt);
  stepCamera(dt);
  if (!P.dead || !REC.td || T < REC.td + 10) recTick();
  hitMark -= dt;
  P.hurt = Math.max(0, P.hurt - dt * 1.4);
  G.sunOcc = false;
  msgs.forEach((m) => (m.t -= dt));
  msgs = msgs.filter((m) => m.t > 0);
  if (P.ab > 0.5) rumble(0.12, 0.22, 90);
  if (P.g > 6.5) rumble(0.1, 0.35, 90);
  if (P.fd.buf > 0.25) rumble(P.fd.buf * 0.5, P.fd.buf * 0.3, 90);
  IN.ev = {};
  stepAudio();
  matOut.uniforms.uG.value = P.dead ? 0 : SET.shake || P.loc > 0 ? P.gray : 0;
  matOut.uniforms.uHurt.value = Math.max(P.hurt, (P.red || 0) * 0.8);
}
function tick(now) {
  requestAnimationFrame(tick);
  const real = now - last,
    c0 = performance.now();
  let dt = Math.min(real / 1000, 0.1);
  last = now;
  if (dt <= 0) dt = 0.016;
  if (MED.on) return;
  if (DIAG.gpu || DIAG.roto) {
    protegido('mando', () => readInput(dt));
    if (IN.ev.ok) document.activeElement?.click?.();
    IN.ev = {};
    return;
  }
  /* camara lenta o rapida de la consola */
  const ritmo = state === 'fly' || state === 'dead' ? TR.tiempo : 1;
  protegido('juego', () => update(Math.min(dt * ritmo, 0.14)));
  protegido('imagen', () => dibujar(dt, now));
  finCuadro();
  fpsN++;
  if (now - fpsT > 500) {
    fpsV = Math.round((fpsN * 1000) / (now - fpsT));
    fpsN = 0;
    fpsT = now;
  }
  anotarRitmo(real, performance.now() - c0);
  ajustarCarga(real);
}
/* cielo, efectos, escena y datos en pantalla de un cuadro */
function dibujar(dt, now) {
  f_.copy(AXF).applyQuaternion(state === 'fly' ? P.q : P.q);
  {
    const rf = state === 'rep' || state === 'foto',
      q = state === 'foto' ? (P.pos.distanceTo(FO.tg) < 45 ? P.pos : FO.tg) : rf ? REP.fp : P.pos;
    if (rf) camera.getWorldDirection(f_);
    aimShadow(q.x, q.y, q.z, f_.x, f_.z);
    if (state !== 'pause' && !rf) stepWeather(dt);
  }
  stepSky(dt);
  if (now - (tick.c || 0) > 250) {
    tick.c = now;
    const c = clockText();
    $('hora').textContent = `${c.h.slice(0, 5)}, ${c.f} (${c.k})`;
  }
  stepFX(state === 'pause' || state === 'rep' || state === 'foto' ? 0 : dt);
  stepCockpit(dt);
  /* de lejos los aviones estacionados son un punto: no vale la pena dibujarlos */
  G.estac.visible = Math.hypot(camera.position.x - CV.x, camera.position.z - CV.z) < 1100;
  stepHeat();
  stepOndas();
  stepEspuma();
  stepCrateres();
  stepArboles();
  renderFrame(
    dt,
    state === 'foto'
      ? 0.5
      : state === 'rep'
        ? REP.nm
        : state === 'menu'
          ? 45
          : P.dead
            ? 0.5
            : P.cam === 1
              ? G.ckLow
                ? 4
                : 17
              : P.cam === 2 || CINE.on
                ? 0.5
                : 34,
  );
  drawHud(dt);
}
