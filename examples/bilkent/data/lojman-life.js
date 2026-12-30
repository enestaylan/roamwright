/**
 * Who has a place of their own in the staff's quarter: the car that comes home, the old couple's bench and door, the cats, and where the gardeners rake. Metres east and south, radians from +z.
 * @module
 */

/** The car of a family: its bay under house 38 and the one by house 14 it drives to, the way to a door from each, and the middle of the streets between them. */
export const HOME_CAR = {
  way: `116,-746 114.8,-744.3 106.5,-733.2 77.2,-703.7 62.7,-690.1 60,-680.8 59.8,-679.2 91.4,-667.8 111.4,-656.3 116.4,-646.8 119.2,-636.3 120.2,-618 119.7,-584.7 117.1,-568.6 119.2,-568.2 137.7,-565.3
    158.3,-565 178,-564`,
  bays: [
    { x: 101.1, z: -738.5, yaw: 0.9, walk: '104,-735 110.7,-733.2 116.3,-728.6' },
    { x: 144.5, z: -576.7, yaw: -3.14, walk: '142.6,-580.4 136.5,-588 136.5,-598 138.5,-608.3 144.1,-608.7 144,-606.6' },
  ],
};

/** The bench in the children's park where an old couple sits in the forenoon and before supper, and the door they come from. */
export const COUPLE = { bench: [59, -702.4], door: { x: 96.8, z: -694.2 } };

/** `[x, z, yaw]` by turns, over level grass. */
export const GARDENERS = [
  [[117, -703, 0.4], [118.2, -704.4, 1.6], [116.2, -704.2, -0.7], [119.2, -704.8, 2.6]],
  [[210, -891, 1.1], [208.8, -889.8, -0.4], [209.2, -892, 2.4], [211, -892.4, 0.6]],
]; // prettier-ignore
/** The same for the sweeper: on the slabs of the children's park. */
export const SWEEPER = [[55.4, -706.4, 0.2], [56.6, -704.2, 0.9], [54.2, -703.4, -0.6], [52.6, -709.6, 0.5]]; // prettier-ignore

/** The cats: one by the bins, one on the grass under the car park, one before a door in the sun. */
export const CATS = [
  { coat: 0xe0a060, places: [[102, -704, 0.6, 'lie', 160], [104.4, -703.4, 1.9, 'sit', 70]] },
  { coat: 0x8d8a86, places: [[121, -737, 2.2, 'lie', 220], [119.2, -741.4, 0.5, 'sit', 60]] },
  { coat: 0xf4eee4, places: [[74.6, -625.4, 1.2, 'lie', 190], [77.2, -626, 2.8, 'sit', 80]] },
]; // prettier-ignore
