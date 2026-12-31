/* ===== Eyeccion y paracaidas =====
   Sale la cabina, el asiento sube con su cohete, un paracaidas chico lo frena y lo endereza, y recien entonces se separa el
   piloto. El grande sale de la mochila como una tira larga, se llena desde la punta hacia la boca, se pasa de largo, respira
   y se acomoda. Toda la forma sale de una sola funcion del tiempo, asi la repeticion la dibuja igual. */
const PARA = { freno: 0.32, suelta: 1.35, estira: 1.45, boca: 2.05, llena: 3.05, N: 24 };
const PARA_GL = `uniform float uP,uTubo,uOv,uCae,uTt,uR;
/* fi: angulo. s: 0 en la punta, 1 en la boca */
vec3 tela(float fi,float s){float N=${PARA.N.toFixed(1)},g=fract(fi/6.28318*N),b=sin(3.14159*g);
float th=.03+s*1.53,k=smoothstep(s-.34,s+.12,uP*1.36-.16),kb=smoothstep(.55,1.,uP);
float ri=uR*sin(min(th,1.5708))*(1.+.055*b*s)*(1.-.05*smoothstep(.8,1.,s)),yi=uR*.74*(cos(th)-.02)+b*.11*uR*s*s*s*s*kb;
float pl=abs(sin(fi*N*.5)),rt=uR*(.045+.075*s*(.5+.5*pl))*(1.+.5*sin(uTt*17.+s*9.)*s),yt=uR*(.74-s*1.52);
float r=mix(rt,ri,k),y=mix(yt,yi,clamp(uP*1.5-s*.5,0.,1.));
/* la boca queda angosta hasta que el aire la abre */
r*=mix(1.,.30+.70*kb,smoothstep(.5,1.,s)*step(.001,uP)*(1.-kb*.0));
float ol=(.018+.10*(1.-kb))*uR*s;r+=ol*sin(fi*5.+uTt*7.+s*6.)+ol*.6*sin(fi*11.-uTt*11.);y+=ol*.7*sin(fi*3.-uTt*5.+s*4.);
r*=uOv;y*=2.-uOv;
vec3 p=vec3(cos(fi)*r,y*uTubo,sin(fi)*r);
/* en el piso: se vuelca con el viento, se vacia y queda aplastada con pliegues */
if(uCae>0.){float c=uCae,m=smoothstep(0.,.55,c);p.y+=uR*1.9;p.x+=m*(p.y*1.05+uR*.3);p.y*=1.-m*.93;p.xz*=1.+.12*m;p.y+=m*(.10+.10*sin(fi*7.+s*9.)+.07*sin(fi*3.-s*14.))*uR*.35;p.y=max(p.y,.03+.02*s);p.y-=uR*1.9;}
return p;}`;
function mallaTela(R, colores) {
  const N = PARA.N * 4,
    M = 18,
    a = [],
    ix = [];
  for (let j = 0; j <= M; j++)
    for (let i = 0; i <= N; i++) {
      a.push((i / N) * 6.28318, j / M, 0);
      if (i && j) {
        const e = (j - 1) * (N + 1) + i - 1,
          f = e + N + 1;
        ix.push(e, e + 1, f, f, e + 1, f + 1);
      }
    }
  const g = new THREE.BufferGeometry(),
    u = { uP: { value: 0 }, uTubo: { value: 1 }, uOv: { value: 1 }, uCae: { value: 0 }, uTt: { value: 0 }, uR: { value: R } }; // prettier-ignore
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(ix);
  g.boundingSphere = new THREE.Sphere(V3(), R * 4);
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.86 });
  m.userData.u = u;
  const col = colores.map((c) => `vec3(${c.map((v) => v.toFixed(3)).join()})`);
  patch(
    m,
    'tela' + colores.length,
    PARA_GL + 'varying vec2 vTe;',
    {
      beginnormal_vertex:
        'vec3 tq=tela(position.x,position.y),t1=tela(position.x+.03,position.y)-tq,t2=tela(position.x,position.y+.03)-tq;vec3 objectNormal=cross(t2,t1);objectNormal=length(objectNormal)>1e-7?normalize(objectNormal):vec3(0.,1.,0.);',
      begin_vertex: 'vec3 transformed=tq;vTe=position.xy;',
    },
    'uniform vec3 uSun,uSunCol;varying vec2 vTe;',
    {
      map_fragment: `float gn=vTe.x/6.28318*${PARA.N.toFixed(1)},gi=floor(gn),gf=abs(fract(gn)-.5);vec3 tc=${col.length > 1 ? `mod(gi,2.)<.5?${col[0]}:${col[1]}` : col[0]};${col[2] ? `if(vTe.y<.26&&vTe.y>.1)tc=${col[2]};` : ''}
if(vTe.y<.03)discard;tc*=1.-.35*smoothstep(.47,.5,gf);tc*=1.-.28*smoothstep(.02,.0,abs(fract(vTe.y*6.)-.5)-.0);tc*=1.-.3*smoothstep(.975,1.,vTe.y);diffuseColor.rgb=tc;`,
      /* nailon fino: a contraluz deja pasar el sol */
      emissivemap_fragment:
        'totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*.075*max(0.,-dot(normal,(viewMatrix*vec4(uSun,0.)).xyz)*(gl_FrontFacing?1.:1.));',
    },
  );
  const me = new THREE.Mesh(g, m);
  me.castShadow = true;
  me.frustumCulled = false;
  me.u = u;
  me.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });
  me.customDepthMaterial.userData.u = u;
  patch(
    me.customDepthMaterial,
    'telaD',
    PARA_GL,
    { begin_vertex: 'vec3 transformed=tela(position.x,position.y);' },
    '',
    {},
  );
  /* cuerdas: de cada costura al arnes */
  const l = [];
  for (let i = 0; i < PARA.N; i++) {
    const f = (i / PARA.N) * 6.28318;
    l.push(f, 1, 0, f, 1, 1);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
  lg.boundingSphere = g.boundingSphere;
  const lm = new THREE.LineBasicMaterial({ color: 0xcfcdc2 });
  u.uAb = { value: 5 };
  lm.userData.u = u;
  patch(
    lm,
    'cuerdas',
    PARA_GL + 'uniform float uAb;',
    {
      begin_vertex:
        'vec3 transformed=position.z<.5?tela(position.x,1.):vec3(sign(cos(position.x))*.16*uR/3.1,-uAb,sign(sin(position.x))*.04*uR/3.1);',
    },
    '',
    {},
  );
  me.lin = new THREE.LineSegments(lg, lm);
  me.lin.frustumCulled = false;
  me.add(me.lin);
  return me;
}
/* piloto con articulaciones: casco, visor, chaleco, arnes, brazos y piernas en dos tramos */
function buildPiloto() {
  const g = new THREE.Group(),
    M = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }),
    ver = M(0x7c8a5a),
    ver2 = M(0x5c6848),
    cor = M(0x3c4036),
    cas = M(0xe6e3d8, 0.32),
    vis = M(0x0c1013, 0.08, 0.4),
    bot = M(0x17130f, 0.6),
    pie = M(0xb98a68, 0.7),
    nar = M(0xd96a1e, 0.75),
    pon = (p, geo, m, x, y, z, rx = 0, rz = 0) => {
      const o = mesh(geo, m, x, y, z);
      o.rotation.set(rx, 0, rz);
      p.add(o);
      return o;
    },
    cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 12),
    tor = new THREE.Group();
  g.add(tor);
  /* torso: pecho mas ancho que la cintura */
  const t = loft([
    ring(-0.02, 0, 0, 0.135, 0.095, 0.1, 2.4, 16),
    ring(0.12, 0, 0, 0.13, 0.09, 0.1, 2.4, 16),
    ring(0.32, 0, 0.005, 0.17, 0.115, 0.115, 2.5, 16),
    ring(0.47, 0, 0.005, 0.185, 0.105, 0.11, 2.4, 16),
    ring(0.55, 0, 0, 0.11, 0.075, 0.08, 2.2, 16),
    ring(0.58, 0, 0, 0.055, 0.05, 0.05, 2, 16),
  ]);
  t.rotateX(-Math.PI / 2);
  t.translate(0, 0.93, 0);
  tor.add(mesh(t, ver));
  /* chaleco, arnes y mochila */
  for (const s of [-1, 1]) {
    pon(tor, new THREE.BoxGeometry(0.1, 0.17, 0.05), nar, s * 0.09, 1.28, -0.11, -0.12);
    pon(tor, new THREE.BoxGeometry(0.035, 0.5, 0.02), cor, s * 0.085, 1.24, -0.118, -0.05, s * 0.08);
  }
  pon(tor, new THREE.BoxGeometry(0.3, 0.035, 0.24), cor, 0, 1.0, 0);
  pon(tor, new THREE.BoxGeometry(0.3, 0.36, 0.13), ver2, 0, 1.27, 0.15);
  /* cabeza */
  const cab = new THREE.Group();
  cab.position.y = 1.52;
  tor.add(cab);
  pon(cab, cap(0.045, 0.05), pie, 0, 0, 0);
  const cs = new THREE.SphereGeometry(0.135, 20, 16);
  cs.scale(0.94, 1.02, 1.08);
  pon(cab, cs, cas, 0, 0.13, 0.01);
  const vs = new THREE.SphereGeometry(0.139, 18, 10, Math.PI * 1.13, Math.PI * 0.74, 1.05, 0.72);
  pon(cab, vs, vis, 0, 0.13, 0);
  pon(cab, new THREE.BoxGeometry(0.085, 0.075, 0.07), cor, 0, 0.055, -0.12, 0.25);
  pon(cab, new THREE.CylinderGeometry(0.016, 0.02, 0.24, 8), cor, 0.045, -0.06, -0.12, 0.35, 0.3);
  /* brazos y piernas: hombro y codo, cadera y rodilla */
  const miembro = (x, y, l1, l2, r, m1, m2, fin) => {
    const a = new THREE.Group(),
      b = new THREE.Group();
    a.position.set(x, y, 0);
    pon(a, cap(r, l1 - r), m1, 0, -l1 / 2, 0);
    b.position.y = -l1;
    a.add(b);
    pon(b, cap(r * 0.84, l2 - r), m2, 0, -l2 / 2, 0);
    fin(b);
    g.add(a);
    a.b = b;
    return a;
  };
  g.br = [-1, 1].map((s) =>
    miembro(s * 0.215, 1.42, 0.28, 0.25, 0.052, ver, ver, (b) => {
      const m = new THREE.SphereGeometry(0.048, 10, 8);
      m.scale(0.8, 1.3, 1);
      pon(b, m, bot, 0, -0.29, 0);
    }),
  );
  g.pi = [-1, 1].map((s) =>
    miembro(s * 0.085, 0.93, 0.44, 0.42, 0.078, ver2, ver, (b) => {
      pon(b, cap(0.062, 0.12), bot, 0, -0.33, 0);
      pon(b, new THREE.BoxGeometry(0.09, 0.075, 0.25), bot, 0, -0.43, -0.05);
    }),
  );
  g.tor = tor;
  g.cab = cab;
  g.traverse((o) => o.isMesh && (o.frustumCulled = false));
  return g;
}
/* angulos de cada articulacion: hombro (adelante, abierto), codo, cadera (adelante, abierta), rodilla */
function posarPiloto(g, bl, br, cl, cr, kl, kr, tor = 0) {
  const [L, R] = g.br,
    [A, B] = g.pi;
  L.rotation.set(bl[0], 0, -bl[1]);
  R.rotation.set(br[0], 0, br[1]);
  L.b.rotation.x = bl[2];
  R.b.rotation.x = br[2];
  A.rotation.set(cl, 0, -0.05);
  B.rotation.set(cr, 0, 0.05);
  A.b.rotation.x = kl;
  B.b.rotation.x = kr;
  g.tor.rotation.x = tor;
}
function buildAsiento() {
  const g = new THREE.Group(),
    neg = new THREE.MeshStandardMaterial({ color: 0x24282a, roughness: 0.6, metalness: 0.3 }),
    ver = new THREE.MeshStandardMaterial({ color: 0x59603f, roughness: 0.9 }),
    ama = new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.6 }),
    B = (w, h, d, x, y, z, m, rx = 0) => {
      const o = mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
      o.rotation.x = rx;
      g.add(o);
    };
  B(0.46, 0.13, 0.46, 0, 0.36, -0.02, ver);
  B(0.46, 0.8, 0.1, 0, 0.82, 0.22, ver, -0.1);
  B(0.34, 0.24, 0.15, 0, 1.34, 0.24, neg, -0.1);
  for (const s of [-1, 1]) {
    B(0.05, 1.35, 0.09, s * 0.23, 0.82, 0.33, neg, -0.1);
    B(0.05, 0.24, 0.42, s * 0.25, 0.42, -0.02, neg);
    B(0.03, 0.03, 0.16, s * 0.08, 0.46, -0.28, ama, 0.5);
  }
  B(0.4, 0.16, 0.34, 0, 0.2, 0.02, neg);
  g.visible = false;
  scene.add(g);
  return g;
}
function buildChute() {
  const g = new THREE.Group(),
    p = buildPiloto(),
    c = mallaTela(3.35, [[0.13, 0.4, 0.72], [0.86, 0.86, 0.84], [0.9, 0.42, 0.05]]), // prettier-ignore
    d = mallaTela(0.75, [[0.78, 0.76, 0.68], [0.5, 0.5, 0.4]]); // prettier-ignore
  p.scale.setScalar(0.62);
  p.position.y = -0.85;
  g.add(p, c, d);
  g.pil = p;
  g.can = c;
  g.dro = d;
  g.lin = c.lin;
  g.asi = buildAsiento();
  g.asi.scale.setScalar(0.62);
  /* bolsa de supervivencia que cuelga de una cinta */
  g.kit = mesh(new THREE.BoxGeometry(0.22, 0.13, 0.17), new THREE.MeshStandardMaterial({ color: 0x4d5535, roughness: 0.95 }), 0, -3, 0); // prettier-ignore
  g.add(g.kit);
  g.traverse((o) => (o.frustumCulled = false));
  g.visible = false;
  scene.add(g);
  return g;
}
/* t: segundos desde la eyeccion. ts: segundos desde que toco el piso, o -1. agua: cayo al rio */
function formaChute(t, ts = -1, agua = 0) {
  const c = G.chute,
    { freno, suelta, estira, boca, llena } = PARA,
    u = c.can.u,
    d = c.dro.u,
    lar = sstep(estira, boca, t),
    in_ = clamp((t - boca) / (llena - boca), 0, 1);
  /* freno chico, colgado del asiento */
  c.dro.visible = t > freno && t < suelta + 0.25;
  const fd = clamp((t - freno) / 0.35, 0, 1);
  d.uP.value = fd;
  d.uTt.value = t * 2.2;
  d.uOv.value = 1 + Math.sin(t * 21) * 0.05 * fd;
  d.uTubo.value = 1;
  d.uAb.value = 2.4;
  c.dro.position.y = lerp(0.6, 3.1, fd) + 0.5;
  /* el grande: primero la tira, despues el llenado con sobrepaso */
  c.can.visible = t > estira;
  u.uP.value = in_ * in_ * (1.7 - 0.7 * in_);
  u.uTt.value = t;
  const q = t - llena;
  u.uOv.value =
    in_ < 1
      ? 1 + 0.12 * sstep(0.8, 1, in_)
      : 1 + 0.12 * Math.exp(-q * 1.5) * Math.cos(q * 5.2) + 0.012 * Math.sin(t * 2.1);
  u.uTubo.value = Math.max(0.05, lar);
  u.uCae.value = ts < 0 ? 0 : Math.min(1, ts / 3.2);
  const alt = lerp(0.6, 5.6, lar);
  c.can.position.y = alt;
  u.uAb.value = alt - 0.12;
  c.lin.visible = ts < 0.8;
  c.kit.visible = t > 5 && ts < 0;
  c.kit.position.y = -1.1 - 2.6 * sstep(5, 6, t);
  c.kit.position.x = Math.sin(t * 1.4) * 0.14;
  /* piloto: sentado, sacudido por el tiron, colgado de las bandas, y las piernas juntas antes de tocar */
  const sen = 1 - sstep(suelta, suelta + 0.45, t),
    tir = Math.exp(-((t - llena) ** 2) * 9),
    cae = c.piso === undefined ? 0 : sstep(0, 0.35, ts),
    ar = sstep(llena, llena + 0.9, t),
    w = Math.sin(t * 1.7) * 0.12,
    bz = [lerp(lerp(-0.4, 0.5, sstep(estira, boca, t)), 2.72, ar), lerp(0.25, lerp(1.0, 0.24, ar), 1 - sen), lerp(1.0, 0.22, ar)]; // prettier-ignore
  posarPiloto(c.pil, bz, [bz[0], bz[1], bz[2] + w * 0.6], 1.5 * sen + 0.2 + w * (1 - sen) + tir * 0.7, 1.5 * sen + 0.12 - w * (1 - sen) + tir * 0.55, -1.45 * sen - 0.28 - tir * 0.4, -1.45 * sen - 0.2 - tir * 0.3, 0.05); // prettier-ignore
  c.pil.visible = ts < 0 || !!agua || cae < 1;
}
