/* Funciones que se inyectan en la pagina para volar sin mirar la pantalla */
/* las pruebas se estrellan a proposito y miran su propia camara: estas ayudas se prueban aparte */
SET.salva = SET.cine = false;
window.sembrar = (n) => {
  let a = n >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/* avanza s segundos; con particulas si hace falta verlas */
window.avanzar = (s, fx) => {
  for (let i = 0; i < Math.round(s * 60); i++) {
    update(1 / 60);
    if (fx) stepFX(1 / 60);
    else FX.q.length = 0;
  }
};
/* las aves son al azar: las pruebas las prenden solo cuando las necesitan */
AVE.on = false;
window.palanca = () => {
  IN.keys = {};
  return (IN.touch = { x: 0, y: 0, t: 0, gun: 0 });
};
window.poner = (x, y, z, fx, fy, fz, v = 150) => {
  P.pos.set(x, y, z);
  lookQ(P.q, V3(fx, fy, fz).normalize(), V3(0, 1, 0));
  P.vel.copy(AXF).applyQuaternion(P.q).multiplyScalar(v);
  camS.init = false;
};
/* suma de todo lo que se puede romper: si cambia, la ciudad no volvio a su lugar */
window.huella = () => {
  let s = 0;
  for (const k in LMD)
    for (const q of LMD[k].pc) {
      const A = q.g.attributes.position.array;
      for (let i = q.s * 3; i < (q.s + q.n) * 3; i += 7) s += A[i];
    }
  for (const a of [CITY.P, CITY.D, CITY.C]) for (const v of a) s += v;
  for (const t of G.tree) for (const v of t.me.geometry.attributes.iK.array) s += v;
  for (const c of G.carL) for (const v of c.b.array) s += v;
  if (G.topsP) for (const v of G.topsP.array) s += v;
  for (const d of G.adsL || []) for (const [a, i, n] of d.r) for (let k = i; k < i + n; k++) s += a.getY(k);
  s += (CITY.cup || []).filter((c) => c.off).length;
  for (let i = 1; i < G.hwAt.array.length; i += 3) s += G.hwAt.array[i];
  for (const w of HWB.pi) s += w.im.instanceMatrix.array[w.i * 16 + 5];
  for (const e of POZO.ent.values()) if (e.d) for (let i = 0; i < e.d.n * 3; i++) s += e.d.aP[i] * e.d.aS[i];
  return s;
};
/* dibuja n cuadros y mide la imagen: brillo medio, contraste y franjas vacias */
window.mirar = (n = 6, puntos) => {
  for (let i = 0; i < n; i++) dibujar(1 / 60, performance.now());
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 54;
  const g = c.getContext('2d');
  g.drawImage(R3.domElement, 0, 0, 96, 54);
  const d = g.getImageData(0, 0, 96, 54).data;
  let s = 0,
    s2 = 0,
    vacio = 0;
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    s += l;
    s2 += l * l;
    if (d[i + 3] < 250) vacio++;
  }
  const k = d.length / 4;
  return { brillo: s / k, contraste: Math.sqrt(Math.max(0, s2 / k - (s / k) ** 2)), vacio, puntos: puntos && [...d] };
};
/* misma escena, misma semilla: dos retratos se pueden comparar punto por punto */
window.retrato = () => {
  sembrar(7);
  setWeather('nubes', true);
  setClock('mediodia');
  start('libre');
  palanca();
  poner(wx(1400), 200, wz(1150), -0.1, 0.02, -1);
  T = 100;
  camS.fov = 62;
  camS.sh = 0;
  WX.wd = 2.2;
  avanzar(0.3);
  havePrev = false;
  G.exRst = G.rst = G.trst = 1;
  return mirar(12, true);
};
window.distancia = (a, b) => a.puntos.reduce((s, v, i) => s + Math.abs(v - b.puntos[i]), 0) / a.puntos.length;
/* piloto simple para combate y recorridos */
window.piloto = (atacar) => {
  IN.keys = {};
  let d;
  const e = P.tgt,
    q = IN.touch;
  if (P.pos.y < 230) d = AXF.clone().applyQuaternion(P.q).setY(0).normalize().setY(0.6).normalize();
  else if (e && atacar) d = (P.lead && P.td < 1200 ? P.lead : e.pos).clone().sub(P.pos).normalize();
  else {
    const a = Math.atan2(P.pos.z - wz(900), P.pos.x - wx(1400)) + 1.7;
    d = V3(Math.cos(a), (600 - P.pos.y) * 0.001, Math.sin(a)).normalize();
  }
  const l = d.clone().applyQuaternion(P.q.clone().invert()),
    an = Math.acos(clamp(-l.z, -1, 1)),
    ph = Math.atan2(l.x, l.y);
  if (an < 0.09) {
    q.y = clamp(l.y * 7, -1, 1);
    q.x = clamp(l.x * 7 + P.w.z * 0.3, -0.7, 0.7);
  } else {
    q.x = clamp(ph * 1.7 + P.w.z * 0.34, -1, 1);
    q.y = clamp(an * 2.1, 0, 1) * Math.max(0, Math.cos(ph));
  }
  if (P.pos.y < 900 && Math.abs(P.bank) > 1.3 && P.pitch < 0.35) {
    q.x = clamp((Math.sign(P.bank) * 1.15 - P.bank) * 1.5, -1, 1);
    if (Math.abs(P.bank) > 1.7) q.y = 0;
  }
  q.gun = atacar && P.lead && P.td < 620 && an < 0.03 ? 1 : 0;
  q.t = P.fd.kias < 340 ? 1 : P.fd.kias > 460 ? -1 : 0;
  if (atacar && P.lock >= 1 && P.td > 400 && P.td < 2300 && !MS.some((m) => m.own === 1) && Math.random() < 0.02)
    fire('msl');
  if (MS.some((m) => !m.own && m.tgt === P && m.pos.distanceTo(P.pos) < 600) && Math.random() < 0.05) fire('flare');
};
void 0;
