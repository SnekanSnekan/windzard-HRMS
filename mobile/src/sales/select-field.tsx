import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import { Icon } from '../components/icon';
import { useColors } from '../theme/theme';
import { radius, type } from '../theme/type';
import { QuickAddButton, type QuickAdd } from '../master/quick-add';
import { Sheet, TextField } from '../ui/components';

// A form select for the phone: a field that opens a bottom sheet with a search box and the
// choices — the web's SearchableSelect / antd Select. Shared by the sales-task, job and
// internship forms. Options come from a fixed list or from a web list endpoint (useOptions).

export type Option = { id: string; label: string; sub?: string | undefined };

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  required = false,
  error,
  hint,
  loading = false,
  clearable = false,
  add,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (id: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string | undefined;
  hint?: string | undefined;
  loading?: boolean;
  clearable?: boolean;
  /** An "Add …" button under the choices. */
  add?: QuickAdd | undefined;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const picked = options.find((o) => o.id === value);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => `${o.label} ${o.sub ?? ''}`.toLowerCase().includes(needle));
  }, [options, q]);

  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>
        {label.trim()}
        {required ? ' *' : ''}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label.trim()}: ${picked?.label ?? placeholder}`}
        accessibilityHint={error}
        onPress={() => {
          setQ('');
          setOpen(true);
        }}
        style={[s.field, { backgroundColor: c.surface, borderColor: error ? c.destructive : c.input }]}
      >
        <Text style={[type.body, { flex: 1, color: picked ? c.ink : c['ink-muted'] }]} numberOfLines={1}>
          {loading && !picked ? 'Loading…' : (picked?.label ?? placeholder)}
        </Text>
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Icon name="chevron" size={16} color={c['ink-muted']} />
        </View>
      </Pressable>
      {error ? (
        <Text style={[type.caption, { color: c.destructive }]}>{error}</Text>
      ) : hint ? (
        <Text style={[type.caption, { color: c['ink-muted'] }]}>{hint}</Text>
      ) : null}

      <Sheet open={open} title={label.trim()} onClose={() => setOpen(false)}>
        {options.length > 8 ? <TextField label="Search" value={q} onChangeText={setQ} autoCapitalize="none" /> : null}
        <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
          {clearable && value ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onChange('');
                setOpen(false);
              }}
              style={s.option}
            >
              <Text style={[type.body, { color: c['ink-muted'] }]}>Clear selection</Text>
            </Pressable>
          ) : null}
          {shown.map((o) => {
            const on = o.id === value;
            return (
              <Pressable
                key={o.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
                style={({ pressed }) => [s.option, (on || pressed) && { backgroundColor: c.muted }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[on ? type.item : type.body, { color: on ? c.primary : c.ink }]}>{o.label}</Text>
                  {o.sub ? <Text style={[type.caption, { color: c['ink-muted'] }]}>{o.sub}</Text> : null}
                </View>
                {on ? <Icon name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          })}
          {!shown.length ? <Text style={[type.meta, { color: c['ink-muted'], padding: 12 }]}>Nothing matches.</Text> : null}
        </ScrollView>
        {add ? <QuickAddButton add={add} close={() => setOpen(false)} /> : null}
      </Sheet>
    </View>
  );
}

/** Choices read from a web list endpoint (whole list, `{ data: [...] }`). */
export function useOptions<T extends { _id: string }>(
  path: string,
  toOption: (row: T) => Option,
  enabled = true,
): { options: Option[]; loading: boolean; rows: T[] } {
  const q = useQuery({
    queryKey: ['options', path],
    queryFn: async () => (await api.get<T[]>(path)).data ?? [],
    enabled,
    staleTime: 5 * 60_000,
  });
  const rows = q.data ?? [];
  return { options: rows.map(toOption), loading: q.isPending && enabled, rows };
}

const s = StyleSheet.create({
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12, borderRadius: radius.md },
});
