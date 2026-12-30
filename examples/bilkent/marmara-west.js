/**
 * Marmara's west entrance courts, measured from the middle of the diagonal under the eave.
 * Both plans show the glass square to the hall. Only the roof and cellar follow the full diagonal.
 *
 * @module
 */
const SOUTH = [1.8, 2.85],
  POINT = [-1.8, -2.85],
  NORTH = [1.1, -46.65],
  END = [[1.7, -57.15], [22.1, -60.55]], // prettier-ignore
  RETURN = [[21.4, 12.75], [11.7, 15.15], SOUTH]; // prettier-ignore

/** The unbroken perimeter under the fold and around the kitchen below. */
export const perimeter = [...RETURN, POINT, NORTH, ...END];

const southBack = [1.8, -2.85],
  nearSteps = [0.67, -40.15],
  northBack = [3.5, -40.15],
  farBack = [3.5, -46.15],
  pastSteps = [1.07, -46.15];

/** Both public floors have the same full-height recesses. */
export const hallOutline = [...RETURN, southBack, POINT, nearSteps, northBack, farBack, pastSteps, ...END];

const entrance = {
  wide: 1.15,
  high: 2.3,
  leaves: 2,
  look: { color: 0x393b3a, panes: true },
  glazed: {
    wide: 5,
    high: 6.6,
    across: 4,
    up: [2.4, 2.1, 2.1],
    frame: 0x373a38,
    coat: 0x293330,
    doors: [0.125, 0.375, 0.625, 0.875],
  },
};
/** The four pairs of leaves under each gallery. */
export const southDoor = { ...entrance, name: 'main', at: [1.8, 0] };
/** The four pairs above the steps from the square. */
export const northDoor = { ...entrance, name: 'north', at: [3.5, -43.15] };

const slate = { y: 0.035, thick: 0.15, surface: 'flags', colour: 0x474c53, wear: 0.45 };
/** Slate laid over the exposed cellar top, the full width of the steps at the north. */
export const landings = [
  // A 5 cm nose over the diagonal keeps the slate fascia clear of the cellar facing.
  { ...slate, outline: [[1.8, 2.945], southBack, [-1.86, -2.85]] },
  { ...slate, outline: [[0.52, -39.64], [0.63, -39.64], nearSteps, northBack, farBack, pastSteps, NORTH, [0.07, -46.62]] }, // prettier-ignore
];

/** Pipes beside the ATM and between the window groups, from the flags up to the straight eave. */
export const westPipes = {
  thing: 'drainpipe',
  spills: false,
  high: 8.03,
  color: 0x3c4041,
  places: [-3.17, -13.24, -24.95, -39.73].map(z => [(z + 2.85) * -0.0662 - 1.8, z, -Math.PI / 2 - 0.066]),
};

const SLOT = { group: 1, width: 0.45, sill: 1.5, head: 3.25, panes: [1, 1] };

/** Windows in groups from the north reveal. The doors carry their own glazing. */
export const westFronts = [
  ...[[1.8, 0], [0, -2.85], [1.9, -40.15], [3.5, -43], [2, -46.15]].map(near => ({ near, windows: null })), // prettier-ignore
  { near: [1.3, -51], storeys: [1], windows: { ...SLOT, at: [3.1, 8.5], sill: 0.75, head: 3.25 } },
  { near: [1.3, -51], storeys: [2], windows: { ...SLOT, at: [3.1, 5.5, 7.9], sill: 1 } },
  { near: [0, -2.85], storeys: [2], windows: { ...SLOT, at: [2.2], sill: 0.2 } },
  { near: [-0.4, -24], storeys: [2], windows: { at: [2.9, 4, 5.1, 7.5, 10.4, 11.5, 14.5, 16.7, 17.9, 19.1, 21.7, 24.8, 25.9, 29.7, 30.8, 32.6, 34.4, 35.5], ...SLOT } }, // prettier-ignore
  {
    near: [-0.4, -24],
    storeys: [1],
    windows: {
      ...{ at: [{ at: 3.5, width: 0.5 }, 5.5, { at: 7.9, width: 0.5 }, 9.9, { at: 12.1, width: 0.5 }, 14, { at: 16.5, width: 0.5 }, 18.5, { at: 20.9, width: 0.5 }, { at: 22.5, width: 1.9 }, { at: 24.5, width: 0.5 }, { at: 25.7, width: 1.15 }], group: 1 }, // prettier-ignore
      ...{ width: 1.5, sill: 0.03, head: 3.2, panes: [2, 2] },
    },
  },
  { near: [6.7, 9], storeys: [2], windows: { at: [1.3, { at: 3.6, width: 0.45, sill: 0.2, head: 3.25 }, 9.4, 10.6], ...SLOT } },
  { near: [6.7, 9], storeys: [1], windows: { at: [{ at: 2.3, width: 0.6, sill: 0.4, head: 2.7 }], group: 1 } },
  { near: [16.5, 14], windows: null },
];
