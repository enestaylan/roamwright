/**
 * The shaft of a great round tower, or any stretch of a round wall: smooth and a little uneven, drawing in as it rises, of several stones one over
 * another, ringed by bands, and pierced by windows, slits and doors that are truly let into it, with jambs as deep as you say and a ring of stones
 * about their heads. Several of it stand on one another: a shaft, a drum over its gallery, an attic. (`drumWall` of house-parts.js is a windmill's
 * walls with a house's windows on them; `coursedTower` is laid block by block and far heavier.) Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const shaft = piercedDrum(into, {
 *   wide: 12,
 *   high: 24,
 *   narrows: 0.94,
 *   bands: [{ up: 9, high: 0.6, stone: 0x9a5b42 }], // of brick
 *   openings: [
 *     { up: 5, count: 5, wide: 0.3, high: 1.5 }, // slits
 *     { up: 17, count: 8, wide: 1.1, high: 2.6, head: 'pointed', trim: 0xa8674c },
 *   ],
 * });
 * piercedDrum(into, { at: shaft.top.at, wide: 8, high: 4, openings: [{ up: 1, count: 12, wide: 1, high: 2.2, head: 'round' }] }); // a lantern on it
 * ```
 *
 * @level part
 * @need a great round tower with windows let deep into its wall, bands of brick and an uneven face
 * @need a drum with a ring of arched windows, under a dome or a cone
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

/**
 * A ring of openings, all alike.
 * @typedef {object} DrumOpenings
 * @property {number} up Of their sills over the foot, metres.
 * @property {number} [count=1] How many stand round the wall, evenly.
 * @property {number} [turn=0] Where the first is, radians from the front towards +x.
 * @property {number} [arc] How far round they reach, radians; the whole round unless said, and then one stands at either end.
 * @property {number} [stray=0] How far each may stand from its place, up and down and to either side, metres: slits along a stair in the wall.
 * @property {number} [wide=0.3]
 * @property {number} [high=1.4] To the crown of its head.
 * @property {'flat' | 'round' | 'pointed' | 'hole'} [head='flat'] `hole` is round all about, as a gun's.
 * @property {number} [deep=0.7] How far its back lies in the wall.
 * @property {number} [splay=0] How much wider it is at its face than at its back, a share.
 * @property {number | null} [back] The colour of what is seen in it, the dark unless told; null leaves it open.
 * @property {string} [backStuff='wood'] The kit's builder of that.
 * @property {number | null} [trim=null] The stones round it; null for none.
 * @property {number} [trimWide=0.24]
 * @property {number} [trimOut=0.05]
 * @property {number} [sill=0] How high a slab lies under it, metres, 0 for none.
 */

/** @type {Required<Omit<DrumOpenings, 'arc' | 'up'>>} */
const OPENING = Object.freeze({
  count: 1,
  turn: 0,
  stray: 0,
  wide: 0.3,
  high: 1.4,
  head: 'flat',
  deep: 0.7,
  splay: 0,
  back: 0x16130f,
  backStuff: 'wood',
  trim: null,
  trimWide: 0.24,
  trimOut: 0.05,
  sill: 0,
});
const BAND = Object.freeze({ high: 0.5, out: 0.03, stone: 0xac7d68, stuff: 'brick' });
const ARCH = 5, // pieces to half a head
  CLOSE = 1e-3; // metres or radians within which two lines are one

// Half an opening's outline from its sill's middle to its crown: `[aside, up]`, over its sill.
function outline({ wide, high, head }) {
  const half = wide / 2;
  if (head === 'flat')
    return [
      [half, 0],
      [half, high],
    ];
  if (head === 'hole')
    return Array.from({ length: 2 * ARCH + 1 }, (_, i) => {
      const angle = (i / (2 * ARCH)) * Math.PI;
      return [Math.sin(angle) * half, high / 2 - (Math.cos(angle) * high) / 2];
    });
  const pointed = head === 'pointed',
    reach = pointed ? wide * 0.9 : half, // the radius of either side's arc
    rise = pointed ? Math.sqrt(reach * reach - (reach - half) ** 2) : half,
    spring = Math.max(0, high - rise),
    last = pointed ? Math.acos((reach - half) / reach) : TAU / 4,
    arc = Array.from({ length: ARCH + 1 }, (_, i) => {
      const angle = (i / ARCH) * last;
      return [Math.cos(angle) * reach - (reach - half), spring + Math.sin(angle) * reach];
    });
  return spring > CLOSE ? [[half, 0], ...arc] : arc;
}

// Every single opening, where it is and how large, in the order its row tells it.
function* everyOpening(rows, chance) {
  for (const row of rows) {
    const own = { ...OPENING, ...row },
      { count, arc = null, stray } = own;
    for (let k = 0; k < count; k++) {
      const share = arc === null ? k / count : count > 1 ? k / (count - 1) - 0.5 : 0;
      yield {
        ...own,
        angle: own.turn + share * (arc ?? TAU),
        up: own.up + (chance() - 0.5) * 2 * stray,
        aside: (chance() - 0.5) * 2 * stray,
      };
    }
  }
}

// The way a face looks, by its corners as they run, even where two of them fall together.
function facing(corners) {
  const normal = [0, 0, 0];
  for (let k = 0; k < corners.length; k++) {
    const [px, py, pz] = corners[k],
      [qx, qy, qz] = corners[(k + 1) % corners.length];
    normal[0] += (py - qy) * (pz + qz);
    normal[1] += (pz - qz) * (px + qx);
    normal[2] += (px - qx) * (py + qy);
  }
  const long = Math.hypot(...normal) || 1;
  return normal.map(n => n / long);
}
// A flat face of three corners or more that looks the way it is told, whichever way its corners run.
function flat(builder, corners, normal, color) {
  const [x, y, z] = facing(corners),
    ring = x * normal[0] + y * normal[1] + z * normal[2] < 0 ? corners.toReversed() : corners;
  for (let k = 1; k + 1 < ring.length; k++)
    for (const corner of [ring[0], ring[k], ring[k + 1]]) builder.raw(...corner, ...normal, ...color);
}
// A stone between two like faces, `near` and `far`, whose corners run the same way round.
function stoneBetween(builder, near, far, color) {
  const front = facing(near),
    toFar = far[0].map((value, i) => value - near[0][i]),
    isInward = front[0] * toFar[0] + front[1] * toFar[1] + front[2] * toFar[2] > 0,
    side = isInward ? -1 : 1;
  flat(
    builder,
    near,
    front.map(n => n * side),
    color,
  );
  for (let k = 0; k < near.length; k++) {
    const next = (k + 1) % near.length,
      faces = isInward ? [near[k], near[next], far[next], far[k]] : [near[k], far[k], far[next], near[next]];
    flat(builder, faces, facing(faces), color);
  }
}

const merged = lines => lines.sort((a, b) => a - b).filter((line, i, all) => !i || line - all[i - 1] > CLOSE);

/**
 * The wall. Its joints: `top`; `openings`, the foot of each, on the wall's face, with its `wide` and `high`, looking out; `front`; and `solids`.
 */
export const piercedDrum = placedPart(
  'piercedDrum',
  {
    wide: [10, 0.5, 200, 'm'], // across its foot
    high: [16, 0.2, 400, 'm'],
    narrows: [1, 0.2, 2], // how many times as wide it is at its head
    sunk: [0, 0, 60, 'm'], // how far it goes on below its foot, on falling ground
    sides: [56, 8, 240],
    arc: [1, 0.05, 1], // the share of its round that there is, about its front: 0.5 is the wall of a round end
    lift: [1.6, 0.2, 40, 'm'], // the height of one row of its faces: the lower, the more uneven it can be
    uneven: [0.05, 0, 1, 'm'], // how far its face strays in and out
    mottled: [0.12, 0, 1], // how much lighter and darker its stone is from place to place
    foot: [0.25, 0, 1], // how much darker it is where the damp climbs
    openings: [[]], // rows of `DrumOpenings`
    bands: [[]], // rings of another stone: `{ up, high, out, stone, stuff }`
    stretches: [[]], // where it was built anew: `{ from, stone, stuff }`, from so high up on
    wall: [null], // its stone; null, the house's
    stuff: ['rubble'],
    capped: [true], // whether its head is closed
    solid: [true],
  },
  (into, own) => {
    const { wide, high, narrows, sunk, sides, lift, uneven, bands, stretches } = own,
      chance = mulberry32(own.seed),
      { vnoise } = createNoise(own.seed),
      radius = up => (wide / 2) * lerp(1, narrows, Math.max(0, up) / high),
      wall = stoneOf(into, own.wall),
      openings = [...everyOpening(own.openings, chance)].map(o => ({ ...o, angle: o.angle + o.aside / radius(o.up), line: outline(o) })),
      rings = bands.map(band => ({ ...BAND, ...band })),
      masonry = [
        { from: -Infinity, wall, stuff: own.stuff },
        ...stretches.map(s => ({ stuff: own.stuff, ...s, wall: paint(into, s.stone) })),
      ],
      half = o => Math.asin(Math.min(1, o.wide / 2 / radius(o.up))),
      turn = angle => ((angle % TAU) + TAU) % TAU,
      // the wall's own lines: its sides and rows, and through both the edges of whatever is let into it
      across = merged([
        ...Array.from({ length: sides + 1 }, (_, i) => (i / sides) * TAU),
        ...openings.flatMap(o => [turn(o.angle - half(o)), turn(o.angle + half(o))]),
        ...(own.arc < 1 ? [turn(own.arc * Math.PI), turn(-own.arc * Math.PI)] : []),
      ]),
      // whether there is a wall between two of those lines
      isThere = i => own.arc === 1 || Math.abs(turn((across[i] + across[i + 1]) / 2 + Math.PI) - Math.PI) < own.arc * Math.PI,
      upward = merged([
        -sunk,
        0,
        high,
        ...Array.from({ length: Math.max(0, Math.round(high / lift) - 1) }, (_, i) => ((i + 1) / Math.round(high / lift)) * high),
        ...rings.flatMap(({ up, high: tall }) => [up, up + tall]),
        ...masonry.slice(1).map(({ from }) => from),
        ...openings.flatMap(o => [o.up, o.up + o.high]),
      ]).filter(up => up >= -sunk && up <= high),
      ringAt = up => rings.find(ring => up > ring.up && up < ring.up + ring.high),
      stray = (angle, up) =>
        uneven
          ? (vnoise(Math.sin(angle) * 2.1 + 9, Math.cos(angle) * 2.1 + up * 0.31) - 0.5) * 2 * uneven +
            (vnoise(Math.sin(angle) * 9, Math.cos(angle) * 9 + up * 0.9) - 0.5) * uneven
          : 0,
      out = (angle, up, more) => radius(up) + stray(angle, up) + more,
      slope = ((wide / 2) * (1 - narrows)) / high,
      level = 1 / Math.hypot(1, slope),
      tone = (color, angle, up) => {
        const patch = 1 + own.mottled * ((vnoise(Math.sin(angle) * 3 + 40, Math.cos(angle) * 3 + up * 0.35) - 0.5) * 2),
          damp = 1 - own.foot * Math.max(0, 1 - Math.max(0, up) / Math.min(4, high * 0.3));
        return [color[0] * patch * damp, color[1] * patch * damp, color[2] * patch * damp];
      },
      put = (builder, angle, up, reach, color) => {
        const [s, c] = [Math.sin(angle), Math.cos(angle)];
        builder.raw(s * reach, up, c * reach, s * level, slope * level, c * level, ...color);
      },
      patch = (builder, [a, b], [low, top], color, more) => {
        const corners = [
          [a, low],
          [b, low],
          [b, top],
          [a, low],
          [b, top],
          [a, top],
        ];
        for (const [angle, up] of corners) put(builder, angle, up, out(angle, up, more), tone(color, angle, up));
      },
      isIn = (o, angle, up) => {
        const off = Math.abs(turn(angle - o.angle + Math.PI) - Math.PI);
        return off < half(o) && up > o.up && up < o.up + o.high;
      };
    inFrame(into, own, () => {
      for (let j = 0; j + 1 < upward.length; j++) {
        const middle = (upward[j] + upward[j + 1]) / 2,
          ring = ringAt(middle),
          laid = masonry.findLast(({ from }) => middle >= from),
          color = ring ? paint(into, ring.stone) : laid.wall,
          builder = into[ring?.stuff ?? laid.stuff];
        for (let i = 0; i + 1 < across.length; i++) {
          const angle = (across[i] + across[i + 1]) / 2;
          if (!isThere(i) || openings.some(o => isIn(o, angle, middle))) continue;
          patch(builder, [across[i], across[i + 1]], [upward[j], upward[j + 1]], color, ring?.out ?? 0);
        }
        if (ring?.out)
          for (const [up, faces] of [
            [ring.up, -1],
            [ring.up + ring.high, 1],
          ])
            if (Math.abs(up - upward[faces < 0 ? j : j + 1]) < CLOSE) ledge(builder, up, faces, ring.out, color);
      }
      if (own.capped) lid();
      for (const opening of openings) letIn(opening);
    });

    // the narrow upper or lower side of a ring that stands out
    function ledge(builder, up, faces, reach, color) {
      for (let i = 0; i + 1 < across.length; i++) {
        const angle = (across[i] + across[i + 1]) / 2;
        if (!isThere(i) || openings.some(o => isIn(o, angle, up))) continue;
        const [a, b] = [across[i], across[i + 1]],
          at = (corner, more) => [Math.sin(corner) * out(corner, up, more), up, Math.cos(corner) * out(corner, up, more)];
        flat(builder, [at(a, reach), at(b, reach), at(b, 0), at(a, 0)], [0, faces, 0], color);
      }
    }
    function lid() {
      const builder = into[masonry.at(-1).stuff];
      for (let i = 0; i + 1 < across.length; i++) {
        if (!isThere(i)) continue;
        for (const [angle, reach] of [
          [0, 0],
          [across[i], 1],
          [across[i + 1], 1],
        ])
          builder.raw(
            Math.sin(angle) * out(angle, high, 0) * reach,
            high,
            Math.cos(angle) * out(angle, high, 0) * reach,
            0,
            1,
            0,
            ...masonry.at(-1).wall,
          );
      }
    }
    // what an opening is: the wall made up over its head, its jambs, its back, and the stones round it
    function letIn(opening) {
      const { angle, up, line, deep, splay } = opening,
        [sine, cosine] = [Math.sin(angle), Math.cos(angle)],
        laid = masonry.findLast(({ from }) => up + opening.high / 2 >= from),
        builder = into[laid.stuff],
        reach = radius(up + opening.high / 2),
        color = tone(laid.wall, angle, up),
        // a point of the opening's own upright plane, `aside` to its left as one looks out, `ahead` of the wall's face
        plane = (aside, y, ahead) => [sine * (reach + ahead) + cosine * aside, up + y, cosine * (reach + ahead) - sine * aside],
        // the wall's face there: straight between the corners that the wall about it has
        edge = half(opening),
        [cornerA, cornerB] = [angle - edge, angle + edge],
        face = (aside, y) => {
          const share = Math.min(1, Math.max(0, (aside / (opening.wide / 2) + 1) / 2)),
            [p, q] = [cornerA, cornerB].map(corner => [
              Math.sin(corner) * out(corner, up + y, 0),
              Math.cos(corner) * out(corner, up + y, 0),
            ]);
          return [lerp(p[0], q[0], share), up + y, lerp(p[1], q[1], share)];
        },
        whole = [...line.map(([aside, y]) => [aside, y]), ...line.toReversed().map(([aside, y]) => [-aside, y])], // once round, from the right of the sill
        normal = [sine * level, slope * level, cosine * level];
      for (const side of [1, -1])
        for (let k = 0; k + 1 < line.length; k++) {
          const [a, b] = [line[k], line[k + 1]];
          if (a[0] > opening.wide / 2 - CLOSE && b[0] > opening.wide / 2 - CLOSE) continue; // an upright jamb leaves nothing to make up
          const rim = opening.head === 'hole' && (a[1] + b[1]) / 2 < opening.high / 2 ? 0 : opening.high,
            corners = [face(side * a[0], a[1]), face(side * a[0], rim), face(side * b[0], rim), face(side * b[0], b[1])];
          flat(builder, corners, normal, color);
        }
      const lies = dim(laid.wall, 0.62); // the light does not reach far in
      for (let k = 0; k < whole.length; k++) {
        const [from, to] = [whole[k], whole[(k + 1) % whole.length]],
          [dx, dy] = [to[0] - from[0], to[1] - from[1]],
          long = Math.hypot(dx, dy);
        if (long < CLOSE) continue;
        const inner = [from, to].map(([aside, y]) => plane(aside * (1 - splay), y, -deep)),
          [nx, ny] = [-dy / long, dx / long]; // into the opening
        flat(builder, [face(...from), ...inner, face(...to)], [cosine * nx, ny, -sine * nx], lies);
      }
      if (opening.back !== null) {
        const dark = paint(into, opening.back);
        flat(
          into[opening.backStuff],
          whole.map(([aside, y]) => plane(aside * (1 - splay), y, -deep)),
          [sine, 0, cosine],
          dark,
        );
      }
      if (opening.trim !== null) stonesRound(opening, plane);
      if (opening.sill) {
        const slab = opening.trim === null ? dim(laid.wall, 1.1) : paint(into, opening.trim);
        into.stone.box(
          sine * (reach + 0.02),
          up - opening.sill,
          cosine * (reach + 0.02),
          opening.wide + 0.3,
          opening.sill,
          0.3,
          slab,
          angle,
        );
      }
    }
    // cut stones or bricks set round an opening, standing a little out of the wall
    function stonesRound({ line, trim, trimWide, trimOut, head, wide: broad }, plane) {
      const tint = paint(into, trim),
        back = -0.12 - (broad * broad) / (4 * wide), // the wall falls back to either side
        away = k => {
          // straight out from the outline, there
          const [p, q] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]],
            long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          if (head !== 'flat' && k === line.length - 1) return [0, 1];
          return [(q[1] - p[1]) / long, -(q[0] - p[0]) / long];
        };
      for (const side of [1, -1])
        for (let k = 0; k + 1 < line.length; k++) {
          const [a, b] = [line[k], line[k + 1]],
            pieces = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.42)),
            [m, n] = [away(k), away(k + 1)];
          for (let i = 0; i < pieces; i++) {
            const at = share => {
                const [x, y] = [lerp(a[0], b[0], share), lerp(a[1], b[1], share)],
                  way = [lerp(m[0], n[0], share), lerp(m[1], n[1], share)];
                return [
                  [side * x, y],
                  [side * (x + way[0] * trimWide), y + way[1] * trimWide],
                ];
              },
              gap = 0.012,
              [p, r] = at(i / pieces + gap),
              [q, t] = at((i + 1) / pieces - gap);
            const front = trimOut + (chance() - 0.5) * 0.015,
              [near, far] = [front, back].map(ahead => [p, r, t, q].map(([aside, y]) => plane(aside, y, ahead)));
            stoneBetween(into.stone, near, far, shaded(tint, 0.12, chance));
          }
        }
    }
    const head = radius(high) * 2;
    return {
      top: uprightJoint(own, [0, high, 0], { wide: head, deep: head, round: true }),
      front: uprightJoint(own, [0, 0, wide / 2], { wide: wide / 2, deep: high }),
      openings: openings.map(
        o =>
        uprightJoint(own, [Math.sin(o.angle) * radius(o.up), o.up, Math.cos(o.angle) * radius(o.up)], { wide: o.wide, high: o.high, deep: o.deep }, o.angle), // prettier-ignore
      ),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep: wide, round: true, high })] : [],
    };
  },
);
