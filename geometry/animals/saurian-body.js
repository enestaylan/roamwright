/**
 * A saurian, whole: its body sculpted as one skin from its build (saurian-anatomy.js), and what is set in it and on it: eyes, fangs, claws and the
 * blades along its back. Arithmetic only, so a pool's workers can build it; in steps (runtime/frames/in-steps.js), so a page that must do it itself is not held.
 *
 * ```js
 * const shape = geometryOf(saurianAtOnce(THEROPOD, { level: FAR })); // NEAR for one that is looked at closely
 * ```
 *
 * @level whole
 * @need a dinosaur or a reptile on two legs, sculpted from numbers
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { onSkin } from './on-skin.js';
import { saurianPlan, toeLine, TOES } from './saurian-anatomy.js';
import { fingerLines } from './saurian-arm.js';
import { bonesAt, createBodyStore, limbShare } from './creature-body.js';
import { beastMouth } from './beast-mouth.js';
import { beastNostrils } from './beast-nostrils.js';
import { beastScars } from './beast-scars.js';
import { HideBuilder } from './hide-builder.js';
import { mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { hideColours, limbJoints, saurianHide } from './saurian-hide.js';
import { saurianEyes, tooth } from './saurian-head.js';
import { SAURIAN as S, sectionAt } from './saurian-landmarks.js';
import { saurianLimbs } from './saurian-flesh.js';
import { saurianRidge } from './saurian-ridge.js';
import { saurianWings } from './saurian-wing.js';

/** The details a saurian is made at: a silhouette (`DISTANT`), one of a host (`REMOTE`), an actor's far skin and its near one. */
const DISTANT = 0,
  REMOTE = 1,
  FAR = 2,
  NEAR = 3,
  TRIANGLES = [180, 520, 3800, 23000],
  SHAPE = ['hip', 'joints', 'trunk', 'cage', 'limbs', 'foot', 'hand', 'head', 'gaunt', 'slack', 'wing'];

const bodyOf = createBodyStore({
  plan: saurianPlan,
  key: p => JSON.stringify(SHAPE.map(name => p[name])),
  triangles: TRIANGLES,
  coarse: [1.7, 1],
});

function claws(builder, { landmarks, build, colours, level }) {
  if (level < FAR) return;
  const hip = build.hip,
    sizes = level > FAR ? { sides: 8, steps: 3, wet: 0.45, flat: 0.62 } : { sides: 3, steps: 1, wet: 0.45, flat: 0.62 },
    put = (tip, before, bend, long, thick, bone, side) => {
      const at = [side * tip[0], tip[1], tip[2]].map(v => v * hip),
        way = unit([side * (tip[0] - before[0]), tip[1] - before[1], tip[2] - before[2]]);
      tooth(builder, { root: at, way, bend, long: long * hip, thick: thick * hip, colour: colours.claw, bone, worn: 0.6, ...sizes });
    };
  for (const side of [-1, 1]) {
    const bone = name => S[name + (side < 0 ? 'L' : 'R')];
    for (const row of TOES) {
      const line = toeLine(landmarks, build, row),
        [, , before, tip] = line,
        long = build.foot.claw * (row[1] > 0.95 ? 1.12 : 0.95);
      // its point just clear of the ground it digs into
      put([tip[0], 1.05 * tip[3], tip[2]], [before[0], 0.85 * tip[3], before[2]], [0, -1.0, 0], long, 0.62 * tip[3], bone('toes'), side);
    }
    if (build.foot.spur) {
      const [x, y, z] = landmarks.footR,
        ankle = build.limbs.ankle,
        tip = [x - 1.2 * ankle, 0.36 * y, z - 1.1 * ankle - build.foot.spur * build.foot.toe];
      put(
        tip,
        [tip[0] + 0.02, tip[1] + 0.03, tip[2] + 0.06],
        [0, -0.7, 0],
        0.7 * build.foot.claw,
        0.36 * build.foot.thick,
        bone('foot'),
        side,
      );
    }
    if (build.hand)
      for (const line of fingerLines(landmarks, build)) {
        const [, , before, tip] = line;
        put(tip.slice(0, 3), before.slice(0, 3), [0, -0.35, -0.8], build.hand.claw, 0.74 * tip[3], bone('grip'), side);
      }
  }
}

// The ribs of a skeleton, from the spine round to where the breast was, open at the bottom; the last few float.
function ribs(builder, { build, colours, level }) {
  if (!build.cage || level < REMOTE) return;
  const hip = build.hip,
    from = build.joints.spine[1] - 0.04,
    to = build.joints.neck[1] - 0.05,
    many = 9;
  for (let i = 0; i < many; i++) {
    const z = lerp(from, to, i / (many - 1)),
      { row: spine } = sectionAt(build.trunk, z),
      { row, back } = sectionAt(build.cage, z),
      [y, at, up, belly, half] = row,
      last = lerp(-0.2, -1.15, sstep(0, 0.5, i / (many - 1)));
    for (const side of [-1, 1])
      builder.loft(
        [0, 0.25, 0.5, 0.75, 1].map(u => {
          const a = lerp(1.35, last, u),
            s = Math.sin(a),
            d = (s > 0 ? up : belly) * s,
            r = 0.017 * lerp(1, 0.7, u),
            root = u ? 0 : 0.6; // its head sits against the spine
          return [
            side * half * Math.cos(a) * (1 - root),
            lerp(y + back[0] * d, spine[0], root),
            lerp(at + back[1] * d - 0.07 * (1 - s), spine[1], root),
            r,
            0.6 * r,
          ].map(v => v * hip);
        }),
        {
          sides: level > FAR ? 7 : 3,
          steps: level > FAR ? 4 : 1,
          up: [0, 0, 1],
          color: u => shade(colours.belly, lerp(0.7, 1.1, mottle(u * 9, i * 3, side))),
          hide: (u, a) => [a * 5, u * 8, HIDE.horn, 0.03],
          bones: () => [S.ribs, 0, 1],
        },
      );
  }
}
/**
 * Draws a plate worn on the body into its skin: bent iron, bark or bone that lies on whatever the body is under it, with an edge that has a
 * thickness. Lengths are in hip heights.
 *
 * @param {HideBuilder} builder The skin it is drawn into, in metres.
 * @param {object} body What `dress` is handed.
 * @param {object} body.field The body's field, which says where the skin under the plate is.
 * @param {import('./saurian-landmarks.js').SaurianBuild} body.build The reptile as numbers.
 * @param {number} body.level `DISTANT` to `NEAR`: the farther off, the fewer the plate's points; its edge is left out below `FAR`.
 * @param {object} plate
 * @param {(u: number) => { at: number[], up: number[], side: number[] }} plate.axis A line within the body, u 0 to 1 along the plate, and two unit
 *   ways out of it, square to each other.
 * @param {(u: number) => [number, number]} plate.around Its two edges there: angles in radians from `up` towards `side`.
 * @param {number} plate.guess About how far from the line the skin is (`onSkin`).
 * @param {number} plate.lift How far off the skin its inner face lies.
 * @param {number} plate.thick How thick it is.
 * @param {(u: number, v: number) => number} [plate.bulge] Added to `lift` at u along and v around, each 0 to 1: a ridge, a rolled edge.
 * @param {(u: number, v: number, at: number[]) => number[]} plate.color Its linear colour there; `at` is the point in metres.
 * @param {(u: number, v: number) => number[]} plate.hide Its hide's tags there (geometry/animals/hide-tags.js).
 * @param {number} plate.bone The number of the bone it is fast to (`SAURIAN`).
 * @param {[number, number]} [plate.net=[10, 14]] How many cells it has along and around at `NEAR`.
 */
function wrapPlate(builder, { field, build, level }, { axis, around, guess, lift, thick, bulge, color, hide, bone, net = [10, 14] }) {
  const [rings, columns] = net.map(n => Math.max(2, Math.round(n * [0.12, 0.2, 0.42, 1][level]))),
    hip = build.hip,
    lay = off =>
      Array.from({ length: rings + 1 }, (_, r) => {
        const u = r / rings,
          { at, up, side } = axis(u),
          [from, to] = around(u);
        return Array.from({ length: columns + 1 }, (_, c) => {
          const a = lerp(from, to, c / columns),
            way = up.map((v, i) => v * Math.cos(a) + side[i] * Math.sin(a)),
            skin = onSkin(field, at, way, guess),
            out = lift + (bulge?.(u, c / columns) ?? 0) + off;
          return skin.map((v, i) => (v + way[i] * out) * hip);
        });
      }),
    outer = lay(thick),
    inner = lay(0),
    of = (r, c) => [r / rings, c / columns],
    paint = (r, c, at) => color(...of(r, c), at),
    bones = () => [bone, 0, 1],
    // which way round the grid faces out
    { up, side, at: a0 } = axis(0.45),
    a1 = axis(0.55).at,
    ahead = a1.map((v, i) => v - a0[i]),
    turn = [up[1] * side[2] - up[2] * side[1], up[2] * side[0] - up[0] * side[2], up[0] * side[1] - up[1] * side[0]],
    flip = turn[0] * ahead[0] + turn[1] * ahead[1] + turn[2] * ahead[2] > 0 === around(0.5)[1] > around(0.5)[0];
  builder.grid(outer, { color: paint, hide: (r, c) => hide(...of(r, c)), bones, flip });
  if (level < FAR) return;
  const rim = (one, two, id) =>
    builder.grid([one, two], { color: (r, c, at) => paint(...id(c), at), hide: (r, c) => hide(...of(...id(c))), bones, flip });
  rim(outer[rings], inner[rings], c => [rings, c]);
  rim(inner[0], outer[0], c => [0, c]);
  const column = (rows, c) => rows.map(row => row[c]);
  builder.grid([column(inner, 0), column(outer, 0)], {
    color: (r, c, at) => paint(c, 0, at),
    hide: (r, c) => hide(...of(c, 0)),
    bones,
    flip: !flip,
  });
  builder.grid([column(outer, columns), column(inner, columns)], {
    color: (r, c, at) => paint(c, columns, at),
    hide: (r, c) => hide(...of(c, columns)),
    bones,
    flip: !flip,
  });
}

/**
 * One skin of a saurian, made in steps: a generator that pauses between its parts, so that a page may spread the work over frames.
 *
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers.
 * @param {object} [options]
 * @param {object} [options.colours] sRGB hex over the build's own (`SaurianHide`).
 * @param {number} [options.level=NEAR] `DISTANT`, `REMOTE`, `FAR` or `NEAR`.
 * @param {number} [options.finer=level] The level of the finest skin it is worn beside: it is thinned from that one, with no net of its own.
 * @param {(builder: HideBuilder, body: { landmarks: object, build: object, colours: object, level: number, field: object }) => void} [options.dress]
 *   Draws what a world hangs on it (a helmet, a blade for a hand) into the same skin, on the bones of `SAURIAN`.
 * @returns {Generator<undefined, object>} Gives at its end the skin's arrays for `geometryOf`, in metres.
 */
function* saurianWork(build, { colours: look, level = NEAR, finer = level, dress } = {}) {
  const { landmarks, field, skin } = bodyOf(build),
    sculpted = yield* skin(level, finer),
    colours = hideColours(build, look),
    joints = { ...limbJoints(saurianLimbs(landmarks, build)), limb: limbShare(sculpted, S.armL) },
    hide = saurianHide(build, landmarks, colours, joints),
    builder = new HideBuilder(),
    body = {
      landmarks,
      build,
      colours,
      level,
      field,
      skin: (at, n, open = 1) => hide(at[0], at[1], at[2], n[0], n[1], n[2], open),
      follows: at => bonesAt(sculpted, at),
    };
  yield;
  builder.sculpted(sculpted, hide, build.hip);
  // it stands flat
  for (let i = 1; i < builder.position.length; i += 3) builder.position[i] = Math.max(0, builder.position[i]);
  yield;
  if (!colours.blind) saurianEyes(builder, body);
  beastMouth(builder, body);
  beastNostrils(builder, body);
  yield;
  claws(builder, body);
  saurianRidge(builder, body);
  ribs(builder, body);
  beastScars(builder, body);
  yield;
  saurianWings(builder, body);
  dress?.(builder, body);
  yield;
  return builder.parts();
}

/**
 * An actor's two skins, made in steps: a generator to be driven a step at a time, or run through `atOnce`. The far one is thinned from the near one's
 * net, so that no line jumps as one gives way to the other.
 *
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers.
 * @param {object} options `colours` and `dress`, as `saurianWork` takes them.
 * @returns {Generator<undefined, [object, object]>} Gives [far, near] at its end, each the arrays of a skin for `geometryOf`, in metres.
 */
function* saurianSkins(build, options) {
  const near = yield* saurianWork(build, { ...options, level: NEAR }),
    far = yield* saurianWork(build, { ...options, level: FAR, finer: NEAR });
  return [far, near];
}
/**
 * One skin of a saurian made without a pause, for a worker, a test or a tool: on a page the near one would hold a frame for a tenth of a second and more. Takes the
 * build and the options of `saurianWork`, and gives the arrays of the skin for `geometryOf`, in metres.
 */
const saurianAtOnce = (...of) => atOnce(saurianWork(...of));

export { DISTANT, FAR, NEAR, REMOTE, wrapPlate, saurianAtOnce, saurianSkins, saurianWork };
