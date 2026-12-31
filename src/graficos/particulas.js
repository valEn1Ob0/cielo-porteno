/* --- Particulas simuladas en GPU (estado en texturas flotantes) --- */
const FX = { W: 256, H: 128, i: 0, q: [], on: true };
/* tipos de particula: 0 humo, 1 fuego, 2 chispa, 3 estela, 4 llama, 5 agua, 6 vapor, 7 bengala, 8 polvo, 9 fuegos artificiales (az es el color) */
function initFX() {
  const N = FX.W * FX.H,
    o = {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    };
  FX.a = new THREE.WebGLMultipleRenderTargets(FX.W, FX.H, 3, o);
  FX.b = new THREE.WebGLMultipleRenderTargets(FX.W, FX.H, 3, o);
  FX.sim = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { p0: { value: null }, p1: { value: null }, p2: { value: null }, dt: { value: 0 }, uT: U.uT, uN3: U.uN3 },
    vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;precision highp sampler3D;uniform sampler2D p0,p1,p2;uniform sampler3D uN3;uniform float dt,uT;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(p0,c,0),b=texelFetch(p1,c,0),d=texelFetch(p2,c,0);if(d.x>0.&&a.w<d.x){int t=int(d.z+.5);vec3 v=b.xyz;float dr=t==0?1.1:t==1?2.2:t==2?.35:t==3?2.6:t==4?5.:t==5?.7:t==6?3.:t==7?.5:1.4;float by=t==0?7.:t==1?10.:t==2?-22.:t==3?.4:t==5?-16.:t==7?-9.:t==8?2.:t==9?-7.:0.;float tb=t==0?22.:t==1?26.:t==3?3.:t==8?12.:0.;
v*=exp(-dr*dt);v.y+=by*dt;if(tb>0.){vec3 q=a.xyz/60.+vec3(0.,-uT*.05,d.w);float e=.02;vec4 n0=texture(uN3,q),n1=texture(uN3,q+vec3(e,0,0)),n2=texture(uN3,q+vec3(0,e,0)),n3=texture(uN3,q+vec3(0,0,e));vec3 gx=vec3(n1.g,n2.g,n3.g)-n0.g,gy=vec3(n1.b,n2.b,n3.b)-n0.b;v+=cross(gx,gy)*tb*dt*90.;}
a.xyz+=v*dt;a.w+=dt;if(t==2&&a.y<4.&&v.y<0.){v.y*=-.35;v.xz*=.5;a.y=4.;}b.xyz=v;}o0=a;o1=b;o2=d;}`,
  });
  const cap = 4096;
  FX.cap = cap;
  const g = new THREE.BufferGeometry();
  ['position', 's0', 's1', 's2'].forEach((k, i) => {
    const at = new THREE.BufferAttribute(new Float32Array(cap * (i ? 4 : 3)), i ? 4 : 3);
    at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, at);
  });
  FX.sp = new THREE.Points(
    g,
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'in vec3 position;in vec4 s0,s1,s2;out vec4 a,b,c;void main(){a=s0;b=s1;c=s2;gl_PointSize=1.;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'precision highp float;in vec4 a,b,c;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;void main(){o0=a;o1=b;o2=c;}',
    }),
  );
  FX.sp.frustumCulled = false;
  FX.sps = new THREE.Scene();
  FX.sps.add(FX.sp);
  const q = new THREE.InstancedBufferGeometry();
  q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  q.setIndex([0, 1, 2, 0, 2, 3]);
  q.instanceCount = N;
  FX.mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      p0: { value: null },
      p1: { value: null },
      p2: { value: null },
      tDepth: { value: null },
      uRes: { value: new THREE.Vector2() },
      uIPz: { value: new THREE.Vector2() },
    },
    /* las que se estiran segun su velocidad quedan espejadas: sin esto la placa las descarta */
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquation: THREE.AddEquation,
    vertexShader: `uniform highp sampler2D p0,p1,p2;varying vec2 vQ;varying vec4 vD;varying float vZ,vR;varying vec3 vWw;
void main(){ivec2 c=ivec2(gl_InstanceID%${FX.W},gl_InstanceID/${FX.W});vec4 a=texelFetch(p0,c,0),d=texelFetch(p2,c,0);if(d.x<=0.||a.w>=d.x){gl_Position=vec4(2.,2.,2.,1.);return;}vec4 b=texelFetch(p1,c,0);float k=a.w/d.x;float t=d.z;vQ=position.xy;vD=vec4(k,t,d.w,a.w);
float gr=t<.5?1.+k*4.5:t<1.5?1.+k*2.2:t<2.5?1.:t<3.5?1.+k*5.:t<4.5?1.+k*1.5:t<5.5?1.+k*1.7:t<6.5?1.+k*2.:t<7.5?1.:t<8.5?1.+k*5.:1.-k*.6;float s=d.y*gr;vR=s;vec4 m=modelViewMatrix*vec4(a.xyz,1.);
if(t>1.5&&t<2.5||t>4.5&&t<5.5||t>8.5){vec3 vv=mat3(viewMatrix)*b.xyz;vec2 u=normalize(vv.xy+1e-4);float l=t>8.5?clamp(length(vv)*.05,1.,3.4):t<3.?clamp(length(vv)*.022,1.,7.):clamp(length(vv.xy)*.07,1.,2.8);vec2 q=u*position.y*s*l+vec2(-u.y,u.x)*position.x*s;m.xy+=q;}else{float r=d.w*6.28+(d.w-.5)*a.w*.8;float cr=cos(r),sr=sin(r);m.xy+=mat2(cr,sr,-sr,cr)*position.xy*s;}
vZ=-m.z;vWw=a.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader:
      GL_COMMON +
      GL_FOG +
      `uniform highp sampler3D uN3;uniform sampler2D tDepth;uniform vec2 uRes,uIPz;uniform vec3 uCam,uAmb;varying vec2 vQ;varying vec4 vD;varying float vZ,vR;varying vec3 vWw;
void main(){float r=length(vQ);if(r>1.)discard;float k=vD.x,t=vD.y;float z=texture2D(tDepth,gl_FragCoord.xy/uRes).r;float sz=uIPz.y/((z*2.-1.)+uIPz.x);sz=abs(sz);float soft=clamp((sz-vZ)/3.,0.,1.);if(soft<=0.)discard;float near=smoothstep(2.,14.+vR*1.3,vZ);
float n=texture(uN3,vec3(vQ*.21+vD.z*7.3,vD.z*3.+vD.w*.06)).g;float b=smoothstep(1.,.25,r+ (n-.5)*1.1);vec3 nrm=vec3(vQ,sqrt(max(0.,1.-r*r)));vec3 ls=mat3(viewMatrix)*uSun;float lt=.55+.45*dot(normalize(nrm),ls);vec3 L=uSunCol*lt*.24+uAmb*1.1;vec3 c=vec3(0.);float a=0.;
if(t<.5){a=b*(1.-k)*.62*smoothstep(0.,.08,k);c=mix(vec3(.035),vec3(.22),k)*L*2.*a;c+=vec3(3.,.9,.15)*smoothstep(.12,0.,k)*b;}
else if(t<1.5){float h=1.-k;float e=smoothstep(k*.9,k*.9+.45,b*(.55+n));a=e*.6*h;c=mix(vec3(4.,.7,.08),vec3(26.,13.,4.),h*h*b)*e*h*h+vec3(.03)*a;}
else if(t<2.5){float f=smoothstep(1.,0.,abs(vQ.x))*smoothstep(1.,.2,abs(vQ.y));c=mix(vec3(6.,1.2,.1),vec3(22.,14.,6.),1.-k)*f*(1.-k);}
else if(t<3.5){a=b*pow(1.-k,1.3)*.38*smoothstep(0.,.03,k);c=vec3(.92)*L*a;}
else if(t<4.5){c=mix(vec3(8.,2.,.3),vec3(22.,14.,7.),1.-k)*b*(1.-k);}
else if(t<5.5){float g=texture(uN3,vec3(vQ*.5+vD.z*7.3,vD.z*5.+vD.w*.12)).b*.55+texture(uN3,vec3(vQ*1.6+vD.z*3.1,vD.z*9.+vD.w*.2)).a*.45;float u=.21+k*.2+r*.19;a=smoothstep(u,u+.12,g)*smoothstep(1.,.6,r)*(1.-k*k)*.55;c=vec3(.80,.77,.71)*L*(.75+.5*g)*a;}
else if(t<6.5){a=b*(1.-k)*.3*smoothstep(0.,.15,k);c=vec3(1.)*L*1.1*a;}
else if(t<7.5){float f=smoothstep(1.,0.,r);c=vec3(30.,18.,8.)*f*f*f*(1.-k*k)*mix(1.,mix(.1,1.,smoothstep(8.,70.,vZ)),step(4.,vR));}
else if(t>8.5){float f=smoothstep(1.,0.,abs(vQ.x))*smoothstep(1.,.2,abs(vQ.y));vec3 hu=clamp(abs(fract(vD.z+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);c=mix(hu,vec3(1.),.05+.25*(1.-k)*(1.-k))*(1.+17.*(1.-k)*(1.-k))*f*smoothstep(1.,.75,k)*(.75+.25*sin(vD.w*60.+vD.z*90.));}
else{a=b*(1.-k)*.45;c=vec3(.5,.43,.33)*L*a;}
vec3 A=airT(uCam,normalize(vWw-uCam),vZ);c=c*A+skyFog(normalize(vWw-uCam))*(1.-A)*a;float m=soft*(t>4.5&&t<6.5?smoothstep(6.,34.,vZ):near);gl_FragColor=vec4(c*m,a*m);}`,
  });
  FX.me = new THREE.Mesh(q, FX.mat);
  FX.me.frustumCulled = false;
  FX.sc = new THREE.Scene();
  FX.sc.add(FX.me);
  FX.live = 0;
}
function emit(t, x, y, z, vx, vy, vz, life, size, az = Math.random()) {
  if (FX.mute) return;
  if (FX.q.length < 4096 * 12) {
    FX.q.push(x, y, z, vx, vy, vz, life, size, t, az);
    recEmit(FX.q, FX.q.length - 10);
  }
}
function stepFX(dt) {
  if (!FX.on) {
    FX.q.length = 0;
    return;
  }
  const n = Math.min(FX.cap, FX.q.length / 10);
  if (n) FX.live = 14;
  FX.live -= dt;
  if (FX.live < 0 && !n) return;
  const s = FX.sim.uniforms;
  s.p0.value = FX.a.texture[0];
  s.p1.value = FX.a.texture[1];
  s.p2.value = FX.a.texture[2];
  s.dt.value = dt;
  blit(FX.sim, FX.b);
  if (n) {
    const g = FX.sp.geometry,
      P = g.attributes.position.array,
      A = g.attributes.s0.array,
      B = g.attributes.s1.array,
      C = g.attributes.s2.array;
    for (let i = 0; i < n; i++) {
      const o = i * 10,
        q = FX.q,
        id = FX.i;
      FX.i = (FX.i + 1) % (FX.W * FX.H);
      P[i * 3] = (((id % FX.W) + 0.5) / FX.W) * 2 - 1;
      P[i * 3 + 1] = ((((id / FX.W) | 0) + 0.5) / FX.H) * 2 - 1;
      A[i * 4] = q[o];
      A[i * 4 + 1] = q[o + 1];
      A[i * 4 + 2] = q[o + 2];
      A[i * 4 + 3] = 0;
      B[i * 4] = q[o + 3];
      B[i * 4 + 1] = q[o + 4];
      B[i * 4 + 2] = q[o + 5];
      C[i * 4] = q[o + 6];
      C[i * 4 + 1] = q[o + 7];
      C[i * 4 + 2] = q[o + 8];
      C[i * 4 + 3] = q[o + 9];
    }
    FX.q.splice(0, n * 10);
    for (const k in g.attributes) {
      g.attributes[k].needsUpdate = true;
    }
    g.setDrawRange(0, n);
    const ac = R3.autoClear;
    R3.autoClear = false;
    R3.setRenderTarget(FX.b);
    R3.render(FX.sps, fsCam);
    R3.autoClear = ac;
  }
  const t = FX.a;
  FX.a = FX.b;
  FX.b = t;
}
