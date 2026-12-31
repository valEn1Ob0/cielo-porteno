"""Barrios de la Ciudad (Buenos Aires Data, CC BY 2.5 AR) y localidades del Gran Buenos Aires (Wikidata, CC0) a puntos del mapa.
Uso: python3 herramientas/barrios/convertir.py caba_barrios.geojson argentina.json"""
import json, os, re, sys
import numpy as np

# de longitud y latitud a puntos del mapa del juego: ajuste contra 12 lugares conocidos, error menor a 10 puntos
A = np.array([[9021.83665, 30.7410384], [-29.0963053, -10953.3409], [527079.619, -376317.081]])
pto = lambda lon, lat: (np.stack([lon, lat, np.ones_like(lon)], -1) @ A)


def simplificar(P, tol):
    if len(P) < 3: return P
    a, b = P[0], P[-1]
    d = b - a
    L = np.hypot(*d)
    h = np.abs(d[0] * (P[:, 1] - a[1]) - d[1] * (P[:, 0] - a[0])) / L if L > 1e-9 else np.hypot(*(P - a).T)
    i = int(h.argmax())
    if h[i] <= tol: return np.array([a, b])
    return np.concatenate([simplificar(P[:i + 1], tol)[:-1], simplificar(P[i:], tol)])


NOM = {'NUÑEZ': 'Núñez', 'AGRONOMIA': 'Agronomía', 'CONSTITUCION': 'Constitución', 'SAN NICOLAS': 'San Nicolás', 'SAN CRISTOBAL': 'San Cristóbal', 'VELEZ SARSFIELD': 'Vélez Sarsfield', 'VILLA GRAL. MITRE': 'Villa Gral. Mitre', 'POMPEYA': 'Nueva Pompeya', 'NUEVA POMPEYA': 'Nueva Pompeya', 'MONTSERRAT': 'Monserrat', 'BOCA': 'La Boca', 'VILLA ORTUZAR': 'Villa Ortúzar', 'PATERNAL': 'La Paternal', 'VILLA PUEYRREDON': 'Villa Pueyrredón'}
MEN = {'De': 'de', 'Del': 'del', 'La': 'la', 'Las': 'las', 'Los': 'los', 'Y': 'y', 'El': 'el'}


def titulo(n):
    w = [x.capitalize() for x in n.split()]
    return ' '.join(x if i == 0 else MEN.get(x, x) for i, x in enumerate(w))


def main(caba, arg):
    B = []
    for f in json.load(open(caba, encoding='utf8'))['features']:
        n = f['properties']['BARRIO'].strip()
        g = f['geometry']
        an = [g['coordinates'][0]] if g['type'] == 'Polygon' else [p[0] for p in g['coordinates']]
        an.sort(key=len, reverse=True)
        P = pto(*np.array(an[0], float)[:, :2].T)
        m = len(P) // 2
        P = np.concatenate([simplificar(P[:m + 1], 2.2)[:-1], simplificar(P[m:], 2.2)])[:-1]
        x, y = P.T
        x1, y1 = np.roll(x, -1), np.roll(y, -1)
        c = x * y1 - x1 * y
        a = c.sum() / 2
        cx, cy = ((x + x1) * c).sum() / 6 / a, ((y + y1) * c).sum() / 6 / a
        B.append([NOM.get(n, titulo(n)), [int(round(cx)), int(round(cy))], int(round(abs(a) ** .5)), [int(round(v)) for v in P.ravel()]])
    B.sort(key=lambda b: b[0])
    R = json.load(open(arg, encoding='utf8'))
    R = R['cities']
    ca = {re.sub(r'\W', '', b[0].lower()) for b in B}
    G, vis = [], set()
    for r in R:
        la, lo = r.get('latitude'), r.get('longitude')
        if la is None or not (-35.0 < la < -34.3 and -58.95 < lo < -57.95): continue
        n = re.sub(r'\s*\(.*?\)', '', (r.get('translations') or {}).get('es') or r['name']).split(',')[0].strip()
        n = re.sub(r'^(Partido de|Ciudad de|Localidad de)\s+', '', n)
        if re.search(r'villa miseria|Área|Alambrado|Quinta Galli|Partido|Buenos Aires|Barrio |Estaci|Aeropuerto|^Isla|Autónoma|Uruguay|Country|Shopping', n, re.I) or len(n) < 3: continue
        x, y = pto(np.array(lo), np.array(la))
        k = re.sub(r'\W', '', n.lower())
        if k in vis: continue
        dentro = any(adentro(b[3], x, y) for b in B)
        if dentro: continue
        if any(abs(x - g[1]) + abs(y - g[2]) < 14 for g in G): continue
        vis.add(k)
        G.append([n, int(round(x)), int(round(y)), int(r.get('population') or 0)])
    G.sort(key=lambda g: -g[3])
    s = json.dumps(dict(caba=B, gba=G), ensure_ascii=False, separators=(',', ':'))
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'recursos', 'barrios.json')
    open(p, 'w', encoding='utf8').write(s + '\n')
    print(len(B), 'barrios,', len(G), 'localidades,', len(s) // 1024, 'KB')
    print('; '.join(b[0] for b in B))
    print('; '.join(g[0] for g in G))
    print([(b[0], b[1]) for b in B if b[0] in ('Recoleta', 'La Boca', 'Puerto Madero', 'Núñez', 'Liniers')])


def adentro(P, x, y):
    r = False
    n = len(P) // 2
    for i in range(n):
        x0, y0, x1, y1 = P[2 * i], P[2 * i + 1], P[(2 * i + 2) % (2 * n)], P[(2 * i + 3) % (2 * n)]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: r = not r
    return r


if __name__ == '__main__': main(*sys.argv[1:3])
