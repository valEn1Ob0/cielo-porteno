"""Que se toma de cada modelo, como se pinta y a que se conecta cada bisagra.
clases: 0 pintura, 1 metal, 2 goma y tela, 3 pieza con su propia textura, 4 luz propia, 5 plastico de cabina
corte: 1 ala izquierda, 2 ala derecha, 3 deriva izquierda, 4 deriva derecha, 5 tren"""
import re
import numpy as np
from PIL import Image, ImageDraw


def _tapar(im, cajas, k=1024):
    """borra letras e insignias: rellena cada caja con lo que hay alrededor"""
    import cv2
    a = np.asarray(im).copy()
    s = im.size[0] / k
    m = np.zeros(a.shape[:2], np.uint8)
    for x0, y0, x1, y1 in cajas: m[int(y0 * s):int(y1 * s), int(x0 * s):int(x1 * s)] = 255
    return Image.fromarray(cv2.inpaint(a[:, :, ::-1], m, 5, cv2.INPAINT_TELEA)[:, :, ::-1])


def _cambiar(im, reglas):
    """reglas: (condicion sobre r,g,b) -> color, conservando sombras"""
    a = np.asarray(im).astype(int).copy()
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    sal = a.copy()
    for f, c in reglas:
        q = f(r, g, b)
        sal[q] = c
    return Image.fromarray(sal.clip(0, 255).astype(np.uint8))


CEL, BLA, SOL = (108, 178, 222), (240, 243, 244), (232, 172, 28)


def _escarapela(im, x, y, r, k=1024):
    s = im.size[0] / k
    b = Image.new('RGBA', (int(r * 8), int(r * 8)), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    n = b.size[0]
    for c, f in ((CEL, 1), (BLA, 0.66), (CEL, 0.33)):
        d.ellipse([n / 2 * (1 - f), n / 2 * (1 - f), n / 2 * (1 + f) - 1, n / 2 * (1 + f) - 1], fill=c)
    b = b.resize((int(2 * r * s), int(2 * r * s)), Image.LANCZOS)
    im.paste(b, (int((x - r) * s), int((y - r) * s)), b)


def _bandera(im, x, y, w, h, k=1024):
    s = im.size[0] / k
    d = ImageDraw.Draw(im)
    for i, c in enumerate((CEL, BLA, CEL)): d.rectangle([x * s, (y + i * h / 3) * s, (x + w) * s, (y + (i + 1) * h / 3) * s], fill=c)
    r = h * 0.12
    d.ellipse([(x + w / 2 - r) * s, (y + h / 2 - r) * s, (x + w / 2 + r) * s, (y + h / 2 + r) * s], fill=SOL)


ROJO = lambda r, g, b: (r > 170) & (g < 60) & (b < 60)
BLANCO = lambda r, g, b: (r > 246) & (g > 246) & (b > 246)
NEGRO = lambda r, g, b: (r < 14) & (g < 14) & (b < 14)
BASE = (198, 197, 205)

PIZARRA = (92, 104, 118)


def _texto(im, x, y, t, alto, color=(70, 78, 88), k=1024, espejo=False):
    from PIL import ImageFont
    s = im.size[0] / k
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(alto * s * 1.36))
    b = Image.new('L', (int(alto * s * 6), int(alto * s * 1.8)), 0)
    ImageDraw.Draw(b).text((0, 0), t, fill=255, font=f)
    b = b.crop(b.getbbox())
    if espejo: b = b.transpose(Image.ROTATE_180)
    im.paste(Image.new('RGB', b.size, color), (int(x * s - b.size[0] / 2), int(y * s - b.size[1] / 2)), b)


def _lado14(textos, insignia, nasa, vf, extra, bandera, num):
    def f(im):
        im = _tapar(im, textos + [insignia, vf] + extra)
        # el numero de la deriva se tapa con el rojo de al lado antes de cambiar los colores
        k = im.size[0] / 1024
        ImageDraw.Draw(im).polygon([(x * k, y * k) for x, y in nasa], fill=(255, 0, 0))
        im = _cambiar(im, [(ROJO, PIZARRA), (BLANCO, CEL), (NEGRO, (62, 68, 76))])
        # el radomo iba blanco: queda del color del avion, un poco mas oscuro
        a = np.asarray(im).copy()
        n = np.asarray(f.nariz(im.size)) > 0
        cel = np.all(a == CEL, axis=-1)
        a[n & cel] = (150, 154, 162)
        im = Image.fromarray(a)
        _escarapela(im, (insignia[0] + insignia[2]) / 2, (insignia[1] + insignia[3]) / 2, 36)
        _bandera(im, bandera[0], bandera[1], 62, 38)
        _texto(im, num[0], num[1], '114', 34)
        return im
    def nariz(t):
        m = Image.new('L', t, 0)
        ImageDraw.Draw(m).rectangle([0, 0, t[0], int(t[1] * 0.775)], fill=255)
        return m
    f.nariz = nariz
    return f


def _tb1(im): return _cambiar(im, [(ROJO, (120, 126, 134)), (BLANCO, (150, 154, 162))])


def _tb2(im):
    im = _tapar(im, [(850, 440, 898, 475), (144, 745, 192, 781), (312, 775, 371, 815), (648, 836, 713, 878)])
    im = _cambiar(im, [(ROJO, (184, 184, 200))])
    _escarapela(im, 341, 797, 30)
    _escarapela(im, 681, 856, 30)
    _texto(im, 868, 455, '114', 24, espejo=True)
    return im


def _f16(im):
    # la goma trae el nombre de un fabricante: se vuelve a pintar lisa
    s = im.size[0] / 2048
    d = ImageDraw.Draw(im)
    x, y = 132 * s, 1632 * s
    for r in range(int(126 * s), int(80 * s), -1):
        c = 17 + int(10 * abs(((r / s) % 12) / 12 - 0.5))
        d.ellipse([x - r, y - r, x + r, y + r], outline=(c, c, c + 1), width=2)
    # deriva: franja celeste arriba y bandera; escarapelas en las alas
    a = np.asarray(im).copy()
    gris = np.abs(a.astype(int) - (188, 190, 196)).max(-1) < 22
    m = np.zeros(gris.shape, bool)
    for y0, y1 in ((118, 168), (662, 712)): m[int(y0 * s):int(y1 * s), int(1590 * s):int(1950 * s)] = True
    a[m & gris] = CEL
    im = Image.fromarray(a)
    for q in ((520, 222), (520, 752), (1500, 742), (1500, 1360)): _escarapela(im, *q, 48, 2048)
    _bandera(im, 1800, 232, 104, 64, 2048)
    _bandera(im, 1800, 534, 104, 64, 2048)
    return im


GEN = 'sim/multiplay/generic/'
P14 = {
    GEN + 'float[0]': 'flecha', 'surface-positions/wing-fold-pos-norm': 'flex',
    'surface-positions/left-spoilers': 'spoiL', 'surface-positions/inner-left-spoilers': 'spoiL',
    'surface-positions/right-spoilers': 'spoiR', 'surface-positions/inner-right-spoilers': 'spoiR',
    'surface-positions/rudder-pos-norm': 'timon', GEN + 'float[4]': 'estL', GEN + 'float[5]': 'estR',
    'surface-positions/flap-pos-norm': 'flap', GEN + 'float[2]': 'flap', GEN + 'float[3]': 'flap',
    'surface-positions/speedbrake-pos-norm': 'freno', 'gear/tailhook/position-norm': 'gancho',
    'gear/gear[0]/position-norm': 'tren', 'gear/gear[1]/position-norm': 'tren', 'gear/gear[2]/position-norm': 'tren',
    'gear/gear[0]/compression-adjusted-ft': 'comp0', 'gear/gear[1]/compression-norm': 'comp', 'gear/gear[2]/compression-norm': 'comp',
    'gear/gear[0]/rollspeed-ms': 'rueda', 'gear/gear[1]/rollspeed-ms': 'rueda', 'gear/gear[2]/rollspeed-ms': 'rueda',
    'controls/flight/NWS': 'nws', 'gear/launchbar/position-norm': 'barra',
    GEN + 'float[6]': 'sonda', 'engines/engine[0]/nozzle-pos-norm': 'tob0', 'engines/engine[1]/nozzle-pos-norm': 'tob1',
    'canopy/position-norm': 0.0,
}
P16 = {
    GEN + 'float[0]': 'tob0', GEN + 'float[6]': 'flapR', GEN + 'float[5]': 'flapL', 'surface-positions/flap-pos-norm': 'slat',
    'surface-positions/rudder-pos-norm': 'timon', GEN + 'float[4]': 'estR', 'surface-positions/elevator-pos-norm': 'estL',
    'gear/gear[0]/position-norm': 'tren', 'gear/gear[1]/position-norm': 'tren', 'gear/gear[2]/position-norm': 'tren',
    'gear/gear/compression-norm': 'comp0', 'gear/gear[1]/compression-norm': 'comp', 'gear/gear[2]/compression-norm': 'comp',
    GEN + 'float[7]': 'nws', 'rotors/main/blade[0]/position-deg': 'rueda', 'rotors/main/blade[1]/position-deg': 'rueda', 'rotors/main/blade[2]/position-deg': 'rueda',
    'surface-positions/speedbrake-pos-norm': 'freno', 'gear/tailhook/position-norm': 'gancho', 'canopy/position-norm': 0.0,
    'engines/engine[0]/n1': 'fan',
}
SIN14 = (r'halo|cone$|RBT|^/lgt|Vortex|ShockWave|strobe|Ladder|gear-indexer|convexhull|InNozzle.Open|LandingLight-off|'
         r'aim-|mk-83|exttank|pylons|^/shoot|lock|shoot|grip$|pilot-handle|0Inside|InnerWind|coll_|pos_|Slimmer|Reheat|Grids$')
TREN14 = r'^/(Fuselage\.0(01|02|03|04|08|09|10)_|.*NsGrDoor|.*Strut|.*Shock|.*Wheel|Brace|Tube|.*Compass|.*Sleeve|Downlock|CatBar|LandingLight)'
SIN16 = (r'Logo|logo|Vstab|/Rect$|Flame$|HighSpeed|FanR|/Chute$|RNLAF|AntiColl|PosLight|Formation|Low?Formation|Rudder\.00[1-2]|Inside$|InternalFrontGearDoor|BoxX')
RECETAS = {
    'f14': dict(
        proyecto='f-14b', escenas=['Models/f-14b.xml'], solo=r'^/', sin=r'^/.+/|' + SIN14, corrimiento=[0, 1.0, 0],
        vidrio=r'/(Canopy_0|Windshield_0)$', propiedades=P14,
        color=[(r'CanvasSeal', (0.2, 0.21, 0.23)), (r'/(ECM_0|Fin_0)$', (0.6, 0.6, 0.57)), (r'/(Fuselage_0|VentralFin.*_0|Fin\.002_0)$', (0.55, 0.56, 0.6))], atlas=(2048, 2048), calidad=84,
        clases=[(r'LandingLight', 4), (r'Nozzle|Fan[LR]|Guide|inlet$', 1), (r'NsWheel|MainWheel|Strut|Shock|Brace|Tube|Compass|Sleeve|Downlock|WheelBrake|CatBar|Jack|/Hook$|Well', 3), (r'CanvasSeal|CanopyInside', 2)],
        corte=[(r'^/(WingL|(Flap\d(Brow)?|FlapSeal\d|Spoiler\d|Slat\d)L)$', 1), (r'^/(WingR|(Flap\d(Brow)?|FlapSeal\d|Spoiler\d|Slat\d)R)$', 2), (r'^/(Fin_\d|RudderL)', 3), (r'^/(Fin\.001_\d|RudderR)', 4), (TREN14, 5)],
        pintar={
            'side1.nasa.png': _lado14([(50, 128, 154, 170), (198, 124, 338, 170)], (235, 446, 373, 517), [(92, 838), (166, 838), (196, 908), (118, 908)], (448, 650, 513, 677), [], (112, 900), (820, 420)),
            'side2.nasa.png': _lado14([(694, 119, 832, 164), (850, 121, 950, 166)], (637, 443, 774, 514), [(860, 830), (930, 830), (898, 898), (826, 898)], (546, 628, 610, 658), [(122, 560, 192, 642)], (838, 895), (200, 420)),
            'topbottom1.nasa.png': _tb1, 'topbottom2.nasa.png': _tb2,
        },
    ),
    'f16': dict(
        proyecto='f16', escenas=['Models/F-16.xml'], solo=r'^/[^/]+$|^/PW_nozzle', sin=SIN16, corrimiento=[0, 0.1, 0.8],
        vidrio=r'/Canopy(Back|Forward)Outside$', propiedades=P16,
        prestar=[(r'/Right(InnerStrut|Outer(Upper|Lower)Strut)$', r'/RightMainTire$', 0), (r'/Left(InnerStrut|Outer(Upper|Lower)Strut)$', r'/LeftMainTire$', 0)], atlas=(2048, 2048), calidad=84, pintar={'f16.png': _f16}, nitidez={'nozzle-section.png': 0.45},
        reducir=[(r'Lef$|Flap$', 0.35)],
        clases=[(r'nozzle|Nozzle|Fan|Turbine|Poly.001', 1), (r'Tire|Strut|Hook|/Box', 3)],
        corte=[(r'/(Left(Upper|Lower)(Aileron|Flap|Lef)|LWStation\d)$', 1), (r'/(Right(Upper|Lower)(Aileron|Flap|Lef)|RWStation\d)$', 2), (r'/(Tail|Rudder.*|Tail-antenna|FlashLight.*)$', 3), (r'Tire|Strut|GearDoor|MainDoor|/Box', 5)],
    ),
    'mig': dict(
        proyecto='MiG-29', escenas=['Models/Mig-29.xml'], sin=r'gear\d|wheel|Wheel|IRglass|Cockpit|Reheat|Light|trail|fx|GearWell|geaerwell|LouverDuct|Windscreen$|/Canopy$', corrimiento=[0, 0, -8.6],
        vidrio=r'^$', propiedades={'surface-positions/left-elevon-pos-norm': 'estL', 'surface-positions/right-elevon-pos-norm': 'estR', 'surface-positions/rudder-pos-norm': 'timon', 'controls/flight/aileron': 'alab', 'surface-positions/speedbrake-pos-norm': 0.0},
        atlas=(1024, 1024), calidad=78, clases=[(r'Nozzle|Combustion|Flameholder|Engine', 1)],
        corte=[(r'/(WingL|SlatsL|FlapsL|AileronL)$', 1), (r'/(WingR|SlatsR|FlapsR|AileronR)$', 2)],
    ),
    'mirage': dict(
        proyecto='Mirage-2000', escenas=['Models/main.xml', 'Models/Exhausts/exhausts.xml'], solo=r'^/', sin=r'BIPLACE|roue|axe|spirales|guns|antennes$|trous|perche|turbine|bruleur|verriere|vitres|Pylons|External|Effects|Parking|parachute', corrimiento=[0, 0.75, 0.4],
        propiedades={GEN + 'float[15]': 'alabG', GEN + 'float[18]': 'alabG', GEN + 'float[16]': 'elevG', GEN + 'float[17]': 'elevG', GEN + 'float[19]': 'timonG'},
        atlas=(1536, 1536), calidad=80, reducir=[(r'tuyere|elevon|aileron|direction|souris', 0.3), (r'fuselage|ailes', 0.75)], clases=[(r'tuyere|anneau', 1)],
        corte=[(r'^$', 1)],
    ),

}
S14, C14 = 'sim/model/f-14b/', 'fdm/jsbsim/systems/'
RECETAS['cab14'] = dict(
    proyecto='f-14b', escenas=['Models/f-14b.xml'], solo=r'^/all-cockpit', corrimiento=[0, 1.0, 0], lejos=0, chico=(50, 1500), error=0.05,
    filtro=lambda o, i: o['v'][:, 0].min() < -4.75 or re.search(r'bathtub-top|A1_L|helmet_rio|CPT-Seat', i),
    ocultar={'cabeza': r'/L-(head|face|visor|mask|collar|oxy)|helmet_pilot'},
    sin=r'scan|/MP\d|lock|/sw-|closure|target|tacan-(from|to|bear)|deviation|field|ladder|locpointer|gspointer|halo|lgt|checklists|range|threat|compass-rose|index-commanded|-(on|lit)$|light$|glass',
    sinTex=r'\.rgb$|numbers|digital', npant=4, pantallas=[(r'/ecm-bkg$', 0), (r'/screen-bkg-off$', 1)],
    propiedades={
        'orientation/roll-deg': 'rol', 'orientation/pitch-deg': 'cab', 'orientation/heading-magnetic-deg': 'rumbo', 'controls/flight/rudder': 'timon',
        'controls/flight/elevator': 'palA', 'controls/flight/aileron': 'palR', 'instrumentation/airspeed-indicator/indicated-speed-kt': 'kt', 'velocities/mach': 'mach',
        S14 + 'instrumentation/airspeed-indicator/safe-speed-limit-bug': 750.0, 'instrumentation/altimeter/indicated-altitude-ft': 'pies',
        'instrumentation/radar-altimeter/radar-altitude-ft': 'piesR', S14 + 'instrumentation/radar-altimeter/limit-bug': 200.0, 'instrumentation/vertical-speed-indicator/indicated-speed-fpm': 'fpm',
        'engines/engine[0]/oil-pressure-psi': 'aceite', 'engines/engine[1]/oil-pressure-psi': 'aceite', C14 + 'hydraulics/combined-system-psi': 'hidr', C14 + 'hydraulics/flight-system-psi': 'hidr',
        'engines/engine[0]/nozzle-pos-norm': 'tob0', 'engines/engine[1]/nozzle-pos-norm': 'tob1', 'surface-positions/flap-pos-norm': 'flap', S14 + 'controls/gear/ld-gear-handle-anim': 'palT',
        'fdm/jsbsim/fcs/left-elevator-pos-deg': 'colaL', 'fdm/jsbsim/fcs/right-elevator-pos-deg': 'colaR', 'controls/flight/wing-sweep-cmd': 'flecha', GEN + 'float[0]': 'flecha',
        'controls/engines/engine[0]/throttle': 'gas', 'instrumentation/turn-indicator/indicated-turn-rate': 'vir', 'instrumentation/slip-skid-ball/indicated-slip-skid': 'bola',
        'accelerations/pilot-gdamped': 'g', S14 + 'instrumentation/g-meter/g-max': 'gmax', S14 + 'instrumentation/g-meter/g-min': 'gmin', S14 + 'instrumentation/fuel-gauges/right-fus-feed-display': 'nafta', S14 + 'instrumentation/fuel-gauges/left-fus-feed-display': 'nafta',
        'instrumentation/clock/elapsed-sec': 'seg', 'instrumentation/clock/indicated-sec': 'seg', C14 + 'ecs/oxygen-quantity-liters': 8.0, C14 + 'hook/tailhook-cmd-norm': 'gancho', 'controls/flight/wingsweep-guard': 0.0,
        C14 + 'ecs/cabin-altitude-ft': 8000.0, 'engines/engine[0]/n2': 'n2',
    },
    atlas=(2048, 2048), calidad=80, nitidez={'all-cockpit-atlas-0.jpg': 0.9}, clases=[(r'L[LR]?-|hand|thumb|finger', 2), (r'.', 5)],
    color=[(r'CPT-Seat|/object$|/box$', (0.6, 0.6, 0.55)), (r'helmet', (0.75, 0.76, 0.75)), (r'visor', (0.03, 0.03, 0.04)), (r'L-(mask|face|oxy)', (0.10, 0.11, 0.10)), (r'L-head', (0.5, 0.36, 0.28)), (r'L[LR]?-(leg|thigh|tigh|arm|chest)', (0.30, 0.33, 0.22)), (r'hand|thumb|finger|wrist', (0.20, 0.23, 0.16)), (r'Boot', (0.07, 0.06, 0.05)), (r'L-(harness|life)', (0.16, 0.18, 0.13))],
)
RECETAS['cab16'] = dict(
    proyecto='f16', escenas=['Models/F-16.xml', ('Models/pilot_externalview.xml', '/piloto')], solo=r'^/interior|^/piloto', corrimiento=[0, 0.1, 0.8], lejos=0, chico=(36, 900), error=0.08,
    sin=r'B10|knee|KY_58|_50|-?b15$|block-15|/CDU|/PFD|hmcs|THREAT|/up/|/down/|/steady|/rdy|/disc|ar_nws|-axis$|tissue|HUDImage|HUDedge|BackGlass|tyre|_lit|----|-on$|Pilot_|springFast|Torus|patch|eye-balls|paper|/piloto/(mount|clip|knee)|canopy|IFF|/hud/|cables|survival|rocket|bottle|rails',
    npant=4, adelanto=0.014, pantallas=[(r'/MFDimage1$', 0), (r'/MFDimage2$', 2), (r'/DED/poly.003$', 3)],
    propiedades={
        'orientation/roll-deg': 'rol', 'orientation/pitch-deg': 'cab', 'orientation/heading-magnetic-deg': 'rumbo', 'controls/flight/rudder': 'timon', 'controls/flight/elevator': 'palA', 'controls/flight/aileron': 'palR',
        'controls/engines/engine/throttle-movement': 'gas', 'instrumentation/airspeed-indicator/indicated-speed-kt': 'kt', 'velocities/mach': 'mach', 'sim/model/f16/instrumentation/airspeed-indicator/safe-speed-limit-bug': 700.0,
        'instrumentation/slip-skid-ball/indicated-slip-skid': 'bola', 'instrumentation/turn-indicator/indicated-turn-rate': 'vir', 'f16/avionics/vvi-indicated-speed-fps': 'fps', 'instrumentation/clock/indicated-sec': 'seg',
        'consumables/fuel/total-fuel-lbs-10000': 'lbs', 'consumables/fuel/total-fuel-lbs-1000': 'lbs', 'consumables/fuel/total-fuel-lbs-100': 'lbs', C14 + 'hydraulics/sysa-psi': 'hidr', C14 + 'hydraulics/sysb-psi': 'hidr',
        'instrumentation/attitude-indicator[2]/indicated-roll-deg': 'rol', 'instrumentation/attitude-indicator[2]/indicated-pitch-deg': 'cab', 'engines/engine[0]/ftit-degc': 'temp', 'engines/engine[0]/nozzle-pos-norm-lag': 'tob0',
        'engines/engine[0]/oil-pressure-psi': 'aceite', 'engines/engine[0]/n2': 'n2', 'instrumentation/magnetic-compass/indicated-heading-deg': 'rumbo', 'f16/cockpit/oxygen-liters-output': 5.0, 'f16/cockpit/pressure-ft': 8000.0,
        'instrumentation/altimeter/indicated-altitude-ft': 'pies',
    },
    ocultar={'cabeza': r'/piloto/(L-(head|visor|mask|face|oxy|collar)|helmet|disk.001)'},
    color=[(r'/chair/(head|back-c|main|seat)', (0.4, 0.42, 0.36)), (r'/chair/', (0.55, 0.57, 0.55)), (r'/helmet', (0.75, 0.76, 0.75)), (r'visor', (0.03, 0.03, 0.04)), (r'/cylinder', (0.1, 0.1, 0.1))], nitidez={'Tex_0008_1.jpg': 0.35, 'Tex_0004_1.jpg': 0.35, 'face_a.png': 0.2, 'stick-color.png': 0.2, 'icp_controls.png': 0.5},
    atlas=(2048, 2048), calidad=80, clases=[(r'^/piloto', 2), (r'.', 5)],
)
