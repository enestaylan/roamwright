/**
 * What the shops of Bilkent Center sell beside the goods of the market (`goods.js`), as rows that `shelfGoods` takes. Colours are read off the photographs of the shops; no maker of these exists.
 *
 * @module
 */
const on = (form, wide, high, deep, more) => ({ form, wide, high, deep, ...more });

/** Small bottles, tubes and boxes on a shelf of care for skin and hair, each kind of one house in its colour. */
export const CARE = {
  pale: [
    on('bottle', 0.055, 0.17, 0.05, { color: 0xf0e4dc, lid: 0xd9a0a8, gloss: 0.8 }),
    on('carton', 0.06, 0.13, 0.05, { color: 0xf2ece8 }),
  ],
  blue: [
    on('bottle', 0.06, 0.2, 0.05, { color: 0x2a6ab0, lid: 0xf2f4f6, gloss: 0.8 }),
    on('carton', 0.07, 0.15, 0.05, { color: 0x7ab4d8 }),
  ],
  green: [
    on('bottle', 0.06, 0.2, 0.05, { color: 0x5a9a4a, lid: 0xf2f4ee, gloss: 0.8 }),
    on('tub', 0.08, 0.07, 0.08, { color: 0xd8e4b8, lid: 0x3a6a34 }),
  ],
  pink: [
    on('bottle', 0.055, 0.18, 0.05, { color: 0xd8487a, lid: 0xf6e8ec, gloss: 0.8 }),
    on('carton', 0.06, 0.12, 0.05, { color: 0xf0a8be }),
  ],
  gold: [
    on('bottle', 0.05, 0.14, 0.05, { color: 0xd8a850, lid: 0x2a2422, gloss: 0.9 }),
    on('carton', 0.07, 0.13, 0.06, { color: 0x2c2a2c }),
  ],
};

const lipstick = color => on('bottle', 0.022, 0.075, 0.022, { color, lid: 0x1a1a1c, gloss: 0.9, gap: 0.012, run: 10 });
/** Lipsticks and little pots of colour in rows, on black shelves. */
export const PAINTS = [
  [lipstick(0xb8203a), lipstick(0xd86a7a), lipstick(0x8a1c34), on('tub', 0.05, 0.03, 0.05, { color: 0x1c1c1e, lid: 0xe0a898 })],
  [
    on('tub', 0.055, 0.03, 0.055, { color: 0xe8c4a4, lid: 0x1c1c1e }),
    lipstick(0xe0a080),
    on('carton', 0.05, 0.11, 0.03, { color: 0xf0c8c0 }),
    lipstick(0xc0506a),
  ],
];

/** Flat packs of stockings, white and black, hung close. */
export const STOCKINGS = [0xf4f2ee, 0x2a282a, 0xf0dcd0, 0xe4e0dc].map(color =>
  on('pack', 0.13, 0.19, 0.03, { color, gap: 0.03, gloss: 0.4 }),
);

/** Frames in rows on a lit wall: dark, tortoise and clear. */
export const FRAMES = [0x1c1c1e, 0x5a3420, 0x30343c, 0x8a2f2a, 0xa8acb0].map(color =>
  on('pack', 0.135, 0.042, 0.04, { color, gap: 0.05, gloss: 0.9, run: 3 }),
);

/** Handbags in a row. */
export const BAGS = [0x7a4a2a, 0x1f1c1c, 0xb8966c, 0x8a2f2c, 0x3a4a5a].map(color =>
  on('bag', [0.24, 0.34], [0.2, 0.28], 0.13, { color, gap: 0.16, gloss: 0.5, run: 1 }),
);

/** Telephones lying in a row on a table, the pads and their boxes. */
export const PHONE = {
  laid: [on('book', 0.075, 0.012, 0.15, { color: 0x17181b, gap: 0.24, gloss: 0.95, run: 2 }), on('book', 0.075, 0.012, 0.15, { color: 0x6a7f9a, gap: 0.24, gloss: 0.95, run: 2 })], // prettier-ignore
  pads: [on('book', 0.24, 0.012, 0.17, { color: 0x1a1b1e, gap: 0.3, gloss: 0.95, run: 1 }), on('book', 0.075, 0.012, 0.15, { color: 0x17181b, gap: 0.22, gloss: 0.95, run: 2 })], // prettier-ignore
  boxes: [on('carton', 0.09, 0.17, 0.05, { color: 0xf4f4f2, gap: 0.05 }), on('carton', 0.16, 0.12, 0.08, { color: 0x23252a, gap: 0.05 })],
  cases: [0x24262a, 0xc8344a, 0x3a78b0, 0xe8c04a].map(color => on('pack', 0.09, 0.17, 0.02, { color, gap: 0.045, run: 3 })),
};

/** Boxes of chocolates and pralines, brown and gold with a red one between. */
export const CHOCOLATE = {
  boxes: [0x4a2414, 0xc89a4a, 0x7a1c24, 0xf0e2c8].map(color =>
    on('carton', [0.14, 0.24], [0.05, 0.16], 0.14, { color, gap: 0.03, layers: 2, run: 2 }),
  ),
  pralines: [0x3a1c10, 0x6a3a1e, 0xeadabc, 0x2c1610].map(color =>
    on('tin', 0.034, 0.022, 0.034, { color, lid: color, gap: 0.012, run: 9, gloss: 0.5 }),
  ),
};

/** Tubs of powder with wide lids, black and red, white and blue. */
export const TUBS = [0x1c1d20, 0xb8242a, 0xf2f2f0, 0x1f4f9a, 0xe8a01c].map(color =>
  on('jug', 0.17, 0.27, 0.17, { color, lid: 0x18181a, gloss: 0.7, run: 2, gap: 0.03 }),
);

/** Pots and pans, and the crockery beside them. */
export const TABLEWARE = {
  pots: [0x2a2a2c, 0x8a2026, 0xe6ded0].map(color => on('tin', 0.24, 0.13, 0.24, { color, lid: 0x3c3c3e, gap: 0.06, run: 1, gloss: 0.7 })),
  cups: [0xf4f2ec, 0xa8c0c4, 0xe0b8a8].map(color => on('mug', 0.085, 0.09, 0.085, { color, lid: 0x5a5650, gap: 0.03, run: 4, gloss: 0.7 })),
  bowls: [0xf4f2ec, 0xd8c8a8].map(color => on('tub', 0.16, 0.07, 0.16, { color, lid: color, gap: 0.05, run: 2, layers: 2, gloss: 0.7 })),
};

/** Towels and linen, folded and piled, in quiet colours. */
export const LINEN = [0xf0ebe0, 0xd8c8b4, 0xa8b4b0, 0xc8a8a0, 0x8a94a4].map(color =>
  on('pack', [0.3, 0.36], 0.09, 0.28, { color, gap: 0.05, layers: 3, run: 1, gloss: 0.05 }),
);
/** Packed quilts, thick and pale. */
export const QUILTS = [0xf2efe8, 0xdcd4d8, 0xc8d0d8].map(color => on('bag', 0.5, 0.26, 0.3, { color, gap: 0.04, run: 1, gloss: 0.5 }));

/** What a builders' shop has on its high shelves: tins of paint, boxes of tools, sacks. */
export const BUILDING = {
  paint: [0xf2f2ee, 0x2a6ab0, 0xc8302c].map(color =>
    on('tin', 0.2, 0.24, 0.2, { color, lid: 0xb8babc, gap: 0.02, run: 3, layers: 2, gloss: 0.6 }),
  ),
  tools: [0x1f2124, 0xe2711d, 0x2a5a3a, 0xe8c02c].map(color =>
    on('carton', [0.16, 0.34], [0.12, 0.24], 0.2, { color, gap: 0.03, layers: 2 }),
  ),
  sacks: [0xc8b48a, 0x7a8a6a].map(color => on('bag', 0.4, 0.3, 0.3, { color, gap: 0.03, layers: 2, run: 2 })),
  house: [0x4a90b8, 0xd8d8d4, 0x7ab04a].map(color => on('tub', 0.26, 0.2, 0.26, { color, lid: 0xe8e8e4, gap: 0.03, run: 2, layers: 2 })),
};

/** Watches on their little cushions, seen from far as dark and gold rounds. */
export const WATCHES = [0x1c1c1e, 0xc8a050, 0xb8bcc0, 0x5a3420].map(color =>
  on('tin', 0.045, 0.06, 0.05, { color, lid: 0xe8e4dc, gap: 0.045, run: 3, gloss: 0.95 }),
);

/** Books lying in piles on a table, and those that stand. */
export const BOOKS = {
  piled: [0xc8302c, 0x24507a, 0xe8d8a8, 0x2a2a2c, 0x4a7a5a, 0xe0862a].map(color =>
    on('carton', 0.15, 0.028, 0.21, { color, gap: 0.05, layers: 7, run: 1, gloss: 0.3 }),
  ),
};
