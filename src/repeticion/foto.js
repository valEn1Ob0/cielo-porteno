/* --- Modo foto: camara alrededor de un punto, lente, luz, filtros y guardado --- */
const FO = { on: false, tg: V3(), yaw: 0, pit: 0.15, d: 22, dof: 0 },
  FILT = {
    natural: [1, 1, 0, 0, 0, 0],
    cine: [0.92, 1.14, 0.55, 0.02, 0.18, 0.012],
    calido: [1.05, 1.02, -0.75, 0.05, 0.12, 0.01],
    antiguo: [0.62, 0.9, -0.95, 0.11, 0.35, 0.05],
    byn: [0, 1.22, 0, 0.015, 0.3, 0.035],
    dramatico: [0.72, 1.38, 0.12, 0, 0.55, 0.015],
    vivo: [1.32, 1.08, 0, 0, 0.08, 0],
    frio: [0.86, 1.06, 2, 0.02, 0.15, 0.006], // el 2 pide el tinte frio,
  },
  FRM = { full: 0, cine: 2.39, ancho: 16 / 9, cuadro: 1, vertical: 0.8, historia: 9 / 16 };
/* estilo de color durante el vuelo: los mismos filtros del modo foto, sin tocar la luz ni agregar tanto grano */
function ponerEstilo() {
  if (FO.on) return;
  const f = FILT[SET.estilo] || FILT.natural,
    u = matOut.uniforms;
  u.uFo.value.set(f[0], f[1], f[2], f[3]);
  u.uFv.value.set(f[4] * 0.7, f[5] * 0.5, TR.luz, f === FILT.natural && TR.luz === 1 ? 0 : 1);
}
const fv = (id) => ($(id).type === 'range' ? +$(id).value : $(id).value);
function fotoOn(from) {
  if (FO.on || (from !== 'rep' && state !== 'pause')) return;
  FO.from = from;
  FO.back = state;
  FO.clk = { ...CLK };
  FO.wx = { ...WX };
  FO.ch = false;
  FO.cam = { p: camera.position.clone(), q: camera.quaternion.clone(), u: camera.up.clone(), f: camera.fov };
  FO.pc = P.cam;
  FO.vis = G.pj.grp.visible;
  FO.mb = OPT.mb;
  const c = REP.on ? REP.fp : P.pos;
  if (!P.dead) G.pj.grp.visible = true;
  P.cam = 0;
  camera.near = 1.5;
  FO.tg.copy(c);
  FO.c0 = c.clone();
  if (from === 'rep') {
    _ra.copy(camera.position).sub(c);
    FO.d = clamp(_ra.length(), 6, 600);
    FO.yaw = Math.atan2(_ra.x, _ra.z);
    FO.pit = Math.asin(clamp(_ra.y / Math.max(_ra.length(), 1), -0.99, 0.99));
    camera.getWorldDirection(_rb);
    FO.tg.copy(camera.position).addScaledVector(_rb, FO.d);
    FO.f0 = Math.round(camera.fov);
    _ra.copy(_rb).negate();
    FO.yaw = Math.atan2(_ra.x, _ra.z);
    FO.pit = Math.asin(clamp(_ra.y, -0.99, 0.99));
  } else {
    f_.copy(AXF).applyQuaternion(P.q);
    FO.yaw = Math.atan2(f_.x, f_.z) + 0.7;
    FO.pit = 0.12;
    FO.d = 24;
    FO.f0 = 45;
  }
  FO.on = true;
  state = 'foto';
  FO.y0 = FO.yaw;
  FO.p0 = FO.pit;
  FO.d0 = FO.d;
  FO.t0 = FO.tg.clone();
  FO.v0 = FO.f0;
  fotoReset(true);
  show('foto');
  $('foto').classList.remove('oculto');
  $('f-disp').focus({ preventScroll: true });
  IN.ev = {};
  pe0 = {};
  havePrev = false;
  G.rst = 1;
}
function fotoReset(ini) {
  FO.yaw = FO.y0;
  FO.pit = FO.p0;
  FO.d = FO.d0;
  FO.tg.copy(FO.t0);
  $('f-lente').value = FO.v0;
  $('f-giro').value = 0;
  $('f-des').value = 0;
  $('f-luz').value = 0;
  $('f-filtro').value = SET.estilo;
  $('f-marco').value = 'full';
  const d = baDate(simNow());
  if (!ini) {
    Object.assign(CLK, FO.clk);
    Object.assign(WX, FO.wx);
    stepSky(0, true);
  }
  $('f-hora').value = d.getUTCHours() + d.getUTCMinutes() / 60;
  $('f-clima').value = '';
  FO.ch = false;
  fotoSet();
}
function fotoSet() {
  FO.dof = fv('f-des') / 100;
  const f = FILT[fv('f-filtro')],
    u = matOut.uniforms;
  u.uFo.value.set(f[0], f[1], f[2], f[3]);
  u.uFv.value.set(f[4], f[5], Math.pow(2, fv('f-luz') / 10), 1);
  const v = fv('f-lente');
  if (camera.fov !== v) {
    camera.fov = v;
    camera.updateProjectionMatrix();
  }
  const h = fv('f-hora') % 24;
  $('f-hv').textContent = `${d2(Math.floor(h))}:${d2(Math.round((h % 1) * 60) % 60)}`;
  $('f-lv').textContent = `${Math.round(12 / Math.tan(((v / 2) * Math.PI) / 180))} mm`;
  fotoFrame();
}
function frameBox(W, H) {
  const r = FRM[fv('f-marco')];
  if (!r) return [0, 0, W, H];
  let w = W,
    h = W / r;
  if (h > H) {
    h = H;
    w = H * r;
  }
  return [Math.round((W - w) / 2), Math.round((H - h) / 2), Math.round(w), Math.round(h)];
}
function fotoFrame() {
  const [x, y, w, h] = frameBox(innerWidth, innerHeight),
    s = $('f-mk').style;
  s.left = x + 'px';
  s.top = y + 'px';
  s.width = w + 'px';
  s.height = h + 'px';
}
function fotoHour() {
  const v = fv('f-hora') % 24,
    d = baDate(simNow()),
    day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 10800000;
  CLK.mode = 'ajustada';
  CLK.rate = 0;
  CLK.base = day + v * 3600000;
  stepSky(0, true);
  fotoSet();
}
function fotoWx() {
  const v = fv('f-clima');
  if (v) setWeather(v, true);
  else Object.assign(WX, FO.wx);
  stepSky(0, true);
  G.rst = 1;
}
function fotoOff(quiet) {
  if (!FO.on) return;
  FO.on = false;
  FO.dof = 0;
  ponerEstilo();
  const r = CLK.rate === 0;
  Object.assign(CLK, FO.clk);
  if (r || FO.wx.cov !== WX.cov || FO.wx.st !== WX.st || FO.wx.mi !== WX.mi) {
    Object.assign(WX, FO.wx);
    stepSky(0, true);
  }
  P.cam = FO.pc;
  G.pj.grp.visible = FO.vis;
  camera.position.copy(FO.cam.p);
  camera.quaternion.copy(FO.cam.q);
  camera.up.copy(FO.cam.u);
  camera.fov = FO.cam.f;
  camera.updateProjectionMatrix();
  havePrev = false;
  G.rst = 1;
  G.exRst = 1;
  state = FO.back;
  IN.ev = {};
  pe0 = {};
  fotoClose();
  if (!quiet) {
    if (REP.on) {
      REP.play = false;
      REP.idle = 0;
      show('rep');
      repUI();
      $('r-play').focus();
    } else {
      show('pausa');
      $('b-foto').focus();
    }
  }
}
function fotoCam() {
  FO.pit = clamp(FO.pit, -1.35, 1.45);
  FO.d = clamp(FO.d, 5, 900);
  const c = Math.cos(FO.pit);
  camera.position.set(
    FO.tg.x + Math.sin(FO.yaw) * c * FO.d,
    FO.tg.y + Math.sin(FO.pit) * FO.d,
    FO.tg.z + Math.cos(FO.yaw) * c * FO.d,
  );
  const y0 = camera.position.y;
  clr(camera.position);
  if (camera.position.y - y0 > 40) camera.position.y = Math.max(y0, pisoCam(camera.position.x, camera.position.z, 2.2));
  camera.up.copy(AXU);
  camera.lookAt(FO.tg);
  q1.setFromAxisAngle(AXF, (fv('f-giro') * Math.PI) / 180);
  camera.quaternion.multiply(q1);
}
function stepFoto(dt) {
  const K = IN.keys,
    o = IN.po,
    pe = padEdge(o),
    A = document.activeElement,
    typing = A && (A.tagName === 'SELECT' || A.type === 'range');
  if (!$('f-res').hidden) {
    if (pe.x) A.click?.();
    if (pe.o) fotoClose();
    if (pe.lf || pe.rt || pe.up || pe.dn) {
      const L = [...$('f-res').querySelectorAll('button')].filter((b) => !b.hidden),
        i = L.indexOf(A);
      L[(i + (pe.lf || pe.up ? -1 : 1) + L.length) % L.length].focus();
    }
    IN.ev = {};
    return;
  }
  let mx = 0,
    mz = 0,
    my = 0,
    ry = 0,
    rp = 0,
    zd = 0;
  if (!typing) {
    mx += (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
    mz += (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
    ry += (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    rp += (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0);
    my += (K.KeyE ? 1 : 0) - (K.KeyQ ? 1 : 0);
    zd += (K.KeyX ? 1 : 0) - (K.KeyZ ? 1 : 0);
  }
  if (o) {
    mx += dzf(o.lx);
    mz -= dzf(o.ly);
    ry += dzf(o.rx);
    rp -= dzf(o.ry);
    my += (o.r1 > 0.5 ? 1 : 0) - (o.l1 > 0.5 ? 1 : 0);
    zd += (o.l2 > 0.08 ? o.l2 : 0) - (o.r2 > 0.08 ? o.r2 : 0);
  }
  const s = dt * (6 + FO.d * 0.7) * (K.ShiftLeft ? 3 : 1),
    y = FO.yaw;
  FO.yaw += ry * dt * 1.4;
  FO.pit += rp * dt * 1.1;
  FO.d *= Math.exp(zd * dt * 1.5);
  FO.tg.x += (-Math.sin(y) * mz + Math.cos(y) * mx) * s;
  FO.tg.z += (-Math.cos(y) * mz - Math.sin(y) * mx) * s;
  FO.tg.y = clamp(FO.tg.y + my * s, 1, 9000);
  _ra.copy(FO.tg).sub(FO.c0);
  if (_ra.length() > 2500) FO.tg.copy(FO.c0).addScaledVector(_ra.normalize(), 2500);
  if (o) {
    const L = [...$('f-panel').querySelectorAll('input,select,button')].filter((e) => !e.hidden),
      i = L.indexOf(A);
    if (pe.up || pe.dn) L[(i + (pe.up ? -1 : 1) + L.length) % L.length].focus();
    if ((pe.lf || pe.rt) && i >= 0) {
      const e = L[i],
        q = pe.rt ? 1 : -1;
      if (e.type === 'range') {
        e.value = +e.value + ((+e.max - +e.min) / 24) * q;
        e.dispatchEvent(new Event('input'));
      } else if (e.tagName === 'SELECT') {
        e.selectedIndex = (e.selectedIndex + q + e.options.length) % e.options.length;
        e.dispatchEvent(new Event('change'));
      }
    }
    if (pe.x) {
      if (A && A.tagName === 'BUTTON' && A.id !== 'f-disp' && $('f-panel').contains(A)) A.click();
      else fotoSnap();
    }
    if (pe.o) return fotoOff();
    if (pe.tr) fotoHide();
    if (pe.sq) {
      const e = $('f-filtro');
      e.selectedIndex = (e.selectedIndex + 1) % e.options.length;
      fotoSet();
    }
  }
  fotoCam();
  IN.ev = {};
  stepAudio();
}
const fotoHide = () => $('foto').classList.toggle('oculto');
/* revela en alta resolucion: junta varios cuadros quietos para que quede limpia */
let SNAP = 0;
async function fotoSnap() {
  if (FO.busy || !FO.on) return;
  FO.busy = true;
  const F = $('f-disp');
  F.textContent = 'Revelando la foto…';
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  const mv = OPT.mb,
    ds = dynS;
  try {
    const cap_ =
        { baja: 1920, media: 2560, alta: 3840, ultra: 3840 }[Object.keys(QUAL).find((k) => QUAL[k] === Q)] || 2560,
      W = Math.max(cap_, 0),
      long = Math.max(innerWidth, innerHeight);
    SNAP = clamp(Math.min(W, R3.capabilities.maxTextureSize) / long, 0.5, 6);
    OPT.mb = false;
    if (window.__snap) SNAP = window.__snap;
    resize();
    havePrev = false;
    G.rst = 1;
    fotoCam();
    for (let i = 0; i < 14; i++) renderFrame(1 / 60, 0.5);
    const c = R3.domElement,
      [x, y, w, h] = frameBox(c.width, c.height),
      o = document.createElement('canvas');
    o.width = w;
    o.height = h;
    o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h);
    const b = await new Promise((r) => o.toBlob(r, 'image/jpeg', 0.94));
    if (!b) throw new Error('sin imagen');
    const d = baDate(Date.now());
    FO.blob = b;
    FO.name = `Cielo Porteno ${d.getUTCFullYear()}-${d2(d.getUTCMonth() + 1)}-${d2(d.getUTCDate())} ${d2(d.getUTCHours())}.${d2(d.getUTCMinutes())}.${d2(d.getUTCSeconds())}.jpg`;
    if (FO.url) URL.revokeObjectURL(FO.url);
    FO.url = URL.createObjectURL(b);
    const im = $('f-img');
    im.src = FO.url;
    $('f-txt').textContent = `${w} × ${h} píxeles`;
    const fl = new File([b], FO.name, { type: 'image/jpeg' });
    let sh = false;
    try {
      sh = !!(navigator.canShare && navigator.canShare({ files: [fl] })) && matchMedia('(pointer:coarse)').matches;
    } catch (e) {}
    $('f-comp').hidden = !sh;
    FO.file = fl;
    $('f-res').hidden = false;
    $('f-av').textContent = '';
    if (AU.on) sfx('clic', 0.8, { r: 0.8 });
    $('f-guardar').focus();
  } catch (e) {
    console.warn(e);
    $('f-av').textContent = 'No se pudo sacar la foto. Probá con una calidad gráfica más baja.';
  }
  SNAP = 0;
  OPT.mb = mv;
  dynS = ds;
  resize();
  havePrev = false;
  G.rst = 1;
  last = performance.now();
  F.textContent = 'Sacar foto';
  FO.busy = false;
}
const fotoClose = () => {
  $('f-res').hidden = true;
  if (FO.on) $('f-disp').focus({ preventScroll: true });
};
let DLP = null;
if (window.claude && window.claude.use) {
  try {
    window.claude.use('downloads').then(
      (d) => (DLP = d),
      () => {},
    );
  } catch (e) {}
}
async function fotoSave() {
  const m = (t) => ($('f-txt').textContent = t);
  if (DLP) {
    try {
      await DLP.save({ filename: FO.name, data: FO.blob });
      m('Foto guardada');
    } catch (e) {
      const c = e && e.code;
      m(
        c === 'declined'
          ? 'No se guardó la foto'
          : c === 'rate_limited'
            ? 'Esperá un momento y probá de nuevo'
            : 'Acá no se puede guardar directo. Hacé clic derecho en la foto, o mantenela apretada, para guardarla.',
      );
    }
    return;
  }
  const a = document.createElement('a');
  a.href = FO.url;
  a.download = FO.name;
  document.body.append(a);
  a.click();
  a.remove();
  m('Si no se descargó, hacé clic derecho en la foto, o mantenela apretada, para guardarla.');
}
