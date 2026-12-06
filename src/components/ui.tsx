/**
 * The app's building blocks, styled like the Figma file:
 * navy header, white rounded cards, blue 52px buttons, chips, inputs, status steps and bottom sheets.
 * Screens are made by combining these.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { showDialog, toneFor, type DialogAction, type DialogTone } from '@/components/Dialog';
import { errorMessage } from '@/lib/api';
import { initials } from '@/lib/format';
import { colors, fonts, radius } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ------------------------------------------------------------------ text */

interface TxtProps {
  children: ReactNode;
  size?: number;
  weight?: 'regular' | 'semibold' | 'bold' | 'display';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  onPress?: () => void;
}

export function Txt({ children, size = 13.5, weight = 'regular', color = colors.navy, style, numberOfLines, onPress }: TxtProps) {
  return (
    <Text
      onPress={onPress}
      numberOfLines={numberOfLines}
      style={[{ fontFamily: fonts[weight], fontSize: size, color, lineHeight: Math.round(size * 1.35) }, style]}>
      {children}
    </Text>
  );
}

/** Small uppercase section label, e.g. "BUYER CONTEXT". */
export function Label({ children, color = colors.muted, style }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  return (
    <Txt size={11} weight="bold" color={color} style={[{ letterSpacing: 0.9, textTransform: 'uppercase' }, style]}>
      {children}
    </Txt>
  );
}

/* ---------------------------------------------------------------- layout */

interface HeaderProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children?: ReactNode;
}

/** Navy header at the top of every screen. */
export function Header({ title, eyebrow, subtitle, back = true, right, children }: HeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      {(back || right) && (
        <View style={styles.headerTop}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.backBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.white} />
            </Pressable>
          ) : (
            <View />
          )}
          {right}
        </View>
      )}
      {eyebrow ? <Label color={colors.sky}>{eyebrow}</Label> : null}
      <Txt size={26} weight="display" color={colors.white} style={{ lineHeight: 33 }}>
        {title}
      </Txt>
      {subtitle ? (
        <Txt size={13} color={colors.sky}>
          {subtitle}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}

interface ScreenProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  gap?: number;
}

/** A full screen: header, scrolling body and an optional bottom action bar. */
export function Screen({ children, header, footer, scroll = true, refreshing, onRefresh, gap = 12 }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[styles.body, { gap }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.body, { flex: 1, gap }]}>{children}</View>
  );
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      {body}
      {footer ? <View style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Row({ children, gap = 8, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

interface CardProps {
  children: ReactNode;
  label?: string;
  tone?: 'white' | 'ice' | 'green' | 'red' | 'amber' | 'blue';
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  gap?: number;
}

const toneStyle: Record<string, [string, string, string]> = {
  // background, border, label colour
  white: [colors.white, colors.line, colors.muted],
  ice: [colors.ice, colors.blue, colors.blueText],
  blue: [colors.lightBlue, colors.blue, colors.blueText],
  green: [colors.greenBg, colors.greenBg, colors.green],
  red: [colors.redBg, colors.redBg, colors.red],
  amber: [colors.amberBg, colors.amberBg, colors.amber],
};

export function Card({ children, label, tone = 'white', style, onPress, gap = 10 }: CardProps) {
  const [bg, border, lc] = toneStyle[tone];
  const content = (
    <>
      {label ? <Label color={lc}>{label}</Label> : null}
      {children}
    </>
  );
  const s = [styles.card, { backgroundColor: bg, borderColor: border, gap }, style];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}>
        {content}
      </Pressable>
    );
  return <View style={s}>{content}</View>;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.divider }} />;
}

/** Key / value row, e.g. "Budget   ₹80L–1Cr". */
export function KV({ k, v, color }: { k: string; v: ReactNode; color?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }} gap={16}>
      <Txt color={colors.muted} size={13}>
        {k}
      </Txt>
      {typeof v === 'string' || typeof v === 'number' ? (
        <Txt weight="semibold" size={13} color={color} style={{ flexShrink: 1, textAlign: 'right' }}>
          {v}
        </Txt>
      ) : (
        v
      )}
    </Row>
  );
}

/* ---------------------------------------------------------------- inputs */

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'whatsapp' | 'ghost' | 'green';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  flex?: boolean;
  style?: StyleProp<ViewStyle>;
}

const buttonColors: Record<ButtonKind, [string, string, string | null]> = {
  primary: [colors.blue, colors.white, null],
  secondary: [colors.white, colors.blueText, colors.blue],
  danger: [colors.white, colors.red, '#FCA5A5'],
  whatsapp: [colors.greenSolid, colors.white, null],
  ghost: [colors.lightBlue, colors.blueText, null],
  green: [colors.green, colors.white, null],
};

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, small, flex, style }: ButtonProps) {
  const [bg, fg, border] = buttonColors[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: border ?? bg,
          height: small ? 40 : 52,
          opacity: off ? 0.5 : pressed ? 0.85 : 1,
        },
        flex && { flex: 1 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Txt weight="bold" size={small ? 12.5 : 13.5} color={fg}>
        {title}
      </Txt>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color = colors.white, bg = colors.blue, size = 36, label }: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}>
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </Pressable>
  );
}

type ChipTone = 'blue' | 'green' | 'grey' | 'amber' | 'red';
const chipColors: Record<ChipTone, [string, string]> = {
  blue: [colors.ice, colors.blueText],
  green: [colors.greenBg, colors.green],
  grey: [colors.grey, colors.greyText],
  amber: [colors.amberBg, colors.amber],
  red: [colors.redBg, colors.red],
};

/** Small status badge. */
export function Chip({ label, tone = 'blue' }: { label: string; tone?: ChipTone }) {
  const [bg, fg] = chipColors[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.chip, paddingVertical: 3, paddingHorizontal: 9, alignSelf: 'flex-start' }}>
      <Txt size={11} weight="bold" color={fg}>
        {label}
      </Txt>
    </View>
  );
}

/** Row of tappable options (one or many selected). */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T | T[] | null | undefined;
  onChange: (v: T) => void;
}) {
  const isOn = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <Row wrap gap={6}>
      {options.map((o) => {
        const on = isOn(o.value) && !o.disabled;
        if (o.disabled)
          return (
            <View key={String(o.value)} accessible aria-disabled accessibilityLabel={`${o.label}, not available`} style={{ paddingVertical: 8, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.bg }}>
              <Txt size={12.5} weight="bold" color={colors.placeholder} style={{ textDecorationLine: 'line-through' }}>
                {o.label}
              </Txt>
            </View>
          );
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 11,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: on ? colors.navy : colors.line,
              backgroundColor: on ? colors.navy : colors.white,
            }}>
            <Txt size={12.5} weight="bold" color={on ? colors.white : colors.navy}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </Row>
  );
}

/** Two or three equal-width options, e.g. Plot | Apartment. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segment, on && { backgroundColor: colors.navy }]}>
            <Txt size={12.5} weight="bold" color={on ? colors.white : colors.navy}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

interface FieldProps {
  label?: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  hint?: string;
  icon?: IconName;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  secure?: boolean;
  autoFocus?: boolean;
  right?: ReactNode;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  style?: StyleProp<ViewStyle>;
  /** Shown in red under the field (instead of the hint), with a red border. */
  error?: string | null;
  /** Shown in amber under the field (instead of the hint), e.g. "Already a lead". Ignored when there is an error. */
  warning?: ReactNode;
  onBlur?: () => void;
}

export function Field({ label, value, onChangeText, placeholder, hint, icon, keyboardType, multiline, secure, autoFocus, right, maxLength, autoCapitalize, style, error, warning, onBlur }: FieldProps) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? (
        <Txt size={12} weight="bold">
          {label}
        </Txt>
      ) : null}
      <View style={[styles.input, multiline && { height: 84, alignItems: 'flex-start', paddingTop: 10 }, error ? { borderColor: colors.red } : warning ? { borderColor: '#F59E0B' } : null]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          keyboardType={keyboardType}
          multiline={multiline}
          secureTextEntry={secure}
          autoFocus={autoFocus}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          onBlur={onBlur}
          style={[styles.inputText, multiline && { height: 64, textAlignVertical: 'top' }]}
        />
        {right}
      </View>
      {error ? (
        <Row gap={5} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="alert-circle" size={14} color={colors.red} style={{ marginTop: 1 }} />
          <Txt size={11.5} weight="semibold" color={colors.red} style={{ flex: 1 }}>
            {error}
          </Txt>
        </Row>
      ) : warning ? (
        warning
      ) : hint ? (
        <Txt size={11.5} color={colors.muted}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

/** Tappable row that opens a picker, e.g. "Driver · Ramesh K.  ›". */
export function PickerRow({ icon, title, subtitle, onPress, right }: { icon?: IconName; title: string; subtitle?: string; onPress?: () => void; right?: ReactNode }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pickerRow, pressed && { opacity: 0.85 }]}>
      {icon ? <Ionicons name={icon} size={20} color={colors.blue} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">{title}</Txt>
        {subtitle ? (
          <Txt size={12} color={colors.muted}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
      <Ionicons name="chevron-forward" size={18} color={colors.blueText} />
    </Pressable>
  );
}

export function Toggle({ label, subtitle, value, onChange }: { label: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">{label}</Txt>
        {subtitle ? (
          <Txt size={12} color={colors.muted}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.switch, { backgroundColor: value ? colors.blue : colors.grey, alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <View style={styles.knob} />
      </View>
    </Pressable>
  );
}

export function Radio({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: on ? 6 : 1.5,
        borderColor: on ? colors.blue : colors.placeholder,
        backgroundColor: colors.white,
      }}
    />
  );
}

/* ----------------------------------------------------------- data views */

export function Avatar({ name, size = 40 }: { name?: string | null; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.lightBlue, alignItems: 'center', justifyContent: 'center' }}>
      <Txt size={13} weight="bold" color={colors.blueText}>
        {initials(name)}
      </Txt>
    </View>
  );
}

/** Vertical status steps with done / now / to-do dots. */
export function Steps({ steps, times }: { steps: { label: string; state: string }[]; times?: (string | undefined)[] }) {
  return (
    <View style={{ gap: 2 }}>
      {steps.map((s, i) => {
        const done = s.state === 'done';
        const now = s.state === 'now';
        return (
          <Row key={`${s.label}-${i}`} gap={12} style={{ paddingVertical: 6 }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? colors.greenSolid : now ? colors.blue : colors.white,
                borderWidth: done || now ? 0 : 1.5,
                borderColor: colors.placeholder,
              }}>
              {done ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
            </View>
            <Txt weight={done || now ? 'bold' : 'regular'} color={done || now ? colors.navy : colors.muted} style={{ flex: 1 }}>
              {s.label}
            </Txt>
            {times?.[i] ? (
              <Txt size={12} color={colors.muted}>
                {times[i]}
              </Txt>
            ) : null}
          </Row>
        );
      })}
    </View>
  );
}

/** Thin progress bar made of one segment per step. */
export function StepBar({ steps }: { steps: { state: string }[] }) {
  return (
    <Row gap={4}>
      {steps.map((s, i) => (
        <View
          key={i}
          style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: s.state === 'done' ? colors.green : s.state === 'now' ? colors.blue : colors.grey }}
        />
      ))}
    </Row>
  );
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 10 }}>
      <ActivityIndicator color={colors.blue} />
      <Txt color={colors.muted}>{text}</Txt>
    </View>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Card tone="red">
      <Row gap={8} style={{ alignItems: 'flex-start' }}>
        <Ionicons name="alert-circle" size={18} color={colors.red} />
        <Txt color={colors.red} style={{ flex: 1 }}>
          {errorMessage(error)}
        </Txt>
      </Row>
      {onRetry ? <Button title="Try again" kind="danger" small onPress={onRetry} /> : null}
    </Card>
  );
}

export function Empty({ text, icon = 'file-tray-outline' }: { text: string; icon?: IconName }) {
  return (
    <View style={{ padding: 28, alignItems: 'center', gap: 8 }}>
      <Ionicons name={icon} size={28} color={colors.placeholder} />
      <Txt color={colors.muted} style={{ textAlign: 'center' }}>
        {text}
      </Txt>
    </View>
  );
}

/* ---------------------------------------------------------------- sheet */

/** Bottom sheet over a dimmed screen (driver picker, WhatsApp preview, filters). */
export function Sheet({ visible, onClose, title, subtitle, children }: { visible: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.dim} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
        <View style={styles.grabber} />
        <Txt size={20} weight="display">
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={12.5} color={colors.muted}>
            {subtitle}
          </Txt>
        ) : null}
        <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 10, paddingTop: 4 }}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------- feedback */

/**
 * Show a message in the app's dialog (same look on phones and the web preview).
 * The tone (red error, amber check, green success) is guessed from the title; pass `tone` to choose it,
 * and `actions` to offer a fix right in the dialog (e.g. "Use ₹50,000").
 */
export function notify(title: string, message?: string, opts: { tone?: DialogTone; actions?: DialogAction[] } = {}) {
  showDialog({ title, message, tone: opts.tone ?? toneFor(title), actions: opts.actions });
}

/** Ask before an action that can't be undone. "No" is on the left; the action button is red by default. */
export function confirm(title: string, message: string, onYes: () => void, yesLabel = 'Yes', opts: { tone?: DialogTone; noLabel?: string } = {}) {
  const tone = opts.tone ?? 'danger';
  showDialog({
    title,
    message,
    tone,
    dismissable: true,
    actions: [
      { label: opts.noLabel ?? 'No', kind: 'secondary' },
      { label: yesLabel, kind: tone === 'danger' ? 'danger' : 'primary', onPress: onYes },
    ],
  });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { backgroundColor: colors.navy, paddingHorizontal: 20, paddingBottom: 16, gap: 6 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  backBtn: { width: 36, height: 36, justifyContent: 'center', marginLeft: -6 },
  body: { padding: 16, paddingBottom: 28 },
  actionBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  card: { borderWidth: 1, borderRadius: radius.card, paddingVertical: 12, paddingHorizontal: 16 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.button,
    borderWidth: 1.5,
    paddingHorizontal: 14,
  },
  segmented: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.input,
  },
  inputText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.navy, paddingVertical: 0, outlineWidth: 0 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.lightBlue,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
  },
  switch: { width: 46, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  dim: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.grey, marginBottom: 4 },
});
