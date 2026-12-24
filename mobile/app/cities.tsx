import { citiesConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's cities master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function CitiesScreen() {
  return <MasterScreen config={citiesConfig} />;
}
