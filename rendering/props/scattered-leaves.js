/**
 * Loose leaves flung out from one place: the pages of a book that breaks on the floor, letters thrown down, cards, feathers out of a burst pillow. They
 * lift, slide on the air as they turn, and lie where they come down.
 *
 * ```js
 * import { MeshStandardMaterial } from 'three';
 * import { createScatteredLeaves } from 'roamwright/rendering/props/scattered-leaves.js';
 *
 * const material = new MeshStandardMaterial({ vertexColors: true });
 * const { mesh, update } = createScatteredLeaves({ count: 40, color: 0xe8dcc0, far: [0.4, 2], material });
 * scene.add(mesh);
 * update(0.6); // seconds after they were let go
 * ```
 *
 * @level part
 * @need the pages of a broken book, letters or feathers that fly out and settle on the floor
 * @module
 */
import { InstancedMesh, Object3D } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { sampleSurface } from '../../geometry/shapes/sampled-surface.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';

const LEVELS = 7, // how many lie one over another before the heap begins again at the floor
  APART = 0.0022, // metres from one of those to the next
  TURN = 3.5; // radians, the most a leaf turns on its way, either way round

// A sheet as it comes out of a binding: curled a little along its length, its two sides drawn.
function sheet({ wide, long, curl, color }) {
  const builder = new GeometryBuilder(),
    point = (u, v) => [(u - 0.5) * wide, curl * (2 * u - 1) ** 2, (v - 0.5) * long];
  sampleSurface(builder, 4, 1, point, C(color), { back: true });
  const geometry = builder.build();
  builder.release();
  return geometry;
}

/**
 * Makes them, the place they fly from at the origin and the floor at y 0.
 *
 * @param {object} options
 * @param {import('three').Material} options.material What they are drawn with; it reads the corners' colours.
 * @param {number} [options.count=26]
 * @param {import('three').BufferGeometry} [options.leaf] One of them, lying flat about its middle; a curled sheet unless given.
 * @param {number} [options.wide=0.17] The sheet's breadth, metres; `long` its length and `curl` how far its long edges stand up.
 * @param {number} [options.long=0.24]
 * @param {number} [options.curl=0.008]
 * @param {number} [options.color=0xc9b68e] The sheet's colour, sRGB.
 * @param {[number, number]} [options.far=[0.3, 1.35]] How near and how far they come to lie, metres.
 * @param {[number, number]} [options.high=[0.18, 0.58]] How low and how high they rise.
 * @param {[number, number]} [options.seconds=[0.9, 2]] How long they are on their way.
 * @param {number} [options.late=0.22] By how many seconds the last starts after the first.
 * @param {number} [options.seed=1]
 * @returns {{ mesh: InstancedMesh, update: (seconds: number) => void }} The leaves, and what puts them where they are so long after they were let go.
 */
export function createScatteredLeaves({
  material,
  count = 26,
  wide = 0.17,
  long = 0.24,
  curl = 0.008,
  color = 0xc9b68e,
  leaf = sheet({ wide, long, curl, color }),
  far = [0.3, 1.35],
  high = [0.18, 0.58],
  seconds: lasts = [0.9, 2],
  late = 0.22,
  seed = 1,
}) {
  const mesh = new InstancedMesh(leaf, material, count),
    stand = new Object3D(),
    chance = mulberry32(seed),
    ways = Array.from({ length: count }, (_, i) => ({
      towards: chance() * TAU,
      reach: lerp(...far, Math.sqrt(chance())),
      turns: (chance() - 0.5) * 2 * TURN,
      lift: lerp(...high, chance()),
      wait: chance() * late,
      takes: lerp(...lasts, chance()),
      lies: 0.006 + (i % LEVELS) * APART,
    }));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  function update(seconds) {
    for (const [i, { towards, reach, turns, lift, wait, takes, lies }] of ways.entries()) {
      const share = clamp((seconds - wait) / takes, 0, 1),
        out = 1 - (1 - share) ** 2.4, // flung hard, and slower and slower as the air holds it
        air = Math.max(0, Math.sin(Math.PI * Math.min(1, share * 1.02)) * (1 - share) ** 0.4);
      stand.position.set(Math.cos(towards) * reach * out, lies + lift * air, Math.sin(towards) * reach * out);
      stand.rotation.set(air * Math.sin(5 * share + i) * 0.8, towards + turns * out, air * Math.cos(6 * share + i) * 0.8);
      stand.updateMatrix();
      mesh.setMatrixAt(i, stand.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { mesh, update };
}
