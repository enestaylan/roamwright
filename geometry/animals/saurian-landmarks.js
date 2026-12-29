/**
 * The skeleton of a saurian, a great reptile that goes on two legs: a big theropod as it is reconstructed, or a beast of a world's own that stands as one
 * does. A build is a row of plain numbers (saurian-builds.js has one of each stance); its lengths are in hip heights, so that a beast one long to the hip
 * is sculpted, shaded and weighted as every other creature is, feet at y = 0 and nose to +z.
 *
 * ```js
 * const bone = SAURIAN.head; // the number that a point's skin index names
 * const { head } = saurianJoints(THEROPOD); // and where that joint is, at rest
 * ```
 *
 * @level part
 * @need to fasten something of my own to a great reptile's head, tail or foot
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';

const MIDDLE = ['hips', 'spine', 'chest', 'ribs', 'neck', 'neck2', 'head', 'jaw', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'],
  LIMBS = ['arm', 'fore', 'hand', 'grip', 'thigh', 'shank', 'hock', 'foot', 'toes'],
  FINGERS = ['wing1', 'wing2', 'wing3', 'wing4'],
  SIDE = LIMBS.length + FINGERS.length;

/** The bones' names, in the order the skin counts them: the middle's, then all of the left side, then the right side's in the same order. */
const SAURIAN_BONES = [...MIDDLE, ...['L', 'R'].flatMap(side => [...LIMBS, ...FINGERS].map(name => name + side))];
/** Each bone's number in the skin's indices, by its name: `SAURIAN.footR`. */
const SAURIAN = Object.freeze(Object.fromEntries(SAURIAN_BONES.map((name, i) => [name, i])));

const PARENTS = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  ribs: 'spine',
  neck: 'chest',
  neck2: 'neck',
  head: 'neck2',
  jaw: 'head',
  tail1: 'hips',
  tail2: 'tail1',
  tail3: 'tail2',
  tail4: 'tail3',
  tail5: 'tail4',
  arm: 'chest',
  fore: 'arm',
  hand: 'fore',
  grip: 'hand',
  thigh: 'hips',
  shank: 'thigh',
  hock: 'shank',
  foot: 'hock',
  toes: 'foot',
  wing1: 'hand',
  wing2: 'hand',
  wing3: 'hand',
  wing4: 'hand',
};

/** The bone that answers another on the other side of the body: the same one, for a bone of the middle. */
const mirrorSaurian = bone => (bone < MIDDLE.length ? bone : bone < MIDDLE.length + SIDE ? bone + SIDE : bone - SIDE);

/**
 * @typedef {object} SaurianBuild A reptile on two legs as numbers, its lengths in hip heights unless said otherwise.
 * @property {number} hip Metres from the ground to its hip.
 * @property {Object<string, number[]>} joints Where each bone begins, as it is sculpted, standing: [up, along] for those of the middle, [across, up, along]
 *   for those of a limb. `poll` is where the skull hangs from.
 * @property {number[][]} trunk Stations from the tip of the tail to the root of the skull: [up, along, how far to the back, how far to the belly,
 *   half its width, how square above, how square below, the bone it follows].
 * @property {number[][]} [cage] The stations its ribs stand out to, where the trunk is no more than its spine: a skeleton.
 * @property {{ thigh: number, calf: number, ankle: number, arm: number, fore: number, wrist: number }} limbs Their radii where they are thickest.
 * @property {{ toe: number, thick: number, spread: number, claw: number, spur?: number }} foot
 * @property {{ fingers: number, long: number, thick: number, claw: number } | null} hand None: a forearm that ends in what a world hangs on it.
 * @property {import('./saurian-head.js').SaurianHead} head
 * @property {number} [gaunt] 0 in its prime, 1 nothing but dried hide on its bones.
 * @property {number} [slack] How loose its skin hangs: folds at the throat, the belly and the joints.
 * @property {{ from: number, to: number, high: number, count: number, skull?: number }} [ridge] The blades along its back.
 * @property {object} [wing] Wings of skin on its forelimbs (saurian-wing.js).
 * @property {object} hide Its colours and its scales (saurian-hide.js).
 */

/**
 * Where everything of a build is as it is sculpted, standing: the feet at y = 0, the nose to +z, the right side to +x.
 *
 * @param {SaurianBuild} build The reptile as numbers. A hand or a foot without a `grip` or `toes` of its own has them where it begins; the bones of a wing are
 *   left out where there is no wing.
 * @returns {Object<string, number[]>} Each bone's beginning [x, y, z] in hip heights, by its name in `SAURIAN_BONES`.
 */
function saurianLandmarks(build) {
  const at = {};
  for (const name of MIDDLE) {
    const place = build.joints[name];
    if (place) at[name] = [0, ...place];
  }
  at.head = [0, ...build.joints.poll];
  at.ribs ??= at.chest.map((v, i) => (v + at.spine[i]) / 2);
  at.jaw = [0, ...jawHinge(build)];
  for (const name of [...LIMBS, ...FINGERS]) {
    const place = build.joints[name] ?? (name === 'grip' ? build.joints.hand : name === 'toes' ? build.joints.foot : null);
    if (!place && !build.wing) continue;
    const [x, y, z] = place ?? build.joints.hand;
    at[name + 'R'] = [x, y, z];
    at[name + 'L'] = [-x, y, z];
  }
  return at;
}

/** The jaw's hinge [up, along], from the head's own table. */
function jawHinge({ joints: { poll }, head }) {
  const [, up, along] = head.hinge,
    cos = Math.cos(head.slope),
    sin = Math.sin(head.slope);
  return [poll[0] + (up * cos - along * sin) * head.long, poll[1] + (up * sin + along * cos) * head.long];
}

/**
 * A build's skeleton for `createJointedFigure`.
 *
 * @param {SaurianBuild} build The reptile as numbers.
 * @returns {Object<string, [number[], string | null]>} Every name of `SAURIAN_BONES` in its order: where the bone begins, [x, y, z] in metres in the body's own
 *   frame, and the name of the bone it hangs from (null for the hips). A bone the build has no use for lies on the one it hangs from.
 */
function saurianJoints(build) {
  const at = saurianLandmarks(build),
    rest = at.hips,
    out = {};
  for (const name of SAURIAN_BONES) {
    const side = MIDDLE.includes(name) ? '' : name.slice(-1),
      stem = side ? name.slice(0, -1) : name,
      parent = PARENTS[stem],
      from = parent && (MIDDLE.includes(parent) ? parent : parent + side);
    // a bone a build has no use for lies on the one it hangs from
    out[name] = [(at[name] ?? at[from] ?? rest).map(v => v * build.hip), from];
  }
  return out;
}

/**
 * The trunk's section at a place along the body, drawn between the two stations either side of it. Before the first station and after the last it is
 * that station's own.
 *
 * @param {number[][]} rows Stations from the tail to the skull, as `SaurianBuild.trunk` or `cage` has them.
 * @param {number} z How far along the body, in hip heights, the nose to +z.
 * @returns {{ row: number[], back: [number, number] }} `row`: [up, along, how far to the back, how far to the belly, half the width] in hip heights.
 *   `back`: the unit way out of the back there, [up, along], square to the line of the trunk.
 */
function sectionAt(rows, z) {
  let i = 1;
  while (i < rows.length - 1 && rows[i][1] < z) i++;
  const [a, b] = [rows[i - 1], rows[i]],
    t = clamp((z - a[1]) / (b[1] - a[1] || 1), 0, 1),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { row: a.slice(0, 5).map((v, c) => lerp(v, b[c], t)), back: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] };
}

export { SAURIAN, SAURIAN_BONES, mirrorSaurian, saurianJoints, saurianLandmarks, sectionAt };
