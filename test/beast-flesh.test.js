// What makes a great beast's body one of flesh (geometry/animals/limb-flesh.js, trunk-flesh.js, beast-mouth.js, beast-nostrils.js, limbed-hair.js, beast-scars.js): its
// muscles swell as a limb is drawn in, its nostrils open on its muzzle, its hair comes to a tip and hangs from the skin, and an old wound changes the hide and
// nothing else.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCreatureField } from '../geometry/bodies/creature-field.js';
import { fleshBone } from '../geometry/animals/limbed-landmarks.js';
import { HIDE } from '../geometry/animals/hide-tags.js';
import { LIMBED_MANNERS, PROWLER, createLimbedFigure, limbedAtOnce, limbedPose } from '../index.js';

const MANED = { ...PROWLER, mane: { count: 20, long: 0.4, thick: 0.012, from: 0.3, to: 1, wide: 1 } },
  near = limbedAtOnce(PROWLER, { level: 3 }),
  tagged = (skin, kind) => {
    const found = [];
    for (let i = 0; i < skin.position.length / 3; i++) if (Math.round(skin.aHide[4 * i + 2]) === kind) found.push(i);
    return found;
  };

test('the muscles of a limb swell as it is drawn in and never shrink to nothing', () => {
  const material = new THREE.MeshBasicMaterial(),
    low = limbedAtOnce(PROWLER, { level: 1 }),
    figure = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, material, prepared: [low, low] }),
    name = fleshBone(PROWLER.limbs[0], 'L'),
    bone = Object.values(figure.bones).find(each => each.name === name),
    grown = act => {
      let [least, most] = [Infinity, 0];
      for (let i = 0; i < 120; i++) {
        limbedPose(figure.rig, { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 }, act, { dt: 1 / 60, t: i / 60, ground: () => 0 });
        least = Math.min(least, bone.scale.x);
        most = Math.max(most, bone.scale.x);
      }
      return [least, most];
    };
  assert.ok(bone, `no bone ${name}`);
  const [stoodLeast, stoodMost] = grown({}),
    [, crouched] = grown({ low: true });
  assert.ok(stoodLeast > 0.85 && stoodMost < 1.2, `${stoodLeast} to ${stoodMost}`);
  assert.ok(crouched > stoodMost + 0.005, `${crouched} crouched, ${stoodMost} stood`);
});

test('hair is drawn only where a build asks for it, and comes to its tip away from its root', () => {
  assert.equal(tagged(near, HIDE.hair).length, 0);
  const maned = limbedAtOnce(MANED, { level: 3 }),
    hair = tagged(maned, HIDE.hair);
  assert.ok(hair.length > 500, `${hair.length} points of hair`);
  const along = hair.map(i => maned.aHide[4 * i + 1]);
  assert.ok(Math.min(...along) < 0.05 && Math.max(...along) > 0.95 && Math.max(...along) < 1.01);
  assert.ok(
    hair.every(i => maned.position[3 * i + 1] > -0.01),
    'hair under the ground',
  );
});

test('old wounds change the hide and leave the beast its size', () => {
  const scarred = limbedAtOnce({ ...PROWLER, scars: { count: 8, long: 0.2, wide: 0.01, seed: 3 } }, { level: 3 }),
    reach = ({ position }) => [0, 1, 2].map(c => Math.max(...position.filter((_, i) => i % 3 === c)));
  assert.notEqual(scarred.position.length, near.position.length);
  reach(scarred).forEach((v, c) => assert.ok(Math.abs(v - reach(near)[c]) < 0.03 * PROWLER.hip, `${c}: ${v}`));
});

test('two dark nostrils open on the muzzle, alike on both sides, and near by alone', () => {
  const { nose } = PROWLER.head,
    shut = { ...PROWLER, head: { ...PROWLER.head, nose: { ...nose, open: undefined } } },
    open = {
      ...PROWLER,
      head: { ...PROWLER.head, nose: { ...nose, open: { at: nose.nostril, look: [0.6, 0.4, 0.7], r: [0.04, 0.025], turn: 0.5 } } },
    },
    dark = ({ position, color }) => {
      const found = [],
        scale = color instanceof Uint8Array ? 1 / 255 : color instanceof Uint16Array ? 1 / 65535 : 1;
      for (let i = 0; i < position.length; i += 3)
        if (Math.max(color[i], color[i + 1], color[i + 2]) * scale < 0.012) found.push(position.slice(i, i + 3));
      return found;
    },
    [opened, without] = [open, shut].map(build => limbedAtOnce(build, { level: 3 })),
    before = new Set(dark(without).map(at => at.join())),
    holes = dark(opened).filter(at => !before.has(at.join())),
    [left, right] = [holes.filter(at => at[0] < 0), holes.filter(at => at[0] > 0)];
  assert.ok(left.length > 20 && left.length === right.length, `${left.length} and ${right.length} dark points`);
  const poll = PROWLER.joints.poll[1] * PROWLER.hip;
  assert.ok(
    holes.every(at => at[2] > poll + 0.5 * PROWLER.head.long * PROWLER.hip),
    'a nostril behind the middle of the head',
  );
});

test('a furrow sinks the skin wherever it stands over the line, and never runs under it', () => {
  const lump = { ball: [0.2, 0.5, 0], r: [0.12, 0.12, 0.12], bone: 0 },
    flank = { ball: [0, 0.5, 0], r: [0.2, 0.3, 0.6], bone: 0 },
    crease = {
      crease: [
        [0.3, 0.3, 0, 1],
        [0.3, 0.5, 0, 1],
        [0.3, 0.7, 0, 1],
      ],
      by: -0.02,
      r: 0.1,
    },
    [smooth, creased] = [
      [flank, lump],
      [flank, lump, crease],
    ].map(parts => createCreatureField(parts, { axes: 3 })),
    skin = field => {
      // from the middle out: how often it passes the skin, and where first
      const crossed = [];
      for (let x = 0; x < 0.6; x += 0.001) if (field.at(x, 0.5, 0) < 0 !== field.at(x + 0.001, 0.5, 0) < 0) crossed.push(x);
      return crossed;
    };
  assert.equal(skin(creased).length, 1);
  const sunk = skin(smooth)[0] - skin(creased)[0];
  assert.ok(sunk > 0.004 && sunk < 0.021, `sunk by ${sunk}`);
});

test('a skin seen as an outline alone keeps to its number of triangles', () => {
  for (const build of [PROWLER, MANED]) {
    const { index, position } = limbedAtOnce({ ...build, ridge: undefined }, { level: 0 }),
      many = (index?.length ?? position.length / 3) / 3;
    assert.ok(many <= 222, `${many} triangles`);
  }
});
