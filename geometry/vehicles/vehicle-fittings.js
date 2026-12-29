/**
 * What is fixed to the skin of a vehicle of today, each a part on the `skin` of a body (`vehicle-bodywork.js`): mirrors, plates, the lit
 * sign of a line, what lies behind the glass of its lamps, and its trim: handles, wipers, rails, pipes. Each finds its own place on the
 * skin, so that it fits a body of any shape. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const { skin } = plainBody(into, { long: 4.2, axles: [0.8, 3.4] });
 * plates(into, { at: skin.at, fits: skin, front: 0.45, rear: 0.6 });
 * ```
 *
 * @level part
 * @need mirrors, number plates, lamps, handles or a sign on a vehicle's body
 * @module
 */

import { definePart, needed } from '../builder/assemble.js';
import { addLamps } from './vehicle-lamps.js';
import { VEHICLE_FACE, VEHICLE_PLATE, VEHICLE_SIGN } from './vehicle-mesh.js';
import { addBar, addMirrors, addPad, addTube } from './vehicle-parts.js';

const { trim, plate, paint, bright, brake, sign } = VEHICLE_FACE;

// Writes on a body's skin, in the frame the skin was written in.
function onSkin(mesh, fits, write) {
  const skin = needed(fits, 'lay', 'mirrors, plates, signs, lamps and trim stand on the "skin" of a body');
  const before = mesh.frame;
  mesh.frame = skin.at;
  write(skin);
  mesh.frame = before;
}

/** A mirror on each side. `foot` is where the left one stands: metres behind the front, over the road and from the middle. */
export const mirrors = definePart(
  'mirrors',
  { foot: [[1.6, 1, 0.85]], size: [[0.21, 0.135, 0.13]], cap: [VEHICLE_FACE.paint], reach: [0.05, 0, 1, 'm'] },
  ({ mesh, level }, { fits, foot: [s, y, x], size, cap, reach }) => {
    if (level < 4) onSkin(mesh, fits, ({ front }) => addMirrors(mesh, { at: [x, y, front - s], size, cap, reach }, level));
    return {};
  },
);

/** The number plates, `front` and `rear` metres over the road; none where nothing is said. `hired`: whether they are a cab's. */
export const plates = definePart(
  'plates',
  { front: [null, 0.05, 4, 'm'], rear: [null, 0.05, 4, 'm'], hired: [false] },
  ({ mesh, level }, { fits, front, rear, hired }) => {
    if (level > 1) return {};
    onSkin(mesh, fits, skin => {
      if (front !== null) layPlate(mesh, skin, 'front', front, level, hired);
      if (rear !== null) layPlate(mesh, skin, 'rear', rear, level, hired);
    });
    return {};
  },
);

function layPlate(mesh, { body, front }, end, y, level, hired) {
  const way = end === 'front' ? 1 : -1,
    p = body.find(end, q => [q.x, q.y - y]),
    // a niche at the rear holds it, at the front it stands on the skin
    z = front - p.s + way * (end === 'front' || level ? 0.012 : -0.008),
    [w, h] = [0.26, 0.056],
    row = up => [-w, w].map(x => [x * way, y + up * h, z + way * 0.007]);
  if (!level) addPad(mesh, { at: [0, y, z], size: [w * 2 + 0.024, h * 2 + 0.024, 0.012], round: 0.005, face: trim, few: true });
  mesh.grid(
    [row(-1), row(1)],
    () => plate,
    true,
    false,
    (i, j) => [hired ? VEHICLE_PLATE.hired : VEHICLE_PLATE.own, j, i],
  );
}

/** The lit sign that tells a line and where it goes, bent with the glass before it: `high` over the road, `wide` from its middle to its end
 * and `tall`, metres. */
export const lineSign = definePart(
  'lineSign',
  { high: [2.7, 0.3, 6, 'm'], wide: [0.8, 0.1, 2, 'm'], tall: [0.25, 0.05, 1, 'm'] },
  ({ mesh, level }, { fits, high: y, wide: w, tall: h }) => {
    if (level) return {};
    onSkin(mesh, fits, ({ body, front }) => {
      const n = 8,
        rows = [-1, 1].map(up =>
          Array.from({ length: n + 1 }, (_, i) => {
            const x = ((i / n) * 2 - 1) * w,
              p = body.find('front', q => [q.x - Math.abs(x), q.y - y - (up * h) / 2]);
            return [x, p.y, front - p.s + 0.006];
          }),
        );
      mesh.grid(
        rows,
        () => sign,
        true,
        false,
        (i, j) => [VEHICLE_SIGN.line, j / n, i],
      );
    });
    return {};
  },
);

/** What burns behind the glass of the lamps that are drawn on the skin (`beams`, `strips`, `tails`, `brakes`, `turns`, `reverses`). */
export const lampInsides = definePart('lampInsides', {}, ({ mesh, level }, { fits }) => {
  if (!level)
    onSkin(mesh, fits, ({ body, lay, form, drawn }) => drawn.beams && addLamps(mesh, { shell: body, length: form.length, lay, drawn }));
  return {};
});

/**
 * Handles, wipers, rails, an aerial and what a kind carries on its roof.
 *
 * `handles` are `[metres behind the front, over the road, 1 for an upright one]`, painted unless `plainHandles`; `rails`, `fin`, `highBrake`
 * and `roofSign` stand on a cabin; `pipes` are `[across, up, thick]` at the rear.
 */
export const trimmings = definePart(
  'trimmings',
  { handles: [[]], plainHandles: [false], rails: [null], fin: [null], highBrake: [null], roofSign: [null], pipes: [[]] },
  ({ mesh, level }, told) => {
    if (level < 2)
      onSkin(mesh, told.fits, skin => {
        layHandles(mesh, skin, told, level);
        if (skin.cabin) layOnCabin(mesh, skin, told, level);
        for (const [x, y, thick] of told.pipes)
          for (const half of [1, -1]) {
            // cut off where the bumper is
            const end = skin.front - skin.body.find('rear', q => [q.x - x, q.y - y]).s;
            addBar(mesh, [x * half, y, end + 0.16], [x * half, y, end - 0.006], { thick, face: bright, round: level ? 6 : 12 });
          }
      });
    return {};
  },
);

function layHandles(mesh, { body, lay }, { handles, plainHandles }, level) {
  for (const [s, y, across] of handles)
    for (const half of [1, -1]) {
      const spot = body.find('side', q => [q.s - s, q.y - y]),
        [x, , z] = lay(spot, half, -0.019);
      addPad(mesh, {
        at: [x, y, z],
        size: across ? [0.02, 0.18, 0.026] : [0.018, 0.024, 0.21],
        round: across ? [0.009, 0.03, 0.012] : [0.009, 0.011, 0.04],
        face: plainHandles ? trim : paint,
        few: level > 0,
      });
      if (level) continue;
      for (const end of [-0.08, 0.08]) {
        const [fx, , fz] = lay(spot, half, -0.004);
        addPad(mesh, {
          at: across ? [fx, y + end * 0.85, fz] : [fx, y, fz + end],
          size: [0.03, 0.018, 0.022],
          round: 0.007,
          face: trim,
          few: true,
        });
      }
      if (!across) {
        // the hollow for the fingers
        const [hx, , hz] = lay(spot, half, -0.0015),
          n = 14,
          ring = share =>
            Array.from({ length: n + 1 }, (_, i) => [
              hx - (1 - share) * 0.001 * half,
              y - 0.006 + Math.sin((i / n) * Math.PI * 2) * 0.021 * share,
              hz + Math.cos((i / n) * Math.PI * 2) * 0.062 * share,
            ]);
        mesh.grid([ring(1), ring(0)], () => trim, half < 0, true);
      }
    }
}

// The wipers on the windscreen.
function layWipers(mesh, { cabin, front }) {
  const on = (x, up, lift) => {
    const p = cabin.point(Math.abs(x), up * 2 - 1, -1),
      n = cabin.normal(p),
      half = x < 0 ? -1 : 1;
    return [(p.x + n[0] * lift) * half, p.y + n[1] * lift, front - p.s + n[2] * lift];
  };
  for (const [from, to, foot] of [
    [0.83, 0.02, 0.62],
    [-0.06, -0.8, -0.28],
  ]) {
    const n = 7;
    addTube(
      mesh,
      Array.from({ length: n + 1 }, (_, i) => on(from + ((to - from) * i) / n, 0.105 + 0.035 * (i / n), 0.012)),
      { thick: 0.007, face: trim, round: 4 },
    );
    addTube(mesh, [on(foot, 0.02, 0.015), on(foot * 0.8 + to * 0.2, 0.07, 0.028), on((from + to) / 2, 0.122, 0.022)], {
      thick: 0.009,
      face: trim,
      round: 4,
    });
  }
}

function layOnCabin(mesh, skin, { rails, fin, highBrake, roofSign }, level) {
  const { cabin, front } = skin;
  if (!level) layWipers(mesh, skin);
  if (rails) {
    const [a, b] = rails;
    for (const half of [1, -1]) {
      const n = level ? 5 : 12,
        line = Array.from({ length: n + 1 }, (_, i) => {
          const back = a + ((b - a) * i) / n,
            p = cabin.point(0.86, 1, back),
            lift = i === 0 || i === n ? 0 : 0.032;
          return [p.x * half, p.y + lift, front - p.s];
        });
      addTube(mesh, line, { thick: 0.013, face: rails[2] ? bright : trim, round: level ? 4 : 6 });
    }
  }
  if (fin) {
    const p = cabin.point(0, 1, fin);
    addPad(mesh, {
      at: [0, p.y + 0.014, front - p.s],
      size: [0.036, 0.05, 0.13],
      round: [0.017, 0.022, 0.05],
      tilt: -0.35,
      taper: 0.5,
      face: paint,
      few: true,
    });
  }
  if (highBrake && !level) {
    // the third brake lamp, over the rear window
    const [y, wide] = highBrake,
      p = cabin.find('rear', q => [q.x, q.y - y]);
    addPad(mesh, { at: [0, y, front - p.s - 0.002], size: [wide, 0.016, 0.02], round: 0.006, face: brake, few: true });
  }
  if (roofSign) {
    const p = cabin.point(0, 1, roofSign);
    addPad(mesh, { at: [0, p.y + 0.012, front - p.s], size: [0.5, 0.03, 0.16], round: 0.012, face: trim, few: true });
    addPad(mesh, { at: [0, p.y + 0.085, front - p.s], size: [0.46, 0.125, 0.13], round: 0.03, taper: 0.12, face: sign, few: level > 0 });
    for (const way of [1, -1])
      mesh.grid(
        [-1, 1].map(up => [-1, 1].map(across => [across * way * 0.17, p.y + 0.085 + up * 0.036, front - p.s + way * 0.0675])),
        () => sign,
        true,
        false,
        (i, j) => [VEHICLE_SIGN.taxi, j, i],
      );
  }
}
