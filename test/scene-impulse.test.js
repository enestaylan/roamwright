import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneCombat, sceneImpulse } from '../index.js';

test('the standalone scene impulse shares its zero-allocation sender with combat', () => {
  const sent = [],
    records = [],
    receive = impulse => {
      sent.push({ ...impulse });
      records.push(impulse);
    };
  sceneImpulse(receive, 1, 2, 3, 0.5);
  sceneImpulse(receive, 9, 9, 9, 0);
  sceneImpulse(receive, 8, 8, 8, -0.5);
  sceneImpulse(receive, 7, 7, 7, NaN);
  sceneImpulse(null, 6, 6, 6, 1);
  assert.deepEqual(sent, [{ x: 1, y: 2, z: 3, strength: 0.5 }]);

  const combat = createSceneCombat({ onImpulse: receive });
  combat.sceneImpulse(-4, 0.25, 12, 1);
  combat.sceneImpulse(5, 5, 5, 0);
  combat.dispose();
  assert.deepEqual(sent, [
    { x: 1, y: 2, z: 3, strength: 0.5 },
    { x: -4, y: 0.25, z: 12, strength: 1 },
  ]);
  assert.equal(records.length, 2);
  assert.equal(records[0], records[1], 'both entry points reuse the same record');
});
