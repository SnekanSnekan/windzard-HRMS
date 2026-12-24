import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { createLeaveRequest, getLeaveRequest, leaveKeys, updateLeaveRequest } from '../../src/api/leave';
import { ScreenFrame } from '../../src/components/screen-frame';
import { istDayOf } from '../../src/lib/format';
import { useUser } from '../../src/lib/session';
import { Button, Card, ErrorBox, Skeleton, TextField, useToast } from '../../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';
import { Tiles } from '../../src/ui/request-parts';

// Create / Update Leave Request — the web's form (src/features/leave-requests/config.tsx):
// "How Many Days" (1 Day / More Than 1 Day, form-only), Start Date, End Date (hidden for one
// day: the start date is sent as the end date too), Reason. ?id= opens it as an update.

const ONE_DAY = 'one';
const MANY_DAYS = 'many';
type HowMany = typeof ONE_DAY | typeof MANY_DAYS;
const HOW_MANY = [
  { id: ONE_DAY, label: '1 Day' },
  { id: MANY_DAYS, label: 'More Than 1 Day' },
] as const;

const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
/** The office day: 09:30 – 18:30 IST, sent as ISO instants. */
const startOf = (day: string) => new Date(`${day}T09:30:00+05:30`).toISOString();
const endOf = (day: string) => new Date(`${day}T18:30:00+05:30`).toISOString();

type Errors = Partial<Record<'howMany' | 'startDate' | 'endDate' | 'reason', string>>;

export default function LeaveFormScreen() {
  const router = useRouter();
  const me = useUser();
  const toast = useToast();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);

  const existing = useQuery({
    queryKey: ['leave-requests', 'detail', id ?? ''],
    queryFn: () => getLeaveRequest(id!),
    enabled: editing,
  });

  // nothing picked on a new request: How Many Days is required
  const [howMany, setHowMany] = useState<HowMany | ''>('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [initial, setInitial] = useState({ start: '', end: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [picker, setPicker] = useState<'start' | 'end' | null>(null);

  // prefill once the record is read (update)
  useEffect(() => {
    const r = existing.data;
    if (!r) return;
    const s = r.startDate ? istDayOf(r.startDate) : '';
    const e = r.endDate ? istDayOf(r.endDate) : s;
    setStart(s);
    setEnd(e);
    setHowMany(s && e && s !== e ? MANY_DAYS : ONE_DAY);
    setReason(r.reason && r.reason !== 'nil' ? r.reason : '');
    setInitial({ start: s, end: e });
  }, [existing.data]);

  function validate(): Errors {
    const out: Errors = {};
    const today = todayIst();
    if (!howMany) out.howMany = 'How Many Days is required';
    if (!start) out.startDate = 'Start Date is required';
    else if (start !== initial.start && start < today) out.startDate = 'Date cannot be in the past';
    if (howMany === MANY_DAYS) {
      if (!end) out.endDate = 'End Date is required';
      else if (end !== initial.end && end < today) out.endDate = 'Date cannot be in the past';
      else if (start && end < start) out.endDate = 'Cannot be before the start date';
    }
    if (!reason.trim()) out.reason = 'Reason is required';
    return out;
  }

  const save = useMutation({
    mutationFn: () => {
      const body = {
        startDate: startOf(start),
        endDate: endOf(howMany === ONE_DAY ? start : end),
        reason: reason.trim(),
      };
      return editing ? updateLeaveRequest(id!, body) : createLeaveRequest(body, me?._id ?? '');
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
      toast(editing ? 'Leave Request Updated Successfully' : 'Leave Requests created successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const found = validate();
    setErrors(found);
    if (!Object.keys(found).length) save.mutate();
  }

  const minDay = (current: string) => {
    const today = todayIst();
    return current && current < today ? current : today;
  };

  return (
    <ScreenFrame
      title={editing ? 'Update Leave Request' : 'Create Leave Request'}
      subtitle={editing ? 'Change the dates or the reason' : 'Request time off for approval'}
      footer={<Button label="Submit" busy={save.isPending} disabled={editing && !existing.data} onPress={submit} />}
    >
      {editing && existing.isPending ? (
        <Skeleton height={280} label="Loading leave request" />
      ) : editing && (existing.error || !existing.data) ? (
        <ErrorBox
          message={existing.error?.message ?? 'This leave request could not be found'}
          onRetry={() => void existing.refetch()}
        />
      ) : (
        <Card>
          <Tiles
            label="How Many Days"
            options={HOW_MANY}
            value={howMany}
            required
            error={errors.howMany}
            onChange={(v) => {
              setHowMany(v);
              setErrors((e) => ({ ...e, howMany: undefined, endDate: undefined }));
            }}
          />
          <DateInput
            label="Start Date"
            required
            value={start ? dayLabel(start) : ''}
            placeholder="Select a date"
            error={errors.startDate}
            onPress={() => setPicker('start')}
          />
          {howMany === MANY_DAYS ? (
            <DateInput
              label="End Date"
              required
              value={end ? dayLabel(end) : ''}
              placeholder="Select a date"
              error={errors.endDate}
              onPress={() => setPicker('end')}
            />
          ) : null}
          <View>
            <TextField
              label="Reason"
              required
              value={reason}
              onChangeText={(t) => {
                setReason(t);
                if (errors.reason) setErrors((e) => ({ ...e, reason: undefined }));
              }}
              multiline
              maxLength={1000}
              error={errors.reason}
              hint={howMany === ONE_DAY ? 'A single day uses the start date as the end date too.' : undefined}
            />
          </View>
        </Card>
      )}
      {picker ? (
        <DatePickerSheet
          open
          title={picker === 'start' ? 'Start Date' : 'End Date'}
          value={picker === 'start' ? start : end}
          min={picker === 'start' ? minDay(initial.start) : start && start > minDay(initial.end) ? start : minDay(initial.end)}
          onPick={(day) => {
            if (picker === 'start') {
              setStart(day);
              if (end && end < day) setEnd('');
              setErrors((e) => ({ ...e, startDate: undefined }));
            } else {
              setEnd(day);
              setErrors((e) => ({ ...e, endDate: undefined }));
            }
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </ScreenFrame>
  );
}
