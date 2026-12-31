/* --- Reloj, astronomia y clima --- */
const CLK = { mode: 'real', base: 0, p0: 0, rate: 1 },
  BA = { lat: (-34.6037 * Math.PI) / 180, lon: -58.3816 };
const simNow = () => (CLK.mode === 'real' ? Date.now() : CLK.base + (performance.now() - CLK.p0) * CLK.rate);
const baDate = (ms) => new Date(ms - 10800000); // Buenos Aires: UTC-3 todo el año
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  d2 = (n) => String(n).padStart(2, '0');
function clockText() {
  const d = baDate(simNow());
  return {
    h: `${d2(d.getUTCHours())}:${d2(d.getUTCMinutes())}:${d2(d.getUTCSeconds())}`,
    f: `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`,
    k: CLK.mode === 'real' ? 'hora real' : CLK.rate > 1 ? '1 h por minuto' : 'hora ajustada',
    d,
  };
}
function eqToDir(ra, dec, ms) {
  const n = ms / 86400000 - 10957.5,
    lst = (((18.697374558 + 24.06570982441908 * n) * 15 + BA.lon) * Math.PI) / 180,
    H = lst - ra,
    el = Math.asin(Math.sin(BA.lat) * Math.sin(dec) + Math.cos(BA.lat) * Math.cos(dec) * Math.cos(H)),
    az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(BA.lat) - Math.sin(BA.lat) * Math.cos(H));
  return V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}
function eclToEq(l, b) {
  const e = (23.439 * Math.PI) / 180;
  return [
    Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)),
  ];
}
function sunDir(ms) {
  const n = ms / 86400000 - 10957.5,
    r = Math.PI / 180,
    g = (357.528 + 0.9856003 * n) * r,
    l = (280.46 + 0.9856474 * n) * r + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r,
    q = eclToEq(l, 0);
  return eqToDir(q[0], q[1], ms);
}
function moonDir(ms) {
  const n = ms / 86400000 - 10957.5,
    r = Math.PI / 180,
    M = (134.963 + 13.064993 * n) * r,
    F = (93.272 + 13.22935 * n) * r,
    D = (297.85 + 12.190749 * n) * r,
    l =
      (218.316 + 13.176396 * n) * r + (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)) * r,
    b = 5.128 * r * Math.sin(F),
    q = eclToEq(l, b);
  return eqToDir(q[0], q[1], ms);
}
/* fija una hora del dia (el reloj sigue corriendo desde ahi) */
function setClock(v) {
  const n = Date.now();
  CLK.p0 = performance.now();
  CLK.rate = 1;
  if (v === 'real') {
    CLK.mode = 'real';
  } else if (v === 'rapido') {
    CLK.base = simNow();
    CLK.mode = 'rapido';
    CLK.rate = 60;
  } else {
    const d = baDate(n),
      day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 10800000;
    let t = day + 13 * 3600000;
    const at = (el, rising) => {
      for (let m = rising ? 180 : 1430; rising ? m < 780 : m > 780; m += rising ? 1 : -1)
        if (sunDir(day + m * 60000).y > Math.sin((el * Math.PI) / 180)) return day + m * 60000;
      return day + 13 * 3600000;
    };
    if (v === 'amanecer') t = at(8.5, true);
    else if (v === 'atardecer') t = at(6.5, false);
    else if (v === 'noche') t = day + 23.5 * 3600000;
    CLK.mode = v;
    CLK.base = t;
  }
  stepSky(0, true);
}
function addHours(h) {
  const t = simNow();
  CLK.p0 = performance.now();
  CLK.base = t + h * 3600000;
  if (CLK.mode === 'real') CLK.mode = 'ajustada';
  stepSky(0, true);
}
/* clima: nubosidad, lluvia y viento que evolucionan */
/* nubosidad, tormenta, viento y niebla baja */
const WX = { mode: 'variable', cov: 0.47, tc: 0.47, st: 0, ts: 0, wv: 5, wd: 2.2, t: 70, mi: 0.06, tm: 0.06 },
  WXM = {
    despejado: [0.33, 0, 3, 0.04],
    nubes: [0.48, 0, 6, 0.06],
    cubierto: [0.66, 0, 9, 0.14],
    tormenta: [0.76, 1, 14, 0.2],
    niebla: [0.44, 0, 2, 1],
  };
function setWeather(m, now) {
  WX.mode = m;
  const w = WXM[m];
  if (w) {
    WX.tc = w[0];
    WX.ts = w[1];
    WX.tw = w[2];
    WX.tm = w[3];
  }
  if (now) {
    WX.cov = WX.tc;
    WX.st = WX.ts;
    WX.mi = WX.tm;
    WX.wv = WX.tw || WX.wv;
  }
}
function stepWeather(dt) {
  if (WX.mode === 'variable') {
    WX.t -= dt;
    if (WX.t <= 0) {
      WX.t = 150 + Math.random() * 200;
      const r = Math.random(),
        w = r < 0.3 ? WXM.despejado : r < 0.72 ? WXM.nubes : r < 0.92 ? WXM.cubierto : WXM.tormenta;
      WX.tc = w[0];
      WX.ts = w[1];
      WX.tw = w[2];
      WX.tm = w[3];
      if (state === 'fly')
        say(
          w[1]
            ? 'Meteorología: se acerca una tormenta'
            : w[0] > 0.6
              ? 'Meteorología: se está cubriendo'
              : w[0] < 0.4
                ? 'Meteorología: se despeja'
                : 'Meteorología: nubes dispersas',
          4,
        );
    }
  }
  WX.tw = WX.tw || 5;
  const k = dt / 28;
  WX.cov += clamp(WX.tc - WX.cov, -k * 0.35, k * 0.35);
  WX.st += clamp(WX.ts - WX.st, -k, k);
  WX.mi += clamp(WX.tm - WX.mi, -k, k);
  WX.wv += clamp(WX.tw - WX.wv, -k * 9, k * 9);
  WX.wd += Math.sin(T * 0.013) * dt * 0.004;
}
/* irradiancia media del cielo por integracion gruesa en CPU */
function skyAmb(L, mie, st, nt) {
  const Re = 6360e3,
    Ra = 6440e3,
    bR = [5.802e-6, 13.558e-6, 33.1e-6],
    A = [0, 0, 0];
  let W = 0;
  const o = Re + 300,
    light = (px, py, pz) => {
      const b = px * L.x + py * L.y + pz * L.z,
        r2 = px * px + py * py + pz * pz;
      const g = b * b - r2 + Re * Re;
      if (b < 0 && g > 0) return null;
      const t = -b + Math.sqrt(b * b - r2 + Ra * Ra),
        od = [0, 0];
      for (let i = 0; i < 5; i++) {
        const s = t / 5,
          q = s * (i + 0.5),
          h = Math.max(0, Math.hypot(px + L.x * q, py + L.y * q, pz + L.z * q) - Re);
        od[0] += Math.exp(-h / 8e3) * s;
        od[1] += Math.exp(-h / 1200) * s;
      }
      return bR.map((v, k) => Math.exp(-(v * od[0] + mie * 1.1 * od[1])));
    };
  for (const el of [0.12, 0.4, 0.8, 1.25])
    for (let a = 0; a < 6; a++) {
      const az = a * 1.047 + el,
        d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)],
        b = o * d[1],
        t1_ = -b + Math.sqrt(b * b - o * o + Ra * Ra),
        mu = d[0] * L.x + d[1] * L.y + d[2] * L.z,
        pR = 0.0597 * (1 + mu * mu),
        pM = (0.1194 * ((1 - 0.6) * (1 + mu * mu))) / (2.6 * Math.pow(Math.max(0.05, 1.6 - 1.56 * mu), 1.5));
      let oR = 0,
        oM = 0,
        tp = 0;
      const c = [0, 0, 0];
      for (let i = 0; i < 12; i++) {
        const f = (i + 1) / 12,
          t = t1_ * f * f,
          s = t - tp,
          m = tp + s / 2;
        tp = t;
        const px = d[0] * m,
          py = o + d[1] * m,
          pz = d[2] * m,
          h = Math.max(0, Math.hypot(px, py, pz) - Re),
          dR = Math.exp(-h / 8e3),
          dM = Math.exp(-h / 1200);
        oR += dR * s;
        oM += dM * s;
        const l = light(px, py, pz);
        if (!l) continue;
        for (let k = 0; k < 3; k++) {
          const Tr = Math.exp(-(bR[k] * oR + mie * 1.1 * oM));
          c[k] += Tr * l[k] * s * (dR * bR[k] * (pR + 0.055) + dM * mie * (pM + 0.055));
        }
      }
      const w = Math.sin(el) * Math.cos(el);
      for (let k = 0; k < 3; k++) A[k] += 20 * c[k] * w;
      W += w;
    }
  let r = A.map((v) => v / W);
  const l = r[0] * 0.25 + r[1] * 0.5 + r[2] * 0.25;
  r = r.map((v, k) => lerp(v, [0.86, 0.95, 1.06][k] * (l * 0.35 + 0.32 * (1 - nt)) * 0.82, st * 0.88));
  return r.map((v, k) => v * (1 - nt * 0.985) + [0.017, 0.019, 0.029][k] * nt);
}
const envScene = new THREE.Scene();
let pmrem, envRT;
const SKY = { sun: V3(0, 0, 0), st: -1, cov: -1, bk: V3(0, 0, 0), t: 0, el: 40 };
function stepSky(dt, force) {
  const ms = simNow(),
    s = sunDir(ms),
    mo = moonDir(ms),
    el = (Math.asin(s.y) / Math.PI) * 180;
  SKY.t += dt;
  const st = WX.st;
  if (
    !force &&
    (SKY.t < 0.25 ||
      (s.angleTo(SKY.sun) < 0.0021 &&
        Math.abs(st - SKY.st) < 0.02 &&
        Math.abs(WX.cov - SKY.cov) < 0.012 &&
        Math.abs(WX.mi - SKY.mi) < 0.02))
  )
    return;
  SKY.t = 0;
  SKY.sun.copy(s);
  SKY.st = st;
  SKY.cov = WX.cov;
  SKY.mi = WX.mi;
  SKY.el = el;
  SKY.moonUp = mo.y;
  const nt = 1 - sstep(-10.5, -2.5, el),
    mie = tab(
      [
        [-6, 6.5e-6],
        [6, 6e-6],
        [12, 4.2e-6],
        [90, 4e-6],
      ],
      el,
    );
  U.uSunT.value.copy(s);
  U.uMoon.value.copy(mo);
  U.uNight.value = nt;
  U.uStorm.value = st;
  U.uMar.value = TR.mar ?? clamp(0.62 + WX.wv * 0.055 + st * 0.9, 0.7, 2.3); // el viento levanta el oleaje
  /* con el sol bajo la capa de aire humedo pegada al rio se nota mas */
  U.uMist.value = OPT.niebla ? Math.min(1, WX.mi * (1 + 2.2 * sstep(-8, 1, el) * (1 - sstep(8, 22, el)))) : 0;
  U.uWet.value = sstep(0.25, 0.9, st);
  matSky.uniforms.uMie.value = mie;
  blit(matSky, G.sky);
  U.uSky.value = G.sky.texture;
  {
    const a = (((18.697374558 + 24.06570982441908 * (ms / 86400000 - 10957.5)) * 15 + BA.lon) * Math.PI) / 180,
      ax = V3(0, Math.sin(BA.lat), -Math.cos(BA.lat));
    U.uStar.value.setFromMatrix4(_m.makeRotationAxis(ax, a % 6.283185));
  }
  /* fuente de luz principal: sol, luna o resplandor */ const sunK =
      sstep(-1.4, 0.8, el) * lerp(1, 0.16, st) * (1 - 0.5 * sstep(0.6, 0.75, WX.cov) * (1 - st)),
    sl = s.clone();
  sl.y = Math.max(sl.y, 0.03);
  sl.normalize();
  const Tr = sunTrans(sl, mie);
  U.uSunRaw.value.set(Tr[0], Tr[1], Tr[2]).multiplyScalar(20 * sstep(-1.4, 0.4, el));
  const L = U.uSun.value,
    C = U.uSunCol.value,
    ph = 0.5 - 0.5 * mo.dot(s);
  G.lightSun = el > -1.5;
  if (G.lightSun) {
    L.copy(sl);
    C.set(Tr[0], Tr[1], Tr[2]).multiplyScalar(20 * sunK);
  } else {
    const k = sstep(-1.5, -7, el) || 1 - sstep(-7, -1.5, el);
    if (mo.y > 0.06) {
      L.copy(mo);
      C.set(0.12, 0.144, 0.208).multiplyScalar(
        k * (0.12 + 0.88 * ph * ph) * sstep(0.06, 0.3, mo.y) * lerp(1, 0.15, st) + 0.004,
      );
    } else {
      L.set(0.25, 0.93, 0.2).normalize();
      C.set(0.012, 0.014, 0.02).multiplyScalar(k);
    }
  }
  G.sun.color.setRGB(C.x, C.y, C.z);
  G.sun.intensity = 1;
  const A = skyAmb(s, mie, st, nt);
  U.uAmb.value.set(A[0], A[1], A[2]);
  if (!envScene.children.length) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(50, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: U,
        vertexShader:
          'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          GL_COMMON + 'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(min(skyAt(n),vec3(30.)),1.);}',
      }),
    );
    envScene.add(m);
  }
  const old = envRT;
  envRT = pmrem.fromScene(envScene, 0, 1, 100);
  scene.environment = envRT.texture;
  if (old) old.dispose();
  matOut.uniforms.uExp.value =
    tab(
      [
        [-14, 2.7],
        [-8, 2.4],
        [-3, 1.9],
        [0, 1.35],
        [6.5, 1],
        [9.5, 0.76],
        [25, 0.58],
        [58, 0.5],
        [85, 0.48],
      ],
      el,
    ) * lerp(1, 2.1, st * (1 - nt));
  matOut.uniforms.uKey.value = lerp(
    tab(
      [
        [-14, 0.055],
        [-7, 0.09],
        [-2, 0.2],
        [3, 0.28],
        [9.5, 0.34],
        [60, 0.34],
      ],
      el,
    ),
    0.22,
    st * (1 - nt),
  );
  U.uFogD.value =
    lerp(
      tab(
        [
          [-5, 1.1],
          [6, 1.15],
          [12, 0.95],
          [90, 0.95],
        ],
        el,
      ),
      2.1,
      st,
    ) *
    (1 + 0.5 * sstep(0.55, 0.7, WX.cov) * (1 - st)) *
    (1 + (Q.fog ? 0.8 : 5) * sstep(0.3, 1, WX.mi)); // sin niebla volumetrica, al menos bruma pareja
  U.uCover.value = WX.cov;
  const wantB = G.lightSun && el > 1.5 && st < 0.5 && WX.cov < 0.72;
  if (force || L.angleTo(SKY.bk) > 0.007 || SKY.wb !== wantB) {
    SKY.bk.copy(L);
    SKY.wb = wantB;
    bakeShadows(wantB);
  }
  if (force) {
    G.rst = 1;
    G.exRst = 1;
  }
}
function bakeShadows(on) {
  R3.setRenderTarget(G.bake);
  R3.setClearColor(0, 1);
  R3.clear();
  if (on) {
    if (!G.bkSc) {
      G.bkSc = new THREE.Scene();
      for (const b of G.bld) {
        const g = new THREE.InstancedBufferGeometry();
        g.index = b.me.geometry.index;
        for (const k in b.me.geometry.attributes) g.setAttribute(k, b.me.geometry.attributes[k]);
        g.instanceCount = b.c.n;
        const m = new THREE.Mesh(g, G.bakeMat);
        m.frustumCulled = false;
        G.bkSc.add(m);
      }
    }
    R3.render(G.bkSc, fsCam);
  }
  R3.setRenderTarget(null);
  U.uBake.value = G.bake.texture;
}
