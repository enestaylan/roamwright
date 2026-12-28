/**
 * A hall under one dome, as people have built it for a dozen faiths and uses: four walls of rubble, a drum pierced by windows, a dome of lead sheets, and
 * where it has them a porch of arches under small domes and a slender tower with a gallery. It is a recipe of public parts (`DOMED_HALL`): with other words it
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
import { archway } from './gate-parts.js';
import { greatTower } from './great-tower.js';
import { uprightJoint } from './house-parts.js';
import { rubbleStorey } from './overhung-parts.js';
import { piercedDrum } from './pierced-drum.js';
import { shaded, stoneOf } from './stonework-parts.js';

const LEAD = 0x767e83,
  TIPS = ['ball', 'crescent', 'cross', 'none'];

/** A dome of sheets of lead laid in gores, a seam between each two, on a round or a square wall. Joints: `top`, the tip of what stands on it. */
export const sheetDome = placedPart(
  'sheetDome',
  {
    wide: [null, 0.3, 200, 'm'], // null, as wide as what it stands on
    over: [0.12, -2, 5, 'm'], // how far it stands out beyond that
    high: [null, 0.1, 200, 'm'], // null, 0.44 of its width
    point: [0, 0, 1], // how far it rises to a point rather than a round
    gores: [24, 6, 120],
    rows: [12, 3, 60],
    lights: [0, 0, 400], // round holes under thick glass, in rings
    ends: ['ball'], // or `crescent`, `cross`, `none`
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
      if (own.eaves) into.stone.add(into.shapes.cyl16, dim(stoneOf(into, null), 1.04), ring(wide + 0.3, own.eaves));
      for (let k = 0; k < gores; k++) {
        const seam = dim(lead, 0.8);
        for (let j = 0; j < rows; j++) {
          const tone = shaded(lead, own.vary, chance),
            [from, to] = [(k + 0.02) / gores, (k + 0.98) / gores];
          sheet(from, to, j, tone, 0);
          sheet(to, (k + 1.02) / gores, j, seam, 0.012);
        }
      }
      if (own.lights) holes();
      tip();
    });
    const up = own.ends === 'none' ? high : high + (own.endHigh ?? 0.5 + wide * 0.08);
    return { top: uprightJoint(own, [0, up, 0]) };

    function ring(across, tall) {
      return (
        into.shapes &&
        uprightJoint({}, [0, -tall * 0.5, 0])
          .at.clone()
          .scale({ x: across, y: tall, z: across })
      );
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
      const glass = paint(into, 0x8fa09a),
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
    function tip() {
      if (own.ends === 'none') return;
      const tall = own.endHigh ?? 0.5 + wide * 0.08,
        gilt = paint(into, own.gilt),
        put = (across, up, share, deep = across) => into.metal.box(0, high + tall * up, 0, tall * across, tall * share, tall * deep, gilt);
      into.metal.add(into.shapes.cyl6, gilt, rod(0.035 * tall, -0.06 * tall, tall));
      for (const [up, size] of [[0.22, 0.2], [0.44, 0.13]]) into.metal.add(into.shapes.sph, gilt, ball(up * tall, size * tall)); // prettier-ignore
      if (own.ends === 'cross') {
        put(0.07, 0.56, 0.44, 0.05);
        put(0.3, 0.76, 0.07, 0.05);
      }
      if (own.ends === 'crescent')
        for (let i = 0; i < 9; i++) {
          // a horned moon that lies open upward
          const angle = Math.PI * (0.26 + (i / 8) * 1.48),
            thick = Math.sin((Math.PI * (i + 0.6)) / 9.2) * 0.075 + 0.015;
          into.metal.box(Math.sin(angle) * tall * 0.15, high + tall * (0.78 + Math.cos(angle) * 0.15), 0, tall * 0.075, tall * thick, tall * 0.03, gilt); // prettier-ignore
        }
    }
    function rod(across, from, to) {
      return uprightJoint({}, [0, high + from, 0])
        .at.clone()
        .scale({ x: across, y: to - from, z: across });
    }
    function ball(up, across) {
      return uprightJoint({}, [0, high + up, 0])
        .at.clone()
        .scale({ x: across, y: across, z: across });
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
    pier: [0.5, 0.1, 6, 'm'],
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
      place = (x, up, z) => uprightJoint({ at, bone }, [x, up, z]).at,
      solids = [];
    for (let k = 0; k < bays; k++) {
      const x = (k - (bays - 1) / 2) * bay;
      archway(into, { at: place(x, 0, deep), bone, seed: seed + k, wide: bay, deep: 0.5, high, clear, spring: Math.max(0.6, high - 0.5 - clear * 0.62), pointed: own.pointed, coping: 0.18, copingOut: 0.06, ringThick: 0.24, stones: 13, wall: own.stone, stone: own.stone, stuff: own.stuff, solid: false }); // prettier-ignore
      if (own.domes) sheetDome(into, { at: place(x, high + 0.12, deep / 2), bone, seed: seed + k, wide: Math.min(bay, deep) * 0.92, gores: 12, rows: 6, ends: 'none', roof: own.roof }); // prettier-ignore
    }
    for (let k = 0; own.solid && k <= bays; k++)
      solids.push({ ...uprightJoint(own, [(k - bays / 2) * bay, 0, deep], { wide: pier, deep: 0.5 }) });
    inFrame(into, own, () => into[own.stuff].box(0, high - 0.1, deep / 2, wide, 0.24, deep + 0.3, stoneOf(into, own.stone)));
    return { front: uprightJoint(own, [0, 0, deep + 0.25], { wide }), solids };
  },
);

/**
 * The rows of a domed hall, for `assemble`, as `domedHall` is told them.
 * @param {object} own Its words.
 * @returns {Object<string, object | null>} `walls`, `drum`, `dome`, `porch` and `tower`.
 */
export const DOMED_HALL = own => {
  const { wide, high, wall, stuff, roof, drumHigh, lights, ends, porch, tower } = own,
    deep = own.deep ?? wide,
    span = Math.min(wide, deep) * 0.86,
    towerOn = side => ({ part: greatTower, on: 'walls.front', aside: side * (wide / 2 + own.towerWide * 0.3), ahead: -own.towerWide * 0.45, wide: own.towerWide, high: tower, narrows: 0.9, sunk: 1, wall, stuff: 'stone', windows: [{ up: tower * 0.35, count: 1, wide: 0.16, high: 0.7, stray: 1 }, { up: tower * 0.68, count: 1, wide: 0.16, high: 0.7, stray: 1 }], out: 0.42, parapet: 'wall', drum: own.towerWide * 1.5, setBack: 0.32, drumWindows: [], cone: own.towerWide * 1.9, roof, door: 0 }); // prettier-ignore
  return {
    walls: { part: rubbleStorey, wide, deep, high, wall, stuff, door: 1.5, doorHigh: 2.6, windowWide: 0.8, windowHigh: 1.7, sills: Math.min(9, high * 0.42), apart: 2.7, arched: true, sides: 1, bare: true, lit: 0, courses: own.courses },
    drum: drumHigh ? { part: piercedDrum, on: 'walls.eaves', wide: span, high: drumHigh, foot: 0, sunk: 0.2, wall, stuff, solid: false, openings: [{ up: drumHigh * 0.3, count: own.drumWindows, wide: 0.5, high: Math.min(1.5, drumHigh * 0.55), head: 'round' }] } : null, // prettier-ignore
    dome: { part: sheetDome, on: drumHigh ? 'drum.top' : 'walls.eaves', wide: span + 0.3, roof, lights, ends },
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
    towerWide: [2.3, 0.8, 20, 'm'],
    towerSide: ['right'], // or `left`, as one looks out of its door, or `both`
    courses: [{ from: 1, every: 1.2, high: 0.26 }], // of brick in its walls; null for none
    wall: [null],
    roof: [null],
    stuff: ['rubble'],
    parts: [null], // what differs in one of its rows, by its name; null for the row leaves it out
  },
  (into, own) => {
    const made = assemble(into, DOMED_HALL(own), { at: own.at, bone: own.bone, seed: own.seed, ...own.parts }),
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
