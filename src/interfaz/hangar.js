/* ---------- Hangar ---------- */
function drawHangar() {
  const A = $('hg-a'),
    L = $('hg-l');
  A.textContent = L.textContent = '';
  const mk = (par, id, n, d, on, fn) => {
    const b = document.createElement('button'),
      h = document.createElement('b'),
      s = document.createElement('small');
    h.textContent = n;
    s.textContent = d;
    b.id = id;
    b.setAttribute('aria-pressed', on);
    b.append(h, s);
    b.onclick = () => {
      fn();
      saveSet();
      drawHangar();
      preview();
      $(id).focus();
    };
    par.append(b);
  };
  for (const k in PLANES) mk(A, 'hg-' + k, PLANES[k].n, PLANES[k].d, SET.av === k, () => (SET.av = k));
  for (const k in LOADS)
    mk(
      L,
      'hg-' + k,
      LOADS[k].n,
      LOADS[k].d.replace(/6 misiles|8 misiles/, (m) => m),
      SET.lo === k,
      () => (SET.lo = k),
    );
  const p = PLANES[SET.av],
    l = LOADS[SET.lo],
    ms = Math.min(l.msl, p.msl);
  let kg = p.ac.empty + p.ac.crew + p.ac.fuel * 0.8 + ms * 88 + 675 * 0.26;
  for (const k in STO) {
    kg += (l[k] || 0) * STO[k].kg;
  }
  if (l.tank) kg += l.tank * (p.one ? 1120 : 800);
  const T2 = (p.ac.abt * 2 * p.ac.inst) / G9;
  $('hg-d').textContent =
    [
      ...p.dat,
      `Peso al salir ${(Math.round(kg / 10) * 10).toLocaleString('es-AR')} kg`,
      `Empuje/peso ${(T2 / kg).toFixed(2).replace('.', ',')}`,
      `${ms} misiles y 675 balas`,
    ].join('. ') + '.';
}
function preview() {
  mode = 'combate';
  setPlane(SET.av in PLANES ? SET.av : 'f14');
  fillStores();
  P.wp = 'msl';
}
