/* --- Campo de distancia a la costa --- */
const SDF_N = 2048,
  SDF_L = 16384;
let sdf = null; // Float32Array, + tierra, - agua, en unidades
function edt1d(f, d, v, z, n) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1, k = 0, s; q < n; q++) {
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    d[q] = f[r] + (q - r) * (q - r);
  }
}
function edt(g, n) {
  const f = new Float64Array(n),
    d = new Float64Array(n),
    v = new Uint16Array(n),
    z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = g[y * n + x];
    edt1d(f, d, v, z, n);
    for (let y = 0; y < n; y++) g[y * n + x] = d[y];
  }
  for (let y = 0; y < n; y++) {
    const o = y * n;
    for (let x = 0; x < n; x++) f[x] = g[o + x];
    edt1d(f, d, v, z, n);
    for (let x = 0; x < n; x++) g[o + x] = Math.sqrt(d[x]);
  }
}
function landPoly(M) {
  return [
    [-1200, -760],
    [100, -760],
    [300, -420],
    ...M.coast,
    ...M.south.slice(1),
    [3400, 2400],
    [3400, 3200],
    [-1200, 3200],
  ];
}
function buildSDF(M) {
  const n = SDF_N,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  const k = n / SDF_L,
    tr = (p) => [(wx(p[0]) + SDF_L / 2) * k, (wz(p[1]) + SDF_L / 2) * k];
  const path = (ps, close) => {
    g.beginPath();
    ps.forEach((p, i) => {
      const q = tr(p);
      i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
    });
    if (close) g.closePath();
  };
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.fillStyle = '#fff';
  path(landPoly(M), 1);
  g.fill();
  g.strokeStyle = '#000';
  g.fillStyle = '#000';
  g.lineJoin = 'round';
  g.lineWidth = 6 * S * k;
  path([...M.riach, [150, 2420], [-400, 2700]], 0);
  g.stroke();
  M.docks.concat(M.lakes).forEach((d) => {
    path(d, 1);
    g.fill();
  });
  const px = g.getImageData(0, 0, n, n).data,
    A = new Float32Array(n * n),
    B = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const a = px[i * 4] / 255;
    if (a >= 1) {
      A[i] = 0;
      B[i] = 1e12;
    } else if (a <= 0) {
      A[i] = 1e12;
      B[i] = 0;
    } else {
      const d = 0.5 - a;
      A[i] = d > 0 ? d * d : 0;
      B[i] = d < 0 ? d * d : 0;
    }
  }
  edt(A, n);
  edt(B, n);
  sdf = A;
  const u = SDF_L / n;
  for (let i = 0; i < n * n; i++) sdf[i] = (B[i] - A[i]) * u;
  /* campo suavizado para la barranca */
  const m = 256,
    r = n / m;
  hgrid = new Float32Array(m * m);
  let t = new Float32Array(m * m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) {
      t[y * m + x] =
        3.2 + 9.5 * sstep(520, 1500, sdf[Math.min(n - 1, y * r + r / 2) * n + Math.min(n - 1, x * r + r / 2)]);
    }
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < m; y++)
      for (let x = 0; x < m; x++) {
        let s = 0;
        for (let j = -1; j < 2; j++)
          for (let i = -1; i < 2; i++) s += t[clamp(y + j, 0, m - 1) * m + clamp(x + i, 0, m - 1)];
        hgrid[y * m + x] = s / 9;
      }
    t.set(hgrid);
  }
}
let hgrid = null;
function bil(g, n, x, z) {
  const u = clamp(((x + SDF_L / 2) / SDF_L) * n - 0.5, 0, n - 1.001),
    v = clamp(((z + SDF_L / 2) / SDF_L) * n - 0.5, 0, n - 1.001),
    i = u | 0,
    j = v | 0,
    fx = u - i,
    fy = v - j,
    o = j * n + i;
  return lerp(lerp(g[o], g[o + 1], fx), lerp(g[o + n], g[o + n + 1], fx), fy);
}
const coastDist = (x, z) => bil(sdf, SDF_N, x, z);
const landH = (x, z) => bil(hgrid, 256, x, z);
const groundH = (x, z) => (coastDist(x, z) > -1 ? landH(x, z) : 0);
