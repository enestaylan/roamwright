/**
 * What of a lift is seen from the floor: its opening with the leaves that slide, the plate with its buttons, the lamp that tells where it is. All have
 * the wall behind them at z = 0 and the floor at y = 0. The leaves stand as far open as they are told; behind them is the car.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { liftButtons, liftFront } from 'roamwright/geometry/props/lift-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { plate, head } = liftFront(into, { wide: 1.1, open: 0.4 });
 * liftButtons(into, { at: plate.at, ways: 2, lit: [0] });
 * ```
 *
 * @level part
 * @need a lift door, an elevator, its call button, the number of the floor over it
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const BEHIND = FACES.filter(([, , out]) => out < 0),
  SEAM = 0.004, // metres between two leaves that are shut
  ROUND = [18, 10, 6],
  AHEAD = new Matrix4().makeRotationX(Math.PI / 2);

/**
 * Its opening: a frame, the sill, the leaves, and the car where they stand open. Joints: `plate` (on the wall beside it, where a hand finds the buttons),
 * `head` (over it, for the number), `car` (the floor of the car), `mat` (where one waits).
 */
export const liftFront = definePart(
  'liftFront',
  {
    wide: [0.9, 0.4, 6, 'm'], // of the way in
    high: [2.1, 0.5, 6, 'm'],
    leaves: [2, 1, 8], // half of them to each side; all to one side with `aside`
    aside: [false],
    open: [0, 0, 1],
    frame: [0.09, 0, 0.6, 'm'], // its breadth
    out: [0.02, 0, 0.4, 'm'], // how far it stands out of the wall
    sunk: [0.05, 0.005, 0.5, 'm'], // how deep the leaves lie behind its face
    fill: ['sheet'], // or 'lattice': bars one sees through, as an old lift has
    pane: [0, 0, 1], // the share of a leaf's height that is a narrow window
    deep: [1.4, 0.3, 6, 'm'], // of the car
    of: ['polished'],
    color: [0xb4b9bc], // the leaves
    edge: [0x8f9599], // the frame
    lining: [0x9a958a], // of the car
    shaft: [0x17191b], // the dark behind leaves one sees through, while they are shut
    glow: [0xfff0d6], // the lamp in the car
  },
  (into, own) => {
    const { wide, high, leaves, aside, open, frame, out, sunk, fill, pane, deep, of, color, edge, lining, shaft, glow, detail } = own;
    if (!['sheet', 'lattice'].includes(fill)) throw new Error(`liftFront has no fill "${fill}". It is 'sheet' or 'lattice'.`);
    const face = out - sunk, // of the leaves; behind the wall's own face it wants a hole there
      front = Math.max(0.006, face),
      groups = aside ? 1 : 2,
      each = Math.max(1, Math.round(leaves / groups)),
      half = wide / 2;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, edge);
      if (frame) {
        for (const side of [-1, 1])
          casing(
            [Math.min(side * half, side * (half + frame)), 0, 0],
            [Math.max(side * half, side * (half + frame)), high + frame, Math.max(out, front + 0.01)],
            { against: BEHIND, ease: 0.002 },
          );
        casing([-half, high, 0], [half, high + frame, Math.max(out, front + 0.01)], { against: BEHIND, ease: 0.002 });
      }
      casing([-half, 0, 0], [half, 0.012, Math.max(out, front + 0.01)], { tone: 0.7, ease: 0 });
      const leaf = metalBench(builder, own, color),
        thin = Math.min(0.004, front / (each + 1));
      for (let g = 0; g < groups; g++)
        for (let i = 0; i < each; i++) {
          // the leaf that goes furthest covers those before it
          const broad = wide / groups / each,
            way = open * broad * (each - i),
            from = aside ? -half + i * broad - Math.min(way, i * broad + broad) : i * broad,
            to = from + broad,
            [x0, x1] = aside ? [Math.max(-half, from), Math.max(-half, to)] : [Math.min(half, from + way), Math.min(half, to + way)],
            [start, end] = g ? [-x1 + SEAM / 2, -x0 - SEAM / 2] : [x0 + SEAM / 2, x1 - SEAM / 2],
            z = front - thin * i;
          if (end - start < 0.01) continue;
          if (fill === 'lattice') {
            const bars = Math.max(2, Math.round((end - start) / 0.09));
            for (let k = 0; k <= bars; k++) {
              const x = start + ((end - start) * k) / bars;
              leaf.casing([x - 0.007, 0.02, 0.002], [x + 0.007, high, z], { ease: 0 });
            }
            if (detail < 2)
              for (let row = 0; row * 0.36 < high - 0.4; row++)
                for (let k = 0; k < bars; k++) {
                  const [p, q] = [start + ((end - start) * k) / bars, start + ((end - start) * (k + 1)) / bars],
                    y = 0.06 + row * 0.36;
                  leaf.plate([p, y, z], [q, y + 0.18, z], 0.012, 0.003, { ease: 0 });
                  leaf.plate([p, y + 0.36, z], [q, y + 0.18, z], 0.012, 0.003, { ease: 0 });
                }
            continue;
          }
          const slit = Math.min(0.12, (end - start) * 0.3),
            [low, top] = [high * (0.72 - pane * 0.6), high * 0.86];
          if (!pane) leaf.casing([start, 0.012, 0], [end, high, z], { against: BEHIND, ease: 0.0015 });
          else {
            const middle = (start + end) / 2;
            leaf.casing([start, 0.012, 0], [middle - slit / 2, high, z], { against: BEHIND, ease: 0, tone: 1 });
            leaf.casing([middle + slit / 2, 0.012, 0], [end, high, z], { against: BEHIND, ease: 0, tone: 1 });
            leaf.casing([middle - slit / 2, 0.012, 0], [middle + slit / 2, low, z], { against: BEHIND, ease: 0 });
            leaf.casing([middle - slit / 2, top, 0], [middle + slit / 2, high, z], { against: BEHIND, ease: 0 });
          }
        }
    });
    if (pane || fill === 'lattice' || open)
      within(into, 'cloth', own, builder => {
        // what is behind them: the car, or the dark of its shaft right behind the glass
        const { casing } = metalBench(builder, own, open ? lining : shaft);
        if (!open) return void casing([-half, 0.01, 0], [half, high, 0.001], { ease: 0 });
        casing([-half, -0.02, -deep], [half, 0.004, 0], { ease: 0, tone: 0.6 });
        casing([-half, 0, -deep - 0.02], [half, high, -deep], { ease: 0 });
        for (const side of [-1, 1])
          casing([Math.min(side * half, side * (half + 0.02)), 0, -deep], [Math.max(side * half, side * (half + 0.02)), high, 0], {
            ease: 0,
            tone: 0.9,
          });
        casing([-half, high, -deep], [half, high + 0.02, 0], { ease: 0 });
      });
    if (open)
      within(into, 'glow', own, builder =>
        metalBench(builder, own, glow).casing([-half * 0.6, high - 0.01, -deep * 0.8], [half * 0.6, high - 0.004, -deep * 0.2], {
          ease: 0,
        }),
      );
    return {
      plate: standAt(own, [half + frame + 0.16, 1.05, 0]),
      head: standAt(own, [0, high + frame + 0.06, 0], wide, 0.02, { high: 0.16 }),
      car: standAt(own, [0, 0, -deep / 2], wide, deep),
      mat: standAt(own, [0, 0, 0.6], wide, 0.8),
    };
  },
);

/** The plate one calls it by, or the long one within that has a button for every floor. Its foot at its joint. Joint: `buttons`, the face of each. */
export const liftButtons = definePart(
  'liftButtons',
  {
    ways: [1, 1, 60], // how many buttons, from the lowest
    across: [1, 1, 8],
    round: [0.034, 0.01, 0.2, 'm'], // through a button
    step: [0.062, 0.015, 0.4, 'm'], // from one to the next
    lit: [[]], // which of them are alight, from 0
    thick: [0.006, 0.001, 0.1, 'm'],
    of: ['polished'],
    color: [0xc3c8ca],
    button: [0xe6e6e2],
    glow: [0xffa63d],
  },
  (into, own) => {
    const { ways, across, round, step, lit, thick, of, color, button, glow, detail } = own,
      rows = Math.ceil(ways / across),
      half = (across * step) / 2 + 0.012,
      high = rows * step + 0.05,
      at = i => [((i % across) - (across - 1) / 2) * step, 0.025 + (Math.floor(i / across) + 0.5) * step],
      disc = (builder, i, radius, z0, z1, shade) =>
        turnedAt(builder, new Matrix4().makeTranslation(at(i)[0], at(i)[1], 0).multiply(AHEAD), [[radius, z0], [radius, z1], [0, z1]], { sides: ROUND[detail] }, C(shade)); // prettier-ignore
    within(into, of, own, builder => {
      metalBench(builder, own, color).casing([-half, 0, 0], [half, high, thick], { against: BEHIND, ease: 0.0015 });
      for (let i = 0; i < ways; i++) disc(builder, i, round / 2, thick, thick + 0.003, button);
    });
    if (lit.length)
      within(into, 'glow', own, builder => {
        for (const i of lit) if (i < ways) disc(builder, i, round * 0.62, thick - 0.001, thick + 0.0015, glow);
      });
    return {
      buttons: Array.from({ length: ways }, (_, i) => standAt(own, [at(i)[0], at(i)[1], thick], round, round)),
      top: standAt(own, [0, high, 0], half * 2, thick),
    };
  },
);
