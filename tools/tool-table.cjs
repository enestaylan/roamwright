// The ready tools: every one a world can run by its name on its first day (`npx roamwright tool <name> ...`, run-tool.cjs), with what it is
// for, the words it takes and whether it looks or measures. The tools themselves are the files beside this one; a line here says how
// words become the options of one, so that no world writes a file of its own for it.
//
//   const { TOOLS } = require('roamwright/tools/tool-table.cjs');
//   console.log(TOOLS.shot.about, TOOLS.shot.use);
'use strict';

/**
 * @typedef {object} ToolLine
 * @property {string} about What it is for, in a line.
 * @property {string} use The words it takes.
 * @property {'look' | 'counts' | 'measure' | 'files'} kind `look`: it times nothing, so others may run beside it. `counts`: it counts frames for
 *   a few seconds at a time, and the others are held while it does (counting.cjs). `measure`: it wants the machine alone. `files`: it reads files
 *   and opens no page.
 * @property {string} from The file beside this one that does it.
 * @property {string} run The function of that file: `(driver, options)`, and for one of `files` `(options)`.
 * @property {boolean} [second] Whether it sets a second build (`<ENV>_BASE2`) beside the first.
 * @property {number} [long] The seconds it may take, where that is more than any tool may.
 * @property {object} [given] What the options are where neither the words nor the world say otherwise. Most defaults stand in the tool itself.
 * @property {(words: string[], world: { driver: object, env: (name: string) => string | undefined, given: object }) => object | Promise<object>} [take] The
 *   options in the words; one left out is `undefined`. Without it the tool reads the words by itself, as `argv`. `env('BASE2')` is the world's
 *   `<ENV>_BASE2`, and `given` what the world said of this tool.
 * @property {(result: any) => boolean} [passed] Whether what it gave back is a pass. Without it, ending is.
 * @property {(result: any) => void} [tell] Prints what it gave back, where the tool does not do so.
 */

/** @type {Readonly<Record<string, ToolLine>>} */
const TOOLS = Object.freeze({
  ...require('./tool-table-looks.cjs'),
  ...require('./tool-table-pages.cjs'),
  ...require('./tool-table-scenes.cjs'),
  ...require('./tool-table-measures.cjs'),
});
for (const line of Object.values(TOOLS)) line.kind ??= 'counts';

module.exports = { TOOLS };
