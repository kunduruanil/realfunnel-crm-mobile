/** Site Visits: new-lead alert, then visits grouped by day (latest first) with pickup details. GET /visits */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { VisitCard } from '@/components/VisitCard';
import { Button, Card, ChoiceChips, Empty, ErrorBox, Header, Label, Loading, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Visit } from '@/lib/types';
import { useState } from 'react';

interface Visits {
  booked_this_week: number;
  new_lead_alert: { lead_id: number; name: string; source: string; intent_score: number | null; summary: string | null } | null;
  items: Visit[];
}

export default function VisitsScreen() {
  const [status, setStatus] = useState('');
  const q = useQuery({ queryKey: ['visits', status], queryFn: () => api<Visits>('/visits', { query: { status } }) });
  const d = q.data;

  // Latest visit at the top: the API returns oldest first.
  const sorted = [...(d?.items ?? [])].sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());
  const groups: { day: string; items: Visit[] }[] = [];
  for (const v of sorted) {
    const k = day(v.scheduled_at);
    const last = groups[groups.length - 1];
    if (last && last.day === k) last.items.push(v);
    else groups.push({ day: k, items: [v] });
  }

  return (
    <Screen
      header={<Header back={false} eyebrow="SITE VISITS" title="Visits" subtitle={d ? `${d.booked_this_week} booked this week` : undefined} />}
      footer={<Button title="Book a visit" icon="add" flex onPress={() => router.push('/visit/new')} />}
      refreshing={q.isRefetching}
      onRefresh={q.refetch}
      gap={10}>
      {d?.new_lead_alert ? (
        <Card tone="ice" label="New lead alert">
          <Txt size={15} weight="bold">
            {d.new_lead_alert.name} · {d.new_lead_alert.source}
          </Txt>
          <Txt size={13} color={colors.muted}>
            {[d.new_lead_alert.summary, d.new_lead_alert.intent_score ? `Intent ${d.new_lead_alert.intent_score}%` : null].filter(Boolean).join(' · ')}
          </Txt>
          <Button title="Book site visit" icon="add" small onPress={() => router.push({ pathname: '/visit/new', params: { leadId: d.new_lead_alert?.lead_id } })} />
        </Card>
      ) : null}
      <ChoiceChips
        options={[
          { value: '', label: 'Upcoming' },
          { value: 'completed', label: 'Completed' },
          { value: 'no_show', label: 'No-show' },
          { value: 'cancelled', label: 'Cancelled' },
        ]}
        value={status}
        onChange={setStatus}
      />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {d && !d.items.length ? <Empty text="No visits here." icon="car-outline" /> : null}
      {groups.map((g) => (
        <View key={g.day} style={{ gap: 10 }}>
          <Label>{g.day}</Label>
          {g.items.map((v) => (
            <VisitCard key={v.id} v={v} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
