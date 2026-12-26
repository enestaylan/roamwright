import assert from 'node:assert/strict';
import test from 'node:test';
import { createClothesFetch, partsFor } from '../geometry/people/clothes-ahead.js';
import { crowdJobs } from '../geometry/people/crowd-jobs.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const body = (look, seed, lod) => ({ look, seed, lod });

test('a beast is made by its own row, and a rider brings the horse with the far body alone', () => {
  const jobs = crowdJobs({
      buildBody: body,
      beasts: { hound: look => ['far', look.coat] },
      beside: {
        *horse(look) {
          yield;
          return look.horse ? 'horse' : null;
        },
      },
    }),
    bodies = look => atOnce(jobs['figure bodies']({ look, seed: 3, lods: [1, 0] }));
  assert.deepEqual(bodies({ kind: 'hound', coat: 'grey' }), [['far', 'grey']]);
  const [far, near] = bodies({ horse: 0x553322 });
  assert.equal(far.horse, 'horse');
  assert.ok(!('horse' in near) && near.lod === 0);
});

test('what a look needs is fetched before it is built, and nobody waits for nothing', async () => {
  const order = [],
    jobs = crowdJobs({
      buildBody: (look, seed, lod) => (order.push(`built ${lod}`), body(look, seed, lod)),
      buildLook: look => (order.push(`look ${look.garb}`), look),
      fetches: [look => look.rare && Promise.resolve().then(() => order.push('fetched'))],
    });
  assert.ok(!(jobs['crowd look']({ look: { garb: 'plain' }, seed: 1 }) instanceof Promise));
  const work = await jobs['figure bodies']({ look: { rare: true }, seed: 1, lods: [1] });
  assert.equal(atOnce(work).length, 1);
  assert.deepEqual(order, ['look plain', 'fetched', 'built 1']);
  assert.equal(jobs['crowd head']({ look: { rare: true, helm: true }, seed: 1 }), null);
});

test('the clothes hung ahead are fetched once, and again after a failure', async () => {
  const look = { person: {}, garb: 'tunic' },
    [part] = partsFor(look, 1, [1]);
  let asked = 0;
  const fetch = createClothesFetch(async () => ({
    [part]: async () => {
      if (!asked++) throw new Error('the line is down');
      return {};
    },
  }));
  assert.equal(fetch({ garb: 'tunic' }, 1, [1]), null);
  assert.equal(fetch({ person: {}, kind: 'hound' }, 1, [1]), null);
  for (let i = 0; i < 3; i++) await fetch(look, 1, [1]);
  assert.equal(asked, 2);
});
