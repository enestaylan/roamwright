/** The title of Bilkent's campus: seen from the air over its axis, with the founder's square in the middle, in the afternoon. @module */

/** The campus on an autumn day, taken from the world itself (`node scripts/world-pictures.mjs examples/bilkent`), for `openTitle`. */
export const TITLE = {
  name: 'Bilkent University',
  icon: 'tree',
  over: 'The main campus, Ankara',
  sub: 'The campus on its hill, over Ankara',
  light: 'night',
  theme: { accent: '#ffd49a' },
  // from the air over the axis: the founder on his square with the faculties at both hands, the library at its end, and Ankara
  picture: {
    src: './title.webp',
    sharp: './title-sharp.webp',
    from: { eye: [-30, 56, 182], look: [-7, 13, -120], hour: 14.5, fov: 58, exposure: 1.1, without: ['graduate'] },
    tall: {
      src: './title-tall.webp',
      from: { eye: [-30, 60, 190], look: [-10, 14, -120], hour: 14.5, fov: 66, exposure: 1.1, without: ['graduate'] },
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
