import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { crowdHead } from '../geometry/people/crowd-head.js';
import { acrossEar } from '../geometry/people/ear-form.js';
import { buildTodaysLook, todaysBodies, todaysCrowd, todaysHead } from '../geometry/people/crowd-today.js';
import { CROWD_CHEST } from '../geometry/people/crowd-weld.js';
import { clearOfFace, pressedBy, underCloth } from '../geometry/people/headwear-today.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { HAIR_THIN } from '../geometry/people/hair-tags.js';
import { VEIL } from '../geometry/people/scarves-today.js';
import { peoplesOf, wardrobeOf } from '../geometry/people/peoples-today.js';
import { habitAt } from '../motion/people/crowd-idle.js';
import { personToday } from './posed-people.js';
import { crowdFaceAt, crowdFace } from '../motion/crowds/crowd-face.js';
import { TAG_STEPS } from '../geometry/bodies/garment-tags.js';
import { FORE_L, HEAD, LEG_L, LEG_R, ROOT, SHIN_L, SHIN_R, SHOULDERS } from '../geometry/bodies/figure-bones.js';

const CAP_TOP = 1.812, // metres
  MIDDLE = 1.665, // the height of the middle of the sculpted head
  SKIN = 2, // the weld's palette: what is dyed as skin
  [LEFT, RIGHT] = [13, 14]; // the hands' bones

let buildBody, looks;
const built = new Map();
const seedOf = name => 481 + TODAY_LOOKS.findIndex(look => look.name === name) * 29;
const figuresOf = name => {
  if (!built.has(name)) built.set(name, buildTodaysLook(buildBody, looks.get(name), seedOf(name)).figures);
  return built.get(name);
};
before(() => {
  buildBody = todaysBodies();
  looks = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks);
});

// The points of a figure that pass a test of [x, y, z], palette and first bone.
function pointsOf({ position, aPalette, aJoints }, wanted) {
  const out = [];
  for (let i = 0; i < aPalette.length; i++) {
    const at = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    if (wanted(at, aPalette[i], aJoints[i * 2])) out.push(at);
  }
  return out;
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nearest = (from, to) => Math.min(...from.map(a => Math.min(...to.map(b => apart(a, b)))));

test('no skin is left under what is worn, where a stride or a chair would bring it through', () => {
  // the hips, thighs and shins of who wears trousers are cloth alone, and the breast's skin ends a hand under the neck
  for (const name of ['tee', 'suit', 'texting', 'worker']) {
    const [near] = figuresOf(name),
      legs = pointsOf(near, (_at, palette, bone) => palette === SKIN && [ROOT, LEG_L, LEG_R, SHIN_L, SHIN_R].includes(bone)),
      breast = pointsOf(near, ([x, y], palette, bone) => palette === SKIN && bone === CROWD_CHEST && y < 1.15);
    assert.equal(
      legs.length + breast.length,
      0,
      `${name}: ${legs.length} points of skin in the trousers, ${breast.length} under the shirt`,
    );
  }
});

test('under shorts the shins are bare down to the shoe, at every level of detail', () => {
  const inShorts = new Map(todaysCrowd({ looks: STUDENT_LOOKS }).looks).get('shorts and ponytail'),
    { figures } = buildTodaysLook(buildBody, inShorts, 7);
  figures.slice(0, 2).forEach((figure, level) => {
    for (const bone of [SHIN_L, SHIN_R]) {
      const heights = pointsOf(figure, (_at, palette, joint) => palette === SKIN && joint === bone).map(([, y]) => y);
      assert.ok(
        Math.min(...heights) < 0.2 && Math.max(...heights) > 0.4,
        `level ${level}: ${Math.min(...heights)} to ${Math.max(...heights)}`,
      );
    }
  });
});

test('a neck is closed: cloth lies within two centimetres of the skin all round it', () => {
  for (const name of ['tee', 'student', 'caller', 'texting']) {
    const [near] = figuresOf(name),
      skin = pointsOf(
        near,
        ([x, y], palette, bone) => palette === SKIN && y > 1.4 && y < 1.6 && Math.abs(x) < 0.12 && bone !== LEFT && bone !== RIGHT,
      ),
      cloth = pointsOf(near, ([x, y], palette) => palette !== SKIN && y > 1.4 && y < 1.6 && Math.abs(x) < 0.14);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2,
        there = ([x, , z]) => Math.abs(((Math.atan2(x, z + 0.02) - a + Math.PI * 5) % (Math.PI * 2)) - Math.PI) < 0.3,
        [own, over] = [skin.filter(there), cloth.filter(there)];
      if (!own.length) continue; // (a rolled neck hides it)
      assert.ok(over.length, `${name}: no cloth at the neck at ${a.toFixed(1)}`);
      assert.ok(nearest(own, over) < 0.02, `${name}: the neck stands open at ${a.toFixed(1)}`);
    }
  }
});

test('a cuff closes on the wrist, and the wrist goes on into it', () => {
  for (const name of ['suit', 'texting', 'rucksack'])
    for (const side of [-1, 1]) {
      const [near] = figuresOf(name),
        skin = pointsOf(near, ([x, y], palette) => palette === SKIN && x * side > 0.1 && y < 1),
        cloth = pointsOf(near, ([x, y], palette, bone) => palette !== SKIN && x * side > 0.1 && y < 1 && [3, 5].includes(bone)),
        end = Math.min(...cloth.map(([, y]) => y));
      assert.ok(Math.max(...skin.map(([, y]) => y)) > end + 0.004, `${name}: a gap between hand and sleeve`);
      const mouth = cloth.filter(([, y]) => y < end + 0.02);
      assert.ok(nearest(mouth, skin) < 0.02, `${name}: the sleeve stands off the wrist`);
    }
});

test('a hand ends at the wrist, so that none of it comes through a sleeve as it is bent', () => {
  const highest = name =>
    Math.max(...pointsOf(figuresOf(name)[0], (_at, palette, bone) => palette === SKIN && bone === RIGHT).map(([, y]) => y));
  for (const name of ['tee', 'worker', 'suit', 'texting']) assert.ok(highest(name) < 0.82, `${name}: up to ${highest(name)} m`);
});

test('a hand is within two centimetres of what it holds', () => {
  for (const [name, bone, high] of [
    ['shopper', LEFT, 0],
    ['suit', LEFT, 0],
    ['caller', RIGHT, 0],
  ]) {
    const [near] = figuresOf(name),
      own = pointsOf(near, (_at, palette, joint) => palette === SKIN && joint === bone),
      held = pointsOf(near, ([, y], palette, joint) => palette !== SKIN && joint === bone && y > high && y < SHOULDERS - 0.6);
    assert.ok(held.length, `${name} holds nothing`);
    assert.ok(nearest(own, held) < 0.02, `${name}: the hand does not touch it`);
    // and the fingers go round it: some of the hand to either side
    const middle = held.toSorted((a, b) => b[1] - a[1])[0];
    if (name === 'caller') continue; // (whose telephone lies on the flat of the hand)
    assert.ok(own.some(([x]) => x > middle[0]) && own.some(([x]) => x < middle[0]), `${name}: it lies beside the hand`);
  }
});

test('shoes stand on the ground', () => {
  for (const name of ['tee', 'suit', 'skirt', 'worker', 'dress'])
    for (const figure of figuresOf(name)) {
      const low = Math.min(...pointsOf(figure, () => true).map(([, y]) => y));
      assert.ok(Math.abs(low) < 0.012, `${name} stands ${low} m off the ground`);
    }
});

// How many of a figure's triangles the first of its look's people is drawn with: what only others wear is hidden (crowd-either.js).
const seenOf = ({ index, aPalette }) => index.filter((v, i) => i % 3 === 0 && !((aPalette[v] >> 3) & 1)).length;

test('people are drawn in fewer triangles the farther off they are', () => {
  for (const name of ['tee', 'overcoat', 'aunt']) {
    const [near, middling, far] = figuresOf(name).map(seenOf);
    // (a coat with its folded collar and a wound scarf over a shirt with another is the most there is)
    assert.ok(near < 42000 && middling < 6500 && far < 3300, `${name}: ${near}, ${middling}, ${far}`);
    // and what the four who wear it choose among is their heads: the clothes are there once
    const [all, , afar] = figuresOf(name).map(({ index }) => index.length / 3);
    assert.ok(all < near + 3 * 9500 && afar < far + 3 * 1350, `${name}: ${all} for ${near}, ${afar} for ${far}`);
  }
});

test('a skirt goes with both thighs: what follows more than two bones keeps them', () => {
  const [near] = figuresOf('dress');
  assert.equal(near.aMore.length, near.aPalette.length * 4);
  const more = near.aMore.filter((_, i) => i % 4 === 2 && near.aMore[i] > 0).length;
  assert.ok(more > 100, `${more} points follow a third bone`);
  assert.ok(near.aJoints.some(bone => bone === CROWD_CHEST));
});

test('a near head is whole, ends at the throat, and its hair stays under what is worn over it', () => {
  const look = looks.get('old hand'),
    head = crowdHead(buildBody, look, 5, { press: pressedBy(look) });
  for (const { flesh, hair, shade, hairShade } of [head])
    for (const [skin, corners] of [
      [flesh, flesh.index],
      [flesh, shade],
      [hair, hair.index],
      [hair, hairShade],
    ]) {
      assert.ok(corners.length && corners.length % 3 === 0);
      const most = corners.reduce((high, corner) => Math.max(high, corner), 0);
      assert.ok(most < skin.position.length / 3);
      assert.ok(skin.position.every(Number.isFinite));
    }
  assert.ok(head.from > 1.2 && head.from < SHOULDERS, `the body's own skin ends at ${head.from}`);
  // the cap is 8.9 cm to either side of the middle at its rim, and 10.4 before and behind it
  const outside = ({ hair: { position } }) => {
    let n = 0;
    for (let i = 0; i < position.length; i += 3)
      if (position[i + 1] > 1.73 && Math.hypot(position[i] / 0.0885, position[i + 2] / 0.104) > 1.03) n++;
      else if (position[i + 1] > CAP_TOP) n++;
    return n;
  };
  const curly = { ...looks.get('worker'), hairStyle: 'curls' };
  assert.ok(outside(crowdHead(buildBody, curly, 5)) > 0, 'curls lie flat by themselves');
  for (const worn of [looks.get('worker'), curly])
    assert.equal(outside(crowdHead(buildBody, worn, 5, { press: pressedBy(worn) })), 0, `${worn.hairStyle}: hair through the cap`);
  const veiled = underCloth(looks.get('veiled'));
  assert.ok(veiled.hood && !underCloth(look).hood);
});

test('a head is covered at every distance: a cap lies on the head of the farther bodies too', () => {
  for (const [level, figure] of figuresOf('worker').entries()) {
    const cap = pointsOf(figure, ([, y], palette, bone) => bone === HEAD && palette !== SKIN && palette !== 3 && y > 1.7),
      hair = pointsOf(figure, ([, y], palette, bone) => bone === HEAD && palette === 3 && y > 1.72);
    assert.ok(cap.length > 20, `level ${level} has no cap`);
    const top = Math.max(...cap.map(([, y]) => y));
    for (const [, y] of hair) assert.ok(y < top, `level ${level}: hair over the cap`);
  }
});

test('eyes go to what is looked at, blink, and lie on the glass of a telephone', () => {
  const face = crowdFace(),
    figure = { ph: 1.3 };
  let shut = 0;
  for (let t = 0; t < 20; t += 0.05) if (crowdFaceAt(figure, t, { rest: 0.1 }, face).lids > 0.8) shut++;
  assert.ok(shut > 4 && shut < 60, `${shut} of 400 moments with shut eyes`);
  assert.ok(crowdFaceAt({ ph: 1.3, heed: 1, heedYaw: 0.3 }, 1, {}, face).eyeYaw > 0.25);
  assert.ok(crowdFaceAt(figure, 1, { focus: 'phone' }, face).eyePitch > 0.2);
  let open = 0;
  for (let t = 0; t < 40; t += 0.05) open = Math.max(open, crowdFaceAt(figure, t, { focus: 'talk' }, face).jaw);
  assert.ok(open > 0.02, 'nobody opens their mouth to talk');
});

test('a city, a season and a quarter have their own wardrobe', () => {
  const names = o => wardrobeOf(o).map(({ name }) => name);
  assert.ok(names({ city: 'turkish' }).includes('veiled') && !names({ city: 'american', most: 16 }).includes('veiled'));
  assert.ok(names({ season: 'warm' }).includes('dress') && !names({ season: 'cold' }).includes('dress'));
  assert.ok(names({ season: 'cold' }).includes('long coat') && !names({ season: 'warm' }).includes('long coat'));
  for (const most of [6, 12]) {
    const chosen = wardrobeOf({ most });
    assert.equal(chosen.length, most);
    assert.ok(
      chosen.some(({ does }) => does.includes('cycle')),
      'nobody rides',
    );
  }
  const old = o => wardrobeOf({ most: 12, ...o }).filter(({ age }) => age > 0.7).length;
  assert.ok(old({ ages: { old: 3 } }) > old({ ages: { old: 0.1 } }));
  assert.ok(names({ season: 'wet' }).includes('in the rain') && !names({ season: 'cool' }).includes('in the rain'));
  // every part of a street can be played in either
  for (const city of ['american', 'turkish'])
    for (const season of ['warm', 'cool', 'cold', 'wet'])
      for (const role of ['walk', 'wait', 'talk', 'phone', 'shop', 'sit', 'cycle', 'dog'])
        assert.ok(
          wardrobeOf({ city, season }).some(({ does }) => does.includes(role)),
          `${city}, ${season}: nobody to ${role}`,
        );
  for (const city of [undefined, 'american', 'turkish']) assert.ok(Math.abs(peoplesOf(city).at(-1).share - 1) < 1e-9);
});

test('a place says how many of each people it has', () => {
  const [blond, fair, olive, , , last] = peoplesOf({ blond: 1, fair: 2, olive: 1 }).map(({ share }) => share);
  assert.deepEqual([blond, fair, olive, last], [0.25, 0.75, 1, 1]);
  assert.equal(peoplesOf('turkish')[0].share, 0); // a city's own people stay as they are
});

// A figure's phase at which they have a habit of the hands at clock t (crowd-idle.js), and are not on their way to another.
function phaseOf(habit, t) {
  for (let ph = 0; ph < 200; ph += 0.37) {
    const [from, to, share] = habitAt(t, ph, [0, 0, 0]);
    if (from === habit && (to === habit || share === 0)) return ph;
  }
  throw new Error(`nobody has habit ${habit}`);
}

test('hands clasped behind, before, folded or at the belt stay outside the clothes, on a slim body and a broad one', () => {
  for (const name of ['tee', 'suit', 'veiled', 'stout']) {
    const { near, pose } = personToday(buildBody, name);
    for (const habit of [1, 2, 3, 4]) {
      const at = pose({ ph: phaseOf(habit, 9), t: 9, focus: 'wait' }),
        cloth = [],
        hands = [];
      for (let i = 0; i < near.aPalette.length; i++) {
        const bone = near.aJoints[i * 2],
          point = at.subarray(i * 3, i * 3 + 3);
        if (near.aPalette[i] === SKIN && (bone === LEFT || bone === RIGHT) && near.position[i * 3 + 1] < 0.8) hands.push(point);
        else if (near.aPalette[i] !== SKIN && [ROOT, CROWD_CHEST, LEG_L, LEG_R].includes(bone)) cloth.push(point);
      }
      let inside = 0;
      for (const [x, y, z] of hands) {
        const round = cloth.filter(([, high]) => Math.abs(high - y) < 0.02);
        if (round.length < 8) continue;
        const middle = [0, 2].map(k => (Math.min(...round.map(p => p[k])) + Math.max(...round.map(p => p[k]))) / 2),
          way = Math.atan2(x - middle[0], z - middle[1]),
          same = round
            .filter(p => Math.abs(((Math.atan2(p[0] - middle[0], p[2] - middle[1]) - way + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.16)
            .map(p => Math.hypot(p[0] - middle[0], p[2] - middle[1]));
        if (same.length && Math.max(...same) - Math.hypot(x - middle[0], z - middle[1]) > 0.012) inside++;
      }
      assert.ok(
        inside < hands.length * 0.06,
        `${name}, habit ${habit}: ${inside} of ${hands.length} points of the hands are in the clothes`,
      );
    }
  }
});

test("a broad one's hands are on their wrists", () => {
  for (const name of ['stout', 'tee']) {
    const { near, pose } = personToday(buildBody, name),
      at = pose({ ph: 1, t: 9, focus: 'sell' }),
      own = i => near.aPalette[i] === SKIN,
      all = Array.from({ length: near.aPalette.length }, (_, i) => i).filter(own),
      point = i => at.subarray(i * 3, i * 3 + 3),
      arm = all.filter(i => near.aJoints[i * 2] === FORE_L && near.position[i * 3 + 1] < 0.85).map(point),
      hand = all.filter(i => near.aJoints[i * 2] === LEFT && near.position[i * 3 + 1] > 0.79).map(point);
    assert.ok(nearest(arm, hand) < 0.02, `${name}: the hand is ${nearest(arm, hand)} m off the arm`);
  }
});

test('a hood thrown back hangs behind the neck as a bag, off the back and not into it', () => {
  const [hooded] = figuresOf('hooded'),
    plain = buildTodaysLook(buildBody, { ...looks.get('hooded'), wears: looks.get('tee').wears }, seedOf('hooded')).figures[0],
    behind = figure => pointsOf(figure, ([x, y, z], palette) => palette !== SKIN && Math.abs(x) < 0.03 && y > 1.3 && y < 1.42 && z < 0),
    farthest = figure => Math.min(...behind(figure).map(([, , z]) => z));
  assert.ok(farthest(hooded) < farthest(plain) - 0.03, `${farthest(hooded)} m behind, ${farthest(plain)} without one`);
});

test('women of today stand shorter than men, and whoever rides is of the bicycle’s size', () => {
  const grown = TODAY_LOOKS.filter(({ child }) => !child),
    heights = fem => grown.filter(look => !!look.fem === fem && !look.does.includes('cycle')).map(({ h = 1 }) => h),
    mean = list => list.reduce((sum, h) => sum + h, 0) / list.length;
  const share = mean(heights(true)) / mean(heights(false));
  assert.ok(share > 0.9 && share < 0.95, `${share}`);
  for (const { does, h = 1 } of grown) if (does.includes('cycle')) assert.equal(h, 1);
});

test("a crowd's hair and skin are not mixed where the hair thins out: each takes its wearer's own color, and no pale grey is left", () => {
  const { figures } = buildTodaysLook(buildBody, { ...looks.get('shopper'), skin: 0xededed, hair: 0x0000e7 }, 5); // (the marks a crowd is dyed by)
  for (const { position, color, aPalette } of figures) {
    const pale = aPalette.findIndex((slot, i) => {
      const [red, green, blue] = color.subarray(i * 3, i * 3 + 3);
      return position[i * 3 + 1] > 1.6 && !(slot & 7) && blue > red + 12 && Math.abs(red - green) < 12;
    });
    assert.equal(pale, -1, `point ${pale}: ${color.subarray(pale * 3, pale * 3 + 3)}`);
  }
});

test('so many of a town have an umbrella with them as it is told, and nobody whose hands are full', () => {
  const holds = look => look.has?.some(([thing]) => thing === 'umbrella') ?? false,
    share = umbrellas => {
      const looks = wardrobeOf({ city: 'american', season: 'cool', umbrellas });
      return looks.filter(holds).reduce((sum, { weight }) => sum + weight, 0) / looks.reduce((sum, { weight }) => sum + weight, 0);
    };
  assert.equal(share(0), 0);
  assert.ok(Math.abs(share(0.3) - 0.3) < 0.08, `${share(0.3)} of them`);
  assert.ok(share(1) > share(0.3));
  for (const { has, child } of wardrobeOf({ city: 'american', season: 'cool', umbrellas: 1 }).filter(holds)) {
    assert.ok(!child);
    assert.ok(!has.some(([thing]) => ['cup', 'phone', 'stick', 'pram', 'strap', 'furled umbrella'].includes(thing)), `${has}`);
  }
});

test('the rims of glasses stand clear of a face’s own brow and cheeks', () => {
  for (const seed of [1, 4, 9]) {
    const { parts, eyeP } = buildBody({ person: {}, garb: 'tunic', wears: [], c1: 0, skin: 0xc99a7b, hair: 0x2d2420 }, seed, 3),
      [x, y, z] = clearOfFace(parts.position, eyeP);
    assert.deepEqual([x, y], [eyeP[0], eyeP[1]]);
    assert.ok(z > eyeP[2] + 0.001 && z < eyeP[2] + 0.0125, `${z - eyeP[2]} m further forward`);
  }
});

test('under a headscarf the head lies inside the cloth behind its edge, for every face, and the chin over it', () => {
  const { either, ...look } = looks.get('veiled');
  for (const person of either[0]) {
    const { flesh } = todaysHead(buildBody, { ...look, ...person }, 5),
      { position } = flesh,
      [, y0, z0] = VEIL.middle;
    let chin = Infinity;
    for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = [position[i], position[i + 1] - y0, position[i + 2] - z0];
      if (z > 0.075 && Math.abs(x) < 0.01) chin = Math.min(chin, y + y0);
      if (y > 0 && z < 0) assert.ok(Math.hypot(x / VEIL.half[0], y / VEIL.half[1], z / VEIL.half[2]) < 0.9, `${[x, y, z]}`);
    }
    assert.ok(chin < 1.58 && chin > 1.53, `${chin}`);
  }
});

test('the cloth of a headscarf keeps its place on the body too, over the head that is pressed under it', () => {
  const [{ position, aTag }] = figuresOf('veiled'),
    [, y0, z0] = VEIL.middle,
    // how far out the points on the back of the crown lie, 1 on the scarf's own form: of the head, and of what is worn (tagged below nothing)
    [head, cloth] = [[], []];
  for (let i = 0; i < aTag.length; i++) {
    const [x, y, z] = [position[i * 3], position[i * 3 + 1] - y0, position[i * 3 + 2] - z0];
    if (y > 0.05 && z < -0.02) (aTag[i] < 0 ? cloth : head).push(Math.hypot(x / VEIL.half[0], y / VEIL.half[1], z / VEIL.half[2]));
  }
  assert.ok(cloth.length > 20 && head.length > 20, `${cloth.length} points of cloth, ${head.length} of the head`);
  assert.ok(Math.min(...cloth) > Math.max(...head) + 0.04, `cloth from ${Math.min(...cloth)}, the head to ${Math.max(...head)}`);
});

test('hair cut round the ears leaves them free, and hair that hangs over them does not', () => {
  const across = hairStyle => {
    const { hair } = todaysHead(buildBody, { person: {}, garb: 'tunic', wears: [], c1: 0, skin: 0xc99a7b, hair: 0x2d2420, hairStyle }, 5),
      { position } = hair;
    let many = 0;
    for (let i = 0; i < position.length; i += 3)
      if (acrossEar([position[i] * 1000, (position[i + 1] - MIDDLE) * 1000, position[i + 2] * 1000])) many++;
    return many / (position.length / 3);
  };
  assert.ok(across('crew') < 0.01, `${across('crew')}`);
  assert.ok(across('lob') > 0.02, `${across('lob')}`);
});

test('whoever is given a skin has it on their brow and neck, on every body they are drawn as', () => {
  const middle = list => list.sort((a, b) => a - b)[list.length >> 1],
    LEAST = { brow: 0.93, neck: 0.75 }, // of the skin given: a neck stands in the shade of the head over it,
    HUE = 0.06; // and either is of no other hue: how far apart red, green and blue may be
  // as a crowd has its bodies built: a skin all but white, which is then dyed with each one's own (crowd-batches.js)
  const { figures } = buildTodaysLook(buildBody, { ...looks.get('tee'), skin: 0xededed }, seedOf('tee'));
  for (const [lod, { position, color, aPalette }] of figures.entries()) {
    const seen = { brow: [[], [], []], neck: [[], [], []] },
      steps = color.length / (position.length / 3);
    for (let i = 0; i < position.length / 3; i++) {
      const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
      if ((aPalette[i] & 7) !== SKIN || Math.abs(x) > 0.05) continue;
      const place = y > 1.69 && y < 1.73 && z > 0.06 ? 'brow' : y < 1.56 && y > 1.5 && z > 0 ? 'neck' : null;
      if (place) seen[place].forEach((shares, k) => shares.push(color[i * steps + k] / 255));
    }
    for (const [name, channels] of Object.entries(seen)) {
      assert.ok(channels[0].length > 3, `body ${lod} has points of skin on its ${name}`);
      const shares = channels.map(middle),
        told = `body ${lod}, ${name}: ${shares.map(v => v.toFixed(2))} of the skin given`;
      assert.ok(Math.min(...shares) > LEAST[name], told);
      assert.ok(Math.max(...shares) - Math.min(...shares) < HUE, told);
    }
    // (the lightest is seen from so far off that the head's own shadow is enough)
    if (lod < 2) assert.ok(middle(seen.neck[1]) < middle(seen.brow[1]) - 0.05, `body ${lod}: its neck is under its head`);
  }
});

test('where the hair thins out over the brow it is lit as the skin is, and no line is drawn there', () => {
  const { figures } = buildTodaysLook(buildBody, { ...looks.get('tee'), skin: 0xededed }, seedOf('tee')),
    [{ position, normal, aPalette, aTag }] = figures,
    [skin, thinned] = [[], []],
    steps = normal.length / (position.length / 3),
    at = i => [0, 1, 2].map(k => position[i * 3 + k]),
    way = i => [0, 1, 2].map(k => normal[i * steps + k] / 127);
  for (let i = 0; i < position.length / 3; i++) {
    const [x, y, z] = at(i);
    if (Math.abs(x) > 0.05 || y < 1.69 || y > 1.76 || z < 0.05) continue;
    if ((aPalette[i] & 7) === SKIN) skin.push(i);
    else if (aTag[i] === Math.round(HAIR_THIN * TAG_STEPS)) thinned.push(i);
  }
  assert.ok(thinned.length > 3, 'hair that has run out');
  for (const i of thinned) {
    const far = j => Math.hypot(...at(i).map((v, k) => v - at(j)[k])),
      near = skin.reduce((a, b) => (far(b) < far(a) ? b : a)),
      turned = way(i).reduce((sum, v, k) => sum + v * way(near)[k], 0);
    assert.ok(turned > 0.98, `at ${at(i).map(v => v.toFixed(3))} it is turned as the skin beside it: ${turned.toFixed(3)}`);
  }
});
