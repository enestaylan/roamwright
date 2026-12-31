/**
 * The way from Ankuva to the mosque and on to the boulevard, traced over the pictures from above of 2026 (road/90–96) to about a metre: 1597. Cadde behind the Center, the drive, the forecourt, the way out
 * to the north, the car park with its planted islands, and what grows about them. Metres on the map, `x,z x,z ...`. The map has 1597. Cadde as thin lines and of the mosque's ways the car park alone.
 *
 * Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, under the Open Database License (ODbL 1.0), for the lines of 1597. Cadde.
 * @module
 */

const CADDE = { name: '1597. Cadde', isAvenue: true };

/** 1597. Cadde from the corner of Ankuva to where `avenue.js` goes on: one road, then two halves round planted islands, where the street from the lights comes in, then one road again. */
export const CADDE_WEST = [
  { ...CADDE, width: 9.5, line: '579.1,-1737.3 597,-1740 615.1,-1741.7' },
  { ...CADDE, width: 7.6, isOneWay: true, line: '740.7,-1755.4 722,-1756 700,-1755.8 674.1,-1754.6 652,-1751.4 640,-1748.8 626,-1745.8 615.1,-1743.6' },
  { ...CADDE, width: 5.6, isOneWay: true, line: '615.1,-1739.4 630,-1738.8 652,-1738.1 658.8,-1737.9 674.6,-1739.7 690,-1743.8 705,-1747.2 722,-1749.6 740.7,-1750.4' },
  // the street from the lights comes up on two halves, with a turn to the east and one across to the west
  { ...CADDE, width: 5.6, isOneWay: true, line: '658.8,-1737.9 661.6,-1727 665.6,-1711 671.9,-1694.2' },
  { ...CADDE, width: 5.6, isOneWay: true, line: '671.9,-1694.2 673.8,-1712 674.6,-1728 674.6,-1739.7 674.1,-1754.6' },
  { ...CADDE, width: 5, isOneWay: true, line: '652,-1751.4 652,-1738.1' },
]; // prettier-ignore

/** The numbers of the map's ways that are laid here instead, and the two tracks on the hill, which are of earth. */
export const WAYS_HERE = [
  ...[25412596, 227268503, 902039993, 53901520, 1222985672, 227268507, 974771792, 974771793],
  ...[1182663251, 1182663252, 1182663253, 1182663254, 444375817, 225517703, 225517707],
];

const DRIVE = { isDrive: true, isOfMosque: true, look: 'drive' };
/** The drive from 1597. Cadde with the slip beside its planted wedge, the way out to the north past the car park, the way round the founder's garden, and the lane between the car park and the boulevard. */
export const DRIVES = [
  { ...DRIVE, way: 'mosque drive', width: 9, line: '908.5,-1752.8 917,-1763 924,-1773 931,-1785 942.5,-1803.5 953,-1821 963,-1834 971,-1840.4 978,-1844.3' },
  { ...DRIVE, way: 'mosque slip', isMown: true, width: 4.5, line: '924,-1773 930,-1767.5 935.5,-1760 940.5,-1750 944.8,-1737.3' },
  { ...DRIVE, way: 'mosque way', width: 8, line: '1044,-1873.4 1060,-1881.5 1074,-1890.5 1090,-1901.5 1114,-1919 1131,-1932 1151,-1946.5 1168,-1958.5 1183,-1970 1197,-1982.5 1202,-1994 1204,-2004 1211,-2014.5 1225,-2025 1240,-2033.5 1257,-2043' },
  { ...DRIVE, way: 'mosque court', isMown: true, width: 6.5, line: '1050,-1876 1056.4,-1862 1062.6,-1847 1067,-1843.4 1074,-1843.2 1088,-1847.8 1103,-1854.5 1119,-1861.5' },
  { ...DRIVE, way: 'mosque exit', width: 7.5, line: '1206,-1958 1214,-1973 1222,-1991 1231.5,-2010 1238,-2024 1246,-2035 1257,-2043' },
  { ...DRIVE, way: 'mosque link', width: 6, line: '1197,-1982.5 1209,-1987 1221,-1989' },
]; // prettier-ignore

/** Where the way goes on past the kerbs, a strip on the land: the real one bends up to 18 m farther north, over the edge of what is laid. */
export const WAY_ON = { way: 'mosque way on', width: 7, line: '1257,-2043 1279,-2053 1310,-2059.5 1350,-2061 1391.5,-2061' };

/** How high the ways lie: `[x, z, metres]`, each a point of their lines. The forecourt is level with the hall; the land about it falls away to the north. */
export const HEIGHTS = [
  [978, -1844.3, -95.6], [1044, -1873.4, -95.6], [1050, -1876, -95.6], [1060, -1881.5, -95.95], [1074, -1890.5, -97.1], [1090, -1901.5, -98.9], [1114, -1919, -101.2],
  [1131, -1932, -102.8], [1151, -1946.5, -104.6], [1168, -1958.5, -106], [1183, -1970, -107.3], [1197, -1982.5, -108.5], [1062.6, -1847, -95.6], [1088, -1847.8, -95.6], [1103, -1854.5, -96.1],
  [1119, -1861.5, -97.4], [1206, -1958, -104.6], [1214, -1973, -106], [1222, -1991, -107.8],
]; // prettier-ignore

/** The car park: its outline, how it falls (`[x, z, metres]` at two places), and its rows from a planted head to the other. */
export const LOT = {
  outline: '1117,-1867 1113.6,-1881 1115.7,-1892 1119.7,-1902.6 1126.5,-1906.6 1128.5,-1913.4 1133,-1916 1132,-1922 1155,-1940.5 1178,-1958.6 1180.5,-1954.6 1190,-1960 1200,-1961 1207,-1966 1218,-1960 1214,-1938.4 1198,-1900 1180.5,-1879.6 1160,-1870 1140,-1864 1121,-1858.6',
  fall: [[1116, -1862, -97.2], [1180, -1957, -104.3]],
  spines: ['1133,-1896.5 1154,-1887', '1147.5,-1911.5 1177,-1898', '1164,-1925 1193,-1912', '1180.5,-1937.7 1201,-1928.2'],
  // the planted heads, each a run and its breadth
  heads: [
    ['1129,-1893.2 1131,-1899.8', 3], ['1156,-1882.6 1166,-1886', 4.6], ['1137.6,-1908.6 1141,-1911.4 1147,-1916.2', 3.6], ['1180,-1893.6 1189,-1899.4', 7],
    ['1157.6,-1924 1163.6,-1929.6', 4], ['1194.4,-1908.4 1198.6,-1917.4', 3.6], ['1171.6,-1935.8 1179,-1942.4', 4], ['1201.4,-1923.4 1204.8,-1933.2', 3.8],
    ['1123.4,-1879 1129,-1872.6 1141,-1874.8', 5], ['1189.6,-1950 1194,-1952.8 1201,-1951.4 1206.6,-1945', 6],
  ],
}; // prettier-ignore

/** What is laid with small stone or grass between the ways: the wedge by the drive's mouth, the islands of 1597. Cadde, the founder's garden. */
export const GREENS = {
  wedge: '921.6,-1767.4 925.4,-1768.2 930,-1764.6 934.4,-1758.4 938.2,-1750.6 936.4,-1748.4 928,-1751 922,-1757',
  // the narrow one under low shrubs, the one with its trees, the long one of 1597. Cadde, and that between the halves of the street from the lights
  islands: ['618,-1741.8 650,-1746.4 650,-1741 634,-1741.2', '654,-1748.6 672,-1751.4 672,-1742.2 660,-1740.6 654,-1740.8', '676.6,-1751.4 700,-1752.2 722,-1752.6 722,-1751.6 704,-1749.6 690,-1746.4 677,-1742.6', '664,-1736 672,-1736 671.6,-1720 670.4,-1706 667.6,-1714'],
  // the paved yard before the washing wing, with the lane under the trees (road/91)
  yard: '1056.6,-1842.6 1051,-1822 1049.8,-1815.4 1056,-1813.4 1066,-1817 1080,-1822.4 1092,-1827.6 1091,-1831.4 1080,-1828.4 1071.6,-1829 1067.6,-1833 1066,-1841 1062,-1845.4',
  // under the trees between the drive and the west garden
  grove: '938,-1778 948,-1764 962,-1766 976,-1800 984,-1824 976,-1834 966,-1826 950,-1800',
  founder:
    '1062.4,-1871 1067,-1879 1077,-1886 1100,-1901 1120,-1914.6 1128,-1920.6 1129.6,-1916.6 1125,-1909 1117.6,-1904 1113.4,-1892.4 1111,-1881 1114.4,-1867.8 1110.6,-1863 1099,-1857 1086,-1851.6 1073,-1847.6 1068,-1848.6 1063.6,-1858',
}; // prettier-ignore

/** The two stops of the town's buses by the garden (road/94). */
export const BUS_STOPS = '962.8,-1739.4 948,-1725';
/** The slabs they stand on, from the walk of the street to behind their benches. */
export const STOP_SLABS = ['963.3,-1734.3 958.2,-1737.2 959.8,-1740 964.9,-1737.2', '946.8,-1728.9 951.9,-1726 950.3,-1723.2 945.2,-1726'];
/** The narrow walk under the trees beside the drive. */
export const FOOT_WALK = '938.4,-1779.6 947,-1793.4 960,-1813.8 971,-1832 977,-1837 985.4,-1839';
/** The tracks of earth: along the foot of the hill, those the map has on it, and the lane to the lodge. */
export const TRACKS = [
  '905,-1853.7 920,-1845 936,-1853 955,-1862.5 980,-1875 1015,-1893.8 1040,-1911.4 1080.5,-1934 1121,-1959 1156,-1982.3 1175,-1998 1200,-2016 1232,-2039 1262,-2055 1285,-2059 1302,-2058',
  '888.5,-1880.1 904.9,-1905.2 924.5,-1953.4 931.6,-1965.7 989.6,-1995.9 998,-2028 1011.8,-2013.2 1026.7,-2001.3 1040.8,-1995.5 1059.5,-1995.2 1108.8,-2001.3 1150.4,-2000.7 1175,-1998',
  '905,-1853.7 884.5,-1888.8 850.4,-1928.3 827.8,-1965.9 814,-1997.8 832,-2037.6 825.6,-2061',
  '907.6,-1802 915,-1791.6 923.4,-1779',
]; // prettier-ignore

/** The walk of red stones along the southern kerb of 1597. Cadde, over the Center's yard, and the bank of pale concrete that falls from it to the yard. */
export const WALK_SOUTH =
  '676.6,-1716 678.4,-1728 680.6,-1735 685,-1738.4 692,-1740.4 706,-1743.4 722,-1745.8 740.7,-1746.5 770,-1747.1 800,-1748.3 830,-1749.5 853.3,-1750.4 867.4,-1750.6 886.2,-1749.8 907,-1746.4 926,-1738.6 942,-1731.2 946,-1729';
/**
 * The bank of pale concrete between that walk and the yard, 2.5 m of it from above all the way (the satellite of 2026) and up to 8 m high, round the corner by the drive too: its upper edge and its
 * toe, point by point across from one another.
 */
export const BANK = {
  top: '706.0,-1742.3 710.0,-1743.0 715.9,-1743.9 722.0,-1744.7 727.6,-1745.0 733.6,-1745.2 740.7,-1745.4 745.9,-1745.6 751.6,-1745.8 757.7,-1746.0 763.9,-1746.3 770.0,-1746.5 776.0,-1746.7 781.9,-1747.0 788.0,-1747.2 794.0,-1747.5 800.0,-1747.7 806.1,-1747.9 812.3,-1748.1 818.5,-1748.3 824.4,-1748.5 830.0,-1748.7 836.5,-1748.9 842.6,-1749.0 848.3,-1749.2 853.3,-1749.3 860.6,-1749.5 867.4,-1749.5 873.2,-1749.4 879.5,-1749.2 886.0,-1748.7 892.8,-1747.9 899.8,-1746.8 906.6,-1745.3 913.1,-1743.0 919.4,-1740.3 925.4,-1737.6 930.0,-1735.0 932.5,-1731.5 933.0,-1727.0 932.3,-1722.0 930.6,-1717.0',
  foot: '706.5,-1739.3 710.5,-1740.0 716.3,-1740.9 722.3,-1741.7 727.7,-1742.0 733.7,-1742.2 740.8,-1742.4 746.0,-1742.6 751.7,-1742.8 757.8,-1743.0 764.0,-1743.3 770.1,-1743.5 776.1,-1743.7 782.0,-1744.0 788.1,-1744.2 794.1,-1744.5 800.1,-1744.7 806.2,-1744.9 812.4,-1745.1 818.6,-1745.3 824.5,-1745.5 830.1,-1745.7 836.6,-1745.9 842.7,-1746.0 848.4,-1746.2 853.4,-1746.3 860.6,-1746.5 867.4,-1746.5 873.1,-1746.4 879.3,-1746.2 885.7,-1745.7 892.4,-1744.9 899.2,-1743.9 905.8,-1742.4 912.0,-1740.2 918.2,-1737.6 924.1,-1734.9 928.0,-1732.7 929.7,-1730.4 930.0,-1727.1 929.4,-1722.7 927.8,-1718.0',
};
/** The strip of the yard along it, laid at the yard's own level right under that concrete: so short a fall the held land cannot follow. */
export const YARD_EDGE =
  '706.0,-1742.2 710.0,-1742.9 715.9,-1743.8 722.0,-1744.6 727.6,-1744.9 733.6,-1745.1 740.7,-1745.3 745.9,-1745.5 751.6,-1745.7 757.7,-1745.9 763.9,-1746.2 770.0,-1746.4 776.0,-1746.6 781.9,-1746.9 788.0,-1747.1 794.0,-1747.4 800.0,-1747.6 806.1,-1747.8 812.3,-1748.0 818.5,-1748.2 824.4,-1748.4 830.0,-1748.6 836.5,-1748.8 842.6,-1748.9 848.3,-1749.1 853.3,-1749.2 860.6,-1749.4 867.4,-1749.4 873.2,-1749.3 879.5,-1749.1 886.0,-1748.6 892.8,-1747.8 899.8,-1746.7 906.6,-1745.2 913.1,-1742.9 919.4,-1740.2 925.4,-1737.5 929.9,-1734.9 932.4,-1731.5 932.9,-1727.0 932.2,-1722.0 930.5,-1717.0 921,-1717 920,-1727 910,-1731 899,-1734 853,-1735 800,-1735 741,-1735 706,-1732';

/** The low walls: `rail` where a red rail stands on it. */
export const PARAPETS = [
  { rail: true, line: '685.4,-1737.2 692.3,-1739.2 706.2,-1742.2 722,-1744.6 740.7,-1745.3 770,-1746.4 800,-1747.6 830,-1748.6 853.3,-1749.2 867.4,-1749.4 886,-1748.6 906.6,-1745.2 925.4,-1737.5 941.4,-1730.2' },
  { line: '1121.6,-1858 1140,-1863.4 1160.2,-1869.4 1180.9,-1879 1198.6,-1899.7 1214.7,-1938.2 1218.6,-1960' },
]; // prettier-ignore

/** The house with the red roof west of the drive, which the map does not have (road/90). */
export const LODGE = { way: 29, storeys: 1, kind: 'flats', roof: 'red', line: '909.4,-1807.5 926.9,-1818 933,-1808.8 917,-1797.5' };

const BELT = { blackPine: 6, cedar: 1.6, ash: 1.6, locust: 1, maple: 0.6 },
  WOOD = { blackPine: 6, ash: 2, maple: 1.4, locust: 1, cedar: 0.8, plum: 0.4 };

/** The woods round the mosque, as `standWoods` takes them, their outlines read off the same pictures: `rows` where they were planted by a line. */
export const WOODS = [
  { name: 'the row behind 1597. Cadde', kinds: { blackPine: 7, cedar: 1, greenCedar: 1 }, apart: 3.7, size: [0.46, 0.76], clear: 1.6, line: '612,-1752 640,-1760.8 665,-1765 700,-1766.4 716,-1766 716,-1775.5 700,-1776 660,-1773 630,-1766 612,-1760' },
  { name: 'the row before the karting', kinds: { blackPine: 7, cedar: 1, greenCedar: 1 }, apart: 3.7, size: [0.42, 0.68], clear: 1.6, line: '722,-1766 760,-1765.6 800,-1766.6 850,-1766.8 850,-1771.6 800,-1772 760,-1772.4 722,-1774.5' },
  { name: 'below the drive', kinds: { blackPine: 9, cedar: 1 }, apart: 3.8, size: [0.32, 0.54], clear: 1.8, line: '936,-1822 947,-1822 957,-1836 969,-1846 976,-1851 966,-1857 948,-1849 934,-1838' },
  { name: 'below the forecourt', kinds: BELT, apart: 5.1, size: [0.46, 0.8], clear: 2, line: '976,-1851 990,-1857.4 997,-1868 1006,-1871.4 1017,-1870 1041,-1880 1062,-1889 1080,-1901 1108,-1921.6 1140,-1945 1176,-1971.6 1193,-1986 1190,-2002 1150,-1974 1110,-1946 1070,-1922 1036,-1902 1005,-1883 970,-1861' },
  { name: 'between the way and the car park', kinds: { blackPine: 6, ash: 1.6, cedar: 1 }, apart: 4.4, size: [0.4, 0.66], clear: 1.3, line: '1104,-1906 1121,-1919 1135,-1929 1154,-1942.6 1177,-1960 1190,-1963 1200,-1964 1204,-1975 1196,-1975 1180,-1962.6 1150,-1939.4 1132,-1926 1118,-1912' },
  { name: 'above the boulevard', kinds: WOOD, apart: 6, size: [0.56, 0.98], groups: 0.7, ageSpan: 22, clear: 2, line: '1077,-1838 1104,-1850 1122,-1856 1142,-1861 1163,-1867 1184,-1876.6 1201,-1896 1214,-1895 1233,-1886 1231,-1870 1205,-1856 1175,-1843 1150,-1831 1120,-1816 1096,-1802 1080,-1800 1069,-1812 1064,-1824 1072,-1831' },
  { name: 'by the northern bend', kinds: BELT, apart: 5, size: [0.5, 0.86], clear: 2, line: '1224,-1897 1262,-1916 1288,-1906 1300,-1921 1284,-1930 1258,-1927 1228,-1914' },
  { name: 'the grove by the boulevard', kinds: { blackPine: 6, ash: 1 }, apart: 4.6, size: [0.6, 0.95], clear: 2, line: '1296,-1956 1304,-1946 1318,-1950 1322,-1966 1312,-1979 1302,-1977' },
  { name: 'young pines on the slope', kinds: { blackPine: 1 }, apart: 5, size: [0.4, 0.62], clear: 2, line: '1284,-2041 1296,-2050 1306,-2040 1301,-2022 1290,-2020' },
  { name: 'between the two ways out', kinds: { blackPine: 1 }, apart: 3.4, rows: 0.62, size: [0.24, 0.36], clear: 1.6, line: '1219,-2016 1235,-2028 1238,-2025 1226,-2007' },
  { name: 'by the lodge', kinds: BELT, apart: 4.6, size: [0.3, 0.56], clear: 2, line: '921,-1786 931,-1799 937,-1806 939,-1814 930,-1825 922,-1829 905,-1812 903,-1806 914,-1792' },
  { name: 'between the drive and the west garden', kinds: { blackPine: 5, cedar: 1, plum: 1, maple: 1 }, apart: 5.4, size: [0.3, 0.56], clear: 1.6, line: '946,-1777 952,-1769 962,-1769 968,-1790 976,-1811 981,-1826 975,-1831 967,-1822 956,-1804' },
  { name: 'behind the bus stop', kinds: { blackPine: 3, maple: 2, plum: 1 }, apart: 4.6, size: [0.4, 0.7], clear: 2, line: '941,-1766 950,-1764 956,-1757 951,-1747 945,-1752' },
]; // prettier-ignore

/** Single trees and shrubs, `[kind, size, 'x,z ...']`: in the heads of the car park, on the islands of the road, round the founder's garden. */
export const SINGLES = [
  ['blackPine', 0.4, '1184,-1897 1187.6,-1898.4 1158,-1883.6 1206.4,-1945.6 1160,-1927'],
  ['ash', 0.42, '1180.6,-1894.6 1143,-1913 1164,-1885.6 1196.6,-1912.6 1175.6,-1939 1203.2,-1928.4 1127,-1874.6 1137.6,-1874.6 1191.4,-1951.6 1130,-1896.6'],
  ['maple', 0.5, '662,-1747 665.6,-1744.6 663,-1743.2'],
  ['juniper', 0.55, '641.6,-1743.2 644.4,-1743.3 647.2,-1743.4'],
  ['ash', 0.46, '621.6,-1732.4 668.6,-1715.6'],
  ['blackPine', 0.34, '1078,-1884.4 1083,-1888 1088,-1891.6 1093,-1895.2 1098,-1898.6 1103.4,-1902.6 1108.4,-1906.2 1113.4,-1909.8 1118.6,-1913.4 1123.6,-1917'],
  ['plum', 0.6, '1104,-1890 1109,-1876 1097,-1886'],
  ['cedar', 0.44, '1084,-1853.6 1104,-1861.4'],
  ['maple', 0.4, '929,-1759.6 933,-1755'],
]; // prettier-ignore

/** The upright trees beside the drive, from its mouth to the forecourt (road/90): how far from its middle, metres from one to the next, and where along it they begin and end. */
export const DRIVE_ROW = { off: 5.9, apart: 2.9, from: 44, to: 101, kind: 'poplar', size: 0.3 };
