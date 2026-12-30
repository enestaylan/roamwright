/** The title of Bilkent's campus: the founder's statue on its square, the students about it and the faculties, early in the afternoon. @module */

/** The square on an autumn day, taken from the world itself (`node scripts/world-pictures.mjs examples/bilkent`), for `openTitle`. */
export const TITLE = {
  name: 'Bilkent University',
  icon: 'tree',
  over: 'The main campus, Ankara',
  sub: 'The founder’s square and the faculties on their hill',
  light: 'night',
  theme: { accent: '#ffd49a' },
  // the statue straight from the front in both, and the graduate in neither
  picture: {
    src: './title.webp',
    sharp: './title-sharp.webp',
    from: { eye: [-30.3, 1.9, 13], look: [-30.3, 3.9, 28.3], hour: 14, fov: 46, exposure: 1.16, without: ['graduate'] },
    tall: {
      src: './title-tall.webp',
      from: { eye: [-30.3, 1.9, 10], look: [-30.3, 4.4, 28.3], hour: 14, fov: 58, exposure: 1.16, without: ['graduate'] },
    },
  },
  // the colours of that sky and square until the picture has come
  look: {
    // the least that the words need over the sky; the square and who stands on it keep their light
    '--tt-veil': 'radial-gradient(ellipse 44% 36% at 50% 25%, rgba(16, 18, 40, 0.46), rgba(16, 18, 40, 0.1) 74%, transparent 100%)',
    '--tt-ground': 'linear-gradient(#6f93c4 0%, #a9c0da 40%, #d5dbdd 58%, #a39c93 72%, #8b847d 100%)',
  },
  backdrop: false,
};
