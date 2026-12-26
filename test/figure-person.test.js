import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureBuilder } from '../index.js';
import { HEAD, JAW, LIDS } from '../geometry/bodies/figure-bones.js';
import { giveNearSkins, hangHeadSkins, nearGeometry } from '../rendering/people/figure-near-skins.js';
import { hairShown } from '../rendering/materials/person-strands.js';
import { FACES } from './person-faces.js';

const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' },
  JAW_AT = [1.655, -0.005], // the jaw's hinge (rendering/people/figure-skeleton.js)
  GAPE = 0.3, // the furthest a jaw hangs (radians, motion/people/figure-head.js)
  TORN = 4, // times its length: the corner of a mouth stands three
  SLACK = 0.002, // metres by which any edge may lengthen unnoticed
  NECK = 1.5, // the skin under this is the neck's and the body's (metres)
  SKIN = 1, // tags under this are skin (geometry/people/flesh-mesh.js),
  EYE = 2; //   under this skin and the wet edges of the lids
const { buildBody } = createFigureBuilder({ faces: FACES }),
  near = Object.fromEntries(Object.keys(FACES).map(face => [face, buildBody({ ...LOOK, face }, 7, 0)]));

// A head's flesh with its lids turned open by `lids` of their way (0 shut, 1 open) and its jaw let down.
function posed({ head: { flesh }, eyeP, lidA }, lids, jaw) {
  const { position, skinIndex, skinWeight } = flesh,
    out = new Float32Array(position.length),
    about = (y, z, [y0, z0], a) => [
      y0 + (y - y0) * Math.cos(a) - (z - z0) * Math.sin(a),
      z0 + (y - y0) * Math.sin(a) + (z - z0) * Math.cos(a),
    ];
  for (let i = 0; i < position.length / 3; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
    out[i * 3] = x;
    for (let k = 0; k < 4; k++) {
      const share = skinWeight[i * 4 + k] / 255,
        bone = skinIndex[i * 4 + k];
      if (!share) continue;
      const [v, w] = bone === LIDS ? about(y, z, eyeP.slice(1), -lidA * lids) : bone === JAW ? about(y, z, JAW_AT, jaw) : [y, z];
      out[i * 3 + 1] += v * share;
      out[i * 3 + 2] += w * share;
    }
  }
  return out;
}

// Whether skin or the edge of a lid stands before a point, seen from straight ahead.
function covered(at, { index, aTag }, [x, y, z]) {
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    if (corners.some(i => aTag[i] >= EYE)) continue;
    const [a, b, c] = corners.map(i => at.subarray(i * 3, i * 3 + 3)),
      whole = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(whole) < 1e-12) continue;
    const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / whole,
      v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / whole;
    if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002 && a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]) > z) return true;
  }
  return false;
}

test('a look that names a face gets a head of its own near, and one mask or skull hides it again', () => {
  assert.ok(near.man.head && !buildBody(LOOK, 7, 0).head);
  assert.equal(buildBody({ ...LOOK, face: 'man', skull: true }, 7, 0).head, null);
  assert.equal(buildBody({ ...LOOK, face: 'nobody' }, 7, 0).head, null);
});

test('the lids shut over the whole front of the eyes, and open again clear of the iris', () => {
  for (const [name, body] of Object.entries(near)) {
    const { flesh } = body.head,
      [shut, open] = [posed(body, 0, 0), posed(body, 1, 0)];
    let [seen, pupils] = [0, 0];
    for (let i = 0; i < flesh.aTag.length; i++) {
      if (flesh.aTag[i] < 2 || flesh.aTag[i] >= 3) continue;
      const wide = Math.hypot(flesh.aFace[i * 4], flesh.aFace[i * 4 + 1]) / 10000;
      if (wide > 0.55) continue;
      seen++;
      assert.ok(covered(shut, flesh, shut.subarray(i * 3, i * 3 + 3)), `${name}: an eye shows through shut lids at ${wide}`);
      if (wide > 0.02) continue;
      pupils++;
      assert.ok(!covered(open, flesh, open.subarray(i * 3, i * 3 + 3)), `${name}: open lids hide the pupil`);
    }
    assert.ok(seen > 100 && pupils >= 2, name);
  }
});

test('no jaw or lid tears the skin or folds it far over', () => {
  for (const [name, body] of Object.entries(near)) {
    const { index, aTag } = body.head.flesh,
      rest = posed(body, 1, 0);
    for (const [lids, jaw] of [
      [0, 0],
      [0.5, GAPE / 2],
      [1, GAPE],
      [0, GAPE],
    ]) {
      const at = posed(body, lids, jaw);
      let longest = 0;
      for (let t = 0; t < index.length; t += 3) {
        if (aTag[index[t]] >= SKIN) continue;
        for (let k = 0; k < 3; k++) {
          const [i, j] = [index[t + k] * 3, index[t + ((k + 1) % 3)] * 3],
            long = p => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]);
          longest = Math.max(longest, long(at) / (long(rest) + SLACK));
        }
      }
      assert.ok(longest < TORN, `${name}: skin drawn out to ${longest} times its length at lids ${lids}, jaw ${jaw}`);
    }
  }
});

test('a head keeps a person`s proportions: its eyes halfway up, five eyes across, on a neck inside the collar', () => {
  for (const [name, body] of Object.entries(near)) {
    const { position, aTag } = body.head.flesh;
    let [top, wide, chin] = [0, 0, 9];
    for (let i = 0; i < aTag.length; i++) {
      const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
      if (aTag[i] >= SKIN) continue;
      top = Math.max(top, y);
      if (Math.abs(y - body.eyeP[1] - 0.03) < 0.01 && z > -0.02) wide = Math.max(wide, Math.abs(x));
      if (z > 0.06 && y > NECK) chin = Math.min(chin, y);
    }
    const tall = top - chin,
      eyes = (body.eyeP[1] - chin) / tall;
    assert.ok(tall > 0.19 && tall < 0.27, `${name}: ${tall} m from chin to crown`);
    assert.ok(eyes > 0.42 && eyes < 0.6, `${name}: eyes at ${eyes} of the head`);
    assert.ok((wide * 2) / tall > 0.52 && (wide * 2) / tall < 0.82, `${name}: ${(wide * 2) / tall} as wide as tall`);
  }
});

test('no two faces are alike, nor two people of one face and other seeds', () => {
  const all = [...Object.values(near), buildBody({ ...LOOK, face: 'man', faceSeed: 3 }, 7, 0)].map(body => body.head.flesh.position);
  for (let i = 0; i < all.length; i++)
    for (let j = 0; j < i; j++) {
      let apart = 0;
      const count = Math.min(all[i].length, all[j].length);
      for (let k = 0; k < count; k++) apart = Math.max(apart, Math.abs(all[i][k] - all[j][k]));
      assert.ok(apart > 0.001);
    }
});

test('a known person is no dearer than anyone else in a crowd, and at the back of a room a fraction of what they are near', () => {
  for (const [lod, share] of [
    [1, 2],
    [2, 1.05],
  ])
    for (const face of Object.keys(FACES)) {
      const [known, plain] = [buildBody({ ...LOOK, face }, 7, lod), buildBody(LOOK, 7, lod)].map(body => body.parts.index.length / 3);
      assert.ok(known <= plain * share, `${face} at ${lod}: ${known} triangles beside ${plain}`);
    }
});

test('the far body of a known person has under a tenth of the triangles of the near one', () => {
  for (const [face, { parts, head }] of Object.entries(near)) {
    const all = [parts, head.flesh, head.hair].reduce((sum, part) => sum + part.index.length, 0);
    assert.ok(buildBody({ ...LOOK, face }, 7, 1).parts.index.length < all / 10, face);
  }
});

test('the near body leaves the head to its own skins, whose points follow the head', () => {
  for (const { head, eyeP } of Object.values(near))
    for (const [name, part] of [
      ['flesh', head.flesh],
      ['hair', head.hair],
    ]) {
      let [led, all] = [0, 0];
      for (let i = 0; i < part.position.length / 3; i++) {
        if (part.position[i * 3 + 1] < eyeP[1]) continue;
        all++;
        for (let k = 0; k < 4; k++) if (part.skinIndex[i * 4 + k] === HEAD && part.skinWeight[i * 4 + k]) led++;
      }
      assert.ok(led > all / 2, `${name}: ${led} of ${all}`);
      assert.ok(head.reach[name] > 0.1 && head.reach[name] < 1.5);
    }
});

test('the further off, the fewer of the locks are drawn and the broader, never none', () => {
  const [far, middle, close] = [40, 400, 5000].map(pixels => hairShown(pixels, [0, 0]).slice());
  assert.ok(far[0] > 0 && far[0] < middle[0] && middle[0] < close[0] && close[0] === 1);
  assert.ok(far[1] > middle[1] && middle[1] > close[1] && close[1] === 1);
});

test('somebody with no hair but their brows keeps them once they have cast a shadow', () => {
  const bald = buildBody({ ...LOOK, person: {}, hairStyle: 'bald' }, 11, 0),
    bones = Array.from({ length: HEAD + 1 }, () => new THREE.Bone()),
    material = new THREE.MeshBasicMaterial(),
    near = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
  near.bind(new THREE.Skeleton(bones));
  const [, hair] = hangHeadSkins(near, { flesh: material, hair: material }),
    geometryOf = ({ position, index }) =>
      new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(position, 3))
        .setIndex(new THREE.BufferAttribute(index, 1));
  giveNearSkins(near, nearGeometry(bald, geometryOf));
  const camera = new THREE.PerspectiveCamera(),
    renderer = { getCurrentViewport: out => out.set(0, 0, 1000, 1000) },
    draw = () => hair.onBeforeRender(renderer, null, camera, hair.geometry, material);
  bones[HEAD].position.z = -1;
  bones[HEAD].updateMatrixWorld();
  draw();
  const seen = hair.geometry.drawRange.count;
  assert.ok(seen > 1000);
  hair.onBeforeShadow(renderer, hair, camera, camera, hair.geometry);
  draw();
  assert.equal(hair.geometry.drawRange.count, seen);
});
