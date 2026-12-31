import { cierto, entre, igual } from './afirmar.mjs';
/* imita una máquina: costo(paso, segundo) dice cuántos ms tarda cada cuadro; tasa es la espera de la pantalla */
const simular = (nivel, costo, segundos, tasa = 1000 / 60) =>
  `(() => { const c = crearCarga('${nivel}'), costo = ${costo}, v = []; const carga = ([k, r]) => ({ ultra: 1.6, alta: 1, media: 0.6, baja: 0.35 })[k] * QUAL[k].s ** 2 * r * r; for (let t = 0; t < ${segundos}; ) { const ms = Math.max(1, Math.ceil(costo(carga(c.pasos[c.i]), t) / ${tasa})) * ${tasa}; t += ms / 1000; if (pasoCarga(c, ms)) v.push([+t.toFixed(0), c.i]); c.ms = ms; } return { i: c.i, fin: c.pasos.length - 1, ms: c.ms, cambios: v.length, primero: v[0] && v[0][0], v }; })()`;
export default {
  nombre: 'Calidad automática',
  casos: [
    [
      'una máquina muy lenta recibe ayuda',
      async (p) => {
        const r = await p.evaluate(simular('alta', '(w) => 260 * w', 90));
        entre(r.primero, 0, 5, 'segundos hasta el primer cambio');
        entre(r.ms, 0, 50, 'milisegundos por cuadro al final');
        return `de 4 a ${Math.round(1000 / r.ms)} cuadros por segundo`;
      },
    ],
    [
      'después de un mal rato vuelve a la calidad de antes',
      async (p) => {
        const r = await p.evaluate(simular('alta', '(w, t) => (t < 20 ? 40 : 9) * w', 400));
        cierto(r.cambios > 1, 'nunca bajó');
        igual(r.i, 0, 'escalón final');
      },
    ],
    [
      'con ahorro de energía a 30 cuadros no baja la calidad para nada',
      async (p) => {
        const r = await p.evaluate(simular('ultra', '() => 5', 600, 1000 / 30));
        igual(r.i, 0, 'escalón final');
        entre(r.cambios, 1, 5, 'cambios');
      },
    ],
    [
      'en una máquina justa no sube y baja sin parar',
      async (p) => {
        const r = await p.evaluate(simular('alta', '(w) => 21 * w', 1200));
        entre(r.cambios, 1, 14, 'cambios en 20 minutos');
        return `${r.cambios} cambios en 20 minutos`;
      },
    ],
    [
      'tocar otro ajuste no pierde lo que ya se acomodó',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.q = 'media'; apply(); CARGA.i = 2; ponerEscalon(); const a = [dynS, Q === QUAL.media]; SET.vol = 0.5; apply(); const b = [dynS, Q === QUAL.media]; SET.q = 'baja'; apply(); return [a, b, dynS, Q === QUAL.baja]; })()`,
        );
        igual(r, [[0.74, true], [0.74, true], 1, true], 'resolución y nivel');
      },
    ],
    [
      'medir el rendimiento da un número por calidad y deja todo como estaba',
      async (p) => {
        const r = await p.evaluate(
          `(async () => { SET.q = 'baja'; apply(); start('libre'); palanca(); avanzar(0.2); const foto = () => [Object.keys(QUAL).find((k) => QUAL[k] === Q), dynS, OPT.clouds, OPT.bloom, camera.position.x, RT.w].join(); const a = foto(); let av = 0; await medirRendimiento((k) => (av = k)); return [a === foto(), av, MED.on, informe()]; })()`,
        );
        igual([r[0], r[2]], [true, false], 'estado después de medir');
        cierto(/baja \d+,\d · media \d+,\d · alta \d+,\d · ultra \d+,\d/.test(r[3]), 'faltan las cuatro calidades');
        cierto(/en ultra: nubes \d+,\d · niebla/.test(r[3]), 'falta el peso de cada efecto');
        cierto(/sin la placa de video/.test(r[3]), 'no avisa que dibuja sin placa de video');
      },
    ],
    [
      'el informe trae el ritmo del vuelo y lo que tardó la carga',
      async (p) => {
        const r = await p.evaluate(
          `(() => { start('libre'); const antes = informe(); for (let i = 0; i < 1000; i++) anotarRitmo(1000 / 60, 5); for (let i = 0; i < 20; i++) anotarRitmo(100, 5); anotarRitmo(5000, 5); return [antes, informe()]; })()`,
        );
        cierto(/todavía no hay datos/.test(r[0]), 'sin vuelo dice que faltan datos');
        cierto(/Carga: \d+,\d s en total, \d+,\d s la ciudad y \d+,\d s los efectos/.test(r[0]), 'falta la carga');
        cierto(
          /55 cuadros por segundo de promedio, 10 en el 1% más lento, 20 tirones en 19 s/.test(r[1]),
          'ritmo: ' + r[1].split('\n')[6],
        );
        cierto(/Procesador: 5,0 ms por cuadro/.test(r[1]), 'falta el procesador');
      },
    ],
  ],
};
