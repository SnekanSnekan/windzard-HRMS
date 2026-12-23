import { View } from 'react-native';
import { useColors } from '../src/theme/theme';

// The entry route: the auth guard in _layout sends the person to /login or their home.
export default function Index() {
  const c = useColors();
  return <View style={{ flex: 1, backgroundColor: c.canvas }} />;
}
