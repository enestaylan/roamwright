import assert from 'node:assert/strict';
import test from 'node:test';
import { headMesh } from '../geometry/people/head-mesh.js';
import { headWarp } from '../geometry/people/head-traits.js';
import { personOf } from '../geometry/people/person-of.js';

const PEOPLE = 60,
  mesh = headMesh(),
  middle = list => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];

/** The breadths of a head, millimetres, as seen from before it: at a height the outline of all that stands before its ears. */
function measured(traits) {
  const at = new Float64Array(mesh.at.length),
    warp = headWarp(traits),
    p = [0, 0, 0];
  for (let i = 0; i < at.length; i += 3) at.set(warp(mesh.at.subarray(i, i + 3), p), i);
  let [crown, chin] = [-Infinity, Infinity];
  for (let i = 0; i < at.length; i += 3) {
    crown = Math.max(crown, at[i + 1]);
    if (at[i + 2] > 74 && Math.abs(at[i]) < 6 && at[i + 1] > -130) chin = Math.min(chin, at[i + 1]);
  }
  const across = (y, from = 5) => {
      let most = 0;
      for (let t = 0; t < mesh.index.length; t++) {
        const a = mesh.index[t] * 3,
          b = mesh.index[t % 3 === 2 ? t - 2 : t + 1] * 3,
          share = (y - at[a + 1]) / (at[b + 1] - at[a + 1]);
        if (!(share >= 0 && share <= 1) || at[a + 2] + share * (at[b + 2] - at[a + 2]) < from) continue;
        most = Math.max(most, Math.abs(at[a] + share * (at[b] - at[a])));
      }
      return most * 2;
    },
    mouth = warp([0, -69, 100], p)[1];
  return {
    tall: crown - chin,
    eyes: -chin / (crown - chin),
    skull: Math.max(...[30, 40, 50].map(y => across(y, -200))),
    cheekbones: Math.max(...[-6, -12, -18, -24].map(y => across(y))),
    under: across((mouth - 18) / 2),
    mouth: across(mouth),
    jaw: across(mouth - 26),
  };
}

const crowd = look =>
  Array.from({ length: PEOPLE }, (_, i) => measured(personOf({ skin: 0xb98f6e, hair: 0x3a2a1e, ...look }, i * 7919 + 1).traits));

test('the shared head has the middle measures published for adults', () => {
  const { tall, eyes, skull, cheekbones, mouth } = measured({});
  assert.ok(Math.abs(tall - 225) < 6, `${tall} mm from chin to crown`);
  assert.ok(Math.abs(eyes - 0.5) < 0.02, `eyes at ${eyes} of its height`);
  assert.ok(skull / tall > 0.67 && skull / tall < 0.75, `${skull / tall} as broad as high`);
  assert.ok(cheekbones > 132 && cheekbones < 146, `${cheekbones} mm over the cheekbones`);
  assert.ok(cheekbones / mouth > 1.28 && cheekbones / mouth < 1.42, `${cheekbones / mouth} times as broad there as at the mouth`);
});

test('women and men, young and old, are broadest at the cheekbones and narrow to the jaw: nobody is swollen by chance', () => {
  for (const fem of [0, 1])
    for (const age of [0.15, 0.5, 0.95]) {
      const who = `${fem ? 'women' : 'men'} of age ${age}`,
        all = crowd({ fem, age }),
        ratios = all.map(({ cheekbones, mouth }) => cheekbones / mouth);
      assert.ok(middle(ratios) >= 1.3 && middle(ratios) <= 1.4, `${who}: ${middle(ratios)} in the middle`);
      for (const { cheekbones, under, mouth, jaw, skull, tall } of all) {
        assert.ok(cheekbones / mouth > 1.22 && cheekbones / mouth < 1.52, `${who}: ${cheekbones / mouth}`);
        assert.ok(cheekbones > under && under > mouth - 3 && mouth > jaw, `${who}: ${[cheekbones, under, mouth, jaw]}`);
        assert.ok(skull / tall > 0.64 && skull / tall < 0.75, `${who}: ${skull / tall} as broad as high`);
      }
    }
});

test('fullness is a trait of the heavy, and none of the others', () => {
  const full = look => crowd(look).map(({ cheekbones, mouth }) => mouth / cheekbones);
  const [heavy, plain] = [{ w: 1.45 }, {}].map(look => middle(full(look)));
  assert.ok(heavy > plain + 0.04, `${heavy} beside ${plain}`);
  // and a full face is no balloon: it goes straight down from the cheekbones, never out
  const { cheekbones, under, mouth } = measured({ fat: 1 });
  assert.ok(under <= cheekbones + 1.5 && mouth < under - 6, `${[cheekbones, under, mouth]} mm down a full face`);
  const fat = Array.from({ length: PEOPLE }, (_, i) => personOf({}, i).traits.fat ?? 0);
  assert.ok(middle(fat) < 0.05, `${middle(fat)} in the middle`);
});
