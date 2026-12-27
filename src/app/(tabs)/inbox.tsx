/**
 * Field Inbox: leads in sections (New / Interested / Visit booked).
 * A stage chip (or `?stage=` from a Home pipeline tile) lists that stage's leads, GET /leads?stage=; typing in search
 * switches to GET /leads?q= (name, phone or summary), within the chosen stage.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { LeadRow } from '@/components/LeadRow';
import { Button, Card, ChoiceChips, Empty, ErrorBox, Header, IconButton, Label, Loading, Row, Screen, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { STAGE_LABELS } from '@/lib/format';
import { colors, fonts } from '@/lib/theme';
import type { Lead } from '@/lib/types';

interface Inbox {
  sections: { stage: string; title: string; total: number; items: Lead[] }[];
}

/** Wait until typing pauses before searching. */
function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function InboxScreen() {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  // The stage lives in the route, so Home's pipeline tiles can open this tab on one stage.
  const params = useLocalSearchParams<{ stage?: string }>();
  const stage = params.stage && params.stage in STAGE_LABELS ? params.stage : '';
  const setStage = (s: string) => router.setParams({ stage: s || undefined });
  const filtered = !!q || !!stage;
  const [sources, setSources] = useState<string[]>([]);
  const [showSources, setShowSources] = useState(false);

  const inbox = useQuery({
    queryKey: ['inbox', sources],
    queryFn: () => api<Inbox>('/leads/inbox', { query: { sources, per_section: 20 } }),
    enabled: !filtered,
  });
  const search = useQuery({
    queryKey: ['leads', q, stage, sources],
    queryFn: () => api<Lead[]>('/leads', { query: { q: q || undefined, stage: stage || undefined, sources, limit: q ? 50 : 200 } }),
    enabled: filtered,
  });
  const sourceList = useQuery({ queryKey: ['sources'], queryFn: () => api<{ source: string; count: number }[]>('/leads/sources') });

  const active = filtered ? search : inbox;

  const header = (
    <Header back={false} eyebrow="FIELD INBOX" title="Leads">
      <Row gap={8} style={{ marginTop: 6 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 12, height: 42 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Name, phone or notes"
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.navy, paddingVertical: 0, outlineWidth: 0 }}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {text ? (
            <Pressable onPress={() => setText('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <IconButton icon="filter" bg="#1E40AF" size={42} label="Sources" onPress={() => setShowSources(true)} />
        <IconButton icon="add" bg="#1E40AF" size={42} label="Add lead" onPress={() => router.push('/lead/new')} />
      </Row>
    </Header>
  );

  return (
    <Screen header={header} refreshing={active.isRefetching} onRefresh={active.refetch} gap={10}>
      {sources.length ? (
        <Row gap={6} wrap>
          <Txt size={12} color={colors.muted}>
            Sources: {sources.join(', ')}
          </Txt>
          <Txt size={12} weight="bold" color={colors.blueText} onPress={() => setSources([])}>
            Clear
          </Txt>
        </Row>
      ) : null}

      <ChoiceChips
        options={[{ value: '', label: 'All' }, ...Object.entries(STAGE_LABELS).map(([value, label]) => ({ value, label }))]}
        value={stage}
        onChange={setStage}
      />
      {filtered && search.data ? (
        <Txt size={12} color={colors.muted}>
          {search.data.length} {search.data.length === 1 ? 'lead' : 'leads'}
          {stage ? ` in ${STAGE_LABELS[stage]}` : ''}
          {q ? ` for “${q}”` : ''}
        </Txt>
      ) : null}

      {active.isLoading ? <Loading /> : null}
      {active.error ? <ErrorBox error={active.error} onRetry={active.refetch} /> : null}

      {filtered
        ? search.data?.map((l) => <LeadRow key={l.id} lead={l} q={q || undefined} />)
        : inbox.data?.sections.map((s) => (
            <View key={s.stage} style={{ gap: 10 }}>
              <Label>{`${STAGE_LABELS[s.stage] ?? s.title} (${s.total})`}</Label>
              {s.items.length ? s.items.map((l) => <LeadRow key={l.id} lead={l} />) : <Txt color={colors.muted}>No leads here.</Txt>}
            </View>
          ))}

      {!q && stage && search.data && !search.data.length ? <Empty text={`No leads in ${STAGE_LABELS[stage]}.`} icon="people-outline" /> : null}
      {q && search.data && !search.data.length ? (
        <Card tone="blue">
          <Empty text={`No lead matches “${q}”.`} icon="search" />
          <Button title="Add as a new lead" icon="person-add-outline" onPress={() => router.push({ pathname: '/lead/new', params: { q } })} />
        </Card>
      ) : null}

      <Sheet visible={showSources} onClose={() => setShowSources(false)} title="Lead sources" subtitle="Show only leads from these sources.">
        <ChoiceChips
          options={(sourceList.data ?? []).map((s) => ({ value: s.source, label: `${s.source} · ${s.count}` }))}
          value={sources}
          onChange={(v) => setSources((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]))}
        />
        <Row gap={8}>
          <Button title="Clear" kind="secondary" flex onPress={() => setSources([])} />
          <Button title="Show leads" flex onPress={() => setShowSources(false)} />
        </Row>
      </Sheet>
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
