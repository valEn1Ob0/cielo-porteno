/* ===== Destruccion por bloques =====
   La ciudad entera en bloques no entra en ninguna memoria. Por eso cada edificio sigue siendo una caja hasta que algo lo
   golpea: recien ahi se convierte en una grilla de bloques. Se le puede arrancar cualquier pedazo, se ven las habitaciones
   por dentro, y lo que queda sin apoyo se desprende como cuerpo rigido (cuerpos.js).

   Volumen: { i: edificio, D: medidas y semilla, C: color y tipo, n: cantidad por eje, c: medida del bloque,
              o: Uint8Array (0 vacio, 1 sano, 2 quemado), x, y, z, rot, vivos, ini } */
const BLQ = {
  on: true,
  v: new Map(), // por numero de edificio, o por nombre si es un hito
  max: 600,
  cola: [],
  pozo: null, // todas las cajas quietas se dibujan de una sola vez
  mat: null,
  dep: null,
  geo: null,
};
const POZO = { max: 24000, fin: 0, ent: new Map(), id: 0, sucio: false };

/* --- material: la misma fachada de los edificios, mas el interior a la vista en los cortes --- */
const BLQ_VS =
  'attribute vec3 aP,aS,aO;attribute vec4 aQ,aD,aC;vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}';
const BLQ_POS = 'vec3 transformed=qr(aQ,position*aS)+aP;';
const BLQ_CORTE = `vec3 tint=pow(vC.rgb,vec3(2.2));gE=vec3(0.);gN=vec3(0.);gW=0.;gR=.9;
vec3 rs=texture(uGa,vec3(vF/6.3+vR.y*5.,2.)).rgb;
if(st>9.5){diffuseColor.rgb=tint*(.5+rs*1.6)*.9;}
else{float ho=step(.5,vR.x),seco=dot(tint,vec3(.33));float qm=1.-smoothstep(.0,.07,seco);
vec2 cs=ho>.5?vec2(2.4):vec2(2.4,1.5),f=fract(vF/cs),m=f*cs;vec2 id=floor(vF/cs);float r=fract(sin(dot(id,vec2(12.9898,78.233))+vR.y*51.3)*43758.5453);
vec3 lad=mix(vec3(.36,.145,.085),vec3(.30,.27,.24),step(.75,r))*(.6+rs*1.3);float hil=step(.12,fract(vF.y/.21))*step(.08,fract(vF.x/.42+.5*step(.5,fract(vF.y/.42))));lad*=mix(.72,1.,hil*step(length(fwidth(vF)),.12)+step(.12,length(fwidth(vF))));
vec3 hor=vec3(.40,.385,.36)*(.55+rs*1.5);
if(ho>.5){/* piso de la planta que quedo al aire: tabiques y pisos distintos por ambiente */
float tb=step(m.x,.17)+step(m.y,.17);vec3 ps=r<.35?vec3(.27,.155,.075):r<.6?vec3(.42,.40,.35):r<.8?vec3(.20,.21,.20):vec3(.30,.10,.07);ps*=.62+rs*1.2;if(r>.35&&r<.8){vec2 b=step(.06,fract(vF/.6));ps*=.8+.2*b.x*b.y;}
diffuseColor.rgb=mix(ps,lad,min(tb,1.));}
else{float los=step(m.y,.24),tb=step(m.x,.17);
if(los>.5)diffuseColor.rgb=hor;else if(tb>.5)diffuseColor.rgb=lad;
else{/* habitacion abierta: se sigue el rayo hasta la pared, el techo o el piso */
vec3 V=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz),Nw=cross(vT,vB);vec3 d=vec3(dot(V,vT),dot(V,vB),-abs(dot(V,Nw)));vec2 lo=vec2(.17,.24);vec3 o=vec3(m,0.);
vec3 tt=vec3(d.x>0.?(cs.x-o.x)/d.x:(lo.x-o.x)/min(d.x,-1e-4),d.y>0.?(cs.y-o.y)/d.y:(lo.y-o.y)/min(d.y,-1e-4),(1.6+r)/max(-d.z,1e-3));float t=min(tt.x,min(tt.y,tt.z));vec3 h=o+d*t;
vec3 pa=r<.3?vec3(.55,.50,.40):r<.55?vec3(.38,.46,.50):r<.75?vec3(.52,.36,.30):vec3(.50,.52,.44);vec3 c=t==tt.y?(d.y>0.?vec3(.55):vec3(.24,.15,.08)):t==tt.x?pa*.72:pa;
if(t==tt.z){vec2 k=(h.xy-lo)/(cs-lo);if(k.y<.4&&k.x>.12&&k.x<.62&&fract(r*7.)>.35)c=mix(vec3(.24,.13,.07),vec3(.16,.20,.30),step(.5,fract(r*13.)));if(k.y>.5&&k.y<.82&&k.x>.66&&k.x<.88)c=vec3(.10,.11,.13);}
c*=.20+.8*exp(h.z*.75);diffuseColor.rgb=c*(.75+rs);gR=.85;gE=vec3(1.,.62,.28)*uNight*step(.86,fract(r*29.))*.22*exp(h.z*.6)*c;}}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.027,.025)*(.6+rs*2.),qm*.6);}
diffuseColor.rgb*=mix(1.,.65,uWet);gR=mix(gR,gR*.6,uWet);`;
function initBloques() {
  const B = G.bldPart;
  const m = (BLQ.mat = new THREE.MeshStandardMaterial({ roughness: 0.8 }));
  m.userData.u = B.u;
  const frag = { ...B.fr };
  const ST = 'float st=floor(vC.a*255.+.5);';
  frag.map_fragment = `${ST}if(vK>.5){${BLQ_CORTE}}else{${B.fr.map_fragment.replace(ST, '')}}`;
  for (const k of ['map_fragment', 'normal_fragment_maps', 'metalnessmap_fragment', 'aomap_fragment'])
    frag[k] = frag[k]
      .replaceAll('vec3 Nw=cross(vT,vec3(0.,1.,0.))', 'vec3 Nw=cross(vT,vB)')
      .replaceAll('vec3 d=vec3(dot(V,vT),V.y,', 'vec3 d=vec3(dot(V,vT),dot(V,vB),')
      .replaceAll('mat3(viewMatrix)*vec3(0.,1.,0.)', 'mat3(viewMatrix)*vB')
      .replaceAll('if(vR.x<.5){vec3 tv', 'if(vR.x<.5&&vK<.5){vec3 tv');
  patch(
    m,
    'bloque',
    BLQ_VS + 'varying vec3 vWp,vT,vB;varying vec2 vF,vCS;varying vec4 vC;varying vec3 vR;varying float vK;',
    {
      beginnormal_vertex: 'vec3 objectNormal=qr(aQ,normal);',
      begin_vertex:
        BLQ_POS +
        `vWp=(modelMatrix*vec4(transformed,1.)).xyz;vC=aC;vec3 lp=aO+position*aS;mat3 mm=mat3(modelMatrix);float up=step(.5,abs(normal.y));
vec3 hq=vec3(abs(lp.x)-aD.x*.5,lp.y-aD.y,abs(lp.z)-aD.z*.5);float casco=up>.5?step(-.03,hq.y)*step(.5,normal.y):(abs(normal.x)>.5?step(-.03,hq.x)*step(0.,lp.x*normal.x):step(-.03,hq.z)*step(0.,lp.z*normal.z));vK=max(1.-casco,step(.037,aC.a));vR=vec3(up,aD.w,aD.y);
vec3 tl=abs(normal.x)>.5?vec3(0.,0.,-normal.x):vec3(normal.z,0.,0.);vB=mm*qr(aQ,vec3(0.,1.,0.));vT=up>.5?vec3(aD.x,0.,aD.z):mm*qr(aQ,tl);vec3 ex=mm*qr(aQ,vec3(1.,0.,0.));vCS=vec2(ex.x,ex.z);
vF=up>.5?lp.xz:vec2(dot(lp,tl)+(casco>.5?aD.w*64.:64.),lp.y);`,
    },
    'varying vec3 vB;varying float vK;' + B.fh,
    frag,
  );
  const dm = (BLQ.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  patch(dm, 'bloqueD', BLQ_VS, { begin_vertex: BLQ_POS }, '', {});
  const g = (BLQ.geo = new THREE.BoxGeometry(1, 1, 1));
  BLQ.pozo = mallaBloques(POZO.max);
  BLQ.pozo.geometry.instanceCount = 0;
  scene.add(BLQ.pozo);
  g.deleteAttribute('uv');
}
const BLQ_AT = [
  ['aP', 3],
  ['aS', 3],
  ['aO', 3],
  ['aQ', 4],
  ['aD', 4],
];
function mallaBloques(n) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = BLQ.geo.index;
  g.setAttribute('position', BLQ.geo.attributes.position);
  g.setAttribute('normal', BLQ.geo.attributes.normal);
  for (const [k, s] of BLQ_AT) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true));
  g.instanceCount = n;
  const me = new THREE.Mesh(g, BLQ.mat);
  me.customDepthMaterial = BLQ.dep;
  me.castShadow = me.receiveShadow = true;
  me.frustumCulled = false;
  return me;
}

/* --- grilla --- */
const ixB = (v, x, y, z) => x + v.n[0] * (z + v.n[2] * y);
/* centro del bloque en coordenadas del edificio */
const cenB = (v, x, y, z, o) =>
  o.set((x + 0.5) * v.c[0] - v.D[0] / 2, (y + 0.5) * v.c[1], (z + 0.5) * v.c[2] - v.D[2] / 2);
/* del mundo al edificio y al reves */
const aLocal = (v, p, o) => {
  const dx = p.x - v.x,
    dz = p.z - v.z;
  return o.set(dx * v.ca + dz * v.sa, p.y - v.y, -dx * v.sa + dz * v.ca);
};
const aMundo = (v, l, o) => o.set(v.x + l.x * v.ca - l.z * v.sa, v.y + l.y, v.z + l.x * v.sa + l.z * v.ca);
const _g1 = V3(),
  _g2 = V3(),
  _g3 = V3(),
  _gq = new THREE.Quaternion();

/* cajas que cubren todos los bloques vivos: junta los iguales para dibujar pocas */
function cajas(v, o) {
  const [X, Y, Z] = v.n,
    r = [],
    K = v.col,
    vis = K || v.pz ? new Uint8Array(o.length) : cortesDe(v, o, r);
  for (let y = 0; y < Y; y++)
    for (let z = 0; z < Z; z++)
      for (let x = 0; x < X; x++) {
        const a = ixB(v, x, y, z),
          t = o[a];
        if (!t || vis[a]) continue;
        const c = K ? K[a] : 0,
          ig = (b) => o[b] === t && !vis[b] && (!K || K[b] === c);
        let w = 1,
          d = 1,
          h = 1;
        while (x + w < X && ig(ixB(v, x + w, y, z))) w++;
        ancho: while (z + d < Z) {
          for (let i = 0; i < w; i++) if (!ig(ixB(v, x + i, y, z + d))) break ancho;
          d++;
        }
        alto: while (y + h < Y) {
          for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) if (!ig(ixB(v, x + i, y + h, z + j))) break alto;
          h++;
        }
        for (let k = 0; k < h; k++)
          for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) vis[ixB(v, x + i, y + k, z + j)] = 1;
        r.push(x, y, z, w, h, d, t, c);
      }
  return r;
}
/* pasa las cajas a los datos que lee la placa. com: si es un cuerpo, su centro de masa; si no, se ubican en el mundo */
function datosCajas(v, r, com, q, p) {
  const n = r.length / 8,
    s = { n, aP: new Float32Array(n * 3), aS: new Float32Array(n * 3), aO: new Float32Array(n * 3), aQ: new Float32Array(n * 4), aD: new Float32Array(n * 4), aC: new Uint8Array(n * 4) }; // prettier-ignore
  _gq.copy(q || _g0);
  for (let i = 0; i < n; i++) {
    const [x, y, z, w, h, d, t, c] = r.slice(i * 8, i * 8 + 8),
      lx = (x + w / 2) * v.c[0] - v.D[0] / 2,
      ly = (y + h / 2) * v.c[1],
      lz = (z + d / 2) * v.c[2] - v.D[2] / 2;
    s.aO.set([lx, ly, lz], i * 3);
    s.aS.set([w * v.c[0], h * v.c[1], d * v.c[2]], i * 3);
    _g1.set(lx, ly, lz);
    if (com) _g1.sub(com);
    if (q) _g1.applyQuaternion(q).add(p);
    s.aP.set([_g1.x, _g1.y, _g1.z], i * 3);
    s.aQ.set([_gq.x, _gq.y, _gq.z, _gq.w], i * 4);
    s.aD.set(v.D, i * 4);
    const k = t === 2 ? 0.46 : 1,
      C = v.col
        ? [(c >> 16) & 255, (c >> 8) & 255, c & 255, 10]
        : t > 2
          ? t === 4
            ? [112, 62, 38, 10]
            : t === 5
              ? [142, 137, 128, 10]
              : [158, 152, 142, 10]
          : v.C;
    s.aC.set([C[0] * k, C[1] * k, C[2] * k, C[3]], i * 4);
  }
  return s;
}
const _g0 = new THREE.Quaternion();

/* --- pozo comun de cajas quietas: cada entrada ocupa un tramo --- */
function ponerPozo(id, s) {
  let e = POZO.ent.get(id);
  const A = BLQ.pozo.geometry.attributes,
    n = s ? s.n : 0;
  if (e && e.cap < n) {
    vaciar(e);
    POZO.ent.delete(id);
    e = null;
  }
  if (!e) {
    if (!n) return;
    const cap = Math.ceil(n * 1.3) + 2;
    if (POZO.fin + cap > POZO.max) compactar(cap);
    if (POZO.fin + cap > POZO.max) return;
    e = { s: POZO.fin, cap };
    POZO.fin += cap;
    POZO.ent.set(id, e);
  }
  e.d = s;
  vaciar(e);
  if (s) escribir(e, s);
  BLQ.pozo.geometry.instanceCount = POZO.fin;
  for (const k in A) if (k[0] === 'a') tramoAt(A[k], e.s * A[k].itemSize, e.cap * A[k].itemSize);
}
function tramoAt(at, a, n) {
  let b = a + n;
  if (at.updateRanges.length > 12) {
    for (const u of at.updateRanges) {
      a = Math.min(a, u.start);
      b = Math.max(b, u.start + u.count);
    }
    at.clearUpdateRanges();
  }
  at.addUpdateRange(a, b - a);
  at.needsUpdate = true;
}
const vaciar = (e) => {
  const at = BLQ.pozo.geometry.attributes.aS;
  at.array.fill(0, e.s * 3, (e.s + e.cap) * 3);
  tramoAt(at, e.s * 3, e.cap * 3);
};
function escribir(e, s) {
  const A = BLQ.pozo.geometry.attributes;
  for (const k of ['aP', 'aS', 'aO', 'aQ', 'aD', 'aC']) A[k].array.set(s[k], e.s * A[k].itemSize);
}
const lejos = (v) => Math.hypot(v.x - camera.position.x, v.z - camera.position.z);
/* junta los huecos; si aun asi no entra, borra los restos caidos mas lejanos */
function compactar(falta) {
  const orden = () => {
    let f = 0;
    for (const e of POZO.ent.values()) {
      e.s = f;
      e.cap = e.d ? e.d.n : 0;
      f += e.cap;
    }
    POZO.fin = f;
  };
  for (const [k, e] of POZO.ent) if (!e.d) POZO.ent.delete(k);
  orden();
  if (POZO.fin + falta > POZO.max) {
    const l = [...POZO.ent]
      .filter(([k]) => typeof k === 'string' && k[0] === 'r')
      .map(([k, e]) => [k, Math.hypot(e.d.aP[0] - camera.position.x, e.d.aP[2] - camera.position.z)])
      .sort((a, b) => b[1] - a[1]);
    let libre = POZO.max - POZO.fin;
    for (const [k] of l) {
      if (libre >= falta + 800) break;
      libre += POZO.ent.get(k).d.n;
      POZO.ent.delete(k);
    }
    /* ultimo recurso: los edificios rotos mas lejanos quedan como una caja de la altura que les queda */
    if (libre < falta)
      for (const v of [...BLQ.v.values()].sort((a, b) => lejos(b) - lejos(a))) {
        const e = POZO.ent.get(v.i);
        if (!e || e.d.n < 3) continue;
        if (libre >= falta + 1500) break;
        let y = v.o.length - 1;
        while (y > 0 && !v.o[y]) y--;
        libre += e.d.n - 1;
        e.d = datosCajas(v, [0, 0, 0, v.n[0], ((y / (v.n[0] * v.n[2])) | 0) + 1, v.n[2], 2, 0x6a655e], null, v.q, V3(v.x, v.y, v.z)); // prettier-ignore
      }
    orden();
  }
  BLQ.pozo.geometry.attributes.aS.array.fill(0);
  for (const e of POZO.ent.values()) escribir(e, e.d);
  const A = BLQ.pozo.geometry.attributes;
  for (const k in A)
    if (k[0] === 'a') {
      A[k].clearUpdateRanges();
      A[k].needsUpdate = true;
    }
}
/* cambia lo que se ve de una entrada y lo anota para la repeticion */
function mostrar(id, s) {
  const e = POZO.ent.get(id),
    antes = e ? e.d : null;
  ponerPozo(id, s);
  jot(
    () => ponerPozo(id, antes),
    () => ponerPozo(id, s),
  );
}

/* --- de caja a bloques --- */
function volumenDe(i) {
  let v = BLQ.v.get(i);
  if (v) return v;
  if (!BLQ.on || BLQ.v.size >= BLQ.max) return null;
  const o = i * 4,
    D = CITY.D,
    P_ = CITY.P;
  if (D[o + 1] < 1 || DES.hp.get(i)?.st === 3) return null;
  const w = D[o],
    h = D[o + 1],
    d = D[o + 2],
    lado = h > 40 ? 2.6 : w * d > 500 ? 2.4 : 1.8,
    n = [
      clamp(Math.round(w / lado), 1, 18),
      clamp(Math.round(h / (h > 40 ? 3 : 1.5)), 1, 64),
      clamp(Math.round(d / lado), 1, 18),
    ];
  keepB(i);
  v = nuevoVolumen(i, [w, h, d, D[o + 3]], [...CITY.C.slice(o, o + 4)], n, P_[o], P_[o + 1], P_[o + 2], P_[o + 3]);
  v.o.fill(1);
  v.vivos = v.ini = v.o.length;
  /* apoyado sobre otro edificio (torres escalonadas) o sobre el piso */
  v.apoyo = P_[o + 1] > landH(v.x, v.z) + 1 ? debajo(i, v) : -1;
  BLQ.v.set(i, v);
  D[o + 1] = 0;
  P_[o + 1] = -60;
  markB(i, 1);
  mostrar(i, datosVol(v));
  return v;
}
function nuevoVolumen(i, D, C, n, x, y, z, rot) {
  return {
    i, D, C, n, x, y, z, rot,
    c: [D[0] / n[0], D[1] / n[1], D[2] / n[2]],
    o: new Uint8Array(n[0] * n[1] * n[2]),
    ca: Math.cos(rot),
    sa: Math.sin(rot),
    q: new THREE.Quaternion().setFromAxisAngle(AXU, -rot),
    r: Math.hypot(D[0], D[2]) / 2,
    apoyo: -1,
    col: null,
    hp: new Map(),
    cont: false,
    rev: 0,
    vivos: 0,
    pend: null,
    imp: null,
  }; // prettier-ignore
}
/* de un hito solo se dibujan en bloques las piezas rotas: las demas conservan su forma */
const datosVol = (v) =>
  datosCajas(
    v,
    cajas(v, v.pz ? v.o.map((t, a) => (t && v.pz[v.own[a]].rota ? t : 0)) : v.o),
    null,
    v.q,
    _g2.set(v.x, v.y, v.z).clone(),
  );
function debajo(i, v) {
  let r = -1,
    m = 9;
  nearB(v.x, v.z, 6, (k) => {
    if (k === i) return;
    const q = k * 4,
      w = BLQ.v.get(k),
      tp = w ? w.y + w.D[1] : CITY.P[q + 1] + CITY.D[q + 1],
      d = Math.abs(v.y - tp);
    if (d < m && (w ? enPlanta(w, v.x, v.z) : footIn(k, v.x, v.z, 0.3))) {
      m = d;
      r = k;
    }
  });
  return m < 2.5 ? r : -1;
}
const enPlanta = (w, x, z) => {
  aLocal(w, _g3.set(x, 0, z), _g3);
  return Math.abs(_g3.x) < w.D[0] / 2 + 0.3 && Math.abs(_g3.z) < w.D[2] / 2 + 0.3;
};
/* hay un bloque vivo en ese punto? devuelve el volumen y deja en BQ el indice */
const BQ = { a: -1, x: 0, y: 0, z: 0 };
function dentroDe(v, x, y, z, r = 0) {
  if (y < v.y - r || y > v.y + v.D[1] + r || Math.abs(x - v.x) > v.r + r || Math.abs(z - v.z) > v.r + r) return false;
  const l = aLocal(v, _g3.set(x, y, z), _g3),
    a = [l.x + v.D[0] / 2, l.y, l.z + v.D[2] / 2];
  if (!r) {
    const i = Math.floor(a[0] / v.c[0]),
      j = Math.floor(a[1] / v.c[1]),
      k = Math.floor(a[2] / v.c[2]);
    if (i < 0 || j < 0 || k < 0 || i >= v.n[0] || j >= v.n[1] || k >= v.n[2]) return false;
    BQ.a = ixB(v, i, j, k);
    BQ.x = i;
    BQ.y = j;
    BQ.z = k;
    return v.o[BQ.a] > 0;
  }
  const lim = (t, m) => clamp(t, 0, m - 1),
    e = [0, 1, 2].map((q) => [
      lim(Math.floor((a[q] - r) / v.c[q]), v.n[q]),
      lim(Math.floor((a[q] + r) / v.c[q]), v.n[q]),
    ]);
  for (let j = e[1][0]; j <= e[1][1]; j++)
    for (let k = e[2][0]; k <= e[2][1]; k++)
      for (let i = e[0][0]; i <= e[0][1]; i++) {
        const q = ixB(v, i, j, k);
        if (v.o[q]) {
          BQ.a = q;
          BQ.x = i;
          BQ.y = j;
          BQ.z = k;
          return true;
        }
      }
  return false;
}
/* para aviones, balas y misiles: devuelve la altura del bloque tocado, o 0 */
function enBloque(x, y, z, r) {
  for (const v of BLQ.v.values())
    if (v.vivos && dentroDe(v, x, y, z, r)) {
      HIT.i = typeof v.i === 'number' ? v.i : -1;
      HIT.k = typeof v.i === 'number' ? null : v.i;
      return v.y + (BQ.y + 1) * v.c[1];
    }
  return 0;
}

/* --- romper --- */
const azarB = (a) => {
  const s = Math.sin(a * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/* arranca una esfera de radio r con borde irregular; fuerza: cuanto empuja lo que sale volando */
function romper(v, p, r, fuerza = 1, dir = null) {
  const l = aLocal(v, p, V3()),
    b = [0, 1, 2].map((q) => {
      const t = [l.x + v.D[0] / 2, l.y, l.z + v.D[2] / 2][q],
        R = r * 1.45;
      return [Math.max(0, Math.floor((t - R) / v.c[q])), Math.min(v.n[q] - 1, Math.floor((t + R) / v.c[q]))];
    });
  const fuera = [];
  let tizne = 0;
  for (let j = b[1][0]; j <= b[1][1]; j++)
    for (let k = b[2][0]; k <= b[2][1]; k++)
      for (let i = b[0][0]; i <= b[0][1]; i++) {
        const a = ixB(v, i, j, k);
        if (!v.o[a]) continue;
        cenB(v, i, j, k, _g1);
        const d = _g1.distanceTo(l) / r;
        if (d < 0.72 + azarB(a + v.D[3] * 977) * 0.42) {
          v.o[a] = 0;
          fuera.push([aMundo(v, _g1, V3()), a]);
        } else if (d < 1.18 + azarB(a * 3.7) * 0.12 && v.o[a] === 1 && fuerza > 0.5) {
          v.o[a] = 2;
          tizne++;
        }
      }
  if (!fuera.length) {
    if (tizne) revisarLuego(v);
    return 0;
  }
  v.vivos -= fuera.length;
  /* parte de lo arrancado sale como cascotes, el resto se hace polvo */
  const m = Math.min(fuera.length, 10 + fuerza * 14),
    s = Math.min(v.c[0], v.c[1], v.c[2]);
  for (let q = 0; q < m; q++) {
    const [w, a] = fuera[((q * fuera.length) / m) | 0];
    _g2.copy(w).sub(p);
    const d = Math.max(0.6, _g2.length());
    _g2.multiplyScalar(((9 + 17 * Math.random()) * fuerza) / d);
    _g2.y += (3 + Math.random() * 9) * fuerza;
    if (dir) _g2.addScaledVector(dir, 0.25);
    cascote(w, _g2, s * rnd(0.35, 0.95), colorDe(v, a));
  }
  dust(p.x, Math.max(p.y - 1, v.y), p.z, r * 0.8, clamp(fuera.length * 0.5, 3, 16) | 0);
  v.imp = { p: p.clone(), f: fuerza, r };
  if (v.pz) (v.golpe = v.golpe || []).push(v.imp);
  revisarLuego(v);
  return fuera.length;
}
function colorDe(v, a) {
  if (v.col) {
    const c = v.col[a];
    return [((c >> 16) & 255) / 330, ((c >> 8) & 255) / 330, (c & 255) / 330];
  }
  const r = Math.random();
  return r < 0.35 ? [0.42, 0.2, 0.13] : r < 0.75 ? [0.5, 0.48, 0.44] : [v.C[0] / 420, v.C[1] / 420, v.C[2] / 420];
}
function revisarLuego(v) {
  if (!v.rev) BLQ.cola.push(v);
  v.rev = 1;
}
/* balas: cada bloque aguanta algunos impactos */
function balaB(v, p, dmg) {
  if (!dentroDe(v, p.x, p.y, p.z, 0.6)) return;
  const a = BQ.a,
    c = cenB(v, BQ.x, BQ.y, BQ.z, _g1),
    h = (v.hp.get(a) || 0) + dmg;
  v.hp.set(a, h);
  if (h < 26) return;
  v.o[a] = 0;
  v.vivos--;
  aMundo(v, c, _g2);
  for (let k = 0; k < 2; k++) cascote(_g2, _g3.set(rnd(9), rnd(1, 8), rnd(9)), rnd(0.35, 0.8), colorDe(v, a));
  revisarLuego(v);
}

/* --- apoyo: que queda unido al piso y que se cae --- */
function apoyoVivo(v, x, z) {
  if (typeof v.i !== 'number' || v.apoyo < 0) return true;
  const w = BLQ.v.get(v.apoyo);
  if (!w) return DES.hp.get(v.apoyo)?.st !== 3;
  cenB(v, x, 0, z, _g1);
  aMundo(v, _g1, _g2);
  return dentroDe(w, _g2.x, w.y + w.D[1] - 0.2, _g2.z);
}
function vecinos(v, a, fn) {
  const [X, Y, Z] = v.n,
    x = a % X,
    z = ((a / X) | 0) % Z,
    y = (a / (X * Z)) | 0;
  if (x) fn(a - 1);
  if (x < X - 1) fn(a + 1);
  if (z) fn(a - X);
  if (z < Z - 1) fn(a + X);
  if (y) fn(a - X * Z);
  if (y < Y - 1) fn(a + X * Z);
}
/* grupos de bloques conectados dentro de o */
function grupos(v, o, desde) {
  const vis = new Uint8Array(o.length),
    r = [],
    corre = (ini) => {
      const g = [],
        q = ini;
      for (const a of q) vis[a] = 1;
      while (q.length) {
        const a = q.pop();
        g.push(a);
        vecinos(v, a, (b) => {
          if (o[b] && !vis[b]) {
            vis[b] = 1;
            q.push(b);
          }
        });
      }
      return g;
    };
  if (desde) corre(desde);
  for (let a = 0; a < o.length; a++) if (o[a] && !vis[a]) r.push(corre([a]));
  return r;
}
function revisar(v) {
  v.rev = 0;
  const [X, Y, Z] = v.n,
    PL = X * Z,
    base = [];
  if (v.pisa) for (const a of v.pisa) v.o[a] && base.push(a);
  else for (let a = 0; a < PL; a++) if (v.o[a] && apoyoVivo(v, a % X, (a / X) | 0)) base.push(a);
  const cae = grupos(v, v.o, base);
  for (const g of cae) soltar(v, g);
  /* resistencia: si una planta quedo con poco para sostener lo de arriba, o el peso quedo fuera de ella, cede */
  if (!v.pend && v.vivos && !v.pisa) {
    const arriba = new Float64Array(Y + 1),
      mx = new Float64Array(Y + 1),
      mz = new Float64Array(Y + 1);
    for (let y = Y - 1; y >= 0; y--) {
      let n = 0,
        sx = 0,
        sz = 0,
        x0 = 99,
        x1 = -1,
        z0 = 99,
        z1 = -1;
      for (let a = y * PL; a < (y + 1) * PL; a++)
        if (v.o[a]) {
          const x = a % X,
            z = ((a / X) | 0) % Z;
          n++;
          sx += x;
          sz += z;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          z0 = Math.min(z0, z);
          z1 = Math.max(z1, z);
        }
      const W = arriba[y + 1];
      if (n && W > 4) {
        const cx = mx[y + 1] / W,
          cz = mz[y + 1] / W,
          tope = PL * Math.max(Y * 2.4, 14), // lo que soporta la planta entera
          m = 0.15;
        if (W * PL > tope * n || cx < x0 - 0.5 + m || cx > x1 + 0.5 - m || cz < z0 - 0.5 + m || cz > z1 + 0.5 - m) {
          v.pend = { y, t: rnd(0.25, 0.9) };
          break;
        }
      }
      arriba[y] = W + n;
      mx[y] = mx[y + 1] + sx;
      mz[y] = mz[y + 1] + sz;
    }
  }
  v.imp = null;
  if (!v.cont && v.vivos < v.ini * 0.55) {
    v.cont = true;
    DES.n++;
  }
  if (typeof v.i === 'number') {
    clearTopB(v);
  } else if (v.pz) piezasDe(v);
  v.golpe = null;
  mostrar(v.i, v.vivos ? datosVol(v) : null);
  DES.bk = 1.2;
}
/* un grupo suelto pasa a ser cuerpo rigido, o cascotes si es chico */
function soltar(v, g) {
  v.vivos -= g.length;
  const im = v.imp;
  if (g.length < 5 || CRP.l.length >= CRP.max) {
    const paso = Math.max(1, Math.ceil(g.length / 40));
    g.forEach((a, k) => {
      if (k % paso === 0) {
        const X = v.n[0],
          Z = v.n[2];
        aMundo(v, cenB(v, a % X, (a / (X * Z)) | 0, ((a / X) | 0) % Z, _g1), _g2);
        cascote(_g2, _g3.set(rnd(3), rnd(-2, 3), rnd(3)), Math.min(...v.c) * rnd(0.6, 1), colorDe(v, a));
      }
    });
    for (const a of g) v.o[a] = 0;
    return;
  }
  const o = new Uint8Array(v.o.length);
  for (const a of g) {
    o[a] = v.o[a];
    v.o[a] = 0;
  }
  const b = cuerpo(v, o, g, null);
  if (b && v.D[1] > 24 && g.length > v.ini * 0.12) verDerrumbe(_g1.set(v.x, v.y, v.z).clone(), v.D[1]);
  if (b && im) {
    _g1.copy(b.p).sub(im.p);
    const d = Math.max(3, _g1.length());
    b.v.addScaledVector(_g1, (7 * im.f * Math.min(1, im.r / d)) / d);
    b.v.y = Math.min(b.v.y, 2);
  }
}
/* lo que estaba parado encima de un volumen: tanques, cupulas, carteles y torres mas finas */
function clearTopB(v) {
  const alto = (x, z) => {
    aLocal(v, _g3.set(x, v.y, z), _g3);
    const i = clamp(Math.floor((_g3.x + v.D[0] / 2) / v.c[0]), 0, v.n[0] - 1),
      k = clamp(Math.floor((_g3.z + v.D[2] / 2) / v.c[2]), 0, v.n[2] - 1);
    return v.o[ixB(v, i, v.n[1] - 1, k)];
  };
  nearB(v.x, v.z, v.r + 2, (k) => {
    const q = k * 4;
    if (k === v.i) return;
    const w = BLQ.v.get(k);
    if (w) {
      if (w.apoyo === v.i && w.vivos) revisarLuego(w);
      return;
    }
    if (CITY.D[q + 1] <= 0 || CITY.P[q + 1] < v.y + v.D[1] - 2.5 || CITY.P[q + 1] > v.y + v.D[1] + 2.5) return;
    if (!enPlanta(v, CITY.P[q], CITY.P[q + 2]) || alto(CITY.P[q], CITY.P[q + 2])) return;
    const n = volumenDe(k);
    if (n) {
      n.apoyo = v.i;
      revisarLuego(n);
    }
  });
  const cae = (x, z) => enPlanta(v, x, z) && !alto(x, z);
  sueltos(cae);
}
/* cede una planta: se desintegra y todo lo de arriba queda suelto */
function ceder(v) {
  const { y } = v.pend,
    [X, , Z] = v.n,
    PL = X * Z,
    l = [];
  v.pend = null;
  for (let a = y * PL; a < (y + 1) * PL; a++)
    if (v.o[a]) {
      v.o[a] = 0;
      l.push(a);
    }
  v.vivos -= l.length;
  const c = V3(),
    w = V3();
  l.forEach((a, k) => {
    aMundo(v, cenB(v, a % X, y, ((a / X) | 0) % Z, c), w);
    if (k % Math.ceil(l.length / 26) === 0) {
      _g1.set(w.x - v.x, 0, w.z - v.z).normalize();
      cascote(
        w,
        V3(_g1.x * rnd(4, 13), rnd(-1, 5), _g1.z * rnd(4, 13)),
        Math.min(...v.c) * rnd(0.4, 0.9),
        colorDe(v, a),
      );
    }
  });
  w.set(v.x, v.y + (y + 0.5) * v.c[1], v.z);
  dust(w.x, w.y, w.z, v.r, 14);
  ev(v.D[1] > 7 ? 'derrumbe' : 'roto', w.clone(), clamp(v.D[1] / 24, 0.5, 1.5));
  if (v.D[1] > 9) ev('despues', w.clone());
  if (v.D[1] > 24) verDerrumbe(V3(v.x, v.y, v.z), v.D[1]);
  const d = w.distanceTo(camera.position);
  if (d < 420) {
    camS.sh = Math.max(camS.sh, 0.9 * (1 - d / 420));
    rumble(0.7 * (1 - d / 420), 0.5, 600);
  }
  revisar(v);
}
function stepBloques(dt) {
  const q = BLQ.cola.splice(0, 10);
  for (const v of q) revisar(v);
  for (const v of BLQ.v.values())
    if (v.pend) {
      v.pend.t -= dt;
      if (Math.random() < 0.5) {
        const y = v.y + (v.pend.y + 0.5) * v.c[1],
          a = Math.random() * 6.28;
        emit(8, v.x + Math.cos(a) * v.r * 0.7, y, v.z + Math.sin(a) * v.r * 0.7, rnd(3), rnd(-2, 1), rnd(3), 2, 1.5);
      }
      if (v.pend.t <= 0) ceder(v);
    }
}
function limpiarBloques() {
  BLQ.v.clear();
  BLQ.cola.length = 0;
  POZO.ent.clear();
  POZO.fin = 0;
  BLQ.pozo.geometry.instanceCount = 0;
}
