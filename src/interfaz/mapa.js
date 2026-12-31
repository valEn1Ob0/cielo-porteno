/* ===== Mapa de la ciudad =====
   A pantalla completa, con las calles reales, los 48 barrios de la Capital, las localidades del conurbano, los lugares de
   interes y el destino marcado. Se arrastra, se acerca con la rueda, con dos dedos o con el mando. */
const MAP = { x: 0, z: 0, k: 0.12, way: null, sel: null, cals: null, pinch: 0, antes: null, puntos: null, ult: '' };
const BAR = { caba: [], gba: [], nom: '' };
const TIPOL = {
  volar: ['#ffc35a', 'Para volar'],
  ver: ['#8fcdf0', 'Para visitar'],
  futbol: ['#8fe39a', 'Canchas'],
  secreto: ['#e9a0ff', 'Encontrados'],
};
const CLASE_LM = { river: 'futbol', boca: 'futbol', huracan: 'futbol', sanlo: 'futbol', velez: 'futbol', racing: 'futbol', indep: 'futbol', ferro: 'futbol', aero: 'volar' }; // prettier-ignore
function initBarrios() {
  const d = JSON.parse($('barrios').textContent);
  BAR.caba = d.caba.map(([n, c, t, p]) => {
    const P = new Float32Array(p.length);
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < p.length; i += 2) {
      P[i] = wx(p[i]);
      P[i + 1] = wz(p[i + 1]);
      x0 = Math.min(x0, P[i]);
      x1 = Math.max(x1, P[i]);
      z0 = Math.min(z0, P[i + 1]);
      z1 = Math.max(z1, P[i + 1]);
    }
    return { n, x: wx(c[0]), z: wz(c[1]), t: t * S, P, c: [x0, z0, x1, z1] };
  });
  BAR.gba = d.gba.map(([n, x, z, h]) => ({ n, x: wx(x), z: wz(z), h }));
  /* limites aproximados en provincia: cada punto pertenece a la localidad que le queda mas cerca */
  const M = 30000;
  for (const a of BAR.gba) {
    let q = [[-M, -M], [M, -M], [M, M], [-M, M]]; // prettier-ignore
    const v = BAR.gba
      .filter((b) => b !== a)
      .map((b) => [Math.hypot(b.x - a.x, b.z - a.z), b])
      .sort((p, r) => p[0] - r[0])
      .slice(0, 22);
    for (const [l, b] of v) {
      const nx = (b.x - a.x) / l,
        nz = (b.z - a.z) / l,
        c = nx * (a.x + b.x) * 0.5 + nz * (a.z + b.z) * 0.5,
        r = [];
      for (let i = 0; i < q.length; i++) {
        const p = q[i],
          s = q[(i + 1) % q.length],
          dp = p[0] * nx + p[1] * nz - c,
          ds = s[0] * nx + s[1] * nz - c;
        if (dp <= 0) r.push(p);
        if (dp < 0 !== ds < 0 && dp !== ds) {
          const t = dp / (dp - ds);
          r.push([p[0] + (s[0] - p[0]) * t, p[1] + (s[1] - p[1]) * t]);
        }
      }
      q = r;
    }
    a.q = q;
  }
}
/* nombre del barrio o la localidad en un punto */
function barrioEn(x, z) {
  if (coastDist(x, z) < -30) return 'Río de la Plata';
  for (const b of BAR.caba) if (x > b.c[0] && x < b.c[2] && z > b.c[1] && z < b.c[3] && inPoly(b.P, x, z)) return b.n;
  if (inPoly(CITY.cap, x, z)) {
    let m = 1e9,
      r = '';
    for (const b of BAR.caba) {
      const d = edgeDist(b.P, x, z);
      if (d < m) ((m = d), (r = b.n));
    }
    return r;
  }
  let m = 1e18,
    r = '';
  for (const b of BAR.gba) {
    const d = (b.x - x) ** 2 + (b.z - z) ** 2;
    if (d < m) ((m = d), (r = b.n));
  }
  return r;
}
/* al cambiar de barrio, el nombre aparece un momento en pantalla */
function stepBarrio() {
  if (T < (BAR.t || 0)) return;
  BAR.t = T + 0.5;
  if (T < BAR.t - 5) BAR.t = T;
  const p = P.ej && !AP.on ? P.ej.p : P.pos,
    n = p.y > 1100 ? BAR.nom : barrioEn(p.x, p.z);
  if (n === BAR.nom) return;
  /* tiene que quedarse un momento: cruzar una esquina no cuenta */
  if (BAR.cand !== n) return (BAR.cand = n);
  /* de ida y vuelta por el mismo limite no se repite */
  const ya = BAR.vis || (BAR.vis = new Map());
  BAR.nom = n;
  if (T - (ya.get(n) ?? -99) < 40 && T >= (ya.get(n) ?? 0)) return;
  ya.set(n, T);
  BAR.ver = T;
  BAR.cart = n;
}
function dibujarBarrio(g, u, sube = 0) {
  const e = T - (BAR.ver ?? -99);
  if (e < 0 || e > 4.6 || !BAR.cart) return;
  const a = Math.min(1, e * 2.5, (4.6 - e) * 1.4),
    tac = !!IN.touch, // con botones en pantalla las esquinas estan ocupadas: va arriba, al centro
    y = tac ? Math.max(104, HH * 0.23) : HH - sube - 34 * u;
  g.save();
  g.globalAlpha = a;
  g.textAlign = tac ? 'center' : 'right';
  g.textBaseline = 'alphabetic';
  g.font = `800 ${Math.max(30, 50 * u)}px "Saira Extra Condensed","Arial Narrow",sans-serif`;
  g.lineJoin = 'round';
  g.lineWidth = 6 * u;
  g.strokeStyle = 'rgba(12,8,8,.82)';
  const x = (tac ? HW / 2 : HW - 26 * u) + (1 - Math.min(1, e * 3)) * 30;
  g.strokeText(BAR.cart, x, y);
  g.fillStyle = '#ff3b30';
  g.fillText(BAR.cart, x, y);
  g.restore();
}

function lugaresMapa() {
  if (MAP.puntos) return MAP.puntos;
  const L = [
    { n: 'Aeroparque', x: RWY.ax + (RWY.dx * RWY.len) / 2, z: RWY.az + (RWY.dz * RWY.len) / 2, c: 'volar', v: 1 },
  ];
  L.push({ n: 'Portaaviones', x: CV.x, z: CV.z, c: 'volar', v: 1 });
  for (const k in LM) if (k !== 'aero' && k !== 'porta') L.push({ n: LM[k][3], x: wx(LM[k][0]), z: wz(LM[k][1]), c: CLASE_LM[k] || 'ver', k }); // prettier-ignore
  for (const s of SEC.l) if (s.x && secreto(s.id)) L.push({ n: s.n, x: wx(s.x), z: wz(s.z), c: 'secreto' });
  return (MAP.puntos = L);
}
function calles2D() {
  if (MAP.cals) return MAP.cals;
  const c = new Path2D(),
    a = new Path2D(),
    m = new Path2D(),
    v = new Path2D(),
    b = new Path2D();
  for (const s of CITY.calles || []) {
    c.moveTo(s[0], s[1]);
    c.lineTo(s[2], s[3]);
  }
  for (const h of CITY.hwy) h.forEach((p, i) => (i ? a.lineTo(p[0], p[1]) : a.moveTo(p[0], p[1])));
  for (const q of CITY.blocks) {
    const d = [1, 4, 5, 6].includes(q.t) ? v : m;
    for (let i = 0; i < q.p.length; i += 2) i ? d.lineTo(q.p[i], q.p[i + 1]) : d.moveTo(q.p[0], q.p[1]);
    d.closePath();
  }
  for (const q of BAR.caba) {
    for (let i = 0; i < q.P.length; i += 2) i ? b.lineTo(q.P[i], q.P[i + 1]) : b.moveTo(q.P[0], q.P[1]);
    b.closePath();
  }
  const g = new Path2D();
  for (const q of BAR.gba) {
    q.q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
  }
  const cap = new Path2D(),
    fuera = new Path2D();
  fuera.rect(-4e4, -4e4, 8e4, 8e4);
  for (const q of [cap, fuera]) {
    for (let i = 0; i < CITY.cap.length; i += 2) i ? q.lineTo(CITY.cap[i], CITY.cap[i + 1]) : q.moveTo(CITY.cap[0], CITY.cap[1]); // prettier-ignore
    q.closePath();
  }
  return (MAP.cals = { c, a, m, v, b, g, cap, fuera });
}
/* agua: se lee la distancia a la costa a un tercio de resolucion y se agranda suavizada */
function aguaMapa(w, h) {
  const n = 3,
    W = Math.ceil(w / n),
    H = Math.ceil(h / n),
    c = MAP.ag || (MAP.ag = document.createElement('canvas'));
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const g = c.getContext('2d'),
    im = g.createImageData(W, H),
    D = im.data,
    px = n / MAP.k;
  for (let j = 0, o = 0; j < H; j++)
    for (let i = 0; i < W; i++, o += 4) {
      const x = MAP.x + (i * n - w / 2) / MAP.k,
        z = MAP.z + (j * n - h / 2) / MAP.k,
        d = coastDist(clamp(x, -8100, 8100), clamp(z, -8100, 8100)),
        a = clamp(0.5 - d / px, 0, 1),
        p = clamp(-d / 900, 0, 1);
      D[o] = 96 - p * 34;
      D[o + 1] = 141 - p * 38;
      D[o + 2] = 160 - p * 30;
      D[o + 3] = a * 255;
    }
  g.putImageData(im, 0, 0);
  return c;
}
function dibujarMapa() {
  const c = $('map-c'),
    r = c.getBoundingClientRect(),
    d = Math.min(devicePixelRatio || 1, 2),
    w = Math.round(r.width),
    h = Math.round(r.height);
  if (w < 20 || $('plano').hidden) return;
  if (c.width !== w * d || c.height !== h * d) {
    c.width = w * d;
    c.height = h * d;
  }
  const g = c.getContext('2d'),
    K = MAP.k,
    Q = calles2D(),
    X = (x) => (x - MAP.x) * K + w / 2,
    Z = (z) => (z - MAP.z) * K + h / 2,
    mundo = () => g.setTransform(d * K, 0, 0, d * K, d * (w / 2 - MAP.x * K), d * (h / 2 - MAP.z * K)),
    plano = () => g.setTransform(d, 0, 0, d, 0, 0);
  plano();
  g.fillStyle = '#d8d3c3';
  g.fillRect(0, 0, w, h);
  mundo();
  g.fillStyle = '#e6e2d5';
  g.fill(Q.cap);
  /* manzanas, plazas y calles */
  if (K > 0.055) {
    g.fillStyle = K > 0.25 ? '#cbc5b2' : '#cfc9b8';
    g.fill(Q.m);
  }
  g.fillStyle = '#a9bd8c';
  g.fill(Q.v);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#f7f5ee';
  g.lineWidth = Math.max(K > 0.055 ? 9 : 5, 0.8 / K);
  g.stroke(Q.c);
  g.strokeStyle = '#b98d33';
  g.lineWidth = Math.max(20, 3.6 / K);
  g.stroke(Q.a);
  g.strokeStyle = '#f2c25a';
  g.lineWidth = Math.max(13, 2.2 / K);
  g.stroke(Q.a);
  /* limites: firmes en la Capital, punteados y suaves en provincia porque son aproximados */
  g.save();
  g.clip(Q.fuera, 'evenodd');
  g.setLineDash([5 / K, 5 / K]);
  g.strokeStyle = 'rgba(178,32,28,.42)';
  g.lineWidth = 1.1 / K;
  g.stroke(Q.g);
  g.restore();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(190,30,26,.75)';
  g.lineWidth = 1.7 / K;
  g.stroke(Q.b);
  g.lineWidth = 3.4 / K;
  g.strokeStyle = 'rgba(150,20,18,.9)';
  g.stroke(Q.cap);
  plano();
  g.imageSmoothingEnabled = true;
  g.drawImage(aguaMapa(w, h), 0, 0, Math.ceil(w / 3) * 3, Math.ceil(h / 3) * 3);
  /* pista y portaaviones */
  mundo();
  g.strokeStyle = '#3a3f45';
  g.lineWidth = Math.max(34, 4 / K);
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(RWY.ax, RWY.az);
  g.lineTo(RWY.bx, RWY.bz);
  g.stroke();
  plano();
  /* nombres de barrios en rojo: primero los mas grandes, y ninguno pisa a otro */
  const cajas_ = [],
    entra = (x, y, a, b) => {
      const q = [x - a / 2, y - b / 2, x + a / 2, y + b / 2];
      if (cajas_.some((o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) return false;
      cajas_.push(q);
      return true;
    },
    texto = (n, x, y, t, col, f = 800) => {
      g.font = `${f} ${t}px "Saira Extra Condensed","Arial Narrow",sans-serif`;
      const L = n.split(' '),
        ren = L.length > 1 && t > 15 ? (L.length === 2 ? L : [L.slice(0, Math.ceil(L.length / 2)).join(' '), L.slice(Math.ceil(L.length / 2)).join(' ')]) : [n], // prettier-ignore
        an = Math.max(...ren.map((q) => g.measureText(q).width));
      if (x < -an || x > w + an || y < -40 || y > h + 40 || !entra(x, y, an + 4, ren.length * t * 0.92)) return;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = Math.max(3, t * 0.2);
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(250,246,236,.92)';
      ren.forEach((q, i) => g.strokeText(q, x, y + (i - (ren.length - 1) / 2) * t * 0.9));
      g.fillStyle = col;
      ren.forEach((q, i) => g.fillText(q, x, y + (i - (ren.length - 1) / 2) * t * 0.9));
    };
  /* los puntos y vos no se tapan */
  const vis = lugaresMapa().filter((p) => X(p.x) > -20 && Z(p.z) > -20 && X(p.x) < w + 20 && Z(p.z) < h + 20);
  for (const p of vis) cajas_.push([X(p.x) - 9, Z(p.z) - 9, X(p.x) + 9, Z(p.z) + 9]);
  const yo = MAP.antes === 'menu' ? null : [X(P.pos.x), Z(P.pos.z)];
  if (yo) entra(yo[0], yo[1], 26, 26);
  if (K > 0.03)
    for (const b of [...BAR.caba].sort((p, q) => q.t - p.t)) texto(b.n.toUpperCase(), X(b.x), Z(b.z), clamp(b.t * K * 0.21, 10.5, 46), '#c8201b'); // prettier-ignore
  else texto('CIUDAD DE BUENOS AIRES', X(wx(880)), Z(wz(950)), 26, '#c8201b');
  for (const b of BAR.gba) {
    if (coastDist(clamp(b.x, -8100, 8100), clamp(b.z, -8100, 8100)) < 0) continue;
    texto(
      b.n.toUpperCase(),
      X(b.x),
      Z(b.z),
      clamp((b.h > 2e5 ? 15 : b.h > 6e4 ? 13 : 11) + K * 26, 11, 26),
      '#b3302b',
      700,
    );
  }
  g.fillStyle = 'rgba(235,244,248,.85)';
  g.font = `italic 400 ${clamp(120 * K, 15, 34)}px B612,sans-serif`;
  g.textAlign = 'center';
  g.fillText('Río de la Plata', X(wx(2050)), Z(wz(450)));
  /* lugares */
  for (const p of vis) {
    const x = X(p.x),
      y = Z(p.z);
    /* de lejos, solo puntos: que no tapen los nombres */
    if (K < 0.06 && p.c !== 'volar' && MAP.sel !== p) {
      g.beginPath();
      g.arc(x, y, 3.4, 0, 7);
      g.fillStyle = TIPOL[p.c][0];
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = '#12212d';
      g.stroke();
      continue;
    }
    icono(g, x, y, p, MAP.sel === p);
    g.font = '700 13px B612,sans-serif';
    const an = g.measureText(p.n).width;
    if (MAP.sel === p || ((K > 0.17 || p.c === 'volar') && entra(x + 14 + an / 2, y, an, 15))) {
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.lineWidth = 3.4;
      g.strokeStyle = 'rgba(16,24,32,.86)';
      g.strokeText(p.n, x + 13, y);
      g.fillStyle = '#fff';
      g.fillText(p.n, x + 13, y);
    }
  }
  /* destino y recorrido */
  if (MAP.way) {
    const x = X(MAP.way.x),
      y = Z(MAP.way.z);
    if (yo) {
      g.strokeStyle = '#b04be0';
      g.lineWidth = 3;
      g.setLineDash([9, 7]);
      g.beginPath();
      g.moveTo(yo[0], yo[1]);
      g.lineTo(x, y);
      g.stroke();
      g.setLineDash([]);
    }
    bandera(g, x, y, 1);
  }
  for (const s of SHIPS) {
    const x = X(s.g.position.x),
      y = Z(s.g.position.z);
    if (s.L < 40 && K < 0.12) continue;
    g.fillStyle = '#f2f6f8';
    g.beginPath();
    g.ellipse(x, y, clamp(s.L * K * 0.5, 2.5, 30), clamp(s.W * K * 0.5, 1.6, 8), Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), 0, 7); // prettier-ignore
    g.fill();
  }
  if (yo) flechaYo(g, yo[0], yo[1], 13);
  /* escala */
  const m = [100, 200, 500, 1000, 2000, 5000, 10000].find((q) => (q / MPU) * K > 70) || 10000,
    l = (m / MPU) * K;
  g.fillStyle = 'rgba(12,26,38,.82)';
  g.fillRect(14, h - 40, l + 20, 26);
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(24, h - 24);
  g.lineTo(24, h - 19);
  g.lineTo(24 + l, h - 19);
  g.lineTo(24 + l, h - 24);
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '700 11px B612,sans-serif';
  g.textAlign = 'center';
  g.fillText(m < 1000 ? m + ' m' : m / 1000 + ' km', 24 + l / 2, h - 30);
  if (IN.src === 'pad') {
    g.strokeStyle = 'rgba(20,10,10,.8)';
    g.beginPath();
    g.moveTo(w / 2 - 14, h / 2);
    g.lineTo(w / 2 + 14, h / 2);
    g.moveTo(w / 2, h / 2 - 14);
    g.lineTo(w / 2, h / 2 + 14);
    g.stroke();
  }
}
function flechaYo(g, x, y, s) {
  const a = AP.on ? AP.a : Math.atan2(P.vel.x, -P.vel.z);
  g.save();
  g.translate(x, y);
  g.rotate(P.vel.lengthSq() < 1 && !AP.on ? Math.atan2(f_.x, -f_.z) : a);
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(s * 0.72, s * 0.8);
  g.lineTo(0, s * 0.42);
  g.lineTo(-s * 0.72, s * 0.8);
  g.closePath();
  g.fillStyle = '#fff';
  g.strokeStyle = '#101820';
  g.lineWidth = 2.5;
  g.stroke();
  g.fill();
  g.restore();
}
function bandera(g, x, y, k) {
  g.fillStyle = '#b04be0';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y - 15 * k, 8.5 * k, Math.PI * 0.82, Math.PI * 2.18);
  g.lineTo(x, y);
  g.closePath();
  g.stroke();
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y - 15 * k, 3 * k, 0, 7);
  g.fill();
}
/* dibujo adentro del circulo segun que es */
function icono(g, x, y, p, sel) {
  const r = sel ? 11 : 8.5;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = '#12212d';
  g.fill();
  g.lineWidth = sel ? 3 : 2;
  g.strokeStyle = TIPOL[p.c][0];
  g.stroke();
  g.fillStyle = TIPOL[p.c][0];
  g.beginPath();
  if (p.c === 'volar') {
    for (const [a, b] of [[0, -6], [1.2, -1.5], [6, 1.8], [6, 3], [1.1, 1.8], [0.9, 4.2], [2.4, 5.5], [-2.4, 5.5], [-0.9, 4.2], [-1.1, 1.8], [-6, 3], [-6, 1.8], [-1.2, -1.5]]) g.lineTo(x + a, y + b); // prettier-ignore
  } else if (p.c === 'futbol') {
    g.arc(x, y, 4.4, 0, 7);
    g.moveTo(x + 2, y);
    g.arc(x, y, 1.6, 0, 7, true);
  } else for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin(i * 0.6283) * (i % 2 ? 2.1 : 5), y - Math.cos(i * 0.6283) * (i % 2 ? 2.1 : 5)); // prettier-ignore
  g.fill();
}
/* --- abrir, moverse y elegir --- */
function abrirMapa(de) {
  if (TU) return say('El mapa se abre en vuelo libre, combate y misiones', 2.4);
  MAP.antes = de || state;
  if (state === 'fly') state = 'pause';
  if (MAP.antes === 'menu') ((MAP.x = wx(980)), (MAP.z = wz(860)), (MAP.k = 0.085));
  else ((MAP.x = P.pos.x), (MAP.z = P.pos.z), (MAP.k = clamp(MAP.k, AP.on ? 0.3 : 0.1, 0.9))); // prettier-ignore
  MAP.sel = null;
  listaMapa();
  elegido();
  show('plano');
  dibujarMapa();
  $('map-x').focus({ preventScroll: true });
}
function cerrarMapa() {
  if (MAP.antes === 'menu') return show('menu');
  if (MAP.antes === 'pause') return show('pausa');
  state = 'fly';
  show(null);
  last = performance.now();
}
function listaMapa() {
  const L = $('map-l');
  L.textContent = '';
  $('map-s').textContent = `Sorpresas: ${(SET.sec || []).length} de ${SEC.l.length}`;
  for (const c in TIPOL) {
    const q = lugaresMapa().filter((p) => p.c === c);
    if (!q.length) continue;
    const h = document.createElement('h3');
    h.textContent = TIPOL[c][1];
    h.style.setProperty('--c', TIPOL[c][0]);
    L.append(h);
    for (const p of q) {
      const b = document.createElement('button');
      b.textContent = p.n;
      b.onclick = () => {
        MAP.sel = p;
        MAP.x = p.x;
        MAP.z = p.z;
        MAP.k = Math.max(MAP.k, 0.22);
        elegido();
        dibujarMapa();
      };
      L.append(b);
    }
  }
}
/* panel de abajo: que hay elegido y que se puede hacer */
function elegido() {
  const p = MAP.sel,
    v = MAP.antes === 'menu',
    o = p || MAP.way;
  $('map-n').textContent = p ? p.n : MAP.way ? MAP.way.n || 'Destino marcado' : 'Tocá el mapa para elegir un punto';
  const b = o ? barrioEn(o.x, o.z) : BAR.nom,
    d = o && !v ? (Math.hypot(o.x - P.pos.x, o.z - P.pos.z) * MPU) / 1000 : 0;
  $('map-b').textContent = [o && b, d ? `a ${d.toFixed(1).replace('.', ',')} km` : ''].filter(Boolean).join(', ');
  $('map-ir').disabled = $('map-d').disabled = !o;
  $('map-d').textContent = MAP.way && !p ? 'Sacar el destino' : 'Marcar como destino';
  $('map-ir').textContent = v ? 'Manejar desde ahí' : AP.on ? 'Ir hasta ahí en auto' : 'Ir volando hasta ahí';
}
function tocarMapa(px, py) {
  const c = $('map-c').getBoundingClientRect();
  let m = 16,
    q = null;
  for (const p of lugaresMapa()) {
    const d = Math.hypot((p.x - MAP.x) * MAP.k + c.width / 2 - px, (p.z - MAP.z) * MAP.k + c.height / 2 - py);
    if (d < m) ((m = d), (q = p));
  }
  if (!q) {
    const x = MAP.x + (px - c.width / 2) / MAP.k,
      z = MAP.z + (py - c.height / 2) / MAP.k;
    q = { n: barrioEn(x, z), x, z, c: 'ver', libre: 1 };
  }
  MAP.sel = q;
  if (q.libre) ((MAP.way = { x: q.x, z: q.z, n: q.n }), (MAP.sel = null), ev('sel')); // prettier-ignore
  elegido();
  dibujarMapa();
}
/* calle mas cercana, para no aparecer adentro de una manzana */
function calleCerca(x, z) {
  let m = 1e18,
    r = [x, z, 0];
  for (const s of CITY.calles) {
    const dx = s[2] - s[0],
      dz = s[3] - s[1],
      t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz), 0.1, 0.9),
      a = s[0] + dx * t,
      b = s[1] + dz * t,
      d = (a - x) ** 2 + (b - z) ** 2;
    if (d < m) ((m = d), (r = [a, b, Math.atan2(dx, -dz)]));
  }
  return r;
}
/* desde ahi, el carril mas cercano con lugar adelante: que no aparezca pegado a una estacion o un cantero */
function carrilLibre(x, z, a) {
  const fx = Math.sin(a),
    fz = -Math.cos(a);
  for (let i = 0; i < 22; i++) {
    const w = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.6,
      px = x - fz * w,
      pz = z + fx * w,
      h = pisoAP(px, pz);
    let ok = true;
    for (let l = -5; l < 34 && ok; l += 1.5)
      for (const s of [-1, 0, 1]) {
        const X = px + fx * l - fz * s,
          Z = pz + fz * l + fx * s,
          y = pisoAP(X, Z);
        if (Math.abs(y - h) > 0.22 || hitBuilding(X, y + 0.6, Z, 0.4) || coastDist(X, Z) < 1) ok = false;
      }
    if (ok) {
      despejarCalle(px, pz, a);
      return [px, pz, a];
    }
  }
  return [x, z, a];
}
function irAlDestino() {
  const o = MAP.sel || MAP.way;
  if (!o) return;
  const menu = MAP.antes === 'menu';
  if (menu || AP.on) {
    if (menu) startCalle();
    const [x, z, a] = carrilLibre(...calleCerca(o.x, o.z));
    if (AP.m === 'auto' && AP.me) {
      AP.p.set(x, pisoAP(x, z), z);
      Object.assign(AP, { a, u: 0, w: 0, ro: 0, sv: 0, cp: 0 });
    } else {
      AP.p.set(x, pisoAP(x, z), z);
      ponerAuto((Math.random() * 7) | 0, [Math.random() * 0.5, Math.random() * 0.2, Math.random() * 0.3], x, z, a);
      AP.cp = 0;
    }
  } else {
    /* volando: se llega de frente al lugar, a buena altura */
    const d = V3(o.x - P.pos.x, 0, o.z - P.pos.z);
    if (d.lengthSq() < 1) d.set(0, 0, -1);
    d.normalize();
    P.gnd = P.skid = false;
    P.pos.set(o.x - d.x * 460, Math.max(230, groundH(o.x, o.z) + 170), o.z - d.z * 460);
    lookQ(P.q, d.clone(), AXU);
    P.vel.copy(d).multiplyScalar(130);
    P.thr = Math.max(P.thr, 0.7);
    P.gearOn = false;
    P.w.set(0, 0, 0);
    camS.init = false;
    if (mode !== 'libre') TR.usado = true;
  }
  havePrev = false;
  BAR.nom = '';
  BAR.vis = null;
  MAP.way = null;
  state = 'fly';
  show(null);
  last = performance.now();
}
/* flecha al destino mientras se vuela o se maneja, y aviso al llegar */
function stepDestino() {
  if (!MAP.way) return;
  const d = Math.hypot(MAP.way.x - P.pos.x, MAP.way.z - P.pos.z);
  if (d < (AP.on ? 14 : 130)) {
    say(`Llegaste a ${MAP.way.n}`, 3);
    ev('aro');
    MAP.way = null;
  }
}
/* --- controles del mapa --- */
function acercarMapa(f, px, py) {
  const c = $('map-c').getBoundingClientRect(),
    x = MAP.x + ((px ?? c.width / 2) - c.width / 2) / MAP.k,
    z = MAP.z + ((py ?? c.height / 2) - c.height / 2) / MAP.k;
  MAP.k = clamp(MAP.k * f, 0.022, 1.6);
  MAP.x = x - ((px ?? c.width / 2) - c.width / 2) / MAP.k;
  MAP.z = z - ((py ?? c.height / 2) - c.height / 2) / MAP.k;
  pedirMapa();
}
function moverMapa(dx, dy) {
  MAP.x = clamp(MAP.x - dx / MAP.k, -20000, 20000);
  MAP.z = clamp(MAP.z - dy / MAP.k, -20000, 20000);
  pedirMapa();
}
let mapaPed = 0;
function pedirMapa() {
  if (mapaPed) return;
  mapaPed = requestAnimationFrame(() => {
    mapaPed = 0;
    dibujarMapa();
  });
}
/* mando: se llama en cada cuadro con el mapa abierto */
function stepMapa(dt) {
  const o = IN.po;
  if (!o) return;
  const x = dzf(o.lx) + dzf(o.rx),
    y = dzf(o.ly) + dzf(o.ry),
    z = (o.r2 > 0.1 ? o.r2 : 0) - (o.l2 > 0.1 ? o.l2 : 0);
  if (x || y) moverMapa(-x * 620 * dt, -y * 620 * dt);
  if (z) acercarMapa(1 + z * dt * 1.7);
}
function initMapa() {
  const c = $('map-c'),
    D = new Map();
  let mov = 0,
    sep = 0;
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture(e.pointerId);
    D.set(e.pointerId, [e.offsetX, e.offsetY]);
    mov = 0;
    sep = 0;
  });
  c.addEventListener('pointermove', (e) => {
    const a = D.get(e.pointerId);
    if (!a) return;
    const dx = e.offsetX - a[0],
      dy = e.offsetY - a[1];
    D.set(e.pointerId, [e.offsetX, e.offsetY]);
    mov += Math.abs(dx) + Math.abs(dy);
    if (D.size === 1) return moverMapa(dx, dy);
    const [p, q] = [...D.values()],
      s = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (sep) acercarMapa(s / sep, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    sep = s;
    moverMapa(dx / 2, dy / 2);
  });
  const fin = (e) => {
    if (D.delete(e.pointerId) && !D.size && mov < 7 && e.type === 'pointerup') tocarMapa(e.offsetX, e.offsetY);
    sep = 0;
  };
  c.addEventListener('pointerup', fin);
  c.addEventListener('pointercancel', fin);
  c.addEventListener('wheel', (e) => (e.preventDefault(), acercarMapa(Math.exp(-e.deltaY * 0.0014), e.offsetX, e.offsetY)), { passive: false }); // prettier-ignore
  $('map-x').onclick = cerrarMapa;
  $('map-mas').onclick = () => acercarMapa(1.5);
  $('map-men').onclick = () => acercarMapa(1 / 1.5);
  $('map-yo').onclick = () => {
    MAP.x = P.pos.x;
    MAP.z = P.pos.z;
    pedirMapa();
  };
  $('map-ir').onclick = irAlDestino;
  $('map-d').onclick = () => {
    const p = MAP.sel;
    MAP.way = p ? { x: p.x, z: p.z, n: p.n } : null;
    MAP.sel = null;
    ev('sel');
    elegido();
    dibujarMapa();
  };
  addEventListener('resize', () => dibujarMapa());
}
