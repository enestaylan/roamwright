// The catalogue of components: what it reads out of a module's comments, what it refuses, and the pages it writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cataloguePages, readComponent, withImports } from './catalogue.mjs';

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
