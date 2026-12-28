/**
 * A hollow ball of clear stone packed with figures who writhe in it, so close that none can get away: prisoners in a jewel, souls in a phial, a drowned
 * host in a drop of water. From outside one looks through its skin at those who press against it; from inside its wall shuts out all else. The figures are one
 * draw, and the skin two.
 *
 * ```js
 * import * as THREE from 'three';
 * import { crowdedOrb } from 'roamwright/rendering/people/crowded-orb.js';
 * import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';
 *
 * const atRest = new THREE.CapsuleGeometry(0.25, 1.3, 4, 8), // one body in two attitudes, as for the stirring figures
 *   strained = atRest.clone().rotateX(0.6);
 * const orb = crowdedOrb(scene, {
 *   at: [0, 30, 0],
 *   radius: 18,
 *   attitudes: [atRest, strained],
 *   material: createLitRimStone(),
 *   skin: createLitRimStone({ opacity: 0.4 }),
 *   wall: 0x184830,
 *   clock: { value: 0 }, // seconds, wound on by the world
 * });
 * ```
 *
 * @level place
 * @need people, souls or spirits shut up in a jewel, a sphere, a bubble or a phial
 * @module
 */
import { BackSide, Euler, Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { stirringFigures } from './stirring-figures.js';

/**
 * Makes one and adds it to `parent`.
 *
 * @param {import('three').Object3D} parent
 * @param {object} options Metres.
 * @param {number[]} [options.at=[0, 0, 0]] Its middle.
 * @param {number} options.radius
 * @param {import('three').BufferGeometry[]} options.attitudes `[at rest, strained]`, as `stirringFigures` takes them, and uses them up. They stand on
 *   their feet; here they are turned about their middles.
 * @param {import('three').Material} options.material The figures'.
 * @param {import('three').Material} options.skin What one sees of the ball from outside: one that lets through what lies in it.
 * @param {number} options.wall sRGB: its inner wall, which no light changes and no fog takes.
 * @param {{ value: number }} options.clock Seconds, wound on by the world.
 * @param {number} [options.count=400]
 * @param {number} [options.pressed=0.3] The share of them that lie against the skin; the rest are strewn evenly.
 * @param {number} [options.margin=1] How far within the skin the middles of the outermost lie.
 * @param {number[]} [options.tones=[0xffffff]] sRGB: what their colours are multiplied by, one of these each.
 * @param {number} [options.pace=0.5] How fast they writhe, radians a second.
 * @param {number} [options.reach=1] How far toward the strained attitude they go.
 * @param {number} [options.seed=1]
 * @returns {{ group: Group, figures: import('three').InstancedMesh, dispose: () => void }} `dispose` leaves the materials given to their owner.
 */
export function crowdedOrb(
  parent,
  { at = [0, 0, 0], radius, attitudes, material, skin, wall, clock, count = 400, pressed = 0.3, margin = 1, tones = [0xffffff], pace = 0.5, reach = 1, seed = 1 }, // prettier-ignore
) {
  const random = mulberry32(seed),
    group = new Group(),
    ball = new IcosahedronGeometry(radius, 12),
    inner = new MeshBasicMaterial({ color: wall, side: BackSide, fog: false }),
    [rest] = attitudes;
  rest.computeBoundingBox();
  const middle = new Matrix4().makeTranslation(rest.boundingBox.getCenter(new Vector3()).negate()),
    out = new Vector3(),
    turned = new Quaternion(),
    euler = new Euler(),
    one = new Vector3(1, 1, 1),
    room = radius - margin;
  const places = Array.from({ length: count }, (_, i) => {
    const up = random() * 2 - 1,
      round = random() * TAU,
      flat = Math.sqrt(1 - up * up),
      far = i < count * pressed ? lerp(0.93, 1, random()) : Math.cbrt(random());
    out.set(Math.cos(round) * flat, up, Math.sin(round) * flat).multiplyScalar(far * room);
    turned.setFromEuler(euler.set((random() - 0.5) * 3, random() * TAU, (random() - 0.5) * 3));
    return { at: new Matrix4().compose(out, turned, one).multiply(middle), tone: tones[i % tones.length] };
  });
  const back = new Mesh(ball, inner),
    front = new Mesh(ball, skin),
    figures = stirringFigures(group, attitudes, material, places, { clock, random, pace, reach });
  figures.castShadow = figures.receiveShadow = false; // shut in, they have no ground to cast one on
  figures.name = 'Figures in an orb';
  back.name = 'The wall of an orb';
  front.name = 'The skin of an orb';
  group.position.set(...at);
  group.add(back, front);
  parent.add(group);
  return {
    group,
    figures,
    dispose() {
      group.removeFromParent();
      ball.dispose();
      inner.dispose();
      figures.geometry.dispose();
      figures.dispose();
    },
  };
}
