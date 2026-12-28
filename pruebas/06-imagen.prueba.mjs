import { cierto, entre, igual } from './afirmar.mjs';
const escena = (h, c) =>
  `(() => { setWeather('${c}', true); setClock('${h}'); start('libre'); palanca(); poner(wx(1400), 200, wz(1150), -0.1, -0.12, -1); avanzar(0.3, 1); G.exRst = 1; return mirar(8); })()`;
export default {
  nombre: 'Imagen',
  pagina: { ancho: 480, alto: 270 },
  casos: [
    ...[
      ['mediodia', 'nubes', 60, 190],
      ['atardecer', 'despejado', 40, 190],
      ['noche', 'nubes', 4, 90],
      ['mediodia', 'tormenta', 25, 180],
    ].map(([h, c, a, b]) => [
      `${h}, ${c}: se ve bien expuesta`,
      async (p) => {
        const r = await p.evaluate(escena(h, c));
        igual(r.vacio, 0, 'puntos sin pintar');
        entre(r.brillo, a, b, 'brillo');
        entre(r.contraste, 5, 110, 'contraste');
        return `brillo ${r.brillo.toFixed(0)}`;
      },
    ]),
    [
      'las tres cámaras muestran algo',
      async (p) => {
        const r = await p.evaluate(
          `(() => { setClock('mediodia'); setWeather('nubes', true); start('libre'); palanca(); const o = []; for (const c of [0, 1, 2]) { P.cam = c; camS.init = false; avanzar(0.5, 1); o.push(mirar(4)); } P.cam = 0; return o; })()`,
        );
        r.forEach((q, i) => {
          igual(q.vacio, 0, `cámara ${i}, puntos sin pintar`);
          entre(q.contraste, 6, 110, `cámara ${i}, contraste`);
        });
      },
    ],
    [
      'se recupera si se reinicia la placa de video',
      async (p) => {
        await p.evaluate(
          `SET.q = 'baja'; apply(); retrato(); window.r1 = retrato(); window.r2 = retrato(); window.gpuX = R3.getContext().getExtension('WEBGL_lose_context'); gpuX.loseContext(); 0`,
        );
        await p.waitForFunction('DIAG.gpu', null, { timeout: 60000 });
        igual(
          await p.evaluate(`[DIAG.gpu, state, $('gpu').hidden]`),
          [true, 'pause', false],
          'aviso mientras no hay imagen',
        );
        await p.evaluate('gpuX.restoreContext()');
        await p.waitForFunction('!DIAG.gpu', null, { timeout: 60000 });
        igual(
          await p.evaluate(`[state, $('pausa').hidden, $('gpu').hidden, DIAG.err.length]`),
          ['pause', false, true, 0],
          'vuelve a la pausa',
        );
        const [base, dif] = await p.evaluate(`[distancia(r1, r2), distancia(r1, retrato())]`);
        entre(base, 0, 6, 'diferencia entre dos retratos iguales');
        entre(dif, 0, base * 2 + 2.5, 'diferencia con la imagen de antes');
        await p.foto('gpu-recuperada');
        return `diferencia ${dif.toFixed(1)}, normal ${base.toFixed(1)}`;
      },
    ],
    [
      'después del reinicio baja un escalón la calidad',
      async (p) => {
        await p.evaluate(
          `SET.q = 'media'; apply(); start('libre'); palanca(); avanzar(0.2); mirar(2); window.gpuX = R3.getContext().getExtension('WEBGL_lose_context'); gpuX.loseContext(); 0`,
        );
        await p.waitForFunction('DIAG.gpu', null, { timeout: 60000 });
        await p.evaluate('gpuX.restoreContext()');
        await p.waitForFunction('!DIAG.gpu', null, { timeout: 60000 });
        igual(await p.evaluate('Q === QUAL.baja'), true, 'calidad baja');
      },
    ],
  ],
};
