/* Arma el juego en un solo archivo: node armar.mjs [--dev] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');

export function fuente() {
  return JSON.parse(leer('src', 'orden.json'))
    .map((f) => leer('src', f + '.js'))
    .join('\n');
}
export async function armar({ dev = false } = {}) {
  const { version } = JSON.parse(leer('package.json'));
  const fecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'America/Buenos_Aires' }).format();
  let js = fuente().replace('__VERSION__', version).replace('__FECHA__', fecha);
  let css = leer('src', 'estilos.css');
  if (!dev) {
    js = (await transform(js, { minify: true, target: 'es2021', legalComments: 'none' })).code;
    css = (await transform(css, { minify: true, loader: 'css' })).code;
  }
  if (js.includes('</script')) throw new Error('el código contiene un cierre de script');
  const dir = path.join(RAIZ, 'recursos', 'sonidos'),
    son = {};
  for (const f of fs.readdirSync(dir).sort())
    if (f.endsWith('.mp3')) son[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f)).toString('base64');
  const pon = (h, marca, texto) => {
    if (h.split(marca).length !== 2) throw new Error('falta la marca ' + marca);
    return h.replace(marca, () => texto);
  };
  let h = leer('src', 'pagina.html');
  h = pon(h, '/*CSS*/', css.trim());
  h = pon(h, '/*MAPA*/', leer('recursos', 'mapa.json').trim());
  h = pon(h, '/*SON*/', JSON.stringify(son));
  h = pon(h, '/*JS*/', js.trim());
  const sal = path.join(RAIZ, 'dist');
  fs.mkdirSync(sal, { recursive: true });
  const out = path.join(sal, 'index.html');
  fs.writeFileSync(out, h);
  return { out, version, bytes: Buffer.byteLength(h), js: js.length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await armar({ dev: process.argv.includes('--dev') });
  console.log(`${r.version}: ${(r.bytes / 1048576).toFixed(2)} MB, código ${(r.js / 1024).toFixed(0)} KB`);
}
