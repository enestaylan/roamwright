/**
 * How dark the skin is under hair: where it stands on a head by its look, for whatever paints that skin.
 *
 * ```js
 * const thickness = rootsOf({ hair: 0x2a1c14 });
 * ```
 *
 * @level part
 * @need skin that is darker where hair grows out of it
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { stubbled } from './facial-hair.js';
import { beardOf, cutOf, moustacheOf } from './hair-choice.js';
import { beard, scalp } from './hair-cuts.js';

const LIP_ALONE = { cheek: 0, lip: 1, chin: 0 },
  FEATHERED = [0.12, 1], // how thick hair with a feathered line stands where the skin under it begins to darken, and where it is darkest
  // round what places its shade is taken, up and forward (millimetres): before and behind an ear the hair ends all at once
  ROUND = [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]], // prettier-ignore
  CLIPPED_SHADE = 0.1; // how much of the shade of its hair the skin has where a clipper went closest
// Combed over its own hairline, hair shades the skin there nearly as much as where it stands thickest: no bare patch shows
// between the first locks.
// (under a front line cut `square`, only from where its locks stand: the skin before them would be smudged)
const closed = (thick, square = 0) => Math.max(thick * (1 - square), 0.88 * sstep(lerp(0.02, 0.62, square), lerp(0.4, 1, square), thick));

/**
 * How thick hair stands at a place of a head with this look, which its skin is darkened by.
 *
 * @param {import('./person-hair.js').HairLook} look
 * @returns {(x: number, y: number, z: number) => number} The thickness at a place, 0 to 1.
 */
function rootsOf(look) {
  const cut = cutOf(look),
    kind = beardOf(look),
    lip = moustacheOf(look);
  const shaven = kind ? 0 : (look.shaven ?? 0) * 0.34; // the shadow of a beard shaved off
  if (!cut && !kind && !lip && !shaven) return () => 0;
  const shaded = cut?.bald
    ? thick => thick * thick
    : cut?.feathered
      ? thick => sstep(...FEATHERED, thick)
      : thick => closed(thick, look.hairline?.square); // round a bare crown the hair falls away from its edge, and hides none of it
  const thickness = cut?.feathered
    ? (x, y, z) => ROUND.reduce((sum, [up, on]) => sum + scalp(x, y + up, z + on, cut), 0) / ROUND.length
    : (x, y, z) => scalp(x, y, z, cut);
  return (x, y, z) =>
    Math.max(
      shaven && shaven * beard(x, y, z, {}),
      cut ? shaded(thickness(x, y, z)) * (cut.faded ? lerp(CLIPPED_SHADE, 1, cut.faded(x, y, z) ** 0.45) : 1) : 0,
      kind ? beard(x, y, z, kind.parts) * 0.75 * stubbled(kind, x, y, z) : 0,
      lip ? beard(x, y, z, LIP_ALONE) * 0.75 : 0,
    );
}

export { rootsOf };
