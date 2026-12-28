/**
 * Stocks and a pillory: two posts with a board of two halves between them, closed round a neck and two wrists, or round ankles.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { stocks } from 'roamwright/geometry/props/stocks-part.js';
 *
 * stocks(new GeometryBuilder(), { up: 1.45 }); // a pillory one stands in
 * stocks(new GeometryBuilder(), { up: 0.4, holes: [[-0.5, 0.12], [-0.2, 0.12], [0.2, 0.12], [0.5, 0.12]] }); // four ankles
 * ```
 *
 * @level part
 * @need stocks or a pillory on a square, in a court or before a gaol
 * @module
 */
import { ExtrudeGeometry, Shape } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { WOODEN } from './plank-top.js';
import { joinersBench, standAt, within } from './craft.js';

/** Its foot at the joint, its boards across. Joints: `holes`, the middle of each, open to the front; `top`. */
export const stocks = definePart(
  'stocks',
  {
    wide: [1.9, 0.3, 12, 'm'], // from post to post
    up: [0.75, 0.05, 3, 'm'], // to the middle of its holes
    high: [0.3, 0.08, 1.2, 'm'], // both its boards together
    thick: [0.07, 0.01, 0.4, 'm'],
    post: [0.14, 0.03, 0.6, 'm'],
    over: [0.12, 0, 1, 'm'], // how far the posts stand above the boards
    holes: [[[-0.45, 0.1], [0, 0.16], [0.45, 0.1]]], // `[aside, metres across]` each
    sill: [0.4, 0, 3, 'm'], // how deep the beam it stands on is; 0 for posts let into the ground
    open: [0, 0, 1.4, 'rad'], // how far its upper board is raised, on a hinge at its left end
    ...WOODEN,
  }, // prettier-ignore
  (into, own) => {
    const { wide, up, high, thick, post, over, holes, sill, open, detail } = own,
      chance = mulberry32(own.seed + 5),
      half = (wide - post) / 2,
      cut = [...holes].sort(([a], [b]) => a - b),
      board = way => {
        const shape = new Shape().moveTo(-half, (way * high) / 2).lineTo(-half, way * 0.003);
        for (const [x, across] of cut)
          shape.lineTo(x - across / 2, way * 0.003).absarc(x, way * 0.003, across / 2, Math.PI, way > 0 ? 0 : TAU_BACK, way > 0);
        return shape
          .lineTo(half, way * 0.003)
          .lineTo(half, (way * high) / 2)
          .closePath();
      };
    within(into, 'wood', own, builder => {
      const bench = joinersBench(builder, own, own.wood);
      if (sill) bench.board([-wide / 2 - post, post / 2, 0], [wide / 2 + post, post / 2, 0], sill, post, { tone: 0.88 });
      for (const side of [-1, 1])
        bench.board([(side * wide) / 2, sill ? post : -0.4, 0], [(side * wide) / 2, up + high / 2 + over, 0], post, post);
      for (const way of [-1, 1]) {
        const geometry = new ExtrudeGeometry(board(way), { depth: thick, bevelEnabled: false, curveSegments: detail ? 5 : 10 }),
          tone = 0.92 + 0.16 * chance();
        geometry.translate(half, way > 0 ? -high / 2 : 0, -thick / 2);
        const place = way > 0 ? TRS(-half, up + high / 2, 0, 1, 1, 1, 0, 0, open) : TRS(-half, up, 0);
        builder.add(
          geometry,
          C(own.wood).map(value => value * tone),
          place,
        );
        geometry.dispose();
      }
    });
    return {
      holes: cut.map(([x, across]) => standAt(own, [x, up, 0], across, across)),
      top: standAt(own, [0, up + high / 2 + over, 0], wide, post),
    };
  },
);

const TAU_BACK = 2 * Math.PI;
