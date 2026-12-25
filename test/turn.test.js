import assert from 'node:assert/strict';
import test from 'node:test';
import { cosTurn, sinTurn } from '../math/numbers/turn.js';

test('the short series keeps to the sine and cosine over many turns either way', () => {
  let worst = 0;
  for (let turns = -30; turns <= 30; turns += 0.00137) {
    worst = Math.max(worst, Math.abs(sinTurn(turns) - Math.sin(turns * Math.PI * 2)));
    worst = Math.max(worst, Math.abs(cosTurn(turns) - Math.cos(turns * Math.PI * 2)));
  }
  assert.ok(worst < 5e-6, `off by ${worst}`);
});
