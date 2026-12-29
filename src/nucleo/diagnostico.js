/* ===== Diagnostico: registro de errores, informe para copiar y recuperacion de la placa de video =====
   Nada de esto sale de la computadora del jugador: el informe se muestra y se copia a mano. */
const VERSION = '__VERSION__',
  FECHA = '__FECHA__';
const DIAG = { err: [], racha: 0, roto: false, gpu: false, gpuN: 0, aviso: 0, desde: Date.now() };
const DIAG_KEY = 'cieloporteno_errores';
try {
  DIAG.previos = JSON.parse(localStorage.getItem(DIAG_KEY) || '[]').slice(-5);
} catch (e) {
  DIAG.previos = [];
}

function anotarError(donde, e) {
  const msg = String((e && e.message) || e || 'error sin detalle').slice(0, 300);
  if (/^Script error\.?$|ResizeObserver loop/.test(msg)) return null; // de extensiones u otros sitios: no aporta nada
  const pila = String((e && e.stack) || '')
    .split('\n')
    .filter((l) => /at |@/.test(l))
    .slice(0, 5)
    .map((l) => l.trim().replace(/(blob|https?|file):\S*\//g, ''));
  const ya = DIAG.err.find((q) => q.msg === msg && q.donde === donde);
  if (ya) {
    ya.n++;
    return ya;
  }
  const r = { donde, msg, pila, n: 1, t: Math.round((Date.now() - DIAG.desde) / 1000), v: VERSION };
  DIAG.err.push(r);
  if (DIAG.err.length > 20) DIAG.err.shift();
  try {
    localStorage.setItem(DIAG_KEY, JSON.stringify([...DIAG.previos, ...DIAG.err].slice(-10)));
  } catch (x) {
    /* sin almacenamiento local el registro vive solo en memoria */
  }
  console.error(`[${donde}]`, e);
  if (Date.now() - DIAG.aviso > 60000) {
    DIAG.aviso = Date.now();
    avisar('Algo falló, pero el juego sigue. Si querés avisarnos, abrí Ajustes y copiá el informe.');
  }
  return r;
}
addEventListener('error', (e) => anotarError('página', e.error || e.message));
addEventListener('unhandledrejection', (e) => anotarError('promesa', e.reason));

/* cartel corto que se va solo */
function avisar(texto, seg = 8) {
  const a = document.getElementById('aviso');
  if (!a) return;
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(avisar.id);
  avisar.id = setTimeout(() => (a.hidden = true), seg * 1000);
}

/* corre una parte del cuadro; si falla muchas veces seguidas frena el juego en vez de mostrar una pantalla rota */
const RACHA_MAX = 40;
function protegido(donde, fn) {
  try {
    fn();
    return true;
  } catch (e) {
    anotarError(donde, e);
    DIAG.fallo = true;
    return false;
  }
}
function finCuadro() {
  DIAG.racha = DIAG.fallo ? DIAG.racha + 1 : 0;
  DIAG.fallo = false;
  if (DIAG.racha < RACHA_MAX || DIAG.roto) return;
  DIAG.roto = true;
  $('roto-t').textContent = 'El juego dejó de responder bien y lo frenamos. Tus medallas y ajustes están guardados.';
  show('roto');
  $('b-rcarga').focus();
}

function nombreGPU() {
  try {
    const gl = R3.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch (e) {
    return 'desconocida';
  }
}
function informe() {
  const L = [],
    q = typeof Q === 'object' && Object.keys(QUAL).find((k) => QUAL[k] === Q);
  L.push(`Cielo Porteño ${VERSION} (${FECHA})`);
  L.push(`Navegador: ${navigator.userAgent}`);
  L.push(`Placa de video: ${nombreGPU()}`);
  L.push(`Pantalla: ${innerWidth} × ${innerHeight}, densidad ${devicePixelRatio || 1}`);
  L.push(
    `Calidad: ${SET.q} (${q}), resolución ${Math.round(dynS * 100)}%, ${CARGA.n} ${CARGA.n === 1 ? 'cambio' : 'cambios'} de la calidad automática`,
  );
  L.push(...textoRitmo(), ...MED.txt);
  if (sinPlaca()) L.push('Atención: se está dibujando sin la placa de video');
  L.push(`Prueba inicial: ${bench.ms ? bench.ms.toFixed(1) + ' ms por cuadro' : 'no se midió'}`);
  L.push(`Mando: ${IN.pad ? IN.pad.id : IN.padBlocked ? 'bloqueado por el visor' : 'ninguno'}`);
  L.push(`Sonido: ${AU.on ? AU.c.state : 'apagado'}`);
  L.push(`Último vuelo: ${mode}${MI ? ' ' + MI.m.id : ''}, ${P.av || SET.av}, ${SET.lo}`);
  if (DIAG.gpuN) L.push(`Reinicios de la placa de video: ${DIAG.gpuN}`);
  L.push('', DIAG.err.length ? 'Errores de esta sesión:' : 'Sin errores en esta sesión.');
  const pon = (e) => {
    L.push(`- [${e.donde}] ${e.msg} (${e.n} ${e.n === 1 ? 'vez' : 'veces'}, a los ${e.t} s)`);
    for (const p of e.pila) L.push(`    ${p}`);
  };
  DIAG.err.forEach(pon);
  if (DIAG.previos.length) {
    L.push('', 'De sesiones anteriores:');
    DIAG.previos.forEach(pon);
  }
  return L.join('\n');
}
async function copiarInforme() {
  const t = $('inf-t'),
    e = $('inf-e');
  try {
    await navigator.clipboard.writeText(t.value);
    e.textContent = 'Copiado. Ya lo podés pegar en un mensaje.';
  } catch (x) {
    t.focus();
    t.select();
    e.textContent = 'Seleccionamos el texto: copialo con Ctrl+C o manteniéndolo apretado.';
  }
}

/* --- La placa de video se puede reiniciar sola (otra pestaña, suspension, controlador). Se rehace lo que vivia en ella --- */
let gpuPlazo = 0;
function vigilarGPU(canvas) {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    DIAG.gpu = true;
    DIAG.gpuN++;
    if (state === 'rep' || state === 'foto') (repOff(true), fotoOff(true));
    if (state === 'fly') setPause(true);
    DIAG.vuelta = PANELES.find((k) => !$(k).hidden);
    $('gpu-t').textContent = 'La placa de video se reinició. Estamos recuperando la imagen.';
    $('b-gcarga').hidden = true;
    show('gpu');
    clearTimeout(gpuPlazo);
    gpuPlazo = setTimeout(() => {
      $('gpu-t').textContent =
        'La placa de video no volvió. Recargá la página para seguir: tus medallas y ajustes están guardados.';
      $('b-gcarga').hidden = false;
      $('b-gcarga').focus();
    }, 9000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(gpuPlazo);
    try {
      recuperarGPU();
      DIAG.gpu = false;
      last = performance.now();
      if (state === 'pause') (show('pausa'), $('b-seguir').focus());
      else show(DIAG.vuelta || (state === 'menu' ? 'menu' : 'fin'));
      avisar('Imagen recuperada. Bajamos un escalón la calidad para que no vuelva a pasar.');
    } catch (e) {
      anotarError('recuperación', e);
      $('gpu-t').textContent =
        'No pudimos recuperar la imagen. Recargá la página: tus medallas y ajustes están guardados.';
      $('b-gcarga').hidden = false;
    }
  });
}
function recuperarGPU() {
  R3.getContext().getExtension('EXT_color_buffer_float');
  R3.getContext().getExtension('OES_texture_float_linear');
  U.uN3.value.dispose();
  U.uN3.value = makeNoise3(96);
  pmrem = new THREE.PMREMGenerator(R3);
  const i = TIER.findIndex((k) => QUAL[k] === Q);
  RT.w = 0;
  empezarCarga(TIER[Math.min(TIER.length - 1, i + 1)]);
  fxClear();
  stepSky(0, true);
  if (SKY.wb) bakeShadows(true);
  havePrev = false;
  G.rst = G.exRst = G.trst = 1;
}
