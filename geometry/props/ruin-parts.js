/**
 * What is left of a building: a wall laid in courses and broken down as far as it is told, and the four walls of a house round its floor (what
 * is left of a column is in column-ruins.js). The wall is dressed stone, brick or mud by its `course`, `block` and colours.
 *
 * ```js
 * import { brokenWall } from 'roamwright/geometry/props/ruin-parts.js';
 *
 * brokenWall(into, { long: 8, high: 3.2, fallen: 0.5, openings: [[3, 4.4, 0, 2.2]] }); // a doorway 1.4 m wide, 3 m from its left end
 * ```
 *
 * @level part
 * @need a broken wall, a house without its roof
 * @module
 */
import * as THREE from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { stones } from './rock-parts.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

/** The stone of a ruin that is told no other. */
export const LIMESTONE = 0xa99a80;
const EDGE = 0.7; // how far an eased edge looks away from its face

// What a wall takes, which a house shell hands on to its four.
const MASONRY = {
  high: [2.8, 0.1, 60, 'm'], // as it stood
  thick: [0.55, 0.05, 20, 'm'],
  fallen: [0.45, 0, 1], // how far it has come down: 0 whole, 1 to its lowest courses
  course: [0.34, 0.03, 5, 'm'],
  block: [0.8, 0.05, 12, 'm'], // how long a block is, about
  joint: [0.02, 0, 0.5, 'm'], // between two blocks
  ease: [0.022, 0, 0.5, 'm'], // how much of their edges has worn off
  proud: [0.02, 0, 1, 'm'], // how much farther out one block may stand than the next
  stone: [LIMESTONE], // a colour, or a list of them
  mottled: [0.09, 0, 0.5],
  charred: [0, 0, 1], // how black the fire left it
  damp: [0.25, 0, 1], // how dark it is at its foot
  dampTo: [0.6, 0.05, 60, 'm'], // and how far up that goes: a wall that stands in the sea
  founded: [0.3, 0, 20, 'm'], // how far it goes into the ground
  litter: [4, 0, 40], // blocks at its foot, to a metre of it
  stuff: ['stone'],
};

// How high a wall still stands at `share` of its length: highest near its ends, where another wall held it, and torn between.
function crest(chance, fallen) {
  const waves = [1.3, 2.9, 6.1, 11].map(turns => [turns, chance() * TAU]),
    [left, right] = [chance(), chance()];
  return share => {
    const torn = waves.reduce(
        (sum, [turns, phase], i) => sum + Math.sin(share * turns * TAU * 0.5 + phase) * [0.42, 0.3, 0.17, 0.11][i],
        0,
      ),
      held = Math.max(sstep(0.34, 0, share) * (0.5 + 0.5 * left), sstep(0.66, 1, share) * (0.5 + 0.5 * right));
    return clamp(1 - fallen * (0.62 + 0.5 * torn) * (1.15 - 0.6 * held), 0.05, 1);
  };
}

// One face of a block, its edges taken off: `spot(across, up, out)` says where a point of it lies, `way` likewise which way it looks.
function face(sheet, [x0, x1, y0, y1], out, ease, tone, spot, way, sharp) {
  const first = sheet.corners.length,
    ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], // prettier-ignore
    [middle, height] = [(x0 + x1) / 2, (y0 + y1) / 2];
  if (!sharp)
    for (const [x, y] of ring) sheet.corners.push([...spot(x, y, out - ease), ...way(Math.sign(x - middle) * EDGE, Math.sign(y - height) * EDGE, 1), tone.map(k => k * 0.86)]); // prettier-ignore
  const inner = sheet.corners.length;
  for (const [x, y] of ring) {
    const by = sharp ? 0 : ease;
    sheet.corners.push([...spot(x - Math.sign(x - middle) * by, y - Math.sign(y - height) * by, out), ...way(0, 0, 1), tone]);
  }
  sheet.triangles.push(inner, inner + 1, inner + 2, inner, inner + 2, inner + 3);
  if (!sharp)
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      sheet.triangles.push(first + i, first + next, inner + next, first + i, inner + next, inner + i);
    }
}

/**
 * A wall of blocks along x, broken down as far as it is told, or at its ends alone. No block hangs over a gap: each lies on others, or is the lintel of an opening. Joints: `ends`,
 * two; `foot`, the ground before it and behind it; `solids`, the stretches of it that stand, each with how high.
 */
export const brokenWall = definePart(
  'brokenWall',
  {
    long: [6, 0.3, 400, 'm'],
    openings: [[]], // `[from, to, sill, top]` each, metres from its left end and from the ground
    torn: [[0, 0]], // metres over which its left and its right end have broken down in steps, from its whole height to its footing: a breach
    ...MASONRY,
  },
  (into, own) => {
    const {
        long,
        openings,
        torn,
        joint,
        proud,
        high,
        thick,
        fallen,
        course,
        block,
        mottled,
        charred,
        damp,
        dampTo,
        founded,
        litter,
        stuff,
        detail,
        seed,
      } = own,
      chance = mulberry32(seed),
      tones = [own.stone].flat(),
      coarse = [1, 1.5, 3][detail], // from afar, fewer and larger blocks
      [step, reach] = [course * coarse, block * coarse],
      whole = crest(chance, fallen),
      stands = share => whole(share) * Math.min(...torn.map((far, i) => (far ? clamp((Math.abs(i - share) * long) / far, 0, 1) : 1))),
      half = long / 2,
      sheet = { corners: [], triangles: [] },
      cores = [],
      solids = [],
      open = (x, y) => openings.some(([from, to, sill, top]) => x > from && x < to && y > sill && y < top),
      put = (from, to, low, top, { bareTop, bareLeft, bareRight }) => {
        const soot = charred * (0.45 + 0.55 * chance()) * sstep(-0.3, 0.6, low / high + chance() * 0.4),
          bright = (0.93 + 0.12 * chance()) * (1 - damp * sstep(dampTo, -0.1, low)) * (1 - 0.88 * soot),
          tone = C(tones.length > 1 ? pickR(chance, tones) : tones[0], mottled, chance).map(value => value * bright),
          loose = bareTop && chance() < 0.35 && (fallen > 0 || top < rows.at(-1).top) ? 0.12 : 0, // lying askew on the broken edge
          [front, back] = [0, 1].map(
            () => thick / 2 - proud * chance() * Math.min(1, course * 3) + loose * Math.min(thick, 4) * (chance() - 0.5),
          ),
          skew = loose * (chance() - 0.5) * 0.6,
          ease = Math.min(own.ease, step * 0.12),
          box = [from + joint / 2 - half, to - joint / 2 - half, low + joint / 2, top - joint / 2],
          middle = (box[0] + box[1]) / 2,
          swing = (x, z) => [x, z + (x - middle) * skew];
        face(sheet, box, front, ease, tone, (x, y, z) => { const [a, b] = swing(x, z); return [a, y, b]; }, (x, y, z) => [x, y, z], detail > 0); // prettier-ignore
        face(sheet, [-box[1], -box[0], box[2], box[3]], back, ease, tone, (x, y, z) => { const [a, b] = swing(-x, -z); return [a, y, b]; }, (x, y, z) => [-x, y, -z], detail > 0); // prettier-ignore
        const sides = [-back, front, box[2], box[3]];
        if (bareTop) face(sheet, [box[0], box[1], -front, back], box[3], ease, tone.map(value => value * 1.08), (x, z, y) => { const [a, b] = swing(x, -z); return [a, y, b]; }, (x, z, y) => [x, y, -z], true); // prettier-ignore
        if (bareRight) face(sheet, [-sides[1], -sides[0], box[2], box[3]], box[1], ease, tone, (z, y, x) => [x, y, -z + (box[1] - middle) * skew], (z, y, x) => [x, y, -z], true); // prettier-ignore
        if (bareLeft) face(sheet, sides, -box[0], ease, tone, (z, y, x) => [-x, y, z + (box[0] - middle) * skew], (z, y, x) => [-x, y, z], true); // prettier-ignore
      };
    let below = [[0, long]];
    const rows = [];
    for (let low = -founded, row = 0; low < high - step * 0.3; low += step, row++) {
      const top = Math.min(high, low + step),
        level = (low + top) / 2,
        laid = [];
      // it is cut at the sides of its openings, and the block just over one spans it
      const cuts = [0, long];
      for (const [from, to, sill, over] of openings) {
        if (level > sill && level < over) cuts.push(from, to);
        else if (level > over && level - step < over) cuts.push(Math.max(0, from - step * 0.8), Math.min(long, to + step * 0.8));
      }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c++) {
        const [start, end] = [cuts[c], cuts[c + 1]],
          middle = (start + end) / 2;
        if (end - start < 0.02 || open(middle, level)) continue;
        const lintel = openings.some(([from, to, , over]) => level > over && level - step < over && middle > from && middle < to);
        for (let from = start, first = true; from < end - 0.01; first = false) {
          let to = lintel ? end : from + reach * (0.72 + 0.56 * chance()) * (first && row % 2 ? 0.55 : 1);
          if (end - to < reach * 0.35) to = end;
          const rests = below.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
          // what is under the ground always lies there; a lintel falls only when a jamb of it has gone
          if (row === 0 || (level < high * stands((from + to) / 2 / long) && (lintel ? rests >= step * 0.8 : rests * 1.6 > to - from)))
            laid.push([from, to]);
          from = to;
        }
      }
      rows.push({ low, top, laid });
      below = laid;
    }
    for (const [i, { low, top, laid }] of rows.entries()) {
      const over = rows[i + 1]?.laid ?? [];
      let run = null;
      for (const [k, [from, to]] of laid.entries()) {
        const covered = over.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
        if (top > 0)
          put(from, to, Math.max(low, -founded), top, {
            bareTop: covered < (to - from) * 0.98,
            bareLeft: !(laid[k - 1]?.[1] > from - 0.01),
            bareRight: !(laid[k + 1]?.[0] < to + 0.01),
          });
        if (run && run[1] > from - 0.01) run[1] = to;
        else cores.push((run = [from, to, low, top]));
      }
    }
    within(into, stuff, own, builder => {
      writeShared(builder, sheet.corners, sheet.triangles, [1, 1, 1]);
      // the dark of the joints
      const dark = C(tones[0]).map(value => value * 0.4 * (1 - 0.8 * charred));
      if (detail < 2) {
        // and of the bed between two courses, which would let the light through
        for (const [from, to, , top] of cores)
          for (const [start, end, low] of cores) {
            const [left, right] = [Math.max(from, start) + 0.02, Math.min(to, end) - 0.02];
            if (top > 0 && Math.abs(low - top) < 1e-6 && right > left)
              builder.box((left + right) / 2 - half, top - 0.05, 0, right - left, 0.1, thick * 0.7, dark);
          }
        for (const [from, to, low, top] of cores)
          if (top > 0)
            builder.box(
              (from + to) / 2 - half,
              Math.max(low, -0.05),
              0,
              to - from - 0.04,
              Math.min(top - low, top + 0.05) - 0.04,
              thick * 0.72,
              dark,
            );
      }
    });
    for (let from = 0, i = 0; i < 24; i++) {
      // where a walker is stopped: the stretches higher than his knee
      const to = ((i + 1) / 24) * long,
        tallest = rows.reduce(
          (most, { top, laid }) =>
            top < 2 && laid.some(([a, b]) => a < to - 0.02 && b > to - long / 24 + 0.02) ? Math.max(most, top) : most,
          0,
        ),
        last = solids.at(-1);
      if (tallest > 0.5 && !open(to - long / 48, 0.6)) {
        if (last && Math.abs(last.to - from) < 1e-6) last.to = to;
        else solids.push({ from, to });
      }
      from = to;
    }
    const inner = own.at?.clone().invert(),
      spot = new THREE.Vector3();
    if (litter && detail < 2 && fallen > 0)
      stones(into, {
        at: own.at,
        bone: own.bone,
        detail,
        seed: seed + 5,
        made: 'block',
        count: Math.max(1, Math.round(long * litter * (0.4 + fallen))),
        wide: long * 1.02,
        deep: thick + 1.1 + high * 0.35,
        least: course * 0.55,
        most: Math.min(block, course * 2.4),
        stone: tones.map(tone => (typeof tone === 'number' ? new THREE.Color(tone).multiplyScalar(1 - 0.75 * charred).getHex() : tone)),
        mottled: mottled + 0.04,
        // none within the wall itself, and none in the way of its doors
        keeps: (x, z) => {
          const { x: along, z: out } = inner ? spot.set(x, 0, z).applyMatrix4(inner) : spot.set(x, 0, z),
            blocked = openings.some(([from, to, sill]) => sill < 0.3 && along + half > from - 0.2 && along + half < to + 0.2);
          return Math.abs(out) < thick * 0.6 || blocked ? 0 : 1;
        },
      });
    return {
      ends: [-1, 1].map(side => standAt(own, [side * half, 0, 0], thick, thick, { turn: (side * Math.PI) / 2 })),
      foot: [0, Math.PI].map(turn => standAt(own, [0, 0, (turn ? -1 : 1) * (thick / 2 + 0.6)], long, 1.2, { turn })),
      solids: solids.map(({ from, to }) => standAt(own, [(from + to) / 2 - half, 0, 0], to - from, thick)),
    };
  },
);

/** The walls of a house that has lost its roof, round its floor, a door in the front. Joints: `floor`, `door`, and the `solids` of its walls. */
export const houseShell = definePart(
  'houseShell',
  {
    wide: [7, 0.5, 200, 'm'],
    deep: [5.5, 0.5, 200, 'm'],
    door: [1.2, 0, 20, 'm'], // how wide, 0 for none
    doorHigh: [2.1, 0.2, 20, 'm'],
    doorAside: [null, -100, 100, 'm'], // how far to the right of the middle; by chance if not said
    windows: [2, 0, 40], // in each storey, in its side walls and at the back; at the front too, where it has no door
    storeys: [1, 1, 40], // rows of them over each other
    gloom: [0, 0, 1], // how much of its height is dark inside, so that its windows are black holes from afar: for one nobody walks into
    ...MASONRY,
  },
  (into, own) => {
    const { wide, deep, door, doorHigh, doorAside, windows, storeys, gloom, high, thick, block, stone, stuff, seed, detail } = own,
      tall = high / storeys,
      chance = mulberry32(seed),
      aside = doorAside ?? (chance() - 0.5) * Math.max(0, wide - door - 2) * 0.6,
      frame = own.at ?? new THREE.Matrix4(),
      words = Object.fromEntries(Object.keys(MASONRY).map(word => [word, own[word]])),
      solids = [];
    // the front and the back run the whole breadth, the sides stand between them
    [
      [0, wide, deep / 2 - thick / 2],
      [Math.PI, wide, deep / 2 - thick / 2],
      [Math.PI / 2, deep - thick * 2, wide / 2 - thick / 2],
      [-Math.PI / 2, deep - thick * 2, wide / 2 - thick / 2],
    ].forEach(([turn, long, out], side) => {
      // prettier-ignore
      const openings = [];
      if (side === 0 && door) openings.push([long / 2 + aside - door / 2, long / 2 + aside + door / 2, -1, doorHigh]);
      const nth = door ? side - 1 : side, // of the sides that have windows
        sides = door ? 3 : 4;
      for (let i = nth; nth >= 0 && i < windows; i += sides) {
        const middle = (long * (Math.floor(i / sides) + 0.5)) / Math.ceil((windows - nth) / sides);
        for (let storey = 0; storey < storeys; storey++)
          openings.push([middle - block * 0.55, middle + block * 0.55, tall * (storey + 0.38), tall * (storey + 0.68)]);
      }
      solids.push(
        ...brokenWall(into, {
          ...words,
          at: frame.clone().multiply(TRS(Math.sin(turn) * out, 0, Math.cos(turn) * out, 1, 1, 1, turn)),
          bone: own.bone,
          detail,
          seed: seed + side * 101,
          long,
          openings,
        }).solids,
      );
    });
    if (gloom)
      within(into, stuff, own, builder => {
        const [across, along] = [wide, deep].map(metres => metres - thick * 2 - 0.1);
        builder.box(0, 0, 0, across, high * gloom, along, C([stone].flat()[0]).map(value => value * 0.1)); // prettier-ignore
      });
    return {
      floor: standAt(own, [0, 0, 0], wide - thick * 2, deep - thick * 2),
      door: standAt(own, [aside, 0, deep / 2], door, thick, { high: doorHigh }),
      solids,
    };
  },
);

/** Roof beams as they came down, one end still up on what they hit. Joint: `beams`, one by one. */
export const beamHeap = definePart(
  'beamHeap',
  {
    count: [4, 1, 60],
    long: [3.4, 0.2, 60, 'm'],
    thick: [0.16, 0.02, 3, 'm'],
    wide: [2.6, 0, 60, 'm'], // over how much ground they lie
    raised: [1.1, 0, 30, 'm'], // how high the ends that are still up are
    sunk: [0.03, 0, 5, 'm'], // how far the others lie in the ground, or in what covers it
    charred: [0.4, 0, 1],
    wood: [0x5a4632],
  },
  (into, own) => {
    const { count, long, thick, wide, raised, sunk, charred, wood, detail, seed } = own,
      chance = mulberry32(seed + 77),
      beams = [];
    for (let i = 0; i < count; i++) {
      const reach = long * (0.6 + 0.4 * chance()),
        up = i % 3 === 2 ? 0 : raised * (0.4 + 0.6 * chance()),
        turn = chance() * TAU,
        tilt = Math.asin(Math.min(0.9, up / reach)),
        [x, z] = [(chance() - 0.5) * wide, (chance() - 0.5) * wide],
        lying = TRS(x, up / 2 + thick / 2 - sunk, z, 1, 1, 1, turn).multiply(new THREE.Matrix4().makeRotationZ(tilt));
      within(into, 'wood', { at: own.at ? own.at.clone().multiply(lying) : lying, bone: own.bone }, builder =>
        timber(
          builder,
          [-reach / 2, 0, 0],
          [reach / 2, 0, 0],
          { wide: thick, thick: thick * 0.9, ease: detail ? 0 : 0.012, seed: seed + i, step: detail ? Infinity : 0.5 },
          C(wood, 0.08, chance).map(value => value * (1 - 0.8 * charred)),
        ),
      );
      beams.push(standAt(own, [x, up / 2, z], undefined, undefined, { turn }));
    }
    return { beams };
  },
);
