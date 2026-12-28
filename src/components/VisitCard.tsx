/** One site visit in the list: buyer, time, unit, what needs attention, status bar and the pickup (driver, cab, places). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Linking, View } from 'react-native';

import { Avatar, Card, Chip, Divider, IconButton, Row, StepBar, Txt } from '@/components/ui';
import { time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Visit } from '@/lib/types';
import { ATTENTION_LABEL } from '@/lib/visits';

export function statusTone(status: string): 'blue' | 'green' | 'grey' | 'red' | 'amber' {
  if (status === 'completed' || status === 'checked_in') return 'green';
  if (status === 'cancelled' || status === 'no_show') return 'red';
  if (status === 'scheduled') return 'grey';
  return 'blue';
}

export function Route({ icon, color, top, bottom }: { icon: 'location-outline' | 'flag-outline'; color: string; top: string; bottom?: string | null }) {
  return (
    <Row gap={10} style={{ alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={color} />
      <View style={{ flex: 1, gap: 1 }}>
        <Txt size={11} weight="bold" color={colors.muted}>
          {top}
        </Txt>
        <Txt size={13} weight="semibold">
          {bottom || '—'}
        </Txt>
      </View>
    </Row>
  );
}

export function VisitCard({ v }: { v: Visit }) {
  const p = v.pickup;
  return (
    <Card onPress={() => router.push({ pathname: '/visit/[id]', params: { id: v.id } })}>
      <Row gap={10}>
        <Avatar name={v.lead.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={15} weight="bold">
            {v.lead.name}
          </Txt>
          <Txt size={12.5} color={colors.muted}>
            {[time(v.scheduled_at), v.plot?.label, p ? 'Pickup' : 'Comes on own'].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        <Chip label={v.status_label} tone={statusTone(v.status)} />
      </Row>
      {v.attention?.length ? (
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {v.attention.map((a) => (
            <Chip key={a} label={ATTENTION_LABEL[a] ?? a} tone="amber" />
          ))}
          {v.confirmed_at ? <Chip label="Confirmed" tone="green" /> : null}
        </Row>
      ) : v.confirmed_at && (v.status === 'scheduled' || v.status === 'driver_assigned') ? (
        <Chip label="Confirmed" tone="green" />
      ) : null}
      <StepBar steps={v.steps} />
      {p ? (
        <>
          <Divider />
          <Row gap={10}>
            <Ionicons name="car-outline" size={20} color={colors.blue} />
            <View style={{ flex: 1, gap: 1 }}>
              <Txt size={13} weight="semibold">
                {p.driver ? `${p.driver.name} · ${p.driver.phone}` : 'No driver yet'}
              </Txt>
              <Txt size={12} color={colors.muted}>
                {p.vehicle ? `${p.vehicle.registration} · ${p.vehicle.model ?? 'Cab'}` : 'No cab yet'} · {p.fare}
              </Txt>
            </View>
            {p.driver ? <IconButton icon="call" size={34} label="Call driver" onPress={() => Linking.openURL(`tel:${p.driver?.phone}`)} /> : null}
          </Row>
          <Route icon="location-outline" color={colors.blue} top={`PICKUP · ${time(p.pickup_at)}`} bottom={p.pickup_location} />
          <Route icon="flag-outline" color={colors.green} top="DROP" bottom={p.drop_location} />
        </>
      ) : null}
    </Card>
  );
}
