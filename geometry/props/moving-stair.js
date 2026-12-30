/**
 * Moving stairs: lanes of grooved steps side by side that rise out of a comb plate and flatten again before the next, each between two balustrades of glass or
 * of sheet metal with a black handrail that goes round their ends, on a clad girder; with `belt`, the moving walk on which trolleys go up. They stand still as they are built.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { movingStair, stepsOfMovingStair } from 'roamwright/geometry/props/moving-stair.js';
 *
 * const told = { high: 4.5, long: 7.8, lanes: 2 };
 * movingStair(new GeometryBuilder(), told);
 * movingStair(new GeometryBuilder(), { high: 3.4, long: 13, belt: 1, wide: 1 }); // a sloped moving walk
 * stepsOfMovingStair(told); // how many steps lie between the two floors
 * ```
 *
 * @level part
 * @need an escalator or a sloped moving walk from one floor to the next in a shopping centre, a station or an airport
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { addSheet, writeShared } from './shared-corners.js';
import { bentRod } from './turned.js';

const RISE = 0.23, // metres a step is high, about, where it climbs
  FLAT = 2, // steps that lie level before each floor
  LIFT = 0.02, // metres the plates lie over their floors
  COMB = 0.16, // metres of the plate that are its comb
  SKIRT = 0.1, // metres the deck lies over the edges of the steps
  STRIPE = 0.035, // metres of paint round a step
  ARC = [8, 5, 3]; // pieces of the half round a balustrade ends in

const TAKES = {
  high: [4.5, 0.5, 30, 'm'], // from floor to floor
  long: [7.8, 1, 60, 'm'], // of the way it climbs in; its level steps and its plates lie before and behind that
  wide: [1, 0.4, 2, 'm'], // of a step
  lanes: [2, 1, 6], // side by side
  side: [0.17, 0.1, 0.6, 'm'], // how broad the deck of a balustrade is
  rail: [0.95, 0.6, 1.2, 'm'], // how high the handrail lies over the steps
  waist: [0.85, 0.2, 2, 'm'], // of its girder, under the steps
  plate: [0.9, 0.3, 3, 'm'], // of the floor's plate before the comb
  filled: [0, 0, 1], // 1 where its balustrades are of sheet metal, not of glass
  belt: [0, 0, 1], // 1 for a moving walk: a ribbed belt that climbs without a step, for trolleys
  lit: [0, 0, 1], // 1 with a line of light along the foot of its balustrades
  step: [0x54575a],
  stripe: [0xd9b13b],
  metal: [0xb4b7b9], // of its decks, skirts and plates
  color: [0xc9cbcb], // of its cladding
  glass: [0xbfd3d2],
  hand: [0x17181a],
  glow: [0xe9f4ff],
};

const said = (told, name) => told[name] ?? TAKES[name][0];

/**
 * How many steps of a moving stair lie between its two floors.
 *
 * @param {{ high?: number }} told Its height, metres, as `movingStair` takes it.
 * @returns {number}
 */
export const stepsOfMovingStair = told => Math.max(2, Math.round(said(told, 'high') / RISE));

// How far a line has risen that bends from level to climbing within `ease` of nought.
const bentUp = (z, ease) => (z <= -ease ? 0 : z >= ease ? z : (z + ease) ** 2 / (4 * ease));

/**
 * The stair, the middle of its lower edge at the joint, climbing towards its front. Joints: `foot` and `top`, on the plates before its first step and behind its
 * last, each with its front the way one goes up.
 */
export const movingStair = definePart('movingStair', TAKES, (into, own) => {
  const { high, long, wide, lanes, side, rail, waist, plate, filled, belt, lit, detail } = own,
    steps = stepsOfMovingStair(own),
    tread = long / steps,
    ease = tread * 1.5,
    climb = z => LIFT + (high / long) * (bentUp(z, ease) - bentUp(z - long, ease)),
    edgeAt = z => climb(z + tread), // the line over the edges of its steps
    deckAt = z => edgeAt(z) + SKIRT,
    railAt = z => edgeAt(z) + rail,
    [begins, ends] = [-FLAT * tread, long + FLAT * tread], // where the combs are
    lane = wide + side * 2,
    half = (lane * lanes) / 2,
    radius = (rail - SKIRT) / 2, // of the round ends
    tip = radius + 0.12; // metres the decks reach beyond the combs

  // draws faces of one stuff and colour: each four corners in their order round it, and about which way it looks
  const draw = (stuff, shade, write) =>
    within(into, stuff, own, builder => {
      const corners = [],
        triangles = [];
      write((points, towards, tone = 1) => {
        const [a, b, , d] = points,
          [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
          size = Math.hypot(...normal);
        if (size < 1e-7) return;
        const isSeen = normal[0] * towards[0] + normal[1] * towards[1] + normal[2] * towards[2] > 0,
          facing = normal.map(value => (isSeen ? value : -value) / size);
        addSheet(corners, triangles, isSeen ? points : points.toReversed(), facing, tone);
      });
      writeShared(builder, corners, triangles, C(shade));
    });
  // where its lines bend, and nothing between where they run straight
  const bends = [begins - tip];
  for (let i = -FLAT; i <= steps + FLAT; i++) if (i <= 2 || i >= steps - 3) bends.push(i * tread);
  bends.push(ends + tip);
  const alongIt = (put, first, second, towards) => {
    for (let i = 1; i < bends.length; i++) {
      const [near, far] = [bends[i - 1], bends[i]];
      put([first(near), first(far), second(far), second(near)], towards);
    }
  };
  const middles = Array.from({ length: lanes }, (_, i) => -half + lane * (i + 0.5)),
    sides = middles.flatMap(x =>
      [-1, 1].map(way => ({
        way,
        inner: x + (way * wide) / 2,
        middle: x + way * (wide / 2 + side / 2),
        outer: x + way * (wide / 2 + side),
      })),
    );

  const ribs = [18, 6, 1][detail];
  // the grooves of a belt run the way it climbs
  const layBelt = (put, left, right) => {
    for (let k = 0; k < ribs; k++) {
      const [a, b] = [left + (wide * k) / ribs, left + (wide * (k + 1)) / ribs];
      for (let i = 1; i < bends.length; i++) {
        const [near, far] = [Math.max(begins, bends[i - 1]), Math.min(ends, bends[i])];
        if (far > near) put([[a, climb(near), near], [b, climb(near), near], [b, climb(far), far], [a, climb(far), far]], [0, 1, 0], ribs > 1 && k % 2 ? 0.7 : 1); // prettier-ignore
      }
    }
  };
  for (const x of middles) {
    const [left, right] = [x - wide / 2, x + wide / 2];
    draw('iron', own.step, put => {
      if (belt) return layBelt(put, left, right);
      for (let i = -FLAT; i < steps + FLAT; i++) {
        const [near, far, top, low] = [i * tread, (i + 1) * tread, climb((i + 1) * tread), climb(i * tread)];
        for (let k = 0; k < ribs; k++) {
          const [a, b] = [left + (wide * k) / ribs, left + (wide * (k + 1)) / ribs],
            tone = ribs > 1 && k % 2 ? 0.72 : 1;
          put([[a, top, near], [b, top, near], [b, top, far], [a, top, far]], [0, 1, 0], tone); // prettier-ignore
          put([[a, low, near], [b, low, near], [b, top, near], [a, top, near]], [0, 0, -1], tone * 0.8); // prettier-ignore
        }
      }
    });
    if (detail < 2 && !belt)
      draw('iron', own.stripe, put => {
        for (let i = -FLAT; i < steps + FLAT; i++) {
          const [near, far, top] = [i * tread, (i + 1) * tread, climb((i + 1) * tread) + 0.003];
          put([[left, top, near], [right, top, near], [right, top, near + STRIPE], [left, top, near + STRIPE]], [0, 1, 0]); // prettier-ignore
          for (const [a, b] of [[left, left + STRIPE], [right - STRIPE, right]]) // prettier-ignore
            put([[a, top, near + STRIPE], [b, top, near + STRIPE], [b, top, far], [a, top, far]], [0, 1, 0]); // prettier-ignore
        }
      });
  }

  draw('polished', own.metal, put => {
    // the plates in the floors, each with its comb, a shade darker
    for (const [comb, way, floor] of [
      [begins, -1, 0],
      [ends, 1, high],
    ]) {
      // prettier-ignore
      const [inner, outer] = [comb + way * COMB, comb + way * (COMB + plate)],
        y = floor + LIFT + 0.004;
      for (const x of middles)
        put([[x - wide / 2, y, comb], [x + wide / 2, y, comb], [x + wide / 2, y, inner], [x - wide / 2, y, inner]], [0, 1, 0], 0.6); // prettier-ignore
      put([[-half, y, inner], [half, y, inner], [half, y, outer], [-half, y, outer]], [0, 1, 0], 0.85); // prettier-ignore
      put([[-half, floor, outer], [half, floor, outer], [half, y, outer], [-half, y, outer]], [0, 0, way], 0.85); // prettier-ignore
    }
    for (const { way, inner, outer } of sides) {
      alongIt(put, z => [inner, Math.max(0, climb(z) - 0.12), z], z => [inner, deckAt(z), z], [-way, 0, 0]); // prettier-ignore
      alongIt(put, z => [inner, deckAt(z), z], z => [outer, deckAt(z), z], [0, 1, 0]); // prettier-ignore
      for (const [z, floor, to] of [[begins - tip, 0, -1], [ends + tip, high, 1]]) // prettier-ignore
        put([[inner, floor, z], [outer, floor, z], [outer, deckAt(z), z], [inner, deckAt(z), z]], [0, 0, to]); // prettier-ignore
    }
  });

  // the girder: down to the lower floor at its foot, and behind the edge of the upper one no more than the deck's side
  const underAt = z => Math.max(0, climb(z) - waist);
  draw('iron', own.color, put => {
    const lows = [...new Set([...bends, long, waist * (long / high)])].filter(z => z <= long).sort((a, b) => a - b);
    for (let i = 1; i < lows.length; i++) {
      const [near, far] = [lows[i - 1], lows[i]];
      for (const x of [-half, half])
        put([[x, underAt(near), near], [x, underAt(far), far], [x, deckAt(far), far], [x, deckAt(near), near]], [x, 0, 0]); // prettier-ignore
      if (underAt(far) > 0) put([[-half, underAt(near), near], [half, underAt(near), near], [half, underAt(far), far], [-half, underAt(far), far]], [0, -1, 0]); // prettier-ignore
    }
    put([[-half, underAt(long), long], [half, underAt(long), long], [half, high, long], [-half, high, long]], [0, 0, 1]); // prettier-ignore
    const over = [long, ...bends.filter(z => z > long)];
    for (let i = 1; i < over.length; i++)
      for (const x of [-half, half])
        put([[x, high, over[i - 1]], [x, high, over[i]], [x, deckAt(over[i]), over[i]], [x, deckAt(over[i - 1]), over[i - 1]]], [x, 0, 0]); // prettier-ignore
  });

  // round the end of a balustrade, from its deck to the line of its handrail
  const roundEnd = (comb, way) =>
    Array.from({ length: ARC[detail] + 1 }, (_, i) => {
      const angle = (Math.PI * i) / ARC[detail];
      return [deckAt(comb) + radius - Math.cos(angle) * radius, comb + way * Math.sin(angle) * radius];
    });
  const inward = bends.slice(1, -1),
    outline = [roundEnd(begins, -1), roundEnd(ends, 1)];
  draw(filled ? 'iron' : 'clear', filled ? own.color : own.glass, put => {
    for (const { middle, way } of sides)
      for (const face of filled ? [-1, 1] : [way]) {
        const x = middle + face * (filled ? 0.02 : 0.006);
        for (let i = 1; i < inward.length; i++) {
          const [near, far] = [inward[i - 1], inward[i]];
          put([[x, deckAt(near), near], [x, deckAt(far), far], [x, railAt(far), far], [x, railAt(near), near]], [face, 0, 0]); // prettier-ignore
        }
        for (const arc of outline)
          for (let i = 1; i < arc.length; i++) {
            const [low, top, comb] = [arc[i - 1], arc[i], arc[0][1]];
            put([[x, low[0], comb], [x, low[0], low[1]], [x, top[0], top[1]], [x, top[0], comb]], [face, 0, 0]); // prettier-ignore
          }
      }
  });
  if (lit)
    draw('glow', own.glow, put => {
      for (const { way, inner } of sides) {
        const x = inner - way * 0.004;
        alongIt(put, z => [x, deckAt(z) - 0.035, z], z => [x, deckAt(z) - 0.015, z], [-way, 0, 0]); // prettier-ignore
      }
    });
  within(into, 'cloth', own, builder => {
    const [first, last] = outline;
    for (const { middle } of sides) {
      const sunk = ([y, z], way) => [y - 0.07, z - way * 0.12], // where it goes into the deck
        line = [sunk(first[0], -1), ...first, ...inward.slice(1, -1).map(z => [railAt(z), z]), ...last.toReversed(), sunk(last[0], 1)];
      bentRod(builder, line.map(([y, z]) => [middle, y, z]), { thick: 0.045, wide: 0.08, sides: [8, 6, 4][detail], sunk: true }, C(own.hand)); // prettier-ignore
    }
  });
  const stands = COMB + plate / 2;
  return {
    foot: standAt(own, [0, LIFT, begins - stands], lane * lanes, plate),
    top: standAt(own, [0, high + LIFT, ends + stands], lane * lanes, plate),
  };
});
