/** Token Hold: hold a unit for a buyer. POST /plots/{id}/holds. The next screen sends the payment link on WhatsApp. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { LeadPicker } from '@/components/LeadPicker';
import { Button, Card, ChoiceChips, ErrorBox, Field, Header, KV, Loading, PickerRow, Screen, Segmented, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { inr, parseAmount } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Hold, Lead, LeadIntel, Unit } from '@/lib/types';

/** Smallest token (INR) if the server does not say; the API sends `payment.token_min_amount` and enforces it too. */
const DEFAULT_MIN_TOKEN = 50000;
const QUICK = [50000, 100000, 200000];

/** Short rupee label for the quick-pick chips: 50000 -> "₹50K", 100000 -> "₹1 L". */
const short = (n: number) => (n >= 100000 ? `₹${n / 100000} L` : `₹${n / 1000}K`);

export default function TokenHold() {
  const { id, leadId } = useLocalSearchParams<{ id: string; leadId?: string }>();
  const qc = useQueryClient();
  const unit = useQuery({
    queryKey: ['plot', id],
    queryFn: () => api<{ plot: Unit; payment: { token_hold_hours: number; token_min_amount?: number } }>(`/plots/${id}`),
  });
  const preset = useQuery({ queryKey: ['lead', leadId], queryFn: () => api<LeadIntel>(`/leads/${leadId}`), enabled: !!leadId });
  const [lead, setLead] = useState<Pick<Lead, 'id' | 'name' | 'phone_masked'> | null>(null);
  const [typed, setAmount] = useState<string | null>(null);
  const [mode, setMode] = useState<'gateway_link' | 'upi_qr'>('gateway_link');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  if (preset.data && !lead) setLead(preset.data.lead); // start with the lead we came from

  const min = unit.data?.payment.token_min_amount ?? DEFAULT_MIN_TOKEN;
  const price = unit.data?.plot.price ?? Infinity;
  const amount = typed ?? String(min); // starts at the builder's minimum token
  const value = parseAmount(amount); // understands "50000", "50k", "1 L", "₹1,00,000"
  const problem =
    value === null
      ? amount.trim()
        ? 'Type the amount in numbers, e.g. 50000 or 1 L.'
        : `Enter the token amount (minimum ${inr(min)}).`
      : value < min
        ? `Minimum token is ${inr(min)}.`
        : value > price
          ? `Token can't be more than the unit price (${inr(price)}).`
          : null;

  async function hold() {
    if (!lead) {
      notify('Pick the buyer', 'Choose who the unit is held for.');
      return;
    }
    if (problem || value === null) {
      setTouched(true);
      const low = value !== null && value < min;
      notify(low ? 'Token amount too low' : value !== null && value > price ? 'Token amount too high' : 'Enter a token amount', `${problem} The token is 100% refundable if the deal doesn't go ahead.`, {
        tone: 'warning',
        actions: [
          { label: 'Edit amount', kind: 'secondary' },
          { label: `Use ${inr(min)}`, kind: 'primary', onPress: () => setAmount(String(min)) },
        ],
      });
      return;
    }
    setBusy(true);
    try {
      const h = await api<Hold>(`/plots/${id}/holds`, {
        method: 'POST',
        body: { lead_id: lead.id, amount: value, payment_mode: mode, include_loan_link: false },
      });
      for (const k of [['plots'], ['plot', id], ['home'], ['lead', String(lead.id)]]) qc.invalidateQueries({ queryKey: k });
      router.replace({ pathname: '/hold/[id]', params: { id: h.id } });
    } catch (e) {
      notify('Could not hold the unit', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const u = unit.data?.plot;
  return (
    <Screen
      header={<Header eyebrow="TOKEN HOLD" title={u ? `Hold ${u.label}` : 'Token hold'} subtitle={u ? `${u.area_label} · ${inr(u.price)}` : undefined} />}
      footer={<Button title="Confirm hold" icon="lock-closed" flex loading={busy} disabled={!u} onPress={hold} />}>
      {unit.isLoading ? <Loading /> : null}
      {unit.error ? <ErrorBox error={unit.error} onRetry={unit.refetch} /> : null}
      <Card label="Buyer">
        <PickerRow icon="person-outline" title={lead ? lead.name : 'Pick the buyer'} subtitle={lead?.phone_masked} onPress={() => setPicking(true)} />
      </Card>
      <Card label="Token">
        <Field
          label="Amount (₹)"
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            setTouched(true);
          }}
          onBlur={() => setTouched(true)}
          keyboardType="number-pad"
          icon="cash-outline"
          right={value !== null && !problem && amount.replace(/\D/g, '') !== String(value) ? <Txt size={12} weight="bold" color={colors.muted}>{inr(value)}</Txt> : null}
          error={touched ? problem : null}
          hint={`Minimum ${inr(min)} · 100% refundable if the deal doesn't go ahead.`}
        />
        <ChoiceChips
          options={[...new Set([min, ...QUICK])].filter((q) => q >= min && q <= price).map((q) => ({ value: String(q), label: short(q) }))}
          value={value !== null ? String(value) : null}
          onChange={(v) => {
            setAmount(v);
            setTouched(true);
          }}
        />
        <Segmented
          options={[
            { value: 'gateway_link', label: 'Online payment' },
            { value: 'upi_qr', label: 'UPI QR' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Txt size={12} color={colors.muted}>
          {mode === 'gateway_link'
            ? 'After you confirm, send the buyer the payment link on WhatsApp from the next screen.'
            : 'Share your UPI QR with the buyer, then mark the token paid on the next screen.'}
        </Txt>
      </Card>
      {unit.data ? (
        <Card tone="blue">
          <KV k="Held for" v={`${unit.data.payment.token_hold_hours} hours`} />
          <Txt size={12} color={colors.blueText}>
            No double booking: once held, nobody else can hold this unit until it expires or is released.
          </Txt>
        </Card>
      ) : null}
      <LeadPicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(l) => {
          setLead(l);
          setPicking(false);
        }}
      />
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
