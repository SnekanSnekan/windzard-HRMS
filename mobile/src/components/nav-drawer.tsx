import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setDrawerOpen, useDrawerOpen } from '../lib/drawer';
import { drawerFor } from '../lib/nav';
import { useSession } from '../lib/session';
import { useColors } from '../theme/theme';
import { FONT } from '../theme/type';
import { Icon } from './icon';
import { ThemeSwitch } from './theme-switch';
import { IconBubble, Logo, Overline } from './ui';

// "More" drawer in the Windzard Enterprise app's style (apps/mobile/components/nav-drawer.tsx):
// a muted panel sliding in from the left on a spring over a fading scrim, the logo and a round
// close button on top, each group an icon bubble and a bold name over its pages on a guide line,
// the current page on a surface pill, and the theme switch at the bottom.
// The contents are the HRMS web sidebar's menu (lib/nav.ts drawerFor), in HRMS colours and Poppins.

/** Which drawer href the current screen belongs to (detail screens count as their list). */
function currentHref(pathname: string, tab: string | undefined): string {
  if (pathname === '/requests') return `/requests?tab=${tab === 'payslip' ? 'payslip' : 'leave'}`;
  if (pathname.startsWith('/leave')) return '/requests?tab=leave';
  if (pathname.startsWith('/payslip-requests')) return '/requests?tab=payslip';
  if (pathname.startsWith('/admin/')) return pathname.split('/').slice(0, 3).join('/');
  return pathname.split('/').slice(0, 2).join('/') || '/';
}

export function NavDrawer({ visible, current, onClose }: { visible: boolean; current: string; onClose: () => void }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.82, 340);
  const groups = drawerFor(useSession()?.access);

  // 0 = closed, 1 = open. The modal stays mounted until the slide-out finishes.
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
            <Logo height={44} />
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" style={[s.close, { backgroundColor: c.surface }]}>
              <Icon name="x" size={18} color={c.ink} />
            </Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 18, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {groups.map((g) => (
              <View key={g.id} style={{ gap: 6 }}>
                <View style={s.groupHead}>
                  <IconBubble name={g.icon} size={32} fg={c['accent-ink']} bg={c.surface} />
                  <Text accessibilityRole="header" style={[s.groupName, { color: c.ink }]}>
                    {g.label}
                  </Text>
                </View>
                <View style={[s.items, { borderLeftColor: c.line }]}>
                  {g.links.map((item) => {
                    const on = current === item.href;
                    return (
                      <Pressable
                        key={`${item.label}${item.href}`}
                        onPress={() => {
                          onClose();
                          if (!on) router.navigate(item.href as never);
                        }}
                        accessibilityRole="link"
                        accessibilityState={{ selected: on }}
                        style={[s.item, on && { backgroundColor: c.surface }]}
                      >
                        <Icon name={item.icon} size={18} color={on ? c['accent-ink'] : c['ink-muted']} />
                        <Text style={[s.itemText, { color: on ? c['accent-ink'] : c.ink, fontFamily: on ? FONT.bold : FONT.regular }]}>
                          {item.label}
                        </Text>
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

/** The drawer mounted once in the root layout; header "More" buttons open it (lib/drawer.ts). */
export function AppDrawer() {
  const open = useDrawerOpen();
  const pathname = usePathname();
  const { tab } = useGlobalSearchParams<{ tab?: string }>();
  return <NavDrawer visible={open} current={currentHref(pathname, typeof tab === 'string' ? tab : undefined)} onClose={() => setDrawerOpen(false)} />;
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
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  groupName: { fontSize: 15, lineHeight: 21, fontFamily: FONT.bold },
  items: { marginLeft: 15, paddingLeft: 12, borderLeftWidth: 1, gap: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 10, borderRadius: 12 },
  itemText: { fontSize: 14, lineHeight: 20 },
});
