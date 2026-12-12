export interface AppThemeColors {
  primary: string;
  primaryLight: string;
  primaryDisabled: string;
  success: string;
  accent: string;
  warning: string;
  danger: string;

  background: string;
  surface: string;
  surfaceElevated: string;
  cardMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;

  shelfWood: string;
  shelfWoodDark: string;
  shelfBack: string;

  blurScrim1: string;
  blurScrim2: string;
  achievementLocked: string;
  badgeMuted: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  accentHex: string;
  light: AppThemeColors;
  dark: AppThemeColors;
}

const baseLight: AppThemeColors = {
  primary: '#29B6F6',
  primaryLight: '#61CEFF',
  primaryDisabled: '#6D78FF',
  success: '#00D277',
  accent: '#FF92BC',
  warning: '#FFB74D',
  danger: '#EF5350',

  background: '#FFFFFF',
  surface: '#F7F7F8',
  surfaceElevated: '#FFFFFF',
  cardMuted: '#EFF1F2',
  text: '#1E2328',
  textSecondary: '#5A636E',
  textMuted: '#8B95A1',
  border: '#E4E8EC',

  shelfWood: '#C48A5A',
  shelfWoodDark: '#8E5C34',
  shelfBack: '#F5EDE4',

  blurScrim1: 'rgba(255,255,255,0.42)',
  blurScrim2: 'rgba(18,22,28,0.52)',
  achievementLocked: '#EDEDED',
  badgeMuted: '#95ACBE',
};

const baseDark: AppThemeColors = {
  primary: '#29B6F6',
  primaryLight: '#61CEFF',
  primaryDisabled: '#6D78FF',
  success: '#00D277',
  accent: '#FF92BC',
  warning: '#FFB74D',
  danger: '#EF5350',

  background: '#121518',
  surface: '#1C2024',
  surfaceElevated: '#24292E',
  cardMuted: '#2B3138',
  text: '#F3F5F7',
  textSecondary: '#B2BAC4',
  textMuted: '#78828E',
  border: '#2E343B',

  shelfWood: '#7A4F2E',
  shelfWoodDark: '#52321A',
  shelfBack: '#1B1714',

  blurScrim1: 'rgba(18,18,18,0.55)',
  blurScrim2: 'rgba(10,12,15,0.72)',
  achievementLocked: '#222222',
  badgeMuted: '#667582',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'sky_blue',
    name: 'Sky Blue',
    accentHex: '#29B6F6',
    light: baseLight,
    dark: baseDark,
  },
  {
    id: 'forest_sage',
    name: 'Forest Sage',
    accentHex: '#10B981',
    light: {
      ...baseLight,
      primary: '#10B981',
      primaryLight: '#34D399',
      shelfWood: '#A97142',
      shelfWoodDark: '#734B28',
    },
    dark: {
      ...baseDark,
      primary: '#34D399',
      primaryLight: '#6EE7B7',
    },
  },
  {
    id: 'sepia_paper',
    name: 'Sepia Paper',
    accentHex: '#C2783B',
    light: {
      ...baseLight,
      primary: '#C2783B',
      primaryLight: '#E09F67',
      background: '#FBF7F0',
      surface: '#F4EDE1',
      surfaceElevated: '#FFFDF8',
      shelfBack: '#EFE4D3',
    },
    dark: {
      ...baseDark,
      primary: '#E09F67',
      primaryLight: '#F0BD8E',
      background: '#1A1612',
      surface: '#241F19',
      surfaceElevated: '#2D2720',
    },
  },
  {
    id: 'midnight_ink',
    name: 'Midnight Ink',
    accentHex: '#7C6BFF',
    light: {
      ...baseLight,
      primary: '#7C6BFF',
      primaryLight: '#A295FF',
    },
    dark: {
      ...baseDark,
      primary: '#9183FF',
      primaryLight: '#B4AAFF',
      background: '#0D0E14',
      surface: '#161822',
      surfaceElevated: '#1F2230',
    },
  },
  {
    id: 'pastel_blossom',
    name: 'Pastel Blossom',
    accentHex: '#EC6FA0',
    light: {
      ...baseLight,
      primary: '#EC6FA0',
      primaryLight: '#FF9AC1',
      accent: '#29B6F6',
    },
    dark: {
      ...baseDark,
      primary: '#FF8AB8',
      primaryLight: '#FFAED0',
    },
  },
];

export const SPINE_PALETTE = [
  '#2E3A59', // Midnight Navy
  '#354B3C', // Enchanted Forest
  '#4F4677', // Mystic Plum
  '#7A3448', // Velvet Burgundy
  '#1F6F78', // Deep Teal
  '#8C5A3C', // Saddle Leather
  '#EBDDC5', // Warm Cream
  '#23272E', // Obsidian Ink
  '#5A4B81', // Indigo Velvet
  '#3E6B5C', // Sage Cloth
  '#B85D43', // Terracotta
  '#C7923E', // Antique Ochre
];
