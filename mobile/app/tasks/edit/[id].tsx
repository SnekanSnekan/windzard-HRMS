import { useLocalSearchParams } from 'expo-router';
import { TaskEditor } from '../../../src/admin/task-form';

// Update Task (web /tasks/[id]/edit) — SS-TSK:edit (own) or TK-TSK:edit.
export default function EditTaskScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  return <TaskEditor id={id} />;
}
