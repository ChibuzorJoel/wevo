import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const LightColors = {
  // Backgrounds - soft lavender-tinted whites
  background: '#F6F2FF',        // Pale lavender background
  surface: '#FFFFFF',           // Clean white cards
  surfaceLight: '#EDE7FB',      // Light violet tint

  // Primary colors - logo violet (key names kept so existing styles keep working)
  gold: '#7C3AED',              // Vivid violet
  goldLight: '#7C3AED22',       // Violet tint
  goldDark: '#5B21B6',          // Deep violet

  // Status colors
  success: '#2EBD6E',           // Fresh mint green
  successLight: '#EAF9F0',      // Soft mint tint
  error: '#FF5E5E',             // Coral red
  errorLight: '#FFEEEE',        // Soft coral tint

  // Text colors - Readable contrast
  textPrimary: '#1A1030',       // Deep violet-black
  textSecondary: '#5F5478',     // Muted violet-gray
  textTertiary: '#8B82A3',      // Light violet-gray
  textGold: '#6D28D9',          // Rich violet for text

  // Border colors
  border: '#DDD3F2',            // Soft violet border
  borderGold: '#7C3AED',        // Violet border

  // Tab bar
  tabBar: '#FFFFFF',

  // Additional accents
  accentBlue: '#6366F1',        // Indigo
  accentBlueLight: '#EEF0FF',   // Light indigo
  shadow: '#2B1458',
} as const;

// Dark theme colors
export const DarkColors = {
  background: '#0B0614',        // Logo's near-black with a purple tint
  surface: '#150C26',           // Deep violet card
  surfaceLight: '#21123B',      // Lighter violet card
  gold: '#8B5CF6',              // Logo glow violet
  goldLight: '#8B5CF633',
  goldDark: '#6D28D9',
  success: '#00C853',
  successLight: '#00C85320',
  error: '#FF3B30',
  errorLight: '#FF3B3020',
  textPrimary: '#FFFFFF',
  textSecondary: '#9A8FB8',
  textTertiary: '#6E6488',
  textGold: '#C4B5FD',          // Pale lavender (letter highlights)
  border: '#2E1F4D',
  borderGold: '#8B5CF6',
  tabBar: '#080410',
  accentBlue: '#818CF8',
  accentBlueLight: '#818CF822',
  shadow: '#000000',
};

type ThemeType = 'light' | 'dark';

interface ThemeContextType {
  theme: ThemeType;
  colors: typeof LightColors;
  toggleTheme: () => void;
  setTheme: (theme: ThemeType) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setThemeState] = useState<ThemeType>('dark');

  useEffect(() => {
    // Load saved theme from storage
    loadTheme();
  }, []);

  const loadTheme = async () => {
  try {
    const savedTheme = await SecureStore.getItemAsync('app_theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setThemeState(savedTheme);
    }
  } catch (error) {
    // Expo SecureStore works in Expo Go
    console.log('Error loading theme:', error);
  }
};

const setTheme = async (newTheme: ThemeType) => {
  setThemeState(newTheme);
  await SecureStore.setItemAsync('app_theme', newTheme);
};

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  };

  const colors = theme === 'dark' ? DarkColors : LightColors;

  return (
    <ThemeContext.Provider value={{ theme, colors, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
