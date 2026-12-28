/**
 * A stand of trees that a wind, a flood or a blast takes: they wave the harder it blows, then go over one after another, the way it runs, each as long about
 * it as its height makes it, and lie. A few shapes are shared by all of them.
 *
 * ```js
 * import { MeshStandardMaterial, Scene } from 'three';
 * import { DATE_PALM, growPalm } from 'roamwright/geometry/plants/plant-palm.js';
 * import { createFallingTrees } from 'roamwright/rendering/plants/falling-trees.js';
 *
 * const palms = createFallingTrees({
 *   grown: [7, 9].map(height => ({ height, parts: growPalm(height, { ...DATE_PALM, height }).near })),
 *   material: new MeshStandardMaterial({ vertexColors: true }),
 *   places: Array.from({ length: 12 }, (_, k) => [k * 6, 0, (k % 3) * 4]),
 * });
 * new Scene().add(palms.group);
 * palms.at(2.5, 1); // two and a half seconds after it struck
 * ```
 *
 * @level part
 * @need palms a flood takes, a wood a blast lays flat
 * @module
 */
import { Group, Mesh } from 'three';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { createTopple } from '../../motion/physics/topple.js';

/**
 * @param {object} options
 * @param {{ height: number, parts: object[] }[]} options.grown Their shapes, taken by turns: how high each is, metres, and its parts as a plant is grown.
 * @param {object} options.material
 * @param {[number, number, number][]} options.places Where each stands, metres.
 * @param {(place: number[], chance: () => number) => number} [options.gives] Seconds after the strike at which one goes; soon, each at its own, if not said.
 * @param {number} [options.lies=1.42] Radians it lies at, a little short of flat.
 * @param {{ from: number, push: number }} [options.pushed] How far over it is as it gives, radians, and how fast it is sent down, radians a second.
 * @param {number} [options.seed=1]
 * @returns {{ group: Group, at: (run: number, wind: number) => void }} `at` sets them `run` seconds after the strike (before it, less than 0), waving with
 *   `wind`, 0 to 1. They go down towards +z of the group.
 */
export function createFallingTrees({
  grown,
  material,
  places,
  gives = (_, chance) => 0.3 + chance() * 1.4,
  lies = 1.42,
  pushed = { from: 0.04, push: 0.55 },
  seed = 1,
}) {
  const chance = mulberry32(seed),
    group = new Group(),
    shapes = grown.map(({ height, parts }) => ({ geometry: partsGeometry(parts), falls: createTopple({ height, to: lies, ...pushed }) })),
    trees = places.map((place, i) => {
      const { geometry, falls } = shapes[i % shapes.length],
        foot = new Group(),
        tree = new Mesh(geometry, material);
      tree.castShadow = true;
      tree.rotation.y = chance() * TAU;
      foot.position.set(...place);
      group.add(foot.add(tree));
      return { foot, falls, gives: gives(place, chance), phase: chance() * 6, side: chance() * 0.5 - 0.25 };
    }),
    at = (run, wind) => {
      for (const { foot, falls, gives: goes, phase, side } of trees) {
        const down = run > goes ? falls.at(run - goes) - pushed.from : 0,
          wave = (1 - down / lies) * wind * (0.06 + 0.1 * sstep(-1, 0.5, run)) * Math.sin(run * 5.3 + phase);
        foot.rotation.set(down + wave, 0, side * (down / lies) + wave * 0.6); // a little to one side or the other
      }
    };
  at(-10, 0);
  return { group, at };
}
