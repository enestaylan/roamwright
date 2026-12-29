/**
 * A scorpion, about one long from its claws' wrists to its curled tail: a shield before seven plates that lie one over the next, five
 * keeled links of tail and the sting's bulb, claws on two-jointed arms, eight legs that step in fours, the last pair the longest.
 * Proportions are estimated from photographs of the thick-tailed scorpions of deserts.
 *
 * ```js
 * const near = geometryOf(scorpionBody({ shell: 0x6a5134, plate: 0x7d6335, legs: 0x675237, seam: 0x453a2d }));
 * ```
 *
 * @level whole
 * @need a scorpion, of a hand's length or as large as a dog
 * @module
 */

import { mixed } from '../../math/numbers/vectors.js';
import { HIDE } from './hide-tags.js';
import { HideBuilder } from './hide-builder.js';
import { beadEyes, chain, legsOf, walkingLegs } from './arthropod-parts.js';
import { blend, mottle, shade } from './hide-colours.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

const TAIL = [
  [0, 0.12, -0.31],
  [0, 0.145, -0.47],
  [0, 0.25, -0.585],
  [0, 0.41, -0.59],
  [0, 0.55, -0.49],
  [0, 0.6, -0.32],
  [0, 0.57, -0.215],
];
const PAIRS = [
  [0.1, 0.1, 0.2, 36, 0.35, 0.42, 0.18, 0.76, 0.07],
  [0.115, 0.1, 0.13, 68, 0.37, 0.42, 0.19, 0.76, 0.07],
  [0.12, 0.1, 0.05, 106, 0.4, 0.42, 0.19, 0.76, 0.07],
  [0.115, 0.1, -0.03, 140, 0.5, 0.42, 0.2, 0.76, 0.07],
];
const STRIDE = { stride: 0.34, duty: 0.62, lift: 0.035, bob: 0.004 };

/**
 * Where its joints are: `joints` for `createJointedFigure`, its legs, arms and tail, and its gait.
 *
 * @param {{ flat?: number, tailSide?: number }} [form] `flat` lowers its body, `tailSide` lays its tail over to a side.
 * @returns {object} The layout.
 */
export function scorpionLayout({ flat = 1, tailSide = 0 } = {}) {
  const joints = { body: [[0, 0, 0], null] },
    legs = legsOf(PAIRS.map(p => p.map((v, i) => (i === 1 || i === 6 || i === 8 ? v * flat : v)))),
    palps = [];
  for (const leg of legs) {
    joints[leg.name] = [leg.hip, 'body'];
    joints[leg.name + 'Knee'] = [leg.knee, leg.name];
    joints[leg.name + 'Toe'] = [leg.ankle, leg.name + 'Knee'];
  }
  for (const side of [-1, 1]) {
    const name = 'palp' + (side < 0 ? 'L' : 'R'),
      root = [side * 0.085, 0.1 * flat, 0.275],
      wrist = [side * 0.235, 0.1 * flat, 0.42],
      finger = [side * 0.262, 0.1 * flat, 0.475];
    joints[name] = [root, 'body'];
    joints[name + 'Finger'] = [finger, name];
    palps.push({ name, root, wrist, finger, side });
  }
  const tail = TAIL.map(([x, y, z], i) => [x + tailSide * (i / 6) ** 1.3, (0.11 + (y - 0.11) * (1 - Math.abs(tailSide) * 1.75)) * flat, z]);
  tail.forEach((point, i) => {
    joints['tail' + i] = [point, i ? 'tail' + (i - 1) : 'body'];
  });
  return { joints, legs, palps, tail, gait: STRIDE };
}
/** How a crowd of them goes (rendering/bodies/crowd-motion.js `legsMotion`): its arms and its tail stir. */
export const SCORPION_GAIT = {
  legs: scorpionLayout().legs,
  ...STRIDE,
  parts: [
    { at: [0.085, 0.1, 0.275], swing: 0.1 },
    { at: [-0.085, 0.1, 0.275], swing: 0.1 },
    { at: [0, 0.12, -0.31], swing: 0.05 },
  ],
};

// The arms: the upper arm out, the forearm on, the swollen hand and its two fingers, the outer one jointed.
function scorpionArms({ palps, index, smooth, far, steps, seam, builder, legColour, cut, flat, shell }) {
  for (const { name, root, wrist, finger, side } of palps) {
    const bone = index[name],
      limb = side > 0 ? -1 : -2,
      y = root[1],
      own = { bone, limb, hide: smooth, sides: far ? 4 : 9, steps },
      joint = (u, from, to) => blend(from, seam, 0.5 * (sstep(0.12, 0, u) + sstep(0.88, 1, u)) * to);
    chain(builder, [root, [side * 0.16, y * 1.12, 0.3], [side * 0.215, y * 1.1, 0.285]], [0.022, 0.029, 0.024], {
      ...own,
      color: u => joint(u, legColour, 1),
    });
    if (cut.has(name)) continue;
    chain(
      builder,
      [
        [side * 0.215, y * 1.1, 0.28],
        [side * 0.245, y * 1.1, 0.34],
        [wrist[0], y, 0.4],
      ],
      [0.026, 0.036, 0.024],
      { ...own, color: u => joint(u, legColour, 1) },
    );
    chain(
      builder,
      [
        [wrist[0], y, 0.39],
        [side * 0.237, y, 0.415],
        [side * 0.24, y, 0.455],
        [side * 0.232, y, 0.5],
        [side * 0.212, y, 0.56],
        [side * 0.2, y * 0.97, 0.61],
        [side * 0.204, y * 0.95, 0.64],
      ],
      [0.022, 0.045, 0.052, 0.033, 0.0155, 0.01, 0.003],
      {
        ...own,
        sides: far ? 5 : 12,
        round: Math.max(0.7, flat),
        color: u => blend(shell, seam, 0.65 * sstep(0.55, 0.95, u) + 0.3 * sstep(0.08, 0, u)),
      },
    );
    chain(
      builder,
      [
        [side * 0.25, y * 0.96, 0.462],
        [finger[0], y * 0.95, 0.495],
        [side * 0.252, y * 0.94, 0.56],
        [side * 0.228, y * 0.93, 0.61],
        [side * 0.212, y * 0.93, 0.638],
      ],
      [0.022, 0.021, 0.0135, 0.009, 0.0025],
      { ...own, bone: index[name + 'Finger'], color: u => blend(shell, seam, 0.3 + 0.6 * u) },
    );
  }
}

// Seven plates, each with its hind edge lifted over the next, and the paler skin between back and belly.
function scorpionBack({ far, flat, builder, grit, blotAt, plate, shell, seam, channel, worn }) {
  const rows = [],
    count = 7;
  for (let i = 0; i < count; i++) {
    const z = 0.082 - i * 0.0565,
      halfWide = 0.158 * (1 - 0.32 * (Math.max(0, i - 2) / 4) ** 2) * (i === 0 ? 0.97 : 1),
      halfHigh = 0.092 * (1 - 0.24 * (i / 6) ** 2);
    for (const [t, swell] of far
      ? [
          [0, 0.95],
          [0.95, 1.02],
        ]
      : [
          [0, 0.93],
          [0.25, 0.985],
          [0.7, 1.01],
          [0.93, 1.03],
          [0.985, 1.0],
        ])
      rows.push([0, 0.1 * flat, z - t * 0.0565, halfWide * swell, halfHigh * swell * flat, 0.062 * flat]);
  }
  rows.push([0, 0.1 * flat, -0.325, 0.07, 0.05 * flat, 0.04 * flat]);
  builder.loft(rows, {
    sides: far ? 7 : 24,
    steps: 1,
    square: 2.35,
    hide: () => grit,
    color: (u, a, at) => {
      const t = ((((0.082 - at[2]) / 0.0565) % 1) + 1) % 1,
        x = Math.abs(at[0]) / 0.158,
        top = sstep(-0.05, 0.25, Math.sin(a * Math.PI * 2)),
        blot = blotAt(at),
        speck = mottle(at[0] * 55 + 2, at[1] * 55, at[2] * 55 + 6),
        keels = Math.max(sstep(0.07, 0.018, x), 0.78 * sstep(0.085, 0.02, Math.abs(x - 0.36)));
      // irregular mottled saddles of plate colour broken up by dark chitin margins, overlap joints, blotches and granulated keels
      let col = blend(plate, shell, clamp(0.8 * sstep(0.32, 0.78, x) + 0.58 * sstep(0.3, 0, t) + 0.72 * sstep(0.38, 0.7, blot), 0, 0.95));
      col = blend(
        col,
        seam,
        clamp(
          0.82 * sstep(0.82, 1, t) +
            0.52 * sstep(0.2, 0, t) +
            0.62 * keels +
            0.52 * sstep(0.54, 0.78, blot) +
            0.32 * sstep(0.62, 0.82, speck),
          0,
          0.94,
        ),
      );
      // the lines that branch under a light shell from the vessel down its back
      if (channel)
        col = blend(
          col,
          channel,
          0.85 * Math.max(sstep(0.09, 0.03, x), sstep(0.16, 0.05, Math.abs(t - 0.35 - 0.35 * x)) * sstep(0.85, 0.5, x)),
        );
      return worn(at, blend(shade(seam, 1.15), col, top));
    },
  });
}

// The shield over head and breast: narrow and notched before, broad behind, its eyes on a dark mound in the middle.
function scorpionShield({ builder, flat, far, steps, grit, blotAt, plate, shell, seam, worn }) {
  builder.loft(
    [
      [0, 0.1, 0.075, 0.13, 0.062, 0.05],
      [0, 0.1, 0.1, 0.153, 0.082, 0.055],
      [0, 0.1, 0.18, 0.143, 0.088, 0.055],
      [0, 0.1, 0.26, 0.112, 0.074, 0.05],
      [0, 0.1, 0.302, 0.09, 0.052, 0.04],
      [0, 0.1, 0.312, 0.07, 0.03, 0.03],
    ].map(s => [s[0], s[1] * flat, s[2], s[3], s[4] * flat, s[5] * flat]),
    {
      sides: far ? 7 : 20,
      steps,
      square: 2.5,
      hide: () => grit,
      color: (u, a, at) => {
        const ax = Math.abs(at[0]),
          blot = blotAt(at),
          patch = mottle(at[0] * 24 + 5, at[1] * 24, at[2] * 24 + 9),
          ocular = sstep(0.046, 0.016, ax) * sstep(0.11, 0.19, at[2]) * sstep(0.29, 0.21, at[2]),
          brow = sstep(0.24, 0.3, at[2]),
          flank = sstep(0.055, 0.135, ax),
          ridge = sstep(0.022, 0.004, ax) + 0.58 * sstep(0.018, 0.004, Math.abs(ax - 0.052));
        let col = blend(plate, shell, clamp(0.75 * flank + 0.72 * sstep(0.36, 0.68, blot), 0, 0.95));
        col = blend(col, seam, clamp(0.68 * ridge + 0.78 * ocular + 0.62 * brow + 0.52 * sstep(0.5, 0.76, patch), 0, 0.92));
        return worn(at, col);
      },
    },
  );
}

/**
 * @param {object} form `flat`, `tailSide`, sRGB hex `shell`, `plate`, `legs`, `seam`, and `channel` for the lines that branch under a pale
 *   shell; `cut` names the joints from which on a limb is gone.
 * @param {boolean} [far]
 * @param {boolean} [crowd] Made for a crowd's shader and not for a skeleton.
 * @returns {object} Arrays for `geometryOf`.
 */
export function scorpionBody(form, far = false, crowd = false) {
  const { joints, legs, palps, tail } = scorpionLayout(form),
    index = Object.fromEntries(Object.keys(joints).map((n, i) => [n, i])),
    builder = new HideBuilder(),
    shell = C(form.shell),
    plate = C(form.plate),
    legColour = C(form.legs),
    seam = C(form.seam),
    channel = form.channel ? C(form.channel) : null,
    flat = form.flat ?? 1,
    cut = new Set(form.cut ?? []),
    steps = far ? 1 : 3,
    grit = [140, 1, HIDE.chitin, 0.24],
    smooth = [80, 0.5, HIDE.chitin, 0.55],
    blotAt = at => mottle(at[0] * 15 + 3, at[1] * 15, at[2] * 15 + 1) * 0.58 + mottle(at[0] * 38 + 7, at[1] * 38, at[2] * 38 + 5) * 0.42,
    worn = (at, col) => shade(col, 0.72 + 0.52 * mottle(at[0] * 34 + 7, at[1] * 34, at[2] * 34 + 3));
  // the shield: narrow and notched before, broad behind, its eyes on a dark mound in the middle, broken up with dark keels and mottling
  scorpionShield({ builder, flat, far, steps, grit, blotAt, plate, shell, seam, worn });
  // seven plates, each with its hind edge lifted over the next, and the paler skin between back and belly
  scorpionBack({ far, flat, builder, grit, blotAt, plate, shell, seam, channel, worn });
  // small jaws, eyes on the mound
  for (const s of [-1, 1])
    chain(
      builder,
      [
        [s * 0.032, 0.098 * flat, 0.29],
        [s * 0.034, 0.1 * flat, 0.33],
        [s * 0.026, 0.094 * flat, 0.362],
        [s * 0.02, 0.09 * flat, 0.374],
      ],
      [0.026, 0.028, 0.017, 0.004],
      { sides: far ? 4 : 8, color: blend(legColour, seam, 0.3), hide: smooth },
    );
  if (!far)
    beadEyes(builder, [
      [0.013, 0.186 * flat, 0.2, 0.0105, [0.9, 0.8, 0.3]],
      [0.082, 0.128 * flat, 0.296, 0.006, [0.8, 0.5, 0.6]],
      [0.09, 0.126 * flat, 0.286, 0.005, [0.9, 0.5, 0.4]],
    ]);
  walkingLegs(
    builder,
    legs,
    {
      radii: [
        [0.021, 0.026, 0.017],
        [0.016, 0.017, 0.011],
        [0.01, 0.009, 0.006],
      ].map(link => link.map(r => r * Math.sqrt(flat))),
      sides: far ? 3 : 7,
      steps: far ? 1 : 2,
      bend: [0.1, 0.05, 0.03],
      hide: smooth,
      hairs: far ? 0 : 5,
      hair: 0.022,
      hairColor: shade(seam, 1.2),
      claws: far ? 0 : 0.016,
      color: (leg, k, u) => blend(legColour, seam, 0.55 * (sstep(0.14, 0, u) + sstep(0.9, 1, u))),
    },
    (leg, k) => index[leg.name + ['', 'Knee', 'Toe'][k]],
    (leg, k) => k === 0 || !cut.has(leg.name),
  );
  // the arms: upper arm out, forearm on, the swollen hand and its two fingers, the outer one jointed
  scorpionArms({ palps, index, smooth, far, steps, seam, builder, legColour, cut, flat, shell });
  // the tail: five keeled links, each fuller towards its end, then the bulb and its thorn
  for (let i = 0; i < 5; i++) {
    if (cut.has('tail' + i)) return builder.parts({ skinned: !crowd, limbs: crowd });
    const from = tail[i],
      to = tail[i + 1],
      r = [0.056, 0.055, 0.053, 0.05, 0.045][i],
      up = [0, Math.cos(i * 0.55), -Math.sin(i * 0.55)];
    builder.loft(
      [
        [...mixed(from, to, -0.05), r * 0.6],
        [...mixed(from, to, 0.05), r * 0.84],
        [...mixed(from, to, 0.5), r * 0.94],
        [...mixed(from, to, 0.9), r * 1.04],
        [...mixed(from, to, 1.03), r * 0.78],
      ].map(s => [...s, s[3] * 0.95, s[3] * 0.95]),
      {
        sides: far ? 5 : 12,
        steps: far ? 1 : 2,
        up,
        square: 2.9,
        hide: () => grit,
        limb: -3,
        bones: () => [index['tail' + i], 0, 1],
        color: (u, a, at) => {
          const keel = sstep(0.76, 1, Math.abs(Math.cos(a * Math.PI * 4))),
            blot = blotAt(at),
            base = blend(shell, plate, 0.38 * (1 - 0.18 * i) * sstep(0.3, 0.75, blot));
          return worn(at, blend(base, seam, clamp(0.68 * (sstep(0.12, 0, u) + sstep(0.91, 1, u)) + 0.45 * keel + 0.13 * i, 0, 0.92)));
        },
      },
    );
  }
  if (cut.has('tail5')) return builder.parts({ skinned: !crowd, limbs: crowd });
  const [x, y, z] = tail[6],
    [x5, y5, z5] = tail[5];
  builder.loft(
    [
      [x5, y5, z5, 0.016],
      [(x + x5) / 2, (y + y5) / 2 + 0.004, (z + z5) / 2, 0.039],
      [x, y, z, 0.04],
      [x, y - 0.026 * flat, z + 0.042, 0.021],
      [x, y - 0.066 * flat, z + 0.062, 0.0095],
      [x, y - 0.112 * flat, z + 0.058, 0.0018],
    ].map(s => [...s, s[3], s[3]]),
    {
      sides: far ? 5 : 11,
      steps,
      up: [0, 0, 1],
      hide: () => smooth,
      limb: -3,
      bones: u => [index[u < 0.3 ? 'tail5' : 'tail6'], 0, 1],
      color: u => blend(blend(seam, shell, 0.45), [0.02, 0.012, 0.01], sstep(0.55, 0.85, u)),
    },
  );
  return builder.parts({ skinned: !crowd, limbs: crowd });
}
