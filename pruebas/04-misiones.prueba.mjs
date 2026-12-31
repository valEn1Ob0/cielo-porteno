import { cierto, entre, igual } from './afirmar.mjs';
export default {
  nombre: 'Misiones y tutorial',
  casos: [
    [
      'las nueve misiones arrancan, corren y dan medalla',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = []; for (let i = 0; i < MISS.length; i++) { SET.med = {}; startMission(i); palanca(); let mal = ''; for (let k = 0; k < 60 * 25 && !P.dead; k++) { piloto(true); avanzar(1 / 60); if (!Number.isFinite(P.pos.x + P.pos.y + P.spd)) { mal = 'posición inválida'; break; } } const obj = MI.obj; startMission(i); avanzar(0.5); win(100); o.push([MISS[i].id, mal, !!obj, SET.med[MISS[i].id].m]); } clearWorld(); return o; })()`,
        );
        igual(r.length, 9, 'cantidad');
        for (const [id, mal, obj, m] of r) {
          igual(mal, '', id);
          cierto(obj, id + ' no muestra objetivo');
          entre(m, 1, 3, id + ', medalla');
        }
      },
    ],
    [
      'la primera misión se puede ganar',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.dif = 0; SET.med = {}; let n = 0; for (; n < 4 && !SET.med.patrulla; n++) { startMission(0); palanca(); for (let i = 0; i < 60 * 240 && !P.dead && !MI.end; i++) { piloto(true); avanzar(1 / 60); } } SET.dif = 1; clearWorld(); return [n, SET.med.patrulla || null]; })()`,
        );
        cierto(r[1], 'el piloto automático no la ganó en 4 intentos');
        return `en ${r[0]} ${r[0] === 1 ? 'intento' : 'intentos'}`;
      },
    ],
    [
      'todos los modos corren un minuto sin errores',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = {}; for (const m of ['combate', 'libre', 'despegue', 'porta', 'tutorial']) { start(m); const q = palanca(); for (let i = 0; i < 3600; i++) { if (P.gnd) { q.t = 1; q.y = P.fd.kias > 135 ? 0.4 : 0; q.x = 0; } else piloto(m === 'combate'); avanzar(1 / 60); } o[m] = [Number.isFinite(P.pos.x), msgs.length < 40]; } clearWorld(); return o; })()`,
        );
        for (const k in r) igual(r[k], [true, true], k);
      },
    ],
    [
      'los pasos del tutorial avanzan',
      async (p) => {
        const r = await p.evaluate(
          `(() => { start('tutorial'); const v = []; for (let i = 0; i < TUT.length; i++) { v.push(typeof TUT[i].t(TU.s) === 'string'); avanzar(0.6); if (i < TUT.length - 1) tutNext(); } const n = TU.i; clearWorld(); TU = null; return [v.every(Boolean), n, TUT.length]; })()`,
        );
        igual(r[0], true, 'todos tienen texto');
        igual(r[1], r[2] - 1, 'último paso');
      },
    ],
  ],
};
