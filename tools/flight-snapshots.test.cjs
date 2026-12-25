'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { frozenDrawBench } = require('./flight-snapshots.cjs');

test('times the frozen draw batch after a fenced warm draw and releases failed fences', async () => {
  const commands = [];
  let fails = false;
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    ALREADY_SIGNALED: 2,
    CONDITION_SATISFIED: 3,
    TIMEOUT_EXPIRED: 4,
    WAIT_FAILED: 5,
    fenceSync() {
      commands.push('fence');
      return {};
    },
    flush() {
      commands.push('flush');
    },
    clientWaitSync() {
      return fails ? this.WAIT_FAILED : this.CONDITION_SATISFIED;
    },
    deleteSync() {
      commands.push('release');
    },
  };
  const bench = frozenDrawBench({
    renderer: { getContext: () => gl },
    draw() {
      commands.push('draw');
    },
  });
  const result = await bench(3);
  assert.ok(result.ms >= 0);
  assert.deepEqual(commands, ['draw', 'fence', 'flush', 'release', 'draw', 'draw', 'draw', 'fence', 'flush', 'release']);
  commands.length = 0;
  fails = true;
  await assert.rejects(bench(3), /fence did not complete/);
  assert.deepEqual(commands, ['draw', 'fence', 'flush', 'release']);
});
