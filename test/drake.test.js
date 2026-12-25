// A great winged reptile (geometry/animals/drake-build.js) on the limbed beast's skeleton: its wings are shut on the ground, spread in the air and beat; it trails
// its legs in flight, folds for a stoop and falls when it is killed; held still, it lies as it is told.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import {
  DRAKE,
  DRAKE_MANNER,
  createLimbedFigure,
  limbedAtOnce,
  limbedFlier,
  limbedPose,
  posedBeast,
  posedSkinGeometry,
  stillLimbed,
} from '../index.js';
import { HIDE } from '../geometry/animals/hide-tags.js';
import { createFlock } from '../rendering/animals/flocks.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const skins = [1, 3].map(level => limbedAtOnce(DRAKE, { level })),
  material = new THREE.MeshBasicMaterial(),
  make = (skin = 0) => createLimbedFigure({ build: DRAKE, manner: DRAKE_MANNER, prepared: [skins[0], skins[skin]], material }),
  // plays an act for some seconds, 1/30 s to a frame, `each` told what it looks like in every one of them
  play = (figure, act, seconds, y = 0, each = null) => {
    for (let i = 1; i <= seconds * 30; i++) {
      limbedPose(figure.rig, { x: 0, y, z: 0, yaw: 0, seed: 0.3 }, act, { dt: 1 / 30, t: i / 30, ground: () => 0 });
      if (!each) continue;
      figure.group.updateMatrixWorld(true);
      each(figure);
    }
    figure.group.updateMatrixWorld(true);
    return figure;
  },
  at = (figure, bone) => figure.bones[bone].getWorldPosition(new THREE.Vector3()),
  span = figure => {
    const { array } = posedSkinGeometry(figure.mesh).attributes.position;
    let most = 0;
    for (let i = 0; i < array.length; i += 3) most = Math.max(most, Math.abs(array[i]));
    return 2 * most;
  };

test('its skins get lighter with distance and are bound to bones it has', () => {
  const bones = make().mesh.skeleton.bones.length;
  assert.ok(skins[0].index.length < 0.1 * skins[1].index.length);
  for (const { skinIndex, position } of skins) {
    assert.ok(position.every(Number.isFinite));
    assert.ok(skinIndex.every(bone => bone < bones));
  }
});

test('the wings lie along its flanks on the ground, and spread wider than it is long in the air', () => {
  const stands = play(make(), {}, 2),
    flies = play(make(), { fly: 1, rise: -5 }, 3, 40);
  assert.ok(span(stands) < 0.45 * span(flies), `${span(stands)} of ${span(flies)}`);
  assert.ok(span(flies) > 28);
  // four feet on the ground, each side as the other
  for (const foot of ['forePalmL', 'forePalmR', 'hindPalmL', 'hindPalmR']) assert.ok(at(stands, foot).y < 0.1 * DRAKE.hip, foot);
  // in the air its feet lie back under it
  assert.ok(at(flies, 'hindPalmR').z < at(flies, 'hindUpperR').z - 0.5 * DRAKE.hip);
});

test('climbing it beats its wings through a wide arc, gliding down it holds them out, and a stoop draws them in', () => {
  const arc = act => {
    const heights = [];
    play(play(make(), act, 3, 40), act, 4, 40, figure => heights.push(at(figure, 'wingWristR').y - at(figure, 'wingUpperR').y));
    return Math.max(...heights) - Math.min(...heights);
  };
  const beats = arc({ fly: 1, rise: 4 }),
    glides = arc({ fly: 1, rise: -5 });
  assert.ok(beats > 0.8 * DRAKE.hip && glides < 0.6 * beats, `${beats} ${glides}`);
  assert.ok(span(play(make(), { fly: 1, stoop: 1 }, 3, 40)) < 0.7 * span(play(make(), { fly: 1, rise: -5 }, 3, 40)));
});

test('killed in the air its wings stream above it; killed on the ground it lies there', () => {
  const falls = play(play(make(), { fly: 1 }, 2, 40), { fly: 1, dead: true }, 2, 30);
  assert.ok(at(falls, 'wingWristR').y > at(falls, 'wingUpperR').y + 0.5 * DRAKE.hip);
  const lies = play(make(1), { dead: true }, 4),
    { array } = posedSkinGeometry(lies.mesh).attributes.position;
  let low = Infinity;
  for (let i = 1; i < array.length; i += 3) low = Math.min(low, array[i]);
  assert.ok(low > -0.12 * DRAKE.hip, `${low}`);
  assert.ok(at(lies, 'chest').y < 0.7 * DRAKE.hip);
});

test('held still, its palms lie where they are told, and its skin comes as arrays that keep where each point was sculpted', () => {
  const figure = make(),
    palm = [2.4, 0.9, 3];
  figure.group.position.y = -1;
  stillLimbed(figure, { turns: { neck: [0.3, 0, 0] }, limbs: { foreR: { palm } }, wings: { L: { shut: 1 } } });
  at(figure, 'forePalmR')
    .toArray()
    .forEach((v, i) => assert.ok(Math.abs(v - palm[i] + (i === 1 ? 1 : 0)) < 1e-3, `${i}: ${v}`));
  assert.ok(at(figure, 'wingWristL').x > -0.6 * at(figure, 'wingWristR').x);
  const still = posedBeast(figure);
  assert.deepEqual([...still.aBuilt.slice(0, 30)], [...skins[0].position.slice(0, 30)]);
  assert.equal(still.position.length, still.normal.length);
});

test('one of a far flock wears its own skin: as wide as any bird of a flock, its wings apart from its body, its legs laid back', () => {
  const { position, aW, index, hinges, color } = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER })),
    across = position.filter((_, i) => i % 3 === 0),
    up = position.filter((_, i) => i % 3 === 1);
  assert.ok(index.length < 3 * 900);
  assert.equal(color.length, position.length);
  assert.ok(Math.abs(Math.max(...across) - 1.6) < 0.05 && Math.abs(Math.min(...across) + 1.6) < 0.05);
  assert.ok(Math.min(...up) > -0.3); // no leg hangs under it
  aW.forEach((part, i) => {
    if (part) assert.ok(Math.abs(across[i]) > hinges[part - 1]);
    else assert.ok(Math.abs(across[i]) < 0.4);
  });
  const flock = createFlock({
    count: 2,
    size: 1,
    look: { beat: 1, shape: { position, normal: position, color, aW, index, hinges } },
    time: { value: 0 },
    lens: new THREE.PerspectiveCamera(),
    random: () => 0.4,
  });
  assert.equal(flock.mesh.geometry.attributes.position.array, position);
});

test('however coarse a wing is, its sheet to the flank begins at the wrist, where those of the hand do', () => {
  const [x, y, z] = DRAKE.wings[0].arm.at[2].map(v => v * DRAKE.hip);
  for (const level of [0, 1, 2, 3]) {
    const { position, aHide } = limbedAtOnce(DRAKE, { level });
    let sheets = 0;
    for (let i = 0; i < position.length / 3; i++)
      if (Math.round(aHide[i * 4 + 2]) === HIDE.membrane && aHide[i * 4] === Math.fround(1.26) && aHide[i * 4 + 1] === 0)
        sheets += Math.hypot(position[i * 3] - x, position[i * 3 + 1] - y, position[i * 3 + 2] - z) < 0.05 * DRAKE.hip;
    assert.ok(sheets > 0, `level ${level}`);
  }
});

test('the last sheet of the hand and the one to the flank have the same points along the finger between them, so no sky shows through', () => {
  for (const level of [1, 2, 3]) {
    const { position, aHide } = limbedAtOnce(DRAKE, { level }),
      ends = DRAKE.wings[0].tips.length - 1,
      sheet = keep =>
        Array.from({ length: position.length / 3 }, (_, i) => i)
          .filter(i => Math.round(aHide[i * 4 + 2]) === HIDE.membrane && position[i * 3] > 0 && keep(aHide[i * 4], aHide[i * 4 + 1]))
          .map(i => [0, 1, 2].map(c => position[i * 3 + c])),
      flank = sheet((x, y) => x <= 1.27 && y === 0),
      tip = DRAKE.wings[0].tips[ends].map(v => v * DRAKE.hip),
      wrist = DRAKE.wings[0].arm.at[2].map(v => v * DRAKE.hip),
      reach = Math.hypot(...tip.map((v, c) => v - wrist[c])),
      beside = p => Math.min(...flank.map(q => Math.hypot(...p.map((v, c) => v - q[c]))));
    // the hand's points that lie on that finger: at the last row of their sheet, near the line to its tip, and far enough out to be no other finger's
    const along = sheet((x, y) => x === 1 && y > 0).filter(p => {
      const u = tip.reduce((sum, v, c) => sum + ((v - wrist[c]) * (p[c] - wrist[c])) / reach ** 2, 0);
      return u > 0.4 && Math.hypot(...p.map((v, c) => v - wrist[c] - u * (tip[c] - wrist[c]))) < 0.06 * reach;
    });
    assert.ok(along.length > 0);
    for (const p of along) assert.ok(beside(p) < 0.02 * DRAKE.hip, `level ${level}: ${beside(p).toFixed(3)} m apart`);
  }
});

test('no point of a skin faces nowhere, not even where the sheets of a hand meet: a triangle at such a point is drawn black', () => {
  for (const level of [0, 1, 2, 3]) {
    const { normal } = limbedAtOnce(DRAKE, { level });
    for (let i = 0; i < normal.length; i += 3)
      assert.ok(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) > 100, `level ${level}, point ${i / 3}`);
  }
});

test('every sheet of a wing has its two faces turned outwards, so that one is enough to see from either side', () => {
  const { position, normal, aHide } = limbedAtOnce(DRAKE, { level: 2 }),
    at = i => [0, 1, 2].map(c => position[i * 3 + c]),
    sheets = new Map();
  for (let i = 0; i < position.length / 3; i++)
    // away from the wrist, where every sheet of the hand begins, and from the shoulder, where the last row lies in the flesh
    if (Math.round(aHide[i * 4 + 2]) === HIDE.membrane && aHide[i * 4 + 1] > 0.4 && aHide[i * 4] < 3) {
      const key = [aHide[i * 4], aHide[i * 4 + 1], position[i * 3] > 0].join();
      sheets.set(key, [...(sheets.get(key) ?? []), i]);
    }
  let pairs = 0;
  for (const points of sheets.values())
    for (const i of points)
      for (const j of points) {
        const apart = at(i).map((v, c) => v - at(j)[c]),
          far = Math.hypot(...apart);
        if (far < 0.004 * DRAKE.hip || far > 0.05 * DRAKE.hip) continue;
        const out = apart.reduce((sum, v, c) => sum + (v / far) * (normal[i * 3 + c] / 127), 0);
        if (Math.abs(out) < 0.5) continue; // a neighbour along the sheet
        assert.ok(out > 0, `point ${i} faces the other side of its sheet`);
        pairs++;
      }
  assert.ok(pairs > 200, `${pairs}`);
});
