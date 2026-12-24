import { useLocalSearchParams } from 'expo-router';
import { LetterEditor } from '../../../src/admin/letter-form';

// Update Employee Letter (web /employee-letters/[id]/edit) — LT-ISS:edit.
export default function EditLetterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LetterEditor id={id} />;
}
