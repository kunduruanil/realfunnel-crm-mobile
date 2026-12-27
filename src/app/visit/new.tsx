/**
 * Book a site visit, with a pickup in the builder's own cab or with the buyer coming on their own.
 * POST /visits { lead_id, scheduled_at, plot_id, note, pickup: { pickup_location, pickup_at, drop_location, driver_id, vehicle_id } }
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { FleetPicker, type FleetChoice } from '@/components/FleetPicker';
import { parsePropertyType, unitKindOf } from '@/components/LeadForm';
import { LeadPicker } from '@/components/LeadPicker';
import { UnitPicker } from '@/components/UnitPicker';
import { Button, Card, ChoiceChips, Field, Header, PickerRow, Screen, Segmented, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { unitIcon } from '@/lib/units';
import { inr, time } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Lead, LeadIntel, Unit, Visit } from '@/lib/types';

const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '15:00', '16:00', '17:00'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** A slot must start at least this many minutes from now, so the buyer has time to get there. */
const LEAD_MINUTES = 30;
const BEFORE = [30, 45, 60, 90];

/** "2026-12-6" + "11:00" -> local Date. */
function at(date: string, slot: string) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = slot.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

function nextDays(n: number) {
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    out.push({ value, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAY_NAMES[d.getDay()]} ${d.getDate()}` });
  }
  return out;
}

const timeLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export default function BookVisit() {
  const { leadId } = useLocalSearchParams<{ leadId?: string }>();
  const qc = useQueryClient();
  const preset = useQuery({ queryKey: ['lead', leadId], queryFn: () => api<LeadIntel>(`/leads/${leadId}`), enabled: !!leadId });

  const days = useMemo(() => nextDays(7), []);
  const [lead, setLead] = useState<Pick<Lead, 'id' | 'name' | 'phone_masked' | 'property_type' | 'dnd'> & { venture_id?: number } | null>(null);
  const [unit, setUnit] = useState<Pick<Unit, 'id' | 'label' | 'price' | 'kind'> | null>(null);
  const [date, setDate] = useState(days[1].value);
  const [slot, setSlot] = useState('11:00');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'pickup' | 'self'>('pickup');
  const [place, setPlace] = useState('');
  const [before, setBefore] = useState(30);
  const [drop, setDrop] = useState('');
  const [fleet, setFleet] = useState<FleetChoice>({ driver: null, vehicle: null });
  const [picker, setPicker] = useState<'' | 'lead' | 'unit' | 'fleet'>('');
  const [busy, setBusy] = useState(false);
  // "Now", refreshed every minute, so slots that pass while the screen is open get greyed out.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Start with the lead we came from, and its target unit.
  const [presetDone, setPresetDone] = useState(false);
  if (preset.data && !presetDone) {
    setPresetDone(true);
    setLead(preset.data.lead);
    setUnit(preset.data.target_plot);
  }

  // Past times can't be booked (the API refuses them too). Grey them out and fall back to the next open choice.
  const open = (d: string, t: string) => at(d, t).getTime() >= now + LEAD_MINUTES * 60000;
  const dayOptions = days.map((d) => ({ ...d, disabled: !TIMES.some((t) => open(d.value, t)) }));
  const day = dayOptions.find((d) => d.value === date && !d.disabled)?.value ?? dayOptions.find((d) => !d.disabled)!.value;
  const timeOptions = TIMES.map((t) => ({ value: t, label: timeLabel(t), disabled: !open(day, t) }));
  const time_ = timeOptions.find((t) => t.value === slot && !t.disabled)?.value ?? timeOptions.find((t) => !t.disabled)!.value;
  const scheduled = at(day, time_);
  // A pickup can't be in the past either: offer only lead times that leave at least 10 minutes.
  const beforeOptions = BEFORE.map((m) => ({ value: m, label: `${m} min before`, disabled: scheduled.getTime() - m * 60000 < now + 10 * 60000 }));
  const before_ = beforeOptions.find((b) => b.value === before && !b.disabled)?.value ?? beforeOptions.find((b) => !b.disabled)?.value ?? 30;
  const pickupAt = new Date(scheduled.getTime() - before_ * 60000);
  const moved = date !== day || slot !== time_;
  const unitKind = unit?.kind ?? unitKindOf(parsePropertyType(lead?.property_type).kind);

  async function book() {
    if (!lead) return notify('Pick the buyer', 'Choose who is visiting.');
    if (mode === 'pickup' && place.trim().length < 2) return notify('Pickup location needed', 'Paste the location the buyer shared on WhatsApp.');
    setBusy(true);
    try {
      const v = await api<Visit>('/visits', {
        method: 'POST',
        body: {
          lead_id: lead.id,
          scheduled_at: scheduled.toISOString(),
          plot_id: unit?.id ?? null,
          note: note.trim() || null,
          pickup:
            mode === 'pickup'
              ? {
                  pickup_location: place.trim(),
                  pickup_at: pickupAt.toISOString(),
                  drop_location: drop.trim() || null,
                  driver_id: fleet.driver?.id ?? null,
                  vehicle_id: fleet.vehicle?.id ?? null,
                }
              : null,
        },
      });
      for (const k of [['visits'], ['home'], ['inbox'], ['lead', String(lead.id)]]) qc.invalidateQueries({ queryKey: k });
      router.replace({ pathname: '/visit/[id]', params: { id: v.id } });
    } catch (e) {
      notify('Could not book the visit', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<Header eyebrow="NEW SITE VISIT" title="Book a visit" subtitle={lead ? lead.name : 'Pick the buyer'} />}
      footer={<Button title={mode === 'pickup' && fleet.driver ? 'Book visit & assign driver' : 'Book visit'} flex loading={busy} onPress={book} />}>
      <Card label="Buyer">
        <PickerRow icon="person-outline" title={lead?.name ?? 'Pick the buyer'} subtitle={lead ? `${lead.phone_masked}${lead.dnd ? ' · DND' : ''}` : undefined} onPress={() => setPicker('lead')} />
      </Card>
      <Card label="When">
        <ChoiceChips options={dayOptions} value={day} onChange={setDate} />
        <ChoiceChips options={timeOptions} value={time_} onChange={setSlot} />
        <Txt size={11.5} color={moved ? colors.amber : colors.muted}>
          {moved ? `That time has passed, so we picked the next open slot: ${day === days[0].value ? 'today' : days.find((d) => d.value === day)?.label} at ${timeLabel(time_)}.` : `Booking for ${scheduled.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeLabel(time_)}. Slots less than ${LEAD_MINUTES} min away are closed.`}
        </Txt>
      </Card>
      <Card label="Unit & note">
        <PickerRow
          icon={unitIcon(unitKind)}
          title={unit ? unit.label : 'No unit (general tour)'}
          subtitle={unit ? inr(unit.price) : 'Defaults to the lead’s target unit'}
          onPress={() => setPicker('unit')}
        />
        <Field label="Note" value={note} onChangeText={setNote} placeholder="e.g. Wants east-facing, bring loan papers" />
      </Card>
      <Card label="How the buyer comes">
        <Segmented
          options={[
            { value: 'pickup', label: 'Builder’s cab pickup' },
            { value: 'self', label: 'Comes on own' },
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === 'pickup' ? (
          <>
            <Field label="Pickup location" value={place} onChangeText={setPlace} icon="location-outline" placeholder="Area, landmark or shared location" hint="Paste the location the buyer shared on WhatsApp." />
            <Txt size={12} weight="bold">
              Pickup time · {time(pickupAt.toISOString())}
            </Txt>
            <ChoiceChips options={beforeOptions} value={before_} onChange={setBefore} />
            <Field label="Drop" value={drop} onChangeText={setDrop} icon="flag-outline" placeholder="Venture sales gallery (default)" />
            <PickerRow
              icon="car-outline"
              title={fleet.driver ? `Driver · ${fleet.driver.name}` : 'Driver & cab: assign now or later'}
              subtitle={fleet.vehicle ? `${fleet.vehicle.registration} · ${fleet.vehicle.model ?? 'Cab'}` : 'From your builder’s fleet'}
              onPress={() => setPicker('fleet')}
            />
          </>
        ) : null}
      </Card>
      <Card tone="green">
        <Txt size={12.5} color={colors.green}>
          Nothing is sent to the buyer automatically. After booking, open the visit and tap WhatsApp to share each step. DND or no-consent leads can’t be messaged; a pickup needs a lead you can message.
        </Txt>
      </Card>

      <LeadPicker
        visible={picker === 'lead'}
        onClose={() => setPicker('')}
        onPick={(l) => {
          setLead(l);
          setUnit(null);
          setPicker('');
        }}
      />
      <UnitPicker
        visible={picker === 'unit'}
        kind={unitKind}
        ventureId={lead?.venture_id}
        selectedId={unit?.id ?? null}
        onClose={() => setPicker('')}
        onPick={(u) => {
          setUnit(u);
          setPicker('');
        }}
      />
      <FleetPicker
        visible={picker === 'fleet'}
        at={pickupAt.toISOString()}
        value={fleet}
        onClose={() => setPicker('')}
        onDone={(c) => {
          setFleet(c);
          setPicker('');
        }}
      />
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
