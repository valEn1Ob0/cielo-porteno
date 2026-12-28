/* --- hitos y barcos: cada pieza cae por su cuenta --- */
function hitLM(k, dmg, p) {
  const L = LMD[k];
  if (!L || L.dead) return;
  L.hp = (L.hp ?? L.mx) - dmg;
  if (L.hp < L.mx * 0.6 && !L.f1) {
    L.f1 = 1;
    blaze(p.clone(), 1, 50);
  }
  if (L.hp <= 0) crumble(k, p);
}
function crumble(k, p) {
  const L = LMD[k];
  L.dead = 1;
  DES.n++;
  const y0 = L.y,
    pc = [];
  for (const q of L.pc) {
    const at = q.g.attributes.position;
    q.o0 = q.o0 || at.array.slice(q.s * 3, (q.s + q.n) * 3);
    if (!q.c) {
      let a = [1e9, 1e9, 1e9],
        b = [-1e9, -1e9, -1e9];
      for (let i = 0; i < q.o0.length; i += 3)
        for (let j = 0; j < 3; j++) {
          a[j] = Math.min(a[j], q.o0[i + j]);
          b[j] = Math.max(b[j], q.o0[i + j]);
        }
      q.c = a.map((v, j) => (v + b[j]) / 2);
      q.e = a.map((v, j) => b[j] - v);
      q.b = a[1];
      q.tp = b[1];
    }
    if (q.tp > y0 + 1.7) pc.push(q);
  }
  const hi = Math.max(...pc.map((q) => q.tp)) - y0,
    wd = L.r,
    tilt = !L.ship && hi > 24 && hi > wd * 2.6,
    a = Math.atan2(p.z - L.z, p.x - L.x) + rnd(0.4);
  for (const q of pc) {
    q.t0 = L.ship
      ? 0
      : Math.random() * 0.7 + Math.hypot(q.c[0] - p.x, q.c[2] - p.z) * 0.022 + (tilt ? 0 : (q.b - y0) * 0.012);
    q.vy = 0;
    q.y = 0;
    q.an = 0;
    q.w = rnd(1.5) / (1 + Math.max(...q.e) * 0.12);
    q.ax = V3(rnd(), rnd(0.3), rnd()).normalize();
    q.fin = 0;
    q.pile = rnd(0.1, 1.7);
  }
  DES.lm.push({ k, L, pc, t: 0, tilt, ta: 0.02, tw: 0.06, dx: Math.cos(a), dz: Math.sin(a), hi, y0 });
  L.solids.forEach((s) => {
    s[5] = s[3];
    s[3] = -99;
  });
  const c = V3(L.x, y0 + hi * 0.4, L.z);
  ev('derrumbe', c, clamp(hi / 18, 0.8, 1.6));
  ev('despues', c);
  if (!L.ship) say(`Destruiste: ${L.n}`, 3);
  blaze(V3(L.x, y0 + 2, L.z), 1.6, 100);
  if (!L.ship) {
    rubble(L.x, L.z, wd * 0.8, clamp(wd * 3.4, 16, 90) | 0, [0.5, 0.47, 0.42], 1.5);
    scorch(L.x, L.z, wd * 1.3);
  }
}
/* escribe los vertices de cada pieza a partir de su estado, y lo guarda o lo repone para la repeticion */
const lmSnap = (S_) => {
  const a = new Float32Array(1 + S_.pc.length * 3);
  a[0] = S_.ta;
  S_.pc.forEach((q, i) => {
    a[1 + i * 3] = q.y;
    a[2 + i * 3] = q.an;
    a[3 + i * 3] = q.sq;
  });
  return a;
};
function lmSet(S_, a) {
  if (!a) {
    S_.ta = 0;
    for (const q of S_.pc) {
      q.y = q.an = 0;
      q.sq = 1;
      q.ch = 1;
    }
    drawLM(S_, 1);
    return;
  }
  S_.ta = a[0];
  S_.pc.forEach((q, i) => {
    q.y = a[1 + i * 3];
    q.an = a[2 + i * 3];
    q.sq = a[3 + i * 3];
    q.ch = 1;
  });
  drawLM(S_);
}
function drawLM(S_, raw) {
  const cs = Math.cos(S_.ta),
    sn = Math.sin(S_.ta),
    rg_ = new Map();
  for (const q of S_.pc) {
    if (!q.ch) continue;
    const at_ = q.g.attributes.position,
      A = at_.array,
      o = q.o0,
      sq = q.sq;
    if (raw) A.set(o, q.s * 3);
    else {
      if (!S_.tilt) S_.L.ship ? dzQ.setFromAxisAngle(dzV.set(0.35, 0, 0.94), q.an) : dzQ.setFromAxisAngle(q.ax, q.an);
      for (let v = 0; v < q.n; v++) {
        const x = o[v * 3],
          y = o[v * 3 + 1],
          z = o[v * 3 + 2];
        let X, Y, Z;
        if (S_.tilt) {
          const rx = x - S_.L.x,
            rz = z - S_.L.z,
            al = rx * S_.dx + rz * S_.dz,
            la = -rx * S_.dz + rz * S_.dx,
            hy = y - S_.y0,
            a2 = al * cs + hy * sn,
            h2 = Math.max(-al * sn + hy * cs, -0.3);
          X = S_.L.x + S_.dx * a2 - S_.dz * la;
          Z = S_.L.z + S_.dz * a2 + S_.dx * la;
          Y = S_.y0 + h2;
        } else if (S_.L.ship) {
          dzV.set(x - S_.L.x, y, z - S_.L.z).applyQuaternion(dzQ);
          X = S_.L.x + dzV.x;
          Y = dzV.y + q.y;
          Z = S_.L.z + dzV.z;
        } else {
          dzV.set(x - q.c[0], (y - q.c[1]) * sq, z - q.c[2]).applyQuaternion(dzQ);
          X = q.c[0] + dzV.x;
          Y = Math.max(q.c[1] + dzV.y + q.y, S_.y0 - 1.5);
          Z = q.c[2] + dzV.z;
        }
        const w = (q.s + v) * 3;
        A[w] = X;
        A[w + 1] = Y;
        A[w + 2] = Z;
      }
    }
    const r = rg_.get(at_) || [1e9, 0];
    r[0] = Math.min(r[0], q.s);
    r[1] = Math.max(r[1], q.s + q.n);
    rg_.set(at_, r);
  }
  for (const [at_, r] of rg_) {
    /* une con lo que la placa todavia no recibio */ let a = r[0] * 3,
      b = r[1] * 3;
    for (const u of at_.updateRanges) {
      a = Math.min(a, u.start);
      b = Math.max(b, u.start + u.count);
    }
    at_.clearUpdateRanges();
    at_.addUpdateRange(a, b - a);
    at_.needsUpdate = true;
  }
}
function stepLM(dt) {
  for (let i = DES.lm.length - 1; i >= 0; i--) {
    const S_ = DES.lm[i];
    S_.t += dt;
    let busy = false;
    if (S_.tilt && S_.ta < 1.45) {
      S_.tw += ((GRAV * 1.4) / S_.hi) * Math.sin(S_.ta + 0.04) * dt;
      S_.ta += S_.tw * dt;
      busy = true;
      if (S_.ta >= 1.45) {
        for (let q = 0; q <= 6; q++) {
          const f = (q / 6) * S_.hi,
            x = S_.L.x + S_.dx * f,
            z = S_.L.z + S_.dz * f;
          dust(x, Math.max(groundH(x, z), 0), z, 7, 8);
          rubble(x, z, 4, 7, [0.6, 0.58, 0.54]);
          hurtAt(V3(x, S_.y0 + 3, z), 9, 110);
        }
        ev('derrumbe', V3(S_.L.x + S_.dx * S_.hi * 0.6, S_.y0, S_.L.z + S_.dz * S_.hi * 0.6), 1.4);
        camS.sh = Math.max(camS.sh, 0.8);
      }
    }
    for (const q of S_.pc) {
      let ch = 1;
      if (S_.tilt) {
        if (S_.ta >= 1.45) {
          if (q.fin) ch = 0;
          q.fin = 1;
        }
      } else if (q.fin) ch = 0;
      else {
        const t = S_.t - q.t0;
        if (t < 0) {
          busy = true;
          ch = 0;
        } else {
          if (S_.L.ship) {
            q.y -= dt * 1.15;
            q.an = -Math.min(0.32, S_.t * 0.035);
            if (S_.t > 16) q.fin = 1;
          } else {
            q.vy -= GRAV * dt;
            q.y += q.vy * dt;
            q.an += q.w * dt;
            const mn = S_.y0 + q.pile - (q.e[1] > 5 ? q.e[1] * 0.5 * (1 - 0.16) : 0) - q.b;
            if (q.y <= mn) {
              q.y = mn;
              q.fin = 1;
              if (Math.random() < 0.35) dust(q.c[0], S_.y0 + 1, q.c[2], 4, 2);
            }
          }
          busy = true;
        }
      }
      q.sq = !S_.tilt && !S_.L.ship && q.e[1] > 5 ? lerp(1, 0.16, clamp((S_.t - q.t0) / 2.2, 0, 1)) : 1;
      q.ch = ch;
    }
    drawLM(S_);
    if (recLive()) {
      const a = S_.rs,
        b = (S_.rs = lmSnap(S_));
      jot(
        () => lmSet(S_, a),
        () => lmSet(S_, b),
      );
    }
    if (Math.random() < 0.8 && !S_.L.ship && S_.t < 4) dust(S_.L.x + rnd(S_.L.r), S_.y0, S_.L.z + rnd(S_.L.r), 4, 2);
    if (S_.L.ship && S_.t < 16 && Math.random() < 0.5)
      emit(5, S_.L.x + rnd(20), 1, S_.L.z + rnd(20), rnd(3), 9, rnd(3), 1.4, 1.6);
    if (!busy) DES.lm.splice(i, 1);
  }
}
