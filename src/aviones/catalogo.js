/* ===== Aviones, armamento, bombas y reabastecimiento en vuelo ===== */
/* Los aviones del juego tienen nombre propio; los números salen de cazas reales publicados.
   Chimango (f16 en el código): superficie, inercias (NASA TP-1538), masas y empuje del F100-PW-220 publicados. El motor unico se calcula como dos mitades iguales sin brazo. */
const PLANES = {
  f14: {
    n: 'Carancho',
    d: 'Biturbina naval de alas variables. Pesado, estable y con mucho combustible.',
    ac: AC,
    bingo: 1500,
    gl: 9.2,
    msl: 8,
    emp: 19100,
    w: 26,
    dat: ['Vacío 18.950 kg', 'Empuje 247 kN', 'Hasta 7,3 g asistido', 'Opera en el portaaviones'],
  },
  f16: {
    n: 'Chimango',
    d: 'Monomotor liviano de mando eléctrico. Gira y rola mucho más, pero lleva menos de la mitad del combustible.',
    bingo: 900,
    gl: 10.1,
    msl: 6,
    one: true,
    dat: ['Vacío 7.700 kg', 'Empuje 106 kN', 'Hasta 8,6 g asistido', 'Solo desde pista'],
    ac: {
      S: 27.87,
      c: 3.45,
      b0: 9.96,
      b1: 9.96,
      empty: 7700,
      crew: 120,
      fuel: 3160,
      msl: 88,
      rnd: 0.26,
      Ixx: 12875,
      Iyy: 75674,
      Izz: 85552,
      mil: 32450,
      abt: 52850,
      arm: 0,
      inst: 0.9,
      ga: 8.6,
      gm: 9.4,
      pm: 4.5,
      cd: 0.86,
      l0: 24,
      l1: 27,
      sw: 0.42,
    },
  },
};
const PLN = () => PLANES[P.av] || PLANES.f14;
/* masa en kg y area de resistencia en m2 de cada carga */
const STO = {
  bomb: { n: 'BOMBAS', kg: 232, a: 0.034 },
  gbu: { n: 'BOMBAS GUIADAS', kg: 277, a: 0.045 },
  roc: { n: 'COHETES', kg: 12, a: 0.0032 },
  tank: { n: 'TANQUES', kg: 95, a: 0.15 },
};
const LOADS = {
  caza: { n: 'Caza', d: 'Misiles y cañón, sin peso de más', msl: 8 },
  ataque: { n: 'Bombardeo', d: '8 bombas de caída libre y 4 misiles', msl: 4, bomb: 8 },
  precision: { n: 'Precisión', d: '4 bombas guiadas y 4 misiles', msl: 4, gbu: 4 },
  cohetes: { n: 'Cohetes', d: '38 cohetes y 4 misiles', msl: 4, roc: 38 },
  lejos: { n: 'Largo alcance', d: '2 tanques externos y 6 misiles', msl: 6, tank: 2 },
};
const LOD = () => (MI && MI.m.carga) || LOADS[mode === 'tutorial' ? 'caza' : SET.lo] || LOADS.caza,
  MXM = () => Math.min(LOD().msl, PLN().msl);
const extFuel = () => (P.sto && P.sto.tank ? P.sto.tank * (PLN().one ? 1120 : 800) : 0),
  fcap = () => PLN().ac.fuel + extFuel();
function fillStores() {
  const L = LOD();
  P.sto = { bomb: L.bomb || 0, gbu: L.gbu || 0, roc: L.roc || 0, tank: L.tank || 0 };
  P.msl = MXM();
}
function stoDrag() {
  let kg = 0,
    a = 0;
  for (const k in STO) {
    kg += P.sto[k] * STO[k].kg;
    a += P.sto[k] * STO[k].a;
  }
  if (P.sto.roc) {
    kg += 130;
    a += 0.07;
  }
  return [kg, a / PLN().ac.S];
}
