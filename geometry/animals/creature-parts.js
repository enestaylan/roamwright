/**
 * What a creature's body is put together from: a trunk, a neck, a head, legs, a tail. Each is told in plain words and metres, writes its bones and its flesh
 * into a creature's shape (creature-shape.js), and gives back the places where others stand on it. What lies on the skin (horns, hooves, a mane, a coat) is in
 * creature-wear.js.
 *
 * A part of a pair is built once, for the right side, and stands on both.
 *
 * ```js
 * import { leg, trunk } from 'roamwright/geometry/animals/creature-parts.js';
 * import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
 *
 * const shape = createCreatureShape();
 * const { hips, shoulders } = trunk(shape, { high: 1.4 }); // metres; what it gives back are the places where others stand on it
 * leg(shape, { at: hips.at, fits: hips, foot: 'cloven' }); // a pair
 * leg(shape, { at: shoulders.at, fits: shoulders, foot: 'cloven' });
 * const build = buildOfShape(shape); // what its skins, its skeleton and its steps are made from
 * ```
 *
 * @level part
 * @need a trunk, a neck, a head, legs or a tail, for a beast of my own
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { reshapeHead } from './saurian-head.js';
import { headTable } from './creature-heads.js';
import { hoof } from './hoof.js';

const ORIGIN = new Vector3();
const placeOf = at => (at ? ORIGIN.setFromMatrixPosition(at).toArray() : [0, 0, 0]);
/** A joint at a place of the shape, its way out turned up from the nose by `up` radians. */
const jointOf = ([x, y, z], { up = 0, ...size }) => ({
  ...jointAt({}, 0),
  at: new Matrix4().makeRotationX(-up).setPosition(x, y, z),
  ...size,
});

// The trunk's outline: [along, of its length from the middle; how far its top lies below the line of the back, and its underside below that of the shoulders, both of its
// depth; its breadth, of the most it has; how much of its underside is drawn up; the bone].
const OUTLINE = [
  [-0.5, 0.17, 0.42, 0.2, 0, 'hips'],
  [-0.47, 0.08, 0.56, 0.48, 0.3, 'hips'],
  [-0.4, 0.02, 0.74, 0.8, 0.7, 'hips'],
  [-0.28, 0, 0.86, 0.95, 1, 'hips'],
  [-0.12, 0, 0.94, 0.97, 0.7, 'spine'],
  [0.05, 0, 0.99, 1, 0.2, 'spine'],
  [0.2, 0, 1, 0.96, 0, 'chest'],
  [0.32, 0.02, 0.97, 0.82, 0, 'chest'],
  [0.41, 0.04, 0.88, 0.64, 0, 'chest'],
  [0.47, 0.11, 0.74, 0.42, 0, 'chest'],
];
// The same of a body without legs, a stout tube: [along, of its length from the middle; how thick, of the most; the bone].
const BELLIED = [
  [-0.5, 0.86, 'hips'],
  [-0.4, 0.92, 'hips'],
  [-0.24, 0.98, 'hips'],
  [-0.08, 1, 'spine'],
  [0.08, 1, 'spine'],
  [0.24, 0.97, 'chest'],
  [0.4, 0.91, 'chest'],
  [0.49, 0.86, 'chest'],
];
const HIND = -0.33, // where along the trunk its hind legs hang, of its length from the middle,
  FORE = 0.37, // and its forelegs
  ROOT_OUT = 0.29, // how far out from the middle a leg is rooted, of the trunk's breadth,
  SHOULDER = 0.52, // and how far down from the back, of its depth: at the shoulder's point
  HIP = 0.32,
  ALONE = -0.2; // where the one pair of a beast on two legs hangs: nearer its middle, under its weight

/**
 * A trunk with its ribs, its loins and its haunches, for any number of legs. `high` is the height of its back over the shoulders; `long`, `deep` and `wide` are
 * those of a hoofed beast of that height if not said. `pairs`: how many pairs of legs it has a place for; with none it is a tube that lies on the
 * ground, `high` its thickness, and a neck and a tail lie along behind and before it. `falls`: how far the back falls from the shoulders to
 * the hips, radians; `hump`: how far it is raised over the shoulders, metres; `tuck`: how far the belly is drawn up before the thighs, 0 to 1.
 * Joints: `neck`, `shoulders`, `middle` (a list, one for each pair between), `hips`, `dock` (the tail's root), `back`.
 */
export const trunk = definePart(
  'trunk',
  {
    high: [1.2, 0.02, 60, 'm'],
    long: [null, 0.01, 90, 'm'],
    deep: [null, 0.005, 40, 'm'],
    wide: [null, 0.005, 40, 'm'],
    build: [1, 0.5, 2, 'times'],
    pairs: [2, 0, 12],
    falls: [0.03, -0.6, 0.6, 'radians'],
    hump: [0, 0, 20, 'm'],
    tuck: [0.3, 0, 1],
    lean: [0, 0, 1],
  },
  (shape, told) => {
    const { high, long, deep, wide, build, pairs, falls, hump, tuck, lean } = told;
    if (!pairs) return bellied(shape, told);
    const length = long ?? high * (1.04 + 0.16 * (pairs - 2)),
      depth = deep ?? 0.46 * high * Math.sqrt(build),
      breadth = wide ?? 0.36 * high * build,
      // the line of the back: level over the shoulders, then falling, with the hump over them and a little rise over the hips
      back = u =>
        high -
        Math.tan(falls) * Math.max(0, 0.22 - u) * length -
        0.022 * high * Math.sin(clamp((0.2 - u) / 0.5, 0, 1) * Math.PI) -
        2.2 * high * Math.max(0, -0.38 - u) ** 1.5 +
        hump * Math.exp(-(((u - 0.24) / 0.17) ** 2)),
      rows = OUTLINE.map(([u, drop, under, broad, drawn, bone]) => {
        const top = back(u) - drop * depth,
          foot = high - depth * (under - (0.42 * tuck * drawn) / (1 + 0.4 * (pairs - 2))),
          middle = lerp(top, foot, 0.46);
        return [middle, u * length, top - middle, middle - foot, 0.5 * broad * breadth, 2.1, 2, bone];
      }),
      on = (u, down) => [back(u) - down * depth, u * length],
      hind = pairs > 1 ? HIND : ALONE;
    shape.runs.trunk.push(...rows);
    Object.assign(shape.joints, { hips: on(hind, 0.4), spine: on(pairs > 1 ? -0.1 : 0.02, 0.42), chest: on(0.2, 0.44) });
    if (lean) shape.rest.gaunt = lean;
    shape.rest.slack ??= 0;
    const place = (u, down, bone) => {
      const [y, z] = on(u, down);
      return jointOf([ROOT_OUT * breadth, y, z], { wide: 0.3 * depth * Math.sqrt(build), deep: 0.42 * depth, rise: down * depth, bone });
    };
    return {
      neck: jointOf([0, high - 0.36 * depth + 0.4 * hump, 0.41 * length], {
        up: 0.6,
        wide: 0.62 * breadth,
        deep: 0.72 * depth,
        bone: 'chest',
      }),
      shoulders: place(FORE, SHOULDER, 'chest'),
      middle: Array.from({ length: Math.max(0, pairs - 2) }, (_, i) =>
        place(lerp(HIND, FORE, (i + 1) / (pairs - 1)), SHOULDER - 0.06, (i + 1) / (pairs - 1) > 0.62 ? 'chest' : 'spine'),
      ),
      hips: place(hind, HIP, 'hips'),
      dock: jointOf([0, back(-0.47) - 0.13 * depth, -0.5 * length], { up: Math.PI, wide: 0.2 * breadth, deep: 0.2 * depth, bone: 'hips' }),
      back: jointOf([0, back(0), 0], { up: Math.PI / 2, wide: 0.6 * breadth, deep: 0.5 * length, bone: 'spine' }),
    };
  },
);

// A trunk that lies on its belly.
function bellied(shape, { high, long, deep, wide, build, lean }) {
  const length = long ?? 9 * high,
    depth = (deep ?? high) * Math.sqrt(build),
    breadth = wide ?? 1.12 * depth,
    end = 0.86;
  shape.legless = true;
  shape.runs.trunk.push(
    ...BELLIED.map(([u, thick, bone]) => [
      0.5 * depth * thick,
      u * length,
      0.5 * depth * thick,
      0.5 * depth * thick,
      0.5 * breadth * thick,
      2.1,
      2.3,
      bone,
    ]),
  );
  const at = u => [0.5 * depth, u * length],
    place = (u, bone) =>
      jointOf([ROOT_OUT * breadth, 0.6 * depth, u * length], { wide: 0.3 * depth, deep: 0.42 * depth, rise: 0.4 * depth, bone });
  Object.assign(shape.joints, { hips: at(HIND), spine: at(0), chest: at(0.3) });
  Object.assign(shape.rest, { fat: 1 - lean, brawn: 0.35, slack: 0, ...(lean && { gaunt: lean }) });
  return {
    neck: jointOf([0, 0.5 * end * depth, 0.5 * length], { wide: end * breadth, deep: end * depth, bone: 'chest', lies: true }),
    shoulders: place(0.3, 'chest'),
    middle: [place(0, 'spine')],
    hips: place(HIND, 'hips'),
    dock: jointOf([0, 0.5 * end * depth, -0.5 * length], { up: Math.PI, wide: end * breadth, deep: end * depth, bone: 'hips', lies: true }),
    back: jointOf([0, depth, 0], { up: Math.PI / 2, wide: 0.6 * breadth, deep: 0.5 * length, bone: 'spine' }),
  };
}

// Where a hood is spread: widest a little below the head.
const spreads = u => sstep(0.4, 0.76, u) * sstep(1, 0.8, u);

const REACH = 0.68; // how long a neck is that lets a mouth down to the ground, of its root's height

/**
 * A neck, long enough for its beast to graze if its length is not said. `up` is how steeply it is carried, radians from level; `arch` how far it is bowed upward between its ends; `thick` its depth at the root, as the trunk
 * has it if not said, and `narrows` what is left of that below the head. `hood` is how much broader the skin is spread below the head, as a cobra's. On a trunk without
 * legs it lies along the ground, whatever `up` and `arch` say: how it is held is for how it `moves`. One much longer than it is deep gets more bones, so that it bends all along. Joint: `poll`, where the head hangs.
 */
export const neck = definePart(
  'neck',
  {
    long: [null, 0.01, 40, 'm'],
    up: [0.7, -1.2, 1.5, 'radians'],
    arch: [0.1, -1, 1],
    thick: [null, 0.005, 20, 'm'],
    wide: [null, 0.005, 20, 'm'],
    narrows: [0.52, 0.1, 1.2],
    hood: [0, 0, 6, 'm'],
  },
  (shape, { at, fits, long: told, up: held, arch: bow, thick, wide, narrows, hood }) => {
    const [, y0, z0] = placeOf(at),
      lies = !!fits?.lies,
      [up, arch] = lies ? [0, 0] : [held, bow],
      long = told ?? (lies ? 9 * fits.deep : REACH * y0),
      depth = thick ?? fits?.deep ?? 0.4 * long,
      breadth = wide ?? fits?.wide ?? 0.7 * depth,
      lie = u => [
        lies ? 0.52 * depth * lerp(1, narrows, u ** 0.72) : y0 + (Math.sin(up) * u + 0.35 * arch * Math.sin(Math.PI * u)) * long,
        z0 + Math.cos(up) * u * long,
      ],
      extra = clamp(Math.round(long / depth - 1.6), 0, 4),
      bones = ['neck', ...['nape1', 'nape2', 'nape3', 'nape4'].slice(0, extra), 'neck2'],
      boneAt = u =>
        u < 0.06 ? 'chest' : u > 0.93 ? 'head' : bones[Math.min(bones.length - 1, Math.floor(((u - 0.06) / 0.87) * bones.length))];
    // it begins clear ahead of the breast it grows out of
    const breast = shape.runs.trunk.at(-1),
      before = (breast?.[1] ?? -Infinity) + 0.12 * depth;
    let from = 0.12;
    while (from < 0.5 && lie(from)[1] < before) from += 0.02;
    for (const step of [0, 0.2, 0.42, 0.64, 0.84, 1]) {
      const u = lerp(from, 1, step),
        [y, z] = lie(u),
        share = lerp(1, narrows, u ** 0.72),
        // the wind-pipe's side hangs deeper than the crest stands
        half = 0.5 * depth * share,
        // its crest leaves the withers where they end, and does not stand up out of them
        withers = breast ? breast[0] + breast[2] + 0.5 * Math.tan(clamp(up, 0, 1.1)) * (z - breast[1]) - y : Infinity,
        crest = lerp(Math.min(withers, 0.96 * half), 0.96 * half, sstep(0, 0.5, step));
      shape.runs.neck.push([
        y,
        z,
        crest,
        1.04 * half,
        0.5 * (breadth * lerp(1, narrows * 1.08, u ** 0.8) + hood * spreads(u)),
        2,
        2,
        boneAt(u),
      ]);
    }
    bones.forEach((name, i) => (shape.joints[name] = lie(0.02 + (0.94 * i) / bones.length)));
    shape.joints.poll = lie(1);
    const [y, z] = lie(1);
    return { poll: jointOf([0, y, z], { up: 0, wide: breadth * narrows, deep: depth * narrows, bone: 'head', lies }) };
  },
);

/**
 * A head. `shape` is a name of `HEADS` (geometry/animals/creature-heads.js: `'grazer'`, `'reptile'`, `'dragon'`, `'crocodile'`, `'snake'`, `'lizard'`), or a table
 * of a world's own (`BeastHead` of geometry/animals/beast-skull.js). `long`, `slope` (how far the face falls from level) and the shares `wide`, `deep`, `snout`, `eyes` and
 * `teeth` (0 for none) change it. Joints: `brow` (the right one of
 * two, for horns), `crown` (between them) and `nose`.
 */
export const head = definePart(
  'head',
  {
    shape: ['grazer'],
    long: [0.45, 0.005, 20, 'm'],
    slope: [null, -0.6, 1.6, 'radians'],
    wide: [1, 0.4, 2.5, 'times'],
    deep: [1, 0.4, 2.5, 'times'],
    snout: [1, 0.3, 1.6, 'times'],
    eyes: [1, 0.3, 3, 'times'],
    teeth: [1, 0, 4, 'times'],
  },
  (into, { at, shape: named, long, slope, wide, deep, snout, eyes, teeth }) => {
    const [, y, z] = placeOf(at),
      own = reshapeHead(headTable(named), {
        wide,
        deep,
        snout,
        eye: eyes,
        long,
        teeth,
        ...(slope !== null && { slope }),
        ...(!teeth && { fangs: undefined }),
      }),
      tilt = own.slope,
      // a place of the head, [across, out from the face, along it], in metres of the shape
      place = ([x, up, along]) => [
        x * long,
        y + (up * Math.cos(tilt) - along * Math.sin(tilt)) * long,
        z + (up * Math.sin(tilt) + along * Math.cos(tilt)) * long,
      ],
      topAt = along => {
        const rows = own.crown,
          i = Math.max(
            1,
            rows.findIndex(row => row[0] >= along),
          ),
          t = (along - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]);
        return [lerp(rows[i - 1][1], rows[i][1], t), lerp(rows[i - 1][3], rows[i][3], t)];
      },
      [crownTop, crownHalf] = topAt(0.09),
      size = { wide: 0.3 * long, deep: 0.3 * long, bone: 'head' };
    const { ear, ...bare } = own;
    into.head = { ...bare, wears: { ear } };
    into.joints.poll = [y, z];
    return {
      brow: jointOf(place([0.6 * crownHalf, 0.82 * crownTop, 0.08]), { ...size, up: Math.PI / 2 - tilt }),
      crown: jointOf(place([0, crownTop, 0.05]), { ...size, up: Math.PI / 2 - tilt }),
      nose: jointOf(place([0, topAt(0.72)[0], 0.72]), { ...size, up: Math.PI / 2 - tilt }),
    };
  },
);

// How a leg stands, its joints from the root down: [how high, how far ahead] in shares of the root's height over the ground, and where its toes begin.
// Those that end in a hoof stand on the tips of their toes, those with a paw on the toes, those with a hand on the palm.
const STANCES = {
  hoof: {
    back: [[0.69, -0.12], [0.38, -0.1], [0.135, -0.105]],
    ahead: [[0.66, 0.1], [0.385, -0.14], [0.135, -0.1]],
  }, // prettier-ignore
  paw: {
    back: [[0.76, -0.17], [0.23, -0.1], [0.062, -0.03]],
    ahead: [[0.64, 0.17], [0.3, -0.2], [0.056, -0.09]],
  }, // prettier-ignore
  hand: {
    back: [[0.6, -0.14], [0.15, 0.02], [0.05, 0.09]],
    ahead: [[0.62, 0.22], [0.2, -0.14], [0.05, -0.02]],
  }, // prettier-ignore
};
const FEET = {
  hoof: { stance: 'hoof', toes: 1, thick: 0.62, reach: 0.1, spread: 0 },
  cloven: { stance: 'hoof', toes: 2, thick: 0.62, reach: 0.085, spread: 0.07 },
  paw: { stance: 'paw', toes: 4, thick: 0.4, reach: 0.13, spread: 0.36, claw: 0.035 },
  claw: { stance: 'paw', toes: 3, thick: 0.32, reach: 0.2, spread: 0.5, claw: 0.09 },
  hand: { stance: 'hand', toes: 4, thick: 0.28, reach: 0.18, spread: 0.55, claw: 0.05, thumb: 1.1 },
};

/**
 * A pair of legs, or one in the middle (`single`). It reaches from its joint to the ground, or is `long`. `foot` is what it ends in: `'hoof'`, `'cloven'`, `'paw'`,
 * `'claw'` or `'hand'`. `bends` is which way its middle joint points: `'ahead'` as a knee does, `'back'` as an elbow; a hind leg's ahead and any other's back if
 * not said. `thick` is its thickness above the foot. An arm `hangs` and bears nothing. `phase` is when in a stride it steps, 0 to 1; if not said, the legs step
 * in a wave from the hindmost on. Joint: `foot`.
 */
export const leg = definePart(
  'leg',
  {
    foot: ['paw'],
    long: [null, 0.01, 40, 'm'],
    thick: [null, 0.002, 8, 'm'],
    brawn: [1, 0.3, 2.5, 'times'],
    toes: [null, 1, 9],
    claw: [null, 0, 3, 'm'],
    bends: [null],
    out: [0, -1, 1.5, 'radians'],
    single: [false],
    hangs: [false],
    phase: [null, 0, 1],
    horn: [0x2b2620],
  },
  (shape, told) => {
    const { at, fits, foot, long, thick, brawn, toes, claw, bends, out, single, hangs, phase, horn } = told,
      [x, y, z] = placeOf(at),
      tall = long ?? y,
      kind = FEET[foot];
    if (!kind) throw new Error(`A leg ends in no "${foot}". It may be ${Object.keys(FEET).join(', ')}.`);
    const on = fits?.bone ?? 'chest',
      way = bends ?? (on === 'hips' ? 'ahead' : 'back'),
      name = legName(shape, on),
      stout = thick ?? (kind.stance === 'hoof' ? 0.074 : 0.092) * tall,
      root = [single ? 0 : x, y, z],
      // out at the elbow, and in again below it
      wide = share => (single ? 0 : x + Math.sin(out) * tall * share),
      down = STANCES[kind.stance][way].map(([high, ahead], i) => [
        wide([0.36, 0.2, 0.2][i]) - (single ? 0 : [0, 0.08, 0.1][i] * x),
        y - tall + high * tall,
        z + ahead * tall,
      ]),
      hind = way === 'ahead',
      bulk = Math.sqrt(brawn),
      body = fits?.wide ?? 0.2 * tall,
      // the top of its shoulder blade or its haunch lies just under the line of the back
      top = (fits?.rise ?? 0.3 * tall) - 0.12 * body,
      flesh = [0.86 * body * bulk, (hind ? 0.64 : 0.56) * body * bulk, (hind ? 0.98 : 0.92) * stout * bulk, 0.5 * stout],
      digits = {
        count: toes ?? kind.toes,
        long: kind.reach * tall,
        thick: 0.5 * kind.thick * stout,
        spread: kind.spread,
        arch: foot === 'paw' ? 0.7 : 0.4,
        claw: claw ?? (kind.claw ?? 0) * tall,
        ...(kind.thumb && { thumb: kind.thumb }),
      };
    if (!single && !hangs) clearOfTwin(digits, down[2][0], stout);
    const limb = {
      name,
      on,
      at: [root, ...down],
      flesh,
      ...(!hangs && {
        blade: hind
          ? [
              [0.8 * x, y + Math.min(0.05 * tall, top - 0.72 * body), z + 0.03 * tall, 0.72 * body],
              [0.7 * x, y - 0.02 * tall, z - 0.13 * tall, 0.62 * body],
            ]
          : [
              [0.62 * x, y + Math.min(0.2 * tall, top - 0.52 * body), z - 0.15 * tall, 0.52 * body],
              [0.62 * x, y - 0.03 * tall, z + 0.04 * tall, 0.7 * body],
            ],
      }),
      digits,
      single,
      hangs,
      ...(phase !== null && { phase }),
    };
    shape.limbs.push(limb);
    if (hind && !hangs) breech(shape, limb, body, stout);
    if (kind.stance === 'hoof') hoof(shape, limb, horn);
    return { foot: jointOf(down[2], { wide: stout, deep: stout, bone: name + 'Palm' }) };
  },
);

const TOES_OUT = 0.3; // radians a foot may turn away from its twin

// Keeps a foot's inner toe on its own side: toes that met in the middle would be sculpted as one, and each step would draw the skin between the two feet out to a
// strand. The foot turns out first, and only then do its toes stand closer.
function clearOfTwin(digits, off, stout) {
  const { long, claw, thick, spread } = digits,
    free = off - 0.375 * stout - 2 * thick,
    most = Math.asin(clamp(free / (0.9 * long + claw), 0, 1)),
    turn = clamp(spread - most, 0, TOES_OUT);
  if (!turn) return;
  digits.way = [Math.sin(turn), 0, Math.cos(turn)];
  digits.spread = Math.min(spread, most + turn);
}

// The flesh behind a thigh, from under the root of the tail down to the cord above the hock: without it a hind leg is a stick on the haunch.
function breech(shape, { name, at: [root, knee, hock], flesh, single }, body, thick) {
  const side = single ? '' : 'R',
    behind = hock[2],
    // it lies against the thigh, however far ahead the knee stands: daylight would show between them
    thigh = lerp(root[2], knee[2], 0.75) - 0.8 * (0.66 * body + flesh[1]);
  shape.flesh.push({
    points: [
      [0.8 * root[0], root[1] - 0.12 * body, lerp(root[2], behind, 0.9), 0.62 * body],
      [0.9 * knee[0], lerp(root[1], knee[1], 0.75), Math.max(thigh, lerp(root[2], behind, 0.62)), 0.66 * body],
      [knee[0], lerp(knee[1], hock[1], 0.42), lerp(knee[2], hock[2], 0.52), 0.36 * body],
      [hock[0], lerp(knee[1], hock[1], 0.8), lerp(knee[2], hock[2], 0.86), 0.55 * thick],
    ],
    bone: ['hips', name + 'Upper' + side, name + 'Lower' + side, name + 'Lower' + side],
    k: 0.25 * body,
    flat: 0.8,
  });
}

// The name of the next pair of limbs: `fore`, `hind`, or `middle` with its number.
function legName({ limbs }, on) {
  const taken = new Set(limbs.map(limb => limb.name)),
    first = { hips: 'hind', chest: 'fore' }[on] ?? 'middle';
  if (!taken.has(first)) return first;
  let i = 2;
  while (taken.has(first + i)) i++;
  return first + i;
}

const TAIL_BONES = 5,
  LEAST_TAIL = 0.019; // how thin a tail may be, of its root's height, before the net of the skin would lose it

/**
 * A tail. `up` is how it is carried, radians from level: less than 0 hanging. `droop` is how much more it hangs towards its end. `brush` is how long the hair at
 * its end is. Joint: `tip`.
 */
export const tail = definePart(
  'tail',
  {
    long: [0.6, 0.01, 60, 'm'],
    thick: [null, 0.002, 12, 'm'],
    narrows: [0.3, 0.02, 1.5],
    up: [-0.9, -1.55, 1.5, 'radians'],
    droop: [0.5, -2, 2, 'radians'],
    brush: [0, 0, 2, 'm'],
  },
  (shape, { at, fits, long, thick, narrows, up, droop, brush }) => {
    const [, y0, z0] = placeOf(at),
      stout = 0.5 * (thick ?? fits?.wide ?? 0.12 * long),
      lies = !!fits?.lies,
      least = LEAST_TAIL * (lies ? 0.3 * long : y0),
      count = 12,
      thin = u => Math.max(least, stout * lerp(1, narrows, u ** 0.8)),
      line = [[y0, z0, stout]];
    for (let i = 1; i <= count; i++) {
      const u = i / count,
        // it leaves the body behind it before it hangs or stands
        a = clamp(lerp(0.25 * up, up - droop * u, Math.min(1, 2.6 * u)), -1.54, 1.54),
        [y, z] = line[i - 1];
      if (lies) line.push([thin(u), z - long / count, thin(u)]);
      else line.push([Math.max(0.03 * long, y + (Math.sin(a) * long) / count), z - (Math.cos(a) * long) / count, thin(u)]);
    }
    // a body is no thinner where a stout tail leaves it than the tail is
    for (const row of lies ? [] : shape.runs.trunk) {
      const share = sstep(3 * stout, 0, row[1] - z0) * sstep(0.03, 0.06, stout / y0);
      row[0] = lerp(row[0], y0, share);
      for (const c of [2, 3, 4]) row[c] = Math.max(row[c], 0.97 * stout * share);
    }
    const boneAt = u => 'tail' + (1 + Math.min(TAIL_BONES - 1, Math.floor(u * TAIL_BONES)));
    shape.runs.tail.push(
      ...line
        .map(([y, z, r], i) => [y, z, r, r, 0.94 * r, 2, 2, boneAt(i / count)])
        .slice(1)
        .reverse(),
    );
    for (let k = 0; k < TAIL_BONES; k++) shape.joints['tail' + (k + 1)] = line[Math.round((k * count) / TAIL_BONES)].slice(0, 2);
    shape.tail = { line, bare: false, brush };
    const [y, z] = line[count];
    return { tip: jointOf([0, y, z], { up: Math.PI, wide: 2 * thin(1), deep: 2 * thin(1), bone: 'tail5' }) };
  },
);
