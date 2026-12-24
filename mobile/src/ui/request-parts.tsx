import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icon';
import { Avatar } from '../components/ui';
import { approvalLabel, approvalTone, leaveDays, personInitials, personName, type LeaveRequest } from '../api/leave';
import { statusLabel, statusTone, type PayslipRequest } from '../api/payslip-requests';
import { formatDate, formatMonth } from '../lib/format';
import { useColors } from '../theme/theme';
import { radius, type } from '../theme/type';
import { Badge, Button, ListItem, Sheet, TextField } from './components';

// Pieces shared by the Requests, Approvals and request detail screens.

const TZ = 'Asia/Kolkata';
const dayMonth = (v: string) => new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: TZ });
const yearOf = (v: string) => new Date(v).toLocaleDateString('en-IN', { year: 'numeric', timeZone: TZ });

/** "23 Dec – 24 Dec 2026"; one day: "23 Dec 2026"; across years: "30 Dec 2026 – 02 Jan 2027". */
export function dateRange(start?: string | null, end?: string | null): string {
  if (!start) return '—';
  if (!end || formatDate(start) === formatDate(end)) return formatDate(start);
  return yearOf(start) === yearOf(end) ? `${dayMonth(start)} – ${formatDate(end)}` : `${formatDate(start)} – ${formatDate(end)}`;
}

export const daysLabel = (n: number) => (n === 1 ? '1 day' : `${n} days`);

/** The web shows "Nil" for an empty or "nil" value. */
export const nil = (v?: string | null) => (v && v.trim() && v.trim().toLowerCase() !== 'nil' ? v.trim() : 'Nil');

export function LeaveRow({ row, showPerson = false, onPress }: { row: LeaveRequest; showPerson?: boolean; onPress: () => void }) {
  const days = leaveDays(row.startDate, row.endDate);
  return (
    <ListItem
      title={showPerson ? personName(row.requestedBy) : dateRange(row.startDate, row.endDate)}
      subtitle={showPerson ? `Leave Request · ${dateRange(row.startDate, row.endDate)}` : `${daysLabel(days)} · ${nil(row.reason)}`}
      meta={showPerson ? `${daysLabel(days)} · ${nil(row.reason)}` : undefined}
      left={showPerson ? <Avatar initials={personInitials(row.requestedBy)} size={40} /> : undefined}
      right={<Badge tone={approvalTone(row.approvalStatus)}>{approvalLabel(row.approvalStatus)}</Badge>}
      onPress={onPress}
      accessibilityLabel={`Leave request ${dateRange(row.startDate, row.endDate)}, ${approvalLabel(row.approvalStatus)}`}
    />
  );
}

export function PayslipRequestRow({
  row,
  showPerson = false,
  onPress,
}: {
  row: PayslipRequest;
  showPerson?: boolean;
  onPress: () => void;
}) {
  const month = formatMonth(row.payslipPeriod);
  return (
    <ListItem
      title={showPerson ? personName(row.requestedBy) : month}
      subtitle={showPerson ? `Payslip Request · ${month}` : `Requested on ${formatDate(row.createdAt)}`}
      meta={nil(row.remarks) === 'Nil' ? undefined : nil(row.remarks)}
      left={showPerson ? <Avatar initials={personInitials(row.requestedBy)} size={40} /> : undefined}
      right={<Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>}
      onPress={onPress}
      accessibilityLabel={`Payslip request ${month}, ${statusLabel(row.status)}`}
    />
  );
}

/** Text someone typed (reason, remarks), shown as written on a tinted block. */
export function NoteBlock({ label, text }: { label: string; text?: string | null }) {
  const c = useColors();
  return (
    <View accessibilityLabel={label} style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c['ink-muted'] }]}>{label}</Text>
      <Text style={[type.body, { color: c.ink, backgroundColor: c.muted, borderRadius: radius.md, padding: 12 }]}>{nil(text)}</Text>
    </View>
  );
}

/** Slot-grid tiles (the Enterprise §5.4 pattern): selected = primary fill, white text. */
export function Tiles<T extends string>({
  label,
  options,
  value,
  onChange,
  required = false,
  error,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  /** '' when nothing is picked yet */
  value: T | '';
  onChange: (id: T) => void;
  required?: boolean;
  error?: string | undefined;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.tiles}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.id)}
              style={[
                s.tile,
                on
                  ? { backgroundColor: c.primary, borderColor: c.primary }
                  : { backgroundColor: c.surface, borderColor: error ? c.destructive : c.line },
              ]}
            >
              <Text style={[type.meta, { color: on ? '#ffffff' : c.ink }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: c.destructive }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** A small pill button for a screen header ("+ New"). */
export function HeaderPill({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: pressed ? c['primary-hover'] : c.primary }]}
    >
      <Icon name="plus" size={16} color="#ffffff" />
      <Text style={[type.meta, { color: '#ffffff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Approve / Reject with remarks, in a bottom sheet. */
export function DecideSheet({
  open,
  decision,
  title,
  remarksLabel = 'Approval Remarks',
  busy,
  onSubmit,
  onClose,
}: {
  open: boolean;
  decision: 'yes' | 'no';
  title: string;
  remarksLabel?: string;
  busy: boolean;
  onSubmit: (remarks: string) => void;
  onClose: () => void;
}) {
  const [remarks, setRemarks] = useState('');
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <TextField
        label={remarksLabel}
        value={remarks}
        onChangeText={setRemarks}
        multiline
        maxLength={1000}
        placeholder="Input your Description Here"
      />
      <Button
        label={decision === 'yes' ? 'Approve' : 'Reject'}
        variant={decision === 'yes' ? 'primary' : 'danger'}
        busy={busy}
        onPress={() => onSubmit(remarks)}
      />
      <Button label="Cancel" variant="outline" disabled={busy} onPress={onClose} />
    </Sheet>
  );
}

/** Two buttons side by side. */
export function ActionRow({ children }: { children: ReactNode }) {
  return <View style={s.actions}>{children}</View>;
}
export function ActionCell({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1 }}>{children}</View>;
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 48, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 14, borderRadius: radius.pill },
  actions: { flexDirection: 'row', gap: 10 },
});
