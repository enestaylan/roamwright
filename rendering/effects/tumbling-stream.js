/**
 * Things that tumble along a way without end: out of one far point, past the watcher, and into whatever stands at the other end, where the first of them
 * comes out again. A river of statues through a void, wreckage drawn to a whirlpool, leaves down a flue. Each sort is one draw.
 *
 * ```js
 * import { BoxGeometry, DodecahedronGeometry, MeshStandardMaterial, Scene } from 'three';
 * import { createTumblingStream } from 'roamwright/rendering/effects/tumbling-stream.js';
 *
 * const scene = new Scene(), stone = new MeshStandardMaterial();
 * const river = createTumblingStream({
 *   from: [-200, 10, -900],
 *   to: [100, 0, 600],
 *   speed: 14,
 *   sorts: [
 *     { shape: new BoxGeometry(1, 3, 1), material: stone, count: 20, size: [40, 60] },
 *     { shape: new DodecahedronGeometry(), material: stone, count: 60, size: [2, 9], spin: 0.15 },
 *   ],
 *   aside: [-60, 60],
 *   parent: scene,
 * });
 * river.update(3); // each frame, the seconds
 * ```
 *
 * @level place
 * @need a stream of things that fall, drift or are drawn through the air from one place to another, for ever
 * @module
 */
import { InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';

const UP = new Vector3(0, 1, 0);

/**
 * @typedef {object} StreamSort
 * @property {import('three').BufferGeometry} shape It turns about its own middle, wherever that lies.
 * @property {import('three').Material} material
 * @property {number} [count=20]
 * @property {[number, number]} [size=[1, 1]] The smallest and the largest, metres from the shape's foot to its head.
 * @property {number} [spin=0.06] How fast the fastest turns either way, radians a second.
 * @property {number} [wide=1] How wide this sort strays, times the stream's own width.
 */

/**
 * Makes one.
 *
 * @param {object} options Metres.
 * @param {number[]} options.from Where they come from.
 * @param {number[]} options.to Where they go.
 * @param {StreamSort[]} options.sorts
 * @param {number} [options.speed=5] Metres a second.
 * @param {[number, number]} [options.aside=[-10, 10]] How far to the left (under 0) and right of the way they stray, seen as they go.
 * @param {[number, number]} [options.above=[-5, 5]] And how far under and over it.
 * @param {number} [options.opens=0] The share of the way by which the stream has come to its full width; before, it is narrower, and at 0 it is as wide at its spring.
 * @param {number} [options.fades=0.02] The share of the way over which each grows at the one end and dwindles at the other, so that none is suddenly there.
 * @param {number} [options.seed=1]
 * @param {import('three').Object3D} [options.parent] What they are added to.
 * @returns {{ meshes: InstancedMesh[], update: (seconds: number) => void, dispose: () => void }} `dispose` leaves shapes and materials to their owner.
 */
export function createTumblingStream({
  from,
  to,
  sorts,
  speed = 5,
  aside = [-10, 10],
  above = [-5, 5],
  opens = 0,
  fades = 0.02,
  seed = 1,
  parent,
}) {
  const chance = mulberry32(seed),
    start = new Vector3(...from),
    way = new Vector3(...to).sub(start),
    long = way.length();
  if (!(long > 0)) throw new Error('A stream needs two ends that lie apart');
  const ahead = way.clone().divideScalar(long),
    right = new Vector3().crossVectors(ahead, UP);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0); // it falls or rises upright
  right.normalize();
  const over = new Vector3().crossVectors(right, ahead),
    streams = sorts.map(({ shape, material, count = 20, size = [1, 1], spin = 0.06, wide = 1 }) => {
      if (!shape.boundingBox) shape.computeBoundingBox();
      if (!shape.boundingSphere) shape.computeBoundingSphere();
      const { min, max } = shape.boundingBox,
        tall = max.y - min.y,
        mesh = new InstancedMesh(shape, material, count),
        stray = wide * (Math.max(...aside.map(Math.abs)) + Math.max(...above.map(Math.abs)));
      mesh.name = 'A tumbling stream';
      // the whole way: the copies move, and the sphere must hold them wherever they are
      mesh.boundingSphere = new Sphere(
        start.clone().addScaledVector(way, 0.5),
        long / 2 + stray + (2 * shape.boundingSphere.radius * size[1]) / tall,
      );
      const things = Array.from({ length: count }, (_, i) => ({
        at: (i + chance()) / count,
        aside: wide * lerp(aside[0], aside[1], chance()),
        above: wide * lerp(above[0], above[1], chance()),
        large: lerp(size[0], size[1], chance()) / tall,
        lies: new Quaternion(chance() - 0.5, chance() - 0.5, chance() - 0.5, chance() - 0.5).normalize(),
        about: new Vector3(chance() - 0.5, chance() - 0.5, chance() - 0.5).normalize(),
        rate: (chance() * 2 - 1) * spin,
      }));
      return { mesh, things, middle: min.clone().add(max).multiplyScalar(-0.5) };
    }),
    turned = new Quaternion(),
    place = new Vector3(),
    scale = new Vector3(),
    own = new Matrix4(),
    matrix = new Matrix4();
  function update(seconds) {
    const gone = (seconds * speed) / long;
    for (const { mesh, things, middle } of streams) {
      own.makeTranslation(middle);
      things.forEach((thing, i) => {
        const share = (((thing.at + gone) % 1) + 1) % 1,
          width = opens > 0 ? sstep(0, opens, share) : 1,
          grown = fades > 0 ? sstep(0, fades, share) * sstep(1, 1 - fades, share) : 1;
        turned.setFromAxisAngle(thing.about, seconds * thing.rate).multiply(thing.lies);
        place
          .copy(start)
          .addScaledVector(way, share)
          .addScaledVector(right, thing.aside * width)
          .addScaledVector(over, thing.above * width);
        mesh.setMatrixAt(i, matrix.compose(place, turned, scale.setScalar(Math.max(1e-4, thing.large * grown))).multiply(own));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  const meshes = streams.map(({ mesh }) => mesh);
  parent?.add(...meshes);
  return {
    meshes,
    update,
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.dispose();
      }
    },
  };
}
