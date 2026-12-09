/**
 * Call: records the start (POST /leads/{id}/calls), opens the phone dialer, then End call
 * (POST /calls/{id}/end) and goes to the outcome screen. DND / no-consent leads are blocked (409).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { Avatar, Button, Card, ErrorBox, Field, Header, KV, Loading, Screen, Txt, notify } from '@/components/ui';
import { ApiError, api, errorMessage } from '@/lib/api';
import { budget, inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Call, LeadIntel } from '@/lib/types';

export default function CallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const intel = useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadIntel>(`/leads/${id}`) });
  const [call, setCall] = useState<Call | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [startError, setStartError] = useState<unknown>(null);
  const [seconds, setSeconds] = useState(0);
  const [notes, setNotes] = useState('');
  const [ending, setEnding] = useState(false);
  const started = useRef(false);

  // Record the call start once when the screen opens.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<Call>(`/leads/${id}/calls`, { method: 'POST', body: { mode: 'click_to_call' } })
      .then(setCall)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 409) setBlocked(e.message);
        else setStartError(e);
      });
  }, [id]);

  useEffect(() => {
    if (!call) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [call]);

  const l = intel.data?.lead;

  async function endCall() {
    if (!call) return;
    setEnding(true);
    try {
      await api<Call>(`/calls/${call.id}/end`, { method: 'POST', body: { duration_s: seconds, notes: notes.trim() || null } });
      qc.invalidateQueries({ queryKey: ['calls', id] });
      router.replace({ pathname: '/call/[id]/outcome', params: { id: call.id, leadId: id!, name: l?.name ?? '', seconds } });
    } catch (e) {
      notify('Could not end the call', errorMessage(e));
    } finally {
      setEnding(false);
    }
  }

  const mm = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  if (blocked)
    return (
      <Screen
        header={<Header eyebrow="CALL" title="Can’t call this lead" subtitle={l?.name} />}
        footer={
          <>
            <Button title="Edit lead" kind="secondary" flex onPress={() => router.replace({ pathname: '/lead/[id]/edit', params: { id: id! } })} />
            <Button title="OK" flex onPress={() => router.back()} />
          </>
        }>
        <Card tone="red">
          <Txt weight="semibold" color={colors.red}>
            {blocked}
          </Txt>
        </Card>
        <Txt size={12.5} color={colors.muted}>
          The call was not placed or recorded. If the buyer asks to be contacted again, turn off DND or record consent in Edit lead.
        </Txt>
      </Screen>
    );

  return (
    <Screen
      header={
        <Header eyebrow={call ? 'CONNECTED · RECORDING' : 'CONNECTING'} title={l?.name ?? 'Calling…'} subtitle={l ? `${l.phone_masked} · ${l.source}` : undefined}>
          <Txt size={28} weight="display" color={colors.white} style={{ marginTop: 6 }}>
            {mm}
          </Txt>
        </Header>
      }
      footer={<Button title="End call" kind="danger" icon="call" flex loading={ending} disabled={!call} onPress={endCall} />}>
      {startError ? <ErrorBox error={startError} /> : null}
      {!call && !startError ? <Loading text="Recording call start…" /> : null}
      {l ? (
        <>
          <Card>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Avatar name={l.name} size={64} />
              <Button title={`Dial ${l.phone}`} icon="call-outline" kind="whatsapp" onPress={() => Linking.openURL(`tel:${l.phone}`)} />
              <Txt size={12} color={colors.muted}>
                Opens your phone dialer. Come back here to end the call and log the outcome.
              </Txt>
            </View>
          </Card>
          <Card label="Talking points">
            <KV k="Target unit" v={intel.data?.target_plot ? `${intel.data.target_plot.label} · ${inr(intel.data.target_plot.price)}` : '—'} />
            <KV k="Budget" v={budget(l.budget_min, l.budget_max)} />
            <KV k="CIBIL" v={l.cibil_score ? String(l.cibil_score) : '—'} />
            <KV k="Intent" v={`${intel.data?.intent.score ?? '—'} / 100 · ${intel.data?.intent.band ?? ''}`} />
          </Card>
          <Card label="Quick note">
            <Field value={notes} onChangeText={setNotes} multiline placeholder="Type while you talk" />
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Ionicons name="information-circle-outline" size={14} color={colors.muted} />
              <Txt size={11.5} color={colors.muted}>
                Saved with the call when you tap End call.
              </Txt>
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
