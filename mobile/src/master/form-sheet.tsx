import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type KeyboardTypeOptions } from 'react-native';
import { api } from '../api/client';
import { Icon } from '../components/icon';
import { can } from '../lib/can';
import { formatDate, istDayOf } from '../lib/format';
import { useAccess } from '../lib/session';
import { useColors } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';
import { DateInput, DatePickerSheet } from '../ui/date-picker-sheet';
import { Button, Sheet, TextField, useConfirm, useToast } from '../ui/components';
import { QuickAddButton, useQuickAdd, type QuickAdd } from './quick-add';
import type { Field, MasterConfig, Row, Values } from './types';

// Create / update / delete one master-data record in a bottom sheet, driven by a MasterConfig.
// Field kinds and messages follow the web's FFR inputs (src/fields/kinds) and the API schemas
// (src/features/master-data/schemas.ts), so a value the server refuses is refused here first.

export const masterKey = (endpoint: string) => ['master', endpoint] as const;

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const idOf = (v: unknown) => (v && typeof v === 'object' ? str((v as { _id?: unknown })._id) : str(v));

/** Record → form values: each field's own key; populated refs become ids. */
function defaultFormValues(config: MasterConfig, row: Row): Values {
  const out: Values = {};
  for (const f of config.fields) {
    const v = row[f.name];
    out[f.name] = f.kind === 'multiselect' ? (Array.isArray(v) ? v.map(idOf).filter(Boolean) : []) : f.kind === 'select' ? idOf(v) : str(v);
  }
  return out;
}

const blank = (config: MasterConfig, defaults?: Values): Values => {
  const out: Values = {};
  for (const f of config.fields) out[f.name] = f.kind === 'multiselect' ? [] : '';
  return { ...out, ...defaults };
};

const FORMATS: Partial<Record<Field['kind'], { re: RegExp; message: string }>> = {
  email: { re: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' },
  phone: { re: /^\d{10}$/, message: 'Enter a 10-digit number' },
  pincode: { re: /^\d{6}$/, message: 'Enter a 6-digit pincode' },
};

function validate(fields: Field[], values: Values, today: string): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.name];
    const empty = Array.isArray(v) ? v.length === 0 : !str(v).trim();
    if (empty) {
      if (f.required) errors[f.name] = `${f.label.trim()} is required`;
      continue;
    }
    const format = FORMATS[f.kind];
    if (format && !format.re.test(str(v).trim())) errors[f.name] = format.message;
    if (f.kind === 'datetime') {
      const [day = '', time = ''] = str(v).split('T');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) errors[f.name] = `${f.label.trim()} is required`;
      else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors[f.name] = 'Enter a time as HH:MM';
      else if (f.notPast && day < today) errors[f.name] = 'Date cannot be in the past';
    }
    if (f.kind === 'date') {
      const day = str(v).trim();
      const floor = f.notBefore ? str(values[f.notBefore]).split('T')[0] : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) errors[f.name] = `${f.label.trim()} is required`;
      else if (f.notPast && day < today) errors[f.name] = 'Date cannot be in the past';
      else if (floor && day < floor) errors[f.name] = 'Cannot be before the start date';
    }
  }
  return errors;
}

/** Options for a select, read once per endpoint (the whole list: no page / limit). */
function useOptions(field: Field) {
  const src = field.options;
  return useQuery({
    queryKey: ['master-options', src?.endpoint ?? ''],
    queryFn: async () => (await api.get<Row[]>(src!.endpoint)).data ?? [],
    enabled: Boolean(src),
    staleTime: 60_000,
  });
}

function OptionPicker({
  field,
  add,
  open,
  value,
  onChange,
  onClose,
}: {
  field: Field;
  add?: QuickAdd | undefined;
  open: boolean;
  value: string | string[];
  onChange: (value: string | string[]) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const options = useOptions(field);
  const [q, setQ] = useState('');
  const multi = field.kind === 'multiselect';
  const chosen = new Set(Array.isArray(value) ? value : value ? [value] : []);
  const src = field.options!;
  const list = (options.data ?? [])
    .map((d) => ({ value: src.value(d), label: src.label(d) }))
    .filter((o) => o.value && o.label.toLowerCase().includes(q.trim().toLowerCase()));

  const pick = (v: string) => {
    if (!multi) {
      onChange(chosen.has(v) ? '' : v);
      onClose();
      return;
    }
    const next = new Set(chosen);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange([...next]);
  };

  return (
    <Sheet open={open} title={field.label.trim()} onClose={onClose}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search"
        placeholderTextColor={c['ink-muted']}
        accessibilityLabel={`Search ${field.label.trim()}`}
        style={[s.search, { borderColor: c.line, color: c.ink, backgroundColor: c.canvas }]}
      />
      <ScrollView style={{ maxHeight: height * 0.45 }} keyboardShouldPersistTaps="handled">
        {options.isPending ? (
          <Text style={[type.meta, { color: c['ink-muted'], padding: 12 }]}>Loading…</Text>
        ) : options.isError ? (
          <Text style={[type.meta, { color: c.destructive, padding: 12 }]}>{options.error.message}</Text>
        ) : list.length === 0 ? (
          <Text style={[type.meta, { color: c['ink-muted'], padding: 12 }]}>Nothing to choose</Text>
        ) : (
          list.map((o) => {
            const on = chosen.has(o.value);
            return (
              <Pressable
                key={o.value}
                onPress={() => pick(o.value)}
                accessibilityRole={multi ? 'checkbox' : 'radio'}
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [s.option, { borderColor: c.line }, pressed && { backgroundColor: c.muted }]}
              >
                <Text style={[type.body, { color: on ? c.primary : c.ink, flex: 1, fontFamily: on ? FONT.semibold : FONT.regular }]}>{o.label}</Text>
                {on ? <Icon name="check" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
      {add ? <QuickAddButton add={add} close={onClose} /> : null}
      {multi ? <Button label="Done" onPress={onClose} /> : null}
    </Sheet>
  );
}

function SelectInput({ field, value, error, onPress }: { field: Field; value: string | string[]; error?: string | undefined; onPress: () => void }) {
  const c = useColors();
  const options = useOptions(field);
  const src = field.options!;
  const chosen = Array.isArray(value) ? value : value ? [value] : [];
  const labels = chosen.map((v) => {
    const doc = (options.data ?? []).find((d) => src.value(d) === v);
    return doc ? src.label(doc) : options.isPending ? '…' : v;
  });
  const shown = labels.join(', ');
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c['ink-2'] }]}>
        {field.label.trim()}
        {field.required ? <Text style={{ color: c.primary }}> *</Text> : null}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${field.label.trim()}: ${shown || 'not chosen'}`}
        style={[s.select, { borderColor: error ? c.destructive : c.input, backgroundColor: c.surface }]}
      >
        <Text style={[type.body, { color: shown ? c.ink : c['ink-muted'], flex: 1 }]} numberOfLines={2}>
          {shown || field.placeholder || 'Select'}
        </Text>
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Icon name="chevron" size={16} color={c['ink-muted']} />
        </View>
      </Pressable>
      {error ? <Text style={[type.caption, { color: c.destructive }]}>{error}</Text> : null}
    </View>
  );
}

const KEYBOARD: Partial<Record<Field['kind'], KeyboardTypeOptions>> = {
  email: 'email-address',
  phone: 'phone-pad',
  pincode: 'number-pad',
};

export function MasterFormSheet({
  config,
  open,
  record,
  defaults,
  onCreated,
  onClose,
}: {
  config: MasterConfig;
  open: boolean;
  /** null: create; a row: update (with Delete when allowed) */
  record: Row | null;
  /** Initial values for a new record (e.g. Created By = me). */
  defaults?: Values;
  /** The saved new record, once the lists that show it are fresh (quick-add picks it). */
  onCreated?: (row: Row) => void;
  onClose: () => void;
}) {
  return open ? <FormBody config={config} record={record} defaults={defaults} onCreated={onCreated} onClose={onClose} /> : null;
}

function FormBody({
  config,
  record,
  defaults,
  onCreated,
  onClose,
}: {
  config: MasterConfig;
  record: Row | null;
  defaults?: Values | undefined;
  onCreated?: ((row: Row) => void) | undefined;
  onClose: () => void;
}) {
  const c = useColors();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { height } = useWindowDimensions();
  const today = istDayOf(new Date());
  const editing = Boolean(record);
  const shown = config.fields.filter((f) => !(editing && f.createOnly));
  const [values, setValues] = useState<Values>(() =>
    record ? (config.toFormValues ?? ((r: Row) => defaultFormValues(config, r)))(record) : blank(config, defaults),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [picking, setPicking] = useState<Field | null>(null);
  const [dating, setDating] = useState<Field | null>(null);
  const { canDelete } = useMasterAccess(config.module);
  const quick = useQuickAdd();

  useEffect(() => setFailure(''), [values]);

  const set = (name: string, v: string | string[]) => {
    setValues((st) => ({ ...st, [name]: v }));
    setErrors((st) => {
      const { [name]: _gone, ...rest } = st;
      return rest;
    });
  };

  /** The "Add …" of a dropdown; the new entry is picked once saved. */
  const addFor = (f: Field) =>
    f.quickAdd &&
    quick.master(f.quickAdd(), (row) => {
      const v = f.options!.value(row);
      set(f.name, f.kind === 'multiselect' ? [...((values[f.name] as string[]) ?? []), v] : v);
    });

  const refresh = async () => {
    await Promise.all([
      // every list read from this endpoint, the dropdowns of other forms included
      qc.invalidateQueries({ predicate: (q) => q.queryKey.includes(config.endpoint) }),
      ...(config.alsoInvalidate ?? []).map((k) => qc.invalidateQueries({ queryKey: [...k] })),
    ]);
  };

  const save = useMutation({
    mutationFn: async () => {
      const trimmed: Values = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? v : v.trim()]));
      const body = config.toPayload ? config.toPayload(trimmed) : trimmed;
      if (editing) return api.put<Row>(config.endpoint, { _id: record!._id, ...body });
      const many = config.createMany?.(trimmed);
      if (many && many.length > 1) {
        // one at a time, so a failure says how far it got
        let done = 0;
        for (const one of many) {
          try {
            await api.post<Row>(config.endpoint, one);
          } catch (e) {
            if (done) await refresh();
            throw new Error(`${done} of ${many.length} saved. ${(e as Error).message}`);
          }
          done++;
        }
        return { message: `${many.length} ${config.title.toLowerCase()} added` } as { message: string };
      }
      return api.post<Row>(config.endpoint, many?.[0] ?? body);
    },
    onSuccess: async (res) => {
      toast(res.message ?? 'Saved');
      await refresh();
      const row = 'data' in res ? res.data : null;
      if (!editing && row) onCreated?.(row);
      onClose();
    },
    onError: (e: Error) => setFailure(e.message),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`${config.endpoint}/${record!._id}`),
    onSuccess: async (res) => {
      toast(res.message ?? 'Deleted');
      await refresh();
      onClose();
    },
    onError: (e: Error) => setFailure(e.message),
  });

  const submit = () => {
    const found = validate(shown, values, today);
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate();
  };

  const askDelete = async () => {
    const ok = await confirm({
      title: `Delete ${config.rowTitle(record!) || 'this record'}?`,
      body: 'This cannot be undone.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (ok) remove.mutate();
  };

  const busy = save.isPending || remove.isPending;

  const pickerMin = (f: Field) => {
    const floor = f.notBefore ? str(values[f.notBefore]).split('T')[0] : '';
    const past = f.notPast ? today : '';
    return [floor, past].filter(Boolean).sort().pop() || undefined;
  };

  return (
    <Sheet open title={editing ? config.modalTitle.update : config.modalTitle.create} onClose={busy ? () => undefined : onClose}>
      <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
        {shown.map((f) => {
          const v = values[f.name] ?? (f.kind === 'multiselect' ? [] : '');
          if (f.kind === 'select' || f.kind === 'multiselect') {
            return <SelectInput key={f.name} field={f} value={v} error={errors[f.name]} onPress={() => setPicking(f)} />;
          }
          if (f.kind === 'date') {
            const day = str(v);
            return (
              <DateInput
                key={f.name}
                label={f.label.trim()}
                required={f.required ?? false}
                value={day ? formatDate(new Date(`${day}T12:00:00+05:30`)) : ''}
                placeholder={f.placeholder ?? 'Pick a date'}
                error={errors[f.name]}
                onPress={() => setDating(f)}
              />
            );
          }
          if (f.kind === 'datetime') {
            const [day = '', time = ''] = str(v).split('T');
            return (
              <View key={f.name} style={{ gap: 10 }}>
                <DateInput
                  label={f.label.trim()}
                  required={f.required ?? false}
                  value={day ? formatDate(new Date(`${day}T12:00:00+05:30`)) : ''}
                  placeholder="Pick a date"
                  error={errors[f.name]}
                  onPress={() => setDating(f)}
                />
                <TextField
                  label="Time (HH:MM)"
                  value={time}
                  onChangeText={(t) => set(f.name, `${day}T${t}`)}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  hint="24-hour, e.g. 09:30"
                />
              </View>
            );
          }
          return (
            <TextField
              key={f.name}
              label={f.label.trim()}
              required={f.required ?? false}
              value={str(v)}
              onChangeText={(t) => set(f.name, t)}
              error={errors[f.name]}
              multiline={f.kind === 'multiline'}
              keyboardType={KEYBOARD[f.kind] ?? 'default'}
              {...(f.kind === 'phone' ? { maxLength: 10 } : f.kind === 'pincode' ? { maxLength: 6 } : {})}
            />
          );
        })}
      </ScrollView>

      {failure ? (
        <Text accessibilityLiveRegion="polite" style={[type.meta, { color: c.destructive }]}>
          {failure}
        </Text>
      ) : null}

      <View style={s.actions}>
        {editing && canDelete ? (
          <View style={{ flex: 1 }}>
            <Button label="Delete" variant="outline" onPress={() => void askDelete()} busy={remove.isPending} disabled={busy} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Button label={editing ? 'Update' : 'Create'} onPress={submit} busy={save.isPending} disabled={busy} />
        </View>
      </View>

      {picking ? (
        <OptionPicker
          field={picking}
          add={addFor(picking)}
          open
          value={values[picking.name] ?? ''}
          onChange={(v) => set(picking.name, v)}
          onClose={() => setPicking(null)}
        />
      ) : null}
      {quick.sheet}
      {dating ? (
        <DatePickerSheet
          open
          title={dating.label.trim()}
          value={str(values[dating.name]).split('T')[0] ?? ''}
          min={pickerMin(dating)}
          onPick={(day) => {
            if (dating.kind === 'date') set(dating.name, day);
            else set(dating.name, `${day}T${str(values[dating.name]).split('T')[1] || '09:00'}`);
            setDating(null);
          }}
          onClose={() => setDating(null)}
        />
      ) : null}
    </Sheet>
  );
}

/** The module's create / edit / delete, as every master screen asks it. */
export function useMasterAccess(module: string) {
  const access = useAccess();
  return {
    canCreate: can(access, module, 'create'),
    canEdit: can(access, module, 'edit'),
    canDelete: can(access, module, 'delete'),
  };
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10 },
  search: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, height: 44, fontFamily: FONT.regular, fontSize: 15 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 52 },
});
