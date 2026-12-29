/**
 * The skeleton of a limbed beast: one trunk with as many jointed limbs as its build says, in pairs or single in the middle, on the ground or hanging.
 * A cat of four legs is one, and so is an animal of six hands, one that goes on three legs, or a heavy one that walks upright with its arms free.
 * Lengths are in hip heights, feet at y = 0 and nose to +z, as every other creature is sculpted. The bones of the middle are the saurian's, in the same
 * order, so that its skull, eyes, fangs and ridge serve both.
 *
 * ```js
 * const names = limbedBones(PROWLER); // of its trunk, its head and every limb
 * const places = limbedLandmarks(PROWLER); // where each begins
 * ```
 *
 * @level part
 * @need the bones of a beast with as many legs or arms as I like
 * @module
 */
import { SAURIAN_BONES } from './saurian-landmarks.js';
import { wingArm, wingFingers } from './limbed-wing.js';

/** What a long neck has between its two bones, in order: none, or as many as the build gives a place to. */
const NAPES = ['nape1', 'nape2', 'nape3', 'nape4'];
const MIDDLE = SAURIAN_BONES.slice(0, 13),
  /** The bones of a limb from the body out: the upper length, the lower, the wrist's, the palm, and the digits together. */
  LINKS = ['Upper', 'Lower', 'Wrist', 'Palm', 'Digits'],
  PARENTS = {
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
  };

/**
 * @typedef {object} LimbedDigits The fingers or toes at a limb's end.
 * @property {number} count How many. @property {number} long The longest. @property {number} thick Its radius. @property {number} spread How far the
 *   outermost are turned out, radians.
 * @property {number} [claw] How long the claws are; none if not given. @property {number} [arch] How high the middle joints stand up (0.5 of `thick`).
 * @property {number} [thumb] How far round a first digit is set, radians: none if not given. @property {number} [heel] A digit that points back, as a
 *   share of `long`.
 * @property {number[]} [way] The unit way they go, ahead if not given. @property {number[]} [up] The unit way out of the back of the hand, up if not given.
 *
 * @typedef {object} LimbedLimb
 * @property {string} name What its bones are named by. @property {'hips' | 'spine' | 'chest'} on The bone of the trunk it hangs from.
 * @property {number[][]} at Its joints [x, y, z]: the root, the elbow or knee, the wrist or hock, and the root of the digits.
 * @property {number[]} flesh Radii: at the root, half way along the upper length, below the elbow, and at the wrist.
 * @property {number[][]} [blade] Where its flesh is rooted in the trunk, one or more [x, y, z, radius].
 * @property {boolean} [single] One in the middle and not a pair: its joints lie at x = 0.
 * @property {boolean} [hangs] It does not bear the beast: an arm. @property {LimbedDigits} [digits]
 * @property {number} [phase] When in a walk it is set down, 0 to 1, that of the left one; the right follows by half a stride.
 * @property {number} [run] The same in a gallop, where the right one follows by `lag` (0.12).
 * @property {number} [lag]
 *
 * @typedef {object} LimbedBuild A beast as numbers.
 * @property {number} hip Metres from the ground to its hip at size 1.
 * @property {Object<string, number[]>} joints [up, along] of the middle's bones; `poll` is where the skull hangs from. The tail's may be left out. A long
 *   neck has up to four more bones, `nape1` to `nape4`, from `neck` on to `neck2`.
 * @property {number[][]} trunk Stations from the tail to the skull, as a saurian's (saurian-landmarks.js); along must rise from one to the next.
 * @property {LimbedLimb[]} limbs
 * @property {import('./limbed-wing.js').LimbedWing[]} [wings] Pairs of wings beside its limbs, the foremost first.
 * @property {{ points?: number[][], plate?: number[][], bone: string | string[], k?: number, flat?: number, cut?: boolean }[]} [flesh] Masses of its own: a
 *   hump, a split breast, each a spindle through [x, y, z, radius]; or a `plate` that stands in the middle plane, stations as a trunk's without the bone.
 * @property {boolean} [legless] It has no legs and goes on its belly (motion/animals/legless-pose.js).
 * @property {number} [brawn] How far its muscles stand out (1). @property {number} [fat] How far its ribs are covered, 0 to 1.
 * @property {import('./saurian-head.js').SaurianHead} head
 * @property {number} [gaunt] @property {number} [slack] As a saurian's.
 * @property {{ from: number, to: number, high: number, count: number, skull?: number }} [ridge] Blades down its back.
 * @property {{ count: number, long: number, thick: number, from: number, to: number, wide: number }} [mane] Strands that hang from
 *   its neck and its crown, from one place along the body to another: past the trunk's end they grow on the skull.
 * @property {{ count: number, long: number, wide: number, seed?: number }} [scars] Old wounds on its trunk (beast-scars.js).
 * @property {{ count: number, long: number, from: number, to: number }} [bristles] Stiff hairs over its back.
 * @property {{ at: number[], r: number[], facets?: boolean }} [oneEye] One eye in the middle of its face, [up, along] of the head, in place of two.
 * @property {object} hide Its colours and scales (`SaurianHide`), and perhaps a `saddle`: { back, belly, from, to, low, wide }, two colours the trunk has of
 *   its own from one place along it to another, above `low` and within `wide` of the middle.
 */

/** The names of one limb's bones on one side: `L`, `R`, or nothing for one in the middle. */
const limbBones = (limb, side) => LINKS.map(link => limb.name + link + side);

/**
 * The name of the bone the bellies of a limb's muscles follow: it hangs from the upper length in the middle of its flesh and does not turn, but grows.
 *
 * @param {LimbedLimb} limb The limb. @param {'L' | 'R' | ''} side Which one of the pair; nothing for one in the middle.
 * @returns {string} The bone's name.
 */
const fleshBone = (limb, side) => limb.name + 'Flesh' + side;

/**
 * The bones of a build's trunk, neck, head and tail in the order its skin counts them, before those of its limbs.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {string[]} Their names: the saurian's by its own numbers, then those only a long neck has.
 */
const middleBones = build => [...MIDDLE, ...NAPES.filter(name => build.joints[name])];

/**
 * All that hangs from a build's trunk in pairs or alone: its limbs, and after them the arms that carry its wings.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {LimbedLimb[]} The limbs.
 */
const limbsOf = build => (build.wings ? [...build.limbs, ...build.wings.map(wingArm)] : build.limbs);

// Every finger of every wing with the wrist it spreads from, by their bones' names, the left hand's before the right one's.
function eachFinger({ wings = [] }, take) {
  wings.forEach((wing, pair) => {
    for (const side of ['L', 'R']) for (const name of wingFingers(wing, pair)) take(name + side, wingArm(wing, pair).name + 'Wrist' + side);
  });
}

/**
 * The bones of a build in the order its skin counts them: the middle's, then limb by limb, all of the left one before the right one, then the fingers of
 * the wings.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {string[]} Their names.
 */
function limbedBones(build) {
  const names = middleBones(build);
  for (const limb of limbsOf(build))
    for (const side of limb.single ? [''] : ['L', 'R']) names.push(...limbBones(limb, side), fleshBone(limb, side));
  eachFinger(build, name => names.push(name));
  return names;
}

/**
 * Which bone answers another on the other side of the body.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {(bone: number) => number} The one that answers a bone's number; a bone of the middle answers itself.
 */
function limbedMirror(build) {
  const names = limbedBones(build),
    middle = middleBones(build).length,
    of = names.map((name, i) => {
      if (i < middle) return i;
      const other = name.endsWith('L') ? name.slice(0, -1) + 'R' : name.endsWith('R') ? name.slice(0, -1) + 'L' : name;
      return names.indexOf(other);
    });
  return bone => of[bone];
}

/**
 * Where every bone of a build begins as it is sculpted.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {Object<string, number[]>} [x, y, z] in hip heights by the bone's name. A bone of the tail the build leaves out is missing.
 */
function limbedLandmarks(build) {
  const at = {},
    limbs = limbsOf(build);
  for (const name of middleBones(build)) if (build.joints[name]) at[name] = [0, ...build.joints[name]];
  at.head = [0, ...build.joints.poll];
  at.ribs ??= at.chest.map((v, i) => (v + at.spine[i]) / 2);
  const { head } = build,
    [, up, along] = head.hinge,
    cos = Math.cos(head.slope),
    sin = Math.sin(head.slope);
  at.jaw = [0, at.head[1] + (up * cos - along * sin) * head.long, at.head[2] + (up * sin + along * cos) * head.long];
  for (const limb of limbs)
    for (const side of limb.single ? [''] : ['L', 'R'])
      limbBones(limb, side).forEach((name, i) => {
        // the digits bend at their first knuckles, a little before the palm's end
        const joint = limb.at[Math.min(i, 3)],
          way = limb.digits?.way ?? [0, 0, 1],
          on = i === 4 && limb.digits ? 0.3 * limb.digits.long : 0,
          [x, y, z] = joint.map((v, c) => v + way[c] * on);
        at[name] = [side === 'L' ? -x : x, y, z];
      });
  for (const limb of limbs)
    for (const side of limb.single ? [''] : ['L', 'R']) {
      const [x, y, z] = limb.at[0].map((v, c) => v + 0.42 * (limb.at[1][c] - v));
      at[fleshBone(limb, side)] = [side === 'L' ? -x : x, y, z];
    }
  // the fingers of a wing spread from its wrist
  eachFinger(build, (name, wrist) => (at[name] = at[wrist]));
  return at;
}

/**
 * A build's skeleton for `createJointedFigure`.
 *
 * @param {LimbedBuild} build The beast as numbers.
 * @returns {Object<string, [number[], string | null]>} For every name of `limbedBones` in its order: where the bone begins, in metres, and the bone it hangs
 *   from. A bone the build has no use for lies on that one.
 */
function limbedJoints(build) {
  const at = limbedLandmarks(build),
    out = {},
    put = (name, parent) => {
      out[name] = [at[name] ? at[name].map(v => v * build.hip) : out[parent][0], parent];
    };
  const middle = middleBones(build),
    napes = middle.slice(MIDDLE.length);
  for (const name of MIDDLE) put(name, name === 'neck2' ? (napes.at(-1) ?? 'neck') : PARENTS[name]);
  napes.forEach((name, i) => put(name, napes[i - 1] ?? 'neck'));
  for (const limb of limbsOf(build))
    for (const side of limb.single ? [''] : ['L', 'R']) {
      let parent = limb.on;
      for (const name of limbBones(limb, side)) {
        put(name, parent);
        parent = name;
      }
      put(fleshBone(limb, side), limbBones(limb, side)[0]);
    }
  eachFinger(build, put);
  return out;
}

/**
 * How far before its middle a great beast's body meets another's in a fight: to its breast, and half the length of its head beyond that.
 *
 * @param {{ hip: number, trunk: number[][], head: { long: number } }} build A limbed beast's or a saurian's numbers.
 * @returns {number} Metres at size 1.
 */
function frontOf({ hip, trunk, head }) {
  const breast = trunk.filter(row => row[7] === 'chest').at(-1) ?? trunk.at(-1);
  return hip * (breast[1] + 0.5 * head.long);
}

export { NAPES, fleshBone, frontOf, limbBones, limbedBones, limbedJoints, limbedLandmarks, limbedMirror, limbsOf, middleBones };
