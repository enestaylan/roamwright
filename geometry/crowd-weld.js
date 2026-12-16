/**
 * Welds a sculpted figure's attribute arrays and optional over-clothes into the compact,
 * 17-bone instanced crowd layout (position, byte normal/colour, palette slot, garment tag,
 * two joint indices, blend weight, and index). Pure typed-array arithmetic; worker-safe.
 * @module
 */

import { sstep } from '../math/scalar.js';
import {
  CHEST,
  FOOT_L,
  FOOT_R,
  HAIR,
  HEAD,
  JAW,
  PELVIS,
  ROOT,
  SHANK,
  SHIN_L,
  SHIN_R,
  STRING_DOWN,
  STRING_UP,
  TOE_L,
  TOE_R,
} from '../motion/figure-bones.js';
import { HAIR_NEAR, isHair } from './hair-tags.js';
import { TAG_STEPS } from './garment-tags.js';
import { chestShare } from './figure-skin.js';

/** Number of bones written per crowd figure into the pose texture. */
export const CROWD_BONES = 17;

/** Bone slot repurposed as the crowd figure's upper chest (the named rig's jaw slot). */
export const CROWD_CHEST = JAW;

/** Primary marker dye colour (magenta) replaced by each crowd member's tunic tint slot. */
export const CROWD_DYE = 0xef00ef;

/** Secondary marker dye colour (darker magenta) replaced by each crowd member's lower-garment tint. */
export const CROWD_PANTS = 0xa900a9;

/** Default lower-leg length (metres) used for boot-ankle blending; matches figure bones. */
export const CROWD_ANKLE_SHANK = SHANK;

// Brightness of brow vertices under the hair tint (0..255).
const BROW_SHADE = 150;

// Maps named-rig bones beyond the 17 crowd bones onto the crowd bone that carries them:
// belt and stowed gear to root, open fingers to hands, brows and mouth corners to head.
const CROWD_JOINT = {
  17: 0,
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
  [STRING_UP]: 13,
  [STRING_DOWN]: 13,
  [FOOT_L]: SHIN_L,
  [FOOT_R]: SHIN_R,
  [TOE_L]: SHIN_L,
  [TOE_R]: SHIN_R,
};

const crowdJoint = bone => (bone === JAW ? HEAD : bone < CROWD_BONES ? bone : (CROWD_JOINT[bone] ?? 1));

const WELD_MIX = 0x9e3779b1;
const _weld = new Float32Array(6);
const _weldBits = new Uint32Array(_weld.buffer);
const UINT16_LIMIT = 65535;

/**
 * Welds a figure body's geometry arrays and optional accessory arrays (as returned by `GB.parts`)
 * into a single indexed, palette-tagged, 2-bone-per-vertex typed-array set for instanced crowd skinning.
 *
 * @param {object} body Primary figure part arrays (`position`, `normal`, `color`, `aTag`, `skinIndex`, `skinWeight`, optional `index`).
 * @param {object|null} [extras=null] Optional accessory part arrays in the same layout.
 * @returns {{
 *   position: Float32Array,
 *   normal: Int8Array,
 *   color: Uint8Array,
 *   aPalette: Uint8Array,
 *   aTag: Int8Array,
 *   aJoints: Uint8Array,
 *   aWeight: Uint8Array,
 *   index: Uint16Array | Uint32Array,
 * }}
 */
export function crowdArrays(body, extras = null) {
  const pos = [],
    normals = [],
    colors = [],
    palette = [],
    tags = [],
    joints = [],
    weights = [],
    index = [],
    seen = new Map(), // hash of vertex attributes -> last kept vertex index with that hash
    sameHash = []; // linked list of earlier vertices sharing the same hash, or -1
  for (const part of [body, extras]) {
    if (!part) continue;
    const p = part.position,
      n = part.normal,
      c = part.color,
      tagOf = part.aTag,
      skinIndex = part.skinIndex,
      skinWeight = part.skinWeight,
      count = p.length / 3;
    const welded = part.index && new Uint32Array(count);
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        k = i * 4;
      const tag = tagOf ? tagOf[i] : 0,
        r = c[j],
        green = c[j + 1],
        b = c[j + 2];
      const marked = tag === 1 ? 2 : green === 0 && r > 4 && Math.abs(r - b) < 2 ? 1 : r === 0 && green === 0 && b > 4 ? 3 : 0;
      // The hair marker in the skin's grey reads as red and green equal (the grey is the same in both) and much more blue than
      // red (only the marker adds blue). A brow takes a little of the marker, and so does hair by its tag that carries some of
      // the grey (a lock's root, a thin beard's stubble): both are hair still, and take the hair's tint.
      const inGrey = b > r * 1.45 && Math.abs(r - green) < 12,
        brow = !marked && !tag && inGrey,
        strand = !marked && isHair(tag) && inGrey,
        slot = brow || strand ? 3 : marked;
      const shade = slot === 2 ? 0.84 : slot === 1 ? 0.86 : tag === 2 ? 1.24 : 1;
      // Skin that carries some of the marker (the shadow of a hairline, of a beard's edge) keeps the skin's own share of the
      // colour as its shade, its red: the marker has none of that, and its blue would dye the skin violet. Shading and a flush
      // keep a skin's blue at or below its red.
      const shadow = slot === 2 && b > r,
        rgb =
          slot === 1
            ? Math.min(255, Math.round(r / shade))
            : brow
              ? BROW_SHADE
              : slot === 3
                ? b
                : shadow
                  ? Math.min(255, Math.round(r / shade))
                  : 0;
      const cr = rgb || Math.min(255, Math.round(r / shade)),
        cg = rgb || Math.min(255, Math.round(green / shade)),
        cb = rgb || Math.min(255, Math.round(b / shade));
      let first = crowdJoint(skinIndex[k]),
        second = crowdJoint(skinIndex[k + 1]),
        weight = skinWeight[k];
      // Parts weighted to root alone (far impostors, accessories) share trunk weights with the crowd chest by height.
      const chest = chestShare(p[j + 1]);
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
      // Both boots pivot at the ankle; vertices just above the sole blend into the shin.
      if ((first === 7 || first === 9) && p[j + 1] < 0.12) {
        second = first === 7 ? 15 : 16;
        weight = Math.round(255 * sstep(0.065, 0.12, p[j + 1]));
      }
      if (weight === 255) second = first;
      else if (second === first) weight = 255;
      _weld[0] = p[j];
      _weld[1] = p[j + 1];
      _weld[2] = p[j + 2];
      _weld[3] = n[j];
      _weld[4] = n[j + 1];
      _weld[5] = n[j + 2];
      // Clamp detailed hair strand tags to the base hair tag so crowd hair draws cleanly without strand steps.
      const steps = Math.round((tag >= HAIR_NEAR ? HAIR_NEAR : tag) * TAG_STEPS);
      let hash =
        (cr | (cg << 8) | (cb << 16) | (slot << 24)) ^ Math.imul((steps & 255) | (first << 8) | (second << 16) | (weight << 24), WELD_MIX);
      for (let f = 0; f < 6; f++) hash = Math.imul(hash ^ _weldBits[f], WELD_MIX) ^ (hash >>> 15);
      let v = seen.get(hash) ?? -1;
      while (v >= 0) {
        const o = v * 3;
        if (
          pos[o] === p[j] &&
          pos[o + 1] === p[j + 1] &&
          pos[o + 2] === p[j + 2] &&
          normals[o] === n[j] &&
          normals[o + 1] === n[j + 1] &&
          normals[o + 2] === n[j + 2] &&
          colors[o] === cr &&
          colors[o + 1] === cg &&
          colors[o + 2] === cb &&
          palette[v] === slot &&
          tags[v] === steps &&
          joints[v * 2] === first &&
          joints[v * 2 + 1] === second &&
          weights[v] === weight
        )
          break;
        v = sameHash[v];
      }
      if (v < 0) {
        v = pos.length / 3;
        sameHash.push(seen.get(hash) ?? -1);
        seen.set(hash, v);
        pos.push(p[j], p[j + 1], p[j + 2]);
        normals.push(n[j], n[j + 1], n[j + 2]);
        colors.push(cr, cg, cb);
        palette.push(slot);
        tags.push(steps);
        joints.push(first, second);
        weights.push(weight);
      }
      if (welded) welded[i] = v;
      else index.push(v);
    }
    if (welded) for (const vertex of part.index) index.push(welded[vertex]);
  }
  return {
    position: new Float32Array(pos),
    normal: new Int8Array(normals),
    color: new Uint8Array(colors),
    aPalette: new Uint8Array(palette),
    aTag: new Int8Array(tags),
    aJoints: new Uint8Array(joints),
    aWeight: new Uint8Array(weights),
    index: index.some(i => i >= UINT16_LIMIT) ? new Uint32Array(index) : new Uint16Array(index),
  };
}
