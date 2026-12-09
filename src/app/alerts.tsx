/** Alerts: notifications for the rep, newest first. Tapping one marks it read and opens the lead. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Empty, ErrorBox, Header, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Notification } from '@/lib/types';

const icons: Record<string, 'person-add-outline' | 'car-outline' | 'lock-closed-outline' | 'notifications-outline'> = {
  lead: 'person-add-outline',
  visit: 'car-outline',
  hold: 'lock-closed-outline',
};

export default function Alerts() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['notifications'], queryFn: () => api<Notification[]>('/notifications', { query: { limit: 100 } }) });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notifications'] });
    qc.invalidateQueries({ queryKey: ['home'] });
  };
  const readAll = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: refresh });
  const readOne = useMutation({ mutationFn: (id: number) => api(`/notifications/${id}/read`, { method: 'POST' }), onSuccess: refresh });

  const right = (
    <Txt size={13} weight="bold" color={colors.sky} onPress={() => readAll.mutate()}>
      Mark all read
    </Txt>
  );

  return (
    <Screen header={<Header title="Alerts" right={right} />} refreshing={q.isRefetching} onRefresh={q.refetch} gap={8}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data && !q.data.length ? <Empty text="No alerts yet." icon="notifications-off-outline" /> : null}
      {q.data?.map((n) => (
        <Card
          key={n.id}
          tone={n.read ? 'white' : 'blue'}
          onPress={() => {
            if (!n.read) readOne.mutate(n.id);
            if (n.lead_id) router.push({ pathname: '/lead/[id]', params: { id: n.lead_id } });
          }}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            <Ionicons name={icons[n.kind] ?? 'notifications-outline'} size={20} color={colors.blue} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="bold">{n.title}</Txt>
              {n.body ? (
                <Txt size={12.5} color={colors.muted}>
                  {n.body}
                </Txt>
              ) : null}
            </View>
            <Txt size={11.5} color={colors.muted}>
              {ago(n.created_at)}
            </Txt>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
