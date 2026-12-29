/**
 * What stands across a way in and lets one through at a time: a case with three arms that turn, or with panes that slide aside, and a place to hold a card to.
 *
 * ```js
 * import { armGate } from 'roamwright/geometry/props/gate-parts.js';
 *
 * armGate(into, {}); // the way is at its right, as one goes towards -z
 * armGate(into, { closed: 'pane', pane: 0.45 }); // a library's
 * armGate(into, { closed: 'none', shown: 0xb8402c }); // the last of a row, or one that is out of use
 * ```
 *
 * @level part
 * @need a turnstile with three arms, a card gate of a library, a station or a sports hall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

/** A case beside a way, with what closes that. Joints: `top`; `reader`, where a card is held; `way`, the middle of the floor of the way. */
export const armGate = definePart(
  'armGate',
  {
    wide: [0.26, 0.08, 1, 'm'], // of the case
    long: [1.1, 0.2, 3, 'm'], // along the way
    high: [0.98, 0.4, 1.8, 'm'],
    closed: ['arms'], // or 'pane', 'none'
    arm: [0.5, 0.1, 1.5, 'm'], // how far an arm reaches into the way
    pane: [0.42, 0.1, 1.2, 'm'], // how far a pane does
    way: [0.9, 0.3, 2, 'm'], // the way's breadth
    color: [STEEL],
    lid: [0x2a2d30], // of its top
    shown: [0x4fae5b], // the light on it: go; null for none
  },
  (into, own) => {
    const { wide, long, high, closed, arm, pane, way, color, lid, shown, detail } = own,
      half = wide / 2,
      hub = high * 0.8;
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-half, 0, -long / 2 + 0.06], [half, high - 0.03, long / 2 - 0.06]);
      if (closed !== 'arms') return;
      // three arms on a slanting hub: one across the way, two down out of it
      casing([half, hub - 0.09, -0.09], [half + 0.06, hub + 0.05, 0.09]);
      const far = half + 0.05;
      tube([[far, hub - 0.02, 0], [far + arm, hub, 0]], { thick: 0.036 }); // prettier-ignore
      for (const side of [-1, 1]) tube([[far, hub - 0.04, 0], [far + arm * 0.28, hub - arm * 0.62, side * arm * 0.6]], { thick: 0.036 }); // prettier-ignore
    });
    within(
      into,
      'polished',
      own,
      builder =>
      timber(builder, [0, high - 0.015, -long / 2], [0, high - 0.015, long / 2], { wide: wide + 0.02, thick: 0.03, across: [1, 0, 0], ease: detail ? 0 : 0.004, step: Infinity, end: 1 }, C(lid)), // prettier-ignore
    );
    if (closed === 'pane')
      within(into, 'clear', own, builder => builder.box(half + pane / 2, high * 0.28, 0, pane, high * 0.6, 0.012, [0.8, 0.88, 0.9]));
    if (shown !== null)
      within(into, 'glow', own, builder => builder.box(0, high + 0.0005, long * 0.32, wide * 0.42, 0.004, wide * 0.42, C(shown)));
    return {
      top: standAt(own, [0, high, 0], wide, long),
      reader: standAt(own, [0, high, long * 0.32], wide, wide),
      way: standAt(own, [half + way / 2, 0, 0], way, long),
    };
  },
);
