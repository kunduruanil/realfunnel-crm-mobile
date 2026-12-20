/**
 * Root of the app: loads fonts, keeps the login session, and sends logged-out reps to the login screen.
 * Every file in src/app is a screen; this file wraps them all.
 */
import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DialogHost } from '@/components/Dialog';
import { ScreenError } from '@/components/ScreenError';
import { AuthProvider, useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { usePush } from '@/lib/usePush';

SplashScreen.preventAutoHideAsync();

/** A screen that throws while drawing shows ScreenError instead of closing the app. */
export const ErrorBoundary = ScreenError;

const PUBLIC_SCREENS = ['welcome', 'login', 'otp'];

/**
 * Sends a rep without a session to /login, and a rep without a venture to /venture. Also registers the phone for
 * notifications once signed in, and opens the lead when a notification is tapped (usePush).
 */
function Guard() {
  const { ready, user } = useAuth();
  const segments = useSegments();
  usePush(ready && !!user);
  useEffect(() => {
    if (!ready) return;
    const first = segments[0] ?? '';
    if (first === '') return; // the index screen decides (welcome, venture or home)
    if (!user && !PUBLIC_SCREENS.includes(first)) router.replace('/login');
    else if (user && !user.selected_venture_id && !['venture', ...PUBLIC_SCREENS].includes(first)) router.replace('/venture');
  }, [ready, user, segments]);
  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, PlusJakartaSans_800ExtraBold });
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } }),
  );

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <Guard />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="welcome" options={{ animation: 'fade', contentStyle: { backgroundColor: colors.navy } }} />
          </Stack>
          <DialogHost />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
