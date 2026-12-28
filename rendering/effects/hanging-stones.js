/**
 * Stones, dust and rubble that hang in the air and do not fall: where weight has gone, in a wreck adrift, about a place out of the world. Each turns so slowly
 * about its own way that only a second look shows it. All are one draw.
 *
 * ```js
 * import { BoxGeometry, MeshStandardMaterial, Scene } from 'three';
 * import { createHangingStones } from 'roamwright/rendering/effects/hanging-stones.js';
 *
 * const scene = new Scene();
 * const rubble = createHangingStones({ shape: new BoxGeometry(), material: new MeshStandardMaterial(), count: 200, reach: [12, 5, 12], parent: scene });
 * rubble.update(3); // each frame, the seconds
 * ```
 *
 * @level part
 * @need rubble, dust or wreckage that hangs in the air without weight
 * @module
 */
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

/**
 * Makes them.
 *
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across.
 * @param {import('three').Material} options.material
 * @param {number} [options.count=200]
 * @param {[number, number, number]} [options.reach=[10, 5, 10]] How far from the middle they hang, along x, y and z; or
 * @param {(chance: () => number, i: number) => [number, number, number]} [options.spot] in its place, where the next one does.
 * @param {[number, number]} [options.size=[0.03, 0.33]] The smallest and the largest.
 * @param {number} [options.rare=5] How seldom the large ones are: 1 as often as the small.
 * @param {[number, number]} [options.turns=[0.02, 0.08]] How fast the slowest and the fastest turn, radians a second.
 * @param {number} [options.bobs=0.05] How far they rise and sink.
 * @param {[number, number]} [options.tones=[0.09, 0.21]] The darkest and the lightest, as shares of white.
 * @param {number} [options.seed=1]
 * @param {import('three').Object3D} [options.parent] What they are added to.
 * @returns {{ mesh: InstancedMesh, update: (seconds: number) => void, dispose: () => void }} `dispose` leaves shape and material to their owner.
 */
export function createHangingStones({
  shape,
  material,
  count = 200,
  reach = [10, 5, 10],
  spot = chance => reach.map(far => (chance() * 2 - 1) * far),
  size = [0.03, 0.33],
  rare = 5,
  turns = [0.02, 0.08],
  bobs = 0.05,
  tones = [0.09, 0.21],
  seed = 1,
  parent,
}) {
  const chance = mulberry32(seed),
    mesh = new InstancedMesh(shape, material, count),
    tone = new Color(),
    stones = Array.from({ length: count }, (_, i) => {
      const at = new Vector3(...spot(chance, i)),
        wide = lerp(size[0], size[1], chance() ** rare);
      mesh.setColorAt(i, tone.setScalar(lerp(tones[0], tones[1], chance())));
      return {
        at,
        size: new Vector3(wide * (0.8 + chance()), wide, wide * (0.7 + chance() * 0.8)),
        way: new Vector3(chance() - 0.5, chance() - 0.5, chance() - 0.5).normalize(),
        turn: chance() * TAU,
        rate: lerp(turns[0], turns[1], chance()),
      };
    }),
    turned = new Quaternion(),
    place = new Vector3(),
    matrix = new Matrix4();
  mesh.name = 'Hanging stones';
  mesh.frustumCulled = false;
  function update(seconds) {
    for (let i = 0; i < count; i++) {
      const { at, size: own, way, turn, rate } = stones[i];
      turned.setFromAxisAngle(way, turn + rate * seconds);
      place.copy(at).y += bobs * Math.sin(seconds * 0.05 + turn);
      mesh.setMatrixAt(i, matrix.compose(place, turned, own));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  parent?.add(mesh);
  return {
    mesh,
    update,
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
    },
  };
}
