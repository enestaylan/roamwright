/**
 * The dust, the spray and the sound of a thing that breaks (breaking-thing.js): each blow raises them as hard as it strikes and as much as what
 * struck is big, the whole pieces more than their stones, and stones that strike together raise one cloud between them.
 *
 * ```js
 * const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.2, 12, 6), material);
 * scene.add(jar);
 * const breaking = createDustyBreaking({ burst() {}, sound() {} }); // a page's own bursts and sounds
 * const broken = breaking({ meshes: [jar], parent: scene, ground: groundAt, material });
 * ```
 *
 * @level whole
 * @need a statue or a jar that breaks with dust and noise where the pieces land
 * @module
 */
import * as THREE from 'three';
import { createBreakingThing } from './breaking-thing.js';

/** Defaults of `createDustyBreaking`'s `look`: from what bulk a blow raises dust, and from what one it is heard (`tells`, `sounds`, cubic
 * metres); the seconds between two stones that do (`apart`); and the speed of a blow as hard as any (`hard`, metres a second). */
export const BREAKING_DUST = { tells: 0.08, sounds: 0.32, apart: 0.09, hard: 14 };
const PUFFS = { whole: 34, stone: 7 }, // in a blow of middling bulk, as hard as any
  FLIES = { whole: 3.4, stone: 1.6 }, // metres a second its dust goes out with at the hardest, more than
  SLOWEST = 1.2,
  _at = new THREE.Vector3();

/**
 * Binds the breaking of things to a world's dust and sound.
 *
 * @param {object} world
 * @param {(kind: string, x: number, y: number, z: number, puffs: number, size: number, speed: number) => void} world.burst Throws out dust or
 *   spray at a place in the world: how many puffs, how wide each is (metres) and how fast they go out (metres a second).
 * @param {(x: number, y: number, z: number, blow: { wet: boolean, hard: number, wide: number }) => void} [world.sound] Lets a blow be heard
 *   there: whether into water, how hard (0 to 1) and how wide what struck is, metres.
 * @param {Partial<typeof BREAKING_DUST>} [world.look] Overrides of `BREAKING_DUST`.
 * @returns {(options: object) => ReturnType<typeof createBreakingThing>} Makes ready one thing. It takes what `createBreakingThing` takes
 *   but `struck`, and: `water`, the height in the world of the water it may fall into, none by default; `dust` and `spray`, the kinds of
 *   burst it raises on land and in water, 'stoneDust' and 'spray' by default. Its `step(dt)` is called each frame.
 */
export function createDustyBreaking({ burst, sound = null, look }) {
  const { tells, sounds, apart, hard: hardest } = { ...BREAKING_DUST, ...look };
  return ({ water = -Infinity, dust = 'stoneDust', spray = 'spray', parent, ...options }) => {
    let quiet = 0;
    const thing = createBreakingThing({
      parent,
      ...options,
      struck({ x, y, z, speed, bulk, whole }) {
        if (!whole && (bulk < tells || quiet > 0)) return;
        quiet = apart;
        const wide = Math.cbrt(bulk),
          hard = Math.min(1, speed / hardest),
          size = whole ? 'whole' : 'stone',
          at = parent.localToWorld(_at.set(x, y, z)),
          wet = at.y < water,
          puffs = Math.round(PUFFS[size] * (0.4 + hard) * Math.min(2, 0.6 + 0.25 * wide));
        if (wet) at.y = water;
        burst(wet ? spray : dust, at.x, at.y, at.z, puffs, 0.7 + 0.7 * wide, SLOWEST + FLIES[size] * hard);
        if (whole || bulk >= sounds) sound?.(at.x, at.y, at.z, { wet, hard, wide });
      },
    });
    return {
      ...thing,
      step(dt) {
        quiet -= dt;
        return thing.step(dt);
      },
    };
  };
}
