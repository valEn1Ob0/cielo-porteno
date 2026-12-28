"""Versión alternativa de los sonidos, toda con grabaciones CC0 y síntesis propia. El juego no la usa hoy.

  python3 herramientas/sonidos/libres.py CARPETA_DE_FUENTES [nombre ...]

CARPETA_DE_FUENTES tiene que tener:
  gse/                        paquete npm game-sound-effects 0.2.6 (sonidos CC0)
  CC0-Public-Domain-Sounds/   repositorio de sonidos CC0 (rubberduck, Kenney, Warfork)

Escribe dist/sonidos-libres/*.mp3 y origen.json. Para usarlos, copiarlos a recursos/sonidos.
Hacen falta ffmpeg, numpy y scipy.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 32000
FTE = sys.argv[1]
SOLO = set(sys.argv[2:])
SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist', 'sonidos-libres')
G = 'gse/package/public/sounds/'
A, Z = G + 'opengameart/', G + 'freesound/'
C = 'CC0-Public-Domain-Sounds/'
BG, HIT, WM, S1, S2 = C + '25-CC0-bang-sfx/', C + '75-cc0-breaking-falling-hit-sfx/bfh1_', C + '100-CC0-wood-metal-SFX/', C + '100-CC0-SFX/', C + '100-cc0-sfx-2/sfx100v2_'
WAR, KEN, AGUA = C + 'warfork-cc0/sounds/weapons/', C + 'sci-fi-sounds/Audio/', C + '40-cc0-water-splash-slime-sfx/'

usado = []


# ---------- herramientas ----------
def L(f, a=0, b=None, r=1.0):
    """grabación mono normalizada; r cambia velocidad y tono juntos"""
    usado.append(f)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(FTE, f), '-ac', '1', '-ar', str(int(SR / r)), '-f', 'f32le', '-'], capture_output=True)
    x = np.frombuffer(p.stdout, np.float32).astype(float)
    assert len(x), f
    x = x[int(a * SR): None if b is None else int(b * SR)]
    return x / max(1e-6, np.abs(x).max())


def R(k):
    return np.random.default_rng(k)


def pasa(x, lo=None, hi=None, o=2):
    if lo:
        x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi:
        x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x)
    return x


def rms(x):
    return np.sqrt((x**2).mean())


def u(x, v=1.0):
    """a nivel RMS v"""
    return x / max(1e-9, rms(x)) * v


def ruido(d, curva, k):
    """ruido con espectro dibujado: curva = [(Hz, dB por octava), ...]"""
    n = int(d * SR)
    X = np.fft.rfft(R(k).standard_normal(n))
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)
    h, db = zip(*curva)
    return u(np.fft.irfft(X * 10 ** (np.interp(np.log(f), np.log(h), db) / 20) / np.sqrt(f), n))


def lento(n, hz, k):
    """variación suave al azar, media 0 y desvío 1"""
    m = max(4, int(n / SR * hz) + 4)
    p = R(k).standard_normal(m)
    y = np.interp(np.linspace(0, m - 1, n), np.arange(m), p)
    y = np.convolve(y, np.hanning(max(3, int(SR / hz / 2))), 'same')
    return (y - y.mean()) / (y.std() + 1e-9)


def vaiven(x, prof, hz, k):
    return x * np.maximum(0.15, 1 + prof * lento(len(x), hz, k))


def crepita(d, porseg, k, hi=5000):
    """chasquido de posquemador: frentes de presión muy bruscos, en ráfagas"""
    n = int(d * SR)
    q = R(k)
    x = np.zeros(n + 400)
    dens = np.clip(1 + 0.8 * lento(n, 9, k + 1), 0.05, None)
    p = np.nonzero(q.random(n) < porseg / SR * dens)[0]
    for i in p:
        a = q.lognormal(0, 0.55)
        m = int(q.uniform(0.0008, 0.0035) * SR)
        t = np.arange(m * 3)
        x[i:i + m * 3] += a * np.exp(-t / m)[: len(x) - i] * np.where(t < m, 1, -0.5)[: len(x) - i]
    return u(pasa(x[:n], 60, hi))


def silbido(d, f0, arm, k, jit=0.004, hz=3):
    """compresor: tono de las aspas y sus múltiplos, apenas inestable"""
    n = int(d * SR)
    f = f0 * (1 + jit * lento(n, hz, k))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(v * np.sin(m * ph + j) * (1 + 0.25 * lento(n, 5, k + j + 9)) for j, (m, v) in enumerate(arm))
    return u(y)


def mezcla(*q):
    n = max(int(t * SR) + len(x) for t, x in q)
    o = np.zeros(n)
    for t, x in q:
        i = int(t * SR)
        o[i:i + len(x)] += x
    return o


def fin(x, d=0.15, i=0.002):
    x = x.copy()
    m, k = min(len(x), int(d * SR)), max(1, int(i * SR))
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    x[:k] *= np.linspace(0, 1, k)
    return x


def cae(x, k, t0=0):
    return x * np.exp(-np.maximum(0, np.arange(len(x)) / SR - t0) * k)


def env(x, pts):
    t, v = zip(*pts)
    return x * np.interp(np.arange(len(x)) / SR, t, v)


def sat(x, g):
    x = x / np.abs(x).max()
    return np.tanh(x * g) / np.tanh(g)


def fuerte(x, db):
    """comprime los picos hasta que el golpe tenga el nivel medio pedido"""
    x = pasa(x, 25)
    a, b = 0.05, 60
    for _ in range(40):
        g = (a * b) ** 0.5
        y = sat(x, g)
        a, b = (g, b) if 20 * np.log10(rms(y) * 0.9) < db else (a, g)
    return y


def sala(x, d=1.6, k=3.2, hi=2600, w=0.3, s=5):
    m = R(s).standard_normal(int(d * SR))
    y = fftconvolve(x, pasa(m, None, hi) * np.exp(-np.arange(len(m)) / SR * k))
    y /= np.abs(y).max()
    z = np.zeros(len(y))
    z[: len(x)] = x / np.abs(x).max()
    return z + y * w


def nivel(x, db):
    """para bucles: nivel medio parejo, sin pasarse del pico"""
    x = pasa(x, 25)
    x = u(x, 10 ** (db / 20))
    p = np.abs(x).max()
    if p > 0.95:
        x = 0.95 * np.tanh(x / 0.95 * 1.05)
        x *= min(1.1, 10 ** (db / 20) / rms(x))
        x = np.clip(x, -0.98, 0.98)
    return x


def repite(x, d, cruce=0.25):
    """alarga una grabación corta cruzando los extremos"""
    m = int(cruce * SR)
    w = np.sin(np.linspace(0, np.pi / 2, m))
    o = x.copy()
    while len(o) < d * SR:
        o[-m:] = o[-m:] * w[::-1] + x[:m] * w
        o = np.concatenate([o, x[m:]])
    return o[: int(d * SR)]


def rocas(n, t0, t1, r0, r1, v, k):
    q = R(k)
    return [(q.uniform(t0, t1), v * q.uniform(0.3, 1) * L(HIT + f'rock_falling_0{q.integers(1, 10)}.ogg', r=q.uniform(r0, r1))) for _ in range(n)]


def onda(d, f0, f1, k, t60=0.5):
    """golpe grave de una explosión: tono que cae más empuje de aire"""
    n = int(d * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 7)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / t60 * 2.2) * np.minimum(1, t / 0.004)


# ---------- sonidos ----------
D = {}


def son(nombre, bucle=False, kbps=56):
    def w(f):
        D[nombre] = (f, bucle, kbps)
        return f
    return w


# --- motores. El chorro es ruido ancho con el máximo entre 100 y 500 Hz; encima va lo que lo distingue
def avion(d, r, k):
    """avión real (CC0) alargado, para la textura grave"""
    return u(repite(L(A + f'airplane-{k}.mp3', 1.5, 11.5, r=r), d, 0.8))


@son('mil', True, 56)
def _():
    d = 5.2
    ch = ruido(d, [(30, -22), (90, -9), (220, -1), (420, 0), (900, -4), (2000, -9), (5000, -18), (12000, -34)], 11)
    return nivel(vaiven(ch, 0.1, 6, 12) + 0.55 * avion(d, 1.7, 1) + 0.16 * crepita(d, 260, 13, 3500) + 0.07 * silbido(d, 2350, [(1, 1), (1.5, 0.4), (2, 0.5)], 14), -14)


@son('abE', True, 56)
def _():
    d = 5.6
    ch = ruido(d, [(30, -16), (70, -6), (140, 0), (260, -1), (600, -5), (1500, -8), (3500, -12), (8000, -23), (14000, -38)], 21)
    return nivel(vaiven(ch, 0.16, 9, 22) + 0.6 * crepita(d, 420, 23, 5200) + 0.5 * avion(d, 1.35, 2) + 0.25 * vaiven(pasa(repite(L(A + 'campfire-1.mp3', 1, 7), d), 60, 900), 0.2, 5, 24), -12)


@son('abI', True, 40)
def _():
    d = 5
    ch = ruido(d, [(30, -10), (60, -4), (110, 0), (200, -1), (320, -12), (700, -26), (2000, -34), (8000, -60)], 31)
    return nivel(vaiven(ch, 0.18, 7, 32) + 0.3 * pasa(crepita(d, 180, 33, 500), 50, 420) + 0.25 * pasa(avion(d, 0.9, 2), None, 260), -14)


@son('cabM', True, 40)
def _():
    d = 6.6
    ch = ruido(d, [(30, -16), (80, -7), (160, -3), (330, 0), (520, -3), (1000, -11), (2500, -17), (6000, -26), (12000, -46)], 41)
    aire = ruido(d, [(200, -20), (700, -4), (1600, 0), (3500, -6), (9000, -26)], 42)
    return nivel(vaiven(ch, 0.09, 4, 43) + 0.2 * aire + 0.07 * silbido(d, 415, [(1, 1), (2, 0.55), (3, 0.3)], 44, 0.002) + 0.03 * silbido(d, 3150, [(1, 1)], 45, 0.002), -14)


@son('fresco', True, 72)
def _():
    d = 4.8
    ch = ruido(d, [(200, -34), (500, -18), (1200, -7), (3000, -2), (5500, 0), (8000, -2), (12000, -8), (15000, -14)], 51)
    return nivel(vaiven(ch, 0.1, 7, 52) + 0.13 * silbido(d, 3300, [(1, 1), (1.33, 0.5), (2, 0.7)], 53) + 0.12 * pasa(crepita(d, 300, 54, 9000), 1200), -17)


@son('ralenti', True, 64)
def _():
    d = 5.4
    w1 = silbido(d, 1480, [(1, 1), (2, 0.6), (3, 0.3), (4, 0.15)], 61, 0.0025, 2)
    w2 = silbido(d, 2890, [(1, 0.8), (1.5, 0.35)], 62, 0.003, 2)
    aire = ruido(d, [(150, -30), (500, -14), (1500, -3), (3000, 0), (6000, -6), (12000, -17)], 63)
    return nivel(0.55 * w1 + 0.3 * w2 + 0.85 * vaiven(aire, 0.07, 3, 64) + 0.28 * pasa(avion(d, 2.4, 1), 200), -17)


@son('ex14', True, 48)
def _():
    d = 5
    ch = ruido(d, [(30, -18), (80, -6), (170, -1), (330, 0), (700, -5), (1600, -12), (4000, -22), (10000, -42)], 71)
    # dos motores casi iguales: el batido lento es la firma del bimotor
    t = np.arange(int(d * SR)) / SR
    return nivel(vaiven(ch, 0.1, 5, 72) * (1 + 0.1 * np.sin(2 * np.pi * 1.0 * t)) + 0.6 * avion(d, 1.45, 1) + 0.09 * silbido(d, 1720, [(1, 1), (1.012, 0.9), (2, 0.4)], 73), -14)


@son('ab14', True, 48)
def _():
    d = 5
    ch = ruido(d, [(30, -10), (60, -2), (120, 0), (240, -1), (500, -4), (1300, -9), (3000, -15), (8000, -30), (13000, -44)], 81)
    return nivel(vaiven(ch, 0.17, 8, 82) + 0.55 * crepita(d, 330, 83, 3800) + 0.5 * avion(d, 1.15, 2), -13)


@son('cohete', True, 56)
def _():
    d = 4.4
    ch = ruido(d, [(40, -8), (90, -1), (200, 0), (500, -4), (1200, -8), (3000, -11), (7000, -18), (13000, -32)], 91)
    q = u(repite(L(WAR + 'rocket_fly_strong.ogg', 0.05, 1.45, r=0.8), d, 0.2))
    return nivel(vaiven(ch, 0.2, 14, 92) + 0.7 * crepita(d, 700, 93, 6000) + 0.35 * q, -15)


# --- aire y cabina
@son('viento', True, 48)
def _():
    d = 7.6
    v4 = u(L(A + 'wind-4.mp3', 1, 1 + d, r=0.62)[: int(d * SR)])
    v4 = u(repite(v4, d, 0.5))
    ch = ruido(d, [(30, -14), (90, -5), (250, -1), (600, 0), (1200, -7), (2500, -20), (6000, -34), (12000, -48)], 101)
    return nivel(vaiven(ch, 0.12, 2.5, 102) + 0.6 * v4, -15)


@son('bufet', True, 40)
def _():
    d = 3.6
    n = int(d * SR)
    golpe = np.clip(1 + 1.1 * lento(n, 26, 111) + 0.5 * np.sin(2 * np.pi * 13 * np.arange(n) / SR + 2 * lento(n, 3, 112)), 0.05, None)
    ch = ruido(d, [(40, -14), (120, -7), (300, 0), (700, -1), (1500, -8), (4000, -16), (10000, -32)], 113)
    vib = u(repite(L(S2 + 'loop_machine_04.ogg', 0.3, 4.2, r=0.7), d, 0.2))
    return nivel(ch * golpe + 0.35 * pasa(vib, 80, 900) * golpe, -16)


@son('grunido', True, 48)
def _():
    d = 4.2
    n = int(d * SR)
    t = np.arange(n) / SR
    # tono áspero de buscador: dos osciladores que se modulan y un batido rápido
    f = 640 * (1 + 0.012 * lento(n, 6, 121))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2.01) * 0.35 + np.sin(ph * 4.02 + 2 * np.sin(2 * np.pi * 47 * t)) * 0.4
    y *= 0.62 + 0.38 * np.sin(2 * np.pi * 31 * t + 1.2 * lento(n, 4, 122))
    return nivel(pasa(u(y) + 0.22 * ruido(d, [(300, -10), (900, 0), (3000, -3), (6000, -20)], 123), 260, 5200), -17)


@son('respira', True, 40)
def _():
    d = 6.9
    n = int(d * SR)
    ent = ruido(d, [(60, -22), (300, -9), (800, 0), (1800, -5), (3200, -3), (6000, -12), (12000, -22)], 131)
    sale = ruido(d, [(60, -10), (200, -6), (450, 0), (1000, -5), (2500, -12), (8000, -26)], 132)
    x = np.zeros(n)
    for t0, a, b in [(0.35, 1.0, 0.8), (3.75, 0.88, 0.9)]:
        t = np.arange(n) / SR - t0
        x += a * ent * np.interp(t, [0, 0.12, 0.7, 1.05, 1.12], [0, 0.8, 1, 0.55, 0]) + b * 0.75 * sale * np.interp(t, [1.4, 1.52, 1.8, 2.6, 2.8], [0, 1, 0.65, 0.14, 0])
    val = [(t, 0.9 * pasa(L(S1 + 'switch_01.ogg', 0, 0.12, r=0.8), 300, 4000)) for t in (0.33, 1.42, 3.73, 4.82)]
    return nivel(mezcla((0, x + 0.035 * ent), *val)[:n], -22)


@son('parab', True, 48)
def _():
    d = 5.3
    ll = u(repite(L(A + 'rain-2.mp3', 0.5, 6.5, r=0.72), d, 0.5))
    n = int(d * SR)
    q, x = R(141), np.zeros(n + 900)
    for i in np.nonzero(q.random(n) < 420 / SR)[0]:  # gotas contra el vidrio
        m = int(q.uniform(0.002, 0.006) * SR)
        t = np.arange(m * 3)
        x[i:i + m * 3] += q.lognormal(0, 0.6) * np.exp(-t / m) * np.sin(2 * np.pi * q.uniform(260, 900) / SR * t)
    return nivel(0.7 * ll + 0.9 * u(x[:n]) + 0.4 * ruido(d, [(80, -16), (250, -3), (700, 0), (2500, -7), (9000, -24)], 142), -15)


@son('rueda', True, 40)
def _():
    d = 3.6
    n = int(d * SR)
    ch = ruido(d, [(28, -10), (60, -1), (110, 0), (200, -2), (450, -12), (1200, -24), (5000, -34)], 151)
    j = [(t, (0.75 + 0.25 * np.sin(t * 7)) * pasa(L(HIT + 'hit_05.ogg', 0, 0.2, r=0.45), 35, 260)) for t in np.arange(0.12, 3.3, 0.41)]
    return nivel(vaiven(ch, 0.22, 11, 152) + 2.2 * mezcla((0, np.zeros(n)), *j)[:n] + 0.2 * pasa(u(repite(L(C + '30-cc0-sfx-loops/rolling.ogg', r=0.7), d, 0.2)), 40, 600), -15)


# --- armas
def cadencia(d, hz, k):
    """cañón rotativo de 100 disparos por segundo: cada uno apenas distinto"""
    n = int(d * SR)
    q = R(k)
    base = [L(BG + f'shot_0{i}.ogg', 0, 0.06, r=1.15) for i in (1, 2, 3)] + [L(A + 'gunshot-2.mp3', 0, 0.06, r=1.3)]
    x = np.zeros(n + SR)
    for i in range(int(d * hz)):
        p = int((i / hz) * SR)
        s = base[i % 4] * q.uniform(0.8, 1.05)
        s = s * np.exp(-np.arange(len(s)) / SR * 85)
        x[p:p + len(s)] += s
    cu = ruido(d, [(80, -12), (200, -2), (400, 0), (1500, -5), (5000, -9), (12000, -24)], k + 1)
    t = np.arange(n) / SR
    zumba = sum(v * np.sin(2 * np.pi * hz * m * t + m) for m, v in [(1, 0.5), (2, 1), (3, 0.9), (4, 0.8), (5, 0.5), (6, 0.35)])
    return u(x[:n]), cu * (0.65 + 0.35 * np.sin(2 * np.pi * hz * t)), u(zumba)


@son('canon', True, 72)
def _():
    a, b, c = cadencia(1.62, 100, 161)  # la duración útil es múltiplo exacto del período
    return nivel(np.tanh(0.8 * (a + 0.6 * b + 0.75 * c)), -9.5)


@son('canonFin')
def _():
    a, b, c = cadencia(0.07, 100, 163)
    return fin(cae(sala(a + 0.5 * b + 0.4 * c, 1.5, 4, 3000, 1.0), 0.6), 0.4)


@son('misil', False, 64)
def _():
    ch = ruido(3.7, [(60, -16), (160, -6), (400, 0), (1200, -1), (3000, -4), (7000, -11), (13000, -24)], 171)
    return fin(mezcla((0, 1.0 * L(WAR + 'rocket_fire_strong.ogg', r=0.8)), (0, 0.8 * L(BG + 'cannon_04.ogg', 0, 0.5, r=0.9)), (0.02, 0.42 * env(ch, [(0, 0), (0.05, 1), (0.5, 0.85), (1.6, 0.42), (3.7, 0.05)])), (0.02, 0.3 * env(crepita(3.7, 800, 172, 7000), [(0, 0), (0.04, 1), (0.8, 0.6), (3.7, 0.02)])), (0.05, 0.5 * L(A + 'whoosh-1.mp3', r=0.8))), 1.2)


@son('cohetes')
def _():
    ch = ruido(1.15, [(80, -14), (200, -4), (700, 0), (2500, -1), (6000, -3), (12000, -16)], 181)
    return fin(mezcla((0, 0.9 * L(WAR + 'rocket_fire_strong.ogg', r=1.15)), (0, 0.6 * L(Z + 'firework-1.mp3', 0, 0.9)), (0.01, 0.5 * env(ch, [(0, 0), (0.03, 1), (0.3, 0.7), (1.15, 0.05)]))), 0.4)


@son('bengala')
def _():
    s = u(ruido(0.9, [(150, -12), (900, -2), (3000, 0), (8000, -2), (14000, -8)], 191), 0.22)
    return fin(mezcla((0, L(BG + 'bang_04.ogg', 0, 0.5, r=0.95)), (0.0, 0.5 * pasa(L(BG + 'cannon_01.ogg', 0, 0.4), None, 400)), (0.02, env(s, [(0, 0), (0.03, 1), (0.35, 0.5), (0.9, 0)])), (0.03, 0.25 * L(Z + 'matchstick-2.mp3', 0, 0.6))), 0.2)


@son('suelta', False, 40)
def _():
    return fin(mezcla((0, pasa(L(WM + 'metal_slam_01.ogg', 0, 0.8, r=0.55), None, 900)), (0.0, 0.9 * onda(0.6, 95, 48, 201, 0.4)), (0.05, 0.35 * L(S1 + 'slam_04.ogg', r=0.6)), (0.12, 0.25 * L(A + 'lever-1.mp3', r=0.7)))[: int(1.1 * SR)], 0.3)


# --- tren, pista y portaaviones
def hidraulica(d, f, k):
    return u(0.6 * silbido(d, f, [(1, 1), (2, 0.6), (3, 0.35), (5, 0.2)], k, 0.01, 4) + 0.8 * ruido(d, [(60, -4), (150, 0), (400, -5), (1500, -9), (5000, -20)], k + 1))


@son('tren', False, 48)
def _():
    h = hidraulica(2.5, 205, 211) * 0.22
    return fin(mezcla((0, L(WM + 'metal_open_01.ogg', r=0.6)), (0, 0.8 * pasa(L(S1 + 'slam_02.ogg', r=0.5), None, 700)), (0.18, env(h, [(0, 0), (0.2, 1), (2.1, 0.9), (2.5, 0)])), (0.3, 0.3 * env(pasa(u(ruido(2.6, [(60, 0), (300, -4), (1500, -14)], 213)), 40, 1500), [(0, 0), (0.5, 0.6), (2.2, 0.8), (2.6, 0)])), (2.7, 1.1 * L(WM + 'metal_slam_01.ogg', r=0.62)), (2.72, 0.9 * onda(0.5, 80, 45, 214, 0.3)), (3.0, 0.5 * L(S1 + 'metal_05.ogg', r=0.7))), 0.3)


@son('goma')
def _():
    sk = L(Z + 'tire_skid-3.mp3', 0.0, 0.75, r=1.05)
    return fin(mezcla((0, 0.9 * onda(0.35, 110, 52, 221, 0.25)), (0, 0.6 * L(HIT + 'hit_08.ogg', r=0.6)), (0.015, 0.75 * fin(sk, 0.35)), (0.03, 0.35 * fin(L(Z + 'tire_skid-1.mp3', 0, 0.6), 0.3))), 0.2)


@son('cable')
def _():
    ras = env(u(pasa(repite(L(C + '30-cc0-sfx-loops/saw.ogg', 0.1, 2.0, r=0.7), 1.7, 0.2), 300), 0.25), [(0, 0), (0.05, 1), (0.8, 0.6), (1.7, 0)])
    return fin(mezcla((0, onda(0.6, 85, 38, 231, 0.45)), (0, 0.7 * L(WM + 'metal_slam_01.ogg', r=0.5)), (0.04, ras), (0.05, 0.3 * env(silbido(1.9, 610, [(1, 1), (1.5, 0.5), (2.7, 0.3)], 232, 0.03, 6), [(0, 0), (0.03, 0.35), (0.7, 0.16), (1.9, 0)])), (0.3, 0.4 * L(A + 'chain-1.mp3'))), 0.4)


@son('catapulta')
def _():
    d = 2.05
    vap = u(ruido(d, [(200, -12), (900, -4), (3000, 0), (9000, -1), (15000, -5)], 241), 0.2)
    emp = u(ruido(d, [(30, -4), (70, 0), (150, -3), (500, -12), (2000, -22)], 242), 0.32)
    sube = [(0, 0.35), (0.1, 0.5), (d, 1)]
    return fin(sat(mezcla((0, 0.8 * L(BG + 'cannon_05.ogg', r=0.7)), (0, 0.7 * onda(0.7, 70, 34, 243, 0.5)), (0, env(vap, sube)), (0, env(emp, sube)), (0.1, 0.2 * L(A + 'steam_whistle-2.mp3', 0, 1.0, r=0.5)), (2.0, 1.2 * L(WM + 'metal_slam_01.ogg', r=0.5)), (2.0, 1.0 * L(BG + 'cannon_03.ogg', r=0.6)), (2.05, 0.5 * L(HIT + 'metal_falling_03.ogg', r=0.7))), 1.4), 0.5)


@son('eyec')
def _():
    ch = ruido(1.1, [(80, -10), (250, -2), (800, 0), (3000, -1), (8000, -9)], 251)
    return fin(mezcla((0, 0.9 * L(BG + 'cannon_03.ogg', r=0.9)), (0, 0.6 * L(HIT + 'glass_breaking_03.ogg', r=0.9)), (0.02, 0.5 * L(WM + 'metal_open_01.ogg', r=1.1)), (0.16, 0.45 * env(ch, [(0, 0), (0.03, 1), (0.6, 0.7), (1.1, 0)])), (0.16, 0.8 * L(WAR + 'rocket_fire_strong.ogg', r=0.7)), (1.2, 0.45 * fin(L(A + 'whoosh-3.mp3', r=0.6), 0.3)))[: int(2.7 * SR)], 0.5)


@son('bang', False, 48)
def _():
    return fin(sat(mezcla((0, L(BG + 'cannon_02.ogg', 0, 0.55, r=0.8)), (0, 0.9 * onda(0.55, 105, 45, 261, 0.3)), (0.07, 0.6 * pasa(L(BG + 'bang_08.ogg', 0, 0.4, r=0.6), None, 900)), (0.02, 0.3 * L(Z + 'firework-3.mp3', 0, 0.4, r=0.7)))[: int(0.6 * SR)], 1.3), 0.2)


# --- impactos en el avión
for i, (f, r, h) in enumerate([('metal_hit_02', 0.95, 'hit_03'), ('metal_hit_04', 0.9, 'hit_07'), ('metal_hit_06', 0.85, 'hit_11')]):
    @son(f'golpe{i}')
    def _(f=f, r=r, h=h):
        return fin(mezcla((0, L(HIT + f + '.ogg', r=r)), (0, 0.7 * pasa(L(HIT + h + '.ogg', r=0.7), None, 1200)), (0.004, 0.25 * L(HIT + 'glass_hit_01.ogg', 0, 0.15, r=0.7))), 0.12)


def choquefuerte(r=1.0):
    return mezcla((0, L(A + 'car_crash-2.mp3', r=0.6 * r)), (0, 0.7 * L(A + 'ground_slam-3.mp3', r=0.6 * r)), (0.05, 0.6 * L(WM + 'metal_slam_01.ogg', r=0.6 * r)), (0.15, 0.45 * L(HIT + 'metal_falling_04.ogg', r=0.6 * r)))


@son('golpazo')
def _():
    return fin(sat(mezcla((0, choquefuerte()), (0, 0.8 * L(BG + 'cannon_03.ogg', r=0.7)), (0, 0.7 * onda(0.8, 90, 36, 271, 0.5)), (0.25, 0.3 * L(A + 'chain-2.mp3', r=0.8)), (0.1, 0.35 * L(HIT + 'metal_falling_01.ogg', r=0.75)))[: int(1.65 * SR)], 1.5), 0.5)


# --- explosiones
def bola(d, k, g):
    """bola de fuego: rugido que arranca de golpe y se apaga rodando"""
    x = ruido(d, [(25, -4), (50, 0), (110, -1), (250, -6), (700, -11), (2500, -14), (8000, -17), (14000, -24)], k)
    ag = pasa(x, 900)  # los agudos se apagan mucho antes que los graves
    x = x - ag * (1 - np.exp(-np.arange(len(x)) / SR * 2.6 / g))
    return u(vaiven(x, 0.28, 8, k + 1), 0.3) * np.interp(np.arange(len(x)) / SR, [0, 0.02, 0.25, 1.0 * g, d], [0, 1, 0.75, 0.32, 0])


def trueno(a, b, r):
    return L(A + 'thunder-1.mp3', a, b, r=r)


@son('boom0', False, 64)
def _():
    return fin(sat(mezcla((0, 0.9 * L(BG + 'cannon_05.ogg', r=0.6)), (0, 0.8 * L(WAR + 'rocket_strong_explosion.ogg', r=0.62)), (0, onda(1.2, 78, 30, 281, 0.8)), (0, bola(4, 282, 1)), (0.12, 0.45 * pasa(trueno(0, None, 0.8), None, 900)), *rocas(9, 0.5, 2.4, 0.6, 0.9, 0.12, 1))[: int(4.1 * SR)], 1.7), 0.9)


@son('boom1', False, 64)
def _():
    return fin(sat(mezcla((0, 0.9 * L(BG + 'bang_03.ogg', r=0.6)), (0, 0.85 * L(WAR + 'gren_strong_explosion1.ogg', r=0.5)), (0.02, 0.6 * L(BG + 'fw_01.ogg', r=0.55)), (0, onda(1.2, 88, 32, 291, 0.7)), (0, bola(4.1, 292, 1.1)), (0.15, 0.4 * pasa(trueno(0.3, None, 0.9), None, 900)), *rocas(9, 0.5, 2.6, 0.5, 0.9, 0.12, 2))[: int(4.15 * SR)], 1.7), 0.9)


@son('boom2', False, 64)
def _():
    return fin(sat(mezcla((0, 0.9 * L(BG + 'cannon_02.ogg', r=0.5)), (0.03, 0.8 * L(S1 + 'explosion.ogg', r=0.5)), (0, 1.1 * onda(1.6, 66, 25, 301, 1.1)), (0, 1.1 * bola(4.6, 302, 1.4)), (0.2, 0.5 * pasa(trueno(0, None, 0.65), None, 700)), *rocas(12, 0.6, 3, 0.5, 0.8, 0.14, 3))[: int(4.6 * SR)], 1.8), 1)


@son('agua')
def _():
    esp = u(ruido(3.2, [(80, -12), (300, -5), (1200, 0), (4000, -2), (10000, -7)], 311), 0.2)
    return fin(sat(mezcla((0, 1.0 * onda(0.9, 75, 32, 312, 0.6)), (0, 0.8 * L(A + 'ground_slam-4.mp3', r=0.5)), (0.02, 0.8 * L(AGUA + 'splash_01.ogg', r=0.55)), (0.08, 0.6 * L(AGUA + 'splash_09.ogg', r=0.5)), (0.05, env(esp, [(0, 0), (0.12, 1), (0.8, 0.55), (3.2, 0)])), (0.3, 0.4 * L(A + 'ocean_wave-4.mp3', 0, 3.2)))[: int(3.6 * SR)], 1.25), 0.6)


# --- tormenta: un trueno real y retumbos propios detrás
def retumbo(d, k):
    x = ruido(d, [(25, -7), (55, 0), (120, -1), (250, -6), (600, -16), (2000, -32), (8000, -60)], k)
    e = np.clip(0.5 + 0.55 * lento(len(x), 1.6, k + 1) + 0.25 * lento(len(x), 5, k + 2), 0.04, None)
    return u(x * e, 0.25)


@son('trueno0', False, 40)
def _():
    d = 7.7
    return fin(mezcla((0, 0.75 * L(BG + 'fw_01.ogg', r=0.6)), (0.0, 0.5 * L(BG + 'bang_06.ogg', r=0.5)), (0.03, 0.9 * trueno(0, None, 0.85)), (0.4, 0.9 * env(retumbo(d - 0.4, 321), [(0, 0.2), (0.5, 1), (3, 0.6), (d, 0)]))), 1.5)


@son('trueno1', False, 32)
def _():
    d = 9.5
    return fin(mezcla((0, 0.9 * trueno(0, None, 0.6)), (2.6, 0.45 * trueno(0.4, None, 0.5)), (0, 1.0 * env(retumbo(d, 331), [(0, 0.5), (1.2, 1), (5, 0.55), (d, 0)])))[: int(d * SR)], 2)


@son('trueno2', False, 40)
def _():
    d = 8.1
    return fin(mezcla((0.2, 0.8 * trueno(0, None, 0.72)), (1.7, 0.5 * trueno(0.2, None, 0.95)), (0, 0.8 * env(retumbo(d, 341), [(0, 0.3), (0.9, 1), (4, 0.5), (d, 0)]))), 1.5)


def derrumbe(k, d):
    rum = ruido(d + 3.6, [(25, -5), (50, 0), (120, -1), (300, -5), (800, -13), (3000, -24)], k)
    rum = u(vaiven(rum, 0.4, 7, k + 1), 0.3)
    q = R(k)
    piezas = [(q.uniform(0, d), q.uniform(0.3, 0.8) * L(A + f'ground_slam-{q.integers(1, 6)}.mp3', r=q.uniform(0.45, 0.8))) for _ in range(9)]
    vid = [(q.uniform(0, d * 0.7), 0.22 * L(HIT + f'glass_breaking_0{q.integers(1, 7)}.ogg', r=q.uniform(0.7, 1))) for _ in range(5)]
    return fin(sat(mezcla((0, 1.2 * env(rum, [(0, 0.25), (0.5, 0.8), (1.6, 1), (d, 0.55), (d + 1.8, 0.2), (d + 3.6, 0)])), (0.15, 0.5 * choquefuerte(0.9)), (1.0, 0.6 * choquefuerte(0.7)), *piezas, *vid, *rocas(38, 0.1, d + 2.4, 0.5, 1.0, 0.42, k + 9))[: int(6.5 * SR)], 1.5), 0.9)


son('derrumbe0')(lambda: derrumbe(21, 2.6))
son('derrumbe1')(lambda: derrumbe(33, 3.4))


# --- ciudad y clima: grabaciones casi sin tocar
@son('ciudad', True, 48)
def _():
    return nivel(L(Z + 'traffic-5.mp3', 0.3, 10.2), -17)


@son('hinchada', True, 56)
def _():
    return nivel(L(A + 'crowd-1.mp3', 1, 13), -15)


@son('olas', True, 48)
def _():
    o = [L(A + f'ocean_wave-{i}.mp3') for i in (1, 4, 3, 2)]
    return nivel(mezcla((0, fin(o[0], 1, 0.4)), (2.4, fin(o[1], 1, 0.5)), (4.8, fin(o[2], 0.8, 0.5)), (6.2, fin(o[3], 0.8, 0.4)), (1.3, 0.5 * fin(o[2], 0.8, 0.5))), -19)


@son('lluvia', True, 56)
def _():
    return nivel(L(A + 'rain-2.mp3', 0.5, 8), -17)


@son('fuego', True, 48)
def _():
    return nivel(L(A + 'campfire-1.mp3', 0.5, 7.5), -20)


@son('tiro')
def _():
    return fin(L(A + 'gunshot-2.mp3', 0, 1.3), 0.4)


@son('roto0')
def _():
    return fin(mezcla((0, L(HIT + 'rock_breaking_02.ogg', r=0.75)), (0, 0.7 * L(A + 'ground_slam-1.mp3', r=0.8)), *rocas(7, 0.05, 0.9, 0.7, 1.1, 0.6, 5), (0.05, 0.35 * L(HIT + 'glass_breaking_06.ogg'))), 0.4)


@son('roto1')
def _():
    return fin(mezcla((0, L(A + 'ground_slam-2.mp3', r=0.7)), (0, 0.6 * L(HIT + 'rock_breaking_03.ogg', r=0.7)), *rocas(7, 0.05, 1.1, 0.6, 1.0, 0.6, 6), (0.1, 0.4 * L(HIT + 'glass_falling_02.ogg'))), 0.4)


@son('choque')
def _():
    return fin(L(A + 'car_crash-1.mp3'), 0.2)


@son('alarma', False, 40)
def _():
    a = L(A + 'car_horn-1.mp3')
    return fin(np.concatenate([np.concatenate([fin(a[: int(0.32 * SR)], 0.03), np.zeros(int(0.22 * SR))]) for _ in range(6)]), 0.05)


@son('sirena', False, 40)
def _():
    return fin(L(A + 'siren-1.mp3', 3.2, 7.2), 0.6, 0.3)


# ---------- salida ----------
FUERZA = dict(boom0=-11.5, boom1=-11.5, boom2=-11, golpazo=-14, golpe0=-19, golpe1=-19, golpe2=-19, bang=-13.5, agua=-16.5, derrumbe0=-15, derrumbe1=-14.5, trueno0=-17.5, trueno1=-17, trueno2=-19, misil=-16.5, cohetes=-16, bengala=-16, canonFin=-21, tren=-15.5, cable=-19, goma=-16, eyec=-18.5, catapulta=-15, suelta=-14.5)
os.makedirs(SAL, exist_ok=True)
po = os.path.join(SAL, 'origen.json')
origen = json.load(open(po)) if os.path.exists(po) else {}
for k, (f, bucle, br) in D.items():
    if SOLO and k not in SOLO:
        continue
    usado.clear()
    x = f()
    if not bucle:
        x = fuerte(x, FUERZA[k]) if k in FUERZA else pasa(x, 25)
        x = x / np.abs(x).max() * 0.9
    assert np.isfinite(x).all(), k
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{br}k', os.path.join(SAL, k + '.mp3')], input=x.astype(np.float32).tobytes(), capture_output=True)
    assert p.returncode == 0, p.stderr
    origen[k] = {'licencia': 'CC0', 'grabaciones': sorted(set(usado)), 'sintesis': True}
json.dump(dict(sorted(origen.items())), open(po, 'w'), indent=1, ensure_ascii=False)
print(len(D), 'sonidos')
