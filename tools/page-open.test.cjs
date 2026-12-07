'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { pageOpenLine, pageOpenScript } = require('./page-open.cjs');

const opened = { panel: 'p-map', shown: 412.4, drawn: 430, mode: 'play', landSteps: ['Shaping 900', 'Casting 300'], marks: 3, jsHeap: 0 };

test('pageOpenLine prints the drawn time, the panel, the land steps and the heap after collection', () => {
  const line = pageOpenLine('this map cold', {
    ...opened,
    heap: { usedSize: 52428800, embedderHeapUsedSize: 1048576, backingStorageSize: 10485760 },
  });
  assert.match(line, /drawn +430 ms \(shown +412.4\) p-map mode play land steps +2 marks +3/);
  assert.match(line, /heap 50\.0 MB \+ embedder 1\.0 MB \+ backing 10\.0 MB$/);
});

test('pageOpenLine falls back to the settled JavaScript heap a phone reports', () => {
  assert.match(
    pageOpenLine('phone map', { ...opened, mode: '', landSteps: [], settledJsHeap: 20971520 }),
    /mode - land steps +0 .* js heap 20\.0 MB$/,
  );
});

test('pageOpenScript is a script that runs the watch with the simulator report address unless told otherwise', () => {
  const script = pageOpenScript({ selector: '.panel', debugName: 'APP' });
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /"reportAddress":"\/__roamwright-report"/);
  assert.match(script, /"selector":"\.panel","debugName":"APP"/);
  assert.match(pageOpenScript({ selector: '.panel', reportAddress: '/elsewhere' }), /"reportAddress":"\/elsewhere"/);
});
