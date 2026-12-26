/**
 * A timber platform with a ladder that is knocked away from under somebody: it slides off, goes over its ladder's foot, strikes, springs a little and
 * lies there. Worked by a stage: it stands, it falls, it is gone, and can be shown again from the beginning.
 *
 * ```js
 * import { MeshStandardMaterial, Scene } from 'three';
 * import { createDroppingScaffold } from 'roamwright/rendering/props/dropping-scaffold.js';
 *
 * const scene = new Scene(),
 *   scaffold = createDroppingScaffold({ width: 1.7, depth: 1.6, height: 1.8, material: new MeshStandardMaterial({ vertexColors: true }), parent: scene });
 * scaffold.stand();
 * scaffold.drop(); // then, each frame, with the seconds gone by
 * scaffold.tick(1 / 60);
 * ```
 *
 * @level whole
 * @need a scaffold, a gallows or a stage of planks that is kicked away and falls over
 * @module
 */
import { Group } from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { buildTimberScaffold } from '../../geometry/props/prop-scaffold.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { createScaffoldFall } from '../../motion/physics/scaffold-fall.js';

/**
 * Makes one, unseen until it is told to stand. Its group's place is the middle of the platform, on the ground; its ladder looks to +z.
 *
 * @param {object} o
 * @param {import('three').Material} o.material What the timber is drawn with; it reads the corners' colours.
 * @param {import('three').Object3D} [o.parent]
 * @param {number} [o.width=1.7] The deck across x and, `depth`, along z, metres; `height`, its top over the ground; `ladderRun`, from its edge to the ladder's foot.
 * @param {number} [o.depth=1.5]
 * @param {number} [o.height=1.6]
 * @param {number} [o.ladderRun=0.7]
 * @param {number} [o.slide=0.5] How far it is shoved aside to +x before it goes over, metres, and in how many seconds (`slideSeconds`).
 * @param {number} [o.slideSeconds=0.35]
 * @param {number} [o.seed=1]
 * @param {object} [o.shapes] Shared unit shapes, as `buildTimberScaffold` takes them.
 * @returns {{ group: Group, stand: () => void, drop: () => void, clear: () => void, tick: (dt: number) => void }} `stand` shows it whole, `drop` has it
 *   fall, `clear` takes it away, and `tick` moves it by the seconds since the frame before.
 */
export function createDroppingScaffold({
  material,
  parent,
  width = 1.7,
  depth = 1.5,
  height = 1.6,
  ladderRun = 0.7,
  slide = 0.5,
  slideSeconds = 0.35,
  seed = 1,
  shapes,
}) {
  const timber = new GB(),
    { toe, restAngle } = buildTimberScaffold(timber, {
      width,
      depth,
      height,
      ladderRun,
      random: mulberry32(seed),
      ...(shapes && { shapes }),
    }),
    group = new Group(),
    pivot = new Group(), // the ladder's foot, which it goes over
    mesh = timber.mesh(material, pivot),
    tip = createScaffoldFall(restAngle, height); // as long as its height takes
  group.name = 'scaffold';
  group.visible = false;
  pivot.position.z = toe;
  mesh.position.z = -toe;
  mesh.updateMatrix();
  group.add(pivot);
  parent?.add(group);
  let since = Infinity; // seconds since it was let go
  const pose = seconds => {
    // it clears what stands on its edge before its far side swings up
    pivot.position.x = slide * sstep(0, slideSeconds, seconds);
    pivot.rotation.x = seconds > slideSeconds ? tip.at(seconds - slideSeconds) : 0;
    pivot.updateMatrix();
  };
  return {
    group,
    stand() {
      since = Infinity;
      pose(0);
      group.visible = true;
    },
    drop() {
      since = 0;
    },
    clear() {
      since = Infinity;
      group.visible = false;
    },
    tick(dt) {
      if (since > slideSeconds + tip.seconds) return;
      since += dt;
      pose(since);
    },
  };
}
