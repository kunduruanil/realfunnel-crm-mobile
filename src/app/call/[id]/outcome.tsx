/** Call Outcome: how did it go? Each outcome updates the lead. POST /calls/{id}/outcome */
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Field, Header, Radio, Screen, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { duration } from '@/lib/format';
import { colors } from '@/lib/theme';

const OUTCOMES: { value: string; label: string; effect: string; chip: string; tone: 'green' | 'grey' | 'blue' | 'red' | 'amber' }[] = [
  { value: 'interested', label: 'Interested', effect: 'A New lead moves to AI qualified', chip: '→ AI qualified', tone: 'green' },
  { value: 'callback', label: 'Callback', effect: 'Recorded only. Lead unchanged', chip: 'No change', tone: 'grey' },
  { value: 'site_visit_requested', label: 'Site visit requested', effect: 'Next: book the visit', chip: 'Book visit', tone: 'blue' },
  { value: 'not_interested', label: 'Not interested', effect: 'Lead moves to Lost', chip: '→ Lost', tone: 'red' },
  { value: 'no_answer', label: 'No answer', effect: 'Recorded only. Try again later', chip: 'No change', tone: 'grey' },
  { value: 'wrong_number', label: 'Wrong number', effect: 'Phone marked not verified', chip: 'Phone ✕', tone: 'amber' },
];

export default function CallOutcome() {
  const { id, leadId, name, seconds } = useLocalSearchParams<{ id: string; leadId: string; name?: string; seconds?: string }>();
  const qc = useQueryClient();
  const [outcome, setOutcome] = useState('interested');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(next?: 'visit') {
    setBusy(true);
    try {
      await api(`/calls/${id}/outcome`, { method: 'POST', body: { outcome, notes: notes.trim() || null } });
      for (const key of [['lead', leadId], ['calls', leadId], ['inbox'], ['leads'], ['home']]) qc.invalidateQueries({ queryKey: key });
      if (next === 'visit') router.replace({ pathname: '/visit/new', params: { leadId } });
      else router.replace({ pathname: '/lead/[id]', params: { id: leadId } });
    } catch (e) {
      notify('Could not save the outcome', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={
        <Header
          back={false}
          eyebrow={`CALL ENDED · ${duration(Number(seconds ?? 0))}${name ? ` · ${name.toUpperCase()}` : ''}`}
          title="How did it go?"
          subtitle="Pick an outcome: it updates the lead."
        />
      }
      footer={<Button title="Save outcome" flex loading={busy} onPress={() => save()} />}
      gap={10}>
      {OUTCOMES.map((o) => {
        const on = o.value === outcome;
        return (
          <Pressable
            key={o.value}
            onPress={() => setOutcome(o.value)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: on ? colors.blue : colors.line,
              backgroundColor: on ? colors.lightBlue : colors.white,
            }}>
            <Radio on={on} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="bold">{o.label}</Txt>
              <Txt size={12} color={colors.muted}>
                {o.effect}
              </Txt>
            </View>
            <Chip label={o.chip} tone={o.tone} />
          </Pressable>
        );
      })}
      {outcome === 'site_visit_requested' ? (
        <Card tone="green" label="Next step">
          <Txt size={13} color="#064E3B">
            Buyer asked for a site visit. Book it now while they’re still on the line.
          </Txt>
          <Button title="Save & book site visit" kind="green" icon="car-outline" small loading={busy} onPress={() => save('visit')} />
        </Card>
      ) : null}
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Anything the next rep should know" />
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
