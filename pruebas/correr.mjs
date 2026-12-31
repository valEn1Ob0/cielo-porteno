/* Corre las pruebas en un Chrome sin ventana: node pruebas/correr.mjs [filtro]
   Cada archivo *.prueba.mjs exporta { nombre, casos: [[titulo, funcion]] }. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { Falla, cierto } from './afirmar.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url)),
  RAIZ = path.dirname(AQUI);
/* se sirve por http, como lo va a abrir la gente, y no como archivo suelto */
const pagina = fs.readFileSync(path.join(RAIZ, 'dist', 'index.html'));
/* /lenta imita una conexión lenta: manda todo menos los sonidos y espera a que la prueba suelte el resto */
const corte = pagina.indexOf('<script type="application/json" id="muestras">');
let soltar = () => 0;
const servidor = http.createServer((q, r) => {
  if (q.url === '/lenta') {
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    r.write(pagina.subarray(0, corte));
    soltar = () => r.end(pagina.subarray(corte));
    return;
  }
  const ok = q.url === '/';
  r.writeHead(ok ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
  r.end(ok ? pagina : '');
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const JUEGO = `http://127.0.0.1:${servidor.address().port}/`;
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((f) => fs.existsSync(f));
const AYUDAS = fs.readFileSync(path.join(AQUI, 'ayudas.js'), 'utf8');
const RUIDO = /deprecated|ERR_|GPU stall|GL Driver|fonts|favicon|404|Playback|AudioContext was not allowed/;

const navegador = await chromium.launch({
  executablePath: CHROME,
  args: [
    `--use-angle=${process.env.ANGLE || 'vulkan'}`,
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const contarCuadros = (p) =>
  p.evaluate(`window.__cuadros = 0; window.__update = update; update = (d) => { __cuadros++; __update(d); }; 0`);
/* laboratorio: el juego cargado pero quieto, para avanzarlo a mano. jugando: el juego real, con su bucle */
async function abrir({
  laboratorio = true,
  ancho = 640,
  alto = 360,
  celular = false,
  mando = false,
  ajustes = {},
  lenta = false,
} = {}) {
  const cx = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    isMobile: celular,
    hasTouch: celular,
    acceptDownloads: true,
  });
  const p = await cx.newPage();
  p.problemas = [];
  p.on('console', (m) => m.type() === 'error' && !RUIDO.test(m.text()) && p.problemas.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => p.problemas.push((e.stack || e.message).slice(0, 300)));
  /* el juego no puede pedir nada a otros sitios: lo que intente se corta y queda anotado */
  p.externos = [];
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.startsWith(JUEGO) || /^(data|blob):/.test(u)) return r.continue();
    p.externos.push(u);
    return r.abort();
  });
  await p.addInitScript(
    ([lab, pad, aj]) => {
      if (lab) window.__test = 1;
      window.__snap = 1;
      if (!localStorage.getItem('cieloporteno')) {
        localStorage.setItem('cieloporteno', JSON.stringify({ q: 'baja', tut: true, ...aj }));
      }
      if (pad) {
        window.__pad = {
          id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',
          connected: true,
          mapping: 'standard',
          index: 0,
          axes: [0, 0, 0, 0],
          buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })),
        };
        navigator.getGamepads = () => [window.__pad];
      }
    },
    [laboratorio, mando, ajustes],
  );
  p.soltar = () => soltar();
  await p.goto(JUEGO + (lenta ? 'lenta' : ''), { waitUntil: lenta ? 'commit' : 'load', timeout: 120000 });
  if (laboratorio) {
    await p.waitForFunction('window.__ready||window.__err', null, { timeout: 90000 });
    cierto(!(await p.evaluate('window.__err||""')), 'el juego no arrancó');
    await p.evaluate(AYUDAS);
    await p.evaluate('sembrar(7)');
  } else await p.waitForFunction("!document.getElementById('menu').hidden", null, { timeout: 200000 });
  /* espera n cuadros del juego, no segundos: da lo mismo en una máquina rápida o lenta */
  if (!laboratorio) await contarCuadros(p);
  p.cuadros = async (n = 3) => {
    const c = await p.evaluate('window.__cuadros');
    await p.waitForFunction((m) => window.__cuadros >= m, c + n, { timeout: 120000 });
  };
  p.tecla = async (k) => {
    await p.keyboard.press(k);
    await p.cuadros();
  };
  p.boton = async (i) => {
    await p.evaluate((i) => (__pad.buttons[i] = { pressed: true, value: 1 }), i);
    await p.cuadros();
    await p.evaluate((i) => (__pad.buttons[i] = { pressed: false, value: 0 }), i);
    await p.cuadros();
  };
  p.foto = (n) => p.screenshot({ path: path.join(AQUI, 'salida', n + '.png'), timeout: 120000 });
  return p;
}

fs.mkdirSync(path.join(AQUI, 'salida'), { recursive: true });
const filtro = process.argv[2] || '',
  soloCaso = process.argv[3] || '';
let bien = 0;
const mal = [],
  t0 = Date.now();
for (const f of fs
  .readdirSync(AQUI)
  .filter((f) => f.endsWith('.prueba.mjs'))
  .sort()) {
  if (!f.includes(filtro)) continue;
  const { default: s } = await import(pathToFileURL(path.join(AQUI, f)).href);
  console.log(`\n${s.nombre}`);
  let p = null;
  for (const [titulo, fn, op] of s.casos) {
    if (!titulo.includes(soloCaso)) continue;
    const t = Date.now();
    try {
      if (!p || op || p.usada) {
        if (p) await p.context().close();
        p = await abrir({ ...s.pagina, ...op });
        p.usada = !!op;
      }
      p.problemas.length = 0;
      const nota = await fn(p);
      if (p.problemas.length) throw new Falla('errores en la página: ' + p.problemas.slice(0, 3).join(' | '));
      bien++;
      console.log(`  bien   ${titulo}${nota ? `  (${nota})` : ''}  ${((Date.now() - t) / 1000).toFixed(1)} s`);
    } catch (e) {
      mal.push(`${s.nombre}: ${titulo}`);
      console.log(
        `  FALLA  ${titulo}\n         ${e instanceof Falla ? e.message : (e.stack || e.message || String(e)).slice(0, 600)}`,
      );
      if (p) await p.context().close();
      p = null;
    }
  }
  if (p) await p.context().close();
}
await navegador.close();
servidor.close();
console.log(`\n${bien} bien, ${mal.length} con fallas, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const m of mal) console.log('  ' + m);
process.exit(mal.length ? 1 : 0);
