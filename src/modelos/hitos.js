/* ---------- Hitos ---------- */
function makeLandmarks() {
  const st = [],
    gl = [],
    em = [],
    sol = [];
  CITY.sol = sol;
  let ox = 0,
    oy = 0,
    oz = 0,
    rot = 0,
    cK = null,
    cN = 0;
  const addSol = (a) => {
      a[4] = cK;
      sol.push(a);
    },
    at = (k, r = 0) => {
      cK = k;
      const l = LM[k];
      ox = wx(l[0]);
      oz = wz(l[1]);
      oy = Math.max(landH(ox, oz), 3) - 0.2;
      rot = r;
    };
  const put = (g, c, L = st) => {
    g = g.index ? g : g;
    g.rotateY(-rot);
    g.translate(ox, oy, oz);
    g.userData.c = new THREE.Color(c);
    g.userData.k = cK;
    L.push(g);
    return g;
  };
  const box = (w, h, d, x, y, z, c, L, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return put(g, c, L);
  };
  const cyl = (r0, r1, h, x, y, z, c, L, s = 24) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, s);
    g.translate(x, y + h / 2, z);
    return put(g, c, L);
  };
  const sph = (r, x, y, z, c, L, sy = 1, half) => {
    const g = new THREE.SphereGeometry(r, 28, 18, 0, 6.2832, 0, half ? Math.PI / 2 : Math.PI);
    g.scale(1, sy, 1);
    g.translate(x, y, z);
    return put(g, c, L);
  };
  const solid = (r, h) => addSol([ox, oz, r, oy + h]);
  /* cuerpo con ventanas, cornisas y zocalo: nx y nz ventanas por cara, r filas */
  const fac = (w, h, d, x, y, z, c, nx, nz, r, o = {}) => {
    const wc = o.w || 0x2a3036,
      tr = o.t || 0xe9e4d8,
      rh = (h - 1.6) / r;
    box(w, h, d, x, y, z, c);
    box(w + 0.5, 0.5, d + 0.5, x, y + h - 0.5, z, tr);
    box(w + 0.25, 1, d + 0.25, x, y, z, o.z || 0x8f897c);
    for (let q = 1; q < r; q++) box(w + 0.24, 0.16, d + 0.24, x, y + 1.1 + q * rh, z, tr);
    for (let q = 0; q < r; q++) {
      const wy = y + 1.4 + q * rh,
        wh = rh * 0.62;
      for (let i = 0; i < nx; i++) {
        const px = x + ((i + 0.5) / nx - 0.5) * (w - 1.2);
        box(((w - 1.2) / nx) * 0.46, wh, d + 0.12, px, wy, z, wc, gl);
      }
      for (let i = 0; i < nz; i++) {
        const pz = z + ((i + 0.5) / nz - 0.5) * (d - 1.2);
        box(w + 0.12, wh, ((d - 1.2) / nz) * 0.46, x, wy, pz, wc, gl);
      }
    }
  };
  const cols = (n, r, h, x0, z0, x1, z1, y, c) => {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5,
        x = lerp(x0, x1, t),
        z = lerp(z0, z1, t);
      cyl(r * 0.86, r, h, x, y, z, c, st, 12);
      box(r * 2.5, 0.35, r * 2.5, x, y + h, z, c);
      box(r * 2.6, 0.3, r * 2.6, x, y, z, c);
    }
  };
  const ped = (w, h, d, x, y, z, c, ry) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    g.rotateY(ry || 0);
    g.translate(x, y, z);
    put(g, c);
  };
  // Obelisco (67 m) con Plaza de la Republica
  at('obelisco');
  cyl(22, 22.4, 0.7, 0, 0, 0, 0xb9b2a4, st, 40);
  cyl(17, 17.2, 0.5, 0, 0.6, 0, 0x5d7c3e, st, 40);
  {
    const g = new THREE.CylinderGeometry(1.75 * 1.414, 2.4 * 1.414, 32, 4);
    g.rotateY(Math.PI / 4);
    g.translate(0, 17, 0);
    put(g, 0xeeeae0);
    const t = new THREE.ConeGeometry(1.75 * 1.414, 2.8, 4);
    t.rotateY(Math.PI / 4);
    t.translate(0, 34.4, 0);
    put(t, 0xeeeae0);
    box(0.5, 0.8, 0.1, 0, 31.2, 1.82, 0x222222);
    box(0.5, 0.8, 0.1, 0, 31.2, -1.82, 0x222222);
  }
  solid(2.4, 36);
  // Casa Rosada
  at('rosada', -0.06);
  {
    const c = 0xd9958c,
      o = { t: 0xf0d6cf, z: 0xb9b0a6 };
    fac(17, 10.5, 44, 1, 0, 0, c, 5, 13, 3, o);
    fac(21, 12.4, 13, 0, 0, -15.5, c, 6, 4, 3, o);
    fac(21, 12.4, 13, 0, 0, 15.5, c, 6, 4, 3, o);
    fac(6, 13.6, 7, -8.2, 0, 0, c, 1, 1, 2, o);
    box(1, 9, 4, -11, 0, 0, 0x4a2c29);
    const a = new THREE.CylinderGeometry(2, 2, 1, 20, 1, false, 0, Math.PI);
    a.rotateZ(Math.PI / 2);
    a.rotateX(-Math.PI / 2);
    a.translate(-11.05, 9, 0);
    put(a, 0x4a2c29);
    box(9, 0.5, 9, -8, 13.6, 0, 0xf0d6cf);
    for (const z of [-15.5, 15.5]) {
      box(12, 1.6, 8, 0, 12.4, z, 0x7c807e);
    }
    cyl(0.06, 0.1, 9, -8, 14, 0, 0xe8e8e8, st, 6);
    box(0.05, 1.5, 2.6, -8, 21, 1.4, 0x8cc4ea);
    box(0.06, 0.5, 2.6, -8, 21.5, 1.4, 0xf8f8f8);
    cols(6, 0.3, 4.4, -11.2, -20.5, -11.2, -10.5, 4.6, 0xf0d6cf);
    cols(6, 0.3, 4.4, -11.2, 10.5, -11.2, 20.5, 4.6, 0xf0d6cf);
    solid(20, 13);
  }
  // Congreso
  at('congreso', 0.05);
  {
    const c = 0xc9c6b8,
      o = { t: 0xe6e3d8, z: 0x9c988a };
    fac(34, 12.6, 25, -5, 0, 0, c, 11, 8, 3, o);
    fac(9, 14.4, 17, 12, 0, 0, 0xd6d3c6, 2, 5, 3, o);
    for (let q = 0; q < 6; q++) box(1.2, 0.5 + (5 - q) * 0.5, 17 - q * 0.3, 18.6 + q * 1.1, 0, 0, 0xd8d4c8);
    cols(8, 0.5, 8.6, 17.8, -7.2, 17.8, 7.2, 3.2, 0xece9de);
    box(4, 1, 17.4, 16.9, 12.2, 0, 0xe6e3d8);
    ped(16.6, 3.2, 3.6, 16.9, 13.2, 0, 0xdedace, Math.PI / 2);
    for (const z of [-9.5, 9.5]) {
      cyl(1.6, 1.8, 3, 11, 14.4, z, c, st, 12);
      sph(1.7, 11, 17.4, z, 0x5f8f7c, st, 1.2, true);
    }
    fac(18, 3.4, 18, -2, 12.6, 0, c, 6, 6, 1, o);
    cyl(8, 8.4, 9, -2, 15.6, 0, c);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      cyl(0.34, 0.38, 7, -2 + Math.cos(a) * 8.7, 16.4, Math.sin(a) * 8.7, 0xece9de, st, 8);
      const g = new THREE.BoxGeometry(0.2, 4.6, 1);
      g.translate(8.15, 19.8, 0);
      g.rotateY(a + 0.157);
      g.translate(-2, 0, 0);
      put(g, 0x2a3036, gl);
    }
    cyl(9.2, 9.2, 0.7, -2, 23.6, 0, 0xe6e3d8);
    sph(7.8, -2, 24.2, 0, 0x5f8f7c, st, 1.42, true);
    for (let i = 0; i < 16; i++) {
      const g = new THREE.TorusGeometry(7.86, 0.14, 4, 14, Math.PI / 2);
      g.scale(1, 1.42, 1);
      g.rotateY((i * Math.PI) / 8);
      g.translate(-2, 24.2, 0);
      put(g, 0x7fae9a);
    }
    cyl(1.5, 1.7, 3.6, -2, 35, 0, 0xdedace, st, 12);
    for (let i = 0; i < 6; i++) box(0.3, 2.2, 3.5, -2, 35.8, 0, 0x2a3036, gl, i * 1.047);
    cyl(0.06, 1.5, 4.6, -2, 38.6, 0, 0x5f8f7c, st, 12);
    solid(19, 16);
  }
  // Kavanagh
  at('kavanagh', 0.6);
  {
    const c = 0xd9d3c6;
    box(9, 50, 9, 0, 0, 0, c);
    box(18, 40, 7, 0, 0, 1, c);
    box(26, 30, 6, 0, 0, 2, c);
    box(7, 36, 20, 0, 0, 3, c);
    box(34, 20, 6, 0, 0, 3, c);
    box(6, 24, 30, 0, 0, 3, c);
    box(5, 57, 5, 0, 0, 0, c);
    for (let f = 1; f < 26; f++) {
      box(25.2, 0.5, 6.12, 0, f * 1.55 * 0.72, 2, 0x6f7478);
    }
    solid(13, 50);
  }
  // Torre Monumental
  at('ingleses', 0.5);
  {
    box(9, 2, 9, 0, 0, 0, 0xc9bfa8);
    box(4.6, 24, 4.6, 0, 0, 0, 0x9c5140);
    for (const y of [2, 12, 22]) box(5.2, 1, 5.2, 0, y, 0, 0xd8cfba);
    box(5, 5.5, 5, 0, 23, 0, 0xd8cfba);
    for (const a of [0, 1, 2, 3]) {
      const g = new THREE.CylinderGeometry(1.7, 1.7, 0.3, 24);
      g.rotateX(Math.PI / 2);
      g.translate(0, 25.8, 2.6);
      g.rotateY((a * Math.PI) / 2);
      put(g, 0xfaf6e8, em);
    }
    cyl(0.6, 2.4, 6, 0, 28.5, 0, 0x6d8f7f, st, 8);
    cyl(0.05, 0.3, 4, 0, 34.5, 0, 0x6d8f7f);
    solid(3, 34);
  }
  // Planetario
  at('planetario');
  {
    cyl(24, 24, 0.4, 0, 0.2, 0, 0x55666a, gl, 48);
    sph(9.5, 0, 12, 0, 0xd4d8da, gl, 0.82);
    cyl(11.5, 10.5, 2.4, 0, 9.2, 0, 0xc9cdd0, st, 40);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094,
        g = new THREE.BoxGeometry(1.2, 11, 3.6);
      g.rotateZ(0.38);
      g.translate(9.4, 5, 0);
      g.rotateY(a);
      put(g, 0xbfc3c4);
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      const g = new THREE.SphereGeometry(0.42, 8, 6);
      g.translate(Math.cos(a) * 9.1, 14.6, Math.sin(a) * 9.1);
      put(g, 0x9fd8ff, em);
    }
    solid(11, 20);
  }
  // El Remolino: escultura inventada para el juego, cuatro cintas de acero que suben girando
  at('remolino');
  {
    cyl(12, 12, 0.5, 0, 0.2, 0, 0x4a5d60, gl, 40);
    cyl(2.6, 3.2, 1.1, 0, 0.5, 0, 0x8b8f90, st, 24);
    for (let i = 0; i < 4; i++) {
      const n = 26,
        v = [],
        ix = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n,
          a = i * 1.571 + t * 4.1,
          r = 1.6 + 5.2 * Math.sin(0.25 + t * 2.75),
          y = 1.4 + 13.5 * t,
          w = 0.35 + 1.15 * Math.sin(Math.PI * (0.12 + t * 0.8));
        for (const q of [-1, 0, 1]) v.push(Math.cos(a) * (r - q * 0.35), y + q * w, Math.sin(a) * (r - q * 0.35));
        if (k < n)
          for (let q = 0; q < 2; q++) {
            const b = k * 3 + q;
            ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b, b + 1, b + 3, b + 1, b + 4, b + 3);
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setIndex(ix);
      const h = g.toNonIndexed();
      h.computeVertexNormals();
      h.setIndex([...Array(h.attributes.position.count).keys()]);
      put(h, i % 2 ? 0xb8683a : 0xd9dee0, gl);
    }
    for (let i = 0; i < 8; i++) sph(0.3, Math.cos(i * 0.785) * 10.6, 0.8, Math.sin(i * 0.785) * 10.6, 0xffd9a0, em, 1);
    solid(8, 15);
  }
  // Estadios
  const stadium = (k, r, a, b, h, c1, c2, steep) => {
    at(k, r);
    const n = 56,
      mk = (r0, y0, r1, y1, col, lo = 0, hi = n) => {
        const v = [],
          ix = [];
        for (let i = lo; i <= hi; i++) {
          const t = (i / n) * 6.2832,
            cx = Math.cos(t),
            sz = Math.sin(t),
            e = Math.pow(Math.pow(Math.abs(cx), 3) + Math.pow(Math.abs(sz), 3), -1 / 3);
          v.push(cx * e * (a + r0), y0, sz * e * (b + r0), cx * e * (a + r1), y1, sz * e * (b + r1));
        }
        for (let i = 0; i < hi - lo; i++) {
          const q = i * 2;
          ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setIndex(ix);
        const m = g.toNonIndexed();
        m.computeVertexNormals();
        const ii = [];
        for (let q = 0; q < m.attributes.position.count; q++) ii.push(q);
        m.setIndex(ii);
        put(m, col);
      };
    const w = steep ? 9 : 20;
    const sh = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex(),
      NT = 9;
    for (let q = 0; q < NT; q++) {
      const t0 = q / NT,
        t1 = (q + 1) / NT,
        lo = t0 * w * 0.97,
        hi2 = t1 * w * 0.97,
        cc_ = q < NT * 0.45 ? c1 : c2,
        y0 = q < NT * 0.45 ? 0.8 + t0 * h * 0.95 : h * 0.06 + t0 * h,
        y1 = q < NT * 0.45 ? 0.8 + t1 * h * 0.95 : h * 0.06 + t1 * h * 0.94;
      if (q === Math.ceil(NT * 0.45)) mk(lo, y0 - h * 0.1, lo + 0.1, y0, 0xd8d8d4);
      mk(lo, y0, lo + (hi2 - lo) * 0.55, y0 + 0.12, sh(cc_, 0.62));
      mk(lo + (hi2 - lo) * 0.55, y0 + 0.12, hi2, y1, sh(cc_, q % 2 ? 1 : 0.88));
    }
    mk(w * 0.97, h, w + 1.2, h + 0.5, 0xe4e2dc);
    mk(w + 1.2, h + 0.5, w + 1.2, h * 0.86, 0xdcd9d0);
    for (const [y0, y1, c] of [
      [0.84, 0.6, 0x4b4f52],
      [0.6, 0.52, 0xd2cec4],
      [0.52, 0.28, 0x43474a],
      [0.28, 0.2, 0xd2cec4],
      [0.2, 0, 0x5a5652],
    ])
      mk(w + (c > 0xc00000 ? 1.2 : 0.5), h * y0, w + (c > 0xc00000 ? 1.2 : 0.5), h * y1, c);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * 6.2832,
        cx = Math.cos(t),
        sz = Math.sin(t),
        e = Math.pow(Math.pow(Math.abs(cx), 3) + Math.pow(Math.abs(sz), 3), -1 / 3),
        g = new THREE.BoxGeometry(0.9, h, 0.7);
      g.rotateY(-t);
      g.translate(cx * e * (a + w + 1), h / 2, sz * e * (b + w + 1));
      put(g, 0xcfcbc1);
    }
    const g = new THREE.BoxGeometry(a * 1.72, 0.5, b * 1.62);
    g.translate(0, 0.6, 0);
    put(g, 0x3f7d33);
    for (let i = -3; i < 4; i += 2) {
      const q = new THREE.BoxGeometry(a * 0.22, 0.5, b * 1.62);
      q.translate(i * a * 0.22, 0.63, 0);
      put(q, 0x4c8c3c);
    }
    const ln = new THREE.BoxGeometry(0.4, 0.5, b * 1.62);
    ln.translate(0, 0.68, 0);
    put(ln, 0xf2f2ee);
    const cc = new THREE.TorusGeometry(b * 0.24, 0.2, 4, 30);
    cc.rotateX(Math.PI / 2);
    cc.translate(0, 0.9, 0);
    put(cc, 0xf2f2ee);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      cyl(0.35, 0.6, h + 9, x * (a + w * 0.7), 0, z * (b + w * 0.7), 0x9a9da0, st, 8);
      const L = new THREE.BoxGeometry(5, 3, 0.6);
      L.translate(x * (a + w * 0.7), h + 9, z * (b + w * 0.7));
      put(L, 0xfff3d8, em);
    }
    addSol([ox, oz, a + w, oy + h * 0.8]);
  };
  stadium('river', 0.62, 30, 22, 14, 0xb9bcbe, 0xc23028);
  stadium('boca', 0.55, 27, 18, 17, 0x1c3f94, 0xf0b51a, 1);
  stadium('huracan', 0.2, 27, 19, 12, 0xd8d4cc, 0xb03028);
  stadium('sanlo', 0.75, 27, 19, 11, 0x27418f, 0xb5303a);
  stadium('velez', 0.1, 28, 20, 12, 0x2a4f9f, 0xdedfe0);
  stadium('racing', 0.3, 29, 22, 12, 0x8fc2e6, 0xf0f2f2);
  stadium('indep', 1.2, 27, 20, 12, 0xb3202a, 0xd23a3a);
  stadium('ferro', 0.3, 24, 16, 6, 0x2d6b3c, 0xd9d9d0);
  // Barolo, Colon, Retiro
  at('barolo', -0.05);
  {
    const c = 0xb9b1a0;
    box(12, 30, 18, 0, 0, 0, c);
    box(6, 42, 6, 0, 0, -4, c);
    cyl(2.4, 3, 6, 0, 42, -4, c, st, 8);
    sph(2.2, 0, 48, -4, 0xfff0c0, em, 1.1);
    solid(9, 48);
  }
  at('colon', -0.05);
  {
    const c = 0xcdbf9f,
      o = { t: 0xe6dcc2, z: 0xa39a84 };
    fac(27, 11.6, 32, 0, 0, 0, c, 9, 11, 3, o);
    fac(6, 13, 14, 12, 0, 0, 0xd6caab, 2, 5, 3, o);
    fac(18, 16.4, 23, -1, 0, 0, 0xc6b797, 6, 8, 4, o);
    cols(6, 0.35, 5, 15.3, -5.8, 15.3, 5.8, 6.4, 0xeee5cf);
    ped(23, 4.6, 18.6, -1, 16.4, 0, 0x707b74, Math.PI / 2);
    box(9, 3.2, 8, -4, 18.6, 0, 0x7f8984);
    solid(16, 19);
  }
  at('retiro', 0.62);
  {
    const o = { t: 0xe2dac6, z: 0x9d9685 };
    fac(56, 8, 12, 0, 0, 14, 0xcabfa8, 19, 4, 2, o);
    fac(12, 10.5, 14, 0, 0, 14.4, 0xd2c8b2, 3, 4, 2, o);
    for (const x of [-25, 25]) {
      fac(7, 10, 13.4, x, 0, 14, 0xd2c8b2, 2, 4, 2, o);
      sph(3, x, 10, 14, 0x6f7d78, st, 0.8, true);
    }
    for (const x of [-17, 0, 17]) {
      const g = new THREE.CylinderGeometry(8, 8, 60, 24, 1, false, -Math.PI / 2, Math.PI);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 2.5, -22);
      put(g, 0x8b979b, gl);
      for (let i = 0; i < 13; i++) {
        const t = new THREE.TorusGeometry(8.06, 0.16, 4, 18, Math.PI);
        t.translate(x, 2.5, 8 - i * 5);
        put(t, 0x4f5a60);
      }
      box(1.2, 0.5, 60, x, 10.4, -22, 0x4f5a60);
      box(0.6, 2.8, 60, x - 8, 0, -22, 0xb9b09c);
      box(0.6, 2.8, 60, x + 8, 0, -22, 0xb9b09c);
    }
    sph(5, 0, 10.4, 14, 0x7f8d88, st, 0.95, true);
    cyl(0.6, 0.8, 2, 0, 15, 14, 0xd8d0bc, st, 8);
    solid(22, 9);
  }
  // Palacio Libertad (ex Correo Central)
  at('cck', -0.08);
  {
    const c = 0xcfc6b2,
      o = { t: 0xe8e1d0, z: 0x9b9484 };
    fac(34, 21, 58, 0, 0, 0, c, 10, 17, 6, o);
    fac(38, 23.5, 12, 0, 0, -22, 0xd6cebb, 10, 4, 6, o);
    fac(38, 23.5, 12, 0, 0, 22, 0xd6cebb, 10, 4, 6, o);
    cols(9, 0.6, 11, 18.6, -13, 18.6, 13, 5, 0xefe9da);
    box(3, 1.2, 29, 18, 16.6, 0, 0xefe9da);
    ped(56, 6, 32, 0, 21, 0, 0x4e5a60, Math.PI / 2);
    for (const z of [-22, 22]) {
      const g = new THREE.CylinderGeometry(9, 27, 6.5, 4);
      g.rotateY(Math.PI / 4);
      g.scale(1, 1, 0.33);
      g.translate(0, 26.7, z);
      put(g, 0x4e5a60);
    }
    box(14, 7, 12, 0, 25, 0, 0x9fc0cc, gl);
    solid(24, 27);
  }
  // Facultad de Derecho
  at('derecho', 0.5);
  {
    const c = 0xb9b3a4,
      o = { t: 0xcfc9ba, z: 0xa8a396 };
    fac(62, 13, 26, 0, 0, -6, c, 18, 7, 3, o);
    fac(26, 16, 40, 0, 0, -6, c, 7, 10, 3, o);
    box(48, 1, 9, 0, 0, 12, 0xc9c4b7);
    for (let q = 0; q < 6; q++) box(46 - q * 0.8, 0.45 * (6 - q), 1.3, 0, 0, 17 + q * 1.2, 0xd8d4c8);
    cols(14, 0.95, 12, -20, 14.4, 20, 14.4, 2.6, 0xd2ccbd);
    box(44, 2.2, 6, 0, 15, 13, 0xc9c3b4);
    solid(26, 17);
  }
  // Biblioteca Nacional
  at('biblio', 0.5);
  {
    const c = 0xb3aea4;
    for (const [x, z] of [
      [-7, -5],
      [7, -5],
      [-7, 5],
      [7, 5],
    ])
      box(4, 13, 4, x, 0, z, 0x9c978d);
    fac(26, 4.4, 20, 0, 12.6, 0, c, 14, 11, 1, { t: 0xa8a398, z: 0x99948a });
    fac(30, 4.4, 24, 0, 17, 0, c, 16, 13, 1, { t: 0xa8a398, z: 0x99948a });
    fac(26, 3.4, 20, 0, 21.4, 0, c, 14, 11, 1, { t: 0xa8a398, z: 0x99948a });
    box(9, 28, 6, 0, 0, 0, 0xa7a298);
    box(34, 1, 28, 0, 0, 0, 0x8f8b82);
    solid(15, 26);
  }
  // Mercado de Abasto
  at('abasto', 0.06);
  {
    box(52, 9, 30, 0, 0, 0, 0xb7b0a2);
    for (let i = -2; i < 3; i++) {
      const R_ = i ? 5 : 7,
        g = new THREE.CylinderGeometry(R_, R_, 32, 22, 1, false, -Math.PI / 2, Math.PI);
      g.rotateX(-Math.PI / 2);
      g.translate(i * 11.4, i ? 9 : 10, 0);
      put(g, 0xb9b3a6);
      const f = new THREE.CylinderGeometry(R_ * 0.82, R_ * 0.82, 32.6, 22, 1, false, -Math.PI / 2, Math.PI);
      f.rotateX(-Math.PI / 2);
      f.translate(i * 11.4, i ? 9 : 10, 0);
      put(f, 0x35474f, gl);
      for (let k = -2; k < 3; k++) box(0.4, 7, 32.9, i * 11.4 + k * R_ * 0.3, 2, 0, 0xd6d0c2);
      box(R_ * 1.7, 5, 32.5, i * 11.4, 2.4, 0, 0x35474f, gl);
    }
    solid(24, 15);
  }
  // Hipodromo de Palermo
  at('hipo', 0.64);
  {
    oy += 1.5;
    const ring = (a, b, r0, r1, y, col) => {
      const s = new THREE.Shape(),
        P2 = 6.2832;
      const pt = (r, t) => {
        const x = Math.cos(t) * r,
          z = Math.sin(t) * r;
        return [x + Math.sign(Math.cos(t)) * a, z];
      };
      for (let i = 0; i <= 64; i++) {
        const p = pt(r1, (i / 64) * P2);
        i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]);
      }
      if (r0) {
        const h = new THREE.Path();
        for (let i = 0; i <= 64; i++) {
          const p = pt(r0, (-i / 64) * P2);
          i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]);
        }
        s.holes.push(h);
      }
      const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, y - 2.7, 0);
      put(g, col);
    };
    ring(95, 0, 0, 62, 0.25, 0x5f7d3c);
    ring(95, 0, 62, 73, 0.32, 0xb59a72);
    ring(95, 0, 50, 58, 0.32, 0x4f7a35);
    ring(95, 0, 73, 73.5, 0.9, 0xf2f2ee);
    ring(95, 0, 61.4, 61.8, 0.9, 0xf2f2ee);
    for (let i = -1; i < 2; i++) {
      fac(38, 7, 9, i * 46, 0, 84, 0xdcd6c6, 14, 3, 2, { t: 0xefeade });
      const r = new THREE.BoxGeometry(40, 0.5, 14);
      r.rotateX(0.12);
      r.translate(i * 46, 10.4, 81);
      put(r, 0x7c8488);
      for (let q = 0; q < 5; q++) box(38, 0.9, 1.2, i * 46, 1 + q * 1.1, 74.8 + q * 1.1, q % 2 ? 0xcfcac0 : 0xb8b3a8);
    }
    solid(1, 1);
  }
  // Metrobus de la 9 de Julio: estaciones sobre los andenes centrales
  {
    oy = 0;
    rot = 0;
    for (const [ax, az, bx, bz, s] of CITY.nine || []) {
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 34) continue;
      const ux = (bx - ax) / L,
        uz = (bz - az) / L,
        mx_ = (ax + bx) / 2,
        mz_ = (az + bz) / 2,
        nx = -uz * s,
        nz = ux * s;
      ox = mx_ + nx * 7.1;
      oz = mz_ + nz * 7.1;
      oy = landH(ox, oz) + 0.15;
      rot = Math.atan2(uz, ux);
      cK = 'mb' + cN++;
      addSol([ox - ux * 8, oz - uz * 8, 3.6, oy + 3.4], 0);
      addSol([ox, oz, 3.6, oy + 3.4]);
      addSol([ox + ux * 8, oz + uz * 8, 3.6, oy + 3.4]);
      box(24, 0.35, 2.4, 0, 0, 0, 0xb9b6ae);
      box(23, 0.22, 3, 0, 3.1, 0, 0xe9ecec);
      for (let i = -4; i < 5; i++) box(0.16, 2.9, 0.16, i * 2.7, 0.3, 0, 0x5d6468);
      box(20, 1.6, 0.06, 0, 0.9, 0, 0x9fc4d0, gl);
      box(5, 0.5, 0.1, -7, 2.4, 1.3, 0xf2b61c, em);
    }
  }
  // Torre Espacial (Parque de la Ciudad)
  at('espacial');
  {
    cyl(1.7, 3.4, 92, 0, 0, 0, 0xd4d6d6, st, 14);
    cyl(9, 5, 4, 0, 62, 0, 0xb9bfc3, gl, 24);
    cyl(9, 9, 1.5, 0, 66, 0, 0xe2e4e4, st, 24);
    cyl(6, 9, 2, 0, 67.5, 0, 0xb9bfc3, gl, 24);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.BoxGeometry(1, 48, 1.4);
      g.rotateZ(0.2);
      g.translate(8, 22, 0);
      g.rotateY(i * 2.094);
      put(g, 0xc9cccc);
    }
    cyl(0.1, 0.6, 18, 0, 92, 0, 0xd05040, st, 8);
    solid(4, 100);
  }
  // Alvear Tower
  at('alvear', -0.12);
  {
    const g = new THREE.CylinderGeometry(6.4, 7.4, 116, 6);
    g.translate(0, 58, 0);
    put(g, 0x9fb4c0, gl);
    for (let i = 1; i < 38; i++)
      cyl(6.5 + (1 - i / 38) * 0.95, 6.5 + (1 - i / 38) * 0.97, 0.35, 0, i * 3.05, 0, 0xe4e6e6, st, 6);
    cyl(0.2, 0.5, 12, 0, 116, 0, 0xdddddd, st, 6);
    solid(8, 118);
  }
  // Puente de la Mujer: tablero, mastil inclinado y obenques
  at('mujer', -0.06);
  {
    oy = 2.2;
    box(82, 0.7, 3.4, 0, 1, 0, 0xe9e9e6);
    const m = new THREE.CylinderGeometry(0.35, 1.3, 26, 10);
    m.translate(0, 13, 0);
    m.rotateZ(0.67);
    m.translate(9, 1.4, 1.2);
    put(m, 0xf3f3f0);
    addSol([ox + 8, oz, 3, 24]);
    addSol([ox - 12, oz, 4, 5]);
    for (let i = 0; i < 15; i++) {
      const t = 0.25 + (i / 15) * 0.73,
        px = 9 - Math.sin(0.67) * 26 * t,
        py = 1.4 + Math.cos(0.67) * 26 * t,
        dx = -4 - i * 1.8,
        L = Math.hypot(dx - px, py - 1.5),
        g = new THREE.CylinderGeometry(0.05, 0.05, L, 4);
      g.rotateZ(Math.atan2(px - dx, py - 1.5) * -1);
      g.translate((px + dx) / 2, (py + 1.5) / 2, 0.8);
      put(g, 0xe0e0e0);
    }
    cyl(3, 3, 3, 8, -2.5, 0, 0xb9b9b4);
  }
  // Puente Nicolas Avellaneda (transbordador)
  at('transb', 0.75);
  {
    oy = 1;
    const c = 0x7c2f2a;
    for (const x of [-24, 24]) for (const z of [-3, 3]) for (const q of [-2, 2]) box(0.9, 27, 0.9, x + q, 0, z, c);
    for (const y of [23, 26.4]) for (const z of [-3, 3]) box(58, 0.7, 0.7, 0, y, z, c);
    for (let i = -9; i < 10; i++)
      for (const z of [-3, 3]) {
        const g = new THREE.BoxGeometry(0.35, 4.4, 0.35);
        g.rotateZ(i % 2 ? 0.75 : -0.75);
        g.translate(i * 3, 25, z);
        put(g, c);
      }
    box(58, 0.3, 6, 0, 22.6, 0, 0x54504c);
  }
  // Aeroparque: terminal, torre, hangares y aviones
  {
    cK = 'terminal';
    const c = RWY.dx,
      s = RWY.dz;
    rot = Math.atan2(s, c);
    ox = (RWY.ax + RWY.bx) / 2;
    oz = (RWY.az + RWY.bz) / 2;
    oy = 3.4;
    box(210, 6, 15, 60, 0, 66, 0xd9dcdc);
    box(212, 0.8, 19, 60, 6, 65, 0xeef0f0);
    box(208, 3.4, 15.4, 60, 1.6, 66, 0x35505c, gl);
    cyl(1.6, 2, 19, -60, 0, 72, 0xcfd2d2);
    cyl(3.4, 2.4, 3.4, -60, 19, 72, 0x3b5a68, gl, 12);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.CylinderGeometry(11, 11, 24, 20, 1, false, -Math.PI / 2, Math.PI);
      g.rotateX(-Math.PI / 2);
      g.scale(1, 0.6, 1);
      g.translate(-120 - i * 26, 0, 70);
      put(g, 0xaeb6ba);
    }
    for (let i = 0; i < 9; i++) {
      const x = -28 + i * 22,
        cs = [0x6db4e0, 0xf2f2f2, 0xd8d8d8, 0x3d5fa0][i % 4];
      const f = new THREE.CylinderGeometry(1, 1, 18, 14);
      f.rotateX(Math.PI / 2);
      f.translate(x, 2.4, 45);
      put(f, 0xf4f4f4);
      const n = new THREE.SphereGeometry(1, 14, 10);
      n.scale(1, 1, 2);
      n.translate(x, 2.4, 54);
      put(n, 0xf4f4f4);
      const w = new THREE.BoxGeometry(17, 0.25, 2.4);
      w.translate(x, 2, 45.5);
      put(w, 0xd5d8da);
      const t = new THREE.BoxGeometry(0.25, 4, 2.6);
      t.translate(x, 5, 36.8);
      put(t, cs);
      const h = new THREE.BoxGeometry(6, 0.2, 1.6);
      h.translate(x, 3, 36.6);
      put(h, 0xd5d8da);
      for (const q of [-3.4, 3.4]) {
        const e = new THREE.CylinderGeometry(0.55, 0.5, 2.4, 10);
        e.rotateX(Math.PI / 2);
        e.translate(x + q, 1.4, 46.6);
        put(e, 0xb8bcc0);
      }
    }
    addSol([ox + c * 60 - s * 66, oz + s * 60 + c * 66, 16, 10]);
  }
  // Barcos: portacontenedores, gruas del puerto, Buquebus, veleros
  const ship = (px, py, r, L, cont) => {
    cK = 'barco' + cN++;
    for (let i = -4; i < 5; i++)
      addSol([wx(px) + Math.cos(r) * L * 0.11 * i, wz(py) + Math.sin(r) * L * 0.11 * i, L * 0.075, 7]);
    ox = wx(px);
    oz = wz(py);
    oy = -0.6;
    rot = r;
    const g = new THREE.BoxGeometry(L, 5, L * 0.15, 8, 1, 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        k = sstep(L * 0.3, L * 0.5, x);
      p.setZ(i, p.getZ(i) * (1 - k * 0.95) * (p.getY(i) < 0 ? 0.8 : 1));
      if (p.getY(i) > 0) p.setX(i, x + k * 2.5);
    }
    g.computeVertexNormals();
    g.translate(0, 1.6, 0);
    put(g, cont ? [0x7a2320, 0x1f3f66, 0x20483a][Math.abs(px | 0) % 3] : 0xf4f5f5);
    if (cont) {
      box(L * 0.07, 11, L * 0.13, -L * 0.38, 4, 0, 0xeceae2);
      const R = rng(px | 0);
      for (let i = -5; i < 7; i++)
        for (let j = -2; j < 3; j++) {
          const h = 1 + ((R() * 4) | 0);
          for (let k = 0; k < h; k++)
            box(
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
      box(L * 0.7, 3, L * 0.13, -L * 0.04, 4, 0, 0xffffff);
      box(L * 0.66, 0.8, L * 0.132, -L * 0.04, 5, 0, 0x24506e, gl);
      box(L * 0.2, 2, L * 0.1, L * 0.1, 7, 0, 0xffffff);
    }
  };
  ship(1500, 622, -0.1, 95, 1);
  ship(1545, 645, -0.1, 80, 1);
  ship(1610, 712, -0.05, 90, 1);
  ship(1760, 1210, 0.7, 85, 1);
  ship(1950, 700, 0.5, 105, 1);
  ship(2150, 880, 0.6, 95, 1);
  ship(1518, 812, 1.3, 46, 0);
  ship(1780, 760, -2.5, 50, 0);
  for (const [px, py, r] of [
    [1440, 583, -0.1],
    [1450, 583, -0.1],
    [1488, 621, -0.1],
    [1500, 619, -0.1],
    [1556, 682, 1.5],
    [1700, 1150, 0.7],
    [1722, 1172, 0.7],
  ]) {
    cK = 'grua' + cN++;
    ox = wx(px);
    oz = wz(py);
    oy = 3;
    rot = r;
    addSol([ox, oz, 4.6, 24]);
    const c = 0xd4622a;
    for (const x of [-4, 4]) for (const z of [-4, 4]) box(0.8, 18, 0.8, x, 0, z, c);
    box(1.2, 1.4, 42, 0, 18, 4, c);
    box(0.7, 12, 0.7, 0, 19, -2, c);
    box(9, 0.8, 0.8, 0, 9, -4, c);
    box(3, 2.4, 3, 0, 19, -8, 0xe9e9e9);
  }
  {
    const R = rng(9);
    for (let i = 0; i < 46; i++) {
      const px = 1150 + R() * 900,
        py = 180 + R() * 620;
      cK = 'velero' + cN++;
      ox = wx(px);
      oz = wz(py);
      if (coastDist(ox, oz) > -80) continue;
      oy = 0;
      rot = R() * 6.28;
      const h = new THREE.SphereGeometry(1, 10, 6, 0, 6.2832, Math.PI / 2, Math.PI / 2);
      h.scale(3.4, 1.1, 1);
      h.translate(0, 0.8, 0);
      put(h, 0xf6f6f2);
      cyl(0.05, 0.08, 9, 0, 0.6, 0, 0xdddddd, st, 5);
      const v = [0.1, 1.6, 0, 0.1, 9.2, 0, -3, 1.6, 0.5, 0.3, 8.4, 0, 0.3, 1.2, 0, 3.3, 1, 0.4],
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v.concat(v), 3));
      g.setIndex([0, 1, 2, 3, 4, 5, 6, 8, 7, 9, 11, 10]);
      g.computeVertexNormals();
      put(g, 0xfcfbf6);
    }
  }
  const mS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    mG = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.13, metalness: 0.75 }),
    mE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
  mE.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.fragmentShader =
      'uniform float uNight;\n' +
      s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(.05+uNight*4.);');
  };
  [
    [st, mS],
    [gl, mG],
    [em, mE],
  ].forEach(([a, m]) => {
    const o = new THREE.Mesh(mergeG(a, true), m);
    {
      let s0 = 0;
      for (const g of a) {
        const k = g.userData.k,
          n = g.attributes.position.count;
        if (k) (LMD[k] || (LMD[k] = { pc: [], solids: [] })).pc.push({ g: o.geometry, s: s0, n });
        s0 += n;
      }
    }
    o.castShadow = o.receiveShadow = true;
    trocear(o, 1024, 140); // un hito que cae puede terminar a su propia altura de distancia
  });
  for (const s of sol) if (LMD[s[4]]) LMD[s[4]].solids.push(s);
  for (const k in LMD) {
    const L = LMD[k],
      S0 = L.solids;
    if (!S0.length) {
      delete LMD[k];
      continue;
    }
    let x = 0,
      z = 0;
    for (const s of S0) {
      x += s[0];
      z += s[1];
    }
    L.x = x / S0.length;
    L.z = z / S0.length;
    L.r = Math.max(...S0.map((s) => s[2] + Math.hypot(s[0] - L.x, s[1] - L.z)));
    L.ship = /^barco/.test(k);
    L.y = L.ship ? 0 : Math.max(landH(L.x, L.z), 3);
    L.n = LM[k]
      ? LM[k][3]
      : L.ship
        ? 'Barco'
        : /^grua/.test(k)
          ? 'Grúa del puerto'
          : /^mb/.test(k)
            ? 'Estación de Metrobus'
            : k === 'terminal'
              ? 'Terminal de Aeroparque'
              : k;
    L.mx = L.ship ? 230 : /^mb/.test(k) ? 60 : /^grua/.test(k) ? 110 : 150 + L.r * 15;
  }
  CITY.solids = (x, y, z, r) => {
    for (const s of sol)
      if (y - r < s[3] && (x - s[0]) ** 2 + (z - s[1]) ** 2 < (s[2] + r) ** 2) {
        HIT.k = s[4] || null;
        return s[3];
      }
    return 0;
  };
}
