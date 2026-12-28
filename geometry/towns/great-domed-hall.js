/**
 * A great hall that is a hill of domes: one dome high over a square on a ring of windows, held before and behind by half-domes, or on all four sides, or
 * by none; where no half-dome leans, a wall under a great arch with its rows of windows between stepped piers; small domes over the aisles and the
 * corners, turrets that weigh the corners down, a court with its walk under domes, and slender towers wherever they are told. It is a recipe of
 * public parts: with other words it is an emperor's mosque, the old cathedral of an eastern city, or a parliament. A village's hall under one dome
 * is `domedHall` (domed-hall.js). Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 4 });
 * greatDomedHall(into, { dome: 26, high: 53, court: 46, towers: [{ at: 'court', high: 42, balconies: [0.8, 1] }, { at: 'door', high: 56, balconies: [0.64, 0.82, 1] }] }); // an emperor's mosque
 * greatDomedHall(into, { aside: 120, dome: 31, high: 55, domeRise: 0.42, drum: 0.12, windows: 40, buttresses: { wide: 9, deep: 14 }, turrets: false, wall: 0xb98a6c, ends: 'cross' }); // a cathedral
 * greatDomedHall(into, { aside: 230, dome: 18, high: 40, halves: [], drum: 0.5, windows: 16, low: 0.45, roof: 0x5f8a78, ends: 'ball', wall: 0xd8d2c4, stuff: 'stone' }); // a parliament
 * ```
 *
 * @level whole
 * @need a great mosque or cathedral: a dome on half-domes, with a court and minarets
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { domedPorch, sheetDome } from './domed-hall.js';
import { archStones, windowRows } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { piercedDrum } from './pierced-drum.js';
import { slenderTower } from './slender-tower.js';
import { stoneOf } from './stonework-parts.js';

const LEAD = 0x767e83,
  IRON = 0x4a4640, // of the window grilles
  PLAIN = 1, // the detail of one that is seen across a valley: its walk has no arches, its windows are fewer
  // The sides of the hall as one stands in its door: the way each looks out, `[across, ahead]`, and its turn.
  SIDES = Object.freeze({ front: [0, 1, 0], right: [1, 0, Math.PI / 2], back: [0, -1, Math.PI], left: [-1, 0, -Math.PI / 2] }),
  TOWERS_AT = ['court', 'door', 'back'];

/**
 * One tower or a pair: where it stands, and the words of `slenderTower` (slender-tower.js).
 * @typedef {object} HallTower
 * @property {'court' | 'door' | 'back'} at At the far corners of the court, at the hall's corners beside its door, or at those behind.
 * @property {'left' | 'right' | 'both'} [side='both']
 * @property {number} [out=0] Metres farther to the side than that corner, on a wing of its own.
 * @property {number} high Metres to its highest balcony.
 */

/** The whole hall, the middle of its floor on the joint, its door to the front. Joints: `door`, before it or before its court; `dome`, its crown; `galleries`, one for each tower; and `solids`. */
export const greatDomedHall = placedPart(
  'greatDomedHall',
  {
    dome: [20, 4, 120, 'm'], // the breadth of the great dome
    high: [null, 4, 300, 'm'], // from the floor to its crown; null, twice its breadth
    domeRise: [0.44, 0.1, 1], // of its breadth
    drum: [0.17, 0.02, 1.5], // how high the ring of windows under it is, of its breadth
    windows: [32, 0, 160], // in that ring
    halves: [['front', 'back']], // the sides a half-dome leans on: any of `front`, `back`, `left`, `right`
    exedrae: [true], // two small ones at each half-dome's foot
    low: [0.4, 0.1, 0.95], // how high its outer walls are, of its height
    aisle: [null, 0, 100, 'm'], // how far they stand out where no half-dome leans; null, 0.44 of the dome
    aisleDomes: [5, 0, 15], // over each such aisle, a large and a small by turns
    rows: [3, 0, 8], // of windows under the great arch over it
    turrets: [true], // on the corners of the square under the dome
    buttresses: [null], // great piers against those sides, `{ wide, deep, high }` in metres; null for the stepped ones
    court: [0, 0, 200, 'm'], // how deep the yard before its door is; 0 for none
    courtHigh: [null, 2, 60, 'm'], // null, half of the outer walls
    towers: [[]], // rows of `HallTower`
    ends: ['crescent'], // of `sheetDome`
    sunk: [3, 0, 60, 'm'],
    wall: [null],
    roof: [null], // null, lead
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { dome, halves, stuff, bone, seed, sunk, detail } = own,
      isPlain = detail >= PLAIN,
      wrong = halves.find(side => !Object.hasOwn(SIDES, side)) ?? own.towers.find(({ at }) => !TOWERS_AT.includes(at))?.at;
    if (wrong)
      throw new Error(
        `greatDomedHall: there is no "${wrong}": its sides are ${Object.keys(SIDES).join(', ')}, and towers stand at ${TOWERS_AT.join(', ')}`,
      );
    const high = own.high ?? dome * 2,
      radius = dome / 2,
      half = radius * 1.18, // of the square under it
      aisle = own.aisle ?? dome * 0.44,
      reachOf = side => (halves.includes(side) ? radius : aisle),
      foot = high - dome * (own.domeRise + own.drum), // of the ring under the dome
      low = Math.min(high * own.low, foot - 1),
      [east, west, ahead, behind] = ['right', 'left', 'front', 'back'].map(side => half + reachOf(side)),
      [wide, deep] = [east + west, ahead + behind],
      [midX, midZ] = [(east - west) / 2, (ahead - behind) / 2],
      stone = stoneOf(into, own.wall),
      lead = paint(into, own.roof ?? LEAD),
      builder = into[stuff],
      joint = (x, up, z, turn = 0, more = {}) => uprightJoint(own, [x, up, z], more, turn),
      cover = { roof: own.roof, bone, ends: 'none' },
      wallOf = { wall: own.wall, stuff, solid: false, foot: 0, bone },
      fine = isPlain ? 0.5 : 1,
      solids = own.solid ? [joint(midX, 0, midZ, 0, { wide, deep })] : [];

    inFrame(into, own, () => {
      block(midX, -sunk, midZ, wide, low + sunk, deep);
      block(0, low, 0, half * 2, foot - low, half * 2);
    });
    for (const [name, [x, z, turn]] of Object.entries(SIDES)) {
      const far = half + reachOf(name),
        across = x ? deep : wide,
        middle = x ? midZ : midX;
      lights(joint(x * far + (x ? 0 : middle), 0, z * far + (x ? middle : 0), turn, { wide: across }), across);
      (halves.includes(name) ? halfDome : greatArch)(joint(x * half, 0, z * half, turn), name);
    }
    corners();
    ring();
    const zenith = sheetDome(into, { at: joint(0, high - dome * own.domeRise, 0).at, bone, seed, wide: dome * 1.03, high: dome * own.domeRise, gores: isPlain ? 32 : 56, rows: isPlain ? 8 : 16, roof: own.roof, ends: own.ends, eaves: 0.5 }).top, // prettier-ignore
      front = own.court ? court() : joint(midX, 0, ahead);
    const galleries = own.towers.flatMap(tower);
    return { door: front, dome: zenith, galleries, solids };

    // a mass of wall with its cornice, and lead over it
    function block(x, y, z, w, h, d) {
      builder.box(x, y, z, w, h, d, stone);
      builder.box(x, y + h - 0.35, z, w + 0.7, 0.45, d + 0.7, dim(stone, 1.05));
      into.metal.box(x, y + h + 0.1, z, w + 0.1, 0.14, d + 0.1, lead);
    }
    // a row of round-headed windows on a face; across a valley each is its dark pane alone
    function rowOf(at, across, count, up, size, tall) {
      if (count < 1) return;
      if (!isPlain) {
        windowRows(into, { at: at.at, bone, seed, fits: { wide: across }, count, sills: [up], wide: size, high: tall, arched: true, coarse: true, bare: true, frame: IRON, sill: own.wall }); // prettier-ignore
        return;
      }
      const round = size / 2,
        outline = [[-round, 0], [round, 0], ...[0, 1, 2, 3, 4].map(k => [Math.cos((k * Math.PI) / 4) * round, tall - round + Math.sin((k * Math.PI) / 4) * round])]; // prettier-ignore
      inFrame(into, { at: at.at, bone }, () => {
        for (let k = 0; k < count; k++)
          for (let i = 1; i + 1 < outline.length; i++)
            for (const [x, y] of [outline[0], outline[i], outline[i + 1]])
              into.glass.raw(x + ((k + 0.5) / count - 0.5) * across, up + y, 0.06, 0, 0, 1, ...into.tools.dark);
      });
    }
    // the outer walls' windows, square below and high above
    function lights(at, across) {
      const count = Math.max(1, Math.round((across / (dome * 0.17)) * fine)),
        size = Math.min(1.9, dome * 0.07);
      rowOf(at, across, count, low * 0.18, size, low * 0.17);
      rowOf(at, across, count, low * 0.58, size, low * 0.2);
    }
    // a dome cut in two against the square, over a wall of windows, with two small ones at its foot
    function halfDome(at) {
      const base = Math.max(low + dome * 0.06, foot - radius * 0.94),
        stand = (parent, x, up, z, turn = 0) => uprightJoint({ at: parent.at, bone }, [x, up, z], {}, turn).at;
      const wallHigh = base - low;
      piercedDrum(into, { ...wallOf, at: stand(at, 0, low, 0), seed, wide: dome, high: wallHigh, arc: 0.5, sides: 48, lift: 4, uneven: 0, openings: [{ up: wallHigh * 0.32, count: isPlain ? 9 : 13, arc: Math.PI * 0.86, wide: Math.min(1.5, dome * 0.055), high: wallHigh * 0.5, head: 'round', deep: 0.35 }] }); // prettier-ignore
      sheetDome(into, { ...cover, at: stand(at, 0, base, 0), seed, wide: dome * 1.03, high: foot - base - 0.3, arc: 0.5, gores: isPlain ? 18 : 28, rows: isPlain ? 6 : 10, eaves: 0.4 }); // prettier-ignore
      if (!own.exedrae) return;
      const small = dome * 0.4,
        head = low + wallHigh * 0.42;
      for (const side of [-1, 1]) {
        const angle = side * 0.94,
          place = up => stand(at, Math.sin(angle) * radius * 0.83, up, Math.cos(angle) * radius * 0.83, angle);
        piercedDrum(into, { ...wallOf, at: place(low), seed, wide: small, high: head - low, arc: 0.6, sides: 24, lift: 4, uneven: 0 });
        sheetDome(into, { ...cover, at: place(head), seed: seed + side, wide: small * 1.04, high: small * 0.44, arc: 0.66, gores: 14, rows: isPlain ? 4 : 6, eaves: 0.25 }); // prettier-ignore
      }
    }
    // a wall of windows under one great arch, held by piers that step down over the aisle, and the aisle's own domes
    function greatArch(at, name) {
      const spring = Math.max(low + 0.5, foot - radius * 0.96),
        inner = { at: at.at, bone },
        span = dome * 0.92,
        [out, turned] = [reachOf(name), own.buttresses],
        hasRoom = foot - low > dome * 0.15; // else its outer walls hide it
      if (hasRoom) windowWall();
      if (hasRoom || turned) piers();
      for (let k = 0; k < own.aisleDomes; k++) {
        const isLarge = k % 2 === 0,
          size = Math.min(out * 0.86, (half * 1.8) / own.aisleDomes) * (isLarge ? 0.98 : 0.74);
        if (size < 0.4) break;
        sheetDome(into, { ...cover, at: uprightJoint(inner, [((k + 0.5) / own.aisleDomes - 0.5) * half * 1.8, low + 0.5, out * 0.54]).at, seed: seed + k, wide: size, gores: 14, rows: isPlain ? 4 : 6, eaves: 0.5 }); // prettier-ignore
      }
      function windowWall() {
        archStones(into, { ...inner, up: spring, wide: span, rise: Math.min(foot - spring - 0.9, span / 2), count: isPlain ? 17 : 31, thick: dome * 0.035, deep: 0.9, stone: own.wall, stuff }); // prettier-ignore
        for (let row = 0; row < own.rows; row++) {
          const up = low + ((foot - low) * (row + 0.35)) / (own.rows + 0.5),
            tall = Math.max(0, up + dome * 0.1 - spring) / (span / 2),
            across = span * Math.sqrt(Math.max(0, 1 - tall * tall)) * 0.9;
          rowOf(
            inner,
            across,
            Math.max(1, Math.round(across / (dome * 0.13))),
            up,
            dome * 0.055,
            Math.min(dome * 0.1, (foot - low) / (own.rows + 1)),
          );
        }
      }
      function piers() {
        inFrame(into, inner, () => {
          for (const side of [-1, 1]) {
            if (turned) {
              const { wide: broad = dome * 0.28, deep: long = out + 2, high: tall = foot } = turned;
              block(side * (half - broad * 0.5), -sunk, long / 2, broad, tall + sunk, long);
              continue;
            }
            const steps = 4;
            for (let k = 0; k < steps; k++) block(side * (half - dome * 0.05), low, ((k + 0.5) / steps) * out * 0.86, dome * 0.1, (foot - low) * (0.88 - k * 0.2), (out * 0.86) / steps + 0.3); // prettier-ignore
          }
        });
      }
    }
    // a dome over each corner of the outer walls, and a turret on each of the square
    function corners() {
      for (const [sideways, x] of [
        ['right', 1],
        ['left', -1],
      ])
        for (const [onward, z] of [
          ['front', 1],
          ['back', -1],
        ]) {
          // prettier-ignore
          const [w, d] = [reachOf(sideways), reachOf(onward)],
            size = Math.min(w, d) * 0.72;
          if (size > 0.4) sheetDome(into, { ...cover, at: joint(x * (half + w * 0.54), low + 0.5, z * (half + d * 0.54)).at, seed, wide: size, gores: 16, rows: isPlain ? 4 : 7, eaves: 0.5 }); // prettier-ignore
          if (!own.turrets) continue;
          const broad = dome * 0.17,
            [px, pz] = [x * (half - broad * 0.3), z * (half - broad * 0.3)],
            tall = dome * 0.13;
          piercedDrum(into, {
            ...wallOf,
            at: joint(px, low, pz).at,
            seed,
            wide: broad,
            high: foot - low + tall,
            sides: 8,
            lift: 6,
            uneven: 0,
          });
          sheetDome(into, { ...cover, at: joint(px, foot + tall, pz).at, seed, wide: broad * 1.08, high: broad * 0.6, gores: 8, rows: 4, eaves: 0.3, ends: 'ball', endHigh: broad * 0.35 }); // prettier-ignore
        }
    }
    // the ring of windows under the dome, a pier between each two
    function ring() {
      const tall = dome * own.drum,
        count = own.windows;
      piercedDrum(into, { ...wallOf, at: joint(0, foot, 0).at, seed, wide: dome, high: tall, sides: Math.max(24, count), lift: 4, uneven: 0, openings: count ? [{ up: tall * 0.2, count, wide: Math.min(1.7, (dome * Math.PI * 0.42) / count), high: tall * 0.62, head: 'round', deep: 0.4 }] : [] }); // prettier-ignore
      if (!count) return;
      inFrame(into, own, () => {
        for (let k = 0; k < count; k++) {
          const angle = ((k + 0.5) / count) * TAU,
            broad = (dome * Math.PI * 0.32) / count;
          builder.box(Math.sin(angle) * radius, foot, Math.cos(angle) * radius, broad, tall * 0.92, dome * 0.07, dim(stone, 0.98), angle);
          into.metal.box(
            Math.sin(angle) * radius,
            foot + tall * 0.92,
            Math.cos(angle) * radius,
            broad + 0.1,
            0.14,
            dome * 0.075,
            lead,
            angle,
          );
        }
      });
    }
    // the yard before the door: four walks under small domes about it, its gate in the middle of the far side
    function court() {
      const tall = own.courtHigh ?? low * 0.5,
        broad = wide * 0.94,
        walk = Math.min(own.court * 0.2, tall * 0.85),
        [near, far] = [ahead, ahead + own.court],
        middle = (near + far) / 2,
        thick = 0.9;
      inFrame(into, own, () => {
        for (const side of [-1, 1]) block(midX + (side * (broad - thick)) / 2, -sunk, middle, thick, tall + sunk + 0.6, own.court);
        block(midX, -sunk, far - thick / 2, broad, tall + sunk + 0.6, thick);
        block(midX, -sunk, far - 0.4, tall * 0.9, tall * 1.45 + sunk, 2.4);
        into.wood.box(midX, 0, far + 0.82, tall * 0.34, tall * 0.8, 0.1, dim(stone, 0.12));
      });
      for (const [x, z, turn, across] of [
        [midX, near, 0, broad - thick * 2],
        [midX, far - thick, Math.PI, broad - thick * 2],
        [midX - broad / 2 + thick, middle, Math.PI / 2, own.court - walk * 2 - thick],
        [midX + broad / 2 - thick, middle, -Math.PI / 2, own.court - walk * 2 - thick],
      ]) {
        const at = joint(x, 0, z, turn),
          bays = Math.max(1, Math.round(across / walk));
        if (!isPlain) {
          domedPorch(into, { at: at.at, bone, seed, wide: across, deep: walk, high: tall, bays, column: tall * 0.08, pier: tall * 0.13, stone: own.wall, roof: own.roof, solid: false }); // prettier-ignore
          continue;
        }
        inFrame(into, { at: at.at, bone }, () => builder.box(0, tall * 0.62, walk / 2, across, tall * 0.38, walk, dim(stone, 0.92)));
        for (let k = 0; k < bays; k++) sheetDome(into, { ...cover, at: uprightJoint({ at: at.at, bone }, [((k + 0.5) / bays - 0.5) * across, tall + 0.1, walk / 2]).at, seed: seed + k, wide: (across / bays) * 0.88, gores: 10, rows: 4, eaves: 0.2 }); // prettier-ignore
      }
      for (const side of [-1, 1])
        if (own.solid) solids.push(joint(midX + (side * (broad - thick)) / 2, 0, middle, 0, { wide: thick, deep: own.court }));
      if (own.solid) solids.push(joint(midX, 0, far - thick / 2, 0, { wide: broad, deep: thick }));
      return joint(midX, 0, far + 1);
    }
    function tower({ at, side = 'both', out = 0, ...words }) {
      const isCourt = at === 'court',
        broad = (isCourt ? wide * 0.94 : wide) / 2,
        z = isCourt ? ahead + own.court : at === 'door' ? ahead : -behind;
      return [-1, 1]
        .filter(way => side === 'both' || side === (way > 0 ? 'right' : 'left'))
        .map(way => {
          const thick = words.wide ?? words.high * 0.075,
            made = slenderTower(into, { wall: own.wall, roof: own.roof, foot: low * 0.8, head: words.high * 0.16, cap: words.high * 0.24, sunk, stuff, ...(isPlain && { sides: 8, steps: 1 }), ...words, wide: thick, at: joint(midX + way * (broad + out + thick * 0.1), 0, z).at, bone }); // prettier-ignore
          if (own.solid) solids.push(...made.solids);
          return made.gallery;
        });
    }
  },
);
