import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useColors, useTones, type Tone } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';

// Mobile primitives. Copied from the Enterprise app's packages/ui-native/src/components.tsx
// (commit c0679c14) and re-themed: HRMS colour roles, HRMS status tones, Poppins.
// Changes: TextField takes a plain keyboard type instead of the Enterprise field-rules package;
// Badge shows the web's leading status dot.

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.line }, style]}>
      {children}
    </View>
  );
}

/** Status pill: tinted background, leading dot, label always shown (as the web's status cells). */
export function Badge({ tone, children }: { tone: Tone; children: string }) {
  const t = useTones()[tone];
  return (
    <View style={[s.badge, { backgroundColor: t.bg }]}>
      <View style={[s.badgeDot, { backgroundColor: t.fg }]} />
      <Text style={[s.badgeText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

export type ButtonVariant = 'primary' | 'outline' | 'danger' | 'dark';
export function Button({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  singleLine = false,
}: {
  label: string;
  /** An icon node from the app, drawn before the label. */
  icon?: (color: string) => ReactNode;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  busy?: boolean;
  singleLine?: boolean;
}) {
  const c = useColors();
  const tones = useTones();
  const bg =
    variant === 'primary'
      ? c.primary
      : variant === 'danger'
        ? tones.danger.bg
        : variant === 'dark'
          ? c.hero
          : c.surface;
  const fg =
    variant === 'primary' || variant === 'dark'
      ? c['on-primary']
      : variant === 'danger'
        ? tones.danger.fg
        : c.ink;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, borderColor: variant === 'outline' ? c.line : bg },
        pressed && variant === 'primary' && { backgroundColor: c['primary-hover'] },
        (pressed || off) && variant !== 'primary' && { opacity: 0.6 },
        off && { opacity: 0.5 },
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (icon?.(fg) ?? null)}
      <Text
        style={[type.button, { color: fg }]}
        {...(singleLine
          ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.8 }
          : {})}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  required = false,
  multiline = false,
  keyboardType = 'default',
  secureTextEntry = false,
  maxLength,
  right,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | undefined;
  hint?: string;
  required?: boolean;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  maxLength?: number;
  /** A control drawn inside the box on the right (the password eye). */
  right?: ReactNode;
} & Pick<
  TextInputProps,
  | 'placeholder'
  | 'autoFocus'
  | 'onSubmitEditing'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'autoComplete'
  | 'textContentType'
  | 'returnKeyType'
>) {
  const c = useColors();
  const tones = useTones();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <View
        style={[
          s.input,
          {
            borderColor: error ? tones.danger.fg : focused ? c.primary : c.input,
            backgroundColor: c.surface,
          },
          multiline && { minHeight: 96, alignItems: 'flex-start' },
        ]}
      >
        <TextInput
          {...rest}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline={multiline}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          {...(maxLength === undefined ? {} : { maxLength })}
          placeholderTextColor={c.subtle}
          style={[
            type.body,
            { flex: 1, color: c.ink, paddingVertical: 12 },
            multiline && { textAlignVertical: 'top' },
          ]}
        />
        {right}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: tones.danger.fg }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[type.caption, { color: c['ink-muted'] }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function ListItem({
  title,
  subtitle,
  meta,
  left,
  right,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | undefined;
  meta?: string | undefined;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const body = (
    <View style={[s.listItem, { borderColor: c.line, backgroundColor: c.surface }]}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.item, { color: c.ink }]}>{title}</Text>
        {subtitle ? <Text style={[type.meta, { color: c['ink-2'] }]}>{subtitle}</Text> : null}
        {meta ? <Text style={[type.caption, { color: c['ink-muted'] }]}>{meta}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Close" style={s.scrim} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[s.sheet, { backgroundColor: c.surface, borderColor: c.line }]}
        >
          <View style={[s.handle, { backgroundColor: c.line }]} />
          <Text accessibilityRole="header" style={[type.section, { color: c.ink }]}>
            {title}
          </Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Pill tabs on a tinted track (Upcoming / History, Leave / Payslip). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={[s.segTrack, { backgroundColor: c.muted }]}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.id)}
            style={[s.seg, on && { backgroundColor: c.surface, ...SHADOW_XS }]}
          >
            <Text style={[type.meta, { color: on ? c.ink : c['ink-muted'] }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A filter chip; selected is the dark (hero) fill, as the Enterprise chip convention. */
export function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        s.chip,
        selected
          ? { backgroundColor: c.hero, borderColor: c.hero }
          : { backgroundColor: c.surface, borderColor: c.line },
      ]}
    >
      <Text style={[type.meta, { color: selected ? '#ffffff' : c.ink }]}>{label}</Text>
    </Pressable>
  );
}

// ── Confirm ────────────────────────────────────────────────────────────────────────────────
// `await confirm({ title, body, confirmLabel, variant })` → true when confirmed.

export type ConfirmVariant = 'danger' | 'warning' | 'primary' | 'info';
export type ConfirmOptions = {
  title: string;
  body?: string | undefined;
  confirmLabel?: string | undefined;
  /** `null` hides Cancel (an info notice). */
  cancelLabel?: string | null | undefined;
  variant?: ConfirmVariant | undefined;
};

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  variant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmOptions & {
  open: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const c = useColors();
  const single = cancelLabel === null || variant === 'info';
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.dialogWrap}>
        <Pressable
          accessibilityLabel={single ? 'Close' : (cancelLabel ?? 'Cancel')}
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
        >
          <View style={[StyleSheet.absoluteFill, s.scrim]} />
        </Pressable>
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[s.dialog, { backgroundColor: c.surface, borderColor: c.line }]}
        >
          <Text accessibilityRole="header" style={[type.section, { color: c.ink, textAlign: 'center' }]}>
            {title}
          </Text>
          {body ? (
            <Text style={[type.body, { color: c['ink-2'], textAlign: 'center' }]}>{body}</Text>
          ) : null}
          <View style={s.dialogActions}>
            {single ? null : (
              <View style={s.dialogAction}>
                <Button label={cancelLabel ?? 'Cancel'} variant="outline" disabled={busy} singleLine onPress={onCancel} />
              </View>
            )}
            <View style={s.dialogAction}>
              <Button
                label={confirmLabel ?? (single ? 'OK' : 'Confirm')}
                variant={variant === 'danger' ? 'danger' : 'primary'}
                busy={busy}
                singleLine
                onPress={onConfirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Hosts `useConfirm()` for everything below it. Mount once, at the app root. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const confirm = useCallback<ConfirmFn>(
    (o) =>
      new Promise<boolean>((resolve) => {
        setPending((prev) => {
          prev?.resolve(false);
          return { ...o, resolve };
        });
      }),
    [],
  );
  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending ? <ConfirmDialog {...pending} open onConfirm={() => settle(true)} onCancel={() => settle(false)} /> : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const fn = useContext(ConfirmContext);
  if (!fn) throw new Error('useConfirm needs <ConfirmProvider> above it');
  return fn;
}

/** Placeholder cards while data loads. */
export function Skeleton({ height = 72, label }: { height?: number; label?: string }) {
  const c = useColors();
  const [o] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return (
    <Animated.View
      accessibilityLabel={label ?? 'Loading'}
      style={[s.skeleton, { height, backgroundColor: c.muted, opacity: o }]}
    />
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.card, s.empty, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text style={[type.item, { color: c.ink, textAlign: 'center' }]}>{title}</Text>
      {children ? (
        <Text style={[type.meta, { color: c['ink-muted'], textAlign: 'center' }]}>{children}</Text>
      ) : null}
      {action}
    </View>
  );
}

/** An error card with an optional Retry. */
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTones().danger;
  return (
    <View accessibilityRole="alert" style={[s.card, { backgroundColor: t.bg, borderColor: t.bg }]}>
      <Text style={[type.bodyMedium, { color: t.fg }]}>{message}</Text>
      {onRetry ? <Button label="Retry" variant="outline" onPress={onRetry} /> : null}
    </View>
  );
}

// ── Toast ──────────────────────────────────────────────────────────────────────────────────
type ToastItem = { id: number; text: string; tone: 'success' | 'danger' | 'info' };
const ToastContext = createContext<(text: string, tone?: ToastItem['tone']) => void>(() => {});

/** One message at a time near the bottom, announced, gone after 3 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const c = useColors();
  const tones = useTones();
  const [item, setItem] = useState<ToastItem | null>(null);
  const seq = useRef(0);
  const show = useCallback((text: string, tone: ToastItem['tone'] = 'success') => {
    seq.current += 1;
    setItem({ id: seq.current, text, tone });
  }, []);
  useEffect(() => {
    if (!item) return;
    const t = setTimeout(() => setItem((x) => (x?.id === item.id ? null : x)), 3000);
    return () => clearTimeout(t);
  }, [item]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {item ? (
        <View
          pointerEvents="none"
          accessible
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[s.toast, { backgroundColor: c.hero }]}
        >
          <View style={[s.badgeDot, { backgroundColor: tones[item.tone].fg, width: 8, height: 8 }]} />
          <Text style={[type.meta, { color: '#ffffff', flex: 1 }]}>{item.text}</Text>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

export const SHADOW_XS = {
  shadowColor: '#141414',
  shadowOpacity: 0.06,
  shadowRadius: 2,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;

export const SHADOW_BRAND = {
  shadowColor: '#e6494c',
  shadowOpacity: 0.28,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
} as const;

const s = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: 16, gap: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 24,
    alignSelf: 'flex-start',
  },
  badgeDot: { width: 6, height: 6, borderRadius: 4 },
  badgeText: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 20,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    minHeight: 52,
    gap: 8,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    minHeight: 60,
  },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    paddingTop: 10,
    paddingBottom: 36,
    gap: 14,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 4 },
  segTrack: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 4 },
  seg: { flex: 1, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  skeleton: { borderRadius: radius.lg },
  dialogWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 380, borderRadius: radius.xl, borderWidth: 1, padding: 24, gap: 12, alignItems: 'center' },
  dialogActions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 8 },
  dialogAction: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  empty: { alignItems: 'center', paddingVertical: 28 },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 110,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
