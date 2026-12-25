// Two looks of a page compared: what came, went, moved or is drawn otherwise, and what is only written otherwise.
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { compareLooks } = require('./page-look.cjs');

const look = parts => ({ 'title desk': { parts, faults: [] } }),
  part = (style, box = [0, 0, 10, 10]) => ({ box, style });

test('a colour written another way is the same, and one that differs to the eye is told', () => {
  const before = look({ '#a': part({ color: 'rgba(98, 230, 203, 0.2)', 'box-shadow': 'rgb(255, 178, 90) 0px 0px 6px 0px' }) });
  const same = look({
    '#a': part({ color: 'color(srgb 0.3843 0.902 0.7961 / 0.2)', 'box-shadow': 'color(srgb 1 0.698 0.353) 0px 0px 6px 0px' }),
  });
  assert.deepEqual(compareLooks(before, same), []);
  const other = look({ '#a': part({ color: 'rgba(98, 230, 203, 0.6)', 'box-shadow': 'rgb(255, 178, 90) 0px 0px 9px 0px' }) });
  assert.deepEqual(
    compareLooks(before, other).map(line => line.split(': ')[1].split(' ')[0]),
    ['color', 'box-shadow'],
  );
});

test('what came, went, moved or was not looked at is told; what is hidden in both is not', () => {
  const before = look({ '#a': part({}), '#b': part({}), '#c': { hidden: true }, '#d': part({}) });
  const after = look({ '#a': part({}, [0, 4, 10, 10]), '#c': { hidden: true }, '#d': { hidden: true }, '#e': part({}) });
  assert.deepEqual(compareLooks(before, after), [
    'title desk #a: box 0,0,10,10 -> 0,4,10,10',
    'title desk #b: is gone',
    'title desk #d: is hidden',
    'title desk #e: is new',
  ]);
  assert.deepEqual(compareLooks(before, {}), ['title desk: not looked at']);
});
