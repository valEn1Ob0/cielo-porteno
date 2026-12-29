/* --- Reflejo planar del rio ---
   La escena se dibuja otra vez desde una camara puesta del otro lado del agua, a menos resolucion y con la ciudad
   simplificada. A diferencia del reflejo en pantalla, tambien muestra lo que quedo fuera de la vista. */
const ESP = { cam: null, vp: null, on: false };
const ESP_ALTO = 700;
/* hay rio a la vista? se prueban unos rayos contra el mapa de la costa */
function hayRio() {
  const c = camera.position;
  if (c.y > ESP_ALTO || c.y < 0.3) return false;
  const v = _v1;
  for (let i = -3; i < 4; i++)
    for (let j = -4; j < 3; j++) {
      v.set(i / 3.2, j / 4.2, 0.5)
        .unproject(camera)
        .sub(c)
        .normalize();
      if (v.y > -0.002) continue;
      const t = -c.y / v.y;
      if (t < 3500 && coastDist(c.x + v.x * t, c.z + v.z * t) < -3) return true;
    }
  return false;
}
const _v1 = V3(0, 0, 0),
  _v2 = V3(0, 0, 0),
  _ab = new THREE.Vector4();
function dibujarEspejo() {
  const e = ESP.cam || (ESP.cam = new THREE.PerspectiveCamera());
  ESP.vp = ESP.vp || new THREE.Matrix4();
  /* camara espejada: posicion, punto de mira y arriba, reflejados en y = 0 */
  camera.getWorldDirection(_v1);
  _v2.set(0, 1, 0).applyQuaternion(camera.quaternion);
  e.position.copy(camera.position);
  e.position.y *= -1;
  e.up.set(-_v2.x, _v2.y, -_v2.z);
  _v2.copy(camera.position).add(_v1);
  _v2.y *= -1;
  e.lookAt(_v2);
  e.updateMatrixWorld();
  e.near = camera.near;
  e.far = camera.far;
  e.projectionMatrix.copy(_pj);
  /* el plano cercano pasa a ser la superficie: nada de lo que esta bajo el agua se refleja */
  const M = e.projectionMatrix.elements,
    pl = _pln.set(AXU, -0.05).applyMatrix4(e.matrixWorldInverse),
    q = _ab.set(
      (Math.sign(pl.normal.x) + M[8]) / M[0],
      (Math.sign(pl.normal.y) + M[9]) / M[5],
      -1,
      (1 + M[10]) / M[14],
    ),
    k = 2 / (pl.normal.x * q.x + pl.normal.y * q.y + pl.normal.z * q.z + pl.constant * q.w);
  M[2] = pl.normal.x * k;
  M[6] = pl.normal.y * k;
  M[10] = pl.normal.z * k + 1;
  M[14] = pl.constant * k;
  e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
  ESP.vp.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);

  /* ciudad liviana: manzanas simplificadas y torres; sin suelo, gente, autos ni arboles lejanos */
  const vis = [],
    ver = (o, v) => {
      if (o.visible !== v) {
        vis.push(o);
        o.visible = v;
      }
    },
    cx = camera.position.x,
    cz = camera.position.z,
    n = G.bld.map((b) => b.me.geometry.instanceCount);
  for (const b of G.bld) {
    const d = Math.hypot(b.cx - cx, b.cz - cz) - CH * 0.7,
      si = d < Q.esd;
    ver(b.me, si);
    if (b.pr) {
      ver(b.pr, si);
      b.me.geometry.instanceCount = Math.max(1, b.c.tall | 0);
    }
  }
  for (const t of G.tree) {
    ver(t.cd, false);
    ver(t.me, Math.hypot(t.cx - cx, t.cz - cz) < Q.est);
  }
  for (const c of CELLS) ver(c.me, false);
  for (const o of scene.children) if (o.userData.sinReflejo) ver(o, false);

  const sa = R3.shadowMap.autoUpdate,
    wet = U.uWet.value;
  R3.shadowMap.autoUpdate = false;
  scene.matrixWorldAutoUpdate = false;
  U.uWet.value = 0;
  try {
    R3.setRenderTarget(RT.esp);
    R3.setClearColor(0, 0);
    R3.clear();
    R3.render(scene, e);
  } finally {
    R3.shadowMap.autoUpdate = sa;
    scene.matrixWorldAutoUpdate = true;
    U.uWet.value = wet;
    for (const o of vis) o.visible = !o.visible;
    G.bld.forEach((b, i) => (b.me.geometry.instanceCount = n[i]));
  }
}
const _pln = new THREE.Plane();
