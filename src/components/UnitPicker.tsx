/**
 * Bottom sheet that lists units to pick from. GET /plots
 *
 * With `ventureId` (the lead's venture) it lists that venture's own units, whatever they are. Without it, the
 * server picks the rep's selected venture if it sells `kind`, else their first venture that does.
 */
import { useQuery } from '@tanstack/react-query';
import { Pressable, View } from 'react-native';

import { Chip, Empty, ErrorBox, Loading, Radio, Row, Sheet, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { inr } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Unit } from '@/lib/types';
import { aUnit, type UnitKind } from '@/lib/units';

interface Props {
  visible: boolean;
  kind: UnitKind;
  /** The lead's venture: list only its units. */
  ventureId?: number | null;
  selectedId: number | null;
  onPick: (u: Unit | null) => void;
  onClose: () => void;
}

export function UnitPicker({ visible, kind, ventureId, selectedId, onPick, onClose }: Props) {
  const q = useQuery({
    queryKey: ['plots-picker', ventureId ?? null, ventureId != null ? null : kind],
    queryFn: () =>
      api<{ items: Unit[]; venture: { name: string } | null }>('/plots', {
        query: ventureId != null ? { venture_id: ventureId } : { property_type: kind },
      }),
    enabled: visible,
  });
  return (
    <Sheet visible={visible} onClose={onClose} title={`Pick ${aUnit(kind)}`} subtitle={q.data?.venture?.name}>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} onRetry={q.refetch} /> : null}
      {q.data && !q.data.items.length ? <Empty text={ventureId != null ? 'No units in this venture yet.' : 'No units of this kind in your ventures.'} /> : null}
      <Pressable onPress={() => onPick(null)} style={{ paddingVertical: 8 }}>
        <Txt weight="bold" color={colors.red}>
          No target unit
        </Txt>
      </Pressable>
      {q.data?.items.map((u) => (
        <Pressable
          key={u.id}
          onPress={() => onPick(u)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: u.id === selectedId ? colors.blue : colors.line,
            backgroundColor: u.id === selectedId ? colors.lightBlue : colors.white,
          }}>
          <Radio on={u.id === selectedId} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="bold">{u.label}</Txt>
            <Txt size={12} color={colors.muted}>
              {u.area_label} · {inr(u.price)}
            </Txt>
          </View>
          <Row>
            <Chip label={u.status} tone={u.status === 'available' ? 'green' : u.status === 'hold' ? 'amber' : 'grey'} />
          </Row>
        </Pressable>
      ))}
    </Sheet>
  );
}
