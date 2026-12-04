import React from 'react';
import { RefreshControl, ScrollView, StyleProp, StyleSheet, View, ViewStyle, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  children: React.ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; padded?: boolean; tabBar?: boolean;
  style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; noTop?: boolean; header?: React.ReactNode; keyboard?: boolean;
}

/** Page shell: themed background with a soft violet glow at the top, safe-area aware, optional pull-to-refresh. */
export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, tabBar, style, contentStyle, noTop, header, keyboard }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = tabBar ? 108 + insets.bottom * 0.4 : insets.bottom + 24;
  const inner = scroll ? (
    <ScrollView
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primaryLight} colors={[colors.primary]} progressBackgroundColor={colors.surface2} /> : undefined}
      contentContainerStyle={[{ paddingBottom: bottom, paddingHorizontal: padded ? 20 : 0, paddingTop: noTop ? 0 : 8, width: '100%', maxWidth: 720, alignSelf: 'center' }, contentStyle]}
    >{children}</ScrollView>
  ) : <View style={[{ flex: 1, paddingHorizontal: padded ? 20 : 0, width: '100%', maxWidth: 720, alignSelf: 'center' }, contentStyle]}>{children}</View>;

  const body = (
    <View style={[{ flex: 1, backgroundColor: colors.bg, paddingTop: noTop ? 0 : insets.top }, style]}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <LinearGradient pointerEvents="none" colors={[colors.primary + (colors.isDark ? '38' : '26'), 'transparent']} style={styles.glow} />
      {header}
      {inner}
    </View>
  );
  return keyboard ? <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{body}</KeyboardAvoidingView> : body;
}
const styles = StyleSheet.create({ glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 } });
