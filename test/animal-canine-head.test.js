import assert from 'node:assert/strict';
import test from 'node:test';
import { EYE_TAG } from '../geometry/animals/animal-skin.js';
import { breedOf } from '../geometry/animals/animal-canine-breeds.js';
import { WITHERS, canineBodies, canineBodyOf, canineHeadWork, canineRig } from '../geometry/animals/canine-body.js';
import { canineEyes } from '../geometry/animals/canine-face.js';
import { HINGE, STOP, canineHeadFrame, canineHeadPlace, canineLandmarks, faceOf } from '../geometry/animals/canine-landmarks.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { atOnce } from '../runtime/frames/in-steps.js';

for (const breed of ['wolf', 'hound', 'streetDog']) {
  const look = { breed },
    p = breedOf(look),
    A = canineLandmarks(p),
    place = canineHeadPlace(A, p),
    on = [0, 0, 0];

  test(`${breed} has a stop, eyes behind it and a muzzle narrower than its skull`, () => {
    const { eye } = faceOf(p);
    assert.ok(eye[2] < STOP && eye[2] > HINGE[2], 'the eyes lie between the jaw’s hinge and the stop');
    const [, near] = canineBodies(look),
      { position, skinIndex } = near;
    let skull = 0,
      muzzle = 0,
      brow = -Infinity,
      bridge = -Infinity;
    for (let v = 0; v < position.length / 3; v++) {
      if (skinIndex[4 * v] !== BONE.head) continue;
      const [x, up, along] = place(position[3 * v] / 1.42, position[3 * v + 1] / 1.42, position[3 * v + 2] / 1.42, on);
      if (along > 0.08 && along < 0.13) {
        skull = Math.max(skull, x);
        brow = Math.max(brow, up);
      }
      if (along > STOP + 0.05 && along < STOP + 0.09) {
        muzzle = Math.max(muzzle, x);
        bridge = Math.max(bridge, up);
      }
    }
    assert.ok(muzzle > 0.02 && muzzle < 0.75 * skull, `muzzle ${muzzle.toFixed(3)} of skull ${skull.toFixed(3)}`);
    assert.ok(brow - bridge > 0.008, 'the brow stands over the bridge');
  });

  test(`${breed} keeps both eyes at every distance`, () => {
    for (const detail of [0, 1, 2]) {
      const { position, aTag } = atOnce(canineHeadWork(look, { scale: 1, detail })),
        eyes = new Set();
      for (let v = 0; v < aTag.length; v++) if (aTag[v] === EYE_TAG) eyes.add(Math.sign(position[3 * v]));
      assert.deepEqual([...eyes].sort(), [-1, 1]);
    }
  });

  test(`${breed} keeps crowd meshes light`, () => {
    const [far, middle] = canineBodies(look, 1),
      [, near] = canineBodies(look),
      counts = [far, middle, near].map(mesh => mesh.position.length / 9);
    assert.ok(counts[0] < counts[1] && counts[1] < counts[2]);
    assert.ok(counts[0] <= 1400 && counts[1] <= 5000 && counts[2] <= 40000, counts.join(', '));
  });
}

// What is known of each kind, against the breadth of its head over the cheek bones, coat and all: how far across its eyeball is, how broad the middle of its muzzle is, and
// how long the muzzle is before its eyes.
const KINDS = {
  wolf: { ball: [0.12, 0.15], muzzle: [0.32, 0.4], long: [0.62, 0.75] },
  redFox: { ball: [0.15, 0.19], muzzle: [0.24, 0.31], long: [0.76, 0.92] },
  hound: { ball: [0.14, 0.18], muzzle: [0.33, 0.41], long: [0.74, 0.88] },
  mastiff: { ball: [0.1, 0.13], muzzle: [0.32, 0.4], long: [0.54, 0.66] },
};

test('eyes and muzzle are to the skull as in a real wolf, fox, scent hound and herding dog', () => {
  for (const [breed, real] of Object.entries(KINDS)) {
    const p = breedOf({ breed }),
      head = canineHeadFrame(canineLandmarks(p), p),
      { field } = canineBodyOf(p),
      F = faceOf(p),
      broad = (up, along) => {
        let x = 0;
        while (x < 0.2 && field.at(...head(x, up, along)) < 0) x += 0.0005;
        return 2 * x;
      },
      skull = Math.max(...[0.08, 0.09, 0.1, 0.11].map(along => broad(0, along))),
      found = {
        ball: (2 * F.orb) / skull,
        muzzle: broad(0.01, F.ahead(0.255)) / skull,
        long: (F.ahead(0.35) - F.eye[2]) / skull,
      };
    for (const [what, value] of Object.entries(found))
      assert.ok(value > real[what][0] && value < real[what][1], `${breed}: ${what} ${value.toFixed(3)} of ${skull.toFixed(3)}`);
  }
});

test('the lids of every breed lie round the ball and on the face, with neither a pit nor a gap about them', () => {
  for (const breed of [...Object.keys(KINDS), 'arcticFox', 'jackal', 'streetDog', 'lapdog', 'terrier']) {
    const p = breedOf({ breed }),
      { field } = canineBodyOf(p),
      head = canineHeadFrame(canineLandmarks(p), p),
      r = faceOf(p).orb * p.head,
      eyes = canineEyes(p, head),
      [, near] = canineBodies({ breed });
    let looked = 0;
    for (let v = 0; v < near.aTag.length; v++) {
      if (near.aTag[v] < 1.15 || near.aTag[v] > 1.25) continue;
      const q = [0, 1, 2].map(c => near.position[v * 3 + c] / WITHERS),
        away = Math.min(...eyes.map(({ at }) => Math.hypot(...at.map((c, i) => c - q[i]))));
      if (away > 1.6 * r) continue;
      looked++;
      const off = field.at(...q) / r;
      assert.ok(
        away > 0.97 * r && off < 0.75 && off > -0.6,
        `${breed}: a lid's edge ${(away / r).toFixed(2)} from the ball's middle, ${off.toFixed(2)} off the face`,
      );
    }
    assert.ok(looked > 100, breed);
    for (const lid of canineRig({ breed }).rig.lids) assert.ok(lid.shut > 0.5 && lid.shut < 1.6);
  }
});
