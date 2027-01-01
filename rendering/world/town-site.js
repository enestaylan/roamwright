/**
 * Where a world is built upon: gives every part of a town its site by its place, gathers what is built in squares of the plan that are drawn or left out as one,
 * keeps what stops a walker and what hides the view, and hands it all to the world. What the first picture does not show can be built after it, a step at a time.
 *
 * ```js
 * let goods;
 * await createWorld({
 *   name: 'The storehouse',
 *   houses: false,
 *   build(world) {
 *     const site = createTownSite(world, { seed: 4 });
 *     const at = (x, z) => new THREE.Matrix4().makeTranslation(x, site.ground(x, z), z);
 *     site.stand(oldTownHouse(site.siteAt(4, -9), { at: at(4, -9) }));
 *     site.done();
 *     const lots = [{ x: 12, z: -9, of: 'crates' }];
 *     goods = site.later(lots, ({ x, z, of }) => cargoLot(site.siteAt(x, z), { at: at(x, z), of }));
 *   },
 * });
 * await overFrames(goods); // the first picture need not wait for the cargo
 * ```
 *
 * @level world
 * @need a town of many buildings that stops walkers, hides what is behind it and is drawn a square at a time
 * @module
 */
import { createUnitShapes } from '../../geometry/builder/primitives.js';
import { facesSince } from '../../geometry/builder/faces-since.js';
import { standingGround } from '../../geometry/ground/standing-ground.js';
import { createHouseKit } from '../../geometry/towns/house-kit.js';
import { blockField } from '../../motion/solids/block-field.js';
import { addDrawn } from '../../motion/solids/drawn-solids.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';
import { createHouseKitMeshes } from '../towns/house-kit-meshes.js';

const CELL = 70; // metres

/**
 * @param {object} world What `createWorld` gives `build`; it is built of the world's `stuffs`.
 * @param {object} [options]
 * @param {number} [options.cell=70] Metres a side of a square drawn or left out as one.
 * @param {number} [options.seed=1]
 * @param {object} [options.houses] The house kit; one of the engine's usual shapes unless given.
 * @param {(name: string, color: number[], matrix: object) => void} [options.plant] What the buildings' plants go into (`createWorldGarden`).
 * @returns {{ siteAt: (x: number, z: number) => object, ground: (x: number, z: number) => number, stand: (made: object) => void,
 *   standDrawn: (x: number, z: number, build: (into: object) => object) => object, stop: (rows: object[]) => void,
 *   done: () => void, later: (rows: object[], build: (row: object) => object) => Generator<void, void> }} `siteAt`, the kit's site for a part there; `stand`, keeps what
 *   a part tells it stands on, including its exact roof and chimney where it gives `stands` for `addHouses`, and its sheds where it gives `roofs`; `standDrawn`, the same of what is great or has
 *   domes and arches: `build` is given the site for that place, and what it draws there stops who flies and carries who lands, face by face; `stop`, more of the kind, `{ x, z, halfWide, halfDeep, turn, round, y, high }`; `done` hands over all there is since the last time;
 *   `later`, the steps of building more, for `overFrames`.
 */
export function createTownSite(world, { cell = CELL, seed = 1, houses = createHouseKit({ shapes: createUnitShapes() }), plant } = {}) {
  const kits = new Map(),
    solids = [],
    roofed = [],
    drawn = createHouseKitMeshes({ materials: world.stuffs.materials, workers: world.workers }),
    ground = (x, z) => world.ground(x, z) ?? 0,
    stop = rows => void solids.push(...rows),
    stand = made => {
      const feet = standingGround(made).solids;
      if (made.stands?.points) {
        // Keep the footprint for walkers. A coarse block would stop a flyer above the sloping roof.
        roofed.push(made.stands);
        for (const foot of feet) foot.high = 0;
      }
      if (made.roofs) roofed.push(...made.roofs);
      stop(feet);
    },
    standDrawn = (x, z, build) => {
      const into = siteAt(x, z),
        since = facesSince(into),
        made = build(into),
        feet = standingGround(made).solids;
      for (const foot of feet) foot.high = 0; // its very faces stop a flyer and hide the view: no coarse block over a dome or in an arch
      stop(feet);
      addDrawn(world.spaces, since());
      return made;
    };

  function siteAt(x, z) {
    const square = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    if (!kits.has(square)) kits.set(square, houses.kitNew());
    return houses.site({ ...kits.get(square), groundAt: ground, plant }, { seed });
  }

  // What stops a walker stands at once; each square's meshes are work of its own.
  function handOver() {
    const [filled, stood] = [[...kits.values()], solids.splice(0)];
    kits.clear();
    if (roofed.length) addHouses(world.spaces, roofed.splice(0));
    if (stood.length) {
      world.spaces.addSolids(
        world.spaces.worldSpace,
        stood.map(({ x, z, halfWide, halfDeep, turn, round }) =>
          round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, rot: turn },
        ),
      );
      if (stood.some(({ high }) => high > 0)) world.spaces.solids.add(blockField(stood));
    }
    return filled.map(kit => drawn.kitStaticWork(kit, world.worldGroup));
  }

  // All squares at the same time where workers help; the first picture waits for them.
  function done() {
    const squares = handOver();
    if (world.workers?.pooled()) world.opensWith(Promise.all(squares.map(work => inBreaths(work, world.breathe))));
    else squares.forEach(atOnce);
  }

  function* later(rows, build) {
    for (const row of rows) {
      stand(build(row));
      yield;
    }
    for (const square of handOver()) yield* square;
  }

  return { siteAt, ground, stand, standDrawn, stop, done, later };
}
