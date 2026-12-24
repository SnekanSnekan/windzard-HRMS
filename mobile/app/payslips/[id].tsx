import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  amount,
  deductionsOf,
  earningsOf,
  deletePayslip,
  getPayslip,
  payslipEmployee,
  payslipKeys,
  payslipTone,
  type Payslip,
} from '../../src/api/payslips';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../src/components/ui';
import { formatMonth, formatRupees } from '../../src/lib/format';
import { useColors } from '../../src/theme/theme';
import { radius, type } from '../../src/theme/type';
import { Badge, Button, Card, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { canAny } from '../../src/lib/can';
import { useAccess } from '../../src/lib/session';
import { payslipHtml } from '../../src/payslips/pdf';

// One payslip: employee and account details, Earnings, Deductions and the totals, with the same
// labels as the web template (src/features/payslips/payslip-template.tsx). "Download PDF" saves
// the template as a PDF; "Share" opens the system share sheet with it.

export default function PayslipDetailScreen() {
  const c = useColors();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: payslipKeys.one(id ?? ''), queryFn: () => getPayslip(id ?? ''), enabled: Boolean(id) });
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const router = useRouter();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const canEdit = canAny(access, ['PY-PSL:edit']);
  const canDelete = canAny(access, ['PY-PSL:delete']);
  const remove = useMutation({
    mutationFn: () => deletePayslip(id ?? ''),
    onSuccess: (message) => {
      toast(message ?? 'Payslip deleted');
      void qc.invalidateQueries({ queryKey: payslipKeys.all });
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  async function askDelete() {
    const ok = await confirm({ title: 'Delete this payslip?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  }

  async function makePdf(p: Payslip): Promise<string> {
    const { uri } = await Print.printToFileAsync({ html: payslipHtml(p), base64: false });
    return uri;
  }

  async function run(kind: 'download' | 'share', p: Payslip) {
    setBusy(kind);
    try {
      const uri = await makePdf(p);
      if (!(await Sharing.isAvailableAsync())) {
        toast('Sharing is not available on this device', 'danger');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: kind === 'download' ? 'Save payslip PDF' : 'Share payslip',
      });
    } catch {
      toast('Could not create the payslip PDF', 'danger');
    } finally {
      setBusy(null);
    }
  }

  const p = q.data;
  const emp = p ? payslipEmployee(p) : null;

  return (
    <ScreenFrame
      title="Payslip"
      subtitle={p ? `PAYSLIP Period: ${formatMonth(p.payslipDateAndTime)}` : undefined}
      footer={
        p ? (
          <View style={{ gap: 10 }}>
          {canEdit || canDelete ? (
            <View style={s.actions}>
              {canEdit ? (
                <View style={{ flex: 1 }}>
                  <Button label="Edit" variant="outline" singleLine onPress={() => router.push({ pathname: '/payslips/edit/[id]', params: { id: p._id } })} />
                </View>
              ) : null}
              {canDelete ? (
                <View style={{ flex: 1 }}>
                  <Button label="Delete" variant="danger" singleLine busy={remove.isPending} onPress={() => void askDelete()} />
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={s.actions}>
            <View style={{ flex: 1 }}>
              <Button
                label="Download PDF"
                busy={busy === 'download'}
                disabled={busy !== null}
                singleLine
                icon={(fg) => <Icon name="download" size={18} color={fg} />}
                onPress={() => void run('download', p)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Share"
                variant="outline"
                busy={busy === 'share'}
                disabled={busy !== null}
                singleLine
                icon={(fg) => <Icon name="share" size={18} color={fg} />}
                onPress={() => void run('share', p)}
              />
            </View>
          </View>
          </View>
        ) : undefined
      }
    >
      {q.isPending ? (
        <>
          <Skeleton height={140} label="Loading payslip" />
          <Skeleton height={220} />
          <Skeleton height={200} />
        </>
      ) : q.isError || !p || !emp ? (
        <ErrorBox message={q.error?.message ?? 'Payslip not found'} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <View style={[s.hero, { backgroundColor: c.hero }]}>
            <View style={s.heroTop}>
              <Text style={[type.overline, { color: 'rgba(255,255,255,0.7)' }]}>Total Earnings</Text>
              {p.status ? <Badge tone={payslipTone(p.status)}>{p.status}</Badge> : null}
            </View>
            <Text style={[type.hero, { color: '#ffffff' }]}>{formatRupees(amount(p.netEarnings))}</Text>
            <Text style={[type.meta, { color: 'rgba(255,255,255,0.7)' }]}>{formatMonth(p.payslipDateAndTime)}</Text>
          </View>

          <Card>
            <SectionTitle>Employee Details</SectionTitle>
            <DetailRow label="Name" value={emp.name} />
            <DetailRow label="Employee ID" value={emp.employeeId} />
            <DetailRow label="Designation" value={emp.designation} />
            <DetailRow label="Location" value={emp.location} />
            <DetailRow label="Shift" value={emp.shift} />
          </Card>

          <Card>
            <SectionTitle>Account Details</SectionTitle>
            <DetailRow label="Pan No" value={emp.panNumber} />
            <DetailRow label="PF. No" value={emp.pfNumber} />
            <DetailRow label="Bank Name" value={emp.bankName} />
            <DetailRow label="Account No" value={emp.accountNumber} />
          </Card>

          <Card>
            <SectionTitle>Earnings</SectionTitle>
            {earningsOf(p).map((row) => (
              <DetailRow key={row.label} label={row.label} value={formatRupees(amount(row.value))} />
            ))}
            <View style={[s.rule, { backgroundColor: c.line }]} />
            <DetailRow label="Total Amount Paid" value={formatRupees(amount(p.totalEarnings))} strong />
          </Card>

          <Card>
            <SectionTitle>Deductions</SectionTitle>
            {deductionsOf(p).map((row) => (
              <DetailRow key={row.label} label={row.label} value={formatRupees(amount(row.value))} />
            ))}
            {amount(p.lossOfPayDays) ? <DetailRow label="Loss of Pay days" value={String(amount(p.lossOfPayDays))} /> : null}
            <View style={[s.rule, { backgroundColor: c.line }]} />
            <DetailRow label="Total Deductions" value={formatRupees(amount(p.totalDeductions))} strong />
          </Card>

          <View style={[s.net, { backgroundColor: c.accent }]}>
            <Text style={[type.item, { color: c['accent-ink'], flex: 1 }]}>Total Earnings</Text>
            <Text style={[type.number, { color: c['accent-ink'] }]}>{formatRupees(amount(p.netEarnings))}</Text>
          </View>
        </>
      )}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 20, gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rule: { height: StyleSheet.hairlineWidth },
  net: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, padding: 16, gap: 12 },
  actions: { flexDirection: 'row', gap: 10 },
});
