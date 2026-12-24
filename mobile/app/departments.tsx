import { departmentsConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's departments master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function DepartmentsScreen() {
  return <MasterScreen config={departmentsConfig} />;
}
