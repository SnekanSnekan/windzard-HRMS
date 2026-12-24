import { clientsConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's clients master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function ClientsScreen() {
  return <MasterScreen config={clientsConfig} />;
}
