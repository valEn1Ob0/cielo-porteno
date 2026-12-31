import { cierto, entre, igual } from './afirmar.mjs';
const PAN = [
  'menu',
  'pausa',
  'fin',
  'ajustes',
  'misiones',
  'controles',
  'hangar',
  'informe',
  'plano',
  'creditos',
  'roto',
  'error',
];
const juego = { laboratorio: false, ancho: 640, alto: 400 };
const entra = (ancho, alto, celular) => [
  `nada se sale de la pantalla a ${ancho} × ${alto}`,
  async (p) => {
    const r = await p.evaluate(
      `(() => { const o = []; drawMissions(); drawHangar(); drawBinds(); $('inf-t').value = informe(); for (const k of ${JSON.stringify(PAN)}) { show(k); const s = $(k); if (s.scrollWidth > innerWidth + 1) o.push(k + ' ' + s.scrollWidth); for (const e of s.querySelectorAll('button,select,input,a')) { const b = e.getBoundingClientRect(); if (b.width && (b.left < -1 || b.right > innerWidth + 1)) o.push(k + ' ' + (e.id || e.textContent.slice(0, 20))); } } show(null); return o; })()`,
    );
    igual(r, [], 'elementos cortados');
  },
  { ancho, alto, celular },
];
export default {
  nombre: 'Menús, mando, teclado y celular',
  casos: [
    entra(360, 640, true),
    entra(844, 390, true),
    entra(1280, 720, false),
    ...[
      [960, 600],
      [360, 640],
    ].map(([ancho, alto]) => [
      `el crédito del mapa está a la vista a ${ancho} × ${alto}`,
      async (p) => {
        const r = await p.evaluate(
          `(() => { const e = document.querySelector('#menu .mapa'), b = e.getBoundingClientRect(); return [e.textContent, b.height > 0 && b.bottom <= innerHeight && b.top >= 0]; })()`,
        );
        igual(r, ['Mapa © OpenStreetMap', true], 'crédito en el menú');
      },
      { ...juego, ancho, alto, celular: ancho < 500 },
    ]),
    [
      'con el mando se elige avión, se vuela, se pausa y se sale',
      async (p) => {
        await p.cuadros();
        await p.evaluate("$('b-hang').focus()");
        await p.boton(0);
        await p.boton(13);
        await p.boton(0);
        igual(await p.evaluate("[$('hangar').hidden, SET.av]"), [false, 'f16'], 'hangar');
        await p.boton(1);
        igual(
          await p.evaluate("[$('menu').hidden, document.activeElement.id]"),
          [false, 'b-hang'],
          'volver con Círculo',
        );
        await p.evaluate("document.querySelector('[data-m=libre]').focus()");
        await p.boton(0);
        igual(await p.evaluate('[state, P.av]'), ['fly', 'f16'], 'vuela');
        await p.evaluate('__pad.axes = [0.8, 0, 0, 0]');
        await p.waitForFunction('Math.abs(P.w.z) > 0.02', null, { timeout: 60000 });
        const b = await p.evaluate('P.w.z');
        cierto(Math.abs(b) > 0.02, 'el stick no inclina: ' + b);
        await p.evaluate('__pad.axes = [0, 0, 0, 0]');
        await p.boton(9);
        igual(await p.evaluate('state'), 'pause', 'Options pausa');
        await p.boton(9);
        igual(await p.evaluate('state'), 'fly', 'Options sigue');
      },
      { ...juego, mando: true },
    ],
    [
      'repetición y foto con teclado',
      async (p) => {
        await p.click('[data-m=libre]');
        await p.waitForFunction('repLen() > 4', null, { timeout: 120000 });
        await p.tecla('KeyI');
        igual(await p.evaluate('state'), 'rep', 'tecla I');
        await p.tecla('KeyO');
        igual(await p.evaluate('state'), 'foto', 'tecla O');
        await p.click('#f-disp');
        await p.waitForFunction("!$('f-res').hidden", null, { timeout: 90000 });
        const [d] = await Promise.all([p.waitForEvent('download'), p.click('#f-guardar')]);
        cierto(/^Cielo Porteno .*\.jpg$/.test(d.suggestedFilename()), 'nombre de archivo');
        for (const e of ['foto', 'rep', 'pause', 'fly']) {
          await p.tecla('Escape');
          igual(await p.evaluate('state'), e, 'Escape');
        }
      },
      juego,
    ],
    [
      'los ajustes, las medallas y los controles quedan guardados',
      async (p) => {
        await p.click('[data-ct=menu]');
        await p.click('#c-flare-kb');
        await p.keyboard.press('KeyU');
        await p.click('#b-clisto');
        await p.evaluate(
          "SET.med = { patrulla: { m: 3, t: 50 } }; $('s-dif').value = '2'; $('s-dif').dispatchEvent(new Event('change')); saveSet()",
        );
        await p.cuadros(4); // el navegador termina de escribir en disco
        await p.reload();
        await p.waitForFunction("!document.getElementById('menu').hidden", null, { timeout: 200000 });
        igual(await p.evaluate('[KB.flare, SET.dif, SET.med.patrulla.m]'), ['KeyU', 2, 3], 'después de recargar');
      },
      juego,
    ],
    [
      'el sonido arranca y se calla en pausa',
      async (p) => {
        await p.click('[data-m=libre]');
        await p.waitForFunction('AU.on && AU.L.mil && T > 1', null, { timeout: 90000 });
        const n = await p.evaluate('Object.keys(AU.B).length');
        entre(n, 51, 90, 'sonidos cargados');
        igual(await p.evaluate('AU.c.state'), 'running', 'audio');
        await p.evaluate('setPause(true)');
        await p.waitForFunction('AU.pz.gain.value < 0.02', null, { timeout: 60000 });
        entre(await p.evaluate('AU.pz.gain.value'), 0, 0.02, 'volumen en pausa');
      },
      juego,
    ],
    [
      'una falla suelta no corta el juego y queda en el informe',
      async (p) => {
        await p.click('[data-m=libre]');
        await p.cuadros();
        await p.evaluate(
          "window._s = stepWorld; window._n = 0; stepWorld = (d) => { if (_n++ < 3) throw new Error('falla de prueba'); _s(d); }",
        );
        // el aviso se borra solo: se lo espera apenas aparece
        await p.waitForFunction("!$('aviso').hidden && /Algo falló/.test($('aviso').textContent)", null, {
          timeout: 60000,
        });
        await p.cuadros(12);
        p.problemas = p.problemas.filter((q) => !/falla de prueba/.test(q));
        const r = await p.evaluate(
          '[state, DIAG.roto, DIAG.err.length, DIAG.err[0].n, /falla de prueba/.test(informe())]',
        );
        igual(r, ['fly', false, 1, 3, true], 'sigue volando y avisa');
      },
      juego,
    ],
    [
      'si falla sin parar, frena y ofrece recargar',
      async (p) => {
        await p.click('[data-m=libre]');
        await p.cuadros();
        await p.evaluate("stepWorld = () => { throw new Error('falla de prueba'); }");
        await p.waitForFunction('DIAG.roto', null, { timeout: 300000 });
        p.problemas = p.problemas.filter((q) => !/falla de prueba/.test(q));
        igual(await p.evaluate("$('roto').hidden"), false, 'cartel');
        await p.foto('frenado');
        await p.click('#b-rinf');
        cierto(/falla de prueba/.test(await p.inputValue('#inf-t')), 'el informe no trae la falla');
        await p.foto('informe');
        await p.click('#b-ivol');
        await p.click('#b-rcarga');
        await p.waitForFunction("!document.getElementById('menu').hidden", null, { timeout: 200000 });
      },
      juego,
    ],
  ],
};
