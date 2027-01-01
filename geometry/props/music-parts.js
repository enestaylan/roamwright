/**
 * What music is made at and kept in: an instrument with keys, whether it stands on three legs under its open lid, upright along a wall or on crossed bars; the
 * stand its notes lie on; and the case, of any outline, an instrument is carried in. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { deskStand, keyed, keyboardPlaces, shapedCase } from 'roamwright/geometry/props/music-parts.js';
 *
 * const into = new GeometryBuilder();
 * keyed(into, { long: 2.7, lid: 0.7 }); // for a concert
 * const { stool, player, high } = keyboardPlaces({ long: 2.7 }); // the stool and player face -z
 * keyed(into, { form: 'upright', wide: 1.45, high: 1.2, color: 0x5a3320 }); // against the wall of a practice room
 * keyed(into, { form: 'crossed', keys: 61, wide: 1 }); // on crossed bars, for a band
 * deskStand(into, { high: 1.2, sheet: true });
 * shapedCase(into, { long: 1.35, wide: 0.48, waist: 0.72, neck: 0.36, leans: 0.12 }); // a violoncello's
 * ```
 *
 * @level part
 * @need a piano, a grand piano, an organ's or a synthesiser's keyboard, a music stand, a case for a violin, a guitar or a cello
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, OVER, standAt, UNDER, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { flatPiece } from './timber.js';

const LACQUER = 0x14130f,
  WIRE = 0xb9b4a4,
  DISPLAY = 0x5fa6b8,
  BRASS = 0xb08d3c,
  PLATE = 0x9c7a34, // the cast plate under its strings
  FELT = 0x7c1f22,
  IVORY = 0xf1ede0,
  EBONY = 0x17150f,
  PAPER = 0xf3f0e4,
  INK = 0x4a4844,
  LEATHERED = 0x23262b,
  RAISED = new Set([1, 3, 6, 8, 10]), // the keys of an octave that stand up between the others
  RIM = 0.035, // metres
  KEY_LONG = 0.15,
  KEY_HIGH = 0.72; // metres over the floor

const smooth = t => t * t * (3 - 2 * t),
  mix = (a, b, t) => a + (b - a) * t;

/** A frame turned about an axis through a place of a part's own. */
const turnedAt = (own, [x, y, z], axis, angle) => {
  const frame = new Matrix4()[`makeRotation${axis}`](angle).setPosition(x, y, z);
  return { ...own, at: own.at ? own.at.clone().multiply(frame) : frame };
};

// The outline of a case with strings of all lengths, from above, +z before +x: straight on the long strings' side, drawn in along the short ones'.
function wingOutline(half, front, back, detail) {
  const steps = [10, 6, 3][detail],
    deep = front - back,
    tail = half * 0.08,
    from = front - deep * 0.26,
    to = back + deep * 0.13,
    points = [[half, front]];
  for (let i = 0; i <= steps; i++) points.push([mix(half, tail, smooth(i / steps)), mix(from, to, i / steps)]);
  const [middle, reach] = [(tail - half) / 2, (tail + half) / 2];
  for (let i = 1; i < steps; i++) {
    const angle = (i / steps) * Math.PI;
    points.push([middle + Math.cos(angle) * reach, to - Math.sin(angle) * (to - back)]);
  }
  points.push([-half, to], [-half, front]);
  return points;
}

// A wall that runs round an outline, open above and below, with its top edge.
function rimRound(builder, outline, { low, high, thick }, color) {
  const n = outline.length,
    outward = outline.map(([x, z], i) => {
      const [nextX, nextZ] = outline[(i + 1) % n],
        long = Math.hypot(nextX - x, nextZ - z) || 1;
      return [-(nextZ - z) / long, (nextX - x) / long];
    }),
    corners = [],
    triangles = [];
  for (let i = 0; i < n; i++) {
    const at = corners.length;
    for (const [p, q, r] of [
      [i, (i + n - 1) % n, i],
      [(i + 1) % n, i, (i + 1) % n],
    ]) {
      const [ax, az] = outward[q],
        [bx, bz] = outward[r],
        share = 1 / Math.max(0.5, 1 + ax * bx + az * bz),
        isBend = ax * bx + az * bz > 0.75, // light runs smoothly along a bend, and breaks at a corner
        [nx, nz] = isBend ? [(ax + bx) * share, (az + bz) * share] : outward[i],
        [x, z] = outline[p],
        [ix, iz] = [x - (ax + bx) * share * thick, z - (az + bz) * share * thick];
      corners.push([x, low, z, nx, 0, nz, 0.9], [x, high, z, nx, 0, nz, 1], [x, high, z, 0, 1, 0, 1.1]);
      corners.push([ix, high, iz, 0, 1, 0, 1.1], [ix, high, iz, -nx, 0, -nz, 0.8], [ix, low, iz, -nx, 0, -nz, 0.6]);
    }
    for (const side of [0, 2, 4]) triangles.push(at + side, at + side + 6, at + side + 7, at + side, at + side + 7, at + side + 1);
  }
  writeShared(builder, corners, triangles, color);
}

// A row of keys, its middle at x = 0, from `front` back, their tops at `y`.
function layKeys(into, own, { keys, wide, y, front, first }) {
  const pitch = i => (i + first) % 12,
    white = Array.from({ length: keys }, (_, i) => i).filter(i => !RAISED.has(pitch(i))),
    each = wide / white.length,
    { detail } = own;
  within(into, 'iron', own, builder => {
    const { casing } = metalBench(builder, own, IVORY),
      left = -wide / 2,
      gap = Math.min(0.0012, each * 0.05),
      laid = { ease: 0, against: UNDER };
    if (detail) casing([left, y - 0.02, front - KEY_LONG], [-left, y, front], laid);
    else
      white.forEach((_, i) =>
        casing([left + i * each + gap / 2, y - 0.02, front - KEY_LONG], [left + (i + 1) * each - gap / 2, y, front], laid),
      );
    const black = metalBench(builder, own, EBONY).casing;
    if (detail > 1) return black([left, y, front - KEY_LONG], [-left, y + 0.008, front - 0.06], laid);
    let before = 0;
    for (let i = 0; i < keys; i++) {
      if (!RAISED.has(pitch(i))) before++;
      else if (before && before < white.length) {
        const x = left + before * each;
        black([x - each * 0.28, y, front - KEY_LONG], [x + each * 0.28, y + 0.011, front - 0.052], laid);
      }
    }
  });
}

// Sheets of notes on a leaning board: two pages with their lines, the middle of their foot at the origin of the frame.
function laySheets(into, own, wide, tall) {
  within(into, 'cloth', own, builder => {
    const { casing } = metalBench(builder, own, PAPER),
      thin = { ease: 0, against: BEHIND };
    for (const side of own.detail > 1 ? [] : [-1, 1]) {
      const [x0, x1] = side < 0 ? [-wide, -0.001] : [0.001, wide];
      casing([x0, 0.004, 0.001], [x1, tall, 0.003 + (side > 0 ? 0.002 : 0)], thin);
      const ink = metalBench(builder, own, INK).casing,
        rows = own.detail ? 0 : 5;
      for (let row = 0; row < rows; row++) {
        const y = tall * (0.14 + (row / rows) * 0.8);
        for (let line = 0; line < 2; line++)
          ink([x0 + wide * 0.08, y + line * 0.008, 0.005], [x1 - wide * 0.08, y + line * 0.008 + 0.0012, 0.0056], thin);
        for (let note = 0; note < 6; note++) {
          const x = x0 + wide * (0.14 + note * 0.13 + ((row * 7 + note * 5) % 4) * 0.012);
          ink([x, y - 0.001, 0.005], [x + 0.005, y + 0.004 + ((note * 3 + row) % 3) * 0.003, 0.0058], thin);
        }
      }
    }
  });
}

// The pedals of brass, on their block.
function layPedals(into, own, z, many = 3) {
  within(into, 'iron', own, builder => {
    const { casing } = metalBench(builder, own, BRASS);
    for (let i = 0; i < many; i++)
      casing([(i - (many - 1) / 2) * 0.075 - 0.014, 0.035, z], [(i - (many - 1) / 2) * 0.075 + 0.014, 0.046, z + 0.11]);
  });
}

// On three legs, its case drawn in along the short strings, its lid held open or shut.
function buildWinged(into, own) {
  const { wide, long, lid, desk, sheet, color, stuff, detail } = own,
    [half, front, back] = [wide / 2, long / 2, -long / 2],
    [foot, top] = [0.62, own.high],
    bed = front - 0.3, // where the case begins behind the keys
    outline = wingOutline(half, bed, back, detail),
    plateAt = top - 0.12;
  within(into, stuff, own, builder => {
    const { casing, plate, tube } = metalBench(builder, own, color),
      tone = C(color);
    flatPiece(builder, outline, { low: foot + 0.04, high: foot + 0.07, ease: 0 }, C(color));
    rimRound(builder, outline, { low: foot + 0.04, high: top, thick: RIM }, tone);
    // the bed of its keys between two arms, the board that falls over them and the rail before them
    casing([-half, foot, bed], [half, KEY_HIGH - 0.02, front]);
    for (const s of [-1, 1]) {
      casing(
        [Math.min(s * half, s * (half - 0.075)), KEY_HIGH - 0.02, bed],
        [Math.max(s * half, s * (half - 0.075)), KEY_HIGH + 0.05, front],
        { against: UNDER, ease: 0.006 },
      );
      casing(
        [Math.min(s * half, s * (half - 0.05)), KEY_HIGH + 0.05, bed],
        [Math.max(s * half, s * (half - 0.05)), top - 0.02, bed + 0.12],
        { against: UNDER, ease: 0.012 },
      );
    }
    casing([-half + 0.075, KEY_HIGH - 0.02, front - 0.028], [half - 0.075, KEY_HIGH - 0.012, front], { against: UNDER });
    plate([0, KEY_HIGH + 0.004, bed + 0.1], [0, top - 0.02, bed + 0.03], wide - 0.1, 0.02);
    for (const [x, z] of [
      [-half + 0.13, bed + 0.02],
      [half - 0.13, bed + 0.02],
      [-half * 0.46, back + long * 0.13],
    ]) {
      casing([x - 0.075, foot - 0.1, z - 0.075], [x + 0.075, foot + 0.04, z + 0.075], { against: OVER, ease: 0.008 });
      plate([x, 0.075, z], [x, foot - 0.1, z], 0.115, 0.115, { worn: [[0.02, 0.62, 1], [0.98, 1, 1]], ease: 0.006 }); // prettier-ignore
    }
    // the lyre that carries the pedals
    for (const s of [-1, 1]) tube([[s * 0.09, foot + 0.02, bed - 0.02], [s * 0.05, 0.3, bed - 0.03], [s * 0.09, 0.1, bed - 0.02]], { thick: 0.024 }); // prettier-ignore
    casing([-0.15, 0.03, bed - 0.09], [0.15, 0.1, bed + 0.03], { ease: 0.006 });
    if (!lid) flatPiece(builder, outline.map(([x, z]) => [x * 1.012, z * 1.006]), { low: top, high: top + 0.02 }, tone); // prettier-ignore
  });
  within(into, 'iron', own, builder => {
    const { tube, casing } = metalBench(builder, own, BRASS);
    for (const [x, z] of [
      [-half + 0.13, bed + 0.02],
      [half - 0.13, bed + 0.02],
      [-half * 0.46, back + long * 0.13],
    ]) {
      // prettier-ignore
      casing([x - 0.032, 0.04, z - 0.032], [x + 0.032, 0.08, z + 0.032]);
      for (const s of detail > 1 ? [0] : [-1, 1])
        tube(
          [
            [x + s * 0.024 - 0.011, 0.026, z],
            [x + s * 0.024 + 0.011, 0.026, z],
          ],
          { thick: 0.052 },
        );
    }
    if (!lid) return;
    // what the open lid shows: the plate, and its strings from the keys to the tail
    const inner = outline.map(([x, z]) => [mix(-half * 0.25, x, 0.93), mix(0, z, 0.97)]);
    flatPiece(builder, inner, { low: plateAt - 0.02, high: plateAt, ease: 0, easedUnder: false }, C(PLATE));
    const strings = [22, 8, 0][detail],
      wire = metalBench(builder, own, WIRE).plate,
      reach = x => {
        // how far back the case goes at that breadth
        for (let i = 1; i < outline.length; i++) if (outline[i][0] <= x) return Math.max(back + long * 0.08, outline[i][1] + 0.09);
        return back + long * 0.08;
      };
    for (let i = 0; i < strings; i++) {
      const x = mix(-half + 0.09, half - 0.09, i / (strings - 1));
      wire([x, plateAt + 0.02, bed - 0.12], [x, plateAt + 0.02, reach(x)], 0.0035, 0.003, { ease: 0 });
    }
    const felt = metalBench(builder, own, FELT).casing;
    felt([-half + 0.06, plateAt, bed - 0.17], [half - 0.06, plateAt + 0.014, bed - 0.13], { against: UNDER, ease: 0 });
  });
  if (lid) {
    // hinged along its straight side, and held by a stay from the other
    const angle = lid * 0.75,
      shut = bed - 0.34, // its front flap lies folded back on it
      leaf = outline.filter(([, z]) => z < shut).map(([x, z]) => [x + half, z]),
      flap = 0.3;
    within(into, stuff, turnedAt(own, [-half, top + 0.004, 0], 'Z', angle), builder => {
      flatPiece(builder, [[wide, shut], ...leaf, [0, shut]], { low: 0, high: 0.018 }, C(color));
      flatPiece(builder, [[wide - 0.004, shut], [wide - 0.03, shut - flap], [0.004, shut - flap], [0.004, shut]], { low: 0.019, high: 0.034 }, C(color)); // prettier-ignore
    });
    within(into, stuff, own, builder => {
      const along = wide * 0.93,
        held = along * Math.cos(angle),
        at = shut - 0.12;
      metalBench(builder, own, color).tube([[half - 0.06, top - 0.06, at], [-half + held * Math.cos(angle), top + held * Math.sin(angle), at]], { thick: 0.022 }); // prettier-ignore
    });
  }
  if (detail < 2) layPedals(into, own, bed + 0.02);
  return { bed, top, half, at: [0, top + 0.012, bed - 0.09], desk, sheet };
}

// Along a wall, its strings upright behind their boards.
function buildUpright(into, own) {
  const { wide, color, stuff, detail } = own,
    long = own.long,
    high = own.high,
    [half, back, front] = [wide / 2, -long / 2, long / 2],
    body = back + long * 0.56,
    under = KEY_HIGH - 0.07;
  within(into, stuff, own, builder => {
    const { casing, plate } = metalBench(builder, own, color);
    casing([-half + 0.03, 0.09, back + 0.02], [half - 0.03, high - 0.02, body - 0.02]);
    for (const s of [-1, 1]) {
      const side = (deep0, deep1, low, top, more) => casing([Math.min(s * half, s * (half - 0.035)), low, deep0], [Math.max(s * half, s * (half - 0.035)), top, deep1], more); // prettier-ignore
      side(back, body, 0.03, high - 0.02);
      side(body, front, under, KEY_HIGH + 0.05, { ease: 0.008 }); // the arms beside the keys
      const x = s * (half - 0.05);
      casing([x - 0.04, 0.03, body - 0.02], [x + 0.04, 0.1, front - 0.02], { ease: 0.006 }); // its toes, and the legs on them
      plate([x, 0.1, front - 0.07], [x, under, front - 0.07], 0.055, 0.055, {
        worn: [
          [0.02, 0.8, 1],
          [0.98, 1, 1],
        ],
      });
    }
    casing([-half + 0.03, under, body - 0.03], [half - 0.03, KEY_HIGH - 0.02, front - 0.005]);
    casing([-half - 0.012, high - 0.02, back - 0.004], [half + 0.012, high, body + 0.02], { ease: 0.005 }); // the lid
    // the upper board leans back under it, and the lower one has a field
    plate([0, KEY_HIGH + 0.13, body + 0.035], [0, high - 0.02, body - 0.02], wide - 0.075, 0.018);
    plate([0, KEY_HIGH + 0.004, body + 0.075], [0, KEY_HIGH + 0.12, body + 0.02], wide - 0.075, 0.018); // the fall over the keys
    if (detail < 2) {
      casing([-half + 0.12, 0.2, body - 0.03], [half - 0.12, under - 0.06, body - 0.006], { ease: 0.006 });
      casing([-half + 0.04, 0.05, body - 0.06], [half - 0.04, 0.1, body - 0.01]);
    }
  });
  if (detail < 2) {
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, BRASS);
      for (const s of [-1, 1]) tube([[s * (half - 0.05) - 0.018, 0.017, front - 0.06], [s * (half - 0.05) + 0.018, 0.017, front - 0.06]], { thick: 0.034 }); // prettier-ignore
      for (const s of [-1, 1])
        casing([s * 0.018 - 0.009, KEY_HIGH + 0.015, body + 0.07], [s * 0.018 + 0.009, KEY_HIGH + 0.027, body + 0.082]); // its lock
    });
    layPedals(into, own, body - 0.015);
  }
  return { at: [0, KEY_HIGH + 0.15, body + 0.045], top: high, half };
}

// A flat case of keys on bars that cross, its knobs along its back.
function buildCrossed(into, own) {
  const { wide, long, color, detail } = own,
    [half, back, front] = [wide / 2 + 0.05, -long / 2, long / 2],
    under = KEY_HIGH - 0.075;
  within(into, 'iron', own, builder => {
    const { casing } = metalBench(builder, own, color),
      frame = metalBench(builder, own, RUBBER);
    casing([-half, under, back], [half, KEY_HIGH - 0.02, front]);
    casing([-half, KEY_HIGH - 0.02, back], [half, KEY_HIGH + 0.025, front - KEY_LONG - 0.008], { against: UNDER });
    for (const s of [-1, 1]) casing([Math.min(s * half, s * (half - 0.048)), KEY_HIGH - 0.02, front - KEY_LONG - 0.008], [Math.max(s * half, s * (half - 0.048)), KEY_HIGH + 0.015, front], { against: UNDER }); // prettier-ignore
    const reach = Math.min(0.42, half * 0.8),
      thick = 0.032,
      foot = thick / 2,
      support = under - foot;
    for (const s of [-1, 1]) {
      const z = s * 0.025;
      frame.tube([[-s * reach, foot, z], [s * reach * 0.8, support, z]], { thick }); // prettier-ignore
      for (const [x, y, half] of [[-s * reach, foot, 0.24], [s * reach * 0.8, support, long / 2 - 0.01]]) frame.tube([[x, y, -half], [x, y, half]], { thick }); // prettier-ignore
    }
    if (detail > 1) return;
    const lit = metalBench(builder, own, DISPLAY),
      knobs = metalBench(builder, own, STEEL),
      strip = (back + front - KEY_LONG) / 2;
    lit.casing([-0.07, KEY_HIGH + 0.025, strip - 0.022], [0.07, KEY_HIGH + 0.0262, strip + 0.022], { ease: 0, against: UNDER });
    for (let i = 0; i < 12; i++) {
      const x = (i < 6 ? -0.13 - i * 0.04 : 0.13 + (i - 6) * 0.04) * Math.min(1, half / 0.4);
      knobs.casing([x - 0.008, KEY_HIGH + 0.025, strip - 0.008], [x + 0.008, KEY_HIGH + 0.036, strip + 0.008], { against: UNDER });
    }
  });
  return { at: [0, KEY_HIGH + 0.03, back + 0.02], top: KEY_HIGH + 0.025, half };
}

const FORMS = { winged: buildWinged, upright: buildUpright, crossed: buildCrossed },
  USUAL = {
    winged: { long: 2.1, high: 1, wide: 1.5 },
    upright: { long: 0.6, high: 1.2, wide: 1.48 },
    crossed: { long: 0.3, high: 0.75, wide: 1.2 },
  };

/**
 * Locate a stool and a seated player without building the instrument. Coordinates in metres along its +z axis. The player faces back towards the keys. The hips sit 17 cm forward of the pose origin.
 * @param {object} [options] As for `keyed`.
 * @param {string} [options.form='winged'] The shape of the instrument.
 * @param {number} [options.long] Depth of its case, metres.
 * @returns {{ edge: number, high: number, stool: number, player: number }} The front edge and height of the white keys, middle of the stool and origin for the seated pose.
 */
export function keyboardPlaces({ form = 'winged', long = USUAL[form].long } = {}) {
  const edge = long / 2 - (form === 'crossed' ? 0.002 : 0.03),
    player = edge + 0.51;
  return { edge, high: KEY_HIGH, stool: player - 0.17, player };
}

/**
 * An instrument with keys, whoever plays it sitting before +z. `winged`: a grand piano from a baby's to a concert's by `long`, its lid open or shut; `upright`:
 * a piano along a wall, a harmonium by a few words; `crossed`: a flat case on crossed bars. Joints: `sits`, where the stool stands, looking at the keys;
 * `desk`, the foot of its notes; `top`, what one may put a vase or a metronome on (none on an open lid).
 */
export const keyed = definePart(
  'keyed',
  {
    form: ['winged'], // or 'upright', 'crossed'
    wide: [null, 0.4, 2.4, 'm'],
    long: [null, 0.2, 3.2, 'm'], // from the keys to its back
    high: [null, 0.7, 2, 'm'], // of its case; the keys lie where hands are
    keys: [88, 12, 108],
    first: [null, 0, 11], // the first key's place in its octave: 0 a C, 9 an A
    lid: [0.7, 0, 1], // how far a winged one stands open
    sheet: [true], // notes on its desk
    color: [LACQUER],
    stuff: ['iron'], // or 'wood', for one whose grain shows
  },
  (into, told) => {
    if (!FORMS[told.form]) throw new Error(`There is no instrument "${told.form}". It is one of ${Object.keys(FORMS).join(', ')}.`);
    const usual = USUAL[told.form],
      own = { ...told, ...Object.fromEntries(Object.entries(usual).map(([word, value]) => [word, told[word] ?? value])) };
    own.first ??= own.keys === 88 ? 9 : 0;
    const { at, top, half } = FORMS[own.form](into, own),
      front = own.long / 2,
      places = keyboardPlaces(own),
      beside = { winged: 0.08, upright: 0.045, crossed: 0 }[own.form];
    layKeys(into, own, { ...own, wide: own.wide - beside * 2, y: places.high, front: places.edge });
    const desk = turnedAt(own, at, 'X', -0.28);
    if (own.form !== 'upright')
      within(into, 'iron', desk, builder =>
        metalBench(builder, own, own.color).casing([-Math.min(0.36, half * 0.7), -0.01, -0.012], [Math.min(0.36, half * 0.7), 0.24, 0]),
      );
    if (own.sheet) laySheets(into, desk, 0.21, 0.29);
    return {
      sits: standAt(own, [0, 0, places.stool], 0.8, 0.5, { turn: Math.PI }),
      desk: { at: desk.at, wide: Math.min(0.72, half * 1.4), deep: 0.03, bone: own.bone },
      ...(own.form === 'winged' && own.lid
        ? {}
        : {
            top: standAt(
              own,
              [0, top + (own.form === 'winged' ? 0.02 : 0), own.form === 'upright' ? -front * 0.44 : -front * 0.2],
              half * 1.8,
              own.long * 0.4,
            ),
          }),
    };
  },
);

/**
 * A desk on a post, for notes, a menu before a door or a speaker's page: whole, or of strips one sees through. It leans back and looks to +z. Joint: `desk`,
 * the foot of the page.
 */
export const deskStand = definePart(
  'deskStand',
  {
    high: [1.1, 0.4, 2, 'm'], // of the foot of its desk
    wide: [0.5, 0.15, 1.2, 'm'],
    tall: [0.34, 0.1, 0.9, 'm'],
    leans: [0.38, 0, 1.4, 'radians'],
    bars: [0, 0, 14], // strips across and up in place of a whole board
    legs: [3, 3, 6],
    reach: [0.27, 0.1, 0.6, 'm'], // of its feet
    sheet: [false],
    color: [STEEL],
    board: [0x5c2f20],
  },
  (into, own) => {
    const { high, wide, tall, leans, bars, legs, reach, sheet, color, board, detail } = own,
      desk = turnedAt(own, [0, high, 0.02], 'X', -leans);
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, color),
        middle = high + tall * 0.42 * Math.cos(leans),
        back = 0.02 - tall * 0.42 * Math.sin(leans) - 0.014;
      tube([[0, 0.05, 0], [0, high * 0.56, 0]], { thick: 0.024 }); // prettier-ignore
      tube([[0, high * 0.55, 0], [0, middle - 0.03, 0], [0, middle, back]], { thick: 0.015 }); // prettier-ignore
      casing([-0.017, high * 0.54, -0.017], [0.017, high * 0.57, 0.017], { tone: 0.35 });
      if (detail < 2) tube([[0.012, high * 0.555, 0], [0.042, high * 0.555, 0]], { thick: 0.012, tone: 0.35 }); // prettier-ignore
      for (let i = 0; i < legs; i++) {
        const angle = (i / legs) * Math.PI * 2 + 0.3,
          [x, z] = [Math.sin(angle), Math.cos(angle)];
        tube([[0, high * 0.22, 0], [x * reach * 0.62, 0.075, z * reach * 0.62], [x * reach, 0.009, z * reach]], { thick: 0.014, bend: 0.05 }); // prettier-ignore
      }
    });
    within(into, 'iron', desk, builder => {
      const { casing } = metalBench(builder, own, board),
        [x, thin] = [wide / 2, 0.004];
      if (bars && detail < 2) {
        const across = Math.max(2, bars),
          down = Math.max(2, Math.round((bars * tall) / wide)),
          strip = Math.min(0.014, (wide / across) * 0.4);
        for (let i = 0; i <= across; i++)
          casing([mix(-x, x - strip, i / across), 0, -thin], [mix(-x, x - strip, i / across) + strip, tall, 0], { ease: 0 });
        for (let i = 0; i <= down; i++) casing([-x, mix(0, tall - strip, i / down), -thin * 1.5], [x, mix(0, tall - strip, i / down) + strip, 0.0006], { ease: 0 }); // prettier-ignore
      } else casing([-x, 0, -thin], [x, tall, 0]);
      casing([-x, -0.004, -thin], [x, 0, 0.045]); // the ledge the page stands on
      casing([-x, 0, 0.041], [x, 0.012, 0.045]);
    });
    if (sheet) laySheets(into, desk, Math.min(0.21, wide * 0.44), Math.min(0.29, tall * 0.95));
    return { desk: { at: desk.at, wide, deep: 0.04, bone: own.bone } };
  },
);

// Half the breadth of a case at a share of its length from its foot: a full lower half, a waist, a smaller upper one, a neck.
function caseAt(s, { waist, upper, neck, slim }) {
  const body = 1 - neck,
    round = (from, to) => Math.sqrt(Math.max(0, 1 - ((s - from) / (to - from)) ** 2));
  if (s > body) return Math.max(slim, mix(upper, slim, smooth(Math.min(1, (s - body) / Math.max(0.04, neck * 0.35)))));
  const u = s / body,
    wave = u < 0.55 ? mix(1, waist, smooth(Math.max(0, (u - 0.24) / 0.31))) : mix(waist, upper, smooth(Math.min(1, (u - 0.55) / 0.22)));
  return u < 0.16 ? wave * mix(0.62, 1, round(body * 0.16, 0)) : wave;
}

/**
 * The case an instrument is carried in, of any outline by a few words: long and plain for a violin, with waist and neck for a guitar or a violoncello. It lies on its
 * back with its foot to +z, or `leans` back upright on its foot, with its seam, its latches and its handle. Joint: `grip`.
 */
export const shapedCase = definePart(
  'shapedCase',
  {
    long: [0.8, 0.2, 2.2, 'm'],
    wide: [0.27, 0.08, 0.9, 'm'],
    deep: [0.13, 0.04, 0.5, 'm'],
    waist: [1, 0.3, 1], // its breadth there beside the lower half's
    upper: [0.9, 0.2, 1],
    neck: [0, 0, 0.6], // the share of its length
    slim: [0.4, 0.1, 1], // the neck's breadth
    leans: [null, 0, 0.6, 'radians'], // from the upright; lying where nothing is said
    color: [LEATHERED],
    trim: [0x8d8a80],
  },
  (into, own) => {
    const { long, wide, deep, neck, leans, color, trim, detail } = own,
      half = wide / 2,
      isUp = leans !== null,
      steps = [26, 14, 8][detail],
      // of its outline: x across, z from its foot, which lies at +z, back to the end of its neck
      side = Array.from({ length: steps + 1 }, (_, i) => {
        const s = i / steps;
        return [half * caseAt(s, own), long / 2 - s * long];
      }),
      outline = [...side, ...side.map(([x, z]) => [-x, z]).reverse()],
      frame = isUp ? turnedAt(turnedAt(own, [0, 0, 0], 'X', -leans), [0, long / 2, 0], 'X', Math.PI / 2) : own;
    within(into, 'cloth', frame, builder => {
      const soft = Math.min(0.018, deep * 0.16);
      flatPiece(builder, outline, { low: 0, high: deep * 0.52, ease: soft, round: 1 }, C(color));
      flatPiece(builder, outline.map(([x, z]) => [x * 0.985, z * 0.994]), { low: deep * 0.53, high: deep, ease: soft, round: 1, easedUnder: false }, C(color)); // prettier-ignore
    });
    const grip = [half * caseAt(0.42 * (1 - neck), own), deep * 0.5, long / 2 - 0.42 * (1 - neck) * long];
    within(into, 'iron', frame, builder => {
      const { casing, tube } = metalBench(builder, own, trim);
      if (detail > 1) return;
      const handle = Math.min(0.07, long * 0.06);
      tube([[grip[0] - 0.004, grip[1], grip[2] - handle], [grip[0] + 0.035, grip[1], grip[2] - handle], [grip[0] + 0.035, grip[1], grip[2] + handle], [grip[0] - 0.004, grip[1], grip[2] + handle]], { thick: 0.014, bend: 0.02, tone: 0.3 }); // prettier-ignore
      for (const s of [0.14, 0.72]) {
        const at = s * (1 - neck),
          x = half * caseAt(at, own),
          z = long / 2 - at * long;
        casing([x - 0.006, deep * 0.38, z - 0.014], [x + 0.005, deep * 0.66, z + 0.014]);
      }
    });
    return { grip: standAt(frame, grip) };
  },
);
