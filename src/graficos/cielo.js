/* --- Cielo: dispersion Rayleigh + Mie + ozono por integracion numerica --- */
const skyRT = () => {
  const r = new THREE.WebGLRenderTarget(256, 256, HF);
  r.texture.wrapS = THREE.RepeatWrapping;
  return r;
};
const matSky = pass(
  `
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
c=mix(c,vec3(.86,.95,1.06)*(dot(c,vec3(.25,.5,.25))*.35+.32)*(1.-.35*smoothstep(0.,.9,eo))*mix(.46,1.,smoothstep(.0,.42,eo)),uStorm*.88);
if(low){vec3 gr=c*.5;c=mix(c,gr*vec3(.75,.72,.65),smoothstep(0.,-.25,e));}
gl_FragColor=vec4(max(c,0.),1.);}`,
  { uSun: U.uSunT, uNight: U.uNight, uStorm: U.uStorm, uMie: { value: 6e-6 } },
);
function sunTrans(d, mie) {
  const Re = 6360e3,
    Ra = 6440e3,
    bR = [5.802e-6, 13.558e-6, 33.1e-6],
    bO = [0.65e-6, 1.881e-6, 0.085e-6];
  const oy = Re + 300,
    b = oy * d.y,
    c = oy * oy - Ra * Ra,
    t = -b + Math.sqrt(b * b - c);
  const od = [0, 0, 0],
    N = 40;
  for (let i = 0; i < N; i++) {
    const s = t / N,
      q = s * (i + 0.5),
      h = Math.max(0, Math.hypot(d.x * q, oy + d.y * q, d.z * q) - Re),
      r = Math.exp(-h / 8e3),
      m = Math.exp(-h / 1200),
      z = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3);
    for (let k = 0; k < 3; k++) od[k] += (bR[k] * r + mie * 1.1 * m + bO[k] * z) * s;
  }
  return od.map((v) => Math.exp(-v));
}
