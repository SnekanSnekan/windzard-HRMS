import { taskStatusConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's task-status master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function TaskStatusScreen() {
  return <MasterScreen config={taskStatusConfig} />;
}
