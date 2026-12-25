import { useQuery } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import { Icon } from '../components/icon';
import { useColors } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';
import { QuickAddButton, type QuickAdd } from '../master/quick-add';
import { Sheet, TextField } from '../ui/components';

// Small pieces the admin forms share: a select that opens a searchable sheet (the web's
// <Select>), a section heading, and the users list the web's "User" pickers read
// (GET /api/users/allusers, label = email).

export type Option = { value: string; label: string };

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  required = false,
  error,
  searchable,
  disabled = false,
  add,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string | undefined;
  /** Defaults to on when there are more than 8 options. */
  searchable?: boolean;
  disabled?: boolean;
  /** An "Add …" button under the choices. */
  add?: QuickAdd | undefined;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const picked = options.find((o) => o.value === value);
  const shown = (picked?.label ?? value ?? '').trim();
  const search = searchable ?? options.length > 8;
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
  }, [options, q]);

  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>
        {label.trim()}
        {required ? ' *' : ''}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label.trim()}: ${shown || placeholder}`}
        accessibilityHint={error}
        disabled={disabled}
        onPress={() => {
          setQ('');
          setOpen(true);
        }}
        style={[
          s.box,
          { backgroundColor: disabled ? c.muted : c.surface, borderColor: error ? c.destructive : c.input },
        ]}
      >
        <Text style={[type.body, { flex: 1, color: shown ? c.ink : c['ink-muted'] }]} numberOfLines={1}>
          {shown || placeholder}
        </Text>
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Icon name="chevron" size={16} color={c['ink-muted']} />
        </View>
      </Pressable>
      {error ? <Text style={[type.caption, { color: c.destructive }]}>{error}</Text> : null}
      <Sheet open={open} title={label.trim()} onClose={() => setOpen(false)}>
        {search ? <TextField label="Search" value={q} onChangeText={setQ} /> : null}
        <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
          {list.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={`${o.value}|${o.label}`}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={({ pressed }) => [s.option, { borderBottomColor: c.line }, pressed && { backgroundColor: c.muted }]}
              >
                <Text style={[type.body, { flex: 1, color: on ? c.primary : c.ink, fontFamily: on ? FONT.semibold : FONT.regular }]}>
                  {o.label.trim() || '—'}
                </Text>
                {on ? <Icon name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          })}
          {!list.length ? <Text style={[type.body, { color: c['ink-muted'], paddingVertical: 16 }]}>No matches</Text> : null}
        </ScrollView>
        {add ? <QuickAddButton add={add} close={() => setOpen(false)} /> : null}
      </Sheet>
    </View>
  );
}

/** "Bank And Professional Details :-" style heading with a rule under it. */
export function FormHeading({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.heading, { borderBottomColor: c.line }]}>
      <Text style={[type.item, { color: c.ink }]}>{children}</Text>
    </View>
  );
}

/** A read-only line (the web's disabled totals). */
export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>{label}</Text>
      <View style={[s.box, { backgroundColor: c.muted, borderColor: c.input }]}>
        <Text style={[type.body, type.tabular, { color: c['ink-2'] }]}>{value || '—'}</Text>
      </View>
    </View>
  );
}

type UserLite = { _id: string; email?: string; firstName?: string; lastName?: string };

/** The users the web's pickers offer: GET /api/users/allusers, label = email. */
export function useUserOptions(enabled = true) {
  const q = useQuery({
    queryKey: ['admin', 'allusers'],
    queryFn: async () => (await api.get<UserLite[]>('/api/users/allusers?fields=_id,email,firstName,lastName')).data ?? [],
    enabled,
    staleTime: 60_000,
  });
  const options = useMemo<Option[]>(() => (q.data ?? []).map((u) => ({ value: String(u._id), label: u.email ?? '' })), [q.data]);
  return { options, users: q.data ?? [], loading: q.isPending && enabled };
}

/** A plain list read (master data) as options: value/label fields picked by name. */
export function useListOptions(path: string, value: string, label: string, enabled = true) {
  const q = useQuery({
    queryKey: ['admin', 'list', path],
    queryFn: async () => (await api.get<Record<string, unknown>[]>(path)).data ?? [],
    enabled,
    staleTime: 60_000,
  });
  return useMemo<Option[]>(
    () => (q.data ?? []).map((d) => ({ value: String(d[value] ?? ''), label: String(d[label] ?? '') })),
    [q.data, value, label],
  );
}

/** The web's number rule (src/fields/number-rules.ts): blank or unchanged passes. */
const NUMERIC = /^\d+(\.\d+)?$/;
export function numberError(value: string, initial = ''): string | undefined {
  if (value === '' || value === initial) return undefined;
  return NUMERIC.test(value) ? undefined : 'Enter a number';
}

/** A populated ref's _id, or the raw id. */
export const refId = (v: unknown): string =>
  v && typeof v === 'object' && '_id' in v ? String((v as { _id: unknown })._id) : typeof v === 'string' ? v : '';

const s = StyleSheet.create({
  box: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  heading: { borderBottomWidth: 1, paddingBottom: 8, marginTop: 8 },
});
