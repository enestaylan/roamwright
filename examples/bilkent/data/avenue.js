/**
 * The divided road past the two gates and the arms of its two sets of lights, in the direction of travel. Keep the points at the side roads and the split before the lights, even on a straight stretch.
 * Widths estimated from the lanes and the kerbs. Coordinates as in map.js.
 *
 * Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, under the Open Database License (ODbL 1.0).
 * Changed by joining consecutive ways, shortening branches and easing the lines apart where the map leaves no room for the planted median.
 * The points of the map are kept and a curve is laid through them.
 * @module
 */

import { curvedLine } from 'roamwright/math/plane/curve.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

/** The fine asphalt on the walks and the approaches to the boarding pads. */
export const AVENUE_WALK = { surface: 'asphalt', colour: 0xada9a8, wear: 0.19 };

const WEST = 'Prof. Dr. İlber Ortaylı Caddesi',
  EAST = 'İhsan Doğramacı Bulvarı',
  GATE = '1600. Cadde',
  NORTH = '1597. Cadde';

/* From the west road above Engineering, past the main gate and the two sets of lights, then down to the east gate. */
const WAYS = [
  {
    leg: 'out',
    name: WEST,
    width: 7,
    isOneWay: true,
    line: '-10.3,-419.3 -10.8,-427 -12.4,-437.5 -20,-496.2 -36.3,-595.4 -38.3,-628.5 -38.5,-655.7 -37.1,-681.8 -35.2,-691.5 -23.5,-720.4 -4.3,-763.5 14.8,-792.4 91.4,-886.6 130.4,-941 241.6,-1106.2 279.9,-1159.7 313.7,-1195.2 340.3,-1218.9 356.2,-1227.4 373,-1235 382,-1238.2 393.6,-1242.7 403.4,-1247.8 415.4,-1255.6 430.9,-1266.2 472.1,-1289.5 482.5,-1295.4 484.9,-1296.7 506.4,-1307.3 623.6,-1363.6 722,-1408.6 727.7,-1411.1 747.2,-1420.6 751.1,-1422.6 760.3,-1427.3 799.1,-1447 835.3,-1466.9 851.8,-1479.3 865.1,-1490.9 890.6,-1518.7 959.9,-1600.1 996.4,-1640.5 1012.6,-1662.7 1014.4,-1664.9 1024.4,-1677.4',
  },
  {
    leg: 'back',
    name: WEST,
    width: 7,
    isOneWay: true,
    line: '1015.6,-1684.5 1006.1,-1672.7 993.1,-1655.2 984,-1642.8 951,-1605.3 921,-1570 890.5,-1532.7 877.6,-1518.3 867.2,-1507.7 852,-1493 837.7,-1481.3 812,-1464.3 801.9,-1459.3 791.4,-1454.1 759,-1437.8 754.9,-1436 746,-1431.6 717.7,-1418.5 711,-1415.4 607.3,-1365 593.4,-1358.6 500.6,-1319.1 479.1,-1309.5 476.1,-1308.2 464.2,-1303 418.3,-1283 400.4,-1278.5 392.1,-1275.6 385.9,-1272.9 377.1,-1266.6 367.9,-1258.6 347.4,-1240 340.8,-1233.6 314.8,-1208.2 278.4,-1171.2 260.2,-1148.8 123.5,-945.5 89.8,-897.8 0.3,-790.3 -23.2,-754.1 -48.4,-702.6 -51.2,-696.1 -53.4,-689.3 -53.9,-680.5 -52.7,-660.3 -26.1,-449.2 -25.1,-438.3 -24.7,-427.5 -24.6,-417.6',
  },
  {
    leg: 'south',
    name: EAST,
    width: 6.1,
    isOneWay: true,
    line: '1024.4,-1677.4 1034.3,-1662.2 1047.2,-1634.9 1060.4,-1605.5 1154.7,-1384.4 1158.6,-1375 1162.2,-1365.6 1166.5,-1349.2 1167.9,-1341.1 1168.7,-1334.6 1169.1,-1329.3 1169.5,-1323.9 1169.7,-1319.3 1171.1,-1313.6 1173.1,-1308.4 1175.2,-1304.9 1180.6,-1297.9 1186.5,-1292.1 1187.6,-1291 1207.8,-1267.8 1210.7,-1264.3 1216.4,-1253.8 1222.4,-1238.2 1228.9,-1219 1230.8,-1213.2 1238.3,-1194 1242.9,-1168.5 1245.7,-1126.3 1245.9,-1109.8 1234.8,-887.3 1235.3,-879.3 1236.3,-866.6 1237.7,-846.6 1247.6,-785.5 1288.5,-606.5 1291,-595.7 1325.7,-428.8 1392.1,-153.4 1398.2,-109.2 1400.2,-63.8 1399.3,-21.9 1399.2,-16.8',
  },
  {
    // Allow three metres between the kerbs past the hotel. The two turns opposite the hotel meet this line ten metres apart.
    leg: 'north',
    name: EAST,
    width: 6.1,
    isOneWay: true,
    line: '1410.5,-0.9 1410.9,-17.1 1409.4,-57 1409.1,-81.7 1407.3,-110 1401,-155.4 1335,-430.7 1299.7,-598.6 1297.4,-608.6 1275.5,-704.3 1256.48,-787.3 1246.6,-848 1244,-885.8 1246.3,-935.2 1254.8,-1125.5 1253.2,-1154.7 1250.9,-1177.3 1247.6,-1194.3 1238,-1220.4 1234.1,-1232.1 1227.3,-1251.1 1216.8,-1279.1 1211.3,-1290.5 1202.6,-1309.7 1191.7,-1335.5 1128.6,-1489.1 1114.1,-1520.9 1089.4,-1574 1061.2,-1646.4 1050.4,-1670.6 1048.8,-1674.3 1047,-1677.4 1036.8,-1688.5 1024.7,-1697 1015.6,-1684.5',
  },
  // Across the reservation at the main gate, the shopping centre, the northern lights and the turn for 1600. Cadde.
  { width: 7, line: '464.2,-1303 472.1,-1289.5' },
  { width: 7, line: '500.6,-1319.1 506.4,-1307.3' },
  { width: 6, isOneWay: true, line: '746,-1431.6 751.1,-1422.6' },
  { width: 6, isOneWay: true, line: '760.3,-1427.3 754.9,-1436' },
  { width: 6, isOneWay: true, line: '1015.6,-1684.5 1024.4,-1677.4' },
  { width: 6, isOneWay: true, line: '1024.4,-1677.4 1036.8,-1688.5' },
  {
    leg: 'slip',
    width: 4.8,
    isOneWay: true,
    line: '996.4,-1640.5 1010.9,-1644.7 1017.3,-1646.3 1023.5,-1647 1032.7,-1644.9 1039.9,-1641.7 1043.8,-1638.5 1047.2,-1634.9',
  },
  { width: 6, isOneWay: true, line: '1191.7,-1335.5 1186.8,-1335.6 1182.5,-1334.3 1177.6,-1332 1173.4,-1328.8 1169.5,-1323.9' },
  { width: 6, isOneWay: true, line: '1187.6,-1291 1192,-1294.4 1196.5,-1298.4 1199.4,-1302.1 1200.7,-1305 1202.6,-1309.7' },
  { width: 6, isOneWay: true, line: '1297.4,-608.6 1288.5,-606.5' },
  { width: 6, isOneWay: true, line: '1291,-595.7 1299.7,-598.6' },
  // The guardhouse sits between the two drives. The circle inside it carries the return turn.
  { leg: 'entry', name: GATE, width: 7, isOneWay: true, line: '1399.2,-16.8 1384.6,-16.6 1368.7,-17' },
  {
    leg: 'circle',
    name: GATE,
    width: 6,
    isOneWay: true,
    line: '1368.7,-17 1367.7,-17.9 1365.8,-19.6 1362.2,-21.2 1358.3,-21.5 1354.5,-20.6 1351.2,-18.6 1348.8,-15.6 1347.4,-11.9 1347.2,-7.9 1348.7,-3.4 1350.9,-0.8 1354.3,1.5 1358.2,2.5 1362.3,2.1 1366,0.5 1367.6,-0.7 1368.9,-2.4 1370.8,-6 1371.3,-9.8 1370.6,-13.6 1368.7,-17',
  },
  { leg: 'exit', name: GATE, width: 5.6, isOneWay: true, line: '1368.9,-2.4 1383.9,-2.7 1390.2,-2.8 1399.5,-2.3 1410.5,-0.9' },
  // the way in from the south, round a planted wedge (road/64)
  { name: GATE, width: 4.6, isOneWay: true, line: '1399.4,16.5 1396.8,12.6 1392.5,10 1387.6,8 1382,4.8 1376.5,0.8 1371,-2.4' },
  { name: EAST, width: 7, isOneWay: true, line: '1399.2,-16.8 1399.5,-2.3' },
  // The lights by Park Sitesi: the arm from the north, its two free right turns, and the drives in and out opposite.
  { name: NORTH, width: 8, line: '671.9,-1694.2 672.4,-1685.5 670.9,-1607.7' },
  {
    arm: 'lights in',
    aside: 0.6, // for the two halves touch along here
    corner: 1,
    name: NORTH,
    width: 7,
    isOneWay: true,
    line: '670.9,-1607.7 669.8,-1597 668.6,-1589.1 668.4,-1587.1 667.9,-1571.9 667.9,-1562.9 668.3,-1549.8 668.9,-1545.9 670.6,-1537.7 674.7,-1526.5 678.4,-1517.8 685.1,-1506.8 688.4,-1501.2 694.9,-1492.2 714.8,-1471.9 727.3,-1457.8 730.6,-1453.9 732.9,-1451.3 735,-1448.8 737.1,-1446.1 740.5,-1441.5 744.3,-1434.9 746,-1431.6',
  },
  {
    arm: 'lights out',
    aside: 0.6,
    corner: 1,
    name: NORTH,
    width: 6.5,
    isOneWay: true,
    line: '754.9,-1436 749.8,-1444.5 745.6,-1450.6 738.4,-1458.6 727.7,-1469.4 721.2,-1475.4 718,-1478.4 695,-1499.8 690.9,-1506.1 684.6,-1516.2 682.5,-1520 680.5,-1524.4 677.8,-1531.8 674.1,-1539.3 672.8,-1546.6 672.4,-1549.7 672.8,-1555.9 673.2,-1566.7 673.7,-1583 673.8,-1586.5 673.2,-1596.1 670.9,-1607.7',
  },
  {
    name: NORTH,
    width: 8,
    line: '493.3,-1339.9 510.3,-1346.8 533.2,-1357.3 551.1,-1366.7 571.8,-1378.9 592.8,-1394.9 608.7,-1407.3 634.2,-1429.6 639.4,-1434.5 646.6,-1440.6',
  },
  {
    name: NORTH,
    width: 6,
    isOneWay: true,
    line: '646.6,-1440.6 660.7,-1448.4 685.6,-1469.9 688.1,-1471.4 692,-1473.1 696.8,-1473.8 703.2,-1473.8 709.3,-1473.1 714.8,-1471.9',
  },
  { name: NORTH, width: 5, isOneWay: true, line: '694.9,-1492.2 675.4,-1470.8 655.8,-1452.3 646.6,-1440.6' },
  {
    arm: 'lights from east',
    width: 4.8,
    isOneWay: true,
    line: '791.4,-1454.1 779,-1451.1 771.7,-1449.9 767.1,-1449.9 762,-1450.4 753.6,-1452.6 746.7,-1455.1 738.1,-1458.6',
  },
  {
    arm: 'lights to west',
    width: 5,
    isOneWay: true,
    line: '727.6,-1457.8 729,-1451.4 729.4,-1446.4 729.2,-1443.2 728.5,-1439.6 727.1,-1434.8 725.5,-1430.4 722.9,-1425.9 720.8,-1422.6 717.7,-1418.5',
  },
  { arm: 'park in', width: 5, isOneWay: true, line: '727.7,-1411.1 741.5,-1397.9 751.4,-1389.2 760.1,-1379.9 768,-1357.8 776.6,-1330.4' },
  {
    arm: 'park out',
    width: 5.5,
    isOneWay: true,
    line: '820.2,-1380.1 807.4,-1376.2 784.8,-1377.2 771.6,-1381.9 760.9,-1393.3 757,-1405.4 756.4,-1413 757.6,-1420.4 760.3,-1427.3',
  },
  { width: 6, line: '875.3,-1441.4 865.3,-1432.1 848.8,-1414 820.2,-1380.1 776.6,-1330.4 754.9,-1296.1' },
  { width: 6, line: '776.6,-1330.4 789.1,-1317.3 814,-1295.5 833.7,-1279.4 840.8,-1263.7' },
  // The great junction in the north: 1597. Cadde again, the boulevard going on to the north-east, and the free right turns.
  {
    name: NORTH,
    width: 11,
    line: '740.7,-1753 770,-1753.6 800,-1754.8 830,-1756 853.3,-1756.9 867.2,-1757.3 886.9,-1756.3 908.5,-1752.8 928.7,-1744.7 944.8,-1737.3 966,-1725.5',
  },
  { arm: 'west in', name: NORTH, width: 6.5, isOneWay: true, line: '964.6,-1723 984.5,-1709.9 1007.6,-1692 1015.6,-1684.5' },
  { arm: 'west out', name: NORTH, width: 6.5, isOneWay: true, line: '1024.7,-1697 992.1,-1716 967.4,-1728' },
  {
    arm: 'west right',
    width: 5,
    isOneWay: true,
    line: '984.5,-1709.9 990.1,-1701.1 994.5,-1692.4 997.1,-1683.8 998.7,-1675.3 998,-1664.7 993.1,-1655.2',
  },
  {
    arm: 'north out',
    name: EAST,
    width: 8,
    isOneWay: true,
    line: '1036.8,-1688.5 1071.2,-1726.9 1087.5,-1744.4 1103.4,-1761.6 1111.3,-1770 1120.6,-1778.5 1136.9,-1789.7 1162.3,-1803.8 1180.8,-1813.1 1198,-1820.9 1234.1,-1838.4 1260.8,-1853.4 1275.1,-1862.1 1289.8,-1873.1 1299.3,-1881.6 1307.8,-1891.4 1320.7,-1908.2 1336,-1930.5',
  },
  {
    arm: 'north in',
    name: EAST,
    width: 10,
    lanes: 3,
    isOneWay: true,
    line: '1322.7,-1931.5 1310.2,-1912.2 1297.5,-1896.4 1287,-1886.2 1275.8,-1877.2 1266.2,-1870.9 1241.9,-1856.4 1204.5,-1839.6 1165.1,-1822.3 1127.2,-1804 1116.3,-1797.4 1106.5,-1790.4 1094.5,-1781.3 1084.1,-1771.7 1056.9,-1738.7 1030.1,-1704.4 1024.7,-1697',
  },
  { arm: 'south right', width: 5, isOneWay: true, line: '1061.2,-1646.4 1057,-1683.8 1060.5,-1700.5 1064.8,-1712.1 1071.2,-1726.9' },
  { arm: 'north right', width: 5, isOneWay: true, line: '1056.9,-1738.7 1038.1,-1727.6 1022.7,-1720.1 1013.5,-1717.4 992.1,-1716' },
];

const curved = line =>
  curvedLine(readMapLine(line))
    .map(point => point.map(v => +v.toFixed(2)).join())
    .join(' ');

/** Each carriageway, slip lane and arm: a `leg` of the divided road, an `arm` of one of the two junctions with lights, or a link between them. */
export const AVENUE = WAYS.map(way => ({ ...way, line: curved(way.line) }));

/** The open middle of the two junctions with lights: `[x, z]` and metres across. */
export const MIDDLES = [
  { line: [[752, -1429]], width: 17 },
  { line: [[1025, -1686]], width: 25 },
]; // prettier-ignore

/** The mouths of the two side streets by Engineering, from kerb to kerb. */
export const SIDE_STREETS = [
  [[-0.2,-431.9],[3.7,-428.2]],
  [[8.1,-406.2],[6.6,-401.2]],
]; // prettier-ignore

/** Where one crosses: both halves face the same point in the reservation. Read off the pictures from above (road/61, 62, 63, 69, 71). */
export const ON_EAST = [[1207, -1282], [1248, -1172], [1240, -833], [1280, -675], [1300, -590]]; // prettier-ignore
/** The same at the main gate, on each carriageway. */
export const AT_GATE = { out: [[480, -1294]], back: [[474.5, -1307.5]] };
/** The bars on the hill above the library, going up: before the stops, above the streets of the staff, by the way to UMRAM, below and above the circle (road/80, 72, 58, north/46). */
export const BARS_UPHILL = [[-3.6,-231],[-14.2,-451],[-23.3,-515.6],[-38.2,-665],[-21.1,-726.2]]; // prettier-ignore
/** The bars there, going down. */
export const BARS_DOWNHILL = [[-12.8,-231],[-25.6,-451],[-34.5,-515.8],[-53.1,-665],[-34.5,-731.8]]; // prettier-ignore

/** The rubber hump before the main gate, metres and colour. */
export const HUMP = { high: 0.055, deep: 0.46, panel: 0.44, alternate: 0x77705e };
/** Where it lies, on the way in, with a cover abreast of it on the outer walk. */
export const HUMP_AT = [550.1, -1339.2];

/** How far east the stone of the walks changes, on a straight below the gate. */
export const STONE_CHANGES = 300;

/** The approaches that have lights, each with the other half of its crossing. The free turns have yield lines of their own. */
export const APPROACHES = { GATE: 0, CENTER: 1, SHOPS: 2, PARK: 3, WEST: 4, NORTH: 5, EAST: 6, MOSQUE: 7 };

/** Where one crosses, on which carriageway, and how far before it the cars stop. `bare` is a line to stop at with no crossing. */
export const AT_LIGHTS = [
  { light: APPROACHES.GATE, on: 'back', at: [734.3, -1426] },
  { light: APPROACHES.GATE, on: 'out', at: [738.1, -1419.3], stop: -2.5 },
  { light: APPROACHES.CENTER, on: 'back', at: [761.2, -1440.2], bare: true },
  { light: APPROACHES.SHOPS, on: 'lights in', at: [742.3, -1438.4], stop: -2.6 },
  { light: APPROACHES.SHOPS, on: 'lights out', at: [750.6, -1443.8] },
  { on: 'lights from east', at: [756.3, -1451.3], stop: -2.5 },
  { on: 'lights to west', at: [727.4, -1434.9] },
  { light: APPROACHES.PARK, on: 'park out', at: [755.4, -1418.2], stop: -2.2 },
  { on: 'park out', at: [755.8, -1412.2], bare: true },
  { on: 'park out', at: [756.2, -1410.2] },
  { light: APPROACHES.WEST, on: 'out', at: [1014.4, -1664.9], stop: -2.6 },
  { light: APPROACHES.WEST, on: 'back', at: [1006.1, -1672.7] },
  { light: APPROACHES.EAST, on: 'south', at: [1034.3, -1662.2] },
  { light: APPROACHES.EAST, on: 'north', at: [1047, -1677.4], stop: -2.6 },
  { on: 'south right', at: [1057, -1683.8], stop: -2.5 },
  { on: 'slip', at: [1023.5, -1647], stop: -2.5 },
  { light: APPROACHES.NORTH, on: 'north in', at: [1032.9, -1706.2], bare: true },
  { light: APPROACHES.MOSQUE, on: 'west in', at: [1007.6, -1692], bare: true },
];
