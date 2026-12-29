/**
 * The head of a saurian from a table of its own measurements: its skull as parts of the body's field (beast-skull.js, on the saurian's bones), and what is
 * set in it: the eyes under their lids. Its mouth is beast-mouth.js's.
 *
 * ```js
 * const skin = new HideBuilder();
 * tooth(skin, { root: [0, 1, 0], way: [0, -1, 0], bend: [0, 0, -0.25], long: 0.12, thick: 0.02, colour: [0.6, 0.55, 0.42], bone: SAURIAN.jaw });
 * ```
 *
 * @level part
 * @need a fang, a claw or a horn that is bent, stained at its root and pale at its point
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { beastHeadFrame, beastSkull, headEyes, hung } from './beast-skull.js';
import { squareTo } from './creature-body.js';
import { socketEye } from './creature-eye.js';
import { wayOn } from './head-frame.js';
import { mottle } from './hide-colours.js';
import { HIDE, PUPIL, folded } from './hide-tags.js';
import { SAURIAN as S } from './saurian-landmarks.js';

/**
 * @typedef {import('./beast-skull.js').BeastHead & { fangs: { upper: number, lower: number, long: number, thick: number, uneven: number, from?: number,
 *   bared?: number }, net?: number }} SaurianHead
 *   A beast's head with no ear, and its teeth told by how many stand on each side above and below, how long the longest is, how thick, and how unlike
 *   each other they are (0 a comb, 1 a crocodile's). `bared` is how far the gums lie outside the lips: 0 an ape's, that hide them, 1 a crocodile's (0.8).
 *   `net` is how fine the face is sculpted, in its own lengths (0.036): less where its features are small beside a broad skull.
 */

const BONES = { head: S.head, jaw: S.jaw, lip: S.head, neck3: S.neck2 },
  SEGMENTS = [0, 0, 8, 26], // points round an eye, by the detail
  WET = [0, 0, HIDE.eye, PUPIL.cornea],
  LID = [140, 0.5, folded(-0.4), 0.3];

/**
 * What `beastHeadFrame` and `beastHeadPlace` need of a body to hang a head on it, taken from a saurian's landmarks.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @returns {{ poll: [number, number] }} Where the skull hangs from the neck, [up, along] in hip heights.
 */
const hangs = landmarks => ({ poll: [landmarks.head[1], landmarks.head[2]] });

/**
 * The skull, the jaw hung open and the lips as parts of the body's field, on the saurian's own bones.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {SaurianHead} table The head's measurements.
 * @returns {object[]} Parts for `createCreatureField`.
 */
const saurianSkull = (landmarks, table) => beastSkull(hangs(landmarks), { ...table, tongue: undefined }, BONES); // its tongue is drawn in the mouth (beast-mouth.js)

/**
 * How far the lip runs on round the front of the mouth, from the first of its stations to the middle of the face: `lipAt` goes there below 0.
 *
 * @param {SaurianHead} table The head's measurements.
 * @returns {number} In the measure of `lipAt`'s `u`.
 */
const lipFront = ({ lip }) => lip[0][0] / Math.max(1e-3, (lip[1][0] - lip[0][0]) * (lip.length - 1));

/**
 * A point of the upper lip, drawn between the table's stations.
 *
 * @param {SaurianHead} table The head's measurements.
 * @param {number} u How far along the lip, 0 at the first station and 1 at the corner of the mouth; less than 0 round the front to the middle.
 * @returns {number[]} [across, up, along, radius of the lip], in head lengths, in the head's own frame.
 */
function lipAt(table, u) {
  if (u < 0) return [table.lip[0][0] * Math.max(0, 1 + u / lipFront(table)), ...table.lip[0].slice(1, 4)];
  const at = clamp(u, 0, 1) * (table.lip.length - 1),
    i = Math.min(table.lip.length - 2, Math.floor(at));
  return [0, 1, 2, 3].map(c => lerp(table.lip[i][c], table.lip[i + 1][c], at - i));
}

/**
 * Where the face is on the body, for a net that is finer there. Everything is in hip heights.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] (`saurianLandmarks`).
 * @param {SaurianHead} table The head's measurements.
 * @returns {{ from: number, low: number, high: number, eyeAway: (x: number, y: number, z: number) => number, nostril: number[], lipAway: (x: number, y: number, z: number) => number }} The face is
 *   before z = `from`, between the heights `low` and `high`; `nostril` is the right side's, [x, y, z]; `eyeAway` gives how far a point is from the nearest eye,
 *   `lipAway` how far from the nearest station of the upper lip.
 */
function saurianFace(landmarks, table) {
  const place = beastHeadFrame(hangs(landmarks), table),
    chin = table.jaw.at(-2),
    ends = [
      place(0, table.crown[2][1] + 0.05, 0),
      place(0, 0.3, 0.5),
      place(...hung(table, 0, chin[2], chin[0])),
      place(...table.lip.at(-1).slice(0, 3)),
      place(0, -0.3, 0.2),
    ],
    lip = table.lip.map(([x, up, along]) => place(x, up, along)),
    eyes = headEyes(table).map(({ at }) => place(...at)),
    nearest =
      points =>
      (...to) =>
        Math.min(...points.map(p => Math.hypot(...p.map((v, i) => to[i] - v))));
  return {
    from: place(0, 0, 0.02)[2],
    low: Math.min(...ends.map(e => e[1])) - 0.05 * table.long,
    high: Math.max(...ends.map(e => e[1])) + 0.05 * table.long,
    eyeAway: nearest(eyes),
    nostril: place(...table.nose.nostril),
    lipAway: nearest(lip),
  };
}

/**
 * Draws the eyes into the skin, each in its socket under its lids: the pair, and those in the middle of the face. The two far levels have none.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body
 * @param {Object<string, number[]>} body.landmarks Every bone's place in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} body.build The reptile as numbers.
 * @param {object} body.field The body's field in hip heights, for the lids to lie on.
 * @param {object} body.colours Linear colours (`hideColours`); `eye` is the iris's, and `dead` takes the light out of it.
 * @param {(at: number[], out: number[]) => { color: number[], hide: number[] }} body.skin The hide at a point of the head and the way it faces.
 * @param {number} body.level 0 distant to 3 near.
 */
function saurianEyes(builder, { landmarks, build, field, colours, skin, level }) {
  const n = SEGMENTS[level];
  if (!n) return;
  const table = build.head,
    hip = build.hip,
    head = beastHeadFrame(hangs(landmarks), table),
    way = wayOn(head),
    // the eye's maker draws into anything that takes a corner at a time: its tags are whole charts here
    corners = {
      tv: WET,
      raw(x, y, z, nx, ny, nz, cr, cg, cb, bone) {
        const i = builder.point([x * hip, y * hip, z * hip], [nx, ny, nz], [cr, cg, cb], this.tv, [bone, 0, 1]);
        builder.index.push(i);
      },
    };
  const [pair, ...middle] = headEyes(table);
  for (const [eye, side] of [[pair, -1], [pair, 1], ...middle.map(one => [one, 1])]) {
    const radius = eye.r * table.long,
      look = way(side * eye.look[0], eye.look[1], eye.look[2]),
      ball = head(side * eye.at[0], eye.at[1], eye.at[2]);
    socketEye(corners, {
      at: ball.map((v, c) => v - look[c] * radius * 0.9),
      r: radius,
      face: look,
      up: squareTo(way(eye.at[0] && side * -0.1, 0.97, 0.16), look),
      side,
      open: eye.open,
      field,
      skin: (at, out) => {
        const { color } = skin(at, out);
        return [...color, LID];
      },
      reach: eye.reach ?? 1.5,
      tilt: eye.tilt,
      droop: eye.droop,
      hood: eye.hood ?? 0.7,
      iris: eye.irisSize ?? 0.93,
      irisColour: colours.eye,
      rim: colours.dead ? undefined : eye.white,
      pupil: eye.pupil,
      pupilColour: colours.pupil,
      edge: [0.012, 0.011, 0.009],
      glint: colours.dead ? null : [0.5, 0.53, 0.58],
      wet: colours.dead ? [30, 0.6, HIDE.slick, 0.1] : WET,
      margin: [90, 0.4, HIDE.grains, 0.5],
      bone: S.head,
      segments: n,
    });
  }
}

/**
 * Draws one tooth or claw into the skin: a horn that is bent, stained at its root and worn pale at its point. Lengths are in the builder's metres.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin it is drawn into.
 * @param {object} horn
 * @param {number[]} horn.root Where it leaves the gum or the toe, [x, y, z]; it is drawn from a fifth of its length deeper.
 * @param {number[]} horn.way The unit way it goes from there.
 * @param {number[]} horn.bend The way its point is bent: a quarter of its length for a bend one long.
 * @param {number} horn.long From root to point.
 * @param {number} horn.thick Half its thickness at the root.
 * @param {number[]} horn.colour Its linear colour at the middle.
 * @param {number} horn.bone The number of the bone it is fast to (`SAURIAN`).
 * @param {number} [horn.sides=6] How many sides it has round.
 * @param {number} [horn.steps=3] How many rings are drawn between each two of its five stations.
 * @param {number} [horn.wet=0.75] How wet it shines, 0 dry to 1.
 * @param {number} [horn.worn=0] How blunt, split and dull use has left it, 0 to 1: a claw, not a fang.
 * @param {number} [horn.flat=0.72] Its thickness the one way as a share of the other: 1 is round.
 */
function tooth(builder, { root, way, bend, long, thick, colour, bone, sides = 6, steps = 3, wet = 0.75, flat = 0.72, worn = 0 }) {
  const at = u => root.map((v, c) => v + way[c] * long * u + bend[c] * long * 0.24 * u * u);
  builder.loft(
    [
      [...at(-0.22), thick * 0.96, thick * flat],
      [...at(0.1), thick, thick * flat],
      [...at(0.55), thick * 0.7, thick * 0.7 * flat],
      [...at(0.86), thick * lerp(0.34, 0.46, worn), thick * lerp(0.34, 0.4, worn) * flat],
      [...at(1 - 0.06 * worn), thick * lerp(0.03, 0.24, worn), thick * lerp(0.03, 0.16, worn)],
    ],
    {
      sides,
      steps,
      up: Math.abs(way[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1],
      // stained at the gum, worn pale at the point
      color: (u, a) => {
        const split = worn * mottle(a * 11 + root[2] * 40, u * 2.5, root[0] * 40);
        return colour.map((v, c) => v * lerp([0.62, 0.52, 0.42][c], 1.08 + 0.9 * worn * u * u, sstep(0.05, 0.6, u)) * (1 - 0.45 * split));
      },
      hide: (u, a) => [a * 9, long * 40 * u, HIDE.horn, wet],
      bones: () => [bone, 0, 1],
    },
  );
}

/**
 * A head of other proportions made from one there is, every line of it moved together.
 *
 * @param {SaurianHead} table The head to begin from; it is not changed.
 * @param {object} shape Shares of the one given, and any other entries of the table, which replace its own.
 * @param {number} [shape.wide=1] How wide it is across.
 * @param {number} [shape.deep=1] How deep up and down.
 * @param {number} [shape.teeth=1] How long and thick its fangs are.
 * @param {number} [shape.snout=1] How much of the muzzle before the eyes is left: under 1 a blunt face.
 * @param {number} [shape.eye=1] How large its eyes are, beyond what the breadth and depth make of them.
 * @returns {SaurianHead} The new table.
 */
function reshapeHead(table, { wide = 1, deep = 1, teeth = 1, eye = 1, snout = 1, ...rest }) {
  const widened = v => v * wide,
    deepened = v => v * deep,
    from = table.eye.at[2],
    // the muzzle drawn in towards the eyes
    drawn = along => (along > from ? from + (along - from) * snout : along),
    mid = Math.sqrt(wide * deep),
    line = rows => rows.map(([x, up, along, r]) => [widened(x), deepened(up), drawn(along), r * mid]),
    stations = rows =>
      rows.map(([along, up, down, half, ...square]) => [drawn(along), deepened(up), deepened(down), widened(half), ...square]),
    set = ([x, up, along]) => [widened(x), deepened(up), drawn(along)],
    nose = table.nose;
  return {
    ...table,
    lipFrom: drawn(table.lipFrom),
    hinge: [table.hinge[0], deepened(table.hinge[1]), table.hinge[2]],
    crown: stations(table.crown),
    jaw: stations(table.jaw),
    flesh: table.flesh.map(line),
    lip: line(table.lip),
    palate: line(table.palate),
    floor: line(table.floor),
    tongue: line(table.tongue),
    throat: line(table.throat),
    thick: table.thick.map(v => v * mid),
    hollows: table.hollows.map(([x, up, along, rx, ry, rz, by]) => [...set([x, up, along]), widened(rx), deepened(ry), rz, by * mid]),
    nose: {
      at: set(nose.at),
      r: [widened(nose.r[0]), deepened(nose.r[1]), nose.r[2] * snout],
      wing: set(nose.wing),
      wingR: [widened(nose.wingR[0]), deepened(nose.wingR[1]), nose.wingR[2]],
      nostril: set(nose.nostril),
      nostrilR: nose.nostrilR.map(v => v * mid),
      ...(nose.open && { open: { ...nose.open, at: set(nose.open.at), r: nose.open.r.map(v => v * mid) } }),
    },
    eye: { ...table.eye, at: set(table.eye.at), r: table.eye.r * mid * eye, socket: table.eye.socket * mid * eye },
    fangs: table.fangs && { ...table.fangs, long: table.fangs.long * teeth, thick: table.fangs.thick * teeth },
    ...rest,
  };
}

export { reshapeHead, hangs, lipAt, lipFront, saurianEyes, saurianFace, saurianSkull, tooth };
