/**
 * Small motorcycles as they stand at every kerb of a southern town: a scooter with its shield, a courier's with his box, a motorbike. One is a form of a few numbers, built
 * about its frame's origin with its nose along the frame, leaning on its stand. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.place({ x: 4, y: 0, z: 2, ax: 1, az: 0, nx: 0, nz: 1 });
 * layScooter(faces, SCOOTERS.scooter);
 * layScooter(faces, { ...SCOOTERS.courier, paint: 0x2f6f9a });
 * layScooter(faces, SCOOTERS.motorbike);
 * ```
 *
 * @level part
 * @need scooters and motorbikes parked along a street
 * @module
 */
import { hoop, loftFaces } from '../builder/city-loft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/**
 * How one is made; metres.
 * @typedef {object} ScooterForm
 * @property {number} base From axle to axle. @property {number} wheel The radius of its wheels. @property {number} [tyre=0.05] Half a tyre's breadth. @property {number} seat How high one sits.
 * @property {boolean} [shield=false] Whether it has a leg shield and a floor for the feet; else a tank and an open engine. @property {number} [box=0] The side of the box behind the seat.
 * @property {boolean} [screen=false] A pane before the rider. @property {number} paint sRGB. @property {number} [trim=0x8b8f92] @property {number} [cover=0x1b1c1e] The seat's, sRGB.
 */

/** Three to begin from: a small one for the town, a courier's, and one with a tank between the knees. @type {Readonly<Object<string, ScooterForm>>} */
export const SCOOTERS = Object.freeze({
  scooter: { base: 1.28, wheel: 0.21, seat: 0.78, shield: true, paint: 0x9db8ae, cover: 0x4a3426 },
  courier: { base: 1.3, wheel: 0.225, seat: 0.79, shield: true, box: 0.44, screen: true, paint: 0xb3261e },
  motorbike: { base: 1.36, wheel: 0.29, tyre: 0.058, seat: 0.8, paint: 0x25282c, trim: 0xa9adaf },
});

const RUBBER = C(0x141516),
  IRON = C(0x303335),
  CHROME = C(0xb9bdbe);

/** The colours of its smaller parts. */
const STUFF = { pane: C(0x8fa3a8), tailLamp: C(0x8e1a16), plate: C(0xe9e9e4), silencer: C(0x6f7375) };

function wheel(faces, u, { wheel: radius, tyre = 0.05 }) {
  faces.use(SURFACE.paint, RUBBER, 0.7);
  hoop(faces, [u, radius, 0], { radius: radius - tyre, thick: tyre });
  faces.use(SURFACE.metal, CHROME, 0.4);
  const rim = radius - tyre * 1.8;
  for (let i = 0; i < 5; i++) {
    const [cos, sin] = [Math.cos((i / 5) * Math.PI * 2), Math.sin((i / 5) * Math.PI * 2)];
    faces.bar([u, radius, 0], [u + cos * rim, radius + sin * rim, 0], 0.016);
  }
  faces.use(SURFACE.metal, IRON, 0.5);
  faces.bar([u, radius, -0.075], [u, radius, 0.075], 0.032);
}

// What both kinds have ahead: fork, mudguard, handlebar with its grips and mirrors, lamp, screen.
function front(faces, { base, wheel: radius, seat, screen = false, shield = false }, paint) {
  const [axle, head] = [
    [base / 2, radius],
    [base / 2 - 0.24, seat + 0.2],
  ];
  faces.use(SURFACE.metal, CHROME, 0.35);
  for (const out of [-0.075, 0.075]) faces.bar([axle[0], axle[1], out], [head[0] + 0.04, head[1] - 0.06, out * 0.8], 0.017);
  faces.bar([head[0], head[1] - 0.08, 0], [head[0] - 0.03, head[1] + 0.06, 0], 0.03);
  faces.bar([head[0] - 0.09, head[1] + 0.1, -0.33], [head[0] - 0.03, head[1] + 0.05, 0], 0.013);
  faces.bar([head[0] - 0.03, head[1] + 0.05, 0], [head[0] - 0.09, head[1] + 0.1, 0.33], 0.013);
  for (const side of [-1, 1]) {
    faces.use(SURFACE.metal, CHROME, 0.3);
    faces.bar([head[0] - 0.07, head[1] + 0.09, side * 0.2], [head[0] - 0.02, head[1] + 0.27, side * 0.29], 0.007);
    faces.use(SURFACE.paint, RUBBER, 0.5);
    faces.bar([head[0] - 0.093, head[1] + 0.103, side * 0.33], [head[0] - 0.07, head[1] + 0.09, side * 0.23], 0.02);
    loftFaces(faces, [0.004, 0.05, 0.05, 0.004].map((wide, i) => ({ at: [head[0] - 0.035 + 0.012 * i, head[1] + 0.3, side * 0.3], wide: wide * 1.25, high: wide * 0.85, square: 0.4 })), { sides: 8 }); // prettier-ignore
  }
  paint(0.25);
  // the mudguard follows the tyre
  const guard = [0.5, 0.9, 1.35, 1.8, 2.25, 2.6].map((turn, i) => ({
    at: [axle[0] + Math.cos(turn) * (radius + 0.03), axle[1] + Math.sin(turn) * (radius + 0.03)],
    ...{ wide: [0.02, 0.062, 0.07, 0.07, 0.062, 0.03][i], high: 0.02, tilt: turn - Math.PI / 2 },
  }));
  loftFaces(faces, [...guard].reverse(), { sides: 8 });
  // the lamp in its cowl
  const [lu, lv] = shield ? [head[0] + 0.05, head[1] + 0.02] : [head[0] + 0.09, head[1] - 0.06];
  loftFaces(faces, [{ at: [lu - 0.12, lv], wide: 0.03, high: 0.03 }, { at: [lu - 0.04, lv], wide: 0.095, high: 0.085 }, { at: [lu + 0.02, lv], wide: 0.085, high: 0.078 }]); // prettier-ignore
  faces.use(SURFACE.lamp, [0.8, 0.8, 0.74], 1);
  loftFaces(faces, [{ at: [lu + 0.02, lv], wide: 0.078, high: 0.072 }, { at: [lu + 0.04, lv], wide: 0.05, high: 0.046 }, { at: [lu + 0.045, lv], wide: 0.004, high: 0.004 }]); // prettier-ignore
  if (!screen) return;
  faces.use(SURFACE.paint, STUFF.pane, 0.1);
  for (const [way, order] of [
    [1, [0, 1]],
    [-1, [1, 0]],
  ])
    // prettier-ignore
    faces.face(
      order.concat(order.map(k => k + 2)).map(k => {
        const [side, up] = [k % 2 ? 1 : -1, k > 1 ? 1 : 0];
        return [head[0] + 0.1 - 0.16 * up + way * 0.002, head[1] + 0.08 + 0.4 * up, -side * (0.2 - 0.03 * up)];
      }),
    );
}

function tail(faces, { base, wheel: radius, seat, shield = false, box = 0, cover = 0x1b1c1e }, paint) {
  const back = -base / 2;
  // a lamp and a plate behind
  faces.use(SURFACE.paint, STUFF.tailLamp, 0.2);
  faces.slab([back - 0.24, back - 0.2], [seat - 0.2, seat - 0.14], [-0.07, 0.07], SIDE.all);
  faces.use(SURFACE.paint, STUFF.plate, 0.35);
  faces.slab([back - 0.262, back - 0.25], [seat - 0.4, seat - 0.24], [-0.11, 0.11], SIDE.all);
  if (shield) {
    paint(0.3);
    // the body over the engine, broad behind and drawn in to the floor
    loftFaces(faces, [
      { at: [back - 0.23, seat - 0.16], wide: 0.03, high: 0.04 },
      { at: [back - 0.16, seat - 0.18], wide: 0.13, high: 0.11, square: 0.2 },
      { at: [back + 0.05, seat - 0.24], wide: 0.17, high: 0.17, square: 0.25 },
      { at: [back + 0.3, seat - 0.27], wide: 0.155, high: 0.2, square: 0.3 },
      { at: [back + 0.42, seat - 0.3], wide: 0.13, high: 0.22, square: 0.3 },
      { at: [back + 0.46, seat - 0.32], wide: 0.09, high: 0.2, square: 0.3 },
    ]); // prettier-ignore
    // the shield, its floor between, and the mat on that
    const foot = radius + 0.06,
      top = [base / 2 - 0.27, seat + 0.1];
    loftFaces(faces, [0, 0.12, 0.45, 0.8, 1].map((t, i) => ({ at: [base / 2 - 0.36 + (top[0] - base / 2 + 0.36) * t + 0.03 * Math.sin(t * 3), foot + 0.02 + (top[1] - foot) * t], wide: [0.13, 0.17, 0.19, 0.15, 0.08][i], high: 0.022, tilt: Math.PI / 2, square: 0.2 }))); // prettier-ignore
    faces.slab([back + 0.4, base / 2 - 0.33], [foot - 0.05, foot + 0.01], [-0.15, 0.15], SIDE.all);
    faces.use(SURFACE.paint, RUBBER, 0.8);
    for (const out of [-0.09, -0.03, 0.03, 0.09])
      faces.slab([back + 0.44, base / 2 - 0.38], [foot + 0.01, foot + 0.018], [out - 0.018, out + 0.018], SIDE.all - SIDE.bottom);
  } else {
    // a tank, side plates, and the engine's block with its fins between the frame's tubes
    paint(0.2);
    loftFaces(faces, [{ at: [-0.1, seat + 0.02], wide: 0.07, high: 0.05 }, { at: [0.02, seat + 0.05], wide: 0.13, high: 0.1, square: 0.2 }, { at: [0.2, seat + 0.09], wide: 0.15, high: 0.12, square: 0.25 }, { at: [0.33, seat + 0.09], wide: 0.1, high: 0.08 }, { at: [0.36, seat + 0.09], wide: 0.03, high: 0.03 }]); // prettier-ignore
    loftFaces(faces, [{ at: [back - 0.2, seat - 0.05], wide: 0.03, high: 0.03 }, { at: [back, seat - 0.1], wide: 0.1, high: 0.07 }, { at: [back + 0.36, seat - 0.16], wide: 0.12, high: 0.1, square: 0.3 }, { at: [back + 0.44, seat - 0.18], wide: 0.06, high: 0.05 }]); // prettier-ignore
    faces.use(SURFACE.metal, STUFF.silencer, 0.6);
    faces.slab([-0.14, 0.16], [radius - 0.05, radius + 0.13], [-0.13, 0.13], SIDE.all);
    for (let i = 0; i < 6; i++)
      faces.slab([0.02 + i * 0.012, 0.19 + i * 0.012], [radius + 0.15 + i * 0.034, radius + 0.166 + i * 0.034], [-0.1, 0.1], SIDE.all);
    faces.use(SURFACE.metal, IRON, 0.5);
    for (const out of [-0.1, 0.1]) {
      faces.bar([0.34, seat - 0.02, out * 0.3], [0.2, radius - 0.04, out], 0.016);
      faces.bar([back, radius, out * 0.8], [-0.12, radius + 0.06, out], 0.018);
      faces.bar([back + 0.04, radius + 0.02, out], [back + 0.16, seat - 0.16, out], 0.024);
    }
  }
  faces.use(SURFACE.metal, CHROME, 0.5);
  faces.bar([0.05, radius - 0.03, -0.14], [back + 0.1, radius - 0.01, -0.16], 0.022);
  faces.bar([back + 0.12, radius - 0.01, -0.165], [back - 0.2, radius + 0.06, -0.17], 0.042);
  faces.use(SURFACE.cloth, C(cover), 0.4);
  loftFaces(faces, [{ at: [back - 0.16, seat + 0.02], wide: 0.05, high: 0.02 }, { at: [back - 0.1, seat + 0.01], wide: 0.13, high: 0.05, square: 0.3 }, { at: [back + 0.18, seat - 0.02], wide: 0.15, high: 0.055, square: 0.3 }, { at: [back + 0.45, seat - 0.05], wide: 0.1, high: 0.045, square: 0.3 }, { at: [back + 0.54, seat - 0.07], wide: 0.03, high: 0.02 }]); // prettier-ignore
  if (!box) return;
  faces.use(SURFACE.metal, IRON, 0.5);
  faces.slab([back - 0.24, back + 0.02], [seat + 0.05, seat + 0.075], [-0.14, 0.14], SIDE.all);
  paint(0.35);
  const middle = back - 0.12;
  loftFaces(faces, [0, 0, 1, 1].map((t, i) => ({ at: [middle, seat + 0.08 + box * t * 0.86], wide: (box / 2) * (i % 3 ? 1 : 0.02), high: (box / 2) * (i % 3 ? 1 : 0.02), tilt: Math.PI / 2, square: 0.82 })), { sides: 16 }); // prettier-ignore
  faces.use(SURFACE.paint, RUBBER, 0.5);
  faces.slab(
    [middle - box / 2 - 0.004, middle + box / 2 + 0.004],
    [seat + 0.08 + box * 0.62, seat + 0.09 + box * 0.62],
    [-box / 2 - 0.004, box / 2 + 0.004],
    SIDE.all - SIDE.top - SIDE.bottom,
  );
}

/**
 * Builds one where the frame stands.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set: the nose looks along it.
 * @param {ScooterForm} form One of {@link SCOOTERS}, or your own.
 */
export function layScooter(faces, form) {
  const { base, wheel: radius, paint: colour } = form,
    paint = wear => faces.use(SURFACE.paint, C(colour), wear);
  for (const u of [base / 2, -base / 2]) wheel(faces, u, form);
  front(faces, form, paint);
  tail(faces, form, paint);
  // it stands on one leg
  faces.use(SURFACE.metal, IRON, 0.6);
  faces.bar([-0.06, radius + 0.02, 0.1], [-0.12, 0.01, 0.24], 0.012);
}
