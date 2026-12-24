/** Profile: name, email, alert switches and the phone's notification permission, venture, server and logout. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button, Card, ErrorBox, Field, Header, KV, Loading, Screen, Toggle, Txt, confirm, notify } from '@/components/ui';
import { SHOW_DEV_TOOLS, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { askPushPermission, openPhoneSettings, pushPermission, registerPush, unregisterPush } from '@/lib/push';
import { colors } from '@/lib/theme';
import type { User, Venture } from '@/lib/types';

interface Profile extends User {
  settings: Record<string, boolean>;
  ventures: Venture[];
}

const SETTING_LABELS: Record<string, [string, string]> = {
  push_alerts: ['Push alerts', 'New leads, visits and holds'],
  new_lead_sound: ['New lead sound', 'Play a sound when a lead arrives'],
};

export default function ProfileScreen() {
  const { signOut, apiUrl, setUser } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('/profile') });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  // Refill the form whenever a new copy of the profile arrives.
  const [shown, setShown] = useState<Profile | null>(null);
  if (q.data && q.data !== shown) {
    setShown(q.data);
    setName(q.data.name);
    setEmail(q.data.email ?? '');
  }

  const save = useMutation({
    mutationFn: () => api<User>('/profile', { method: 'PATCH', body: { name, email: email || null } }),
    onSuccess: (u) => {
      setUser(u);
      qc.invalidateQueries({ queryKey: ['profile'] });
      notify('Profile saved');
    },
    onError: (e) => notify('Could not save', errorMessage(e)),
  });
  const setting = useMutation({
    mutationFn: (body: Record<string, boolean>) => api('/profile/settings', { method: 'PUT', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
    onError: (e) => notify('Could not change setting', errorMessage(e)),
  });

  // The phone's own notification permission; checked again whenever the rep comes back to this screen
  // (for example after allowing notifications in the phone's settings).
  const perm = useQuery({ queryKey: ['push-permission'], queryFn: pushPermission });
  useFocusEffect(
    useCallback(() => {
      void perm.refetch().then((r) => {
        if (r.data === 'granted') void registerPush(false);
      });
    }, [perm.refetch]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Allow notifications: ask the phone, or send the rep to its settings when Android no longer asks. */
  async function allowPhoneNotifications() {
    const now = await askPushPermission();
    if (now === 'granted') {
      await registerPush(false);
      void perm.refetch();
      notify('Notifications on', 'Alerts will now appear on this phone.', { tone: 'success' });
    } else {
      confirm(
        'Allow notifications in Settings',
        'Notifications are turned off for RealFunnel CRM on this phone. Open Settings, tap Notifications and switch them on.',
        openPhoneSettings,
        'Open Settings',
        { tone: 'warning', noLabel: 'Not now' },
      );
    }
  }

  function changeSetting(k: string, nv: boolean) {
    setting.mutate({ [k]: nv });
    if (k === 'push_alerts' && nv && perm.data !== 'granted' && perm.data !== 'unsupported') void allowPhoneNotifications();
  }

  const p = q.data;
  const venture = p?.ventures.find((v) => v.id === p.selected_venture_id);

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // the token is dropped on the phone either way
    }
    await unregisterPush(); // stop pushes to this phone before the token is dropped
    await signOut();
    qc.clear();
    router.replace('/login');
  }

  return (
    <Screen header={<Header eyebrow="PROFILE" title={p?.name ?? 'Profile'} subtitle={p ? `${p.phone} · ${p.role.replace('_', ' ')}` : undefined} />}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {p ? (
        <>
          <Card label="About you">
            <Field label="Name" value={name} onChangeText={setName} icon="person-outline" />
            <Field label="Email" value={email} onChangeText={setEmail} icon="mail-outline" keyboardType="email-address" autoCapitalize="none" />
            <Button title="Save" small loading={save.isPending} onPress={() => save.mutate()} />
          </Card>
          <Card label="Alerts">
            {Object.entries(p.settings).map(([k, v]) => (
              <Toggle
                key={k}
                label={SETTING_LABELS[k]?.[0] ?? k}
                subtitle={SETTING_LABELS[k]?.[1]}
                value={v}
                onChange={(nv) => changeSetting(k, nv)}
              />
            ))}
            {perm.data && perm.data !== 'unsupported' ? (
              <>
                <KV
                  k="Phone notifications"
                  v={perm.data === 'granted' ? 'Allowed' : perm.data === 'blocked' ? 'Blocked' : 'Not allowed yet'}
                  color={perm.data === 'granted' ? colors.green : colors.red}
                />
                {perm.data === 'granted' ? null : (
                  <>
                    <Txt size={12} color={colors.muted}>
                      {perm.data === 'blocked'
                        ? 'Turned off for RealFunnel CRM on this phone. Allow them in Settings to get alerts when the app is closed.'
                        : 'Allow notifications to get alerts when the app is closed.'}
                    </Txt>
                    <Button
                      title={perm.data === 'blocked' ? 'Open phone settings' : 'Allow notifications'}
                      icon="notifications-outline"
                      kind="secondary"
                      small
                      onPress={perm.data === 'blocked' ? openPhoneSettings : allowPhoneNotifications}
                    />
                  </>
                )}
              </>
            ) : null}
          </Card>
          <Card label="Work">
            <KV k="Venture" v={venture?.name ?? '—'} />
            {SHOW_DEV_TOOLS ? <KV k="Server" v={apiUrl} /> : null}
            <Button title="Switch venture" kind="secondary" small onPress={() => router.push('/venture')} />
          </Card>
          <Button title="Log out" kind="danger" icon="log-out-outline" onPress={logout} />
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
