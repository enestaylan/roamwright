// A survey of the loose stones of a world, from its builders' own output and without a browser. A world gives its spaces and how one is raised:
//
//   import { runStoneSurvey } from 'roamwright/tools/stone-survey.mjs';
//   await runStoneSurvey({ argv, spacesOf: lands => (lands ? ['coast'] : ['cellar']), open: id => raise(id) });
//
// The words of `argv`:
//   [--lands] [--part=k/n] [--only=id,...] [--json=<file>] [--show=5]   raises the spaces and measures their stones
//   --table <file> [<file> ...] [--rows=40]                             one table of the saved parts, worst first
//
// A group is the stones of one kind that one space holds. Of each stone, as it was laid (its matrix, its shape, the ground under it):
//   spread   how many times larger the large ones (nine in ten are smaller) are than the small ones
//   evenness how even the spacing is: 1 is chance, 2.1 a perfect grid, under 1 heaped
//   kin      how many different shapes there are, and `flats`, the flat faces of a stone (a twentieth of its skin or more each)
//   sunk     the middle stone's share under its ground
//   hangs    the share of stones whose underside stands clear of the ground at some side, and that touch nothing else that holds them:
//            no other stone, no wall, quay or beam
//   splinter the share of which only a long thin end is to be seen: over three and a half times as long as it is wide
// What stands on something built (its whole body over the ground by more than its own size) is counted apart, and not judged.
import { readFileSync, writeFileSync } from 'node:fs';
import { GB } from '../geometry/builder/builder.js';
import { viewSource } from '../geometry/meshes/geometry-view.js';
import { MASS_KIND, stoneFamily } from '../geometry/stones/stone-family.js';

const MOST_JUDGED = 300; // stones of one group that are measured, taken evenly from all of it
const MOST_CORNERS = 480; // corners of one stone up to which its edges are laid on the ground too: a coarse stone has none on some sides
const ALONG = [0, 1 / 3, 2 / 3]; // where along an edge
const SEEN_CLEAR = 0.04; // metres and, for a large stone, the same share of its size: an underside this far up is seen
const SPLINTER = 3.5;

/** Points along the edges of triangles given corner by corner, or only some of the corners where they are many. */
function alongEdges(corners) {
  const points = [],
    count = corners.length / 3;
  if (count > MOST_CORNERS) {
    const step = Math.floor(count / (MOST_CORNERS / 3));
    for (let i = 0; i < count; i += step) points.push(corners[i * 3], corners[i * 3 + 1], corners[i * 3 + 2]);
    return points;
  }
  for (let i = 0; i < corners.length; i += 9)
    for (let c = 0; c < 9; c += 3)
      for (const w of ALONG) for (let k = 0; k < 3; k++) points.push(corners[i + c + k] * (1 - w) + corners[i + ((c + 3) % 9) + k] * w);
  return points;
}

/** The corners of a shape, few enough to lay each on the ground, its flat faces counted, and its own lowest and highest. */
const cornersKept = new WeakMap();
function cornersOf(geometry) {
  let kept = cornersKept.get(geometry);
  if (kept) return kept;
  const flat = geometry.index ? geometry.toNonIndexed() : geometry,
    points = alongEdges(flat.attributes.position.array);
  cornersKept.set(geometry, (kept = { points, flats: flatFaces(geometry) }));
  return kept;
}
function flatFaces(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry,
    p = flat.attributes.position,
    faces = [];
  let whole = 0;
  for (let i = 0; i < p.count; i += 3) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)],
      u = [p.getX(i + 1) - a[0], p.getY(i + 1) - a[1], p.getZ(i + 1) - a[2]],
      v = [p.getX(i + 2) - a[0], p.getY(i + 2) - a[1], p.getZ(i + 2) - a[2]],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      area = Math.hypot(...n);
    if (area < 1e-9) continue;
    whole += area;
    const unit = n.map(k => k / area),
      same = faces.find(f => f.n[0] * unit[0] + f.n[1] * unit[1] + f.n[2] * unit[2] > 0.995);
    if (same) same.area += area;
    else faces.push({ n: unit, area });
  }
  return faces.filter(f => f.area > whole * 0.05).length;
}

/** One stone as it lies: its size, its share in the ground, whether it hangs and whether only a thin end of it is seen. */
function lie({ geometry, corners, e: matrix }, ground) {
  const { points: ofShape, flats } = cornersOf(geometry),
    points = corners ?? ofShape,
    world = [];
  let low = Infinity,
    high = -Infinity,
    x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (let i = 0; i < points.length; i += 3) {
    const x = matrix[0] * points[i] + matrix[4] * points[i + 1] + matrix[8] * points[i + 2] + matrix[12],
      y = matrix[1] * points[i] + matrix[5] * points[i + 1] + matrix[9] * points[i + 2] + matrix[13],
      z = matrix[2] * points[i] + matrix[6] * points[i + 1] + matrix[10] * points[i + 2] + matrix[14];
    world.push([x, y, z]);
    low = Math.min(low, y);
    high = Math.max(high, y);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const x = (x0 + x1) / 2,
    z = (z0 + z1) / 2,
    under = ground(x, z),
    size = Math.max(x1 - x0, z1 - z0),
    seen = world.filter(p => p[1] > ground(p[0], p[2]) - 0.02);
  // the lowest corner toward each of eight sides, against the ground there: a side that is clear shows the stone's underside
  const sides = new Array(8).fill(Infinity);
  for (const [px, py, pz] of world) {
    const side = Math.floor(((Math.atan2(pz - z, px - x) / Math.PI + 1) / 2) * 8) % 8;
    if (Math.hypot(px - x, pz - z) > size * 0.22) sides[side] = Math.min(sides[side], py - ground(px, pz));
  }
  const clear = Math.max(...sides.filter(Number.isFinite), low - under);
  let thin = 1;
  if (seen.length > 3) {
    // how long what is seen is for its width, along the line it is longest on
    const mx = seen.reduce((s, p) => s + p[0], 0) / seen.length,
      mz = seen.reduce((s, p) => s + p[2], 0) / seen.length;
    let xx = 0,
      zz = 0,
      xz = 0;
    for (const p of seen) {
      xx += (p[0] - mx) ** 2;
      zz += (p[2] - mz) ** 2;
      xz += (p[0] - mx) * (p[2] - mz);
    }
    const mid = (xx + zz) / 2,
      off = Math.hypot((xx - zz) / 2, xz);
    thin = Math.sqrt((mid + off) / Math.max(1e-9, mid - off));
  }
  return {
    x,
    z,
    y: (low + high) / 2,
    size,
    flats,
    sunk: Math.min(1, Math.max(0, (under - low) / (high - low || 1))),
    clear,
    low,
    high,
    box: [x0, z0, x1, z1],
    off: low - under,
    thin,
    seen: seen.length,
  };
}

const middle = list => list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** What the stones of one group come to, and how badly it looks: 0 is without fault. `show` prints that many of the worst. */
function judge(space, kind, stones, ground, touched, show) {
  const step = Math.max(1, stones.length / MOST_JUDGED),
    judged = [];
  for (let i = 0; i < stones.length; i += step)
    judged.push({
      ...lie(stones[Math.floor(i)], ground),
      of: stones[Math.floor(i)],
    });
  const loose = judged.filter(s => Number.isFinite(s.off) && s.off < s.size * 1.1 && s.off > -8 * s.size),
    sizes = loose.map(s => s.size).sort((a, b) => a - b),
    spread = sizes.length ? sizes[Math.floor(sizes.length * 0.95)] / Math.max(1e-6, sizes[Math.floor(sizes.length * 0.05)]) : 0;
  let near = 0;
  const places = stones.map(s => [s.at[0], s.at[2]]),
    sample = places.filter((_, i) => i % Math.ceil(places.length / 200) === 0);
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const [x, z] of places) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  for (const [x, z] of sample) {
    let least = Infinity;
    for (const [px, pz] of places) if (px !== x || pz !== z) least = Math.min(least, Math.hypot(px - x, pz - z));
    near += least;
  }
  const evenness = places.length > 8 ? near / sample.length / (0.5 * Math.sqrt(((x1 - x0) * (z1 - z0)) / places.length)) : 0;
  const clear = loose.filter(s => s.clear > Math.max(SEEN_CLEAR, SEEN_CLEAR * s.size)),
    held = touched(clear),
    hanging = clear.filter(s => !held.has(s)),
    hang = hanging.length / (loose.length || 1),
    splinter = loose.filter(s => s.seen > 3 && s.thin > SPLINTER).length / (loose.length || 1),
    kin = new Set(stones.map(s => s.geometry)).size,
    flats = middle(loose.map(s => s.flats)),
    sunk = middle(loose.map(s => s.sunk)),
    count = Math.round(loose.length * step);
  if (show)
    for (const s of loose.filter(s => s.seen > 3 && s.thin > SPLINTER).slice(0, show))
      console.log(
        `${space} ${kind}: ${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.z.toFixed(1)}, ${s.size.toFixed(2)} m, seen ${s.thin.toFixed(1)} times as long as it is wide, sunk ${s.sunk.toFixed(2)}`,
      );
  if (show)
    for (const s of hanging.sort((a, b) => b.clear / b.size - a.clear / a.size).slice(0, show))
      console.log(
        `${space} ${kind}: ${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.z.toFixed(1)}, ${s.size.toFixed(2)} m, clear by ${s.clear.toFixed(2)} m, its foot ${s.off.toFixed(2)} m over the ground at its middle`,
      );
  // what is seen of a fault grows with how many there are, and slowly
  const weight = Math.log2(1 + count),
    fault =
      3 * hang +
      4 * splinter +
      (kin < 3 && count > 6 ? 1.2 : 0) +
      (flats < 4 ? 0.8 : 0) +
      (sunk < 0.15 ? 0.8 : 0) +
      (spread < 2.5 ? 0.7 : 0);
  return {
    space,
    kind,
    count,
    built: Math.round((judged.length - loose.length) * step),
    spread: +spread.toFixed(1),
    evenness: +evenness.toFixed(2),
    kin,
    flats,
    sunk: +sunk.toFixed(2),
    hangs: +hang.toFixed(2),
    splinter: +splinter.toFixed(2),
    worst: count ? +(weight * fault).toFixed(1) : 0,
  };
}

const IN_PLACE = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const placedBy = elements => ({
  e: Float64Array.from(elements),
  at: [elements[12], elements[13], elements[14]],
});
/** One stone of a merged mesh, its corners in the world and its place their middle. */
function builtStone(mesh, from, to, geometry) {
  const e = mesh.matrixWorld.elements,
    p = mesh.geometry.attributes.position.array,
    corners = [],
    at = [0, 0, 0];
  for (let i = from; i < to; i += 3)
    for (let k = 0; k < 3; k++) {
      const value = e[k] * p[i] + e[k + 4] * p[i + 1] + e[k + 8] * p[i + 2] + e[k + 12];
      corners.push(value);
      at[k] += (value * 3) / (to - from);
    }
  return { corners: alongEdges(corners), geometry, e: IN_PLACE, at };
}

const TOUCH = 0.06, // metres: nearer than this two things touch
  BUILT_OVER = 0.35, // metres over the ground from which a thing is no part of the ground's own mesh, which cuts its corners on a slope
  CELL = 3; // metres of the grid the hanging stones are looked up in
/**
 * Which of these stones another thing holds: some triangle over the ground, not its own, that comes to its lower half.
 * A triangle is taken by the box about it, so that what lies near by a hand's breadth counts as well.
 */
function heldBy(group, ground, stones) {
  const held = new Set(),
    cells = new Map();
  for (const s of stones)
    for (let i = Math.floor(s.box[0] / CELL); i <= Math.floor(s.box[2] / CELL); i++)
      for (let j = Math.floor(s.box[1] / CELL); j <= Math.floor(s.box[3] / CELL); j++) {
        const key = i + ',' + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(s);
      }
  if (!stones.length) return held;
  const corner = new Float64Array(9);
  const tryTriangle = (mesh, instance, from) => {
    const [x0, x1] = [Math.min(corner[0], corner[3], corner[6]), Math.max(corner[0], corner[3], corner[6])],
      [y0, y1] = [Math.min(corner[1], corner[4], corner[7]), Math.max(corner[1], corner[4], corner[7])],
      [z0, z1] = [Math.min(corner[2], corner[5], corner[8]), Math.max(corner[2], corner[5], corner[8])];
    if (x1 - x0 > 60 || z1 - z0 > 60) return; // a sheet of sea or sky
    let over; // whether it stands over the ground, asked once and only when it is near a stone
    for (let i = Math.floor((x0 - TOUCH) / CELL); i <= Math.floor((x1 + TOUCH) / CELL); i++)
      for (let j = Math.floor((z0 - TOUCH) / CELL); j <= Math.floor((z1 + TOUCH) / CELL); j++)
        for (const s of cells.get(i + ',' + j) ?? []) {
          if (held.has(s) || (s.of.mesh === mesh && s.of.instance === instance && (instance >= 0 || (from >= s.of.from && from < s.of.to))))
            continue;
          if (x0 > s.box[2] + TOUCH || x1 < s.box[0] - TOUCH || z0 > s.box[3] + TOUCH || z1 < s.box[1] - TOUCH) continue;
          if (y0 > (s.low + s.high) / 2 || y1 < s.low - TOUCH) continue;
          over ??=
            (corner[1] + corner[4] + corner[7]) / 3 -
              ground((corner[0] + corner[3] + corner[6]) / 3, (corner[2] + corner[5] + corner[8]) / 3) >
            BUILT_OVER;
          if (over) held.add(s);
        }
  };
  group.traverse(mesh => {
    const position = mesh.isMesh && mesh.geometry?.attributes.position;
    // a shape whose corners lie only on the graphics card (sparks, embers) cannot be read here, and holds nothing up
    if (!position || position.isGLBufferAttribute || mesh.geometry.index?.isGLBufferAttribute) return;
    const index = mesh.geometry.index,
      count = index ? index.count : position.count,
      at = mesh.matrixWorld.clone();
    for (let one = 0; one < (mesh.isInstancedMesh ? mesh.count : 1); one++) {
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(one, at);
        at.premultiply(mesh.matrixWorld);
        if (!cells.has(Math.floor(at.elements[12] / CELL) + ',' + Math.floor(at.elements[14] / CELL))) continue;
      }
      const e = at.elements;
      for (let t = 0; t + 2 < count; t += 3) {
        for (let c = 0; c < 3; c++) {
          const v = index ? index.getX(t + c) : t + c,
            [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)];
          for (let k = 0; k < 3; k++) corner[c * 3 + k] = e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12];
        }
        tryTriangle(mesh, mesh.isInstancedMesh ? one : -1, t * 3);
      }
    }
  });
  return held;
}

/**
 * Raises one space and judges each kind of stone it holds.
 *
 * @param {string} space Its id, for the rows.
 * @param {() => Promise<{ group?: object, groundAt: (x: number, z: number) => number, release: () => void }>} open Raises it: what is drawn of it
 *   and the ground a visitor stands on.
 * @param {{ show?: number }} [options] `show`: prints that many of the stones that hang the furthest, and of the splinters.
 * @returns {Promise<object[]>} A row for each kind, `worst` the higher the worse it looks.
 */
export async function surveyStones(space, open, { show = 0 } = {}) {
  const stones = new Map(),
    note = ({ kind }, stone) => {
      if (!stones.has(kind)) stones.set(kind, []);
      stones.get(kind).push(stone);
    },
    merged = new WeakMap(), // the positions a builder handed on -> its stones' ranges, kinds and shapes
    { addStone, addShape, parts } = GB.prototype;
  GB.prototype.addStone = function (kin, color, transform) {
    const kind = stoneFamily(kin[0]).kind;
    if (kind !== MASS_KIND) this.noting = shape => (this.stoneKinds ??= []).push({ kind, shape }); // a mass is no loose stone
    return addStone.call(this, kin, color, transform);
  };
  GB.prototype.addShape = function (geometry, color, transform) {
    this.noting?.(geometry);
    this.noting = null;
    return addShape.call(this, geometry, color, transform);
  };
  GB.prototype.parts = function (...options) {
    const made = parts.apply(this, options);
    if (this.stones)
      merged.set(made.position, {
        stones: this.stones,
        kinds: this.stoneKinds,
      });
    return made;
  };
  let opened;
  try {
    opened = await open();
  } finally {
    Object.assign(GB.prototype, { addStone, addShape, parts });
  }
  opened.group?.updateMatrixWorld?.(true);
  opened.group?.traverse(mesh => {
    const built = merged.get(mesh.geometry?.attributes.position?.array);
    if (built)
      for (let s = 0; s < built.stones.length; s += 2)
        note(built.kinds[s / 2], {
          ...builtStone(mesh, built.stones[s], built.stones[s + 1], built.kinds[s / 2].shape),
          mesh,
          from: built.stones[s],
          to: built.stones[s + 1],
          instance: -1,
        });
    if (!mesh.isInstancedMesh || !mesh.count) return;
    const { kind } = stoneFamily(mesh.geometry),
      byHand = !kind && /cosahedron|odecahedron/.test(mesh.geometry.type) && !mesh.geometry.parameters.detail;
    if ((!kind && !byHand) || kind === MASS_KIND) return;
    const at = mesh.matrixWorld.clone();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, at);
      note(
        { kind: kind ?? 'by hand' },
        {
          geometry: viewSource(mesh.geometry) ?? mesh.geometry,
          ...placedBy(at.premultiply(mesh.matrixWorld).elements),
          mesh,
          instance: i,
        },
      );
    }
  });
  const kept = new Map(),
    ground = (x, z) => {
      const key = Math.round(x * 20) + ',' + Math.round(z * 20);
      let y = kept.get(key);
      if (y === undefined) kept.set(key, (y = opened.groundAt(x, z)));
      return y;
    };
  const touched = list => (opened.group ? heldBy(opened.group, ground, list) : new Set()),
    rows = [...stones].map(([kind, list]) => judge(space, kind, list, ground, touched, show));
  opened.release();
  return rows;
}

const COLUMNS = ['space', 'kind', 'count', 'built', 'spread', 'evenness', 'kin', 'flats', 'sunk', 'hangs', 'splinter', 'worst'];
function table(files, rows) {
  const all = files.flatMap(file => JSON.parse(readFileSync(file, 'utf8'))).sort((a, b) => b.worst - a.worst);
  const share = (key, over) => all.filter(r => r[key] > over).length;
  console.log(`${all.length} groups in ${new Set(all.map(r => r.space)).size} spaces, ${all.reduce((s, r) => s + r.count, 0)} stones;`);
  console.log(`groups with more than one in ten hanging: ${share('hangs', 0.1)}, splinters: ${share('splinter', 0.1)},`);
  console.log(
    `of one or two shapes: ${all.filter(r => r.kin < 3 && r.count > 6).length}, without flat faces: ${all.filter(r => r.flats < 4).length}, of one size: ${all.filter(r => r.spread < 2.5 && r.count > 6).length}\n`,
  );
  console.log(`| ${COLUMNS.join(' | ')} |\n|${COLUMNS.map(() => ' --- |').join('')}`);
  for (const row of all.slice(0, rows)) console.log(`| ${COLUMNS.map(key => row[key]).join(' | ')} |`);
}

/**
 * The survey as its command runs it.
 *
 * @param {object} world
 * @param {string[]} world.argv The words.
 * @param {(lands: boolean) => Promise<string[]> | string[]} world.spacesOf The ids of the lands one flies over, or of every other space.
 * @param {(space: string) => ReturnType<Parameters<typeof surveyStones>[1]>} world.open Raises a space by its id.
 * @returns {Promise<boolean>} Whether every space could be raised.
 */
export async function runStoneSurvey({ argv, spacesOf, open }) {
  const args = Object.fromEntries(argv.map(arg => arg.replace(/^--/, '').split('=')));
  if ('table' in args) {
    table(
      argv.filter(arg => !arg.startsWith('--')),
      +(args.rows ?? 40),
    );
    return true;
  }
  const [part, parts] = (args.part ?? '1/1').split('/').map(Number),
    mine = args.only ? args.only.split(',') : (await spacesOf('lands' in args)).filter((_, i) => i % parts === part - 1),
    rows = [];
  let all = true;
  for (const space of mine)
    try {
      rows.push(...(await surveyStones(space, () => open(space), { show: +(args.show ?? 0) })));
    } catch (error) {
      console.error(`${space}: ${error.message}`);
      all = false;
    }
  if (args.json) writeFileSync(args.json, JSON.stringify(rows, null, 1));
  else for (const row of rows.sort((a, b) => b.worst - a.worst)) console.log(COLUMNS.map(key => row[key]).join('\t'));
  console.log(`${mine.length} spaces, ${rows.length} groups of stones`);
  return all;
}
