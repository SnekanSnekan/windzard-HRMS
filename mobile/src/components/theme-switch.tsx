import { Pressable, StyleSheet, Text, View } from 'react-native';
import { setThemeChoice, useColors, useThemeChoice, type ThemeChoice } from '../theme/theme';
import { type } from '../theme/type';
import { Icon, type IconName } from './icon';

// Light / Dark / System, the same three choices as the web. Copied from the Enterprise app's
// components/theme-switch.tsx (commit c0679c14); the selected pill is the HRMS hero colour.

const OPTIONS: readonly { id: ThemeChoice; label: string; icon: IconName }[] = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'System', icon: 'monitor' },
];

export function ThemeSwitch() {
  const c = useColors();
  const theme = useThemeChoice();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={[s.group, { backgroundColor: c.muted }]}>
      {OPTIONS.map((o) => {
        const on = theme === o.id;
        return (
          <Pressable
            key={o.id}
            onPress={() => setThemeChoice(o.id)}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: on }}
            style={[s.option, on && { backgroundColor: c.hero }]}
          >
            <Icon name={o.icon} size={16} color={on ? '#ffffff' : c['ink-muted']} />
            <Text style={[type.meta, { color: on ? '#ffffff' : c['ink-muted'] }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  group: { flexDirection: 'row', borderRadius: 999, padding: 4, gap: 4 },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 999 },
});
