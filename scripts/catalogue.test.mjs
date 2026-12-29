// The catalogue of components: what it reads out of a module's comments, what it refuses, and the pages it writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cataloguePages, kindsOf, newlyOwed, publicModules, readComponent, silentExports, withImports } from './catalogue.mjs';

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
  const measure = list.replace(/export const[^\n]*/, 'export const STUFF = 2;');
  assert.equal(readComponent('geometry/stuff.js', measure).shown, 'STUFF', 'a module of measures alone');
  const several = list.replace(
    /export const[^\n]*/,
    'export const WOOD = 1,\n  STUFF = 2;\nexport const NAMES = Object.keys({ WOOD }).map(name => name);',
  );
  assert.deepEqual(readComponent('geometry/stuff.js', several).exported, ['WOOD', 'STUFF', 'NAMES'], 'each name of one statement');
  assert.equal(readComponent('geometry/stuff.js', several).shown, 'STUFF', 'a list worked out once is a measure too');
});

const inner = (path, about, takes = '') => readComponent(path, `/**\n * ${about}\n * @level matter\n * @module\n */\n${takes}`);

test('each level has its contents, each folder its examples, and one page lists every need', () => {
  const components = [readComponent('geometry/carts/wheel.js', MODULE), inner('math/plain.js', 'Plain.')],
    pages = cataloguePages(
      components,
      [{ name: 'cart.js', source: "import { createWheel } from 'roamwright/geometry/carts/wheel.js';" }],
      new Map(),
    );
  assert.deepEqual(Object.keys(pages), [
    ...['README.md', 'matter.md', 'part.md', 'whole.md', 'place.md', 'world.md', 'page.md'],
    ...['geometry-carts.md', 'math.md'],
  ]);
  assert.match(pages['README.md'], /^children:\n {2}- geometry-carts\.md\n {2}- math\.md\n---$/m);
  assert.match(pages['README.md'], /^- \[a wheel\]\(geometry-carts\.md#a-wheel\): `createWheel`$/m);
  assert.match(pages['README.md'], /^- \[geometry\/carts\]\(geometry-carts\.md\): 1 component, 0 other modules$/m);
  assert.match(
    pages['part.md'],
    /^## A wheel\n\n`createWheel` of `geometry\/carts\/wheel\.js`: \[its smallest example\]\(geometry-carts\.md#a-wheel\)\.$/m,
  );
  assert.match(
    pages['geometry-carts.md'],
    /## A wheel[\s\S]*\*\*Ends:\*\* `dispose\(\)`\.[\s\S]*\[cart\.js\]\(\.\.\/\.\.\/examples\/cart\.js\)/,
  );
});

test('every module is named once: an inner part under the one component it is made for, through others too, else for itself', () => {
  const components = [
      readComponent('geometry/carts/wheel.js', `${MODULE}import { spoke } from './spoke.js';\nimport { nail } from './nail.js';`),
      inner('geometry/carts/cart.js', 'A cart, with wheels. More of it.', "import {\n  nail,\n} from './nail.js';"),
      inner('geometry/carts/spoke.js', 'One spoke (e.g. of ash) of it. And more.', "const wood = await import('./wood.js');"),
      inner('geometry/carts/wood.js', 'Its wood.'),
      inner('geometry/carts/nail.js', 'A nail.'),
      inner('geometry/carts/alone.js', 'Nobody has it.'),
    ],
    page = cataloguePages(components, [], new Map(), new Set(['geometry/carts/cart.js']))['geometry-carts.md'];
  assert.match(
    page,
    /\*\*Made of:\*\*\n\n- `geometry\/carts\/spoke\.js`: One spoke \(e\.g\. of ash\) of it\.\n- `geometry\/carts\/wood\.js`: Its wood\.\n\n## Public/,
  );
  assert.match(page, /## Public, without an example yet\n\n- `geometry\/carts\/cart\.js`: A cart, with wheels\.\n/);
  assert.match(page, /that several share\n\n- `geometry\/carts\/nail\.js`: A nail\.\n- `geometry\/carts\/alone\.js`: Nobody has it\.\n$/);
  for (const { path } of components) assert.equal(page.split(`\`${path}\``).length, 2, path);
});

test('a large folder has a page for each range of letters', () => {
  const components = Array.from({ length: 101 }, (_, i) =>
      readComponent(`geometry/carts/${i < 60 ? 'axle' : 'wheel'}-${i}.js`, MODULE.replace('@need a wheel', `@need wheel ${i}`)),
    ),
    pages = cataloguePages(components, [], new Map());
  assert.deepEqual(Object.keys(pages).slice(7), ['geometry-carts-a-f.md', 'geometry-carts-s-z.md']);
  assert.match(pages['part.md'], /\(geometry-carts-s-z\.md#wheel-99\)/);
});

test('a module is public when a face names it, another folder or an example takes it, or an option takes its kinds by name', () => {
  const modules = [
      inner('geometry/carts/face.js', 'Named.'),
      inner('geometry/carts/taken.js', 'Taken from outside.'),
      inner('geometry/carts/shown.js', 'Taken by an example.'),
      inner('geometry/carts/kinds.js', 'Its kinds are an option.'),
      inner('geometry/carts/inside.js', 'Nobody else’s.', "import './face.js';"),
      inner(
        'motion/carts/roll.js',
        'Rolls.',
        "import { taken } from '../../geometry/carts/taken.js';\n/** @param {keyof typeof import('../../geometry/carts/kinds.js').KINDS} kind */",
      ),
      inner('motion/carts/told.js', 'Tells.', "/** As `import { inside } from '../../geometry/carts/inside.js';` would. */"),
    ],
    isPublic = publicModules(
      modules,
      [{ path: 'geometry/carts/index.js', source: "export { face } from './face.js';" }],
      [{ source: "import { shown } from 'roamwright/geometry/carts/shown.js';" }],
    );
  assert.deepEqual(
    [...isPublic].sort(),
    ['face', 'kinds', 'shown', 'taken'].map(name => `geometry/carts/${name}.js`),
  );
});

test('a new public module owes a need; those from before the rule stand in the pages, and one that is gone from them does not come back', () => {
  const [cart, sledge, spoke] = ['cart', 'sledge', 'spoke'].map(name => inner(`geometry/carts/${name}.js`, `A ${name}.`)),
    isPublic = new Set([cart.path, sledge.path]),
    page = cataloguePages([cart], [], new Map(), isPublic)['geometry-carts.md'];
  assert.deepEqual(newlyOwed([cart, spoke], isPublic, [page]), []);
  const [line, ...others] = newlyOwed([cart, sledge, spoke], isPublic, [page]);
  assert.match(line, /^geometry\/carts\/sledge\.js: a world can take it, .*add "@need <.*its smallest example/);
  assert.deepEqual(others, []);
  assert.equal(newlyOwed([cart], isPublic, [cataloguePages([spoke], [], new Map(), isPublic)['geometry-carts.md']]).length, 1);
});
