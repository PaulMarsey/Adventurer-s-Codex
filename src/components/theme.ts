/**
 * Colour carries meaning here: wax is anything sealed from players,
 * verdigris is anything shared or actionable.
 */
export const color = {
  ink: '#18202C',
  vellum: '#222B39',
  vellumHi: '#2C3647',
  rule: '#36425A',
  bone: '#E9E2D0',
  ash: '#9AA3B3',
  dim: '#6F7989',
  verdigris: '#5DB3A0',
  verdigrisDeep: '#1F3F3A',
  wax: '#C4554A',
  waxText: '#E58A7D',
  waxDeep: '#3A2529',
  hp: '#7FB069',
  hpLow: '#D9A441',
} as const;

export const font = {
  display: 'Alegreya_600SemiBold',
  displayBold: 'Alegreya_800ExtraBold',
  displayItalic: 'Alegreya_400Regular_Italic',
  body: 'AlegreyaSans_400Regular',
  bodyItalic: 'AlegreyaSans_400Regular_Italic',
  medium: 'AlegreyaSans_500Medium',
  bold: 'AlegreyaSans_700Bold',
} as const;

export const size = {
  caption: 13,
  small: 15,
  body: 17,
  heading: 20,
  title: 27,
  display: 36,
} as const;

export const radius = { s: 6, m: 12 } as const;

export const gutter = 16;
