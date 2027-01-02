/** Unit Detail (plot, apartment or villa): price breakdown, loan split, documents, interested buyers. GET /plots/{id} */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { Button, Card, Chip, ErrorBox, Header, KV, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { dayTime, groupIN, rupees } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Unit } from '@/lib/types';

interface Detail {
  plot: Unit;
  price_breakdown: { base_rate: number; rate_unit: string; area_label: string; premiums_and_discounts: string; total: number };
  payment: { token_hold_hours: number; ltv_percent: number; down_payment: number; loan_amount: number };
  documents: { id: number; name: string; meta: string | null; url: string }[];
  interested_buyers: { lead_id: number; name: string; note: string | null }[];
  active_hold: { id: number; status: string; expires_at: string } | null;
}

export default function UnitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['plot', id], queryFn: () => api<Detail>(`/plots/${id}`) });
  const d = q.data;
  const u = d?.plot;

  const footer = !d ? null : d.active_hold ? (
    <Button title={d.active_hold.status === 'paid' ? 'Sold · open the sale' : 'Open the hold'} icon="lock-closed-outline" flex onPress={() => router.push({ pathname: '/hold/[id]', params: { id: d.active_hold!.id } })} />
  ) : u?.status === 'available' ? (
    <Button title={`Token hold · ${d.payment.token_hold_hours} h`} icon="lock-closed-outline" flex onPress={() => router.push({ pathname: '/unit/[id]/hold', params: { id: id! } })} />
  ) : (
    <Button title={u?.status === 'sold' ? 'Sold' : 'On hold'} kind="secondary" disabled flex />
  );

  const eyebrow = !u
    ? 'UNIT'
    : u.kind === 'apartment'
      ? `APARTMENT · TOWER ${u.tower || '-'} · FLOOR ${u.floor ?? '-'}`
      : `${u.kind.toUpperCase()} · ${u.facing.toUpperCase()} FACING`;

  return (
    <Screen
      header={
        <Header
          eyebrow={eyebrow}
          title={u?.label ?? 'Unit'}
          subtitle={u ? `${u.area_label}${u.road_ft ? ` · ${u.road_ft} ft road` : ''} · ${u.status}` : undefined}
        />
      }
      footer={footer}
      refreshing={q.isRefetching}
      onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {d && u ? (
        <>
          <Card label="Price breakdown">
            <KV k={`Base rate (per ${d.price_breakdown.rate_unit})`} v={rupees(d.price_breakdown.base_rate)} />
            {u.kind === 'villa' ? (
              <>
                <KV k="Built-up area" v={`${groupIN(u.area_sqft ?? 0)} sq ft${u.config ? ` · ${u.config}` : ''}`} />
                <KV k="Land" v={`${groupIN(u.area_sqyd ?? 0)} sq yd`} />
              </>
            ) : (
              <KV k="Area" v={d.price_breakdown.area_label} />
            )}
            <KV k="Premiums & discounts" v={d.price_breakdown.premiums_and_discounts} />
            <Row style={{ justifyContent: 'space-between', paddingTop: 4 }}>
              <Txt weight="bold">Total</Txt>
              <Txt size={22} weight="display">
                ₹{groupIN(d.price_breakdown.total)}
              </Txt>
            </Row>
          </Card>
          <Card label={`Payment · ${d.payment.ltv_percent}% loan`}>
            <KV k="Down payment" v={rupees(d.payment.down_payment)} />
            <KV k="Bank loan" v={rupees(d.payment.loan_amount)} />
            <KV k="Token hold" v={`${d.payment.token_hold_hours} hours`} />
          </Card>
          {d.active_hold ? (
            <Card tone="amber" label="On hold" onPress={() => router.push({ pathname: '/hold/[id]', params: { id: d.active_hold!.id } })}>
              <Txt weight="bold">{d.active_hold.status.replace('_', ' ')}</Txt>
              <Txt size={12.5} color={colors.amber}>
                {d.active_hold.status === 'paid' ? 'Tap to open' : `Expires ${dayTime(d.active_hold.expires_at)} · Tap to open or release`}
              </Txt>
            </Card>
          ) : null}
          {d.interested_buyers.length ? (
            <Card label="Interested buyers">
              {d.interested_buyers.map((b) => (
                <Pressable key={b.lead_id} onPress={() => router.push({ pathname: '/lead/[id]', params: { id: b.lead_id } })} style={{ paddingVertical: 4 }}>
                  <Txt weight="bold" color={colors.blueText}>
                    {b.name}
                  </Txt>
                  {b.note ? (
                    <Txt size={12} color={colors.muted}>
                      {b.note}
                    </Txt>
                  ) : null}
                </Pressable>
              ))}
            </Card>
          ) : null}
          <Card label="Documents">
            {d.documents.map((doc) => (
              <Pressable key={doc.id} onPress={() => Linking.openURL(doc.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                <Ionicons name="document-text-outline" size={20} color={colors.blue} />
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold">{doc.name}</Txt>
                  {doc.meta ? (
                    <Txt size={12} color={colors.muted}>
                      {doc.meta}
                    </Txt>
                  ) : null}
                </View>
                <Chip label="Open" />
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
