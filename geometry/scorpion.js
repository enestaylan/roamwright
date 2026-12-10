import { GB } from './builder.js';
import { C, TRS, plainUnitShapes } from './primitives.js';
import { sweepTube } from './swept-tube.js';

const shapes = plainUnitShapes();
const tailPath = [
  [0, 0.12, -0.32],
  [0, 0.15, -0.49],
  [0, 0.26, -0.59],
  [0, 0.43, -0.57],
  [0, 0.56, -0.46],
  [0, 0.59, -0.31],
  [0, 0.56, -0.22],
];

/** Joint locations for eight walking legs, two grasping palps and an articulated sting. */
export function scorpionLayout({ flat = 1, tailSide = 0 } = {}) {
  const joints = { body: [[0, 0, 0], null] },
    legs = [],
    palps = [];
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? 'L' : 'R';
    for (let i = 0; i < 4; i++) {
      const z = 0.14 - i * 0.093,
        slant = (1.3 - i) * 0.097;
      const root = [side * 0.13, 0.103 * flat, z],
        knee = [side * (0.26 + i * 0.012), 0.163 * flat, z + slant],
        toe = [side * (0.34 + i * 0.014), 0.011, z + slant * 1.6 - 0.035];
      const name = 'leg' + suffix + i;
      joints[name] = [root, 'body'];
      joints[name + 'Knee'] = [knee, name];
      joints[name + 'Toe'] = [toe, name + 'Knee'];
      legs.push({ name, root, knee, toe, side, phase: ((i + (side > 0 ? 1 : 0)) % 2) * 0.5 });
    }
    const name = 'palp' + suffix;
    const root = [side * 0.12, 0.102 * flat, 0.18],
      wrist = [side * 0.28, 0.09 * flat, 0.39];
    joints[name] = [root, 'body'];
    joints[name + 'Finger'] = [wrist, name];
    palps.push({ name, root, wrist, side });
  }
  const tail = tailPath.map(([x, y, z], i) => [
    x + tailSide * (i / 6) ** 1.3,
    (0.11 + (y - 0.11) * (1 - Math.abs(tailSide) * 1.75)) * flat,
    z,
  ]);
  tail.forEach((point, i) => {
    joints['tail' + i] = [point, i ? 'tail' + (i - 1) : 'body'];
  });
  return { joints, legs, palps, tail };
}

/**
 * A ground crawler in model lengths with paired chelae, eight legs and a segmented
 * metasoma. Shell, dorsal plates, legs and the seam between the plates take separate
 * colours. Optional channels tint the dorsal plates along their branching internal markings.
 * flat changes the body's profile while the tips of the feet stay planted.
 * cut names severed distal joints; proximal segments and the skeleton stay intact.
 */
export function scorpionBody(form, far = false) {
  const { joints, legs, palps, tail } = scorpionLayout(form);
  const index = Object.fromEntries(Object.keys(joints).map((n, i) => [n, i]));
  const gb = new GB();
  gb.sk = [];
  gb.tg = [];
  gb.tv = 1.1;
  const shell = C(form.shell),
    plate = C(form.plate),
    legsColor = C(form.legs),
    seam = C(form.seam),
    eye = C(0x201e19);
  const flat = form.flat ?? 1;
  const oval = (x, y, z, w, h, l, col) => gb.add(shapes.sph, col, TRS(x, y, z, 2 * w, 2 * h, 2 * l));
  const tube = (path, radii, col, wide = 1) =>
    sweepTube(gb, path, { color: col, sides: far ? 5 : 9, spline: { bone: gb.bone, radii, rings: far ? 1 : 3, flat: wide } });
  gb.bone = 0;
  oval(0, 0.105 * flat, -0.065, 0.162, 0.079 * flat, 0.282, seam);
  const channel = form.channel ? C(form.channel) : null;
  const cut = new Set(form.cut ?? []);
  for (let i = 0; i < 7; i++) {
    const z = 0.085 - i * 0.061,
      w = 0.16 * (0.98 - 0.27 * ((i - 2) / 5) ** 2);
    oval(0, 0.114 * flat, z, w, 0.08 * flat, 0.065, shell);
    oval(0, 0.147 * flat, z, w * 0.84, 0.055 * flat, 0.053, plate);
    if (channel && !far) {
      // A narrow midline and the softer branching lines beneath a light shell.
      tube(
        [
          [0, 0.198 * flat, z - 0.036],
          [0.002, 0.202 * flat, z],
          [0, 0.198 * flat, z + 0.026],
        ],
        [0.004, 0.005, 0.003],
        channel,
      );
      for (const side of [-1, 1])
        tube(
          [
            [0, 0.201 * flat, z],
            [side * w * 0.3, 0.199 * flat, z + 0.004],
            [side * w * 0.58, 0.185 * flat, z - 0.004],
          ],
          [0.003, 0.004, 0.001],
          channel,
        );
    }
  }
  oval(0, 0.114 * flat, 0.165, 0.16, 0.093 * flat, 0.138, plate);
  for (const side of [-1, 1]) {
    oval(side * 0.032, 0.199 * flat, 0.19, 0.012, 0.012, 0.014, eye);
    oval(side * 0.047, 0.088 * flat, 0.29, 0.032, 0.028 * flat, 0.061, legsColor);
  }
  for (const { name, root, knee, toe, side } of legs) {
    gb.bone = index[name];
    tube([root, knee], [0.026, 0.017], legsColor);
    if (cut.has(name)) continue;
    gb.bone = index[name + 'Knee'];
    tube([knee, [(knee[0] + toe[0]) * 0.5, 0.073 * flat, (knee[2] + toe[2]) * 0.5], toe], [0.018, 0.013, 0.007], legsColor);
    gb.bone = index[name + 'Toe'];
    tube([toe, [toe[0] + side * 0.027, 0.004, toe[2] + 0.021]], [0.008, 0.002], seam);
  }
  for (const { name, root, wrist, side } of palps) {
    gb.bone = index[name];
    tube([root, [side * 0.26, 0.094 * flat, 0.23], wrist], [0.032, 0.041, 0.032], legsColor);
    if (cut.has(name)) continue;
    oval(wrist[0], wrist[1], wrist[2], 0.06, 0.042 * flat, 0.091, shell);
    tube(
      [
        [side * 0.31, wrist[1], 0.405],
        [side * 0.34, wrist[1], 0.495],
        [side * 0.31, wrist[1], 0.579],
      ],
      [0.031, 0.016, 0.0025],
      plate,
    );
    gb.bone = index[name + 'Finger'];
    tube(
      [
        [side * 0.27, wrist[1], 0.422],
        [side * 0.258, wrist[1], 0.505],
        [side * 0.289, wrist[1], 0.57],
      ],
      [0.028, 0.013, 0.0025],
      shell,
    );
  }
  for (let i = 0; i < tail.length - 1; i++) {
    if (cut.has('tail' + i)) return gb.parts(true);
    gb.bone = index['tail' + i];
    const from = tail[i],
      to = tail[i + 1],
      r = 0.06 - i * 0.004;
    tube([from, from.map((v, k) => v * 0.5 + to[k] * 0.5), to], [r * 0.74, r, r * 0.73], i === 5 ? seam : shell);
  }
  gb.bone = index.tail6;
  const [x, y, z] = tail[6];
  tube(
    [
      [x, y, z],
      [x, y - 0.034 * flat, z + 0.048],
      [x, y - 0.102 * flat, z + 0.064],
    ],
    [0.028, 0.014, 0.0015],
    seam,
  );
  return gb.parts(true);
}
