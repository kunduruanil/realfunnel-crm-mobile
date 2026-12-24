/**
 * Marketing Studio: upload site progress, pick voiceover language and formats, start a render, and follow the jobs.
 * GET /studio/options, GET/POST /studio/context, GET/POST /studio/jobs, POST /studio/jobs/{id}/advance|retry
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { StudioUploads } from '@/components/StudioUploads';
import { Button, Card, ChoiceChips, Chip, ErrorBox, Header, Label, Loading, Row, Screen, Segmented, Steps, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { ago } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Step } from '@/lib/types';

interface Options {
  languages: string[];
  formats: { key: string; detail: string }[];
  auto_included: string[];
}
interface Job {
  id: number;
  status: string;
  language: string;
  progress: number;
  error: string | null;
  created_at: string;
  pipeline: (Step & { detail?: string })[];
  outputs: { id: number; format: string; status: string; url: string | null }[];
  all_ready: boolean;
}

const tone = (s: string) => (s === 'ready' || s === 'done' || s === 'pushed' ? 'green' : s === 'failed' ? 'red' : s === 'queued' ? 'grey' : 'blue');

export default function Studio() {
  const qc = useQueryClient();
  const opts = useQuery({ queryKey: ['studio-options'], queryFn: () => api<Options>('/studio/options') });
  const jobs = useQuery({ queryKey: ['studio-jobs'], queryFn: () => api<Job[]>('/studio/jobs') });
  const [picked, setLanguage] = useState<string | null>(null);
  const [formats, setFormats] = useState<string[] | null>(null);
  // The server says which languages its voice speaks; the first one is the default.
  const language = picked ?? opts.data?.languages[0] ?? 'Hindi';
  const chosen = formats ?? opts.data?.formats.map((f) => f.key) ?? [];

  const start = useMutation({
    mutationFn: () => api<Job>('/studio/jobs', { method: 'POST', body: { language, formats: chosen } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['studio-jobs'] }),
    onError: (e) => notify('Could not start the render', errorMessage(e)),
  });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'advance' | 'retry' }) => api(`/studio/jobs/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['studio-jobs'] }),
    onError: (e) => notify('Action failed', errorMessage(e)),
  });

  return (
    <Screen
      header={<Header back={false} eyebrow="AUTONOMOUS AD FACTORY" title="Marketing Studio" subtitle="AI video & drone stitcher" />}
      refreshing={jobs.isRefetching}
      onRefresh={() => {
        jobs.refetch();
        opts.refetch();
        qc.invalidateQueries({ queryKey: ['studio-context'] });
      }}>
      <StudioUploads />
      {opts.isLoading ? <Loading /> : null}
      {opts.error ? <ErrorBox error={opts.error} onRetry={opts.refetch} /> : null}
      {opts.data ? (
        <Card label="New render">
          <Txt size={12} weight="bold">
            Voiceover language
          </Txt>
          <Segmented options={opts.data.languages.map((l) => ({ value: l, label: l }))} value={language} onChange={setLanguage} />
          <Txt size={12} weight="bold">
            Formats
          </Txt>
          <ChoiceChips
            options={opts.data.formats.map((f) => ({ value: f.key, label: f.key }))}
            value={chosen}
            onChange={(k) => setFormats(chosen.includes(k) ? chosen.filter((x) => x !== k) : [...chosen, k])}
          />
          <Txt size={12} color={colors.muted}>
            Included: {opts.data.auto_included.join(' · ')}
          </Txt>
          <Button title="Render & push to bot" icon="sparkles" loading={start.isPending} disabled={!chosen.length} onPress={() => start.mutate()} />
        </Card>
      ) : null}

      <Label>Jobs</Label>
      {jobs.data && !jobs.data.length ? <Txt color={colors.muted}>No renders yet.</Txt> : null}
      {jobs.data?.map((j) => (
        <Card key={j.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt weight="bold">
              Job #{j.id} · {j.language}
            </Txt>
            <Chip label={j.status} tone={tone(j.status)} />
          </Row>
          <Txt size={12} color={colors.muted}>
            {ago(j.created_at)}
            {j.error ? ` · ${j.error}` : ''}
          </Txt>
          <Steps steps={j.pipeline} />
          <View style={{ gap: 6 }}>
            {j.outputs.map((o) => (
              <Row key={o.id} style={{ justifyContent: 'space-between' }}>
                <Txt size={13}>{o.format}</Txt>
                <Chip label={o.status} tone={tone(o.status)} />
              </Row>
            ))}
          </View>
          {j.status === 'failed' ? (
            <Button title="Retry" kind="secondary" small onPress={() => act.mutate({ id: j.id, action: 'retry' })} />
          ) : !j.all_ready ? (
            <Button title="Finish next format (demo)" kind="ghost" small onPress={() => act.mutate({ id: j.id, action: 'advance' })} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
