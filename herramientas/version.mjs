/* Versiones del juego
     node herramientas/version.mjs nueva 0.11.0      sube el número, hace el commit y pone la etiqueta
     node herramientas/version.mjs verificar v0.11.0 controla que etiqueta, proyecto y notas coincidan
     node herramientas/version.mjs notas             muestra las notas de la versión actual
     node herramientas/version.mjs paquete           deja en dist/release lo que se descarga */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const en = (...p) => path.join(RAIZ, ...p);
const cortar = (m) => {
  console.error(m);
  process.exit(1);
};
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8' }).trim();
const actual = () => JSON.parse(fs.readFileSync(en('package.json'), 'utf8')).version;

/* lo que dice CAMBIOS.md entre el título de esa versión y el siguiente */
export function notas(v) {
  const l = fs.readFileSync(en('CAMBIOS.md'), 'utf8').split('\n');
  const i = l.findIndex((s) => s === `## ${v}` || s.startsWith(`## ${v},`));
  if (i < 0) return '';
  const j = l.findIndex((s, k) => k > i && s.startsWith('## '));
  return l
    .slice(i + 1, j < 0 ? undefined : j)
    .join('\n')
    .trim();
}

const [orden, dato] = process.argv.slice(2);
if (orden === 'nueva') {
  if (!/^\d+\.\d+\.\d+$/.test(dato || '')) cortar('Falta la versión, por ejemplo: 0.11.0');
  const n = (v) => v.split('.').reduce((s, x) => s * 1000 + +x, 0);
  if (n(dato) <= n(actual())) cortar(`${dato} no es mayor que la versión actual, ${actual()}`);
  if (!notas(dato)) cortar(`Primero escribí en CAMBIOS.md qué cambió, debajo de "## ${dato}, fecha"`);
  const sucio = git('status', '--porcelain')
    .split('\n')
    .filter((s) => s && !s.endsWith('CAMBIOS.md'));
  if (sucio.length) cortar('Hay cambios sin guardar:\n' + sucio.join('\n'));
  execFileSync('npm', ['version', dato, '--no-git-tag-version'], { cwd: RAIZ, stdio: 'ignore' });
  git('add', 'package.json', 'package-lock.json', 'CAMBIOS.md');
  git('commit', '-m', `Versión ${dato}`);
  git('tag', '-a', `v${dato}`, '-m', `Cielo Porteño ${dato}`);
  console.log(`Lista la ${dato}. Para que salga: git push origin main v${dato}`);
} else if (orden === 'verificar') {
  if (dato !== `v${actual()}`) cortar(`La etiqueta ${dato} no coincide con package.json, que dice ${actual()}`);
  if (!notas(actual())) cortar(`CAMBIOS.md no tiene notas para la ${actual()}`);
  console.log(`${dato}: todo coincide`);
} else if (orden === 'notas') {
  console.log(notas(actual()));
} else if (orden === 'paquete') {
  const v = actual(),
    sal = en('dist', 'release'),
    html = `Cielo_Porteno_${v}.html`;
  fs.mkdirSync(sal, { recursive: true });
  const b = fs.readFileSync(en('dist', 'index.html'));
  fs.writeFileSync(path.join(sal, html), b);
  fs.writeFileSync(path.join(sal, 'SHA256.txt'), `${createHash('sha256').update(b).digest('hex')}  ${html}\n`);
  fs.copyFileSync(en('LICENCIAS.md'), path.join(sal, 'LICENCIAS.md'));
  const jugar = `**Para jugar:** descargá \`${html}\` y abrilo con Chrome, Edge o Firefox. La primera vez hace falta conexión a internet.`;
  fs.writeFileSync(path.join(sal, 'notas.md'), `${jugar}\n\n## Qué cambió\n\n${notas(v)}\n`);
  console.log(fs.readdirSync(sal).join(', '));
} else cortar('Usá: nueva, verificar, notas o paquete');
