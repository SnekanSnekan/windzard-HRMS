import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icon';
import { useColors, useTones } from '../theme/theme';
import { radius, type } from '../theme/type';
import { QuickAddButton, type QuickAdd } from '../master/quick-add';
import { Button, Sheet, TextField } from '../ui/components';
import type { Choice } from './fields';

// Form controls the user and settings screens share: a select that opens a searchable bottom
// sheet (the web's SearchableSelect), its multi-select twin, and a password box with an eye.

function Label({ label, required }: { label: string; required?: boolean | undefined }) {
  const c = useColors();
  return (
    <Text style={[type.meta, { color: c.ink }]}>
      {label}
      {required ? ' *' : ''}
    </Text>
  );
}

function FieldError({ error, hint }: { error?: string | undefined; hint?: string | undefined }) {
  const c = useColors();
  const tones = useTones();
  if (error) {
    return (
      <Text accessibilityRole="alert" style={[type.caption, { color: tones.danger.fg }]}>
        {error}
      </Text>
    );
  }
  return hint ? <Text style={[type.caption, { color: c['ink-muted'] }]}>{hint}</Text> : null;
}

function Box({ text, placeholder, error, disabled, onPress, label }: { text: string; placeholder: string; error?: string | undefined; disabled?: boolean | undefined; onPress: () => void; label: string }) {
  const c = useColors();
  const tones = useTones();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text || placeholder}`}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.box,
        { backgroundColor: disabled ? c.muted : c.surface, borderColor: error ? tones.danger.fg : c.input },
      ]}
    >
      <Text style={[type.body, { color: text ? c.ink : c.subtle, flex: 1 }]} numberOfLines={2}>
        {text || placeholder}
      </Text>
      <View style={{ transform: [{ rotate: '90deg' }] }}>
        <Icon name="chevron" size={16} color={c['ink-muted']} />
      </View>
    </Pressable>
  );
}

function ChoiceList({ choices, isOn, onToggle, multi }: { choices: readonly Choice[]; isOn: (v: string) => boolean; onToggle: (v: string) => void; multi: boolean }) {
  const c = useColors();
  const [q, setQ] = useState('');
  const shown = q ? choices.filter((ch) => ch.label.toLowerCase().includes(q.trim().toLowerCase())) : choices;
  return (
    <View style={{ gap: 10, maxHeight: 460 }}>
      {choices.length > 8 ? <TextField label="Search" value={q} onChangeText={setQ} placeholder="Type to filter" autoCapitalize="none" /> : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }}>
        {shown.length === 0 ? <Text style={[type.meta, { color: c['ink-muted'] }]}>No options found</Text> : null}
        {shown.map((ch) => {
          const on = isOn(ch.value);
          return (
            <Pressable
              key={ch.value}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(ch.value)}
              style={[s.option, { backgroundColor: on ? c.accent : c.surface, borderColor: on ? c.primary : c.line }]}
            >
              <Text style={[type.body, { color: on ? c['accent-ink'] : c.ink, flex: 1 }]}>{ch.label}</Text>
              {on ? <Icon name="check" size={18} color={c['accent-ink']} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function SelectField({
  label,
  value,
  choices,
  placeholder = 'Select One',
  required,
  error,
  hint,
  disabled,
  loading,
  allowClear = false,
  add,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly Choice[];
  placeholder?: string | undefined;
  required?: boolean | undefined;
  error?: string | undefined;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  loading?: boolean | undefined;
  allowClear?: boolean;
  /** An "Add …" button under the choices. */
  add?: QuickAdd | undefined;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const picked = choices.find((ch) => ch.value === value);
  const text = picked?.label ?? value; // a stored value outside the options stays visible
  return (
    <View style={{ gap: 6 }}>
      <Label label={label} required={required} />
      <Box label={label} text={text} placeholder={loading ? 'Loading…' : placeholder} error={error} disabled={disabled} onPress={() => setOpen(true)} />
      <FieldError error={error} hint={hint} />
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        <ChoiceList
          choices={choices}
          multi={false}
          isOn={(v) => v === value}
          onToggle={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
        {add ? <QuickAddButton add={add} close={() => setOpen(false)} /> : null}
        {allowClear && value ? (
          <Button
            label="Clear"
            variant="outline"
            onPress={() => {
              onChange('');
              setOpen(false);
            }}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

export function MultiSelectField({
  label,
  value,
  choices,
  placeholder = 'Select One',
  required,
  error,
  disabled,
  onChange,
}: {
  label: string;
  value: string[];
  choices: readonly Choice[];
  placeholder?: string | undefined;
  required?: boolean | undefined;
  error?: string | undefined;
  disabled?: boolean | undefined;
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const text = value.map((v) => choices.find((ch) => ch.value === v)?.label ?? v).join(', ');
  return (
    <View style={{ gap: 6 }}>
      <Label label={label} required={required} />
      <Box label={label} text={text} placeholder={placeholder} error={error} disabled={disabled} onPress={() => setOpen(true)} />
      <FieldError error={error} />
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        <ChoiceList
          choices={choices}
          multi
          isOn={(v) => value.includes(v)}
          onToggle={(v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])}
        />
        <Button label="Done" onPress={() => setOpen(false)} />
      </Sheet>
    </View>
  );
}

export function PasswordInput({
  label,
  value,
  onChangeText,
  error,
  hint,
  required,
  autoComplete = 'new-password',
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
  required?: boolean;
  autoComplete?: 'new-password' | 'current-password';
}) {
  const c = useColors();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChangeText}
      error={error}
      {...(hint ? { hint } : {})}
      required={Boolean(required)}
      secureTextEntry={!visible}
      maxLength={128}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={autoComplete}
      textContentType={autoComplete === 'new-password' ? 'newPassword' : 'password'}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onPress={() => setVisible((v) => !v)}
          hitSlop={8}
        >
          <Icon name={visible ? 'eye' : 'lock'} size={18} color={c['ink-muted']} />
        </Pressable>
      }
    />
  );
}

/** The four-segment strength bar under a new password (web StrengthMeter). */
export function StrengthMeter({ score, show }: { score: number; show: boolean }) {
  const c = useColors();
  const tones = useTones();
  if (!show) return null;
  const tone = [tones.danger.fg, tones.danger.fg, tones.warning.fg, tones.success.fg, tones.success.fg][score] ?? c.line;
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`Password strength ${score} of 4`}>
      {[1, 2, 3, 4].map((n) => (
        <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= score ? tone : c.muted }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1 },
});
