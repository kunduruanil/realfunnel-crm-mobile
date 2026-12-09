/** Profile: name, email, alert switches, venture, server and logout. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Card, ErrorBox, Field, Header, KV, Loading, Screen, Toggle, notify } from '@/components/ui';
import { SHOW_DEV_TOOLS, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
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

  const p = q.data;
  const venture = p?.ventures.find((v) => v.id === p.selected_venture_id);

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // the token is dropped on the phone either way
    }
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
                onChange={(nv) => setting.mutate({ [k]: nv })}
              />
            ))}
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
