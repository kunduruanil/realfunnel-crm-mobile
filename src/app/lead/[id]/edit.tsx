/**
 * Edit lead: switch between Plot, Apartment and Villa (BHK), target unit, budget, stage, contact details and DND.
 * PATCH /leads/{id}. Switching type clears a target unit of the other kind (the API does this too).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PropertyTypePicker, parsePropertyType, propertyTypeText, unitKindOf, type Kind } from '@/components/LeadForm';
import { UnitPicker } from '@/components/UnitPicker';
import { Button, Card, ChoiceChips, ErrorBox, Field, Header, Loading, PickerRow, Row, Screen, Toggle, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { aUnit, unitIcon } from '@/lib/units';
import { STAGE_LABELS, inr, parseAmount } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { LeadIntel, Unit } from '@/lib/types';
import { altPhoneProblem, altPhoneValue, emailProblem } from '@/lib/validate';

export default function EditLead() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });

  const [loadedFrom, setLoadedFrom] = useState<LeadIntel | null>(null);
  const loaded = !!loadedFrom;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailSeen, setEmailSeen] = useState(false);
  const [altPhone, setAltPhone] = useState('');
  const [altSeen, setAltSeen] = useState(false);
  const [kind, setKind] = useState<Kind>('Plot');
  const [bhk, setBhk] = useState('');
  const [unit, setUnit] = useState<Pick<Unit, 'id' | 'label' | 'price' | 'kind'> | null>(null);
  const [bMin, setBMin] = useState('');
  const [bMax, setBMax] = useState('');
  const [stage, setStage] = useState('new');
  const [dnd, setDnd] = useState(false);
  const [consent, setConsent] = useState<'' | 'given' | 'withdrawn'>('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const original = q.data?.lead.property_type ?? null;

  // Fill the form once, when the lead first loads.
  if (q.data && !loadedFrom) {
    const d = q.data;
    const l = d.lead;
    const pt = parsePropertyType(l.property_type);
    setName(l.name);
    setEmail(l.email ?? '');
    setAltPhone(l.alt_phone ?? '');
    setKind(pt.kind);
    setBhk(pt.bhk);
    setUnit(d.target_plot);
    setBMin(l.budget_min ? inr(l.budget_min).replace('₹', '') : '');
    setBMax(l.budget_max ? inr(l.budget_max).replace('₹', '') : '');
    setStage(l.stage);
    setDnd(l.dnd);
    setLoadedFrom(d);
  }

  const unitKind = unitKindOf(kind);

  function changeKind(k: Kind) {
    setKind(k);
    if (unit && unit.kind !== unitKindOf(k)) setUnit(null); // the old unit no longer fits
  }

  async function save() {
    const altProblem = altPhoneProblem(altPhone, q.data?.lead.phone);
    if (altProblem) {
      setAltSeen(true);
      notify('Check the alternate phone', altProblem, { tone: 'warning' });
      return;
    }
    if (emailProblem(email)) {
      setEmailSeen(true);
      notify('Check the email', emailProblem(email)!, { tone: 'warning' });
      return;
    }
    const min = parseAmount(bMin);
    const max = parseAmount(bMax);
    if ((bMin && min === null) || (bMax && max === null)) {
      notify('Budget not understood', 'Write it like 90 L, 1.2 Cr or 6500000.');
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim() || null,
        alt_phone: altPhoneValue(altPhone),
        property_type: propertyTypeText(kind, bhk),
        target_plot_id: unit?.id ?? null,
        budget_min: min,
        budget_max: max,
        stage,
        dnd,
      };
      if (consent) body.consent = consent === 'given';
      await api(`/leads/${id}`, { method: 'PATCH', body });
      qc.invalidateQueries({ queryKey: ['lead', id] });
      qc.invalidateQueries({ queryKey: ['inbox'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      router.back();
    } catch (e) {
      notify('Could not save', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const changedType = loaded && original !== null && propertyTypeText(kind, bhk) !== original;

  return (
    <Screen
      header={<Header eyebrow="EDIT LEAD" title={q.data?.lead.name ?? 'Edit lead'} subtitle={q.data ? `${q.data.lead.source} · ${q.data.lead.phone_masked}` : undefined} />}
      footer={
        <>
          <Button title="Cancel" kind="secondary" flex onPress={() => router.back()} />
          <Button title="Save changes" flex loading={busy} onPress={save} disabled={!loaded} />
        </>
      }>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {loaded ? (
        <>
          <Card label="Property">
            <PropertyTypePicker kind={kind} bhk={bhk} onKind={changeKind} onBhk={setBhk} />
            {changedType ? (
              <Card tone="amber">
                <Txt size={12} color={colors.amber}>
                  Was “{original}”. Pick a target unit of the new type.
                </Txt>
              </Card>
            ) : null}
            <PickerRow
              icon={unitIcon(unitKind)}
              title={unit ? unit.label : 'Target unit: not set'}
              subtitle={unit ? inr(unit.price) : `Pick ${aUnit(unitKind)}`}
              onPress={() => setPicking(true)}
            />
            <Row gap={10}>
              <Field label="Budget from" value={bMin} onChangeText={setBMin} placeholder="₹ 60 L" style={{ flex: 1 }} />
              <Field label="Budget to" value={bMax} onChangeText={setBMax} placeholder="₹ 80 L" style={{ flex: 1 }} />
            </Row>
          </Card>
          <Card label="Stage">
            <ChoiceChips options={Object.entries(STAGE_LABELS).map(([value, label]) => ({ value, label }))} value={stage} onChange={setStage} />
          </Card>
          <Card label="Contact">
            <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
            <Field
              label="Alternate phone"
              value={altPhone}
              onChangeText={setAltPhone}
              onBlur={() => setAltSeen(true)}
              error={altSeen ? altPhoneProblem(altPhone, q.data?.lead.phone) : null}
              icon="call-outline"
              keyboardType="phone-pad"
              placeholder="Optional: spouse, office or landline"
            />
            <Field label="Email" value={email} onChangeText={setEmail} onBlur={() => setEmailSeen(true)} error={emailSeen ? emailProblem(email) : null} icon="mail-outline" keyboardType="email-address" autoCapitalize="none" />
            <Toggle label="Do not disturb" subtitle="No calls or WhatsApp; visits can’t have a pickup." value={dnd} onChange={setDnd} />
            <Txt size={12} weight="bold">
              Consent to contact
            </Txt>
            <ChoiceChips
              options={[
                { value: '', label: 'Leave as is' },
                { value: 'given', label: 'Given' },
                { value: 'withdrawn', label: 'Withdrawn' },
              ]}
              value={consent}
              onChange={setConsent}
            />
          </Card>
          {unitKind ? (
            <UnitPicker
              visible={picking}
              kind={unitKind}
              ventureId={q.data?.lead.venture_id}
              selectedId={unit?.id ?? null}
              onClose={() => setPicking(false)}
              onPick={(u) => {
                setUnit(u);
                setPicking(false);
              }}
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
