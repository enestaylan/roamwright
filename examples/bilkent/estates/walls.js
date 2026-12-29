/**
 * The walls and fences before the gardens of the estates: rubble under ivy and pale stone with dark rails along the villas' lanes, a knee-high wall with red rails before the rows of Bilkent 1,
 * rose render along Flamingo Caddesi. Each is open at its gates and where another street comes in.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { bareLand } from '../levels.js';
import { BROAD, STREETS, awayFromLine, isBuilt, onLots } from './streets.js';

// `high` of the rails over the wall; `gate` metres from one gate to the next, `pier` the posts on both sides of it: half a side, height, colour of the post and of its cap
const FORMS = {
  rubble: {
    ...{ high: 0.85, post: 2.2, bar: 0.13, heads: 'plain', colour: 0xe6e3da, wear: 0.3, gate: 35 },
    wall: { high: 1.7, thick: 0.5, stuff: ['rubble', 0x8f7f75, 0.6] },
  },
  stone: {
    ...{ high: 1, post: 2.4, bar: 0.13, heads: 'plain', colour: 0x2a2c2e, wear: 0.4, gate: 17.5 },
    wall: { high: 0.8, thick: 0.28, stuff: ['stone', 0xcbb6a4, 0.45] },
    pier: { half: 0.24, high: 1.75, colour: 0xcdb9a6, cap: 0xd8cbbb },
  },
  red: {
    ...{ high: 0.24, post: 3, bar: 3, heads: 'plain', colour: 0xa5352b, wear: 0.35, gate: 8 },
    wall: { high: 0.38, thick: 0.24, stuff: ['stone', 0xbdb5a6, 0.5] },
    pier: { half: 0.2, high: 0.95, colour: 0xc9c0b0, cap: 0xa5352b },
  },
  rose: {
    ...{ high: 0.2, post: 3, bar: 3, heads: 'plain', colour: 0x7a4a3e, wear: 0.4, gate: 60 },
    wall: { high: 1.35, thick: 0.26, stuff: ['render', 0xc58f7c, 0.55] },
  },
};

// The street's number, the side of it (`l` left of its line, `r` right), the form, and `where` it runs, if not all along.
const WALLS = [
  { way: 208807797, side: 'r', form: 'stone', where: x => x < 662 },
  { way: 208807797, side: 'l', form: 'rubble', where: x => x < 662 },
  { way: 208807797, side: 'r', form: 'stone', where: (x, z) => x > 676 && z < -1092 },
  { way: 208807797, side: 'l', form: 'rubble', where: (x, z) => x > 676 && z < -1092 },
  { way: 225524329, side: 'l', form: 'red' },
  { way: 225524329, side: 'r', form: 'red' },
  { way: 225524341, side: 'l', form: 'red' },
  { way: 225524341, side: 'r', form: 'red' },
  { way: 225524321, side: 'l', form: 'red' },
  { way: 225524321, side: 'r', form: 'red' },
  { way: 975620591, side: 'l', form: 'rose' },
  { way: 975620592, side: 'l', form: 'rose' },
];

const STEP = 1.5, // metres between the places a wall is asked at
  PIECE = 28; // steps of it that are drawn as one

// The stretches of a wall's line that are free, as `[x, z]` points.
function* stretches({ way, side, where = () => true }) {
  const street = STREETS.find(row => row.way === way),
    { line, width } = street,
    out = (side === 'r' ? 1 : -1) * (width / 2 + BROAD + 0.35);
  let run = [];
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long],
      steps = Math.max(1, Math.round(long / STEP));
    for (let k = i > 1 ? 1 : 0; k <= steps; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / steps - uz * out, az + ((bz - az) * k) / steps + ux * out],
        // on the inside of a bend, and by another street, it would stand on a road
        isFree =
          where(x, z) &&
          STREETS.every(other => awayFromLine(other.line, x, z) > other.width / 2 + BROAD + (other === street ? 0.2 : 0)) &&
          !onLots(x, z, 0.4) &&
          !isBuilt(x, z);
      if (isFree) run.push([x, z]);
      else {
        if (run.length > 3) yield run;
        run = [];
      }
    }
  }
  if (run.length > 3) yield run;
}

// Without the points that lie on the way from the last kept one to the next, within `slack` metres.
function straightened(line, slack) {
  const kept = [line[0]];
  for (let i = 1; i < line.length - 1; i++) {
    const passed = line.slice(line.indexOf(kept.at(-1)) + 1, i + 1);
    if (passed.some(([x, z]) => awayFromLine([kept.at(-1), line[i + 1]], x, z) > slack)) kept.push(line[i]);
  }
  return [...kept, line.at(-1)];
}

const FAR = { bar: 1.1, post: 6 }; // the rails of a stretch seen from afar, metres

// One stretch: its wall, its rails and the piers of its gates.
function buildStretch(line, { gate, pier, ...form }, isFar) {
  const faces = new CityFaces(),
    along = [0];
  line.slice(1).forEach(([x, z], i) => along.push(along[i] + Math.hypot(x - line[i][0], z - line[i][1])));
  const long = along.at(-1),
    count = Math.floor(long / gate),
    gates = Array.from({ length: count }, (_, i) => ((i + 0.5) * long) / count),
    at = metres => {
      const i = Math.max(
          1,
          along.findIndex(value => value >= metres),
        ),
        t = (metres - along[i - 1]) / (along[i] - along[i - 1]);
      return [0, 1].map(axis => line[i - 1][axis] + (line[i][axis] - line[i - 1][axis]) * t);
    },
    open = gates.map(middle => [middle - 0.7, middle + 0.7]),
    { solids } = buildIronFence(faces, { ...form, ...(isFar && FAR), line, open, heightAt: bareLand });
  if (!pier) return { parts: faces.parts(), solids };
  const { half, high, colour, cap } = pier;
  for (const metres of gates.flatMap(middle => [middle - 0.9, middle + 0.9])) {
    const [x, z] = at(Math.max(0, Math.min(long, metres)));
    faces.place({ x, y: bareLand(x, z), z, ax: 1, az: 0, nx: 0, nz: 1 });
    faces.use(SURFACE.stone, C(colour), 0.45, 3);
    faces.slab([-half, half], [-0.4, high], [-half, half], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(cap), 0.4, 3);
    faces.slab([-half - 0.04, half + 0.04], [high, high + 0.12], [-half - 0.04, half + 0.04], SIDE.all);
  }
  return { parts: faces.parts(), solids };
}

/** @returns {{ walls: { near: object, far: object, x: number, z: number }[], solids: object[] }} Each stretch as its faces from near by and from afar, its middle, and what bars the way. */
export function estateWalls() {
  const walls = [],
    solids = [];
  for (const row of WALLS)
    for (const whole of stretches(row))
      for (let i = 0; i < whole.length - 1; i += PIECE) {
        const line = whole.slice(i, i + PIECE + 1);
        if (line.length < 4) continue;
        const near = buildStretch(straightened(line, 0.03), FORMS[row.form], false),
          [x, z] = line[Math.floor(line.length / 2)];
        solids.push(...near.solids);
        walls.push({ near: near.parts, far: buildStretch(straightened(line, 0.15), FORMS[row.form], true).parts, x, z });
      }
  return { walls, solids };
}
