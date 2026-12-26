/**
 * Painted cards as things: one with its sign on it, lying or standing, and a pack with its backs up. The painting itself is `buildCardEmblem` of
 * `geometry/rooms/card-emblem.js`; here it is told in the words and the 0xrrggbb colours of a row of data.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cardDeck, paintedCard } from 'roamwright/geometry/props/painted-card.js';
 *
 * const table = new GeometryBuilder();
 * paintedCard(table, { sign: 'crescent', field: [0x2a2144, 0x0e0b1a], mark: 0xa99bd6 });
 * cardDeck(table, { count: 30, back: 0x4a1c18 });
 * ```
 *
 * @level part
 * @need a card of a fortune teller's or a gambler's pack, with a sign of my own on it
 * @module
 */
import { definePart, inFrame } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { CARD_SIGILS, buildCardEmblem } from '../rooms/card-emblem.js';
import { builderOf } from './craft.js';
import { flatPiece } from './timber.js';

/**
 * One card. It lies on its back with its face up, the top of its picture to -z, or `stands` upright about its joint with its face to +z.
 * `sign` is what is painted on it: a name of `CARD_SIGILS`, or a drawer of your own (`CardSigil`).
 */
export const paintedCard = definePart(
  'paintedCard',
  {
    wide: [0.125, 0.02, 10, 'm'],
    long: [0.19, 0.03, 15, 'm'],
    thick: [0.004, 0.001, 0.5, 'm'],
    stands: [false],
    sign: ['dagger'],
    field: [[0x5b4a30, 0x251d12]], // behind the sign, at the top and at the foot
    mark: [0xe2d3a6], // the sign itself
    accent: [null], // its smaller parts
    frame: [null], // the gilt round the field
    light: [null], // what catches the light
    stock: [null], // the card
    back: [null],
    backFrame: [null],
    bright: [1, 0.1, 6, 'times'], // how much brighter than its colours the sign and the gilt are, for one that glows
  },
  (into, own) => {
    const { wide, long, thick, stands, sign, field, bright } = own,
      sigil = typeof sign === 'string' ? CARD_SIGILS[sign] : sign,
      gain = (color, times) => C(color).map(value => value * times),
      told = Object.entries({
        accentColor: [own.accent, bright * 0.9],
        frameColor: [own.frame, bright * 0.85],
        highlightColor: [own.light, bright * 1.1],
        stockColor: [own.stock, 0.95],
        backColor: [own.back, 0.78],
        backFrameColor: [own.backFrame, bright * 0.7],
      }).filter(([, [color]]) => color !== null);
    if (!sigil) throw new Error(`No sign is called "${sign}". Take one of ${Object.keys(CARD_SIGILS).join(', ')}, or give what draws one.`);
    const builder = builderOf(into, 'cloth');
    inFrame(builder, own, () =>
      buildCardEmblem(builder, {
        sigil,
        width: wide,
        length: long,
        thickness: thick,
        orientation: stands ? 'upright' : 'flat',
        fieldTop: C(field[0]),
        fieldBottom: C(field[1]),
        sigilColor: gain(own.mark, bright),
        ...Object.fromEntries(told.map(([name, [color, times]]) => [name, gain(color, times)])),
      }),
    );
    return {};
  },
);

/** A pack of them with their backs up, each a little askew. Joint: none. */
export const cardDeck = definePart(
  'cardDeck',
  {
    count: [9, 1, 200],
    wide: [0.125, 0.02, 10, 'm'],
    long: [0.19, 0.03, 15, 'm'],
    thick: [0.005, 0.0005, 0.5, 'm'], // of each
    askew: [0.05, 0, 1, 'radians'],
    stock: [0xcdbf98],
    back: [0x4a1c18],
    gilt: [0xb08a42], // the lozenge on the back
  },
  (into, own) => {
    const { count, wide, long, thick, askew, detail, seed } = own,
      chance = mulberry32(seed),
      builder = builderOf(into, 'cloth'),
      plate = (outline, y, high, turn, color) => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        flatPiece(builder, outline.map(([x, z]) => [x * c + z * s, z * c - x * s]), { low: y, high: y + high, ease: 0 }, C(color)); // prettier-ignore
      },
      oblong = (w, l) => [[-w / 2, -l / 2], [-w / 2, l / 2], [w / 2, l / 2], [w / 2, -l / 2]], // prettier-ignore
      seen = detail ? count - 1 : 0; // farther off the pack is one block with the uppermost on it
    inFrame(builder, own, () => {
      if (seen) plate(oblong(wide, long), 0, thick * seen, 0, own.stock);
      for (let i = seen; i < count; i++) {
        const turn = (chance() - 0.5) * 2 * askew;
        plate(oblong(wide, long), i * thick, thick * 0.92, turn, own.stock);
        if (i < count - 1) continue; // of the rest only the edges are seen
        plate(oblong(wide * 0.9, long * 0.93), (i + 0.92) * thick, thick * 0.08, turn, own.back);
        for (const [w, l, color, up] of [[0.82, 0.88, own.gilt, 0], [0.78, 0.855, own.back, 1]]) plate(oblong(wide * w, long * l), (i + 1 + up * 0.06) * thick, thick * 0.06, turn, color); // prettier-ignore
        plate([[0, -long * 0.24], [-wide * 0.24, 0], [0, long * 0.24], [wide * 0.24, 0]], (i + 1.12) * thick, thick * 0.06, turn, own.gilt); // prettier-ignore
      }
    });
    return {};
  },
);
