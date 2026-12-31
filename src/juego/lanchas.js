/* ---------- Lanchas artilladas ---------- */
const GT = [];
const HOST = () => [...E, ...GT].filter((e) => !e.dead);
function buildBoat() {
  const g = new THREE.Group(),
    m = mallaVeh('patrulla', undefined, 360);
  m.scale.setScalar(1.45);
  m.position.y = 0.25;
  g.add(m);
  return { g, m };
}
function spawnBoat(x, z, a) {
  const b = buildBoat();
  b.g.scale.setScalar(1.5);
  scene.add(b.g);
  const o = {
    k: 'lancha',
    name: 'Lancha',
    g: b.g,
    pos: V3(x, 2.4, z),
    vel: V3(),
    f: V3(Math.sin(a), 0, -Math.cos(a)),
    a,
    hp: 55,
    r: 11,
    gcd: 2 + Math.random() * 2,
    wob: Math.random() * 9,
    dead: false,
  };
  GT.push(o);
  return o;
}
function sunk(o, mate) {
  if (o.dead) return;
  o.dead = true;
  o.wt = 0;
  kills++;
  MI_.kills++;
  const s = 300;
  score += s;
  say(`Lancha hundida: +${s}`);
  boom(o.pos, 1.7);
  throwDebris(o.pos, V3(0, 34, 0), 10);
  splash(o.pos, 2);
  ev('agua', o.pos);
  voz('Blanco destruido', 1);
  if (P.tgt === o) {
    P.tgt = null;
    P.lock = 0;
  }
}
function stepGT(dt) {
  for (let i = GT.length - 1; i >= 0; i--) {
    const o = GT[i];
    if (o.dead) {
      o.wt += dt;
      o.g.position.y -= dt * 0.8;
      o.g.rotation.z += dt * 0.12;
      if (Math.random() < 0.5) {
        emit(0, o.pos.x, 3, o.pos.z, 1, 7, 0, 5, 2.4);
        emit(1, o.pos.x + (Math.random() - 0.5) * 6, 2.5, o.pos.z + (Math.random() - 0.5) * 6, 0, 5, 0, 0.7, 1.6);
      }
      if (o.wt > 12) {
        scene.remove(o.g);
        GT.splice(i, 1);
      }
      continue;
    }
    o.a += Math.sin(T * 0.23 + o.wob) * 0.16 * dt;
    const cd = coastDist(o.pos.x + Math.sin(o.a) * 90, o.pos.z - Math.cos(o.a) * 90);
    if (cd > -45) o.a += dt * 0.5;
    o.f.set(Math.sin(o.a), 0, -Math.cos(o.a));
    o.vel.copy(o.f).multiplyScalar(13);
    o.pos.addScaledVector(o.vel, dt);
    flotar(o.g, o.pos.x, o.pos.z, o.f.x, o.f.z, 15, 5, 0, 0.05 + Math.sin(T * 1.9 + o.wob) * 0.012);
    if (Math.random() < dt * 22)
      emit(5, o.pos.x - o.f.x * 12, 0.6, o.pos.z - o.f.z * 12, -o.f.x * 4, 4, -o.f.z * 4, 0.9, 1.1);
    const d = o.pos.distanceTo(P.pos);
    o.gcd -= dt;
    if (!P.dead && d < 800 && P.pos.y > 8) {
      if (o.gcd <= 0 && GT.filter((g) => g.bur > 0).length < 2) {
        o.gcd = 3.4 - SET.dif * 0.6 + Math.random();
        o.bur = 0.7;
      }
      if (o.bur > 0) {
        o.bur -= dt;
        o.bc = (o.bc || 0) - dt;
        if (o.bc <= 0) {
          o.bc = 0.09;
          const tl = d / MUZ,
            j = 0.07 - SET.dif * 0.011 + clamp(Math.abs(P.g - 1), 0, 6) * 0.012;
          t1.copy(P.pos).addScaledVector(P.vel, tl).sub(o.pos);
          t1.y += GRAV * 0.5 * tl * tl;
          t1.normalize()
            .add(t3.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j))
            .normalize();
          shot(o.pos.clone().add(V3(0, 3, 0)), t1.clone(), V3(), 0);
          ev('tiroE', o.pos);
        }
      }
    }
  }
}
