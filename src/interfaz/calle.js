/* ===== Pantalla en la calle: mapa chico, velocimetro, barrio y que se puede hacer ===== */
const MIN = { c: null, x: 0, z: 0, n: 0 };
/* mapa chico que gira con vos: calles reales, agua, autos cercanos y el destino en el borde */
function mapaChico(g, x, y, w, h, u) {
  const K = (AP.m === 'auto' ? 0.62 - clamp(Math.abs(AP.u) / 60, 0, 0.24) : 0.95) * u,
    Q = calles2D(),
    a = AP.az ?? AP.a,
    D = Math.hypot(w, h),
    lado = Math.ceil(D / K);
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 10);
  g.clip();
  g.fillStyle = '#d8d3c3';
  g.fillRect(x, y, w, h);
  g.translate(x + w / 2, y + h * 0.62);
  g.rotate(-a);
  g.scale(K, K);
  g.translate(-AP.p.x, -AP.p.z);
  const trazo = (p, c, l) => {
    g.strokeStyle = c;
    g.lineWidth = l;
    CanvasRenderingContext2D.prototype.stroke.call(g, p);
  };
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#c9c3b0';
  g.fill(Q.m);
  g.fillStyle = '#a5bb86';
  g.fill(Q.v);
  trazo(Q.c, '#f8f6f0', 9);
  trazo(Q.a, '#f2c25a', 14);
  trazo(Q.b, 'rgba(200,32,27,.55)', 2 / K);
  /* agua: se recalcula cada tanto alrededor */
  if (!MIN.c || Math.hypot(MIN.x - AP.p.x, MIN.z - AP.p.z) > lado * 0.12 || MIN.l < lado) {
    const n = 56,
      L = lado * 1.35,
      c = MIN.c || (MIN.c = document.createElement('canvas'));
    c.width = c.height = n;
    const q = c.getContext('2d'),
      im = q.createImageData(n, n);
    for (let j = 0, o = 0; j < n; j++)
      for (let i = 0; i < n; i++, o += 4) {
        const d = coastDist(AP.p.x + (i / (n - 1) - 0.5) * L, AP.p.z + (j / (n - 1) - 0.5) * L);
        im.data[o] = 92;
        im.data[o + 1] = 138;
        im.data[o + 2] = 158;
        im.data[o + 3] = clamp(0.5 - (d * n) / L, 0, 1) * 255;
      }
    q.putImageData(im, 0, 0);
    Object.assign(MIN, { x: AP.p.x, z: AP.p.z, l: L / 1.2, L });
  }
  g.drawImage(MIN.c, MIN.x - MIN.L / 2, MIN.z - MIN.L / 2, MIN.L, MIN.L);
  g.fillStyle = '#3d6fa8';
  for (const [c, i] of TRN.l) {
    posAuto(c, i, _tb);
    g.fillRect(_tb.x - 1.2, _tb.z - 1.2, 2.4, 2.4);
  }
  g.fillStyle = '#2f9e58';
  for (const d of AP.dej || []) g.fillRect(d.p.x - 2.4, d.p.z - 2.4, 4.8, 4.8);
  g.restore();
  const punto = (px, pz, f) => {
    const dx = px - AP.p.x,
      dz = pz - AP.p.z,
      c = Math.cos(-a),
      s = Math.sin(-a);
    let X = (dx * c - dz * s) * K,
      Y = (dx * s + dz * c) * K;
    const m = Math.max(Math.abs(X) / (w / 2 - 12), Y > 0 ? Y / (h * 0.38 - 12) : -Y / (h * 0.62 - 14), 1);
    f(x + w / 2 + X / m, y + h * 0.62 + Y / m, m > 1);
  };
  for (const p of lugaresMapa())
    if (Math.hypot(p.x - AP.p.x, p.z - AP.p.z) < lado * 0.7) punto(p.x, p.z, (a_, b_, f) => f || icono(g, a_, b_, p));
  if (MAP.way) punto(MAP.way.x, MAP.way.z, (a_, b_) => bandera(g, a_, b_ + 6, 0.8));
  flechaYo_(g, x + w / 2, y + h * 0.62, 10 * u, AP.a - a);
  /* marco dorado doble */
  g.lineWidth = 2;
  g.strokeStyle = '#e8b64c';
  g.beginPath();
  g.roundRect(x, y, w, h, 10);
  g.stroke();
  /* norte */
  g.font = `700 ${12 * u}px B612,sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  const rn = Math.min(w, h) / 2 - 11;
  g.fillText('N', x + w / 2 + Math.sin(-a) * (w / 2 - 13), y + h / 2 - Math.cos(-a) * rn);
}
function flechaYo_(g, x, y, s, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(s * 0.72, s * 0.8);
  g.lineTo(0, s * 0.42);
  g.lineTo(-s * 0.72, s * 0.8);
  g.closePath();
  g.fillStyle = '#fff';
  g.strokeStyle = '#101820';
  g.lineWidth = 2;
  g.stroke();
  g.fill();
  g.restore();
}
/* velocimetro: arco del cuentavueltas, velocidad y marcha */
function reloj_(g, x, y, r) {
  const a0 = Math.PI * 0.78,
    a1 = Math.PI * 2.22,
    k = clamp(AP.rpm, 0, 1);
  g.fillStyle = 'rgba(8,20,31,.72)';
  g.beginPath();
  g.arc(x, y, r * 1.1, 0, 7);
  g.fill();
  g.lineWidth = r * 0.1;
  g.lineCap = 'butt';
  const arco = (b, c, col) => {
    g.strokeStyle = col;
    g.beginPath();
    g.arc(x, y, r * 0.93, b, c);
    CanvasRenderingContext2D.prototype.stroke.call(g);
  };
  arco(a0, a1, 'rgba(255,255,255,.16)');
  arco(lerp(a0, a1, 0.84), a1, 'rgba(255,59,48,.55)');
  arco(a0, lerp(a0, a1, Math.max(0.01, k)), k > 0.84 ? '#ff3b30' : '#ffc35a');
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.font = `800 ${r * 0.86}px "Saira Extra Condensed","Arial Narrow",sans-serif`;
  g.fillText(Math.round((Math.abs(AP.u) / AE) * 3.6), x, y);
  g.font = `700 ${r * 0.2}px B612,sans-serif`;
  g.fillStyle = '#c7d6e0';
  g.fillText('km/h', x, y + r * 0.42);
  g.fillStyle = '#ffc35a';
  g.font = `700 ${r * 0.32}px "B612 Mono",monospace`;
  g.fillText(AP.mar, x, y + r * 0.78);
  /* estado del auto */
  const v = clamp(AP.hp / 100, 0, 1);
  g.fillStyle = 'rgba(8,20,31,.72)';
  g.fillRect(x - r, y + r * 1.18, r * 2, r * 0.13);
  g.fillStyle = v > 0.5 ? '#7fd18a' : v > 0.22 ? '#ffc35a' : '#ff3b30';
  g.fillRect(x - r, y + r * 1.18, r * 2 * v, r * 0.13);
}
function hudCalle(g, dt) {
  fundir(g, dt);
  const cx = HW / 2,
    sm = HW < 620,
    tac = !!IN.touch,
    u = clamp(Math.min(HW / 1100, HH / 720), 0.62, 1.25),
    F = (s, b) => (g.font = `700 ${Math.max(11, s * u * (b ? 1.04 : 1))}px "B612 Mono",ui-monospace,monospace`),
    w = (sm ? 128 : 226) * Math.max(0.8, u),
    h = (sm ? 96 : 150) * Math.max(0.8, u);
  g.textBaseline = 'middle';
  mapaChico(g, 18, tac ? 18 : HH - h - 18, w, h, Math.max(0.8, u));
  if (AP.m === 'auto') reloj_(g, HW - 78 * u - 18, tac ? 100 * u : HH - 98 * u, 66 * u);
  /* que se puede hacer aca */
  let s = '';
  if (AP.m === 'pie') {
    let m = 8;
    for (const [c, i] of TRN.l) {
      posAuto(c, i, _tb);
      const e = Math.hypot(_tb.x - AP.p.x, _tb.z - AP.p.z);
      if (e < m) ((m = e), (s = `subirte al ${MAN[c.t[i]].n.toLowerCase()}`));
    }
    for (const d of AP.dej || []) {
      const e = Math.hypot(d.p.x - AP.p.x, d.p.z - AP.p.z);
      if (e < m) ((m = e), (s = `volver a tu ${MAN[d.tp].n.toLowerCase()}`));
    }
    if (AP.desc === 'avion' && AP.p.distanceTo(AP.av.p) < 9) s = 'volver al avión';
    else if (!s && cercaHangar()) s = 'salir a volar';
  }
  const b = $('t-auto');
  b.hidden = !(AP.m === 'auto' || s);
  b.textContent = AP.m === 'auto' ? 'Bajar' : 'Subir';
  if (s && !tac) {
    F(15);
    const t = `${teclaAP()}: ${s}`,
      a = g.measureText(t).width + 30 * u,
      y = HH * 0.68;
    g.fillStyle = 'rgba(8,20,31,.78)';
    g.beginPath();
    g.roundRect(cx - a / 2, y - 17 * u, a, 34 * u, 8);
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = '#e8b64c';
    CanvasRenderingContext2D.prototype.stroke.call(g);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(t, cx, y + 1);
  }
  if (!tac) {
    const c = clockText();
    F(sm ? 16 : 20, 1);
    g.textAlign = 'right';
    g.fillStyle = '#fff';
    g.fillText(c.h.slice(0, 5), HW - 24, 28);
    if (MAP.way) {
      F(13);
      g.fillStyle = '#dca8f5';
      g.fillText(`${MAP.way.n}: ${((Math.hypot(MAP.way.x - AP.p.x, MAP.way.z - AP.p.z) * MPU) / 1000).toFixed(1).replace('.', ',')} km`, HW - 24, 28 + 22 * u); // prettier-ignore
    }
  }
  dibujarBarrio(g, u, AP.m === 'auto' && !tac ? 168 * u : 0);
  drawMsgs(g, cx, u, F, sm);
}
/* colgado del paracaidas */
function hudParacaidas(g, dt) {
  fundir(g, dt);
  const e = P.ej,
    u = clamp(Math.min(HW / 1100, HH / 720), 0.62, 1.25),
    F = (s, b) => (g.font = `700 ${Math.max(11, s * u * (b ? 1.04 : 1))}px "B612 Mono",ui-monospace,monospace`);
  g.textBaseline = 'middle';
  if (mode === 'libre' && e.ts < 0 && e.t > PARA.llena) {
    const al = Math.max(0, e.p.y - Math.max(0, groundH(e.p.x, e.p.z))) * MPU;
    F(15);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(`${Math.round(al)} m   ${(-e.v.y * MPU).toFixed(0)} m/s`, HW / 2, HH - 84 * u);
    F(12);
    g.fillStyle = '#c7d6e0';
    g.fillText('Izquierda y derecha: girar.  Adelante: ir más rápido', HW / 2, HH - 60 * u);
  }
  dibujarBarrio(g, u);
  drawMsgs(g, HW / 2, u, F, HW < 620);
}
