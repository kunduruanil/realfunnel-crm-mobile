/** Bottom sheet: pick a driver and a cab from the builder's fleet. GET /visits/fleet?at= */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Button, Chip, ErrorBox, Label, Loading, Radio, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Fleet } from '@/lib/types';

export type FleetChoice = { driver: Fleet['drivers'][number] | null; vehicle: Fleet['vehicles'][number] | null };

interface Props {
  visible: boolean;
  at: string | null; // pickup time (ISO); busy = another open pickup within 2 hours
  value: FleetChoice;
  onDone: (c: FleetChoice) => void;
  onClose: () => void;
}

function Option({ on, busy, title, subtitle, avatar, onPress }: { on: boolean; busy: boolean; title: string; subtitle: string; avatar?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: on ? colors.blue : colors.line,
        backgroundColor: on ? colors.lightBlue : colors.white,
        opacity: busy && !on ? 0.6 : 1,
      }}>
      <Radio on={on} />
      {avatar ? <Avatar name={avatar} size={34} /> : <Ionicons name="car-outline" size={22} color={colors.blue} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">{title}</Txt>
        <Txt size={12} color={colors.muted}>
          {subtitle}
        </Txt>
      </View>
      <Chip label={busy ? 'Busy' : 'Free'} tone={busy ? 'amber' : 'green'} />
    </Pressable>
  );
}

export function FleetPicker({ visible, at, value, onDone, onClose }: Props) {
  const fleet = useQuery({ queryKey: ['fleet', at], queryFn: () => api<Fleet>('/visits/fleet', { query: { at } }), enabled: visible });
  const [choice, setChoice] = useState<FleetChoice>(value);
  // Each time the sheet opens, start from the current assignment.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setChoice(value);
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Driver & cab"
      subtitle={`${at ? `For pickup at ${time(at)}. ` : ''}Busy = another pickup within 2 hours. Your admin adds drivers and cabs.`}>
      {fleet.isLoading ? <Loading /> : null}
      {fleet.error ? <ErrorBox error={fleet.error} onRetry={fleet.refetch} /> : null}
      {fleet.data ? (
        <>
          <Label>Drivers</Label>
          {!fleet.data.drivers.length ? <Txt color={colors.muted}>No active drivers for this venture.</Txt> : null}
          {fleet.data.drivers.map((d) => (
            <Option
              key={d.id}
              on={choice.driver?.id === d.id}
              busy={d.busy}
              title={d.name}
              subtitle={d.phone}
              avatar={d.name}
              onPress={() => setChoice((c) => ({ ...c, driver: c.driver?.id === d.id ? null : d }))}
            />
          ))}
          <Label>Cabs</Label>
          {!fleet.data.vehicles.length ? <Txt color={colors.muted}>No active cabs for this venture.</Txt> : null}
          {fleet.data.vehicles.map((v) => (
            <Option
              key={v.id}
              on={choice.vehicle?.id === v.id}
              busy={v.busy}
              title={v.registration}
              subtitle={[v.model, v.seats ? `${v.seats} seats` : null].filter(Boolean).join(' · ')}
              onPress={() => setChoice((c) => ({ ...c, vehicle: c.vehicle?.id === v.id ? null : v }))}
            />
          ))}
          <Button
            title={choice.driver || choice.vehicle ? `Assign ${[choice.driver?.name, choice.vehicle?.registration].filter(Boolean).join(' · ')}` : 'Assign later'}
            onPress={() => onDone(choice)}
          />
        </>
      ) : null}
    </Sheet>
  );
}
