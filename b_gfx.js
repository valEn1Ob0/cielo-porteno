/* ===== Graficos: atmosfera, nubes, agua, PBR, particulas y posproceso ===== */
const G = {}; const U = {                                  // uniforms compartidos
  uT: { value: 0 }, uSun: { value: V3(0, 1, 0) }, uSunCol: { value: V3(1, 1, 1) }, uNight: { value: 0 }, uSky: { value: null }, uSdf: { value: null }, uBake: { value: null }, uN3: { value: null }, uCam: { value: V3(0, 0, 0) },
  uAmb: { value: V3(.1, .1, .1) }, uShC: { value: V3(0, 0, 0) }, uCover: { value: .5 }, uWind: { value: new THREE.Vector2() }, uFogD: { value: 1 }, uTn: { value: null }, uCloudOn: { value: 1 }, uEnvK: { value: 1.5 }, uWet: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 }, uFlP: { value: V3(0, 1200, 0) }, uFrm: { value: 0 }, uSunT: { value: V3(0, 1, 0) }, uSunRaw: { value: V3(1, 1, 1) }, uMoon: { value: V3(0, -1, 0) }, uStar: { value: new THREE.Matrix3() }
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
vec3 airT(vec3 ro,vec3 rd,float t){float H=1100.;float k=rd.y/H;float od=exp(-max(ro.y,0.)/H)*(abs(k*t)<1e-3?t:(1.-exp(-k*t))/k);od=max(od,0.)*uFogD;return exp(-od*(vec3(5.8,11.5,24.)*1.55e-6+vec3(4.6e-5)));}
vec3 airlight(vec3 col,vec3 ro,vec3 rd,float t){vec3 T=airT(ro,rd,t);return col*T+skyFog(rd)*(1.-T);}
`;
const VS_FS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsScene = new THREE.Scene(), fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
function pass(frag, uniforms, opt = {}) { return new THREE.ShaderMaterial({ vertexShader: VS_FS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, ...opt }); }
function blit(mat, rt) { fsMesh.material = mat; R3.setRenderTarget(rt); R3.render(fsScene, fsCam); }
const HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
let R3, scene, camera;
/* dos cascadas de sombra: luz 0 = ciudad, luz 1 = entorno inmediato del avion */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/(DirectionalLightShadow directionalLightShadow;\s*#endif)\s*#pragma unroll_loop_start[\s\S]*?#pragma unroll_loop_end/, `$1
directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
if(receiveShadow){vec3 n0=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;vec2 ed=abs(n0.xy-.5);float an=fract(52.9829189*fract(dot(gl_FragCoord.xy+directionalLightShadows[0].shadowRadius*5.588,vec2(.06711056,.00583715))))*6.2832;float sh=0.;
if(max(ed.x,ed.y)<.485&&n0.z<1.){vec2 t=1.6/directionalLightShadows[1].shadowMapSize;for(int k=0;k<8;k++){float r=sqrt((float(k)+.5)/8.),q=an+float(k)*2.39996;sh+=texture2DCompare(directionalShadowMap[1],n0.xy+vec2(cos(q),sin(q))*r*t,n0.z+directionalLightShadows[1].shadowBias);}sh/=8.;}else sh=1.;
vec3 f0=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;if(f0.x>0.&&f0.x<1.&&f0.y>0.&&f0.y<1.&&f0.z<1.){float s2=0.;vec2 t=1.5/directionalLightShadows[0].shadowMapSize;for(int k=0;k<8;k++){float r=sqrt((float(k)+.5)/8.),q=an+float(k)*2.39996;s2+=texture2DCompare(directionalShadowMap[0],f0.xy+vec2(cos(q),sin(q))*r*t,f0.z+directionalLightShadows[0].shadowBias);}sh=min(sh,s2/8.);}
directLight.color*=sh;}
#endif
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);`);

/* --- Cielo: dispersion Rayleigh + Mie + ozono por integracion numerica --- */
const skyRT = () => { const r = new THREE.WebGLRenderTarget(256, 256, HF); r.texture.wrapS = THREE.RepeatWrapping; return r; };
const matSky = pass(`
#define PI 3.14159265
uniform vec3 uSun;uniform float uNight,uMie,uStorm;
const float Re=6360e3,Ra=6440e3;const vec3 bR=vec3(5.802e-6,13.558e-6,33.1e-6),bO=vec3(.65e-6,1.881e-6,.085e-6);
vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h){return vec3(exp(-h/8e3),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 d){return bR*d.x+uMie*1.1*d.y+bO*d.z;}
vec3 lt(vec3 p,vec3 l){vec2 g=sph(p,l,Re);if(g.x>0.&&g.x<1e8)return vec3(0.);float t=sph(p,l,Ra).y,s=t/8.;vec3 o=vec3(0.);for(int i=0;i<8;i++){vec3 q=p+l*s*(float(i)+.5);o+=ext(dens(max(length(q)-Re,0.)))*s;}return exp(-o);}
void main(){float v=vUv.y*2.-1.,e=sign(v)*v*v*1.5707963,a=(vUv.x-.5)*6.2831853;bool low=e<0.;float eo=max(e,.004);vec3 d=vec3(cos(eo)*cos(a),sin(eo),cos(eo)*sin(a));
vec3 o=vec3(0.,Re+300.,0.);float t1=sph(o,d,Ra).y;const int N=32;vec3 sR=vec3(0.),sM=vec3(0.),ms=vec3(0.),od=vec3(0.);float tp=0.;
for(int i=0;i<N;i++){float f=(float(i)+1.)/float(N);float t=t1*f*f,s=t-tp;vec3 p=o+d*(tp+s*.5);tp=t;vec3 k=dens(max(length(p)-Re,0.));od+=ext(k)*s;vec3 T=exp(-od);vec3 L=lt(p,uSun);sR+=T*L*k.x*bR*s;sM+=T*L*k.y*uMie*s;ms+=T*(k.x*bR+k.y*uMie)*s*mix(vec3(.02),lt(p,normalize(uSun+vec3(0.,.35,0.))),.9);}
float mu=dot(d,uSun),g=.78;float pR=.0596831*(1.+mu*mu),pM=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
vec3 c=20.*(sR*pR+sM*pM+ms*.055);
vec3 nc=vec3(.0045,.0075,.016)*(1.+1.2*exp(-eo*3.))+vec3(.030,.018,.0085)*exp(-eo*9.);c=c*(1.-uNight*.985)+nc*uNight;
c=mix(c,vec3(.86,.95,1.06)*(dot(c,vec3(.25,.5,.25))*.35+.32)*(1.-.35*smoothstep(0.,.9,eo)),uStorm*.88);
if(low){vec3 gr=c*.5;c=mix(c,gr*vec3(.75,.72,.65),smoothstep(0.,-.25,e));}
gl_FragColor=vec4(max(c,0.),1.);}`, { uSun: U.uSunT, uNight: U.uNight, uStorm: U.uStorm, uMie: { value: 6e-6 } });
function sunTrans(d, mie) { const Re = 6360e3, Ra = 6440e3, bR = [5.802e-6, 13.558e-6, 33.1e-6], bO = [.65e-6, 1.881e-6, .085e-6]; const oy = Re + 300, b = oy * d.y, c = oy * oy - Ra * Ra, t = -b + Math.sqrt(b * b - c); const od = [0, 0, 0], N = 40; for (let i = 0; i < N; i++) { const s = t / N, q = s * (i + .5), h = Math.max(0, Math.hypot(d.x * q, oy + d.y * q, d.z * q) - Re), r = Math.exp(-h / 8e3), m = Math.exp(-h / 1200), z = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3); for (let k = 0; k < 3; k++)od[k] += (bR[k] * r + mie * 1.1 * m + bO[k] * z) * s; } return od.map(v => Math.exp(-v)); }

/* --- Ruido 3D Perlin-Worley generado en GPU --- */
function makeNoise3(n) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n); const t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false; rt.depthBuffer = false;
  const m = pass(`uniform float uZ;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z);vec3 r=o+h3(mod(i+o,f))-q;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float per(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p),u=q*q*q*(q*(q*6.-15.)+10.);float r=0.;
#define C(a) dot(h3(mod(i+a,f))*2.-1.,q-a)
return mix(mix(mix(C(vec3(0,0,0)),C(vec3(1,0,0)),u.x),mix(C(vec3(0,1,0)),C(vec3(1,1,0)),u.x),u.y),mix(mix(C(vec3(0,0,1)),C(vec3(1,0,1)),u.x),mix(C(vec3(0,1,1)),C(vec3(1,1,1)),u.x),u.y),u.z);}
void main(){vec3 p=vec3(vUv,uZ);float pf=0.,a=.5,f=4.;for(int i=0;i<4;i++){pf+=a*per(p,f);a*=.5;f*=2.;}pf=clamp(pf*1.1+.5,0.,1.);
float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,28.)*.125,w3=wor(p,14.)*.7+wor(p,28.)*.3;
float pw=clamp((pf-(w1-1.))/(1.-(w1-1.)),0.,1.);gl_FragColor=vec4(pw,w1,w2,w3);}`, { uZ: { value: 0 } });
  fsMesh.material = m; for (let i = 0; i < n; i++) { m.uniforms.uZ.value = (i + .5) / n; m.uniformsNeedUpdate = true; R3.setRenderTarget(rt, i); R3.render(fsScene, fsCam); } R3.setRenderTarget(null); m.dispose(); return t;
}

/* --- Texturas PBR procedurales (albedo / normal+rugosidad+mascara) en arreglos --- */
function texArray(n, layers, fn, bump) {
  const A = new Uint8Array(n * n * 4 * layers.length), N = new Uint8Array(n * n * 4 * layers.length), H = new Float32Array(n * n);
  layers.forEach((L, l) => { const o = l * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x), r = fn(L, (x + .5) / n, (y + .5) / n); H[i] = r[3]; A[o + i * 4] = clamp(r[0], 0, 255); A[o + i * 4 + 1] = clamp(r[1], 0, 255); A[o + i * 4 + 2] = clamp(r[2], 0, 255); A[o + i * 4 + 3] = 255; N[o + i * 4 + 2] = clamp(r[4] * 255, 0, 255); N[o + i * 4 + 3] = (r[5] || 0) * 255; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * bump, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump, k = 1 / Math.hypot(dx, dy, 1); N[o + i * 4] = 127.5 - 127.5 * dx * k; N[o + i * 4 + 1] = 127.5 - 127.5 * dy * k; } });
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, n, n, layers.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return [mk(A, true), mk(N, false)];
}
const inb = (f, a, b) => f > a && f < b;
function facadePx(s, u, v) {                               // baldosa de 8 x 6 unidades = 4 pisos
  const gr = fbm(u * 16, v * 16, 16, 3), st = vnoise(u * 32, v * 4, 32) * .5 + .5; let r = 232, g = 230, b = 226, h = .5, ro = .82, w = 0; const fv = (v * 4) % 1;
  if (s === 0) { const f = (u * 4) % 1; const win = inb(f, .3, .7) && inb(fv, .14, .78); h = .5; if (inb(f, .24, .76) && inb(fv, .08, .86)) { h = .66; r = 245; g = 243; b = 238; } if (fv > .93) { h = .85; r = g = b = 240; } if (win) { h = .2; w = 1; } if (inb(fv, .02, .3) && inb(f, .2, .8)) { h = .8; const bar = (u * 128) % 1 < .3 || fv > .27; if (bar) { r = g = b = 46; w = 0; ro = .5; } else if (win) w = .8; } }
  else if (s === 1) { const f = (u * 2) % 1; if (inb(f, .06, .62)) { h = .18; r = g = b = 150; if (inb(f, .12, .56) && fv > .06 && fv < .82) { w = 1; } if (fv < .3) { h = .9; r = 238; g = 236; b = 232; w = 0; if (inb(fv, .05, .27)) { r = 120; g = 130; b = 134; ro = .3; } } } else if (inb(f, .72, .92) && inb(fv, .32, .8)) { h = .3; w = 1; } if (fv > .92) { h = Math.max(h, .75); if (!w) { r *= .92; g *= .92; b *= .92; } } }
  else if (s === 2) { const f = (u * 6) % 1, k = fv < .12 || f < .06; w = k ? 0 : 1; h = k ? .6 : .4; r = g = b = k ? (fv < .12 ? 96 : 150) : 60; ro = k ? .4 : .06; }
  else if (s === 3) { const by = v * 60, bx = u * 40 + (Math.floor(by) % 2) * .5, m = (bx % 1) < .1 || (by % 1) < .16; const q = hash2(Math.floor(bx) % 40, Math.floor(by)); r = m ? 215 : 205 + q * 50; g = m ? 210 : 196 + q * 46; b = m ? 205 : 190 + q * 44; h = m ? .42 : .5; const f = (u * 4) % 1; if (inb(f, .24, .74) && inb(fv, .2, .8)) { h = .25; w = inb(f, .28, .7) && inb(fv, .25, .76) ? 1 : 0; r = g = b = 236; } }
  else if (s === 4) { const f = (u * 2) % 1, p = Math.floor(v * 4), q = Math.floor(u * 2); if (p % 2 === 0 && q === 1 && inb(f, .1, .5) && fv < .78) { h = .3; r = 110; g = 74; b = 50; ro = .6; if ((u * 32) % 1 < .08) h = .2; } else if (inb(f, .56, .86) && inb(fv, .3, .76)) { h = .25; w = 1; if ((u * 64) % 1 < .18) { w = 0; r = g = b = 70; h = .5; } } if (fv > .9) h = .7; }
  else if (s === 5) { const k = inb(fv, .3, .82); w = k ? 1 : 0; h = k ? .3 : .6; if (k && (u * 8) % 1 < .07) { w = 0; r = g = b = 90; h = .4; } if (!k) { r *= .93; g *= .93; b *= .92; } }
  else if (s === 6) { h = .5 + .35 * Math.sin(u * 6.2832 * 24); ro = .45; const k = inb(fv, .62, .82) && v < .25; if (k) { w = .7; h = .4; } r = g = b = 214 + 20 * Math.sin(u * 6.2832 * 24); }
  else { const by = v * 44, bx = u * 26 + (Math.floor(by) % 2) * .5, m = (bx % 1) < .12 || (by % 1) < .2, q = hash2(Math.floor(bx) % 26, Math.floor(by)); r = m ? 170 : 225 + q * 30; g = m ? 165 : 222 + q * 30; b = m ? 160 : 220 + q * 30; h = m ? .4 : .5; const f = (u * 3) % 1; if (inb(f, .3, .66) && inb(fv, .3, .74)) { h = .2; w = 1; } if (fv > .92) { r = g = b = 180; h = .65; } }
  const d = .82 + gr * .22 - (fv < .1 ? .04 : 0) - (1 - st) * .07; if (w > .4) { r = 34; g = 42; b = 48; ro = .07; h -= .1; const c = hash2(Math.floor(u * 8), Math.floor(v * 4)); if (c > .6 && s !== 2) { r = g = 120; b = 112; ro = .5; } } else { r *= d; g *= d; b *= d; } return [r, g, b, h, ro, w];
}
function groundPx(s, u, v) {
  const a = fbm(u * 8, v * 8, 8, 5), b = fbm(u * 32 + 5, v * 32, 32, 3), c = hash2(u * 256 | 0, v * 256 | 0);
  if (s === 0) { const k = 62 + a * 26 + c * 22 + b * 8, cr = Math.abs(fbm(u * 6 + 9, v * 6, 6, 4) - .5) < .008; return [k * 1.02, k, k * .97, .4 + c * .35 - (cr ? .4 : 0), .86]; }                       // asfalto
  if (s === 1) { const k = .7 + a * .5; return [(74 + b * 40) * k, (96 + b * 38 + c * 16) * k, (40 + b * 14) * k, b * .8 + c * .3, .95]; }                                             // pasto
  if (s === 2) { const f = (u * 12) % 1, g = (v * 12) % 1, m = f < .05 || g < .05, t = hash2(Math.floor(u * 12), Math.floor(v * 12)), k = m ? 110 : 168 + t * 26 + a * 20 - c * 10; return [k, k * .955, k * .87, m ? .2 : .5 + c * .08, .8]; } // vereda
  if (s === 3) { const k = .65 + a * .5; return [(146 + c * 30) * k, (128 + c * 26) * k, (102 + c * 22) * k, b * .7 + c * .3, .95]; }                                                    // tierra / balasto
  const t = hash2(Math.floor(u * 10), Math.floor(v * 10)), q = t < .3 ? [150, 92, 70] : t < .62 ? [172, 176, 178] : [140, 136, 128], e = (u * 10) % 1 < .06 || (v * 10) % 1 < .06, k = (.8 + a * .35) * (e ? .7 : 1); return [q[0] * k, q[1] * k, q[2] * k, .4 + t * .5, .8];          // azoteas
}

/* inyeccion comun: sombra horneada lejana sobre luz directa */
const GL_WETA = `if(uWet>.01){float nvv=max(dot(normal,normalize(vViewPosition)),0.);gl_FragColor.a=-max(.0005,uWet*gP*(.03+.75*pow(1.-nvv,5.)));}`;
const GL_BAKE = `uniform float uWet;uniform sampler2D uBake;uniform vec3 uShC;uniform float uNight;varying vec3 vWp;float bakeSh(){float s=texture2D(uBake,vWp.xz/16384.+.5).r;return 1.-s*.85*smoothstep(520.,760.,distance(vWp.xz,uShC.xz));}`;
function patch(mat, key, vsHead, vsRep, fsHead, fsRep) {
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U, mat.userData.u || {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vsHead); for (const k in vsRep) s.vertexShader = s.vertexShader.replace(`#include <${k}>`, vsRep[k]); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + fsHead); for (const k in fsRep) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, fsRep[k]); };
  mat.customProgramCacheKey = () => key; return mat;
}
const GL_LIT = `#include <lights_fragment_end>\nfloat bk=bakeSh();reflectedLight.directDiffuse*=bk;reflectedLight.directSpecular*=bk;`;

/* --- Conurbano pintado: misma trama que las manzanas modeladas, con lotes, techos, patios, arboles y sombras --- */
const GL_SUB = `uniform vec3 uSun;float hsh(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13))*1274126177u;return float(h^(h>>16))/4294967296.;}
float vns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 a=ivec2(i);return mix(mix(hsh(a),hsh(a+ivec2(1,0)),f.x),mix(hsh(a+ivec2(0,1)),hsh(a+ivec2(1,1)),f.x),f.y);}
const vec4 ZN[${ZON.length}]=vec4[${ZON.length}](${ZON.map(z => `vec4(${z[0].toFixed(1)},${z[1].toFixed(1)},${z[2].toFixed(3)},${z[3].toFixed(1)})`).join(',')});
/* lote construido en p (coordenadas de manzana): x=mascara, y=azar del lote, z=distancia al borde del techo */
vec3 lot(vec2 p,ivec2 id){vec2 e=vec2(26.6,29.6)-abs(p);bool sx=e.x<e.y;float d=sx?e.x:e.y,al=(sx?p.y:p.x)+100.,sd=sx?(p.x>0.?1.:2.):(p.y>0.?3.:4.);float w=9.5,li=floor(al/w),lf=(al/w-li)*w;float h=hsh(id*7+ivec2(int(li),int(sd)*31)),h2=fract(h*57.31);float dep=2.3+7.+h*11.;if(h2<.07)return vec3(0.,h,0.);float g=min(min(d-2.3,dep-d),min(lf,w-lf)+.25);return vec3(step(0.,g),h,g);}
vec4 suburb(vec2 q,vec3 asph,float sd){float bd=1e12;vec4 Z=ZN[0];for(int i=0;i<${ZON.length};i++){vec2 d=q-ZN[i].xy;float l=dot(d,d);if(l<bd){bd=l;Z=ZN[i];}}
float ca=cos(Z.z),sa=sin(Z.z);vec2 r=q-Z.xy,g=vec2(r.x*ca+r.y*sa,-r.x*sa+r.y*ca),ce=g/vec2(60.,66.)+.5;vec2 ci=floor(ce);ivec2 id=ivec2(ci)+ivec2(int(Z.w)*97,0);vec2 p=(ce-ci-.5)*vec2(60.,66.);
float lx=length(dFdx(q)),ly=length(dFdy(q)),px=max(min(lx,ly)*1.3,sqrt(lx*ly)*.62);float hb=hsh(id),den=vns(q/900.+3.),ind=smoothstep(.72,.80,vns(q/1100.+40.)),cam=smoothstep(8200.,13500.,length(q-vec2(-600.,600.))+den*2600.),vr=smoothstep(.70,.76,vns(q/420.+11.));
vec2 L=vec2(uSun.x*ca+uSun.z*sa,-uSun.x*sa+uSun.z*ca)/max(uSun.y,.22);
/* colores medios de respaldo a la distancia */
vec3 pas=vec3(.105,.135,.045)*(.75+.6*texture(uGa,vec3(q/310.,1.)).g*3.);float tone=.72+.5*den+.22*(hb-.5);vec3 ab=mix(vec3(.122,.104,.088),vec3(.125,.125,.122),ind)*tone,av=mix(ab,asph,.20);
bool park=hb<.035||vr>.5;vec3 c;float e=min(26.6-abs(p.x),29.6-abs(p.y));float lp=0.;
if(px<9.){float w=px*.6+.05;vec2 e2=vec2(26.6,29.6)-abs(p);
vec3 lo=lot(p,id);vec3 roof;float t=fract(lo.y*13.7),b=.36+.46*fract(lo.y*91.3);roof=t<.24?vec3(.30,.115,.065):t<.60?vec3(.30,.31,.32):t<.86?vec3(.27,.25,.22):vec3(.40,.38,.35);if(ind>.5)roof=mix(roof,vec3(.33,.35,.37),.75);roof*=b;float ridge=texture(uGa,vec3(p/9.,2.)).r;roof*=.75+.5*ridge;roof*=mix(1.,.62,smoothstep(.55,.0,lo.z)*step(px,1.2));
vec3 yard=mix(pas*.8,vec3(.125,.115,.10),smoothstep(.4,.65,fract(hb*17.+vns(p/6.+hb*50.))));float sh=0.;for(int k=1;k<4;k++){float hh=1.9*float(k);vec3 s=lot(p+L*hh*.55,id);sh=max(sh,s.x*step(hh,2.2+3.2*fract(s.y*31.7)));}
vec3 side=vec3(.21,.20,.18)*(.85+.3*ridge);vec3 gd=e>2.3?yard:e>0.?side:asph;gd*=1.-.62*sh*(1.-lo.x);
c=mix(gd,roof,lo.x);if(park){vec3 pk=pas*1.15;pk=mix(pk,vec3(.24,.22,.17),smoothstep(1.2+w,1.2,abs(abs(p.x)-abs(p.y)*.9))*.8);c=e>1.8?pk:gd;}
if(ind>.5&&!park){vec2 iq=abs(fract(p/vec2(27.,30.)+.5)-.5)*vec2(27.,30.);float m=step(iq.x,11.8)*step(iq.y,12.6);c=e>1.5?mix(vec3(.16,.155,.15),vec3(.20,.21,.22)*(.55+.7*hsh(id*3+ivec2(sign(p)))) * (.88+.12*step(.3,fract(p.x/2.4))),m):gd;}
/* arboles de vereda y de patio */
bool sx=e2.x<e2.y;float al=(sx?p.y:p.x)+99.,ti=floor(al/6.5);float th=hsh(id*5+ivec2(int(ti),int(sx?sign(p.x):2.*sign(p.y))*17));vec2 tc=vec2((al/6.5-ti-.5)*6.5+(th-.5)*2.,(sx?e2.x:e2.y)-1.);float tr=1.5+1.4*fract(th*7.7);float tm=step(.42,th)*smoothstep(tr+w,tr-w,length(tc)+.5*sin(q.x*3.1)*sin(q.y*2.7));vec2 yc=floor(p/7.5);float yh=hsh(id*11+ivec2(yc));vec2 yf=(fract(p/7.5)-.5)*7.5+vec2(yh-.5,fract(yh*9.)-.5)*3.;tm=max(tm,step(park?.45:.80,yh)*step(3.,e)*(1.-lo.x*.85)*smoothstep(2.6+w,2.6-w,length(yf)));
vec3 tcv=mix(vec3(.040,.066,.020),vec3(.075,.095,.030),fract(th*31.))*(.8+.5*fract(sin(dot(floor(q*1.7),vec2(12.9,78.2)))*4375.));if(fract(th*77.)>.94&&tc.y<4.)tcv=vec3(.17,.11,.27);c=mix(c,tcv,tm);
/* faroles */vec2 fl=vec2((fract(al/22.)-.5)*22.,(sx?e2.x:e2.y)+1.2);lp=exp(-dot(fl,fl)*.09)*.55+.5*exp(-dot(fl,fl)*1.6);
vec3 mb=mix(asph,park?pas*1.05:ab*(.8+.4*fract(hb*7.)),smoothstep(-1.5,1.5,e));c=mix(c,mb,smoothstep(1.6,5.5,px));lp=mix(lp,.020,smoothstep(2.5,7.,px));}
vec3 bl=park?mix(pas,av,.25):av*(.86+.28*fract(hb*7.));vec3 rg=mix(av,pas,clamp(vr*.9+.035,0.,1.));if(px>=9.){c=bl;lp=.020;}else c=mix(c,bl,smoothstep(5.,9.,px));c=mix(c,rg,smoothstep(16.,42.,px));
/* campo abierto lejos de la ciudad */vec2 fc=floor(g/vec2(420.,330.));float fh=hsh(ivec2(fc)+ivec2(500));vec3 fld=mix(vec3(.11,.135,.045),fh>.6?vec3(.20,.175,.095):vec3(.075,.105,.035),fract(fh*9.));vec2 ff=abs(fract(g/vec2(420.,330.))-.5);fld*=1.-.45*smoothstep(.488,.497,max(ff.x,ff.y))*step(px,14.);float cc=step(.4+.6*hsh(ivec2(floor(g/vec2(420.,330.)))+ivec2(77)),cam);c=mix(c,fld*(.85+.3*den),cc);lp*=1.-cc*.96;
/* costa y orillas verdes */c=mix(c,pas,smoothstep(70.,25.,sd)*.85);return vec4(c,lp*(park?.35:1.)*(1.-vr*.6)*(.75+.5*den));}`;

/* --- Suelo --- */
function makeGround(ga, gn) {
  const seg = 320, L = 30000, g = new THREE.PlaneGeometry(L, L, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landH(p.getX(i), p.getZ(i)));
  const m = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60, roughness: .9 }); m.userData.u = { uGa: { value: ga }, uGn: { value: gn }, uCap: { value: G.capTex } };
  patch(m, 'ground', 'varying vec3 vWp;', { begin_vertex: 'vec3 transformed=position;vWp=position;' }, GL_BAKE + `uniform sampler2D uSdf,uCap;uniform highp sampler2DArray uGa,uGn;float gR,gP,gNl;vec3 gN;` + GL_SUB, {
    dithering_fragment: GL_WETA, map_fragment: `vec2 suv=vWp.xz/16384.+.5;float sd=texture2D(uSdf,suv).r;if(sd<-1.5)discard;vec2 q=vWp.xz;vec2 cp2=texture2D(uCap,suv).rg;float cap=cp2.r;
vec4 as=texture(uGa,vec3(q/14.,0.));float pud=smoothstep(.5,.66,texture(uGn,vec3(q/47.,3.)).b*.35+texture(uGa,vec3(q/83.,3.)).g*2.4);vec4 nn=texture(uGn,vec3(q/14.,0.));vec3 far=texture(uGa,vec3(q/190.,0.)).rgb;vec3 c=as.rgb*(.8+far*5.)*.95;
float far2=1.-smoothstep(.4,.6,cp2.g);gNl=0.;if(far2>.003){vec4 su=suburb(q,c,sd);c=mix(c,su.rgb,far2);gNl=su.a*far2;nn=mix(nn,vec4(.5,.5,.88,0.),far2);}
float shore=smoothstep(6.,3.5,sd)*cap;c=mix(c,texture(uGa,vec3(q/9.,2.)).rgb*.85,shore);nn=mix(nn,texture(uGn,vec3(q/9.,2.)),shore);
diffuseColor.rgb=c*mix(1.,.5,uWet);gR=mix(nn.b,mix(.38,.08,pud),uWet);gN=vec3((nn.xy*2.-1.)*(1.-uWet*mix(.6,.97,pud)),1.);gP=mix(.3,1.,pud);`,
    roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.3,1.);', normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.6);', lights_fragment_end: GL_LIT, aomap_fragment: 'reflectedLight.indirectDiffuse*=mix(1.25,1.05,cap);totalEmissiveRadiance+=vec3(1.,.5,.17)*uNight*gNl+vec3(1.,.74,.44)*uNight*.062*cp2.g*(.45+texture(uGa,vec3(q/37.,1.)).g*5.);'
  }); const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.frustumCulled = false; scene.add(me); return me;
}
/* --- Manzanas: veredas, parques, patios --- */
function makeBlocks(ga, gn) {
  let tris = 0; const pos = [], ed = []; const push = (x, z, e, d, t) => { pos.push(x, landH(x, z) + .28, z); ed.push(e, d, t); };
  for (const b of CITY.blocks) { const p = b.p, n = p.length / 2, i0 = b.i, s = i0.a > 0 ? 1 : -1; let ok = b.t !== 1 && b.t !== 5 && b.t !== 6 || n < 9; const cx = i0.cx, cz = i0.cz, T = b.t; for (let i = 0; i < n && ok; i++) { const j = (i + 1) % n; if (((p[i * 2] - cx) * (p[j * 2 + 1] - cz) - (p[j * 2] - cx) * (p[i * 2 + 1] - cz)) * s <= 0) ok = false; }
    if (ok) { for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], d = Math.abs((bx - ax) * (az - cz) - (ax - cx) * (bz - az)) / Math.hypot(bx - ax, bz - az); const tri = [[cx, cz, d], [ax, az, 0], [bx, bz, 0]]; if (s > 0) tri.reverse(); tri.forEach(q => push(q[0], q[1], q[2], T, i0.cx)); } }
    else { const c = []; for (let i = 0; i < n; i++) c.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1])); const f = THREE.ShapeUtils.triangulateShape(c, []); for (const t of f) { const q = t.map(k => c[k]); const cr = (q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[2].x - q[0].x) * (q[1].y - q[0].y); if (cr > 0) q.reverse(); q.forEach(v => push(v.x, v.y, 60, T, i0.cx)); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(ed, 3)); const nn = new Int8Array(pos.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 127; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
  const m = new THREE.MeshStandardMaterial({ roughness: .9 }); m.userData.u = { uGa: { value: ga }, uGn: { value: gn } };
  patch(m, 'blocks', 'attribute vec3 aE;varying vec3 vWp;varying vec3 vE;', { begin_vertex: 'vec3 transformed=position;vWp=position;vE=aE;' }, GL_BAKE + 'uniform highp sampler2DArray uGa,uGn;varying vec3 vE;float gR,gP;vec3 gN;', {
    dithering_fragment: GL_WETA,
    map_fragment: `vec2 q=vWp.xz;float ty=floor(vE.y+.5);float w=fwidth(vE.x)+.02;float inn=smoothstep(2.3-w,2.3+w,vE.x);float seed=fract(sin(floor(vE.z)*.137)*4375.5);
vec4 A,N;vec3 gc=texture(uGa,vec3(q/11.,1.)).rgb;gc=mix(gc,vec3(dot(gc,vec3(.4,.5,.1)))*vec3(1.02,1.02,.8),.42)*(.36+dot(texture(uGa,vec3(q/310.,1.)).rgb,vec3(3.2)));gc=mix(gc,gc*vec3(1.25,1.08,.85),smoothstep(.09,.2,texture(uGa,vec3(q/230.,3.)).g)*.3);
vec4 sw=texture(uGa,vec3(q/9.,2.)),sn=texture(uGn,vec3(q/9.,2.));
if(ty<.5){vec3 co=vec3(dot(texture(uGa,vec3(q/7.,2.)).rgb,vec3(.34)))*mix(vec3(.62,.57,.50),vec3(.74,.40,.29),step(.72,fract(seed*7.3+floor(texture(uGa,vec3(q/90.,3.)).g*21.)*.37)));co*=.7+2.6*texture(uGa,vec3(q/21.,0.)).r;float gg=.9*smoothstep(.40,.52,texture(uGa,vec3(q/64.+seed,3.)).r*2.2+seed*.22);A.rgb=mix(co,gc*.9,gg);N=mix(texture(uGn,vec3(q/7.,2.)),texture(uGn,vec3(q/11.,1.)),gg);}
else if(ty<1.5||ty>3.5){A.rgb=gc;N=texture(uGn,vec3(q/11.,1.));if(ty>5.5){A.rgb=mix(gc,sw.rgb*.9,.55);}if(ty>3.5&&ty<4.5)inn=smoothstep(.5,.9,vE.x);if(ty>4.5&&ty<5.5)A.rgb*=vec3(1.12,1.05,.95);}
else if(ty<2.5){float k=smoothstep(.1,.24,texture(uGa,vec3(q/260.,3.)).g);A.rgb=mix(texture(uGa,vec3(q/18.,3.)).rgb,gc,k);N=texture(uGn,vec3(q/18.,3.));}
else {A.rgb=texture(uGa,vec3(q/12.,3.)).rgb*vec3(.9,.8,.75);N=texture(uGn,vec3(q/12.,3.));}
diffuseColor.rgb=mix(sw.rgb*.92,A.rgb,inn);if(ty<.5){float dv=distance(cameraPosition,vWp),cp=texture(uGa,vec3(q/5.3,1.)).g*4.+texture(uGa,vec3(q/19.,3.)).g*2.;float cm=smoothstep(4.4,1.2,vE.x)*smoothstep(1.0,1.35,cp)*smoothstep(900.,1700.,dv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.075,.024),cm*.85);}N=mix(sn,N,inn);gP=(1.-inn)*.55;gR=mix(N.b,.3,uWet*(1.-inn*.6));diffuseColor.rgb*=mix(1.,.62,uWet);gN=vec3((N.xy*2.-1.)*(1.-uWet*.5),1.);`,
    roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.4,1.);', normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.7);', lights_fragment_end: GL_LIT, aomap_fragment: 'if(vE.y<.5||vE.y>2.5&&vE.y<3.5)reflectedLight.indirectDiffuse*=.68;reflectedLight.indirectDiffuse*=1.5;if(vE.y<.5)totalEmissiveRadiance+=vec3(1.,.76,.48)*uNight*(.10*smoothstep(4.,0.,vE.x)+.006);'
  }); const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.frustumCulled = false; scene.add(me); G.blocks = me;
}
/* --- Edificios instanciados --- */
const BVS = `attribute vec4 iP,iD,iC;`, BPOS = `float ca=cos(iP.w),sa=sin(iP.w);vec3 lp=position*vec3(iD.x,iD.y,iD.z);vec3 transformed=vec3(lp.x*ca-lp.z*sa,lp.y,lp.x*sa+lp.z*ca)+iP.xyz;`;
function boxGeo() { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const idx = Array.from(g.index.array); idx.splice(18, 6); const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); h.setIndex(idx); return h; }
function makeBuildings(fa, fn, ga) {
  const base = boxGeo(), m = new THREE.MeshStandardMaterial({ roughness: .8 }); m.userData.u = { uFa: { value: fa }, uFn: { value: fn }, uGa: { value: ga } }; G.bld = [];
  patch(m, 'bld', BVS + `varying vec3 vWp,vT;varying vec2 vF,vCS;varying vec4 vC;varying vec3 vR;`, {
    beginnormal_vertex: `float cb=cos(iP.w),sb=sin(iP.w);vec3 objectNormal=vec3(normal.x*cb-normal.z*sb,normal.y,normal.x*sb+normal.z*cb);`,
    begin_vertex: BPOS + `vWp=transformed;vC=iC;vR=vec3(step(.5,normal.y),iD.w,iD.y);vec3 tl=abs(normal.x)>.5?vec3(0.,0.,-normal.x):vec3(normal.z,0.,0.);vT=normal.y>.5?vec3(iD.x,0.,iD.z):vec3(tl.x*ca-tl.z*sa,0.,tl.x*sa+tl.z*ca);vCS=vec2(ca,sa);vF=normal.y>.5?lp.xz:vec2(dot(lp,tl)+iD.w*64.,lp.y);`
  }, GL_BAKE + `uniform float uStorm;uniform vec3 uSun,uAmb;uniform highp sampler2DArray uFa,uFn,uGa;varying vec3 vT,vR;varying vec2 vF,vCS;varying vec4 vC;float gR,gW;vec3 gN;vec3 gE;`, {
    map_fragment: `float st=floor(vC.a*255.+.5);float mos=step(8.5,st);if(mos>.5)st=vR.z>6.5?1.:4.;vec3 tint=pow(vC.rgb,vec3(2.2));gE=vec3(0.);
if(vR.x>.5){vec3 rc=texture(uGa,vec3(vF/9.+vR.y*7.,2.)).rgb;float k=fract(vR.y*37.);diffuseColor.rgb=st>5.5&&st<6.5?tint*.9:st>6.5?vec3(.3,.29,.28)*(.6+rc):k<.26?rc*vec3(.95,.52,.36):k<.6?rc*vec3(.78,.8,.82):rc*vec3(.62,.6,.56);gR=k>=.26&&k<.45?.42:.88;gN=vec3(0.);gW=0.;if(mos>.5)diffuseColor.rgb=texture(uGa,vec3(vF/42.+vR.y,4.)).rgb*(.95+.55*rc);
else if(st<5.5||st>6.5){/* azotea: parapeto, membrana, patio de aire y luz, claraboyas, tanque y sombras propias */
vec2 hw=vT.xz*.5,ed=hw-abs(vF);float e=min(ed.x,ed.y),pw=fwidth(vF.x)+fwidth(vF.y)+.01,kk=smoothstep(1.4,.35,pw);vec2 Ls=vec2(uSun.x*vCS.x+uSun.z*vCS.y,-uSun.x*vCS.y+uSun.z*vCS.x)/max(uSun.y,.25);
float r2=fract(vR.y*913.7),r3=fract(vR.y*331.1);vec3 rf=diffuseColor.rgb;rf*=.82+.36*texture(uGa,vec3(vF/17.+r2*9.,0.)).r*4.;
if(min(hw.x,hw.y)>2.2){float pr=smoothstep(.34+pw,.34,e);vec2 es=hw-abs(vF+Ls*.55);float ps=step(min(es.x,es.y),.34)*(1.-pr);rf=mix(rf,vec3(.42,.40,.36),pr*kk);rf*=1.-.5*ps*kk;
float seam=smoothstep(.05+pw,.05,abs(fract(vF.x/1.1)-.5)*1.1)*step(.26,k)*step(k,.6);rf*=1.-.22*seam*smoothstep(.5,.1,pw);
vec2 c1=(vec2(r2,r3)-.5)*(hw-1.6)*1.3,s1=vec2(.7+r3*.9,.6+r2*.8);vec2 d1=abs(vF-c1)-s1,d1s=abs(vF+Ls*1.-c1)-s1;float o1=smoothstep(pw,0.,max(d1.x,d1.y)),o1s=step(max(d1s.x,d1s.y),0.);
if(vR.z<7.5&&hw.x>3.&&hw.y>3.){rf=mix(rf,mix(vec3(.10,.10,.085),vec3(.06,.09,.03),step(.5,r2)),o1*kk);}else{rf*=1.-.55*o1s*(1.-o1)*kk;rf=mix(rf,vec3(.5,.49,.46)*(.7+.5*r2),o1*kk);}
vec2 c2=-c1*vec2(.8,.9)+vec2(.6,-.4);float dt=length(vF-c2),dts=length(vF+Ls*.9-c2);float tk=smoothstep(.62+pw,.62,dt);rf*=1.-.55*step(dts,.6)*(1.-tk)*kk;rf=mix(rf,r3<.5?vec3(.42,.43,.44):vec3(.09,.16,.27),tk*kk*step(.3,r2));
if(r3>.965&&hw.x>4.){vec2 d3=abs(vF+c1)-vec2(1.9,1.);rf=mix(rf,vec3(.05,.30,.38),smoothstep(pw,0.,max(d3.x,d3.y))*kk);}}
diffuseColor.rgb=rf;}}
else{vec3 uvw=vec3(vF/vec2(8.,6.),st);vec4 A=texture(uFa,uvw),N=texture(uFn,uvw);gW=N.a;float vd=length(vViewPosition);diffuseColor.rgb=mix(A.rgb*tint*1.12,st>1.5&&st<2.5?tint*(.34+.3*vR.y):A.rgb,gW);gR=mix(N.b,.07,gW);gN=vec3(N.xy*2.-1.,1.);
if(st<4.5&&st>3.5||st<1.5)if(vF.y<2.4&&vR.z>7.){float sh=step(.12,fract(vF.x/2.2));diffuseColor.rgb=mix(vec3(.12,.11,.1),tint*.5,1.-sh);gW=sh;}
vec2 wc=floor(vF/vec2(st>1.5&&st<2.5||st>4.5&&st<5.5?2.667:2.,1.5));float r=fract(sin(dot(wc,vec2(12.9898,78.233))+vR.y*91.7)*43758.5453);float lod=clamp(fwidth(vF.x)*.9,0.,1.);float on=mix(smoothstep(.60,.62,r),.32,lod);
vec3 wl=mix(vec3(1.,.62,.28),vec3(.85,.93,1.),step(.72,fract(r*7.7)));float shop=step(vF.y,2.4)*step(3.5,st)*0.+0.;gE=wl*gW*(on+shop)*uNight*(.2+fract(r*13.)*1.15);
if(gW>.4&&vd<520.&&st<5.5){/* interior falso por trazado de rayo contra la habitacion */
vec3 V=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);vec3 Nw=cross(vT,vec3(0.,1.,0.));vec3 d=vec3(dot(V,vT),V.y,-abs(dot(V,Nw)));vec2 cs=vec2(st>1.5&&st<2.5||st>4.5?2.667:2.,1.5);vec2 f=fract(vF/cs);vec3 o=vec3(f*cs,0.);vec3 tt=vec3(d.x>0.?(cs.x-o.x)/d.x:-o.x/min(d.x,-1e-4),d.y>0.?(cs.y-o.y)/d.y:-o.y/min(d.y,-1e-4),2.3/max(-d.z,1e-3));float t=min(tt.x,min(tt.y,tt.z));vec3 h=o+d*t;vec3 wc3=mix(vec3(.62,.55,.45),vec3(.5,.56,.6),fract(r*5.3));if(fract(r*9.1)>.75)wc3=vec3(.55,.32,.26);vec3 rc;if(t==tt.z){rc=wc3;vec2 k=h.xy/cs;if(fract(r*21.)>.4&&k.x>.25&&k.x<.6&&k.y>.45&&k.y<.75)rc=vec3(.12,.16,.2);if(k.y<.34&&k.x>.15&&k.x<.8)rc=vec3(.25,.17,.11);}else if(t==tt.y)rc=d.y>0.?vec3(.8):vec3(.3,.22,.15);else rc=wc3*.8;rc*=.45+.55*exp(h.z*.5);
float cu=smoothstep(.02,.0,abs(f.x-.12)-.12*fract(r*31.));rc=mix(rc,vec3(.8,.76,.68),cu*step(.45,fract(r*17.)));float nf=smoothstep(520.,300.,vd);vec3 il=rc*(uNight*(on*1.5+.02)*wl*(.5+fract(r*13.))+ (1.-uNight)*(.16+on*uStorm*1.6));gE=mix(gE,il*gW,nf);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),nf*gW*.8);}
float ao=mix(.42,1.,smoothstep(0.,16.,vWp.y-4.));diffuseColor.rgb*=mix(.8,1.,ao);gR=mix(gR,gR*.6,uWet);diffuseColor.rgb*=mix(1.,.8,uWet);}
if(vR.x>.5){gR=mix(gR,.16,uWet);diffuseColor.rgb*=mix(1.,.6,uWet);}
`, roughnessmap_fragment: 'float roughnessFactor=gR;', metalnessmap_fragment: 'float metalnessFactor=vR.x<.5?gW*(abs(vC.a*255.-2.)<.5?.72:.35):0.;',
    normal_fragment_maps: `if(vR.x<.5){vec3 tv=normalize(mat3(viewMatrix)*vT),bv=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));normal=normalize(normal+(tv*gN.x+bv*gN.y)*.9);}`,
    emissivemap_fragment: 'totalEmissiveRadiance+=gE;', lights_fragment_end: GL_LIT, aomap_fragment: `float aoo=vR.x>.5?.95:mix(.52,1.,smoothstep(0.,18.,vWp.y-4.));if(vR.x<.5)reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.05,1.,.9)*directionalLights[0].color*max(uSun.y,0.)*.048*mix(.6,1.,smoothstep(0.,14.,vWp.y-4.));reflectedLight.indirectDiffuse*=aoo*1.5;reflectedLight.indirectSpecular*=aoo*1.15;if(vR.x<.5&&gW>.05){vec3 Vv=normalize(vViewPosition),Rw=(vec4(reflect(-Vv,normal),0.)*viewMatrix).xyz;float fr=pow(1.-max(dot(normal,Vv),0.),4.),f0=st>1.5&&st<2.5?.34:.10;reflectedLight.indirectSpecular+=uAmb*mix(vec3(.55,.56,.55),vec3(1.25,1.4,1.6),smoothstep(-.25,.35,Rw.y))*(f0+(1.-f0)*fr*.8)*gW*aoo*.8;}`
  }); m.fragmentUniform = 1; 
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, 'bldD', BVS, { begin_vertex: BPOS }, '', {});
  for (const c of CITY.chunks) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setAttribute('iP', new THREE.InstancedBufferAttribute(CITY.P.subarray(c.s * 4, (c.s + c.n) * 4), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(CITY.D.subarray(c.s * 4, (c.s + c.n) * 4), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(CITY.C.subarray(c.s * 4, (c.s + c.n) * 4), 4, true)); g.instanceCount = c.n;
    const cx = (c.c % CHN - CHN / 2 + .5) * CH, cz = ((c.c / CHN | 0) - CHN / 2 + .5) * CH; g.boundingSphere = new THREE.Sphere(V3(cx, c.top / 2, cz), Math.hypot(CH * .72, c.top / 2) + 20); const me = new THREE.Mesh(g, m); me.customDepthMaterial = dm; me.castShadow = me.receiveShadow = true; scene.add(me); G.bld.push({ me, c, cx, cz });
  }
  /* manzanas simplificadas para la distancia */ { const by = new Map(); for (const q of CITY.pr) { const c = chunkOf(q[0], q[1]); (by.get(c) || by.set(c, []).get(c)).push(q); } for (const b of G.bld) { const L = by.get(b.c.c); if (!L) continue; const n = L.length, P = new Float32Array(n * 4), D = new Float32Array(n * 4), C = new Uint8Array(n * 4); L.forEach((q, i) => { P.set([q[0], landH(q[0], q[1]) - 1, q[1], q[5]], i * 4); D.set([q[2], q[4] + 1, q[3], hash2(q[0], q[1])], i * 4); C.set([q[6], q[7], q[8], 9], i * 4); }); const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true)); g.instanceCount = n; g.boundingSphere = b.me.geometry.boundingSphere; const me = new THREE.Mesh(g, m); me.customDepthMaterial = dm; me.castShadow = me.receiveShadow = true; me.visible = false; scene.add(me); b.pr = me; } }
  /* material para hornear sombras planas */
  G.bakeMat = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun }, vertexShader: BVS + `uniform vec3 uSun;void main(){${BPOS}float h=max(transformed.y-iP.y-1.,0.);vec2 p=transformed.xz-uSun.xz/max(uSun.y,.06)*h;gl_Position=vec4(p/8192.,0.,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
/* --- Arboles: tronco y tarjetas de follaje de cerca, copa simplificada de lejos --- */
function leafTex() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), R = rng(31); g.clearRect(0, 0, n, n); for (let i = 0; i < 1150; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 104 * (.75 + .25 * Math.sin(a * 5)), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, k = 120 + R() * 135 | 0, l = 6 + R() * 8; g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.ellipse(0, 0, l, l * .42, 0, 0, 7); g.fill(); g.restore(); } const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
function cardTree() { // ~16 tarjetas orientadas al azar sobre un elipsoide + tronco
  const P = [], N = [], UV = [], K = [], I = [], R = rng(12); const quad = (c, u, v, nr, k) => { const o = P.length / 3;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => { const p = [0, 1, 2].map(i => c[i] + u[i] * q[0] + v[i] * q[1]); P.push(...p); const m = [p[0] * .8 + nr[0] * .5, p[1] * .8 + nr[1] * .5 + .25, p[2] * .8 + nr[2] * .5], l = Math.hypot(...m) || 1; N.push(m[0] / l, m[1] / l, m[2] / l); UV.push(q[0] * .5 + .5, q[1] * .5 + .5); K.push(k); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < 17; i++) { const y = 1 - 2 * (i + .5) / 17, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], c = d.map((q, j) => q * (j === 1 ? .5 : .56)), n = V3(...d).add(V3(R() - .5, R() - .2, R() - .5).multiplyScalar(1.3)).normalize(), u = V3(R() - .5, R() - .5, R() - .5).cross(n).normalize().multiplyScalar(.62), v = u.clone().cross(n).normalize().multiplyScalar(.62); quad(c, u.toArray(), v.toArray(), n.toArray(), 1); }
  const o = P.length / 3; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = Math.cos(a), z = Math.sin(a); P.push(x * .1, -1.3, z * .1, x * .05, -.1, z * .05); N.push(x, 0, z, x, 0, z); UV.push(0, 0, 0, 1); K.push(0, 0); } for (let i = 0; i < 6; i++) { const q = o + i * 2, w = o + (i + 1) % 6 * 2; I.push(q, q + 1, w, w, q + 1, w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}
function makeTrees() {
  const b = new THREE.IcosahedronGeometry(1, 0), cg = cardTree(), lt = leafTex(); G.tree = [];
  const VT = 'attribute vec4 iT;attribute vec3 iK;uniform float uT;', SW = `vec3 sway=vec3(sin(uT*1.3+iT.x*.3),0.,cos(uT*1.1+iT.z*.3))*.035*iT.w*max(position.y,0.);`, TP = `float n1=sin(iT.x*1.7+position.x*4.1)*sin(iT.z*2.3+position.z*3.7+position.y*5.);vec3 transformed=position*(1.+n1*.3)*vec3(iT.w,iT.w*.86,iT.w)*.98+iT.xyz+vec3(0.,iT.w*1.42,0.);`, CP = `float ta=iT.x*3.7+iT.z*1.9;mat2 tr=mat2(cos(ta),sin(ta),-sin(ta),cos(ta));vec3 tp=position;tp.xz=tr*tp.xz;${SW}vec3 transformed=tp*vec3(iT.w,iT.w*(.92+.16*sin(iT.x)),iT.w)+iT.xyz+vec3(0.,iT.w*1.42,0.)+sway;`;
  const LITT = 'reflectedLight.indirectDiffuse*=mix(.45,1.1,smoothstep(-1.,.7,vN0.y));reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.10*pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction)*.5+.5,0.),4.)*bk;', BASE = 'vec3(pow(vK,vec3(2.2)))';
  const m = new THREE.MeshStandardMaterial({ roughness: .95 }); m.userData.u = { uGa: { value: G.ga } };
  patch(m, 'tree', VT + 'varying vec3 vWp,vK,vN0;', { begin_vertex: TP + 'vWp=transformed;vK=iK;vN0=position;', beginnormal_vertex: 'vec3 objectNormal=position;' }, GL_BAKE + 'varying vec3 vK,vN0;uniform highp sampler2DArray uGa;', { map_fragment: `float lf=texture(uGa,vec3(vWp.xz/3.+vWp.y*.31,1.)).g*4.5;diffuseColor.rgb=${BASE}*(.2+lf*1.25)*mix(.55,1.15,smoothstep(-1.,1.,vN0.y));`, normal_fragment_maps: 'normal=normalize(normal+(vec3(texture(uGa,vec3(vWp.xy/2.6,1.)).g,texture(uGa,vec3(vWp.zy/2.6,1.)).g,.12)-.12)*3.);', lights_fragment_end: GL_LIT, aomap_fragment: LITT });
  const mc = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }); mc.userData.u = { tL: { value: lt } };
  patch(mc, 'treeC', VT + 'attribute float aK;varying vec3 vWp,vK,vN0;varying vec2 vU;varying float vA;', { begin_vertex: CP + 'vWp=transformed;vK=iK;vN0=normal;vU=uv;vA=aK;', beginnormal_vertex: 'float tb=iT.x*3.7+iT.z*1.9;vec3 objectNormal=normal;objectNormal.xz=mat2(cos(tb),sin(tb),-sin(tb),cos(tb))*objectNormal.xz;' }, GL_BAKE + 'uniform sampler2D tL;varying vec3 vK,vN0;varying vec2 vU;varying float vA;', { map_fragment: `vec4 L=texture2D(tL,vU);if(vA>.5){if(L.a<.42)discard;diffuseColor.rgb=${BASE}*(.35+L.r*1.3)*mix(.5,1.2,smoothstep(-1.,1.,vN0.y));}else diffuseColor.rgb=vec3(.09,.065,.045);`, normal_fragment_begin: 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;', normal_fragment_maps: '', lights_fragment_end: GL_LIT, aomap_fragment: LITT });
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.userData.u = {}; patch(dm, 'treeD', VT, { begin_vertex: TP }, '', {}); const dc = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dc.userData.u = { tL: { value: lt } }; patch(dc, 'treeDC', VT + 'attribute float aK;varying vec2 vU;varying float vA;', { begin_vertex: CP + 'vU=uv;vA=aK;' }, 'uniform sampler2D tL;varying vec2 vU;varying float vA;', { map_fragment: 'if(vA>.5&&texture2D(tL,vU).a<.42)discard;' });
  for (const c of CITY.tch) { const cx = (c.c % CHN - CHN / 2 + .5) * CH, cz = ((c.c / CHN | 0) - CHN / 2 + .5) * CH; const mk = (src, mat, dep) => { const g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('iT', iT); g.setAttribute('iK', iK); g.instanceCount = c.n; g.boundingSphere = new THREE.Sphere(V3(cx, 8, cz), CT * .74); const me = new THREE.Mesh(g, mat); me.customDepthMaterial = dep; me.castShadow = me.receiveShadow = true; me.visible = false; scene.add(me); return me; };
    /* subdivision en 16 celdas de 256 u para cambiar de detalle sin saltos grandes */ const S4 = CH / 4, cell = Array.from({ length: 16 }, () => []); for (let i = c.s; i < c.s + c.n; i++) { const a = clamp(Math.floor((CITY.T[i * 4] - cx) / S4) + 2, 0, 3), b2 = clamp(Math.floor((CITY.T[i * 4 + 2] - cz) / S4) + 2, 0, 3); cell[b2 * 4 + a].push(i); }
    var iT, iK; const CT = CH; cell.forEach((L, q) => { if (!L.length) return; const T = new Float32Array(L.length * 4), K = new Uint8Array(L.length * 4); L.forEach((i, j) => { for (let k = 0; k < 4; k++) { T[j * 4 + k] = CITY.T[i * 4 + k]; K[j * 4 + k] = CITY.TK[i * 4 + k]; } }); iT = new THREE.InstancedBufferAttribute(T, 4); iK = new THREE.InstancedBufferAttribute(K, 4, true); const ex = cx + (q % 4 - 1.5) * S4, ez = cz + ((q >> 2) - 1.5) * S4; const go = (src, mat, dep) => { const me = mk(src, mat, dep); me.geometry.instanceCount = L.length; me.geometry.boundingSphere = new THREE.Sphere(V3(ex, 8, ez), S4 * .8); return me; }; G.tree.push({ me: go(b, m, dm), cd: go(cg, mc, dc), n: L.length, cx: ex, cz: ez }); }); }
}

/* --- Rio de la Plata: olas de Gerstner --- */
const WAVES = [[.95, .31, 88, .42, .22], [.72, .69, 53, .27, .25], [.99, -.12, 34, .17, .28], [.45, .89, 21, .1, .3], [.86, -.5, 13, .06, .32], [.2, .98, 8.2, .035, .32], [-.4, .9, 5.1, .02, .3]];
function makeWater() {
  const nr = 190, na = 220, pos = [], idx = []; for (let i = 0; i <= nr; i++) { const r = 1.5 * Math.pow(17000 / 1.5, i / nr); for (let j = 0; j < na; j++) { const a = j / na * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const N = WAVES.length;
  const W = `const int NW=${N};vec4 wv(int i){${WAVES.map((w, i) => { const l = Math.hypot(w[0], w[1]); return `if(i==${i})return vec4(${(w[0] / l).toFixed(4)},${(w[1] / l).toFixed(4)},${(6.28318 / w[2]).toFixed(5)},${w[3].toFixed(4)});`; }).join('')}return vec4(1.,0.,1.,0.);}\nfloat wq(int i){return ${'float(i)*.02+.62'};}\n`;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uCc: { value: V3(0, 0, 0) } }, vertexShader: `uniform vec3 uCc;uniform float uT;uniform sampler2D uSdf;varying vec3 vW;varying vec2 vP;${W}
void main(){vec2 p=position.xz+uCc.xz;vP=p;float r=length(position.xz);float sh=clamp(-texture2D(uSdf,p/16384.+.5).r/60.,.12,1.);vec3 d=vec3(p.x,0.,p.y);
for(int i=0;i<NW;i++){vec4 w=wv(i);float A=w.w*sh*smoothstep(1.,.3,r*w.z*.028);float f=w.z*dot(w.xy,p)-sqrt(9.8*w.z)*uT*1.25;d.xz+=w.xy*A*wq(i)*cos(f)*1.4;d.y+=A*sin(f);}
vW=d;gl_Position=projectionMatrix*viewMatrix*vec4(d,1.);}`,
    fragmentShader: GL_COMMON + `uniform sampler2D uSdf;uniform vec3 uCam,uAmb;uniform float uStorm;uniform highp sampler3D uN3;varying vec3 vW;varying vec2 vP;${W}
void main(){float sd=texture2D(uSdf,vP/16384.+.5).r;if(sd>3.)discard;vec3 V=uCam-vW;float D=length(V);V/=D;float px=D*.0011/max(V.y,.05);float sh=clamp(-sd/60.,.12,1.);
vec2 n=vec2(0.);float J=1.,rv=.0;for(int i=0;i<NW;i++){vec4 w=wv(i);float f=w.z*dot(w.xy,vP)-sqrt(9.8*w.z)*uT*1.25,k=smoothstep(3.2,.8,px*w.z),a=w.z*w.w*sh;n+=w.xy*a*cos(f)*k;J-=wq(i)*1.4*a*sin(f)*k;rv+=a*a*(1.-k)*.5;}
float t=uT*.05;vec3 r1=texture(uN3,vec3(vP/31.+t,t*.7)).gba,r2=texture(uN3,vec3(vP.yx/9.1-t*1.7,t)).gba,r3=texture(uN3,vec3(vP/410.+t*.05,.3)).gba;float k1=smoothstep(5.,.4,px*.6),k2=smoothstep(2.,.2,px);
vec2 e1=vec2(.012,0.);vec3 q1=vec3(vP/31.+t,t*.7),q2=vec3(vP.yx/9.1-t*1.7,t);
n+=vec2(texture(uN3,q1+e1.xyy).g-r1.x,texture(uN3,q1+e1.yxy).g-r1.x)*1.5*k1+vec2(texture(uN3,q2+e1.yxy).g-r2.x,texture(uN3,q2+e1.xyy).g-r2.x)*1.1*k2;float gust=smoothstep(.3,.75,r3.x);rv+=.0035*(1.-k1)+.0025*(1.-k2);rv*=.6+gust;n*=(.55+.6*gust)*(1.+uStorm*.7);if(uStorm>.5){vec2 rp=vP*1.6;vec2 rc=floor(rp);float rh=h12(rc+floor(uT*5.+h12(rc)*9.));vec2 rf=fract(rp)-.5;float rr=length(rf);n+=rf*smoothstep(.45,.2,rr)*smoothstep(.05,.2,rr)*step(.6,rh)*1.6*k2;}
vec3 N=normalize(vec3(-n.x,1.,-n.y));float nv=max(dot(N,V),.02);float a2=clamp(.0011+rv*1.9,.0011,.25);
float F=.02+.98*pow(1.-nv,5.)/(1.+4.*sqrt(a2)*(1.-nv));vec3 R=reflect(-V,N);R.y=abs(R.y)+.012+sqrt(a2)*.22;vec3 sky=skyAt(normalize(R));
vec3 L=uSun,Hh=normalize(L+V);float nh=max(dot(N,Hh),0.),nl=max(dot(N,L),0.);float dd=nh*nh*(a2-1.)+1.;float Dg=a2/(PI*dd*dd);float vis=.25/max(mix(nl,1.,.12)*mix(nv,1.,.12),.02);vec3 spec=uSunCol*min(Dg*vis,90.)*nl*(.02+.98*pow(1.-max(dot(V,Hh),0.),5.));
/* agua marron cargada de sedimento, mas verde-gris mar adentro */
float off=smoothstep(200.,3800.,-sd);vec3 body=mix(vec3(.104,.079,.050),vec3(.062,.064,.052),off);body=mix(body,vec3(.058,.056,.040),.45*smoothstep(-34.,-4.,sd));
vec3 dif=body*(uSunCol*max(L.y,0.)*.32+uAmb*1.05);vec3 c=mix(dif,sky,F)+spec;
float fo=smoothstep(.62,.36,J+ (r2.x-.5)*.35)*k2;fo+=smoothstep(-4.5,-1.,sd)*smoothstep(.5,.75,r1.x+.2*sin(sd*1.6+uT*1.4))*.3*k1;c=mix(c,(uSunCol*max(L.y,.05)*.3+uAmb)*.8,clamp(fo,0.,.8));
c+=vec3(1.,.55,.2)*.05*uNight*smoothstep(-160.,0.,sd)*F;
gl_FragColor=vec4(c,-clamp(F,.001,1.));}`
  }); const me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); G.water = me;
}

/* --- Nubes volumetricas --- */
const CY0 = 1050, CY1 = 2050;
const GL_CLOUD = `uniform highp sampler3D uN3;uniform float uCover,uStorm,uFlash;uniform vec3 uFlP;uniform vec2 uWind;const float Y0=${CY0}.,Y1=${CY1}.;
float rm(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
float cov(vec2 p){p+=uWind;float a=texture(uN3,vec3(p/15000.,.31)).r,b=texture(uN3,vec3(p/5200.,.77)).g;return clamp(smoothstep(1.-uCover,1.35-uCover,a*.62+b*.55),0.,1.);}
float cden(vec3 p,bool hi){float h=(p.y-Y0)/(Y1-Y0);if(h<0.||h>1.)return 0.;float c=cov(p.xz);if(c<.02)return 0.;float prof=smoothstep(0.,.1,h)*smoothstep(.35+c*.65,.12+c*.25,h);vec3 q=p+vec3(uWind.x,0.,uWind.y)*1.3;vec4 n=texture(uN3,q/1900.);float fb=n.g*.6+n.b*.28+n.a*.12;
float b=clamp(rm(n.r,fb-1.,1.,0.,1.),0.,1.);float d=clamp(rm(b*prof,1.-c*.82,1.,0.,1.),0.,1.)*c;if(hi&&d>0.){vec4 m=texture(uN3,q/370.+vec3(0.,uT*.002,0.)),m2=texture(uN3,q/97.+vec3(uT*.004,0.,0.));float f=(m.g*.6+m.b*.28+m.a*.12)*.74+(m2.g*.7+m2.b*.3)*.26;f=mix(f,1.-f,clamp(h*5.,0.,1.));d=clamp(rm(d,f*.46,1.,0.,1.),0.,1.);d=min(d*1.35,1.);}return d;}
float cloudSh(vec3 p){if(p.y>Y1)return 1.;vec3 q=p+uSun*((Y0+260.-p.y)/max(uSun.y,.12));float c=cden(vec3(q.x,Y0+260.,q.z),false);return exp(-c*7.);}
`;
const matCloud = pass(GL_COMMON + `uniform float uT_;` + GL_CLOUD + GL_FOG + `
uniform sampler2D tDepth;uniform mat4 uIP;uniform mat3 uCW;uniform vec3 uCam,uAmb;uniform float uFr;uniform int uSt;
float hg(float m,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5));}
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);if(z>=1.)D=1e6;
float a=(Y0-uCam.y)/rd.y,b=(Y1-uCam.y)/rd.y;float t0=max(min(a,b),0.),t1=max(a,b);if(uCam.y>Y0&&uCam.y<Y1){t0=0.;t1=rd.y>0.?b:a;}if(abs(rd.y)<1e-4){t0=0.;t1=uCam.y>Y0&&uCam.y<Y1?16000.:0.;}
t1=min(min(t1,D),17000.);if(t1<=t0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
float n=float(uSt),L=t1-t0;float ds=max(L/n,14.);float jit=fract(ign(gl_FragCoord.xy)+uFr*.61803);float t=t0;float mu=dot(rd,uSun);float ph=mix(hg(mu,.72),hg(mu,-.18),.42)+.6*hg(mu,.93)*.25;float T=1.;vec3 C=vec3(0.);float dw=0.,dd=0.;
vec3 top=skyAt(normalize(vec3(uSun.x*.2,1.,uSun.z*.2)))*1.5+uAmb*.35,bot=uAmb*mix(.72,.3,uStorm);
/* paso creciente con la distancia */
for(int i=0;i<96;i++){if(i>=uSt||T<.012)break;float f0=float(i)/n,f1=float(i+1)/n;float ta=t0+L*mix(f0,f0*f0,.55),tb=t0+L*mix(f1,f1*f1,.55);float s=tb-ta;t=ta+s*jit;vec3 p=uCam+rd*t;float d=cden(p,s<260.);
if(d>.002){float od=0.,ls=38.;vec3 q=p;for(int j=0;j<5;j++){q+=uSun*ls;od+=cden(q,j<2)*ls;ls*=1.75;}
float h=(p.y-Y0)/(Y1-Y0);float e=.030;float bl=exp(-od*e)+.42*exp(-od*e*.24)+.12*exp(-od*e*.07);float pw=1.-.55*exp(-d*18.);vec3 S=vec3(.75,.85,1.)*uFlash*9.*exp(-distance(p,uFlP)/520.)+uSunCol*bl*ph*pw*2.3+mix(bot,top,clamp(h*1.3,0.,1.))*(.55+.45*h);float x=d*e*1.25;float Ts=exp(-x*s);C+=T*S*(1.-Ts);dw+=T*(1.-Ts)*t;dd+=T*(1.-Ts);T*=Ts;}}
if(dd>.001){float td=dw/dd;vec3 A=airT(uCam,rd,td);C=C*A+skyFog(rd)*(1.-A)*(1.-T);}
gl_FragColor=vec4(C,T);}`, { ...U, tDepth: { value: null }, uIP: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix3() }, uFr: { value: 0 }, uSt: { value: 48 } });
const matCRes = pass(`uniform sampler2D tCur,tHist;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform vec2 uPx;uniform float uRst;
void main(){vec4 c=texture2D(tCur,vUv),mn=c,mx=c;for(int i=0;i<8;i++){vec2 o=i<4?vec2(i<2?-1.:1.,i%2==0?-1.:1.):(i<6?vec2(i==4?-1.:1.,0.):vec2(0.,i==6?-1.:1.));vec4 s=texture2D(tCur,vUv+o*uPx);mn=min(mn,s);mx=max(mx,s);c+=s*.35;}c/=1.+8.*.35;
vec4 v=uIP*vec4(vUv*2.-1.,1.,1.);vec3 rd=normalize(uCW*(v.xyz/v.w));float t=(uCam.y<${CY0}.?(${CY0 + 250}.-uCam.y):(uCam.y>${CY1}.?(${CY1 - 250}.-uCam.y):0.))/rd.y;t=t>0.?clamp(t,300.,14000.):2500.;vec4 q=uPVP*vec4(uCam+rd*t,1.);vec2 h=q.xy/q.w*.5+.5;
float k=.88;if(uRst>.5||q.w<0.||h.x<0.||h.y<0.||h.x>1.||h.y>1.)k=0.;vec4 H=clamp(texture2D(tHist,h),mn,mx);gl_FragColor=mix(c,H,k);}`, { tCur: { value: null }, tHist: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uPVP: { value: new THREE.Matrix4() }, uCam: U.uCam, uPx: { value: new THREE.Vector2() }, uRst: { value: 1 } });

/* --- Oclusion ambiental en espacio de pantalla (horizonte) --- */
const GL_ZP = `uniform sampler2D tDepth;uniform mat4 uIP;vec3 vpos(vec2 u){vec4 v=uIP*vec4(u*2.-1.,texture2D(tDepth,u).r*2.-1.,1.);return v.xyz/v.w;}`;
const matAO = pass(GL_COMMON + GL_ZP + `uniform float uFrm;uniform vec2 uPx,uPr;
void main(){float z=texture2D(tDepth,vUv).r;if(z>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vpos(vUv);float D=-p.z;if(D>5200.){gl_FragColor=vec4(1.);return;}
vec3 a=vpos(vUv+vec2(uPx.x,0.))-p,b=p-vpos(vUv-vec2(uPx.x,0.)),c=vpos(vUv+vec2(0.,uPx.y))-p,d=p-vpos(vUv-vec2(0.,uPx.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 n=normalize(cross(dx,dy));
float R=clamp(D*.045,D<34.?1.1:3.,30.);vec2 pr=uPr*R/D;pr=min(pr,vec2(.12));float an=ign(gl_FragCoord.xy+uFrm*5.588)*6.2832,o=0.;const int N=12;for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N);float r=f*f*.96+.04;float q=an+float(i)*2.39996;vec3 s=vpos(vUv+vec2(cos(q),sin(q))*r*pr)-p;float l=length(s);float w=max(0.,1.-l/R);o+=max(0.,dot(n,s)/max(l,1e-3)-.12)*w*(1.+r);}
float ao=clamp(1.-o*1.9/float(N),0.,1.);ao*=ao;ao=mix(ao,1.,smoothstep(2600.,5200.,D));gl_FragColor=vec4(ao,clamp(D/6000.,0.,1.),0.,1.);}`, { ...U, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uPx: { value: new THREE.Vector2() }, uPr: { value: new THREE.Vector2() } });
/* --- Rayos crepusculares: visibilidad del sol a lo largo de la linea de vista --- */
const matShaft = pass(GL_COMMON + GL_CLOUD + GL_ZP + `uniform mat3 uCW;uniform vec3 uCam;uniform float uFrm;
void main(){vec3 v=vpos(vUv);float D=texture2D(tDepth,vUv).r>=1.?9500.:length(v);vec3 rd=normalize(uCW*v);D=min(D,9500.);float j=ign(gl_FragCoord.xy+uFrm*7.31),s=0.,w=0.;const int N=16;for(int i=0;i<N;i++){float f=(float(i)+j)/float(N);float t=D*f*(.35+.65*f);vec3 p=uCam+rd*t;float k=exp(-t/4200.)*(.35+f)*exp(-max(p.y,0.)/1400.);s+=cloudSh(p)*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4));}`, { ...U, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW });
/* --- Composicion: cielo + oclusion + reflejos en pantalla + perspectiva aerea + rayos + nubes --- */
const matComp = pass(GL_COMMON + GL_CLOUD + GL_FOG + `uniform sampler2D tCol,tDepth,tCloud,tAO,tShaft;uniform mat4 uIP,uPV;uniform mat3 uCW;uniform vec3 uCam;uniform float uCloudOn,uFrm,uAOon,uShOn,uSSR,uWet;uniform vec3 uSunT,uSunRaw,uMoon;uniform mat3 uStar;uniform vec2 uAPx,uIPz;
float lin(float z){return uIPz.y/((z*2.-1.)+uIPz.x);}
float aoAt(float D){float s=0.,w=0.;float d0=clamp(D/6000.,0.,1.);for(int x=-1;x<3;x++)for(int y=-1;y<3;y++){vec2 a=texture2D(tAO,vUv+(vec2(x,y)-.5)*uAPx).rg;float k=1./(.0006+abs(a.g-d0)*6.);s+=a.r*k;w+=k;}return s/w;}
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);vec3 c;float m=dot(rd,uSun);float sh=uShOn>.5?texture2D(tShaft,vUv).r:1.;float day=1.-uNight;float sk=(.22+.5*pow(max(m,0.),3.))*(1.-uNight*.7);
if(z>=1.){vec4 tr=texture2D(tCol,vUv);c=skyAt(rd);
float mt=dot(rd,uSunT);c+=uSunRaw*(1.-uStorm)*step(-.012,rd.y)*(smoothstep(.99985,.99993,mt)*110.+pow(max(mt,0.),1800.)*1.1+pow(max(mt,0.),90.)*.025);
{float mm=dot(rd,uMoon);if(mm>.9997&&uMoon.y>-.02){/* luna con su fase real */vec3 mr=normalize(cross(vec3(0.,1.,0.),uMoon)),mu2=cross(uMoon,mr);vec2 q=vec2(dot(rd,mr),dot(rd,mu2))/.0105;float r2=dot(q,q);if(r2<1.){vec3 n=normalize(mr*q.x+mu2*q.y-uMoon*sqrt(1.-r2));float lit=smoothstep(-.05,.12,dot(n,uSunT));float cr=texture(uN3,vec3(q*.42+.3,.2)).g;c+=vec3(1.,.97,.9)*lit*(.55+.6*cr)*smoothstep(1.,.9,r2)*(1.-uStorm)*(.10+1.5*uNight);}}c+=vec3(.5,.6,.8)*pow(max(mm,0.),900.)*.10*uNight*(1.-uStorm);}
if(uNight>.05){vec3 g=(uStar*rd)*190.;vec3 i=floor(g);float s=h12(i.xy+i.z*37.);if(s>.9962&&rd.y>0.){vec3 f=fract(g)-.5;c+=vec3(.8,.9,1.)*smoothstep(.35,0.,length(f))*(.1+.7*h12(i.yz))*smoothstep(0.,.25,rd.y)*.5*uNight*(1.-uStorm);}}
c*=mix(1.,mix(.55,1.18,sh),sk*exp(-max(rd.y,0.)*5.));c=c*(1.-clamp(tr.a,0.,1.))+max(tr.rgb,0.);}
else{vec4 t=texture2D(tCol,vUv);c=t.rgb;vec3 p=uCam+rd*D;
if(uAOon>.5&&(t.a>-.0009||p.y>1.8)){float ao=aoAt(-v.z);float l=dot(c,vec3(.3,.6,.1));c*=mix(ao,1.,clamp(l*.35,0.,.45));}
if(uCloudOn>.5)c*=mix(t.a>-.0009&&p.y>18.?mix(.62,.42,smoothstep(40.,140.,D)):.42,1.,cloudSh(p));c*=1.+uFlash*1.6;
if(uSSR>.5&&t.a<-.004){float F=-t.a;vec2 nn=(texture(uN3,vec3(p.xz/19.+uT*.02,uT*.04)).gb-vec2(.45,.5))*(uWet>.5&&p.y>1.5?.025:.085)*smoothstep(3000.,300.,D);vec3 R=reflect(rd,normalize(vec3(nn.x,1.,nn.y)));R.y=abs(R.y);float jt=ign(gl_FragCoord.xy+uFrm*3.77);float L=max(60.,min(D*2.2,3200.));float lt=0.;vec4 hit=vec4(0.);vec2 hu=vec2(0.);bool ok=false;float ht=0.;
for(int i=0;i<30;i++){float f=(float(i)+jt)/30.;float tt=L*f*f+.4;vec4 q=uPV*vec4(p+R*tt,1.);if(q.w<=0.)break;vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float sd=lin(texture2D(tDepth,u).r);float df=q.w-sd;if(df>.15&&df<max((tt-lt)*2.2,3.+tt*.03)){float a0=lt,b0=tt;for(int k=0;k<4;k++){float mt=(a0+b0)*.5;vec4 e=uPV*vec4(p+R*mt,1.);vec2 eu=e.xy/e.w*.5+.5;if(e.w>lin(texture2D(tDepth,eu).r)+.1){b0=mt;u=eu;}else a0=mt;}hu=u;ht=tt;ok=texture2D(tDepth,u).r<1.;break;}lt=tt;}
if(ok&&(uWet>.5||texture2D(tCol,hu).a>-.004)){float e=smoothstep(0.,.08,hu.x)*smoothstep(1.,.92,hu.x)*smoothstep(1.,.9,hu.y);vec3 h=texture2D(tCol,hu).rgb;h=airlight(min(h,vec3(14.)),p,R,ht);c=mix(c,h,F*e);}}
vec3 T=airT(uCam,rd,D);c=c*T+skyFog(rd)*(1.-T)*mix(1.,mix(.35,1.32,sh),sk*1.35);}
vec4 k=texture2D(tCloud,vUv);c=c*k.a+k.rgb;gl_FragColor=vec4(min(max(c,0.),vec3(400.)),1.);}`, { ...U, tCol: { value: null }, tDepth: { value: null }, tCloud: { value: null }, tAO: { value: null }, tShaft: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uPV: { value: new THREE.Matrix4() }, uAPx: { value: new THREE.Vector2() }, uIPz: { value: new THREE.Vector2() }, uAOon: { value: 1 }, uShOn: { value: 1 }, uSSR: { value: 1 } });

/* --- Antialiasing temporal con recorte por varianza --- */
const matTAA = pass(`uniform sampler2D tCur,tHist,tDepth;uniform mat4 uIP,uNVP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform vec2 uPx;uniform float uRst,uNear;
vec3 Y(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 iY(vec3 c){float t=c.x-c.z;vec3 r=vec3(t+c.y,c.x+c.z,t-c.y);r=max(r,0.);return r/max(1.-max(r.r,max(r.g,r.b)),.0025);}
vec3 cat(vec2 u){vec2 s=1./uPx,p=u*s,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o=w2/w12;vec2 t0=(c-1.)*uPx,t3=(c+2.)*uPx,t1=(c+o)*uPx;vec3 r=texture2D(tHist,vec2(t1.x,t0.y)).rgb*w12.x*w0.y+texture2D(tHist,vec2(t0.x,t1.y)).rgb*w0.x*w12.y+texture2D(tHist,t1).rgb*w12.x*w12.y+texture2D(tHist,vec2(t3.x,t1.y)).rgb*w3.x*w12.y+texture2D(tHist,vec2(t1.x,t3.y)).rgb*w12.x*w3.y;float w=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(r/w,0.);}
void main(){vec3 c0=texture2D(tCur,vUv).rgb;if(uRst>.5){gl_FragColor=vec4(c0,1.);return;}vec3 c=Y(c0),m1=c,m2=c*c;float zm=texture2D(tDepth,vUv).r;vec2 zo=vec2(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec2 o=vec2(x,y)*uPx;vec3 s=Y(texture2D(tCur,vUv+o).rgb);m1+=s;m2+=s*s;float d=texture2D(tDepth,vUv+o).r;if(d<zm){zm=d;zo=o;}}
m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.))*1.25;vec4 v=uIP*vec4((vUv+zo)*2.-1.,min(zm,.999999)*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 w=uCam+uCW*v.xyz;vec4 a=uNVP*vec4(w,1.),b=uPVP*vec4(w,1.);vec2 vel=(a.xy/a.w-b.xy/b.w)*.5;if(D<uNear)vel=vec2(0.);vec2 h=vUv-vel;if(h.x<0.||h.y<0.||h.x>1.||h.y>1.||b.w<=0.){gl_FragColor=vec4(c0,1.);return;}
vec3 H=Y(cat(h));vec3 q=(H-m1)/max(sg,1e-4);float mx=max(abs(q.x),max(abs(q.y),abs(q.z)));if(mx>1.)H=m1+(H-m1)/mx;float k=D<uNear?.8:.91;gl_FragColor=vec4(iY(mix(c,H,k)),1.);}`, { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uNVP: { value: new THREE.Matrix4() }, uPVP: { value: new THREE.Matrix4() }, uCam: U.uCam, uPx: { value: new THREE.Vector2() }, uRst: { value: 1 }, uNear: { value: 34 } });
/* --- Exposicion automatica (1x1) --- */
const matEx = pass(`uniform sampler2D tCol,tPrev;uniform float uK;void main(){float s=0.,w=0.;for(int y=0;y<12;y++)for(int x=0;x<16;x++){vec2 u=(vec2(x,y)+.5)/vec2(16.,12.);float l=dot(min(texture2D(tCol,u).rgb,vec3(6.)),vec3(.25,.6,.15));float k=exp(-dot(u-.5,u-.5)*4.);s+=log(max(l,.0008))*k;w+=k;}float a=exp(s/w);float p=texture2D(tPrev,vec2(.5)).r;gl_FragColor=vec4(p<=0.?a:mix(p,a,uK));}`, { tCol: { value: null }, tPrev: { value: null }, uK: { value: 1 } });

/* --- Desenfoque de movimiento por reproyeccion --- */
const matMB = pass(GL_COMMON + `uniform sampler2D tCol,tDepth;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform float uK,uNear;
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,min(z,.99999)*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 w=uCam+uCW*v.xyz;vec4 q=uPVP*vec4(w,1.);vec2 vel=(vUv-(q.xy/q.w*.5+.5))*uK;if(q.w<=0.)vel=vec2(0.);float l=length(vel);vel*=min(1.,.05/max(l,1e-6));vel*=smoothstep(uNear,uNear*2.2,D);
vec3 c=texture2D(tCol,vUv).rgb;if(l<.0006){gl_FragColor=vec4(c,1.);return;}float j=ign(gl_FragCoord.xy)-.5,wt=1.;for(int i=1;i<=6;i++){for(int s=-1;s<2;s+=2){vec2 o=vUv+vel*float(s)*(float(i)+j)/12.;float dz=texture2D(tDepth,o).r;vec4 e=uIP*vec4(o*2.-1.,dz*2.-1.,1.);float ld=-e.z/e.w;float k=smoothstep(uNear*.8,uNear*1.5,ld)+.0001;c+=min(texture2D(tCol,o).rgb,vec3(24.))*k;wt+=k;}}gl_FragColor=vec4(c/wt,1.);}`, { uSky: U.uSky, uSun: U.uSun, uSunCol: U.uSunCol, uNight: U.uNight, uT: U.uT, tCol: { value: null }, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uPVP: { value: new THREE.Matrix4() }, uCam: U.uCam, uK: { value: 1 }, uNear: { value: 40 } });

/* --- Lente: desenfoque por profundidad para las fotos --- */
const matDof = pass(`uniform sampler2D tCol,tDepth;uniform vec2 uIPz,uPx;uniform float uF,uA,uR;
float zl(vec2 u){return min(uIPz.y/((texture2D(tDepth,u).r*2.-1.)+uIPz.x),9000.);}float coc(float z){return clamp(abs(1./uF-1./z)*uA,0.,1.)*uR;}
void main(){float z=zl(vUv),c0=coc(z);vec3 c=texture2D(tCol,vUv).rgb;float w=1.;float r=.6;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;for(int i=0;i<90;i++){if(r>uR)break;a+=2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*r*uPx;float zs=zl(u),s=coc(zs);if(zs>z)s=min(s,c0*2.);float m=smoothstep(r-.6,r+.6,s);vec3 t=min(texture2D(tCol,u).rgb,vec3(30.));c+=mix(c/w,t,m);w+=1.;r+=uR*uR/(180.*r);}gl_FragColor=vec4(c/w,1.);}`, { tCol: { value: null }, tDepth: { value: null }, uIPz: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uF: { value: 20 }, uA: { value: 1 }, uR: { value: 8 } });
/* --- Bloom emisivo (cadena de mips) --- */
const matBD = pass(`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(60.));}
void main(){vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2));vec3 e=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));vec3 c=s(vec2(0))*.125+a*.125+b*.03125+e*.0625;
if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4)/(1.+l*.05);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
const matBU = pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(t,vUv+o*px).rgb;vec2 q=i<2?vec2(i==0?-1.:1.,0.):vec2(0.,i==2?-1.:1.);c+=texture2D(t,vUv+q*px).rgb*2.;}gl_FragColor=vec4(c/16.*k,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
/* --- Salida: exposicion automatica, ACES, aire caliente, gotas, viñeta, vision bajo G --- */
const matOut = pass(`uniform sampler2D tCol,tBloom,tEx;uniform highp sampler3D uN3;uniform float uExp,uKey,uG,uHurt,uTm,uBl,uAsp,uT,uHeatK,uDrop;uniform vec3 uFl;uniform vec4 uHeat,uFo,uFv;uniform sampler2D tDepth;uniform vec2 uIPz;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec2 drops(vec2 u,float n,float sp){u.x*=uAsp;vec2 g=u*n;g.y+=uT*sp;vec2 i=floor(g),f=fract(g)-.5;vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5);f-=(h.xy-.5)*.6;float r=.06+.16*h.z,l=length(f*vec2(1.,.8));float life=fract(uT*.35+h.x*7.);return f*smoothstep(r,r*.4,l)*smoothstep(1.,.4,life)*step(.45,h.y);}
void main(){vec2 uv=vUv,q=vUv-.5;
if(uHeatK>0.){vec2 a=vec2(uAsp,1.),p=(vUv-uHeat.xy)*a,d=(uHeat.zw-uHeat.xy)*a;float L=dot(d,d);float t=clamp(dot(p,d)/max(L,1e-6),0.,1.);float w=sqrt(L)*(.13+.16*t)+.006;float k=smoothstep(w,0.,length(p-d*t))*smoothstep(0.,.12,t)*(1.-t);vec3 n=texture(uN3,vec3(vUv*vec2(uAsp,1.)*2.6,uT*1.1)).gba;uv+=(n.xy-n.yz)*k*.03*uHeatK;}
if(uDrop>0.){vec2 o=drops(vUv,9.,.12)+drops(vUv+.37,19.,.3)*.6;float zz=uIPz.y/((texture2D(tDepth,vUv).r*2.-1.)+uIPz.x);uv+=o*.28*uDrop*smoothstep(18.,24.,zz);}
vec3 c=texture2D(tCol,uv).rgb;c+=texture2D(tBloom,uv).rgb*uBl;
if(uFl.z>0.){vec2 s=uFl.xy;vec3 g=vec3(0.);for(int i=0;i<4;i++){float f=float(i);vec2 p=mix(s,1.-s,.55+f*.32);float r=.02+.028*mod(f*1.7,2.);float d=length((vUv-p)*vec2(uAsp,1.));g+=vec3(.6+.4*sin(f*2.),.7,.5+.4*cos(f*3.))*smoothstep(r,r*.75,d)*.018;}c+=g*uFl.z;}
float ex=texture2D(tEx,vec2(.5)).r;float e=uExp*clamp(pow(uKey/max(ex*uExp,.001),.5),.6,1.75);
if(uFv.w>.5)e*=uFv.z;c=aces(c*e);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);float r=length(q*vec2(uAsp*.8,1.));c*=1.-smoothstep(.35,1.05,r)*.34;
float g=smoothstep(1.02-uG*1.05,1.32-uG*1.05,r+uG*.35);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),clamp(uG*1.2,0.,1.));c*=1.-g*clamp(uG*1.6,0.,1.);c=mix(c,vec3(.6,.02,.0),uHurt*smoothstep(.25,.8,r)*.75);
if(uFv.w>.5){float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uFo.x);c=clamp((c-.5)*uFo.y+.5,0.,1.);float tl=dot(c,vec3(.299,.587,.114));vec3 co=mix(vec3(-.03,.012,.05),vec3(.045,.012,-.05),smoothstep(.15,.75,tl));vec3 wa=vec3(.055,.018,-.06);c+=uFo.z>0.?co*uFo.z*1.5:wa*-uFo.z;c=mix(vec3(uFo.w)*vec3(1.,.95,.9),vec3(1.),c);c*=1.-uFv.x*smoothstep(.3,1.05,r);vec2 gp=floor(vUv*vec2(uAsp,1.)*900.);c+=(fract(sin(dot(gp,vec2(12.98,78.23)))*43758.5)-.5)*uFv.y*2.;c=clamp(c,0.,1.);}
c+=(fract(sin(dot(gl_FragCoord.xy+uTm,vec2(12.98,78.23)))*43758.5)-.5)*.009;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, { tCol: { value: null }, tBloom: { value: null }, tEx: { value: null }, uN3: U.uN3, uT: U.uT, uExp: { value: 1 }, uKey: { value: .3 }, uG: { value: 0 }, uHurt: { value: 0 }, uTm: { value: 0 }, uBl: { value: .09 }, uAsp: { value: 1.7 }, uFl: { value: V3(0, 0, 0) }, uHeat: { value: new THREE.Vector4() }, uHeatK: { value: 0 }, uFo: { value: new THREE.Vector4(1, 1, 0, 0) }, uFv: { value: new THREE.Vector4(0, 0, 1, 0) }, uDrop: { value: 0 }, tDepth: { value: null }, uIPz: { value: new THREE.Vector2() } });
/* nitidez adaptativa al contraste (compensa el suavizado temporal) */
const matSharp = pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 e=texture2D(t,vUv).rgb,a=texture2D(t,vUv+vec2(0.,px.y)).rgb,b=texture2D(t,vUv-vec2(0.,px.y)).rgb,c=texture2D(t,vUv+vec2(px.x,0.)).rgb,d=texture2D(t,vUv-vec2(px.x,0.)).rgb;vec3 mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec3 w=sqrt(clamp(min(mn,1.-mx)/max(mx,.001),0.,1.))*-k;gl_FragColor=vec4(clamp((e+(a+b+c+d)*w)/(1.+4.*w),0.,1.),1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .17 } });
const matFXAA = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec4 m=texture2D(t,vUv);float a=texture2D(t,vUv+vec2(-1,-1)*px).a,b=texture2D(t,vUv+vec2(1,-1)*px).a,c=texture2D(t,vUv+vec2(-1,1)*px).a,d=texture2D(t,vUv+px).a;float mn=min(m.a,min(min(a,b),min(c,d))),mx=max(m.a,max(max(a,b),max(c,d)));if(mx-mn<max(.03,mx*.1)){gl_FragColor=vec4(m.rgb,1.);return;}
vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d)));float r=max((a+b+c+d)*.03125,.0078);float k=1./(min(abs(dir.x),abs(dir.y))+r);dir=clamp(dir*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,vUv+dir*(1./3.-.5)).rgb+texture2D(t,vUv+dir*(2./3.-.5)).rgb);vec3 B=A*.5+.25*(texture2D(t,vUv-dir*.5).rgb+texture2D(t,vUv+dir*.5).rgb);float l=dot(B,vec3(.299,.587,.114));gl_FragColor=vec4(l<mn||l>mx?A:B,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });

/* --- Particulas simuladas en GPU (estado en texturas flotantes) --- */
const FX = { W: 256, H: 128, i: 0, q: [], on: true };
const PT = { humo: 0, fuego: 1, chispa: 2, estela: 3, llama: 4, agua: 5, vapor: 6, bengala: 7, polvo: 8 };
function initFX() {
  const N = FX.W * FX.H, o = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }; FX.a = new THREE.WebGLMultipleRenderTargets(FX.W, FX.H, 3, o); FX.b = new THREE.WebGLMultipleRenderTargets(FX.W, FX.H, 3, o);
  FX.sim = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { p0: { value: null }, p1: { value: null }, p2: { value: null }, dt: { value: 0 }, uT: U.uT, uN3: U.uN3 }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;precision highp sampler3D;uniform sampler2D p0,p1,p2;uniform sampler3D uN3;uniform float dt,uT;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(p0,c,0),b=texelFetch(p1,c,0),d=texelFetch(p2,c,0);if(d.x>0.&&a.w<d.x){int t=int(d.z+.5);vec3 v=b.xyz;float dr=t==0?1.1:t==1?2.2:t==2?.35:t==3?2.6:t==4?5.:t==5?.7:t==6?3.:t==7?.5:1.4;float by=t==0?7.:t==1?10.:t==2?-22.:t==3?.4:t==5?-16.:t==7?-9.:t==8?2.:0.;float tb=t==0?22.:t==1?26.:t==3?3.:t==8?12.:0.;
v*=exp(-dr*dt);v.y+=by*dt;if(tb>0.){vec3 q=a.xyz/60.+vec3(0.,-uT*.05,d.w);float e=.02;vec4 n0=texture(uN3,q),n1=texture(uN3,q+vec3(e,0,0)),n2=texture(uN3,q+vec3(0,e,0)),n3=texture(uN3,q+vec3(0,0,e));vec3 gx=vec3(n1.g,n2.g,n3.g)-n0.g,gy=vec3(n1.b,n2.b,n3.b)-n0.b;v+=cross(gx,gy)*tb*dt*90.;}
a.xyz+=v*dt;a.w+=dt;if(t==2&&a.y<4.&&v.y<0.){v.y*=-.35;v.xz*=.5;a.y=4.;}b.xyz=v;}o0=a;o1=b;o2=d;}` });
  const cap = 4096; FX.cap = cap; const g = new THREE.BufferGeometry();['position', 's0', 's1', 's2'].forEach((k, i) => { const at = new THREE.BufferAttribute(new Float32Array(cap * (i ? 4 : 3)), i ? 4 : 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); });
  FX.sp = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position;in vec4 s0,s1,s2;out vec4 a,b,c;void main(){a=s0;b=s1;c=s2;gl_PointSize=1.;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;in vec4 a,b,c;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;void main(){o0=a;o1=b;o2=c;}' })); FX.sp.frustumCulled = false; FX.sps = new THREE.Scene(); FX.sps.add(FX.sp);
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = N;
  FX.mat = new THREE.ShaderMaterial({ uniforms: { ...U, p0: { value: null }, p1: { value: null }, p2: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uIPz: { value: new THREE.Vector2() } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: `uniform highp sampler2D p0,p1,p2;varying vec2 vQ;varying vec4 vD;varying float vZ;varying vec3 vWw;
void main(){ivec2 c=ivec2(gl_InstanceID%${FX.W},gl_InstanceID/${FX.W});vec4 a=texelFetch(p0,c,0),d=texelFetch(p2,c,0);if(d.x<=0.||a.w>=d.x){gl_Position=vec4(2.,2.,2.,1.);return;}vec4 b=texelFetch(p1,c,0);float k=a.w/d.x;float t=d.z;vQ=position.xy;vD=vec4(k,t,d.w,a.w);
float gr=t<.5?1.+k*4.5:t<1.5?1.+k*2.2:t<2.5?1.:t<3.5?1.+k*5.:t<4.5?1.+k*1.5:t<5.5?1.+k*2.5:t<6.5?1.+k*2.:t<7.5?1.:1.+k*5.;float s=d.y*gr;vec4 m=modelViewMatrix*vec4(a.xyz,1.);
if(t>1.5&&t<2.5||t>6.5&&t<7.5&&false){vec3 vv=mat3(viewMatrix)*b.xyz;vec2 u=normalize(vv.xy+1e-4);float l=clamp(length(vv)*.022,1.,7.);vec2 q=u*position.y*s*l+vec2(-u.y,u.x)*position.x*s;m.xy+=q;}else{float r=d.w*6.28+(d.w-.5)*a.w*.8;float cr=cos(r),sr=sin(r);m.xy+=mat2(cr,sr,-sr,cr)*position.xy*s;}
vZ=-m.z;vWw=a.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: GL_COMMON + GL_FOG + `uniform highp sampler3D uN3;uniform sampler2D tDepth;uniform vec2 uRes,uIPz;uniform vec3 uCam,uAmb;varying vec2 vQ;varying vec4 vD;varying float vZ;varying vec3 vWw;
void main(){float r=length(vQ);if(r>1.)discard;float k=vD.x,t=vD.y;float z=texture2D(tDepth,gl_FragCoord.xy/uRes).r;float sz=uIPz.y/((z*2.-1.)+uIPz.x);sz=abs(sz);float soft=clamp((sz-vZ)/3.,0.,1.);if(soft<=0.)discard;float near=smoothstep(2.,14.,vZ);
float n=texture(uN3,vec3(vQ*.21+vD.z*7.3,vD.z*3.+vD.w*.06)).g;float b=smoothstep(1.,.25,r+ (n-.5)*1.1);vec3 nrm=vec3(vQ,sqrt(max(0.,1.-r*r)));vec3 ls=mat3(viewMatrix)*uSun;float lt=.55+.45*dot(normalize(nrm),ls);vec3 L=uSunCol*lt*.24+uAmb*1.1;vec3 c=vec3(0.);float a=0.;
if(t<.5){a=b*(1.-k)*.62*smoothstep(0.,.08,k);c=mix(vec3(.035),vec3(.22),k)*L*2.*a;c+=vec3(3.,.9,.15)*smoothstep(.12,0.,k)*b;}
else if(t<1.5){float h=1.-k;float e=smoothstep(k*.9,k*.9+.45,b*(.55+n));a=e*.6*h;c=mix(vec3(4.,.7,.08),vec3(26.,13.,4.),h*h*b)*e*h*h+vec3(.03)*a;}
else if(t<2.5){float f=smoothstep(1.,0.,abs(vQ.x))*smoothstep(1.,.2,abs(vQ.y));c=mix(vec3(6.,1.2,.1),vec3(22.,14.,6.),1.-k)*f*(1.-k);}
else if(t<3.5){a=b*pow(1.-k,1.3)*.38*smoothstep(0.,.03,k);c=vec3(.92)*L*a;}
else if(t<4.5){c=mix(vec3(8.,2.,.3),vec3(22.,14.,7.),1.-k)*b*(1.-k);}
else if(t<5.5){a=b*(1.-k)*.6;c=vec3(.85,.83,.78)*L*a;}
else if(t<6.5){a=b*(1.-k)*.3*smoothstep(0.,.15,k);c=vec3(1.)*L*1.1*a;}
else if(t<7.5){float f=smoothstep(1.,0.,r);c=vec3(30.,18.,8.)*f*f*f*(1.-k*k);}
else{a=b*(1.-k)*.45;c=vec3(.5,.43,.33)*L*a;}
vec3 A=airT(uCam,normalize(vWw-uCam),vZ);c=c*A+skyFog(normalize(vWw-uCam))*(1.-A)*a;float m=soft*near;gl_FragColor=vec4(c*m,a*m);}` });
  FX.me = new THREE.Mesh(q, FX.mat); FX.me.frustumCulled = false; FX.sc = new THREE.Scene(); FX.sc.add(FX.me); FX.live = 0;
}
function emit(t, x, y, z, vx, vy, vz, life, size) { if (FX.mute) return; if (FX.q.length < 4096 * 12) { FX.q.push(x, y, z, vx, vy, vz, life, size, t, Math.random()); recEmit(FX.q, FX.q.length - 10); } }
function stepFX(dt) {
  if (!FX.on) { FX.q.length = 0; return; } const n = Math.min(FX.cap, FX.q.length / 10); if (n) FX.live = 14; FX.live -= dt; if (FX.live < 0 && !n) return; const s = FX.sim.uniforms; s.p0.value = FX.a.texture[0]; s.p1.value = FX.a.texture[1]; s.p2.value = FX.a.texture[2]; s.dt.value = dt; blit(FX.sim, FX.b);
  if (n) { const g = FX.sp.geometry, P = g.attributes.position.array, A = g.attributes.s0.array, B = g.attributes.s1.array, C = g.attributes.s2.array; for (let i = 0; i < n; i++) { const o = i * 10, q = FX.q, id = FX.i; FX.i = (FX.i + 1) % (FX.W * FX.H); P[i * 3] = ((id % FX.W) + .5) / FX.W * 2 - 1; P[i * 3 + 1] = ((id / FX.W | 0) + .5) / FX.H * 2 - 1; A[i * 4] = q[o]; A[i * 4 + 1] = q[o + 1]; A[i * 4 + 2] = q[o + 2]; A[i * 4 + 3] = 0; B[i * 4] = q[o + 3]; B[i * 4 + 1] = q[o + 4]; B[i * 4 + 2] = q[o + 5]; C[i * 4] = q[o + 6]; C[i * 4 + 1] = q[o + 7]; C[i * 4 + 2] = q[o + 8]; C[i * 4 + 3] = q[o + 9]; } FX.q.splice(0, n * 10); for (const k in g.attributes) { g.attributes[k].needsUpdate = true; } g.setDrawRange(0, n); const ac = R3.autoClear; R3.autoClear = false; R3.setRenderTarget(FX.b); R3.render(FX.sps, fsCam); R3.autoClear = ac; }
  const t = FX.a; FX.a = FX.b; FX.b = t;
}

/* --- Reloj, astronomia y clima --- */
const CLK = { mode: 'real', base: 0, p0: 0, rate: 1 }, BA = { lat: -34.6037 * Math.PI / 180, lon: -58.3816 };
const simNow = () => CLK.mode === 'real' ? Date.now() : CLK.base + (performance.now() - CLK.p0) * CLK.rate;
const baDate = ms => new Date(ms - 10800000);                 // Buenos Aires: UTC-3 todo el año
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], d2 = n => String(n).padStart(2, '0');
function clockText() { const d = baDate(simNow()); return { h: `${d2(d.getUTCHours())}:${d2(d.getUTCMinutes())}:${d2(d.getUTCSeconds())}`, f: `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`, k: CLK.mode === 'real' ? 'hora real' : CLK.rate > 1 ? '1 h por minuto' : 'hora ajustada', d }; }
function eqToDir(ra, dec, ms) { const n = ms / 86400000 - 10957.5, lst = ((18.697374558 + 24.06570982441908 * n) * 15 + BA.lon) * Math.PI / 180, H = lst - ra, el = Math.asin(Math.sin(BA.lat) * Math.sin(dec) + Math.cos(BA.lat) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(BA.lat) - Math.sin(BA.lat) * Math.cos(H)); return V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); }
function eclToEq(l, b) { const e = 23.439 * Math.PI / 180; return [Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l))]; }
function sunDir(ms) { const n = ms / 86400000 - 10957.5, r = Math.PI / 180, g = (357.528 + .9856003 * n) * r, l = (280.46 + .9856474 * n) * r + (1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, q = eclToEq(l, 0); return eqToDir(q[0], q[1], ms); }
function moonDir(ms) { const n = ms / 86400000 - 10957.5, r = Math.PI / 180, M = (134.963 + 13.064993 * n) * r, F = (93.272 + 13.22935 * n) * r, D = (297.85 + 12.190749 * n) * r, l = (218.316 + 13.176396 * n) * r + (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + .658 * Math.sin(2 * D)) * r, b = 5.128 * r * Math.sin(F), q = eclToEq(l, b); return eqToDir(q[0], q[1], ms); }
/* fija una hora del dia (el reloj sigue corriendo desde ahi) */
function setClock(v) { const n = Date.now(); CLK.p0 = performance.now(); CLK.rate = 1; if (v === 'real') { CLK.mode = 'real'; } else if (v === 'rapido') { CLK.base = simNow(); CLK.mode = 'rapido'; CLK.rate = 60; } else { const d = baDate(n), day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 10800000; let t = day + 13 * 3600000; const at = (el, rising) => { for (let m = rising ? 180 : 1430; rising ? m < 780 : m > 780; m += rising ? 1 : -1) if (sunDir(day + m * 60000).y > Math.sin(el * Math.PI / 180)) return day + m * 60000; return day + 13 * 3600000; }; if (v === 'amanecer') t = at(8.5, true); else if (v === 'atardecer') t = at(6.5, false); else if (v === 'noche') t = day + 23.5 * 3600000; CLK.mode = v; CLK.base = t; } stepSky(0, true); }
function addHours(h) { const t = simNow(); CLK.p0 = performance.now(); CLK.base = t + h * 3600000; if (CLK.mode === 'real') CLK.mode = 'ajustada'; stepSky(0, true); }
/* clima: nubosidad, lluvia y viento que evolucionan */
const WX = { mode: 'variable', cov: .47, tc: .47, st: 0, ts: 0, wv: 5, wd: 2.2, t: 70 }, WXM = { despejado: [.33, 0, 3], nubes: [.48, 0, 6], cubierto: [.66, 0, 9], tormenta: [.76, 1, 14] };
function setWeather(m, now) { WX.mode = m; const w = WXM[m]; if (w) { WX.tc = w[0]; WX.ts = w[1]; WX.tw = w[2]; } if (now) { WX.cov = WX.tc; WX.st = WX.ts; WX.wv = WX.tw || WX.wv; } }
function stepWeather(dt) { if (WX.mode === 'variable') { WX.t -= dt; if (WX.t <= 0) { WX.t = 150 + Math.random() * 200; const r = Math.random(), w = r < .3 ? WXM.despejado : r < .72 ? WXM.nubes : r < .92 ? WXM.cubierto : WXM.tormenta; WX.tc = w[0]; WX.ts = w[1]; WX.tw = w[2]; if (state === 'fly') say(w[1] ? 'Meteorología: se acerca una tormenta' : w[0] > .6 ? 'Meteorología: se está cubriendo' : w[0] < .4 ? 'Meteorología: se despeja' : 'Meteorología: nubes dispersas', 4); } } WX.tw = WX.tw || 5; const k = dt / 28; WX.cov += clamp(WX.tc - WX.cov, -k * .35, k * .35); WX.st += clamp(WX.ts - WX.st, -k, k); WX.wv += clamp(WX.tw - WX.wv, -k * 9, k * 9); WX.wd += Math.sin(T * .013) * dt * .004; }
/* irradiancia media del cielo por integracion gruesa en CPU */
function skyAmb(L, mie, st, nt) { const Re = 6360e3, Ra = 6440e3, bR = [5.802e-6, 13.558e-6, 33.1e-6], A = [0, 0, 0]; let W = 0; const o = Re + 300, light = (px, py, pz) => { const b = px * L.x + py * L.y + pz * L.z, r2 = px * px + py * py + pz * pz; const g = b * b - r2 + Re * Re; if (b < 0 && g > 0) return null; const t = -b + Math.sqrt(b * b - r2 + Ra * Ra), od = [0, 0]; for (let i = 0; i < 5; i++) { const s = t / 5, q = s * (i + .5), h = Math.max(0, Math.hypot(px + L.x * q, py + L.y * q, pz + L.z * q) - Re); od[0] += Math.exp(-h / 8e3) * s; od[1] += Math.exp(-h / 1200) * s; } return bR.map((v, k) => Math.exp(-(v * od[0] + mie * 1.1 * od[1]))); }; for (const el of [.12, .4, .8, 1.25]) for (let a = 0; a < 6; a++) { const az = a * 1.047 + el, d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], b = o * d[1], t1_ = -b + Math.sqrt(b * b - o * o + Ra * Ra), mu = d[0] * L.x + d[1] * L.y + d[2] * L.z, pR = .0597 * (1 + mu * mu), pM = .1194 * ((1 - .6) * (1 + mu * mu)) / (2.6 * Math.pow(Math.max(.05, 1.6 - 1.56 * mu), 1.5)); let oR = 0, oM = 0, tp = 0; const c = [0, 0, 0]; for (let i = 0; i < 12; i++) { const f = (i + 1) / 12, t = t1_ * f * f, s = t - tp, m = tp + s / 2; tp = t; const px = d[0] * m, py = o + d[1] * m, pz = d[2] * m, h = Math.max(0, Math.hypot(px, py, pz) - Re), dR = Math.exp(-h / 8e3), dM = Math.exp(-h / 1200); oR += dR * s; oM += dM * s; const l = light(px, py, pz); if (!l) continue; for (let k = 0; k < 3; k++) { const Tr = Math.exp(-(bR[k] * oR + mie * 1.1 * oM)); c[k] += Tr * l[k] * s * (dR * bR[k] * (pR + .055) + dM * mie * (pM + .055)); } } const w = Math.sin(el) * Math.cos(el); for (let k = 0; k < 3; k++) A[k] += 20 * c[k] * w; W += w; } let r = A.map(v => v / W); const l = r[0] * .25 + r[1] * .5 + r[2] * .25; r = r.map((v, k) => lerp(v, [.86, .95, 1.06][k] * (l * .35 + .32 * (1 - nt)) * .82, st * .88)); return r.map((v, k) => v * (1 - nt * .985) + [.017, .019, .029][k] * nt); }
const envScene = new THREE.Scene(); let pmrem, envRT; const SKY = { sun: V3(0, 0, 0), st: -1, cov: -1, bk: V3(0, 0, 0), t: 0, el: 40 };
function stepSky(dt, force) {
  const ms = simNow(), s = sunDir(ms), mo = moonDir(ms), el = Math.asin(s.y) / Math.PI * 180; SKY.t += dt; const st = WX.st; if (!force && (SKY.t < .25 || (s.angleTo(SKY.sun) < .0021 && Math.abs(st - SKY.st) < .02 && Math.abs(WX.cov - SKY.cov) < .012))) return; SKY.t = 0; SKY.sun.copy(s); SKY.st = st; SKY.cov = WX.cov; SKY.el = el; SKY.moonUp = mo.y;
  const nt = 1 - sstep(-10.5, -2.5, el), mie = tab([[-6, 6.5e-6], [6, 6e-6], [12, 4.2e-6], [90, 4e-6]], el); U.uSunT.value.copy(s); U.uMoon.value.copy(mo); U.uNight.value = nt; U.uStorm.value = st; U.uWet.value = sstep(.25, .9, st); matSky.uniforms.uMie.value = mie; blit(matSky, G.sky); U.uSky.value = G.sky.texture;
  { const a = ((18.697374558 + 24.06570982441908 * (ms / 86400000 - 10957.5)) * 15 + BA.lon) * Math.PI / 180, ax = V3(0, Math.sin(BA.lat), -Math.cos(BA.lat)); U.uStar.value.setFromMatrix4(_m.makeRotationAxis(ax, a % 6.283185)); }
  /* fuente de luz principal: sol, luna o resplandor */ const sunK = sstep(-1.4, .8, el) * lerp(1, .16, st) * (1 - .5 * sstep(.6, .75, WX.cov) * (1 - st)), sl = s.clone(); sl.y = Math.max(sl.y, .03); sl.normalize(); const Tr = sunTrans(sl, mie); U.uSunRaw.value.set(Tr[0], Tr[1], Tr[2]).multiplyScalar(20 * sstep(-1.4, .4, el)); const L = U.uSun.value, C = U.uSunCol.value, ph = .5 - .5 * mo.dot(s); G.lightSun = el > -1.5; if (G.lightSun) { L.copy(sl); C.set(Tr[0], Tr[1], Tr[2]).multiplyScalar(20 * sunK); } else { const k = sstep(-1.5, -7, el) || 1 - sstep(-7, -1.5, el); if (mo.y > .06) { L.copy(mo); C.set(.12, .144, .208).multiplyScalar(k * (.12 + .88 * ph * ph) * sstep(.06, .3, mo.y) * lerp(1, .15, st) + .004); } else { L.set(.25, .93, .2).normalize(); C.set(.012, .014, .02).multiplyScalar(k); } }
  G.sun.color.setRGB(C.x, C.y, C.z); G.sun.intensity = 1; const A = skyAmb(s, mie, st, nt); U.uAmb.value.set(A[0], A[1], A[2]);
  if (!envScene.children.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL_COMMON + 'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(min(skyAt(n),vec3(30.)),1.);}' })); envScene.add(m); } const old = envRT; envRT = pmrem.fromScene(envScene, 0, 1, 100); scene.environment = envRT.texture; if (old) old.dispose();
  matOut.uniforms.uExp.value = tab([[-14, 2.7], [-8, 2.4], [-3, 1.9], [0, 1.35], [6.5, 1], [9.5, .76], [25, .58], [58, .5], [85, .48]], el) * lerp(1, 2.1, st * (1 - nt)); matOut.uniforms.uKey.value = lerp(tab([[-14, .055], [-7, .09], [-2, .2], [3, .28], [9.5, .34], [60, .34]], el), .22, st * (1 - nt)); U.uFogD.value = lerp(tab([[-5, 1.1], [6, 1.15], [12, .95], [90, .95]], el), 2.1, st) * (1 + .5 * sstep(.55, .7, WX.cov) * (1 - st)); U.uCover.value = WX.cov;
  const wantB = G.lightSun && el > 1.5 && st < .5 && WX.cov < .72; if (force || L.angleTo(SKY.bk) > .007 || SKY.wb !== wantB) { SKY.bk.copy(L); SKY.wb = wantB; bakeShadows(wantB); } if (force) { G.rst = 1; G.exRst = 1; }
}
function bakeShadows(on) { R3.setRenderTarget(G.bake); R3.setClearColor(0, 1); R3.clear(); if (on) { if (!G.bkSc) { G.bkSc = new THREE.Scene(); for (const b of G.bld) { const g = new THREE.InstancedBufferGeometry(); g.index = b.me.geometry.index; for (const k in b.me.geometry.attributes) g.setAttribute(k, b.me.geometry.attributes[k]); g.instanceCount = b.c.n; const m = new THREE.Mesh(g, G.bakeMat); m.frustumCulled = false; G.bkSc.add(m); } } R3.render(G.bkSc, fsCam); } R3.setRenderTarget(null); U.uBake.value = G.bake.texture; }

/* --- Calidad y objetivos de render --- */
const QUAL = {
  baja: { s: .7, cl: 3, st: 26, sh: 1024, far: 3000, prism: 240, mb: 0, tree: 650, tsh: 0, ao: 0, shf: 0, ssr: 0, card: 60, det: .4 }, media: { s: .85, cl: 2.5, st: 36, sh: 2048, far: 4200, prism: 650, mb: 1, tree: 1200, tsh: 400, ao: 1, shf: 1, ssr: 0, card: 220, det: .7 },
  alta: { s: 1, cl: 2, st: 54, sh: 3072, far: 6000, prism: 2000, mb: 1, tree: 2400, tsh: 700, ao: 1, shf: 1, ssr: 1, card: 480, det: 1.1 }, ultra: { s: 1, cl: 1.5, st: 88, sh: 4096, far: 10000, prism: 4200, mb: 1, tree: 3600, tsh: 900, ao: 1, shf: 1, ssr: 1, card: 900, det: 1.9 } };
let Q = QUAL.alta, dynS = 1; const RT = { b: [] };
function resize() {
  const w0 = innerWidth, h0 = innerHeight, pr = SNAP || Math.min(devicePixelRatio || 1, 1.5); R3.setPixelRatio(1); R3.setSize(Math.round(w0 * pr), Math.round(h0 * pr), false); const qs = SNAP ? 1 : Q.s * dynS, w = Math.max(64, Math.round(w0 * pr * qs)), h = Math.max(64, Math.round(h0 * pr * qs)); camera.aspect = w0 / h0; camera.updateProjectionMatrix(); if (RT.w === w && RT.h === h && RT.q === Q) return; RT.w = w; RT.h = h; RT.q = Q;
  ['sc', 'hdr', 'mb', 'ldr', 'c0', 'h0', 'h1', 'ao', 'shf', 't0', 't1'].forEach(k => RT[k] && RT[k].dispose()); RT.b.forEach(r => r.dispose());
  const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.format = THREE.DepthFormat; dt.minFilter = dt.magFilter = THREE.NearestFilter; RT.sc = new THREE.WebGLRenderTarget(w, h, { ...HF, depthBuffer: true, depthTexture: dt }); RT.hdr = new THREE.WebGLRenderTarget(w, h, HF); RT.mb = new THREE.WebGLRenderTarget(w, h, HF); RT.ldr = new THREE.WebGLRenderTarget(w, h, { ...HF, type: THREE.UnsignedByteType });
  RT.t0 = new THREE.WebGLRenderTarget(w, h, HF); RT.t1 = new THREE.WebGLRenderTarget(w, h, HF); RT.ao = new THREE.WebGLRenderTarget(Math.max(32, w >> 1), Math.max(32, h >> 1), { ...HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); RT.shf = new THREE.WebGLRenderTarget(Math.max(24, w >> 2), Math.max(24, h >> 2), HF); G.trst = 1;
  const cw = Math.max(32, Math.round(w / Q.cl)), ch = Math.max(32, Math.round(h / Q.cl)); RT.c0 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.h0 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.h1 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.b = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { RT.b.push(new THREE.WebGLRenderTarget(a, b, HF)); a >>= 1; b >>= 1; } G.rst = 1;
  if (G.sun && G.sun.shadow.mapSize.x !== Q.sh) { G.sun.shadow.mapSize.set(Q.sh, Q.sh); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } }
}
const _m = new THREE.Matrix4(), _pvp = new THREE.Matrix4(), _pj = new THREE.Matrix4(); let havePrev = false, frameN = 0;
const OPT = { mb: true, bloom: true, clouds: true }; const HAL = (() => { const f = (i, b) => { let r = 0, k = 1; while (i > 0) { k /= b; r += k * (i % b); i = i / b | 0; } return r - .5; }; return Array.from({ length: 16 }, (_, i) => [f(i + 1, 2), f(i + 1, 3)]); })();
const CELLS = [];                                  // objetos repartidos en celdas: {me, cx, cz, r, lo, hi}
function lod() {
  const px = camera.position.x, pz = camera.position.z, py = camera.position.y, far = Q.far; for (const b of G.bld) { const d = Math.max(0, Math.hypot(b.cx - px, b.cz - pz) - CH * .7), sim = d > Q.prism && b.pr; b.me.visible = d < far * 1.8; const n = sim ? b.c.tall * (d > far ? .6 : 1) : b.c.n; b.me.geometry.instanceCount = Math.max(1, n | 0); if (b.pr) b.pr.visible = sim && d < far * 2.4; const cs = Math.hypot(b.cx - U.uShC.value.x, b.cz - U.uShC.value.z) < 1400; b.me.castShadow = cs; if (b.pr) b.pr.castShadow = cs; }
  for (const t of G.tree) { const d = Math.max(0, Math.hypot(t.cx - px, t.cz - pz, Math.max(0, py - 40)) - 150), near = d < Q.card; t.cd.visible = near; t.me.visible = !near && d < Q.tree; t.me.geometry.instanceCount = Math.max(1, t.n * clamp(1.35 - d / Q.tree, .15, 1) | 0); t.me.castShadow = t.cd.castShadow = d < Q.tsh; }
  for (const c of CELLS) { const d = Math.max(0, Math.hypot(c.cx - px, c.cz - pz, py) - c.r) / Q.det; c.me.visible = d >= c.lo && d < c.hi; }
}
function renderFrame(dt, nearMask) {
  frameN++; U.uFrm.value = frameN % 64; camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); G.water.material.uniforms.uCc.value.set(Math.round(camera.position.x), 0, Math.round(camera.position.z)); lod();
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!havePrev) { _pvp.copy(_m); havePrev = true; G.trst = 1; }
  /* desplazamiento subpixel para el antialiasing temporal */ _pj.copy(camera.projectionMatrix); const J = HAL[frameN % 16]; camera.projectionMatrix.elements[8] += J[0] * 2 / RT.w; camera.projectionMatrix.elements[9] += J[1] * 2 / RT.h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const c = matCloud.uniforms, E4 = camera.projectionMatrix.elements; c.uIP.value.copy(camera.projectionMatrixInverse); c.uCW.value.setFromMatrix4(camera.matrixWorld); G.sun.shadow.radius = frameN % 64; if (G.pre) G.pre();
  R3.setRenderTarget(RT.sc); R3.setClearColor(0, 0); R3.clear(); R3.render(scene, camera); const D = RT.sc.depthTexture; let cloudTex = G.blankCloud;
  if (OPT.clouds) { c.tDepth.value = D; c.uFr.value = frameN % 64; c.uSt.value = Q.st; blit(matCloud, RT.c0); const r = matCRes.uniforms; r.tCur.value = RT.c0.texture; r.tHist.value = RT.h0.texture; r.uPVP.value.copy(_pvp); r.uPx.value.set(1 / RT.c0.width, 1 / RT.c0.height); r.uRst.value = G.rst; blit(matCRes, RT.h1); const t = RT.h0; RT.h0 = RT.h1; RT.h1 = t; cloudTex = RT.h0.texture; G.rst = 0; }
  if (Q.ao) { const a = matAO.uniforms; a.tDepth.value = D; a.uPx.value.set(1 / RT.w, 1 / RT.h); a.uPr.value.set(E4[0] * .5, E4[5] * .5); blit(matAO, RT.ao); }
  const shafts = Q.shf && OPT.clouds && U.uNight.value < .3; if (shafts) { matShaft.uniforms.tDepth.value = D; blit(matShaft, RT.shf); }
  const k = matComp.uniforms; U.uCloudOn.value = OPT.clouds ? 1 : 0; k.tCol.value = RT.sc.texture; k.tDepth.value = D; k.tCloud.value = cloudTex; k.tAO.value = RT.ao.texture; k.uAPx.value.set(1 / RT.ao.width, 1 / RT.ao.height); k.tShaft.value = RT.shf.texture; k.uAOon.value = Q.ao; k.uShOn.value = shafts ? 1 : 0; k.uSSR.value = Q.ssr; k.uPV.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); k.uIPz.value.set(E4[10], E4[14]); blit(matComp, RT.hdr);
  if ((FX.on && FX.live > 0) || G.rain?.visible) { const u = FX.mat.uniforms; if (FX.a) { u.p0.value = FX.a.texture[0]; u.p1.value = FX.a.texture[1]; u.p2.value = FX.a.texture[2]; } u.tDepth.value = D; u.uRes.value.set(RT.w, RT.h); u.uIPz.value.set(E4[10], E4[14]); const ac = R3.autoClear; R3.autoClear = false; R3.setRenderTarget(RT.hdr); R3.render(FX.sc, camera); R3.autoClear = ac; }
  { const t = matTAA.uniforms; t.tCur.value = RT.hdr.texture; t.tHist.value = RT.t0.texture; t.tDepth.value = D; t.uNVP.value.copy(_m); t.uPVP.value.copy(_pvp); t.uPx.value.set(1 / RT.w, 1 / RT.h); t.uRst.value = G.trst; t.uNear.value = nearMask * 1.15; blit(matTAA, RT.t1); const q = RT.t0; RT.t0 = RT.t1; RT.t1 = q; G.trst = 0; }
  { matEx.uniforms.tCol.value = RT.t0.texture; matEx.uniforms.tPrev.value = G.ex0.texture; matEx.uniforms.uK.value = G.exRst ? 1 : 1 - Math.exp(-dt * 1.3); G.exRst = 0; blit(matEx, G.ex1); const q = G.ex0; G.ex0 = G.ex1; G.ex1 = q; }
  let src = RT.t0; if (FO.dof > .005) { const m = matDof.uniforms; m.tCol.value = src.texture; m.tDepth.value = D; m.uIPz.value.set(E4[10], E4[14]); m.uPx.value.set(1 / RT.w, 1 / RT.h); m.uF.value = Math.max(3, camera.position.distanceTo(FO.tg)); m.uA.value = m.uF.value * (.35 + FO.dof * 1.1); m.uR.value = Math.max(1.5, RT.h * .022 * FO.dof); blit(matDof, RT.mb); src = RT.mb; } else if (OPT.mb && Q.mb) { const m = matMB.uniforms; m.tCol.value = src.texture; m.tDepth.value = D; m.uPVP.value.copy(_pvp); m.uK.value = clamp(.55 * (1 / 60) / Math.max(dt, .004), .15, .9) * 1.15; m.uNear.value = nearMask; blit(matMB, RT.mb); src = RT.mb; }
  if (OPT.bloom) { let s = src.texture, w = src.width, h = src.height; RT.b.forEach((r, i) => { matBD.uniforms.t.value = s; matBD.uniforms.px.value.set(1 / w, 1 / h); matBD.uniforms.th.value = i ? 0 : .95 / matOut.uniforms.uExp.value; blit(matBD, r); s = r.texture; w = r.width; h = r.height; }); const ac = R3.autoClear; R3.autoClear = false; for (let i = RT.b.length - 1; i > 0; i--) { matBU.uniforms.t.value = RT.b[i].texture; matBU.uniforms.px.value.set(1 / RT.b[i].width, 1 / RT.b[i].height); matBU.uniforms.k.value = .9; blit(matBU, RT.b[i - 1]); } R3.autoClear = ac; }
  camera.projectionMatrix.copy(_pj); camera.projectionMatrixInverse.copy(_pj).invert();
  const o = matOut.uniforms; o.tCol.value = src.texture; o.tBloom.value = RT.b[0].texture; o.tEx.value = G.ex0.texture; o.tDepth.value = D; o.uIPz.value.copy(k.uIPz.value); o.uBl.value = OPT.bloom ? .12 : 0; o.uTm.value = frameN % 97; o.uAsp.value = RT.w / RT.h;
  { const p = _v0.copy(U.uSun.value).multiplyScalar(5000).add(camera.position).project(camera); const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && G.lightSun && U.uStorm.value < .3; G.fl = damp(G.fl || 0, vis && !G.sunOcc ? 1 : 0, 6, dt); o.uFl.value.set(p.x * .5 + .5, p.y * .5 + .5, p.z < 1 ? G.fl : 0); }
  blit(matOut, RT.ldr); matSharp.uniforms.t.value = RT.ldr.texture; matSharp.uniforms.px.value.set(1 / RT.w, 1 / RT.h); blit(matSharp, null); _pvp.copy(_m);
}
const _v0 = V3(0, 0, 0);
function initGfx(canvas) {
  R3 = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); if (!R3.capabilities.isWebGL2) throw new Error('webgl2'); R3.toneMapping = THREE.NoToneMapping; R3.outputColorSpace = THREE.LinearSRGBColorSpace; R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.info.autoReset = false;
  const gl = R3.getContext(); if (!gl.getExtension('EXT_color_buffer_float')) FX.on = false; gl.getExtension('OES_texture_float_linear');
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1.7, 1.5, 26000); G.sky = skyRT(); G.bake = new THREE.WebGLRenderTarget(4096, 4096, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); pmrem = new THREE.PMREMGenerator(R3);
  G.sun = new THREE.DirectionalLight(0xffffff, 1); G.sun.castShadow = true; G.sun.shadow.mapSize.set(Q.sh, Q.sh); G.sun.shadow.camera.near = 10; G.sun.shadow.camera.far = 6000; G.sun.shadow.bias = -.0004; G.sun.shadow.normalBias = .9; scene.add(G.sun, G.sun.target);
  G.sun2 = new THREE.DirectionalLight(0xffffff, 1); G.sun2.castShadow = true; G.sun2.shadow.mapSize.set(1536, 1536); { const c = G.sun2.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 10; c.far = 1400; } G.sun2.shadow.bias = -.0004; G.sun2.shadow.normalBias = .05; scene.add(G.sun2, G.sun2.target); const e1 = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }; G.ex0 = new THREE.WebGLRenderTarget(1, 1, e1); G.ex1 = new THREE.WebGLRenderTarget(1, 1, e1);
  G.blankCloud = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); G.blankCloud.needsUpdate = true;
}
/* la cascada lejana sigue a la ciudad delante del avion; la cercana envuelve al avion */
function aimOne(li, cx, cy, cz, ext, dist) { const s = U.uSun.value, L = li.shadow.camera, tex = 2 * ext / li.shadow.mapSize.x; if (L.right !== ext) { L.left = L.bottom = -ext; L.right = L.top = ext; L.updateProjectionMatrix(); } _r.crossVectors(_up, s).normalize(); _u.crossVectors(s, _r); let a = cx * _r.x + cy * _r.y + cz * _r.z, b = cx * _u.x + cy * _u.y + cz * _u.z, c = cx * s.x + cy * s.y + cz * s.z; a = Math.round(a / tex) * tex; b = Math.round(b / tex) * tex; const t = li.target.position; t.set(_r.x * a + _u.x * b + s.x * c, _r.y * a + _u.y * b + s.y * c, _r.z * a + _u.z * b + s.z * c); li.position.copy(t).addScaledVector(s, dist); }
function aimShadow(px, py, pz, fx, fz) { aimOne(G.sun, px + fx * 380, 20, pz + fz * 380, 640, 3000); aimOne(G.sun2, px, py, pz, 34, 700); U.uShC.value.set(G.sun.target.position.x, 0, G.sun.target.position.z); }
const _r = V3(), _up = V3(0, 1, 0);
