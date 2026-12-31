/* --- Arboles: tronco y tarjetas de follaje de cerca, copa simplificada de lejos --- */
function leafTex() {
  const n = 256,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    R = rng(31);
  g.clearRect(0, 0, n, n);
  for (let i = 0; i < 1150; i++) {
    const a = R() * 6.283,
      r = Math.sqrt(R()) * 104 * (0.75 + 0.25 * Math.sin(a * 5)),
      x = 128 + Math.cos(a) * r,
      y = 128 + Math.sin(a) * r,
      k = (120 + R() * 135) | 0,
      l = 6 + R() * 8;
    g.save();
    g.translate(x, y);
    g.rotate(R() * 6.283);
    g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath();
    g.ellipse(0, 0, l, l * 0.42, 0, 0, 7);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
function cardTree() {
  // ~16 tarjetas orientadas al azar sobre un elipsoide + tronco
  const P = [],
    N = [],
    UV = [],
    K = [],
    I = [],
    R = rng(12);
  const quad = (c, u, v, nr, k) => {
    const o = P.length / 3;
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach((q) => {
      const p = [0, 1, 2].map((i) => c[i] + u[i] * q[0] + v[i] * q[1]);
      P.push(...p);
      const m = [p[0] * 0.8 + nr[0] * 0.5, p[1] * 0.8 + nr[1] * 0.5 + 0.25, p[2] * 0.8 + nr[2] * 0.5],
        l = Math.hypot(...m) || 1;
      N.push(m[0] / l, m[1] / l, m[2] / l);
      UV.push(q[0] * 0.5 + 0.5, q[1] * 0.5 + 0.5);
      K.push(k);
    });
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let i = 0; i < 17; i++) {
    const y = 1 - (2 * (i + 0.5)) / 17,
      a = i * 2.39996,
      r = Math.sqrt(1 - y * y),
      d = [Math.cos(a) * r, y, Math.sin(a) * r],
      c = d.map((q, j) => q * (j === 1 ? 0.5 : 0.56)),
      n = V3(...d)
        .add(V3(R() - 0.5, R() - 0.2, R() - 0.5).multiplyScalar(1.3))
        .normalize(),
      u = V3(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(n)
        .normalize()
        .multiplyScalar(0.62),
      v = u.clone().cross(n).normalize().multiplyScalar(0.62);
    quad(c, u.toArray(), v.toArray(), n.toArray(), 1);
  }
  const o = P.length / 3;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283,
      x = Math.cos(a),
      z = Math.sin(a);
    P.push(x * 0.1, -1.3, z * 0.1, x * 0.05, -0.1, z * 0.05);
    N.push(x, 0, z, x, 0, z);
    UV.push(0, 0, 0, 1);
    K.push(0, 0);
  }
  for (let i = 0; i < 6; i++) {
    const q = o + i * 2,
      w = o + ((i + 1) % 6) * 2;
    I.push(q, q + 1, w, w, q + 1, w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  g.setIndex(I);
  return g;
}
function makeTrees() {
  const b = new THREE.IcosahedronGeometry(1, 0),
    cg = cardTree(),
    lt = leafTex();
  G.tree = [];
  G.arb = { g: cg, t: lt };
  const VT = 'attribute vec4 iT;attribute vec3 iK;uniform float uT;',
    SW = `vec3 sway=vec3(sin(uT*1.3+iT.x*.3),0.,cos(uT*1.1+iT.z*.3))*.035*iT.w*max(position.y,0.);`,
    TP = `float n1=sin(iT.x*1.7+position.x*4.1)*sin(iT.z*2.3+position.z*3.7+position.y*5.);vec3 transformed=position*(1.+n1*.3)*vec3(iT.w,iT.w*.86,iT.w)*.98+iT.xyz+vec3(0.,iT.w*1.42,0.);`,
    CP = `float ta=iT.x*3.7+iT.z*1.9;mat2 tr=mat2(cos(ta),sin(ta),-sin(ta),cos(ta));vec3 tp=position;tp.xz=tr*tp.xz;${SW}vec3 transformed=tp*vec3(iT.w,iT.w*(.92+.16*sin(iT.x)),iT.w)+iT.xyz+vec3(0.,iT.w*1.42,0.)+sway;`;
  const LITT =
      'reflectedLight.indirectDiffuse*=mix(.45,1.1,smoothstep(-1.,.7,vN0.y));reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.10*pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction)*.5+.5,0.),4.)*bk;{vec3 Ls=directionalLights[0].direction,Vs=normalize(vViewPosition);float tr=pow(clamp(dot(Vs,-normalize(Ls+normal*.35)),0.,1.),3.),gr=.35+.65*smoothstep(-.6,.9,vN0.y);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.35,1.3,.42)*directionalLights[0].color*tr*gr*.32*HOJA*(1.-texture2D(uBake,vWp.xz/16384.+.5).r);}',
    BASE = 'vec3(pow(vK,vec3(2.2)))';
  /* lo que queda entre la camara y el avion se deshace en puntos, para que un arbol nunca tape la vista */
  const CERCA = `{float vc=length(vViewPosition);if(vc<17.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(4.,17.,vc))discard;}`;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.userData.u = { uGa: { value: G.ga } };
  patch(
    m,
    'tree',
    VT + 'varying vec3 vWp,vK,vN0;',
    { begin_vertex: TP + 'vWp=transformed;vK=iK;vN0=position;', beginnormal_vertex: 'vec3 objectNormal=position;' },
    GL_BAKE + 'varying vec3 vK,vN0;uniform highp sampler2DArray uGa;',
    {
      map_fragment: `${CERCA}float lf=texture(uGa,vec3(vWp.xz/3.+vWp.y*.31,1.)).g*4.5;diffuseColor.rgb=${BASE}*(.2+lf*1.25)*mix(.55,1.15,smoothstep(-1.,1.,vN0.y));`,
      normal_fragment_maps:
        'normal=normalize(normal+(vec3(texture(uGa,vec3(vWp.xy/2.6,1.)).g,texture(uGa,vec3(vWp.zy/2.6,1.)).g,.12)-.12)*3.);',
      lights_fragment_end: GL_LIT,
      aomap_fragment: LITT.replace('HOJA', '1.'),
    },
  );
  const mc = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
  mc.userData.u = { tL: { value: lt } };
  patch(
    mc,
    'treeC',
    VT + 'attribute float aK;varying vec3 vWp,vK,vN0;varying vec2 vU;varying float vA;',
    {
      begin_vertex: CP + 'vWp=transformed;vK=iK;vN0=normal;vU=uv;vA=aK;',
      beginnormal_vertex:
        'float tb=iT.x*3.7+iT.z*1.9;vec3 objectNormal=normal;objectNormal.xz=mat2(cos(tb),sin(tb),-sin(tb),cos(tb))*objectNormal.xz;',
    },
    GL_BAKE + 'uniform sampler2D tL;varying vec3 vK,vN0;varying vec2 vU;varying float vA;',
    {
      map_fragment: `${CERCA}vec4 L=texture2D(tL,vU);if(vA>.5){if(L.a<.42)discard;diffuseColor.rgb=${BASE}*(.35+L.r*1.3)*mix(.5,1.2,smoothstep(-1.,1.,vN0.y));}else diffuseColor.rgb=vec3(.09,.065,.045);`,
      normal_fragment_begin: 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;',
      normal_fragment_maps: '',
      lights_fragment_end: GL_LIT,
      aomap_fragment: LITT.replace('HOJA', 'step(.5,vA)'), // el tronco no deja pasar la luz
    },
  );
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dm.userData.u = {};
  patch(dm, 'treeD', VT, { begin_vertex: TP }, '', {});
  const dc = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dc.userData.u = { tL: { value: lt } };
  patch(
    dc,
    'treeDC',
    VT + 'attribute float aK;varying vec2 vU;varying float vA;',
    { begin_vertex: CP + 'vU=uv;vA=aK;' },
    'uniform sampler2D tL;varying vec2 vU;varying float vA;',
    { map_fragment: 'if(vA>.5&&texture2D(tL,vU).a<.42)discard;' },
  );
  for (const c of CITY.tch) {
    const cx = ((c.c % CHN) - CHN / 2 + 0.5) * CH,
      cz = (((c.c / CHN) | 0) - CHN / 2 + 0.5) * CH;
    const mk = (src, mat, dep) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = src.index;
      for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
      g.setAttribute('iT', iT);
      g.setAttribute('iK', iK);
      g.instanceCount = c.n;
      g.boundingSphere = new THREE.Sphere(V3(cx, 8, cz), CT * 0.74);
      const me = new THREE.Mesh(g, mat);
      me.customDepthMaterial = dep;
      me.castShadow = me.receiveShadow = true;
      me.visible = false;
      scene.add(me);
      return me;
    };
    /* subdivision en 16 celdas de 256 u para cambiar de detalle sin saltos grandes */ const S4 = CH / 4,
      cell = Array.from({ length: 16 }, () => []);
    for (let i = c.s; i < c.s + c.n; i++) {
      const a = clamp(Math.floor((CITY.T[i * 4] - cx) / S4) + 2, 0, 3),
        b2 = clamp(Math.floor((CITY.T[i * 4 + 2] - cz) / S4) + 2, 0, 3);
      cell[b2 * 4 + a].push(i);
    }
    var iT, iK;
    const CT = CH;
    cell.forEach((L, q) => {
      if (!L.length) return;
      const T = new Float32Array(L.length * 4),
        K = new Uint8Array(L.length * 4);
      L.forEach((i, j) => {
        for (let k = 0; k < 4; k++) {
          T[j * 4 + k] = CITY.T[i * 4 + k];
          K[j * 4 + k] = CITY.TK[i * 4 + k];
        }
      });
      iT = new THREE.InstancedBufferAttribute(T, 4);
      iK = new THREE.InstancedBufferAttribute(K, 4, true);
      const ex = cx + ((q % 4) - 1.5) * S4,
        ez = cz + ((q >> 2) - 1.5) * S4;
      const go = (src, mat, dep) => {
        const me = mk(src, mat, dep);
        me.geometry.instanceCount = L.length;
        me.geometry.boundingSphere = new THREE.Sphere(V3(ex, 8, ez), S4 * 0.8);
        return me;
      };
      G.tree.push({ me: go(b, m, dm), cd: go(cg, mc, dc), n: L.length, cx: ex, cz: ez });
    });
  }
}
