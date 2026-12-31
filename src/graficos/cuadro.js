/* --- Calidad y objetivos de render --- */
const QUAL = {
  baja: {
    s: 0.7,
    cl: 3,
    st: 26,
    sh: 1024,
    far: 3000,
    prism: 240,
    mb: 0,
    tree: 650,
    tsh: 0,
    ao: 0,
    shf: 0,
    ssr: 0,
    card: 60,
    det: 0.4,
    shn: 3,
    fog: 0,
    fgs: 4,
    esp: 0,
    esd: 0,
    est: 0,
    pen: 0,
    fmin: 1,
  },
  media: {
    s: 0.85,
    cl: 2.5,
    st: 36,
    sh: 2048,
    far: 4200,
    prism: 650,
    mb: 1,
    tree: 1200,
    tsh: 400,
    ao: 1,
    shf: 1,
    ssr: 0,
    card: 220,
    det: 0.7,
    shn: 2,
    fog: 12,
    fgs: 4,
    esp: 0,
    esd: 0,
    est: 0,
    pen: 0,
    fmin: 0.3,
  },
  alta: {
    s: 1,
    cl: 2,
    st: 44,
    sh: 3072,
    far: 6000,
    prism: 2000,
    mb: 1,
    tree: 2400,
    tsh: 700,
    ao: 1,
    shf: 1,
    ssr: 1,
    card: 480,
    det: 1.1,
    shn: 2,
    fog: 18,
    fgs: 4,
    esp: 0.4,
    esd: 2600,
    est: 0,
    pen: 1,
    fmin: 0.004,
  },
  ultra: {
    s: 1,
    cl: 2,
    st: 60,
    sh: 4096,
    far: 10000,
    prism: 4200,
    mb: 1,
    tree: 3600,
    tsh: 900,
    ao: 1,
    shf: 1,
    ssr: 1,
    card: 900,
    det: 1.9,
    shn: 1,
    fog: 26,
    fgs: 2,
    esp: 0.5,
    esd: 4200,
    est: 800,
    pen: 1,
    fmin: 0.004,
  },
};
let Q = QUAL.alta,
  dynS = 1;
const RT = { b: [] };
function resize() {
  const w0 = innerWidth,
    h0 = innerHeight,
    pr = SNAP || Math.min(devicePixelRatio || 1, 1.5);
  R3.setPixelRatio(1);
  R3.setSize(Math.round(w0 * pr), Math.round(h0 * pr), false);
  const qs = SNAP ? 1 : Q.s * dynS,
    w = Math.max(64, Math.round(w0 * pr * qs)),
    h = Math.max(64, Math.round(h0 * pr * qs));
  camera.aspect = w0 / h0;
  camera.updateProjectionMatrix();
  if (RT.w === w && RT.h === h && RT.q === Q) return;
  RT.w = w;
  RT.h = h;
  RT.q = Q;
  ['sc', 'hdr', 'mb', 'ldr', 'c0', 'h0', 'h1', 'ao', 'shf', 't0', 't1', 'nie', 'esp'].forEach(
    (k) => RT[k] && RT[k].dispose(),
  );
  RT.b.forEach((r) => r.dispose());
  const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  dt.format = THREE.DepthFormat;
  dt.minFilter = dt.magFilter = THREE.NearestFilter;
  RT.sc = new THREE.WebGLRenderTarget(w, h, { ...HF, depthBuffer: true, depthTexture: dt });
  RT.hdr = new THREE.WebGLRenderTarget(w, h, HF);
  RT.mb = new THREE.WebGLRenderTarget(w, h, HF);
  RT.ldr = new THREE.WebGLRenderTarget(w, h, { ...HF, type: THREE.UnsignedByteType });
  RT.t0 = new THREE.WebGLRenderTarget(w, h, HF);
  RT.t1 = new THREE.WebGLRenderTarget(w, h, HF);
  RT.ao = new THREE.WebGLRenderTarget(Math.max(32, w >> 1), Math.max(32, h >> 1), {
    ...HF,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  RT.shf = new THREE.WebGLRenderTarget(Math.max(24, w >> 2), Math.max(24, h >> 2), HF);
  RT.nie = new THREE.WebGLRenderTarget(Math.max(24, (w / Q.fgs) | 0), Math.max(24, (h / Q.fgs) | 0), HF);
  const es = Q.esp || 0.1;
  RT.esp = new THREE.WebGLRenderTarget(Math.max(24, (w * es) | 0), Math.max(24, (h * es) | 0), {
    ...HF,
    depthBuffer: true,
  });
  G.trst = 1;
  const cw = Math.max(32, Math.round(w / Q.cl)),
    ch = Math.max(32, Math.round(h / Q.cl));
  RT.c0 = new THREE.WebGLRenderTarget(cw, ch, HF);
  RT.h0 = new THREE.WebGLRenderTarget(cw, ch, HF);
  RT.h1 = new THREE.WebGLRenderTarget(cw, ch, HF);
  RT.b = [];
  let a = w >> 1,
    b = h >> 1;
  for (let i = 0; i < 6 && a > 4 && b > 4; i++) {
    RT.b.push(new THREE.WebGLRenderTarget(a, b, HF));
    a >>= 1;
    b >>= 1;
  }
  G.rst = 1;
  if (G.sun && G.sun.shadow.mapSize.x !== Q.sh) {
    G.sun.shadow.mapSize.set(Q.sh, Q.sh);
    if (G.sun.shadow.map) {
      G.sun.shadow.map.dispose();
      G.sun.shadow.map = null;
    }
  }
}
const _m = new THREE.Matrix4(),
  _pvp = new THREE.Matrix4(),
  _pj = new THREE.Matrix4();
let havePrev = false,
  frameN = 0;
const OPT = { mb: true, bloom: true, clouds: true, niebla: true };
const HAL = (() => {
  const f = (i, b) => {
    let r = 0,
      k = 1;
    while (i > 0) {
      k /= b;
      r += k * (i % b);
      i = (i / b) | 0;
    }
    return r - 0.5;
  };
  return Array.from({ length: 16 }, (_, i) => [f(i + 1, 2), f(i + 1, 3)]);
})();
const CELLS = []; // objetos repartidos en celdas: {me, cx, cz, r, lo, hi}
function lod() {
  const px = camera.position.x,
    pz = camera.position.z,
    py = camera.position.y,
    far = Q.far;
  for (const b of G.bld) {
    const d = Math.max(0, Math.hypot(b.cx - px, b.cz - pz) - CH * 0.7),
      sim = d > Q.prism && b.pr;
    b.me.visible = d < far * 1.8;
    const n = sim ? b.c.tall * (d > far ? 0.6 : 1) : b.c.n;
    b.me.geometry.instanceCount = Math.max(1, n | 0);
    if (b.pr) b.pr.visible = sim && d < far * 2.4;
    const cs = Math.hypot(b.cx - U.uShC.value.x, b.cz - U.uShC.value.z) < 1400;
    b.me.castShadow = cs;
    if (b.pr) b.pr.castShadow = cs;
  }
  for (const t of G.tree) {
    const d = Math.max(0, Math.hypot(t.cx - px, t.cz - pz, Math.max(0, py - 40)) - 150),
      near = d < Q.card;
    t.cd.visible = near;
    t.me.visible = !near && d < Q.tree;
    t.me.geometry.instanceCount = Math.max(1, (t.n * clamp(1.35 - d / Q.tree, 0.15, 1)) | 0);
    t.me.castShadow = t.cd.castShadow = d < Q.tsh;
  }
  for (const c of CELLS) {
    const d = Math.max(0, Math.hypot(c.cx - px, c.cz - pz, py) - c.r) / Q.det;
    c.me.visible = d >= c.lo && d < c.hi;
  }
  stepTransito();
}
function renderFrame(dt, nearMask) {
  frameN++;
  U.uCalle.value =
    clamp(1.2 - (camera.position.y - Math.max(0, groundH(camera.position.x, camera.position.z))) / 16, 0, 1) *
    (AP.on || P.ej ? 1 : 0);
  U.uFrm.value = frameN % 64;
  camera.updateMatrixWorld();
  U.uCam.value.copy(camera.position);
  G.water.material.uniforms.uCc.value.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  lod();
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const corte = !havePrev;
  if (corte) {
    _pvp.copy(_m);
    havePrev = true;
    G.trst = 1;
  }
  /* desplazamiento subpixel para el antialiasing temporal */ _pj.copy(camera.projectionMatrix);
  const J = HAL[frameN % 16];
  camera.projectionMatrix.elements[8] += (J[0] * 2) / RT.w;
  camera.projectionMatrix.elements[9] += (J[1] * 2) / RT.h;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const c = matCloud.uniforms,
    E4 = camera.projectionMatrix.elements;
  c.uIP.value.copy(camera.projectionMatrixInverse);
  c.uCW.value.setFromMatrix4(camera.matrixWorld);
  G.sun.shadow.radius = frameN % 64;
  /* la sombra de la ciudad casi no cambia de un cuadro a otro: se rehace cada Q.shn, o enseguida si cambio la vista */
  const sl = U.uShC.value.distanceToSquared(G.shU) > 3600;
  if (frameN % Q.shn === 0 || sl || corte || !G.sun.shadow.map) {
    G.sun.shadow.needsUpdate = true;
    G.shU.copy(U.uShC.value);
  }
  G.sun2.shadow.radius = Q.pen; // le avisa a los materiales si calculan la penumbra
  if (G.pre) G.pre();
  R3.setRenderTarget(RT.sc);
  R3.setClearColor(0, 0);
  R3.clear();
  R3.render(scene, camera);
  const D = RT.sc.depthTexture;
  ESP.on = !!Q.esp && hayRio();
  if (ESP.on) dibujarEspejo();
  let cloudTex = G.blankCloud;
  if (OPT.clouds) {
    c.tDepth.value = D;
    c.uFr.value = frameN % 64;
    c.uSt.value = Q.st;
    blit(matCloud, RT.c0);
    const r = matCRes.uniforms;
    r.tCur.value = RT.c0.texture;
    r.tHist.value = RT.h0.texture;
    r.uPVP.value.copy(_pvp);
    r.uPx.value.set(1 / RT.c0.width, 1 / RT.c0.height);
    r.uRst.value = G.rst;
    blit(matCRes, RT.h1);
    const t = RT.h0;
    RT.h0 = RT.h1;
    RT.h1 = t;
    cloudTex = RT.h0.texture;
    G.rst = 0;
  }
  if (Q.ao) {
    const a = matAO.uniforms;
    a.tDepth.value = D;
    a.uPx.value.set(1 / RT.w, 1 / RT.h);
    a.uPr.value.set(E4[0] * 0.5, E4[5] * 0.5);
    blit(matAO, RT.ao);
  }
  const shafts = Q.shf && OPT.clouds && U.uNight.value < 0.3;
  if (shafts) {
    matShaft.uniforms.tDepth.value = D;
    blit(matShaft, RT.shf);
  }
  const nie = Q.fog && U.uMist.value > Q.fmin;
  if (nie) {
    matNiebla.uniforms.tDepth.value = D;
    matNiebla.uniforms.uPas.value = Q.fog;
    blit(matNiebla, RT.nie);
  }
  const k = matComp.uniforms;
  k.uNie.value = nie ? 1 : 0;
  k.tNie.value = RT.nie.texture;
  k.uNPx.value.set(1 / RT.nie.width, 1 / RT.nie.height);
  k.uEsp.value = ESP.on ? 1 : 0;
  k.tEsp.value = RT.esp.texture;
  if (ESP.on) k.uVE.value.copy(ESP.vp);
  U.uCloudOn.value = OPT.clouds ? 1 : 0;
  k.tCol.value = RT.sc.texture;
  k.tDepth.value = D;
  k.tCloud.value = cloudTex;
  k.tAO.value = RT.ao.texture;
  k.uAPx.value.set(1 / RT.ao.width, 1 / RT.ao.height);
  k.tShaft.value = RT.shf.texture;
  k.uAOon.value = Q.ao;
  k.uShOn.value = shafts ? 1 : 0;
  k.uSSR.value = Q.ssr;
  k.uPV.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  k.uIPz.value.set(E4[10], E4[14]);
  blit(matComp, RT.hdr);
  if ((FX.on && FX.live > 0) || G.rain?.visible) {
    const u = FX.mat.uniforms;
    if (FX.a) {
      u.p0.value = FX.a.texture[0];
      u.p1.value = FX.a.texture[1];
      u.p2.value = FX.a.texture[2];
    }
    u.tDepth.value = D;
    u.uRes.value.set(RT.w, RT.h);
    u.uIPz.value.set(E4[10], E4[14]);
    const ac = R3.autoClear;
    R3.autoClear = false;
    R3.setRenderTarget(RT.hdr);
    R3.render(FX.sc, camera);
    R3.autoClear = ac;
  }
  {
    const t = matTAA.uniforms;
    t.tCur.value = RT.hdr.texture;
    t.tHist.value = RT.t0.texture;
    t.tDepth.value = D;
    t.uNVP.value.copy(_m);
    t.uPVP.value.copy(_pvp);
    t.uPx.value.set(1 / RT.w, 1 / RT.h);
    t.uRst.value = G.trst;
    t.uNear.value = nearMask * 1.15;
    blit(matTAA, RT.t1);
    const q = RT.t0;
    RT.t0 = RT.t1;
    RT.t1 = q;
    G.trst = 0;
  }
  {
    matEx.uniforms.tCol.value = RT.t0.texture;
    matEx.uniforms.tPrev.value = G.ex0.texture;
    matEx.uniforms.uK.value = G.exRst ? 1 : 1 - Math.exp(-dt * 1.3);
    G.exRst = 0;
    blit(matEx, G.ex1);
    const q = G.ex0;
    G.ex0 = G.ex1;
    G.ex1 = q;
  }
  let src = RT.t0;
  if (FO.dof > 0.005) {
    const m = matDof.uniforms;
    m.tCol.value = src.texture;
    m.tDepth.value = D;
    m.uIPz.value.set(E4[10], E4[14]);
    m.uPx.value.set(1 / RT.w, 1 / RT.h);
    m.uF.value = Math.max(3, camera.position.distanceTo(FO.tg));
    m.uA.value = m.uF.value * (0.35 + FO.dof * 1.1);
    m.uR.value = Math.max(1.5, RT.h * 0.022 * FO.dof);
    blit(matDof, RT.mb);
    src = RT.mb;
  } else if (OPT.mb && Q.mb) {
    const m = matMB.uniforms;
    m.tCol.value = src.texture;
    m.tDepth.value = D;
    m.uPVP.value.copy(_pvp);
    m.uK.value = clamp((0.55 * (1 / 60)) / Math.max(dt, 0.004), 0.15, 0.9) * 1.15;
    m.uNear.value = nearMask;
    blit(matMB, RT.mb);
    src = RT.mb;
  }
  if (OPT.bloom) {
    let s = src.texture,
      w = src.width,
      h = src.height;
    RT.b.forEach((r, i) => {
      matBD.uniforms.t.value = s;
      matBD.uniforms.px.value.set(1 / w, 1 / h);
      matBD.uniforms.th.value = i ? 0 : 0.95 / matOut.uniforms.uExp.value;
      blit(matBD, r);
      s = r.texture;
      w = r.width;
      h = r.height;
    });
    const ac = R3.autoClear;
    R3.autoClear = false;
    for (let i = RT.b.length - 1; i > 0; i--) {
      matBU.uniforms.t.value = RT.b[i].texture;
      matBU.uniforms.px.value.set(1 / RT.b[i].width, 1 / RT.b[i].height);
      matBU.uniforms.k.value = 0.9;
      blit(matBU, RT.b[i - 1]);
    }
    R3.autoClear = ac;
  }
  camera.projectionMatrix.copy(_pj);
  camera.projectionMatrixInverse.copy(_pj).invert();
  const o = matOut.uniforms;
  o.tCol.value = src.texture;
  o.tBloom.value = RT.b[0].texture;
  o.tEx.value = G.ex0.texture;
  o.tDepth.value = D;
  o.uIPz.value.copy(k.uIPz.value);
  o.uBl.value = OPT.bloom ? 0.12 * TR.brillo : 0;
  o.uTm.value = frameN % 97;
  o.uAsp.value = RT.w / RT.h;
  {
    const p = _v0.copy(U.uSun.value).multiplyScalar(5000).add(camera.position).project(camera);
    const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && G.lightSun && U.uStorm.value < 0.3;
    G.fl = damp(G.fl || 0, vis && !G.sunOcc ? 1 : 0, 6, dt);
    o.uFl.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, p.z < 1 ? G.fl : 0);
  }
  blit(matOut, RT.ldr);
  matSharp.uniforms.t.value = RT.ldr.texture;
  matSharp.uniforms.px.value.set(1 / RT.w, 1 / RT.h);
  blit(matSharp, null);
  _pvp.copy(_m);
}
const _v0 = V3(0, 0, 0);
function initGfx(canvas) {
  R3 = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
    depth: false,
  });
  if (!R3.capabilities.isWebGL2) throw new Error('webgl2');
  R3.toneMapping = THREE.NoToneMapping;
  R3.outputColorSpace = THREE.LinearSRGBColorSpace;
  R3.shadowMap.enabled = true;
  R3.shadowMap.type = THREE.PCFShadowMap;
  R3.info.autoReset = false;
  const gl = R3.getContext();
  vigilarGPU(canvas);
  if (!gl.getExtension('EXT_color_buffer_float')) FX.on = false;
  gl.getExtension('OES_texture_float_linear');
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1.7, 1.5, 26000);
  G.sky = skyRT();
  G.bake = new THREE.WebGLRenderTarget(4096, 4096, {
    format: THREE.RedFormat,
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
  pmrem = new THREE.PMREMGenerator(R3);
  G.sun = new THREE.DirectionalLight(0xffffff, 1);
  G.sun.castShadow = true;
  G.sun.shadow.mapSize.set(Q.sh, Q.sh);
  G.sun.shadow.camera.near = 10;
  G.sun.shadow.camera.far = 6000;
  G.sun.shadow.bias = -0.0004;
  G.sun.shadow.normalBias = 0.9;
  G.sun.shadow.autoUpdate = false;
  G.shU = V3(1e9, 0, 0);
  scene.add(G.sun, G.sun.target);
  G.sun2 = new THREE.DirectionalLight(0xffffff, 1);
  G.sun2.castShadow = true;
  G.sun2.shadow.mapSize.set(1536, 1536);
  {
    const c = G.sun2.shadow.camera;
    c.left = c.bottom = -34;
    c.right = c.top = 34;
    c.near = 10;
    c.far = 1400;
  }
  G.sun2.shadow.bias = -0.0004;
  G.sun2.shadow.normalBias = 0.05;
  scene.add(G.sun2, G.sun2.target);
  const e1 = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false };
  G.ex0 = new THREE.WebGLRenderTarget(1, 1, e1);
  G.ex1 = new THREE.WebGLRenderTarget(1, 1, e1);
  G.blankCloud = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  G.blankCloud.needsUpdate = true;
}
/* la cascada lejana sigue a la ciudad delante del avion; la cercana envuelve al avion */
function aimOne(li, cx, cy, cz, ext, dist) {
  const s = U.uSun.value,
    L = li.shadow.camera,
    tex = (2 * ext) / li.shadow.mapSize.x;
  if (L.right !== ext) {
    L.left = L.bottom = -ext;
    L.right = L.top = ext;
    L.updateProjectionMatrix();
  }
  _r.crossVectors(_up, s).normalize();
  _u.crossVectors(s, _r);
  let a = cx * _r.x + cy * _r.y + cz * _r.z,
    b = cx * _u.x + cy * _u.y + cz * _u.z,
    c = cx * s.x + cy * s.y + cz * s.z;
  a = Math.round(a / tex) * tex;
  b = Math.round(b / tex) * tex;
  const t = li.target.position;
  t.set(_r.x * a + _u.x * b + s.x * c, _r.y * a + _u.y * b + s.y * c, _r.z * a + _u.z * b + s.z * c);
  li.position.copy(t).addScaledVector(s, dist);
}
function aimShadow(px, py, pz, fx, fz) {
  aimOne(G.sun, px + fx * 380, 20, pz + fz * 380, 640, 3000);
  aimOne(G.sun2, px, py, pz, 34, 700);
  U.uShC.value.set(G.sun.target.position.x, 0, G.sun.target.position.z);
}
const _r = V3(),
  _up = V3(0, 1, 0);
