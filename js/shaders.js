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

/* Extra noise for the planets: simplex noise with its analytic gradient (for relief),
   hashes, fbm that drops octaves finer than a pixel (no shimmer), craters and cells. */
const PNOISE = /* glsl */ `
vec4 snoised(vec3 v){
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
  vec4 m2=m*m, m4=m2*m2;
  vec4 pdx=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));
  vec4 t=m2*m*pdx;
  vec3 grad=-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3;
  return 42.0*vec4(dot(m4,pdx),grad);
}
vec3 hash33(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float octFade(float f, float foot){ return 1.0 - smoothstep(0.18, 0.4, f * foot); }
float fbmN(vec3 p, int oct, float foot){
  float a=0.5, f=1.0, s=0.0;
  for (int i=0;i<8;i++){
    if (i>=oct) break;
    float k=octFade(f, foot); if (k<=0.0) break;
    s+=a*k*snoise(p*f+float(i)*vec3(1.7,9.2,3.4));
    f*=2.03; a*=0.5;
  }
  return s;
}
vec4 fbmD(vec3 p, int oct, float foot){
  float a=0.5, f=1.0; vec4 s=vec4(0.0);
  for (int i=0;i<8;i++){
    if (i>=oct) break;
    float k=octFade(f, foot); if (k<=0.0) break;
    vec4 n=snoised(p*f+float(i)*vec3(1.7,9.2,3.4));
    s+=a*k*vec4(n.x, n.yzw*f);
    f*=2.03; a*=0.5;
  }
  return s;
}
/* Impact craters on three scales: bowl, raised rim, flat floor on the big ones.
   Returns (height, slope vector); ej = bright ejecta around fresh craters. */
vec4 craters(vec3 p, float foot, float density, out float ej){
  vec4 acc=vec4(0.0); ej=0.0;
  float sc=1.0;
  for (int o=0;o<3;o++){
    float k=1.0-smoothstep(0.08, 0.16, sc*foot);
    if (k<=0.0) break;
    vec3 ps=p*sc+float(o)*vec3(17.31,5.13,9.71);
    vec3 ip=floor(ps), fp=fract(ps);
    vec3 side=step(0.5,fp)*2.0-1.0;
    for (int cz=0;cz<2;cz++) for (int cy=0;cy<2;cy++) for (int cx=0;cx<2;cx++){
      vec3 cell=ip+vec3(float(cx),float(cy),float(cz))*side;
      vec3 r=hash33(cell);
      if (r.x>density) continue;
      vec3 d=ps-(cell+0.25+0.5*hash33(cell+7.7));
      float dist=length(d);
      float rad=mix(0.1,0.3,r.y*r.y);
      float u=dist/rad;
      if (u>1.7) continue;
      float depth=mix(0.12,0.3,r.z);
      float bowl=0.0, bowlS=0.0;
      if (u<1.0){ bowl=depth*(u*u-1.0); bowlS=depth*2.0*u; if (bowl<-depth*0.72){ bowl=-depth*0.72; bowlS=0.0; } }
      float e=exp(-(u-1.0)*(u-1.0)/0.0625);
      float rim=depth*0.35*e;
      float rimS=rim*(-2.0*(u-1.0)/0.0625);
      acc+=k*vec4((bowl+rim)*rad/sc, (bowlS+rimS)*d/max(dist,1e-5));
      ej=max(ej, k*step(0.82,r.z)*exp(-u*u*0.9)*(1.0-smoothstep(1.2,1.7,u)));
    }
    sc*=2.3;
  }
  return acc;
}
/* Distance to the nearest and second nearest cell point (cooling plates on the lava moon) */
vec2 cells(vec3 p){
  vec3 ip=floor(p), fp=fract(p);
  float f1=9.0, f2=9.0;
  for (int z=-1;z<=1;z++) for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){
    vec3 o=vec3(float(x),float(y),float(z));
    vec3 r=o+0.1+0.8*hash33(ip+o)-fp;
    float d=dot(r,r);
    if (d<f1){ f2=f1; f1=d; } else if (d<f2) f2=d;
  }
  return sqrt(vec2(f1,f2));
}
vec3 rotY(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x*c-v.z*s, v.y, v.x*s+v.z*c); }
/* Cloud cover: weather belts (wet equator, dry subtropics, storm tracks), swirled by a warp */
float cloudField(vec3 dir, vec3 seed, float t, float foot, int oct, float cover){
  vec3 p=vec3(dir.x, dir.y*1.25, dir.z)*2.3+seed+vec3(t*0.006,0.0,0.0);
  vec3 w=vec3(snoise(p*0.7+3.0), snoise(p*0.7+11.0), snoise(p*0.7+19.0));
  float n=fbmN(p+w*0.35, oct, foot);
  float al=abs(dir.y);
  float belt=0.12*exp(-dir.y*dir.y/0.012)+0.12*exp(-pow((al-0.66)/0.15,2.0))-0.14*exp(-pow((al-0.36)/0.1,2.0));
  return smoothstep(0.0, 0.3, n+belt+cover);
}
/* Ring opacity across its width, after Saturn: faint C ring, dense B ring, Cassini division,
   A ring with the Encke gap, thin F ring. fw = how much x one pixel covers. */
float ringDensity(float x, float fw){
  if (x<=0.0 || x>=1.0) return 0.0;
  float C=0.22*smoothstep(0.0,0.03,x)*(1.0-smoothstep(0.2,0.235,x));
  float B=smoothstep(0.205,0.245,x)*(1.0-smoothstep(0.56,0.585,x))*mix(0.7,1.0,smoothstep(0.24,0.42,x));
  float A=0.62*smoothstep(0.625,0.65,x)*(1.0-smoothstep(0.925,0.95,x));
  float gap=1.0-0.92*exp(-pow((x-0.885)/0.0075,2.0));
  float F=0.45*exp(-pow((x-0.982)/max(0.004,fw),2.0));
  float base=(C+B+A)*gap+F;
  float k1=1.0-smoothstep(0.003,0.008,fw), k2=1.0-smoothstep(0.0008,0.002,fw);
  float rl=1.0;
  if (k1>0.0) rl+=0.35*k1*snoise(vec3(x*70.0,1.3,2.7));
  if (k2>0.0) rl+=0.25*k2*snoise(vec3(x*260.0,4.1,0.3));
  return clamp(base*rl,0.0,1.0);
}
`;

/* Lighting is done in the planet's own frame: sun and view directions are brought in by the vertex shader */
export const planetVert = /* glsl */ `
uniform vec3 uSun;
varying vec3 vObj; varying vec3 vWorld; varying vec3 vL; varying vec3 vV;
void main(){
  vObj = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  mat3 m = mat3(modelMatrix);
  vL = normalize(uSun * m);
  vV = (cameraPosition - wp.xyz) * m;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const planetFrag = /* glsl */ `
uniform float uType;
uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uC4;
uniform float uScale; uniform vec3 uSeed; uniform vec3 uSun; uniform float uTime;
uniform vec3 uAtmo; uniform float uAtmoK; uniform vec3 uSunset;
uniform float uCrater; uniform float uMare; uniform float uCaps; uniform float uSea; uniform float uAirless;
uniform vec3 uLights;
uniform float uClouds; uniform float uCloudRot; uniform vec3 uCloudSeed; uniform float uCloudCover;
uniform float uRing; uniform vec3 uRingN; uniform vec3 uCenter; uniform vec2 uRingR;
varying vec3 vObj; varying vec3 vWorld; varying vec3 vL; varying vec3 vV;
${NOISE}
${PNOISE}
vec3 bump(vec3 n, vec3 g){ return normalize(n - (g - dot(g, n) * n)); }
vec3 lavaGlow(float h){ return vec3(1.5, 0.22, 0.03) * smoothstep(0.05, 0.5, h) + vec3(1.0, 0.65, 0.22) * smoothstep(0.6, 1.0, h); }

void main(){
  vec3 N0 = normalize(vObj);
  vec3 L = normalize(vL);
  vec3 V = normalize(vV);
  vec3 q = N0 * uScale + uSeed;
  float foot = max(length(fwidth(q)), 1e-5);
  float lat = N0.y;
  vec3 col = uC1, N = N0, emit = vec3(0.0), emitNight = vec3(0.0);
  float spec = 0.0, shade = 1.0, wrap = 0.0, limb = 0.0;

  if (uType < 0.5) {
    /* Rocky world: relief, impact craters, dark plains, polar caps */
    vec4 t = fbmD(q, 6, foot);
    float dark = smoothstep(0.0, 0.3, fbmN(q * 0.6 + 4.0, 3, foot)) * uMare;
    float ej;
    vec4 cr = craters(q * 1.4, foot * 1.4, uCrater * (1.0 - 0.6 * dark), ej);
    col = mix(uC2, uC1, dark);
    col *= 0.8 + 0.32 * (t.x * 0.5 + 0.5);
    col = mix(col, uC3, clamp(ej, 0.0, 1.0) * 0.55);
    float cap = uCaps * smoothstep(0.8, 0.86, abs(lat) + t.x * 0.08);
    col = mix(col, vec3(0.8, 0.81, 0.83), cap);
    N = bump(N0, t.yzw * 0.035 + cr.yzw * (1.0 - cap * 0.7));
  } else if (uType < 1.5) {
    /* Gas giant: zonal bands sheared by jets, turbulence, a vortex storm, polar haze */
    float jet = sin(lat * 17.0) * 0.6 + sin(lat * 6.0 + 1.0) * 0.4;
    vec3 d = rotY(N0, uTime * 0.012 * jet);
    vec3 pp = d * uScale + uSeed;
    float tb = fbmN(pp * vec3(1.6, 4.5, 1.6), 5, foot * 4.5);
    float la = lat + tb * 0.03 * (0.6 + 0.4 * sin(lat * 30.0));
    float fl = foot / uScale;
    float b = snoise(vec3(uSeed.x, la * 8.0, 0.5)) * 0.55 + snoise(vec3(uSeed.y, la * 19.0, 2.5)) * 0.3
            + snoise(vec3(uSeed.z, la * 45.0, 4.5)) * 0.15 * octFade(45.0, fl);
    float z = b * 0.5 + 0.5;
    col = mix(uC2, uC1, smoothstep(0.25, 0.5, z));
    col = mix(col, uC3, smoothstep(0.55, 0.8, z));
    col *= 0.93 + 0.14 * tb;
    col *= 1.0 + 0.06 * snoise(vec3(pp.x * 1.5, la * 60.0, pp.z * 1.5)) * octFade(60.0, fl);
    col = mix(col, uC2 * vec3(0.7, 0.75, 0.85), smoothstep(0.6, 0.95, abs(lat)) * 0.6);
    vec3 sc = normalize(vec3(0.55, -0.32, 0.78));
    vec3 e1 = normalize(cross(vec3(0.0, 1.0, 0.0), sc)), e2 = cross(sc, e1);
    vec3 rel = N0 - sc;
    vec2 uv = vec2(dot(rel, e1) / 0.2, dot(rel, e2) / 0.11);
    float rr = length(uv);
    if (rr < 1.6 && dot(N0, sc) > 0.0) {
      float ang = atan(uv.y, uv.x) + 2.2 * exp(-rr * rr * 1.2) + uTime * 0.03;
      float sw = snoise(vec3(cos(ang) * rr * 2.5, sin(ang) * rr * 2.5, 3.0 + rr * 2.0));
      col = mix(col, mix(uC4, uC4 * 1.35 + 0.05, sw * 0.5 + 0.5), (1.0 - smoothstep(0.8, 1.0, rr)) * 0.9);
      col = mix(col, uC3, exp(-pow((rr - 1.08) / 0.12, 2.0)) * 0.55);
    }
    wrap = 0.1; limb = 1.0;
  } else if (uType < 3.5 && uType > 2.5) {
    /* Ice moon: bright ice, rusty cracks with double ridges, mottled chaos terrain */
    vec4 t = fbmD(q, 5, foot);
    col = mix(uC1, uC2, smoothstep(-0.05, 0.55, fbmN(q * 0.8 + 2.0, 3, foot)) * 0.75);
    float wob = snoise(q * 1.6 + 2.0) * 0.03;
    float lin = 0.0;
    for (int i = 0; i < 10; i++) {
      vec3 h = hash33(vec3(float(i) * 3.7, 1.3, 7.1));
      vec3 ax = normalize(h * 2.0 - 1.0);
      vec3 bx = normalize(hash33(vec3(float(i) * 5.3, 9.1, 2.2)) * 2.0 - 1.0);
      float dd = abs(dot(N0, ax) + wob * (0.4 + h.z));
      float wd = 0.003 + 0.006 * h.x;
      float l = 1.0 - smoothstep(wd, wd + 1.5 * fwidth(dd) + 0.0015, dd);
      lin = max(lin, l * smoothstep(-0.2, 0.5, sin(dot(N0, bx) * 4.0 + float(i))) * (0.55 + 0.45 * h.y));
    }
    float a2 = abs(snoise(q * 2.6 + 9.0));
    lin = max(lin, (1.0 - smoothstep(0.0, 0.012 + fwidth(a2), a2)) * 0.3 * octFade(2.6, foot));
    col = mix(col, uC3, lin * (0.6 + 0.4 * smoothstep(-0.3, 0.4, fbmN(q * 1.7 + 7.0, 2, foot))));
    float chaos = smoothstep(0.3, 0.5, fbmN(q * 1.1 + 13.0, 3, foot));
    col = mix(col, mix(uC3, uC2, 0.5), chaos * 0.4 * (0.6 + 0.4 * snoise(q * 9.0)));
    N = bump(N0, t.yzw * 0.018);
    spec = 0.15;
  } else if (uType < 4.5 && uType > 3.5) {
    /* Lava moon: dark basalt plates, glowing seams, a few molten lakes */
    vec4 t = fbmD(q * 1.5, 5, foot * 1.5);
    vec3 pq = q * 2.0 + vec3(1.0, -0.6, 0.8) * 0.8 * fbmN(q * 1.2 + 3.0, 2, foot);
    vec2 v = cells(pq);
    float seam = v.y - v.x;
    float crack = 1.0 - smoothstep(0.0, 0.03 + fwidth(seam), seam);
    float hot = smoothstep(-0.15, 0.35, fbmN(q * 1.4 + vec3(8.0, uTime * 0.03, 0.0), 2, foot));
    float pool = smoothstep(0.38, 0.5, fbmN(q * 0.7 + 5.0, 3, foot));
    float heat = max(crack * (0.2 + 0.7 * hot), pool * (0.3 + 0.15 * snoise(q * 4.0 + vec3(0.0, uTime * 0.08, 0.0))));
    heat *= 0.9 + 0.1 * sin(uTime * 1.3 + v.x * 12.0);
    col = mix(uC1, uC2, smoothstep(0.0, 0.5, seam) * (0.6 + 0.4 * t.x)) * (1.0 - pool * 0.8);
    emit = lavaGlow(heat) + vec3(0.3, 0.04, 0.0) * exp(-seam * 14.0) * hot * (1.0 - pool);
    N = bump(N0, t.yzw * 0.06 * (1.0 - pool));
  } else {
    /* Earth-like and ocean worlds: oceans, coasts, biomes, mountains, ice, cities, cloud shadows */
    float w = fbmN(q * 0.7 + 2.0, 2, foot);
    vec4 t = fbmD(q + w * 0.55, 6, foot);
    float e = t.x - uSea;
    float fe = max(fwidth(e), 1e-4);
    float land = smoothstep(-fe, fe, e);
    float moist = fbmN(q * 1.3 + 20.0, 2, foot);
    float temp = 1.0 - pow(abs(lat), 1.5) * 1.25 - max(e, 0.0) * 0.9 + moist * 0.08;
    float depth = max(-e, 0.0);
    vec3 ocean = mix(uC4, uC1, smoothstep(0.0, 0.14, depth));
    ocean = mix(ocean, uC1 * 0.6, smoothstep(0.2, 0.6, depth));
    float dry = smoothstep(0.25, 0.7, exp(-pow((abs(lat) - 0.36) / 0.15, 2.0)) * 0.85 - moist * 1.2 + 0.05);
    vec3 ground = mix(uC2, uC3, dry);
    ground = mix(ground, uC3 * 1.15, (1.0 - smoothstep(0.0, 0.012, e)) * 0.4);
    ground = mix(ground, vec3(0.3, 0.27, 0.22), (1.0 - smoothstep(0.2, 0.38, temp)) * 0.8);
    ground = mix(ground, vec3(0.33, 0.29, 0.26), smoothstep(0.22, 0.4, e));
    float ice = 1.0 - smoothstep(0.04, 0.12, temp + t.x * 0.05);
    col = mix(ocean, ground, land);
    col = mix(col, vec3(0.9, 0.93, 0.97), ice);
    spec = (1.0 - land) * (1.0 - ice);
    N = bump(N0, t.yzw * 0.022 * land * (1.0 - ice * 0.5));
    float pop = smoothstep(0.0, 0.35, fbmN(q * 2.6 + 11.0, 2, foot)) * exp(-max(e, 0.0) * 7.0) * (1.0 - dry * 0.85) * (1.0 - ice);
    float k1 = octFade(30.0, foot), k2 = octFade(90.0, foot);
    float s2 = k2 > 0.0 ? smoothstep(0.3, 0.85, snoise(q * 90.0 + 3.0)) : 0.35;
    float spots = mix(0.1, smoothstep(0.4, 0.9, snoise(q * 30.0)) * mix(0.35, s2, k2) * 1.6, k1);
    emitNight = uLights * pop * spots * land;
    if (uClouds > 0.5) {
      vec3 sp = normalize(N0 + L * (0.012 / max(dot(N0, L), 0.2)));
      shade = 1.0 - 0.55 * cloudField(rotY(sp, uCloudRot), uCloudSeed, uTime, foot * 2.3 / uScale, 3, uCloudCover);
    }
  }

  if (uRing > 0.5) {
    vec3 Lw = normalize(uSun);
    float dn = dot(Lw, uRingN);
    if (abs(dn) > 1e-4) {
      float tt = dot(uCenter - vWorld, uRingN) / dn;
      if (tt > 0.0) {
        float x = (length(vWorld + Lw * tt - uCenter) - uRingR.x) / (uRingR.y - uRingR.x);
        shade *= 1.0 - 0.8 * ringDensity(x, 0.01);
      }
    }
  }

  float ndl0 = dot(N0, L), ndl = dot(N, L);
  float self = smoothstep(-0.1, 0.12, ndl0);
  float mu = max(dot(N0, V), 0.0);
  float lam = max((ndl + wrap) / (1.0 + wrap), 0.0);
  float mu0 = max(ndl, 0.0);
  float diff = mix(lam, min(2.0 * mu0 / (mu0 + mu + 0.08), 1.6), uAirless) * self;
  vec3 sunC = vec3(1.0, 0.96, 0.9);
  vec3 lit = col * (0.014 + diff * 1.3 * sunC * shade);
  if (limb > 0.5) lit *= 0.45 + 0.55 * pow(mu, 0.45);
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float fr = 0.3 + 0.7 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
  lit += sunC * (pow(nh, 280.0) * 0.8 + pow(nh, 28.0) * 0.04) * spec * fr * self * shade;
  lit += emitNight * (1.0 - smoothstep(-0.12, 0.08, ndl0)) + emit;
  float dayA = smoothstep(-0.25, 0.45, ndl0);
  vec3 atm = mix(uSunset, uAtmo, smoothstep(-0.08, 0.12, ndl0));
  lit += atm * pow(1.0 - mu, 3.0) * dayA * uAtmoK + uAtmo * 0.025 * uAtmoK * dayA;
  gl_FragColor = vec4(lit, 1.0);
}
`;

export const cloudFrag = /* glsl */ `
uniform vec3 uSun; uniform float uTime; uniform vec3 uSeed; uniform float uCover;
varying vec3 vObj; varying vec3 vWorld; varying vec3 vL; varying vec3 vV;
${NOISE}
${PNOISE}
void main(){
  vec3 N0 = normalize(vObj);
  vec3 L = normalize(vL), V = normalize(vV);
  float foot = max(length(fwidth(N0)) * 2.3, 1e-5);
  float c = cloudField(N0, uSeed, uTime, foot, 6, uCover);
  if (c < 0.004) discard;
  float ndl = dot(N0, L);
  vec3 tint = mix(vec3(1.0, 0.6, 0.4), vec3(1.0, 0.99, 0.97), smoothstep(0.0, 0.12, ndl));
  vec3 col = vec3(0.004, 0.005, 0.008) + tint * 0.82 * smoothstep(-0.05, 0.5, ndl) * (0.8 + 0.2 * c);
  float mu = max(dot(N0, V), 0.0);
  gl_FragColor = vec4(col, c * mix(0.75, 0.95, c) * (0.55 + 0.45 * smoothstep(0.0, 0.25, mu)));
}
`;

/* Atmosphere halo: thin and dense near the ground, reddened along the terminator, brighter toward the sun */
export const atmoVert = /* glsl */ `
varying vec3 vWorld;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
export const atmoFrag = /* glsl */ `
uniform vec3 uCenter; uniform float uR; uniform float uShell; uniform vec3 uColor; uniform vec3 uSunset; uniform vec3 uSun; uniform float uIntensity;
varying vec3 vWorld;
void main(){
  vec3 rd = normalize(vWorld - cameraPosition);
  vec3 oc = uCenter - cameraPosition;
  vec3 closest = cameraPosition + rd * dot(oc, rd);
  float h = length(closest - uCenter);
  float t = clamp((h - uR) / (uShell - uR), 0.0, 1.0);
  float glow = exp(-t * 4.0) * (1.0 - t);
  vec3 L = normalize(uSun);
  float s = dot(normalize(closest - uCenter), L);
  float day = smoothstep(-0.35, 0.5, s);
  vec3 c = mix(uColor, uSunset, exp(-pow((s - 0.02) / 0.22, 2.0)) * 0.55);
  float fwd = 1.0 + 1.2 * pow(max(dot(rd, L), 0.0), 8.0);
  gl_FragColor = vec4(c * glow * (0.05 + day) * fwd * uIntensity, 1.0);
}
`;

/* Planetary rings */
export const ringVert = /* glsl */ `
varying vec3 vWorld; varying float vR;
void main(){ vR = length(position.xy); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
`;
export const ringFrag = /* glsl */ `
uniform float uInner; uniform float uOuter; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uSun; uniform vec3 uCenter; uniform float uPR; uniform vec3 uN;
varying vec3 vWorld; varying float vR;
${NOISE}
${PNOISE}
void main(){
  float x = (vR - uInner) / (uOuter - uInner);
  float dens = ringDensity(x, fwidth(x));
  if (dens < 0.003) discard;
  vec3 L = normalize(uSun), V = normalize(cameraPosition - vWorld);
  float nl = dot(uN, L), nv = dot(uN, V);
  vec3 col = mix(uC2, uC1, smoothstep(0.12, 0.35, x));
  col = mix(col, mix(uC1, uC2, 0.35), smoothstep(0.62, 0.8, x));
  col *= 0.9 + 0.2 * snoise(vec3(x * 33.0, 7.0, 1.0));
  // the face turned to the sun reflects; seen from the dark face, light only filters through thin parts
  float lit = nl * nv > 0.0 ? 0.35 + 0.65 * sqrt(abs(nl)) : 0.12 + 0.9 * (1.0 - dens) * dens;
  vec3 qq = vWorld - uCenter; float pr = dot(qq, L); float perp = length(qq - pr * L);
  float sh = pr < 0.0 ? smoothstep(uPR * 0.97, uPR * 1.03, perp) : 1.0;
  gl_FragColor = vec4(col * lit * (0.04 + 0.96 * sh) * 1.25, dens * 0.95);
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
