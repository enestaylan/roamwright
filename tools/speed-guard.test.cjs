'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { stringifyYaml } = require('./yaml.cjs');
const { compareSpeedGuardFiles } = require('./speed-guard.cjs');

const record = (frame, load) => ({ when: '2026-12-06T00:00:00.000Z', commit: 'abc', frame, load, heap: {} });

function compare(baseline, measured) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-guard-'));
  const baselinePath = path.join(dir, 'baseline.yaml'),
    measuredPath = path.join(dir, 'guard.yaml');
  fs.writeFileSync(baselinePath, stringifyYaml(baseline));
  fs.writeFileSync(measuredPath, stringifyYaml(measured));
  return compareSpeedGuardFiles({ measuredPath, baselinePath });
}

test('a place the baseline does not hold is held to the worst kept value of its kind', () => {
  const baseline = record({ 'old city': 9, 'other city': 10 }, { 'old city': 3000, 'other city': 4000 });
  const within = compare(
    baseline,
    record({ 'old city': 9, 'other city': 10, 'new city': 10.5 }, { 'old city': 3000, 'other city': 4000, 'new city': 4200 }),
  );
  assert.equal(within.exitCode, 0);
  assert.equal(within.added, 2);
  assert.ok(within.lines.some(line => line.startsWith('new') && line.includes('new city')));

  const slower = compare(baseline, record({ 'old city': 9, 'other city': 10, 'new city': 12 }, { 'old city': 3000, 'other city': 4000 }));
  assert.equal(slower.exitCode, 1);
  assert.equal(slower.worse, 1);
  assert.ok(slower.lines.some(line => line.startsWith('WORSE') && line.includes('against the worst kept 10') && line.includes('new city')));
});

test('places the baseline holds are judged against their own values, as before', () => {
  const baseline = record({ 'old city': 9 }, { 'old city': 3000 });
  const result = compare(baseline, record({ 'old city': 10.5 }, { 'old city': 3000 }));
  assert.equal(result.exitCode, 1);
  assert.equal(result.added, 0);
});
