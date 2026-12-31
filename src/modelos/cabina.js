/* ===== Cabina por dentro ===== */
/* La cabina es un modelo detallado que va adentro del avion, con sus agujas, palancas y pantallas en movimiento.
   Desde el asiento, avion y cabina se dibujan ampliados desde el ojo: misma imagen, sin problemas de precision. */
const PX = 11;
/* interior: se cuelga del avion y comparte sus coordenadas */
function montarCabina(n) {
  const M = AVI.m[n],
    a = armazon(M),
    g = new THREE.Group(),
    dm = newDM(),
    mk = (geo, m) => {
      const o = new THREE.SkinnedMesh(geo, m);
      o.bind(a.sk, new THREE.Matrix4());
      o.bindMode = 'detached';
      o.boundingSphere = geo.boundingSphere;
      o.frustumCulled = o.receiveShadow = false;
      g.add(o);
      return o;
    };
  mk(M.mallas.cuerpo, pielAvion(M, dm, [0xffffff, 0xffffff, 1], { cab: 1 }));
  mk(M.mallas.pantalla, G.ck.mm);
  return { g, a, e: {} };
}
function buildCockpit() {
  const k = new THREE.Group();
  /* cuatro pantallas en una sola textura: mapa tactico, horizonte, motores y armas, y datos */
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 512;
  k.cv = cv;
  k.g = cv.getContext('2d');
  k.tx = new THREE.CanvasTexture(cv);
  k.tx.colorSpace = THREE.SRGBColorSpace;
  k.tx.minFilter = THREE.LinearFilter;
  k.tx.generateMipmaps = false;
  k.tx.flipY = false;
  k.mm = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { t: { value: k.tx } },
    vertexShader:
      '#include <skinning_pars_vertex>\nattribute vec2 aUv;varying vec2 v;void main(){v=aUv;vec3 transformed=position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb*1.25,1.);}',
  });
  G.ck = k;
  k.in = { f14: montarCabina('cab14'), f16: montarCabina('cab16') };
  for (const q in k.in) G.pjs[q].body.add(k.in[q].g);
  k.arc = [];
  /* grietas e impactos en el vidrio */ k.crk = [];
  {
    const C = document.createElement('canvas');
    C.width = C.height = 512;
    const c = C.getContext('2d'),
      R = rng(71);
    c.translate(256, 256);
    c.strokeStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 17; i++) {
      let a = (i / 17) * 6.283 + R() * 0.3,
        x = 0,
        y = 0;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 0);
      for (let j = 0; j < 9; j++) {
        a += (R() - 0.5) * 0.5;
        x += Math.cos(a) * 26;
        y += Math.sin(a) * 26;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    {
      const g = c.createRadialGradient(0, 0, 10, 0, 0, 170);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(-256, -256, 512, 512);
    }
    c.lineWidth = 3.4;
    for (const r of [38, 74, 128]) {
      c.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i / 17) * 6.283,
          q = r * (0.8 + R() * 0.45);
        i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(q, 0);
      }
      c.stroke();
    }
    c.fillStyle = 'rgba(10,10,10,.95)';
    c.beginPath();
    c.arc(0, 0, 15, 0, 7);
    c.fill();
    const t = new THREE.CanvasTexture(C),
      m = new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacity: 0.92,
      });
    for (const [x, y, z, s, r] of [
      [-0.3, 0.1, -0.8, 0.5, 0.35],
      [0.27, 0.27, -0.82, 0.38, -0.3],
      [-0.05, 0.36, -0.75, 0.3, 0],
    ]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m);
      o.position.set(x, y, z);
      o.rotation.set(-0.3, r, s * 9);
      o.visible = false;
      o.renderOrder = 9;
      k.add(o);
      k.crk.push(o);
    }
  }
  k.scale.setScalar(PX);
  k.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });
  k.visible = false;
  scene.add(k);
  G.ck = k;
  return k;
}
let mfdT = 0;
const _ojo = V3();
function stepCockpit(dt) {
  const k = G.ck,
    K = G.pj,
    adentro = state !== 'menu' && P.cam === 1 && !P.dead && K.grp.visible,
    I = k.in[P.av] || k.in.f14,
    cerca = camera.position.distanceTo(P.pos) < 42 * (60 / camera.fov);
  k.visible = adentro;
  I.g.visible = K.grp.visible && !P.dead && (adentro || cerca);
  /* cuanto se amplia: cerca del piso, menos, para que el suelo no atraviese el avion */
  const S = adentro ? (P.alt < 14 ? 2.3 : P.alt < 60 ? 5 : PX) : 0.72;
  G.ckLow = adentro && S < 5;
  {
    const calle = AP.on && state !== 'menu',
      nr = adentro ? 0.125 * S : calle ? 0.4 : 1.5; // en la calle la camara va pegada al piso
    if (Math.abs(camera.near - nr) > 0.01 && (adentro || calle || k.era)) {
      camera.near = nr;
      camera.updateProjectionMatrix();
      havePrev = false;
    }
    k.era = adentro || calle;
  }
  for (const m of [K.cu, K.le]) m.castShadow = m.receiveShadow = !adentro;
  if (K.grp.scale.x !== S / 0.72) K.grp.scale.setScalar(S / 0.72);
  if (adentro) {
    K.cu.visible = true;
    K.le.visible = false;
    _ojo.copy(K.ojo).add(camS.cab).multiplyScalar(-S).applyQuaternion(P.q).add(camera.position);
    K.grp.position.copy(_ojo);
    K.grp.updateMatrixWorld(true);
    k.scale.setScalar(S);
    k.position.copy(camera.position);
    k.quaternion.copy(P.q);
  }
  k.crk.forEach((o, i) => (o.visible = P.dm.can > [0.05, 0.35, 0.7][i]));
  if (!I.g.visible) return;
  I.a.ver.cabeza = !adentro;
  agujas(I.e, dt);
  articular(I.a, I.e);
  mfdT -= dt;
  if (mfdT > 0) return;
  mfdT = 1 / 14;
  const g = k.g,
    F = (s, b) => (g.font = `${b ? 700 : 400} ${s}px "B612 Mono",monospace`);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#020806';
  g.fillRect(0, 0, 2048, 512);
  g.lineWidth = 3;
  /* izquierda: situacion tactica sobre el mapa real */ g.save();
  g.beginPath();
  g.rect(0, 0, 512, 512);
  g.clip();
  drawRadar(g, 256, 262, 214, 3200, 1.8);
  g.fillStyle = '#7dffae';
  F(26);
  g.textAlign = 'left';
  g.fillText('TAC', 18, 30);
  g.textAlign = 'right';
  g.fillText('4,4 km', 494, 30);
  g.textAlign = 'left';
  g.fillText(`${E.filter((e) => !e.dead).length} HOST`, 18, 494);
  g.textAlign = 'right';
  g.fillText(`${Math.round((Math.atan2(f_.x, -f_.z) * 57.2958 + 360) % 360)}°`, 494, 494);
  g.restore();
  /* centro: horizonte artificial */ g.save();
  g.beginPath();
  g.rect(512, 0, 512, 512);
  g.clip();
  g.translate(768, 246);
  const b = P.bank || 0,
    p = (P.pitch || 0) * 57.3 * 6.4;
  g.save();
  g.beginPath();
  g.arc(0, 0, 196, 0, 7);
  g.clip();
  g.rotate(-b);
  g.fillStyle = '#2f7fb8';
  g.fillRect(-300, -900 + p, 600, 900);
  g.fillStyle = '#7a5230';
  g.fillRect(-300, p, 600, 900);
  g.strokeStyle = g.fillStyle = '#fff';
  F(20);
  g.textAlign = 'center';
  g.beginPath();
  g.moveTo(-300, p);
  g.lineTo(300, p);
  for (let a = -80; a <= 80; a += 10)
    if (a) {
      const y = p - a * 6.4,
        w = a % 20 ? 34 : 62;
      g.moveTo(-w, y);
      g.lineTo(w, y);
      if (!(a % 20)) {
        g.fillText(Math.abs(a), -w - 24, y);
        g.fillText(Math.abs(a), w + 24, y);
      }
    }
  g.stroke();
  g.restore();
  g.strokeStyle = '#ffd23f';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-90, 0);
  g.lineTo(-36, 0);
  g.lineTo(-36, 14);
  g.moveTo(90, 0);
  g.lineTo(36, 0);
  g.lineTo(36, 14);
  g.stroke();
  g.fillStyle = '#ffd23f';
  g.fillRect(-4, -4, 8, 8);
  g.strokeStyle = '#7dffae';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, 197, 0, 7);
  g.stroke();
  g.fillStyle = '#7dffae';
  F(28, 1);
  g.textAlign = 'left';
  g.fillText(Math.round(P.fd.kias), -244, 238);
  g.textAlign = 'right';
  g.fillText(Math.round((Math.max(0, P.pos.y) * FT) / 10) * 10, 244, 238);
  g.restore();
  /* derecha: motores y armas */ g.save();
  g.translate(1024, 0);
  g.fillStyle = g.strokeStyle = '#7dffae';
  F(26);
  g.textAlign = 'left';
  g.fillText('MOT', 18, 30);
  (PLN().one
    ? [[200, 'RPM']]
    : [
        [110, 'IZQ'],
        [290, 'DER'],
      ]
  ).forEach(([x, n], i) => {
    const v = clamp(P.fd.pow[i] * 0.92 + P.fd.ab[i] * 0.08 + Math.sin(T * 9 + i) * 0.003, 0, 1);
    g.lineWidth = 12;
    g.strokeStyle = '#123a24';
    g.beginPath();
    g.arc(x, 130, 62, 0.75 * Math.PI, 2.25 * Math.PI);
    g.stroke();
    g.strokeStyle = (i ? P.dm.fR : P.dm.fL) ? '#ff4a3a' : P.fd.ab[i] > 0.3 ? '#ffb347' : '#7dffae';
    g.beginPath();
    g.arc(x, 130, 62, 0.75 * Math.PI, (0.75 + 1.5 * v) * Math.PI);
    g.stroke();
    g.textAlign = 'center';
    F(28, 1);
    g.fillText(Math.round(v * 104), x, 134);
    F(20);
    g.fillText(n, x, 200);
  });
  g.lineWidth = 3;
  g.strokeStyle = '#7dffae';
  g.beginPath();
  g.moveTo(256, 236);
  g.lineTo(272, 330);
  g.lineTo(272 + (PLN().one ? 96 : 130) - P.sweep * 70, 392 + P.sweep * 50);
  g.lineTo(272 + (PLN().one ? 96 : 126) - P.sweep * 74, 412 + P.sweep * 46);
  g.lineTo(276, 392);
  g.lineTo(276, 452);
  g.lineTo(312, 482);
  g.lineTo(256, 474);
  g.lineTo(200, 482);
  g.lineTo(236, 452);
  g.lineTo(236, 392);
  g.lineTo(240 - (PLN().one ? 96 : 126) + P.sweep * 74, 412 + P.sweep * 46);
  g.lineTo(240 - (PLN().one ? 96 : 130) + P.sweep * 70, 392 + P.sweep * 50);
  g.lineTo(240, 330);
  g.closePath();
  g.stroke();
  {
    const D = P.dm,
      cl = (v) => (v >= 0.7 ? '#ff4a3a' : v >= 0.25 ? '#ffb347' : null),
      sp = (v, x, y, w, h) => {
        const c = cl(v);
        if (c) {
          g.fillStyle = c;
          g.fillRect(x, y, w, h);
        }
      };
    sp(D.eL, 236, 420, 16, 50);
    sp(D.eR, 260, 420, 16, 50);
    sp(D.wL, 130, 380, 90, 22);
    sp(D.wR, 292, 380, 90, 22);
    sp(Math.max(D.tail, D.fin), 206, 466, 100, 14);
    sp(Math.max(D.avi, D.can), 246, 270, 20, 50);
    sp(D.tank, 240, 350, 32, 40);
    g.fillStyle = '#ffb347';
    F(19, 1);
    g.textAlign = 'left';
    let y = 344;
    for (const [q, n] of [
      ['hyd', 'HIDR'],
      ['tank', 'PÉRD COMB'],
      ['avi', 'AVIÓNICA'],
      ['gear', 'TREN'],
    ])
      if (D[q] >= 0.25) {
        g.fillText(n, 18, y);
        y += 24;
      }
    if (D.fL || D.fR) {
      g.fillStyle = '#ff4a3a';
      g.fillText('FUEGO', 18, y);
    }
    g.fillStyle = '#7dffae';
    F(22);
    g.textAlign = 'right';
    g.fillText(`${Math.round(P.fd.fuel)} kg`, 494, 340);
  }
  F(24);
  g.textAlign = 'left';
  g.fillText(`CAÑ ${P.ammo}`, 18, 270);
  g.fillText(
    P.wp === 'msl' || !P.sto ? `MSL ${P.msl}` : `${{ bomb: 'BOM', gbu: 'GUI', roc: 'COH' }[P.wp]} ${P.sto[P.wp]}`,
    18,
    304,
  );
  g.textAlign = 'right';
  g.fillText(`BEN ${P.flares}`, 494, 270);
  g.fillStyle = P.hp < 45 ? '#ff5a4a' : '#7dffae';
  g.fillText(`${Math.round(P.hp)}%`, 494, 304);
  g.restore();
  if (P.dm.avi > 0.45) {
    const n = P.dm.avi > 0.8 ? 260 : 60;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(125,255,174,${Math.random() * 0.5})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 60, 2);
    }
    if (P.dm.avi > 0.8 && Math.random() < 0.5) {
      g.fillStyle = '#020806';
      g.fillRect(0, 0, 512, 512);
    }
  }
  /* visor de datos: velocidad, altura, rumbo y combustible */
  g.save();
  g.translate(1536, 0);
  F(92, 1);
  g.fillStyle = '#9dffb0';
  g.textAlign = 'left';
  g.fillText(`V ${Math.round(P.fd.kias)}`, 20, 90);
  g.fillText(`A ${Math.round((Math.max(0, P.pos.y) * FT) / 10) * 10}`, 20, 210);
  g.fillText(`R ${String(Math.round(k.in.f14.e.rumbo ?? k.in.f16.e.rumbo ?? 0) % 360).padStart(3, '0')}`, 20, 330);
  g.fillText(`C ${Math.round(P.fd.fuel)}`, 20, 450);
  g.restore();
  k.tx.needsUpdate = true;
}
/* lo que marcan los instrumentos: cada dato va a su aguja con la escala del reloj real */
function agujas(e, dt) {
  const F = P.fd,
    G57 = 57.29578,
    f = f_.set(0, 0, -1).applyQuaternion(P.q),
    d = clockText().d,
    lbs = F.fuel * 2.2046,
    s = (a, v, r) => (e[a] = damp(e[a] ?? v, v, r, dt));
  e.rol = (P.bank || 0) * G57;
  e.cab = (P.pitch || 0) * G57;
  e.rumbo = (Math.atan2(f.x, -f.z) * G57 + 360) % 360;
  s('timon', IN.y + (F.dr || 0) * 0.3, 8);
  s('palA', -IN.p, 14);
  s('palR', IN.r, 14);
  e.gas = clamp(P.thr / 1.1, 0, 1);
  e.kt = F.kias;
  e.mach = F.M;
  e.pies = Math.max(0, P.pos.y) * FT;
  e.piesR = Math.min(6000, Math.max(0, P.alt - GH) * FT);
  s('fpm', P.vel.y * MPU * 196.85, 3);
  e.fps = e.fpm / 60;
  s('aceite', F.pow[0] > 0.1 ? 42 + F.pow[0] * 22 : 0, 1.5);
  s('hidr', P.dm.hyd > 0.6 ? 700 : 3050 - Math.abs(IN.p) * 260, 2);
  e.tob0 = G.pj.e.tob0 || 0;
  e.tob1 = G.pj.e.tob1 || 0;
  e.flap = F.flap || 0;
  s('palT', P.gearOn ? 0 : -1, 7);
  e.colaL = clamp((F.de || 0) * 14 + (F.da || 0) * 5, -35, 15);
  e.colaR = clamp((F.de || 0) * 14 - (F.da || 0) * 5, -35, 15);
  e.flecha = 0.294 + (P.sweep || 0) * 0.706;
  s('vir', clamp(Math.sin(P.bank || 0) * 1.6, -1.8, 1.8), 3);
  s('bola', clamp(-(F.be || 0) * 9, -1, 1), 4);
  e.g = clamp(P.g, -5, 10);
  e.gmax = Math.max(e.gmax || 1, e.g);
  e.gmin = Math.min(e.gmin ?? 1, e.g);
  e.nafta = lbs / 2;
  e.lbs = lbs;
  e.seg = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
  s('n2', F.pow[0] * 92 + F.ab[0] * 6, 3);
  s('temp', 420 + F.pow[0] * 430 + F.ab[0] * 90 + (P.dm.fL ? 260 : 0), 1.2);
  e.gancho = G.pj.gancho || 0;
}
/* cono de condensacion transonico */
function buildVapor() {
  const pr = [
    [0.3, -1.6],
    [1.4, -1.05],
    [2.7, -0.3],
    [4.1, 0.7],
    [5.2, 1.9],
    [5.6, 2.7],
  ];
  const g = new THREE.LatheGeometry(
    pr.map((p) => new THREE.Vector2(p[0], p[1])),
    40,
  );
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { ...U, k: { value: 0 } },
      vertexShader:
        'varying vec3 p,n,e;void main(){p=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform float k,uT;uniform vec3 uSunCol,uAmb;uniform highp sampler3D uN3;varying vec3 p,n,e;void main(){float r=length(p.xy);float a=texture(uN3,vec3(atan(p.y,p.x)*.32,p.z*.12-uT*4.,uT*.7)).g;float f=1.-abs(dot(normalize(n),normalize(e)));float d=smoothstep(.5,1.6,r)*smoothstep(5.6,3.2,r)*(.35+.65*f)*smoothstep(.15,.6,a+.12);gl_FragColor=vec4(uSunCol*.17+uAmb*1.1,clamp(d*k,0.,.85));}`,
    }),
  );
  m.renderOrder = 6;
  m.visible = false;
  m.position.z = 1.2;
  G.pj.grp.add(m);
  G.vap = m;
}
/* restos de aviones */
const DB = [];
let dbm;
function buildDebris() {
  /* chapa rasgada: abanico irregular y doblado */
  const v = [],
    R = rng(9),
    n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      r = 0.3 + R() * 0.55;
    v.push([Math.cos(a) * r * 0.9, 0.2 * Math.sin(a * 2 + 1) * r + (R() - 0.5) * 0.12, Math.sin(a) * r * 0.55]);
  }
  const g = new THREE.BufferGeometry(),
    q = [];
  for (let i = 0; i < n; i++) q.push(0.03, 0.05, 0, ...v[i], ...v[(i + 1) % n]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  g.computeVertexNormals();
  dbm = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ color: 0x59626b, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }),
    64,
  );
  const c = new THREE.Color();
  for (let i = 0; i < 64; i++) dbm.setColorAt(i, c.setScalar(0.25 + R() * 1.1));
  dbm.count = 0;
  dbm.castShadow = true;
  dbm.frustumCulled = false;
  scene.add(dbm);
}
function throwDebris(pos, vel, n) {
  for (let i = 0; i < n && DB.length < 64; i++)
    DB.push({
      p: pos.clone(),
      v: vel
        .clone()
        .multiplyScalar(0.6)
        .add(V3((Math.random() - 0.5) * 90, Math.random() * 55 - 10, (Math.random() - 0.5) * 90)),
      a: V3(Math.random(), Math.random(), Math.random()).normalize(),
      r: 0,
      w: 6 + Math.random() * 14,
      s: 0.35 + Math.random() ** 2 * 1.1,
      t: 7,
      f: Math.random() < 0.6,
    });
}
function stepDebris(dt) {
  let n = 0;
  for (let i = DB.length - 1; i >= 0; i--) {
    const d = DB[i];
    d.t -= dt;
    if (d.fl) {
      /* flotan un rato, se mecen y al final se hunden */
      d.fl += dt;
      const y = olaY(d.p.x, d.p.z) - 0.1 - Math.max(0, 2 - d.t) * 1.1;
      d.v.multiplyScalar(Math.exp(-1.4 * dt));
      d.p.x += d.v.x * dt;
      d.p.z += d.v.z * dt;
      d.p.y = damp(d.p.y, y, 5, dt);
      d.w = damp(d.w, Math.sin(d.fl * 1.7 + d.s * 9) * 0.5, 2, dt);
      d.r += d.w * dt;
      if (d.t < 0) DB.splice(i, 1);
      continue;
    }
    d.v.y -= 15 * dt;
    d.v.multiplyScalar(Math.exp(-0.25 * dt));
    d.p.addScaledVector(d.v, dt);
    d.r += d.w * dt;
    if (d.f && d.t > 2.5) {
      emit(1, d.p.x, d.p.y, d.p.z, 0, 0, 0, 0.3, 0.7 * d.s);
      emit(0, d.p.x, d.p.y, d.p.z, 0, 1, 0, 1.8, 0.55 * d.s);
    }
    const g = groundH(d.p.x, d.p.z);
    if (d.p.y < g || d.t < 0) {
      if (d.p.y < g + 2) {
        if (coastDist(d.p.x, d.p.z) < 0) {
          for (let k = 0; k < 6; k++) emit(5, d.p.x, 0.5, d.p.z, R1() * 4, 7 + Math.random() * 11, R1() * 4, 1, 0.9);
          onda(d.p.x, d.p.z, 0.22);
          d.fl = 0.001;
          d.f = false;
          d.t = 11 + Math.random() * 9;
          d.p.y = 0;
          d.v.multiplyScalar(0.25).setY(0);
          continue;
        } else emit(8, d.p.x, g + 0.5, d.p.z, 0, 5, 0, 1.4, 1.2);
      }
      DB.splice(i, 1);
    }
  }
  for (const d of DB) {
    q2.setFromAxisAngle(d.a, d.r);
    _m.compose(d.p, q2, t1.setScalar(d.s));
    dbm.setMatrixAt(n++, _m);
  }
  dbm.count = n;
  dbm.instanceMatrix.needsUpdate = true;
}
