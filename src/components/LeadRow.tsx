/** One lead in a list: avatar, name, source, summary and a call button. */
import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Card, Chip, IconButton, Row, Txt } from '@/components/ui';
import { STAGE_LABELS, ago } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Lead } from '@/lib/types';

/** Shows `text` with every case-insensitive match of `q` in bold blue. */
export function Highlight({ text, q, size = 12.5 }: { text: string; q?: string; size?: number }) {
  const needle = q?.trim();
  if (!needle) return <Txt size={size} color={colors.muted}>{text}</Txt>;
  const parts = text.split(new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'));
  return (
    <Txt size={size} color={colors.muted}>
      {parts.map((p, i) =>
        p.toLowerCase() === needle.toLowerCase() ? (
          <Txt key={i} size={size} weight="bold" color={colors.blueText}>
            {p}
          </Txt>
        ) : (
          p
        ),
      )}
    </Txt>
  );
}

const stageTone = (s: string) => (s === 'lost' ? 'red' : s === 'new' ? 'grey' : s === 'ai_qualified' ? 'green' : 'blue');

export function LeadRow({ lead, q }: { lead: Lead; q?: string }) {
  return (
    <Card onPress={() => router.push({ pathname: '/lead/[id]', params: { id: lead.id } })} gap={6}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Avatar name={lead.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={14.5} weight="bold">
            {lead.name}
          </Txt>
          <Highlight text={q ? lead.phone : `${lead.source} · ${ago(lead.created_at)}`} q={q} />
          {lead.summary ? <Highlight text={lead.summary} q={q} /> : null}
        </View>
        <IconButton icon="call" label={`Call ${lead.name}`} onPress={() => router.push({ pathname: '/lead/[id]/call', params: { id: lead.id } })} />
      </Row>
      <Row gap={6} wrap>
        {q ? <Chip label={lead.source} /> : null}
        <Chip label={STAGE_LABELS[lead.stage] ?? lead.stage} tone={stageTone(lead.stage)} />
        {lead.bot_status ? <Chip label={lead.bot_status} tone="grey" /> : null}
        {lead.dnd ? <Chip label="DND" tone="red" /> : null}
      </Row>
    </Card>
  );
}
