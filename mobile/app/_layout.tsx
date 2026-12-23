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
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomBar } from '../src/components/bottom-bar';
import { AppDrawer } from '../src/components/nav-drawer';
import { useAuthGuard } from '../src/lib/auth-guard';
import { queryClient } from '../src/lib/query';
import { restoreSession, useSessionState } from '../src/lib/session';
import { loadThemeChoice, useColors, useIsDark } from '../src/theme/theme';
import { ConfirmProvider, ToastProvider } from '../src/ui/components';

// Root: keeps the native splash (Windzard logo on #faf8f9) up until Poppins, the saved theme and
// the saved session are loaded, then mounts the stack, the floating dock and the More drawer
// (the Enterprise app's shell, components/bottom-bar + nav-drawer).

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const c = useColors();
  const dark = useIsDark();
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const [booted, setBooted] = useState(false);
  const session = useSessionState();
  const ready = (fontsLoaded || Boolean(fontError)) && booted && session.status !== 'loading';
  useAuthGuard(ready);

  useEffect(() => {
    void Promise.all([loadThemeChoice(), restoreSession()]).finally(() => setBooted(true));
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    if (session.status === 'signed-out') queryClient.clear();
  }, [session.status]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ConfirmProvider>
            <View style={{ flex: 1, backgroundColor: c.canvas }}>
              <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: c.canvas } }} />
              <BottomBar />
              <AppDrawer />
              <StatusBar style={dark ? 'light' : 'dark'} />
            </View>
          </ConfirmProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
