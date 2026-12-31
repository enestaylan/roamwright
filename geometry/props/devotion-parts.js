/**
 * What a hall of prayer or of assembly is fitted with: a carpet woven in rows, one for each line of people, a niche in the wall that all look towards, high
 * steps to speak from.
 *
 * ```js
 * import { rowedCarpet, speakingSteps, wallNiche } from 'roamwright/geometry/props/devotion-parts.js';
 *
 * rowedCarpet(into, { wide: 12, deep: 9.6, each: 1.2, places: 0.6 }); // rows with a place woven for each who stands there
 * rowedCarpet(into, { wide: 2, deep: 8, each: 8, places: 0, border: 0.18 }); // a runner down a corridor
 * rowedCarpet(into, { wide: 14.5, deep: 20.8, aslant: 0.33 }); // wall to wall in a house that was not built the way its people face
 * wallNiche(into, { wide: 1.1, high: 2.5, arch: 'pointed' });
 * wallNiche(into, { wide: 0.6, high: 1.2, up: 0.9, arch: 'round', of: 'stone' }); // for a statue or a lamp
 * wallNiche(into, { wide: 1.3, high: 3, tiers: 5, taper: 0.12 }); // a head of small cells, tier over tier, in a surround that narrows upwards
 * wallNiche(into, { arch: 'flat', high: 3, head: 1.6, tiers: 6, margin: 0.6, splay: 0.3 }); // a square head behind flared jambs
 * wallNiche(into, { wide: 1.3, aslant: 0.33 }); // on a wall that does not lie the way its people face
 * speakingSteps(into, { steps: 7 });
 * speakingSteps(into, { steps: 12, canopy: 2.1, cap: 'dome', capColor: 0xc9a05c, gate: 2.2, figure: 0xc9a05c }); // the tall steps of a great hall, roofed and carved
 * ```
 *
 * @level part
 * @need a prayer room or a hall of assembly: a rowed carpet, a niche, steps to speak from
 * @module
 */
import { clipTo } from '../../math/plane/polygon-cut.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sidesFor } from '../meshes/round-sides.js';
import { joinersBench, standAt, standing, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { WOODEN } from './plank-top.js';
import { writeShared } from './shared-corners.js';
import { turned } from './turned.js';

/** The rise of an arch over its springing at a share of its half breadth from the middle, in half breadths. */
const ARCHES = {
  round: s => Math.sqrt(1 - s * s),
  pointed: s => (Math.sqrt(4 - (1 + s) ** 2) / Math.sqrt(3)) * 1.25,
  flat: () => 0,
};

/** The ends of the line at `d` along the rows' way that lie within a rectangle, as shares of metres along it; null where it passes beside. */
function spanWithin(turned, d, halfWide, halfDeep) {
  const [ax, az] = turned(0, d),
    [bx, bz] = turned(1, d);
  let [from, to] = [-Infinity, Infinity];
  for (const [start, step, half] of [
    [ax, bx - ax, halfWide],
    [az, bz - az, halfDeep],
  ]) {
    // prettier-ignore
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(start) > half) return null;
      continue;
    }
    const ends = [(-half - start) / step, (half - start) / step];
    from = Math.max(from, Math.min(...ends));
    to = Math.min(to, Math.max(...ends));
  }
  return to > from ? [from, to] : null;
}

/** A carpet laid wall to wall in rows across it, the first at -z. Joints: `rows`, the middle of each, looking the way its people do: to -z, or `aslant` of it. */
export const rowedCarpet = definePart(
  'rowedCarpet',
  {
    wide: [8, 0.4, 80, 'm'],
    deep: [6, 0.4, 80, 'm'],
    each: [1.2, 0.3, 40, 'm'], // the depth of a row
    aslant: [0, -1.5, 1.5], // radians the rows are turned within the carpet's own edges, as a joint's turn goes
    places: [0, 0, 4, 'm'], // the breadth of the place woven for one; 0 for plain rows
    band: [0.1, 0, 1, 'm'], // the stripe between two rows
    border: [0, 0, 1, 'm'], // the stripe round all of it
    thick: [0.012, 0.002, 0.08, 'm'],
    cloth: [0x7b2a2c],
    stripe: [0xc9a768],
    figure: [0x8f3a37], // the places' own color
  },
  (into, own) => {
    const { wide, deep, each, aslant, places, band, border, thick, cloth, stripe, figure, detail } = own,
      [sin, cos] = [Math.sin(aslant), Math.cos(aslant)],
      // from the rows' own frame, x along a row, to the carpet's
      turned = (x, z) => [x * cos + z * sin, z * cos - x * sin],
      reach = deep * cos + wide * Math.abs(sin), // of all rows together, and
      long = wide * cos + deep * Math.abs(sin), // of the longest there could be
      rows = Math.max(1, Math.round(reach / each)),
      row = reach / rows,
      middleOf = i => -reach / 2 + (i + 0.5) * row,
      count = places ? Math.max(1, Math.floor((long - border * 2) / places)) : 0,
      [x1, z1] = [wide / 2 - border, deep / 2 - border],
      field = [[-x1, z1], [x1, z1], [x1, -z1], [-x1, -z1]]; // prettier-ignore
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick, deep, C(cloth));
      const over = thick + 0.0015,
        color = C(stripe),
        sheet = (points, y, tint) =>
          writeShared(
            builder,
            points.map(([x, z]) => [x, y, z, 0, 1, 0, 1]),
            points.slice(2).flatMap((_, n) => [0, n + 1, n + 2]),
            tint,
          );
      if (band)
        for (let i = 1; i < rows; i++) {
          const z = i * row - reach / 2,
            across = [[-long, z + band / 2], [long, z + band / 2], [long, z - band / 2], [-long, z - band / 2]], // prettier-ignore
            seen = clipTo(
              across.map(point => turned(...point)),
              field,
            );
          if (seen.length) sheet(seen, over, color);
        }
      if (border) {
        const [x, z] = [(wide - border) / 2, (deep - border) / 2],
          round = [[-x, -z], [x, -z], [x, z], [-x, z]]; // prettier-ignore
        paintedLine(builder, round, { lies: true, over, wide: border, closed: true }, color);
      }
      if (!count || detail > 1) return;
      const [half, back, front] = [places * 0.4, row / 2 - band / 2 - 0.05, -row / 2 + band / 2 + 0.05],
        spring = front + half * 0.9,
        outline = [
          [half, back],
          [half, spring],
          ...(detail ? [0] : [0.6, 0, -0.6]).map(s => [s * half, spring - ARCHES.pointed(Math.abs(s)) * half * 0.8]),
          [-half, spring],
          [-half, back],
        ],
        isWhole = points => points.every(([x, z]) => Math.abs(x) <= x1 && Math.abs(z) <= z1);
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < count; k++) {
          const at = outline.map(([a, b]) => turned((k - (count - 1) / 2) * places + a, middleOf(i) + b));
          if (aslant && !isWhole(at)) continue; // the walls cut through it: plain cloth there
          sheet(at, over - 0.0007, C(figure));
          if (!detail) paintedLine(builder, at, { lies: true, over, wide: 0.018, closed: true }, color);
        }
    });
    return {
      rows: Array.from({ length: rows }, (_, i) => {
        const span = spanWithin(turned, middleOf(i), wide / 2, deep / 2);
        if (!span) return null;
        const [x, z] = turned((span[0] + span[1]) / 2, middleOf(i));
        return standAt(own, [x, thick, z], span[1] - span[0], row, { turn: Math.PI + aslant });
      }).filter(Boolean),
    };
  },
);

// A head of small cells under an arch: rings of corners, each ring drawn in as the arch is and set half a cell on from the one under it, and the middle of every
// facet that looks down pushed back towards the ring it hangs from. `put` takes a triangle's three corners.
function cellsOfHead({ half, hollow, front, spring, breadths, depths, heights, cells }, put) {
  const at = (ring, turn) => {
      const angle = turn * Math.PI;
      return [-Math.cos(angle) * breadths[ring] * half, spring + heights[ring], front - Math.sin(angle) * depths[ring] * hollow];
    },
    turnsOf = ring =>
      ring % 2
        ? [0, ...Array.from({ length: cells }, (_, i) => (i + 0.5) / cells), 1]
        : Array.from({ length: cells + 1 }, (_, i) => i / cells);
  for (let ring = 0; ring < breadths.length - 1; ring++) {
    const [low, high] = [turnsOf(ring), turnsOf(ring + 1)];
    for (let i = 0, k = 0; i < low.length - 1 || k < high.length - 1; ) {
      const [a, over] = [at(ring, low[i]), at(ring + 1, high[k])];
      if (k === high.length - 1 || (i < low.length - 1 && low[i + 1] <= high[k + 1])) {
        const b = at(ring, low[i + 1]),
          middle = at(ring, (low[i] + low[i + 1]) / 2);
        middle[1] += (heights[ring + 1] - heights[ring]) * 0.62;
        put(a, b, middle, 0.8);
        put(b, over, middle, 0.62);
        put(over, a, middle, 0.62);
        i++;
      } else {
        if (breadths[ring + 1]) put(over, a, at(ring + 1, high[k + 1]), 0.92);
        k++;
      }
    }
  }
}

/**
 * A niche hollowed into a slab that stands before a wall, its hollow half a round, under an arch. The wall is behind it, whichever way its face is turned: `aslant`
 * leaves no gap there. Joints: `floor` of the hollow, `face`.
 */
export const wallNiche = definePart(
  'wallNiche',
  {
    wide: [1.1, 0.1, 8, 'm'], // of the hollow
    high: [2.4, 0.2, 12, 'm'], // to its crown
    hollow: [0.4, 0.03, 4, 'm'], // how deep it goes
    arch: ['pointed'], // 'round' or 'flat'
    up: [0, 0, 6, 'm'], // its floor over the joint
    tiers: [0, 0, 12], // of small cells its head is made of; 0 for a plain one
    head: [0, 0, 12, 'm'], // height of the tiers beneath a flat lintel
    splay: [0, 0, 3, 'm'], // how far the flat lintel and its jambs open out at 45 degrees
    margin: [0.35, 0.02, 3, 'm'], // the slab round it
    taper: [0, 0, 0.6], // the share by which that is less broad at its top than at its foot
    slab: [null, 0, 4, 'm'], // how far that stands before the wall; null, a little more than the hollow is deep
    aslant: [0, -1.2, 1.2], // radians its face is turned from the wall's, as a joint's turn goes
    trim: [0.05, 0, 0.6, 'm'], // the band round the arch and the slab; 0 for none
    of: ['polished'], // tiled; 'stone', 'wood'
    color: [0xe4ddcc],
    inner: [0x2d6a78],
    band: [0xb08d4e],
  },
  (into, told) => {
    const { wide, high, hollow, arch, up, tiers, head: flatHead, splay, margin, taper, trim, aslant, detail } = told,
      { of, color, inner, band } = told,
      side = wide / 2 + margin,
      // turned, it stands out until the nearer of its two back corners is at the wall
      out = side * Math.sin(Math.abs(aslant)),
      own = aslant ? { ...told, at: standAt(told, [0, 0, out], 0, 0, { turn: aslant }).at } : told,
      wallAt = x => (aslant ? (x * Math.sin(aslant) - out) / Math.cos(aslant) : 0), // where the wall is behind it, in the face's own frame
      shape = ARCHES[arch];
    if (!shape) throw new Error(`A niche's arch is ${Object.keys(ARCHES).join(', ')}, not "${arch}".`);
    if ((splay || flatHead) && arch !== 'flat') throw new RangeError('Only a flat lintel takes a splay or a head height.');
    if (flatHead && (!tiers || flatHead >= high)) throw new RangeError('A flat head needs tiers and room below them.');
    const front = own.slab ?? hollow + splay + 0.05,
      lip = front - splay,
      half = wide / 2,
      mouth = half + splay,
      crown = flatHead || shape(0) * half,
      spring = up + high - crown,
      steps = detail ? 8 : 18,
      top = up + high + margin,
      sideAt = y => side * (1 - (taper * y) / top),
      heights = Array.from({ length: tiers + 1 }, (_, i) => (crown * i) / (tiers || 1)),
      breadths = heights.map(height => {
        if (flatHead) return 1;
        let [near, far] = [0, 1]; // the arch comes down all the way from its middle
        for (let i = 0; i < 24; i++) {
          const middle = (near + far) / 2;
          if (shape(middle) * half > height) near = middle;
          else far = middle;
        }
        return height ? (height < crown ? far : 0) : 1;
      }),
      // A flat head closes in depth alone. The last course meets the whole lintel.
      depths = flatHead ? heights.map(height => 1 - height / flatHead) : breadths,
      across =
        tiers && !flatHead
          ? [...breadths.map(s => -s), ...breadths.slice(0, -1).toReversed()]
          : Array.from({ length: steps + 1 }, (_, i) => -Math.cos((i / steps) * Math.PI)), // closer towards the sides, where the arch is steep
      headOf = s => spring + flatHead + splay + shape(Math.abs(s)) * half;
    if (lip < hollow - 1e-9) throw new RangeError('A niche needs a slab as deep as its hollow and splay together.');
    if (splay && sideAt(top) <= mouth + trim) throw new RangeError('The splay needs room in the margin.');
    if (tiers && !crown) throw new Error('A niche under a flat arch needs a head height for tiers of cells.');
    if (taper && sideAt(top) < half + trim)
      throw new Error(`A niche ${wide} m broad has no room under a slab that tapers by ${taper}: more \`margin\`, or less \`taper\`.`);
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        four = (a, b, c, d) => {
          const at = corners.length;
          corners.push(a, b, c, d);
          triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
        },
        flat = ([x0, y0], [x1, y1], [x2, y2], [x3, y3]) =>
          four(
            ...[
              [x0, y0],
              [x1, y1],
              [x2, y2],
              [x3, y3],
            ].map(([x, y]) => [x, y, front, 0, 0, 1, 1]),
          );
      flat([-side, 0], [-mouth, 0], [-mouth, top], [-sideAt(top), top]);
      flat([mouth, 0], [side, 0], [sideAt(top), top], [mouth, top]);
      if (up) flat([-mouth, 0], [mouth, 0], [mouth, up], [-mouth, up]);
      for (let i = 0; i < across.length - 1; i++) {
        const [a, b] = [across[i], across[i + 1]];
        flat([a * mouth, headOf(a)], [b * mouth, headOf(b)], [b * mouth, top], [a * mouth, top]);
      }
      if (splay) {
        const edge = (x, y, z) => [[-x, up, z], [-x, y, z], [x, y, z], [x, up, z]], // prettier-ignore
          inside = edge(half, up + high, lip),
          outside = edge(mouth, up + high + splay, front);
        for (const [i, normal] of [
          [0, [1, 0, 1]],
          [1, [0, -1, 1]],
          [2, [-1, 0, 1]],
          [3, [0, 1, 0]],
        ]) {
          const next = (i + 1) % 4,
            unit = normal.map(value => value / Math.hypot(...normal));
          four(
            ...[inside[i], inside[next], outside[next], outside[i]].map(([x, y, z]) => [
              x,
              i === 3 ? Math.max(y, 0.02) : y,
              z,
              ...unit,
              i === 1 ? 0.66 : 0.87,
            ]),
          );
        }
      }
      for (const way of [-1, 1]) {
        const [x, head] = [way * side, way * sideAt(top)],
          edge = [
            [x, 0, way > 0 ? front : wallAt(x), way, 0, 0, 0.85],
            [x, 0, way > 0 ? wallAt(x) : front, way, 0, 0, 0.85],
            [head, top, way > 0 ? wallAt(head) : front, way, 0, 0, 0.95],
            [head, top, way > 0 ? front : wallAt(head), way, 0, 0, 0.95],
          ];
        four(...edge);
      }
      const upper = sideAt(top);
      four(
        [-upper, top, front, 0, 1, 0, 1],
        [upper, top, front, 0, 1, 0, 1],
        [upper, top, wallAt(upper), 0, 1, 0, 1],
        [-upper, top, wallAt(-upper), 0, 1, 0, 1],
      );
      writeShared(builder, corners, triangles, C(color));
    });
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        floor = Math.max(up, 0.02), // over the carpet that lies before it, stripes and all
        backOf = s => lip - Math.sqrt(Math.max(0, 1 - s * s)) * hollow,
        cells = tiers ? Math.min(64, Math.max(flatHead ? 12 : 4, Math.round((Math.PI * half * tiers) / crown / 2) * 2)) : 0,
        walls = tiers ? Array.from({ length: cells + 1 }, (_, i) => -Math.cos((i / cells) * Math.PI)) : across;
      for (const s of walls) {
        const [x, z] = [s * half, backOf(s)],
          head = tiers ? spring : headOf(s) - splay,
          long = Math.hypot(s, 1);
        // its wall, then its head from the wall out to the arch
        corners.push(
          [x, up, z, -s / long, 0, 1 / long, 0.72],
          [x, head, z, -s / long, -0.2, 1 / long, 0.86],
          [x, head, z, 0, -1, 0, 0.55],
          [x, head, lip, 0, -1, 0, 0.7],
          [x, floor, z, 0, 1, 0, 0.7],
          [x, floor, lip, 0, 1, 0, 0.95],
        );
      }
      for (let i = 0; i < walls.length - 1; i++) {
        const [a, b] = [i * 6, i * 6 + 6];
        if (!tiers) triangles.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
        triangles.push(a, b, b + 1, a, b + 1, a + 1, a + 5, b + 5, b + 4, a + 5, b + 4, a + 4);
      }
      if (tiers)
        cellsOfHead({ half, hollow, front: lip, spring, breadths, depths, heights, cells }, (one, two, three, tone) => {
          const [u, v] = [two, three].map(corner => corner.map((value, axis) => value - one[axis])),
            normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            size = Math.hypot(...normal);
          if (size < 1e-9) return;
          const first = corners.length;
          for (const corner of [one, two, three]) corners.push([...corner, ...normal.map(value => value / size), tone]);
          triangles.push(first, first + 1, first + 2);
        });
      writeShared(builder, corners, triangles, C(inner));
    });
    if (trim)
      within(into, 'polished', own, builder => {
        const over = front + 0.004,
          away = mouth + trim / 2,
          line = [[-away, up], ...(arch === 'flat' ? [-1, 1] : across).map(s => [s * away, headOf(s) + trim / 2]), [away, up]],
          y = top - trim,
          [x, head] = [side - trim, sideAt(y) - trim];
        paintedLine(builder, line, { wide: trim, over }, C(band));
        paintedLine(
          builder,
          [
            [-x, 0],
            [-head, y],
            [head, y],
            [x, 0],
          ],
          { wide: trim * 0.7, over },
          C(band),
        );
      });
    return {
      floor: standAt(own, [0, up, lip - hollow * 0.45], wide * 0.7, hollow, { high }),
      face: standAt(own, [0, top - (margin - splay) / 2, front], sideAt(top) * 2, undefined, { high: margin - splay }),
    };
  },
);

/** Steps that go up to a place to speak from, between two solid sides with a rail, the climb towards -z; with a gate, a roof over the place and carved sides, if told. Joints: `stand`, the place above; `foot`. */
export const speakingSteps = definePart(
  'speakingSteps',
  {
    steps: [7, 1, 40],
    wide: [0.8, 0.3, 4, 'm'],
    rise: [0.2, 0.08, 0.4, 'm'],
    going: [0.27, 0.12, 0.8, 'm'],
    stand: [0.75, 0.2, 4, 'm'], // the depth of the place above
    rail: [0.75, 0, 1.6, 'm'], // the height of its sides over the steps
    back: [1.5, 0, 5, 'm'], // the panel behind whoever speaks, over the place; 0 for none
    canopy: [0, 0, 6, 'm'], // the height of a roof over the place, on four posts; 0 for none
    cap: ['dome'], // what stands on that roof: 'cone', or 'none'
    capColor: [null], // the cap and its finial, otherwise the same wood as the steps
    gate: [0, 0, 5, 'm'], // the height of a frame one goes in through at the foot; 0 for none
    figure: [null], // the color of a border and a star of lines on each side; null for plain sides
    ...WOODEN,
    wood: [0x9a6d3e],
  },
  (into, own) => {
    const { steps, wide, rise, going, stand, rail, back, canopy, cap, gate, figure, wood, detail } = own,
      high = steps * rise,
      long = (steps - 1) * going,
      front = (long + stand) / 2;
    within(into, 'wood', own, builder => {
      const { board, chance } = joinersBench(builder, own, wood);
      for (let i = 0; i < steps; i++) {
        const last = i === steps - 1,
          [near, far] = [front - i * going, last ? front - long - stand : front - (i + 1) * going];
        board(
          [-wide / 2, (i + 1) * rise - 0.015, (near + far) / 2 + 0.01],
          [wide / 2, (i + 1) * rise - 0.015, (near + far) / 2 + 0.01],
          near - far + 0.02,
          0.03,
        );
        board([-wide / 2, (i + 0.5) * rise - 0.015, near - 0.012], [wide / 2, (i + 0.5) * rise - 0.015, near - 0.012], rise - 0.03, 0.02, {
          across: [0, 1, 0],
          tone: 0.82,
        });
      }
      // each side is boards on end, their heads cut to the slope
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 + 0.02),
          full = long + stand,
          count = detail ? Math.max(3, Math.ceil(steps / 3)) : Math.max(4, Math.round(full / 0.14)),
          headAt = z => Math.min(high, rise + ((front - z) / going) * rise) + rail;
        for (let i = 0; i < count; i++) {
          const z = front - ((i + 0.5) * full) / count;
          board([x, 0, z], [x, headAt(z + full / count / 2) - 0.02, z], full / count - 0.002, 0.03, {
            across: [0, 0, 1],
            tone: 0.95 + 0.1 * chance(),
          });
        }
        const turnAt = front - long;
        board([x, headAt(front), front + 0.01], [x, high + rail, turnAt], 0.065, 0.05, {});
        board([x, high + rail, turnAt], [x, high + rail, front - full], 0.065, 0.05, {});
        board([x, 0, front + 0.02], [x, headAt(front) + 0.08, front + 0.02], 0.075, 0.075);
      }
      const z = front - long - stand - 0.015;
      board([0, 0, z], [0, high + Math.max(rail, back), z], wide + 0.08, 0.03);
      if (back && !canopy) board([-wide / 2 - 0.09, high + back, z + 0.03], [wide / 2 + 0.09, high + back, z + 0.03], 0.14, 0.05, {});
      const half = wide / 2 + 0.02,
        // a frame between two posts, its head cut to a low point
        archway = (low, tall, at) => {
          for (const x of [-half, half]) board([x, low, at], [x, low + tall, at], 0.075, 0.075);
          for (const side of [-1, 1])
            board([side * half, low + tall - 0.2, at], [0, low + tall - 0.07, at], 0.09, 0.035, { across: [0, 1, 0] });
          board([-half - 0.05, low + tall, at], [half + 0.05, low + tall, at], 0.07, 0.11, { across: [0, 1, 0] });
        };
      if (gate) {
        archway(0, gate, front + 0.02);
        board([-half * 0.6, gate + 0.1, front + 0.02], [half * 0.6, gate + 0.1, front + 0.02], 0.13, 0.05, { across: [0, 1, 0] });
      }
      if (canopy) {
        const [near, far] = [front - long - 0.03, z + 0.05],
          [middle, y] = [(near + far) / 2, high + canopy + 0.04],
          reach = Math.min(half, (near - far) / 2);
        for (const at of [near, far]) archway(high, canopy, at);
        board([-half - 0.1, y, middle], [half + 0.1, y, middle], near - far + 0.2, 0.06);
        const drum = 0.16,
          tall = reach * (cap === 'cone' ? 2.6 : 1.15),
          swell = cap === 'cone' ? s => 1 - s : s => Math.sqrt(1 - s * s),
          rounds = detail ? 4 : 8;
        if (cap !== 'none')
          turned(
            builder,
            [
              ...[[0.96, 0], [0.96, drum], [1.04, drum], [1.04, drum + 0.03]].map(([r, up]) => [r * reach, up]), // prettier-ignore
              ...Array.from({ length: rounds }, (_, i) => [reach * swell(i / rounds), drum + 0.03 + (tall * i) / rounds]),
              [0.022, drum + 0.03 + tall],
              [0.05, drum + 0.1 + tall],
              [0, drum + 0.2 + tall],
            ],
            { sides: Math.max(detail ? 8 : 16, sidesFor(reach, detail)), at: [0, y + 0.03, middle] },
            C(own.capColor ?? wood),
          );
      }
    });
    if (figure !== null)
      within(into, 'wood', own, builder => {
        const panel = Math.min(high, long + stand) - 0.16, // under the place one stands on, and as far before it
          reach = Math.min(panel, stand + long * 0.3) / 2;
        for (const side of [-1, 1])
          within(builder, 'wood', { at: standing(side * (wide / 2 + 0.035), 0, 0, (side * Math.PI) / 2) }, () => {
            // seen from outside, left to right is towards the climb on one side and away from it on the other
            const flat = z => -side * z,
              shape = { closed: true, over: 0.008, solid: !detail },
              [foot, end] = [front - 0.1, front - long - stand + 0.08],
              slope = [[foot, 0.08], [foot, rise + rail - 0.1], [front - long, high + rail - 0.1], [end, high + rail - 0.1], [end, 0.08]], // prettier-ignore
              middle = [flat(end + reach + 0.06), 0.14 + reach],
              tips = Array.from({ length: 8 }, (_, i) => [
                middle[0] + Math.sin((i * Math.PI) / 4) * reach,
                middle[1] + Math.cos((i * Math.PI) / 4) * reach,
              ]);
            paintedLine(builder, slope.map(([z, y]) => [flat(z), y]), { ...shape, wide: 0.025 }, C(figure)); // prettier-ignore
            for (const skip of [2, 3])
              for (let i = 0; i < 8; i++)
                paintedLine(builder, [tips[i], tips[(i + skip) % 8]], { ...shape, closed: false, wide: 0.016 }, C(figure));
          });
      });
    return { stand: standAt(own, [0, high, front - long - stand / 2], wide, stand), foot: standAt(own, [0, 0, front + 0.3], wide) };
  },
);
