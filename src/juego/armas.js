/* --- Armas --- */
const BMAX = 420;
let bm;
function initWeapons() {
  const g = new THREE.BoxGeometry(0.3, 0.3, 17);
  bm = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(26, 13, 3.4) }), BMAX);
  bm.frustumCulled = false;
  bm.count = 0;
  scene.add(bm);
}
function shot(p, d, v, own) {
  if (!own && TR.pacificos) return;
  if (BL.length >= BMAX) BL.shift();
  BL.push({ p: p.clone(), v: d.clone().multiplyScalar(MUZ).add(v), t: 2.1, own });
}
/* balas explosivas de la consola: revientan donde pegan, sin llenar la pantalla */
let balaT = 0;
function balaBum(p) {
  if (TR.balas !== 'explosivas' || T < balaT) return;
  balaT = T + 0.09;
  boom(p.clone(), 0.45);
}
function stepGun(dt) {
  P.gunCd = (P.gunCd || 0) - dt;
  if (IN.gun && !P.dead && !P.gnd && P.ammo > 0 && P.gunCd <= 0) {
    P.gunCd = 0.05 / Math.min(TR.cadencia, 1);
    /* cadencia por encima de la normal: varias balas por vez */
    const vez = Math.max(1, Math.round(TR.cadencia));
    P.ammo = Math.max(0, P.ammo - 5);
    f_.copy(AXF).applyQuaternion(P.q);
    t1.set(-0.75, 0.1, -6.6).applyQuaternion(P.q).add(P.pos);
    t2.copy(f_);
    if (P.tgt && P.lead) {
      t3.copy(P.lead).sub(P.pos).normalize();
      if (t3.dot(f_) > 0.9965) t2.lerp(t3, 0.75).normalize();
    }
    t2.x += (Math.random() - 0.5) * 0.004;
    t2.y += (Math.random() - 0.5) * 0.004;
    t2.z += (Math.random() - 0.5) * 0.004;
    for (let i = 0; i < vez; i++) {
      if (i) t2.add(t3.set(rnd(0.008), rnd(0.008), rnd(0.008))).normalize();
      shot(t1, t2, P.vel, 1);
    }
    if (TR.balas === 'autos' && (P.autoN = (P.autoN || 0) + 1) % 3 === 0) {
      t3.copy(f_).multiplyScalar(150).add(P.vel);
      if (P.autoN % 12 === 0) for (const f of [392, 494]) beep(f * (P.autoN % 24 ? 1 : 0.8), 0.22, 0.05); // bocina
      vuelaAuto(t1.x, t1.y - 1, t1.z, Math.atan2(f_.z, f_.x), P.autoN % 24 === 0 ? 8 : (Math.random() * 8) | 0, [Math.random(), Math.random(), Math.random()], t3.clone()); // prettier-ignore
      AUT.l[AUT.l.length - 1].w = (9 + Math.random() * 6) * (Math.random() < 0.5 ? -1 : 1); // sale dando vueltas
    }
    emit(7, t1.x, t1.y, t1.z, P.vel.x, P.vel.y, P.vel.z, 0.035, 0.9);
    P.firing = T + 0.06;
    rumble(0.25, 0.55, 70);
    camS.sh = Math.max(camS.sh, P.cam === 1 ? 0.42 : 0.16);
  }
  let n = 0;
  for (let i = BL.length - 1; i >= 0; i--) {
    const b = BL[i];
    b.t -= dt;
    b.v.y -= GRAV * dt;
    b.v.multiplyScalar(1 - 0.34 * dt);
    t1.copy(b.p);
    b.p.addScaledVector(b.v, dt);
    let kill = b.t <= 0;
    if (b.own) {
      for (const e of E)
        if (!e.dead && segDist(t1, b.p, e.pos) < 7.5) {
          e.hp -= 15 * (b.own === 1 ? TR.dano : 1);
          e.hitT = 0.15;
          if (b.own === 1) {
            hitMark = 0.18;
            score += 5;
          }
          addHole(
            e.m,
            lp_.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 0.8, (Math.random() - 0.3) * 9),
            0.22,
          );
          kill = true;
          for (let k = 0; k < 5; k++)
            emit(
              2,
              e.pos.x,
              e.pos.y,
              e.pos.z,
              e.vel.x * 0.5 + (Math.random() - 0.5) * 60,
              e.vel.y * 0.5 + (Math.random() - 0.5) * 60,
              e.vel.z * 0.5 + (Math.random() - 0.5) * 60,
              0.5,
              0.2,
            );
          if (e.hp <= 0) downed(e, b.own === 2);
          break;
        }
      if (!kill)
        for (const o of GT)
          if (!o.dead && segDist(t1, b.p, o.pos) < o.r) {
            o.hp -= 15 * (b.own === 1 ? TR.dano : 1);
            if (b.own === 1) {
              hitMark = 0.18;
              score += 5;
            }
            kill = true;
            for (let k = 0; k < 6; k++)
              emit(
                2,
                b.p.x,
                b.p.y + 1,
                b.p.z,
                (Math.random() - 0.5) * 50,
                Math.random() * 40,
                (Math.random() - 0.5) * 50,
                0.6,
                0.2,
              );
            if (o.hp <= 0) sunk(o);
            break;
          }
    } else if (
      ALLY.length &&
      ALLY.some((a) => {
        if (!a.dead && segDist(t1, b.p, a.pos) < a.r) {
          a.hp -= 1;
          if (a.hp <= 0) a.hit(1);
          return true;
        }
        return false;
      })
    ) {
      kill = true;
    } else if (!P.dead && segDist(t1, b.p, P.pos) < 4.5) {
      hurt(5 + SET.dif * 2, 'Te derribó el cañón enemigo', b.p);
      kill = true;
    } else if (WM && !WM.dead && segDist(t1, b.p, WM.pos) < 5) {
      WM.hp -= 7;
      addHole(WM.m, randomSkin().clone(), 0.16);
      kill = true;
      if (WM.hp <= 0) wingDown();
    }
    if (!kill && b.p.y < 190) {
      let hb = 0;
      for (let k = 1; k < 4 && !hb; k++) {
        t2.lerpVectors(t1, b.p, k / 3);
        hb = hitBuilding(t2.x, t2.y, t2.z, 0.3);
      }
      if (hb) {
        b.p.copy(t2);
        hitGun(t2, b.own === 1 ? 10 * TR.dano : 4);
        if (b.own === 1) balaBum(t2);
        BL.splice(i, 1);
        continue;
      }
      const w = coastDist(b.p.x, b.p.z) < 0;
      if (b.p.y < (w ? 0 : landH(b.p.x, b.p.z))) {
        kill = true;
        if (w) emit(5, b.p.x, 0.5, b.p.z, 0, 14, 0, 0.8, 0.8);
        else {
          emit(8, b.p.x, b.p.y + 0.5, b.p.z, 0, 6, 0, 0.8, 0.8);
          emit(2, b.p.x, b.p.y + 0.5, b.p.z, (Math.random() - 0.5) * 20, 14, (Math.random() - 0.5) * 20, 0.6, 0.2);
        }
      }
    }
    if (kill && b.t > 0 && b.own === 1) balaBum(b.p);
    if (kill) BL.splice(i, 1);
  }
  for (const b of BL) {
    lookQ(q2, b.v, AXU);
    _m.makeRotationFromQuaternion(q2);
    _m.setPosition(b.p);
    bm.setMatrixAt(n++, _m);
  }
  bm.count = n;
  bm.instanceMatrix.needsUpdate = true;
}
let hitMark = 0;
const sdA = V3(),
  sdB = V3();
function segDist(a, b, p) {
  sdA.subVectors(b, a);
  sdB.subVectors(p, a);
  const t = clamp(sdB.dot(sdA) / Math.max(sdA.lengthSq(), 1e-6), 0, 1);
  return sdA.multiplyScalar(t).sub(sdB).length();
}
/* tipo: modelo. cae: segundos que tarda en encender despues de que lo empuja el eyector; 0 si sale del riel */
function launch(from, vel, q, tgt, own, tipo = 'misilIR', cae = 0) {
  const g = storeMesh(tipo);
  g.scale.setScalar(own === 1 ? 0.72 * TR.tamano : 0.8);
  g.quaternion.copy(q);
  g.position.copy(from);
  scene.add(g);
  const m = {
    g,
    pos: g.position,
    vel: vel.clone(),
    q: q.clone(),
    tgt,
    own,
    t: 0,
    sp: Math.max(vel.length(), 120),
    lost: false,
    cae,
    v0: cae ? vel.clone().addScaledVector(u_.copy(AXU).applyQuaternion(q), -5) : null,
  };
  MS.push(m);
  if (cae) sfx('suelta', 0.7);
  else ev('misil', from, own);
  return m;
}
const mR = V3(),
  mV = V3(),
  mO = V3(),
  mA = V3();
function stepMissiles(dt) {
  /* motor cohete de ~3 s, navegacion proporcional, limite de G y resistencia */
  for (let i = MS.length - 1; i >= 0; i--) {
    const m = MS[i];
    if (m.cae > 0) {
      /* se separa del avion en caida, con el motor apagado */
      m.cae -= dt;
      m.v0.y -= GRAV * dt;
      m.pos.addScaledVector(m.v0, dt);
      m.g.quaternion.copy(m.q.multiply(q1.setFromAxisAngle(AXR, -0.1 * dt)));
      if (m.cae <= 0) {
        ev('misil', m.pos, m.own);
        for (let k = 0; k < 10; k++) emit(3, m.pos.x, m.pos.y, m.pos.z, m.v0.x * 0.7 + rnd(9), m.v0.y + rnd(9), m.v0.z * 0.7 + rnd(9), 1.1, 0.6); // prettier-ignore
      }
      continue;
    }
    m.t += dt;
    const burn = m.t < 3.1;
    m.sp += (burn ? 150 : 0) * dt - 1.75e-4 * m.sp * m.sp * dt * (burn ? 0.5 : 1);
    t1.copy(AXF).applyQuaternion(m.q);
    let kill = m.t > 14 || (m.t > 4 && m.sp < 125);
    if (m.t > 0.3 && m.tgt && !m.tgt.dead && !m.lost) {
      const T_ = m.fl || m.tgt;
      if (!m.fl)
        for (const f of FL)
          if (f.own !== !!m.own && !f.used?.has(m)) {
            if (f.pos.distanceTo(m.pos) < 760 && f.pos.distanceTo(m.tgt.pos) < 460) {
              (f.used ||= new Set()).add(m);
              const hot = m.tgt === P ? P.ab : 0.4,
                asp = Math.abs(t1.dot(t2.copy(m.tgt.vel).normalize()));
              if (Math.random() < 0.34 - hot * 0.14 + (1 - asp) * 0.22 + (m.tgt.K && m.tgt.K.fl ? 0.5 : 0)) m.fl = f;
            }
          }
      mR.copy(T_.pos).sub(m.pos);
      const d = mR.length();
      mV.copy(T_.vel).sub(m.vel);
      const cl = -mV.dot(mR) / d,
        an = t1.angleTo(mR);
      mO.crossVectors(mR, mV).divideScalar(d * d);
      mA.crossVectors(mO, t1).multiplyScalar(3.8 * Math.max(cl, m.sp * 0.6));
      mA.y += GRAV * 0.8;
      const gm = (m.own ? 35 : 23 + SET.dif * 4) * GRAV * Math.min(1, (m.sp / 300) ** 2 + 0.16),
        al = mA.length();
      if (al > gm) mA.multiplyScalar(gm / al);
      t1.addScaledVector(mA, dt / Math.max(m.sp, 60)).normalize();
      if (an > 1.2 && m.t > 1) m.lost = true;
      if (d < 10 + m.sp * dt * 0.5) {
        kill = true;
        boom(m.pos, m.fl ? 0.5 : 0.8, m.vel);
        if (!m.fl) {
          if (m.own) {
            m.tgt.hp -= 110 * (m.own === 1 ? Math.max(1, TR.dano) : 1);
            m.tgt.golpe = m.pos.clone();
            if (m.own === 1) hitMark = 0.3;
            if (m.tgt.hp <= 0) (m.tgt.k === 'lancha' ? sunk : downed)(m.tgt, m.own === 2);
          } else if (m.tgt === P) {
            if (m.prac) {
              m.hitP = true;
              camS.sh = 1;
            } else hurt(34 + SET.dif * 8, 'Te alcanzó un misil', m.pos);
          } else if (m.tgt.hit) m.tgt.hit(16);
          else if (WM && m.tgt === WM) {
            WM.hp -= 70;
            WM.golpe = m.pos.clone();
            if (WM.hp <= 0) wingDown();
          }
        }
      }
    }
    if (m.aim && m.t > 0.25) {
      mR.copy(m.aim).sub(m.pos);
      const d = mR.length(),
        an = t1.angleTo(mR);
      if (an > 1e-3) t1.lerp(mR.divideScalar(d), Math.min(1, (1.5 * dt) / an)).normalize();
      if (d < 5 + m.sp * dt * 0.6) {
        m.pos.copy(m.aim);
        kill = true;
        boom(m.pos, 0.85);
        if (coastDist(m.pos.x, m.pos.z) < 0) splash(m.pos);
      } else if (an > 1.4) m.aim = null;
    }
    m.vel.copy(t1).multiplyScalar(m.sp);
    const px = m.pos.x,
      py = m.pos.y,
      pz = m.pos.z;
    m.pos.addScaledVector(m.vel, dt);
    lookQ(m.q, t1.clone(), AXU);
    m.g.quaternion.copy(m.q);
    const st = Math.min(16, Math.ceil((m.sp * dt) / 2.2));
    t1.copy(AXF).applyQuaternion(m.q);
    for (let k = 0; k < st; k++) {
      const f = k / st;
      if (burn || k % 3 === 0)
        emit(
          3,
          lerp(px, m.pos.x, f),
          lerp(py, m.pos.y, f),
          lerp(pz, m.pos.z, f),
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          burn ? 4.2 : 0.9,
          burn ? 0.5 : 0.2,
        );
    }
    if (burn)
      for (let k = 0; k < 2; k++)
        emit(
          4,
          m.pos.x - t1.x * 2,
          m.pos.y - t1.y * 2,
          m.pos.z - t1.z * 2,
          m.vel.x * 0.8,
          m.vel.y * 0.8,
          m.vel.z * 0.8,
          0.07,
          1,
        );
    if (!kill && !m.own && m.tgt && m.tgt.k === 'cv' && m.pos.distanceTo(m.tgt.pos) < 75) {
      kill = true;
      boom(m.pos, 1.3);
      m.tgt.hit(16);
    }
    if (
      !kill &&
      m.pos.y < 190 &&
      (() => {
        for (let k = 1; k < 4; k++) {
          t2.set(lerp(px, m.pos.x, k / 3), lerp(py, m.pos.y, k / 3), lerp(pz, m.pos.z, k / 3));
          if (t2.y < groundH(t2.x, t2.z) || hitBuilding(t2.x, t2.y, t2.z, 0.4)) {
            m.pos.copy(t2);
            return true;
          }
        }
        return false;
      })()
    ) {
      kill = true;
      boom(m.pos, 0.8);
      if (coastDist(m.pos.x, m.pos.z) < 0) splash(m.pos);
    }
    if (kill) {
      scene.remove(m.g);
      MS.splice(i, 1);
    }
  }
}
function dropFlares(o, own) {
  for (let i = 0; i < 4; i++) {
    const v = o.vel.clone().multiplyScalar(0.75);
    v.x += (Math.random() - 0.5) * 44;
    v.y += -10 + Math.random() * 12;
    v.z += (Math.random() - 0.5) * 44;
    FL.push({ pos: o.pos.clone(), vel: v, t: 3.4, own });
  }
  if (own) {
    ev('bengala');
    rumble(0.3, 0.3, 120);
  }
}
function stepFlares(dt) {
  for (let i = FL.length - 1; i >= 0; i--) {
    const f = FL[i];
    f.t -= dt;
    f.vel.multiplyScalar(Math.exp(-0.7 * dt));
    f.vel.y -= 11 * dt;
    f.pos.addScaledVector(f.vel, dt);
    emit(7, f.pos.x, f.pos.y, f.pos.z, f.vel.x, f.vel.y, f.vel.z, 0.09, 2.6);
    emit(3, f.pos.x, f.pos.y, f.pos.z, 0, 1, 0, 2, 0.4);
    if (f.t <= 0) FL.splice(i, 1);
  }
}

function targeting(dt) {
  f_.copy(AXF).applyQuaternion(P.q);
  if (P.tgt && P.tgt.dead) P.tgt = null;
  const c = HOST();
  if (IN.ev.tgt && c.length) {
    c.sort((a, b) => f_.angleTo(t1.copy(a.pos).sub(P.pos)) - f_.angleTo(t2.copy(b.pos).sub(P.pos)));
    const i = c.indexOf(P.tgt);
    P.tgt = c[(i + 1) % c.length];
    P.lock = 0;
    ev('sel');
  }
  if (!P.tgt && c.length) {
    P.tgt = c.reduce((a, b) => (a.pos.distanceTo(P.pos) < b.pos.distanceTo(P.pos) ? a : b));
    P.lock = 0;
  }
  P.lead = null;
  if (P.tgt) {
    const e = P.tgt;
    t1.copy(e.pos).sub(P.pos);
    const d = t1.length(),
      an = f_.angleTo(t1);
    P.td = d;
    const ok = an < 0.3 && d < 3400 && d > 60 && P.dm.avi < 0.85;
    P.lock = clamp(P.lock + (ok ? dt / 1.05 : -dt * 2.5), 0, 1);
    const tt = d / (MUZ * 0.86);
    P.lead = (P.leadV ||= V3()).copy(e.pos).addScaledVector(e.vel, tt).addScaledVector(P.vel, -tt);
    P.lead.y += GRAV * 0.5 * tt * tt;
  } else P.lock = 0;
  if (mode === 'libre' || TR.municion) {
    const t = P.sto.tank,
      L = LOD();
    P.ammo = 675;
    P.msl = MXM();
    P.flares = 24;
    P.sto = { bomb: L.bomb || 0, gbu: L.gbu || 0, roc: L.roc || 0, tank: t };
  }
  if (IN.ev.wpn) nextWpn();
  if (ast()) {
    P.reloadT += dt;
    if (P.reloadT > 16 && P.msl < MXM()) {
      P.msl++;
      P.reloadT = 0;
    }
    if (P.msl >= MXM()) P.reloadT = 0;
  }
  if (IN.ev.msl && !P.gnd && P.wp !== 'msl') release();
  else if (IN.ev.msl && !P.gnd) {
    if (P.msl > 0) {
      P.msl--;
      const [x, y, z, tipo, eye] = soporte('msl', P.msl);
      t1.set(x, y, z).multiplyScalar(0.72 * TR.tamano).applyQuaternion(P.q).add(P.pos); // prettier-ignore
      {
        const m = launch(t1.clone(), P.vel, P.q, P.lock >= 1 ? P.tgt : null, 1, tipo, eye ? 0.38 : 0);
        if (!m.tgt && groundAim()) m.aim = P.aim.clone();
      }
      rumble(0.6, 0.5, 200);
    } else ev('no');
  }
  if (IN.ev.flare) {
    if (P.flares > 0) {
      P.flares -= 4;
      dropFlares(P, 1);
    } else ev('no');
  }
}
