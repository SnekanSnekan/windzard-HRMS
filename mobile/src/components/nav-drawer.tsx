import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fullName, initials } from '../api/types';
import { setDrawerOpen, useDrawerOpen } from '../lib/drawer';
import { navFor } from '../lib/nav';
import { useSession } from '../lib/session';
import { useColors } from '../theme/theme';
import { type } from '../theme/type';
import { Icon } from './icon';
import { ThemeSwitch } from './theme-switch';
import { Avatar, IconBubble, Logo, Overline } from './ui';

// "More" drawer: the full menu sliding in from the left over a fading scrim (the web sidebar on a
// phone). Adapted from the Enterprise app's components/nav-drawer.tsx (commit c0679c14): HRMS
// groups and permissions (lib/nav.ts), the signed-in person at the top, HRMS colours and Poppins.

export function NavDrawer({ visible, current, onClose }: { visible: boolean; current: string; onClose: () => void }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.82, 340);
  const session = useSession();
  const groups = navFor(session?.access);

  const [t] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      Animated.spring(t, { toValue: 1, useNativeDriver: true, damping: 24, stiffness: 240, mass: 0.9 }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, t]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: t }]}>
          <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close menu" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel="Menu"
          style={[
            s.panel,
            {
              width: panelWidth,
              backgroundColor: c.muted,
              paddingTop: insets.top + 12,
              transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-panelWidth, 0] }) }],
            },
          ]}
        >
          <View style={s.head}>
            <Logo height={40} />
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" style={[s.close, { backgroundColor: c.surface }]}>
              <Icon name="x" size={18} color={c.ink} />
            </Pressable>
          </View>
          {session ? (
            <View style={[s.me, { backgroundColor: c.surface }]}>
              <Avatar initials={initials(session.user)} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={[type.item, { color: c.ink }]} numberOfLines={1}>
                  {fullName(session.user)}
                </Text>
                <Text style={[type.caption, { color: c['ink-muted'] }]} numberOfLines={1}>
                  {session.user.email}
                </Text>
              </View>
            </View>
          ) : null}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 18, paddingBottom: 16 }}>
            {groups.map((g) => (
              <View key={g.id} style={{ gap: 6 }}>
                <View style={s.groupHead}>
                  <IconBubble name={g.icon} size={32} fg={c['accent-ink']} bg={c.surface} />
                  <Text accessibilityRole="header" style={[type.item, { color: c.ink }]}>
                    {g.name}
                  </Text>
                </View>
                <View style={[s.items, { borderLeftColor: c.line }]}>
                  {g.items.map((item) => {
                    const on = current === item.href || current.startsWith(`${item.href}/`);
                    return (
                      <Pressable
                        key={item.href}
                        onPress={() => {
                          onClose();
                          if (current !== item.href) router.navigate(item.href);
                        }}
                        accessibilityRole="link"
                        accessibilityState={{ selected: on }}
                        style={[s.item, on && { backgroundColor: c.surface }]}
                      >
                        <Icon name={item.icon} size={18} color={on ? c['accent-ink'] : c['ink-muted']} />
                        <Text style={[on ? type.item : type.body, { color: on ? c['accent-ink'] : c.ink, fontSize: 14 }]}>{item.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={[s.footer, { borderTopColor: c.line, paddingBottom: insets.bottom + 16 }]}>
            <Overline>Theme</Overline>
            <ThemeSwitch />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Mounted once in the root layout; header "More" buttons open it (lib/drawer.ts). */
export function AppDrawer() {
  const open = useDrawerOpen();
  const pathname = usePathname();
  return <NavDrawer visible={open} current={pathname} onClose={() => setDrawerOpen(false)} />;
}

const s = StyleSheet.create({
  panel: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 6, height: 0 },
    elevation: 16,
  },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  footer: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  items: { marginLeft: 15, paddingLeft: 12, borderLeftWidth: 1, gap: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 10, borderRadius: 12 },
});
