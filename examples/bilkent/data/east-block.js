/**
 * The long house of the staff on 1598. Cadde which 14. and 15. Lojman share, as the satellite of 2026 shows it (lojmans/07): a hipped roof of 54 by 25 m with panels on three slopes, a paved bridge from
 * the street to a door in its western half, and south of its eastern half a sunk strip under a rail. In July 2020 the older houses still stood there (lojmans/54, 55). The street falls by one storey
 * between its halves, so each has its door on a floor of its own. No picture shows its walls: they are as those of its elder sister (`long-block.js`), built by the same hands a few years before.
 * @module
 */
import { BROAD, DARK, NARROW, PLASTER, STEEL, STONE, WINDOW } from './long-block.js';

// stone as far as the third storey, which is the first over the floor of its eastern door
const FACED = { wall: STONE, upper: { from: 2, wall: PLASTER } },
  // a wide window and a narrow one by turns
  turns = (first, ...steps) => steps.map((step, i) => ({ at: first + step, ...(i % 2 ? NARROW : BROAD) }));

/** What its walls are, as the `looks` of `houseBody`. */
export const EAST_BLOCK_LOOKS = {
  made: { windows: null, wall: PLASTER, base: null, bands: null },
  faced: { windows: null, ...FACED },
  stair: {
    ...{ margin: 0.1, wall: STONE },
    windows: { ...WINDOW, width: 0.55, sill: 0.9, head: 2.6, guard: null, room: 'stair', at: [0.55, -0.55] },
  },
  // its two long fronts: the flats to each side of a stair
  northern: { windows: { ...WINDOW, at: turns(1.8, 0, 3.4, 6.8, 11.2, 15.2, 18.6, 22, 25.4, 28.8, 32.2, 36.4, 40.4, 43.8) } },
  southEast: { windows: { ...WINDOW, at: turns(1.8, 0, 3.2, 6.4, 8.6) } },
  southMiddle: { windows: { ...WINDOW, at: turns(1.7, 0, 3.4, 7, 10.6, 14) } },
  southWest: { windows: { ...WINDOW, at: turns(1.9, 0, 3.4, 6.4, 9.2) } },
  // an end: a window at either corner, slits between them
  end: {
    windows: { ...WINDOW, at: [1.7, { at: 5.2, ...BROAD }, { at: 9.4, width: 0.6, guard: null }, { at: -9.4, width: 0.6, guard: null }, { at: -5.2, ...BROAD }, -1.7] }, // prettier-ignore
    ...FACED,
  },
};

const row = (from, look, more) => ({ from, look, ...more }),
  panels = (...rows) => rows.map(([along, up, count]) => ({ along, up, count }));

/** Its words for `houseBody`, places as `x,z`: its floor is that of the eastern door, a storey over the lowest. `walls` from the north-west corner eastward; the panels and stacks as the satellite has them. */
export const EAST_BLOCK = {
  ...{ name: '14. ve 15. Lojman', y: -38.3, colour: 0xe6e5e1, look: 'made', isInSlope: true, storeys: [3, 3, 3, 3], cellars: 1 },
  door: { wide: 1.5, high: 2.35, leaves: 2, look: { frame: DARK } },
  pipe: { colour: 0x2d3a3a },
  walls: [
    row('136.6,-601.38', 'faced'), // the slabs stand a little before the plaster
    row('139.2,-601.38', 'made'),
    row('139.2,-601.3', 'northern', { pipes: [9.6, 38] }),
    row('186.7,-601.3', 'made'),
    row('186.7,-601.38', 'faced'),
    row('189.3,-601.38', 'end', { pipes: [11.5], panels: panels([3.6, 0.1, 15], [5.6, 1.8, 11], [6.6, 3.5, 7]) }),
    row('189.3,-578.22', 'faced'),
    row('186.7,-578.22', 'made'),
    row('186.7,-578.3', 'southEast', { pipes: [11.4] }),
    row('174.8,-578.3', 'made'),
    row('174.8,-579.8', 'stair'),
    row('172.2,-579.8', 'made'),
    row('172.2,-578.3', 'southMiddle', { pipes: [8.7], panels: panels([-14.8, 0.1, 45], [-12.6, 1.8, 41], [-9.4, 3.5, 36], [-7.8, 5.2, 10], [7.7, 5.2, 8], [20.2, 5.2, 4]) }), // prettier-ignore
    row('154.8,-578.3', 'made'),
    row('154.8,-579.8', 'stair'),
    row('152.2,-579.8', 'made'),
    row('152.2,-578.3', 'southWest', { pipes: [0.5] }),
    row('139.2,-578.3', 'made'),
    row('139.2,-578.22', 'faced'),
    row('136.6,-578.22', 'end', { pipes: [11.5], panels: panels([3.2, 0.1, 16], [5.2, 1.8, 11], [7.4, 3.5, 8]) }),
  ],
  roof: {
    ...{ kind: 'pitched', slope: 0.27, eave: 0.9, surface: 'pantiles', colour: 0xb08468, wear: 0.3 },
    parts: ['136.6,-601.3 136.6,-578.3 189.3,-578.3 189.3,-601.3'],
    ...{ soffit: { surface: 'paint', colour: STEEL, wear: 0.25 }, gutter: { surface: 'metal', colour: STEEL, wear: 0.3 } },
    chimneys: '146,-589.8 153.2,-592.5 165.8,-592.5 180.2,-589 160.2,-586 173.2,-586',
    stack: { wide: 1, deep: 0.8, high: 0.75, surface: 'render', colour: 0xb08468, cap: 0xa06a50, pots: null },
  },
};
