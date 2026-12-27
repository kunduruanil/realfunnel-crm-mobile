/**
 * Pick a driver and a cab from the builder's fleet. GET /visits/fleet?at=
 *
 * `FleetPicker` is a bottom sheet of its own. `FleetChooser` is the same list without the sheet, for use inside
 * another sheet: iPhone cannot show a sheet on top of another one, so opening a second sheet there does nothing.
 */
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

/** What the fleet list says above itself: the pickup time and what "Busy" means. */
export function fleetSubtitle(at: string | null) {
  return `${at ? `For pickup at ${time(at)}. ` : ''}Busy = another pickup within 2 hours. Your admin adds drivers and cabs.`;
}

export function FleetPicker({ visible, at, value, onDone, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Driver & cab" subtitle={fleetSubtitle(at)}>
      {visible ? <FleetChooser at={at} value={value} onDone={onDone} /> : null}
    </Sheet>
  );
}

/** The driver and cab list with an Assign button; starts from `value` each time it is shown. */
export function FleetChooser({ at, value, onDone, onBack }: { at: string | null; value: FleetChoice; onDone: (c: FleetChoice) => void; onBack?: () => void }) {
  const fleet = useQuery({ queryKey: ['fleet', at], queryFn: () => api<Fleet>('/visits/fleet', { query: { at } }) });
  const [choice, setChoice] = useState<FleetChoice>(value);
  const empty = fleet.data && !fleet.data.drivers.length && !fleet.data.vehicles.length;

  return (
    <>
      {fleet.isLoading ? <Loading /> : null}
      {fleet.error ? <ErrorBox error={fleet.error} onRetry={fleet.refetch} /> : null}
      {empty ? (
        <View style={{ gap: 6, padding: 12, borderRadius: 14, backgroundColor: colors.lightBlue }}>
          <Txt weight="bold">No drivers or cabs yet</Txt>
          <Txt size={12.5} color={colors.muted}>
            Ask your admin to add them in the admin portal. You can save the pickup now and assign a driver later.
          </Txt>
        </View>
      ) : null}
      {fleet.data && !empty ? (
        <>
          <Label>Drivers</Label>
          {!fleet.data.drivers.length ? <Txt color={colors.muted}>No active drivers for this venture. Ask your admin to add one.</Txt> : null}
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
          {!fleet.data.vehicles.length ? <Txt color={colors.muted}>No active cabs for this venture. Ask your admin to add one.</Txt> : null}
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
      {onBack ? <Button title="Back" kind="ghost" small onPress={onBack} /> : null}
    </>
  );
}
