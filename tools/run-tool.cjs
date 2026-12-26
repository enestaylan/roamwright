// Runs a ready tool by its name (tool-table.cjs) on the page of a world: with the words it is given, what this world says otherwise,
// and the defaults of the tool, in that order.
//
//   npx roamwright tool                      # the names, and what each is for
//   npx roamwright tool shot --help          # its words
//   npx roamwright tool shot harbour place/harbour
//
// A world needs to write nothing for it. One that wants other values, a driver of its own (another address, another name in the
// environment) or tools of its own under names says so in one file, named in its roamwright.yaml (`tools: tools/tool.cjs`):
//
//   const { runTool } = require('roamwright/tools/run-tool.cjs');
//   const world = {
//     driver: () => require('./driver.cjs'),                         // a createPageDriver of page-driver.cjs
//     values: { 'set-cost': { defaultAddress: 'place/harbour' } },   // by tool: the options that are otherwise here, or `driver => options`
//   };
//   module.exports = world;
//   if (require.main === module) runTool(world);                     // so that `node tools/tool.cjs shot ...` is the same, as remote-runner.sh wants
'use strict';
const path = require('path');
const { TOOLS } = require('./tool-table.cjs');

/**
 * @typedef {object} WorldTools What a world says of its tools. All of it may be left out.
 * @property {() => object} [driver] Makes the page driver; without it one for the address `npx roamwright serve` gives.
 * @property {Record<string, object | ((driver: object) => object)>} [values] By a tool's name, the options that are otherwise here.
 */

/** The page a world serves itself (`npx roamwright serve`), for one that says nothing of a driver. */
const DEFAULT_BASE = 'http://localhost:8000/';

const named = name => (name ?? '').replace(/\.cjs$/, '');

/** The names of the tools with what each is for, a line each. */
function listTools() {
  const wide = Math.max(...Object.keys(TOOLS).map(name => name.length));
  return Object.entries(TOOLS).map(([name, { about }]) => `${name.padEnd(wide)}  ${about}`);
}

/** The line of the table for a name, or an error that says which names there are. */
function toolLine(name) {
  const line = Object.hasOwn(TOOLS, named(name)) && TOOLS[named(name)];
  if (line) return line;
  const near = Object.keys(TOOLS).filter(known => name && (known.includes(named(name)) || named(name).includes(known)));
  throw new Error(`there is no tool ${name}: ${near.length ? `is it ${near.join(' or ')}?` : 'without a name all are listed'}`);
}

/**
 * The options of a tool: the words over the world's values over the tool's own.
 *
 * @param {ToolLine} line
 * @param {string[]} words
 * @param {object} driver
 * @param {object | ((driver: object) => object)} [values] The world's, of this tool.
 * @returns {Promise<object>}
 */
async function toolOptions(line, words, driver, values = {}) {
  const given = { ...line.given, ...(typeof values === 'function' ? values(driver) : values) },
    env = name => process.env[`${driver?.env}_${name}`] || undefined,
    told = line.take ? await line.take(words, { driver, env, given }) : { argv: words };
  if (Array.isArray(told)) return told;
  return { ...given, ...Object.fromEntries(Object.entries(told).filter(([, value]) => value !== undefined)) };
}

/**
 * Runs the tool a command line names.
 *
 * @param {WorldTools} [world]
 * @param {string[]} [argv]
 * @returns {Promise<number>} The status to end with.
 */
async function runNamed({ driver: made, values = {} } = {}, words = process.argv.slice(2)) {
  const argv = words.filter(word => word !== '--as-phone'), // the driver's own word (as-phone.cjs)
    [name] = argv;
  if (!name || name === '--help') {
    console.log(`${listTools().join('\n')}\n\n<name> --help tells the words of one.`);
    return 0;
  }
  const line = toolLine(name);
  if (argv[1] === '--help') {
    console.log(`${named(name)} ${line.use}\n${line.about}`);
    return 0;
  }
  const file = require(path.join(__dirname, line.from)),
    driver = line.kind === 'files' ? null : (made ?? defaultDriver)();
  if (line.long) driver.longRun(line.long);
  const options = await toolOptions(line, argv.slice(1), driver, values[named(name)]),
    result = await (driver ? file[line.run](driver, options) : file[line.run](options));
  line.tell?.(result);
  return process.exitCode || (line.passed && !line.passed(result) ? 1 : 0);
}

// what a world installs for itself lies in its own folder
const defaultDriver = () =>
  require('./page-driver.cjs').createPageDriver({ base: DEFAULT_BASE, playwright: [path.join(process.cwd(), 'node_modules/playwright')] });

/** Runs what the command line names, says in a line what failed, and ends: a page that is still open keeps no command waiting. */
async function runTool(world, argv) {
  const status = await runNamed(world, argv).catch(error => {
    console.error('FAILED', (error.message ?? String(error)).slice(0, 600));
    return 1;
  });
  process.stdout.write('', () => process.exit(status));
}

/**
 * What a runner asks before it runs a tool: `look`, `counts`, `measure` or `files`, and ` second` when it sets a second build beside the first. For a
 * name the table does not hold, nothing.
 */
function toolKind(name) {
  const line = TOOLS[named(name)];
  return line ? line.kind + (line.second ? ' second' : '') : '';
}

module.exports = { listTools, runNamed, runTool, toolKind, toolLine, toolOptions };
if (require.main === module) {
  if (process.argv[2] === '--kind') console.log(toolKind(process.argv[3]));
  else runTool();
}
