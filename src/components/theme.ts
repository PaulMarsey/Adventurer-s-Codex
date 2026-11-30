/**
 * Colours from the curio shop at night: midnight shelves, lamplight, starlight
 * and the swirl of a portal. Colour carries meaning: ember (wax) is anything
 * sealed from players, starlight (verdigris) is anything shared or actionable,
 * lamplight marks realms you run and portal violet marks realms you visit.
 */
export const color = {
  ink: '#0B1720',
  vellum: '#13232E',
  vellumHi: '#1A2E3B',
  rule: '#28404F',
  bone: '#F0E6CF',
  ash: '#A0B1BB',
  dim: '#7A8F9B',
  verdigris: '#63C9CF',
  verdigrisDeep: '#123A40',
  wax: '#D9673F',
  waxText: '#F2926B',
  waxDeep: '#3B231D',
  hp: '#86C27A',
  hpLow: '#E3B04B',
  lamp: '#F5C56B',
  lampDeep: '#3A2D17',
  arcane: '#A98BFF',
  arcaneDeep: '#241D45',
} as const;

/** Lamplight for your realms, portal violet for realms you visit. */
export const roleTint = (role: 'dm' | 'player' | undefined) => (role === 'player' ? color.arcane : color.lamp);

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
