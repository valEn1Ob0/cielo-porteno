/* --- Niebla volumetrica: una capa baja que se recorre a lo largo de la linea de vista ---
   La densidad sale del ruido 3D y baja con la altura. La luz del sol llega solo donde no hay edificios ni nubes delante.
   Salida: r = luz de sol dispersada, g = transparencia, b = resplandor de la ciudad, a = distancia (para no manchar bordes) */
const GL_NIE = `uniform float uMist;
float nieD(vec3 p,float hs){if(p.y<-1.)return 0.;float n=texture(uN3,vec3((p.xz+uWind*.35)/520.,p.y/260.+uT*.004)).g*.65+texture(uN3,vec3((p.xz+uWind*.6)/150.,p.y/90.-uT*.006)).b*.35;return exp(-max(p.y,0.)/hs)*(.25+1.7*smoothstep(.30,.72,n));}`;
const matNiebla = pass(
  GL_COMMON +
    GL_CLOUD +
    GL_ZP +
    GL_NIE +
    `uniform mat3 uCW;uniform vec3 uCam;uniform float uFrm;uniform sampler2D uBake,uSdf;uniform int uPas;
void main(){vec3 v=vpos(vUv);float z=texture2D(tDepth,vUv).r,D=z>=1.?12000.:length(v);vec3 rd=normalize(uCW*v);float ad=clamp((z>=1.?6000.:-v.z)/6000.,0.,1.);
float hs=mix(16.,34.,uMist),H=hs*4.6,t0=0.,t1=D;float iy=1./(abs(rd.y)<1e-4?1e-4:rd.y);
if(uCam.y>H){if(rd.y>=0.){gl_FragColor=vec4(0.,1.,0.,ad);return;}t0=(H-uCam.y)*iy;}else if(rd.y>0.)t1=min(t1,(H-uCam.y)*iy);
if(rd.y<0.)t1=min(t1,-(uCam.y+1.)*iy);t1=min(t1,t0+7000.);if(t1<=t0){gl_FragColor=vec4(0.,1.,0.,ad);return;}
float L=t1-t0,j=ign(gl_FragCoord.xy+uFrm*5.17),n=float(uPas),T=1.,S=0.,C=0.;vec2 sl=uSun.xz/max(uSun.y,.06);
for(int i=0;i<32;i++){if(i>=uPas||T<.01)break;float a=float(i)/n,b=float(i+1)/n;a=a*a*.75+a*.25;b=b*b*.75+b*.25;float s=(b-a)*L,t=t0+L*mix(a,b,j);vec3 p=uCam+rd*t;float d=nieD(p,hs);if(d<.001)continue;
vec2 su=p.xz/16384.+.5;float sd=texture2D(uSdf,su).r;d*=mix(1.35,.8,smoothstep(-60.,260.,sd));
float Ts=exp(-d*uMist*.0052*s);vec2 g=(p.xz-sl*max(p.y-4.,0.))/16384.+.5;float li=(1.-texture2D(uBake,g).r*.9)*cloudSh(p);
S+=T*(1.-Ts)*li;C+=T*(1.-Ts)*smoothstep(0.,300.,sd);T*=Ts;}
gl_FragColor=vec4(S,T,C,ad);}`,
  {
    ...U,
    tDepth: { value: null },
    uIP: matCloud.uniforms.uIP,
    uCW: matCloud.uniforms.uCW,
    uPas: { value: 16 },
  },
);
