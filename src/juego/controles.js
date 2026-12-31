/* ===== Controles reasignables, rivales, blancos navales, tutorial y misiones ===== */
/* id, nombre, tecla, boton del mando */
const ACTS = [
  ['pu', 'Levantar la nariz', 'KeyS', null],
  ['pd', 'Bajar la nariz', 'KeyW', null],
  ['rl', 'Inclinar a la izquierda', 'KeyA', null],
  ['rr', 'Inclinar a la derecha', 'KeyD', null],
  ['thp', 'Más potencia', 'ShiftLeft', 'r2'],
  ['thm', 'Menos potencia', 'KeyC', 'l2'],
  ['yl', 'Timón izquierdo', 'KeyQ', 'l1'],
  ['yr', 'Timón derecho', 'KeyE', 'r1'],
  ['gun', 'Cañón', 'Space', 'x'],
  ['msl', 'Lanzar el arma elegida', 'KeyF', 'o'],
  ['wpn', 'Cambiar de arma', 'KeyZ', 'lf'],
  ['tgt', 'Cambiar blanco', 'KeyR', 'tr'],
  ['flare', 'Bengalas', 'KeyG', 'sq'],
  ['look', 'Seguir al blanco con la vista', 'KeyX', 'r3'],
  ['cam', 'Cambiar cámara', 'KeyV', 'up'],
  ['gear', 'Tren de aterrizaje', 'KeyL', 'dn'],
  ['brk', 'Freno aerodinámico', 'KeyB', null],
  ['ext', 'Matafuego', 'KeyK', 'l3'],
  ['eject', 'Eyección (dos veces)', 'KeyJ', 'pad'],
  ['time', 'Adelantar una hora', 'KeyT', null],
  ['wx', 'Cambiar clima', 'KeyY', null],
  ['hud', 'Mostrar u ocultar datos', 'KeyH', 'rt'],
  ['labels', 'Nombres de lugares', 'KeyN', null],
  ['mapa', 'Mapa de la ciudad', 'KeyM', 'share'],
  ['baja', 'Subir o bajar de un auto o del avión', 'KeyU', null],
  ['foto', 'Modo foto', 'KeyO', null],
  ['rep', 'Repetición', 'KeyI', null],
  ['pause', 'Pausa', 'KeyP', 'opt'],
];
const CONT = new Set(['pu', 'pd', 'rl', 'rr', 'thp', 'thm', 'yl', 'yr', 'gun', 'look', 'brk']),
  KFIX = { Enter: 'msl', Tab: 'tgt', Escape: 'pause', Digit0: 'mute', Backspace: 'restart' },
  KB = {},
  PM = {};
const PN = {
  x: 'Cruz',
  o: 'Círculo',
  sq: 'Cuadrado',
  tr: 'Triángulo',
  l1: 'L1',
  r1: 'R1',
  l2: 'L2',
  r2: 'R2',
  l3: 'L3',
  r3: 'R3',
  up: 'Cruceta ↑',
  dn: 'Cruceta ↓',
  lf: 'Cruceta ←',
  rt: 'Cruceta →',
  share: 'Share',
  opt: 'Options',
  pad: 'Panel táctil',
};
function loadBinds() {
  ACTS.forEach(([id, , k, p]) => {
    KB[id] = SET.kb && id in SET.kb ? SET.kb[id] : k;
    PM[id] = SET.pm && id in SET.pm ? SET.pm[id] : p;
  });
  if (PM.time && PM.time === PM.wpn) PM.time = null;
  if (Object.keys(KB).some((k) => k !== 'wpn' && KB[k] === KB.wpn)) KB.wpn = null;
}
const KNM = {
  Space: 'Espacio',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift der.',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ControlLeft: 'Ctrl',
  AltLeft: 'Alt',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: 'Ñ',
  Minus: '-',
};
const keyName = (c) => (!c ? 'sin asignar' : KNM[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '));
const hint = (id) => (IN.src === 'pad' ? PN[PM[id]] || keyName(KB[id]) : keyName(KB[id]));
let cap = null; // captura en curso: {id, dev, el}
function assign(id, dev, v) {
  const M = dev === 'pad' ? PM : KB,
    ot = Object.keys(M).find((k) => k !== id && M[k] === v);
  if (ot) M[ot] = M[id];
  M[id] = v;
  SET.kb = { ...KB };
  SET.pm = { ...PM };
  saveSet();
  cap = null;
  IN.hold = true;
  IN.ev = {};
  drawBinds(id, dev);
}
function drawBinds(id, dev) {
  const L = $('ctl-l');
  L.textContent = '';
  for (const a of ACTS) {
    const r = document.createElement('div'),
      s = document.createElement('span');
    s.textContent = a[1];
    r.append(s);
    for (const d of ['kb', 'pad']) {
      const b = document.createElement('button');
      b.id = `c-${a[0]}-${d}`;
      if (d === 'pad' && ['pu', 'pd', 'rl', 'rr'].includes(a[0])) {
        b.textContent = 'Stick izq.';
        b.disabled = true;
      } else {
        b.textContent = d === 'kb' ? keyName(KB[a[0]]) : PN[PM[a[0]]] || 'sin asignar';
        b.setAttribute('aria-label', `${a[1]}: ${b.textContent}. Cambiar`);
        b.onclick = () => {
          if (cap) drawBinds();
          cap = { id: a[0], dev: d, arm: false };
          const e = $(`c-${a[0]}-${d}`);
          e.textContent = d === 'kb' ? 'Apretá una tecla' : 'Apretá un botón';
          e.classList.add('cap');
          e.focus();
        };
      }
      r.append(b);
    }
    L.append(r);
  }
  if (id) $(`c-${id}-${dev}`).focus();
}
