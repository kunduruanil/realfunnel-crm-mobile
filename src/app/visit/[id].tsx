/**
 * Visit Detail: status steps, the next action, pickup (driver, cab, places), buyer context and WhatsApp status.
 * The rep stays in control: move or rebook the visit, record the buyer's confirmation, change the driver or cab until
 * the buyer is at the venture, and undo a step tapped by mistake. Trip steps open on the day (`starts_from`); if the
 * buyer comes earlier, the rep moves the visit to now first.
 * GET /visits/{id}; POST advance | check-in | complete | no-show | cancel | undo | confirm | share-status;
 * PUT schedule | pickup; DELETE pickup | confirm; GET reminder
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { FleetChooser, fleetSubtitle, type FleetChoice } from '@/components/FleetPicker';
import { RescheduleSheet } from '@/components/RescheduleSheet';
import { useSend } from '@/components/SendSheet';
import { Route } from '@/components/VisitCard';
import {
  Avatar,
  Button,
  Card,
  Chip,
  Divider,
  ErrorBox,
  Field,
  Header,
  IconButton,
  KV,
  Loading,
  PickerRow,
  Row,
  Screen,
  Sheet,
  Steps,
  Txt,
  confirm,
  notify,
} from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { budget, dayTime, inr, time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Visit, VisitDetail } from '@/lib/types';
import { ATTENTION_LABEL, tooEarly } from '@/lib/visits';

const CLOSED = ['completed', 'cancelled', 'no_show'];
const BEFORE_PICKUP = ['scheduled', 'driver_assigned', 'en_route'];
/** Next steps that can only be recorded on the day (from `starts_from`). */
const ON_THE_DAY: Record<string, boolean> = { driver_assigned: true, en_route: true, picked_up: true, checked_in: true };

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
  const { send, sheet } = useSend();
  const [editing, setEditing] = useState(false);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [drop, setDrop] = useState('');
  const [fleet, setFleet] = useState<FleetChoice>({ driver: null, vehicle: null });
  const [moving, setMoving] = useState<'' | 'pick' | 'now'>('');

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
      await send({
        text: r.text,
        url: r.whatsapp_url,
        to: v?.lead.name,
        onSent: async () => {
          await api(`/visits/${id}/share-status`, { method: 'POST' });
          qc.invalidateQueries({ queryKey: ['transcript', String(v?.lead_id)] });
        },
      });
    } catch (e) {
      notify('Could not share on WhatsApp', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  /** After a move: say what changed, and offer to tell the buyer the new time. */
  function moved(nv: Visit) {
    setMoving('');
    refresh();
    const freed = nv.released ?? [];
    const lines = [`New time: ${dayTime(nv.scheduled_at)}.`];
    if (freed.length)
      lines.push(`The ${freed.join(' and ')} ${freed.length > 1 ? 'were' : 'was'} busy then and ${freed.length > 1 ? 'were' : 'was'} removed: pick another.`);
    confirm('Visit moved', `${lines.join(' ')} Tell the buyer on WhatsApp?`, share, 'Tell the buyer', { tone: 'info', noLabel: 'Later' });
  }

  /** Run the next step, or, before the day, offer to move the visit to now (the buyer is coming early). */
  function runNext(label: string, endpoint: string) {
    if (!v) return;
    if (ON_THE_DAY[v.status] || (v.status === 'scheduled' && endpoint === 'check-in')) {
      if (tooEarly(v)) {
        return confirm(
          'This visit is later',
          `It starts ${dayTime(v.pickup?.pickup_at ?? v.scheduled_at)}; steps open ${dayTime(v.starts_from!)}. Is the buyer coming now? Move the visit to now, then record "${label}".`,
          () => setMoving('now'),
          'Move to now',
          { tone: 'info', noLabel: 'Not now' },
        );
      }
    }
    act('next', () => api(`/visits/${id}/${endpoint}`, { method: 'POST' }));
  }

  /** Open WhatsApp with a reminder asking the buyer to reply YES; a "yes" records the confirmation. */
  async function remind() {
    setBusy('remind');
    try {
      const r = await api<{ text: string; whatsapp_url: string }>(`/visits/${id}/reminder`);
      await send({
        text: r.text,
        url: r.whatsapp_url,
        to: v?.lead.name,
        onSent: async () => {
          qc.invalidateQueries({ queryKey: ['transcript', String(v?.lead_id)] });
        },
      });
    } catch (e) {
      notify('Could not open WhatsApp', errorMessage(e));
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
          subtitle={
            v ? [v.plot?.label, v.status_label, v.pickup ? `pickup ${time(v.pickup.pickup_at)}` : 'comes on own'].filter(Boolean).join(' · ') : undefined
          }
        />
      }
      footer={
        v ? (
          <>
            <Button title="WhatsApp" icon="logo-whatsapp" kind="secondary" flex loading={busy === 'share'} onPress={share} />
            {next ? (
              <Button title={next[0]} flex loading={busy === 'next'} onPress={() => (next[1] ? runNext(next[0], next[1]) : openEditor())} />
            ) : v.can_reschedule ? (
              <Button title="Rebook visit" icon="calendar-outline" flex onPress={() => setMoving('pick')} />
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
          {v.attention?.length ? (
            <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: colors.amberBg }}>
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                {v.attention.map((a) => (
                  <Chip key={a} label={ATTENTION_LABEL[a] ?? a} tone="amber" />
                ))}
              </Row>
              <Txt size={12.5} color={colors.amber}>
                {v.attention.includes('late')
                  ? 'The start time has passed and the buyer has not arrived. Move the visit, or mark that the buyer did not come.'
                  : [
                      v.attention.includes('driver') || v.attention.includes('cab') ? 'Assign the driver and cab before the day.' : '',
                      v.attention.includes('confirm') ? 'Send a reminder and record when the buyer confirms.' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
              </Txt>
              {v.attention.includes('late') ? (
                <Button title="Move visit" kind="secondary" small onPress={() => setMoving('pick')} />
              ) : v.attention.includes('driver') || v.attention.includes('cab') ? (
                <Button title="Assign driver & cab" kind="secondary" small onPress={openEditor} />
              ) : null}
            </View>
          ) : null}

          <Card label="Status">
            <Steps steps={v.steps} />
            {!closed && tooEarly(v) ? (
              <Txt size={12} color={colors.muted}>
                Trip steps open {dayTime(v.starts_from!)}. Buyer coming earlier? Move the visit to now.
              </Txt>
            ) : null}
            {v.can_undo ? (
              <Txt
                size={12.5}
                weight="bold"
                color={colors.blueText}
                onPress={() =>
                  confirm(
                    'Undo the last step?',
                    `The visit goes back to "${v.undo_label}".`,
                    () => act('undo', () => api(`/visits/${id}/undo`, { method: 'POST' })),
                    'Undo',
                    { tone: 'info' },
                  )
                }>
                ↶ Undo: back to {v.undo_label}
              </Txt>
            ) : null}
            {!closed ? (
              <Row gap={18} style={{ flexWrap: 'wrap' }}>
                {v.can_reschedule ? (
                  <Txt size={12.5} weight="bold" color={colors.blueText} onPress={() => setMoving('pick')}>
                    Move visit
                  </Txt>
                ) : null}
                {BEFORE_PICKUP.includes(v.status) ? (
                  <Txt
                    size={12.5}
                    weight="bold"
                    color={colors.red}
                    onPress={() =>
                      tooEarly(v)
                        ? notify(
                            'Not yet',
                            `The visit is ${dayTime(v.pickup?.pickup_at ?? v.scheduled_at)}. If the buyer can't come, move or cancel it instead.`,
                          )
                        : confirm('Buyer did not come?', 'The visit is closed as a no-show and the driver is freed. You can rebook it later.', () =>
                            act('noshow', () => api(`/visits/${id}/no-show`, { method: 'POST' })),
                          )
                    }>
                    Buyer did not come
                  </Txt>
                ) : null}
                <Txt
                  size={12.5}
                  weight="bold"
                  color={colors.red}
                  onPress={() =>
                    confirm(
                      'Cancel this visit?',
                      'The pickup is cancelled too. You can undo or rebook it later. The buyer is not told automatically: tap WhatsApp afterwards.',
                      () => act('cancel', () => api(`/visits/${id}/cancel`, { method: 'POST' })),
                      'Cancel visit',
                    )
                  }>
                  Cancel visit
                </Txt>
              </Row>
            ) : null}
          </Card>

          {v.status === 'scheduled' || v.status === 'driver_assigned' ? (
            <Card label="Buyer confirmation">
              {v.confirmed_at ? (
                <Row gap={8} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Txt weight="bold" color={colors.green}>
                    ✓ Confirmed {dayTime(v.confirmed_at)}
                  </Txt>
                  <Txt
                    size={12.5}
                    weight="bold"
                    color={colors.muted}
                    onPress={() => act('unconfirm', () => api(`/visits/${id}/confirm`, { method: 'DELETE' }))}>
                    Clear
                  </Txt>
                </Row>
              ) : (
                <>
                  <Txt size={12.5} color={colors.muted}>
                    Not confirmed yet. Send a reminder; when the buyer replies YES, record it. Confirm before sending the cab.
                  </Txt>
                  <Row gap={8}>
                    <Button title="Send reminder" icon="logo-whatsapp" kind="secondary" small flex loading={busy === 'remind'} onPress={remind} />
                    <Button
                      title="Buyer confirmed"
                      icon="checkmark"
                      small
                      flex
                      loading={busy === 'confirm'}
                      onPress={() => act('confirm', () => api(`/visits/${id}/confirm`, { method: 'POST' }))}
                    />
                  </Row>
                </>
              )}
              {v.reschedule_count ? (
                <Txt size={12} color={colors.muted}>
                  Moved {v.reschedule_count} {v.reschedule_count === 1 ? 'time' : 'times'}
                </Txt>
              ) : null}
            </Card>
          ) : null}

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
              <Row gap={8} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt size={13} color={colors.muted}>
                  Cab
                </Txt>
                {v.pickup.vehicle ? (
                  <Txt size={13} weight="bold">
                    {v.pickup.vehicle.registration} · {v.pickup.vehicle.model ?? ''}
                  </Txt>
                ) : v.can_edit_pickup ? (
                  <Txt size={13} weight="bold" color={colors.blueText} onPress={openEditor}>
                    Not assigned · Assign ›
                  </Txt>
                ) : (
                  <Txt size={13} weight="bold">
                    Not assigned
                  </Txt>
                )}
              </Row>
              <Divider />
              <Route icon="location-outline" color={colors.blue} top={`PICKUP · ${time(v.pickup.pickup_at)}`} bottom={v.pickup.pickup_location} />
              <Route icon="flag-outline" color={colors.green} top="DROP" bottom={v.pickup.drop_location} />
              {(v.can_edit_pickup ?? BEFORE_PICKUP.includes(v.status)) ? (
                <Row gap={8}>
                  <Button
                    title={v.status === 'en_route' || v.status === 'picked_up' ? 'Change driver or cab' : 'Change pickup'}
                    kind="ghost"
                    small
                    flex
                    onPress={openEditor}
                  />
                  {v.status === 'scheduled' || v.status === 'driver_assigned' ? (
                    <Button
                      title="Remove pickup"
                      kind="danger"
                      small
                      flex
                      loading={busy === 'remove'}
                      onPress={() =>
                        confirm(
                          'Remove the pickup?',
                          'The buyer comes on their own; the driver is freed.',
                          () => act('remove', () => api(`/visits/${id}/pickup`, { method: 'DELETE' })),
                          'Remove',
                        )
                      }
                    />
                  ) : null}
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

      {sheet}
      {v ? <RescheduleSheet visible={!!moving} visitId={v.id} startNow={moving === 'now'} onClose={() => setMoving('')} onDone={moved} /> : null}

      {/* The driver list shows inside this sheet: iPhone cannot open a second sheet on top of it. */}
      <Sheet
        visible={editing}
        onClose={() => {
          setEditing(false);
          setFleetOpen(false);
        }}
        title={fleetOpen ? 'Driver & cab' : v?.pickup ? 'Change pickup' : 'Add a pickup'}
        subtitle={
          fleetOpen
            ? fleetSubtitle(v?.pickup?.pickup_at ?? v?.scheduled_at ?? null)
            : 'The builder’s own cab picks the buyer up. After assigning a driver, tap WhatsApp to tell the buyer.'
        }>
        {fleetOpen ? (
          <FleetChooser
            at={v?.pickup?.pickup_at ?? v?.scheduled_at ?? null}
            value={fleet}
            onBack={() => setFleetOpen(false)}
            onDone={(c) => {
              setFleet(c);
              setFleetOpen(false);
            }}
          />
        ) : (
          <>
            <Field label="Pickup location" value={place} onChangeText={setPlace} icon="location-outline" placeholder="Area, landmark or shared location" />
            <Field label="Drop" value={drop} onChangeText={setDrop} icon="flag-outline" placeholder="Venture sales gallery (default)" />
            <PickerRow
              icon="car-outline"
              title={fleet.driver ? `Driver · ${fleet.driver.name}` : 'Pick driver & cab'}
              subtitle={fleet.vehicle ? fleet.vehicle.registration : undefined}
              onPress={() => setFleetOpen(true)}
            />
            <Button title="Save pickup" loading={busy === 'pickup'} onPress={savePickup} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
