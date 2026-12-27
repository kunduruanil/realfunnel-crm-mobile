/**
 * Send to buyer: choose venture documents; the rep's WhatsApp, a mail app (picker on Android) or the SMS app opens
 * with the links typed in (`src/lib/compose.ts`). Only files uploaded in the admin portal can be picked; the rest
 * are shown greyed out as "Not uploaded yet".
 * GET /leads/{id}/brochures/link, then POST /leads/{id}/brochures once the rep confirms sending
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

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
  const canSend = (d: DocumentItem) => d.shareable !== false;
  // Uploaded files first; the rest are listed after them, greyed out.
  const list = [...(docs.data ?? [])].sort((a, b) => Number(canSend(b)) - Number(canSend(a)));
  const all = list.filter(canSend);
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
        url: r.url,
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
          <Empty
            icon="document-text-outline"
            text={list.length ? 'None of these files is uploaded yet. Ask your admin to upload them in the admin portal, under Brochures & Media.' : 'No files for this project yet. Ask your admin to add the brochure in the admin portal, under Brochures & Media.'}
          />
          <Button title="Check again" kind="ghost" small loading={docs.isFetching} onPress={() => docs.refetch()} />
        </>
      ) : null}
      {list.map((d) => {
        const ok = canSend(d);
        const on = ok && picked.includes(d.id);
        return (
          <Pressable
            key={d.id}
            disabled={!ok}
            accessibilityState={{ disabled: !ok, checked: on }}
            onPress={() => setPicked((p) => (on ? p.filter((x) => x !== d.id) : [...p, d.id]))}
            style={{
              opacity: ok ? 1 : 0.5,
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
              {ok && d.meta ? (
                <Txt size={12} color={colors.muted}>
                  {d.meta}
                </Txt>
              ) : null}
              {!ok ? (
                <Txt size={12} color={colors.muted}>
                  {'Not uploaded yet · can\'t be sent'}
                </Txt>
              ) : null}
            </View>
            {ok ? (
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.blue : colors.placeholder} />
            ) : (
              <Ionicons name="lock-closed-outline" size={20} color={colors.placeholder} />
            )}
          </Pressable>
        );
      })}
      {sheet}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
