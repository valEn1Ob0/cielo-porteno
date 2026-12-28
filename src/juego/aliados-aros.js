/* ---------- Aliados a proteger ---------- */
const ALLY = [];
const mkAlly = (k, name, pos, r, hp, f) => ({
  k,
  name,
  pos,
  vel: V3(),
  f: f || V3(0, 0, -1),
  r,
  hp,
  hp0: hp,
  dead: false,
  hit(d) {
    if (this.dead) return;
    this.hp -= d;
    say(`${this.name}: ${Math.max(0, Math.round((this.hp / this.hp0) * 100))}%`, 2);
    if (this.hp <= 0) {
      this.dead = true;
      boom(this.pos, 2.4);
      throwDebris(this.pos, this.vel, 14);
      if (MI) fail(`Perdimos ${this.name === 'Portaaviones' ? 'el portaaviones' : 'el ' + this.name.toLowerCase()}`);
    }
  },
});

/* ---------- Aros de recorrido ---------- */
const GATES = [];
let gateM = null;
function addGate(x, y, z, dir, r = 27) {
  gateM = gateM || new THREE.TorusGeometry(1, 0.035, 8, 56);
  const m = new THREE.Mesh(gateM, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 4) }));
  m.scale.setScalar(r);
  m.position.set(x, y, z);
  m.lookAt(x + dir.x, y + dir.y, z + dir.z);
  scene.add(m);
  GATES.push({ m, pos: V3(x, y, z), r, side: null });
}
function clearGates() {
  GATES.forEach((g) => scene.remove(g.m));
  GATES.length = 0;
}
function stepGates() {
  const g = GATES[0];
  if (!g) return;
  GATES.forEach((q, i) =>
    q.m.material.color.setRGB(...(i ? [0.12, 0.5, 0.8] : [1.2 + Math.sin(T * 6) * 0.5, 3.4, 4.6])),
  );
  t1.copy(P.pos).sub(g.pos);
  const n = t2.set(0, 0, 1).applyQuaternion(g.m.quaternion),
    s = Math.sign(t1.dot(n)),
    lat = t1.addScaledVector(n, -t1.dot(n)).length();
  if (g.side !== null && s !== g.side && lat < g.r * 1.15) {
    scene.remove(g.m);
    GATES.shift();
    MI_.gates++;
    ev('aro');
    rumble(0.3, 0.3, 90);
    g.far = 0;
    return;
  }
  g.side = s;
  const d = g.pos.distanceTo(P.pos);
  g.min = Math.min(g.min ?? 9e9, d);
  if (g.min < 420 && d > g.min + 260 && t1.copy(g.pos).sub(P.pos).dot(P.vel) < 0) missGate(g);
}
function missGate(g) {
  ev('mal');
  if (MI) {
    scene.remove(g.m);
    GATES.shift();
    MI.t += 5;
    MI_.miss = (MI_.miss || 0) + 1;
    say('Aro perdido: 5 segundos más', 2);
    return;
  }
  f_.copy(P.vel).setY(0).normalize();
  const o = g.pos.clone(),
    p = P.pos.clone().addScaledVector(f_, 1000);
  p.y = clamp(P.pos.y, 380, 900);
  const dv = p.sub(o);
  GATES.forEach((q) => {
    q.pos.add(dv);
    q.pos.y = clamp(q.pos.y, 340, 950);
    q.m.position.copy(q.pos);
    q.min = 9e9;
    q.side = null;
  });
  g.m.lookAt(g.pos.x + f_.x, g.pos.y, g.pos.z + f_.z);
  say('Se te pasó: ahora está adelante tuyo', 2.5);
}
