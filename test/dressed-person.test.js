import assert from 'node:assert/strict';
import test from 'node:test';
import { armShare, createBuild, downArm } from '../geometry/people/body-build.js';
import { fit, garment } from '../geometry/people/garment-fit.js';
import { createWearer } from '../geometry/people/garment-sew.js';
import { dressedHull } from '../geometry/people/dressed-hull.js';
import { posedHand } from '../geometry/people/hand-form.js';
import { layStrap } from '../geometry/people/figure-straps.js';
import { cloakBones, finished, putOn } from '../geometry/people/garment-finish.js';
import { outfitOf } from '../geometry/people/outfit.js';
import { PATTERNS } from '../geometry/people/wardrobe.js';
import { GARMENTS_TODAY } from '../geometry/people/wardrobe-today.js';
import { createFigureBuilder } from '../index.js';
import { ARM_R, FORE_R, HAND_R, LEG_L, LEG_R, ROOT, SHIN_L, SHIN_R } from '../geometry/bodies/figure-bones.js';
import { handOf } from '../motion/people/figure-fingers.js';
import { FACES } from './person-faces.js';

const { buildBody } = createFigureBuilder({ faces: FACES }),
  FACE = Object.keys(FACES)[0],
  LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', face: FACE },
  ROBE = { ...LOOK, wears: [{ cut: 'robe', colour: 0x445566 }] },
  GREY = 0x808080,
  build = createBuild({ w: 1.05, fem: 0, belly: 0.2, gaunt: 0 }),
  wearer = createWearer(build),
  cutOf = (name, own = {}) => [PATTERNS[name].cut({ fem: 0, ...PATTERNS[name].usual, ...own })].flat();

// The sides of a mesh's triangles that only one of them has, each as its two points.
function openSides(index) {
  const sides = new Map();
  for (let t = 0; t < index.length; t++) {
    const [a, b] = [index[t], index[t % 3 === 2 ? t - 2 : t + 1]],
      key = `${Math.min(a, b)} ${Math.max(a, b)}`;
    sides.set(key, (sides.get(key) || 0) + 1);
  }
  return [...sides].filter(([, n]) => n === 1).map(([key]) => key.split(' ').map(Number));
}

test('what stands at ease is drawn there again by the bones it was hung from', () => {
  const at = Float64Array.of(0.3, 1.3, 0.02, 0.35, 1.05, 0.01, 0.38, 0.85, 0.06),
    bones = [
      [ARM_R, 0.7, ROOT, 0.3],
      [ARM_R, 0.5, FORE_R, 0.5],
      [FORE_R, 0.4, HAND_R, 0.6],
    ],
    hung = build.hung(at, bones);
  bones.forEach((follows, i) => {
    const back = [0, 0, 0];
    for (let n = 0; n < follows.length; n += 2) {
      const m = build.fromBind.get(follows[n]) ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      for (let r = 0; r < 3; r++)
        back[r] +=
          follows[n + 1] * (m[r * 4] * hung[i * 3] + m[r * 4 + 1] * hung[i * 3 + 1] + m[r * 4 + 2] * hung[i * 3 + 2] + m[r * 4 + 3]);
    }
    back.forEach((v, k) => assert.ok(Math.abs(v - at[i * 3 + k]) < 1e-9));
  });
});

test('trousers with a break lie in a fold over the shoe with the hem drawn in under it, and are the same over the knee', () => {
  const { cut, usual } = GARMENTS_TODAY.trousers,
    [plain, broken] = [0, 1].map(breaks =>
      fit(createWearer(build), cut({ fem: 0, ...usual, folds: 0, breaks }), `breaks ${breaks}`, false),
    ),
    // how far from the middle they reach on the whole between two heights of the body
    out = ({ at, base }, from, to) => {
      const xs = [];
      for (let i = 0; i < at.length; i += 3) if (base[i + 1] > from && base[i + 1] < to) xs.push(Math.abs(at[i]));
      return Math.max(...xs);
    };
  const fold = made => out(made, 0.11, 0.14) - out(made, 0.165, 0.19),
    opens = made => out(made, 0, 0.045) - out(made, 0.11, 0.14);
  assert.ok(fold(broken) > fold(plain) + 0.0015, `${fold(broken)} beside ${fold(plain)}`);
  assert.ok(opens(broken) < opens(plain) - 0.0015, `the hem opens by ${opens(broken)}, without a break by ${opens(plain)}`);
  assert.ok(Math.abs(out(broken, 0.6, 0.8) - out(plain, 0.6, 0.8)) < 2e-4);
});

test('a grown body has the proportions of one', () => {
  const { at, net } = wearer;
  let [foot, top, wrist, breadth] = [Infinity, 0, 0, 0];
  for (let i = 0; i < at.length; i += 3) {
    foot = Math.min(foot, at[i + 1]);
    top = Math.max(top, at[i + 1]);
    const arm = armShare(net.at[i], net.at[i + 1], 0);
    if (arm > 0.99) wrist = Math.max(wrist, downArm(net.at[i], net.at[i + 1], 0));
    if (arm > 0.5 && at[i + 1] > 1.36) breadth = Math.max(breadth, Math.abs(at[i]) * 2);
  }
  assert.ok(Math.abs(foot) < 0.02 && top > 1.5);
  assert.ok(breadth > 0.42 && breadth < 0.54, `shoulders ${breadth}`);
  const hand = posedHand(handOf(), handOf().open);
  let tip = 0;
  for (let i = 1; i < hand.at.length; i += 3) tip = Math.min(tip, hand.at[i]);
  assert.ok(tip < -0.76 && tip > -0.88, `the fingers end at the middle of the thigh: ${tip}`);
});

// How far each point of a garment stands off the point of the body it lies over.
const standing = ({ at: worn, homes }, { at, normal }) =>
  Array.from(homes, (h, i) => [0, 1, 2].reduce((sum, k) => sum + (worn[i * 3 + k] - at[h * 3 + k]) * normal[h * 3 + k], 0));

test('cloth lies over the body, the same twice, and a garment is moved to whoever wears it', () => {
  const [cut] = cutOf('tunic'),
    tunic = fit(createWearer(build), cut, 'tunic', true),
    again = fit(createWearer(build), cut, 'tunic', true),
    other = fit(createWearer(createBuild({ w: 1.05 })), cut, 'tunic', true);
  assert.ok(tunic.at.every((v, i) => v === again.at[i]));
  assert.deepEqual(tunic.index, other.index, 'it is the same garment');
  const belly = ({ at }) => at.reduce((most, v, i) => (i % 3 === 2 && at[i - 1] < 1.2 && at[i - 1] > 1 ? Math.max(most, v) : most), 0);
  assert.ok(belly(tunic) > belly(other) + 0.06);
  const within = standing(tunic, wearer).filter(off => off < -0.004).length;
  let longest = 0;
  assert.ok(within < tunic.homes.length * 0.01, `${within} points within the skin`);
  for (let t = 0; t < tunic.index.length; t += 3) {
    const [a, b] = [tunic.index[t] * 3, tunic.index[t + 1] * 3];
    longest = Math.max(longest, Math.hypot(...[0, 1, 2].map(k => tunic.at[a + k] - tunic.at[b + k])));
  }
  assert.ok(longest < 0.18, `a thread of ${longest} m`);
});

test('what is put on over another thing lies outside it', () => {
  const someone = createWearer(createBuild({ w: 1.26, belly: 0.17 })),
    [shirt, coat] = ['shirt', 'coat'].map(name => fit(someone, cutOf(name)[0], name, false)),
    under = new Map(standing(shirt, someone).map((off, i) => [shirt.homes[i], off])),
    over = standing(coat, someone);
  let [all, through] = [0, 0];
  for (let i = 0; i < over.length; i++) {
    const home = coat.homes[i];
    // below the belt cloth hangs clear of the legs and is not measured from them
    if (!under.has(home) || coat.base[i * 3 + 1] < 1.1) continue;
    all++;
    if (over[i] < under.get(home)) through++;
  }
  assert.ok(all > 200 && through < all * 0.02, `${through} of ${all}`);
});

test('no breeches show through the skirts over them, on whoever wears both', () => {
  for (const [fem, w, name, hem] of [
    [0, 0.95, 'shirt', 0.8],
    [0, 1.25, 'tunic', 0.74],
    [1, 0.95, 'tunic', 0.6],
  ]) {
    const own = createWearer(createBuild({ w, fem, belly: 0, gaunt: 0 })),
      put = (cut, more, over) => fit(own, PATTERNS[cut].cut({ fem, ...PATTERNS[cut].usual, ...more }), `legs ${cut} ${fem}`, false, over),
      hose = put('hose', {}, []),
      skirt = put(name, { hem }, [hose]),
      legs = dressedHull([hose.at.filter((_, k) => hose.base[k - (k % 3) + 1] < 1)]);
    let [least, seen] = [Infinity, 0];
    for (let t = 0; t < skirt.index.length; t += 3) {
      const [x, y, z] = [0, 1, 2].map(k => [0, 1, 2].reduce((sum, n) => sum + skirt.at[skirt.index[t + n] * 3 + k], 0) / 3),
        i = skirt.index[t] * 3;
      if (y > 0.96 || armShare(skirt.base[i], skirt.base[i + 1], fem) > 0) continue;
      const [out, reach] = legs.from(x, y, z);
      least = Math.min(least, out - reach);
      seen++;
    }
    assert.ok(seen > 200 && least > -0.0015, `${name} ${fem} ${w}: ${least} of ${seen}`);
  }
});

test('an outfit is worked out once for all who wear it, in whatever colours', () => {
  const hose = { cut: 'hose', colour: GREY },
    robe = { cut: 'robe', colour: GREY },
    first = outfitOf([hose, robe], 0, 1, 1);
  assert.equal(outfitOf([hose, { ...robe, colour: 0x112233 }], 0, 1, 1), first);
  assert.notEqual(outfitOf([hose, { ...robe, hem: 0.3 }], 0, 1, 1), first);
  assert.notEqual(outfitOf([hose, robe], 1, 1, 1), first);
  // the robe hides the thighs, and what of the hose it hides is not drawn
  assert.ok(first.pieces[0].seen.length < outfitOf([hose], 0, 1, 1).pieces[0].seen.length);
});

test('a taut skin round someone holds all of them, and spans what is hollow', () => {
  const { reach, onto, touch } = dressedHull([wearer.at]),
    way = new Float64Array(3);
  let out = 0;
  for (let i = 0; i < wearer.at.length; i += 3) if (touch(...wearer.at.subarray(i, i + 3), way) > 0.02) out++;
  assert.equal(out, 0);
  // between a hanging arm and the side there is nothing, but the skin passes over it
  assert.ok(reach(1.1, Math.PI / 2) > 0.24);
  const on = onto([0.05, 1.2, 0]);
  assert.ok(Math.abs(touch(...on, way)) < 0.004);
});

test('a robe is whole from the belt to its hem, and goes with both legs', () => {
  const { parts } = buildBody(ROBE, 7, 0),
    { position, index, aTag, skinIndex, skinWeight } = parts,
    cloth = [];
  for (let t = 0; t < index.length; t += 3) if (aTag[index[t]] < 0) cloth.push(index[t], index[t + 1], index[t + 2]);
  const cracks = openSides(cloth).filter(side => side.every(i => position[i * 3 + 1] > 0.2 && position[i * 3 + 1] < 0.7));
  assert.equal(cracks.length, 0);
  let [sum, most] = [0, 0];
  for (const i of new Set(cloth)) {
    const y = position[i * 3 + 1];
    if (y < 0.1 || y > 0.8 || position[i * 3 + 2] < 0.05 || Math.abs(position[i * 3]) > 0.02) continue;
    const share = [0, 1, 2, 3].map(k => (skinIndex[i * 4 + k] === LEG_L || skinIndex[i * 4 + k] === SHIN_L ? skinWeight[i * 4 + k] : 0));
    const right = [0, 1, 2, 3].map(k => (skinIndex[i * 4 + k] === LEG_R || skinIndex[i * 4 + k] === SHIN_R ? skinWeight[i * 4 + k] : 0));
    const [l, r] = [share, right].map(list => list.reduce((a, b) => a + b, 0));
    sum++;
    most = Math.max(most, Math.abs(l - r) / 255);
  }
  assert.ok(sum > 5 && most < 0.6, `in the middle it leans ${most} to one leg`);
});

test('what is worn under other things is left out where they hide it, and a sword lies on the cloak it is slung over', () => {
  const hose = { cut: 'hose', colour: GREY },
    shown = wears => buildBody({ ...LOOK, wears }, 7, 1).parts.index.length;
  assert.ok(shown([hose, { cut: 'robe', colour: GREY }]) < shown([hose]) + shown([{ cut: 'robe', colour: GREY }]));
  const slung = { ...LOOK, item: 'axe', cloak: 1, wears: [{ cut: 'tunic', colour: GREY }] },
    behind = look => buildBody(look, 7, 0).sheaths.hands[0].frame[14];
  const bare = behind(slung),
    cloaked = behind({ ...slung, wears: [...slung.wears, { cut: 'cloak', colour: GREY }] });
  assert.ok(bare < -0.08 && cloaked < bare, `${bare} ${cloaked}`);
  assert.ok(cloaked > -0.32, `it does not hang in the air: ${cloaked}`);
});

test('a hem is turned back along its own cloth, and does not come out through it over a shoulder', () => {
  for (const fem of [0, 1]) {
    const hung = garment(PATTERNS.tunic.cut({ fem, ...PATTERNS.tunic.usual }), fem, `hem ${fem}`, false),
      { kept, rims } = finished(hung, { seen: hung.index, thin: null, bones: () => [ROOT, 1], hems: true });
    assert.ok(rims.length > 400);
    for (let r = 0; r < rims.length; r += 4) {
      assert.ok(hung.edge[kept[rims[r]]], 'on the edge');
      assert.notEqual(rims[r + 3], rims[r], 'with cloth further in');
    }
  }
});

test('studs, buttons and a clasp are fastened to cloth, and only near', () => {
  const plain = [
      { cut: 'jack', colour: GREY },
      { cut: 'waistcoat', colour: GREY },
    ],
    dotted = [
      { ...plain[0], studs: GREY },
      { ...plain[1], buttons: GREY },
    ],
    count = (wears, lod) => buildBody({ ...LOOK, wears }, 7, lod).parts.index.length / 3;
  assert.ok(count(dotted, 0) > count(plain, 0) + 200);
  assert.equal(count(dotted, 1), count(plain, 1));
});

test('charms hang at the neck and the belt, and a kerchief from a cuff, only near', () => {
  const plain = [
      { cut: 'jack', colour: GREY },
      { cut: 'coat', colour: GREY },
      { cut: 'belt', colour: GREY },
    ],
    decked = [plain[0], { ...plain[1], kerchief: GREY }, { ...plain[2], charms: true }],
    made = (wears, lod) => buildBody({ ...LOOK, wears }, 7, lod).parts,
    [bare, near] = [made(plain, 0), made(decked, 0)];
  assert.ok(near.index.length / 3 > bare.index.length / 3 + 500);
  assert.equal(made(decked, 1).index.length, made(plain, 1).index.length);
});

test('a cloak passes from its front to its back without a step, down to the ground', () => {
  const share = (x, y, z) => {
    const follows = new Map(),
      list = cloakBones(x, y, z, 0.19);
    for (let n = 0; n < list.length; n += 2) follows.set(list[n], list[n + 1]);
    return follows;
  };
  for (const x of [0.2, 0.28, 0.4])
    for (let y = 0.2; y < 1.4; y += 0.1)
      for (let z = -0.1; z < 0.1; z += 0.004) {
        const [here, next] = [share(x, y, z), share(x, y, z + 0.004)];
        for (const bone of new Set([...here.keys(), ...next.keys()])) {
          const step = Math.abs((here.get(bone) ?? 0) - (next.get(bone) ?? 0));
          assert.ok(step < 0.15, `${step} at ${x} ${y} ${z}`);
        }
      }
});

test('a cloak on someone broad faces outward all over, as it hangs', () => {
  const broad = createBuild({ w: 1.5, fem: 0, belly: 0.13, gaunt: 0 }),
    cut = PATTERNS.cloak.cut({ fem: 0, hem: 0.36, open: [0.4, 1.9, 1.75] }),
    cloak = fit(createWearer(broad), cut, 'cloak', true),
    hung = garment(cut, 0, 'cloak', true),
    finish = finished(hung, { seen: hung.index, thin: null, bones: (base, at) => cloakBones(...at, broad.sx), hems: false }),
    points = [],
    body = {
      count: 0,
      raw(x, y, z, nx, ny, nz, r, g, b, bone, other, share) {
        points.push({ p: [x, y, z], n: [nx, ny, nz], follows: [bone, share, other, 1 - share] });
      },
      third(bone, share, fourth, last) {
        const at = points.at(-1).follows;
        [at[1], at[3]] = [at[1] * (1 - share - last), at[3] * (1 - share - last)];
        at.push(bone, share, fourth ?? bone, last);
      },
      triangles: (first, corners) => (body.corners = corners),
    };
  putOn(body, cloak, broad, finish, { colour: [1, 1, 1], tag: 0, thick: 0 });
  // drawn as the skin draws it: its points and the way they face through the same blend of bones
  const through = ({ follows }, v, w) => {
    const out = [0, 0, 0];
    for (let n = 0; n < follows.length; n += 2) {
      const m = broad.fromBind.get(follows[n]) ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      for (let r = 0; r < 3; r++)
        out[r] += follows[n + 1] * (m[r * 4] * v[0] + m[r * 4 + 1] * v[1] + m[r * 4 + 2] * v[2] + m[r * 4 + 3] * w);
    }
    return out;
  };
  let [behind, inward] = [0, 0];
  for (let t = 0; t < body.corners.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => points[body.corners[t + k]]),
      [p, q, s] = [a, b, c].map(point => through(point, point.p, 1)),
      [e, f] = [q, s].map(v => v.map((d, k) => d - p[k])),
      face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      way = through(a, a.n, 0);
    if (p[2] > -0.05) continue;
    behind++;
    if (face[0] * way[0] + face[1] * way[1] + face[2] * way[2] < 0) inward++;
  }
  assert.ok(behind > 100);
  assert.ok(inward <= behind * 0.01, `${inward} of ${behind}`);
});

test('a belt leans out over the hips and in under a belly', () => {
  const body = { count: 0, tv: 0, raw() {}, triangles() {} },
    strap = { at: [0, 1.0, 0], tilt: [0, 1, 0], wide: 0.06, thick: 0.004, colour: [1, 1, 1], tag: 0 },
    leans = belly => {
      const line = layStrap(body, createWearer(createBuild({ w: 1.05, fem: 0, belly, gaunt: 0 })), strap, false);
      return [0, 1, 2].map(quarter => line[(quarter * line.length) / 4].lean); // before, at the side, behind
    };
  const lean = leans(0);
  assert.ok(lean[1] < -0.005 && lean[2] < -0.005 && lean[2] > -0.03, `${lean}`);
  assert.ok(leans(0.2)[0] > 0.01);
});
