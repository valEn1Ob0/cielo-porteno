/* ---------- Lanchas artilladas ---------- */
const GT = [];
const HOST = () => [...E, ...GT].filter((e) => !e.dead);
function buildBoat() {
  const st = [],
    C = (g, c) => {
      g.userData.c = new THREE.Color(c);
      st.push(g);
    },
    B = (w, h, d, x, y, z, c) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y + h / 2, z);
      C(g, c);
    };
  const sec = [
    [7.5, 0.9, 1],
    [5, 1.15, 1],
    [0, 1.3, 1.02],
    [-4, 1.15, 1.12],
    [-7, 0.6, 1.35],
    [-8.6, 0.06, 1.6],
  ];
  C(
    loft(
      sec.map((s) => {
        const w = 1.75 * s[1],
          h = 1.5 * s[2];
        return [
          [w, h, s[0]],
          [w * 0.82, 0.2, s[0]],
          [w * 0.3, -0.7, s[0]],
          [-w * 0.3, -0.7, s[0]],
          [-w * 0.82, 0.2, s[0]],
          [-w, h, s[0]],
        ];
      }),
    ),
    0x5d6a70,
  );
  B(2.5, 1.5, 4, 0, 1.4, 1.4, 0x76848a);
  B(2.1, 0.55, 0.1, 0, 2.1, -0.62, 0x10181d);
  B(1.8, 0.9, 2, 0, 2.9, 1.9, 0x76848a);
  B(0.12, 3, 0.12, 0, 3.8, 2.4, 0x3b4448);
  B(1.4, 0.12, 0.3, 0, 5.6, 2.4, 0x3b4448);
  const t = new THREE.CylinderGeometry(0.7, 0.8, 0.6, 12);
  t.translate(0, 1.9, -3.4);
  C(t, 0x4a555a);
  for (const x of [-0.25, 0.25]) {
    const g = new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8);
    g.rotateX(Math.PI / 2 - 0.5);
    g.translate(x, 2.9, -4.4);
    C(g, 0x22282b);
  }
  const m = new THREE.Mesh(
    mergeG(st, true),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }),
  );
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  const w = new THREE.PlaneGeometry(9, 34, 6, 24);
  w.rotateX(-Math.PI / 2);
  w.rotateY(Math.PI / 2);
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
    o.g.position.set(o.pos.x, Math.sin(T * 1.4 + o.wob) * 0.3, o.pos.z);
    o.g.rotation.set(Math.sin(T * 1.2 + o.wob) * 0.04 + 0.03, -o.a, Math.sin(T * 0.9 + o.wob) * 0.05);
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
