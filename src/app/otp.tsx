/** Login OTP: verify the code, save the token, then pick a venture. A company chosen on Sign in is sent as X-Org. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Card, Field, Header, Screen, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import type { User } from '@/lib/types';

export default function Otp() {
  const { phone, dev, org, orgName } = useLocalSearchParams<{ phone: string; dev?: string; org?: string; orgName?: string }>();
  /** Same database as the code request: the company the server picked or the rep chose. */
  const orgHeader = org ? { 'X-Org': org } : undefined;
  const { signIn } = useAuth();
  const [otp, setOtp] = useState(dev ?? '');
  const [busy, setBusy] = useState(false);

  async function verify() {
    setBusy(true);
    try {
      const r = await api<{ access_token: string; user: User }>('/auth/otp/verify', {
        method: 'POST',
        body: { phone, otp: otp.trim() },
        headers: orgHeader,
      });
      await signIn(r.access_token, r.user);
      router.replace(r.user.selected_venture_id ? '/home' : '/venture');
    } catch (e) {
      notify('Login failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    try {
      await api('/auth/otp/request', { method: 'POST', body: { phone }, headers: orgHeader });
      notify('Code sent again');
    } catch (e) {
      notify('Could not resend', errorMessage(e));
    }
  }

  return (
    <Screen
      header={<Header eyebrow="LOGIN" title="Enter OTP" subtitle={orgName ? `Sent to ${phone} · ${orgName}` : `Sent to ${phone}`} />}
      footer={<Button title="Verify & continue" onPress={verify} loading={busy} disabled={otp.trim().length < 4} flex />}>
      <Card label="6-digit code">
        <Field value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} autoFocus icon="key-outline" placeholder="123456" />
        {dev ? (
          <Txt size={12} color={colors.muted}>
            Dev mode filled in the code for you.
          </Txt>
        ) : null}
        <Txt size={13} weight="bold" color={colors.blueText} onPress={resend}>
          Resend code
        </Txt>
      </Card>
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
