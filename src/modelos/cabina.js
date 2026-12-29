/* ===== Cabina, portaaviones, tormenta, barcos y avion de linea ===== */
const PX = 11; // la cabina se dibuja ampliada desde el ojo: misma imagen, sin problemas de precision
function buildCockpit() {
  const k = new THREE.Group(),
    dk = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.78 }),
    gy = new THREE.MeshStandardMaterial({ color: 0x33393e, roughness: 0.62, metalness: 0.2 }),
    fr = new THREE.MeshStandardMaterial({ color: 0x1d2125, roughness: 0.42, metalness: 0.55 }),
    le = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.96 });
  const B = (w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    k.add(o);
    return o;
  };
  /* tablero y visera */ const gs = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI,
      x = -Math.cos(a) * 0.47,
      y = -0.235 + Math.sin(a) * 0.085;
    gs.push([
      [x, y, -0.99],
      [x, y - 0.012, -0.62],
      [x * 0.99, y - 0.05, -0.605],
    ]);
  }
  {
    const v = [],
      ix = [];
    gs.forEach((r) => r.forEach((p) => v.push(...p)));
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 2; j++) {
        const a = i * 3 + j;
        ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = le.clone();
    m.side = THREE.DoubleSide;
    k.add(new THREE.Mesh(g, m));
  }
  B(0.93, 0.4, 0.03, 0, -0.4, -0.7, dk, -0.16);
  /* piso, mamparo y paredes: cierran la cabina por abajo y por los costados del tablero */
  B(1.24, 0.03, 2.4, 0, -0.98, 0.1, le);
  B(1.18, 0.78, 0.03, 0, -0.63, -0.74, le);
  B(0.34, 0.12, 0.5, 0, -0.93, -0.35, dk);
  for (const s of [-1, 1]) {
    B(0.03, 0.62, 2.3, s * 0.585, -0.7, 0.1, dk);
    B(0.2, 0.5, 1.1, s * 0.46, -0.74, -0.12, le);
    B(0.12, 0.035, 0.2, s * 0.17, -0.9, -0.62, gy, 0.5);
  }
  /* tres pantallas multifuncion con marco y teclas */ const cv = document.createElement('canvas');
  cv.width = 1536;
  cv.height = 512;
  k.cv = cv;
  k.g = cv.getContext('2d');
  k.tx = new THREE.CanvasTexture(cv);
  k.tx.colorSpace = THREE.SRGBColorSpace;
  k.tx.minFilter = THREE.LinearFilter;
  k.tx.generateMipmaps = false;
  k.mm = new THREE.MeshBasicMaterial({ map: k.tx });
  [
    [-0.285, -0.345, 0.215],
    [0, -0.4, 0.235],
    [0.285, -0.345, 0.215],
  ].forEach(([x, y, s], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, -0.676 - (y + 0.4) * 0.16);
    g.rotation.x = -0.16;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s + 0.035, s + 0.035, 0.02), gy));
    const q = new THREE.PlaneGeometry(s, s),
      u = q.attributes.uv;
    for (let j = 0; j < 4; j++) u.setX(j, (i + u.getX(j)) / 3);
    const sc = new THREE.Mesh(q, k.mm);
    sc.position.z = 0.0112;
    g.add(sc);
    for (let j = 0; j < 5; j++)
      for (const [a, b] of [
        [(j - 2) * s * 0.19, s / 2 + 0.009],
        [(j - 2) * s * 0.19, -s / 2 - 0.009],
        [s / 2 + 0.009, (j - 2) * s * 0.19],
        [-s / 2 - 0.009, (j - 2) * s * 0.19],
      ]) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.01, 0.008), dk);
        t.position.set(a, b, 0.013);
        g.add(t);
      }
    k.add(g);
  });
  /* relojes de respaldo, luces y perillas */ k.dc = document.createElement('canvas');
  k.dc.width = 768;
  k.dc.height = 256;
  k.dg = k.dc.getContext('2d');
  k.dt = new THREE.CanvasTexture(k.dc);
  k.dt.colorSpace = THREE.SRGBColorSpace;
  k.dt.generateMipmaps = false;
  k.dt.minFilter = THREE.LinearFilter;
  k.dm2 = new THREE.MeshBasicMaterial({ map: k.dt });
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 8, 28), gy);
    o.position.set([-0.17, 0.17, 0.425][i], [-0.545, -0.545, -0.235][i], [-0.655, -0.655, -0.66][i]);
    o.rotation.x = -0.16;
    k.add(o);
    const cg = new THREE.CircleGeometry(0.035, 28);
    {
      const u = cg.attributes.uv;
      for (let q = 0; q < u.count; q++) u.setX(q, (i + u.getX(q)) / 3);
    }
    const f = new THREE.Mesh(cg, k.dm2);
    f.position.copy(o.position);
    f.position.z += 0.002;
    f.rotation.x = -0.16;
    k.add(f);
  }
  k.lamp = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0x220000 });
    B(0.035, 0.014, 0.01, -0.42 + i * 0.042 + (i > 1 ? 0.68 : 0), -0.262 - 0.0, -0.655, m, -0.16);
    k.lamp.push(m);
  }
  /* consolas laterales */ for (const s of [-1, 1]) {
    B(0.2, 0.1, 1.1, s * 0.46, -0.44, -0.12, dk);
    B(0.17, 0.012, 1.0, s * 0.46, -0.386, -0.12, gy);
    const R = rng(s + 5);
    for (let i = 0; i < 26; i++) {
      const z = -0.56 + R() * 0.85,
        x = s * (0.4 + R() * 0.12);
      if (i % 3) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.018, 10), i % 2 ? dk : fr);
        c.position.set(x, -0.373, z);
        k.add(c);
      } else B(0.022, 0.012, 0.03, x, -0.376, z, i % 2 ? dk : fr);
    }
    B(0.05, 0.035, 1.7, s * 0.53, -0.17, -0.2, fr, 0, s * 0.03);
    B(0.03, 0.26, 1.7, s * 0.57, -0.3, -0.2, dk);
  }
  /* mando, acelerador y guantes */ const st = new THREE.Group();
  st.position.set(0, -0.68, -0.36);
  const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.02, 0.2, 12), fr);
  c1.position.y = 0.06;
  const c2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 12), dk);
  c2.position.set(0, 0.19, 0);
  c2.rotation.x = -0.15;
  const gl = new THREE.MeshStandardMaterial({ color: 0x4b5236, roughness: 0.9 }),
    h1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), gl);
  h1.scale.set(0.85, 1.1, 1);
  h1.position.set(0.012, 0.175, 0.02);
  const ar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.05, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: 0x55603f, roughness: 0.95 }),
  );
  ar.position.set(0.075, 0.12, 0.19);
  ar.rotation.set(1.25, 0, -0.42);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.035, 4, 8), gl);
    f.position.set(-0.012, 0.2 - i * 0.021, -0.024);
    f.rotation.z = 1.5;
    st.add(f);
  }
  st.add(c1, c2, h1, ar);
  k.add(st);
  k.st = st;
  const th = new THREE.Group();
  th.position.set(-0.44, -0.37, -0.3);
  const t1_ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.09), dk);
  t1_.position.y = 0.06;
  const t2_ = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.07, 0.03), fr);
  t2_.position.y = 0.02;
  const h2 = h1.clone();
  h2.position.set(0.0, 0.085, 0.03);
  const a2 = ar.clone();
  a2.position.set(0.02, 0.03, 0.2);
  a2.rotation.set(1.35, 0, 0.1);
  th.add(t1_, t2_, h2, a2);
  k.add(th);
  k.th = th;
  /* arcos de la cabina y vidrio del visor */ const arch = (z, w, h, y0, r) => {
    const c = new THREE.CatmullRomCurve3(
      Array.from({ length: 15 }, (_, i) => {
        const a = (i / 14) * Math.PI;
        return V3(-Math.cos(a) * w, y0 + Math.pow(Math.sin(a), 0.8) * h, z + Math.sin(a) * -0.02);
      }),
    );
    const o = new THREE.Mesh(new THREE.TubeGeometry(c, 36, r, 8), fr);
    k.add(o);
    return o;
  };
  k.arc = [arch(-0.86, 0.52, 0.62, -0.17, 0.017)];
  arch(0.42, 0.55, 0.66, -0.17, 0.03);
  for (const s of [-1, 1]) {
    const c = new THREE.LineCurve3(V3(s * 0.5, -0.12, -0.88), V3(s * 0.2, -0.16, -1.5));
    const o = new THREE.Mesh(new THREE.TubeGeometry(c, 2, 0.012, 6), fr);
    k.add(o);
    k.arc.push(o);
  }
  for (const s of [-1, 1]) B(0.008, 0.16, 0.008, s * 0.105, -0.12, -0.63, fr, -0.35);
  B(0.22, 0.006, 0.01, 0, -0.195, -0.605, fr);
  const hg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.205, 0.17),
    new THREE.MeshBasicMaterial({
      color: 0x4fae84,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  hg.position.set(0, -0.115, -0.63);
  hg.rotation.x = -0.35;
  k.add(hg);
  for (const [x, y, z, s] of [
    [-0.36, 0.29, -0.72, 1],
    [0.36, 0.29, -0.72, -1],
  ]) {
    const m = B(0.11, 0.05, 0.012, x, y, z, fr, 0.1, s * 0.35);
    k.arc.push(m);
    const r = new THREE.Mesh(
      new THREE.PlaneGeometry(0.1, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.03 }),
    );
    r.position.z = 0.0065;
    m.add(r);
  }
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
function stepCockpit(dt) {
  const k = G.ck;
  k.visible = state !== 'menu' && P.cam === 1 && !P.dead;
  G.ckLow = k.visible && P.alt < 12;
  {
    const nr = G.ckLow ? 0.4 : 1.5;
    if (camera.near !== nr) {
      camera.near = nr;
      camera.updateProjectionMatrix();
      havePrev = false;
    }
  }
  if (!k.visible) return;
  k.scale.setScalar(G.ckLow ? 2.3 : PX);
  k.position.copy(camera.position);
  k.quaternion.copy(P.q);
  q1.setFromEuler(new THREE.Euler(clamp(P.g - 1, -2, 8) * -0.0022, 0, 0));
  k.quaternion.multiply(q1);
  k.st.rotation.set(IN.p * 0.22, 0, -IN.r * 0.26);
  k.th.position.z = -0.22 - P.thr * 0.12;
  const bl = T % 0.4 < 0.22;
  k.lamp[0].color.set(P.warn && bl ? 0xff3020 : 0x260504);
  k.lamp[1].color.set((P.hp < 45 || P.dm.fL || P.dm.fR || P.fd.fuel < PLN().bingo) && bl ? 0xffa020 : 0x261604);
  k.crk.forEach((o, i) => (o.visible = P.dm.can > [0.05, 0.35, 0.7][i]));
  k.lamp[2].color.set(P.gear > 0.5 ? 0x30ff60 : 0x04260c);
  k.lamp[3].color.set(MS.some((m) => !m.own) && bl ? 0xff3020 : 0x260504);
  mfdT -= dt;
  if (mfdT > 0) return;
  mfdT = 1 / 14;
  /* los relojes cambian despacio: uno de cada tres */
  if ((k.nd = ((k.nd || 0) + 1) % 3) === 0) drawDials(k);
  const g = k.g,
    F = (s, b) => (g.font = `${b ? 700 : 400} ${s}px "B612 Mono",monospace`);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#020806';
  g.fillRect(0, 0, 1536, 512);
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
  k.tx.needsUpdate = true;
}
/* relojes: velocidad, hora real y altimetro */
function drawDials(k) {
  const g = k.dg,
    dial = (x, f) => {
      g.save();
      g.translate(x, 128);
      g.fillStyle = '#07090a';
      g.beginPath();
      g.arc(0, 0, 127, 0, 7);
      g.fill();
      g.strokeStyle = g.fillStyle = '#eef2ee';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      f();
      g.restore();
    },
    tick = (n, r0, r1, w) => {
      g.lineWidth = w;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832;
        g.beginPath();
        g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
        g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1);
        g.stroke();
      }
    },
    hand = (a, l, w, c = '#fff') => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-Math.sin(a) * l * 0.16, Math.cos(a) * l * 0.16);
      g.lineTo(Math.sin(a) * l, -Math.cos(a) * l);
      g.stroke();
    };
  g.clearRect(0, 0, 768, 256);
  g.font = '700 26px "B612 Mono",monospace';
  dial(128, () => {
    tick(40, 104, 118, 3);
    for (let i = 0; i < 9; i++) {
      const a = (i / 10) * 6.2832;
      g.fillText(i, Math.sin(a) * 82, -Math.cos(a) * 82);
    }
    g.font = '700 17px monospace';
    g.fillText('NUDOS x100', 0, 40);
    hand((clamp(P.fd.kias, 0, 900) / 1000) * 6.2832, 92, 7);
  });
  const d = clockText().d,
    h = d.getUTCHours(),
    mi = d.getUTCMinutes(),
    se = d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
  g.font = '700 28px "B612 Mono",monospace';
  dial(384, () => {
    tick(60, 110, 118, 2);
    tick(12, 100, 118, 5);
    for (const n of [12, 3, 6, 9]) {
      const a = (n / 12) * 6.2832;
      g.fillText(n, Math.sin(a) * 78, -Math.cos(a) * 78);
    }
    hand((((h % 12) + mi / 60) / 12) * 6.2832, 56, 9);
    hand(((mi + se / 60) / 60) * 6.2832, 88, 6);
    hand((se / 60) * 6.2832, 100, 2.5, '#ff8a3a');
  });
  dial(640, () => {
    tick(50, 106, 118, 2.5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.2832;
      g.fillText(i, Math.sin(a) * 82, -Math.cos(a) * 82);
    }
    const ft = Math.max(0, P.pos.y) * FT;
    g.font = '700 22px "B612 Mono",monospace';
    g.fillText(Math.round(ft / 20) * 20, 0, 38);
    hand(((ft % 1000) / 1000) * 6.2832, 94, 6);
    hand((ft / 10000) * 6.2832, 58, 9);
  });
  k.dt.needsUpdate = true;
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
  const g = new THREE.BoxGeometry(1.5, 0.14, 0.9);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, p.getX(i) * (1 + Math.sin(p.getZ(i) * 9) * 0.3));
    p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 4) * 0.22);
  }
  g.computeVertexNormals();
  dbm = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.5, metalness: 0.6 }),
    64,
  );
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
      s: 0.5 + Math.random() * 1.5,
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
