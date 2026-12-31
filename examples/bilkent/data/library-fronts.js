/**
 * The library screens and the shallow clay work over the south steps. The two fans, the swept wings and the cross-hatching
 * follow north/16. The branches hide the ends, and the spacing of the ridges there is inferred.
 * @module
 */
const WHITE = 0xfffefa;

/** White lights in pairs in the folds of the stone, four abreast on the returns of the drum. */
export const lattice = { width: 0.86, every: 2.35, sill: 0.16, head: 3.18, frame: WHITE, panes: [2, 7], bar: 0.062, sunk: 0.21 };

/** Finely ribbed shafts engaged in the wall beside the passage and between the south windows. */
export const shaft = { kind: 'fluted', engaged: true, broad: 1.8, flutes: 48 };

const ribs = [0, 1, 2, 3];
const relief = {
  left: 1.2,
  bottom: 7.57,
  surface: 'stone',
  colour: 0xbb7d4e,
  runs: [
    ...[3.9, 9.85].flatMap(x => [
      {
        line: [
          [x, 0.32],
          [x, 2.1],
        ],
        width: 0.16,
        out: 0.17,
      },
      ...[-2, -1, 0, 1, 2].map(i => ({
        line: [
          [x + i * 0.08, 2.03],
          [x + i * 0.32, 2.57],
        ],
        width: 0.11,
        out: 0.13,
      })),
      {
        line: [
          [x - 0.69, 2.61],
          [x + 0.69, 2.61],
        ],
        width: 0.13,
        out: 0.15,
      },
    ]),
    ...ribs.flatMap(i => [
      {
        line: [
          [0.15, 1.59 - i * 0.16],
          [1.12, 1.36 - i * 0.16],
          [2.1, 1.48 - i * 0.16],
          [3.65, 1.67 - i * 0.16],
        ],
        out: 0.085 + i * 0.008,
      },
      {
        line: [
          [4.1, 1.8 - i * 0.16],
          [4.8, 1.99 - i * 0.16],
          [5.55, 1.92 - i * 0.16],
          [6.22, 1.56 - i * 0.16],
        ],
        out: 0.11,
      },
      {
        line: [
          [5.9 + i * 0.32, 1.98],
          [6.12 + i * 0.32, 1.16 + i * 0.07],
          [6.62 + i * 0.31, 0.72 + i * 0.13],
          [7.34 + i * 0.24, 0.43 + i * 0.14],
        ],
        width: 0.22,
        out: 0.14 + i * 0.009,
      },
      {
        line: [
          [10.1, 1.78 - i * 0.17],
          [10.91, 2.02 - i * 0.17],
          [11.93, 1.76 - i * 0.17],
          [13.64, 0.84 - i * 0.17],
        ],
        out: 0.11,
      },
      {
        line: [
          [1.13 + i * 0.34, 0.42],
          [1.29 + i * 0.34, 1.76],
        ],
        width: 0.21,
        out: 0.16,
      },
    ]),
    {
      line: [
        [3.99, 0.29],
        [4.64, 0.45],
        [5.25, 0.78],
        [5.64, 1.19],
      ],
      width: 0.24,
      out: 0.15,
    },
    {
      line: [
        [4.12, 1.05],
        [4.61, 0.92],
        [5.23, 0.85],
      ],
      width: 0.16,
      out: 0.12,
    },
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => ({
      line: [
        [7.43 + i * 0.25, 0.45],
        [7.43 + i * 0.25, 1.22],
      ],
      out: 0.075,
    })),
    ...ribs.map(i => ({
      line: [
        [7.23, 0.52 + i * 0.2],
        [9.61, 0.52 + i * 0.2],
      ],
      out: 0.105,
    })),
  ],
};

// Distances along the south wall, from the passage. The leftmost eight metres lead to the centre of the glass doors.
const south = [1.14, 2.82, 4.06, 11.96, 13.74, 15.4, 17.1, 18.8, 21.9, 23.6, 25.3, 27, 28.7, 31.8, 33.5, 35.2];
const east = [2.05, 3.36, 6.15, 7.46, 10.25, 11.56, 14.35, 15.66, 18.45, 19.76, 22.55, 23.86, 26.65, 27.96, 30.75];
const folds = { width: 0.8, out: 0.32, slant: 0.22 };
/** The upper wall above the door stays solid behind the relief. */
export const screens = [
  {
    near: [11.65, 22.93],
    windows: { at: south },
    piers: { ...folds, at: [16.25, 17.95, 22.75, 24.45, 26.15, 27.85, 32.65, 34.35] },
    reliefs: [relief],
  },
  { near: [11.65, 22.93], storeys: [2], windows: { at: [...south, { at: 8, width: 6.1, panes: [7, 3] }] } },
  { near: [11.65, 22.93], storeys: [3], windows: { at: south.filter(x => x > 15) } },
  {
    near: [40.8, 6],
    windows: { at: east },
    piers: { ...folds, width: 1.5, out: 0.4, at: [4.75, 8.85, 12.95, 17.05, 21.15, 25.25, 29.35] },
  },
];
