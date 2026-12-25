/**
 * Grass that gives way: it lies flat where a film's people stand and along the line its camera looks, so that no screen of blades hides
 * them, and wherever a visitor walks it lies down and rises again behind them.
 *
 * ```js
 * import { createPressedDiscs } from 'roamwright/rendering/plants/pressed-cover.js';
 * import { createTreading } from 'roamwright/rendering/plants/treading.js';
 *
 * const treading = createTreading({ pressed: createPressedDiscs(), eye: () => camera.position, actors: { ann: { x: 2, z: 1, active: true } } });
 * treading.watch({ ann: {} }, { x: 2, z: 1 }); // each frame of a film, once its camera stands
 * treading.stand(); // the film is over
 * ```
 * @level part
 * @need tall grass that does not hide a film's people
 * @module
 */
import { sightlineDiscs } from './pressed-cover.js';

/**
 * @param {object} options
 * @param {ReturnType<typeof import('./pressed-cover.js').createPressedDiscs>} options.pressed The discs the plants' shaders read.
 * @param {() => { x: number, z: number }} options.eye Where the camera is.
 * @param {Record<string, { x: number, z: number, active: boolean, mount?: object }>} [options.actors] Actor table by id.
 * @param {number} [options.riderSpread=1.6] How much wider a horse treads than a person on foot.
 * @param {number} [options.footprint=0.5] Metres a visitor treads to each side.
 * @returns {{ watch: (cast: Record<string, object>, look: { x: number, z: number }) => void, stand: () => void,
 *   walk: (dt: number, walker?: { x: number, z: number } | null) => void, tread: (x: number, z: number, radius: number) => void }} `watch`
 *   presses it under those of the `cast` on stage and before the lens that looks at `look`, each frame anew; `stand` lets it rise again.
 *   `walk`, once a frame before anyone is moved, lets what was trodden rise a little and treads it under a `walker`; `tread` for all others.
 */
export function createTreading({ pressed, eye, actors = {}, riderSpread = 1.6, footprint = 0.5 }) {
  const { trodden } = pressed,
    watched = [], // the cast on stage this frame, each record used again
    counted = { count: 0 };
  return {
    watch(cast, look) {
      let count = 0;
      for (const id in cast) {
        const a = actors[id];
        if (!a.active) continue;
        const seen = (watched[count] ||= { x: 0, z: 0, spread: 1 });
        seen.x = a.x;
        seen.z = a.z;
        seen.spread = a.mount ? riderSpread : 1;
        count++;
      }
      counted.count = count;
      sightlineDiscs(pressed, eye(), look, watched, counted);
    },
    stand() {
      pressed.count(0);
    },
    walk(dt, walker = null) {
      const at = eye();
      trodden.begin(at.x, at.z, dt);
      if (walker) trodden.tread(walker.x, walker.z, footprint);
    },
    tread: trodden.tread,
  };
}
