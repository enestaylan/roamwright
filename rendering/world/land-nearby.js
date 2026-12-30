/**
 * The parts of a large land that are laid finely as somebody comes near: until then its roads lie there plainly, in their own colours, so that nobody ever sees bare air where
 * the ground should be. What is nearest, and what one makes for, comes first.
 *
 * ```js
 * const country = layCountry({ rect: { x0: -40, z0: -40, x1: 40, z1: 40 }, base: { surface: 'grass', colour: 0x586046 } }),
 *   show = faces => scene.add(cityMesh(faces)),
 *   take = tile => plain[tile]?.removeFromParent(), // what lay there plainly
 *   plain = [];
 * const nearby = createLandNearby({ country, show, take, reach: 900 }); // with `builders: world.workers` the page itself does nothing
 * nearby.follow(1 / 60, camera.position); // once a frame
 * await nearby.laidBefore({ x: 1010, z: -1662 }); // before somebody is set down there
 * ```
 *
 * @level place
 * @need a land of kilometres whose far roads are laid finely only where somebody comes near
 * @module
 */
import { askLandTile } from '../../geometry/ground/laid-country.js';
import { createForesight } from '../../motion/visitor/foresight.js';

const ASKED = 3, // so many of them are with the workers at once: whoever turns round is not kept waiting by what lay the other way
  STEP = 12, // metres one goes until it is looked at anew what is near
  AHEAD = 6, // seconds it looks ahead: a tile may wait behind another job of its worker
  BEFORE = 260; // metres round a place that lie finely before somebody is set down there: as far as a kerb is seen as one

const awayFrom = ({ x0, z0, x1, z1 }, x, z) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));

/**
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/ground/laid-country.js').layCountry>} o.country The land; its `tiles` past the `first` are those that wait.
 * @param {(faces: object) => void} o.show Draws a tile, given as `cityMesh` takes it.
 * @param {(tile: number) => void} o.take Takes away what lay plainly in the place of one, by its number; called right after `show`, so that no frame has both or neither.
 * @param {object | null} [o.builders] The page's workers (`landJobs`); the page builds the tiles itself without them.
 * @param {number} o.reach How far from the visitor they are laid finely, metres.
 * @param {() => Promise<void>} [o.breathe] Waited for between two tiles that the page builds.
 * @returns {{ follow: (seconds: number, eye: { x: number, y: number, z: number }) => void, laidBefore: (at: { x: number, z: number }) => Promise<void> | null, setReach: (metres: number) => void,
 *   settled: Promise<void>, waiting: () => number[], dispose: () => void }} `laidBefore` gives null where all lies already; `settled`: when what was near at first lies; `waiting`: the numbers
 *   of those that still lie plainly.
 */
export function createLandNearby({ country, show, take, builders = null, reach, breathe = async () => {} }) {
  const { tiles, first } = country,
    waiting = new Set(tiles.map((_, tile) => tile).slice(first)),
    asked = new Set(),
    foresight = createForesight({ seconds: AHEAD }),
    last = { x: Infinity, z: Infinity };
  let isDue = true,
    settle = null;
  const settled = new Promise(resolve => (settle = resolve));

  function lay(tile, faces) {
    asked.delete(tile);
    isDue = true;
    if (!waiting.delete(tile)) return; // the page was sooner, or the land is gone
    if (faces) show(faces);
    take(tile);
  }
  function layHere(tile) {
    if (!waiting.has(tile)) return;
    const faces = country.buildTile(tile);
    lay(tile, faces.faces ? faces : null);
  }
  function ask(tile) {
    if (asked.has(tile)) return;
    asked.add(tile);
    if (!builders?.pooled()) void breathe().then(() => layHere(tile));
    else
      askLandTile(builders, tile).then(
        faces => lay(tile, faces),
        () => layHere(tile),
      );
  }
  // Those within so many metres of one of the places, the nearest first.
  const near = (places, within) =>
    [...waiting]
      .map(tile => ({ tile, away: Math.min(...places.map(([x, z]) => awayFrom(tiles[tile], x, z))) }))
      .filter(({ away }) => away <= within)
      .sort((a, b) => a.away - b.away)
      .map(({ tile }) => tile);
  return {
    settled,
    waiting: () => [...waiting],
    follow(seconds, eye) {
      const soon = foresight.follow(seconds, eye);
      if (Math.hypot(eye.x - last.x, eye.z - last.z) > STEP) isDue = true;
      if (!isDue || asked.size >= ASKED) return;
      isDue = false;
      Object.assign(last, { x: eye.x, z: eye.z });
      const next = near([[eye.x, eye.z], ...soon.map(([x, , z]) => [x, z])], reach);
      if (!next.length) settle();
      for (const tile of next) if (asked.size < ASKED) ask(tile);
    },
    laidBefore({ x, z }) {
      const all = near([[x, z]], BEFORE);
      if (!all.length) return null;
      // the workers begin with the farthest and the page with the nearest: it is soon done though the workers are at something long
      if (builders?.pooled()) all.toReversed().forEach(ask);
      return (async () => {
        for (const tile of all) {
          if (!waiting.has(tile)) continue;
          layHere(tile);
          await breathe();
        }
      })();
    },
    setReach(metres) {
      reach = metres;
      isDue = true;
    },
    dispose() {
      waiting.clear();
      settle();
    },
  };
}
