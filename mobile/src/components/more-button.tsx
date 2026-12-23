import { Pressable, StyleSheet } from 'react-native';
import { setDrawerOpen, useDrawerOpen } from '../lib/drawer';
import { useColors } from '../theme/theme';
import { Icon } from './icon';

// Header "More" button: opens the module drawer. Copied from the Enterprise app's
// components/more-button.tsx (commit c0679c14), HRMS colours.

export function MoreButton() {
  const c = useColors();
  const open = useDrawerOpen();
  return (
    <Pressable
      onPress={() => setDrawerOpen(true)}
      accessibilityRole="button"
      accessibilityLabel="More"
      accessibilityHint="Opens the full menu"
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [s.button, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.7 }]}
    >
      <Icon name="menu" size={20} color={c.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
