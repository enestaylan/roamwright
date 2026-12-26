/**
 * The coat of a creature put together from parts: its colours and the pattern laid on them, how long its hair is at each place, and which way it lies. The hair itself is
 * what every furred beast of the kit wears (geometry/animals/beast-coat.js).
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { animalNoise, NO_ANIMAL_OPTIONS } from './animal-options.js';
import { beastHide } from './beast-coat.js';
import { COAT_FAR, LONG_COAT_FAR } from './coat-tags.js';
import { C } from '../builder/primitives.js';
import { limbsOf } from './limbed-landmarks.js';
import { mixInto } from '../../math/numbers/vectors.js';

const WOLF_HAIR = 0.034, // the body hair of a coat of `fur` 1, in the beast's own heights (coat-lengths.js)
  LONG = 0.045, // metres from which a coat is a long one, in tufts
  SOFT = 0.09, // how soft a mark's edge is, of the hair's own raggedness
  HIDE = [0.2, 0.14, 0.12],
  LIGHTER = [0.27, 0.235, 0.185];

/** How far into a mark a place is, more than 0 within it, for each pattern: asked with the point, its scale and the noise. */
const PATTERNS = {
  plain: null,
  // bars round the barrel that fork and break, round the legs and the tail
  stripes({ x, y, z, tail, leg, fbm }, scale, seed) {
    const side = x > 0 ? 13 : 57,
      along = tail ? tail * 9 : lerp(z, 1.4 * y, leg) * 7.5,
      wander = 1.5 * (fbm(z * 2.6 + side, y * 2.6, 2, seed) - 0.5) + 0.3 * y,
      at = along / scale + wander,
      broken = fbm(z * 5 + side, y * 5 + 3, 2, seed + 1);
    return 0.24 + 0.34 * (broken - 0.5) - Math.abs(at - Math.round(at));
  },
  // one spot to a cell, its place, size and roundness its own
  spots({ x, y, z, fbm }, scale, seed) {
    const cell = 0.085 * scale,
      [u, v] = [z / cell + (x > 0 ? 40 : 0), (y + 0.55 * Math.abs(x)) / cell],
      [i, j] = [Math.floor(u), Math.floor(v)];
    let best = -1;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const own = k => fbm(a * 3.71 + k * 11.3, b * 5.17 + k * 2.9, 1, seed + k),
          away = Math.hypot(u - a - 0.5 - 0.5 * (own(1) - 0.5), v - b - 0.5 - 0.5 * (own(2) - 0.5));
        best = Math.max(best, 0.18 + 0.32 * own(3) - away);
      }
    return best;
  },
  patches({ x, y, z, fbm }, scale, seed) {
    return 1.6 * (fbm((z * 1.7) / scale + 5, (y * 1.7 + x * 1.1) / scale + 9, 3, seed) - 0.5);
  },
  saddle({ y, z, tail, leg, fbm }, scale, seed) {
    const ragged = 0.2 * (fbm(z * 7, y * 7, 2, seed) - 0.5);
    return tail || leg > 0.5 ? -1 : y - 0.86 + 0.14 * (scale - 1) + ragged - 0.5 * Math.max(0, Math.abs(z) - 0.35);
  },
};

/**
 * @param {object} build What `buildOfShape` gives; its `cover.hair` is what the part `coat` was told.
 * @returns {object} The places `beastHide` finds its way by, in hip heights.
 */
function coatLandmarks(build) {
  const limbs = limbsOf(build).filter(limb => !limb.hangs),
    fore = limbs.find(limb => limb.on === 'chest') ?? limbs[0],
    hind = limbs.find(limb => limb.on === 'hips') ?? limbs.at(-1),
    chest = build.trunk.filter(row => row[7] === 'chest'),
    belly = Math.min(...chest.map(row => row[0] - row[3]));
  return {
    poll: build.joints.poll,
    floor: belly,
    stifle: hind?.at[1].slice(1) ?? [0.5, 0],
    elbow: fore?.at[1].slice(1) ?? [0.5, 0],
    fore: fore?.at[0][2] ?? 0.5,
    hind: hind?.at[0][2] ?? -0.5,
    dock: build.tail ? build.tail.line[0].slice(0, 2) : [0.9, -99],
  };
}

/**
 * The coat of a build.
 *
 * @param {object} build What `buildOfShape` gives; its `cover.hair` is what the part `coat` was told, its `hip` the metres of a hip height, and its
 *   `head` the table the face is coloured by, whose slope says how its hair is combed.
 * @param {number} detail 2 near enough for its hairs to be seen, 1 a crowd's, 0 far off.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] The world's noise.
 * @returns {{ coat: object, hide: object, landmarks: object, shaggy: number }} `hide` as `beastHide` gives it, `coat` its colours, linear, and `shaggy`, how full of
 *   tufts it is, 0 for a short coat.
 */
function creatureCoat(build, detail, options = NO_ANIMAL_OPTIONS) {
  const told = build.cover.hair,
    { hip, head } = build,
    { fbm } = animalNoise(options),
    body = C(told.color),
    light = Math.max(...body),
    dark = C(told.back ?? told.mark),
    pale = told.belly === null ? body.map((v, i) => lerp(v * 1.25, 0.5 * v + LIGHTER[i], sstep(0.02, 0.2, light))) : C(told.belly),
    markColour = C(told.mark),
    fur = told.long / hip / WOLF_HAIR,
    long = told.long > LONG || told.shag > 0,
    seed = 7 + ((told.color ^ told.mark) % 89),
    landmarks = coatLandmarks(build),
    pattern = PATTERNS[told.pattern];
  if (pattern === undefined) throw new Error(`A coat has no pattern "${told.pattern}". It may be ${Object.keys(PATTERNS).join(', ')}.`);
  const crown = build.locks,
    maneColour = crown?.color == null ? dark : C(crown.color),
    coat = {
      ...{ body, dark, pale, seed, fbm, long, fur },
      paint: hex => C(hex),
      bright: pale.map(v => Math.min(0.8, 1.2 * v)),
      ear: body.map((v, i) => lerp(v, dark[i], 0.3)),
      earInside: pale.map((v, i) => lerp(v, HIDE[i], 0.45)),
      earTag: long ? LONG_COAT_FAR : COAT_FAR,
    };
  // how much of the mane grows at a point, 0 to 1
  const onNeck = crown ? maneAt(build, landmarks, crown) : () => 0;
  function marks(col, at) {
    // on the head the marks run out over the brow, and the dark of the back over the crown
    const brow = at.face ? sstep(0.62, 0.2, at.along) : 1;
    if (at.face && told.back !== null) mixInto(col, dark, 0.8 * at.face * brow * sstep(-0.1, 0.05, at.up));
    if (pattern && brow) {
      const within = clamp(pattern(at, told.scale, seed) / SOFT, -1, 1),
        ragged = detail > 1 ? 0.5 * (fbm(at.z * 60, at.y * 60 + at.x * 40, 1, seed) - 0.5) : 0;
      mixInto(col, markColour, told.marked * sstep(-0.35, 0.35, within + ragged) * brow);
    }
    const own = onNeck(at.x, at.y, at.z, at.ny);
    if (own) mixInto(col, maneColour, own);
  }
  const numbers = {
      pale: told.belly === null ? 0.55 : 1,
      saddle: told.back === null ? 0.15 : 0.9,
      socks: told.socks,
      agouti: 0.25,
      fur,
      ruff: 0.8,
    },
    full = Math.max(told.shag, long ? clamp(told.long / hip / 0.1, 0.25, 1) : 0),
    grown = told.long / hip;
  // asked in hip heights: how long and how thick the tufts stand
  function grow([x, y, z], [, ny, nz], { face, tail }, out) {
    const own = onNeck(x, y, z, ny);
    if (own > 0.25) {
      out.dense = 14 * own;
      out.length = ((crown.long / hip) * lerp(0.55, 1, own)) / 1.05;
      out.half = 0.009;
      out.lift = 0.12;
      out.fall = 0.75;
      return;
    }
    const brush = tail > 0.62 && build.tail?.brush;
    if (brush) {
      out.dense = 16;
      out.length = brush * lerp(0.5, 1, tail);
      out.half = 0.007;
      out.lift = 0.1;
      out.fall = 0.35;
      return;
    }
    if (!full || face > 0.3) return;
    const leg = sstep(landmarks.elbow[0], landmarks.elbow[0] - 0.22, y),
      under = sstep(-0.1, -0.8, ny) * (1 - leg);
    out.dense = full * lerp(1, 0.25, leg);
    out.length = grown * lerp(1.5, 2.1, under) * lerp(1, 0.3, leg);
    out.half = 0.0055;
    out.lift = lerp(0.12, 0.2, sstep(-0.2, -0.8, nz));
    out.fall = 0.45 * under;
  }
  const line = build.tail?.line ?? [
      [0.9, -99, 0],
      [0.9, -100, 0],
    ],
    furred = beastHide({
      coat,
      A: landmarks,
      p: numbers,
      T: head,
      tail: line,
      detail,
      marks,
      skin: { nose: [0.05, 0.04, 0.036], combed: head.slope > 0.5, lipRim: head.slope > 0.5 ? 0.6 : 0, noseTo: 1.3 },
      grow,
    });
  return { coat, hide: withHooves(furred, build.hooves), landmarks, shaggy: full + (crown ? 0.6 : 0) + (build.tail?.brush ? 0.2 : 0) };
}

// Where a mane grows: along the crest of the neck from the poll to the shoulders, and `beard` of it under the throat.
function maneAt({ trunk, joints }, { poll }, { wide, beard, back }) {
  const rows = trunk.filter(row => row[1] > joints.chest[1] - 0.6 * back),
    half = 0.05 + 0.16 * wide,
    from = rows[0]?.[1] ?? 0;
  return (x, y, z, ny) => {
    if (z < from || z > poll[1] + 0.02) return 0;
    let i = 1;
    while (i < rows.length - 1 && rows[i][1] < z) i++;
    // the line it stands on leans with the neck: what is nearest of the stations tells the side it is on
    let near = rows[0],
      least = Infinity;
    for (const row of rows) {
      const d = Math.hypot(row[0] - y, row[1] - z);
      if (d < least) [near, least] = [row, d];
    }
    const [cy, cz, up, down] = near,
      [a, b] = [rows[Math.max(0, i - 1)], rows[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      above = ((y - cy) * (b[1] - a[1]) - (z - cz) * (b[0] - a[0])) / l,
      crest = sstep(half, 0.3 * half, Math.abs(x)) * sstep(0.35 * up, 0.8 * up, above),
      under = sstep(-0.35 * up, -0.8 * up, above) * sstep(-1.35 * down, -1.1 * down, above), // and not on the legs below it
      throat = beard * sstep(1.6 * half, 0.6 * half, Math.abs(x)) * under * sstep(0.2, -0.3, ny);
    return Math.max(crest, throat) * sstep(from, from + 0.08, z);
  };
}

/**
 * Paints the horn of the hooves over a cover, where they are: dark, dull and bare of hair, paler at the ground.
 *
 * @param {object} cover What `beastHide` gives.
 * @param {{ at: number[], high: number, reach: number, horn: number }[]} hooves The build's.
 * @returns {object} The same cover with shod feet.
 */
function withHooves(cover, hooves) {
  if (!hooves.length) return cover;
  const shoes = hooves.map(({ horn, ...hoof }) => ({ ...hoof, color: C(horn) })),
    highest = Math.max(...shoes.map(shoe => shoe.high)),
    onHoof = (x, y, z) => {
      if (y > highest) return null;
      for (const shoe of shoes)
        if (y < shoe.high && Math.hypot(Math.abs(x) - Math.abs(shoe.at[0]), z - shoe.at[1]) < shoe.reach) return shoe;
      return null;
    },
    painted = (write, [col, x, y, z, ...rest]) => {
      const within = write(col, x, y, z, ...rest),
        shoe = onHoof(x, y, z);
      if (!shoe) return within;
      const horny = sstep(shoe.high, 0.86 * shoe.high, y);
      mixInto(
        col,
        shoe.color.map(v => v * lerp(1.35, 0.9, y / shoe.high) * (0.9 + 0.2 * Math.sin(y * 420) ** 2)),
        horny,
      );
      if (horny > 0.5) col[3] = 1.15;
      return within;
    };
  return { ...cover, at: (...of) => painted(cover.at, of) };
}

export { PATTERNS, creatureCoat, withHooves };
