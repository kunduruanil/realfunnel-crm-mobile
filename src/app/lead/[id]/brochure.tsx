/**
 * Send to buyer: choose venture documents; the rep's WhatsApp, email or SMS app opens with the links typed in.
 * GET /leads/{id}/brochures/link, then POST /leads/{id}/brochures once the rep confirms sending
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useSend } from '@/components/SendSheet';
import { Button, Empty, ErrorBox, Header, Label, Loading, Row, Screen, Segmented, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import type { DocumentItem, LeadIntel } from '@/lib/types';

export default function Brochure() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { send: open, sheet } = useSend();
  const lead = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });
  const docs = useQuery({ queryKey: ['documents', id], queryFn: () => api<DocumentItem[]>(`/documents?lead_id=${id}`), refetchOnMount: 'always' });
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
      const ids = picked.map((d) => `document_ids=${d}`).join('&');
      const r = await api<{ text: string; url: string }>(`/leads/${id}/brochures/link?channel=${channel}&${ids}`);
      await open({
        text: r.text,
        // iPhone's Messages app takes the text after "&", Android after "?".
        url: channel === 'sms' && Platform.OS === 'ios' ? r.url.replace('?body=', '&body=') : r.url,
        app: channelName === 'email' ? 'Email' : channelName,
        to: lead.data?.lead.name,
        onSent: async () => {
          await api(`/leads/${id}/brochures`, { method: 'POST', body: { document_ids: picked, channel } });
          qc.invalidateQueries({ queryKey: ['transcript', id] });
          router.back();
        },
      });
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
      {docs.data && !all.length ? (
        <>
          <Empty icon="document-text-outline" text="No files for this project yet. Ask your admin to add the brochure in the admin portal, under Brochures & Media." />
          <Button title="Check again" kind="ghost" small loading={docs.isFetching} onPress={() => docs.refetch()} />
        </>
      ) : null}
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
      {sheet}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
