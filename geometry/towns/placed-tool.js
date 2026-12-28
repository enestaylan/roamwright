/**
 * Any tool or weapon by its kind's name (a spear, a broom, an axe, one of the world's own) as a part of a larger recipe: leaning on a wall, laid on a
 * table, hung over a hearth. What is hung on the pegs of a rack is `hungTool` (geometry/props/hung-tools.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { placedTool } from 'roamwright/geometry/towns/placed-tool.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * placedTool(into, { kind: 'spear', tip: -0.1, row: 5, gap: 0.28 }); // five in a row, each leaning back
 * placedTool(into, { kind: 'knife', up: 0.8, ahead: 1, lies: true, told: { leather: 0x3a2a1c } }); // on a table
 * ```
 *
 * @level whole
 * @need a spear, an axe or a staff left standing against a wall or lying about, in a house's or a yard's own recipe
 * @module
 */
import { Matrix4 } from 'three';
import { inFrame } from '../builder/assemble.js';
import { GeometryBuilder } from '../builder/builder.js';
import { placedPart } from '../builder/placed-part.js';
import { builderOf } from '../props/craft.js';
import { buildTool } from '../props/build-tool.js';

const measured = new Map(); // of each tool by its name and what it is told: how far it reaches behind its grip, and under it when it lies
// How far a tool reaches from the middle of its grip: `[behind, under]`, metres.
function reachOf(kind, told) {
  const key = `${kind} ${JSON.stringify(told)}`;
  if (!measured.has(key)) {
    const alone = new GeometryBuilder();
    buildTool(alone, kind, { ...told, detail: 2 });
    let [behind, under] = [0, 0];
    for (let i = 0; i < alone.p.length; i += 3) {
      behind = Math.min(behind, alone.p[i + 2]);
      under = Math.min(under, alone.p[i + 1]);
    }
    alone.release();
    measured.set(key, [-behind, -under]);
  }
  return measured.get(key);
}

/**
 * The tool `kind`, told what `buildTool` takes in `told`: its butt on the joint and its working end up, or down with `down`; or, with `lies`, on its
 * side along z with its working end to the front. `size` is how large it is beside its kind, `stuff` the builder it is written into.
 */
export const placedTool = placedPart(
  'placedTool',
  { kind: ['spear'], told: [{}], size: [1, 0.05, 20], lies: [false], down: [false], stuff: ['iron'] },
  (into, own) => {
    const { kind, told, lies, down } = own,
      [behind, under] = reachOf(kind, told),
      builder = into[own.stuff] ?? builderOf(into.kit, own.stuff);
    inFrame(into, own, () => {
      // a tool's parts stand where they are told and nowhere within: the frame of the house goes before
      const at = builder.M ? builder.M.clone() : new Matrix4();
      at.multiply(new Matrix4().makeScale(own.size, own.size, own.size));
      if (!lies) at.multiply(new Matrix4().makeRotationX(down ? Math.PI / 2 : -Math.PI / 2));
      buildTool(builder, kind, {
        seed: own.seed,
        ...told,
        at: at.multiply(new Matrix4().makeTranslation(0, lies ? under : 0, down ? 0 : behind)),
      });
    });
    return {};
  },
);
