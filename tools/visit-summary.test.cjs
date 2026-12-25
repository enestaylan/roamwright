'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { markdown, readReports, summarize } = require('./visit-summary.cjs');

const report = (place, told = {}) => ({
  route: `location/${place}`,
  kind: 'turn',
  fresh: '12345',
  readyMs: 20000,
  preparationMs: 16000,
  programsAtReady: 79,
  programsAtEnd: 81,
  frames: [{ at: 1200, ms: 90 }],
  errors: [],
  ...told,
});

test('the visits are kept beside the median of their side', () => {
  const groups = summarize(
    [
      { ...report('mill', { readyMs: 21000 }), place: 'mill', side: 'before', round: 1 },
      { ...report('mill', { readyMs: 19000, frames: [] }), place: 'mill', side: 'after', round: 1 },
    ],
    1,
  );
  assert.deepEqual(
    groups.map(({ side, medianReadyMs, frames, longestFrameMs }) => [side, medianReadyMs, frames.length, longestFrameMs]),
    [
      ['after', 19000, 0, 0],
      ['before', 21000, 1, 90],
    ],
  );
  assert.match(markdown(groups), /median ready 21000 ms/);
  assert.throws(() => summarize(groups[1].visits, 2), /expected 2/);
});

test('no reports, one of another place and one that did not end are refused; a new place joins by itself', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'visit-summary-')),
    keep = (name, held) => fs.writeFileSync(path.join(folder, name), JSON.stringify(held));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  assert.throws(() => readReports(folder), /no reports of first visits/);
  keep('cold-mill-before-1-report.json', report('harbour'));
  assert.throws(() => readReports(folder), /opened location\/harbour/);
  keep('cold-mill-before-1-report.json', report('mill', { readyMs: 0 }));
  assert.throws(() => readReports(folder), /not a completed first visit/);
  keep('cold-mill-before-1-report.json', report('mill'));
  keep('cold-old-harbour-after-12-report.json', report('old-harbour'));
  assert.deepEqual(
    readReports(folder).map(({ place, side, round }) => [place, side, round]),
    [
      ['mill', 'before', 1],
      ['old-harbour', 'after', 12],
    ],
  );
  // a world's own words for its builds and its addresses
  keep('cold-mill-main-1-report.json', { ...report('mill'), route: 'to/mill' });
  const run = spawnSync(process.execPath, [path.join(__dirname, 'visit-summary.cjs'), folder, '1', '--sides=main,lane', '--route=to/'], {
    encoding: 'utf8',
  });
  assert.match(run.stdout, /^mill turn main: 1 visits, ready 20000 ms, preparation 16000 ms, 1 frames over 50 ms\nwritten /);
  assert.match(fs.readFileSync(path.join(folder, 'visit-summary.md'), 'utf8'), /^### mill \(turn\)/);
});
