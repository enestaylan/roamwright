/**
 * Ground laid out in areas, as in a park, a square or a campus: paving, lawns, roads and beds, each cut exactly along its edge, some lower or
 * higher than what is beside them, with kerbs and walls where two meet, flights of steps between two levels, and holes where houses stand.
 * One call tells how high it is anywhere, what it is made of, and gives it square by square as faces of the town's material. Worker-safe.
 *
 * ```js
 * const ground = layGround({
 *   heightAt: (x, z) => x * 0.03,
 *   rect: { x0: -60, z0: -60, x1: 60, z1: 60 },
 *   areas: [
 *     { points: [[-20, -20], [20, -20], [20, 20], [-20, 20]], surface: 'setts', colour: 0x9a948a, edge: { width: 0.3, rise: 0.02 } },
 *     { line: [[20, 0], [60, 4]], width: 6, surface: 'asphalt', colour: 0x55555a, rise: -0.12, group: 'road', edge: { width: 0.15 } },
 *     { line: [[20, 4], [60, 8]], width: 2, surface: 'flags', colour: 0xaba79d, edge: { side: 'right', width: 0.12, rise: 0.09 } },
 *   ],
 *   flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 6, y0: 0, y1: -0.9 }],
 * });
 * ground.heightAt(0, 0);
 * for (const tile of ground.tiles()) scene.add(cityMesh(tile.faces, material));
 * ```
 *
 * @level place
 * @need a square, a park or a campus: paving, lawns, roads, terraces, walls and steps cut exactly along their edges
 * @module
 */
import { cleanOutline, convexParts, cutBy, squaresWithin, wayGround } from '../../math/plane/polygon-cut.js';
import { CityFaces, SURFACE, wallFrame } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';
import { STANDS, beamOutline, beamsAlong, buildBeam, buildStep, joinCoping } from './area-edges.js';
import { CROOKED, groundPieces, joinPieces } from './ground-pieces.js';
import { createFiledParts, inConvex } from './filed-parts.js';
import { createFiledStones } from './filed-stones.js';
import { segmentDistance } from './path-field.js';
import { groundSides } from './ground-sides.js';
import { layLandingRails } from './landing-rails.js';
import { layFlight } from './outdoor-flight.js';
import { layRamp } from './outdoor-ramp.js';

const STONES_KEPT = 4096; // of the edges asked about last: a long pavement lies in many tiles, and each that is built asks for its stones again
const LONG = 24, // metres that one part of an edge goes on at the most
  MOST = 40, // and pieces of its line in it
  NEAR = 8, // metres a side of the squares by which a place finds what passes it
  STONES = 1024, // of one part at the most, by which they are numbered
  BESIDE = 0.01, // metres off a line at which what stands beside it is asked for
  KERB_OVER = 0.005, // metres a kerb stands over what it holds: the edging of a pavement drawn a finger's breadth off its line would else lie in its top
  DROPPED = 0.03; // metres between its two sides under which a kerb is let down, for wheels to cross: there it stands over them ever less, and not at all where they meet

/** What an area may say of itself. */
export const GROUND_FIELDS = Object.freeze({
  'points?': 'outline', // [[x, z], ...]
  'line?': 'line', // or a line, with `width`
  'width?': 'number',
  'holes?': 'outlines',
  surface: Object.keys(SURFACE),
  colour: 'colour',
  'covered?': 'flag', // grass whose colour is that of the `cover` from place to place, in the place of `colour`: green, straw, needles and earth go over into each other without an edge
  'wear?': 'number',
  'seed?': 'number', // what the surface makes of it: lanes on a road; `flags` of seeds 1 to 4 in four sizes, 5 as mixed grey slabs, 6 as paired half-metre squares; `precast` of `plankSeed` as planks of granite; `setts` of 2 in arcs, of 3 as cubes in rows, of 4 to 8 in configurable patterns (`SETT_FANS`)
  'kerbColour?': 'colour', // colour of a separate kerb where it borders this area
  'kerbNose?': 'number', // rounding in metres along that part of the kerb
  'turn?': 'number', // radians its pattern is turned by
  'follows?': 'flag', // or it follows the bends of its line: rows of setts across a street, lanes along a road
  'about?': 'number[]', // or it runs round a place: [x, z], and the metres from it at which its stones have their own breadth
  'y?': 'number', // its own height
  'meet?': 'number[]', // [x0, z0, x1, z1, spread?] from its own y to the land, graded across the strip between the two perpendiculars
  'rise?': 'number', // or how much higher than the land it lies
  'crown?': 'number[]', // a rounded ridge over the surface: [x, z, dx, dz, length, radius, height], unit direction along the crest
  'group?': 'text', // no edge between two of one group
  'edge?': 'edge', // `false` where separate kerbs run along it, or { width, rise, y, surface, colour, wear, seed, nose, side, cap }: the stone along it, its `seed` `KERB_STONES` (city-surface.js) for single stones with open joints, `rise` metres over the higher side or its top at `y`; `nose` metres of its exposed edge rounded off, or a granite `cap` as in area-edges.js within its height; without one, a bare step
});

// Square distance to the nearest point of the crest, for a strip and its two round ends.
function crownHeight(crown, x, z) {
  const u = x - crown[0],
    v = z - crown[1],
    along = Math.max(0, Math.min(crown[4], u * crown[2] + v * crown[3])),
    dx = u - crown[2] * along,
    dz = v - crown[3] * along;
  return crown[6] * Math.max(0, 1 - (dx * dx + dz * dz) / (crown[5] * crown[5]));
}

const keyOf = (i, j) => i * 8192 + j,
  nearOf = v => Math.floor(v / NEAR),
  nearKey = (i, j) => i * 4194304 + j;

/**
 * @typedef {object} GroundHole
 * @property {number[][]} points Its outline.
 * @property {number} y How deep it is dug, metres: where a body would stand in it.
 * @property {boolean} [open=false] Nothing is drawn in it: something stands there that closes it, as a house with its own floor (`groundUnder`). Else it is a pit with
 *   sides and a floor, and nobody sees through the land.
 * @property {string} [surface='gravel'] What its sides and its floor are of, a name of `SURFACE`. @property {number} [colour=0x75614a] sRGB. @property {number} [wear=0.6]
 */

/**
 * A capped edge sharing a corner, width and rise with a capped stair cheek meets its top across the last coping stone.
 * An explicit edge height takes precedence.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The land, metres (`workedHeights`).
 * @param {{ x0: number, z0: number, x1: number, z1: number }} options.rect What is laid.
 * @param {object[]} options.areas Rows of {@link GROUND_FIELDS}; a later one lies over the earlier. On a line, `edge.side` ('left' or 'right' going
 *   from the first point to the last) puts stones on that side alone. The other side has a bare step wherever the levels differ.
 *   With `y: 3, meet: [0, 0, 0, 2]` the area grades from 3 metres at z = 0 to the local land at z = 2, even on a cross slope.
 *   A fifth value gives the run divided by the distance back to where the land is at the slab height. For example, `meet: [2, 0, 5, 0, 1.5]`
 *   rises at a constant grade to a hillside rising from the slab height at x = 0. Use the same ratio on all sides that share a mitre.
 * @param {ReturnType<import('../land/natural-cover.js').createNaturalCover>} [options.cover] How its grass is worn, and where feet have trodden ways through it: the earth shows there. Give
 *   `growGrass` the same, and the blades stand where the ground is green.
 * @param {object} [options.base] What lies where no area does: `surface`, `colour`, `wear`, and `covered` as an area has it. Grass unless given.
 * @param {import('./outdoor-flight.js').OutdoorFlight[]} [options.flights=[]] Steps between two levels; one that says no `y0` or `y1` ends on what is laid there; one that says `isRamp` is a ramp (`layRamp`).
 * @param {GroundHole[]} [options.holes=[]] Where the ground is cut away.
 * @param {{ line: number[][], closed?: boolean, group: string, holds?: object, width?: number, rise?: number, surface?: string, colour?: number, wear?: number, nose?: number }[]} [options.kerbs=[]] Stones along lines that go
 *   round all the areas of one `group` together, which lies to their left (`roadSurface` gives them): unbroken where one area ends and the next begins. Closed ones hold the group: nothing of
 *   it lies beyond them, and within them what no area covers is as `holds` says (a row as of `areas`), or as the first of the group. They lie over all `areas` told before the first of the group, and over all of them where none is of it.
 *   An adjoining area can give its stretch of the kerb a different `kerbColour` (sRGB) and `kerbNose` (metres), leaving its width and height unchanged.
 * @param {number} [options.cell=2] The side of a square of the land, metres.
 * @param {{ x0: number, z0: number, x1: number, z1: number } | ((x: number, z: number) => boolean)} [options.within] What is laid elsewhere, and left out here: a rectangle, or whether a place is; its
 *   sides must fall on the lines of this ground's own squares.
 * @param {number} [options.skirt=0] How far a hem hangs down from its border, metres, and from the seam round what is laid elsewhere, to close it whichever of the two grounds stands higher there.
 * @param {number} [options.tile=48] The side of what is given at once, metres.
 * @returns {{ heightAt: Function, bareAt: Function, surfaceAt: Function, growsAt: Function, edgesAhead: (x: number, z: number) => boolean, areaAt: Function, laidAt: Function, tiles: Function, boxes: Function, buildBox: Function, flights: object[], solids: object[], edgesOf: Function }} `heightAt(x, z)` is where one stands, on a step and
 *   a rim too. `growsAt(x, z, spread = 0)` asks whether a tuft centred on grass clears paving and raised and flush edging by its spread in metres.
 *   `edgesAhead(x, z)` lays one stretch of the edges near a place, which else are laid all together when a height there is first asked for, and says whether there was one left.
 *   `bareAt` skips the rim; `surfaceAt(x, z)` the name of what one stands on; `areaAt(x, z)` its row, or null; `laidAt` includes the base and omits the stones of an edge; `tiles()` goes through `{ x, z, faces }`, and `boxes()` with `buildBox(box)` builds them one by one in any order; `solids` are the
 *   flights' rails, as `createSpaces().addSolids` takes them; `edgesOf(area)` the stones along the edge of one of `areas`, or of one of `kerbs`, as `Beam`s (area-edges.js).
 * @example
 * const edge = { width: 0.3, rise: 0.4, cap: { high: 0.08, out: 0.03 } };
 * layGround({
 *   heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
 *   areas: [{ points: [[1.5, 0], [1.5, -4], [4, -4], [4, 0]], surface: 'grass', edge }],
 *   flights: [{ from: [0, 0], to: [0, 4], y0: 0, y1: 1.2, width: 3, steps: 8, cheeks: edge }],
 * });
 */
export function layGround({
  heightAt: land,
  rect,
  areas,
  cover = null,
  base = { surface: 'grass', colour: 0x7a8052, wear: 0.4 },
  flights = [],
  holes = [],
  kerbs = [],
  cell = 2,
  within = null,
  skirt = 0,
  tile = 48,
}) {
  let filed = 0;
  const side = Math.round(tile / cell) * cell;
  const ordered = () => filed++,
    pieces = createFiledParts(ordered, side), // what lies where
    walls = createFiledParts(ordered, side), // what stands on it: the walls of flights,
    rims = createFiledStones(ordered, side), //   and rims of stone
    beds = createFiledStones(ordered, side), // and where a rim lies in it, and no ground under that
    lines = new Map(); // of each area: the lines of its edge
  const tileX = x => Math.floor((x - rect.x0) / side),
    tileZ = z => Math.floor((z - rect.z0) / side);

  // Each square of the land is two level halves, as it is drawn: two pieces of a square then meet without a gap.
  // Its corners are held in blocks, for one asks for those of a neighbourhood again and again.
  const blocks = new Map();
  let block = null,
    [blockI, blockJ] = [NaN, NaN];
  function node(i, j) {
    const [bi, bj] = [i >> 5, j >> 5];
    if (bi !== blockI || bj !== blockJ) {
      [blockI, blockJ] = [bi, bj];
      const key = bi * 65536 + bj;
      block = blocks.get(key);
      if (!block) blocks.set(key, (block = new Float64Array(1024).fill(NaN)));
    }
    const here = block,
      k = ((i & 31) << 5) | (j & 31);
    if (Number.isNaN(here[k])) here[k] = land(rect.x0 + i * cell, rect.z0 + j * cell);
    return here[k];
  }
  function drawnLand(x, z) {
    const u = (x - rect.x0) / cell,
      v = (z - rect.z0) / cell,
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      [right, far] = [node(i + 1, j), node(i, j + 1)];
    if (a + b <= 1) return node(i, j) * (1 - a - b) + right * a + far * b;
    return node(i + 1, j + 1) * (a + b - 1) + right * (1 - b) + far * (1 - a);
  }
  function areaAt(x, z) {
    if (!held.size) return pieces.at(x, z)?.area ?? null;
    const sheet = sheetAt(x, z),
      since = begins.get(sheet) ?? 0;
    return (
      pieces.at(x, z, ({ area, order }) => order >= since && (!held.has(area.group) || area.group === sheet))?.area ??
      (sheet && held.get(sheet))
    );
  }
  const heightOf = (area, x, z) => {
      if (!area) return drawnLand(x, z);
      let floor = area.stepAt?.(x, z) ?? area.y ?? drawnLand(x, z) + (area.rise ?? 0);
      const span = area.meet;
      if (span) {
        const dx = span[2] - span[0],
          dz = span[3] - span[1],
          share = ((x - span[0]) * dx + (z - span[1]) * dz) / (dx * dx + dz * dz || 1),
          t = Math.max(0, Math.min(1, share)),
          spread = span[4] ?? 0;
        // On a hill the rise to the land itself grows as 1 + spread * t. Cancel that growth for a straight ramp.
        floor += (drawnLand(x, z) - floor) * (spread ? (t * (1 + spread)) / (1 + spread * t) : t);
      }
      return area.crown ? floor + crownHeight(area.crown, x, z) : floor;
    },
    // how high the rim is that stands at a place; NaN where none does
    rimAt = (x, z) => {
      const wall = walls.at(x, z);
      return wall && wall.order > rims.orderAt(x, z) ? wall.topAt(x, z) : rims.topAt(x, z);
    },
    heightAt = (x, z) => {
      layPassing(nearOf(x), nearOf(z));
      let top = rimAt(x, z);
      if (Number.isNaN(top)) top = beds.topAt(x, z);
      return Number.isNaN(top) ? heightOf(areaAt(x, z), x, z) : top;
    },
    isOnStone = (x, z) => {
      layPassing(nearOf(x), nearOf(z));
      return !Number.isNaN(rimAt(x, z)) || beds.orderAt(x, z) >= 0;
    };

  // ── What is laid ──
  const sheets = new Map(), // what kerbs go round, by their group
    held = new Map(), // the groups with kerbs round them, and what each is where no area says it
    begins = new Map(); // and from which piece on something lies over it
  for (const { group, closed = true, holds } of kerbs)
    if (closed && !held.has(group)) held.set(group, { group, ...(holds ?? areas.find(area => area.group === group)) });
  for (const group of held.keys())
    sheets.set(
      group,
      squaresWithin(
        kerbs.filter(kerb => kerb.group === group && kerb.closed !== false).map(({ line }) => line),
        cell,
      ),
    );
  // the group whose kerbs go round a place
  function sheetAt(x, z) {
    for (const [group, { isAt }] of sheets) if (isAt(x, z)) return group;
    return null;
  }
  // and what they hold of the square that begins here
  function* sheetsOver(x, z) {
    for (const [group, { partsAt }] of sheets)
      for (let i = Math.floor(x / cell + 1e-6); i < (x + cell) / cell - 1e-6; i++)
        for (let j = Math.floor(z / cell + 1e-6); j < (z + cell) / cell - 1e-6; j++)
          for (const part of partsAt(i, j)) yield { group, part };
  }
  for (const area of areas) {
    if (held.has(area.group) && !begins.has(area.group)) begins.set(area.group, filed);
    const { parts, sides, lies } = area.points ? { parts: convexParts(area.points) } : wayGround(area.line, area.width),
      cuts = (area.holes ?? []).map(hole => cleanOutline(hole));
    lines.set(area, [
      ...(sides
        ? [
            ...sides.map((line, i) => ({ line, closed: false, side: i ? 'left' : 'right' })),
            // Across its two ends no stone lies, but where it stops over or under what goes on there, a step does: else one sees the sky between them.
            ...sides.map((line, i) => ({ line: [line.at(-1), sides[1 - i][0]], closed: false, isEnd: true })),
          ]
        : [{ line: cleanOutline(area.points), closed: true }]),
      ...cuts.map(hole => ({ line: [...hole].reverse(), closed: true })),
    ]);
    const by = cuts.flatMap(convexParts);
    parts.forEach((part, i) => {
      const row = { area, lies: area.follows && lies ? lies[i] : null };
      for (const left of by.reduce((list, cut) => list.flatMap(each => cutBy(each, cut).outside), [part])) pieces.file(left, row);
    });
  }
  for (const group of held.keys()) if (!begins.has(group)) begins.set(group, filed);
  const stairs = flights.map(flight =>
    (flight.isRamp ? layRamp : layFlight)({
      ...flight,
      y0: flight.y0 ?? heightOf(areaAt(...flight.from), ...flight.from),
      y1: flight.y1 ?? heightOf(areaAt(...flight.to), ...flight.to),
    }),
  );
  const built = [...stairs, ...layLandingRails(stairs)],
    onCheek = stairs.some(flight => flight.walls.length) ? (x, z) => !!walls.at(x, z) : undefined;
  for (const flight of stairs) {
    pieces.file(flight.outline, { area: flight });
    for (const { outline, topAt } of flight.walls)
      walls.file(outline, { topAt: (x, z) => Math.max(topAt(x, z), heightOf(areaAt(x, z), x, z)) });
  }
  for (const { points, y, open = false, surface = 'gravel', colour = 0x75614a, wear = 0.6 } of holes)
    for (const part of convexParts(points)) pieces.file(part, { area: { y, surface, colour, wear, isHole: true, isBare: open } });

  const firstStone = filed; // every stone lies over all of these

  // where a line from place to place crosses the lines of the land's squares and those between their halves, metres along it: there alone its height bends
  function crossings(from, to) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]),
      found = [];
    for (const [ofX, ofZ] of [
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      // prettier-ignore
      const [a, b] = [from, to].map(([x, z]) => x * ofX + z * ofZ),
        first = rect.x0 * ofX + rect.z0 * ofZ;
      if (Math.abs(b - a) < 1e-6) continue;
      for (let k = Math.ceil((Math.min(a, b) - first) / cell); first + k * cell < Math.max(a, b); k++)
        found.push(((first + k * cell - a) / (b - a)) * length);
    }
    return found.sort((a, b) => a - b);
  }

  // ── What stands along the edges ──
  // whether a place is laid finely elsewhere
  const isElsewhere =
    typeof within === 'function' ? within : (x, z) => within && x >= within.x0 && x < within.x1 && z >= within.z0 && z < within.z1;
  // whether it is laid here, or just beside what is
  const isHere = (x, z) =>
    x > rect.x0 - cell &&
    x < rect.x1 + cell &&
    z > rect.z0 - cell &&
    z < rect.z1 + cell &&
    !(within && [-cell, cell].every(off => isElsewhere(x + off, z) && isElsewhere(x, z + off)));
  const kerbed = kerbs.map(({ line, closed = true, group, ...edge }) => {
    const row = { group, edge: { rise: 0, ...edge }, isKerb: true };
    lines.set(row, [{ line, closed }]);
    return row;
  });
  const edged = [...areas.filter(({ edge }) => edge !== false), ...kerbed];
  const groupOf = area => area?.group ?? area;
  // An edge in parts, each laid when one first asks about its place: of a town's kerbs a tile needs a few.
  const parts = new Map(), // by the tiles they lie in, so that who builds one tile lays little of another
    seen = new Set(), // those tiles whose edges are laid
    partsNear = new Map(), // and by small squares, for who asks about one place needs no more than what passes there
    seenNear = new Set(),
    partsOf = new Map();
  const kept = new Set(); // those whose stones are kept, the longest unasked first
  let told = 0,
    keptStones = 0;
  for (const area of edged) {
    const own = [];
    partsOf.set(area, own);
    for (const { line, closed, side, isEnd } of lines.get(area)) {
      const edge = isEnd || (side && area.edge?.side && side !== area.edge.side) ? null : area.edge,
        many = closed ? line.length : line.length - 1,
        spare = (edge?.width ?? 0.15) + 0.1;
      for (let first = 0, end; first < many; first = end) {
        let [x0, z0] = line[first],
          [x1, z1] = line[first];
        for (end = first; end < many && end - first < MOST; end++) {
          const [x, z] = line[(end + 1) % line.length];
          if (end > first && Math.max(x - x0, x1 - x, z - z0, z1 - z) > LONG) break;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          z0 = Math.min(z0, z);
          z1 = Math.max(z1, z);
        }
        const part = { area, edge, line, closed, first, end, order: told++, beams: null, isLaid: false };
        own.push(part);
        for (let i = tileX(x0 - spare); i <= tileX(x1 + spare); i++)
          for (let j = tileZ(z0 - spare); j <= tileZ(z1 + spare); j++) {
            const key = keyOf(i, j),
              list = parts.get(key);
            if (list) list.push(part);
            else parts.set(key, [part]);
          }
        for (let i = nearOf(x0 - spare); i <= nearOf(x1 + spare); i++)
          for (let j = nearOf(z0 - spare); j <= nearOf(z1 + spare); j++) {
            const key = nearKey(i, j),
              list = partsNear.get(key);
            if (list) list.push(part);
            else partsNear.set(key, [part]);
          }
      }
    }
  }
  const heldSide = area => (area.isKerb ? (held.get(area.group) ?? areas.find(({ group }) => group === area.group)) : area);
  function beamsOf(part) {
    if (part.beams) {
      kept.delete(part);
      kept.add(part);
      return part.beams;
    }
    const { area, edge, line, closed, first, end } = part,
      { width = 0.15, rise = 0, y } = edge ?? { width: 0 };
    part.beams = beamsAlong({
      ...{ line, closed, width, first, end },
      // A stair cheek stands outside its treads, so the step check alone misses it.
      blocked: area.isKerb ? onCheek : undefined,
      beyond(x, z, inX, inZ) {
        if (area.isKerb && !isHere(x, z)) return null;
        const there = areaAt(x, z),
          inner = areaAt(inX, inZ);
        if (area.isKerb)
          return !inner || groupOf(inner) !== area.group || there?.isHole || there?.stepAt || (there && groupOf(there) === area.group)
            ? null
            : (there ?? base);
        if (inner !== area || there?.isHole || there?.stepAt) return null;
        const isOne = there && groupOf(there) === groupOf(area) && Math.abs(heightOf(there, x, z) - heightOf(area, x, z)) < STANDS;
        return isOne ? null : (there ?? base);
      },
      levels(there, x, z, inX, inZ) {
        const own = heldSide(area),
          inner = heightOf(own, x, z),
          outer = heightOf(there === base ? null : there, x, z),
          // a kerb on a bank stands no lower than what it holds
          behind = area.isKerb ? heightOf(own, inX, inZ) : inner,
          over = area.isKerb ? KERB_OVER * Math.min(1, Math.abs(inner - outer) / DROPPED) : 0;
        return [Math.min(inner, outer), y ?? Math.max(inner, outer, behind) + rise + over];
      },
      bends: crossings,
    });
    if (edge?.cap && y === undefined) joinCoping(part.beams, line, edge, stairs, flights);
    kept.add(part);
    keptStones += part.beams.length;
    for (const old of kept) {
      if (keptStones <= STONES_KEPT || old === part) break;
      kept.delete(old);
      keptStones -= old.beams.length;
      old.beams = null;
    }
    return part.beams;
  }
  function layEdges(i, j) {
    const key = keyOf(i, j);
    if (seen.has(key)) return;
    seen.add(key);
    for (const part of parts.get(key) ?? []) if (!part.isLaid) layStones(part);
  }
  // the edges that pass by a place, not those of its whole tile
  let nearNow = NaN;
  function layPassing(i, j) {
    const key = nearKey(i, j);
    if (key === nearNow) return;
    nearNow = key;
    if (seenNear.has(key)) return;
    seenNear.add(key);
    for (const part of partsNear.get(key) ?? []) if (!part.isLaid) layStones(part);
  }
  /** Lays one stretch of the edges near a place that nobody has asked about yet; false when all of them lie. */
  function edgesAhead(x, z) {
    const key = keyOf(tileX(x), tileZ(z)),
      part = seen.has(key) ? null : parts.get(key)?.find(({ isLaid }) => !isLaid);
    if (part) layStones(part);
    else seen.add(key);
    return !!part;
  }
  function layStones(part) {
    part.isLaid = true;
    const { edge } = part,
      beams = beamsOf(part);
    if (!edge) return;
    const stands = edge.y !== undefined || edge.rise > STANDS;
    beams.forEach((beam, i) => {
      const { frame, length } = wallFrame(beam.from, beam.to, 0),
        // the same stone lies on top, whichever part somebody asked about first
        order = firstStone + part.order * STONES + Math.min(i, STONES - 1);
      (stands ? rims : beds).file({ corners: beamOutline(beam), along: [frame.ax, frame.az], length, top: beam.top, order });
    });
  }
  const closest = [0, 0],
    grassAt = (x, z) => (areaAt(x, z)?.surface ?? base.surface) === 'grass';
  // A tuft rooted in grass may still straddle an edge. Stones have their own footprints. For the ground itself ask
  // what shows just across the nearest edge, since a lawn can lie over older paving, or stop to let it show through.
  const meetsHardGround = (index, x, z, spread) =>
    index.some(x - spread, z - spread, x + spread, z + spread, ({ part, area }) => {
      if (index !== pieces && inConvex(part, x, z)) return true;
      for (let a = 0, b = part.length - 1; a < part.length; b = a++) {
        if (segmentDistance(x, z, part[a], part[b], closest) > spread) continue;
        if (index !== pieces) return true;
        const [u, v] = closest;
        if (!grassAt(u, v)) return true;
        if (area.surface !== 'grass') continue;
        // Outward from the lawn even if the centre lies exactly on its boundary.
        const dx = part[a][0] - part[b][0],
          dz = part[a][1] - part[b][1],
          step = 0.001 / (Math.hypot(dx, dz) || 1);
        if (!grassAt(u - dz * step, v + dx * step)) return true;
      }
      return false;
    });
  function growsAt(x, z, spread = 0) {
    if (!grassAt(x, z) || (spread > 0 && meetsHardGround(pieces, x, z, spread))) return false;
    const endX = nearOf(x + spread),
      endZ = nearOf(z + spread);
    for (let i = nearOf(x - spread); i <= endX; i++) for (let j = nearOf(z - spread); j <= endZ; j++) layPassing(i, j);
    return !meetsHardGround(beds, x, z, spread) && !meetsHardGround(rims, x, z, spread) && !meetsHardGround(walls, x, z, spread);
  }
  // Whether the wall beside a flight of steps, or a rim, stands before a bare step along all of it, at least as high: its face is then the one that is seen, and the
  // step's would lie in the same plane.
  function isBehindWall({ from, to, length }, high) {
    const [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    return [0.05, 0.5, 0.95].every(share =>
      [-BESIDE, BESIDE].some(out => {
        const [x, z] = [from[0] + ax * length * share + az * out, from[1] + az * length * share - ax * out];
        return rimAt(x, z) > high - STANDS;
      }),
    );
  }
  function buildEdges(faces, box) {
    const own = new Set();
    for (let i = tileX(box.x0); i <= tileX(box.x1 - 1e-6); i++)
      for (let j = tileZ(box.z0); j <= tileZ(box.z1 - 1e-6); j++) {
        layEdges(i, j);
        for (const part of parts.get(keyOf(i, j)) ?? []) own.add(part);
      }
    for (const part of [...own].sort((a, b) => a.order - b.order)) {
      const { area, edge } = part;
      for (const beam of beamsOf(part)) {
        const x = (beam.from[0] + beam.to[0]) / 2,
          z = (beam.from[1] + beam.to[1]) / 2;
        if (x < box.x0 || x >= box.x1 || z < box.z0 || z >= box.z1 || isElsewhere(x, z)) continue;
        if (edge) {
          const { surface = 'granite', wear = 0.5 } = edge,
            beside = area.isKerb ? beam.there : null,
            nose = beside?.kerbNose ?? edge.nose ?? 0,
            colour = beside?.kerbColour ?? edge.colour ?? 0x8f8c86;
          faces.use(SURFACE[surface], paint(faces, colour), wear, (edge.seed ?? area.seed ?? 0) & 255);
          // The edge belongs to the area, which may be either the high walk or the sunken road beside it.
          const inside = nose > 0 && heightOf(heldSide(area), x, z) < heightOf(beam.there === base ? null : beam.there, x, z);
          buildBeam(faces, beam, nose, inside, edge.cap);
          continue;
        }
        const inner = heightOf(area, x, z),
          outer = heightOf(beam.there === base ? null : beam.there, x, z);
        if (Math.abs(inner - outer) < STANDS || isBehindWall(beam, Math.max(inner, outer))) continue;
        const higher = inner > outer ? area : beam.there;
        faces.use(SURFACE[higher.surface], paint(faces, higher.colour), higher.wear ?? 0.4, higher.seed ?? 0);
        buildStep(faces, beam, inner < outer);
      }
    }
  }

  // ── The land, square by square ──
  const drawPieces = groundPieces({ base, cell, cover, drawnLand, heightOf });
  function laySquare(faces, x, z) {
    const [near, far, right, back] = [[x, z], [x + cell, z + cell], [x + cell, z], [x, z + cell]], // prettier-ignore
      twist = drawnLand(...near) + drawnLand(...far) - drawnLand(...right) - drawnLand(...back);
    // one that lies in its plane needs no halves
    const halves = Math.abs(twist) > CROOKED ? [[near, back, right], [right, back, far]] : [[near, back, far, right]]; // prettier-ignore
    for (let i = tileX(x); i <= tileX(x + cell - 1e-6); i++) for (let j = tileZ(z); j <= tileZ(z + cell - 1e-6); j++) layEdges(i, j);
    const edges = beds.over(x, z, cell),
      over = pieces.over(x, z, cell).reverse(),
      sheeted = held.size ? [...sheetsOver(x, z)] : [];
    const laid = halves.flatMap(half => {
      const own = [];
      let left = [half];
      for (const { part } of edges) left = left.flatMap(each => cutBy(each, part).outside);
      for (const { part, group } of sheeted)
        left = left.flatMap(each => {
          const { inside, outside } = cutBy(each, part);
          if (inside) layOver(own, [inside], over, group);
          return outside;
        });
      layOver(own, left, over);
      return joinPieces(own);
    });
    drawPieces(faces, laid, edges, x, z);
  }
  // pieces of a square, by what lies over them; what kerbs hold in only within its own
  function layOver(laid, whole, over, group = null) {
    let left = whole;
    const since = begins.get(group) ?? 0;
    for (const { part, area, lies, order } of over) {
      if (order < since || (held.has(area.group) && area.group !== group)) continue;
      left = left.flatMap(each => {
        const { inside, outside } = cutBy(each, part);
        if (inside && !area.isBare && !area.stepAt) laid.push({ part: inside, area, lies });
        return outside;
      });
      if (!left.length) return;
    }
    for (const each of left) laid.push({ part: each, area: held.get(group) ?? null });
  }
  // What is dug has sides, and the border a hem. A flight cut into a slope is a pit too: a bank can stand above its cheek.
  const pits = [
    ...holes.filter(({ open }) => !open).map(({ y, ...hole }) => ({ ...hole, floorAt: () => y })),
    ...stairs.map(({ outline, stepAt, walls, surface = 'granite', colour, wear }) => ({
      ...{ points: outline, floorAt: stepAt, walls, surface, colour, wear },
    })),
  ];
  const { digSides, hang } = groundSides({ rect, cell, base, skirt, isElsewhere: within ? isElsewhere : null, heightAt, crossings, pits });

  // ── A tile at a time ──
  function boxes() {
    const list = [];
    for (let z0 = rect.z0; z0 < rect.z1 - 1e-6; z0 += side)
      for (let x0 = rect.x0; x0 < rect.x1 - 1e-6; x0 += side)
        list.push({ x0, z0, x1: Math.min(rect.x1, x0 + side), z1: Math.min(rect.z1, z0 + side) });
    return list;
  }
  // a flight is built, and bars the way, where its middle lies: one that crosses into land laid elsewhere is told to both
  const isBuiltIn = ({ x0, z0, x1, z1 }, { middle: { x, z } }) => x >= x0 && x < x1 && z >= z0 && z < z1 && !isElsewhere(x, z);
  function buildBox(box) {
    const faces = new CityFaces();
    for (let z = box.z0; z < box.z1 - 1e-6; z += cell)
      for (let x = box.x0; x < box.x1 - 1e-6; x += cell) if (!isElsewhere(x, z)) laySquare(faces, x, z);
    buildEdges(faces, box);
    digSides(faces, box);
    for (const flight of built) if (isBuiltIn(box, flight)) flight.build(faces, { heightAt: drawnLand, crossings });
    if (skirt) hang(faces, box);
    return faces;
  }

  return {
    heightAt,
    bareAt: (x, z) => heightOf(areaAt(x, z), x, z),
    areaAt,
    growsAt,
    edgesAhead,
    laidAt: (x, z) => (isOnStone(x, z) ? null : (areaAt(x, z) ?? base)),
    surfaceAt: (x, z) => areaAt(x, z)?.surface ?? base.surface,
    flights: stairs,
    solids: built.filter(flight => isBuiltIn(rect, flight)).flatMap(({ solids }) => solids),
    edgesOf(row) {
      const area = kerbed[kerbs.indexOf(row)] ?? row;
      return area.edge ? partsOf.get(area).flatMap(part => (part.edge ? beamsOf(part) : [])) : [];
    },
    boxes,
    buildBox,
    *tiles() {
      for (const box of boxes()) {
        const faces = buildBox(box);
        if (faces.faces) yield { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2, faces };
      }
    },
  };
}
