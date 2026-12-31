/* --- Camaras --- */
const camS = { init: false, q: new THREE.Quaternion(), sh: 0, yaw: 0, pit: 0, fov: 62, fly: V3(), cab: V3() };
let mouse = { d: false, x: 0, y: 0 };
function stepCamera(dt) {
  camS.sh = Math.max(0, camS.sh - dt * 1.6);
  camS.yaw = damp(camS.yaw, IN.lx * 2.6 + mouse.x, 7, dt);
  camS.pit = damp(camS.pit, IN.ly * 1.1 + mouse.y, 7, dt);
  if (!mouse.d) {
    mouse.x = damp(mouse.x, 0, 3, dt);
    mouse.y = damp(mouse.y, 0, 3, dt);
  }
  if (camaraCine(dt)) return;
  if (P.ej) {
    P.deadT += dt;
    const e = P.ej,
      a = P.deadT * 0.22 + 2;
    t1.set(Math.cos(a) * 17, 5 + Math.sin(e.t * 0.3) * 2, Math.sin(a) * 17).add(e.p);
    t1.y = Math.max(t1.y, pisoCam(t1.x, t1.z, 2));
    camera.position.lerp(t1, 1 - Math.exp(-3.4 * dt));
    if (camera.position.distanceTo(e.p) > 260) camera.position.copy(t1);
    camera.up.copy(AXU);
    t2.copy(e.p);
    t2.y += 2.6;
    camera.lookAt(t2);
    camera.fov = damp(camera.fov, 55, 2, dt);
    camera.updateProjectionMatrix();
    return;
  }
  if (P.dead) {
    P.deadT += dt;
    if (P.roto) return camaraRestos(dt);
    if (P.ag) return camaraAgua(dt);
    const a = P.deadT * 0.25 + 1;
    t1.set(Math.cos(a) * 95, 42 + P.deadT * 3, Math.sin(a) * 95).add(P.pos);
    t1.y = Math.max(t1.y, groundH(t1.x, t1.z) + 45);
    camera.position.lerp(t1, 1 - Math.exp(-1.6 * dt));
    camera.up.copy(AXU);
    camera.lookAt(P.pos);
    return;
  }
  if (!camS.init) {
    camS.q.copy(P.q);
    camS.init = true;
    havePrev = false;
  }
  const cam = P.cam;
  G.pj.grp.visible = true;
  if (P.cat === 1 && cam === 0 && !camS.yaw) {
  }
  const look = IN.look && P.tgt;
  if (cam === 2) {
    if (camS.fly.distanceTo(P.pos) > 420 || !camS.fs) {
      camS.fs = 1;
      t1.set((Math.random() - 0.5) * 60, 8 + Math.random() * 22, -260)
        .applyQuaternion(P.q)
        .add(P.pos);
      t1.y = Math.max(t1.y, groundH(t1.x, t1.z) + 60);
      camS.fly.copy(t1);
      havePrev = false;
    }
    camera.position.copy(camS.fly);
    camera.up.copy(AXU);
    camera.lookAt(P.pos);
    camera.fov = clamp(4200 / Math.max(camS.fly.distanceTo(P.pos), 40), 14, 55);
    camera.updateProjectionMatrix();
    return;
  }
  camS.fs = 0;
  q2.setFromEuler(new THREE.Euler(camS.pit, -camS.yaw, 0, 'YXZ'));
  if (cam === 1) {
    camera.quaternion.copy(P.q).multiply(q2);
    camS.hy = damp(camS.hy || 0, clamp(-(P.g - 1) * 0.016, -0.13, 0.07), 7, dt);
    camS.hz = damp(camS.hz || 0, clamp((P.gx || 0) * 0.045, -0.16, 0.16), 5, dt);
    /* la cabeza se mueve con las G alrededor del lugar del piloto */
    camS.cab.set(0, camS.hy * 0.25, camS.hz * 0.25);
    camera.position.copy(G.pj.ojo).add(camS.cab).multiplyScalar(0.72).applyQuaternion(P.q).add(P.pos);
    if (look) {
      t1.copy(P.tgt.pos).sub(camera.position);
      u_.copy(AXU).applyQuaternion(P.q);
      lookQ(q1, t1.clone(), u_);
      camera.quaternion.copy(q1);
    }
  } else {
    camS.q.slerp(P.q, 1 - Math.exp(-5.2 * dt));
    q1.copy(camS.q).multiply(q2);
    if (look) {
      t1.copy(P.tgt.pos).sub(P.pos);
      lookQ(q1, t1.clone(), u_.copy(AXU).applyQuaternion(camS.q).lerp(AXU, 0.5));
    }
    const dist = 19 * Math.max(1, TR.tamano * 0.5) + P.ab * 2.4 + clamp(P.spd - 150, 0, 200) * 0.014;
    t1.set(0, 4.3 * Math.max(1, TR.tamano * 0.5), dist)
      .applyQuaternion(q1)
      .add(P.pos);
    const cs = surface(t1.x, t1.z),
      mg = Math.max(pisoCam(t1.x, t1.z), cs && P.pos.y > cs.y ? cs.y + 1.4 : 0);
    if (t1.y < mg) t1.y = mg;
    camera.position.copy(t1);
    camera.quaternion.copy(q1);
    t2.set(0, 0.035, 0);
  }
  if (SET.shake) {
    const s =
      camS.sh * 0.02 +
      P.ab * 0.0009 +
      Math.max(0, P.g - 5) * 0.0006 +
      P.fd.buf * 0.0055 +
      WX.st * 0.0008 +
      (P.dm.wL + P.dm.wR + P.dm.eL + P.dm.eR) * 0.0009 +
      (P.gnd ? P.spd * 0.00002 : 0) +
      (P.alt < 30 ? 0.0006 : 0);
    q1.setFromEuler(new THREE.Euler((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s));
    camera.quaternion.multiply(q1);
  }
  camS.fov = damp(camS.fov, (cam === 1 ? 72 : 60) + TR.campo + clamp((P.spd - 120) * 0.055, 0, 14) + P.ab * 4, 3, dt);
  if (Math.abs(camera.fov - camS.fov) > 0.02) {
    camera.fov = camS.fov;
    camera.updateProjectionMatrix();
  }
}
