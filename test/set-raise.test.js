import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, LOD, Mesh } from 'three';
import { createSetRaise } from '../rendering/batches/set-raise.js';

function world(drawn = true, unseen = false) {
  const land = { group: new Group(), nearGroups: [], ticks: [], holding: 0 },
    said = [],
    seen = () => land.group.children.map(child => child.visible),
    raising = createSetRaise({
      land: () => land,
      showNear: () => said.push('near groups looked at'),
      breather: () => async () => said.push(['breath', ...seen()]),
      drawn: () => drawn,
      unseen: () => unseen,
      gatherCrowds: async () => said.push('crowds'),
      warm: async made => said.push(['warmed', made.length, ...seen()]),
      toCard: async made => said.push(['to card', made.length, ...seen()]),
    });
  return { land, raising, said };
}

test('what a set is made of is hidden until it is on the card, and its LODs until it is compiled', async () => {
  const { land, raising, said } = world(),
    lod = new LOD(),
    far = new Mesh(),
    tick = () => {};
  far.visible = false;
  await raising.raise('camp', async (space, breathe) => {
    space.group.add(new Mesh(), lod);
    await breathe();
    space.group.add(far);
    return tick;
  });
  assert.deepEqual(said, [
    ['breath', false, false],
    ['breath', false, true, false],
    'crowds',
    ['breath', false, true, false],
    ['warmed', 1, false, true, false],
    ['to card', 1, false, true, false],
    'near groups looked at',
  ]);
  assert.deepEqual([land.group.children[0].visible, far.visible, lod.autoUpdate, land.holding], [true, false, true, 0]);
  assert.deepEqual(land.ticks, [tick]);
});

test('in a drawn world, hidden meshes and hidden subtrees are excluded from live warm-up and hand-over', async () => {
  const land = { group: new Group(), nearGroups: [], ticks: [], holding: 0 },
    near = new Group(),
    visibleProp = new Mesh(),
    hiddenProp = new Mesh(),
    hiddenGroup = new Group(),
    inHiddenGroup = new Mesh();
  hiddenProp.visible = false;
  hiddenGroup.visible = false;
  hiddenGroup.add(inHiddenGroup);
  near.visible = false;
  near.add(visibleProp, hiddenProp, hiddenGroup);
  const warmed = [],
    handed = [];
  const raising = createSetRaise({
    land: () => land,
    showNear: () => {},
    breather: () => async () => {},
    drawn: () => true,
    unseen: () => false,
    gatherCrowds: async () => {},
    warm: async roots => warmed.push(...roots),
    toCard: async roots => handed.push(...roots),
  });
  await raising.raise('cliff', space => {
    space.group.add(near);
    space.nearGroups.push({ group: near });
  });
  assert.deepEqual(warmed, [visibleProp]);
  assert.deepEqual(handed, [visibleProp]);
  assert.equal(visibleProp.visible, true);
  assert.equal(hiddenProp.visible, false);
  assert.equal(hiddenGroup.visible, false);
  assert.equal(inHiddenGroup.visible, true);
});

test('behind a closed curtain, hidden meshes are still warmed and handed over', async () => {
  const { land, raising, said } = world(true, true),
    hidden = new Mesh();
  hidden.visible = false;
  await raising.raise('camp', space => void space.group.add(new Mesh(), hidden));
  assert.deepEqual(said.slice(-3), [['warmed', 2, false, false], ['to card', 2, false, false], 'near groups looked at']);
  assert.deepEqual([land.group.children[0].visible, hidden.visible], [true, false]);
});

test('behind the loading bar nothing is held back', async () => {
  const { raising, said } = world(false);
  await raising.raise('camp', space => void space.group.add(new Mesh()));
  assert.deepEqual(said.at(-1), ['to card', 1, true]);
});

test('a builder that returns something else is refused, and what it made is shown again', async () => {
  const { land, raising } = world();
  await assert.rejects(
    raising.raise('camp', space => {
      space.group.add(new Mesh());
      return new Group();
    }),
    /the set camp's builder returned Group/,
  );
  assert.deepEqual([land.group.children[0].visible, land.holding, land.ticks.length], [true, 0, 0]);
});

test('a hosted set is made in its own group and its host told', async () => {
  const { land, raising } = world(),
    group = new Group();
  let ready = 0;
  await raising.raiseHosted({ space: { group }, group, ready: () => ready++ }, async space => void space.group.add(new Mesh()));
  assert.deepEqual([group.children.length, ready, land.group.children.length], [1, 1, 0]);
});

test('the people of a place are told of what a set built before it goes to the card, a hosted set in its own place', async () => {
  const land = { group: new Group(), nearGroups: [], ticks: [], holding: 0 },
    tent = { group: new Group() },
    said = [];
  const raising = createSetRaise({
    land: () => land,
    showNear: () => {},
    breather: () => async () => {},
    drawn: () => true,
    unseen: () => false,
    gatherCrowds: async () => {},
    tell: async (space, made) => said.push(['told', space === land ? 'land' : 'tent', made.length]),
    warm: async () => {},
    toCard: async () => said.push('to card'),
  });
  await raising.raise('camp', ({ group }) => void group.add(new Mesh(), new Mesh()));
  await raising.raiseHosted({ space: tent, group: tent.group }, ({ group }) => void group.add(new Mesh()));
  assert.deepEqual(said, [['told', 'land', 2], 'to card', ['told', 'tent', 1], 'to card']);
});

test('somebody who leaves the land while a set is built takes none of the set out of what is told of and warmed', async () => {
  const land = { group: new Group(), nearGroups: [], ticks: [], holding: 0 },
    leaves = new Group(),
    inn = new Mesh(),
    told = [],
    warmed = [];
  land.group.add(new Group(), leaves);
  const raising = createSetRaise({
    land: () => land,
    showNear() {},
    breather: () => async () => {},
    drawn: () => true,
    unseen: () => false,
    gatherCrowds: async () => {},
    tell: async (_space, made) => told.push(...made),
    warm: async made => warmed.push(...made),
    toCard: async () => {},
  });
  let shownWhileBuilt = null;
  await raising.raise('inn', async (space, breathe) => {
    space.group.remove(leaves);
    space.group.add(inn);
    await breathe();
    shownWhileBuilt = inn.visible;
  });
  assert.deepEqual([told, warmed, shownWhileBuilt], [[inn], [inn], false]);
});
