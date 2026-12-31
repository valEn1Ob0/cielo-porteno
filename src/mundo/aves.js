/* ===== Aves: gaviotas en la costa, palomas en las plazas, chimangos planeando y garzas en la reserva =====
   Modelo propio: cuerpo torneado por secciones y alas con plumas, que baten con dos articulaciones (hombro y muñeca).
   Son pocas y viven cerca de la camara: se asustan del avion, vuelan en grupo y se las puede chocar. */
const ESPE = {
  gaviota: { n: 'una gaviota', e: 0.92, w: 0.72, ch: 0.2, bat: 5.2, amp: 0.5, v: 13, peso: 1, cu: [0.93, 0.94, 0.94], al: [70, 74, 80], pi: [0.92, 0.62, 0.08], grupo: [5, 9], alto: [14, 60] }, // prettier-ignore
  paloma: { n: 'una paloma', e: 0.62, w: 0.52, ch: 0.2, bat: 11, amp: 0.85, v: 16, peso: 0.4, cu: [0.36, 0.4, 0.46], al: [128, 136, 146], pi: [0.2, 0.18, 0.18], grupo: [8, 14], alto: [24, 55] }, // prettier-ignore
  chimango: { n: 'un chimango', e: 1.0, w: 0.72, ch: 0.27, bat: 3.4, amp: 0.4, v: 12, peso: 1.2, cu: [0.36, 0.23, 0.13], al: [104, 70, 42], pi: [0.7, 0.62, 0.45], grupo: [1, 3], alto: [70, 170] }, // prettier-ignore
  garza: { n: 'una garza', e: 1.25, w: 0.68, ch: 0.27, bat: 2.7, amp: 0.55, v: 10, peso: 1.6, cu: [0.95, 0.95, 0.93], al: [240, 240, 236], pi: [0.9, 0.68, 0.12], grupo: [2, 5], alto: [9, 34] }, // prettier-ignore
};
const AVE = { fl: [], me: {}, t: 0, on: true, max: 4, cap: 48, pl: [], pm: null, n: 0 };
/* ala vista de arriba: coberteras, secundarias y primarias pintadas una por una, con las puntas recortadas */
function pintarAla(g, k, y0) {
  const E = ESPE[k],
    W = 512,
    H = 128,
    [r, v, a] = E.al,
    R = rng(k.length * 7),
    tono = (f, al = 1) =>
      `rgba(${clamp(r * f, 0, 255) | 0},${clamp(v * f, 0, 255) | 0},${clamp(a * f, 0, 255) | 0},${al})`;
  g.save();
  g.translate(0, y0);
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  const pluma = (x, y, l, w, ang, c, punta) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const q = g.createLinearGradient(0, 0, 0, l);
    q.addColorStop(0, c);
    q.addColorStop(0.72, c);
    q.addColorStop(1, punta || c);
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(-w / 2, 0);
    g.quadraticCurveTo(-w * 0.62, l * 0.8, 0, l);
    g.quadraticCurveTo(w * 0.62, l * 0.8, w / 2, 0);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.28)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, l * 0.96);
    g.stroke();
    g.restore();
  };
  const osc = 'rgba(16,17,19,1)',
    bl = 'rgba(242,242,240,1)';
  /* primarias: abiertas en abanico hacia la punta */
  for (let i = 0; i < 10; i++) {
    const u = i / 9,
      x = 292 + u * 176,
      p = k === 'garza' ? tono(1) : k === 'gaviota' ? osc : k === 'chimango' ? 'rgba(52,34,20,1)' : 'rgba(60,64,72,1)';
    pluma(x, 26 - u * 8, 92 - u * u * 12, 30, -0.1 - u * 1.12, k === 'chimango' && u < 0.75 ? 'rgba(214,190,150,1)' : k === 'gaviota' && u < 0.35 ? tono(0.9) : p, k === 'gaviota' ? bl : k === 'chimango' ? 'rgba(40,26,16,1)' : p); // prettier-ignore
  }
  for (let i = 0; i < 15; i++) {
    const x = 6 + i * 20.5;
    pluma(
      x,
      34,
      86 - Math.abs(i - 4) * 0.8,
      29,
      0.04 - i * 0.007,
      tono(0.86 + R() * 0.14),
      k === 'gaviota' ? bl : tono(0.72),
    );
  }
  /* coberteras */
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 26; i++)
      pluma(
        i * 17 + f * 6,
        10 + (2 - f) * 13,
        34,
        21,
        -i * 0.012,
        tono(0.96 + R() * 0.12),
        tono(k === 'chimango' ? 1.45 : 1.04),
      );
  if (k === 'paloma') {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(30,32,38,.86)';
    g.fillRect(0, 62, 240, 11);
    g.fillRect(0, 90, 270, 11);
    g.globalCompositeOperation = 'source-over';
  }
  g.fillStyle = tono(1.05);
  g.fillRect(0, 0, 470, 13);
  g.restore();
}
/* cuerpo y alas en una malla. aV: [lado, largo del ala 0..1, 1 si usa la textura de plumas] */
function mallaAve(k, i) {
  const E = ESPE[k],
    st = [],
    pon = (g, col) => {
      const n = g.attributes.position.count,
        c = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) {
        const q = col(g.attributes.position.getX(j), g.attributes.position.getY(j), g.attributes.position.getZ(j));
        c.set(q, j * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      st.push(g.index ? g.toNonIndexed() : g);
    },
    cuello = k === 'garza',
    S = cuello
      ? [
          [-0.5, 0.1, 0.012, 0.012],
          [-0.46, 0.105, 0.03, 0.03],
          [-0.41, 0.1, 0.028, 0.03],
          [-0.37, 0.04, 0.022, 0.028],
          [-0.33, -0.03, 0.026, 0.034],
          [-0.27, -0.02, 0.05, 0.05],
          [-0.16, 0, 0.08, 0.08],
          [0, 0, 0.088, 0.085],
          [0.14, 0.005, 0.06, 0.055],
          [0.27, 0.015, 0.022, 0.02],
        ]
      : [
          [-0.4, 0.03, 0.014, 0.014],
          [-0.375, 0.035, 0.038, 0.036],
          [-0.33, 0.04, 0.052, 0.052],
          [-0.28, 0.03, 0.05, 0.052],
          [-0.23, 0.012, 0.062, 0.062],
          [-0.12, 0, 0.09, 0.088],
          [0, 0, 0.096, 0.09],
          [0.12, 0.006, 0.075, 0.066],
          [0.24, 0.016, 0.042, 0.032],
          [0.33, 0.022, 0.014, 0.01],
        ],
    gordo = k === 'paloma' ? 1.22 : 1;
  pon(loft(S.map((s) => ring(s[0], 0, s[1], s[2] * gordo, s[3] * gordo, s[3] * gordo * 1.05, 2, 12))), (x, y, z) => {
    let c = E.cu;
    if (k === 'paloma' && z < -0.22) c = y < 0.03 ? [0.16, 0.34, 0.27] : [0.24, 0.27, 0.33];
    if (k === 'gaviota' && y > 0.05 && z > -0.2 && z < 0.2) c = [0.2, 0.21, 0.23];
    if (k === 'chimango') c = y < 0 ? [0.62, 0.5, 0.35] : z < -0.26 ? [0.5, 0.36, 0.22] : E.cu;
    return c.map((v) => v ** 1.7 * (0.92 + 0.08 * Math.sin(z * 90 + x * 60)));
  });
  /* pico, ojos y patas */
  const cz = S[1][0],
    cy = S[1][1],
    lp = cuello ? 0.13 : k === 'gaviota' ? 0.075 : 0.045,
    pc = new THREE.ConeGeometry(0.017, lp, 8);
  pc.rotateX(-Math.PI / 2);
  pc.scale(0.8, 1, 1);
  pc.translate(0, cy - 0.006, cz - 0.015 - lp / 2);
  pon(pc, () => E.pi);
  for (const s of [-1, 1]) {
    const o = new THREE.SphereGeometry(0.008, 6, 5);
    o.translate(s * (cuello ? 0.026 : 0.044), cy + 0.012, cz + 0.02);
    pon(o, () => [0.01, 0.01, 0.01]);
    const l = cuello ? 0.3 : 0.1,
      p = new THREE.CylinderGeometry(0.006, 0.006, l, 5);
    p.rotateX(Math.PI / 2 - 0.12);
    p.translate(s * 0.03, cuello ? -0.035 : -0.07 * gordo, (cuello ? 0.22 : 0.16) + l * 0.2);
    pon(p, () => (cuello ? [0.05, 0.05, 0.05] : k === 'paloma' ? [0.6, 0.16, 0.14] : [0.75, 0.62, 0.2]));
  }
  /* superficies con plumas: alas y cola */
  const lam = (N, M, fn) => {
    const p = [],
      u = [],
      a = [],
      ix = [];
    for (let q = 0; q <= N; q++)
      for (let j = 0; j <= M; j++) {
        const [x, y, z, uu, vv, sd, sp] = fn(q / N, j / M);
        p.push(x, y, z);
        u.push(uu, (i * 128 + 1.5 + vv * 125) / 512);
        a.push(sd, sp, 1);
        if (q && j) {
          const e = (q - 1) * (M + 1) + j - 1,
            f = e + M + 1;
          ix.push(e, f, e + 1, e + 1, f, f + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(a, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(1), 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    st.push(g.toNonIndexed());
  };
  for (const s of [-1, 1])
    lam(12, 4, (q, j) => {
      const ade =
          -0.13 -
          Math.sin(Math.min(q / 0.42, 1) * 1.57) * 0.06 +
          Math.max(0, q - 0.42) ** 1.6 * (k === 'gaviota' ? 0.42 : 0.26),
        cu = E.ch * (1 + 0.12 * Math.sin(q * 3)) * (q > 0.8 ? 1 - (q - 0.8) * (k === 'gaviota' ? 2 : 1) : 1);
      return [
        s * (0.03 + q * E.w),
        0.045 + Math.sin(j * 3.1) * 0.022 * (1 - q * 0.6),
        ade + j * cu,
        0.004 + q * 0.985,
        j,
        s,
        q,
      ];
    });
  lam(6, 2, (q, j) => {
    const a = (q - 0.5) * (k === 'paloma' ? 1.1 : 0.75),
      r = 0.05 + j * (cuello ? 0.12 : 0.2);
    return [Math.sin(a) * r, 0.024, 0.2 + Math.cos(a) * r, 0.03 + q * 0.42, 0.42 + j * 0.56, 0, 0];
  });
  const L = st.map((g) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    }),
    n = L.reduce((q, g) => q + g.attributes.position.count, 0),
    g = new THREE.BufferGeometry();
  for (const [a, m] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['color', 3],
    ['aV', 3],
  ]) {
    // prettier-ignore
    const b = new Float32Array(n * m);
    let o = 0;
    for (const q of L) {
      b.set(q.attributes[a].array, o);
      o += q.attributes[a].array.length;
    }
    g.setAttribute(a, new THREE.BufferAttribute(b, m));
  }
  g.scale(E.e, E.e, E.e);
  return g;
}
function buildAves() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  Object.keys(ESPE).forEach((k, i) => pintarAla(g, k, i * 128));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  /* iV: fase del aleteo, amplitud, plegado, inclinacion hacia arriba */
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, vertexColors: true }),
    giro = `if(aV.x!=0.){float s=aV.x,mu=uMu,hx=${(0.03).toFixed(2)}*uEs;float a1=iV.w+sin(iV.x)*iV.y,a2=-.12+sin(iV.x-1.15)*iV.y*.85-iV.y*.15;a1=mix(a1,-.35,iV.z);a2=mix(a2,-.3,iV.z);
vec3 p=transformed;p.x=p.x*s-hx;if(aV.y>.42){p.x-=mu;p.z+=.12*uEs;float f=iV.z*2.55;p.xz=mat2(cos(f),sin(f),-sin(f),cos(f))*p.xz;p.xy=mat2(cos(a2),sin(a2),-sin(a2),cos(a2))*p.xy;p.z-=.12*uEs;p.x+=mu;}
float f=-iV.z*1.1;p.xz=mat2(cos(f),sin(f),-sin(f),cos(f))*p.xz;p.xy=mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*p.xy;p.x=(p.x+hx)*s;transformed=p;}`;
  for (const k in ESPE) {
    const E = ESPE[k],
      q = m.clone();
    q.userData.u = { uPl: { value: t }, uMu: { value: E.w * 0.42 * E.e }, uEs: { value: E.e } };
    patch(
      q,
      'aves',
      'attribute vec3 aV;attribute vec4 iV;varying vec3 vAv;varying vec2 vPl;uniform float uMu,uEs;',
      { begin_vertex: 'vec3 transformed=position;vAv=aV;vPl=uv;' + giro },
      'uniform sampler2D uPl;varying vec3 vAv;varying vec2 vPl;',
      {
        map_fragment:
          'if(vAv.z>.5){vec4 t=texture2D(uPl,vPl);if(t.a<.45)discard;diffuseColor.rgb=t.rgb*(gl_FrontFacing?1.:1.25);}',
        color_fragment: 'if(vAv.z<.5)diffuseColor.rgb*=vColor;',
        normal_fragment_begin:
          '#include <normal_fragment_begin>\nif(vAv.z>.5&&!gl_FrontFacing)normal=normalize(normal+.4*vViewPosition/length(vViewPosition));',
      },
    );
    const me = new THREE.InstancedMesh(mallaAve(k, Object.keys(ESPE).indexOf(k)), q, AVE.cap);
    me.geometry.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(AVE.cap * 4), 4));
    me.count = 0;
    me.frustumCulled = false;
    me.castShadow = true;
    scene.add(me);
    AVE.me[k] = me;
  }
  /* plumas sueltas despues de un choque */
  const pg = new THREE.PlaneGeometry(0.1, 0.42, 1, 3);
  AVE.pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 90);
  AVE.pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(270).fill(1), 3);
  AVE.pm.count = 0;
  AVE.pm.frustumCulled = false;
  scene.add(AVE.pm);
}
/* lugares con palomas en el piso: plazas y explanadas */
const PLAZAS = [
  [1476, 966],
  [1290, 982],
  [1381, 940],
  [1452, 800],
  [1268, 752],
  [1300, 702],
  [1110, 565],
  [1366, 905],
];
function bandada(k, x, z, piso, n) {
  const E = ESPE[k],
    N = n || E.grupo[0] + ((Math.random() * (E.grupo[1] - E.grupo[0] + 1)) | 0),
    s = Math.max(0, groundH(x, z)),
    f = {
      k,
      x,
      z,
      y: s + (piso ? 0 : rnd(E.alto[0], E.alto[1])),
      a: rnd(3.14),
      piso,
      l: [],
      mie: 0,
      r: rnd(12, 26),
      t: 0,
    };
  for (let i = 0; i < N; i++) {
    const r = Math.sqrt(Math.random()) * (piso ? 7 : 10),
      a = rnd(3.14),
      p = V3(x + Math.cos(a) * r, f.y + (piso ? 0 : rnd(4)), z + Math.sin(a) * r);
    f.l.push({
      p,
      v: V3(Math.cos(f.a) * E.v, 0, Math.sin(f.a) * E.v),
      ph: rnd(3.14),
      am: 0,
      pl: piso ? 1 : 0,
      a: rnd(3.14),
      off: rnd(1),
      e: 0.88 + Math.random() * 0.24,
      m: 0,
    });
  }
  AVE.fl.push(f);
  return f;
}
/* que ave corresponde a cada lugar */
function poblarAves(cx, cz, h) {
  if (AVE.fl.length >= AVE.max || h > 420) return;
  /* volando, sobre todo hacia donde uno va: son pocas, que se las cruce */
  const a = AP.on || Math.random() < 0.3 ? Math.random() * 6.283 : Math.atan2(P.vel.z, P.vel.x) + rnd(0.45),
    r = rnd(260, 700),
    x = cx + Math.cos(a) * r,
    z = cz + Math.sin(a) * r,
    c = coastDist(x, z);
  if (h < 160 && Math.random() < 0.5) {
    const L = PLAZAS.filter((p) => {
      const d = Math.hypot(wx(p[0]) - cx, wz(p[1]) - cz);
      return d > 70 && d < 800 && !AVE.fl.some((f) => Math.hypot(f.x - wx(p[0]), f.z - wz(p[1])) < 60);
    });
    if (L.length) {
      const p = L[(Math.random() * L.length) | 0];
      return bandada('paloma', wx(p[0]), wz(p[1]), true);
    }
  }
  const res = Math.hypot(x - wx(1690), z - wz(990)) < 700;
  if (c < 220 && c > -500) return bandada(res && Math.random() < 0.5 ? 'garza' : 'gaviota', x, z, false);
  if (c < -500) return Math.random() < 0.3 ? bandada('gaviota', x, z, false) : 0;
  bandada(Math.random() < 0.45 ? 'chimango' : 'paloma', x, z, false);
}
const _av = V3(),
  _av2 = V3(),
  _av3 = V3(),
  _avq = new THREE.Quaternion();
function plumas(p, v, k, n = 9) {
  const c = ESPE[k].al.map((q) => Math.pow(q / 255, 2.2) * 1.2);
  for (let i = 0; i < n; i++) {
    if (AVE.pl.length > 88) AVE.pl.shift();
    AVE.pl.push({ p: p.clone(), v: V3(v.x * 0.12 + rnd(9), v.y * 0.1 + rnd(-2, 7), v.z * 0.12 + rnd(9)), t: 0, d: rnd(2.5, 6), g: rnd(3.14), w: rnd(5), c: i % 3 ? c : [0.8, 0.8, 0.8] }); // prettier-ignore
  }
}
function matarAve(f, b, v) {
  if (b.m) return;
  b.m = 0.001;
  b.v.addScaledVector(v, 0.35).add(V3(rnd(6), rnd(5), rnd(6)));
  plumas(b.p, v, f.k);
  AVE.n++;
}
/* el avion contra un ave: segun donde pega, vidrio, ala o turbina */
function choqueAve(f, b, l) {
  matarAve(f, b, P.vel);
  const E = ESPE[f.k],
    a = E.peso * clamp(P.spd / 150, 0.3, 1.6),
    n = E.n[0].toUpperCase() + E.n.slice(1);
  P.aves = (P.aves || 0) + 1;
  ev('impacto', b.p.clone());
  camS.sh = Math.max(camS.sh, 0.35 * a);
  rumble(0.5, 0.6, 140);
  if (TR.dios) return say(`Chocaste ${E.n}`, 2.4);
  const boca = Math.abs(l.x) < 3 && Math.abs(l.x) > 0.7 && l.z < 3 && l.z > -5.5;
  if (boca || (PLN().one && Math.abs(l.x) < 1.2 && l.y < 0.2 && l.z < 0)) {
    /* aspirada: llamarada y perdida de empuje */
    const c = l.x < 0 ? 'eL' : 'eR';
    damageComp(c, 0.2 + 0.34 * a);
    ev('golpazo', b.p.clone());
    for (let i = 0; i < 10; i++)
      emit(1, P.pos.x, P.pos.y, P.pos.z, P.vel.x * 0.85 + rnd(8), P.vel.y * 0.85 + rnd(8), P.vel.z * 0.85 + rnd(8), 0.35, 1.3); // prettier-ignore
    say(`${n} entró en ${PLN().one ? 'el motor' : 'el ' + COMP[c]}`, 3.4);
    voz('Choque con aves', 2);
  } else if (l.z < -4 && Math.abs(l.x) < 1.2 && l.y > -0.3) {
    damageComp('can', 0.18 * a);
    P.hurt = Math.max(P.hurt, 0.5);
    say(`${n} pegó en el parabrisas`, 3);
  } else {
    damageComp(Math.abs(l.x) > 2.4 ? (l.x < 0 ? 'wL' : 'wR') : l.z > 5 ? 'tail' : 'avi', 0.09 * a);
    say(`${n} pegó en el avión`, 2.6);
  }
}
/* explosiones: matan a las cercanas y espantan al resto */
function susto(p, r) {
  for (const f of AVE.fl) {
    if (Math.hypot(f.x - p.x, f.z - p.z) > r * 9 + 60) continue;
    f.mie = 5;
    f.piso = false;
    for (const b of f.l) {
      const d = b.p.distanceTo(p);
      if (d < r)
        matarAve(
          f,
          b,
          _av3
            .copy(b.p)
            .sub(p)
            .multiplyScalar(40 / Math.max(d, 1))
            .clone(),
        );
    }
  }
}
function stepAves(dt) {
  const cx = camera.position.x,
    cz = camera.position.z,
    h = camera.position.y - Math.max(0, groundH(cx, cz));
  AVE.t -= dt;
  if (AVE.on && AVE.t <= 0) {
    AVE.t = 1.4;
    poblarAves(cx, cz, h);
  }
  const vivo = state === 'fly' && !P.dead && P.pos.y < 420;
  for (let i = AVE.fl.length - 1; i >= 0; i--) {
    const f = AVE.fl[i],
      E = ESPE[f.k];
    if (!f.l.length || Math.hypot(f.x - cx, f.z - cz) > 1150) {
      AVE.fl.splice(i, 1);
      continue;
    }
    f.t += dt;
    f.mie = Math.max(0, f.mie - dt);
    if (f.piso) {
      const ruido = Math.hypot(P.pos.x - f.x, P.pos.z - f.z);
      if (vivo && P.pos.y - f.y < 90 && ruido < 45 + P.spd * 0.55) {
        f.piso = false;
        f.mie = 6;
      }
    } else {
      /* el grupo gira en circulos amplios que se van corriendo */
      const s = Math.max(0, groundH(f.x, f.z));
      f.a += (E.v / 70) * dt * (f.r > 18 ? 1 : -1);
      f.x += Math.cos(f.a) * E.v * dt * 0.9;
      f.z += Math.sin(f.a) * E.v * dt * 0.9;
      const techo = f.k === 'chimango' ? 90 : f.k === 'garza' ? 16 : 34;
      f.y += clamp(s + techo + Math.sin(f.t * 0.21 + f.r) * 10 - f.y, -3, 3) * dt;
    }
    for (let j = f.l.length - 1; j >= 0; j--) {
      const b = f.l[j];
      if (b.m) {
        b.m += dt;
        b.v.y -= GRAV * dt;
        b.v.multiplyScalar(Math.exp(-0.55 * dt));
        b.p.addScaledVector(b.v, dt);
        b.a += dt * 7;
        const s = pisoDe(b.p.x, b.p.z);
        if (b.p.y < Math.max(s, -0.5)) {
          if (s < -5) splash(_av.set(b.p.x, 0, b.p.z), 0.12);
          f.l.splice(j, 1);
        }
        continue;
      }
      if (f.piso) {
        /* caminan, se detienen y picotean */
        const q = Math.sin(f.t * 0.7 + b.off * 9);
        b.pl = damp(b.pl, 1, 5, dt);
        b.am = 0;
        if (q > 0.2) {
          b.a += Math.sin(f.t * 1.3 + b.off * 20) * dt * 1.6;
          b.v.set(Math.cos(b.a), 0, Math.sin(b.a)).multiplyScalar(0.55);
          b.p.addScaledVector(b.v, dt);
          if (Math.hypot(b.p.x - f.x, b.p.z - f.z) > 9) b.a = Math.atan2(f.z - b.p.z, f.x - b.p.x);
        } else b.v.set(Math.cos(b.a) * 0.1, 0, Math.sin(b.a) * 0.1);
        b.pic = q < -0.3 ? Math.max(0, Math.sin(f.t * 5 + b.off * 9)) : 0;
        b.p.y = groundH(b.p.x, b.p.z) + cordon(b.p.x, b.p.z) + 0.115 * E.e + 0.02;
        continue;
      }
      b.pl = damp(b.pl, 0, 7, dt);
      b.pic = 0;
      _av.set(
        f.x + Math.cos(b.off * 6.28 + f.t * 0.35) * (5 + Math.abs(b.off) * 9) - b.p.x,
        f.y + b.off * 5 + Math.sin(f.t * 0.6 + b.ph) * 1.5 - b.p.y,
        f.z + Math.sin(b.off * 6.28 + f.t * 0.35) * (5 + Math.abs(b.off) * 9) - b.p.z,
      );
      const d = _av.length();
      _av.multiplyScalar(Math.min(1.3, 0.4 + d / 40) * (E.v / Math.max(d, 1)));
      let prisa = f.mie > 0 ? 1.7 : 1;
      for (const o of f.l) {
        if (o === b || o.m) continue;
        _av2.copy(b.p).sub(o.p);
        const q = _av2.lengthSq();
        if (q < 5) _av.addScaledVector(_av2, 5 / (q + 0.3));
      }
      /* el avion encima: se abren para los costados */
      if (vivo) {
        _av2.copy(b.p).sub(P.pos);
        const q = _av2.length(),
          al = -_av2.dot(P.vel) / Math.max(1, q * P.spd);
        if (q < 150 && al < -0.2) {
          _av2.addScaledVector(P.vel, -_av2.dot(P.vel) / Math.max(1, P.vel.lengthSq()));
          _av.addScaledVector(_av2.normalize(), E.v * 1.6).y -= 3;
          prisa = 1.9;
          f.mie = Math.max(f.mie, 2);
        }
      }
      b.v.lerp(_av.multiplyScalar(prisa), 1 - Math.exp(-(prisa > 1 ? 2.4 : 1.1) * dt));
      const vh = Math.hypot(b.v.x, b.v.z) || 1;
      b.v.y = clamp(b.v.y, -9, 7);
      if (vh < 5) b.v.multiplyScalar(5 / vh);
      b.p.addScaledVector(b.v, dt);
      /* no atraviesan edificios: si hay uno adelante, suben */
      const s = Math.max(0, groundH(b.p.x, b.p.z));
      if (b.p.y < s + 1.2) b.p.y = s + 1.2;
      if ((frameN + j) % 6 === 0) b.sub = !!hitBuilding(b.p.x + b.v.x * 0.9, b.p.y, b.p.z + b.v.z * 0.9, 1);
      if (b.sub) b.v.y = Math.max(b.v.y, 6);
      /* baten al subir o apurarse; bajando planean */
      const quiere = f.k === 'chimango' || f.k === 'gaviota' ? clamp(0.2 + b.v.y * 0.28 + (prisa - 1) * 1.2 + (Math.sin(f.t * 0.5 + b.off * 7) > 0.35 ? 0.7 : 0), 0.05, 1) : clamp(0.75 + b.v.y * 0.1, 0.4, 1); // prettier-ignore
      b.am = damp(b.am, quiere, 3, dt);
      b.ph += E.bat * (0.7 + 0.4 * b.am) * (prisa > 1 ? 1.35 : 1) * dt * 1.6;
      if (vivo) {
        _av2.copy(b.p).sub(P.pos);
        if (_av2.lengthSq() < 900) {
          /* recorrido del cuadro visto desde el avion */
          _av3.copy(b.v).sub(P.vel).multiplyScalar(dt);
          for (let q = 0; q < 4; q++) {
            _av.copy(_av2).addScaledVector(_av3, -q / 4).applyQuaternion(_avq.copy(P.q).invert()).multiplyScalar(1 / 0.72); // prettier-ignore
            const ala = Math.abs(_av.x) < 8.4 - P.sweep * 3 && _av.z > -2 && _av.z < 5 && Math.abs(_av.y - 0.4) < 0.8;
            if (ala || (Math.abs(_av.x) < 2.6 && _av.z > -9 && _av.z < 8.5 && Math.abs(_av.y) < 1.5)) {
              choqueAve(f, b, _av.clone());
              break;
            }
          }
        }
        /* tambien las bajan los cañonazos */
        if (!b.m && frameN % 2 === 0) for (const s of BL) if (s.own && b.p.distanceToSquared(s.p) < 9) matarAve(f, b, _av3.set(0, 0, 0)); // prettier-ignore
      }
    }
  }
  for (let i = AVE.pl.length - 1; i >= 0; i--) {
    const p = AVE.pl[i];
    p.t += dt;
    p.v.multiplyScalar(Math.exp(-2.6 * dt));
    p.v.y -= 3.2 * dt;
    p.p.addScaledVector(p.v, dt);
    p.p.x += Math.sin(p.t * 3 + p.g) * dt * 1.4;
    p.g += p.w * dt * 0.5;
    if (p.t > p.d || p.p.y < -0.2) AVE.pl.splice(i, 1);
  }
  dibujarAves();
}
function dibujarAves() {
  const n = {};
  for (const k in ESPE) n[k] = 0;
  for (const f of AVE.fl) {
    const E = ESPE[f.k],
      me = AVE.me[f.k],
      at = me.geometry.attributes.iV;
    for (const b of f.l) {
      if (n[f.k] >= AVE.cap) break;
      const i = n[f.k]++;
      if (b.m) dzQ.setFromEuler(new THREE.Euler(b.a, b.a * 0.7, b.a * 1.3));
      else {
        _av.copy(b.v);
        if (b.pl > 0.5) _av.set(Math.cos(b.a), 0.28 - (b.pic || 0) * 1.1, Math.sin(b.a));
        else _av.y *= 0.6;
        _av2.set(0, 1, 0);
        lookQ(dzQ, _av3.copy(_av).normalize().clone(), _av2);
      }
      /* de lejos van algo mas grandes: a su tamaño real no se llegan a ver antes de tenerlas encima */
      me.setMatrixAt(
        i,
        dzM.compose(b.p, dzQ, dzW.setScalar(b.e * clamp(0.8 + b.p.distanceTo(camera.position) / 45, 1, 3.6))),
      );
      at.setXYZW(i, b.ph, b.m ? 0.2 : b.am * E.amp, b.m ? 0.5 : b.pl, f.k === 'chimango' ? 0.16 : 0.07);
    }
  }
  for (const k in ESPE) {
    const me = AVE.me[k];
    me.count = n[k];
    me.visible = n[k] > 0;
    me.instanceMatrix.needsUpdate = me.geometry.attributes.iV.needsUpdate = true;
  }
  const L = AVE.pl;
  L.forEach((p, i) => {
    dzQ.setFromEuler(new THREE.Euler(p.g, p.g * 1.4, Math.sin(p.t * 4) * 0.8));
    AVE.pm.setMatrixAt(i, dzM.compose(p.p, dzQ, dzW.setScalar(clamp((p.d - p.t) * 2, 0, 1))));
    AVE.pm.setColorAt(i, dzC.setRGB(...p.c));
  });
  AVE.pm.count = L.length;
  AVE.pm.visible = L.length > 0;
  AVE.pm.instanceMatrix.needsUpdate = AVE.pm.instanceColor.needsUpdate = true;
}
function limpiarAves() {
  AVE.fl.length = AVE.pl.length = 0;
  AVE.t = 0.5;
}
