/**
 * Lead Intel: dossier, WhatsApp transcript and call history for one lead, plus every action on it.
 * GET /leads/{id}, /leads/{id}/transcript, /leads/{id}/calls
 */
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Empty, ErrorBox, Header, KV, Loading, Row, Screen, Segmented, Steps, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { OUTCOME_LABELS, STAGE_LABELS, budget, dayTime, duration, inr, time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Call, LeadIntel, Message } from '@/lib/types';

type Tab = 'dossier' | 'whatsapp' | 'calls';

const outcomeTone = (o: string | null) =>
  o === 'not_interested' ? 'red' : o === 'wrong_number' ? 'amber' : o === 'interested' ? 'green' : o === 'site_visit_requested' ? 'blue' : 'grey';

export default function LeadIntelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('dossier');
  const intel = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });
  const transcript = useQuery({ queryKey: ['transcript', id], queryFn: () => api<Message[]>(`/leads/${id}/transcript`), enabled: tab === 'whatsapp' });
  const calls = useQuery({ queryKey: ['calls', id], queryFn: () => api<Call[]>(`/leads/${id}/calls`) });

  const d = intel.data;
  const l = d?.lead;
  const go = (pathname: string, extra: Record<string, string | number> = {}) => router.push({ pathname: pathname as never, params: { id: id!, ...extra } });

  return (
    <Screen
      header={
        <Header
          eyebrow="LEAD INTEL"
          title={l?.name ?? 'Lead'}
          subtitle={l ? [l.phone_masked, l.source, l.channel, STAGE_LABELS[l.stage] ?? l.stage].filter(Boolean).join(' · ') : undefined}
          right={l ? <Txt weight="bold" size={13} color={colors.sky} onPress={() => go('/lead/[id]/edit')}>Edit</Txt> : undefined}
        />
      }
      footer={
        l ? (
          <>
            <Button title="Book visit" icon="car-outline" kind="secondary" flex onPress={() => router.push({ pathname: '/visit/new', params: { leadId: id! } })} />
            <Button title="Call" icon="call" flex onPress={() => go('/lead/[id]/call')} />
          </>
        ) : null
      }
      refreshing={intel.isRefetching}
      onRefresh={() => {
        intel.refetch();
        calls.refetch();
        if (tab === 'whatsapp') transcript.refetch();
      }}>
      {intel.isLoading ? <Loading /> : null}
      {intel.error ? <ErrorBox error={intel.error} onRetry={intel.refetch} /> : null}
      {d && l ? (
        <>
          <Segmented
            options={[
              { value: 'dossier', label: 'Dossier' },
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'calls', label: `Calls · ${calls.data?.length ?? 0}` },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === 'dossier' ? (
            <>
              <Card>
                <Row gap={14}>
                  <View style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 5, borderColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt size={20} weight="display">
                      {d.intent.score ?? '—'}
                    </Txt>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt weight="bold">Intent score: {d.intent.band}</Txt>
                    <Txt size={12} color={colors.muted}>
                      Scored 0–100 from budget, unit preference and visit readiness.
                    </Txt>
                  </View>
                </Row>
                {l.dnd ? <Chip label="Do not disturb: no calls or WhatsApp" tone="red" /> : null}
                {l.bot_status ? <Chip label={l.bot_status} tone="grey" /> : null}
              </Card>
              <Card label="Journey">
                <Steps steps={d.steps} />
              </Card>
              <Card label="Extracted intent">
                {l.alt_phone ? <KV k="Alternate phone" v={l.alt_phone.replace(/\d{5}$/, 'XXXXX')} /> : null}
                <KV k="Looking for" v={l.property_type ?? '—'} />
                <KV k="Budget" v={budget(l.budget_min, l.budget_max)} />
                <KV k="Summary" v={l.summary ?? '—'} />
                <KV
                  k="Target unit"
                  v={d.target_plot ? `${d.target_plot.label} (${inr(d.target_plot.price)})` : 'Not set'}
                  color={d.target_plot ? colors.blueText : colors.muted}
                />
                {d.loan.loan_amount ? <KV k="Loan" v={`${inr(d.loan.loan_amount)}${d.loan.bank ? ` · ${d.loan.bank}` : ''}`} /> : null}
              </Card>
              {d.token_hold ? (
                <Card tone={d.token_hold.status === 'paid' ? 'green' : 'amber'} label={d.token_hold.status === 'paid' ? 'Unit sold' : 'Token hold'} onPress={() => router.push({ pathname: '/hold/[id]', params: { id: d.token_hold!.id } })}>
                  <Txt weight="bold">
                    {d.token_hold.plot?.label ?? 'Unit'} · {d.token_hold.status === 'paid' ? 'token paid' : d.token_hold.status.replace('_', ' ')}
                  </Txt>
                  <Txt size={12.5} color={d.token_hold.status === 'paid' ? colors.muted : colors.amber}>
                    {d.token_hold.status === 'pending_payment' ? `Expires ${dayTime(d.token_hold.expires_at)} · ` : ''}Tap to open
                  </Txt>
                </Card>
              ) : null}
              <Card label="Actions">
                <Row gap={8}>
                  <Button title="Loan check" icon="calculator-outline" kind="ghost" small flex onPress={() => go('/lead/[id]/loan')} />
                  <Button title="Brochure" icon="document-text-outline" kind="ghost" small flex onPress={() => go('/lead/[id]/brochure')} />
                </Row>
                <Row gap={8}>
                  <Button
                    title={d.target_plot ? `Hold ${d.target_plot.label}` : 'Pick a unit'}
                    icon="lock-closed-outline"
                    kind="ghost"
                    small
                    flex
                    onPress={() =>
                      d.target_plot
                        ? router.push({ pathname: '/unit/[id]/hold', params: { id: d.target_plot.id, leadId: id! } })
                        : router.push('/units')
                    }
                  />
                  <Button title="Edit lead" icon="create-outline" kind="ghost" small flex onPress={() => go('/lead/[id]/edit')} />
                </Row>
              </Card>
            </>
          ) : null}

          {tab === 'whatsapp' ? (
            <View style={{ gap: 8 }}>
              {transcript.isLoading ? <Loading /> : null}
              {transcript.error ? <ErrorBox error={transcript.error} onRetry={transcript.refetch} /> : null}
              {transcript.data && !transcript.data.length ? <Empty text="No WhatsApp messages yet." icon="chatbubbles-outline" /> : null}
              {transcript.data?.map((m) => {
                const mine = m.direction === 'out';
                return (
                  <View
                    key={m.id}
                    style={{
                      alignSelf: mine ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      backgroundColor: mine ? '#DCF8C6' : colors.white,
                      borderRadius: 12,
                      padding: 10,
                      gap: 4,
                      borderWidth: mine ? 0 : 1,
                      borderColor: colors.line,
                    }}>
                    <Txt size={11} weight="bold" color={colors.muted}>
                      {m.sender === 'bot' ? 'Bot' : m.sender === 'rep' ? 'You' : l.name}
                    </Txt>
                    <Txt size={13.5} color="#111B21">
                      {m.body}
                    </Txt>
                    <Txt size={10.5} color="#667781" style={{ alignSelf: 'flex-end' }}>
                      {time(m.created_at)}
                    </Txt>
                  </View>
                );
              })}
            </View>
          ) : null}

          {tab === 'calls' ? (
            <View style={{ gap: 10 }}>
              {calls.isLoading ? <Loading /> : null}
              {calls.data && !calls.data.length ? <Empty text="No calls yet. Tap Call below." icon="call-outline" /> : null}
              {calls.data?.map((c) => (
                <Card key={c.id} gap={6}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ gap: 2 }}>
                      <Txt weight="bold">{dayTime(c.started_at)}</Txt>
                      <Txt size={12} color={colors.muted}>
                        {c.ended_at ? duration(c.duration_s) : 'Not ended'}
                      </Txt>
                    </View>
                    {c.outcome ? <Chip label={OUTCOME_LABELS[c.outcome] ?? c.outcome} tone={outcomeTone(c.outcome)} /> : null}
                  </Row>
                  {c.notes ? <Txt size={12.5}>{c.notes}</Txt> : null}
                  {!c.outcome ? (
                    <Txt
                      size={12.5}
                      weight="bold"
                      color={colors.blueText}
                      onPress={() => router.push({ pathname: '/call/[id]/outcome', params: { id: c.id, leadId: id!, name: l.name, seconds: c.duration_s ?? 0 } })}>
                      + Add outcome
                    </Txt>
                  ) : null}
                </Card>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
