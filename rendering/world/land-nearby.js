/**
 * The parts of a large land that are laid finely as somebody comes near: until then its roads lie there plainly, in their own colours, so that nobody ever sees bare air where
 * the ground should be. What is nearest, and what one makes for, comes first; what one has left far behind lies plainly again, and its fine form is let go of.
 *
 * ```js
 * const country = layCountry({ rect: { x0: -40, z0: -40, x1: 40, z1: 40 }, base: { surface: 'grass', colour: 0x586046 } }),
 *   fine = new Map(),
 *   show = (faces, tile) => void (scene.add(fine.set(tile, cityMesh(faces)).get(tile)), (plain[tile].visible = false)),
 *   take = tile => void (fine.get(tile).removeFromParent(), (plain[tile].visible = true)); // what lies there plainly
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
  BEHIND = 1.25, // times as far as they are laid finely, they are let go of: whoever turns to and fro at the edge has none come and go
  BEFORE = 260, // metres round a place that lie finely before somebody is set down there: as far as a kerb is seen as one
  BESIDE = 45; // metres from the eye to a tile that goes before all else the workers have to do

const awayFrom = ({ x0, z0, x1, z1 }, x, z) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));

/**
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/ground/laid-country.js').layCountry>} o.country The land; its `tiles` past the `first` are those that wait.
 * @param {(faces: object | null, tile: number) => void} o.show Draws a tile, given as `cityMesh` takes it or null where nothing is to be drawn, in the place of what lies there plainly.
 * @param {(tile: number) => void} o.take Lets go of what `show` drew for one, by its number, and has it lie plainly again.
 * @param {object | null} [o.builders] The page's workers (`landJobs`); the page builds the tiles itself without them.
 * @param {number} o.reach How far from the visitor they are laid finely, metres.
 * @param {() => Promise<void>} [o.breathe] Waited for between two tiles that the page builds.
 * @returns {{ follow: (seconds: number, eye: { x: number, y: number, z: number }) => void, laidBefore: (at: { x: number, z: number }) => Promise<void> | null, foresee: (at: { x: number, z: number }) => void, setReach: (metres: number) => void,
 *   settled: Promise<void>, waiting: () => number[], dispose: () => void }} `laidBefore` gives null where all lies already; `foresee` has the workers begin with a place one may be set down at soon; `settled`: when what was near at first lies; `waiting`: the numbers
 *   of those that still lie plainly.
 */
export function createLandNearby({ country, show, take, builders = null, reach, breathe = async () => {} }) {
  const { tiles, first } = country,
    waiting = new Set(tiles.map((_, tile) => tile).slice(first)),
    laid = new Set(), // of them, those that lie finely now
    asked = new Set(),
    foresight = createForesight({ seconds: AHEAD }),
    last = { x: Infinity, z: Infinity };
  let isDue = true,
    goal = null, // where somebody is about to be set down
    settle = null;
  const settled = new Promise(resolve => (settle = resolve));

  function lay(tile, faces) {
    asked.delete(tile);
    isDue = true;
    if (!waiting.delete(tile)) return; // the page was sooner, or the land is gone
    laid.add(tile);
    show(faces, tile);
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
  const inHurry = work => (builders?.hurry ? builders.hurry(work) : work()); // (a pool of the page's own may know of no hurry)
  // Those within so many metres of one of the places, the nearest first.
  const near = (places, within) =>
    [...waiting]
      .map(tile => ({ tile, away: Math.min(...places.map(([x, z]) => awayFrom(tiles[tile], x, z))) }))
      .filter(({ away }) => away <= within)
      .sort((a, b) => a.away - b.away)
      .map(({ tile }) => tile);
  // Those one has left lie plainly again. Nobody is there to see it: it was laid finely long before one could tell, and is let go of farther off still.
  function leave({ x, z }) {
    if (goal && Math.hypot(goal.x - x, goal.z - z) < BEFORE) goal = null;
    for (const tile of laid) {
      const away = Math.min(awayFrom(tiles[tile], x, z), goal ? awayFrom(tiles[tile], goal.x, goal.z) : Infinity);
      if (away <= Math.max(reach, BEFORE) * BEHIND) continue;
      laid.delete(tile);
      waiting.add(tile);
      take(tile);
    }
  }
  return {
    settled,
    waiting: () => [...waiting],
    follow(seconds, eye) {
      const soon = foresight.follow(seconds, eye);
      if (Math.hypot(eye.x - last.x, eye.z - last.z) > STEP) isDue = true;
      if (!isDue || asked.size >= ASKED) return;
      isDue = false;
      Object.assign(last, { x: eye.x, z: eye.z });
      leave(eye);
      const next = near([[eye.x, eye.z], ...soon.map(([x, , z]) => [x, z])], reach);
      if (!next.length) settle();
      for (const tile of next) {
        if (asked.size >= ASKED) break;
        if (awayFrom(tiles[tile], eye.x, eye.z) < BESIDE) inHurry(() => ask(tile));
        else ask(tile);
      }
    },
    foresee({ x, z }) {
      goal = { x, z };
      if (builders?.pooled()) near([[x, z]], BEFORE).forEach(ask);
    },
    laidBefore({ x, z }) {
      goal = { x, z };
      const all = near([[x, z]], BEFORE);
      if (!all.length) return null;
      // the workers begin with the farthest and the page with the nearest: it is soon done though the workers are at something long
      if (builders?.pooled()) inHurry(() => all.toReversed().forEach(ask));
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
      laid.clear();
      settle();
    },
  };
}
