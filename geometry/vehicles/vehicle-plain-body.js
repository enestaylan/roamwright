/**
 * A body for a vehicle of one's own that takes a handful of measures and no drawing: `plainBody`, a van, a carrier's cab, a shuttle or a bus,
 * with a windscreen, a row of windows, doors, lamps and a grille where its measures put them. The skin is that of `bodywork`
 * (`vehicle-bodywork.js`), so mirrors, plates, lamps and seats stand on it as on any other. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const shuttle = plainBody(into, { long: 5.2, wide: 1.9, high: 2.3, windows: 4, doors: 1, axles: [0.9, 4.2] });
 * ```
 *
 * @level part
 * @need the body of a van, a cab, a shuttle or a bus of my own from a few measures
 * @module
 */

import { definePart } from '../builder/assemble.js';
import { bodywork } from './vehicle-bodywork.js';
import { lampInsides, mirrors, plates, trimmings } from './vehicle-fittings.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';

const POST = 0.09, // metres between two windows,
  BAND = 0.06; // and of black round them

// How far the nose lies back at a height over its foot, metres: upright to the windows, and from there leaning to the roof.
const leansBack = ({ low, high, sill, nose }, y) => 0.05 + (Math.max(0, y - sill) / (high - sill)) * nose;

// Panes in a row along a side, `[metres behind the front, height]`; the foremost leans with the nose.
function panesAlong(told, count, grown) {
  const { long, sill, high, nose } = told,
    top = high - 0.17 - Math.min(0.12, (high - sill) * 0.12),
    foot = sill + 0.02,
    from = nose * 0.55 + 0.22,
    each = (long - from - 0.16) / count,
    back = y => leansBack(told, y) - leansBack(told, (top + foot) / 2);
  return Array.from({ length: count }, (_, i) => {
    const [a, b] = [from + i * each, from + (i + 1) * each - POST],
      lean = i ? () => 0 : back;
    return [
      [Math.max(0.1, a + lean(foot) - grown), foot - grown],
      [Math.max(0.1, a + lean(top) - grown), top + grown],
      [b + grown, top + grown],
      [b + grown, foot - grown],
    ];
  });
}

// What is cut into it.
function drawingOf(told) {
  const { wide, low, high, sill, windows, doors, screen, rearWindow, loads, lamps, axles } = told,
    half = wide / 2,
    top = high - 0.2,
    side = windows ? panesAlong(told, windows, 0) : [],
    pane = (w, from, to) => [
      [0, to],
      [w * 0.95, to],
      [w, from],
      [0, from],
    ],
    lampAt = low + Math.max(0.16, (sill - low) * 0.42),
    shell = { windows: side, bands: windows ? panesAlong(told, windows, BAND) : [], skirt: 0.06 };
  if (screen) {
    shell.screen = pane(half * 0.82, sill + 0.03, top);
    shell.screenBand = pane(half * 0.82 + BAND, sill + 0.03 - BAND, top + BAND);
  }
  if (rearWindow) shell.rearPane = pane(half * 0.7, sill + 0.05, top);
  if (doors && side.length) {
    // a door under each of the foremost windows, clear of the wheels
    shell.seams = side.slice(0, doors).map(([, a, b]) => {
      const behind = Math.max(a[0], ...axles.filter(axle => axle < b[0] - 0.4).map(axle => axle + told.radius + 0.1));
      return [
        [behind, low + 0.1],
        [a[0], a[1] + 0.08],
        [b[0] + 0.05, b[1] + 0.08],
        [b[0] + 0.05, low + 0.1],
      ];
    });
    shell.handles = shell.seams.map(points => [points[2][0] - 0.16, sill - 0.12]);
  }
  if (lamps) {
    shell.headlamp = [
      [half * 0.56, lampAt - 0.08],
      [half * 0.92, lampAt - 0.08],
      [half * 0.98, lampAt + 0.08],
      [half * 0.56, lampAt + 0.07],
    ];
    shell.beams = [[half * 0.74, lampAt, 0.055]];
    shell.strips = [
      [
        [half * 0.6, lampAt - 0.055],
        [half * 0.9, lampAt - 0.055],
      ],
    ];
    shell.taillamp = [
      [half * 0.72, lampAt - 0.1],
      [half * 0.72, lampAt + 0.14],
      [half * 0.98, lampAt + 0.14],
      [half * 0.98, lampAt - 0.1],
    ];
    shell.tails = [
      [
        [half * 0.78, lampAt - 0.04],
        [half * 0.92, lampAt - 0.04],
      ],
    ];
    shell.brakes = [
      [
        [half * 0.78, lampAt + 0.08],
        [half * 0.92, lampAt + 0.08],
      ],
    ];
    shell.grilles = [pane(half * 0.44, lampAt - 0.05, lampAt + 0.05)];
    shell.plate = { front: low + 0.14, rear: lampAt - 0.05 };
  }
  if (loads) {
    const [out, foot, head] = [half - 0.1, low + 0.12, high - 0.14];
    shell.middleSeam = foot;
    shell.rearSeams = [pane(out, foot, head)];
  }
  return shell;
}

/**
 * A body from a few measures. `low` and `high` are the heights of its floor and its roof over the road, `sill` that of the feet of its
 * windows, and `nose` how far its windscreen leans back. `windows` is how many it has along each side, `doors` how many of them have a door
 * under them; `loads` gives it two doors at the rear instead of a window. `axles` are metres behind its front: none, if it stands on a
 * chassis. `lamps` are those of its front and rear with its two plates, `mirrors` a pair by the windscreen. `soft` is how round its edges are, 0 a crate and 1 a pebble.
 *
 * Its joints are those of `bodywork`: `wheels`, `skin`, `inside`, `roof`, `front` and `back`.
 */
export const plainBody = definePart(
  'plainBody',
  {
    long: [3.6, 0.8, 30, 'm'],
    wide: [1.7, 0.5, 4, 'm'],
    low: [0.28, 0.08, 3, 'm'],
    high: [1.8, 0.6, 6, 'm'],
    sill: [null, 0.3, 5, 'm'],
    nose: [0.5, 0, 6, 'm'],
    soft: [0.5, 0, 1],
    windows: [2, 0, 30],
    doors: [1, 0, 30],
    screen: [true],
    rearWindow: [null],
    loads: [false],
    lamps: [true],
    mirrors: [true],
    axles: [[]],
    radius: [0.31, 0.05, 2, 'm'],
    track: [null, 0.2, 6, 'm'],
    hidden: [false],
    twin: [false],
  },
  (into, told) => {
    const { long, wide, low, high, nose, soft, axles, radius, at, track, hidden, twin, lamps } = told,
      sill = told.sill ?? low + (high - low) * 0.46,
      own = { ...told, sill, rearWindow: told.rearWindow ?? !told.loads },
      share = (sill - low) / (high - low),
      edge = 0.03 + soft * 0.12,
      form = {
        length: long,
        width: wide,
        foot: [
          [0, low + 0.03],
          [Math.min(0.3, long * 0.2), low],
          [long, low + 0.02],
        ],
        deck: [[0, high - edge * 0.4]],
        crown: [[0, edge * 0.4]],
        plan: [
          [0, 1 - soft * 0.07],
          [Math.min(1, long * 0.3), 1],
          [long, 1 - soft * 0.02],
        ],
        front: {
          face: [
            [0, 0.05],
            [Math.min(0.12, share * 0.4), 0.01],
            [share, 0.05],
            [1, nose + 0.05],
          ],
          bow: Math.min(wide * 0.16, long * 0.12) * soft,
          power: 2.8,
        },
        rear: {
          face: [
            [0, 0.03],
            [0.2, 0],
            [1, 0.05],
          ],
          bow: 0.08 * soft,
          power: 3.2,
        },
        tuck: 0.05 * soft,
        lean: 0.12 * soft,
        waist: share * 0.8,
        round: [edge, edge, edge],
        axles,
        radius,
      };
    const drawn = drawingOf(own),
      joints = bodywork(into, { form, drawn, at, track, hidden, twin }),
      fits = joints.skin;
    if (lamps) {
      lampInsides(into, { fits });
      plates(into, { ...drawn.plate, fits });
    }
    if (drawn.handles) trimmings(into, { handles: drawn.handles, plainHandles: true, fits });
    if (told.mirrors)
      mirrors(into, { foot: [nose * 0.5 + 0.16, sill, wide / 2 - 0.05], size: [0.15, 0.22, 0.1], cap: VEHICLE_FACE.trim, fits });
    return joints;
  },
);
