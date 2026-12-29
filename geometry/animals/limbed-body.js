/**
 * A limbed beast, whole: its body sculpted as one skin from its build (limbed-anatomy.js), and what is set in it and on it: eyes, fangs, claws, the blades
 * of its back, a mane of strands, bristles. Arithmetic only, so a pool's workers can build it; in steps (runtime/frames/in-steps.js), so a page is not held.
 *
 * ```js
 * const [far, near] = atOnce(limbedSkins(PROWLER, {}));
 * const shape = geometryOf(far);
 * ```
 *
 * @level whole
 * @need a monster on any number of legs and arms, sculpted from numbers
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { earShell } from './animal-ear.js';
import { earsOf } from './beast-ears.js';
import { beastMouth } from './beast-mouth.js';
import { beastNostrils } from './beast-nostrils.js';
import { beastScars } from './beast-scars.js';
import { beastHeadFrame } from './beast-skull.js';
import { bonesAt, createBodyStore, limbShare } from './creature-body.js';
import { wayOn } from './head-frame.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL, folded } from './hide-tags.js';
import { digitLines } from './limb-flesh.js';
import { limbedPlan } from './limbed-anatomy.js';
import { limbedHair } from './limbed-hair.js';
import { limbedBones, limbsOf, middleBones } from './limbed-landmarks.js';
import { wingFrame } from './limbed-wing.js';
import { onSkin } from './on-skin.js';
import { saurianRidge } from './saurian-ridge.js';
import { hangs, saurianEyes, tooth } from './saurian-head.js';
import { hideColours, limbJoints, saurianHide } from './saurian-hide.js';
import { SAURIAN as S } from './saurian-landmarks.js';
import { saurianWings } from './saurian-wing.js';

const REMOTE = 1,
  FAR = 2,
  NEAR = 3,
  TRIANGLES = [220, 700, 4200, 27000, 16000], // of a skin at each level; the last is the near one under a coat of hair, which hides the finest of it
  SHAPE = ['hip', 'joints', 'trunk', 'limbs', 'wings', 'flesh', 'head', 'gaunt', 'slack', 'grain'];

/** The sculpted body of a build before hair or hide, kept as `createBodyStore` keeps it, in hip heights. */
const limbedBody = createBodyStore({
  plan: limbedPlan,
  key: p => JSON.stringify(SHAPE.map(name => p[name])),
  triangles: TRIANGLES,
  coarse: [1.7, 1],
});

// The hide, and where a build's `hide` has a `saddle` the trunk between two places along the body in its own two colours.
function hideOf(build, landmarks, colours, limb) {
  const joints = { ...limbJoints(limbsOf(build)), limb },
    all = saurianHide(build, landmarks, colours, joints),
    { saddle } = build.hide;
  if (!saddle) return all;
  const own = hideColours(build, { back: saddle.back, belly: saddle.belly }),
    trunk = saurianHide(build, landmarks, own, joints);
  return (x, y, z, ...of) => {
    const ragged = 0.09 * (mottle(x * 9, y * 9, z * 9) - 0.5),
      share =
        sstep(saddle.from - 0.06, saddle.from + 0.06, z + ragged) *
        sstep(saddle.to + 0.06, saddle.to - 0.06, z + ragged) *
        sstep(saddle.low - 0.07, saddle.low + 0.07, y + ragged) *
        sstep(saddle.wide + 0.05, saddle.wide - 0.05, Math.abs(x) + ragged),
      one = all(x, y, z, ...of);
    return share > 0 ? { color: blend(one.color, trunk(x, y, z, ...of).color, share), hide: one.hide } : one;
  };
}

function claws(builder, { build, colours, level }) {
  if (level < FAR) return;
  const { hip } = build,
    names = limbedBones(build),
    sizes = level > FAR ? { sides: 8, steps: 3, wet: 0.45, flat: 0.6 } : { sides: 3, steps: 1, wet: 0.45, flat: 0.6 };
  for (const limb of build.limbs) {
    const digits = limb.digits;
    if (!digits?.claw) continue;
    const down = (digits.up ?? [0, 1, 0]).map(v => -v);
    for (const line of digitLines(limb))
      for (const side of limb.single ? (Math.abs(line[3][0]) > 1e-4 ? [-1, 1] : [1]) : [-1, 1]) {
        const [, , before, tip] = line,
          sided = ([x, y, z]) => [side * x, y, z],
          way = unit(sided(tip.slice(0, 3).map((v, i) => v - before[i]))),
          suffix = limb.single ? '' : side < 0 ? 'L' : 'R',
          root = sided([tip[0], limb.hangs ? tip[1] : 1.12 * tip[3], tip[2]]);
        tooth(builder, {
          root: root.map(v => v * hip),
          // raised a little where it leaves the toe, then curved to the ground
          way: limb.hangs ? way : unit([way[0], 0.18, way[2]]),
          bend: down.map(v => v * (limb.hangs ? 1 : 1.35)),
          long: digits.claw * hip * (0.88 + 0.12 * Math.cos(9 * tip[0])),
          thick: 0.66 * tip[3] * hip,
          colour: colours.claw,
          bone: names.indexOf(limb.name + 'Digits' + suffix),
          worn: 0.6,
          ...sizes,
        });
      }
  }
}

// Bare ears, thin enough that the blood shows in them, on the roots the skull has for them.
function ears(builder, { landmarks, build, colours, level }) {
  const { head: table, hip } = build;
  if (!table.ear || level < FAR) return;
  const frame = beastHeadFrame(hangs(landmarks), table),
    skin = colours.face ?? colours.back,
    into = {
      raw: (x, y, z, nx, ny, nz, r, g, b, bone) =>
        builder.index.push(
          builder.point([x * hip, y * hip, z * hip], [nx, ny, nz], [r, g, b], [260 / hip, 0.35, folded(0.35), 0.12], [bone, 0, 1]),
        ),
    };
  for (const [, shell] of earsOf(table, frame))
    earShell(into, {
      ...shell,
      inner: blend(skin, colours.mouth, 0.45),
      outer: shade(skin, 1.12),
      tag: 0,
      bone: S.head,
      rows: level > FAR ? 9 : 4,
      cols: level > FAR ? 8 : 4,
    });
}

// The lids of an eye that lies in the face as a pool does, ring by ring from its edge out: how far out each is, of the eye's own size; how high it stands off
// the skin there, of the eye's height, under the brow and at the foot; how light it is.
const POOL_LIDS = [
  [0.9, 0.62, 0.62, 0.2],
  [0.97, 0.95, 0.72, 0.3],
  [1.07, 1.0, 0.7, 0.75],
  [1.18, 0.62, 0.4, 1],
  [1.27, 0.1, 0.12, 0.5],
  [1.42, 0.5, 0.24, 1],
  [1.6, 0.2, 0.08, 0.85],
  [1.85, -0.25, -0.25, 1],
];

/** One eye in the middle of the face: a wet dome sunk in the skull, of facets or smooth, with rolls of lid that run out into the hide about it. */
function oneEye(builder, { landmarks, build, colours, level, skin, field }) {
  const eye = build.oneEye;
  if (!eye || level < FAR) return;
  const { head: table, hip } = build,
    head = beastHeadFrame(hangs(landmarks), table),
    way = wayOn(head),
    k = table.long,
    face = way(0, eye.look?.[0] ?? 0.9, eye.look?.[1] ?? 0.44),
    ahead = unit(cross([1, 0, 0], face)),
    [wide, long, high] = eye.r.map(v => v * k),
    sides = level > FAR ? 36 : 12,
    rings = level > FAR ? 8 : 3,
    seat = onSkin(field, head(0, eye.at[0], eye.at[1]), face, 0),
    // a place about the eye: how far out, of its own size, and how far up from its seat
    place = (a, share, up) =>
      seat.map((v, c) => v + (c === 0 ? Math.cos(a) * wide * share : 0) + ahead[c] * Math.sin(a) * long * share + face[c] * up),
    turn = i => ((i % sides) / sides) * Math.PI * 2,
    ring = at => Array.from({ length: sides + 1 }, (_, i) => at(turn(i)).map(v => v * hip)),
    of = i => [Math.cos(turn(i)), Math.sin(turn(i))],
    bones = () => [S.head, 0, 1],
    sunk = 0.5 * high,
    rolls = POOL_LIDS.map(([share, brow, foot]) =>
      ring(a => {
        // the brow's side of it, towards the crown, is drawn down over the eye
        const over = sstep(-0.2, 0.9, Math.sin(a) * Math.sign(-ahead[2] || 1)),
          at = place(a, share * (1 - 0.13 * over * sstep(1.5, 0.95, share)), 0),
          on = onSkin(field, at, face, 0),
          lift = lerp(foot, brow, over) * high;
        return on.map((v, c) => v + face[c] * lift);
      }),
    );
  builder.grid(
    Array.from({ length: rings + 1 }, (_, r) =>
      ring(a => place(a, Math.max(1e-3, r / rings), 1.5 * high * Math.sqrt(1 - 0.9 * (r / rings) ** 2) - sunk)),
    ),
    {
      round: true,
      color: () => colours.eye,
      hide: (r, c) => [(of(c)[0] * r) / rings, (of(c)[1] * r) / rings, HIDE.eye, eye.facets === false ? PUPIL.bead : PUPIL.facets],
      bones,
    },
  );
  builder.grid(rolls, {
    round: true,
    flip: true,
    color: (r, c, at, n) =>
      shade(
        skin(
          at.map(v => v / hip),
          n,
        ).color,
        POOL_LIDS[r][3],
      ),
    hide: r => [170 / hip, 0.5, folded(-0.55), r < 2 ? 0.5 : 0.2],
    bones,
  });
}

/**
 * One skin of a limbed beast, made in steps.
 *
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @param {object} [options]
 * @param {object} [options.colours] sRGB hex and shares over the build's own `hide` (`SaurianHide`).
 * @param {number} [options.level=3] 0 a silhouette, 1 one of a host, 2 an actor's far skin, 3 its near one.
 * @param {number} [options.finer=level] The level of the finest skin it is worn beside: it is thinned from that one, with no net of its own.
 * @param {(builder: HideBuilder, body: object) => void} [options.dress] Draws what a world hangs on it into the same skin; `body` is what `saurianWork` hands
 *   its own `dress`, and `bones`, the names of the bones in the skin's order.
 *   A strap is put on the bones the hide under it follows with `follows`, asked with a point in hip heights.
 * @returns {Generator<undefined, object>} Gives at its end the skin's arrays for `geometryOf`, in metres.
 */
function* limbedWork(build, { colours: look, level = NEAR, finer = level, dress } = {}) {
  const { landmarks, field, skin } = limbedBody(build),
    sculpted = yield* skin(level, finer),
    colours = hideColours(build, look),
    hide = hideOf(build, landmarks, colours, limbShare(sculpted, middleBones(build).length)),
    builder = new HideBuilder(),
    body = {
      landmarks,
      build,
      colours,
      level,
      field,
      bones: limbedBones(build),
      skin: (at, n, open = 1) => hide(at[0], at[1], at[2], n[0], n[1], n[2], open),
      follows: at => bonesAt(sculpted, at),
    };
  yield;
  builder.sculpted(sculpted, hide, build.hip);
  for (let i = 1; i < builder.position.length; i += 3) builder.position[i] = Math.max(0, builder.position[i]); // it stands flat
  yield;
  if (build.oneEye) oneEye(builder, body);
  else if (!colours.blind) saurianEyes(builder, body);
  ears(builder, body);
  beastMouth(builder, body);
  beastNostrils(builder, body);
  yield;
  claws(builder, body);
  if (level > REMOTE || build.ridge?.high > 0.05) saurianRidge(builder, body);
  limbedHair(builder, body);
  beastScars(builder, body);
  for (const [pair, wing] of (build.wings ?? []).entries()) {
    yield;
    saurianWings(builder, body, wingFrame(body.bones, wing, pair));
  }
  dress?.(builder, body);
  yield;
  return builder.parts();
}

/**
 * An actor's two skins, made in steps; the far one is thinned from the near one's net.
 *
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @param {object} options `colours` and `dress`, as `limbedWork` takes them.
 * @returns {Generator<undefined, [object, object]>} Gives [far, near] at its end, each the arrays of a skin for `geometryOf`, in metres.
 */
function* limbedSkins(build, options) {
  const near = yield* limbedWork(build, { ...options, level: NEAR }),
    far = yield* limbedWork(build, { ...options, level: FAR, finer: NEAR });
  return [far, near];
}
/** One skin of a limbed beast made without a pause, for a worker, a test or a tool: takes and gives what `limbedWork` does. */
const limbedAtOnce = (...of) => atOnce(limbedWork(...of));

export { limbedAtOnce, limbedBody, limbedSkins, limbedWork };
