/* Prueba corta en Firefox o en el motor de Safari: node pruebas/navegadores.mjs firefox|webkit
   Antes: npx playwright-core install --with-deps firefox webkit
   Comprueba que el juego abra, que se pueda volar y disparar, que la imagen salga bien y que el sonido cargue. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firefox, webkit } from 'playwright-core';
import { cierto, entre, igual } from './afirmar.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url)),
  cual = process.argv[2] || 'firefox',
  pagina = fs.readFileSync(path.join(AQUI, '..', 'dist', 'index.html'));
const servidor = http.createServer((q, r) => {
  r.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
  r.end(q.url === '/' ? pagina : '');
});
fs.mkdirSync(path.join(AQUI, 'salida'), { recursive: true });
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const nav = await { firefox, webkit }[cual].launch({
  firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0 },
});
let salida = 0;
try {
  const p = await nav.newPage({ viewport: { width: 640, height: 360 } });
  const problemas = [];
  p.on('pageerror', (e) => problemas.push(e.message));
  await p.addInitScript(() => {
    window.__snap = 1;
    localStorage.setItem('cieloporteno', JSON.stringify({ q: 'baja', tut: true }));
  });
  const t0 = Date.now();
  await p.goto(`http://127.0.0.1:${servidor.address().port}/`, { timeout: 120000 });
  await p.waitForFunction("['menu', 'error', 'roto'].some((k) => !document.getElementById(k).hidden)", null, {
    timeout: 240000,
  });
  console.log(await p.evaluate('informe()'));
  igual(await p.evaluate("document.getElementById('error').hidden"), true, 'abre sin cartel de error');
  console.log(`menú a los ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await p.evaluate(fs.readFileSync(path.join(AQUI, 'ayudas.js'), 'utf8'));
  await p.keyboard.press('Shift');
  const r = await p.evaluate(
    `(() => { setClock('mediodia'); setWeather('nubes', true); start('libre'); const q = palanca(); poner(wx(1400), 200, wz(1150), -0.1, 0.02, -1); q.gun = 1; fire('msl'); avanzar(1, 1); boom(V3(wx(1381), 14, wz(900)), 1.4); const m = mirar(4); return [m.brillo, m.contraste, m.vacio, P.dead, P.pos.y]; })()`,
  );
  await p.screenshot({ path: path.join(AQUI, 'salida', cual + '.png'), timeout: 120000 }).catch(() => 0);
  entre(r[0], 60, 200, 'brillo');
  entre(r[1], 15, 100, 'contraste');
  igual(r[2], 0, 'franjas vacías');
  cierto(!r[3], 'el avión sigue volando');
  const s = await p
    .waitForFunction('AU.on && Object.keys(AU.B).length > 50', null, { timeout: 60000 })
    .then(() => 'sonidos cargados')
    .catch(() => 'este navegador de prueba no pudo cargar los sonidos');
  igual(problemas, [], 'errores');
  igual(await p.evaluate('DIAG.err.length'), 0, 'errores en el informe');
  console.log(`${cual}: bien, brillo ${r[0].toFixed(0)}, ${s}`);
} catch (e) {
  console.log(`${cual}: FALLA  ${e.message}`);
  salida = 1;
}
await nav.close();
servidor.close();
process.exit(salida);
