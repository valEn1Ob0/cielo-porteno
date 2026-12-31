import { cierto, entre, igual } from './afirmar.mjs';
/* busca un edificio apoyado en el piso, de alto entre a y b, cerca del centro */
const buscar = `const buscar = (a, b, w = 9) => { let r = -1, m = 1e9; for (let i = 0; i < CITY.n; i++) { const o = i * 4, h = CITY.D[o + 1]; if (h < a || h > b || Math.min(CITY.D[o], CITY.D[o + 2]) < w || CITY.P[o + 1] > landH(CITY.P[o], CITY.P[o + 2]) + 1) continue; const d = Math.hypot(CITY.P[o] - wx(1384), CITY.P[o + 2] - wz(960)); if (d < m) { m = d; r = i; } } return r; }; const correr = (s) => { for (let i = 0; i < s * 60; i++) { T += 1 / 60; stepDestr(1 / 60); FX.q.length = 0; } }; const flota = () => { let n = 0; for (const v of BLQ.v.values()) { const X = v.n[0], b = []; if (v.pisa) { for (const a of v.pisa) if (v.o[a]) b.push(a); } else for (let a = 0; a < X * v.n[2]; a++) if (v.o[a] && apoyoVivo(v, a % X, (a / X) | 0)) b.push(a); for (const g of grupos(v, v.o, b)) n += g.length; } return n; }; sembrar(4); setWeather('despejado', true); start('libre'); palanca(); P.pos.y = 1500; avanzar(0.05);`;
export default {
  nombre: 'Destrucción por bloques',
  casos: [
    [
      'un edificio pasa a bloques sin que se note hasta que le falta algo',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const i = buscar(16, 30), o = i * 4, x = CITY.P[o], z = CITY.P[o + 2], y = CITY.P[o + 1], h = CITY.D[o + 1], t0 = hitBuilding(x, y + h - 1, z, 0.1), v = volumenDe(i); const a = [POZO.ent.get(i).d.n, Math.abs(hitBuilding(x, y + h - 1, z, 0.1) - t0) < 0.01, v.vivos === v.o.length]; const c = V3(x, y + h * 0.5, z); romper(v, c, 5, 1); stepBloques(1 / 60); const hueco = dentroDe(v, c.x, c.y, c.z) ? 1 : 0, abajo = dentroDe(v, x, y + 1, z) ? 1 : 0; const l = V3(-v.D[0] / 2 + 0.3, 1, 0), w = aMundo(v, l, V3()), n0 = v.vivos; for (let k = 0; k < 4; k++) balaB(v, w, 10); rebuildCity(); return [...a, hueco, abajo > 0, n0 - v.vivos, CITY.D[o + 1] === h]; })()`,
        );
        igual(
          r,
          [1, true, true, 0, true, 1, true],
          'una sola caja, choque, entero, hueco, base, bala y reconstrucción',
        );
      },
    ],
    [
      'una torre sin base se cae, se parte y no queda nada flotando',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const i = buscar(40, 80), o = i * 4, x = CITY.P[o], z = CITY.P[o + 2], y = CITY.P[o + 1], h = CITY.D[o + 1]; const v = volumenDe(i); for (let k = 0; k < 5; k++) romper(v, V3(x + (k - 2) * 4, y + 6, z), 8, 1); let mx = 0, malo = false, bajo = 1e9; for (let s = 0; s < 40 * 60; s++) { T += 1 / 60; stepDestr(1 / 60); FX.q.length = 0; mx = Math.max(mx, CRP.l.length); for (const b of CRP.l) { if (!Number.isFinite(b.p.x + b.q.x + b.w.x)) malo = true; bajo = Math.min(bajo, b.p.y); } } const o2 = [v.vivos / v.ini, mx, CRP.l.length, malo, flota(), [...POZO.ent.keys()].filter((k) => String(k)[0] === 'r').length, DES.n, bajo]; rebuildCity(); return o2; })()`,
        );
        entre(r[0], 0, 0.5, 'parte de la torre que sigue en pie');
        entre(r[1], 1, 60, 'pedazos en el aire');
        igual(r.slice(2, 5), [0, false, 0], 'pedazos sin terminar, posición inválida y bloques flotando');
        cierto(r[5] >= 1 && r[6] >= 1, `restos ${r[5]}, contados ${r[6]}`);
        return `${r[1]} pedazos a la vez, ${r[5]} quedaron en el piso`;
      },
    ],
    [
      'una torre que se inclina se quiebra en el aire',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} let roto = 0, casos = 0; for (let k = 0; k < 4; k++) { sembrar(40 + k); const i = buscar(50 + k * 6, 90), o = i * 4; if (i < 0) continue; casos++; const x = CITY.P[o], z = CITY.P[o + 2], y = CITY.P[o + 1], v = volumenDe(i); for (let j = 0; j < 4; j++) romper(v, V3(x + (j - 1) * 3, y + 5, z + 2), 7, 1); let r = 0; for (let s = 0; s < 1200; s++) { T += 1 / 60; stepDestr(1 / 60); FX.q.length = 0; for (const b of CRP.l) r = Math.max(r, b.rota); } if (r) roto++; rebuildCity(); } return [casos, roto, CRP.l.length]; })()`,
        );
        entre(r[1], 1, r[0], 'torres que se quebraron');
        igual(r[2], 0, 'pedazos sin terminar');
        return `${r[1]} de ${r[0]}`;
      },
    ],
    [
      'todos los hitos se pueden romper',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const mal = []; let n = 0; for (const k in LMD) { const L = LMD[k]; if (L.ship) continue; const v = volumenLM(k); if (!v || v.vivos !== v.o.reduce((a, b) => a + (b ? 1 : 0), 0)) { if (!/^mb/.test(k)) mal.push(k + ' sin bloques'); continue; } n++; const i = v.o.findIndex((t) => t), c = cenB(v, i % v.n[0], (i / (v.n[0] * v.n[2])) | 0, ((i / v.n[0]) | 0) % v.n[2], V3()); romper(v, aMundo(v, c, V3()), 5, 1); if (v.vivos >= v.ini) mal.push(k + ' intacto'); correr(0.3); if (n % 12 === 0) { correr(25); } } correr(30); const f = flota(); rebuildCity(); return [mal, n, f, CRP.l.length]; })()`,
        );
        igual([r[0], r[2], r[3]], [[], 0, 0], 'hitos con problemas, bloques flotando y pedazos sin terminar');
        return `${r[1]} hitos`;
      },
    ],
    [
      'si cae un pilar se vienen abajo los tramos de autopista que sostenía',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const w = HWB.pi.find((q) => q.tr.length === 2 && q.h > 5 && coastDist(q.x, q.z) > 40), a = huella(); romperPilar(w, V3(w.x - 5, 0, w.z)); correr(20); const o = [w.tr.map((s) => s.v.vivos), CRP.l.length, Math.abs(huella() - a) > 1]; rebuildCity(); return [...o, Math.abs(huella() - a)]; })()`,
        );
        igual(r.slice(0, 3), [[0, 0], 0, true], 'tramos en pie, pedazos sin terminar y cambio');
        entre(r[3], 0, 0.01, 'diferencia después de reconstruir');
      },
    ],
    [
      'una bomba en la avenida deja cráter, voltea árboles y hace volar autos',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const x = wx(1381), z = wz(985), y = landH(x, z); for (let k = 0; k < 4; k++) boom(V3(x + k * 14 - 20, y + 1, z + k * 9), 1.6); correr(0.5); const vuelan = AUT.l.filter((a) => a.p.y > y + 2).length; correr(12); camera.position.set(x, 60, z); stepCrateres(); stepArboles(); const o = [CRA.l.length, vuelan, AUT.l.filter((a) => !a.fijo).length, ARB.me.count, pisoDe(CRA.l[0].x, CRA.l[0].z) - y, U.uCrP.value.w]; rebuildCity(); stepCrateres(); stepArboles(); return [...o, U.uCrP.value.w, ARB.me.count, AUT.me.count]; })()`,
        );
        entre(r[0], 2, 4, 'cráteres');
        entre(r[1], 1, 70, 'autos en el aire');
        igual(r[2], 0, 'autos sin terminar de caer');
        entre(r[3], 1, 150, 'árboles caídos');
        entre(r[4], -5, -0.8, 'profundidad');
        igual(r.slice(5), [1, 0, 0, 0], 'mapa de cráteres, y todo limpio al reconstruir');
      },
    ],
    [
      'la repetición rebobina los derrumbes y vuelve al mismo final',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} const i = buscar(40, 80), o = i * 4, c = V3(CITY.P[o], CITY.P[o + 1] + 8, CITY.P[o + 2]); P.pos.set(c.x, 900, c.z); avanzar(2); const a = huella(); boom(c, 2.2); boom(c.clone().add(V3(5, 0, 5)), 2.2); avanzar(3); const v = CRP.l.length + CAS.l.length; avanzar(14); const b = huella(); setPause(true); repOn('pausa'); seek(REP.a + 0.5); const antes = huella(), c0 = CAS.me.count; const t = [...REC.tr.values()].filter((q) => q.kind === 'tope'); seek(REC.J[0].t + 2); const medio = t.filter((q) => q.o.visible).length + CAS.me.count; seek(REP.b); repOff(); const f = huella(); rebuildCity(); setPause(false); return [v > 5, Math.abs(antes - a), c0, medio > 5, Math.abs(f - b), Math.abs(b - a) > 1]; })()`,
        );
        igual(
          [r[0], r[2], r[3], r[5]],
          [true, 0, true, true],
          'pedazos, cascotes antes, pedazos en la repetición y cambio',
        );
        entre(r[1], 0, 0.05, 'ciudad al rebobinar');
        entre(r[4], 0, 0.05, 'ciudad al volver');
      },
    ],
    [
      'sesenta explosiones seguidas no traban ni se pasan del límite',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${buscar} camera.position.set(wx(1384), 120, wz(1000)); const N = []; const paso = (n) => { for (let i = 0; i < n; i++) { const t = performance.now(); T += 1 / 60; stepDestr(1 / 60); recTick(); FX.q.length = 0; N.push(performance.now() - t); } }; for (let i = 0; i < 60; i++) { boom(V3(wx(1330 + (i % 10) * 12), 12 + (i % 4) * 8, wz(880 + ((i / 10) | 0) * 26)), i % 3 ? 1 : 2.2); paso(12); } paso(1500); N.sort((a, b) => a - b); const o = [N.reduce((a, b) => a + b, 0) / N.length, N[(N.length * 0.99) | 0], N[N.length - 1], POZO.fin, BLQ.v.size, DES.n, CRP.l.length + CAS.l.length]; rebuildCity(); return o; })()`,
        );
        entre(r[0], 0, 3, 'milisegundos por cuadro de promedio');
        entre(r[1], 0, 20, 'milisegundos en el 1% más lento');
        entre(r[3], 100, 24000, 'cajas dibujadas');
        entre(r[5], 20, 2000, 'edificios destruidos');
        igual(r[6], 0, 'pedazos sin terminar');
        return `${r[0].toFixed(1)} ms por cuadro, ${r[1].toFixed(1)} en el 1% más lento, ${r[4]} edificios en bloques, ${r[3]} cajas`;
      },
    ],
  ],
};
