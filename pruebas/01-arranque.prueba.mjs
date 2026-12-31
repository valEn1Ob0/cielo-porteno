import { cierto, entre, igual } from './afirmar.mjs';
/* el juego usa la hora real: cargarlo de día o de noche no puede cambiar lo que queda listo */
const sinPreparar = async (p) => {
  const r = await p.evaluate(
    `(() => { const nuevos = {}, ver = (k) => { const n = R3.info.programs.length; if (n > ver.n) nuevos[k] = n - ver.n; ver.n = n; }; ver.n = R3.info.programs.length; const total = ver.n; const dib = (n) => { for (let i = 0; i < n; i++) { avanzar(0.2, 1); dibujar(1 / 60, i); } }; for (const q of ['baja', 'ultra']) { SET.q = q; apply(); setClock('mediodia'); setWeather('nubes', true); start('libre'); const t = palanca(); dib(2); ver(q + ' vuelo'); t.gun = 1; fire('msl'); fire('flare'); dib(3); ver(q + ' armas'); boom(V3(wx(1381), 14, wz(900)), 1.6); poner(wx(1384), 60, wz(1000), 0, -0.05, -1); dib(3); ver(q + ' explosión'); setClock('noche'); dib(2); ver(q + ' noche'); setWeather('tormenta', true); dib(3); ver(q + ' tormenta'); SET.av = 'f16'; start('porta'); dib(2); SET.av = 'f14'; ver(q + ' portaaviones'); FO.dof = 0.5; dib(1); FO.dof = 0; ver(q + ' foto'); start('libre'); palanca(); poner(wx(1120), 330, wz(900), 0, 0, -1, 140); avanzar(0.2); eject(); for (let i = 0; i < 6; i++) { avanzar(0.6); dibujar(1 / 60, i); } ver(q + ' paracaídas'); toMenu(); startCalle(); dib(3); ver(q + ' auto'); toMenu(); } SET.q = 'baja'; apply(); setWeather('nubes', true); clearWorld(); return [nuevos, total]; })()`,
  );
  igual(r[0], {}, 'efectos nuevos');
  return `${r[1]} efectos listos desde la carga`;
};
export default {
  nombre: 'Arranque y ciudad',
  casos: [
    [
      'la ciudad se arma completa',
      async (p) => {
        const r = await p.evaluate(
          `({ n: CITY.n, arboles: CITY.tn, hitos: Object.keys(LM).length, malos: [...CITY.P, ...CITY.D].filter((v) => !Number.isFinite(v)).length })`,
        );
        entre(r.n, 380000, 430000, 'edificios');
        entre(r.arboles, 150000, 230000, 'árboles');
        igual(r.malos, 0, 'medidas inválidas');
        return `${r.n} edificios, ${r.arboles} árboles, ${r.hitos} hitos`;
      },
    ],
    [
      'no pide nada a otros sitios y usa sus propias letras',
      async (p) => {
        igual(p.externos, [], 'pedidos a otros sitios');
        const r = await p.evaluate(`[...document.fonts].map((f) => f.family.replace(/["']/g, '') + ' ' + f.status)`);
        igual(r.length, 6, 'letras');
        cierto(
          r.every((s) => s.endsWith(' loaded')),
          'letras sin cargar: ' + r.join(', '),
        );
      },
    ],
    ['ningún efecto se prepara en pleno vuelo', sinPreparar, { ajustes: { hora: 'mediodia' } }],
    ['tampoco si se abrió de noche', sinPreparar, { ajustes: { hora: 'noche' } }],
    [
      'con conexión lenta se puede jugar antes de que bajen los sonidos',
      async (p) => {
        igual(await p.evaluate('document.readyState'), 'loading', 'la página ya había terminado de bajar');
        await p.keyboard.press('Shift');
        await p.waitForFunction('AU.on', null, { timeout: 60000 });
        await p.evaluate(`start('libre')`);
        await p.cuadros(3);
        cierto(!(await p.evaluate('AU.B.mil')), 'los sonidos grabados no podían estar todavía');
        p.soltar();
        await p.waitForFunction('AU.B.mil && AU.B.canon', null, { timeout: 90000 });
      },
      { laboratorio: false, lenta: true },
    ],
    [
      'el informe se arma y no trae errores',
      async (p) => {
        const t = await p.evaluate('informe()');
        cierto(/Cielo Porteño \d+\.\d+/.test(t), 'falta la versión');
        cierto(/Placa de video: \S/.test(t), 'falta la placa');
        cierto(/Sin errores/.test(t), 'hay errores: ' + t.slice(-300));
      },
    ],
    [
      'el costo de dibujo no se dispara',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = {}; setClock('mediodia'); setWeather('nubes', true); stepSky(0, true); for (const q of ['baja', 'media', 'alta', 'ultra']) { SET.q = q; apply(); start('libre'); poner(wx(1384), 60, wz(1000), 0, -0.05, -1); avanzar(0.05); R3.info.reset(); dibujar(1 / 60, 0); o[q] = [+(R3.info.render.triangles / 1e6).toFixed(2), R3.info.render.calls]; } SET.q = 'baja'; apply(); return o; })()`,
        );
        entre(r.baja[0], 0.5, 1.6, 'millones de triángulos en baja');
        entre(r.media[0], 0.5, 2.3, 'en media');
        entre(r.alta[0], 0.5, 2.9, 'en alta');
        entre(r.ultra[0], 0.5, 3.6, 'en ultra');
        entre(r.media[1], 50, 660, 'llamadas en media');
        return Object.entries(r)
          .map(([k, v]) => `${k} ${v[0]}M`)
          .join(', ');
      },
    ],
  ],
};
