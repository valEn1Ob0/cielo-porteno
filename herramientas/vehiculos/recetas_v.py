"""De donde sale cada vehiculo y que se le cambia"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

# lineas de colectivo inventadas: numero y colores
LINEA = '160'


def _colectivo():
    """Colectivo porteño propio: caja redondeada, ventanas corridas, dos puertas y fileteado"""
    W, L, H, y0 = 1.25, 5.3, 3.05, .34
    S = []
    zs = [(-L, .86, .9), (-L + .12, .97, .97), (-L + .5, 1, 1), (-2.6, 1, 1), (0, 1, 1), (2.6, 1, 1), (L - .35, 1, 1), (L - .08, .97, .98), (L, .9, .93)]
    n = 5
    for z, kx, ky in zs:
        a, h, r, q = W * kx, y0 + (H - y0) * ky, .26, []
        for (cx, cy, g0) in ((a - r, h - r, 0), (-(a - r), h - r, 90)):
            for i in range(n):
                t = np.radians(g0 + 90 * i / (n - 1))
                q.append((cx + r * np.cos(t), cy + r * np.sin(t), z))
        q += [(-a, 1.2, z), (-a, y0 + .05, z), (-a + .08, y0, z), (a - .08, y0, z), (a, y0 + .05, z), (a, 1.2, z)]
        S.append(np.array(q))
    P = []
    m = len(S[0])
    for A, B in zip(S, S[1:]):
        for i in range(m):
            k = (i + 1) % m
            P += [(A[i], B[i], B[k]), (A[i], B[k], A[k])]
    for A, s in ((S[0], 1), (S[-1], -1)):
        c = A.mean(0)
        for i in range(m):
            k = (i + 1) % m
            P.append((c, A[i], A[k]) if s > 0 else (c, A[k], A[i]))
    P = np.array(P)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    cen = P.mean(1) - [0, 1.6, 0]
    mal = (fn * cen).sum(1) < 0
    P[mal] = P[mal][:, ::-1]
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    fu = fn / np.linalg.norm(fn, axis=1, keepdims=True)
    mapa = {}
    for i in range(len(P)):
        for j in range(3): mapa.setdefault(tuple(np.round(P[i, j], 3)), []).append(i)
    N = np.zeros_like(P)
    for i in range(len(P)):
        for j in range(3):
            v = sum(fn[k] for k in mapa[tuple(np.round(P[i, j], 3))] if fu[i] @ fu[k] > .72)
            N[i, j] = v / np.linalg.norm(v)
    # proyeccion: costados arriba, frente, cola y techo abajo
    U = np.zeros((len(P), 3, 2))
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    uz, vy, ux = (z + L) / (2 * L), 1 - (y - y0) / (H - y0), (x + W) / (2 * W)
    ej = np.abs(fu).argmax(1)
    for i in range(len(P)):
        if ej[i] == 0:
            v0 = 0 if fu[i, 0] < 0 else .3125
            U[i] = np.stack([uz[i], v0 + vy[i] * .3125], 1)
        elif ej[i] == 2:
            U[i] = np.stack([(0 if fu[i, 2] < 0 else .25) + ((1 - ux[i]) if fu[i, 2] < 0 else ux[i]) * .25, .625 + vy[i] * .375], 1)
        else: U[i] = np.stack([.5 + uz[i] * .5, .63 + ux[i] * .36], 1) if fu[i, 1] > 0 else np.stack([.5 + uz[i] * .02, .99 + ux[i] * .008], 1)
    C = np.ones((len(P), 3))
    sal = [dict(P=P, N=N, U=U, C=C, cl=1, parte=0, cen=None, t=('chapa', _pintura()), a=0)]
    # espejos y ruedas
    def caja(x, y, z, a, b, c):
        v = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]) * [a, b, c] + [x, y, z]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        return [t for q in f for t in ((v[q[0]], v[q[1]], v[q[2]]), (v[q[0]], v[q[2]], v[q[3]]))]
    E = np.array(caja(-1.42, 2.1, -L - .1, .05, .24, .1) + caja(1.42, 2.1, -L - .1, .05, .24, .1) + caja(-1.3, 2.38, -L, .12, .02, .02) + caja(1.3, 2.38, -L, .12, .02, .02))
    fe = np.cross(E[:, 1] - E[:, 0], E[:, 2] - E[:, 0])
    fe /= np.linalg.norm(fe, axis=1, keepdims=True)
    sal.append(dict(P=E, N=np.repeat(fe[:, None], 3, 1), U=np.zeros((len(E), 3, 2)), C=np.full((len(E), 3), .06), cl=3, parte=0, cen=None, t=None, a=0))
    for z, y, xs, cl, c, a, b in ((-5.31, .78, (-.86, .86), 5, .95, .15, .08), (5.31, .95, (-1.08, 1.08), 6, .5, .09, .2)):
        F = np.array([t for x in xs for t in caja(x, y, z, a, b, .03)])
        nf = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0])
        nf /= np.linalg.norm(nf, axis=1, keepdims=True)
        sal.append(dict(P=F, N=np.repeat(nf[:, None], 3, 1), U=np.zeros((len(F), 3, 2)), C=np.full((len(F), 3), c) * ([1, 1, .95] if cl == 5 else [1, .12, .1]), cl=cl, parte=0, cen=None, t=None, a=0))
    for k, (x, z) in enumerate(((-1.08, -2.75), (1.08, -2.75), (-1.08, 2.45), (1.08, 2.45))):
        R, an, n = .5, .15, 18
        t = np.arange(n) * 2 * np.pi / n
        s = np.sign(x)
        T, col = [], []
        def ani(r0, d0, r1, d1, c):
            for i in range(n):
                a, b = t[i], t[(i + 1) % n]
                p = lambda r, d, g: (x + s * d, R + r * np.sin(g), z + r * np.cos(g))
                T.extend([(p(r0, d0, a), p(r1, d1, a), p(r1, d1, b)), (p(r0, d0, a), p(r1, d1, b), p(r0, d0, b))])
                col.extend([c, c])
        ani(R, -an, R, an, .05); ani(R, an, .3, an, .06); ani(.3, an, .26, an - .08, .62); ani(.26, an - .08, .1, an - .02, .55); ani(.1, an - .02, .001, an, .35)
        T, col = np.array(T), np.array(col)
        f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        q = T.mean(1) - [x - s * .1, R, z]
        m_ = (f * q).sum(1) < 0
        T[m_] = T[m_][:, ::-1]
        f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)
        sal.append(dict(P=T, N=np.repeat(f[:, None], 3, 1), U=np.zeros((len(T), 3, 2)), C=np.repeat(col[:, None], 3, 1), cl=3, parte=k + 1, cen=np.array([x, R, z]), t=None, a=0))
    return sal


def _pintura():
    """1024 x 512: el alfa marca lo que toma el color de la linea; lo blanco y negro queda"""
    K = 2
    im = Image.new('RGBA', (1024 * K, 512 * K), (255, 255, 255, 255))
    d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, c, r=0: d.rounded_rectangle([x0 * K, y0 * K, x1 * K, y1 * K], r * K, fill=c)
    BL, NE, VI, GR = (236, 234, 226, 0), (18, 19, 21, 0), (24, 32, 38, 0), (120, 124, 128, 0)
    letra = lambda t: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', t * K)
    for lado in (0, 1):
        o = lado * 160
        esp = (lambda a, b: (a, b)) if lado == 0 else (lambda a, b: (a, b))
        R(0, o, 1024, o + 22, BL)
        R(0, o + 100, 1024, o + 104, (222, 178, 60, 0))
        R(0, o + 128, 1024, o + 131, (222, 178, 60, 0))
        R(0, o + 146, 1024, o + 160, NE)
        R(14, o + 24, 1012, o + 88, NE, 6)
        x = 20
        while x < 1000:
            R(x, o + 28, min(x + 92, 1006), o + 84, VI, 4)
            d.line([(x + 46) * K, (o + 28) * K, (x + 46) * K, (o + 84) * K], fill=(60, 66, 70, 0), width=K)
            d.polygon([((x + 20) * K, (o + 84) * K), ((x + 48) * K, (o + 28) * K), ((x + 60) * K, (o + 28) * K), ((x + 32) * K, (o + 84) * K)], fill=(46, 58, 66, 0))
            x += 98
        for zr in (-2.75, 2.45):  # pasarruedas
            u = (zr + 5.3) / 10.6 * 1024
            d.pieslice([(u - 58) * K, (o + 100) * K, (u + 58) * K, (o + 216) * K], 180, 360, fill=NE)
        if lado == 0:  # puertas, del lado del cordon
            pass
        for a, b in (((70, 150), (520, 620)) if lado == 1 else ()):
            R(a, o + 26, b, o + 146, NE, 3)
            R(a + 5, o + 31, (a + b) / 2 - 2, o + 142, VI, 3)
            R((a + b) / 2 + 2, o + 31, b - 5, o + 142, VI, 3)
        # fileteado: volutas claras sobre el color
        for i in range(9):
            cx, cy, r = 190 + i * 88, o + 116, 9
            for q in range(26):
                t = q / 26 * 5.2
                rr = r * (1 - q / 34)
                d.ellipse([(cx + rr * np.cos(t) - 1.3) * K, (cy + rr * np.sin(t) * .9 - 1.3) * K, (cx + rr * np.cos(t) + 1.3) * K, (cy + rr * np.sin(t) * .9 + 1.3) * K], fill=(250, 226, 150, 0))
        q = Image.new('RGBA', (70 * K, 30 * K), (0, 0, 0, 0))
        ImageDraw.Draw(q).text((0, 0), LINEA, font=letra(24), fill=(255, 255, 255, 255))
        x = 470 if lado == 0 else 640
        im.paste((250, 246, 236, 0), (x * K, (o + 1) * K), q.split()[3])
    # frente
    y = 320
    R(0, y, 256, y + 192, (255, 255, 255, 255))
    R(0, y, 256, y + 10, BL)
    R(14, y + 12, 242, y + 38, NE, 5)
    d.text((92 * K, (y + 9) * K), LINEA, font=letra(24), fill=(255, 178, 40, 0))
    R(12, y + 42, 244, y + 112, VI, 9)
    d.polygon([(60 * K, (y + 112) * K), (112 * K, (y + 42) * K), (150 * K, (y + 42) * K), (98 * K, (y + 112) * K)], fill=(50, 64, 72, 0))
    R(0, y + 120, 256, y + 124, (222, 178, 60, 0))
    R(70, y + 134, 186, y + 152, NE, 4)
    for x in (14, 206): R(x, y + 136, x + 36, y + 156, (250, 248, 236, 0), 8)
    R(0, y + 164, 256, y + 192, NE)
    R(104, y + 168, 152, y + 182, (238, 238, 238, 0), 2)
    # cola
    R(256, y, 512, y + 10, BL)
    R(286, y + 24, 482, y + 78, VI, 8)
    R(256, y + 100, 512, y + 104, (222, 178, 60, 0))
    R(306, y + 116, 462, y + 160, NE, 4)
    for i in range(7): R(312, y + 121 + i * 5.4, 456, y + 123 + i * 5.4, (70, 72, 74, 0))
    for x in (264, 486): R(x, y + 108, x + 18, y + 150, (190, 22, 18, 0), 4)
    R(256, y + 168, 512, y + 192, NE)
    # techo
    R(512, y, 1024, y + 192, BL)
    R(600, y + 60, 700, y + 132, (206, 206, 200, 0), 5)
    R(800, y + 70, 870, y + 122, (206, 206, 200, 0), 5)
    R(512, 505, 530, 512, NE)
    im = Image.merge('RGBA', [c.resize((1024, 512), Image.LANCZOS) for c in im.split()])
    return im


AM = (242, 200, 26)
AUTOS = {
    'auto': dict(de='street_hatchback_polvora', fondo=AM),
    'chico': dict(de='street_hatchback_bombom', fondo=(247, 147, 30)),
    'sedan': dict(de='rally_sedan_luar', fondo=(241, 241, 228), borrar=[(0, 180, 512, 204), (0, 334, 512, 350), (0, 462, 512, 478)]),
    'familiar': dict(de='street_wagon_rapadura', fondo=(224, 178, 104)),
    'monovolumen': dict(de='street_minivan_pudim', fondo=(248, 180, 62)),
    'furgon': dict(de='rally_van_correio', fondo=(153, 33, 48), borrar=[(0, 180, 512, 204), (0, 343, 512, 368), (0, 470, 512, 497)]),
    'camioneta': dict(de='rally_pickup_chapadao', fondo=(244, 229, 204), sin=('Black',), borrar=[(96, 166, 120, 212), (278, 128, 362, 256), (100, 256, 512, 326), (100, 384, 512, 454), (205, 326, 260, 378), (205, 454, 260, 506)]),
    'camion': dict(de='rally_truck_cargueiro', fondo=(216, 73, 34), borrar=[(0, 180, 230, 204), (488, 180, 512, 204), (0, 335, 512, 368), (0, 463, 512, 496)]),
    'colectivo': dict(hacer=_colectivo, lod=((1200, .3, 2, .02), (420, .2, .5, .03))),
}


def _tono(reglas, defecto=None):
    """pinta por altura: [(hasta y, color)], para los cascos que vienen todos blancos"""
    def f(P, N, C, nom, con_tex):
        C = C.copy()
        if con_tex: return C
        y = P[..., 1].mean(1)
        claro = C.min(1) > .55
        for hasta, c, solo in reglas:
            k = (y < hasta) & claro & (np.abs(N[:, 0, 1]) < solo)
            C[k] = np.array(c) / 255
            claro &= ~k
        return C
    return f


def _letra(t):
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', max(8, int(t)))


def _linea(im, _):
    """aerolinea inventada: sin marcas reales, con su nombre, su cola y las ventanillas parejas"""
    k = im.size[0] / 1024
    d = ImageDraw.Draw(im)
    B = (230, 232, 233)
    R = lambda a, b, c, e, col=B: d.rectangle([a * k, b * k, c * k, e * k], fill=col)
    for q in ((160, 198, 748, 268), (278, 498, 860, 556), (855, 75, 958, 172), (62, 365, 162, 460), (450, 368, 508, 420), (664, 368, 722, 420), (884, 750, 940, 808), (880, 910, 938, 968), (795, 180, 855, 220), (165, 470, 226, 510), (612, 640, 736, 676)): R(*q)
    for x0, x1, y in ((172, 736, 233), (286, 850, 523)):
        x = x0
        while x < x1:
            d.ellipse([(x - 3) * k, (y - 5) * k, (x + 3) * k, (y + 5) * k], fill=(38, 46, 54))
            x += 13
    CE, AZ = (92, 166, 214), (22, 56, 108)
    for a, b, c, e in ((845, 20, 1012, 176), (8, 308, 178, 466)):
        R(a, b, c, e, CE)
        R(a, b + 66, c, b + 88, (246, 246, 244))
        d.ellipse([((a + c) / 2 - 13) * k, (b + 64) * k, ((a + c) / 2 + 13) * k, (b + 90) * k], fill=(240, 178, 44))
    for x, y in ((196, 197), (560, 487)): d.text((x * k, y * k), 'PLATENSE', font=_letra(27 * k), fill=AZ)
    for y in (258, 548): R(160 if y < 300 else 278, y, 748 if y < 300 else 860, y + 4, CE)
    return im


def _tapa(im, cajas, desde=(0, -1.25)):
    """tapa una marca con la chapa de al lado"""
    w, h = im.size
    for a, b, c, e in cajas:
        x0, y0, x1, y1 = int(a * w), int(b * h), int(c * w) + 1, int(e * h) + 1
        dx, dy = int((x1 - x0) * desde[0]), int((y1 - y0) * desde[1])
        im.paste(im.crop((x0 + dx, y0 + dy, x1 + dx, y1 + dy)), (x0, y0))
    return im


def _escarapela(d, x, y, r):
    for q, c in ((1, (96, 170, 218)), (.68, (244, 244, 240)), (.36, (96, 170, 218))): d.ellipse([x - r * q, y - r * q, x + r * q, y + r * q], fill=c)


def _hercules(im, tex):
    if 'texture' not in tex: return im
    w = im.size[0]
    f = lambda *c: tuple(v / 800 for v in c)
    _tapa(im, [f(452, 40, 500, 58), f(302, 175, 350, 193), f(440, 305, 490, 323), f(142, 407, 190, 425), f(388, 486, 412, 504), f(494, 486, 520, 504), f(510, 352, 676, 388)])
    d = ImageDraw.Draw(im)
    for x, y in ((561, 47), (236, 177), (125, 315), (505, 314)): _escarapela(d, x / 800 * w, y / 800 * w, 15 / 800 * w)
    return im


def _reabastecedor(im, _):
    w = im.size[0]
    d = ImageDraw.Draw(im)
    f = lambda *c: [v / 800 * w for v in c]
    G = (188, 188, 188)
    for q in ((662, 258, 716, 318), (618, 438, 672, 500)): d.rectangle(f(*q), fill=G)
    for a, b, c, e in ((690, 230, 774, 241), (558, 408, 642, 419)):
        d.rectangle(f(a, b, c, e), fill=(96, 170, 218))
    for x, y in ((694, 290), (642, 470)): _escarapela(d, x / 800 * w, y / 800 * w, 14 / 800 * w)
    d.ellipse(f(70, 440, 138, 508), fill=(28, 30, 34))
    d.arc(f(82, 452, 126, 496), 20, 200, fill=(210, 210, 206), width=2)
    return im


def _tapar(archivo, cajas):
    """borra una marca o un numero: cada caja lleva el color con que se tapa"""
    def f(im, tex):
        if archivo not in tex: return im
        w, h = im.size
        d = ImageDraw.Draw(im)
        for a, b, c, e, col in cajas: d.rectangle([a * w, b * h, c * w, e * h], fill=col)
        return im
    return f


def _globo(P, N, C, nom, con_tex):
    """gajos celestes y blancos"""
    C = C.copy()
    m = P.mean(1)
    k = m[:, 1] > 9
    a = ((np.arctan2(m[:, 0], m[:, 2]) / (2 * np.pi) + 1) * 12).astype(int) % 2
    C[k & (a == 0)] = (.36, .66, .86)
    C[k & (a == 1)] = (.95, .95, .93)
    C[k & (np.abs(m[:, 1] - 27) < 1.6)] = (.95, .7, .16)
    return C


M = 'Models/Maritime/'
F = '../f16/Models/Armament/'
TF = '..\\..\\..\\f16.png'
OTROS = {
    'petrolero': dict(de=M + 'Civilian/Tanker.ac', lisos={'tankergreen.png': (118, 52, 42), 'tankerred.png': (128, 34, 28), 'tankerblack.png': (26, 28, 32)}, pintar=_tapar('tanker.png', [(.66, .11, .83, .185, (250, 250, 250)), (0, .755, .6, .805, (12, 12, 12))]), lod=((2600, .3, 1, .02), (500, .06, .1, .15))),
    'portacontenedores': dict(de=M + 'Civilian/ContainerShip.ac', lado=512, pintar=_tapar('ContainerShip', [(.33, .752, .55, .787, (96, 78, 62)), (.33, .967, .55, 1, (96, 78, 62)), (0, .775, .06, .84, (96, 78, 62)), (0, .92, .06, .985, (96, 78, 62))]), caja=[[-40, -20, -200], [40, 80, 200]], lod=((2600, .3, 1, .02), (500, .06, .1, .15))),
    'crucero': dict(de=M + 'Civilian/CruiseShip.ac', lado=512, caja=[[-34, -20, -104], [34, 80, 104]], lod=((2600, .3, 1, .02), (400, .06, .1, .15))),
    'buque': dict(de=M + 'Civilian/LargeFerry.ac', giro=90, colores=_tono([(1.2, (150, 38, 34), .9), (4.2, (28, 52, 92), .8), (5.0, (222, 120, 40), .8)]), lod=((2600, .3, 1, .02), (400, .06, .1, .15))),
    'catamaran': dict(de=M + 'Civilian/MediumFerry.ac', colores=_tono([(.9, (24, 60, 110), .8)]), lod=((1200, .3, 1, .02), (250, .06, .1, .15))),
    'pesquero': dict(de=M + 'Civilian/Trawler.ac', caja=[[-9, -20, -16], [9, 40, 16]], lod=((1700, .3, 1, .02), (350, .06, .1, .15))),
    'velero': dict(de=M + 'Civilian/SailBoatUnderSail.ac', mover=[-23.4, 0, 0], lod=((900, .3, 1, .02), (200, .06, .1, .15))),
    'patrulla': dict(de=M + 'Military/PSC9.ac', giro=90, colores=_tono([(-.2, (44, 50, 54), .9), (99, (112, 124, 130), 2)]), lod=((3200, .3, 1, .03), (500, .06, .1, .15))),
    'boya': dict(de=M + 'Misc/RedBuoy.ac', lod=((700, .3, 1, .03), (120, .06, .1, .15))),
    'hercules': dict(de='Models/Geometry/KC-130/KC-130.ac', lado=512, pintar=_hercules, sin=('hose', 'drogue'), lod=((7000, .3, 1.5, .02), (1100, .06, .3, .15))),
    'cisterna': dict(de='Models/Geometry/KC135/KC135.ac', lado=512, pintar=_reabastecedor, sin=('cylinder', 'tube', 'leftfin', 'probe', 'disk'), lod=((4400, .3, 1.5, .02), (900, .06, .3, .15))),
    'linea': dict(de='AI/Aircraft/A320/Models/A320.ac', lado=800, pintar=_linea, tex={'A320-tex.png': '../Textures/Adria/A320-tex.png'}, lod=((5000, .3, 1.5, .02), (800, .06, .3, .15))),
    'bomberos': dict(de='Models/Airport/Vehicle/hoskosh-ti-1500.ac', lod=((484, .3, 1, .02), (160, .06, .1, .15))),
    'globo': dict(de='AI/Aircraft/balloon/Models/balloon1t.ac', textura=False, colores=_globo, lod=((984, .3, 1, .02), (240, .06, .1, .15))),
    'ovni': dict(de='Aircraft/ufo/Models/ufo.ac', lod=((3000, .3, 1, .03), (400, .06, .1, .15)), sin=('grid', 'cube', 'box')),
    # armas y tanques: van colgados de los aviones, a la misma escala
    'misilIR': dict(de=F + 'Weapons/AIM-9L/AIM-9L.ac', lod=((1100, .3, 1, .02), (170, .06, .1, .1))),
    'misilRad': dict(de=F + 'Weapons/AIM-120/AIM-120B.ac', lod=((700, .3, 1, .02), (150, .06, .1, .1))),
    'misilLargo': dict(de='../f-14b/Models/Stores/aim-7/aim-7.ac', lod=((400, .3, 1, .02), (110, .06, .1, .1))),
    'bomba': dict(de=F + 'Weapons/MK-82/MK-82.ac', sin=('wiring',), lod=((900, .3, 1, .02), (160, .06, .1, .1))),
    'guiada': dict(de=F + 'Weapons/GBU-12/GBU-12.ac', sin=('wing.0',), lod=((1300, .3, 1, .03), (200, .06, .1, .1))),
    'aletas': dict(de=F + 'Weapons/GBU-12/GBU-12.ac', solo=r'Wing\.0', lod=((224, .3, 1, .02), (60, .06, .1, .1))),
    'cohetera': dict(de=F + 'Weapons/LAU-68/LAU-68.ac', lod=((880, .3, 1, .02), (150, .06, .1, .1))),
    'cohete': dict(de=F + 'Weapons/LAU-68/Hydra70.ac', lod=((228, .3, 1, .02), (60, .06, .1, .1))),
    'tanque14': dict(de='../f-14b/Models/Stores/stores-model.ac', solo='exttank-right', mover=[-1.435, 2.095, -1.05], lod=((334, .3, 1, .02), (120, .06, .1, .1))),
    'tanque16': dict(de=F + 'External-stores/Fueltanks/370G.ac', sin=('filler',), tex={TF: '../../../f16.png'}, lod=((900, .3, 1, .02), (150, .06, .1, .1))),
    'pilones14': dict(de='../f-14b/Models/Stores/stores-model.ac', solo='pylons|launcher', mover=[0, 1, 0], lod=((520, .3, 1, .02), (150, .06, .1, .1))),
}
