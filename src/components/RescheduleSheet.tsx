/**
 * Move a visit to a new time chosen with the buyer, or rebook a cancelled or no-show visit.
 * PUT /visits/{id}/schedule. The pickup keeps its gap before the visit; a driver or cab busy at the new time is
 * released by the server and the rep is told to pick another.
 */
import { useEffect, useMemo, useState } from 'react';

import { Button, ChoiceChips, Field, Label, Sheet, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import type { Visit } from '@/lib/types';

const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '15:00', '16:00', '17:00'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const REASONS = ['Buyer asked for another time', 'Buyer coming now', 'Cab not available', 'Other'];
const NOW = 'now';

function nextDays(n: number) {
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push({
      value: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAY_NAMES[d.getDay()]} ${d.getDate()}`,
    });
  }
  return out;
}

function at(date: string, slot: string) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = slot.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

const timeLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

interface Props {
  visible: boolean;
  visitId: number;
  /** Start on "Now" (the buyer is coming now). */
  startNow?: boolean;
  onClose: () => void;
  onDone: (v: Visit) => void;
}

export function RescheduleSheet({ visible, visitId, startNow, onClose, onDone }: Props) {
  const days = useMemo(() => nextDays(14), []);
  const [date, setDate] = useState(days[1].value);
  const [slot, setSlot] = useState('11:00');
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  // "Now", refreshed every minute, so slots that pass while the sheet is open get greyed out.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  // Each time the sheet opens, start from "now" when asked, else tomorrow.
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDate(startNow ? NOW : days[1].value);
      setReason(startNow ? 'Buyer coming now' : '');
      setOther('');
    }
  }

  const isNow = date === NOW;
  const timeOptions = TIMES.map((t) => ({ value: t, label: timeLabel(t), disabled: isNow || at(date, t).getTime() < now + 15 * 60000 }));
  const time_ = timeOptions.find((t) => t.value === slot && !t.disabled)?.value ?? timeOptions.find((t) => !t.disabled)?.value;
  const when = isNow ? new Date(now) : time_ ? at(date, time_) : null;

  async function save() {
    const target = isNow ? new Date() : when;
    if (!target) return notify('Pick a time', 'All slots on that day have passed. Pick another day.');
    setBusy(true);
    try {
      const why = reason === 'Other' ? other.trim() : reason;
      const v = await api<Visit>(`/visits/${visitId}/schedule`, { method: 'PUT', body: { scheduled_at: target.toISOString(), reason: why || null } });
      onDone(v);
    } catch (e) {
      notify('Could not move the visit', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Move visit"
      subtitle="Pick the time the buyer prefers. The pickup moves with it; the buyer confirms again.">
      <Label>Day</Label>
      <ChoiceChips options={[{ value: NOW, label: 'Now' }, ...days]} value={date} onChange={setDate} />
      {!isNow ? (
        <>
          <Label>Time</Label>
          <ChoiceChips options={timeOptions} value={time_ ?? ''} onChange={setSlot} />
        </>
      ) : (
        <Txt size={12.5} color={colors.muted}>
          The buyer is coming now: the visit starts now and you can record the trip and check-in.
        </Txt>
      )}
      <Label>Reason (optional)</Label>
      <ChoiceChips options={REASONS.map((r) => ({ value: r, label: r }))} value={reason} onChange={(r) => setReason(r === reason ? '' : r)} />
      {reason === 'Other' ? <Field label="Reason" value={other} onChangeText={setOther} placeholder="e.g. Family function on Saturday" /> : null}
      <Button
        title={
          when
            ? `Move to ${isNow ? 'now' : `${when.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeLabel(time_!)}`}`
            : 'Move visit'
        }
        loading={busy}
        onPress={save}
      />
    </Sheet>
  );
}
