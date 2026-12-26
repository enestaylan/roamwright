/**
 * What shows of a limbed beast's trunk through its hide, as parts of the body's field (creature-field.js) laid on the loft of its build: the two long muscles
 * of the back with the row of the spine between them, the ribs, the broad sheets that tie each limb to the body, the cords of the neck, the haunch bone and
 * the hollow before it, and the folds of a loose skin.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { bendOf } from './limb-flesh.js';
import { SAURIAN as S, sectionAt } from './saurian-landmarks.js';

// The strands of an arm's breast muscle, from the lowest up: where along the trunk from the arm's root each leaves the breastbone and where it crosses the ribs,
// how thick it is at both, and how far it melts into the next, of the arm's own thickness.
const BREAST = [
    [-0.3, -0.12, 0.2, 0.34, 0.3],
    [-0.16, -0.05, 0.24, 0.4, 0.4],
    [-0.02, 0.02, 0.24, 0.4, 0.4],
    [0.1, 0.07, 0.2, 0.3, 0.4],
  ],
  RIBS = 9,
  LUMPS = 0.082; // hip heights from one bone of the spine to the next

/**
 * A place on the trunk as the build's stations draw it.
 *
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @param {number} z How far along the body. @param {number} around Radians up from the level of its middle on the right side: a quarter turn is the back.
 * @param {number} [lift=1] As a share of the way out to the skin.
 * @returns {number[]} The point [x, y, z], in hip heights.
 */
function onTrunk({ trunk }, z, around, lift = 1) {
  const { row, back } = sectionAt(trunk, z),
    [y, at, up, belly, half] = row,
    s = Math.sin(around),
    d = (s > 0 ? up : belly) * s * lift;
  return [Math.max(0, half * Math.cos(around) * lift), y + back[0] * d, at + back[1] * d];
}

/**
 * The flesh and the bones of the trunk that show, those of the right side.
 *
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers: `gaunt` brings out the bones, `slack` the folds, `brawn` the muscle.
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`limbedLandmarks`).
 * @param {(name: string) => number} numberOf The number of a limb's bone by its name, as `limbFlesh` asks for it.
 * @returns {object[]} Parts for `createCreatureField`, to be melted over the trunk and the limbs.
 */
function trunkFlesh(build, landmarks, numberOf) {
  const parts = [],
    gaunt = build.gaunt ?? 0,
    slack = build.slack ?? 0.3,
    brawn = (build.brawn ?? 1) * (1 - 0.4 * gaunt),
    along = z => {
      const rows = build.trunk;
      let i = 0;
      while (i < rows.length - 1 && (rows[i][1] + rows[i + 1][1]) / 2 < z) i++;
      return S[rows[i][7]] ?? numberOf(rows[i][7]); // a long neck has bones of its own
    },
    half = z => sectionAt(build.trunk, z).row[4],
    // a cord or a sheet through places of the trunk, each [along, around, radius, lift]
    laid = (rows, { k, ...rest }) => {
      // told at half way too, so that it keeps to a trunk that bends between two of its places and never spans a hollow
      const told = rows.map(([z, around, r, lift = 0.94]) => [z, around, r, lift]),
        close = told.flatMap((row, i) => (i ? [row.map((v, c) => (v + told[i - 1][c]) / 2), row] : [row]));
      parts.push({
        muscle: close.map(([z, around, r, lift]) => [...onTrunk(build, z, around, lift), r]),
        bone: close.map(([z]) => along(z)),
        k,
        ...rest,
      });
    },
    hips = landmarks.hips[2],
    chest = landmarks.chest[2],
    neck = landmarks.neck[2],
    poll = landmarks.head[2],
    from = lerp(hips, landmarks.spine[2], 0.75),
    to = lerp(chest, neck, 0.35),
    long = lerp(hips, neck, 0.5),
    // how far along itself a place of the trunk is told: a trunk that stands upright has all of its height in a short way along
    span = clamp((neck - hips) / 1.05, 0.25, 1);

  // the long muscles of the back, thickest over the loins
  laid(
    [
      [hips - 0.02 * span, 1.16, 0.18 * half(hips) * brawn, 0.86],
      [lerp(hips, chest, 0.4), 1.12, 0.3 * half(long) * brawn, 0.84],
      [chest, 1.14, 0.26 * half(chest) * brawn, 0.87],
      [lerp(chest, neck, 0.8), 1.2, 0.2 * half(neck) * brawn, 0.88],
    ],
    { k: 0.02 },
  );
  // the bones of the spine between them
  for (let z = hips - 0.1 * span, i = 0; z < lerp(neck, poll, 0.35); z += LUMPS * span, i++) {
    const big = 0.72 + 0.28 * Math.sin(i * 2.4 + 1),
      r = 0.021 * big * (0.8 + 0.8 * gaunt);
    parts.push({ ball: onTrunk(build, z, Math.PI / 2, 1 - 0.1 * (1 - gaunt)), r: [0.8 * r, 1.25 * r, 1.5 * r], k: 0.02, bone: along(z) });
  }
  // the ribs: seen on the leanest, felt under the hide of any but the fattest
  const shown = lerp(0.905, 0.972, Math.min(1, 1.6 * gaunt)) - 0.03 * (build.fat ?? 0);
  for (let i = 0; i < RIBS; i++) {
    const z = lerp(from, to, i / (RIBS - 1));
    parts.push({
      muscle: [1.05, 0.68, 0.3, -0.1, -0.48, -0.85].map((a, n) => {
        // each slopes back along the trunk towards the belly
        const back = (0.055 * (1 - Math.sin(a)) + 0.004 * Math.sin(i * 5 + n)) * span;
        return [...onTrunk(build, z - back, a, shown), 0.0125 + 0.003 * Math.sin(i * 3.7)];
      }),
      k: lerp(0.03, 0.013, Math.min(1, 1.5 * gaunt)),
      bone: S.ribs,
    });
  }
  // the edge the ribs end at, and the soft belly under it
  laid(
    [
      [to - 0.08 * span, -1.2, 0.014],
      [lerp(from, to, 0.55), -0.95, 0.02],
      [lerp(from, to, 0.2), -0.45, 0.016],
      [from, 0.05, 0.01],
    ],
    { k: 0.018 },
  );
  // the haunch bone, and the hollow before it that falls in as the beast breathes
  parts.push(
    {
      muscle: [
        [...onTrunk(build, hips - 0.06 * span, 1.15, 0.93), 0.028],
        [...onTrunk(build, hips + 0.05 * span, 0.86, 0.97), 0.036],
        [...onTrunk(build, hips + 0.1 * span, 0.5, 0.97), 0.026],
      ],
      k: lerp(0.045, 0.02, Math.min(1, 1.5 * gaunt)),
      bone: S.hips,
    },
    { swell: onTrunk(build, hips + 0.2 * span, 0.42, 1), r: [0.09, 0.11, 0.1], by: -(0.012 + 0.03 * gaunt) },
  );
  for (const limb of build.limbs) tieLimb(limb);
  neckCords();
  if (slack) folds();
  return parts;

  // what ties a limb to the body: before it to the breast, behind it over the ribs, and above it to the back
  function tieLimb(limb) {
    if (limb.on === 'hips' || limb.single) return;
    const [root, bend] = limb.at,
      thick = limb.flesh[0] * brawn,
      out = bendOf(limb.at),
      upper = numberOf(limb.name + 'UpperR'),
      body = S[limb.on],
      into = (u, o, by) => [...root.map((v, i) => v + (bend[i] - v) * u + out[i] * o * thick), by],
      sheet = (points, k) => parts.push({ muscle: points, k, bone: [body, body, upper] });
    // the breast: a foreleg's comes up to it from before; an arm's is a fan, from the collar and the whole of the breastbone together into the arm
    const breast = limb.hangs ? BREAST : [[0.02, 0.06, 0.32, 0.46, 0.14]];
    for (const [from, over, sternal, belly, melt] of breast)
      sheet(
        [
          [...onTrunk(build, root[2] + from * span, -1.25, 0.93), sternal * thick],
          [...onTrunk(build, root[2] + over * span, -0.55, 0.98), belly * thick],
          into(0.3, -0.5, 0.26 * thick),
        ],
        melt * thick,
      );
    // the broad one of the back, its edge standing over the ribs, and the one under it that ends in teeth between them
    sheet(
      [
        [...onTrunk(build, root[2] - 0.44 * span, 0.62, 0.92), 0.16 * thick],
        [...onTrunk(build, root[2] - 0.2 * span, 0.18, 0.95), 0.42 * thick],
        into(0.26, 0.4, 0.3 * thick),
      ],
      0.14 * thick,
    );
    for (let i = 0; i < 3; i++) {
      const z = root[2] - (0.12 + 0.075 * i) * span;
      parts.push({
        muscle: [
          [...onTrunk(build, z + 0.05 * span, -0.05, 0.93), 0.1 * thick],
          [...onTrunk(build, z, -0.42 - 0.05 * i, 0.965), 0.13 * thick],
        ],
        k: 0.07 * thick,
        bone: S.ribs,
      });
    }
    // the blade of the shoulder with its ridge, and what draws it to the neck
    if (limb.hangs) return;
    const top = onTrunk(build, root[2] - 0.16 * span, 1.1, 0.96);
    sheet(
      [[...top, 0.24 * thick], [...onTrunk(build, root[2] - 0.05 * span, 0.75, 1.02), 0.3 * thick], into(0.04, 0.1, 0.42 * thick)],
      0.12 * thick,
    );
    sheet(
      [[...top, 0.12 * thick], [...onTrunk(build, root[2] - 0.055 * span, 0.72, 1.12), 0.13 * thick], into(-0.02, 0.2, 0.2 * thick)],
      0.07 * thick,
    );
    if (limb.on === 'chest')
      parts.push({
        muscle: [
          [...top, 0.2 * thick],
          [...onTrunk(build, lerp(root[2], neck, 0.6), 0.95, 0.94), 0.26 * thick],
          [...onTrunk(build, lerp(neck, poll, 0.4), 1.0, 0.9), 0.14 * thick],
        ],
        k: 0.12 * thick,
        bone: [body, body, S.neck],
      });
  }

  // the neck: the long cord from behind the jaw to the breastbone, the one from the nape to the shoulder, and the windpipe between
  function neckCords() {
    const thin = Math.max(0.075, Math.min(half(lerp(neck, poll, 0.3)), half(lerp(neck, poll, 0.7)))), // no cord is finer than the net can follow
      melt = 0.34 * thin, // a groove beside a cord is no narrower than the net either: a narrower one tears
      low = clamp(lerp(chest, neck, 0.45), hips, neck);
    laid(
      [
        [lerp(neck, poll, 0.92), 0.05, 0.18 * thin, 0.8], // it comes out from under the corner of the jaw
        [lerp(neck, poll, 0.5), -0.35, 0.27 * thin, 0.86],
        [neck, -0.8, 0.29 * thin, 0.88],
        [low, -1.2, 0.2 * thin, 0.9],
        [low - 0.12 * span, -1.32, 0.12 * thin, 0.84], // it runs out under the breast
      ],
      { k: melt },
    );
    laid(
      [
        [lerp(neck, poll, 0.95), 0.95, 0.2 * thin, 0.9],
        [lerp(neck, poll, 0.5), 0.66, 0.3 * thin, 0.9],
        [neck, 0.42, 0.34 * thin, 0.9],
      ],
      { k: melt },
    );
    laid(
      [
        [lerp(neck, poll, 0.85), -Math.PI / 2, 0.2 * thin, 0.9],
        [lerp(neck, poll, 0.4), -Math.PI / 2, 0.22 * thin, 0.92],
        [neck, -Math.PI / 2, 0.16 * thin, 0.94],
        [neck - 0.1 * span, -Math.PI / 2, 0.1 * thin, 0.86],
      ],
      { k: melt },
    );
  }

  // furrows of a skin too large for what it holds: round the throat and the neck, behind the limbs, before the haunch
  function folds() {
    const furrow = (points, deep) =>
      parts.push({
        crease: points.map((p, i) => [...p, i === 0 || i === points.length - 1 ? 0.35 : 1]),
        by: -deep,
        r: 0.036 + 0.012 * slack, // a soft trough: one narrower than the net is drawn as a row of pits
        paired: true,
      });
    for (let i = 0; i < 5; i++) {
      const z = lerp(neck - 0.04 * span, poll - 0.07 * span, i / 4),
        high = [0.3, -0.25, 0.6, 0.05, 0.4][i];
      furrow(
        [-1.55, -1.1, lerp(-1.1, high, 0.6), high].map((a, n) => onTrunk(build, z + 0.016 * span * Math.sin(n * 1.9 + i * 2), a, 1.012)),
        0.008 + 0.01 * slack,
      );
    }
    for (const limb of build.limbs) {
      if (limb.single || limb.hangs) continue;
      const z = limb.at[0][2] - (limb.on === 'hips' ? -0.17 : 0.2);
      for (let i = 0; i < 2; i++)
        furrow(
          [-1.0, -0.6, -0.2, 0.25 - 0.3 * i].map((a, n) =>
            onTrunk(build, z - (0.05 * i + 0.03 * n) * (limb.on === 'hips' ? -1 : 1), a, 0.998),
          ),
          0.008 + 0.01 * slack,
        );
    }
  }
}

export { trunkFlesh };
