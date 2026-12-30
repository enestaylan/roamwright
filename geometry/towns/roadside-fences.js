/**
 * Iron fences along one side of a street, broken at junctions, with regular openings and optional stone gateposts.
 *
 * ```js
 * import { roadsideFences } from 'roamwright/geometry/towns/roadside-fences.js';
 * const streets = [{way: 1, line: [[0,0],[80,0]], width: 6}];
 * const fences = roadsideFences({streets,rows:[{way:1,side:'r',form:'yard'}],forms:{yard:{gate:12}}});
 * ```
 *
 * @level place
 * @need stretches of roadside garden walls, fences and gates following the slope
 * @module
 */
import { C } from '../builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';
import { buildIronFence } from './iron-fence.js';
import { lineDistance, segmentDistance } from '../ground/path-field.js';

// The stretches of a wall's line that are free, as `[x, z]` points.
function* stretches({ way, side, where = () => true }, { streets, walk, back, step, isOpen }) {
  const street = streets.find(row => row.way === way);
  if (!street) throw new RangeError('No matching street for the fence');
  const { line, width } = street,
    out = (side === 'r' ? 1 : -1) * (width / 2 + walk + back);
  let run = [],
    hasStarted = false;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long],
      steps = Math.max(1, Math.round(long / step));
    if (!long) continue;
    for (let k = hasStarted ? 1 : 0; k <= steps; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / steps - uz * out, az + ((bz - az) * k) / steps + ux * out],
        // on the inside of a bend, and by another street, it would stand on a road
        isFree =
          where(x, z) &&
          streets.every(other => lineDistance(other.line, x, z) > other.width / 2 + walk + (other === street ? 0.2 : 0)) &&
          isOpen(x, z);
      if (isFree) run.push([x, z]);
      else {
        if (run.length > 3) yield run;
        run = [];
      }
    }
    hasStarted = true;
  }
  if (run.length > 3) yield run;
}

// Walk forward until a post is needed. This keeps the earlier panels fixed when a run grows at the far end.
function straightened(line, slack) {
  const kept = [line[0]];
  let last = 0;
  for (let i = 1; i < line.length - 1; i++) {
    for (let j = last + 1; j <= i; j++) {
      if (segmentDistance(line[j][0], line[j][1], line[last], line[i + 1]) <= slack) continue;
      kept.push(line[i]);
      last = i;
      break;
    }
  }
  return [...kept, line.at(-1)];
}

const FAR = { bar: 1.1, post: 6 }; // the rails of a stretch seen from afar, metres

// One stretch: its wall, its rails and the piers of its gates.
function buildStretch(line, { gate, opening = 1.4, pier, ...form }, heightAt, far) {
  if (gate !== undefined && !(gate > 0 && opening > 0 && opening < gate))
    throw new RangeError('A gate opening must fit between adjacent gates');
  const faces = new CityFaces(),
    along = [0];
  line.slice(1).forEach(([x, z], i) => along.push(along[i] + Math.hypot(x - line[i][0], z - line[i][1])));
  const long = along.at(-1),
    count = gate > 0 ? Math.floor(long / gate) : 0,
    gates = Array.from({ length: count }, (_, i) => ((i + 0.5) * long) / count),
    at = metres => {
      const i = Math.max(
          1,
          along.findIndex(value => value >= metres),
        ),
        t = (metres - along[i - 1]) / (along[i] - along[i - 1]);
      return [0, 1].map(axis => line[i - 1][axis] + (line[i][axis] - line[i - 1][axis]) * t);
    },
    open = gates.map(middle => [middle - opening / 2, middle + opening / 2]),
    { solids } = buildIronFence(faces, { ...form, ...far, line, open, heightAt });
  if (!pier) return { parts: faces.parts(), solids };
  const { half, high, colour, cap, offset = opening / 2 + 0.2 } = pier;
  for (const metres of gates.flatMap(middle => [middle - offset, middle + offset])) {
    const [x, z] = at(Math.max(0, Math.min(long, metres)));
    faces.place({ x, y: heightAt(x, z), z, ax: 1, az: 0, nx: 0, nz: 1 });
    faces.use(SURFACE.stone, C(colour), 0.45, 3);
    faces.slab([-half, half], [-0.4, high], [-half, half], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(cap), 0.4, 3);
    faces.slab([-half - 0.04, half + 0.04], [high, high + 0.12], [-half - 0.04, half + 0.04], SIDE.all);
  }
  return { parts: faces.parts(), solids };
}

/**
 * @param {object} plan
 * @param {{way:number|string,line:number[][],width:number}[]} plan.streets All ways, including those breaking the fence line.
 * @param {{way:number|string,side:string,form:string,where?:Function}[]} plan.rows Side l or r in the line's direction. Optional where(x,z) limits a row.
 * @param {Record<string,object>} plan.forms Options for buildIronFence, plus gate spacing and opening width in metres and optional pier {half, high, colour, cap, offset}. Offset is from the gate centre.
 * @param {(x:number,z:number)=>number} [plan.heightAt] Ground height.
 * @param {(x:number,z:number)=>boolean} [plan.isOpen] Room for the wall at this point.
 * @param {number} [plan.walk=1.7] Pavement width.
 * @param {number} [plan.back=0.35] Metres behind the pavement.
 * @param {number} [plan.step=1.5] Metres between probes for obstructions.
 * @param {number} [plan.piece=28] Steps per independently visible stretch.
 * @param {object} [plan.far] Overrides for distant rails, by default wider bar and post spacing.
 * @returns {{ walls: { near: object, far: object, x: number, z: number }[], solids: object[] }} Near and far face groups, their centres and collision shapes.
 */
export function roadsideFences({
  streets,
  rows,
  forms,
  heightAt = () => 0,
  isOpen = () => true,
  walk = 1.7,
  back = 0.35,
  step = 1.5,
  piece = 28,
  far = FAR,
}) {
  if (!(step > 0) || !Number.isInteger(piece) || piece < 3)
    throw new RangeError('Fences need positive spacing and at least three steps per piece');
  const options = { streets, walk, back, step, isOpen };
  const walls = [],
    solids = [];
  for (const row of rows)
    for (const whole of stretches(row, options))
      for (let i = 0; i < whole.length - 1; i += piece) {
        // Keep the last one or two steps with their neighbour so a short tail never loses its wall.
        const joinedEnd = whole.length - 1 - i - piece >= 3,
          line = whole.slice(i, joinedEnd ? i + piece + 1 : undefined),
          form = { ...forms[row.form], joinedStart: i > 0, joinedEnd },
          near = buildStretch(straightened(line, 0.03), form, heightAt, null),
          [x, z] = line[Math.floor(line.length / 2)];
        solids.push(...near.solids);
        walls.push({ near: near.parts, far: buildStretch(straightened(line, 0.15), form, heightAt, far).parts, x, z });
        if (!joinedEnd) break;
      }
  return { walls, solids };
}
