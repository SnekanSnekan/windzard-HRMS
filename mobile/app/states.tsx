import { statesConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's states master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function StatesScreen() {
  return <MasterScreen config={statesConfig} />;
}
