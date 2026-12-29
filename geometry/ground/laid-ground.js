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
import { insidePolygon } from '../../math/plane/polygon.js';
import { cleanOutline, convexParts, cutBy, squaresWithin, wayGround } from '../../math/plane/polygon-cut.js';
import { CityFaces, OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';
import { beamOutline, beamsAlong, buildBeam, buildStep } from './area-edges.js';
import { segmentDistance } from './path-field.js';
import { CROOKED, groundPieces } from './ground-pieces.js';
import { layFlight } from './outdoor-flight.js';
import { layRamp } from './outdoor-ramp.js';

const LONG = 24, // metres that one part of an edge goes on at the most
  MOST = 40, // and pieces of its line in it
  FILED = 8, // metres, of the squares the areas are filed in
  ROUNDING = 1e-8, // square metres, so the two halves of a long road cannot both reject a point on their shared line
  STANDS = 0.02, // metres under which a rim is walked over, and a step between two areas left open
  BESIDE = 0.01; // metres off a pit at which the ground beside it is asked for

/** What an area may say of itself. */
export const GROUND_FIELDS = Object.freeze({
  'points?': 'outline', // [[x, z], ...]
  'line?': 'line', // or a line, with `width`
  'width?': 'number',
  'holes?': 'outlines',
  surface: Object.keys(SURFACE),
  colour: 'colour',
  'wear?': 'number',
  'seed?': 'number', // what the surface makes of it: lanes on a road; `flags` of seeds 1 to 4 in four sizes, 5 as mixed grey slabs, 6 as paired half-metre squares; `setts` of 2 in arcs, of 3 as cubes in rows, of 4 to 8 in configurable patterns (`SETT_FANS`)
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
  'edge?': 'edge', // `false` where separate kerbs run along it, or { width, rise, y, surface, colour, wear, seed, nose, side }: the stone along it, its `seed` `KERB_STONES` (city-surface.js) for single stones with open joints, `rise` metres over the higher side or its top at `y`; `nose` metres of its exposed edge rounded off; without one, a bare step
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

const boxOf = points => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of points) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return { x0, z0, x1, z1 };
};

const inConvex = (part, x, z) => {
  for (let i = 0, j = part.length - 1; i < part.length; j = i++)
    if ((part[i][1] - part[j][1]) * (x - part[j][0]) - (part[i][0] - part[j][0]) * (z - part[j][1]) < -ROUNDING) return false;
  return true;
};

const keyOf = (i, j) => i * 8192 + j;

/**
 * @typedef {object} GroundHole
 * @property {number[][]} points Its outline.
 * @property {number} y How deep it is dug, metres: where a body would stand in it.
 * @property {boolean} [open=false] Nothing is drawn in it: something stands there that closes it, as a house with its own floor (`groundUnder`). Else it is a pit with
 *   sides and a floor, and nobody sees through the land.
 * @property {string} [surface='gravel'] What its sides and its floor are of, a name of `SURFACE`. @property {number} [colour=0x75614a] sRGB. @property {number} [wear=0.6]
 */

/**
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
 * @param {object} [options.base] What lies where no area does: `surface`, `colour`, `wear`. Grass unless given.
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
 * @returns {{ heightAt: Function, bareAt: Function, surfaceAt: Function, growsAt: Function, areaAt: Function, laidAt: Function, tiles: Function, boxes: Function, buildBox: Function, flights: object[], solids: object[], edgesOf: Function }} `heightAt(x, z)` is where one stands, on a step and
 *   a rim too. `growsAt(x, z, spread = 0)` asks whether a tuft centred on grass clears paving and raised and flush edging by its spread in metres.
 *   `bareAt` skips the rim; `surfaceAt(x, z)` the name of what one stands on; `areaAt(x, z)` its row, or null; `laidAt` includes the base and omits the stones of an edge; `tiles()` goes through `{ x, z, faces }`, and `boxes()` with `buildBox(box)` builds them one by one in any order; `solids` are the
 *   flights' rails, as `createSpaces().addSolids` takes them; `edgesOf(area)` the stones along the edge of one of `areas`, or of one of `kerbs`, as `Beam`s (area-edges.js).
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
  const pieces = new Map(), // what lies where, by squares
    rims = new Map(), // what stands on it
    beds = new Map(), // and where a rim lies in it, and no ground under that
    lines = new Map(); // of each area: the lines of its edge
  let filed = 0;
  const side = Math.round(tile / cell) * cell,
    tileX = x => Math.floor((x - rect.x0) / side),
    tileZ = z => Math.floor((z - rect.z0) / side);
  function file(into, part, row) {
    const box = boxOf(part),
      piece = { ...row, part, box, order: filed++ };
    for (let i = Math.floor(box.x0 / FILED); i <= Math.floor(box.x1 / FILED); i++)
      for (let j = Math.floor(box.z0 / FILED); j <= Math.floor(box.z1 / FILED); j++) {
        const key = keyOf(i, j),
          list = into.get(key);
        if (list) list.push(piece);
        else into.set(key, [piece]);
      }
  }
  function at(from, x, z, isMeant = null) {
    const list = from.get(keyOf(Math.floor(x / FILED), Math.floor(z / FILED)));
    if (!list) return null;
    for (let i = list.length - 1; i >= 0; i--) {
      const { box, part } = list[i];
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      if ((!isMeant || isMeant(list[i])) && inConvex(part, x, z)) return list[i];
    }
    return null;
  }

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
    if (!held.size) return at(pieces, x, z)?.area ?? null;
    const sheet = sheetAt(x, z),
      since = begins.get(sheet) ?? 0;
    return (
      at(pieces, x, z, ({ area, order }) => order >= since && (!held.has(area.group) || area.group === sheet))?.area ??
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
    rimAt = (x, z) => {
      layEdges(tileX(x), tileZ(z));
      return at(rims, x, z);
    },
    heightAt = (x, z) => (rimAt(x, z) ?? at(beds, x, z))?.topAt(x, z) ?? heightOf(areaAt(x, z), x, z);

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
        ? sides.map((line, i) => ({ line, closed: false, side: i ? 'left' : 'right' }))
        : [{ line: cleanOutline(area.points), closed: true }]),
      ...cuts.map(hole => ({ line: [...hole].reverse(), closed: true })),
    ]);
    const by = cuts.flatMap(convexParts);
    parts.forEach((part, i) => {
      const row = { area, lies: area.follows && lies ? lies[i] : null };
      for (const left of by.reduce((list, cut) => list.flatMap(each => cutBy(each, cut).outside), [part])) file(pieces, left, row);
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
  for (const flight of stairs) {
    file(pieces, flight.outline, { area: flight });
    for (const { outline, topAt } of flight.walls) file(rims, outline, { topAt });
  }
  for (const { points, y, open = false, surface = 'gravel', colour = 0x75614a, wear = 0.6 } of holes)
    for (const part of convexParts(points)) file(pieces, part, { area: { y, surface, colour, wear, isHole: true, isBare: open } });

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
    seen = new Set(), // those squares whose edges are laid
    partsOf = new Map();
  let told = 0;
  for (const area of edged) {
    const own = [];
    partsOf.set(area, own);
    for (const { line, closed, side } of lines.get(area)) {
      const edge = side && area.edge?.side && side !== area.edge.side ? null : area.edge,
        many = closed ? line.length : line.length - 1,
        spare = (edge?.width ?? 0.15) + 0.1;
      for (let first = 0, end; first < many; first = end) {
        const box = boxOf([line[first]]);
        for (end = first; end < many && end - first < MOST; end++) {
          const [x, z] = line[(end + 1) % line.length];
          if (end > first && Math.max(x - box.x0, box.x1 - x, z - box.z0, box.z1 - z) > LONG) break;
          Object.assign(box, { x0: Math.min(box.x0, x), z0: Math.min(box.z0, z), x1: Math.max(box.x1, x), z1: Math.max(box.z1, z) });
        }
        const part = { area, edge, line, closed, first, end, order: told++, beams: null, isLaid: false };
        own.push(part);
        for (let i = tileX(box.x0 - spare); i <= tileX(box.x1 + spare); i++)
          for (let j = tileZ(box.z0 - spare); j <= tileZ(box.z1 + spare); j++) {
            const key = keyOf(i, j),
              list = parts.get(key);
            if (list) list.push(part);
            else parts.set(key, [part]);
          }
      }
    }
  }
  const heldSide = area => (area.isKerb ? (held.get(area.group) ?? areas.find(({ group }) => group === area.group)) : area);
  function beamsOf(part) {
    if (part.beams) return part.beams;
    const { area, edge, line, closed, first, end } = part,
      { width = 0.15, rise = 0, y } = edge ?? { width: 0 };
    return (part.beams = beamsAlong({
      ...{ line, closed, width, first, end },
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
          behind = area.isKerb ? heightOf(own, inX, inZ) : inner;
        return [Math.min(inner, outer), y ?? Math.max(inner, outer, behind) + rise];
      },
      bends: crossings,
    }));
  }
  function layEdges(i, j) {
    const key = keyOf(i, j);
    if (seen.has(key)) return;
    seen.add(key);
    for (const part of parts.get(key) ?? []) if (!part.isLaid) layStones(part);
  }
  function layStones(part) {
    part.isLaid = true;
    const { edge } = part,
      beams = beamsOf(part);
    if (!edge) return;
    const stands = edge.y !== undefined || edge.rise > STANDS;
    for (const beam of beams) {
      const { frame, length } = wallFrame(beam.from, beam.to, 0),
        [y0, y1] = beam.top;
      file(stands ? rims : beds, beamOutline(beam), {
        topAt: (x, z) =>
          y0 + (y1 - y0) * Math.max(0, Math.min(1, ((x - beam.from[0]) * frame.ax + (z - beam.from[1]) * frame.az) / length)),
      });
    }
  }
  const closest = [0, 0],
    grassAt = (x, z) => (areaAt(x, z)?.surface ?? base.surface) === 'grass';
  // A tuft rooted in grass may still straddle an edge. Stones have their own footprints. For the ground itself ask
  // what shows just across the nearest edge, since a lawn can lie over older paving, or stop to let it show through.
  function meetsHardGround(index, x, z, spread) {
    const endX = Math.floor((x + spread) / FILED),
      endZ = Math.floor((z + spread) / FILED);
    for (let i = Math.floor((x - spread) / FILED); i <= endX; i++)
      for (let j = Math.floor((z - spread) / FILED); j <= endZ; j++) {
        const list = index.get(keyOf(i, j));
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const { box, part } = list[k];
          if (x + spread < box.x0 || x - spread > box.x1 || z + spread < box.z0 || z - spread > box.z1) continue;
          if (index !== pieces && inConvex(part, x, z)) return true;
          for (let a = 0, b = part.length - 1; a < part.length; b = a++) {
            if (segmentDistance(x, z, part[a], part[b], closest) > spread) continue;
            if (index !== pieces) return true;
            const [u, v] = closest;
            if (!grassAt(u, v)) return true;
            if (list[k].area.surface !== 'grass') continue;
            // Outward from the lawn even if the centre lies exactly on its boundary.
            const dx = part[a][0] - part[b][0],
              dz = part[a][1] - part[b][1],
              step = 0.001 / (Math.hypot(dx, dz) || 1);
            if (!grassAt(u - dz * step, v + dx * step)) return true;
          }
        }
      }
    return false;
  }
  function growsAt(x, z, spread = 0) {
    if (!grassAt(x, z) || (spread > 0 && meetsHardGround(pieces, x, z, spread))) return false;
    const endX = tileX(x + spread),
      endZ = tileZ(z + spread);
    for (let i = tileX(x - spread); i <= endX; i++) for (let j = tileZ(z - spread); j <= endZ; j++) layEdges(i, j);
    return !meetsHardGround(beds, x, z, spread) && !meetsHardGround(rims, x, z, spread);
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
          buildBeam(faces, beam, nose, inside);
          continue;
        }
        const inner = heightOf(area, x, z),
          outer = heightOf(beam.there === base ? null : beam.there, x, z);
        if (Math.abs(inner - outer) < STANDS) continue;
        const higher = inner > outer ? area : beam.there;
        faces.use(SURFACE[higher.surface], paint(faces, higher.colour), higher.wear ?? 0.4, higher.seed ?? 0);
        buildStep(faces, beam, inner < outer);
      }
    }
  }

  // ── The land, square by square ──
  const drawPieces = groundPieces({ base, cell, cover, drawnLand, heightOf });
  // what of a file lies in the square that begins here
  function overSquare(from, x, z) {
    const over = new Set(),
      [i1, j1] = [Math.floor((x + cell - 1e-6) / FILED), Math.floor((z + cell - 1e-6) / FILED)];
    for (let i = Math.floor(x / FILED); i <= i1; i++)
      for (let j = Math.floor(z / FILED); j <= j1; j++)
        for (const piece of from.get(keyOf(i, j)) ?? [])
          if (piece.box.x1 > x && piece.box.x0 < x + cell && piece.box.z1 > z && piece.box.z0 < z + cell) over.add(piece);
    return over;
  }
  function laySquare(faces, x, z) {
    const [near, far, right, back] = [[x, z], [x + cell, z + cell], [x + cell, z], [x, z + cell]], // prettier-ignore
      twist = drawnLand(...near) + drawnLand(...far) - drawnLand(...right) - drawnLand(...back);
    // (one that lies in its plane needs no halves)
    let left = Math.abs(twist) > CROOKED ? [[near, back, right], [right, back, far]] : [[near, back, far, right]]; // prettier-ignore
    for (let i = tileX(x); i <= tileX(x + cell - 1e-6); i++) for (let j = tileZ(z); j <= tileZ(z + cell - 1e-6); j++) layEdges(i, j);
    const edges = [...overSquare(beds, x, z)];
    for (const { part } of edges) left = left.flatMap(each => cutBy(each, part).outside);
    const over = [...overSquare(pieces, x, z)].sort((a, b) => b.order - a.order),
      laid = [];
    if (held.size)
      for (const { part, group } of sheetsOver(x, z))
        left = left.flatMap(each => {
          const { inside, outside } = cutBy(each, part);
          if (inside) layOver(laid, [inside], over, group);
          return outside;
        });
    layOver(laid, left, over);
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
  // The sides of the pits, seen from within them: up to the ground beside, wherever that steps or falls. A flight cut into a slope is one too,
  // but for the sides where a wall of its own stands.
  const pits = [
    ...holes.filter(({ open }) => !open).map(({ y, ...hole }) => ({ ...hole, floorAt: () => y })),
    ...stairs.map(({ outline, stepAt, walls, surface = 'granite', colour, wear }) => ({
      ...{ points: outline, floorAt: stepAt, walls, surface, colour, wear },
    })),
  ];
  function digSides(faces, box) {
    for (const { points, floorAt, walls = [], surface = 'gravel', colour = 0x75614a, wear = 0.6 } of pits) {
      cleanOutline(points).forEach((to, i, outline) => {
        const from = outline[(i + 1) % outline.length], // the other way round: it looks into the pit
          { frame, length } = wallFrame(from, to, 0),
          beside = (height, u, off) => height(from[0] + frame.ax * u + frame.nx * off, from[1] + frame.az * u + frame.nz * off),
          topAt = u => beside(heightAt, u, -BESIDE),
          footAt = u => beside(floorAt, u, BESIDE),
          stops = [0, ...crossings(from, to).filter(u => u > 0.01 && u < length - 0.01), length];
        const beyond = [(from[0] + to[0]) / 2 - frame.nx * BESIDE, (from[1] + to[1]) / 2 - frame.nz * BESIDE];
        if (walls.some(({ outline: wall }) => insidePolygon(wall, ...beyond))) return;
        faces.place(frame, OPEN_SKY);
        faces.use(SURFACE[surface], paint(faces, colour), wear);
        const dig = (u0, u1) => {
          const [a, b] = [topAt(u0 + 1e-3), topAt(u1 - 1e-3)],
            [c, d] = [footAt(u0 + 1e-3), footAt(u1 - 1e-3)];
          if (Math.max(Math.abs(a - b), Math.abs(c - d)) > STANDS && u1 - u0 > 0.02) {
            // it may step between them: found by halves
            dig(u0, (u0 + u1) / 2);
            dig((u0 + u1) / 2, u1);
          } else if (a > c || b > d) faces.face([[u0, c, 0], [u1, d, 0], [u0, Math.max(c, a), 0], [u1, Math.max(d, b), 0]]); // prettier-ignore
        };
        for (let k = 0; k + 1 < stops.length; k++) {
          const u = (stops[k] + stops[k + 1]) / 2,
            [x, z] = [from[0] + frame.ax * u, from[1] + frame.az * u];
          if (x >= box.x0 && x < box.x1 && z >= box.z0 && z < box.z1) dig(stops[k], stops[k + 1]);
        }
      });
    }
  }
  // a hem down from the border, seen from outside
  function hang(faces, box) {
    const row = (from, to, isBorder) => {
      if (!isBorder) return;
      const [a, b] = [heightAt(...from), heightAt(...to)],
        { frame, length } = wallFrame(from, to, 0);
      faces.place(frame, OPEN_SKY);
      faces.use(SURFACE[base.surface], paint(faces, base.colour), base.wear ?? 0.4);
      faces.face([[0, a - skirt, 0], [length, b - skirt, 0], [0, a, 0], [length, b, 0]]); // prettier-ignore
    };
    if (within)
      for (let z = box.z0; z < box.z1 - 1e-6; z += cell)
        for (let x = box.x0; x < box.x1 - 1e-6; x += cell) {
          if (isElsewhere(x, z)) continue;
          row([x, z + cell], [x + cell, z + cell], isElsewhere(x, z + cell));
          row([x + cell, z], [x, z], isElsewhere(x, z - cell));
          row([x + cell, z + cell], [x + cell, z], isElsewhere(x + cell, z));
          row([x, z], [x, z + cell], isElsewhere(x - cell, z));
        }
    for (let x = box.x0; x < box.x1 - 1e-6; x += cell) {
      row([x, rect.z1], [x + cell, rect.z1], box.z1 === rect.z1);
      row([x + cell, rect.z0], [x, rect.z0], box.z0 === rect.z0);
    }
    for (let z = box.z0; z < box.z1 - 1e-6; z += cell) {
      row([rect.x1, z + cell], [rect.x1, z], box.x1 === rect.x1);
      row([rect.x0, z], [rect.x0, z + cell], box.x0 === rect.x0);
    }
  }

  // ── A tile at a time ──
  function boxes() {
    const list = [];
    for (let z0 = rect.z0; z0 < rect.z1 - 1e-6; z0 += side)
      for (let x0 = rect.x0; x0 < rect.x1 - 1e-6; x0 += side)
        list.push({ x0, z0, x1: Math.min(rect.x1, x0 + side), z1: Math.min(rect.z1, z0 + side) });
    return list;
  }
  function buildBox(box) {
    const faces = new CityFaces();
    for (let z = box.z0; z < box.z1 - 1e-6; z += cell)
      for (let x = box.x0; x < box.x1 - 1e-6; x += cell) if (!isElsewhere(x, z)) laySquare(faces, x, z);
    buildEdges(faces, box);
    digSides(faces, box);
    for (const { middle, build } of stairs)
      if (middle.x >= box.x0 && middle.x < box.x1 && middle.z >= box.z0 && middle.z < box.z1) build(faces);
    if (skirt) hang(faces, box);
    return faces;
  }

  return {
    heightAt,
    bareAt: (x, z) => heightOf(areaAt(x, z), x, z),
    areaAt,
    growsAt,
    laidAt: (x, z) => (rimAt(x, z) || at(beds, x, z) ? null : (areaAt(x, z) ?? base)),
    surfaceAt: (x, z) => areaAt(x, z)?.surface ?? base.surface,
    flights: stairs,
    solids: stairs.flatMap(({ solids }) => solids),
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
