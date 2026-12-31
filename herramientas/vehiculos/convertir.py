"""Junta los modelos libres de autos, barcos y aviones grandes en un solo archivo para el juego.
Uso: python3 herramientas/vehiculos/convertir.py <carpeta fgdata> <carpeta rally-cars>
Deja recursos/vehiculos/vehiculos.bin (geometria) y vehiculos.webp (texturas juntas)."""
import io, json, os, re, struct, sys, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..', 'aviones')]
from convertir_base import reducir, objeto, empacar  # noqa
from fg import escena, leer_ac
from recetas_v import AUTOS, OTROS

SAL = os.path.normpath(os.path.join(AQUI, '..', '..', 'recursos', 'vehiculos'))
G = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)
NADA, PINTURA, VIDRIO, GOMA, CROMO, FARO, STOP = range(7)
CLASE = dict(Body=PINTURA, Paint=PINTURA, Secondary=PINTURA, Glass=VIDRIO, Chrome=CROMO, Headlights=FARO, Taillights=STOP, Wheel=NADA)


def glb(ruta):
    d = open(ruta, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    j, b = json.loads(d[20:20 + n]), d[28 + n:]

    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
        k = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]
        o, st = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride')
        z = np.dtype(t).itemsize * k
        if st and st != z:
            r = np.stack([np.frombuffer(b, t, k, o + q * st) for q in range(a['count'])])
        else: r = np.frombuffer(b, t, a['count'] * k, o).reshape(-1, k)
        r = r.astype(float)
        if a.get('normalized'): r = np.maximum(r / {np.int8: 127, np.uint8: 255, np.int16: 32767, np.uint16: 65535}[t], -1)
        return r

    im = []
    for q in j.get('images', []):
        v = j['bufferViews'][q['bufferView']]
        o = v.get('byteOffset', 0)
        im.append(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGBA'))
    tex = [im[t['source']] for t in j.get('textures', [])]
    sal, pend = [], [(n, np.eye(4)) for n in j['scenes'][j.get('scene', 0)]['nodes']]
    while pend:
        i, M = pend.pop(0)
        x = j['nodes'][i]
        T = np.eye(4)
        if 'matrix' in x: T = np.array(x['matrix']).reshape(4, 4).T
        else:
            q = x.get('rotation', [0, 0, 0, 1])
            a, b_, c, w = q
            R = np.array([[1 - 2 * (b_ * b_ + c * c), 2 * (a * b_ - c * w), 2 * (a * c + b_ * w)], [2 * (a * b_ + c * w), 1 - 2 * (a * a + c * c), 2 * (b_ * c - a * w)], [2 * (a * c - b_ * w), 2 * (b_ * c + a * w), 1 - 2 * (a * a + b_ * b_)]])
            T[:3, :3] = R * np.array(x.get('scale', [1, 1, 1]))
            T[:3, 3] = x.get('translation', [0, 0, 0])
        M = M @ T
        pend += [(h, M) for h in x.get('children', [])]
        if 'mesh' not in x: continue
        for p in j['meshes'][x['mesh']]['primitives']:
            m, at = j['materials'][p['material']], p['attributes']
            I = acc(p['indices']).astype(int).reshape(-1, 3)
            P, N = acc(at['POSITION']) @ M[:3, :3].T + M[:3, 3], acc(at['NORMAL']) @ np.linalg.inv(M[:3, :3])
            U = acc(at['TEXCOORD_0']) if 'TEXCOORD_0' in at else np.zeros((len(P), 2))
            pb = m.get('pbrMetallicRoughness', {})
            sal.append(dict(nodo=x['name'], mat=m['name'], P=P[I], N=N[I], U=U[I], c=pb.get('baseColorFactor', [1, 1, 1, 1])[:3],
                            t=tex[pb['baseColorTexture']['index']] if 'baseColorTexture' in pb else None, M=M))
    return sal


def achicar(im, t):
    """cada canal por su lado: con alfa 0 el color tambien importa"""
    return Image.merge('RGBA', [c.resize(t, Image.LANCZOS) for c in im.split()])


def chapa(im, borrar, fondo):
    """textura de carroceria: el alfa dice donde va el color de cada auto"""
    a = np.asarray(im.convert('RGB').resize((512, 512), Image.LANCZOS)).astype(float) / 255
    for x0, y0, x1, y1 in borrar: a[y0:y1, x0:x1] = np.array(fondo) / 255
    lum = a @ [.3, .59, .11]
    D = np.array(fondo) / 255
    ys = np.mgrid[0:512, 0:512][0]
    sat = a.max(2) - a.min(2)
    luces = (ys < 126) & (((a[..., 0] > .55) & (a[..., 1] < .35) & (np.abs(a - D).sum(2) > .5)) | ((lum > .8) & (np.abs(a - D).sum(2) > .5)) | ((a[..., 0] > .85) & (a[..., 1] > .5) & (a[..., 1] < .72) & (a[..., 2] < .3) & (np.abs(a - D).sum(2) > .35)))
    osc = np.clip((.5 * (D @ [.3, .59, .11]) - lum) / .12, 0, 1)
    pint = np.where(luces, 0, 1 - osc)
    o = np.zeros((512, 512, 4))
    o[..., :3] = np.where(pint[..., None] > .5, 1, a)
    o[..., 3] = pint
    return achicar(Image.fromarray((o * 255).astype(np.uint8), 'RGBA'), (384, 384))


def auto(ruta, rec):
    L = []
    for p in glb(ruta):
        if p['mat'] in ('Shadow', 'Plate', 'Lamp') or p['mat'] in rec.get('sin', ()): continue
        cl = CLASE.get(p['mat'], NADA)
        P = p['P'].copy()
        parte = 0
        cen = None
        if p['nodo'].startswith('Wheel'):
            parte = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].index(p['nodo']) + 1
            cen = p['M'][:3, 3] * [-1, 1, -1]
        c = np.array(p['c'])
        if p['mat'] in ('Housing', 'Black'): c, cl = np.array([.012] * 3), GOMA
        if p['mat'] in ('Paint', 'Secondary'): c = np.array([1, 1, 1.])
        t = None
        if p['t'] is not None:
            if p['mat'] in ('Body', 'Headlights', 'Taillights'): t = ('chapa', chapa(p['t'], rec.get('borrar', []), rec['fondo']))
            else:
                q = p['t'].copy()
                q.putalpha(0)
                t = (p['mat'], q)
        giro = np.array([-1, 1, -1])  # el frente apunta a -z
        # AC: linealizado; en la textura va en sRGB y el color por vertice tambien
        L.append(dict(P=P * giro, N=p['N'] * giro, U=p['U'], C=np.repeat(np.clip(c, 0, 1)[None] ** (1 / 2.2), len(P), 0), cl=cl, parte=parte, cen=cen, t=t, a=1 if p['mat'] in ('Paint', 'Secondary') else 0))
    return L


def ac(ruta, raiz, rec):
    L = []
    S = escena(ruta, raiz) if ruta.endswith('.xml') else leer_ac(ruta)
    for o in S:
        nom = o['n']
        if 'solo' in rec and not re.search(rec['solo'], nom): continue
        if any(k in (o['tex'] or '').lower() for k in ('wake', 'light', 'flag', 'warning', 'grid')) or any(k in nom.lower() for k in rec.get('sin', ())): continue
        r = objeto(o, dict(quiebre=rec.get('quiebre', 40)))
        if not r: continue
        P, N, U, C = r
        tr = o['mats'][o['s'][0]['m']]['t']
        P, N = P @ G.T, N @ G.T
        e = rec.get('escala', 1)
        P = (P + np.array(rec.get('mover', [0, 0, 0]))) * e
        a = np.radians(rec.get('giro', 0))
        R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        P, N = P @ R.T, N @ R.T
        if 'caja' in rec:
            lo, hi = np.array(rec['caja'])
            k = ((P >= lo) & (P <= hi)).all((1, 2))
            P, N, U, C = P[k], N[k], U[k], C[k]
            if not len(P): continue
        t = None
        cl = NADA
        if o['tex'] and rec.get('textura', True):
            d = os.path.dirname(ruta)
            for f in (o['tex'], os.path.basename(o['tex']), o['tex'].replace('.rgb', '.png'), rec.get('tex', {}).get(o['tex'], '')):
                q = os.path.join(d, f)
                if f and os.path.isfile(q):
                    im = Image.open(q).convert('RGB')
                    im.thumbnail((rec.get('lado', 256),) * 2, Image.LANCZOS)
                    if rec.get('pintar'): im = rec['pintar'](im, o['tex'])
                    im = im.convert('RGBA')
                    im.putalpha(0)
                    t = (o['tex'], im)
                    break
            else: print('   falta textura', o['tex'])
        if tr > .3: cl, C = VIDRIO, C * 0 + .02
        if rec.get('colores'): C = rec['colores'](P, N, C, nom, t is not None)
        L.append(dict(P=P, N=N, U=np.stack([U[..., 0], 1 - U[..., 1]], -1), C=C, cl=cl, parte=rec.get('parte', lambda *_: 0)(nom, P), cen=None, t=t, a=0))
    return L


def main(fg, rally):
    tex, mod = [], []
    for n, r in AUTOS.items(): mod.append((n, r, r['hacer']() if 'hacer' in r else auto(os.path.join(rally, 'models', r['de'] + '.glb'), r)))
    for n, r in OTROS.items(): mod.append((n, r, ac(os.path.join(fg, r['de']), fg, r)))
    # atlas
    uso = {}
    for n, r, L in mod:
        for l in L:
            l['U'] = l['U'].copy()
            if l['t']:
                u = l['U'] - np.floor(l['U'].min(1, keepdims=True) + 1e-4)
                l['U'] = u
                q = np.asarray(l['t'][1].convert('RGB')).reshape(-1, 3) / 255
                if (u.max((1, 2)) > 1.02).mean() > .2 or q.std(0).max() < .03:  # textura repetida o lisa: alcanza con su color medio
                    m = np.array(r.get('lisos', {}).get(l['t'][0], q.mean(0) * 255)) / 255 if 'lisos' in r else q.mean(0)
                    l['C'], l['t'] = l['C'] * 0 + m, None
                    continue
                k = (n if l['t'][0] != 'Wheel' else 'autos', l['t'][0])
                uso.setdefault(k, l['t'][1])
                l['k'] = k
    W, H = 2048, 2560
    cl = list(uso)
    cajas = [(uso[k].size[0] + 4, uso[k].size[1] + 4) for k in cl]
    pos = empacar(cajas, W, H - 0)
    if pos is None: raise SystemExit(f'no entra: {sum(a * b for a, b in cajas) / W / H:.2f}')
    at = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    for k, (x, y) in zip(cl, pos):
        im = uso[k]
        w, h = im.size
        for dx, dy in ((0, 0), (4, 0), (0, 4), (4, 4), (2, 0), (0, 2), (4, 2), (2, 4)): at.paste(im, (x + dx, y + dy))
        at.paste(im, (x + 2, y + 2))
    os.makedirs(SAL, exist_ok=True)
    at.save(os.path.join(SAL, 'vehiculos.webp'), 'WEBP', quality=82, alpha_quality=70, method=6, exact=True)
    bruto, cab = b'', {}
    for n, r, L in mod:
        P = np.concatenate([l['P'].reshape(-1, 3) for l in L])
        lo, hi = P.min(0), P.max(0)
        esp = float((hi - lo).max()) / 65534
        filas, partes = [], {}
        for l in L:
            q = np.zeros((len(l['P']) * 3, 13), np.int64)
            q[:, :3] = np.round((l['P'].reshape(-1, 3) - lo) / esp) - 32767
            nn = l['N'].reshape(-1, 3)
            q[:, 3:6] = np.round(nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6) * 127)
            if l['t']:
                x, y = pos[cl.index(l['k'])]
                w, h = uso[l['k']].size
                u = np.clip(l['U'].reshape(-1, 2), 0, 1)
                q[:, 6] = np.round((x + 2.5 + u[:, 0] * (w - 1)) / W * 65535)
                q[:, 7] = np.round((y + 2.5 + u[:, 1] * (h - 1)) / H * 65535)
                q[:, 8:11] = 255
            else:
                q[:, 6:8] = 65535 if not l['a'] else 65534
                q[:, 8:11] = np.round(np.clip(np.repeat(l['C'], 3, 0) if l['C'].ndim == 2 else l['C'].reshape(-1, 3), 0, 1) * 255)
            q[:, 11], q[:, 12] = l['cl'] + (8 if l['t'] else 0) + (16 if l['t'] and l['t'][0] == 'chapa' or l['a'] else 0), l['parte']
            if l['cen'] is not None: partes[l['parte']] = [round(float(v), 4) for v in l['cen']]
            filas.append(q)
        q = np.concatenate(filas)
        A, inv = np.unique(q, axis=0, return_inverse=True)
        I = inv.ravel().astype(np.uint32).reshape(-1, 3)
        I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])].ravel().astype(np.uint32)
        n0 = len(I) // 3
        vp = (A[:, :3] * esp).astype(np.float32)
        lods = []
        for obj, pn, pu, err in r.get('lod', ((3000, .3, 2, .03), (700, .05, .1, .1))):
            J = I.copy()
            if len(J) // 3 > obj:
                ata = np.concatenate([A[:, 3:6] / 127 * pn, A[:, 6:8] / 65535 * pu, A[:, 8:11] / 255 * pn], 1).astype(np.float32)
                J = reducir(J, vp, ata, obj, err)
            lods.append(J)
        # solo los vertices usados, en orden de aparicion
        T = np.concatenate(lods)
        re_ = np.full(len(A), -1, np.int64)
        u, fi = np.unique(T, return_index=True)
        re_[u[np.argsort(fi)]] = np.arange(len(u))
        B = A[u[np.argsort(fi)]]
        campos = [np.diff(re_[J], prepend=0).astype(np.int32) for J in lods] + [B[:, :3].T.astype(np.int16), B[:, 3:6].T.astype(np.int8), B[:, 6:8].T.astype(np.uint16), B[:, 8:11].T.astype(np.uint8), B[:, 11:13].T.astype(np.uint8)]
        cab[n] = dict(v=len(B), t=[len(J) // 3 for J in lods], d=len(bruto), lo=[round(float(v), 5) for v in lo], hi=[round(float(v), 4) for v in hi], esp=esp, partes=partes)
        for a in campos:
            bruto += b'\0' * (-len(bruto) % 4)
            b = a.tobytes()
            if a.itemsize > 1: b = np.frombuffer(b, np.uint8).reshape(-1, a.itemsize).T.tobytes()
            bruto += b
        print(f"{n}: {n0} -> {cab[n]['t']} triangulos, {len(B)} vertices, {np.round(lo, 1)} a {np.round(hi, 1)}")
    j = json.dumps(cab, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 4) % 4)
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    c = z.compress(struct.pack('<I', len(j)) + j + bruto) + z.flush()
    open(os.path.join(SAL, 'vehiculos.bin'), 'wb').write(c)
    print('datos', len(c) // 1024, 'KB; texturas', os.path.getsize(os.path.join(SAL, 'vehiculos.webp')) // 1024, 'KB')


if __name__ == '__main__': main(*sys.argv[1:3])
