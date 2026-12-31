/* ===== Autos, colectivos, barcos y aviones grandes con modelo detallado =====
   La geometria viene de proyectos libres (ver LICENCIAS.md), pasada por herramientas/vehiculos.
   Todos comparten una sola textura. Miran hacia -z y se apoyan en y = 0, en metros. */
const VEH = { m: {}, tx: null, u: null };
/* unidades del juego por metro: los autos van un poco mas chicos que los aviones, como el resto de la calle */
const AE = 0.53;
async function cargarVehiculos() {
  const d = JSON.parse($('vehiculos').textContent),
    b = await inflar(d.g),
    lj = new DataView(b.buffer).getUint32(0, true),
    J = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + lj))),
    bruto = b.subarray(4 + lj);
  for (const n in J) {
    const { v, t, d: ini, lo, hi, esp, partes } = J[n];
    let o = ini;
    const campo = (Tipo, largo) => {
      o += (4 - (o % 4)) % 4;
      const k = Tipo.BYTES_PER_ELEMENT,
        r = new Uint8Array(largo * k),
        q = bruto.subarray(o, o + largo * k);
      for (let a = 0; a < k; a++) for (let i = 0, j = a * largo; i < largo; i++) r[i * k + a] = q[j + i];
      o += largo * k;
      return new Tipo(r.buffer);
    };
    const I = t.map((k) => campo(Int32Array, k * 3)),
      p = campo(Int16Array, v * 3),
      nn = campo(Int8Array, v * 3),
      u = campo(Uint16Array, v * 2),
      c = campo(Uint8Array, v * 3),
      z = campo(Uint8Array, v * 2),
      P3 = new Float32Array(v * 3),
      N3 = new Float32Array(v * 3),
      U2 = new Uint16Array(v * 2),
      C4 = new Uint8Array(v * 4);
    for (const q of I) for (let i = 1; i < q.length; i++) q[i] += q[i - 1];
    for (let i = 0; i < v; i++) {
      for (let j = 0; j < 3; j++) {
        P3[i * 3 + j] = lo[j] + (p[j * v + i] + 32767) * esp;
        N3[i * 3 + j] = nn[j * v + i] / 127;
        C4[i * 4 + j] = c[j * v + i];
      }
      C4[i * 4 + 3] = z[i];
      U2[i * 2] = u[i];
      U2[i * 2 + 1] = u[v + i];
    }
    const at = {
        position: new THREE.BufferAttribute(P3, 3),
        normal: new THREE.BufferAttribute(N3, 3),
        aUv: new THREE.BufferAttribute(U2, 2, true),
        aCol: new THREE.BufferAttribute(C4, 4, true),
      },
      geo = (idx) => {
        const g = new THREE.BufferGeometry();
        for (const k in at) g.setAttribute(k, at[k]);
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
        g.boundingSphere = new THREE.Sphere(
          V3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2),
          Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
        );
        return g;
      };
    VEH.m[n] = { g: geo(I[0]), lejos: geo(I[1]), lo, hi, ruedas: partes, pz: z.subarray(v), geo };
  }
  const im = new Image();
  im.src = 'data:image/webp;base64,' + d.t;
  await im.decode();
  const tx = new THREE.Texture(im);
  tx.flipY = false;
  tx.premultiplyAlpha = false;
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  tx.needsUpdate = true;
  VEH.tx = tx;
  $('vehiculos').textContent = '';
}
/* lo que comparten todos: en el alfa del color viaja el material (vidrio, goma, cromo, luces) y si lleva pintura propia */
const VEH_V =
    'attribute vec2 aUv;attribute vec4 aCol;varying vec2 vVu;varying vec3 vVc;varying float vVk;varying vec3 vVl;',
  VEH_V1 = 'vVu=aUv;vVc=aCol.rgb;vVk=aCol.a*255.;vVl=position;',
  VEH_F =
    'uniform sampler2D uVeh;uniform float uNight,uWet;varying vec2 vVu;varying vec3 vVc;varying float vVk;varying vec3 vVl;float vCl;',
  VEH_F1 = (tinte) =>
    `{float k=floor(vVk+.5);vec3 tin=${tinte};vCl=mod(k,8.);vec3 c=pow(vVc,vec3(2.2));if(mod(floor(k/8.),2.)>.5){vec4 t=texture2D(uVeh,vVu);c=mod(floor(k/16.),2.)>.5?mix(t.rgb,t.rgb*tin,t.a):t.rgb;}else if(mod(floor(k/16.),2.)>.5)c*=tin;diffuseColor.rgb=vCl>1.5&&vCl<2.5?vec3(.008,.011,.014):c;}`,
  VEH_R = 'float roughnessFactor=vCl<.5?.62:vCl<1.5?.3:vCl<2.5?.06:vCl<3.5?.85:vCl<4.5?.16:.2;',
  VEH_M = 'float metalnessFactor=vCl<.5?.05:vCl<1.5?.22:vCl<2.5?.1:vCl<3.5?0.:vCl<4.5?.9:.0;',
  VEH_L = 'if(vCl>4.5)totalEmissiveRadiance+=(vCl<5.5?vec3(9.,8.2,6.4):vec3(4.5,.2,.08))*(.03+uNight+uWet*.6);';
/* material de un vehiculo suelto, con su color */
const _mv = {};
function matVeh(tinte = [1, 1, 1], luces = 1) {
  const k = tinte.join() + luces;
  if (_mv[k]) return _mv[k];
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  m.userData.u = {
    uVeh: { value: VEH.tx },
    uTin: { value: new THREE.Color(...tinte) },
    uLuz: { value: luces },
  };
  patch(
    m,
    'vehiculo',
    VEH_V,
    { begin_vertex: 'vec3 transformed=position;' + VEH_V1 },
    'uniform vec3 uTin;uniform float uLuz;' + VEH_F,
    {
      map_fragment: VEH_F1('uTin'),
      roughnessmap_fragment: VEH_R,
      metalnessmap_fragment: VEH_M,
      emissivemap_fragment: `float luz_=uLuz;${VEH_L.replace('*(.03', '*luz_*(.03')}`,
    },
  );
  return (_mv[k] = m);
}
/* malla con dos niveles de detalle: cambia sola segun la distancia a la camara */
function mallaVeh(n, tinte, cerca = 420) {
  const M = VEH.m[n],
    o = new THREE.Mesh(M.g, matVeh(tinte));
  o.castShadow = o.receiveShadow = true;
  o.userData.veh = n;
  o.onBeforeRender = (r, s, c) => {
    if (c !== camera) return;
    const e = o.matrixWorld.elements;
    _vd.set(e[12], e[13], e[14]);
    o.userData.lejos = _vd.distanceTo(c.position) > cerca;
  };
  VEH.l = VEH.l || [];
  VEH.l.push(o);
  return o;
}
const _vd = V3();
function stepVeh() {
  for (const o of VEH.l || []) o.geometry = VEH.m[o.userData.veh][o.userData.lejos ? 'lejos' : 'g'];
}
