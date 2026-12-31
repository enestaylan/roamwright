/**
 * How far the campus and the quarter before its gate are laid, how far one may go in them, and what is known to the page of the country round both.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { ESTATES } from '../estates/extent.js';
import { borderBeside } from 'roamwright/motion/visitor/soft-border.js';

/** The oblong the campus's own data fills, where the far land and its haze end and how far one sees, all in metres from the square, and the colour in which both lands meet. */
export const COUNTRY = Object.freeze({
  hole: Object.freeze({ x0: -704, z0: -2064, x1: 1600, z1: 896 }), // the border and as much again past it, on the lines of the coarse ground
  reach: 12800,
  colour: 0x988962, // of the campus's own land at its edge
  rim: 24000, // where its haze closes: past the last hills
  sees: 13000, // metres, by a clear summer's day
});

// Where one may go as one likes: the campus, the shops with the hotel before its gate, the mosque, the sports club and the estates.
const PLACES = [
    '1030,-1640 1130,-1760 1220,-1720 1300,-1450 1250,-1330 1160,-1330',
    '-400,-300 -290,-510 0,-690 180,-880 250,-1090 290,-1080 260,-700 560,-620 530,0 420,300 70,640 -220,690 -527,719 -554,458 -400,330 -480,-50',
    '390,-1360 640,-1450 925,-1580 925,-1750 660,-1760 390,-1640',
    '920,-1765 1060,-1770 1130,-1862 1190,-1880 1212,-1940 1206,-1990 1170,-1965 1090,-1905 1000,-1862 940,-1806',
  ],
  // and the ways between them: the avenue out of the gate to the traffic lights, the boulevard, the street to the gates of the east campus
  WAYS = [
    '579,-1738 660,-1746 740,-1753 853,-1757 940,-1740', // 1597. Cadde behind the shops
    '-10,-419 -38,-656 -5,-762 279,-1160 341,-1219 431,-1266 472,-1289 837,-1468 1024,-1677 1030,-1770',
    '1024,-1677 1047,-1635 1159,-1375 1170,-1324 1208,-1268 1243,-1168 1238,-847 1392,-153 1399,23',
    '1170,-1324 1150,-1268 955,-975 944,-853 955,-696 991,-583 1063,-469 1278,-120 1349,-3 1399,-17',
  ];

/** The end of it for whoever walks or flies: a hundred metres past the last place one may visit, and before it one slackens, so that nobody runs against it. */
export const BORDER = {
  border: borderBeside({ lines: WAYS.map(readMapLine), outlines: [...PLACES.map(readMapLine), ESTATES], reach: 100 }),
  softBorder: 45,
};

/** The trees of the hills round it, as `createFarCountry` takes them: planted black pines before all, as in the photographs, some cedars, and ash and maple where there is water; their green as dull as it is there. */
export const AROUND_TREES = { conifers: ['blackPine', 'blackPine', 'cedar'], leafy: ['ash', 'maple'], tint: [0.8, 0.51, 0.48] };
