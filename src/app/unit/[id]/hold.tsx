/** Token Hold: hold a unit for a buyer and send the payment link. POST /plots/{id}/holds */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { LeadPicker } from '@/components/LeadPicker';
import { Button, Card, ErrorBox, Field, Header, KV, Loading, PickerRow, Screen, Segmented, Toggle, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Hold, Lead, LeadIntel, Unit } from '@/lib/types';

/** Smallest token amount (INR) a rep may hold a unit for. */
const MIN_TOKEN = 50000;

export default function TokenHold() {
  const { id, leadId } = useLocalSearchParams<{ id: string; leadId?: string }>();
  const qc = useQueryClient();
  const unit = useQuery({ queryKey: ['plot', id], queryFn: () => api<{ plot: Unit; payment: { token_hold_hours: number } }>(`/plots/${id}`) });
  const preset = useQuery({ queryKey: ['lead', leadId], queryFn: () => api<LeadIntel>(`/leads/${leadId}`), enabled: !!leadId });
  const [lead, setLead] = useState<Pick<Lead, 'id' | 'name' | 'phone_masked'> | null>(null);
  const [amount, setAmount] = useState('50000');
  const [mode, setMode] = useState<'gateway_link' | 'upi_qr'>('gateway_link');
  const [loanLink, setLoanLink] = useState(true);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (preset.data && !lead) setLead(preset.data.lead); // start with the lead we came from

  async function hold() {
    if (!lead) {
      notify('Pick the buyer', 'Choose who the unit is held for.');
      return;
    }
    const value = Number(amount.replace(/\D/g, ''));
    if (!value) {
      notify('Enter a token amount', `The token must be at least ${inr(MIN_TOKEN)}.`);
      return;
    }
    if (value < MIN_TOKEN) {
      notify('Token amount too low', `The token must be at least ${inr(MIN_TOKEN)}.`);
      return;
    }
    setBusy(true);
    try {
      const h = await api<Hold>(`/plots/${id}/holds`, {
        method: 'POST',
        body: { lead_id: lead.id, amount: value, payment_mode: mode, include_loan_link: loanLink },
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
      footer={<Button title="Confirm hold & send link" icon="lock-closed" flex loading={busy} disabled={!u} onPress={hold} />}>
      {unit.isLoading ? <Loading /> : null}
      {unit.error ? <ErrorBox error={unit.error} onRetry={unit.refetch} /> : null}
      <Card label="Buyer">
        <PickerRow icon="person-outline" title={lead ? lead.name : 'Pick the buyer'} subtitle={lead?.phone_masked} onPress={() => setPicking(true)} />
      </Card>
      <Card label="Token">
        <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="number-pad" hint={`Minimum ${inr(MIN_TOKEN)}. 100% refundable if the deal doesn't go ahead.`} />
        <Segmented
          options={[
            { value: 'gateway_link', label: 'Payment link' },
            { value: 'upi_qr', label: 'UPI QR' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Toggle label="Include loan link" subtitle="Also send the pre-approved bank loan link." value={loanLink} onChange={setLoanLink} />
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
