"""Ornamentos de los paneles, en el espiritu del fileteado porteño: volutas de ancho variable, hojas y una flor.
Uso: python3 herramientas/filete/filete.py  (escribe src/filete.css)"""
import math, os
import urllib.parse as up


def cinta(P, W):
    """contorno cerrado de una linea con ancho variable"""
    a, b = [], []
    n = len(P)
    for i in range(n):
        x0, y0 = P[max(0, i - 1)]
        x1, y1 = P[min(n - 1, i + 1)]
        l = math.hypot(x1 - x0, y1 - y0) or 1
        nx, ny = -(y1 - y0) / l, (x1 - x0) / l
        x, y = P[i]
        a.append((x + nx * W[i], y + ny * W[i]))
        b.append((x - nx * W[i], y - ny * W[i]))
    q = a + b[::-1]
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in q) + 'Z'


def bez(p0, p1, p2, p3, n=22):
    r = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        r.append(tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)))
    return r


def espiral(cx, cy, r0, r1, a0, vueltas, n=54):
    """voluta que se enrosca de r0 a r1"""
    return [(cx + (r0 * (r1 / r0) ** (i / n)) * math.cos(a0 + vueltas * 2 * math.pi * i / n), cy + (r0 * (r1 / r0) ** (i / n)) * math.sin(a0 + vueltas * 2 * math.pi * i / n)) for i in range(n + 1)]


def voluta(cx, cy, r, a0, v, w):
    P = espiral(cx, cy, r, r * .13, a0, v)
    n = len(P) - 1
    return cinta(P, [w * (.25 + 1.0 * math.sin(math.pi * min(1, i / n * 1.25 + .06)) ** .8 * (1 - .62 * i / n)) for i in range(n + 1)]) + punto(*P[-1], w * 1.25)


def punto(x, y, r): return f'M{x - r:.1f} {y:.1f}a{r:.1f} {r:.1f} 0 1 0 {2 * r:.1f} 0a{r:.1f} {r:.1f} 0 1 0 {-2 * r:.1f} 0Z'


def hoja(p0, p1, p2, p3, w):
    P = bez(p0, p1, p2, p3)
    n = len(P) - 1
    return cinta(P, [w * math.sin(math.pi * (i / n) ** .62) + .12 for i in range(n + 1)])


def flor(cx, cy, r):
    s = ''
    for k in range(5):
        a = -math.pi / 2 + k * 2 * math.pi / 5
        P = []
        for i in range(25):
            t = i / 24 * 2 * math.pi
            u, v = r * (.56 + .46 * math.cos(t)), r * .36 * math.sin(t) * (1 + .25 * math.cos(t))
            P.append((cx + u * math.cos(a) - v * math.sin(a), cy + u * math.sin(a) + v * math.cos(a)))
        s += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in P) + 'Z'
    return s


ORO, CEL, ROJ, HOJ = '#e8b64c', '#8fcdf0', '#d8402f', '#5fae86'


def svg(w, h, cuerpo): return f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h}'>{cuerpo}</svg>"


def capa(d, c, extra=''): return f"<path d='{d}' fill='{c}'{extra}/>"


def esquina():
    d = voluta(34, 34, 25, math.pi * 1.02, 1.35, 3.0)
    d += hoja((9, 40), (4, 70), (12, 92), (6, 128), 2.7) + hoja((40, 9), (70, 4), (92, 12), (128, 6), 2.7)
    d += voluta(20, 82, 10, -.6, -1.05, 1.7) + voluta(82, 20, 10, 2.2, 1.05, 1.7)
    v = hoja((10, 62), (26, 66), (32, 74), (33, 92), 2.6) + hoja((62, 10), (66, 26), (74, 32), (92, 33), 2.6)
    f = flor(14, 14, 11)
    return svg(132, 132, capa(v, HOJ) + capa(d, ORO) + capa(f, ROJ) + capa(punto(14, 14, 3.1), '#ffe9b8'))


def guarda():
    d = v = ''
    for s in (1, -1):
        X = lambda x: 160 + s * x
        d += hoja((X(16), 16), (X(44), 2), (X(78), 28), (X(118), 15), 2.5) + hoja((X(100), 16), (X(120), 12), (X(140), 18), (X(158), 16), 1.3)
        d += voluta(X(44), 20 - 7, 8.5, math.pi / 2 if s > 0 else math.pi / 2, s * -1.15, 1.6) + voluta(X(84), 20, 7.5, -math.pi / 2, s * 1.1, 1.5)
        v += hoja((X(22), 17), (X(32), 26), (X(44), 29), (X(58), 26), 2.0) + hoja((X(60), 12), (X(70), 4), (X(82), 3), (X(94), 6), 1.8)
    return svg(320, 32, capa(v, HOJ) + capa(d, ORO) + capa(flor(160, 16, 12), ROJ) + capa(punto(160, 16, 3.3), '#ffe9b8'))


def viñeta():
    d = voluta(17, 12, 8, math.pi * .5, 1.15, 1.5) + hoja((17, 20), (30, 22), (36, 14), (50, 12), 1.7)
    return svg(52, 24, capa(d, ORO))


def sol():
    s = ''
    for k in range(32):
        a = k * math.pi / 16
        r1, w = (47, .085) if k % 2 == 0 else (42, .07)
        c, n = math.cos(a), math.sin(a)
        if k % 2: s += cinta([(50 + c * r - n * math.sin(r * .33) * 2.0, 50 + n * r + c * math.sin(r * .33) * 2.0) for r in range(20, r1, 2)], [max(.2, 2.3 * (1 - (r - 20) / (r1 - 20))) for r in range(20, r1, 2)])
        else: s += f'M{50 + math.cos(a - w * 1.6) * 20:.1f} {50 + math.sin(a - w * 1.6) * 20:.1f}L{50 + c * r1:.1f} {50 + n * r1:.1f}L{50 + math.cos(a + w * 1.6) * 20:.1f} {50 + math.sin(a + w * 1.6) * 20:.1f}Z'
    return svg(100, 100, capa(s, ORO) + capa(punto(50, 50, 18), '#ffd27a') + capa(punto(50, 50, 14.5), ORO))


u = lambda s: 'url("data:image/svg+xml,' + up.quote(s, safe="/:=' ()#,.-+*<>").replace('#', '%23').replace('<', '%3C').replace('>', '%3E') + '")'
if __name__ == '__main__':
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'filete.css')
    t = '/* generado por herramientas/filete/filete.py: no editar a mano */\n:root {\n' + ''.join(f'  --{n}: {u(s)};\n' for n, s in (('fil-esq', esquina()), ('fil-guarda', guarda()), ('fil-vin', viñeta()), ('fil-sol', sol()))) + '}\n'
    open(p, 'w').write(t)
    print(len(t) // 1024, 'KB')
    open('/tmp/fil.html', 'w').write('<body style="background:#0f2230;margin:20px">' + ''.join(f'<div style="width:{w}px;display:inline-block;margin:10px">{s}</div>' for s, w in ((esquina(), 400), (sol(), 260), (guarda(), 800), (viñeta(), 260))))
