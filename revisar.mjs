/* Busca errores en el codigo ya unido, que es como corre en el navegador: node revisar.mjs */
import fs from 'node:fs';
import { ESLint } from 'eslint';
import globals from 'globals';
import { fuente } from './armar.mjs';

const orden = JSON.parse(fs.readFileSync(new URL('src/orden.json', import.meta.url), 'utf8'));
const lineas = [];
for (const f of orden) {
  const n = fs.readFileSync(new URL(`src/${f}.js`, import.meta.url), 'utf8').split('\n').length;
  for (let i = 1; i <= n; i++) lineas.push([f, i]);
}
const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.browser, THREE: 'readonly' },
    },
    linterOptions: { reportUnusedDisableDirectives: false },
    rules: {
      'no-undef': 'error',
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-duplicate-case': 'error',
      'no-dupe-else-if': 'error',
      'no-unreachable': 'error',
      'no-const-assign': 'error',
      'no-self-assign': 'error',
      'no-func-assign': 'error',
      'no-cond-assign': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-unsafe-negation': 'error',
      'no-sparse-arrays': 'error',
      'no-constant-condition': 'warn',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    },
  },
});
const [r] = await eslint.lintText(fuente());
let errores = 0;
for (const m of r.messages) {
  const [f, l] = lineas[m.line - 1] || ['?', 0];
  if (m.severity === 2) errores++;
  console.log(`${m.severity === 2 ? 'ERROR' : 'aviso'}  src/${f}.js:${l}  ${m.message}`);
}
/* licencias: cada sonido con su origen anotado, y nada de nombres de aviones reales en lo que ve la gente */
const aqui = (f) => new URL(f, import.meta.url);
const origen = JSON.parse(fs.readFileSync(aqui('recursos/sonidos/origen.json'), 'utf8'));
const mp3 = fs.readdirSync(aqui('recursos/sonidos/')).filter((f) => f.endsWith('.mp3'));
const falla = (m) => {
  errores++;
  console.log('ERROR  ' + m);
};
for (const f of mp3) {
  const o = origen[f.slice(0, -4)];
  if (!['CC0', 'GPL-2.0'].includes(o?.licencia) || !o.grabaciones?.length)
    falla(`recursos/sonidos/${f}: falta anotar su origen y su licencia`);
}
for (const k in origen) if (!mp3.includes(k + '.mp3')) falla(`origen.json nombra ${k}, que no existe`);
const modelos = JSON.parse(fs.readFileSync(aqui('recursos/aviones/origen.json'), 'utf8'));
for (const f of fs.readdirSync(aqui('recursos/aviones/')).filter((f) => f !== 'origen.json')) {
  const o = modelos[f.replace(/\.\w+$/, '')];
  if (o?.licencia !== 'GPL-2.0' || !o.proyecto || !o.version || !o.autores)
    falla(`recursos/aviones/${f}: falta anotar su origen y su licencia`);
}
const vehiculos = JSON.parse(fs.readFileSync(aqui('recursos/vehiculos/origen.json'), 'utf8')),
  recetas = fs.readFileSync(aqui('herramientas/vehiculos/recetas_v.py'), 'utf8');
for (const [, k] of recetas.matchAll(/^ {4}'(\w+)': dict\(/gm))
  if (!vehiculos[k]) falla(`vehículo ${k}: falta anotar su origen`);
for (const k in vehiculos) {
  const o = vehiculos[k];
  if (!['GPL-2.0', 'CC0-1.0'].includes(o.licencia) || !o.proyecto || !o.version || !o.autores || !o.archivo)
    falla(`recursos/vehiculos/origen.json, ${k}: falta su origen o su licencia`);
}
if (!fs.readFileSync(aqui('src/pagina.html'), 'utf8').includes('CC BY 2.5 AR'))
  falla('falta el crédito de los barrios');
if (!fs.readFileSync(aqui('LICENSE'), 'utf8').includes('GNU GENERAL PUBLIC LICENSE')) falla('LICENSE no es la GPL');
for (const f of fs.readdirSync(aqui('recursos/letras/')).filter((f) => f.endsWith('.woff2'))) {
  const fam = f.startsWith('saira') ? 'Saira-Extra-Condensed' : f.includes('mono') ? 'B612-Mono' : 'B612';
  if (!fs.existsSync(aqui(`recursos/letras/OFL-${fam}.txt`))) falla(`recursos/letras/${f}: falta su licencia`);
}
const fuera = fs
  .readFileSync(aqui('src/pagina.html'), 'utf8')
  .match(/(<link|<script|<img)[^>]*(href|src)="https?:[^"]*"/g);
if (fuera) falla('la página pide archivos a otros sitios: ' + fuera.join(', '));
const visible =
  fuente().replace(/\/\*[\s\S]*?\*\//g, '') +
  fs.readFileSync(aqui('src/pagina.html'), 'utf8').replace(/<section[^>]*id="creditos"[\s\S]*?<\/section>/, ''); // los créditos sí nombran a los proyectos de origen
const real = visible.match(
  /\b(F-1[4568]|KC-1\d\d|MiG-\d+|Mirage|Su-\d+|Tomcat|Lockheed|Grumman|Boeing|Airbus|Sidewinder|Floralis)\b/g,
);
if (real) falla('nombres reales a la vista: ' + [...new Set(real)].join(', '));
console.log(`${errores} errores, ${r.messages.filter((m) => m.severity === 1).length} avisos`);
process.exit(errores ? 1 : 0);
