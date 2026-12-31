/* ===== Consola de comandos =====
   Se abre con la tecla de la izquierda del 1, con la barra /, o desde Pausa. Se escribe, o se eligen los botones. */
const CON = { log: [], hist: [], h: 0, sug: [], cat: '', de: 'pausa', marca: null, prof: 0 };
const num = (v, d, a, b) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  if (Number.isNaN(n)) {
    if (d === undefined) throw new Error('Falta un número');
    return d;
  }
  return clamp(n, a ?? -1e9, b ?? 1e9);
};
const siNo = (v, act) => {
  if (v === undefined || v === '') return !act;
  if (/^(si|sí|1|on|true|activar)$/i.test(v)) return true;
  if (/^(no|0|off|false|quitar)$/i.test(v)) return false;
  throw new Error('Esperaba «si» o «no»');
};
const eleg = (v, l) => {
  const q = sinTilde(v || '');
  const r =
    l.find((o) => sinTilde(o) === q) ||
    l.find((o) => q && sinTilde(o).startsWith(q)) ||
    l.find((o) => q.length > 2 && sinTilde(o).includes(q));
  if (!r) throw new Error(`Opciones: ${l.join(', ')}`);
  return r;
};
const sinTilde = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const est = (n, v) => `${n}: ${v === true ? 'sí' : v === false ? 'no' : v}`;
const volando = () => {
  if (state === 'menu') throw new Error('Primero salí a volar');
};
const ajuste = (k, id, v) => {
  SET[k] = v;
  const e = $(id);
  if (e.type === 'checkbox') e.checked = v;
  else e.value = v;
  apply();
};
const lugares = () => Object.keys(LM).map((k) => sinTilde(LM[k][3]).replace(/ /g, '-'));
const truco = (k, nombre) => (a) => ((TR[k] = siNo(a[0], TR[k])), est(nombre, TR[k]));
const fis = (k, nombre, a, b) => (v) => ((TR[k] = num(v[0], 1, a, b)), ponerFisica(), est(nombre, '×' + TR[k]));
const ap = (o) => ({ ya: true, ...o });
/* cat, nombre, alias, argumentos, que hace, funcion, extras {op: opciones, ya: cierra y se ve, t: truco, bot: botones} */
const CMD = [];
const def = (cat, n, al, arg, d, f, x = {}) => CMD.push({ cat, n, al: al ? al.split(' ') : [], arg, d, f, ...x });

/* --- Graficos --- */
def('Gráficos', 'calidad', 'quality', 'auto|baja|media|alta|ultra', 'Nivel de detalle', (a) => (ajuste('q', 's-q', eleg(a[0], ['auto', 'baja', 'media', 'alta', 'ultra'])), est('Calidad', SET.q)), { op: ['auto', 'baja', 'media', 'alta', 'ultra'] }); // prettier-ignore
def('Gráficos', 'estilo', 'filtro color', 'nombre', 'Filtro de color', (a) => (ajuste('estilo', 's-est', eleg(a[0], Object.keys(FILT))), est('Estilo', SET.estilo)), { op: Object.keys(FILT) }); // prettier-ignore
def('Gráficos', 'resolucion', 'res', '10-150', 'Resolución de la imagen en %. Con 15 queda bien borrosa', (a) => ((TR.res = num(a[0], 100, 10, 150) / 100), (dynS = TR.res), resize(), est('Resolución', Math.round(TR.res * 100) + '%')), { op: ['100', '50', '15'] }); // prettier-ignore
def('Gráficos', 'campo', 'fov', '30-120', 'Ángulo de visión', (a) => ((TR.campo = num(a[0], 60, 30, 120) - 60), est('Campo visual', TR.campo + 60 + '°')), { op: ['45', '60', '90', '110'] }); // prettier-ignore
def('Gráficos', 'brillo', 'bloom', '0-8', 'Resplandor de luces y fuego', (a) => ((TR.brillo = num(a[0], 1, 0, 8)), est('Brillo', '×' + TR.brillo)), { op: ['0', '1', '3'] }); // prettier-ignore
def('Gráficos', 'luz', 'exposicion exposure', '0.2-3', 'Qué tan clara es la imagen', (a) => ((TR.luz = num(a[0], 1, 0.2, 3)), ponerEstilo(), est('Luz', '×' + TR.luz)), { op: ['0.6', '1', '1.5'] }); // prettier-ignore
def('Gráficos', 'nubes', 'clouds', 'si|no', 'Nubes volumétricas', (a) => (ajuste('clouds', 's-nub', siNo(a[0], SET.clouds)), est('Nubes', SET.clouds))); // prettier-ignore
def('Gráficos', 'desenfoque', 'blur', 'si|no', 'Desenfoque de movimiento', (a) => (ajuste('mb', 's-mb', siNo(a[0], SET.mb)), est('Desenfoque', SET.mb))); // prettier-ignore
def('Gráficos', 'alambre', 'wireframe', 'si|no', 'Dibuja el mundo en líneas', (a) => (alambre(siNo(a[0], alam)), est('Alambre', alam)), ap()); // prettier-ignore
def('Gráficos', 'fps', 'cl_showfps', 'si|no', 'Cuadros por segundo a la vista', (a) => (ajuste('fps', 's-fps', siNo(a[0], SET.fps)), est('FPS', SET.fps))); // prettier-ignore
def('Gráficos', 'datos', 'hud', 'si|no|minimos|completos', 'Datos en pantalla', (a) => { const v = sinTilde(a[0] || ''); if (/^(min|comp)/.test(v)) { ajuste('hudm', 's-hudm', v[0] === 'm' ? 'minima' : 'completa'); hudOn = true; return est('Datos', v); } hudOn = siNo(a[0], hudOn); return est('Datos en pantalla', hudOn); }, { op: ['si', 'no', 'minimos', 'completos'] }); // prettier-ignore
def('Gráficos', 'nombres', 'labels', 'si|no', 'Nombres de los lugares', (a) => (ajuste('labels', 's-lab', siNo(a[0], SET.labels)), est('Nombres', SET.labels))); // prettier-ignore
def('Gráficos', 'camara', 'cam', 'afuera|cabina|pasada', 'Cambia la cámara', (a) => { volando(); P.cam = ['afuera', 'cabina', 'pasada'].indexOf(eleg(a[0], ['afuera', 'cabina', 'pasada'])); camS.init = false; havePrev = false; return est('Cámara', a[0]); }, ap({ op: ['afuera', 'cabina', 'pasada'] })); // prettier-ignore

/* --- Fisica --- */
def('Física', 'gravedad', 'sv_gravity gravity', '0-4', '1 es la normal, 0.16 la de la Luna', fis('gravedad', 'Gravedad', 0, 4), { t: 1, op: ['1', '0.16', '0', '2'] }); // prettier-ignore
def('Física', 'tiempo', 'host_timescale camaralenta', '0.05-4', 'Cámara lenta o rápida', (a) => ((TR.tiempo = num(a[0], 1, 0.05, 4)), est('Tiempo', '×' + TR.tiempo)), ap({ t: 1, op: ['1', '0.25', '0.1', '2'] })); // prettier-ignore
def('Física', 'empuje', 'potencia turbo', '0-20', 'Fuerza de los motores', fis('empuje', 'Empuje', 0, 20), { t: 1, op: ['1', '3', '8'] }); // prettier-ignore
def('Física', 'sustentacion', 'lift', '0-5', 'Cuánto sostienen las alas', fis('sustentacion', 'Sustentación', 0, 5), { t: 1, op: ['1', '2'] }); // prettier-ignore
def('Física', 'resistencia', 'drag', '0-5', 'Freno del aire', fis('resistencia', 'Resistencia', 0, 5), { t: 1, op: ['1', '0.3', '3'] }); // prettier-ignore
def('Física', 'asistido', 'assist', 'si|no', 'Vuelo asistido: limita G y pérdida', (a) => (ajuste('assist', 's-as', siNo(a[0], SET.assist)), est('Vuelo asistido', SET.assist))); // prettier-ignore
def('Física', 'salvavidas', 'nochocar', 'si|no', 'Ayuda para no caerte ni chocar', (a) => (ajuste('salva', 's-sal', siNo(a[0], SET.salva)), est('Ayuda para no chocar', SET.salva))); // prettier-ignore

/* --- Avion --- */
def('Avión', 'dios', 'god inmortal', 'si|no', 'No te pueden derribar y rebotás en vez de estrellarte', truco('dios', 'Modo dios'), { t: 1 }); // prettier-ignore
def('Avión', 'fantasma', 'noclip atravesar', 'si|no', 'Atravesás los edificios', truco('fantasma', 'Fantasma'), {
  t: 1,
});
def('Avión', 'rebote', 'pelota', 'si|no', 'El avión rebota como una pelota', truco('rebote', 'Rebote'), ap({ t: 1 }));
def('Avión', 'avion', 'plane', 'carancho|chimango', 'Cambia de avión en pleno vuelo', (a) => { const v = eleg(a[0], ['carancho', 'chimango']); SET.av = v === 'chimango' ? 'f16' : 'f14'; saveSet(); cambiarEnVuelo(); return est('Avión', PLANES[SET.av].n); }, { op: ['carancho', 'chimango'] }); // prettier-ignore
def('Avión', 'tamano', 'tamaño size', '0.2-12', 'Avión gigante o en miniatura', (a) => (tamanoAvion(num(a[0], 1, 0.2, 12)), est('Tamaño', '×' + TR.tamano)), ap({ t: 1, op: ['1', '0.3', '3', '8'] })); // prettier-ignore
def('Avión', 'velocidad', 'speed', 'nudos', 'Te pone a esa velocidad', (a) => (volando(), (P.gnd = false), P.vel.copy(f_.copy(AXF).applyQuaternion(P.q)).multiplyScalar(num(a[0], 400, 0, 2500) / 1.944 / MPU), (TR.usado = true), est('Velocidad', num(a[0], 400) + ' nudos')), ap({ op: ['300', '600', '1200'] })); // prettier-ignore
def('Avión', 'altura', 'altitude', 'metros', 'Te pone a esa altura', (a) => (volando(), (P.gnd = false), (P.pos.y = Math.max(groundH(P.pos.x, P.pos.z) + 30, num(a[0], 800, 20, 20000) / MPU)), (havePrev = false), (camS.init = false), (TR.usado = true), est('Altura', num(a[0], 800) + ' m')), ap({ op: ['200', '1000', '5000'] })); // prettier-ignore
def('Avión', 'reparar', 'heal repair', '', 'Repara, rearma y llena el tanque', () => (volando(), rearm(1), (TR.usado = true), 'Avión como nuevo'), {}); // prettier-ignore
def('Avión', 'nafta', 'combustible fuel', 'kg|infinita|normal', 'Combustible', (a) => { volando(); if (/^inf/.test(a[0] || 'inf')) { TR.nafta = true; return 'Combustible infinito'; } if (/^nor/.test(a[0])) { TR.nafta = false; return 'Combustible normal'; } P.fd.fuel = num(a[0], 2000, 0, fcap()); TR.usado = true; return est('Combustible', Math.round(P.fd.fuel) + ' kg'); }, { op: ['infinita', 'normal', '300'] }); // prettier-ignore
def('Avión', 'romper', 'damage', 'parte [0-1]', 'Daña una parte del avión', (a) => { volando(); const k = Object.keys(COMP), q = eleg(a[0] || '?', k.map((c) => sinTilde(COMP[c]).replace(/ /g, '-'))); damageComp(k[k.findIndex((c) => sinTilde(COMP[c]).replace(/ /g, '-') === q)], num(a[1], 1, 0, 1)); return 'Dañado: ' + q.replace(/-/g, ' '); }, ap({ op: Object.keys(COMP).map((c) => sinTilde(COMP[c]).replace(/ /g, '-')) })); // prettier-ignore
def('Avión', 'estallar', 'kill suicidio', '', 'Tu avión estalla en pedazos', () => (volando(), P.dead ? 'Ya estallaste' : ((TR.dios = TR.rebote = false), die('Lo hiciste estallar'), 'Bum')), ap()); // prettier-ignore
def('Avión', 'estela', 'humo smoke', 'si|no', 'Humo de acrobacia', truco('estela', 'Humo'), ap());

/* --- Lugares --- */
def('Lugares', 'ir', 'tp teleport', 'lugar', 'Te lleva a un lugar de la ciudad', (a) => { volando(); const L = lugares(), q = eleg(a.join('-') || '?', L), l = LM[Object.keys(LM)[L.indexOf(q)]], x = wx(l[0]), z = wz(l[1]); const d = V3(P.vel.x, 0, P.vel.z); if (d.lengthSq() < 1) d.set(0, 0, -1); d.normalize(); P.gnd = false; P.pos.set(x - d.x * 420, Math.max(210, groundH(x, z) + 150), z - d.z * 420); lookQ(P.q, d.clone(), AXU); P.vel.copy(d).multiplyScalar(130); camS.init = false; havePrev = false; TR.usado = true; return 'Llegaste a ' + l[3]; }, ap({ op: lugares })); // prettier-ignore
def('Lugares', 'marcar', 'setspawn', '', 'Guarda dónde estás', () => (volando(), (CON.marca = [P.pos.clone(), P.q.clone(), P.vel.clone()]), 'Lugar guardado. Volvés con «volver»')); // prettier-ignore
def('Lugares', 'volver', 'spawn', '', 'Vuelve al lugar guardado', () => { volando(); if (!CON.marca) throw new Error('Primero usá «marcar»'); const [p, q, v] = CON.marca; P.pos.copy(p); P.q.copy(q); P.vel.copy(v); P.w.set(0, 0, 0); P.gnd = false; camS.init = false; havePrev = false; TR.usado = true; return 'De vuelta'; }, ap()); // prettier-ignore

/* --- Entorno --- */
def('Entorno', 'hora', 'time', 'HH:MM|amanecer|mediodia|atardecer|noche|real', 'Hora del día', (a) => { const v = sinTilde(a[0] || 'real'), m = v.match(/^(\d{1,2})(?:[:.](\d\d))?$/); if (m) { const d = clockText().d; addHours(+m[1] + (+m[2] || 0) / 60 - d.getUTCHours() - d.getUTCMinutes() / 60); } else setClock(eleg(v, ['amanecer', 'mediodia', 'atardecer', 'noche', 'real', 'rapido'])); stepSky(0, true); G.exRst = 1; return est('Hora', clockText().h.slice(0, 5)); }, { op: ['amanecer', 'mediodia', 'atardecer', 'noche', 'real'] }); // prettier-ignore
def('Entorno', 'clima', 'weather', 'nombre', 'Cambia el clima en el acto', (a) => { const v = eleg(a[0], [...Object.keys(WXM), 'variable']); setWeather(v, true); stepSky(0, true); return est('Clima', v); }, { op: [...Object.keys(WXM), 'variable'] }); // prettier-ignore
def('Entorno', 'viento', 'wind', 'm/s', 'Fuerza del viento', (a) => ((WX.tw = WX.wv = num(a[0], 5, 0, 60)), stepSky(0, true), est('Viento', WX.wv + ' m/s')), { op: ['0', '10', '35'] }); // prettier-ignore
def('Entorno', 'olas', 'mar waves', '0-6', 'Altura del oleaje', (a) => ((TR.mar = a[0] ? num(a[0], 1, 0, 6) : null), stepSky(0, true), est('Olas', TR.mar ?? 'según el viento')), { op: ['0.2', '1', '5'] }); // prettier-ignore
def('Entorno', 'niebla', 'fog', '0-2', 'Niebla sobre la ciudad', (a) => ((WX.tm = WX.mi = num(a[0], 0.06, 0, 2)), stepSky(0, true), est('Niebla', WX.mi)), { op: ['0', '0.6', '1.4'] }); // prettier-ignore
def('Entorno', 'aves', 'birds pajaros', 'gaviotas|palomas|chimangos|garzas|no|si', 'Aves cerca tuyo', (a) => { volando(); const L = { gaviotas: 'gaviota', palomas: 'paloma', chimangos: 'chimango', garzas: 'garza' }, v = eleg(a[0] || 'gaviotas', [...Object.keys(L), 'si', 'no']); if (v === 'no' || v === 'si') { AVE.on = v === 'si'; if (!AVE.on) limpiarAves(); return est('Aves', AVE.on); } f_.copy(AXF).applyQuaternion(P.q); const p = t1.copy(P.pos).addScaledVector(f_, 260), f = bandada(L[v], p.x, p.z, false, num(a[1], 9, 1, 30)); f.y = p.y; f.l.forEach((b) => (b.p.y = p.y + rnd(4))); TR.usado = true; return `${f.l.length} ${v} adelante`; }, ap({ op: ['gaviotas', 'palomas', 'chimangos', 'garzas', 'no'] })); // prettier-ignore
def('Entorno', 'rayo', 'lightning', '[cantidad]', 'Cae un rayo adelante tuyo', (a) => { volando(); const n = num(a[0], 1, 1, 20); for (let i = 0; i < n; i++) setTimeout(() => { f_.copy(AXF).applyQuaternion(P.q); strike(); }, i * 380); return n > 1 ? `${n} rayos` : 'Rayo'; }, ap({ op: ['1', '8'] })); // prettier-ignore

/* --- Destruccion --- */
def('Destrucción', 'explosion', 'explode boom', '[tamaño]', 'Explota lo que tenés en la mira', (a) => { volando(); const s = num(a[0], 2, 0.3, 9), p = puntoMira(); explotar(p, s); TR.usado = true; return est('Explosión', '×' + s); }, ap({ op: ['1', '3', '8'] })); // prettier-ignore
def('Destrucción', 'demoler', 'derrumbar', '[metros]', 'Tira abajo los edificios de adelante', (a) => { volando(); const r = num(a[0], 60, 10, 400) / MPU, p = puntoMira(); let n = 0; nearB(p.x, p.z, r, (i) => { if (CITY.D[i * 4 + 1] < 1 || n > 60) return; n++; DESQ.push([i, 900, V3(CITY.P[i * 4], CITY.P[i * 4 + 1] + 2, CITY.P[i * 4 + 2]), 7]); }); camS.sh = 1; TR.usado = true; return n ? `${n} edificios abajo` : 'No hay edificios ahí'; }, ap({ op: ['40', '120', '300'] })); // prettier-ignore
def('Destrucción', 'terremoto', 'sismo quake', '[segundos]', 'La ciudad se viene abajo', (a) => (volando(), (TR.sismo = num(a[0], 10, 1, 60)), (TR.usado = true), est('Terremoto', TR.sismo + ' s')), ap({ op: ['8', '30'] })); // prettier-ignore
def('Destrucción', 'meteoritos', 'meteors', '[cantidad]', 'Lluvia de meteoritos', (a) => lluvia('meteoritos', num(a[0], 15, 1, 120), 0.45), ap({ op: ['15', '60'] })); // prettier-ignore
def('Destrucción', 'bombardeo', 'carpet', '[cantidad]', 'Bombas sobre la ciudad', (a) => lluvia('bombas', num(a[0], 20, 1, 150), 0.25), ap({ op: ['20', '80'] })); // prettier-ignore
def('Destrucción', 'reconstruir', 'rebuild', '', 'Deja la ciudad como nueva', () => (rebuildCity(), 'Ciudad reconstruida'), {}); // prettier-ignore

/* --- Armas --- */
def('Armas', 'municion', 'ammo sv_infinite_ammo', 'infinita|normal', 'Balas, misiles y bombas sin fin', (a) => ((TR.municion = a[0] ? !/^nor|^no/.test(a[0]) : !TR.municion), est('Munición infinita', TR.municion)), { t: 1, op: ['infinita', 'normal'] }); // prettier-ignore
def('Armas', 'carga', 'loadout', 'nombre', 'Cambia el armamento', (a) => { const k = Object.keys(LOADS), v = eleg(a[0], k); SET.lo = v; saveSet(); if (state !== 'menu') (fillStores(), (P.wp = Object.keys(P.sto).find((q) => P.sto[q] && q !== 'tank') || 'msl')); return est('Armamento', LOADS[v].n); }, { op: Object.keys(LOADS) }); // prettier-ignore
def('Armas', 'dar', 'give', 'misiles|bombas|guiadas|cohetes [n]', 'Te da más armas', (a) => { volando(); const k = { misiles: 'msl', bombas: 'bomb', guiadas: 'gbu', cohetes: 'roc' }, v = eleg(a[0], Object.keys(k)), n = num(a[1], 10, 1, 99); if (k[v] === 'msl') P.msl += n; else P.sto[k[v]] += n; P.wp = k[v]; TR.usado = true; return `+${n} ${v}`; }, { op: ['misiles', 'bombas', 'guiadas', 'cohetes'] }); // prettier-ignore
def('Armas', 'balas', 'bullets', 'normales|explosivas|autos', 'Qué tira el cañón', (a) => ((TR.balas = eleg(a[0], ['normales', 'explosivas', 'autos'])), est('Balas', TR.balas)), ap({ t: 1, op: ['normales', 'explosivas', 'autos'] })); // prettier-ignore
def('Armas', 'cadencia', 'firerate', '0.2-6', 'Velocidad del cañón', (a) => ((TR.cadencia = num(a[0], 1, 0.2, 6)), est('Cadencia', '×' + TR.cadencia)), { t: 1, op: ['1', '4'] }); // prettier-ignore
def('Armas', 'dano', 'daño damage_scale', '0-50', 'Cuánto daño hacés', (a) => ((TR.dano = num(a[0], 1, 0, 50)), est('Daño', '×' + TR.dano)), { t: 1, op: ['1', '10'] }); // prettier-ignore
def('Armas', 'poder', 'explosiones', '0.2-6', 'Tamaño de todas las explosiones', (a) => ((TR.bum = num(a[0], 1, 0.2, 6)), est('Explosiones', '×' + TR.bum)), { t: 1, op: ['1', '2', '5'] }); // prettier-ignore

/* --- Rivales --- */
def('Rivales', 'rival', 'spawn_enemy summon', 'agil|veloz|as|dron [n]', 'Aparecen rivales adelante', (a) => { volando(); const k = eleg(a[0] || 'agil', Object.keys(KIND)), n = num(a[1], 1, 1, 12) | 0; f_.copy(AXF).applyQuaternion(P.q).setY(0).normalize(); for (let i = 0; i < n; i++) { const p = P.pos.clone().addScaledVector(f_, 900 + i * 60); p.x += rnd(260); p.z += rnd(260); p.y = clamp(P.pos.y + rnd(90), 260, 2400); spawnE(k, p, f_.clone().negate()); } TR.usado = true; return `${n} × ${KIND[k].n}`; }, ap({ op: Object.keys(KIND) })); // prettier-ignore
def('Rivales', 'derribar', 'killall butcher', '', 'Caen todos los rivales', () => { volando(); const l = E.filter((e) => !e.dead); l.forEach((e, i) => setTimeout(() => e.dead || ((e.golpe = e.pos.clone().add(V3(rnd(2), 0, rnd(2)))), downed(e)), i * 260)); TR.usado = true; return `${l.length} derribados`; }, ap()); // prettier-ignore
def('Rivales', 'pacificos', 'notarget', 'si|no', 'Los rivales no disparan', truco('pacificos', 'Rivales pacíficos'), {
  t: 1,
});
def('Rivales', 'oleada', 'wave', '', 'Viene la próxima oleada', () => (volando(), spawnWave(), (TR.usado = true), 'Oleada ' + wave), ap()); // prettier-ignore
def('Rivales', 'dificultad', 'skill', 'cadete|piloto|as', 'Qué tan buenos son', (a) => { const l = ['cadete', 'piloto', 'as'], v = l.indexOf(eleg(a[0], l)); ajuste('dif', 's-dif', v); return est('Dificultad', l[v]); }, { op: ['cadete', 'piloto', 'as'] }); // prettier-ignore
def('Rivales', 'numeral', 'wingman', 'si|no', 'Compañero de ala', (a) => { ajuste('numeral', 's-num', siNo(a[0], SET.numeral)); if (!SET.numeral) clearWing(); else if (state !== 'menu' && !WM) spawnWing(); return est('Numeral', SET.numeral); }); // prettier-ignore

/* --- Diversion --- */
def('Diversión', 'autos', 'cars', '[cantidad]', 'Llueven autos', (a) => lluvia('autos', num(a[0], 40, 1, 300), 0.09), ap({ op: ['40', '200'] })); // prettier-ignore
def('Diversión', 'fiesta', 'disco', 'si|no', 'El día entero pasa en segundos', truco('fiesta', 'Fiesta'), ap());
def('Diversión', 'luna', 'moon', '', 'Gravedad de la Luna y de noche', () => ((TR.gravedad = 0.16), ponerFisica(), setClock('noche'), stepSky(0, true), 'Un pequeño paso'), ap()); // prettier-ignore
def('Diversión', 'caos', 'chaos', '', 'Un poco de todo a la vez', () => (volando(), (TR.sismo = 14), lluvia('autos', 60, 0.12), lluvia('meteoritos', 20, 0.6), 'Agarrate'), ap()); // prettier-ignore
def('Diversión', 'foto', 'photo', '', 'Modo foto', () => (volando(), cerrarConsola(true), fotoOn('pausa'), ''), {});

/* --- Juego --- */
def('Juego', 'modo', 'gamemode map', 'libre|combate|despegue|porta|tutorial', 'Empieza una partida', (a) => { const v = eleg(a[0], ['libre', 'combate', 'despegue', 'porta', 'tutorial']); CON.marca = null; start(v); return ''; }, { op: ['libre', 'combate', 'despegue', 'porta', 'tutorial'], sale: 1 }); // prettier-ignore
def('Juego', 'mision', 'mission', '1-9', 'Empieza una misión', (a) => (startMission(num(a[0], 1, 1, MISS.length) - 1), ''), { op: () => MISS.map((_, i) => String(i + 1)), sale: 1 }); // prettier-ignore
def('Juego', 'normal', 'reset', '', 'Saca todos los trucos y vuelve a lo normal', () => { const u = hayTrucos(); trucosNormales(); TR.usado = u; return 'Todo como siempre. La próxima partida vuelve a contar para récords y medallas'; }); // prettier-ignore
def('Juego', 'trucos', 'status', '', 'Qué trucos hay activos', () => { const l = Object.keys(TR0).filter((k) => TR[k] !== TR0[k]); return l.length ? l.map((k) => est(k, TR[k])).join(' · ') : 'Ninguno'; }); // prettier-ignore
def('Juego', 'atajo', 'bind', 'tecla comando', 'Un comando en una tecla: atajo 5 explosion 3', (a) => { if (!a[0]) return Object.entries(SET.cmd || {}).map(([k, v]) => `${keyName(k)}: ${v}`).join(' · ') || 'No hay atajos'; const t = a[0].toUpperCase(), c = /^\d$/.test(t) ? 'Digit' + t : /^[A-Z]$/.test(t) ? 'Key' + t : /^F\d+$/.test(t) ? t : null; if (!c) throw new Error('Usá una letra, un número o F1 a F12'); SET.cmd = SET.cmd || {}; const q = a.slice(1).join(' '); if (!q) delete SET.cmd[c]; else if (Object.values(KB).includes(c)) throw new Error(`La ${t} ya se usa para volar`); else SET.cmd[c] = q; saveSet(); return q ? `${t} → ${q}` : `Atajo ${t} borrado`; }); // prettier-ignore
def('Juego', 'repetir', 'loop', 'veces comando', 'Repite un comando cada medio segundo', (a) => { const n = num(a[0], 1, 1, 50), q = a.slice(1).join(' '); if (!q) throw new Error('Falta el comando'); for (let i = 1; i < n; i++) setTimeout(() => state === 'fly' && correr(q, true), i * 500); correr(q, true); return `${n} veces: ${q}`; }, ap()); // prettier-ignore
def('Juego', 'limpiar', 'clear', '', 'Borra lo escrito', () => ((CON.log.length = 0), ''));
def('Juego', 'ayuda', 'help', '[comando]', 'Explica un comando o los lista', (a) => { if (!a[0]) return CATS().map((c) => `${c}: ${CMD.filter((q) => q.cat === c).map((q) => q.n).join(', ')}`).join('\n'); const c = buscarCmd(a[0]); if (!c) throw new Error('No conozco ese comando'); return `${c.n} ${c.arg}\n${c.d}${c.al.length ? `\nTambién: ${c.al.join(', ')}` : ''}`; }); // prettier-ignore

const CATS = () => [...new Set(CMD.map((c) => c.cat))];
const buscarCmd = (n) => {
  const q = sinTilde(n);
  return CMD.find((c) => sinTilde(c.n) === q || c.al.some((a) => sinTilde(a) === q));
};
function lluvia(k, n, cada) {
  volando();
  TR.cae.push({ k, n, cada, t: 0 });
  TR.usado = true;
  return `${n} ${k} en camino`;
}
/* otro avion sin perder lugar, rumbo ni velocidad */
function cambiarEnVuelo() {
  if (state === 'menu') return preview();
  const v = G.pj.grp.visible;
  setPlane(SET.av);
  G.pj.grp.visible = v;
  P.fd = Object.assign(newFdm(), { ac: SET.av === 'f16' ? PLANES.f16.ac : undefined });
  P.fd.pow = [0.8, 0.8];
  rearm(1);
  camS.init = false;
}
/* corre una linea: varios comandos separados por ; */
function correr(linea, callado) {
  if (CON.prof > 3) return { ya: false };
  CON.prof++;
  let ya = false,
    sale = false,
    ult = '';
  try {
    for (const parte of linea.split(';')) {
      const [n, ...a] = parte.trim().replace(/^\//, '').split(/\s+/);
      if (!n) continue;
      const c = buscarCmd(n);
      if (!c) {
        const p = CMD.find((q) => sinTilde(q.n).startsWith(sinTilde(n).slice(0, 3)));
        anotar(`No conozco «${n}».${p ? ` ¿Quisiste decir «${p.n}»?` : ' Escribí «ayuda».'}`, 'mal');
        continue;
      }
      try {
        const r = c.f(a);
        if (r) anotar(r, 'bien');
        ult = r || ult;
        ya = ya || !!c.ya;
        sale = sale || !!c.sale;
      } catch (e) {
        anotar(e.message, 'mal');
        ult = e.message;
      }
    }
  } finally {
    CON.prof--;
  }
  if (callado && ult) say(ult.split('\n')[0], 2.2, 'consola');
  return { ya, sale, ult };
}
function anotar(t, k = '') {
  CON.log.push([t, k]);
  if (CON.log.length > 80) CON.log.shift();
  const L = $('con-log');
  L.textContent = '';
  for (const [x, c] of CON.log) {
    const p = document.createElement('p');
    p.className = c;
    p.textContent = x;
    L.append(p);
  }
  L.scrollTop = L.scrollHeight;
}
function abrirConsola() {
  if (TU) return say('La consola se habilita al terminar el tutorial', 2.5, 'consola');
  if (state === 'fly' && !P.dead) {
    state = 'pause';
    CON.de = 'vuelo';
  } else if (state === 'pause') CON.de = 'pausa';
  else if (state === 'menu') CON.de = 'menu';
  else return;
  show('consola');
  if (!CON.log.length) anotar('Escribí un comando o elegí uno. Por ejemplo: ir obelisco · gravedad 0.16 · autos 100');
  dibujarPaleta();
  const i = $('con-in');
  i.value = '';
  sugerir();
  if (IN.src !== 'pad' && !IN.touch) i.focus();
  else $('con-cat').firstChild.focus();
}
/* quieto: solo la saca de la vista, sin volver al vuelo */
function cerrarConsola(quieto) {
  CON.h = 0;
  if (CON.de === 'menu') return show('menu');
  if (quieto) return show(null);
  state = 'pause';
  IN.hold = true;
  setPause(false);
}
function ejecutar(linea) {
  if (!linea.trim()) return;
  CON.hist.push(linea);
  CON.h = 0;
  anotar('› ' + linea, 'eco');
  const r = correr(linea);
  if (r.sale || $('consola').hidden) return;
  $('con-in').value = '';
  sugerir();
  pintarFondo();
  /* lo que se disfruta mirando vuelve solo al vuelo */
  if (r.ya && CON.de !== 'menu') {
    cerrarConsola();
    if (r.ult) say(r.ult.split('\n')[0], 2.4, 'consola');
  }
}
/* con el juego en pausa el fondo igual muestra el cambio de hora, clima o calidad */
const pintarFondo = () => {
  havePrev = false;
  G.rst = 1;
};
function dibujarPaleta() {
  const C = $('con-cat'),
    B = $('con-bot'),
    cs = CATS();
  CON.cat = CON.cat || cs[0];
  C.textContent = B.textContent = '';
  for (const c of cs) {
    const b = document.createElement('button');
    b.textContent = c;
    b.setAttribute('aria-pressed', c === CON.cat);
    b.onclick = () => {
      CON.cat = c;
      dibujarPaleta();
      [...$('con-cat').children].find((q) => q.textContent === c).focus();
    };
    C.append(b);
  }
  for (const c of CMD.filter((q) => q.cat === CON.cat)) {
    const f = document.createElement('div'),
      t = document.createElement('span'),
      n = document.createElement('b');
    n.textContent = c.n;
    t.append(n, ' ' + c.d);
    f.append(t);
    let op = typeof c.op === 'function' ? c.op() : c.op;
    if (!op) op = /^si\|no/.test(c.arg) ? ['si', 'no'] : c.arg && !c.arg.startsWith('[') ? [] : [''];
    const g = document.createElement('div');
    for (const o of op.length ? op : [null]) {
      const b = document.createElement('button');
      b.textContent = o === null ? 'Escribir' : o === '' ? 'Hacer' : o.replace(/-/g, ' ');
      b.setAttribute('aria-label', `${c.n} ${o || ''}`);
      b.onclick = () => {
        if (o !== null) return ejecutar(`${c.n} ${o}`.trim());
        $('con-in').value = c.n + ' ';
        $('con-in').focus();
        sugerir();
      };
      g.append(b);
    }
    f.append(g);
    B.append(f);
  }
}
function sugerir() {
  const v = $('con-in').value.replace(/^\//, ''),
    ul = v.split(';').pop().trimStart(),
    p = ul.split(/\s+/),
    S = $('con-sug');
  let l = [];
  if (p.length <= 1) {
    const q = sinTilde(p[0] || '');
    if (q)
      l = CMD.filter((c) => sinTilde(c.n).startsWith(q) || c.al.some((a) => sinTilde(a).startsWith(q)))
        .concat(CMD.filter((c) => q.length > 2 && !sinTilde(c.n).startsWith(q) && sinTilde(c.d).includes(q)))
        .slice(0, 7)
        .map((c) => [c.n, `${c.arg ? c.arg + '. ' : ''}${c.d}`]);
  } else {
    const c = buscarCmd(p[0]);
    if (c) {
      const op = (typeof c.op === 'function' ? c.op() : c.op) || (/^si\|no/.test(c.arg) ? ['si', 'no'] : []),
        q = sinTilde(p[p.length - 1]);
      if (p.length === 2) l = op.filter((o) => sinTilde(o).startsWith(q)).slice(0, 9).map((o) => [`${c.n} ${o}`, '']); // prettier-ignore
      if (!l.length) l = [[ul, `${c.arg}. ${c.d}`]];
    }
  }
  CON.sug = l;
  S.textContent = '';
  for (const [t, d] of l) {
    const b = document.createElement('button'),
      n = document.createElement('b');
    b.type = 'button';
    b.tabIndex = -1;
    n.textContent = t;
    b.append(n, ' ' + d);
    b.onclick = () => completar(t);
    S.append(b);
  }
}
function completar(t) {
  const i = $('con-in'),
    ya = i.value.includes(';') ? i.value.slice(0, i.value.lastIndexOf(';') + 1) + ' ' : '';
  i.value = ya + t + (t.includes(' ') ? '' : ' ');
  i.focus();
  sugerir();
}
function iniciarConsola() {
  const i = $('con-in');
  i.addEventListener('input', sugerir);
  i.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ejecutar(i.value);
    } else if (e.key === 'Tab' && CON.sug.length) {
      e.preventDefault();
      completar(CON.sug[0][0]);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      CON.h = clamp(CON.h + (e.key === 'ArrowUp' ? 1 : -1), 0, CON.hist.length);
      i.value = CON.h ? CON.hist[CON.hist.length - CON.h] : '';
      sugerir();
    }
  });
  $('con-ok').onclick = () => ejecutar(i.value);
  $('con-x').onclick = () => cerrarConsola();
  for (const b of document.querySelectorAll('[data-con]')) b.onclick = abrirConsola;
}
/* la tecla de la izquierda del 1 (°, º, ` o |) y la barra */
const teclaConsola = (e) => e.code === 'Backquote' || e.key === '/';
