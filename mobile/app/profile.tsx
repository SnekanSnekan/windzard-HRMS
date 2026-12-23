import { StyleSheet, Text, View } from 'react-native';
import { fullName, initials, refName } from '../src/api/types';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { ThemeSwitch } from '../src/components/theme-switch';
import { Avatar, DetailRow, Overline, SectionTitle } from '../src/components/ui';
import { API_MODE } from '../src/api/client';
import { formatDate } from '../src/lib/format';
import { logout, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Button, Card, useConfirm } from '../src/ui/components';

// The signed-in person: details, theme, password and sign out.

export default function ProfileScreen() {
  const c = useColors();
  const confirm = useConfirm();
  const user = useUser();
  if (!user) return null;
  const role = [refName(user.designation), refName(user.department)].filter(Boolean).join(' · ');

  async function signOut() {
    const ok = await confirm({ title: 'Log out?', body: 'You will need to sign in again on this phone.', confirmLabel: 'Log out', variant: 'danger' });
    if (ok) await logout();
  }

  function changePassword() {
    void confirm({
      title: 'Change password',
      body: 'For now, change your password from Profile on the Windzard HRMS website. The new password works here straight away.',
      variant: 'info',
      confirmLabel: 'OK',
    });
  }

  return (
    <ScreenFrame title="Profile" back={false}>
      <View style={[s.hero, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Avatar initials={initials(user)} size={72} />
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={[type.section, { color: c.ink }]}>{fullName(user)}</Text>
          {role ? <Text style={[type.meta, { color: c['ink-2'] }]}>{role}</Text> : null}
          {user.employeeId ? (
            <View style={[s.code, { backgroundColor: c.muted }]}>
              <Text style={[type.caption, type.tabular, { color: c['ink-2'] }]}>{user.employeeId}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Card>
        <SectionTitle>Details</SectionTitle>
        <DetailRow label="Email" value={user.email} />
        <DetailRow label="Mobile" value={user.mobileNumber ?? ''} />
        <DetailRow label="Department" value={refName(user.department)} />
        <DetailRow label="Designation" value={refName(user.designation)} />
        <DetailRow label="Joined" value={user.dateOfJoining ? formatDate(user.dateOfJoining) : ''} />
      </Card>

      <Card>
        <Overline>Theme</Overline>
        <ThemeSwitch />
      </Card>

      <Card>
        <SectionTitle>Security</SectionTitle>
        <Button label="Change password" variant="outline" onPress={changePassword} icon={(fg) => <Icon name="lock" size={18} color={fg} />} />
        <Button label="Log out" variant="danger" onPress={() => void signOut()} icon={(fg) => <Icon name="logout" size={18} color={fg} />} />
      </Card>

      {API_MODE === 'mock' ? (
        <Text style={[type.caption, { color: c['ink-muted'], textAlign: 'center' }]}>Demo mode · Windzard HRMS</Text>
      ) : null}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 12, borderRadius: radius.xl, borderWidth: 1, padding: 24 },
  code: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2, marginTop: 4 },
});
