import { cierto, entre, igual } from './afirmar.mjs';
export default {
  nombre: 'Armas y ciudad destructible',
  casos: [
    [
      'bombas y cohetes caen donde marca la mira',
      async (p) => {
        const r = await p.evaluate(
          `(() => { const o = {}; SET.numeral = false; for (const [lo, w] of [['ataque', 'bomb'], ['precision', 'gbu'], ['cohetes', 'roc']]) { SET.lo = lo; start('libre'); palanca(); P.wp = w; poner(wx(1200), 420, wz(1150), 0, w === 'bomb' ? -0.35 : -0.3, -1); avanzar(4 / 60); CCI.n = 0; gaimT = 0; const c = w === 'gbu' ? groundAim().clone() : ccip().p.clone(); fire('msl'); update(1 / 60); let hit = null; for (let i = 0; i < 1500 && BO.length; i++) { const b = BO[0], q = b.pos.clone(); stepBombs(1 / 60); if (!BO.includes(b) && !hit) hit = q; } FX.q.length = 0; o[w] = Math.hypot(hit.x - c.x, hit.z - c.z) * MPU; } SET.lo = 'caza'; return o; })()`,
        );
        entre(r.bomb, 0, 20, 'bomba, metros de error');
        entre(r.gbu, 0, 8, 'guiada, metros de error');
        entre(r.roc, 0, 35, 'cohete, metros de error');
        return `errores de ${r.bomb.toFixed(0)}, ${r.gbu.toFixed(0)} y ${r.roc.toFixed(0)} m`;
      },
    ],
    [
      'en vuelo libre la munición no se acaba',
      async (p) => {
        const r = await p.evaluate(
          `(() => { SET.lo = 'ataque'; start('libre'); const q = palanca(); P.wp = 'bomb'; poner(wx(1700), 900, wz(700), 1, 0, 0); q.gun = 1; for (let i = 0; i < 40; i++) { fire('msl'); avanzar(0.25); } SET.lo = 'caza'; return [P.ammo, P.sto.bomb]; })()`,
        );
        igual(r, [675, 8], 'balas y bombas');
      },
    ],
    [
      'un misil derriba a un rival',
      async (p) => {
        const r = await p.evaluate(
          `(() => { start('libre'); palanca(); P.pos.y = 700; avanzar(1); const f = AXF.clone().applyQuaternion(P.q), e = spawnE('agil', P.pos.clone().addScaledVector(f, 600), f); e.fcd = 99; avanzar(0.1); P.tgt = e; P.lock = 1; fire('msl'); avanzar(6); return [e.dead, kills]; })()`,
        );
        igual(r, [true, 1], 'derribo');
      },
    ],
    [
      'lo que se rompe se reconstruye idéntico',
      async (p) => {
        const r = await p.evaluate(
          `(() => { start('combate'); clearWorld(); rebuildCity(); const a = huella(); for (let i = 0; i < 24; i++) boom(V3(wx(1330 + (i % 6) * 18), 14, wz(900 + (i / 6 | 0) * 22)), 1.4); for (const d of G.adsL.slice(0, 3)) for (let y = 6; y < 60; y += 9) boom(V3(d.x, y, d.z), 1.6); crumble('obelisco', V3(wx(1381) + 5, 10, wz(915))); avanzar(9); window.__c = DES.ads.length; const n = DES.n, b = huella(); rebuildCity(); const carteles = window.__c; return [n, Math.abs(b - a), Math.abs(huella() - a), carteles]; })()`,
        );
        entre(r[0], 10, 2000, 'edificios destruidos');
        cierto(r[1] > 1, 'la ciudad no cambió');
        cierto(r[3] > 0, 'no cayó ningún cartel');
        entre(r[2], 0, 0.01, 'diferencia después de reconstruir');
        return `${r[0]} destruidos`;
      },
    ],
  ],
};
