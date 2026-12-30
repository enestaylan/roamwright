/**
 * The sign of a shop: a flat board or a box that stands out of its wall, with rows of letters on it that are painted, raised, edged, lit from within or set with
 * bulbs; the same words on its two ends for whoever comes along the wall; and lamps on arms over it. And the bulbs alone, along the strokes of any word.
 *
 * ```js
 * import { letterBulbs, signBoard, signLamp } from 'roamwright/geometry/props/sign-board-parts.js';
 *
 * signBoard(into, { wide: 2.8, high: 0.9, color: 0x17181a, lines: [{ text: 'CINEMA', high: 0.6, bulbs: 0.07 }], lit: true }); // a word in bulbs
 * signBoard(into, { wide: 4, high: 0.8, deep: 0.9, color: 0x8d9396, arms: 3, ends: [{ text: 'BOOKS', high: 0.2 }], lines: [{ text: 'BOOKS' }] }); // a box
 * signBoard(into, { wide: 1.6, high: 0.4, of: 'wood', color: 0x5b4028, frame: 0.05, lines: [{ text: 'INN', out: 0.02, color: 0xd8b25a }] }); // cut in wood
 * signLamp(into, { armOut: 0.45, lit: true }); // over a poster
 * letterBulbs(into, { text: '24', high: 0.5, every: 0.05 }); // no board: on a wall, a stage, a cart
 * ```
 *
 * @level part
 * @need a shop's sign over its door, a marquee's letters of bulbs, a sign lit by lamps on arms
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { metalBench } from './sheet-metal.js';
import { layLetters, letterRow } from './stroke-letters.js';
import { bentRod, turnedAt } from './turned.js';

const WARM = 0xffd9a0,
  DULL = 0xb9b2a4,
  FORWARD = new Matrix4().makeRotationX(Math.PI / 2); // what is turned about y looks to +z

// Points along a line, `every` metres from one to the next, its two ends among them.
function along({ points, closed }, every) {
  const line = closed ? [...points, points[0]] : points,
    lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1])),
    whole = lengths.reduce((sum, long) => sum + long, 0),
    count = Math.max(1, Math.round(whole / every)),
    found = [];
  let leg = 0,
    past = 0;
  for (let i = 0; i <= count; i++) {
    const s = (whole * i) / count;
    while (leg < lengths.length - 1 && past + lengths[leg] < s) past += lengths[leg++];
    const share = lengths[leg] ? Math.min(1, (s - past) / lengths[leg]) : 0,
      [[ax, ay], [bx, by]] = [line[leg], line[leg + 1]];
    found.push([ax + (bx - ax) * share, ay + (by - ay) * share]);
  }
  return found;
}

/**
 * Bulbs set along the strokes of a word, on whatever stands behind it. From the middle distance each is a plain point, from far off a stroke is one bright line.
 * Its joint is the middle of the lowest row's foot, as a `letterRow`'s. Joint: `top`.
 */
export const letterBulbs = definePart(
  'letterBulbs',
  {
    text: ['A'],
    high: [0.5, 0.05, 40, 'm'], // of a capital
    every: [0.07, 0.01, 4, 'm'], // from bulb to bulb
    bulb: [0.035, 0.004, 1, 'm'], // how broad one is
    stroke: [0.15, 0.02, 0.4, 'times'],
    gap: [0.3, 0, 3, 'times'],
    broad: [1, 0.4, 2.5, 'times'],
    lead: [1.6, 1, 4, 'times'],
    fit: [null, 0.01, 200, 'm'],
    align: ['middle'],
    lit: [true],
    glass: [WARM], // as they shine,
    dull: [DULL], // and when they are out
  },
  (into, own) => {
    const { text, every, bulb, lit, glass, dull, detail } = own,
      { strokes, wide, tall } = layLetters(text, own),
      radius = bulb / 2;
    within(into, lit ? 'glow' : 'polished', own, builder => {
      const colour = C(lit ? glass : dull);
      if (detail > 1) {
        for (const { points, closed } of strokes) paintedLine(builder, points, { wide: bulb * 0.8, closed, over: radius }, colour);
        return;
      }
      const taken = new Map(),
        pose = FORWARD.clone(),
        profile = detail ? [[radius, 0], [0, radius * 1.3]] : [[radius, 0], [radius * 0.85, radius * 0.8], [0, radius * 1.4]], // prettier-ignore
        apart = Math.max(bulb, every * 0.6); // where two strokes meet there is one bulb, not two
      for (const stroke of strokes)
        for (const [x, y] of along(stroke, every)) {
          // Check the adjacent strips as well, including the first bulb of a closed ring.
          const strip = Math.floor(x / apart);
          if ([strip - 1, strip, strip + 1].some(i => taken.get(i)?.some(([a, b]) => Math.hypot(a - x, b - y) < apart))) continue;
          if (!taken.has(strip)) taken.set(strip, []);
          taken.get(strip).push([x, y]);
          turnedAt(builder, pose.setPosition(x, y, 0), profile, { sides: detail ? 4 : 6 }, colour);
        }
    });
    return { top: standAt(own, [0, tall, 0], wide) };
  },
);

// Rows one under another about the middle of a face, or each at its own height `y`.
function stacked(lines, high, fit) {
  const height = high / Math.max(2, lines.length * 1.3),
    rows = lines.map(line => ({ fit, ...line, high: layLetters(line.text, { high: height, fit, ...line }).high })),
    space = rows.length > 1 ? Math.min(high * 0.14, (high - rows.reduce((sum, row) => sum + row.high, 0)) / (rows.length + 1)) : 0,
    tall = rows.reduce((sum, row) => sum + row.high, 0) + space * (rows.length - 1);
  let top = (high + tall) / 2;
  return rows.map(row => {
    const foot = top - row.high;
    top = foot - space;
    return { ...row, y: row.y ?? foot };
  });
}

const ARM = {
  armOut: [0.5, 0.05, 6, 'm'],
  armUp: [0.22, 0, 6, 'm'],
  armColor: [0x1b1c1d],
  lit: [false],
  glass: [WARM],
};

/** A lamp on an arm. Its foot bolts to a wall at the top of a sign of height `high` and depth `deep`. Joint `lens` looks back at the sign. */
export const signLamp = definePart('signLamp', { ...ARM, high: [0.7, 0.05, 12, 'm'], deep: [0, 0, 6, 'm'] }, (into, own) => {
  const { high, deep, armOut, armUp, armColor, lit, glass, detail } = own,
    from = [0, -0.02, 0],
    end = [0, armUp, deep + armOut],
    size = Math.min(0.16, armOut * 0.36),
    // down and back, at the middle of the letters
    aim = Math.atan2(end[2] - deep, end[1] + high / 2),
    pose = new Matrix4().makeRotationX(Math.PI + aim).setPosition(...end),
    sides = [12, 8, 5][detail];
  within(into, 'iron', own, builder => {
    bentRod(builder, [from, [0, armUp * 0.9, 0], [0, armUp * 1.15, deep + armOut * 0.5], end], { thick: 0.018, across: [1, 0, 0], sides: detail ? 4 : 6 }, C(armColor)); // prettier-ignore
    turnedAt(builder, pose, [[0, -0.02], [size * 0.34, -0.02], [size * 0.42, size * 0.5], [size * 0.8, size], [size * 0.74, size]], { sides }, C(armColor)); // prettier-ignore
  });
  within(into, lit ? 'glow' : 'polished', own, builder => turnedAt(builder, pose, [[size * 0.76, size * 0.93], [0, size * 0.96]], { sides }, C(lit ? glass : DULL))); // prettier-ignore
  pose.multiply(new Matrix4().makeTranslation(0, size * 0.96, 0));
  return { lens: { at: own.at ? own.at.clone().multiply(pose) : pose, bone: own.bone } };
});

/**
 * The sign. Its joint is the middle of its back at its foot, +z the way it looks. Joints: `top`; `face`, the middle of its front; and, where it is lit, one `flame`
 * before that, which stands for all its bulbs and lamps.
 */
export const signBoard = definePart(
  'signBoard',
  {
    wide: [2.4, 0.1, 60, 'm'],
    high: [0.7, 0.05, 12, 'm'],
    deep: [0.06, 0.005, 6, 'm'], // a board's thickness, or how far a box stands out
    // `text`, and what `letterRow` takes; or `bulbs`, metres from one to the next, and what `letterBulbs` takes; `glow: true` for letters lit from within
    lines: [[{ text: 'OPEN' }]],
    ends: [[]], // lines on both its ends
    frame: [0, 0, 1, 'm'], // the breadth of a raised edge round its front
    frameColor: [0x2a2c2e],
    of: ['iron'], // or 'wood', 'stone'
    color: [0x8d9396],
    ink: [0xf0ede4], // of letters that do not say
    arms: [0, 0, 40], // lamps over it
    ...ARM,
  },
  (into, own) => {
    const { wide, high, deep, lines, ends, frame, frameColor, of, color, ink, arms, lit, glass, detail, bone } = own,
      write = (rows, place, turn, broad) => {
        for (const { bulbs, glow, y, channel, ...row } of stacked(rows, high, broad * 0.92)) {
          const told = { ...row, at: standAt(own, place(y), undefined, undefined, { turn }).at, bone, detail };
          if (bulbs) {
            if (channel) {
              const out = channel.out ?? 0.02;
              letterRow(into, { ...told, ...channel, out });
              told.at = standAt(told, [0, 0, out + (channel.rim ? Math.max(0.0015, row.high * 0.004) : 0)]).at;
            }
            letterBulbs(into, { every: bulbs, bulb: bulbs * 0.52, lit, glass, ...told });
          } else letterRow(into, { color: ink, ...(glow && lit && { of: 'glow' }), ...told });
        }
      };
    if (frame * 2 >= Math.min(wide, high)) throw new RangeError('A sign needs space for its letters inside the frame.');
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2, 0, 0], [wide / 2, high, deep], { against: [[0, 0, -1]] });
    });
    if (frame)
      within(into, of, own, builder => {
        const { casing } = metalBench(builder, own, frameColor),
          [x, near, out] = [wide / 2, deep - 0.002, deep + Math.min(0.03, frame * 0.5)],
          against = [[0, 0, -1]];
        for (const s of [-1, 1]) casing([s > 0 ? x - frame : -x, 0, near], [s > 0 ? x : -x + frame, high, out], { against });
        for (const y of [0, high - frame]) casing([-x + frame, y, near], [x - frame, y + frame, out], { against });
      });
    if (detail < 2 || lines.some(line => line.bulbs || line.glow)) write(lines, y => [0, y, deep], 0, wide - frame * 2);
    if (detail < 2) for (const s of [-1, 1]) write(ends, y => [(s * wide) / 2, y, deep / 2], (s * Math.PI) / 2, deep);
    const { armOut, armUp, armColor } = own;
    for (let i = 0; i < arms; i++) {
      const x = ((i + 0.5) / arms - 0.5) * wide;
      signLamp(into, { at: standAt(own, [x, high, 0]).at, bone, detail, high, deep, armOut, armUp, armColor, lit, glass });
    }
    return {
      top: standAt(own, [0, high, deep / 2], wide, deep),
      face: standAt(own, [0, high / 2, deep], wide),
      ...(lit &&
        (arms || lines.some(line => line.bulbs || line.glow) || ends.some(line => line.bulbs || line.glow)) && {
          flame: standAt(own, [0, high / 2, deep + (arms ? own.armOut : 0.25)]),
        }),
    };
  },
);
