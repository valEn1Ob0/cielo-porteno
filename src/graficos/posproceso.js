/* --- Oclusion ambiental en espacio de pantalla (horizonte) --- */
const GL_ZP = `uniform sampler2D tDepth;uniform mat4 uIP;vec3 vpos(vec2 u){vec4 v=uIP*vec4(u*2.-1.,texture2D(tDepth,u).r*2.-1.,1.);return v.xyz/v.w;}`;
const matAO = pass(
  GL_COMMON +
    GL_ZP +
    `uniform float uFrm;uniform vec2 uPx,uPr;
void main(){float z=texture2D(tDepth,vUv).r;if(z>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vpos(vUv);float D=-p.z;if(D>5200.){gl_FragColor=vec4(1.);return;}
vec3 a=vpos(vUv+vec2(uPx.x,0.))-p,b=p-vpos(vUv-vec2(uPx.x,0.)),c=vpos(vUv+vec2(0.,uPx.y))-p,d=p-vpos(vUv-vec2(0.,uPx.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 n=normalize(cross(dx,dy));
/* piso visto muy rasante: con un solo punto de vecino la normal baila; si alrededor es plano se mide mas ancho. Ademas,
   el desvio de medio punto en pisos rasantes se lee como relieve: se descuenta. Entre las dos cosas dejaban rayas */
if(D>16.){vec3 e=vpos(vUv+vec2(uPx.x*5.,0.)),f=vpos(vUv-vec2(uPx.x*5.,0.)),g=vpos(vUv+vec2(0.,uPx.y*5.)),h=vpos(vUv-vec2(0.,uPx.y*5.));vec3 m=normalize(cross(e-f,g-h));if(max(abs(dot(m,e-p)),max(abs(dot(m,g-p)),abs(dot(m,h-p))))<D*.006)n=m;}
float R=clamp(D*.045,mix(1.1,3.,smoothstep(34.,130.,D)),30.);vec2 pr=uPr*R/D;pr=min(pr,vec2(.12));float an=ign(gl_FragCoord.xy+uFrm*5.588)*6.2832,o=0.;const int N=12;for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N);float r=f*f*.96+.04;float q=an+float(i)*2.39996;vec3 s=vpos(vUv+vec2(cos(q),sin(q))*r*pr)-p;float l=length(s);float w=max(0.,1.-l/R);o+=max(0.,(dot(n,s)-D*.0035)/max(l,1e-3)-.12)*w*(1.+r);}
float ao=clamp(1.-o*1.9/float(N),0.,1.);ao*=ao;ao=mix(ao,1.,smoothstep(2600.,5200.,D));gl_FragColor=vec4(ao,clamp(D/6000.,0.,1.),0.,1.);}`,
  {
    ...U,
    tDepth: { value: null },
    uIP: matCloud.uniforms.uIP,
    uPx: { value: new THREE.Vector2() },
    uPr: { value: new THREE.Vector2() },
  },
);
/* --- Rayos crepusculares: visibilidad del sol a lo largo de la linea de vista --- */
const matShaft = pass(
  GL_COMMON +
    GL_CLOUD +
    GL_ZP +
    `uniform mat3 uCW;uniform vec3 uCam;uniform float uFrm;
void main(){vec3 v=vpos(vUv);float D=texture2D(tDepth,vUv).r>=1.?9500.:length(v);vec3 rd=normalize(uCW*v);D=min(D,9500.);float j=ign(gl_FragCoord.xy+uFrm*7.31),s=0.,w=0.;const int N=16;for(int i=0;i<N;i++){float f=(float(i)+j)/float(N);float t=D*f*(.35+.65*f);vec3 p=uCam+rd*t;float k=exp(-t/4200.)*(.35+f)*exp(-max(p.y,0.)/1400.);s+=cloudSh(p)*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4));}`,
  { ...U, tDepth: { value: null }, uIP: matCloud.uniforms.uIP, uCW: matCloud.uniforms.uCW },
);
/* --- Composicion: cielo + oclusion + reflejos en pantalla + perspectiva aerea + rayos + nubes --- */
const matComp = pass(
  GL_COMMON +
    GL_CLOUD +
    GL_FOG +
    GL_CAUS +
    `uniform sampler2D tNie,tEsp,uSdf;uniform mat4 uVE;uniform float uEsp,uNie,uMist,uCalle;uniform vec3 uAmb,uFue;uniform vec2 uNPx;
/* junta los 4 puntos vecinos de la niebla sin mezclar cosas que estan a distinta distancia */
vec4 nieAt(float D){float d0=clamp(D/6000.,0.,1.);vec4 s=vec4(0.);float w=0.;vec2 q=vUv/uNPx-.5,f=fract(q),b=(floor(q)+.5)*uNPx;for(int i=0;i<4;i++){vec2 o=vec2(i%2,i/2);vec4 a=texture2D(tNie,b+o*uNPx);float k=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)+.02;k/=.002+abs(a.a-d0);s+=a*k;w+=k;}return s/w;}
uniform sampler2D tCol,tDepth,tCloud,tAO,tShaft;uniform mat4 uIP,uPV;uniform mat3 uCW;uniform vec3 uCam;uniform float uIris;uniform float uCloudOn,uFrm,uAOon,uShOn,uSSR,uWet;uniform vec3 uSunT,uSunRaw,uMoon;uniform mat3 uStar;uniform vec2 uAPx,uIPz;
float lin(float z){return uIPz.y/((z*2.-1.)+uIPz.x);}
float aoAt(float D){float s=0.,w=0.;float d0=clamp(D/6000.,0.,1.);for(int x=-1;x<3;x++)for(int y=-1;y<3;y++){vec2 a=texture2D(tAO,vUv+(vec2(x,y)-.5)*uAPx).rg;float k=1./(.0006+abs(a.g-d0)*6.);s+=a.r*k;w+=k;}return s/w;}
void main(){float z=texture2D(tDepth,vUv).r;/* suelo rasante tan lejano que su profundidad se redondea a cielo */if(z>=1.&&texture2D(tCol,vUv).a>.95)z=.99994;vec4 v=uIP*vec4(vUv*2.-1.,z*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 rd=normalize(uCW*v.xyz);vec3 c;vec3 pw=uCam+rd*D,pn=cross(dFdx(pw),dFdy(pw));float m=dot(rd,uSun);float sh=uShOn>.5?texture2D(tShaft,vUv).r:1.;float day=1.-uNight;float sk=(.22+.5*pow(max(m,0.),3.))*(1.-uNight*.7);
if(z>=1.){vec4 tr=texture2D(tCol,vUv);c=skyAt(normalize(vec3(rd.x,max(rd.y,.004),rd.z)));
float mt=dot(rd,uSunT);c+=uSunRaw*(1.-uStorm)*step(-.012,rd.y)*(smoothstep(.99985,.99993,mt)*110.+pow(max(mt,0.),1800.)*1.1+pow(max(mt,0.),90.)*.025);
{float mm=dot(rd,uMoon);if(mm>.9997&&uMoon.y>-.02){/* luna con su fase real */vec3 mr=normalize(cross(vec3(0.,1.,0.),uMoon)),mu2=cross(uMoon,mr);vec2 q=vec2(dot(rd,mr),dot(rd,mu2))/.0105;float r2=dot(q,q);if(r2<1.){vec3 n=normalize(mr*q.x+mu2*q.y-uMoon*sqrt(1.-r2));float lit=smoothstep(-.05,.12,dot(n,uSunT));float cr=texture(uN3,vec3(q*.42+.3,.2)).g;c+=vec3(1.,.97,.9)*lit*(.55+.6*cr)*smoothstep(1.,.9,r2)*(1.-uStorm)*(.10+1.5*uNight);}}c+=vec3(.5,.6,.8)*pow(max(mm,0.),900.)*.10*uNight*(1.-uStorm);}
if(uNight>.05){vec3 g=(uStar*rd)*190.;vec3 i=floor(g);float s=h12(i.xy+i.z*37.);if(s>.9962&&rd.y>0.){vec3 f=fract(g)-.5;c+=vec3(.8,.9,1.)*smoothstep(.35,0.,length(f))*(.1+.7*h12(i.yz))*smoothstep(0.,.25,rd.y)*.5*uNight*(1.-uStorm);}}
c*=mix(1.,mix(.55,1.18,sh),sk*exp(-max(rd.y,0.)*5.));c=c*(1.-clamp(tr.a,0.,1.))+max(tr.rgb,0.);}
else{vec4 t=texture2D(tCol,vUv);c=t.rgb;vec3 p=uCam+rd*D;
if(uAOon>.5&&(t.a>-.0009||p.y>1.8)){float ao=aoAt(-v.z);float l=dot(c,vec3(.3,.6,.1));c*=mix(ao,1.,clamp(l*.35,0.,.45));}
if(uCloudOn>.5)c*=mix(t.a>-.0009&&p.y>18.?mix(.62,.42,smoothstep(40.,140.,D)):.42,1.,cloudSh(p));c*=1.+uFlash*1.6;c*=1.+uFue*1.5*uNight;
if(uCalle>.01){float ls=dot(c,vec3(.3,.6,.1))/max(dot(uSunCol,vec3(.3,.6,.1)),.05);c+=uCalle*(1.-smoothstep(.004,.04,ls))*exp(-D/90.)*c*vec3(1.1,1.,.86);}
/* caustica reflejada: el sol rebota en el agua y dibuja en muros, cascos y puentes */
if(p.y<16.&&p.y>-3.&&D<1100.&&t.a>-.004&&uSun.y>.02&&uNight<.5){float cd=texture2D(uSdf,p.xz/16384.+.5).r;if(cd<9.){vec3 cn=normalize(pn+vec3(0.,1e-9,0.));if(dot(cn,rd)>0.)cn=-cn;float cw=smoothstep(.55,-.1,cn.y)*(.12+.88*smoothstep(-.05,.5,dot(cn.xz,normalize(uSun.xz+1e-4))))*smoothstep(9.,1.,cd)*exp(-max(p.y,0.)/6.)*smoothstep(1100.,300.,D);c*=1.+cw*2.1*caus(p.xz+cn.xz*p.y*1.7+vec2(p.y*.9,-p.y*.6),uT*1.5)*smoothstep(.02,.18,uSun.y)*(1.-uStorm)*(1.-uNight*2.);}}
bool rio=t.a<-.004&&(uWet<.5||p.y<1.5);
if(uEsp>.5&&rio){float F=-t.a;vec2 nn=(texture(uN3,vec3(p.xz/19.+uT*.02,uT*.04)).gb-vec2(.45,.5));vec4 q=uVE*vec4(p.x,0.,p.z,1.);vec2 u0=q.xy/q.w*.5+.5;float ro=smoothstep(40.,900.,D);vec4 h=vec4(0.);float jt=ign(gl_FragCoord.xy+uFrm*2.9);u0+=nn*vec2(.035,.055)*mix(1.,.3,ro);
for(int i=0;i<4;i++){float f=(float(i)+jt)/4.-.35;h+=min(texture2D(tEsp,clamp(u0+vec2(nn.y*.004*f,f*mix(.008,.026,ro)),.002,.998)),vec4(14.,14.,14.,1.));}h*=.25;
vec3 R=reflect(rd,vec3(0.,1.,0.));vec3 hc=h.a>.01?airlight(h.rgb/max(h.a,.01),p,R,min(D*.4,1500.))*h.a:h.rgb;c=c*(1.-F*h.a)+hc*F;}
else if(uSSR>.5&&t.a<-.004){float F=-t.a;vec2 nn=(texture(uN3,vec3(p.xz/19.+uT*.02,uT*.04)).gb-vec2(.45,.5))*(uWet>.5&&p.y>1.5?.025:.085)*smoothstep(3000.,300.,D);vec3 R=reflect(rd,normalize(vec3(nn.x,1.,nn.y)));R.y=abs(R.y);float jt=ign(gl_FragCoord.xy+uFrm*3.77);float L=max(60.,min(D*2.2,3200.));float lt=0.;vec4 hit=vec4(0.);vec2 hu=vec2(0.);bool ok=false;float ht=0.;
for(int i=0;i<30;i++){float f=(float(i)+jt)/30.;float tt=L*f*f+.4;vec4 q=uPV*vec4(p+R*tt,1.);if(q.w<=0.)break;vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float sd=lin(texture2D(tDepth,u).r);float df=q.w-sd;if(df>.15&&df<max((tt-lt)*2.2,3.+tt*.03)){float a0=lt,b0=tt;for(int k=0;k<4;k++){float mt=(a0+b0)*.5;vec4 e=uPV*vec4(p+R*mt,1.);vec2 eu=e.xy/e.w*.5+.5;if(e.w>lin(texture2D(tDepth,eu).r)+.1){b0=mt;u=eu;}else a0=mt;}hu=u;ht=tt;ok=texture2D(tDepth,u).r<1.;break;}lt=tt;}
if(ok&&(uWet>.5||texture2D(tCol,hu).a>-.004)){float e=smoothstep(0.,.08,hu.x)*smoothstep(1.,.92,hu.x)*smoothstep(1.,.9,hu.y);vec3 h=texture2D(tCol,hu).rgb;h=airlight(min(h,vec3(14.)),p,R,ht);c=mix(c,h,F*e);}}
vec3 T=airT(uCam,rd,D);c=c*T+skyFog(rd)*(1.-T)*mix(1.,mix(.35,1.32,sh),sk*1.35);}
vec4 k=texture2D(tCloud,vUv);

if(uNie>.5){vec4 e=nieAt(z>=1.?6000.:-v.z);float ph=.55+1.9*pow(max(m,0.),6.)+.5*m*m;vec3 lu=uSunCol*ph*.085*e.r+(uAmb*1.05+vec3(.62,.74,1.)*uFlash*.7)*(1.-e.g)+vec3(1.,.58,.26)*uNight*.05*e.b;bool ar=uCam.y>Y0;if(ar)c=c*e.g+lu;c=c*k.a+k.rgb;if(!ar)c=c*e.g+lu;}
else c=c*k.a+k.rgb;
if(uIris>.004&&rd.y>-.01&&D>900.){/* arcoiris: arco a 42 grados del punto opuesto al sol, y el secundario al reves */float an=degrees(acos(clamp(dot(rd,-uSunT),-1.,1.)));float h1=(an-40.4)/2.2,h2=(53.4-an)/3.4;vec3 ir=vec3(0.);
if(h1>-.6&&h1<1.6){vec3 q=vec3(h1-.86,h1-.5,h1-.16);ir+=exp(-q*q*vec3(9.,11.,12.));}if(h2>-.5&&h2<1.5){vec3 q=vec3(h2-.86,h2-.5,h2-.16);ir+=.32*exp(-q*q*vec3(9.,11.,12.));}
c+=(ir*vec3(1.,.8,1.05)+.10*smoothstep(41.,34.,an))*uIris*(uSunCol*.07+uAmb*.12)*smoothstep(-.01,.08,rd.y)*(.35+.65*(1.-k.a));}
gl_FragColor=vec4(min(max(c,0.),vec3(400.)),1.);}`,
  {
    ...U,
    tCol: { value: null },
    tDepth: { value: null },
    tCloud: { value: null },
    tAO: { value: null },
    tShaft: { value: null },
    uIP: matCloud.uniforms.uIP,
    uCW: matCloud.uniforms.uCW,
    uPV: { value: new THREE.Matrix4() },
    uAPx: { value: new THREE.Vector2() },
    uIPz: { value: new THREE.Vector2() },
    uAOon: { value: 1 },
    uShOn: { value: 1 },
    uSSR: { value: 1 },
    tNie: { value: null },
    uNie: { value: 0 },
    uNPx: { value: new THREE.Vector2() },
    tEsp: { value: null },
    uEsp: { value: 0 },
    uVE: { value: new THREE.Matrix4() },
  },
);

/* --- Antialiasing temporal con recorte por varianza --- */
const matTAA = pass(
  `uniform sampler2D tCur,tHist,tDepth;uniform mat4 uIP,uNVP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform vec2 uPx;uniform float uRst,uNear;
vec3 Y(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 iY(vec3 c){float t=c.x-c.z;vec3 r=vec3(t+c.y,c.x+c.z,t-c.y);r=max(r,0.);return r/max(1.-max(r.r,max(r.g,r.b)),.0025);}
vec3 cat(vec2 u){vec2 s=1./uPx,p=u*s,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o=w2/w12;vec2 t0=(c-1.)*uPx,t3=(c+2.)*uPx,t1=(c+o)*uPx;vec3 r=texture2D(tHist,vec2(t1.x,t0.y)).rgb*w12.x*w0.y+texture2D(tHist,vec2(t0.x,t1.y)).rgb*w0.x*w12.y+texture2D(tHist,t1).rgb*w12.x*w12.y+texture2D(tHist,vec2(t3.x,t1.y)).rgb*w3.x*w12.y+texture2D(tHist,vec2(t1.x,t3.y)).rgb*w12.x*w3.y;float w=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(r/w,0.);}
void main(){vec3 c0=texture2D(tCur,vUv).rgb;if(uRst>.5){gl_FragColor=vec4(c0,1.);return;}vec3 c=Y(c0),m1=c,m2=c*c;float zm=texture2D(tDepth,vUv).r;vec2 zo=vec2(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec2 o=vec2(x,y)*uPx;vec3 s=Y(texture2D(tCur,vUv+o).rgb);m1+=s;m2+=s*s;float d=texture2D(tDepth,vUv+o).r;if(d<zm){zm=d;zo=o;}}
m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.))*1.25;vec4 v=uIP*vec4((vUv+zo)*2.-1.,min(zm,.999999)*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 w=uCam+uCW*v.xyz;vec4 a=uNVP*vec4(w,1.),b=uPVP*vec4(w,1.);vec2 vel=(a.xy/a.w-b.xy/b.w)*.5;if(D<uNear)vel=vec2(0.);vec2 h=vUv-vel;if(h.x<0.||h.y<0.||h.x>1.||h.y>1.||b.w<=0.){gl_FragColor=vec4(c0,1.);return;}
vec3 H=Y(cat(h));vec3 q=(H-m1)/max(sg,1e-4);float mx=max(abs(q.x),max(abs(q.y),abs(q.z)));if(mx>1.)H=m1+(H-m1)/mx;float k=D<uNear?.8:.91;gl_FragColor=vec4(iY(mix(c,H,k)),1.);}`,
  {
    tCur: { value: null },
    tHist: { value: null },
    tDepth: { value: null },
    uIP: matCloud.uniforms.uIP,
    uCW: matCloud.uniforms.uCW,
    uNVP: { value: new THREE.Matrix4() },
    uPVP: { value: new THREE.Matrix4() },
    uCam: U.uCam,
    uPx: { value: new THREE.Vector2() },
    uRst: { value: 1 },
    uNear: { value: 34 },
  },
);
/* --- Exposicion automatica (1x1) --- */
const matEx = pass(
  `uniform sampler2D tCol,tPrev;uniform float uK;void main(){float s=0.,w=0.;for(int y=0;y<12;y++)for(int x=0;x<16;x++){vec2 u=(vec2(x,y)+.5)/vec2(16.,12.);float l=dot(min(texture2D(tCol,u).rgb,vec3(6.)),vec3(.25,.6,.15));float k=exp(-dot(u-.5,u-.5)*4.);s+=log(max(l,.0008))*k;w+=k;}float a=exp(s/w);float p=texture2D(tPrev,vec2(.5)).r;gl_FragColor=vec4(p<=0.?a:mix(p,a,uK));}`,
  { tCol: { value: null }, tPrev: { value: null }, uK: { value: 1 } },
);

/* --- Desenfoque de movimiento por reproyeccion --- */
const matMB = pass(
  GL_COMMON +
    `uniform sampler2D tCol,tDepth;uniform mat4 uIP,uPVP;uniform mat3 uCW;uniform vec3 uCam;uniform float uK,uNear;
void main(){float z=texture2D(tDepth,vUv).r;vec4 v=uIP*vec4(vUv*2.-1.,min(z,.99999)*2.-1.,1.);v.xyz/=v.w;float D=length(v.xyz);vec3 w=uCam+uCW*v.xyz;vec4 q=uPVP*vec4(w,1.);vec2 vel=(vUv-(q.xy/q.w*.5+.5))*uK;if(q.w<=0.)vel=vec2(0.);float l=length(vel);vel*=min(1.,.05/max(l,1e-6));vel*=smoothstep(uNear,uNear*2.2,D);
vec3 c=texture2D(tCol,vUv).rgb;if(l<.0006){gl_FragColor=vec4(c,1.);return;}float j=ign(gl_FragCoord.xy)-.5,wt=1.;for(int i=1;i<=6;i++){for(int s=-1;s<2;s+=2){vec2 o=vUv+vel*float(s)*(float(i)+j)/12.;float dz=texture2D(tDepth,o).r;vec4 e=uIP*vec4(o*2.-1.,dz*2.-1.,1.);float ld=-e.z/e.w;float k=smoothstep(uNear*.8,uNear*1.5,ld)+.0001;c+=min(texture2D(tCol,o).rgb,vec3(24.))*k;wt+=k;}}gl_FragColor=vec4(c/wt,1.);}`,
  {
    uSky: U.uSky,
    uSun: U.uSun,
    uSunCol: U.uSunCol,
    uNight: U.uNight,
    uT: U.uT,
    tCol: { value: null },
    tDepth: { value: null },
    uIP: matCloud.uniforms.uIP,
    uCW: matCloud.uniforms.uCW,
    uPVP: { value: new THREE.Matrix4() },
    uCam: U.uCam,
    uK: { value: 1 },
    uNear: { value: 40 },
  },
);

/* --- Lente: desenfoque por profundidad para las fotos --- */
const matDof = pass(
  `uniform sampler2D tCol,tDepth;uniform vec2 uIPz,uPx;uniform float uF,uA,uR;
float zl(vec2 u){return min(uIPz.y/((texture2D(tDepth,u).r*2.-1.)+uIPz.x),9000.);}float coc(float z){return clamp(abs(1./uF-1./z)*uA,0.,1.)*uR;}
void main(){float z=zl(vUv),c0=coc(z);vec3 c=texture2D(tCol,vUv).rgb;float w=1.;float r=.6;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;for(int i=0;i<90;i++){if(r>uR)break;a+=2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*r*uPx;float zs=zl(u),s=coc(zs);if(zs>z)s=min(s,c0*2.);float m=smoothstep(r-.6,r+.6,s);vec3 t=min(texture2D(tCol,u).rgb,vec3(30.));c+=mix(c/w,t,m);w+=1.;r+=uR*uR/(180.*r);}gl_FragColor=vec4(c/w,1.);}`,
  {
    tCol: { value: null },
    tDepth: { value: null },
    uIPz: { value: new THREE.Vector2() },
    uPx: { value: new THREE.Vector2() },
    uF: { value: 20 },
    uA: { value: 1 },
    uR: { value: 8 },
  },
);
/* --- Bloom emisivo (cadena de mips) --- */
const matBD = pass(
  `uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(60.));}
void main(){vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2));vec3 e=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));vec3 c=s(vec2(0))*.125+a*.125+b*.03125+e*.0625;
if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4)/(1.+l*.05);}gl_FragColor=vec4(c,1.);}`,
  { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } },
);
const matBU = pass(
  `uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(t,vUv+o*px).rgb;vec2 q=i<2?vec2(i==0?-1.:1.,0.):vec2(0.,i==2?-1.:1.);c+=texture2D(t,vUv+q*px).rgb*2.;}gl_FragColor=vec4(c/16.*k,1.);}`,
  { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
  { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
);
/* --- Salida: exposicion automatica, ACES, aire caliente, gotas, viñeta, vision bajo G --- */
const matOut = pass(
  `uniform sampler2D tCol,tBloom,tEx;uniform highp sampler3D uN3;uniform float uExp,uKey,uG,uHurt,uTm,uBl,uAsp,uT,uHeatK,uDrop;uniform vec3 uFl;uniform vec4 uHeat,uFo,uFv;uniform sampler2D tDepth;uniform vec2 uIPz;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec2 drops(vec2 u,float n,float sp){u.x*=uAsp;vec2 g=u*n;g.y+=uT*sp;vec2 i=floor(g),f=fract(g)-.5;vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5);f-=(h.xy-.5)*.6;float r=.06+.16*h.z,l=length(f*vec2(1.,.8));float life=fract(uT*.35+h.x*7.);return f*smoothstep(r,r*.4,l)*smoothstep(1.,.4,life)*step(.45,h.y);}
void main(){vec2 uv=vUv,q=vUv-.5;
if(uHeatK>0.){vec2 a=vec2(uAsp,1.),p=(vUv-uHeat.xy)*a,d=(uHeat.zw-uHeat.xy)*a;float L=dot(d,d);float t=clamp(dot(p,d)/max(L,1e-6),0.,1.);float w=sqrt(L)*(.13+.16*t)+.006;float k=smoothstep(w,0.,length(p-d*t))*smoothstep(0.,.12,t)*(1.-t);vec3 n=texture(uN3,vec3(vUv*vec2(uAsp,1.)*2.6,uT*1.1)).gba;uv+=(n.xy-n.yz)*k*.03*uHeatK;}
if(uDrop>0.){vec2 o=drops(vUv,9.,.12)+drops(vUv+.37,19.,.3)*.6;float zz=uIPz.y/((texture2D(tDepth,vUv).r*2.-1.)+uIPz.x);uv+=o*.28*uDrop*smoothstep(18.,24.,zz);}
vec3 c=texture2D(tCol,uv).rgb;c+=texture2D(tBloom,uv).rgb*uBl;
if(uFl.z>0.){vec2 s=uFl.xy;vec3 g=vec3(0.);for(int i=0;i<4;i++){float f=float(i);vec2 p=mix(s,1.-s,.55+f*.32);float r=.02+.028*mod(f*1.7,2.);float d=length((vUv-p)*vec2(uAsp,1.));g+=vec3(.6+.4*sin(f*2.),.7,.5+.4*cos(f*3.))*smoothstep(r,r*.75,d)*.018;}c+=g*uFl.z;}
float ex=texture2D(tEx,vec2(.5)).r;float e=uExp*clamp(pow(uKey/max(ex*uExp,.001),.5),.6,1.75);
if(uFv.w>.5)e*=uFv.z;c=aces(c*e);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);float r=length(q*vec2(uAsp*.8,1.));c*=1.-smoothstep(.35,1.05,r)*.34;
float g=smoothstep(1.02-uG*1.05,1.32-uG*1.05,r+uG*.35);c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),clamp(uG*1.2,0.,1.));c*=1.-g*clamp(uG*1.6,0.,1.);c=mix(c,vec3(.6,.02,.0),uHurt*smoothstep(.3,.95,r)*.6);
if(uFv.w>.5){float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uFo.x);c=clamp((c-.5)*uFo.y+.5,0.,1.);float tl=dot(c,vec3(.299,.587,.114));vec3 co=mix(vec3(-.03,.012,.05),vec3(.045,.012,-.05),smoothstep(.15,.75,tl));vec3 wa=vec3(.055,.018,-.06);c+=uFo.z>1.5?vec3(-.052,-.006,.062):uFo.z>0.?co*uFo.z*1.5:wa*-uFo.z;c=mix(vec3(uFo.w)*vec3(1.,.95,.9),vec3(1.),c);c*=1.-uFv.x*smoothstep(.3,1.05,r);vec2 gp=floor(vUv*vec2(uAsp,1.)*900.);c+=(fract(sin(dot(gp,vec2(12.98,78.23)))*43758.5)-.5)*uFv.y*2.;c=clamp(c,0.,1.);}
c+=(fract(sin(dot(gl_FragCoord.xy+uTm,vec2(12.98,78.23)))*43758.5)-.5)*.009;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
  {
    tCol: { value: null },
    tBloom: { value: null },
    tEx: { value: null },
    uN3: U.uN3,
    uT: U.uT,
    uExp: { value: 1 },
    uKey: { value: 0.3 },
    uG: { value: 0 },
    uHurt: { value: 0 },
    uTm: { value: 0 },
    uBl: { value: 0.09 },
    uAsp: { value: 1.7 },
    uFl: { value: V3(0, 0, 0) },
    uHeat: { value: new THREE.Vector4() },
    uHeatK: { value: 0 },
    uFo: { value: new THREE.Vector4(1, 1, 0, 0) },
    uFv: { value: new THREE.Vector4(0, 0, 1, 0) },
    uDrop: { value: 0 },
    tDepth: { value: null },
    uIPz: { value: new THREE.Vector2() },
  },
);
/* nitidez adaptativa al contraste (compensa el suavizado temporal) */
const matSharp = pass(
  `uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 e=texture2D(t,vUv).rgb,a=texture2D(t,vUv+vec2(0.,px.y)).rgb,b=texture2D(t,vUv-vec2(0.,px.y)).rgb,c=texture2D(t,vUv+vec2(px.x,0.)).rgb,d=texture2D(t,vUv-vec2(px.x,0.)).rgb;vec3 mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec3 w=sqrt(clamp(min(mn,1.-mx)/max(mx,.001),0.,1.))*-k;gl_FragColor=vec4(clamp((e+(a+b+c+d)*w)/(1.+4.*w),0.,1.),1.);}`,
  { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.17 } },
);
