/**
 * Sets a square of a city of today into a world of `createWorld`, as one call from its `build`: its quarter (`standCityQuarter`), what stands and lies
 * about in it, posts with signals at its crossings, steps to sit on, screens that light it, steam, the city as far as one sees, and all who walk and drive.
 * The place brings rows and numbers; every part may be left out.
 *
 * ```js
 * import { createWorld } from 'roamwright';
 * import { standCitySquare } from 'roamwright/rendering/world/city-square.js';
 *
 * let square = null;
 * await createWorld({
 *   name: 'The square',
 *   build: world => void (square = standCitySquare({ world, plan, houses, things: [{ kind: 'bin', x: 4, z: 9 }], screens: { rows, words: ['OROLO'] } })),
 *   onFrame: dt => square?.update(dt),
 * });
 * ```
 *
 * @level world
 * @need a lit square of a city of today with its people, cars, things and screens, by one call
 * @module
 */
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { placeThings } from '../../geometry/towns/quarter-things.js';
import { signalPosts } from '../../geometry/towns/street-fittings.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { createSteam } from '../effects/steam.js';
import { createLitScreens } from '../light/lit-screens.js';
import { cityGlassUniforms, createCityGlass } from '../towns/city-glass.js';
import { createCityHorizon } from '../towns/city-horizon.js';
import { standCityQuarter } from '../towns/city-in-world.js';
import { cityUniforms, createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';
import { fillCityStreets } from '../vehicles/city-streets.js';

const STEP_ROOM = 0.2; // metres kept from the sides of what one sits on

/**
 * @param {object} o
 * @param {object} o.world What `createWorld` hands to `build`.
 * @param {object} o.plan Its streets, as `standCityQuarter`'s quarter has them. @param {object[]} o.houses Its houses. @param {object[]} [o.beyond=[]] Those round it, in their plainest form.
 * @param {object[]} [o.things=[]] What stands in it, as rows for `placeThings`. @param {object[]} [o.strewn=[]] Small things, which are made only as one comes near.
 * @param {(x: number, z: number) => boolean} [o.isStand] Whether something or somebody may stand at a place; posts and people keep to it.
 * @param {{ build: (walls: object, panes: object) => void, solids: object[] }[]} [o.stands=[]] Steps to sit on and the like (`stepStand`).
 * @param {object | null} [o.screens] `rows` of screens, with what else `createLitScreens` takes of `words`, `lines` and light; null for none.
 * @param {{ rows: object[], wind?: number[] } | null} [o.steam] Where it rises, as `createSteam` takes it. @param {object | null} [o.horizon] The city beyond, as `createCityHorizon` takes it.
 * @param {object} [o.quarter] More for `standCityQuarter`: `air`, `mirrors`, `polish`, `damp`, `dazzles`, `shade`, `isSolid`.
 * @param {object} [o.streets] `traffic`, `walkers` and `people` for `fillCityStreets`.
 * @param {(square: { signs: object | null, glassUniforms: object }) => Promise<void> | void} [o.onPeopled] Called once those who walk there are made: time for what may come last, as a cast for the screens.
 * @param {object} [o.uniforms] What its surfaces share (`cityUniforms()`), where the land has them too. @param {object} [o.material] The material of the land, for its steps and rims.
 * @returns {{ city: object, streets: object, signs: object | null, update: (dt: number) => boolean }} `update` once a frame with its seconds; true once all in reach stands and walks.
 */
export function standCitySquare({
  world,
  plan,
  houses,
  beyond = [],
  things = [],
  strewn = [],
  isStand = () => true,
  stands = [],
  screens = null,
  steam = null,
  horizon = null,
  quarter: quarterOptions = {},
  streets: { walkers, ...life } = {},
  onPeopled = () => {},
  uniforms = cityUniforms(),
  material = createCityMaterial(uniforms),
}) {
  const { worldGroup: group, renderer, camera, ground: heightAt, seed, sky, spaces } = world,
    glassUniforms = cityGlassUniforms(uniforms, null),
    laid = { heightAt, random: mulberry32(seed) },
    large = placeThings([...things, ...signalPosts(plan, { heightAt, seed, isStand })], laid),
    small = placeThings(strewn, { ...laid, kind: 'small', first: large.pieces.length }),
    fittings = { items: [...large.items, ...small.items] },
    quarter = { plan, houses, landmarks: [], heightAt, pieces: [...large.pieces, ...small.pieces], fittings },
    city = standCityQuarter({ world, quarter, beyond, uniforms, glassUniforms, ...quarterOptions }),
    [walls, panes] = [new CityFaces(), new CityFaces()];
  for (const stand of stands) {
    stand.build(walls, panes);
    addHouses(spaces, stand.solids, { room: STEP_ROOM });
  }
  const { rows, ...shown } = screens ?? {},
    signs = rows ? createLitScreens(rows, { ...shown, renderer, uniforms, faces: walls }) : null,
    plumes = steam && createSteam(steam.rows, { uniforms, wind: steam.wind }),
    far = horizon && createCityHorizon({ parent: group, glassUniforms, ...horizon });
  for (const part of [signs, plumes]) if (part) group.add(part.mesh);
  if (walls.faces) group.add(cityMesh(walls, material));
  if (panes.faces) group.add(cityMesh(panes, createCityGlass(glassUniforms)));
  const streets = fillCityStreets({ world, city, quarter, ...life, ...(walkers && { walkers: { isStand, ...walkers } }) });
  streets.ready.then(() => onPeopled({ signs, glassUniforms }));
  let seconds = 0;
  return {
    ...{ city, streets, signs },
    update(dt) {
      seconds += dt;
      signs?.update(seconds, sky.env.day);
      plumes?.update(seconds, sky.env.day);
      far?.update(seconds, camera.position.y);
      const isStanding = city.update(),
        isPeopled = streets.update(dt),
        isSettled = isStanding && isPeopled;
      world.canvas.dataset.settled = String(isSettled);
      return isSettled;
    },
  };
}
