/**
 * Where the hands are of people who read, write, type, eat, listen or do nothing as they rest, and what they have before them: the rows from which
 * pastimes.js works out the arms of each body. A world changes a place here, or adds what else hands do.
 *
 * @level part
 * @module
 */

/** How a hand is held, for the right one: the way its thumb points and the way its back looks. */
export const HELD = {
  flat: [[-0.96, 0, -0.28], [0, 1, 0]], // on a table, on a page, on a key
  rests: [[-0.75, 0.1, -0.65], [0.1, 0.98, 0.1]], // laid down, the fingers across
  props: [[-0.75, 0, 0.6], [0, 1, 0]], // on the ground behind, the fingers outward
  holds: [[0.35, 0.8, 0.45], [0.8, -0.5, 0.3]], // by the edge of an open book, the thumb on the page
  under: [[0.96, 0.1, 0.24], [0.05, -0.86, 0.5]], // what lies on it is held from beneath, the thumb along its edge
  facing: [[-0.1, 0.98, 0.17], [1, 0.1, 0]], // the other hand opposite
  across: [[0, 0.98, 0.2], [0, -0.2, 0.98]], // laid on the other arm
  pen: [[-0.72, 0.5, 0.48], [0.62, 0.76, 0.1]],
}; // prettier-ignore

// Places are told `[out to the hand's own side, up, ahead]`: of the `trunk`, in an upright body of a person's size; of the `lap`, from the top of the thighs `onLap` metres
// before the hips, as they slope; else over the spot itself.
const same = one => ({ left: one, right: one }),
  inLap = (out, up, along, held) => same({ lap: [out, up, along], held }),
  onPage = { place: [0.15, 0.775, 0.5], held: 'flat' },
  behindHead = { place: [0.05, 0.075, -0.42], held: 'under' };

/**
 * What the hands are at. For `lap` (whoever sits), `table` (whoever sits at one), `lie`, `prone` and `lean`, as far as it is done there: each hand's place, where they look, and the thing
 * with its own place and tilt.
 */
export const HANDS = {
  // nothing, on the thighs, in the lap, between the knees, about the shins, on the knees, on one that is drawn up, or behind for the trunk to lean on
  thighs: { lap: { ...inLap(0.13, 0.03, 0.03, 'flat'), onLap: 0.3 } },
  lap: { lap: { left: { lap: [0.02, 0.035, 0], held: 'rests' }, right: { lap: [0.03, 0.065, 0.02], held: 'rests' }, onLap: 0.32 } },
  clasped: { lap: { left: { lap: [0.02, -0.02, 0.1], held: 'facing' }, right: { lap: [0.02, 0.01, 0.12], held: 'facing' }, onLap: 0.42 } },
  round: { lap: { left: { place: [0.0, 0.33, 0.72], held: 'across' }, right: { place: [-0.01, 0.38, 0.72], held: 'across' } } },
  knees: { lap: { left: { place: [0.27, 0.2, 0.55], held: 'rests' }, right: { place: [0.25, 0.22, 0.57], held: 'rests' } } },
  knee: { lap: { left: { place: [0.27, 0.2, 0.52], held: 'rests' }, right: { place: [0.1, 0.55, 0.6], held: 'rests' } } },
  back: { lap: { left: { place: [0.27, 0.085, -0.1], held: 'props' }, right: { place: [0.29, 0.085, -0.06], held: 'props' } } },
  raised: { lap: { left: { trunk: [0.06, 1.98, 0.1], held: 'facing' }, right: { trunk: [0.06, 1.98, 0.1], held: 'facing' } } },
  shins: { lap: { left: { place: [0.1, 0.2, 0.86], held: 'rests' }, right: { place: [0.1, 0.2, 0.86], held: 'rests' } } },
  behind: {
    lie: { left: behindHead, right: behindHead },
    prone: null,
  },
  propped: { prone: { left: { place: [-0.02, 0.05, 1.02], held: 'flat' }, right: { place: [0.02, 0.07, 1.0], held: 'flat' } } },
  folded: {
    lean: {
      left: { trunk: [-0.12, 1.13, 0.2], held: 'across' },
      right: { trunk: [-0.14, 1.19, 0.24], held: 'across' },
    },
  },
  read: {
    // held up off the lap by its lower edge
    lap: { ...inLap(0.14, 0.11, 0.03, 'holds'), onLap: 0.33, thing: { kind: 'book', lap: [0, 0.125, 0.03], tilt: 0.6 } },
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
    lean: { left: { trunk: [0.115, 1.13, 0.33], held: 'under' }, right: { trunk: [0.115, 1.13, 0.33], held: 'under' }, looks: [0, 1.16, 0.36], thing: { kind: 'book', trunk: [0, 1.16, 0.35], tilt: 0.7 } }, // prettier-ignore
  },
  write: {
    lap: {
      left: { lap: [0.12, 0.035, -0.02], held: 'flat' },
      right: { lap: [0.07, 0.05, 0.0], held: 'pen' },
      ...{ onLap: 0.29, thing: { kind: 'notes', lap: [0, 0.012, 0.02], tilt: 0.1 } },
    },
    table: { left: onPage, right: { place: [0.09, 0.785, 0.5], held: 'pen' }, lean: 0.26, looksAt: [0.02, 0.75, 0.52], thing: { kind: 'notes', place: [0.02, 0.746, 0.52], tilt: 0 } }, // prettier-ignore
    prone: {
      left: { place: [0.12, 0.05, 1.0], held: 'flat' },
      right: { place: [0.05, 0.06, 1.02], held: 'pen' },
      ...{ looksAt: [0, 0.02, 1.08], thing: { kind: 'notes', place: [0, 0.012, 1.08], tilt: 0 } },
    },
  },
  type: {
    lap: {
      left: { lap: [0.08, 0.05, -0.03], held: 'flat' },
      right: { lap: [0.08, 0.05, -0.03], held: 'flat' },
      ...{ onLap: 0.33, looksAt: [0, 0.68, 0.68], thing: { kind: 'laptop', lap: [0, 0.006, 0] } },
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
  drink: {
    lap: {
      left: { lap: [0.0, 0.035, -0.07], held: 'rests' },
      right: { lap: [0.09, 0.1, 0.05], held: 'facing' },
      ...{ onLap: 0.26, looks: [0.3, 1.35, 1.2], bites: 'cup', thing: { kind: 'cup', hand: 'right', tilt: -Math.PI / 2 } }, // upright in the fist
    },
    lean: {
      left: { trunk: [-0.12, 1.13, 0.2], held: 'across' },
      right: { trunk: [0.05, 1.2, 0.3], held: 'facing' },
      ...{ bites: 'cup', thing: { kind: 'cup', hand: 'right', tilt: -Math.PI / 2 } },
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
  // asleep, the head on the arms
  doze: {
    table: {
      left: { place: [-0.13, 0.775, 0.5], held: 'flat' },
      right: { place: [-0.09, 0.79, 0.44], held: 'flat' },
      ...{ lean: 0.72, looksAt: [0.04, 0.72, 0.5] },
    },
  },
  listen: {
    lap: { left: { lap: [0.02, 0.035, 0], held: 'rests' }, right: { lap: [0.03, 0.065, 0.02], held: 'rests' }, onLap: 0.32 },
    table: {
      left: { place: [-0.04, 0.785, 0.44], held: 'flat' },
      right: { place: [0.07, 0.785, 0.41], held: 'flat' },
      lean: 0.2,
    },
  },
};
HANDS.read.lap.lean = HANDS.eat.lap.lean = 0.06;
HANDS.phone.lean = { ...HANDS.phone.lap };
HANDS.eat.table = { ...HANDS.eat.lap, lean: 0.14 };
