import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import LOGO from '../../assets/images/splash-logo.png';
import LOGO_ON_DARK from '../../assets/images/splash-logo-dark.png';
import MARK from '../../assets/images/mark.png';
import { noNil } from '../lib/format';
import { useColors, useIsDark } from '../theme/theme';
import { type, radius } from '../theme/type';
import { Icon, type IconName } from './icon';

// Brand and small display pieces. Adapted from the Enterprise app's components/ui.tsx (commit
// c0679c14): the logo files are the HRMS web's (public/brand), colours are HRMS roles.

const LOGO_RATIO = 1150 / 598;
const MARK_RATIO = 250 / 200;

/** The Windzard wordmark; the light-ink variant on dark surfaces. */
export function Logo({ height = 40, onDark = false }: { height?: number; onDark?: boolean }) {
  const dark = useIsDark();
  return (
    <Image
      source={onDark || dark ? LOGO_ON_DARK : LOGO}
      accessibilityRole="image"
      accessibilityLabel="Windzard"
      style={{ height, width: height * LOGO_RATIO }}
      resizeMode="contain"
    />
  );
}

/** The swirl mark alone (header, small spaces). */
export function Mark({ height = 28 }: { height?: number }) {
  return (
    <Image
      source={MARK}
      accessibilityRole="image"
      accessibilityLabel="Windzard"
      style={{ height, width: height * MARK_RATIO }}
      resizeMode="contain"
    />
  );
}

export function IconBubble({ name, size = 40, fg, bg }: { name: IconName; size?: number; fg: string; bg: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.45} color={fg} />
    </View>
  );
}

/** Initials avatar, the web's tinted circle. */
export function Avatar({ initials, size = 40 }: { initials: string; size?: number }) {
  const c = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[type.meta, { color: c['accent-ink'], fontSize: size * 0.36, lineHeight: size * 0.5 }]}>{initials}</Text>
    </View>
  );
}

export function Overline({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[type.overline, { color: c['ink-muted'] }, style]}>{children}</Text>;
}

/** Card heading with an optional right-side action ("See all"). */
export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={[type.section, { color: c.ink, flex: 1 }]}>
        {children}
      </Text>
      {right}
    </View>
  );
}

/** A label on the left and its value on the right (copied from Enterprise record-parts). */
export function DetailRow({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  const c = useColors();
  return (
    <View style={styles.detail}>
      <Text style={[type.meta, { color: c['ink-muted'], flexShrink: 0 }]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[strong ? type.item : type.body, type.tabular, { color: c.ink, flexShrink: 1, textAlign: 'right' }]}>
          {typeof value === 'number' ? value : noNil(value) || '—'}
        </Text>
      ) : (
        <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{value}</View>
      )}
    </View>
  );
}

/** A small stat tile: overline label, big tabular number, optional caption. */
export function StatTile({
  label,
  value,
  caption,
  icon,
  style,
}: {
  label: string;
  value: string;
  caption?: string;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: c.surface, borderColor: c.line }, style]}>
      {icon ? <IconBubble name={icon} size={32} fg={c['accent-ink']} bg={c.accent} /> : null}
      <Text style={[type.overline, { color: c['ink-muted'] }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[type.number, { color: c.ink }]} numberOfLines={1}>
        {value}
      </Text>
      {caption ? (
        <Text style={[type.caption, { color: c['ink-muted'] }]} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  tile: { flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: 14, gap: 4 },
});
