/**
 * What gives a hall of several storeys its shape: a wall with openings in tiers, their heads round, pointed, flat or a shallow bow; a skylight over it, round
 * like a barrel or pitched; and the edge of a gallery or a stair, a solid parapet, rails, bars or glass, along any line. Stations, arcades, stores, cloisters,
 * palm houses and schools are made of these.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { barrelSkylight, edgeRail, piercedWall } from 'roamwright/geometry/props/hall-parts.js';
 *
 * piercedWall(new GeometryBuilder(), { wide: 18, high: 10.5, across: 5, tiers: [{ foot: 0, high: 3 }, { foot: 3.5, high: 3 }, { foot: 7, high: 3 }] });
 * piercedWall(new GeometryBuilder(), { wide: 3, high: 6, across: 1, thick: 0.4, tiers: [{ foot: 0.8, high: 4.8 }], bars: [3, 6] }); // one tall window
 * const { solids } = piercedWall(new GeometryBuilder(), { wide: 3, high: 3, across: 1, tiers: [{ foot: 0, high: 2.4, head: 'flat' }] }); // two piers and a lintel
 * barrelSkylight(new GeometryBuilder(), { wide: 8, long: 20 });
 * edgeRail(new GeometryBuilder(), { line: [[-4, 0, 0], [4, 0, 0], [4, 0, 6]], make: 'solid' });
 * ```
 *
 * @level part
 * @need a wall with round-headed openings in tiers, a barrel skylight, the parapet or rail of a gallery, a terrace or a stair
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { bentPath } from '../shapes/bent-path.js';
import { standAt, within } from './craft.js';
import { lineEdges } from './painted-line.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { addSheet, writeShared } from './shared-corners.js';
import { bentRod } from './turned.js';

const PLASTER = 0xe9e7e1,
  OAK = 0x8a6238,
  GLASS = 0xc4d2d0,
  ARC = [14, 8, 4]; // pieces to an opening's head or a skylight's curve: near, across a room, far

// How high the head of an opening stands at a place across it, from -1 to 1, as a share of its rise.
const HEADS = {
  round: u => Math.sqrt(Math.max(0, 1 - u * u)),
  pointed: u => Math.sqrt(Math.max(0, 1 - ((Math.abs(u) + 1) / 2) ** 2)) / Math.sqrt(0.75), // two rounds, each struck from the other's foot
  bowed: u => 1 - u * u,
  flat: () => 1,
};

/**
 * @typedef {object} Tier A row of openings in a wall.
 * @property {number} foot How high they begin, metres; 0 is a way through.
 * @property {number} high From there to the crown.
 * @property {number} [wide] Of each; two thirds of the wall between two axes if not said.
 * @property {string} [head] As `head` of the wall.
 * @property {number} [rise] How much of its height the head takes, metres; half its breadth if not said.
 */

/**
 * A wall with openings in tiers, one over another on the same axes. Its foot's middle is at the joint, its face to +z. Joints: `openings`, the foot of each,
 * `wide` and `high`, tier by tier; `top`. The `solids` of an unglazed wall leave each opening at floor level free below its head.
 * The posts and the clearance under the lintel follow the wall even when it is turned.
 */
export const piercedWall = definePart(
  'piercedWall',
  {
    wide: [6, 0.3, 200, 'm'],
    high: [4, 0.3, 60, 'm'],
    thick: [0.25, 0.02, 4, 'm'],
    across: [3, 1, 80], // openings in a tier
    tiers: [[{ foot: 0, high: 3 }]],
    head: ['round'], // or 'pointed', 'bowed', 'flat'
    top: ['flat'], // the wall's own top over all its breadth, one of the same: 'round' makes a gable or a vault of it, `high` at its crown
    ribs: [0, 0, 5, 'm'], // from one level rib on its face to the next, 0 for a plain one
    rib: [0.012, 0.001, 0.3, 'm'], // how far those stand out
    bars: [null], // glazes the openings: `[columns, rows]` of panes
    bar: [0.04, 0.005, 0.4, 'm'],
    of: ['clay'],
    color: [PLASTER],
    frame: [0x232528],
    glass: [GLASS],
  },
  (into, own) => {
    const { wide, high, thick, across, tiers, head, top, ribs, rib, bars, bar, of, color, frame, glass, detail } = own,
      [x, z, bay] = [wide / 2, thick / 2, wide / across],
      pieces = ARC[detail],
      crest = HEADS[top],
      bend = top === 'flat' ? 0 : Math.min(x, high), // metres of its height the top's curve takes
      crestAt = at => high - bend * (1 - crest(Math.max(-1, Math.min(1, at / x)))),
      crestCuts = bend ? Array.from({ length: pieces * 2 + 1 }, (_, i) => -x * Math.cos((i / (pieces * 2)) * Math.PI)) : [],
      holes = tiers.flatMap(
        ({ foot, high: tall, wide: broad = bay * 0.66, head: shape = head, rise = shape === 'flat' ? 0 : broad / 2 }) => {
          const curve = HEADS[shape];
          if (!curve) throw new Error(`piercedWall has no head "${shape}". It is one of ${Object.keys(HEADS).join(', ')}.`);
          if (broad >= bay || foot + tall > high || rise > tall) throw new RangeError(`An opening ${broad} by ${tall} m has no room in a bay ${bay} m broad of a wall ${high} m high.`); // prettier-ignore
          return Array.from({ length: across }, (_, i) => {
            const middle = -x + (i + 0.5) * bay;
            return { middle, half: broad / 2, foot, crown: foot + tall, topAt: at => foot + tall - rise * (1 - curve(Math.max(-1, Math.min(1, (at - middle) / (broad / 2))))), flat: !rise }; // prettier-ignore
          });
        },
      ),
      // where the face is cut from its foot to its top: at each opening's sides, and between them along its head
      cuts = [...new Set([-x, x, ...crestCuts, ...holes.flatMap(({ middle, half, flat }) => Array.from({ length: (flat ? 1 : pieces) + 1 }, (_, i, many = flat ? 1 : pieces) => middle - half * Math.cos((i / many) * Math.PI)))].map(at => +at.toFixed(5)))].sort((a, b) => a - b), // prettier-ignore
      openAt = (from, to) => holes.filter(({ middle, half }) => Math.abs((from + to) / 2 - middle) < half).sort((a, b) => a.foot - b.foot);
    if (!crest) throw new Error(`piercedWall has no top "${top}". It is one of ${Object.keys(HEADS).join(', ')}.`);
    within(into, of, own, builder => {
      const corners = [],
        triangles = [],
        put = (points, normal, tone) => addSheet(corners, triangles, points, normal, tone);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [left, right] = [cuts[i], cuts[i + 1]];
        let [lowA, lowB] = [0, 0];
        for (const hole of [...openAt(left, right), null]) {
          const [footA, footB] = hole ? [hole.foot, hole.foot] : [crestAt(left), crestAt(right)];
          if (Math.max(footA - lowA, footB - lowB) > 1e-4) {
            put([[left, lowA, z], [right, lowB, z], [right, footB, z], [left, footA, z]], [0, 0, 1]); // prettier-ignore
            put([[right, lowB, -z], [left, lowA, -z], [left, footA, -z], [right, footB, -z]], [0, 0, -1]); // prettier-ignore
          }
          if (!hole) break;
          const { foot, topAt } = hole;
          if (foot > 0) put([[left, foot, z], [right, foot, z], [right, foot, -z], [left, foot, -z]], [0, 1, 0], 1.02); // prettier-ignore
          [lowA, lowB] = [topAt(left), topAt(right)];
          const [atA, atB] = [underAt(left, topAt), underAt(right, topAt)];
          put([[left, lowA, -z], [right, lowB, -z], [right, lowB, z], [left, lowA, z]], [atA, atB, atB, atA], 0.94); // prettier-ignore
        }
      }
      for (const { middle, half, foot, topAt } of holes)
        for (const s of [-1, 1]) {
          const at = middle + s * half,
            crown = topAt(at),
            points = [[at, foot, -s * z], [at, foot, s * z], [at, crown, s * z], [at, crown, -s * z]]; // prettier-ignore
          put(points, [-s, 0, 0], 0.97);
        }
      if (high - bend > 1e-4) for (const s of [-1, 1]) put([[s * x, 0, s * z], [s * x, 0, -s * z], [s * x, high - bend, -s * z], [s * x, high - bend, s * z]], [s, 0, 0]); // prettier-ignore
      const over = bend ? crestCuts : [-x, x];
      for (let i = 0; i + 1 < over.length; i++) {
        const [left, right] = [over[i], over[i + 1]],
          [atA, atB] = [left, right].map(at => (bend ? underAt(at, crestAt).map(part => -part) : [0, 1, 0]));
        put([[left, crestAt(left), z], [right, crestAt(right), z], [right, crestAt(right), -z], [left, crestAt(left), -z]], [atA, atB, atB, atA]); // prettier-ignore
      }
      if (ribs && !detail)
        for (let y = ribs; y < high - bend - 0.02; y += ribs) {
          const spare = holes.filter(({ foot, crown }) => y > foot && y < crown).map(({ middle, half, topAt }) => [middle, sideAt(y, middle, half, topAt)]).sort((a, b) => a[0] - b[0]); // prettier-ignore
          let from = -x;
          for (const [until, next] of [...spare.map(([middle, half]) => [middle - half, middle + half]), [x, x]]) {
            // a bay at a time at most: light is baked at its corners, and those at the wall's ends are dark
            const lengths = until - from > 0.01 ? Math.ceil((until - from) / bay) : 0;
            for (let i = 0; i < lengths; i++) {
              const [a, b] = [i, i + 1].map(k => from + ((until - from) * k) / lengths),
                [low, up, out] = [y - 0.012, y + 0.012, z + rib];
              put([[a, low, out], [b, low, out], [b, up, out], [a, up, out]], [0, 0, 1], 1.03); // prettier-ignore
              put([[a, low, z], [b, low, z], [b, low, out], [a, low, out]], [0, -1, 0], 0.8); // prettier-ignore
              put([[a, up, out], [b, up, out], [b, up, z], [a, up, z]], [0, 1, 0], 1); // prettier-ignore
            }
            from = next;
          }
        }
      writeShared(builder, corners, triangles, C(color));
    });
    if (bars) {
      const [columns, rows] = bars;
      for (const hole of holes) {
        const { middle, half, foot, crown, topAt } = hole,
          round = [], // round the opening from its left foot over the crown
          many = hole.flat ? 1 : pieces;
        for (let i = 0; i <= many; i++) {
          const at = middle - (half - bar / 2) * Math.cos((i / many) * Math.PI);
          round.push([at, topAt(at) - bar / 2, 0]);
        }
        within(into, 'iron', own, builder => {
          const { casing } = metalBench(builder, own, frame),
            left = middle - half + bar / 2;
          bentRod(builder, [[left, foot + bar / 2, 0], ...round, [middle + half - bar / 2, foot + bar / 2, 0]], { thick: bar, wide: bar, across: [0, 0, 1], sides: 4, closed: true }, C(frame)); // prettier-ignore
          for (let i = 1; i < columns; i++) {
            const at = middle - half + (i / columns) * half * 2;
            casing([at - bar / 2, foot, -bar / 2], [at + bar / 2, topAt(at), bar / 2]);
          }
          for (let i = 1; i < rows; i++) {
            const y = foot + (i / rows) * (crown - foot),
              side = sideAt(y, middle, half, topAt);
            casing([middle - side, y - bar / 2, -bar * 0.45], [middle + side, y + bar / 2, bar * 0.45]);
          }
        });
        within(into, 'clear', own, builder => {
          const corners = [],
            triangles = [];
          for (let i = 0; i < round.length - 1; i++) {
            const [[a, topA], [b, topB]] = [round[i], round[i + 1]];
            addSheet(corners, triangles, [[a, foot, 0], [b, foot, 0], [b, topB, 0], [a, topA, 0]], [0, 0, 1]); // prettier-ignore
          }
          writeShared(builder, corners, triangles, C(glass));
        });
      }
    }
    return {
      solids: wallSolids(own, bars ? [] : holes),
      openings: holes.map(({ middle, half, foot, crown }) => standAt(own, [middle, foot, 0], half * 2, thick, { high: crown - foot })),
      top: standAt(own, [0, high, 0], wide, thick),
    };
  },
);

// Split only at ways through. A glazed opening or one above a sill still stops a walker.
// Keep the same clearance at every viewing distance, using the lower end of each curved section.
function wallSolids(own, holes) {
  const { wide, thick, high } = own,
    solids = [];
  const add = (left, right, under = 0) => {
    if (high > under && right > left)
      solids.push({ ...standAt(own, [(left + right) / 2, under, 0], right - left, thick, { high: high - under }), under });
  };
  let from = -wide / 2;
  for (const { middle, half, foot, flat, topAt } of holes) {
    if (foot) continue;
    const left = middle - half,
      right = middle + half;
    add(from, left);
    if (flat) add(left, right, topAt(middle));
    else {
      const count = ARC[1];
      let edge = left;
      for (let i = 1; i <= count; i++) {
        const next = middle - half * Math.cos((i * Math.PI) / count);
        add(edge, next, Math.min(topAt(edge), topAt(next)));
        edge = next;
      }
    }
    from = right;
  }
  add(from, wide / 2);
  return solids;
}

// The way the underside of an opening's head faces at a place across it.
function underAt(at, topAt) {
  const step = 0.004,
    rise = topAt(at + step) - topAt(at - step),
    long = Math.hypot(rise, step * 2);
  return [rise / long, (-step * 2) / long, 0];
}

// How far to either side an opening reaches at a height: all its breadth up to where its head begins, and less from there.
function sideAt(y, middle, half, topAt) {
  let [least, beyond] = [0, 1];
  if (topAt(middle + half) >= y) return half;
  for (let i = 0; i < 18; i++) {
    const share = (least + beyond) / 2;
    if (topAt(middle + half * share) >= y) least = share;
    else beyond = share;
  }
  return half * least;
}

/**
 * A skylight that runs along z over the joint, its foot at the joint's height: ribs, bars along it and glass between them, on a kerb. As round as it is told by its
 * `rise`; `pitched` it is two slopes, a lantern or a glasshouse. Over a bridge or a yard it is the whole roof. Joints: `ends`, the middle of each end's foot, and `ridge`.
 */
export const barrelSkylight = definePart(
  'barrelSkylight',
  {
    wide: [6, 0.4, 80, 'm'],
    long: [12, 0.4, 400, 'm'],
    rise: [null, 0.05, 40, 'm'], // half its breadth if not said, which makes it half a round
    pitched: [false],
    every: [1.5, 0.2, 20, 'm'], // from rib to rib, at most
    bars: [6, 1, 60], // panes from its foot over to the other
    rib: [0.08, 0.01, 1, 'm'], // how deep one is; a bar is half as deep
    kerb: [0.25, 0, 3, 'm'], // how high the upstand under it is, 0 for none
    ends: ['glass'], // or 'open'
    of: ['iron'],
    color: [0xe6e7e4],
    glass: [GLASS],
    curb: [PLASTER], // the upstand's colour
  },
  (into, own) => {
    const { wide, long, pitched, every, bars, rib, kerb, ends, of, color, glass, curb, detail } = own,
      rise = own.rise ?? wide / 2,
      [x, z] = [wide / 2, long / 2],
      bays = Math.max(1, Math.ceil(long / every)),
      pieces = pitched ? 2 : ARC[detail],
      place = share => {
        const turn = share * Math.PI;
        return pitched
          ? [-x + share * wide, kerb + rise * (1 - Math.abs(share * 2 - 1))]
          : [-x * Math.cos(turn), kerb + rise * Math.sin(turn)];
      },
      arc = Array.from({ length: pieces + 1 }, (_, i) => place(i / pieces)),
      ribsAt = Array.from({ length: bays + 1 }, (_, i) => -z + (i / bays) * long);
    if (kerb)
      within(into, 'clay', own, builder => {
        const { casing } = metalBench(builder, own, curb),
          thick = Math.min(0.12, wide * 0.1);
        for (const s of [-1, 1]) {
          casing([Math.min(s * x, s * (x + thick)), 0, -z - thick], [Math.max(s * x, s * (x + thick)), kerb, z + thick]);
          casing([-x, 0, Math.min(s * z, s * (z + thick))], [x, kerb, Math.max(s * z, s * (z + thick))]);
        }
      });
    within(into, of, own, builder => {
      const steel = C(color),
        { casing, plate } = metalBench(builder, own, color);
      for (const at of ribsAt) bentRod(builder, arc.map(([px, py]) => [px, py - rib / 2, at]), { thick: rib, wide: rib * 0.6, across: [0, 0, 1], sides: 4 }, steel); // prettier-ignore
      if (detail < 2)
        for (let i = 0; i <= bars; i++) {
          const [px, py] = place(i / bars);
          plate([px, py - rib * 0.25, -z], [px, py - rib * 0.25, z], rib * 0.4, rib * 0.4, { ease: 0, across: [1, 0, 0] });
        }
      if (ends === 'glass')
        for (const s of [-1, 1]) {
          casing([-x, kerb, s * z - rib * 0.3], [x, kerb + rib * 0.6, s * z + rib * 0.3]);
          for (let i = 1; i < bars && detail < 2; i++) {
            const [px, py] = place(i / bars);
            casing([px - rib * 0.2, kerb + rib * 0.3, s * z - rib * 0.2], [px + rib * 0.2, py - rib * 0.4, s * z + rib * 0.2]);
          }
        }
    });
    within(into, 'clear', own, builder => {
      const corners = [],
        triangles = [];
      for (let i = 0; i < pieces; i++) {
        const [[ax, ay], [bx, by]] = [arc[i], arc[i + 1]],
          run = Math.hypot(bx - ax, by - ay);
        addSheet(corners, triangles, [[ax, ay, z], [bx, by, z], [bx, by, -z], [ax, ay, -z]], [(ay - by) / run, (bx - ax) / run, 0]); // prettier-ignore
        if (ends === 'glass')
          for (const s of [-1, 1]) addSheet(corners, triangles, s > 0 ? [[ax, kerb, z], [bx, kerb, z], [bx, by, z], [ax, ay, z]] : [[bx, kerb, -z], [ax, kerb, -z], [ax, ay, -z], [bx, by, -z]], [0, 0, s]); // prettier-ignore
      }
      writeShared(builder, corners, triangles, C(glass));
    });
    return {
      ends: [-1, 1].map(s => standAt(own, [0, kerb, s * z], wide, undefined, { high: rise, turn: s < 0 ? Math.PI : 0 })),
      ridge: standAt(own, [0, kerb + rise, 0], undefined, long),
    };
  },
);

const MAKES = ['solid', 'rails', 'bars', 'glass'];

/**
 * What keeps one from falling at the edge of a gallery, a terrace or a stair, along any line that goes round corners and up: a `solid` parapet, level `rails`,
 * upright `bars` or panes of `glass` between posts, and a handrail over it. Joints: `posts`, the foot of each, and `rail`, the middle of each run of its handrail.
 */
export const edgeRail = definePart(
  'edgeRail',
  {
    line: [null], // the points of its foot, `[x, y, z]` metres; along what it stands on if not said, or 4 m
    make: ['solid'],
    high: [1.05, 0.2, 4, 'm'], // to the top of its handrail
    thick: [0.12, 0.004, 1, 'm'], // of a solid one, or a pane
    under: [0, 0, 3, 'm'], // how far a solid one goes on under the line: over a floor's edge, or a stair's steps
    floor: [null, -1000, 1000, 'm'], // a height it does not go under, as at the foot of a stair
    gap: [0.15, 0, 1, 'm'], // between a solid one's top and the handrail; 0 lays that on it
    every: [1.2, 0.2, 10, 'm'], // from post to post, at most
    rails: [3, 0, 12], // level ones, under the handrail
    bars: [0.11, 0.03, 1, 'm'], // from one upright bar to the next
    post: [0.036, 0.006, 0.4, 'm'],
    hand: [0.05, 0.01, 0.4, 'm'], // the handrail, through it
    of: ['clay'], // the solid one's stuff
    color: [PLASTER],
    metal: [STEEL],
    handOf: ['iron'], // the handrail's stuff: 'wood' for one of oak
    handColor: [null], // the metal's, or oak where that is wood, if not said
    glass: [GLASS],
  }, // prettier-ignore
  (into, own) => {
    const { make, high, thick, under, floor, gap, every, rails, bars, post, hand, of, color, metal, handOf, handColor, glass, detail } =
      own;
    if (!MAKES.includes(make)) throw new Error(`edgeRail has no make "${make}". It is one of ${MAKES.join(', ')}.`);
    const half = (own.fits?.wide ?? 4) / 2,
      line = own.line ?? [[-half, 0, 0], [half, 0, 0]], // prettier-ignore
      runs = line.slice(1).map((to, i) => ({ from: line[i], to, long: Math.hypot(to[0] - line[i][0], to[2] - line[i][2]) })),
      wall = make === 'solid' ? high - hand - gap : 0, // how high a solid one is
      between = ({ from, to }, share, up = 0) =>
        [0, 1, 2].map(axis => from[axis] + (to[axis] - from[axis]) * share + (axis === 1 ? up : 0)),
      curved = line.length > 6, // drawn of many short runs: its posts stand by how far along it they are
      posts = curved ? spacedAlong(runs, every, between) : runs.flatMap((run, i) => {
            const many = Math.max(1, Math.ceil(run.long / every));
            return Array.from({ length: many + (i === runs.length - 1 ? 1 : 0) }, (_, k) => between(run, k / many));
          }), // prettier-ignore
      railAt = up => line.map(([px, py, pz]) => [px, py + up, pz]);
    if (make === 'solid')
      within(into, of, own, builder => {
        const edges = lineEdges(line.map(([px, , pz]) => [px, pz]), { wide: thick }), // prettier-ignore
          corners = [],
          triangles = [],
          at = (i, side, up) => [edges[i][side][0], Math.max(floor ?? -Infinity, line[i][1] + up), edges[i][side][1]],
          put = (points, normal, tone) => addSheet(corners, triangles, points, normal, tone);
        for (const [i, { from, to, long }] of runs.entries()) {
          if (long < 1e-6) continue;
          const out = [-(to[2] - from[2]) / long, 0, (to[0] - from[0]) / long], // the side `lineEdges` gives first
            slope = (to[1] - from[1]) / long,
            steep = Math.hypot(1, slope),
            up = [(-slope * (to[0] - from[0])) / long / steep, 1 / steep, (-slope * (to[2] - from[2])) / long / steep];
          const [here, there] = curved ? [facing(edges[i]), facing(edges[i + 1])] : [out, out]; // light runs smoothly round what is bent
          put([at(i, 0, -under), at(i + 1, 0, -under), at(i + 1, 0, wall), at(i, 0, wall)], [here, there, there, here]);
          put([at(i + 1, 1, -under), at(i, 1, -under), at(i, 1, wall), at(i + 1, 1, wall)], [there, here, here, there].map(way => way.map(value => -value || 0))); // prettier-ignore
          put([at(i, 0, wall), at(i + 1, 0, wall), at(i + 1, 1, wall), at(i, 1, wall)], up, 1.02);
          put([at(i, 1, -under), at(i + 1, 1, -under), at(i + 1, 0, -under), at(i, 0, -under)], up.map(value => -value || 0), 0.85); // prettier-ignore
          for (const [end, sign] of [
            [0, -1],
            [runs.length, 1],
          ]) {
            if (end !== (sign < 0 ? i : i + 1)) continue;
            const points = [at(end, 0, -under), at(end, 1, -under), at(end, 1, wall), at(end, 0, wall)];
            put(sign < 0 ? points.reverse() : points, [(sign * (to[0] - from[0])) / long, 0, (sign * (to[2] - from[2])) / long]);
          }
        }
        writeShared(builder, corners, triangles, C(color));
      });
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, metal),
        level = (up, through) => tube(smoothed(railAt(up), curved), { thick: through });
      if (gap || make !== 'solid') for (const [px, py, pz] of posts) tube([[px, py + wall, pz], [px, py + high - hand / 2, pz]], { thick: post, sunk: true }); // prettier-ignore
      if (make === 'rails') for (let i = 0; i < rails; i++) level(((i + 1) / (rails + 1)) * (high - hand), post * 0.55);
      if (make === 'bars') {
        const low = 0.09;
        level(low, post * 0.8);
        if (detail < 2)
          for (const each of spacedAlong(runs, detail ? bars * 2 : bars, between)) tube([[each[0], each[1] + low, each[2]], [each[0], each[1] + high - hand / 2, each[2]]], { thick: post * 0.4, sunk: true }); // prettier-ignore
      }
    });
    if (make === 'glass')
      within(into, 'clear', own, builder => {
        for (let i = 0; i + 1 < posts.length; i++) {
          const [a, b] = [posts[i], posts[i + 1]],
            long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
            corners = [],
            triangles = [],
            [low, up] = [0.08, high - hand - 0.04],
            [sx, sz] = [((b[0] - a[0]) / long) * post, ((b[2] - a[2]) / long) * post];
          addSheet(corners, triangles, [[a[0] + sx, a[1] + low, a[2] + sz], [b[0] - sx, b[1] + low, b[2] - sz], [b[0] - sx, b[1] + up, b[2] - sz], [a[0] + sx, a[1] + up, a[2] + sz]], [-(b[2] - a[2]) / long, 0, (b[0] - a[0]) / long]); // prettier-ignore
          writeShared(builder, corners, triangles, C(glass));
        }
      });
    within(into, handOf, own, builder =>
      metalBench(builder, own, handColor ?? (handOf === 'wood' ? OAK : metal)).tube(smoothed(railAt(high - hand / 2), curved), {
        thick: hand,
      }),
    );
    return {
      posts: posts.map(place => standAt(own, place)),
      rail: runs.map(run => standAt(own, between(run, 0.5, high), run.long)),
    };
  },
);

// The way from the right edge of a wall to its left one, where it is bent.
function facing([left, right]) {
  const [x, z] = [left[0] - right[0], left[1] - right[1]],
    long = Math.hypot(x, z) || 1;
  return [x / long, 0, z / long];
}

// Its corners rounded as a pipe is bent, where it is not a curve already.
const smoothed = (points, curved) => (curved || points.length < 3 ? points : bentPath(points, { radius: 0.06, steps: 3 }));

// Places at even steps along a line of runs, its two ends among them.
function spacedAlong(runs, every, between) {
  const whole = runs.reduce((sum, { long }) => sum + long, 0),
    many = Math.max(1, Math.ceil(whole / every)),
    places = [];
  let [i, before] = [0, 0];
  for (let k = 0; k <= many; k++) {
    const along = (k / many) * whole;
    while (i < runs.length - 1 && along > before + runs[i].long) before += runs[i++].long;
    places.push(between(runs[i], runs[i].long ? Math.min(1, (along - before) / runs[i].long) : 0));
  }
  return places;
}
