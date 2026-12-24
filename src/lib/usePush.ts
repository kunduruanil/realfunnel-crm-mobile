/**
 * Hooks phone notifications into the app: registers the phone once a rep is signed in, refreshes the alert lists when
 * a notification arrives, and opens the lead (or Alerts) when the rep taps one.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { registerPush } from '@/lib/push';

export function usePush(signedIn: boolean): void {
  const qc = useQueryClient();
  const registeredFor = useRef(false);
  const handled = useRef<string | null>(null);
  const last = Notifications.useLastNotificationResponse();

  // Register (and ask once) after login or when the app starts with a saved session.
  useEffect(() => {
    if (!signedIn) {
      registeredFor.current = false;
      return;
    }
    if (registeredFor.current || Platform.OS === 'web') return;
    registeredFor.current = true;
    void registerPush(true);
  }, [signedIn]);

  // A push arrived while the app is open: refresh the bell count and the Alerts list.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationReceivedListener(() => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['home'] });
    });
    return () => sub.remove();
  }, [qc]);

  // The rep tapped a notification: open its lead, else the Alerts screen.
  useEffect(() => {
    if (!signedIn || !last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const leadId = (last.notification.request.content.data as { lead_id?: number | null } | undefined)?.lead_id;
    qc.invalidateQueries({ queryKey: ['notifications'] });
    if (leadId) router.push({ pathname: '/lead/[id]', params: { id: String(leadId) } });
    else router.push('/alerts');
  }, [last, signedIn, qc]);
}
