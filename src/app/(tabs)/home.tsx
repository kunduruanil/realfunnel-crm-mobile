/** Home: pipeline counts, today's work, unit availability and shortcuts. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, ErrorBox, Header, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { STAGE_LABELS } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Venture } from '@/lib/types';

interface Summary {
  rep: { id: number; name: string };
  venture: Venture | null;
  leads: Record<string, number>;
  plots: { available: number; hold: number; sold: number };
  visits_today: number;
  calls_today: number;
  active_holds: number;
  unread_notifications: number;
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 2 }}>
      <Txt size={22} weight="display">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </Pressable>
  );
}

export default function Home() {
  const q = useQuery({ queryKey: ['home'], queryFn: () => api<Summary>('/home/summary') });
  const s = q.data;
  const totalUnits = s ? s.plots.available + s.plots.hold + s.plots.sold : 0;

  const right = (
    <Row gap={14}>
      <Pressable onPress={() => router.push('/alerts')} hitSlop={8} accessibilityLabel="Alerts">
        <Ionicons name="notifications-outline" size={24} color={colors.white} />
        {s?.unread_notifications ? (
          <View style={{ position: 'absolute', top: -4, right: -6, backgroundColor: '#EF4444', borderRadius: 9, minWidth: 18, paddingHorizontal: 4, alignItems: 'center' }}>
            <Txt size={10.5} weight="bold" color={colors.white}>
              {s.unread_notifications}
            </Txt>
          </View>
        ) : null}
      </Pressable>
      <Pressable onPress={() => router.push('/profile')} hitSlop={8} accessibilityLabel="Profile">
        <Ionicons name="person-circle-outline" size={26} color={colors.white} />
      </Pressable>
    </Row>
  );

  return (
    <Screen
      header={
        <Header
          back={false}
          right={right}
          eyebrow={s?.venture?.name ?? 'REALFUNNEL'}
          title={`Hi ${s?.rep.name.split(' ')[0] ?? ''}`}
          subtitle={s ? `${s.visits_today} visits · ${s.calls_today} calls · ${s.active_holds} holds today` : undefined}
        />
      }
      refreshing={q.isRefetching}
      onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {s ? (
        <>
          <Card label="Pipeline">
            <Row gap={8}>
              {['new', 'ai_qualified', 'site_visit_booked'].map((k) => (
                <Stat key={k} value={s.leads[k] ?? 0} label={STAGE_LABELS[k]} onPress={() => router.push({ pathname: '/inbox', params: { stage: k } })} />
              ))}
            </Row>
            <Row gap={8}>
              {['token_hold', 'closed', 'lost'].map((k) => (
                <Stat key={k} value={s.leads[k] ?? 0} label={STAGE_LABELS[k]} onPress={() => router.push({ pathname: '/inbox', params: { stage: k } })} />
              ))}
            </Row>
          </Card>
          <Card label={`Units · ${totalUnits}`} onPress={() => router.push('/units')}>
            <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.grey }}>
              {totalUnits ? (
                <>
                  <View style={{ flex: s.plots.available, backgroundColor: colors.greenSolid }} />
                  <View style={{ flex: s.plots.hold, backgroundColor: '#F59E0B' }} />
                  <View style={{ flex: s.plots.sold, backgroundColor: colors.navy }} />
                </>
              ) : null}
            </View>
            <Row gap={16}>
              <Txt size={12.5} color={colors.muted}>● {s.plots.available} available</Txt>
              <Txt size={12.5} color={colors.muted}>● {s.plots.hold} on hold</Txt>
              <Txt size={12.5} color={colors.muted}>● {s.plots.sold} sold</Txt>
            </Row>
          </Card>
          <Card label="Quick actions">
            <Row gap={8}>
              <Button title="Add lead" icon="person-add-outline" kind="ghost" small flex onPress={() => router.push('/lead/new')} />
              <Button title="Book visit" icon="car-outline" kind="ghost" small flex onPress={() => router.push('/visit/new')} />
            </Row>
            <Row gap={8}>
              <Button title="Units" icon="grid-outline" kind="ghost" small flex onPress={() => router.push('/units')} />
              <Button title="Switch venture" icon="swap-horizontal" kind="ghost" small flex onPress={() => router.push('/venture')} />
            </Row>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
