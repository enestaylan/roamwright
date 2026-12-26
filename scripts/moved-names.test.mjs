import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readNames, withMovedNames } from './moved-names.mjs';

const names = readNames('# old, new, names\ngeometry/a/wall.js geometry/a/stone.js course bond\ngeometry/a/stone.js math/b/sums.js bond\n');

test('a world takes each name from where it is made now, through more than one move', () => {
  assert.equal(
    withMovedNames("import { wall, course as row, bond } from 'roamwright/geometry/a/wall.js';", { names }),
    [
      "import { wall } from 'roamwright/geometry/a/wall.js';",
      "import { course as row } from 'roamwright/geometry/a/stone.js';",
      "import { bond } from 'roamwright/math/b/sums.js';",
    ].join('\n'),
  );
  assert.equal(
    withMovedNames("const { course: row } = await import('roamwright/geometry/a/wall.js');", { names }),
    "const { course: row } = await import('roamwright/geometry/a/stone.js');",
  );
});

test('a module of the engine by its way there, an index that gives a name on, and a link', () => {
  assert.equal(
    withMovedNames("import {\n  course,\n} from '../a/wall.js';", { names, at: 'geometry/c/house.js' }),
    "import { course } from '../a/stone.js';",
  );
  assert.equal(
    withMovedNames("export { wall, course } from './wall.js';", { names, at: 'geometry/a/index.js' }),
    "export { wall } from './wall.js';\nexport { course } from './stone.js';",
  );
  assert.equal(withMovedNames('{@link geometry/a/wall!course | course}', { names }), '{@link geometry/a/stone!course | course}');
});

test('what one line becomes stands as deep as it stood, as in the script of a page', () => {
  assert.equal(
    withMovedNames("<script>\n    import { wall, course } from 'roamwright/geometry/a/wall.js';\n    build();", { names }),
    "<script>\n    import { wall } from 'roamwright/geometry/a/wall.js';\n    import { course } from 'roamwright/geometry/a/stone.js';\n    build();",
  );
});

test('what did not move stays as it is written, and a module never imports from itself', () => {
  for (const [text, at] of [
    ["import {\n  wall,\n} from 'roamwright/geometry/a/wall.js';", null],
    ["import { course } from './wall.js';", 'geometry/a/stone.js'],
    ["import { course } from './wall.js';", null],
    ['geometry/a/wall!wall', null],
  ])
    assert.equal(withMovedNames(text, { names, at }), text);
});
