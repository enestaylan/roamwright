/**
 * A cat's head as a table for `beastSkull` (beast-skull.js), from a house cat's to a tiger's: both ends are measured (feline-anatomy.js), and a build
 * between them is the mean of the two. Places are in lengths of the head.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * A number, a list or a table of them, between a house cat's (`t` 0) and a great cat's (1).
 *
 * @param {any} b The great cat's.
 * @returns {any} The same kind of thing as was given.
 */
const between = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => between(v, b[i], t)) : typeof a === 'number' ? lerp(a, b, t) : a);

const SMALL = {
    long: 0.41,
    hinge: [0, -0.12, 0.36],
    lipFrom: 0.82,
    slope: 0.26,
    crown: [
      [-0.05, 0.14, -0.17, 0.17],
      [0.08, 0.27, -0.26, 0.28],
      [0.22, 0.355, -0.31, 0.345],
      [0.36, 0.4, -0.32, 0.375],
      [0.5, 0.38, -0.29, 0.375],
      [0.61, 0.33, -0.23, 0.33],
      [0.68, 0.28, -0.18, 0.235],
      [0.74, 0.225, -0.16, 0.135],
      [0.8, 0.178, -0.14, 0.11],
      [0.87, 0.125, -0.13, 0.11],
      [0.94, 0.07, -0.11, 0.1],
      [0.985, 0.03, -0.09, 0.065],
    ],
    flesh: [
      // the cheek under its fur, and the bone over it that runs in under the eye
      [
        [0.3, -0.03, 0.3, 0.13],
        [0.325, -0.06, 0.44, 0.135],
        [0.255, -0.085, 0.62, 0.115],
        [0.185, -0.085, 0.77, 0.085],
      ],
      [
        [0.33, 0.1, 0.46, 0.075],
        [0.3, 0.055, 0.62, 0.055],
        [0.215, 0.0, 0.735, 0.05],
        [0.14, -0.01, 0.84, 0.05],
      ],
      // the brow
      [
        [0.1, 0.258, 0.7, 0.035],
        [0.2, 0.264, 0.68, 0.04],
        [0.29, 0.205, 0.61, 0.045],
      ],
      // the whisker pad
      [
        [0.06, -0.055, 0.96, 0.066],
        [0.098, -0.07, 0.935, 0.08],
        [0.135, -0.08, 0.85, 0.075],
      ],
      // what the lower lid lies on
      [
        [0.28, 0.09, 0.665, 0.035],
        [0.225, 0.085, 0.71, 0.035],
        [0.18, 0.085, 0.725, 0.03],
      ],
    ],
    thick: [0.12, 0.08, 0.08, 0.03, 0.03],
    hollows: [
      [0, 0.235, 0.76, 0.05, 0.07, 0.1, 0.012],
      [0.12, 0.08, 0.83, 0.045, 0.06, 0.07, 0.007],
    ],
    lip: [
      [0.02, -0.125, 0.985, 0.034],
      [0.07, -0.142, 0.96, 0.04],
      [0.115, -0.165, 0.905, 0.04],
      [0.145, -0.185, 0.83, 0.042],
      [0.165, -0.195, 0.75, 0.05],
    ],
    palate: [
      [0, -0.17, 0.94, 0.02],
      [0, -0.19, 0.86, 0.045],
      [0, -0.205, 0.74, 0.062],
      [0, -0.21, 0.62, 0.045],
    ],
    jaw: [
      [0.36, -0.16, -0.33, 0.2],
      [0.5, -0.17, -0.335, 0.185],
      [0.63, -0.18, -0.325, 0.15],
      [0.75, -0.185, -0.315, 0.12],
      [0.85, -0.17, -0.318, 0.092],
      [0.925, -0.16, -0.308, 0.072],
      [0.968, -0.17, -0.268, 0.042],
    ],
    floor: [
      [0, -0.155, 0.86, 0.02],
      [0, -0.16, 0.76, 0.05],
      [0, -0.165, 0.62, 0.06],
    ],
    tongue: [
      [0, -0.19, 0.84, 0.026],
      [0, -0.19, 0.75, 0.038],
      [0, -0.195, 0.6, 0.05],
    ],
    throat: [
      [0, -0.27, 0.68, 0.07],
      [0, -0.29, 0.5, 0.13],
      [0, -0.32, 0.2, 0.18],
    ],
    nose: {
      at: [0, -0.01, 0.985],
      r: [0.05, 0.038, 0.034],
      wing: [0.034, -0.018, 0.982],
      wingR: [0.026, 0.026, 0.028],
      nostril: [0.035, -0.022, 1.01],
      nostrilR: [0.016, 0.0065, 0.018],
      slit: [
        [0, -0.035, 1.026, 0.006],
        [0, -0.08, 1.028, 0.009],
        [0, -0.13, 1.029, 0.011],
      ],
      leather: [0.02, -0.052, 0.05, 0.012],
    },
    eye: {
      at: [0.208, 0.168, 0.766],
      r: 0.11,
      look: [0.27, 0.2, 0.94],
      open: [0.8, 0.47, 0.44],
      tilt: 0.28,
      pupil: [0.09, 0.54],
      iris: [0.3, 0.27, 0.05],
      socket: 0.088,
      lean: 0.05,
      droop: 0.13,
      hood: 0.35,
    },
    // teeth: [across, out, along, how long, how thick]
    upper: [
      [0.018, -0.145, 0.96, 0.016, 0.012],
      [0.05, -0.145, 0.95, 0.02, 0.014],
      [0.074, -0.135, 0.915, 0.06, 0.028],
      [0.115, -0.17, 0.79, 0.045, 0.05],
    ],
    lower: [
      [0.02, -0.195, 0.93, 0.014, 0.011],
      [0.052, -0.195, 0.91, 0.065, 0.03],
      [0.095, -0.2, 0.76, 0.045, 0.045],
    ],
    whiskers: {
      pads: [
        [0.075, -0.045, 0.99, 3, 0.32],
        [0.07, -0.075, 1.0, 4, 0.12],
        [0.07, -0.105, 0.995, 4, -0.08],
        [0.075, -0.135, 0.98, 3, -0.3],
      ],
      step: [0.026, -0.003, -0.036],
      long: [0.26, 0.66],
      half: 0.0022,
      colour: [0.85, 0.83, 0.78],
      brow: [0.14, 0.3, 0.7, 4, 0.27],
    },
    ear: { at: [0.275, 0.3, 0.37], root: [0.13, 0.08, 0.08] },
  },
  GREAT = {
    long: 0.375,
    hinge: [0, -0.15, 0.32],
    lipFrom: 0.84,
    slope: 0.2,
    crown: [
      [-0.05, 0.15, -0.2, 0.2],
      [0.08, 0.28, -0.3, 0.31],
      [0.22, 0.375, -0.33, 0.36],
      [0.36, 0.425, -0.32, 0.36],
      [0.48, 0.42, -0.27, 0.33],
      [0.56, 0.37, -0.22, 0.28],
      [0.62, 0.305, -0.2, 0.215],
      [0.68, 0.245, -0.19, 0.165],
      [0.76, 0.2, -0.18, 0.15],
      [0.86, 0.178, -0.17, 0.15],
      [0.94, 0.15, -0.15, 0.145],
      [0.985, 0.09, -0.12, 0.11],
    ],
    flesh: [
      [
        [0.285, -0.06, 0.16, 0.145],
        [0.3, -0.1, 0.32, 0.15],
        [0.255, -0.12, 0.54, 0.125],
        [0.2, -0.11, 0.72, 0.1],
      ],
      [
        [0.3, 0.1, 0.36, 0.08],
        [0.265, 0.075, 0.52, 0.06],
        [0.19, 0.03, 0.67, 0.055],
        [0.13, -0.005, 0.82, 0.065],
      ],
      [
        [0.105, 0.31, 0.58, 0.036],
        [0.165, 0.3, 0.585, 0.038],
        [0.235, 0.245, 0.53, 0.038],
      ],
      [
        [0.068, -0.045, 0.955, 0.092],
        [0.13, -0.06, 0.92, 0.12],
        [0.17, -0.09, 0.79, 0.1],
      ],
      // a great cat's lies on the cheekbone: nothing of its own shows here
      [
        [0.13, 0.05, 0.4, 0.03],
        [0.1, 0.05, 0.43, 0.03],
        [0.07, 0.05, 0.45, 0.03],
      ],
    ],
    thick: [0.13, 0.08, 0.09, 0.035, 0.03],
    hollows: [
      [0, 0.24, 0.72, 0.06, 0.09, 0.14, 0.004],
      [0.12, 0.1, 0.74, 0.045, 0.07, 0.09, 0.006],
    ],
    lip: [
      [0.03, -0.142, 0.985, 0.038],
      [0.1, -0.175, 0.94, 0.052],
      [0.16, -0.195, 0.84, 0.048],
      [0.19, -0.22, 0.73, 0.042],
      [0.2, -0.235, 0.63, 0.048],
    ],
    palate: [
      [0, -0.185, 0.93, 0.025],
      [0, -0.21, 0.84, 0.055],
      [0, -0.225, 0.7, 0.075],
      [0, -0.235, 0.57, 0.05],
    ],
    jaw: [
      [0.32, -0.2, -0.37, 0.22],
      [0.46, -0.205, -0.37, 0.2],
      [0.6, -0.21, -0.36, 0.165],
      [0.74, -0.215, -0.35, 0.14],
      [0.87, -0.185, -0.355, 0.12],
      [0.95, -0.17, -0.345, 0.095],
      [0.99, -0.172, -0.29, 0.06],
    ],
    floor: [
      [0, -0.18, 0.88, 0.025],
      [0, -0.19, 0.75, 0.06],
      [0, -0.195, 0.58, 0.07],
    ],
    tongue: [
      [0, -0.225, 0.86, 0.034],
      [0, -0.225, 0.75, 0.05],
      [0, -0.23, 0.57, 0.065],
    ],
    throat: [
      [0, -0.27, 0.6, 0.07],
      [0, -0.31, 0.42, 0.14],
      [0, -0.37, 0.14, 0.2],
    ],
    nose: {
      at: [0, 0.042, 1.0],
      r: [0.074, 0.05, 0.042],
      wing: [0.047, 0.034, 1.0],
      wingR: [0.038, 0.036, 0.036],
      nostril: [0.054, 0.026, 1.033],
      nostrilR: [0.02, 0.0085, 0.018],
      slit: [
        [0, 0.015, 1.047, 0.01],
        [0, -0.065, 1.055, 0.013],
        [0, -0.14, 1.045, 0.016],
      ],
      leather: [0.078, -0.018, 0.08, 0.014],
    },
    eye: {
      at: [0.17, 0.212, 0.67],
      r: 0.066,
      look: [0.34, 0.2, 0.92],
      open: [0.8, 0.36, 0.39],
      tilt: 0.34,
      pupil: [0.19, 0.19],
      iris: [0.42, 0.25, 0.05],
      socket: 0.054,
      lean: 0,
      droop: 0.16,
      hood: 0.4,
    },
    upper: [
      [0.0225, -0.165, 0.965, 0.0208, 0.0168],
      [0.0625, -0.165, 0.955, 0.026, 0.0196],
      [0.092, -0.15, 0.915, 0.09, 0.042],
      [0.144, -0.195, 0.78, 0.0585, 0.07],
    ],
    lower: [
      [0.025, -0.235, 0.935, 0.021, 0.0154],
      [0.068, -0.235, 0.91, 0.0975, 0.042],
      [0.125, -0.24, 0.76, 0.0675, 0.063],
    ],
    whiskers: {
      pads: [
        [0.095, -0.025, 0.99, 3, 0.25],
        [0.1, -0.06, 0.995, 4, 0.08],
        [0.1, -0.095, 0.995, 4, -0.1],
        [0.1, -0.13, 0.98, 3, -0.3],
      ],
      step: [0.026, -0.003, -0.042],
      long: [0.22, 0.52],
      half: 0.0019,
      colour: [0.85, 0.83, 0.78],
      brow: [0.12, 0.3, 0.61, 4, 0.2],
    },
    ear: { at: [0.27, 0.29, 0.25], root: [0.12, 0.07, 0.08] },
  },
  EAR_SMALL = {
    up: [0.2, 0.95, -0.2],
    width: 0.44,
    height: 0.37,
    cup: 0.27,
    tip: 0.6,
    lean: 0.06,
    tilt: 0.03,
    slope: 0.3,
    thick: 0.03,
    fur: 0.5,
  },
  EAR_GREAT = {
    up: [0.4, 0.89, -0.18],
    width: 0.31,
    height: 0.225,
    cup: 0.32,
    tip: 1,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.2,
    thick: 0.045,
    fur: 0.75,
  },
  EAR_WAYS = { front: [0.36, 0.2, 0.92], fold: 1, bend: 0 };

// A great cat's own proportions lie on that table: where its nose is drawn out from and its brow stands, and how far the brow and the bridge part.
const NOSE_FROM = 0.62,
  WIDE_TO = 0.8,
  BROW = { along: 0.55, wide: 0.17, up: 0.05 },
  BRIDGE = { along: 0.74, wide: 0.12, up: 0.035 },
  OWN = 1e3; // tables are told apart to a thousandth

const tables = new Map();
const LISTS = [
    ...['long', 'slope', 'crown', 'flesh', 'thick', 'hollows', 'lip', 'palate', 'jaw', 'floor', 'tongue', 'throat', 'upper', 'lower'],
    ...['hinge', 'lipFrom'],
  ],
  GROUPS = ['nose', 'eye', 'ear', 'whiskers'];

// Moves a head's points to its own proportions: `muzzle` how long it is before the eyes, `skull` how broad behind them, `stop` how steep the step between.
function ownFace(table, { muzzle, skull, stop }) {
  const swell = (along, { along: at, wide, up }) => up * Math.exp(-(((along - at) / wide) ** 2)),
    ahead = along => along + (muzzle - 1) * Math.max(0, along - NOSE_FROM),
    broad = along => lerp(skull, 1, sstep(NOSE_FROM, WIDE_TO, along)),
    raised = along => (stop - 1) * (swell(along, BROW) - swell(along, BRIDGE)),
    // the top of the head goes with its brow and its bridge, what is under the eyes stays
    placed = ([x, up, along, ...rest]) => [x * broad(along), up + raised(along) * sstep(0, 0.2, up), ahead(along), ...rest];
  table.crown = table.crown.map(([along, top, foot, half]) => [ahead(along), top + raised(along), foot, half * broad(along)]);
  table.jaw = table.jaw.map(([along, top, foot, half]) => [ahead(along), top, foot, half * broad(along)]);
  table.flesh = table.flesh.map(rows => rows.map(placed));
  for (const name of ['hollows', 'lip', 'palate', 'floor', 'tongue', 'throat', 'upper', 'lower']) table[name] = table[name].map(placed);
  for (const name of ['at', 'wing', 'nostril']) table.nose[name] = placed(table.nose[name]);
  table.nose.slit = table.nose.slit.map(placed);
  table.eye.at[0] *= broad(table.eye.at[2]);
  table.ear.at = placed(table.ear.at);
  table.whiskers.pads = table.whiskers.pads.map(placed);
  table.whiskers.brow = placed(table.whiskers.brow);
  table.lipFrom = ahead(table.lipFrom);
}

/**
 * The head of a cat.
 *
 * @param {{ great: number, muzzle: number, skull: number, stop: number }} p Its build: `great` from a house cat's head (0) to a tiger's (1), and of a great
 *   one its own proportions against the tiger's, each 1 there.
 * @returns {import('./beast-skull.js').BeastHead} Its table, one for all of a build.
 */
function felineHead({ great, muzzle, skull, stop }) {
  const own = great > 0.5,
    key = [great, ...(own ? [muzzle, skull, stop] : [])].map(v => Math.round(v * OWN)).join();
  let table = tables.get(key);
  if (table) return table;
  table = { gape: 0.42 };
  for (const name of LISTS) table[name] = between(SMALL[name], GREAT[name], great);
  for (const name of GROUPS)
    table[name] = Object.fromEntries(Object.keys(SMALL[name]).map(key => [key, between(SMALL[name][key], GREAT[name][key], great)]));
  Object.assign(table.eye, {
    irisSize: 0.84,
    deep: 0.16,
    night: 0.8,
    reach: 1.16,
    aside: -0.08,
    lie: { settle: 0.9, soft: 0.12, sink: 0.05, plunge: 0.45, under: 0.86, brim: lerp(0.6, 0.9, great) },
    thirdLid: [0.12, 0.06, 0.055],
  });
  table.ear.hair = true;
  table.ear.shell = {
    ...EAR_WAYS,
    ...Object.fromEntries(Object.keys(EAR_SMALL).map(key => [key, between(EAR_SMALL[key], EAR_GREAT[key], great)])),
  };
  for (const row of table.whiskers.pads) row[3] = Math.round(row[3]);
  table.whiskers.brow[3] = Math.round(table.whiskers.brow[3]);
  if (own) ownFace(table, { muzzle, skull, stop });
  tables.set(key, table);
  return table;
}

export { between, felineHead };
