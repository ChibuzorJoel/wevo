import React, { useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { radius } from '../theme/tokens';

interface Props extends TextInputProps { label?: string; icon?: keyof typeof Ionicons.glyphMap; error?: string | null; hint?: string }

export const Input = React.forwardRef<TextInput, Props>(function Input({ label, icon, error, hint, secureTextEntry, style, multiline, ...rest }, ref) {
  const { colors } = useTheme();
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const a = useRef(new Animated.Value(0)).current;
  const go = (v: number) => Animated.timing(a, { toValue: v, duration: 180, useNativeDriver: false }).start();
  const borderColor = a.interpolate({ inputRange: [0, 1], outputRange: [error ? colors.danger : colors.border, error ? colors.danger : colors.primaryLight] });

  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>}
      <Animated.View style={[styles.box, { backgroundColor: colors.surface, borderColor, minHeight: multiline ? 96 : 52, alignItems: multiline ? 'flex-start' : 'center', paddingVertical: multiline ? 12 : 0 },
        focus && Platform.OS !== 'android' && { shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } }]}>
        {icon && <Ionicons name={icon} size={19} color={focus ? colors.primaryLight : colors.textTertiary} style={{ marginRight: 10, marginTop: multiline ? 2 : 0 }} />}
        <TextInput
          ref={ref} {...rest} multiline={multiline} secureTextEntry={hidden}
          placeholderTextColor={colors.textTertiary} selectionColor={colors.primaryLight}
          onFocus={(e) => { setFocus(true); go(1); rest.onFocus?.(e); }} onBlur={(e) => { setFocus(false); go(0); rest.onBlur?.(e); }}
          style={[{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 0, outlineStyle: 'none' } as any, multiline && { textAlignVertical: 'top' }, style]}
        />
        {secureTextEntry && (
          <Press haptic={false} onPress={() => setHidden((h) => !h)} style={{ padding: 4 }}><Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textTertiary} /></Press>
        )}
      </Animated.View>
      {!!error ? <Text style={[styles.msg, { color: colors.danger }]}>{error}</Text> : !!hint ? <Text style={[styles.msg, { color: colors.textTertiary }]}>{hint}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', marginBottom: 7, marginLeft: 2 },
  box: { flexDirection: 'row', borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14 },
  msg: { fontSize: 12, marginTop: 6, marginLeft: 4, fontWeight: '500' },
});
