import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { C } from './primitives.js';
import { tube } from './animal-skin.js';
import { haunchStations } from './animal-haunch.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from './animal-options.js';
import { BONE, LEGS, makeRig } from '../motion/quadruped.js';
import { catHead, catHeadPlan } from './animal-cat-head.js';

// ════════════════════════════════════════════════════════════════════════
//  A house cat (Felis catus) on the four-legged skeleton (motion/quadruped.js), laid out in withers heights: 1.42 model units,
//  so a caller scaling by 0.175 gets a cat 25 cm at the shoulder and 46 cm from nose to rump. Real proportions, in withers
//  heights W (25 cm), measured from the skeleton and side photographs: 1.8 from the nose to the rump, the head a fifth of it (0.35
//  W; animal-cat-head.js); a short thick neck (0.3 W) carrying it level; the body deep and narrow (the chest 0.28 W wide), the
//  brisket at 0.48 and the belly at half the shoulder, the waist tucked up to 0.62 behind the ribs and the loins rising to a round
//  rump at 1.04; the
//  forelegs under the shoulder blade (the shoulder joint 0.76, the elbow 0.50 against the chest, the wrist 0.14); the hind legs
//  with the hip at 0.80, the stifle 0.55 forward under the belly, the hock 0.30 well up and back and the metatarsus sloping
//  forward to the paw; the paws round and a little wider than the leg; the tail 1.05 W long, thick at the root.
// ════════════════════════════════════════════════════════════════════════
const WITHERS = 1.42,
  NEAR = 2,
  SLEEK = 0.52,
  zF = 0.4, // where the fore paws stand along the body
  zH = -0.68, // and the hind ones: a supple feline back, ~1.08 between shoulders and rump
  RINGS = {
    trunk: [
      [10, 2],
      [16, 2],
      [20, 3],
    ],
    leg: [
      [6, 1],
      [8, 2],
      [10, 2],
    ],
    tail: [
      [6, 1],
      [8, 2],
      [8, 2],
    ],
  };

// Light, placed feline gait: smooth direct-register four-beat walk, agile trot, and springy bound; paired hind legs keep
// stifle and hock aligned naturally.
const CAT_HABITS = {
  fore: { follow: 0.85, heel3: 0.25, fold3: 0.8, heel4: 0.65, fold4: 0.75, sink: 0, glide: 0.16 },
  hind: { follow: 0.55, heel3: 0.25, fold3: 0.28, heel4: 0.65, fold4: 0.65, sink: 0, glide: 0, paired: true, thigh: 0.48 },
  crouch: 0.04,
  gaits: [
    [0.08, 0.46, 0.72, [0.25, 0.75, 0, 0.5], 0.012, 0.055, 0.03],
    [0.52, 0.62, 0.65, [0.25, 0.75, 0, 0.5], 0.016, 0.075, 0.045],
    [0.85, 0.66, 0.48, [0.5, 0, 0, 0.5], 0.045, 0.1, 0.06],
    [1.6, 0.78, 0.34, [0.5, 0.6, 0, 0.1], 0.09, 0.18, 0.32],
    [3.0, 0.88, 0.25, [0.5, 0.6, 0, 0.1], 0.11, 0.22, 0.42],
  ],
};

// Where the joints are, in withers heights: [y, z] in the body's upright plane; and the chest's and the rump's sections where
// the shoulder and the thigh hang inside them (the rings over them in catTrunk; geometry/animal-haunch.js).
const A = {
  zF,
  zH,
  sx: 0.072,
  hx: 0.072,
  shoulder: [0.76, zF + 0.05],
  elbow: [0.5, zF - 0.04],
  wrist: [0.14, zF - 0.01],
  knuckle: [0.045, zF + 0.018],
  pad: [0, zF + 0.045],
  hip: [0.8, zH + 0.12],
  stifle: [0.53, zH + 0.26],
  hock: [0.29, zH - 0.062],
  heel: [0.045, zH + 0.01],
  hindPad: [0, zH + 0.045],
  neck: [0.88, zF + 0.1],
  poll: [1.13, zF + 0.22],
  tail: [
    [0.98, zH - 0.08],
    [0.9, zH - 0.41],
    [0.79, zH - 0.74],
    [0.7, zH - 1.04],
  ],
  chest: { y: 0.735, h: 0.235, w: 0.132, n: 2.2 },
  rump: { y: 0.825, h: 0.2, w: 0.142, n: 2.4 },
};

// A hind leg's thigh as rounded slices (geometry/animal-haunch.js): height, front edge, back edge, half-width, lean, squareness,
// level. Plump, muscled feline thigh emerging smoothly from the rounded rump down to the forward stifle, then tapering into a
// crisp backward-sloping gaskin and Achilles curve to the elevated hock.
const THIGH = [
  [0.94, A.hip[1] + 0.04, A.hip[1] - 0.12, 0, -0.05, 2], // closed inside the upper rump
  [0.83, A.hip[1] + 0.085, A.hip[1] - 0.175, 0.066, -0.026, 2], // rounded upper haunch filling smoothly under the tail root
  [0.69, A.hip[1] + 0.125, A.hip[1] - 0.165, 0.07, -0.016, 2], // plump rounded feline thigh & buttock emerging tangentially from rump
  [A.stifle[0], A.stifle[1] + 0.032, lerp(A.hip[1] - 0.145, A.stifle[1] - 0.09, 0.46), 0.049, -0.004, 2], // smooth rounded stifle
  [
    lerp(A.stifle[0], A.hock[0], 0.4),
    lerp(A.stifle[1], A.hock[1], 0.45) + 0.029,
    lerp(A.stifle[1] - 0.11, A.hock[1] - 0.04, 0.5),
    0.033,
    0,
    2,
  ], // muscular feline gaskin sloping clearly back along the tibia
  [lerp(A.stifle[0], A.hock[0], 0.76), lerp(A.stifle[1], A.hock[1], 0.8) + 0.023, A.hock[1] - 0.034, 0.024, 0, 2], // slender Achilles
];
// A foreleg's shoulder as level slices: supple feline shoulder blade on the narrow ribs, muscular upper arm to the elbow
// against the brisket, tapering smoothly into a slender forearm.
const SHOULDER = [
  [0.93, zF + 0.03, zF - 0.09, 0, -0.042], // closed inside the chest
  [0.85, zF + 0.085, zF - 0.095, 0.04, -0.026],
  [0.74, zF + 0.095, zF - 0.095, 0.044, -0.012], // shoulder joint
  [0.61, zF + 0.06, zF - 0.085, 0.042, -0.004], // muscular upper arm
  [A.elbow[0] + 0.01, A.elbow[1] + 0.048, A.elbow[1] - 0.05, 0.038, 0], // elbow tucked against the chest
  [0.32, lerp(A.elbow[1], A.wrist[1], 0.5) + 0.034, lerp(A.elbow[1], A.wrist[1], 0.5) - 0.038, 0.032, 0], // forearm
];

// Short sleek coat with soft mackerel tabby markings along back, flanks, forehead and tail, and pale bib, belly, chin and paws.
function catCoatOf(L, fbm) {
  const c1 = C(L.c1 ?? 0xb8a68a),
    c2 = C(L.c2 ?? 0x5a4636),
    pale =
      L.c3 !== undefined
        ? C(L.c3)
        : [Math.min(0.92, c1[0] * 0.52 + 0.38), Math.min(0.92, c1[1] * 0.52 + 0.35), Math.min(0.9, c1[2] * 0.52 + 0.3)],
    seed = ((L.c1 ?? 17) % 89) + 5;
  return region => (col, x, y, z, nx, ny) => {
    let stripe = 0,
      light = 0;
    if (region === 0) {
      const dorsal = sstep(0.065, 0.015, Math.abs(x)) * sstep(0.45, 0.88, ny),
        bars = sstep(0.44, 0.88, Math.sin(z * 26 + fbm(z * 5, y * 5, 2, seed) * 2.2) * 0.5 + 0.5) * sstep(-0.04, 0.65, ny);
      stripe = Math.max(dorsal * 0.52, bars * 0.24);
      // the pale belly, and the bib under the short neck
      light = Math.max(sstep(-0.18, -0.8, ny) * 0.68, sstep(0.3, 0.45, z) * sstep(0.95, 0.58, y) * 0.5);
    } else if (region === 1) {
      // the forehead's stripes (in the head's own frame: z from the poll)
      stripe = sstep(0.05, 0.012, Math.abs(x)) * sstep(0.42, 0.85, ny) * sstep(0.16, 0.02, z) * 0.45;
      light = sstep(-0.18, -0.75, ny) * 0.55;
    } else if (region === 2) {
      // the legs: faint bars above, pale toes
      stripe = sstep(0.4, 0.86, Math.sin(z * 60 + y * 20) * 0.5 + 0.5) * sstep(0.1, 0.3, y) * 0.3;
      light = sstep(0.09, 0.03, y) * 0.6;
    } else {
      // the tail: rings along it, dark at the tip (it descends from the rump)
      const along = 1.0 - y;
      stripe = Math.max(
        sstep(0.32, 0.78, Math.sin(along * 36) * 0.5 + 0.5) * sstep(0.1, 0.22, along) * 0.3,
        sstep(0.5, 0.62, along) * 0.58,
      );
    }
    const fine = 0.94 + 0.12 * fbm(z * 14 + x * 9, y * 14, 2, seed + 3);
    for (let i = 0; i < 3; i++) {
      let v = lerp(c1[i], c2[i] * 0.85, stripe);
      v = lerp(v, pale[i], light * (1 - stripe * 0.35));
      col[i] = v * fine;
    }
    col[3] = SLEEK;
  };
}

function catJointsAt(H, headAt) {
  const K = WITHERS,
    at = (x, q) => [x * K, q[0] * K, q[1] * K],
    mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    joints = [];
  joints[BONE.root] = at(0, [0.8, (zF + zH) / 2]);
  joints[BONE.hips] = at(0, [0.86, zH + 0.3]);
  joints[BONE.chest] = at(0, [0.82, zF - 0.2]);
  joints[BONE.neck] = at(0, A.neck);
  joints[BONE.neck2] = at(0, mid(A.neck, A.poll, 0.5));
  joints[BONE.head] = at(0, A.poll);
  joints[BONE.jaw] = headAt(...H.hinge);
  joints[BONE.earL] = headAt(-H.ear.base[0], H.ear.base[1], H.ear.base[2]);
  joints[BONE.earR] = headAt(...H.ear.base);
  joints[BONE.lip] = headAt(...H.lip);
  [-1, 1].forEach((s, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[f] = at(s * A.sx, A.shoulder);
    joints[f + 1] = at(s * A.sx, A.elbow);
    joints[f + 2] = at(s * A.sx, A.wrist);
    joints[f + 3] = at(s * A.sx, A.knuckle);
    joints[h] = at(s * A.hx, A.hip);
    joints[h + 1] = at(s * A.hx, A.stifle);
    joints[h + 2] = at(s * A.hx, A.hock);
    joints[h + 3] = at(s * A.hx, A.heel);
  });
  // the tail's bones along its rest curve, back and down from the rump
  A.tail.forEach((p, i) => (joints[BONE.tail + i] = at(0, p)));
  joints[BONE.crest] = at(0, [1.0, zF]);
  const feet = [at(-A.sx, A.pad), at(A.sx, A.pad), at(-A.hx, A.hindPad), at(A.hx, A.hindPad)];
  return { joints, feet };
}

// The trunk from the round rump over the tucked waist and lithe deep chest (brisket at half the shoulder), then the sleek neck
// meeting the occiput cleanly below the crown so there is no hump behind the ears.
function catTrunk(b, coat, detail) {
  const { chest, rump } = A,
    ring = (z, top, bottom, w, bone, sq = 2.15) => [(top + bottom) / 2, z, w, (top - bottom) / 2, (top - bottom) / 2, bone, sq];
  tube(
    b,
    [
      [0.85, zH - 0.16, 0, 0, 0, 0],
      ring(zH - 0.11, 0.99, 0.71, 0.085, 0, 2.15),
      ring(zH - 0.02, 1.02, 0.64, 0.134, 0, 2.3), // the round rump, highest behind the shoulders
      [rump.y, zH + 0.11, rump.w, rump.h, rump.h, 0.15, rump.n], // the rump's section the thigh hangs inside
      ring(zH + 0.3, 0.985, 0.6, 0.12, 0.5, 2.15), // supple tucked waist behind the ribs
      ring(zH + 0.54, 0.97, 0.505, 0.136, 0.85, 2.15), // lithe feline ribcage, belly at half the shoulder
      ring(zF - 0.28, 0.97, 0.495, 0.136, 0.92, 2.15),
      [chest.y, zF - 0.08, chest.w, chest.h, chest.h, 1, chest.n], // deep narrow chest (brisket at 0.50)
      ring(zF + 0.05, 0.975, 0.6, 0.11, 1.35, 2.1), // smooth breast-to-neck rise
      [0.88, zF + 0.14, 0.094, 0.092, 0.098, 2.2, 2.08], // mid-neck
      [0.96, zF + 0.2, 0.084, 0.08, 0.084, 3.2, 2.05], // upper neck entering occiput below crown
      [1.01, zF + 0.25, 0.072, 0.068, 0.068, 3.9, 2.05], // seated inside back of skull
      [1.01, zF + 0.28, 0, 0, 0, 4],
    ],
    {
      chain: [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
      around: RINGS.trunk[detail][0],
      sub: RINGS.trunk[detail][1],
      coat: coat(0),
    },
  );
}

// A leg as one skin: the shoulder or the thigh (level slices, geometry/animal-haunch.js) from inside the body, then the lower
// leg across its path, and a neat compact round cat paw.
function catLeg(b, coat, detail, s, hind) {
  const f = LEGS[(hind ? 2 : 0) + (s > 0 ? 1 : 0)],
    mix = (P, Q, k) => [P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k],
    at = (P, w, front, back, bone, level = 0) => [P[0], P[1], w, front, back, bone, 2.1, 0, level],
    lower = hind ? A.hock : A.wrist,
    end = hind ? A.heel : A.knuckle,
    S = hind
      ? [
          ...haunchStations(THIGH, { x: A.hx, hip: A.hip[0], stifle: A.stifle[0], hock: A.hock[0] }, A.rump, detail === 0),
          at(lower, 0.024, 0.025, 0.04, 2.5, 1), // crisp backward-pointing hock bending cleanly into the metatarsus
          at(mix(lower, end, 0.52), 0.022, 0.023, 0.025, 3, 0.4),
          at(end, 0.027, 0.028, 0.028, 3),
          [end[0] + 0.008, end[1] - 0.024, 0, 0, 0, 3],
        ]
      : [
          ...haunchStations(SHOULDER, { x: A.sx, hip: A.shoulder[0], stifle: A.elbow[0], hock: A.wrist[0] }, A.chest, detail === 0),
          at(lower, 0.026, 0.026, 0.028, 2.5, 1), // slender feline wrist
          at(mix(lower, end, 0.5), 0.026, 0.026, 0.027, 3, 0.4),
          at(end, 0.029, 0.029, 0.028, 3),
          [end[0] + 0.008, end[1] - 0.024, 0, 0, 0, 3],
        ];
  const x = s * (hind ? A.hx : A.sx),
    z = end[1];
  tube(b, S, {
    x,
    side: s,
    chain: [hind ? BONE.hips : BONE.chest, f, f + 1, f + 2],
    around: RINGS.leg[detail][0],
    sub: RINGS.leg[detail][1],
    coat: coat(2),
    lay: 1,
  });
  // Neat compact round cat paw resting on y = 0, slightly wider than the slender leg, with soft toe contours.
  tube(
    b,
    [
      [0.024, z - 0.028, 0, 0, 0, 0],
      [0.024, z - 0.01, 0.038, 0.024, 0.024, 0, 2.1],
      [0.022, z + 0.022, 0.046, 0.022, 0.022, 0, 2.15],
      [0.018, z + 0.056, 0.042, 0.018, 0.018, 0, 2.15],
      [0.012, z + 0.062, 0, 0, 0, 0],
    ],
    {
      x,
      side: s,
      chain: [f + 3],
      around: RINGS.leg[detail][0],
      sub: RINGS.leg[detail][1],
      coat: coat(2),
      warp: (Q, q, a, v) => {
        const toe = Math.abs(Math.sin(((Q[q] - x) / 0.046) * Math.PI * 2)),
          part = sstep(0.55, 0.9, v) * (1 - toe) * 0.18;
        Q[q + 1] = Math.max(0, Q[q + 1] - (Q[q + 1] - 0.005) * part);
      },
    },
  );
}

// The tail, as long as the body and plush along its length, lying back and down from the rump in a soft curve at rest (the
// bearing raises it with a gentle hook when standing); its hair lies towards the tip.
function catTail(b, coat, detail) {
  const [t0, t1, t2, t3] = A.tail,
    mid = (P, Q, t) => [lerp(P[0], Q[0], t), lerp(P[1], Q[1], t)],
    r = u => 0.048 * (1 - 0.36 * u * u), // plush even feline tail, softly tapered only at the tip
    ring = (p, u, bone) => [...p, r(u), r(u), r(u), bone];
  tube(
    b,
    [
      [t0[0] - 0.02, t0[1] + 0.04, 0, 0, 0, 0], // closed inside the rump
      ring(t0, 0, 0.4),
      ring(mid(t0, t1, 0.5), 0.25, 1),
      ring(t1, 0.5, 1.5),
      ring(mid(t1, t2, 0.5), 0.75, 2),
      ring(t2, 1, 2.5),
      ring(t3, 1.2, 3),
      [t3[0] - 0.03, t3[1] - 0.06, 0, 0, 0, 3],
    ],
    {
      chain: [BONE.hips, BONE.tail, BONE.tail + 1, BONE.tail + 2],
      around: RINGS.tail[detail][0],
      sub: RINGS.tail[detail][1],
      coat: coat(3),
      lay: 1,
    },
  );
}

function catPlan(L) {
  const H = catHeadPlan(L.head ?? 1),
    HM = new THREE.Matrix4()
      .makeTranslation(0, A.poll[0] * WITHERS, A.poll[1] * WITHERS)
      .multiply(new THREE.Matrix4().makeRotationX(H.droop))
      .multiply(new THREE.Matrix4().makeScale(WITHERS, WITHERS, WITHERS));
  return { H, HM };
}

function catParts(L, H, HM, detail, options) {
  const b = new GB(),
    coat = catCoatOf(L, animalNoise(options).fbm);
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  b.M = new THREE.Matrix4().makeScale(WITHERS, WITHERS, WITHERS);
  catTrunk(b, coat, detail);
  for (const s of [-1, 1]) {
    catLeg(b, coat, detail, s, false);
    catLeg(b, coat, detail, s, true);
  }
  catTail(b, coat, detail);
  b.M = HM;
  catHead(b, H, L, coat, detail);
  b.M = null;
  return b.parts(true);
}

/**
 * A house cat's skeleton and head plan (motion/animal-cat-bearing.js poses it; rendering/animal-canine-figure.js binds it when
 * `look.breed === 'cat'`).
 * @param {{ head?: number, tilt?: number }} [L={}] Optional head scale or tilt.
 * @returns {{ rig: object, H: object, HM: THREE.Matrix4, joints: number[][] }}
 */
function catRig(L = {}) {
  const { H, HM } = catPlan(L),
    headAt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(HM).toArray(),
    { joints, feet } = catJointsAt(H, headAt),
    rig = makeRig(joints, feet, CAT_HABITS);
  rig.isCat = true;
  rig.breed = { head: H.size, leer: 0, tilt: L.tilt ?? 0 };
  return { rig, H, HM, joints };
}

/**
 * The arrays of a house cat's two skinned meshes, `[far, near]`, as `geometryOf` (geometry/builder.js) takes them. Arithmetic
 * only, so a worker pool can build them off the main thread.
 * @param {{ c1?: number, c2?: number, c3?: number, eye?: number | number[], head?: number }} [L={}] Coat and eye colours.
 * @param {number} [near=2] Near mesh detail: 2 figure, 1 herd middle skin, 0 far skin for both.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function catBodies(L = {}, near = NEAR, options = NO_ANIMAL_OPTIONS) {
  const { H, HM } = catPlan(L),
    far = catParts(L, H, HM, 0, options);
  return [far, near ? catParts(L, H, HM, near, options) : far];
}

export { CAT_HABITS, WITHERS as CAT_WITHERS, catBodies, catRig };
