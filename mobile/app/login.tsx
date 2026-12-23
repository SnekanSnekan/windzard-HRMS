import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, demo } from '../src/api/client';
import { Icon } from '../src/components/icon';
import { KeyboardScroll } from '../src/components/keyboard-scroll';
import { Logo, Overline } from '../src/components/ui';
import { login } from '../src/lib/session';
import { useColors, useTones } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Button, Chip, TextField, useConfirm } from '../src/ui/components';

// Sign in. The auth guard in _layout moves the person to their home once the session is set.

export default function LoginScreen() {
  const c = useColors();
  const tones = useTones();
  const confirm = useConfirm();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const emailError = error === null || email.trim() ? undefined : 'Enter your email';

  async function submit() {
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Login failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function forgot() {
    void confirm({
      title: 'Forgot password?',
      body: 'Reset your password from the Windzard HRMS website (Forgot password on the sign-in page), then sign in here with the new one.',
      variant: 'info',
      confirmLabel: 'OK',
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.canvas }}>
      <KeyboardScroll contentContainerStyle={s.page}>
        <View style={s.brand}>
          <Logo height={72} />
        </View>

        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={[type.title, { color: c.ink }]}>
            Sign in
          </Text>
          <Text style={[type.body, { color: c['ink-muted'] }]}>Welcome back. Sign in with your work email.</Text>
        </View>

        <View style={[s.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <TextField
            label="Email"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setPicked(null);
            }}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            placeholder="you@windzard.in"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            placeholder="Your password"
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={show ? 'Hide password' : 'Show password'}
                onPress={() => setShow((v) => !v)}
                hitSlop={10}
              >
                <Icon name={show ? 'eyeOff' : 'eye'} size={20} color={c['ink-muted']} />
              </Pressable>
            }
          />
          {error ? (
            <View accessibilityRole="alert" style={[s.error, { backgroundColor: tones.danger.bg }]}>
              <Icon name="alert" size={16} color={tones.danger.fg} />
              <Text style={[type.meta, { color: tones.danger.fg, flex: 1 }]}>{error}</Text>
            </View>
          ) : null}
          <Button label="Sign in" onPress={() => void submit()} busy={busy} icon={(fg) => <Icon name="arrow" size={18} color={fg} />} />
          <Pressable accessibilityRole="link" onPress={forgot} style={s.link} hitSlop={8}>
            <Text style={[type.meta, { color: c['accent-ink'] }]}>Forgot password?</Text>
          </Pressable>
        </View>

        {demo ? (
          <View style={{ gap: 10 }}>
            <Overline>Demo accounts</Overline>
            <View style={s.chips}>
              {demo.DEMO_ACCOUNTS.map((a) => (
                <Chip
                  key={a.user._id}
                  label={a.roleLabel}
                  selected={picked === a.user._id}
                  onPress={() => {
                    setPicked(a.user._id);
                    setEmail(a.user.email);
                    setPassword(a.password);
                    setError(null);
                  }}
                />
              ))}
            </View>
            <Text style={[type.caption, { color: c['ink-muted'] }]}>Demo mode: data stays on this phone and resets when the app restarts.</Text>
          </View>
        ) : null}
      </KeyboardScroll>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: 20, paddingTop: 32, paddingBottom: 48, gap: 24 },
  brand: { alignItems: 'center', paddingVertical: 12 },
  card: { borderRadius: radius.xl, borderWidth: 1, padding: 20, gap: 16 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, padding: 12 },
  link: { alignSelf: 'center', paddingVertical: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
