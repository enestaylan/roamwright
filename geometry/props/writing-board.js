/**
 * A board to write on before a class: white, black or green, fixed to a wall, in pairs that slide over each other, or on a stand with castors. What was
 * written on it is lines, rows of words and a drawn figure or two, in the hand of its seed.
 *
 * ```js
 * import { writingBoard } from 'roamwright/geometry/props/writing-board.js';
 *
 * writingBoard(into, { wide: 4.8, across: 2, sliding: 2 }); // a lecture hall's: two pairs of boards, one before the other
 * writingBoard(into, { surface: 0x2c4a3e, ink: [0xe8e6da], written: 0.8, frame: 0x6a4a30, stand: 'castors' }); // a schoolroom's of long ago
 * writingBoard(into, { wide: 0.6, high: 0.9, surface: 0x222424, ink: [0xe8e6da], stand: 'legs', tray: false }); // an inn's slate at its door
 * ```
 *
 * @level part
 * @need a whiteboard or a blackboard on a wall, sliding in pairs or on wheels, with writing on it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { paintedLine } from './painted-line.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';

const STROKE = 0.0045; // metres broad: a marker's line

// Rows of words and small figures over a board, as a list of lines `[[x, y], ...]` in metres from its lower left corner.
function writingOn(wide, high, share, chance) {
  const lines = [],
    margin = 0.08,
    column = Math.min(1.5, wide - margin * 2),
    columns = Math.max(1, Math.floor((wide - margin * 2) / column)),
    row = 0.115;
  for (let c = 0; c < columns; c++) {
    const left = margin + c * ((wide - margin * 2) / columns);
    let y = high - margin - 0.04;
    while (y > margin + 0.05) {
      if (chance() > share) {
        y -= row;
        continue;
      }
      if (chance() < 0.16 && y > 0.5) {
        // a figure: two axes with a curve between them
        const size = 0.3 + 0.1 * chance(),
          bend = 0.4 + chance();
        lines.push([
          [left + 0.1, y],
          [left + 0.1, y - size],
          [left + 0.1 + size * 1.4, y - size],
        ]);
        lines.push(
          Array.from({ length: 9 }, (_, i) => [
            left + 0.12 + (size * 1.3 * i) / 8,
            y - size + 0.02 + size * 0.85 * (i / 8) ** (0.5 + bend),
          ]),
        );
        y -= size + 0.12;
        continue;
      }
      let x = left + (chance() < 0.3 ? 0.12 : 0);
      const end = left + column * (0.45 + 0.5 * chance());
      while (x < end) {
        // a word: a run of ups and downs, no letter of any script
        const letters = 2 + Math.floor(chance() * 7),
          word = [];
        for (let i = 0; i <= letters * 2; i++) word.push([x + i * 0.0135, y + (i % 2 ? 0.012 + 0.024 * chance() : -0.004 * chance())]);
        lines.push(word);
        x += letters * 0.027 + 0.05;
      }
      y -= row;
    }
  }
  return lines;
}

/**
 * The board. On a wall the joint is under its lower edge, the wall behind it; on a stand, on the floor. Joints: `faces`, the middle of each board, `ledge`, where
 * chalk and pens lie, `head`, the middle of its upper edge.
 */
export const writingBoard = definePart(
  'writingBoard',
  {
    wide: [2.4, 0.2, 40, 'm'], // of all of it
    high: [1.2, 0.2, 6, 'm'], // of one board
    up: [null, 0, 5, 'm'], // its lower edge over the joint; null, 0.9 on a stand and 0 on a wall
    across: [1, 1, 12], // boards side by side
    sliding: [1, 1, 4], // one behind another, pushed up and down by turns
    slid: [0.35, 0, 1], // how far those behind stand over the front one, as a share of a board's height
    surface: [0xf1f2ee], // 0x2c4a3e a green one, 0x2a2c2c slate
    ink: [[0x23407c, 0x1e2226, 0xa03028]],
    written: [0.45, 0, 1], // how full it is; 0 for a clean one
    frame: [0xb4b7b8],
    rim: [0.03, 0, 0.3, 'm'], // how broad the frame is
    tray: [true], // the ledge under it
    stand: ['wall'], // or 'castors', 'legs'
  },
  (into, own) => {
    const { wide, high, across, sliding, slid, surface, ink, written, frame, rim, tray, stand, seed, detail } = own,
      up = own.up ?? (stand === 'wall' ? 0 : 0.9),
      chance = mulberry32(seed),
      each = wide / across,
      metal = C(frame),
      faces = [],
      inks = [ink].flat();
    let head = 0;
    for (let i = 0; i < across; i++)
      for (let layer = 0; layer < sliding; layer++) {
        const x = (i + 0.5) * each - wide / 2,
          y = up + layer * high * slid,
          z = 0.05 + (sliding - 1 - layer) * 0.045,
          broad = each - (across > 1 ? 0.03 : 0);
        head = Math.max(head, y + high);
        within(into, 'polished', own, builder => builder.box(x, y + rim / 2, z, broad - rim, high - rim, 0.016, C(surface)));
        within(into, 'iron', own, builder => {
          if (!rim) return;
          const stick = (from, to, across) =>
              timber(builder, from, to, { wide: rim, thick: 0.026, ease: 0.002, step: Infinity, across }, metal),
            [side, half] = [(broad - rim) / 2, (high - rim) / 2];
          for (const way of [-1, 1]) {
            stick([x + way * side, y, z], [x + way * side, y + high, z], [1, 0, 0]);
            stick([x - side + rim / 2, y + high / 2 + way * half, z], [x + side - rim / 2, y + high / 2 + way * half, z], [0, 1, 0]);
          }
        });
        // what one behind another carries is seen only where it stands over the front one
        const shown = layer ? high * slid : high;
        if (written && !detail)
          within(into, 'cloth', own, builder => {
            for (const line of writingOn(broad - rim * 2, shown - rim * 2, written, chance)) {
              const color = C(inks[Math.floor(chance() * inks.length)]);
              paintedLine(
                builder,
                line.map(([a, b]) => [x - broad / 2 + rim + a, y + high - shown + rim + b]),
                { wide: STROKE, over: z + 0.0095 },
                color,
              );
            }
          });
        faces.push(standAt(own, [x, y + high / 2, z + 0.012], broad, undefined, { high }));
      }
    within(into, 'iron', own, builder => {
      const bar = (from, to, broad, thick, more) =>
          timber(builder, from, to, { wide: broad, thick, ease: 0.002, step: Infinity, ...more }, metal),
        front = 0.05 + (sliding - 1) * 0.045;
      if (tray) bar([-wide / 2 + 0.05, up + 0.007, front + 0.05], [wide / 2 - 0.05, up + 0.007, front + 0.05], 0.09, 0.014);
      if (sliding > 1)
        for (let i = 0; i <= across; i++) {
          const x = Math.min(Math.max(i * each - wide / 2, 0.02 - wide / 2), wide / 2 - 0.02);
          bar([x, up, 0.03], [x, head + 0.04, 0.03], 0.05, 0.05);
        }
      if (stand === 'wall') return;
      for (const s of [-1, 1]) {
        const x = s * (wide / 2 + 0.01),
          foot = stand === 'castors' ? 0.08 : 0.02;
        bar([x, foot, 0.05], [x, head, 0.05], 0.04, 0.03);
        bar([x, foot, -0.27], [x, foot, 0.37], 0.04, 0.03);
        if (stand === 'castors') for (const z of [-0.24, 0.34]) bar([x, 0, z], [x, foot, z], 0.022, 0.05, { tones: [0.4, 0.5] });
      }
      bar([-wide / 2, 0.2, 0.05], [wide / 2, 0.2, 0.05], 0.03, 0.03);
    });
    return {
      faces,
      ledge: standAt(own, [0, up + 0.014, 0.1 + (sliding - 1) * 0.045], wide - 0.1, 0.09),
      head: standAt(own, [0, head, 0.05], wide),
    };
  },
);
