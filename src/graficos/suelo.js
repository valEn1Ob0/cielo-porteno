/* --- Conurbano pintado: misma trama que las manzanas modeladas, con lotes, techos, patios, arboles y sombras --- */
const GL_SUB = `uniform vec3 uSun;float hsh(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13))*1274126177u;return float(h^(h>>16))/4294967296.;}
float vns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 a=ivec2(i);return mix(mix(hsh(a),hsh(a+ivec2(1,0)),f.x),mix(hsh(a+ivec2(0,1)),hsh(a+ivec2(1,1)),f.x),f.y);}
const vec4 ZN[${ZON.length}]=vec4[${ZON.length}](${ZON.map((z) => `vec4(${z[0].toFixed(1)},${z[1].toFixed(1)},${z[2].toFixed(3)},${z[3].toFixed(1)})`).join(',')});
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
  const seg = 320,
    L = 30000,
    g = new THREE.PlaneGeometry(L, L, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, landH(p.getX(i), p.getZ(i)));
  const m = new THREE.MeshStandardMaterial({
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 60,
    roughness: 0.9,
  });
  m.userData.u = { uGa: { value: ga }, uGn: { value: gn }, uCap: { value: G.capTex } };
  patch(
    m,
    'ground',
    'varying vec3 vWp;',
    { begin_vertex: 'vec3 transformed=position;vWp=position;' },
    GL_BAKE + `uniform sampler2D uSdf,uCap;uniform highp sampler2DArray uGa,uGn;float gR,gP,gNl;vec3 gN;` + GL_SUB,
    {
      dithering_fragment: GL_WETA,
      map_fragment: `crat(vWp.xz);vec2 suv=vWp.xz/16384.+.5;float sd=texture2D(uSdf,suv).r;if(sd<-1.5)discard;vec2 q=vWp.xz;vec2 cp2=texture2D(uCap,suv).rg;float cap=cp2.r;
vec4 as=texture(uGa,vec3(q/14.,0.));float pud=smoothstep(.5,.66,texture(uGn,vec3(q/47.,3.)).b*.35+texture(uGa,vec3(q/83.,3.)).g*2.4);vec4 nn=texture(uGn,vec3(q/14.,0.));vec3 far=texture(uGa,vec3(q/190.,0.)).rgb;vec3 c=as.rgb*(.8+far*5.)*.95;
float far2=1.-smoothstep(.4,.6,cp2.g);gNl=0.;if(far2>.003){vec4 su=suburb(q,c,sd);c=mix(c,su.rgb,far2);gNl=su.a*far2;nn=mix(nn,vec4(.5,.5,.88,0.),far2);}
float shore=smoothstep(6.,3.5,sd)*cap;c=mix(c,texture(uGa,vec3(q/9.,2.)).rgb*.85,shore);nn=mix(nn,texture(uGn,vec3(q/9.,2.)),shore);
diffuseColor.rgb=c*mix(1.,.5,uWet);gR=mix(nn.b,mix(.38,.08,pud),uWet);gN=vec3((nn.xy*2.-1.)*(1.-uWet*mix(.6,.97,pud)),1.);gP=mix(.3,1.,pud);`,
      roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.3,1.);',
      normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.6);',
      lights_fragment_end: GL_LIT,
      aomap_fragment:
        'reflectedLight.indirectDiffuse*=mix(1.25,1.05,cap);totalEmissiveRadiance+=vec3(1.,.5,.17)*uNight*gNl+vec3(1.,.74,.44)*uNight*.062*cp2.g*(.45+texture(uGa,vec3(q/37.,1.)).g*5.);',
    },
  );
  const me = new THREE.Mesh(g, m);
  me.receiveShadow = true;
  me.userData.sinReflejo = true;
  /* bajo el rio no se ve: esos triangulos ni se mandan */
  trocear(me, 3750, 4, (x, z) => coastDist(x, z) > -160);
}
/* --- Manzanas: veredas, parques, patios --- */
function makeBlocks(ga, gn) {
  const pos = [],
    ed = [];
  const push = (x, z, e, d, t) => {
    pos.push(x, landH(x, z) + 0.28, z);
    ed.push(e, d, t);
  };
  for (const b of CITY.blocks) {
    const p = b.p,
      n = p.length / 2,
      i0 = b.i,
      s = i0.a > 0 ? 1 : -1;
    let ok = (b.t !== 1 && b.t !== 5 && b.t !== 6) || n < 9;
    const cx = i0.cx,
      cz = i0.cz,
      T = b.t;
    for (let i = 0; i < n && ok; i++) {
      const j = (i + 1) % n;
      if (((p[i * 2] - cx) * (p[j * 2 + 1] - cz) - (p[j * 2] - cx) * (p[i * 2 + 1] - cz)) * s <= 0) ok = false;
    }
    if (ok) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          ax = p[i * 2],
          az = p[i * 2 + 1],
          bx = p[j * 2],
          bz = p[j * 2 + 1],
          d = Math.abs((bx - ax) * (az - cz) - (ax - cx) * (bz - az)) / Math.hypot(bx - ax, bz - az);
        const tri = [
          [cx, cz, d],
          [ax, az, 0],
          [bx, bz, 0],
        ];
        if (s > 0) tri.reverse();
        tri.forEach((q) => push(q[0], q[1], q[2], T, i0.cx));
      }
    } else {
      const c = [];
      for (let i = 0; i < n; i++) c.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
      const f = THREE.ShapeUtils.triangulateShape(c, []);
      for (const t of f) {
        const q = t.map((k) => c[k]);
        const cr = (q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[2].x - q[0].x) * (q[1].y - q[0].y);
        if (cr > 0) q.reverse();
        q.forEach((v) => push(v.x, v.y, 60, T, i0.cx));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(ed, 3));
  const nn = new Int8Array(pos.length);
  for (let i = 1; i < nn.length; i += 3) nn[i] = 127;
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  m.userData.u = { uGa: { value: ga }, uGn: { value: gn } };
  patch(
    m,
    'blocks',
    'attribute vec3 aE;varying vec3 vWp;varying vec3 vE;',
    { begin_vertex: 'vec3 transformed=position;vWp=position;vE=aE;' },
    GL_BAKE + 'uniform highp sampler2DArray uGa,uGn;varying vec3 vE;float gR,gP;vec3 gN;',
    {
      dithering_fragment: GL_WETA,
      map_fragment: `crat(vWp.xz);vec2 q=vWp.xz;float ty=floor(vE.y+.5);float w=fwidth(vE.x)+.02;float inn=smoothstep(2.3-w,2.3+w,vE.x);float seed=fract(sin(floor(vE.z)*.137)*4375.5);
vec4 A,N;vec3 gc=texture(uGa,vec3(q/11.,1.)).rgb;gc=mix(gc,vec3(dot(gc,vec3(.4,.5,.1)))*vec3(1.02,1.02,.8),.42)*(.36+dot(texture(uGa,vec3(q/310.,1.)).rgb,vec3(3.2)));gc=mix(gc,gc*vec3(1.25,1.08,.85),smoothstep(.09,.2,texture(uGa,vec3(q/230.,3.)).g)*.3);
vec4 sw=texture(uGa,vec3(q/9.,2.)),sn=texture(uGn,vec3(q/9.,2.));
if(ty<.5){vec3 co=vec3(dot(texture(uGa,vec3(q/7.,2.)).rgb,vec3(.34)))*mix(vec3(.62,.57,.50),vec3(.74,.40,.29),step(.72,fract(seed*7.3+floor(texture(uGa,vec3(q/90.,3.)).g*21.)*.37)));co*=.7+2.6*texture(uGa,vec3(q/21.,0.)).r;float gg=.9*smoothstep(.40,.52,texture(uGa,vec3(q/64.+seed,3.)).r*2.2+seed*.22);A.rgb=mix(co,gc*.9,gg);N=mix(texture(uGn,vec3(q/7.,2.)),texture(uGn,vec3(q/11.,1.)),gg);}
else if(ty<1.5||ty>3.5){A.rgb=gc;N=texture(uGn,vec3(q/11.,1.));if(ty>5.5){A.rgb=mix(gc,sw.rgb*.9,.55);}if(ty>3.5&&ty<4.5)inn=smoothstep(.5,.9,vE.x);if(ty>4.5&&ty<5.5)A.rgb*=vec3(1.12,1.05,.95);}
else if(ty<2.5){float k=smoothstep(.1,.24,texture(uGa,vec3(q/260.,3.)).g);A.rgb=mix(texture(uGa,vec3(q/18.,3.)).rgb,gc,k);N=texture(uGn,vec3(q/18.,3.));}
else {A.rgb=texture(uGa,vec3(q/12.,3.)).rgb*vec3(.9,.8,.75);N=texture(uGn,vec3(q/12.,3.));}
diffuseColor.rgb=mix(sw.rgb*.92,A.rgb,inn);if(ty<.5){float dv=distance(cameraPosition,vWp),cp=texture(uGa,vec3(q/5.3,1.)).g*4.+texture(uGa,vec3(q/19.,3.)).g*2.;float cm=smoothstep(4.4,1.2,vE.x)*smoothstep(1.0,1.35,cp)*smoothstep(900.,1700.,dv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.075,.024),cm*.85);}N=mix(sn,N,inn);gP=(1.-inn)*.55;gR=mix(N.b,.3,uWet*(1.-inn*.6));diffuseColor.rgb*=mix(1.,.62,uWet);gN=vec3((N.xy*2.-1.)*(1.-uWet*.5),1.);`,
      roughnessmap_fragment: 'float roughnessFactor=clamp(gR,.4,1.);',
      normal_fragment_maps: 'normal=normalize(normal+mat3(viewMatrix)*vec3(gN.x,0.,-gN.y)*.7);',
      lights_fragment_end: GL_LIT,
      aomap_fragment:
        'if(vE.y<.5||vE.y>2.5&&vE.y<3.5)reflectedLight.indirectDiffuse*=.68;reflectedLight.indirectDiffuse*=1.5;if(vE.y<.5)totalEmissiveRadiance+=vec3(1.,.76,.48)*uNight*(.10*smoothstep(4.,0.,vE.x)+.006);',
    },
  );
  const me = new THREE.Mesh(g, m);
  me.receiveShadow = true;
  me.userData.sinReflejo = true;
  trocear(me, 2048);
}
