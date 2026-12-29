/**
 * A slim tower of today beside a house, clad in slabs: square with its corners cut, narrowing in stages, with narrow slots that are lit at night, small box
 * balconies on its four sides and a tall pointed cap. A minaret, the bell tower of a church, the clock or stair tower of a school. An old one of many sides, in
 * a builder's stone, is `slenderTower` (geometry/towns/slender-tower.js). Told in `around` as `towers`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layCladTower } from 'roamwright/geometry/premises/clad-tower.js';
 *
 * const faces = new CityFaces(),
 *   slots = [{ from: 4, to: 12, wide: 0.3 }];
 * layCladTower({ at: [0, 0], wide: 3.3, stages: [{ to: 16, wide: 2.8, slots }, { to: 30, wide: 1.8 }], balconies: [{ up: 16 }], cap: { high: 8 } }).build(faces); // a minaret
 * layCladTower({ at: [12, 0], wide: 4, cut: 0, stages: [{ to: 14, wide: 4, slots: [{ from: 10, to: 13, wide: 2 }] }], cap: { high: 3, ends: 'cross' } }).build(faces); // bells
 * layCladTower({ at: [24, 0], wide: 3, stages: [{ to: 12, wide: 3 }], wall: { surface: 'brick', colour: 0x9a5a40 }, cap: null }).build(faces); // a stair
 * ```
 *
 * @level part
 * @need a minaret, a bell tower or a clock tower of today beside a house
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const WALL = Object.freeze({ surface: 'travertine', colour: 0xd9cfba, wear: 0.25 }),
  CAP = Object.freeze({ high: 6, out: 0.12, tip: 0, surface: 'metal', colour: 0xa88748, wear: 0.1, ends: 'crescent' }),
  SLOT = Object.freeze({ wide: 0.3, sunk: 0.5, colour: 0xffd9a0, glow: 0.5 }),
  BALCONY = Object.freeze({ wide: 1.2, out: 0.7, high: 1, thick: 0.12, door: 2 }),
  ENDS = ['crescent', 'cross', 'ball', 'none'],
  SIDES = 4,
  TALLEST = 6; // metres one face is high at most

const use = (faces, { surface, colour, wear = 0.2 }, seed = 5) => faces.use(SURFACE[surface], C(colour), wear, seed);

// What stands on the point of the cap, `up` metres high there.
function buildEnd(faces, ends, up, size) {
  if (ends === 'none') return;
  faces.drum([0, up - 0.3, 0], 0.3 + size * 0.5, [0.045, 0.03], 8);
  const ball = (at, radius) =>
    faces.turned([0, at, 0], Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * Math.PI) * radius, -Math.cos((i / 6) * Math.PI) * radius]), { sides: 12 }); // prettier-ignore
  ball(up + size * 0.12, size * 0.13);
  if (ends === 'ball') return;
  const from = up + size * 0.5;
  if (ends === 'cross') {
    faces.bar([0, from, 0], [0, from + size, 0], 0.045);
    faces.bar([-size * 0.32, from + size * 0.66, 0], [size * 0.32, from + size * 0.66, 0], 0.045);
    return;
  }
  // a new moon, thin at its horns, open to the sky
  const radius = size * 0.42,
    steps = 14;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i, i + 1].map(k => Math.PI * (0.86 + (1.28 * k) / steps) + Math.PI / 2 - Math.PI * 0.5),
      at = angle => [Math.sin(angle) * radius, from + radius + Math.cos(angle) * radius, 0];
    faces.bar(at(a), at(b), 0.022 + 0.05 * Math.sin(((i + 0.5) / steps) * Math.PI));
  }
}

/**
 * Lays one.
 *
 * @param {object} o Metres, in the plan's frame.
 * @param {number[]} o.at Its middle, `[x, z]`.
 * @param {number} [o.turn=0] Radians its first side is turned from the south.
 * @param {number} [o.y=0] The floor it stands on. @param {number} [o.sunk=6] How far it goes down under that.
 * @param {number} [o.wide=3] Its breadth at the foot. @param {number} [o.cut=0.18] How much of its breadth each cut corner takes, 0 for sharp ones.
 * @param {{ to: number, wide: number, step?: number, slots?: { from: number, to: number, wide?: number, sunk?: number, colour?: number, glow?: number }[] }[]} o.stages From the foot
 *   up: how high each reaches, how broad it is there, how much narrower the next begins (`step`), and its slots, the same on each side, heights over the floor.
 * @param {{ up: number, wide?: number, out?: number, high?: number }[]} [o.balconies] On all four sides.
 * @param {{ high?: number, out?: number, tip?: number, surface?: string, colour?: number, ends?: 'crescent' | 'cross' | 'ball' | 'none' } | null} [o.cap] `null` for a flat top. `tip` is the radius in metres of a flat end to the cap, zero for a point.
 * @param {{ surface?: string, colour?: number, wear?: number }} [o.wall]
 * @returns {{ top: number, solids: { points: number[][], y0: number, y1: number }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }} `top` is its height with its cap.
 */
export function layCladTower({ at, turn = 0, y = 0, sunk = 6, wide = 3, cut = 0.18, stages, balconies = [], cap = {}, wall }) {
  if (!stages?.length) throw new TypeError('A clad tower needs `stages`: how high each reaches and how broad it is there');
  const stuff = { ...WALL, ...wall },
    crown = cap && { ...CAP, ...cap },
    shaft = stages.at(-1),
    top = y + shaft.to + (crown?.high ?? 0);
  if (crown && !ENDS.includes(crown.ends)) throw new TypeError(`A tower ends in ${ENDS.join(', ')} (it is "${crown.ends}")`);
  stages.forEach(({ to }, i) => {
    if (!(to > (stages[i - 1]?.to ?? 0))) throw new RangeError(`Stage ${i} of a clad tower ends at ${to} m, no higher than it begins`);
  });
  const corner = (u, v) => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      return [at[0] + (u * cos + v * sin) * (wide / 2), at[1] + (v * cos - u * sin) * (wide / 2)];
    },
    sideFrame = k => {
      const angle = turn + (k * Math.PI) / 2;
      return { x: at[0], y, z: at[1], ax: Math.cos(angle), az: -Math.sin(angle), nx: Math.sin(angle), nz: Math.cos(angle) };
    };
  return {
    top,
    solids: [{ points: [corner(-1, -1), corner(-1, 1), corner(1, 1), corner(1, -1)], y0: y - sunk, y1: y + shaft.to }],
    build(faces) {
      let [low, broad] = [-sunk, wide];
      for (const [i, { to, wide: narrow, step = 0, slots = [] }] of stages.entries()) {
        const from = i ? stages[i - 1].to : 0,
          breadth = v => broad + ((narrow - broad) * Math.max(0, v - from)) / (to - from);
        for (let k = 0; k < SIDES; k++) {
          faces.place(sideFrame(k), OPEN_SKY);
          buildSide(faces, { low, to, breadth, slots: slots.map(slot => ({ ...SLOT, ...slot })) });
        }
        const next = narrow - step;
        if (step > 0) {
          faces.place(sideFrame(0), OPEN_SKY);
          use(faces, stuff);
          faces.turned([0, to, 0], [[0, 0], [narrow * 0.7, 0]].toReversed(), { sides: 4, arc: [0.125, 1.125] }); // prettier-ignore
        }
        [low, broad] = [to, next];
      }
      for (const told of balconies) for (let k = 0; k < SIDES; k++) buildBalcony(faces, k, { ...BALCONY, ...told });
      faces.place(sideFrame(0), OPEN_SKY);
      const head = shaft.to,
        reach = (shaft.wide / 2 + (crown?.out ?? 0)) * Math.SQRT2 * (1 - cut * 0.5);
      if (!crown) {
        use(faces, stuff);
        faces.turned([0, head, 0], [[reach, 0], [0, 0.05]], { sides: 4, arc: [0.125, 1.125] }); // prettier-ignore
        return;
      }
      use(faces, crown);
      const { high, tip } = crown;
      // Straight sides to a flat end, hollowed a little to a point.
      const line = tip
        ? [[reach, 0], [tip, high]]
        : [[reach * 0.8, 0], [reach * 0.96, 0.02], [reach * 0.96, 0.22], [reach * 0.8, 0.3], [reach * 0.52, high * 0.36], [reach * 0.2, high * 0.74], [0.03, high]]; // prettier-ignore
      const octagon = { sides: 8, arc: [-1 / 16, 15 / 16] };
      faces.turned([0, head, 0], line, octagon);
      if (tip) faces.turned([0, head + high, 0], [[tip, 0], [0, 0]], octagon); // prettier-ignore
      buildEnd(faces, crown.ends, head + high, Math.min(2.2, 0.5 + shaft.wide * 0.6));
    },
  };

  function buildSide(faces, { low, to, breadth, slots }) {
    const marks = [low, to, ...slots.flatMap(({ from, to: end }) => [from, end])].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-3), // prettier-ignore
      levels = marks.flatMap((v, i) => {
        const next = marks[i + 1] ?? v,
          parts = Math.max(1, Math.ceil((next - v) / TALLEST));
        return next === v ? [v] : Array.from({ length: parts }, (_, k) => v + ((next - v) * k) / parts);
      }),
      flat = v => (breadth(v) / 2) * (1 - cut),
      put = (a, b, v0, v1) => faces.face([[a(v0), v0, breadth(v0) / 2], [b(v0), v0, breadth(v0) / 2], [a(v1), v1, breadth(v1) / 2], [b(v1), v1, breadth(v1) / 2]]); // prettier-ignore
    levels.slice(1).forEach((v1, i) => {
      const v0 = levels[i],
        middle = (v0 + v1) / 2,
        slot = slots.find(({ from, to: end }) => middle > from && middle < end),
        half = slot ? slot.wide / 2 : 0;
      use(faces, stuff);
      if (!slot) put(v => -flat(v), flat, v0, v1);
      else {
        put(v => -flat(v), () => -half, v0, v1); // prettier-ignore
        put(() => half, flat, v0, v1);
      }
      if (!cut) return;
      const edge = v => [flat(v), v, breadth(v) / 2],
        turned = v => [breadth(v) / 2, v, flat(v)],
        long = Math.SQRT2 * (breadth(v0) / 2) * cut;
      faces.face([edge(v0), turned(v0), edge(v1), turned(v1)], [[0, v0], [long, v0], [0, v1], [long, v1]]); // prettier-ignore
    });
    for (const { from, to: end, wide: open, sunk: deep, colour, glow } of slots) {
      const half = open / 2,
        back = Math.min(breadth(from), breadth(end)) / 2 - deep,
        [foot, head] = [from, end].map(v => breadth(v) / 2);
      use(faces, stuff);
      faces.shade = 0.6;
      // its sides narrow inward
      const inner = half * 0.6;
      faces.face([[-half, from, foot], [-inner, from, back], [-half, end, head], [-inner, end, back]]); // prettier-ignore
      faces.face([[inner, from, back], [half, from, foot], [inner, end, back], [half, end, head]]); // prettier-ignore
      faces.face([[-half, from, foot], [half, from, foot], [-inner, from, back], [inner, from, back]]); // prettier-ignore
      faces.face([[-inner, end, back], [inner, end, back], [-half, end, head], [half, end, head]]); // prettier-ignore
      faces.shade = 1;
      faces.use(SURFACE.lamp, C(colour), 1 - glow, 5);
      faces.panel(-inner, from, inner, end, back);
    }
  }

  function buildBalcony(faces, k, { up, wide: broad, out, high, thick, door }) {
    const stage = stages.find(({ to }) => up <= to) ?? shaft,
      deep = stage.wide / 2 - 0.05,
      half = broad / 2;
    faces.place(sideFrame(k), OPEN_SKY);
    use(faces, stuff);
    faces.slab([-half, half], [up - 0.2, up], [deep, deep + out]);
    faces.slab([-half, half], [up, up + high], [deep + out - thick, deep + out], SIDE.all - SIDE.bottom);
    for (const side of [-1, 1]) faces.slab([side * half - (side > 0 ? thick : 0), side * half + (side < 0 ? thick : 0)], [up, up + high], [deep, deep + out - thick], SIDE.all - SIDE.bottom); // prettier-ignore
    faces.use(SURFACE.lamp, C(SLOT.colour), 0.6, 5);
    faces.panel(-half * 0.6, up, half * 0.6, up + door, deep + 0.06 + (stage.wide / 2 - deep));
  }
}
