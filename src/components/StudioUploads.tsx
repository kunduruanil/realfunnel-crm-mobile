/**
 * Marketing Studio uploads: site progress photos, client feedback and sales demo videos for the selected venture.
 * Renders are made from the venture's newest 10 uploads. Each upload is kept in S3: tap it to open, or share its link.
 * GET/POST /studio/context, DELETE /studio/context/{id}
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button, Card, ChoiceChips, Field, Row, Txt, confirm, notify } from '@/components/ui';
import { api, errorMessage, uploadForm } from '@/lib/api';
import { ago } from '@/lib/format';
import { playMedia, shareMedia } from '@/lib/media';
import { colors } from '@/lib/theme';

type Kind = 'site_progress' | 'client_feedback' | 'sales_demo' | 'other';

interface Upload {
  id: number;
  kind: Kind;
  note: string | null;
  file_name: string;
  content_type: string;
  url: string | null;
  share_url?: string | null;
  created_at: string;
}

const KINDS: { value: Kind; label: string }[] = [
  { value: 'site_progress', label: 'Site progress' },
  { value: 'client_feedback', label: 'Client feedback' },
  { value: 'sales_demo', label: 'Sales demo' },
  { value: 'other', label: 'Other' },
];
const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k.value, k.label])) as Record<Kind, string>;

/** File types the API accepts, by MIME type. */
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};
const MAX_MB = 200;

/** A file name the API will accept: keep the picked name when its extension is allowed, else name it from the type. */
function uploadName(a: ImagePicker.ImagePickerAsset, i: number): { name: string; type: string } {
  const type = a.mimeType && EXT[a.mimeType] ? a.mimeType : a.type === 'video' ? 'video/mp4' : 'image/jpeg';
  const picked = a.fileName ?? '';
  const ok = Object.values(EXT).some((e) => picked.toLowerCase().endsWith(`.${e}`));
  return { name: ok ? picked : `site-${Date.now()}-${i + 1}.${EXT[type]}`, type };
}

export function StudioUploads() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['studio-context'], queryFn: () => api<Upload[]>('/studio/context') });
  const [kind, setKind] = useState<Kind>('site_progress');
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async (assets: ImagePicker.ImagePickerAsset[]) => {
      // One request per file: the size limit applies to each file, and a failure keeps the ones already sent.
      for (const [i, a] of assets.entries()) {
        const { name, type } = uploadName(a, i);
        const label = assets.length > 1 ? `Uploading ${i + 1} of ${assets.length}` : 'Uploading';
        setProgress(label);
        const form = new FormData();
        if (Platform.OS === 'web' && a.file) form.append('files', a.file, name);
        // React Native sends a file from its uri when given { uri, name, type }.
        else form.append('files', { uri: a.uri, name, type } as unknown as Blob);
        form.append('kind', kind);
        if (note.trim()) form.append('note', note.trim());
        try {
          await uploadForm<Upload[]>('/studio/context', form, (share) => setProgress(`${label} · ${Math.round(share * 100)}%`));
        } catch (e) {
          throw new Error(i ? `${i} of ${assets.length} files were added. The next one failed: ${errorMessage(e)}` : errorMessage(e));
        }
      }
      return assets.length;
    },
    onSuccess: (count) => {
      setNote('');
      notify('Uploaded', `${count} ${count === 1 ? 'file' : 'files'} added. The next render uses them.`, { tone: 'success' });
    },
    onError: (e) => notify('Upload failed', errorMessage(e)),
    onSettled: () => {
      setProgress(null);
      qc.invalidateQueries({ queryKey: ['studio-context'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api(`/studio/context/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['studio-context'] }),
    onError: (e) => notify('Could not delete', errorMessage(e)),
  });

  function send(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets.length) return;
    const big = result.assets.find((a) => (a.fileSize ?? 0) > MAX_MB * 1024 * 1024);
    if (big) return notify('File too large', `${big.fileName ?? 'A file'} is over ${MAX_MB} MB. Pick a shorter video.`, { tone: 'warning' });
    upload.mutate(result.assets);
  }

  async function fromLibrary() {
    send(
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 0.8,
        // iOS: hand over JPEG and H.264 instead of HEIC/HEVC, which the server does not accept.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      }),
    );
  }

  async function fromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return notify('Camera not allowed', 'Allow camera access for RealFunnel in your phone settings to take site photos.', { tone: 'warning' });
    send(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 }));
  }

  const uploads = list.data ?? [];

  return (
    <Card label="Uploads for the video">
      <Txt size={12} color={colors.muted}>
        Add site progress photos, client feedback or sales demo videos. Renders use the newest 10 uploads of this venture.
      </Txt>
      <ChoiceChips options={KINDS} value={kind} onChange={setKind} />
      <Field label="What do they show?" value={note} onChangeText={setNote} placeholder="Optional, e.g. Tower B slab 7 done" maxLength={500} />
      <Row gap={8}>
        <Button title="Photos / videos" icon="images-outline" kind="secondary" small flex loading={upload.isPending} onPress={fromLibrary} />
        {Platform.OS !== 'web' ? <Button title="Take photo" icon="camera-outline" kind="secondary" small flex disabled={upload.isPending} onPress={fromCamera} /> : null}
      </Row>
      {progress ? (
        <Txt size={12.5} weight="bold" color={colors.blueText}>
          {progress}
        </Txt>
      ) : null}
      {list.error ? <Txt size={12} color={colors.red}>{errorMessage(list.error)}</Txt> : null}
      {list.data && !uploads.length ? (
        <Txt size={12.5} color={colors.muted}>
          No uploads yet.
        </Txt>
      ) : null}
      {uploads.slice(0, 12).map((u) => (
        <Row key={u.id} gap={10}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${u.file_name}`} disabled={!u.url} onPress={() => u.url && playMedia(u.url)}>
            {u.content_type.startsWith('image/') && u.url ? (
              <Image source={{ uri: u.url }} style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.line }} />
            ) : (
              <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="videocam-outline" size={20} color={colors.muted} />
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt size={13} weight="bold" numberOfLines={1}>
              {u.note || u.file_name}
            </Txt>
            <Txt size={11.5} color={colors.muted}>
              {KIND_LABEL[u.kind] ?? u.kind} · {ago(u.created_at)}
            </Txt>
          </View>
          {u.share_url ?? u.url ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Share ${u.file_name}`}
              hitSlop={10}
              onPress={() => shareMedia((u.share_url ?? u.url)!, u.note || KIND_LABEL[u.kind] || 'Site update')}>
              <Ionicons name="share-social-outline" size={18} color={colors.blue} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${u.file_name}`}
            hitSlop={10}
            onPress={() => confirm('Delete this upload?', 'It will not be used in new renders, and links already shared stop working. Finished videos are kept.', () => remove.mutate(u.id), 'Delete')}>
            <Ionicons name="trash-outline" size={18} color={colors.red} />
          </Pressable>
        </Row>
      ))}
    </Card>
  );
}
