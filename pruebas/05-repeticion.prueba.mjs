import { cierto, entre, igual } from './afirmar.mjs';
export default {
  nombre: 'Repetición y modo foto',
  casos: [
    [
      'rebobina la destrucción y deja el mundo como estaba',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.numeral = false; SET.lo = 'ataque'; start('libre'); const q = palanca(); P.wp = 'bomb'; poner(wx(1500), 330, wz(1000), -0.3, -0.32, -1, 160); avanzar(1); const a = huella(); fire('msl'); avanzar(0.4); fire('msl'); q.y = 0.6; avanzar(1.6); q.y = 0; avanzar(6); const n = DES.n, b = huella(), pos = P.pos.toArray().join(); setPause(true); repOn('pausa'); const es = state, planos = REP.sh.length; seek(REP.a + 0.6); const c = huella(); for (let i = 0; i < 60; i++) update(1 / 60); const t = REP.t; seek(REP.b); repOff(); SET.lo = 'caza'; SET.numeral = true; return { n, es, planos, atras: Math.abs(c - a), final: Math.abs(huella() - b), pos: pos === P.pos.toArray().join(), t: t - REP.a, st: state }; })()`,
        );
        igual([r.es, r.st, r.pos], ['rep', 'pause', true], 'estados y posición');
        entre(r.n, 1, 500, 'destruidos');
        entre(r.atras, 0, 0.01, 'ciudad al rebobinar');
        entre(r.final, 0, 0.01, 'ciudad al salir');
        entre(r.planos, 2, 60, 'planos');
        entre(r.t, 0.8, 1.9, 'avance');
        return `${r.n} destruidos, ${r.planos} planos`;
      },
    ],
    [
      'muestra el choque después de terminar',
      async (p) => {
        const r = await p.evaluate(
          `(() => { start('libre'); palanca(); poner(wx(1384), 420, wz(1040), 0, -0.5, -0.8, 160); avanzar(9); const m = P.dead; state = 'dead'; repOn('fin'); seek(REP.a + 0.5); const vivo = !P.dead; seek(REP.b); const muerto = P.dead; repOff(); return [m, vivo, muerto, state, P.dead]; })()`,
        );
        igual(r, [true, true, true, 'dead', true], 'antes y después del choque');
      },
    ],
    [
      'el modo foto devuelve hora, clima y cámara',
      async (p) => {
        const r = await p.evaluate(
          `(() => { setClock('mediodia'); start('libre'); palanca(); avanzar(4); setPause(true); const a = [CLK.mode, WX.cov, WX.st, P.cam, camera.fov].join(); fotoOn('pausa'); const e = state; $('f-hora').value = 20; fotoHour(); $('f-clima').value = 'tormenta'; fotoWx(); $('f-des').value = 80; fotoSet(); update(1 / 60); fotoOff(); const b = [CLK.mode, WX.cov, WX.st, P.cam, camera.fov].join(); setPause(false); return [e, a === b, state, FO.dof]; })()`,
        );
        igual(r, ['foto', true, 'fly', 0], 'foto');
      },
    ],
  ],
};
