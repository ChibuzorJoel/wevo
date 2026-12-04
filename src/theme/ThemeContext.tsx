import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, Palette, ThemeName } from './tokens';
import { storage } from '../utils/storage';

export type ThemePref = ThemeName | 'system';

interface Ctx { colors: Palette; name: ThemeName; pref: ThemePref; setPref: (p: ThemePref) => void; isDark: boolean }
const ThemeCtx = createContext<Ctx | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>('dark');

  useEffect(() => { storage.get('theme_pref').then((v) => { if (v === 'dark' || v === 'light' || v === 'gold' || v === 'system') setPrefState(v); }); }, []);

  const setPref = useCallback((p: ThemePref) => { setPrefState(p); storage.set('theme_pref', p); }, []);
  const name: ThemeName = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  const value = useMemo(() => ({ colors: palettes[name], name, pref, setPref, isDark: palettes[name].isDark }), [name, pref, setPref]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error('useTheme must be used within ThemeProvider');
  return c;
};
