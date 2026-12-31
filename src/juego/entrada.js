/* ===== Entrada, audio, modelo de vuelo, combate e IA ===== */
const IN = {
  p: 0,
  r: 0,
  y: 0,
  th: 0,
  gun: false,
  lx: 0,
  ly: 0,
  src: 'kb',
  pad: null,
  padBlocked: false,
  ev: {},
  keys: {},
  dz: 0.1,
  touch: null,
};
const SET = {
  av: 'f14',
  lo: 'caza',
  inv: false,
  assist: true,
  salva: true,
  cine: true,
  comb: true,
  numeral: true,
  hora: 'real',
  clima: 'variable',
  vol: 0.7,
  volS: 0.9,
  volM: 0.5,
  volV: 0.9,
  q: 'auto',
  fps: false,
  sp: 1,
  sr: 1,
  dz: 0.1,
  cur: 1.5,
  hudm: 'completa',
  voz: true,
  mb: true,
  estilo: 'natural',
  clouds: true,
  labels: true,
  shake: true,
  dif: 1,
};
try {
  Object.assign(SET, JSON.parse(localStorage.getItem('cieloporteno') || '{}'));
} catch (e) {}
/* desde la 0.12 las dos ayudas de vuelo vienen activas para todos; despues queda lo que cada uno elija */
if (SET.ver !== 12) Object.assign(SET, { assist: true, salva: true, ver: 12 });
const saveSet = () => {
  try {
    localStorage.setItem('cieloporteno', JSON.stringify(SET));
  } catch (e) {}
};
addEventListener('keydown', (e) => {
  if (cap && cap.dev === 'kb') {
    e.preventDefault();
    if (e.code === 'Escape') {
      cap = null;
      drawBinds();
    } else assign(cap.id, 'kb', e.code);
    return;
  }
  if (teclaConsola(e) && !(e.key === '/' && !$('consola').hidden && e.target.matches?.('input'))) {
    e.preventDefault();
    if (e.repeat) return;
    if ($('consola').hidden) abrirConsola();
    else cerrarConsola();
    return;
  }
  if (e.target.matches && e.target.matches('input,select') && e.code !== 'Escape') return;
  if (
    state !== 'menu' &&
    ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', 'Backspace'].includes(e.code) &&
    state === 'fly'
  )
    e.preventDefault();
  if (e.repeat) return;
  IN.keys[e.code] = 1;
  IN.src = 'kb';
  if (SET.cmd?.[e.code] && state === 'fly' && !TU) {
    e.preventDefault();
    correr(SET.cmd[e.code], true);
    return;
  }
  const a = Object.keys(KB).find((k) => KB[k] === e.code) || KFIX[e.code];
  if (a && !CONT.has(a)) fire(a);
});
addEventListener('keyup', (e) => {
  IN.keys[e.code] = 0;
});
addEventListener('blur', () => {
  IN.keys = {};
  if (state === 'fly') setPause(true);
});
const fire = (k) => {
  IN.ev[k] = 1;
};
/* DualShock 4: disposicion estandar y alternativa sin mapeo (algunos navegadores en Windows/Linux) */
function readPad() {
  let g = null;
  try {
    const l = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of l)
      if (
        p &&
        p.connected &&
        p.axes.length >= 2 &&
        p.buttons.length >= 8 &&
        (!g || /054c|dualshock|wireless controller|playstation/i.test(p.id))
      )
        g = p;
  } catch (e) {
    IN.padBlocked = true;
  }
  if (!g) {
    IN.pad = null;
    return null;
  }
  const std = g.mapping === 'standard',
    sony = /054c|wireless controller|dualshock/i.test(g.id),
    B = (i) => {
      const b = g.buttons[i];
      return b ? (typeof b === 'object' ? b.value || (b.pressed ? 1 : 0) : b) : 0;
    },
    A = (i) => g.axes[i] || 0;
  let o;
  if (std || !sony)
    o = {
      x: B(0),
      o: B(1),
      sq: B(2),
      tr: B(3),
      l1: B(4),
      r1: B(5),
      l2: B(6),
      r2: B(7),
      share: B(8),
      opt: B(9),
      l3: B(10),
      r3: B(11),
      up: B(12),
      dn: B(13),
      lf: B(14),
      rt: B(15),
      pad: B(17),
      lx: A(0),
      ly: A(1),
      rx: A(2),
      ry: A(3),
    };
  else {
    const h = A(9),
      d = (v) => Math.abs(h - v) < 0.1;
    o = {
      sq: B(0),
      x: B(1),
      o: B(2),
      tr: B(3),
      l1: B(4),
      r1: B(5),
      l2: g.axes.length > 4 ? (A(3) + 1) / 2 : B(6),
      r2: g.axes.length > 4 ? (A(4) + 1) / 2 : B(7),
      share: B(8),
      opt: B(9),
      l3: B(10),
      r3: B(11),
      pad: B(13),
      up: d(-1) || d(-0.714) || d(1),
      rt: d(-0.428) || d(-0.714) || d(-0.143),
      dn: d(0.143) || d(-0.143) || d(0.428),
      lf: d(0.714) || d(0.428) || d(1),
      lx: A(0),
      ly: A(1),
      rx: A(2),
      ry: g.axes.length > 5 ? A(5) : A(3),
    };
    if (g.axes.length < 10) o.up = o.dn = o.lf = o.rt = 0;
  }
  IN.pad = g;
  IN.sony = sony;
  return o;
}
let pv = {};
const dzf = (v, g = 1) => {
  const a = Math.abs(v),
    z = SET.dz;
  return a < z ? 0 : Math.sign(v) * Math.min(1, Math.pow((a - z) / (1 - z), SET.cur) * g);
};
function readInput(dt) {
  const K = IN.keys,
    o = (IN.po = readPad()),
    H = (id) => (K[KB[id]] ? 1 : 0),
    V = (id) => (o && PM[id] ? +o[PM[id]] || 0 : 0),
    inv = SET.inv ? -1 : 1;
  let p = 0,
    r = 0,
    y = 0,
    t = 0,
    lx = 0,
    ly = 0;
  const kp = Math.min(1, H('pu') + (K.ArrowDown ? 1 : 0)) - Math.min(1, H('pd') + (K.ArrowUp ? 1 : 0)),
    kr = Math.min(1, H('rr') + (K.ArrowRight ? 1 : 0)) - Math.min(1, H('rl') + (K.ArrowLeft ? 1 : 0)),
    ky = H('yr') - H('yl'),
    kt = H('thp') - H('thm');
  IN.kp = damp(IN.kp || 0, kp, (kp ? 5 : 9) * SET.sp, dt);
  IN.kr = damp(IN.kr || 0, kr, (kr ? 6 : 11) * SET.sr, dt);
  IN.ky = damp(IN.ky || 0, ky, 6, dt);
  p = IN.kp * inv;
  r = IN.kr;
  y = IN.ky;
  t = kt;
  let brk = !!H('brk'),
    look = !!H('look'),
    gun = !!H('gun');
  if (o) {
    const ax = dzf(o.lx, SET.sr),
      ay = dzf(o.ly, SET.sp);
    IN.ax = ax;
    IN.ay = ay;
    if (Math.abs(ax) + Math.abs(ay) + o.r2 + o.l2 + o.x + o.o + o.sq + o.tr > 0.1) IN.src = 'pad';
    p += ay * inv;
    r += ax;
    y += V('yr') - V('yl');
    const a = V('thp'),
      b = V('thm');
    t += (a > 0.06 ? a : 0) - (b > 0.06 ? b : 0);
    brk = brk || b > 0.9 || V('brk') > 0.5;
    lx += dzf(o.rx);
    ly -= dzf(o.ry);
    gun = gun || V('gun') > 0.4;
    look = look || V('look') > 0.4;
    for (const [id] of ACTS)
      if (!CONT.has(id) && PM[id]) {
        const v = V(id) > 0.5;
        if (v && !pv[id]) fire(id);
        pv[id] = v;
      }
    for (const [k, e] of [
      ['x', 'ok'],
      ['up', 'mu'],
      ['dn', 'md'],
      ['o', 'back'],
    ]) {
      const v = o[k] > 0.5;
      if (v && !pv['_' + k]) fire(e);
      pv['_' + k] = v;
    }
  }
  if (IN.touch) {
    const q = IN.touch;
    p += q.y * inv;
    r += q.x;
    t += q.t;
    gun = gun || q.gun;
  }
  if (IN.hold) {
    gun = false;
    if (!o || !Object.keys(PN).some((k) => o[k] > 0.5)) IN.hold = false;
    IN.ev = {};
  }
  IN.p = clamp(p, -1, 1);
  IN.r = clamp(r, -1, 1);
  IN.y = clamp(y, -1, 1);
  IN.th = clamp(t, -1, 1);
  IN.gun = gun;
  IN.lx = clamp(lx, -1, 1);
  IN.ly = clamp(ly, -1, 1);
  /* sin potencia y pidiendo todavia menos: se abre el freno, sea con mando, teclado o pantalla tactil */
  IN.brk = brk || (IN.th < -0.9 && P.thr < 0.03);
  IN.look = look;
  trabarControles();
}
let rumT = 0;
function rumble(s, w, ms) {
  const g = IN.pad,
    a = g && g.vibrationActuator;
  if (!a || !a.playEffect || IN.src !== 'pad') return;
  const n = performance.now();
  if (n < rumT && s < 0.5) return;
  rumT = n + ms * 0.8;
  try {
    const q = a.playEffect('dual-rumble', {
      duration: ms,
      strongMagnitude: clamp(s, 0, 1),
      weakMagnitude: clamp(w, 0, 1),
    });
    if (q && q.catch) q.catch(() => {});
  } catch (e) {}
}
