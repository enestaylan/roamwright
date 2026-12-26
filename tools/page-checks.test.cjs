/** What the checks of a world's pages judge by: the address bar, an article as it was read, the search's button, the frames of a page. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { judgeAddress } = require('./address-watch.cjs');
const { frameSummary, openCheck } = require('./page-checks.cjs');
const { buttonIssues } = require('./search-check.cjs');
const { TOOLS } = require('./tool-table.cjs');
const { articleIssues, unevenChips } = require('./wiki-check.cjs');

test('the address must be the article’s in the frame it is drawn', () => {
  const seen = { drawn: 100, before: '/wiki/a', held: '/wiki/b', writes: [[99.6, '/wiki/b']] };
  assert.deepEqual([judgeAddress(seen, '/wiki/b').same, judgeAddress(seen, '/wiki/b').lag], [true, -0]);
  const late = judgeAddress({ ...seen, held: '/wiki/a', writes: [[100, '/wiki/a'], [350, '/wiki/b']] }, '/wiki/b'); // prettier-ignore
  assert.deepEqual([late.same, late.lag], [false, 250]);
  assert.equal(judgeAddress({ ...seen, held: '/wiki/a', writes: [] }, '/wiki/a').lag, null);
});

test('an article is held to its title, its width, its place and no land raised', () => {
  const good = {
    title: 'The Harbour',
    kicker: 'Place',
    headings: ['Today'],
    links: 2,
    landSteps: 0,
    mode: 'choosing',
    overflow: 0,
    way: 'location/harbour',
    shown: '/world/wiki/location/harbour',
    rows: [{ label: 'Named here', chips: [40, 40.5] }],
  };
  const asked = { place: 'wiki/location/harbour', namedRow: 'Named here' };
  assert.deepEqual(articleIssues(good, asked), []);
  assert.deepEqual(articleIssues({ ...good, landSteps: 9, mode: 'play' }, { ...asked, inWorld: true }), []);
  assert.equal(articleIssues({ ...good, landSteps: 9, mode: 'play' }, asked).length, 2);
  assert.match(articleIssues({ ...good, way: 'location/mill' }, asked)[0], /location\/mill/);
  assert.match(articleIssues({ ...good, rows: [] }, asked)[0], /Named here/);
  assert.equal(articleIssues({ ...good, title: '', overflow: 12 }, { heading: 'Later', label: 'Harbours' }).length, 4);
  assert.match(unevenChips([{ label: 'Named here', chips: [40, 52] }], 'Named here'), /40, 52/);
});

test('the search’s button stands in its column like the others', () => {
  const at = (id, top, more) => ({ id, width: 40, height: 40, top, bottom: top + 40, ...more }),
    seen = {
      title: 'Search (/)',
      label: 'Search',
      drawn: true,
      foot: 130,
      high: 720,
      column: [at('b-map', 0), at('b-search', 44), at('b-wiki', 88)],
    };
  assert.deepEqual(buttonIssues(seen, 'b-search'), []);
  assert.match(buttonIssues(seen, 'b-find')[0], /b-map, b-search/);
  assert.equal(
    buttonIssues({ ...seen, label: '', foot: 740, column: [at('b-map', 0), at('b-search', 30, { width: 60 })] }, 'b-search').length,
    4,
  );
});

test('the gaps between frames, told in short', () => {
  assert.deepEqual(frameSummary([0, 10, 20, 60]), { frames: 3, ms: 60, fps: 50, p50: 10, p95: 40, worst: 40, over20: 1 });
  assert.equal(frameSummary([]).fps, 0);
});

test('a check writes what it found, and a fault fails it', async t => {
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'page-checks-'));
  t.after(() => fs.rmSync(OUT, { recursive: true, force: true }));
  const context = { newPage: async () => ({}), close: async () => {} },
    driver = { OUT, GPU: {}, chromium: { launch: async () => ({ newContext: async () => context }) }, closeBrowser: async () => {} };
  const good = await openCheck(driver, { name: 'graph-check' });
  assert.equal(await good.end(), true);
  const bad = await openCheck(driver, { name: 'graph-check', phone: true });
  bad.fail('no graph');
  assert.equal(await bad.end(), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(OUT, 'phone-graph-check.json'), 'utf8')).failures, ['no graph']);
});

test('the words of the page checks become their options', () => {
  const told = TOOLS['wiki-check'].take(['--phone', '--pages=wiki/a, wiki/b', '--place-stills=2', '--label=The Mill'], {});
  assert.deepEqual(
    [told.phone, told.pages, told.placeStills, told.label, told.stills],
    [true, ['wiki/a', 'wiki/b'], 2, 'The Mill', undefined],
  );
  assert.deepEqual(TOOLS['search-check'].take(['place/mill', '--go=mara,the inn'], {}), {
    address: 'place/mill',
    goes: [{ seek: 'mara' }, { seek: 'the inn' }],
  });
});
