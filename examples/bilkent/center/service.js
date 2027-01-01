/**
 * The working face off 1597 Cadde. The two drives and the staff row follow road/65 and estates/09.
 * The shutters, guards and ventilated bays are estimates from the space behind the stores.
 * @module
 */
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { readMapLine as line } from 'roamwright/geometry/maps/map-features.js';
import { PARKING_RISE } from '../data/center-parking.js';
import { BIN_SCALE } from '../bins.js';
import { YARD_EDGE } from '../data/mosque-way.js';
import { groundOf } from './place.js';

const STEEL = 0x565b5d,
  SHUTTERS = [36, 41, 51, 56, 113, 118, 185, 190],
  NORTH = Math.PI,
  EAST = NORTH / 2,
  { onMap, FLOOR } = groundOf;

/** The shutter sits proud of the stone base but its frame goes back into the render. */
export const loadingDoors = [
  {
    thing: 'shopFront',
    wide: 4.2,
    high: 4.25,
    brow: 0.42,
    frame: 0.15,
    door: 3.9,
    deep: 0.3,
    shut: 1,
    color: STEEL,
    shutter: 0x969b9b,
    y: -0.12,
    places: SHUTTERS.map(x => [x, 7.68, NORTH]),
  },
  {
    thing: 'slatPanel',
    lying: true,
    wide: 3.2,
    high: 1.44,
    broad: 0.075,
    gap: 0.04,
    wood: STEEL,
    y: 4.95,
    places: [
      ...[36, 41, 51, 56, 84, 89, 113, 118, 146, 151, 185, 190].map(x => [x, 7.74, NORTH]),
      ...[53, 57, 81, 85, 103, 107].map(z => [230.95, z, EAST]),
    ],
  },
  {
    thing: 'shopFront',
    wide: 3.5,
    high: 3.65,
    brow: 0.38,
    door: 3.32,
    frame: 0.09,
    shut: 1,
    color: STEEL,
    deep: 0.28,
    y: -0.12,
    places: [
      [231, 69, EAST],
      [231, 73.2, EAST],
      [215.3, 17, EAST],
    ],
  },
];

const a = [761, -1733],
  b = [862, -1735],
  staff = carPark({ points: parkingStrip(a, b, 5.4), aisles: [{ line: [a, b], width: 0 }], lot: 'service', rise: PARKING_RISE }),
  yard = line(
    '691,-1731 706,-1737 722,-1740 741,-1740.8 800,-1741.4 853,-1741.4 878,-1740.4 899,-1736.4 916,-1729.4 930,-1722 930,-1716 916,-1715 916,-1690 905,-1690 904,-1719 718,-1715 715,-1723 689,-1723',
  ),
  frontage = line('717,-1714 904,-1717 904,-1723 717,-1720'),
  sides = [
    '691,-1725 687,-1720 685,-1709 686,-1660 687,-1614 688,-1580 692,-1573 696,-1573 696,-1566',
    '907,-1724 907,-1689 924,-1689 926,-1685 927,-1602 923,-1594 913,-1586 899,-1578',
  ];

const posts = SHUTTERS.flatMap(x => [x - 2.18, x + 2.18].map(u => onMap(u, 6.95).join(',')));

/** The yard, its ways to the street and the walks beside both returns. */
export const service = {
  ways: [],
  grades: [
    { points: line('904,-1718 908,-1718 908,-1690 904,-1690'), y: FLOOR - 0.12, blend: 6 },
    { points: frontage, y: FLOOR - 0.12, blend: 10 },
    // (up to the bank under 1597. Cadde the yard falls short, under the concrete on it)
    {
      points: line('713,-1725 800,-1725 853,-1724 896,-1723 896,-1737.4 878,-1740 853,-1741 800,-1741 741,-1739 722,-1738 713,-1736'),
      y: FLOOR - 0.26,
      blend: 1,
    },
    {
      points: line(
        '893,-1729 908,-1716 911,-1713 929,-1713 931.6,-1717 932.3,-1722 931,-1725 927.5,-1728.5 921,-1732 913,-1737.5 899,-1741 893,-1741.5',
      ),
      y: FLOOR - 0.26,
      blend: 4,
    },
    { points: line('920,-1686 920,-1602 928,-1602 928,-1686'), y: FLOOR - 0.12, blend: 12 },
    { points: line('685,-1724 687,-1580 693,-1580 690,-1724'), y: FLOOR - 0.12, blend: 9 },
  ],
  asphalt: [
    { points: yard },
    { points: line(YARD_EDGE), y: FLOOR - 0.26 },
    {
      line: line(
        '894,-1731 908,-1725 914,-1711 914,-1698 919,-1693 929,-1690 935,-1682 936,-1632 933,-1611 921,-1592 900,-1576 871,-1554 866,-1554',
      ),
      width: 6.4,
    },
    { line: line('909,-1731 926,-1723 938,-1717 962,-1728'), width: 6 },
  ],
  walks: [
    { points: frontage },
    { points: line('920,-1663 934,-1663 934,-1650 920,-1650') },
    ...sides.map(points => ({ line: line(points), width: 3.4 })),
    { line: line('690,-1579 678,-1579 667,-1579 654,-1579'), width: 3.8 },
  ],
  beds: [],
  fittings: [
    { kind: 'bollard', at: posts.join(' '), solid: [0.1, 0.1, 0.86] },
    { kind: 'postBin', scale: BIN_SCALE, at: '755,-1720.1 823,-1721.4 890,-1722.5 925,-1667 686,-1647', solid: [0.15, 0.15, 0.57] },
  ],
  lamps: line('930,-1642 930,-1617').map(([x, z]) => ({
    kind: 'roadLamp',
    x,
    z,
    ax: x > 920 ? 0 : 1,
    az: x > 920 ? -1 : 0,
    up: 7.2,
    arm: 2.1,
    colour: STEEL,
  })),
  staff,
};
