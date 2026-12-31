/**
 * Where people come to rest about a place, as groups of spots for `createPlacePeople`: a ring on a lawn or on a square, a row along a step, a wall or a kerb, the
 * places round a bench that is told, people strewn over a lawn, rows that face one way on the floor of a hall.
 *
 * ```js
 * const stays = [
 *   ringOf({ x: 4, z: 8, count: 4, wide: 0.9, rest: 'cross' }), // four on the grass
 *   ringOf({ x: -6, z: 2, count: 3, wide: 0.6, rest: 'talk', seed: 7 }), // three friends in a loose triangle
 *   ...rowAlong({ line: [[0, 0], [9, 0]], y: 0.48, perch: 0.48, rest: 'ground' }), // on a low wall, their feet on the ground
 *   ...onFlight({ from: [0, -4], to: [0, -7], y0: 0, y1: 1.5, steps: 10, width: 9, count: 5 }), // at the sides of a stair, where nobody walks
 *   beforeGuide({ x: 0, z: 20, yaw: 0, count: 7 }), // who listens to a guide
 *   ...strewn({ area: [[10, 10], [30, 10], [30, 30], [10, 30]], count: 8, seed: 3 }),
 *   ...inRows({ x: 0, z: 40, yaw: 0, wide: 12, rows: 4, rest: 'heels' }), // side by side on a carpet, the front row the first to fill
 *   ...inRows({ x: 3, z: 12, wide: [4, 5, 7] }), // a widening hall, one breadth per row
 * ];
 * const seats = seatsOf(stays, { taken: 0.6, seed: 5 }); // or, of the same places, who is there all day, for `createOpenWalkers`
 * ```
 *
 * @level part
 * @need places for people to sit in a ring, on a step, on a wall, about a lawn
 * @need rows of people who face one way on the floor: at prayer, at a class, before a stage in a park
 * @module
 */
import { layFlight } from '../../geometry/ground/outdoor-flight.js';
import { nearestSide } from '../../geometry/premises/level-faces.js';
import { createHash, drawnOf, mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

const HIPS_AHEAD = 0.27, // metres before their spot whoever sits on the ground has the hips (people/pastimes.js): a ring is as wide as they sit, not as they are put
  BESIDE = 0.64, // from one to the next side by side
  BACK = 0.03, // from the front of a step to the hips of who sits on it,
  SOLES = [0.36, 0.62], // and from the hips to the heels and the toes
  EDGE = 0.35, // from the side of a flight to whoever sits next to it
  AGAINST_BACK = 0.13, // metres behind a bench's middle that the spot is, for their hips are before it: well on the seat, the back near its back
  SHOULDERS = 0.56, // from one to the next of those who are on a picture together
  BOW = { away: 1.9, row: 0.95, step: 0.52, front: 4 }, // of those who listen: metres from the guide, from row to row, radians from one to the next, and how many are in the first row
  SEAT_ON = 0.3, // metres behind the edge of a round step
  BENDS = 67, // pieces a half turn of it is cut into
  TRIES = 30;

/**
 * @typedef {object} Stay Where people come to rest, one or a few together.
 * @property {{ x: number, z: number, y?: number, yaw: number, perch?: number, footAhead?: number, table?: number, aside?: number, at?: Record<string, number> }[]} spots Each one's place and the way they face, radians, 0 to +z;
 *   `y` the height they rest on, metres (the ground's if left out), `perch` how much lower their feet stand, `footAhead` how far ahead the middle of each shoe rests on a rail or tread, `table` how high the table before them is, and
 *   `aside` on which side of the chair they come to it, metres to their left; `at` what this one does, where the others do something else.
 * @property {string} [rest='sit'] `sit`, `ground`, `cross`, `heels`, `lie`, `prone`, `lean`, or upright: `talk`, `wait`, `phone`.
 * @property {Record<string, number>} [at] What they do there, each with how often (`PASTIMES`, people/pastimes.js).
 * @property {number[]} [minutes] How long they stay, from and to.
 * @property {number | [number, number][]} [hours=1] How often it is chosen by the hour, 0 to 1 (`shareAt`, place-hours.js).
 * @property {number[][]} [by] `[x, z]` they go by from the ways to it.
 * @property {boolean} [narrow=false] Whether there is no room beside that way, as along a row of seats: whoever goes there keeps to the line itself, and squeezes past those they meet.
 * @property {string[]} [looks] On `roundTrips`, who goes there: the looks of each by name.
 * @property {number} [busy=1] How often it is chosen beside the others.
 * @property {string} [dressedFor] A station reserved for its outfit, such as `sport` or `laboratory`. Whoever wears it takes only those stations.
 * @property {boolean} [roofed=false] Whether they are under cover and put their umbrellas down here.
 * @property {boolean} [inRain=false] Whether they stay even in the rain, with umbrellas up.
 * @property {{ name: string, hours?: number | [number, number][] }} [rite] What all who rest here do together (people/rites.js), and when, where that is less than the `hours`: half of it or more.
 * @property {number} [door] The number of the door, one that `isOpen` at times, that they wait for there: a bus's.
 */

const arrangement = createHash();

// Compress the circle along a single axis. This preserves the centre and the outer limit,
// even when only two of three friends arrive. Draw nothing from routes or clothes.
function conversation(x, z, count, wide, turn, seed, y) {
  const random = mulberry32(arrangement(Math.round(x * 100), Math.round(z * 100), seed) * 0x100000000),
    axis = count === 2 ? turn : turn + random() * Math.PI,
    squeeze = wide * lerp(count === 2 ? 0.02 : 0.08, 0.19, random());
  return Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * TAU,
      offset = squeeze * Math.cos(angle - axis),
      dx = Math.sin(angle) * wide - Math.sin(axis) * offset,
      dz = Math.cos(angle) * wide - Math.cos(axis) * offset,
      yaw = Math.atan2(dx, dz) + (random() - 0.5) * 0.48;
    return { x: x - dx, z: z - dz, yaw, ...(y !== undefined && { y }) };
  });
}

/**
 * People in a ring who face one another. In conversation they stand a little closer along one axis, each at a slightly different angle.
 * The middle stays put. Someone can take either of two adjacent places and still see the other.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x Its middle. @param {number} o.z
 * @param {number} o.count How many places.
 * @param {number} [o.wide=0.8] Metres from the middle to each.
 * @param {number} [o.turn=0] Radians it is turned.
 * @param {boolean|'after'} [o.informal] Vary spacing and facing within the given radius.
 *   Use `'after'` to reserve the full circle until `spaceStays` has fitted the group. On for pairs and trios with `rest: 'talk'`. Set to false for a regular circle.
 * @param {number} [o.seed=0] Vary the arrangement at the same location.
 * @param {number} [o.y] The height they rest on, metres; the ground's if left out.
 * @returns {Stay}
 */
export function ringOf({ x, z, count, wide = 0.8, turn = 0, y, seed = 0, informal = true, ...stay }) {
  const friends = informal && stay.rest === 'talk' && !stay.rite && (count === 2 || count === 3);
  if (friends && informal !== 'after') return { spots: conversation(x, z, count, wide, turn, seed, y), ...stay };
  const back = ['cross', 'ground', 'lie', 'prone'].includes(stay.rest) ? HIPS_AHEAD : 0,
    spots = Array.from({ length: count }, (_, i) => {
      const yaw = turn + (i / count) * TAU;
      return { x: x - Math.sin(yaw) * (wide + back), z: z - Math.cos(yaw) * (wide + back), yaw, ...(y !== undefined && { y }) };
    });
  if (friends) return { spots, ...stay, conversation: { wide, turn, seed } };
  return { spots, ...stay };
}

/**
 * People on a bench, side by side: the street's own (`buildFitting`, geometry/towns/street-fittings.js), or any as deep.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x Its middle. @param {number} o.z
 * @param {number} o.yaw The way they face, radians, 0 to +z.
 * @param {number} [o.count=2] How many it seats. @param {number} [o.apart=0.84] Metres from one to the next.
 * @param {number[]} [o.offsets] Metres along the bench from its middle for each seat, in place of count and spacing.
 * @param {number} [o.back=0.13] Metres behind its middle to sit, zero for a bench without a back.
 * @param {number} [o.y] The height of the ground it stands on, metres, for one on a slope: that of the ground under each of them if left out.
 * @returns {Stay}
 */
export function onBench({ x, z, yaw, count = 2, apart = 0.84, offsets, back = AGAINST_BACK, y, ...stay }) {
  const spots = Array.from({ length: offsets?.length ?? count }, (_, i) => {
    const by = offsets ? offsets[i] : (i - (count - 1) / 2) * apart;
    return {
      x: x + Math.cos(yaw) * by - Math.sin(yaw) * back,
      z: z - Math.sin(yaw) * by - Math.cos(yaw) * back,
      yaw,
      ...(y !== undefined && { y }),
    };
  });
  return { spots, rest: 'sit', ...stay };
}

/**
 * Friends of whom one takes a picture: the others side by side before them with their faces to the telephone, and what is to be on it behind.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x Where the one stands who takes it. @param {number} o.z
 * @param {number} o.yaw The way they look, radians: to the statue, the gate, the view.
 * @param {number} [o.count=4] How many places, with theirs: two at the least.
 * @param {number} [o.away=2.4] Metres from them to the others.
 * @returns {Stay}
 */
export function pictureOf({ x, z, yaw, count = 4, away = 2.4, ...stay }) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    others = Array.from({ length: count - 1 }, (_, i) => {
      const aside = Math.ceil(i / 2) * (i % 2 ? SHOULDERS : -SHOULDERS),
        ahead = away - Math.abs(aside) * 0.16; // in a slight bow
      return { x: x + sin * ahead + cos * aside, z: z + cos * ahead - sin * aside, yaw: yaw + Math.PI + aside * 0.2, at: {} };
    });
  return { spots: [{ x, z, yaw, at: { picture: 1 } }, ...others], minutes: [0.7, 2], ...stay, rest: 'look' };
}

/**
 * A guide and those who listen: in a bow of one or two rows before the guide, the second looking between the first, all with the face to who speaks. The first spot is the guide's.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x Where the guide stands. @param {number} o.z
 * @param {number} o.yaw The way the guide looks, radians: to the group, the back to what is shown.
 * @param {number} [o.count=7] How many listen: up to nine have room.
 * @returns {Stay}
 */
export function beforeGuide({ x, z, yaw, count = 7, ...stay }) {
  if (!Number.isInteger(count) || count < 1 || count > 2 * BOW.front + 1)
    throw new RangeError('beforeGuide: the two rows have room for one to nine listeners');
  const { away, row, step, front } = BOW,
    first = Math.min(count, front),
    at = (i, many, far, by) => {
      const own = ((i + by * 5) * 0.618034) % 1, // (nobody stands on a line drawn with compasses)
        turn = yaw + (i - (many - 1) / 2) * step + (own - 0.5) * 0.12,
        off = far + (own - 0.5) * 0.28;
      return { x: x + Math.sin(turn) * off, z: z + Math.cos(turn) * off, yaw: turn + Math.PI + (own - 0.5) * 0.24 };
    },
    spots = [
      { x, z, yaw },
      ...Array.from({ length: first }, (_, i) => at(i, first, away, 0)),
      ...Array.from({ length: count - first }, (_, i) => at(i, count - first, away + row, 1)),
    ];
  return { spots, minutes: [1, 3], ...stay, rest: 'wait' };
}

/**
 * People in a row along an edge, their backs to its left as it is drawn, in ones, twos and threes.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number[][]} o.line `[x, z]` points of the edge.
 * @param {number | number[]} o.y Its height, metres; `[from, to]` for an edge that rises. @param {number | number[]} [o.perch=0] How much lower the feet stand, in the same way.
 * @param {number} [o.apart=0.62] Metres from one to the next of those who sit together, and `between` two groups.
 * @param {number} [o.between=1.5]
 * @param {number} [o.back=0] Metres their spot is behind the edge.
 * @param {number} [o.seed=0]
 * @returns {Stay[]} One for each group.
 */
export function rowAlong({ line, y, perch = 0, apart = 0.62, between = 1.5, back = 0, seed = 0, ...stay }) {
  const random = mulberry32(seed + 4127),
    along = (given, share) => (Array.isArray(given) ? lerp(...given, share) : given),
    ends = [0], // of its pieces, metres from where it begins
    stays = [];
  for (let i = 1; i < line.length; i++) ends.push(ends[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const long = ends.at(-1);
  function spotAt(at) {
    let i = 1;
    while (i + 1 < line.length && ends[i] < at) i++;
    const [[x0, z0], [x1, z1]] = [line[i - 1], line[i]],
      piece = ends[i] - ends[i - 1],
      [ux, uz] = [(x1 - x0) / piece, (z1 - z0) / piece],
      yaw = Math.atan2(-uz, ux), // (to the right of the way it is drawn)
      on = at - ends[i - 1];
    return { x: x0 + ux * on - Math.sin(yaw) * back, z: z0 + uz * on - Math.cos(yaw) * back, y: along(y, at / long), perch: along(perch, at / long), yaw };
  } // prettier-ignore
  let at = apart / 2 + random() * between * 0.5;
  while (at < long - apart / 2) {
    const spots = [],
      many = 1 + Math.floor(random() * 3);
    for (let n = 0; n < many && at < long - apart / 2; n++, at += apart) spots.push(spotAt(at));
    stays.push({ spots, ...stay });
    at += between * lerp(0.6, 1.4, random());
  }
  return stays;
}

/**
 * People in rows on a floor or a lawn who all face one way, in ones, twos and threes that sit side by side: a hall at prayer, a class on its mats, whoever sits before an open-air stage.
 * The front rows fill first, from their middle.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x The middle of the front row. @param {number} o.z
 * @param {number} [o.yaw=0] The way they face, radians, 0 to +z.
 * @param {number | number[]} o.wide Metres along each row, one width for all or one per row from front to back.
 * @param {number} [o.rows] The number of rows. A list of widths gives the count, a single width gives one row unless told otherwise.
 * @param {number} [o.beside=0.72] Metres from one to the next. @param {number} [o.deep=1.2] And from row to row.
 * @param {number} [o.fills=0.55] How much less often a row is chosen than the one before it, 0 to 1; 1: all as often, as where nobody minds.
 * @param {number} [o.y] The height they rest on, metres; the ground's if left out.
 * @param {number} [o.loose=0] How far one may be off their place, metres: on a lawn nobody sits in line.
 * @param {number} [o.seed=0]
 * @returns {Stay[]} One for each group, `busy` by its row.
 */
export function inRows({
  x,
  z,
  yaw = 0,
  wide,
  rows = Array.isArray(wide) ? wide.length : 1,
  beside = 0.72,
  deep = 1.2,
  fills = 0.55,
  y,
  loose = 0,
  seed = 0,
  ...stay
}) {
  const random = mulberry32(seed + 7219),
    [ux, uz, bx, bz] = [Math.cos(yaw), -Math.sin(yaw), -Math.sin(yaw), -Math.cos(yaw)], // along a row, and back from it
    widths = Array.isArray(wide) ? wide : null,
    off = () => (loose ? (random() * 2 - 1) * loose : 0),
    stays = [];
  if (widths && widths.length !== rows) throw new RangeError('Give one width for each row.');
  for (let row = 0; row < rows; row++) {
    const many = Math.max(1, Math.floor((widths ? widths[row] : wide) / beside));
    for (let n = 0; n < many; ) {
      const size = Math.min(many - n, 1 + Math.floor(random() ** 1.4 * 3)),
        middle = Math.abs(n + (size - many) / 2) / many, // 0 in the middle of the row to a half at its ends
        spots = Array.from({ length: size }, (_, i) => {
          const [along, back] = [(n + i - (many - 1) / 2) * beside + off(), row * deep + off()];
          return { x: x + ux * along + bx * back, z: z + uz * along + bz * back, yaw, ...(y !== undefined && { y }) };
        });
      stays.push({ spots, busy: size * fills ** row * (1.5 - middle * (fills < 1 ? 1 : 0)), ...stay });
      n += size;
    }
  }
  return stays;
}

/**
 * People on the round steps of a bowl, a theatre or a fountain, their faces to its middle.
 *
 * @param {object} o What a `Stay` has, what {@link rowAlong} is told but `line`, `y` and `perch`, and besides
 * @param {number} o.x The middle. @param {number} o.z
 * @param {number} o.y The height of the ground in it, metres.
 * @param {number} o.first Metres from the middle to the edge of the lowest step. @param {number} o.deep How deep each is. @param {number} o.high How high.
 * @param {number[]} o.rows Which of the steps are sat on, 1 for the lowest.
 * @param {number} [o.from=0] Half turns at which the steps begin, 0 to the east, 0.5 to the south. @param {number} [o.to=2] And end.
 * @returns {Stay[]} One for each group.
 */
export function onRoundSteps({ x, z, y, first, deep, high, rows, from = 0, to = 2, ...stay }) {
  return rows.flatMap(row => {
    const far = first + (row - 1) * deep + SEAT_ON,
      pieces = Math.ceil((to - from) * BENDS),
      line = Array.from({ length: pieces + 1 }, (_, i) => {
        const turn = (from + ((to - from) * i) / pieces) * Math.PI;
        return [x + Math.cos(turn) * far, z + Math.sin(turn) * far];
      });
    return rowAlong({ rest: 'ground', seed: row, ...stay, line, y: y + row * high, perch: high });
  });
}

/**
 * A door of a house for the `doors` of `createPlacePeople`: in the wall nearest to a point, as the end of a map's path, looking out.
 *
 * @param {number[][]} outline The house's `[x, z]` corners, either way round.
 * @param {number[]} point
 * @returns {{ x: number, z: number, yaw: number, off: number }} `yaw` is the way one looks who comes out, radians, 0 to +z; `off` how far from the point the wall is, metres.
 */
export function doorInWall(outline, point) {
  const { at, side, off } = nearestSide(outline, point),
    [[ax, az], [bx, bz]] = [outline[side], outline[(side + 1) % outline.length]],
    way = Math.sign(outline.reduce((sum, [x, z], i) => sum + outline.at(i - 1)[0] * z - x * outline.at(i - 1)[1], 0));
  return { x: at[0], z: at[1], yaw: Math.atan2((bz - az) * way, (ax - bx) * way), off };
}

/**
 * People who sit on the steps of a stair, at its sides, so that others go up and down in the middle. Told the flight as the ground is (`layGround`), they sit on the steps that are built.
 *
 * @param {import('../../geometry/ground/outdoor-flight.js').OutdoorFlight & { count: number, kept?: number, seed?: number }} o The flight, with its two heights, how it is made (`widthTo`, `landings`, `cheeks`, `thick`, `surface`, `colour`, `wear`), what a `Stay` has, and besides
 *   `count`, how many groups, of one to three side by side, `kept`, the share of its breadth kept free in the middle (0.45), and `seed`.
 * @returns {Stay[]} Fewer where there is no room for them.
 */
export function onFlight({
  from,
  to,
  y0,
  y1,
  steps,
  width,
  widthTo,
  landings,
  cheeks,
  rail,
  thick,
  surface,
  colour,
  wear,
  count,
  kept = 0.45,
  seed = 0,
  ...stay
}) {
  const flight = layFlight({ from, to, y0, y1, steps, width, widthTo, landings }),
    { begins, run, foot, top } = flight,
    random = mulberry32(seed + 6301),
    [ux, uz] = [(flight.to[0] - flight.from[0]) / run, (flight.to[1] - flight.from[1]) / run],
    rise = (top - foot) / steps,
    yaw = Math.atan2(-ux, -uz),
    [inner, outer] = [(Math.min(width, widthTo ?? width) / 2) * kept, Math.min(width, widthTo ?? width) / 2 - EDGE],
    taken = [],
    stays = [];
  for (let tries = 0; stays.length < count && tries < count * TRIES; tries++) {
    const step = 2 + Math.floor(random() * Math.max(1, steps - 2)),
      side = random() < 0.5 ? -1 : 1,
      many = Math.min(1 + Math.floor(random() * 3), 1 + Math.floor((outer - inner) / BESIDE)),
      first = inner + random() * Math.max(0, outer - inner - (many - 1) * BESIDE),
      own = [side * first, side * (first + (many - 1) * BESIDE)].sort((a, b) => a - b);
    if (outer < inner || taken.some(([on, a, b]) => Math.abs(on - step) < 3 && own[0] < b + BESIDE && own[1] > a - BESIDE)) continue;
    // the hips are on the step so that both soles are on one before it: the next but one, or, where steps are deep, the next
    const tread = begins[step - 1] - begins[step - 2],
      isDeep = tread > SOLES[0],
      behind = isDeep ? SOLES[1] - tread : Math.min(BACK, SOLES[0] - tread);
    if (behind < 0 && isDeep) continue;
    taken.push([step, ...own]);
    const along = begins[step - 1] + behind + HIPS_AHEAD; // from the foot to the spot
    stays.push({
      spots: Array.from({ length: many }, (_, i) => {
        const across = own[0] + i * BESIDE;
        return {
          ...{ x: flight.from[0] + ux * along + uz * across, z: flight.from[1] + uz * along - ux * across },
          ...{ y: foot + step * rise, perch: (isDeep ? 1 : 2) * rise, yaw: yaw + (random() - 0.5) * 0.12 },
        };
      }),
      ...{ rest: 'ground', ...stay },
    });
  }
  return stays;
}

/**
 * Who is at such places all day: of each group so many of its spots are taken, and each there does one of the things that are done there.
 *
 * @param {Stay[]} stays The groups.
 * @param {object} [o]
 * @param {number} [o.taken=0.6] The share of the groups that are there; of one that is there the most part has come.
 * @param {number} [o.seed=0]
 * @returns {{ x: number, y?: number, z: number, yaw: number, role: string, at: string, perch?: number }[]} For the `seats` of `createOpenWalkers` (open-walkers.js).
 */
export function seatsOf(stays, { taken = 0.6, seed = 0 } = {}) {
  const random = mulberry32(seed + 5519);
  return stays.flatMap(({ spots, rest = 'sit', at = {} }) => {
    if (random() > taken) return [];
    return spots.flatMap(spot => {
      const [comes, chance] = [random(), random()];
      return comes > 0.85 && spots.length > 1 ? [] : [{ ...spot, role: rest, at: drawnOf(at, chance) }];
    });
  });
}

/** How people are about a lawn, unless told: how they rest, in how many, and what they do. */
export const ON_LAWNS = Object.freeze([
  { rest: 'cross', count: [3, 5], wide: 0.75, weight: 2.4, at: { chat: 5, eat: 1, phone: 1 } },
  { rest: 'cross', count: [2, 4], wide: 0.75, weight: 1.2, at: { eat: 4, drink: 3, chat: 4 } }, // who have brought something to eat
  { rest: 'cross', count: [3, 4], wide: 0.8, weight: 0.5, at: { listen: 4, chat: 2, phone: 0.5 }, first: { play: 1 } }, // who has a guitar with them
  { rest: 'cross', count: [1, 2], wide: 0.7, weight: 2, at: { read: 2, type: 2, write: 1, chat: 2, phone: 1 } },
  { rest: 'lie', count: [1, 2], wide: 0.35, weight: 2, at: { read: 2, rest: 3 }, side: true },
  { rest: 'prone', count: [1, 2], wide: 0.35, weight: 1.6, at: { read: 3, type: 2, write: 1, chat: 1 }, side: true },
  { rest: 'ground', count: [1, 3], wide: 0.35, weight: 1.6, at: { chat: 3, read: 1, phone: 1 }, side: true },
]);

/**
 * Groups strewn over an area, clear of one another.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number[][]} o.area `[x, z]` corners. @param {number} o.count How many groups.
 * @param {number} [o.apart=3.2] Metres between the middles of two.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can rest there.
 * @param {typeof ON_LAWNS} [o.ways=ON_LAWNS] `side`: they are side by side and look the same way, not in a ring; `first`: what the first of them does alone.
 * @param {number} [o.facing] The way those side by side look, more or less, radians: at a view, or away from the sun.
 * @param {number} [o.seed=0]
 * @returns {Stay[]}
 */
export function strewn({ area, count, apart = 3.2, isFree = () => true, ways = ON_LAWNS, facing, seed = 0, ...stay }) {
  const random = mulberry32(seed + 9241),
    [xs, zs] = [area.map(([x]) => x), area.map(([, z]) => z)],
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    whole = ways.reduce((sum, { weight }) => sum + weight, 0),
    middles = [],
    stays = [];
  const isInside = (x, z) =>
    area.reduce((inside, [ax, az], i) => {
      const [bx, bz] = area[(i + 1) % area.length];
      return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !inside : inside;
    }, false);
  for (let tries = 0; stays.length < count && tries < count * TRIES; tries++) {
    const [x, z] = [lerp(x0, x1, random()), lerp(z0, z1, random())];
    if (!isInside(x, z) || !isFree(x, z) || middles.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < apart)) continue;
    let left = random() * whole;
    const way = ways.find(({ weight }) => (left -= weight) <= 0) ?? ways[0],
      { rest, wide, at, side, first } = way,
      [few, most] = way.count,
      many = few + Math.floor(random() * (most - few + 1)),
      turn = facing === undefined ? random() * TAU : facing + (random() - 0.5) * 1.6;
    middles.push([x, z]);
    const group = side
      ? {
          spots: Array.from({ length: many }, (_, i) => {
            const off = (i - (many - 1) / 2) * 2 * (wide + 0.03);
            return { x: x + Math.cos(turn) * off, z: z - Math.sin(turn) * off, yaw: turn + (random() - 0.5) * 0.3 };
          }),
          ...{ rest, at, ...stay },
        }
      : ringOf({ x, z, count: many, wide, turn, rest, at, ...stay });
    if (first) group.spots[0].at = first;
    stays.push(group);
  }
  return stays;
}
