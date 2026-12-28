/**
 * Where Galata lies, in numbers: its heights, shores, streets and the great buildings round it, trimmed from two open sources to what the
 * worlds that stand here use. Metres from 41.02563 N, 28.97417 E: x to the east, z to the south, heights over the sea. A line is written
 * `x,z x,z ...`, as `readMapLine` reads it.
 *
 * Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright, under the Open Database License (ODbL 1.0), which holds
 * for this file. Taken on 28 December 2026. Changed: fewer points, the widths of streets measured between the houses beside them, names of
 * surfaces, the far shores (`estimate`) and `spots` set by hand.
 *
 * Heights: EU-DEM, 25 m, read through opentopodata.org; produced using Copernicus data and information funded by the European Union.
 * Changed: smoothed and lowered by a fifth, 10 m at the most, since the model rides on the roofs, so that they are an estimate of the
 * bare ground.
 * @module
 */

/** Who made the numbers: for the page's credits. */
export const CREDITS = Object.freeze([
  { text: 'Map data © OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' },
  {
    text: 'Heights: EU-DEM (25 m) through opentopodata.org, produced using Copernicus data and information funded by the European Union',
    url: 'https://www.opentopodata.org',
  },
]);

/** The middle of the sheet on the globe. */
export const ORIGIN = Object.freeze({ latitude: 41.02563, longitude: 28.97417 });

/** The heights of the hill, the first row in the north. */
export const HILL = Object.freeze({
  columns: 35,
  rows: 38,
  x0: -392.2,
  z0: -340.9,
  spacing: [24.7, 25.211],
  // prettier-ignore
  values: [
    13.5, 14.8, 16.6, 18.2, 20.1, 22.2, 24.8, 28.3, 33.3, 39.1, 45.7, 50.8, 54.4, 56.9, 58.9, 60.9, 63.1, 64.9, 65.5, 64.9, 63.9, 62.3, 59.9, 56.7, 52.3, 46.5, 39.3, 32.6, 27, 23.2, 21.2, 20.3, 19.9, 19.9, 20.2,
    13.8, 15.2, 17.1, 18.9, 20.9, 23, 25.6, 29, 33.7, 39, 44.7, 49.3, 52.5, 54.8, 56.8, 58.9, 61.4, 63.5, 64.4, 64, 63, 61.6, 59.4, 56.2, 51.9, 46.2, 39, 32.2, 26.5, 22.6, 20.4, 19.4, 19, 18.9, 19,
    14.6, 15.9, 17.9, 19.8, 21.9, 24.2, 26.6, 29.8, 33.8, 38.4, 43.2, 47, 49.8, 52, 54, 56.2, 58.9, 61.4, 62.6, 62.5, 61.8, 60.5, 58.4, 55.3, 51.1, 45.4, 38.3, 31.5, 25.7, 21.6, 19.3, 18, 17.4, 17.1, 17.3,
    15.6, 16.9, 18.7, 20.6, 22.8, 25, 27.4, 30.2, 33.7, 37.8, 41.9, 45.3, 47.7, 49.9, 52, 54.4, 57.3, 59.8, 61.1, 61.2, 60.6, 59.3, 57.1, 54, 49.6, 43.8, 37, 30.5, 24.8, 20.7, 18.2, 16.6, 15.7, 15.3, 15.4,
    17, 18.2, 19.8, 21.6, 23.7, 25.8, 28.1, 30.6, 33.8, 37.5, 41.2, 44.3, 46.7, 48.9, 51.2, 53.8, 56.6, 59, 60.2, 60.4, 59.7, 58.2, 55.8, 52.3, 47.6, 41.4, 35.2, 29.1, 23.8, 19.9, 17, 15.1, 14, 13.6, 13.6,
    18.2, 19.4, 21, 22.7, 24.7, 26.8, 29, 31.3, 34.2, 37.6, 40.9, 43.9, 46.3, 48.5, 51, 53.8, 56.5, 58.7, 59.9, 60, 59.1, 57.2, 54.4, 50.5, 45.4, 39.3, 33.4, 27.7, 22.9, 19.1, 16.1, 13.8, 12.5, 12.1, 12,
    19.1, 20.3, 22, 23.8, 25.8, 27.8, 29.8, 32.2, 35, 38.1, 41, 43.7, 46, 48.4, 51, 53.8, 56.4, 58.4, 59.5, 59.4, 58.2, 55.8, 52.4, 48.2, 43, 37.4, 31.9, 26.5, 22.1, 18.4, 15.3, 12.9, 11.4, 10.9, 10.8,
    19.8, 21, 23, 24.8, 26.6, 28.5, 30.4, 32.7, 35.5, 38.4, 41, 43.4, 45.7, 48.2, 50.9, 53.6, 56.1, 57.8, 58.5, 58.1, 56.4, 53.6, 49.8, 45.5, 40.4, 35.7, 30.5, 25.6, 21.4, 17.8, 14.8, 12.4, 10.8, 10.1, 9.8,
    20.3, 21.7, 23.6, 25.4, 27, 28.6, 30.4, 32.6, 35.3, 38, 40.4, 42.8, 45, 47.5, 50.2, 52.9, 55.1, 56.5, 56.7, 55.7, 53.5, 50.4, 46.6, 42.3, 38.1, 33.8, 29.2, 24.8, 21, 17.6, 14.7, 12.4, 10.7, 9.8, 9.4,
    20.6, 21.9, 23.7, 25.3, 26.7, 28.2, 29.8, 31.8, 34.2, 37, 39.4, 41.7, 43.9, 46.3, 48.9, 51.3, 53.2, 54.3, 54.1, 52.6, 49.9, 46.6, 42.8, 39, 35.5, 31.7, 27.6, 23.8, 20.4, 17.4, 14.8, 12.6, 11, 9.8, 9.3,
    20.2, 21.5, 23.1, 24.5, 25.7, 27, 28.5, 30.2, 32.6, 35.2, 37.8, 39.9, 42.4, 44.7, 47, 49, 50.4, 51.1, 50.7, 48.9, 46, 42.5, 39, 35.8, 32.5, 29.1, 25.7, 22.6, 19.7, 17.1, 14.8, 12.8, 11.3, 10.1, 9.4,
    19, 20.2, 21.8, 23, 24.1, 25.3, 26.6, 28.2, 30.5, 33, 35.6, 38, 40.4, 43, 45.1, 46.6, 47.5, 47.8, 47, 44.8, 41.6, 38.4, 35.2, 32.1, 29.1, 26.3, 23.5, 21, 18.8, 16.6, 14.6, 12.8, 11.4, 10.2, 9.6,
    17, 18.3, 19.8, 21, 22, 23.2, 24.6, 26.3, 28.4, 30.8, 33.2, 35.8, 38.6, 41.3, 43.5, 44.7, 45.2, 44.8, 43.3, 40.4, 37.4, 34.3, 31.2, 28.4, 25.8, 23.6, 21.5, 19.6, 17.8, 15.9, 14.1, 12.5, 11.1, 10.2, 9.7,
    14.8, 15.9, 17.4, 18.6, 19.8, 21, 22.6, 24.6, 26.7, 29, 31.3, 34, 37, 39.7, 41.8, 42.9, 42.9, 41.7, 39.4, 36.4, 33.3, 30.2, 27.4, 25, 23, 21.2, 19.5, 18, 16.4, 14.8, 13.2, 11.8, 10.7, 10, 9.7,
    12.6, 13.7, 15.1, 16.3, 17.6, 19.1, 20.9, 23, 25.3, 27.5, 29.9, 32.8, 35.8, 38.3, 39.9, 40.7, 40.1, 38.4, 35.7, 32.6, 29.4, 26.5, 24, 22.1, 20.5, 19, 17.6, 16.2, 14.9, 13.5, 12.2, 11.1, 10.3, 9.8, 9.6,
    10.8, 11.8, 13.2, 14.5, 15.9, 17.6, 19.5, 21.7, 24, 26.3, 28.9, 31.8, 34.8, 37, 38.3, 38.6, 37.4, 35.1, 32.2, 29.1, 26.2, 23.6, 21.4, 19.8, 18.3, 17, 15.8, 14.6, 13.4, 12.3, 11.4, 10.6, 9.9, 9.6, 9.6,
    9.5, 10.5, 11.8, 13.1, 14.6, 16.4, 18.4, 20.6, 22.7, 25, 27.5, 30.5, 33.2, 35.3, 36.4, 36.3, 34.7, 32, 29.1, 26.3, 23.7, 21.4, 19.4, 17.9, 16.6, 15.4, 14.2, 13.2, 12.2, 11.4, 10.8, 10.2, 9.8, 9.5, 9.4,
    8.7, 9.6, 10.8, 12.2, 13.7, 15.4, 17.4, 19.4, 21.4, 23.5, 25.8, 28.2, 30.7, 32.7, 33.8, 33.5, 31.8, 29.3, 26.6, 24.1, 21.8, 19.6, 17.8, 16.5, 15.2, 14, 12.9, 12, 11.3, 10.8, 10.5, 10.1, 9.7, 9.4, 9.4,
    8.2, 9, 10.2, 11.5, 13, 14.6, 16.4, 18.2, 20.1, 21.8, 23.7, 25.7, 27.7, 29.4, 30.3, 30.1, 28.7, 26.7, 24.6, 22.4, 20.2, 18.3, 16.8, 15.4, 14.2, 12.8, 11.8, 11, 10.6, 10.4, 10.2, 10, 9.6, 9.3, 9.2,
    7.8, 8.6, 9.7, 11, 12.3, 13.8, 15.3, 16.9, 18.5, 19.9, 21.4, 23, 24.6, 25.9, 26.6, 26.6, 25.8, 24.5, 22.9, 21.2, 19.4, 17.8, 16.2, 14.6, 13, 11.8, 10.9, 10.4, 10.2, 10.2, 10.2, 10, 9.6, 9.2, 9,
    7.4, 8.1, 9.2, 10.3, 11.5, 12.8, 14.1, 15.4, 16.8, 18, 19.3, 20.6, 21.9, 22.9, 23.5, 23.6, 23.3, 22.6, 21.4, 20.2, 18.9, 17.4, 15.8, 13.8, 12, 11, 10.4, 10.1, 10, 10.1, 10.2, 10, 9.5, 8.9, 8.4,
    6.7, 7.5, 8.6, 9.5, 10.6, 11.7, 12.8, 13.9, 15, 16.2, 17.2, 18.5, 19.6, 20.5, 21.1, 21.4, 21.4, 21, 20.2, 19.3, 18.3, 17.2, 15.4, 13, 11.3, 10.5, 10.2, 9.9, 9.8, 10, 10.1, 9.8, 9.3, 8.2, 7.2,
    5.8, 6.6, 7.8, 8.6, 9.5, 10.5, 11.4, 12.4, 13.4, 14.3, 15.4, 16.5, 17.6, 18.5, 19.2, 19.7, 19.8, 19.5, 19, 18.5, 17.8, 16.7, 14.9, 12.6, 11, 10.4, 10, 9.8, 9.7, 9.8, 9.9, 9.5, 8.5, 6.6, 5,
    4.2, 5.4, 6.8, 7.7, 8.6, 9.4, 10.2, 11, 11.8, 12.8, 13.8, 14.8, 15.8, 16.6, 17.3, 17.8, 18.1, 18, 17.8, 17.4, 17, 16, 14.3, 12.4, 11.1, 10.4, 9.9, 9.5, 9.4, 9.6, 9.5, 8.6, 6.6, 4.1, 2.5,
    0, 3.4, 4.9, 6.3, 7.4, 8.2, 8.9, 9.6, 10.4, 11.4, 12.3, 13.3, 14.2, 14.9, 15.5, 16.1, 16.4, 16.5, 16.3, 16.2, 15.7, 14.9, 13.6, 12.2, 11, 10.3, 9.7, 9.2, 9, 8.9, 8.6, 6.7, 3.7, 1.4, 0,
    0, 0, 0, 3.7, 5.3, 6.6, 7.5, 8.2, 9, 9.8, 10.8, 11.8, 12.6, 13.2, 13.8, 14.3, 14.6, 14.7, 14.6, 14.4, 14, 13.4, 12.5, 11.4, 10.5, 9.8, 9, 8.6, 8.2, 7.5, 6.3, 4, 0, 0, 0,
    0, 0, 0, 0, 0, 4.7, 6.2, 6.8, 7.5, 8.3, 9.1, 10, 10.8, 11.4, 12, 12.5, 12.7, 12.8, 12.8, 12.6, 12.1, 11.5, 11, 10.2, 9.4, 8.6, 8.1, 7.5, 6.7, 5.4, 3.4, 1.5, 0, 0, 0,
    0, 0, 0, 0, 0, 2.8, 4, 4.5, 5.3, 6.3, 7.4, 8.2, 9, 9.6, 10.2, 10.6, 10.9, 11, 11, 10.7, 10.2, 9.8, 9.3, 8.6, 7.9, 7.2, 6.6, 5.8, 4.5, 2.9, 1.3, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 4.2, 5.6, 6.3, 7, 7.8, 8.3, 8.8, 9, 9.2, 9.1, 8.9, 8.5, 7.9, 7.4, 6.8, 6.1, 5.4, 4.6, 3.6, 2.1, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 2.3, 3.3, 3.8, 4.5, 5.7, 6.3, 6.2, 6.4, 7.1, 7.4, 6.9, 6.2, 5.8, 5.3, 4.4, 3.7, 3, 2.4, 1.6, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3.1, 3.6, 2.6, 0, 4.2, 4.8, 4, 0, 3, 2.8, 1.8, 0, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
});

// prettier-ignore
/** Single heights that the grid is too wide to hold, `[x, z, metres, how far each reaches]`: the level square and what falls away from it. */
export const SPOTS = Object.freeze([
  [0, -22, 42.7, 26],
  [12, -31, 42.9, 26],
  [-5, -38, 43.3, 22],
  [-16, -14, 42.4, 22],
  [-24, -25, 43.3, 22],
  [-10, -4, 41.9, 18],
  [-5, 6, 41.1, 18],
  [1, 13, 40.3, 18],
  [8, 12, 40.2, 18],
  [14.5, 0, 41.3, 18],
  [19, -10, 41.9, 18],
  [24, -20, 42.4, 19],
  [29, -34, 43, 16],
  [36, -26, 41.6, 14],
  [42, -12, 39.2, 18],
  [37, 1, 39.9, 16],
  [48, -2, 36.9, 18],
  [56, 11, 35.4, 22],
]);

// prettier-ignore
/** The streets, the nearest to the tower first. `width` is from house to house, `steps` how many a stair has. */
export const STREETS = Object.freeze([
  { kind: 'steps', width: 1.8, surface: 'slabs', steps: 16, line: '-0.8,7 -3.8,4.8 -5.2,2.5 -8.4,-0.9' },
  { name: 'Büyük Hendek Caddesi', kind: 'residential', width: 6.4, surface: 'setts', line: '0.3,13.7 -6.3,5.2 -10.4,-5.2 -16.5,-13.3 -24.5,-25.3' },
  { kind: 'footway', width: 4.6, surface: 'slabs', line: '-6.3,5.2 -8.4,-0.9 -6.4,-7.2 -1.4,-10.8 5.9,-14.4' },
  { name: 'Kule Çıkmazı Sokağı', kind: 'residential', width: 3.1, surface: 'setts', line: '-10.4,-5.2 -44.3,8.6 -54.4,-6' },
  { name: 'Galata Kulesi Sokağı', kind: 'residential', width: 5.4, surface: 'setts', line: '0.3,13.7 1,21.4 -8.9,31.9' },
  { name: 'Camekan Sokağı', kind: 'residential', width: 6, surface: 'slabs', line: '0.3,13.7 7.6,11.7 13.8,14.6' },
  { kind: 'footway', width: 5, surface: 'slabs', line: '7.6,11.7 12.6,6.7 14.5,1.3 14.3,-5.1 9.7,-12 5.9,-14.4 7.5,-24.1 -5.5,-39.6' },
  { name: 'Camekan Sokağı', kind: 'residential', width: 5, surface: 'setts', line: '13.8,14.6 16.3,15.7 22.3,22.9' },
  { name: 'Camekan Sokağı', kind: 'residential', width: 5, surface: 'setts', line: '22.3,22.9 33.6,35.2 33.1,37.8 19.6,57.6 6,81' },
  { name: 'Galata Kulesi Sokağı', kind: 'residential', width: 4.4, surface: 'slabs', line: '-8.9,31.9 -18.4,38.1 -40,50.5 -58.4,78.4 -78.4,105.7 -89.5,99.9 -120.6,132.8' },
  { name: 'Büyük Hendek Caddesi', kind: 'residential', width: 7.2, surface: 'setts', line: '-24.5,-25.3 -28.6,-29.5 -54.3,-61.1 -91.3,-101.6' },
  { name: 'Şahkapısı Sokağı', kind: 'residential', width: 8, surface: 'setts', line: '-5.5,-39.6 -13.4,-34.3 -24.5,-25.3' },
  { name: 'Şahkapısı Sokağı', kind: 'residential', width: 6, surface: 'slabs', line: '53.6,-53.3 43.2,-41.2 39.4,-38.1 33.9,-35.3 28.6,-33.9 21.4,-34.7 11.7,-37.2 1.3,-37.7 -5.5,-39.6' },
  { name: 'Küçük Hendek Caddesi', kind: 'residential', width: 7.5, surface: 'setts', line: '-5.5,-39.6 -19,-49.8 -57.2,-91.3 -81.5,-121.7' },
  { kind: 'service', width: 6, surface: 'setts', line: '-8.7,-41.9 4.4,-92.4' },
  { name: 'Fırçacı Sokağı', kind: 'steps', width: 4.2, line: '36.1,-26.4 28.6,-33.9' },
  { name: 'Fırçacı Sokağı', kind: 'pedestrian', width: 4.5, surface: 'concrete', line: '48,1.8 36.1,-26.4' },
  { name: 'Fırçacı Sokağı', kind: 'residential', width: 5.5, surface: 'slabs', line: '63,18.2 58.2,13.5 48,1.8' },
  { name: 'Laleli Çeşme Sokağı', kind: 'residential', width: 8, surface: 'asphalt', line: '-54.4,-6 -81.1,9.3 -95,16.4 -107.3,14.5 -138.3,-5.4' },
  { name: 'Şimşir Sokağı', kind: 'residential', width: 7.2, surface: 'asphalt', line: '-54.4,-6 -80.9,-45.5 -89.2,-59.7 -103.6,-75.4' },
  { name: 'Bereketzade Camii Sokağı', kind: 'residential', width: 5.5, surface: 'slabs', line: '-40,50.5 -13.4,70.3 6,81' },
  { name: 'Galip Dede Caddesi', kind: 'residential', width: 8.5, surface: 'slabs', line: '15.7,-209.6 29.5,-182.2 27.6,-156.4 27.8,-152.7 25.4,-130.4 32.4,-109 35.2,-98.6 43.5,-78.8 51.8,-61.5 53.6,-53.3 65.3,-11.5 63,18.2' },
  { name: 'Yüksekkaldırım Caddesi', kind: 'residential', width: 8.2, surface: 'slabs', line: '63,18.2 61.5,46.1 63.3,83 62.6,119.8 87.4,208.3' },
  { name: 'Lüleci Hendek Caddesi', kind: 'residential', width: 6.6, surface: 'asphalt', line: '63,18.2 78.2,21.3' },
  { name: 'Serdar-ı Ekrem Caddesi', kind: 'residential', width: 6.7, surface: 'setts', line: '51.8,-61.5 69,-80.7 80.4,-96.2 91.5,-113.9 105.4,-131.1 126.8,-155.9 136.6,-174 147.6,-202.6 156.5,-216.8 168.1,-231.4 177.7,-248 196.8,-270.2' },
  { name: 'Lüleci Hendek Caddesi', kind: 'residential', width: 6.4, surface: 'slabs', line: '78.2,21.3 141.8,27.3 170.7,-0.2 185.3,-13.1 209.9,-33.2 242.5,-50.9 283,-76 327.6,-106' },
  { name: 'Bereketzade Medresesi Sokağı', kind: 'residential', width: 8.5, surface: 'slabs', line: '6,81 -1,115 -18.6,157 -28.8,176' },
  { name: 'Haci Ali Sokağı', kind: 'residential', width: 4.2, surface: 'asphalt', line: '33.4,88.8 6,81' },
  { name: 'Portakal Sk.', kind: 'pedestrian', width: 4.2, surface: 'concrete', line: '-71.7,-47.7 -54.3,-61.1' },
  { kind: 'steps', width: 6, line: '-78.9,-42.5 -71.7,-47.7' },
  { name: 'Haci Ali Sokağı', kind: 'residential', width: 4.9, surface: 'slabs', line: '40.8,128.8 39.4,123.6 33.4,88.8' },
  { name: 'Tatar Beyi Sokağı', kind: 'residential', width: 5.3, surface: 'slabs', line: '97.7,23.4 104.4,-23.5 108.6,-41.3 117.1,-63.8 134.4,-100.8 147.7,-117.1 157.4,-126.4' },
  { name: 'Alageyik Sokağı', kind: 'residential', width: 5.2, surface: 'setts', line: '63.3,83 75.1,82.7 100.8,79.5 128.4,81.8 141.4,87.5 184.4,125.7' },
  { name: 'Ali Hoca Aralığı Sokağı', kind: 'residential', width: 5.3, surface: 'slabs', line: '104.4,-23.5 121.4,-19.4 136.4,-17 205.2,-82.6' },
  { name: 'Şahkulu Sokağı', kind: 'pedestrian', width: 8.5, surface: 'asphalt', line: '-34.2,-130 -57.2,-91.3' },
  { name: 'Horoz Sokağı', kind: 'residential', width: 5.6, surface: 'slabs', line: '39.4,123.6 -1,115' },
  { kind: 'service', width: 8.5, surface: 'slabs', line: '123.1,25.6 123.6,31 126.7,35.6' },
  { name: 'Şair Ziya Paşa Caddesi', kind: 'residential', width: 6.7, surface: 'slabs', line: '-91.3,-101.6 -103.6,-75.4 -162.6,43.3 -186.4,87.3' },
  { name: 'Lakerdacı Sokağı', kind: 'residential', width: 5.4, surface: 'slabs', line: '-112.2,-58 -121,-64.1 -108.6,-93.3 -107.8,-99.4 -96.4,-110.5' },
  { name: 'Horoz Sokağı', kind: 'steps', width: 6, surface: 'concrete', steps: 36, line: '63.4,122.8 39.4,123.6' },
  { name: 'Tımarcı Sokağı', kind: 'residential', width: 4.8, surface: 'setts', line: '-25.5,-148.6 2,-136.7 25.4,-130.4' },
  { name: 'Şahkulu Sokağı', kind: 'service', width: 8.5, surface: 'slabs', line: '-25.5,-148.6 -34.2,-130' },
  { name: 'Haci Ali Sokağı', kind: 'residential', width: 4.3, surface: 'asphalt', line: '52.8,171.6 40.8,128.8' },
  { name: 'İlk Belediye Caddesi', kind: 'residential', width: 8.5, surface: 'slabs', line: '-42.4,-245.8 -36.5,-238.5 -50.5,-191.6 -57.7,-176.4 -81.5,-121.7 -91.3,-101.6' },
  { name: 'Büyük Hendek Caddesi', kind: 'tertiary', width: 6.8, surface: 'asphalt', line: '-91.3,-101.6 -96.4,-110.5 -101.5,-116.6 -117.8,-133.9 -191.1,-216.6 -202.8,-224.6' },
  { name: 'Şair Esref Paşa Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-138.3,-5.4 -150.6,-19 -164.8,-30.5 -170.5,-36.1 -203.3,-75.8' },
  { name: 'Marangoz Çıkmazı', kind: 'residential', width: 2.3, surface: 'slabs', line: '-4.4,-139.4 6.6,-166.2' },
  { name: 'Balkon Çıkmazı Sokağı', kind: 'residential', width: 4.2, surface: 'slabs', line: '71.5,-123.5 55.5,-140 51.5,-145.2 48.1,-148.1 27.8,-152.7' },
  { name: 'Defne Çiçeği Çıkmazı Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-140,-54.9 -151.3,-53.1 -170.5,-36.1' },
  { name: 'Şahkulu Sokağı', kind: 'residential', width: 5.8, surface: 'slabs', line: '1.5,-219.3 -19.2,-163.2 -25.5,-148.6' },
  { kind: 'service', width: 8.5, surface: 'slabs', line: '-76.7,-132.6 -85.1,-139.6' },
  { name: 'Zürafa Sokağı', kind: 'residential', width: 8.5, surface: 'setts', line: '102.5,170.1 100.8,161.2 101.7,144.2 104.3,137.7 104.8,128.5 104.6,122.1 102.1,114.7' },
  { name: 'Cengiz Sokağı', kind: 'residential', width: 5.5, surface: 'setts', line: '102.1,114.7 130.2,126.6' },
  { name: 'Felek Sokağı', kind: 'residential', width: 4.3, surface: 'asphalt', line: '-18.6,157 14.2,171.3 52.8,171.6' },
  { name: 'Otçu Sokağı', kind: 'residential', width: 8.4, surface: 'slabs', line: '-19.2,-163.2 -57.7,-176.4' },
  { name: 'Midilli Sokağı', kind: 'residential', width: 6.9, surface: 'asphalt', line: '-197.3,-13.8 -164.8,-30.5' },
  { name: 'Kabak çiçegi Sokağı', kind: 'residential', width: 7.5, surface: 'asphalt', line: '-197.7,0.7 -189.6,9.3 -162.6,43.3' },
  { name: 'Saint Benoit Kamondo Merdivenleri', kind: 'steps', width: 4.8, line: '188.3,21.4 169.2,1.7' },
  { name: 'Kemeraltı Kuyu Sokağı', kind: 'residential', width: 7.3, surface: 'setts', line: '138.2,99.7 130.2,126.6 126.9,140.9 138.3,153.2 147.9,161.8' },
  { name: 'Kart Çınar Sokağı', kind: 'residential', width: 4.7, surface: 'slabs', line: '-28.8,176 -46.9,166.3 -120.6,132.8' },
  { name: 'Banker Sokağı', kind: 'residential', width: 6, surface: 'slabs', line: '-28.8,176 8.2,190.7 22.2,189.2 24.6,188.1 56.4,185.7' },
  { name: 'Kamondo Merdivenleri', kind: 'steps', width: 2.3, surface: 'setts', steps: 44, line: '-28.8,176 -37,193.4' },
  { kind: 'steps', width: 2.8, surface: 'concrete', steps: 24, line: '-135.1,147.4 -120.6,132.8' },
  { name: 'Eski Banka Sokağı', kind: 'residential', width: 4.8, surface: 'asphalt', line: '-120.6,132.8 -157.9,95.7 -171.1,106.6' },
  { kind: 'steps', width: 6, line: '52.8,171.6 62.3,210.6' },
  { name: 'Savcıbey Çıkmazı Sokağı', kind: 'residential', width: 5.5, surface: 'asphalt', line: '-159.4,-85.5 -191.9,-62.1' },
  { name: 'Yörük Çıkmazı Sokağı', kind: 'residential', width: 5.7, line: '88.9,-160.5 42,-180.9 29.5,-182.2' },
  { name: 'Bankalar Caddesi', kind: 'tertiary', width: 10.2, surface: 'asphalt', line: '-186.4,87.3 -171.1,106.6 -151.8,133.3 -135.1,147.4 -94.3,167.1 -37,193.4 -14.5,204.3 10.4,213.8 28.7,213.8 62.3,210.6' },
  { name: 'Banka Sokağı', kind: 'residential', width: 6.1, surface: 'asphalt', line: '-94.3,167.1 -119.2,224.4' },
  { name: 'Bereketzade Medresesi Sokağı', kind: 'pedestrian', width: 8.5, surface: 'asphalt', line: '-37,193.4 -53.4,230.6 -63.5,318.8' },
  { name: 'Okçu Musa Caddesi', kind: 'tertiary', width: 9.6, surface: 'asphalt', line: '-213.4,-220.2 -213.9,-203.6 -208.3,-178.3 -208,-152.3 -207.4,-148.4 -203.3,-75.8 -200.5,-58.6 -197.3,-13.8 -197.7,0.7 -192.9,57.7 -189.7,79.1 -186.4,87.3' },
  { name: 'Tenha Sokağı', kind: 'steps', width: 4, surface: 'concrete', steps: 32, line: '-208.9,-11.7 -197.3,-13.8' },
  { name: 'Müellif Sokak', kind: 'residential', width: 8.5, surface: 'slabs', line: '-50.5,-191.6 -65.5,-244.5' },
  { name: 'Zürafa Sokağı', kind: 'steps', width: 6, line: '110.7,190.9 104.6,180.5 102.5,170.1' },
  { name: 'Perşembe Pazarı Caddesi', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-171.2,199.6 -156.9,178.4 -135.1,147.4' },
  { name: 'Hoca Ali Sokağı', kind: 'residential', width: 6.3, surface: 'slabs', line: '242.5,-50.9 205.2,-82.6 157.4,-126.4 142.3,-142.5 126.8,-155.9' },
  { name: 'Kölemen Çıkmazı', kind: 'residential', width: 2.3, surface: 'slabs', line: '139.6,-144.9 150,-160.6' },
  { name: 'Nakkas Çıkmazı', kind: 'service', width: 5.6, surface: 'slabs', line: '-19.9,-208.4 -5.2,-201.2' },
  { name: 'Dibek Sokağı', kind: 'residential', width: 8.5, surface: 'slabs', line: '157.4,-126.4 193.8,-163.8 233.7,-123.7 249.8,-106.5 283,-76' },
  { name: 'Billur Sokağı', kind: 'pedestrian', width: 5.6, surface: 'asphalt', line: '-29.2,321.4 -23.6,266.3 -14.5,204.3' },
  { name: 'Yanıkkapı Sokağı', kind: 'residential', width: 7.6, surface: 'asphalt', line: '-189.7,79.1 -249.1,33.4' },
  { name: 'Yeni Merdiven Sokağı', kind: 'steps', width: 6, line: '-212.4,-58.2 -200.5,-58.6' },
  { name: 'Anbar Sokağı', kind: 'residential', width: 5.4, surface: 'asphalt', line: '-208.9,-11.7 -224.5,-27.1 -255.8,-41.8 -248.5,-66.4' },
  { name: 'Tenha Sokağı', kind: 'residential', width: 5.9, surface: 'asphalt', line: '-243.5,13.5 -208.9,-11.7' },
  { name: 'Galip Dede Caddesi', kind: 'pedestrian', width: 8.5, surface: 'slabs', line: '28.1,-319 27.4,-317.6 27.8,-314 25.9,-304.8 17.1,-266.8 15.4,-253.7 14.1,-234.9 14.2,-222.5 15,-217.3 16.4,-212.8 15.7,-209.6' },
  { name: 'Şah Değirmeni Sokağı', kind: 'residential', width: 5.3, surface: 'slabs', line: '-36.5,-238.5 1.5,-219.3 11.4,-215 15.7,-209.6' },
  { name: 'Teğmen Hüseyin Sofu Sokağı', kind: 'residential', width: 5.3, surface: 'asphalt', line: '10.4,213.8 7.2,270.3' },
  { name: 'Revani Sokağı', kind: 'residential', width: 8.5, surface: 'slabs', line: '227.3,-19.4 220.1,-26.2 215,-35.9' },
  { name: 'Büyük Hendek Caddesi', kind: 'residential', width: 8.5, surface: 'slabs', line: '-202.8,-224.6 -195.9,-224 -178.4,-217.5 -128.3,-177.3' },
  { name: 'Kemeraltı Caddesi', kind: 'primary', width: 14, surface: 'asphalt', line: '184.4,125.7 147.9,161.8 96.5,215.5 88.5,225.6 79.9,239 76.5,246.6 65.6,279.6' },
  { name: 'Bankalar Caddesi', kind: 'residential', width: 8.5, surface: 'slabs', line: '62.3,210.6 87.4,208.3 91.3,207.1' },
  { name: 'Bankalar Caddesi', kind: 'tertiary', width: 12, surface: 'asphalt', line: '62.3,210.6 66.2,217.9 76.5,246.6' },
  { name: 'İpek Çıkmazı Sokağı', kind: 'residential', width: 5.9, surface: 'asphalt', line: '-205.6,-135.1 -173.4,-135.7' },
  { name: 'İpek Çıkmazı Sokağı', kind: 'residential', width: 7.1, surface: 'asphalt', line: '-173.4,-135.7 -170.2,-146.8 -187.4,-160.1 -207.4,-148.4 -205.6,-135.1' },
  { name: 'Yeni Merdiven Sokağı', kind: 'residential', width: 4.6, surface: 'asphalt', line: '-257.5,-70.9 -248.5,-66.4 -240.7,-63.9 -212.4,-58.2' },
  { name: 'Mürdüm Sokağı', kind: 'residential', width: 8, surface: 'asphalt', line: '-212.4,-58.2 -224.5,-27.1' },
  { name: 'Bankalar Caddesi', kind: 'residential', width: 5.5, surface: 'asphalt', line: '118.2,188.1 134.7,175.8' },
  { name: 'Bankalar Caddesi', kind: 'residential', width: 5.5, surface: 'slabs', line: '108.5,195.7 118.2,188.1' },
  { name: 'Kemeraltı Caddesi', kind: 'primary', width: 14, surface: 'asphalt', line: '363.1,-40.3 346.4,-27.6 317.1,-3.2 281,30.1 184.4,125.7' },
  { name: 'Maliye Caddesi', kind: 'residential', width: 5.5, surface: 'asphalt', line: '184.4,125.7 183.6,131.2 183.9,138.1 239.8,195.8' },
  { name: 'Maliye Caddesi', kind: 'residential', width: 5.5, line: '243,192.1 188.9,133 184.4,125.7' },
  { name: 'Bankalar Caddesi', kind: 'residential', width: 5.5, surface: 'setts', line: '91.3,207.1 108.5,195.7' },
  { name: 'Revani Sokağı', kind: 'residential', width: 6.6, surface: 'slabs', line: '242.5,-5.4 227.3,-19.4' },
  { name: 'Perçemli Sokağı', kind: 'residential', width: 5.2, surface: 'asphalt', line: '35.1,298.6 31.6,273.2 31,226.9' },
  { name: 'Arap Cami Çıkmazı Sokağı', kind: 'residential', width: 7.1, surface: 'asphalt', line: '-263.2,62.2 -247.1,76.6 -243.5,72.9 -236,74.3 -207.6,97.9 -225.4,120.1' },
  { name: 'Kemeraltı Caddesi', kind: 'primary', width: 14, surface: 'asphalt', line: '81.1,324.7 85.8,267.1 90.4,250.2 98.4,235.7 110.4,219.7 142.7,185.3 183.9,138.1 208.6,114.5 269.3,54.3 317.4,10.2 363.6,-28' },
  { name: 'Galata Mandırası Sokağı', kind: 'residential', width: 4.2, surface: 'slabs', line: '229.9,-16.9 277,-48.3 306.6,-65.4 341.1,-89.4' },
  { kind: 'service', width: 6.9, surface: 'asphalt', line: '-227.4,50.2 -238.6,50.7 -259.4,57.5' },
  { name: 'Lebelbici Saban Sokağı', kind: 'residential', width: 6, line: '142.7,185.3 164.1,201 173.7,216.7 197,240.1' },
  { name: 'Erguvan Sokağı', kind: 'pedestrian', width: 4.7, surface: 'asphalt', line: '-53.4,230.6 -19.6,238.2' },
  { name: 'Eski Tay Çıkmazı Sokağı', kind: 'residential', width: 6.6, surface: 'asphalt', line: '-197.1,140.4 -156.9,178.4' },
  { name: 'Karaoglan Sokağı', kind: 'residential', width: 8.5, line: '208.6,114.5 226.6,147.7' },
  { name: 'Akik Sokağı', kind: 'residential', width: 4.7, surface: 'asphalt', line: '-240.6,-34.9 -235.8,-50.1 -240.7,-63.9' },
  { name: 'Aynalı Lokanta Sokağı', kind: 'residential', width: 8.5, line: '152.4,274 145.9,262.7 144.1,249.3 143.8,235 120.1,209.6' },
  { name: 'Revani Sokağı', kind: 'residential', width: 8.5, surface: 'slabs', line: '281,30.1 242.5,-5.4' },
  { name: 'Mürver Sokağı', kind: 'residential', width: 5.9, surface: 'asphalt', line: '-268.5,-6.5 -243.5,13.5' },
  { name: 'Tenha Sokağı', kind: 'residential', width: 7.4, surface: 'asphalt', line: '-249.1,33.4 -243.5,13.5' },
  { name: 'Kardeşim Sokak', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-63.3,262.7 -68.8,247.1 -77.6,237 -87.7,230.7 -91.2,231.9 -95.8,250.7' },
  { name: 'Ensiz Sokağı', kind: 'tertiary', width: 8.5, surface: 'slabs', line: '-71.8,-272.6 -65.4,-260.2 -59.8,-251.7 -52.8,-247.3 -42.4,-245.8' },
  { name: 'Ilk Belediye Caddesi', kind: 'tertiary', width: 8.5, surface: 'slabs', line: '-42.4,-245.8 -34.1,-251.8 -28.5,-271.3 -29.2,-303.3 -31.5,-320.1' },
  { name: 'Kardeşim Sokak', kind: 'pedestrian', width: 5.2, surface: 'asphalt', line: '-99.2,265.9 -91.8,255.2 -76.7,237.9' },
  { name: 'Porsuk Sokağı', kind: 'residential', width: 5.9, surface: 'asphalt', line: '-281.4,8.3 -268.5,-6.5 -265,-9.4 -255.7,-22.8 -247.5,-38.3' },
  { name: 'Yanıkkapı Sokağı', kind: 'residential', width: 8.3, surface: 'asphalt', line: '-249.1,33.4 -281.4,8.3 -350.4,-29.5 -357.4,-28.2 -368.8,-15.5' },
  { name: 'Abdussalah Sokağı', kind: 'residential', width: 7.6, surface: 'asphalt', line: '-249.1,33.4 -259.4,57.5 -271.5,72.7' },
  { name: 'Meşrutiyet Caddesi', kind: 'residential', width: 5.5, surface: 'slabs', line: '-65.5,-244.5 -76.7,-263.3' },
  { name: 'Çeşme Sokağı', kind: 'residential', width: 6.4, surface: 'asphalt', line: '-171.2,199.6 -119.2,224.4' },
  { name: 'Zincirli Han Sokağı', kind: 'residential', width: 5.1, surface: 'asphalt', line: '-119.2,224.4 -126.2,244' },
  { name: 'Şişhane Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-208.3,-178.3 -170.4,-193' },
  { name: 'Kutu Çıkmazı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-239.5,184.4 -209,151.8' },
  { name: 'Perşembe Pazarı Caddesi', kind: 'residential', width: 8.1, surface: 'asphalt', line: '-183.3,224.2 -171.2,199.6' },
  { name: 'Tutsak Sokağı', kind: 'residential', width: 7.4, surface: 'asphalt', line: '-281.8,-66.3 -257.5,-70.9 -252.2,-81.2' },
  { name: 'Yüksek Minare Sokağı', kind: 'residential', width: 5.4, surface: 'asphalt', line: '-322,-124.3 -282.2,-99.1 -252.2,-81.2' },
  { name: 'Mürver Sokağı', kind: 'residential', width: 8, surface: 'asphalt', line: '-330.1,-45.1 -287.5,-23.1 -265,-9.4' },
  { name: 'Deve Dikeni Sokağı', kind: 'residential', width: 6.8, surface: 'asphalt', line: '-259.4,57.5 -271.1,45.2 -288.7,32.4 -310,20.2 -297.2,-0.5' },
  { name: 'Tramvay Sokağı', kind: 'pedestrian', width: 3.7, surface: 'slabs', line: '-20.1,-271.2 -0.6,-270.4 17.1,-266.8' },
  { name: 'Söğüt Sokak', kind: 'residential', width: 5.3, surface: 'asphalt', line: '-23.6,266.3 31.6,273.2' },
  { name: 'Hoca Hanım Sokağı', kind: 'residential', width: 6.9, surface: 'asphalt', line: '-293.2,127 -252.4,90.2 -271.5,72.7' },
  { name: 'Kardeşim Sokak', kind: 'residential', width: 7.9, surface: 'asphalt', line: '-95.8,250.7 -99.2,265.9 -103.3,278.9 -102.8,279.4 -102.5,283.3 -102.6,293.6 -105.6,314.8' },
  { name: 'Keresteci Fazıl Sokağı', kind: 'residential', width: 5.8, surface: 'asphalt', line: '-126.2,244 -95.8,250.7' },
  { name: 'Erkanı Harp Sokağı', kind: 'pedestrian', width: 5.8, surface: 'slabs', line: '3.7,-269.3 5.3,-315.7' },
  { name: 'Ömerağa Sokak', kind: 'residential', width: 5.1, surface: 'asphalt', line: '-103.3,278.9 -97.6,278.2 -83.2,284.5 -63.3,262.7' },
  { name: 'Teğmen Hüseyin Sofu Sokağı', kind: 'residential', width: 3.4, surface: 'asphalt', line: '7.2,270.3 1.5,323.3' },
  { kind: 'steps', width: 5.5, surface: 'slabs', line: '-28.5,-271.3 -20.1,-271.2' },
  { name: 'Şişhane Sokağı', kind: 'residential', width: 6.1, surface: 'slabs', line: '-208.3,-178.3 -303.7,-140.5 -316.7,-171' },
  { name: 'Meşrutiyet Caddesi', kind: 'residential', width: 5.5, surface: 'slabs', line: '-76.7,-263.3 -78.8,-267.3 -87.5,-272.7' },
  { name: 'Arap Oğlan Sokağı', kind: 'residential', width: 5.5, line: '269.3,54.3 280.7,70.5 291.9,83.7 296.4,88.1 316.6,102.2' },
  { name: 'Keresteci Fazıl Sokağı', kind: 'residential', width: 5.1, surface: 'asphalt', line: '-182.2,227.4 -168.5,233 -126.2,244' },
  { name: 'Zincirli Han Sokağı', kind: 'residential', width: 6.1, surface: 'asphalt', line: '-126.2,244 -134.8,274.1' },
  { kind: 'steps', width: 3, surface: 'slabs', steps: 64, line: '-134.7,-243.2 -154.9,-231.9' },
  { name: 'Abdussalah Sokağı', kind: 'residential', width: 6, surface: 'asphalt', line: '-271.5,72.7 -281.4,79.8 -296.9,92.3' },
  { name: 'Eski Parmakkapı Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '308.5,-12.9 277,-48.3' },
  { name: 'Meşrutiyet Caddesi', kind: 'tertiary', width: 8.5, surface: 'asphalt', line: '-96.9,-382.8 -86.7,-334.6 -83.4,-324.4 -77.6,-294.8 -71.8,-272.6' },
  { name: 'Yazıcılar Çıkmazı Sokağı', kind: 'footway', width: 3, line: '216.7,-248.4 214.1,-245.8 193.9,-207' },
  { name: 'Meşrutiyet Caddesi', kind: 'pedestrian', width: 8.5, surface: 'slabs', line: '-73.5,-279.2 -124.8,-255.5 -195.9,-224' },
  { name: 'Tutsak Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-281.8,-66.3 -279.4,-57.9 -287.5,-23.1' },
  { name: 'Dik Sokağı', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-279.4,-57.9 -293.3,-59.8 -308.7,-57.3' },
  { name: 'Kadri Bey Çıkmazı', kind: 'steps', width: 3, line: '168.2,-231.6 150.7,-243.1' },
  { name: 'Tersane Caddesi', kind: 'secondary', width: 11, surface: 'asphalt', line: '65.6,279.6 49.2,308.5 45.2,312.7 41,316.5 32.7,321.8 27,323.8 20.6,324.7 -29.2,321.4 -86.7,316.8 -105.6,314.8 -119.5,312.6 -195,289.8 -212.7,283.7' },
  { name: 'Kemeraltı Caddesi', kind: 'primary', width: 14, surface: 'asphalt', line: '65.6,279.6 60,299 52.7,329.5' },
  { name: 'Güvez Sokağı', kind: 'residential', width: 5.5, surface: 'asphalt', line: '-281.8,-66.3 -282.2,-99.1' },
  { name: 'Serçe Sokağı', kind: 'residential', width: 8.5, line: '291.9,83.7 257,133.3' },
  { name: 'Perşembe Pazarı Caddesi', kind: 'residential', width: 8.5, surface: 'asphalt', line: '-212.7,283.7 -183.3,224.2' },
  { name: 'Keresteci Fazıl Sokağı', kind: 'residential', width: 4.5, surface: 'asphalt', line: '-183.3,224.2 -182.2,227.4' },
  { name: 'Galata Mahkemesi Sokağı', kind: 'residential', width: 4.5, surface: 'asphalt', line: '-228.2,195.2 -183.3,224.2' },
  { kind: 'service', width: 8.5, surface: 'asphalt', line: '-281.4,79.8 -291.9,67' },
  { name: 'Zencefil Sokağı', kind: 'residential', width: 4.5, surface: 'asphalt', line: '-226.8,269.5 -203,211.3' },
  { name: 'Meşrutiyet Caddesi', kind: 'tertiary', width: 9.4, surface: 'slabs', line: '-77.6,-294.8 -85,-289 -92.9,-281.7 -187.5,-239.3 -196.2,-239.3 -204,-240.6' },
  { name: 'Kıblelizade Sokağı', kind: 'residential', width: 5.5, surface: 'slabs', line: '-136.8,-332.5 -135.8,-281.8 -129.1,-265.8' },
  { name: 'Ömerağa Sokak', kind: 'residential', width: 4.5, surface: 'asphalt', line: '-102.8,279.4 -110.5,278.8 -134.8,274.1' },
  { name: 'Vekilharç Sokağı', kind: 'residential', width: 5.5, line: '298.1,27.6 335.5,71' },
]);

/** The open square about the tower. */
export const SQUARE =
  '7.6,11.7 0.3,13.7 -6.3,5.2 -10.4,-5.2 -16.5,-13.3 -24.5,-25.3 -13.4,-34.3 -5.5,-39.6 1.3,-37.7 11.7,-37.2 21.4,-34.7 ' +
  '28.6,-33.9 31.8,-24.7 26.9,-23.4 22.6,-27.6 14.4,-31.4 3.3,-31.9 3.6,-28.7 13.5,-29.1 17.8,-27.2 13.8,-26.6 14.3,-24.3 ' +
  '16,-20.3 14.7,-19.8 12.6,-21.3 11.6,-23.2 8.9,-24.2 8.4,-21.3 11.4,-16.7 10.1,-15.6 11.6,-13.1 14.6,-9.9 15.4,-8.1 ' +
  '16.7,-3.8 15.8,5.2 18.7,7.8 18.7,11.9 13.8,14.6 7.6,11.7';
/** The strip of trees between the square and the old wall. */
export const GARDEN =
  '20.5,-21 24.4,-19.4 25.6,-17.2 24.9,-13.9 26,-12 24.4,-12.7 21.7,-12.7 20.2,-12.2 20.2,-9.7 21.2,-6.1 22.3,-4.5 ' +
  '27.6,-0.2 27.7,3.4 24.5,4.9 23.4,6.3 22.6,11.3 21.4,13.2 18.7,11.9 18.7,7.8 15.8,5.2 16.7,-3.8 14.6,-9.9 11.6,-13.1 ' +
  '10.1,-15.6 11.4,-16.7 8.4,-21.3 8.9,-24.2 11.6,-23.2 12.6,-21.3 14.7,-19.8 17.7,-20.9 20.5,-21';

/** What still stands of the town's wall: from its southern end round to the square. */
export const OLD_WALL = '28.1,-11 26,-19.1 21.7,-26.5 13.1,-30.6 4.2,-30.7';

/** The shore north of the Golden Horn and along the Bosphorus as the map has it, the land on the left. */
export const NORTH_SHORE =
  '-1827,-1028 -1500,-1010 -1200,-960 -930,-760 -720,-640 -660.3,-548.5 -648.6,-535.4 -634.2,-494.7 -645.4,-486.3 ' +
  '-603.6,-431.7 -616.2,-408 -577.9,-363.7 -588.6,-348.1 -641.6,-366.7 -680.1,-262.6 -670.8,-235.2 -647.3,-227.9 ' +
  '-625.5,-227.2 -626,-205.4 -640.9,-204.4 -647.5,-201.5 -635.9,-134.2 -628,-101.1 -613.4,-97.2 -602.3,-99.8 -597.7,-75.2 ' +
  '-626.6,-64 -619.2,-31.3 -589.5,-38.7 -584.6,-21.9 -606.9,-16.3 -605.3,-10.6 -581.9,-16 -576.9,3.3 -600.4,10 ' +
  '-583.9,54.1 -571.8,68.8 -587.6,82.4 -569.2,102.6 -558.1,129.9 -523.1,168.3 -358.2,363.4 -301.1,378.3 -281.1,397.1 ' +
  '-257.2,408.4 -198.1,407.1 -163.5,415.7 -118.5,431.5 -113.5,436.8 -88.6,435.2 -84,430.4 -79.3,434.9 -66.2,424.2 ' +
  '-56.3,420.5 -31,417 -22.1,423.3 -9.4,424.8 1,423.5 4.8,418.1 47.1,432.7 83.2,452.6 128.8,444.5 191.2,427.4 211.4,505.4 ' +
  '237,500 217.9,420.8 228.8,417.8 303.3,368.1 310.9,377.2 697.9,38.2 1208.8,-276.5';
/** The old city's shore along the Golden Horn as the map has it, the land on the left. */
export const SOUTH_SHORE =
  '101.4,910.8 104,904 75.4,889.2 68.6,893.9 50.8,885.7 5.9,861.9 10.2,853.9 -17.7,839.6 -21.4,847 -80,816.4 -81.4,808.1 ' +
  '-99.2,811.5 -97.5,819.2 -170.7,832.5 -215.3,809.7 -235.9,811.7 -298.3,769.5 -296.1,765.1 -332.5,744.5 -334.4,747.8 ' +
  '-339,745 -381.3,665.8 -422,679.4 -436.3,688.3 -437,678.4 -454.5,689.6 -535.5,684.6 -552.9,680.2 -566.8,673.6 ' +
  '-578.1,655 -600.8,665.2 -654.8,677.8 -661.5,675.8 -680.8,662 -690,644 -684.6,583.5 -684.9,575.4 -690.5,567.5 ' +
  '-698.2,563.5 -700.9,564.7 -729.4,540.9 -757.3,542 -764.1,545.6 -783.6,531.9 -799.4,523.7 -815.6,518.9 -841.4,504.1 ' +
  '-867.8,481 -887,459.3 -899.8,430.9 -900.7,395.9 -894.3,384.3 -891.9,373.4 -894.2,350.5 -925.6,306.2 -944.3,297.6 ' +
  '-945.4,299.5 -949.7,297.3 -957.1,300.8 -964.6,287.6';

/** The bridges over the Golden Horn: the lines of their middles. */
export const BRIDGES = Object.freeze({
  galata: { name: 'Galata Köprüsü', line: '27,419 -193,822', width: 42 },
  ataturk: { name: 'Atatürk Köprüsü', line: '-541,26 -938,269', width: 25 },
});

// prettier-ignore
/** The great buildings seen from here, by their middles. */
export const LANDMARKS = Object.freeze([
  { name: 'Arap Camii', x: -261, z: 143 },
  { name: 'Kemankeş Karamustafa Paşa Camii', x: 213, z: 322 },
  { name: 'Yeraltı Camii', x: 209, z: 363 },
  { name: 'Azapkapı Sokullu Mehmet Paşa Cami', x: -534, z: 64 },
  { name: 'Kılıç Ali Paşa Camii', x: 569, z: -87 },
  { name: 'Nusretiye Camii', x: 750, z: -197 },
  { name: 'Yeni Camii', x: -176, z: 964 },
  { name: 'Rüstem Paşa Camii', x: -458, z: 883 },
  { name: 'Süleymaniye Camii', x: -869, z: 1043 },
  { name: 'Beyazıt Kulesi Anıt Müzesi', x: -779, z: 1426, height: 85 },
  { name: 'Topkapı Sarayı', x: 827, z: 1424 },
  { name: 'Nuruosmaniye Camisi', x: -316, z: 1698 },
  { name: 'Beyazıt Camii', x: -747, z: 1704 },
  { name: 'Bozdoğan Su Kemeri', x: -1596, z: 1052, height: 29 },
  { name: 'Şehzadebaşı Camii', x: -1435, z: 1305 },
  { name: 'Ayasofya', x: 489, z: 1901 },
  { name: 'Fatih Camii', x: -2050, z: 653 },
  { name: 'Sultanahmet Camii', x: 208, z: 2246 },
  { name: 'Küçük Ayasofya Camii', x: -165, z: 2542 },
  { name: 'Salacak Fatih Camii', x: 2838, z: 517 },
  { name: 'Mihrimah Sultan Camii', x: 3510, z: -132 },
]);

// prettier-ignore
/**
 * Beyond the map: heights and shores set by hand from what is commonly known of the city, true in their order and not to the metre
 * (`estimate`). `FAR_HEIGHTS` is `[x, z, metres]` for hills and valleys; the shores go on from the ends of the mapped ones.
 */
export const FAR_HEIGHTS = Object.freeze([
  // the old city: the palace's point, the ridge of the great mosques, the valley under the aqueduct, and its western hills
  [827, 1418, 42], [650, 1230, 16], [489, 1893, 38], [208, 2236, 33], [-165, 2520, 8], [-316, 1690, 52], [-747, 1697, 57],
  [-869, 1050, 50], [-640, 860, 20], [-458, 885, 6], [-175, 965, 4], [200, 1010, 5], [60, 1400, 30], [-1435, 1299, 55], [-1596, 1047, 38],
  [-1150, 620, 12], [-2050, 650, 60], [-1920, -108, 50], [-1650, 180, 26], [-2350, 1700, 45], [-1500, 2100, 30], [-700, 2300, 16],
  // Beyoğlu and the slopes down to the Bosphorus
  [60, -420, 66], [-14, -707, 68], [322, -874, 75], [909, -1263, 82], [783, -630, 55], [560, -300, 34], [570, -60, 5], [1200, -380, 8],
  [1500, -1150, 30], [-420, -560, 26], [-650, -880, 9], [-300, -1100, 40], [322, -1500, 32], [1500, -2000, 88], [-900, -1500, 45],
  // Asia
  [3480, -160, 9], [3350, 600, 34], [3700, 60, 55], [3300, 1600, 26], [3750, 2500, 30], [3750, -900, 60],
]);
// prettier-ignore
/** Where the mapped shores go on, from their ends to the edge of the land: the west and east of each side, and Asia's shore. */
export const FAR_SHORES = Object.freeze({
  northWest: '-2700,-1950 -2450,-1500 -2150,-1150',
  northEast: '1171,-367 1290,-560 1580,-1010 1980,-1420 2460,-1880 2900,-2400',
  southEast: '935,2124 1050,1700 1085,1330 1010,1030 900,960 620,895 350,880',
  southWest: '-1300,70 -1640,-170 -1862,-374 -2120,-700 -2323,-985 -2700,-1500',
  south: '-2700,2950 -1700,2700 -854,2520 -165,2640 500,2480',
  asia: '4300,-2200 3900,-1500 3650,-700 3345,-152 3080,90 2780,570 2775,1050 2883,1624 3180,2300 3680,3235',
  maidensTower: '2500,488 2526,490 2532,506 2518,515 2499,508',
});
