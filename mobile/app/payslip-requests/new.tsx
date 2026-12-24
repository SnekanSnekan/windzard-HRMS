import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  createPayslipRequest,
  getPayslipRequest,
  monthValue,
  payslipRequestKeys,
  updatePayslipRequest,
} from '../../src/api/payslip-requests';
import { ScreenFrame } from '../../src/components/screen-frame';
import { Button, Card, ErrorBox, Skeleton, useToast } from '../../src/ui/components';
import { DateInput, DatePickerSheet, monthLabel } from '../../src/ui/date-picker-sheet';
import { useUser } from '../../src/lib/session';

// Add / update a Payslip Request — the web's employee form (src/features/payslips/
// payslip-requests.tsx): one field, "Payslip Month". Status, remarks, approver and the attached
// payslip are set by PY-REQ:approve. ?id= opens it as an update.

export default function PayslipRequestFormScreen() {
  const router = useRouter();
  const me = useUser();
  const toast = useToast();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);

  const existing = useQuery({
    queryKey: ['payslip-requests', 'detail', id ?? ''],
    queryFn: () => getPayslipRequest(id!),
    enabled: editing,
  });

  const [month, setMonth] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (existing.data) setMonth(monthValue(existing.data.payslipPeriod));
  }, [existing.data]);

  const save = useMutation({
    mutationFn: () => (editing ? updatePayslipRequest(id!, month) : createPayslipRequest(month, me?._id ?? '')),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: payslipRequestKeys.all });
      toast(editing ? 'Payslip Requests Updated Successfully' : 'Payslip Requests Created Successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    if (!month) return setError('Payslip Month is required');
    setError(undefined);
    save.mutate();
  }

  return (
    <ScreenFrame
      title={editing ? 'Update Request' : 'Add Request'}
      subtitle="Ask HR for a month's payslip"
      footer={<Button label="Submit" busy={save.isPending} disabled={editing && !existing.data} onPress={submit} />}
    >
      {editing && existing.isPending ? (
        <Skeleton height={140} label="Loading payslip request" />
      ) : editing && (existing.error || !existing.data) ? (
        <ErrorBox
          message={existing.error?.message ?? 'This payslip request could not be found'}
          onRetry={() => void existing.refetch()}
        />
      ) : (
        <Card>
          <DateInput
            label="Payslip Month"
            required
            value={month ? monthLabel(month) : ''}
            placeholder="Select a month"
            error={error}
            onPress={() => setPicking(true)}
          />
        </Card>
      )}
      {picking ? (
        <DatePickerSheet
          open
          mode="month"
          title="Payslip Month"
          value={month}
          onPick={(m) => {
            setMonth(m);
            setError(undefined);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </ScreenFrame>
  );
}
