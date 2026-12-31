/**
 * The working face off 1597 Cadde. The two drives and the staff row follow road/65 and estates/09.
 * The shutters, guards and ventilated bays are estimates from the space behind the stores.
 * @module
 */
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { readMapLine as line } from 'roamwright/geometry/maps/map-features.js';
import { BIN_SCALE } from '../bins.js';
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
  staff = carPark({ points: parkingStrip(a, b, 5.4), aisles: [{ line: [a, b], width: 0 }], lot: 'service', rise: -0.126 }),
  yard = line(
    '686,-1731 708,-1738 744,-1744 884,-1747 901,-1743 912,-1737 916,-1728 916,-1690 905,-1690 904,-1719 718,-1715 715,-1723 689,-1723',
  ),
  frontage = line('717,-1714 904,-1717 904,-1723 717,-1720'),
  sides = [
    '691,-1725 687,-1720 685,-1709 686,-1660 687,-1614 688,-1580 692,-1573 696,-1573 696,-1566',
    '907,-1724 907,-1689 924,-1689 926,-1685 927,-1602 923,-1594 913,-1586 899,-1578',
  ],
  // The boulevard continues west off the end of its divided section.
  road = line('853.3,-1756.9 741,-1753 707,-1754 674,-1752 659,-1750 615,-1742');

const posts = SHUTTERS.flatMap(x => [x - 2.18, x + 2.18].map(u => onMap(u, 6.95).join(',')));

/** The yard, its ways to the street and the walks beside both returns. */
export const service = {
  ways: [25412596, 227268503, 902039993, 53901520],
  grades: [
    { points: line('904,-1718 908,-1718 908,-1690 904,-1690'), y: FLOOR - 0.12, blend: 6 },
    { points: frontage, y: FLOOR - 0.12, blend: 10 },
    { points: line('713,-1725 893,-1729 893,-1739 713,-1735'), y: FLOOR - 0.26, blend: 12 },
    { points: line('920,-1686 920,-1602 928,-1602 928,-1686'), y: FLOOR - 0.12, blend: 12 },
    { points: line('685,-1724 687,-1580 693,-1580 690,-1724'), y: FLOOR - 0.12, blend: 9 },
  ],
  asphalt: [
    { line: road, width: 10.8 },
    { points: yard },
    { line: line('672,-1711 680,-1724 689,-1729 699,-1730'), width: 7.2 },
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
    { line: line('709,-1737 717,-1741 743,-1746 887,-1749 902,-1746 922,-1738 935,-1733 949,-1726 951,-1723'), width: 2.4 },
  ],
  beds: [{ line: line('731,-1741 744,-1742 884,-1744.8'), width: 2.2 }],
  fittings: [
    { kind: 'bollard', at: posts.join(' '), solid: [0.1, 0.1, 0.86] },
    { kind: 'postBin', scale: BIN_SCALE, at: '755,-1720.1 823,-1721.4 890,-1722.5 925,-1667 686,-1647', solid: [0.15, 0.15, 0.57] },
  ],
  lamps: line('737,-1741.5 766,-1742.4 794,-1743 824,-1743.6 852,-1744.2 882,-1744.8 930,-1642 930,-1617').map(([x, z]) => ({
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
