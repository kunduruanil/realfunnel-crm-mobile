/** Aadhaar eSign: booking form workflow, signers and WhatsApp reminders. GET/PATCH /esigns/{id}, POST /esigns/{id}/send */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar, Button, Card, Chip, ErrorBox, Header, Loading, Row, Screen, Steps, Toggle, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import type { ESign } from '@/lib/types';

const tone = (s: string) => (s === 'signed' || s === 'completed' ? 'green' : s === 'draft' ? 'grey' : 'blue');

export default function ESignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['esign', id], queryFn: () => api<ESign>(`/esigns/${id}`) });
  const [busy, setBusy] = useState(false);
  const e = q.data;

  async function call(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      qc.invalidateQueries({ queryKey: ['esign', id] });
    } catch (err) {
      notify('Action failed', errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<Header eyebrow="AADHAAR ESIGN" title={e?.document_name ?? 'eSign'} subtitle={e ? `Status: ${e.status}` : undefined} />}
      footer={
        e?.status === 'draft' ? (
          <Button title="Send for Aadhaar eSign" icon="send" flex loading={busy} onPress={() => call(() => api(`/esigns/${id}/send`, { method: 'POST' }))} />
        ) : null
      }
      refreshing={q.isRefetching}
      onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {e ? (
        <>
          <Card label="Workflow">
            <Steps steps={e.steps} />
          </Card>
          <Card label="Signers">
            {e.signers.map((s) => (
              <Row key={s.id} gap={12}>
                <Avatar name={s.name} size={36} />
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">{s.name}</Txt>
                  <Txt size={12} color={colors.muted}>
                    {s.role}
                  </Txt>
                </View>
                <Chip label={s.status} tone={tone(s.status)} />
              </Row>
            ))}
          </Card>
          <Card>
            <Toggle
              label="Automatic WhatsApp reminders"
              subtitle="Remind signers who haven't signed yet."
              value={e.auto_remind}
              onChange={(v) => call(() => api(`/esigns/${id}`, { method: 'PATCH', body: { auto_remind: v } }))}
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
