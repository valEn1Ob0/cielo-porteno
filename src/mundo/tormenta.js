/* ---------- Tormenta ---------- */
let boltT = 4;
function buildStorm() {
  const n = 5200,
    A = new Float32Array(n * 3),
    R = rng(8);
  for (let i = 0; i < A.length; i++) A[i] = R();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(A, 3));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...U,
      uRv: { value: V3(0, -60, 0) },
      tDepth: FX.mat ? FX.mat.uniforms.tDepth : { value: null },
      uRes: FX.mat ? FX.mat.uniforms.uRes : { value: new THREE.Vector2(1, 1) },
      uIPz: FX.mat ? FX.mat.uniforms.uIPz : { value: new THREE.Vector2(1, 1) },
    },
    vertexShader:
      'attribute vec3 iS;uniform vec3 uCam,uRv;uniform float uT;varying float vA,vZ;void main(){vec3 B=vec3(56.);vec3 p=mod(iS*B+vec3(6.,-58.,3.)*uT-uCam,B)-B*.5;vec3 r=uRv*.016;float L=length(r);r*=clamp(L,.5,3.4)/max(L,.001);vec3 s=normalize(cross(r,p)+1e-4);float d=length(p);vec3 w=uCam+p+r*(position.y-.5)*(.55+.75*iS.x)+s*position.x*(.0035+d*.0007)*(.6+.8*iS.y);vec4 m=viewMatrix*vec4(w,1.);vZ=-m.z;vA=smoothstep(28.,12.,d)*smoothstep(1.5,5.,d);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform vec3 uAmb;uniform float uFlash;uniform sampler2D tDepth;uniform vec2 uRes,uIPz;varying float vA,vZ;void main(){float z=texture2D(tDepth,gl_FragCoord.xy/uRes).r;float s=uIPz.y/((z*2.-1.)+uIPz.x);if(s<vZ)discard;gl_FragColor=vec4(uAmb*1.5+vec3(uFlash*.8),vA*.42);}',
  });
  G.rain = new THREE.Mesh(g, m);
  G.rain.frustumCulled = false;
  G.rain.visible = false;
  if (!FX.sc) FX.sc = new THREE.Scene();
  FX.sc.add(G.rain);
  G.bolt = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(46, 52, 72), side: THREE.DoubleSide }),
  );
  G.bolt.frustumCulled = false;
  G.bolt.visible = false;
  scene.add(G.bolt);
}
function strike() {
  /* mientras la tormenta se acerca, los rayos caen lejos, del lado de donde viene */
  const lejos_ = WX.fr && WX.ts > 0.5 && WX.st < 0.6,
    a = lejos_ ? WX.fr.a + Math.PI + rnd(0.6) : Math.atan2(f_.x, -f_.z) + (Math.random() - 0.5) * 1.8,
    d = lejos_ ? 3200 + Math.random() * 1800 : 900 + Math.random() * 2600,
    x = P.pos.x + Math.sin(a) * d,
    z = P.pos.z - Math.cos(a) * d,
    y0 = 1250,
    y1 = groundH(x, z);
  U.uFlP.value.set(x, 1350, z);
  const v = [],
    ix = [],
    side = V3()
      .crossVectors(t1.set(x - P.pos.x, 0, z - P.pos.z).normalize(), AXU)
      .clone();
  const br = (p, h, n, w) => {
    let q = p.clone();
    for (let i = 0; i < n; i++) {
      const r = q
        .clone()
        .add(V3((Math.random() - 0.5) * h * 0.9, -h * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * h * 0.9));
      if (r.y < y1) r.y = y1;
      const o = v.length / 3;
      for (const [k, s] of [
        [q, -w],
        [q, w],
        [r, -w * 0.85],
        [r, w * 0.85],
      ])
        v.push(k.x + side.x * s, k.y, k.z + side.z * s);
      ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      if (w > 1.2 && Math.random() < 0.22) br(r, h * 0.8, (4 + Math.random() * 6) | 0, w * 0.45);
      q = r;
      if (q.y <= y1) break;
    }
  };
  br(V3(x + (Math.random() - 0.5) * 200, y0, z), 26, 80, 1.1 + d * 0.0005);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  G.bolt.geometry.dispose();
  G.bolt.geometry = g;
  G.bolt.visible = true;
  G.boltT = 0.26;
  G.fl0 = 1;
  ev('trueno', V3(x, 500, z));
}
function stepStorm(dt) {
  const on = U.uStorm.value > 0.5,
    ll = WX.ll;
  if (G.rain) {
    G.rain.visible = ll > 0.03 && camera.position.y < 1500;
    /* llovizna al empezar y al terminar, aguacero en el medio */
    G.rain.geometry.instanceCount = Math.ceil(5200 * clamp(ll * 1.1, 0.02, 1));
    G.rain.material.uniforms.uRv.value
      .set(Math.sin(WX.wd) * WX.wv * 0.55, -58, -Math.cos(WX.wd) * WX.wv * 0.55)
      .sub(state === 'fly' && !P.dead && P.cam !== 2 ? P.vel : t1.set(0, 0, 0));
  }
  G.boltT = (G.boltT || 0) - dt;
  if (G.boltT <= 0) G.bolt.visible = false;
  G.fl0 = Math.max(0, (G.fl0 || 0) - dt * 2.6);
  U.uFlash.value = G.fl0 > 0 ? Math.pow(G.fl0, 1.5) * (0.55 + 0.45 * Math.sin(T * 70)) : 0;
  if (on || (WX.fr && WX.ts > 0.5)) {
    boltT -= dt;
    if (boltT <= 0) {
      boltT = 2.5 + Math.random() * 7;
      strike();
    }
  }
  matOut.uniforms.uDrop.value = damp(
    matOut.uniforms.uDrop.value,
    Math.max(
      camera.position.y < 1500 ? ll * (P.cam === 1 && state === 'fly' && !P.dead ? 0.55 : 0.22) : 0,
      Math.min(0.8, LENTE.t),
    ),
    LENTE.t > 0 ? 9 : 2,
    dt,
  );
}
/* aire caliente detras de las toberas */
function stepHeat() {
  const o = matOut.uniforms;
  if (P.dead || !G.pj.grp.visible) {
    o.uHeatK.value = 0;
    return;
  }
  /* la camara ya se movio pero todavia no se dibujo: sin esto el aire caliente sale corrido, encima del avion */
  camera.updateMatrixWorld();
  const a = t1.set(0, 0, 6).applyQuaternion(P.q).add(P.pos).project(camera),
    ax = a.x,
    ay = a.y,
    az = a.z,
    b = t2.set(0, 0, 21).applyQuaternion(P.q).add(P.pos),
    d = b.clone().sub(camera.position).dot(camera.getWorldDirection(t3));
  if (d < 1 || az > 1) {
    b.set(0, 0, 13).applyQuaternion(P.q).add(P.pos);
    if (b.clone().sub(camera.position).dot(t3) < 1) {
      o.uHeatK.value = 0;
      return;
    }
  }
  b.project(camera);
  o.uHeat.value.set(
    ax * 0.5 + 0.5,
    ay * 0.5 + 0.5,
    clamp(b.x * 0.5 + 0.5, -0.6, 1.6),
    clamp(b.y * 0.5 + 0.5, -0.6, 1.6),
  );
  o.uHeatK.value = 0.25 + P.pow * 0.35 + P.ab * 0.5;
}
