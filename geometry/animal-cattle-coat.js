import { lerp, sstep } from '../math/scalar.js';

// ════════════════════════════════════════════════════════════════════════
//  The coats of the beasts of animal-cattle-body.js: a cow's short coat, near white so that an instance's colour gives the breed,
//  and a sheep's fleece over a bare face and shanks. A build of a world's own may bring its own coat and long hair instead (see
//  CATTLE_BUILDS). Positions are in withers heights, the body's own (x its side, y up, z its nose).
// ════════════════════════════════════════════════════════════════════════
/** The colour of a cow's short coat, linear [r, g, b]: near white, for an instance's colour to tint. */
const COAT = [0.86, 0.84, 0.8],
  WOOL = [0.93, 0.9, 0.83],
  FLEECE = 0.62; // the tag of wool: matte, with little of the cloth's grain
/** The surface tag of a short coat: a little sheen (as a figure material reads its tags). */
const SHORT = 0.42;
/** The surface tag of hoof and horn. */
const HARD = 1.25;

/**
 * The coat's colour and tag at a point of the body, for a build: paler under the belly, the lower legs a little dusty; a sheep's
 * fleece above its wool line and its shanks bare below. bare: the same for a point of the head, which is bare all over. Both take
 * what a tube's coat takes (animal-skin.js): (col, x, y, z, nx, ny), filling col with [r, g, b, tag].
 * @param {object} p The build (CATTLE_BUILDS).
 * @param {(x: number, y: number, seed: number) => number} vnoise Value noise for the fleece's mottling (math/noise.js).
 */
function hideOf(p, vnoise) {
  const skin = p.wool ? p.bare : COAT,
    paint = (col, x, y, z, ny, bare) => {
      const wool = p.wool && !bare ? sstep(p.woolLine - 0.03, p.woolLine + 0.03, y) : 0,
        under = 0.06 * sstep(-0.3, -0.9, ny) * (1 - wool),
        dust = 0.14 * sstep(0.3, 0.08, y),
        grain = 0.95 + 0.08 * (Math.sin(x * 170 + y * 293 + z * 131) * 0.5 + 0.5),
        // wool is mottled where its staples part and the dirt of the field has got into it
        staple = wool * (0.16 * (vnoise(x * 47 + z * 13, y * 47, 379) - 0.5) - 0.1 * sstep(0.55, 0.35, y));
      for (let i = 0; i < 3; i++) col[i] = lerp(skin[i], WOOL[i] * (0.9 + 0.1 * ny), wool) * (1 + under - dust + staple) * grain;
      col[3] = lerp(SHORT, FLEECE, wool);
    };
  return {
    hide: (col, x, y, z, nx, ny) => paint(col, x, y, z, ny, false),
    bare: (col, x, y, z, nx, ny) => paint(col, x, y, z, ny, true),
  };
}

export { COAT, HARD, SHORT, hideOf };
