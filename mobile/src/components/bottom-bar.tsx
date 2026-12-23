import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { initials } from '../api/types';
import { dockFor, type DockTab } from '../lib/nav';
import { useSession } from '../lib/session';
import { DOCK, useColors, useIsDark } from '../theme/theme';
import { FONT } from '../theme/type';
import { Icon } from './icon';

// The floating dock. Adapted from the Enterprise app's components/bottom-bar.tsx (commit
// c0679c14): same springs and layout — inactive tabs are icons, the active tab is a compact pill
// that hugs its icon and label. Changes: HRMS tabs per role (lib/nav.ts dockFor), the pill is the
// HRMS red (#e6494c), the dock the HRMS inverse surface, labels in Poppins.

const INACTIVE = 'rgba(255,255,255,0.62)';
const PILL_OFF = 'rgba(230,73,76,0)'; // HRMS red, fully transparent: the fill fades, not greys
const TAB = 48;
const ICON = 28;
const SIDE = (TAB - ICON) / 2;

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Detail and form screens light up the tab they belong to. */
const OWNER: Record<string, string> = {
  '/leave': '/requests',
  '/payslip-requests': '/requests',
  '/approvals': '/approvals',
};

function indexOf(tabs: readonly DockTab[], pathname: string) {
  const owner = Object.entries(OWNER).find(([p]) => under(pathname, p))?.[1];
  return tabs.findIndex((t) => under(pathname, t.href) || t.href === owner);
}

const HIDDEN = new Set(['/', '/login']);

export function BottomBar() {
  const session = useSession();
  const dock = dockFor(session?.access);
  if (!session || !dock.tabs.length) return null;
  return <Dock key={dock.key} tabs={dock.tabs} avatar={initials(session.user)} />;
}

function Dock({ tabs, avatar }: { tabs: readonly DockTab[]; avatar: string }) {
  const c = useColors();
  const dark = useIsDark();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const current = indexOf(tabs, pathname);
  const [on] = useState(() => tabs.map((_, i) => new Animated.Value(i === current ? 1 : 0)));
  const [labelW, setLabelW] = useState(() => tabs.map((t) => t.label.length * 8 + 8));

  const select = useCallback(
    (to: number) =>
      Animated.parallel(
        on.map((v, i) =>
          Animated.spring(v, {
            toValue: i === to ? 1 : 0,
            useNativeDriver: false, // widths and colours can't run on the native driver
            damping: 18,
            stiffness: 220,
            mass: 0.8,
          }),
        ),
      ).start(),
    [on],
  );

  useEffect(() => {
    if (current >= 0) select(current);
  }, [current, select]);

  if (HIDDEN.has(pathname)) return null;

  function press(t: DockTab, i: number) {
    if (pathname === t.href) return;
    select(i);
    router.navigate(t.href);
  }

  return (
    <View pointerEvents="box-none" style={[s.wrap, { paddingBottom: insets.bottom + 10 }]}>
      <View
        accessibilityRole="tablist"
        style={[
          s.dock,
          { backgroundColor: dark ? DOCK.dark : DOCK.light },
          dark && { borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
        ]}
      >
        {tabs.map((t, i) => {
          const selected = i === current;
          const k = on[i]!;
          const w = labelW[i]!;
          return (
            <Animated.View
              key={t.id}
              style={[
                s.tab,
                {
                  width: k.interpolate({ inputRange: [0, 1], outputRange: [TAB, TAB + w] }),
                  backgroundColor: k.interpolate({ inputRange: [0, 1], outputRange: [PILL_OFF, c.primary] }),
                },
              ]}
            >
              <Pressable
                onPress={() => press(t, i)}
                accessibilityRole="tab"
                accessibilityLabel={t.label}
                accessibilityState={{ selected }}
                style={({ pressed }) => [s.press, pressed && !selected && { opacity: 0.6 }]}
              >
                <View style={s.icon}>
                  {t.icon === 'avatar' ? (
                    <>
                      <View style={[s.avatar, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                        <Text style={[s.avatarText, { color: '#ffffff' }]}>{avatar}</Text>
                      </View>
                      <Animated.View
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={[s.avatar, s.layer, { backgroundColor: '#ffffff', opacity: k }]}
                      >
                        <Text style={[s.avatarText, { color: c.primary }]}>{avatar}</Text>
                      </Animated.View>
                    </>
                  ) : (
                    <>
                      <Icon name={t.icon} size={21} color={INACTIVE} />
                      <Animated.View style={[s.layer, { opacity: k }]}>
                        <Icon name={t.icon} size={21} color="#ffffff" />
                      </Animated.View>
                    </>
                  )}
                </View>
                <Animated.View
                  accessibilityElementsHidden={!selected}
                  importantForAccessibility={selected ? 'auto' : 'no-hide-descendants'}
                  style={[
                    s.labelBox,
                    {
                      width: k.interpolate({ inputRange: [0, 1], outputRange: [0, w] }),
                      opacity: k.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] }),
                    },
                  ]}
                >
                  <Text numberOfLines={1} style={[s.label, { width: w }]}>
                    {t.label}
                  </Text>
                </Animated.View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
      {/* Off-screen copies of the labels at their natural width: sizes each pill to its text. */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.measure}>
        {tabs.map((t, i) => (
          <Text
            key={t.id}
            onLayout={(e) => {
              const next = Math.ceil(e.nativeEvent.layout.width);
              setLabelW((prev) => (prev[i] === next ? prev : prev.map((v, j) => (j === i ? next : v))));
            }}
            style={s.label}
          >
            {t.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 8 },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    borderRadius: 30,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  tab: { height: TAB, borderRadius: TAB / 2, overflow: 'hidden' },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SIDE },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute' },
  labelBox: { overflow: 'hidden' },
  measure: { position: 'absolute', top: 0, left: -10000, width: 2000, flexDirection: 'row', alignItems: 'flex-start', opacity: 0 },
  label: { paddingLeft: 8, paddingRight: 4, color: '#ffffff', fontFamily: FONT.semibold, fontSize: 13, letterSpacing: 0.2 },
  avatar: { width: ICON, height: ICON, borderRadius: ICON / 2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT.bold, fontSize: 11 },
});
