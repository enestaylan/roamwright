/**
 * A stand of broad steps in the open, on which people sit and look out over a square: as wide at the back as at the foot or wider, its steps of
 * stone, of boards or of glass with light under it, panes or walls at its sides and a wall behind. One climbs it as any ground: its steps are areas of
 * a laid ground (`layGround`), and its sides are faces and bars that stand on them. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { stepStand } from 'roamwright/geometry/towns/step-stand.js';
 *
 * // glass steps alight from within, spreading towards the back, panes at the sides
 * const glow = stepStand({ x: 0, z: 0, yaw: 0, width: 10, back: 16, deep: 18, high: 5, steps: 28, tread: { surface: 'signal', colour: 0xc8102e }, strip: {} });
 * // three high rows of boards on a court
 * stepStand({ x: 30, z: 0, yaw: Math.PI / 2, width: 24, deep: 4, high: 1.5, steps: 3, tread: { surface: 'wood', colour: 0x9a7650 }, sides: 'none' });
 * // steps of stone before a hall, low walls beside them
 * stepStand({ x: 0, z: 40, yaw: Math.PI, width: 30, deep: 8, high: 2.4, steps: 15, tread: { surface: 'stone', colour: 0xb9b1a2 }, nose: { width: 0.08, colour: 0x6d6a64 }, sides: 'wall' });
 * const walls = new CityFaces(), glass = new CityFaces({ panes: true });
 * glow.build(walls, glass);
 * ```
 *
 * @level part
 * @need a stand of steps to sit on and look out from: glowing glass, boards or stone
 * @module
 */
import { OPEN_SKY, ROOM, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { createHash, drawnOf } from '../../math/numbers/random.js';
import { paint } from '../builder/stuff.js';
import { addPane } from './city-window.js';

const NOSE = { width: 0.05, surface: 'metal', colour: 0xb9bcbd, wear: 0.3 },
  STRIP = { high: 0.05, surface: 'metal', colour: 0x2a2022, wear: 0.3 },
  TREAD = { surface: 'stone', colour: 0xb2aa9c, wear: 0.4 },
  WALL = { surface: 'metal', colour: 0x5b5f62, wear: 0.3 },
  PANE = [0.32, 0.4, 0.4], // linear: the tint of the panes at its sides
  RAIL = 1.05, // metres a side stands over the steps
  THIN = 0.06, // and how thick a pane's frame is; a wall is
  CLEAR = 0.02, // how far a pane is off the ends of the treads
  THICK = 0.35,
  SITS = { apart: 0.62, edge: 0.3, party: 3 }, // metres between two who sit on a step, and to its edge; and how many come together
  SEATED = Object.freeze({ ground: 5, cross: 1.4 }), // how those who sit there sit (rest-ways.js), each way against the others
  DOING = Object.freeze({ '': 5, phone: 4, chat: 4, eat: 1, drink: 1.6, read: 0.4, listen: 0.6 }), // and what they do meanwhile (pastimes.js)
  RUN = 2; // steps one piece of a side goes over

/** How the sides of a stand may be. */
export const STAND_SIDES = Object.freeze(['glass', 'wall', 'none']);

/**
 * Plans a stand.
 *
 * @param {object} o
 * @param {number} o.x Its middle on the ground, metres. @param {number} o.z
 * @param {number} [o.yaw=0] The way those who sit on it look, radians; 0 looks along +z.
 * @param {number} o.width How wide it is at the foot. @param {number} [o.back=o.width] And at the back.
 * @param {number} o.deep From the foot to the back. @param {number} o.high How high its last step lies over the ground.
 * @param {number} o.steps How many.
 * @param {number} [o.y=0] The height of the ground it stands on.
 * @param {{ surface?: string, colour?: number, wear?: number }} [o.tread] What the steps are of, a name of `SURFACE`; `signal` is alight by day and by night, `lamp` by night.
 * @param {{ width?: number, surface?: string, colour?: number, wear?: number } | null} [o.nose=null] The edge of every step, `width` metres of its tread and the whole of its riser, of another colour or stuff, by which one tells them apart.
 * @param {{ high?: number, surface?: string, colour?: number, wear?: number } | null} [o.strip=null] A strip of metal along the front of every step, `high` metres, a finger before it: steps of one colour are told apart by it from far off, and glass has its frame.
 * @param {'glass' | 'wall' | 'none'} [o.sides='glass'] What stands beside them. @param {{ surface?: string, colour?: number, wear?: number }} [o.wall] What walls and frames are of.
 * @returns {{ areas: object[], outline: number[][], solids: object[], seats: (o?: { taken?: number, seed?: number, from?: number, ways?: Record<string, number>, doing?: Record<string, number> }) => object[], build: (walls: import('../builder/city-surface.js').CityFaces, glass: import('../builder/city-surface.js').CityFaces) => void }}
 *   `areas` for `layGround`, after those it stands on; `outline` its ground plan; `solids` what holds a walker at its sides and its back, for `addHouses`; `build` adds the sides and the back;
 *   `seats({ taken, seed, from, ways, doing })` tells who sits on its steps, for `createOpenWalkers`: the share of its places taken, by parties, from which step up; how often each
 *   way to sit is met (`ground`, `cross`) and what they do there (`phone`, `chat`, `eat`, `drink` ..., '' for nothing).
 */
export function stepStand({
  x,
  z,
  yaw = 0,
  width,
  back = width,
  deep,
  high,
  steps,
  y = 0,
  tread,
  nose = null,
  strip = null,
  sides = 'glass',
  wall,
}) {
  if (!STAND_SIDES.includes(sides)) throw new RangeError(`stepStand: sides are one of ${STAND_SIDES.join(', ')} (they are ${sides})`);
  if (!(steps >= 1 && deep > 0 && width > 0)) throw new RangeError('stepStand: it has a width, a depth and at least one step');
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    // across to the right of who looks at it from its foot, and back from the foot
    at = (across, far) => {
      const out = deep / 2 - far;
      return [x + across * cos + out * sin, z - across * sin + out * cos];
    },
    halfAt = far => (width + ((back - width) * far) / deep) / 2,
    stepDeep = deep / steps,
    rise = high / steps,
    outline = [at(-width / 2, 0), at(width / 2, 0), at(back / 2, deep), at(-back / 2, deep)],
    areas = Array.from({ length: steps }, (_, i) => {
      const far = i * stepDeep,
        half = halfAt(far);
      return {
        ...TREAD,
        ...tread,
        points: [at(-half, far), at(half, far), at(back / 2, deep), at(-back / 2, deep)],
        y: y + rise * (i + 1),
        seed: i & 255,
        ...(nose && { edge: { ...NOSE, ...nose } }),
      };
    }),
    runs = Array.from({ length: Math.ceil(steps / RUN) }, (_, i) => [i * RUN, Math.min(steps, (i + 1) * RUN)]),
    topOf = to => y + rise * to + RAIL,
    thick = sides === 'wall' ? THICK : THIN,
    pieces =
      sides === 'none'
        ? []
        : [-1, 1].flatMap(side =>
            runs.map(([from, to]) => {
              const [a, b] = [from * stepDeep, to * stepDeep],
                [near, far] = [at(side * halfAt(a), a), at(side * halfAt(b), b)];
              return { ends: side > 0 ? [near, far] : [far, near], from, to, side };
            }),
          );
  const thinWall = ([from, to], y1) => {
    const { frame } = wallFrame(from, to, y),
      inward = ([px, pz]) => [px - frame.nx * thick, pz - frame.nz * thick];
    return { points: [from, to, inward(to), inward(from)], y0: y, y1 };
  };
  return {
    areas,
    outline,
    seats({ taken = 0.4, seed = 1, from: lowest = 2, ways = SEATED, doing = DOING } = {}) {
      const rolled = createHash(seed),
        hash = (which, salt) => rolled(which, salt, 0),
        sat = [];
      for (let step = lowest; step < steps; step++) {
        const far = step * stepDeep + Math.min(SITS.edge, stepDeep * 0.8),
          half = halfAt(far) - 0.5,
          places = Math.floor((2 * half) / SITS.apart);
        for (let i = 0; i < places; i++) {
          const party = step * 101 + Math.floor((i + hash(step, 3) * SITS.party) / SITS.party);
          if (hash(party, 7) > taken * 1.25 || hash(step * 211 + i, 5) > 0.8) continue;
          const across = -half + (i + 0.5 + 0.24 * (hash(step * 211 + i, 9) - 0.5)) * SITS.apart,
            [sx, sz] = at(across, far);
          sat.push({
            x: sx,
            y: y + rise * (step + 1),
            z: sz,
            // those of a party turn to one another, others look where they like
            yaw: yaw + (hash(step * 211 + i, 11) - 0.5) * (hash(party, 13) < 0.5 ? 1.3 : 0.6),
            role: drawnOf(ways, hash(step * 211 + i, 15)),
            at: drawnOf(doing, hash(step * 211 + i, 17)),
            perch: rise,
          });
        }
      }
      return sat;
    },
    solids: [...pieces.map(({ ends, to }) => thinWall(ends, topOf(to))), thinWall([outline[2], outline[3]], y + high + RAIL)],
    build(walls, glass) {
      const { surface, colour, wear } = { ...WALL, ...wall },
        use = () => walls.use(SURFACE[surface], paint(walls, colour), wear, 3);
      for (const { ends, from, to, side } of pieces) {
        const { frame, length } = wallFrame(...ends, y),
          [low, up] = [rise * from, rise * to],
          // the higher end is the far one, which lies at the end of a right side and at the start of a left one
          [left, right] = side > 0 ? [low, up] : [up, low];
        walls.place(frame, OPEN_SKY);
        use();
        if (sides === 'wall') {
          walls.slab([0, length], [0, up + RAIL * 0.4], [-THICK, 0], SIDE.all);
          continue;
        }
        glass.place(frame, OPEN_SKY);
        const room = { kind: ROOM.rail, u: 0, v: low, width: length, height: 1, seed: from & 255, colour: PANE };
        addPane(glass, [0.03, length - 0.03], [low, up + RAIL], CLEAR, room);
        walls.bar([0, left + RAIL, -THIN / 2], [length, right + RAIL, -THIN / 2], THIN / 2);
        walls.slab([0, THIN], [0, left + RAIL], [-THIN, 0], SIDE.all);
      }
      if (strip) {
        const { high: tall, ...own } = { ...STRIP, ...strip };
        walls.use(SURFACE[own.surface], paint(walls, own.colour), own.wear, 5);
        for (let i = 0; i < steps; i++) {
          const { frame, length } = wallFrame(...[-1, 1].map(side => at(side * halfAt(i * stepDeep), i * stepDeep)), y),
            top = rise * (i + 1);
          walls.place(frame, OPEN_SKY);
          walls.slab([0, length], [top - tall, top + 0.004], [-0.01, 0.02], SIDE.front + SIDE.top + SIDE.bottom);
        }
      }
      const { frame, length } = wallFrame(outline[2], outline[3], y);
      walls.place(frame, OPEN_SKY);
      use();
      walls.slab([0, length], [0, high], [0, 0.08], SIDE.all);
      if (sides === 'none') return;
      for (const up of [0.55, RAIL]) walls.bar([0, high + up, 0], [length, high + up, 0], THIN / 2);
      const posts = Math.max(1, Math.round(length / 2));
      for (let i = 0; i <= posts; i++) {
        const u = (length * i) / posts;
        walls.bar([u, high, 0], [u, high + RAIL, 0], THIN / 2);
      }
    },
  };
}
