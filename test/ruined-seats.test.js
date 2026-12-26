// The heart of a dead city, the road to it and the sand on both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BufferAttribute, Color, Matrix4, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { windDrift } from '../geometry/props/wind-drift.js';
import { clawScores, ringInstrument, smashedThrone, steppedDais } from '../geometry/props/ruined-seats.js';
import { raggedFigure } from '../geometry/props/ragged-figure.js';
import { heldCaptive } from '../geometry/props/held-captive.js';
import { groundRoot, rootWall } from '../geometry/plants/root-wall.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createCloudLid } from '../rendering/sky/cloud-lid.js';
import { metalDome, wroughtCrown } from '../geometry/towns/metal-dome.js';
import { causewayHeights, causewayPiece } from '../geometry/towns/paved-causeway.js';

const boxOf = build => {
    const into = new GeometryBuilder(),
      joints = build(into),
      { position } = into.build().attributes;
    return { joints, count: position.count, box: new Box3().setFromBufferAttribute(new BufferAttribute(position.array, 3)) };
  },
  heightOf = ({ at }) => new Vector3().setFromMatrixPosition(at).y;

test('a dais rises by its steps to a paving that is level but for its heaved flags', () => {
  const { joints, box } = boxOf(into => steppedDais(into, { half: 5, steps: 4, rise: 0.25, seed: 3 }));
  assert.equal(heightOf(joints.top), 1);
  assert.ok(box.max.y > 0.99 && box.max.y < 1.06, `${box.max.y}`);
  assert.ok(Math.abs(box.max.x - 5) < 1e-6 && Math.abs(box.min.z + 5) < 1e-6);
});

test('a smashed throne has less of its back than a whole one, and the rest lies behind it', () => {
  const whole = boxOf(into => smashedThrone(into, { wreck: 0 })),
    broken = boxOf(into => smashedThrone(into, { wreck: 1, seed: 5 }));
  assert.ok(heightOf(broken.joints.back) < heightOf(whole.joints.back) - 1);
  assert.ok(broken.box.min.z < whole.box.min.z - 1);
});

test('the rings of an instrument turn about one middle, and a column is scored round its foot', () => {
  const { joints, box } = boxOf(into => ringInstrument(into, { high: 2, middle: 1 }));
  assert.deepEqual(joints.rings.map(heightOf), [1, 1, 1]);
  assert.ok(box.max.y > 2.1 && box.max.y < 2.2);
  const scores = boxOf(into => clawScores(into, { round: 0.5, from: 0.3, over: 0.2, long: 0.2 }));
  assert.ok(scores.box.min.y > 0.25 && scores.box.max.y < 0.75 && scores.box.max.x < 0.55);
});

test('a causeway stands over the ground and steps little from piece to piece', () => {
  const ground = along => (Math.abs(along) < 5 ? 4 : 0),
    heights = causewayHeights({ pieces: 9, long: 10, heightAt: ground, bank: 1 });
  assert.equal(heights[4], 5);
  for (let i = 1; i < 8; i++) assert.ok(heights[i] >= (heights[i - 1] + heights[i + 1]) / 2 - 0.3);
  const { joints, box } = boxOf(into => causewayPiece(into, { at: new Matrix4().makeTranslation(0, 5, 0), stands: 1, founded: 2 }));
  assert.equal(heightOf(joints.top), 5);
  assert.ok(Math.abs(box.min.y - 2) < 1e-6 && Math.abs(box.max.y - 5.12) < 1e-6, `${box.min.y} ${box.max.y}`);
});

test('a drift is as high as it is told at its crest, under the ground at its edge, and its light comes from above', () => {
  const into = new GeometryBuilder();
  windDrift(into, { wide: 6, deep: 3, high: 0.8, sunk: 0.1, sand: 0xffffff });
  const { position, normal } = into.build().attributes;
  let top = 0;
  for (let i = 0; i < position.count; i++) {
    top = Math.max(top, position.getY(i));
    assert.ok(normal.getY(i) > 0);
    if (Math.abs(position.getX(i)) > 2.99) assert.ok(position.getY(i) < -0.09);
  }
  assert.ok(top > 0.65 && top <= 0.801, `${top}`);
});

test('a dome of plates is round to its lowest edge, and a crown lies on its side with its points up the curve', () => {
  const { joints, box } = boxOf(into => metalDome(into, { radius: 6, down: 1.3, side: 1 })),
    place = new Vector3().setFromMatrixPosition(joints.side.at);
  assert.ok(Math.abs(place.length() - 6) < 1e-6 && place.z > 0);
  assert.ok(box.max.y > 5.99 && box.max.y < 6.3 && Math.abs(box.min.y - Math.cos(1.3) * 6) < 0.2, `${box.min.y} ${box.max.y}`);
  const into = new GeometryBuilder();
  wroughtCrown(into, { at: joints.side.at, wide: 3 });
  const { position, normal } = into.build().attributes,
    at = new Vector3(),
    out = new Vector3(0, 1, 0).transformDirection(joints.side.at);
  let highest = 0;
  for (let i = 0; i < position.count; i++) {
    highest = Math.max(highest, at.fromBufferAttribute(position, i).y);
    assert.ok(Number.isFinite(normal.getX(i)));
  }
  assert.ok(highest > place.y + 0.6 && out.y > 0.5, `${highest} ${place.y}`);
});

test('a figure in rags is as tall as it is told, and fewer sides are drawn of a far one', () => {
  const near = boxOf(into => raggedFigure(into, { size: 1 })),
    far = boxOf(into => raggedFigure(into, { size: 2, detail: 1 }));
  assert.ok(near.box.max.y - near.box.min.y > 1.2 && near.box.max.y - near.box.min.y < 1.45);
  assert.ok(Math.abs(far.box.max.y - 2 * near.box.max.y) < 0.1 && far.count < near.count);
});

test('a lid of cloud is not drawn while it is open', () => {
  const lid = createCloudLid();
  assert.equal(lid.mesh.visible, false);
  lid.close(0.6, new Color(0.1, 0.2, 0.3));
  assert.ok(lid.mesh.visible && lid.mesh.material.opacity === 0.6 && lid.mesh.material.color.b > 0.29);
  lid.close(0, new Color());
  assert.equal(lid.mesh.visible, false);
});

test('a wall of roots runs from one place to the other, and its near face takes more than a far one', () => {
  const grown = way => {
      const crowns = new GeometryBuilder();
      return boxOf(into =>
        rootWall(into, crowns, { from: [0, 0], to: [12, 0], height: 6, way, random: mulberry32(3), noise: createNoise(3) }),
      );
    },
    [near, far] = [grown(1), grown(0)];
  assert.ok(near.box.min.x < 0.1 && near.box.max.x > 11.9 && near.box.max.y > 5);
  assert.ok(near.count > 1.5 * far.count);
  const lying = boxOf(into =>
    groundRoot(into, { x: 0, z: 0, turn: 0, length: 12, radius: 0.3, depth: 1, random: mulberry32(8), groundAt: () => 2 }),
  );
  assert.ok(lying.box.min.y > 1.2 && lying.box.max.y < 2.8 && lying.box.max.x > 5);
});

test('a captive strains out of the wall, as tall as it is told, and is held from behind it', () => {
  const { box } = boxOf(into => heldCaptive(into, { size: 2, up: 1, horned: 0, seed: 2 }));
  assert.ok(box.max.y > 2.2 && box.max.y < 2.7 && box.min.z < -0.7 && box.max.z > 0.5);
});
