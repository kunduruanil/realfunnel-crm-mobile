/**
 * Play and share Marketing Studio videos and photos.
 *
 * The API gives each finished video and upload a permanent link (`/public/studio/<token>`) that opens the file kept in
 * the organization's S3 bucket, so it can be played and shared any time, by any rep of the venture.
 */
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, Share } from 'react-native';

import { notify } from '@/components/ui';

/** Open the video or photo in the in-app browser (plays MP4 inline); falls back to the phone's browser. */
export async function playMedia(url: string) {
  try {
    if (Platform.OS === 'web') window.open(url, '_blank');
    else await WebBrowser.openBrowserAsync(url);
  } catch {
    Linking.openURL(url).catch(() => notify('Could not open the file', 'Try again in a moment.'));
  }
}

/** Open the phone's Share menu with the link, so the rep picks WhatsApp, Instagram, email or any other app. */
export async function shareMedia(url: string, title: string, text?: string) {
  const message = `${text ?? title}\n${url}`;
  try {
    // iPhone shares `url` as a link card when given separately; Android reads only `message`.
    await Share.share(Platform.OS === 'ios' ? { message: text ?? title, url, title } : { message, title }, { subject: title, dialogTitle: title });
  } catch {
    notify('Could not share', 'Try again in a moment.');
  }
}
