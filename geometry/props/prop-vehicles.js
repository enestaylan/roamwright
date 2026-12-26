/**
 * Carts and wagons as things that stand about, loaded with what their world carries: the kinds of geometry/vehicles/cart-kinds.js built into a house
 * kit's builders round the kit frame's origin, their shafts or pole to +z. Worker-safe.
 *
 * @level whole
 * @module
 */

import { Color } from 'three';
import { pickR } from '../../math/numbers/random.js';
import { contactShadowPad } from '../cloth/catenary-canvas.js';
import { C } from '../builder/primitives.js';
import { HOUSE_PALETTE, tagGround } from '../builder/house-kit-palette.js';
import { buildCart, cartKind } from '../vehicles/cart-kinds.js';
import { createCartLoads, usualLoad } from './prop-loads.js';

const WOOD = 0x5a4632,
  CANVAS = [0x9a968a, 0x8a867a, 0xa39c8a],
  STRAY = 0.15, // how far the wood of one vehicle strays from that of another
  OFF_THE_STREET = -1000; // the ground's height of a kit that no street lamp lights (`kitAt`)

const upright = kit => !kit.wood.M || kit.wood.M.elements[5] > 0.85;

// A linear colour as a part takes it, and one of its own for one vehicle.
const hexOf = linear => new Color().setRGB(...linear.map(part => Math.min(1, part))).getHex(),
  strayed = (hex, jitter, random) => hexOf(C(hex, jitter, random));

// The joint a kind's load lies on: its bed, a roof's rail; none where that was left out.
function bearing({ bears = 'bed.deck' }, joints) {
  const [part, joint] = bears.split('.');
  return joints[part]?.[joint];
}

/**
 * The vehicle props, bound to a world's kit frame and palette, and to the loads they carry.
 * @param {object} o
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, sRGB hex); a house kit's `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.propCrates - The trade props' crates (`createTradeProps`).
 * @param {Function} o.propBarrel - The trade props' barrel.
 * @param {Function} o.sheaf - The sheaf (`createSheaf`), a harvest cart's load.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] - The world's own list of kinds, where a page has more than one world.
 * @returns {object} `propVehicle(kit, random, kind, options)`: a kind of `CARTS` or of the world's own (`defineKind('vehicle', ...)`), its
 * options as `buildCart` takes them and `load`, one of `'sacks'`, `'crates'`, `'sheaves'`, `'barrels'`, `'stores'`, `'chests'`, or null for none; what
 * is usual for the kind if not said. It returns the joints. `propCart(kit, random, options)` is a cart, `propWagon(kit, random, options)` a
 * wagon under its tilt, or an open one with `covered: false`. `movingVehicle({ kitNew, takeApart }, random, kind, options)` is one with its
 * moving parts apart, each in a kit of its own, for `createVehicleTrains`, which brings `takeApart` (`splitMoving`): a page where vehicles only stand about
 * need not load it.
 */
export function createVehicleProps({ kitPush, kitPop, palette = HOUSE_PALETTE, propCrates, propBarrel, sheaf, list }) {
  const rope = hexOf(palette.hemp),
    { layLoad } = createCartLoads({ kitPush, kitPop, propCrates, propBarrel, sheaf });

  // A vehicle's own wood and canvas, and its chance: that takes no further draw, so that what is built after it stays as it was.
  function ownOf({ recipe }, random, options) {
    const wood = strayed(WOOD, STRAY, random),
      own = { wood, seed: (wood * 31 + 7) >>> 0, ...options };
    if (recipe.tilt && options.tilt !== null) own.tilt = { cloth: strayed(pickR(random, CANVAS), 0.08, random), rope, ...options.tilt };
    return own;
  }

  function propVehicle(kit, random, kind = 'cart', { load, ...options } = {}) {
    const row = cartKind(kind, list),
      joints = buildCart(kit, row, { ...(kit.lean && { detail: 1 }), ...ownOf(row, random, options) }),
      deck = bearing(row, joints),
      ground = joints.bed?.deck ?? joints.body?.floor, // what lies over the ground, for its shade
      name = load === undefined ? usualLoad(row, random) : load;
    if (deck && name) layLoad(kit, random, name, deck);
    if (ground && options.wheels !== null && upright(kit))
      contactShadowPad(kit.stain, { y: 0.016, width: ground.wide + 0.9, depth: ground.deep + 0.4, mode: 'uv', pattern: 1 });
    return joints;
  }
  function movingVehicle({ kitNew, takeApart }, random, kind, { load, ...options } = {}) {
    const row = cartKind(kind, list),
      ownKit = () => {
        const kit = kitNew();
        tagGround(kit, OFF_THE_STREET);
        return kit;
      },
      parts = takeApart(ownKit, row.recipe, row.moves ?? {}, ownOf(row, random, options)),
      loaded = parts.find(({ joints }) => bearing(row, joints)),
      name = load === undefined ? usualLoad(row, random) : load;
    if (loaded && name) layLoad(loaded.into, random, name, bearing(row, loaded.joints));
    return parts;
  }
  return {
    propVehicle,
    movingVehicle,
    propCart: (kit, random, options) => propVehicle(kit, random, 'cart', options),
    propWagon: (kit, random, { covered = true, ...options } = {}) => propVehicle(kit, random, covered ? 'tiltWagon' : 'wagon', options),
  };
}
