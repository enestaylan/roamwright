/**
 * Sports International's halls and terrace, from the aerial views of the carports and the pool.
 * @module
 */
import { buildSportsGround } from 'roamwright/geometry/towns/court-group.js';
import { bareLand } from '../levels.js';
import { clubParasols, clubThings } from './club.js';
import { estateCourtGroups } from './courts.js';

const CLOTHS = [[[0.24, 0.235, 0.23]], [[0.62, 0.58, 0.5]]], // prettier-ignore
  TERRACE = {
    at: [1222, -1500],
    turn: 0.4,
    shade: pick => ({ sides: 4, reach: 1.9, colours: CLOTHS[pick < 0.35 ? 0 : 1], pole: 'metal' }),
  };

/** Halls, carports, courts and the terrace round the pools, with their obstacles and wire mesh. */
export const clubHalls = () =>
  buildSportsGround({
    heightAt: bareLand,
    at: [1190, -1620],
    roofs: clubThings(),
    groups: estateCourtGroups,
    terrace: { ...TERRACE, places: clubParasols() },
  });
