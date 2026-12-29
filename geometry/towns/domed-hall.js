/**
 * A hall under one dome, as people have built it for a dozen faiths and uses: four walls of rubble, a drum pierced by windows, a dome of lead sheets, and
 * where it has them a porch of arches under small domes and a slender tower with a gallery. It is a recipe of public parts: with other words it
 * is a small mosque, a church of a village by the sea, a bathhouse lit by the holes of its dome, or a tomb. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 4 });
 * domedHall(into, { wide: 10, porch: 3, tower: 19 }); // a small mosque
 * domedHall(into, { aside: 30, wide: 9, deep: 14, drumHigh: 3.4, ends: 'cross', tower: 0, wall: 0xd8cdb8 }); // a church
 * domedHall(into, { aside: 60, wide: 13, high: 4, drumHigh: 0, lights: 40, tower: 0, ends: 'none', parts: { walls: { windowWide: 0.3, windowHigh: 0.4 } } }); // a bathhouse
 * ```
 *
 * @level whole
 * @need a small mosque with its porch and minaret, a domed church, a bathhouse or a tomb
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { assemble, inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { FINIALS, finial } from './finial.js';
import { archway } from './gate-parts.js';
import { facePut } from './house-kit-frame.js';
import { uprightJoint } from './house-parts.js';
import { rubbleStorey } from './overhung-parts.js';
import { piercedDrum } from './pierced-drum.js';
import { columnStack } from './portico.js';
import { slenderTower } from './slender-tower.js';
import { shaded, stoneOf } from './stonework-parts.js';

const FLAT = facePut(0, 0, 0),
  LEAD = 0x767e83,
  GLASS = 0x8fa09a,
  IRON = 0x3a3632,
  THICK = 0.46, // metres: the wall over a porch's arches
  TIPS = [...FINIALS, 'none'];

/**
 * A dome of sheets of lead laid in gores, a seam between each two, on a round or a square wall; or, by its `arc`, a half-dome that leans on a wall behind it.
 * Joints: `top`, the tip of what stands on it.
 */
export const sheetDome = placedPart(
  'sheetDome',
  {
    wide: [null, 0.3, 200, 'm'], // null, as wide as what it stands on
    over: [0.12, -2, 5, 'm'], // how far it stands out beyond that
    high: [null, 0.1, 200, 'm'], // null, 0.44 of its width
    point: [0, 0, 1], // how far it rises to a point rather than a round
    arc: [1, 0.05, 1], // the share of its round that there is, about its front: 0.5 is a half-dome, open behind
    gores: [24, 6, 120],
    rows: [12, 3, 60],
    lights: [0, 0, 400], // round holes under thick glass, in rings
    ends: ['ball'], // of `finial`, or `none`
    endHigh: [null, 0.1, 20, 'm'], // null, by the dome
    eaves: [0.14, 0, 3, 'm'],
    vary: [0.07, 0, 1],
    roof: [null], // null, lead
    gilt: [0xb08d3e],
    stuff: ['metal'],
  },
  (into, own) => {
    if (!TIPS.includes(own.ends)) throw new Error(`sheetDome: a dome ends in ${TIPS.join(', ')}, not "${own.ends}"`);
    const wide = own.wide ?? (own.fits?.wide ?? 6) + 2 * own.over,
      high = own.high ?? wide * 0.44,
      radius = wide / 2,
      chance = mulberry32(own.seed),
      lead = paint(into, own.roof ?? LEAD),
      builder = into[own.stuff],
      { gores, rows } = own,
      // half its breadth and its height at a share of the way up its curve
      at = share => {
        const angle = (share * Math.PI) / 2;
        return [radius * Math.cos(angle) ** (1 + own.point * 0.35), high * Math.sin(angle) ** (1 - own.point * 0.1)];
      };
    inFrame(into, own, () => {
      if (own.eaves && own.arc === 1) into.stone.add(into.shapes.cyl16, dim(stoneOf(into, null), 1.04), ring(wide + 0.3, own.eaves));
      else if (own.eaves) rim();
      for (let k = 0; k < gores; k++) {
        const seam = dim(lead, 0.8);
        for (let j = 0; j < rows; j++) {
          const tone = shaded(lead, own.vary, chance),
            [from, to, next] = [0.02, 0.98, 1.02].map(step => ((k + step) / gores - 0.5) * own.arc);
          sheet(from, to, j, tone, 0);
          sheet(to, next, j, seam, 0.012);
        }
      }
      if (own.lights) holes();
    });
    const top = uprightJoint(own, [0, high, 0]);
    return own.ends === 'none' ? { top } : finial(into, { at: top.at, bone: own.bone, high: own.endHigh ?? 0.5 + wide * 0.08, ends: own.ends, gilt: own.gilt }); // prettier-ignore

    function ring(across, tall) {
      return (
        into.shapes &&
        uprightJoint({}, [0, -tall * 0.5, 0])
          .at.clone()
          .scale({ x: across, y: tall, z: across })
      );
    }
    // the stones under the edge of a part of a dome
    function rim() {
      const count = Math.max(4, Math.round(gores * own.arc * 0.75)),
        stone = dim(stoneOf(into, null), 1.04);
      for (let k = 0; k < count; k++) {
        const angle = ((k + 0.5) / count - 0.5) * own.arc * TAU;
        into.stone.box(Math.sin(angle) * radius, -own.eaves / 2, Math.cos(angle) * radius, ((own.arc * TAU) / count) * (radius + 0.15) + 0.02, own.eaves, 0.5, stone, angle); // prettier-ignore
      }
    }
    // the piece of a gore between two courses, its light by the curve of the dome
    function sheet(from, to, row, tone, out) {
      const corner = (turn, step) => {
          const angle = turn * TAU,
            [reach, up] = at(step / rows),
            [r0, u0] = at(Math.max(0, step - 0.5) / rows),
            [r1, u1] = at(Math.min(rows, step + 0.5) / rows),
            long = Math.hypot(r1 - r0, u1 - u0) || 1,
            [level, rise] = [(u1 - u0) / long, (r0 - r1) / long],
            [s, c] = [Math.sin(angle), Math.cos(angle)];
          return [s * (reach + out * level), up + out * rise, c * (reach + out * level), s * level, rise, c * level];
        },
        [a, b, d, e] = [corner(from, row), corner(to, row), corner(to, row + 1), corner(from, row + 1)];
      for (const point of row === rows - 1 ? [a, b, d] : [a, b, d, a, d, e]) builder.raw(...point, ...tone);
    }
    function holes() {
      const glass = paint(into, GLASS),
        rings = Math.max(1, Math.round(Math.sqrt(own.lights / 4)));
      let left = own.lights;
      for (let k = 0; k < rings && left > 0; k++) {
        const [reach, up] = at(0.3 + (0.62 * k) / rings),
          count = Math.min(left, Math.max(1, Math.round((own.lights * reach * 2) / (radius * rings * 1.15))));
        left -= count;
        for (let i = 0; i < count; i++) {
          const angle = ((i + (k % 2) / 2) / count) * TAU,
            size = Math.min(0.34, wide * 0.03);
          into.stone.box(
            Math.sin(angle) * reach,
            up - size * 0.4,
            Math.cos(angle) * reach,
            size * 1.5,
            size,
            size * 1.5,
            dim(lead, 0.7),
            angle,
          );
          into.glass.box(Math.sin(angle) * reach, up + size * 0.5, Math.cos(angle) * reach, size, size * 0.25, size, glass, angle);
        }
      }
    }
  },
);

/** A row of arches before a wall, its back on the joint, each bay under a little dome or all under a lean-to of tiles. Joints: `front`; and `solids`. */
export const domedPorch = placedPart(
  'domedPorch',
  {
    wide: [null, 1, 200, 'm'], // null, of the wall it leans on
    deep: [2.8, 0.5, 40, 'm'],
    high: [3.6, 1.5, 40, 'm'],
    bays: [3, 1, 40],
    pointed: [0.35, 0, 1],
    column: [0.3, 0, 4, 'm'], // how thick the columns are that carry the arches; 0 for piers of stone
    pier: [0.5, 0.1, 6, 'm'], // the stone between two arches
    domes: [true],
    stone: [null],
    roof: [null],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { deep, high, bays, pier, at, bone, seed } = own,
      wide = own.wide ?? own.fits?.wide ?? 8,
      bay = wide / bays,
      clear = bay - pier,
      spring = Math.max(0.6, high - 0.42 - clear * (0.5 + own.pointed * 0.36)),
      place = (x, up, z) => uprightJoint({ at, bone }, [x, up, z]).at,
      solids = [];
    for (let k = 0; k < bays; k++) {
      const x = (k - (bays - 1) / 2) * bay;
      if (own.column) overColumns(x, k);
      else archway(into, { at: place(x, 0, deep), bone, seed: seed + k, wide: bay, deep: 0.5, high, clear, spring, pointed: own.pointed, coping: 0.18, copingOut: 0.06, ringThick: 0.24, stones: 13, wall: own.stone, stone: own.stone, stuff: own.stuff, solid: false }); // prettier-ignore
      if (own.domes) sheetDome(into, { at: place(x, high + 0.12, deep / 2), bone, seed: seed + k, wide: Math.min(bay, deep) * 0.92, gores: 12, rows: 6, ends: 'none', roof: own.roof }); // prettier-ignore
    }
    for (let k = 0; own.solid && k <= bays; k++) solids.push(uprightJoint(own, [(k - bays / 2) * bay, 0, deep], { wide: pier, deep: 0.5 }));
    if (own.column) for (let k = 0; k <= bays; k++) column((k - bays / 2) * bay);
    inFrame(into, own, () => into[own.stuff].box(0, high - 0.1, deep / 2, wide, 0.24, deep + 0.3, stoneOf(into, own.stone)));
    return { front: uprightJoint(own, [0, 0, deep + 0.25], { wide }), solids };

    // the ring and the wall over one arch, from the capitals up, and the iron rod that ties its two feet
    function overColumns(x, k) {
      const stone = stoneOf(into, own.stone);
      inFrame(into, { at: place(x, 0, deep), bone, seed: seed + k }, () => {
        into.tools.archOpening(
          into[own.stuff],
          into[own.stuff],
          FLAT,
          stone,
          stone,
          0,
          spring,
          clear / 2,
          0,
          THICK,
          own.pointed,
          bay / 2,
          high,
        );
        for (const side of [-1, 1])
          into[own.stuff].box((side * (bay - pier / 2)) / 2, spring - 0.02, 0, pier / 2, 0.3, THICK - 0.02, stone);
        into.metal.box(0, spring + 0.02, 0, clear, 0.05, 0.05, paint(into, IRON));
      });
    }
    // a slim shaft on its base, with a capital that spreads to the breadth of the wall it carries
    function column(x) {
      const stone = stoneOf(into, own.stone),
        across = own.column,
        parts = [
          { width: across * 1.7, height: 0.16, box: true, shade: 1.02 },
          { width: across * 1.35, height: 0.1 },
          { width: across, height: spring - 0.62, shade: 1.08 },
          { width: across * 1.2, height: 0.06, shade: 0.95 },
          { width: across * 1.32, height: 0.12, shade: 1.03 },
          { width: across * 1.55, height: 0.1, shade: 0.97 },
          { width: Math.max(pier, across * 1.75), height: 0.1, box: true, shade: 1.05 },
        ];
      inFrame(into, { at: place(x, 0, deep), bone, seed }, () =>
        columnStack(into[own.stuff], 0, 0, 0, { parts, color: stone, shapes: into.shapes }),
      );
      inFrame(into, { at: place(x, 0, deep), bone, seed }, () => into[own.stuff].box(0, -1, 0, across * 2.2, 1.02, across * 2.2, stone));
    }
  },
);

/**
 * The rows of a domed hall, for `assemble`, as `domedHall` is told them.
 * @param {object} own Its words.
 * @returns {Object<string, object | null>} `walls`, `drum`, `dome`, `porch` and `tower`.
 */
const partsOf = own => {
  const { wide, high, wall, stuff, roof, drumHigh, lights, ends, porch, tower } = own,
    deep = own.deep ?? wide,
    span = Math.min(wide, deep) * 0.86,
towerOn = side => ({ part: slenderTower, on: 'walls.front', aside: side * (wide / 2 + own.towerWide * 0.5), ahead: -own.towerWide * 0.7, wide: own.towerWide, high: tower, foot: high * 0.8, balconies: own.balconies, head: tower * 0.2, cap: tower * 0.21, wall, roof }), // prettier-ignore
    corner = Math.min(wide, deep) - span + 0.5;
  return {
    walls: { part: rubbleStorey, wide, deep, high, wall, stuff, door: 1.5, doorHigh: 2.6, windowWide: 0.8, windowHigh: 1.7, sills: Math.min(9, high * 0.42), apart: 2.7, arched: true, sides: 1, bare: true, lit: 0, courses: own.courses },
    drum: drumHigh ? { part: piercedDrum, on: 'walls.eaves', wide: span, high: drumHigh, foot: 0, sunk: 0.2, wall, stuff, solid: false, openings: [{ up: drumHigh * 0.3, count: own.drumWindows, wide: 0.5, high: Math.min(1.5, drumHigh * 0.55), head: 'round' }] } : null, // prettier-ignore
    dome: { part: sheetDome, on: drumHigh ? 'drum.top' : 'walls.eaves', wide: span + 0.3, roof, lights, ends },
    ...(own.corners &&
      Object.fromEntries(
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], k) => [`corner${k}`, { part: sheetDome, on: 'walls.eaves', aside: (x * (wide - corner)) / 2, ahead: (z * (deep - corner)) / 2, wide: corner, high: corner * 0.5, gores: 8, rows: 4, up: 0.2, eaves: 0, roof, ends: 'none' }]), // prettier-ignore
      )),
    porch: porch ? { part: domedPorch, on: 'walls.front', wide, bays: porch, high: Math.min(high * 0.78, 4.4), roof } : null,
    tower: tower && own.towerSide !== 'left' ? towerOn(1) : null,
    leftTower: tower && own.towerSide !== 'right' ? towerOn(-1) : null,
  };
}; // prettier-ignore

/** The whole hall, its door to the front. Joints: `door`, before it; `dome`, its highest point; `gallery`, the tower's; and `solids`. */
export const domedHall = placedPart(
  'domedHall',
  {
    wide: [10, 2, 120, 'm'],
    deep: [null, 2, 120, 'm'], // null, as wide
    high: [5.6, 1.5, 60, 'm'], // of its walls
    drumHigh: [1.9, 0, 40, 'm'], // 0 for none
    drumWindows: [12, 0, 60],
    lights: [0, 0, 400], // the holes in its dome
    ends: ['crescent'], // of `sheetDome`
    porch: [0, 0, 12], // how many arches stand before its door
    tower: [0, 0, 120, 'm'], // how high the gallery of its tower is
    towerWide: [1.5, 0.4, 20, 'm'],
    balconies: [[1]], // of its tower, each at a share of its height
    corners: [true], // a little dome over each corner that the drum leaves
    towerSide: ['right'], // or `left`, as one looks out of its door, or `both`
    courses: [{ from: 1, every: 1.2, high: 0.26 }], // of brick in its walls; `{ whole: 0 }` for none
    wall: [null],
    roof: [null],
    stuff: ['rubble'],
    parts: [null], // what differs in one of its rows, by its name; null for the row leaves it out
  },
  (into, own) => {
    const made = assemble(into, partsOf(own), { at: own.at, bone: own.bone, seed: own.seed, ...own.parts }),
      towers = [made.tower, made.leftTower].filter(Boolean),
      deep = own.deep ?? own.wide,
      flat = own.high > 3 ? 0.24 : 0.16;
    // the cornice of the walls, and the sheets of lead that lie between it and the drum
    inFrame(into, own, () => {
      into.stone.box(0, own.high, 0, own.wide + 0.36, flat, deep + 0.36, stoneOf(into, null));
      into.metal.box(0, own.high + flat, 0, own.wide - 0.1, 0.12, deep - 0.1, paint(into, own.roof ?? LEAD));
    });
    return {
      door: made.porch?.front ?? made.walls.front,
      dome: made.dome?.top ?? made.walls.eaves,
      gallery: towers[0]?.gallery ?? made.walls.eaves,
      solids: [...made.walls.solids, ...(made.porch?.solids ?? []), ...towers.flatMap(({ solids }) => solids)],
    };
  },
);
