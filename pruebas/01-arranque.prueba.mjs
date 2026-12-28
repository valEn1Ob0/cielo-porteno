import { cierto, entre, igual } from './afirmar.mjs';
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
        entre(r.baja[0], 0.5, 2.3, 'millones de triángulos en baja');
        entre(r.media[0], 0.5, 3, 'en media');
        entre(r.alta[0], 0.5, 3.6, 'en alta');
        entre(r.ultra[0], 0.5, 4.3, 'en ultra');
        entre(r.media[1], 50, 620, 'llamadas en media');
        return Object.entries(r)
          .map(([k, v]) => `${k} ${v[0]}M`)
          .join(', ');
      },
    ],
  ],
};
