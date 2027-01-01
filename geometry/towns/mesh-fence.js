/**
 * A fence of wire mesh between steel posts, as round a playing court, a playground, a works yard or a building site: posts with their caps, a rail at the top, one half-way up where it is
 * high, and one at the foot; gates in frames of their own, shut or standing open. It follows its line round any corner and over any slope. The posts are faces of the town; the mesh between them is
 * told as panels, which `createWireMesh` (rendering/towns/wire-mesh.js) draws as what one sees through. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { panels, solids } = buildMeshFence(faces, {
 *     line: [[0, 0], [36, 0], [36, 18], [0, 18]],
 *     closed: true,
 *     gates: [{ at: 4, width: 1.1, open: 0.9 }], // metres along the line
 *   });
 * // A braced pair of leaves opening away from a drive, and a separate return beyond a path.
 * const drive = buildMeshFence(faces, {
 *   high: 2, braced: true,
 *   runs: [
 *     { line: [[40, 0], [52, 0]], gates: [{ at: 4, width: 4, pair: true, open: Math.PI / 2 }] },
 *     { line: [[54, 0], [60, 0]] },
 *   ],
 * });
 * // Bent concrete heads carry three wires above the mesh. A notice faces the same way as the bend.
 * const verge = buildMeshFence(faces, {
 *   line: [[61, 0], [69, 0]], high: 1.75, half: 0.065, postStuff: ['concrete', 0xaca698, 0.4],
 *   strands: { rise: 0.34, reach: 0.2, count: 3 },
 *   notices: [{ at: 4, foot: 1, wide: 0.45, high: 0.6, print: { words: [{ text: 'KEEP OUT', at: 0.6, high: 0.07 }] } }],
 * });
 * // On a low wall of stone up a slope.
 * const garden = buildMeshFence(faces, { line: [[70, 0], [90, 0]], high: 1.5, wall: { high: 0.9, thick: 0.35, stuff: ['stone', 0x9a9184, 0.6] }, heightAt: x => 0.05 * (x - 70) });
 * scene.add(cityMesh(faces, kit.outside), createWireMesh([...panels, ...drive.panels, ...verge.panels, ...garden.panels], { uniforms }));
 * ```
 *
 * @level part
 * @need a chain-link fence or a mesh cage round a court, a playground, a yard or bins
 * @module
 */
import { layPrint } from './printed-face.js';
import { leaningSlab } from '../builder/city-lean.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { tellUnknown } from '../../runtime/kinds/check-options.js';

const SUNK = 0.35, // metres that a post goes into the ground
  LIFT = 0.05, // from the ground to the mesh
  USUAL = {
    high: 3.5,
    post: 2.9,
    half: 0.03,
    rail: 0.021,
    middle: null,
    braced: false,
    stays: false,
    roundPosts: false,
    postStuff: null,
    strands: null,
    notices: [],
    colour: 0x8f9694,
    wear: 0.5,
    wall: null,
  },
  KNOWN = [...Object.keys(USUAL), 'line', 'closed', 'gates', 'heightAt'];

/**
 * How it is made; metres.
 * @typedef {object} MeshFenceForm
 * @property {number} [high=3.5] Over the ground. @property {number} [post=2.9] From one post to the next, about. @property {number} [half=0.03] Half of a post. @property {number} [rail=0.021] Half of a rail.
 * @property {boolean} [braced=false] Diagonal stays next to the gate posts. @property {boolean} [stays=false] The same at every corner and at both ends of the line.
 * @property {boolean} [roundPosts=false] Capped tubular uprights.
 * @property {[string, number, number] | null} [postStuff=null] The posts' own surface, sRGB colour and wear. Otherwise they match the rails.
 * @property {{ rise: number, reach: number, count: number, half?: number } | null} [strands=null] Wires above the mesh, on square posts only. A bent head rises by `rise` and
 *   projects to the right of the line by `reach` (negative to the left). It carries `count` wires, each of half-width `half` (0.004). The wires stop at a gate.
 * @property {{ at: number, foot: number, wide: number, high: number, side?: number, print: import('./printed-face.js').Print }[]} [notices] Plates on the wire,
 *   `at` metres from the line's beginning, `foot` above the ground. The front faces along the positive normal of the frame, or the other way for `side` −1.
 * @property {boolean | null} [middle=null] Whether a rail runs half-way up; from 2.4 m on, if not said. @property {number} [colour=0x8f9694] sRGB, of the posts. @property {number} [wear=0.5] 0 to 1.
 * @property {{ high: number, thick: number, stuff: [string, number, number] } | null} [wall=null] A low wall under it, which has no gates: a name of `SURFACE`, its sRGB colour and how worn it is.
 *   The posts then stand on it, and `high` counts from its top.
 */

/**
 * A piece of mesh, upright: the ends of its foot and of its upper edge, `[x, y, z]` each. How it is woven is `createWireMesh`'s to say.
 * @typedef {{ foot: number[][], top: number[][] }} MeshPanel
 */

/**
 * @typedef {object} MeshFenceRun
 * @property {number[][]} line Its middle, `[x, z]`, returning to the beginning if closed.
 * @property {boolean} [closed=false] Join the last post to the first.
 * @property {{at:number,width?:number,high?:number,open?:number,pair?:boolean}[]} [gates] Each begins `at` metres along the run, `width` (1.1) wide and `high` (2.1) tall.
 *   With `pair` two leaves share the width. Each opens by `open` radians (0), towards the same side. Only a fence taller than the gate has mesh over it.
 */

/**
 * Builds one run or several with the same finish. Each run may vary any part of that finish.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {MeshFenceForm & (MeshFenceRun | { runs: (MeshFenceRun & MeshFenceForm)[] }) & {heightAt?:(x:number,z:number)=>number}} form Supply one line or separate `runs`.
 *   `heightAt` gives the ground in metres, level at zero if omitted.
 * @returns {{ panels: MeshPanel[], solids: { points: number[][], y0: number, y1: number }[] }} The wire and its barriers for `addHouses`. Barriers follow the slope panel by panel and join on level ground. An open gate lets one by.
 */
export function buildMeshFence(faces, { runs, ...form }) {
  const result = { panels: [], solids: [] };
  if (runs) for (const run of runs) buildRun(faces, { ...form, ...run }, result);
  else buildRun(faces, form, result);
  return result;
}

function buildRun(faces, form, { panels, solids }) {
  const slip = Object.keys(form).find(key => !KNOWN.includes(key));
  if (slip) throw new TypeError(`buildMeshFence: ${tellUnknown('option', slip, KNOWN)}`);
  const { line, closed = false, gates = [], heightAt: landAt = () => 0 } = form,
    { high, post, half, rail, middle, braced, stays, roundPosts, postStuff, strands, notices, colour, wear, wall } = { ...USUAL, ...form },
    heightAt = wall ? (x, z) => landAt(x, z) + wall.high : landAt,
    hasMiddle = middle ?? high >= 2.4,
    thick = wall ? wall.thick / 2 : 0.08, // half of what one cannot walk through
    round = closed ? [...line, line[0]] : line,
    ways = gates.map(({ at, width = 1.1, high: tall = 2.1, open = 0, pair = false }) => ({
      from: at,
      to: at + width,
      tall: Math.min(tall, high - 0.06),
      pair,
      open,
    }));
  if (wall && gates.length)
    throw new RangeError('A mesh fence on a wall has no gates: tell the stretches on either side as runs of their own');
  if (
    strands &&
    (roundPosts || !(strands.rise > 0) || !Number.isFinite(strands.reach) || !Number.isInteger(strands.count) || strands.count < 1)
  )
    throw new RangeError('A row of strands needs square uprights, a positive rise, a reach and a whole number of wires');
  const steel = () => faces.use(SURFACE.metal, C(colour), wear);
  steel();

  const topped = high + (strands?.rise ?? 0);
  // Join actual attachment points, as the normal of a post changes at every bend.
  let first = null,
    previous = null;
  function tie(end) {
    if (previous) {
      faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
      end.forEach((point, i) => faces.bar(previous[i], point, strands.half ?? 0.004));
    }
    first ??= end;
    previous = end;
  }
  const upright = (x, z, [ax, az], up, into = wall ? 0.05 : SUNK) => {
    const y = heightAt(x, z);
    faces.place({ x, y, z, ax, az, nx: -az, nz: ax });
    if (postStuff) faces.use(SURFACE[postStuff[0]], C(postStuff[1]), postStuff[2]);
    if (roundPosts) {
      faces.drum([0, -into, 0], up + into, [half, half], { capped: false });
      faces.drum([0, up, 0], 0.02, [half * 1.15, half]);
    } else if (strands) {
      faces.slab([-half, half], [-into, up], [-half, half], SIDE.all - SIDE.bottom - SIDE.top);
      bentHead(faces, up, half, strands);
    } else {
      faces.slab([-half, half], [-into, up], [-half, half], SIDE.all - SIDE.bottom);
      faces.slab([-half * 1.25, half * 1.25], [up, up + 0.02], [-half * 1.25, half * 1.25], SIDE.all);
    }
    if (postStuff) steel();
    if (strands)
      tie(
        Array.from({ length: strands.count }, (_, i) => {
          const fraction = (i + 0.65) / strands.count,
            out = strands.reach * fraction;
          return [x - az * out, y + up + strands.rise * fraction, z + ax * out];
        }),
      );
  };
  // between two places on the ground, from `low` to `over` metres above it: its rails and its mesh
  function field([x0, z0], [x1, z1], low, over, rails) {
    const [y0, y1] = [heightAt(x0, z0), heightAt(x1, z1)],
      long = Math.hypot(x1 - x0, z1 - z0) || 1;
    faces.place({ x: x0, y: y0, z: z0, ax: (x1 - x0) / long, az: (z1 - z0) / long, nx: -(z1 - z0) / long, nz: (x1 - x0) / long });
    if (wall) {
      const stone = { long, rise: y1 - y0, low: -wall.high - SUNK, over: 0, half: wall.thick / 2 };
      faces.use(SURFACE[wall.stuff[0]], C(wall.stuff[1]), wall.stuff[2]);
      leaningSlab(faces, stone);
      faces.slab([0, 0], [stone.low, 0], [-stone.half, stone.half], SIDE.left);
      faces.slab([long, long], [stone.low + stone.rise, stone.rise], [-stone.half, stone.half], SIDE.right);
      steel();
    }
    for (const up of rails) faces.bar([0, up, 0], [long, up + y1 - y0, 0], rail);
    panels.push({ foot: [[x0, y0 + low, z0], [x1, y1 + low, z1]], top: [[x0, y0 + over, z0], [x1, y1 + over, z1]] }); // prettier-ignore
    return [y0, y1];
  }
  const bar = ([x0, z0], [x1, z1], up, ground) => {
    const long = Math.hypot(x1 - x0, z1 - z0) || 1,
      [sx, sz] = [(-(z1 - z0) / long) * thick, ((x1 - x0) / long) * thick];
    solids.push({ points: [[x0 - sx, z0 - sz], [x1 - sx, z1 - sz], [x1 + sx, z1 + sz], [x0 + sx, z0 + sz]], y0: Math.min(...ground) - SUNK - (wall?.high ?? 0), y1: Math.max(...ground) + up }); // prettier-ignore
  };

  let along = 0;
  for (let i = 0; i + 1 < round.length; i++) {
    const [[ax, az], [bx, bz]] = [round[i], round[i + 1]],
      long = Math.hypot(bx - ax, bz - az),
      way = [(bx - ax) / long, (bz - az) / long],
      at = u => [ax + way[0] * u, az + way[1] * u],
      here = ways
        .map(gate => ({ ...gate, from: gate.from - along, to: gate.to - along }))
        .filter(({ from, to }) => from >= 0 && to <= long),
      stops = [0, ...here.flatMap(({ from, to }) => [from, to]).sort((a, b) => a - b), long];
    for (let k = 0; k + 1 < stops.length; k++) {
      const [from, to] = [stops[k], stops[k + 1]],
        gate = here.find(each => each.from === from && each.to === to);
      if (to - from < 1e-6) continue;
      if (gate) {
        gateIn(at, way, gate);
        if (!closed && i + 2 === round.length && to === long) upright(...at(to), way, high);
        continue;
      }
      const count = Math.max(1, Math.round((to - from) / post));
      let flatFrom = null;
      for (let n = 0; n < count; n++) {
        const [start, finish] = [n, n + 1].map(each => at(from + ((to - from) * each) / count));
        upright(...start, way, high);
        const ground = field(start, finish, LIFT, high - 0.03, [LIFT, ...(hasMiddle ? [high / 2] : []), high - 0.03]);
        if (braced || stays) {
          const span = (to - from) / count,
            rise = ground[1] - ground[0],
            reach = Math.min(span, high * 0.55);
          if (n === 0 && (k > 0 ? braced : stays)) faces.bar([0, high * 0.65, 0], [reach, LIFT + (rise * reach) / span, 0], rail);
          if (n + 1 === count && (k + 2 < stops.length ? braced : stays))
            faces.bar([span, high * 0.65 + rise, 0], [span - reach, LIFT + rise * (1 - reach / span), 0], rail);
        }
        if (ground[0] === ground[1]) {
          flatFrom ??= start;
          if (n + 1 === count) bar(flatFrom, finish, topped, ground);
        } else {
          if (flatFrom) bar(flatFrom, start, topped, [ground[0], ground[0]]);
          flatFrom = null;
          bar(start, finish, topped, ground);
        }
      }
      const isLast = !closed && i + 2 === round.length;
      if (k + 2 < stops.length || isLast) upright(...at(to), way, high); // the post a gate hangs on, or the line's end
    }
    for (const { at: distance, side = 1, foot, wide, high: tall, print } of notices) {
      const u = distance - along;
      if (u < 0 || u >= long) continue;
      if (u < wide / 2 || u + wide / 2 > long || here.some(({ from, to }) => u + wide / 2 > from && u - wide / 2 < to))
        throw new RangeError('A mesh notice must fit on a single straight run clear of gates');
      const [x, z] = at(u),
        ax = side * way[0],
        az = side * way[1];
      faces.place({ x, y: heightAt(x, z) + foot, z, ax, az, nx: -az, nz: ax });
      faces.slab([-wide / 2, wide / 2], [0, tall], [0.002, 0.012], SIDE.all - SIDE.front);
      layPrint(faces, print, { wide, high: tall, at: (a, b) => [a, b, 0.012] });
      steel();
    }
    along += long;
  }
  if (strands && closed && first) tie(first);

  function gateIn(at, way, { from, to, tall, open, pair }) {
    const width = (to - from) / (pair ? 2 : 1);
    if (from < 1e-6) upright(...at(from), way, high);
    previous = null;
    if (tall + 0.08 < high - 0.03) field(at(from), at(to), tall + 0.08, high - 0.03, [tall + 0.08, high - 0.03]);
    const reach = width - half - 0.02 - (pair ? rail + 0.006 : half + 0.03);
    leaf(at(from + half + 0.02), way, open, reach, tall);
    if (pair) leaf(at(to - half - 0.02), [-way[0], -way[1]], -open, reach, tall);
  }

  function leaf(foot, way, open, reach, tall) {
    const swung = [Math.cos(open) * way[0] - Math.sin(open) * way[1], Math.cos(open) * way[1] + Math.sin(open) * way[0]],
      end = [foot[0] + swung[0] * reach, foot[1] + swung[1] * reach];
    // Let the bottom rail clear the crown of the drive as it rises over the kerb.
    const lift = Math.abs(heightAt(...end) - heightAt(...foot)) > 0.05 ? 0.13 : 0.08,
      ground = field(foot, end, lift, tall, [lift, tall / 2, tall]);
    if (braced) {
      // The post stays put in the turning frame of the leaf. Put the pin on the hinge axis.
      const back = half + 0.02;
      for (const level of [0.17 * tall, 0.83 * tall]) {
        faces.bar([-back * Math.cos(open), level, back * Math.sin(open)], [0, level, 0], rail * 1.35);
        faces.drum([0, level - 0.055, 0], 0.11, [rail * 1.6, rail * 1.6]);
      }
    }
    for (const [i, [x, z]] of [foot, end].entries()) {
      faces.place({ x, y: ground[i], z, ax: swung[0], az: swung[1], nx: -swung[1], nz: swung[0] });
      faces.slab([-rail, rail], [lift - rail, tall + rail], [-rail, rail], SIDE.all);
    }
    faces.slab([-0.1, -0.02], [1, 1.06], [-0.04, 0.04], SIDE.all); // its latch, at the end that opens
    bar(foot, end, tall, ground);
  }
}

// The vertical section and its continuation share an entire square at the bend.
function bentHead(faces, up, half, { rise, reach }) {
  const rim = [
      [-half, half],
      [half, half],
      [half, -half],
      [-half, -half],
    ],
    foot = rim.map(([u, out]) => [u, up, out]),
    cap = rim.map(([u, out]) => [u, up + rise, out + reach]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.face([foot[i], foot[j], cap[i], cap[j]]);
  }
  faces.face([cap[0], cap[1], cap[3], cap[2]]);
}
