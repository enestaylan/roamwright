/**
 * The walk behind the white blocks, Ankuva's north aisle and the loop south of it.
 * Estates/08 and road/67 give the drives. Around/30 and estates/108–112 give the
 * stone, lamps and planting. The runs between flights are estimates on the slope.
 * @module
 */
import { GRASS_LITTER } from 'roamwright/geometry/builder/city-surface.js';
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { shape } from './shape.js';
import { PARKING_RISE } from '../data/center-parking.js';
import { BIN_SCALE } from '../bins.js';

const GREEN = 0x335e48,
  STONE = { surface: 'setts', seed: 4, colour: 0x7d7f7e, wear: 0.54, group: 'paving' },
  EDGE = { surface: 'granite', colour: 0x9a9ea0, width: 0.4, wear: 0.44 },
  BAND = { ...EDGE, colour: 0xdcd8cc, width: 0.8 },
  TERRACE = -0.025,
  CROSSING = 1.505,
  // Metres in the frame of the west wall. A level landing runs on between flights.
  runs = [
    [-4, -15],
    [-16.6, -29],
    [-30.6, -43],
    [-44.6, -53.8],
  ],
  rise = 0.6,
  axes = [107, 114],
  stair = {
    surface: 'granite',
    colour: 0x827e73,
    cheeks: { width: 0.18, rise: 0.1 },
    rail: { at: [0, 1], colour: GREEN },
  };

/** The short flights from the west lawn to the terrace, and the steps up to the road. */
export const gardenSteps = {
  flights: [
    ...axes.flatMap(axis =>
      runs.slice(1).map(([to], i) => ({
        ...stair,
        from: [runs[i][1], axis],
        to: [to, axis],
        y0: TERRACE + i * rise,
        y1: TERRACE + (i + 1) * rise,
        width: 4,
        steps: 4,
      })),
    ),
    // The terrace is ten risers below the crossing at the east end of the court.
    {
      from: [131.02, 75.29],
      to: [134.62, 75.35],
      y0: TERRACE,
      y1: CROSSING,
      width: 3.6,
      steps: 10,
      ...stair,
    },
  ],
  aprons: [
    // Hold both ends level all the way to the court and the lowered kerb.
    {...STONE,y:TERRACE,outline:[[130.6,73.49],[130.6,77.09],[131.02,77.09],[131.02,73.49]]}, // prettier-ignore
    {...STONE,y:CROSSING,outline:[[134.62,73.55],[134.62,77.15],[136.6,77.15],[136.6,73.55]]}, // prettier-ignore
    ...axes.flatMap(axis =>
      runs.map(([a, b], i) => ({
        ...STONE,
        edge: EDGE,
        y: TERRACE + i * rise,
        blend: 4,
        outline: [
          [a, axis - 2],
          [b, axis - 2],
          [b, axis + 2],
          [a, axis + 2],
        ],
      })),
    ),
  ],
};

// Road/67. Two angled ranks stand back to back. The outer aisles meet at the
// west end and turn together towards the exit, leaving room under the trees.
const north = softCorners(
    read(
      '548,-1670 594,-1671 623,-1689 629,-1693 632,-1736 638,-1736 640,-1730 651,-1724 654,-1690 663,-1690 663,-1681 643,-1678 615,-1659 602,-1649 548,-1647',
    ),
    3,
  ),
  northRows = [
    [[554, -1663.6], [597.6, -1665.1], -1],
    [[554, -1652.4], [597.6, -1653.9], 1],
    [[601, -1667.7], [612, -1674.7], -1],
    [[607, -1658.3], [618, -1665.3], 1],
  ].map(([a, b, side]) =>
    carPark({
      lot: 'ankuva',
      points: parkingStrip(a, b, side * 5.5),
      aisles: [{ line: [a, b], width: 0 }],
      slant: side * 0.34,
      bay: [2.6, 4.9],
      rise: PARKING_RISE,
    }),
  ),
  // Road/66. The outer rows are short pockets in the belt of trees.
  south = softCorners(read('642,-1539 630,-1538 619,-1525 619,-1478 631,-1465 646,-1465 658,-1483 658,-1526'), 6),
  southRow = carPark({
    lot: 'plaza',
    points: south,
    aisles: [627.4, 649.4].map(x => ({
      line: [
        [x, -1518],
        [x, -1488],
      ],
      width: 6.2,
    })),
    isUsable: ({ x, z }) => (x > 627 && x < 650) || (x < 627 ? Math.abs(z + 1508) < 5 : Math.abs(z + 1500) < 5),
    rise: PARKING_RISE,
  }),
  // Rounded noses leave a full turning lane at both ends of the planted strip.
  borders = [
    '636,-1525 641,-1525 641,-1481 636,-1481',
    '619,-1524 624,-1524 624,-1513.4 619,-1513.4',
    '619,-1502.6 624,-1502.6 624,-1480 619,-1480',
    '653,-1526 658,-1526 658,-1505.9 653,-1505.9',
    '653,-1495.1 658,-1495.1 658,-1483 653,-1483',
    '551,-1673 597,-1675 597,-1670.2 551,-1668.5',
    '551,-1648.7 582,-1649.8 582,-1645 551,-1644',
  ].map(outline => ({ points: softCorners(read(outline), 2.4) })),
  westernGate = read('438.7,-1595 453,-1595 469,-1591 481,-1583 495,-1582 529,-1582'),
  // Leave the screened boundary open at the footpath to the south.
  southWalk = read('525,-1538 525,-1526 522,-1510 515,-1494 501,-1481 476,-1475 446,-1474'),
  // Around/30: the paths cross the foot of both stairs and turn towards the round court.
  paths = [518, 525],
  alleys = paths.flatMap(x =>
    bandedPaving({
      at: [x - 2, -1570],
      bays: [1, 6],
      bay: [3.6, 3.8],
      band: EDGE.width,
      slab: STONE,
      strip: { surface: EDGE.surface, colour: EDGE.colour, wear: EDGE.wear },
    }).aprons.map(({ outline, y, ...stone }) => ({ ...stone, points: outline })),
  ),
  court = roundOutline(545, -1572, 12),
  treesAt = (kind, points, size) => read(points).map(([x, z], i) => ({ x, z, kind, size: size[i % size.length] }));

/** The low green mesh bordering the road (estates/82). */
export const gardenWire = {
  line: read('402,-1536 404,-1518 409,-1500 414,-1490 425,-1478 438,-1469'),
  high: 1.55,
  post: 2.5,
  colour: GREEN,
};

/** Two lots with a shared exit onto the north road and the paths of the park. */
export const park = {
  ways: [28229847, 28229848],
  lots: [...northRows, southRow],
  // Carry the two level ends beyond the last paving joint. The coarse ground
  // otherwise drops away between the edge of an apron and the next grid point.
  grades: [
    { points: read('471,-1549 482,-1549 482,-1533 471,-1533'), y: shape.y + TERRACE + 3 * rise, blend: 16, firm: true },
    { points: read('487,-1549 497,-1549 497,-1533 487,-1533'), y: shape.y + TERRACE + 2 * rise, blend: 10, firm: true },
    { points: read('501,-1549 511,-1549 511,-1532 501,-1532'), y: shape.y + TERRACE + rise, blend: 10, firm: true },
    { points: read('512,-1580 530,-1580 530,-1534 514,-1534 514,-1549 512,-1550'), y: shape.y + TERRACE, blend: 10, firm: true },
    { points: court, y: shape.y + TERRACE, flat: 4, blend: 9, firm: true },
  ],
  beds: [
    ...borders,
    ...[
      '520,-1569 523,-1569 523,-1560 520,-1560',
      '520,-1557 523,-1557 523,-1548 520,-1548',
      '483,-1542.5 514,-1543 514,-1540.2 483,-1539.7',
    ].map(outline => ({ points: softCorners(read(outline), 1), seed: GRASS_LITTER.leaves, colour: 0x695539 })),
  ],
  asphalt: [
    { points: north },
    { points: south },
    { line: read('643,-1685 665,-1685'), width: 6.2 },
    { line: read('634,-1716 634,-1745'), width: 6 },
    { line: read('651,-1548 652,-1532 660,-1523 678,-1522'), width: 6.5 },
    { line: read('571,-1548 591,-1548 605,-1549 615,-1549 627,-1548 637,-1549 648,-1548 655,-1550 668,-1550'), width: 7 },
    { line: read('590,-1548 598,-1543 602,-1532 602,-1504 598,-1484 586,-1476 575,-1476'), width: 6 },
    { line: read('638,-1548 638,-1528'), width: 6 },
  ],
  walks: [
    ...[
      westernGate,
      southWalk,
      read('432,-1611 455,-1610 471,-1603 481,-1583 483,-1565 478,-1544 478,-1537.4'),
      read('518,-1538 540.5,-1538 541,-1544 544,-1560'),
      read('518,-1545 525,-1545'),
      ...paths.map(x => [
        [x, -1547],
        [x, -1538],
      ]),
      read('518,-1558.5 525,-1558.5'),
      ...paths.map(x => [
        [x, -1570],
        [x, -1582],
      ]),
      read('518,-1572 545,-1572'),
      read('479,-1537.4 459,-1537 446,-1541 432.1,-1547'),
      read('520,-1582 520,-1617 523,-1642 536,-1658 550,-1658'),
      read('503,-1582 503,-1604 505,-1647 514,-1695'),
      read('495,-1582 495,-1560 503,-1551 503,-1545'),
      read('573,-1554 607,-1554 634,-1554 663.6,-1554 663.6,-1579'),
      read('602,-1554 602,-1568 610,-1578'),
      read('572,-1542 596,-1542 607,-1536 616,-1523 616.4,-1485 608,-1470 584,-1465 578,-1435 571,-1380'),
      read('467,-1650 475,-1639 488,-1631 504,-1627 520,-1627'),
      read('544,-1560 577,-1561.4 602,-1568'),
      read('480,-1537 486,-1517 499,-1505 516,-1495'),
    ].map(line => ({ ...STONE, line, width: 3.8, edge: EDGE })),
    // Ease the last metres of the side path into the level top of the crossing steps.
    {
      ...STONE,
      points: read('662.8,-1577.4 665.4,-1577.4 665.4,-1574 662.8,-1574'),
      y: shape.y + CROSSING,
      meet: [663.6, -1577.4, 663.6, -1574],
    },
    ...alleys,
    { ...STONE, points: court, edge: EDGE },
    // Around/80. The straight band crosses the field inside the arc.
    { ...BAND, points: roundOutline(545, -1572, 6) },
    { ...STONE, points: roundOutline(545, -1572, 5.15) },
    { ...BAND, line: read('533.1,-1572 556.9,-1572') },
  ],
  fittings: [{ kind: 'postBin', scale: BIN_SCALE, at: '514.9,-1556 507.7,-1534.9 473,-1540 579,-1557', solid: [0.15, 0.15, 0.58] }],
  benches: [
    { x: 515.1, z: -1554.1, looks: Math.PI / 2 },
    { x: 527.9, z: -1563.5, looks: -Math.PI / 2 },
    { x: 504.1, z: -1535.1, looks: Math.PI },
    { x: 490, z: -1547.7, looks: 0 },
    { x: 611, z: -1557, looks: 0 },
  ],
  lamps: [
    // The bent green standard to the right of the arch in road/56.
    { kind: 'roadLamp', x: 633.8, z: -1575.8, ax: 0, az: 1, up: 5.2, bend: 'neck', arm: 1.3, arms: 1, colour: GREEN, headColour: 0x28473a },
    ...read(
      '521.4,-1561.4 521.6,-1549.4 496,-1541.1 483.5,-1541 528,-1522 516,-1503 506,-1535 486,-1534 459,-1540 467,-1588 499,-1578 516.5,-1585 569,-1670.8 594,-1672 613,-1557 642,-1557 613.4,-1515 661,-1497',
    ).map(([x, z]) => ({
      kind: 'dishLamp',
      x,
      z,
      ax: 0,
      az: 1,
      twin: true,
      arm: 0.64,
      up: 3.65,
      round: 0.32,
      colour: GREEN,
    })),
  ],
  trees: [
    ...treesAt(
      'plane',
      '637.8,-1522 639,-1516 638.1,-1504 639,-1490 637.6,-1485 621,-1520 622,-1499 620.7,-1483 655,-1523 656,-1510 655,-1487',
      [0.63, 0.82, 0.54, 0.75],
    ),
    ...treesAt('juniper', '639,-1511 637.4,-1509 639.4,-1497 637.6,-1495 621,-1516 622,-1489 655.4,-1517 656,-1493', [0.79, 0.62, 0.9]),
    ...treesAt(
      'blackPine',
      '623,-1530 612,-1524 611,-1511 614,-1497 618,-1475 626,-1469 661,-1530 663,-1519 661,-1508 661,-1492 655,-1475 649,-1464',
      [0.66, 0.91, 0.72],
    ),
    ...treesAt(
      'chestnut',
      '514,-1566.8 515,-1560 513.6,-1550.2 521.3,-1566.5 521.7,-1555.9 521.5,-1550.9 529.3,-1568 529,-1558 528.5,-1549 520,-1526 531,-1518 518,-1515 503,-1498 492,-1484 512,-1533 508.6,-1541.7 501.2,-1541.6 493,-1541.2 487,-1541.1 495,-1534.3 485,-1533.2 466,-1532 450,-1532 447,-1589 455,-1601 498,-1588 507,-1575 515,-1588',
      [0.78, 0.89, 0.71, 0.96],
    ),
    ...treesAt(
      'spruce',
      '445,-1562 459,-1569 465,-1564 466,-1555 482,-1550 509,-1562 532,-1512 536,-1518 494,-1621 498,-1613 487,-1615 515,-1647 514,-1657 579,-1566 586,-1571',
      [0.91, 0.7, 0.8],
    ),
    ...treesAt(
      'juniper',
      '452,-1545 455,-1544 458,-1543 462,-1542 466,-1542 470,-1542 511,-1549 514,-1548.5 515,-1534 518,-1533 521,-1533 530,-1552 530,-1555 535,-1563 538,-1562 521.6,-1564.5 521.3,-1563.2 521.4,-1553.8 521.6,-1552.6 522,-1548.1 511,-1541.7 509.8,-1541.7 505.7,-1541.7 504.3,-1541.6 502.5,-1541.5 490.4,-1541.2 489,-1541.2',
      [0.65, 0.83, 0.88],
    ),
    ...treesAt(
      'redPlum',
      '474,-1518 468,-1515 469,-1506 478,-1500 480,-1507 488,-1501 490,-1493 504,-1491 529,-1496 536,-1486 453,-1525 443,-1521',
      [0.85, 0.76, 0.98, 1.06],
    ),
    ...treesAt(
      'plane',
      '448,-1617 455,-1621 468,-1625 474,-1614 482,-1608 511,-1618 514,-1630 543,-1675 554,-1671 561,-1670.8 566,-1672.3 575,-1672 583,-1673 590,-1672 596,-1673 602,-1676 556,-1647 562,-1646 570,-1647 579,-1648 611,-1683 628,-1665 645,-1673 655,-1666 660,-1654 662,-1639',
      [0.58, 0.66, 0.5],
    ),
    ...treesAt(
      'ash',
      '581,-1564.9 596,-1560 616,-1564 625,-1561 639,-1562 648,-1565 657,-1563 607,-1530 608,-1518 610,-1504 609,-1492 602,-1477 665,-1515 666,-1505 662,-1483 654,-1467 645,-1459 632,-1459',
      [0.69, 0.82, 0.6],
    ),
  ],
};
