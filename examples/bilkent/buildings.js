/**
 * The buildings that are walked into, one file each: `buildings/<name>.js` has a plan (docs/walk-in-buildings.md), or a list of plans, as its default, in
 * the campus's own metres, and what stands round it as `around`. A building appears by its file and its name here; the closed body with that name as its
 * `file` in `data/houses.js` then goes.
 * @module
 */
import { withApproach } from './approach.js';
import { SHUT_DORMITORIES } from './dorms/index.js';
import * as faculties from './buildings/a-h-ma.js';
import * as ab from './buildings/ab.js';
import * as ankuva from './buildings/ankuva.js';
import * as b from './buildings/b.js';
import * as center from './buildings/center.js';
import * as coffeeHouse from './buildings/coffee-house.js';
import * as eb from './buildings/eb.js';
import * as ee from './buildings/ee.js';
import * as fa from './buildings/fa.js';
import * as fb from './buildings/fb.js';
import * as fc from './buildings/fc.js';
import * as fd from './buildings/fd.js';
import * as ff from './buildings/ff.js';
import * as foodCourt from './buildings/food-court.js';
import * as g from './buildings/g.js';
import * as l from './buildings/l.js';
import * as libraryA from './buildings/library-a.js';
import * as libraryB from './buildings/library-b.js';
import * as marmara from './buildings/marmara.js';
import * as mescit from './buildings/mescit.js';
import * as meteksan from './buildings/meteksan.js';
import * as mosque from './buildings/mosque.js';
import * as odeon from './buildings/odeon.js';
import * as odeonBackstage from './buildings/odeon-backstage.js';
import * as rectorate from './buildings/rectorate-ea.js';
import * as sa from './buildings/sa.js';
import * as saygun from './buildings/saygun.js';
import * as sb from './buildings/sb.js';
import * as laboratories from './buildings/sn-sl.js';
import * as sportsHall from './buildings/sports-hall.js';
import * as t from './buildings/t.js';
import * as v from './buildings/v.js';
import * as yurt69 from './buildings/yurt-69.js';
import * as canteen from './buildings/yurt-kantini.js';
import * as yurt71 from './buildings/yurt-71.js';
import * as yurt72 from './buildings/yurt-72.js';
import * as yurt73 from './buildings/yurt-73.js';
import * as yurt74 from './buildings/yurt-74.js';
import * as yurt75 from './buildings/yurt-75.js';
import * as yurt76 from './buildings/yurt-76.js';
import * as yurt77 from './buildings/yurt-77.js';
import * as yurt78 from './buildings/yurt-78.js';
import { HALL_BINS } from './bins.js';

/** The files by their names: what makes a closed body give way to a building with rooms. */
export const BUILDINGS = {
  'a-h-ma': faculties,
  ab,
  ankuva,
  b,
  center,
  'coffee-house': coffeeHouse,
  eb,
  ee,
  fa,
  fb,
  fc,
  fd,
  ff,
  'food-court': foodCourt,
  g,
  l,
  'library-a': libraryA,
  'library-b': libraryB,
  marmara,
  mescit,
  meteksan,
  mosque,
  odeon,
  'odeon-backstage': odeonBackstage,
  'rectorate-ea': rectorate,
  sa,
  saygun,
  sb,
  'sn-sl': laboratories,
  'sports-hall': sportsHall,
  t,
  v,
  'yurt-69': yurt69,
  'yurt-kantini': canteen,
  'yurt-71': yurt71,
  'yurt-72': yurt72,
  'yurt-73': yurt73,
  'yurt-74': yurt74,
  'yurt-75': yurt75,
  'yurt-76': yurt76,
  'yurt-77': yurt77,
  'yurt-78': yurt78,
};

/** The plan of every one of them, each with what stands round it: for the ground (`campusGround`) and for `standWorldPremises`. */
export const plans = Object.values(BUILDINGS).flatMap(file =>
  [file.default].flat().map((plan, i) =>
    withApproach({
      ...plan,
      style: { ...plan.style, things: { ...HALL_BINS, ...plan.style?.things } },
      around: plan.around ?? [file.around].flat()[i],
    }),
  ),
);

/** With them the houses that are shut but told in full: every plan that the ground lies round. */
export const laidPlans = [...plans, ...SHUT_DORMITORIES];
