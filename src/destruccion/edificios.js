/* ===== Mundo destructible: edificios, hitos, arboles, autos y barcos ===== */
const DES = {
    on: true,
    n: 0,
    orig: new Map(),
    hp: new Map(),
    co: [],
    top: [],
    lm: [],
    fi: [],
    bk: 0,
    rub: null,
    rn: 0,
    sc: null,
    sn: 0,
    cup: [],
    tops: [],
    ads: [],
    tr: [],
    car: [],
    chain: 0,
  },
  LMD = {},
  HIT = { i: -1, k: null };
const RUBN = 3600,
  SCN = 260,
  dzQ = new THREE.Quaternion(),
  dzM = new THREE.Matrix4(),
  dzV = V3(),
  dzW = V3(),
  dzC = new THREE.Color(),
  rnd = (a = 1, b) => (b === undefined ? (Math.random() - 0.5) * 2 * a : a + Math.random() * (b - a));
function initDestr() {
  /* escombros: bloques irregulares instanciados */ const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = Math.sin(p.getX(i) * 127 + p.getY(i) * 311 + p.getZ(i) * 74) * 43758.5,
      k = h - Math.floor(h);
    p.setXYZ(
      i,
      p.getX(i) * (0.7 + k * 0.6),
      p.getY(i) * (0.6 + ((k * 7) % 1) * 0.8),
      p.getZ(i) * (0.7 + ((k * 13) % 1) * 0.6),
    );
  }
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  DES.rub = new THREE.InstancedMesh(ng, m, RUBN);
  DES.rub.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(RUBN * 3).fill(0.5), 3);
  DES.rub.count = 0;
  DES.rub.frustumCulled = false;
  DES.rub.castShadow = DES.rub.receiveShadow = true;
  scene.add(DES.rub);
  /* marcas de quemado que oscurecen el suelo */ const s = new THREE.PlaneGeometry(2, 2);
  s.rotateX(-Math.PI / 2);
  const sm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -60,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader:
      'varying vec2 v;varying float s;void main(){v=position.xz;s=instanceMatrix[3][0]*.37+instanceMatrix[3][2]*.71;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 v;varying float s;void main(){float a=atan(v.y,v.x),r=length(v)*(1.+.13*sin(a*5.+s)+.09*sin(a*11.+s*3.)+.05*sin(a*23.+s*7.));float k=smoothstep(1.,.35,r);if(k<=0.)discard;gl_FragColor=vec4(mix(vec3(1.),vec3(.10,.095,.09),k*.92),1.);}',
  });
  DES.sc = new THREE.InstancedMesh(s, sm, SCN);
  DES.sc.count = 0;
  DES.sc.frustumCulled = false;
  scene.add(DES.sc);
}
/* --- edificios --- */
const chunkIx = (i) => {
  let a = 0,
    b = CITY.chunks.length - 1;
  while (a < b) {
    const m = (a + b + 1) >> 1;
    CITY.chunks[m].s <= i ? (a = m) : (b = m - 1);
  }
  return a;
};
function markB(i, col) {
  const c = chunkIx(i),
    b = G.bld[c],
    o = (i - CITY.chunks[c].s) * 4,
    A = b.me.geometry.attributes;
  for (const k of col ? ['iP', 'iD', 'iC'] : ['iP', 'iD']) {
    const U_ = A[k].updateRanges;
    if (U_.length > 40) {
      let a = o,
        b = o + 4;
      for (const u of U_) {
        a = Math.min(a, u.start);
        b = Math.max(b, u.start + u.count);
      }
      A[k].clearUpdateRanges();
      A[k].addUpdateRange(a, b - a);
    } else A[k].addUpdateRange(o, 4);
    A[k].needsUpdate = true;
  }
  recB(i);
}
function keepB(i) {
  if (!DES.orig.has(i)) {
    const o = i * 4;
    DES.orig.set(i, [CITY.P.slice(o, o + 4), CITY.D.slice(o, o + 4), CITY.C.slice(o, o + 4)]);
  }
}
const footIn = (i, x, z, r = 0) => {
  const o = i * 4,
    P_ = CITY.P,
    D = CITY.D,
    c = Math.cos(P_[o + 3]),
    s = Math.sin(P_[o + 3]),
    dx = x - P_[o],
    dz = z - P_[o + 2];
  return Math.abs(dx * c + dz * s) < D[o] / 2 + r && Math.abs(-dx * s + dz * c) < D[o + 2] / 2 + r;
};
function nearB(x, z, R, fn) {
  const a0 = hcell(x - R - 14),
    a1 = hcell(x + R + 14),
    b0 = hcell(z - R - 14),
    b1 = hcell(z + R + 14);
  for (let j = b0; j <= b1; j++)
    for (let i = a0; i <= a1; i++) for (let k = CITY.head[j * HG + i]; k >= 0; k = CITY.next[k]) fn(k);
}
const baseOf = (i) => {
  const o = i * 4,
    y = CITY.P[o + 1];
  if (y < landH(CITY.P[o], CITY.P[o + 2]) + 1) return i;
  let r = i;
  nearB(CITY.P[o], CITY.P[o + 2], 4, (k) => {
    const q = k * 4;
    if (
      k !== i &&
      CITY.P[q + 1] < y - 0.6 &&
      footIn(k, CITY.P[o], CITY.P[o + 2], 0.5) &&
      CITY.P[q + 1] < CITY.P[r * 4 + 1]
    )
      r = k;
  });
  return r;
};
/* rc: radio que se arranca; sin rc es un balazo o un golpe lejano */
function hitB(i, dmg, p, rc = 0) {
  const v = BLQ.v.get(i) || (rc || dmg < 40 ? volumenDe(i) : null);
  if (v) return rc ? romper(v, p, rc, clamp(dmg / 120, 0.3, 1.5)) : balaB(v, p, dmg);
  if (rc || !BLQ.on || dmg < 40) return hitB0(i, dmg, p);
  chamuscar(i);
}
/* cerca de una explosion pero sin que le arranque nada: vidrios rotos y hollin */
function chamuscar(i) {
  const o = i * 4,
    C = CITY.C;
  if (DES.hp.get(i)) return;
  DES.hp.set(i, { hp: 1e9, mx: 1e9, st: 1 });
  keepB(i);
  for (let k = 0; k < 3; k++) C[o + k] *= 0.6;
  markB(i, 1);
}
/* sin lugar para mas bloques: el derrumbe simple de antes */
function hitB0(i, dmg, p) {
  i = baseOf(i);
  const o = i * 4,
    D = CITY.D,
    C = CITY.C;
  let h = DES.hp.get(i);
  if (!h) {
    const V = D[o] * D[o + 1] * D[o + 2],
      mx_ = 20 + V ** 0.55 * 1.6;
    h = { hp: mx_, mx: mx_, st: 0 };
    DES.hp.set(i, h);
    keepB(i);
  }
  if (h.st > 2) return;
  h.hp -= dmg;
  const f = h.hp / h.mx;
  if (f <= 0) {
    h.st = 3;
    fall(i, p);
    return;
  }
  if (f < 0.72 && h.st === 0) {
    h.st = 1;
    for (let k = 0; k < 3; k++) C[o + k] *= 0.62;
    markB(i, 1);
    blaze(V3(p.x, clamp(p.y, CITY.P[o + 1] + 2, CITY.P[o + 1] + D[o + 1]), p.z), 0.7, 40);
  }
  if (f < 0.52 && h.st === 1 && D[o + 1] > 13) {
    h.st = 2;
    const fr = rnd(0.28, 0.42);
    topple(i, fr, p);
    const nh = D[o + 1] * (1 - fr);
    clearTop(i);
    D[o + 1] = nh;
    markB(i);
    blaze(V3(CITY.P[o], CITY.P[o + 1] + nh, CITY.P[o + 2]), 1.2, 60);
    ev('roto', p, 1);
  }
}
/* lo que estaba apoyado arriba: tanques, cupulas, carteles y balizas */
function clearTop(i) {
  const o = i * 4,
    y = CITY.P[o + 1],
    x = CITY.P[o],
    z = CITY.P[o + 2];
  nearB(x, z, 8, (k) => {
    const q = k * 4;
    if (k !== i && CITY.P[q + 1] > y + 1.6 && CITY.D[q + 1] > 0 && footIn(i, CITY.P[q], CITY.P[q + 2], 0.4)) {
      keepB(k);
      CITY.D[q + 1] = 0;
      CITY.P[q + 1] = -60;
      markB(k);
    }
  });
  sueltos((x, z, r) => footIn(i, x, z, r));
}
/* cupulas, balizas y carteles apoyados donde dice cae(x, z, margen) */
function sueltos(cae) {
  for (const c of CITY.cup)
    if (!c.off && cae(c[0], c[2], 0.8)) {
      DES.cup.push(c);
      cupShow(c, 0);
      jot(
        () => cupShow(c, 1),
        () => cupShow(c, 0),
      );
    }
  const T_ = G.topsP;
  if (T_) {
    const a = T_.array;
    for (let k = 0; k < a.length; k += 3)
      if (a[k + 1] > 0 && cae(a[k], a[k + 2], 1)) {
        DES.tops.push([k, a[k + 1]]);
        const y0 = a.slice(k + 1, k + 2);
        a[k + 1] = -500;
        jA(T_, k + 1, y0);
        T_.needsUpdate = true;
      }
  }
  for (const d of G.adsL || [])
    if (!d.off && cae(d.x, d.z, 3)) {
      adShow(d, 0);
      jot(
        () => adShow(d, 1),
        () => adShow(d, 0),
      );
      DES.ads.push(d);
    }
}
function cupShow(c, on) {
  c.off = on ? 0 : 1;
  for (const [im, n] of c.refs || []) {
    im.getMatrixAt(n, dzM);
    if (!c.m0) c.m0 = 1;
    const s = on ? c[3] : 0;
    dzM.makeScale(s, s, s);
    dzM.setPosition(c[0], c[1], c[2]);
    im.setMatrixAt(n, dzM);
    im.instanceMatrix.needsUpdate = true;
  }
}
function adShow(d, on) {
  d.off = on ? 0 : 1;
  for (const [at, s, n] of d.r) {
    for (let i = s; i < s + n; i++) at.setY(i, at.getY(i) + (on ? 900 : -900));
    at.needsUpdate = true;
  }
}
function fall(i, p) {
  const o = i * 4,
    x = CITY.P[o],
    z = CITY.P[o + 2],
    h = CITY.D[o + 1],
    w = CITY.D[o],
    d = CITY.D[o + 2];
  clearTop(i);
  DES.n++;
  if (h > 24) {
    const fr = rnd(0.45, 0.62);
    topple(i, fr, p);
    CITY.D[o + 1] = h * (1 - fr);
  }
  DES.co.push({
    i,
    t: 0,
    d: 0.7 + Math.sqrt(CITY.D[o + 1]) * 0.42,
    y0: CITY.P[o + 1],
    h: CITY.D[o + 1],
    w,
    l: d,
    rot: CITY.P[o + 3],
    q: 0,
  });
  const c = V3(x, CITY.P[o + 1] + h * 0.4, z);
  ev(h > 7 ? 'derrumbe' : 'roto', c, h > 7 ? clamp(h / 24, 0.5, 1.5) : 1.4);
  if (h > 9) ev('despues', c);
  const cd = c.distanceTo(camera.position);
  if (cd < 420) {
    camS.sh = Math.max(camS.sh, 1.1 * (1 - cd / 420) * clamp(h / 20, 0.4, 1.3));
    rumble(0.8 * (1 - cd / 420), 0.5, 700);
  }
}
/* tramo superior que se desprende, gira sobre el borde y cae */
function topple(i, fr, p) {
  if (DES.top.length > 9) return;
  const o = i * 4,
    P_ = CITY.P,
    D = CITY.D,
    h = D[o + 1],
    hc = h * (1 - fr),
    L = h * fr,
    src = G.bld[0].me,
    g = new THREE.InstancedBufferGeometry();
  g.index = src.geometry.index;
  g.setAttribute('position', src.geometry.attributes.position);
  g.setAttribute('normal', src.geometry.attributes.normal);
  g.instanceCount = 1;
  const y = P_[o + 1] + hc;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array([P_[o], y, P_[o + 2], P_[o + 3]]), 4));
  g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array([D[o], L, D[o + 2], D[o + 3]]), 4));
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(CITY.C.slice(o, o + 4), 4, true));
  const me = new THREE.Mesh(g, src.material);
  me.customDepthMaterial = src.customDepthMaterial;
  me.castShadow = me.receiveShadow = true;
  me.frustumCulled = false;
  me.matrixAutoUpdate = false;
  scene.add(me);
  /* cae hacia el lado del impacto */ const a = p
      ? Math.atan2(p.z - P_[o + 2], p.x - P_[o]) + rnd(0.35)
      : Math.random() * 6.28,
    dx = Math.cos(a),
    dz = Math.sin(a),
    r = Math.min(D[o], D[o + 2]) * 0.5;
  DES.top.push({
    me,
    a: 0.03,
    w: 0.1,
    dx,
    dz,
    pv: V3(P_[o] + dx * r, y, P_[o + 2] + dz * r),
    y0: y,
    L,
    wd: Math.max(D[o], D[o + 2]),
    vy: 0,
    t: 0,
  });
}
function stepTop(dt) {
  for (let q = DES.top.length - 1; q >= 0; q--) {
    const s = DES.top[q];
    s.t += dt;
    s.w += ((GRAV * 1.5) / Math.max(s.L, 8)) * Math.sin(s.a + 0.05) * dt;
    s.a += s.w * dt;
    if (s.a > 0.55) {
      s.vy -= GRAV * dt;
      s.pv.y += s.vy * dt;
      s.pv.x += s.dx * s.w * s.L * 0.16 * dt;
      s.pv.z += s.dz * s.w * s.L * 0.16 * dt;
    }
    dzV.set(s.dz, 0, -s.dx);
    dzQ.setFromAxisAngle(dzV, s.a);
    dzM
      .makeTranslation(s.pv.x, s.pv.y, s.pv.z)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(dzQ))
      .multiply(new THREE.Matrix4().makeTranslation(-(s.px ??= s.pv.x), -s.y0, -(s.pz ??= s.pv.z)));
    s.me.matrix.copy(dzM);
    s.me.matrixWorldNeedsUpdate = true;
    const tx = s.pv.x + s.dx * Math.sin(s.a) * s.L,
      tz = s.pv.z + s.dz * Math.sin(s.a) * s.L,
      ty = s.pv.y + Math.cos(s.a) * s.L,
      gy = Math.max(groundH(tx, tz), 0),
      g0 = Math.max(groundH(s.pv.x, s.pv.z), 0);
    if (Math.random() < 0.7)
      emit(
        8,
        lerp(s.pv.x, tx, Math.random()),
        lerp(s.pv.y, ty, Math.random()),
        lerp(s.pv.z, tz, Math.random()),
        rnd(4),
        -3,
        rnd(4),
        2.4,
        1.6,
      );
    if (ty < gy + 1 || s.pv.y < g0 - s.wd * 0.3 || (s.a > 1.62 && s.pv.y < g0 + 3)) {
      scene.remove(s.me);
      s.me.geometry.dispose();
      DES.top.splice(q, 1);
      const n = Math.ceil(s.L / 7),
        wt = coastDist(tx, tz) < 0;
      for (let k = 0; k <= n; k++) {
        const f = k / n,
          x = lerp(s.pv.x, tx, f),
          z = lerp(s.pv.z, tz, f),
          y = Math.max(groundH(x, z), 0);
        dust(x, y, z, 5 + s.wd * 0.5, 9);
        rubble(x, z, s.wd * 0.55, (7 + s.wd * 0.4) | 0, [0.56, 0.53, 0.48]);
        if (DES.chain < 26) {
          DES.chain += 3;
          hurtAt(V3(x, y + 4, z), s.wd * 0.6 + 3, 95);
        }
      }
      ev(wt ? 'agua' : 'derrumbe', V3(tx, gy, tz), 1);
      const cd = dzV.set(tx, gy, tz).distanceTo(camera.position);
      if (cd < 380) camS.sh = Math.max(camS.sh, 1.3 * (1 - cd / 380));
      DES.bk = 1.2;
    }
  }
}
function stepFall(dt) {
  for (let q = DES.co.length - 1; q >= 0; q--) {
    const c = DES.co[q],
      o = c.i * 4;
    c.t += dt;
    const k = Math.min(1, c.t / c.d),
      e = k * k * (1.6 - 0.6 * k);
    CITY.P[o + 1] = c.y0 - (c.h - 0.8) * e;
    CITY.P[o + 3] = c.rot + Math.sin(c.t * 31) * 0.012 * (1 - k);
    markB(c.i);
    c.q += dt * (6 + c.w * c.l * 0.05);
    while (c.q > 1) {
      c.q--;
      const a = Math.random() * 6.28,
        x = CITY.P[o] + Math.cos(a) * c.w * 0.55,
        z = CITY.P[o + 2] + Math.sin(a) * c.l * 0.55;
      emit(
        8,
        x,
        c.y0 + rnd(1, 4),
        z,
        Math.cos(a) * rnd(6, 17),
        rnd(2, 9),
        Math.sin(a) * rnd(6, 17),
        rnd(3, 6.5),
        rnd(2.4, 4.6),
      );
    }
    if (k >= 1) {
      DES.co.splice(q, 1);
      const C = CITY.C,
        hh = clamp(c.h * 0.09, 0.7, 2.6);
      CITY.P[o + 1] = c.y0;
      CITY.P[o + 3] = c.rot;
      CITY.D[o + 1] = hh;
      C[o] = 112;
      C[o + 1] = 104;
      C[o + 2] = 94;
      C[o + 3] = 7;
      markB(c.i, 1);
      rubble(
        CITY.P[o],
        CITY.P[o + 2],
        Math.max(c.w, c.l) * 0.55,
        clamp(c.w * c.l * 0.16 + c.h * 0.5, 9, 46) | 0,
        [0.58, 0.54, 0.48],
        hh,
      );
      dust(CITY.P[o], c.y0 + 1, CITY.P[o + 2], c.w * 0.7, 12);
      if (Math.random() < 0.5 || c.h > 12)
        blaze(V3(CITY.P[o] + rnd(2), c.y0 + hh, CITY.P[o + 2] + rnd(2)), clamp(c.h / 16, 0.5, 1.5), rnd(45, 90));
      DES.bk = 1.2;
    }
  }
}
function dust(x, y, z, r, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28,
      v = rnd(3, 13);
    emit(
      8,
      x + Math.cos(a) * r * 0.4,
      y + rnd(0.5, 3),
      z + Math.sin(a) * r * 0.4,
      Math.cos(a) * v,
      rnd(1, 8),
      Math.sin(a) * v,
      rnd(3.5, 7),
      rnd(2.5, 5),
    );
  }
}
function rubble(x, z, r, n, col, y = 0) {
  const R = DES.rub;
  if (coastDist(x, z) < 1) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28,
      d = Math.sqrt(Math.random()) * r * 1.35,
      px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d,
      s = rnd(0.35, 1) ** 2 * 2.6 + 0.25,
      tp = tipoRota(s);
    dzQ.set(rnd(), rnd(), rnd(), rnd()).normalize();
    if (tp) {
      const c = { k: tp, s: medidaRota(tp, s * 0.8), c: [rnd(0.7, 1), rnd(0.7, 1), rnd(0.7, 1)].fill(rnd(0.7, 1.05)) };
      c.p = V3(px, landH(px, pz) + 0.12 + altoRota(c) + y * Math.max(0, 1 - d / r) * 0.8, pz);
      fijarRota(c, acostar(c, dzQ));
      continue;
    }
    const k = DES.rn++ % RUBN;
    dzM.compose(
      dzV.set(px, landH(px, pz) + 0.3 + s * 0.2 + y * Math.max(0, 1 - d / r) * 0.8, pz),
      dzQ,
      dzW.set(s * rnd(0.7, 1.6), s * rnd(0.35, 0.9), s * rnd(0.6, 1.3)),
    );
    R.setMatrixAt(k, dzM);
    const v = rnd(0.6, 1.15),
      b = Math.random() < 0.22;
    R.setColorAt(k, dzC.setRGB(col[0] * v * (b ? 1.05 : 1), col[1] * v * (b ? 0.62 : 1), col[2] * v * (b ? 0.5 : 1)));
  }
  R.count = Math.min(DES.rn, RUBN);
  R.instanceMatrix.needsUpdate = true;
  R.instanceColor.needsUpdate = true;
}
function scorch(x, z, r) {
  if (coastDist(x, z) < 1.5) return;
  const S = DES.sc,
    k = DES.sn++ % SCN;
  dzQ.setFromAxisAngle(AXU, Math.random() * 6.28);
  dzM.compose(dzV.set(x, landH(x, z) + 0.42, z), dzQ, dzW.set(r, 1, r));
  S.setMatrixAt(k, dzM);
  S.count = Math.min(DES.sn, SCN);
  S.instanceMatrix.needsUpdate = true;
}
function blaze(p, s, t) {
  if (DES.fi.length > 34) DES.fi.shift();
  DES.fi.push({ p, s, t, q: Math.random() });
}
function stepFire(dt) {
  for (let i = DES.fi.length - 1; i >= 0; i--) {
    const f = DES.fi[i];
    f.t -= dt;
    if (f.t <= 0) {
      DES.fi.splice(i, 1);
      continue;
    }
    const d = f.p.distanceTo(camera.position);
    if (d > 5200) continue;
    const k = f.s * Math.min(1, f.t / 14);
    f.q += dt * (d < 900 ? 15 : 6);
    while (f.q > 1) {
      f.q--;
      if (d < 900)
        emit(
          1,
          f.p.x + rnd(1.6 * k),
          f.p.y + rnd(0.2, 1.4),
          f.p.z + rnd(1.6 * k),
          rnd(1.4),
          rnd(4, 9),
          rnd(1.4),
          rnd(0.4, 0.9),
          rnd(1, 2.3) * k,
        );
      if (Math.random() < 0.55)
        emit(
          0,
          f.p.x + rnd(1.6),
          f.p.y + 2,
          f.p.z + rnd(1.6),
          P.fd.wind.x * 0.3 + rnd(1.6),
          rnd(6, 11),
          P.fd.wind.z * 0.3 + rnd(1.6),
          rnd(5, 9),
          rnd(1.8, 3.4) * k,
        );
    }
  }
}
