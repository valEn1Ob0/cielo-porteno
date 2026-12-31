import { cierto, entre, igual } from './afirmar.mjs';
const calma = `sembrar(9); setWeather('despejado', true); trucosNormales();`;
/* apoyado y rodando en la pista: t a lo largo, l al costado, v velocidad */
const pista = `const enpista = (t, l, v) => { Object.assign(P, { gnd: true, skid: false, deck: false, gy: RWY.y, gear: 1, gearOn: true, thr: 0 }); P.pos.set(RWY.ax + RWY.dx * t + RWY.dz * l, RWY.y + GH, RWY.az + RWY.dz * t - RWY.dx * l); lookQ(P.q, V3(RWY.dx, 0, RWY.dz), AXU); P.vel.set(RWY.dx, 0, RWY.dz).multiplyScalar(v); };`;
export default {
  nombre: 'Avión, consola y tutorial',
  casos: [
    [
      'el avión se parte en pedazos distintos según el golpe, y terminan quietos en el piso',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} const caso = (s, vx, vy) => { start('libre'); palanca(); clearWing(); sembrar(s); poner(wx(1010), 40, wz(430), 1, 0, 0); P.vel.set(vx, vy, 0); lookQ(P.q, P.vel.clone().normalize(), AXU); P.pos.y = groundH(P.pos.x, P.pos.z) + 3; die('Impactaste contra el suelo'); const n = RST.l.length, m = RST.l.map((b) => Math.round(b.m)).join(); avanzar(12); return [n, m, G.pj.grp.visible, RST.l.filter((b) => !b.quieto && !b.fijo).length, RST.l.every((b) => Number.isFinite(b.p.x + b.p.y) && b.p.y > -2 && b.p.y < 60)]; }; const a = caso(3, 130, -30), b = caso(4, 60, -120); start('libre'); return [a, b, RST.l.length, G.pj.grp.visible]; })()`,
        );
        for (const c of r.slice(0, 2)) {
          entre(c[0], 8, 60, 'pedazos');
          igual([c[2], c[4]], [false, true], 'avión entero escondido y pedazos en su lugar');
          entre(c[3], 0, 2, 'pedazos que no paran');
        }
        cierto(r[0][1] !== r[1][1], 'dos golpes distintos rompieron igual');
        igual(r.slice(2), [0, true], 'el vuelo siguiente empieza limpio');
        return `${r[0][0]} y ${r[1][0]} pedazos`;
      },
    ],
    [
      'un misil arranca chapas y puntas de ala, y un rival también se rompe',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); clearWing(); poner(wx(1500), 400, wz(1000), -1, 0, 0); avanzar(0.2); hurt(30, 'x', P.pos.clone().add(V3(9, 1, 5))); const a = RST.l.length; arrancarAla(1); const b = RST.l.length, c = [corteDe(G.pj, 1) < 50, corteDe(G.pj, 0) < 50]; const e = spawnE('agil', P.pos.clone().add(V3(-300, 40, 0)), V3(-1, 0, 0)); avanzar(0.1); const n = RST.l.length; downed(e); avanzar(0.3); const d = RST.l.length - n; start('libre'); return [a, b - a, ...c, d, corteDe(G.pj, 1) < 50]; })()`,
        );
        cierto(r[0] >= 1, 'el misil no arrancó nada');
        cierto(r[1] >= 1, 'el ala no se desprendió');
        igual([r[2], r[3], r[5]], [true, false, false], 'ala cortada, ala sana y avión nuevo');
        cierto(r[4] >= 3, `el rival dejó ${r[4]} pedazos`);
      },
    ],
    [
      'el tren se pliega de a poco, con sus compuertas, y no desaparece de golpe',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} const o = {}; for (const av of ['f14', 'f16']) { SET.av = av; start('libre'); palanca(); poner(wx(1500), 500, wz(1000), -1, 0, 0); P.gearOn = true; P.gear = 1; avanzar(0.1); const h = () => G.pj.body.children.length && [...Object.entries(G.pj.est)].map(([, v]) => +v || 0); const v = [P.gear]; P.gearOn = false; let salto = 0, seg = 0; while (P.gear > 0 && seg < 12) { const g = P.gear; avanzar(1 / 60); salto = Math.max(salto, g - P.gear); seg += 1 / 60; } o[av] = [salto < 0.02, +seg.toFixed(1)]; } SET.av = 'f14'; start('libre'); return o; })()`,
        );
        for (const av of ['f14', 'f16']) {
          igual(r[av][0], true, av + ', movimiento sin saltos');
          entre(r[av][1], 2.5, 8, av + ', segundos en guardarse');
        }
      },
    ],
    [
      'todos los comandos de la consola funcionan y «normal» deja todo como estaba',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} const mal = []; let n = 0; const vol = () => { if (P.dead || state !== 'fly') { start('libre'); clearWing(); } poner(wx(1500), 320, wz(1000), -1, 0, 0); }; start('libre'); palanca(); clearWing(); const ajustes = JSON.stringify(SET); for (const c of CMD) { if (c.sale || ['foto', 'limpiar', 'alambre'].includes(c.n)) continue; let op = typeof c.op === 'function' ? c.op() : c.op; op = op || (/^si\\|no/.test(c.arg) ? ['si', 'no'] : ['']); for (const q of op) { vol(); CON.log.length = 0; const l = c.n === 'repetir' ? 'repetir 2 rayo' : c.n === 'atajo' ? 'atajo 5 rayo' : c.n + ' ' + q; correr(l); n++; if (CON.log.at(-1)?.[1] !== 'bien') mal.push([l, CON.log.at(-1)]); avanzar(c.ya ? 0.1 : 0.03); if (!Number.isFinite(P.pos.x + P.vel.y + P.fd.fuel)) mal.push([l, 'NaN']); } trucosNormales(); } Object.assign(SET, JSON.parse(ajustes)); delete SET.cmd; bindAll(); apply(); rebuildCity(); return [mal, n, FIS.g + FIS.emp + FIS.sus + FIS.res, +(GRAV - G9 / MPU).toFixed(6), G.pjs.f14.body.scale.x]; })()`,
        );
        igual(r[0], [], 'comandos con problemas');
        igual(r.slice(2), [4, 0, 0.72], 'física y tamaño originales');
        return `${r[1]} variantes`;
      },
    ],
    [
      'la consola se abre con la tecla, sugiere, avisa los errores y no deja guardar récords con trucos',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('combate'); palanca(); clearWing(); IN.touch = null; const o = []; const t = (code, key) => dispatchEvent(new KeyboardEvent('keydown', { code, key })); t('Backquote', 'º'); o.push(state, !$('consola').hidden, document.activeElement.id); $('con-in').value = 'grav'; sugerir(); o.push(CON.sug[0][0]); ejecutar('gravedades 2'); o.push(/gravedad/.test(CON.log.at(-1)[0])); ejecutar('dios si; ir obelisco'); o.push(state, $('consola').hidden, TR.dios, Math.hypot(P.pos.x - wx(1381.5), P.pos.z - wz(915)) < 500); best = 10; score = 5000; guardarRecord(); o.push(best); poner(wx(1384), 30, wz(1040), 0, -1, -0.1, 170); avanzar(2); o.push(P.dead); correr('normal'); start('combate'); o.push(hayTrucos()); start('tutorial'); t('Backquote', 'º'); o.push(state); clearWorld(); TU = null; start('libre'); return o; })()`,
        );
        igual(
          r,
          ['pause', true, 'con-in', 'gravedad', true, 'fly', true, true, true, 10, false, false, 'fly'],
          'apertura, foco, sugerencia, error, cierre, dios, lugar, récord, choque, limpieza y tutorial',
        );
      },
    ],
    [
      'el aire caliente sale de las toberas aunque la cámara se haya movido recién',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); clearWing(); poner(wx(1500), 300, wz(1000), -1, 0, 0); avanzar(0.2); const v = () => matOut.uniforms.uHeat.value.toArray(), o = []; for (const [x, y, z] of [[-13, -1, 5], [0, 4, 19], [-13, -1, -5]]) { camera.position.set(x, y, z).applyQuaternion(P.q).add(P.pos); camera.up.set(0, 1, 0); camera.lookAt(P.pos); camera.updateProjectionMatrix(); stepHeat(); const a = v(); camera.updateMatrixWorld(); stepHeat(); o.push(Math.max(...v().map((q, i) => Math.abs(q - a[i]))) < 1e-6); } start('libre'); return o; })()`,
        );
        igual(r, [true, true, true], 'posición con la cámara recién movida');
      },
    ],
    [
      'fuera del asfalto el avión frena mucho más, y en la pista no',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} ${pista} SET.salva = false; const caso = (t, l) => { start('libre'); palanca(); clearWing(); enpista(t, l, 55); P.thr = 0.3; avanzar(1.5); return [sobrePasto(), Math.hypot(P.vel.x, P.vel.z)]; }; const a = caso(80, 0), b = caso(80, 32), c = caso(80, -38); start('libre'); return [a[0], b[0], c[0], a[1] - b[1]]; })()`,
        );
        igual(r.slice(0, 3), [false, true, false], 'pista, pasto y calle de rodaje');
        entre(r[3], 1.5, 12, 'velocidad de más que pierde en el pasto');
      },
    ],
    [
      'cada paso del tutorial solo deja usar lo que ya enseñó',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('tutorial'); const q = palanca(), o = []; for (let i = 0; i < TUT.length; i++) { P.ammo = 675; P.msl = 8; P.gearOn = false; P.thr = 0.72; TU.d = 0; Object.assign(q, { t: 1, gun: 1 }); IN.ev.msl = IN.ev.gear = IN.ev.flare = 1; readInput(1 / 60); o.push([IN.th > 0, !!IN.gun, !!IN.ev.msl, !!IN.ev.flare, !!IN.ev.gear].map(Number).join('')); IN.ev = {}; if (i < TUT.length - 1) tutNext(); } clearWorld(); TU = null; start('libre'); return o; })()`,
        );
        igual(r, ['00000', '00000', '10000', '10000', '11000', '11100', '11110', '11111'], 'potencia, cañón, misil, bengalas y tren'); // prettier-ignore
      },
    ],
    [
      'el tercer paso llena media barra acelerando y la otra media frenando',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('tutorial'); const q = palanca(); tutNext(); tutNext(); const b = () => TUT[2].b(TU.s), o = [b()]; const hasta = (f) => { for (let i = 0; i < 900 && !f(); i++) avanzar(1 / 60); }; q.t = -1; avanzar(1); o.push(b()); q.t = 1; hasta(() => TU.s.a); o.push(+b().toFixed(2)); hasta(() => false || TU.d > 0 || true); q.t = -1; hasta(() => TU.d > 0); o.push(+b().toFixed(2)); hasta(() => TU.i === 3); o.push(TU.i); clearWorld(); TU = null; start('libre'); return o; })()`,
        );
        igual(
          r,
          [0, 0, 0.5, 1, 3],
          'barra al empezar, frenando antes de tiempo, a la mitad, al final y paso siguiente',
        );
      },
    ],
    [
      'pasarse de la pista, tocar afuera o estrellarse repite el aterrizaje, y frenar bien lo aprueba',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} ${pista} start('tutorial'); const q = palanca(), o = [], u = TUT.length - 1; while (TU.i < u) tutNext(); const hasta = (f, n = 2400) => { let i = 0; while (i++ < n && !f()) avanzar(1 / 60); return i < n; }; const falla = () => { const a = hasta(() => TU.f), por = TU.f?.por; const b = hasta(() => !TU.f); o.push([a && b, por, TU.i === u, P.dead, P.gnd, state]); }; enpista(RWY.len - 60, 0, 70); falla(); enpista(100, 40, 50); falla(); P.vel.set(0, -90, 5); lookQ(P.q, V3(0.1, -1, 0.1).normalize(), AXU); P.pos.y = 60; falla(); enpista(60, 2, 45); q.t = -1; o.push(hasta(() => TU.i > u)); clearWorld(); TU = null; start('libre'); return o; })()`,
        );
        igual(
          r.slice(0, 2).map((c) => c[1]),
          ['Te pasaste de la pista', 'Aterrizaste fuera de la pista'],
          'motivos',
        );
        for (const c of r.slice(0, 3))
          igual([c[0], ...c.slice(2)], [true, true, false, false, 'fly'], 'se repite solo');
        igual(r[3], true, 'aterrizaje correcto');
      },
    ],
    [
      'las ayudas vienen activas también para quien ya tenía ajustes guardados, y se pueden apagar',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = [JSON.parse(localStorage.getItem('cieloporteno')).ver, $('s-as').closest('label').previousElementSibling.textContent]; $('s-sal').checked = false; $('s-sal').onchange(); o.push(SET.salva, JSON.parse(localStorage.getItem('cieloporteno')).salva); return o; })()`,
        );
        igual(r, [12, 'Ayudas de vuelo', false, false], 'versión de ajustes, lugar y apagado');
      },
    ],
  ],
};
