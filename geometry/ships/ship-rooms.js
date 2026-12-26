/**
 * What lies under a ship's decks: a room between two bulkheads, floored, lined and beamed out to her own sides, with the masts' heels coming down
 * through it; and the bench a rower sits on. A room is told where it begins and ends and how high its floor lies; its breadth, its sides and what is
 * over it come of her hull, so that it fits any ship.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { roomBelow, rowersBench } from 'roamwright/geometry/ships/ship-rooms.js';
 *
 * const yard = new GeometryBuilder();
 * const ship = hull(yard, { long: 32, wide: 7, waist: 2.4, aft: [-7, 1.6] });
 * const oarDeck = roomBelow(yard, { at: ship.deck.at, fits: ship.deck, from: 9, to: -6, floor: 0.3, heels: [2] });
 * roomBelow(yard, { at: ship.deck.at, fits: ship.deck, from: -7, to: -13, floor: 1.6, steps: [3, 1.2, 0.7], lights: [3, 0.6, 0.65, 1.1, 1.3] });
 * rowersBench(yard, { at: oarDeck.floor.at, high: 0.5, stretcher: [0.8, 0.12] });
 * ```
 *
 * @level part
 * @need a cabin, a hold or an oar deck that one can go down into, under the decks of a ship
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mastPole } from './ship-spars.js';
import { TIMBER_MARKS, board, markTimber, sweepTimber } from './ship-timber.js';
import { aboard, jointAboard, shipUnder } from './ship-vessel.js';

const PLANK = 0.3, // how broad a floor's planks and the boards of a bulkhead are
  LENGTH = 2.6, // metres: a plank of the floor, end to end
  STRAKE = 0.3, // the breadth of the boards her sides are lined with
  STATION = 0.7, // metres along her between two points of her lining
  UNDERSIDE = 0.09, // how thick the deck overhead is
  SEAM = 0.012,
  WAINSCOT = 0.02, // metres the lining stands in from her planking
  GLASS = [0.05, 0.06, 0.07];

/**
 * A room under a ship's decks. `lights` are the small windows in its after end, `[how many, wide, high, over the floor, from one's middle to the
 * next's]`; `steps` those down from a door at its fore end, `[how many, wide, the highest over the floor]`. Its fore end rises to the deck before it,
 * so that a castle's boarded front, with its door, stands on it. Joint: `floor`, its middle.
 */
export const roomBelow = definePart(
  'roomBelow',
  {
    from: [4, -200, 200, 'm'], // its fore end, metres ahead of her middle,
    to: [-4, -200, 200, 'm'], //  and its after end
    floor: [0.3, -20, 40, 'm'], // over the water
    beams: [1.2, 0, 20, 'm'], // from one beam overhead to the next; 0, none
    beam: [0.24, 0.02, 2, 'm'], // how deep each is
    open: [null], // `[from, to]`, metres ahead, under a hatch, where no beam runs
    heels: [[]], // where the masts come down through it, metres ahead
    heel: [0.6, 0.05, 3, 'm'], // how thick
    lights: [null],
    steps: [null],
    wood: [null], // of its floor and its lining; null, as her decks
    frame: [null], // of its beams, its heels and its lights; null, as her hull
  },
  (into, own) => {
    const vessel = shipUnder(own, 'a room below lies under the "deck" of a hull'),
      { from, to, floor } = own,
      room = { vessel, z0: -from, z1: -to, floor, wood: C(own.wood ?? vessel.deckTone), frame: C(own.frame ?? vessel.hull) };
    if (!(from > to)) throw new Error(`A room below runs from its fore end aft: \`from\` is ahead of \`to\`, not ${from} and ${to}`);
    if (!vessel.far)
      aboard(into, vessel, parts => {
        floorOf(parts.deck, room);
        liningOf(parts.hull, room);
        beamsOf(parts.hull, room, own);
        endsOf(parts, room, own);
        for (const ahead of own.heels)
          mastPole({ spar: parts.spar }, { z: -ahead, heights: [floor, overhead(vessel.lines, -ahead) + UNDERSIDE], breadths: [own.heel, own.heel], wood: dim(room.frame, 0.9) }); // prettier-ignore
      });
    const middle = -(from + to) / 2;
    return { floor: jointAboard(vessel, [0, floor, middle], { wide: vessel.lines.inner(middle, floor) * 2, deep: from - to }) };
  },
);

/**
 * A bench for a rower, or for as many as sit side by side on it, on a post, with a sloped board to set the feet against. It stands on the floor under
 * the middle of its seat, who sits on it looking along its +z. Joint: `seat`.
 */
export const rowersBench = definePart(
  'rowersBench',
  {
    wide: [0.68, 0.2, 12, 'm'],
    deep: [0.34, 0.1, 2, 'm'],
    high: [0.45, 0.05, 4, 'm'], // its seat's top
    thick: [0.06, 0.01, 0.5, 'm'],
    stretcher: [null], // `[ahead, high]`: how far before the seat's middle the feet are set, and how high their heels rest
    wood: [0x5a4632],
    frame: [null], // of its post; null, as its seat
  },
  (into, own) => {
    const { wide, deep, high, thick, stretcher, wood } = own,
      seat = C(wood),
      frame = own.frame === null ? dim(seat, 0.8) : C(own.frame);
    aboard(into, { frame: own.at, bone: own.bone }, ({ deck: builder }) => {
      builder.box(0, high - thick, 0, wide, thick, deep, seat);
      const under = high - thick,
        posts = Math.max(1, Math.round(wide / 1.2));
      for (let i = 0; i < posts; i++) {
        const x = ((i + 0.5) / posts - 0.5) * wide;
        builder.box(x, 0, 0, 0.09, under, deep * 0.72, frame);
        builder.box(x, under - 0.07, 0, 0.13, 0.07, deep * 0.94, dim(frame, 0.92)); // the bearer the seat is pinned to
      }
      if (!stretcher) return;
      const [ahead, up] = stretcher,
        broad = wide - 0.06;
      if (up > 0.03) builder.box(0, 0, ahead, broad, up, 0.17, dim(seat, 0.84));
      builder.box(0, Math.max(0, up - 0.02), ahead + 0.13, broad, 0.22, 0.035, dim(seat, 0.95), 0, 0.5); // leaning away from whoever pushes on it
    });
    return { seat: jointAt(own, 0, wide, deep, new Matrix4().makeTranslation(0, high, 0)) };
  },
);

// How high the underside of the deck over the room is at z.
const overhead = (lines, z) => lines.deck(z) - UNDERSIDE;

// A floor of planks fore and aft, each cut where her side draws in, with a margin plank along it.
function floorOf(builder, { vessel, z0, z1, floor, wood }) {
  const { lines, hash } = vessel,
    side = z => lines.inner(z, floor) - WAINSCOT,
    count = Math.ceil(Math.max(...[0, 0.25, 0.5, 0.75, 1].map(share => side(lerp(z0, z1, share)))) / PLANK);
  markTimber(builder, TIMBER_MARKS.along.z);
  for (let lane = -count; lane <= count; lane++) {
    const x = lane * PLANK,
      stagger = hash(lane, 3, 983) * LENGTH;
    let [from, to] = [null, null];
    for (let z = z0; z <= z1 + 1e-6; z += 0.05) if (side(z) > Math.abs(x) + PLANK * 0.2) [from, to] = [from ?? z, z];
    if (from === null) continue;
    for (let begin = from; begin < to - 0.02; ) {
      const next = Math.min(to, begin === from ? from + 0.4 + stagger : begin + LENGTH),
        end = to - next < 0.4 ? to : next;
      builder.box(x, floor - 0.06, (begin + end) / 2, PLANK - SEAM, 0.06, end - begin - SEAM / 2, dim(wood, 0.84 + 0.28 * hash(lane, Math.round(begin * 3), 983))); // prettier-ignore
      begin = end;
    }
  }
  const stations = Math.max(2, Math.ceil((z1 - z0) / STATION));
  for (const s of [-1, 1]) {
    const path = Array.from({ length: stations + 1 }, (_, i) => {
      const z = lerp(z0, z1, i / stations);
      return [s * (side(z) - 0.12), floor - 0.02, z];
    });
    sweepTimber(builder, path, { breadth: 0.26, depth: 0.07, colour: dim(wood, 0.8) });
  }
  // what is under the planks is dark: her shell is drawn from outside only, and the water would shine up through the seams
  for (let i = 0; i < stations; i++) {
    const [a, b] = [lerp(z0, z1, i / stations), lerp(z0, z1, (i + 1) / stations)],
      y = floor - 0.05;
    board(builder, [[-side(a), y, a], [-side(b), y, b], [side(b), y, b], [side(a), y, a]], dim(wood, 0.12)); // prettier-ignore
  }
}

// Her sides seen from within: boards from end to end of the room, one over another from its floor to the deck.
function liningOf(builder, { vessel, z0, z1, floor, wood }) {
  const { lines, hash } = vessel,
    stations = Math.max(2, Math.round((z1 - z0) / STATION)),
    middle = overhead(lines, (z0 + z1) / 2),
    rows = Math.max(1, Math.round((middle - floor) / STRAKE)),
    along = i => lerp(z0, z1, i / stations),
    point = (side, i, row) => {
      const z = along(i),
        y = lerp(floor - 0.05, overhead(lines, z) + 0.02, row / rows);
      return [side * (lines.inner(z, y) - WAINSCOT), y, z];
    };
  for (const side of [-1, 1])
    for (let row = 0; row < rows; row++) {
      const butt = Math.floor(hash(row, side, 988) * 5); // where its boards end on one another
      for (let i = 0; i < stations; i++) {
        const corners = [point(side, i, row), point(side, i, row + 1), point(side, i + 1, row + 1), point(side, i + 1, row)],
          colour = dim(wood, 0.76 + 0.26 * hash(row + (side > 0 ? 40 : 0), Math.floor((i + butt) / 5), 988));
        markTimber(builder, TIMBER_MARKS.along.z);
        board(builder, side > 0 ? corners.reverse() : corners, colour);
      }
    }
}

// The beams that carry the deck overhead, but for where a hatch is open.
function beamsOf(builder, { vessel, z0, z1, frame }, { beams, beam, open }) {
  if (!beams) return;
  const { lines, hash } = vessel,
    count = Math.max(1, Math.floor((z1 - z0) / beams));
  for (let i = 0; i < count; i++) {
    const z = z0 + (z1 - z0 - (count - 1) * beams) / 2 + i * beams,
      top = overhead(lines, z);
    if (open && -z > Math.min(...open) - 0.2 && -z < Math.max(...open) + 0.2) continue;
    builder.box(0, top - beam, z, (lines.inner(z, top - beam) - WAINSCOT) * 2, beam, 0.2, dim(frame, 0.84 + 0.12 * hash(i, 5, 981)));
  }
}

// The two bulkheads, with the steps down from the one and the lights in the other.
function endsOf(parts, room, { lights, steps }) {
  const { vessel, z0, z1, floor, wood, frame } = room,
    { lines } = vessel,
    [count, wide, high, sill, apart] = lights ?? [0],
    openings = Array.from({ length: count }, (_, i) => ({
      x: (i - (count - 1) / 2) * apart,
      half: wide / 2,
      low: floor + sill,
      top: floor + sill + high,
    }));
  bulkheadAt(parts.hull, room, z0, Math.min(overhead(lines, z0 - 0.02), overhead(lines, z0 + 0.02)), []);
  bulkheadAt(parts.hull, room, z1, overhead(lines, z1 - 0.02), openings);
  for (const { x, half, low, top } of openings) {
    const post = 0.07,
      bar = dim(frame, 0.8);
    for (const s of [-1, 1]) parts.hull.box(x + s * (half + post / 2), low - post, z1 - 0.04, post, top - low + post * 2, 0.12, bar);
    for (const y of [low - post, top]) parts.hull.box(x, y, z1 - 0.04, half * 2, post, 0.12, bar);
    parts.hull.box(x, low, z1 - 0.02, 0.03, top - low, 0.04, bar);
    parts.hull.box(x, (low + top) / 2 - 0.015, z1 - 0.02, half * 2, 0.03, 0.04, bar);
    parts.hull.box(x, low, z1 + 0.01, half * 2, top - low, 0.02, GLASS);
  }
  const [treads, across, up] = steps ?? [0];
  for (let k = 0; k < treads; k++) {
    const tall = up * (1 - k / treads),
      z = z0 + 0.18 + k * 0.26;
    parts.deck.box(0, floor, z, across - 0.08, tall - 0.045, 0.24, dim(wood, 0.72));
    parts.deck.box(0, floor + tall - 0.045, z + 0.012, across, 0.045, 0.27, dim(wood, 0.95)); // its tread, a little over the riser
  }
}

// Boards side by side across her at z from the floor up, each cut to her sides, and round `openings`.
function bulkheadAt(builder, { vessel, floor, wood }, z, high, openings) {
  const { lines, hash } = vessel,
    reach = y => lines.inner(z, y) - WAINSCOT,
    levels = Array.from({ length: 13 }, (_, i) => lerp(floor, high, i / 12)),
    count = Math.ceil(Math.max(...levels.map(reach)) / PLANK);
  backing(builder, { z, reach, levels, colour: dim(wood, 0.16), openings });
  for (let lane = -count; lane <= count; lane++) {
    const x = lane * PLANK,
      clear = levels.filter(y => reach(y) > Math.abs(x) - PLANK * 0.1);
    if (clear.length < 2) continue;
    const colour = dim(wood, 0.78 + 0.22 * hash(lane, Math.round(z), 984)),
      [low, top] = [clear[0] - 0.05, clear.at(-1)],
      [left, right] = [x - PLANK / 2 + SEAM / 2, x + PLANK / 2 - SEAM / 2],
      piece = (from, to, a, b) => b - a > 0.01 && to - from > 0.01 && builder.box((from + to) / 2, a, z, to - from, b - a, 0.08, colour);
    // a board that an opening cuts stands whole beside it, and in two pieces over and under it
    const gap = openings.find(({ x: at, half }) => left < at + half && right > at - half);
    if (!gap) {
      piece(left, right, low, top);
      continue;
    }
    const [a, b] = [Math.max(left, gap.x - gap.half), Math.min(right, gap.x + gap.half)];
    piece(left, a, low, top);
    piece(b, right, low, top);
    piece(a, b, low, gap.low);
    piece(a, b, gap.top, top);
  }
}

// What closes the seams of a bulkhead and the corners by her sides, where daylight would come through her shell: a dark sheet in the middle of its boards,
// as broad at every height as she is there, open where the bulkhead is.
function backing(builder, { z, reach, levels, colour, openings }) {
  const heights = [...new Set([levels[0] - 0.05, ...levels, ...openings.flatMap(({ low, top }) => [low, top])])].sort((a, b) => a - b);
  for (let i = 1; i < heights.length; i++) {
    const [low, top] = [heights[i - 1], heights[i]],
      cuts = openings.filter(gap => gap.low < top - 1e-6 && gap.top > low + 1e-6).map(({ x, half }) => [x - half, x + half]),
      edges = [null, ...cuts.flat(), null]; // null, her side
    for (let k = 0; k < edges.length; k += 2) {
      const [left, right] = [low, top].map(y => [edges[k] ?? -reach(y) - WAINSCOT, edges[k + 1] ?? reach(y) + WAINSCOT]),
        corners = [[left[0], low, z], [left[1], low, z], [right[1], top, z], [right[0], top, z]]; // prettier-ignore
      board(builder, corners, colour);
      board(builder, [...corners].reverse(), colour);
    }
  }
}
