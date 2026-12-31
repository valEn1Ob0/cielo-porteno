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
      ['amanecer', 'niebla', 50, 200],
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
      'la niebla tapa la ciudad de cerca del suelo y no el cielo',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.q = 'media'; apply(); const ver = (w) => { retrato(); setWeather(w, true); setClock('amanecer'); poner(wx(1384), 1200, wz(1330), 0, 0.02, -1); avanzar(0.05); camera.position.set(wx(1384), 60, wz(1330)); camera.up.copy(AXU); camera.lookAt(wx(1384), 60, wz(900)); havePrev = false; const o = mirar(10, true).puntos, c = (y0, y1) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 96; x++) { const l = o[(y * 96 + x) * 4 + 1]; s += l; s2 += l * l; n++; } return Math.sqrt(s2 / n - (s / n) ** 2); }; return [c(0, 20), c(28, 38)]; }; const a = ver('despejado'), b = ver('niebla'); setWeather('nubes', true); SET.q = 'baja'; apply(); return [a, b]; })()`,
        );
        cierto(
          r[1][1] < r[0][1] * 0.8,
          `contraste de la ciudad: ${r[0][1].toFixed(1)} sin niebla, ${r[1][1].toFixed(1)} con niebla`,
        );
        cierto(r[1][0] > r[0][0] * 0.5, 'la niebla borró el cielo');
        return `contraste de la ciudad de ${r[0][1].toFixed(0)} a ${r[1][1].toFixed(0)}`;
      },
    ],
    [
      'el río refleja lo que tiene al lado y deja la ciudad como estaba',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.q = 'alta'; apply(); setClock('mediodia'); start('libre'); palanca(); const estado = () => [...G.bld.map((b) => [b.me.visible, b.pr && b.pr.visible, b.me.geometry.instanceCount]), ...G.tree.map((t) => [t.me.visible, t.cd.visible]), ...CELLS.map((c) => c.me.visible), ...scene.children.map((o) => o.visible)].join(); const mide = () => { renderFrame(1 / 60, 34); const on = ESP.on; if (!on) return [false, 0, true]; const a = estado(); dibujarEspejo(); const igual = a === estado(); const w = RT.esp.width, h = RT.esp.height, d = new Uint16Array(w * h * 4); R3.readRenderTargetPixels(RT.esp, 0, 0, w, h, d); let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return [on, n / (w * h), igual]; }; const mirarA = (x, y, z, tx, ty, tz) => { camera.position.set(x, y, z); camera.up.copy(AXU); camera.lookAt(tx, ty, tz); }; mirarA(CV.x + 90, 16, CV.z + 130, CV.x, 10, CV.z); const barco = mide(); mirarA(wx(1384), 40, wz(915), wx(1384), 0, wz(860)); const centro = mide(); mirarA(CV.x, 1500, CV.z, CV.x, 0, CV.z - 300); const alto = mide(); SET.q = 'baja'; apply(); return [barco, centro, alto, U.uWet.value, R3.shadowMap.autoUpdate, scene.matrixWorldAutoUpdate]; })()`,
        );
        igual(r[0][0], true, 'espejo junto al portaaviones');
        entre(r[0][1], 0.02, 0.6, 'parte del espejo con algo reflejado');
        igual(r[0][2], true, 'la ciudad queda como estaba');
        igual([r[1][0], r[2][0]], [false, false], 'espejo sin río a la vista o muy alto');
        igual(r.slice(3), [0, true, true], 'ajustes devueltos');
        return `reflejo en el ${Math.round(r[0][1] * 100)}% del espejo`;
      },
    ],
    [
      'la espuma queda detrás del barco y no adelante',
      async (p) => {
        const r = await p.evaluate(
          `(() => { setWeather('nubes', true); setClock('mediodia'); start('libre'); palanca(); P.pos.y = 1500; avanzar(0.1); const q = {}, recto = (s) => { const v = {}; barcoEn(s, T, q); barcoEn(s, T - (3.4 * s.L) / s.sp, v); return q.fx * v.fx + q.fz * v.fz > 0.99; }, s = SHIPS.slice(0, 4).find(recto); barcoEn(s, T, q); camera.position.set(q.x + 60, 50, q.z + 60); camera.lookAt(q.x, 0, q.z); stepEspuma(); const w = ESM.rt.width, d = new Uint8Array(4), lee = (a) => { const x = q.x + q.fx * a * s.L, z = q.z + q.fz * a * s.L; R3.readRenderTargetPixels(ESM.rt, Math.floor(((x - ESM.u.x) * ESM.u.z + 0.5) * w), Math.floor(((z - ESM.u.y) * ESM.u.z + 0.5) * w), 1, 1, d); return d[0]; }; const o = [lee(-0.7), lee(-1.6), lee(0.8)]; camera.position.y = 3000; stepEspuma(); return [...o, ESM.u.w]; })()`,
        );
        cierto(r[0] > 90 && r[1] > 40, `espuma detrás: ${r[0]} y ${r[1]} de 255`);
        cierto(r[0] > r[1], 'la espuma no se apaga con la distancia');
        igual([r[2], r[3]], [0, 0], 'espuma adelante, y mapa apagado desde muy alto');
      },
    ],
    [
      'el estilo de color cambia la imagen y vuelve al salir de una foto',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const color = () => { const o = retrato().puntos; let s = 0; for (let i = 0; i < o.length; i += 4) s += Math.max(o[i], o[i + 1], o[i + 2]) - Math.min(o[i], o[i + 1], o[i + 2]); return s / (o.length / 4); }; const poner_ = (e) => { SET.estilo = e; apply(); return color(); }; const n = poner_('natural'), b = poner_('byn'), v = poner_('vivo'); avanzar(1); setPause(true); fotoOn('pausa'); $('f-filtro').value = 'byn'; fotoSet(); const f = matOut.uniforms.uFo.value.x; fotoOff(true); const d = matOut.uniforms.uFo.value.x; clearWorld(); const n2 = poner_('natural'); return [n, b, v, f, d, n2]; })()`,
        );
        entre(r[1], 0, 3, 'color en blanco y negro');
        cierto(r[2] > r[0] * 1.1, `vivo ${r[2].toFixed(1)}, natural ${r[0].toFixed(1)}`);
        igual([r[3], r[4]], [0, 1.32], 'saturación en la foto y al volver');
        entre(Math.abs(r[5] - r[0]), 0, 2, 'natural queda como antes');
      },
    ],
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
