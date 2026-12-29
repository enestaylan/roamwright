/**
 * Welds a sculpted figure's attribute arrays and optional over-clothes into the compact,
 * instanced crowd layout, of `CROWD_BONES` bones (position, byte normal/colour, palette slot, garment tag,
 * two joint indices, blend weight, and index). Pure typed-array arithmetic; worker-safe.
 *
 * ```js
 * const { parts } = buildBody({ garb: 'tunic', c1: CROWD_DYE, c2: CROWD_PANTS }, 3, 2); // each person's own two colours take the place of these
 * const packed = crowdArrays(parts);
 * ```
 *
 * @level part
 * @need a figure of my own packed small enough to stand in a crowd by the hundred, its clothes dyed for each
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import {
  ARM_BONES,
  ARM_L,
  ARM_R,
  BONES,
  CHEST,
  CLOAK,
  FOOT_L,
  FOOT_R,
  FORE_L,
  FORE_R,
  HAIR,
  HAND_L,
  HAND_R,
  HEAD,
  ITEM_L,
  ITEM_R,
  JAW,
  LEG_L,
  LEG_R,
  MOST_PAIRS,
  NECK,
  PELVIS,
  ROOT,
  SHIN_L,
  SHIN_R,
  STANDS_APART,
  STRING_DOWN,
  STRING_UP,
  TOE_L,
  TOE_R,
} from '../bodies/figure-bones.js';
import { HAIR_NEAR, HAIR_THIN, isHair } from './hair-tags.js';
import { TAG_STEPS } from '../bodies/garment-tags.js';
import { chestShare } from './figure-skin.js';

/** Number of bones written per crowd figure into the pose texture. */
export const CROWD_BONES = 18;

/** Bone slot repurposed as the crowd figure's upper chest (the named rig's jaw slot). */
export const CROWD_CHEST = JAW;

/** A person's bones by the names a skeleton has (geometry/bodies/skeleton.js), as numbers of a crowd's rig: its ankles are where a figure's own rig
 * has what the hands hold. @type {Readonly<Record<string, number>>} */
export const CROWD_BONE_OF = Object.freeze({
  root: ROOT,
  chest: CROWD_CHEST,
  head: HEAD,
  armL: ARM_L,
  foreL: FORE_L,
  handL: HAND_L,
  armR: ARM_R,
  foreR: FORE_R,
  handR: HAND_R,
  legL: LEG_L,
  shinL: SHIN_L,
  footL: ITEM_R,
  legR: LEG_R,
  shinR: SHIN_R,
  footR: ITEM_L,
});

/** Primary marker dye colour (magenta) replaced by each crowd member's tunic tint slot. */
export const CROWD_DYE = 0xef00ef;

/** Secondary marker dye colour (darker magenta) replaced by each crowd member's lower-garment tint. */
export const CROWD_PANTS = 0xa900a9;

/** Marker (pure green) of what takes a person's second colour (crowd-own.js): the furs, hides, cloaks and leg-wear beside the tunic. */
export const CROWD_SECOND = 0x00ef00;

/** The palette's slot of painted skin: the paint's own colour, and above the choices a point is hidden in (crowd-either.js) how much skin shows. */
export const PAINTED_SKIN = 5;
/** The bit from which that share of the skin's colour lies, of 255. */
export const PAINT_AT = 15;
const PAINT_SEEN = 0.02, // fainter paint is none
  HAIR_THIN_KEPT = Math.fround(HAIR_THIN); // where hair has run out its point is the skin's

// Brightness of brow vertices under the hair tint (0..255).
const BROW_SHADE = 150;

// Maps named-rig bones beyond the crowd's own onto the crowd bone that carries them:
// stowed gear to root, open fingers to hands, brows and mouth corners to head.
const CROWD_JOINT = {
  18: 14,
  19: 13,
  20: 0,
  21: 1,
  22: 1,
  23: 1,
  24: 1,
  27: 10,
  28: 2,
  29: 4,
  [PELVIS]: ROOT,
  [CHEST]: CROWD_CHEST,
  [HAIR]: CROWD_CHEST,
  [NECK]: HEAD, // (and as much the chest's: `followed`)
  [STRING_UP]: 13,
  [STRING_DOWN]: 13,
  [FOOT_L]: SHIN_L,
  [FOOT_R]: SHIN_R,
  [TOE_L]: SHIN_L,
  [TOE_R]: SHIN_R,
};

/**
 * The first bone of further arms (more-arms.js) in a crowd. The bones of one of its people are the first texels of a row of the pose texture, and
 * theirs, from this one on, are the first of the row after it but two (rendering/people/crowd-rows.js, `poseRowFor`): clear of the tints that end every row.
 */
export const CROWD_MORE = 20;
const CROWD_MOST = CROWD_MORE + 2 * MOST_PAIRS * ARM_BONES;

/**
 * The crowd's bone that carries what the named rig weights to another.
 * @param {number} bone Of the named rig (geometry/bodies/figure-bones.js), or of a further arm.
 * @param {boolean} [swings=false] Whether hanging hair goes by the bone a cloak would hang on, which the wind turns; else it lies on the chest.
 * @returns {number} Of the crowd's.
 */
export const crowdJoint = (bone, swings = false) =>
  bone < CROWD_BONES && bone !== JAW
    ? bone
    : bone >= BONES
      ? CROWD_MORE + bone - BONES
      : bone === JAW
        ? HEAD
        : swings && bone === HAIR
          ? CLOAK
          : (CROWD_JOINT[bone] ?? 1);

/**
 * Whether the hanging hair of a look's people swings in a crowd: not over a cloak, nor beside firewood, a child's carriage and the like, which have the
 * bone it would hang by.
 * @param {object} look
 * @param {*} [look.cloak] A cloak over what they wear.
 * @param {*} [look.hood] A hood.
 * @param {string} [look.garb] What they wear; `'fur'` hangs over the back.
 * @param {string[]} [look.gear] What they carry.
 * @param {Array<[string, ...*]>} [look.has] The things they hold, push or lead, each with its name first.
 * @param {object[][]} [look.either] Looks of which each person has one: of every group none may keep the hair still.
 * @param {{ cut: string }[]} [look.wears] Their garments.
 * @returns {boolean}
 */
export function hairSwings(look) {
  const { cloak, hood, garb, gear = [], has = [], either = [], wears = [] } = look;
  if (cloak || hood || garb === 'fur' || gear.includes('firewood') || wears.some(({ cut }) => CLOAKS.test(cut))) return false;
  if (has.some(([thing]) => STANDS_APART.includes(thing))) return false;
  return either.every(choices => choices.every(hairSwings));
}
const CLOAKS = /cloak|cape|mantle/;

// Whether a part's vertex is sewn as one already kept is.
function sameSewing({ aSewn, aCut }, k, sewn, cuts, o) {
  for (let s = 0; s < 4; s++) if (sewn[o + s] !== (aSewn?.[k + s] ?? 0) || cuts[o + s] !== (aCut?.[k + s] ?? 0)) return false;
  return true;
}

// The crowd's bones a point follows and their shares of 255, the largest first, into `out` as bone then share; how many there are. The
// trunk's share is told apart by height, as that of a part that follows the root alone is.
const _share = new Float64Array(CROWD_MOST);
function followed(skinIndex, skinWeight, k, chest, swings, out) {
  _share.fill(0);
  let whole = 0;
  for (let i = k; i < k + 4; i++) {
    const share = skinWeight[i];
    if (!share) continue;
    const joint = crowdJoint(skinIndex[i], swings);
    whole += share;
    if (skinIndex[i] === NECK) {
      // a crowd's bodies are without the neck's own bone, which goes half as far as the head
      _share[HEAD] += share / 2;
      _share[CROWD_CHEST] += share / 2;
    } else if (joint === ROOT) {
      _share[ROOT] += share * (1 - chest);
      _share[CROWD_CHEST] += share * chest;
    } else _share[joint] += share;
  }
  let n = 0;
  for (; n < 4; n++) {
    let best = 0;
    for (let i = 1; i < CROWD_MOST; i++) if (_share[i] > _share[best]) best = i;
    if (!(_share[best] > whole / 255)) break;
    out[n * 2] = best;
    out[n * 2 + 1] = (_share[best] * 255) / whole;
    _share[best] = 0;
  }
  return n;
}
const _followed = new Float64Array(8);

const WELD_MIX = 0x9e3779b1;
const _weld = new Float32Array(6);
const _weldBits = new Uint32Array(_weld.buffer);
const UINT16_LIMIT = 65535;

/**
 * Welds a figure body's geometry arrays and optional accessory arrays (as returned by `GB.parts`)
 * into a single indexed, palette-tagged, 2-bone-per-vertex (`supple`: up to 4) typed-array set for instanced crowd skinning.
 *
 * @param {object} body Primary figure part arrays (`position`, `normal`, `color`, `aTag`, `skinIndex`, `skinWeight`, optional `index`).
 * @param {object|null} [extras=null] Optional accessory part arrays in the same layout.
 * @param {object} [options]
 * @param {number[]} [options.paint] The linear colour of what is painted on the skin, as strongly as `body.aPaint` says.
 * @param {?{ colour: number[], from: number, to: number }} [options.hands] The linear colour of hands of another skin than the rest, and which points are theirs.
 * @param {?{ from: number, to: number }} [options.made] Which points are parts of its people's own (person-parts.js): the colours of these are no marker.
 * @param {number} [options.short=0] How short the hair is, 0 to 1 (hair-choice.js, `shortnessOf`): short locks are drawn on it, long ones on hair that falls.
 * @param {boolean} [options.swings=false] Whether hanging hair swings (`hairSwings`).
 * @param {boolean} [options.supple=false] Keeps the third and fourth bone of what follows more than two (a skirt between the thighs) as `aMore`:
 *   the bones, then their shares. Otherwise such a point follows its first bone and its second.
 * @returns {{
 *   position: Float32Array,
 *   normal: Int8Array,
 *   color: Uint8Array,
 *   aPalette: Float32Array,
 *   aTag: Int16Array,
 *   aJoints: Uint8Array,
 *   aWeight: Uint8Array,
 *   index: Uint16Array | Uint32Array,
 *   aSewn?: Int16Array,
 *   aCut?: Uint8Array,
 *   aMore?: Uint8Array,
 * }}
 */
export function crowdArrays(
  body,
  extras = null,
  { supple = false, paint = null, hands = null, made = null, short = 0, swings = false } = {},
) {
  const pos = [],
    normals = [],
    colors = [],
    palette = [],
    tags = [],
    joints = [],
    weights = [],
    index = [],
    sewing = [body, extras].some(part => part?.aSewn), // where the clothes are sewn (sewn-lines.js), if any part says so
    sewn = [],
    cuts = [],
    more = [], // the third and fourth bone of each point, and their shares
    cropped = Math.round(short * 255) * 2 ** PAINT_AT, // told where a painted skin says how much of it shows
    seen = new Map(), // hash of vertex attributes -> last kept vertex index with that hash
    sameHash = []; // linked list of earlier vertices sharing the same hash, or -1
  for (const part of [body, extras]) {
    if (!part) continue;
    const points = part.position,
      facing = part.normal,
      tones = part.color,
      tagOf = part.aTag,
      skinIndex = part.skinIndex,
      skinWeight = part.skinWeight,
      count = points.length / 3;
    const welded = part.index && new Uint32Array(count);
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        k = i * 4;
      const tag = tagOf ? tagOf[i] : 0,
        red = tones[j],
        green = tones[j + 1],
        blue = tones[j + 2],
        own = made && part === body && i >= made.from && i < made.to;
      // (skin that is nearly all marker is under a full beard or a hairline: hair's own colour)
      const marked =
        tag === 1 || tag === HAIR_THIN_KEPT
          ? blue > 4 && red * 4 < blue
            ? 3
            : 2
          : own
            ? 0
            : green === 0 && red > 4 && Math.abs(red - blue) < 2
              ? 1
              : red === 0 && green === 0 && blue > 4
                ? 3
                : red === 0 && blue === 0 && green > 4
                  ? 4
                  : 0;
      // The hair marker in the skin's grey reads as red and green equal (the grey is the same in both) and much more blue than
      // red (only the marker adds blue). A brow takes a little of the marker, and so does hair by its tag that carries some of
      // the grey (a lock's root, a thin beard's stubble): both are hair still, and take the hair's tint.
      const inGrey = blue > red * 1.45 && Math.abs(red - green) < 12,
        brow = part === body && !own && crowdJoint(skinIndex[k]) === HEAD && !marked && !tag && inGrey, // (what is carried or worn beside the body has none: dark steel or navy is no hair)
        strand = !marked && isHair(tag) && inGrey,
        bare = !marked && !strand && isHair(tag) && blue > red && Math.abs(red - green) < 12, // (a hair so thin that it is nearly all skin)
        slot = brow || strand ? 3 : bare ? 2 : marked,
        stained = hands && slot === 2 && part === body && i >= hands.from && i < hands.to,
        drawn = stained ? 1 : slot === 2 && paint && part.aPaint ? part.aPaint[i] / 255 : 0;
      const shade = slot === 2 ? 0.84 : slot === 1 || slot === 4 ? 0.86 : tag === 2 ? 1.24 : 1;
      // Skin that carries some of the marker (the shadow of a hairline, of a beard's edge) keeps the skin's own share of the
      // colour as its shade, its red: the marker has none of that, and its blue would dye the skin violet. Shading and a flush
      // keep a skin's blue at or below its red; paint on it (ash, woad, ochre) can be bluer, but no paint is as evenly red and green as the grey.
      const shadow = slot === 2 && blue > red && Math.abs(red - green) < 12,
        rgb =
          slot === 1
            ? Math.min(255, Math.round(red / shade))
            : brow
              ? BROW_SHADE
              : slot === 3
                ? blue
                : slot === 4
                  ? Math.min(255, Math.round(green / shade))
                  : shadow
                    ? Math.min(255, Math.round(red / shade))
                    : 0;
      let redByte = rgb || Math.min(255, Math.round(red / shade)),
        greenByte = rgb || Math.min(255, Math.round(green / shade)),
        blueByte = rgb || Math.min(255, Math.round(blue / shade)),
        dyed = slot;
      if (drawn > PAINT_SEEN) {
        // paint lies over whatever skin its wearer has: what shows of that is kept apart from the paint's own colour, both in the skin's shade
        const lit = (redByte + greenByte + blueByte) / 3 / 255;
        dyed = PAINTED_SKIN + Math.round(lit * (1 - drawn) * 255) * 2 ** PAINT_AT;
        [redByte, greenByte, blueByte] = (stained ? hands.colour : paint).map(v => Math.min(255, Math.round(v * drawn * lit * 255)));
      }
      if (cropped && isHair(tag) && dyed < PAINTED_SKIN) dyed += cropped;
      let first = crowdJoint(skinIndex[k], swings),
        second = crowdJoint(skinIndex[k + 1], swings),
        weight = skinWeight[k];
      // Parts weighted to root alone (far impostors, accessories) share trunk weights with the crowd chest by height.
      const chest = chestShare(points[j + 1]);
      if (chest > 0) {
        const rootFirst = skinIndex[k] === ROOT,
          rootSecond = skinIndex[k + 1] === ROOT;
        if (rootFirst && (rootSecond || weight === 255)) {
          first = chest < 1 ? ROOT : CROWD_CHEST;
          second = CROWD_CHEST;
          weight = chest < 1 ? Math.round(255 * (1 - chest)) : 255;
        } else if (chest > 0.5) {
          if (rootFirst) first = CROWD_CHEST;
          if (rootSecond) second = CROWD_CHEST;
        }
      }
      let third = 0; // the third and fourth bone and their shares, packed
      if ((supple && skinWeight[k + 2]) || skinIndex[k] === NECK || skinIndex[k + 1] === NECK) {
        const n = followed(skinIndex, skinWeight, k, chest, swings, _followed);
        first = _followed[0];
        second = n > 1 ? _followed[2] : first;
        weight = n > 1 ? Math.round(_followed[1]) : 255;
        if (n > 2) third = _followed[4] | (Math.round(_followed[5]) << 16);
        if (n > 3) third |= (_followed[6] << 8) | (Math.round(_followed[7]) << 24);
      }
      // Both boots pivot at the ankle; vertices just above the sole blend into the shin.
      if ((first === 7 || first === 9) && points[j + 1] < 0.12) {
        second = first === 7 ? 15 : 16;
        weight = Math.round(255 * sstep(0.065, 0.12, points[j + 1]));
      }
      if (weight === 255) second = first;
      else if (second === first) weight = 255;
      _weld[0] = points[j];
      _weld[1] = points[j + 1];
      _weld[2] = points[j + 2];
      _weld[3] = facing[j];
      _weld[4] = facing[j + 1];
      _weld[5] = facing[j + 2];
      // Clamp detailed hair strand tags to the base hair tag so crowd hair draws cleanly without strand steps.
      const steps = Math.round(Math.min(tag, HAIR_NEAR) * TAG_STEPS);
      let hash =
        (redByte | (greenByte << 8) | (blueByte << 16) | (slot << 24)) ^
        Math.imul((steps & 255) | (first << 8) | (second << 16) | (weight << 24), WELD_MIX);
      if (third) hash = Math.imul(hash ^ third, WELD_MIX);
      for (let f = 0; f < 6; f++) hash = Math.imul(hash ^ _weldBits[f], WELD_MIX) ^ (hash >>> 15);
      let v = seen.get(hash) ?? -1;
      while (v >= 0) {
        const held = v * 3;
        if (
          pos[held] === points[j] &&
          pos[held + 1] === points[j + 1] &&
          pos[held + 2] === points[j + 2] &&
          normals[held] === facing[j] &&
          normals[held + 1] === facing[j + 1] &&
          normals[held + 2] === facing[j + 2] &&
          colors[held] === redByte &&
          colors[held + 1] === greenByte &&
          colors[held + 2] === blueByte &&
          palette[v] === dyed &&
          tags[v] === steps &&
          joints[v * 2] === first &&
          joints[v * 2 + 1] === second &&
          weights[v] === weight &&
          more[v] === third &&
          (!sewing || sameSewing(part, k, sewn, cuts, v * 4))
        )
          break;
        v = sameHash[v];
      }
      if (v < 0) {
        v = pos.length / 3;
        sameHash.push(seen.get(hash) ?? -1);
        seen.set(hash, v);
        pos.push(points[j], points[j + 1], points[j + 2]);
        normals.push(facing[j], facing[j + 1], facing[j + 2]);
        colors.push(redByte, greenByte, blueByte);
        palette.push(dyed);
        tags.push(steps);
        joints.push(first, second);
        weights.push(weight);
        more.push(third);
        if (sewing)
          for (let s = 0; s < 4; s++) {
            sewn.push(part.aSewn?.[k + s] ?? 0);
            cuts.push(part.aCut?.[k + s] ?? 0);
          }
      }
      if (welded) welded[i] = v;
      else index.push(v);
    }
    if (welded) for (const vertex of part.index) index.push(welded[vertex]);
  }
  // A crowd is right-handed (motion/bodies/body-side.js says why the mirror): its points go across, and its triangles turn round to
  // face outward still. The poser writes its bones the same way (motion/crowds/crowd-pose.js).
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = -pos[i];
    normals[i] = -normals[i];
  }
  for (let i = 0; i < index.length; i += 3) {
    const second = index[i + 1];
    index[i + 1] = index[i + 2];
    index[i + 2] = second;
  }
  return {
    position: new Float32Array(pos),
    normal: new Int8Array(normals),
    color: new Uint8Array(colors),
    aPalette: new Float32Array(palette), // (whole to 24 bits; one kind of array for all, or the card would build a pipeline for each)
    aTag: new Int16Array(tags),
    aJoints: new Uint8Array(joints),
    aWeight: new Uint8Array(weights),
    index: index.some(i => i >= UINT16_LIMIT) ? new Uint32Array(index) : new Uint16Array(index),
    ...(sewing ? { aSewn: new Int16Array(sewn), aCut: new Uint8Array(cuts) } : {}),
    ...(more.some(v => v) ? { aMore: new Uint8Array(new Uint32Array(more).buffer) } : {}),
  };
}
