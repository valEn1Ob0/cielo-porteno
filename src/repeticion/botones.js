/* --- Botones, teclado, mouse y dedos --- */
$('b-rep').onclick = () => repOn('pausa');
$('b-repf').onclick = () => repOn('fin');
$('b-foto').onclick = () => fotoOn('pausa');
$('r-play').onclick = repPlay;
$('r-atras').onclick = () => repSkip(-5);
$('r-adel').onclick = () => repSkip(5);
$('r-sp').onclick = () => {
  REP.sp = RSP[(RSP.indexOf(REP.sp) + RSP.length - 1) % RSP.length];
  repUI();
};
$('r-cam').onclick = () => repCamN(1);
$('r-foto').onclick = () => fotoOn('rep');
$('r-sal').onclick = () => repOff();
$('r-bar').oninput = (e) => {
  REP.play = false;
  seek(REP.a + (e.target.value / 1000) * (REP.b - REP.a));
  REP.idle = 0;
  repUI();
};
$('rep').addEventListener('pointermove', () => {
  REP.idle = 0;
});
$('rep').addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur?.(), 0));
for (const k of ['f-lente', 'f-giro', 'f-des', 'f-luz']) $(k).oninput = fotoSet;
$('f-hora').oninput = fotoHour;
$('f-filtro').onchange = $('f-marco').onchange = fotoSet;
$('f-clima').onchange = fotoWx;
$('f-disp').onclick = () => fotoSnap();
$('f-ocul').onclick = $('f-ver').onclick = fotoHide;
$('f-rein').onclick = () => fotoReset();
$('f-sal').onclick = () => fotoOff();
$('f-guardar').onclick = fotoSave;
$('f-otra').onclick = fotoClose;
$('f-comp').onclick = () => navigator.share({ files: [FO.file] }).catch(() => {});
addEventListener('keydown', (e) => {
  const c = e.code;
  if (state === 'rep') {
    const tb = e.target.tagName === 'BUTTON' && c === 'Enter',
      r = e.target.type === 'range' && c.startsWith('Arrow');
    if (tb || r || c === 'Tab') return;
    const f = {
      Space: repPlay,
      KeyK: repPlay,
      ArrowLeft: () => repSkip(-3),
      ArrowRight: () => repSkip(3),
      ArrowUp: () => repSp(1),
      ArrowDown: () => repSp(-1),
      KeyV: () => repCamN(1),
      KeyO: () => fotoOn('rep'),
      Escape: () => repOff(),
      KeyP: () => repOff(),
    }[c];
    if (f && (!e.repeat || c.startsWith('Arrow'))) {
      e.preventDefault();
      IN.ev = {};
      f();
      IN.ev = {};
    }
  } else if (state === 'foto') {
    if (!$('f-res').hidden) {
      if (c === 'Escape') {
        fotoClose();
        IN.ev = {};
      }
      return;
    }
    if (c === 'Escape') {
      IN.ev = {};
      fotoOff();
      IN.ev = {};
    } else if (c === 'KeyH') fotoHide();
    else if (
      c === 'Space' &&
      !(e.target.tagName === 'BUTTON' && e.target.id !== 'f-disp') &&
      e.target.tagName !== 'SELECT'
    ) {
      e.preventDefault();
      if (!e.repeat) fotoSnap();
    } else if (c.startsWith('Arrow') && e.target.tagName === 'BUTTON') e.preventDefault();
  }
});
addEventListener('keyup', (e) => {
  if (state === 'foto' && e.code === 'Space' && e.target.id === 'f-disp') e.preventDefault();
});
{
  const pt = new Map();
  let pd = 0;
  hc.addEventListener('pointerdown', (e) => {
    if (state === 'rep') {
      REP.idle = REP.idle > 3.2 ? 0 : REP.play ? 9 : 0;
      repUI();
      return;
    }
    if (state !== 'foto') return;
    mouse.d = false;
    pt.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      hc.setPointerCapture(e.pointerId);
    } catch (x) {}
    pd = 0;
    if ($('foto').contains(document.activeElement)) document.activeElement.blur();
  });
  hc.addEventListener('pointermove', (e) => {
    if (state === 'rep') {
      REP.idle = 0;
      return;
    }
    const q = pt.get(e.pointerId);
    if (state !== 'foto' || !q) return;
    const dx = e.clientX - q[0],
      dy = e.clientY - q[1];
    q[0] = e.clientX;
    q[1] = e.clientY;
    const k = 0.0055 * clamp(camera.fov / 50, 0.3, 1.2);
    if (pt.size === 1) {
      if (e.shiftKey || e.buttons & 6) {
        const s = FO.d * 0.0016;
        FO.tg.x -= Math.cos(FO.yaw) * dx * s;
        FO.tg.z += Math.sin(FO.yaw) * dx * s;
        FO.tg.y += dy * s;
      } else {
        FO.yaw -= dx * k;
        FO.pit += dy * k;
      }
    } else {
      const [a, b] = [...pt.values()],
        l = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pd) FO.d *= pd / Math.max(l, 1);
      pd = l;
      const s = FO.d * 0.0008;
      FO.tg.x -= Math.cos(FO.yaw) * dx * s;
      FO.tg.z += Math.sin(FO.yaw) * dx * s;
      FO.tg.y += dy * s;
    }
  });
  for (const k of ['pointerup', 'pointercancel'])
    hc.addEventListener(k, (e) => {
      pt.delete(e.pointerId);
      pd = 0;
    });
  hc.addEventListener(
    'wheel',
    (e) => {
      if (state === 'foto') {
        e.preventDefault();
        FO.d *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0011);
      }
    },
    { passive: false },
  );
  hc.addEventListener('contextmenu', (e) => {
    if (state === 'foto') e.preventDefault();
  });
  addEventListener('resize', () => {
    if (FO.on && !SNAP) fotoFrame();
  });
}
