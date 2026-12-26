/**
 * The head of a clawed beast (a cat, a bear, a rat) or of a reptile as parts of a field (creature-field.js), from a table of its own measurements: the crown, the
 * cheeks, the brow and the socket, the muzzle with its lips and its nose, and the lower jaw hanging open on its hinge with the mouth between.
 * A table's lengths are the head's own: 1 is from the back of the skull to the tip of the nose.
 *
 * ```js
 * const head = { long: 0.42, slope: 0.5, gape: 0.4, hinge: [0, -0.1, 0.2] }; // of the beast's build, as `poll`, where its neck meets the skull
 * const place = beastHeadFrame({ poll: [1.05, 0.8] }, head);
 * place(0, 0.1, 0.6); // on the bridge of the nose, however the head hangs
 * place(...hung(head, 0, -0.1, 0.8)); // on the lower jaw, which is sculpted open
 * ```
 *
 * @level part
 * @need a thing set on a beast's head, by the head's own lengths
 * @module
 */
import { BONE } from '../../motion/animals/quadruped-rig.js';

/**
 * @typedef {object} BeastHead Places are [across, out from the line of the face, along it]; a spindle's have a radius after them.
 * @property {number} long The head's length in withers heights.
 * @property {number} slope How far the line of the face falls from level, radians.
 * @property {number} gape The jaw is sculpted hanging open by this much, so that its lips and its mouth are whole; its bone shuts it.
 * @property {number[]} hinge The jaw's hinge.
 * @property {number} lipFrom From where along it the muzzle moves with the lip.
 * @property {number[][]} crown Stations [along, top, foot, half-width] of the upper head.
 * @property {number[][][]} flesh Spindles laid on it: the cheeks, the brow.
 * @property {number[]} [thick] How far each of those melts in.
 * @property {number[][]} hollows [across, out, along, half-sizes x3, depth]: what is sunk (more than 0) or raised.
 * @property {number[][]} lip The upper lip, from beside the nose to the corner of the mouth.
 * @property {number[][]} [palate] The roof of the mouth, cut out.
 * @property {number[][]} [jaw] Stations of the lower jaw, as it lies when shut.
 * @property {number[][]} [floor] The mouth's floor, cut out, and
 * @property {number[][]} [tongue] what lies in it.
 * @property {number[][]} throat
 * @property {{ at: number[], r: number[], wing: number[], wingR: number[], nostril: number[], nostrilR: number[], slit?: number[][], leather?: number[],
 *   open?: { at: number[], look: number[], r: [number, number], turn: number, lean?: number } }} nose
 * @property {{ at: number[], r: number, look: number[], open: number[], tilt: number, pupil: number[], iris: number[], irisSize?: number, white?: number[], socket: number,
 *   droop?: number, hood?: number, reach?: number }} eye As creature-eye.js has them; `white` is the ball's own colour round an iris of a small `irisSize`.
 * @property {object[]} [middleEyes] More eyes, one each in the middle of the face: what each has of its own over `eye`, its `at` and its `look` above all.
 * @property {{ at: number[], root: number[], shell: object, hair?: boolean | import('./ear-hair.js').EarFur }} [ear] `hair`: what grows in its cup and round its rim.
 * @property {number[][]} [upper] Teeth: [across, out, along, how long, how thick], and
 * @property {number[][]} [lower] of the lower jaw, as it lies when shut.
 * @property {{ upper: number[][], lower: number[][] }} [tusks] A tusk of each jaw outside the lips, a run of pieces, as it lies when shut.
 */

/**
 * The frame of a head hung from the poll: (across, out from the face, along it) to a point of the body, in withers heights.
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} headTable The table of its head (`BeastHead`).
 * @returns {(x: number, up: number, along: number) => number[]} The frame.
 */
function beastHeadFrame(landmarks, headTable) {
  const k = headTable.long,
    c = Math.cos(headTable.slope),
    s = Math.sin(headTable.slope);
  return (x, up, along) => [x * k, landmarks.poll[0] + (up * c - along * s) * k, landmarks.poll[1] + (up * s + along * c) * k];
}

/**
 * Where a point of the body is on that head: writes [across, out from the face, along it] into `out`.
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} headTable The table of its head (`BeastHead`).
 * @returns {(x: number, y: number, z: number, out: number[]) => number[]} The other way round.
 */
function beastHeadPlace(landmarks, headTable) {
  const k = headTable.long,
    c = Math.cos(headTable.slope),
    s = Math.sin(headTable.slope);
  return (x, y, z, out) => {
    const dy = (y - landmarks.poll[0]) / k,
      dz = (z - landmarks.poll[1]) / k;
    out[0] = x / k;
    out[1] = dy * c + dz * s;
    out[2] = dz * c - dy * s;
    return out;
  };
}

/**
 * A point of the lower jaw as it lies when shut, where it is while the jaw hangs open as it is sculpted.
 *
 * @param {number} x Across; `up` out from the face's line and `along` along it, in the head's own lengths.
 * @param {number} up
 * @param {number} along
 * @param {object} headTable The table of its head (`BeastHead`).
 * @returns {number[]} The point.
 */
function hung(headTable, x, up, along) {
  const u = up - headTable.hinge[1],
    a = along - headTable.hinge[2],
    c = Math.cos(headTable.gape),
    s = Math.sin(headTable.gape);
  return [x, headTable.hinge[1] + u * c - a * s, headTable.hinge[2] + a * c + u * s];
}

/**
 * All the eyes of a head: the pair, told once, and after it those that stand alone in the middle of the face.
 *
 * @param {BeastHead} headTable The table of its head.
 * @returns {object[]} Each as the table's `eye` is told.
 */
const headEyes = ({ eye, middleEyes = [] }) => [eye, ...middleEyes.map(own => ({ ...eye, droop: 0, tilt: 0, ...own }))];

/**
 * A clawed beast's head as parts of its body's field: the crown, the muzzle, the jaw hung open, the lips and the ears' roots.
 *
 * @param {object} landmarks The landmarks.
 * @param {BeastHead} headTable The table of its head.
 * @param {{ head: number, jaw: number, lip: number, neck3: number }} [bones] What it moves with, on another skeleton than the quadruped's.
 * @returns {object[]} The parts.
 */
function beastSkull(landmarks, headTable, bones = BONE) {
  const toBody = beastHeadFrame(landmarks, headTable),
    k = headTable.long,
    { head, jaw, lip } = bones,
    on = ([x, up, along, r]) => [...toBody(x, up, along), r * k],
    under = ([x, up, along, r]) => [...toBody(...hung(headTable, x, up, along)), r * k],
    ball = (at, r, rest = {}) => ({ ball: toBody(...at), r: r.map(v => v * k), tilt: headTable.slope, ...rest }),
    station = (place, along, top, foot, w, above = 2.15, below = 2.15) => {
      const mid = (top + foot) / 2,
        c = toBody(...place(0, mid, along));
      return [c[1], c[2], (top - mid) * k, (mid - foot) * k, w * k, above, below];
    },
    nose = headTable.nose;
  return [
    {
      loft: headTable.crown.map(s => station((...at) => at, ...s)),
      k: 0.12 * k,
      bone: headTable.crown.map(([along]) => (along < headTable.lipFrom ? head : lip)),
    },
    ...headTable.flesh.map((points, i) => ({ muscle: points.map(on), k: (headTable.thick?.[i] ?? 0.09) * k, bone: head })),
    ...headTable.hollows.map(([x, up, along, a, b, c, by]) => ({
      swell: toBody(x, up, along),
      r: [a * k, b * k, c * k],
      by: -by * k,
      tilt: headTable.slope,
    })),
    ...headEyes(headTable).map(({ at: [ex, eu, ea], r, socket, aside = 0.1 }) =>
      ball([ex && ex + aside * r, eu, ea + 0.1 * r], [socket, 0.94 * socket, 1.1 * socket], { cut: true, k: 0.018 * k }),
    ),
    { muscle: headTable.lip.map(on), k: 0.05 * k, bone: headTable.lip.map(([, , along]) => (along < headTable.lipFrom ? head : lip)) },
    ...(headTable.palate ? [{ muscle: headTable.palate.map(on), cut: true, k: 0.02 * k }] : []),
    ball(nose.at, nose.r, { k: 0.026 * k, bone: lip }),
    ball(nose.wing, nose.wingR, { k: 0.02 * k, bone: lip }),
    ...(nose.open ? [] : [ball(nose.nostril, nose.nostrilR, { cut: true, k: 0.009 * k, yaw: 0.35 })]), // one that is `open` is drawn on the skin (beast-nostrils.js)
    ...(nose.slit ? [{ muscle: nose.slit.map(on), cut: true, k: 0.012 * k }] : []),
    ...(headTable.jaw
      ? [{ loft: headTable.jaw.map(s => station((...at) => hung(headTable, ...at), ...s, 2.4, 2.2)), k: 0.04 * k, bone: jaw }]
      : []),
    ...(headTable.floor ? [{ muscle: headTable.floor.map(under), cut: true, k: 0.018 * k }] : []),
    ...(headTable.tongue ? [{ muscle: headTable.tongue.map(under), k: 0.012 * k, bone: jaw }] : []),
    {
      muscle: headTable.throat.map((p, i) => (i < headTable.throat.length - 1 && headTable.jaw ? under(p) : on(p))),
      k: 0.14 * k,
      bone: headTable.throat.map((_, i) => (i < headTable.throat.length - 1 && headTable.jaw ? jaw : bones.neck3)),
    },
    ...(headTable.ear
      ? [
          ball([headTable.ear.at[0] - 0.01, headTable.ear.at[1] - 0.06, headTable.ear.at[2] - 0.05], headTable.ear.root, {
            k: 0.1 * k,
            bone: head,
          }),
        ]
      : []),
  ];
}

export { beastHeadFrame, beastHeadPlace, beastSkull, headEyes, hung };
