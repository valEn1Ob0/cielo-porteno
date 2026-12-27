/* ===== Graficos: atmosfera, nubes, agua, PBR, particulas y posproceso ===== */
const G = {}; const U = {                                  // uniforms compartidos
  uT: { value: 0 }, uSun: { value: V3(0, 1, 0) }, uSunCol: { value: V3(1, 1, 1) }, uNight: { value: 0 }, uSky: { value: null }, uSdf: { value: null }, uBake: { value: null }, uN3: { value: null }, uCam: { value: V3(0, 0, 0) },
  uAmb: { value: V3(.1, .1, .1) }, uShC: { value: V3(0, 0, 0) }, uCover: { value: .5 }, uWind: { value: new THREE.Vector2() }, uFogD: { value: 1 }, uTn: { value: null }, uCloudOn: { value: 1 }, uEnvK: { value: 1.5 }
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

/* --- Cielo: dispersion Rayleigh + Mie + ozono por integracion numerica --- */
const skyRT = () => { const r = new THREE.WebGLRenderTarget(256, 256, HF); r.texture.wrapS = THREE.RepeatWrapping; return r; };
const matSky = pass(`
#define PI 3.14159265
uniform vec3 uSun;uniform float uNight,uMie;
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
if(low){vec3 gr=c*.5;c=mix(c,gr*vec3(.75,.72,.65),smoothstep(0.,-.25,e));}
gl_FragColor=vec4(max(c,0.),1.);}`, { uSun: U.uSun, uNight: U.uNight, uMie: { value: 6e-6 } });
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
  if (s === 0) { const k = 62 + a * 26 + c * 22 + b * 8, cr = Math.abs(fbm(u * 6 + 9, v * 6, 6, 4) - .5) < .008; return [k, k, k + 3, .4 + c * .35 - (cr ? .4 : 0), .86]; }                       // asfalto
  if (s === 1) { const k = .7 + a * .5; return [(74 + b * 40) * k, (96 + b * 38 + c * 16) * k, (40 + b * 14) * k, b * .8 + c * .3, .95]; }                                             // pasto
  if (s === 2) { const f = (u * 12) % 1, g = (v * 12) % 1, m = f < .05 || g < .05, t = hash2(Math.floor(u * 12), Math.floor(v * 12)), k = m ? 110 : 168 + t * 26 + a * 20 - c * 10; return [k, k * .955, k * .87, m ? .2 : .5 + c * .08, .8]; } // vereda
  if (s === 3) { const k = .65 + a * .5; return [(146 + c * 30) * k, (128 + c * 26) * k, (102 + c * 22) * k, b * .7 + c * .3, .95]; }                                                    // tierra / balasto
  const t = hash2(Math.floor(u * 10), Math.floor(v * 10)), q = t < .3 ? [150, 92, 70] : t < .62 ? [172, 176, 178] : [140, 136, 128], e = (u * 10) % 1 < .06 || (v * 10) % 1 < .06, k = (.8 + a * .35) * (e ? .7 : 1); return [q[0] * k, q[1] * k, q[2] * k, .4 + t * .5, .8];          // azoteas
}

/* inyeccion comun: sombra horneada lejana sobre luz directa */
const GL_BAKE = `uniform sampler2D uBake;uniform vec3 uShC;uniform float uNight;varying vec3 vWp;float bakeSh(){float s=texture2D(uBake,vWp.xz/16384.+.5).r;return 1.-s*.85*smoothstep(520.,760.,distance(vWp.xz,uShC.xz));}`;
function patch(mat, key, vsHead, vsRep, fsHead, fsRep) {
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U, mat.userData.u || {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vsHead); for (const k in vsRep) s.vertexShader = s.vertexShader.replace(`#include <${k}>`, vsRep[k]); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + fsHead); for (const k in fsRep) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, fsRep[k]); };
  mat.customProgramCacheKey = () => key; return mat;
}
const GL_LIT = `#include <lights_fragment_end>\nfloat bk=bakeSh();reflectedLight.directDiffuse*=bk;reflectedLight.directSpecular*=bk;`;

/* --- Suelo --- */
function makeGround(ga, gn) {
  const seg = 320, L = 30000, g = new THREE.PlaneGeometry(L, L, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, landH(p.getX(i), p.getZ(i)));
  const m = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60, roughness: .9 }); m.userData.u = { uGa: { value: ga }, uGn: { value: gn }, uCap: { value: G.capTex } };
  patch(m, 'ground', 'varying vec3 vWp;', { begin_vertex: 'vec3 transformed=position;vWp=position;' }, GL_BAKE + `uniform sampler2D uSdf,uCap;uniform highp sampler2DArray uGa,uGn;float gR;vec3 gN;`, {
    map_fragment: `vec2 suv=vWp.xz/16384.+.5;float sd=texture2D(uSdf,suv).r;if(sd<-1.5)discard;vec2 q=vWp.xz;float cap=texture2D(uCap,suv).r;
vec4 as=texture(uGa,vec3(q/14.,0.));vec4 nn=texture(uGn,vec3(q/14.,0.));vec3 far=texture(uGa,vec3(q/190.,0.)).rgb;vec3 c=as.rgb*(.8+far*5.)*.95;
float far2=(1.-cap);/* mas alla de las manzanas modeladas: trama urbana pintada */
vec2 gq=mat2(.86,-.51,.51,.86)*q;vec2 cell=gq/vec2(60.,66.),cf=abs(fract(cell)-.5);float blk=smoothstep(.455,.44,max(cf.x,cf.y));float hh=fract(sin(dot(floor(cell),vec2(12.98,78.2)))*43758.5);
vec3 roofs=mix(texture(uGa,vec3(gq/42.,4.)).rgb,texture(uGa,vec3(gq/30.,1.)).rgb,hh<.12?1.:smoothstep(.3,.12,max(cf.x,cf.y))*.6);c=mix(c,mix(c*1.1,roofs,blk),far2);
float shore=smoothstep(6.,3.5,sd)*cap;c=mix(c,texture(uGa,vec3(q/9.,2.)).rgb*.85,shore);nn=mix(nn,texture(uGn,vec3(q/9.,2.)),shore);
diffuseColor.rgb=c;gR=nn.b;gN=vec3(nn.xy*2.-1.,1.);`,
    roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.3,1.);', normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.6);', lights_fragment_end: GL_LIT, aomap_fragment: 'reflectedLight.indirectDiffuse*=mix(1.5,1.05,cap);totalEmissiveRadiance+=vec3(1.,.5,.17)*uNight*mix(.035,.075,cap);'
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
  patch(m, 'blocks', 'attribute vec3 aE;varying vec3 vWp;varying vec3 vE;', { begin_vertex: 'vec3 transformed=position;vWp=position;vE=aE;' }, GL_BAKE + 'uniform highp sampler2DArray uGa,uGn;varying vec3 vE;float gR;vec3 gN;', {
    map_fragment: `vec2 q=vWp.xz;float ty=floor(vE.y+.5);float w=fwidth(vE.x)+.02;float inn=smoothstep(2.3-w,2.3+w,vE.x);float seed=fract(sin(floor(vE.z)*.137)*4375.5);
vec4 A,N;vec3 gc=texture(uGa,vec3(q/11.,1.)).rgb;gc=mix(gc,vec3(dot(gc,vec3(.4,.5,.1))),.3)*(.45+dot(texture(uGa,vec3(q/310.,1.)).rgb,vec3(3.2)));gc=mix(gc,gc*vec3(1.25,1.08,.85),smoothstep(.09,.2,texture(uGa,vec3(q/230.,3.)).g)*.3);
vec4 sw=texture(uGa,vec3(q/9.,2.)),sn=texture(uGn,vec3(q/9.,2.));
if(ty<.5){vec3 ro=texture(uGa,vec3(q/26.,4.)).rgb;float gg=smoothstep(.45,.6,texture(uGa,vec3(q/70.+seed,3.)).r*3.2);A.rgb=mix(ro*.9,gc,gg*.55);N=texture(uGn,vec3(q/26.,4.));}
else if(ty<1.5||ty>3.5){A.rgb=gc;N=texture(uGn,vec3(q/11.,1.));if(ty>5.5){A.rgb=mix(gc,sw.rgb*.9,.55);}if(ty>3.5&&ty<4.5)inn=smoothstep(.5,.9,vE.x);if(ty>4.5&&ty<5.5)A.rgb*=vec3(1.12,1.05,.95);}
else if(ty<2.5){float k=smoothstep(.1,.24,texture(uGa,vec3(q/260.,3.)).g);A.rgb=mix(texture(uGa,vec3(q/18.,3.)).rgb,gc,k);N=texture(uGn,vec3(q/18.,3.));}
else {A.rgb=texture(uGa,vec3(q/12.,3.)).rgb*vec3(.9,.8,.75);N=texture(uGn,vec3(q/12.,3.));}
diffuseColor.rgb=mix(sw.rgb*.92,A.rgb,inn);N=mix(sn,N,inn);gR=N.b;gN=vec3(N.xy*2.-1.,1.);`,
    roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.4,1.);', normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.7);', lights_fragment_end: GL_LIT, aomap_fragment: 'if(vE.y<.5||vE.y>2.5&&vE.y<3.5)reflectedLight.indirectDiffuse*=.68;reflectedLight.indirectDiffuse*=1.5;if(vE.y<.5)totalEmissiveRadiance+=vec3(1.,.5,.17)*uNight*.05*smoothstep(5.,0.,vE.x);'
  }); const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.frustumCulled = false; scene.add(me); G.blocks = me;
}
/* --- Edificios instanciados --- */
const BVS = `attribute vec4 iP,iD,iC;`, BPOS = `float ca=cos(iP.w),sa=sin(iP.w);vec3 lp=position*vec3(iD.x,iD.y,iD.z);vec3 transformed=vec3(lp.x*ca-lp.z*sa,lp.y,lp.x*sa+lp.z*ca)+iP.xyz;`;
function boxGeo() { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const idx = Array.from(g.index.array); idx.splice(18, 6); const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); h.setIndex(idx); return h; }
function makeBuildings(fa, fn, ga) {
  const base = boxGeo(), m = new THREE.MeshStandardMaterial({ roughness: .8 }); m.userData.u = { uFa: { value: fa }, uFn: { value: fn }, uGa: { value: ga } }; G.bld = [];
  patch(m, 'bld', BVS + `varying vec3 vWp,vT;varying vec2 vF;varying vec4 vC;varying vec3 vR;`, {
    beginnormal_vertex: `float cb=cos(iP.w),sb=sin(iP.w);vec3 objectNormal=vec3(normal.x*cb-normal.z*sb,normal.y,normal.x*sb+normal.z*cb);`,
    begin_vertex: BPOS + `vWp=transformed;vC=iC;vR=vec3(step(.5,normal.y),iD.w,iD.y);vec3 tl=abs(normal.x)>.5?vec3(0.,0.,-normal.x):vec3(normal.z,0.,0.);vT=vec3(tl.x*ca-tl.z*sa,0.,tl.x*sa+tl.z*ca);vF=normal.y>.5?lp.xz:vec2(dot(lp,tl)+iD.w*64.,lp.y);`
  }, GL_BAKE + `uniform highp sampler2DArray uFa,uFn,uGa;varying vec3 vT,vR;varying vec2 vF;varying vec4 vC;float gR,gW;vec3 gN;vec3 gE;`, {
    map_fragment: `float st=floor(vC.a*255.+.5);vec3 tint=pow(vC.rgb,vec3(2.2));gE=vec3(0.);
if(vR.x>.5){vec3 rc=texture(uGa,vec3(vF/9.+vR.y*7.,2.)).rgb;float k=fract(vR.y*37.);diffuseColor.rgb=st>5.5&&st<6.5?tint*.9:st>6.5?vec3(.3,.29,.28)*(.6+rc):k<.26?rc*vec3(.95,.52,.36):k<.6?rc*vec3(.78,.8,.82):rc*vec3(.62,.6,.56);gR=k>=.26&&k<.45?.42:.88;gN=vec3(0.);gW=0.;}
else{vec3 uvw=vec3(vF/vec2(8.,6.),st);vec4 A=texture(uFa,uvw),N=texture(uFn,uvw);gW=N.a;diffuseColor.rgb=mix(A.rgb*tint*1.12,st>1.5&&st<2.5?tint*(.34+.3*vR.y):A.rgb,gW);gR=mix(N.b,.07,gW);gN=vec3(N.xy*2.-1.,1.);
if(st<4.5&&st>3.5||st<1.5)if(vF.y<2.4&&vR.z>7.){float sh=step(.12,fract(vF.x/2.2));diffuseColor.rgb=mix(vec3(.12,.11,.1),tint*.5,1.-sh);gW=sh;}
vec2 wc=floor(vF/vec2(st>1.5&&st<2.5||st>4.5&&st<5.5?2.667:2.,1.5));float r=fract(sin(dot(wc,vec2(12.9898,78.233))+vR.y*91.7)*43758.5453);float lod=clamp(fwidth(vF.x)*.9,0.,1.);float on=mix(smoothstep(.66,.68,r),.26,lod);
vec3 wl=mix(vec3(1.,.62,.28),vec3(.85,.93,1.),step(.72,fract(r*7.7)));float shop=step(vF.y,2.4)*step(3.5,st)*0.+0.;gE=wl*gW*(on+shop)*uNight*(.12+fract(r*13.)*.75);
float ao=mix(.42,1.,smoothstep(0.,16.,vWp.y-4.));diffuseColor.rgb*=mix(.8,1.,ao);}
`, roughnessmap_fragment: 'float roughnessFactor=gR;', metalnessmap_fragment: 'float metalnessFactor=vR.x<.5?gW*(abs(vC.a*255.-2.)<.5?.72:.35):0.;',
    normal_fragment_maps: `if(vR.x<.5){vec3 tv=normalize(mat3(viewMatrix)*vT),bv=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));normal=normalize(normal+(tv*gN.x+bv*gN.y)*.9);}`,
    emissivemap_fragment: 'totalEmissiveRadiance+=gE;', lights_fragment_end: GL_LIT, aomap_fragment: `float aoo=vR.x>.5?.95:mix(.38,1.,smoothstep(0.,18.,vWp.y-4.));reflectedLight.indirectDiffuse*=aoo*1.5;reflectedLight.indirectSpecular*=aoo*1.15;`
  }); m.fragmentUniform = 1; 
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, 'bldD', BVS, { begin_vertex: BPOS }, '', {});
  for (const c of CITY.chunks) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setAttribute('iP', new THREE.InstancedBufferAttribute(CITY.P.subarray(c.s * 4, (c.s + c.n) * 4), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(CITY.D.subarray(c.s * 4, (c.s + c.n) * 4), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(CITY.C.subarray(c.s * 4, (c.s + c.n) * 4), 4, true)); g.instanceCount = c.n;
    const cx = (c.c % CHN - CHN / 2 + .5) * CH, cz = ((c.c / CHN | 0) - CHN / 2 + .5) * CH; g.boundingSphere = new THREE.Sphere(V3(cx, c.top / 2, cz), Math.hypot(CH * .72, c.top / 2) + 20); const me = new THREE.Mesh(g, m); me.customDepthMaterial = dm; me.castShadow = me.receiveShadow = true; scene.add(me); G.bld.push({ me, c, cx, cz });
  }
  /* material para hornear sombras planas */
  G.bakeMat = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun }, vertexShader: BVS + `uniform vec3 uSun;void main(){${BPOS}float h=max(transformed.y-iP.y-1.,0.);vec2 p=transformed.xz-uSun.xz/max(uSun.y,.06)*h;gl_Position=vec4(p/8192.,0.,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
/* --- Arboles --- */
function makeTrees() {
  const b = new THREE.IcosahedronGeometry(1, 1), m = new THREE.MeshStandardMaterial({ roughness: .95 }); G.tree = []; const VT = 'attribute vec4 iT;attribute vec3 iK;', TP = `float n1=sin(iT.x*1.7+position.x*4.1)*sin(iT.z*2.3+position.z*3.7+position.y*5.);vec3 transformed=position*(1.+n1*.34)*vec3(iT.w,iT.w*.82,iT.w)+iT.xyz+vec3(0.,iT.w*1.02,0.);`;
  patch(m, 'tree', VT + 'varying vec3 vWp,vK,vN0;', { begin_vertex: TP + 'vWp=transformed;vK=iK;vN0=position;', beginnormal_vertex: 'vec3 objectNormal=position;' }, GL_BAKE + 'varying vec3 vK,vN0;uniform highp sampler2DArray uGa;', { map_fragment: `float lf=texture(uGa,vec3(vWp.xz/3.+vWp.y*.31,1.)).g*4.5;diffuseColor.rgb=pow(vK,vec3(2.2))*(.2+lf*1.25)*mix(.55,1.15,smoothstep(-1.,1.,vN0.y));`, normal_fragment_maps: 'normal=normalize(normal+(vec3(texture(uGa,vec3(vWp.xy/2.6,1.)).g,texture(uGa,vec3(vWp.zy/2.6,1.)).g,.12)-.12)*3.);', lights_fragment_end: GL_LIT, aomap_fragment: 'reflectedLight.indirectDiffuse*=mix(.5,1.,smoothstep(-1.,.6,vN0.y));' }); m.userData.u = { uGa: { value: G.ga } };
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(dm, 'treeD', VT, { begin_vertex: TP }, '', {});
  for (const c of CITY.tch) { const g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); g.setAttribute('iT', new THREE.InstancedBufferAttribute(CITY.T.subarray(c.s * 4, (c.s + c.n) * 4), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(CITY.TK.subarray(c.s * 4, (c.s + c.n) * 4), 4, true)); g.instanceCount = c.n; const cx = (c.c % CHN - CHN / 2 + .5) * CH, cz = ((c.c / CHN | 0) - CHN / 2 + .5) * CH; g.boundingSphere = new THREE.Sphere(V3(cx, 8, cz), CH * .74); const me = new THREE.Mesh(g, m); me.customDepthMaterial = dm; me.castShadow = me.receiveShadow = true; me.visible = false; scene.add(me); G.tree.push({ me, c, cx, cz }); }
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
    fragmentShader: GL_COMMON + `uniform sampler2D uSdf;uniform vec3 uCam,uAmb;uniform highp sampler3D uN3;varying vec3 vW;varying vec2 vP;${W}
void main(){float sd=texture2D(uSdf,vP/16384.+.5).r;if(sd>3.)discard;vec3 V=uCam-vW;float D=length(V);V/=D;float px=D*.0011/max(V.y,.05);float sh=clamp(-sd/60.,.12,1.);
vec2 n=vec2(0.);float J=1.,rv=.0;for(int i=0;i<NW;i++){vec4 w=wv(i);float f=w.z*dot(w.xy,vP)-sqrt(9.8*w.z)*uT*1.25,k=smoothstep(3.2,.8,px*w.z),a=w.z*w.w*sh;n+=w.xy*a*cos(f)*k;J-=wq(i)*1.4*a*sin(f)*k;rv+=a*a*(1.-k)*.5;}
float t=uT*.05;vec3 r1=texture(uN3,vec3(vP/31.+t,t*.7)).gba,r2=texture(uN3,vec3(vP.yx/9.1-t*1.7,t)).gba,r3=texture(uN3,vec3(vP/410.+t*.05,.3)).gba;float k1=smoothstep(5.,.4,px*.6),k2=smoothstep(2.,.2,px);
vec2 e1=vec2(.012,0.);vec3 q1=vec3(vP/31.+t,t*.7),q2=vec3(vP.yx/9.1-t*1.7,t);
n+=vec2(texture(uN3,q1+e1.xyy).g-r1.x,texture(uN3,q1+e1.yxy).g-r1.x)*1.5*k1+vec2(texture(uN3,q2+e1.yxy).g-r2.x,texture(uN3,q2+e1.xyy).g-r2.x)*1.1*k2;float gust=smoothstep(.3,.75,r3.x);rv+=.0035*(1.-k1)+.0025*(1.-k2);rv*=.6+gust;n*=.55+.6*gust;
vec3 N=normalize(vec3(-n.x,1.,-n.y));float nv=max(dot(N,V),.02);float a2=clamp(.0011+rv*1.9,.0011,.25);
float F=.02+.98*pow(1.-nv,5.)/(1.+4.*sqrt(a2)*(1.-nv));vec3 R=reflect(-V,N);R.y=abs(R.y)+.012+sqrt(a2)*.22;vec3 sky=skyAt(normalize(R));
vec3 L=uSun,Hh=normalize(L+V);float nh=max(dot(N,Hh),0.),nl=max(dot(N,L),0.);float dd=nh*nh*(a2-1.)+1.;float Dg=a2/(PI*dd*dd);float vis=.25/max(mix(nl,1.,.12)*mix(nv,1.,.12),.02);vec3 spec=uSunCol*min(Dg*vis,90.)*nl*(.02+.98*pow(1.-max(dot(V,Hh),0.),5.));
/* agua marron cargada de sedimento, mas verde-gris mar adentro */
float off=smoothstep(200.,3800.,-sd);vec3 body=mix(vec3(.115,.082,.048),vec3(.062,.064,.052),off);if(sd>-16.)body=mix(body,vec3(.045,.05,.038),.5);
vec3 dif=body*(uSunCol*max(L.y,0.)*.32+uAmb*1.05);vec3 c=mix(dif,sky,F)+spec;
float fo=smoothstep(.62,.36,J+ (r2.x-.5)*.35)*k2;fo+=smoothstep(-4.5,-1.,sd)*smoothstep(.5,.75,r1.x+.2*sin(sd*1.6+uT*1.4))*.3*k1;c=mix(c,(uSunCol*max(L.y,.05)*.3+uAmb)*.8,clamp(fo,0.,.8));
c+=vec3(1.,.55,.2)*.05*uNight*smoothstep(-160.,0.,sd)*F;
gl_FragColor=vec4(c,1.);}`
  }); const me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); G.water = me;
}

/* --- Nubes volumetricas --- */
const CY0 = 1050, CY1 = 2050;
const GL_CLOUD = `uniform highp sampler3D uN3;uniform float uCover;uniform vec2 uWind;const float Y0=${CY0}.,Y1=${CY1}.;
float rm(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
float cov(vec2 p){p+=uWind;float a=texture(uN3,vec3(p/15000.,.31)).r,b=texture(uN3,vec3(p/5200.,.77)).g;return clamp(smoothstep(1.-uCover,1.35-uCover,a*.62+b*.55),0.,1.);}
float cden(vec3 p,bool hi){float h=(p.y-Y0)/(Y1-Y0);if(h<0.||h>1.)return 0.;float c=cov(p.xz);if(c<.02)return 0.;float prof=smoothstep(0.,.1,h)*smoothstep(.35+c*.65,.12+c*.25,h);vec3 q=p+vec3(uWind.x,0.,uWind.y)*1.3;vec4 n=texture(uN3,q/1900.);float fb=n.g*.6+n.b*.28+n.a*.12;
float b=clamp(rm(n.r,fb-1.,1.,0.,1.),0.,1.);float d=clamp(rm(b*prof,1.-c*.82,1.,0.,1.),0.,1.)*c;if(hi&&d>0.){vec4 m=texture(uN3,q/370.+vec3(0.,uT*.002,0.));float f=m.g*.6+m.b*.28+m.a*.12;f=mix(f,1.-f,clamp(h*5.,0.,1.));d=clamp(rm(d,f*.34,1.,0.,1.),0.,1.);}return d;}
float cloudSh(vec3 p){if(p.y>Y1)return 1.;vec3 q=p+uSun*((Y0+260.-p.y)/max(uSun.y,.12));float c=cden(vec3(q.x,Y0+260.,q.z),false);return exp(-c*7.);}
`;
const matCloud = pass(GL_COMMON + `uniform float uT_;` + GL_CLOUD + GL_FOG + `
uniform sampler2D tDepth;uniform mat4 uIP;uniform mat3 uCW;uniform vec3 uCam,uAmb;uniform float uFr;uniform int uSt;
float hg(float m,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5));}
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);if(z>=1.)D=1e6;
float a=(Y0-uCam.y)/rd.y,b=(Y1-uCam.y)/rd.y;float t0=max(min(a,b),0.),t1=max(a,b);if(uCam.y>Y0&&uCam.y<Y1){t0=0.;t1=rd.y>0.?b:a;}if(abs(rd.y)<1e-4){t0=0.;t1=uCam.y>Y0&&uCam.y<Y1?16000.:0.;}
t1=min(min(t1,D),17000.);if(t1<=t0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
float n=float(uSt),L=t1-t0;float ds=max(L/n,14.);float jit=fract(ign(gl_FragCoord.xy)+uFr*.61803);float t=t0;float mu=dot(rd,uSun);float ph=mix(hg(mu,.72),hg(mu,-.18),.42)+.6*hg(mu,.93)*.25;float T=1.;vec3 C=vec3(0.);float dw=0.,dd=0.;
vec3 top=skyAt(normalize(vec3(uSun.x*.2,1.,uSun.z*.2)))*1.5+uAmb*.35,bot=uAmb*.55;
/* paso creciente con la distancia */
for(int i=0;i<96;i++){if(i>=uSt||T<.012)break;float f0=float(i)/n,f1=float(i+1)/n;float ta=t0+L*mix(f0,f0*f0,.55),tb=t0+L*mix(f1,f1*f1,.55);float s=tb-ta;t=ta+s*jit;vec3 p=uCam+rd*t;float d=cden(p,s<260.);
if(d>.002){float od=0.,ls=38.;vec3 q=p;for(int j=0;j<5;j++){q+=uSun*ls;od+=cden(q,j<2)*ls;ls*=1.75;}
float h=(p.y-Y0)/(Y1-Y0);float e=.030;float bl=exp(-od*e)+.42*exp(-od*e*.24)+.12*exp(-od*e*.07);float pw=1.-.55*exp(-d*18.);vec3 S=uSunCol*bl*ph*pw*2.3+mix(bot,top,clamp(h*1.3,0.,1.))*(.55+.45*h);float x=d*e*1.25;float Ts=exp(-x*s);C+=T*S*(1.-Ts);dw+=T*(1.-Ts)*t;dd+=T*(1.-Ts);T*=Ts;}}
if(dd>.001){float td=dw/dd;vec3 A=airT(uCam,rd,td);C=C*A+skyFog(rd)*(1.-A)*(1.-T);}
gl_FragColor=vec4(C,T);}`, { ...U, tDepth: { value: null }, uIP: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix3() }, uFr: { value: 0 }, uSt: { value: 48 } });
const matCRes = pass(`uniform sampler2D tCur,tHist;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform vec2 uPx;uniform float uRst;
void main(){vec4 c=texture2D(tCur,vUv),mn=c,mx=c;for(int i=0;i<8;i++){vec2 o=i<4?vec2(i<2?-1.:1.,i%2==0?-1.:1.):(i<6?vec2(i==4?-1.:1.,0.):vec2(0.,i==6?-1.:1.));vec4 s=texture2D(tCur,vUv+o*uPx);mn=min(mn,s);mx=max(mx,s);c+=s*.35;}c/=1.+8.*.35;
vec4 v=uIP*vec4(vUv*2.-1.,1.,1.);vec3 rd=normalize(uCW*(v.xyz/v.w));float t=(uCam.y<${CY0}.?(${CY0 + 250}.-uCam.y):(uCam.y>${CY1}.?(${CY1 - 250}.-uCam.y):0.))/rd.y;t=t>0.?clamp(t,300.,14000.):2500.;vec4 q=uPVP*vec4(uCam+rd*t,1.);vec2 h=q.xy/q.w*.5+.5;
float k=.88;if(uRst>.5||q.w<0.||h.x<0.||h.y<0.||h.x>1.||h.y>1.)k=0.;vec4 H=clamp(texture2D(tHist,h),mn,mx);gl_FragColor=mix(c,H,k);}`, { tCur: { value: null }, tHist: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uPVP: { value: new THREE.Matrix4() }, uCam: U.uCam, uPx: { value: new THREE.Vector2() }, uRst: { value: 1 } });

/* --- Composicion: cielo + perspectiva aerea + nubes --- */
const matComp = pass(GL_COMMON + GL_CLOUD + GL_FOG + `uniform sampler2D tCol,tDepth,tCloud;uniform mat4 uIP;uniform mat3 uCW;uniform vec3 uCam,uMoon;uniform float uCloudOn;
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);vec3 c;
if(z>=1.){c=skyAt(rd);float m=dot(rd,uSun);float day=1.-uNight;
c+=uSunCol*day*(smoothstep(.99985,.99993,m)*110.+pow(max(m,0.),1800.)*1.1+pow(max(m,0.),90.)*.025);
if(uNight>.5){c+=vec3(.9,.95,1.)*smoothstep(.99988,.99994,m)*2.2+vec3(.5,.6,.8)*pow(max(m,0.),1200.)*.12;vec3 g=rd*190.;vec3 i=floor(g);float s=h12(i.xy+i.z*37.);if(s>.9962&&rd.y>0.){vec3 f=fract(g)-.5;c+=vec3(.8,.9,1.)*smoothstep(.35,0.,length(f))*(.1+.7*h12(i.yz))*smoothstep(0.,.25,rd.y)*.5;}}}
else{c=texture2D(tCol,vUv).rgb;vec3 p=uCam+rd*D;if(uCloudOn>.5)c*=mix(D<60.?.62:.42,1.,cloudSh(p));c=airlight(c,uCam,rd,D);}
vec4 k=texture2D(tCloud,vUv);c=c*k.a+k.rgb;gl_FragColor=vec4(min(max(c,0.),vec3(400.)),1.);}`, { ...U, tCol: { value: null }, tDepth: { value: null }, tCloud: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW });

/* --- Desenfoque de movimiento por reproyeccion --- */
const matMB = pass(GL_COMMON + `uniform sampler2D tCol,tDepth;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform float uK,uNear;
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,min(z,.99999)*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 w=uCam+uCW*v.xyz;vec4 q=uPVP*vec4(w,1.);vec2 vel=(vUv-(q.xy/q.w*.5+.5))*uK;if(q.w<=0.)vel=vec2(0.);float l=length(vel);vel*=min(1.,.05/max(l,1e-6));vel*=smoothstep(uNear,uNear*2.2,D);
vec3 c=texture2D(tCol,vUv).rgb;if(l<.0006){gl_FragColor=vec4(c,1.);return;}float j=ign(gl_FragCoord.xy)-.5,wt=1.;for(int i=1;i<=6;i++){for(int s=-1;s<2;s+=2){vec2 o=vUv+vel*float(s)*(float(i)+j)/12.;float dz=texture2D(tDepth,o).r;vec4 e=uIP*vec4(o*2.-1.,dz*2.-1.,1.);float ld=-e.z/e.w;float k=smoothstep(uNear*.8,uNear*1.5,ld)+.0001;c+=min(texture2D(tCol,o).rgb,vec3(24.))*k;wt+=k;}}gl_FragColor=vec4(c/wt,1.);}`, { uSky: U.uSky, uSun: U.uSun, uSunCol: U.uSunCol, uNight: U.uNight, uT: U.uT, tCol: { value: null }, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW, uPVP: { value: new THREE.Matrix4() }, uCam: U.uCam, uK: { value: 1 }, uNear: { value: 40 } });

/* --- Bloom emisivo (cadena de mips) --- */
const matBD = pass(`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(60.));}
void main(){vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2));vec3 e=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));vec3 c=s(vec2(0))*.125+a*.125+b*.03125+e*.0625;
if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4)/(1.+l*.05);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
const matBU = pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(t,vUv+o*px).rgb;vec2 q=i<2?vec2(i==0?-1.:1.,0.):vec2(0.,i==2?-1.:1.);c+=texture2D(t,vUv+q*px).rgb*2.;}gl_FragColor=vec4(c/16.*k,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
/* --- Salida: exposicion, ACES, viñeta, vision bajo G --- */
const matOut = pass(`uniform sampler2D tCol,tBloom;uniform float uExp,uG,uHurt,uTm,uBl,uAsp;uniform vec3 uFl;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec2 q=vUv-.5;vec3 c=texture2D(tCol,vUv).rgb;c+=texture2D(tBloom,vUv).rgb*uBl;
if(uFl.z>0.){vec2 s=uFl.xy;vec3 g=vec3(0.);for(int i=0;i<4;i++){float f=float(i);vec2 p=mix(s,1.-s,.55+f*.32);float r=.02+.028*mod(f*1.7,2.);float d=length((vUv-p)*vec2(uAsp,1.));g+=vec3(.6+.4*sin(f*2.),.7,.5+.4*cos(f*3.))*smoothstep(r,r*.75,d)*.018;}c+=g*uFl.z;}
c=aces(c*uExp);c=pow(c,vec3(1./2.2));float r=length(q*vec2(uAsp*.8,1.));c*=1.-smoothstep(.35,1.05,r)*.34;
float g=smoothstep(1.02-uG*1.05,1.32-uG*1.05,r+uG*.35);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),clamp(uG*1.2,0.,1.));c*=1.-g*clamp(uG*1.6,0.,1.);c=mix(c,vec3(.6,.02,.0),uHurt*smoothstep(.25,.8,r)*.75);
c+=(fract(sin(dot(gl_FragCoord.xy+uTm,vec2(12.98,78.23)))*43758.5)-.5)*.018;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, { tCol: { value: null }, tBloom: { value: null }, uExp: { value: 1 }, uG: { value: 0 }, uHurt: { value: 0 }, uTm: { value: 0 }, uBl: { value: .09 }, uAsp: { value: 1.7 }, uFl: { value: V3(0, 0, 0) } });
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
function emit(t, x, y, z, vx, vy, vz, life, size) { if (FX.q.length < 4096 * 12) FX.q.push(x, y, z, vx, vy, vz, life, size, t, Math.random()); }
function stepFX(dt) {
  if (!FX.on) { FX.q.length = 0; return; } const n = Math.min(FX.cap, FX.q.length / 10); if (n) FX.live = 14; FX.live -= dt; if (FX.live < 0 && !n) return; const s = FX.sim.uniforms; s.p0.value = FX.a.texture[0]; s.p1.value = FX.a.texture[1]; s.p2.value = FX.a.texture[2]; s.dt.value = dt; blit(FX.sim, FX.b);
  if (n) { const g = FX.sp.geometry, P = g.attributes.position.array, A = g.attributes.s0.array, B = g.attributes.s1.array, C = g.attributes.s2.array; for (let i = 0; i < n; i++) { const o = i * 10, q = FX.q, id = FX.i; FX.i = (FX.i + 1) % (FX.W * FX.H); P[i * 3] = ((id % FX.W) + .5) / FX.W * 2 - 1; P[i * 3 + 1] = ((id / FX.W | 0) + .5) / FX.H * 2 - 1; A[i * 4] = q[o]; A[i * 4 + 1] = q[o + 1]; A[i * 4 + 2] = q[o + 2]; A[i * 4 + 3] = 0; B[i * 4] = q[o + 3]; B[i * 4 + 1] = q[o + 4]; B[i * 4 + 2] = q[o + 5]; C[i * 4] = q[o + 6]; C[i * 4 + 1] = q[o + 7]; C[i * 4 + 2] = q[o + 8]; C[i * 4 + 3] = q[o + 9]; } FX.q.splice(0, n * 10); for (const k in g.attributes) { g.attributes[k].needsUpdate = true; } g.setDrawRange(0, n); const ac = R3.autoClear; R3.autoClear = false; R3.setRenderTarget(FX.b); R3.render(FX.sps, fsCam); R3.autoClear = ac; }
  const t = FX.a; FX.a = FX.b; FX.b = t;
}

/* --- Hora del dia --- */
const TIMES = [
  { n: 'Amanecer', el: 9.5, az: 74, mie: 4e-6, exp: .74, fog: .95, cover: .47, amb: 1 }, { n: 'Mediodía', el: 58, az: 12, mie: 4e-6, exp: .5, fog: .95, cover: .45, amb: 1 },
  { n: 'Atardecer', el: 6.5, az: 264, mie: 6.5e-6, exp: 1.05, fog: 1.2, cover: .52, amb: 1 }, { n: 'Noche', el: 38, az: 50, mie: 4e-6, exp: 2.6, fog: 1.1, cover: .44, amb: 1, night: 1 }
];
let tod = 0; const envScene = new THREE.Scene(); let pmrem, envRT;
function setTime(i) {
  tod = (i + TIMES.length) % TIMES.length; const t = TIMES[tod], e = t.el * Math.PI / 180, a = t.az * Math.PI / 180; U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.uNight.value = t.night ? 1 : 0; matSky.uniforms.uMie.value = t.mie; blit(matSky, G.sky); U.uSky.value = G.sky.texture;
  const T = sunTrans(U.uSun.value, t.mie), k = t.night ? .16 : 20; U.uSunCol.value.set(T[0] * k * (t.night ? .75 : 1), T[1] * k * (t.night ? .9 : 1), T[2] * k * (t.night ? 1.3 : 1)); G.sun.color.setRGB(1, 1, 1); G.sun.color.r = U.uSunCol.value.x; G.sun.color.g = U.uSunCol.value.y; G.sun.color.b = U.uSunCol.value.z; G.sun.intensity = 1;
  /* irradiancia media del cielo */ const buf = new Uint16Array(256 * 4 * 128); R3.readRenderTargetPixels(G.sky, 0, 128, 256, 128, buf); const A = [0, 0, 0]; let w = 0; for (let y = 0; y < 128; y += 4) { const v = (y + .5) / 128, el = v * v * Math.PI / 2, wt = Math.sin(el) * Math.cos(el) * v; for (let x = 0; x < 256; x += 8) { const o = (y * 256 + x) * 4; for (let q = 0; q < 3; q++)A[q] += THREE.DataUtils.fromHalfFloat(buf[o + q]) * wt; w += wt; } } U.uAmb.value.set(A[0] / w, A[1] / w, A[2] / w); if (t.night) U.uAmb.value.addScalar(.004);
  if (!envScene.children.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL_COMMON + 'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(min(skyAt(n),vec3(30.)),1.);}' })); envScene.add(m); } const old = envRT; envRT = pmrem.fromScene(envScene, 0, 1, 100); scene.environment = envRT.texture; U.uEnvK.value = 1.55; if (old) old.dispose();
  matOut.uniforms.uExp.value = t.exp; U.uFogD.value = t.fog; U.uCover.value = t.cover; bakeShadows(); G.rst = 1; if (typeof onTime === 'function') onTime(t);
}
function bakeShadows() { R3.setRenderTarget(G.bake); R3.setClearColor(0, 1); R3.clear(); const sc = new THREE.Scene(), saved = []; for (const b of G.bld) { const m = new THREE.Mesh(b.me.geometry, G.bakeMat); m.frustumCulled = false; sc.add(m); } if (!TIMES[tod].night) R3.render(sc, fsCam); R3.setRenderTarget(null); U.uBake.value = G.bake.texture; }

/* --- Calidad y objetivos de render --- */
const QUAL = { baja: { s: .7, msaa: 0, cl: 3, st: 26, sh: 1024, far: 3600, mb: 0, tree: 900 }, media: { s: .85, msaa: 0, cl: 2.5, st: 36, sh: 2048, far: 4400, mb: 1, tree: 1500 }, alta: { s: 1, msaa: 4, cl: 2, st: 52, sh: 3072, far: 6000, mb: 1, tree: 2400 }, ultra: { s: 1, msaa: 4, cl: 1.5, st: 84, sh: 4096, far: 10000, mb: 1, tree: 3400 } };
let Q = QUAL.alta, dynS = 1; const RT = { b: [] };
function resize() {
  const w0 = innerWidth, h0 = innerHeight, pr = Math.min(devicePixelRatio || 1, 1.5); R3.setPixelRatio(1); R3.setSize(Math.round(w0 * pr), Math.round(h0 * pr), false); const w = Math.max(64, Math.round(w0 * pr * Q.s * dynS)), h = Math.max(64, Math.round(h0 * pr * Q.s * dynS)); camera.aspect = w0 / h0; camera.updateProjectionMatrix(); if (RT.w === w && RT.h === h && RT.q === Q) return; RT.w = w; RT.h = h; RT.q = Q;
  ['sc', 'hdr', 'mb', 'ldr', 'c0', 'h0', 'h1'].forEach(k => RT[k] && RT[k].dispose()); RT.b.forEach(r => r.dispose());
  const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.format = THREE.DepthFormat; dt.minFilter = dt.magFilter = THREE.NearestFilter; RT.sc = new THREE.WebGLRenderTarget(w, h, { ...HF, depthBuffer: true, depthTexture: dt, samples: Q.msaa }); RT.hdr = new THREE.WebGLRenderTarget(w, h, HF); RT.mb = new THREE.WebGLRenderTarget(w, h, HF); RT.ldr = new THREE.WebGLRenderTarget(w, h, { ...HF, type: THREE.UnsignedByteType });
  const cw = Math.max(32, Math.round(w / Q.cl)), ch = Math.max(32, Math.round(h / Q.cl)); RT.c0 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.h0 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.h1 = new THREE.WebGLRenderTarget(cw, ch, HF); RT.b = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 4 && b > 4; i++) { RT.b.push(new THREE.WebGLRenderTarget(a, b, HF)); a >>= 1; b >>= 1; } G.rst = 1;
  if (G.sun && G.sun.shadow.mapSize.x !== Q.sh) { G.sun.shadow.mapSize.set(Q.sh, Q.sh); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } }
}
const _m = new THREE.Matrix4(), _pvp = new THREE.Matrix4(); let havePrev = false, frameN = 0;
const OPT = { mb: true, bloom: true, clouds: true };
function lod(fx, fz) { const far = Q.far; for (const b of G.bld) { const d = Math.max(0, Math.hypot(b.cx - camera.position.x, b.cz - camera.position.z) - CH * .7); b.me.visible = d < far * 1.8; b.me.geometry.instanceCount = Math.max(1, b.c.n * clamp(1.2 - d / far, .13, 1) | 0); b.me.castShadow = Math.hypot(b.cx - U.uShC.value.x, b.cz - U.uShC.value.z) < 1900; } for (const t of G.tree) { const d = Math.max(0, Math.hypot(t.cx - camera.position.x, t.cz - camera.position.z, Math.max(0, camera.position.y - 300)) - CH * .5); t.me.visible = d < Q.tree; t.me.geometry.instanceCount = Math.max(1, t.c.n * clamp(1.3 - d / Q.tree, .15, 1) | 0); t.me.castShadow = d < 900; } }
function renderFrame(dt, nearMask) {
  frameN++; camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); G.water.material.uniforms.uCc.value.set(Math.round(camera.position.x), 0, Math.round(camera.position.z)); lod();
  const c = matCloud.uniforms; c.uIP.value.copy(camera.projectionMatrixInverse); c.uCW.value.setFromMatrix4(camera.matrixWorld); _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!havePrev) { _pvp.copy(_m); havePrev = true; }
  R3.setRenderTarget(RT.sc); R3.setClearColor(0, 1); R3.clear(); R3.render(scene, camera); const D = RT.sc.depthTexture; let cloudTex = G.blankCloud;
  if (OPT.clouds) { c.tDepth.value = D; c.uFr.value = frameN % 64; c.uSt.value = Q.st; blit(matCloud, RT.c0); const r = matCRes.uniforms; r.tCur.value = RT.c0.texture; r.tHist.value = RT.h0.texture; r.uPVP.value.copy(_pvp); r.uPx.value.set(1 / RT.c0.width, 1 / RT.c0.height); r.uRst.value = G.rst; blit(matCRes, RT.h1); const t = RT.h0; RT.h0 = RT.h1; RT.h1 = t; cloudTex = RT.h0.texture; G.rst = 0; }
  const k = matComp.uniforms; U.uCloudOn.value = OPT.clouds ? 1 : 0; k.tCol.value = RT.sc.texture; k.tDepth.value = D; k.tCloud.value = cloudTex; blit(matComp, RT.hdr);
  if (FX.on && FX.live > 0) { const u = FX.mat.uniforms; u.p0.value = FX.a.texture[0]; u.p1.value = FX.a.texture[1]; u.p2.value = FX.a.texture[2]; u.tDepth.value = D; u.uRes.value.set(RT.w, RT.h); const e = camera.projectionMatrix.elements; u.uIPz.value.set(e[10], e[14]); const ac = R3.autoClear; R3.autoClear = false; R3.setRenderTarget(RT.hdr); R3.render(FX.sc, camera); R3.autoClear = ac; }
  let src = RT.hdr; if (OPT.mb && Q.mb) { const m = matMB.uniforms; m.tCol.value = RT.hdr.texture; m.tDepth.value = D; m.uPVP.value.copy(_pvp); m.uK.value = clamp(.55 * (1 / 60) / Math.max(dt, .004), .15, .9) * 1.15; m.uNear.value = nearMask; blit(matMB, RT.mb); src = RT.mb; }
  if (OPT.bloom) { let s = src.texture, w = src.width, h = src.height; RT.b.forEach((r, i) => { matBD.uniforms.t.value = s; matBD.uniforms.px.value.set(1 / w, 1 / h); matBD.uniforms.th.value = i ? 0 : .95 / matOut.uniforms.uExp.value; blit(matBD, r); s = r.texture; w = r.width; h = r.height; }); const ac = R3.autoClear; R3.autoClear = false; for (let i = RT.b.length - 1; i > 0; i--) { matBU.uniforms.t.value = RT.b[i].texture; matBU.uniforms.px.value.set(1 / RT.b[i].width, 1 / RT.b[i].height); matBU.uniforms.k.value = .9; blit(matBU, RT.b[i - 1]); } R3.autoClear = ac; }
  const o = matOut.uniforms; o.tCol.value = src.texture; o.tBloom.value = RT.b[0].texture; o.uBl.value = OPT.bloom ? .12 : 0; o.uTm.value = frameN % 97; o.uAsp.value = RT.w / RT.h;
  { const p = _v0.copy(U.uSun.value).multiplyScalar(5000).add(camera.position).project(camera); const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && !U.uNight.value; G.fl = damp(G.fl || 0, vis && !G.sunOcc ? 1 : 0, 6, dt); o.uFl.value.set(p.x * .5 + .5, p.y * .5 + .5, p.z < 1 ? G.fl : 0); }
  blit(matOut, RT.ldr); matFXAA.uniforms.t.value = RT.ldr.texture; matFXAA.uniforms.px.value.set(1 / RT.w, 1 / RT.h); blit(matFXAA, null); _pvp.copy(_m);
}
const _v0 = V3(0, 0, 0);
function initGfx(canvas) {
  R3 = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); if (!R3.capabilities.isWebGL2) throw new Error('webgl2'); R3.toneMapping = THREE.NoToneMapping; R3.outputColorSpace = THREE.LinearSRGBColorSpace; R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.info.autoReset = false;
  const gl = R3.getContext(); if (!gl.getExtension('EXT_color_buffer_float')) FX.on = false; gl.getExtension('OES_texture_float_linear');
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1.7, 1.5, 26000); G.sky = skyRT(); G.bake = new THREE.WebGLRenderTarget(4096, 4096, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); pmrem = new THREE.PMREMGenerator(R3);
  G.sun = new THREE.DirectionalLight(0xffffff, 1); G.sun.castShadow = true; G.sun.shadow.mapSize.set(Q.sh, Q.sh); G.sun.shadow.camera.near = 10; G.sun.shadow.camera.far = 6000; G.sun.shadow.bias = -.0004; G.sun.shadow.normalBias = .9; scene.add(G.sun, G.sun.target);
  G.blankCloud = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); G.blankCloud.needsUpdate = true;
}
/* sombra enfocada: cascada sobre la ciudad al volar bajo, sobre el avion al volar alto */
function aimShadow(px, py, pz, fx, fz) {
  const L = G.sun.shadow.camera, low = py < 700 || G.forceLow, ext = low ? 640 : 26; const cx = low ? px + fx * 380 : px, cz = low ? pz + fz * 380 : pz, cy = low ? 20 : py; const s = U.uSun.value, tex = 2 * ext / Q.sh; if (L.right !== ext) { L.left = L.bottom = -ext; L.right = L.top = ext; L.updateProjectionMatrix(); G.sun.shadow.normalBias = low ? .9 : .06; G.sun.shadow.bias = low ? -.0005 : -.00005; }
  _r.crossVectors(_up, s).normalize(); _u.crossVectors(s, _r); let a = cx * _r.x + cy * _r.y + cz * _r.z, b = cx * _u.x + cy * _u.y + cz * _u.z, c = cx * s.x + cy * s.y + cz * s.z; a = Math.round(a / tex) * tex; b = Math.round(b / tex) * tex; const t = G.sun.target.position; t.set(_r.x * a + _u.x * b + s.x * c, _r.y * a + _u.y * b + s.y * c, _r.z * a + _u.z * b + s.z * c); G.sun.position.copy(t).addScaledVector(s, 3000); U.uShC.value.set(low ? t.x : 1e7, 0, low ? t.z : 1e7);
}
const _r = V3(), _u = V3(), _up = V3(0, 1, 0);
