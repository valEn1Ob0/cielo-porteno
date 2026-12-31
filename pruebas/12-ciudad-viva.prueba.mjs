import { cierto, entre, igual } from './afirmar.mjs';
const calma = `sembrar(9); setWeather('despejado', true); setClock('mediodia'); trucosNormales(); AP.on = false;`;
export default {
  nombre: 'Ciudad viva',
  casos: [
    [
      'están los 48 barrios de la Capital y las localidades de la provincia, en su lugar',
      async (p) => {
        const r = await p.evaluate(
          `(() => [BAR.caba.length, BAR.gba.length, barrioEn(wx(1381), wz(1000)), barrioEn(...calleCerca(wx(762), wz(268))), barrioEn(wx(1533), wz(1264)), barrioEn(wx(1498), wz(1613)), barrioEn(wx(2300), wz(500)), barrioEn(wx(1066), wz(560))])()`,
        );
        igual(r[0], 48, 'barrios');
        cierto(r[1] > 200, 'localidades: ' + r[1]);
        cierto(/Monserrat|San Nicolás|Constitución/.test(r[2]), 'cerca del Obelisco: ' + r[2]);
        cierto(/Núñez|Belgrano/.test(r[3]), 'la cancha de Núñez: ' + r[3]);
        igual([r[4], r[6], r[7]], ['La Boca', 'Río de la Plata', 'Palermo'], 'La Boca, el río y Palermo');
        cierto(/Avellaneda|Crucecita|Piñeyro|Gerli/.test(r[5]), 'del otro lado del Riachuelo: ' + r[5]);
        return `${r[1]} localidades`;
      },
    ],
    [
      'el mapa se abre, se mueve, marca un destino y lleva hasta ahí',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); avanzar(0.2); abrirMapa(); const o = [state, !$('plano').hidden]; MAP.x = wx(1200); MAP.z = wz(900); MAP.k = 0.2; dibujarMapa(); tocarMapa(300, 200); o.push(!!MAP.way, $('map-b').textContent.length > 3); const w = MAP.way; irAlDestino(); o.push(state, Math.round(Math.hypot(P.pos.x - w.x, P.pos.z - w.z)), $('plano').hidden); return o; })()`,
        );
        igual([r[0], r[1], r[2], r[3], r[4], r[6]], ['pause', true, true, true, 'fly', true], 'mapa');
        entre(r[5], 100, 700, 'distancia al destino');
      },
    ],
    [
      'se maneja un auto: acelera, dobla, frena, choca y se cambia por otro',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} startCalle(); palanca(); const [x, z, a] = calleCerca(wx(1384), wz(1040)); AP.p.set(wx(1387), 4, wz(1060)); AP.a = 0; const o = {}; IN.touch.t = 1; avanzar(3); o.v = AP.u / AE * 3.6; o.m = AP.m; const a0 = AP.a; IN.touch.t = 0; IN.touch.x = -0.6; avanzar(0.7); o.gira = a0 - AP.a; IN.touch.x = 0; IN.touch.t = -1; avanzar(2.2); o.freno = AP.u; IN.touch.t = 0; AP.u = 0; let b = -1; for (let i = 0; i < CITY.n && b < 0; i++) if (CITY.D[i * 4 + 1] > 9 && Math.hypot(CITY.P[i * 4] - AP.p.x, CITY.P[i * 4 + 2] - AP.p.z) < 200) b = i; const hp = AP.hp; AP.a = Math.atan2(CITY.P[b * 4] - AP.p.x, -(CITY.P[b * 4 + 2] - AP.p.z)); AP.u = 24; for (let k = 0; k < 900 && AP.hp === hp && AP.m === 'auto'; k++) { AP.u = Math.max(AP.u, 18); avanzar(1 / 60); } o.golpe = hp - AP.hp; AP.u = 0; fire('baja'); avanzar(0.1); o.pie = AP.m; o.dej = AP.dej.length; const p0 = AP.p.clone(); IN.touch.y = -1; avanzar(1); o.camina = AP.p.distanceTo(p0); IN.touch.y = 0; fire('baja'); avanzar(0.1); o.vuelve = AP.m; o.dej2 = AP.dej.length; toMenu(); o.fin = AP.on; return o; })()`,
        );
        igual([r.m, r.pie, r.vuelve, r.dej, r.dej2, r.fin], ['auto', 'pie', 'auto', 1, 0, false], 'subir y bajar');
        entre(r.v, 60, 190, 'km/h después de tres segundos');
        entre(r.gira, 0.15, 2.5, 'giro a la izquierda');
        cierto(r.freno < 3, 'frena: ' + r.freno);
        cierto(r.golpe > 5, 'el choque lo daña: ' + r.golpe);
        cierto(r.camina > 0.8, 'camina: ' + r.camina);
        return `${Math.round(r.v)} km/h, choque de ${Math.round(r.golpe)}%`;
      },
    ],
    [
      'se arranca en un carril libre, apoyado en la calzada, y hay autos estacionados contra el cordón',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} startCalle(); palanca(); const o = {}, x0 = AP.p.x, z0 = AP.p.z; o.cerca = TRN.l.length; stepTransito(); o.cerca = TRN.l.filter(([c, i]) => { const q = {}; posAuto(c, i, q); return Math.hypot(q.x - x0, q.z - z0) < 5; }).length; let l = 0; for (; l < 60 && !hitBuilding(x0, AP.p.y + 0.6, z0 - l, 0.5); l++); o.libre = l; o.apoyo = Math.abs(AP.p.y - calzadaNueve(x0, z0)); let n = 0, mal = 0; for (const c of G.carL) for (let i = 0; i < c.t.length; i++) if (c.b.array[i * 4 + 2] === 0) { n++; const q = {}; posAuto(c, i, q); if (manzanaEn(q.x, q.z)) mal++; } o.n = n; o.mal = mal / n; toMenu(); return o; })()`,
        );
        igual(r.cerca, 0, 'autos encima');
        cierto(r.libre >= 60, 'camino libre: ' + r.libre);
        cierto(r.apoyo < 0.08, 'altura sobre la calzada: ' + r.apoyo);
        cierto(r.n > 1000 && r.mal < 0.03, `estacionados ${r.n}, arriba de la vereda ${r.mal}`);
        return `${r.n} autos estacionados`;
      },
    ],
    [
      'el paracaídas se abre por etapas, se maneja y deja al piloto en la calle',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); poner(wx(1120), 330, wz(900), 0, 0, -1, 140); avanzar(0.2); eject(); const u = G.chute.can.u, o = { }; avanzar(0.8); o.a = [G.chute.dro.visible, G.chute.can.visible, G.chute.asi.visible]; avanzar(1); o.b = [G.chute.can.visible, +u.uP.value.toFixed(2)]; avanzar(0.75); o.c = +u.uP.value.toFixed(2); avanzar(2.5); o.d = [+u.uP.value.toFixed(2), +(P.ej.v.y * MPU).toFixed(1)]; const d0 = P.ej.dir; IN.touch.x = 1; avanzar(1); o.e = P.ej.dir - d0; IN.touch.x = 0; P.ej.p.y = groundH(P.ej.p.x, P.ej.p.z) + 60; for (let i = 0; i < 40 && !AP.on; i++) avanzar(0.5); o.f = [AP.on, AP.m, state]; avanzar(2); o.g = !$('fin').hidden; toMenu(); return o; })()`,
        );
        igual(r.a, [true, false, true], 'primero el freno chico y el asiento');
        igual(r.b[0], true, 'después sale el grande');
        cierto(r.b[1] < 0.05 && r.c > r.b[1] && r.c < 1, `se llena de a poco: ${r.b[1]}, ${r.c}`);
        igual(r.d[0], 1, 'abierto');
        entre(r.d[1], -11, -3, 'baja a metros por segundo');
        cierto(r.e > 0.3, 'gira: ' + r.e);
        igual([r.f, r.g], [[true, 'pie', 'fly'], false], 'queda a pie y la partida sigue');
      },
    ],
    [
      'las aves esquivan, se las choca y dañan el avión',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); poner(wx(1500), 200, wz(500), 0, 0, -1, 130); avanzar(0.1); const o = {}; const f = bandada('gaviota', P.pos.x, P.pos.z - 300, false, 6); o.n = f.l.length; f.y = 200; const b = f.l[0], golpe = V3(1.5, 0, -2); choqueAve(f, b, golpe); o.daño = P.dm.eR; o.plumas = AVE.pl.length > 0; const g = bandada('paloma', P.pos.x + 9, P.pos.z - 60, true, 9); P.pos.y = groundH(g.x, g.z) + 40; stepAves(1 / 60); o.vuelan = !g.piso; susto(g.l[0].p, 12); o.caidas = g.l.filter((q) => q.m).length; for (let i = 0; i < 1200; i++) stepAves(1 / 60); o.finita = AVE.fl.reduce((a, q) => a + q.l.length, 0); limpiarAves(); return o; })()`,
        );
        igual(r.n, 6, 'bandada');
        cierto(r.daño > 0.15 && r.plumas, 'una gaviota en la turbina la daña: ' + r.daño);
        cierto(r.vuelan, 'las palomas levantan vuelo');
        cierto(r.caidas > 0, 'la explosión las alcanza');
        cierto(Number.isFinite(r.finita), 'siguen vivas');
      },
    ],
    [
      'una bomba en el río se hunde y estalla abajo; rasante rebota; en tierra hace fuego y cráter',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} SET.lo = 'ataque'; start('libre'); palanca(); const o = {}, X = wx(1750), Z = wz(500), tira = (x, y, z, v) => { const g = storeMesh('bomb'); g.position.set(x, y, z); scene.add(g); BO.push({ k: 'bomb', g, pos: g.position, vel: v, t: 1, aim: null, f: null }); return BO[BO.length - 1]; }; const c0 = CRA.l.length; let b = tira(X, 20, Z, V3(20, -90, 0)); let hondo = 0, t = 0; while (BO.includes(b) && t < 6) { stepBombs(1 / 60); hondo = Math.min(hondo, b.pos.y); t += 1 / 60; } o.hondo = hondo; o.agua = AGUA.q.length; o.crater = CRA.l.length - c0; AGUA.q.length = 0; b = tira(X, 6, Z, V3(170, -14, 0)); for (let i = 0; i < 60 && !b.reb; i++) stepBombs(1 / 60); o.reb = b.reb; o.sube = b.vel.y; BO.length = 0; b = tira(RWY.ax + RWY.dx * 200, 40, RWY.az + RWY.dz * 200, V3(0, -90, 0)); for (let i = 0; i < 200 && BO.includes(b); i++) stepBombs(1 / 60); o.tierra = [AGUA.q.length, CRA.l.length - c0]; SET.lo = 'caza'; rebuildCity(); return o; })()`,
        );
        cierto(r.hondo < -1, 'se hunde: ' + r.hondo);
        igual([r.agua, r.crater], [1, 0], 'estalla abajo del agua y no deja cráter');
        cierto(r.reb >= 1 && r.sube > 0, 'rasante rebota');
        igual(r.tierra, [0, 1], 'en tierra hay cráter');
      },
    ],
    [
      'cada arma sale de su soporte y a la escala del avión',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} const o = {}; for (const av of ['f14', 'f16']) { SET.av = av; SET.lo = 'caza'; start('despegue'); palanca(); avanzar(0.1); P.gnd = false; P.pos.y = 500; P.vel.set(0, 0, -150); avanzar(0.1); const K = G.pj, v = K.sto.msl.filter((m) => m.visible).length, n = MS.length; P.wp = 'msl'; fire('msl'); avanzar(1 / 60); const m = MS[MS.length - 1]; o[av] = [v, K.sto.msl.filter((q) => q.visible).length, MS.length - n, +m.g.scale.x.toFixed(2), +K.body.scale.x.toFixed(2), +m.g.position.distanceTo(P.pos).toFixed(1)]; } SET.av = 'f14'; start('despegue'); palanca(); avanzar(0.1); P.gnd = false; P.pos.set(wx(1700), 700, wz(500)); P.vel.set(0, 0, -150); avanzar(0.05); P.msl = 5; fire('msl'); avanzar(1 / 60); const q = MS[MS.length - 1]; o.cae = q.cae > 0; const y0 = q.pos.y - P.pos.y; avanzar(0.3); o.baja = q.pos.y - P.pos.y < y0 - 0.8; avanzar(0.6); o.prende = q.t > 0; return o; })()`,
        );
        igual([r.f14[0], r.f16[0]], [8, 6], 'misiles a la vista');
        igual([r.f14[1], r.f16[1]], [7, 5], 'queda uno menos');
        igual([r.f14[3], r.f16[3]], [r.f14[4], r.f16[4]], 'misma escala que el avión');
        cierto(r.f14[5] < 7 && r.f16[5] < 7, 'sale pegado al avión');
        igual([r.cae, r.baja, r.prende], [true, true, true], 'el de la panza cae y recién después enciende');
      },
    ],
    [
      'el clima cambia con un frente: primero viento, después nubes y lluvia, y el piso se seca de a poco',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} start('libre'); palanca(); setWeather('despejado', true); const v0 = WX.wv, s = []; setWeather('tormenta'); let salto = 0, ant = WX.cov; for (let i = 0; i < 60 * 60; i++) { stepWeather(1 / 60); salto = Math.max(salto, Math.abs(WX.cov - ant)); ant = WX.cov; s.push([WX.wv, WX.ll, WX.moj]); } const t = (f) => s.findIndex(f) / 60, o = { viento: t((q) => q[0] > v0 + 4), lluvia: t((q) => q[1] > 0.1), mojado: t((q) => q[2] > 0.5), salto, fin: [WX.st, WX.ll] }; setWeather('despejado'); for (let i = 0; i < 60 * 50; i++) stepWeather(1 / 60); o.despues = [WX.ll, WX.moj]; for (let i = 0; i < 60 * 200; i++) stepWeather(1 / 60); o.seco = WX.moj; setWeather('nubes', true); return o; })()`,
        );
        cierto(
          r.viento < r.lluvia && r.lluvia < r.mojado,
          `viento ${r.viento} s, lluvia ${r.lluvia} s, mojado ${r.mojado} s`,
        );
        cierto(r.salto < 0.005, 'sin saltos de nubosidad: ' + r.salto);
        igual(r.fin, [1, 1], 'tormenta completa');
        cierto(r.despues[0] < 0.02 && r.despues[1] > 0.3, 'para de llover y el piso sigue mojado: ' + r.despues);
        cierto(r.seco < 0.1, 'al final se seca: ' + r.seco);
        return `viento a los ${Math.round(r.viento)} s, lluvia a los ${Math.round(r.lluvia)} s`;
      },
    ],
    [
      'las sorpresas se encuentran una sola vez y quedan anotadas',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} SET.sec = []; start('libre'); palanca(); const o = []; for (let i = 0; i < 400; i++) { const a = (i / 400) * 6.283 * 3.2; P.pos.set(wx(1381.5) + Math.cos(a) * 90, 60, wz(915) + Math.sin(a) * 90); stepSorpresas(1 / 60); } o.push(secreto('campeones')); P.pos.set(wx(1672), 20, wz(1010)); camera.position.copy(P.pos); stepSorpresas(1 / 60); o.push(secreto('carpincho')); o.push(hallar('carpincho')); MAP.puntos = null; o.push(lugaresMapa().filter((q) => q.c === 'secreto').length); dorar(); o.push(secreto('clave')); dorar(); SET.sec = []; saveSet(); MAP.puntos = null; return o; })()`,
        );
        igual(r, [true, true, false, 2, true], 'sorpresas');
      },
    ],
    [
      'un derrumbe deja losas, columnas y ladrillo, y la repetición los rebobina',
      async (p) => {
        const r = await p.evaluate(
          `(() => { ${calma} rebuildCity(); start('libre'); palanca(); let b = -1; for (let i = 0; i < CITY.n && b < 0; i++) { const o = i * 4; if (CITY.D[o + 1] > 14 && CITY.D[o + 1] < 26 && CITY.D[o] > 12 && CITY.D[o + 2] > 10 && CITY.P[o + 1] < landH(CITY.P[o], CITY.P[o + 2]) + 1) b = i; } const x = CITY.P[b * 4], z = CITY.P[b * 4 + 2], w = CITY.D[b * 4] / 2, a = CITY.P[b * 4 + 3], v = volumenDe(b); romper(v, V3(x + Math.cos(a) * w, 9, z + Math.sin(a) * w), 5, 1); for (let i = 0; i < 500; i++) { T += 1 / 60; stepDestr(1 / 60); } const n = POZO.ent.get(b).d.n, tipos = ESC.n.filter((q) => q > 0).length; fijasEn(-1); const c0 = ESC.fij.slice(1).reduce((s, m) => s + m.count, 0); fijasEn(); const c1 = ESC.fij.slice(1).reduce((s, m) => s + m.count, 0); rebuildCity(); return [n, tipos, c0, c1, ESC.fij.slice(1).reduce((s, m) => s + m.count, 0)]; })()`,
        );
        cierto(r[0] > 60, 'el corte tiene detalle: ' + r[0]);
        cierto(r[1] >= 4, 'tipos de escombro: ' + r[1]);
        igual([r[2], r[4]], [0, 0], 'rebobinado y reconstruido no queda nada');
        cierto(r[3] > 4, 'escombros en el piso: ' + r[3]);
      },
    ],
  ],
};
