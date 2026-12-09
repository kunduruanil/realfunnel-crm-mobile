/**
 * Shown instead of a screen that failed to draw (for example, data in an unexpected shape), so the app stays open.
 * Exported as `ErrorBoundary` from src/app/_layout.tsx, which makes Expo Router use it for every screen.
 */
import type { ErrorBoundaryProps } from 'expo-router';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Txt } from '@/components/ui';
import { SHOW_DEV_TOOLS } from '@/lib/api';
import { colors } from '@/lib/theme';

export function ScreenError({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24, gap: 12 }}>
      <Txt size={20} weight="display">
        Something went wrong
      </Txt>
      <Txt color={colors.muted}>This screen could not be shown. Go back and try again; your data is safe.</Txt>
      {SHOW_DEV_TOOLS ? (
        <Txt size={12} color={colors.red}>
          {error.message}
        </Txt>
      ) : null}
      <Button title="Try again" onPress={() => void retry()} />
      <Button title="Go back" kind="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </View>
  );
}
