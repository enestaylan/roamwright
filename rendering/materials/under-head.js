/**
 * What a head keeps off the neck and the chest under it. The slopes at a neck's foot look up, at the sky, the lamps of a room
 * and the sun, and were lit as if nothing stood over them: beside a face, which looks ahead, that neck was another, lighter skin. The sky and
 * the lamps cast no shadow, and the sun's is asked for too far from the skin to find the head. So a head is taken for two balls, its skull
 * and its jaw, and the material asks how far either stands in the way.
 *
 * ```js
 * const uniforms = underHeadUniforms(); // for the flesh's shader
 * standUnderHead(uniforms, actor.head.matrixWorld, camera); // as it is drawn
 * ```
 *
 * @level part
 * @need a neck and a chest in the shade of the head over them
 * @module
 */
import * as THREE from 'three';
import { HEAD_JOINT } from '../../geometry/bodies/figure-bones.js';
import { HEAD_AT } from '../../geometry/people/head-form.js';

// The middle of each ball and how far it reaches, across, up and forward, in the head's millimetres.
const BALLS = {
    uSkull: { at: [0, 20, -8], reach: [78, 102, 101] },
    uJaw: { at: [0, -62, 40], reach: [57, 57, 56] },
  },
  EDGE = [0.72, 1.2], // of a ball's reach, squared: light that passes nearer than the first is kept off, past the second none of it is
  AHEAD = [0, 0.4], // how far on its way, in the ball's reaches, light has to meet it: what lies on the ball itself is not under it
  KEPT = 0.7, // how much of a light a head keeps off: some comes through the ears, the hair and the skin itself, and back from the shoulders
  NECK = [-60, -96], // the heights of the head's millimetres between which the face ends and what is under it begins
  CHEST = [-330, -230], //   and those between which it ends, where a body's own skin goes on that asks for none of this
  MILLIMETRE = 0.001;

const literal = v => v.toFixed(4);

/** GLSL: `underHead(way)`, how much of the light from a way (in the eye's space, of unit length) comes past the head to the point that is drawn, 0 to 1. It reads `vFace`. */
export const UNDER_HEAD = /* glsl */ `
uniform mat4 uSkull, uJaw; // from the eye's space to one in which the skull, and the jaw, is a ball of 1
float keptBy(mat4 ball, vec3 way) {
  vec3 at = (ball * vec4(-vViewPosition, 1.0)).xyz, to = mat3(ball) * way;
  float ahead = -dot(at, to) / max(length(to), 1e-6);
  return (1.0 - smoothstep(${EDGE.map(literal).join(', ')}, dot(at, at) - ahead * ahead)) * smoothstep(${AHEAD.map(literal).join(', ')}, ahead);
}
float underHead(vec3 way) {
  float under = step(vFace.x, 1000.0) * smoothstep(${NECK.map(v => literal(-v)).join(', ')}, -vFace.y) * smoothstep(${CHEST.map(literal).join(', ')}, vFace.y);
  return under > 0.0 ? 1.0 - ${literal(KEPT)} * under * max(keptBy(uSkull, way), keptBy(uJaw, way)) : 1.0;
}
`;

/** @returns {Record<string, { value: THREE.Matrix4 }>} The uniforms it reads; until `standUnderHead` nothing is kept off. */
export const underHeadUniforms = () =>
  Object.fromEntries(Object.keys(BALLS).map(name => [name, { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, 1e3, 0) }]));

const _head = new THREE.Matrix4();
// A ball as the head's bone has it.
const ballAt = ({ at, reach }) =>
  new THREE.Matrix4()
    .makeTranslation(...at.map((v, k) => v * MILLIMETRE + (k ? HEAD_AT[k - 1] - HEAD_JOINT[k] : 0)))
    .scale(new THREE.Vector3(...reach).multiplyScalar(MILLIMETRE));
const [SKULL, JAW] = [ballAt(BALLS.uSkull), ballAt(BALLS.uJaw)];

/**
 * Tells the flesh of a head and its neck where that head is, as it is drawn.
 *
 * @param {Record<string, { value: THREE.Matrix4 }>} uniforms `underHeadUniforms`.
 * @param {THREE.Matrix4} bone The head's bone in the world.
 * @param {THREE.Camera} camera
 */
export function standUnderHead(uniforms, bone, camera) {
  _head.multiplyMatrices(camera.matrixWorldInverse, bone);
  uniforms.uSkull.value.multiplyMatrices(_head, SKULL).invert();
  uniforms.uJaw.value.multiplyMatrices(_head, JAW).invert();
}
