import { salesStatusConfig } from '../src/master/configs';
import { MasterScreen } from '../src/master/master-screen';

// The web's sales-status master-data page (src/features/master-data/configs.tsx), on the shared master screen.
export default function SalesStatusScreen() {
  return <MasterScreen config={salesStatusConfig} />;
}
