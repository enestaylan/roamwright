/** The small house of `walk-in-building.html` and its tests: two storeys and a cellar, a hall through both with a gallery, a stair that turns. @module */

export const SMALL_HOUSE = {
  name: 'The small house',
  at: [0, 0],
  outline: [[0, 0], [0, 12], [20, 12], [20, 0]], // prettier-ignore
  cellars: 1,
  front: {
    wall: { surface: 'render', colour: 0xd8cdb8, wear: 0.4 },
    windows: { every: 2.5, width: 1.3, sill: 0.85, head: 2.6, panes: [2, 1] },
    base: { high: 0.5, surface: 'stone', colour: 0x8d877b },
  },
  fronts: [{ near: [10, 12], windows: { every: 2.5, width: 1.7, head: 2.8 } }],
  storeys: [
    {
      height: 2.9,
      rooms: {
        cut: 'x',
        at: [6, 14],
        parts: [{ name: 'store', doors: ['below'] }, { name: 'below' }, { name: 'plant', doors: ['below'] }],
      },
      stairs: [{ area: [6.4, 0.6, 9, 5.4], up: '-z', turns: 1 }],
    },
    {
      height: 3.4,
      rooms: {
        ...{ cut: 'x', at: [6, 14] },
        parts: [
          { cut: 'z', into: 2, part: { name: 'class', use: 'classroom', doors: [{ to: 'hall', along: 0.3 }] } },
          {
            ...{ name: 'hall', floor: { surface: 'granite', colour: 0xa39c90 } },
            doors: [
              { at: [10, 12], kind: 'revolving', radius: 1.1, name: 'main' },
              { at: [12.6, 12], wide: 0.95, leaves: 1, name: 'beside' },
              { at: [11, 0], name: 'garden' },
            ],
          },
          { name: 'reading', sides: { hall: 'glass' }, doors: [{ to: 'hall', along: 0.8 }], floor: { surface: 'wood', colour: 0x9a7448 } },
        ],
      },
      stairs: [{ area: [6.4, 0.6, 9, 5.4], up: '-z', turns: 1 }],
    },
    {
      height: 3.2,
      rooms: {
        ...{ cut: 'x', at: [6, 14] },
        parts: [
          { name: 'office', use: 'office', doors: [{ to: 'gallery', along: 0.7 }] },
          {
            cut: 'z',
            at: [6.6],
            parts: [
              { name: 'gallery', sides: { void: 'open' } },
              { name: 'void', over: 'hall' },
            ],
          },
          { name: 'seminar', use: 'seminarRoom', doors: ['gallery'] },
        ],
      },
    },
  ],
};
