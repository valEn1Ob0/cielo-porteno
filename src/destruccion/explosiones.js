/* --- daño por explosion o golpe en un radio --- */
function hurtAt(p, R, D0, rc = 4 + D0 / 48) {
  nearB(p.x, p.z, R, (i) => {
    const o = i * 4,
      P_ = CITY.P,
      D = CITY.D;
    if (D[o + 1] < 0.05 || DES.hp.get(i)?.st === 3) return;
    const c = Math.cos(P_[o + 3]),
      s = Math.sin(P_[o + 3]),
      dx = p.x - P_[o],
      dz = p.z - P_[o + 2],
      u = Math.max(0, Math.abs(dx * c + dz * s) - D[o] / 2),
      v = Math.max(0, Math.abs(-dx * s + dz * c) - D[o + 2] / 2),
      y = Math.max(0, p.y - P_[o + 1] - D[o + 1], P_[o + 1] - p.y),
      d = Math.hypot(u, v, y);
    if (d < rc) DESQ.push([i, D0 * (1 - d / R), p, rc]);
    else if (d < R) DESQ.push([i, Math.max(40, D0 * (1 - d / R)), p, 0]);
  });
  for (const v of BLQ.v.values())
    if (v.vivos && Math.hypot(p.x - v.x, p.z - v.z) < v.r + rc && p.y > v.y - rc && p.y < v.y + v.D[1] + rc)
      romper(v, p, rc, clamp(D0 / 150, 0.3, 1.6));
  empujar(p, R, D0);
  golpeAutopista(p, rc);
  for (const s of CITY.sol || []) {
    if (s[3] < 0 || !s[4]) continue;
    const d = Math.hypot(Math.max(0, Math.hypot(p.x - s[0], p.z - s[1]) - s[2]), Math.max(0, p.y - s[3]));
    if (d < R) {
      hitLM(s[4], D0 * (1 - d / R), p, d < rc ? rc : 0);
      break;
    }
  }
  /* arboles quemados */ const R2 = (R * 1.05) ** 2;
  for (const t of G.tree) {
    if (Math.abs(t.cx - p.x) > 150 + R || Math.abs(t.cz - p.z) > 150 + R) continue;
    const T_ = t.me.geometry.attributes.iT,
      K = t.me.geometry.attributes.iK;
    let ch = 0;
    for (let i = 0; i < t.n; i++) {
      const x = T_.array[i * 4] - p.x,
        z = T_.array[i * 4 + 2] - p.z,
        y = T_.array[i * 4 + 1] - p.y;
      if (x * x + z * z + y * y < R2 && K.array[i * 4] + K.array[i * 4 + 1] > 24) {
        const s0 = T_.array.slice(i * 4 + 3, i * 4 + 4),
          k0 = K.array.slice(i * 4, i * 4 + 4);
        DES.tr.push([t, i, s0[0], k0]);
        if (x * x + z * z < R2 * 0.55) {
          const c = [0, 1, 2].map((j) => Math.pow(k0[j] / 255, 2.2) * 0.8);
          caeArbol(T_.array[i * 4], T_.array[i * 4 + 1], T_.array[i * 4 + 2], s0[0], c, p);
          T_.array[i * 4 + 3] = 0;
        } else T_.array[i * 4 + 3] *= 0.62;
        K.array[i * 4] = 10;
        K.array[i * 4 + 1] = 8;
        K.array[i * 4 + 2] = 7;
        jA(T_, i * 4 + 3, s0);
        jA(K, i * 4, k0);
        ch = 1;
      }
    }
    if (ch) {
      T_.needsUpdate = K.needsUpdate = true;
    }
  }
  /* autos alcanzados: frenan, se queman y saltan */ for (const c of G.carL || []) {
    if (Math.hypot(c.cx - p.x, c.cz - p.z) > c.R + R) continue;
    const a = c.a.array,
      b = c.b.array;
    for (let i = 0; i < a.length / 4; i++) {
      const q = i * 4;
      if (b[q] < -50) continue;
      const k = (b[q + 1] + T * b[q + 2]) % 1,
        dx = a[q + 2] - a[q],
        dz = a[q + 3] - a[q + 1],
        l = Math.hypot(dx, dz) || 1,
        x = a[q] + dx * k - (dz / l) * b[q + 3],
        z = a[q + 1] + dz * k + (dx / l) * b[q + 3];
      if (Math.hypot(x - p.x, z - p.z) < R * 0.9 && Math.abs(b[q] - p.y) < R) {
        const f = (D0 / 200) * (1.2 - Math.hypot(x - p.x, z - p.z) / R),
          h = Math.hypot(x - p.x, z - p.z) || 1;
        quitarAuto(c, i, V3(((x - p.x) / h) * 15 * f + rnd(3), 5 + 13 * f, ((z - p.z) / h) * 15 * f + rnd(3)));
      }
    }
  }
}
const DESQ = [];
/* la onda expansiva mueve lo que esta suelto */
function empujar(p, R, D0) {
  const f = D0 / 200;
  for (const b of CRP.l) {
    dzV.copy(b.p).sub(p);
    const d = Math.max(2, dzV.length());
    if (d < R * 1.6) {
      b.v.addScaledVector(dzV, ((16 * f) / d) * (1 - d / (R * 1.6)) * clamp(140 / b.n, 0.25, 1.6));
      /* lo pesado se empuja de costado, no sale volando para arriba */
      b.v.y = Math.min(b.v.y, 1 + (6 * 60) / Math.max(60, b.n));
      b.w.add(dzW.set(rnd(1.4), rnd(1), rnd(1.4)).multiplyScalar(f));
      b.quieto = 0;
    }
  }
  for (const c of CAS.l) {
    dzV.copy(c.p).sub(p);
    const d = Math.max(1, dzV.length());
    if (d < R * 1.4) {
      c.v.addScaledVector(dzV, (24 * f) / d);
      tramoCas(c);
    }
  }
}
function blast(p, s) {
  susto(p, 9 + 8 * s);
  if (!DES.rub || p.y > 260) return;
  const g = Math.max(groundH(p.x, p.z), 0);
  hurtAt(p.clone(), 8 + 9 * s, 200 * s);
  if (p.y < g + 7) scorch(p.x, p.z, 5 + 6 * s);
  if (p.y < g + 5) {
    let libre = true;
    nearB(p.x, p.z, 4, (i) => (libre = libre && !(CITY.D[i * 4 + 1] > 1 && footIn(i, p.x, p.z))));
    if (libre) crater(p.x, p.z, 1.8 + 2.4 * s);
  }
}
/* impacto de proyectiles en lo que devolvio hitBuilding */
function hitGun(p, dmg) {
  if (HIT.k) hitLM(HIT.k, dmg, p);
  else if (HIT.i >= 0) hitB(HIT.i, dmg, p);
  emit(8, p.x, p.y, p.z, rnd(8), rnd(2, 9), rnd(8), 1.3, 1);
  for (let k = 0; k < 2; k++) emit(2, p.x, p.y, p.z, rnd(26), rnd(4, 22), rnd(26), 0.6, 0.2);
  if (Math.random() < 0.3) ev('roto', p.clone(), 0.35);
}
function stepDestr(dt) {
  DES.chain = Math.max(0, DES.chain - dt * 6);
  if (DESQ.length) {
    const q = DESQ.splice(0, 12); // repartido en varios cuadros para que no trabe
    for (const [i, d, p, r] of q) hitB(i, d, p, r);
  }
  stepBloques(dt);
  stepCuerpos(dt);
  stepAutos(dt);
  if (DES.co.length) stepFall(dt);
  if (DES.top.length) stepTop(dt);
  if (DES.lm.length) stepLM(dt);
  if (DES.fi.length) stepFire(dt);
  if (DES.bk > 0 && (DES.bk -= dt) <= 0 && SKY.wb) bakeShadows(true);
}
/* --- reconstruir todo --- */
function rebuildCity() {
  recClear();
  REC.bp.clear();
  DESQ.length = 0;
  limpiarBloques();
  limpiarCuerpos();
  limpiarEntorno();
  for (const s of DES.top) {
    scene.remove(s.me);
    s.me.geometry.dispose();
  }
  DES.top.length = DES.co.length = DES.fi.length = 0;
  for (const [i, [p, d, c]] of DES.orig) {
    CITY.P.set(p, i * 4);
    CITY.D.set(d, i * 4);
    CITY.C.set(c, i * 4);
    markB(i, 1);
  }
  const any = DES.orig.size;
  DES.orig.clear();
  DES.hp.clear();
  for (const k in LMD) reponerHito(LMD[k]);
  DES.lm.length = 0;
  for (const c of DES.cup) {
    cupShow(c, 1);
  }
  for (const [k, y] of DES.tops) {
    G.topsP.array[k + 1] = y;
    G.topsP.needsUpdate = true;
  }
  for (const d of DES.ads) {
    adShow(d, 1);
  }
  for (const [t, i, s, k] of DES.tr.reverse()) {
    const A = t.me.geometry.attributes;
    A.iT.array[i * 4 + 3] = s;
    A.iK.array.set(k, i * 4);
    A.iT.needsUpdate = A.iK.needsUpdate = true;
  }
  for (const [c, i, b, k] of DES.car.reverse()) {
    c.b.array.set(b, i * 4);
    c.c.array.set(k, i * 4);
    c.b.needsUpdate = c.c.needsUpdate = true;
  }
  DES.cup = [];
  DES.tops = [];
  DES.ads = [];
  DES.tr = [];
  DES.car = [];
  DES.rn = DES.sn = 0;
  DES.rub.count = DES.sc.count = 0;
  DES.n = 0;
  if (any && SKY.wb) bakeShadows(true);
}
/* punto del suelo o edificio al que apunta la nariz: guia los misiles sin blanco aereo */
const GAIM = V3();
let gaimT = 0;
function groundAim() {
  if (gaimT-- > 0) return P.aim;
  gaimT = 2;
  P.aim = null;
  if (P.gnd) return null;
  f_.copy(AXF).applyQuaternion(P.q);
  for (let d = 60; d < 3400; d += d < 700 ? 6 : 11) {
    dzV.copy(P.pos).addScaledVector(f_, d);
    if (dzV.y < 200 && (dzV.y < Math.max(groundH(dzV.x, dzV.z), 0) || hitBuilding(dzV.x, dzV.y, dzV.z, 0.5))) {
      P.aim = GAIM.copy(dzV);
      P.aimD = d;
      break;
    }
  }
  return P.aim;
}
