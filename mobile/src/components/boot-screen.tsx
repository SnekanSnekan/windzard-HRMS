import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useColors } from '../theme/theme';
import { Logo } from './ui';

// The opening loading screen, as the Enterprise app has it (components/boot-screen.tsx): the
// Windzard logo, a red bar that fills over MIN_BOOT_MS while fonts, theme and the saved session
// load, then a fade into the app. The native splash is a plain background, so the logo is drawn
// once, here.

/** The loading screen stays at least this long, as in the Enterprise app. */
export const MIN_BOOT_MS = 3000;

export function BootScreen({ ready, onShown, onDone }: { ready: boolean; onShown: () => void; onDone: () => void }) {
  const c = useColors();
  const [fade] = useState(() => new Animated.Value(1));
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const fill = Animated.timing(progress, {
      toValue: 1,
      duration: MIN_BOOT_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false, // width is a layout prop
    });
    fill.start();
    return () => fill.stop();
  }, [progress]);

  useEffect(() => {
    if (!ready) return;
    const out = Animated.timing(fade, { toValue: 0, duration: 280, useNativeDriver: true });
    out.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => out.stop();
  }, [ready, fade, onDone]);

  return (
    <Animated.View
      onLayout={onShown}
      accessibilityLabel="Loading Windzard HRMS"
      accessibilityRole="progressbar"
      style={[StyleSheet.absoluteFill, s.root, { backgroundColor: c.canvas, opacity: fade }]}
    >
      <Logo height={96} />
      <View style={[s.track, { backgroundColor: c.accent }]}>
        <Animated.View
          style={[s.bar, { backgroundColor: c.primary, width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 160] }) }]}
        />
      </View>
      {/* system font: Poppins may still be loading while this is on screen */}
      <Text style={[s.caption, { color: c['ink-muted'] }]}>Loading Windzard HRMS…</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', gap: 28, zIndex: 10 },
  track: { width: 160, height: 4, borderRadius: 2, overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2 },
  caption: { fontSize: 13 },
});
