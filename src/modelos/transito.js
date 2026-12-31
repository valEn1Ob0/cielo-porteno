/* ---------- Transito y alumbrado ---------- */
const TIPOS = ['auto', 'chico', 'sedan', 'familiar', 'monovolumen', 'furgon', 'camioneta', 'camion', 'colectivo'],
  TIPO_AL = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 6, 7];
/* cerca de la camara, cada auto se dibuja con su modelo; el resto son siluetas simples de una sola pasada por manzana */
const TRN = { m: [], r: 118, r0: 34, cap: 420, l: [] };
const AUTO_POS = `vec2 dr=normalize(iA.zw-iA.xy);`,
  AUTO_OB = `vec2 od=c-vec2(${wx(1381.5).toFixed(2)},${wz(915).toFixed(2)});float ol=length(od);if(ol<27.)c+=od/max(ol,.5)*(27.-ol)*step(iB.x,30.);`;
/* donde esta el auto i de una celda en este momento */
function posAuto(c, i, o) {
  const q = i * 4,
    a = c.a.array,
    b = c.b.array,
    f = b[q + 1] + T * b[q + 2],
    k = f - Math.floor(f),
    dx = a[q + 2] - a[q],
    dz = a[q + 3] - a[q + 1],
    l = Math.hypot(dx, dz) || 1;
  o.fx = dx / l;
  o.fz = dz / l;
  o.x = a[q] + dx * k - o.fz * b[q + 3];
  o.z = a[q + 1] + dz * k + o.fx * b[q + 3];
  o.y = b[q];
  o.v = l * b[q + 2];
  if (o.y < 30) {
    const ox = o.x - wx(1381.5),
      oz = o.z - wz(915),
      d = Math.hypot(ox, oz);
    if (d < 27 && d > 0.5) {
      o.x += (ox / d) * (27 - d);
      o.z += (oz / d) * (27 - d);
    }
  }
  return o;
}
function initTransito() {
  const V = `attribute vec4 iA,iB,iC;varying vec4 vC;varying float vPa;` + VEH_V,
    N =
      AUTO_POS +
      'vec3 fq=vec3(-normal.z,normal.y,normal.x);vec3 objectNormal=vec3(fq.x*dr.x-fq.z*dr.y,fq.y,fq.x*dr.y+fq.z*dr.x);',
    B = `float k=fract(iB.y+uT*iB.z);vec2 c=mix(iA.xy,iA.zw,k)+vec2(-dr.y,dr.x)*iB.w;${AUTO_OB}vec3 q=vec3(-position.z,position.y,position.x)*${AE};vec3 transformed=vec3(c.x+q.x*dr.x-q.z*dr.y,iB.x+q.y,c.y+q.x*dr.y+q.z*dr.x);vC=iC;vPa=iB.z==0.?0.:1.;`,
    m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  m.userData.u = { uVeh: { value: VEH.tx } };
  patch(
    m,
    'autosCerca',
    'uniform float uT;' + V,
    { beginnormal_vertex: N, begin_vertex: B + VEH_V1 },
    'varying vec4 vC;varying float vPa;' + VEH_F,
    {
      map_fragment: VEH_F1('pow(vC.rgb,vec3(2.2))').replace(
        'diffuseColor.rgb=',
        'if(vC.a>.9&&vCl<1.5&&vVl.y>1.02&&mod(floor(k/16.),2.)>.5)c=vec3(.86,.5,.02);c*=mix(.5,1.,smoothstep(.05,.6,vVl.y));diffuseColor.rgb=',
      ),
      roughnessmap_fragment: VEH_R,
      metalnessmap_fragment: VEH_M,
      emissivemap_fragment: VEH_L.replace('*(.03', '*vPa*(.03'),
    },
  );
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  patch(
    dm,
    'autosCercaD',
    'uniform float uT;attribute vec4 iA,iB;',
    { begin_vertex: AUTO_POS + B.replace(/vC=iC;.*$/, '') },
    '',
    {},
  );
  TIPOS.forEach((n, t) => {
    for (const lejos of [0, 1]) {
      const g = new THREE.InstancedBufferGeometry(),
        src = VEH.m[n][lejos ? 'lejos' : 'g'],
        cap = lejos ? TRN.cap : 60,
        at = [new Float32Array(cap * 4), new Float32Array(cap * 4), new Uint8Array(cap * 4)].map((a, i) => {
          const q = new THREE.InstancedBufferAttribute(a, 4, i === 2);
          q.setUsage(THREE.DynamicDrawUsage);
          return q;
        });
      g.index = src.index;
      for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
      ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, at[i]));
      g.instanceCount = 0;
      const me = new THREE.Mesh(g, m);
      me.customDepthMaterial = dm;
      me.frustumCulled = false;
      me.castShadow = me.receiveShadow = true;
      me.userData.prep = 1;
      me.userData.sinReflejo = 1;
      scene.add(me);
      TRN.m.push({ me, at, cap, n: 0, t, lejos });
      /* los de más allá no entran en la cascada de sombra que rodea al avión */
      if (lejos) {
        me.onBeforeShadow = (r, o, c, sc) => {
          if (sc === G.sun2.shadow.camera) g.instanceCount = 0;
        };
        me.onAfterShadow = () => {
          g.instanceCount = me.userData.n;
        };
      }
    }
  });
}
const _ta = {};
function stepTransito() {
  if (TRN.fijo) return;
  const x = camera.position.x,
    z = camera.position.z,
    alto = camera.position.y - Math.max(0, landH(x, z)),
    R = TRN.r * Math.min(1, Q.det),
    r = Math.sqrt(Math.max(0, R * R - alto * alto)), // una esfera alrededor de la cámara: de alto alcanza con los simples
    r0 = TRN.r0 * Q.det;
  U.uAutoC.value.set(x, z, r);
  for (const q of TRN.m) q.n = 0;
  TRN.l.length = 0;
  if (r)
    for (const c of G.carL) {
      if (Math.hypot(c.cx - x, c.cz - z) > c.R + r) continue;
      for (let i = 0; i < c.t.length; i++) {
        if (c.b.array[i * 4] < -50) continue;
        posAuto(c, i, _ta);
        const d = Math.hypot(_ta.x - x, _ta.z - z);
        if (d >= r) continue;
        if (d < 60) TRN.l.push([c, i]);
        let q = TRN.m[c.t[i] * 2 + (d > r0 || alto > 60 ? 1 : 0)];
        if (q.n >= q.cap) q = TRN.m[c.t[i] * 2 + 1];
        if (q.n >= q.cap) continue;
        const o = q.n++ * 4;
        for (let k = 0; k < 4; k++) {
          q.at[0].array[o + k] = c.a.array[i * 4 + k];
          q.at[1].array[o + k] = c.b.array[i * 4 + k];
          q.at[2].array[o + k] = c.c.array[i * 4 + k];
        }
      }
    }
  for (const q of TRN.m) {
    q.me.visible = q.n > 0;
    q.me.geometry.instanceCount = q.me.userData.n = q.n;
    if (q.n)
      for (const a of q.at) {
        a.clearUpdateRanges ? (a.clearUpdateRanges(), a.addUpdateRange(0, q.n * 4)) : (a.updateRange.count = q.n * 4);
        a.needsUpdate = true;
      }
  }
}
function makeTraffic(M) {
  const r = b64u16(M.roads),
    segs = [],
    R = rng(4);
  for (let i = 0; i < r.length;) {
    const n = r[i++];
    for (let k = 0; k < n; k++) {
      if (k) {
        const a = [wx(r[i - 2] / 20), wz(r[i - 1] / 20)],
          b = [wx(r[i] / 20), wz(r[i + 1] / 20)],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L > 30) segs.push([a[0], a[1], b[0], b[1], L, 0]);
      }
      i += 2;
    }
  }
  CITY.calles = segs.slice();
  for (const h of CITY.hwy)
    for (let i = 8; i < h.length - 18; i += 5) {
      const a = h[i],
        b = h[i + 5],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push([a[0], a[1], b[0], b[1], L, 7.1], [a[0], a[1], b[0], b[1], L, 7.1]);
    }
  const nine = catmull(NINE, 60),
    ns = [];
  for (let i = 0; i < nine.length - 1; i++) {
    const a = nine[i],
      b = nine[i + 1];
    ns.push([a[0], a[1], b[0], b[1], Math.hypot(b[0] - a[0], b[1] - a[1])]);
  }
  const n = 11000,
    A = new Float32Array(n * 4),
    B = new Float32Array(n * 4),
    C = new Uint8Array(n * 4),
    TP = new Uint8Array(n),
    /* colores que se ven en la calle: mucho blanco, gris y negro */
    cols = [
      [232, 233, 232],
      [232, 233, 232],
      [168, 171, 175],
      [112, 116, 121],
      [40, 42, 46],
      [16, 17, 19],
      [140, 24, 24],
      [28, 58, 116],
      [66, 92, 82],
      [176, 160, 132],
    ],
    /* lineas de colectivo */
    lin = [
      [188, 30, 28],
      [24, 74, 150],
      [22, 112, 66],
      [226, 160, 24],
      [66, 150, 200],
      [120, 34, 70],
    ];
  for (let i = 0; i < n; i++) {
    const nv = i < 620,
      s = nv ? ns[i % ns.length] : segs[(Math.pow(R(), 1.25) * segs.length) | 0],
      f = R() < 0.5;
    s[5] = s[5] || 0;
    const h = (landH(s[0], s[1]) + landH(s[2], s[3])) / 2 + s[5] + 0.1;
    A.set(f ? [s[0], s[1], s[2], s[3]] : [s[2], s[3], s[0], s[1]], i * 4);
    B.set(
      [
        h,
        R(),
        ((s[5] ? 11 : 5.5) * (0.8 + R() * 0.5)) / s[4],
        nv
          ? i % 9 === 0
            ? 2.9
            : 10.15 + ((R() * 5) | 0) * 2.9
          : s[5]
            ? 1.6 + ((R() * 3) | 0) * 2.6
            : 0.85 + (R() < 0.3 ? 1.5 : 0),
      ],
      i * 4,
    );
    const taxi = R() < 0.2,
      k = R(),
      bus = nv ? i % 9 === 0 : !taxi && R() < 0.06,
      c = bus ? lin[(R() * 6) | 0] : taxi ? [14, 14, 14] : cols[(k * k * 3 + R() * 7) | 0];
    TP[i] = bus ? 8 : taxi ? (R() < 0.7 ? 2 : 0) : TIPO_AL[(R() * TIPO_AL.length) | 0];
    C.set([...c, bus ? 128 : taxi ? 255 : 0], i * 4);
  }
  /* uno de cada cuatro esta estacionado: en fila contra el cordon, lejos de las esquinas y con las luces apagadas */
  for (let i = 620; i < n; i++) {
    if (R() > 0.1 || segs[0] === undefined) continue;
    const s = segs[(Math.pow(R(), 1.25) * segs.length) | 0],
      dx = (s[2] - s[0]) / s[4],
      dz = (s[3] - s[1]) / s[4],
      borde = (d) => {
        for (let w = 3.6; w < 6.6; w += 0.15) if (manzanaEn(s[0] + dx * d - dz * w, s[1] + dz * d + dx * w)) return w;
        return 0;
      };
    let d = 9 + R() * 12;
    for (let k = 0; k < 4 && i < n && !s[5]; k++, d += 3.1 + R() * 2.4) {
      if (d > s[4] - 9) break;
      const w = borde(d);
      if (w < 3.7 || Math.abs(borde(d + 1.4) - w) > 0.5 || TP[i] === 8 || B[i * 4 + 3] > 4) continue;
      A.set([s[0], s[1], s[2], s[3]], i * 4);
      B.set([(landH(s[0], s[1]) + landH(s[2], s[3])) / 2 + 0.1, d / s[4], 0, w - 0.62], i * 4);
      i++;
    }
  }
  const body = new THREE.BoxGeometry(1, 0.5, 1);
  body.translate(0, -0.18, 0);
  const cab = new THREE.BoxGeometry(0.58, 0.5, 0.86);
  {
    const p = cab.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * 0.62);
        p.setZ(i, p.getZ(i) * 0.84);
      }
    cab.computeVertexNormals();
  }
  cab.translate(-0.06, 0.29, 0);
  const sm = mergeG([body.clone(), cab.clone()]);
  sm.setAttribute(
    'aP',
    new THREE.BufferAttribute(
      new Float32Array(48).fill(0).map((_, i) => (i < 24 ? 0 : 1)),
      1,
    ),
  );
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.3 });
  patch(
    m,
    'cars',
    'attribute vec4 iA,iB,iC;attribute float aP;uniform float uT;varying vec3 vL;varying vec4 vC;varying float vP;uniform vec3 uAutoC;',
    {
      beginnormal_vertex:
        'vec2 dr=normalize(iA.zw-iA.xy);vec3 objectNormal=vec3(normal.x*dr.x-normal.z*dr.y,normal.y,normal.x*dr.y+normal.z*dr.x);',
      begin_vertex: `float bus=step(.4,iC.a)*step(iC.a,.6);float k=fract(iB.y+uT*iB.z);vec2 c=mix(iA.xy,iA.zw,k)+vec2(-dr.y,dr.x)*iB.w;vec2 od=c-vec2(${wx(1381.5).toFixed(2)},${wz(915).toFixed(2)});float ol=length(od);if(ol<27.)c+=od/max(ol,.5)*(27.-ol)*step(iB.x,30.);if(distance(c,uAutoC.xy)<uAutoC.z)c+=1e6;vec3 sz=vec3(bus>.5?5.6:2.2,bus>.5?1.6:.82,bus>.5?1.25:.95);vec3 q=position;if(bus>.5&&aP<.5&&q.y>0.)q.y=.5;if(bus>.5&&aP>.5&&aP<1.5)q*=.5;vP=aP<.5&&iB.z==0.?-1.:aP;q*=sz;vec3 transformed=vec3(c.x+q.x*dr.x-q.z*dr.y,iB.x+q.y+sz.y*.5,c.y+q.x*dr.y+q.z*dr.x);vL=position;vC=iC;`,
    },
    'uniform float uNight,uWet;varying vec3 vL;varying vec4 vC;varying float vP;',
    {
      map_fragment:
        'diffuseColor.rgb=pow(vC.rgb,vec3(2.2));if(vP>1.5)diffuseColor.rgb=vec3(.012);else if(vP>.5&&vL.y<.5&&vC.a<.4||vC.a>.9&&vP>.5&&vL.y<.5)diffuseColor.rgb=vec3(.015,.02,.025);if(vC.a>.9&&vP>.5&&vL.y>.5)diffuseColor.rgb=vec3(.9,.55,.02);if(vC.a>.4&&vC.a<.6)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),step(.25,vL.y));',
      emissivemap_fragment:
        'if(vP<.5&&vP>-.5&&abs(vL.x)>.49&&abs(vL.z)>.22&&vL.y<.02&&vL.y>-.2)totalEmissiveRadiance+=(vL.x>0.?vec3(9.,8.,6.):vec3(5.,.25,.1))*(.05+uNight+uWet*.6);',
    },
  );
  {
    const by = new Map();
    for (let i = 0; i < n; i++) {
      const x = (A[i * 4] + A[i * 4 + 2]) / 2,
        z = (A[i * 4 + 1] + A[i * 4 + 3]) / 2,
        k = Math.floor(x / 768) + ',' + Math.floor(z / 768);
      (by.get(k) || by.set(k, []).get(k)).push(i);
    }
    for (const [k, L] of by) {
      const [ci, cj] = k.split(',').map(Number),
        cx = (ci + 0.5) * 768,
        cz = (cj + 0.5) * 768,
        a = new Float32Array(L.length * 4),
        b = new Float32Array(L.length * 4),
        c = new Uint8Array(L.length * 4);
      let R2 = 540;
      L.forEach((i, j) => {
        for (let q = 0; q < 4; q++) {
          a[j * 4 + q] = A[i * 4 + q];
          b[j * 4 + q] = B[i * 4 + q];
          c[j * 4 + q] = C[i * 4 + q];
        }
        R2 = Math.max(
          R2,
          Math.hypot(a[j * 4] - cx, a[j * 4 + 1] - cz),
          Math.hypot(a[j * 4 + 2] - cx, a[j * 4 + 3] - cz),
        );
      });
      const iA = new THREE.InstancedBufferAttribute(a, 4),
        iB = new THREE.InstancedBufferAttribute(b, 4),
        iC = new THREE.InstancedBufferAttribute(c, 4, true);
      (G.carL || (G.carL = [])).push({ a: iA, b: iB, c: iC, cx, cz, R: R2, t: Uint8Array.from(L, (i) => TP[i]) });
      for (const [src, lo, hi] of [[sm, 0, 1900]]) {
        const g = new THREE.InstancedBufferGeometry();
        g.index = src.index;
        for (const q of ['position', 'normal', 'aP']) g.setAttribute(q, src.attributes[q]);
        g.setAttribute('iA', iA);
        g.setAttribute('iB', iB);
        g.setAttribute('iC', iC);
        g.instanceCount = L.length;
        g.boundingSphere = new THREE.Sphere(V3(cx, 15, cz), R2 + 30);
        const me = new THREE.Mesh(g, m);
        me.visible = false;
        scene.add(me);
        CELLS.push({ me, cx, cz, r: 500, lo, hi });
      }
    }
  }
  initTransito();
  /* faroles */ const q = [];
  for (const s of segs)
    for (let t = 6; t < s[4]; t += 22) {
      const x = lerp(s[0], s[2], t / s[4]),
        z = lerp(s[1], s[3], t / s[4]),
        dx = (s[2] - s[0]) / s[4],
        dz = (s[3] - s[1]) / s[4];
      for (const w of [-1, 1]) q.push(x - dz * 3.6 * w, landH(x, z) + 4.2 + s[5], z + dx * 3.6 * w);
      if (q.length > 330000) break;
    }
  for (let t = 0; t <= RWY.len; t += 18)
    for (const w of [-23.5, 23.5])
      q.push(RWY.ax + RWY.dx * t - RWY.dz * w, RWY.y + 0.7, RWY.az + RWY.dz * t + RWY.dx * w);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  const lm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
    uniforms: U,
    vertexShader:
      'uniform float uNight;varying float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float s=2300./max(-m.z,1.);gl_PointSize=clamp(s,1.6,9.);k=clamp(s*.6,.14,1.1);k*=smoothstep(.12,.6,uNight);gl_Position=uNight>.12?projectionMatrix*m:vec4(2.);}',
    fragmentShader:
      'varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(2.5,1.85,1.08)*pow(max(1.-r,0.),1.5)*k,0.);}',
  });
  G.lamps = new THREE.Points(lg, lm);
  G.lamps.frustumCulled = false;
  scene.add(G.lamps);
}
