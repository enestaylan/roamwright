/**
 * The long house of the staff at the corner of 2. Sokak and 1610. Sokak, which 12. and 13. Lojman share (lojmans/06, 15, 19, 21, 48, 50): four storeys of white plaster, faced with travertine at its
 * corners as far as the third, dark window frames with a railing before those that go down to the floor, two stairs in bays of stone, and rows of panels on the southern slopes of a low roof. Street
 * views of 2020 and the satellite of 2026 show it where the map of 2016 still draws four houses. No picture shows its southern front: the windows there are as those of the northern one.
 * @module
 */
/** What the long houses of the staff are made of, and their windows: this one's, and those of its younger sister (east-block.js). */
export const STONE = { surface: 'stone', colour: 0xdccfb6, wear: 0.22 },
  PLASTER = { surface: 'render', colour: 0xe8eaec, wear: 0.12 },
  DARK = 0x33363a,
  STEEL = 0x59636b,
  WINDOW = {
    ...{
      every: 3.6,
      width: 1.2,
      sill: 0.35,
      head: 2.45,
      sunk: 0.14,
      panes: [1, 1],
      bar: 0.07,
      frame: DARK,
      room: 'home',
      stain: 0.12,
      ledge: null,
    },
    guard: { upright: true, bars: 9, high: 0.95, thick: 0.016, out: 0.13, colour: 0x1f2224 },
  },
  BROAD = { width: 2, panes: [2, 1], guard: { ...WINDOW.guard, bars: 16 } },
  NARROW = { width: 1.05 },
  FACED = { wall: STONE, upper: { from: 3, wall: PLASTER } }; // stone as far as the third storey

/** What its walls are, as the `looks` of `houseBody`: windows by metres from the left end of a wall as it is seen from outside, below nought from its right one. */
export const LONG_BLOCK_LOOKS = {
  made: { windows: null, wall: PLASTER, base: null, bands: null },
  faced: { windows: null, ...FACED },
  stair: {
    margin: 0.1,
    windows: { ...WINDOW, width: 0.55, sill: 0.9, head: 2.6, guard: null, room: 'stair', at: [0.55, -0.55] },
    wall: STONE,
  },
  // the northern front from its east end to its west
  northEast: { windows: { ...WINDOW, at: [1, { at: 4.1, ...BROAD }] } },
  byStairEast: { windows: { ...WINDOW, at: [{ at: 1.8, width: 1.4 }] } },
  north: {
    windows: {
      ...WINDOW,
      at: [{ at: 2.8, ...NARROW }, { at: 5.8, ...NARROW }, { at: 8.8, width: 1.4 }, { at: 12.3, ...BROAD }, { at: 16.6, ...BROAD }, { at: 21.2, ...BROAD }, { at: 24.4, width: 1.4 }, { at: 27.8, ...BROAD }], // prettier-ignore
    },
  },
  byStairWest: { windows: { ...WINDOW, at: [{ at: 2.3, width: 1.4 }] } },
  northWest: {
    windows: {
      ...WINDOW,
      at: [
        { at: 1.5, ...BROAD },
        { at: 4.2, ...NARROW },
        { at: 6.4, ...NARROW },
      ],
    },
  },
  // an end: a window at either corner, a slit between them
  west: { windows: { ...WINDOW, at: [1.7, { at: 7.2, width: 0.6, guard: null }, { at: -3.6, ...BROAD }] }, ...FACED },
  east: { windows: { ...WINDOW, at: [{ at: 3.6, ...BROAD }, { at: -7.2, width: 0.6, guard: null }, -1.7] }, ...FACED },
  south: { windows: WINDOW },
  garden: { windows: { ...WINDOW, ...BROAD, every: 4 } },
};

const row = (from, look, more) => ({ from, look, ...more }),
  panels = (...rows) => rows.map(([along, up, count]) => ({ along, up, count }));

/** Its words for `houseBody`, places as `x,z`. `walls`: from each corner on to the next what the wall is, from the north-west one eastward; the panels as the satellite counts them. */
export const LONG_BLOCK = {
  ...{ name: '12. ve 13. Lojman', y: -40.2, colour: 0xe6e5e1, look: 'made', isInSlope: true, storeys: [3, 3, 3, 3] },
  door: { wide: 1.5, high: 2.35, leaves: 2, look: { frame: DARK } },
  pipe: { colour: 0x2d3a3a },
  walls: [
    row('32,-650.28', 'faced'), // the slabs stand a little before the plaster
    row('34.6,-650.28', 'made'),
    row('34.6,-650.2', 'northWest', { pipes: [3.05] }),
    row('42.3,-650.2', 'made'),
    row('42.3,-648.7', 'stair'),
    row('44.9,-648.7', 'made'),
    row('44.9,-650.2', 'byStairWest'),
    row('48.7,-650.2', 'made'),
    row('48.7,-648.8', 'north', { pipes: [4.3] }),
    row('79,-648.8', 'made'),
    row('79,-650.2', 'byStairEast'),
    row('82.4,-650.2', 'made'),
    row('82.4,-648.7', 'stair'),
    row('85,-648.7', 'made'),
    row('85,-650.2', 'northEast', { pipes: [2.1] }),
    row('91.4,-650.2', 'made'),
    row('91.4,-650.28', 'faced'),
    row('95.3,-650.28', 'east', { pipes: [11.3], panels: panels([2.3, 0.1, 13], [3.5, 1.8, 11], [6, 3.5, 7]) }),
    row('95.3,-630.6', 'garden', { pipes: [4.45], panels: panels([1, 0.1, 18], [1, 1.8, 16], [1, 3.5, 13], [7, 5.2, 6]) }),
    row('74.4,-630.6', 'made'),
    row('74.4,-629.2', 'south', { panels: panels([2.9, 0.1, 19], [5, 1.8, 14], [8, 3.5, 9], [10.1, 5.2, 5]) }),
    row('50.5,-629.2', 'made'),
    row('50.5,-630.6', 'garden', { pipes: [7.25], panels: panels([2.3, 0.1, 13], [4.6, 1.8, 13], [7.4, 3.5, 10], [8.9, 5.2, 4]) }),
    row('32,-630.6', 'west', { pipes: [8.3], panels: panels([4, 0.1, 13], [5.1, 1.8, 11], [7, 3.5, 7]) }),
  ],
  roof: {
    ...{ kind: 'pitched', slope: 0.27, eave: 0.9, surface: 'pantiles', colour: 0xb08468, wear: 0.3 },
    // each wing to its own ridge
    parts: [
      '32,-650.2 32,-630.6 48.7,-630.6 48.7,-650.2',
      '79,-650.2 79,-630.6 95.3,-630.6 95.3,-650.2',
      '32,-648.8 32,-630.6 95.3,-630.6 95.3,-648.8',
      '50.5,-648.8 50.5,-629.2 74.4,-629.2 74.4,-648.8',
    ],
    ...{ soffit: { surface: 'paint', colour: STEEL, wear: 0.25 }, gutter: { surface: 'metal', colour: STEEL, wear: 0.3 } },
    chimneys: '47.6,-641.3 58.8,-640 72.4,-640 80,-641.4',
    stack: { wide: 1, deep: 0.8, high: 0.75, surface: 'render', colour: 0xb08468, cap: 0xa06a50, pots: null },
  },
};
