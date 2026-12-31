/* Arma el juego en un solo archivo: node armar.mjs [--dev] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const leer = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');

export function fuente() {
  return JSON.parse(leer('src', 'orden.json'))
    .map((f) => leer('src', f + '.js'))
    .join('\n');
}
/* solo las partes de three.js que el juego nombra, como una variable global THREE */
async function motor(js, dev) {
  const partes = [...new Set([...js.matchAll(/\bTHREE\.([A-Za-z]\w*)/g)].map((m) => m[1]))].sort();
  const r = await build({
    stdin: { contents: `export { ${partes.join(', ')} } from 'three';`, resolveDir: RAIZ },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'THREE',
    target: 'es2021',
    minify: !dev,
    legalComments: 'none',
    /* el juego retoca partes de la libreria: el paquete que arma esbuild es de solo lectura, asi que se copia */
    footer: { js: 'THREE = Object.assign({}, THREE);' },
  });
  return r.outputFiles[0].text;
}
/* letras adentro del archivo: [familia, grueso, archivo] */
const LETRAS = [
  ['B612', 400, 'b612-latin-400-normal'],
  ['B612', 700, 'b612-latin-700-normal'],
  ['B612 Mono', 400, 'b612-mono-latin-400-normal'],
  ['B612 Mono', 700, 'b612-mono-latin-700-normal'],
  ['Saira Extra Condensed', 700, 'saira-extra-condensed-latin-700-normal'],
  ['Saira Extra Condensed', 800, 'saira-extra-condensed-latin-800-normal'],
];
const letras = () =>
  LETRAS.map(([f, g, a]) => {
    const d = fs.readFileSync(path.join(RAIZ, 'recursos', 'letras', a + '.woff2')).toString('base64');
    return `@font-face{font-family:'${f}';font-weight:${g};font-display:swap;src:url(data:font/woff2;base64,${d}) format('woff2')}`;
  }).join('\n');
const aviso = (version) => `Cielo Porteño ${version}
Copyright (C) 2026 valEn1Ob0

Este programa es software libre: se puede copiar, modificar y compartir con los
términos de la licencia GNU GPL versión 2 (SPDX: GPL-2.0-only). Se entrega SIN
NINGUNA GARANTÍA. Texto de la licencia y código fuente completo de esta versión:
https://github.com/valEn1Ob0/cielo-porteno

Incluye, cada uno con su licencia:

${leer('node_modules', 'three', 'LICENSE').replace('The MIT License', 'three.js, The MIT License').trim()}

B612 y B612 Mono. Copyright 2012 The B612 Project Authors
(https://github.com/polarsys/b612). SIL Open Font License 1.1.
Saira Extra Condensed. Copyright 2016 The Saira Project Authors
(omnibus.type@gmail.com), with reserved font name "Saira". SIL Open Font License 1.1.
https://openfontlicense.org

Mapa: © colaboradores de OpenStreetMap, ODbL 1.0. https://www.openstreetmap.org/copyright
Sonidos: el origen de cada uno está en recursos/sonidos/origen.json
Aviones y cabinas: modificados a partir de proyectos GNU GPL v2 para FlightGear.
Autores, versión y cambios en recursos/aviones/origen.json y LICENCIAS.md
Autos, barcos y otros vehículos: modelos GNU GPL v2 de FlightGear y CC0 de Kayque Rotondo.
Detalle en recursos/vehiculos/origen.json
Barrios de la Ciudad: Buenos Aires Data, Gobierno de la Ciudad de Buenos Aires, CC BY 2.5 AR.
Localidades del Gran Buenos Aires: Wikidata, CC0`;
export async function armar({ dev = false } = {}) {
  /* si CAMBIOS.md tiene arriba una version sin fecha, esto es una prueba de esa version y lo dice */
  const px = leer('CAMBIOS.md').match(/^## (\d+\.\d+\.\d+), sin fecha/m);
  let { version } = JSON.parse(leer('package.json'));
  if (px && px[1] !== version) version = `${px[1]} de prueba`;
  const fecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'America/Buenos_Aires' }).format();
  let js = fuente().replace('__VERSION__', version).replace('__FECHA__', fecha);
  let css = leer('src', 'filete.css') + leer('src', 'estilos.css');
  const tres = await motor(js, dev);
  if (!dev) {
    js = (await transform(js, { minify: true, target: 'es2021', legalComments: 'none' })).code;
    css = (await transform(css, { minify: true, loader: 'css' })).code;
  }
  if ((js + tres).includes('</script')) throw new Error('el código contiene un cierre de script');
  const dir = path.join(RAIZ, 'recursos', 'sonidos'),
    son = {};
  for (const f of fs.readdirSync(dir).sort())
    if (f.endsWith('.mp3')) son[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f)).toString('base64');
  /* aviones: geometria comprimida y texturas */
  const da = path.join(RAIZ, 'recursos', 'aviones'),
    avi = {};
  for (const f of fs.readdirSync(da).sort())
    if (f.endsWith('.bin')) {
      const n = f.slice(0, -4),
        b = (e) => fs.readFileSync(path.join(da, n + e)).toString('base64');
      avi[n] = { g: b('.bin'), t: b('.webp') };
    }
  const veh = (e) => fs.readFileSync(path.join(RAIZ, 'recursos', 'vehiculos', 'vehiculos.' + e)).toString('base64');
  const pon = (h, marca, texto) => {
    if (h.split(marca).length !== 2) throw new Error('falta la marca ' + marca);
    return h.replace(marca, () => texto);
  };
  let h = leer('src', 'pagina.html');
  h = pon(h, '/*CSS*/', css.trim());
  h = pon(h, '/*MAPA*/', leer('recursos', 'mapa.json').trim());
  h = pon(h, '/*AVI*/', JSON.stringify(avi));
  h = pon(h, '/*BAR*/', leer('recursos', 'barrios.json').trim());
  h = pon(h, '/*VEH*/', JSON.stringify({ g: veh('bin'), t: veh('webp') }));
  h = pon(h, '/*SON*/', JSON.stringify(son));
  h = pon(h, '/*LETRAS*/', letras());
  h = pon(h, '/*MOTOR*/', tres.trim());
  h = pon(h, '/*JS*/', js.trim());
  const av = aviso(version);
  if (av.includes('--')) throw new Error('el aviso de licencias no puede llevar dos guiones seguidos');
  h = pon(h, '/*AVISO*/', av);
  const sal = path.join(RAIZ, 'dist');
  fs.mkdirSync(sal, { recursive: true });
  const out = path.join(sal, 'index.html');
  fs.writeFileSync(out, h);
  return { out, version, bytes: Buffer.byteLength(h), js: js.length, motor: tres.length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await armar({ dev: process.argv.includes('--dev') });
  console.log(
    `${r.version}: ${(r.bytes / 1048576).toFixed(2)} MB, código ${(r.js / 1024).toFixed(0)} KB, motor ${(r.motor / 1024).toFixed(0)} KB`,
  );
}
