import { designationsConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's designations master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function DesignationsScreen() {
  return <MasterScreen config={designationsConfig} />;
}
