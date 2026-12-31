"""Pasa los modelos GPL de FlightGear al formato del juego.
Uso: python3 herramientas/aviones/convertir.py <carpeta con f-14b, f16, MiG-29 y Mirage-2000> [modelo...]
Deja en recursos/aviones un .bin (geometria, piezas y bisagras) y un .webp (texturas juntas) por modelo."""
import ctypes, json, math, os, re, struct, sys, zlib
import numpy as np
from PIL import Image
import meshoptimizer as mo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fg import escena
from recetas import RECETAS

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SAL = os.path.join(RAIZ, 'recursos', 'aviones')
G = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)  # de ejes FlightGear a ejes del juego


def reducir(des, idx, vp, at, meta, error):
    """simplifica sin mover vertices: conserva texturas y normales"""
    from meshoptimizer._loader import lib
    z, f, u = ctypes.c_size_t, ctypes.POINTER(ctypes.c_float), ctypes.POINTER(ctypes.c_uint)
    q = lib.meshopt_simplifyWithAttributes
    q.restype = z
    q.argtypes = [u, u, z, f, z, z, f, z, f, z, ctypes.c_void_p, z, ctypes.c_float, ctypes.c_uint, ctypes.c_void_p]
    pe = np.ones(at.shape[1], np.float32)
    vp, at = np.ascontiguousarray(vp), np.ascontiguousarray(at)
    return q(des.ctypes.data_as(u), idx.ctypes.data_as(u), len(idx), vp.ctypes.data_as(f), len(vp), 12, at.ctypes.data_as(f), 4 * at.shape[1],
             pe.ctypes.data_as(f), at.shape[1], None, meta, error, 0, None)


def orejas(p):
    """triangula un poligono plano, tambien concavo"""
    n = len(p)
    if n == 3: return [(0, 1, 2)]
    nm = sum(np.cross(p[i], p[(i + 1) % n]) for i in range(n))
    k = int(np.argmax(np.abs(nm)))
    a, b = [(1, 2), (2, 0), (0, 1)][k]
    q = p[:, [a, b]] * (1 if nm[k] > 0 else -1) if False else np.stack([p[:, a], p[:, b]], 1)
    s = 1 if nm[k] > 0 else -1
    cr = lambda u, v, w: s * ((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]))
    if all(cr(q[i - 1], q[i], q[(i + 1) % n]) >= -1e-12 for i in range(n)): return [(0, i, i + 1) for i in range(1, n - 1)]
    ix, r = list(range(n)), []
    while len(ix) > 3:
        for i in range(len(ix)):
            u, v, w = ix[i - 1], ix[i], ix[(i + 1) % len(ix)]
            if cr(q[u], q[v], q[w]) <= 1e-12: continue
            if any(cr(q[u], q[v], q[t]) >= 0 and cr(q[v], q[w], q[t]) >= 0 and cr(q[w], q[u], q[t]) >= 0
                   for t in ix if t not in (u, v, w) and not any(np.allclose(q[t], q[z]) for z in (u, v, w))): continue
            r.append((u, v, w))
            ix.pop(i)
            break
        else:
            r += [(ix[0], ix[i], ix[i + 1]) for i in range(1, len(ix) - 1)]
            return r
    return r + [tuple(ix)]


def valor(a, x):
    """grados o metros de una animacion para el valor x de su propiedad"""
    if a['k']:
        k = a['k']
        v = float(np.interp(x, [i for i, _ in k], [d for _, d in k]))
        if not a.get('soloTabla'): v = v
    else: v = x * a['f'] + a['o']
    return min(max(v, a['lim'][0]), a['lim'][1])


def rot(e, g):
    from fg import rotacion
    return rotacion(e, g)


def objeto(o, rec):
    """triangulos sueltos con normales segun el angulo de quiebre"""
    P, UV, C, F = [], [], [], []
    for s in o['s']:
        if s['f'] & 15 or len(s['r']) < 3: continue
        ii = [r[0] for r in s['r']]
        p = o['v'][ii]
        for t in orejas(p):
            q = p[list(t)]
            if np.linalg.norm(np.cross(q[1] - q[0], q[2] - q[0])) < 1e-9: continue
            P.append(q)
            UV.append([(s['r'][j][1], s['r'][j][2]) for j in t])
            C.append(o['mats'][s['m']]['c'])
    if not P: return None
    P, UV, C = np.array(P), np.array(UV), np.array(C)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    ar = np.linalg.norm(fn, axis=1, keepdims=True)
    fu = fn / ar
    lim = math.cos(math.radians(min(o['crease'], rec.get('quiebre', 50))))
    mapa = {}
    for i in range(len(P)):
        for j in range(3): mapa.setdefault(tuple(np.round(P[i, j], 4)), []).append(i)
    N = np.zeros_like(P)
    for i in range(len(P)):
        for j in range(3):
            v = np.zeros(3)
            for k in mapa[tuple(np.round(P[i, j], 4))]:
                if fu[i] @ fu[k] >= lim: v += fn[k]
            N[i, j] = v / (np.linalg.norm(v) or 1)
    return P, N, UV, C


def empacar(cajas, W, H):
    """acomoda rectangulos en W x H por estantes; devuelve posiciones o None"""
    orden = sorted(range(len(cajas)), key=lambda i: (-cajas[i][1], -cajas[i][0]))
    libre, pos = [(0, 0, W, H)], [None] * len(cajas)
    for i in orden:
        w, h = cajas[i]
        mejor = None
        for r in libre:
            if r[2] >= w and r[3] >= h:
                c = min(r[2] - w, r[3] - h)
                if mejor is None or c < mejor[0]: mejor = (c, r)
        if mejor is None: return None
        x, y = mejor[1][:2]
        pos[i] = (x, y)
        nuevo = []
        for r in libre:
            if x >= r[0] + r[2] or x + w <= r[0] or y >= r[1] + r[3] or y + h <= r[1]:
                nuevo.append(r)
                continue
            if x > r[0]: nuevo.append((r[0], r[1], x - r[0], r[3]))
            if x + w < r[0] + r[2]: nuevo.append((x + w, r[1], r[0] + r[2] - x - w, r[3]))
            if y > r[1]: nuevo.append((r[0], r[1], r[2], y - r[1]))
            if y + h < r[1] + r[3]: nuevo.append((r[0], y + h, r[2], r[1] + r[3] - y - h))
        libre = [a for a in nuevo if not any(a is not b and b[0] <= a[0] and b[1] <= a[1] and b[0] + b[2] >= a[0] + a[2] and b[1] + b[3] >= a[1] + a[3] and (a != b or nuevo.index(b) < nuevo.index(a)) for b in nuevo)]
    return pos


def buscar(tex, d, base, rec):
    t = rec.get('texturas', {}).get(os.path.basename(tex))
    for q in ([os.path.join(base, t)] if t else []) + [os.path.join(d, tex), os.path.join(base, 'Models', tex), os.path.join(d, os.path.basename(tex)), os.path.join(base, 'Models', 'Cockpit', os.path.basename(tex)), os.path.join(base, 'Models', 'Cockpit', 'Textures', os.path.basename(tex))]:
        if os.path.exists(q): return os.path.normpath(q)
    return None


def convertir(nombre, fuentes):
    rec = RECETAS[nombre]
    base = os.path.join(fuentes, rec['proyecto'])
    todos = []
    for r in rec['escenas']:
        r, pre = r if isinstance(r, tuple) else (r, '')
        todos += escena(os.path.join(base, r), base, ruta_n=pre)
    prop, PR = rec['propiedades'], []
    # piezas que el modelo original solo escondia: se mueven con la bisagra de otra
    for rx, de, k in rec.get('prestar', []):
        a = next(o for o in todos if re.search(de, o['ruta'] + '/' + o['n']))['an']
        a = [q for q in a if 'position-norm' in q['p']][k]
        for o in todos:
            if re.search(rx, o['ruta'] + '/' + o['n']): o['an'] = [a] + o['an']
    desp = np.array(rec.get('corrimiento', [0, 0, 0]), float)
    lista, falta = [], set()
    for o in todos:
        id_ = o['ruta'] + '/' + o['n']
        if 'fuera' in o: continue
        if rec.get('solo') and not re.search(rec['solo'], id_): continue
        if re.search(rec['sin'], id_) or (o['tex'] and rec.get('sinTex') and re.search(rec['sinTex'], o['tex'])): continue
        if 'filtro' in rec and not rec['filtro'](o, id_): continue
        m = o['mats'][o['s'][0]['m']]
        vidrio = bool(re.search(rec.get('vidrio', '^$'), id_))
        if m['t'] > 0.3 and not vidrio and not o['tex']: continue
        g = objeto(o, rec)
        if g is None: continue
        P, N, UV, C = g
        cad = []
        for a in o['an']:
            p = prop.get(a['p'])
            if p is None:
                falta.add(a['p'])
                p = 0.0
            if isinstance(p, (int, float)):  # propiedad fija: se aplica aca y no viaja
                v = valor(a, p)
                e = a['e'] / (np.linalg.norm(a['e']) or 1)
                R, t = (np.eye(3), e * v) if a['t'] == 't' else (rot(e, v), None)
                if t is None: t = a['c'] - R @ a['c']
                if abs(v) > 1e-9: cad.append(dict(t='m', R=R, d=t))
            elif np.linalg.norm(a['e']) > 1e-9: cad.append(dict(a, p=p))
        # lo fijo que queda al final de la cadena se hornea en los vertices
        while cad and cad[-1]['t'] == 'm':
            a = cad.pop()
            P, N = P @ a['R'].T + a['d'], N @ a['R'].T
        clase = 0
        for k, (rx, cl) in enumerate(rec.get('clases', [])):
            if re.search(rx, id_): clase = cl; break
        corte = 0
        for rx, c in rec.get('corte', []):
            if re.search(rx, id_): corte = c; break
        for rx, c in rec.get('color', []):
            if re.search(rx, id_): C = np.tile(np.array(c, float), (len(C), 1)); break
        else:
            if o['tex']: C = np.ones_like(C)
        C = np.asarray(C, float) ** 2.2  # los colores van en luz lineal
        pant = next((k for rx, k in rec.get('pantallas', []) if re.search(rx, id_)), None)
        if pant is not None:  # pantalla viva: la dibuja el juego
            P = P + np.array([rec.get('adelanto', 0), 0, 0])
            q = P.reshape(-1, 3)
            a, b = q.min(0), q.max(0)
            UV = np.stack([(pant + (P[..., 1] - a[1]) / (b[1] - a[1])) / rec['npant'], 1 - (P[..., 2] - a[2]) / (b[2] - a[2])], -1)
        extra = tuple(k for k, rx in rec.get('ocultar', {}).items() if re.search(rx, id_))
        red = 1.0
        for rx, f in rec.get('reducir', []):
            if re.search(rx, id_): red = f; break
        lista.append(dict(id=id_, P=P, N=N, UV=UV, C=C, cad=cad, clase=clase, corte=corte, vidrio=vidrio, extra=extra, red=red, pant=pant is not None,
                          tex=buscar(o['tex'], o['dir'], base, rec) if o['tex'] and not vidrio and pant is None else None, tx=o['tex']))
        if pant is not None: lista[-1]['uv'] = UV
        if o['tex'] and not vidrio and pant is None and not lista[-1]['tex']: print('   sin textura', o['tex'], id_)
    if falta: print('   propiedades sin uso:', len(falta), sorted(falta)[:400] if '-v' in sys.argv else '')
    # --- texturas: se recorta lo usado de cada una y se junta todo
    imgs, islas = {}, []
    for l in lista:
        if not l['tex']: continue
        t = l['tex']
        if t not in imgs:
            im = Image.open(t).convert('RGBA')
            fdo = Image.new('RGBA', im.size, (128, 128, 128, 255))
            fdo.alpha_composite(im)
            f = rec.get('pintar', {}).get(os.path.basename(t))
            imgs[t] = f(fdo.convert('RGB')) if f else fdo.convert('RGB')
        W, H = imgs[t].size
        # cada triangulo se lleva a la primera repeticion de la textura
        l['UV'] = l['UV'] - np.floor(l['UV'].min(1, keepdims=True) + 2e-3)
        mx = l['UV'].reshape(-1, 2).max(0)
        if mx.max() > 3: l['UV'] = np.minimum(l['UV'], 3)
        l['uv'] = np.zeros_like(l['UV'])
        # grupos de triangulos que se tocan en la textura: cada uno se recorta aparte
        padre = list(range(len(l['UV'])))
        def raiz(k):
            while padre[k] != k:
                padre[k] = padre[padre[k]]
                k = padre[k]
            return k
        ya = {}
        for k, t3 in enumerate(np.round(l['UV'] * 4096).astype(int)):
            for q in map(tuple, t3):
                if q in ya: padre[raiz(k)] = raiz(ya[q])
                else: ya[q] = k
        gr = {}
        for k in range(len(padre)): gr.setdefault(raiz(k), []).append(k)
        for ks in gr.values():
            u = l['UV'][ks].reshape(-1, 2)
            a, b = u.min(0), u.max(0)
            islas.append([t, [int(a[0] * W) - 3, int((1 - b[1]) * H) - 3, math.ceil(b[0] * W) + 3, math.ceil((1 - a[1]) * H) + 3], [(l, ks)]])
    ar = lambda r: (r[2] - r[0]) * (r[3] - r[1])
    por = {}
    for q in sorted(islas, key=lambda q: -ar(q[1])): por.setdefault(q[0], []).append(q)
    islas = []
    for t, qs in por.items():
        cambio = True
        while cambio:
            cambio, nu = False, []
            for q in qs:
                B = q[1]
                for p in nu:
                    A = p[1]
                    x, y = min(A[2], B[2]) - max(A[0], B[0]), min(A[3], B[3]) - max(A[1], B[1])
                    if x <= 0 or y <= 0: continue
                    u = [min(A[0], B[0]), min(A[1], B[1]), max(A[2], B[2]), max(A[3], B[3])]
                    if ar(u) <= 1.1 * (ar(A) + ar(B)) - x * y or x * y > 0.6 * min(ar(A), ar(B)):
                        p[1], p[2], cambio = u, p[2] + q[2], True
                        break
                else: nu.append(q)
            qs = nu
        islas += qs
    W, H = rec['atlas']
    blanco = 12
    esc = rec.get('escala', 1.0)
    pr = rec.get('nitidez', {})
    while True:
        med = []
        for t, r, _ in islas:
            k = esc * pr.get(os.path.basename(t), 1.0)
            med.append((max(6, round((r[2] - r[0]) * k)), max(6, round((r[3] - r[1]) * k))))
        pos = empacar(med + [(blanco, blanco)], W, H)
        if pos: break
        esc *= 0.96
    atl = Image.new('RGB', (W, H), (110, 113, 118))
    atl.paste((255, 255, 255), (pos[-1][0], pos[-1][1], pos[-1][0] + blanco, pos[-1][1] + blanco))
    for (t, r, ls), (w, h), (x, y) in zip(islas, med, pos):
        im = imgs[t]
        a = np.asarray(im)
        yy, xx = np.arange(r[1], r[3]) % im.size[1], np.arange(r[0], r[2]) % im.size[0]
        rec_ = Image.fromarray(a[np.ix_(yy, xx)]).resize((w, h), Image.LANCZOS)
        atl.paste(rec_, (x, y))
        for l, ks in ls:
            U = l['UV'][ks]
            U = U[..., 0] * im.size[0], (1 - U[..., 1]) * im.size[1]
            l['uv'][ks] = np.stack([(x + (U[0] - r[0]) * w / (r[2] - r[0])) / W, (y + (U[1] - r[1]) * h / (r[3] - r[1])) / H], -1)
    for l in lista:
        if 'uv' not in l: l['uv'] = np.tile([(pos[-1][0] + blanco / 2) / W, (pos[-1][1] + blanco / 2) / H], (*l['P'].shape[:2], 1))
    if 'final' in rec: atl = rec['final'](atl)
    os.makedirs(SAL, exist_ok=True)
    atl.save(os.path.join(SAL, nombre + '.webp'), quality=rec.get('calidad', 82), method=6)
    # --- piezas: objetos con la misma cadena de bisagras
    piezas, ops, ixo = [], [], {}
    def op(a):
        if a['t'] == 'm':
            d = dict(t='m', m=[round(float(v), 5) for v in np.concatenate([(G @ a['R'] @ G.T).T.ravel(), G @ a['d'] + desp - (G @ a['R'] @ G.T) @ desp])])
        else:
            e = G @ a['e']
            d = dict(t=a['t'], p=a['p'], e=[round(float(v), 5) for v in e / np.linalg.norm(e)])
            if a['t'] != 't': d['c'] = [round(float(v), 4) for v in G @ a['c'] + desp]
            if a['k']: d['k'] = [[i, v] for i, v in a['k']]
            else:
                d['f'] = a['f']
                if a['o']: d['o'] = a['o']
                if a['lim'] != [-1e9, 1e9]: d['l'] = [max(a['lim'][0], -999), min(a['lim'][1], 999)]
        s = json.dumps(d, sort_keys=True)
        if s not in ixo: ixo[s] = len(ops); ops.append(d)
        return ixo[s]
    mallas = {}
    for l in lista:
        c = [op(a) for a in l['cad']]
        clave = json.dumps([c, l['extra']])
        if clave not in piezas: piezas.append(clave)
        l['pieza'] = piezas.index(clave)
        mallas.setdefault('vidrio' if l['vidrio'] else 'pantalla' if l['pant'] else 'cuerpo', []).append(l)
    out, bruto, info = {}, b'', []
    lo, hi = np.array([1e9] * 3), -np.array([1e9] * 3)
    for ls in mallas.values():
        for l in ls:
            l['P'] = l['P'] @ G.T + desp
            l['N'] = l['N'] @ G.T
            lo, hi = np.minimum(lo, l['P'].reshape(-1, 3).min(0)), np.maximum(hi, l['P'].reshape(-1, 3).max(0))
    esp = float((hi - lo).max()) / 65534
    for nom, ls in mallas.items():
        V, I, nt0, nt1 = {}, [], 0, 0
        for l in ls:
            n = len(l['P'])
            q = np.zeros((n * 3, 14), np.int64)
            q[:, 0:3] = np.round((l['P'].reshape(-1, 3) - lo) / esp) - 32767
            q[:, 3:6] = np.round(l['N'].reshape(-1, 3) * 127)
            q[:, 6:8] = np.round(np.clip(l['uv'].reshape(-1, 2), 0, 1) * 65535)
            q[:, 8:11] = np.round(np.clip(np.repeat(l['C'], 3, 0), 0, 1) * 255)
            q[:, 11], q[:, 12], q[:, 13] = l['pieza'], l['clase'], l['corte']
            # vertices iguales se comparten dentro del objeto; despues se simplifica
            un, inv = np.unique(q, axis=0, return_inverse=True)
            idx = inv.astype(np.uint32).ravel()
            nt0 += n
            red = l['red'] * rec.get('reducirTodo', 1.0)
            if 'chico' in rec:  # perillas y tornillos: los triangulos van segun el tamaño
                tam = np.ptp(l['P'].reshape(-1, 3), 0).max()
                red = min(red, (rec['chico'][0] + rec['chico'][1] * tam) / n)
            if red < 1 and n > 24:
                vp = (un[:, :3] * esp).astype(np.float32)
                at = np.concatenate([un[:, 3:6] / 127 * 0.4, un[:, 6:8] / 65535 * 2], 1).astype(np.float32)
                des = np.zeros(len(idx), np.uint32)
                k = reducir(des, idx, vp, at, max(3, int(n * red) * 3), rec.get('error', 0.02))
                idx = des[:k]
            for i in idx:
                k = tuple(un[i])
                if k not in V: V[k] = len(V)
                I.append(V[k])
            nt1 += len(idx) // 3
        A = np.array(list(V.keys()), np.int64)
        I = np.array(I, np.uint32)
        if nom == 'cuerpo' and rec.get('lejos', 0.14):  # version liviana para verlo de lejos: mismos vertices, menos triangulos
            vp = (A[:, :3] * esp).astype(np.float32)
            at = np.concatenate([A[:, 3:6] / 127 * 0.15, A[:, 6:8] / 65535 * 0.4], 1).astype(np.float32)
            # los vertices que solo cambian en textura o normal se unen: si no, cada costura frena la simplificacion
            _, prim, inv = np.unique(A[:, [0, 1, 2, 11, 12, 13]], axis=0, return_index=True, return_inverse=True)
            J = prim[inv.ravel()][I].astype(np.uint32)
            J = J.reshape(-1, 3)
            J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])].ravel()
            des = np.zeros(len(J), np.uint32)
            k = reducir(des, J.copy(), vp, at, int(len(J) * rec.get('lejos', 0.14) / 3) * 3, 0.06)
            lej = des[:k]
            info.append(f'de lejos {k // 3}')
        if len(I):
            I = np.asarray(I, np.uint32)
            o1 = np.zeros_like(I); mo.optimize_vertex_cache(o1, I, len(I), len(A)); I = o1
            re_ = np.full(len(A), -1, np.int64); c = 0
            for i in I:
                if re_[i] < 0: re_[i] = c; c += 1
            I = re_[I]; B = np.zeros_like(A); B[re_] = A; A = B
            if nom == 'cuerpo' and rec.get('lejos', 0.14): lej = re_[lej]
        d = np.diff(I, prepend=0)
        campos = [('i', d.astype(np.int32)), ('p', A[:, 0:3].T.astype(np.int16)), ('n', A[:, 3:6].T.astype(np.int8)), ('u', A[:, 6:8].T.astype(np.uint16)), ('c', A[:, 8:11].T.astype(np.uint8)), ('z', A[:, 11:14].T.astype(np.uint8))]
        out[nom] = dict(v=len(A), t=len(I) // 3, d=len(bruto))
        if nom == 'cuerpo' and rec.get('lejos', 0.14):
            out[nom]['l'] = len(lej) // 3
            campos.insert(1, ('l', np.diff(lej, prepend=0).astype(np.int32)))
        for _, a in campos:
            bruto += b'\0' * (-len(bruto) % 4)
            b = a.tobytes()
            # se separan bytes altos y bajos: comprime mucho mejor
            if a.itemsize > 1: b = np.frombuffer(b, np.uint8).reshape(-1, a.itemsize).T.tobytes()
            bruto += b
        info.append(f'{nom}: {nt0} -> {nt1} triangulos, {len(A)} vertices')
    cab = dict(lo=[round(float(v), 6) for v in lo], esp=esp, mallas=out, ops=ops, piezas=[json.loads(p) for p in piezas], atlas=[W, H])
    j = json.dumps(cab, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 4) % 4)
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    comp = z.compress(struct.pack('<I', len(j)) + j + bruto) + z.flush()
    with open(os.path.join(SAL, nombre + '.bin'), 'wb') as f: f.write(comp)
    print(f"{nombre}: {'; '.join(info)}; {len(piezas)} piezas, {len(ops)} bisagras; datos {len(comp) // 1024} KB, textura {os.path.getsize(os.path.join(SAL, nombre + '.webp')) // 1024} KB (escala {esc:.2f}); de {np.round(lo, 2)} a {np.round(hi, 2)}")


if __name__ == '__main__':
    quien = [a for a in sys.argv[2:] if a in RECETAS] or list(RECETAS)
    for n in quien: convertir(n, sys.argv[1])
