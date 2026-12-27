/**
 * Unit Grid: the units of the selected venture (plots, apartments or villas) with status counts.
 * It always follows the venture picked in "Choose venture"; "Switch" opens that screen.
 * GET /plots?status=&tower=&config=
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import { Card, ChoiceChips, Empty, ErrorBox, Header, Label, Loading, Row, Screen, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Unit } from '@/lib/types';
import { kindLabel, unitIcon, type UnitKind } from '@/lib/units';

interface Grid {
  venture: { id: number; name: string } | null;
  property_type: UnitKind;
  counts: { all: number; available: number; hold: number; sold: number };
  towers: string[];
  configs: string[];
  items: Unit[];
}

const tileColors: Record<string, [string, string]> = {
  available: [colors.greenBg, colors.green],
  hold: [colors.amberBg, colors.amber],
  sold: [colors.grey, colors.greyText],
};

function Tile({ u }: { u: Unit }) {
  const [bg, fg] = tileColors[u.status] ?? tileColors.sold;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/unit/[id]', params: { id: u.id } })}
      style={({ pressed }) => ({ width: '31.5%', backgroundColor: bg, borderRadius: 12, padding: 10, gap: 2, opacity: pressed ? 0.8 : 1 })}>
      <Txt size={14} weight="bold" color={fg}>
        {u.kind === 'apartment' ? `${u.tower ? `${u.tower}-` : ''}${u.number}` : `#${u.number}`}
      </Txt>
      <Txt size={11} color={fg} numberOfLines={1}>
        {u.kind === 'plot' ? `${u.area_sqyd} sq yd` : u.kind === 'villa' ? `${u.config ?? ''} · ${u.area_sqyd} yd`.replace(/^ · /, '') : u.config ?? `${u.area_sqft} sq ft`}
      </Txt>
      <Txt size={11.5} weight="semibold" color={fg}>
        {inr(u.price)}
      </Txt>
    </Pressable>
  );
}

export default function Units() {
  const [status, setStatus] = useState('');
  const [tower, setTower] = useState('');
  const [config, setConfig] = useState('');

  const q = useQuery({
    queryKey: ['plots', status, tower, config],
    // No property_type: the server then lists the selected venture's own units, whatever it sells.
    queryFn: () => api<Grid>('/plots', { query: { status, tower, config } }),
  });
  const g = q.data;

  // Apartments: group by tower and floor so the grid reads like a building.
  const groups: { title: string; items: Unit[] }[] = [];
  for (const u of g?.items ?? []) {
    const title = u.kind === 'apartment' ? `Tower ${u.tower || '-'} · Floor ${u.floor ?? '-'}` : '';
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.items.push(u);
    else groups.push({ title, items: [u] });
  }

  return (
    <Screen
      header={<Header back={false} eyebrow={g?.venture?.name ?? 'UNITS'} title={g ? kindLabel(g.property_type) : 'Units'} subtitle={g ? `${g.counts.available} available · ${g.counts.hold} on hold · ${g.counts.sold} sold` : undefined} />}
      refreshing={q.isRefetching}
      onRefresh={q.refetch}
      gap={10}>
      {g?.venture ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch venture"
          onPress={() => router.push('/venture')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.lightBlue }}>
          <Ionicons name={unitIcon(g.property_type)} size={20} color={colors.blue} />
          <Txt weight="bold" style={{ flex: 1 }} numberOfLines={1}>
            {g.venture.name} · {kindLabel(g.property_type)}
          </Txt>
          <Txt size={12.5} weight="bold" color={colors.blueText}>
            Switch ›
          </Txt>
        </Pressable>
      ) : null}
      <ChoiceChips
        options={[
          { value: '', label: `All ${g?.counts.all ?? ''}` },
          { value: 'available', label: `Available ${g?.counts.available ?? ''}` },
          { value: 'hold', label: `Hold ${g?.counts.hold ?? ''}` },
          { value: 'sold', label: `Sold ${g?.counts.sold ?? ''}` },
        ]}
        value={status}
        onChange={setStatus}
      />
      {g?.towers.length ? (
        <ChoiceChips options={[{ value: '', label: 'All towers' }, ...g.towers.map((t) => ({ value: t, label: `Tower ${t}` }))]} value={tower} onChange={setTower} />
      ) : null}
      {g?.configs.length ? (
        <ChoiceChips options={[{ value: '', label: 'Any BHK' }, ...g.configs.map((c) => ({ value: c, label: c }))]} value={config} onChange={setConfig} />
      ) : null}

      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {g && !g.venture ? <Empty text="Choose a venture first: Home › Switch venture." /> : null}
      {g?.venture && !g.items.length ? <Empty text="No units match these filters." /> : null}

      {groups.map((grp, i) => (
        <Card key={`${grp.title}-${i}`} label={grp.title || undefined}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {grp.items.map((u) => (
              <Tile key={u.id} u={u} />
            ))}
          </View>
        </Card>
      ))}
      {g?.items.length ? (
        <Row gap={14} style={{ justifyContent: 'center' }}>
          <Label color={colors.green}>● Available</Label>
          <Label color={colors.amber}>● Hold</Label>
          <Label color={colors.greyText}>● Sold</Label>
        </Row>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
