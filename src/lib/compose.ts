/**
 * Open the phone's own app with a message typed in: WhatsApp (wa.me link), any mail app, or the SMS app.
 *
 * Email and SMS go through the native composers (expo-mail-composer, expo-sms) instead of a bare `mailto:` or
 * `sms:` link: on Android 11+ a bare link often finds no app, and the composers also say on iPhone whether the
 * message was sent. If neither the composer nor the link works, the system share sheet opens with the text so the
 * rep can still pick any app.
 */
import * as MailComposer from 'expo-mail-composer';
import * as SMS from 'expo-sms';
import { Linking, Platform, Share } from 'react-native';

/** What we know after the app closed: sent (iPhone tells us), cancelled, or unknown (Android never tells). */
export type ComposeResult = 'sent' | 'cancelled' | 'unknown';

/** Split `scheme:target?key=value&...` into the target and decoded query values. */
export function parseLink(url: string, scheme: string): { target: string; params: Record<string, string> } {
  const rest = url.slice(scheme.length + 1);
  const q = rest.indexOf('?');
  const target = decodeURIComponent(q < 0 ? rest : rest.slice(0, q));
  const params: Record<string, string> = {};
  if (q >= 0) {
    for (const part of rest.slice(q + 1).split('&')) {
      const eq = part.indexOf('=');
      if (eq > 0) params[part.slice(0, eq).toLowerCase()] = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' '));
    }
  }
  return { target, params };
}

/** Last resort: the system share sheet with the text, so any installed app can send it. */
async function shareSheet(text: string, title?: string): Promise<ComposeResult> {
  const r = await Share.share({ message: text, title }, { subject: title, dialogTitle: title });
  return r.action === Share.dismissedAction ? 'cancelled' : 'unknown';
}

async function email(url: string, text: string): Promise<ComposeResult> {
  const { target, params } = parseLink(url, 'mailto');
  const subject = params.subject;
  const body = params.body ?? text;
  if (await MailComposer.isAvailableAsync().catch(() => false)) {
    const r = await MailComposer.composeAsync({ recipients: target ? target.split(',') : [], subject, body });
    if (r.status === MailComposer.MailComposerStatus.SENT) return 'sent';
    if (r.status === MailComposer.MailComposerStatus.CANCELLED || r.status === MailComposer.MailComposerStatus.SAVED) return 'cancelled';
    return 'unknown';
  }
  try {
    await Linking.openURL(url);
    return 'unknown';
  } catch {
    return shareSheet(target ? `To: ${target}\n\n${body}` : body, subject);
  }
}

async function sms(url: string, text: string): Promise<ComposeResult> {
  const { target, params } = parseLink(url, 'sms');
  const body = params.body ?? text;
  if (await SMS.isAvailableAsync().catch(() => false)) {
    const r = await SMS.sendSMSAsync(target ? [target] : [], body);
    return r.result === 'sent' ? 'sent' : r.result === 'cancelled' ? 'cancelled' : 'unknown';
  }
  try {
    // iPhone's Messages app reads the text after "&body=", Android after "?body=".
    await Linking.openURL(Platform.OS === 'ios' ? url.replace('?body=', '&body=') : url);
    return 'unknown';
  } catch {
    return shareSheet(body);
  }
}

/**
 * Open the right app for `url` (`https://wa.me/...`, `mailto:...` or `sms:...`) with `text` typed in.
 *
 * Throws only when a WhatsApp or other link cannot be opened at all.
 */
export async function compose(url: string, text: string): Promise<ComposeResult> {
  const lower = url.toLowerCase();
  if (lower.startsWith('mailto:')) return email(url, text);
  if (lower.startsWith('sms:') || lower.startsWith('smsto:')) return sms(lower.startsWith('smsto:') ? `sms:${url.slice(6)}` : url, text);
  await Linking.openURL(url);
  return 'unknown';
}
