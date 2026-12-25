import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GeometryBuilder,
  WATERSKIN_SIZE,
  buildBlanketDecoy,
  buildBoneWhistle,
  buildBreachingCharge,
  buildCarriedChild,
  buildClayBomb,
  buildClayBrick,
  buildConchShell,
  buildFestivalMask,
  buildFoldedCloth,
  buildFuseCoil,
  buildFuseCord,
  buildGameBoard,
  buildGlassVial,
  buildGoblet,
  buildHideBundle,
  buildMunitionsCrate,
  buildOpenBook,
  buildPlainStone,
  buildEel,
  buildKnuckleDie,
  buildSeveredHead,
  buildSpilledPieces,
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
    ['breachingCharge', gb => buildBreachingCharge(gb)],
    ['gameBoard', gb => buildGameBoard(gb)],
    ['spilledPieces', gb => buildSpilledPieces(gb)],
    ['hideBundle', gb => buildHideBundle(gb)],
    ['goblet', gb => buildGoblet(gb)],
    ['fuseCord', gb => buildFuseCord(gb)],
    ['fuseCoil', gb => buildFuseCoil(gb)],
    ['waterskin', gb => buildWaterskin(gb)],
    ['blanketDecoy', gb => buildBlanketDecoy(gb)],
    ['plainStone', gb => buildPlainStone(gb)],
    ['travelPack', gb => buildTravelPack(gb)],
    ['eel', gb => buildEel(gb)],
    ['knuckleDie', gb => buildKnuckleDie(gb)],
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

  for (const [name, fn] of [['glassVial', (a, b) => buildGlassVial(a, b)]]) {
    const g1 = new GeometryBuilder(),
      f1 = new GeometryBuilder();
    fn(g1, f1);
    assert.ok(g1.parts().position.length > 0, `${name} primary geometry non-empty`);
    assert.ok(f1.parts().position.length > 0, `${name} secondary geometry non-empty`);
  }
});

test('a game board stands on its foot with its pieces over it, and spilled pieces lie on the ground within their reach', () => {
  const span = (build, axis) => {
    const gb = new GeometryBuilder();
    build(gb);
    const { position } = gb.parts();
    let low = Infinity,
      high = -Infinity;
    for (let i = axis; i < position.length; i += 3) {
      low = Math.min(low, position[i]);
      high = Math.max(high, position[i]);
    }
    return [low, high];
  };
  const [foot, top] = span(gb => buildGameBoard(gb), 1),
    [, bare] = span(gb => buildGameBoard(gb, { pieces: 0 }), 1);
  assert.ok(Math.abs(foot) < 1e-6 && top > bare - 0.01 && top < 0.1);
  const [under, over] = span(gb => buildSpilledPieces(gb, { reach: 0.6 }), 1),
    [west, east] = span(gb => buildSpilledPieces(gb, { reach: 0.6 }), 0);
  assert.ok(under > -0.01 && over < 0.03);
  assert.ok(west > -0.65 && east < 0.65 && east - west > 0.5);
});
