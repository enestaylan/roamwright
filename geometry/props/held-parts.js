/**
 * Parts of what is held that is neither haft nor blade: a pipe's bowl, a tankard, a tray, a book, tongs, a throwing star's points, a
 * grapnel and its line. In the frame of the hand, as tool-parts.js says.
 *
 * ```js
 * const into = new GeometryBuilder();
 * tankard(into, { pewter: 0x9a8a6a });
 * ```
 *
 * @level part
 * @need something to hold that is neither a tool nor a weapon
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { TRS, plainUnitShapes, stick } from '../builder/primitives.js';
import { rod } from '../shapes/rod.js';
import { paint } from '../builder/stuff.js';

const SHAPES = plainUnitShapes(),
  UPSIDE = Math.PI,
  QUARTER = Math.PI / 2,
  IRON = 0x454540,
  EDGE = 0x8b8982;

/** A pipe's bowl at the end of its stem, a coal in it. It stands at the foot of the stem. */
export const pipeBowl = definePart('pipeBowl', { wood: [0x675138], coal: [0x8a2a12] }, (into, own) => {
  inFrame(into, own, () => {
    into.add(SHAPES.cyl6, paint(into, own.wood), TRS(0, 0.004, 0, 0.032, 0.05, 0.032, 0, UPSIDE));
    into.add(SHAPES.cyl6, paint(into, own.coal), TRS(0, -0.047, 0, 0.022, 0.002, 0.022, 0, UPSIDE));
  });
  return {};
});

/** A tankard: the hand goes through the handle, the bowl stands in front of the knuckles. */
export const tankard = definePart('tankard', { grip: [0.022, 0.005, 0.1, 'm'], pewter: [0x7a6a52], drink: [0x2a1808] }, (into, own) => {
  const half = own.grip / 2,
    pewter = paint(into, own.pewter),
    middle = -(half + 0.024 + 0.05);
  rod(into, own, [
    [-0.064, 0.004, 0.004, pewter],
    [-0.058, half, half, pewter],
    [0.058, half, half, pewter],
    [0.064, 0.004, 0.004, pewter],
  ]);
  inFrame(into, own, () => {
    for (const z of [-0.052, 0.052]) into.add(SHAPES.box, pewter, TRS(middle / 2, -0.008, z, -middle, 0.016, 0.014));
    into.add(SHAPES.cyl, pewter, TRS(middle, 0, -0.068, 0.1, 0.14, 0.1, 0, QUARTER));
    into.add(SHAPES.cyl, dim(pewter, 1.25), TRS(middle, 0, 0.066, 0.106, 0.008, 0.106, 0, QUARTER));
    into.add(SHAPES.cyl, paint(into, own.drink), TRS(middle, 0, 0.0745, 0.086, 0.001, 0.086, 0, QUARTER));
  });
  return { rim: jointAt(own, 0.074, 0.106, 0.106, new Matrix4().makeTranslation(middle, 0, 0)) };
});

/** A round tray on the open palm, `cups` upon it: `[across, along, wide, high]`. x is up, out of the palm. */
export const cupTray = definePart(
  'cupTray',
  {
    wide: [0.4, 0.1, 1, 'm'],
    tin: [0x8a8478],
    pewter: [0x7a6a52],
    clay: [0x6a4a30],
    drink: [0x2a1808],
    cups: [
      [
        [0.09, 0.07, 0.085, 0.11],
        [-0.07, 0.09, 0.085, 0.11],
        [-0.04, -0.09, 0.085, 0.11],
        [0.08, -0.07, 0.1, 0.17],
      ],
    ],
  },
  (into, own) => {
    const { wide, cups } = own,
      tin = paint(into, own.tin),
      lying = (color, x, y, z, across, high) => into.add(SHAPES.cyl, color, TRS(x, y, z, across, high, across, 0, 0, -QUARTER));
    inFrame(into, own, () => {
      into.add(SHAPES.cyl16, tin, TRS(0, 0, 0, wide, 0.012, wide, 0, 0, -QUARTER));
      into.add(SHAPES.cyl16, dim(tin, 0.8), TRS(0.012, 0, 0, wide * 0.9, 0.002, wide * 0.9, 0, 0, -QUARTER));
      for (const [y, z, across, high] of cups) {
        lying(paint(into, high > 0.12 ? own.clay : own.pewter), 0.013, y, z, across, high);
        lying(paint(into, own.drink), 0.013 + high, y, z, across * 0.82, 0.001);
      }
    });
    return {};
  },
);

/** A closed book on the open palm: boards, a spine and the block of pages between them. */
export const closedBook = definePart(
  'closedBook',
  { high: [0.24, 0.05, 1, 'm'], wide: [0.18, 0.05, 1, 'm'], thick: [0.048, 0.01, 0.2, 'm'], cover: [0x6a2a24], pages: [0xcfc4a4] },
  (into, own) => {
    const { high, wide, thick } = own,
      cover = paint(into, own.cover);
    inFrame(into, own, () => {
      into.add(SHAPES.box, cover, TRS(0.004, -wide / 2, 0, 0.006, wide, high));
      into.add(SHAPES.box, cover, TRS(thick - 0.002, -wide / 2, 0, 0.006, wide, high));
      into.add(SHAPES.box, cover, TRS(thick / 2 + 0.001, -wide / 2, 0.003 - high / 2, thick, wide, 0.007));
      into.add(SHAPES.box, paint(into, own.pages), TRS(thick / 2 + 0.001, 0.006 - wide / 2, 0, thick - 0.011, wide - 0.012, high - 0.014));
    });
    return {};
  },
);

// A line of rods from point to point.
const along = (into, thick, color, points) => {
  for (let i = 1; i < points.length; i++) stick(into, points[i - 1], points[i], thick, color);
};

/** A smith's tongs, hanging (-y) from the hand, their jaws at the end. */
export const smithsTongs = definePart('smithsTongs', { iron: [IRON], edge: [EDGE] }, (into, own) => {
  const iron = paint(into, own.iron),
    edge = paint(into, own.edge);
  inFrame(into, own, () => {
    into.add(SHAPES.sph, edge, TRS(0, -0.19, 0, 0.025, 0.025, 0.025));
    for (const side of [-1, 1]) {
      stick(into, [side * 0.022, 0.07, 0], [side * 0.017, -0.1, 0], 0.016, iron);
      stick(into, [side * 0.017, -0.1, 0], [-side * 0.014, -0.235, 0], 0.018, iron);
      stick(into, [-side * 0.014, -0.235, 0], [-side * 0.029, -0.295, 0], 0.02, iron);
      stick(into, [-side * 0.029, -0.295, 0], [-side * 0.015, -0.317, 0], 0.018, edge);
    }
  });
  return {};
});

/** A throwing star, flat in x and z, of so many `points`. */
export const starPoints = definePart(
  'starPoints',
  { points: [5, 3, 12], wide: [0.114, 0.04, 0.4, 'm'], iron: [IRON], edge: [EDGE] },
  (into, own) => {
    const { points, wide } = own,
      long = wide / 2,
      iron = paint(into, own.iron);
    for (let i = 0; i < points; i++) {
      const turned = new Matrix4().makeRotationY((i * TAU) / points);
      rod(
        into,
        { ...own, at: own.at ? turned.premultiply(own.at) : turned },
        [
          [0, 0.004, 0.025, iron],
          [long * 0.4386, 0.004, 0.016, iron],
          [long, 0.001, 0.001, paint(into, own.edge)],
        ],
        4,
      );
    }
    return {};
  },
);

/** A line coiled in the hand: `turns` of it, its end hanging. Joints: `end`, whose way out is up the line. */
export const coiledLine = definePart('coiledLine', { turns: [4, 1, 12], cord: [0x685942] }, (into, own) => {
  const { turns, cord } = own,
    color = paint(into, cord),
    end = [0.039, -0.17, 0.027];
  inFrame(into, own, () => {
    for (let turn = 0; turn < turns; turn++) {
      const round = 0.075 + turn * 0.006;
      along(
        into,
        0.012,
        color,
        Array.from({ length: 17 }, (_, i) => [
          round * Math.sin((i / 16) * TAU),
          -round * (1 - Math.cos((i / 16) * TAU)),
          turn * 0.008 + i * 0.0005,
        ]),
      );
    }
    stick(into, [0, 0, 0], end, 0.012, color);
  });
  return { end: jointAt(own, 0, 0.012, 0.012, new Matrix4().makeTranslation(...end)) };
});

/** A grapnel hanging (-y) from its line, of so many `hooks`. */
export const grapnelHooks = definePart('grapnelHooks', { hooks: [3, 2, 6], iron: [IRON], edge: [EDGE] }, (into, own) => {
  const { hooks } = own,
    iron = paint(into, own.iron);
  inFrame(into, own, () => {
    stick(into, [0, 0, 0], [0, -0.1, 0], 0.016, iron);
    for (let i = 0; i < hooks; i++) {
      const [x, z] = [Math.cos((i / hooks) * TAU), Math.sin((i / hooks) * TAU)],
        elbow = [x * 0.04, -0.08, z * 0.04];
      stick(into, [0, -0.1, 0], elbow, 0.014, iron);
      stick(into, elbow, [x * 0.052, -0.048, z * 0.052], 0.008, paint(into, own.edge));
    }
  });
  return {};
});
