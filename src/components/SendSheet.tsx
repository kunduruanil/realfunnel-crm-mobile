/**
 * Sending from the rep's own phone: open WhatsApp, a mail app or the SMS app with the message typed in, then ask
 * whether it was sent. The server can't send or see these messages, so only a "yes" is saved in the lead's chat
 * history. When the phone says the message was sent (iPhone mail and SMS), it is saved without asking; when the
 * rep cancelled in the composer, nothing is asked or saved.
 */
import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/lib/api';
import { compose } from '@/lib/compose';

import { Button, Sheet, Txt, notify } from './ui';

export interface Draft {
  text: string;
  /** `https://wa.me/...`, `mailto:...` or `sms:...`, as the API returns it. */
  url: string;
  /** App that opens: "WhatsApp", "Email" or "SMS". */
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

  async function save(d: Draft) {
    setSaving(true);
    try {
      await d.onSent();
      setDraft(null);
    } catch (e) {
      setDraft(null);
      notify('Could not save the message', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function send(d: Draft) {
    let result;
    try {
      result = await compose(d.url, d.text);
    } catch {
      notify(`Could not open ${d.app ?? 'WhatsApp'}`, 'Check that the app is installed on this phone.');
      return;
    }
    if (result === 'cancelled') return;
    if (result === 'sent') {
      await save(d);
      return;
    }
    setDraft(d);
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
      <Button title="Yes, I sent it" kind="whatsapp" loading={saving} onPress={() => draft && save(draft)} />
      <Button title="Not sent" kind="ghost" onPress={() => setDraft(null)} />
    </Sheet>
  );

  return { send, sheet };
}
