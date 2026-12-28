/**
 * A storm of chains: one after another they lash down out of a cloud ahead, here and there over an arc, some near and some far, for as long as it
 * goes on. The chains are `createLashingChains`' (lashing-chains.js), and one may be sent at a place of the world's own between them.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createChainStorm } from 'roamwright/rendering/props/chain-storm.js';
 *
 * const sea = new Object3D(), storm = createChainStorm({ parent: sea, arc: 0.8, near: 145, far: 400 });
 * storm.rage(0); // from the clock's 0 s on
 * storm.update(0.5, 0.016); // every frame: the clock's seconds, and since the last
 * storm.chains.strike([0, 300, -90], [0, 0, -40]); // one of my own
 * storm.still();
 * ```
 *
 * @level whole
 * @need a god's or a warren's storm, chains lashing the sea or a field out of the clouds
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { createLashingChains } from './lashing-chains.js';

/** What a storm of chains is like, where it is not told. Metres, seconds and radians. */
export const CHAIN_STORM = Object.freeze({
  x: 0, // whom it comes on
  z: 0,
  level: 0, // the height of the sea or the field it lashes
  faces: 0, // where it stands, from -z towards +x
  arc: 0.75, // how far to either side of that it strikes
  near: 145, // from whom it comes on
  far: 405,
  cloud: Object.freeze([280, 390]), // how high over the level a chain hangs from, least and most
  behind: Object.freeze([90, 230]), // and how far beyond the place it strikes
  aside: 45, // or to either side of it
  waits: Object.freeze([0.12, 0.5]), // from one to the next
  opens: 4, // how many are down at once as it begins
  chains: 18, // and may be at any time
  links: 40,
  linkLength: 12,
});

/**
 * Makes the storm, still until it is told to `rage`.
 *
 * @param {object} [options] Any of {@link CHAIN_STORM}, and of `createLashingChains`' own:
 * @param {import('three').Object3D} [options.parent]
 * @param {(from: number[]) => void} [options.onLoosed] Told where in the cloud one whips out.
 * @param {(at: number[]) => void} [options.onStrike] Told where one has struck.
 * @param {() => number} [options.random]
 * @returns {{ chains: ReturnType<typeof createLashingChains>, rage: (seconds: number) => void, still: () => void,
 *   update: (seconds: number, dt: number) => void }}
 */
export function createChainStorm(options = {}) {
  const storm = { ...CHAIN_STORM, ...options },
    { x, z, level, faces, arc, near, far, cloud, behind, aside, waits, random = mulberry32(1), onLoosed } = storm,
    chains = createLashingChains(storm);
  let rages = false,
    wait = 0;
  const loose = share => {
    const way = faces + (share * 2 - 1) * arc,
      out = lerp(near, far, random()),
      [ahead, side] = [
        [Math.sin(faces), -Math.cos(faces)],
        [Math.cos(faces), Math.sin(faces)],
      ],
      to = [x + Math.sin(way) * out, level, z - Math.cos(way) * out],
      [back, over, bows] = [lerp(...behind, random()), (random() * 2 - 1) * aside, random() * TAU],
      from = [to[0] + ahead[0] * back + side[0] * over, level + lerp(...cloud, random()), to[2] + ahead[1] * back + side[1] * over];
    if (chains.strike(from, to, [Math.cos(bows), 0, Math.sin(bows)])) onLoosed?.(from);
  };
  chains.mesh.visible = false;
  return {
    chains,
    rage(seconds) {
      rages = chains.mesh.visible = true;
      wait = lerp(...waits, random());
      chains.update(seconds);
      for (let i = 0; i < storm.opens; i++) loose((i + 0.5) / storm.opens);
    },
    still() {
      rages = chains.mesh.visible = false;
    },
    update(seconds, dt) {
      if (!rages) return;
      chains.update(seconds);
      wait -= dt;
      if (wait > 0) return;
      wait = lerp(...waits, random());
      loose(random());
    },
  };
}
