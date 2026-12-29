// The catalogue of components: what it reads out of a module's comments, what it refuses, and the pages it writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cataloguePages, kindsOf, readComponent, silentExports, withImports } from './catalogue.mjs';

const MODULE = `/**
 * A wheel with its {@link geometry/hub!createHub | hub}, turned by its axle.
 *
 * It has spokes.
 *
 * \`\`\`js
 * const wheel = createWheel({ spokes: 8, rim: ROUND, at: new THREE.Vector3(), chance: mulberry32(7) });
 * \`\`\`
 *
 * @level part
 * @need a wheel
 * @cost One draw.
 * @module
 */

/**
 * Makes one.
 * @returns {{ turn: (angle: number) => { done: boolean }, dispose: () => void }} \`turn\` rolls it on.
 */
export function createWheel() {}
/** The rim that has no corners. */
const ROUND = 1;
export { ROUND };
`;

test('a component is read from its comments: what for, what it gives back, how it ends', () => {
  const wheel = readComponent('geometry/wheel.js', MODULE);
  assert.deepEqual(wheel.wrong, []);
  assert.deepEqual([wheel.level, wheel.need, wheel.shown, wheel.cost, wheel.ends], ['part', 'a wheel', 'createWheel', 'One draw.', true]);
  assert.equal(wheel.about, 'A wheel with its `hub`, turned by its axle.');
  assert.equal(wheel.gives, '`turn` rolls it on.');
});

test('an example gets the imports it needs, each from where a page takes it', () => {
  const from = new Map([
    ['mulberry32', 'roamwright'],
    ['chance', 'roamwright/math/chance.js'],
  ]);
  assert.match(
    withImports(readComponent('geometry/wheel.js', MODULE), from),
    /^import \* as THREE from 'three';\nimport \{ mulberry32 \} from 'roamwright';\nimport \{ ROUND, createWheel \} from 'roamwright\/geometry\/wheel\.js';\n\nconst wheel/,
  );
});

test('what a component lacks is said in one line, with what to add', () => {
  const wrong = change => readComponent('geometry/wheel.js', change(MODULE)).wrong;
  assert.match(
    wrong(text => text.replace('@level part', '@level wheel'))[0],
    /@level wheel: it is one of matter, part, whole, place, world, page/,
  );
  assert.match(wrong(text => text.replace(' * @level part\n', ''))[0], /add a line "@level </);
  assert.match(readComponent('math/plain.js', '/**\n * Plain.\n * @module\n */\n').wrong[0], /^math\/plain\.js: it says no level/);
  assert.match(wrong(text => text.replace(/ \* ```js[\s\S]*?```\n/, ''))[0], /without its smallest example/);
  assert.match(wrong(text => text.replace('= createWheel(', '= makeWheel('))[0], /calls none of what it exports \(createWheel, ROUND\)/);
});

test('an export is told by the doc comment above it, by its name in that of its statement, or beside it', () => {
  const silent = body => silentExports(`/**\n * A module.\n * @module\n */\n${body}`);
  assert.deepEqual(silent('/** What it does. */\nexport const a = 1;'), []);
  assert.deepEqual(silent('export const a = 1;'), ['a'], 'the opening comment is the module’s, not the export’s');
  assert.deepEqual(silent('// What it does.\nexport const a = 1;'), ['a']);
  assert.deepEqual(silent('/** @type {number} */\nexport const a = 1;'), ['a'], 'a type alone says nothing');
  assert.deepEqual(silent('const a = 1;\nexport { a };'), ['a'], 'a name given in a list');
  assert.deepEqual(silent('/** How far cloth hangs. */\nexport const CLOTH = 1,\n  HANG = 2,\n  PUFF = 3,\n  SEAM = 4; // metres'), [
    'PUFF',
  ]);
  assert.deepEqual(silent('/** The one. */\nexport const ONE = 1,\n  /** The other. */\n  TWO = 2;'), []);
  assert.deepEqual(silent("export { a } from './a.js';"), [], 'its maker tells of it');
  assert.match(
    readComponent('math/a.js', '/**\n * A.\n * @level matter\n * @module\n */\nexport const a = 1;').wrong[0],
    /^math\/a\.js: nothing is said of a: write/,
  );
});

test('a list of kinds is a component too: its example shows the list in use', () => {
  const list = `/**
 * What a face is made of.
 *
 * \`\`\`js
 * paint(wall, STUFF.brick);
 * \`\`\`
 *
 * @level matter
 * @need brick or slate on a face
 * @module
 */
/** The stuffs there are. */
export const STUFF = Object.freeze({ brick: 1, slate: 2 });
`,
    component = readComponent('geometry/stuff.js', list);
  assert.deepEqual([component.wrong, component.shown, component.kinds], [[], 'STUFF', [['STUFF', ['brick', 'slate']]]]);
  assert.deepEqual(kindsOf("export const WAYS = Object.freeze(['walk', 'run']);", 'WAYS'), ['walk', 'run']);
  assert.equal(kindsOf('export const ROUND = 1;', 'ROUND'), null);
});

test('each level has its page, and one page lists every need', () => {
  const components = [
      readComponent('geometry/wheel.js', MODULE),
      readComponent('math/plain.js', '/**\n * Plain.\n * @level matter\n * @module\n */\n'),
    ],
    pages = cataloguePages(
      components,
      [{ name: 'cart.js', source: "import { createWheel } from 'roamwright/geometry/wheel.js';" }],
      new Map(),
    );
  assert.deepEqual(Object.keys(pages), ['README.md', 'matter.md', 'part.md', 'whole.md', 'place.md', 'world.md', 'page.md']);
  assert.match(pages['README.md'], /^- \[a wheel\]\(part\.md#a-wheel\): `createWheel`$/m);
  assert.match(pages['part.md'], /## A wheel[\s\S]*\*\*Ends:\*\* `dispose\(\)`\.[\s\S]*\[cart\.js\]\(\.\.\/\.\.\/examples\/cart\.js\)/);
});
