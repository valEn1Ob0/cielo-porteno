/* ---------- Transito y alumbrado ---------- */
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
    cols = [
      [235, 235, 235],
      [40, 42, 46],
      [150, 152, 156],
      [170, 40, 36],
      [40, 70, 130],
      [16, 16, 18],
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
            : 1.1 + (R() < 0.3 ? 1.6 : 0),
      ],
      i * 4,
    );
    const taxi = R() < 0.2,
      c = taxi ? [14, 14, 14] : cols[(R() * 6) | 0];
    C.set([...c, nv && i % 9 === 0 ? 128 : taxi ? 255 : R() < 0.06 && !nv ? 128 : 0], i * 4);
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
  const wh = [
    [-0.31, 0.46],
    [0.31, 0.46],
    [-0.31, -0.46],
    [0.31, -0.46],
  ].map((q) => {
    const w = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8);
    w.rotateX(Math.PI / 2);
    w.scale(1, 2.2, 1);
    w.translate(q[0], -0.36, q[1]);
    return w;
  });
  const bx = mergeG([body, cab, ...wh]),
    pt = new Float32Array(bx.attributes.position.count);
  for (let i = 0; i < pt.length; i++) pt[i] = i < 24 ? 0 : i < 48 ? 1 : 2;
  bx.setAttribute('aP', new THREE.BufferAttribute(pt, 1));
  G.autoGeo = bx;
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
    'attribute vec4 iA,iB,iC;attribute float aP;uniform float uT;varying vec3 vL;varying vec4 vC;varying float vP;',
    {
      beginnormal_vertex:
        'vec2 dr=normalize(iA.zw-iA.xy);vec3 objectNormal=vec3(normal.x*dr.x-normal.z*dr.y,normal.y,normal.x*dr.y+normal.z*dr.x);',
      begin_vertex: `float bus=step(.4,iC.a)*step(iC.a,.6);float k=fract(iB.y+uT*iB.z);vec2 c=mix(iA.xy,iA.zw,k)+vec2(-dr.y,dr.x)*iB.w;vec2 od=c-vec2(${wx(1381.5).toFixed(2)},${wz(915).toFixed(2)});float ol=length(od);if(ol<27.)c+=od/max(ol,.5)*(27.-ol)*step(iB.x,30.);vec3 sz=vec3(bus>.5?5.6:2.2,bus>.5?1.6:.82,bus>.5?1.25:.95);vec3 q=position;if(bus>.5&&aP<.5&&q.y>0.)q.y=.5;if(bus>.5&&aP>.5&&aP<1.5)q*=.5;vP=aP;q*=sz;vec3 transformed=vec3(c.x+q.x*dr.x-q.z*dr.y,iB.x+q.y+sz.y*.5,c.y+q.x*dr.y+q.z*dr.x);vL=position;vC=iC;`,
    },
    'uniform float uNight,uWet;varying vec3 vL;varying vec4 vC;varying float vP;',
    {
      map_fragment:
        'diffuseColor.rgb=pow(vC.rgb,vec3(2.2));if(vP>1.5)diffuseColor.rgb=vec3(.012);else if(vP>.5&&vL.y<.5&&vC.a<.4||vC.a>.9&&vP>.5&&vL.y<.5)diffuseColor.rgb=vec3(.015,.02,.025);if(vC.a>.9&&vP>.5&&vL.y>.5)diffuseColor.rgb=vec3(.9,.55,.02);if(vC.a>.4&&vC.a<.6)diffuseColor.rgb=mix(vec3(.6,.08,.05),vec3(.85),step(0.,vL.y));',
      emissivemap_fragment:
        'if(vP<.5&&abs(vL.x)>.49&&abs(vL.z)>.22&&vL.y<.02&&vL.y>-.2)totalEmissiveRadiance+=(vL.x>0.?vec3(9.,8.,6.):vec3(5.,.25,.1))*(.05+uNight+uWet*.6);',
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
      (G.carL || (G.carL = [])).push({ a: iA, b: iB, c: iC, cx, cz, R: R2 });
      for (const [src, lo, hi] of [
        [bx, 0, 260],
        [sm, 260, 1900],
      ]) {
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
