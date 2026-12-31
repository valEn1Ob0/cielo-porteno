/* --- Mapa de espuma ---
   Una textura vista desde arriba, centrada en la camara, donde cada barco, lancha y avion que roza el agua pinta su estela.
   Se arma de cero en cada cuadro con el recorrido reciente, asi en la repeticion tambien sale bien.
   r = espuma, g = agua alisada por el paso del casco. El rio la lee y le suma el detalle fino. */
const ESM = { n: 0, max: 420, rt: null, me: null, sc: null, u: new THREE.Vector4(0, 0, 0, 0), lado: 0 };
function initEspuma() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  /* a: centro (x, z) y hacia donde va (x, z). b: medio ancho atras y adelante, medio largo, fuerza. c: edad 0 a 1, tipo */
  for (const [k, n] of [
    ['a', 4],
    ['b', 4],
    ['c', 2],
  ])
    g.setAttribute(
      k,
      new THREE.InstancedBufferAttribute(new Float32Array(ESM.max * n), n).setUsage(THREE.DynamicDrawUsage),
    );
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uE: { value: ESM.u } },
    vertexShader:
      'attribute vec4 a,b;attribute vec2 c;uniform vec4 uE;varying vec2 v;varying vec3 k;void main(){v=vec2(position.x,position.y);k=vec3(b.w,c);float w=mix(b.x,b.y,position.y*.5+.5);vec2 p=a.xy+a.zw*position.y*b.z+vec2(-a.w,a.z)*position.x*w;gl_Position=vec4((p-uE.xy)*uE.z*2.,0.,1.);}',
    fragmentShader:
      'varying vec2 v;varying vec3 k;void main(){float y=abs(v.x),e=k.y,q=1.-e;float medio=smoothstep(mix(.42,.2,e),.0,y)*sqrt(q),brazo=smoothstep(.17,.0,abs(y-.84))*q;float f=k.z<.5?max(medio,brazo*.9):smoothstep(1.,.2,y)*q;gl_FragColor=vec4(f*k.x,smoothstep(.95,.5,y)*q*k.x,0.,1.);}',
  });
  ESM.me = new THREE.Mesh(g, m);
  ESM.me.frustumCulled = false;
  ESM.sc = new THREE.Scene();
  ESM.sc.add(ESM.me);
  ESM.rt = new THREE.WebGLRenderTarget(768, 768, { ...HF, type: THREE.UnsignedByteType });
}
/* un tramo de estela entre dos puntos: w0 y w1 son los medios anchos en cada punta */
function tramo(x0, z0, x1, z1, w0, w1, fuerza, edad, tipo) {
  const dx = x1 - x0,
    dz = z1 - z0,
    l = Math.hypot(dx, dz);
  if (l < 0.05 || ESM.n >= ESM.max || fuerza < 0.02) return;
  const g = ESM.me.geometry.attributes,
    i = ESM.n++;
  g.a.setXYZW(i, (x0 + x1) / 2, (z0 + z1) / 2, dx / l, dz / l);
  g.b.setXYZW(i, w0, w1, l / 2 + 0.4, fuerza);
  g.c.setXY(i, edad, tipo);
}
/* estela de algo que se grabo mientras se movia: se recorre su camino hacia atras */
function estelaDe(r, dura, w, abre, fuerza, tipo, techo) {
  const k = r.k,
    n = r.n;
  let hi = k.length / n - 1,
    lo = 0;
  if (hi < 1 || k[hi * n] < T - dura) return;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    k[m * n] <= T + 0.001 ? (lo = m) : (hi = m - 1);
  }
  let a = lo * n;
  for (let i = lo - 9; i >= 0; i -= 9) {
    const b = i * n,
      e = T - k[b];
    if (e > dura) break;
    if (k[a + 8] && k[b + 8]) {
      const y = Math.max(k[a + 2], k[b + 2]),
        f = techo ? clamp(1.25 - y / techo, 0, 1) : 1;
      if (f > 0.02 && coastDist(k[b + 1], k[b + 3]) < 0)
        tramo(k[b + 1], k[b + 3], k[a + 1], k[a + 3], w + e * abre, w + (T - k[a]) * abre, fuerza * f, e / dura, tipo);
    }
    a = b;
  }
}
const _ba = V3(0, 0, 0),
  _bb = V3(0, 0, 0);
function stepEspuma() {
  const c = camera.position,
    u = ESM.u,
    uw = G.water.material.uniforms;
  uw.uEsT.value = ESM.rt.texture;
  ESM.n = 0;
  if (c.y > 2600) {
    u.w = 0;
    return;
  }
  /* de lejos cubre mas rio con menos detalle; se cambia de a saltos para que no tiemble */
  const L = c.y < 110 ? 1300 : c.y < 420 ? 2600 : 5200,
    p = L / ESM.rt.width;
  camera.getWorldDirection(_ba).setY(0);
  if (_ba.lengthSq() > 1e-6) _ba.normalize();
  u.set(Math.round((c.x + _ba.x * L * 0.3) / p) * p, Math.round((c.z + _ba.z * L * 0.3) / p) * p, 1 / L, 1);
  for (const s of SHIPS) {
    const N = 22,
      dura = (s.L * 3.4) / s.sp;
    barcoEn(s, T, _ba);
    /* la espuma nace en la proa y corre por los costados */
    let x = _ba.x + _ba.fx * s.L * 0.47,
      z = _ba.z + _ba.fz * s.L * 0.47;
    if (Math.abs(x - u.x) > L * 0.5 + s.L * 4 || Math.abs(z - u.y) > L * 0.5 + s.L * 4) continue;
    for (let i = 1; i <= N; i++) {
      const e = i / N;
      barcoEn(s, T - e * dura, _bb);
      const x1 = _bb.x + _bb.fx * s.L * 0.47,
        z1 = _bb.z + _bb.fz * s.L * 0.47,
        w = s.L * 0.075,
        k = s.L * 0.42;
      tramo(x1, z1, x, z, w + k * e, w + k * (e - 1 / N), Math.min(1, 0.82 + s.sp * 0.008), e, 0);
      x = x1;
      z = z1;
    }
  }
  for (const r of REC.tr.values()) {
    if (r.kind === 'gt') estelaDe(r, 9, 2.6, 1.5, 0.95, 0, 0);
    else if (r.kind === 'yo' || r.kind === 'e' || r.kind === 'w') estelaDe(r, 5, 2.2, 2.4, 0.8, 1, 13);
  }
  const g = ESM.me.geometry;
  g.instanceCount = ESM.n;
  u.w = ESM.n ? 1 : 0;
  if (!ESM.n) return;
  for (const k of ['a', 'b', 'c']) {
    const at = g.attributes[k];
    at.clearUpdateRanges();
    at.addUpdateRange(0, ESM.n * at.itemSize);
    at.needsUpdate = true;
  }
  R3.setRenderTarget(ESM.rt);
  R3.setClearColor(0, 0);
  R3.clear();
  R3.render(ESM.sc, fsCam);
}
