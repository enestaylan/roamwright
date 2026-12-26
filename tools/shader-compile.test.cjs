/** Whether the programs of a place link, on a page of plain objects: what is told of a sound one, and of one whose program does not. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { runShaderCompile } = require('./shader-compile.cjs');

const driverOf = (answer, asked = []) => ({
  contract: 'WORLD',
  GPU: {},
  routeUrl: address => address,
  enter: async () => {},
  closeBrowser: async () => {},
  chromium: {
    launch: async () => ({
      newContext: async () => ({
        close: async () => {},
        newPage: async () => ({
          on() {},
          waitForTimeout: async () => {},
          evaluate: async (work, given) => (asked.push(given), answer(given)),
        }),
      }),
    }),
  },
});
const told = (quality, failed = []) => ({ quality, materials: 2, programsTotal: 3, programsAdded: 1, failed });

test('each quality is tried as a desk and as a phone, and one program that does not link fails the place', async () => {
  const asked = [];
  assert.equal(
    await runShaderCompile(
      driverOf(([, quality]) => told(quality), asked),
      { addresses: ['place/harbour'], materials: 'APP.kept' },
    ),
    true,
  );
  assert.deepEqual(
    asked.map(([, quality]) => quality),
    ['low', 'medium', 'high', 'low', 'medium', 'high'],
  );
  assert.deepEqual(asked[0], ['WORLD', 'low', 'APP.kept', false]);
  const broken = ([, quality]) => told(quality, quality === 'high' ? [{ name: 'cloth', key: '', log: 'undeclared' }] : []);
  assert.equal(await runShaderCompile(driverOf(broken)), false);
});
