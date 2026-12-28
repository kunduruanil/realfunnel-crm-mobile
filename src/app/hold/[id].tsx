/**
 * Hold Confirmed: status, digital receipt, token payment link, mark token paid, booking form signed on paper, release.
 * GET /holds/{id}, /holds/{id}/receipt, /holds/{id}/share; POST /holds/{id}/send-link|check-payment|payment|cancel;
 * POST and DELETE /holds/{id}/booking-form
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { useSend } from '@/components/SendSheet';
import { Button, Card, Chip, ErrorBox, Field, Header, KV, Loading, Screen, Txt, confirm, notify } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { dayTime, inr, rupees } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Hold, Receipt } from '@/lib/types';

const statusTone = (s: string) => (s === 'paid' || s === 'confirmed' ? 'green' : s === 'pending_payment' ? 'amber' : s === 'cancelled' || s === 'expired' ? 'red' : 'blue');

export default function HoldScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const hold = useQuery({ queryKey: ['hold', id], queryFn: () => api<Hold>(`/holds/${id}`) });
  const receipt = useQuery({ queryKey: ['receipt', id], queryFn: () => api<Receipt>(`/holds/${id}/receipt`) });
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const { send, sheet } = useSend();
  const h = hold.data;

  /** Open WhatsApp with the hold details or receipt (`share`), or with the token payment link (`link`). */
  async function share(what: 'share' | 'link') {
    if (!h) return;
    setBusy(what);
    try {
      const r = await (what === 'link'
        ? api<{ text: string; whatsapp_url: string }>(`/holds/${id}/send-link`, { method: 'POST' })
        : api<{ text: string; whatsapp_url: string }>(`/holds/${id}/share`));
      if (what === 'link') qc.invalidateQueries({ queryKey: ['hold', id] });
      await send({
        text: r.text,
        url: r.whatsapp_url,
        to: h.lead.name,
        onSent: async () => {
          await api(`/leads/${h.lead.id}/messages`, { method: 'POST', body: { text: r.text } });
          qc.invalidateQueries({ queryKey: ['transcript', String(h.lead.id)] });
        },
      });
    } catch (e) {
      notify(what === 'link' ? 'Could not send the link' : 'Could not share on WhatsApp', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  /** Ask Razorpay whether the buyer paid the link. */
  async function checkPayment() {
    setBusy('check');
    try {
      const now = await api<Hold>(`/holds/${id}/check-payment`, { method: 'POST' });
      refresh();
      if (now.status === 'paid') notify('Token received', `${rupees(now.amount)} paid. You can send the receipt now.`, { tone: 'success' });
      else notify('Not paid yet', 'The buyer has not paid this link yet.', { tone: 'warning' });
    } catch (e) {
      notify('Could not check the payment', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const refresh = () => {
    for (const k of [['hold', id], ['receipt', id], ['plots'], ['home']]) qc.invalidateQueries({ queryKey: k });
    if (h) {
      qc.invalidateQueries({ queryKey: ['plot', String(h.plot.id)] });
      qc.invalidateQueries({ queryKey: ['lead', String(h.lead.id)] });
    }
  };

  async function run(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    try {
      await fn();
      refresh();
    } catch (e) {
      refresh(); // e.g. the buyer paid just before the hold was released
      notify('Action failed', errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const open = h && ['pending_payment', 'paid'].includes(h.status);

  return (
    <Screen
      header={
        <Header
          eyebrow="HOLD CONFIRMED"
          title={h?.plot.label ?? 'Hold'}
          subtitle={h ? `${h.lead.name} · ${h.plot.area_label} · ${inr(h.plot.price)}` : undefined}
        />
      }
      refreshing={hold.isRefetching}
      onRefresh={() => {
        hold.refetch();
        receipt.refetch();
      }}>
      {hold.isLoading ? <Loading /> : null}
      {hold.error ? <ErrorBox error={hold.error} onRetry={hold.refetch} /> : null}
      {h ? (
        <>
          <Card tone={h.status === 'paid' ? 'green' : 'amber'}>
            <Chip label={h.status.replace('_', ' ')} tone={statusTone(h.status)} />
            <Txt weight="bold">Token {rupees(h.amount)} · {h.payment_mode === 'upi_qr' ? 'UPI QR' : 'online payment'}</Txt>
            <Txt size={12.5} color={colors.muted}>
              Hold expires {dayTime(h.expires_at)}
              {h.paid_at ? ` · paid ${dayTime(h.paid_at)}` : ''}
            </Txt>
          </Card>
          {receipt.data ? (
            <Card label="Digital receipt">
              <KV k="Receipt no." v={receipt.data.receipt_no} />
              <KV k="Unit" v={receipt.data.plot} />
              <KV k="Buyer" v={receipt.data.buyer} />
              <KV k="Token" v={receipt.data.token} />
              <KV k="Allotment" v={receipt.data.allotment} />
              <KV k="Payment" v={receipt.data.payment} />
            </Card>
          ) : null}
          {h.status === 'pending_payment' ? (
            <Card label="Token payment link">
              <Button
                title={h.payment_link_url ? 'Send the link again on WhatsApp' : `Send ${rupees(h.amount)} payment link on WhatsApp`}
                icon="logo-whatsapp"
                small
                loading={busy === 'link'}
                onPress={() => share('link')}
              />
              {h.payment_issue ? (
                <Txt size={12} color={colors.amber}>
                  {h.payment_issue}
                </Txt>
              ) : null}
              {h.payment_link_url ? (
                <>
                  <Button title="Check payment" icon="refresh" kind="secondary" small loading={busy === 'check'} onPress={checkPayment} />
                  <Txt size={12.5} weight="bold" color={colors.blueText} onPress={() => Linking.openURL(h.payment_link_url!)}>
                    Open the payment link
                  </Txt>
                </>
              ) : null}
            </Card>
          ) : null}
          {open ? (
            <Button
              title={h.status === 'paid' ? 'Send receipt on WhatsApp' : 'Send hold details on WhatsApp'}
              icon="logo-whatsapp"
              kind="secondary"
              loading={busy === 'share'}
              onPress={() => share('share')}
            />
          ) : null}
          {h.status === 'pending_payment' ? (
            <Card label="Paid another way?">
              <Field value={ref} onChangeText={setRef} placeholder="UTR / payment reference" autoCapitalize="characters" />
              <Button
                title="Mark token paid"
                kind="green"
                small
                loading={busy === 'pay'}
                disabled={ref.trim().length < 3}
                onPress={() => run('pay', () => api(`/holds/${id}/payment`, { method: 'POST', body: { payment_ref: ref.trim() } }))}
              />
            </Card>
          ) : null}
          {h.status === 'paid' && h.booking_form ? (
            <Card label="Booking form" tone={h.booking_form.signed ? 'green' : undefined}>
              {h.booking_form.signed ? (
                <>
                  <Txt weight="bold">
                    Signed{h.booking_form.signed_at ? ` on paper · ${dayTime(h.booking_form.signed_at)}` : ''}
                  </Txt>
                  {h.booking_form.signed_at ? (
                    <Button
                      title="Undo"
                      kind="ghost"
                      small
                      loading={busy === 'unsign'}
                      onPress={() =>
                        confirm('Undo the signed booking form?', `${h.lead.name} goes back to the token stage.`, () => run('unsign', () => api(`/holds/${id}/booking-form`, { method: 'DELETE' })), 'Undo')
                      }
                    />
                  ) : null}
                </>
              ) : (
                <>
                  <Txt size={12.5} color={colors.muted}>
                    Use the builder’s own printed form. Record it here once the buyer and the builder have both signed.
                  </Txt>
                  <Button
                    title="Signed on paper"
                    icon="create-outline"
                    small
                    loading={busy === 'sign'}
                    onPress={() =>
                      confirm(
                        'Have both signed the booking form?',
                        `${h.lead.name} moves to Closed. Nothing is sent to the buyer.`,
                        () => run('sign', () => api(`/holds/${id}/booking-form`, { method: 'POST' })),
                        'Both signed',
                        { tone: 'success' },
                      )
                    }
                  />
                </>
              )}
            </Card>
          ) : null}
          {open ? (
            <Button
              title="Release hold"
              kind="danger"
              small
              loading={busy === 'cancel'}
              onPress={() =>
                confirm(
                  h.status === 'paid' ? 'Release a paid hold?' : 'Release this hold?',
                  h.status === 'paid'
                    ? `${h.lead.name} has already paid the ${inr(h.amount)} token${h.payment_ref ? ` (ref ${h.payment_ref})` : ''}. ${h.plot.label} goes back on sale and the token must be refunded.`
                    : `${h.plot.label} goes back to available.`,
                  () => run('cancel', () => api(`/holds/${id}/cancel`, { method: 'POST' })),
                  h.status === 'paid' ? 'Release & refund' : 'Release',
                  { noLabel: 'Keep hold' },
                )
              }
            />
          ) : null}
          <Button title={`Open ${h.lead.name}`} kind="ghost" small onPress={() => router.push({ pathname: '/lead/[id]', params: { id: h.lead.id } })} />
          {sheet}
        </>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
