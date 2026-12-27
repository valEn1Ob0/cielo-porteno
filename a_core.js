/* ===== Nucleo: utilidades, mapa real y generacion procedural de la ciudad ===== */
const S = 5.09;                                   // unidades de mundo por pixel de mapa (1 unidad = 2 m reales)
const wx = p => (p - 900) * S, wz = p => (p - 1040) * S;
const mx = x => x / S + 900, mz = z => z / S + 1040;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function b64u16(s) { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return new Uint16Array(a.buffer); }
/* ruido de valor repetible con periodo p */
function vnoise(x, y, p) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const m = a => ((a % p) + p) % p; const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1); return lerp(lerp(hash2(x0, y0), hash2(x1, y0), fx), lerp(hash2(x0, y1), hash2(x1, y1), fx), fy); }
function fbm(x, y, p, o) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y, p); t += a; a *= .5; x *= 2; y *= 2; p *= 2; } return s / t; }

/* --- Campo de distancia a la costa --- */
const SDF_N = 2048, SDF_L = 16384;
let sdf = null;                                   // Float32Array, + tierra, - agua, en unidades
function edt1d(f, d, v, z, n) { v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1, k = 0, s; q < n; q++) { do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); } }
function edt(g, n) { const f = new Float64Array(n), d = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1); for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) f[y] = g[y * n + x]; edt1d(f, d, v, z, n); for (let y = 0; y < n; y++) g[y * n + x] = d[y]; } for (let y = 0; y < n; y++) { const o = y * n; for (let x = 0; x < n; x++) f[x] = g[o + x]; edt1d(f, d, v, z, n); for (let x = 0; x < n; x++) g[o + x] = Math.sqrt(d[x]); } }
function landPoly(M) { return [[-1200, -760], [100, -760], [300, -420], ...M.coast, ...M.south.slice(1), [3400, 2400], [3400, 3200], [-1200, 3200]]; }
function buildSDF(M) {
  const n = SDF_N, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  const k = n / SDF_L, tr = p => [(wx(p[0]) + SDF_L / 2) * k, (wz(p[1]) + SDF_L / 2) * k];
  const path = (ps, close) => { g.beginPath(); ps.forEach((p, i) => { const q = tr(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); if (close) g.closePath(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.fillStyle = '#fff'; path(landPoly(M), 1); g.fill();
  g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineJoin = 'round'; g.lineWidth = 6 * S * k; path([...M.riach, [150, 2420], [-400, 2700]], 0); g.stroke();
  M.docks.concat(M.lakes).forEach(d => { path(d, 1); g.fill(); });
  const px = g.getImageData(0, 0, n, n).data, A = new Float32Array(n * n), B = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { const a = px[i * 4] / 255; if (a >= 1) { A[i] = 0; B[i] = 1e12; } else if (a <= 0) { A[i] = 1e12; B[i] = 0; } else { const d = .5 - a; A[i] = d > 0 ? d * d : 0; B[i] = d < 0 ? d * d : 0; } }
  edt(A, n); edt(B, n); sdf = A; const u = SDF_L / n; for (let i = 0; i < n * n; i++) sdf[i] = (B[i] - A[i]) * u;
  /* campo suavizado para la barranca */
  const m = 256, r = n / m; hgrid = new Float32Array(m * m); let t = new Float32Array(m * m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { t[y * m + x] = 3.2 + 9.5 * sstep(520, 1500, sdf[Math.min(n - 1, y * r + r / 2) * n + Math.min(n - 1, x * r + r / 2)]); }
  for (let k = 0; k < 3; k++) { for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += t[clamp(y + j, 0, m - 1) * m + clamp(x + i, 0, m - 1)]; hgrid[y * m + x] = s / 9; } t.set(hgrid); }
}
let hgrid = null;
function bil(g, n, x, z) { const u = clamp((x + SDF_L / 2) / SDF_L * n - .5, 0, n - 1.001), v = clamp((z + SDF_L / 2) / SDF_L * n - .5, 0, n - 1.001), i = u | 0, j = v | 0, fx = u - i, fy = v - j, o = j * n + i; return lerp(lerp(g[o], g[o + 1], fx), lerp(g[o + n], g[o + n + 1], fx), fy); }
const coastDist = (x, z) => bil(sdf, SDF_N, x, z);
const landH = (x, z) => bil(hgrid, 256, x, z);
const groundH = (x, z) => coastDist(x, z) > -1 ? landH(x, z) : 0;

/* --- Sitios emblematicos: [px, py, radio libre de edificios (px)] --- */
const NINE = [[1379, 752], [1376, 790], [1379, 850], [1382, 915], [1385, 985], [1388, 1060], [1390, 1122]];
function onNine(x, z) { const px = mx(x), py = mz(z); if (py < 748 || py > 1124) return false; for (let i = 1; i < NINE.length; i++) if (py <= NINE[i][1]) return Math.abs(px - lerp(NINE[i - 1][0], NINE[i][0], (py - NINE[i - 1][1]) / (NINE[i][1] - NINE[i - 1][1]))) < 6.8; return false; }
const lowApp = (x, z) => { const a = x - RWY.ax, b = z - RWY.az, t = a * RWY.dx + b * RWY.dz, l = Math.abs(a * RWY.dz - b * RWY.dx); return t > -1100 && t < RWY.len + 700 && l < 130; };
const LM = {
  obelisco: [1381.5, 915, 7, 'Obelisco'], rosada: [1484, 963, 10, 'Casa Rosada'], congreso: [1279, 981, 9, 'Congreso'], mujer: [1530, 962, 0, 'Puente de la Mujer'],
  kavanagh: [1446, 823, 5, 'Kavanagh'], ingleses: [1452, 794, 5, 'Torre Monumental'], planetario: [1110, 543, 8, 'Planetario'], floralis: [1276, 684, 8, 'Floralis Genérica'],
  river: [762, 268, 17, 'Monumental'], boca: [1533, 1264, 10, 'La Bombonera'], barolo: [1344, 980, 4, 'Palacio Barolo'], colon: [1367, 887, 7, 'Teatro Colón'],
  transb: [1614, 1296, 6, 'Puente Avellaneda'], retiro: [1447, 772, 12, 'Retiro'], espacial: [780, 1659, 6, 'Torre Espacial'], huracan: [1246, 1351, 14, 'Huracán'], sanlo: [855, 1442, 15, 'San Lorenzo'],
  velez: [129, 1258, 14, 'Vélez'], racing: [1498, 1613, 14, 'Racing'], indep: [1470, 1650, 14, 'Independiente'], ferro: [790, 1080, 11, 'Ferro'], alvear: [1566, 1000, 4, 'Alvear Tower'],
  cck: [1488, 915, 8, 'Palacio Libertad'], derecho: [1291, 691, 10, 'Facultad de Derecho'], biblio: [1234, 705, 5, 'Biblioteca Nacional'], abasto: [1119, 914, 9, 'Abasto'], hipo: [977, 533, 0, 'Hipódromo de Palermo'],
  aero: [1066, 430, 0, 'Aeroparque'], reserva: [1690, 990, 0, 'Reserva Ecológica'], palermo: [990, 480, 0, 'Bosques de Palermo'], riachuelo: [1380, 1510, 0, 'Riachuelo'], cemrec: [1268, 740, 0, 'Recoleta']
};
const RWY = { ax: wx(978), az: wz(360), bx: wx(1156), bz: wz(502) };
{ const dx = RWY.bx - RWY.ax, dz = RWY.bz - RWY.az; RWY.len = Math.hypot(dx, dz); RWY.dx = dx / RWY.len; RWY.dz = dz / RWY.len; RWY.y = 3.6; }
function runwayDist(x, z) { const px = x - RWY.ax, pz = z - RWY.az, t = px * RWY.dx + pz * RWY.dz, l = Math.abs(px * RWY.dz - pz * RWY.dx); return t > -20 && t < RWY.len + 20 ? l : 1e9; }

/* autopistas elevadas (trazas reales) */
const HWY = [
  [[1522, 1118], [1450, 1125], [1390, 1128], [1300, 1128], [1200, 1155], [1100, 1171], [1000, 1188], [880, 1205], [830, 1240], [770, 1264], [718, 1276], [672, 1312], [648, 1350], [640, 1390], [612, 1412]],
  [[1390, 1128], [1406, 1180], [1424, 1260], [1440, 1350], [1449, 1410], [1472, 1482], [1490, 1560], [1520, 1700]],
  [[1384, 790], [1386, 765], [1398, 715], [1420, 685], [1444, 664], [1432, 656], [1400, 657], [1360, 640], [1318, 628], [1294, 600], [1262, 580], [1218, 556]],
  [[1522, 1118], [1560, 1145], [1618, 1194], [1635, 1232], [1636, 1270], [1647, 1310], [1700, 1400], [1840, 1580], [2060, 1800]]
];
function catmull(ps, step) { const o = []; for (let i = 0; i < ps.length - 1; i++) { const a = ps[Math.max(0, i - 1)], b = ps[i], c = ps[i + 1], d = ps[Math.min(ps.length - 1, i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(2, Math.ceil(L * S / step)); for (let k = 0; k < n; k++) { const t = k / n, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([wx(f(0)), wz(f(1))]); } } const e = ps[ps.length - 1]; o.push([wx(e[0]), wz(e[1])]); return o; }

/* densidad urbana: pisos tipicos segun zona (px de mapa) */
const DENS = [[1440, 870, 95, 24], [1470, 835, 40, 20], [1290, 760, 120, 12], [1140, 700, 120, 12], [1000, 640, 110, 11], [760, 420, 105, 12], [850, 520, 90, 9], [880, 990, 120, 11], [1120, 920, 200, 9], [1280, 940, 130, 10], [700, 1010, 90, 8], [520, 1040, 80, 6], [560, 280, 70, 7], [1400, 1000, 100, 9], [560, 560, 90, 6]];
function floorsAt(px, py) { let f = 2.1; for (const d of DENS) { const q = ((px - d[0]) ** 2 + (py - d[1]) ** 2) / (d[2] * d[2]); if (q < 4) f = Math.max(f, d[3] * Math.exp(-q * .9)); } return f; }

const CITY = { pr: [], cup: [], tops: [], blocks: [], n: 0, bx: null, chunks: [], trees: [], tn: 0 };
const CH = 1024, CHN = 18;                        // sectores para recorte
const chunkOf = (x, z) => clamp(Math.floor(x / CH) + CHN / 2, 0, CHN - 1) + CHN * clamp(Math.floor(z / CH) + CHN / 2, 0, CHN - 1);

function decodeBlocks(M) { const b = b64u16(M.blocks), out = []; for (let i = 0; i < b.length;) { const h = b[i++], n = h & 255, t = h >> 8, p = new Float32Array(n * 2); for (let k = 0; k < n; k++) { p[k * 2] = wx(b[i++] / 20); p[k * 2 + 1] = wz(b[i++] / 20); } out.push({ t, p }); } return out; }
function polyInfo(p) { const n = p.length / 2; let a = 0, cx = 0, cz = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; a += c; cx += (p[i * 2] + p[j * 2]) * c; cz += (p[i * 2 + 1] + p[j * 2 + 1]) * c; } a /= 2; return { a, cx: cx / (6 * a), cz: cz / (6 * a) }; }
function inPoly(p, x, z) { let r = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) r = !r; } return r; }
function edgeDist(p, x, z) { let m = 1e9; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], dx = p[j * 2] - ax, dz = p[j * 2 + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz + 1e-6), 0, 1); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; }

/* conurbano: manzanas sinteticas alrededor de la Capital (los datos reales terminan en Gral. Paz y Riachuelo) */
const ZON = [[-2600, -4800, .53, 1], [-4600, -1500, .32, 2], [-4300, 1800, .06, 3], [-2300, 4700, .74, 4], [1700, 4200, .22, 5], [3900, 3200, -.12, 6], [-500, 6600, .6, 7], [-1900, -6300, .56, 8], [-6900, -3900, .21, 9], [-7300, 300, .47, 10], [-6200, 4300, -.08, 11], [-3700, 7900, .35, 12], [2900, 7300, .5, 13], [6100, 5700, .12, 14]];
function suburbs(M, blocks) {
  const capital = []; [[636, 146], [650, 100], ...M.coast.slice(5), ...M.riach.slice(1, -3), ...M.gpaz].forEach(q => capital.push(wx(q[0]), wz(q[1]))); const cap = new Float32Array(capital);
  const zones = ZON; CITY.cap = cap;
  for (const zn of zones) { const ca = Math.cos(zn[2]), sa = Math.sin(zn[2]), pw = 60, ph = 66; for (let j = -46; j <= 46; j++) for (let i = -50; i <= 50; i++) { const x = zn[0] + (i * pw) * ca - (j * ph) * sa, z = zn[1] + (i * pw) * sa + (j * ph) * ca; let best = 1e18, bi = -1; for (const o of zones) { const d = (o[0] - x) ** 2 + (o[1] - z) ** 2; if (d < best) { best = d; bi = o[3]; } } if (bi !== zn[3]) continue; if (coastDist(x, z) < 45 || inPoly(cap, x, z)) continue; const ed = edgeDist(cap, x, z); if (ed < 52 || ed > 2500) continue; const h = hash2(i + zn[3] * 97, j), hw = pw / 2 - 3.4, hh = ph / 2 - 3.4, p = new Float32Array(8);[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((s, k) => { const u = s[0] * hw, v = s[1] * hh; p[k * 2] = x + u * ca - v * sa; p[k * 2 + 1] = z + u * sa + v * ca; }); blocks.push({ t: h < .035 ? 1 : h < .07 ? 2 : 0, p, sub: ed > 1200 ? 2 : 1 }); } }
}
/* 9 de Julio: plazoletas arboladas entre la calzada central y las laterales, cortadas en cada bocacalle */
CITY.nine = null;
function medians(blocks) {
  const N = catmull(NINE, 4), near = blocks.filter(b => { const x = b.p[0], z = b.p[1]; return b.t !== 5 && Math.abs(x - wx(1384)) < 260 && z > wz(740) && z < wz(1130); }), hitB = (x, z) => near.find(b => inPoly(b.p, x, z)), ox = wx(1381.5), oz = wz(915); CITY.nine = [];
  for (const s of [-1, 1]) { let run = []; const flush = () => { if (run.length > 5) { const a = run[1], b = run[run.length - 2], q = (p, o) => [p[0] + p[2] * o, p[1] + p[3] * o], c = [q(a, s * 25.6), q(b, s * 25.6), q(b, s * 30.8), q(a, s * 30.8)], p = new Float32Array(8); c.forEach((v, i) => { p[i * 2] = v[0]; p[i * 2 + 1] = v[1]; }); const m0 = q(a, s * 28.2), m1 = q(b, s * 28.2); blocks.push({ t: 4, p, row: [m0[0], m0[1], m1[0], m1[1]] }); CITY.nine.push([a[0], a[1], b[0], b[1], s]); } run = []; };
    for (let i = 1; i < N.length - 1; i++) { const dx = N[i + 1][0] - N[i - 1][0], dz = N[i + 1][1] - N[i - 1][1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, [x, z] = N[i]; let side = 0; for (const o of [37, 42, 48]) { const b = hitB(x + nx * s * o, z + nz * s * o); if (b && b.t === 0) side = 1; } const taken = hitB(x + nx * s * 28.2, z + nz * s * 28.2); if (side && !(taken && taken.t !== 0) && Math.hypot(x - ox, z - oz) > 52) run.push([x, z, nx, nz]); else flush(); } flush(); }
}
/* paletas de fachada (tonos reales de la ciudad: cremas, grises, ocres, ladrillo) */
const PAL = [[226, 214, 192], [206, 196, 178], [236, 232, 222], [190, 184, 172], [214, 190, 152], [198, 172, 140], [172, 168, 162], [220, 205, 180], [160, 120, 96], [232, 222, 200], [180, 176, 170], [205, 160, 130]];
function buildCity(M, detail) {
  const blocks = decodeBlocks(M); suburbs(M, blocks); CITY.blocks = blocks; const R = rng(1816);
  const cap = 520000, P = new Float32Array(cap * 4), D = new Float32Array(cap * 4), C = new Uint8Array(cap * 4); let n = 0;
  const excl = Object.values(LM).filter(l => l[2]).map(l => [wx(l[0]), wz(l[1]), (l[2] * S) ** 2]);
  const hw = []; CITY.hwy = HWY.map(h => catmull(h, 14)); CITY.hwy.forEach(h => { for (let i = 0; i < h.length; i += 1) hw.push(h[i]); }); const hwg = new Set(); hw.forEach(p => { const a = Math.floor(p[0] / 16), b = Math.floor(p[1] / 16); for (let i = -1; i < 2; i++)for (let j = -1; j < 2; j++)hwg.add((a + i) * 4096 + b + j); });
  const add = (x, z, w, d, h, rot, st, col, y0 = 0) => { if (n >= cap || h < .5) return false; if (!y0) { if (onNine(x, z) || inHipo(x, z)) return false; if (h > 8 && mz(z) < 528 && coastDist(x, z) < 330 || h > 8 && lowApp(x, z)) h = 4 + h % 4; for (const e of excl) if ((x - e[0]) ** 2 + (z - e[1]) ** 2 < e[2]) return false; if (hwg.has(Math.floor(x / 16) * 4096 + Math.floor(z / 16))) return false; } const i = n * 4, y = landH(x, z); P[i] = x; P[i + 1] = y - (y0 ? 0 : 1) + y0; P[i + 2] = z; P[i + 3] = rot; D[i] = w; D[i + 1] = h + (y0 ? 0 : 1); D[i + 2] = d; D[i + 3] = R(); const v = .86 + R() * .24; C[i] = Math.min(255, col[0] * v); C[i + 1] = Math.min(255, col[1] * v); C[i + 2] = Math.min(255, col[2] * v); C[i + 3] = st; n++; return h; };
  const hx0 = wx(LM.hipo[0]), hz0 = wz(LM.hipo[1]), hc = Math.cos(.64), hs = Math.sin(.64), inHipo = (x, z) => { const a = x - hx0, b = z - hz0, u = a * hc + b * hs, v = -a * hs + b * hc; return Math.abs(v) < 98 && Math.hypot(Math.max(0, Math.abs(u) - 95), v > 0 && v < 96 ? v * .7 : v) < 80; };
  const trees = []; const tree = (x, z, s, k) => { if (inHipo(x, z)) return; for (const e of excl) if ((x - e[0]) ** 2 + (z - e[1]) ** 2 < e[2] * 1.1) return; trees.push(x, landH(x, z), z, s, k); };
  medians(blocks);
  for (const b of blocks) {
    const inf = polyInfo(b.p), p = b.p, m = p.length / 2; b.i = inf; const area = Math.abs(inf.a), px = mx(inf.cx), py = mz(inf.cz), sgn = inf.a > 0 ? 1 : -1; if (b.t === 0 && onNine(inf.cx, inf.cz)) b.t = 4;
    if (b.t === 0) {
      const fl = b.sub ? 1.5 : floorsAt(px, py); const inPM = !b.sub && px > 1531 && px < 1602 && py > 850 && py < 1125;
      if (inPM) { // Puerto Madero este: torres vidriadas sobre basamento
        const k = Math.min(9, area / 420 | 0), sd = Math.sqrt(area); for (let q = 0; q < k; q++) { let x = inf.cx + (R() - .5) * sd, z = inf.cz + (R() - .5) * sd; if (inPoly(p, x, z)) { const tall = R() < .3, h = tall ? 42 + R() * 50 : 14 + R() * 12, w = 9 + R() * 6; if (add(x, z, w, w * (.7 + R() * .5), h, -.12, tall ? 2 : 5, tall ? [190, 208, 222] : PAL[2]) && tall) add(x, z, w * .6, w * .6, 4, -.12, 2, [170, 180, 190], h); } } continue;
      }
      let sA = 0, sH = 0, sC = [0, 0, 0], bL = 0, bR = 0;
      for (let e = 0; e < m; e++) {
        const f = (e + 1) % m, ax = p[e * 2], az = p[e * 2 + 1], ex = p[f * 2] - ax, ez = p[f * 2 + 1] - az, L = Math.hypot(ex, ez); if (L < 7) continue; const ux = ex / L, uz = ez / L, nx = -uz * sgn, nz = ux * sgn, rot = Math.atan2(uz, ux), inset = 2.3;
        const lot0 = b.sub === 2 ? 27 : b.sub ? 15 : fl > 7 ? 8.5 : fl > 4 ? 9.5 : 11.5; let s = inset;
        const depthMax = Math.min(22, area / L * .46); let first = true;
        while (s < L - inset - 3) {
          let w = lot0 * (.65 + R() * .8); if (s + w > L - inset - 3.5) w = L - inset - s; if (w < 2.5) break; const c = s + w / 2; s += w + (b.sub && R() < .4 ? 3 : 0);
          let dp = Math.min(depthMax, fl > 7 ? 11 + R() * 9 : 7 + R() * 9); if (R() < (b.sub ? .1 : .035)) continue;
          let nf; const r = R(); if (fl > 5) nf = r < .22 ? 2 + R() * 3 : fl * (.55 + r * .75); else nf = r < .055 * fl ? 4 + R() * 5 : 1 + R() * 2; if (!b.sub && R() < (fl > 9 ? .05 : fl > 5 ? .022 : .0035)) nf = 16 + R() * 17;
          let h = Math.max(1.7, Math.round(nf) * 1.5 + .4), tall = nf > 15, x = ax + ux * c + nx * (inset + dp / 2), z = az + uz * c + nz * (inset + dp / 2); if (!inPoly(p, x, z)) continue;
          let st, col = PAL[R() * PAL.length | 0]; if (nf < 3.6) { st = R() < .8 ? 4 : 3; if (R() < .25) col = [200 + R() * 40, 170 + R() * 50, 140 + R() * 60]; } else if (tall) { st = R() < .5 ? 2 : R() < .5 ? 5 : 1; if (st === 2) col = [175, 192, 205]; } else { const q = R(); st = fl > 9 ? (q < .3 ? 0 : q < .72 ? 1 : q < .88 ? 5 : 3) : (q < .22 ? 0 : q < .8 ? 1 : 3); }
          h = add(x, z, w - .06, dp, h, rot, st, col); if (!h) continue; if (h < 15) { const ar = w * dp; sA += ar; sH += ar * h; sC[0] += col[0] * ar; sC[1] += col[1] * ar; sC[2] += col[2] * ar; } if (L > bL) { bL = L; bR = rot; } if (h > 34) CITY.tops.push(x, landH(x, z) + h + (nf > 15 ? h * .1 : 0) + 3, z); if (first && fl > 5.5 && nf > 4 && nf < 13 && st !== 2 && st !== 5 && R() < .27) { CITY.cup.push([ax + ux * (inset + 2.6) + nx * (inset + 2.6), landH(x, z) + h - .2, az + uz * (inset + 2.6) + nz * (inset + 2.6), 1.7 + R() * .8, R() * 3 | 0]); } first = false; if (nf > 6 && R() < .75) add(x + (R() - .5) * w * .3, z + (R() - .5) * dp * .3, 2 + R() * 2.4, 2 + R() * 2, 1.4 + R() * 1.6, rot, 5, PAL[6], h);
          if (tall && R() < .5) add(x, z, (w) * .66, dp * .66, h * .18, rot, st, col, h);
        }
        if (!b.sub) for (let q = 5; q < L - 4; q += 7 + R() * 9) if (R() < .62) tree(ax + ux * q + nx * .9, az + uz * q + nz * .9, 1.7 + R() * 1.5, R() < .09 ? 2 : R() < .5 ? 0 : 1);
      }
      if (!b.sub && area > 1100 && fl < 12) { const a0 = Math.atan2(p[3] - p[1], p[2] - p[0]), k = Math.min(7, area / 420 | 0); for (let q = 0; q < k; q++) { const r = Math.sqrt(area) * .26, x = inf.cx + (R() - .5) * 2 * r, z = inf.cz + (R() - .5) * 2 * r, w = 5 + R() * 8, d = 4 + R() * 6; if (inPoly(p, x, z) && edgeDist(p, x, z) > 13) add(x, z, w, d, 1.8 + (R() * (fl > 5 ? 4 : 2) | 0) * 1.5, a0, R() < .75 ? 4 : 6, R() < .7 ? PAL[R() * PAL.length | 0] : [176, 182, 186]); } }
      if (sA > 60) { const ca = Math.cos(bR), sa = Math.sin(bR); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < m; i++) { const u = p[i * 2] * ca + p[i * 2 + 1] * sa, v = -p[i * 2] * sa + p[i * 2 + 1] * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, fill = Math.min(1, area / ((u1 - u0) * (v1 - v0))), k = Math.sqrt(fill), H = sH / sA * Math.min(1, .55 + sA / area * .6); CITY.pr.push([uc * ca - vc * sa, uc * sa + vc * ca, Math.max(4, (u1 - u0) * k - 4.4), Math.max(4, (v1 - v0) * k - 4.4), H, bR, sC[0] / sA, sC[1] / sA, sC[2] / sA]); }
      if (area > 2200 && !b.sub) for (let q = 0; q < 3; q++) tree(inf.cx + (R() - .5) * 14, inf.cz + (R() - .5) * 14, 2 + R() * 1.6, 1);
    } else if (b.t === 3) { // barrios populares: ladrillo a la vista y chapa de colores
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m; i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); z0 = Math.min(z0, p[i * 2 + 1]); z1 = Math.max(z1, p[i * 2 + 1]); } const rot = R() * .4;
      for (let x = x0 + 2; x < x1; x += 4.4) for (let z = z0 + 2; z < z1; z += 4.4) if (inPoly(p, x, z) && R() < .93) { const cs = [[188, 104, 74], [196, 120, 84], [176, 96, 70], [90, 150, 180], [214, 180, 80], [196, 90, 100], [150, 170, 120]]; add(x + R() - .5, z + R() - .5, 4 + R(), 4 + R(), 1.6 + (R() * 4 | 0) * 1.35, rot, 7, cs[R() < .7 ? R() * 3 | 0 : R() * 7 | 0]); }
    } else if (b.t === 2) { // predios grandes: galpones, playas, clubes
      const k = Math.min(60, area / 2600), a0 = Math.atan2(p[3] - p[1], p[2] - p[0]); for (let q = 0; q < k; q++) { const x = inf.cx + (R() - .5) * Math.sqrt(area) * 1.5, z = inf.cz + (R() - .5) * Math.sqrt(area) * 1.5, w = 14 + R() * 30, d = 9 + R() * 14; if (inPoly(p, x, z) && edgeDist(p, x, z) > Math.hypot(w, d) / 2) add(x, z, w, d, 3 + R() * 4, a0 + (R() < .3 ? 1.5708 : 0), 6, [[176, 182, 186], [150, 160, 170], [190, 150, 130], [205, 205, 198]][R() * 4 | 0]); }
      for (let q = 0; q < Math.min(120, area / 700); q++) { const x = inf.cx + (R() - .5) * Math.sqrt(area) * 1.6, z = inf.cz + (R() - .5) * Math.sqrt(area) * 1.6; if (inPoly(p, x, z)) tree(x, z, 2 + R() * 2, 1); }
    } else if (b.row) { const [ax, az, bx, bz] = b.row, L = Math.hypot(bx - ax, bz - az), k = Math.floor(L / 6.5); for (let q = 0; q < k; q++) { const t = (q + .5 + (R() - .5) * .3) / k; tree(lerp(ax, bx, t), lerp(az, bz, t), 2 + R() * 1.1, R() < .3 ? 2 : R() < .5 ? 1 : 0); }
    } else if (b.t === 1 || b.t === 4 || b.t === 6) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m; i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); z0 = Math.min(z0, p[i * 2 + 1]); z1 = Math.max(z1, p[i * 2 + 1]); }
      const golf = px > 830 && px < 1010 && py > 380 && py < 520, sp = b.t === 4 ? 40 : b.t === 6 ? 420 : golf ? 420 : area > 60000 ? 260 : 80, k = Math.min(3200, (x1 - x0) * (z1 - z0) / sp);
      for (let q = 0; q < k; q++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (inPoly(p, x, z) && (area < 4000 || vnoise(x / 60, z / 60, 4096) > .42) && coastDist(x, z) > 5 && (x - wx(1381.5)) ** 2 + (z - wz(915)) ** 2 > 420) tree(x, z, 2 + R() * 2.4, R() < .06 ? 2 : R() < .55 ? 1 : 0); }
      if (b.t === 6) { const a0 = Math.atan2(p[3] - p[1], p[2] - p[0]); for (let q = 0; q < Math.min(500, area / 26); q++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (inPoly(p, x, z)) add(x, z, 1.6 + R() * 2.4, 1.4 + R() * 1.6, 1 + R() * 1.9, a0, 7, [205, 200, 188]); } }
    }
  }
  /* docks de ladrillo de Puerto Madero */
  for (const d of M.docks) { for (let k = 0; k < 4; k++) { const t = (k + .5) / 4, x = wx(lerp(d[0][0], d[3][0], t) - 3.6), z = wz(lerp(d[0][1], d[3][1], t)), L = Math.hypot(wx(d[3][0]) - wx(d[0][0]), wz(d[3][1]) - wz(d[0][1])); add(x, z, L / 4 - 9, 13, 9.4, Math.atan2(wz(d[3][1]) - wz(d[0][1]), wx(d[3][0]) - wx(d[0][0])), 3, [176, 92, 66]); } }
  /* ordenar por sector y tamaño para el nivel de detalle */
  CITY.n = n; const key = new Float64Array(n), idx = new Uint32Array(n); for (let i = 0; i < n; i++) { idx[i] = i; const s = D[i * 4 + 1] * Math.sqrt(D[i * 4] * D[i * 4 + 2]); key[i] = chunkOf(P[i * 4], P[i * 4 + 2]) * 1e5 - (D[i * 4 + 1] >= 15 || C[i * 4 + 3] === 7 && false ? 45000 : 0) - Math.min(4.4e4, s * 8); } idx.sort((a, b) => key[a] - key[b]);
  const P2 = new Float32Array(n * 4), D2 = new Float32Array(n * 4), C2 = new Uint8Array(n * 4); let cur = -1; for (let i = 0; i < n; i++) { const o = idx[i] * 4, q = i * 4; for (let k = 0; k < 4; k++) { P2[q + k] = P[o + k]; D2[q + k] = D[o + k]; C2[q + k] = C[o + k]; } const c = chunkOf(P2[q], P2[q + 2]); if (c !== cur) { CITY.chunks.push({ c, s: i, n: 0, top: 0, tall: 0 }); cur = c; } const k = CITY.chunks[CITY.chunks.length - 1]; k.n++; if (D2[q + 1] >= 15) k.tall++; k.top = Math.max(k.top, P2[q + 1] + D2[q + 1]); }
  CITY.P = P2; CITY.D = D2; CITY.C = C2;
  /* arboles por sector */
  const tn = trees.length / 5, ti = new Uint32Array(tn); for (let i = 0; i < tn; i++) ti[i] = i; const tk = i => chunkOf(trees[i * 5], trees[i * 5 + 2]); ti.sort((a, b) => tk(a) - tk(b)); const T = new Float32Array(tn * 4), K = new Uint8Array(tn * 4); cur = -1; CITY.tch = []; for (let i = 0; i < tn; i++) { const o = ti[i] * 5; T[i * 4] = trees[o]; T[i * 4 + 1] = trees[o + 1]; T[i * 4 + 2] = trees[o + 2]; T[i * 4 + 3] = trees[o + 3]; const v = 200 + R() * 55, k = trees[o + 4]; const col = k === 2 ? [132, 108, 160] : k === 1 ? [70, 96, 44] : [96, 118, 52]; K[i * 4] = col[0] * v / 255; K[i * 4 + 1] = col[1] * v / 255; K[i * 4 + 2] = col[2] * v / 255; const c = chunkOf(T[i * 4], T[i * 4 + 2]); if (c !== cur) { CITY.tch.push({ c, s: i, n: 0 }); cur = c; } CITY.tch[CITY.tch.length - 1].n++; } CITY.T = T; CITY.TK = K; CITY.tn = tn;
  /* tabla espacial para colisiones */
  const G = HG, head = new Int32Array(G * G).fill(-1), next = new Int32Array(n); for (let i = 0; i < n; i++) { const a = hcell(P2[i * 4]), b = hcell(P2[i * 4 + 2]); next[i] = head[b * G + a]; head[b * G + a] = i; } CITY.head = head; CITY.next = next;
}
const HG = 340, HC = 48, hcell = v => clamp(Math.floor(v / HC) + HG / 2, 0, HG - 1);
/* choque de una esfera contra edificios; devuelve la altura del techo o 0 */
function hitBuilding(x, y, z, r) { HIT.i = -1; HIT.k = null; if (y > 190) return 0; const a = hcell(x), b = hcell(z), P = CITY.P, D = CITY.D; for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { if (i < 0 || j < 0 || i >= HG || j >= HG) continue; for (let k = CITY.head[j * HG + i]; k >= 0; k = CITY.next[k]) { const o = k * 4, top = P[o + 1] + D[o + 1]; if (y - r > top || y + r < P[o + 1]) continue; const dx = x - P[o], dz = z - P[o + 2], c = Math.cos(P[o + 3]), s = Math.sin(P[o + 3]), u = Math.abs(dx * c + dz * s), v = Math.abs(-dx * s + dz * c); if (u < D[o] / 2 + r && v < D[o + 2] / 2 + r) { HIT.i = k; return top; } } } return CITY.solids ? CITY.solids(x, y, z, r) : 0; }
