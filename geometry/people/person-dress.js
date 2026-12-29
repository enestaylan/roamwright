/**
 * Someone dressed as a figure's builder asks for it (figure-body.js): their own build (body-build.js), what their look says they wear, put on
 * (dressing.js), and what that leaves bare of them; with the measures of the dressed body, which what is carried is hung on by (figure-gear.js).
 *
 * @level whole
 * @module
 */
import { armShare, createBuild } from './body-build.js';
import { SHOULDERS } from '../bodies/figure-bones.js';
import { apartFromSkin } from './cloth-colour.js';
import { clothesOf } from './clothes-of.js';
import { musclesOf } from './body-muscles.js';
import { proportionsOf } from './body-proportions.js';
import { handSizeOf } from './figure-limbs.js';
import { TO_GROUND, dress } from './dressing.js';
import { headSizeOf } from './head-traits.js';
import { neckNumbers } from './neck-form.js';
import { drawnCloth } from './garment-finish.js';
import { garmentOf } from './garment-kinds.js';
import { createWearer } from './garment-sew.js';
import { dressedNear, outfitOf } from './outfit.js';

const HANDS = { low: 0.68, high: 0.86, half: 0.07, room: 0.03, down: 0.68, furthest: 0.3, inward: 0.1 }, // where the hands hang, by how much they clear what is worn, and how far a hand's near side is in from the arm's line
  BESIDE_SCABBARD = 0.5, // how much of a hip scabbard's swing the skirts under it take,
  UNDER_CLOAK = 0.25, //   and how much of it those a cloak lies over, which holds them in
  COVERS_SKIN = new Set(['hose', 'kilt', 'tunic', 'shirt', 'robe', 'jack', 'coat', 'vest', 'cloak', 'cape']); // what would pass for a bare body

/**
 * The build a look gives someone, whose neck is as broad as their `face` has it.
 *
 * @param {object} look The look.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 */
const buildOf = (look, fem, face = {}) => {
  const proportions = proportionsOf(look);
  return createBuild({
    w: look.w || 1,
    fem: fem ? 1 : 0,
    belly: look.belly || 0,
    waist: look.waist || 0,
    gaunt: look.gaunt || 0,
    // (a head's size tells on it where that is large for the rest: a child's, or one whose size the look names)
    neck: neckNumbers({ ...look, proportions }, fem ? 1 : 0, face.traits, look.child || proportions?.heads ? headSizeOf(look, true) : 1),
    proportions,
    ...musclesOf({ ...look, proportions }, fem),
  });
};

// How far down each arm, the left one's first, a sleeve hangs, metres from the shoulder; 0 of a bare one.
function cuffsOf(pieces, fem) {
  const ends = [0, 0];
  for (const { made, goes } of pieces) {
    if (goes === 'cloak') continue;
    for (let i = 0; i < made.at.length; i += 3) {
      const side = made.base[i] < 0 ? 0 : 1;
      if (armShare(made.base[i], made.base[i + 1], fem) > 0.5) ends[side] = Math.max(ends[side], SHOULDERS - made.at[i + 1]);
    }
  }
  return ends;
}

// How far out the arms hang to bring the hands down beside what stands out at the hips, hands `large` times a common one's.
function clearOf(pieces, { sx, fem }, large) {
  const room = HANDS.room + HANDS.inward * Math.max(0, large - 1);
  let wide = 0;
  for (const { made, goes } of pieces) {
    if (goes === 'cloak') continue;
    for (let i = 0; i < made.at.length; i += 3) {
      const [x, y, z] = made.at.subarray(i, i + 3);
      if (y > HANDS.low && y < HANDS.high && Math.abs(z) < HANDS.half && armShare(made.base[i], made.base[i + 1], fem) === 0)
        wide = Math.max(wide, Math.abs(x));
    }
  }
  return Math.asin(Math.min(HANDS.furthest, Math.max(0, wide + room - sx) / HANDS.down));
}

/**
 * Dresses someone. Where the look says `clothedAt`, the clothes are drawn by another body, of that level of detail, and this one (a near
 * head with its throat) is only cut and drawn in by them.
 * @param {object} fig - The figure being built, with its `body`, look `L`, `seed`, `lod` and its builder's `kit`.
 * @param {object} build - buildOf's.
 * @returns {{ wearer: object, outfit: object, covered: Uint8Array, beneath: Uint8Array, trunk: object, gloves: ?number[], bareLegs: boolean, shod: boolean, barefoot: boolean, cuffs: number[], clear: number }}
 *   `outfit`: outfit.js's; `covered`: which points of their body the clothes hide, and `beneath`: which they lie over at all; `shod`: whether shoes hide their feet, and `barefoot`: whether nothing does; `cuffs`: how far down each arm (metres; the left one's first) a sleeve hangs; `clear`: how far out (radians) an arm hangs for its hand to pass beside the skirts and not through.
 */
function dressPerson(fig, build) {
  const { L: look, body, lod, seed } = fig,
    { kinds } = fig.kit,
    far = !dressedNear(lod),
    clothes = clothesOf(look, look.dressSeed ?? look.faceSeed ?? seed, kinds).map(worn =>
      look.dyed
        ? { ...worn, worn: 0 } // the road's dust would hide the marker a crowd dyes by, and is laid on with the dye (rendering/people/crowd-own-shader.js)
        : COVERS_SKIN.has(worn.cut) && look.skin !== undefined
          ? { ...worn, colour: apartFromSkin(worn.colour, look.skin) }
          : worn,
    ),
    drawn = look.clothedAt === undefined ? clothes : [],
    rows = clothes.map(({ cut }) => garmentOf(cut, kinds)),
    trails = rows.some(({ goes }) => goes === 'cloak') ? UNDER_CLOAK : fig.tool?.hold.stow === 'hip' ? BESIDE_SCABBARD : 1,
    outfit = outfitOf(clothes, build.fem, look.clothedAt ?? lod, trails, kinds),
    { covered, beneath } = outfit,
    wearer = createWearer(build),
    { pieces, trunk, lowest, gloves } = dress(body, { build, wearer, clothes, drawn, outfit, trails, far, seed, kinds });
  // skirts to the ground hide what is bare under them, and shorts do not
  const booted = rows.some(({ booted: up, shod }) => up || shod),
    bareLegs = lowest > TO_GROUND && !(booted && rows.some(({ legged }, i) => legged && !(clothes[i].hem > TO_GROUND)));
  return {
    wearer,
    outfit,
    // what lies on the arms, for whatever goes round them (worn-bands.js)
    sleeves: look.armBands
      ? pieces
          .filter(({ goes, finish }) => goes !== 'cloak' && finish.kept.length)
          .map(({ made, finish }) => drawnCloth(made, build, finish))
      : [],
    covered,
    beneath,
    trunk,
    gloves,
    bareLegs,
    shod: rows.some(({ shod }) => shod),
    barefoot: bareLegs && !booted,
    cuffs: cuffsOf(pieces, build.fem),
    clear: clearOf(pieces, build, handSizeOf(fig.L)),
  };
}

export { buildOf, dressPerson };
