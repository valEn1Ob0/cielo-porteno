/* --- Calidad automatica: baja o sube de a un escalon segun lo que tarda cada cuadro ---
   Un escalon es [nivel, resolucion]. Se baja apenas va lento y se vuelve a subir de a poco cuando sobra. */
const TIER = ['ultra', 'alta', 'media', 'baja'];
const LENTO = 22, // milisegundos por cuadro: menos de 45 por segundo
  FLUIDO = 18.5;
function crearCarga(nivel) {
  const e = { alta: [0.8, 0.7], media: [0.85, 0.75], baja: [1, 0.86, 0.74, 0.62, 0.5] },
    i = TIER.indexOf(nivel),
    pasos = (nivel === 'baja' ? e.baja : [1, 0.86, 0.74]).map((r) => [nivel, r]);
  for (const k of TIER.slice(i + 1)) for (const r of e[k]) pasos.push([k, r]);
  return { nivel, pasos, i: 0, ft: 0, t: 0, reloj: 0, bien: 0, espera: 20, subio: -99, desde: null, limite: 0, n: 0 };
}
/* anota un cuadro de ms milisegundos; devuelve true si hay que cambiar de escalon */
function pasoCarga(c, ms) {
  if (!(ms > 0) || ms > 1000) return false; // la pestaña estuvo escondida
  const v = Math.min(ms, 250);
  c.ft = c.ft ? lerp(c.ft, v, 1 - Math.exp(-v / 600)) : v;
  c.t += v / 1000;
  c.reloj += v / 1000;
  if (c.t < 2.2) return false;
  c.t = 0;
  const ir = (i) => {
    c.i = i;
    c.n++;
    c.bien = 0;
    return true;
  };
  /* recien subio y ya no alcanza: vuelve atras y espera el doble antes de probar de nuevo */
  if (c.reloj - c.subio < 10 && c.ft > FLUIDO) {
    c.subio = -99;
    c.espera = Math.min(c.espera * 2, 600);
    return ir(c.i + 1);
  }
  if (c.ft > Math.max(LENTO, c.limite * 1.2)) {
    c.desde = c.desde || { i: c.i, ft: c.ft };
    /* tres escalones sin ganar nada: el freno es otro (ahorro de energia, pantalla de 30 Hz). Se devuelve la calidad */
    if (c.i - c.desde.i >= 3 && c.ft > c.desde.ft * 0.92) {
      const i = c.desde.i;
      c.limite = c.ft;
      c.desde = null;
      return ir(i);
    }
    return c.i < c.pasos.length - 1 && ir(c.i + 1);
  }
  c.desde = null;
  if (c.ft < FLUIDO && c.i > 0) {
    c.bien += 2.2;
    if (c.bien >= c.espera) {
      c.subio = c.reloj;
      return ir(c.i - 1);
    }
  } else c.bien = 0;
  return false;
}
let CARGA = crearCarga('alta');
function ponerEscalon() {
  const [k, r] = CARGA.pasos[CARGA.i];
  Q = QUAL[k];
  dynS = TR.res || r;
  resize();
}
function empezarCarga(nivel) {
  CARGA = crearCarga(nivel);
  ponerEscalon();
}
function ajustarCarga(ms) {
  if (document.hidden || state === 'foto') return;
  if (pasoCarga(CARGA, ms)) ponerEscalon();
}

/* --- Ritmo en vuelo, para el informe --- */
const RITMO = { h: new Uint32Array(251), n: 0, ms: 0, cpu: 0, tirones: 0, carga: 0, efectos: 0, ciudad: 0 };
function anotarRitmo(ms, cpu) {
  if (state !== 'fly' || !(ms > 0) || ms > 1000) return;
  RITMO.h[Math.min(250, Math.round(ms))]++;
  RITMO.n++;
  RITMO.ms += ms;
  RITMO.cpu += cpu;
  if (ms > 80) RITMO.tirones++;
}
function textoRitmo() {
  const R = RITMO,
    s = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s',
    L = [`Carga: ${s(R.carga)} en total, ${s(R.ciudad)} la ciudad y ${s(R.efectos)} los efectos`];
  if (R.n < 60) return [...L, 'Ritmo en vuelo: todavía no hay datos, volá un minuto y volvé a copiar'];
  let k = Math.ceil(R.n / 100),
    peor = 250;
  while (peor > 1 && (k -= R.h[peor]) > 0) peor--;
  L.push(
    `Ritmo en vuelo: ${Math.round((R.n * 1000) / R.ms)} cuadros por segundo de promedio, ${Math.round(1000 / peor)} en el 1% más lento, ${R.tirones} ${R.tirones === 1 ? 'tirón' : 'tirones'} en ${Math.round(R.ms / 1000)} s`,
    `Procesador: ${(R.cpu / R.n).toFixed(1).replace('.', ',')} ms por cuadro`,
  );
  return L;
}
