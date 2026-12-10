import { createQuayMasonry } from 'roamwright/geometry/quay-masonry.js';
import { mulberry32, SHIP_PRESETS } from 'roamwright';
import { buildGangway } from 'roamwright/geometry/harbour-gangway.js';
import { C } from 'roamwright/geometry/primitives.js';

/** Build the town example’s merchant quay, boarding ramp and landing gear, and berth the coaster at the crosshead. */
export function buildMerchantQuay(K, harbourKit, buildRng, seed, mooredSpecs) {
  const masonry = createQuayMasonry();
  const frame = K.f;
  const quayHeight = K.p.quay;
  const fenderReach = 1.1;
  const quayStone = 0xd6ccb4;
  harbourKit.quayside(K.stone, buildRng, 118, quayHeight, quayStone, -72, { opening: [0, 8] });
  const quayRng = mulberry32(seed * 11);
  K.sp.decks.push(
    ...masonry.quayHead(K.stone, quayRng, frame, {
      at: [4, -2.1],
      reach: 18,
      stemWidth: 8,
      headWidth: 26,
      headDepth: 7,
      fenderReach,
      top: quayHeight,
      stone: quayStone,
    }),
  );
  K.sp.decks.push(
    masonry.quayParapet(K.stone, quayRng, frame, {
      at: [-11, 2],
      length: 18,
      width: 1.1,
      base: quayHeight,
      height: 0.65,
      stone: quayStone,
      spikeStep: 1.8,
    }),
  );
  const coaster = SHIP_PRESETS.cog;
  const berth = 2.1 + 18 + 7 + fenderReach + coaster.beam + 0.2;
  mooredSpecs.push({ spec: coaster, x: 4, sea: 0, z: berth, yaw: Math.PI / 2, len: coaster.len, seed });
  buildGangway(K.wood, frame, K.sp.decks, {
    x: 4,
    width: 1.4,
    boards: C(0x786048),
    rail: C(0x5a4632),
    profile: [
      [26, quayHeight + 0.12],
      [berth - coaster.beam * 0.93, coaster.waist + coaster.rail + 0.12],
      [berth - 0.4, coaster.waist + 0.08],
    ],
  });
  harbourKit.pier(K.wood, buildRng, frame, -54, 34, quayHeight, { angle: 0.22 }); // turned off straight out
  harbourKit.harbourGear(K.kit, buildRng, frame, -116, 12, quayHeight, 0, {
    half: 118,
    spare: x => Math.abs(x + 54) < 7 || Math.abs(x - 4) < 12,
    stairX: -72,
    anchorage: [42, 58],
  });
}
