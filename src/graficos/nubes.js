/* --- Nubes volumetricas --- */
const CY0 = 1050,
  CY1 = 2050;
const GL_CLOUD = `uniform highp sampler3D uN3;uniform float uCover,uStorm,uFlash,uFrS;uniform vec4 uFre;uniform vec2 uFrA;uniform vec3 uFlP;uniform vec2 uWind;const float Y0=${CY0}.,Y1=${CY1}.;
float rm(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}
float fre(vec2 p){return smoothstep(-uFre.w,uFre.w,uFre.z-dot(p,uFre.xy)+(texture(uN3,vec3(p/9000.,.13)).r-.5)*uFre.w*1.1);}
float cov(vec2 p){float cu=mix(uFrA.x,uCover,fre(p));p+=uWind;float a=texture(uN3,vec3(p/15000.,.31)).r,b=texture(uN3,vec3(p/5200.,.77)).g;return clamp(smoothstep(1.-cu,1.35-cu,a*.62+b*.55),0.,1.);}
float cden(vec3 p,bool hi){float h=(p.y-Y0)/(Y1-Y0);if(h<0.||h>1.)return 0.;float c=cov(p.xz);if(c<.02)return 0.;float prof=smoothstep(0.,.1,h)*smoothstep(.35+c*.65,.12+c*.25,h);vec3 q=p+vec3(uWind.x,0.,uWind.y)*1.3;vec4 n=texture(uN3,q/1900.);float fb=n.g*.6+n.b*.28+n.a*.12;
float b=clamp(rm(n.r,fb-1.,1.,0.,1.),0.,1.);float d=clamp(rm(b*prof,1.-c*.82,1.,0.,1.),0.,1.)*c;if(hi&&d>0.){vec4 m=texture(uN3,q/370.+vec3(0.,uT*.002,0.)),m2=texture(uN3,q/97.+vec3(uT*.004,0.,0.));float f=(m.g*.6+m.b*.28+m.a*.12)*.74+(m2.g*.7+m2.b*.3)*.26;f=mix(f,1.-f,clamp(h*5.,0.,1.));d=clamp(rm(d,f*.46,1.,0.,1.),0.,1.);d=min(d*1.35,1.);}return d;}
float cloudSh(vec3 p){if(p.y>Y1)return 1.;vec3 q=p+uSun*((Y0+260.-p.y)/max(uSun.y,.12));float c=cden(vec3(q.x,Y0+260.,q.z),false);return exp(-c*7.);}
`;
const matCloud = pass(
  GL_COMMON +
    `uniform float uT_;` +
    GL_CLOUD +
    GL_FOG +
    `
uniform sampler2D tDepth;uniform mat4 uIP;uniform mat3 uCW;uniform vec3 uCam,uAmb;uniform float uFr;uniform int uSt;
float hg(float m,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5));}
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);if(z>=1.)D=1e6;
float a=(Y0-uCam.y)/rd.y,b=(Y1-uCam.y)/rd.y;float t0=max(min(a,b),0.),t1=max(a,b);if(uCam.y>Y0&&uCam.y<Y1){t0=0.;t1=rd.y>0.?b:a;}if(abs(rd.y)<1e-4){t0=0.;t1=uCam.y>Y0&&uCam.y<Y1?16000.:0.;}
t1=min(min(t1,D),17000.);if(t1<=t0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
float n=float(uSt),L=t1-t0;float ds=max(L/n,14.);float jit=fract(ign(gl_FragCoord.xy)+uFr*.61803);float t=t0;float mu=dot(rd,uSun);float ph=mix(hg(mu,.72),hg(mu,-.18),.42)+.6*hg(mu,.93)*.25;float T=1.;vec3 C=vec3(0.);float dw=0.,dd=0.;
vec3 top=skyAt(normalize(vec3(uSun.x*.2,1.,uSun.z*.2)))*1.5+uAmb*.35,bot=uAmb;
/* paso creciente con la distancia */
for(int i=0;i<96;i++){if(i>=uSt||T<.012)break;float f0=float(i)/n,f1=float(i+1)/n;float ta=t0+L*mix(f0,f0*f0,.55),tb=t0+L*mix(f1,f1*f1,.55);float s=tb-ta;t=ta+s*jit;vec3 p=uCam+rd*t;float d=cden(p,s<260.)*mix(.12,1.,smoothstep(25.,320.,t)),br=mix(.42,1.,smoothstep(60.,1100.,t));
if(d>.002){float od=0.,ls=38.;vec3 q=p;for(int j=0;j<5;j++){q+=uSun*ls;od+=cden(q,j<2)*ls;ls*=1.75;}
float h=(p.y-Y0)/(Y1-Y0);float e=.030;float bl=exp(-od*e)+.42*exp(-od*e*.24)+.12*exp(-od*e*.07);float pw=1.-.55*exp(-d*18.);vec3 bo=bot*mix(.72,.3,mix(uFrA.y,uFrS,fre(p.xz)));vec3 S=vec3(.75,.85,1.)*uFlash*9.*exp(-distance(p,uFlP)/520.)+uSunCol*bl*ph*pw*2.3*br+mix(bo,top,clamp(h*1.3,0.,1.))*(.55+.45*h);float x=d*e*1.25;float Ts=exp(-x*s);C+=T*S*(1.-Ts);dw+=T*(1.-Ts)*t;dd+=T*(1.-Ts);T*=Ts;}}
if(dd>.001){float td=dw/dd;vec3 A=airT(uCam,rd,td);C=C*A+skyFog(rd)*(1.-A)*(1.-T);}
gl_FragColor=vec4(C,T);}`,
  {
    ...U,
    tDepth: { value: null },
    uIP: { value: new THREE.Matrix4() },
    uCW: { value: new THREE.Matrix3() },
    uFr: { value: 0 },
    uSt: { value: 48 },
  },
);
const matCRes = pass(
  `uniform sampler2D tCur,tHist;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform vec2 uPx;uniform float uRst;
void main(){vec4 c=texture2D(tCur,vUv),mn=c,mx=c;for(int i=0;i<8;i++){vec2 o=i<4?vec2(i<2?-1.:1.,i%2==0?-1.:1.):(i<6?vec2(i==4?-1.:1.,0.):vec2(0.,i==6?-1.:1.));vec4 s=texture2D(tCur,vUv+o*uPx);mn=min(mn,s);mx=max(mx,s);c+=s*.35;}c/=1.+8.*.35;
vec4 v=uIP*vec4(vUv*2.-1.,1.,1.);vec3 rd=normalize(uCW*(v.xyz/v.w));float t=(uCam.y<${CY0}.?(${CY0 + 250}.-uCam.y):(uCam.y>${CY1}.?(${CY1 - 250}.-uCam.y):0.))/rd.y;t=t>0.?clamp(t,300.,14000.):2500.;vec4 q=uPVP*vec4(uCam+rd*t,1.);vec2 h=q.xy/q.w*.5+.5;
float k=.88;if(uRst>.5||q.w<0.||h.x<0.||h.y<0.||h.x>1.||h.y>1.)k=0.;vec4 H=clamp(texture2D(tHist,h),mn,mx);gl_FragColor=mix(c,H,k);}`,
  {
    tCur: { value: null },
    tHist: { value: null },
    uIP: matCloud.uniforms.uIP,
    uCW: matCloud.uniforms.uCW,
    uPVP: { value: new THREE.Matrix4() },
    uCam: U.uCam,
    uPx: { value: new THREE.Vector2() },
    uRst: { value: 1 },
  },
);
