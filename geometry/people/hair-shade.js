/**
 * How dark the skin is under hair: where it stands on a head by its look, for whatever paints that skin.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { stubbled } from './facial-hair.js';
import { beardOf, cutOf, moustacheOf } from './hair-choice.js';
import { beard, scalp } from './hair-cuts.js';
import { insideOf, toEar } from './whole-hair.js';

const LIP_ALONE = { cheek: 0, lip: 1, chin: 0 },
  UNDER = 20, // over how many millimetres the skin goes dark under hair that is one body
  CLOSE_SHADE = 0.34, // and under a body of hair, which goes over into that shade
  CLIPPED_SHADE = 0.16; // how much of the shade of its hair the skin has where a clipper went closest
// Combed over its own hairline, hair shades the skin there nearly as much as where it stands thickest: no bare patch shows
// between the first locks.
const closed = thick => Math.max(thick, 0.88 * sstep(0.02, 0.4, thick));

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
  // a closed body has an edge of its own: the skin is dark well inside it only
  const under = cut && (look.whole ? insideOf(cut, UNDER) : (x, y, z) => scalp(x, y, z, cut)),
    shaded = cut?.bald ? thick => thick * thick : look.whole ? thick => thick ** 3 : closed; // round a bare crown the hair falls away from its edge, and hides none of it
  return (x, y, z) =>
    Math.max(
      shaven && shaven * beard(x, y, z, {}),
      cut ? shaded(under(x, y, z)) * (cut.faded ? lerp(look.whole ? CLOSE_SHADE : CLIPPED_SHADE, 1, Math.sqrt(cut.faded(x, y, z))) : 1) : 0,
      kind ? beard(x, y, z, kind.parts) * 0.75 * stubbled(kind, x, y, z) * (look.whole ? toEar(y, z) : 1) : 0,
      lip ? beard(x, y, z, LIP_ALONE) * 0.75 : 0,
    );
}

export { rootsOf };
