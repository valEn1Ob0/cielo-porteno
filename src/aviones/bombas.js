/* --- bombas y cohetes --- */
const BO = [],
  WPNS = ['msl', 'bomb', 'gbu', 'roc'],
  WPN_N = { msl: 'Misiles', bomb: 'Bombas', gbu: 'Bombas guiadas', roc: 'Cohetes' };
const wpnHas = (k) => (k === 'msl' ? MXM() > 0 : (LOD()[k] || 0) > 0);
function nextWpn() {
  let i = WPNS.indexOf(P.wp);
  for (let q = 0; q < 4; q++) {
    i = (i + 1) % 4;
    if (wpnHas(WPNS[i])) break;
  }
  P.wp = WPNS[i];
  ev('sel');
  say(`Arma: ${WPN_N[P.wp]}`, 1.6);
}
const DRG = { bomb: 6.6e-5, gbu: 9e-5, roc: 1.4e-4 },
  _bv = V3(),
  _bp = V3();
function release() {
  const k = P.wp;
  if (P.sto[k] <= 0) {
    ev('no');
    return;
  }
  if (k !== 'roc' && P.g < 0.3) {
    say('No sueltes bombas con G negativa', 2);
    ev('no');
    return;
  }
  const n = k === 'roc' ? Math.min(4, P.sto.roc) : 1,
    sp = SPOT[P.av][k];
  for (let i = 0; i < n; i++) {
    const left = P.sto[k]--,
      q = k === 'roc' ? sp[(left - 1) % 2] : soporte(k, left - 1);
    const es = 0.72 * TR.tamano;
    if (k === 'roc') {
      /* cada cohete sale por su tubo */
      const c = ((left - 1) >> 1) % 7,
        an = (c * 6.283) / 6;
      t1.set(q[0] + (c < 6 ? Math.cos(an) * 0.09 : 0), q[1] + (c < 6 ? Math.sin(an) * 0.09 : 0), q[2] - 0.9);
    } else t1.set(q[0], q[1], q[2]);
    t1.multiplyScalar(es).applyQuaternion(P.q).add(P.pos);
    const g = storeMesh(k === 'roc' ? 'cohete' : k);
    g.scale.setScalar(es);
    g.position.copy(t1);
    g.quaternion.copy(P.q);
    scene.add(g);
    const v = P.vel.clone();
    if (k === 'roc') {
      f_.copy(AXF).applyQuaternion(P.q);
      v.addScaledVector(f_, 40);
      v.x += rnd(2.4);
      v.y += rnd(2.4);
      v.z += rnd(2.4);
      /* fogonazo por delante y humo por atras del tubo */
      emit(7, t1.x, t1.y, t1.z, P.vel.x, P.vel.y, P.vel.z, 0.05, 0.8);
      for (let h = 0; h < 3; h++)
        emit(3, t1.x - f_.x * 1.6, t1.y - f_.y * 1.6, t1.z - f_.z * 1.6, P.vel.x * 0.8 + rnd(5), P.vel.y * 0.8 + rnd(5), P.vel.z * 0.8 + rnd(5), 0.8, 0.35); // prettier-ignore
    } else {
      /* el eyector la empuja hacia abajo, con un soplo de gas en los ganchos */
      u_.copy(AXU).applyQuaternion(P.q);
      v.addScaledVector(u_, -3.2);
      for (let h = 0; h < 4; h++)
        emit(6, t1.x, t1.y + 0.15, t1.z, P.vel.x * 0.94 + rnd(4), P.vel.y * 0.94 + rnd(4), P.vel.z * 0.94 + rnd(4), 0.16, 0.16); // prettier-ignore
    }
    BO.push({
      k,
      g,
      pos: g.position,
      vel: v,
      t: -i * 0.07,
      aim: k === 'gbu' && groundAim() ? P.aim.clone() : null,
      f: k === 'roc' ? V3(0, 0, -1).applyQuaternion(P.q) : null,
      gi: rnd(0.35),
    });
  }
  if (k === 'roc') {
    for (let i = 0; i < n; i++) sfx('cohetes', 0.5, { w: i * 0.07, pan: i % 2 ? 0.5 : -0.5 });
    rumble(0.5, 0.5, 260);
  } else {
    sfx('suelta', 0.8);
    rumble(0.4, 0.2, 120);
    if (k === 'gbu' && !P.aim) say('Sin blanco en la mira: la bomba cae sin guía', 2.4);
  }
}
/* un paso de balistica: gravedad, resistencia, impulso del cohete y guiado lateral */
function ballStep(o, dt) {
  const s = o.vel.length();
  o.vel.y -= GRAV * dt * (o.k === 'roc' && o.t < 1.1 ? 0.4 : 1);
  o.vel.multiplyScalar(1 - DRG[o.k] * s * dt);
  if (o.k === 'roc' && o.t > 0 && o.t < 1.1) o.vel.addScaledVector(o.f, 430 * dt);
  if (o.aim && o.t > 0.5) {
    _bp.copy(o.aim).sub(o.pos);
    const d = _bp.length(),
      tg = d / Math.max(s, 40);
    _bv.copy(_bp).divideScalar(Math.max(tg, 0.3));
    _bv.y += GRAV * tg * 0.5;
    _bv.sub(o.vel);
    const al = o.vel.dot(_bv) / (s * s);
    _bv.addScaledVector(o.vel, -al);
    const l = _bv.length(),
      mx = 3.6 * GRAV;
    if (l > 1e-3) o.vel.addScaledVector(_bv, Math.min(mx * dt, l * 1.8 * dt) / l);
  }
  o.pos.addScaledVector(o.vel, dt);
}
/* a quien alcanza una bomba al estallar */
function golpeBomba(o, hit, roc) {
  for (const b of GT)
    if (!b.dead) {
      const d = b.pos.distanceTo(hit);
      if (d < (roc ? 13 : 34)) {
        b.hp -= (roc ? 45 : 160) * (1 - d / (roc ? 16 : 44));
        hitMark = 0.3;
        if (b.hp <= 0) sunk(b);
      }
    }
  const dp = P.pos.distanceTo(hit);
  if (!P.dead && !P.gnd && dp < (roc ? 14 : 44))
    hurt(roc ? 8 : 34 * (1.2 - dp / 44), o.met ? 'Te alcanzó un meteorito' : 'Te alcanzó tu propia bomba', hit);
}
function stepBombs(dt) {
  for (let i = BO.length - 1; i >= 0; i--) {
    const o = BO[i];
    o.t += dt;
    if (o.t < 0) {
      o.pos.addScaledVector(P.vel, dt);
      continue;
    }
    if (o.sub !== undefined) {
      if (!hundirArma(o, dt)) continue;
      const s = o.k === 'roc' ? 0.5 : 1.5;
      boomAgua(o.pos, s);
      golpeBomba(o, o.pos.clone().setY(0), o.k === 'roc');
      scene.remove(o.g);
      BO.splice(i, 1);
      continue;
    }
    const a = o.pos.clone();
    ballStep(o, dt);
    lookQ(q2, _bv.copy(o.vel).normalize().clone(), AXU);
    /* recien soltada cabecea y rola un poco, hasta que las aletas la estabilizan */
    if (o.k !== 'roc' && o.t < 1.4) o.g.quaternion.multiply(q1.setFromAxisAngle(AXF, (o.gi || 0) * dt * (1.4 - o.t)));
    o.g.quaternion.slerp(q2, 1 - Math.exp(-(o.k === 'roc' ? 12 : 0.5 + Math.min(o.t, 1.6) * 1.5) * dt));
    if (o.g.al) o.g.al.scale.set(1, 1, 1).multiplyScalar(1).setX(1 + clamp((o.t - 0.35) * 4, 0, 1) * 1.1).setY(1 + clamp((o.t - 0.35) * 4, 0, 1) * 1.1); // prettier-ignore
    if (o.k === 'roc' && o.t < 1.3) {
      for (let k = 0; k < 3; k++)
        emit(
          3,
          lerp(a.x, o.pos.x, k / 3),
          lerp(a.y, o.pos.y, k / 3),
          lerp(a.z, o.pos.z, k / 3),
          rnd(1),
          rnd(1),
          rnd(1),
          1.6,
          0.32,
        );
      emit(4, o.pos.x, o.pos.y, o.pos.z, o.vel.x * 0.8, o.vel.y * 0.8, o.vel.z * 0.8, 0.06, 0.7);
    }
    if (o.met)
      for (let k = 0; k < 3; k++) {
        _bp.lerpVectors(a, o.pos, k / 3);
        emit(1, _bp.x, _bp.y, _bp.z, rnd(6), rnd(6), rnd(6), 0.7, 3.4);
        if (!k) emit(0, _bp.x, _bp.y, _bp.z, rnd(3), rnd(3), rnd(3), 4, 2.6);
      }
    let hit = null,
      wat = false,
      casco = false;
    const n = Math.max(2, Math.ceil((o.vel.length() * dt) / 5));
    for (let k = 1; k <= n && !hit; k++) {
      _bp.lerpVectors(a, o.pos, k / n);
      wat = coastDist(_bp.x, _bp.z) < 0;
      if (_bp.y < (wat ? 0 : landH(_bp.x, _bp.z)) || (_bp.y < 200 && hitBuilding(_bp.x, _bp.y, _bp.z, 0.3)))
        hit = _bp.clone();
      else
        for (const b of GT)
          if (!b.dead && b.pos.distanceTo(_bp) < b.r + 1) {
            hit = _bp.clone();
            casco = true;
            break;
          }
    }
    if (hit && wat && !casco && !o.met && hit.y < 0.5) {
      entrarAgua(o, hit);
      continue;
    }
    if (hit) {
      const roc = o.k === 'roc',
        s = roc ? 0.55 : o.met ? 3.4 : MI && MI.m.carga ? 2 : 1.5; // las torres de la demolicion ya vienen debilitadas
      hit.y += 0.6;
      const mojada = casco ? boom(hit, s) : explotar(hit, s);
      if (!roc && !mojada && !wat) {
        dust(hit.x, Math.max(hit.y, 0), hit.z, 9, 16);
        for (let k = 0; k < 4; k++) emit(7, hit.x, hit.y + 2, hit.z, 0, 0, 0, 0.3, 26);
      }
      if (o.met && !wat) {
        /* columna de tierra y humo que queda marcando donde pego */
        dust(hit.x, hit.y, hit.z, 20, 26);
        for (let k = 0; k < 9; k++) emit(0, hit.x + rnd(4), hit.y + k * 3, hit.z + rnd(4), rnd(3), 16 + k * 4, rnd(3), 5 + Math.random() * 3, 5); // prettier-ignore
        blaze(hit.clone(), 1.4, 30);
      }
      if (casco) splash(hit, roc ? 0.5 : 1.4);
      if (mojada && o.met)
        for (let k = 0; k < 24; k++)
          emit(6, hit.x + rnd(9), 1, hit.z + rnd(9), rnd(6), 8 + Math.random() * 16, rnd(6), 3 + Math.random() * 3, 4); // vapor: llega al rojo
      golpeBomba(o, hit, roc);
    }
    if (hit || o.t > 40) {
      scene.remove(o.g);
      BO.splice(i, 1);
    }
  }
}
/* punto de impacto continuo */
const CCI = { p: V3(), t: 0, ok: false, n: 0 };
function ccip() {
  if (CCI.n-- > 0) return CCI;
  CCI.n = 1;
  const o = {
    k: P.wp,
    pos: CCI.p.copy(P.pos),
    vel: _vcc.copy(P.vel),
    t: 0,
    f: P.wp === 'roc' ? f_.copy(AXF).applyQuaternion(P.q).clone() : null,
  };
  if (P.wp === 'roc') o.vel.addScaledVector(o.f, 40);
  else o.vel.addScaledVector(u_.copy(AXU).applyQuaternion(P.q), -3.2);
  CCI.ok = false;
  const h = P.wp === 'roc' ? 0.02 : 0.09;
  for (let i = 0; i < 300; i++) {
    o.t += h;
    ballStep(o, h);
    const y = o.pos.y;
    if (y < Math.max(groundH(o.pos.x, o.pos.z), 0) || (y < 190 && hitBuilding(o.pos.x, y, o.pos.z, 0.5))) {
      CCI.ok = true;
      break;
    }
  }
  CCI.t = o.t;
  return CCI;
}
const _vcc = V3();
function drawWpn(g, cx, cy, u, F, line) {
  if (P.gnd || !P.sto || P.wp === 'msl' || (P.sto[P.wp] <= 0 && mode !== 'libre')) return;
  const am = '#ffb347',
    gr = '#7dffae';
  F(12);
  if (P.wp === 'gbu') {
    const a = groundAim(),
      c = ccip();
    if (!a) {
      g.fillStyle = am;
      g.textAlign = 'center';
      g.fillText('APUNTÁ LA NARIZ AL BLANCO', cx, cy + 252 * u);
      return;
    }
    const s = proj(t3.copy(a));
    if (s[2]) return;
    const off = c.ok ? Math.hypot(c.p.x - a.x, c.p.z - a.z) : 9e9,
      ok = off < 60 + c.t * c.t * 9,
      z = 13 * u;
    g.strokeStyle = g.fillStyle = ok ? gr : am;
    g.strokeRect(s[0] - z, s[1] - z, z * 2, z * 2);
    g.beginPath();
    g.arc(s[0], s[1], 3 * u, 0, 7);
    g.fill();
    g.textAlign = 'left';
    g.fillText(
      ok
        ? `LARGAR  ${c.t.toFixed(0)} s`
        : `${((P.aimD * MPU) / 1000).toFixed(1)} km  ${a.distanceTo(P.pos) > c.p.distanceTo(P.pos) ? 'ACERCATE' : 'MUY CERCA'}`,
      s[0] + z * 1.4,
      s[1],
    );
    return;
  }
  const c = ccip();
  if (!c.ok) return;
  const s = proj(t3.copy(c.p)),
    v = proj(t1.copy(P.vel).normalize().multiplyScalar(900).add(camera.position));
  let x = s[0],
    y = s[1];
  const vis = !s[2] && y < HH - 60 * u && y > 0 && x > 0 && x < HW,
    low = P.wp === 'bomb' && c.p.distanceTo(P.pos) < 95;
  if (!vis) {
    y = HH - 74 * u;
    x = clamp(s[2] ? cx : x, 60, HW - 60);
  }
  g.strokeStyle = g.fillStyle = low ? '#ff5a4a' : vis ? gr : am;
  g.lineWidth = 2;
  if (!vis) g.setLineDash([5, 5]);
  if (!v[2]) line(v[0], v[1] + 9 * u, x, y - 13 * u);
  g.beginPath();
  g.arc(x, y, 13 * u, 0, 7);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.arc(x, y, 2.4 * u, 0, 7);
  g.fill();
  g.textAlign = 'left';
  g.fillText(low ? 'MUY BAJO' : `${c.t.toFixed(1)} s`, x + 18 * u, y);
}
