/**
 * The floors laid over a land: where trodden earth, a dried pan or a camp's ground lies, and whether it is there to be seen, so
 * that what grows on the land keeps off it. A set lays its own floor as it is raised and takes it away with it; nothing that
 * grows need be told how wide a set is.
 *
 * ```js
 * const floors = createLaidFloors(); // give it to `createGroundDrape` as `floors`
 * floors.sync(); // each frame
 * const isBare = floors.covers(12, -4, 0.5); // no tuft is to stand here
 * ```
 *
 * @level part
 * @need no grass where a camp's floor or a road has been laid
 * @module
 */

import { standsInScene } from '../gpu/stands.js';

const BIN = 64, // metres across a square of the index
  LOOK_EVERY = 30, // calls of `sync` between two looks at which floors are shown
  THINS = 0.35; // share of the way in from a floor's rim over which what grows thins out to nothing

const keyOf = (ix, iz) => ((ix & 0xffff) << 16) | (iz & 0xffff);

/**
 * @returns {{ lay: Function, covers: Function, sync: Function, watch: Function }}
 *   - `lay(mesh, floors)`: `mesh` holds these floors, flat numbers four to a floor: its middle's x and z and its radii along them,
 *     in world metres. They count while it is shown, and are let go of with it.
 *   - `covers(x, z, pick)`: whether a floor lies at (x, z), thinning in from its rim by `pick`, the asker's own number in [0, 1).
 *   - `sync()`: called each frame by whoever asks, looks now and then which floors have come and gone.
 *   - `watch(changed)`: `changed(x0, z0, x1, z1)` is called for the box of floors that came or went; returns how to stop it.
 */
export function createLaidFloors() {
  const laid = [], // { mesh (a WeakRef), floors, box, shown }
    bins = new Map(),
    watchers = new Set();
  let calls = 0;

  function eachBin({ box: [x0, z0, x1, z1] }, act) {
    for (let ix = Math.floor(x0 / BIN); ix <= Math.floor(x1 / BIN); ix++)
      for (let iz = Math.floor(z0 / BIN); iz <= Math.floor(z1 / BIN); iz++) act(keyOf(ix, iz));
  }
  function setShown(entry, now) {
    entry.shown = now;
    eachBin(entry, key => {
      const here = bins.get(key) ?? [];
      if (now) here.push(entry);
      else here.splice(here.indexOf(entry), 1);
      if (here.length) bins.set(key, here);
      else bins.delete(key);
    });
    for (const changed of watchers) changed(...entry.box);
  }
  function lay(mesh, floors) {
    if (!floors.length) return;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < floors.length; i += 4) {
      const [x, z, rx, rz] = floors.slice(i, i + 4);
      box[0] = Math.min(box[0], x - rx);
      box[1] = Math.min(box[1], z - rz);
      box[2] = Math.max(box[2], x + rx);
      box[3] = Math.max(box[3], z + rz);
    }
    laid.push({ mesh: new WeakRef(mesh), floors: Float64Array.from(floors), box, shown: false });
    calls = 0; // looked at on the next call
  }
  function covers(x, z, pick) {
    const here = bins.get(keyOf(Math.floor(x / BIN), Math.floor(z / BIN)));
    if (!here) return false;
    const reach = (1 - pick * THINS) ** 2;
    for (let e = 0; e < here.length; e++) {
      const { floors } = here[e];
      for (let i = 0; i < floors.length; i += 4) {
        const u = (x - floors[i]) / floors[i + 2],
          v = (z - floors[i + 1]) / floors[i + 3];
        if (u * u + v * v < reach) return true;
      }
    }
    return false;
  }
  function sync() {
    if (calls++ % LOOK_EVERY) return;
    for (let i = laid.length - 1; i >= 0; i--) {
      const entry = laid[i],
        mesh = entry.mesh.deref(),
        now = !!mesh && standsInScene(mesh);
      if (now !== entry.shown) setShown(entry, now);
      if (!mesh) laid.splice(i, 1);
    }
  }
  function watch(changed) {
    watchers.add(changed);
    return () => watchers.delete(changed);
  }
  return { lay, covers, sync, watch };
}
