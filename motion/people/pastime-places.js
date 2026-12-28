/**
 * Where the hands are of people who read, write, type, eat, listen or do nothing as they rest, and what they have before them: the rows from which
 * pastimes.js works out the arms of each body. A world changes a place here, or adds what else hands do.
 *
 * @level part
 * @module
 */

/** How a hand is held, for the right one: the way its thumb points and the way its back looks. */
export const HELD = {
  flat: [[-0.97, 0, 0.24], [0, 1, 0]], // on a table, on a page, on a key
  under: [[-0.1, 0.15, 0.98], [0.35, -0.94, 0]], // what lies on it is held from beneath
  facing: [[-0.1, 0.98, 0.17], [1, 0.1, 0]], // the other hand opposite
  pen: [[-0.72, 0.5, 0.48], [0.62, 0.76, 0.1]],
}; // prettier-ignore

// Places are told `[out to the hand's own side, up, ahead]`: of the `trunk`, in an upright body of a person's size; else over the spot itself.
const lap = { left: { trunk: [0.115, 1.03, 0.33], held: 'under' }, right: { trunk: [0.115, 1.03, 0.33], held: 'under' } },
  onPage = { place: [0.15, 0.775, 0.5], held: 'flat' },
  behindHead = { place: [0.05, 0.075, -0.42], held: 'under' };

/**
 * What the hands are at. For `lap` (whoever sits), `knees` (whoever sits on the ground or a step with them drawn up), `table` (whoever sits at one), `lie`, `prone` and `lean`, as far as it is done there: each hand's place, where they look, and the thing
 * with its own place and tilt.
 */
export const HANDS = {
  knees: { lap: { left: { place: [0.27, 0.25, 0.62], held: 'flat' }, right: { place: [0.25, 0.27, 0.64], held: 'flat' } } },
  behind: {
    lie: { left: behindHead, right: behindHead },
    prone: null,
  },
  propped: { prone: { left: { place: [-0.02, 0.05, 1.02], held: 'flat' }, right: { place: [0.02, 0.07, 1.0], held: 'flat' } } },
  folded: {
    lean: {
      left: { trunk: [-0.1, 1.14, 0.2], held: 'facing' },
      right: { trunk: [-0.12, 1.17, 0.235], held: 'facing' },
    },
  },
  read: {
    knees: {
      left: { place: [0.12, 0.52, 0.52], held: 'under' },
      right: { place: [0.12, 0.52, 0.52], held: 'under' },
      ...{ looksAt: [0, 0.55, 0.56], thing: { kind: 'book', place: [0, 0.545, 0.55], tilt: 0.55 } },
    },
    lap: { ...lap, looks: [0, 1.06, 0.36], thing: { kind: 'book', trunk: [0, 1.06, 0.34], tilt: 0.62 } },
    table: {
      left: { place: [0.17, 0.77, 0.46], held: 'flat' },
      right: { place: [0.19, 0.77, 0.42], held: 'flat' },
      ...{ lean: 0.22, looksAt: [0, 0.75, 0.52], thing: { kind: 'book', place: [0, 0.748, 0.52], tilt: 0 } },
    },
    lie: {
      left: { trunk: [0.115, 1.34, 0.42], held: 'under' },
      right: { trunk: [0.115, 1.34, 0.42], held: 'under' },
      ...{ looks: [0, 1.36, 0.45], thing: { kind: 'book', trunk: [0, 1.36, 0.45], tilt: 1.1 } },
    },
    prone: {
      left: { place: [0.13, 0.05, 1.0], held: 'flat' },
      right: { place: [0.15, 0.05, 1.03], held: 'flat' },
      ...{ looksAt: [0, 0.02, 1.1], thing: { kind: 'book', place: [0, 0.012, 1.08], tilt: 0 } },
    },
    lean: { ...lap, left: { trunk: [0.115, 1.13, 0.33], held: 'under' }, right: { trunk: [0.115, 1.13, 0.33], held: 'under' }, looks: [0, 1.16, 0.36], thing: { kind: 'book', trunk: [0, 1.16, 0.35], tilt: 0.7 } }, // prettier-ignore
  },
  write: {
    knees: {
      left: { place: [0.13, 0.5, 0.5], held: 'flat' },
      right: { place: [0.06, 0.53, 0.5], held: 'pen' },
      ...{ looksAt: [0, 0.5, 0.56], thing: { kind: 'notes', place: [0, 0.485, 0.55], tilt: 0.3 } },
    },
    lap: {
      left: { trunk: [0.13, 1.0, 0.31], held: 'flat' },
      right: { trunk: [0.06, 1.02, 0.35], held: 'pen' },
      ...{ looks: [0, 1.0, 0.36], thing: { kind: 'notes', trunk: [0, 0.975, 0.33], tilt: 0.32 } },
    },
    table: { left: onPage, right: { place: [0.09, 0.785, 0.5], held: 'pen' }, lean: 0.26, looksAt: [0.02, 0.75, 0.52], thing: { kind: 'notes', place: [0.02, 0.746, 0.52], tilt: 0 } }, // prettier-ignore
    prone: {
      left: { place: [0.12, 0.05, 1.0], held: 'flat' },
      right: { place: [0.05, 0.06, 1.02], held: 'pen' },
      ...{ looksAt: [0, 0.02, 1.08], thing: { kind: 'notes', place: [0, 0.012, 1.08], tilt: 0 } },
    },
  },
  type: {
    knees: {
      left: { place: [0.085, 0.53, 0.5], held: 'flat' },
      right: { place: [0.085, 0.53, 0.5], held: 'flat' },
      ...{ looksAt: [0, 0.6, 0.7], thing: { kind: 'laptop', place: [0, 0.485, 0.55], tilt: 0.12 } },
    },
    lap: {
      left: { trunk: [0.08, 1.04, 0.31], held: 'flat' },
      right: { trunk: [0.08, 1.04, 0.31], held: 'flat' },
      ...{ looks: [0, 1.1, 0.5], thing: { kind: 'laptop', trunk: [0, 1.0, 0.34], tilt: 0.1 } },
    },
    table: {
      left: { place: [0.085, 0.79, 0.5], held: 'flat' },
      right: { place: [0.085, 0.79, 0.5], held: 'flat' },
      ...{ lean: 0.16, looksAt: [0, 0.86, 0.68], thing: { kind: 'laptop', place: [0, 0.748, 0.55], tilt: 0 } },
    },
    prone: {
      left: { place: [0.09, 0.06, 1.0], held: 'flat' },
      right: { place: [0.09, 0.06, 1.0], held: 'flat' },
      ...{ looksAt: [0, 0.13, 1.2], thing: { kind: 'laptop', place: [0, 0.012, 1.06], tilt: 0 } },
    },
  },
  eat: {
    lap: {
      left: { trunk: [0.04, 1.13, 0.3], held: 'facing' },
      right: { trunk: [0.05, 1.13, 0.3], held: 'facing' },
      ...{ looks: [0, 0.95, 0.7], bites: true, thing: { kind: 'bread', hand: 'right' } },
    },
  },
  phone: {
    lap: {
      left: { trunk: [0.03, 1.13, 0.29], held: 'facing' },
      right: { trunk: [0.03, 1.13, 0.29], held: 'facing' },
      ...{ looks: [0, 1.17, 0.32], thing: { kind: 'phone', trunk: [0, 1.175, 0.32], tilt: 0.85 } },
    },
    lie: {
      left: { trunk: [0.03, 1.38, 0.4], held: 'facing' },
      right: { trunk: [0.03, 1.38, 0.4], held: 'facing' },
      ...{ looks: [0, 1.42, 0.43], thing: { kind: 'phone', trunk: [0, 1.42, 0.43], tilt: 1.2 } },
    },
    prone: {
      left: { place: [0.03, 0.1, 1.03], held: 'facing' },
      right: { place: [0.03, 0.1, 1.03], held: 'facing' },
      ...{ looksAt: [0, 0.15, 1.08], thing: { kind: 'phone', place: [0, 0.15, 1.08], tilt: 0.9 } },
    },
  },
  dine: {
    table: {
      left: { place: [0.21, 0.775, 0.44], held: 'flat' },
      right: { place: [0.08, 0.87, 0.45], held: 'pen' },
      ...{ lean: 0.2, looksAt: [0.05, 0.77, 0.55], bites: 'fork', thing: { kind: 'meal', place: [0, 0.746, 0.52], tilt: 0 } },
    },
  },
  listen: {
    knees: { left: { place: [0.03, 0.36, 0.67], held: 'flat' }, right: { place: [0.01, 0.38, 0.67], held: 'flat' } },
    lap: {
      left: { trunk: [-0.02, 0.985, 0.3], held: 'flat' },
      right: { trunk: [0.03, 1.01, 0.3], held: 'flat' },
    },
    table: {
      left: { place: [-0.04, 0.785, 0.44], held: 'flat' },
      right: { place: [0.07, 0.785, 0.41], held: 'flat' },
      lean: 0.2,
    },
  },
};
HANDS.read.lap.lean = HANDS.eat.lap.lean = 0.06;
HANDS.eat.knees = {
  ...HANDS.eat.lap,
  left: { place: [0.05, 0.6, 0.5], held: 'facing' },
  right: { place: [0.055, 0.6, 0.5], held: 'facing' },
};
HANDS.phone.lean = { ...HANDS.phone.lap };
HANDS.eat.table = { ...HANDS.eat.lap, lean: 0.14 };
