/**
 * Sets a quarter of a town of today into a world of `createWorld`, as one call from its `build`: its houses, streets and trees, the light of its
 * lamps and windows by the world's own sky, wet streets that mirror it, and walls one cannot walk through. The quarter may be planned from a seed
 * (`planQuarter`) or stand on the outlines of a map (`planMappedQuarter`).
 *
 * ```js
 * const quarter = planQuarter({ seed: 7 });
 * let city = null;
 * await createWorld({
 *   name: 'The quarter',
 *   land: () => quarterLand({ quarter, river: null }),
 *   houses: false,
 *   people: false,
 *   build: world => void (city = standCityQuarter({ world, quarter })),
 *   onFrame: () => city?.update(),
 * });
 * ```
 *
 * @level world
 * @need a quarter of a town of today in a world of its own, by one call
 * @module
 */
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { orderCityHouses, orderStreetThings } from '../../geometry/towns/city-house-jobs.js';
import { quarterBounds } from '../../geometry/towns/city-skyline.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { createPieceBatch } from '../batches/piece-batch.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { createCityAir } from './city-air.js';
import { cityGlassUniforms } from './city-glass.js';
import { cityUniforms, createCityMaterial } from './city-material.js';
import { cityMesh } from './city-mesh.js';
import { createLampDrizzle } from './lamp-drizzle.js';
import { standingHouse } from '../../geometry/towns/city-solids.js';
import { createCityQuarterView, quarterGlass } from './city-quarter-view.js';
import { createWetStreetMirror } from './city-wet-mirror.js';
import { createCitySunShade } from './city-sun-shade.js';
import { lampsOf, lightStreets } from './street-light-map.js';
import { drawAhead } from '../loading/draw-ahead.js';
import { createStreetTrees } from './street-trees.js';

const FOOT = 6, // metres a house's walls go down into the ground, for a street that falls beside it
  MIRRORS_UNDER = 40, // metres over the street up to which one sees what it mirrors
  WET = 0.05; // how wet it is when it begins to

// One slab of a metre, on which a material is sent ahead.
function oneSlab(material) {
  const faces = new CityFaces(),
    corners = [1, 0].flatMap(z => [0, 1].map(x => [x, 0, z]));
  faces.ground(
    corners,
    corners.map(([x, , z]) => [x, z]),
  );
  return cityMesh(faces, material);
}

const hasQuay = ({ plan }) => !!plan?.legs?.some(({ kind }) => kind === 'quay');

/**
 * @param {object} o
 * @param {object} o.world What `createWorld` hands to `build`. Its workers make the houses where they do `cityHouseJobs()`; else the page does.
 * @param {object} o.quarter The quarter: `houses`, `landmarks`, `fittings`, `heightAt` and what else its planner gave. A landmark with `solids`, a function
 *   of itself that gives outlines as `addHouses` takes them, is walked on and round by those; else by its own outline.
 * @param {object[]} [o.beyond=[]] Houses round it, always in their plainest form (`skylineHouses`).
 * @param {object} [o.uniforms] What its surfaces share (`cityUniforms()`), where the land has them too; `glassUniforms` its windows.
 * @param {object} [o.glassUniforms]
 * @param {object} [o.air] More for `createCityAir`: who is up at which hour, when the lamps burn, the light between its fronts.
 * @param {import('../../geometry/towns/city-skyline.js').QuarterBounds | null} [o.mirrors] The ground that mirrors the town when it is wet; a quarter with a
 *   quay knows its own; `null` for a town without the mirror.
 * @param {number} [o.polish=0] How much of a mirror its dry ground is by night, 0 to 1: worn plates and asphalt under many lights.
 * @param {number} [o.damp=0] How much of a day's use its ground shows when it has not rained, 0 to 1: what was hosed or spilt and has not dried, gum and stains.
 * @param {boolean} [o.dazzles=false] Whether its shops outshine each other, with lit pictures over the shelves and large things in the windows, as on a square of lights.
 * @param {object | null} [o.shade={}] More for `createCitySunShade`, the long shadows of its houses: how far they go (`reach`), other `houses` that throw one; null for the
 *   world's own shadow alone, which ends a hundred metres off.
 * @param {boolean} [o.isSolid=true] Whether its houses are walls to whoever walks and flies; false where the world has them from its own `houses`.
 * @returns {{ uniforms: object, glassUniforms: object, view: object, air: object, update: () => boolean, raised: () => { all: number, inSight: number }, dispose: () => void }} `update`, once a frame before the
 *   picture; true once every house in reach stands in the form it is due. `air` tells `isDark()` and the light on the `water`.
 *   `raised()`: how much of it `all` stands, from 0 to 1, and how much of what is `inSight`, for `world.tellRaised`.
 */
export function standCityQuarter({
  world,
  quarter,
  beyond = [],
  uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  air: airOptions = {},
  mirrors = hasQuay(quarter) ? quarterBounds(quarter.plan) : null,
  polish = 0,
  damp = 0,
  dazzles = false,
  shade: shadeOptions = {},
  isSolid = true,
}) {
  const { worldGroup: group, renderer, scene, camera, spaces, sky, workers, seed } = world,
    { houses, landmarks = [], fittings, heightAt = () => 0 } = quarter,
    walls = createCityMaterial(uniforms),
    { windows, shops } = quarterGlass(glassUniforms);
  let isShown = false;
  // the large shaders of a town are made while its houses are
  drawAhead({
    ...{ renderer, scene, camera, things: [walls, windows, shops].map(oneSlab), isLate: () => isShown },
    into: world.picture?.post.on ? world.picture.post.sceneRT : null,
  }).catch(() => {}); // (the picture makes them itself, then)
  const view = createCityQuarterView({
      ...{ camera, group, quarter, uniforms, glassUniforms, beyond, walls, windows, shops },
      ...(workers && { makeHouse: orderCityHouses(workers), makeThings: orderStreetThings(workers) }),
      Batch: createPieceBatch({ renderer, camera }),
    }),
    trees = fittings.trees?.length ? createStreetTrees({ trees: fittings.trees, group, uniforms, seed }) : null,
    air = createCityAir({ sky, uniforms: glassUniforms, ...airOptions }),
    mirror = mirrors && createWetStreetMirror({ renderer, scene, camera, uniforms, bounds: mirrors }),
    shade = shadeOptions && createCitySunShade({ renderer, uniforms, houses: [...houses, ...beyond], ...shadeOptions }),
    drizzle = createLampDrizzle({ lamps: lampsOf(fittings.items), uniforms }),
    size = { width: 0, height: 0 };
  let frame = 0,
    isShining = false, // the road is wet enough to show the town again, seen from near it
    mayMirror = true;
  world.readyBefore?.add(view.readyBefore);
  world.followLevel?.({ houses: true, mirror: () => isShining }, ({ reach = 1, mirror: may = true }) => {
    view.setReach(reach);
    trees?.setReach(reach);
    mayMirror = may;
  });
  uniforms.uDamp.value = damp;
  glassUniforms.uDazzle.value = Number(dazzles);
  drizzle.mesh.layers.set(RENDER_LAYERS.unmirrored);
  group.add(drizzle.mesh);
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  lightStreets(uniforms, { items: fittings.items, houses });
  addHouses(
    spaces,
    !isSolid
      ? []
      : [
          ...houses.flatMap(one => one.solids?.(one) ?? standingHouse(one, { sunk: FOOT })),
          ...landmarks.flatMap(one => one.solids?.(one) ?? [{ points: one.footprint, y0: one.y - FOOT, y1: one.y + one.height }]),
        ],
  );
  return {
    ...{ uniforms, glassUniforms, view, air, raised: view.raised },
    update() {
      isShown = true;
      const { x, y, z } = camera.position,
        { width, height } = renderer.domElement;
      air.update();
      shade?.update(sky.env.lightDir);
      trees?.update(camera.position);
      drizzle.update(performance.now() / 1000, sky.env.rain ?? 0);
      if (mirror) {
        if (width !== size.width || height !== size.height) mirror.size();
        Object.assign(size, { width, height });
        const road = heightAt(x, z);
        uniforms.uPolish.value = polish * (1 - sky.env.day);
        isShining = Math.max(uniforms.uWet.value, uniforms.uPolish.value) > WET && y < road + MIRRORS_UNDER;
        mirror.draw(road, isShining && mayMirror, frame++);
      }
      return view.update(camera.position);
    },
    dispose() {
      view.dispose();
      drizzle.dispose();
      mirror?.dispose();
      shade?.dispose();
    },
  };
}
