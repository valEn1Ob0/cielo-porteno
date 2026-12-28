/* ---------- Barcos en marcha con estela ---------- */
const SHIPS = [];
function shipMesh(L, cont, hull) {
  const st = [],
    C = (g, c) => {
      g.userData.c = new THREE.Color(c);
      st.push(g);
    },
    B = (w, h, d, x, y, z, c) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y + h / 2, z);
      C(g, c);
    };
  const g = new THREE.BoxGeometry(L, 5, L * 0.15, 14, 2, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      k = sstep(L * 0.28, L * 0.5, x);
    p.setZ(i, p.getZ(i) * (1 - k * 0.96) * (p.getY(i) < 0 ? 0.8 : 1));
    if (p.getY(i) > 0) p.setX(i, x + k * 3);
  }
  g.computeVertexNormals();
  g.translate(0, 1.6, 0);
  C(g, hull);
  if (cont) {
    B(L * 0.07, 11, L * 0.13, -L * 0.38, 4, 0, 0xeceae2);
    B(L * 0.072, 1, L * 0.14, -L * 0.38, 13, 0, 0x1d2830);
    const R = rng(L | 0);
    for (let i = -5; i < 7; i++)
      for (let j = -2; j < 3; j++) {
        const h = 1 + ((R() * 4) | 0);
        for (let k = 0; k < h; k++)
          B(
            L * 0.056,
            1.25,
            L * 0.025,
            i * L * 0.06 + L * 0.02,
            4.1 + k * 1.3,
            j * L * 0.027,
            [0xb23a2e, 0x2f6ea5, 0xd98e2b, 0x3f7f56, 0xb9bdc0, 0x7c4a8a][(R() * 6) | 0],
          );
      }
  } else {
    B(L * 0.72, 3.2, L * 0.132, -L * 0.04, 4, 0, 0xffffff);
    B(L * 0.7, 0.9, L * 0.135, -L * 0.04, 5.2, 0, 0x1f3f58);
    B(L * 0.5, 2, L * 0.11, -L * 0.06, 7.2, 0, 0xffffff);
    B(L * 0.48, 0.7, L * 0.113, -L * 0.06, 7.9, 0, 0x1f3f58);
    B(L * 0.1, 2.6, L * 0.1, L * 0.12, 9, 0, 0xffffff);
    B(L * 0.08, 3.4, L * 0.05, -L * 0.2, 9, 0, 0xd8782a);
  }
  const m = new THREE.Mesh(mergeG(st, true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function buildShips() {
  const wk = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -200,
    uniforms: U,
    vertexShader:
      'varying vec2 v;varying vec3 w;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:
      'uniform vec3 uSunCol,uAmb,uSun;uniform highp sampler3D uN3;uniform float uT;varying vec2 v;varying vec3 w;void main(){float x=1.-v.x,y=abs(v.y-.5)*2.;float n=texture(uN3,vec3(w.xz/17.,uT*.05)).g;float arm=smoothstep(.13,.0,abs(y-(.1+x*.86)))*(1.-x);float mid=smoothstep(.16+x*.12,.0,y)*(1.-x)*.9;float a=clamp((arm+mid)*smoothstep(.25,.75,n+.25*(1.-x)),0.,1.);gl_FragColor=vec4((uSunCol*max(uSun.y,.08)*.3+uAmb)*.95,a*.75);}',
  });
  for (const [ps, L, c, h, sp] of [
    [
      [
        [1330, 330],
        [2050, 130],
      ],
      100,
      1,
      0x7a2320,
      9,
    ],
    [
      [
        [2350, 620],
        [1600, 760],
      ],
      58,
      0,
      0xf4f5f5,
      26,
    ],
    [
      [
        [2300, 1050],
        [1850, 260],
      ],
      112,
      1,
      0x1f3f66,
      8,
    ],
    [
      [
        [1500, 420],
        [1150, 230],
      ],
      40,
      0,
      0xf4f5f5,
      15,
    ],
  ]) {
    const g = new THREE.Group(),
      m = shipMesh(L, c, h);
    g.add(m);
    const w = new THREE.PlaneGeometry(L * 3.2, L * 0.95, 30, 6);
    w.rotateX(-Math.PI / 2);
    w.translate(-L * 1.35, 1.75, 0);
    const q = new THREE.Mesh(w, wk);
    q.renderOrder = 3;
    g.add(q);
    scene.add(g);
    SHIPS.push({ g, a: [wx(ps[0][0]), wz(ps[0][1])], b: [wx(ps[1][0]), wz(ps[1][1])], sp, L });
  }
}
/* ---------- Avion de linea en aproximacion a la pista 13 ---------- */
const LN = { t: 0 };
function buildLiner() {
  const st = [],
    C = (g, c) => {
      g.userData.c = new THREE.Color(c);
      st.push(g);
    };
  const F = [
    [-9.8, 0.02, 0.1],
    [-9.4, 0.42, 0.02],
    [-8.5, 0.82, 0],
    [-7.2, 1, 0],
    [5, 1, 0],
    [7.4, 0.78, 0.16],
    [9.6, 0.3, 0.5],
    [10.2, 0.05, 0.62],
  ];
  C(loft(F.map((s) => ring(s[0], 0, s[2], s[1], s[1], s[1], 2, 20))), 0xf3f5f6);
  for (const s of [-1, 1]) {
    C(wing([0.8 * s, -0.35, -2.2, 4.2, 0.5], [9.6 * s, 0.35, 1.9, 1.1, 0.12]), 0xc9ced2);
    C(wing([0.3 * s, 0.5, 7.4, 1.9, 0.2], [3.6 * s, 0.7, 8.9, 0.8, 0.08]), 0xc9ced2);
    const e = new THREE.CylinderGeometry(0.58, 0.5, 2.4, 16);
    e.rotateX(Math.PI / 2);
    e.translate(3.3 * s, -0.95, -1.7);
    C(e, 0x2f77b5);
    const g = new THREE.BoxGeometry(0.06, 0.34, 13);
    g.translate(0.99 * s, 0.3, -0.6);
    C(g, 0x18222b);
    const b = new THREE.BoxGeometry(0.05, 0.22, 15);
    b.translate(0.98 * s, -0.05, 0);
    C(b, 0x3f9bd8);
  }
  const f = fin([0, 0, 6.1, 3, 0.22], [0, 3.6, 8.6, 1.3, 0.1]);
  f.translate(0, 0.6, 0);
  C(f, 0x3f9bd8);
  for (const [x, z] of [
    [0, -7],
    [-1.2, 1],
    [1.2, 1],
  ]) {
    const w = new THREE.CylinderGeometry(0.32, 0.32, 0.4, 12);
    w.rotateZ(Math.PI / 2);
    w.translate(x, -1.9, z);
    C(w, 0x15171a);
    const p = new THREE.BoxGeometry(0.12, 1, 0.12);
    p.translate(x, -1.35, z);
    C(p, 0xb8bcc0);
  }
  const g = new THREE.Group(),
    m = new THREE.Mesh(
      mergeG(st, true),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15 }),
    );
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  for (const [x, y, z, c] of [
    [-9.6, 0.35, 2, [14, 0.5, 0.3]],
    [9.6, 0.35, 2, [0.3, 12, 2]],
    [-1, -1, -4, [26, 24, 20]],
    [1, -1, -4, [26, 24, 20]],
  ]) {
    const l = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }),
    );
    l.position.set(x, y, z);
    g.add(l);
  }
  g.scale.setScalar(0.95);
  scene.add(g);
  LN.g = g;
}
function stepWorld(dt) {
  for (const s of SHIPS) {
    const dx = s.b[0] - s.a[0],
      dz = s.b[1] - s.a[1],
      L = Math.hypot(dx, dz),
      k = ((T * s.sp) / L + 0.35) % 2,
      f = k < 1 ? k : 2 - k,
      d = k < 1 ? 1 : -1;
    s.g.position.set(s.a[0] + dx * f, Math.sin(T * 0.6 + s.L) * 0.25 - 0.4, s.a[1] + dz * f);
    s.g.rotation.set(Math.sin(T * 0.5 + s.L) * 0.012, Math.atan2(-dz * d, dx * d), Math.sin(T * 0.43) * 0.008);
  }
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
    if (vis && !P.dead && state === 'fly' && LN.g.position.distanceTo(P.pos) < 9)
      die('Chocaste contra un avión de línea');
  }
  stepStorm(dt);
}
