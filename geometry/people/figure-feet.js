/**
 * The bare feet of a body: the foot everybody has (foot-part.js) at the end of each bare leg, in the form of that leg's end and as finely as the
 * body is built.
 * @level part
 * @module
 */
import { Matrix4 } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { foot } from './foot-part.js';
import { ankleHeight, footColour, placedFoot } from './foot-place.js';
import { yearsOf } from './hand-part.js';
import { nailColour } from './limb-colour.js';
import { endAt, farOut, outAt, ovalEnd } from './limb-end.js';
import { hemWay } from './outfit.js';
import { PLAIN_SKIN_TAG } from './skin-pattern-tags.js';

/** Where the ground is that a figure's feet stand on, in its own frame. */
const STANDS = -0.004;
/** A middling leg's end at its ankle: half its breadth and its depth, and how far beside and before the leg's line its middle is. */
const ANKLE = [0.0322, 0.0385, 0.0015, -0.005];
/** How far down inside its foot a leg goes on, and how much slimmer it is there, metres. */
const IN = { over: 0.008, deep: 0.0014 };
const WOMAN = 0.95, // a woman's foot beside a man's, on a figure the skeleton makes smaller by itself
  STOUTER = 0.4, // how much of a leg's girth its foot has
  SLIMS = [0.27, 0.15], // between which heights a sculpted leg, which spreads toward the foot it was sculpted with, comes to the ankle's own form
  LIT = [0.05, 0.02], // between which heights over the ankle its light becomes that of the foot's own end
  BETWEEN = 3, // the level of detail between near and far
  // how far under a hem and over it a foot begins to be drawn in and is, and how slim it is there, near by and in few triangles, whose sides run straight
  // from the heel to under the cloth: its heel's cord stands further back than the leg that was cut on
  UNDER_HEM = { near: [0.012, 0.002, 0.74], far: [0.035, -0.004, 0.55] };

const sizeOf = fig => (fig.fem ? WOMAN : 1),
  // how finely its feet are made
  detailOf = ({ lod, L: look }) => (lod ? (lod === BETWEEN ? 1 : 2) : look.ofCrowd ? 1 : 0);

/**
 * How high a figure's ankles are, where its legs give way to its bare feet.
 *
 * @param {object} fig The figure being built.
 * @param {number} girth How stout its legs are, times a middling one's.
 */
const ankleOf = (fig, girth) => STANDS + ankleHeight(sizeOf(fig), 1 + STOUTER * (girth - 1));

/**
 * Puts a bare foot at the end of a leg of a body of the plain kind, in the body's own skin.
 *
 * @param {object} fig The figure being built, `L` its look.
 * @param {object} leg
 * @param {number} leg.x Where the middle of its end is.
 * @param {number} leg.z
 * @param {number} leg.wide How broad it is there.
 * @param {number} leg.deep How deep.
 * @param {number} leg.girth How stout, times a middling one's.
 */
function buildFoot(fig, { x, z, wide, deep, girth }) {
  const { body, L: look } = fig,
    broad = 1 + STOUTER * (girth - 1),
    was = body.tv;
  body.tv = PLAIN_SKIN_TAG; // drawn as skin, not as cloth
  foot(body, {
    at: new Matrix4().makeTranslation(x, ankleOf(fig, girth), z),
    bone: x < 0 ? SHIN_L : SHIN_R, // (the foot's and the toes' shares of it are given them once the body is built: figure-skin.js)
    detail: detailOf(fig),
    fits: { wide, deep },
    size: sizeOf(fig),
    build: broad * broad,
    side: x < 0 ? 'right' : 'left',
    skin: fig.skin,
    age: yearsOf(fig.age, look.child),
  });
  body.tv = was;
}

// How slim what is under a hem is drawn at a place beside the middle of a leg.
function slimAt(hems, far, side, across, y, along) {
  const edge = hems[side < 0 ? 0 : 1][hemWay(across * Math.sign(side), along)],
    [from, to, slim] = UNDER_HEM[far ? 'far' : 'near'];
  return lerp(1, slim, sstep(edge - from, edge + to, y));
}

// The end a sculpted leg comes to on its foot: its form, and where a place lies from its middle.
function legEnd(build) {
  const [wide, deep, beside, before] = ANKLE.map(v => v * build.leg);
  return {
    ankle: ankleOf(build, build.leg),
    round: ovalEnd(wide, deep),
    from: (x, z) => [x - Math.sign(x) * (build.lx + beside), z - before],
  };
}

/**
 * Gives the legs of a body with skin of its own the form its feet take over from, in place.
 *
 * @param {Float64Array} at The points of its skin, in the pose the skeleton binds.
 * @param {object} build body-build.js's.
 * @param {Float64Array[]} hems How low its clothes hang round each ankle (outfit.js): under them it is drawn in.
 * @param {boolean} far Whether it is in few triangles.
 */
function endLegs(at, build, hems, far) {
  const { ankle, round, from } = legEnd(build);
  for (let i = 0; i < at.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]];
    if (y >= SLIMS[0]) continue;
    const [across, along] = from(x, z),
      far = Math.hypot(across, along) || 1,
      within = IN.deep * sstep(ankle, ankle - IN.over, y),
      grown = lerp(1, (farOut(round, across, along) - within) / far, sstep(...SLIMS, y)) * slimAt(hems, far, x, across, y, along) - 1;
    at[i] += across * grown;
    at[i + 2] += along * grown;
  }
}

/**
 * Lets the ends of those legs take their light as the feet do that go on from them, in place: not as skin that turns in under itself.
 *
 * @param {Float64Array} normal Which way each point faces.
 * @param {Float64Array} at The points, as `endLegs` leaves them.
 * @param {object} build body-build.js's.
 */
function lightLegs(normal, at, build) {
  const { ankle, round, from } = legEnd(build);
  for (let i = 0; i < at.length; i += 3) {
    const share = sstep(ankle + LIT[0], ankle + LIT[1], at[i + 1]);
    if (!share) continue;
    const [across, along] = outAt(round, ...from(at[i], at[i + 2]));
    normal.set(unit([across, 0, along].map((v, k) => lerp(normal[i + k], v, share))), i);
  }
}

/**
 * The bare feet of a body with skin of its own (person-flesh.js).
 *
 * @param {object} skin Its bare skin, down to `IN.over` under its ankles.
 * @param {object} o
 * @param {object} o.fig The figure being built.
 * @param {number} o.girth How stout its legs are, times a middling one's.
 * @param {number} o.lx How far beside its middle they stand.
 * @param {number[]} o.tone Its skin's colour where its limbs' is told.
 * @param {Float64Array[]} o.hems How low its clothes hang round each ankle (outfit.js).
 * @returns {object[]} Each foot, `placedFoot`'s: its points in the figure's frame, with `bone`, the shin it hangs from; `share`, what each point has of
 *   the colour the leg's skin would have there, three numbers each; and `nail`, its nails' colour.
 */
function fleshFeet(skin, { fig, girth, lx, tone, hems }) {
  const ankle = ankleOf(fig, girth),
    [wide, deep, beside, before] = ANKLE.map(v => v * girth),
    out = [];
  for (const side of [-1, 1]) {
    // (farther off none of it is drawn under a trouser's hem)
    const end = endAt(skin, ankle, side) ?? { x: side * (lx + beside), z: before, round: ovalEnd(wide, deep) };
    const made = placedFoot({
      toes: 5,
      detail: detailOf(fig),
      way: -side,
      size: sizeOf(fig),
      broad: 1 + STOUTER * (girth - 1),
      round: end.round,
    });
    for (const { at } of [made, ...made.nails])
      for (let i = 0; i < at.length; i += 3) {
        const slim = slimAt(hems, detailOf(fig) > 1, side, at[i], at[i + 1] + ankle, at[i + 2]);
        at[i] = at[i] * slim + end.x;
        at[i + 1] += ankle;
        at[i + 2] = at[i + 2] * slim + end.z;
      }
    const colour = [0, 0, 0],
      share = new Float32Array(made.at.length);
    for (let i = 0; i < made.at.length / 3; i++)
      share.set(
        footColour(tone, made, i, colour).map((v, k) => v / (tone[k] || 1)),
        i * 3,
      );
    out.push({ ...made, bone: side < 0 ? SHIN_L : SHIN_R, share, nail: nailColour(tone) });
  }
  return out;
}

export { ANKLE, IN, ankleOf, buildFoot, endLegs, fleshFeet, lightLegs };
