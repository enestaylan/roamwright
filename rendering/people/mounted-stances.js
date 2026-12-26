/**
 * A company in the saddle, drawn as one: every rider of the same look, seated astride with his soles where the stirrups are, rising as the mount comes
 * down, standing on a slope with one knee more bent than the other, and tucked for the leap off. Each stance is a figure fixed in it (posed-figure.js), and
 * the draw goes from one to the next by how much of each it is told. The one rider the lens is close to may be a mesh of his own, finely made.
 *
 * ```js
 * import { createMountedCompany, SADDLE } from 'roamwright/rendering/people/mounted-stances.js';
 *
 * export function ridersOf(buildBody, look) {
 *   const { mesh } = createMountedCompany({
 *     ...{ count: 12, look, seed: 3, buildBody, saddle: { ...SADDLE, hip: 1.1 } },
 *     seated: { bow: 0.3, arms: -0.6, fore: -0.5 },
 *     stances: [{ reach: [0.3, 0.3], bow: 0.1, arms: 0.1, fore: -0.7 }], // up in the stirrups
 *   });
 *   mesh.setMorphAt(0, { morphTargetInfluences: [0.5] }); // the first half risen
 *   return mesh; // its instances are set as any other's
 * }
 * ```
 *
 * @level place
 * @need many riders on their mounts in one draw, seated, rising and getting down
 * @module
 */
import { InstancedMesh, Mesh, MeshStandardMaterial } from 'three';
import { ANKLE, HIPS, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { TAU } from '../../math/numbers/scalar.js';
import { createFigureAssembler } from './figure-skeleton.js';
import { posedFigureGeometry } from './posed-figure.js';

/**
 * Where a rider of the common height sits in his mount's frame, which faces +z, metres. `hip` is how high the middle of his hips is over its middle and `back`
 * where along it (under 0 behind); `seat` how far his hip joints are over that, and `risen` how far once he is out of the saddle; `apart` how far each foot
 * stands from the middle when he does; `sole` the thickness of a boot's; `astride` where a seated one's soles are, `[out, up, ahead]`, from the middle of
 * the mount and the saddle.
 */
export const SADDLE = Object.freeze({
  ...{ hip: 0.62, back: -0.46, seat: 0.02, risen: 0.085, apart: 0.14, sole: 0.018 },
  astride: Object.freeze([0.27, 0.18, 0.14]),
});

// The leg that sets a sole at `[out, up, ahead]` from its hip joint, flat: how it is turned at the hip, the knee and the ankle.
function legTo([out, up, ahead]) {
  const down = up + ANKLE,
    far = Math.min(Math.hypot(out, down, ahead), THIGH + SHANK - 1e-4),
    bend = Math.acos(Math.max(-1, (far * far - THIGH * THIGH - SHANK * SHANK) / (2 * THIGH * SHANK))),
    low = THIGH + SHANK * Math.cos(bend),
    spread = Math.asin(Math.min(1, out / low)),
    swing = Math.atan2(ahead, down) - Math.atan2(-SHANK * Math.sin(bend), -low * Math.cos(spread));
  return { spread, swing, bend };
}

/**
 * @typedef {object} MountedStance Metres and radians.
 * @property {number[]} [reach] How far each sole is under the hips' height, `[left, right]`, of one who stands; none for one seated.
 * @property {number} [apart] As `SADDLE.apart`, of this stance.
 * @property {number} [high] How far his hip joints are over the saddle; `SADDLE.risen` or `.seat` unless told.
 * @property {number} [ahead=0] How far before the saddle his soles are.
 * @property {number} [toes=0] How far they are let down.
 * @property {number} [back=-0.01] How far before the saddle his hips are.
 * @property {number} [bow] As a figure's attitude is told (posed-figure.js); `nod`, `arms` and `fore` likewise, both arms alike.
 * @property {number} [nod]
 * @property {number} [arms]
 * @property {number} [fore]
 */

/**
 * One stance as geometry, in the mount's frame.
 * @param {object} figure As `createFigureAssembler` puts it together.
 * @param {typeof SADDLE} saddle
 * @param {MountedStance} stance
 * @param {boolean} [fine=false] From its near mesh.
 * @returns {import('three').BufferGeometry}
 */
export function mountedStance(figure, saddle, stance, fine = false) {
  const { reach, ahead = 0, toes = 0, back = -0.01, bow, nod, arms, fore } = stance,
    { apart = saddle.apart, high = reach ? saddle.risen : saddle.seat } = stance,
    [out, up, forward] = saddle.astride,
    legs = [0, 1].map(k =>
      legTo(
        reach
          ? [apart - figure.lx, saddle.sole - reach[k] - high, ahead - back]
          : [out - figure.lx, up - saddle.hip - high, forward - back],
      ),
    ),
    attitude = {
      arms: [arms, arms],
      spread: reach ? [0.15, -0.15] : [-0.12, 0.12],
      fore: [fore, fore],
      legs: legs.map(({ swing }) => swing - TAU * Math.round(swing / TAU)),
      shins: legs.map(({ bend }) => bend),
      astride: [-legs[0].spread, legs[1].spread],
      feet: legs.map(({ swing, bend }) => toes - swing - bend),
      bow,
      nod,
    };
  return posedFigureGeometry(figure, attitude, { fine }).translate(0, saddle.hip + high - HIPS, saddle.back + back);
}

/**
 * The company as one draw.
 * @param {object} told
 * @param {number} told.count How many ride.
 * @param {object} told.look What they are, as a body's builder is told it.
 * @param {number} told.seed What their face and build are drawn from.
 * @param {(look: object, seed: number, far: number) => { parts: object }} told.buildBody Builds the body, the far one at 1.
 * @param {(object | null)[]} [told.bodies] Those bodies, `[far, near]`, where a worker has built them.
 * @param {typeof SADDLE} [told.saddle=SADDLE]
 * @param {MountedStance} told.seated
 * @param {MountedStance[]} told.stances What the draw goes over to, in the order of its `morphTargetInfluences`.
 * @param {boolean} [told.closeBy=false] Whether the first is seen from arm's length, in a finer body of his own.
 * @param {number} [told.roughness=0.9]
 * @returns {{ mesh: InstancedMesh, close: Mesh | null }} Neither is culled by its bounds; `close` is set by its own matrix.
 */
export function createMountedCompany(told) {
  const { count, look, seed, buildBody, bodies, saddle = SADDLE, seated, stances, closeBy = false, roughness = 0.9 } = told,
    material = new MeshStandardMaterial({ vertexColors: true, roughness }),
    { assembleFigure } = createFigureAssembler({ material: () => material }),
    [far, near] = [0, 1].map(k => bodies?.[k] ?? (k && !closeBy ? null : buildBody(look, seed, 1 - k))),
    skin = body => ({ ...body, geo: geometryOf(body.parts) }),
    stood = (stance, fine = false) =>
      mountedStance(assembleFigure(look, 'human', skin(far), fine ? skin(near) : null, seed), saddle, stance, fine),
    geometry = stood(seated),
    risen = stances.map(stance => stood(stance)),
    still = { morphTargetInfluences: stances.map(() => 0) };
  for (const key of ['position', 'normal']) geometry.morphAttributes[key] = risen.map(({ attributes }) => attributes[key]);
  const mesh = new InstancedMesh(geometry, material, count),
    close = closeBy ? new Mesh(stood(seated, true), material) : null;
  for (let i = 0; i < count; i++) mesh.setMorphAt(i, still);
  mesh.frustumCulled = false;
  if (close) Object.assign(close, { frustumCulled: false, matrixAutoUpdate: false });
  return { mesh, close };
}
