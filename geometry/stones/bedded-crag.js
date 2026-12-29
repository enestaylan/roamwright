/**
 * The skin of a crag of bedded rock, as weather leaves it: beds of very uneven thickness, hard ones standing out over soft ones; joints that
 * run up through several beds and part it into buttresses, some of them fallen back to a ledge; blocks between lesser joints, a few of them
 * gone; every edge worn round, and the light lost in what stands open. One surface, so nothing is built that nobody sees. Pure arithmetic,
 * worker-safe.
 *
 * ```js
 * const { corners, triangles, ledges } = beddedCrag({
 *   ...{ wide: 9, deep: 6, high: 5, sunk: 0.5, step: 0.02, dip: 0, undercut: 0.1, seed: 5 },
 *   ...{ beds: 7, uneven: 0.7, banded: 0.1 }, // how many, and how unlike one another
 * });
 * ```
 *
 * @level matter
 * @need a crag whose hard layers stand out over the soft ones
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const ROUND_CORNERS = 2.6, // the outline's power: 2 an ellipse, more the squarer
  COLUMNS = [140, 72, 34], // places round it: near, in the middle, far
  FINEST = [0.24, 0.5, 1], // metres between them at the least
  CREASE = Math.cos(0.75), // an edge sharper than this stays an edge to the light
  BLOCK_LONG = [1.1, 3.4], // a block's length beside its bed's thickness
  WORN = 0.2, // how far in from its edge a block is worn round, a share of its bed's thickness
  CAP = [0.8, 0.5, 0.22, 0]; // the rings that close its top, shares of the way out

// Swells and hollows of no one size, by place: a handful of waves that never fall together.
function roughness(chance) {
  const waves = Array.from({ length: 7 }, (_, i) => {
    const often = 0.5 * 1.7 ** i;
    return [(chance() * 2 - 1) * often, (chance() * 2 - 1) * often, (chance() * 2 - 1) * often, chance() * TAU, 1 / (1 + i * 0.7)];
  });
  return (x, y, z) => waves.reduce((sum, [ax, ay, az, turn, size]) => sum + Math.sin(ax * x + ay * y + az * z + turn) * size, 0) / 3.4;
}

// How thick each bed is, a share of the whole: a few massive ones among thin ones.
function thicknesses(chance, beds, uneven) {
  const drawn = Array.from({ length: beds }, () => Math.exp((chance() + chance() - 1) * 2.4 * uneven)),
    whole = drawn.reduce((sum, one) => sum + one, 0);
  return drawn.map(one => one / whole);
}

// The outline on the ground: a round-cornered plan with bays and noses, its places evenly apart.
function outlineOf(chance, halfWide, halfDeep, columns) {
  const swell = [2, 3, 5].map((often, i) => [often, chance() * TAU, 0.05 / (1 + i * 0.5)]),
    at = a => {
      const [c, s] = [Math.cos(a), Math.sin(a)],
        reach =
          (Math.abs(c) ** ROUND_CORNERS + Math.abs(s) ** ROUND_CORNERS) ** (-1 / ROUND_CORNERS) *
          (0.93 + swell.reduce((sum, [often, turn, size]) => sum + Math.sin(a * often + turn) * size, 0));
      return [c * reach * halfWide, s * reach * halfDeep];
    },
    fine = Array.from({ length: columns * 6 + 1 }, (_, i) => at((i / (columns * 6)) * TAU)),
    run = [0];
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const round = run[run.length - 1];
  return {
    round,
    /** The place `s` metres round it. */
    place(s) {
      const along = ((s % round) + round) % round;
      let i = Math.min(fine.length - 2, Math.floor((along / round) * (fine.length - 1)));
      while (i > 0 && run[i] > along) i--;
      while (i < fine.length - 2 && run[i + 1] < along) i++;
      const t = (along - run[i]) / (run[i + 1] - run[i] || 1);
      return [lerp(fine[i][0], fine[i + 1][0], t), lerp(fine[i][1], fine[i + 1][1], t)];
    },
  };
}

// Where the great joints part it into buttresses, each with how far it stands out, and from which bed up it has fallen back.
function buttressesOf(chance, { round, place }, { high, beds, halfWide, room }) {
  const count = clamp(Math.round(round / (high * 0.75 + 1.2)), 5, 22),
    widths = Array.from({ length: count }, () => 0.5 + chance()),
    whole = widths.reduce((sum, one) => sum + one, 0);
  let from = chance() * round;
  return widths.map(width => {
    const long = (width / whole) * round,
      [x] = place(from + long / 2),
      towardsEnd = Math.abs(x) / halfWide,
      fallen = chance() ** 1.4 * lerp(0.35, 0.95, towardsEnd),
      one = {
        from,
        long,
        out: (chance() - 0.55) * 0.24 * room,
        whole: Math.max(1, beds - Math.floor(fallen * beds)), // so many of its beds stand
        back: lerp(0.12, 0.34, chance()) * room,
        tilt: (chance() - 0.5) * 0.16 * room, // one side of it stands out further than the other
      };
    from += long;
    return one;
  });
}

// The joints of one bed, in order round it, each block between two of them with how it stands.
function blocksOf(chance, buttresses, thick, least) {
  return buttresses.flatMap(buttress => {
    const blocks = [];
    let at = 0;
    while (at < buttress.long - 1e-6) {
      let long = Math.max(least, thick * lerp(...BLOCK_LONG, chance() ** 1.3));
      if (buttress.long - at - long < least) long = buttress.long - at;
      const lost = chance();
      blocks.push({
        from: buttress.from + at,
        long,
        out: (chance() - 0.5) * 0.24 * thick - (lost < 0.09 ? lerp(0.35, 0.8, chance()) * thick : 0),
        turned: (chance() - 0.5) * 0.3 * thick, // one end of it stands out further than the other
        open: chance() ** 2, // how wide the joint before it has opened: many are hardly seen
        tone: 0.9 + 0.17 * chance(),
        great: at === 0, // a joint that runs through every bed
        buttress,
      });
      at += long;
    }
    return blocks;
  });
}

/**
 * Lays the skin of a crag, its foot's middle at the origin, its long side along x.
 *
 * @param {object} shape
 * @param {number} shape.wide Metres; `deep` and `high` likewise.
 * @param {number} shape.deep
 * @param {number} shape.high
 * @param {number} shape.sunk How far it goes on under the ground.
 * @param {number} shape.beds How many beds.
 * @param {number} shape.uneven How unlike one another they are in thickness, 0 to 1.
 * @param {number} shape.banded And in brightness.
 * @param {number} shape.step How far each stands back from the one under it, a share of its breadth.
 * @param {number} shape.dip How steeply they lie, metres for a metre along x.
 * @param {number} shape.undercut How far soft beds have worn back under hard ones, 0 to 1.
 * @param {number} shape.seed
 * @param {number} [shape.detail=0] 0 near, 1 in the middle, 2 far.
 * @returns {{ corners: number[][], triangles: number[], ledges: { x: number, y: number, z: number, out: number[] }[] }} Its corners
 *   `[x, y, z, nx, ny, nz, brightness]` and triangles, as `writeShared` takes them; `ledges` where a stone may lie, looking out along `out`.
 */
export function beddedCrag({ wide, deep, high, sunk, beds, uneven, banded, step, dip, undercut, seed, detail = 0 }) {
  const chance = mulberry32(seed),
    [halfWide, halfDeep] = [wide / 2, deep / 2],
    room = Math.min(halfWide, halfDeep),
    rough = roughness(chance),
    around = Math.PI * (halfWide + halfDeep),
    columns = Math.max(16, Math.min(COLUMNS[detail], Math.round(around / FINEST[detail]))),
    outline = outlineOf(chance, halfWide, halfDeep, columns),
    cell = outline.round / columns,
    buttresses = buttressesOf(chance, outline, { high, beds, halfWide, room }),
    thick = thicknesses(chance, beds, uneven),
    spine = Math.max(0, halfWide - halfDeep) * 0.8, // its middle is a line where it is longer than deep
    fine = detail ? 0 : Math.min(0.09, 0.2 * cell), // what frost has picked off, corner by corner
    uneasy = Math.min(0.35, 0.035 * high), // its beds were not laid down quite level
    rows = [], // each: columns of [x, y, z, brightness, scale of the way out]
    ledges = [];
  let low = 0,
    hard = 0;
  // A place on the skin: `way` round the outline, `back` metres in from it.
  const lay = (s, y, back, tone) => {
    const [x, z] = outline.place(s),
      mid = clamp(x, -spine, spine),
      far = Math.hypot(x - mid, z) || 1,
      kept = clamp(1 - back / far, 0.3, 1.25),
      [px, pz] = [mid + (x - mid) * kept, z * kept],
      stray = rough(px, y * 1.6, pz) * Math.min(0.3, 0.06 * room) + (chance() - 0.5) * fine,
      out = 1 + stray / far;
    return [mid + (px - mid) * out, y + (y > 0 ? rough(px * 0.35, 9, pz * 0.35) * uneasy : 0), pz * out, tone];
  };
  thick.forEach((share, bed) => {
    const tall = share * high,
      top = bed === beds - 1 ? high : low + tall,
      foot = bed ? low : -sunk,
      soft = tall < (high / beds) * 0.8 && hard > 0 && chance() < undercut;
    hard = soft ? 0 : 1;
    const own =
        (chance() - 0.5) * 0.3 * tall - (soft ? lerp(0.25, 0.6, chance()) * Math.max(tall, 0.05 * room) : 0) - step * wide * 0.5 * bed,
      shade = 1 - banded * chance(),
      blocks = blocksOf(chance, buttresses, tall, cell * (detail ? 1.6 : 3.6)),
      worn = Math.min(WORN * tall, 0.35),
      open = Math.min(0.12 + 0.16 * tall, 0.5), // how deep its joints have opened
      seamed = 0.15 + 0.85 * chance(), // and its seam with the bed under it
      // where each column stands in this bed: drawn to the joints, so that every joint has a corner of its own
      ways = Array.from({ length: columns }, (_, c) => ({ s: c * cell, edge: 0 }));
    blocks.forEach(block => {
      const c = Math.round(block.from / cell),
        near = k => ways[(((c + k) % columns) + columns) % columns];
      if (near(0).edge || (!detail && (near(1).edge || near(-1).edge))) return; // no room for two
      Object.assign(near(0), { s: block.from, edge: 2, open: block.great ? 1.5 : block.open });
      if (detail) return;
      Object.assign(near(-1), { s: block.from - Math.max(worn, 0.08), edge: 1 });
      Object.assign(near(1), { s: block.from + Math.max(worn, 0.08), edge: 1 });
    });
    const blockAt = s => {
        const way = ((((s - blocks[0].from) % outline.round) + outline.round) % outline.round) + blocks[0].from;
        return blocks.findLast(({ from }) => from <= way + 1e-9) ?? blocks[0];
      },
      // how far out a block's face stands there
      standsAt = (block, s) => {
        const { buttress } = block,
          along = from => (((s - from) % outline.round) + outline.round) % outline.round;
        return (
          buttress.out +
          buttress.tilt * (along(buttress.from) / buttress.long - 0.5) * 2 +
          block.out +
          block.turned * (along(block.from) / block.long - 0.5) -
          (bed >= buttress.whole ? buttress.back : 0)
        );
      },
      heights = detail
        ? [
            [foot, 0.4],
            [top, 0.6],
          ]
        : [
            [foot, 1],
            [Math.max(foot, low) + worn, 0],
            ...(top - low > cell * 2.2 ? [[lerp(low, top, 0.38 + 0.24 * chance()), -0.35]] : []),
            [top - worn, 0],
            [top - worn * 0.12, 0.75],
          ];
    for (const [y, seam] of heights) {
      const lying = seam > 0 && y > foot ? 1.05 : 1; // its upper edge is pale with dust
      rows.push(
        ways.map(({ s, edge, open: opened }) => {
          const block = blockAt(s + 1e-6),
            stands = standsAt(block, s) + own;
          if (edge === 2) {
            // the joint itself lies behind both its blocks
            const behind = Math.min(stands, standsAt(blockAt(s - 0.01), s - 0.01) + own);
            return lay(s, y, open * opened - behind, shade * lerp(0.95, 0.5, Math.min(1, opened)));
          }
          const rounded = seam > 0 ? worn * 0.55 * seam * seamed + (y === foot && bed ? open * 0.5 * seamed : 0) : 0;
          return lay(s, y, rounded - stands, shade * block.tone * (seam === 1 && bed ? lerp(0.95, 0.62, seamed) : lying));
        }),
      );
    }
    if (!detail)
      for (const buttress of buttresses)
        if (bed === buttress.whole - 1 && bed < beds - 1) {
          const [x, z] = outline.place(buttress.from + buttress.long * lerp(0.3, 0.7, chance())),
            in_ = clamp(1 - (buttress.back * 0.5) / (Math.hypot(x - clamp(x, -spine, spine), z) || 1), 0.3, 1);
          ledges.push({ x: x * in_, y: top, z: z * in_, room: buttress.back, out: [x, z] });
        }
    low = top;
  });
  // the top: broken down in steps, and closed along its spine
  const rim = rows[rows.length - 1],
    last = thick[beds - 1] * high;
  for (const share of detail > 1 ? [0.5, 0] : CAP)
    rows.push(
      rim.map(([x, , z]) => {
        const mid = clamp(x, -spine, spine),
          [px, pz] = [lerp(mid, x, share), z * share],
          broken = share ? Math.round((rough(px * 0.8, 3, pz * 0.8) + 0.4) * 2.5) / 2.5 : 0;
        return [px, high + clamp(broken * 0.32, -0.4, 0.4) * Math.min(last, 1.2), pz, 1.04 + 0.05 * broken];
      }),
    );
  return {
    ...skin(rows, columns, { dip, first: thick[0] * high }),
    ledges: ledges.map(ledge => ({ ...ledge, y: ledge.y + dip * ledge.x })),
  };
}

// The rows joined into triangles and lit: smooth over what is worn, broken at an edge.
function skin(rows, columns, { dip, first }) {
  const places = rows.flat().map(([x, y, z, tone]) => [x, y + dip * x * sstep(0, first, y), z, tone]),
    triangles = [],
    facing = [];
  for (let r = 0; r < rows.length - 1; r++)
    for (let c = 0; c < columns; c++) {
      const [near, next] = [r * columns + c, r * columns + ((c + 1) % columns)],
        [over, beyond] = [near + columns, next + columns],
        slant = places[near][1] + places[beyond][1] > places[next][1] + places[over][1] !== (c + r) % 2 > 0;
      for (const corners of slant
        ? [
            [near, over, next],
            [next, over, beyond],
          ]
        : [
            [near, over, beyond],
            [near, beyond, next],
          ]) {
        const n = facingOf(...corners.map(corner => places[corner]));
        if (n[3] < 1e-9) continue;
        triangles.push(corners);
        facing.push(n);
      }
    }
  const round = places.map(() => []);
  triangles.forEach((corners, t) => corners.forEach(corner => round[corner].push(t)));
  const made = [],
    known = new Map(),
    index = triangles.flatMap((corners, t) =>
      corners.map(corner => {
        const own = facing[t],
          n = [0, 0, 0];
        for (const other of round[corner]) {
          const f = facing[other];
          if (f[0] * own[0] + f[1] * own[1] + f[2] * own[2] > CREASE) for (let k = 0; k < 3; k++) n[k] += f[k] * f[3];
        }
        const long = Math.hypot(...n),
          key = `${corner} ${n.map(value => Math.round((value / long) * 50)).join(' ')}`;
        if (!known.has(key)) {
          known.set(key, made.length);
          const [x, y, z, tone] = places[corner];
          made.push([x, y, z, n[0] / long, n[1] / long, n[2] / long, tone]);
        }
        return known.get(key);
      }),
    );
  return { corners: made, triangles: index };
}

// Which way a triangle faces, and twice its area.
function facingOf(a, b, c) {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
    area = Math.hypot(...n);
  return [n[0] / area, n[1] / area, n[2] / area, area];
}
