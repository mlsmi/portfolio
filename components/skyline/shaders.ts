import { SPREAD } from "@/lib/skyline/stacks";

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

/** Where small print stands on the picture: nothing small and bright may cross it. */
const DRY = `
uniform vec4 uDry[4];  // left, bottom, right, top in pixels
uniform vec4 uKeep;    // how far to keep off each of the four
uniform float uSoft;   // how soft their edges are
float dry() {
  float kept = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 past = max(uDry[i].xy - gl_FragCoord.xy, gl_FragCoord.xy - uDry[i].zw);
    kept = max(kept, uKeep[i] * (1. - smoothstep(0., uSoft, max(past.x, past.y))));
  }
  return kept;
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
uniform float uLand, uTime, uMirror, uFloor, uHush;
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
  col = mix(col, vec3(.014, .024, .038), uHush);

  float a = 1. - smoothstep(.55, 1., uHush);
  if (uMirror < 0.) {
    a *= exp(-y * .28) * .62;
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
uniform float uLand, uBuild, uTime, uHush;
uniform vec2 uGlass;  // opacity near the city, far from it
uniform float uRim;   // how far from the camera it ends
out vec4 outColor;
${HASH}
${LIGHTS}
${DRY}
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
  col += mix(cyan, vec3(.86, .97, 1.), cars) * cars * uBuild * (1. - smoothstep(.2, .7, fade)) * exp(-off * .07) * .8 * (1. - dry());
  for (int i = 0; i < uLights; i++) {
    float h = uLightHue[i].w;
    vec2 f = facing(i, p);
    float d2 = f.x * f.x + f.y * f.y;
    float front = smoothstep(-.5, .9, f.y);
    col += uLightHue[i].rgb * (mix(.12, .3, front) + street * .3) * h * h / (d2 * 1.6 + h * h * .5) * .55;
  }
  float keep = (1. - uLand) * (1. - uHush * .84) * (1. - smoothstep(60., 150., length(p * vec2(.8, 1.))));
  keep *= 1. - smoothstep(uRim * .96, uRim, 1. / gl_FragCoord.w);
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
uniform float uMirror, uPower, uAlpha, uShine, uGain;
out vec4 outColor;
${DRY}
void main() {
  // Rising out of the floor: nothing of it shows below the surface.
  if (vWorld.y * uMirror < 0.) discard;
  vec3 n = vec3(sin(uAt.w), 0., cos(uAt.w));
  bool front = dot(uCam - vWorld, n) > 0.;
  // How far past the picture's edge, into the frame: below nothing on the picture itself.
  vec2 past = (abs(vUv - .5) - .5) * uSize.xy;
  float rim = max(past.x, past.y), w = fwidth(rim) + 1e-4;
  float on = smoothstep(0., .35, uPower);
  vec3 col;
  if (!front) {
    // From behind: a dark slab with its light leaking round the edge.
    vec2 q = (.5 - abs(vUv - .5)) * uSize.xy;
    float edge = min(q.x, q.y);
    col = vec3(.014, .021, .034) + uHue * exp(-max(edge, 0.) * 5.) * .5;
  } else {
    // Switching on: the picture opens from a bright line in the middle.
    float open = smoothstep(.02, .75, uPower);
    float seen = smoothstep(.5 * open + .012, .5 * open, abs(vUv.y - .5));
    vec2 uv = vUv * uCrop.xy + uCrop.zw;
    uv.y = 1. - uv.y;
    vec3 pic = uMirror < 0. ? textureLod(uTex, uv, 1.5 + abs(vWorld.y) * .75).rgb : texture(uTex, uv).rgb;
    float line = exp(-abs(abs(vUv.y - .5) - .5 * open) * 90.) * (1. - open) * step(.001, uPower);
    vec3 idle = vec3(.012, .019, .031) + vec3(.02, .04, .055) * (1. - vUv.y);
    pic = (1. - pow(1. - min(pic, 1.), vec3(uGain))) * uShine;
    col = mix(idle, pic * mix(1.25, 1., open), seen * on) + vec3(.75, .95, 1.) * line;
    float lip = smoothstep(uSize.z * .55 - w, uSize.z * .55 + w, rim);
    vec3 frame = mix(vec3(.012, .018, .03), (vec3(.2, .28, .34) + uHue * .3) * (uShine + 1.2 * smoothstep(1., 1.15, uShine)), lip * (.25 + .75 * on));
    // One runs into the other over a pixel, or a leaning edge would be a staircase.
    col = mix(col, frame, smoothstep(-w, 0., rim));
  }
  float a = uAlpha;
  if (uMirror < 0.) a *= exp(-abs(vWorld.y) * (rim > 0. ? 1.1 : .2)) * .74 * (1. - dry());
  outColor = vec4(col * a, a);
  // Marks the picture for the bloom passes, which must not wash it out.
  if (uMirror > 0. && front && rim <= 0. && uAlpha > .99) outColor.a = ${PICTURE.toFixed(4)};
}`;

/**
 * Blocks of any size at any angle: the set pieces built from the products'
 * own data (lib/skyline/pieces.ts). uMode says what is read off them:
 * 0 nothing, 1 a run up to uRead, 2 a light going round each ring,
 * 3 the one kind that uRead picks out (-1: all), 4 a reply on its way from
 * one of two models (reply-tower.ts), 5 a heap that is sorted, uRead of it
 * so far (stacks.ts), 6 a globe (globe.ts), 7 rings that a light goes
 * round, uRead times so far (rings.ts).
 */
export const SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 iAt;    // the middle of its foot, and its turn
layout(location=3) in vec4 iSize;  // along, up, across, and its lean
layout(location=4) in vec4 iInk;   // colour, and how brightly it shines
layout(location=5) in vec4 iMeta;  // when it goes up, its place, its part, how much of it shines
uniform mat4 uVP;
uniform vec4 uAt;      // where the piece stands, and its turn
uniform vec4 uGrown;   // per part: how far it has gone up
uniform vec4 uSpun;    // per part: how far it has gone round, 0..1; of a reply: who writes it, who was cut off; of a globe: its spin, and its lean in radians
uniform vec4 uHead;    // where the third part is, and its turn; of a reply: how far each word on its way is; of a globe: the country and the kind picked out, or -1; else the kind
uniform uvec2 uWords;  // a bit for each word of a reply: arrived, and written by the second model
uniform float uMirror, uTime, uRead, uShine, uScale;
uniform int uMode;
out vec3 vWorld, vNormal, vLocal;
flat out vec3 vSize, vFace;
flat out vec4 vInk;
flat out float vSolid, vLot;
vec2 leaned(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}
vec3 turned(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
}
// Of a pick, a floor or a rack: 1 what is on it, 0 what is not, -1 there is none.
float under(vec2 pick, vec2 own) {
  return pick.x >= 0. ? step(abs(own.x - pick.x), .5) : pick.y >= 0. ? step(abs(own.y - pick.y), .5) : -1.;
}
float shines(vec2 pick, float on) {
  return on < 0. ? 1. : mix(.62, pick.x >= 0. ? 1.9 : 1.05, on);
}
void main() {
  int part = int(iMeta.z + .5);
  float t = clamp(uGrown[part] * 1.5 - iMeta.x * .5, 0., 1.);
  float up = 1. - pow(1. - t, 3.);
  float turn = iAt.w, lean = iSize.w, tall = iSize.y, solid = iMeta.w;
  vec3 at = iAt.xyz;
  vec3 ink = iInk.rgb;
  float light = iInk.a;
  vLot = -1.;
  if (uMode == 5) {
    // Each lies where it came in, and flies to its stack in its turn: up first, then over, and down on what is there.
    float s = clamp(uRead * ${(1 + SPREAD).toFixed(2)} - iMeta.x * ${SPREAD.toFixed(2)}, 0., 1.);
    float went = smoothstep(.1, .94, s), home = smoothstep(.6, .94, s), lot = fract(iAt.x * 7.3 + iAt.y * 1.7 + iAt.z * 3.1);
    at.xz += vec2(turn, lean) * (1. - went);
    at.y = at.y * smoothstep(0., .66, s) + sin(s * 3.1416) * (.4 + .6 * lot);
    turn = lot * 6.28 * (1. - went);
    lean = 0.;
    tall = mix(.09, tall, home);
    ink = mix(vec3(.55, .68, .8), ink, home);
    light = mix(.42, light, home) * (uHead.x < 0. ? 1. : abs(iMeta.y - uHead.x) < .5 ? 1.35 : .24);
    light *= 1. + sin(s * 3.1416);
    // What was published keeps being looked at: now and then a check goes up it.
    if (iMeta.y < .5) light *= 1. + home * .4 * exp(-pow((fract(uTime * .085) * 2.2 - .4 - iMeta.x) * 7., 2.));
    solid = mix(1., solid, home);
  }
  if (uMode == 7 && part == 0) {
    // Read once: whatever has a fault falls over. Read again: what was put right is up. Pink is what was held back, from the first time on.
    float first = uRead - iMeta.x, again = first - 1.;
    float fault = step(.5, iMeta.y), held = step(1.5, iMeta.y);
    float down = clamp(first * 13., 0., 1.), mend = clamp(again * 9., 0., 1.);
    // It speeds up as it goes, and settles; getting up takes longer.
    float fell = down * down * (1. + .12 * sin(down * 9.4) * (1. - down)) * fault;
    fell *= 1. - (1. - held) * mend * mend * (3. - 2. * mend);
    lean = -fell * 1.5;
    float seen = step(0., first);
    vec3 passes = mix(vec3(.86, .97, 1.), vec3(.404, .878, .957), fault);
    ink = mix(ink, mix(passes, vec3(.949, .443, .514), held), seen);
    light *= mix(.34, mix(.95, mix(mix(.3, .66, mend), .72, held), fault), seen);
    // The light itself, as it goes by.
    float since = fract(uRead - iMeta.x);
    light *= 1. + (uRead >= iMeta.x ? 1.5 * exp(-since * 16.) : 0.);
    light *= uHead.x < 0. ? 1. : abs(iMeta.y - uHead.x) < .5 ? 1.35 : .2;
  } else if (uMode == 7) at.y *= up;
  if (uMode == 9) {
    // The light runs along the floor that is picked, from the first rack to the last, or up the one rack.
    vec2 own = vec2(iMeta.y, turn);
    float far = uHead.x >= 0. ? turn / 7. : iMeta.x;
    float s = clamp(uRead * 1.8 - far * .8, 0., 1.);
    float was = under(uHead.zw, own), now = under(uHead.xy, own);
    light *= mix(shines(uHead.zw, was), shines(uHead.xy, now), s);
    ink = mix(ink, vec3(.404, .878, .957), .8 * mix(max(was, 0.), max(now, 0.), s));
    light *= 1. + 1.6 * max(now, 0.) * s * (1. - s) * 4.;
    if (part == 0) vLot = 1. + own.y * 7.3 + iAt.y * 1.9;
    turn = 0.;
  }
  if (uMode == 1 && part == 3) {
    // A gate goes up as the rover comes to it, and dims once it is through. The last one waits.
    float since = uRead - iMeta.y, waits = step(.9995, iMeta.y), there = max(waits, smoothstep(-.02, -.004, since));
    up *= there;
    at.y *= there;
    light *= mix(.45 + 2.4 * exp(-max(since, 0.) * 110.), 1.1, waits);
  }
  vec3 size = vec3(iSize.x, tall * up, iSize.z) * step(.004, up);
  if (uMode == 6) {
    // Its cells come in from outside, the south first. The country picked out stands higher.
    float mine = uHead.x < 0. ? 0. : step(abs(iMeta.y - uHead.x), .5) * step(.5, iMeta.z);
    size *= vec3(up, 1. + 1.6 * mine, up);
    at *= 1. + (1. - up) * .45;
    light *= uHead.y < 0. || part == 0 ? 1. : abs(float(part) - 1. - uHead.y) < .5 ? 1.35 : .3;
    light = mix(light, 1.1, mine);
    ink = mix(ink, vec3(.93, .99, 1.), .75 * mine);
  }
  if (uMode == 8 && part > 0) {
    // A job comes out at the one end of its lane, and goes in at the other.
    float middle = size.x * .5, went = fract(iMeta.y + uSpun[part]) * (uHead.x + size.x) - middle;
    vec2 ends = clamp(vec2(went - middle, went + middle), 0., uHead.x);
    size.x = ends.y - ends.x;
    at.x = -.5 * (ends.x + ends.y);
  }
  vec3 p = aPos * size, n = aNormal;
  p.xy = leaned(p.xy, lean);
  n.xy = leaned(n.xy, lean);
  p = turned(p, turn);
  n = turned(n, turn);
  if (uMode == 1) {
    if (part == 2) {
      p = turned(p + at, uHead.w);
      n = turned(n, uHead.w);
      at = uHead.xyz;
    } else if (part == 0 && iMeta.y >= 0.) {
      // Read already, being read just now, or still to come.
      float since = uRead - iMeta.y;
      light *= since >= 0. ? 1. + 2.4 * exp(-since * 110.) : .22;
    }
  } else if (uMode == 2) {
    light *= .34 + 1.15 * exp(-fract(uSpun[part] * 2.6 + float(part) * .37 - iMeta.y) * 5.5);
  } else if (uMode == 3 && part == 1) {
    // Everyone wanders a little round where they belong.
    float seed = fract(iAt.x * 13.7 + iAt.z * 7.3);
    float loose = step(iSize.y, .3);
    at.xz += vec2(sin(uTime * (.3 + seed * .5) + seed * 40.), cos(uTime * (.26 + seed * .4) + seed * 23.)) * .07 * loose;
    light *= uRead < 0. ? 1. : abs(iMeta.y - uRead) < .5 ? 1.8 : .1;
  } else if (uMode == 4) {
    // What stands on something goes up and down with it.
    at.y *= up;
    vec3 second = vec3(.95, .98, 1.);
    if (part == 2) {
      // A word of the reply: dark until it is there, then in its writer's colour.
      uint word = 1u << uint(iMeta.y + .5);
      if ((uWords.y & word) != 0u) ink = second;
      light *= (uWords.x & word) != 0u ? 1. : .09;
    } else if (part == 1) {
      bool post = iMeta.y > 9.;
      // 0 and 1 are the models' own ways, 2 is where both go.
      float line = post ? iMeta.y - 10. : floor(iMeta.y * .5);
      float mine = line > 1.5 ? uSpun.x : line;
      bool cut = line == uSpun.y;
      float on = mine == uSpun.x ? 1. : 0.;
      ink = cut ? vec3(.949, .443, .514) : mine < .5 ? iInk.rgb : second;
      if (post) {
        light *= line > 1.5 ? .85 : cut ? .7 : .3 + .7 * on;
      } else {
        float along = iMeta.y - line * 2.;
        float words = 0.;
        for (int i = 0; i < 4; i++) words += exp(-pow((along - uHead[i]) * 34., 2.));
        light *= cut ? .5 * step(.5, fract(along * 16.)) : .13 + on * (.3 + 1.5 * words);
      }
    } else if (iMeta.y >= 0.) {
      // A window: somebody is always up.
      float seed = fract(sin(iMeta.y * 12.9898) * 43758.5453);
      light *= .3 + .8 * smoothstep(-.6, .8, sin(uTime * (.2 + seed * .5) + seed * 40.));
    }
  }
  p += at;
  if (uMode == 2) {
    float gone = -uSpun[part] * 6.2831853;
    p.xy = leaned(p.xy, gone);
    n.xy = leaned(n.xy, gone);
  } else if (uMode == 6) {
    float gone = uSpun.x * 6.2831853 + (1. - up) * .9;
    p = turned(p, gone);
    n = turned(n, gone);
    p.zy = leaned(p.zy, -uSpun.y);
    n.zy = leaned(n.zy, -uSpun.y);
  } else if (uMode == 7 && part == 1) {
    float gone = uRead * 6.2831853;
    p = turned(p, gone);
    n = turned(n, gone);
  }
  p = turned(p * uScale, uAt.w) + uAt.xyz;
  n = turned(n, uAt.w);
  p.y *= uMirror;
  vWorld = p;
  vNormal = n;
  vLocal = aPos;
  vSize = size;
  vFace = aNormal;
  vInk = vec4(ink, light * uShine * smoothstep(0., .25, t));
  vSolid = solid;
  gl_Position = up <= 0. ? vec4(2., 2., 2., 1.) : uVP * vec4(p, 1.);
}`;

export const SOLID_FS = `#version 300 es
precision highp float;
in vec3 vWorld, vNormal, vLocal;
flat in vec3 vSize, vFace;
flat in vec4 vInk;
flat in float vSolid, vLot;  // a floor of a rack has windows, each its own
uniform vec3 uCam, uHaze;
uniform vec2 uFog;
uniform float uMirror, uAlpha, uTime;
uniform float uAura;  // how much air it has round it, that glows at its edge
out vec4 outColor;
${HASH}
${LIGHTS}
${DRY}
void main() {
  if (vWorld.y * uMirror < -.001) discard;
  // How far in from the edge of this face, in world units.
  vec3 in3 = (.5 - abs(vec3(vLocal.x, vLocal.y - .5, vLocal.z))) * vSize;
  vec2 q = abs(vFace.y) > .5 ? in3.xz : abs(vFace.x) > .5 ? in3.zy : in3.xy;
  float edge = min(q.x, q.y);
  float w = fwidth(edge) + 1e-5;
  float line = 1. - smoothstep(w * .8, w * 2., edge);
  vec3 n = normalize(vNormal);
  float key = max(dot(n, vec3(-.55, .6, .58)), 0.);
  vec3 col = mix(vec3(.010, .018, .031), vec3(.05, .08, .118), key);
  for (int i = 0; i < uLights; i++) {
    float h = uLightHue[i].w;
    vec3 to = vec3(uLightAt[i].x, h * .55, uLightAt[i].y) - vec3(vWorld.x, abs(vWorld.y), vWorld.z);
    float d2 = dot(to, to);
    col += uLightHue[i].rgb * max(dot(n, to * inversesqrt(d2)), 0.) * .16 * h * h / (d2 + h * h * .5);
  }
  float body = mix(.07 + .1 * step(.5, n.y), .5 + .5 * key + .14 * line, vSolid);
  if (vLot > 0. && abs(vFace.y) < .5) {
    // Until it is picked it is a dark floor with somebody in.
    float on = smoothstep(.9, 1.35, vInk.a);
    bool side = abs(vFace.x) > .5;
    vec2 rows = vec2(floor((side ? vSize.z : vSize.x) / .3), max(1., floor(vSize.y / .4)));
    vec2 g = vec2((side ? vLocal.z : vLocal.x) + .5, vLocal.y) * rows, id = floor(g), f = fract(g), aa = fwidth(g);
    vec2 box = smoothstep(vec2(.22) - aa, vec2(.22) + aa, f) * smoothstep(vec2(.22) - aa, vec2(.22) + aa, 1. - f);
    float r = hash(id + vec2(vLot, side ? 71. : 13.)), r2 = hash(id * 1.7 + vLot);
    float lit = step(.42, r) * (.5 + .5 * smoothstep(-.2, .5, sin(uTime * (.25 + r2 * .8) + r2 * 40.)));
    body = mix(.16 + .16 * key, body, on);
    col += mix(vec3(.30, .72, .82), vec3(.86, .97, 1.), r2 * r2) * mix(.18, lit * box.x * box.y, 1. - smoothstep(.35, .9, max(aa.x, aa.y))) * (1. - on) * vInk.a * (side ? .4 : .85);
  }
  col += vInk.rgb * vInk.a * max(body, line * (1. - vSolid * .5));
  if (uAura > 0.) col += vec3(.09, .3, .38) * uAura * pow(1. - max(dot(n, normalize(uCam - vec3(vWorld.x, vWorld.y * uMirror, vWorld.z))), 0.), 3.5);
  float fog = smoothstep(uFog.x, uFog.y, distance(uCam, vWorld));
  col = mix(col, vec3(.018, .036, .056) + uHaze * .3, fog * .7);
  float a = uAlpha;
  if (uMirror < 0.) a *= exp(-abs(vWorld.y) * .24) * .66 * (1. - dry());
  outColor = vec4(col * a, a);
}`;

/**
 * A board of dots that turn over (lib/skyline/dots.ts), on the same quad as a
 * product's screen. The texture has a texel per dot: what it showed, and what
 * it is going to: 0 dark, 1 lit, 2 lit as what a language adds.
 */
export const DOTS_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vWorld;
uniform highp usampler2D uDots;
uniform vec3 uCam, uSize;
uniform vec4 uAt;
uniform float uMirror, uPower, uAlpha, uShine, uFlip;
out vec4 outColor;
${HASH}
${DRY}
vec3 inkOf(uint what) {
  return what == 0u ? vec3(.030, .046, .066) : what == 1u ? vec3(.80, .87, .92) : vec3(.404, .878, .957) * 1.12;
}
void main() {
  if (vWorld.y * uMirror < 0.) discard;
  vec3 n = vec3(sin(uAt.w), 0., cos(uAt.w));
  vec2 count = vec2(textureSize(uDots, 0));
  vec2 past = max(abs(vUv - .5) - .5, 0.) * uSize.xy;
  float rim = max(past.x, past.y);
  vec3 col;
  if (dot(uCam - vWorld, n) < 0.) {
    col = vec3(.014, .021, .034);
  } else if (rim > 0.) {
    float w = fwidth(rim) + 1e-4;
    col = mix(vec3(.010, .016, .026), vec3(.26, .40, .48), smoothstep(uSize.z * .6 - w, uSize.z * .6 + w, rim) * uShine);
  } else {
    vec2 g = vec2(vUv.x, 1. - vUv.y) * count;
    ivec2 id = clamp(ivec2(floor(g)), ivec2(0), ivec2(count) - 1);
    uvec2 dot2 = texelFetch(uDots, id, 0).rg;
    // They turn from the left to the right, never two quite together.
    float order = float(id.x) / count.x * .72 + hash(vec2(id)) * .1;
    float t = dot2.r == dot2.g ? 1. : clamp((uFlip - order) / .16, 0., 1.);
    // Each turns about its own diagonal: narrow half way, and from there on it shows its other side.
    vec2 f = fract(g) - .5;
    vec2 across = vec2(f.x + f.y, f.y - f.x) * .7071;
    float wide = max(abs(cos(t * 3.14159)), .06);
    float d = length(vec2(across.x / wide, across.y));
    float px = max(fwidth(g.x), fwidth(g.y));
    float aa = px * .9 / wide;
    float disc = 1. - smoothstep(.43 - aa, .43 + aa, d);
    uint what = t < .5 ? dot2.r : dot2.g;
    // Never read as flat: a little light from above, and the shade of the hole it sits in.
    vec3 face = inkOf(what) * (1.04 - .24 * f.y) * (what == 0u ? 1. : uShine * uPower);
    vec3 hole = vec3(.012, .019, .029);
    col = mix(hole, face, mix(disc, .66, smoothstep(.5, 1.1, px)));
  }
  float a = uAlpha;
  if (uMirror < 0.) a *= exp(-abs(vWorld.y) * .16) * .6 * (1. - dry());
  outColor = vec4(col * a, a);
}`;

/** Commits falling out of the sky, each onto the day it belongs to. */
export const DROP_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iAt;   // x, y, z of its head, and how much of it shows
layout(location=2) in vec4 iInk;  // its colour, and the length of its tail
uniform mat4 uVP;
uniform vec3 uRight, uUp;  // of the camera: from above, the tail points away from it
uniform vec2 uStreak;  // half width, length
out vec2 vUv;
flat out vec4 vInk;
void main() {
  float tail = aPos.y * uStreak.y * iInk.w;
  vec3 p = iAt.xyz + vec3(0., tail, 0.) + uRight * aPos.x * uStreak.x + uUp * (aPos.y - .06) * uStreak.x * 2.;
  vUv = aPos;
  vInk = vec4(iInk.rgb, iAt.w);
  gl_Position = uVP * vec4(p, 1.);
}`;

export const DROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
flat in vec4 vInk;
uniform float uAlpha;
out vec4 outColor;
${DRY}
void main() {
  float x = 1. - abs(vUv.x);
  float tail = pow(1. - vUv.y, 2.2);
  float head = smoothstep(.1, 0., vUv.y);
  float a = x * (tail * .55 + head) * vInk.a * uAlpha;
  a *= 1. - dry();
  outColor = vec4(mix(vInk.rgb, vec3(.93, 1., 1.), head * .85) * a, a * .5);
}`;

/** At most this many products have squares in the gate (renderer.ts). */
export const MAX_BLOCKS = 8;

/** The gate, and which squares it has. */
const FIELD = `
uniform vec4 uGate;    // left, back, height, pitch
uniform vec2 uCells;   // columns, rows
uniform int uBlocks;
uniform vec3 uBlock[${MAX_BLOCKS}];  // first column, squares, light`;

/** Whether there is a square, and what of it a pixel covers. */
const SQUARES = `
${FIELD}
/** The light of the square at a cell, 0 where there is none. */
float lightOf(vec2 id) {
  if (id.y < 0. || id.y >= uCells.y) return 0.;
  for (int i = 0; i < uBlocks; i++) {
    float column = id.x - uBlock[i].x;
    if (column >= 0. && column * uCells.y + id.y < uBlock[i].y) return uBlock[i].z;
  }
  return 0.;
}
/** How much of the pixel lies on the square, from the middle of its cell. */
float cover(vec2 cell, float size) {
  vec2 off = abs(fract(cell) - .5);
  vec2 aa = max(fwidth(cell), 1e-4);
  vec2 on = smoothstep(vec2(size * .5) + aa * .5, vec2(size * .5) - aa * .5, off);
  // Too small to resolve: fade to the average instead of shimmering.
  on = mix(on, vec2(size), smoothstep(.45, .95, aa));
  return on.x * on.y;
}`;

/** The gate assembles from the first test to the last: when a square is due, and for how long it has been there, less than nothing while it is not. */
const BORN = `
uniform float uBuilt;
float dueOf(vec2 id) {
  return (id.x / uCells.x) * .9 + hash(id + 11.) * .12;
}
float bornOf(vec2 id) {
  return uBuilt * 1.25 - dueOf(id);
}`;

/** A plane of light over the city, one square per test (lib/skyline/gate.ts). */
export const GATE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
uniform vec4 uGate;
uniform vec2 uCells;
out vec2 vCell;
void main() {
  vCell = (aPos * .5 + .5) * uCells;
  vec2 at = uGate.xy + vCell * uGate.w;
  gl_Position = uVP * vec4(at.x, uGate.z, at.y, 1.);
}`;

export const GATE_FS = `#version 300 es
precision highp float;
in vec2 vCell;
uniform float uOn, uLevel, uTime;  // there at all, how bright
out vec4 outColor;
${HASH}
${SQUARES}
${BORN}
void main() {
  vec2 id = floor(vCell);
  float light = lightOf(id);
  if (light <= 0.) discard;
  float seed = hash(id + 11.);
  float born = bornOf(id);
  float there = smoothstep(0., .07, born);
  float fresh = there * exp(-max(born, 0.) * 14.) * step(uBuilt, .999);
  float size = ${0.72} * (.35 + .65 * there);
  float on = cover(vCell, size) * there;
  float breath = .86 + .14 * sin(uTime * (.3 + seed * .9) + seed * 40.);
  float level = light * uLevel * breath;
  vec3 col = mix(vec3(.404, .878, .957), vec3(.93, 1., 1.), fresh * .8) * (level + fresh * .7);
  // A little solid, so that what is under it steps back.
  float a = on * clamp(level * .9 + .18 + fresh * .5, 0., 1.);
  outColor = vec4(col * on, a) * uOn;
}`;

/** Its squares come from the board of dots (DOTS_FS): they take off from there one by one, tumble across, and lie down in their places. */
export const FLOCK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
uniform vec4 uFrom;   // the middle of the board's lower edge x, y, z, and its turn
uniform vec4 uBoard;  // its width and height, its columns and rows
uniform float uLevel;
out float vInk, vWhite;
${HASH}
${FIELD}
${BORN}
void main() {
  int left = gl_InstanceID;
  vec3 of = vec3(0.);
  for (int i = 0; i < uBlocks; i++) {
    of = uBlock[i];
    if (left < int(of.y)) break;
    left -= int(of.y);
  }
  vec2 id = vec2(of.x + floor(float(left) / uCells.y), mod(float(left), uCells.y));
  float seed = hash(id + 19.);
  float now = uBuilt * 1.25, due = dueOf(id), off = -.5 + .36 * hash(id + 5.);
  float t = clamp((now - off) / (due - off), 0., 1.);
  float e = t * t * (3. - 2. * t), air = sin(3.1416 * e);
  // Off its face first, and then over the city.
  float peel = 6.75 * t * (1. - t) * (1. - t);
  vec3 right = vec3(cos(uFrom.w), 0., -sin(uFrom.w));
  vec2 place = (floor(vec2(hash(id + 3.), hash(id + 7.)) * uBoard.zw) + .5) / uBoard.zw;
  vec3 from = uFrom.xyz + right * (place.x - .5) * uBoard.x + vec3(0., place.y * uBoard.y, 0.);
  vec2 cell = uGate.xy + (id + .5) * uGate.w;
  vec3 at = mix(from, vec3(cell.x, uGate.z, cell.y), e) + air * vec3(sin(seed * 40.) * 2.4, 1.5 + seed * 6., cos(seed * 57.) * 2.4);
  at += vec3(-right.z, 0., right.x) * peel * (3. + 2.5 * seed);
  vec3 a = normalize(mix(right, vec3(1., 0., 0.), e));
  vec3 b = normalize(mix(vec3(0., 1., 0.), vec3(0., 0., 1.), e));
  float roll = air * (seed - .5) * 9.;
  b = cos(roll) * b + sin(roll) * cross(a, b);
  float size = mix(uBoard.x / uBoard.z, uGate.w, e) * ${0.36};
  vWhite = 1. - e;
  // From where it lies down on it is one of the gate's.
  vInk = of.z * mix(1.1, uLevel, e) * smoothstep(0., .06, t) * (1. - smoothstep(0., .07, now - due));
  gl_Position = vInk > .002 ? uVP * vec4(at + (a * aPos.x + b * aPos.y) * size, 1.) : vec4(2., 2., 2., 1.);
}`;

export const FLOCK_FS = `#version 300 es
precision highp float;
in float vInk, vWhite;
out vec4 outColor;
void main() {
  outColor = vec4(mix(vec3(.404, .878, .957), vec3(.93, 1., 1.), vWhite) * vInk, clamp(vInk * .9 + .1, 0., 1.));
}`;

/** Where a commit meets the gate the squares round it light up. */
export const PING_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iAt;   // x, z, how far the ring has run, its strength
layout(location=2) in vec4 iInk;  // colour, and the strength of the squares it hit
uniform mat4 uVP;
uniform vec4 uGate;
uniform float uReach;
out vec2 vCell;
out vec2 vMiddle;
flat out vec4 vAt, vInk;
void main() {
  vec2 at = iAt.xy + aPos * uReach;
  vCell = (at - uGate.xy) / uGate.w;
  vMiddle = (iAt.xy - uGate.xy) / uGate.w;
  vAt = iAt;
  vInk = iInk;
  gl_Position = uVP * vec4(at.x, uGate.z + .03, at.y, 1.);
}`;

export const PING_FS = `#version 300 es
precision highp float;
in vec2 vCell, vMiddle;
flat in vec4 vAt, vInk;
uniform float uOn, uReach;
out vec4 outColor;
${HASH}
${SQUARES}
${BORN}
void main() {
  vec2 id = floor(vCell);
  // Only squares that are there already: the rain is ahead of the gate.
  float there = smoothstep(.05, .2, bornOf(id));
  if (vAt.w + vInk.a < .004 || there <= 0. || lightOf(id) <= 0.) discard;
  float d = distance(id + .5, vMiddle) * uGate.w;
  float ring = exp(-pow((d - vAt.z) * 1.5, 2.)) * vAt.w;
  // What is stopped, in pink, keeps more squares lit than what goes through.
  float hit = exp(-d * d * mix(.34, 1.1, step(.6, vInk.g))) * vInk.a;
  float a = clamp(ring + hit, 0., 1.) * smoothstep(uReach, uReach * .7, d) * cover(vCell, ${0.72}) * there * uOn;
  vec3 col = mix(vInk.rgb, vec3(.93, 1., 1.), hit * hit * .35);
  outColor = vec4(col * a, a * .75);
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
uniform vec4 uHole; // where the page shows through: from, to, how softly it begins, and how solid the picture is over it
uniform float uParts; // whether it does
uniform float uLid; // how much of a dark line with words on it lies along the picture's lower edge
out vec4 outColor;
${HASH}
/** Above the horizon the haze thins with height; below it, it builds with the distance to the floor, so the two meet. */
float air(float up) {
  return up > 0. ? .66 * exp(-up * 8.) + .34 * exp(-up * 2.6) : 1. - exp(uSky.w / min(up, -1e-4));
}
void main() {
  vec4 s = texture(uScene, vUv);
  float picture = ${IS_PICTURE};
  vec3 c = s.rgb + texture(uBloom, vUv).rgb * uGlow * (1. - .88 * picture);
  float up = (vUv.y * 2. - 1. - uSky.x) * uSky.y;
  // What stands in it takes on some, less the higher it rises: no step at the horizon.
  c += uHaze * air(up) * uSky.z * (1. - s.a * mix(.72, .9, smoothstep(0., .3, up))) * (1. - picture);
  s.a = mix(s.a, 1., picture);
  // A breath of grain on the city; in the sky just enough to hide banding.
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * mix(.0055, .012, s.a) * step(.001, uGlow);
  if (uParts > 0.) {
    // As dark as the page, but for where its words are read: those go dark on their last lines before it.
    // A little of the scene's light falls on them, as long as there is any at its lower edge.
    float y = 1. - vUv.y;
    float end = 1. - smoothstep(uHole.y - uHole.z, uHole.y, y);
    float gap = smoothstep(uHole.x, uHole.x + uHole.z, y) * end;
    float open = smoothstep(uHole.x + uHole.z * .5, uHole.x + uHole.z * 4., y) * end;
    float light = min(.3, air((1. - 2. * uHole.x - uSky.x) * uSky.y)) * mix(1., smoothstep(0., uHole.z * 9., y - uHole.x), uLid);
    vec3 page = vec3(5., 7., 13.) / 255.;
    float solid = mix(s.a, 1., uHole.w);
    c = mix(c + page * (solid - s.a), uHaze * light * exp(-(y - uHole.x) * 9.) + page * (1. - open) * uHole.w, gap);
    s.a = solid * (1. - open);
  }
  outColor = vec4(c, s.a);
}`;
