/**
 * The figures of a painted procession: soldiers, horsemen, a ruler on a throne with those who wait on one, gift bearers and
 * galleys, all in profile facing right, and the borders that run over and under them. Each is laid on a sheet opened with
 * `createOutlinedPainting`, on the line it stands on. Worker-safe.
 *
 * ```js
 * const sheet = createOutlinedPainting({ width: 320, height: 256 });
 * const { soldier, rider } = createFriezeFigures(sheet, {});
 * soldier(60, 230); // where he stands, pixels
 * rider(190, 230);
 * ```
 *
 * @level matter
 * @need a frieze of soldiers, horsemen and a king on his throne for a palace wall
 * @module
 */

/** The colours they are painted in unless told otherwise, sRGB 0 to 255. */
export const FRIEZE_COLOURS = Object.freeze({
  accent: [44, 148, 158],
  gold: [212, 160, 64],
  white: [234, 228, 208],
  red: [164, 58, 42],
  skin: [192, 124, 80],
  wood: [116, 76, 42],
});

/**
 * Makes the painters of a frieze's figures.
 *
 * @param {object} painting The sheet (`createOutlinedPainting`); what is painted falls in its present band.
 * @param {object} [colours] Any of {@link FRIEZE_COLOURS} in another colour: the metal of helmets and the ruler's crown is `gold`,
 * robes and sails `white`, plumes and saddlecloths `red`.
 * @returns {{ soldier: Function, horse: Function, rider: Function, bearer: Function, ruler: Function, attendant: Function,
 * galley: Function, rosettes: Function, chevrons: Function }}
 */
export function createFriezeFigures(painting, colours) {
  const { ellipse, limb, polygon, ink } = painting,
    { accent, gold, white, red, skin, wood } = { ...FRIEZE_COLOURS, ...colours };

  // A head in profile, under a crested helmet if `crest` gives the plume's colour.
  function head(x, y, crest) {
    limb([x, y + 8, 4], [x + 1, y + 16, 4], { colour: skin });
    ellipse(x + 1, y, 9, 10, { colour: skin });
    ellipse(x + 6, y - 1, 1.4, 1.4, { colour: ink, line: 0 });
    if (crest) {
      polygon([x - 9, y - 1, x - 8, y - 9, x - 2, y - 13, x + 6, y - 12, x + 10, y - 5, x + 10, y - 1], { colour: gold }); // the helmet
      ellipse(x - 4, y - 16, 10, 3.6, { colour: crest });
    }
  }
  /**
   * A foot soldier marching with shield and spear, 212 pixels to its point.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   * @param {{ shield?: number[], kilt?: number[], stride?: number }} [look] The colours of shield and kilt, and how long the step is, 1 a full one.
   */
  function soldier(x, y, { shield = accent, kilt = red, stride = 1 } = {}) {
    limb([x - 1, y - 68, 6], [x - 11 * stride, y - 4, 4.5], { colour: skin });
    limb([x + 2, y - 68, 6], [x + 12 * stride, y - 4, 4.5], { colour: skin });
    limb([x + 12 * stride - 3, y - 30, 4.6], [x + 12 * stride, y - 6, 4.4], { colour: gold }); // a greave
    ellipse(x - 11 * stride + 4, y - 2, 7, 3, { colour: ink, line: 0 });
    ellipse(x + 12 * stride + 4, y - 2, 7, 3, { colour: ink, line: 0 });
    polygon([x - 14, y - 82, x + 14, y - 82, x + 18, y - 50, x - 17, y - 50], { colour: kilt });
    polygon([x - 12, y - 128, x + 13, y - 128, x + 11, y - 80, x - 12, y - 80], { colour: gold });
    limb([x - 12, y - 84, 2.4], [x + 12, y - 84, 2.4], { colour: red, line: 1 });
    limb([x + 21, y - 196, 1.8], [x + 21, y - 2, 1.8], { colour: wood, line: 1.2 }); // the spear
    polygon([x + 21, y - 212, x + 25, y - 198, x + 21, y - 190, x + 17, y - 198], { colour: white, line: 1.2 });
    limb([x + 5, y - 122, 4.6], [x + 12, y - 98, 4], { colour: skin });
    limb([x + 12, y - 98, 4], [x + 21, y - 116, 3.6], { colour: skin });
    head(x + 1, y - 141, red);
    ellipse(x + 10, y - 98, 14, 24, { colour: shield });
    ellipse(x + 10, y - 98, 4.4, 4.4, { colour: gold });
  }
  /**
   * A saddled horse at the walk, 112 pixels to its ears.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   * @param {{ coat?: number[], stride?: number }} [look] Its colour, and its step: 1, or -1 for the other legs forward.
   */
  function horse(x, y, { coat = white, stride = 1 } = {}) {
    for (const [along, facing] of [
      [-24, 1],
      [24, -1],
    ]) {
      limb([x + along, y - 56, 6], [x + along + 6 * facing * stride, y - 28, 4.4], { colour: coat });
      limb([x + along + 6 * facing * stride, y - 28, 4.4], [x + along + 2 * facing * stride, y - 4, 3.4], { colour: coat });
      limb([x + along + 4, y - 56, 6], [x + along + 4 - 7 * facing * stride, y - 28, 4.4], { colour: coat });
      limb([x + along + 4 - 7 * facing * stride, y - 28, 4.4], [x + along + 6 - 10 * facing * stride, y - 6, 3.4], { colour: coat });
    }
    limb([x - 32, y - 62, 4.5], [x - 44, y - 30, 2], { colour: ink }); // the tail
    ellipse(x, y - 60, 34, 16, { colour: coat });
    limb([x + 24, y - 66, 11], [x + 40, y - 92, 7], { colour: coat });
    limb([x + 40, y - 94, 7], [x + 58, y - 80, 5], { colour: coat });
    polygon([x + 34, y - 102, x + 38, y - 112, x + 41, y - 100], { colour: coat, line: 1.2 });
    limb([x + 22, y - 74, 2.6], [x + 36, y - 100, 2.6], { colour: ink, line: 0 }); // the mane
    ellipse(x + 2, y - 66, 18, 9, { colour: red }); // the saddlecloth
  }
  /**
   * A horse with a lancer up, a pennant at the point of the lance.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   * @param {{ coat?: number[], stride?: number, pennant?: number[] }} [look] As the horse's, and the pennant's colour.
   */
  function rider(x, y, { coat, stride, pennant = red } = {}) {
    horse(x, y, { coat, stride });
    limb([x + 2, y - 74, 5.4], [x + 12, y - 50, 4], { colour: skin });
    polygon([x - 9, y - 124, x + 13, y - 124, x + 11, y - 76, x - 10, y - 76], { colour: gold });
    head(x + 2, y - 137, red);
    limb([x - 34, y - 112, 1.6], [x + 86, y - 160, 1.6], { colour: wood, line: 1.2 }); // the lance
    polygon([x + 86, y - 160, x + 70, y - 150, x + 62, y - 162, x + 72, y - 168], { colour: pennant, line: 1.2 });
    limb([x + 6, y - 116, 4.4], [x + 18, y - 106, 4], { colour: skin });
  }
  /**
   * One who kneels and holds a bowl up in both hands.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   * @param {number[]} [gift] The bowl's colour.
   */
  function bearer(x, y, gift = gold) {
    limb([x - 4, y - 36, 6], [x - 20, y - 4, 4.4], { colour: skin });
    limb([x + 2, y - 40, 6], [x + 18, y - 40, 5], { colour: skin });
    limb([x + 18, y - 40, 5], [x + 18, y - 4, 4.2], { colour: skin });
    polygon([x - 12, y - 90, x + 10, y - 90, x + 14, y - 36, x - 14, y - 36], { colour: white });
    limb([x + 4, y - 84, 4.4], [x + 22, y - 98, 4], { colour: skin });
    polygon([x + 12, y - 106, x + 40, y - 106, x + 34, y - 96, x + 18, y - 96], { colour: gift, line: 1.4 });
    head(x + 2, y - 102, null);
  }
  /**
   * A crowned ruler on a throne with a sceptre, 160 pixels tall.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   */
  function ruler(x, y) {
    polygon([x - 26, y - 104, x + 4, y - 104, x + 4, y - 40, x - 26, y - 40], { colour: gold }); // the throne's back
    polygon([x - 26, y - 46, x + 26, y - 46, x + 26, y - 36, x - 26, y - 36], { colour: wood });
    limb([x - 22, y - 36, 3], [x - 22, y - 2, 3], { colour: wood });
    limb([x + 22, y - 36, 3], [x + 22, y - 2, 3], { colour: wood });
    polygon([x - 16, y - 118, x + 12, y - 118, x + 14, y - 44, x - 18, y - 44], { colour: red }); // the robe
    limb([x - 2, y - 52, 8], [x + 26, y - 52, 7], { colour: red });
    limb([x + 26, y - 52, 6.6], [x + 28, y - 6, 5], { colour: red });
    limb([x + 6, y - 112, 4.6], [x + 30, y - 92, 4], { colour: skin });
    limb([x + 30, y - 150, 1.8], [x + 30, y - 40, 1.8], { colour: gold, line: 1.2 }); // the sceptre
    ellipse(x + 30, y - 152, 5, 5, { colour: white });
    head(x - 1, y - 132, null);
    polygon([x - 10, y - 142, x + 10, y - 142, x + 8, y - 160, x - 8, y - 160], { colour: gold }); // the crown
  }
  /**
   * One who stands with a fan of plumes on a pole.
   * @param {number} x Its middle, pixels.
   * @param {number} y The line it stands on.
   */
  function attendant(x, y) {
    limb([x - 2, y - 66, 6], [x - 6, y - 4, 4.6], { colour: skin });
    limb([x + 2, y - 66, 6], [x + 6, y - 4, 4.6], { colour: skin });
    polygon([x - 13, y - 126, x + 13, y - 126, x + 16, y - 30, x - 16, y - 30], { colour: white });
    limb([x - 4, y - 120, 4.4], [x - 18, y - 100, 4], { colour: skin });
    limb([x - 18, y - 100, 1.6], [x - 26, y - 176, 1.6], { colour: wood, line: 1.2 });
    ellipse(x - 27, y - 186, 15, 11, { colour: accent }); // a fan of plumes
    head(x - 2, y - 139, null);
  }
  /**
   * A galley under oars and one square sail, 182 pixels to the masthead.
   * @param {number} x Its middle, pixels.
   * @param {number} y The water it lies in.
   */
  function galley(x, y) {
    for (let i = 0; i < 9; i++) limb([x - 60 + i * 15, y - 34, 1.4], [x - 76 + i * 15, y + 2, 1.4], { colour: wood, line: 1 }); // the oars
    polygon([x - 90, y - 50, x + 90, y - 50, x + 70, y - 26, x - 74, y - 26], { colour: wood });
    limb([x + 86, y - 50, 5], [x + 104, y - 82, 3], { colour: wood });
    limb([x - 88, y - 50, 5], [x - 98, y - 70, 3], { colour: wood });
    limb([x - 84, y - 44, 2], [x + 80, y - 44, 2], { colour: gold, line: 0 });
    limb([x, y - 50, 2.6], [x, y - 182, 2], { colour: wood, line: 1.2 }); // the mast
    limb([x - 52, y - 170, 2], [x + 52, y - 170, 2], { colour: wood, line: 1.2 });
    polygon([x - 50, y - 168, x + 50, y - 168, x + 46, y - 80, x - 46, y - 80], { colour: white });
    ellipse(x, y - 124, 18, 18, { colour: red });
    ellipse(x, y - 124, 8, 8, { colour: gold });
    for (let i = -2; i <= 2; i++) ellipse(x + i * 18, y - 62, 6, 6, { colour: accent }); // shields along the rail
  }

  // The middles of the squares a border `side` pixels high is made of, along the whole sheet.
  function* squares(side) {
    for (let x = side / 2; x < painting.width; x += side) yield x;
  }
  const backed = (x, y, half, colour) =>
    polygon([x - half, y - half, x + half, y - half, x + half, y + half, x - half, y + half], { colour, line: 0 });

  /**
   * A border of eight-petalled flowers, one to a square.
   * @param {number} y The border's middle.
   * @param {number[]} ground What they stand on.
   * @param {number} [side=32] A square's side, pixels.
   */
  function rosettes(y, ground, side = 32) {
    const size = side / 32;
    for (const x of squares(side)) {
      backed(x, y, side / 2, ground);
      for (let petal = 0; petal < 8; petal++) {
        const turned = (petal * Math.PI) / 4;
        ellipse(x + Math.cos(turned) * 7 * size, y + Math.sin(turned) * 7 * size, 4.6 * size, 4.6 * size, { colour: white, line: 1 });
      }
      ellipse(x, y, 4.4 * size, 4.4 * size, { colour: gold, line: 1 });
    }
  }

  /**
   * A border of running chevrons, one to a square.
   * @param {number} y The border's middle.
   * @param {number[]} [ground] What they stand on.
   * @param {number} [side=32] A square's side, pixels.
   */
  function chevrons(y, ground = accent, side = 32) {
    const size = side / 32;
    for (const x of squares(side)) {
      backed(x, y, side / 2, ground);
      polygon([x - 16 * size, y + 10 * size, x, y - 10 * size, x + 16 * size, y + 10 * size], { colour: gold, line: 1.2 });
      polygon([x - 8 * size, y + 10 * size, x, y, x + 8 * size, y + 10 * size], { colour: red, line: 1 });
    }
  }

  return { soldier, horse, rider, bearer, ruler, attendant, galley, rosettes, chevrons };
}
