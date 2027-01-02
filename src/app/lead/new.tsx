/** Add lead: walk-in, referral or a call from the site board. POST /leads */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PropertyTypePicker, propertyTypeText, type Kind } from '@/components/LeadForm';
import { Button, Card, ChoiceChips, Field, Header, Row, Screen, Toggle, Txt, notify } from '@/components/ui';
import { ApiError, api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SOURCES, STAGE_LABELS, inr, parseAmount } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { DuplicateLead, Lead } from '@/lib/types';
import { altPhoneProblem, altPhoneValue, emailProblem, mobile10, phoneProblem } from '@/lib/validate';

/** Ask whether to open the lead that already has this number (no second lead is created). */
function showDuplicate(d: DuplicateLead) {
  notify('Already a lead', `${d.name} (${d.phone_masked}) is already in this venture${d.assigned_to_name ? `, owned by ${d.assigned_to_name}` : ''}. Open it instead of adding the buyer twice.`, {
    tone: 'info',
    actions: [
      { label: 'Cancel', kind: 'secondary' },
      { label: 'Open lead', kind: 'primary', onPress: () => router.replace({ pathname: '/lead/[id]', params: { id: d.id } }) },
    ],
  });
}

export default function AddLead() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const looksLikePhone = !!q && /^[+\d\s-]{5,}$/.test(q);
  const [name, setName] = useState(q && !looksLikePhone ? q : '');
  const [phone, setPhone] = useState(looksLikePhone ? q! : '+91');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('Meta Ads');
  const [kind, setKind] = useState<Kind>('Plot');
  const [bhk, setBhk] = useState('');
  const [bMin, setBMin] = useState('');
  const [bMax, setBMax] = useState('');
  const [summary, setSummary] = useState('');
  // Off by default: the rep must ask the buyer. Only then the WhatsApp assistant sends its welcome.
  const [waConsent, setWaConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  // Show a field's problem once the rep has left it, or after they tap Save.
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const touch = (k: string) => setSeen((s) => (s[k] ? s : { ...s, [k]: true }));

  const min = parseAmount(bMin);
  const max = parseAmount(bMax);
  const errors = {
    name: name.trim().length < 2 ? 'Enter the buyer’s name.' : null,
    phone: phoneProblem(phone),
    altPhone: altPhoneProblem(altPhone, phone),
    email: emailProblem(email),
    bMin: bMin && min === null ? 'Write it like 60 L, 1.2 Cr or 6000000.' : null,
    bMax: bMax && max === null ? 'Write it like 90 L, 1.2 Cr or 9000000.' : min !== null && max !== null && max < min ? 'Should be more than “Budget from”.' : null,
  };
  const shown = (k: keyof typeof errors) => (seen[k] ? errors[k] : null);

  // As soon as a full number is typed, check whether this buyer is already a lead.
  const ten = mobile10(phone);
  const dup = useQuery({
    queryKey: ['lead-by-phone', ten, user?.selected_venture_id],
    queryFn: () => api<{ lead: DuplicateLead | null }>('/leads/by-phone', { query: { phone: ten!, venture_id: user?.selected_venture_id } }),
    enabled: !!ten,
    staleTime: 30_000,
  });
  const existing = ten ? (dup.data?.lead ?? null) : null;

  async function save() {
    setSeen({ name: true, phone: true, altPhone: true, email: true, bMin: true, bMax: true });
    const first = (Object.keys(errors) as (keyof typeof errors)[]).find((k) => errors[k]);
    if (first) {
      const what = { name: 'Name', phone: 'Phone', altPhone: 'Alternate phone', email: 'Email', bMin: 'Budget', bMax: 'Budget' }[first];
      notify(`Check the ${what.toLowerCase()}`, errors[first]!, { tone: 'warning' });
      return;
    }
    if (existing) return showDuplicate(existing);
    setBusy(true);
    try {
      const lead = await api<Lead>('/leads', {
        method: 'POST',
        body: {
          venture_id: user?.selected_venture_id,
          name: name.trim(),
          phone: `+91${ten}`,
          alt_phone: altPhoneValue(altPhone),
          email: email.trim() || null,
          source,
          channel: 'Manual',
          summary: summary.trim() || null,
          property_type: propertyTypeText(kind, bhk),
          budget_min: min,
          budget_max: max,
          whatsapp_consent: waConsent,
        },
      });
      qc.invalidateQueries({ queryKey: ['inbox'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['home'] });
      router.replace({ pathname: '/lead/[id]', params: { id: lead.id } });
    } catch (e) {
      const d = e instanceof ApiError && e.status === 409 ? (e.detail as { lead?: DuplicateLead } | undefined)?.lead : undefined;
      if (d) showDuplicate(d);
      else notify('Could not save the lead', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<Header eyebrow="NEW LEAD" title="Add lead" subtitle="Walk-in, referral or a call from the site board" />}
      footer={<Button title="Save lead" onPress={save} loading={busy} flex />}>
      <Card label="Buyer">
        <Field label="Full name *" value={name} onChangeText={setName} onBlur={() => touch('name')} error={shown('name')} icon="person-outline" autoCapitalize="words" />
        <Field
          label="Phone *"
          value={phone}
          onChangeText={setPhone}
          onBlur={() => touch('phone')}
          error={shown('phone')}
          icon="call-outline"
          keyboardType="phone-pad"
          warning={
            existing ? (
              <Txt size={12} color={colors.amber} onPress={() => router.push({ pathname: '/lead/[id]', params: { id: existing.id } })}>
                Already a lead: <Txt size={12} weight="bold" color={colors.amber}>{existing.name}</Txt> · {STAGE_LABELS[existing.stage] ?? existing.stage}
                {existing.assigned_to_name ? ` · ${existing.assigned_to_name}` : ''}
                {'  '}
                <Txt size={12} weight="bold" color={colors.blueText}>
                  {"Open\u00a0›"}
                </Txt>
              </Txt>
            ) : null
          }
        />
        <Field
          label="Alternate phone"
          value={altPhone}
          onChangeText={setAltPhone}
          onBlur={() => touch('altPhone')}
          error={shown('altPhone')}
          icon="call-outline"
          keyboardType="phone-pad"
          placeholder="Optional: spouse, office or landline"
        />
        <Field label="Email" value={email} onChangeText={setEmail} onBlur={() => touch('email')} error={shown('email')} icon="mail-outline" placeholder="Optional" keyboardType="email-address" autoCapitalize="none" />
      </Card>
      <Card label="Where from">
        <Txt size={12} weight="bold">
          Source *
        </Txt>
        <ChoiceChips options={SOURCES.map((s) => ({ value: s, label: s }))} value={source} onChange={setSource} />
      </Card>
      <Card label="What they want">
        <PropertyTypePicker kind={kind} bhk={bhk} onKind={setKind} onBhk={setBhk} />
        <Row gap={10}>
          <Field label="Budget from" value={bMin} onChangeText={setBMin} onBlur={() => touch('bMin')} error={shown('bMin')} hint={min ? inr(min) : undefined} placeholder="₹ 60 L" style={{ flex: 1 }} />
          <Field label="Budget to" value={bMax} onChangeText={setBMax} onBlur={() => touch('bMax')} error={shown('bMax')} hint={max ? inr(max) : undefined} placeholder="₹ 1.1 Cr" style={{ flex: 1 }} />
        </Row>
        <Field label="Summary" value={summary} onChangeText={setSummary} multiline placeholder="e.g. Wants east-facing, ready by 2027" />
      </Card>
      <Card label="WhatsApp">
        <Toggle
          label="Buyer agreed to WhatsApp messages"
          subtitle={
            waConsent
              ? 'The WhatsApp assistant greets them within seconds (at 9 AM if it is night) with project details.'
              : 'Ask the buyer first. Without a yes, no WhatsApp message is sent.'
          }
          value={waConsent}
          onChange={setWaConsent}
        />
      </Card>
      <Card tone="green">
        <Txt size={12.5} color={colors.green}>
          The lead is added to your selected venture. Your admin’s routing rules pick the owner; if none match, it’s yours.
        </Txt>
      </Card>
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
