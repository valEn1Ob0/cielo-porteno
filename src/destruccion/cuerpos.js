/* ===== Cuerpos rigidos: pedazos de edificio que caen, giran, chocan y se vuelven a partir ===== */
const CRP = { l: [], max: 36, id: 0 };
const CAS = { l: [], max: 620, me: null, seg: [] };
/* altura de escombros acumulados, en cuadrados de 2 unidades */
const MONT = new Map();
const mk_ = (x, z) => (Math.floor(x / 2) + 8192) * 16384 + Math.floor(z / 2) + 8192;
const pisoDe = (x, z) => {
  const g = groundH(x, z);
  return coastDist(x, z) < -1 ? -14 : g + (MONT.get(mk_(x, z)) || 0);
};
const _c1 = V3(),
  _c2 = V3(),
  _c3 = V3(),
  _c4 = V3(),
  _c5 = V3(),
  _cq = new THREE.Quaternion(),
  _ci = new THREE.Quaternion();

/* crea un cuerpo con los bloques g de la grilla o. de: cuerpo del que se partio, o null si salio de un edificio */
function cuerpo(v, o, g, de) {
  const [X, , Z] = v.n,
    com = V3();
  for (const a of g) com.add(cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _c1));
  com.divideScalar(g.length);
  let xx = 0,
    yy = 0,
    zz = 0;
  const pts = [];
  for (const a of g) {
    cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _c1).sub(com);
    xx += _c1.x * _c1.x;
    yy += _c1.y * _c1.y;
    zz += _c1.z * _c1.z;
    let n = 0;
    vecinos(v, a, (b) => (n += o[b] ? 1 : 0));
    if (n < 6)
      pts.push(
        V3(
          _c1.x + Math.sign(_c1.x || 1) * v.c[0] * 0.46,
          _c1.y + Math.sign(_c1.y || 1) * v.c[1] * 0.46,
          _c1.z + Math.sign(_c1.z || 1) * v.c[2] * 0.46,
        ),
      );
  }
  const n = g.length,
    e = (v.c[0] ** 2 + v.c[1] ** 2 + v.c[2] ** 2) / 18;
  const b = {
    v0: v,
    o,
    n,
    com,
    m: n,
    I: V3(yy + zz + n * e, xx + zz + n * e, xx + yy + n * e),
    pts: elegir(pts, 20),
    p: V3(),
    q: new THREE.Quaternion(),
    v: V3(),
    w: V3(),
    t: 0,
    rota: 0,
    aguanta: rnd(0.045, 0.13),
    quieto: 0,
    enfr: 0.12,
    ruido: 0,
    vista: false,
  };
  b.R = Math.max(...b.pts.map((q) => q.length()), 1);
  if (de) {
    b.q.copy(de.q);
    b.p.copy(com).sub(de.com).applyQuaternion(de.q).add(de.p);
    b.v.copy(de.v).add(_c2.copy(de.w).cross(_c1.copy(b.p).sub(de.p)));
    b.w.copy(de.w);
    b.t = de.t;
    b.rota = de.rota;
  } else {
    b.q.copy(v.q);
    b.p.copy(com).applyQuaternion(v.q);
    b.p.x += v.x;
    b.p.y += v.y;
    b.p.z += v.z;
  }
  const d = datosCajas(v, cajas(v, o), com);
  b.me = mallaBloques(d.n);
  const A = b.me.geometry.attributes;
  for (const k of ['aP', 'aS', 'aO', 'aQ', 'aD', 'aC']) A[k].array.set(d[k]);
  b.d = d;
  b.me.matrixAutoUpdate = false;
  colocar(b);
  scene.add(b.me);
  CRP.l.push(b);
  return b;
}
/* puntos de contacto bien repartidos: cada uno el mas alejado de los ya elegidos */
function elegir(p, n) {
  if (p.length <= n) return p;
  const r = [p.reduce((a, b) => (b.lengthSq() > a.lengthSq() ? b : a))],
    d = p.map((q) => q.distanceToSquared(r[0]));
  while (r.length < n) {
    let k = 0;
    for (let i = 1; i < d.length; i++) if (d[i] > d[k]) k = i;
    r.push(p[k]);
    for (let i = 0; i < p.length; i++) d[i] = Math.min(d[i], p[i].distanceToSquared(p[k]));
  }
  return r;
}
function colocar(b) {
  b.me.matrix.compose(b.p, b.q, _c5.set(1, 1, 1));
  b.me.matrixWorldNeedsUpdate = true;
}
function quitarCuerpo(b) {
  scene.remove(b.me);
  b.me.geometry.dispose();
  b.fin = true;
}

/* impulso en un punto de contacto con normal n y velocidad relativa: rebote chico y roce */
function contacto(b, r, n, hondo) {
  _c1.copy(b.w).cross(r).add(b.v);
  const vn = _c1.dot(n);
  const inv = (u) => {
    /* inercia inversa: se pasa al eje del cuerpo, se divide y se vuelve */
    _ci.copy(b.q).conjugate();
    return u.applyQuaternion(_ci).divide(b.I).applyQuaternion(b.q);
  };
  if (vn < 0) {
    const k =
        1 / b.m +
        _c3
          .copy(inv(_c2.copy(r).cross(n)))
          .cross(r)
          .dot(n),
      j = (-vn * (vn < -4 ? 1.12 : 1)) / k;
    b.v.addScaledVector(n, j / b.m);
    b.w.add(inv(_c2.copy(r).cross(n).multiplyScalar(j)));
    /* roce */
    _c4.copy(b.w).cross(r).add(b.v);
    _c4.addScaledVector(n, -_c4.dot(n));
    const vt = _c4.length();
    if (vt > 0.01) {
      _c4.divideScalar(vt);
      const kt =
          1 / b.m +
          _c3
            .copy(inv(_c2.copy(r).cross(_c4)))
            .cross(r)
            .dot(_c4),
        jt = Math.min(vt / kt, j * 0.62);
      b.v.addScaledVector(_c4, -jt / b.m);
      b.w.add(inv(_c2.copy(r).cross(_c4).multiplyScalar(-jt)));
    }
  }
  if (hondo > b.hondo) {
    b.hondo = hondo;
    b.hn.copy(n);
  }
  return -vn;
}
/* que tan adentro de un edificio sano esta un punto, y por donde sale */
function contraCaja(i, p, n) {
  const o = i * 4,
    P_ = CITY.P,
    D = CITY.D,
    c = Math.cos(P_[o + 3]),
    s = Math.sin(P_[o + 3]),
    dx = p.x - P_[o],
    dz = p.z - P_[o + 2],
    u = dx * c + dz * s,
    w = -dx * s + dz * c,
    a = D[o] / 2 - Math.abs(u),
    b = D[o + 2] / 2 - Math.abs(w),
    t = P_[o + 1] + D[o + 1] - p.y;
  if (a < 0 || b < 0 || t < 0 || p.y < P_[o + 1]) return 0;
  if (t < a * 1.6 && t < b * 1.6) return (n.set(0, 1, 0), t);
  if (a < b) return (n.set(Math.sign(u) * c, 0, Math.sign(u) * s), a);
  return (n.set(-Math.sign(w) * s, 0, Math.sign(w) * c), b);
}
function contraVolumen(v, p, n) {
  if (!dentroDe(v, p.x, p.y, p.z)) return 0;
  const { x, y, z } = BQ,
    l = aLocal(v, p, _g3),
    f = [(l.x + v.D[0] / 2) / v.c[0] - x, l.y / v.c[1] - y, (l.z + v.D[2] / 2) / v.c[2] - z],
    vac = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= v.n[0] || j >= v.n[1] || k >= v.n[2] || !v.o[ixB(v, i, j, k)];
  let m = 1e9,
    q = null;
  const ve = (d, ok, a, b, c) => {
    if (ok && d < m) {
      m = d;
      q = [a, b, c];
    }
  };
  ve((1 - f[1]) * v.c[1] * 0.6, vac(x, y + 1, z), 0, 1, 0);
  ve(f[0] * v.c[0], vac(x - 1, y, z), -1, 0, 0);
  ve((1 - f[0]) * v.c[0], vac(x + 1, y, z), 1, 0, 0);
  ve(f[2] * v.c[2], vac(x, y, z - 1), 0, 0, -1);
  ve((1 - f[2]) * v.c[2], vac(x, y, z + 1), 0, 0, 1);
  if (!q) return (n.set(0, 1, 0), 0.3);
  n.set(q[0] * v.ca - q[2] * v.sa, q[1], q[0] * v.sa + q[2] * v.ca);
  return m;
}
const _cn = V3(),
  _cr = V3(),
  _cp = V3();
function moverCuerpo(b, dt) {
  /* vecinos posibles, una vez por cuadro */
  const cer = [],
    ce2 = [];
  nearB(b.p.x, b.p.z, b.R, (k) => {
    const o = k * 4;
    if (CITY.D[o + 1] > 0.4 && CITY.P[o + 1] + CITY.D[o + 1] > b.p.y - b.R - 1) cer.push(k);
  });
  for (const v of BLQ.v.values())
    if (v.vivos && Math.hypot(v.x - b.p.x, v.z - b.p.z) < v.r + b.R && v.y + v.D[1] > b.p.y - b.R) ce2.push(v);
  const N = 2,
    h = dt / N;
  let golpe = 0,
    gp = null,
    gv = null,
    gk = -1;
  for (let s = 0; s < N; s++) {
    b.v.y -= GRAV * 1.35 * h;
    b.v.multiplyScalar(1 - 0.04 * h);
    b.w.multiplyScalar(1 - 0.25 * h);
    const wl = b.w.length();
    if (wl > 5) b.w.multiplyScalar(5 / wl);
    b.p.addScaledVector(b.v, h);
    if (wl > 1e-4) b.q.premultiply(_cq.setFromAxisAngle(_c1.copy(b.w).normalize(), Math.min(wl, 5) * h)).normalize();
    b.hondo = 0;
    b.hn = b.hn || V3();
    let toca = 0;
    for (const l of b.pts) {
      _cr.copy(l).applyQuaternion(b.q);
      _cp.copy(b.p).add(_cr);
      const g = pisoDe(_cp.x, _cp.z);
      let d = 0,
        k = -1,
        vo = null;
      if (_cp.y < g) {
        d = g - _cp.y;
        _cn.set(0, 1, 0);
      } else {
        for (const i of cer) {
          d = contraCaja(i, _cp, _cn);
          if (d) {
            k = i;
            break;
          }
        }
        if (!d)
          for (const v of ce2) {
            d = contraVolumen(v, _cp, _cn);
            if (d) {
              vo = v;
              break;
            }
          }
      }
      if (!d) continue;
      toca++;
      const vi = contacto(b, _cr, _cn, d);
      if (vi > golpe) {
        golpe = vi;
        gp = _cp.clone();
        gv = vo;
        gk = k;
      }
    }
    if (b.hondo > 0) b.p.addScaledVector(b.hn, Math.min(b.hondo, 1.4) * 0.45);
    b.toca = toca;
  }
  b.t += dt;
  b.enfr -= dt;
  b.ruido -= dt;
  if (
    b.rota < 2 &&
    b.n > 60 &&
    b.t > 0.7 &&
    1 - _c1.copy(AXU).applyQuaternion(b.q).y > b.aguanta * (1 + b.rota * 2.5)
  ) {
    if (partirTorre(b)) return;
  }
  if (golpe > 3.5) choqueCuerpo(b, golpe, gp, gk, gv);
  if (b.fin) return;
  /* quieto: pasa a ser parte del paisaje */
  const e = b.v.lengthSq() + b.w.lengthSq() * b.R * 0.4;
  b.quieto = b.toca && e < 1.1 ? b.quieto + dt : 0;
  if (b.p.y < -9) {
    onda(b.p.x, b.p.z, 1.2);
    return quitarCuerpo(b);
  }
  if (b.quieto > 0.45 || b.t > 22) return asentar(b);
  if (coastDist(b.p.x, b.p.z) < 0 && b.p.y - b.R < 1 && !b.moj) {
    b.moj = true;
    splash(b.p, clamp(b.n / 60, 0.6, 3.4), b.v);
    ev('agua', b.p.clone(), clamp(b.n / 80, 0.8, 2.4));
  }
  if (b.moj) {
    b.v.multiplyScalar(Math.exp(-1.6 * dt));
    b.w.multiplyScalar(Math.exp(-1.2 * dt));
  }
  colocar(b);
  if (b.v.lengthSq() > 30 && Math.random() < 0.35) {
    _c1
      .copy(b.pts[(Math.random() * b.pts.length) | 0])
      .applyQuaternion(b.q)
      .add(b.p);
    emit(8, _c1.x, _c1.y, _c1.z, b.v.x * 0.2, b.v.y * 0.1, b.v.z * 0.2, 2.2, 1.5);
  }
}
/* un golpe fuerte rompe el pedazo, y tambien contra lo que choco */
function choqueCuerpo(b, vn, p, k, v) {
  const masa = b.n * b.v0.c[0] * b.v0.c[1] * b.v0.c[2],
    e = vn * Math.min(1, masa / 700 + 0.25);
  if (b.ruido <= 0) {
    b.ruido = 0.22;
    ev(masa > 260 ? 'derrumbe' : 'roto', p.clone(), clamp(masa / 1400, 0.35, 1.4));
    dust(p.x, p.y + 0.6, p.z, clamp(b.R * 0.5, 1.5, 9), clamp(e * 0.9, 2, 12) | 0);
    const d = p.distanceTo(camera.position);
    if (d < 300 && masa > 200) camS.sh = Math.max(camS.sh, clamp(e / 16, 0.1, 1.1) * (1 - d / 300));
  }
  if (vn < 5.5 || b.enfr > 0) return;
  b.enfr = 0.16;
  /* lo golpeado */
  const rc = clamp(0.9 + e * 0.17, 1.2, 5);
  if (DES.chain < 40) {
    DES.chain += 1;
    if (v) romper(v, p, rc, 0.35);
    else if (k >= 0) hitB(k, e * 9, p, rc);
  }
  quebrar(b, p, clamp(e * 0.13, 0.7, 3.2) * Math.max(...b.v0.c), vn);
}
/* una torre no aguanta caer entera: al inclinarse se quiebra a media altura, como una chimenea */
function partirTorre(b) {
  const v = b.v0,
    [X, , Z] = v.n,
    PL = X * Z;
  let y0 = 1e9,
    y1 = -1,
    x0 = 1e9,
    x1 = -1;
  for (let a = 0; a < b.o.length; a++) {
    if (!b.o[a]) continue;
    const y = (a / PL) | 0,
      x = a % X;
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
  }
  b.rota++;
  if (y1 - y0 < 7 || (y1 - y0 + 1) * v.c[1] < (x1 - x0 + 1) * v.c[0] * 1.3) return false;
  const c = Math.round(lerp(y0, y1, rnd(0.38, 0.62))),
    o = b.o.slice();
  let q = 0;
  for (let a = 0; a < o.length; a++) {
    /* grieta despareja: una planta entera y mordidas en la de arriba */
    const y = (a / PL) | 0;
    if (!o[a] || !(y === c || (y === c + 1 && azarB(a * 1.7) < 0.4))) continue;
    o[a] = 0;
    cenB(v, a % X, y, ((a / X) | 0) % Z, _c2)
      .sub(b.com)
      .applyQuaternion(b.q)
      .add(b.p);
    if (q++ < 22) cascote(_c2, _c3.copy(b.v).add(_c4.set(rnd(-6, 6), rnd(-1, 6), rnd(-6, 6))), Math.min(...v.c) * rnd(0.4, 1), colorDe(v, a)); // prettier-ignore
    if (q % 5 === 0) emit(8, _c2.x, _c2.y, _c2.z, rnd(-5, 5), rnd(0, 4), rnd(-5, 5), 3, 2.6);
  }
  const p = _c2.clone();
  quitarCuerpo(b);
  for (const g of grupos(v, o)) {
    if (g.length < 5) continue;
    const w = new Uint8Array(o.length);
    let alto = 0;
    for (const a of g) {
      w[a] = o[a];
      alto += (a / PL) | 0;
    }
    const n = cuerpo(v, w, g, b);
    /* la parte de arriba se atrasa y la de abajo sigue */
    n.w.multiplyScalar(alto / g.length > c ? 0.62 : 1.18);
    n.enfr = 0.2;
  }
  ev('derrumbe', p, 0.9);
  return true;
}
function quebrar(b, p, r, vn) {
  const v = b.v0,
    [X, , Z] = v.n,
    l = _c1.copy(p).sub(b.p).applyQuaternion(_cq.copy(b.q).conjugate()).add(b.com).clone(),
    o = b.o.slice();
  let sale = 0,
    q = 0;
  const pl = vn > 11 && b.n > 40 && Math.random() < 0.75 ? V3(rnd(), rnd(0.7), rnd()).normalize() : null,
    vivas = [];
  for (let a = 0; a < o.length; a++) {
    if (!o[a]) continue;
    cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _c2);
    const d = _c2.distanceTo(l);
    /* ademas del hueco del golpe, una grieta al azar lo parte en dos */
    const gr = pl && Math.abs(_c3.copy(_c2).sub(b.com).dot(pl)) < v.c[0] * 0.42;
    if (d < r * (0.75 + azarB(a) * 0.5) || gr) {
      o[a] = 0;
      sale++;
      if (q < 16 && Math.random() < 0.6) {
        q++;
        _c3.copy(_c2).sub(b.com).applyQuaternion(b.q).add(b.p);
        cascote(_c3, _c4.copy(b.v).multiplyScalar(0.3).add(_c5.set(rnd(7), rnd(1, 7), rnd(7))), Math.min(...v.c) * rnd(0.4, 1), colorDe(v, a)); // prettier-ignore
      }
    } else vivas.push(a);
  }
  if (!sale) return;
  quitarCuerpo(b);
  const gs = grupos(v, o);
  gs.sort((a, c) => c.length - a.length);
  for (const g of gs) {
    if (g.length < 5 || CRP.l.length > CRP.max + 8) {
      for (const a of g) {
        if (Math.random() < 0.5) continue;
        cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _c2)
          .sub(b.com)
          .applyQuaternion(b.q)
          .add(b.p);
        cascote(_c2, _c3.copy(b.v).multiplyScalar(0.6), Math.min(...v.c) * rnd(0.5, 1), colorDe(v, a));
      }
      continue;
    }
    const w = new Uint8Array(o.length);
    for (const a of g) w[a] = o[a];
    const c = cuerpo(v, w, g, b);
    c.enfr = 0.2;
  }
}
/* deja el pedazo donde cayo: sigue dibujado, y otros se apoyan encima */
function asentar(b) {
  const v = b.v0,
    d = datosCajas(v, cajas(v, b.o), b.com, b.q, b.p),
    [X, , Z] = v.n;
  for (let a = 0; a < b.o.length; a++) {
    if (!b.o[a]) continue;
    cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _c1)
      .sub(b.com)
      .applyQuaternion(b.q)
      .add(b.p);
    const k = mk_(_c1.x, _c1.z),
      t = _c1.y + v.c[1] * 0.4 - groundH(_c1.x, _c1.z);
    if (t > (MONT.get(k) || 0)) MONT.set(k, Math.min(t, 11));
  }
  mostrar('r' + CRP.id++, d);
  quitarCuerpo(b);
  dust(b.p.x, b.p.y, b.p.z, b.R * 0.5, 3);
}
function stepCuerpos(dt) {
  dt = Math.min(dt, 1 / 30);
  const l = CRP.l.slice();
  for (const b of l) if (!b.fin) moverCuerpo(b, dt);
  CRP.l = CRP.l.filter((b) => !b.fin);
  stepCascotes(dt);
}

/* --- cascotes: bloques sueltos que rebotan y quedan amontonados --- */
function initCascotes() {
  CAS.me = new THREE.InstancedMesh(DES.rub.geometry, DES.rub.material, CAS.max);
  CAS.me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAS.max * 3).fill(0.5), 3);
  CAS.me.count = 0;
  CAS.me.frustumCulled = false;
  CAS.me.castShadow = CAS.me.receiveShadow = true;
  scene.add(CAS.me);
  initEstructuras();
}
function cascote(p, v, s, col) {
  if (CAS.l.length >= CAS.max) CAS.l.shift();
  const tp = tipoRota(s),
    /* las piezas ya traen su color: la fachada apenas las tiñe */
    k = tp ? rnd(0.85, 1.2) : rnd(0.75, 1.15),
    g = (col[0] + col[1] + col[2]) / 3;
  if (tp) col = col.map((q) => 0.82 + (q - g) * 0.35 + (g - 0.45) * 0.3);
  const c = {
    p: p.clone(),
    v: v.clone(),
    k: tp,
    s: medidaRota(tp, s),
    e: V3(rnd(), rnd(), rnd()).normalize(),
    a: Math.random() * 6,
    w: rnd(7),
    c: [col[0] * k, col[1] * k, col[2] * k],
    n: 0,
  };
  CAS.l.push(c);
  tramoCas(c);
}
/* para la repeticion: entre rebote y rebote el movimiento es exacto, alcanza con guardar cada salto */
function tramoCas(c) {
  if (c.g) c.g.t1 = T;
  if (!recLive() || CAS.seg.length > 9000) return (c.g = null);
  c.g = { t0: T, t1: Infinity, p: c.p.clone(), v: c.v.clone(), s: c.s, e: c.e, a: c.a, w: c.w, c: c.c, k: c.k };
  CAS.seg.push(c.g);
}
const GC = () => GRAV * 1.6;
function stepCascotes(dt) {
  const g = GC();
  for (let i = CAS.l.length - 1; i >= 0; i--) {
    const c = CAS.l[i];
    c.p.addScaledVector(c.v, dt);
    c.p.y -= g * dt * dt * 0.5;
    c.v.y -= g * dt;
    c.a += c.w * dt;
    const f = pisoDe(c.p.x, c.p.z) + (c.k ? altoRota(c) + 0.05 : c.s.y * 0.35);
    if (c.p.y < f) {
      if (f < -5) {
        if (c.p.y > 0.5) continue;
        if (c.s.x > 0.7) emit(5, c.p.x, 0.4, c.p.z, 0, 7, 0, 0.8, 0.8);
        if (c.g) c.g.t1 = T;
        CAS.l.splice(i, 1);
        continue;
      }
      c.p.y = f;
      c.n++;
      if (Math.abs(c.v.y) < 2.4 || c.n > 4) {
        /* se queda: pasa a los escombros fijos y levanta un poco el monton */
        const m = mk_(c.p.x, c.p.z);
        fijarRota(c, acostar(c, dzQ.setFromAxisAngle(c.e, c.a)));
        MONT.set(m, Math.min(6, (MONT.get(m) || 0) + (c.k ? 0.09 : (c.s.x * c.s.y * c.s.z) / 5)));
        if (c.g) c.g.t1 = T;
        CAS.l.splice(i, 1);
        continue;
      }
      c.v.y *= -0.34;
      c.v.x *= 0.62;
      c.v.z *= 0.62;
      c.w *= 0.6;
      tramoCas(c);
      if (c.s.x > 1 && Math.random() < 0.25) emit(8, c.p.x, c.p.y, c.p.z, rnd(3), 3, rnd(3), 1.6, 1);
    }
  }
  dibujarCascotes(CAS.l);
}
function dibujarCascotes(L) {
  const n = CAS.mes.map(() => 0);
  for (const c of L) {
    const k = c.k || 0,
      M = CAS.mes[k];
    if (n[k] >= M.instanceMatrix.count) continue;
    dzM.compose(c.p, dzQ.setFromAxisAngle(c.e, c.a), c.s);
    M.setMatrixAt(n[k], dzM);
    M.setColorAt(n[k]++, dzC.setRGB(...c.c));
  }
  CAS.mes.forEach((M, k) => {
    if (!n[k] && !M.count) return;
    M.count = n[k];
    M.visible = n[k] > 0;
    M.instanceMatrix.needsUpdate = M.instanceColor.needsUpdate = true;
  });
}
/* cascotes en el instante t de la repeticion */
function poseCascotes(t) {
  const g = GC(),
    L = [];
  for (const s of CAS.seg) {
    if (s.t0 > t || s.t1 < t || L.length >= CAS.max) continue;
    const u = t - s.t0;
    L.push({ p: V3(s.p.x + s.v.x * u, s.p.y + s.v.y * u - g * u * u * 0.5, s.p.z + s.v.z * u), e: s.e, a: s.a + s.w * u, s: s.s, c: s.c, k: s.k }); // prettier-ignore
  }
  dibujarCascotes(L);
  fijasEn(t);
}
function limpiarCuerpos() {
  for (const b of CRP.l) quitarCuerpo(b);
  CRP.l.length = CAS.l.length = CAS.seg.length = 0;
  CAS.me.count = 0;
  limpiarEstructuras();
  MONT.clear();
}
