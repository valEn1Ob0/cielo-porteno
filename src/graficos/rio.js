/* --- Rio de la Plata: olas de Gerstner --- */
/* red de luz que dibuja la superficie ondulada: lineas finas donde dos ruidos se igualan */
const GL_CAUS = `float caus(vec2 p,float t){vec2 a=p/19.,b=vec2(p.y,-p.x)/15.;float n=textureLod(uN3,vec3(a+t*.011,t*.021),0.).b,m=textureLod(uN3,vec3(b-t*.013,.5-t*.017),0.).b,o=textureLod(uN3,vec3(p/9.+t*.02,t*.03),0.).g;float l=1.-abs(n-m)*5.5-abs(o-.5)*.7;return pow(clamp(l,0.,1.),3.);}`;
const WAVES = [
  [0.95, 0.31, 88, 0.42, 0.22],
  [0.72, 0.69, 53, 0.27, 0.25],
  [0.99, -0.12, 34, 0.17, 0.28],
  [0.45, 0.89, 21, 0.1, 0.3],
  [0.86, -0.5, 13, 0.06, 0.32],
  [0.2, 0.98, 8.2, 0.035, 0.32],
  [-0.4, 0.9, 5.1, 0.02, 0.3],
];
function makeWater() {
  const nr = 190,
    na = 220,
    pos = [],
    idx = [];
  for (let i = 0; i <= nr; i++) {
    const r = 1.5 * Math.pow(17000 / 1.5, i / nr);
    for (let j = 0; j < na; j++) {
      const a = (j / na) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < na; j++) {
      const a = i * na + j,
        b = i * na + ((j + 1) % na),
        c = a + na,
        d = b + na;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const N = WAVES.length;
  const W = `const int NW=${N};vec4 wv(int i){${WAVES.map((w, i) => {
    const l = Math.hypot(w[0], w[1]);
    return `if(i==${i})return vec4(${(w[0] / l).toFixed(4)},${(w[1] / l).toFixed(4)},${(6.28318 / w[2]).toFixed(5)},${w[3].toFixed(4)});`;
  }).join('')}return vec4(1.,0.,1.,0.);}\nfloat wq(int i){return ${'float(i)*.02+.62'};}\n`;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uCc: { value: V3(0, 0, 0) },
      uOn: { value: ONDAS.u },
      uOnN: { value: 0 },
      uEsT: { value: null },
      uEsP: { value: ESM.u },
    },
    vertexShader: `uniform vec3 uCc;uniform float uT,uMar;uniform sampler2D uSdf;varying vec3 vW;varying vec2 vP;${W}
void main(){vec2 p=position.xz+uCc.xz;vP=p;float r=length(position.xz);float sh=clamp(-texture2D(uSdf,p/16384.+.5).r/60.,.12,1.);vec3 d=vec3(p.x,0.,p.y);
for(int i=0;i<NW;i++){vec4 w=wv(i);float A=w.w*uMar*sh*smoothstep(1.,.3,r*w.z*.028);float f=w.z*dot(w.xy,p)-sqrt(9.8*w.z)*uT*1.25;d.xz+=w.xy*A*wq(i)*cos(f)*1.4;d.y+=A*sin(f);}
vW=d;gl_Position=projectionMatrix*viewMatrix*vec4(d,1.);}`,
    fragmentShader:
      GL_COMMON +
      `uniform sampler2D uSdf,uEsT;uniform vec4 uEsP;uniform float uMar;uniform vec3 uCam,uAmb;uniform float uStorm;uniform highp sampler3D uN3;uniform vec4 uOn[6];uniform int uOnN;varying vec3 vW;varying vec2 vP;${W}${GL_CAUS}
void main(){float sd=texture2D(uSdf,vP/16384.+.5).r;if(sd>3.)discard;vec3 V=uCam-vW;float D=length(V);V/=D;float px=D*.0011/max(V.y,.05);float sh=clamp(-sd/60.,.12,1.);
vec2 n=vec2(0.);float J=1.,rv=.0;for(int i=0;i<NW;i++){vec4 w=wv(i);float f=w.z*dot(w.xy,vP)-sqrt(9.8*w.z)*uT*1.25,k=smoothstep(3.2,.8,px*w.z),a=w.z*w.w*uMar*sh;n+=w.xy*a*cos(f)*k;J-=wq(i)*1.4*a*sin(f)*k;rv+=a*a*(1.-k)*.5;}
float t=uT*.05;vec3 r1=texture(uN3,vec3(vP/31.+t,t*.7)).gba,r2=texture(uN3,vec3(vP.yx/9.1-t*1.7,t)).gba,r3=texture(uN3,vec3(vP/410.+t*.05,.3)).gba;float k1=smoothstep(5.,.4,px*.6),k2=smoothstep(2.,.2,px);
vec2 e1=vec2(.012,0.);vec3 q1=vec3(vP/31.+t,t*.7),q2=vec3(vP.yx/9.1-t*1.7,t);
n+=vec2(texture(uN3,q1+e1.xyy).g-r1.x,texture(uN3,q1+e1.yxy).g-r1.x)*1.5*k1+vec2(texture(uN3,q2+e1.yxy).g-r2.x,texture(uN3,q2+e1.xyy).g-r2.x)*1.1*k2;float gust=smoothstep(.3,.75,r3.x);rv+=.0035*(1.-k1)+.0025*(1.-k2);rv*=.6+gust;n*=(.55+.6*gust)*(1.+uStorm*.7);if(uStorm>.5){vec2 rp=vP*1.6;vec2 rc=floor(rp);float rh=h12(rc+floor(uT*5.+h12(rc)*9.));vec2 rf=fract(rp)-.5;float rr=length(rf);n+=rf*smoothstep(.45,.2,rr)*smoothstep(.05,.2,rr)*step(.6,rh)*1.6*k2;}
/* golpes en el agua: anillo que se abre, mancha revuelta y espuma que se deshace */
float fg=0.;for(int i=0;i<6;i++){if(i>=uOnN)break;vec4 o=uOn[i];vec2 dl=vP-o.xy;float r=length(dl),s=o.w,a=o.z,R=2.5*sqrt(s)+(1.-exp(-a*.5))*9.*sqrt(s);if(r>R+a*9.+26.)continue;float fr=a*9.;
n+=dl/max(r,.5)*cos((r-fr)*.9)*exp(-abs(r-fr)/(5.+a))*exp(-a*.42)*min(s,1.6)*.32;
float no=textureLod(uN3,vec3(vP/7.5,a*.05+float(i)*.31),0.).g*.6+textureLod(uN3,vec3(vP/2.6,a*.09),0.).b*.4;fg=max(fg,smoothstep(R,R*.35,r+(no-.5)*R*.9)*smoothstep(.18+a*.035,.55+a*.03,no+.22*exp(-a*.8))*exp(-a*.1)*min(1.,s*1.6));}
/* estelas del mapa de espuma */
if(uEsP.w>.5){vec2 eu=(vP-uEsP.xy)*uEsP.z+.5,eb=min(eu,1.-eu);float en=smoothstep(0.,.05,min(eb.x,eb.y));if(en>0.){vec4 et=textureLod(uEsT,eu,0.);float eq=et.r*en;n*=1.-.55*et.g*en*k2;if(eq>.01){float no=textureLod(uN3,vec3(vP/8.5,uT*.03),0.).g*.6+textureLod(uN3,vec3(vP/2.3,uT*.05),0.).b*.4;fg=max(fg,mix(eq*.7,max(smoothstep(.70-eq*.55,1.02-eq*.55,no+.12),eq*.22),k2)*min(1.,eq*1.7));}}}
vec3 N=normalize(vec3(-n.x,1.,-n.y));float nv=max(dot(N,V),.02);float a2=clamp(.0011+rv*1.9,.0011,.25);
float F=.02+.98*pow(1.-nv,5.)/(1.+4.*sqrt(a2)*(1.-nv));vec3 R=reflect(-V,N);R.y=abs(R.y)+.012+sqrt(a2)*.22;vec3 sky=skyAt(normalize(R));
vec3 L=uSun,Hh=normalize(L+V);float nh=max(dot(N,Hh),0.),nl=max(dot(N,L),0.);float dd=nh*nh*(a2-1.)+1.;float Dg=a2/(PI*dd*dd);float vis=.25/max(mix(nl,1.,.12)*mix(nv,1.,.12),.02);vec3 spec=uSunCol*min(Dg*vis,90.)*nl*(.02+.98*pow(1.-max(dot(V,Hh),0.),5.));
/* agua marron cargada de sedimento, mas verde-gris mar adentro */
float off=smoothstep(200.,3800.,-sd);vec3 body=mix(vec3(.104,.079,.050),vec3(.062,.064,.052),off);body=mix(body,vec3(.058,.056,.040),.45*smoothstep(-34.,-4.,sd));
vec3 dif=body*(uSunCol*max(L.y,0.)*.32+uAmb*1.05);
/* luz que atraviesa la cresta de la ola cuando el sol esta detras */float cre=smoothstep(.05,.75,vW.y)*k1;dif+=uSunCol*vec3(.050,.064,.036)*pow(max(dot(-V,normalize(vec3(L.x,L.y*.35,L.z))),0.),3.)*(.012+cre)*(1.-nv)*1.5;
/* caustica sobre el fondo, solo donde el agua es playa */if(sd>-9.&&D<700.&&uNight<1.)dif*=1.+2.2*caus(vP+N.xz*2.,uT)*smoothstep(-9.,-1.5,sd)*smoothstep(.02,.3,L.y)*(1.-uNight)*(1.-uStorm)*smoothstep(700.,60.,D);vec3 c=mix(dif,sky,F)+spec;
float fo=smoothstep(.62,.36,J+ (r2.x-.5)*.35)*k2;fo+=smoothstep(-4.5,-1.,sd)*smoothstep(.5,.75,r1.x+.2*sin(sd*1.6+uT*1.4))*.3*k1;fo=max(fo,fg);c=mix(c,(uSunCol*max(L.y,.05)*.3+uAmb)*.8,clamp(fo,0.,.88));
c+=vec3(1.,.55,.2)*.05*uNight*smoothstep(-160.,0.,sd)*F;
gl_FragColor=vec4(c,-clamp(F,.001,1.));}`,
  });
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false;
  me.userData.sinReflejo = true;
  scene.add(me);
  G.water = me;
}
