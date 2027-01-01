/**
 * The lawns behind the white blocks and the banks of the two car parks.
 * Estates/08 and road/59,66 give the limits. The planting mix and the depth
 * of shade are estimates from around/30 and estates/108,110.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { treeRows } from 'roamwright/geometry/maps/map-woods.js';

const lawn = { soft: 6, strays: 2, dry: 0.14, damp: 0.24, worn: 0.06, stony: 0.03, tones: { grass: 0x869d63 } },
  bank = { soft: 5, dry: 0.29, damp: 0.17, worn: 0.2, stony: 0.08, tones: { grass: 0x697b46, straw: 0x938356 } },
  shade = { soft: 4, strays: 1, dry: 0.34, damp: 0.11, worn: 0.48, stony: 0.06, tones: { grass: 0x536034, earth: 0x705b42 } };

/** Short turf between the paths, then soil showing under the old crowns. */
export const shoppingCover = [
  { ...lawn, points: read('446,-1600 491,-1611 525,-1596 543,-1569 546,-1510 523,-1480 465,-1478 443,-1512') },
  { ...shade, points: read('447,-1589 474,-1603 490,-1586 475,-1553 466,-1545 450,-1552') },
  { ...shade, points: read('484,-1543 511,-1544 511,-1540 485,-1539') },
  { ...shade, points: read('519,-1569 524,-1569 523,-1548 519,-1548') },
  { ...bank, points: read('535,-1679 607,-1683 637,-1670 610,-1643 539,-1640') },
  { ...bank, points: read('601,-1543 665,-1540 681,-1498 667,-1463 631,-1454 596,-1476') },
  { ...shade, x: 611, z: -1509, radius: 12 },
  { ...shade, x: 660, z: -1493, radius: 10 },
  { ...bank, points: read('676,-1545 693,-1546 709,-1518 754,-1503 761,-1456 742,-1459 692,-1505') },
  { ...bank, points: read('759,-1467 800,-1486 834,-1509 881,-1558 893,-1540 852,-1492 811,-1466 763,-1449') },
];

/** Keep the corner and the sight lines across both mouths open. The two avenue ash stand on the outer edge. */
export const bankTrees = treeRows(
  [
    {
      line: read('685,-1541 687.4,-1531 692.4,-1521 701,-1512'),
      kinds: ['ash', 'maple', 'plane'],
      aside: 0,
      apart: 6,
      loose: 0.25,
      size: [0.52, 0.73],
    },
    {
      line: read('774,-1463 804,-1475 831,-1493 852,-1513 879,-1543'),
      kinds: ['blackPine', 'ash', 'maple', 'blackPine'],
      aside: 0,
      apart: 5.6,
      loose: 1.2,
      size: [0.54, 0.86],
    },
    {
      line: read('782,-1461 804,-1470 832,-1488 849,-1503 876,-1537'),
      kinds: ['juniper', 'creepingJuniper', 'mountainPine'],
      aside: 0,
      apart: 3.6,
      loose: 0.8,
      size: [0.61, 0.95],
      kept: 0.84,
    },
  ],
  { seed: 176 },
);
