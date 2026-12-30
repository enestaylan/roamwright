/**
 * Ground shared by the estate woods and the edge of the flyable land.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

/** All that is told of here: the two estates, the hills beside them and the woods as far as the campus's own. */
export const ESTATES = readMapLine(
  '-150,-1850 -20,-1850 60,-1800 200,-1705 330,-1790 345,-1640 352,-1500 352,-1400 372,-1340 420,-1305 560,-1360 740,-1440 860,-1500 960,-1590 1030,-1640 1065,-1600 1120,-1480 1165,-1370 1165,-1330 1220,-1240 1240,-1100 1240,-900 952,-900 940,-830 908,-790 906,-600 890,-545 790,-505 740,-530 690,-522 600,-522 570,-600 566,-820 520,-900 -150,-900',
);
