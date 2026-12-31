import { cierto, entre, igual } from './afirmar.mjs';
const medir = `(() => { const o = {}; for (const av of ['f14', 'f16']) { const ac = PLANES[av].ac, D = noDmg(), R = {}; const mk = (alt, v) => { const m = newFdm(); m.fuel = ac.fuel * 0.6; if (av === 'f16') { m.ac = ac; m.sw = ac.sw; } return { s: { pos: V3(0, alt / MPU, 0), vel: V3(0, 0, -v / 1.944 / MPU), q: new THREE.Quaternion(), w: V3() }, m }; }; const C = (x) => Object.assign({ p: 0, r: 0, y: 0, thr: 1, gear: 0, brake: 0, assist: true, msl: 2, ammo: 675 }, x);
  const nivel = (alt, v, T, thr) => { const a = mk(alt, v); for (let t = 0; t < T; t += 1 / 60) fdmStep(a.s, a.m, C({ thr, p: clamp(-a.s.vel.y * 0.01 - (a.s.pos.y * MPU - alt) * (alt > 5000 ? 0.0006 : 0.002), -0.2, 0.2) }), D, 1 / 60, { inf: 1, agl: 99 }); return a.m.M; };
  R.bajo = nivel(100, 500, 200, 1.1); R.alto = nivel(11000, 520, 420, 1.1); const a = mk(1500, 420), b = mk(1500, 420); R.g = 0; R.rolido = 0; for (let t = 0; t < 3; t += 1 / 120) { fdmStep(a.s, a.m, C({ p: 1, thr: 1.1 }), D, 1 / 120, { inf: 1, agl: 99 }); R.g = Math.max(R.g, a.m.n); fdmStep(b.s, b.m, C({ r: 1 }), D, 1 / 120, { inf: 1, agl: 99 }); R.rolido = Math.max(R.rolido, -b.s.w.z * 57.3); } o[av] = R; } return o; })()`;
export default {
  nombre: 'Vuelo',
  casos: [
    [
      'los dos aviones rinden como los reales',
      async (p) => {
        const { f14, f16 } = await p.evaluate(medir);
        entre(f14.bajo, 1.1, 1.3, 'Carancho, Mach a baja altura');
        entre(f14.alto, 1.8, 2.3, 'Carancho, Mach a 11 km');
        entre(f14.g, 6.3, 7.6, 'Carancho, G');
        entre(f14.rolido, 120, 180, 'Carancho, grados por segundo');
        entre(f16.bajo, 1.1, 1.3, 'Chimango, Mach a baja altura');
        entre(f16.alto, 1.8, 2.15, 'Chimango, Mach a 11 km');
        entre(f16.g, 7.8, 9.1, 'Chimango, G');
        entre(f16.rolido, 220, 300, 'Chimango, grados por segundo');
        return `Carancho Mach ${f14.alto.toFixed(2)} y ${f14.g.toFixed(1)} G, Chimango Mach ${f16.alto.toFixed(2)} y ${f16.g.toFixed(1)} G`;
      },
    ],
    [
      'despega con todas las cargas',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = []; for (const av in PLANES) for (const lo in LOADS) { SET.av = av; SET.lo = lo; start('despegue'); const q = palanca(); q.t = 1; const x0 = P.pos.clone(); let m = null; for (let i = 0; i < 60 * 40 && !P.dead; i++) { q.y = P.fd.kias > (av === 'f16' ? 140 : 130) ? 0.45 : 0; avanzar(1 / 60); if (!P.gnd && m === null) m = P.pos.distanceTo(x0) * MPU; if (m !== null && P.alt > 60) break; } o.push([av + ' ' + lo, m, P.dead ? P.why : '']); } SET.av = 'f14'; SET.lo = 'caza'; return o; })()`,
        );
        for (const [n, m, why] of r) {
          igual(why, '', n);
          entre(m, 300, 900, n + ', metros de carrera');
        }
        return `${r.length} combinaciones`;
      },
    ],
    [
      'aterriza en Aeroparque y engancha en el portaaviones',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = []; SET.numeral = false; setWeather('despejado', true); for (const cv of [1, 0]) { const x = cv ? CV.x - CV.dx * CV.L * 0.62 : RWY.ax + RWY.dx * 190, z = cv ? CV.z - CV.dz * CV.L * 0.62 : RWY.az + RWY.dz * 190, dx = cv ? CV.dx : RWY.dx, dz = cv ? CV.dz : RWY.dz, y = cv ? CV.y : RWY.y; start('libre'); const d = 1100, v = 69 / MPU, q = palanca(); P.fd.fuel = 2200; poner(x - dx * d, y + GH + d * 0.061, z - dz * d, dx, 0.12, dz, 1); P.vel.set(dx * v, -0.061 * v, dz * v); Object.assign(P.fd, { flap: 1, sw: 0, pow: [0.55, 0.55], V: 69 }); P.gearOn = true; P.gear = 1; P.thr = P.pow = 0.55; let toque = null; for (let i = 0; i < 3600 && !P.dead; i++) { const al = -((P.pos.x - x) * dx + (P.pos.z - z) * dz), lat = -(P.pos.x - x) * dz + (P.pos.z - z) * dx; if (!P.gnd) { const want = -v * 0.061 - (P.pos.y - y - GH - al * 0.061) * 0.35; q.y = clamp((want - P.vel.y) * 0.035, -0.12, 0.12); q.x = clamp((clamp(-lat * 0.012 - P.vel.dot(V3(-dz, 0, dx)) * 0.09, -0.25, 0.25) - P.bank) * 0.9, -0.4, 0.4); P.thr = clamp(0.55 + (134 - P.fd.kias) * 0.03, 0.1, 1); } else { q.x = q.y = 0; if (!cv) P.thr = 0; toque = toque ?? i; } avanzar(1 / 60); if (P.cat || (!cv && P.gnd && P.spd < 1)) break; } o.push([toque !== null, P.dead ? P.why : '', cv ? P.cat : P.gnd ? 1 : 0]); } SET.numeral = true; IN.touch = null; return o; })()`,
        );
        igual(
          r,
          [
            [true, '', 1],
            [true, '', 1],
          ],
          'portaaviones y pista',
        );
      },
    ],
    [
      'se reabastece en vuelo con los dos aviones',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = []; for (const av of ['f14', 'f16']) { SET.av = av; SET.med = {}; startMission(MISS.findIndex((m) => m.id === 'cisterna')); const q = palanca(); for (let i = 0; i < 60 * 260 && !P.dead && !MI.end; i++) { const l = TK.dr.clone().addScaledVector(TK.vel.clone().normalize(), -clamp(TK.dd * 0.5, 6, 120)).sub(P.pos).normalize().applyQuaternion(P.q.clone().invert()); if (TK.dd > 100 || TK.dd === undefined) { q.y = clamp(l.y * 5, -0.6, 0.6); q.x = clamp(l.x * 6 - P.bank * 0.9, -0.5, 0.5); q.t = clamp((clamp((TK.dd || 600) * 0.1, 3, 40) - (TK.cl || 0)) * 0.12, -1, 1); } else q.x = q.y = q.t = 0; avanzar(1 / 60); } o.push([av, P.dead ? P.why : '', !!(SET.med.cisterna && SET.med.cisterna.m)]); } SET.av = 'f14'; clearWorld(); return o; })()`,
        );
        igual(
          r,
          [
            ['f14', '', true],
            ['f16', '', true],
          ],
          'misión de reabastecimiento',
        );
      },
    ],
    [
      'los barcos siguen las olas: la lancha mucho, el carguero poco',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const mide = (clima) => { setWeather(clima, true); stepSky(0, true); start('libre'); GT.length = 0; const l = spawnBoat(wx(2000), wz(500), 1), c = SHIPS[0].g, a = [], b = [], inc = []; let peor = 0; const up = V3(0, 0, 0); for (let i = 0; i < 60 * 30; i++) { T += 1 / 60; stepGT(1 / 60); stepWorld(0); a.push(l.g.position.y); b.push(c.position.y); peor = Math.max(peor, Math.abs(l.g.position.y - olaY(l.g.position.x, l.g.position.z))); up.set(0, 1, 0).applyQuaternion(l.g.quaternion); inc.push(up.y); } const rango = (v) => Math.max(...v) - Math.min(...v); GT.forEach((o) => scene.remove(o.g)); GT.length = 0; return [rango(a), rango(b), peor, Math.min(...inc)]; }; const o = [mide('nubes'), mide('tormenta')]; setWeather('nubes', true); stepSky(0, true); clearWorld(); return o; })()`,
        );
        for (const [i, k] of ['calmo', 'tormenta'].entries()) {
          cierto(
            r[i][0] > r[i][1] * 1.3,
            `${k}: la lancha sube ${r[i][0].toFixed(2)} y el carguero ${r[i][1].toFixed(2)}`,
          );
          entre(r[i][2], 0, 1.2, k + ', separación entre casco y agua');
          entre(r[i][3], 0.8, 1, k + ', inclinación');
        }
        cierto(r[1][0] > r[0][0] * 1.5, 'la tormenta no levanta más oleaje');
        return `la lancha sube y baja ${r[0][0].toFixed(1)}, con tormenta ${r[1][0].toFixed(1)}`;
      },
    ],
    [
      'contra el río rebota o se clava, flota y se hunde',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const caso = (y, fy, v) => { sembrar(11); start('libre'); palanca(); poner(wx(1900), y, wz(900), 0.2, fy, -1, v); for (let i = 0; i < 600 && !P.dead; i++) { if (fy < -0.3) { lookQ(P.q, V3(0.2, fy, -1).normalize(), V3(0, 1, 0)); P.vel.copy(AXF).applyQuaternion(P.q).multiplyScalar(v); } else P.vel.y = Math.min(P.vel.y, -6); update(1 / 60); } if (!P.ag) return ['no fue al agua']; const a = P.ag, plano = a.plano, picos = a.picos; let flota = 0, alto = 0, hundido = 0, malo = false; for (let i = 0; i < 60 * 24; i++) { avanzar(1 / 60); const d = P.pos.y - olaY(P.pos.x, P.pos.z); if (!Number.isFinite(d + P.q.x)) malo = true; if (a.ver ? Math.abs(d) < 3 : P.roto && RST.l.some((b) => Math.abs(b.p.y - olaY(b.p.x, b.p.z)) < 2)) flota++; alto = Math.max(alto, d); if (!a.ver && !hundido && (!P.roto || (i > 60 && RST.l.every((b) => b.p.y < -1)))) hundido = i / 60; } const o = [plano, picos, flota / 60, alto, hundido, malo, DB.filter((q) => q.fl).length, G.pj.grp.visible]; start('libre'); avanzar(0.1); return [...o, G.pj.grp.visible, P.ag, ONDAS.l.length]; }; const o = [caso(14, -0.09, 130), caso(90, -0.8, 140)]; clearWorld(); return o; })()`,
        );
        const [ra, pi] = r;
        igual([ra[0], pi[0]], [true, false], 'rasante o de punta');
        cierto(ra[1] >= 2, 'rasante no rebota');
        entre(ra[3], 1.5, 12, 'altura del rebote');
        for (const [k, c] of [
          ['rasante', ra],
          ['de punta', pi],
        ]) {
          entre(c[2], 2, 22, k + ', segundos a flote');
          entre(c[4], 3, 23, k + ', segundos hasta hundirse');
          igual([c[5], c[7]], [false, false], k + ', posición inválida o avión a la vista');
          igual(c.slice(8), [true, null, 0], k + ', el vuelo siguiente empieza limpio');
        }
        return `rasante: ${ra[1]} rebotes y se hunde a los ${ra[4].toFixed(0)} s; de punta, a los ${pi[4].toFixed(0)} s`;
      },
    ],
    [
      'chocar, eyectarse y volver a empezar no rompe nada',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = []; for (let k = 0; k < 6; k++) { start('libre'); palanca(); if (k % 2) { avanzar(1); fire('eject'); avanzar(0.2); fire('eject'); } else poner(wx(1384), 160, wz(1040), 0, -0.9, -0.4, 170); avanzar(5); o.push(P.dead); } start('libre'); avanzar(1); return [o, P.dead, P.hp, scene.children.length]; })()`,
        );
        igual(r[0], [true, true, true, true, true, true], 'todos terminan');
        igual([r[1], r[2]], [false, 100], 'vuelo nuevo limpio');
      },
    ],
  ],
};
