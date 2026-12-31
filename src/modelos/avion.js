/* ===== Aviones con modelo detallado =====
   La geometria viene de proyectos GPL para FlightGear (ver LICENCIAS.md), pasada por herramientas/aviones.
   Cada avion es una sola malla: cada vertice sabe a que pieza pertenece, y cada pieza se mueve con sus bisagras reales. */
const AVI = { m: {}, dat: null };
async function inflar(b64) {
  const s = atob(b64),
    a = new Uint8Array(s.length);
  for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i);
  return new Uint8Array(
    await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
  );
}
async function cargarAvion(n) {
  if (AVI.m[n]) return AVI.m[n];
  AVI.dat = AVI.dat || JSON.parse($('aviones').textContent);
  const d = AVI.dat[n],
    b = await inflar(d.g),
    dv = new DataView(b.buffer),
    lj = dv.getUint32(0, true),
    J = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + lj))),
    M = (AVI.m[n] = { n, ops: J.ops, piezas: J.piezas, mallas: {} });
  let o = 0;
  const bruto = b.subarray(4 + lj),
    /* los bytes altos y bajos vienen separados porque asi comprimen mejor */
    campo = (Tipo, largo) => {
      o += (4 - (o % 4)) % 4;
      const t = Tipo.BYTES_PER_ELEMENT,
        r = new Uint8Array(largo * t),
        q = bruto.subarray(o, o + largo * t);
      for (let k = 0; k < t; k++) for (let i = 0, j = k * largo; i < largo; i++) r[i * t + k] = q[j + i];
      o += largo * t;
      return new Tipo(r.buffer);
    };
  for (const k in J.mallas) {
    const { v, t, l, d: ini } = J.mallas[k];
    o = ini;
    const I = campo(Int32Array, t * 3),
      Lj = campo(Int32Array, (l || 0) * 3),
      p = campo(Int16Array, v * 3),
      nn = campo(Int8Array, v * 3),
      u = campo(Uint16Array, v * 2),
      c = campo(Uint8Array, v * 3),
      z = campo(Uint8Array, v * 3),
      P3 = new Float32Array(v * 3),
      N3 = new Float32Array(v * 3),
      U2 = new Uint16Array(v * 2),
      C4 = new Uint8Array(v * 4),
      S4 = new Uint8Array(v * 4),
      W4 = new Uint8Array(v * 4),
      Z4 = new Uint8Array(v * 4);
    for (const q of [I, Lj]) for (let i = 1; i < q.length; i++) q[i] += q[i - 1];
    for (let i = 0; i < v; i++) {
      for (let j = 0; j < 3; j++) {
        P3[i * 3 + j] = J.lo[j] + (p[j * v + i] + 32767) * J.esp;
        N3[i * 3 + j] = nn[j * v + i] / 127;
        C4[i * 4 + j] = c[j * v + i];
      }
      U2[i * 2] = u[i];
      U2[i * 2 + 1] = u[v + i];
      S4[i * 4] = z[i];
      W4[i * 4] = 255;
      Z4[i * 4] = z[v + i];
      Z4[i * 4 + 1] = z[2 * v + i];
    }
    const g = new THREE.BufferGeometry(),
      at = (a, s, nm) => new THREE.BufferAttribute(a, s, nm);
    g.setAttribute('position', at(P3, 3));
    g.setAttribute('normal', at(N3, 3));
    g.setAttribute('aUv', at(U2, 2, true));
    g.setAttribute('aCol', at(C4, 4, true));
    g.setAttribute('skinIndex', at(S4, 4));
    g.setAttribute('skinWeight', at(W4, 4, true));
    g.setAttribute('aZ', at(Z4, 4));
    g.setIndex(at(v < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
    g.boundingSphere = new THREE.Sphere(V3(), Math.hypot(...J.lo) + 3);
    M.mallas[k] = g;
    if (l) {
      /* de lejos: los mismos vertices con menos triangulos */
      const h = new THREE.BufferGeometry();
      for (const q in g.attributes) h.setAttribute(q, g.attributes[q]);
      h.setIndex(at(v < 65536 ? new Uint16Array(Lj) : new Uint32Array(Lj), 1));
      h.boundingSphere = g.boundingSphere;
      M.mallas.lejos = h;
    }
  }
  const im = new Image();
  im.src = 'data:image/webp;base64,' + d.t;
  await im.decode();
  const tx = new THREE.Texture(im);
  tx.flipY = false;
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  tx.needsUpdate = true;
  M.tx = tx;
  delete AVI.dat[n];
  return M;
}

/* --- Bisagras: cada pieza es una cadena de giros y desplazamientos que dependen de un dato del avion --- */
const _hq = new THREE.Quaternion(),
  _h1 = V3(),
  _h2 = V3();
function valorBisagra(p, x) {
  if (p.k) {
    const k = p.k,
      n = k.length - 1;
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[n][0]) return k[n][1];
    for (let i = 0; i < n; i++)
      if (x <= k[i + 1][0]) return lerp(k[i][1], k[i + 1][1], (x - k[i][0]) / (k[i + 1][0] - k[i][0] || 1));
  }
  const v = x * p.f + (p.o || 0);
  return p.l ? clamp(v, p.l[0], p.l[1]) : v;
}
/* esqueleto propio: las matrices se llenan a mano y viajan a la placa como textura */
function armazon(M) {
  const n = M.piezas.length,
    hu = Array.from({ length: n }, () => new THREE.Bone()),
    sk = new THREE.Skeleton(
      hu,
      hu.map(() => new THREE.Matrix4()),
    );
  sk.computeBoneTexture();
  sk.update = () => {};
  const a = {
    M,
    sk,
    n,
    val: M.ops.map(() => NaN),
    om: M.ops.map((p) => (p.t === 'm' ? matFija(p.m) : new THREE.Matrix4())),
    pm: M.piezas.map(() => new THREE.Matrix4()),
    ver: {},
    vz: null,
    usa: M.piezas.map((p) => p[0].filter((i) => M.ops[i].t !== 'm')),
  };
  return a;
}
const matFija = (m) => new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1); // prettier-ignore
/* e: datos del avion por nombre ('tren', 'flap', ...). Solo se recalcula lo que cambio */
function articular(a, e) {
  const { ops, piezas } = a.M;
  let algo = false;
  const camb = a.cam || (a.cam = new Uint8Array(ops.length));
  for (let i = 0; i < ops.length; i++) {
    const p = ops[i];
    camb[i] = 0;
    if (p.t === 'm') continue;
    const x = e[p.p] || 0;
    if (Math.abs(x - a.val[i]) < 1e-4) continue;
    a.val[i] = x;
    camb[i] = 1;
    algo = true;
    const v = valorBisagra(p, x),
      m = a.om[i];
    _h1.fromArray(p.e);
    if (p.t === 't') m.makeTranslation(_h1.x * v, _h1.y * v, _h1.z * v);
    else {
      _hq.setFromAxisAngle(_h1, v * 0.0174532925);
      m.makeRotationFromQuaternion(_hq);
      _h2.fromArray(p.c);
      _h1.copy(_h2).applyQuaternion(_hq);
      m.setPosition(_h2.sub(_h1));
    }
  }
  const vz = JSON.stringify(a.ver);
  if (!algo && vz === a.vz) return;
  const todo = vz !== a.vz,
    B = a.sk.boneMatrices;
  a.vz = vz;
  for (let i = 0; i < a.n; i++) {
    let c = todo;
    for (const j of a.usa[i]) c = c || camb[j];
    if (!c) continue;
    const m = a.pm[i].identity();
    for (const j of piezas[i][0]) m.multiply(a.om[j]);
    let oc = false;
    for (const q of piezas[i][1]) if (a.ver[q] === false) oc = true;
    if (oc) B.fill(0, i * 16, i * 16 + 16);
    else m.toArray(B, i * 16);
  }
  a.sk.boneTexture.needsUpdate = true;
}

/* --- Pintura: textura original mas tinte por arriba y por abajo, relieve de paneles, impactos, cortes y brasas --- */
/* insignia de las alas: centro y radio arriba, y lo mismo abajo. Se dibuja en la chapa misma, no en la textura */
const INSIG = {
  f14: [7.1, 2.98, 0.66, 7.1, 2.98, 0.66],
  f16: [2.7, 2.17, 0.6, 3.3, 2.14, 0.78],
};
const TINTES = {
  f14: [0x8f9cab, 0xc9d0d4],
  f16: [0xa9b4be, 0xbcc4c9],
};
function pielAvion(M, dm, tinte, o = {}) {
  /* el tercer dato puede ser cuanto aclarar; en los rivales es el color de sus detalles */
  const claro = tinte[2] < 9 ? tinte[2] : 0,
    m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  m.userData.u = {
    tJ: { value: jetTex },
    tA: { value: M.tx },
    cT: { value: new THREE.Color(tinte[0]).multiplyScalar(claro || 1.4) },
    cB: { value: new THREE.Color(tinte[1]).multiplyScalar(claro || 1.15) },
    uInA: { value: new THREE.Vector3(...(INSIG[M.n] || [0, 0, -1]).slice(0, 3)) },
    uInB: { value: new THREE.Vector3(...(INSIG[M.n] || [0, 0, 0, 0, 0, -1]).slice(3)) },
    uPiso: { value: new THREE.Vector2(...(M.n === 'cab16' ? [0.1, 0.85] : [0.3, 1.02])) },
    ...dm,
  };
  if (o.cab) m.defines = { ...m.defines, CABINA: 1 };
  if (o.resto) m.defines = { ...m.defines, RESTO: 1 };
  return patch(
    m,
    'avion' + (o.cab ? 1 : o.resto ? 2 : 0),
    'attribute vec2 aUv;attribute vec4 aCol,aZ;uniform vec4 uH[14];uniform int uHN;varying vec3 vBP,vOP,vON;varying vec2 vU;varying vec3 vCo;varying vec2 vZ;varying float vBo;',
    {
      begin_vertex: 'vec3 transformed=position;vOP=position;vU=aUv;vCo=aCol.rgb;vZ=aZ.xy;vBo=aZ.z/255.;',
      /* los golpes grandes hunden la chapa */
      skinning_vertex: `#include <skinning_vertex>
vBP=transformed;vON=objectNormal;for(int i=0;i<14;i++){if(i>=uHN)break;vec4 h=uH[i];if(h.w<.4)continue;float d=distance(transformed,h.xyz)/(h.w*2.2);transformed-=objectNormal*smoothstep(1.,.1,d)*h.w*.3;}`,
    },
    `uniform vec3 uSun,uSunCol,uAmb;uniform vec4 uH[14];uniform int uHN;uniform float uEmb;uniform vec4 uCor;uniform mat3 normalMatrix;uniform sampler2D tJ,tA;uniform vec3 cT,cB;uniform vec2 uPiso;uniform float uNight;uniform vec3 uInA,uInB;float gIn;varying vec3 vBP,vOP,vON;varying vec2 vU;varying vec3 vCo;varying vec2 vZ;varying float vBo;float gEm;vec4 gJ;
float cla(float k){return step(abs(vZ.x-k),.5);}
vec3 relieve(vec3 p,vec3 n,float k){vec2 dx=dFdx(vU),dy=dFdy(vU);const vec3 L=vec3(.33);float h=dot(texture2D(tA,vU).rgb,L);vec2 dh=vec2(dot(texture2D(tA,vU+dx).rgb,L)-h,dot(texture2D(tA,vU+dy).rgb,L)-h)*k;vec3 sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*(gl_FrontFacing?1.:-1.);vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*n-g);}`,
    {
      map_fragment: `vec2 ju=abs(vON.y)>.62?vOP.xz:vOP.yz;gJ=texture2D(tJ,ju/6.5);vec3 tx=texture2D(tA,vU).rgb*vCo;float pin=cla(0.);
diffuseColor.rgb=tx;if(pin>.5)diffuseColor.rgb*=mix(cB,cT,smoothstep(-.3,.25,vON.y))*mix(1.,gJ.a,.22);gEm=0.;gIn=0.;
{vec3 I=vON.y>0.?uInA:uInB;if(I.z>0.&&pin>.5&&abs(vON.y)>.35){float d=length(vec2(abs(vOP.x)-I.x,vOP.z-I.y))/I.z,w=max(fwidth(d),.004);gIn=smoothstep(1.+w,1.-w,d);
vec3 ce=vec3(.075,.33,.66),bl=vec3(.86,.87,.86);vec3 q=mix(vec3(.03,.10,.24),ce,smoothstep(.94+w,.94-w,d));q=mix(q,bl,smoothstep(.68+w,.68-w,d));q=mix(q,ce,smoothstep(.36+w,.36-w,d));diffuseColor.rgb=mix(diffuseColor.rgb,q*mix(1.,gJ.a,.35),gIn);}}
{float co=vZ.y<.5?-9.:vZ.y<1.5?abs(vOP.x)-uCor.x:vZ.y<2.5?abs(vOP.x)-uCor.y:vZ.y<3.5?vOP.y-uCor.z:vZ.y<4.5?vOP.y-uCor.w:-9.;
float nz=texture2D(tJ,vBP.xz*.21+vBP.y*.13).b,nf=texture2D(tJ,vBP.xz*.9+vBP.yy*.7).b;float cc=co-(nf-.45)*1.3;if(cc>0.)discard;float bk=smoothstep(-1.1,-.05,cc);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),bk*.9);gEm+=smoothstep(-.18,-.02,cc)*uEmb;
for(int i=0;i<14;i++){if(i>=uHN)break;vec4 h=uH[i];float d=distance(vBP,h.xyz)/abs(h.w)+(nz-.45)*1.5;float so=smoothstep(2.6,.5,d);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015),so*.92);float rim=smoothstep(.62,.5,d)*smoothstep(.36,.46,d);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.5),rim*step(abs(h.w),.5));if(h.w>.5&&d<.3&&vZ.x<.5)discard;if(d<.4){diffuseColor.rgb=vec3(.003);}gEm+=smoothstep(.75,.45,d)*smoothstep(.3,.45,d)*uEmb*step(.5,h.w);}}
if(!gl_FrontFacing&&pin>.5)diffuseColor.rgb*=.12;
#ifdef RESTO
{float r1=texture2D(tJ,vBP.xz*.13+vBP.y*.21).b,r2=texture2D(tJ,vBP.zy*.55+vBP.x*.3).b;float q=clamp(vBo*1.25+(r1-.42)*2.4,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb*.86,vec3(.016,.014,.013),q*.93);gEm+=smoothstep(.86,1.02,vBo+(r2-.5)*.7)*uEmb*.45;}
#endif
#ifdef CABINA
diffuseColor.rgb*=mix(.22,1.,smoothstep(uPiso.x,uPiso.y,vBP.y));
#endif`,
      emissivemap_fragment: `totalEmissiveRadiance+=vec3(9.,1.9,.25)*gEm+tx*cla(4.)*6.;
#ifdef CABINA
{float cl=max(tx.r,max(tx.g,tx.b));totalEmissiveRadiance+=tx*smoothstep(.3,.75,cl)*cla(5.)*(.012+uNight*.34);}
#endif
{vec3 Vr=normalize(vViewPosition);float bo=pow(1.-clamp(abs(dot(normal,Vr)),0.,1.),3.5),co=pow(max(dot(-Vr,mat3(viewMatrix)*uSun),0.),2.);totalEmissiveRadiance+=bo*(uAmb*.42+uSunCol*(.012+.11*co))*(1.-roughnessFactor*.5)*(1.-.88*gIn);}`,
      roughnessmap_fragment:
        'float roughnessFactor=clamp(gIn>.5?.62:pin>.5?gJ.b-.02:cla(1.)>.5?.32+gJ.b*.25:cla(2.)>.5?.92:cla(5.)>.5?.62:.5,.12,1.);',
      metalnessmap_fragment: 'float metalnessFactor=cla(1.)>.5?.85:cla(3.)>.5?.3:pin>.5?.22*(1.-gIn):0.;',
      normal_fragment_maps: `{float cer=smoothstep(60.,14.,length(vViewPosition));normal=relieve(-vViewPosition,normal,cer*.02);if(pin>.5){vec2 e=gJ.rg*2.-1.;vec3 dN=abs(vON.y)>.62?vec3(e.x,0.,e.y):vec3(0.,e.x,e.y);normal=normalize(normal+normalMatrix*dN*.18);}}`,
    },
  );
}
const vidrioAvion = (o = {}) =>
  new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0x10181c,
    roughness: 0.03,
    metalness: 0.5,
    transparent: true,
    opacity: o.op ?? 0.26,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
/* arma el avion n y devuelve lo que usan el vuelo, los daños, la repeticion y la rotura */
function montarAvion(n, o = {}) {
  const M = AVI.m[n],
    j = new THREE.Group(),
    b = new THREE.Group(),
    dm = newDM(),
    a = armazon(M),
    K = {
      n,
      grp: j,
      body: b,
      dm,
      a,
      pl: [],
      noz: [],
      lt: [],
      tinte: o.tinte || TINTES[n],
      cor: dm.uCor.value,
      hn: 0,
      ...o.k,
    };
  j.add(b);
  const mk = (g, m, sombra) => {
    const s = new THREE.SkinnedMesh(g, m);
    s.bind(a.sk, new THREE.Matrix4());
    s.bindMode = 'detached';
    s.boundingSphere = g.boundingSphere;
    s.castShadow = sombra;
    s.receiveShadow = true;
    b.add(s);
    return s;
  };
  K.mat = pielAvion(M, dm, K.tinte);
  K.cu = mk(M.mallas.cuerpo, K.mat, true);
  K.le = mk(M.mallas.lejos, K.mat, true);
  K.le.visible = false;
  if (M.mallas.vidrio) {
    K.vi = mk(M.mallas.vidrio, vidrioAvion(o.vidrio), false);
    K.vi.renderOrder = 4;
  }
  for (const [x, y, z, r] of o.tob || []) {
    const d = mesh(new THREE.CircleGeometry(r * 0.95, 24), nozInMat(), x, y, z - (o.hondo || 0.8));
    d.castShadow = false;
    b.add(d);
    K.noz.push(d);
    const pg = new THREE.CylinderGeometry(0.03, r * 0.86, 1, 20, 14, true);
    pg.rotateX(Math.PI / 2);
    pg.translate(0, 0, 0.5);
    const p = mesh(pg, plumeMat(), x, y, z);
    p.castShadow = p.receiveShadow = false;
    p.scale.set(1, 1, 6);
    p.renderOrder = 5;
    b.add(p);
    K.pl.push(p);
  }
  for (const [x, y, z, c, s = 0.07] of o.luces || []) {
    const l = mesh(new THREE.SphereGeometry(s, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }));
    l.castShadow = false;
    l.userData.p = V3(x, y, z);
    l.position.set(x, y, z);
    b.add(l);
    K.lt.push(l);
  }
  b.scale.setScalar(o.esc || 0.72);
  articular(a, K.e || (K.e = {}));
  return K;
}

/* --- Los aviones del juego --- */
const LUZ = { r: [14, 0.5, 0.3], v: [0.3, 12, 2], b: [9, 9, 9] };
const buildPlayerJet = () =>
  montarAvion('f14', {
    tob: [
      [-1.49, -0.26, 8.35, 0.52],
      [1.49, -0.26, 8.35, 0.52],
    ],
    hondo: 1.35,
    luces: [
      [-9.5, 0.33, 3.3, LUZ.r],
      [9.5, 0.33, 3.3, LUZ.v],
      [0, 0.2, 9.1, LUZ.b, 0.05],
    ],
    k: { gh: 1.62, ojo: V3(0, 1.27, -5.08), ala: [9.5, 0.33, 3.4], corte: [6.2, 1.7], est: est14 },
  });
const buildF16 = () =>
  montarAvion('f16', {
    tob: [[0, 0.1, 6.2, 0.46]],
    hondo: 0.95,
    luces: [
      [-4.6, 0.1, 2.4, LUZ.r],
      [4.6, 0.1, 2.4, LUZ.v],
      [0, 1.24, 6.3, LUZ.b, 0.05],
    ],
    k: { gh: 1.25, ojo: V3(0, 0.95, -3.25), ala: [4.75, 0.12, 2.6], corte: [3.3, 2.3], one: true, est: est16 },
  });
/* rivales: los dos primeros comparten la celda bimotor, el interceptor es de ala delta */
function buildBandit(kind = 'agil') {
  const KD = KIND[kind],
    d = !!KD.delta;
  return montarAvion(d ? 'mirage' : 'mig', {
    tinte: KD.col,
    esc: 0.95,
    tob: d
      ? [[0, 0.23, 7.4, 0.42]]
      : [
          [-0.957, -0.176, 6.1, 0.4],
          [0.957, -0.176, 6.1, 0.4],
        ],
    hondo: 0.7,
    k: { ala: d ? [4.4, -0.4, 5] : [5.6, 0.2, 3.4], est: d ? estD : estM, corte: d ? [99, 99] : [3.4, 99] },
  });
}
/* de los mandos del simulador a los datos de las bisagras de cada avion */
const G57 = 57.29578;
function est14(e, o, K) {
  const sw = o.sw || 0,
    cola = clamp(-(o.de || 0) * 0.36, -0.5, 0.4) * G57,
    da = o.da || 0,
    fr = o.brk || 0;
  e.flecha = 0.294 + sw * 0.706;
  e.flex = clamp(((o.n || 1) - 1) * 0.115, -0.25, 0.9) * (1 - sw * 0.55);
  e.estL = (cola + da * 7.5) / 19;
  e.estR = (cola - da * 7.5) / 19;
  e.timon = (o.dr || 0) * 0.61;
  e.spoiL = sw > 0.75 ? 0 : clamp(-da, 0, 1) * 0.7 + (K.tierra || 0);
  e.spoiR = sw > 0.75 ? 0 : clamp(da, 0, 1) * 0.7 + (K.tierra || 0);
  e.flap = o.flap || 0;
  e.freno = fr;
  e.comp0 = K.tierra ? 0 : -1;
  e.comp = K.tierra ? 0.55 : 0;
  comun(e, o, K);
}
function est16(e, o, K) {
  const cola = clamp(-(o.de || 0) * 0.36, -0.5, 0.4) * lerp(1, 0.4, clamp(2 - Math.abs(o.n || 1) * 0.8, 0, 1)) * G57,
    da = o.da || 0,
    fl = o.flap || 0;
  e.estR = cola - da * 5;
  e.estL = -(cola + da * 5);
  e.flapR = fl - da * 0.7;
  e.flapL = -(fl + da * 0.7);
  e.slat = fl * 16 + clamp(((o.n || 1) - 1) * 3.4, -2, 20);
  e.timon = (o.dr || 0) * 0.61;
  e.freno = o.brk || 0;
  e.comp0 = K.tierra ? 0.35 : 0;
  e.comp = K.tierra ? 0.25 : 0;
  comun(e, o, K);
}
function comun(e, o, K) {
  e.tren = o.gear || 0;
  e.nws = K.nws || 0;
  e.rueda = K.giro || 0;
  e.gancho = K.gancho || 0;
  e.sonda = K.sonda || 0;
  e.barra = K.barra || 0;
  for (let i = 0; i < 2; i++) {
    const a = o.ab ? o.ab[i] : 0,
      p = o.pow ? o.pow[i] : 0.9;
    e['tob' + i] = lerp(lerp(0.85, 0, clamp(p * 1.2 - 0.1, 0, 1)), 1, a);
  }
}
function estM(e, o) {
  const cola = clamp(-(o.de || 0) * 0.36, -0.5, 0.4) * G57;
  e.estL = (cola + (o.da || 0) * 5) / 30;
  e.estR = (cola - (o.da || 0) * 5) / 30;
  e.timon = -(o.dr || 0) * 0.7;
  e.alab = o.da || 0;
}
function estD(e, o) {
  e.elevG = clamp(-(o.de || 0) * 0.3, -0.4, 0.3) * G57;
  e.alabG = 0;
  e.timonG = (o.dr || 0) * 18;
}
/* mueve todas las piezas segun el estado o: {sw,n,flap,de,da,dr,brk,gear,ab,pow,h} */
function poseJet(k, o) {
  k.est(k.e, o, k);
  articular(k.a, k.e);
  /* las luces de punta de ala van con el ala */
  if (k.lt.length)
    for (let i = 0; i < 2; i++) k.lt[i].position.copy(k.lt[i].userData.p).applyMatrix4(k.a.pm[piezaAla(k, i ? 1 : -1)]);
  k.noz.forEach((n, i) => {
    const g = o.pow[i],
      a = o.ab[i];
    n.material.color.setRGB(0.05 + g * 1.7 + a * 14, 0.01 + g * 0.36 + a * 6, 0.005 + g * 0.06 + a * 2.2);
  });
  k.pl.forEach((p, i) => {
    const a = o.ab[i],
      g = o.pow[i];
    p.visible = a > 0.03 || g > 0.85;
    p.material.uniforms.p.value = a * 1.15 + clamp((g - 0.85) * 0.3, 0, 0.05);
    p.scale.z = (2.2 + a * 5.4) * (1 + clamp((o.h || 0) / 9000, 0, 0.5)) + Math.random() * 0.25;
  });
}
/* a mas de 170 unidades alcanza con la version liviana */
function verAvion(k, p) {
  const d = p.distanceTo(camera.position) * (camera.fov / 60),
    l = d > 170;
  k.le.visible = l;
  k.cu.visible = !l;
  if (k.vi) k.vi.visible = d < 400;
}
/* copia quieta en una pose, para los estacionados */
function avionParado(n, e, tinte = TINTES[n]) {
  const M = AVI.m[n],
    a = armazon(M);
  articular(a, e);
  const g = M.mallas.lejos.clone(),
    p = g.attributes.position,
    q = g.attributes.normal,
    s = g.attributes.skinIndex,
    v = V3();
  for (let i = 0; i < p.count; i++) {
    const m = a.pm[s.getX(i)];
    v.fromBufferAttribute(p, i).applyMatrix4(m);
    p.setXYZ(i, v.x, v.y, v.z);
    v.fromBufferAttribute(q, i).transformDirection(m);
    q.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  return [g, pielAvion(M, newDM(), tinte)];
}
/* pieza que lleva la punta del ala de cada lado: la que solo gira con la flecha, o la fija */
function piezaAla(k, s) {
  const c = k.ip || (k.ip = {});
  if (c[s] !== undefined) return c[s];
  const { ops, piezas } = k.a.M;
  let m = -1,
    fija = 0;
  piezas.forEach(([l], i) => {
    if (!l.length) fija = i;
    const q = ops[l[0]];
    if (q && q.p === 'flecha' && q.c[0] * s > 0 && (m < 0 || l.length < piezas[m][0].length)) m = i;
  });
  return (c[s] = m < 0 ? fija : m);
}
/* punta de ala en el espacio del avion, ya con la flecha puesta */
const puntaAla = (k, s, v, f = 1) =>
  v
    .set(k.ala[0] * s * f, k.ala[1], k.ala[2])
    .applyMatrix4(k.a.pm[piezaAla(k, s)])
    .multiplyScalar(k.body.scale.x);
/* cortes de ala y deriva: 0 y 1 alas, 2 y 3 derivas */
const cortar = (k, i, v = 99) => k.dm.uCor.value.setComponent(i, v),
  corteDe = (k, i) => k.dm.uCor.value.getComponent(i);
