import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createBuild } from '../geometry/people/body-build.js';
import { dressedHull } from '../geometry/people/dressed-hull.js';
import { createWearer } from '../geometry/people/garment-sew.js';
import { createFigureAssembler, figureActor, geometryOf } from '../index.js';
import { LOOK, buildBody, material, pipeline, play, stage } from './figure-stage.js';

const HAND = 0.19, // metres in the figure's own size: how long a hand is
  CLOAK = 0x20c040, // worn by nothing else here, to know its points by
  // the plainly made one has few points to measure to, and shoulders far broader than the legs its cape hangs plumb beside
  WEARERS = {
    small: { ...LOOK, h: 0.85, w: 0.85, person: {}, faceSeed: 5, garb: 'leather', cloak: CLOAK },
    'very big': { ...LOOK, h: 1.6, w: 1.55, person: {}, faceSeed: 11, garb: 'fur', ragged: 1, cloak: CLOAK },
    'big, plainly made': { ...LOOK, h: 1.6, w: 1.55, cloak: CLOAK },
  };

// Where every point of someone drawn near stands once they have held a pose for a while, indoors, in a gale outside: what of it is
// cloak, and the rest.
function posed(look, pose) {
  const { clock, motion } = pipeline({ indoors: () => true, wind: { x: 1, z: 0, speed: 20, gust: 1 } }),
    geo = body => ({ ...body, geo: geometryOf(body.parts) }),
    near = geo(buildBody(look, 7, 0)),
    { assembleFigure } = createFigureAssembler({ material, head: () => ({ flesh: material, hair: material }) }),
    a = figureActor(assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), near), { look, x: 0, z: 0 });
  stage.add(a.group);
  play(motion, [a], 1, clock);
  a.pose = pose;
  play(motion, [a], 4, clock);
  a.group.updateWorldMatrix(true, true);
  let mesh = null;
  a.group.traverse(o => (mesh ??= o.isSkinnedMesh ? o : null));
  mesh.geometry = near.geo;
  mesh.skeleton.update();
  const { color } = near.geo.attributes,
    hue = new THREE.Color(CLOAK),
    cloak = [],
    body = [],
    v = new THREE.Vector3();
  for (let i = 0; i < color.count; i++) {
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    const own = Math.abs(color.getX(i) / color.getY(i) - hue.r / hue.g) + Math.abs(color.getZ(i) / color.getY(i) - hue.b / hue.g) < 0.06;
    (own ? cloak : body).push(v.x / look.h, v.y / look.h, v.z / look.h);
  }
  stage.remove(a.group);
  return { a, cloak, body };
}

// How far each point of a cloth is from what it hangs over, the nearest first.
function clearances({ cloak, body }) {
  const out = [],
    every = Math.max(1, Math.floor(cloak.length / 3 / 250)) * 3;
  for (let i = 0; i < cloak.length; i += every) {
    let near = Infinity;
    for (let q = 0; q < body.length; q += 3)
      near = Math.min(near, (cloak[i] - body[q]) ** 2 + (cloak[i + 1] - body[q + 1]) ** 2 + (cloak[i + 2] - body[q + 2]) ** 2);
    out.push(Math.sqrt(near));
  }
  return out.sort((a, b) => a - b);
}

for (const [who, look] of Object.entries(WEARERS))
  test(`indoors a cloak at rest keeps within a hand of the body: ${who}`, () => {
    for (const pose of ['idle', 'dead']) {
      const of = posed(look, pose),
        off = clearances(of),
        at = share => off[Math.floor((off.length - 1) * share)];
      assert.ok(off.length > 200, `${pose}: ${off.length} points of a cloak`);
      assert.ok(at(0.5) < HAND / 2, `${pose}: the middle of it is ${at(0.5).toFixed(3)} off`);
      assert.ok(at(0.95) < HAND * (look.person ? 1 : 1.4), `${pose}: nearly all of it is within ${at(0.95).toFixed(3)}`);
      assert.ok(Math.abs(of.a.cloak.rotation.x) < 0.12 && Math.abs(of.a.cloak.rotation.z) < 0.03, `${pose}: no wind lifts it`);
    }
  });

test('what hangs from the shoulders spans a waist and does not follow it in', () => {
  const skins = [createWearer(createBuild({ w: 1.55, fem: 0 })).at],
    hung = dressedHull(skins, undefined, true),
    worn = dressedHull(skins);
  let [most, bends] = [0, 0];
  for (const turn of [Math.PI / 2, Math.PI, (3 * Math.PI) / 2])
    for (let y = 0.7; y < 1.3; y += 0.03) {
      const [low, mid, high] = [y - 0.06, y, y + 0.06].map(at => hung.reach(at, turn));
      bends = Math.max(bends, (low + high) / 2 - mid);
      most = Math.max(most, hung.reach(y, turn) - worn.reach(y, turn));
      assert.ok(hung.reach(y, turn) > worn.reach(y, turn) - 1e-6, 'it never comes within the body');
    }
  assert.ok(bends < 0.002, `it bends in by ${bends}`);
  assert.ok(most > 0.01, `somewhere it spans a hollow: ${most}`);
});
