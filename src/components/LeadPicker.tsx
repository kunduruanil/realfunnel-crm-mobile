/** Bottom sheet to search and pick a lead (used by Token hold and Book visit). GET /leads?q= */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, ErrorBox, Field, Loading, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { STAGE_LABELS } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Lead } from '@/lib/types';

export function LeadPicker({ visible, onPick, onClose }: { visible: boolean; onPick: (l: Lead) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const leads = useQuery({
    queryKey: ['lead-picker', q],
    queryFn: () => api<Lead[]>('/leads', { query: { q: q.trim(), limit: 30 } }),
    enabled: visible,
  });
  return (
    <Sheet visible={visible} onClose={onClose} title="Pick a lead" subtitle="Search by name, phone or notes.">
      <Field value={q} onChangeText={setQ} icon="search" placeholder="Search" autoCapitalize="none" />
      {leads.isLoading ? <Loading /> : null}
      {leads.error ? <ErrorBox error={leads.error} onRetry={leads.refetch} /> : null}
      {leads.data?.map((l) => (
        <Pressable
          key={l.id}
          onPress={() => onPick(l)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
          <Avatar name={l.name} size={34} />
          <View style={{ flex: 1 }}>
            <Txt weight="bold">{l.name}</Txt>
            <Txt size={12} color={colors.muted}>
              {l.phone_masked} · {STAGE_LABELS[l.stage] ?? l.stage}
              {l.dnd ? ' · DND' : ''}
            </Txt>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}
