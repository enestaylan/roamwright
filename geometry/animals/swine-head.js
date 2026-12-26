/**
 * A wild boar's head as a table for `beastSkull` (beast-skull.js): a long wedge a third of the beast, straight from the poll to the snout, narrow at
 * the eyes and broad over the jowls, the eyes small and set close under the brow, the snout a rolled disc a sixth as broad as the head is long, the
 * tusks out between the lips. Places are in lengths of the head; the proportions are read from photographs of living boars.
 *
 * @level part
 * @module
 */

/** @type {import('./beast-skull.js').BeastHead} */
const HEAD = {
  long: 0.55,
  slope: 0.62,
  gape: 0.36,
  hinge: [0, -0.1, 0.24],
  lipFrom: 0.8,
  crown: [
    [-0.1, 0.18, -0.26, 0.22],
    [0.05, 0.265, -0.3, 0.245],
    [0.18, 0.28, -0.29, 0.24],
    [0.3, 0.262, -0.25, 0.22],
    [0.41, 0.232, -0.2, 0.188],
    [0.51, 0.198, -0.168, 0.155],
    [0.61, 0.168, -0.148, 0.128],
    [0.72, 0.143, -0.132, 0.108],
    [0.83, 0.122, -0.118, 0.096],
    [0.92, 0.106, -0.1, 0.09],
    [0.975, 0.088, -0.08, 0.078],
  ],
  flesh: [
    // the jowl under its bristles, then the cheek bone that runs out from under the eye
    [
      [0.17, -0.09, 0.06, 0.165],
      [0.185, -0.13, 0.22, 0.155],
      [0.145, -0.125, 0.38, 0.115],
    ],
    [
      [0.225, 0.045, 0.22, 0.07],
      [0.185, 0.02, 0.38, 0.055],
      [0.115, 0.0, 0.56, 0.045],
    ],
    // the brow over each eye
    [
      [0.075, 0.2, 0.42, 0.035],
      [0.135, 0.188, 0.395, 0.034],
      [0.18, 0.15, 0.335, 0.035],
    ],
    // the ridge over the root of the tusk
    [
      [0.075, -0.045, 0.86, 0.045],
      [0.095, -0.05, 0.75, 0.05],
      [0.105, -0.05, 0.64, 0.042],
    ],
    // what the lower lid lies on
    [
      [0.2, 0.085, 0.37, 0.03],
      [0.165, 0.075, 0.425, 0.028],
      [0.12, 0.08, 0.48, 0.026],
    ],
  ],
  thick: [0.14, 0.07, 0.05, 0.05, 0.04],
  hollows: [
    [0.13, 0.08, 0.6, 0.05, 0.06, 0.12, 0.01],
    [0.16, 0.12, 0.47, 0.03, 0.035, 0.04, 0.006],
  ],
  lip: [
    [0.03, -0.098, 0.94, 0.028],
    [0.072, -0.108, 0.87, 0.032],
    [0.098, -0.12, 0.75, 0.037],
    [0.11, -0.128, 0.63, 0.034],
    [0.122, -0.13, 0.53, 0.038],
  ],
  palate: [
    [0, -0.12, 0.89, 0.02],
    [0, -0.13, 0.78, 0.045],
    [0, -0.14, 0.65, 0.055],
    [0, -0.145, 0.53, 0.04],
  ],
  jaw: [
    [0.26, -0.14, -0.33, 0.18],
    [0.4, -0.135, -0.305, 0.15],
    [0.54, -0.13, -0.262, 0.11],
    [0.67, -0.126, -0.228, 0.085],
    [0.79, -0.122, -0.206, 0.07],
    [0.88, -0.12, -0.19, 0.057],
    [0.935, -0.126, -0.165, 0.032],
  ],
  floor: [
    [0, -0.1, 0.83, 0.018],
    [0, -0.105, 0.7, 0.042],
    [0, -0.11, 0.55, 0.05],
  ],
  tongue: [
    [0, -0.135, 0.81, 0.022],
    [0, -0.138, 0.69, 0.032],
    [0, -0.142, 0.54, 0.042],
  ],
  throat: [
    [0, -0.25, 0.56, 0.06],
    [0, -0.3, 0.36, 0.12],
    [0, -0.36, 0.06, 0.22],
  ],
  // the snout ends in a flat disc, broader than it is high, its edge rolled and standing a little proud of the muzzle
  nose: {
    at: [0, 0.008, 0.985],
    r: [0.09, 0.084, 0.026],
    wing: [0.045, 0.012, 0.994],
    wingR: [0.05, 0.066, 0.022],
    nostril: [0.036, 0.004, 1.018],
    nostrilR: [0.017, 0.021, 0.034],
    slit: [
      [0, -0.1, 0.96, 0.005],
      [0, -0.112, 0.92, 0.007],
    ],
  },
  eye: {
    at: [0.166, 0.142, 0.42],
    r: 0.03,
    look: [0.78, 0.16, 0.6],
    open: [0.82, 0.4, 0.36],
    tilt: 0.2,
    pupil: [0.4, 0.36],
    iris: [0.062, 0.03, 0.013],
    irisSize: 0.88,
    socket: 0.026,
    droop: 0.14,
    hood: 0.8,
    deep: 0.16,
    night: 0.7,
    reach: 1.35,
    aside: -0.05,
    lie: { settle: 0.9, soft: 0.12, sink: 0.05, plunge: 0.45, under: 0.95, brim: 0.95 },
    thirdLid: [0.06, 0.032, 0.03],
    lashes: 0.8,
    segments: 22,
  },
  ear: {
    at: [0.2, 0.25, 0.07],
    root: [0.09, 0.08, 0.07],
    hair: { within: 'dark', fringe: 0.17 },
    shell: {
      width: 0.245,
      height: 0.33,
      sunk: -0.055,
      cup: 0.3,
      tip: 0.94,
      lean: 0.06,
      tilt: 0.08,
      slope: 0.45,
      thick: 0.045,
      fur: 0.6,
      up: [0.42, 0.88, -0.1],
      front: [0.42, 0.12, 0.9],
      fold: 1,
      bend: 0,
    },
  },
  // teeth: [across, out, along, how long, how thick]
  upper: [
    [0.016, -0.09, 0.9, 0.02, 0.018],
    [0.066, -0.115, 0.66, 0.03, 0.05],
    [0.07, -0.118, 0.58, 0.03, 0.05],
  ],
  lower: [
    [0.016, -0.128, 0.88, 0.035, 0.018],
    [0.06, -0.135, 0.65, 0.03, 0.045],
    [0.066, -0.138, 0.57, 0.03, 0.045],
  ],
  // each springs from between the lips outward, then up and back: a run of pieces, each [across, up, along, radius]; those of the lower jaw move with it
  tusks: {
    lower: [
      [0.05, -0.158, 0.735, 0.015],
      [0.128, -0.118, 0.768, 0.0185],
      [0.168, -0.03, 0.758, 0.0155],
      [0.172, 0.035, 0.73, 0.01],
      [0.162, 0.078, 0.7, 0.002],
    ],
    upper: [
      [0.1, -0.09, 0.705, 0.02],
      [0.15, -0.082, 0.705, 0.019],
      [0.175, -0.042, 0.695, 0.0135],
      [0.176, -0.004, 0.678, 0.003],
    ],
  },
};

/**
 * The table of a boar's head, the same for every build.
 *
 * @returns {import('./beast-skull.js').BeastHead} The table.
 */
const swineHead = () => HEAD;

export { swineHead };
