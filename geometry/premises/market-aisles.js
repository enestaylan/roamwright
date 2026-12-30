/**
 * The two rules a market is laid out by: rows of long shelves with a board over each aisle, and a line of tills before them; each gives what stands there and the ways people take between. Worker-safe.
 *
 * ```js
 * const GOODS = [
 *   { board: 'ÇAY  KAHVE', goods: [{ form: 'carton', wide: 0.1, high: 0.2, deep: 0.07, color: 0x9c2414 }] },
 *   { board: 'MAKARNA', goods: [{ form: 'bag', wide: 0.18, high: 0.26, deep: 0.08, color: 0xe0a83a }] },
 * ];
 * const aisles = marketAisles({ first: 8, every: 3.1, count: 5, blocks: [8, 21], long: 10, stock: GOODS });
 * const tills = tillLine({ first: 8, every: 2.6, count: 5, at: 30, shut: [1, 3] });
 * const room = { name: 'market', things: [...aisles.things, ...tills.things], doors: [{ at: [12, 36], wide: 2.4, leaves: 2 }] };
 * const plan = { name: 'Market', outline: [[0, 0], [0, 36], [26, 36], [26, 0]], storeys: [{ height: 5, rooms: room }] };
 * const rows = [{ room: 'market', does: 'shop', share: 0.2, along: [...aisles.ways, ...tills.ways] }]; // for `peopleIndoors`
 * ```
 *
 * @level place
 * @need the shelves and tills of a supermarket, a hardware store, a library's stacks with boards over the aisles
 * @module
 */
const QUARTER = Math.PI / 2,
  range = count => Array.from({ length: count }, (_, i) => i);

/**
 * Rows of shelves side by side, each in one or more pieces end to end with ways across between them.
 *
 * @param {object} o Plan metres. The shelves run along z, side by side along x; with `along: 'x'` the other way.
 * @param {number} o.first The first row's middle across, and @param {number} o.every from one to the next. @param {number} o.count
 * @param {number[]} o.blocks The middle of each piece along its row. @param {number} o.long How long a piece is.
 * @param {{ board?: string, goods?: object[] }[]} o.stock What the aisles hold, dealt in turn: `goods` for the shelves (`geometry/props/goods-forms.js`), and the words on the board over the aisle that follows them.
 * @param {string[]} [o.tickets] Prices, one after another along each shelf.
 * @param {'x' | 'z'} [o.along='z'] @param {string} [o.thing='longShelves'] The kind of shelves. @param {object} [o.shelves] Its other words.
 * @param {number} [o.reach=1.2] How far the ways go on past the shelves, metres.
 * @param {?object} [o.boards] Words of the thing `aisleBoard`: `y` (the ceiling it hangs from), `drop`, `board: { color }`; null for none.
 * @param {number} [o.firstNumber] Number of the first aisle. Two blocks with the same words share a sign at the crossing. Set `boards.board.band` for the number panel's colour.
 * @param {number} [o.numberStep=1] How the numbers advance across the rows. Use -1 for descending order.
 * @returns {{ things: object[], ways: number[][][], aisles: number[] }} The `things` of a room; the way down each aisle and across at the ends of the pieces; the middle of each aisle.
 */
export function marketAisles({
  first,
  every,
  count,
  blocks,
  long,
  stock,
  tickets,
  along = 'z',
  thing = 'longShelves',
  shelves = {},
  reach = 1.2,
  boards = {},
  firstNumber,
  numberStep = 1,
}) {
  const put = (across, down) => (along === 'z' ? [across, down] : [down, across]),
    yaw = along === 'z' ? QUARTER : 0,
    dealt = (i, block) => stock[(i + block * (count - 1)) % stock.length],
    aisles = range(count - 1).map(i => first + every * (i + 0.5)),
    things = range(count).flatMap(i =>
      blocks.map((middle, block) => ({
        ...{ thing, wide: long, places: [[...put(first + every * i, middle), yaw]], ...(tickets && { tickets }) },
        ...{ ...shelves, shelves: { ...shelves.shelves, goods: dealt(i, block).goods } },
      })),
    ),
    ends = [Math.min(...blocks) - long / 2 - reach, Math.max(...blocks) + long / 2 + reach],
    across = blocks.toSorted((a, b) => a - b).map((middle, i, all) => (i ? (middle + all[i - 1]) / 2 : null)).slice(1); // prettier-ignore
  if (boards)
    aisles.forEach((middle, i) => {
      const sign = firstNumber === undefined ? boards : numberedBoard(boards, firstNumber + i * numberStep),
        shared = blocks.length === 2 && dealt(i, 0).board === dealt(i, 1).board;
      blocks.forEach((down, block) => {
        if (shared && block) return;
        const words = dealt(i, block).board,
          // each looks out over the end of its piece, towards whoever comes
          end = down < (ends[0] + ends[1]) / 2 || blocks.length === 1 ? long / 2 + 0.4 : -long / 2 - 0.4;
        if (words)
          things.push({
            ...{ thing: 'aisleBoard', y: 5, drop: 2, ...sign, words: { ...sign.words, text: words } },
            places: [[...put(middle, shared ? across[0] : down + end), along === 'z' ? 0 : QUARTER]],
          });
      });
    });
  const [left, right] = [first - every / 2, first + every * (count - 0.5)];
  return {
    ...{ things, aisles },
    ways: [
      ...aisles.map(middle => ends.map(down => put(middle, down))),
      ...[ends[0], ...across, ends[1]].map(down => [put(left, down), put(right, down)]),
    ],
  };
}

// A square at one end carries the number. Keep both labels inside their share of the board.
function numberedBoard(boards, number) {
  const wide = boards.board?.wide ?? boards.wide ?? 1.6,
    high = boards.board?.high ?? boards.high ?? 0.5,
    end = boards.board?.end ?? Math.min(0.5, high / wide);
  return {
    ...boards,
    board: { end, ...boards.board },
    words: { fit: wide * (1 - end) * 0.88, high: high * 0.34, ...boards.words },
    number: { fit: end * wide * 0.88, high: high * 0.56, ...boards.number, text: String(number) },
  };
}

/**
 * A line of tills side by side, whoever pays going along them.
 *
 * @param {object} o Plan metres. The line runs along x and one goes through it towards the higher z; with `along: 'z'` along z, towards the higher x.
 * @param {number} o.first The first till's middle along the line, and @param {number} o.every from one to the next. @param {number} o.count
 * @param {number} o.at Where the line stands, across.
 * @param {number[]} [o.shut=[]] The numbers, from 0, of those with nobody at them and their light out.
 * @param {'x' | 'z'} [o.along='x'] @param {string} [o.thing='checkout'] @param {object} [o.words] Other words of it.
 * @param {number} [o.past=6] How far beyond the line the way out runs along it.
 * @returns {{ things: object[], ways: number[][][] }} The `things` of a room, and the way along behind the tills.
 */
export function tillLine({ first, every, count, at, shut = [], along = 'x', thing = 'checkout', words = {}, past = 6 }) {
  const put = (u, v) => (along === 'x' ? [u, v] : [v, u]),
    yaw = along === 'x' ? -QUARTER : 0, // the belt goes the way one does
    things = range(count).map(i => {
      const isShut = shut.includes(i);
      return {
        ...{ thing, places: [[...put(first + every * i, at), yaw]], unmanned: isShut, ...words },
        ...{ number: { ...words.number, text: String(i + 1) }, sign: { ...words.sign, isOpen: !isShut } },
      };
    });
  return { things, ways: [[put(first - every / 2, at + past), put(first + every * (count - 0.5), at + past)]] };
}
