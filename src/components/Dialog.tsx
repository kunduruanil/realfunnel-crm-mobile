/**
 * In-app dialog that replaces the plain system alert: a centred card with a coloured icon badge, a short title,
 * the explanation and up to two buttons. Looks the same on Android, iOS and the web preview.
 *
 * Mount <DialogHost /> once (src/app/_layout.tsx). Anywhere else call showDialog(), or the notify() / confirm()
 * helpers in ui.tsx, which pick the tone from the title so every existing message gets the new look.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ComponentProps } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/lib/theme';

export type DialogTone = 'error' | 'warning' | 'success' | 'info' | 'danger';

export interface DialogAction {
  label: string;
  onPress?: () => void;
  /** primary = filled in the tone's colour; secondary = outlined; danger = filled red. */
  kind?: 'primary' | 'secondary' | 'danger';
}

export interface DialogOptions {
  title: string;
  message?: string;
  tone?: DialogTone;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Buttons, left to right (stacked when labels are long). Default: one "OK". */
  actions?: DialogAction[];
  /** Tapping outside closes the dialog (default true when there is a single button). */
  dismissable?: boolean;
}

const TONES: Record<DialogTone, { bg: string; fg: string; solid: string; icon: DialogOptions['icon'] }> = {
  error: { bg: colors.redBg, fg: colors.red, solid: colors.red, icon: 'close-circle' },
  danger: { bg: colors.redBg, fg: colors.red, solid: colors.red, icon: 'alert-circle' },
  warning: { bg: colors.amberBg, fg: colors.amber, solid: colors.navy, icon: 'warning' },
  success: { bg: colors.greenBg, fg: colors.green, solid: colors.greenSolid, icon: 'checkmark-circle' },
  info: { bg: colors.ice, fg: colors.blueText, solid: colors.blue, icon: 'information-circle' },
};

/** Guess the tone from the wording, so the 40 existing notify() calls need no change. */
export function toneFor(title: string): DialogTone {
  const t = title.toLowerCase();
  if (/could not|couldn.t|failed|error|can.t reach/.test(t)) return 'error';
  if (/\b(sent|saved|done|booked|paid|confirmed)\b/.test(t)) return 'success';
  return 'warning';
}

type Listener = (d: DialogOptions | null) => void;
let listener: Listener | null = null;
const queue: DialogOptions[] = [];
let showing = false;

/** Show a dialog. If one is already open, this one waits its turn. */
export function showDialog(d: DialogOptions) {
  queue.push(d);
  if (!showing) next();
}

function next() {
  const d = queue.shift() ?? null;
  showing = !!d;
  listener?.(d);
}

/** Renders the dialog that is currently showing. Mount once, near the root. */
export function DialogHost() {
  const [d, setD] = useState<DialogOptions | null>(null);
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    listener = setD;
    if (showing && !d) next();
    return () => {
      listener = null;
    };
  }, [d]);

  useEffect(() => {
    if (!d) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
    const tone = d.tone ?? 'info';
    if (Platform.OS !== 'web') {
      const type =
        tone === 'success' ? Haptics.NotificationFeedbackType.Success : tone === 'warning' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Error;
      if (tone !== 'info') Haptics.notificationAsync(type).catch(() => {});
    }
  }, [d, fade]);

  if (!d) return null;
  const tone = TONES[d.tone ?? 'info'];
  const actions = d.actions?.length ? d.actions : [{ label: 'OK', kind: 'primary' as const }];
  const dismissable = d.dismissable ?? actions.length === 1;
  const stack = actions.length > 2 || actions.some((a) => a.label.length > 14);

  const close = (a?: DialogAction) => {
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: Platform.OS !== 'web' }).start(() => {
      next();
      a?.onPress?.();
    });
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => {
        if (dismissable) close();
      }} statusBarTranslucent>
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => {
            if (dismissable) close();
          }}
          accessibilityLabel="Close" />
        <Animated.View
          testID="app-dialog"
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={[styles.card, { transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
          <View style={[styles.badge, { backgroundColor: tone.bg }]}>
            <Ionicons name={d.icon ?? tone.icon} size={30} color={tone.fg} />
          </View>
          <Text style={styles.title}>{d.title}</Text>
          {d.message ? <Text style={styles.message}>{d.message}</Text> : null}
          <View style={[styles.actions, stack && { flexDirection: 'column-reverse' }]}>
            {actions.map((a, i) => {
              const kind = a.kind ?? (i === actions.length - 1 ? 'primary' : 'secondary');
              const fill = kind === 'danger' ? colors.red : kind === 'primary' ? tone.solid : colors.white;
              return (
                <Pressable
                  key={a.label}
                  accessibilityRole="button"
                  onPress={() => close(a)}
                  style={({ pressed }) => [
                    styles.btn,
                    !stack && { flex: 1 },
                    { backgroundColor: fill, borderColor: kind === 'secondary' ? colors.line : fill },
                    pressed && { opacity: 0.85 },
                  ]}>
                  <Text style={[styles.btnText, { color: kind === 'secondary' ? colors.navy : colors.white }]}>{a.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11,43,91,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.white,
    borderRadius: 22,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 16,
    alignItems: 'center',
    shadowColor: '#0B2B5B',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  badge: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontFamily: fonts.display, fontSize: 19, color: colors.navy, textAlign: 'center' },
  message: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center', marginTop: 6 },
  actions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 20 },
  btn: { height: 48, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnText: { fontFamily: fonts.bold, fontSize: 15 },
});
