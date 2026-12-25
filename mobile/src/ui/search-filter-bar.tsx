import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../components/icon';
import { useColors } from '../theme/theme';
import { type } from '../theme/type';

// A list page's search box with the round Filters button on its right (the web's table toolbar).
// While a filter is on, a Reset button sits next to it.
// The badge counts the filters that are on; the search text is not one of them.

type SearchProps = {
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
  placeholder: string;
  /** Accessible name of the search box. */
  label: string;
};

export function SearchBox({ value, onChangeText, onClear, placeholder, label }: SearchProps) {
  const c = useColors();
  return (
    <View style={[s.search, { backgroundColor: c.surface, borderColor: c.line }]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c['ink-muted']}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[type.body, s.input, { color: c.ink }]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={onClear}>
          <Icon name="x" size={16} color={c['ink-muted']} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function SearchFilterBar({
  activeCount,
  onOpenFilters,
  onReset,
  ...search
}: SearchProps & {
  activeCount: number;
  onOpenFilters: () => void;
  /** Turns every counted filter off; the search text stays. */
  onReset: () => void;
}) {
  const c = useColors();
  const on = activeCount > 0;
  return (
    <View style={s.bar}>
      <SearchBox {...search} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={on ? `Filters, ${activeCount} on` : 'Filters'}
        onPress={onOpenFilters}
        style={[s.button, { backgroundColor: on ? c.hero : c.surface, borderColor: on ? c.hero : c.line }]}
      >
        <Icon name="filter" size={20} color={on ? '#ffffff' : c.ink} />
        {on ? (
          <View style={[s.badge, { backgroundColor: c.primary, borderColor: c.surface }]}>
            <Text style={[type.caption, { color: c['on-primary'], fontSize: 10, lineHeight: 14 }]}>{activeCount}</Text>
          </View>
        ) : null}
      </Pressable>
      {on ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset filters"
          onPress={onReset}
          style={({ pressed }) => [s.reset, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.7 }]}
        >
          <Text style={[type.meta, { color: c.primary }]}>Reset</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 10 },
  search: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, minHeight: 48 },
  input: { flex: 1, paddingVertical: 10 },
  button: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  reset: { height: 48, borderRadius: 24, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
});
