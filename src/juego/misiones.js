/* ---------- Motor de misiones ---------- */
let MI = null,
  MI_ = { kills: 0, gates: 0 },
  OBJ = null,
  TU = null;
const ast = () => SET.assist || mode === 'tutorial';
const SK = () => (MI && MI.m.start) || mode;
const seaPt = (px, py) => [wx(px), wz(py)];
const MISS = [
  {
    id: 'patrulla',
    n: 'Primera guardia',
    d: 'Dos bandidos entran por el río y un tercero viene atrás. Interceptalos antes de que lleguen a la ciudad.',
    gold: 130,
    silver: 240,
    at: [1330, 1010, 420, 0.9, -0.42],
    setup() {
      spawnE('agil', V3(wx(2060), 620, wz(640)), V3(-1, 0, 0.4));
      spawnE('agil', V3(wx(2110), 560, wz(700)), V3(-1, 0, 0.4), { foe: 'w' });
    },
    step() {
      const n = E.filter((e) => !e.dead).length;
      if (!n && !MI_.w) {
        MI_.w = 1;
        const a = Math.atan2(P.vel.z, P.vel.x) + 0.5;
        spawnE(
          'veloz',
          V3(P.pos.x + Math.cos(a) * 3000, 680, P.pos.z + Math.sin(a) * 3000),
          V3(-Math.cos(a), 0, -Math.sin(a)),
        );
        say('Un tercer contacto, y viene rápido', 3);
        voz('Nuevo contacto', 1);
        return;
      }
      MI.obj = `Derribá a los bandidos (${n} en el aire)`;
      if (!n) win();
    },
  },
  {
    id: 'demolicion',
    n: 'Demolición',
    d: 'Tres torres abandonadas, ya evacuadas, tienen que venirse abajo. Pegales en la base con las bombas guiadas.',
    gold: 110,
    silver: 200,
    wing: false,
    hora: 'mediodia',
    clima: 'nubes',
    cine: true,
    carga: { msl: 4, gbu: 4 },
    at: null,
    setup() {
      this.L = torresViejas(3);
      const a = this.L[0],
        d = V3(a.x - wx(1384), 0, a.z - wz(1000));
      if (d.lengthSq() < 1) d.set(1, 0, 0);
      d.normalize();
      /* arranca lejos, a la altura justa para largar en una picada suave */
      P.pos.set(a.x + d.x * 1900, 430, a.z + d.z * 1900);
      lookQ(P.q, d.clone().negate().setY(-0.06), AXU);
      P.vel.copy(d).multiplyScalar(-130);
      P.wp = 'gbu';
      this.rec = 0;
    },
    step(dt) {
      let n = 0,
        tot = 0,
        cerca = null,
        dm = 1e9;
      for (const t of this.L) {
        const v = BLQ.v.get(t.i),
          k = v ? clamp((1 - v.vivos / v.ini) / 0.55, 0, 1) : CITY.D[t.i * 4 + 1] <= 0 ? 1 : 0;
        tot += k / this.L.length;
        t.k = k;
        if (k >= 1) continue;
        n++;
        const d = P.pos.distanceTo(t.p);
        if (d < dm) {
          dm = d;
          cerca = t;
        }
      }
      MI.bar = tot;
      MI.obj = `Demolé las torres abandonadas (quedan ${n})`;
      OBJ = cerca && { pos: cerca.p, n: 'Torre abandonada' };
      if (!n) return win();
      /* sin bombas: el equipo de tierra manda otras, no se corta el juego */
      if (!P.sto.gbu && !BO.length) {
        this.rec += dt;
        if (this.rec > 6) {
          this.rec = 0;
          P.sto.gbu = 4;
          P.msl = Math.max(P.msl, 4);
          say('Otras cuatro bombas guiadas a bordo', 3);
        }
      } else this.rec = 0;
    },
  },
  {
    id: 'escolta',
    n: 'Vuelo 1816',
    d: 'Un avión de línea llega a Aeroparque y lo atacan. Protegelo hasta que toque la pista.',
    gold: 9e9,
    need: 70,
    at: null,
    setup() {
      LN.t = -60;
      stepWorld(0);
      const l = (this.L = mkAlly('liner', 'Avión de línea', LN.g.position, 11, 150, V3(RWY.dx, 0, RWY.dz)));
      l.vel.set(RWY.dx, -0.05, RWY.dz).multiplyScalar(62);
      ALLY.push(l);
      P.pos
        .copy(l.pos)
        .addScaledVector(l.f, -230)
        .add(V3(40, 34, 40));
      lookQ(P.q, l.f.clone(), AXU);
      P.vel.copy(l.f).multiplyScalar(115);
      P.thr = 0.6;
      this.w = 0;
    },
    step() {
      const l = this.L;
      OBJ = { pos: l.pos, n: 'Avión de línea' };
      if ((this.w === 0 && MI.t > 5) || (this.w === 1 && MI.t > 42)) {
        this.w++;
        say('Dos contactos van hacia el avión de línea', 4);
        voz('Contactos hacia el avión de línea', 1);
        const s = this.w === 1 ? 1 : -1;
        for (let i = 0; i < 2; i++)
          spawnE(
            this.w === 2 && i ? 'veloz' : 'agil',
            l.pos.clone().add(V3(-l.f.z * s * 2100 + i * 90, 260 + i * 60, l.f.x * s * 2100 + 500)),
            V3(l.f.z * s, 0, -l.f.x * s),
            { foe: l },
          );
      }
      MI.obj = `Protegé al avión de línea: ${Math.max(0, Math.round((l.hp / l.hp0) * 100))}%`;
      MI.bar = l.hp / l.hp0;
      if (LN.t > 57) win((l.hp / l.hp0) * 100);
    },
  },
  {
    id: 'rasante',
    n: 'Riachuelo rasante',
    d: 'Seguí los aros por el Riachuelo y los diques de Puerto Madero. Si volás alto, el radar te ve y dispara.',
    gold: 62,
    silver: 82,
    wing: false,
    at: [640, 2010, 84, 0.52, -0.86],
    setup() {
      const g = [
        [814, 1806],
        [936, 1640],
        [1030, 1546],
        [1165, 1531],
        [1300, 1549],
        [1420, 1506],
        [1512, 1420],
        [1590, 1296],
        [1545, 1105],
        [1531, 962],
        [1512, 848],
        [1470, 772],
      ];
      g.forEach((p, i) => {
        const q = g[i + 1] || [p[0] - 30, p[1] - 50],
          o = g[i - 1] || p,
          d = V3(q[0] - o[0], 0, q[1] - o[1]).normalize();
        addGate(wx(p[0]), Math.max(groundH(wx(p[0]), wz(p[1])), 0) + (i > 4 ? 78 : 64), wz(p[1]), d, 34);
      });
      this.tot = g.length;
      this.hi = 0;
    },
    step(dt) {
      MI.obj = `Aro ${Math.min(this.tot, this.tot - GATES.length + 1)} de ${this.tot}`;
      const lim = 145;
      if (P.alt > lim) {
        this.hi += dt;
        MI.obj = `El radar te ve: bajá de ${Math.round((lim * FT) / 10) * 10} pies`;
        if (this.hi > 3.5 && !MS.some((m) => !m.own)) {
          this.hi = 0;
          f_.copy(AXF).applyQuaternion(P.q);
          const x = P.pos.x - f_.z * 700 + f_.x * 500,
            z = P.pos.z + f_.x * 700 + f_.z * 500,
            p = V3(x, groundH(x, z) + 8, z),
            v = P.pos.clone().sub(p).normalize();
          lookQ(q2, v, AXU);
          launch(p, v.clone().multiplyScalar(120), q2.clone(), P, 0);
          say('¡Lanzamiento desde tierra!', 2.5);
          voz('¡Misil! ¡Misil!', 2);
        }
      } else this.hi = Math.max(0, this.hi - dt);
      if (!GATES.length) win();
      else OBJ = { pos: GATES[0].pos, n: '' };
    },
  },
  {
    id: 'lanchas',
    n: 'Lanchas en el río',
    d: 'Cinco lanchas artilladas van hacia el puerto. Hundilas con cañón o misiles.',
    gold: 130,
    silver: 220,
    at: [1500, 640, 330, 0.8, -0.6],
    setup() {
      [
        [1760, 330],
        [1840, 420],
        [1880, 300],
        [1960, 380],
        [2010, 480],
      ].forEach((p, i) => spawnBoat(...seaPt(...p), -1.9 + i * 0.1));
    },
    step() {
      const n = GT.filter((g) => !g.dead).length;
      MI.obj = `Hundí las lanchas (quedan ${n})`;
      if (!n) win();
    },
  },
  {
    id: 'flota',
    n: 'Defensa del 25',
    d: 'Salí por catapulta: seis bandidos atacan el portaaviones en dos grupos.',
    gold: 9e9,
    need: 75,
    start: 'porta',
    at: null,
    setup() {
      this.C = mkAlly('cv', 'Portaaviones', V3(CV.x, 13, CV.z), 42, 280, V3(CV.dx, 0, CV.dz));
      ALLY.push(this.C);
      this.w = 0;
    },
    step() {
      const c = this.C;
      OBJ = { pos: c.pos, n: 'Portaaviones' };
      MI.bar = c.hp / c.hp0;
      const go = (a, k) => {
        for (let i = 0; i < 3; i++) {
          const x = CV.x + Math.cos(a) * (3600 + i * 160),
            z = CV.z + Math.sin(a) * (3600 + i * 160);
          spawnE(k, V3(x, 520 + i * 70, z), V3(-Math.cos(a), 0, -Math.sin(a)), { foe: i === 2 ? 'p' : c });
        }
        this.w++;
        say('Tres contactos hacia el portaaviones', 4);
        voz('Contactos hacia el portaaviones', 1);
      };
      if (this.w === 0 && !P.gnd && P.alt > 60) go(-0.9, 'agil');
      else if (this.w === 1 && MI_.kills >= 3) go(0.7, 'veloz');
      MI.obj = this.w
        ? `Defendé el portaaviones: ${Math.max(0, Math.round((c.hp / c.hp0) * 100))}% (${6 - MI_.kills} atacantes)`
        : 'Despegá por catapulta';
      if (this.w === 2 && !E.some((e) => !e.dead)) win((c.hp / c.hp0) * 100);
    },
  },
  {
    id: 'cisterna',
    n: 'Reabastecimiento',
    d: 'Te queda poco combustible y la cisterna espera sobre el río. Enganchate a la canasta y llená el tanque.',
    gold: 100,
    silver: 170,
    wing: false,
    at: null,
    setup() {
      TK.s = -TKP.H * 0.2;
      TK.con = false;
      TK.wt = 0;
      TK.hi = 0;
      TK.k = null;
      state = 'fly';
      stepTanker(0);
      const f = TK.vel.clone().normalize();
      P.pos.copy(TK.pos).addScaledVector(f, -620);
      P.pos.y -= 26;
      lookQ(P.q, f.clone(), AXU);
      P.vel.copy(TK.vel).multiplyScalar(1.12);
      P.thr = 0.75;
      P.fd.fuel = PLN().ac.fuel * 0.16;
      P.bingo = 2;
      camS.init = false;
    },
    step() {
      const c = fcap(),
        k = P.fd.fuel / c;
      MI.bar = k;
      MI.obj = TK.con
        ? 'Mantené el enganche'
        : TK.d > 260
          ? `Acercate al ${TKD[TK.k].n}: ${TKD[TK.k].kt} nudos`
          : 'Llevá la sonda a la canasta';
      if (k > 0.9) win();
      if (P.fd.fuel <= 0) fail('Te quedaste sin combustible');
    },
  },
  {
    id: 'noche',
    n: 'Caza nocturna',
    d: 'Medianoche sobre la ciudad iluminada. Tres intrusos vuelan sin luces: buscalos con el radar.',
    gold: 170,
    silver: 280,
    hora: 'noche',
    clima: 'nubes',
    at: [900, 1200, 480, 0.7, -0.7],
    setup() {
      spawnE('veloz', V3(wx(1500), 760, wz(400)), V3(-1, 0, 0.3));
      spawnE('agil', V3(wx(1700), 520, wz(900)), V3(-1, 0, 0), { foe: 'w' });
      spawnE('agil', V3(wx(800), 640, wz(420)), V3(0, 0, 1));
    },
    step() {
      MI.obj = `Derribá a los intrusos (quedan ${E.filter((e) => !e.dead).length})`;
      if (!E.some((e) => !e.dead)) win();
    },
  },
  {
    id: 'as',
    n: 'El As',
    d: 'Duelo uno contra uno. Sin compañero, contra el mejor piloto rival.',
    gold: 110,
    silver: 230,
    wing: false,
    hora: 'atardecer',
    at: [1100, 1000, 620, 0.8, -0.6],
    setup() {
      P.msl = 4;
      spawnE('as', V3(wx(1500), 720, wz(620)), V3(-0.8, 0, 0.6));
    },
    step() {
      const e = E.find((q) => q.k === 'as');
      MI.obj = 'Derribá a El As';
      MI.bar = e && !e.dead ? e.hp / (e.K.hp * (1 + (SET.dif - 1) * 0.12)) : 0;
      if (!E.some((q) => !q.dead)) win();
    },
  },
];
/* torres altas, apoyadas en el piso y con cielo alrededor, separadas entre si */
function torresViejas(n) {
  const L = [];
  for (let i = 0; i < CITY.n; i++) {
    const o = i * 4,
      h = CITY.D[o + 1],
      x = CITY.P[o],
      z = CITY.P[o + 2],
      w = Math.min(CITY.D[o], CITY.D[o + 2]);
    if (h < 42 || h > 85 || w < 10 || CITY.P[o + 1] > landH(x, z) + 1) continue;
    if (Math.hypot(x - wx(1384), z - wz(1000)) > 1500) continue;
    let libre = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.283;
      if (!hitBuilding(x + Math.cos(a) * 45, CITY.P[o + 1] + h * 0.55, z + Math.sin(a) * 45, 6)) libre++;
    }
    if (libre >= 6) L.push({ i, x, z, h, p: V3(x, CITY.P[o + 1] + h * 0.28, z), q: libre * 12 + h * 0.4 + w });
  }
  L.sort((a, b) => b.q - a.q || a.i - b.i);
  const S = [];
  for (const t of L) if (S.length < n && S.every((s) => s.p.distanceTo(t.p) > 380)) S.push(t);
  return S;
}
const MEDN = ['', 'Bronce', 'Plata', 'Oro'],
  mmss = (t) => `${Math.floor(t / 60)}:${d2(Math.floor(t % 60))}`;
function startMission(i) {
  MI = { i, m: Object.create(MISS[i]), t: 0, obj: '', bar: null };
  start('mision');
}
function setupMission() {
  const m = MI.m;
  MI_ = { kills: 0, gates: 0 };
  OBJ = null;
  if (m.hora) setClock(m.hora);
  if (m.clima) setWeather(m.clima, true);
  if (m.hora || m.clima) stepSky(0, true);
  if (m.at) {
    const [px, py, y, dx, dz] = m.at;
    P.pos.set(wx(px), y, wz(py));
    const v = V3(dx, 0, dz).normalize();
    lookQ(P.q, v.clone(), AXU);
    P.vel.copy(v).multiplyScalar(150);
  }
  m.setup();
  camS.init = false;
  say(`${m.n}: ${m.d}`, 8);
}
function stepMission(dt) {
  stepGates();
  if (!MI || MI.end || P.dead) return;
  MI.t += dt;
  MI.m.step(dt);
}
function endPanel(title, txt, medal, next) {
  MI && (MI.end = true);
  const id = (endPanel.id = (endPanel.id || 0) + 1);
  setTimeout(() => {
    if (id !== endPanel.id || state === 'menu') return;
    repOff(true);
    fotoOff(true);
    state = 'fin';
    $('fin-t').textContent = title;
    $('fin-p').textContent = txt;
    const md = $('fin-m');
    md.hidden = !medal;
    md.className = 'medalla m' + medal;
    md.textContent = medal ? MEDN[medal] : '';
    $('b-sig').hidden = next == null;
    $('b-sig').onclick = next;
    show('fin');
    $(next == null ? 'b-otra' : 'b-sig').focus();
  }, 2600);
}
function win(v) {
  const m = MI.m,
    t = MI.t;
  let md = 1;
  if (m.need) md = v >= 90 ? 3 : v >= 55 ? 2 : 1;
  else md = t <= m.gold ? 3 : t <= m.silver ? 2 : 1;
  if (P.hp < 30 && md > 1) md--;
  const S_ = SET.med || (SET.med = {}),
    o = S_[m.id] || { m: 0, t: 9e9 };
  const vale = !hayTrucos();
  if (vale) S_[m.id] = { m: Math.max(o.m, md), t: Math.min(o.t, t) };
  score += md * 500;
  if (vale && score > best) best = score;
  saveSet();
  say('¡Misión cumplida!', 3);
  voz('Misión cumplida', 1);
  fanfarria(1);
  const nx = MISS[MI.i + 1] ? MI.i + 1 : null;
  endPanel(
    'Misión cumplida',
    `${m.n} en ${mmss(t)}. Casco ${Math.round(P.hp)}%, ${score} puntos.${m.need ? '' : ` Oro: ${mmss(m.gold)}.`}${vale ? '' : ' Con trucos de la consola la medalla no se guarda.'}`,
    md,
    nx === null ? null : () => startMission(nx),
  );
}
function fail(why) {
  if (!MI || MI.end) return;
  say('Misión fallida', 3);
  fanfarria(0);
  voz('Misión fallida', 1);
  endPanel('Misión fallida', why + '.', 0, null);
}
function drawMissions() {
  const L = $('mis-l');
  L.textContent = '';
  MISS.forEach((m, i) => {
    const b = document.createElement('button'),
      h = document.createElement('b'),
      p = document.createElement('small'),
      r = SET.med && SET.med[m.id],
      s = document.createElement('span');
    h.textContent = m.n;
    p.textContent = m.d;
    s.className = 'medalla m' + (r ? r.m : 0);
    s.textContent = r ? MEDN[r.m] : 'Sin jugar';
    if (r && !m.need) p.textContent += ` Tu mejor tiempo: ${mmss(r.t)}.`;
    b.append(h, s, p);
    b.onclick = () => startMission(i);
    L.append(b);
  });
}
