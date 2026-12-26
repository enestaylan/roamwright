/**
 * An anchor that is let down and hove up again on its cable, with knots on it to climb by if they are wanted: from a ship, an airship, a crane.
 * The cable runs straight down from where it leaves her side.
 *
 * ```js
 * import { Group, MeshLambertMaterial } from 'three';
 * import { createAnchorCable } from 'roamwright/rendering/ships/anchor-cable.js';
 *
 * const ship = new Group(), wood = new MeshLambertMaterial({ vertexColors: true });
 * const cable = createAnchorCable({ from: [-4.4, 3.1, 4.6], size: 1.8, knots: [12, 19], material: wood, parent: ship });
 * cable.pay(24); // so many metres of it are out
 * ```
 *
 * @level part
 * @need an anchor, a grapnel or a load let down on a rope while one looks
 * @module
 */
import { Group, Matrix4 } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { hangingRope, ropeTurns } from '../../geometry/props/rope-parts.js';
import { anchor } from '../../geometry/ships/ship-fittings.js';

/**
 * @param {object} told
 * @param {number[]} told.from `[x, y, z]` metres in the parent's frame, where the cable leaves her side.
 * @param {number} [told.size=1.2] How long the anchor is, metres.
 * @param {number} [told.thick=0.078] The cable's breadth, metres.
 * @param {number[]} [told.knots=[]] How far over the anchor's ring each is tied, metres.
 * @param {number} [told.lead=0.36] A knot nearer to the side than this is not seen: it is in the lead yet.
 * @param {number} [told.cord=0x806843]
 * @param {import('three').Material} told.material The world's own, which shows a geometry's colours.
 * @param {import('three').Object3D | null} [told.parent=null]
 * @returns {{ group: Group, pay: (metres: number) => void, dispose: () => void }} `pay` says how much cable is out.
 */
export function createAnchorCable({ from, size = 1.2, thick = 0.078, knots = [], lead = 0.36, cord = 0x806843, material, parent = null }) {
  const group = new Group(),
    drawn = (name, write) => {
      const into = new GeometryBuilder();
      write(into);
      const mesh = into.mesh(material, group);
      mesh.name = name;
      return mesh;
    },
    turns = { wide: thick * 0.9, turns: 6, thick: thick * 0.45, cord },
    hung = drawn('The anchor', into => {
      anchor(into, { size });
      ropeTurns(into, turns);
    }),
    cable = drawn('Its cable', into => hangingRope(into, { long: 1, thick, stray: 0, loose: 0, cord })),
    tied = knots.map(up => {
      const knot = drawn(`The knot at ${up} m`, into =>
        ropeTurns(into, { at: new Matrix4().makeTranslation(0, up, 0), wide: thick * 0.9, turns: 3.5, thick, knotted: 1, cord }),
      );
      return { up, knot };
    });
  group.name = 'An anchor on its cable';
  group.position.set(...from);
  parent?.add(group);
  return {
    group,
    pay(out) {
      hung.position.y = -out;
      cable.scale.y = Math.max(out, 1e-3);
      for (const { up, knot } of tied) {
        knot.position.y = -out;
        knot.visible = up < out - lead;
      }
    },
    dispose() {
      for (const mesh of [hung, cable, ...tied.map(({ knot }) => knot)]) mesh.geometry.dispose();
      group.removeFromParent();
    },
  };
}
