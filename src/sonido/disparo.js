/* --- disparo de sonidos --- */
function sfx(k, v = 1, o = {}) {
  if (!AU.on || !AU.B[k] || AU.n > 34) return null;
  const c = AU.c,
    t = c.currentTime + (o.w || 0),
    s = c.createBufferSource(),
    g = c.createGain();
  s.buffer = AU.B[k];
  s.playbackRate.value = (o.r || 1) * (o.x ? 1 : 0.94 + Math.random() * 0.12);
  g.gain.value = v;
  let n = s;
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    n.connect(f);
    n = f;
  }
  n.connect(g);
  n = g;
  if (o.pan != null) {
    const p = c.createStereoPanner();
    p.pan.value = clamp(o.pan, -1, 1);
    n.connect(p);
    n = p;
  }
  n.connect(o.bus || AU.own);
  if (o.rv && AU.rv) {
    const e = c.createGain();
    e.gain.value = o.rv;
    n.connect(e);
    e.connect(AU.rv);
  }
  s.start(t);
  AU.n++;
  s.onended = () => {
    AU.n--;
  };
  return s;
}
const _aR = new THREE.Vector3(),
  _aD = new THREE.Vector3();
/* en el espacio: paneo, atenuacion, absorcion del aire y retardo a 343 m/s */
function snd3(k, p, v = 1, ref = 120, o = {}) {
  if (!AU.on || !p) return;
  _aD.copy(p).sub(camera.position);
  const d = _aD.length(),
    m = d * MPU,
    dl = Math.min(m / 343, o.max || 7);
  let g = (v * ref) / (ref + d);
  if (g < 0.012) return;
  _aR.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const pan = d > 3 ? (_aD.dot(_aR) / d) * 0.85 : 0,
    city = clamp(1 - camera.position.y / 420, 0, 1);
  return sfx(k, g, {
    r: o.r,
    w: dl,
    lp: clamp(17000 * Math.exp(-m / 850), 170, 17000),
    pan,
    bus: o.bus || AU.cab,
    rv: (0.12 + 0.5 * clamp(m / 1600, 0, 1)) * (0.35 + 0.65 * city),
  });
}
function beep(f, d, v = 0.1, w = 0, type = 'triangle') {
  if (!AU.on) return;
  const c = AU.c,
    t = c.currentTime + w,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v * 1.5, t + 0.006);
  g.gain.setValueAtTime(v * 1.5, t + Math.max(0.007, d * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.05);
  o.connect(g);
  g.connect(AU.ui);
  o.start(t);
  o.stop(t + d + 0.07);
}
let uiT = 0;
function uiS(k) {
  const n = performance.now();
  if (n - uiT < 45) return;
  uiT = n;
  if (k === 'foco') beep(620, 0.02, 0.022, 0, 'sine');
  else {
    beep(880, 0.03, 0.035, 0, 'sine');
    beep(1320, 0.05, 0.03, 0.045, 'sine');
  }
}
const SFXT = {};
/* muestras grabadas: se decodifican una vez; los bucles se empalman despues de quitar el relleno del MP3 */
const SMP = {
  b: null,
  loops: {
    mil: 0.3,
    abE: 0.3,
    abI: 0.3,
    cabM: 0.3,
    fresco: 0.3,
    ralenti: 0.3,
    viento: 0.5,
    rueda: 0.25,
    bufet: 0.2,
    grunido: 0.1,
    respira: 0.25,
    ciudad: 0.8,
    hinchada: 0.8,
    olas: 0.8,
    lluvia: 0.5,
    parab: 0.4,
    fuego: 0.4,
    canon: 0.06,
    cohete: 0.3,
    ex14: 0.3,
    ab14: 0.3,
  },
};
async function loadSamples(c) {
  /* las grabaciones van al final de la pagina: el juego arranca antes de que terminen de bajar */
  if (document.readyState === 'loading') await new Promise((r) => addEventListener('DOMContentLoaded', r));
  try {
    SMP.b = SMP.b || JSON.parse($('muestras').textContent);
  } catch (e) {
    SMP.b = {};
  }
  return Promise.all(
    Object.keys(SMP.b).map(async (k) => {
      try {
        const s = atob(SMP.b[k]),
          u = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
        let b = await c.decodeAudioData(u.buffer);
        const x = SMP.loops[k];
        if (x) {
          const sr = b.sampleRate,
            a = b.getChannelData(0),
            p = (0.06 * sr) | 0,
            n0 = a.length - 2 * p,
            m = (x * sr) | 0,
            n = n0 - m,
            o = c.createBuffer(k === 'canon' ? 1 : 2, n, sr),
            d = o.getChannelData(0);
          for (let i = 0; i < n; i++) d[i] = a[p + i];
          for (let i = 0; i < m; i++) {
            const w = i / m;
            d[i] = a[p + i] * Math.sqrt(w) + a[p + n + i] * Math.sqrt(1 - w);
          }
          if (k !== 'canon') {
            const e = o.getChannelData(1),
              h = n >> 1;
            e.set(d.subarray(h));
            e.set(d.subarray(0, h), n - h);
          }
          b = o;
        }
        AU.B[k] = b;
      } catch (e) {
        console.warn('muestra ' + k, e && e.message);
      }
    }),
  );
}
/* sonidos por nombre, con limite de repeticion */
function ev(k, p, s = 1) {
  recEv(k, p, s);
  if (!AU.on) return;
  const n = AU.c.currentTime;
  const lim = (g) => {
    if (n - (SFXT[k] || -9) < g) return true;
    SFXT[k] = n;
    return false;
  };
  switch (k) {
    case 'derrumbe':
      if (lim(0.09)) return;
      snd3('derrumbe' + ((Math.random() * 2) | 0), p, 1.5 * s, 200 * s, { r: clamp(1.12 / Math.sqrt(s), 0.7, 1.3) });
      break;
    case 'roto':
      if (lim(0.05)) return;
      snd3('roto' + ((Math.random() * 2) | 0), p, 0.75 * s, 110);
      break;
    case 'paso':
      snd3('paso', p, 0.34 * s, 14);
      break;
    case 'puerta':
      sfx('puerta', 0.6);
      break;
    case 'choque':
      if (lim(0.12)) return;
      snd3('choque', p, 0.8, 90);
      break;
    case 'despues':
      if (n - (SFXT.al || -99) > 14) {
        SFXT.al = n;
        const q = p.clone();
        setTimeout(
          () => {
            if (state === 'fly') snd3('alarma', q, 0.32, 120);
          },
          1500 + Math.random() * 1500,
        );
      }
      if (n - (SFXT.si || -99) > 40) {
        SFXT.si = n;
        const q = p.clone().add(V3((Math.random() - 0.5) * 700, 0, (Math.random() - 0.5) * 700));
        for (const w of [7, 10.6])
          setTimeout(() => {
            if (state === 'fly') snd3('sirena', q, 0.5, 420);
          }, w * 1000);
      }
      break;
    case 'boom':
      snd3('boom' + ((Math.random() * 3) | 0), p, 1.25 * Math.sqrt(s), 260 * s);
      break;
    case 'agua':
      snd3('agua', p, 1.5 * Math.min(1.7, s), 150 * Math.max(1, s), { r: clamp(1.1 / Math.sqrt(s), 0.65, 1) });
      if (s > 1.2) snd3('agua', p, 0.9, 170, { r: 0.5, w: 0.18 }); // la columna que vuelve a caer
      break;
    case 'misil':
      if (s === 1) sfx('misil', 0.75);
      else snd3('misil', p, 0.9, 130);
      break;
    case 'tiroE':
      snd3('tiro', p, 0.55, 90, { r: 1 });
      break;
    case 'impacto':
      if (lim(0.045)) return;
      sfx('golpe' + ((Math.random() * 3) | 0), 0.65, { pan: (Math.random() - 0.5) * 0.9 });
      break;
    case 'golpazo':
      sfx('golpazo', 0.8);
      sfx('golpe0', 0.5, { w: 0.05, r: 0.55 }); // la estructura que cruje
      break;
    case 'arranca':
      sfx('golpazo', 0.8, { r: 1.25 });
      break;
    case 'bengala':
      for (let i = 0; i < 4; i++) sfx('bengala', 0.6, { w: i * 0.07, pan: i % 2 ? 0.4 : -0.4 });
      break;
    case 'tren':
      sfx('tren', 1.25);
      break;
    case 'traba':
      sfx('golpe1', 0.7, { r: 0.8 });
      sfx('golpe2', 0.35, { w: 0.09, r: 0.6 });
      break;
    case 'cat':
      sfx('catapulta', 0.62, { x: 1 });
      break;
    case 'cable':
      sfx('cable', 0.75);
      sfx('golpazo', 0.45);
      break;
    case 'goma':
      for (const q of [-0.35, 0.35]) sfx('goma', 0.5 * s, { pan: q, w: q > 0 ? 0.03 : 0 });
      break;
    case 'sonico':
      sfx('sonico', p ? 0.7 : 0.55, p ? {} : { lp: 420 });
      break;
    case 'bang':
      sfx('bang', 0.9);
      sfx('bang', 0.5, { w: 0.13, r: 1.1 });
      break;
    case 'eyec':
      sfx('eyec', 1, { x: 1 });
      break;
    case 'apaga':
      sfx('canonFin', 0.5, { r: 0.45 });
      break;
    case 'mata':
      sfx('misil', 0.3, { r: 1.7 });
      break;
    case 'trueno':
      snd3(
        p.distanceTo(camera.position) < 1400 ? 'trueno0' : Math.random() < 0.5 ? 'trueno1' : 'trueno2',
        p,
        2.3,
        1500,
        { max: 12, bus: AU.own },
      );
      break;
    case 'clicR':
      sfx('clic', 0.7);
      sfx('golpe2', 0.22);
      break;
    case 'aro':
      beep(1174, 0.07, 0.07, 0, 'sine');
      beep(1760, 0.16, 0.07, 0.07, 'sine');
      break;
    case 'mal':
      beep(220, 0.16, 0.08);
      beep(174, 0.22, 0.08, 0.12);
      break;
    case 'no':
      beep(180, 0.1, 0.07, 0, 'square');
      break;
    case 'sel':
      beep(1050, 0.03, 0.045, 0, 'sine');
      break;
    case 'baja':
      beep(1318, 0.06, 0.07, 0, 'sine');
      beep(1975, 0.14, 0.06, 0.07, 'sine');
      break;
    case 'caut':
      if (lim(2)) return;
      for (let i = 0; i < 3; i++) {
        beep(740, 0.07, 0.06, i * 0.2);
        beep(988, 0.07, 0.06, i * 0.2 + 0.09);
      }
      break;
  }
}
