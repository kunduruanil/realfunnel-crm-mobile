/**
 * RealFunnel brand pieces from the Figma "Splash" frame (Mobile CRM file, section 1 · Launch, sign-in & home):
 * the three-bar funnel logo, the wordmark with its tagline, and the full launch screen.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '@/lib/theme';

/** Bars of the funnel, in Figma units (132 x 106): left offset, top, top width, inset at the bottom, colour. */
const BARS = [
  { x: 0, y: 0, w: 132, inset: 14, color: colors.blue },
  { x: 18, y: 38, w: 96, inset: 13, color: colors.ice },
  { x: 36, y: 76, w: 60, inset: 7, color: colors.emerald },
];

/** The funnel logo: three trapezoids, wide blue on top to narrow green at the bottom. */
export function FunnelLogo({ size = 132 }: { size?: number }) {
  const k = size / 132;
  return (
    <View style={{ width: 132 * k, height: 106 * k }} accessibilityRole="image" accessibilityLabel="RealFunnel logo">
      {BARS.map((b) => (
        <View
          key={b.y}
          style={{
            position: 'absolute',
            left: b.x * k,
            top: b.y * k,
            width: (b.w - 2 * b.inset) * k,
            height: 0,
            borderTopWidth: 30 * k,
            borderTopColor: b.color,
            borderLeftWidth: b.inset * k,
            borderRightWidth: b.inset * k,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
          }}
        />
      ))}
    </View>
  );
}

/**
 * Launch screen. With `onStart` it is the welcome banner with the "Get started" button; without, it is the
 * brand screen shown for the moment the saved session is being restored.
 */
export function BrandSplash({ onStart }: { onStart?: () => void }) {
  const insets = useSafeAreaInsets();
  const [rise] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [rise]);

  const slide = (from: number) => ({ opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });

  return (
    <View style={[styles.screen, { paddingTop: Math.max(96, insets.top + 48), paddingBottom: Math.max(insets.bottom, 16) + 32 }]}>
      <Animated.View style={[styles.brand, slide(16)]}>
        <FunnelLogo />
        <View style={{ alignItems: 'center', marginTop: 28 }}>
          <Text style={styles.word} accessibilityRole="header">
            RealFunnel
          </Text>
          <Text style={styles.tag}>Attract • Engage • Convert</Text>
        </View>
        <View style={styles.chip}>
          <Text style={styles.chipText}>Frontline Sales App</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.actions, slide(28)]}>
        {onStart ? (
          <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => [styles.start, pressed && { opacity: 0.88 }]}>
            <Text style={styles.startText}>Get started</Text>
          </Pressable>
        ) : (
          <View style={styles.startGhost}>
            <ActivityIndicator color={colors.sky} />
          </View>
        )}
        <Text style={styles.url} onPress={() => Linking.openURL('https://realfunnel.org').catch(() => {})}>
          realfunnel.org
        </Text>
      </Animated.View>
    </View>
  );
}

/** Welcome banner route body: Get started goes to sign in. */
export function Welcome() {
  return <BrandSplash onStart={() => router.replace('/login')} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy, paddingHorizontal: 28, justifyContent: 'space-between' },
  brand: { alignItems: 'center' },
  word: { fontFamily: fonts.display, fontSize: 40, lineHeight: 50, color: colors.white, letterSpacing: -0.5 },
  tag: { fontFamily: fonts.semibold, fontSize: 15, color: colors.sky, marginTop: 6 },
  chip: { marginTop: 28, backgroundColor: colors.navyChip, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.white },
  actions: { gap: 14, alignItems: 'stretch' },
  start: { height: 54, borderRadius: 14, backgroundColor: colors.emerald, alignItems: 'center', justifyContent: 'center' },
  startGhost: { height: 54, alignItems: 'center', justifyContent: 'center' },
  startText: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy },
  url: { fontFamily: fonts.regular, fontSize: 13, color: colors.skyMuted, textAlign: 'center' },
});
