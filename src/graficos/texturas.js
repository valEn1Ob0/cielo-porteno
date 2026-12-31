/* --- Ruido 3D Perlin-Worley generado en GPU --- */
function makeNoise3(n) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n);
  const t = rt.texture;
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  rt.depthBuffer = false;
  const m = pass(
    `uniform float uZ;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z);vec3 r=o+h3(mod(i+o,f))-q;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float per(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p),u=q*q*q*(q*(q*6.-15.)+10.);float r=0.;
#define C(a) dot(h3(mod(i+a,f))*2.-1.,q-a)
return mix(mix(mix(C(vec3(0,0,0)),C(vec3(1,0,0)),u.x),mix(C(vec3(0,1,0)),C(vec3(1,1,0)),u.x),u.y),mix(mix(C(vec3(0,0,1)),C(vec3(1,0,1)),u.x),mix(C(vec3(0,1,1)),C(vec3(1,1,1)),u.x),u.y),u.z);}
void main(){vec3 p=vec3(vUv,uZ);float pf=0.,a=.5,f=4.;for(int i=0;i<4;i++){pf+=a*per(p,f);a*=.5;f*=2.;}pf=clamp(pf*1.1+.5,0.,1.);
float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,28.)*.125,w3=wor(p,14.)*.7+wor(p,28.)*.3;
float pw=clamp((pf-(w1-1.))/(1.-(w1-1.)),0.,1.);gl_FragColor=vec4(pw,w1,w2,w3);}`,
    { uZ: { value: 0 } },
  );
  fsMesh.material = m;
  for (let i = 0; i < n; i++) {
    m.uniforms.uZ.value = (i + 0.5) / n;
    m.uniformsNeedUpdate = true;
    R3.setRenderTarget(rt, i);
    R3.render(fsScene, fsCam);
  }
  R3.setRenderTarget(null);
  m.dispose();
  return t;
}

/* --- Texturas PBR procedurales (albedo / normal+rugosidad+mascara) en arreglos --- */
function texArray(n, layers, fn, bump) {
  const A = new Uint8Array(n * n * 4 * layers.length),
    N = new Uint8Array(n * n * 4 * layers.length),
    H = new Float32Array(n * n);
  layers.forEach((L, l) => {
    const o = l * n * n * 4;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x,
          r = fn(L, (x + 0.5) / n, (y + 0.5) / n);
        H[i] = r[3];
        A[o + i * 4] = clamp(r[0], 0, 255);
        A[o + i * 4 + 1] = clamp(r[1], 0, 255);
        A[o + i * 4 + 2] = clamp(r[2], 0, 255);
        A[o + i * 4 + 3] = 255;
        N[o + i * 4 + 2] = clamp(r[4] * 255, 0, 255);
        N[o + i * 4 + 3] = (r[5] || 0) * 255;
      }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x,
          dx = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * bump,
          dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump,
          k = 1 / Math.hypot(dx, dy, 1);
        N[o + i * 4] = 127.5 - 127.5 * dx * k;
        N[o + i * 4 + 1] = 127.5 - 127.5 * dy * k;
      }
  });
  const mk = (d, srgb) => {
    const t = new THREE.DataArrayTexture(d, n, n, layers.length);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return [mk(A, true), mk(N, false)];
}
const inb = (f, a, b) => f > a && f < b;
function facadePx(s, u, v) {
  // baldosa de 8 x 6 unidades = 4 pisos
  const gr = fbm(u * 16, v * 16, 16, 3),
    st = vnoise(u * 32, v * 4, 32) * 0.5 + 0.5;
  let r = 232,
    g = 230,
    b = 226,
    h = 0.5,
    ro = 0.82,
    w = 0;
  const fv = (v * 4) % 1;
  if (s === 0) {
    const f = (u * 4) % 1;
    const win = inb(f, 0.3, 0.7) && inb(fv, 0.14, 0.78);
    h = 0.5;
    if (inb(f, 0.24, 0.76) && inb(fv, 0.08, 0.86)) {
      h = 0.66;
      r = 245;
      g = 243;
      b = 238;
    }
    if (fv > 0.93) {
      h = 0.85;
      r = g = b = 240;
    }
    if (win) {
      h = 0.2;
      w = 1;
    }
    if (inb(fv, 0.02, 0.3) && inb(f, 0.2, 0.8)) {
      h = 0.8;
      const bar = (u * 128) % 1 < 0.3 || fv > 0.27;
      if (bar) {
        r = g = b = 46;
        w = 0;
        ro = 0.5;
      } else if (win) w = 0.8;
    }
  } else if (s === 1) {
    const f = (u * 2) % 1;
    if (inb(f, 0.06, 0.62)) {
      h = 0.18;
      r = g = b = 150;
      if (inb(f, 0.12, 0.56) && fv > 0.06 && fv < 0.82) {
        w = 1;
      }
      if (fv < 0.3) {
        h = 0.9;
        r = 238;
        g = 236;
        b = 232;
        w = 0;
        if (inb(fv, 0.05, 0.27)) {
          r = 120;
          g = 130;
          b = 134;
          ro = 0.3;
        }
      }
    } else if (inb(f, 0.72, 0.92) && inb(fv, 0.32, 0.8)) {
      h = 0.3;
      w = 1;
    }
    if (fv > 0.92) {
      h = Math.max(h, 0.75);
      if (!w) {
        r *= 0.92;
        g *= 0.92;
        b *= 0.92;
      }
    }
  } else if (s === 2) {
    const f = (u * 6) % 1,
      k = fv < 0.12 || f < 0.06;
    w = k ? 0 : 1;
    h = k ? 0.6 : 0.4;
    r = g = b = k ? (fv < 0.12 ? 96 : 150) : 60;
    ro = k ? 0.4 : 0.06;
  } else if (s === 3) {
    const by = v * 60,
      bx = u * 40 + (Math.floor(by) % 2) * 0.5,
      m = bx % 1 < 0.1 || by % 1 < 0.16;
    const q = hash2(Math.floor(bx) % 40, Math.floor(by));
    r = m ? 215 : 205 + q * 50;
    g = m ? 210 : 196 + q * 46;
    b = m ? 205 : 190 + q * 44;
    h = m ? 0.42 : 0.5;
    const f = (u * 4) % 1;
    if (inb(f, 0.24, 0.74) && inb(fv, 0.2, 0.8)) {
      h = 0.25;
      w = inb(f, 0.28, 0.7) && inb(fv, 0.25, 0.76) ? 1 : 0;
      r = g = b = 236;
    }
  } else if (s === 4) {
    const f = (u * 2) % 1,
      p = Math.floor(v * 4),
      q = Math.floor(u * 2);
    if (p % 2 === 0 && q === 1 && inb(f, 0.1, 0.5) && fv < 0.78) {
      h = 0.3;
      r = 110;
      g = 74;
      b = 50;
      ro = 0.6;
      if ((u * 32) % 1 < 0.08) h = 0.2;
    } else if (inb(f, 0.56, 0.86) && inb(fv, 0.3, 0.76)) {
      h = 0.25;
      w = 1;
      if ((u * 64) % 1 < 0.18) {
        w = 0;
        r = g = b = 70;
        h = 0.5;
      }
    }
    if (fv > 0.9) h = 0.7;
  } else if (s === 5) {
    const k = inb(fv, 0.3, 0.82);
    w = k ? 1 : 0;
    h = k ? 0.3 : 0.6;
    if (k && (u * 8) % 1 < 0.07) {
      w = 0;
      r = g = b = 90;
      h = 0.4;
    }
    if (!k) {
      r *= 0.93;
      g *= 0.93;
      b *= 0.92;
    }
  } else if (s === 6) {
    h = 0.5 + 0.35 * Math.sin(u * 6.2832 * 24);
    ro = 0.45;
    const k = inb(fv, 0.62, 0.82) && v < 0.25;
    if (k) {
      w = 0.7;
      h = 0.4;
    }
    r = g = b = 214 + 20 * Math.sin(u * 6.2832 * 24);
  } else {
    const by = v * 44,
      bx = u * 26 + (Math.floor(by) % 2) * 0.5,
      m = bx % 1 < 0.12 || by % 1 < 0.2,
      q = hash2(Math.floor(bx) % 26, Math.floor(by));
    r = m ? 170 : 225 + q * 30;
    g = m ? 165 : 222 + q * 30;
    b = m ? 160 : 220 + q * 30;
    h = m ? 0.4 : 0.5;
    const f = (u * 3) % 1;
    if (inb(f, 0.3, 0.66) && inb(fv, 0.3, 0.74)) {
      h = 0.2;
      w = 1;
    }
    if (fv > 0.92) {
      r = g = b = 180;
      h = 0.65;
    }
  }
  const d = 0.82 + gr * 0.22 - (fv < 0.1 ? 0.04 : 0) - (1 - st) * 0.07;
  if (w > 0.4) {
    r = 34;
    g = 42;
    b = 48;
    ro = 0.07;
    h -= 0.1;
    const c = hash2(Math.floor(u * 8), Math.floor(v * 4));
    if (c > 0.6 && s !== 2) {
      r = g = 120;
      b = 112;
      ro = 0.5;
    }
  } else {
    r *= d;
    g *= d;
    b *= d;
  }
  return [r, g, b, h, ro, w];
}
function groundPx(s, u, v) {
  const a = fbm(u * 8, v * 8, 8, 5),
    b = fbm(u * 32 + 5, v * 32, 32, 3),
    c = hash2((u * 256) | 0, (v * 256) | 0);
  if (s === 0) {
    const k = 62 + a * 26 + c * 22 + b * 8,
      cr = Math.abs(fbm(u * 6 + 9, v * 6, 6, 4) - 0.5) < 0.008;
    return [k * 1.02, k, k * 0.97, 0.4 + c * 0.35 - (cr ? 0.4 : 0), 0.86];
  } // asfalto
  if (s === 1) {
    const k = 0.7 + a * 0.5;
    return [(74 + b * 40) * k, (96 + b * 38 + c * 16) * k, (40 + b * 14) * k, b * 0.8 + c * 0.3, 0.95];
  } // pasto
  if (s === 2) {
    const f = (u * 12) % 1,
      g = (v * 12) % 1,
      m = f < 0.05 || g < 0.05,
      t = hash2(Math.floor(u * 12), Math.floor(v * 12)),
      k = m ? 110 : 168 + t * 26 + a * 20 - c * 10;
    return [k, k * 0.955, k * 0.87, m ? 0.2 : 0.5 + c * 0.08, 0.8];
  } // vereda
  if (s === 3) {
    const k = 0.65 + a * 0.5;
    return [(146 + c * 30) * k, (128 + c * 26) * k, (102 + c * 22) * k, b * 0.7 + c * 0.3, 0.95];
  } // tierra / balasto
  const t = hash2(Math.floor(u * 10), Math.floor(v * 10)),
    q = t < 0.3 ? [150, 92, 70] : t < 0.62 ? [172, 176, 178] : [140, 136, 128],
    e = (u * 10) % 1 < 0.06 || (v * 10) % 1 < 0.06,
    k = (0.8 + a * 0.35) * (e ? 0.7 : 1);
  return [q[0] * k, q[1] * k, q[2] * k, 0.4 + t * 0.5, 0.8]; // azoteas
}

/* inyeccion comun: sombra horneada lejana sobre luz directa */
const GL_WETA = `if(uWet>.01){float nvv=max(dot(normal,normalize(vViewPosition)),0.);gl_FragColor.a=-max(.0005,uWet*gP*(.03+.75*pow(1.-nvv,5.)));}`;
const GL_BAKE = `uniform sampler2D uCrT;uniform vec4 uCrP;void crat(vec2 p){if(uCrP.w>.5){vec2 q=(p-uCrP.xy)*uCrP.z+.5;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&textureLod(uCrT,q,0.).r>.5)discard;}}uniform float uWet;uniform sampler2D uBake;uniform vec3 uShC;uniform float uNight;varying vec3 vWp;float bakeSh(){float s=texture2D(uBake,vWp.xz/16384.+.5).r;return 1.-s*.85*smoothstep(520.,760.,distance(vWp.xz,uShC.xz));}`;
function patch(mat, key, vsHead, vsRep, fsHead, fsRep) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mat.userData.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vsHead);
    for (const k in vsRep) s.vertexShader = s.vertexShader.replace(`#include <${k}>`, vsRep[k]);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + fsHead);
    for (const k in fsRep) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, fsRep[k]);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const GL_LIT = `#include <lights_fragment_end>\nfloat bk=bakeSh();reflectedLight.directDiffuse*=bk;reflectedLight.directSpecular=min(reflectedLight.directSpecular,directionalLights[0].color*mix(1.2,.16,uWet))*bk;`;
