/* ===== Nucleo: utilidades, mapa real y generacion procedural de la ciudad ===== */
const S = 5.09; // unidades de mundo por pixel de mapa (1 unidad = 2 m reales)
const wx = (p) => (p - 900) * S,
  wz = (p) => (p - 1040) * S;
const mx = (x) => x / S + 900,
  mz = (z) => z / S + 1040;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function b64u16(s) {
  const b = atob(s),
    n = b.length,
    a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  return new Uint16Array(a.buffer);
}
/* ruido de valor repetible con periodo p */
function vnoise(x, y, p) {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  let fx = x - xi,
    fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const m = (a) => ((a % p) + p) % p;
  const x0 = m(xi),
    x1 = m(xi + 1),
    y0 = m(yi),
    y1 = m(yi + 1);
  return lerp(lerp(hash2(x0, y0), hash2(x1, y0), fx), lerp(hash2(x0, y1), hash2(x1, y1), fx), fy);
}
function fbm(x, y, p, o) {
  let s = 0,
    a = 0.5,
    t = 0;
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x, y, p);
    t += a;
    a *= 0.5;
    x *= 2;
    y *= 2;
    p *= 2;
  }
  return s / t;
}
