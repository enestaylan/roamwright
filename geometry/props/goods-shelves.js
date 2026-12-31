/**
 * Shelves of a shop with their goods: books, boxes, tins, bottles, cakes or folded cloth, in runs of one kind as a shop has them.
 *
 * ```js
 * import { displayShelves, shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';
 *
 * const { boards } = displayShelves(into, { sides: 2, goods: null }); // bare ones, to be filled shelf by shelf
 * shelfGoods(into, { at: boards[0].at, fits: boards[0], goods: 'books' });
 * displayShelves(into, { goods: 'bottles', wide: 1.2, high: 2, metal: 0x4a3626 }); // a wine merchant's
 * displayShelves(into, { wide: 1.8, bays: 0.9, says: ['TEA', 'COFFEE'], sign: 0x1f3b30 }); // with a name over each stretch
 * ```
 *
 * @level part
 * @need shelves full of goods, books or bottles, in a shop or a store room
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { metalBench } from './sheet-metal.js';
import { layBooks } from './shelf-books.js';
import { BOOK_CLOTHS } from './shelved-books.js';
import { STOCK_FORMS } from './stock-forms.js';
import { tellRow } from './stock-rows.js';
import { strokesOf } from './stroke-letters.js';
import { timber } from './timber.js';
import { turned } from './turned.js';

const PLAIN = { ease: 0, step: Infinity, end: 1 },
  COLOURS = [0xb8452f, 0x2f5f8a, 0xd9b24a, 0x3f7a4f, 0xe6e1d4, 0x5a3f63, 0x26292d];

/**
 * What goods look like on a shelf, metres: breadth and height from and to, depth, the gap to the next, and how many of one kind stand together where a shop does not say. A world's own rows say
 * beside these the `form` of `STOCK_FORMS` they have, the `labels` they wear on the sheet of the room's painter (one is drawn for each run), the `color` and the `lid` under those, how `gloss`y they are, and
 * how many of them stand over each other (`layers`). What `hangs` reaches up to the rail over it.
 */
export const GOODS = Object.freeze({
  books: { form: 'books', wide: [0.4, 0.9], deep: 0.17, stuff: 'cloth' }, // a stretch of them, each of its own cloth and height (shelved-books.js)
  volumes: { form: 'books', isBound: true, wide: [0.4, 0.9], deep: 0.21, stuff: 'cloth' }, // dictionaries and collected works, each of many volumes
  files: { form: 'file', wide: [0.05, 0.08], high: [0.3, 0.32], deep: 0.27, gap: 0.004, stuff: 'cloth', run: 4 },
  boxes: { form: 'carton', wide: [0.08, 0.2], high: [0.1, 0.24], deep: 0.16, gap: 0.012, stuff: 'cloth' },
  tins: { form: 'tin', wide: [0.07, 0.075], high: [0.1, 0.12], deep: 0.07, gap: 0.006, stuff: 'polished', round: true },
  bottles: { form: 'bottle', wide: [0.065, 0.085], high: [0.2, 0.3], deep: 0.08, gap: 0.012, stuff: 'polished', round: true, neck: true },
  cakes: { form: 'pack', wide: [0.06, 0.1], high: [0.035, 0.075], deep: 0.2, gap: 0.03, stuff: 'cloth', run: 4 },
  shoes: { form: 'shoe', wide: [0.095, 0.11], high: [0.1, 0.14], deep: 0.28, gap: 0.025, stuff: 'cloth', run: 2 },
  hung: {
    form: 'garment',
    wide: [0.045, 0.07],
    high: [0.85, 1.2],
    deep: 0.46,
    gap: 0.008,
    stuff: 'cloth',
    run: 5,
    gloss: 0.05,
    hangs: true,
  },
  folded: { form: 'pack', wide: [0.26, 0.32], high: [0.05, 0.16], deep: 0.24, gap: 0.04, stuff: 'cloth' },
});

const rangeOf = range => (Array.isArray(range) ? range : [range, range]);

function kindOf(goods) {
  const kind = typeof goods === 'string' ? GOODS[goods] : goods;
  if (!kind) throw new Error(`There are no goods "${goods}". They are ${Object.keys(GOODS).join(', ')}.`);
  if (kind.form !== 'books' && !STOCK_FORMS[kind.form])
    throw new Error(`Goods have no form "${kind.form}". The forms are ${Object.keys(STOCK_FORMS).join(', ')}.`);
  return kind;
}

const TICKET = [0.062, 0.036, 0.002]; // metres: the price on a shelf's edge
const SET_BACK = 0.018; // metres goods stand behind the front of their board, at most
const FACING = 0.42; // metres of a shelf one kind of goods has, about, where it does not say how many stand side by side

// Where a good's foot is over its board: what hangs reaches up to the rail over it.
const footOf = ({ hangs }, room, tall) => (hangs ? room - tall : 0);

// A stretch of books, told or drawn. Gives its length, with the empty end.
function booksFrom(into, own, { kind, from, to, room, shelf, seed }) {
  layBooks(into, own, {
    ...{ from, to, front: shelf / 2 - SET_BACK, deep: Math.min(kind.deep, shelf - SET_BACK - 0.01), high: room - 0.012, seed },
    ...{
      full: own.full,
      labels: own.labels,
      colors: kind.colors ?? own.colors ?? BOOK_CLOTHS,
      gloss: kind.gloss,
      isBound: kind.isBound,
      lit: own.fits?.lit,
    },
  });
  return to - from;
}

// Tells the runs of a shelf from its left end to its right: each of one kind, as many behind each other as the shelf is deep. A row is told with the gap behind its last good, and that
// too stays before the back of the shelf: it would come out through what the shelf stands against.
function tellRuns(into, own, { kinds, wide, room, shelf }) {
  const { colors = COLOURS, full, seed, tickets } = { ...own, colors: own.colors ?? undefined },
    chance = mulberry32(seed),
    between = range => rangeOf(range)[0] + (rangeOf(range)[1] - rangeOf(range)[0]) * chance(),
    pick = list => list[Math.floor(chance() * list.length)],
    inner = shelf - SET_BACK;
  let x = -wide / 2,
    before = null;
  for (let run = 0; x < wide / 2 - 0.03 && run < 400; run++) {
    const kind = pick(kinds);
    if (kind.form === 'books') {
      x += booksFrom(into, own, { kind, from: x, to: kinds.length > 1 ? Math.min(wide / 2, x + between(kind.wide)) : wide / 2, room, shelf, seed: seed + run * 13 }) + 0.012; // prettier-ignore
      continue;
    }
    let label = kind.labels ? pick(kind.labels) : undefined;
    if (label !== undefined && label === before) label = pick(kind.labels); // not twice the same side by side
    before = label ?? null;
    const gap = kind.gap ?? 0.008,
      size = [
        between(kind.wide),
        Math.min(room - 0.015, between(kind.high)),
        Math.min(Math.max(inner - gap, inner / 2), between(kind.deep)),
      ],
      across = Math.max(1, Math.round(own.run ?? kind.run ?? (FACING * (0.6 + 0.8 * chance())) / (size[0] + gap))),
      fits = Math.floor((wide / 2 - x) / (size[0] + gap)),
      count = [
        Math.min(across, fits),
        Math.max(1, Math.min(kind.layers ?? 1, Math.floor((room - 0.01) / size[1]))),
        Math.max(1, Math.floor(inner / (size[2] + gap))),
      ];
    if (count[0] < 1) break;
    const long = count[0] * (size[0] + gap);
    tellRow(into, own, {
      ...{ form: kind.form, label, size, count, gap, full, seed: seed + run * 13, lit: own.fits?.lit },
      ...{ color: kind.color ?? pick(colors), lid: kind.lid ?? 0xd4d6d6, gloss: kind.gloss ?? (kind.stuff === 'polished' ? 0.8 : 0.35) },
      place: new Matrix4().makeTranslation(x + long / 2, footOf(kind, room, size[1]), shelf / 2 - SET_BACK + 0.006 * chance()),
    });
    if (tickets)
      tellRow(into, own, {
        ...{ form: 'carton', label: pick(tickets), size: TICKET, gap: 0, gloss: 0.3, lit: own.fits?.lit },
        place: new Matrix4().makeTranslation(x + Math.min(long / 2, 0.06), -0.031, shelf / 2 + 0.018),
      });
    x += long + 0.012;
  }
}

/**
 * Goods in one row on a shelf, sorted into runs of one kind as a shop has them.
 *
 * It stands on the joint of any shelf: `deep` and `wide` by it. In a room that has a painter for goods (`gatherStock`) its runs are told and not drawn, as deep as the shelf is. Joint: none.
 */
export const shelfGoods = definePart(
  'shelfGoods',
  {
    wide: [null, 0.05, 40, 'm'],
    deep: [null, 0.03, 3, 'm'],
    high: [null, 0.03, 4, 'm'], // no higher than this
    goods: ['boxes'], // one of GOODS, or a table row like them; a list of these, for runs of each
    colors: [null], // null, those such goods have: `BOOK_CLOTHS` for books
    labels: [0, 0, 1], // the share of books with a white call label at the foot of their backs
    run: [null, 1, 60], // how many of one kind side by side; null, as such goods stand
    full: [0.94, 0, 1],
    tickets: [null], // the names of the prices on the sheet of the room's painter, one of them under each run
  },
  (into, own) => {
    const { fits, goods, run, full, detail, seed } = own,
      colors = own.colors ?? COLOURS,
      wide = (own.wide ?? fits?.wide ?? 1) - 0.02,
      room = own.high ?? fits?.high ?? 0.35,
      shelf = own.deep ?? fits?.deep ?? 0.3,
      kinds = [goods].flat().map(kindOf);
    if (into.stock) {
      tellRuns(into, own, { kinds, wide, room, shelf });
      return {};
    }
    const chance = mulberry32(seed),
      kind = kinds.length > 1 ? kinds[Math.floor(chance() * kinds.length)] : kinds[0],
      between = range => rangeOf(range)[0] + (rangeOf(range)[1] - rangeOf(range)[0]) * chance(),
      deep = Math.min(kind.deep, shelf - 0.02); // each stands up to so far back from the edge
    if (kind.form === 'books') {
      booksFrom(into, own, { kind, from: -wide / 2, to: wide / 2, room, shelf, seed });
      return {};
    }
    within(into, kind.stuff ?? 'cloth', own, builder => {
      const isRound = kind.round ?? STOCK_FORMS[kind.form].round === 2,
        gap = kind.gap ?? 0.008,
        hues = kind.color === undefined ? colors : [kind.color];
      let [x, left] = [-wide / 2, 0],
        color,
        size;
      for (;;) {
        if (left <= 0) {
          left = 1 + Math.floor(chance() * (run ?? kind.run ?? 5) * 2);
          const hue = C(hues[Math.floor(chance() * hues.length)]),
            tone = 0.75 + 0.35 * chance();
          color = hue.map(value => Math.min(1, value * tone));
          size = [Math.min(wide * 0.999, between(kind.wide) * (detail > 1 ? 4 : 1)), Math.min(room - 0.02, between(kind.high))];
        }
        left--;
        const [broad, tall] = size,
          paint = color.map(value => value * (0.92 + 0.08 * chance()));
        if (x + broad > wide / 2) break;
        const middle = x + broad / 2;
        x += broad + gap;
        if (chance() > full) continue;
        const z = shelf / 2 - deep / 2 - 0.01 - 0.01 * chance();
        if (isRound && !detail) {
          const half = broad / 2,
            profile = kind.neck
              ? [
                  [half, 0],
                  [half, tall * 0.62],
                  [half * 0.38, tall * 0.8],
                  [half * 0.36, tall],
                  [0, tall],
                ]
              : [
                  [half, 0],
                  [half, tall],
                  [half, tall, 1.3],
                  [0, tall, 1.3],
                ];
          turned(
            builder,
            profile.map(([radius, y, bright = 1]) => [radius, y, bright]),
            { sides: 8, at: [middle, footOf(kind, room, tall), z] },
            paint,
          );
        } else
          timber(
            builder,
            [middle, footOf(kind, room, tall), z],
            [middle, footOf(kind, room, tall) + tall, z],
            { wide: broad, thick: deep, ...PLAIN },
            paint,
          );
      }
    });
    return {}; // nothing more is set on it
  },
);

const NAMED = { high: 0.17, thick: 0.02, tall: 0.062 }; // metres of the board over a stretch of shelves, and of its letters

// Cupboards of pale wood on a dark kick: a body, and before it two doors to each stretch, a hair apart.
function closeUnder(into, own, { high, uprights, ways }) {
  const { wide, deep, doors, detail } = own,
    kick = 0.09,
    count = uprights * 2,
    each = (wide - 0.04) / count;
  within(into, 'wood', own, builder => {
    const { casing } = metalBench(builder, own, doors);
    for (const way of ways) {
      const face = way * deep * 1.02,
        between = (low, top, back, front, from, to, more) =>
          casing([from, low, Math.min(back, front)], [to, top, Math.max(back, front)], more);
      between(0, kick, 0, face * 0.9, -wide / 2 + 0.03, wide / 2 - 0.03, { tone: 0.28 });
      between(kick, high, 0, face - way * 0.02, -wide / 2 + 0.01, wide / 2 - 0.01, { tone: 0.7 });
      for (let i = 0; i < (detail > 1 ? 0 : count); i++) {
        const from = -wide / 2 + 0.02 + i * each;
        between(kick + 0.012, high - 0.012, face - way * 0.02, face, from + 0.003, from + each - 0.003);
      }
    }
  });
}

// The boards over the stretches of shelves with what each holds, at the front edge, on both uprights.
function nameBays(into, own, says, { wide, high, deep, sign, ink, uprights }) {
  const broad = wide / uprights,
    at = i => -wide / 2 + (i + 0.5) * broad,
    front = deep * 0.88;
  within(into, 'iron', own, builder => {
    const { casing } = metalBench(builder, own, sign);
    says.slice(0, uprights).forEach((text, i) => {
      if (text) casing([at(i) - broad / 2 + 0.02, high, front - NAMED.thick], [at(i) + broad / 2 - 0.02, high + NAMED.high, front]);
    });
  });
  if (own.detail > 1) return;
  within(into, 'cloth', own, builder =>
    says.slice(0, uprights).forEach((text, i) => {
      if (!text) return;
      const { strokes, wide: long } = strokesOf(text),
        size = Math.min(NAMED.tall, (broad * 0.82) / Math.max(long, 0.1)),
        [left, foot] = [at(i) - (long * size) / 2, high + (NAMED.high - size) / 2];
      for (const points of strokes)
        paintedLine(builder, points.map(([u, v]) => [left + u * size, foot + v * size]), { wide: size * 0.15, closed: points.closed, over: front + 0.003 }, C(ink)); // prettier-ignore
    }),
  );
}

/** Shelves of sheet metal one walks round, or against a wall. Joints: `boards`, every shelf, those of the back turned to it; `top`; `ends`, where panels can close each end. */
export const displayShelves = definePart(
  'displayShelves',
  {
    wide: [1.8, 0.4, 20, 'm'],
    high: [1.45, 0.4, 3, 'm'],
    deep: [0.36, 0.1, 1.2, 'm'], // of the shelves to one side
    shelves: [4, 1, 12],
    sides: [1, 1, 2],
    goods: ['boxes'], // as `shelfGoods` takes them; null for bare shelves
    colors: [null],
    tickets: [null], // as `shelfGoods` takes them
    cupboards: [null, 0.2, 2, 'm'], // closed ones under the lowest shelf, this high, a pair of doors between two uprights; null for none
    bays: [null, 0.3, 4, 'm'], // from one upright to the next, at most; null for those at its ends alone
    capped: [false], // level shelves in bays under a top board, without price strips
    metal: [0xd8d9d6],
    doors: [0xcfb07a], // the colour of those cupboards
    edge: [0x7d8488], // the strip the prices are on
    says: [null], // a name on a board over each stretch between two uprights, `['TEA', 'COFFEE']`; null for none
    sign: [0x23262a], // the colour of those boards
    ink: [0xf0ece0], // and of what is written on them
  },
  (into, own) => {
    const {
        wide,
        high,
        deep,
        shelves,
        sides,
        goods,
        colors,
        tickets,
        cupboards,
        bays,
        capped,
        metal,
        edge,
        says,
        sign,
        ink,
        detail,
        seed,
      } = own,
      uprights = bays ? Math.max(1, Math.round(wide / bays)) : 1,
      ways = sides === 2 ? [1, -1] : [1],
      foot = cupboards ?? 0.12,
      each = (high - foot) / shelves,
      boards = [];
    if (capped && each < 0.09) throw new RangeError('The shelves under a cap need at least 9 cm each.');
    within(into, 'iron', own, builder => {
      const { plate, casing } = metalBench(builder, own, metal),
        strip = metalBench(builder, own, edge);
      plate([0, foot, 0], [0, high, 0], wide - 0.03, 0.012, { tone: 0.88 });
      for (const side of [-1, 1]) plate([side * (wide / 2 - 0.02), 0, 0], [side * (wide / 2 - 0.02), high + 0.02, 0], 0.04, 0.035);
      for (let i = 1; i < uprights; i++)
        plate([(i / uprights - 0.5) * wide, foot, 0], [(i / uprights - 0.5) * wide, high + 0.02, 0], 0.03, 0.03, { ease: 0 });
      if (capped) casing([-wide / 2, high, sides === 2 ? -deep : -0.02], [wide / 2, high + 0.025, deep]);
      for (const way of ways)
        for (let i = 0; i < shelves; i++) {
          const [y, out] = [foot + i * each, way * (i && !capped ? deep * 0.88 : deep)],
            at = [
              [-wide / 2 + 0.01, y - 0.02, Math.min(0.008 * way, out)],
              [wide / 2 - 0.01, y, Math.max(0.008 * way, out)],
            ];
          casing(...at);
          if (!capped && detail < 2)
            strip.plate([-wide / 2 + 0.01, y - 0.012, out + way * 0.003], [wide / 2 - 0.01, y - 0.012, out + way * 0.003], 0.034, 0.005, {
              across: [0, 1, 0],
            });
          if (!i && !cupboards)
            casing([-wide / 2 + 0.02, 0, Math.min(0, out * 0.92)], [wide / 2 - 0.02, y - 0.02, Math.max(0, out * 0.92)], { tone: 0.45 });
          const count = capped ? uprights : 1,
            bay = wide / count;
          for (let j = 0; j < count; j++)
            boards.push(
              standAt(own, [(j + 0.5) * bay - wide / 2, y, out / 2], bay - 0.06, Math.abs(out) - 0.02, {
                turn: way < 0 ? Math.PI : 0,
                high: !capped && i === shelves - 1 ? 0.3 : each - 0.03,
              }),
            );
        }
    });
    if (cupboards) closeUnder(into, own, { high: foot - 0.02, uprights, ways });
    if (says) nameBays(into, own, says, { wide, high, deep, sign, ink, uprights });
    if (goods)
      boards.forEach((board, i) =>
        shelfGoods(into, {
          at: board.at,
          bone: own.bone,
          fits: board,
          goods,
          tickets,
          ...(colors ? { colors } : {}),
          seed: seed + 7 * i + 1,
          detail,
        }),
      );
    const back = sides === 2 ? -deep : -0.02,
      middle = (deep + back) / 2,
      height = high + (capped ? 0.025 : 0.02),
      ends = [-1, 1].map(side =>
        standAt(own, [(side * wide) / 2, 0, middle], deep - back, undefined, { turn: (side * Math.PI) / 2, high: height }),
      );
    return { boards, ends, top: capped ? standAt(own, [0, height, middle], wide, deep - back) : standAt(own, [0, high, 0], wide, 0.04) };
  },
);
