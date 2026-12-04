/** Add lead: walk-in, referral or a call from the site board. POST /leads */
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PropertyTypePicker, propertyTypeText, type Kind } from '@/components/LeadForm';
import { Button, Card, ChoiceChips, Field, Header, Row, Screen, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SOURCES, parseAmount } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Lead } from '@/lib/types';

export default function AddLead() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const looksLikePhone = !!q && /^[+\d\s-]{5,}$/.test(q);
  const [name, setName] = useState(q && !looksLikePhone ? q : '');
  const [phone, setPhone] = useState(looksLikePhone ? q! : '+91');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('Website');
  const [kind, setKind] = useState<Kind>('Plot');
  const [bhk, setBhk] = useState('');
  const [bMin, setBMin] = useState('');
  const [bMax, setBMax] = useState('');
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 10) {
      notify('Name and phone needed', 'Enter the buyer name and a 10-digit phone number.');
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
      const lead = await api<Lead>('/leads', {
        method: 'POST',
        body: {
          venture_id: user?.selected_venture_id,
          name: name.trim(),
          phone: phone.replace(/\s/g, ''),
          email: email.trim() || null,
          source,
          channel: 'Manual',
          summary: summary.trim() || null,
          property_type: propertyTypeText(kind, bhk),
          budget_min: min,
          budget_max: max,
        },
      });
      qc.invalidateQueries({ queryKey: ['inbox'] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['home'] });
      router.replace({ pathname: '/lead/[id]', params: { id: lead.id } });
    } catch (e) {
      notify('Could not save the lead', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={<Header eyebrow="NEW LEAD" title="Add lead" subtitle="Walk-in, referral or a call from the site board" />}
      footer={<Button title="Save lead" onPress={save} loading={busy} flex />}>
      <Card label="Buyer">
        <Field label="Full name *" value={name} onChangeText={setName} icon="person-outline" autoCapitalize="words" />
        <Field label="Phone *" value={phone} onChangeText={setPhone} icon="call-outline" keyboardType="phone-pad" />
        <Field label="Email" value={email} onChangeText={setEmail} icon="mail-outline" placeholder="Optional" keyboardType="email-address" autoCapitalize="none" />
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
          <Field label="Budget from" value={bMin} onChangeText={setBMin} placeholder="₹ 60 L" style={{ flex: 1 }} />
          <Field label="Budget to" value={bMax} onChangeText={setBMax} placeholder="₹ 1.1 Cr" style={{ flex: 1 }} />
        </Row>
        <Field label="Summary" value={summary} onChangeText={setSummary} multiline placeholder="e.g. Wants east-facing, ready by 2027" />
      </Card>
      <Card tone="green">
        <Txt size={12.5} color={colors.green}>
          The lead is added to your selected venture. Your admin’s routing rules pick the owner; if none match, it’s yours.
        </Txt>
      </Card>
    </Screen>
  );
}
