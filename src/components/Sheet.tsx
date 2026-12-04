import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { radius } from '../theme/tokens';

interface Props { visible: boolean; onClose: () => void; title?: string; subtitle?: string; children: React.ReactNode; scroll?: boolean }

/** Animated bottom sheet: backdrop fades, panel springs up. */
export function Sheet({ visible, onClose, title, subtitle, children, scroll = true }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;
  const H = Dimensions.get('window').height;
  const nd = Platform.OS !== 'web';

  useEffect(() => {
    if (visible) { setMounted(true); Animated.spring(anim, { toValue: 1, useNativeDriver: nd, friction: 9, tension: 60 }).start(); }
    else Animated.timing(anim, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: nd }).start(({ finished }) => finished && setMounted(false));
  }, [visible, anim, nd]);

  if (!mounted) return null;
  const Body: any = scroll ? ScrollView : View;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: anim }]}><Pressable style={{ flex: 1 }} onPress={onClose} /></Animated.View>
        <Animated.View style={[styles.panel, { backgroundColor: colors.bgElevated, borderColor: colors.borderStrong, paddingBottom: insets.bottom + 12, maxHeight: H * 0.88, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [H, 0] }) }], alignSelf: 'center', width: '100%', maxWidth: 560 }]}>
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
          {(title || subtitle) && (
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                {!!title && <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }}>{title}</Text>}
                {!!subtitle && <Text style={{ color: colors.textSecondary, fontSize: 14, marginTop: 3 }}>{subtitle}</Text>}
              </View>
              <Press onPress={onClose} style={[styles.close, { backgroundColor: colors.surface2 }]}><Ionicons name="close" size={20} color={colors.textSecondary} /></Press>
            </View>
          )}
          <Body keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={scroll ? { paddingHorizontal: 20, paddingBottom: 8 } : undefined} style={!scroll ? { paddingHorizontal: 20 } : undefined}>
            {children}
          </Body>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderBottomWidth: 0, paddingTop: 10 },
  handle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingBottom: 14, gap: 12 },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
