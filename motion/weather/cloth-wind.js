/**
 * Cloth in the shared wind (`createWind`, wind.js): what a piece hangs from and how it moves is one number to a vertex, its tag,
 * so a street's washing, awnings, flags and a ship's sails are one still mesh that the vertex shader moves, all under the gusts
 * the grass bows to. A tag of 0 is a thing that does not move, and a mesh with no tags at all stands still.
 *
 * ```js
 * const { length } = CLOTH_WIND_GLSL; // for a material's vertex shader
 * ```
 *
 * @level matter
 * @need washing, awnings and flags that move in one wind
 * @module
 */
import { CLOTH_BAND, CLOTH_STEPS, SAIL_CENTIMETRES, SAIL_WAYS } from '../../geometry/cloth/cloth-tags.js';
import { WIND_GUST_GLSL } from './wind.js';

/**
 * GLSL that moves a tagged vertex: `clothInWind(tag, world, frame, n)` gives its displacement in world metres and turns `n`, its world
 * normal (a unit vector, turned in place); `frame` turns the mesh's own ways into the world's. Declare `uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;` beside it.
 * - Hung: it swings about its line as far as the wind blows across it, its lower part trailing, with ripples running down it
 *   and along it when the wind blows along the line; and the line gives where it is slack.
 * - Flown: it streams downwind from its pole and falls back against it in the lulls, waves running out to its free end.
 * - Stretched: it bellies and shivers between the edges that hold it.
 * - A sail: full while the wind blows on its hollow side, breathing with the gusts; with the wind along it or on its wrong side it
 *   falls back by half and shivers, and in a calm it hangs slack.
 * Both faces of a cloth move together: each works from its normal without regard to which side it is.
 */
export const CLOTH_WIND_GLSL =
  WIND_GUST_GLSL +
  /* glsl */ `
vec3 clothInWind(float tag, vec3 world, mat3 frame, inout vec3 n) {
  float kind = floor(tag / ${CLOTH_BAND}.0), steps = floor((tag - kind * ${CLOTH_BAND}.0) * ${CLOTH_STEPS}.0 + 0.5), hold = floor(steps / 16.0) * 0.01, slack = mod(steps, 16.0) / 15.0;
  float speed = length(uWind.xy), gust = windGust(world.xz, uTime), blow = min(speed / 1.75, 2.2) * (0.45 + 0.9 * gust);   // about 1 in a fair breeze
  if (kind < 0.5 || speed < 0.01) return vec3(0.0);
  vec2 down = uWind.xy / speed;
  float place = dot(world.xz, vec2(0.83, 0.61));                                                   // its own beat, so no two pieces swing as one
  if (kind < 1.5) {
    // every term turns over with the face, so front and back, and the two sides of a fold, move as one cloth
    vec3 f = normalize(vec3(n.x, 0.0, n.z) + vec3(1e-4, 0.0, 0.0)), along = vec3(f.z, 0.0, -f.x);
    float across = dot(down, f.xz), beside = dot(vec2(-uWindAxis.y, uWindAxis.x), f.xz);             // the wind on its face, and along it
    float beat = 0.1 * sin(uTime * 2.1 + place * 2.3) + 0.05 * sin(uTime * 3.7 + place * 5.1);
    float a = clamp((across * (0.34 + beat) + beside * beat) * blow * (0.75 + 0.35 * min(hold, 1.2)), -1.15, 1.15);
    float way = dot(down, along.xz) < 0.0 ? -1.0 : 1.0, ph = dot(world, along) * 5.2 * way - uTime * (4.2 + 1.5 * gust) - hold * 2.6;
    float wave = 0.065 * blow * min(hold, 0.9) * beside;
    vec3 move = f * (hold * sin(a) + wave * sin(ph)) + vec3(0.0, hold * (1.0 - cos(a)), 0.0);
    move.xz += down * slack * (0.1 * blow + 0.035 * sin(uTime * 1.7 + place * 0.6) * blow); move.y += slack * 0.03 * sin(uTime * 2.3 + place * 0.9) * blow;
    if (abs(n.y) < 0.98) n = normalize(f * cos(a) + vec3(0.0, sin(a) + n.y, 0.0) - along * (wave * 5.2 * way * cos(ph)) - vec3(0.0, wave * 2.6 * cos(ph), 0.0));
    return move;
  }
  if (kind < 3.5) {
    float tipped = abs(n.y), back = kind > 2.5 ? -1.0 : 1.0; vec3 out_ = vec3(n.z, 0.0, -n.x) * back;                 // the way it was cut, from its pole
    float lift = smoothstep(0.2, 1.5, blow), fall = mix(1.25, 0.2, lift), c = cos(fall), s = sin(fall);
    float ph = hold * 3.4 - uTime * (4.6 + 2.6 * gust) + place * 3.0, wave = hold * (0.1 + 0.07 * lift) / (1.0 + 0.3 * hold);
    ph += world.y * 0.9;                                                                            // the folds run slantwise, from the pole's head to the fly's foot
    float wide = sin(ph) + 0.4 * sin(ph * 1.9 + 1.3 + world.y * 1.4);
    vec2 side = vec2(-down.y, down.x);
    vec3 to = vec3(down.x, 0.0, down.y) * (hold * c) + vec3(side.x, 0.0, side.y) * (wave * wide) + vec3(0.0, -hold * s + 0.03 * hold * sin(ph * 0.7), 0.0);
    if (tipped < 0.5) n = normalize(vec3(side.x, 0.0, side.y) - vec3(down.x, 0.0, down.y) * (wave * 3.4 * (cos(ph) + 0.76 * cos(ph * 1.9 + 1.3 + world.y * 1.4)))) * back;
    return (to - out_ * hold) * (1.0 - smoothstep(0.35, 0.65, tipped));                           // one fallen with its pole lies where it is
  }
  if (kind > 4.5) {                                                                                // its give was cut before the ship was scaled
    float give = mod(steps, ${SAIL_CENTIMETRES}.0) * 0.01 * length(frame[1]), turn = floor(steps / ${SAIL_CENTIMETRES}.0) * ${((Math.PI * 2) / SAIL_WAYS).toFixed(8)};
    vec3 lee = normalize(frame * vec3(sin(turn), 0.0, -cos(turn))), along = normalize(vec3(-lee.z, 0.0, lee.x));
    float held = smoothstep(-0.25, 0.3, dot(down, lee.xz)) * smoothstep(0.08, 0.55, blow);          // how well the wind fills it
    float fill = mix(0.42, 0.9 + 0.12 * gust, held) + 0.03 * sin(uTime * 1.1 + place * 0.4);
    float shake = min(give, 0.6) * (0.035 + 0.2 * (1.0 - held)) * min(blow + 0.3, 1.3), run = 1.5 + held; // short quick waves in a full sail, long ones in a slack
    float ph = dot(world, along) * run + world.y * 0.8 - uTime * (3.2 + 2.4 * gust);
    float face = dot(n, lee), side = face < 0.0 ? -1.0 : 1.0;
    n = normalize(lee * face + (n - lee * face) * fill - (along * run + vec3(0.0, 0.8, 0.0)) * (side * shake * cos(ph)));
    return lee * (give * (fill - 1.0) + shake * sin(ph));
  }
  float up = dot(n, vec3(uWindAxis.x, 1.7, uWindAxis.y)) < 0.0 ? -1.0 : 1.0;
  float ph = dot(world, vec3(1.9, 1.3, 2.3)) - uTime * 3.6;
  return n * up * hold * blow * (0.55 * (gust - 0.4) + 0.2 * sin(uTime * 1.9 + place * 0.5) + 0.16 * sin(ph));
}
`;
