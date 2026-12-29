/* --- Edificios instanciados --- */
const BVS = `attribute vec4 iP,iD,iC;`,
  BPOS = `float ca=cos(iP.w),sa=sin(iP.w);vec3 lp=position*vec3(iD.x,iD.y,iD.z);vec3 transformed=vec3(lp.x*ca-lp.z*sa,lp.y,lp.x*sa+lp.z*ca)+iP.xyz;`;
function boxGeo() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  const idx = Array.from(g.index.array);
  idx.splice(18, 6);
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', g.attributes.position);
  h.setAttribute('normal', g.attributes.normal);
  h.setIndex(idx);
  return h;
}
function makeBuildings(fa, fn, ga) {
  const base = boxGeo(),
    m = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  m.userData.u = { uFa: { value: fa }, uFn: { value: fn }, uGa: { value: ga } };
  G.bld = [];
  const fh =
    GL_BAKE +
    `uniform float uStorm;uniform vec3 uSun,uAmb;uniform highp sampler2DArray uFa,uFn,uGa;varying vec3 vT,vR;varying vec2 vF,vCS;varying vec4 vC;float gR,gW;vec3 gN;vec3 gE;`;
  const fr = {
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
`,
    roughnessmap_fragment: 'float roughnessFactor=gR;',
    metalnessmap_fragment: 'float metalnessFactor=vR.x<.5?gW*(abs(vC.a*255.-2.)<.5?.72:.35):0.;',
    normal_fragment_maps: `if(vR.x<.5){vec3 tv=normalize(mat3(viewMatrix)*vT),bv=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));normal=normalize(normal+(tv*gN.x+bv*gN.y)*.9);}`,
    emissivemap_fragment: 'totalEmissiveRadiance+=gE;',
    lights_fragment_end: GL_LIT,
    aomap_fragment: `float aoo=vR.x>.5?.95:mix(.52,1.,smoothstep(0.,18.,vWp.y-4.));if(vR.x<.5)reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.05,1.,.9)*directionalLights[0].color*max(uSun.y,0.)*.048*mix(.6,1.,smoothstep(0.,14.,vWp.y-4.));reflectedLight.indirectDiffuse*=aoo*1.5;reflectedLight.indirectSpecular*=aoo*1.15;if(vR.x<.5&&gW>.05){vec3 Vv=normalize(vViewPosition),Rw=(vec4(reflect(-Vv,normal),0.)*viewMatrix).xyz;float fr=pow(1.-max(dot(normal,Vv),0.),4.),f0=st>1.5&&st<2.5?.34:.10;reflectedLight.indirectSpecular+=uAmb*mix(vec3(.55,.56,.55),vec3(1.25,1.4,1.6),smoothstep(-.25,.35,Rw.y))*(f0+(1.-f0)*fr*.8)*gW*aoo*.8;}`,
  };
  /* los edificios rotos usan la misma fachada (destruccion/bloques.js) */
  G.bldPart = { u: m.userData.u, fh, fr };
  patch(
    m,
    'bld',
    BVS + `varying vec3 vWp,vT;varying vec2 vF,vCS;varying vec4 vC;varying vec3 vR;`,
    {
      beginnormal_vertex: `float cb=cos(iP.w),sb=sin(iP.w);vec3 objectNormal=vec3(normal.x*cb-normal.z*sb,normal.y,normal.x*sb+normal.z*cb);`,
      begin_vertex:
        BPOS +
        `vWp=transformed;vC=iC;vR=vec3(step(.5,normal.y),iD.w,iD.y);vec3 tl=abs(normal.x)>.5?vec3(0.,0.,-normal.x):vec3(normal.z,0.,0.);vT=normal.y>.5?vec3(iD.x,0.,iD.z):vec3(tl.x*ca-tl.z*sa,0.,tl.x*sa+tl.z*ca);vCS=vec2(ca,sa);vF=normal.y>.5?lp.xz:vec2(dot(lp,tl)+iD.w*64.,lp.y);`,
    },
    fh,
    fr,
  );
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  patch(dm, 'bldD', BVS, { begin_vertex: BPOS }, '', {});
  for (const c of CITY.chunks) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('normal', base.attributes.normal);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(CITY.P.subarray(c.s * 4, (c.s + c.n) * 4), 4));
    g.setAttribute('iD', new THREE.InstancedBufferAttribute(CITY.D.subarray(c.s * 4, (c.s + c.n) * 4), 4));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(CITY.C.subarray(c.s * 4, (c.s + c.n) * 4), 4, true));
    g.instanceCount = c.n;
    const cx = ((c.c % CHN) - CHN / 2 + 0.5) * CH,
      cz = (((c.c / CHN) | 0) - CHN / 2 + 0.5) * CH;
    g.boundingSphere = new THREE.Sphere(V3(cx, c.top / 2, cz), Math.hypot(CH * 0.72, c.top / 2) + 20);
    const me = new THREE.Mesh(g, m);
    me.customDepthMaterial = dm;
    me.castShadow = me.receiveShadow = true;
    scene.add(me);
    G.bld.push({ me, c, cx, cz });
  }
  /* manzanas simplificadas para la distancia */ {
    const by = new Map();
    for (const q of CITY.pr) {
      const c = chunkOf(q[0], q[1]);
      (by.get(c) || by.set(c, []).get(c)).push(q);
    }
    for (const b of G.bld) {
      const L = by.get(b.c.c);
      if (!L) continue;
      const n = L.length,
        P = new Float32Array(n * 4),
        D = new Float32Array(n * 4),
        C = new Uint8Array(n * 4);
      L.forEach((q, i) => {
        P.set([q[0], landH(q[0], q[1]) - 1, q[1], q[5]], i * 4);
        D.set([q[2], q[4] + 1, q[3], hash2(q[0], q[1])], i * 4);
        C.set([q[6], q[7], q[8], 9], i * 4);
      });
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      g.setAttribute('position', base.attributes.position);
      g.setAttribute('normal', base.attributes.normal);
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4));
      g.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4));
      g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
      g.instanceCount = n;
      g.boundingSphere = b.me.geometry.boundingSphere;
      const me = new THREE.Mesh(g, m);
      me.customDepthMaterial = dm;
      me.castShadow = me.receiveShadow = true;
      me.visible = false;
      scene.add(me);
      b.pr = me;
    }
  }
  /* material para hornear sombras planas */
  G.bakeMat = new THREE.ShaderMaterial({
    uniforms: { uSun: U.uSun },
    vertexShader:
      BVS +
      `uniform vec3 uSun;void main(){${BPOS}float h=max(transformed.y-iP.y-1.,0.);vec2 p=transformed.xz-uSun.xz/max(uSun.y,.06)*h;gl_Position=vec4(p/8192.,0.,1.);}`,
    fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
