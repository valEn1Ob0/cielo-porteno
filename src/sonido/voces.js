/* --- voces: alarma de cabina, numeral, torre y señalero. Prioridad: 2 alarma, 1 radio, 0 aviso --- */
let vozT = {},
  vozV = null,
  vozP = -1;
function voz(t, gap = 3, who = 0, pr = /isil|Levante|Pérdida|Fuego|Sobrecarga|Velocidad/.test(t) ? 2 : 0) {
  if (!SET.voz || !SET.vol || !SET.volV || typeof speechSynthesis === 'undefined') return;
  const n = performance.now();
  if (n - (vozT[t] || -1e9) < gap * 1000) return;
  if (speechSynthesis.speaking && vozP > pr) return;
  vozT[t] = n;
  try {
    if (!vozV) {
      const v = speechSynthesis.getVoices();
      vozV =
        v.find((q) => /es[-_]AR/i.test(q.lang)) ||
        v.find((q) => /es[-_](MX|419|US)/i.test(q.lang)) ||
        v.find((q) => /^es/i.test(q.lang)) ||
        null;
    }
    const u = new SpeechSynthesisUtterance(t);
    u.lang = vozV ? vozV.lang : 'es-AR';
    if (vozV) u.voice = vozV;
    [u.pitch, u.rate] = [
      [1.1, 1.18],
      [0.78, 1.22],
      [0.95, 1.1],
      [0.62, 1.3],
    ][who];
    u.volume = Math.min(1, SET.vol * SET.volV * 1.25);
    if (speechSynthesis.speaking) speechSynthesis.cancel();
    vozP = pr;
    const len = 0.5 + t.length * 0.062;
    if (AU.on) {
      AU.vzT = AU.c.currentTime + len;
      if (who && AU.L.est) {
        sfx('clic', 0.3, { bus: AU.vz });
        const g = AU.L.est.g,
          a = AU.c.currentTime;
        g.cancelScheduledValues(a);
        g.setTargetAtTime(0.035, a, 0.01);
        g.setTargetAtTime(0, a + len, 0.02);
        g._v = undefined;
        sfx('clic', 0.25, { bus: AU.vz, w: len + 0.02 });
      }
    }
    u.onend = () => {
      vozP = -1;
      if (AU.on) AU.vzT = 0;
    };
    speechSynthesis.speak(u);
  } catch (e) {}
}
/* torre de Aeroparque y señalero del portaaviones durante la aproximacion */
const APX = { k: null, t: 0 };
function stepAprox() {
  if (P.gnd || P.gear < 0.5) {
    if (P.gear < 0.5) APX.k = null;
    return;
  }
  let b = null;
  for (const [x, z, dx, dz, y, k] of [
    [RWY.ax, RWY.az, RWY.dx, RWY.dz, RWY.y, '13'],
    [RWY.bx, RWY.bz, -RWY.dx, -RWY.dz, RWY.y, '31'],
    [CV.x - CV.dx * CV.L * 0.72, CV.z - CV.dz * CV.L * 0.72, CV.dx, CV.dz, CV.y, 'cv'],
  ]) {
    const a = P.pos.x - x,
      c = P.pos.z - z,
      al = -(a * dx + c * dz),
      lat = -a * dz + c * dx;
    if (al < 90 || al > 2600 || Math.abs(lat) > al * 0.4 + 40 || f_.x * dx + f_.z * dz < 0.6) continue;
    if (!b || al < b.al) b = { al, lat, h: P.pos.y - y - GH, k };
  }
  if (!b) return;
  const cv = b.k === 'cv',
    q = cv ? 'Señalero' : 'Torre',
    w = cv ? 3 : 2;
  if (APX.k !== b.k) {
    APX.k = b.k;
    APX.t = T + 4;
    radio(
      q,
      cv
        ? 'Te tengo a la vista, seguí la senda'
        : `Autorizado a aterrizar, pista ${b.k === '13' ? 'uno tres' : 'tres uno'}`,
      w,
    );
    return;
  }
  if (T < APX.t || b.al < 160) return;
  const gs = Math.atan2(b.h, b.al) - 0.061,
    lc = b.lat / b.al,
    v = P.fd.kias;
  const s =
    gs < -0.02
      ? 'Estás bajo, potencia'
      : v < 112
        ? 'Lento, potencia'
        : gs > 0.03
          ? 'Estás alto, bajá un poco'
          : v > 175 && b.al < 1500
            ? 'Muy rápido, reducí'
            : lc > 0.045
              ? 'Vení a la izquierda'
              : lc < -0.045
                ? 'Vení a la derecha'
                : b.al < 700 && !APX.ok
                  ? 'Venís bien, seguí así'
                  : '';
  if (s && (s !== APX.l || T > APX.lt + 10)) {
    APX.t = T + 4.2;
    APX.l = s;
    APX.lt = T;
    APX.ok = /bien/.test(s);
    radio(q, s, w);
  }
}
