/* ===== Audio: grabaciones reales mezcladas por capas, sonidos en 3D con retardo real, radio, alarmas y musica =====
   Este juego se publica con la misma licencia que las grabaciones de los cazas, GNU GPL v2.
   Cazas (motor, postcombustion, cañon M61, misiles, tren, truenos): proyectos F-16 y F-14 de FlightGear, licencia GNU GPL v2.
   F-16: github.com/NikolaiVChr/f16, sonidos de Carsten "GEED" Brueggmann, Timi "MrChillStorm" y colaboradores.
   F-14: github.com/FGMEMBERS/f-14b, Richard Harrison, Enrique Laso, Alexis Bory y Anders Gidenstam.
   Ciudad, publico, olas, lluvia, fuego, explosiones, vidrios y escombros: grabaciones CC0 de OpenGameArt, Freesound y Kenney. */
const AU = { on: false, B: {}, L: {}, em: [], n: 0 };
const ASR = 32000;
/* --- banco de sonidos: se calculan una vez, de a uno, sin trabar la pantalla --- */
const SND = (() => {
  let sd = 90210;
  const rn = () => {
      sd ^= sd << 13;
      sd ^= sd >>> 17;
      sd ^= sd << 5;
      return (sd >>> 0) / 2147483648 - 1;
    },
    r1 = () => rn() * 0.5 + 0.5;
  const lpk = (f) => 1 - Math.exp((-6.28318 * f) / ASR);
  const mk = (d, fn) => {
    const a = new Float32Array((d * ASR) | 0);
    fn(a, a.length);
    return a;
  };
  const norm = (a, p = 0.9) => {
    let m = 1e-6;
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
    const k = p / m;
    for (let i = 0; i < a.length; i++) a[i] *= k;
    return a;
  };
  const fade = (a, i0 = 0.002, o = 0.05) => {
    const n = (i0 * ASR) | 0,
      m = Math.min(a.length, (o * ASR) | 0);
    for (let i = 0; i < n; i++) a[i] *= i / n;
    for (let i = 0; i < m; i++) a[a.length - 1 - i] *= i / m;
    return a;
  };
  const seam = (a, d = 0.4) => {
    const m = (d * ASR) | 0,
      n = a.length - m,
      b = a.slice(0, n);
    for (let i = 0; i < m; i++) {
      const k = i / m;
      b[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k);
    }
    return b;
  };
  /* ruido con pasabajos movil: fc(t), env(t) */
  const nz = (a, fc, env, v = 1, hp = 0, t0 = 0, t1 = 99) => {
    let y = 0,
      z = 0,
      h = 0,
      k = 0;
    const kh = hp ? lpk(hp) : 0,
      i0 = (t0 * ASR) & ~31,
      i1 = Math.min(a.length, t1 * ASR);
    for (let i = i0; i < i1; i++) {
      const t = i / ASR;
      if (!(i & 31)) k = lpk(fc(t));
      y += (rn() - y) * k;
      z += (y - z) * k;
      let o = z;
      if (kh) {
        h += (o - h) * kh;
        o -= h;
      }
      a[i] += o * env(t) * v;
    }
  };
  const tone = (a, f, env, v = 1) => {
    let ph = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / ASR;
      ph += (6.28318 * f(t)) / ASR;
      a[i] += Math.sin(ph) * env(t) * v;
    }
  };
  const modes = (a, F, v, t0 = 0) => {
    const o = (t0 * ASR) | 0;
    for (const [f, d, g] of F) {
      const p = r1() * 6;
      for (let i = o; i < a.length; i++) {
        const t = (i - o) / ASR;
        const e = Math.exp(-t * d);
        if (e < 0.001) break;
        a[i] += Math.sin(6.28318 * f * t + p) * e * g * v;
      }
    }
  };
  const pops = (a, rate, env, d, v) => {
    let p = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / ASR;
      if (r1() < rate(t) / ASR) p = (r1() < 0.5 ? -1 : 1) * (0.25 + 0.75 * r1() ** 3) * env(t);
      a[i] += p * v * (rn() * 0.6 + 0.4);
      p *= Math.exp(-d / ASR);
    }
  };
  const sat = (a, k) => {
    for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k);
  };
  const X = Math.exp,
    G = {
      rosa: () =>
        mk(6.4, (a) => {
          let b0 = 0,
            b1 = 0,
            b2 = 0;
          for (let i = 0; i < a.length; i++) {
            const w = rn();
            b0 = 0.99765 * b0 + w * 0.099;
            b1 = 0.963 * b1 + w * 0.2965;
            b2 = 0.57 * b2 + w * 1.0526;
            a[i] = b0 + b1 + b2 + w * 0.1848;
          }
        }),
      pardo: () =>
        mk(6.4, (a) => {
          let y = 0;
          for (let i = 0; i < a.length; i++) {
            y = y * 0.9975 + rn() * 0.05;
            a[i] = y;
          }
        }),
      crepita: () =>
        mk(3.4, (a) => {
          pops(
            a,
            () => 95,
            () => 1,
            520,
            1,
          );
          let y = 0;
          const k = lpk(2600);
          for (let i = 0; i < a.length; i++) {
            y += (a[i] - y) * k;
            a[i] = y;
          }
        }),
      fuego: () =>
        mk(3.4, (a) => {
          pops(
            a,
            () => 26,
            () => 1,
            900,
            0.8,
          );
          nz(
            a,
            () => 420,
            (t) => 0.5 + 0.4 * Math.sin(t * 9) * Math.sin(t * 5.3),
            1.6,
          );
        }),
      lluvia: () =>
        mk(3.4, (a) => {
          pops(
            a,
            () => 620,
            () => 1,
            2600,
            0.5,
          );
          nz(
            a,
            () => 7000,
            () => 0.25,
            0.5,
            1800,
          );
        }),
      ciudad: () =>
        mk(6.4, (a) => {
          nz(
            a,
            () => 520,
            (t) => 0.7 + 0.3 * Math.sin(t * 1.9) * Math.sin(t * 0.83),
            2.2,
            70,
          );
          tone(
            a,
            (t) => 82 + 9 * Math.sin(t * 0.98),
            () => 0.05,
          );
          for (const [t0, f, d] of [
            [1.1, 415, 0.22],
            [1.45, 415, 0.3],
            [4.2, 520, 0.16],
          ])
            tone(
              a,
              () => f,
              (t) => (t > t0 && t < t0 + d ? 0.035 : 0),
            );
        }),
      hinchada: () =>
        mk(6.4, (a) => {
          let y = [0, 0, 0],
            z = [0, 0, 0];
          const F = [430, 820, 1500];
          for (let i = 0; i < a.length; i++) {
            const t = i / ASR,
              w = rn();
            for (let q = 0; q < 3; q++) {
              const c = 2 * Math.cos((6.28318 * F[q] * (1 + 0.05 * Math.sin(t * (1.7 + q)))) / ASR),
                r = 0.985;
              const o = w * 0.1 + c * r * y[q] - r * r * z[q];
              z[q] = y[q];
              y[q] = o;
            }
            a[i] = (y[0] + y[1] * 0.8 + y[2] * 0.35) * (0.7 + 0.3 * Math.max(0, Math.sin(t * 6.283 * 1.875)));
          }
        }),
      olas: () =>
        mk(6.4, (a) =>
          nz(
            a,
            (t) => 700 + 500 * Math.sin(t * 1.0),
            (t) => 0.35 + 0.65 * Math.sin(t * 1.0) ** 2,
            1,
            160,
          ),
        ),
      estatica: () =>
        mk(1.6, (a) =>
          nz(
            a,
            () => 3200,
            (t) => 0.6 + 0.4 * Math.sin(t * 31) * Math.sin(t * 7),
            1,
            700,
          ),
        ),
      canon: () =>
        mk(1, (a) => {
          for (let s = 0; s < 100; s++) {
            const o = ((s * 0.01 + rn() * 0.0006) * ASR) | 0,
              g = 0.82 + r1() * 0.25,
              m = (0.0098 * ASR) | 0;
            let y = 0;
            for (let i = 0; i < m; i++) {
              const t = i / ASR,
                w = rn();
              y += (w - y) * 0.45;
              const q = (o + i + a.length) % a.length;
              a[q] += (y * X(-t * 330) * 1.2 + Math.sin(6.28318 * 165 * t) * X(-t * 190) * 0.9) * g;
            }
          }
          sat(a, 1.4);
        }),
      canonFin: () =>
        mk(1.1, (a) => {
          nz(
            a,
            (t) => 1800 * X(-t * 4) + 150,
            (t) => X(-t * 5),
            2.2,
          );
          tone(
            a,
            (t) => 420 * X(-t * 1.6) + 60,
            (t) => X(-t * 3.2) * 0.16,
          );
        }),
      tiro: () =>
        mk(0.5, (a) => {
          nz(
            a,
            (t) => 5200 * X(-t * 22) + 240,
            (t) => X(-t * 17),
            2,
          );
          tone(
            a,
            (t) => 150 * X(-t * 9) + 50,
            (t) => X(-t * 20),
            0.8,
          );
          sat(a, 1.5);
        }),
      chasquido: () =>
        mk(0.12, (a) => {
          for (let i = 0; i < 50; i++) a[i] = 1 - i / 25;
          nz(
            a,
            () => 9000,
            (t) => X(-t * 70),
            0.7,
            1500,
          );
        }),
      golpe0: () =>
        mk(0.7, (a) => {
          nz(
            a,
            (t) => 6000 * X(-t * 40) + 400,
            (t) => X(-t * 38),
            1.6,
          );
          modes(
            a,
            [
              [312, 9, 0.5],
              [797, 14, 0.4],
              [1310, 18, 0.32],
              [2240, 26, 0.22],
              [3480, 34, 0.14],
            ],
            0.8,
          );
        }),
      golpe1: () =>
        mk(0.7, (a) => {
          nz(
            a,
            (t) => 7000 * X(-t * 50) + 300,
            (t) => X(-t * 45),
            1.7,
          );
          modes(
            a,
            [
              [238, 8, 0.5],
              [640, 12, 0.42],
              [1105, 17, 0.3],
              [1890, 24, 0.25],
              [2950, 30, 0.15],
            ],
            0.8,
          );
        }),
      golpe2: () =>
        mk(0.6, (a) => {
          nz(
            a,
            (t) => 4500 * X(-t * 36) + 260,
            (t) => X(-t * 30),
            1.8,
          );
          modes(
            a,
            [
              [182, 10, 0.6],
              [455, 15, 0.4],
              [990, 20, 0.25],
            ],
            0.8,
          );
        }),
      golpazo: () =>
        mk(2.2, (a) => {
          nz(
            a,
            (t) => 2600 * X(-t * 7) + 90,
            (t) => X(-t * 4.2),
            3,
          );
          tone(
            a,
            (t) => 72 * X(-t * 2) + 26,
            (t) => X(-t * 3.5),
            0.9,
          );
          modes(
            a,
            [
              [96, 2.2, 0.3],
              [143, 2.8, 0.25],
              [231, 4, 0.2],
              [420, 7, 0.14],
              [880, 12, 0.1],
            ],
            0.9,
            0.02,
          );
          pops(
            a,
            (t) => (t > 0.1 ? 60 * X(-t * 2) : 0),
            () => 0.5,
            700,
            0.5,
          );
          sat(a, 1.6);
        }),
      boom0: () => bm(3.6, 1),
      boom1: () => bm(3.2, 1.35),
      boom2: () => bm(4, 0.75),
      misil: () =>
        mk(2.6, (a) => {
          nz(
            a,
            (t) => 500 + 5200 * X(-Math.abs(t - 0.16) * 3.2),
            (t) => Math.min(1, t * 26) * X(-t * 1.7),
            2.4,
            160,
          );
          nz(
            a,
            (t) => 3600 * X(-t * 30) + 120,
            (t) => X(-t * 16),
            2,
          );
          sat(a, 1.25);
        }),
      bengala: () =>
        mk(0.7, (a) => {
          tone(
            a,
            (t) => 190 * X(-t * 14) + 55,
            (t) => X(-t * 24),
            0.9,
          );
          nz(
            a,
            (t) => 2600 * X(-t * 10) + 500,
            (t) => X(-t * 26),
            1.8,
          );
          nz(
            a,
            () => 8000,
            (t) => Math.min(1, t * 12) * X(-t * 7) * 0.35,
            1,
            3000,
          );
        }),
      tren: () =>
        mk(1.9, (a) => {
          const e = (t) => sstep(0, 0.12, t) * (1 - sstep(1.35, 1.5, t));
          tone(
            a,
            (t) => 118 + 26 * sstep(0, 0.5, t),
            (t) => e(t) * 0.22,
          );
          tone(
            a,
            (t) => 236 + 52 * sstep(0, 0.5, t),
            (t) => e(t) * 0.14,
          );
          tone(
            a,
            (t) => 1180 + 420 * sstep(0, 0.7, t),
            (t) => e(t) * 0.05,
          );
          nz(
            a,
            () => 900,
            (t) => e(t) * 0.5,
            1,
            200,
          );
          for (const t0 of [0.02, 1.44, 1.52]) {
            modes(
              a,
              [
                [88, 16, 0.7],
                [176, 20, 0.5],
                [390, 30, 0.3],
                [840, 44, 0.16],
              ],
              t0 ? 0.9 : 0.35,
              t0,
            );
          }
        }),
      catapulta: () =>
        mk(3, (a) => {
          nz(
            a,
            (t) => 900 + 5200 * sstep(0, 1.9, t),
            (t) => Math.min(1, t * 9) * (1 - sstep(1.9, 2.15, t)) * (0.35 + (0.65 * t) / 2),
            1.7,
            220,
          );
          tone(
            a,
            (t) => 34 + 46 * t,
            (t) => Math.min(1, t * 12) * (1 - sstep(1.9, 2.05, t)) * 0.5,
          );
          nz(
            a,
            (t) => 1500 * X(-t * 12) + 70,
            (t) => X(-t * 8),
            3,
          );
          modes(
            a,
            [
              [62, 6, 0.9],
              [124, 8, 0.5],
              [310, 14, 0.3],
              [720, 20, 0.15],
            ],
            1,
            1.98,
          );
          sat(a, 1.4);
        }),
      cable: () =>
        mk(1.7, (a) => {
          let p = 0;
          for (let i = 0; i < a.length; i++) {
            const t = i / ASR,
              f = 1500 * X(-t * 1.5) + 260;
            p += (6.28318 * f * (1 + 0.02 * rn())) / ASR;
            a[i] = Math.sin(p + Math.sin(p * 1.51) * 1.4) * X(-t * 2.6) * 0.32;
          }
          nz(
            a,
            (t) => 2200 * X(-t * 5) + 80,
            (t) => X(-t * 5),
            2.4,
          );
          tone(
            a,
            () => 46,
            (t) => X(-t * 4),
            0.8,
          );
        }),
      goma: () =>
        mk(0.42, (a) => {
          let p = 0;
          for (let i = 0; i < a.length; i++) {
            const t = i / ASR;
            p += (6.28318 * (1150 - 900 * t) * (1 + 0.05 * rn())) / ASR;
            a[i] =
              Math.sin(p + 1.8 * Math.sin(p * 0.5)) *
              (Math.sin(6.28318 * 92 * t) * 0.4 + 0.6) *
              Math.min(1, t * 90) *
              X(-t * 9) *
              0.5;
          }
          nz(
            a,
            () => 3000,
            (t) => X(-t * 13),
            0.7,
            600,
          );
          tone(
            a,
            (t) => 90 - 60 * t,
            (t) => X(-t * 18),
            0.8,
          );
        }),
      agua: () =>
        mk(2.4, (a) => {
          nz(
            a,
            (t) => 3400 * X(-t * 2.4) + 380,
            (t) => Math.min(1, t * 60) * X(-t * 2.1),
            2,
            90,
          );
          pops(
            a,
            (t) => 160 * X(-t * 1.5),
            () => 0.5,
            1500,
            0.35,
          );
        }),
      trueno0: () => th(8, 1),
      trueno1: () => th(7, 0),
      sonico: () =>
        mk(2.4, (a) => {
          for (const t0 of [0, 0.105]) {
            const o = (t0 * ASR) | 0,
              m = (0.016 * ASR) | 0;
            for (let i = 0; i < m; i++) a[o + i] += (1 - (2 * i) / m) * 1.2;
          }
          let y = 0;
          const k = lpk(900);
          for (let i = 0; i < a.length; i++) {
            y += (a[i] - y) * k;
            a[i] = y;
          }
          nz(
            a,
            (t) => 340 * X(-t * 2) + 50,
            (t) => X(-t * 2.4),
            1.8,
          );
        }),
      bang: () =>
        mk(0.8, (a) => {
          nz(
            a,
            (t) => 1300 * X(-t * 18) + 70,
            (t) => X(-t * 9),
            3,
          );
          tone(
            a,
            (t) => 96 * X(-t * 6) + 34,
            (t) => X(-t * 9),
            1,
          );
          sat(a, 2);
        }),
      eyec: () =>
        mk(2.4, (a) => {
          nz(
            a,
            (t) => 5200 * X(-t * 14) + 140,
            (t) => X(-t * 9),
            3,
          );
          nz(
            a,
            () => 1500,
            (t) => sstep(0.12, 0.2, t) * (1 - sstep(0.7, 1.1, t)),
            2,
            120,
          );
          nz(
            a,
            (t) => 3500,
            (t) => sstep(0.9, 1.4, t) * X(-(t - 0.9) * 1.5) * 0.7,
            0.8,
            700,
          );
          sat(a, 1.5);
        }),
      paso: () =>
        mk(0.16, (a) => {
          nz(
            a,
            (t) => 1500 * X(-t * 40) + 240,
            (t) => X(-t * 46) + 0.35 * X(-((t - 0.05) ** 2) * 9000),
            1.6,
            90,
          );
        }),
      puerta: () =>
        mk(0.42, (a) => {
          nz(
            a,
            (t) => 900 * X(-t * 22) + 130,
            (t) => X(-t * 24) + 0.5 * X(-((t - 0.035) ** 2) * 60000),
            2,
          );
          tone(
            a,
            (t) => 118 - 70 * t,
            (t) => X(-t * 17),
            0.9,
          );
          modes(a, [[640, 34, 0.18]]);
        }),
      clic: () =>
        mk(0.06, (a) => {
          nz(
            a,
            () => 4200,
            (t) => X(-t * 120),
            1.5,
            500,
          );
          modes(
            a,
            [
              [1900, 120, 0.4],
              [880, 90, 0.3],
            ],
            1,
          );
        }),
      eco: () =>
        mk(2.1, (a) => {
          let y = 0;
          for (let i = 0; i < a.length; i++) {
            const t = i / ASR;
            y += (rn() - y) * lpk(5200 * X(-t * 2.4) + 300);
            a[i] = y * X(-t * 3.1) * 0.5;
          }
          for (const [t0, g] of [
            [0.052, 0.9],
            [0.091, 0.7],
            [0.148, 0.6],
            [0.226, 0.42],
            [0.35, 0.3],
            [0.52, 0.2],
          ])
            for (let i = 0; i < 60; i++) a[((t0 * ASR) | 0) + i] += rn() * g * X(-i / 18);
        }),
    };
  const bm = (d, k) =>
    mk(d, (a) => {
      nz(
        a,
        (t) => 7000 * X(-t * 60) + 300,
        (t) => X(-t * 34),
        2.4,
      );
      nz(
        a,
        (t) => (1300 * X(-t * 3.4) + 62) * k,
        (t) => X(-t * (2 / k + 0.4)),
        4.2,
      );
      tone(
        a,
        (t) => (66 * X(-t * 2.6) + 27) * k,
        (t) => X(-t * 2.7),
        0.9,
      );
      pops(
        a,
        (t) => (t > 0.14 ? 120 * X(-t * 1.5) : 0),
        (t) => X(-t * 0.9),
        800,
        0.35,
      );
      sat(a, 1.7);
    });
  const th = (d, near) =>
    mk(d, (a) => {
      if (near)
        for (let q = 0; q < 7; q++) {
          const o = q * 0.035 + r1() * 0.05;
          nz(
            a,
            (t) => (t < o ? 200 : 5200 * X(-(t - o) * 18) + 200),
            (t) => (t < o ? 0 : X(-(t - o) * 22)),
            1.2 - q * 0.11,
            0,
            o,
            o + 0.3,
          );
        }
      const N = 11;
      for (let q = 0; q < N; q++) {
        const o = (near ? 0.1 : 0) + (q / N) * d * 0.62 + r1() * 0.4,
          g = (1 - q / N) * (0.5 + r1()),
          s = 1.6 + r1() * 2;
        const fc = 90 + r1() * 170;
        nz(
          a,
          () => fc,
          (t) => (t < o ? 0 : Math.min(1, (t - o) * 14) * X(-(t - o) * s) * g),
          3.4,
          0,
          o,
          o + 5 / s,
        );
      }
      sat(a, 1.2);
    });
  const loops = new Set(['rosa', 'pardo', 'crepita', 'fuego', 'lluvia', 'ciudad', 'hinchada', 'olas', 'estatica']);
  const pri = [
      'rosa',
      'pardo',
      'crepita',
      'canon',
      'canonFin',
      'boom0',
      'misil',
      'golpe0',
      'eco',
      'bang',
      'bengala',
      'clic',
      'estatica',
    ],
    names = [...pri, ...Object.keys(G).filter((k) => !pri.includes(k))],
    C = {};
  /* adelanta el calculo mientras se mira el menu */ const pre = () => {
    const k = names.find((q) => !C[q]);
    if (!k) return;
    C[k] = gen(k);
    setTimeout(pre, 25);
  };
  const gen = (k) => {
    let a = G[k]();
    if (loops.has(k)) a = seam(a);
    else if (k !== 'canon' && k !== 'eco') fade(a);
    return norm(a);
  };
  return {
    names,
    gen,
    get: (k) => {
      const a = C[k] || gen(k);
      C[k] = a;
      return a;
    },
    pre,
    loops,
  };
})();

function initAudio(ext) {
  if (AU.on) {
    AU.c.resume && AU.c.resume();
    return;
  }
  try {
    const c = (AU.c = ext || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })),
      gn = (v, to) => {
        const g = c.createGain();
        g.gain.value = v;
        to && g.connect(to);
        return g;
      };
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -5;
    lim.knee.value = 4;
    lim.ratio.value = 14;
    lim.attack.value = 0.002;
    lim.release.value = 0.16;
    /* ultimo resguardo: por encima de 0,8 redondea en vez de cortar, asi una explosion fuerte no raspa */
    const red = c.createWaveShaper(),
      cv = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = (i / 1024 - 1) * 2,
        a = Math.abs(x);
      cv[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19));
    }
    red.curve = cv;
    const mitad = gn(0.5, red); // la curva cubre hasta el doble de lo normal
    lim.connect(mitad);
    red.connect(c.destination);
    AU.lim = lim;
    /* lo que no se oye pero empuja al limitador se corta antes: asi una explosion no aplasta al resto */
    const pa = c.createBiquadFilter();
    pa.type = 'highpass';
    pa.frequency.value = 38;
    pa.connect(lim);
    AU.m = gn(SET.vol, pa);
    AU.sfx = gn(1, AU.m);
    AU.pz = gn(1, AU.sfx);
    AU.cab = c.createBiquadFilter();
    AU.cab.type = 'lowpass';
    AU.cab.frequency.value = 18000;
    AU.cab.Q.value = 0.4;
    AU.cabG = gn(1, AU.pz);
    AU.cab.connect(AU.cabG);
    AU.own = gn(1, AU.pz);
    AU.vz = gn(1, AU.m);
    AU.ui = gn(1, AU.m);
    AU.mus = gn(0, AU.m);
    AU.duck = gn(1, AU.mus);
    AU.on = true;
    const todo = SND.names.slice(),
      smp = loadSamples(c);
    AU.ready = smp;
    const one = () => {
        const k = todo.shift();
        try {
          mk1(k);
        } catch (e) {
          console.warn('audio ' + k, e);
        }
      },
      mk1 = (k) => {
        const a = SND.get(k),
          st = SND.loops.has(k),
          b = c.createBuffer(st ? 2 : 1, a.length, ASR);
        b.copyToChannel(a, 0);
        if (st) {
          const h = a.length >> 1,
            d = b.getChannelData(1);
          d.set(a.subarray(h));
          d.set(a.subarray(0, h), a.length - h);
        }
        AU.B[k] = b;
        if (k === 'eco') {
          {
            /* la convolucion exige la frecuencia del contexto */ const m = ((a.length * c.sampleRate) / ASR) | 0,
              r = c.createBuffer(2, m, c.sampleRate);
            for (let q = 0; q < 2; q++) {
              const d = r.getChannelData(q);
              for (let i = 0; i < m; i++) {
                const x = (i * ASR) / c.sampleRate,
                  j = x | 0;
                d[i] = lerp(a[j], a[Math.min(j + 1, a.length - 1)], x - j) * (q && (i >> 7) & 1 ? -1 : 1);
              }
            }
            AU.eco = r;
          }
          AU.rv = c.createConvolver();
          AU.rv.buffer = AU.eco;
          AU.rvG = gn(0.5, AU.cab);
          AU.rv.connect(AU.rvG);
        }
      };
    const sin = () => {
      for (let i = todo.length - 1; i >= 0; i--) if (AU.B[todo[i]]) todo.splice(i, 1);
    };
    if (ext) {
      smp.then(() => {
        sin();
        while (todo.length) one();
        layers();
      });
    } else {
      const go = () => {
        const t = performance.now();
        while (todo.length && performance.now() - t < 9) one();
        if (todo.length) setTimeout(go, 12);
        else layers();
      };
      smp.then(() => {
        sin();
        go();
      });
    }
    if (!ext && !AU.ev) {
      AU.ev = 1;
      document.addEventListener('visibilitychange', () => {
        if (AU.c && AU.c.suspend) document.hidden ? AU.c.suspend() : AU.c.resume();
      });
      document.addEventListener('focusin', (e) => {
        if (state !== 'fly' && e.target.matches && e.target.matches('button,select,input')) uiS('foco');
      });
      document.addEventListener(
        'click',
        (e) => {
          if (e.target.closest && e.target.closest('button') && state !== 'fly') uiS('ok');
        },
        true,
      );
    }
  } catch (e) {
    AU.on = false;
    console.warn('audio', e);
  }
}
/* capas continuas */
function layers() {
  const c = AU.c,
    L = AU.L,
    B = AU.B;
  if (L.ron) return;
  const lay = (k, buf, type, f, q, bus, rate = 1) => {
    if (!B[buf]) return;
    const s = c.createBufferSource();
    s.buffer = B[buf];
    s.loop = true;
    s.playbackRate.value = rate;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(fl);
    fl.connect(g);
    g.connect(bus);
    s.start(0, Math.random() * Math.max(0, s.buffer.duration - 0.1));
    L[k] = { f: fl.frequency, g: g.gain, r: s.playbackRate };
  };
  lay('ron', 'pardo', 'lowpass', 170, 0.5, AU.own);
  for (const [k, b] of [
    ['mil', 'mil'],
    ['fre', 'fresco'],
    ['ral', 'ralenti'],
    ['abE', 'abE'],
    ['abI', 'abI'],
    ['cab', 'cabM'],
    ['via', 'viento'],
    ['e14', 'ex14'],
    ['b14', 'ab14'],
  ])
    lay(k, b, 'lowpass', 15000, 0.3, AU.own);
  lay('vie', 'rosa', 'bandpass', 900, 0.5, AU.own, 1.1);
  lay('sil', 'rosa', 'highpass', 4200, 0.5, AU.own);
  lay('aire', 'rosa', 'bandpass', 1900, 0.5, AU.own, 0.9);
  lay('sac', 'pardo', 'lowpass', 46, 1.6, AU.own, 1.6);
  lay('buf', 'bufet', 'lowpass', 2600, 0.5, AU.own, 0.8);
  lay('tra', 'rueda', 'lowpass', 2400, 0.5, AU.own);
  lay('res', 'respira', 'highpass', 220, 0.5, AU.own);
  lay('agu', 'rosa', 'bandpass', 1500, 9, AU.own);
  lay('gru', 'grunido', 'lowpass', 5200, 0.5, AU.ui);
  lay('fue', 'fuego', 'lowpass', 6000, 0.5, AU.own);
  lay('llu', 'parab', 'highpass', 90, 0.5, AU.own);
  lay('llE', 'lluvia', 'highpass', 200, 0.5, AU.own);
  lay('ciu', 'ciudad', 'lowpass', 5000, 0.5, AU.cab);
  lay('hin', 'hinchada', 'lowpass', 6000, 0.5, AU.cab);
  lay('ola', 'olas', 'lowpass', 6000, 0.5, AU.cab);
  lay('est', 'estatica', 'bandpass', 1700, 0.7, AU.vz);
  const o = c.createOscillator(),
    g = c.createGain(),
    f = c.createBiquadFilter();
  o.type = 'square';
  f.type = 'lowpass';
  f.frequency.value = 3200;
  g.gain.value = 0;
  o.connect(f);
  f.connect(g);
  g.connect(AU.ui);
  o.start();
  L.ala = { f: o.frequency, g: g.gain };
  /* otros aviones y misiles: emisores con Doppler */ for (let i = 0; i < 4; i++) {
    const f = c.createBiquadFilter(),
      p = c.createStereoPanner(),
      mk = (b) => {
        const s = c.createBufferSource();
        s.buffer = B[b] || B.rosa;
        s.loop = true;
        const g = c.createGain();
        g.gain.value = 0;
        s.connect(g);
        g.connect(f);
        s.start(0, i * 0.7);
        return { g: g.gain, r: s.playbackRate };
      };
    f.type = 'lowpass';
    f.Q.value = 0.4;
    f.connect(p);
    p.connect(AU.cab);
    AU.em.push({ j: mk('mil'), c: mk('cohete'), f: f.frequency, p: p.pan, o: null });
  }
}
