/** Venture select: the rep picks which project they are selling today. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Card, ErrorBox, Header, Loading, Row, Screen, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { User, Venture } from '@/lib/types';

export default function VentureSelect() {
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['ventures'], queryFn: () => api<Venture[]>('/ventures') });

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
      header={<Header back={!!user?.selected_venture_id} eyebrow={`HI ${user?.name?.split(' ')[0]?.toUpperCase() ?? ''}`} title="Choose venture" subtitle="Leads, units and visits follow the venture you pick." />}
      refreshing={q.isRefetching}
      onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data?.map((v) => {
        const active = user?.selected_venture_id === v.id;
        return (
          <Card key={v.id} tone={active ? 'blue' : 'white'} onPress={() => choose(v)}>
            <Row gap={12}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={15} weight="bold">
                  {v.name}
                </Txt>
                <Txt size={12.5} color={colors.muted}>
                  {[
                    v.location,
                    // Same count as the Units tab; older servers only send the planned total.
                    v.units_listed != null ? `${v.units_available ?? 0} of ${v.units_listed} units available` : `${v.total_units} units`,
                    `from ${inr(v.base_rate)}`,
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
      })}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
