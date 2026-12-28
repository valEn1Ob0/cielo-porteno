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
console.log(`${errores} errores, ${r.messages.length - errores} avisos`);
process.exit(errores ? 1 : 0);
