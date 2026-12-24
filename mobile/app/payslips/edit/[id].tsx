import { useLocalSearchParams } from 'expo-router';
import { PayslipEditor } from '../../../src/admin/payslip-form';

// Update Payslip (web /payslips/[id]/edit) — PY-PSL:edit.
export default function EditPayslipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PayslipEditor id={id} />;
}
