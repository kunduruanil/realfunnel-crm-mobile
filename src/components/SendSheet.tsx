/**
 * Sending from the rep's own phone: open WhatsApp, email or SMS with the message typed in, then ask whether it was
 * sent. The server can't send or see these messages, so only a "yes" is saved in the lead's chat history.
 */
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { errorMessage } from '@/lib/api';

import { Button, Sheet, Txt, notify } from './ui';

export interface Draft {
  text: string;
  url: string;
  /** App that opens: "WhatsApp", "email" or "SMS". */
  app?: string;
  /** Buyer's name, for the question. */
  to?: string;
  /** Save the message after the rep confirms. */
  onSent: () => Promise<unknown>;
}

/** `send(draft)` opens the app and then the question; render `sheet` once in the screen. */
export function useSend() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  async function send(d: Draft) {
    try {
      await Linking.openURL(d.url);
    } catch {
      notify(`Could not open ${d.app ?? 'WhatsApp'}`, 'Check that the app is installed on this phone.');
      return;
    }
    setDraft(d);
  }

  async function confirmSent() {
    if (!draft) return;
    setSaving(true);
    try {
      await draft.onSent();
      setDraft(null);
    } catch (e) {
      setDraft(null);
      notify('Could not save the message', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const sheet = (
    <Sheet
      visible={!!draft}
      onClose={() => setDraft(null)}
      title="Did you send it?"
      subtitle={`${draft?.app ?? 'WhatsApp'} opened with this message for ${draft?.to ?? 'the buyer'}. It goes only when you tap send there.`}>
      <View style={{ backgroundColor: '#ECE5DD', borderRadius: 16, padding: 14 }}>
        <View style={{ backgroundColor: '#DCF8C6', borderRadius: 12, padding: 12 }}>
          <Txt color="#111B21">{draft?.text}</Txt>
        </View>
      </View>
      <Button title="Yes, I sent it" kind="whatsapp" loading={saving} onPress={confirmSent} />
      <Button title="Not sent" kind="ghost" onPress={() => setDraft(null)} />
    </Sheet>
  );

  return { send, sheet };
}
