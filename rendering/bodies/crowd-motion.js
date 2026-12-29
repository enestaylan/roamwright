/**
 * Animals of a crowd that move their own bodies in the vertex shader, one draw for all of them: legs that hold the ground (`legsMotion`),
 * a snake that slides along its own path (`serpentMotion`), a fish that swims (`swimMotion`), wings that beat (`wingsMotion`, `companyMotion`), one that lies and breathes (`restMotion`). A motion is handed to the surface material
 * (`surfaceMaterial({ skin: true, hide: true, motion })`), and `shadow()` gives the depth material that moves its shadow alike
 * (`mesh.customDepthMaterial`). Its meshes are InstancedMeshes that carry the attributes each motion names.
 *
 * ```js
 * const crab = legsMotion({ legs: CRAB_LEGS, stride: 0.52 }); // for `createMovingCrowd` and its material
 * const wings = wingsMotion;
 * ```
 *
 * @level matter
 * @need legs that step, wings that beat or a snake that winds, moved by the shader alone
 * @module
 */

import { Color, MeshDepthMaterial, MeshDistanceMaterial, Vector2, Vector3, Vector4 } from 'three';
import { glslFloat } from '../gpu/glsl-literal.js';

// `clear`: its wings let the light through. Their shadow's vertex shader is told so, and they are drawn apart from the body, blended over what lies behind:
// `film` is the motion of the material that draws them (`createMovingCrowd`).
function motion(key, uniforms, body, thin = false, clear = false) {
  const declare = shader => shader.replace('#include <common>', `#include <common>\n${body}`);
  const vertex = shader =>
      declare(shader)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, movedAt = position; crowdMove(movedAt, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;'),
    cast = Material => {
      const material = new Material();
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader =
          (clear ? '#define CLEAR_WINGS\n' : '') +
          declare(shader.vertexShader).replace(
            '#include <begin_vertex>',
            'vec3 movedAt = position, movedFace = vec3(0.0, 1.0, 0.0); crowdMove(movedAt, movedFace); vec3 transformed = movedAt;',
          );
      };
      material.customProgramCacheKey = () => 'crowd:' + key;
      return material;
    };
  const moves = { key, uniforms, vertex, thin, shadow: () => cast(MeshDepthMaterial), pointShadow: () => cast(MeshDistanceMaterial) };
  return clear ? { ...moves, sheer: 'apart', film: { ...moves, key: key + '-film', sheer: 'alone' } } : moves;
}

const MOST_LEGS = 8,
  MOST_PARTS = 6;
/**
 * Six or eight legs that step by the way the body goes, and parts that stir (feelers, palps, a tail).
 *
 * `aStep`, a vec4 to each instance: how far it has gone in strides, how high it lifts its feet now (0 standing to 1), how far it turns
 * in a stride (radians, left above 0), and its own time in radians, which its feelers stir by. The points carry `aLimb`
 * (hide-builder.js): 0 the body, leg * 4 + 1, 2, 3 a leg's thigh, shin and foot, and below 0 the parts that stir.
 *
 * @param {object} o
 * @param {{ hip: number[], knee: number[], ankle: number[], toe: number[], phase: number }[]} o.legs At rest, in the body's own
 *   lengths; `phase` in strides: legs that step together share it.
 * @param {number} o.stride How far the body goes while each foot steps once.
 * @param {number} [o.duty=0.62] The share of a stride a foot stands.
 * @param {number} [o.lift] How high a foot is carried; an eighth of a stride or so when left out.
 * @param {number} [o.bob] How far the body rises and falls with its steps.
 * @param {{ at: number[], swing: number, lift?: number }[]} [o.parts] What stirs: where it joins the body and how far it swings
 *   (radians).
 * @param {number} [o.sway] How far a long body winds from side to side with its steps, at its tail's end.
 * @param {number} [o.curl=0] How far that end lies to a side at rest, by each one's own time.
 * @returns {object} The motion, for `createMovingCrowd` and the material that draws its crowd.
 */
export function legsMotion({ legs, stride, duty = 0.62, lift = stride * 0.12, bob = 0, parts = [], sway = 0, curl = 0 }) {
  const uniforms = {
    uLegs: {
      value: Array.from({ length: MOST_LEGS * 4 }, (_, i) => {
        const leg = legs[i >> 2],
          at = leg?.[['hip', 'knee', 'ankle', 'toe'][i & 3]] ?? [0, 0, 0];
        return new Vector4(at[0], at[1], at[2], leg?.phase ?? 0);
      }),
    },
    uGait: { value: new Vector4(stride, duty, lift, bob) },
    uSway: { value: new Vector2(sway, curl) },
    uParts: { value: Array.from({ length: MOST_PARTS }, (_, i) => new Vector4(...(parts[i]?.at ?? [0, 0, 0]), parts[i]?.swing ?? 0)) },
  };
  return motion(
    'legs',
    uniforms,
    `/* glsl */
attribute vec4 aStep; attribute float aLimb;
uniform vec4 uLegs[${MOST_LEGS * 4}]; uniform vec4 uGait; uniform vec4 uParts[${MOST_PARTS}]; uniform vec2 uSway;
float sideways(float z) {
  float back = max(0.0, 0.1 - z);
  return uSway.x * aStep.y * (0.18 + 1.6 * back) * sin(6.2832 * aStep.x + 7.0 * z) + uSway.y * sin(aStep.w) * back * back;
}
vec3 aboutUp(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
// v turned by the least turn that brings the unit way a to the unit way b
vec3 brought(vec3 v, vec3 a, vec3 b) {
  vec3 k = cross(a, b); float c = dot(a, b);
  return c < -0.999 ? v : v * c + cross(k, v) + k * dot(k, v) / (1.0 + c);
}
void crowdMove(inout vec3 p, inout vec3 n) {
  float stand = aStep.y, round = 6.2832 * aStep.x, side = sideways(p.z);
  vec3 borne = vec3(sin(round) * 0.35, sin(2.0 * round + 1.0), 0.0) * uGait.w * stand; // the body rides its steps
  if (aLimb < -0.5) {
    vec4 part = uParts[int(-aLimb - 0.5)];
    float t = aStep.w + 2.1 * float(int(-aLimb - 0.5));
    vec3 q = p - part.xyz, about = vec3(sin(1.3 * t) * 0.7, sin(t) + 0.4 * sin(2.7 * t), 0.0) * part.w;
    q += cross(about, q) + 0.5 * cross(about, cross(about, q)); n = normalize(n + cross(about, n));
    p = part.xyz + q + borne;
  } else if (aLimb > 0.5) {
    int leg = int(aLimb - 0.5) / 4, link = int(aLimb + 0.5) - leg * 4 - 1;
    vec3 hip = uLegs[leg * 4].xyz, knee = uLegs[leg * 4 + 1].xyz, ankle = uLegs[leg * 4 + 2].xyz, toe = uLegs[leg * 4 + 3].xyz;
    float cycle = fract(aStep.x + uLegs[leg * 4].w), duty = uGait.y,
      swing = max(0.0, (cycle - duty) / (1.0 - duty)),
      on = 0.5 * duty - cycle + swing * swing * (3.0 - 2.0 * swing), // strides ahead of its rest: back as fast as the body goes on
      turn = aStep.z * on;
    vec3 hip2 = hip + borne + vec3(sideways(hip.z), 0.0, 0.0), toe2 = aboutUp(toe, turn) + vec3(0.0, 0.0, uGait.x * on);
    toe2.y += uGait.z * stand * sin(3.14159 * swing);
    vec3 ankle2 = toe2 + aboutUp(ankle - toe, turn);
    float thigh = distance(hip, knee), shin = distance(knee, ankle);
    vec3 way = ankle2 - hip2; float far = length(way); way /= max(far, 1e-6);
    float reach = clamp(far, abs(thigh - shin) + 1e-5, thigh + shin - 1e-5);
    ankle2 = hip2 + way * reach; // a foot just out of reach draws its heel after the leg
    vec3 pole = aboutUp(knee - hip, turn); pole = normalize(pole - way * dot(pole, way) + vec3(0.0, 1e-6, 0.0));
    float along = (thigh * thigh - shin * shin + reach * reach) / (2.0 * reach);
    vec3 knee2 = hip2 + way * along + pole * sqrt(max(0.0, thigh * thigh - along * along));
    vec3 from = link == 0 ? hip : link == 1 ? knee : ankle, to = link == 0 ? knee : link == 1 ? ankle : toe,
      from2 = link == 0 ? hip2 : link == 1 ? knee2 : ankle2, to2 = link == 0 ? knee2 : link == 1 ? ankle2 : toe2;
    vec3 was = normalize(to - from), is = normalize(to2 - from2);
    p = from2 + brought(p - from, was, is); n = brought(n, was, is);
  } else {
    float slope = (sideways(p.z + 0.01) - side) / 0.01;
    n = normalize(vec3(n.x, n.y, n.z - slope * n.x)); p.x += side; p += borne;
  }
}
`,
  );
}

/**
 * A great flier with two pairs of clear wings and a long tail that trails and can curl (rendering/animals/flier-company.js). The points of its wings carry in
 * `aLimb` how far out from the hinge they lie, every other point 0.
 *
 * `aFlier`, a vec3 to each instance: its own time (radians), how hard it beats (0 gliding to 1), and how its tail curls (radians to a metre, up above 0).
 *
 * @param {object} o
 * @param {{ value: number }} o.time The clock, in seconds.
 * @param {{ rate: number, swing: number, lag: number, glide: number, lift?: number }} o.beat Beats a second; how far a wing swings either side of `lift`,
 *   radians; how far the hind pair beats behind the fore, radians; and how high a gliding one holds them, radians.
 * @param {{ rate: number, wave: number, reach: [number, number] }} o.sway How the tail sways: waves a second, radians along a metre of it, and metres a metre
 *   [up, across].
 * @param {number} o.tailRoot Where along z the tail begins. @param {{ y: number, z: number }} [o.tailJoint] Where it begins to curl: its root if not given.
 * @param {number} [o.splitZ=0] Where along z the fore wings end and the hind ones begin.
 * @returns {object} The motion, for `createMovingCrowd` and the material that draws its crowd; its `film`, the same for the material of its wings.
 */
export function companyMotion({ time, beat, sway, tailRoot, tailJoint = { y: 0, z: tailRoot }, splitZ = 0 }) {
  return motion(
    'company',
    {
      uTime: time,
      uStroke: { value: new Vector4(beat.swing, beat.lift ?? 0, beat.glide, beat.lag) },
      uRate: { value: new Vector3(beat.rate * 6.2832, sway.rate * 6.2832, splitZ) },
      uTail: { value: new Vector4(tailRoot, sway.wave, ...sway.reach) },
      uJoint: { value: new Vector2(tailJoint.y, tailJoint.z) },
      uGlow: { value: new Color(0, 0, 0) },
    },
    `/* glsl */
attribute vec3 aFlier; attribute float aLimb; varying float vBlur;
uniform float uTime; uniform vec4 uStroke; uniform vec3 uRate; uniform vec4 uTail; uniform vec2 uJoint;
void crowdMove(inout vec3 p, inout vec3 n) {
  vBlur = 0.0;
  if (aLimb > 0.0) {
#ifdef CLEAR_WINGS
    p.x -= sign(p.x) * aLimb; return; // drawn in to their hinges, they cast nothing
#endif
    float side = sign(p.x), lag = p.z > uRate.z ? 0.0 : uStroke.w,
      angle = side * mix(uStroke.z, uStroke.y + uStroke.x * sin(uTime * uRate.x + aFlier.x - lag), aFlier.y);
    vec2 turn = vec2(cos(angle), sin(angle));
    p.xy += side * aLimb * (turn - vec2(1.0, 0.0));
    n.xy = mat2(turn.x, turn.y, -turn.y, turn.x) * n.xy;
  } else if (p.z < uTail.x) {
    float u = uTail.x - p.z, w = uTime * uRate.y + aFlier.x - u * uTail.y, curl = aFlier.z;
    if (abs(curl) > 0.0001 && p.z < uJoint.y) { // its middle line bent to an arc, no longer than it was
      float angle = (uJoint.y - p.z) * curl, radius = 1.0 / curl - (p.y - uJoint.x);
      vec2 arc = vec2(cos(angle), sin(angle));
      p.y += radius * (1.0 - arc.x); p.z = uJoint.y - radius * arc.y;
      n.yz = mat2(arc.x, arc.y, -arc.y, arc.x) * n.yz;
    }
    p.y += sin(w) * uTail.z * u; p.x += sin(w * 0.7 + 1.3) * uTail.w * u;
  }
}
`,
    true,
    true,
  );
}

const STEPS = 14;
/**
 * A snake: every part of it goes where its head went. Its body lies along -z from its snout at the origin, belly on y = 0.
 *
 * To each instance: `aWave` (how far its head has gone along its path in its own lengths; how strongly it bends, radians; how far it
 * has reared, 0 to 1; its tongue, 0 to 1), `aTrail` (its heading at half its length and at its tail less the head's, radians; the
 * first bend's shift; its own time) and `aLie` (how much higher the ground is at a third, two thirds and the whole of its length,
 * in its lengths).
 *
 * @param {object} [o]
 * @param {number} [o.waves=1.6] Bends along its body at once.
 * @param {number} [o.rear=0.3] The share of its length it lifts when it rears.
 * @param {number} [o.hood=0] How far it spreads a hood when it does.
 * @returns {object} The motion, for `createMovingCrowd` and the material that draws its crowd.
 */
export function serpentMotion({ waves = 1.6, rear = 0.3, hood = 0 } = {}) {
  return motion(
    'serpent',
    { uSnake: { value: new Vector3(waves * 6.2832, rear, hood) } },
    `/* glsl */
attribute vec4 aWave; attribute vec4 aTrail; attribute vec3 aLie; attribute float aLimb;
uniform vec3 uSnake;
// which way the path went where the body lies s of its length behind the head
float wayAt(float s) {
  float b = 4.0 * aTrail.x - aTrail.y, c = 2.0 * aTrail.y - 4.0 * aTrail.x;
  return (b + c * s) * s + aWave.y * (sin(uSnake.x * (aWave.x - s) + aTrail.z) - sin(uSnake.x * aWave.x + aTrail.z));
}
vec3 aheadAt(float s, float rise) { // t: how far up the raised part
  float w = wayAt(s) * (1.0 - 0.8 * rise * step(s, uSnake.y)), t = clamp(1.0 - s / uSnake.y, 0.0, 1.0),
    up = rise * (1.35 * smoothstep(0.0, 0.4, t) - 1.5 * smoothstep(0.76, 0.97, t));
  return vec3(sin(w) * cos(up), sin(up), cos(w) * cos(up));
}
float hoodAt(float t) {
  return smoothstep(0.022, 0.09, t) * smoothstep(0.215, 0.09, t);
}
void crowdMove(inout vec3 p, inout vec3 n) {
  float s = max(0.0, -p.z), before = p.z + s, rise = aWave.z;
  vec3 at = vec3(0.0);
  if (rise > 0.001) {
    // from where it leaves the ground: back along the ground, or up the raised neck
    vec3 root = vec3(0.0); float h = uSnake.y / ${glslFloat(STEPS)};
    for (int i = 0; i < ${STEPS}; i++) root -= aheadAt((float(i) + 0.5) * h, 0.0) * h;
    at = root; h = (s - uSnake.y) / ${glslFloat(STEPS)};
    for (int i = 0; i < ${STEPS}; i++) at -= aheadAt(uSnake.y + (float(i) + 0.5) * h, rise) * h;
  } else {
    float h = s / ${glslFloat(STEPS)};
    for (int i = 0; i < ${STEPS}; i++) at -= aheadAt((float(i) + 0.5) * h, 0.0) * h;
  }
  float a = s * 3.0; // the lie of the ground under it
  at.y += a < 1.0 ? aLie.x * a : a < 2.0 ? mix(aLie.x, aLie.y, a - 1.0) : mix(aLie.y, aLie.z, min(a - 2.0, 1.0));
  vec3 go = aheadAt(s, rise), side = normalize(cross(vec3(0.0, 1.0, 0.0), vec3(go.x, 0.0, go.z + 1e-5))), up = cross(go, side);
  if (dot(up, up) < 0.5) up = vec3(0.0, 1.0, 0.0);
  // Cervical ribs draw the neck wide into a rounded, gently cupped hood: spine fuller, rib margins thinner and smoothly tapered.
  float amount = uSnake.z * rise, h = hoodAt(s), dh = (hoodAt(s + 0.004) - hoodAt(max(0.0, s - 0.004))) / 0.008;
  float px = p.x, lat = px * px / (px * px + p.y * p.y + 1e-8); // 0 on the spine and the throat, 1 at the ribs, and level at both
  float wx = 1.0 + 2.05 * amount * h, wy = 1.0 - amount * h * (0.18 + 0.36 * lat);
  float cup = -0.012 * amount * h * lat * lat;
  float flick = aLimb < -0.5 ? aWave.w : 1.0; // a tongue is drawn in
  p = at + side * (px * wx) + up * (p.y * wy + cup) + go * (aLimb < -0.5 ? before * flick - 0.006 : before);
  float dwx = 2.05 * amount * dh;
  n = normalize(side * (n.x / wx) + up * (n.y / wy) + go * (n.z + (n.x / wx) * dwx * px));
}
`,
  );
}

/**
 * A fish one length long, snout to +z, about its middle (geometry/animals/fish-body.js `smallFish`): the wave of motion/animals/fish-swim.js.
 *
 * `aSwim`, a vec4 to each instance: the beat it is at (radians), how hard it swims (0 to 1), how it bends in a turn (radians down its
 * length, left above 0), and unused.
 *
 * @param {{ nose: number, still: number, tail: number, wave: number }} swim One of motion/animals/fish-swim.js SWIMS.
 * @returns {object} The motion, for `createMovingCrowd` and the material that draws its crowd.
 */
export function swimMotion(swim) {
  return motion(
    'swim',
    { uSwim: { value: new Vector4(swim.nose, swim.still, swim.tail, swim.wave) } },
    `/* glsl */
attribute vec4 aSwim; uniform vec4 uSwim;
float sideAt(float u) {
  float w = u < 0.3 ? mix(uSwim.x, uSwim.y, u / 0.3) : uSwim.y + (uSwim.z - uSwim.y) * pow((u - 0.3) / 0.7, 1.7);
  return w * aSwim.y * sin(aSwim.x - 6.2832 * u / uSwim.w) - 0.5 * aSwim.z * u * u;
}
void crowdMove(inout vec3 p, inout vec3 n) {
  float u = clamp(0.5 - p.z, 0.0, 1.05), side = sideAt(u), slope = (sideAt(u + 0.02) - sideAt(max(u - 0.02, 0.0))) / 0.04;
  vec2 back = normalize(vec2(slope, -1.0)); // the way to the tail, in x and z
  float x = p.x; p.x = side - x * back.y; p.z += x * back.x;
  n = vec3(-n.x * back.y - n.z * back.x, n.y, n.x * back.x - n.z * back.y);
}
`,
  );
}

/**
 * An animal lying at rest that breathes and looks about. `aRest`, a vec4 to each instance: its breath (radians), how far its head is
 * turned (radians, left above 0), how far it nods, and unused.
 *
 * @param {object} o
 * @param {number[]} o.chest [z, reach, swell]: the middle of what swells as it breathes, how far along it that goes, and how much.
 * @param {number[]} o.neck [y, z, reach]: where the neck starts to bend, and over how much of its length.
 * @returns {object} The motion, for `createMovingCrowd` and the material that draws its crowd.
 */
export function restMotion({ chest, neck }) {
  return motion(
    'rest',
    { uChest: { value: new Vector3(...chest) }, uNeck: { value: new Vector3(...neck) } },
    `/* glsl */
attribute vec4 aRest; uniform vec3 uChest, uNeck;
void crowdMove(inout vec3 p, inout vec3 n) {
  float d = (p.z - uChest.x) / uChest.y;
  p += n * uChest.z * exp(-d * d) * (0.5 + 0.5 * sin(aRest.x)) * smoothstep(0.0, 0.5 * uNeck.x, p.y);
  float k = smoothstep(uNeck.y, uNeck.y + uNeck.z, p.z);
  if (k > 0.0) {
    vec3 q = p - vec3(0.0, uNeck.xy);
    float a = aRest.y * k, b = aRest.z * k, c = cos(a), s = sin(a);
    q.xz = vec2(q.x * c + q.z * s, q.z * c - q.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
    c = cos(b); s = sin(b);
    q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
    p = q + vec3(0.0, uNeck.xy);
  }
}
`,
  );
}

/**
 * Two or four wings that beat, and close when it sits: an insect's or a bat's. `aFlap`, a vec4 to each instance: the beat it is at
 * (radians), how hard it beats (0 to 1), how far its wings are closed (0 to 1), and its own time. The points carry `aLimb`: 0 the body,
 * over 0 the legs, -1 the fore wings and -2 the hind ones, and below that the same wings again a third of a beat behind, for one that
 * beats too fast to be seen: they are drawn thin, and only while it beats.
 * @param {object} o
 * @param {number[][]} o.hinges Where the right fore and hind wing turn, [x, y, z].
 * @param {number} o.swing How far a wing swings to either side of level, radians, about `mean`.
 * @param {number} [o.mean]
 * @param {number} [o.twist] How far it turns its fore edge down on the way down and up on the way up.
 * @param {number} [o.lag] How far the hind wings beat behind the fore, radians.
 * @param {{ sweep: number[], lift: number, roof: number }} [o.closed] How the wings lie when it sits: swept back (fore, hind), raised, and
 *   sloped down to either side like a roof.
 * @param {number[]} [o.wrist] For a wing with a hand: how far out it bends, and how far (radians).
 * @param {boolean} [o.blurred] Whether it beats too fast to be seen.
 * @param {number} [o.hip] The height its legs leave the body at.
 * @param {boolean} [o.clear=false] Whether its wings are clear and are drawn by themselves, blended over what lies behind them: a second draw, for few seen from near.
 *   Without it a clear wing is a sieve of dots, which a swarm far off does not show.
 * @returns {object} The motion, for `createMovingCrowd` and its material; where `clear`, its `film` for the material of the wings.
 */
export function wingsMotion({
  hinges,
  swing,
  mean = 0.1,
  twist = 0.5,
  lag = 0,
  closed = {},
  wrist = [9, 0],
  blurred = false,
  hip = 0.2,
  clear = false,
}) {
  const { sweep = [1.2, 1.2], lift = 0.05, roof = 0 } = closed;
  return motion(
    clear ? 'clear wings' : 'wings',
    {
      uHinge: { value: [0, 1].map(i => new Vector4(...(hinges[i] ?? hinges[0]), sweep[i] ?? sweep[0])) },
      uBeat: { value: new Vector4(swing, mean, twist, lag) },
      uClosed: { value: new Vector4(lift, roof, hip, blurred ? 1 : 0) },
      uWrist: { value: new Vector2(...wrist) },
      uGlow: { value: new Color(0, 0, 0) }, // what it catches of a lamp close by, as a share of its own colour
    },
    `/* glsl */
attribute vec4 aFlap; attribute float aLimb; varying float vBlur;
uniform vec4 uHinge[2]; uniform vec4 uBeat; uniform vec4 uClosed; uniform vec2 uWrist;
vec2 spun(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
void crowdMove(inout vec3 p, inout vec3 n) {
  float beats = aFlap.y * (1.0 - aFlap.z); vBlur = 0.0;
  if (aLimb < -0.5) {
    int id = int(-aLimb - 0.5), again = id / 2, hind = id - again * 2;
    float side = p.x < 0.0 ? -1.0 : 1.0, phase = aFlap.x - uBeat.w * float(hind) - 2.0944 * float(again);
    vec4 hinge = uHinge[hind];
    vec3 q = vec3(p.x * side, p.yz) - hinge.xyz, m = vec3(n.x * side, n.yz);
    if (again > 0 && beats < 0.3) { p = vec3(hinge.x * side, hinge.yz); return; }
    vBlur = uClosed.w * beats;
    float hand = smoothstep(uWrist.x * 0.8, uWrist.x * 1.2, q.x) * uWrist.y * beats * (0.35 - cos(phase + 0.4)); // the hand folds as the wing rises
    if (hand != 0.0) { vec2 w = spun(vec2(q.x - uWrist.x, q.y), -hand); q.xy = vec2(uWrist.x, 0.0) + w; m.xy = spun(m.xy, -hand); }
    float turn = -uBeat.z * beats * cos(phase) * smoothstep(0.0, 0.25, q.x);
    q.yz = spun(q.yz, turn); m.yz = spun(m.yz, turn);
    float raise = mix(uBeat.y * step(0.01, beats) - uBeat.x * beats * sin(phase), uClosed.x - 0.14 * float(hind) * step(uClosed.x, 1.0), aFlap.z); // the hind ones lie under the fore
    q.xy = spun(q.xy, raise); m.xy = spun(m.xy, raise);
    float back = hinge.w * aFlap.z; q.xz = spun(q.xz, -back); m.xz = spun(m.xz, -back);
    float slope = -uClosed.y * aFlap.z; q.xy = spun(q.xy, slope); m.xy = spun(m.xy, slope);
    q += hinge.xyz; p = vec3(q.x * side, q.yz); n = vec3(m.x * side, m.yz);
  } else if (aLimb > 0.5) { // legs drawn up under it in the air
    float high = uClosed.z, air = 1.0 - aFlap.z, down = max(0.0, high - p.y);
    p = mix(p, vec3(p.x * 0.55, high - down * 0.62, p.z - down * 0.5), air);
  }
}
`,
    true,
    clear,
  );
}
