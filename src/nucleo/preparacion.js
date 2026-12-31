/* --- Preparar la placa de video durante la carga ---
   Cada efecto es un programa que el navegador traduce para la placa la primera vez que se usa, y eso frena la imagen.
   Aca se piden todos juntos, se espera a que esten listos sin trabar la pagina y se dibuja un cuadro de prueba. */

/* hace el recorrido de un cuadro, pero cada dibujo solo encarga su programa */
function encargarProgramas() {
  const dibujar_ = R3.render,
    lluvia = G.rain.visible,
    vivas = FX.live;
  R3.render = (s, c) => R3.compile(s, c);
  try {
    if (FX.on) stepFX(0);
    if (!SKY.wb) bakeShadows(true); // si se carga de noche, las sombras largas de la ciudad recien se usan al amanecer
    FX.live = 1;
    G.rain.visible = true;
    R3.setRenderTarget(ESM.rt);
    R3.compile(ESM.sc, fsCam);
    R3.compile(CRA.sc, fsCam);
    renderFrame(1 / 60, 34);
    /* los que dependen de la calidad, la hora o el modo foto: la calidad automatica puede pedirlos en pleno vuelo */
    for (const [m, rt] of [
      [matAO, RT.ao],
      [matShaft, RT.shf],
      [matNiebla, RT.nie],
      [matMB, RT.mb],
      [matDof, RT.mb],
    ])
      blit(m, rt);
  } finally {
    R3.render = dibujar_;
    G.rain.visible = lluvia;
    FX.live = vivas;
  }
}
/* la vista mas cargada: baja, sobre el Obelisco */
function sobreElCentro() {
  camera.position.set(wx(1384), 90, wz(1080));
  camera.up.copy(AXU);
  camera.lookAt(wx(1381), 40, wz(915));
  aimShadow(camera.position.x, 90, camera.position.z, 0, -1);
}
/* trae al cuadro de prueba los aviones, las cisternas y un pedazo roto: sus programas de sombra y de vidrio
   solo se arman cuando se los dibuja. Devuelve como dejarlos donde estaban */
function posarAviones() {
  for (const k in TKD)
    if (!TK.m[k]) {
      TK.m[k] = buildTanker(k);
      TK.m[k].visible = false;
    }
  /* la sombra de las autopistas, que se ven de los dos lados */
  const doble = scene.children.find(
      (o) => o.isMesh && !o.isInstancedMesh && o.castShadow && o.material.side === THREE.DoubleSide,
    ),
    placa = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), doble.material);
  placa.castShadow = true;
  luzFaros(placa, VEH.m.auto);
  /* el vidrio suelto de la cabina, que vuela al eyectarse */
  const vidrios = Object.values(G.pjs).filter((k) => k.vi).map((k) => new THREE.Mesh(k.vi.geometry, k.vi.material)); // prettier-ignore
  formaChute(0.9); // con el freno chico y el grande a la vista
  G.chute.can.visible = G.chute.lin.visible = G.chute.kit.visible = true;
  const L = [
      ...Object.values(G.pjs).map((k) => k.grp),
      placa, // despues de una malla con huesos: three.js solo pide otro programa cuando cambia eso
      ...scene.children.filter((o) => o.userData.prueba),
      ...Object.values(TK.m),
      ...RST.l.slice(0, 1).map((b) => b.me),
      ...vidrios,
      G.chute,
      G.chute.asi,
    ],
    antes = L.map((o) => [o, o.parent, o.position.clone(), o.visible, o.frustumCulled]);
  L.forEach((o, i) => {
    scene.add(o);
    o.position
      .set((i - L.length / 2) * 4, -3, -16)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    o.visible = true;
    o.updateMatrixWorld(true);
  });
  /* un auto cercano de cada malla, aunque en el lugar no haya ninguno */
  for (const q of TRN.m) {
    q.me.visible = true;
    q.me.geometry.instanceCount = q.me.userData.n = 1;
  }
  TRN.fijo = true;
  return () => {
    TRN.fijo = false;
    stepTransito();
    for (const [o, padre, p, v] of antes) {
      padre ? padre.add(o) : scene.remove(o);
      o.position.copy(p);
      o.visible = v;
    }
  };
}
async function prepararGPU(avance) {
  if (FX.on) {
    emit(0, 0, -900, 0, 0, 0, 0, 0.05, 0.1);
    FX.live = 1;
  }
  R3.setRenderTarget(RT.sc);
  R3.compile(scene, camera);
  encargarProgramas();
  const gl = R3.getContext(),
    x = gl.getExtension('KHR_parallel_shader_compile'),
    todos = R3.info.programs.map((p) => p.program),
    hasta = performance.now() + 60000;
  /* sin la extension no se puede preguntar sin frenar: se siguen usando igual, solo que de a uno */
  for (let n = 0; x && n < todos.length && performance.now() < hasta;) {
    n = todos.filter((p) => gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)).length;
    avance(n / todos.length);
    await new Promise((r) => setTimeout(r, 25));
  }
  /* cuadro de prueba con todo a la vista: sombras, lluvia y particulas incluidas */
  const lluvia = G.rain.visible,
    p = camera.position.clone(),
    q = camera.quaternion.clone(),
    q0 = Q;
  sobreElCentro();
  G.rain.visible = true;
  const volver = posarAviones();
  G.sun.shadow.needsUpdate = true;
  Q = { ...Q, tsh: 400, card: 220 }; // en baja los arboles no dan sombra, pero la calidad puede subir despues
  renderFrame(1 / 60, 34);
  Q = q0;
  volver();
  G.rain.visible = lluvia;
  camera.position.copy(p);
  camera.quaternion.copy(q);
  if (FX.on) fxClear();
  havePrev = false;
  G.rst = G.exRst = G.trst = 1;
}
