/**
 * A playing court or field in the open: its level floor and the lines of its game as areas of a laid ground (`layGround`), and what stands on it as a town's faces: goals
 * with their nets, hoops on posts or a net across, a high wire fence with its gates, floodlights on masts. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { ballCourt } from 'roamwright/geometry/towns/ball-court.js';
 *
 * const faces = new CityFaces();
 * const pitch = ballCourt({ game: 'football', at: [0, 0], long: 42, wide: 24, lights: 4, fence: { gates: [[60, 63]] } }); // a small one of artificial turf
 * const tennis = ballCourt({ game: 'tennis', at: [50, 0], turn: Math.PI / 2, y: 1.2, fence: {} });
 * const { lamps, solids } = pitch.build(faces); // and pitch.level, pitch.areas for the ground
 * ```
 *
 * @level whole
 * @need a football pitch, a tennis or a basketball court in the open, fenced and lit
 * @module
 */
import { roadMarks } from '../ground/road-marks.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';
import { courtPlan } from '../props/court-lines.js';
import { buildIronFence } from './iron-fence.js';

const FULL = 105, // metres of a full football field, by which a smaller one's circle, boxes and goals are drawn smaller
  WHITE = 0xe9eae6,
  KIT = { goalNet: 0xdfe2e0, support: 0x3c4a5c, backboard: 0xecebe6, rim: 0xb8462c, basket: 0xe4e4df, posts: 0x2c5b48, net: 0x23282a, tape: 0xeeeeea, housing: 0x3a3d40, bulb: 0xfff6e2 },
  FENCE = { high: 4, post: 3, bar: 0.24, colour: 0x2d4a3c, wear: 0.4 },
  FLOORS = {
    football: { surface: 'grass', colour: 0x4f7a36, wear: 0.1, seed: 4 },
    tennis: { surface: 'paint', colour: 0x4a6f9c, wear: 0.35 },
    basketball: { surface: 'paint', colour: 0x4f76a4, wear: 0.4 },
  },
  MAST = { high: 9, colour: 0x8d9296, rows: 1, heads: 2 },
  AROUND = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // prettier-ignore

/** What `ballCourt` takes as `game`: each has a floor, lines and what one plays at of its own. */
export const COURT_GAMES = Object.freeze(Object.keys(FLOORS));

/**
 * The lines of a football field of any size, in the words of `courtPlan`: its circle, boxes and goals shrink with it, but by less.
 *
 * @param {number} long Metres from goal to goal.
 * @param {number} wide Metres across.
 * @returns {{ long: number, wide: number, line: number, goal: number, lines: object[] }} `goal` is how wide the goals are.
 */
export function footballField(long, wide) {
  const share = Math.min(1, long / FULL),
    less = Math.sqrt(share),
    goal = Math.max(3, 7.32 * less),
    box = (deep, across) => ({ box: [-(long - deep) / 2, 0, deep, Math.min(across, wide * 0.8)], twice: true });
  return {
    ...{ long, wide, line: 0.12, goal },
    lines: [
      { from: [0, -wide / 2], to: [0, wide / 2] },
      { ring: [0, 0], radius: 9.15 * share ** 0.7 },
      box(16.5 * share ** 0.8, 40.3 * less),
      ...(share > 0.6 ? [box(5.5 * share, 18.3 * less)] : []),
    ],
  };
}

/**
 * Plans it. Along x lies its length, before it is turned.
 *
 * @param {object} o
 * @param {'football' | 'tennis' | 'basketball'} o.game Which.
 * @param {number[]} o.at Its middle in the world, `[x, z]`, metres.
 * @param {number} [o.turn=0] Radians about the upright, counter-clockwise from above.
 * @param {number} [o.y=0] How high its floor lies.
 * @param {number} [o.long] The whole floor's length, metres; 4 to 6 more than the game's own lines if not given, 105 for football. @param {number} [o.wide] And width.
 * @param {number} [o.edge=1] For football: metres of turf outside its lines.
 * @param {object} [o.floor] What it is of, as a row of a ground's areas: `surface`, `colour`, `wear`. @param {number} [o.lines=0xe9eae6] The colour of its lines, sRGB.
 * @param {(import('./iron-fence.js').IronFenceForm & { gates?: number[][] }) | null} [o.fence=null] The fence round it, `gates` the stretches `[from, to]` left open,
 *   metres round it from the corner of the lowest x and z, along x first.
 * @param {number} [o.lights=0] How many masts with floodlights stand along its two long sides together: 0, 2, 4 or 6.
 * @param {{ high?: number, colour?: number, rows?: number, heads?: number }} [o.mast] Each: how high, metres, and how many `rows` of how many lights on its head.
 * @returns {{ level: { points: number[][], y: number }, areas: object[], masts: number[][], build: (faces: import('../builder/city-surface.js').CityFaces) => { lamps: object[], solids: object[] } }}
 *   `level`: the ground it wants flat; `areas`: its floor and lines, for a laid ground. `lamps` are where light comes from, `{ x, y, z }`.
 */
export function ballCourt({ game, at, turn = 0, y = 0, long, wide, edge = 1, floor, lines = WHITE, fence = null, lights = 0, mast }) {
  if (!FLOORS[game]) throw new RangeError(`ballCourt: a court is for one of ${COURT_GAMES.join(', ')} (it is for ${game})`);
  const isField = game === 'football',
    own = isField ? footballField((long ?? FULL + 2 * edge) - 2 * edge, (wide ?? 68 + 2 * edge) - 2 * edge) : game,
    plan = courtPlan(own),
    halves = [(long ?? plan.long + 6) / 2, (wide ?? plan.wide + 4) / 2],
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    world = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    round = (byX, byZ) => AROUND.map(([a, b]) => world([a * byX, b * byZ])),
    points = round(...halves),
    masts = Array.from({ length: lights }, (_, i) => {
      const each = Math.ceil(lights / 2),
        side = i < each ? -1 : 1;
      return [((((i % each) + 0.5) / each) * 2 - 1) * halves[0] * (each > 1 ? 1.5 : 1), side * (halves[1] + 0.6), side];
    });
  return {
    level: { points: round(halves[0] + 1, halves[1] + 1), y },
    areas: [
      { ...FLOORS[game], ...floor, points, y },
      ...roadMarks(
        plan.paths.map(({ points: path, closed }) => ({
          line: (closed ? [...path, path[0]] : path).map(world),
          ...{ width: Math.max(plan.line, 0.08), colour: lines, wear: 0.2, y },
        })),
      ),
    ],
    masts: masts.map(place => world(place)),
    build(faces) {
      const solids = [],
        lamps = [],
        // a frame at a place of the court, looking along its length to the middle or across it
        stand = (x, z, by) => {
          const [wx, wz] = world([x, z]),
            [ax, az] = [Math.cos(turn + by), -Math.sin(turn + by)];
          faces.place({ x: wx, y, z: wz, ax, az, nx: -az, nz: ax });
        },
        block = (x, z, half) => solids.push({ points: AROUND.map(([a, b]) => world([x + a * half, z + b * half])), y0: y, y1: y + 2.4 }); // prettier-ignore
      for (const side of [-1, 1]) {
        if (isField) {
          stand((side * plan.long) / 2, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2);
          addGoal(faces, own.goal);
          for (const post of [-1, 1]) block((side * plan.long) / 2, (post * own.goal) / 2, 0.1);
        }
        if (game === 'basketball') {
          stand(side * (plan.long / 2 + 0.6), 0, side > 0 ? -Math.PI / 2 : Math.PI / 2);
          addHoop(faces);
          block(side * (plan.long / 2 + 0.6), 0, 0.15);
        }
      }
      if (game === 'tennis') {
        stand(0, 0, Math.PI / 2);
        addNet(faces, plan.wide + 1.8);
        solids.push({ points: AROUND.map(([a, b]) => world([a * 0.05, b * (plan.wide / 2 + 0.9)])), y0: y, y1: y + 1 }); // prettier-ignore
      }
      if (fence)
        solids.push(
          ...buildIronFence(faces, { ...FENCE, open: fence.gates ?? [], ...fence, line: [...points, points[0]], heightAt: () => y }).solids,
        );
      masts.forEach(([x, z, side]) => {
        const [wx, wz] = world([x, z]),
          built = buildLightMast(faces, { ...mast, x: wx, y, z: wz, looks: turn + (side > 0 ? Math.PI : 0) });
        lamps.push(...built.lamps);
        solids.push(...built.solids);
      });
      return { lamps, solids };
    },
  };
}

// In each frame below u runs to the left of who stands there and looks into the court, out goes into it.
function addGoal(faces, wide) {
  const half = wide / 2,
    high = Math.max(2, wide / 3),
    [top, deep] = [0.8, 1.6]; // metres the net goes back over the posts and at the ground
  faces.use(SURFACE.metal, paint(faces, WHITE), 0.2, 3);
  for (const side of [-1, 1]) {
    faces.drum([side * half, 0, 0], high, [0.055, 0.055], 8, false);
    faces.bar([side * half, high, -0.02], [side * half, high, -top], 0.02);
    faces.bar([side * half, high, -top], [side * half, 0, -deep], 0.02);
  }
  faces.bar([-half - 0.05, high, 0], [half + 0.05, high, 0], 0.055);
  faces.bar([-half, 0.03, -deep], [half, 0.03, -deep], 0.02);
  faces.use(SURFACE.cloth, paint(faces, KIT.goalNet), 0.2, 3);
  const cord = 0.007,
    count = Math.round(wide / 0.3);
  for (let i = 1; i < count; i++) {
    const u = -half + (wide * i) / count;
    faces.bar([u, high, 0], [u, high, -top], cord);
    faces.bar([u, high, -top], [u, 0, -deep], cord);
  }
  for (let v = 0.3; v < high; v += 0.3) {
    const back = -deep + ((deep - top) * v) / high;
    faces.bar([-half, v, back], [half, v, back], cord);
    for (const side of [-1, 1]) faces.bar([side * half, v, 0], [side * half, v, back], cord);
  }
}

function addHoop(faces) {
  const [rim, reach] = [3.05, 1.2]; // metres up, and from the post to the board
  faces.use(SURFACE.metal, paint(faces, KIT.support), 0.4, 3);
  faces.drum([0, 0, 0], rim + 0.3, [0.09, 0.08], 10);
  faces.bar([0, rim + 0.2, 0], [0, rim + 0.3, reach], 0.05);
  faces.bar([0, rim - 0.7, 0], [0, rim + 0.05, reach], 0.035);
  faces.use(SURFACE.paint, paint(faces, KIT.backboard), 0.35, 3);
  faces.slab([-0.9, 0.9], [rim - 0.15, rim + 0.9], [reach, reach + 0.04], SIDE.all);
  faces.use(SURFACE.paint, paint(faces, KIT.rim), 0.4, 3);
  const at = i => [Math.sin((i / 12) * Math.PI * 2) * 0.23, rim, reach + 0.34 + Math.cos((i / 12) * Math.PI * 2) * 0.23];
  for (let i = 0; i < 12; i++) faces.bar(at(i), at(i + 1), 0.011);
  faces.use(SURFACE.cloth, paint(faces, KIT.basket), 0.3, 3);
  for (let i = 0; i < 12; i++) {
    const [u, , out] = at(i);
    faces.bar([u, rim, out], [u * 0.55, rim - 0.42, reach + 0.34 + (out - reach - 0.34) * 0.55], 0.006);
  }
}

function addNet(faces, wide) {
  const half = wide / 2,
    high = u => 0.914 + 0.156 * Math.abs(u / half); // lower in the middle, by the rules
  faces.use(SURFACE.metal, paint(faces, KIT.posts), 0.4, 3);
  for (const side of [-1, 1]) faces.drum([side * half, 0, 0], 1.1, [0.045, 0.045], 8);
  faces.use(SURFACE.cloth, paint(faces, KIT.net), 0.3, 3);
  const count = Math.round(wide / 0.16);
  for (let i = 1; i < count; i++) {
    const u = -half + (wide * i) / count;
    faces.bar([u, 0.03, 0], [u, high(u), 0], 0.005);
  }
  for (const share of [0.04, 0.24, 0.44, 0.64, 0.84])
    for (const side of [-1, 1]) faces.bar([side * half, high(half) * share, 0], [0, high(0) * share, 0], 0.005);
  faces.use(SURFACE.cloth, paint(faces, KIT.tape), 0.2, 3);
  for (const side of [-1, 1]) faces.bar([side * half, high(half), 0], [0, high(0), 0], 0.03);
}

/**
 * A mast with floodlights that look down into a field.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} o
 * @param {number} o.x Its foot, metres. @param {number} o.y @param {number} o.z
 * @param {number} [o.looks=0] The way its lights look, radians; 0 along +z.
 * @param {number} [o.high=9] To its lowest row of lights, metres. @param {number} [o.rows=1] Rows of lights. @param {number} [o.heads=2] Lights in a row.
 * @param {number} [o.colour=0x8d9296] The post's, sRGB.
 * @returns {{ lamps: { x: number, y: number, z: number }[], solids: object[] }} Where its light comes from, and what one cannot walk through.
 */
export function buildLightMast(faces, { x: atX, y: foot, z: atZ, looks = 0, ...own }) {
  const { high, colour, rows, heads } = { ...MAST, ...own },
    [ax, az] = [Math.cos(looks), -Math.sin(looks)];
  faces.place({ x: atX, y: foot, z: atZ, ax, az, nx: -az, nz: ax });
  const [apart, up] = [0.62, 0.55],
    wide = heads * apart;
  faces.use(SURFACE.metal, paint(faces, colour), 0.35, 3);
  faces.drum([0, -0.2, 0], high + 0.2, [0.05 + high * 0.012, 0.05 + high * 0.005], 10);
  for (let row = 0; row < rows; row++) faces.bar([-wide / 2, high + row * up, 0], [wide / 2, high + row * up, 0], 0.045);
  if (rows > 1)
    for (const side of [-1, 1]) faces.bar([(side * wide) / 3, high - 0.1, 0], [(side * wide) / 3, high + rows * up - 0.3, 0], 0.045);
  // each is a box that looks down into the court
  const lit = [];
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < heads; i++) {
      const u = -wide / 2 + (i + 0.5) * apart,
        v = high + row * up;
      faces.use(SURFACE.metal, paint(faces, KIT.housing), 0.3, 3);
      faces.slab([u - 0.25, u + 0.25], [v, v + 0.4], [0.05, 0.2], SIDE.all);
      lit.push([u, v]);
    }
  faces.use(SURFACE.lamp, paint(faces, KIT.bulb), 0, 3);
  for (const [u, v] of lit) faces.panel(u - 0.21, v + 0.04, u + 0.21, v + 0.36, 0.21);
  const [x, y, z] = faces.point(0, high, 0.4);
  return { lamps: [{ x, y, z }], solids: [{ points: AROUND.map(([a, b]) => [atX + a * 0.2, atZ + b * 0.2]), y0: foot, y1: foot + 2.4 }] };
}
