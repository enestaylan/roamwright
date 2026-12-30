/**
 * Those who keep a place of today going, as looks beside those of its visitors: a gardener, a sweeper in a bright vest, a guard, a cook and a server of a canteen, one behind the bar of a
 * café, one at the till of a shop or a market, one who fills its shelves, a butcher, two at the stand of a club, two from a laboratory in white coats, four who teach and an imam in a gown. These are worn by role or by the `look` of a post (`createPosts`, motion/towns/at-posts.js).
 *
 * ```js
 * const cook = STAFF_LOOKS.find(({ name }) => name === 'cook');
 * ```
 *
 * @level part
 * @need a gardener, a guard, a cook, a sweeper or a teacher dressed for their work
 * @module
 */
import { CROWD_DYE as DYE } from './crowd-weld.js';
import { shoes, wear } from './looks-today.js';

const [INK, WHITE, DENIM, SLATE, MOSS, ORANGE, NAVY] = [0x1d1f24, 0xd9d8d2, 0x2f3d55, 0x3c434c, 0x4b5a3a, 0xc4561a, 0x1f2a3d],
  LAB_COAT = { cloth: 'linen', hem: 0.54, stiff: 0.3, thick: 0.005, folds: 0.6, button: 0xc9c8c2 },
  VEST = { hem: 0.86, sleeve: 0, wide: 1.12, hips: 1.1, deep: 0.004 },
  GOWN = { hem: 0.16, flare: 1.4, cuffs: false, arms: 1.2 };

const member = (name, more) => ({ name, does: [name], waist: 0.018, hairStyle: 'short', age: 0.5, ...more });

/** Rows as of looks-today.js (`TodayLook`), each met only where a world names it. */
export const STAFF_LOOKS = Object.freeze([
  member('gardener', {
    ...{ age: 0.62, beard: 'short', w: 1.05 },
    wears: [shoes('boot', 0x3a2c20), wear('trousers', MOSS), wear('buttoned shirt', 0x8a8f76)],
    has: [['cap', 0x39452e]],
  }),
  member('sweeper', {
    ...{ age: 0.55, w: 1.03 },
    wears: [shoes('boot', INK), wear('trousers', SLATE), wear('crew tee', 0x4a5360), wear('crew tee', ORANGE, VEST)],
    has: [['cap', ORANGE]],
  }),
  member('cleaner', {
    ...{ fem: true, waist: 0.013, h: 0.93, age: 0.5, hairStyle: 'ponytail' },
    wears: [shoes('sneaker', WHITE), wear('trousers', NAVY), wear('crew tee', 0x4f7d86)],
  }),
  member('guard', {
    ...{ age: 0.4, hairStyle: 'crew', w: 1.06 },
    wears: [shoes('oxford', INK), wear('trousers', NAVY), wear('buttoned shirt', 0x9db0c4)],
    has: [['cap', NAVY]],
  }),
  member('cook', {
    ...{ age: 0.5, w: 1.08 },
    wears: [shoes('sneaker', INK), wear('trousers', SLATE), wear('buttoned shirt', WHITE)],
    has: [['skullcap', WHITE]],
  }),
  member('server', {
    ...{ fem: true, waist: 0.014, h: 0.93, age: 0.4, hairStyle: 'ponytail' },
    wears: [shoes('sneaker', INK), wear('trousers', INK), wear('buttoned shirt', WHITE)],
    has: [['skullcap', 0x7d2320]],
  }),
  // who sets up a stage, hangs its lamps and runs its cables, all in black
  member('technician', {
    ...{ age: 0.3, beard: 'short', w: 1.03 },
    wears: [shoes('boot', INK), wear('trousers', INK), wear('crew tee', INK)],
    has: [['cap', INK]],
  }),
  // two of a club or a fair behind their table, in its shirts
  member('steward', {
    ...{ fem: true, waist: 0.011, h: 0.94, age: 0.06, hairStyle: 'long straight' },
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', 0x24507a)],
  }),
  member('helper', {
    ...{ age: 0.08, hairStyle: 'fade' },
    wears: [shoes('sneaker', INK), wear('jeans', 0x59646e), wear('crew tee', 0xd8a13a)],
  }),
  member('cashier', {
    ...{ fem: true, waist: 0.015, h: 0.94, age: 0.45, hairStyle: 'ponytail' },
    wears: [shoes('sneaker', INK), wear('trousers', INK), wear('crew tee', 0x8c1f24)],
  }),
  member('seller', {
    ...{ fem: true, h: 0.96, age: 0.25, hairStyle: 'bob' },
    wears: [shoes('sneaker', INK), wear('jeans', INK), wear('crew tee', SLATE)],
  }),
  member('stocker', {
    ...{ age: 0.3, hairStyle: 'crew' },
    wears: [shoes('sneaker', INK), wear('trousers', SLATE), wear('crew tee', 0x8c1f24)],
  }),
  member('butcher', {
    ...{ age: 0.55, beard: 'stubble', w: 1.1 },
    wears: [shoes('boot', WHITE), wear('trousers', WHITE), wear('buttoned shirt', WHITE)],
    has: [['cap', 0x8c1f24]],
  }),
  member('barista', {
    ...{ age: 0.14, beard: 'stubble' },
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', INK)],
    has: [['cap', INK]],
  }),
  member('shopkeeper', {
    ...{ fem: true, waist: 0.014, h: 0.94, age: 0.44, hairStyle: 'lob' },
    wears: [shoes('flat', INK), wear('trousers', INK), wear('buttoned shirt', 0x8fa6bf)],
    has: [['glasses', 0x4a3222]],
  }),
  // from a laboratory, the coat open over what they came in
  member('man in a white coat', {
    does: ['man in a white coat', 'laboratory'],
    ...{ age: 0.24, beard: 'stubble' },
    wears: [shoes('sneaker', INK), wear('jeans', DENIM), wear('crew tee', DYE), wear('long coat', WHITE, LAB_COAT)],
    has: [['glasses', INK]],
  }),
  member('woman in a white coat', {
    does: ['woman in a white coat', 'laboratory'],
    ...{ fem: true, waist: 0.013, h: 0.94, age: 0.12, hairStyle: 'ponytail' },
    wears: [shoes('sneaker', WHITE), wear('jeans', 0x59646e), wear('crew tee', DYE), wear('long coat', WHITE, LAB_COAT)],
  }),
  member('teacher in a blazer', {
    ...{ age: 0.58, hairStyle: 'receding', grey: true, beard: 'short', belly: 0.012 },
    wears: [shoes('oxford', 0x4a3222), wear('buttoned shirt', 0x9fb2c8, { hem: 0.97 }), wear('trousers', 0x8c7a5e), wear('blazer', NAVY)],
    has: [['glasses', INK]],
  }),
  member('teacher in a shirt', {
    ...{ age: 0.36, hairStyle: 'short', w: 1.03 },
    wears: [shoes('oxford', INK), wear('trousers', SLATE), wear('buttoned shirt', DYE)],
  }),
  member('teacher in a jersey', {
    ...{ fem: true, waist: 0.013, h: 0.93, age: 0.42, hairStyle: 'lob' },
    wears: [shoes('flat', INK), wear('trousers', INK), wear('jersey', DYE)],
    has: [['glasses', INK]],
  }),
  member('teacher in a jacket', {
    ...{ fem: true, waist: 0.013, h: 0.94, age: 0.56, hairStyle: 'lob', grey: true },
    wears: [shoes('flat', 0x4a3222), wear('trousers', SLATE), wear('jersey', WHITE), wear('blazer', SLATE)],
  }),
  member('imam', {
    ...{ age: 0.55, beard: 'short' },
    wears: [shoes('oxford', INK), wear('trousers', INK), wear('buttoned shirt', WHITE), wear('robe', 0x23242a, GOWN)],
    has: [['small turban', WHITE]],
  }),
]);

/** Those of them who stand before a class. */
export const TEACHERS = Object.freeze(STAFF_LOOKS.map(({ name }) => name).filter(name => name.startsWith('teacher ')));

/** Those who come out of a laboratory in its coat. */
export const LAB_COATS = Object.freeze(STAFF_LOOKS.map(({ name }) => name).filter(name => name.endsWith(' in a white coat')));
