import assert from 'node:assert/strict';
import test from 'node:test';
import { createPerson } from '../rendering/people/person.js';
import { personJobs } from '../rendering/people/person-jobs.js';

test('what a worker sends of somebody makes the same person as the page would have made', () => {
  const smith = { person: { seed: 3, age: 55, size: 1.05 } },
    // (what goes between a worker and its page is copied)
    bodies = structuredClone(personJobs({ smith })['person bodies']({ name: 'smith' })),
    [sent, made] = [createPerson(smith.person, { bodies }), createPerson(smith.person)],
    pointsOf = ({ group }) => {
      const all = [];
      group.traverse(({ geometry }) => geometry?.attributes.position && all.push(geometry.attributes.position.array));
      return all;
    };
  assert.ok(pointsOf(sent).length > 1);
  assert.deepEqual(pointsOf(sent), pointsOf(made));
  assert.deepEqual(Object.keys(sent.joints ?? {}), Object.keys(made.joints ?? {}));
  sent.update(0);
});
