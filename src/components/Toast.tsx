import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { font, radius, glow } from '../theme/tokens';

type ToastType = 'success' | 'error' | 'info';
interface ToastItem { title: string; message?: string; type: ToastType; onPress?: () => void; id: number }
const ToastCtx = createContext<{ show: (t: Omit<ToastItem, 'id' | 'type'> & { type?: ToastType }) => void } | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<ToastItem | null>(null);
  const y = useRef(new Animated.Value(-140)).current;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nd = Platform.OS !== 'web';

  const hide = useCallback(() => {
    Animated.timing(y, { toValue: -140, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: nd }).start(() => setItem(null));
  }, [y, nd]);

  const show = useCallback((t: Omit<ToastItem, 'id' | 'type'> & { type?: ToastType }) => {
    clearTimeout(timer.current);
    setItem({ type: 'info', ...t, id: Date.now() });
    y.setValue(-140);
    Animated.spring(y, { toValue: 0, useNativeDriver: nd, friction: 8, tension: 70 }).start();
    timer.current = setTimeout(hide, 3800);
  }, [y, hide, nd]);

  const accent = item?.type === 'success' ? colors.success : item?.type === 'error' ? colors.danger : colors.primaryLight;
  const icon = item?.type === 'success' ? 'checkmark-circle' : item?.type === 'error' ? 'alert-circle' : 'notifications';

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {item && (
        <Animated.View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
          <TouchableOpacity activeOpacity={0.9} onPress={() => { item.onPress?.(); hide(); }}
            style={[styles.toast, { backgroundColor: colors.surface2, borderColor: accent + '66' }, glow(accent, 0.35, 16)]}>
            <View style={[styles.icon, { backgroundColor: accent + '22' }]}><Ionicons name={icon as any} size={20} color={accent} /></View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[font.bodyStrong, { color: colors.text }]}>{item.title}</Text>
              {!!item.message && <Text numberOfLines={2} style={[font.small, { color: colors.textSecondary, marginTop: 2 }]}>{item.message}</Text>}
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('useToast must be used within ToastProvider');
  return c;
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 999, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, borderWidth: 1, width: '100%', maxWidth: 520 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
