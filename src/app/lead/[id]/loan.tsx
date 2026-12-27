/**
 * Loan & CIBIL check for a plot, an apartment or a villa, then a Razorpay payment link to the buyer.
 * POST /leads/{id}/loan-checks, GET /loan/banks, POST /loan-checks/{id}/send-link (creates it), /link-sent (rep sent it)
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { useSend } from '@/components/SendSheet';
import { UnitPicker } from '@/components/UnitPicker';
import { Button, Card, ChoiceChips, Chip, ErrorBox, Field, Header, KV, Loading, PickerRow, Radio, Screen, Segmented, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { inr, parseAmount, rupees } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Bank, LeadIntel, LoanCheck, Unit } from '@/lib/types';
import { aUnit, isHomeLoan, kindFromText, kindLabel, unitIcon, type UnitKind } from '@/lib/units';
import { useVenture } from '@/lib/useVenture';

export default function LoanCheckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const intel = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });
  const banks = useQuery({ queryKey: ['banks'], queryFn: () => api<Bank[]>('/loan/banks') });

  const [type, setType] = useState<UnitKind>('plot');
  const [unit, setUnit] = useState<Pick<Unit, 'id' | 'label' | 'price' | 'kind'> | null>(null);
  const [price, setPrice] = useState('');
  const [bank, setBank] = useState('HDFC Bank');
  const [tenure, setTenure] = useState(20);
  const [picking, setPicking] = useState(false);
  const [result, setResult] = useState<LoanCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const { send, sheet } = useSend();
  const [init, setInit] = useState(false);
  // The lead's venture decides the property type (older servers do not send it: then the rep picks).
  const { venture, settled } = useVenture(intel.data?.lead.venture_id);
  const ventureKind = venture?.property_type;

  // Start from the lead's target unit, else what the venture sells, else the lead's own words.
  if (intel.data && !init && settled) {
    const d = intel.data;
    if (d.target_plot) {
      setType(d.target_plot.kind);
      setUnit(d.target_plot);
    } else setType(ventureKind ?? kindFromText(d.lead.property_type));
    setInit(true);
  }

  const tenures = isHomeLoan(type) ? [10, 15, 20, 25, 30] : [10, 15, 20];

  function changeType(t: UnitKind) {
    setType(t);
    if (unit && unit.kind !== t) setUnit(null);
    if (t === 'plot' && tenure > 20) setTenure(20);
    setResult(null);
  }

  async function run() {
    const body: Record<string, unknown> = { property_type: type, bank, tenure_years: tenure };
    if (unit) body.plot_id = unit.id;
    else if (isHomeLoan(type)) {
      const p = parseAmount(price);
      if (!p) {
        notify('Price needed', `Pick ${aUnit(type)} from the inventory or type the agreed price, e.g. ${type === 'villa' ? '1.7 Cr' : '92 L'}.`);
        return;
      }
      body.price = p;
    } else {
      notify('Pick a plot', 'Choose the plot to finance.');
      return;
    }
    setBusy(true);
    try {
      setResult(await api<LoanCheck>(`/leads/${id}/loan-checks`, { method: 'POST', body }));
      qc.invalidateQueries({ queryKey: ['lead', id] });
    } catch (e) {
      notify('Loan check failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendLink() {
    if (!result) return;
    setSending(true);
    try {
      const r = await api<{ payment_link_url: string; text: string; whatsapp_url: string }>(`/loan-checks/${result.id}/send-link`, { method: 'POST' });
      setResult({ ...result, payment_link_url: r.payment_link_url, payment_issue: null });
      await send({
        text: r.text,
        url: r.whatsapp_url,
        to: l?.name,
        onSent: async () => {
          await api(`/loan-checks/${result.id}/link-sent`, { method: 'POST' });
          qc.invalidateQueries({ queryKey: ['transcript', id] });
        },
      });
    } catch (e) {
      notify('Could not send the link', errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const l = intel.data?.lead;

  return (
    <Screen
      header={<Header title="Loan & CIBIL check" subtitle={l ? `${l.name}${unit ? ` · ${unit.label} · ${inr(unit.price)}` : ''}` : undefined} />}
      footer={<Button title={result ? 'Check again' : 'Run loan check'} icon="calculator-outline" flex loading={busy} onPress={run} />}>
      {intel.isLoading ? <Loading /> : null}
      {intel.error ? <ErrorBox error={intel.error} onRetry={intel.refetch} /> : null}
      {l ? (
        <>
          {ventureKind ? (
            <Txt size={12.5} color={colors.muted}>
              {venture?.name} sells {kindLabel(ventureKind).toLowerCase()}: units and loan terms follow it.
            </Txt>
          ) : (
            <Segmented
              options={[
                { value: 'plot', label: 'Plot' },
                { value: 'apartment', label: 'Apartment' },
                { value: 'villa', label: 'Villa' },
              ]}
              value={type}
              onChange={changeType}
            />
          )}
          <Card label="Property">
            <PickerRow
              icon={unitIcon(type)}
              title={unit ? unit.label : `Pick ${aUnit(type)}${isHomeLoan(type) ? ' (optional)' : ''}`}
              subtitle={unit ? `Price ${inr(unit.price)} from the inventory` : undefined}
              onPress={() => setPicking(true)}
            />
            {isHomeLoan(type) && !unit ? (
              <Field
                label={`Agreed ${type} price`}
                value={price}
                onChangeText={setPrice}
                placeholder={type === 'villa' ? '₹ 1.7 Cr' : '₹ 92 L'}
                hint={`For ${aUnit(type)} that is not in the inventory.`}
              />
            ) : null}
          </Card>
          <Card label="CIBIL score">
            <Txt size={28} weight="display">
              {l.cibil_score ?? '—'}
            </Txt>
            <Txt size={12} color={colors.muted}>
              {l.cibil_score ? 'Score on file for this buyer.' : 'Not checked yet; the loan check still works.'}
            </Txt>
          </Card>
          <Card label="Pre-approved banks">
            {banks.data?.map((b) => (
              <Pressable key={b.code} onPress={() => setBank(b.name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
                <Radio on={bank === b.name} />
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">{b.name}</Txt>
                  <Txt size={12} color={colors.muted}>
                    Rates from {b.starting_rate}%{b.apf_linked ? ' · APF project linked' : ''}
                  </Txt>
                </View>
                <Chip label="Pre-approved" tone="green" />
              </Pressable>
            ))}
          </Card>
          <Card label="Tenure">
            <ChoiceChips options={tenures.map((t) => ({ value: t, label: `${t} yrs` }))} value={tenure} onChange={setTenure} />
          </Card>
          {result ? (
            <Card tone="blue" label="Result">
              <Txt size={30} weight="display">
                {rupees(result.emi)}
                <Txt size={13} color={colors.muted}>
                  {' '}
                  per month
                </Txt>
              </Txt>
              <KV k="Property price" v={rupees(result.property_price)} />
              <KV k={`Loan (${result.ltv_percent}% LTV)`} v={rupees(result.loan_amount)} />
              <KV k="Down payment" v={rupees(result.down_payment)} />
              <KV k="Bank · rate" v={`${result.bank} · ${result.rate}%`} />
              <KV k="Tenure" v={`${result.tenure_years} years`} />
              <Button title={result.payment_link_url ? 'Send the link again on WhatsApp' : 'Send loan fee link on WhatsApp'} icon="logo-whatsapp" kind="secondary" small loading={sending} onPress={sendLink} />
              {result.payment_issue && !result.payment_link_url ? (
                <Txt size={12} color={colors.amber}>
                  {result.payment_issue}
                </Txt>
              ) : null}
              {result.payment_link_url ? (
                <Txt size={12.5} weight="bold" color={colors.blueText} onPress={() => Linking.openURL(result.payment_link_url!)}>
                  Open the payment link
                </Txt>
              ) : null}
            </Card>
          ) : null}
          {sheet}
          <UnitPicker
            visible={picking}
            kind={type}
            ventureId={l.venture_id}
            selectedId={unit?.id ?? null}
            onClose={() => setPicking(false)}
            onPick={(u) => {
              setUnit(u);
              if (u && u.kind !== type) changeType(u.kind);
              setPicking(false);
              setResult(null);
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
