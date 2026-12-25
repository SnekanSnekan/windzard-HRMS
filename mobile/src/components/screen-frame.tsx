import { useRouter } from 'expo-router';
import { useCallback, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { homeFor } from '../lib/nav';
import { useAccess } from '../lib/session';
import { useColors } from '../theme/theme';
import { type } from '../theme/type';
import { ScrollTopContext } from '../ui/pagination';
import { Icon } from './icon';
import { KeyboardScroll } from './keyboard-scroll';
import { MoreButton } from './more-button';
import { ThemeToggle } from './theme-toggle';
import { Mark } from './ui';

// The page frame every signed-in screen uses. Adapted from the Enterprise app's ScreenFrame
// (components/scan-ui.tsx, commit c0679c14): back button, brand mark, More; title + subtitle;
// scrolling body with room for the floating dock. The scanner's offline strip is left out.

export function ScreenFrame({
  title,
  subtitle,
  back = true,
  scroll = true,
  onRefresh,
  refreshing = false,
  titleRight,
  footer,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  /** Dock destinations pass false; pushed screens (details, forms) keep the back button. */
  back?: boolean;
  scroll?: boolean;
  /** Pull to refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** A control on the title's own line, at the right edge. */
  titleRight?: ReactNode;
  /** A sticky footer above the dock (the one primary action of a form). */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(homeFor(access)));

  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollTop = useCallback(() => list.current?.scrollTo({ y: 0, animated: true }), []);

  const head = (
    <View style={s.head}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" style={[type.title, { color: c.ink }]}>
          {title}
        </Text>
        {subtitle ? <Text style={[type.meta, { color: c['ink-muted'] }]}>{subtitle}</Text> : null}
      </View>
      {titleRight}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.canvas }} edges={['top']}>
      <View style={s.header}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={[s.iconButton, { backgroundColor: c.surface, borderColor: c.line }]}
          >
            <View style={{ transform: [{ scaleX: -1 }] }}>
              <Icon name="arrow" size={18} color={c.ink} />
            </View>
          </Pressable>
        ) : (
          <Mark height={30} />
        )}
        <View style={{ flex: 1 }} />
        <ThemeToggle />
        <MoreButton />
      </View>
      {scroll ? (
        onRefresh ? (
          <ScrollView
            ref={list}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[s.page, footer ? { paddingBottom: 24 } : null]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}
          >
            {head}
            <ScrollTopContext.Provider value={scrollTop}>{children}</ScrollTopContext.Provider>
          </ScrollView>
        ) : (
          <KeyboardScroll contentContainerStyle={[s.page, footer ? { paddingBottom: 24 } : null]}>
            {head}
            {children}
          </KeyboardScroll>
        )
      ) : (
        <View style={[s.page, { flex: 1 }]}>
          {head}
          {children}
        </View>
      )}
      {footer ? <View style={[s.footer, { backgroundColor: c.canvas, borderTopColor: c.line }]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/** Height reserved at the bottom of scrolling pages for the floating dock. */
export const DOCK_SPACE = 120;

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  iconButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, paddingTop: 4, paddingBottom: DOCK_SPACE, gap: 16 },
  footer: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 104, borderTopWidth: StyleSheet.hairlineWidth },
});
