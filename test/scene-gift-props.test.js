import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GeometryBuilder,
  WATERSKIN_SIZE,
  buildBlanketDecoy,
  buildBoneWhistle,
  buildCarriedChild,
  buildClayBomb,
  buildClayBrick,
  buildConchShell,
  buildFestivalMask,
  buildFoldedCloth,
  buildFuseCoil,
  buildFuseCord,
  buildGlassVial,
  buildGoblet,
  buildHandLantern,
  buildHideBundle,
  buildMunitionsCrate,
  buildOpenBook,
  buildPlainStone,
  buildSeveredHead,
  buildTravelPack,
  buildWaterskin,
} from '../index.js';

test('every hand-held scene prop builds repeatable non-empty geometry with default options', () => {
  assert.ok(Object.isFrozen(WATERSKIN_SIZE));
  const single = [
    ['foldedNote', gb => buildFoldedCloth(gb, { robe: false })],
    ['foldedRobe', gb => buildFoldedCloth(gb, { robe: true })],
    ['boneWhistle', gb => buildBoneWhistle(gb)],
    ['peacockMask', gb => buildFestivalMask(gb, { style: 'peacock' })],
    ['tigerMask', gb => buildFestivalMask(gb, { style: 'tiger' })],
    ['munitionsCrate', gb => buildMunitionsCrate(gb)],
    ['clayBrick', gb => buildClayBrick(gb)],
    ['openBook', gb => buildOpenBook(gb)],
    ['clayBomb', gb => buildClayBomb(gb)],
    ['hideBundle', gb => buildHideBundle(gb)],
    ['goblet', gb => buildGoblet(gb)],
    ['fuseCord', gb => buildFuseCord(gb)],
    ['fuseCoil', gb => buildFuseCoil(gb)],
    ['waterskin', gb => buildWaterskin(gb)],
    ['blanketDecoy', gb => buildBlanketDecoy(gb)],
    ['plainStone', gb => buildPlainStone(gb)],
    ['travelPack', gb => buildTravelPack(gb)],
    ['severedHead', gb => buildSeveredHead(gb)],
    ['conchShell', gb => buildConchShell(gb)],
    ['carriedChild', gb => buildCarriedChild(gb)],
  ];
  for (const [name, fn] of single) {
    const a = new GeometryBuilder();
    const b = new GeometryBuilder();
    fn(a);
    fn(b);
    const pa = a.parts();
    assert.ok(pa.position.length > 0, `${name} emits vertices`);
    assert.deepEqual(b.parts(), pa, `${name} is deterministic`);
  }

  for (const [name, fn] of [
    ['glassVial', (a, b) => buildGlassVial(a, b)],
    ['handLantern', (a, b) => buildHandLantern(a, b)],
  ]) {
    const g1 = new GeometryBuilder(),
      f1 = new GeometryBuilder();
    fn(g1, f1);
    assert.ok(g1.parts().position.length > 0, `${name} primary geometry non-empty`);
    assert.ok(f1.parts().position.length > 0, `${name} secondary geometry non-empty`);
  }
});
