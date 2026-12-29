/* --- Medicion de rendimiento ---
   Dibuja la misma vista con cada calidad y apagando un efecto por vez, y espera a que la placa termine cada cuadro.
   Asi el informe dice que parte pesa en esa computadora, en vez de adivinar. */
const MED = { on: false, txt: [] };
const sinPlaca = () => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nombreGPU());
const cuadroLibre = () => new Promise((r) => requestAnimationFrame(r));
const medio = (a) => a.sort((x, y) => x - y)[a.length >> 1];
async function medirVista() {
  const gl = R3.getContext(),
    px = new Uint8Array(4),
    leer = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
    total = [],
    cpu = [],
    t0 = performance.now();
  for (let i = 0; i < 11; i++) {
    await cuadroLibre();
    leer();
    const t = performance.now();
    renderFrame(1 / 60, 34);
    const m = performance.now();
    leer();
    if (i < 3) continue; // los primeros crean memoria y no valen
    total.push(performance.now() - t);
    cpu.push(m - t);
    if (performance.now() - t0 > 2500) break;
  }
  return total.length ? [medio(total), medio(cpu)] : [performance.now() - t0, 0];
}
async function medirRendimiento(avance) {
  if (MED.on) return;
  MED.on = true;
  const n2 = (v) => v.toFixed(1).replace('.', ','),
    q0 = Q,
    d0 = dynS,
    nubes0 = OPT.clouds,
    bloom0 = OPT.bloom,
    p0 = camera.position.clone(),
    r0 = camera.quaternion.clone(),
    nivel = CARGA.nivel;
  try {
    /* ritmo de la pantalla sin dibujar nada: si ya es bajo, el freno esta en el navegador o en el ahorro de energia */
    const h = [];
    let a = await cuadroLibre();
    for (let i = 0; i < 40; i++) {
      const b = await cuadroLibre();
      h.push(b - a);
      a = b;
    }
    const usar = (q) => {
      Q = q;
      dynS = 1;
      RT.q = null;
      resize();
      G.rst = G.trst = 1;
    };
    camera.position.set(wx(1700), 60, wz(1000)); // sobre el dique, con agua, torres y arboles
    camera.up.copy(AXU);
    camera.lookAt(wx(1560), 30, wz(960));
    aimShadow(camera.position.x, 60, camera.position.z, -1, 0);
    MED.txt = [
      `Medición a ${innerWidth} × ${innerHeight}, pantalla a ${Math.round(1000 / medio(h))} Hz, ms por cuadro:`,
    ];
    const L = [];
    let cpu = 0;
    for (const [i, k] of TIER.entries()) {
      avance(i / 11);
      usar(QUAL[k]);
      const [t, c] = await medirVista();
      L.push(`${k} ${n2(t)}`);
      if (k === nivel) cpu = c;
    }
    MED.txt.push('  ' + L.reverse().join(' · '), `  procesador, en ${nivel}: ${n2(cpu)}`);
    const B = QUAL.ultra,
      R = [];
    usar(B);
    const [base] = await medirVista();
    const casos = [
      ['nubes', () => (OPT.clouds = false)],
      ['niebla', () => usar({ ...B, fog: 0 })],
      ['reflejo', () => usar({ ...B, esp: 0 })],
      ['penumbra', () => usar({ ...B, pen: 0 })],
      ['oclusión', () => usar({ ...B, ao: 0 })],
      ['resplandor', () => (OPT.bloom = false)],
      ['resolución', () => usar({ ...B, s: 0.7 })],
    ];
    for (const [i, [n, f]] of casos.entries()) {
      avance((i + 4) / 11);
      f();
      R.push(`${n} ${n2(Math.max(0, base - (await medirVista())[0]))}`);
      OPT.clouds = nubes0;
      OPT.bloom = bloom0;
      usar(B);
    }
    MED.txt.push('  lo que pesa cada efecto en ultra: ' + R.join(' · '));
  } finally {
    OPT.clouds = nubes0;
    OPT.bloom = bloom0;
    Q = q0;
    dynS = d0;
    RT.q = null;
    resize();
    camera.position.copy(p0);
    camera.quaternion.copy(r0);
    havePrev = false;
    G.rst = G.exRst = G.trst = 1;
    last = performance.now();
    MED.on = false;
  }
}
