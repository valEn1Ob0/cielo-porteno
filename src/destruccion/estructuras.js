/* ===== Escombros con forma de lo que eran =====
   Un edificio porteño es una estructura de hormigon con losas, vigas y columnas, cerrada con ladrillo. Al romperse no salen
   cubos: salen pedazos de losa con los hierros asomando, columnas quebradas, paños de pared con las hiladas a la vista,
   manojos de hierro y marcos de ventana. Aca se arman esas piezas y se reparten segun de donde sale cada una. */
const PZR = ['piedra', 'losa', 'columna', 'viga', 'muro', 'hierros', 'marco'];
/* cuantas de cada una pueden quedar en el piso */
const PZN = [0, 700, 380, 380, 800, 260, 260];
const ESC = { fij: [], n: [], t: [] };
const HORM = [0.62, 0.6, 0.56],
  OXI = [0.3, 0.13, 0.06];

/* junta triangulos con color, sin indices para que las aristas queden vivas */
function armador() {
  const p = [],
    c = [],
    tri = (a, b, d, col) => {
      p.push(...a, ...b, ...d);
      for (let i = 0; i < 3; i++) c.push(...col);
    },
    quad = (a, b, d, e, col) => (tri(a, b, d, col), tri(a, d, e, col));
  return {
    tri,
    quad,
    /* caja con ocho esquinas movidas por f */
    caja(x, y, z, w, h, d, col, f = (q) => q) {
      const v = [];
      for (let i = 0; i < 8; i++)
        v.push(f([x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2]));
      const q = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; // prettier-ignore
      q.forEach((k, i) => quad(v[k[0]], v[k[1]], v[k[2]], v[k[3]], col.map((u) => u * (0.9 + ((i * 7) % 5) * 0.05)))); // prettier-ignore
    },
    /* varilla doblada: pasa por los puntos dados */
    varilla(L, r, col = OXI) {
      const arm = L.map((q, i) => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          t = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
          u = V3(t.y, t.z, t.x).cross(t).normalize(),
          w = t.clone().cross(u);
        return [0, 1, 2].map((k) => {
          const e = (k * 6.283) / 3;
          return [0, 1, 2].map((j) => q[j] + (u.getComponent(j) * Math.cos(e) + w.getComponent(j) * Math.sin(e)) * r);
        });
      });
      for (let i = 0; i < arm.length - 1; i++)
        for (let k = 0; k < 3; k++) {
          const m = (k + 1) % 3;
          quad(arm[i][k], arm[i][m], arm[i + 1][m], arm[i + 1][k], col);
        }
    },
    fin() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      return g;
    },
  };
}
function geoRota(k) {
  const A = armador(),
    R = rng(k.length * 31 + 7),
    j = (a) => (R() - 0.5) * 2 * a,
    /* hierros que asoman de una cara, doblados al azar */
    asoma = (x, y, z, dx, dy, dz, l) =>
      A.varilla(
        [
          [x - dx * 0.05, y - dy * 0.05, z - dz * 0.05],
          [x + dx * l * 0.5, y + dy * l * 0.5 + j(0.03), z + dz * l * 0.5],
          [x + dx * l + j(0.09), y + dy * l + j(0.1), z + dz * l + j(0.09)],
        ],
        0.011,
      );
  if (k === 'losa') {
    /* plancha con el borde comido: contorno irregular arriba y abajo */
    const n = 11,
      h = 0.085,
      P = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283,
        r = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) - R() * 0.2;
      P.push([Math.cos(a) * r, Math.sin(a) * r, 1 - R() * 0.16]);
    }
    for (let i = 0; i < n; i++) {
      const a = P[i],
        b = P[(i + 1) % n];
      A.tri([0, h, 0], [b[0], h, b[1]], [a[0], h, a[1]], [0.55, 0.5, 0.42]); // piso
      A.tri([0, -h, 0], [a[0] * a[2], -h, a[1] * a[2]], [b[0] * b[2], -h, b[1] * b[2]], HORM);
      A.quad([a[0], h, a[1]], [b[0], h, b[1]], [b[0] * b[2], -h, b[1] * b[2]], [a[0] * a[2], -h, a[1] * a[2]], [0.5, 0.48, 0.45]); // prettier-ignore
      if (i % 2 === 0) asoma(a[0] * 0.95, j(0.03), a[1] * 0.95, Math.sign(a[0]) * (Math.abs(a[0]) > Math.abs(a[1]) ? 1 : 0), 0, Math.sign(a[1]) * (Math.abs(a[0]) > Math.abs(a[1]) ? 0 : 1), 0.13 + R() * 0.2); // prettier-ignore
    }
  } else if (k === 'columna' || k === 'viga') {
    const w = k === 'columna' ? 0.15 : 0.11,
      h = k === 'columna' ? 0.15 : 0.19,
      N = 4,
      sec = [];
    for (let i = 0; i <= N; i++) {
      const pt = !i || i === N,
        z = (i / N - 0.5) * 1.2;
      sec.push([[-w, -h], [w, -h], [w, h], [-w, h]].map((q) => [q[0] + (pt ? j(0.035) : j(0.008)), q[1] + (pt ? j(0.035) : j(0.008)), z + (pt ? j(0.13) : 0)])); // prettier-ignore
    }
    for (let i = 0; i < N; i++)
      for (let q = 0; q < 4; q++) {
        const m = (q + 1) % 4;
        A.quad(sec[i][q], sec[i][m], sec[i + 1][m], sec[i + 1][q], HORM.map((u) => u * (0.92 + R() * 0.16))); // prettier-ignore
      }
    for (const [s, d] of [
      [sec[0], -1],
      [sec[N], 1],
    ]) {
      // prettier-ignore
      const c = [0, 0, s.reduce((a, q) => a + q[2], 0) / 4 + d * 0.05];
      for (let q = 0; q < 4; q++) d < 0 ? A.tri(c, s[(q + 1) % 4], s[q], [0.45, 0.43, 0.4]) : A.tri(c, s[q], s[(q + 1) % 4], [0.45, 0.43, 0.4]); // prettier-ignore
      for (const q of s) asoma(q[0] * 0.72, q[1] * 0.72, q[2], 0, 0, d, 0.16 + R() * 0.2);
    }
    /* un estribo a la vista donde salto el recubrimiento */
    const e = 0.02;
    A.varilla([[-w - e, -h - e, 0.44], [w + e, -h - e, 0.45], [w + e, h + e, 0.44], [-w - e, h + e, 0.45], [-w - e, -h - e, 0.44]], 0.008); // prettier-ignore
  } else if (k === 'muro') {
    /* paño de ladrillo comun: hiladas trabadas con el borde escalonado */
    const lx = 0.25,
      ly = 0.115;
    for (let f = 0; f < 7; f++)
      for (let c = -1; c < 5; c++) {
        const x = (c + (f % 2) * 0.5 - 1.75) * lx,
          y = (f - 3) * ly,
          q = Math.hypot(x / 0.56, y / 0.42) + j(0.17);
        if (q > 1) continue;
        const t = 0.75 + R() * 0.4;
        A.caja(x + j(0.004), y, j(0.012), lx - 0.022, ly - 0.02, 0.12, [0.62 * t, 0.27 * t, 0.17 * t]);
      }
    A.caja(0, 0, 0, 0.8, 0.52, 0.085, [0.5, 0.47, 0.42], (q) => [q[0] * (0.92 + j(0.08)), q[1] * (0.9 + j(0.1)), q[2]]); // prettier-ignore
    /* revoque que todavia aguanta de un lado */
    A.caja(-0.1, 0.05, 0.075, 0.42, 0.34, 0.02, [0.86, 0.83, 0.76], (q) => [q[0] + j(0.05), q[1] + j(0.05), q[2]]);
  } else if (k === 'hierros') {
    for (let i = 0; i < 8; i++) {
      const L = [],
        a = j(0.5),
        b = j(0.5);
      for (let q = 0; q < 6; q++) {
        const u = q / 5 - 0.5;
        L.push([u * 1.1 + j(0.03), Math.sin(u * 3 + a * 6) * 0.13 + b * 0.35 * u + j(0.04), a * 0.4 + Math.cos(u * 4 + b * 6) * 0.12]); // prettier-ignore
      }
      A.varilla(L, 0.012, OXI.map((u) => u * (0.8 + R() * 0.5))); // prettier-ignore
    }
    A.caja(0.1, 0, 0, 0.16, 0.13, 0.15, HORM, (q) => q.map((u) => u + j(0.03)));
  } else if (k === 'marco') {
    const al = [0.5, 0.52, 0.54],
      tw = (q) => [q[0], q[1], q[2] + q[0] * q[1] * 0.35];
    for (const s of [-1, 1]) {
      A.caja(s * 0.42, 0, 0, 0.05, 0.96, 0.06, al, tw);
      A.caja(0, s * 0.46, 0, 0.84, 0.05, 0.06, al, tw);
    }
    A.caja(0, 0, 0, 0.035, 0.9, 0.045, al, tw);
    /* vidrio que quedo en las esquinas */
    for (const [a, b, c] of [[[-0.4, -0.44], [-0.4, 0.2], [-0.05, -0.44]], [[0.4, 0.44], [0.4, 0.05], [0.12, 0.44]]]) A.tri([...a, 0], [...b, 0.02], [...c, 0], [0.12, 0.17, 0.19]), A.tri([...a, 0], [...c, 0], [...b, 0.02], [0.12, 0.17, 0.19]); // prettier-ignore
  }
  return A.fin();
}
let matRotas;
function initEstructuras() {
  matRotas = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true });
  /* grano del hormigon y polvo encima de lo que mira para arriba */
  patch(
    matRotas,
    'rotas',
    'varying vec3 vLo;varying float vAr;',
    {
      begin_vertex:
        'vec3 transformed=position;vLo=position;\n#ifdef USE_INSTANCING\nvAr=normalize(mat3(instanceMatrix)*normal).y;\n#else\nvAr=0.;\n#endif',
    },
    'uniform highp sampler3D uN3;uniform float uWet;varying vec3 vLo;varying float vAr;',
    {
      color_fragment:
        '#include <color_fragment>\nfloat gr=texture(uN3,vLo*1.7).g*.6+texture(uN3,vLo*6.3).b*.4;diffuseColor.rgb*=.62+gr*.76;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.32,.285),smoothstep(.35,.95,vAr)*.45*smoothstep(.3,.62,gr));diffuseColor.rgb*=mix(1.,.62,uWet);',
    },
  );
  CAS.mes = [CAS.me];
  ESC.fij = [DES.rub];
  PZR.forEach((k, i) => {
    if (!i) return;
    const g = geoRota(k);
    for (const [L, n] of [
      [CAS.mes, 300],
      [ESC.fij, PZN[i]],
    ]) {
      // prettier-ignore
      const m = new THREE.InstancedMesh(g, matRotas, n);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.5), 3);
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      L.push(m);
    }
    ESC.n[i] = 0;
    ESC.t[i] = new Float32Array(PZN[i]);
  });
}
/* que pieza sale: las grandes tienen forma propia, lo menudo es cascajo y ladrillo suelto */
function tipoRota(s) {
  const r = Math.random();
  if (s < 0.5) return r < 0.62 ? 0 : r < 0.85 ? 4 : r < 0.94 ? 5 : 2;
  return r < 0.1 ? 0 : r < 0.33 ? 1 : r < 0.45 ? 2 : r < 0.59 ? 3 : r < 0.87 ? 4 : r < 0.94 ? 5 : 6;
}
/* medida de cada una para un trozo de tamaño s: finas de verdad, no cubos */
function medidaRota(k, s) {
  if (k === 1) return V3(s * rnd(1.3, 2.4), s * rnd(1, 1.5) + 0.35, s * rnd(1.1, 2));
  if (k === 2 || k === 3) return V3(1.1 + s * 0.5, 1.1 + s * 0.5, s * rnd(1.2, 2.2) + 0.5);
  if (k === 4) return V3(s * rnd(1.2, 2.2), s * rnd(1.2, 2.2), rnd(1.2, 1.9));
  if (k === 5) return V3(s * rnd(1.4, 2.4), s * rnd(1, 1.8), s * rnd(1, 1.8));
  if (k === 6) return V3(rnd(1, 1.4), rnd(1.1, 1.5), 1);
  return V3(s * rnd(0.6, 1), s * rnd(0.45, 0.8), s * rnd(0.6, 0.95));
}
const altoRota = (c) =>
  (c.k === 1 ? 0.12 : c.k === 2 || c.k === 3 ? 0.18 : c.k === 4 || c.k === 6 ? 0.12 : 0.3) * c.s.y;
/* al frenar, las planchas quedan acostadas y no de canto */
function acostar(c, q) {
  if (!c.k || c.k === 5) return q;
  const eje = c.k === 1 ? _es.set(0, 1, 0) : c.k === 4 || c.k === 6 ? _es.set(0, 0, 1) : _es.set(1, 0, 0);
  eje.applyQuaternion(q);
  _es2.set(rnd(0.22), eje.y < 0 ? -1 : 1, rnd(0.22)).normalize();
  return q.premultiply(_esq.setFromUnitVectors(eje, _es2));
}
const _es = V3(),
  _es2 = V3(),
  _esq = new THREE.Quaternion();
function fijarRota(c, q) {
  const R = ESC.fij[c.k];
  let i;
  if (!c.k) {
    i = DES.rn++ % RUBN;
    R.count = Math.min(DES.rn, RUBN);
  } else {
    i = ESC.n[c.k]++ % PZN[c.k];
    R.count = Math.min(ESC.n[c.k], PZN[c.k]);
    ESC.t[c.k][i] = T;
    R.visible = true;
  }
  dzM.compose(c.p, q, c.s);
  R.setMatrixAt(i, dzM);
  R.setColorAt(i, dzC.setRGB(...c.c));
  R.instanceMatrix.needsUpdate = R.instanceColor.needsUpdate = true;
}
/* en la repeticion solo estan las que ya habian caido en ese momento */
function fijasEn(t) {
  for (let k = 1; k < PZR.length; k++) {
    let n = Math.min(ESC.n[k] || 0, PZN[k]);
    if (t !== undefined && ESC.n[k] <= PZN[k]) while (n && ESC.t[k][n - 1] > t) n--;
    ESC.fij[k].count = n;
    ESC.fij[k].visible = n > 0;
  }
}
function limpiarEstructuras() {
  for (let k = 1; k < PZR.length; k++) {
    ESC.n[k] = 0;
    ESC.fij[k].count = CAS.mes[k].count = 0;
    ESC.fij[k].visible = CAS.mes[k].visible = false;
  }
}

/* --- lo que queda en pie, a la vista ---
   Los bloques que dan a un corte dejan de ser cajas llenas: quedan la losa con el borde comido y los hierros colgando,
   las columnas, y la fachada quebrada a distintas alturas. Detras se siguen viendo las habitaciones. */
const ABI = { losa: 3, hierro: 4, col: 5 };
function cortesDe(v, o, r) {
  const [X, Y, Z] = v.n,
    c = v.c,
    e = clamp(0.2 / c[1], 0.05, 0.22), // espesor de la losa en alturas de planta
    fx = clamp(0.2 / c[0], 0.05, 0.3),
    fz = clamp(0.2 / c[2], 0.05, 0.3),
    cx = clamp(0.34 / c[0], 0.08, 0.4),
    cz = clamp(0.34 / c[2], 0.08, 0.4),
    rico = POZO.fin < POZO.max * 0.55,
    abre = new Uint8Array(o.length),
    ll = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z && o[ixB(v, x, y, z)] > 0,
    /* hueco: estaba dentro del edificio y ya no esta */
    hu = (x, y, z) => x >= 0 && z >= 0 && x < X && z < Z && y < Y && y >= 0 && !o[ixB(v, x, y, z)];
  if (X * Z < 4) return abre;
  let tot = 0;
  for (let y = 0; y < Y; y++)
    for (let z = 0; z < Z; z++)
      for (let x = 0; x < X; x++) {
        const a = ixB(v, x, y, z);
        if (!o[a]) continue;
        const L = hu(x - 1, y, z),
          D = hu(x + 1, y, z),
          A = hu(x, y, z - 1),
          B = hu(x, y, z + 1),
          T_ = hu(x, y + 1, z);
        if (!(L || D || A || B || T_) || ++tot > 420) continue;
        abre[a] = 1;
        const t = o[a],
          az = (k) => azarB(a * 1.37 + k * 17.3 + v.D[3] * 31),
          p = (px, py, pz, w, h, d, m = t) => r.push(px, py, pz, w, h, d, m, 0);
        /* piso de la planta, y si arriba no queda nada, el techo comido */
        p(x, y, z, 1, e, 1);
        if (!T_ && !ll(x, y + 1, z)) p(x, y + 1 - e, z, 1, e, 1); // azotea
        /* borde de la losa en tres dientes, con los hierros asomando */
        const borde = (ex, ez) => {
          for (let k = 0; k < 3; k++) {
            const s = az(k + ex * 5 + ez * 9 + 20) * 0.42;
            if (s < 0.07) continue;
            if (ex) p(ex > 0 ? x + 1 : x - s, y + e * 0.08, z + k / 3, s, e * 0.84, 1 / 3, ABI.losa);
            else p(x + k / 3, y + e * 0.08, ez > 0 ? z + 1 : z - s, 1 / 3, e * 0.84, s, ABI.losa);
          }
          if (rico)
            for (let k = 0; k < 3; k++) {
              const s = 0.25 + az(k + ex * 3 + ez * 7 + 40) * 0.5,
                g = 0.035;
              if (ex) p(ex > 0 ? x + 1 : x - s, y + e * (0.3 + 0.2 * k), z + 0.15 + k * 0.33, s, g / c[1], g / c[2], ABI.hierro); // prettier-ignore
              else p(x + 0.15 + k * 0.33, y + e * (0.3 + 0.2 * k), ez > 0 ? z + 1 : z - s, g / c[0], g / c[1], s, ABI.hierro); // prettier-ignore
            }
        };
        if (L) borde(-1, 0);
        if (D) borde(1, 0);
        if (A) borde(0, -1);
        if (B) borde(0, 1);
        /* columnas en las esquinas de la trama, quebradas si perdieron lo de arriba */
        const alto = (k) => (T_ ? 0.3 + az(k) * 0.6 : 1);
        for (const [i, j] of [
          [0, 0],
          [1, 1],
        ]) {
          // prettier-ignore
          if ((x + z + i) % 2) continue;
          const h = alto(i + 60),
            px = i ? x + 0.97 - cx : x + 0.03,
            pz = j ? z + 0.97 - cz : z + 0.03;
          p(px, y + e, pz, cx, h - e, cz, ABI.col);
          if (T_ && rico)
            for (let k = 0; k < 2; k++)
              p(px + cx * (0.2 + 0.5 * k), y + h, pz + cz * (0.25 + 0.4 * k), 0.035 / c[0], 0.2 + az(k + 70) * 0.35, 0.035 / c[2], ABI.hierro); // prettier-ignore
        }
        /* fachada: si al lado falta algo, el paño queda quebrado en escalones */
        const roto = L || D || A || B || T_,
          pared = (ex, ez) => {
            const N = roto ? 3 : 1;
            for (let k = 0; k < N; k++) {
              const cerca = ex ? (A && k === 0) || (B && k === 2) : (L && k === 0) || (D && k === 2),
                h = cerca ? 0.12 + az(k + 80 + ex + ez * 2) * 0.55 : T_ ? 0.4 + az(k + 90 + ex + ez * 2) * 0.55 : 1;
              if (ex) p(ex > 0 ? x + 1 - fx : x, y + e, z + k / N, fx, h - e, 1 / N);
              else p(x + k / N, y + e, ez > 0 ? z + 1 - fz : z, 1 / N, h - e, fz);
            }
          };
        if (x === 0) pared(-1, 0);
        if (x === X - 1) pared(1, 0);
        if (z === 0) pared(0, -1);
        if (z === Z - 1) pared(0, 1);
      }
  return abre;
}
