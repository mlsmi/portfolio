/**
 * GLSL for the contribution skyline (components/skyline/renderer.ts).
 * Everything outputs premultiplied alpha: the canvas is transparent, so
 * the hero name behind it shows through wherever the city is not.
 */

const HASH = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`;

/** The alpha that marks a pixel as part of a product's picture. */
const PICTURE = 250 / 255;
const IS_PICTURE = `(1. - step(.0035, abs(s.a - ${PICTURE.toFixed(4)})))`;

/** At most this many product screens are lit at once (renderer.ts). */
export const MAX_LIGHTS = 8;

/**
 * The product screens as light sources. Each throws its picture's own
 * average colour forward onto the wet floor, and a softer back light onto
 * whatever stands behind it.
 */
const LIGHTS = `
uniform int uLights;
uniform vec4 uLightAt[${MAX_LIGHTS}];   // x, z, turn (radians), half width
uniform vec4 uLightHue[${MAX_LIGHTS}];  // rgb * power, height
/** Distance along the screen past its edge, and out in front of it. */
vec2 facing(int i, vec2 p) {
  vec2 d = p - uLightAt[i].xy;
  float c = cos(uLightAt[i].z), s = sin(uLightAt[i].z);
  return vec2(max(abs(d.x * c - d.y * s) - uLightAt[i].w * .85, 0.), d.x * s + d.y * c);
}`;

/** One box per day. uMirror = -1 draws the city's reflection. */
export const TOWER_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 iTower;  // x, z, height, level
layout(location=3) in vec4 iMeta;   // seed, build order 0..1, drop phase, drop speed (0: none)
uniform mat4 uVP;
uniform float uMirror, uBuild, uTall, uTime, uHover;
uniform vec4 uFold;  // how far the second half of the year moves (x, z), where it starts, how much of it now
out vec3 vWorld, vNormal, vLocal;
flat out vec4 vInfo;  // seed, level, height, glow
void main() {
  float t = clamp((uBuild * 1.9 - iMeta.y) / .9, 0., 1.);
  float rise = 1. - pow(1. - t, 4.);
  float h = max(iTower.z * rise * uTall, .001);
  vec2 at = iTower.xy + uFold.xy * step(uFold.z, iTower.x) * uFold.w;
  vec3 p = vec3(aPos.x + at.x, aPos.y * h * uMirror, aPos.z + at.y);
  // A falling commit lands when its cycle wraps; the roof flares and decays.
  float since = iMeta.w > 0. ? fract(uTime * iMeta.w + iMeta.z) / iMeta.w : 99.;
  float glow = exp(-since * 2.2) * step(.98, t);
  if (float(gl_InstanceID) == uHover) glow = 1.;
  vWorld = p;
  vNormal = aNormal;
  vLocal = aPos;
  vInfo = vec4(iMeta.x, iTower.w, h, glow);
  gl_Position = uVP * vec4(p, 1.);
}`;

export const TOWER_FS = `#version 300 es
precision highp float;
in vec3 vWorld, vNormal, vLocal;
flat in vec4 vInfo;
uniform vec3 uHeat[5];
uniform vec3 uCam;
uniform float uLand, uTime, uMirror, uFloor;
uniform vec2 uFog;
uniform vec3 uHaze;
out vec4 outColor;
${HASH}
${LIGHTS}
/** Back light from the product screens on the faces turned toward them. */
vec3 backlight(vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < uLights; i++) {
    float h = uLightHue[i].w;
    vec3 to = vec3(uLightAt[i].x, h * .55, uLightAt[i].y) - vec3(vWorld.x, abs(vWorld.y), vWorld.z);
    vec2 f = facing(i, vWorld.xz);
    float d2 = dot(to, to);
    float wrap = max(dot(n, to * inversesqrt(d2)), 0.);
    float reach = f.y > 0. ? 1. : .8;
    sum += uLightHue[i].rgb * wrap * reach * h * h / (d2 + h * h * .5);
  }
  return sum;
}
void main() {
  float lv = vInfo.y / 4.;
  float glow = vInfo.w;
  vec3 heat = uHeat[int(vInfo.y + .5)];
  vec3 cyan = uHeat[4];
  vec3 ice = vec3(.86, .97, 1.);
  float y = abs(vWorld.y);
  vec3 col;

  if (vNormal.y > .5) {
    // Roof: a dark slab with a lit parapet, brighter for busier days.
    vec2 q = abs(vLocal.xz) * 2.;
    float e = max(q.x, q.y);
    float w = fwidth(e) + .02;
    float rim = smoothstep(.8 - w, .8 + w, e);
    col = mix(vec3(.018, .032, .055), cyan, .06 + .34 * lv * lv);
    col = mix(col, mix(cyan, ice, lv * .6), rim * (.16 + .84 * lv));
    col = mix(col, ice, glow * .85);
    col += backlight(vNormal) * .5 * (1. - uLand);
    col = mix(col, heat, uLand);
  } else {
    bool side = abs(vNormal.x) > .5;
    float u = (side ? vLocal.z : vLocal.x) + .5;
    // Moonlight from the front left; the other faces fall into shade.
    float key = side ? (vNormal.x < 0. ? .85 : .12) : (vNormal.z > 0. ? .42 : .1);
    col = mix(vec3(.010, .017, .030), vec3(.048, .078, .118), key);

    // Windows. One floor is uFloor units, which is 4 contributions.
    vec2 g = vec2(u * 6., y / uFloor);
    vec2 id = floor(g);
    vec2 f = fract(g);
    vec2 aa = fwidth(g);
    vec2 box = smoothstep(vec2(.2) - aa, vec2(.2) + aa, f) * smoothstep(vec2(.2) - aa, vec2(.2) + aa, 1. - f);
    float r = hash(id + vec2(vInfo.x * 317., side ? 71. : 13.));
    float lit = step(1. - (.12 + .62 * lv), r);
    float r2 = hash(id * 1.7 + vInfo.x * 91.);
    lit *= .55 + .45 * smoothstep(-.2, .5, sin(uTime * (.25 + r2 * .8) + r2 * 40.));
    // Too small to resolve: fade to the average instead of shimmering.
    float detail = 1. - smoothstep(.35, .9, max(aa.x, aa.y));
    float win = mix((.12 + .62 * lv) * .3, lit * box.x * box.y, detail);
    float inside = step(uFloor * .4, y) * step(y, vInfo.z - uFloor * .35);
    col += mix(cyan * .75, ice, r2 * r2) * win * inside * (.28 + 1.05 * lv) * (side ? .85 : 1.);

    // Light running down the corners, and the parapet line at the top.
    float edge = min(u, 1. - u);
    float ew = fwidth(u);
    float line = 1. - smoothstep(ew * .6, ew * 1.6 + .012, edge);
    float up = clamp(y / max(vInfo.z, .001), 0., 1.);
    col += cyan * line * (.05 + .34 * lv * up * up);
    float cap = 1. - smoothstep(.02, .1 + fwidth(y), vInfo.z - y);
    col = mix(col, mix(cyan, ice, lv * .7), cap * (.18 + .82 * lv));
    col += cyan * glow * (.18 + .8 * exp(-(vInfo.z - y) * 1.1));
    col += backlight(vNormal) * (.42 + .5 * win) * (1. - uLand);
    // Ground haze swallows the feet of the towers.
    col = mix(vec3(.02, .05, .075) + cyan * .05 + uHaze * .22, col, smoothstep(-.4, 1.5, y));
    col = mix(col, heat, uLand);
  }

  float d = distance(uCam, vWorld);
  float fog = smoothstep(uFog.x, uFog.y, d) * (1. - uLand);
  col = mix(col, vec3(.018, .036, .056) + uHaze * .3, fog * .86);

  float a = 1.;
  if (uMirror < 0.) {
    a = exp(-y * .28) * .62;
  }
  outColor = vec4(col * a, a);
}`;

/** The wet floor: dims the mirrored city, carries streets and light spill. */
export const GROUND_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
uniform vec4 uGround;  // centre x, z, half width, half depth
out vec3 vWorld;
void main() {
  vWorld = vec3(uGround.x + aPos.x * uGround.z, 0., uGround.y + aPos.y * uGround.w);
  gl_Position = uVP * vec4(vWorld, 1.);
}`;

export const GROUND_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform sampler2D uSpill;
uniform vec4 uCity;   // half width, half depth, pitch, weeks
uniform float uLand, uBuild, uTime;
uniform vec2 uGlass;  // opacity near the city, far from it
out vec4 outColor;
${HASH}
${LIGHTS}
/** Traffic: now and then a light runs down a street, trailing its tail. */
float traffic(float along, float street) {
  float r = hash(vec2(street, 7.3));
  float t = (r > .5 ? along : -along) * .03 + r * 17. - uTime * (.07 + .09 * r);
  return exp(-fract(t) * 13.) * step(.52, hash(vec2(floor(t), street + 3.1)));
}
void main() {
  vec3 cyan = vec3(.404, .878, .957);
  vec2 p = vWorld.xz;
  vec2 c = p / uCity.z + vec2((uCity.w - 1.) * .5, 3.);
  vec2 uv = (c + 8.5) / vec2(uCity.w + 16., 23.);
  float spill = texture(uSpill, uv).r * uBuild;

  // Streets: hairlines in the gaps between cells, near the city only.
  vec2 s = abs(fract(c) - .5);
  vec2 aa = fwidth(c);
  vec2 line = 1. - smoothstep(aa * .5, aa * 1.6, .5 - s);
  float fade = max(aa.x, aa.y);
  vec2 out2 = max(abs(p) - uCity.xy, 0.);
  float off = length(out2 * vec2(.6, 1.));
  float street = max(line.x, line.y) * (1. - smoothstep(.2, .7, fade)) * exp(-off * .16);

  float far = smoothstep(4., 60., off);
  float a = mix(uGlass.x, uGlass.y, far);
  vec3 col = vec3(.012, .020, .036) * a;
  col += cyan * (street * .075 + spill * .34);
  vec2 at = floor(c + .5);
  float cars = max(line.y * traffic(p.x, at.y), line.x * traffic(p.y, at.x + 40.));
  col += mix(cyan, vec3(.86, .97, 1.), cars) * cars * uBuild * (1. - smoothstep(.2, .7, fade)) * exp(-off * .07) * .8;
  for (int i = 0; i < uLights; i++) {
    float h = uLightHue[i].w;
    vec2 f = facing(i, p);
    float d2 = f.x * f.x + f.y * f.y;
    float front = smoothstep(-.5, .9, f.y);
    col += uLightHue[i].rgb * (mix(.12, .3, front) + street * .3) * h * h / (d2 * 1.6 + h * h * .5) * .55;
  }
  float keep = (1. - uLand) * (1. - smoothstep(60., 150., length(p * vec2(.8, 1.))));
  outColor = vec4(col, a) * keep;
}`;

/**
 * A product's own screen, standing in the city. uMirror = -1 draws it in
 * the wet floor, where it blurs with the distance from its foot.
 */
export const PANEL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
uniform vec4 uAt;    // middle of the bottom edge x, y, z, and its turn
uniform vec3 uSize;  // width, height, frame
uniform float uMirror;
out vec2 vUv;
out vec3 vWorld;
void main() {
  vec2 full = uSize.xy + 2. * uSize.z;
  vec2 local = vec2(aPos.x * .5 * full.x, (aPos.y * .5 + .5) * full.y - uSize.z);
  vUv = vec2(local.x / uSize.x + .5, local.y / uSize.y);
  float c = cos(uAt.w), s = sin(uAt.w);
  vWorld = vec3(uAt.x + c * local.x, (uAt.y + local.y) * uMirror, uAt.z - s * local.x);
  gl_Position = uVP * vec4(vWorld, 1.);
}`;

export const PANEL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uCam, uHue, uSize, uHaze;
uniform vec4 uAt, uCrop;  // crop: scale and offset into the texture (object-fit: cover)
uniform float uMirror, uPower, uAlpha, uTime;
out vec4 outColor;
void main() {
  // Rising out of the floor: nothing of it shows below the surface.
  if (vWorld.y * uMirror < 0.) discard;
  vec3 n = vec3(sin(uAt.w), 0., cos(uAt.w));
  bool front = dot(uCam - vWorld, n) > 0.;
  vec2 past = max(abs(vUv - .5) - .5, 0.) * uSize.xy;
  float rim = max(past.x, past.y);
  float on = smoothstep(0., .35, uPower);
  vec3 col;
  if (!front) {
    // From behind: a dark slab with its light leaking round the edge.
    vec2 q = (.5 - abs(vUv - .5)) * uSize.xy;
    float edge = min(q.x, q.y);
    col = vec3(.014, .021, .034) + uHue * exp(-max(edge, 0.) * 5.) * .5;
  } else if (rim > 0.) {
    float w = fwidth(rim) + 1e-4;
    float lip = smoothstep(uSize.z * .55 - w, uSize.z * .55 + w, rim);
    col = mix(vec3(.012, .018, .03), vec3(.2, .28, .34) + uHue * .3, lip * (.25 + .75 * on));
  } else {
    // Switching on: the picture opens from a bright line in the middle.
    float open = smoothstep(.02, .75, uPower);
    float seen = smoothstep(.5 * open + .012, .5 * open, abs(vUv.y - .5));
    vec2 uv = vUv * uCrop.xy + uCrop.zw;
    uv.y = 1. - uv.y;
    vec3 pic = uMirror < 0. ? textureLod(uTex, uv, 1.5 + abs(vWorld.y) * .75).rgb : texture(uTex, uv).rgb;
    float line = exp(-abs(abs(vUv.y - .5) - .5 * open) * 90.) * (1. - open) * step(.001, uPower);
    vec3 idle = vec3(.012, .019, .031) + vec3(.02, .04, .055) * (1. - vUv.y);
    col = mix(idle, pic * mix(1.25, 1., open), seen * on) + vec3(.75, .95, 1.) * line;
  }
  float a = uAlpha;
  if (uMirror < 0.) a *= exp(-abs(vWorld.y) * (rim > 0. ? 1.1 : .2)) * .74;
  outColor = vec4(col * a, a);
  // Marks the picture for the bloom passes, which must not wash it out.
  if (uMirror > 0. && front && rim <= 0. && uAlpha > .99) outColor.a = ${PICTURE.toFixed(4)};
}`;

/** Commits falling out of the sky, each onto the day it belongs to. */
export const DROP_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iDrop;  // x, z, roof height, phase
layout(location=2) in float iSpeed;
uniform mat4 uVP;
uniform vec3 uRight;
uniform float uTime, uTall, uFall;
uniform vec2 uStreak;  // half width, length
out vec2 vUv;
out float vFade;
void main() {
  float t = fract(uTime * iSpeed + iDrop.w);
  float base = iDrop.z * uTall + (1. - t) * uFall;
  vec3 p = vec3(iDrop.x, base + aPos.y * uStreak.y, iDrop.y) + uRight * aPos.x * uStreak.x;
  vUv = aPos;
  vFade = smoothstep(0., .18, t);
  gl_Position = uVP * vec4(p, 1.);
}`;

export const DROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vFade;
uniform float uAlpha;
out vec4 outColor;
void main() {
  float x = 1. - abs(vUv.x);
  float tail = pow(1. - vUv.y, 2.2);
  float head = smoothstep(.1, 0., vUv.y);
  float a = x * (tail * .55 + head) * vFade * uAlpha;
  outColor = vec4(mix(vec3(.404, .878, .957), vec3(.93, 1., 1.), head) * a, a * .5);
}`;

export const SCREEN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * .5 + .5;
  gl_Position = vec4(aPos, 0., 1.);
}`;

/** Bright pass, then a dual-filter blur down the chain. */
export const DOWN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
out vec4 outColor;
vec3 tap(vec2 uv) {
  vec4 s = texture(uTex, uv);
  return s.rgb * (1. - .7 * step(.001, uThreshold) * ${IS_PICTURE});
}
void main() {
  vec3 c = tap(vUv) * 4.;
  c += tap(vUv + uTexel * vec2(-1., -1.));
  c += tap(vUv + uTexel * vec2(1., -1.));
  c += tap(vUv + uTexel * vec2(-1., 1.));
  c += tap(vUv + uTexel * vec2(1., 1.));
  c /= 8.;
  float l = max(c.r, max(c.g, c.b));
  c *= uThreshold > 0. ? smoothstep(uThreshold * .7, uThreshold + .35, l) : 1.;
  outColor = vec4(c, 1.);
}`;

export const UP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex, uBase;
uniform vec2 uTexel;
out vec4 outColor;
void main() {
  vec3 c = vec3(0.);
  c += texture(uTex, vUv + uTexel * vec2(-2., 0.)).rgb;
  c += texture(uTex, vUv + uTexel * vec2(-1., 1.)).rgb * 2.;
  c += texture(uTex, vUv + uTexel * vec2(0., 2.)).rgb;
  c += texture(uTex, vUv + uTexel * vec2(1., 1.)).rgb * 2.;
  c += texture(uTex, vUv + uTexel * vec2(2., 0.)).rgb;
  c += texture(uTex, vUv + uTexel * vec2(1., -1.)).rgb * 2.;
  c += texture(uTex, vUv + uTexel * vec2(0., -2.)).rgb;
  c += texture(uTex, vUv + uTexel * vec2(-1., -1.)).rgb * 2.;
  outColor = vec4(c / 12. + texture(uBase, vUv).rgb * .6, 1.);
}`;

/**
 * Bloom and the haze over the horizon go out with alpha 0, so they add
 * light to the page behind (the hero name, the sky).
 */
export const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene, uBloom;
uniform float uGlow, uTime;
uniform vec3 uHaze;
uniform vec4 uSky;  // horizon (NDC y), NDC to tangent, strength, camera height over the haze's reach
out vec4 outColor;
${HASH}
void main() {
  vec4 s = texture(uScene, vUv);
  float picture = ${IS_PICTURE};
  vec3 c = s.rgb + texture(uBloom, vUv).rgb * uGlow * (1. - .88 * picture);
  // Above the horizon the haze thins with height; below it, it builds with
  // the distance to the floor, so the two meet.
  float up = (vUv.y * 2. - 1. - uSky.x) * uSky.y;
  float air = up > 0. ? .66 * exp(-up * 8.) + .34 * exp(-up * 2.6) : 1. - exp(uSky.w / min(up, -1e-4));
  c += uHaze * air * uSky.z * (1. - s.a * (up > 0. ? .9 : .72)) * (1. - picture);
  s.a = mix(s.a, 1., picture);
  // A breath of grain on the city; in the sky just enough to hide banding.
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * mix(.0055, .012, s.a) * step(.001, uGlow);
  outColor = vec4(c, s.a);
}`;
