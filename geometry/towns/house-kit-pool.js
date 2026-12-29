/**
 * Houses of a house kit built by a pool of workers, for a builder that fills a kit and makes it meshes whole. The builder fills the
 * pooled kit as it would any (genHouse included): a plain house is noted with where it goes instead and built on another core
 * meanwhile; `mesh` then makes the kit's meshes with every house in its place, and its lit windows in theirs, as the page alone would
 * have built them.
 *
 * ```js
 * const houseKit = createHouseKit({ shapes: createUnitShapes() }),
 *   pool = { pooled: () => false, ready() {}, runOrHere() {} }; // a page's own is `createWorkerPool`'s
 * const PooledKit = createPooledKit({ houseKit, pool, kitMeshes: createHouseKitMeshes().kitMeshes });
 * const pooled = new PooledKit();
 * houseKit.genHouse(pooled.kit, { x: 0, y: 0, z: 0, w: 8, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, col: [0.6, 0.5, 0.4], rc: [0.3, 0.1, 0.05], seed: 4 });
 * ```
 *
 * @level whole
 * @need the houses of a town built on other cores while the page goes on
 * @module
 */

import { Matrix4 } from 'three';
import { insertPartGroups } from '../meshes/part-ranges.js';
import { KIT_KEYS } from '../builder/house-kit-palette.js';
import { extraKitParts, kitCounts } from './house-kit-frame.js';

const UNMOVED = new Matrix4();

/**
 * Whether a house's spec is plain numbers and names, which a worker can build: not if a builder has given it a function of
 * its own to call (only the page can call that).
 * @param {object} spec - A house's spec.
 * @returns {boolean}
 */
export const isPlain = spec => !Object.values(spec).some(value => typeof value === 'function');

/**
 * Binds the pooled kit to a house kit and a pool of workers. The workers' job (`job`, 'houses' if not given) is given
 * { specs, frames } and answers what the kit's `housesFromSpecs(specs, frames)` returns.
 * @param {object} o
 * @param {object} o.houseKit - The house kit (`createHouseKit`).
 * @param {object} o.pool - The worker pool: `pooled()` (whether there are workers), `ready(job)` (start them on a job),
 * `runOrHere(job, args, here)` (run it on a worker, or call `here` on the page where none can).
 * @param {(parts: object[], parent: object) => object[]} o.kitMeshes - Makes a kit's arrays meshes (`createHouseKitMeshes`).
 * @param {(parts: object[], parent: object, breathe: () => Promise<void>) => Promise<object[]>} [o.kitMeshesPaced] - Paced mesh builder used when `mesh(parent, breathe)` is given a breather.
 * @param {string} [o.job='houses'] - The workers' job name.
 * @returns {Function} The PooledKit class: `new PooledKit()` holds a fresh `kit`; `mesh(parent, breathe)` promises its meshes under
 * parent; `parts(breathe)` promises each kind's arrays with the pool's houses in their places, and what it has of `EXTRA_KEYS` last
 * (the kit is let go).
 */
export function createPooledKit({ houseKit, pool, kitMeshes, kitMeshesPaced = null, job = 'houses' }) {
  const { kitFrame, kitNew, tagKit, housesFromSpecs, addLitWindows, litWindowCount } = houseKit,
    { pooled, ready, runOrHere } = pool;
  return class PooledKit {
    constructor() {
      if (pooled()) ready(job);
      this.kit = kitNew();
      this.kit.toPool = spec => this.take(spec);
      this.sent = []; // the houses for the pool, each with where it goes: the kit's counts and the lit windows noted when it was
      // handed over, and the kit's frame it was placed in where the builder had moved it
    }
    // Whether genHouse leaves a house to the pool: not if it carries a function, or goes into a kit cut into cells by its
    // parts (kitCells), whose part marks a worker does not send back.
    take(spec) {
      if (!pooled() || !isPlain(spec) || this.kit.wall.pb) return false;
      this.sent.push({ spec, at: kitCounts(this.kit), lit: litWindowCount(), frame: kitFrame.equals(UNMOVED) ? null : kitFrame.toArray() });
      tagKit(this.kit, spec); // as genHouse leaves it, for what the builder adds round the house
      return true;
    }
    // The kit's meshes, one to a kind, under parent (as kitStatic makes them); the promise is kept once they stand.
    async mesh(parent, breathe = null) {
      const built = await this.parts(breathe);
      if (breathe) {
        await breathe();
        if (kitMeshesPaced) return kitMeshesPaced(built, parent, breathe);
      }
      return kitMeshes(built, parent);
    }
    // Each kind's arrays (GB.parts), in KIT_KEYS's order, with the pool's houses in their places, then what there is of the
    // kinds few places have (EXTRA_KEYS); the kit is let go.
    async parts(breathe = null) {
      const own = [];
      for (const k of KIT_KEYS) {
        own.push(this.kit[k].parts(true));
        this.kit[k].release();
        if (breathe) await breathe();
      }
      const extras = extraKitParts(this.kit, kind => {
        const parts = this.kit[kind].parts(true);
        this.kit[kind].release();
        return parts;
      });
      if (extras.length && breathe) await breathe();
      if (!this.sent.length) return [...own, ...extras];
      const specs = this.sent.map(s => s.spec),
        frames = this.sent.map(s => s.frame),
        at = this.sent.map(s => s.at);
      const built = await runOrHere(
        job,
        () => ({ specs, frames }),
        () => housesFromSpecs(specs, frames),
      );
      if (breathe) await breathe();
      for (let i = this.sent.length - 1; i >= 0; i--) addLitWindows(built.lit[i], this.sent[i].lit); // the last first, so the places noted before it hold
      const theirs = built.kits.slice(KIT_KEYS.length),
        joined = Array.from({ length: Math.max(extras.length, theirs.length) }, (_, i) =>
          extras[i] && theirs[i]
            ? insertPartGroups([extras[i]], [theirs[i]], [], [[theirs[i].position.length]])[0]
            : (extras[i] ?? theirs[i] ?? null),
        );
      return [...insertPartGroups(own, built.kits, at, built.ends), ...joined];
    }
  };
}
