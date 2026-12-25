import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listOptions, refId, userKeys, type UserDoc } from '../api/users';
import { DetailRow, SectionTitle } from '../components/ui';
import { Icon } from '../components/icon';
import { istDayOf, noNil } from '../lib/format';
import { citiesConfig, departmentsConfig, designationsConfig } from '../master/configs';
import { useQuickAdd } from '../master/quick-add';
import { useColors } from '../theme/theme';
import { radius, type } from '../theme/type';
import { Button, Card, TextField, useToast } from '../ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../ui/date-picker-sheet';
import { MultiSelectField, PasswordInput, SelectField } from './controls';
import {
  ALL_FIELDS,
  choiceLabel,
  EDUCATION,
  EMP_EXP_FIELD,
  EXPERIENCE,
  fieldError,
  generateUserCode,
  isArrayKind,
  isEnforced,
  isObjectId,
  KINDS,
  normalise,
  passwordError,
  sectionOf,
  SECTIONS,
  type Choice,
  type Field,
  type Repeater,
} from './fields';
import { ageFrom } from './age';

// The one user form for Add and Edit, as the web's (src/features/users/user-form.tsx): the same
// steps, the same "which blank blocks a save" rule (lenient on edit for legacy records), the same
// payload rules (untouched blanks not sent, untouched dates sent back verbatim, password only when
// typed), and the review step before submitting. The photo upload is not on the phone: an
// existing photo is kept as it is.

/** The dropdowns with an "Add …" button, as the web's quickAdd (Work Location, Department, Designation). */
const QUICK_ADD = { workLocation: citiesConfig, department: departmentsConfig, designation: designationsConfig };

type Values = Record<string, string | string[]>;
type Row = { key: string; values: Record<string, string> };
type State = { values: Values; education: Row[]; exEmployement: Row[] };

let rowSeq = 0;
const newRow = (rep: Repeater): Row => ({ key: `r${++rowSeq}`, values: Object.fromEntries(rep.fields.map((f) => [f.name, ''])) });
const toRows = (rep: Repeater, raw: unknown): Row[] =>
  Array.isArray(raw)
    ? raw.map((item: Record<string, unknown>) => ({
        key: `r${++rowSeq}`,
        values: Object.fromEntries(rep.fields.map((f) => [f.name, item?.[f.name] == null ? '' : String(item[f.name])])),
      }))
    : [];

/** Stored instant → the IST calendar day a date box shows (web toDateInput). */
const toDateInput = (raw: unknown) => {
  if (typeof raw !== 'string' || !raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : istDayOf(d);
};

function toFormState(record: UserDoc | null): State {
  const values = Object.fromEntries(
    ALL_FIELDS.map((f): [string, string | string[]] => {
      const raw = record?.[f.name];
      if (isArrayKind(f.kind)) return [f.name, Array.isArray(raw) ? raw.map(refId) : []];
      if (f.kind === 'date') return [f.name, toDateInput(raw)];
      if (f.name === 'password') return [f.name, ''];
      if (f.name === 'userCode' && !record) return [f.name, generateUserCode()];
      // a stored "nil" opens empty; left untouched it is not sent, so the record keeps what it has
      return [f.name, typeof raw === 'string' && !noNil(raw) ? '' : refId(raw)];
    }),
  );
  // a new employee joins today unless the admin says otherwise (web: Add only)
  if (!record && !values.joinedDate) values.joinedDate = istDayOf(new Date());
  return { values, education: toRows(EDUCATION, record?.education), exEmployement: toRows(EXPERIENCE, record?.exEmployement) };
}

const STEPS: { id: string; title: string; sections: string[] }[] = [
  { id: 'basic', title: 'Basic details', sections: ['basic'] },
  { id: 'personal', title: 'Personal', sections: ['personal'] },
  { id: 'history', title: 'Education & work', sections: ['education', 'experience'] },
  { id: 'pay', title: 'Salary & bank', sections: ['salary', 'bank'] },
  { id: 'documents', title: 'Earnings & documents', sections: ['earnings', 'checklist'] },
  { id: 'review', title: 'Review & submit', sections: [] },
];

const isBlank = (v: string | string[] | undefined) => (Array.isArray(v) ? v.length === 0 : String(v ?? '').trim() === '');
const rowKey = (rep: Repeater, row: Row, field: string) => `${rep.name}.${row.key}.${field}`;

export function UserForm({
  record,
  hidden,
  locked,
  submitting,
  onSubmit,
}: {
  record: UserDoc | null;
  hidden: ReadonlySet<string>;
  locked: ReadonlySet<string>;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const c = useColors();
  const toast = useToast();
  const quickAdd = useQuickAdd();
  const isEdit = Boolean(record);
  const [initial] = useState(() => toFormState(record));
  const [state, setState] = useState<State>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [picker, setPicker] = useState<string | null>(null);

  const skipped = (name: string) => hidden.has(name) || locked.has(name);
  const sectionShown = (id: string) => {
    const sec = sectionOf(id);
    return !sec || sec.fields.some((f) => !hidden.has(f.name));
  };
  const steps = useMemo(() => STEPS.filter((st) => st.id === 'review' || st.sections.some(sectionShown)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const experienced = state.values.empExpDetails === 'experienced';

  // API-backed pickers
  const optionQueries = {
    '/api/cities': useQuery({ queryKey: userKeys.options('/api/cities'), queryFn: () => listOptions('/api/cities') }),
    '/api/departments': useQuery({ queryKey: userKeys.options('/api/departments'), queryFn: () => listOptions('/api/departments') }),
    '/api/designations': useQuery({ queryKey: userKeys.options('/api/designations'), queryFn: () => listOptions('/api/designations') }),
    '/api/users/allusers': useQuery({ queryKey: userKeys.options('/api/users/allusers'), queryFn: () => listOptions('/api/users/allusers?fields=_id,email,firstName,lastName') }),
  } as Record<string, ReturnType<typeof useQuery<Record<string, unknown>[]>>>;
  const choicesFor = (f: Field): Choice[] => {
    if (f.choices) return [...f.choices];
    if (!f.options) return [];
    const rows = optionQueries[f.options.endpoint]?.data ?? [];
    return rows.map((r) => ({ value: String(r._id), label: f.options!.label(r) || String(r._id) }));
  };

  const clear = (key: string) =>
    setErrors((cur) => {
      if (!(key in cur)) return cur;
      const next = { ...cur };
      delete next[key];
      return next;
    });
  const setValue = (name: string, v: string | string[]) => {
    // Date Of Birth fills Age (still editable); an incomplete date leaves Age as it is
    const age = name === 'dob' ? ageFrom(String(v)) : '';
    setState((cur) => ({ ...cur, values: { ...cur.values, [name]: v, ...(age ? { age } : {}) } }));
    clear(name);
    if (age) clear('age');
  };
  const setRows = (rep: Repeater, update: (rows: Row[]) => Row[]) => setState((cur) => ({ ...cur, [rep.name]: update(cur[rep.name]) }));

  const isRequired = (f: Field) => {
    if (!f.required || skipped(f.name) || !isEnforced(f.name)) return false;
    if (!isEdit) return true;
    if (f.name === 'password') return false;
    return !isBlank(initial.values[f.name]) || !isBlank(state.values[f.name]);
  };

  const validate = () => {
    const found: Record<string, string> = {};
    for (const f of ALL_FIELDS) {
      if (skipped(f.name)) continue;
      const v = state.values[f.name];
      if (f.kind === 'password') {
        const typed = String(v ?? '');
        if (!typed && !isRequired(f)) continue;
        const e = passwordError(typed);
        if (e) found[f.name] = e;
        continue;
      }
      const e = fieldError(f.kind, v, isRequired(f), f.requiredMessage);
      if (e) found[f.name] = e;
      if (f.options && !found[f.name] && !isBlank(v) && !isObjectId(v)) found[f.name] = 'Select an option from the list';
    }
    for (const rep of experienced ? [EDUCATION, EXPERIENCE] : [EDUCATION]) {
      for (const row of state[rep.name]) {
        for (const f of rep.fields) {
          const e = fieldError(f.kind, row.values[f.name] ?? '', true, f.requiredMessage);
          if (e) found[rowKey(rep, row, f.name)] = e;
        }
      }
    }
    return found;
  };

  const stepOwns = (index: number, key: string) => {
    const ids = steps[index]?.sections ?? [];
    const names = new Set<string>();
    for (const id of ids) {
      sectionOf(id)?.fields.forEach((f) => names.add(f.name));
      if (id === 'experience') names.add(EMP_EXP_FIELD.name);
    }
    if (names.has(key)) return true;
    if (ids.includes('education') && key.startsWith(`${EDUCATION.name}.`)) return true;
    return ids.includes('experience') && key.startsWith(`${EXPERIENCE.name}.`);
  };

  const rowsPayload = (rep: Repeater) =>
    state[rep.name].map((row) => Object.fromEntries(rep.fields.map((f) => [f.name, normalise(f.kind, row.values[f.name] ?? '')])));

  const buildPayload = () => {
    const body: Record<string, unknown> = {};
    for (const f of ALL_FIELDS) {
      if (skipped(f.name)) continue;
      const raw = state.values[f.name] ?? '';
      const value = Array.isArray(raw) ? raw : normalise(f.kind, raw);
      const before = initial.values[f.name];
      if (value === '' && (f.name === 'password' || !before)) continue;
      if (f.kind === 'date' && value === before) {
        const stored = record?.[f.name];
        if (typeof stored === 'string' && stored !== '') {
          body[f.name] = stored;
          continue;
        }
      }
      body[f.name] = value;
    }
    body.photo = Array.isArray(record?.photo) ? record.photo : [];
    body.education = rowsPayload(EDUCATION);
    if (experienced) body.exEmployement = rowsPayload(EXPERIENCE);
    return body;
  };

  const next = () => {
    const found = validate();
    const mine = Object.fromEntries(Object.entries(found).filter(([k]) => stepOwns(step, k)));
    setErrors((cur) => ({ ...Object.fromEntries(Object.entries(cur).filter(([k]) => !stepOwns(step, k))), ...mine }));
    if (Object.keys(mine).length) {
      toast('Please fix the highlighted fields', 'danger');
      return;
    }
    setStep((i) => Math.min(i + 1, steps.length - 1));
  };

  const submit = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Please fix the highlighted fields', 'danger');
      const firstBad = steps.findIndex((_, i) => Object.keys(found).some((k) => stepOwns(i, k)));
      if (firstBad >= 0) setStep(firstBad);
      return;
    }
    onSubmit(buildPayload());
  };

  /* ---------- rendering ---------- */

  const renderField = (f: Field) => {
    if (hidden.has(f.name)) return null;
    const disabled = locked.has(f.name);
    const v = state.values[f.name];
    const req = isRequired(f) || (f.name === 'password' && !isEdit);
    const err = errors[f.name];
    if (f.kind === 'multiselect') {
      return <MultiSelectField key={f.name} label={f.label} value={Array.isArray(v) ? v : []} choices={choicesFor(f)} placeholder={f.placeholder} required={req} error={err} disabled={disabled} onChange={(x) => setValue(f.name, x)} />;
    }
    if (f.kind === 'select') {
      const loading = f.options ? optionQueries[f.options.endpoint]?.isLoading : false;
      const master = disabled ? undefined : QUICK_ADD[f.name as keyof typeof QUICK_ADD];
      const add = master && quickAdd.master(master, (row) => setValue(f.name, row._id));
      return <SelectField key={f.name} add={add} label={f.label} value={String(v ?? '')} choices={choicesFor(f)} placeholder={f.placeholder} required={req} error={err} disabled={disabled} loading={loading} onChange={(x) => setValue(f.name, x)} />;
    }
    if (f.kind === 'password') {
      return <PasswordInput key={f.name} label={f.label} value={String(v ?? '')} onChangeText={(x) => setValue(f.name, x)} error={err} hint={isEdit ? 'Leave blank to keep the current password' : f.hint} required={req} />;
    }
    if (f.name === 'joinedDate') {
      return (
        <View key={f.name}>
          <DateInput label={f.label} value={v ? dayLabel(String(v)) : ''} placeholder="Pick a date" required={req} error={err} onPress={() => !disabled && setPicker(f.name)} />
          <DatePickerSheet open={picker === f.name} title={f.label} value={String(v ?? '')} onPick={(x) => { setValue(f.name, x); setPicker(null); }} onClose={() => setPicker(null)} />
        </View>
      );
    }
    const rule = KINDS[f.kind];
    return (
      <TextField
        key={f.name}
        label={f.label}
        value={String(v ?? '')}
        onChangeText={(x) => {
          if (!disabled) setValue(f.name, rule.filter ? rule.filter(x) : x);
        }}
        error={err}
        {...(disabled ? { hint: 'You can view this field but not change it' } : f.hint ? { hint: f.hint } : {})}
        required={req}
        multiline={f.kind === 'notes'}
        keyboardType={rule.keyboard ?? 'default'}
        {...(rule.maxLength ? { maxLength: rule.maxLength } : {})}
        placeholder={f.placeholder ?? (f.kind === 'date' ? 'YYYY-MM-DD' : '')}
        autoCapitalize={rule.autoCapitalize ?? 'sentences'}
      />
    );
  };

  const renderSection = (id: string) => {
    const sec = sectionOf(id);
    if (!sec || !sectionShown(id)) return null;
    return (
      <View key={id} style={{ gap: 14 }}>
        <SectionTitle>{sec.heading}</SectionTitle>
        {sec.fields.map(renderField)}
      </View>
    );
  };

  const renderRepeater = (rep: Repeater) => (
    <View style={{ gap: 12 }}>
      {state[rep.name].map((row, index) => (
        <Card key={row.key} style={{ gap: 12 }}>
          <View style={s.rowHead}>
            <Text style={[type.item, { color: c.ink, flex: 1 }]}>{`${rep.title} ${index + 1}`}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove" hitSlop={8} onPress={() => setRows(rep, (rows) => rows.filter((r) => r.key !== row.key))}>
              <Icon name="x" size={18} color={c['ink-muted']} />
            </Pressable>
          </View>
          {rep.fields.map((f) => {
            const rule = KINDS[f.kind];
            const key = rowKey(rep, row, f.name);
            return (
              <TextField
                key={f.name}
                label={f.label.trim()}
                value={row.values[f.name] ?? ''}
                onChangeText={(x) => {
                  const val = rule.filter ? rule.filter(x) : x;
                  setRows(rep, (rows) => rows.map((r) => (r.key === row.key ? { ...r, values: { ...r.values, [f.name]: val } } : r)));
                  clear(key);
                }}
                error={errors[key]}
                required
                keyboardType={rule.keyboard ?? 'default'}
                {...(rule.maxLength ? { maxLength: rule.maxLength } : {})}
                {...(f.placeholder ? { placeholder: f.placeholder } : {})}
              />
            );
          })}
        </Card>
      ))}
      <Button label="Add Details" variant="outline" icon={(fg) => <Icon name="plus" size={18} color={fg} />} onPress={() => setRows(rep, (rows) => [...rows, newRow(rep)])} />
    </View>
  );

  const reviewValue = (f: Field) => {
    const v = state.values[f.name];
    if (f.kind === 'password') return v ? '••••••••' : '—';
    if (Array.isArray(v)) return v.map((x) => choicesFor(f).find((ch) => ch.value === x)?.label ?? x).join(', ') || '—';
    if (!v) return '—';
    if (f.choices) return choiceLabel(f, v);
    if (f.options) return choicesFor(f).find((ch) => ch.value === v)?.label ?? v;
    return v;
  };

  const renderReview = () => {
    const group = (title: string, fields: Field[]) => {
      const shown = fields.filter((f) => !hidden.has(f.name));
      if (!shown.length) return null;
      return (
        <Card key={title} style={{ gap: 4 }}>
          <Text style={[type.item, { color: c.ink, marginBottom: 4 }]}>{title}</Text>
          {shown.map((f) => (
            <DetailRow key={f.name} label={f.label.trim()} value={reviewValue(f)} />
          ))}
        </Card>
      );
    };
    const rows = (rep: Repeater) =>
      state[rep.name].flatMap((row, i) => rep.fields.map((f) => <DetailRow key={`${row.key}${f.name}`} label={`${f.label.trim()} ${i + 1}`} value={row.values[f.name] || '—'} />));
    return (
      <View style={{ gap: 12 }}>
        {SECTIONS.map((sec) => (sec.id === 'basic' || sec.id === 'personal' ? group(sec.heading, sec.fields) : null))}
        {state.education.length ? (
          <Card style={{ gap: 4 }}>
            <Text style={[type.item, { color: c.ink, marginBottom: 4 }]}>Education</Text>
            {rows(EDUCATION)}
          </Card>
        ) : null}
        <Card style={{ gap: 4 }}>
          <Text style={[type.item, { color: c.ink, marginBottom: 4 }]}>Employment experience</Text>
          <DetailRow label={EMP_EXP_FIELD.label} value={reviewValue(EMP_EXP_FIELD)} />
          {experienced ? rows(EXPERIENCE) : null}
        </Card>
        {SECTIONS.map((sec) => (sec.id !== 'basic' && sec.id !== 'personal' ? group(sec.heading, sec.fields) : null))}
      </View>
    );
  };

  const current = steps[step]!;
  const isLast = step === steps.length - 1;

  return (
    <View style={{ gap: 18 }}>
      {quickAdd.sheet}
      <View style={{ gap: 8 }}>
        <Text style={[type.meta, { color: c['ink-muted'] }]}>{`Step ${step + 1} of ${steps.length} · ${current.title}`}</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {steps.map((st, i) => (
            <Pressable
              key={st.id}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${st.title}`}
              disabled={i > step}
              onPress={() => setStep(i)}
              style={[s.bar, { backgroundColor: i <= step ? c.primary : c.muted }]}
            />
          ))}
        </View>
      </View>

      {current.sections.includes('basic') ? renderSection('basic') : null}
      {current.sections.includes('personal') ? renderSection('personal') : null}
      {current.sections.includes('education') ? (
        <View style={{ gap: 14 }}>
          <SectionTitle>Education Details</SectionTitle>
          {renderRepeater(EDUCATION)}
        </View>
      ) : null}
      {current.sections.includes('experience') ? (
        <View style={{ gap: 14 }}>
          <SectionTitle>Employement Experience Details</SectionTitle>
          {renderField(EMP_EXP_FIELD)}
          {experienced ? renderRepeater(EXPERIENCE) : null}
        </View>
      ) : null}
      {current.sections.filter((id) => ['salary', 'bank', 'earnings', 'checklist'].includes(id)).map(renderSection)}
      {current.id === 'review' ? renderReview() : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {step > 0 ? (
          <View style={{ flex: 1 }}>
            <Button label="Back" variant="outline" onPress={() => setStep((i) => Math.max(0, i - 1))} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          {isLast ? (
            <Button label={isEdit ? 'Update User' : 'Add User'} busy={submitting} onPress={submit} />
          ) : (
            <Button label="Next" onPress={next} />
          )}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flex: 1, height: 4, borderRadius: radius.pill },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
