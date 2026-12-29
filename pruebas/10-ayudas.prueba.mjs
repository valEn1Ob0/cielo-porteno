import { entre, igual } from './afirmar.mjs';
const calma = `sembrar(9); setWeather('despejado', true); SET.dif = 1;`;
export default {
  nombre: 'Ayudas, avisos y cámaras',
  casos: [
    [
      'la ayuda para no chocar salva casi todas las picadas y no molesta volando bajo',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} const Z = []; for (let i = 0; i < 40; i++) Z.push([wx(900 + Math.random() * 700), wz(700 + Math.random() * 700), Math.random() * 6.28]); const o = []; for (const s of [false, true]) { SET.salva = s; let m = 0; Z.forEach(([x, z, a], i) => { start('libre'); palanca(); poner(x, [120, 260, 420, 520][i % 4], z, Math.cos(a), [-0.05, -0.3, -0.7, -1.2][i % 4], Math.sin(a), [150, 190, 230, 200][i % 4]); for (let k = 0; k < 420 && !P.dead && P.pos.y < 900; k++) avanzar(1 / 60); if (P.dead) m++; }); o.push(m); } start('libre'); const q = palanca(); poner(wx(2300), 24, wz(300), 1, 0, -0.3, 180); let n = 0; for (let k = 0; k < 600; k++) { q.y = clamp((24 - P.pos.y) * 0.05 - P.vel.y * 0.03, -0.4, 0.4); avanzar(1 / 60); if (P.salva) n++; } o.push(n, P.dead); poner(wx(2300), 400, wz(300), 1, -0.9, -0.3, 200); q.y = -1; for (let k = 0; k < 400 && !P.dead; k++) avanzar(1 / 60); o.push(P.dead); SET.salva = false; return o; })()`,
        );
        entre(r[0], 20, 40, 'choques sin ayuda');
        entre(r[1], 0, 5, 'choques con ayuda');
        igual(
          r.slice(2),
          [0, false, true],
          'actuó volando bajo, chocó volando bajo, se puede anular empujando el stick',
        );
        return `${r[0]} choques sin ayuda, ${r[1]} con ayuda, en 40 picadas`;
      },
    ],
    [
      'un rival avisa con tiempo antes de que llegue su misil',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('combate'); palanca(); clearWing(); P.wmT = 1e9; waveT = 1e9; poner(wx(1500), 600, wz(700), 1, 0, -0.2, 190); const e = spawnE('agil', V3(P.pos.x + 2300, 650, P.pos.z + 200), V3(-1, 0, 0)); e.mcd = 0; let a = 0, l = 0, h = 0; const hp = P.hp; for (let i = 0; i < 2400 && !h && !P.dead; i++) { avanzar(1 / 60); if (!a && e.apu > 0.25) a = T; if (!l && MS.some((m) => !m.own)) l = T; if (l && (P.hp < hp || !MS.some((m) => !m.own))) h = T; } const o = [a > 0 && l > a, h - a]; clearWorld(); return o; })()`,
        );
        igual(r[0], true, 'avisa antes de tirar');
        entre(r[1], 3.5, 30, 'segundos entre el aviso y el misil');
        return `${r[1].toFixed(1)} s de aviso`;
      },
    ],
    [
      'la demolición se gana tirando las tres torres y la cámara muestra el derrumbe',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} SET.cine = true; SET.med = {}; const i = MISS.findIndex((m) => m.id === 'demolicion'); startMission(i); palanca(); avanzar(0.2); const L = MI.m.L, o = [L.length, P.sto.gbu]; let vio = 0; for (const t of L) for (let k = 0; k < 6 && t.k < 1; k++) { poner(t.p.x + 900, 500, t.p.z, -1, 0, 0.2, 150); CINE.cd = 0; boom(V3(t.p.x + CITY.D[t.i * 4] * 0.4, t.p.y, t.p.z), 2); for (let q = 0; q < 540; q++) { avanzar(1 / 60); if (CINE.on) vio++; } } avanzar(0.5); o.push(L.map((t) => t.k), !!MI.end, SET.med.demolicion && SET.med.demolicion.m > 0, vio > 200, P.dead); SET.cine = false; clearWorld(); return o; })()`,
        );
        igual(
          r,
          [3, 4, [1, 1, 1], true, true, true, false],
          'torres, bombas, estado, fin, medalla, cámara y avión a salvo',
        );
      },
    ],
    [
      'ninguna cámara de la repetición queda bajo el agua',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} setWeather('tormenta', true); start('libre'); setWeather('tormenta', true); palanca(); U.uMar.value = 2.4; poner(wx(2300), 60, wz(300), 1, -0.35, -0.3, 120); for (let i = 0; i < 900 && !P.dead; i++) avanzar(1 / 60); const cayo = !!P.ag; avanzar(7); state = 'dead'; repOn('fin'); let m = 9e9; for (const k of RKIND) { REP.cam = k; for (let t = REP.a; t < REP.b; t += 0.2) { seek(t); const c = camera.position; m = Math.min(m, c.y - olaY(c.x, c.z)); } } repOff(); clearWorld(); return [cayo, m]; })()`,
        );
        igual(r[0], true, 'cayó al agua');
        entre(r[1], 1, 500, 'altura mínima sobre las olas');
      },
    ],
    [
      'en cabina no se escriben nombres sobre el tablero, y los mensajes repetidos no se apilan',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); P.cam = 1; poner(wx(1200), 200, wz(1000), 1, 0, 0, 200); avanzar(0.1); const f = P.pos.clone(), v = (x, y, z) => tapaTablero(V3(x, y, z).applyQuaternion(P.q).add(camera.position)); const o = [v(0, -300, -900), v(0, 60, -900), v(900, -500, -100), v(900, 10, -100)]; msgs = []; for (let i = 0; i < 6; i++) say(i % 2 ? 'Tren abajo' : 'Tren arriba', 2, 'tren'); o.push(msgs.length); P.cam = 0; clearWorld(); return o; })()`,
        );
        igual(r, [true, false, true, false, 1], 'tablero, vidrio, baranda, costado y mensajes');
      },
    ],
    [
      'el tutorial empieza con cielo despejado y guía el aterrizaje según la velocidad',
      async (p) => {
        const r = await p.evaluate(
          `(() => { sembrar(3); SET.clima = 'tormenta'; start('tutorial'); palanca(); const o = [WX.mode]; const a = Math.hypot(P.pos.x - wx(1384), P.pos.z - wz(960)); avanzar(3); o.push(Math.hypot(P.pos.x - wx(1384), P.pos.z - wz(960)) < a); TU.i = TUT.length - 1; TUT[TU.i].init(TU.s); const t = () => TUT[TU.i].t(TU.s); o.push(/tren/.test(t())); P.gearOn = true; P.fd.kias = 230; o.push(/230 nudos/.test(t())); P.fd.kias = 155; o.push(/155 nudos/.test(t())); P.fd.kias = 140; o.push(/Bien de velocidad/.test(t())); P.fd.kias = 160; o.push(/Bien de velocidad/.test(t())); P.fd.kias = 100; o.push(/lento/.test(t())); P.gnd = true; o.push(/frenar/.test(t())); P.gnd = false; SET.clima = 'variable'; clearWorld(); TU = null; start('libre'); o.push(WX.mode); return o; })()`,
        );
        igual(r, ['despejado', true, true, true, true, true, true, true, true, 'variable'], 'clima, rumbo y carteles');
      },
    ],
  ],
};
