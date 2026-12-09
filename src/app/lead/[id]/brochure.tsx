/** Send to buyer: choose venture documents and send on WhatsApp, email or SMS. POST /leads/{id}/brochures */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, ErrorBox, Header, Label, Loading, Row, Screen, Segmented, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import type { DocumentItem, LeadIntel } from '@/lib/types';

export default function Brochure() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });
  const docs = useQuery({ queryKey: ['documents'], queryFn: () => api<DocumentItem[]>('/documents') });
  const [picked, setPicked] = useState<number[]>([]);
  const [channel, setChannel] = useState<'whatsapp' | 'email' | 'sms'>('whatsapp');
  const [busy, setBusy] = useState(false);

  const channelName = channel === 'whatsapp' ? 'WhatsApp' : channel === 'email' ? 'email' : 'SMS';
  const noEmail = channel === 'email' && lead.data && !lead.data.lead.email;
  const all = docs.data ?? [];
  const allOn = all.length > 0 && all.every((d) => picked.includes(d.id));
  // "Pick what to send" until something is ticked, then "Send 2 items on WhatsApp".
  const sendTitle = !picked.length ? 'Pick what to send' : `Send ${picked.length} item${picked.length === 1 ? '' : 's'} on ${channelName}`;

  async function send() {
    setBusy(true);
    try {
      await api(`/leads/${id}/brochures`, { method: 'POST', body: { document_ids: picked, channel } });
      notify('Sent', `${picked.length} item${picked.length === 1 ? '' : 's'} sent to ${lead.data?.lead.name ?? 'the buyer'} on ${channelName}.`);
      router.back();
    } catch (e) {
      notify('Could not send', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<Header title="Send to buyer" subtitle={lead.data ? `${lead.data.lead.name} · ${lead.data.lead.phone_masked}` : undefined} />}
      footer={<Button title={sendTitle} icon={picked.length ? 'send' : undefined} flex loading={busy} disabled={!picked.length || !!noEmail} onPress={send} />}
      gap={10}>
      <Segmented
        options={[
          { value: 'whatsapp', label: 'WhatsApp' },
          { value: 'email', label: 'Email' },
          { value: 'sms', label: 'SMS' },
        ]}
        value={channel}
        onChange={setChannel}
      />
      {noEmail ? (
        <Txt size={12} color={colors.amber}>
          {lead.data?.lead.name} has no email yet. Add it in Edit lead, or send on WhatsApp.
        </Txt>
      ) : null}
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Label>Choose what to send</Label>
        {all.length > 1 ? (
          <Txt size={12.5} weight="bold" color={colors.blueText} onPress={() => setPicked(allOn ? [] : all.map((d) => d.id))}>
            {allOn ? 'Clear' : 'Select all'}
          </Txt>
        ) : null}
      </Row>
      {docs.isLoading ? <Loading /> : null}
      {docs.error ? <ErrorBox error={docs.error} onRetry={docs.refetch} /> : null}
      {docs.data?.map((d) => {
        const on = picked.includes(d.id);
        return (
          <Pressable
            key={d.id}
            onPress={() => setPicked((p) => (on ? p.filter((x) => x !== d.id) : [...p, d.id]))}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: on ? colors.blue : colors.line,
              backgroundColor: colors.white,
            }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.lightBlue, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={d.kind === 'video' ? 'videocam-outline' : 'document-text-outline'} size={20} color={colors.blue} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="bold">{d.name}</Txt>
              {d.meta ? (
                <Txt size={12} color={colors.muted}>
                  {d.meta}
                </Txt>
              ) : null}
            </View>
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.blue : colors.placeholder} />
          </Pressable>
        );
      })}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
