/**
 * A cart that sells in a street of today: a body on wheels with a counter, a case, a grill or a brazier with its flue, a roof of its own, goods
 * set out, a name on it. Its forms come from numbers alone (`geometry/towns/cart-forms.js`): a steel cart with a grill, a baker's red case on
 * spoked wheels, a roaster's barrow, a chest of ice cream, a wagon somebody stands in. It tells where who sells stands and who buys, where
 * smoke rises, and where a parasol goes. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';
 *
 * const faces = new CityFaces();
 * const { smoke } = buildStreetCart(faces, 'grill', { x: 4, z: -2, turn: 0.3 }); // steel, with cans and a flue
 * buildStreetCart(faces, 'rings', { x: 9, z: -2 }); // a red case full of rings of bread
 * buildStreetCart(faces, { base: 'barrow', paint: 0x2f5d3a, goods: [{ what: 'fruit', high: 3 }] }, { x: 14, z: -2 });
 * smoke.length; // 1: where to let it rise
 * ```
 *
 * @level whole
 * @need a food cart, a baker's or a fruit seller's barrow, an ice cream chest, a coffee wagon in a street
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { cartForm } from './cart-forms.js';
import { layGoods } from './cart-goods.js';
import { layBody, layCase, layGrill, layHandle, layRoof, layWagonWalls, layWheels, spanOf } from './cart-parts.js';
import { layWriting, textWidth } from './sign-letters.js';

const FLOOR = 0.24; // metres over the ground at which somebody stands in a wagon

function nameOn(faces, { name, roof, walls, long, deep, counter, trim, ink }) {
  if (!name) return;
  const over = roof?.over ?? 0.2,
    hangs = roof?.hangs > 0.15,
    wide = textWidth(name),
    high = Math.min(hangs ? roof.hangs * 0.5 : 0.16, ((hangs ? long + over * 2 : long) * 0.86) / wide),
    foot = hangs ? roof.high - roof.hangs * 0.68 : walls ? walls.high - 0.27 : counter - 0.28,
    out = deep / 2 + (hangs ? over + 0.004 : 0.014);
  if (hangs && roof.stripes) {
    // over stripes a name is read only on a strip of its own
    faces.use(SURFACE.cloth, C(roof.second), 0.2);
    faces.panel((-wide * high) / 2 - high * 0.6, foot - high * 0.32, (wide * high) / 2 + high * 0.6, foot + high * 1.32, out);
  }
  faces.use(SURFACE.paint, C(hangs ? ink : trim), 0.1);
  layWriting(faces, name, { u: (-wide * high) / 2, v: foot, high, out: out + (hangs ? 0.004 : 0), pen: 0.17 });
}

/**
 * Builds a cart.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {string | import('./cart-forms.js').CartForm} form One of `CART_FORMS`, a kind of the world's own, or a row.
 * @param {object} [at]
 * @param {number} [at.x=0] The middle of its foot, metres.
 * @param {number} [at.y=0]
 * @param {number} [at.z=0]
 * @param {number} [at.turn=0] Which way it looks at who buys, radians: 0 to the south (+z), a quarter turn to the east.
 * @param {number} [at.seed=1] Its chance.
 * @param {boolean} [at.plain=false] With fewer faces, for one never seen close by.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [at.list] The world's own kinds, where a page has more than one world.
 * @returns {{ seller: { at: number[], turn: number }, buyers: { at: number[], turn: number }[], smoke: number[][], shade: number[], light: number[] | null, size: number[] }} In the world: where
 *   who sells stands and who buys (`turn` as here), where smoke rises, where the pole of a parasol goes, where its lamp is, and how much ground
 *   it takes, `[along, across]`.
 */
export function buildStreetCart(faces, form, { x = 0, y = 0, z = 0, turn = 0, seed = 1, plain = false, list } = {}) {
  const cart = cartForm(form, list),
    { long, deep, counter, goods, walls, glass } = cart,
    random = mulberry32(seed * 7919 + 13),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  if (!(long > 0.3 && deep > 0.2 && counter > cart.clear))
    throw new RangeError('A cart wants a length, a depth and a counter over its wheels.');
  faces.place({ x, y, z, ax: cos, az: -sin, nx: sin, nz: cos }, { gap: 14, rise: 8 });
  faces.seed = Math.floor(random() * 255);
  layWheels(faces, cart, plain);
  layBody(faces, cart, plain);
  layHandle(faces, cart);
  const { shelves, top, behind } = layCase(faces, cart),
    grill = layGrill(faces, cart),
    free = { across: [0.04 - long / 2, long / 2 - 0.04], deep: [Math.max(0.05 - deep / 2, behind - 0.42), behind], up: counter },
    places = { case: shelves, top, grill: grill ? [grill.place] : [], counter: behind - 0.08 > free.deep[0] ? [free] : [] };
  for (const { on = 'counter', across = [0, 1], ...what } of goods) {
    if (!places[on]?.length) throw new RangeError(`A cart with goods on its "${on}" has none, or no room there: ${what.what}.`);
    for (const place of places[on]) {
      const [left, right] = place.across,
        span = spanOf(right - left, across).map(u => u + (left + right) / 2);
      layGoods(faces, { ...place, across: span, ...what, random, plain });
    }
  }
  layRoof(faces, cart);
  layWagonWalls(faces, cart);
  nameOn(faces, cart);
  const front = deep / 2 + 0.55;
  return {
    seller: { at: walls ? faces.point(long * 0.1, FLOOR, 0) : faces.point(long * 0.12, 0, -deep / 2 - 0.42), turn },
    buyers: [0.22, -0.18].map((share, i) => ({ at: faces.point(long * share, 0, front + i * 0.25), turn: turn + Math.PI })),
    smoke: grill ? [faces.point(...grill.smoke)] : [],
    shade: faces.point(0.12 - long / 2, counter, 0.12 - deep / 2),
    light: glass?.lit || walls ? faces.point(0, counter + 0.6, deep / 2) : null,
    size: [long + (cart.handle?.long ?? 0) + 0.1, deep + 0.2],
  };
}
