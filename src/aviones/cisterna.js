/* ---------- Avion cisterna ---------- */
const TK = {
    on: false,
    s: 0,
    k: null,
    pos: V3(),
    vel: V3(),
    q: new THREE.Quaternion(),
    dr: V3(),
    m: {},
    con: false,
    brk: 0,
    wob: 0,
  },
  TKP = { cx: 0, cz: 0, H: 2400, R: 2700, y: 820, a: 0.72 };
const TKD = {
  hose: { n: 'Pelícano', v: 90, kt: 230, dr: [14.6, -3.4, 25], pr: [1.02, 0.62, -7.7], r: 75 },
  boom: { n: 'Cigüeña', v: 114, kt: 300, dr: [0, -8.2, 31], pr: [0, 0.78, -0.6], r: 90 },
};
const tkKind = () => (PLN().one ? 'boom' : 'hose');
function buildTanker(k) {
  const g = new THREE.Group(),
    b = new THREE.Group();
  g.add(b);
  const gr = new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.55 }),
    lg = new THREE.MeshStandardMaterial({ color: 0xaab3b8, roughness: 0.5 }),
    dk = new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.35, metalness: 0.3 }),
    hs = k === 'hose';
  const F = hs
    ? [
        [-14.9, -0.5, 0.1, 0.1],
        [-14.4, -0.4, 1, 1],
        [-13, -0.1, 1.75, 1.8],
        [-11, 0.1, 2.12, 2.2],
        [-6, 0.1, 2.15, 2.25],
        [3, 0.1, 2.15, 2.25],
        [7, 0.35, 2.05, 2.0],
        [11, 1, 1.4, 1.35],
        [14, 1.7, 0.7, 0.6],
        [15.2, 2, 0.15, 0.15],
      ]
    : [
        [-20.6, -0.3, 0.1, 0.1],
        [-20, -0.25, 0.9, 0.9],
        [-18, 0, 1.6, 1.7],
        [-15, 0.1, 1.85, 2],
        [-6, 0.1, 1.88, 2.05],
        [8, 0.1, 1.88, 2.05],
        [13, 0.4, 1.6, 1.7],
        [18, 1, 0.8, 0.9],
        [20.4, 1.3, 0.2, 0.25],
      ];
  b.add(mesh(loft(F.map((q) => ring(q[0], 0, q[1], q[2], q[3], q[3], 2, 26))), gr));
  {
    const w = new THREE.BoxGeometry(hs ? 2.6 : 2.2, 0.62, 0.5);
    b.add(mesh(w, dk, 0, hs ? 1.25 : 1.05, hs ? -12.6 : -18.35));
  }
  const zt = hs ? 9.6 : 14.2;
  const f = mesh(
    hs ? fin([0, 0, 9.2, 5.4, 0.5], [0, 7, 12.8, 2.6, 0.2]) : fin([0, 0, 13, 6, 0.5], [0, 6.6, 18, 2.4, 0.2]),
    gr,
    0,
    2,
    0,
  );
  b.add(f);
  {
    const fl = new THREE.MeshStandardMaterial({
      map: flagTex(),
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
    });
    if (hs)
      for (const s of [-1, 1]) {
        const m = mesh(new THREE.PlaneGeometry(2, 1.25), fl, 0.24 * s, 6.6, 13.3);
        m.rotation.y = (Math.PI / 2) * s;
        b.add(m);
      }
  }
  const pr = [];
  for (const s of [-1, 1]) {
    b.add(
      mesh(
        hs
          ? wing([1 * s, 2.35, -3.4, 4.9, 0.75], [20 * s, 2.75, -1.6, 2.4, 0.25])
          : wing([1.4 * s, -0.9, -5.5, 8.4, 0.9], [19.9 * s, 0.5, 7.6, 2.5, 0.25]),
        lg,
      ),
    );
    b.add(
      mesh(
        wing(
          [0.6 * s, hs ? 2.1 : 1.4, zt + (hs ? 1.6 : 1.4), 3.6, 0.35],
          [(hs ? 8 : 7) * s, hs ? 2.3 : 2, zt + (hs ? 2.4 : 5), 1.9, 0.15],
        ),
        lg,
      ),
    );
    for (const x of hs ? [5.2, 10.2] : [8.4, 14.2]) {
      const z = hs ? -5 : -5.5 + (x - 1.4) * 0.71 - 2.4,
        y = hs ? 1.95 : -0.9 + (x - 1.4) * 0.075 - 1.5;
      b.add(
        mesh(
          loft(
            hs
              ? [
                  ring(z, x * s, y, 0.35, 0.4, 0.4),
                  ring(z + 0.5, x * s, y, 0.55, 0.7, 0.55),
                  ring(z + 3.2, x * s, y + 0.1, 0.5, 0.65, 0.5),
                  ring(z + 5.4, x * s, y + 0.3, 0.15, 0.2, 0.2),
                ]
              : [
                  ring(z, x * s, y, 0.78, 0.78, 0.78),
                  ring(z + 1.4, x * s, y, 0.85, 0.85, 0.85),
                  ring(z + 3.2, x * s, y, 0.55, 0.55, 0.55),
                ],
          ),
          gr,
        ),
      );
      if (hs) {
        const d = mesh(
          new THREE.CircleGeometry(2.05, 30),
          new THREE.MeshBasicMaterial({
            color: 0x20262b,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
          x * s,
          y,
          z - 0.15,
        );
        d.castShadow = false;
        b.add(d);
        const h = new THREE.Group();
        h.position.set(x * s, y, z - 0.2);
        for (let i = 0; i < 4; i++) {
          const p = mesh(new THREE.BoxGeometry(0.2, 4, 0.05), dk);
          p.rotation.z = (i * Math.PI) / 4;
          h.add(p);
        }
        b.add(h);
        pr.push(h);
      } else {
        const d = mesh(new THREE.CircleGeometry(0.72, 20), dk, x * s, y, z + 0.02);
        d.rotation.y = Math.PI;
        b.add(d);
      }
    }
    if (hs) {
      b.add(
        mesh(
          loft([
            ring(-2.4, 14.6 * s, 1.75, 0.1, 0.1, 0.1),
            ring(-1.6, 14.6 * s, 1.75, 0.42, 0.42, 0.42),
            ring(1.6, 14.6 * s, 1.75, 0.42, 0.42, 0.42),
            ring(2.6, 14.6 * s, 1.75, 0.2, 0.2, 0.2),
          ]),
          lg,
        ),
      );
    }
  }
  const hg = new THREE.Group(),
    D = TKD[k].dr;
  if (hs) {
    for (const s of [1, -1]) {
      const h = new THREE.Group();
      h.position.set(14.6 * s, 1.75, 2.4);
      const c = new THREE.QuadraticBezierCurve3(V3(0, 0, 0), V3(0, -3.6, 9), V3(0, D[1] - 1.75, D[2] - 2.4));
      h.add(mesh(new THREE.TubeGeometry(c, 24, 0.07, 6), dk));
      const cn = new THREE.CylinderGeometry(0.18, 0.42, 0.75, 18, 1, true);
      cn.rotateX(-Math.PI / 2);
      h.add(
        mesh(
          cn,
          new THREE.MeshStandardMaterial({ color: 0xe6e0cc, roughness: 0.8, side: THREE.DoubleSide }),
          0,
          D[1] - 1.75,
          D[2] - 2.1,
        ),
      );
      const rg = mesh(
        new THREE.TorusGeometry(0.42, 0.035, 6, 22),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.4) }),
        0,
        D[1] - 1.75,
        D[2] - 1.72,
      );
      h.add(rg);
      hg.add(h);
      if (s > 0) g.hose = h;
    }
  } else {
    const h = new THREE.Group();
    h.position.set(0, -0.3, 17.5);
    const L = Math.hypot(D[1] + 0.3, D[2] - 17.5),
      a = Math.atan2(-(D[1] + 0.3), D[2] - 17.5),
      t = new THREE.CylinderGeometry(0.17, 0.22, L * 0.68, 12);
    t.rotateX(Math.PI / 2);
    t.translate(0, 0, L * 0.34);
    const t2_ = new THREE.CylinderGeometry(0.09, 0.09, L * 0.4, 10);
    t2_.rotateX(Math.PI / 2);
    t2_.translate(0, 0, L * 0.8);
    const r = new THREE.Group();
    r.rotation.x = a;
    r.add(mesh(t, lg), mesh(t2_, dk));
    for (const s of [-1, 1]) r.add(mesh(wing([0, 0, L * 0.5, 1.1, 0.12], [1.5 * s, 0.7, L * 0.53, 0.7, 0.06]), lg));
    h.add(r);
    hg.add(h);
    g.hose = h;
    for (const s of [-1, 1])
      b.add(
        mesh(
          new THREE.BoxGeometry(0.5, 0.06, 5),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.6, 0.5) }),
          1 * s,
          -1.75,
          -4,
        ),
      );
  }
  b.add(hg);
  b.scale.setScalar(0.72);
  g.pr = pr;
  g.visible = false;
  scene.add(g);
  return g;
}
function tkPath(s, p, d) {
  /* hipodromo sobre el rio */ const { H, R } = TKP,
    L = 4 * H + 2 * Math.PI * R;
  s = ((s % L) + L) % L;
  let x,
    z,
    a,
    w = 0;
  if (s < 2 * H) {
    x = -H + s;
    z = -R;
    a = 0;
  } else if (s < 2 * H + Math.PI * R) {
    a = (s - 2 * H) / R;
    x = H + Math.sin(a) * R;
    z = -Math.cos(a) * R;
    w = 1;
  } else if (s < 4 * H + Math.PI * R) {
    const q = s - 2 * H - Math.PI * R;
    x = H - q;
    z = R;
    a = Math.PI;
  } else {
    a = Math.PI + (s - 4 * H - Math.PI * R) / R;
    x = -H + Math.sin(a) * R;
    z = -Math.cos(a) * R;
    w = 1;
  }
  const c = Math.cos(TKP.a),
    n = Math.sin(TKP.a),
    dx = Math.cos(a),
    dz = Math.sin(a);
  p.set(wx(1830) + x * c - z * n, TKP.y, wz(400) + x * n + z * c);
  d.set(dx * c - dz * n, 0, dx * n + dz * c);
  return w;
}
let tkB = 0;
const _td = V3(),
  _tp = V3();
function stepTanker(dt) {
  if (!G.pjs || !(state === 'fly' || state === 'dead')) return;
  const k = tkKind(),
    D = TKD[k];
  if (TK.k !== k) {
    if (TK.k) TK.m[TK.k].visible = false;
    TK.k = k;
    TK.m[k] = TK.m[k] || buildTanker(k);
    TK.con = false;
  }
  const g = TK.m[k];
  g.visible = !TU;
  if (TU) return;
  TK.s += D.v * dt;
  const w = tkPath(TK.s, TK.pos, _td);
  TK.vel.copy(_td).multiplyScalar(D.v);
  tkB = damp(tkB, w * Math.atan((D.v * D.v) / (GRAV * TKP.R)), 0.5, dt);
  TK.pos.y += Math.sin(T * 0.31) * 1.2;
  lookQ(TK.q, _td, AXU);
  q1.setFromAxisAngle(AXF, tkB);
  TK.q.multiply(q1);
  q1.setFromAxisAngle(AXR, 0.03);
  TK.q.multiply(q1);
  g.position.copy(TK.pos);
  g.quaternion.copy(TK.q);
  g.pr.forEach((p) => (p.rotation.z = T * 23));
  const sw = TK.con ? 0 : 1;
  if (g.hose) g.hose.rotation.set(Math.sin(T * 0.9) * 0.01 * sw, Math.sin(T * 0.63) * 0.01 * sw, 0);
  g.updateMatrixWorld();
  const dr = D.dr,
    hp = g.hose.position;
  TK.dr.set(dr[0] - hp.x, dr[1] - hp.y, dr[2] - hp.z + (k === 'hose' ? 0.3 : 0)).applyMatrix4(g.hose.matrixWorld);
  if (P.dead || P.gnd) {
    TK.con = false;
    return;
  }
  const dc = P.pos.distanceTo(TK.pos);
  TK.d = dc;
  if (k === 'hose') {
    const pj = G.pjs.f14;
    if (!pj.prb) {
      const o = new THREE.Group(),
        m = new THREE.MeshStandardMaterial({ color: 0xc9ced0, roughness: 0.4, metalness: 0.3 }),
        a = new THREE.CylinderGeometry(0.045, 0.06, 1.7, 10);
      a.rotateX(Math.PI / 2);
      o.add(mesh(a, m, 1.02, 0.6, -6.8));
      const c = new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8);
      c.rotateZ(1);
      o.add(mesh(c, m, 0.82, 0.5, -5.98));
      pj.body.add(o);
      pj.prb = o;
    }
    pj.prb.visible = dc < 700;
  }
  if (dc > 1500) {
    TK.con = false;
    TK.hi = 0;
    return;
  }
  _tp.set(D.pr[0], D.pr[1], D.pr[2]).multiplyScalar(0.72).applyQuaternion(P.q).add(P.pos);
  _td.copy(TK.dr).sub(_tp);
  const d = _td.length();
  TK.e = _td.clone().applyQuaternion(q1.copy(TK.q).invert());
  t1.copy(P.vel).sub(TK.vel);
  TK.cl = t1.dot(_td) / Math.max(d, 0.5);
  TK.dd = d;
  const need = P.fd.fuel < fcap() * 0.985,
    stick = Math.max(Math.abs(IN.p), Math.abs(IN.r));
  if (dc < 700 && !TK.hi) {
    TK.hi = 1;
    radio('Cisterna', `Te tengo a la vista. Velocidad ${D.kt} nudos, acercate por atrás`, 2);
  }
  /* choque */ t2.copy(P.pos).sub(TK.pos).applyQuaternion(q1.copy(TK.q).invert());
  if (
    (Math.abs(t2.x) < 2.6 && Math.abs(t2.y) < 2.6 && t2.z > -16 && t2.z < 13) ||
    (Math.abs(t2.x) < 15 && Math.abs(t2.y - (k === 'hose' ? 1.8 : 0)) < 1.6 && t2.z > -5 && t2.z < 5)
  )
    return die('Chocaste contra la cisterna');
  if (TK.con) {
    if (stick > (ast() ? 0.55 : 0.7) || P.brake > 0.5 || IN.th < -0.5) TK.brk += dt;
    else TK.brk = 0;
    const full = !need;
    if (TK.brk > 0.35 || full) {
      TK.con = false;
      TK.wt = 5;
      P.vel.addScaledVector(TK.vel.clone().normalize(), -9);
      ev('clicR');
      radio('Cisterna', full ? 'Tanque lleno, buen vuelo' : 'Desconectado', 2);
      return;
    }
    P.fd.fuel = Math.min(fcap(), P.fd.fuel + D.r * dt);
    P.q.slerp(TK.q, 1 - Math.exp(-3 * dt));
    _tp.set(D.pr[0], D.pr[1], D.pr[2]).multiplyScalar(0.72).applyQuaternion(P.q);
    P.pos.lerp(t3.copy(TK.dr).sub(_tp), 1 - Math.exp(-7 * dt));
    P.vel.copy(TK.vel);
    P.w.multiplyScalar(0.6);
    P.thr = damp(P.thr, 0.72, 2, dt);
    if (P.fd.fuel > PLN().bingo + 300) P.bingo = 0;
    return;
  }
  TK.wt = Math.max(0, (TK.wt || 0) - dt);
  if (!need || TK.wt > 0) return;
  const rel = t1.length(),
    lim = ast() ? 2.2 : 1.15;
  if (d < lim) {
    if (rel < 13) {
      TK.con = true;
      TK.brk = 0;
      ev('clicR');
      radio('Cisterna', 'Contacto. Pasando combustible', 2);
      rumble(0.5, 0.3, 200);
    } else if (T > (TK.sl || 0)) {
      TK.sl = T + 3;
      radio('Cisterna', 'Muy rápido, retrocedé', 2);
    }
  }
  /* asistente: con la palanca suelta, empareja velocidad y lleva la sonda a la canasta */ if (
    ast() &&
    d < 130 &&
    stick < 0.22 &&
    TK.e.z < 26 &&
    TK.e.z > -110
  ) {
    _tp.copy(_td);
    const beh = t3.copy(TK.vel).normalize(),
      lat = _tp.addScaledVector(beh, -_td.dot(beh)).length(),
      fwd = _td.dot(beh);
    t2.copy(_td).addScaledVector(beh, lat > 2.5 && fwd < 14 ? -(16 - fwd) * 1 : 0);
    const l = t2.length();
    t2.multiplyScalar(Math.min(9, l * 0.45 + 0.6) / Math.max(l, 0.1)).sub(t1);
    const a = t2.length();
    if (a > 0.01) P.vel.addScaledVector(t2, Math.min(16 * dt, a * 2.2 * dt) / a);
    P.q.slerp(TK.q, 1 - Math.exp(-1.5 * dt));
    P.w.multiplyScalar(1 - Math.min(1, 3 * dt));
    P.thr = damp(P.thr, 0.7, 1.2, dt);
    TK.as = T;
  }
}
function drawTanker(g, cx, cy, u, F) {
  if (TU || !TK.k || P.gnd || TK.d === undefined) return;
  const m = MI && MI.m.id === 'cisterna';
  if (TK.d > (m ? 9e4 : P.fd.fuel < fcap() * 0.5 ? 4200 : 1400)) return;
  const D = TKD[TK.k],
    c = '#8fd8ff';
  g.fillStyle = g.strokeStyle = c;
  F(12);
  if (TK.d > 260 || TK.d > 1500) {
    const s = proj(t3.copy(TK.pos));
    if (!s[2]) {
      g.beginPath();
      g.arc(s[0], s[1], 11 * u, 0, 7);
      g.stroke();
      g.textAlign = 'left';
      g.fillText(`${D.n}  ${((TK.d * MPU) / 1000).toFixed(1)} km`, s[0] + 16 * u, s[1]);
    }
    if (TK.d > 1400) return;
  }
  if (P.fd.fuel >= fcap() * 0.985 && !TK.con) return;
  const x = cx,
    y = cy + 246 * u,
    w = 250 * u;
  g.fillStyle = 'rgba(6,20,30,.62)';
  g.fillRect(x - w / 2, y - 14 * u, w, 58 * u);
  g.textAlign = 'center';
  if (TK.con) {
    g.fillStyle = '#7dffae';
    F(15, 1);
    g.fillText(`REABASTECIENDO  ${Math.round(P.fd.fuel)} kg`, x, y + 6 * u, w - 10);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(x - w * 0.42, y + 22 * u, w * 0.84, 7 * u);
    g.fillStyle = '#7dffae';
    g.fillRect(x - w * 0.42, y + 22 * u, w * 0.84 * clamp(P.fd.fuel / fcap(), 0, 1), 7 * u);
    return;
  }
  const e = TK.e;
  if (!e || TK.d > 1400) return;
  const mt = TK.dd * MPU,
    kt = TK.cl * MPU * 1.944;
  g.fillStyle = '#fff';
  F(14, 1);
  g.fillText(
    `${mt < 1000 ? mt.toFixed(0) + ' m' : (mt / 1000).toFixed(1) + ' km'}   acercamiento ${kt.toFixed(0)} nudos`,
    x,
    y + 5 * u,
    w - 10,
  );
  const tol = mt < 60 ? 0.7 : mt * 0.02,
    v = [
      e.y > tol ? '↑ subí' : e.y < -tol ? '↓ bajá' : '',
      e.x > tol ? '→ derecha' : e.x < -tol ? '← izquierda' : '',
      mt < 220 && kt > 28 ? 'reducí' : e.z > 6 ? 'te pasaste' : '',
    ]
      .filter(Boolean)
      .join('   ');
  g.fillStyle = v ? '#ffb347' : '#7dffae';
  F(13);
  g.fillText(
    T - (TK.as || -9) < 0.3 ? 'Asistente acercando: soltá el mando' : v || 'alineado, seguí despacio',
    x,
    y + 28 * u,
    w - 10,
  );
  const s = proj(t3.copy(TK.dr));
  if (!s[2]) {
    g.strokeStyle = c;
    g.beginPath();
    g.arc(s[0], s[1], clamp(260 / Math.max(TK.dd, 4), 5, 34) * u, 0, 7);
    g.stroke();
  }
}
