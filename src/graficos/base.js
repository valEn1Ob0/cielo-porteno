/* ===== Graficos: atmosfera, nubes, agua, PBR, particulas y posproceso ===== */
const G = {};
const U = {
  // uniforms compartidos
  uT: { value: 0 },
  uSun: { value: V3(0, 1, 0) },
  uSunCol: { value: V3(1, 1, 1) },
  uNight: { value: 0 },
  uSky: { value: null },
  uSdf: { value: null },
  uBake: { value: null },
  uN3: { value: null },
  uCam: { value: V3(0, 0, 0) },
  uAmb: { value: V3(0.1, 0.1, 0.1) },
  uShC: { value: V3(0, 0, 0) },
  uCover: { value: 0.5 },
  /* frente de clima: direccion, hasta donde llego y ancho; lo de antes (nubosidad, tormenta) y el arcoiris */
  uFre: { value: new THREE.Vector4(1, 0, 1e7, 1) },
  uFrA: { value: new THREE.Vector2(0.5, 0) },
  uFrS: { value: 0 },
  uIris: { value: 0 },
  uWind: { value: new THREE.Vector2() },
  uFogD: { value: 1 },
  uTn: { value: null },
  uCloudOn: { value: 1 },
  uEnvK: { value: 1.5 },
  uWet: { value: 0 },
  uAutoC: { value: new THREE.Vector3() },
  uStorm: { value: 0 },
  uFlash: { value: 0 },
  uFue: { value: V3(0, 0, 0) }, // resplandor de los fuegos artificiales
  uCalle: { value: 0 }, // 1 a nivel de la calle: la luz rebota en veredas y fachadas y aclara las sombras
  uFlP: { value: V3(0, 1200, 0) },
  uFrm: { value: 0 },
  uSunT: { value: V3(0, 1, 0) },
  uSunRaw: { value: V3(1, 1, 1) },
  uMoon: { value: V3(0, -1, 0) },
  uStar: { value: new THREE.Matrix3() },
  uMist: { value: 0.1 },
  uMar: { value: 1 },
  uCrT: { value: null },
  uCrP: { value: new THREE.Vector4(0, 0, 0, 0) },
};
const GL_COMMON = `
#define PI 3.14159265
uniform sampler2D uSky; uniform vec3 uSun,uSunCol; uniform float uNight,uT;
vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return vec2(atan(d.z,d.x)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyAt(vec3 d){return texture2D(uSky,skyUV(d)).rgb;}
vec3 skyFog(vec3 d){d.y=max(d.y,.025);return skyAt(normalize(d));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const GL_FOG = `
uniform float uFogD;
/* perspectiva aerea: extincion Rayleigh+Mie integrada en altura y dispersion tomada del cielo */
vec3 airT(vec3 ro,vec3 rd,float t){float H=1100.;float k=rd.y/H;float od=exp(-max(ro.y,0.)/H)*(abs(k*t)<1e-3?t:(1.-exp(-k*t))/k);od=max(od,0.)*uFogD;return exp(-od*(vec3(5.8,11.5,24.)*1.55e-6+vec3(4.6e-5)))*smoothstep(17000.,9500.,t);}
vec3 airlight(vec3 col,vec3 ro,vec3 rd,float t){vec3 T=airT(ro,rd,t);return col*T+skyFog(rd)*(1.-T);}
`;
const VS_FS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  fsScene = new THREE.Scene(),
  fsMesh = new THREE.Mesh(fsGeo);
fsMesh.frustumCulled = false;
fsScene.add(fsMesh);
/* Las texturas de pantalla no tienen niveles de detalle. Pedirlas con nivel fijo importa mucho en Windows: si no, Direct3D
   no puede saltear los "if" que tienen un bucle adentro y termina calculando todos los efectos, incluso los apagados */
const sinNiveles = (s) => s.replace(/\btexture(2D)?\(/g, 'TX0(');
const GL_TX0 = '#define TX0(s,u) textureLod(s,u,0.)\n';
function pass(frag, uniforms, opt = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VS_FS,
    fragmentShader: GL_TX0 + 'varying vec2 vUv;\n' + sinNiveles(frag),
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...opt,
  });
}
function blit(mat, rt) {
  fsMesh.material = mat;
  R3.setRenderTarget(rt);
  R3.render(fsScene, fsCam);
}
const HF = {
  type: THREE.HalfFloatType,
  format: THREE.RGBAFormat,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: false,
  generateMipmaps: false,
};
let R3, scene, camera;
/* parte una malla fija enorme en cuadrados de lado L, para no mandar a la placa lo que no se ve ni da sombra a la vista.
   Los vertices son los mismos (los destrozos los siguen moviendo): solo se reparte que triangulos dibuja cada trozo.
   margen: cuanto se puede correr un vertice despues; sirve(x, z): false descarta el triangulo */
function trocear(me, L, margen = 4, sirve = null) {
  const g = me.geometry,
    P = g.attributes.position,
    I = g.index,
    n = I ? I.count : P.count,
    por = new Map();
  for (let i = 0; i < n; i += 3) {
    const a = I ? I.getX(i) : i,
      b = I ? I.getX(i + 1) : i + 1,
      c = I ? I.getX(i + 2) : i + 2,
      x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3,
      z = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
    if (sirve && !sirve(x, z)) continue;
    const k = Math.floor(x / L) * 4096 + Math.floor(z / L);
    (por.get(k) || por.set(k, []).get(k)).push(a, b, c);
  }
  const caja = new THREE.Box3(),
    v = V3(0, 0, 0),
    r = [];
  for (const T of por.values()) {
    const h = new THREE.BufferGeometry();
    for (const k in g.attributes) h.setAttribute(k, g.attributes[k]);
    h.setIndex(T);
    caja.makeEmpty();
    for (const i of T) caja.expandByPoint(v.fromBufferAttribute(P, i));
    h.boundingSphere = caja.getBoundingSphere(new THREE.Sphere());
    h.boundingSphere.radius += margen;
    const o = new THREE.Mesh(h, me.material);
    o.castShadow = me.castShadow;
    o.receiveShadow = me.receiveShadow;
    Object.assign(o.userData, me.userData);
    scene.add(o);
    r.push(o);
  }
  return r;
}
/* penumbra real: se busca que tan lejos esta lo que tapa el sol. Pegado al objeto la sombra es nitida; lejos, se ablanda */
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  'texture2D( depths, uv )',
  'textureLod( depths, uv, 0. )',
);
THREE.ShaderChunk.shadowmap_pars_fragment += `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
float penumbra(sampler2D m,vec2 u,float z,float r,float a,float k,float lo,float hi){float s=0.,c=0.;for(int i=0;i<6;i++){float q=sqrt((float(i)+.5)/6.)*r,b=a+float(i)*2.39996;float d=unpackRGBAToDepth(textureLod(m,u+vec2(cos(b),sin(b))*q,0.));if(d<z){s+=d;c+=1.;}}return c<.5?lo:clamp((z-s/c)*k,lo,hi);}
#endif
`;
/* dos cascadas de sombra: luz 0 = ciudad, luz 1 = entorno inmediato del avion */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(DirectionalLightShadow directionalLightShadow;\s*#endif)\s*#pragma unroll_loop_start[\s\S]*?#pragma unroll_loop_end/,
  `$1
directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
if(receiveShadow){vec3 n0=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;vec2 ed=abs(n0.xy-.5);float an=fract(52.9829189*fract(dot(gl_FragCoord.xy+directionalLightShadows[0].shadowRadius*5.588,vec2(.06711056,.00583715))))*6.2832;float sh=0.;
bool bl=directionalLightShadows[1].shadowRadius>.5;
if(max(ed.x,ed.y)<.485&&n0.z<1.){float w=1.6;if(bl)w=penumbra(directionalShadowMap[1],n0.xy,n0.z+directionalLightShadows[1].shadowBias,6./directionalLightShadows[1].shadowMapSize.x,an,316.,.9,9.);vec2 t=w/directionalLightShadows[1].shadowMapSize;for(int k=0;k<8;k++){float r=sqrt((float(k)+.5)/8.),q=an+float(k)*2.39996;sh+=texture2DCompare(directionalShadowMap[1],n0.xy+vec2(cos(q),sin(q))*r*t,n0.z+directionalLightShadows[1].shadowBias);}sh/=8.;}else sh=1.;
vec3 f0=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;if(f0.x>0.&&f0.x<1.&&f0.y>0.&&f0.y<1.&&f0.z<1.){float s2=0.,w=1.5;if(bl)w=penumbra(directionalShadowMap[0],f0.xy,f0.z+directionalLightShadows[0].shadowBias,5./directionalLightShadows[0].shadowMapSize.x,an,251.,1.,7.);vec2 t=w/directionalLightShadows[0].shadowMapSize;for(int k=0;k<8;k++){float r=sqrt((float(k)+.5)/8.),q=an+float(k)*2.39996;s2+=texture2DCompare(directionalShadowMap[0],f0.xy+vec2(cos(q),sin(q))*r*t,f0.z+directionalLightShadows[0].shadowBias);}sh=min(sh,s2/8.);}
directLight.color*=sh;}
#endif
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);`,
);
