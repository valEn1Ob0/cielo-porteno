/* ===== HUD, menus y bucle principal ===== */
const $ = (id) => document.getElementById(id);
const hc = $('hud'),
  hx = hc.getContext('2d');
/* todo lo que se escribe o se traza lleva un borde oscuro: se lee igual contra una nube blanca que de noche */
const BOR = 'rgba(0,20,14,.78)';
{
  const C = CanvasRenderingContext2D.prototype,
    dos = (f, ancho) =>
      function (...a) {
        const c = this.strokeStyle,
          l = this.lineWidth;
        this.strokeStyle = BOR;
        this.lineWidth = l + ancho;
        f.apply(this, a);
        this.strokeStyle = c;
        this.lineWidth = l;
        f.apply(this, a);
      };
  hx.stroke = dos(C.stroke, 2.2);
  hx.strokeRect = dos(C.strokeRect, 2.2);
  hx.fillText = function (s, x, y, w) {
    const c = this.strokeStyle,
      l = this.lineWidth;
    this.strokeStyle = BOR;
    this.lineWidth = 3.4;
    this.lineJoin = 'round';
    C.strokeText.call(this, s, x, y, w);
    this.strokeStyle = c;
    this.lineWidth = l;
    C.fillText.call(this, s, x, y, w);
  };
}
let HW = 0,
  HH = 0,
  HD = 1;
const HG_ = '#6dff9f',
  HR = '#ff7560',
  HB = '#9fd6f5';
let mapImg;
function buildMapImg() {
  const n = 1024,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    k = n / SDF_L,
    X = (v) => (v + SDF_L / 2) * k;
  const im = g.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = sdf[y * 2 * SDF_N + x * 2],
        o = (y * n + x) * 4;
      if (d > 0) {
        im.data[o] = 120;
        im.data[o + 1] = 235;
        im.data[o + 2] = 165;
        im.data[o + 3] = d < 14 ? 230 : 34;
      }
    }
  g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(120,235,165,.55)';
  g.lineWidth = 1.6;
  for (const h of CITY.hwy) {
    g.beginPath();
    h.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))));
    g.stroke();
  }
  g.beginPath();
  for (let i = 0; i < CITY.cap.length; i += 2)
    i ? g.lineTo(X(CITY.cap[i]), X(CITY.cap[i + 1])) : g.moveTo(X(CITY.cap[0]), X(CITY.cap[1]));
  g.closePath();
  g.stroke();
  g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(X(RWY.ax), X(RWY.az));
  g.lineTo(X(RWY.bx), X(RWY.bz));
  g.stroke();
  mapImg = c;
}
const pj = V3();
function proj(p) {
  pj.copy(p).project(camera);
  const b = pj.z > 1;
  return [(pj.x * 0.5 + 0.5) * HW, (-pj.y * 0.5 + 0.5) * HH, b];
}
function sizeHud() {
  HD = Math.min(devicePixelRatio || 1, 2);
  HW = innerWidth;
  HH = innerHeight;
  hc.width = HW * HD;
  hc.height = HH * HD;
}
let hudOn = true;
const INF = () => (mode === 'libre' ? '∞' : '');
function drawObj(g, cx, cy, u, F) {
  if (P.wp === 'msl' && !P.tgt && !P.gnd && P.msl > 0 && groundAim()) {
    const s = proj(t3.copy(P.aim));
    if (!s[2]) {
      const z = 7 * u;
      g.strokeStyle = g.fillStyle = '#ffb347';
      F(11);
      g.strokeRect(s[0] - z, s[1] - z, z * 2, z * 2);
      g.beginPath();
      g.moveTo(s[0] - z * 1.8, s[1]);
      g.lineTo(s[0] - z, s[1]);
      g.moveTo(s[0] + z, s[1]);
      g.lineTo(s[0] + z * 1.8, s[1]);
      g.stroke();
      g.textAlign = 'left';
      g.fillText(`${((P.aimD * MPU) / 1000).toFixed(1)} km`, s[0] + z * 2.2, s[1]);
    }
  }
  if (OBJ) {
    const s = proj(OBJ.pos),
      d = OBJ.pos.distanceTo(P.pos),
      on = !s[2] && s[0] > 20 && s[0] < HW - 20 && s[1] > 20 && s[1] < HH - 20;
    g.strokeStyle = g.fillStyle = HB;
    F(12);
    g.textAlign = 'center';
    if (on) {
      const z = 9 * u;
      g.beginPath();
      g.moveTo(s[0], s[1] - z);
      g.lineTo(s[0] + z, s[1]);
      g.lineTo(s[0], s[1] + z);
      g.lineTo(s[0] - z, s[1]);
      g.closePath();
      g.stroke();
      /* si queda justo en la mira, el texto sube para no taparla */
      const sube = Math.hypot(s[0] - HW / 2, s[1] - HH / 2) < 60 * u ? 34 * u : 10 * u;
      if (!ILS_.on) g.fillText(`${OBJ.n ? OBJ.n + '  ' : ''}${((d * MPU) / 1000).toFixed(1)} km`, s[0], s[1] - z - sube); // prettier-ignore
    } else {
      t1.copy(OBJ.pos).sub(camera.position).applyQuaternion(q1.copy(camera.quaternion).invert());
      const a = Math.atan2(t1.y, t1.x),
        R = 185 * u;
      g.save();
      g.translate(cx + Math.cos(a) * R, cy - Math.sin(a) * R);
      g.rotate(-a);
      g.beginPath();
      g.moveTo(15 * u, 0);
      g.lineTo(-7 * u, -8 * u);
      g.lineTo(-7 * u, 8 * u);
      g.closePath();
      g.stroke();
      g.restore();
    }
  }
  let l1 = '',
    l2 = '',
    bar = null;
  if (MI && !MI.end) {
    l1 = MI.obj;
    l2 = mmss(MI.t);
    bar = MI.bar;
  } else if (TU && TU.i < TUT.length) {
    const q = TUT[TU.i];
    l1 = TU.f ? `${TU.f.por}. Repetimos este paso` : TU.d > 0 ? '¡Bien!' : q.t(TU.s);
    l2 = `Paso ${TU.i + 1} de ${TUT.length}. ${!TU.d && !TU.f && q.p ? q.p(TU.s) : ''}`;
    if (q.b && !TU.d && !TU.f) bar = q.b(TU.s);
  }
  if (l1) {
    F(TU ? 16 : 14, 1);
    const y = 74 * u + (HW < 620 ? 62 : 12),
      W = Math.min(HW - 24, Math.max(g.measureText(l1).width, 160) + 34);
    g.fillStyle = 'rgba(6,20,30,.72)';
    g.fillRect(cx - W / 2, y - 16 * u, W, (bar == null ? 42 : 50) * u);
    g.fillStyle = TU && TU.f ? HR : TU && TU.d > 0 ? HG_ : '#fff';
    g.textAlign = 'center';
    g.fillText(l1, cx, y, W - 16);
    g.fillStyle = HB;
    F(12);
    g.fillText(l2, cx, y + 17 * u, W - 16);
    if (bar != null) {
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.fillRect(cx - 80 * u, y + 27 * u, 160 * u, 4 * u);
      g.fillStyle = TU || (MI && MI.m.cine) ? HG_ : bar < 0.35 ? HR : HB;
      g.fillRect(cx - 80 * u, y + 27 * u, 160 * u * clamp(bar, 0, 1), 4 * u);
    }
  }
  g.strokeStyle = g.fillStyle = HG_;
}
function drawRadar(g, x, y, R, rng_, z) {
  const hd = Math.atan2(f_.x, -f_.z),
    k = R / rng_;
  g.save();
  g.strokeStyle = HG_;
  g.lineWidth = 1.8 * z;
  g.beginPath();
  g.arc(x, y, R, 0, 7);
  g.fillStyle = 'rgba(3,22,16,.66)';
  g.fill();
  g.stroke();
  g.clip();
  g.translate(x, y);
  g.rotate(-hd);
  const s = SDF_L * k;
  g.drawImage(mapImg, (-SDF_L / 2 - P.pos.x) * k, (-SDF_L / 2 - P.pos.z) * k, s, s);
  const dot = (p, c, r) => {
    let dx = (p.x - P.pos.x) * k,
      dy = (p.z - P.pos.z) * k;
    const l = Math.hypot(dx, dy);
    if (l > R - 5 * z) {
      dx *= (R - 5 * z) / l;
      dy *= (R - 5 * z) / l;
    }
    g.fillStyle = c;
    g.beginPath();
    g.arc(dx, dy, r * z, 0, 7);
    g.fill();
  };
  {
    let dx = (CV.x - P.pos.x) * k,
      dy = (CV.z - P.pos.z) * k;
    const l = Math.hypot(dx, dy);
    if (l > R - 7 * z) {
      dx *= (R - 7 * z) / l;
      dy *= (R - 7 * z) / l;
    }
    g.save();
    g.translate(dx, dy);
    g.rotate(Math.atan2(CV.dx, -CV.dz));
    g.fillStyle = HB;
    g.fillRect(-2 * z, -6 * z, 4 * z, 12 * z);
    g.restore();
  }
  /* rivales: flecha roja que apunta hacia donde vuelan; el elegido lleva un aro blanco */
  for (const e of HOST()) {
    let dx = (e.pos.x - P.pos.x) * k,
      dy = (e.pos.z - P.pos.z) * k;
    const l = Math.hypot(dx, dy),
      m = R - 8 * z;
    if (l > m) {
      dx *= m / l;
      dy *= m / l;
    }
    g.save();
    g.translate(dx, dy);
    if (e === P.tgt) {
      g.lineWidth = 1.6 * z;
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(0, 0, 8.5 * z, 0, 7);
      g.stroke();
    }
    g.rotate(Math.atan2(e.vel ? e.vel.x : 0, -(e.vel ? e.vel.z : -1)));
    g.beginPath();
    g.moveTo(0, -7.5 * z);
    g.lineTo(5.4 * z, 5.6 * z);
    g.lineTo(0, 2.6 * z);
    g.lineTo(-5.4 * z, 5.6 * z);
    g.closePath();
    g.lineWidth = 1.4 * z;
    g.strokeStyle = '#2a0500';
    g.stroke();
    g.fillStyle = '#ff5a45';
    g.fill();
    g.restore();
  }
  if (MAP.way) dot(MAP.way, '#c86bf0', 4.6);
  if (WM && !WM.dead) dot(WM.pos, HB, 3.6);
  if (TK.k && !TU && TK.m[TK.k].visible) dot(TK.pos, '#c9a7ff', 3.6);
  for (const m of MS) dot(m.pos, m.own ? '#fff' : '#ffd54a', m.own ? 2 : T % 0.3 < 0.18 ? 4.4 : 2.6);
  g.restore();
  g.save();
  g.translate(x, y);
  g.scale(z, z);
  g.beginPath();
  g.moveTo(0, -7);
  g.lineTo(5, 6);
  g.lineTo(0, 3);
  g.lineTo(-5, 6);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.restore();
  g.fillStyle = HG_;
}
/* agujas de senda y eje con el tren abajo, hacia Aeroparque o el portaaviones. Van arriba del avion, sobre el cielo */
const ILS_ = { on: false };
function drawILS(g, cx, cy, u, F, line) {
  ILS_.on = false;
  if (P.gear < 0.5 || P.gnd) return;
  let best = null;
  for (const [x, z, dx, dz, y, n] of [
    [RWY.ax, RWY.az, RWY.dx, RWY.dz, RWY.y, 'AEROPARQUE 13'],
    [RWY.bx, RWY.bz, -RWY.dx, -RWY.dz, RWY.y, 'AEROPARQUE 31'],
    [CV.x - CV.dx * CV.L * 0.72, CV.z - CV.dz * CV.L * 0.72, CV.dx, CV.dz, CV.y, 'PORTAAVIONES'],
  ]) {
    const a = P.pos.x - x,
      b = P.pos.z - z,
      along = -(a * dx + b * dz),
      lat = -a * dz + b * dx;
    if (along < 20 || along > 3600 || Math.abs(lat) > along * 0.6 + 60 || f_.x * dx + f_.z * dz < 0.5) continue;
    if (!best || along < best.along) best = { along, lat, h: P.pos.y - y - GH, n };
  }
  if (!best) return;
  ILS_.on = true;
  const gs = Math.atan2(best.h, best.along) - 0.061,
    lc = Math.atan2(best.lat, best.along),
    S = 60 * u,
    y0 = cy - 128 * u,
    px = cx + clamp(-lc / 0.09, -1, 1) * S,
    py = y0 + clamp(gs / 0.035, -1, 1) * S * 0.7;
  g.fillStyle = 'rgba(6,20,30,.42)';
  g.fillRect(cx - S - 12 * u, y0 - S * 0.7 - 24 * u, S * 2 + 24 * u, S * 1.4 + 50 * u);
  g.strokeStyle = g.fillStyle = '#ffd23f';
  line(px, y0 - S * 0.7, px, y0 + S * 0.7);
  line(cx - S, py, cx + S, py);
  g.strokeStyle = HG_;
  for (const k of [-1, -0.5, 0.5, 1]) {
    g.beginPath();
    g.arc(cx + k * S, y0, 2, 0, 7);
    g.stroke();
  }
  g.fillStyle = '#ffd23f';
  F(12);
  g.textAlign = 'center';
  g.fillText(`${best.n}  ${((best.along * MPU) / 1000).toFixed(1)} km`, cx, y0 + S * 0.7 + 16 * u);
  g.fillStyle = Math.abs(gs) < 0.012 ? '#6dff9f' : gs > 0 ? '#ffd23f' : HR;
  F(12, 1);
  g.fillText(Math.abs(gs) < 0.012 ? 'EN SENDA' : gs > 0 ? 'ALTO' : 'BAJO', cx, y0 - S * 0.7 - 12 * u);
  g.fillStyle = g.strokeStyle = HG_;
}
function drawHud(dt) {
  const g = hx;
  g.setTransform(HD, 0, 0, HD, 0, 0);
  g.clearRect(0, 0, HW, HH);
  if (hudOn && state === 'fly' && AP.on) return hudCalle(g, dt);
  if (hudOn && state === 'fly' && P.ej) return hudParacaidas(g, dt);
  if (!hudOn || state === 'menu' || state === 'rep' || state === 'foto' || P.dead || P.cam === 2) return;
  if (CINE.on) return pieCine(g, dt);
  fundir(g, dt);
  if (P.dm.avi > 0.55 && Math.sin(T * 37) * Math.sin(T * 11.3) > 1.35 - P.dm.avi) return;
  const cx = HW / 2,
    cy = HH / 2,
    sm = HW < 620,
    mini = SET.hudm === 'minima',
    ck = P.cam === 1 && !sm,
    u = clamp(Math.min(HW / 1100, HH / 720), 0.62, 1.25),
    F = (s, b) => (g.font = `700 ${Math.max(11, s * u * (b ? 1.04 : 1))}px "B612 Mono",ui-monospace,monospace`);
  g.strokeStyle = g.fillStyle = HG_;
  g.lineWidth = 1.9 * Math.max(0.8, u);
  g.textBaseline = 'middle';
  const line = (a, b, c, d) => {
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(c, d);
    g.stroke();
  };
  f_.copy(AXF).applyQuaternion(P.q);
  u_.copy(AXU).applyQuaternion(P.q);
  r_.copy(AXR).applyQuaternion(P.q);
  const ofs = V3();
  const base = camera.position;
  /* escalera de cabeceo alineada con el mundo */
  const hd = Math.atan2(f_.x, -f_.z),
    look = Math.abs(camS.yaw) + Math.abs(camS.pit) > 0.25 || IN.look;
  const fw = V3(f_.x, 0, f_.z).normalize(),
    rt = V3(-fw.z, 0, fw.x);
  if (!look) {
    g.save();
    const L = Math.min(HW * 0.3, 230 * u);
    g.beginPath();
    /* en cabina la escalera termina donde empieza el tablero */
    g.rect(cx - L, cy - 210 * u, L * 2, ck ? 210 * u + HH * 0.1 : 420 * u);
    g.clip();
    F(13);
    for (let a = -80; a <= 80; a += 10) {
      if (ILS_.on && a > 0) continue;
      const e = (a * Math.PI) / 180;
      ofs.copy(fw).multiplyScalar(Math.cos(e) * 900);
      ofs.y = Math.sin(e) * 900;
      const A = proj(t1.copy(ofs).addScaledVector(rt, -95).add(base)),
        a0 = [...A],
        B = proj(t1.copy(ofs).addScaledVector(rt, 95).add(base)),
        b0 = [...B];
      if (a0[2] || b0[2]) continue;
      const dx = b0[0] - a0[0],
        dy = b0[1] - a0[1],
        l = Math.hypot(dx, dy),
        ux = dx / l,
        uy = dy / l,
        mxx = (a0[0] + b0[0]) / 2,
        my = (a0[1] + b0[1]) / 2;
      const w = (a ? 92 : 190) * u,
        gp = 40 * u;
      g.setLineDash(a < 0 ? [7, 5] : []);
      line(mxx - ux * w, my - uy * w, mxx - ux * gp, my - uy * gp);
      line(mxx + ux * gp, my + uy * gp, mxx + ux * w, my + uy * w);
      g.setLineDash([]);
      if (a) {
        const s = a > 0 ? 1 : -1;
        line(mxx - ux * w, my - uy * w, mxx - ux * w - uy * 8 * s * -1 * -1, my - uy * w + ux * 8 * s);
        line(mxx + ux * w, my + uy * w, mxx + ux * w - uy * 8 * s, my + uy * w + ux * 8 * s);
        g.textAlign = 'center';
        g.fillText(Math.abs(a), mxx + ux * (w + 20 * u), my + uy * (w + 20 * u));
      }
    }
    g.restore();
  }
  /* linea de mira y vector de velocidad */
  const bs = proj(t1.copy(f_).multiplyScalar(1500).add(P.pos)),
    bx = bs[0],
    by = bs[1];
  if (!bs[2]) {
    line(bx - 14 * u, by, bx - 5 * u, by);
    line(bx + 5 * u, by, bx + 14 * u, by);
    line(bx, by - 14 * u, bx, by - 5 * u);
    g.beginPath();
    g.arc(bx, by, 1.6, 0, 7);
    g.fill();
  }
  if (P.spd > 30) {
    const v = proj(t1.copy(P.vel).normalize().multiplyScalar(1500).add(P.pos));
    if (!v[2]) {
      g.beginPath();
      g.arc(v[0], v[1], 7 * u, 0, 7);
      g.stroke();
      line(v[0] - 20 * u, v[1], v[0] - 7 * u, v[1]);
      line(v[0] + 7 * u, v[1], v[0] + 20 * u, v[1]);
      line(v[0], v[1] - 7 * u, v[0], v[1] - 14 * u);
    }
  }
  /* cintas de velocidad y altitud */
  const spd = P.fd.kias,
    alt = Math.max(0, P.pos.y) * FT,
    tw = sm ? Math.min(cx - 68, 150) : ck ? 190 * u : Math.min(330 * u, cx - 90),
    th = 128 * u;
  const tape = (x, val, step, lab, px, dir) => {
    g.save();
    g.beginPath();
    g.rect(x - 90, cy - th, 180, th * 2);
    g.clip();
    F(12);
    const s0 = Math.floor((val - th / px) / step) * step;
    for (let v = Math.max(0, s0); v < val + th / px; v += step) {
      const y = cy - (v - val) * px,
        big = Math.round(v / step) % lab === 0;
      line(x, y, x + dir * (big ? 12 : 6) * u, y);
      if (big && Math.abs(y - cy) > 15 * u) {
        g.textAlign = dir > 0 ? 'left' : 'right';
        g.fillText(v, x + dir * 17 * u, y);
      }
    }
    g.restore();
  };
  if (!sm && !ck && !mini) {
    tape(cx - tw, spd, 10, 5, 1.5 * u, -1);
    tape(cx + tw, alt, 100, 5, 0.15 * u, 1);
  }
  F(19, 1);
  const bw = 72 * u,
    bh = 25 * u;
  g.fillStyle = 'rgba(2,20,10,.45)';
  g.fillRect(cx - tw - bw - 6, cy - bh / 2, bw, bh);
  g.fillRect(cx + tw + 6, cy - bh / 2, bw + 10, bh);
  g.fillStyle = HG_;
  g.strokeRect(cx - tw - bw - 6, cy - bh / 2, bw, bh);
  g.strokeRect(cx + tw + 6, cy - bh / 2, bw + 10, bh);
  g.textAlign = 'right';
  g.fillText(Math.round(spd), cx - tw - 12, cy + 1);
  g.textAlign = 'right';
  g.fillText(Math.round(alt / 10) * 10, cx + tw + bw + 10, cy + 1);
  F(12);
  g.textAlign = 'right';
  const lx = cx - tw - 6,
    ly = cy + th + 14 * u;
  if (!mini) {
    if (ck) {
      g.fillText(`G ${P.g.toFixed(1)}   M ${P.fd.M.toFixed(2)}`, cx - tw - 6, cy + 27 * u);
      if (P.alt * FT < 2000) {
        g.textAlign = 'left';
        g.fillText(`R ${Math.max(0, Math.round((P.alt - GH) * FT))}`, cx + tw + 6, cy + 27 * u);
      }
    } else {
      g.fillText(`M ${P.fd.M.toFixed(2)}`, lx, ly);
      g.fillText(`G ${P.g.toFixed(1)}`, lx, ly + 17 * u);
      g.fillText(`α ${(P.aoa * 57.3).toFixed(0)}°`, lx, ly + 34 * u);
      g.fillText('NUDOS', lx, cy - th - 10 * u);
      g.textAlign = 'left';
      const rx = cx + tw + 6;
      g.fillText('PIES', rx, cy - th - 10 * u);
      if (P.alt * FT < 5000) g.fillText(`R ${Math.max(0, Math.round((P.alt - GH) * FT))}`, rx, ly);
      g.fillText(
        `${P.vel.y >= 0 ? '+' : '−'}${Math.abs(Math.round((P.vel.y * FT * 60) / 100) * 100)}`,
        rx,
        ly + 17 * u,
      );
      if (P.gear > 0.5) g.fillText(P.fd.flap > 0.4 ? 'TREN FLAP' : 'TREN', rx, ly + 34 * u);
      else if (P.fd.flap > 0.3) g.fillText('FLAP', rx, ly + 34 * u);
    }
  }
  /* rumbo */
  const hdg = (hd * 57.2958 + 360) % 360,
    hy = sm ? 74 : 30 * u + 8,
    hw = Math.min(200 * u, HW * 0.3);
  g.save();
  g.beginPath();
  g.rect(cx - hw, hy - 16, hw * 2, 60);
  g.clip();
  F(12);
  g.textAlign = 'center';
  for (let d = Math.floor((hdg - 40) / 5) * 5; d < hdg + 40; d += 5) {
    const x = cx + (d - hdg) * 5 * u;
    line(x, hy + 10 * u, x, hy + (d % 10 ? 14 : 18) * u);
    if (d % 10 === 0) {
      const q = (d + 360) % 360;
      g.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[q] || String(q / 10).padStart(2, '0'), x, hy);
    }
  }
  g.restore();
  g.beginPath();
  g.moveTo(cx, hy + 20 * u);
  g.lineTo(cx - 6, hy + 29 * u);
  g.lineTo(cx + 6, hy + 29 * u);
  g.closePath();
  g.stroke();
  /* motor */ if (!ck && !mini) {
    const x = cx - tw - 6 - (sm ? 0 : 0),
      y = cy - th - 34 * u,
      w = 96 * u;
    g.strokeRect(x - w, y - 9 * u, w, 9 * u);
    g.fillStyle = P.ab > 0.3 ? '#ffb347' : HG_;
    g.fillRect(x - w + 2, y - 9 * u + 2, (w - 4) * clamp(P.thr / 1.1, 0, 1), 9 * u - 4);
    F(12);
    g.textAlign = 'right';
    g.fillText(P.thr > 1.02 ? 'POSTCOMBUSTIÓN' : `POT ${Math.round(Math.min(1, P.thr) * 100)}`, x, y - 20 * u);
    g.fillStyle = HG_;
    if (P.brake > 0.3) g.fillText('FRENO', x, y - 36 * u);
  }
  /* blancos */
  if (WM && !WM.dead) {
    const s = proj(WM.pos);
    if (!s[2]) {
      g.strokeStyle = g.fillStyle = HB;
      g.beginPath();
      g.arc(s[0], s[1] - 22 * u, 4 * u, 0, 7);
      g.stroke();
      F(11);
      g.textAlign = 'center';
      g.fillText('DOS', s[0], s[1] - 36 * u);
      g.strokeStyle = g.fillStyle = HG_;
    }
  }
  for (const e of HOST()) {
    const s = proj(e.pos),
      d = e.pos.distanceTo(P.pos),
      t = e === P.tgt,
      on = !s[2] && s[0] > 0 && s[0] < HW && s[1] > 0 && s[1] < HH;
    g.strokeStyle = g.fillStyle = t && P.lock >= 1 ? HR : HG_;
    if (on) {
      const z = clamp(5200 / d, 9, 34) * u + 3;
      g.strokeRect(s[0] - z, s[1] - z, z * 2, z * 2);
      if (t) {
        F(12);
        g.textAlign = 'left';
        g.fillText(`${((d * MPU) / 1000).toFixed(1)} km`, s[0] + z + 6, s[1] - z + 5);
        g.fillText(e.name.toUpperCase(), s[0] + z + 6, s[1] - z + 21);
        if (P.lock > 0) {
          g.beginPath();
          g.arc(s[0], s[1], z * 1.5 + (1 - P.lock) * 46 * u, 0, 6.29);
          g.stroke();
        }
        if (P.lock >= 1) {
          g.save();
          g.translate(s[0], s[1]);
          g.rotate(0.785);
          g.strokeRect(-z * 0.9, -z * 0.9, z * 1.8, z * 1.8);
          g.restore();
          F(14, 1);
          g.textAlign = 'center';
          g.fillText('BLOQUEADO', s[0], s[1] + z + 24 * u);
        }
      }
    } else if (t) {
      t1.copy(e.pos).sub(camera.position).applyQuaternion(q1.copy(camera.quaternion).invert());
      const a = Math.atan2(t1.y, t1.x),
        R = 150 * u;
      g.save();
      g.translate(cx + Math.cos(a) * R, cy - Math.sin(a) * R);
      g.rotate(-a);
      g.beginPath();
      g.moveTo(16 * u, 0);
      g.lineTo(-7 * u, -9 * u);
      g.lineTo(-7 * u, 9 * u);
      g.closePath();
      g.fill();
      g.restore();
      F(12);
      g.textAlign = 'center';
      g.fillText(`${((d * MPU) / 1000).toFixed(1)}`, cx + Math.cos(a) * (R - 26 * u), cy - Math.sin(a) * (R - 26 * u));
    }
  }
  g.strokeStyle = g.fillStyle = HG_;
  if (P.lead && P.td < 1300) {
    const s = proj(P.lead);
    if (!s[2]) {
      g.beginPath();
      g.arc(s[0], s[1], 13 * u, 0, 7);
      g.stroke();
      g.beginPath();
      g.arc(s[0], s[1], 2, 0, 7);
      g.fill();
    }
  }
  if (hitMark > 0) {
    g.strokeStyle = '#fff';
    const a = 9 * u,
      b = 19 * u;
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      line(bx + i * a, by + j * a, bx + i * b, by + j * b);
  }
  for (const m of MS)
    if (!m.own) {
      const s = proj(m.pos);
      g.strokeStyle = g.fillStyle = HR;
      if (!s[2]) {
        g.beginPath();
        g.moveTo(s[0], s[1] - 11);
        g.lineTo(s[0] + 11, s[1]);
        g.lineTo(s[0], s[1] + 11);
        g.lineTo(s[0] - 11, s[1]);
        g.closePath();
        g.stroke();
      }
    }
  /* objetivo de la mision o del tutorial */ drawObj(g, cx, cy, u, F);
  /* nombres de lugares */
  /* con algo urgente, o aterrizando, no se nombra nada; muy inclinado o en cabina, poquitos */
  const nomb =
    P.warn || P.salva > 0.05 || ILS_.on || MS.some((m) => !m.own && m.tgt === P)
      ? 0
      : Math.abs(P.bank) > 0.8 || HOST().length || mode !== 'libre'
        ? 2
        : ck
          ? 3
          : 5;
  if (SET.labels && nomb && P.pos.y < 2200) {
    g.fillStyle = '#eaf6ff';
    F(12);
    g.textAlign = 'center';
    /* primero lo mas cercano; nada encima de los numeros, de la guia ni del tablero, y pocos a la vez */
    const put = [
        [cx - tw - bw / 2, cy, bw / 2],
        [cx + tw + bw / 2, cy, bw / 2],
      ],
      L = Object.keys(LM)
        .map((k) => [k, Math.hypot(wx(LM[k][0]) - P.pos.x, wz(LM[k][1]) - P.pos.z)])
        .sort((a, b) => a[1] - b[1]);
    if (msgs.length) put.push([cx, HH - 30 * u, 210 * u, 44 * u]); // los mensajes del pie
    const fijos = put.push([cx, cy + 118 * u, 128 * u, 96 * u]); // el avion propio y sus avisos
    for (const [k] of L) {
      if (put.length >= fijos + nomb) break;
      const l = LM[k];
      if (OBJ && OBJ.n === l[3]) continue;
      if ((k === 'aero' || k === 'porta') && P.gnd) continue;
      t1.set(wx(l[0]), 0, wz(l[1]));
      const d = t1.distanceTo(P.pos);
      if (d > 2300) continue;
      t1.y =
        (k === 'porta' ? 0 : landH(t1.x, t1.z)) +
        ({ espacial: 118, alvear: 134, kavanagh: 64, barolo: 58, obelisco: 42, porta: 44 }[k] || 26);
      const s = proj(t1),
        an = g.measureText(l[3]).width / 2;
      if (
        s[2] ||
        s[0] < 0 ||
        s[0] > HW ||
        s[1] < 60 * u ||
        (ck && tapaTablero(t1)) ||
        put.some((q) => Math.abs(q[0] - s[0]) < q[2] + an + 10 && Math.abs(q[1] - s[1] + 14) < (q[3] || 46 * u))
      )
        continue;
      put.push([s[0], s[1] - 14, an]);
      g.globalAlpha = clamp((2300 - d) / 900, 0, 0.95) * clamp(d / 160, 0, 1);
      g.fillText(l[3], s[0], s[1] - 16);
      g.fillRect(s[0] - 0.5, s[1] - 8, 1, 8);
    }
    g.globalAlpha = 1;
  }
  g.strokeStyle = g.fillStyle = HG_;
  /* radar con el mapa real */
  if (P.cam !== 1 || sm) {
    const R = (sm ? 56 : 84) * Math.max(0.8, u);
    drawRadar(g, R + 18, HH - R - (sm && IN.touch ? 190 : 18), R, 3000, 1);
  }
  /* ayuda de aproximacion */ drawILS(g, cx, cy, u, F, line);
  drawWpn(g, cx, cy, u, F, line);
  drawTanker(g, cx, cy, u, F);
  /* armamento */
  if (P.cam === 1 && !sm) {
    F(14);
    g.textAlign = 'right';
    if (mode !== 'libre' && !TU) {
      g.fillText(`${score} PTS`, HW - 20, 24);
      F(12);
      g.fillText((MI ? '' : `OLEADA ${wave}   `) + `DERRIBOS ${kills}`, HW - 20, 44);
    }
  } else {
    const x = HW - 20,
      y = HH - 24 - (IN.touch ? 180 : 0);
    F(14);
    g.textAlign = 'right';
    const rows = [
      [`CAÑÓN ${INF() || P.ammo}`, P.ammo < 150],
      [
        `${P.wp === 'msl' && P.sto && ['bomb', 'gbu', 'roc'].some(wpnHas) ? '▸ ' : ''}MISILES ${INF() || P.msl}`,
        P.msl < 2,
      ],
      ...['bomb', 'gbu', 'roc']
        .filter((k) => P.sto && wpnHas(k))
        .map((k) => [`${P.wp === k ? '▸ ' : ''}${STO[k].n} ${INF() || P.sto[k]}`, P.sto[k] < 1]),
      [`BENGALAS ${INF() || P.flares}`, P.flares < 5],
      [`COMB ${Math.round(P.fd.fuel / 10) * 10} kg`, P.fd.fuel < PLN().bingo],
      [`CASCO ${Math.max(0, Math.round(P.hp))}%`, P.hp < 40],
    ];
    rows.reverse().forEach((r, i) => {
      g.fillStyle = r[1] ? '#ffb347' : HG_;
      g.fillText(r[0], x, y - i * 21 * u);
    });
    g.fillStyle = HG_;
    g.textAlign = 'right';
    F(14);
    if (mode === 'libre' && DES.n) g.fillText(`DESTRUIDOS ${DES.n}`, x, 24);
    if (mode !== 'libre' && !TU) {
      g.fillText(`${score} PTS`, x, 24);
      F(12);
      g.fillText((MI ? '' : `OLEADA ${wave}   `) + `DERRIBOS ${kills}`, x, 44);
    }
  }
  /* reloj */ {
    const c = clockText();
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    F(sm ? 17 : 21, 1);
    g.fillText(c.h, 20, 26);
    g.fillStyle = HG_;
    F(12);
    g.fillText(`${c.f}, ${c.k}`.toUpperCase(), 20, 26 + 20 * u);
  }
  /* tablero de fallas */ {
    const D = P.dm,
      L = [];
    if (PLN().one) {
      if (D.fL) L.push('FUEGO MOTOR');
    } else {
      if (D.fL) L.push('FUEGO MOTOR IZQ');
      if (D.fR) L.push('FUEGO MOTOR DER');
    }
    for (const k in COMP)
      if (D[k] >= 0.25 && !(PLN().one && k === 'eR')) L.push(`${compN(k).toUpperCase()} ${Math.round(D[k] * 100)}%`);
    const y0 = L.length ? siluetaDanos(g, D, u) : 0;
    F(12);
    g.textAlign = 'right';
    L.slice(0, 7).forEach((t, i) => {
      const red = t.startsWith('FUEGO') || parseInt(t.slice(-4)) >= 70;
      if (t.startsWith('FUEGO') && T % 0.5 > 0.32) return;
      g.fillStyle = red ? HR : '#ffb347';
      g.fillText(t, HW - 20, y0 + i * 17 * u);
    });
  }
  if (SET.fps) {
    F(12);
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.fillText(
      `${fpsV} FPS  ${Object.keys(QUAL).find((k) => QUAL[k] === Q)} ${Math.round(dynS * 100)}%`,
      20,
      26 + 38 * u,
    );
  }
  if (MAP.way) {
    const s = proj(t1.set(MAP.way.x, 40, MAP.way.z));
    if (!s[2]) {
      bandera(g, s[0], s[1], 1);
      F(12);
      g.textAlign = 'center';
      g.fillStyle = '#e3b5fa';
      g.fillText(
        `${MAP.way.n}  ${((Math.hypot(MAP.way.x - P.pos.x, MAP.way.z - P.pos.z) * MPU) / 1000).toFixed(1)} km`,
        s[0],
        s[1] - 34,
      );
    }
    g.fillStyle = HG_;
  }
  if (!ck && SET.labels && !TU) dibujarBarrio(g, u * 0.8);
  drawAmenaza(g, cx, cy, u, F);
  drawAviso(g, cx, cy, u, F, ck);
  drawMsgs(g, cx, u, F, sm);
}
/* el avion visto de arriba, con cada parte pintada segun su daño. Devuelve donde sigue la lista */
function siluetaDanos(g, D, u) {
  const k = 27 * u,
    x = HW - 24 - k * 1.05,
    y = 74 + k,
    un = PLN().one,
    col = (v) => (v >= 0.7 ? HR : v >= 0.25 ? '#ffb347' : 'rgba(125,255,174,.38)'),
    pieza = (v, p) => {
      g.fillStyle = col(v || 0);
      g.beginPath();
      p.forEach(([a, b], i) => (i ? g.lineTo(x + a * k, y + b * k) : g.moveTo(x + a * k, y + b * k)));
      g.closePath();
      g.fill();
    };
  for (const [s, w, e] of [
    [-1, D.wL, D.eL],
    [1, D.wR, un ? D.eL : D.eR],
  ]) {
    pieza(w, [[s * 0.17, -0.2], [s * 1.02, 0.28], [s * 1.02, 0.42], [s * 0.17, 0.34]]); // prettier-ignore
    pieza(D.tail, [[s * 0.24, 0.62], [s * 0.56, 0.86], [s * 0.56, 0.98], [s * 0.24, 0.9]]); // prettier-ignore
    pieza(e, [[s * 0.02, 0.42], [s * 0.2, 0.42], [s * 0.2, 0.96], [s * 0.02, 0.96]]); // prettier-ignore
  }
  pieza(Math.max(D.can || 0, D.hyd || 0, D.tank || 0), [[0, -1], [0.1, -0.7], [0.14, 0.38], [-0.14, 0.38], [-0.1, -0.7]]); // prettier-ignore
  pieza(D.fin, [[-0.03, 0.5], [0.03, 0.5], [0.03, 1.04], [-0.03, 1.04]]); // prettier-ignore
  return y + k + 20 * u;
}
/* franjas de cine mientras se ve un derrumbe */
let FUN = 0;
function fundir(g, dt) {
  FUN = Math.max(0, FUN - dt * 3.2);
  if (FUN <= 0) return;
  g.fillStyle = `rgba(3,6,8,${Math.min(1, FUN).toFixed(3)})`;
  g.fillRect(0, 0, HW, HH);
}
function pieCine(g, dt) {
  fundir(g, dt);
  const h = HH * 0.07,
    s = `El avión sube solo. ${hint('cam')}: volver`;
  g.fillStyle = '#05080a';
  g.fillRect(0, 0, HW, h);
  g.fillRect(0, HH - h, HW, h);
  g.font = `700 ${clamp(h * 0.34, 11, 17)}px "B612 Mono",ui-monospace,monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#cfe0e8';
  g.fillText(s, HW / 2, HH - h / 2);
}
/* en cabina, un punto del mundo queda tapado por el tablero o por la baranda */
const _tt = V3();
function tapaTablero(p) {
  _tt.copy(p).sub(camera.position).applyQuaternion(q1.copy(P.q).invert());
  const z = Math.max(-_tt.z, 1e-3),
    x = Math.abs(_tt.x);
  return (x < z * 0.5 && _tt.y < -0.16 * z) || (x >= z * 0.5 && _tt.y < -0.3 * x);
}
/* de donde viene lo que te apunta: flecha en un circulo alrededor del avion. Arriba es adelante, abajo es atras */
function flechaA(g, cx, cy, R, p, u, llena) {
  const hd = Math.atan2(f_.x, -f_.z),
    a = Math.atan2(p.x - P.pos.x, -(p.z - P.pos.z)) - hd;
  g.save();
  g.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -17 * u);
  g.lineTo(13 * u, 9 * u);
  g.lineTo(0, 3 * u);
  g.lineTo(-13 * u, 9 * u);
  g.closePath();
  g.stroke();
  if (llena) g.fill();
  g.restore();
  return [cx + Math.sin(a) * (R + 42 * u), cy - Math.cos(a) * (R + 28 * u)];
}
const misilA = () => {
  let b = null,
    t = 1e9;
  for (const m of MS) {
    if (m.own || m.tgt !== P || m.fl || m.lost) continue;
    const s = m.pos.distanceTo(P.pos) / Math.max(m.sp, 60);
    if (s < t) {
      t = s;
      b = m;
    }
  }
  return b && { m: b, t };
};
function drawAmenaza(g, cx, cy, u, F) {
  const R = 150 * u,
    q = misilA();
  g.textAlign = 'center';
  if (q) {
    g.strokeStyle = g.fillStyle = HR;
    g.lineWidth = 2;
    const c = flechaA(g, cx, cy, R, q.m.pos, u, T % 0.3 < 0.18);
    F(13, 1);
    g.fillText(`${((q.m.pos.distanceTo(P.pos) * MPU) / 1000).toFixed(1)} km`, c[0], c[1]);
  }
  for (const e of E)
    if (!e.dead && e.apu > 0.25) {
      g.strokeStyle = g.fillStyle = '#ffb347';
      g.lineWidth = 2;
      flechaA(g, cx, cy, R, e.pos, u, false);
    }
}
/* un solo aviso a la vez, el mas urgente, abajo del avion y con fondo */
function drawAviso(g, cx, cy, u, F, ck) {
  const q = misilA();
  let s = '',
    c = HR,
    tit = true;
  if (q) s = P.flares > 0 || INF() ? `MISIL  ${hint('flare')}: bengalas y virá` : 'MISIL  virá fuerte';
  else if (P.salva > 0.05) {
    s = 'TE SACO DE LA PICADA';
    tit = false;
    c = '#ffb347';
  } else if (P.warn) s = P.warn;
  else if (E.some((e) => !e.dead && e.apu > 0.25)) {
    s = 'TE ESTÁN APUNTANDO';
    c = '#ffb347';
  } else if (!TU && Math.hypot(P.pos.x, P.pos.z) > 9000 && !(OBJ && OBJ.pos.distanceTo(P.pos) < 3500)) {
    s = 'Volvé a la ciudad';
    c = '#ffb347';
    tit = false;
  }
  if (!s) return;
  F(18, 1);
  g.textAlign = 'center';
  const y = ck ? cy - 150 * u : cy + 218 * u,
    w = Math.min(HW - 20, g.measureText(s).width + 34 * u);
  g.fillStyle = 'rgba(24,8,6,.7)';
  g.fillRect(cx - w / 2, y - 17 * u, w, 34 * u);
  /* titila el borde y baja apenas el texto: el cartel nunca queda vacio */
  const baja = tit && T % 0.4 > 0.27;
  g.globalAlpha = baja ? 0.55 : 1;
  g.fillStyle = g.strokeStyle = c;
  g.lineWidth = 2;
  if (!baja) g.strokeRect(cx - w / 2, y - 17 * u, w, 34 * u);
  g.fillText(s, cx, y + 1, w - 8);
  g.globalAlpha = 1;
}
/* mensajes y radio: como subtitulos, al pie. Con controles tactiles van arriba, que abajo estan los botones */
function drawMsgs(g, cx, u, F, sm) {
  if (!msgs.length) return;
  F(15);
  const mw = Math.min(HW - 30, Math.max(HW * 0.4, 330)),
    L = [];
  for (const m of msgs) {
    let ln = '';
    for (const w of (m.s + ' \n').split(' ')) {
      const nx = ln ? ln + ' ' + w : w;
      if (w === '\n' || (ln && g.measureText(nx).width > mw)) {
        L.push([ln, clamp(m.t * 2, 0, 1)]);
        ln = w;
      } else ln = nx;
    }
  }
  const h = 22 * u,
    arr = sm || document.body.classList.contains('tactil');
  let y = arr ? HH * 0.2 + ((MI && !MI.end) || TU ? (sm ? 20 : 46 * u) : 0) : HH - 26 * u - (L.length - 1) * h;
  g.textAlign = 'center';
  for (const [s, a] of L) {
    const w = Math.min(HW - 24, g.measureText(s).width + 22 * u);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(6,16,24,.58)';
    g.fillRect(cx - w / 2, y - h / 2, w, h);
    g.fillStyle = '#fff';
    g.fillText(s, cx, y, w - 8);
    y += h;
  }
  g.globalAlpha = 1;
}
