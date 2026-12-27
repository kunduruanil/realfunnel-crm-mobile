/**
 * Venture select: the rep picks which project they are selling today.
 * Ventures are grouped by what they sell (Plots, Apartments, Villas) when there is more than one kind.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Card, Chip, ErrorBox, Header, Label, Loading, Row, Screen, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { User, Venture } from '@/lib/types';
import { UNIT_KINDS, kindLabel, rateUnit, unitIcon } from '@/lib/units';

export default function VentureSelect() {
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ['ventures'],
    queryFn: () => api<Venture[]>('/ventures'),
  });
  // Plots, then apartments, then villas; empty kinds are left out.
  const groups = UNIT_KINDS.map((k) => ({
    kind: k.value,
    items: (q.data ?? []).filter((v) => (v.property_type ?? 'plot') === k.value),
  })).filter((g) => g.items.length);

  async function choose(v: Venture) {
    setBusyId(v.id);
    try {
      const u = await api<User>(`/ventures/${v.id}/select`, { method: 'POST' });
      setUser(u);
      qc.invalidateQueries(); // everything depends on the active venture
      router.replace('/home');
    } catch (e) {
      notify('Could not switch venture', errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen
      header={
        <Header
          back={!!user?.selected_venture_id}
          eyebrow={`HI ${user?.name?.split(' ')[0]?.toUpperCase() ?? ''}`}
          title="Choose venture"
          subtitle="Leads, units and visits follow the venture you pick."
        />
      }
      refreshing={q.isRefetching}
      onRefresh={q.refetch}
    >
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {groups.map((grp) => (
        <View key={grp.kind} style={{ gap: 10 }}>
          {groups.length > 1 ? <Label>{`${kindLabel(grp.kind)} (${grp.items.length})`}</Label> : null}
          {grp.items.map(card)}
        </View>
      ))}
    </Screen>
  );

  function card(v: Venture) {
    const active = user?.selected_venture_id === v.id;
    return (
      <Card key={v.id} tone={active ? 'blue' : 'white'} onPress={() => choose(v)}>
        <Row gap={12}>
          <View style={{ flex: 1, gap: 2 }}>
            <Row gap={8} style={{ alignItems: 'center' }}>
              <Ionicons name={unitIcon(v.property_type ?? 'plot')} size={16} color={colors.blue} />
              <Txt size={15} weight="bold" style={{ flexShrink: 1 }}>
                {v.name}
              </Txt>
              <Chip label={kindLabel(v.property_type)} tone="blue" />
            </Row>
            <Txt size={12.5} color={colors.muted}>
              {[
                v.location,
                // Same count as the Units tab; older servers only send the planned total.
                v.units_listed != null ? `${v.units_available ?? 0} of ${v.units_listed} units available` : `${v.total_units} units`,
                `from ${inr(v.base_rate)}/${rateUnit(v.property_type)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Txt>
            {v.rera_number ? (
              <Txt size={12} color={colors.muted}>
                {v.rera_number}
              </Txt>
            ) : null}
          </View>
          {busyId === v.id ? <Loading text="" /> : <Ionicons name={active ? 'checkmark-circle' : 'chevron-forward'} size={22} color={colors.blue} />}
        </Row>
      </Card>
    );
  }
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
