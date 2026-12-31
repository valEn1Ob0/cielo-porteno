/* --- Arranque --- */
/* mide unos cuadros reales sobre el centro y elige el nivel */
function bench() {
  const gl = R3.getContext(),
    px = new Uint8Array(4),
    one = () => {
      renderFrame(1 / 60, 34);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
  const keep = camera.position.clone();
  sobreElCentro();
  const med = (k) => {
    Q = QUAL[k];
    dynS = 1;
    resize();
    one();
    const t0 = performance.now();
    one();
    if (performance.now() - t0 > 220) return 999;
    const A = [];
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      one();
      A.push(performance.now() - t);
    }
    return A.sort((a, b) => a - b)[2];
  };
  const m = med('media');
  let r = 'media';
  if (m > 24) r = 'baja';
  else if (m < 9) {
    const a = med('alta');
    r = a < 7 ? 'ultra' : a < 14 ? 'alta' : 'media';
  }
  autoQ = apply.nivel = r;
  empezarCarga(r);
  bench.ms = m;
  camera.position.copy(keep);
  havePrev = false;
  return r;
}
const pausa_ = () => new Promise((r) => setTimeout(r, 0));
async function paso(t, p) {
  $('c-t').textContent = t;
  $('c-b').style.width = p + '%';
  await pausa_();
  await pausa_();
}
async function boot() {
  const t0 = performance.now();
  try {
    await paso('Trazando la costa del Río de la Plata', 6);
    /* los carteles y la cabina se pintan con estas letras: tienen que estar antes */
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)));
    const M = JSON.parse($('mapa').textContent);
    buildSDF(M);
    await paso('Levantando manzanas y edificios', 18);
    buildCity(M);
    await paso('Encendiendo la atmósfera', 34);
    initGfx($('gl'));
    Q = QUAL[SET.q] || QUAL.alta;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches && !localStorage.getItem('cieloporteno')) {
      SET.mb = SET.shake = false;
    }
    U.uN3.value = makeNoise3(96);
    {
      const n = SDF_N,
        a = new Uint16Array(n * n);
      for (let i = 0; i < n * n; i++) a[i] = THREE.DataUtils.toHalfFloat(clamp(sdf[i], -5000, 5000));
      const t = new THREE.DataTexture(a, n, n, THREE.RedFormat, THREE.HalfFloatType);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      U.uSdf.value = t;
    }
    {
      const n = 512,
        c = document.createElement('canvas');
      c.width = c.height = n;
      const g = c.getContext('2d'),
        k = n / SDF_L;
      g.fillStyle = '#000';
      g.fillRect(0, 0, n, n);
      g.fillStyle = '#ff0';
      g.strokeStyle = '#f00';
      g.beginPath();
      for (let i = 0; i < CITY.cap.length; i += 2)
        g.lineTo((CITY.cap[i] + SDF_L / 2) * k, (CITY.cap[i + 1] + SDF_L / 2) * k);
      g.closePath();
      g.fill();
      g.lineJoin = 'round';
      g.lineWidth = 4980 * k;
      g.stroke();
      g.fill();
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      G.capTex = t;
    }
    await paso('Pintando texturas PBR', 48);
    makeJetTex();
    const [fa, fn] = texArray(256, [0, 1, 2, 3, 4, 5, 6, 7], facadePx, 3.2);
    await paso('Pintando texturas PBR', 58);
    const [ga, gn] = texArray(256, [0, 1, 2, 3, 4], groundPx, 2.2);
    G.ga = ga;
    await cargarVehiculos();
    await paso('Construyendo la ciudad', 68);
    makeGround(ga, gn);
    makeBlocks(ga, gn);
    makeBuildings(fa, fn, ga);
    makeTrees();
    makeWater();
    initEspuma();
    await paso('Ubicando el Obelisco en su lugar', 80);
    makeLandmarks();
    makeRunway();
    makeHighways();
    makeWalls(M);
    makeTraffic(M);
    makeMarks(M);
    makeCupolas();
    makeCrossings();
    initDestr();
    initBloques();
    initCascotes();
    initCrateres();
    initArboles();
    initAutos();
    initAutopistas();
    await paso('Sacando los aviones del hangar', 88);
    for (const n of ['f14', 'f16', 'cab14', 'cab16', 'mig', 'mirage']) await cargarAvion(n);
    await paso('Cargando combustible', 91);
    buildMapImg();
    initBarrios();
    initMapa();
    G.pj = buildPlayerJet();
    scene.add(G.pj.grp);
    G.pjs = { f14: G.pj, f16: buildF16() };
    G.pjs.f16.grp.visible = false;
    scene.add(G.pjs.f16.grp);
    initWeapons();
    if (FX.on) initFX();
    const warm = buildBandit();
    buildVapor();
    buildDebris();
    buildCockpit();
    buildCarrier();
    buildShips();
    buildLiner();
    buildAves();
    buildSorpresas();
    G.chute = buildChute();
    buildStorm();
    warm.grp.userData.prueba = true;
    warm.grp.position.set(0, -500, 0);
    scene.add(warm.grp);
    /* un choque de prueba, lejos: deja listos el programa de la placa y el codigo para que el primero no trabe */
    for (const k of ['f14', 'f16', 'f14'])
      romperAvion(G.pjs[k], { p: V3(0, -500, 0), q: new THREE.Quaternion(), v: V3(0, -90, -90), w: V3(), n: AXU.clone(), fina: true }); // prettier-ignore
    loadBinds();
    bindAll();
    iniciarConsola();
    apply();
    if (!SET.tut) {
      $('b-tut').className = 'go';
      $('b-mis').className = '';
    }
    setWeather(SET.clima, true);
    setClock(SET.hora);
    initTouch();
    sizeHud();
    resetPlayer();
    addEventListener('resize', () => {
      resize();
      sizeHud();
    });
    U.uCam.value.copy(P.pos);
    await paso('Listo para despegar', 97);
    camera.position.copy(P.pos);
    RITMO.ciudad = performance.now() - t0;
    await prepararGPU((k) => {
      $('c-t').textContent = `Preparando tu placa de video, ${Math.round(k * 100)}%`;
    });
    RITMO.efectos = performance.now() - t0 - RITMO.ciudad;
    scene.remove(warm.grp);
    limpiarRestos();
    if (SET.q === 'auto' && !window.__test) {
      await paso('Midiendo tu placa de video', 99);
      try {
        bench();
      } catch (e) {
        console.warn(e);
      }
      apply();
    }
    {
      const o = $('s-q').options[0];
      o.textContent = `Automática (${autoQ})`;
    }
    if (window.__test) {
      window.__ready = 1;
      show(null);
      return;
    }
    last = performance.now();
    preview();
    SND.pre();
    for (const k of ['pointerdown', 'keydown'])
      addEventListener(
        k,
        () => {
          if (!AU.on) initAudio();
          else if (AU.c.state !== 'running') AU.c.resume();
        },
        { capture: true },
      );
    show('menu');
    prepararChapas();
    RITMO.carga = performance.now();
    if (sinPlaca() && !window.__snap)
      avisar(
        'Tu navegador está dibujando sin la placa de video y por eso va a ir lento. Activá la aceleración por hardware en su configuración y volvé a abrirlo.',
        25,
      );
    $(SET.tut ? 'b-mis' : 'b-tut').focus();
    requestAnimationFrame(tick);
  } catch (e) {
    anotarError('arranque', e);
    $('err-t').textContent =
      e.message === 'webgl2' || /WebGL/i.test(e.message)
        ? 'Tu navegador no tiene WebGL 2 activo. Probá con Chrome, Edge o Firefox actualizados y la aceleración por hardware encendida.'
        : 'Algo falló al preparar la escena: ' + e.message;
    show('error');
    window.__err = e.stack;
  }
}
boot();
