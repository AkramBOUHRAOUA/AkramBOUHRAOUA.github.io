/* GLSL used by the space scene. 3D simplex noise: Ashima Arts / Stefan Gustavson (MIT). */

export const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.4);a*=0.5;}return s;}
float fbm3(vec3 p){float a=0.5,s=0.0;for(int i=0;i<3;i++){s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.4);a*=0.5;}return s;}
`;

/* ---------- Full-screen bake of the nebula sky (equirectangular) ---------- */
export const fullscreenVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const nebulaFrag = /* glsl */ `
uniform vec3 uSeed;
varying vec2 vUv;
${NOISE}
void main(){
  float phi = vUv.x * 6.2831853;
  float theta = (1.0 - vUv.y) * 3.1415926;
  vec3 d = vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
  vec3 q = d * 1.5 + uSeed;
  float warp = fbm(q * 1.2);
  float n = fbm(q + warp * 0.9);
  float n2 = fbm(q * 2.3 - warp * 0.7 + 3.0);
  float dens = smoothstep(-0.2, 0.7, n);
  float band = exp(-pow(d.y * 2.4 + 0.25 * sin(phi * 2.0), 2.0));
  vec3 col = vec3(0.0025, 0.003, 0.009);
  col += vec3(0.055, 0.025, 0.13) * dens * (0.3 + 0.7 * band);
  col += vec3(0.01, 0.075, 0.11) * smoothstep(0.0, 0.8, n2) * band;
  col += vec3(0.22, 0.05, 0.12) * pow(max(dens * n2, 0.0), 2.0) * band * 1.6;
  col += vec3(0.08, 0.06, 0.05) * pow(band, 6.0) * smoothstep(-0.2, 0.6, n) * 0.8;
  float dust = smoothstep(0.05, 0.55, fbm(q * 3.1 + 7.0));
  col *= 1.0 - dust * 0.6 * band;
  float h = fract(sin(dot(vUv * vec2(4096.0, 2048.0), vec2(12.9898, 78.233))) * 43758.5453);
  col += (h - 0.5) / 600.0;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---------- Distant stars ---------- */
export const starVert = /* glsl */ `
attribute float aSize; attribute vec3 aColor; attribute float aPhase;
uniform float uTime; uniform float uPR;
varying vec3 vColor; varying float vTw;
void main(){
  vColor = aColor;
  vTw = 0.7 + 0.3 * sin(uTime * (0.8 + aPhase * 2.5) + aPhase * 40.0);
  gl_PointSize = aSize * uPR * (0.85 + 0.3 * vTw);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const starFrag = /* glsl */ `
varying vec3 vColor; varying float vTw;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float core = exp(-d * d * 70.0);
  float halo = exp(-d * d * 14.0) * 0.3;
  float a = (core + halo) * (1.0 - smoothstep(0.3, 0.5, d));
  gl_FragColor = vec4(vColor * vTw * (core + halo), a);
}
`;

/* ---------- Glowing points with perspective (nodes, constellation, lights) ---------- */
export const glowVert = /* glsl */ `
attribute vec3 color; attribute float aPhase;
uniform float uSize; uniform float uPR; uniform float uTime; uniform float uBlink;
varying vec3 vColor; varying float vB;
void main(){
  vColor = color;
  vB = mix(1.0, 0.25 + 0.75 * step(0.55, fract(uTime * 0.6 + aPhase)), uBlink);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * uPR * (300.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;
export const glowFrag = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor; varying float vB;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float core = exp(-d * d * 40.0);
  float halo = exp(-d * d * 9.0) * 0.45;
  float a = (core + halo) * (1.0 - smoothstep(0.25, 0.5, d)) * vB * uOpacity;
  gl_FragColor = vec4(vColor * (core + halo) * vB, a);
}
`;

/* ---------- Space dust that stretches into warp streaks ---------- */
export const dustVert = /* glsl */ `
attribute float aEnd; attribute float aRand;
uniform vec3 uCam; uniform float uBox; uniform vec3 uStreak;
varying float vA;
void main(){
  vec3 p = mod(position - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  p -= uStreak * aEnd * (0.5 + aRand);
  float dist = length(p - uCam);
  vA = (1.0 - aEnd * 0.95) * (1.0 - smoothstep(uBox * 0.2, uBox * 0.5, dist)) * smoothstep(0.6, 4.0, dist) * (0.4 + aRand * 0.6);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
export const dustFrag = /* glsl */ `
uniform float uOpacity;
varying float vA;
void main(){ gl_FragColor = vec4(vec3(0.75, 0.86, 1.0) * 1.4, vA * uOpacity); }
`;

/* ---------- Planets ---------- */
export const planetVert = /* glsl */ `
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorld;
void main(){
  vObj = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const planetFrag = /* glsl */ `
uniform float uType;
uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uC4;
uniform float uScale; uniform vec3 uSeed; uniform vec3 uSun;
uniform vec3 uAtmo; uniform float uAtmoK; uniform float uTime;
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorld;
${NOISE}
void main(){
  vec3 p = vObj * uScale + uSeed;
  vec3 col = uC1; float spec = 0.0; vec3 emitN = vec3(0.0); vec3 emitA = vec3(0.0);
  if (uType < 0.5) {                       // rocky
    float n = fbm(p); float m = fbm3(p * 3.1 + 5.0);
    col = mix(uC1, uC2, smoothstep(-0.45, 0.45, n));
    col = mix(col, uC3, smoothstep(0.1, 0.6, m) * 0.55);
    float cn = snoise(p * 3.2 + fbm3(p * 1.7) * 1.2);
    col *= 1.0 - smoothstep(0.55, 0.8, cn) * 0.35;
    col *= 1.0 + smoothstep(0.42, 0.52, cn) * (1.0 - smoothstep(0.52, 0.6, cn)) * 0.25;
  } else if (uType < 1.5) {                // gas giant
    float w = fbm3(p * vec3(0.6, 2.2, 0.6) + vec3(uTime * 0.004, 0.0, 0.0));
    float b = vObj.y * 6.0 + w * 1.6;
    float b1 = sin(b * 2.1) * 0.5 + 0.5;
    float b2 = sin(b * 5.3 + 1.3) * 0.5 + 0.5;
    col = mix(uC1, uC2, b1);
    col = mix(col, uC3, b2 * 0.5);
    vec3 sp = normalize(vec3(0.55, -0.3, 0.78));
    float storm = 1.0 - smoothstep(0.08, 0.16, length((vObj - sp) * vec3(1.0, 1.9, 1.0)));
    col = mix(col, uC4, storm * 0.85);
  } else if (uType < 2.5) {                // earth
    float n = fbm(p) + 0.3 * fbm3(p * 3.0 + 2.0);
    float land = smoothstep(0.03, 0.09, n);
    vec3 ocean = mix(uC1 * 0.45, uC1, smoothstep(-0.55, 0.05, n));
    vec3 ground = mix(uC2, uC3, smoothstep(-0.1, 0.5, fbm3(p * 2.2 + 7.0)));
    col = mix(ocean, ground, land);
    float ice = smoothstep(0.8, 0.88, abs(vObj.y) + n * 0.1);
    col = mix(col, vec3(0.92, 0.95, 1.0), ice);
    spec = (1.0 - land) * (1.0 - ice);
    float city = smoothstep(0.45, 0.85, snoise(p * 11.0)) * smoothstep(0.0, 0.35, fbm3(p * 1.6 + 11.0));
    emitN = vec3(1.0, 0.66, 0.3) * city * land * (1.0 - ice) * 1.8;
  } else if (uType < 3.5) {                // ice
    float n = fbm(p);
    float r = pow(1.0 - abs(snoise(p * 2.4)), 7.0);
    col = mix(uC1, uC2, smoothstep(-0.5, 0.5, n));
    col = mix(col, uC3, r * 0.9);
    spec = 0.35;
  } else if (uType < 4.5) {                // lava
    float n = fbm(p);
    float r = pow(1.0 - abs(snoise(p * 1.6 + n * 1.5)), 16.0);
    col = mix(uC1, uC2, smoothstep(-0.4, 0.5, n));
    emitA = uC3 * r * (0.75 + 0.25 * sin(uTime * 1.4 + n * 8.0));
  } else {                                 // ocean
    float n = fbm(p);
    col = mix(uC1, uC2, smoothstep(-0.45, 0.55, n));
    float isl = smoothstep(0.36, 0.42, n);
    col = mix(col, uC3, isl);
    spec = (1.0 - isl) * 0.5;
    float lights = smoothstep(0.55, 0.9, snoise(p * 14.0)) * isl;
    emitN = vec3(0.55, 0.9, 1.0) * lights * 1.6;
  }
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(uSun);
  float ndl = dot(N, L);
  float day = smoothstep(-0.1, 0.3, ndl);
  vec3 lit = col * (0.025 + max(ndl, 0.0) * 1.25);
  vec3 H = normalize(L + V);
  lit += vec3(1.0, 0.93, 0.8) * pow(max(dot(N, H), 0.0), 120.0) * spec * day * 0.45;
  lit += emitN * (1.0 - day) + emitA;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  lit += uAtmo * fres * smoothstep(-0.25, 0.5, ndl) * uAtmoK;
  gl_FragColor = vec4(lit, 1.0);
}
`;

export const cloudFrag = /* glsl */ `
uniform vec3 uSun; uniform float uTime; uniform vec3 uSeed;
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorld;
${NOISE}
void main(){
  vec3 p = vObj * 2.3 + uSeed + vec3(uTime * 0.006, 0.0, 0.0);
  float n = fbm(p);
  float a = smoothstep(0.08, 0.5, n) * 0.8;
  float ndl = dot(normalize(vNormalW), normalize(uSun));
  float l = 0.02 + max(ndl, 0.0) * 1.15;
  gl_FragColor = vec4(vec3(l), a * smoothstep(-0.3, 0.2, ndl + 0.2));
}
`;

/* Atmosphere halo: brightness from how close the view ray passes to the planet */
export const atmoVert = /* glsl */ `
varying vec3 vWorld;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
export const atmoFrag = /* glsl */ `
uniform vec3 uCenter; uniform float uR; uniform float uShell; uniform vec3 uColor; uniform vec3 uSun; uniform float uIntensity;
varying vec3 vWorld;
void main(){
  vec3 rd = normalize(vWorld - cameraPosition);
  vec3 oc = uCenter - cameraPosition;
  vec3 closest = cameraPosition + rd * dot(oc, rd);
  float h = length(closest - uCenter);
  float t = clamp((h - uR) / (uShell - uR), 0.0, 1.0);
  float glow = pow(1.0 - t, 3.0);
  float sun = smoothstep(-0.35, 0.55, dot(normalize(closest - uCenter), normalize(uSun)));
  gl_FragColor = vec4(uColor * glow * (0.1 + sun) * uIntensity, 1.0);
}
`;

/* Planetary rings */
export const ringVert = /* glsl */ `
varying vec3 vWorld; varying float vR;
void main(){ vR = length(position.xy); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
export const ringFrag = /* glsl */ `
uniform float uInner; uniform float uOuter; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uSun; uniform vec3 uCenter; uniform float uPR;
varying vec3 vWorld; varying float vR;
void main(){
  float x = (vR - uInner) / (uOuter - uInner);
  float b = 0.5 + 0.5 * sin(x * 90.0 + sin(x * 17.0) * 3.0);
  float b2 = 0.5 + 0.5 * sin(x * 23.0 + 1.7);
  float a = smoothstep(0.0, 0.04, x) * (1.0 - smoothstep(0.92, 1.0, x)) * (0.25 + 0.75 * b * b2 + 0.2 * b);
  a *= 1.0 - 0.85 * (smoothstep(0.56, 0.58, x) * (1.0 - smoothstep(0.62, 0.64, x)));
  vec3 col = mix(uC1, uC2, b2);
  vec3 L = normalize(uSun); vec3 q = vWorld - uCenter; float pr = dot(q, L); float perp = length(q - pr * L);
  float sh = pr < 0.0 ? smoothstep(uPR * 0.95, uPR * 1.05, perp) : 1.0;
  gl_FragColor = vec4(col * (0.12 + 0.88 * sh) * 1.1, clamp(a, 0.0, 1.0) * 0.9);
}
`;

/* Black hole accretion disk */
export const diskVert = /* glsl */ `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const diskFrag = /* glsl */ `
uniform float uTime; uniform float uR; uniform vec3 uCamLocal;
varying vec2 vP;
${NOISE}
void main(){
  float r = length(vP) / uR;
  float a = atan(vP.y, vP.x);
  float x = clamp((r - 1.6) / (7.0 - 1.6), 0.0, 1.0);
  float a2 = a + uTime * 0.9 / pow(r, 1.5);
  vec3 q = vec3(r * 2.2, cos(a2) * 1.6, sin(a2) * 1.6);
  float s = 0.5 + 0.5 * snoise(q * vec3(2.5, 1.0, 1.0));
  float s2 = 0.5 + 0.5 * snoise(q * vec3(7.0, 2.0, 2.0) + 4.0);
  float inten = pow(1.0 - x, 2.4) * smoothstep(0.0, 0.05, x) * (0.35 + 0.75 * s * (0.6 + 0.4 * s2));
  vec3 hot = vec3(1.0, 0.93, 0.82); vec3 warm = vec3(1.0, 0.52, 0.18); vec3 cool = vec3(0.55, 0.13, 0.05);
  vec3 col = mix(cool, warm, smoothstep(0.0, 0.6, 1.0 - x));
  col = mix(col, hot, smoothstep(0.65, 1.0, 1.0 - x));
  vec3 tangent = vec3(-sin(a), cos(a), 0.0);
  float dop = 1.0 + 0.75 * dot(tangent, normalize(uCamLocal));
  gl_FragColor = vec4(col * inten * dop * 3.2, inten);
}
`;

/* Screen-space gravitational lensing (point-mass lens equation) */
export const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCenter: { value: null },
    uE: { value: 0 },
    uAspect: { value: 1 },
    uActive: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 uCenter; uniform float uE; uniform float uAspect; uniform float uActive;
    varying vec2 vUv;
    void main(){
      if (uActive < 0.001 || uE <= 0.0) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec2 d = vUv - uCenter; d.x *= uAspect;
      float r = max(length(d), 1e-4);
      float E = uE;
      float beta = r - uActive * E * E / r;
      vec2 sd = d / r * beta; sd.x /= uAspect;
      vec2 suv = uCenter + sd;
      suv = 1.0 - abs(1.0 - abs(suv));
      vec4 col = texture2D(tDiffuse, suv);
      float shadowR = E * 0.8 * uActive;
      col.rgb *= 1.0 - (1.0 - smoothstep(shadowR * 0.93, shadowR, r));
      col.rgb *= mix(0.3, 1.0, smoothstep(shadowR * 1.06, E * 1.3, r));
      float ring = exp(-pow((r - shadowR * 1.035) / (E * 0.022), 2.0));
      col.rgb += vec3(1.0, 0.8, 0.55) * ring * 1.3 * uActive;
      gl_FragColor = col;
    }
  `,
};
