// Design tokens — sampled from the logo: black base, deep-violet tile, #7B3CE2 glow, lavender-white highlights.
export type ThemeName = 'dark' | 'light' | 'gold';

export interface Palette {
  bg: string; bgElevated: string; surface: string; surface2: string; surface3: string;
  border: string; borderStrong: string;
  primary: string; primaryLight: string; primaryDark: string; glow: string; onPrimary: string;
  text: string; textSecondary: string; textTertiary: string; textOnGlow: string;
  success: string; successSoft: string; danger: string; dangerSoft: string; warning: string; warningSoft: string; info: string;
  overlay: string; tabBar: string; shadow: string;
  gradientPrimary: [string, string, string];
  gradientHero: [string, string];
  gradientCard: [string, string];
  isDark: boolean;
}

const dark: Palette = {
  bg: '#05020C', bgElevated: '#0C041C', surface: '#120A26', surface2: '#1A0F36', surface3: '#241447',
  border: '#2A1A52', borderStrong: '#3C2478',
  primary: '#7B3CE2', primaryLight: '#A78BFA', primaryDark: '#4C1D95', glow: '#B487EE', onPrimary: '#FFFFFF',
  text: '#F9F3FD', textSecondary: '#B0A3D0', textTertiary: '#7A6C9E', textOnGlow: '#F9F3FD',
  success: '#34D399', successSoft: 'rgba(52,211,153,0.14)', danger: '#FB7185', dangerSoft: 'rgba(251,113,133,0.14)',
  warning: '#FBBF24', warningSoft: 'rgba(251,191,36,0.14)', info: '#818CF8',
  overlay: 'rgba(3,1,8,0.72)', tabBar: 'rgba(14,7,30,0.94)', shadow: '#7B3CE2',
  gradientPrimary: ['#A87BFF', '#7B3CE2', '#5B21B6'], gradientHero: ['#1E0B45', '#05020C'], gradientCard: ['#1D1040', '#120A26'],
  isDark: true,
};

const light: Palette = {
  bg: '#F6F2FF', bgElevated: '#FFFFFF', surface: '#FFFFFF', surface2: '#EFE8FF', surface3: '#E4D9FA',
  border: '#E3D8FA', borderStrong: '#CBB8F4',
  primary: '#7C3AED', primaryLight: '#8B5CF6', primaryDark: '#5B21B6', glow: '#A78BFA', onPrimary: '#FFFFFF',
  text: '#1A1030', textSecondary: '#5F5478', textTertiary: '#8F85A8', textOnGlow: '#FFFFFF',
  success: '#12A36B', successSoft: 'rgba(18,163,107,0.12)', danger: '#E5484D', dangerSoft: 'rgba(229,72,77,0.1)',
  warning: '#D98A00', warningSoft: 'rgba(217,138,0,0.12)', info: '#5B5BD6',
  overlay: 'rgba(26,16,48,0.5)', tabBar: 'rgba(255,255,255,0.96)', shadow: '#4C1D95',
  gradientPrimary: ['#9F6BFF', '#7C3AED', '#5B21B6'], gradientHero: ['#EADFFF', '#F6F2FF'], gradientCard: ['#FFFFFF', '#F8F4FF'],
  isDark: false,
};

const gold: Palette = {
  ...dark,
  bg: '#080604', bgElevated: '#100C06', surface: '#17110A', surface2: '#211810', surface3: '#2D2216',
  border: '#34271A', borderStrong: '#5A4326',
  primary: '#E6A92E', primaryLight: '#F7CB6B', primaryDark: '#9A6A0B', glow: '#F7CB6B', onPrimary: '#1A1002',
  text: '#FFF6E5', textSecondary: '#CDB88F', textTertiary: '#8E7A55', textOnGlow: '#FFF6E5',
  tabBar: 'rgba(20,14,8,0.95)', shadow: '#E6A92E',
  gradientPrimary: ['#FBD87A', '#E6A92E', '#B47A0E'], gradientHero: ['#2A1C07', '#080604'], gradientCard: ['#261B0B', '#17110A'],
};

export const palettes: Record<ThemeName, Palette> = { dark, light, gold };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, huge: 40 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const font = {
  h1: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.6 },
  h2: { fontSize: 24, fontWeight: '800' as const, letterSpacing: -0.4 },
  h3: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2 },
  title: { fontSize: 16, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 21 },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
  tiny: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.4 },
  overline: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.2 },
};

export const glow = (color: string, strength = 0.5, r = 18) => ({
  shadowColor: color, shadowOpacity: strength, shadowRadius: r, shadowOffset: { width: 0, height: 6 }, elevation: 8,
});
