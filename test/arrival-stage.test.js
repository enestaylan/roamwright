import assert from 'node:assert/strict';
import test from 'node:test';
import { stageArrival } from '../runtime/arrival-stage.js';

test('stageArrival runs prepare steps with yields, places viewer, and waits settleFrames plus isBusy up to cap', async () => {
  const trace = [];
  let frames = 0,
    busyTicks = 3;
  const yieldFrame = async () => {
    frames++;
    trace.push(`frame:${frames}`);
  };
  const result = await stageArrival({
    prepare: [async () => trace.push('prep:near'), async () => trace.push('prep:terrain')],
    place: () => trace.push('place'),
    settleFrames: 2,
    maxSettleFrames: 6,
    isBusy: () => {
      if (busyTicks > 0) {
        busyTicks--;
        return true;
      }
      return false;
    },
    yieldFrame,
  });
  assert.deepEqual(trace, [
    'prep:near',
    'frame:1',
    'prep:terrain',
    'frame:2',
    'place',
    'frame:3',
    'frame:4',
    'frame:5',
    'frame:6',
    'frame:7',
  ]);
  assert.equal(result.settledFrames, 5);
});

test('stageArrival caps hidden settle frames at maxSettleFrames even if isBusy stays true', async () => {
  let yields = 0;
  const result = await stageArrival({
    place: () => {},
    settleFrames: 1,
    maxSettleFrames: 4,
    isBusy: () => true,
    yieldFrame: async () => void yields++,
  });
  assert.equal(result.settledFrames, 4);
  assert.equal(yields, 4);
});
