/**
 * An ape's head as a table for `beastSkull` (beast-skull.js), and what a build makes of it: how far the muzzle juts, how round the skull is, how the
 * ears are drawn out. Its measure is a chimpanzee's skull (primate-anatomy.js).
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/** @type {import('./beast-skull.js').BeastHead} */
const HEAD = {
  long: 0.3,
  slope: 0.06,
  gape: 0.42,
  hinge: [0, -0.02, 0.3],
  lipFrom: 0.84,
  crown: [
    [-0.09, 0.14, -0.2, 0.2],
    [0.02, 0.3, -0.28, 0.305],
    [0.18, 0.4, -0.32, 0.365],
    [0.36, 0.42, -0.32, 0.375],
    [0.5, 0.385, -0.3, 0.355],
    [0.6, 0.325, -0.28, 0.315],
    [0.675, 0.225, -0.27, 0.27],
    [0.76, 0.11, -0.255, 0.225],
    [0.86, 0.035, -0.24, 0.2],
    [0.95, -0.04, -0.23, 0.165],
    [1.005, -0.1, -0.2, 0.1],
  ],
  flesh: [
    // the bony shelf of the brow, the cheek bones under the eyes, the round of the muzzle over the teeth
    [
      [0.02, 0.265, 0.685, 0.05],
      [0.14, 0.285, 0.695, 0.055],
      [0.25, 0.245, 0.625, 0.05],
      [0.3, 0.15, 0.5, 0.05],
    ],
    [
      [0.12, 0.055, 0.7, 0.05],
      [0.225, 0.06, 0.62, 0.06],
      [0.31, 0.02, 0.46, 0.07],
    ],
    [
      [0.03, -0.1, 0.915, 0.07],
      [0.12, -0.11, 0.87, 0.07],
      [0.18, -0.12, 0.745, 0.075],
    ],
  ],
  thick: [0.05, 0.08, 0.09],
  hollows: [
    // the sockets under the brow
    [0.135, 0.165, 0.76, 0.085, 0.065, 0.07, 0.014],
    [0, 0.17, 0.72, 0.045, 0.06, 0.08, 0.02],
    [0.25, -0.1, 0.55, 0.07, 0.1, 0.1, 0.02],
  ],
  lip: [
    [0.03, -0.185, 0.985, 0.03],
    [0.11, -0.19, 0.945, 0.032],
    [0.175, -0.195, 0.85, 0.032],
    [0.205, -0.2, 0.73, 0.03],
    [0.215, -0.205, 0.63, 0.035],
    [0.2, -0.215, 0.53, 0.045],
  ],
  palate: [
    [0, -0.21, 0.93, 0.025],
    [0, -0.215, 0.84, 0.07],
    [0, -0.22, 0.73, 0.085],
    [0, -0.225, 0.64, 0.05],
  ],
  jaw: [
    [0.3, -0.21, -0.4, 0.2],
    [0.44, -0.21, -0.42, 0.24],
    [0.58, -0.21, -0.43, 0.235],
    [0.72, -0.205, -0.43, 0.215],
    [0.84, -0.2, -0.415, 0.185],
    [0.93, -0.2, -0.37, 0.135],
    [0.965, -0.215, -0.3, 0.07],
  ],
  floor: [
    [0, -0.18, 0.9, 0.022],
    [0, -0.18, 0.78, 0.06],
    [0, -0.185, 0.6, 0.07],
  ],
  tongue: [
    [0, -0.235, 0.88, 0.03],
    [0, -0.235, 0.76, 0.05],
    [0, -0.24, 0.58, 0.06],
  ],
  throat: [
    [0, -0.36, 0.6, 0.08],
    [0, -0.36, 0.42, 0.13],
    [0, -0.36, 0.12, 0.2],
  ],
  nose: {
    at: [0, 0.03, 0.875],
    r: [0.07, 0.035, 0.035],
    wing: [0.05, 0.015, 0.89],
    wingR: [0.036, 0.028, 0.03],
    nostril: [0.036, 0.002, 0.917],
    nostrilR: [0.03, 0.022, 0.019],
  },
  eye: {
    at: [0.14, 0.174, 0.787],
    r: 0.05,
    look: [0.1, -0.02, 0.99],
    open: [0.95, 0.5, 0.42],
    tilt: 0.05,
    pupil: [0.42, 0.42],
    iris: [0.12, 0.05, 0.02],
    socket: 0.045,
    droop: 0.03,
    hood: 0.9,
  },
  ear: {
    at: [0.355, 0.1, 0.32],
    root: [0.05, 0.07, 0.05],
    sunk: -0.09,
    shell: {
      width: 0.25,
      height: 0.33,
      cup: 0.2,
      tip: 1,
      lean: 0.04,
      tilt: 0.05,
      slope: 0.15,
      thick: 0.04,
      fur: 0,
      up: [0.42, 0.9, -0.12],
      front: [0.45, -0.1, 0.88],
      fold: 1,
      bend: 0,
    },
  },
  upper: [
    [0.022, -0.185, 0.955, 0.05, 0.04],
    [0.066, -0.185, 0.945, 0.045, 0.034],
    [0.115, -0.185, 0.905, 0.12, 0.042],
    [0.145, -0.2, 0.8, 0.035, 0.05],
    [0.16, -0.205, 0.71, 0.03, 0.055],
  ],
  lower: [
    [0.02, -0.215, 0.935, 0.05, 0.034],
    [0.06, -0.215, 0.92, 0.05, 0.034],
    [0.095, -0.215, 0.89, 0.09, 0.038],
    [0.13, -0.215, 0.79, 0.035, 0.05],
    [0.145, -0.22, 0.7, 0.03, 0.055],
  ],
};

const tables = new Map();
/**
 * The head of an ape of a build: a small one's face is short under its round skull, and its `ears` are drawn out to a point as far as
 * it says.
 *
 * @param {object} build The animal's build.
 */
function primateHead(build) {
  const key = `${build.great} ${build.head} ${build.points}`;
  let table = tables.get(key);
  if (table) return table;
  const flat = lerp(0.6, 0.84, build.great), // how much of the muzzle stands before the eyes
    from = 0.7,
    short = along => (along > from ? from + (along - from) * flat : along),
    third = list => list.map(([x, up, along, ...rest]) => [x, up, short(along), ...rest]),
    first = list => list.map(([along, ...rest]) => [short(along), ...rest]),
    ear = HEAD.ear.shell,
    nose = HEAD.nose,
    placed = at => third([at])[0];
  table = {
    ...HEAD,
    long: HEAD.long * build.head,
    lipFrom: short(HEAD.lipFrom),
    crown: first(HEAD.crown).map(([along, top, ...rest]) => [along, along < 0.62 ? top * lerp(1.1, 0.96, build.great) : top, ...rest]),
    flesh: HEAD.flesh.map(third),
    hollows: third(HEAD.hollows),
    lip: third(HEAD.lip),
    palate: third(HEAD.palate),
    jaw: first(HEAD.jaw),
    floor: third(HEAD.floor),
    tongue: third(HEAD.tongue),
    throat: third(HEAD.throat),
    nose: { ...nose, at: placed(nose.at), wing: placed(nose.wing), nostril: placed(nose.nostril) },
    eye: { ...HEAD.eye, r: HEAD.eye.r * lerp(1.25, 1, build.great), socket: HEAD.eye.socket * lerp(1.25, 1, build.great) },
    ear: {
      ...HEAD.ear,
      shell: {
        ...ear,
        tip: lerp(ear.tip, 0.12, build.points),
        height: ear.height * lerp(1, 1.75, build.points),
        width: ear.width * lerp(1, 0.95, build.points),
      },
    },
    upper: third(HEAD.upper),
    lower: third(HEAD.lower),
  };
  tables.set(key, table);
  return table;
}

export { primateHead };
