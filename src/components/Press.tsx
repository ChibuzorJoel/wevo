import React, { useRef } from 'react';
import { Animated, GestureResponderEvent, Platform, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

interface Props extends Omit<PressableProps, 'style'> { style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean; children: React.ReactNode }

/** Pressable with a springy scale-down + light haptic. Used by every tappable surface. */
export function Press({ style, scaleTo = 0.965, haptic = true, onPressIn, onPressOut, onPress, disabled, children, ...rest }: Props) {
  const s = useRef(new Animated.Value(1)).current;
  const nd = Platform.OS !== 'web';
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: nd, speed: 40, bounciness: 6 }).start();
  return (
    <Pressable
      {...rest} disabled={disabled}
      onPressIn={(e) => { to(scaleTo); onPressIn?.(e); }}
      onPressOut={(e) => { to(1); onPressOut?.(e); }}
      onPress={(e: GestureResponderEvent) => { if (haptic && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); onPress?.(e); }}
    >
      <Animated.View style={[style, { transform: [{ scale: s }], opacity: disabled ? 0.5 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}
