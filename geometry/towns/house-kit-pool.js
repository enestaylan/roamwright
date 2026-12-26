/**
 * Houses of a house kit built by a pool of workers, for a builder that fills a kit and makes it meshes whole. The builder fills the
 * pooled kit as it would any (genHouse included): a plain house is noted with where it goes instead and built on another core
 * meanwhile; `mesh` then makes the kit's meshes with every house in its place, and its lit windows in theirs, as the page alone would
 * have built them.
 *
 * @level whole
 * @module
 */

import { Matrix4 } from 'three';
import { insertPartGroups } from '../meshes/part-ranges.js';
import { KIT_KEYS } from '../builder/house-kit-palette.js';
import { kitCounts } from './house-kit-frame.js';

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
 * parent; `parts(breathe)` promises each kind's arrays with the pool's houses in their places, and the kit's hides last if it has any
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
    // Each kind's arrays (GB.parts), in KIT_KEYS's order, with the pool's houses in their places, then the hides of the beasts the
    // builder put in (no house has any); the kit is let go.
    async parts(breathe = null) {
      const own = [];
      for (const k of KIT_KEYS) {
        own.push(this.kit[k].parts(true));
        this.kit[k].release();
        if (breathe) await breathe();
      }
      const { hide } = this.kit,
        hides = hide?.count ? [hide.parts(true)] : [];
      hide?.release();
      if (hides.length && breathe) await breathe();
      if (!this.sent.length) return [...own, ...hides];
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
      return [...insertPartGroups(own, built.kits, at, built.ends), ...hides];
    }
  };
}
