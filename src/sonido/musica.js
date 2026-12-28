/* --- musica original, 3-3-2 en re menor, con bandoneon sintetico. La intensidad sigue a la accion --- */
const MUS = { st: 0, t: 0, i: 0, w: null, bpm: 112 };
const MCH = [
  [38, 62, 65, 69, 76],
  [33, 60, 64, 67, 72],
  [34, 58, 65, 69, 74],
  [33, 61, 64, 67, 73],
  [41, 60, 65, 69, 76],
  [36, 60, 64, 67, 74],
  [34, 58, 62, 65, 72],
  [33, 61, 64, 67, 70],
];
const MEL = [
  [0, 69, 6],
  [6, 74, 2],
  [8, 76, 3],
  [11, 77, 5],
  [16, 76, 3],
  [19, 74, 3],
  [22, 72, 2],
  [24, 74, 8],
  [32, 70, 6],
  [38, 74, 2],
  [40, 79, 3],
  [43, 77, 5],
  [48, 76, 6],
  [54, 73, 2],
  [56, 69, 6],
  [64, 81, 3],
  [67, 79, 3],
  [70, 77, 2],
  [72, 76, 3],
  [75, 77, 5],
  [80, 79, 6],
  [86, 76, 2],
  [88, 72, 8],
  [96, 74, 3],
  [99, 77, 3],
  [102, 82, 2],
  [104, 81, 6],
  [110, 79, 2],
  [112, 77, 3],
  [115, 76, 3],
  [118, 74, 2],
  [120, 73, 8],
];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function nota(k, m, t, d, v) {
  const c = AU.c,
    g = c.createGain(),
    f = c.createBiquadFilter();
  f.connect(g);
  g.connect(AU.duck);
  f.type = 'lowpass';
  const osc = (type, fr, dt = 0) => {
    const o = c.createOscillator();
    if (type === 'ban') o.setPeriodicWave(MUS.w);
    else o.type = type;
    o.frequency.value = fr;
    o.detune.value = dt;
    o.connect(f);
    o.start(t);
    o.stop(t + d + 0.5);
    return o;
  };
  if (k === 'ban') {
    f.type = 'peaking';
    f.frequency.value = 1050;
    f.Q.value = 0.8;
    f.gain.value = 5;
    osc('ban', hz(m), -5);
    osc('ban', hz(m), 6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.035);
    g.gain.linearRampToValueAtTime(v * 0.72, t + d * 0.5);
    g.gain.linearRampToValueAtTime(v * 0.9, t + d);
    g.gain.setTargetAtTime(0, t + d, 0.045);
    if (AU.rv) {
      const e = c.createGain();
      e.gain.value = 0.22;
      g.connect(e);
      if (!AU.mrv) {
        AU.mrv = c.createConvolver();
        AU.mrv.buffer = AU.eco;
        const z = c.createGain();
        z.gain.value = 0.7;
        AU.mrv.connect(z);
        z.connect(AU.duck);
      }
      e.connect(AU.mrv);
    }
  } else if (k === 'bajo') {
    osc('sawtooth', hz(m));
    osc('square', hz(m - 12), 4);
    f.Q.value = 5;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(170, t + 0.2);
    g.gain.setValueAtTime(v, t);
    g.gain.setValueAtTime(v, t + d * 0.7);
    g.gain.setTargetAtTime(0, t + d * 0.7, 0.03);
  } else if (k === 'arp') {
    osc('square', hz(m));
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(600, t + 0.14);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
  } else {
    osc('sawtooth', hz(m), -9);
    osc('sawtooth', hz(m), 8);
    f.frequency.value = 520 + MUS.i * 700;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + d * 0.35);
    g.gain.setTargetAtTime(0, t + d * 0.85, 0.22);
  }
}
function perc(k, t, v) {
  const c = AU.c,
    g = c.createGain();
  g.connect(AU.duck);
  if (k === 'bom') {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(43, t + 0.12);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.3);
    return;
  }
  const s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    d = k === 'hat' ? 0.045 : 0.16;
  s.buffer = AU.B.rosa;
  f.type = k === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = k === 'hat' ? 7000 : 1700;
  f.Q.value = 0.6;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f);
  f.connect(g);
  s.start(t, Math.random() * 4, d + 0.02);
}
function stepMus() {
  if (!AU.B.rosa || !AU.B.eco || !SET.volM || !SET.vol) return;
  const c = AU.c,
    now = c.currentTime;
  if (!MUS.w) {
    const im = new Float32Array([0, 1, 0.75, 0.9, 0.5, 0.62, 0.4, 0.34, 0.2, 0.22, 0.12, 0.1, 0.06]);
    MUS.w = c.createPeriodicWave(new Float32Array(im.length), im);
  }
  let I = 0;
  if (state === 'menu') I = 0.3;
  else if (state === 'fin' || state === 'dead') I = 0.08;
  else if (state === 'fly') {
    const near =
      E.some((e) => !e.dead && e.k !== 'dron' && e.pos.distanceTo(P.pos) < 2600) ||
      GT.some((g) => !g.dead && g.pos.distanceTo(P.pos) < 1300) ||
      MS.some((m) => !m.own);
    I = near ? 1 : MI && !MI.end ? (MI.m.id === 'rasante' ? 0.8 : 0.5) : mode === 'combate' ? 0.5 : 0;
  }
  if (state !== 'pause') MUS.i += clamp(I - MUS.i, -0.012, 0.03);
  if (MUS.hold > now) return;
  const s16 = 60 / MUS.bpm / 4;
  if (MUS.t < now - 0.3) {
    MUS.t = now + 0.08;
    MUS.st = Math.ceil(MUS.st / 16) * 16;
  }
  while (MUS.t < now + 0.22) {
    const st = MUS.st++,
      t = MUS.t,
      b = st & 127,
      q = st & 15,
      ch = MCH[b >> 4],
      i = MUS.i,
      menu = state === 'menu',
      pz = state === 'pause' ? 0.5 : 1,
      tr = q === 0 || q === 3 || q === 6 || q === 8 || q === 11 || q === 14;
    MUS.t += s16;
    if (i < 0.03) continue;
    if (q === 0) for (let k = 1; k < 4; k++) nota('col', ch[k], t, s16 * 15, 0.02 * pz * Math.min(1, 0.5 + i));
    if (tr && i > 0.2) {
      const o = q === 6 || q === 14 ? 12 : q === 11 ? 7 : 0;
      nota('bajo', ch[0] + o, t, s16 * (q === 6 || q === 14 ? 1.6 : 2.4), (menu ? 0.055 : 0.035 + 0.06 * i) * pz);
    }
    if (i > 0.42 && !menu)
      nota('arp', ch[1 + [0, 2, 1, 3, 2, 1, 3, 2][st & 7]] + (st & 8 ? 12 : 0), t, 0.1, 0.012 + 0.014 * i);
    if (i > 0.62 && !menu) {
      if (q === 0 || q === 6 || q === 8 || (q === 11 && i > 0.9)) perc('bom', t, 0.34 * i);
      if (q === 4 || q === 12 || (b > 122 && q % 2)) perc('caja', t, 0.3 * i);
      if (!(q & 1) || i > 0.9) perc('hat', t, q & 2 ? 0.05 : 0.085);
    } else if (i > 0.4 && !menu && !(q & 3)) perc('hat', t, 0.04);
    if (menu && (q === 3 || q === 6 || q === 11 || q === 14))
      for (let k = 1; k < 4; k++) nota('ban', ch[k], t, s16 * 1.1, 0.009);
    const sec = (st >> 7) & 1;
    if ((menu && !sec) || (i > 0.85 && !menu && sec))
      for (const n of MEL) if (n[0] === b) nota('ban', n[1], t, n[2] * s16 * 0.92, menu ? 0.04 : 0.034);
  }
}
function fanfarria(ok) {
  if (!AU.on || !MUS.w || !SET.volM) return;
  const t = AU.c.currentTime + 0.05;
  MUS.hold = t + 4.2;
  if (ok) {
    [
      [0, 62],
      [0.16, 66],
      [0.32, 69],
      [0.48, 74],
      [0.8, 73],
      [0.96, 74],
      [1.12, 78],
    ].forEach(([w, m]) => nota('ban', m, t + w, m === 78 ? 1.9 : 0.15, 0.06));
    for (const m of [50, 57, 62, 66, 69]) nota('ban', m, t + 1.12, 1.9, 0.028);
    nota('bajo', 38, t, 1, 0.1);
    nota('bajo', 38, t + 1.12, 1.9, 0.11);
    perc('bom', t, 0.5);
    perc('bom', t + 1.12, 0.6);
    perc('caja', t + 1.12, 0.4);
  } else {
    [
      [0, 69],
      [0.36, 68],
      [0.72, 65],
      [1.2, 62],
    ].forEach(([w, m]) => nota('ban', m, t + w, m === 62 ? 2 : 0.34, 0.05));
    for (const m of [38, 53, 57]) nota('ban', m, t + 1.2, 2, 0.03);
    nota('bajo', 38, t + 1.2, 1.9, 0.1);
  }
}
