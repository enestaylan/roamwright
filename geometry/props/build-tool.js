/**
 * The calls that build a tool or a weapon: one of the engine's (tool-kinds.js) or a world's own, its sheath, and one that lies on a table.
 *
 * ```js
 * const into = new GeometryBuilder();
 * buildTool(into, 'hammer', { wood: 0x3f6fae, head: { size: 1.4 } });
 * const hammer = into.build();
 * ```
 *
 * @level whole
 * @need a tool or a weapon, as it is or with a part changed
 * @module
 */
import { Matrix4 } from 'three';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { assemble } from '../builder/assemble.js';
import { blade } from './tool-parts.js';
import { TOOLS } from './tool-kinds.js';

/**
 * A tool's row by its name.
 *
 * @param {string} name One of `TOOLS` or a world's own.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {import('./blade-kind.js').ToolKind} Its row.
 */
export const toolOf = (name, list) => kindOf('tool', name, { builtIn: TOOLS, list });

/**
 * Builds a tool, the middle of its grip at the origin and its working end towards +z.
 *
 * @param {object} into The builder.
 * @param {string | import('./blade-kind.js').ToolKind} tool Its name, or its row.
 * @param {object} [options] As `assemble` takes them: `at`, `bone`, `detail`, a stuff's colour, a part by its name.
 * @param {object} [more]
 * @param {Object<string, number | number[]>} [more.stuffs] The stuffs of whoever carries it (`wood`, `steel`, `leather`, `iron`, `metal`), for what the
 *   tool's row does not colour itself.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [more.list] The world's own list of kinds, where a page has more than one world.
 * @returns {Object<string, Object<string, import('../builder/assemble.js').Joint>>} The joints of each part.
 */
export function buildTool(into, tool, options, { stuffs, list } = {}) {
  const { recipe, hold } = typeof tool === 'string' ? toolOf(tool, list) : tool;
  return assemble(into, recipe, options, { ...stuffs, ...(hold?.r && { grip: 2 * hold.r }) });
}

/**
 * Builds what a tool is put into, where the tool itself would stand, and gives back how far along it the mouth and the point are.
 *
 * @param {object} into The builder.
 * @param {import('./blade-kind.js').ToolKind} tool Its row, with a `sheath`; how long and wide its blade is comes from its `recipe`.
 * @param {object} [options] `at`, `bone`, `detail` and the stuffs' colours; those its part does not take are left aside.
 * @returns {{ mouth: number, tip: number }} Metres from the middle of the grip.
 */
export function buildSheath(into, tool, options = {}) {
  const { recipe, sheath } = tool,
    { part, ...own } = sheath,
    { long = own.line ? Math.max(...own.line.map(([along]) => along)) : blade.takes.long[0], wide = blade.takes.wide[0] } = recipe.blade,
    told = Object.fromEntries(
      Object.entries({ long, wide, ...options }).filter(([key]) => key in part.takes || ['at', 'bone', 'detail'].includes(key)),
    );
  part(into, { ...told, ...own });
  return { mouth: 0.06, tip: 0.06 + long };
}

/** @returns {Matrix4} The frame of a blade that lies flat on the ground: the breadth of it, and of its guard, across. */
export const lyingFlat = () => new Matrix4().makeRotationZ(Math.PI / 2);
