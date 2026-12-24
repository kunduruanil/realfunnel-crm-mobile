/**
 * Visit Detail: status steps, the next action, pickup (driver, cab, places), buyer context and WhatsApp status.
 * GET /visits/{id}; POST advance | check-in | complete | no-show | cancel | share-status; PUT/DELETE pickup
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { FleetPicker, type FleetChoice } from '@/components/FleetPicker';
import { Route } from '@/components/VisitCard';
import { Avatar, Button, Card, Divider, ErrorBox, Field, Header, IconButton, KV, Loading, PickerRow, Row, Screen, Sheet, Steps, Txt, confirm, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { budget, dayTime, inr, time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { VisitDetail } from '@/lib/types';

const CLOSED = ['completed', 'cancelled', 'no_show'];
const BEFORE_PICKUP = ['scheduled', 'driver_assigned', 'en_route'];

/** The main button for each status: [label, endpoint] ('' = open the pickup editor). */
function nextAction(v: VisitDetail): [string, string] | null {
  const pickup = !!v.pickup;
  switch (v.status) {
    case 'scheduled':
      return pickup ? (v.pickup?.driver ? ['Driver assigned', 'advance'] : ['Assign driver & cab', '']) : ['Check in at site', 'check-in'];
    case 'driver_assigned':
      return ['Driver is on the way', 'advance'];
    case 'en_route':
      return ['Buyer picked up', 'advance'];
    case 'picked_up':
      return ['Buyer at the venture', 'check-in'];
    case 'checked_in':
      return ['Tour completed', 'complete'];
    default:
      return null;
  }
}

export default function VisitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['visit', id], queryFn: () => api<VisitDetail>(`/visits/${id}`) });
  const v = q.data;
  const [busy, setBusy] = useState<string | null>(null);
  /** Text handed to WhatsApp; the sheet then asks whether the rep really sent it. */
  const [shared, setShared] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [drop, setDrop] = useState('');
  const [fleet, setFleet] = useState<FleetChoice>({ driver: null, vehicle: null });

  /** Open the pickup editor, filled with the current pickup. */
  function openEditor() {
    setPlace(v?.pickup?.pickup_location ?? '');
    setDrop(v?.pickup?.drop_location ?? '');
    setFleet({
      driver: v?.pickup?.driver ? { ...v.pickup.driver, busy: false } : null,
      vehicle: v?.pickup?.vehicle ? { ...v.pickup.vehicle, seats: null, busy: false } : null,
    });
    setEditing(true);
  }

  const refresh = () => {
    for (const k of [['visit', id], ['visits'], ['home']]) qc.invalidateQueries({ queryKey: k });
  };

  async function act(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    try {
      await fn();
      refresh();
    } catch (e) {
      notify('Action failed', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  /** Open the buyer's chat in WhatsApp with the status typed in. The rep taps send there. */
  async function share() {
    setBusy('share');
    try {
      const r = await api<{ text: string; whatsapp_url: string }>(`/visits/${id}/share-status`);
      try {
        await Linking.openURL(r.whatsapp_url);
      } catch {
        notify('Could not open WhatsApp', 'Check that WhatsApp is installed on this phone.');
        return;
      }
      setShared(r.text);
    } catch (e) {
      notify('Could not share on WhatsApp', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  /** The rep confirmed sending: save the message in the lead's WhatsApp transcript. */
  async function markSent() {
    setBusy('sent');
    try {
      await api(`/visits/${id}/share-status`, { method: 'POST' });
      qc.invalidateQueries({ queryKey: ['transcript', String(v?.lead_id)] });
      setShared(null);
    } catch (e) {
      setShared(null);
      notify('Could not save the message', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function savePickup() {
    if (place.trim().length < 2) return notify('Pickup location needed');
    await act('pickup', () =>
      api(`/visits/${id}/pickup`, {
        method: 'PUT',
        body: { pickup_location: place.trim(), drop_location: drop.trim() || null, driver_id: fleet.driver?.id ?? null, vehicle_id: fleet.vehicle?.id ?? null },
      }),
    );
    setEditing(false);
  }

  const next = v ? nextAction(v) : null;
  const closed = v ? CLOSED.includes(v.status) : false;

  return (
    <Screen
      header={
        <Header
          eyebrow={v ? `VISIT · ${dayTime(v.scheduled_at).toUpperCase()}` : 'VISIT'}
          title={v?.lead.name ?? 'Visit'}
          subtitle={v ? [v.plot?.label, v.status_label, v.pickup ? `pickup ${time(v.pickup.pickup_at)}` : 'comes on own'].filter(Boolean).join(' · ') : undefined}
        />
      }
      footer={
        v ? (
          <>
            <Button title="WhatsApp" icon="logo-whatsapp" kind="secondary" flex loading={busy === 'share'} onPress={share} />
            {next ? (
              <Button
                title={next[0]}
                flex
                loading={busy === 'next'}
                onPress={() => (next[1] ? act('next', () => api(`/visits/${id}/${next[1]}`, { method: 'POST' })) : openEditor())}
              />
            ) : null}
          </>
        ) : null
      }
      refreshing={q.isRefetching}
      onRefresh={q.refetch}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {v ? (
        <>
          <Card label="Status">
            <Steps steps={v.steps} />
            {!closed ? (
              <Row gap={18}>
                {BEFORE_PICKUP.includes(v.status) ? (
                  <Txt
                    size={12.5}
                    weight="bold"
                    color={colors.red}
                    onPress={() => confirm('Buyer did not come?', 'The visit is closed as a no-show and the driver is freed.', () => act('noshow', () => api(`/visits/${id}/no-show`, { method: 'POST' })))}>
                    Buyer did not come
                  </Txt>
                ) : null}
                <Txt
                  size={12.5}
                  weight="bold"
                  color={colors.red}
                  onPress={() => confirm('Cancel this visit?', 'The pickup is cancelled too. The buyer is not told automatically: tap WhatsApp afterwards to tell them.', () => act('cancel', () => api(`/visits/${id}/cancel`, { method: 'POST' })), 'Cancel visit')}>
                  Cancel visit
                </Txt>
              </Row>
            ) : null}
          </Card>

          {v.pickup ? (
            <Card label={`Pickup · ${v.pickup.fare}`}>
              <Row gap={12}>
                <Avatar name={v.pickup.driver?.name ?? '?'} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt weight="bold">{v.pickup.driver?.name ?? 'No driver yet'}</Txt>
                  <Txt size={12} color={colors.muted}>
                    {v.pickup.driver?.phone ?? 'Assign one from your fleet'}
                  </Txt>
                </View>
                {v.pickup.driver ? <IconButton icon="call" label="Call driver" onPress={() => Linking.openURL(`tel:${v.pickup?.driver?.phone}`)} /> : null}
              </Row>
              <KV k="Cab" v={v.pickup.vehicle ? `${v.pickup.vehicle.registration} · ${v.pickup.vehicle.model ?? ''}` : 'Not assigned'} />
              <Divider />
              <Route icon="location-outline" color={colors.blue} top={`PICKUP · ${time(v.pickup.pickup_at)}`} bottom={v.pickup.pickup_location} />
              <Route icon="flag-outline" color={colors.green} top="DROP" bottom={v.pickup.drop_location} />
              {BEFORE_PICKUP.includes(v.status) ? (
                <Row gap={8}>
                  <Button title="Change pickup" kind="ghost" small flex onPress={openEditor} />
                  <Button
                    title="Remove pickup"
                    kind="danger"
                    small
                    flex
                    loading={busy === 'remove'}
                    onPress={() => confirm('Remove the pickup?', 'The buyer comes on their own; the driver is freed.', () => act('remove', () => api(`/visits/${id}/pickup`, { method: 'DELETE' })), 'Remove')}
                  />
                </Row>
              ) : null}
            </Card>
          ) : !closed && v.status === 'scheduled' ? (
            <Button title="Add a pickup in the builder’s cab" icon="car-outline" kind="ghost" small onPress={openEditor} />
          ) : null}

          <Card label="Buyer context" onPress={() => router.push({ pathname: '/lead/[id]', params: { id: v.lead_id } })}>
            <KV k="Intent" v={v.buyer_context.intent} />
            <KV k="Budget" v={budget(v.buyer_context.budget_min, v.buyer_context.budget_max)} />
            <KV k="CIBIL · loan" v={`${v.buyer_context.cibil ?? '—'} · ${inr(v.buyer_context.loan_amount)}`} />
            <KV k="Source" v={v.buyer_context.source} />
            <Txt size={12.5} weight="bold" color={colors.blueText}>
              Open lead ›
            </Txt>
          </Card>

          <Card label="On-site checklist">
            <Steps steps={v.checklist} />
          </Card>
          {v.note ? (
            <Card label="Note">
              <Txt>{v.note}</Txt>
            </Card>
          ) : null}
        </>
      ) : null}

      <Sheet visible={!!shared} onClose={() => setShared(null)} title="Did you send it?" subtitle={`WhatsApp opened with this message for ${v?.lead.name ?? 'the buyer'}. It goes only when you tap send there.`}>
        <View style={{ backgroundColor: '#ECE5DD', borderRadius: 16, padding: 14 }}>
          <View style={{ backgroundColor: '#DCF8C6', borderRadius: 12, padding: 12 }}>
            <Txt color="#111B21">{shared}</Txt>
          </View>
        </View>
        <Button title="Yes, I sent it" kind="whatsapp" loading={busy === 'sent'} onPress={markSent} />
        <Button title="Not sent" kind="ghost" onPress={() => setShared(null)} />
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)} title={v?.pickup ? 'Change pickup' : 'Add a pickup'} subtitle="The builder’s own cab picks the buyer up. After assigning a driver, tap WhatsApp to tell the buyer.">
        <Field label="Pickup location" value={place} onChangeText={setPlace} icon="location-outline" placeholder="Area, landmark or shared location" />
        <Field label="Drop" value={drop} onChangeText={setDrop} icon="flag-outline" placeholder="Venture sales gallery (default)" />
        <PickerRow
          icon="car-outline"
          title={fleet.driver ? `Driver · ${fleet.driver.name}` : 'Pick driver & cab'}
          subtitle={fleet.vehicle ? fleet.vehicle.registration : undefined}
          onPress={() => setFleetOpen(true)}
        />
        <Button title="Save pickup" loading={busy === 'pickup'} onPress={savePickup} />
      </Sheet>
      <FleetPicker
        visible={fleetOpen}
        at={v?.pickup?.pickup_at ?? v?.scheduled_at ?? null}
        value={fleet}
        onClose={() => setFleetOpen(false)}
        onDone={(c) => {
          setFleet(c);
          setFleetOpen(false);
        }}
      />
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
