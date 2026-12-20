/**
 * Phone notifications for alerts (new leads, visits, holds).
 *
 * Android 13 and later block an app's notifications until the app creates a notification channel and asks for
 * permission; until then the app does not even offer a switch in the phone's settings. After login the app creates
 * the "Alerts" channel, asks once, and registers the phone's Expo push token with the API
 * (PUT /profile/push-token), which then pushes every alert while the rep's "Push alerts" switch is on.
 * Logging out removes the token (DELETE /profile/push-token).
 *
 * Getting a push token needs a build with Firebase set up (google-services.json, see README); in Expo Go on Android
 * and in builds without it, registration fails quietly and alerts still appear on the Alerts screen.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { api } from '@/lib/api';
import { colors } from '@/lib/theme';

/** Android channel id; the API sends pushes on this channel. */
export const CHANNEL = 'alerts';

/** Show alerts as banners while the app is open too. */
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** `granted`; `blocked` (the rep must allow it in phone settings); `ask` (not asked yet); `unsupported` (web). */
export type PushPermission = 'granted' | 'blocked' | 'ask' | 'unsupported';

/** Create the Alerts channel (Android). Safe to call often. */
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Alerts',
    description: 'New leads, site visits and token holds',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: colors.blue,
  });
}

/** Current permission, without asking. */
export async function pushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web') return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'ask' : 'blocked';
}

/** Ask the phone for permission (shows the system prompt if it may still be shown). */
export async function askPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web') return 'unsupported';
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'ask' : 'blocked';
}

/** Open this app's page in the phone's settings, where notifications can be allowed. */
export function openPhoneSettings(): void {
  void Linking.openSettings();
}

/**
 * Register this phone with the API for pushes. Asks for permission first when `ask` is true.
 *
 * @returns true when the API now has this phone's push token.
 */
export async function registerPush(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureChannel();
    let status = await pushPermission();
    if (status === 'ask' && ask) status = await askPushPermission();
    if (status !== 'granted') return false;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api('/profile/push-token', { method: 'PUT', body: { token: data } });
    return true;
  } catch (e) {
    // No Firebase in this build, Expo Go on Android, or the API is older than this feature.
    console.warn('Push registration skipped:', e instanceof Error ? e.message : e);
    return false;
  }
}

/** Stop pushes to this phone (on logout). Never throws. */
export async function unregisterPush(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await api('/profile/push-token', { method: 'DELETE' });
  } catch {
    // logging out continues either way
  }
}
