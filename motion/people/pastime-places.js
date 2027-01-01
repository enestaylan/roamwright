/**
 * Where the hands are of people who read, write, type, eat, listen or do nothing as they rest, and what they have before them: the rows from which
 * pastimes.js works out the arms of each body. A world changes a place here, or adds what else hands do.
 *
 * @level part
 * @module
 */

import { violinRows } from './ensemble-playing.js';
import { SHAFT_LEAN } from './pastime-grasps.js';

/** How a hand is held, for the right one: the way its thumb points and the way its back looks. */
export const HELD = {
  flat: [[-0.96, 0, -0.28], [0, 1, 0]], // on a table, on a page, on a key
  ahead: [[-0.98, 0, 0.2], [0, 1, 0]], // flat on the ground, the fingers ahead
  rests: [[-0.75, 0.1, -0.65], [0.1, 0.98, 0.1]], // laid down, the fingers across
  props: [[-0.75, 0, 0.6], [0, 1, 0]], // on the ground behind, the fingers outward
  under: [[0.96, 0.1, 0.24], [0.05, -0.86, 0.5]], // what lies on it is held from beneath, the thumb along its edge
  facing: [[-0.1, 0.98, 0.17], [1, 0.1, 0]], // the other hand opposite
  across: [[0, 0.98, 0.2], [0, -0.2, 0.98]], // laid on the other arm
  neck: [[0.93, 0.34, 0.12], [0.34, -0.93, 0]], // closed from below about what goes off to that side
  strings: [[-0.62, 0.78, 0], [0, 0.1, 0.99]], // over the front of what is held before the belly, the fingers down across it
  upper: [[0.24, 0.86, -0.45], [0.89, -0.05, 0.38]], // about the upper end of a shaft that goes down to the other side,
  lower: [[-0.24, 0.86, -0.45], [0.9, 0.35, 0.19]], // and lower on it
  over: [[-1, 0, 0], [0, 0.95, 0.3]], // about a bar that lies across before one
  hangs: [[0, 0.05, 1], [1, 0, 0]], // straight down, with what is carried by its handle
  baton: [[-0.42, 0.67, 0.61], [0.8, 0.6, -0.1]],
  pen: [[-0.72, 0.5, 0.48], [0.62, 0.76, 0.1]],
}; // prettier-ignore

// Places are told `[out to the hand's own side, up, ahead]`: of the `trunk`, in an upright body of a person's size; of the `lap`, from the top of the thighs `onLap` metres
// before the hips, as they slope; else over the spot itself. A hand with a `grasp` of a thing (pastime-grasps.js) needs no place: it goes to where the thing is.
const same = one => ({ left: one, right: one }),
  // The palms meet the keys at different depths. Give each its own reach at either end of its travel.
  keysAt = x => ({
    left: { place: [x, 0.774, 0.468], held: 'flat', grasp: 'keys' },
    right: { place: [x, 0.763, 0.458], held: 'flat', grasp: 'keys' },
  }),
  inLap = (out, up, along, held) => same({ lap: [out, up, along], held }),
  both = grasp => same({ grasp }),
  onPage = { place: [0.15, 0.775, 0.5], held: 'flat' },
  behindHead = { place: [0.05, 0.075, -0.52], held: 'under' };

/**
 * What the hands are at. For `lap` (whoever sits), `table` (whoever sits at one), `lie`, `prone` and `lean` (whoever stands or walks does it so too), as far as it is done there: each hand's place (`null`: it does as it did), where they look, and the thing
 * with its own place and tilt, or the `hand` grasp it hangs in; `leaves`, whether the right hand turns pages of it; `reach`, the place that hand goes to now and then; `pen`, where on it a pen or fork comes down, and `also`, which; `next`, where the left hand goes now and then.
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
  // at a rite: the right over the left before the body, on the knees of one who bows, flat on the ground beside the head
  before: { upright: { left: { trunk: [0.03, 1.07, 0.17], held: 'across' }, right: { trunk: [0.01, 1.1, 0.2], held: 'across' } } },
  onKnees: { bow: same({ place: [0.13, 0.52, 0.13], held: 'rests' }) },
  beside: { low: same({ place: [0.2, 0.03, 0.75], held: 'ahead' }) },
  read: {
    // held up off the lap by its edges
    lap: { leaves: true, ...both('page'), onLap: 0.33, thing: { kind: 'bookInHand', lap: [0, 0.13, 0.03], tilt: 0.6 } },
    table: {
      leaves: true,
      left: { place: [0.17, 0.77, 0.46], held: 'flat' },
      right: { place: [0.19, 0.77, 0.42], held: 'flat' },
      ...{ lean: 0.22, looksAt: [0, 0.75, 0.52], thing: { kind: 'book', place: [0, 0.748, 0.52], tilt: 0 } },
    },
    lie: { leaves: true, ...both('page'), looks: [0, 1.36, 0.45], thing: { kind: 'bookInHand', trunk: [0, 1.36, 0.45], tilt: 1.1 } },
    prone: {
      leaves: true,
      left: { place: [0.13, 0.05, 1.0], held: 'flat' },
      right: { place: [0.15, 0.05, 1.03], held: 'flat' },
      ...{ looksAt: [0, 0.02, 1.1], thing: { kind: 'book', place: [0, 0.012, 1.08], tilt: 0 } },
    },
    lean: { leaves: true, ...both('page'), looks: [0, 1.16, 0.36], thing: { kind: 'bookInHand', trunk: [0, 1.16, 0.35], tilt: 0.7 } },
  },
  write: {
    lap: {
      left: { lap: [0.12, 0.035, -0.02], held: 'flat' },
      ...{ right: { grasp: 'pen' }, pen: [0.06, 0.006, 0.02], also: 'pen' },
      ...{ onLap: 0.29, thing: { kind: 'notes', lap: [0, 0.012, 0.02], tilt: 0.1 } },
    },
    table: {
      ...{ left: onPage, right: { grasp: 'pen' }, pen: [0.06, 0.006, 0.02], also: 'pen' },
      ...{ lean: 0.26, looksAt: [0.02, 0.75, 0.52], thing: { kind: 'notes', place: [0.02, 0.746, 0.52], tilt: 0 } },
    },
    prone: {
      left: { place: [0.12, 0.05, 1.0], held: 'flat' },
      ...{ right: { grasp: 'pen' }, pen: [0.05, 0.006, 0.02], also: 'pen' },
      ...{ looksAt: [0, 0.02, 1.08], thing: { kind: 'notes', place: [0, 0.012, 1.08], tilt: 0 } },
    },
  },
  violin: {
    lap: { prepare: violinRows, left: { grasp: 'fingerboard' }, right: { grasp: 'bow' } },
  },
  conduct: {
    lean: {
      left: { trunk: [0.35, 1.34, 0.43], held: 'facing', grasp: 'flat' },
      right: { trunk: [0.24, 1.41, 0.54], held: 'baton', grasp: 'baton' },
      thing: { kind: 'baton', hand: 'baton' },
      looks: [0, 1.42, 3],
    },
  },
  piano: {
    table: {
      ...keysAt(0.088),
      across: keysAt(0.274),
      lean: 0.13,
      looksAt: [0, 0.72, 0.56],
    },
  },
  type: {
    lap: {
      left: { lap: [0.08, 0.05, -0.03], held: 'flat', grasp: 'keys' },
      right: { lap: [0.08, 0.05, -0.03], held: 'flat', grasp: 'keys' },
      ...{ onLap: 0.33, looksAt: [0, 0.68, 0.68], thing: { kind: 'laptop', lap: [0, 0.006, 0] } },
    },
    table: {
      left: { place: [0.085, 0.79, 0.5], held: 'flat', grasp: 'keys' },
      right: { place: [0.085, 0.79, 0.5], held: 'flat', grasp: 'keys' },
      ...{ lean: 0.16, looksAt: [0, 0.86, 0.68], thing: { kind: 'laptop', place: [0, 0.748, 0.55], tilt: 0 } },
    },
    prone: {
      left: { place: [0.09, 0.06, 1.0], held: 'flat', grasp: 'keys' },
      right: { place: [0.09, 0.06, 1.0], held: 'flat', grasp: 'keys' },
      ...{ looksAt: [0, 0.13, 1.2], thing: { kind: 'laptop', place: [0, 0.012, 1.06], tilt: 0 } },
    },
  },
  eat: {
    lap: {
      ...both('bread'),
      ...{ looks: [0, 0.95, 0.7], bites: true, thing: { kind: 'bread', trunk: [0, 1.17, 0.31], tilt: 0.75, hand: 'bread' } },
    },
  },
  drink: {
    lap: {
      left: { lap: [0.0, 0.035, -0.07], held: 'rests' },
      right: { lap: [0.09, 0.1, 0.05], held: 'facing', grasp: 'cup' },
      ...{ onLap: 0.26, looks: [0.3, 1.35, 1.2], bites: true, thing: { kind: 'cup', hand: 'cup' } }, // upright in the fist
    },
    lean: {
      left: null,
      right: { trunk: [0.05, 1.2, 0.3], held: 'facing', grasp: 'cup' },
      ...{ bites: true, thing: { kind: 'cup', hand: 'cup' } },
    },
  },
  phone: {
    // in one hand, whose thumb goes over the glass; the other lies in the lap, on the belly, on the ground
    lap: {
      left: { lap: [0.05, 0.035, -0.04], held: 'rests' },
      ...{ right: { grasp: 'phone' }, onLap: 0.28, thing: { kind: 'phone', trunk: [0.05, 1.21, 0.32], tilt: 0.75, hand: 'phone' } },
    },
    lean: {
      left: null,
      ...{ right: { grasp: 'phone' }, thing: { kind: 'phone', trunk: [0.04, 1.24, 0.32], tilt: 0.75, hand: 'phone' } },
    },
    lie: {
      left: { trunk: [-0.02, 1.08, 0.135], held: 'across' },
      ...{ right: { grasp: 'phone' }, thing: { kind: 'phone', trunk: [0.03, 1.42, 0.42], tilt: 1.2, hand: 'phone' } },
    },
    prone: {
      left: { place: [0.05, 0.05, 1.0], held: 'flat' },
      ...{
        right: { grasp: 'phone' },
        looksAt: [0, 0.15, 1.08],
        thing: { kind: 'phone', place: [0.05, 0.13, 1.08], tilt: 0.9, hand: 'phone' },
      },
    },
  },
  dine: {
    table: {
      left: { place: [0.21, 0.775, 0.48], held: 'flat' },
      ...{ right: { grasp: 'pen' }, pen: [0.05, 0.06, -0.03], also: 'fork' },
      ...{ lean: 0.22, looksAt: [0.05, 0.77, 0.59], bites: true, thing: { kind: 'meal', place: [0, 0.746, 0.56], tilt: 0 } },
    },
  },
  play: {
    // a guitar on the thigh, its neck to the left
    lap: {
      ...{ left: { trunk: [0.34, 1.306, 0.322], held: 'neck', grasp: 'neck' }, next: [0.42, 1.336, 0.332] },
      ...{ right: { trunk: [0.12, 1.15, 0.315], held: 'strings' }, looks: [-0.2, 1.2, 0.4], lean: 0.05 },
      thing: { kind: 'guitar', trunk: [0, 1.16, 0.235], tilt: 0 },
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
// What is done on one's feet with a shaft in both hands, the end of it on the ground before one, and at a counter.
const withShaft = kind => ({
  lean: {
    left: { trunk: [0.053, 0.861, 0.459], held: 'lower', grasp: 'shaft' },
    right: { trunk: [0.072, 1.308, 0.225], held: 'upper', grasp: 'shaft' },
    ...{ lean: SHAFT_LEAN, looks: [0.1, 0.7, 0.9], thing: { kind, trunk: [0, 1.05, 0.36], tilt: 0 } },
  },
});
HANDS.sweep = withShaft('broom');
HANDS.rake = withShaft('rake');
HANDS.serve = {
  lean: {
    left: { trunk: [0.17, 1.0, 0.34], held: 'flat' },
    right: { trunk: [0.12, 1.13, 0.36], held: 'facing', grasp: 'shaft' },
    ...{ lean: 0.1, looks: [0, 0.95, 0.5], thing: { kind: 'ladle', hand: 'shaft' } },
  },
};
// Among books: at a shelf, one hand on its way along the backs; over one that lies open on a table, or in both hands; and at the page a friend holds.
HANDS.browse = {
  lean: {
    ...{ left: null, right: null, reach: { trunk: [0.13, 1.36, 0.47], held: 'facing' } },
    looks: [0, 1.36, 0.8],
  },
};
HANDS.leaf = {
  lean: HANDS.read.lean,
  bend: {
    leaves: true,
    left: { place: [0.24, 0.775, 0.36], held: 'flat' },
    ...{ right: { place: [0.12, 0.785, 0.46], held: 'flat' }, looksAt: [0, 0.77, 0.53] },
  },
};
// One hand braces the barrel while the other rolls its dials.
HANDS.unlock = {
  bend: {
    left: { place: [0.066, 0.839, 0.42], held: 'over', grasp: 'shaft' },
    right: { place: [0.021, 0.854, 0.416], held: 'over', grasp: 'shaft' },
    looksAt: [0, 0.834, 0.42],
  },
};
HANDS.point = {
  lean: {
    ...{ left: null, right: null, reach: { trunk: [0.02, 1.2, 0.45], held: 'facing' } },
    looks: [0, 1.15, 0.5],
  },
};
// what whoever bends over a table leans on
HANDS.edge = { bend: { left: { place: [0.27, 0.775, 0.34], held: 'flat' }, right: { place: [0.27, 0.775, 0.34], held: 'flat' } } };
// With the telephone up before the eyes, its glass to them.
HANDS.picture = {
  lean: {
    left: null,
    ...{ right: { grasp: 'phone' }, thing: { kind: 'phone', trunk: [0.04, 1.47, 0.4], tilt: 1.45, hand: 'phone' } },
    looks: [0, 1.5, 2],
  },
};
// At an easel: a brush held far back, its tip on the canvas.
HANDS.paint = {
  lean: {
    left: null,
    ...{ right: { trunk: [0.13, 1.3, 0.4], held: 'pen', grasp: 'pen' }, also: 'brush' },
    looks: [0.05, 1.36, 0.7],
  },
};
// Before a class: the hands open before one, and up at the board.
HANDS.teach = {
  lean: {
    left: { trunk: [0.1, 1.04, 0.27], held: 'facing' },
    right: { trunk: [0.15, 1.14, 0.35], held: 'facing' },
    looks: [0, 1.5, 3],
  },
};
HANDS.board = {
  lean: {
    left: null,
    ...{ right: { trunk: [0.1, 1.5, 0.42], held: 'pen', grasp: 'pen' }, also: 'pen' },
    looks: [0.08, 1.56, 0.6],
  },
};
// The other hand stays on the desk or the lap while a listener asks for the floor.
const raised = { trunk: [0.24, 1.91, 0.14], held: 'facing' };
HANDS.ask = {
  lap: { ...HANDS.listen.lap, right: raised, looks: [0, 1.65, 4] },
  table: { left: HANDS.listen.table.left, right: raised, looks: [0, 1.65, 4] },
};
HANDS.eat.lean = { ...HANDS.eat.lap };
HANDS.read.lap.lean = HANDS.eat.lap.lean = 0.06;
HANDS.eat.table = { ...HANDS.eat.lap, lean: 0.14 };
// Before a shelf, behind a till, and on the way from one to the other: hands on a trolley's bar, or a basket or a bag in one of them.
const heldLow = kind => ({
  lean: { left: null, right: { trunk: [0.25, 0.87, 0.05], held: 'hangs', grasp: 'shaft' }, thing: { kind, hand: 'shaft' } },
});
HANDS.choose = {
  lean: {
    ...{ left: null, right: { trunk: [0.05, 1.2, 0.31], held: 'facing', grasp: 'cup' } },
    ...{
      reach: { trunk: [0.13, 1.36, 0.52], held: 'facing', grasp: 'cup' },
      looks: [0.03, 1.22, 0.34],
      thing: { kind: 'tin', hand: 'cup' },
    },
  },
};
// from one thing before one to another: along the coats of a rail, over the keys of a machine
HANDS.pick = {
  lean: {
    ...{ left: null, right: { trunk: [0.2, 1.16, 0.48], held: 'flat' } },
    ...{ reach: { trunk: [-0.04, 1.22, 0.52], held: 'flat' }, looks: [0.05, 1.12, 0.6], lean: 0.04 },
  },
};
// out of the carton at one's belt onto the shelf
HANDS.fill = {
  lean: {
    left: { trunk: [0.16, 1.02, 0.36], held: 'flat' },
    right: { trunk: [0.1, 1.04, 0.36], held: 'facing', grasp: 'cup' },
    ...{
      reach: { trunk: [0.1, 1.38, 0.53], held: 'facing', grasp: 'cup' },
      lean: 0.08,
      looks: [0, 1.15, 0.5],
      thing: { kind: 'tin', hand: 'cup' },
    },
  },
};
HANDS.scan = {
  lean: {
    left: { trunk: [0.24, 1.02, 0.34], held: 'flat' },
    right: { trunk: [0.24, 1.08, 0.42], held: 'facing', grasp: 'cup' },
    ...{
      reach: { trunk: [-0.06, 1.06, 0.44], held: 'facing', grasp: 'cup' },
      lean: 0.12,
      looks: [0, 0.95, 0.5],
      thing: { kind: 'tin', hand: 'cup' },
    },
  },
};
/** How far before whoever pushes a trolley its bar is, and how high, metres, for one of a person's size. */
export const PUSHED = Object.freeze({ ahead: 0.4, high: 1.02 });
const onBar = { trunk: [0.19, PUSHED.high, PUSHED.ahead], held: 'over', grasp: 'shaft' };
HANDS.push = { lean: { left: onBar, right: onBar, lean: 0.07, thing: { kind: 'trolley', place: [0, 0, PUSHED.ahead] } } };
HANDS.basket = heldLow('basket');
HANDS.carry = heldLow('carrier');
