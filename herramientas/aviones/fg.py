"""Lee modelos de FlightGear: archivos .ac (AC3D) y las animaciones de sus .xml.
Ejes de FlightGear: x hacia la cola, y a la derecha, z arriba. Ejes del juego: x derecha, y arriba, z hacia la cola."""
import math, os, re
import xml.etree.ElementTree as ET
import numpy as np


def leer_ac(ruta):
    """lista de objetos con posiciones absolutas en ejes FlightGear"""
    L = open(ruta, encoding='latin1').read().replace('\r', '').split('\n')
    mats, sal, i = [], [], 0

    def txt(l):
        m = re.search(r'"([^"]*)"', l)
        return m.group(1) if m else (l.split() + [''])[1]

    def objeto(i, M):
        o = dict(n='', tex=None, crease=45.0, v=[], s=[])
        loc, rot, hijos = np.zeros(3), np.eye(3), 0
        i += 1
        while i < len(L):
            l = L[i].strip()
            w = l.split()
            if not w:
                i += 1
                continue
            k = w[0]
            if k == 'name': o['n'] = txt(l)
            elif k == 'texture': o['tex'] = txt(l)
            elif k == 'crease': o['crease'] = float(w[1])
            elif k == 'loc': loc = np.array([float(a) for a in w[1:4]])
            elif k == 'rot': rot = np.array([float(a) for a in w[1:10]]).reshape(3, 3)
            elif k == 'data':
                n, c = int(w[1]), 0
                while c < n:
                    i += 1
                    c += len(L[i]) + 1
            elif k == 'numvert':
                n = int(w[1])
                o['v'] = [[float(a) for a in L[i + 1 + j].split()[:3]] for j in range(n)]
                i += n
            elif k == 'numsurf':
                n = int(w[1])
                for _ in range(n):
                    while not L[i].strip().startswith('SURF'): i += 1
                    s = dict(f=int(L[i].split()[1], 16), m=0, r=[])
                    i += 1
                    while True:
                        q = L[i].split()
                        if q[0] == 'mat': s['m'] = int(q[1])
                        elif q[0] == 'refs':
                            c = int(q[1])
                            s['r'] = [(int(a[0]), float(a[1]), float(a[2])) for a in (L[i + 1 + j].split() for j in range(c))]
                            i += c
                            break
                        i += 1
                    o['s'].append(s)
                    i += 1
                i -= 1
            elif k == 'kids':
                hijos = int(w[1])
                i += 1
                break
            i += 1
        N = M @ np.block([[rot.T, loc[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])
        if o['s']:
            v = np.array(o['v'], float).reshape(-1, 3) @ N[:3, :3].T + N[:3, 3]
            o['v'] = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)  # AC3D a FlightGear
            sal.append(o)
        for _ in range(hijos):
            while i < len(L) and not L[i].startswith('OBJECT'): i += 1
            if i >= len(L): break
            i = objeto(i, N)
        return i

    while i < len(L):
        l = L[i]
        if l.startswith('MATERIAL'):
            m = re.search(r'rgb\s+(\S+) (\S+) (\S+).*?emis\s+(\S+) (\S+) (\S+).*?shi\s+(\S+)\s+trans\s+(\S+)', l)
            g = [float(a) for a in m.groups()]
            mats.append(dict(c=g[0:3], e=g[3:6], brillo=g[6], t=g[7]))
            i += 1
        elif l.startswith('OBJECT'): i = objeto(i, np.eye(4))
        else: i += 1
    for o in sal: o['mats'] = mats
    return sal


def rotacion(eje, grados):
    a = math.radians(grados)
    x, y, z = np.array(eje, float) / (np.linalg.norm(eje) or 1)
    c, s, t = math.cos(a), math.sin(a), 1 - math.cos(a)
    return np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y],
                     [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
                     [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])


def abrir(ruta, raiz):
    e = ET.parse(ruta).getroot()
    def inc(n, base):
        for h in list(n):
            f = h.get('include')
            if f:
                p = resolver(f, raiz, base)
                if p:
                    otro = ET.parse(p).getroot()
                    inc(otro, os.path.dirname(p))
                    tiene = {x.tag for x in h}
                    for x in otro:
                        if x.tag not in tiene or x.tag in ('animation', 'model'): h.append(x)
            inc(h, base)
    inc(e, os.path.dirname(ruta))
    f = e.get('include')
    if f:
        p = resolver(f, raiz, os.path.dirname(ruta))
        if p:
            for x in ET.parse(p).getroot(): e.append(x)
    return e


def resolver(p, raiz, base):
    p = re.sub(r'^/?Aircraft/[^/]+/', '', p.strip()) if 'Aircraft/' in p else p.strip()
    for q in (os.path.join(base, p), os.path.join(raiz, p)):
        if os.path.exists(q): return os.path.normpath(q)
    return None


def _n(e, k, d=0.0):
    q = e.find(k) if e is not None else None
    return float(q.text) if q is not None and q.text else d


def _animacion(a):
    t = (a.findtext('type') or '').strip()
    if t not in ('rotate', 'translate', 'spin'): return None
    pr = (a.findtext('property') or '').strip()
    ce, ax = a.find('center'), a.find('axis')
    c = np.array([_n(ce, 'x-m'), _n(ce, 'y-m'), _n(ce, 'z-m')])
    if ax is not None and ax.find('x1-m') is not None:
        p, q = (np.array([_n(ax, f'{k}{j}-m') for k in 'xyz']) for j in (1, 2))
        if t != 'translate' and (ce is None or ce.find('x-m') is None): c = (p + q) / 2
        eje = q - p
    else: eje = np.array([_n(ax, 'x'), _n(ax, 'y'), _n(ax, 'z')])
    tab = [(float(x.findtext('ind')), float(x.findtext('dep'))) for x in a.findall('interpolation/entry')]
    r = dict(t=t[0], p=pr, c=c, e=eje, k=tab, f=_n(a, 'factor', 1.0),
             o=_n(a, 'offset-deg') if t == 'rotate' else _n(a, 'offset-m'))
    lo, hi = a.find('min-deg'), a.find('max-deg')
    r['lim'] = [float(lo.text) if lo is not None else -1e9, float(hi.text) if hi is not None else 1e9]
    return r


def escena(ruta, raiz, M=np.eye(4), previas=(), ruta_n=''):
    """todos los objetos de un modelo y sus submodelos, cada uno con su cadena de animaciones"""
    if ruta.endswith('.ac'):
        ac, anims, modelos = ruta, [], []
    else:
        e = abrir(ruta, raiz)
        p = e.findtext('path')
        ac = resolver(p, raiz, os.path.dirname(ruta)) if p else None
        of = e.find('offsets')
        M = M @ _desp(of)
        anims, modelos = e.findall('animation'), e.findall('model')
    por = {}
    for a in anims:
        r = _animacion(a)
        if r is None: continue
        r['e'] = M[:3, :3] @ r['e']
        r['c'] = M[:3, :3] @ r['c'] + M[:3, 3]
        for o in a.findall('object-name'): por.setdefault((o.text or '').strip(), []).append(r)
    sal = []
    if ac:
        for o in leer_ac(ac):
            o['v'] = o['v'] @ M[:3, :3].T + M[:3, 3]
            o['an'] = list(previas) + por.get(o['n'], [])
            o['ruta'] = ruta_n
            o['dir'] = os.path.dirname(ac)
            sal.append(o)
    for m in modelos:
        n, p = (m.findtext('name') or '').strip(), m.findtext('path')
        q = resolver(p, raiz, os.path.dirname(ruta)) if p else None
        if not q: continue
        sal += escena(q, raiz, M @ _desp(m.find('offsets')), list(previas) + por.get(n, []), ruta_n + '/' + (n or os.path.basename(q)))
    return sal


def _desp(of):
    N = np.eye(4)
    if of is None: return N
    N[:3, 3] = [_n(of, 'x-m'), _n(of, 'y-m'), _n(of, 'z-m')]
    h, p, r = _n(of, 'heading-deg'), _n(of, 'pitch-deg'), _n(of, 'roll-deg')
    N[:3, :3] = rotacion([0, 0, 1], h) @ rotacion([0, 1, 0], p) @ rotacion([1, 0, 0], r)
    return N
