/**
 * A long hall lantern with round ends. The ellipse across the hall turns through half a circle at each end. The lining, outer sheets,
 * ribs and the solid roof all follow that section. The straight part alone has glass at its crown.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildBarrel } from 'roamwright/geometry/premises/barrel-lantern.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 *
 * const lantern = { foot: 4, eye: 1, rise: 2, barrel: { long: 16, every: 4 } };
 * const hall = readBuilding({
 *   name: 'Arcade', outline: [[0, 0], [0, 12], [28, 12], [28, 0]],
 *   storeys: [{ height: 5, rooms: { name: 'hall', lantern, doors: [{ at: [14, 12] }] } }],
 * });
 * buildBarrel(new CityFaces(), hall.rooms[0].lantern, true);
 * ```
 *
 * @level part
 * @need a ribbed barrel vault with a strip of glass and half domes at the ends
 * @module
 */
import { OPEN_SKY, SKY_GLASS, SURFACE } from '../builder/city-surface.js';
import { layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';

/** Metres between the centres of the round ends, the most between ribs, bars per bay, and the colour of the glass by day and its brightness at night. */
export const BARREL = Object.freeze({ long: 12, every: 4, bars: 3, glass: 0xcbddea, glow: 0.28 });

const END = 16, // pieces round each end
  SIDE = 12, // from spring to glass
  CROWN = 3, // from glass edge to centre
  SPRING = 1.32, // radians from the crown: a little short of upright, so the two skins stay apart
  FLASHING = 0.01, // the top face of the surrounding flat roof stands this far over the slab
  STEP = 0.32; // metres of height in one course of the solid roof

// Distance from the centre line and height over the spring, at an angle down from the crown.
function section({ foot, rise }, angle) {
  const across = foot / Math.sin(SPRING),
    high = rise / (1 - Math.cos(SPRING));
  return {
    radius: across * Math.sin(angle),
    up: high * (Math.cos(angle) - Math.cos(SPRING)),
    outward: Math.sin(angle) / across,
    upward: Math.cos(angle) / high,
  };
}

// Directions in order round the two ends, with the straight sides between.
const ends = [1, -1].flatMap(sign =>
  Array.from({ length: END + 1 }, (_, i) => {
    const angle = (i / END) * Math.PI;
    return { sign, dx: sign * Math.sin(angle), dz: sign * Math.cos(angle) };
  }),
);

function circuit({ frame, barrel }, radius) {
  const { x, z, ax, az } = frame;
  return ends.map(({ sign, dx, dz }) => {
    const along = (sign * barrel.long) / 2 + dx * radius;
    return [x + along * ax - dz * radius * az, z + along * az + dz * radius * ax];
  });
}

/**
 * @param {object} words A hall lantern centred at `at`. Its `turn` in radians sets the long axis. The `foot` and `eye` are half-widths at the spring and glass.
 * The crown stands `rise` metres above `roofFoot`. The ribs use the width and finish of `beams`.
 * @param {string} where Its room.
 * @returns {object} The lantern with its frame, the hole in the ceiling and the height of the crown.
 */
export function readBarrel(words, where) {
  const {
      at: [x, z],
      turn,
      foot,
      eye,
      rise,
      roofFoot,
      beams,
    } = words,
    extra = Object.keys(words.barrel).find(key => !Object.hasOwn(BARREL, key)),
    barrel = { ...BARREL, ...words.barrel },
    { long, every, bars } = barrel;
  if (extra) throw new TypeError(`${where}: a barrel has no word "${extra}"`);
  if (
    ![x, z, turn, foot, eye, rise, long, every, beams.broad].every(Number.isFinite) ||
    !(foot > eye && eye > 0 && rise > 0 && long > 0 && every > 0 && beams.broad > 0 && Number.isInteger(bars) && bars > 0)
  )
    throw new RangeError(`${where}: a barrel needs a narrower eye than its foot, positive dimensions and whole bars`);
  const ax = Math.cos(turn),
    az = -Math.sin(turn),
    frame = { x, y: 0, z, ax, az, nx: -az, nz: ax };
  return { ...words, barrel, frame, hole: circuit({ frame, barrel }, foot), top: roofFoot + rise + FLASHING };
}

// Two parallel skins. Only the straight sides need extra divisions along the hall to carry the baked light.
function shell(faces, lantern, inside, profile) {
  const {
      barrel: { long, glass, glow, every: barrelEvery },
      roofFoot,
      ceiling,
      lining,
      roof,
    } = lantern,
    half = long / 2,
    count = inside ? Math.ceil(long / 1.5) : Math.ceil(long / barrelEvery),
    bottom = inside ? ceiling : roofFoot + FLASHING,
    sign = inside ? -1 : 1,
    strips = ends.flatMap((end, i) => {
      const next = ends[(i + 1) % ends.length],
        side = next.sign !== end.sign;
      const columns = side ? count : 1;
      return Array.from({ length: columns }, (_, k) => {
        const edge = (here, fraction) => {
          const { dx, dz } = here,
            along = side ? end.sign * half * (1 - 2 * fraction) : here.sign * half;
          return ({ radius, up, outward, upward }) => ({
            point: [along + dx * radius, bottom + up, dz * radius],
            normal: [sign * dx * outward, sign * upward, sign * dz * outward],
          });
        };
        return { side, left: edge(end, k / columns), right: edge(next, (k + 1) / columns) };
      });
    });
  const { surface, colour, wear } = inside ? lining : roof;
  const tint = C(colour),
    pane = C(glass);
  for (const { side, left, right } of strips) {
    faces.use(SURFACE[surface], tint, wear, 7);
    let lowerLeft = left(profile[0]),
      lowerRight = right(profile[0]);
    for (let k = 1; k < profile.length; k++) {
      if (side && k === SIDE + 1) faces.use(inside ? SURFACE.signal : SURFACE.lamp, pane, inside ? SKY_GLASS : 1 - glow, 3);
      const upperLeft = left(profile[k]),
        upperRight = right(profile[k]),
        corners = inside ? [lowerRight, lowerLeft, upperRight, upperLeft] : [lowerLeft, lowerRight, upperLeft, upperRight];
      faces.face(
        corners.map(each => each.point),
        null,
        corners.map(each => each.normal),
      );
      lowerLeft = upperLeft;
      lowerRight = upperRight;
    }
  }
}

// Ribs tuck into the lining. Lighter glazing bars run only across the eye.
function ribs(faces, lantern, inside, profile) {
  const {
      barrel: { long, every, bars },
      beams,
      steel,
      roofFoot,
      ceiling,
    } = lantern,
    bays = Math.ceil(long / every),
    half = long / 2,
    radius = beams.broad / 2,
    bottom = inside ? ceiling : roofFoot + FLASHING,
    back = inside ? -1 : 1,
    along = (x, rows, thick) => {
      const arc = rows.map(({ radius: width, up }) => [x, bottom + up + back * thick * 0.45, width]);
      layTube(
        faces,
        [
          ...arc,
          ...arc
            .slice(0, -1)
            .reverse()
            .map(([u, v, w]) => [u, v, -w]),
        ],
        thick,
        { sides: 6, closed: false },
      );
    };
  faces.use(SURFACE[steel.surface], C(steel.colour), steel.wear, 5);
  const panes = profile.slice(SIDE);
  for (let i = 1; i < bays * bars; i++) if (i % bars) along((i / (bays * bars)) * long - half, panes, radius * 0.45);
  faces.use(SURFACE[beams.surface], C(beams.colour), beams.wear, 8);
  for (let i = 0; i <= bays; i++) along((i / bays) * long - half, inside ? profile : panes, radius);
  for (const i of inside ? [SIDE / 3, (SIDE * 2) / 3, SIDE] : [SIDE]) {
    const { radius: width, up } = profile[i],
      thick = radius * (i === SIDE ? 0.8 : 0.32),
      y = bottom + up + back * thick * 0.45;
    for (const s of [-1, 1]) faces.bar([-half, y, s * width], [half, y, s * width], thick);
  }
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces The room or roof.
 * @param {object} lantern Of {@link readBarrel}.
 * @param {boolean} inside For the lining and ribs under the glass.
 * @returns {object} The light the glazing casts.
 */
export function buildBarrel(faces, lantern, inside) {
  const { frame, foot, eye, barrel, ceiling } = lantern,
    edge = Math.asin((eye / foot) * Math.sin(SPRING)),
    profile = Array.from({ length: SIDE + CROWN + 1 }, (_, i) =>
      section(lantern, i <= SIDE ? SPRING + ((edge - SPRING) * i) / SIDE : edge * (1 - (i - SIDE) / CROWN)),
    );
  faces.place(frame, OPEN_SKY);
  shell(faces, lantern, inside, profile);
  ribs(faces, lantern, inside, profile);
  return {
    x: frame.x,
    y: ceiling + profile[SIDE].up,
    z: frame.z,
    w: barrel.long,
    h: 2 * eye,
    turn: lantern.turn,
    nx: 0,
    ny: -1,
    nz: 0,
    weight: 0.8,
  };
}

/**
 * @param {object} lantern Of {@link readBarrel}. Each course spans from the inner ceiling to the outer skin starting at roofFoot.
 * @param {Function} add Takes a floor prism. Each ring reaches to the next so neither side can be flown through.
 */
export function barrelSolids(lantern, add) {
  const { rise, ceiling, roofFoot } = lantern,
    courses = Math.ceil(rise / STEP);
  let outer = lantern.hole;
  for (let i = 1; i <= courses; i++) {
    const lower = (rise * (i - 1)) / courses,
      upper = (rise * i) / courses,
      angle = Math.acos(Math.min(1, Math.cos(SPRING) + ((1 - Math.cos(SPRING)) * i) / courses)),
      inner = circuit(lantern, section(lantern, angle).radius),
      slab = { y0: ceiling + lower, y1: roofFoot + upper + FLASHING, floor: true };
    if (i === courses) add({ ...slab, points: outer });
    else
      outer.forEach((a, k) => {
        const next = (k + 1) % outer.length;
        add({ ...slab, points: [a, outer[next], inner[next], inner[k]] });
      });
    outer = inner;
  }
}
