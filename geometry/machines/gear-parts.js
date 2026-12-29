/**
 * What turns, hangs and pulls in a machine: drums and the trestles they turn in, a wheel that men tread, blocks, ropes and chains, a hook with
 * what it carries, a counterweight. A gate, a crane, a mill and an engine of war take them alike. Worker-safe.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * const stand = trestles(yard, { wide: 1.4, high: 0.9 });
 * drum(yard, { at: stand.drum.at, fits: stand.drum, spikes: 4 });
 * ```
 *
 * @level part
 * @need a windlass, a rope, a hook with its load or a counterweight for a machine of my own
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sackLying } from '../props/prop-sacks.js';
import { acrossAt, alongAt, beam, jointOn, turned, uprightAt, within, woodOf } from '../vehicles/part-stuffs.js';

/** The colours machines are made in unless they are told others: weathered timber, wrought iron, hemp, rough stone (sRGB hex). */
export const MACHINE_STUFFS = Object.freeze({ wood: 0x7a6a56, iron: 0x3f3f42, rope: 0x9a8a66, stone: 0x8a8275 });
const { wood: WOOD, iron: IRON, rope: ROPE, stone: STONE } = MACHINE_STUFFS;

/** The ways out of a joint: `DOWN`, `UP`, to +x (`LEFT`), to -x (`RIGHT`) and to -z (`BACK`). */
export const DOWN = new Matrix4().makeRotationX(Math.PI / 2),
  UP = new Matrix4().makeRotationX(-Math.PI / 2),
  LEFT = new Matrix4().makeRotationY(Math.PI / 2),
  RIGHT = new Matrix4().makeRotationY(-Math.PI / 2),
  BACK = new Matrix4().makeRotationY(Math.PI);

/**
 * Two trestles on the ground, with a shaft to turn between them. Joints: `drum`, at the one end of it, looking to the other, as `wide` as they
 * are apart; `rope`, where a rope comes on it from below; `fall`, before it, looking down, and `hook`, where what is let down on that rope hangs, `low` metres over
 * the ground or, down a well, under it.
 */
export const trestles = definePart(
  'trestles',
  {
    wide: [1.5, 0.3, 8, 'm'],
    high: [1, 0.2, 6, 'm'],
    thick: [0.12, 0.03, 0.6, 'm'],
    low: [0, -200, 6, 'm'], // under the ground for a well
    wood: [WOOD],
  },
  (into, own) => {
    const { wide, high, thick, detail } = own,
      tone = woodOf(own.wood, own.seed),
      half = wide / 2,
      foot = high * 0.45;
    within(into, own, ['wood'], timber => {
      for (const x of [-half, half]) {
        for (const z of [-foot, foot]) {
          const beside = x + Math.sign(z) * 0.006; // the two cross at their heads, where no side of the one is to lie in a side of the other
          stick(timber, [beside, 0, z], [beside, high + thick * 0.4, 0], thick, tone(), defaultUnitShapes().box);
        }
        if (!detail) beam(timber, alongAt(x, thick * 0.4, foot + thick / 2), [thick, thick * 0.8], dim(tone(), 0.85));
      }
    });
    return {
      drum: jointOn(own, [-half - thick, high, 0], wide + thick * 2, 0, LEFT),
      rope: jointOn(own, [0, high + 0.18, 0]),
      fall: jointOn(own, [0, high, 0.18], undefined, undefined, DOWN),
      hook: jointOn(own, [0, own.low, 0.18], undefined, Math.max(0, high - own.low - 0.5)),
    };
  },
);

/**
 * A drum with rope wound on it, along +z, turned by `spikes` set in its head or by a crank at each end. Joint: `rim`, as `deep` as the rope lies
 * on it, by which it turns as a rope is hauled.
 */
export const drum = definePart(
  'drum',
  {
    long: [null, 0.1, 20, 'm'],
    thick: [0.32, 0.03, 4, 'm'],
    spikes: [4, 0, 12],
    reach: [0.75, 0.1, 4, 'm'], // of a spike or a crank, from the middle
    crank: [false],
    wound: [0.5, 0, 1, 'share'], // of its length that rope lies on
    wood: [WOOD],
    iron: [IRON],
    rope: [ROPE],
  },
  (into, own) => {
    const { thick, spikes, crank, wound, detail } = own,
      long = own.long ?? own.fits?.wide ?? 1.7,
      reach = Math.max(own.reach, thick * 0.6),
      tone = woodOf(own.wood, own.seed),
      radius = thick / 2,
      over = radius * 1.3, // the rope on it
      from = (long * (1 - wound)) / 2,
      to = long - from,
      sides = detail ? 8 : 14;
    within(into, own, ['wood', 'cloth', 'trim'], (timber, cloth, metal) => {
      const body = tone();
      turned(timber, [[0, 0, body], [0, radius, body], [long, radius, body], [long, 0, body]], sides); // prettier-ignore
      if (wound > 0) {
        const coil = dim(C(own.rope), 0.72), // darkened by handling and tar
          turns = detail ? 1 : Math.max(2, Math.min(9, Math.round((to - from) / 0.13))),
          step = (to - from) / turns,
          rings = [[from, radius, coil]];
        for (let i = 0; i < turns; i++) {
          const shade = dim(coil, i % 2 ? 1.05 : 0.85);
          rings.push(
            [from + step * (i + 0.12), over, shade],
            [from + step * (i + 0.88), over, shade],
            [from + step * (i + 1), over * 0.94, shade],
          );
        }
        turned(cloth, [...rings, [to, radius, coil]], sides);
        for (const z of [from - 0.06, to]) turned(timber, [[z, radius, body], [z, over * 1.3, body], [z + 0.06, over * 1.3, body], [z + 0.06, radius, body]], sides); // prettier-ignore
      }
      if (crank)
        for (const end of [0, long]) {
          const out = end ? 1 : -1;
          stick(metal, [0, 0, end], [0, reach * out, end + out * 0.12], 0.045, C(own.iron));
          stick(metal, [0, reach * out, end + out * 0.12], [0, reach * out, end + out * 0.45], 0.05, tone());
        }
      else
        for (let k = 0; k < spikes; k++) {
          const a = (k * TAU) / spikes + 0.3;
          stick(timber, [0, 0, long - 0.1], [Math.cos(a) * reach, Math.sin(a) * reach, long - 0.1], 0.05, dim(tone(), 1.1));
        }
    });
    return { rim: jointOn(own, [0, 0, long / 2], long, wound > 0 ? over * 2 : thick) };
  },
);

/**
 * A great wheel that men tread from within, its axle along +z: what turns a harbour's crane or a builder's hoist. Joint: `rim`, as `deep` as the
 * drum on its axle, by which it turns as a rope is hauled.
 */
export const treadwheel = definePart(
  'treadwheel',
  {
    high: [3.6, 1, 10, 'm'],
    wide: [1.1, 0.4, 4, 'm'],
    long: [null, 0.5, 12, 'm'],
    thick: [0.36, 0.1, 1.5, 'm'],
    wood: [WOOD],
    rope: [ROPE],
  },
  (into, own) => {
    const { high, wide, thick, detail } = own,
      long = own.long ?? Math.max(own.fits?.wide ?? 0, wide + 1),
      tone = woodOf(own.wood, own.seed),
      radius = high / 2,
      spokes = 8,
      count = detail ? 12 : 24,
      coil = dim(C(own.rope), 0.75),
      from = 0.15;
    within(into, own, ['wood', 'cloth'], (timber, cloth) => {
      const body = tone();
      turned(timber, [[0, 0, body], [0, thick / 2, body], [long, thick / 2, body], [long, 0, body]], 10); // prettier-ignore
      turned(cloth, [[long - 0.75, thick / 2, coil], [long - 0.72, thick * 0.62, coil], [long - 0.15, thick * 0.62, coil], [long - 0.12, thick / 2, coil]], 10); // prettier-ignore
      for (let k = 0; k < count; k++) {
        const a = (k * TAU) / count,
          next = ((k + 1) * TAU) / count,
          at = (angle, r, z) => [Math.cos(angle) * r, Math.sin(angle) * r, z];
        // the boards they walk on, and a rim to each side
        beam(timber, [at(a, radius - 0.06, from), at(a, radius - 0.06, from + wide)], [(TAU * radius) / count - 0.02, 0.04], tone(), {
          side: [-Math.sin(a), Math.cos(a), 0],
        });
        for (const z of [from, from + wide]) beam(timber, [at(a, radius, z), at(next, radius, z)], [0.09, 0.16], tone());
      }
      for (let k = 0; k < spokes; k++) {
        const a = (k * TAU) / spokes;
        for (const z of [from, from + wide])
          beam(timber, [[0, 0, z], [Math.cos(a) * radius, Math.sin(a) * radius, z]], [0.1, 0.1], tone(), { ends: false }); // prettier-ignore
      }
    });
    return { rim: jointOn(own, [0, 0, long - 0.43], long, thick * 1.24) };
  },
);

/** A grooved wheel in a frame that a rope runs over, its axle along +z: at a hoist's head or a mine's. Joint: `rim`, its height. */
export const sheave = definePart(
  'sheave',
  { high: [null, 0.05, 8, 'm'], thick: [null, 0.02, 1, 'm'], spokes: [6, 0, 16], iron: [IRON] },
  (into, own) => {
    const { spokes, detail } = own,
      high = own.high ?? (own.fits?.deep || 0.5),
      radius = high / 2,
      thick = own.thick ?? Math.max(0.05, high * 0.1),
      half = thick / 2,
      metal = C(own.iron);
    within(into, own, ['trim'], trim => {
      const sides = detail ? 12 : 20,
        ring = [[-half, radius * 0.86, metal], [-half, radius, metal], [0, radius * 0.95, metal], [half, radius, metal], [half, radius * 0.86, metal], [-half, radius * 0.86, metal]]; // prettier-ignore
      turned(trim, spokes ? ring : [[-half, 0, metal], ...ring.slice(1, 4), [half, 0, metal]], sides);
      for (let k = 0; k < spokes; k++) {
        const a = (k * TAU) / spokes;
        stick(trim, [0, 0, 0], [Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9, 0], half * 0.7, metal);
      }
      stick(trim, [0, 0, -thick * 1.4], [0, 0, thick * 1.4], thick * 0.9, metal);
    });
    return { rim: jointOn(own, [0, 0, 0], thick, high) };
  },
);

/**
 * A rope along +z, or a chain with `links`; as long as told, or as far as the joint it `joins` is. A kind that says in `moves` that it
 * `ties` two parts has it drawn between them, wherever they are. Joint: `end`.
 */
export const rope = definePart(
  'rope',
  { long: [null, 0.01, 200, 'm'], thick: [0.03, 0.002, 0.5, 'm'], links: [false], rope: [ROPE], iron: [IRON] },
  (into, own) => {
    const { at, joins, thick, links, detail } = own,
      end = new Matrix4();
    let own2 = own,
      long = own.long ?? 2;
    if (joins && !own.long) {
      const from = at ?? end,
        reach = [0, 1, 2].map(i => joins.at.elements[12 + i] - from.elements[12 + i]);
      long = Math.hypot(...reach);
      // turned to it from wherever its joint looks
      own2 = { ...own, at: new Matrix4().lookAt({ x: reach[0], y: reach[1], z: reach[2] }, { x: 0, y: 0, z: 0 }, Math.abs(reach[1]) > long * 0.999 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }).setPosition(from.elements[12], from.elements[13], from.elements[14]) }; // prettier-ignore
    }
    within(into, own2, links ? ['trim'] : ['cloth'], builder => {
      if (!links || detail) {
        stick(builder, [0, 0, 0], [0, 0, long], thick, C(links ? own.iron : own.rope));
        return;
      }
      const step = thick * 3.2,
        count = Math.max(1, Math.round(long / step)),
        metal = C(own.iron);
      for (let i = 0; i < count; i++) {
        const z = (i + 0.5) * (long / count);
        beam(builder, [[0, 0, z - step * 0.62], [0, 0, z + step * 0.62]], i % 2 ? [thick, thick * 2.2] : [thick * 2.2, thick], metal); // prettier-ignore
      }
    });
    return { end: jointOn(own2, [0, 0, long]) };
  },
);

/** A block with its wheel in a wooden shell, hung from its joint along +z, which looks down. Joint: `fall`, where the rope comes out of it. */
export const block = definePart(
  'block',
  { size: [0.5, 0.05, 3, 'm'], hung: [null, 0, 6, 'm'], wood: [WOOD], iron: [IRON] },
  (into, own) => {
    const { size } = own,
      hung = own.hung ?? size,
      shell = dim(C(own.wood), 0.8),
      metal = C(own.iron);
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      if (hung) beam(trim, [[0, 0, 0], [0, 0, hung + size * 0.2]], [size * 0.1, size * 0.1], metal); // prettier-ignore
      beam(timber, [[0, 0, hung], [0, 0, hung + size]], [size * 0.4, size * 0.64], shell); // prettier-ignore
      for (const x of [-1, 1]) stick(trim, [x * size * 0.2, 0, hung + size / 2], [x * size * 0.25, 0, hung + size / 2], size * 0.52, metal);
    });
    return { fall: jointOn(own, [0, 0, hung + size]) };
  },
);

/** An iron hook on its eye, hanging under its joint, which is level. Joints: `eye`, where the rope is made fast; `load`, where what it carries hangs. */
export const hook = definePart('hook', { size: [0.3, 0.05, 4, 'm'], iron: [IRON] }, (into, own) => {
  const { size } = own,
    metal = C(own.iron),
    { cone6 } = defaultUnitShapes();
  within(into, own, ['trim'], trim => {
    trim.add(cone6, metal, TRS(0, -size * 0.72, 0, size * 0.42, size * 0.75, size * 0.42));
    // the bend: from under the shank round to its tip
    const bend = k => [Math.sin(k) * size * 0.3 - size * 0.02, -size * 0.98 + Math.cos(k) * size * 0.3, 0];
    for (const [from, to] of [[0.2, 1.4], [1.4, 2.7], [2.7, 4], [4, 5]]) stick(trim, bend(from), bend(to), size * 0.14, metal); // prettier-ignore
  });
  return { eye: jointOn(own, [0, 0, 0]), load: jointOn(own, [0, -size, 0]) };
});

// What can hang on a hook, each written with its top `low` metres under it.
const GOODS = {
  sacks({ cloth }, { size, low, color, random }) {
    const high = size * 0.38;
    for (let k = 0; k < 2; k++)
      sackLying(cloth, dim(color(0x8a7a5a), 0.92 + random() * 0.16), {
        x: 0,
        y: -low - high * 2 + k * high * 0.94,
        z: (k - 0.5) * size * 0.1,
        ry: Math.PI / 2 + (k - 0.5) * 0.2,
        long: size,
        wide: size * 0.56,
        high,
      });
    return high * 2;
  },
  stone({ stone }, { size, low, color }) {
    stone.box(0, -low - size * 0.62, 0, size * 0.9, size * 0.62, size * 0.8, color(0xa49a84));
    return size * 0.62;
  },
  crate({ timber, trim }, { size, low, color, iron }) {
    const tone = color(0x8a6f4a),
      high = size * 0.8;
    timber.box(0, -low - high, 0, size, high, size * 0.8, tone);
    for (const y of [0.12, 0.78]) trim.box(0, -low - high + high * y, 0, size * 1.02, high * 0.08, size * 0.82, iron);
    return high;
  },
  // today's goods come in one size: a steel box, ribbed
  container({ trim }, { size, low, color, iron }) {
    const tone = color(0x3f6f8a),
      [wide, high, deep] = [size * 2.5, size * 1.05, size];
    trim.box(0, -low - high, 0, wide, high, deep, tone);
    for (let k = 0; k < 12; k++)
      for (const z of [-1, 1])
        trim.box(((k + 0.5) / 12 - 0.5) * wide, -low - high * 0.94, (z * deep) / 2, wide / 26, high * 0.88, 0.05, dim(tone, 0.8));
    for (const x of [-1, 1]) trim.box((x * wide) / 2, -low - high, 0, 0.06, high, deep * 1.02, iron);
    return high;
  },
};

/**
 * What hangs on a hook, with its sling: `of` is `'sacks'`, `'stone'`, `'crate'` or `'container'`, `size` its length in metres. Joint: `foot`,
 * under it.
 */
export const burden = definePart(
  'burden',
  { of: ['sacks'], size: [0.85, 0.1, 12, 'm'], sling: [null, 0.05, 10, 'm'], color: [null], rope: [ROPE], iron: [IRON] },
  (into, own) => {
    const { size, of } = own,
      sling = own.sling ?? size * 0.6,
      goods = GOODS[of];
    if (!goods) throw new Error(`A burden is of ${Object.keys(GOODS).join(', ')}; there is no "${of}"`);
    let high = 0;
    within(into, own, ['wood', 'cloth', 'stone', 'trim'], (timber, cloth, stone, trim) => {
      const half = size * (of === 'container' ? 1.2 : 0.38);
      high = goods(
        { timber, cloth, stone, trim },
        { size, low: sling, iron: C(own.iron), random: mulberry32(own.seed), color: hex => C(own.color ?? hex) },
      );
      for (const x of [-half, half])
        for (const z of of === 'container' ? [-size * 0.45, size * 0.45] : [0]) {
          stick(cloth, [0, 0, 0], [x, -sling, z], 0.025, C(own.rope));
          if (of !== 'container') stick(cloth, [x, -sling, z], [x, -sling - high, z], 0.025, C(own.rope));
        }
    });
    return { foot: jointOn(own, [0, -sling - high, 0], size) };
  },
);

/** A box of stones, or one block, that hangs under its joint on two straps and pulls a beam down. `of`: `'stones'`, `'stone'` or `'iron'`. Joints: `eye`, `foot`. */
export const counterweight = definePart(
  'counterweight',
  {
    of: ['stones'],
    wide: [1, 0.1, 10, 'm'],
    high: [1, 0.1, 10, 'm'],
    deep: [1, 0.1, 10, 'm'],
    hung: [0.5, 0, 10, 'm'],
    wood: [WOOD],
    iron: [IRON],
    stone: [STONE],
  },
  (into, own) => {
    const { of, wide, high, deep, hung, detail } = own,
      random = mulberry32(own.seed),
      metal = C(own.iron),
      { rock } = defaultUnitShapes(),
      tone = woodOf(own.wood, own.seed),
      top = -hung;
    within(into, own, ['wood', 'trim', 'stone'], (timber, trim, stone) => {
      const thick = Math.min(0.12, wide * 0.08);
      if (hung) for (const x of [-0.28, 0.28]) beam(trim, uprightAt(x * wide, [top - high * 0.02, 0.02], 0), [thick, thick], metal);
      if (of !== 'stones') {
        (of === 'iron' ? trim : stone).box(0, top - high, 0, wide, high, deep, of === 'iron' ? metal : C(own.stone));
        return;
      }
      timber.box(0, top - high, 0, wide, high, deep, tone());
      if (!detail)
        for (const y of [0.18, 0.8])
          for (const z of [-1, 1]) timber.box(0, top - high + high * y, (z * deep) / 2, wide * 1.04, high * 0.1, 0.06, tone());
      for (let i = 0; i < (detail ? 3 : 6); i++) {
        const lump = Math.min(wide, deep) * 0.3;
        stone.add(rock, C(own.stone, 0.1, random), TRS((random() - 0.5) * wide * 0.7, top - lump * 0.25, (random() - 0.5) * deep * 0.7, lump, lump * 0.75, lump * 0.9, random() * TAU)); // prettier-ignore
      }
    });
    return { eye: jointOn(own, [0, 0, 0]), foot: jointOn(own, [0, top - high, 0], wide, deep) };
  },
);

/**
 * A lattice of iron from one place to another: four chords and the braces between them, as a mast, a jib or a bridge has.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {[number[], number[]]} run The middles of its two ends, metres; it runs along one axis.
 * @param {{ wide: number, thick?: number, bays?: number, inset?: number, detail?: number }} make `wide`: how broad it is; `thick`: its chords; `bays`: how many
 *   crossings, by its length unless told. `inset` keeps the braces back from both ends by this many metres.
 * @param {number[]} color Linear colour.
 */
export function lattice(builder, [from, to], { wide, thick = wide * 0.09, bays, inset = 0, detail = 0 }, color) {
  const axis = [0, 1, 2].reduce((most, i) => (Math.abs(to[i] - from[i]) > Math.abs(to[most] - from[most]) ? i : most), 0),
    [side, other] = [0, 1, 2].filter(i => i !== axis),
    long = Math.abs(to[axis] - from[axis]),
    count = bays ?? Math.max(1, Math.round(long / wide / (detail ? 2 : 1))),
    margin = Math.min(inset / long, 0.49),
    brace = (i, point) => corner(margin + (i / count) * (1 - 2 * margin), ...point),
    corner = (share, a, b) => {
      const place = from.map((value, i) => value + (to[i] - value) * share);
      place[side] += (a * wide) / 2;
      place[other] += (b * wide) / 2;
      return place;
    },
    RING = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // prettier-ignore
  for (const [a, b] of RING) beam(builder, [corner(0, a, b), corner(1, a, b)], [thick, thick], color);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 4; k++) {
      const [one, next] = i % 2 ? [RING[k], RING[(k + 1) % 4]] : [RING[(k + 1) % 4], RING[k]];
      beam(builder, [brace(i, one), brace(i + 1, next)], [thick * 0.6, thick * 0.6], color, { ends: false });
      if (!detail) beam(builder, [brace(i, RING[k]), brace(i, RING[(k + 1) % 4])], [thick * 0.6, thick * 0.6], color, { ends: false }); // prettier-ignore
    }
}

/**
 * Boards side by side: a floor, a deck or a cage's bottom.
 *
 * @param {object} builder What they are built into.
 * @param {object} size
 * @param {number} size.wide Metres across.
 * @param {number} size.deep Metres along.
 * @param {number} size.y Their upper side.
 * @param {number} [size.thick=0.05]
 * @param {number} [size.board=0.3] About how wide each is; they fill the floor evenly.
 * @param {boolean} [size.along=false] Whether they run along it, not across.
 * @param {() => number[]} tone The colour of the next one.
 */
export function boards(builder, { wide, deep, y, thick = 0.05, board = 0.3, along = false }, tone) {
  const across = along ? wide : deep,
    count = Math.max(1, Math.round(across / board)),
    step = across / count;
  for (let i = 0; i < count; i++) {
    const at = (i + 0.5) * step - across / 2;
    if (along) beam(builder, alongAt(at, y - thick / 2, deep / 2), [step - 0.015, thick], tone());
    else beam(builder, acrossAt(wide / 2, y - thick / 2, at), [step - 0.015, thick], tone());
  }
}
