import { Pressable, StyleSheet } from 'react-native';
import { setThemeChoice, useColors, useIsDark } from '../theme/theme';
import { Icon } from './icon';

// Header theme button, as the web's ThemeToggle: one tap flips what is on screen, so someone on
// System gets the opposite of what they see. System itself is still chosen in Settings / More.

export function ThemeToggle() {
  const c = useColors();
  const dark = useIsDark();
  const next = dark ? 'light' : 'dark';
  return (
    <Pressable
      onPress={() => setThemeChoice(next)}
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${next} theme`}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [s.button, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.7 }]}
    >
      <Icon name={dark ? 'moon' : 'sun'} size={20} color={c.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
