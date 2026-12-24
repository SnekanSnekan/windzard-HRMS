import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BootScreen, MIN_BOOT_MS } from '../src/components/boot-screen';
import { BottomBar } from '../src/components/bottom-bar';
import { AppDrawer } from '../src/components/nav-drawer';
import { useAuthGuard } from '../src/lib/auth-guard';
import { queryClient } from '../src/lib/query';
import { restoreSession, useSessionState } from '../src/lib/session';
import { loadThemeChoice, useColors, useIsDark } from '../src/theme/theme';
import { ConfirmProvider, ToastProvider } from '../src/ui/components';

// Root: the native splash is a plain background; the boot screen (Windzard logo and a filling
// bar, as in the Enterprise app) covers the app until Poppins, the saved theme and the saved
// session are loaded and MIN_BOOT_MS has passed, then fades into the stack, the floating dock and
// the More drawer (the Enterprise app's shell, components/bottom-bar + nav-drawer).

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const c = useColors();
  const dark = useIsDark();
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const [booted, setBooted] = useState(false);
  const [booting, setBooting] = useState(true);
  const session = useSessionState();
  const ready = (fontsLoaded || Boolean(fontError)) && booted && session.status !== 'loading';
  useAuthGuard(ready);

  useEffect(() => {
    const wait = new Promise((resolve) => setTimeout(resolve, MIN_BOOT_MS));
    void Promise.all([loadThemeChoice(), restoreSession(), wait]).finally(() => setBooted(true));
  }, []);

  // the boot screen has drawn the logo: the native splash can go
  const hideNativeSplash = useCallback(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  const finishBoot = useCallback(() => setBooting(false), []);

  useEffect(() => {
    if (session.status === 'signed-out') queryClient.clear();
  }, [session.status]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ConfirmProvider>
            <View style={{ flex: 1, backgroundColor: c.canvas }}>
              {ready ? (
                <>
                  <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: c.canvas } }} />
                  <BottomBar />
                  <AppDrawer />
                </>
              ) : null}
              {booting ? <BootScreen ready={ready} onShown={hideNativeSplash} onDone={finishBoot} /> : null}
              <StatusBar style={dark ? 'light' : 'dark'} />
            </View>
          </ConfirmProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
