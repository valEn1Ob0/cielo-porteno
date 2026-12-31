/* ===== Hitos por bloques, y barcos que se hunden =====
   Un hito esta hecho de muchas piezas con forma propia. Al primer golpe se calcula que bloques ocupa cada una, pero cada
   pieza sigue dibujandose con su forma original hasta que pierde alguno: recien ahi pasa a verse en bloques. */
function hitLM(k, dmg, p, rc = 0) {
  const w = BLQ.v.get(k);
  if (w) return rc ? romper(w, p, rc, clamp(dmg / 120, 0.3, 1.5)) : balaB(w, p, dmg);
  const L = LMD[k];
  if (!L || L.dead) return;
  if (!L.ship) {
    const v = volumenLM(k);
    if (v) rc ? romper(v, p, rc, clamp(dmg / 120, 0.3, 1.5)) : balaB(v, p, dmg);
    return;
  }
  L.hp = (L.hp ?? L.mx) - dmg;
  if (L.hp < L.mx * 0.6 && !L.f1) {
    L.f1 = 1;
    blaze(p.clone(), 1, 50);
  }
  if (L.hp <= 0) hundir(k, p);
}
/* triangulos de cada pieza, una sola vez */
function triPiezas() {
  if (triPiezas.ok) return;
  triPiezas.ok = 1;
  const por = new Map();
  for (const k in LMD)
    for (const q of LMD[k].pc) {
      q.tri = [];
      (por.get(q.g) || por.set(q.g, []).get(q.g)).push(q);
    }
  for (const [g, l] of por) {
    l.sort((a, b) => a.s - b.s);
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) {
      let a = 0,
        b = l.length - 1;
      while (a < b) {
        const m = (a + b + 1) >> 1;
        l[m].s <= I[i] ? (a = m) : (b = m - 1);
      }
      const q = l[a];
      if (I[i] >= q.s && I[i] < q.s + q.n) q.tri.push(I[i], I[i + 1], I[i + 2]);
    }
  }
}
function medirPieza(q) {
  const at = q.g.attributes.position;
  q.o0 = q.o0 || at.array.slice(q.s * 3, (q.s + q.n) * 3);
  if (q.a) return;
  const a = [1e9, 1e9, 1e9],
    b = [-1e9, -1e9, -1e9];
  for (let i = 0; i < q.o0.length; i += 3)
    for (let j = 0; j < 3; j++) {
      a[j] = Math.min(a[j], q.o0[i + j]);
      b[j] = Math.max(b[j], q.o0[i + j]);
    }
  q.a = a;
  q.b = b;
}
/* explanadas, baldosas y canteros: son piso, no se levantan en bloques */
const baldosa = (q, L) =>
  q.b[1] < L.y + 0.8 ||
  (q.b[1] < L.y + 2.4 && Math.min(q.b[0] - q.a[0], q.b[2] - q.a[2]) > 9 * (q.b[1] - Math.max(q.a[1], L.y)));
function volumenLM(k) {
  const L = LMD[k];
  triPiezas();
  const pz = L.pc,
    a = [1e9, 1e9, 1e9],
    b = [-1e9, -1e9, -1e9];
  for (const q of pz) {
    medirPieza(q);
    if (baldosa(q, L)) continue;
    for (let j = 0; j < 3; j++) {
      a[j] = Math.min(a[j], q.a[j]);
      b[j] = Math.max(b[j], q.b[j]);
    }
  }
  if (b[1] < a[1]) return null;
  a[1] = Math.max(a[1], L.y - 1);
  const D = [0, 1, 2].map((j) => b[j] - a[j]),
    cs = clamp(Math.cbrt((D[0] * D[1] * D[2]) / 15000), 0.85, 4),
    n = D.map((d) => clamp(Math.ceil(d / cs), 1, 90)),
    v = nuevoVolumen(k, [...D, 0.37], [150, 145, 135, 10], n, (a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, 0),
    X = n[0],
    Z = n[2];
  v.col = new Int32Array(v.o.length);
  v.own = new Int16Array(v.o.length).fill(-1);
  v.pz = pz.map(() => ({ rota: 0, n: 0, an: [] }));
  pz.forEach((q, h) => {
    if (baldosa(q, L)) return;
    /* por cada columna de la grilla, donde entra y donde sale de la pieza */
    const cols = new Map(),
      A = q.o0,
      s = q.s,
      C = q.g.attributes.color,
      cc = [0, 1, 2].map((j) => Math.round(255 * Math.pow(clamp(C ? C.array[s * 3 + j] : 0.5, 0, 1), 1 / 2.2)));
    for (let t = 0; t < q.tri.length; t += 3) {
      const e = [0, 1, 2].map((j) => (q.tri[t + j] - s) * 3),
        x = e.map((i) => A[i] - a[0]),
        y = e.map((i) => A[i + 1]),
        z = e.map((i) => A[i + 2] - a[2]),
        det = (z[1] - z[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (z[0] - z[2]);
      if (Math.abs(det) < 1e-7) continue;
      const i0 = Math.max(0, Math.floor(Math.min(...x) / v.c[0] - 0.5)),
        i1 = Math.min(X - 1, Math.ceil(Math.max(...x) / v.c[0])),
        k0 = Math.max(0, Math.floor(Math.min(...z) / v.c[2] - 0.5)),
        k1 = Math.min(Z - 1, Math.ceil(Math.max(...z) / v.c[2]));
      for (let j = k0; j <= k1; j++)
        for (let i = i0; i <= i1; i++) {
          const px = (i + 0.5013) * v.c[0],
            pz_ = (j + 0.5017) * v.c[2],
            u = ((z[1] - z[2]) * (px - x[2]) + (x[2] - x[1]) * (pz_ - z[2])) / det,
            w = ((z[2] - z[0]) * (px - x[2]) + (x[0] - x[2]) * (pz_ - z[2])) / det;
          if (u < 0 || w < 0 || u + w > 1) continue;
          const c = i + j * X;
          (cols.get(c) || cols.set(c, []).get(c)).push(u * y[0] + w * y[1] + (1 - u - w) * y[2]);
        }
    }
    for (const [c, ys] of cols) {
      ys.sort((m, o) => m - o);
      for (let e = 0; e + 1 < ys.length; e += 2)
        for (
          let y = Math.max(0, Math.round((ys[e] - a[1]) / v.c[1]));
          y <
          Math.min(n[1], Math.max(Math.round((ys[e + 1] - a[1]) / v.c[1]), Math.round((ys[e] - a[1]) / v.c[1]) + 1));
          y++
        ) {
          const i = c + y * X * Z;
          if (v.o[i]) continue;
          v.o[i] = 1;
          v.own[i] = h;
          v.pz[h].n++;
          v.col[i] = (cc[0] << 16) | (cc[1] << 8) | cc[2];
        }
    }
  });
  for (let i = 0; i < v.o.length; i++) if (v.o[i]) v.vivos++;
  if (v.vivos < 4) return null;
  v.ini = v.vivos;
  /* piezas finas (ventanas, cornisas, barandas): siguen la suerte de los bloques que tocan */
  v.pz.forEach((w, h) => {
    if (w.n) return;
    if (baldosa(pz[h], L)) return (w.piso = true);
    const q = pz[h],
      r = [0, 1, 2].map((j) => [
        clamp(Math.floor((q.a[j] - a[j]) / v.c[j] - 0.35), 0, n[j] - 1),
        clamp(Math.floor((q.b[j] - a[j]) / v.c[j] + 0.35), 0, n[j] - 1),
      ]);
    for (let y = r[1][0]; y <= r[1][1]; y++)
      for (let z = r[2][0]; z <= r[2][1]; z++)
        for (let x = r[0][0]; x <= r[0][1]; x++) if (v.o[ixB(v, x, y, z)]) w.an.push(ixB(v, x, y, z));
  });
  /* apoyos: lo que toca el piso. Lo que parece flotar esta sostenido por columnas mas finas que un bloque */
  const alto = Math.max(1, Math.ceil((L.y + 0.9 - a[1]) / v.c[1]));
  v.pisa = [];
  for (let i = 0; i < alto * X * Z && i < v.o.length; i++) if (v.o[i]) v.pisa.push(i);
  for (const g of grupos(v, v.o, v.pisa.slice())) {
    const m = Math.min(...g.map((i) => (i / (X * Z)) | 0));
    for (const i of g) if (((i / (X * Z)) | 0) === m) v.pisa.push(i);
  }
  BLQ.v.set(k, v);
  L.vol = v;
  L.solids.forEach((s) => {
    s[5] = s[3];
    s[3] = -99;
  });
  return v;
}
/* esconde las piezas que perdieron algo y deja a la vista sus bloques */
function piezasDe(v) {
  const L = LMD[v.i];
  if (!L) return;
  const vivos = new Int32Array(v.pz.length);
  for (let i = 0; i < v.o.length; i++) if (v.o[i]) vivos[v.own[i]]++;
  v.pz.forEach((w, h) => {
    if (w.rota || w.piso) return;
    const q = L.pc[h];
    let r = false;
    if (w.n) r = vivos[h] < w.n;
    else if (w.an.length) r = w.an.filter((i) => !v.o[i]).length > w.an.length * 0.3;
    else if (v.golpe) {
      const c = [0, 1, 2].map((j) => (q.a[j] + q.b[j]) / 2);
      r = v.golpe.some((g) => Math.hypot(g.p.x - c[0], g.p.y - c[1], g.p.z - c[2]) < g.r * 1.1);
    }
    if (!r) return;
    w.rota = 1;
    verPieza(q, 0);
    jot(
      () => verPieza(q, 1),
      () => verPieza(q, 0),
    );
  });
  if (!L.dead && v.vivos < v.ini * 0.45) {
    L.dead = 1;
    say(`Destruiste: ${L.n}`, 3);
    blaze(V3(L.x, L.y + 2, L.z), 1.6, 100);
    ev('despues', V3(L.x, L.y + 6, L.z));
  }
}
function verPieza(q, on) {
  const at = q.g.attributes.position;
  if (on) at.array.set(q.o0, q.s * 3);
  else for (let i = q.s; i < q.s + q.n; i++) at.array[i * 3 + 1] = -900;
  tramoAt(at, q.s * 3, q.n * 3);
}
function reponerHito(L) {
  L.hp = undefined;
  L.f1 = 0;
  if (!L.dead && !L.vol) return;
  L.dead = 0;
  L.vol = null;
  for (const q of L.pc) if (q.o0) verPieza(q, 1);
  L.solids.forEach((s) => (s[3] = s[5] ?? s[3]));
}

/* --- barcos amarrados: se escoran y se van al fondo enteros --- */
function hundir(k) {
  const L = LMD[k];
  L.dead = 1;
  DES.n++;
  L.pc.forEach(medirPieza);
  L.solids.forEach((s) => {
    s[5] = s[3];
    s[3] = -99;
  });
  DES.lm.push({ L, t: 0 });
  ev('derrumbe', V3(L.x, 6, L.z), 1.2);
  blaze(V3(L.x, 4, L.z), 1.6, 100);
}
function barcoLM(L, t) {
  dzQ.setFromAxisAngle(dzV.set(0.35, 0, 0.94), -Math.min(0.32, t * 0.035));
  for (const q of L.pc) {
    const A = q.g.attributes.position;
    for (let v = 0; v < q.n; v++) {
      dzV.set(q.o0[v * 3] - L.x, q.o0[v * 3 + 1], q.o0[v * 3 + 2] - L.z).applyQuaternion(dzQ);
      A.array.set([L.x + dzV.x, dzV.y - t * 1.15, L.z + dzV.z], (q.s + v) * 3);
    }
    tramoAt(A, q.s * 3, q.n * 3);
  }
}
function stepLM(dt) {
  for (let i = DES.lm.length - 1; i >= 0; i--) {
    const S_ = DES.lm[i],
      { L } = S_,
      a = S_.t,
      b = Math.min(16, a + dt);
    S_.t = b;
    barcoLM(L, b);
    jot(
      () => barcoLM(L, a),
      () => barcoLM(L, b),
    );
    if (Math.random() < 0.5) emit(5, L.x + rnd(20), 1, L.z + rnd(20), rnd(3), 9, rnd(3), 1.4, 1.6);
    if (b >= 16) DES.lm.splice(i, 1);
  }
}
