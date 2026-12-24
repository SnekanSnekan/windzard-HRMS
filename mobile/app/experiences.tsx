import { experiencesConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's experiences master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function ExperiencesScreen() {
  return <MasterScreen config={experiencesConfig} />;
}
