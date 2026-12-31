/* ===== Sorpresas escondidas =====
   Cosas que el juego no anuncia. Al encontrar una queda anotada y aparece en el mapa. */
const SEC = {
  l: [
    { id: 'ovni', n: 'Visita al Planetario', x: 1110, z: 543 },
    { id: 'campeones', n: 'Tres vueltas al Obelisco', x: 1381, z: 930 },
    { id: 'carpincho', n: 'Los dueños de la Reserva', x: 1672, z: 1010 },
    { id: 'mate', n: 'El mate más grande', x: 1040, z: 560 },
    { id: 'puente', n: 'Por abajo del puente', x: 1530, z: 962 },
    { id: 'globo', n: 'Paseo en globo', x: 960, z: 640 },
    { id: 'hinchada', n: 'Bocinazo de cancha', x: 1533, z: 1264 },
    { id: 'brindis', n: 'Brindis en el puerto', x: 1560, z: 940 },
    { id: 'clave', n: 'La clave de siempre' },
  ],
  vu: 0,
  ang: null,
  cu: [],
  ov: null,
  gl: null,
  ca: [],
  t: 0,
  fu: 0,
};
const secreto = (id) => (SET.sec || []).includes(id);
function hallar(id) {
  if (secreto(id) || TU) return false;
  const s = SEC.l.find((q) => q.id === id);
  SET.sec = [...(SET.sec || []), id];
  saveSet();
  MAP.puntos = null;
  say(`Sorpresa encontrada: ${s.n} (${SET.sec.length} de ${SEC.l.length})`, 5);
  fanfarria(true);
  return true;
}
/* fuego artificial: un color por estallido, en dos esferas */
function cohetazo(x, y, z, r = 1) {
  const c = Math.random(),
    c2 = (c + 0.35) % 1;
  for (let i = 0; i < 150 * r; i++) {
    const u = Math.random() * 2 - 1,
      a = Math.random() * 6.283,
      s = Math.sqrt(1 - u * u),
      f = i % 3 ? 1 : 0.55,
      v = 44 * r * f * (0.93 + Math.random() * 0.12);
    emit(
      9,
      x,
      y,
      z,
      s * Math.cos(a) * v,
      u * v,
      s * Math.sin(a) * v,
      1.5 + Math.random() * 0.9,
      0.55 * r,
      f === 1 ? c : c2,
    );
  }
  emit(7, x, y, z, 0, 0, 0, 0.12, 9 * r);
  /* el estallido tiñe la ciudad un instante */
  dzC.setHSL(c, 0.85, 0.55);
  const k =
    r * clamp(1.15 - Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z) / 900, 0, 1);
  U.uFue.value.x += dzC.r * k * 0.28;
  U.uFue.value.y += dzC.g * k * 0.28;
  U.uFue.value.z += dzC.b * k * 0.28;
  ev('boom', V3(x, y, z), 0.22);
}
/* papelitos celestes y blancos */
function papelitos(p, n = 60) {
  for (let i = 0; i < n; i++) {
    if (AVE.pl.length > 88) AVE.pl.shift();
    AVE.pl.push({ p: p.clone().add(V3(rnd(9), rnd(4, 15), rnd(9))), v: V3(rnd(5), rnd(2, 9), rnd(5)), t: 0, d: rnd(5, 9), g: rnd(3), w: rnd(8), c: i % 2 ? [0.12, 0.42, 0.8] : [0.95, 0.95, 0.95] }); // prettier-ignore
  }
}
function buildSorpresas() {
  /* globo aerostatico sobre los bosques de Palermo */
  const g = new THREE.Group(),
    m = mallaVeh('globo', undefined, 600);
  m.scale.setScalar(0.42);
  g.add(m);
  scene.add(g);
  SEC.gl = { g, a: 0 };
  /* plato volador: solo de noche */
  const o = new THREE.Group(),
    p = mallaVeh('ovni', [0.4, 0.42, 0.45], 900);
  p.scale.setScalar(2.3);
  o.add(p);
  const lu = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial(), 14);
  lu.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(42), 3);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    lu.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * 8.7, -0.15, Math.sin(a) * 8.7));
  }
  lu.frustumCulled = false;
  o.add(lu);
  const hz = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 9, 46, 24, 1, true),
    /* luz en el aire: fuerte junto a la nave, se apaga hacia abajo y en los bordes, con polvo que sube */
    new THREE.ShaderMaterial({
      uniforms: { uT: U.uT },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec3 vN,vV;varying vec2 vQ;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*vec3(normal.x,0.,normal.z);vV=m.xyz;vQ=uv;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'uniform float uT;varying vec3 vN,vV;varying vec2 vQ;void main(){float b=abs(dot(normalize(vN),normalize(vV)));float k=b*b*(.12+.88*vQ.y*vQ.y);k*=.85+.15*sin(vQ.y*46.-uT*5.);gl_FragColor=vec4(vec3(.22,1.,.62)*.055*k,1.);}',
    }),
  );
  hz.position.y = -23;
  o.add(hz);
  const boca = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 1.7) }),
  );
  boca.rotation.x = Math.PI / 2;
  boca.position.y = -1.6;
  o.add(boca);
  o.visible = false;
  scene.add(o);
  SEC.ov = { g: o, lu, hz, e: 0 };
  /* mate gigante en los bosques */
  {
    const M = new THREE.Group(),
      cu = new THREE.MeshStandardMaterial({ color: 0x5a2f17, roughness: 0.42 }),
      pl = new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.22, metalness: 0.9 }),
      ye = new THREE.MeshStandardMaterial({ color: 0x5f7a2a, roughness: 1 }),
      torno = (q, mt) => mesh(new THREE.LatheGeometry(q.map((v) => new THREE.Vector2(...v)), 40), mt); // prettier-ignore
    M.add(
      torno(
        [
          [0, 0],
          [1.5, 0.05],
          [2.9, 0.7],
          [3.6, 2.2],
          [3.5, 3.9],
          [2.7, 5.3],
          [2.3, 5.9],
        ],
        cu,
      ),
      torno(
        [
          [2.36, 5.7],
          [2.62, 5.8],
          [2.7, 6.3],
          [2.5, 6.5],
          [2.2, 6.4],
          [2.2, 5.7],
        ],
        pl,
      ),
      torno(
        [
          [2.25, 6.05],
          [1, 6.2],
          [0, 6.3],
        ],
        ye,
      ),
    );
    const b = new THREE.CatmullRomCurve3([V3(0.4, 5, 0), V3(1, 8, 0), V3(1.9, 10.4, 0), V3(3.3, 11.3, 0)]);
    M.add(mesh(new THREE.TubeGeometry(b, 24, 0.2, 10), pl));
    /* en el pasto mas cercano, nunca en medio de una calle */
    let x = wx(1040),
      z = wz(560);
    const verde = (a, b) => [0, 1, 2, 3, 4, 5].every((k) => sobreVerde(a + Math.cos(k * 1.047) * 5, b + Math.sin(k * 1.047) * 5)); // prettier-ignore
    for (let k = 0; k < 900 && !verde(x, z); k++) {
      x = wx(1040) + Math.cos(k * 2.4) * Math.sqrt(k) * 7;
      z = wz(560) + Math.sin(k * 2.4) * Math.sqrt(k) * 7;
    }
    M.position.set(x, landH(x, z) + cordon(x, z), z);
    M.scale.setScalar(1.25);
    scene.add(M);
    SEC.mt = M;
  }
  /* carpinchos en la reserva */
  const gc = mallaCarpincho(),
    mc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  SEC.cm = new THREE.InstancedMesh(gc, mc, 9);
  SEC.cm.castShadow = SEC.cm.receiveShadow = true;
  SEC.cm.frustumCulled = false;
  scene.add(SEC.cm);
  for (let i = 0; i < 9; i++) {
    const x = wx(1672) + rnd(8),
      z = wz(1010) + rnd(8);
    SEC.ca.push({ x, z, a: rnd(3.14), e: i > 6 ? 0.5 : rnd(0.85, 1.1), q: rnd(9), v: 0 });
  }
}
/* carpincho: cuerpo macizo, hocico cuadrado, orejas chicas y patas cortas */
function mallaCarpincho() {
  const st = [],
    C = (g, c) => {
      g.userData.c = new THREE.Color(c);
      st.push(g);
    };
  C(
    loft([
      ring(-0.52, 0, 0.5, 0.17, 0.17, 0.2, 2.6, 16),
      ring(-0.3, 0, 0.46, 0.235, 0.25, 0.24, 2.4, 16),
      ring(0, 0, 0.45, 0.27, 0.28, 0.26, 2.3, 16),
      ring(0.32, 0, 0.45, 0.27, 0.27, 0.26, 2.3, 16),
      ring(0.55, 0, 0.44, 0.2, 0.2, 0.22, 2.2, 16),
      ring(0.64, 0, 0.42, 0.07, 0.08, 0.1, 2, 16),
    ]),
    0x7a5230,
  );
  C(
    loft([
      ring(-0.98, 0, 0.6, 0.085, 0.085, 0.085, 3.4, 14),
      ring(-0.93, 0, 0.61, 0.115, 0.115, 0.11, 3.4, 14),
      ring(-0.76, 0, 0.64, 0.12, 0.12, 0.13, 3, 14),
      ring(-0.6, 0, 0.64, 0.135, 0.13, 0.16, 2.6, 14),
      ring(-0.44, 0, 0.56, 0.15, 0.14, 0.18, 2.4, 14),
    ]),
    0x855a35,
  );
  const n = new THREE.BoxGeometry(0.13, 0.07, 0.03);
  n.translate(0, 0.64, -0.985);
  C(n, 0x2c1a10);
  for (const s of [-1, 1]) {
    const o = new THREE.SphereGeometry(0.045, 8, 6);
    o.scale(0.6, 1, 0.8);
    o.translate(s * 0.11, 0.785, -0.56);
    C(o, 0x54351d);
    const y = new THREE.SphereGeometry(0.018, 8, 6);
    y.translate(s * 0.117, 0.695, -0.72);
    C(y, 0x080504);
    for (const z of [-0.32, 0.4]) {
      const p = new THREE.CylinderGeometry(0.06, 0.05, 0.3, 8);
      p.translate(s * 0.16, 0.14, z);
      C(p, 0x5d3b20);
    }
  }
  return mergeG(st, true);
}
function stepSorpresas(dt) {
  if (U.uFue.value.x + U.uFue.value.y + U.uFue.value.z > 0.001)
    U.uFue.value.clampScalar(0, 1.6).multiplyScalar(Math.exp(-3.4 * dt));
  const x = P.pos.x,
    z = P.pos.z,
    vivo = state === 'fly' && (!P.dead || AP.on);
  /* globo: sube y baja con la quemada, derivando despacio */
  {
    const g = SEC.gl,
      dia = U.uNight.value < 0.7;
    g.a += dt * 0.012;
    g.g.visible = dia;
    g.g.position.set(wx(960) + Math.cos(g.a) * 260, 130 + Math.sin(T * 0.05) * 24, wz(640) + Math.sin(g.a) * 200);
    g.g.rotation.y = T * 0.03;
    if (dia && vivo && Math.sin(T * 0.21) > 0.72)
      emit(4, g.g.position.x, g.g.position.y + 5.2, g.g.position.z, 0, 9, 0, 0.12, 1.1);
    if (dia && vivo && g.g.position.distanceTo(P.pos) < 60) {
      if (hallar('globo')) say('El del globo te saluda con la mano', 3);
      if (!AP.on && !P.dead && Math.hypot(g.g.position.x - x, g.g.position.z - z) < 8 && Math.abs(P.pos.y - g.g.position.y - 13) < 13) die('Te llevaste puesto un globo'); // prettier-ignore
    }
  }
  /* plato volador: flota sobre el Planetario de noche; si te acercas, se va */
  {
    const o = SEC.ov,
      px = wx(1110),
      pz = wz(543),
      noche = U.uNight.value > 0.6 && WX.st < 0.4;
    if (!o.e && noche && (o.sig || 0) < T) ((o.e = 1), (o.t = 0), (o.p = V3(px, 74, pz)), (o.v = V3())); // prettier-ignore
    if (o.e) {
      o.t += dt;
      if (o.e === 1) {
        o.p.set(px + Math.sin(T * 0.4) * 5, 74 + Math.sin(T * 0.9) * 2.5, pz + Math.cos(T * 0.33) * 5);
        if (vivo && o.p.distanceTo(P.pos) < (AP.on ? 95 : 210)) {
          o.e = 2;
          o.t = 0;
          for (const f of [330, 440, 554, 740, 988]) beep(f, 0.22, 0.05, (f - 330) / 1600, 'sine');
          hallar('ovni');
        } else if (!noche) o.e = 0;
      } else {
        /* se inclina, gira y sale disparado */
        if (o.t > 1.6) o.v.addScaledVector(_pa.set(0.5, 0.75, -0.4), 520 * dt);
        o.p.addScaledVector(o.v, dt);
        if (o.t > 5) ((o.e = 0), (o.sig = T + 240)); // prettier-ignore
      }
      o.g.position.copy(o.p);
      o.g.rotation.set(o.e === 2 ? Math.min(0.45, o.t * 0.3) : 0, T * (o.e === 2 ? 6 : 0.8), 0);
      o.hz.visible = o.e === 1;
      for (let i = 0; i < 14; i++) o.lu.setColorAt(i, dzC.setHSL((i / 14 + T * 0.3) % 1, 0.9, 0.5).multiplyScalar(i % 7 === ((T * 9) | 0) % 7 ? 14 : 2)); // prettier-ignore
      o.lu.instanceColor.needsUpdate = true;
    }
    o.g.visible = !!o.e;
  }
  /* carpinchos: pastan, caminan de a poco y miran al que se acerca */
  {
    const d = Math.hypot(camera.position.x - wx(1672), camera.position.z - wz(1010));
    SEC.cm.visible = d < 420;
    if (SEC.cm.visible) {
      SEC.ca.forEach((c, i) => {
        const e = Math.hypot(x - c.x, z - c.z),
          cerca = AP.on && e < 5;
        c.v = damp(c.v, cerca || Math.sin(T * 0.19 + c.q) < 0.35 ? 0 : 0.42, 2, dt);
        if (cerca)
          c.a += Math.atan2(Math.sin(Math.atan2(x - c.x, -(z - c.z)) - c.a), Math.cos(Math.atan2(x - c.x, -(z - c.z)) - c.a)) * dt * 1.6; // prettier-ignore
        else if (Math.hypot(c.x - wx(1672), c.z - wz(1010)) > 13) c.a = Math.atan2(wx(1672) - c.x, -(wz(1010) - c.z));
        else c.a += Math.sin(T * 0.3 + c.q * 3) * dt * 0.3;
        c.x += Math.sin(c.a) * c.v * dt;
        c.z -= Math.cos(c.a) * c.v * dt;
        dzQ.setFromEuler(new THREE.Euler(Math.sin(T * 1.7 + c.q) * 0.02, -c.a, Math.sin(T * 7 + c.q) * 0.03 * c.v));
        SEC.cm.setMatrixAt(
          i,
          dzM.compose(dzV.set(c.x, landH(c.x, c.z) + cordon(c.x, c.z), c.z), dzQ, dzW.setScalar(c.e)),
        );
      });
      SEC.cm.instanceMatrix.needsUpdate = true;
      if (vivo && (AP.on ? Math.hypot(x - wx(1672), z - wz(1010)) < 18 : P.pos.y < 45 && Math.hypot(x - wx(1672), z - wz(1010)) < 70)) hallar('carpincho'); // prettier-ignore
    }
  }
  if (SEC.mt && Math.hypot(camera.position.x - SEC.mt.position.x, camera.position.z - SEC.mt.position.z) < 300) {
    if (Math.random() < dt * 5) emit(6, SEC.mt.position.x + rnd(1), SEC.mt.position.y + 8.6, SEC.mt.position.z + rnd(1), rnd(0.4), 2.6, rnd(0.4), 2.2, 1.1); // prettier-ignore
    if (vivo && (AP.on ? Math.hypot(x - SEC.mt.position.x, z - SEC.mt.position.z) < 13 : P.pos.y < 60 && Math.hypot(x - SEC.mt.position.x, z - SEC.mt.position.z) < 60)) hallar('mate'); // prettier-ignore
  }
  if (!vivo) return;
  /* tres vueltas seguidas al Obelisco, en auto o volando bajo */
  {
    const dx = x - wx(1381.5),
      dz = z - wz(915),
      d = Math.hypot(dx, dz),
      a = Math.atan2(dz, dx);
    if (d < (AP.on ? 75 : 190) && d > 8 && P.pos.y < 130) {
      if (SEC.ang !== null) SEC.vu += Math.atan2(Math.sin(a - SEC.ang), Math.cos(a - SEC.ang));
      SEC.ang = a;
      if (Math.abs(SEC.vu) > 6.283 * 3) {
        SEC.vu = 0;
        SEC.fu = T + 14;
        hallar('campeones');
        say('¡Dale campeón!', 4);
        sfx('hinchada', 0.9);
      }
    } else if (d > 260) ((SEC.vu = 0), (SEC.ang = null)); // prettier-ignore
    if (T < SEC.fu) {
      if (Math.random() < dt * 2.4) cohetazo(wx(1381) + rnd(60), 90 + rnd(26), wz(915) + rnd(60), 0.9);
      if (Math.random() < dt * 5) papelitos(camera.position.clone().addScaledVector(P.vel, 0.4), 12);
    }
  }
  /* por abajo del Puente de la Mujer */
  if (!AP.on && P.pos.y < 9 && Math.hypot(x - wx(1530), z - wz(962)) < 16) hallar('puente');
  /* fin de año y nochebuena: a la medianoche real, toda la ciudad tira cohetes */
  if ((SEC.t -= dt) < 0) {
    SEC.t = 0.35;
    const c = clockText().d,
      m = c.getUTCMonth(),
      di = c.getUTCDate(),
      mi = c.getUTCHours() * 60 + c.getUTCMinutes(),
      fiesta = ((m === 11 && (di === 31 || di === 24) && mi >= 1435) || (m === 0 && di === 1 && mi < 40) || (m === 11 && di === 25 && mi < 30)); // prettier-ignore
    const noche = U.uNight.value > 0.6;
    if (fiesta && noche && P.pos.y < 1600) {
      if (!SEC.br && m !== 11) ((SEC.br = 1), say('¡Feliz año nuevo, Buenos Aires!', 6), hallar('brindis')); // prettier-ignore
      const a = Math.random() * 6.283,
        r = 160 + Math.random() * 900,
        fx = camera.position.x + Math.cos(a) * r,
        fz = camera.position.z + Math.sin(a) * r;
      if (coastDist(fx, fz) > 20 || Math.random() < 0.2) cohetazo(fx, Math.max(0, groundH(fx, fz)) + 60 + Math.random() * 70, fz, 0.7 + Math.random() * 0.7); // prettier-ignore
    }
    /* de noche, tirar bengalas sobre los diques tambien enciende la fiesta */
    if (noche && FL.some((q) => q.own && Math.hypot(q.pos.x - wx(1540), q.pos.z - wz(950)) < 330 && q.pos.y < 420)) {
      hallar('brindis');
      SEC.bri = T + 12;
    }
  }
  if (T < (SEC.bri || 0) && Math.random() < dt * 4) cohetazo(wx(1545) + rnd(70), 80 + rnd(30), wz(950) + rnd(150), 1);
}
/* bocina: cerca de una cancha, la tribuna contesta */
function bocina() {
  if (T < (AP.boc || 0)) return;
  AP.boc = T + 0.45;
  const g = AP.tp > 6;
  for (const f of g ? [233, 294] : [415, 523]) beep(f, 0.36, 0.07, 0, 'square');
  susto(AP.p, 3);
  for (const k of ['river', 'boca', 'huracan', 'sanlo', 'velez', 'racing', 'indep', 'ferro'])
    if (Math.hypot(AP.p.x - wx(LM[k][0]), AP.p.z - wz(LM[k][1])) < 110) {
      sfx('hinchada', 0.9);
      papelitos(AP.p, 40);
      if (!hallar('hinchada')) say('La tribuna contesta', 2, 'cancha');
      return;
    }
}
/* la clave de siempre: arriba, arriba, abajo, abajo, izquierda, derecha, izquierda, derecha, B, A */
const CLAVE = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight KeyB KeyA'.split(' ');
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  SEC.cu = [...SEC.cu, e.code].slice(-CLAVE.length);
  if (SEC.cu.length === CLAVE.length && SEC.cu.every((k, i) => k === CLAVE[i])) dorar();
});
/* avion dorado, hasta que se recargue la pagina */
function dorar() {
  SEC.oro = !SEC.oro;
  for (const k in G.pjs) {
    const u = G.pjs[k].mat.userData.u,
      q = G.pjs[k].oro || (G.pjs[k].oro = [u.cT.value.clone(), u.cB.value.clone()]);
    if (SEC.oro) (u.cT.value.setRGB(1.5, 0.78, 0.14), u.cB.value.setRGB(1.25, 0.6, 0.1));
    else (u.cT.value.copy(q[0]), u.cB.value.copy(q[1]));
  }
  if (!hallar('clave')) say(SEC.oro ? 'Avión de oro' : 'Avión de siempre', 3);
}
