/**
 * Marketing Studio: upload site progress, pick voiceover language and formats, start a render, and follow the jobs.
 * Each finished video is kept in S3 with a permanent link: Play opens it, Share sends the link from any app.
 * GET /studio/options, GET/POST /studio/context, GET/POST /studio/jobs, POST /studio/jobs/{id}/advance|retry
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { StudioUploads } from '@/components/StudioUploads';
import { Button, Card, ChoiceChips, Chip, ErrorBox, Header, Label, Loading, Row, Screen, Segmented, Steps, Txt, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { ago } from '@/lib/format';
import { playMedia, shareMedia } from '@/lib/media';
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
  outputs: { id: number; format: string; status: string; url: string | null; share_url?: string | null; stored?: boolean }[];
  all_ready: boolean;
  /** Made without AI rendering: "Finish next format (demo)" completes it. */
  simulated?: boolean;
}

/** The server is still making this job's videos. The app stops asking 30 minutes after the start or the last retry. */
const inProgress = (j: Job, retriedAt = 0) =>
  !j.simulated &&
  (j.status === 'scripting' || j.status === 'rendering') &&
  Date.now() - Math.max(new Date(j.created_at).getTime(), retriedAt) < 30 * 60_000;

const tone = (s: string) => (s === 'ready' || s === 'done' || s === 'pushed' ? 'green' : s === 'failed' ? 'red' : s === 'queued' ? 'grey' : 'blue');

export default function Studio() {
  const qc = useQueryClient();
  const opts = useQuery({ queryKey: ['studio-options'], queryFn: () => api<Options>('/studio/options') });
  const [retried, setRetried] = useState<Record<number, number>>({});
  // While a video is being made, ask again every 5 seconds so it turns to Ready by itself.
  const jobs = useQuery({
    queryKey: ['studio-jobs'],
    queryFn: () => api<Job[]>('/studio/jobs'),
    refetchInterval: (q) => (q.state.data?.some((j) => inProgress(j, retried[j.id])) ? 5000 : false),
  });
  const [pulled, setPulled] = useState(false);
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
    onSuccess: (_, { id, action }) => {
      if (action === 'retry') setRetried((r) => ({ ...r, [id]: Date.now() }));
      qc.invalidateQueries({ queryKey: ['studio-jobs'] });
    },
    onError: (e) => notify('Action failed', errorMessage(e)),
  });

  return (
    <Screen
      header={<Header back={false} eyebrow="AUTONOMOUS AD FACTORY" title="Marketing Studio" subtitle="AI video & drone stitcher" />}
      refreshing={pulled}
      onRefresh={() => {
        setPulled(true);
        jobs.refetch().finally(() => setPulled(false));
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
          <Button title="Render videos" icon="sparkles" loading={start.isPending} disabled={!chosen.length} onPress={() => start.mutate()} />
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
          {inProgress(j, retried[j.id]) ? (
            <Txt size={12} color={colors.muted}>
              Making your video. This updates by itself; you can leave this screen.
            </Txt>
          ) : null}
          <View style={{ gap: 6 }}>
            {j.outputs.map((o) => {
              const url = o.share_url ?? o.url;
              return (
                <Row key={o.id} gap={8} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Txt size={13} style={{ flex: 1 }}>
                    {o.format}
                  </Txt>
                  {o.status === 'ready' && url ? (
                    <>
                      <MediaAction icon="play-circle-outline" label={`Play ${o.format}`} onPress={() => playMedia(url)} />
                      <MediaAction
                        icon="share-social-outline"
                        label={`Share ${o.format}`}
                        onPress={() => shareMedia(url, `${o.format} · ${j.language}`)}
                      />
                    </>
                  ) : (
                    <Chip label={j.simulated && o.status === 'ready' ? 'demo' : o.status} tone={j.simulated && o.status === 'ready' ? 'grey' : tone(o.status)} />
                  )}
                </Row>
              );
            })}
          </View>
          {j.simulated ? (
            <Txt size={12} color={colors.amber}>
              Demo job: no video was made, because AI rendering is off on the server. Ask your admin to turn it on, then render again.
            </Txt>
          ) : null}
          {j.status === 'failed' ? (
            <Button title="Retry" kind="secondary" small onPress={() => act.mutate({ id: j.id, action: 'retry' })} />
          ) : j.simulated && !j.all_ready ? (
            <Button title="Finish next format (demo)" kind="ghost" small onPress={() => act.mutate({ id: j.id, action: 'advance' })} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

/** A labelled icon button for Play / Share on a finished video. */
function MediaAction({ icon, label, onPress }: { icon: 'play-circle-outline' | 'share-social-outline'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.lightBlue }}>
      <Ionicons name={icon} size={18} color={colors.blue} />
      <Txt size={12.5} weight="bold" color={colors.blueText}>
        {icon === 'play-circle-outline' ? 'Play' : 'Share'}
      </Txt>
    </Pressable>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
