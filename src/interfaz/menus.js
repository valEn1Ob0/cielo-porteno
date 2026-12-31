/* --- Menus --- */
const PANELES = [
  'menu',
  'pausa',
  'fin',
  'ajustes',
  'misiones',
  'controles',
  'hangar',
  'informe',
  'creditos',
  'consola',
  'plano',
];
const show = (id) => {
  document.querySelectorAll('body > section').forEach((s) => (s.hidden = s.id !== id));
  if (id === 'pausa') $('b-rep').hidden = !recOK();
  if (id === 'fin') $('b-repf').hidden = !recOK();
  document.body.classList.toggle('vuelo', !id);
};
let backTo = 'menu';
const clearWorld = () => {
  repOff(true);
  recClear();
  DB.length = 0;
  E.forEach((e) => scene.remove(e.m.grp));
  E.length = 0;
  clearWing();
  P.wmT = 0;
  GT.forEach((o) => scene.remove(o.g));
  GT.length = 0;
  limpiarAves();
  AGUA.q.length = 0;
  ALLY.length = 0;
  clearGates();
  OBJ = null;
  endPanel.id = (endPanel.id || 0) + 1;
  if (LN.t < 0) LN.t = 0;
  if (G.chute) G.chute.visible = G.chute.asi.visible = false;
  if (P.ej && P.ej.vid) scene.remove(P.ej.vid.g);
  for (const k in G.pjs) if (G.pjs[k].vi) G.pjs[k].vi.visible = true;
  salirDeAPie();
  P.ej = P.ag = null;
  limpiarRestos();
  CINE.on = false;
  CINE.pend = null;
  LENTE.t = 0;
  CINE.cd = 0;
  ONDAS.l.length = 0;
  MS.forEach((m) => scene.remove(m.g));
  MS.length = 0;
  BO.forEach((o) => scene.remove(o.g));
  BO.length = 0;
  TK.con = false;
  TK.d = undefined;
  BL.length = 0;
  FL.length = 0;
  msgs = [];
};
const skyBack = () => {
  if (G.skyDirty) {
    G.skyDirty = false;
    setClock(SET.hora);
    setWeather(SET.clima, true);
    stepSky(0, true);
  }
};
function start(m, paso) {
  initAudio();
  const ti = paso ?? (m === 'tutorial' && TU && P.dead && TU.i < TUT.length ? TU.i : 0);
  if (m !== 'mision') MI = null;
  else {
    MI.end = false;
    MI.t = 0;
    MI.bar = null;
  }
  TU = null;
  if (!(m === 'libre' && mode === 'libre')) rebuildCity();
  mode = m;
  if (m === 'tutorial') trucosNormales();
  TR.usado = false;
  TR.sismo = TR.cae.length = 0;
  clearWorld();
  skyBack();
  score = 0;
  wave = 0;
  kills = 0;
  waveT = 3;
  P.tookOff = false;
  G.pj.grp.visible = true;
  resetPlayer();
  state = 'fly';
  show(null);
  hc.focus?.();
  if (m === 'libre') say('Vuelo libre: recorré la ciudad');
  if (MI) {
    if (MI.m.hora || MI.m.clima) G.skyDirty = true;
    setupMission();
  }
  if (m === 'tutorial') {
    /* se aprende con cielo limpio y de dia; despues vuelve el clima de siempre */
    G.skyDirty = true;
    setWeather('despejado', true);
    if (U.uNight.value > 0.25) setClock('mediodia');
    stepSky(0, true);
    if (!ti) {
      /* empieza sobre el rio, mirando a la ciudad */
      P.pos.set(wx(2450), 430, wz(560));
      const f = V3(wx(1384), 0, wz(960)).sub(P.pos).setY(0).normalize();
      lookQ(P.q, f.clone(), AXU);
      P.vel.copy(f).multiplyScalar(150);
      camS.init = false;
    }
    TU = { i: ti, s: {}, d: 0 };
    TUT[ti].init?.(TU.s);
  }
}
const again = () => (mode === 'mision' ? startMission(MI.i) : start(mode));
function setPause(v) {
  if (state === 'fly' && v && (!P.dead || AP.on || (P.ej && mode === 'libre'))) {
    state = 'pause';
    $('b-salt').hidden = !TU;
    $('b-cons').hidden = !!TU;
    $('b-recon').hidden = !DES.orig.size && !DES.n;
    show('pausa');
    $('b-seguir').focus();
  } else if (state === 'pause' && !v) {
    state = 'fly';
    show(null);
    last = performance.now();
  }
}
function toMenu() {
  state = 'menu';
  clearWorld();
  rebuildCity();
  MI = null;
  TU = null;
  mode = 'combate';
  skyBack();
  G.pj.grp.visible = true;
  P.dead = false;
  P.cam = 0;
  resetPlayer();
  preview();
  show('menu');
}
function onDead(ms = 2200) {
  const id = (onDead.id = (onDead.id || 0) + 1);
  setTimeout(() => {
    if (!P.dead || id !== onDead.id || TU) return; // el tutorial repite el paso solo
    repOff(true);
    fotoOff(true);
    $('fin-t').textContent = P.why;
    $('fin-p').textContent =
      mode === 'libre'
        ? 'El avión se perdió. ¿Otra vuelta?'
        : mode === 'tutorial'
          ? 'No pasa nada: seguís desde este mismo paso.'
          : mode === 'mision'
            ? `Misión fallida: ${MI.m.n}.`
            : `${score} puntos, ${kills} derribos, oleada ${wave}. Récord: ${best}.`;
    $('fin-m').hidden = $('b-sig').hidden = true;
    if (MI) MI.end = true;
    show('fin');
    state = 'dead';
    $('b-otra').focus();
  }, ms);
}
document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => start(b.dataset.m)));
$('b-seguir').onclick = () => setPause(false);
$('b-calle').onclick = startCalle;
$('b-mapa').onclick = () => abrirMapa('menu');
$('b-pmapa').onclick = () => abrirMapa('pause');
$('b-recon').onclick = () => {
  rebuildCity();
  setPause(false);
  say('Ciudad reconstruida', 2.5);
};
$('b-reini').onclick = again;
$('b-mis').onclick = () => {
  drawMissions();
  show('misiones');
  $('mis-l').firstChild.focus();
};
$('b-mvol').onclick = () => {
  show('menu');
  $('b-mis').focus();
};
$('b-hang').onclick = () => {
  drawHangar();
  preview();
  show('hangar');
  $('hg-' + SET.av).focus();
};
$('b-hlisto').onclick = () => {
  show('menu');
  $('b-hang').focus();
};
$('b-salt').onclick = () => {
  setPause(false);
  if (TU) {
    TU.d = 0;
    tutNext();
  }
};
document.querySelectorAll('[data-ct]').forEach(
  (b) =>
    (b.onclick = () => {
      backTo = b.dataset.ct;
      drawBinds();
      show('controles');
      const b1 = $('ctl-l').querySelector('button');
      b1.focus({ preventScroll: true });
      $('controles').scrollTop = 0;
    }),
);
$('b-clisto').onclick = () => {
  cap = null;
  show(backTo);
};
$('b-cres').onclick = () => {
  delete SET.kb;
  delete SET.pm;
  loadBinds();
  Object.assign(SET, { sp: 1, sr: 1, dz: 0.1, cur: 1.5 });
  ['sp', 'sr', 'dz', 'cur'].forEach((k) => ($('s-' + k).value = SET[k]));
  saveSet();
  drawBinds();
};
$('b-menu').onclick = $('b-menu2').onclick = toMenu;
$('b-otra').onclick = again;
document.querySelectorAll('[data-aj]').forEach(
  (b) =>
    (b.onclick = () => {
      backTo = b.dataset.aj;
      show('ajustes');
      $('s-as').focus();
      $('ajustes').scrollTop = 0;
    }),
);
$('b-full').onclick = async () => {
  try {
    document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen();
  } catch (e) {
    $('b-full').textContent = 'Pantalla completa no disponible acá';
  }
};
$('b-listo').onclick = () => show(backTo);
const bind = (id, k, num) => {
  const e = $(id);
  if (e.type === 'checkbox') {
    e.checked = SET[k];
    e.onchange = () => {
      SET[k] = e.checked;
      apply();
    };
  } else {
    e.value = SET[k];
    e.oninput = e.onchange = () => {
      SET[k] = num ? +e.value : e.value;
      apply();
    };
  }
};
let autoQ = 'media';
function apply() {
  saveSet();
  const k = SET.q === 'auto' ? autoQ : SET.q,
    nivel = QUAL[k] ? k : 'media';
  OPT.mb = SET.mb;
  ponerEstilo();
  OPT.clouds = SET.clouds;
  /* solo si cambio el nivel pedido: tocar otro ajuste no pierde lo que ya acomodo la calidad automatica */
  if (R3 && (apply.nivel !== nivel || !RT.w)) {
    apply.nivel = nivel;
    empezarCarga(nivel);
  }
}
function bindAll() {
  bind('s-q', 'q');
  bind('s-dif', 'dif', 1);
  bind('s-vol', 'vol', 1);
  bind('s-vs', 'volS', 1);
  bind('s-vm', 'volM', 1);
  bind('s-vv', 'volV', 1);
  bind('s-inv', 'inv');
  bind('s-as', 'assist');
  bind('s-sal', 'salva');
  bind('s-cin', 'cine');
  bind('s-mb', 'mb');
  bind('s-est', 'estilo');
  bind('s-voz', 'voz');
  bind('s-nub', 'clouds');
  bind('s-lab', 'labels');
  bind('s-shk', 'shake');
  bind('s-comb', 'comb');
  bind('s-fps', 'fps');
  bind('s-hudm', 'hudm');
  for (const k of ['sp', 'sr', 'dz', 'cur']) bind('s-' + k, k, 1);
  bind('s-num', 'numeral');
  const sh = $('s-hora');
  sh.value = SET.hora;
  sh.onchange = () => {
    SET.hora = sh.value;
    saveSet();
    setClock(sh.value);
  };
  const sw = $('s-clima');
  sw.value = SET.clima;
  sw.onchange = () => {
    SET.clima = sw.value;
    saveSet();
    setWeather(sw.value, state === 'menu');
    stepSky(0, true);
  };
}
function menuPad() {
  if (cap && cap.dev === 'pad') {
    const o = IN.po,
      any = o && Object.keys(PN).find((k) => o[k] > 0.6);
    if (!cap.arm) {
      if (!any) cap.arm = true;
    } else if (any) assign(cap.id, 'pad', any);
    return;
  }
  const vis = PANELES.find((k) => !$(k).hidden);
  if (!vis) return;
  if (vis === 'controles') {
    const k = $('palo').firstElementChild;
    k.style.transform = `translate(${(IN.ax || IN.kr || 0) * 36}px,${(IN.ay || IN.kp || 0) * 36}px)`;
  }
  if (vis === 'consola' && (IN.ev.back || IN.ev.pause)) {
    IN.ev = {};
    return cerrarConsola();
  }
  if (vis === 'plano') {
    const e = IN.ev,
      c = $('map-c');
    IN.ev = {};
    if (e.back || e.pause || e.mapa) return cerrarMapa();
    if (e.ok) return tocarMapa(c.clientWidth / 2, c.clientHeight / 2);
    if (e.tgt) return irAlDestino();
    return;
  }
  if (IN.ev.back) {
    if (vis === 'misiones') return $('b-mvol').click();
    if (vis === 'hangar') return $('b-hlisto').click();
    if (vis === 'controles') return $('b-clisto').click();
    if (vis === 'ajustes') return $('b-listo').click();
    if (vis === 'informe') return $('b-ivol').click();
    if (vis === 'creditos') return $('b-cvol').click();
    if (vis === 'pausa') return setPause(false);
  }
  const el = [...$(vis).querySelectorAll('button,select,input')].filter((e) => !e.disabled && !e.hidden),
    i = el.indexOf(document.activeElement);
  if (IN.ev.mu) el[(i - 1 + el.length) % el.length].focus();
  if (IN.ev.md) el[(i + 1) % el.length].focus();
  if (IN.ev.ok) {
    const e = i < 0 ? el[0] : el[i];
    if (e.tagName === 'SELECT') {
      e.selectedIndex = (e.selectedIndex + 1) % e.options.length;
      e.dispatchEvent(new Event('change'));
    } else e.click();
  }
  if (IN.ev.pause && state === 'pause') setPause(false);
}
let padTxt = '';
function padStatus() {
  let s;
  if (IN.padBlocked)
    s = 'Este visor bloquea los mandos. Descargá el archivo HTML y abrilo en Chrome o Edge para jugar con el mando.';
  else if (IN.pad)
    s =
      (/054c|dualshock|wireless controller/i.test(IN.pad.id) ? 'DualShock 4 conectado' : 'Mando conectado') +
      '. Cruz para elegir, Círculo para volver.';
  else s = 'Conectá el mando por USB o Bluetooth y apretá cualquier botón para activarlo.';
  if (s !== padTxt) {
    padTxt = s;
    document.querySelectorAll('.pad').forEach((e) => {
      e.textContent = s;
      e.classList.toggle('ok', !!IN.pad);
    });
  }
}
addEventListener('gamepadconnected', (e) => {
  say('Mando conectado');
});
/* tactil */
function initTouch() {
  if (!matchMedia('(pointer:coarse)').matches) return;
  IN.touch = { x: 0, y: 0, t: 0, gun: 0 };
  document.body.classList.add('tactil');
  const s = $('stick'),
    k = s.firstElementChild;
  let id = null;
  const mv = (e) => {
    const r = s.getBoundingClientRect(),
      x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
      y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    IN.touch.x = x;
    IN.touch.y = y;
    k.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  s.onpointerdown = (e) => {
    id = e.pointerId;
    s.setPointerCapture(id);
    mv(e);
  };
  s.onpointermove = (e) => {
    if (e.pointerId === id) mv(e);
  };
  s.onpointerup = s.onpointercancel = () => {
    id = null;
    IN.touch.x = IN.touch.y = 0;
    k.style.transform = '';
  };
  $('t-auto').onclick = () => fire('baja');
  document.querySelectorAll('#tb button').forEach((b) => {
    const a = b.dataset.a;
    b.onpointerdown = (e) => {
      e.preventDefault();
      if (a === 'gun') IN.touch.gun = 1;
      else if (a === 'up') IN.touch.t = 1;
      else if (a === 'dn') IN.touch.t = -1;
      else fire(a);
    };
    b.onpointerup =
      b.onpointercancel =
      b.onpointerleave =
        () => {
          if (a === 'gun') IN.touch.gun = 0;
          if (a === 'up' || a === 'dn') IN.touch.t = 0;
        };
  });
}
hc.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') {
    mouse.d = true;
    hc.setPointerCapture(e.pointerId);
  }
});
/* el puntero se ve solo mientras se mueve: quieto en el medio parecia otra mira */
let ratonT = 0;
hc.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
    document.body.classList.add('raton');
    clearTimeout(ratonT);
    ratonT = setTimeout(() => state === 'fly' && document.body.classList.remove('raton'), 1200);
  }
  if (mouse.d) {
    mouse.x = clamp(mouse.x + e.movementX * 0.005, -3, 3);
    mouse.y = clamp(mouse.y - e.movementY * 0.004, -1.3, 1.3);
  }
});
hc.addEventListener('pointerup', () => (mouse.d = false));
