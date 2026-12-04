/** User-selectable palettes; layout and typography stay in theme.ts. */
const definitions = [
  { id: 'emerald', name: 'Zümrüt Yeşili & Beyaz', en: 'Emerald & White', primary: '#28764B', background: '#FFFFFF', surface: '#F0F7F2', accent: '#D6AE52', text: '#193B2A', textMuted: '#52695B', dark: false },
  { id: 'red', name: 'Kırmızı & Beyaz', en: 'Red & White', primary: '#B83240', background: '#FFFFFF', surface: '#FFF0F1', accent: '#F2B7BC', text: '#4B2025', textMuted: '#77575C', dark: false },
  { id: 'blue', name: 'Mavi & Beyaz', en: 'Blue & White', primary: '#275D9C', background: '#FFFFFF', surface: '#EEF5FF', accent: '#91B7E8', text: '#1C3556', textMuted: '#536780', dark: false },
  { id: 'cream', name: 'Krem & Kahverengi', en: 'Cream & Brown', primary: '#83613E', background: '#FFF9ED', surface: '#F5E9D6', accent: '#D4AF68', text: '#453522', textMuted: '#68553F', dark: false },
  { id: 'night', name: 'Siyah & Altın', en: 'Black & Gold', primary: '#C6A15D', background: '#17191D', surface: '#272A30', accent: '#C6A15D', text: '#FFFFFF', textMuted: '#D5D1C8', dark: true },
] as const;
export type ThemeId = typeof definitions[number]['id'];
export const DEFAULT_THEME: ThemeId = 'emerald';
export function isThemeId(value: unknown): value is ThemeId { return definitions.some(theme => theme.id === value); }
export function blend(first: string, second: string, amount: number): string {
  return '#' + [1, 3, 5].map(offset => Math.round(parseInt(first.slice(offset, offset + 2), 16) * (1 - amount) + parseInt(second.slice(offset, offset + 2), 16) * amount).toString(16).padStart(2, '0')).join('');
}
export const themes = definitions.map(theme => ({ ...theme, colors: {
  background: theme.background, surface: theme.surface, surfaceLow: theme.dark ? theme.surface : theme.background,
  surfaceHigh: blend(theme.surface, theme.primary, 0.10), surfaceHighest: blend(theme.surface, theme.primary, 0.18),
  primary: theme.primary, primaryLight: theme.surface,
  secondary: theme.primary, secondaryLight: blend(theme.surface, theme.accent, 0.22),
  tertiary: theme.primary, tertiaryLight: theme.surface,
  text: theme.text, textMuted: theme.textMuted, white: theme.dark ? theme.background : '#FFFFFF',
  onPrimary: theme.dark ? '#17191D' : '#FFFFFF', onImage: '#FFFFFF', imageScrim: '#101820',
  border: blend(theme.surface, theme.primary, theme.dark ? 0.28 : 0.20), accent: theme.accent,
  error: theme.dark ? '#FFB4AB' : '#A32932',
  cardRadius: 24, buttonRadius: 18, pagePadding: 22, sectionGap: 24, serif: 'AyetizSerif-Regular',
} }));
export type AppPalette = typeof themes[number]['colors'];
export function getTheme(id: ThemeId) { return themes.find(theme => theme.id === id)!; }
